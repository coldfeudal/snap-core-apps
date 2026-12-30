// electron/appBackendProtocol.ts
var BACKEND_CONNECT = "snap-backend:connect:v1";
var BACKEND_HTTP_CONNECT = "snap-backend:http-port:v1";
var MAX_BACKEND_CALLS = 16;
var MAX_BACKEND_VALUE_BYTES = 64 * 1024;
function validBackendName(name) {
  return typeof name === "string" && /^[a-zA-Z][a-zA-Z0-9._-]{0,63}$/.test(name);
}
function validBackendValue(value) {
  let remaining = MAX_BACKEND_VALUE_BYTES;
  let nodes = 2048;
  const text = (value2) => {
    if (value2.length > remaining) return false;
    remaining -= new TextEncoder().encode(value2).length;
    return remaining >= 0;
  };
  function check(input, depth) {
    if (--nodes < 0 || depth > 16 || --remaining < 0) return false;
    if (typeof input === "number") return Number.isFinite(input);
    if (typeof input === "string") return text(input);
    if (input === null || typeof input === "boolean") return true;
    if (Array.isArray(input)) {
      if (input.length > nodes || Object.keys(input).length !== input.length) return false;
      for (const item of input) if (!check(item, depth + 1)) return false;
      return true;
    }
    if (typeof input !== "object" || Object.getPrototypeOf(input) !== Object.prototype) return false;
    for (const key of Object.keys(input)) {
      if (key === "__proto__" || key === "constructor" || !text(key) || !check(input[key], depth + 1)) {
        return false;
      }
    }
    return true;
  }
  return check(value, 0);
}

// electron/appBackendSocket.ts
import { Duplex } from "node:stream";
var MAX_CHUNK = 64 * 1024;
var AppBackendSocket = class extends Duplex {
  constructor(port) {
    super({ allowHalfOpen: true });
    this.port = port;
    port.on("message", ({ data }) => {
      this.refreshTimer();
      if (data === "ack" && this.writeNext) {
        const next = this.writeNext;
        this.writeNext = void 0;
        next();
      } else if (data === "end" && !this.readEnded) {
        this.readEnded = true;
        this.push(null);
      } else if (data instanceof Uint8Array && data.byteLength <= MAX_CHUNK && !this.readEnded && !this.awaitingRead) {
        if (this.push(Buffer.from(data))) this.acknowledge();
        else this.awaitingRead = true;
      } else this.destroy(new Error("Invalid private HTTP stream message."));
    });
    port.once("close", () => this.destroy());
    port.start();
  }
  port;
  remoteAddress = "127.0.0.1";
  remoteFamily = "IPv4";
  localAddress = "127.0.0.1";
  writeNext;
  awaitingRead = false;
  readEnded = false;
  inactivity = 0;
  timer;
  refreshTimer() {
    clearTimeout(this.timer);
    if (this.inactivity > 0) this.timer = setTimeout(() => this.emit("timeout"), this.inactivity);
  }
  setTimeout(milliseconds, listener) {
    this.inactivity = milliseconds;
    this.refreshTimer();
    if (listener) this.once("timeout", listener);
    return this;
  }
  setNoDelay() {
    return this;
  }
  setKeepAlive() {
    return this;
  }
  _read() {
    if (!this.awaitingRead) return;
    this.awaitingRead = false;
    this.acknowledge();
  }
  acknowledge() {
    try {
      this.port.postMessage("ack");
    } catch (error) {
      this.destroy(error);
    }
  }
  _write(chunk, _encoding, callback) {
    let offset = 0;
    const send = (error) => {
      if (error || offset >= chunk.length) {
        callback(error);
        return;
      }
      const end = Math.min(chunk.length, offset + MAX_CHUNK);
      try {
        this.refreshTimer();
        this.port.postMessage(Uint8Array.from(chunk.subarray(offset, end)));
        offset = end;
        this.writeNext = send;
      } catch (error2) {
        callback(error2);
      }
    };
    send();
  }
  _final(callback) {
    try {
      this.port.postMessage("end");
      callback();
    } catch (error) {
      callback(error);
    }
  }
  _destroy(error, callback) {
    clearTimeout(this.timer);
    const pending = this.writeNext;
    this.writeNext = void 0;
    pending?.(error ?? new Error("Private HTTP stream closed."));
    this.port.close();
    callback(error);
  }
};

