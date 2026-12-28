// electron/appBackendProtocol.ts
var MAX_BACKEND_VALUE_BYTES = 64 * 1024;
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

// electron/appBackendSDKContract.ts
function defineBackendContract(contract) {
  return contract;
}

// electron/appBackendSDKRenderer.ts
function connectBackend(contract, bridge) {
  return {
    /** Validate the request and response. Rejects if Core has stopped the backend. */
    async call(method, value) {
      const operation = Object.hasOwn(contract.methods, method) && contract.methods[method];
      if (!operation || !validBackendValue(value) || !operation.request(value)) throw new TypeError("Invalid backend request.");
      const reply = await bridge.call(method, value);
      if (!operation.response(reply)) throw new TypeError("Invalid backend response.");
      return reply;
    },
    /** Receive validated events and return a function to unsubscribe. */
    on(name, callback) {
      const valid = Object.hasOwn(contract.events, name) && contract.events[name];
      if (!valid) throw new TypeError("Unknown backend event.");
      return bridge.onEvent((event, value) => {
        if (event === name && valid(value)) callback(value);
      });
    }
  };
}
export {
  connectBackend,
  defineBackendContract
};