// electron/appBackendSDKContract.ts
function defineBackendContract(contract) {
  return contract;
}

// electron/appBackendSDKNode.ts
var activePort;
var receiveCall;
var server;
var watching = false;
var beforeStop;
function onBeforeStop(handler) {
  beforeStop = handler;
  return () => {
    if (beforeStop === handler) beforeStop = void 0;
  };
}
function watchParent() {
  if (watching) return;
  const channel = process.parentPort;
  if (!channel) throw new Error("Snap backend requires the Core utility process.");
  watching = true;
  channel.on("message", ({ data, ports }) => {
    if (ports.length !== 1) return;
    const [port] = ports;
    if (data === BACKEND_HTTP_CONNECT && server) {
      server.emit("connection", new AppBackendSocket(port));
      return;
    }
    if (data !== BACKEND_CONNECT || activePort) {
      port.close();
      return;
    }
    activePort = port;
    port.once("close", () => {
      activePort = void 0;
    });
    port.on("message", async ({ data: data2 }) => {
      if (data2?.type === "before-stop") {
        const reply = (state) => port.postMessage({ type: "stop-reply", token: data2.token, state });
        try {
          const work = beforeStop?.(data2.reason, data2.seconds);
          if (work) {
            reply("waiting");
            await work;
          }
        } catch {
          console.error("App shutdown handler failed");
        } finally {
          reply("done");
        }
        return;
      }
      if (receiveCall) receiveCall(data2);
      else if (data2?.type === "call" && Number.isSafeInteger(data2.id)) {
        port.postMessage({ type: "failure", id: data2.id });
      }
    });
    port.start();
    if (receiveCall) port.postMessage({ type: "ready" });
    if (server) port.postMessage({ type: "http-ready" });
  });
}
function serveWebApp(httpServer) {
  if (server || httpServer.listening) throw new Error("Snap expects one unbound HTTP server.");
  server = httpServer;
  watchParent();
  activePort?.postMessage({ type: "http-ready" });
}
function serveBackend(contract, handlers) {
  if (receiveCall) throw new Error("Snap backend handlers are already registered.");
  let running = 0;
  receiveCall = async (input) => {
    const request = input;
    if (!request || request.type !== "call" || typeof request.id !== "number" || !Number.isSafeInteger(request.id) || !validBackendName(request.method)) return;
    const { id, method, value } = request;
    const operation = Object.hasOwn(contract.methods, method) && contract.methods[method];
    const handler = Object.hasOwn(handlers, method) && handlers[method];
    let reply = { type: "failure", id };
    if (operation && handler && running < MAX_BACKEND_CALLS && validBackendValue(value) && operation.request(value)) {
      running++;
      try {
        const output = await handler(value);
        if (validBackendValue(output) && operation.response(output)) reply = { type: "result", id, value: output };
      } catch {
      } finally {
        running--;
      }
    }
    activePort?.postMessage(reply);
  };
  watchParent();
  activePort?.postMessage({ type: "ready" });
  return {
    /** Publish a validated event to this app's windows. Returns false if the channel is closed. */
    emit(name, value) {
      const valid = Object.hasOwn(contract.events, name) && contract.events[name];
      if (!activePort || !validBackendName(name) || !valid || !validBackendValue(value)) return false;
      if (!valid(value)) return false;
      activePort.postMessage({ type: "event", name, value });
      return true;
    }
  };
}
export {
  defineBackendContract,
  onBeforeStop,
  serveBackend,
  serveWebApp
};
