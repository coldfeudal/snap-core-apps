import { actionSDK, pack, unpack } from "./frameworkWire.mjs"
import { AsyncLocalStorage } from "node:async_hooks"
import { randomBytes } from "node:crypto"

const scope = Symbol.for("snap.framework.action")
const registry = /** @type {typeof globalThis & { [scope]?: AsyncLocalStorage<unknown> }} */ (globalThis)
const actions = registry[scope] ??= new AsyncLocalStorage()
const endpoint = "/__snap_action__"

export function getSnap() {
    const action = actions.getStore()
    if (!action) throw Error("No Snap action in this request")
    return action
}

/**
 * @param {import("node:http").ServerResponse} stream
 * @param {() => void} release
 * @param {import("./frameworkWire.mjs").ActionMetadata} metadata
 */
function channel(stream, release, metadata) {
    let closed = false
    let claimed = false
    let serial = 0
    const pending = new Map()
    const timeout = setTimeout(close, 120000)
    stream.once("close", close)
    function close() {
        if (closed) return
        closed = true
        clearTimeout(timeout)
        release()
        stream.end()
        for (const { reject } of pending.values()) reject(Error("Snap action ended"))
        pending.clear()
    }
    /** @param {string[]} path @param {unknown[]} args */
    function call(path, args) {
        return new Promise((resolve, reject) => {
            if (closed || !claimed || pending.size >= 16) throw Error("Snap action unavailable")
            const id = ++serial
            const line = JSON.stringify({ id, path, args: pack(args) }) + "\n"
            if (Buffer.byteLength(line) > 1024 * 1024) throw Error("Snap call too large")
            pending.set(id, { resolve, reject })
            stream.write(line)
        })
    }
    return {
        close,
        /** @param {import("node:http").ServerResponse} response @param {() => void} next */
        claim(response, next) {
            if (claimed || closed) return response.writeHead(409).end()
            claimed = true
            response.once("close", close)
            response.once("finish", close)
            actions.run(actionSDK(call, metadata), next)
        },
        /** @param {{ id: number, error?: string, value?: unknown }} result */
        reply({ id, error, value }) {
            const job = pending.get(id)
            if (!job) return false
            if (error !== undefined) job.reject(Error(error))
            else job.resolve(unpack(value))
            pending.delete(id)
            return true
        },
    }
}

// Install before the framework's request handler.
export function createSnapDevMiddleware({ https = false } = {}) {
    const channels = new Map()
    const close = () => {
        for (const item of channels.values()) item.close()
    }

    /**
     * @param {import("node:http").IncomingMessage} req
     * @param {import("node:http").ServerResponse} res
     * @param {() => void} next
     */
    async function middleware(req, res, next) {
        const token = req.headers["x-snap-action"]
        if (!token) return next()
        delete req.headers["x-snap-action"]
        for (let i = 0; i < req.rawHeaders.length; i += 2) {
            if (req.rawHeaders[i].toLowerCase() === "x-snap-action") req.rawHeaders[i + 1] = ""
        }
        const host = req.headers.host
        const peer = req.socket.remoteAddress
        if (!host || !peer || req.method !== "POST" || !/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)
            || !["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(peer)
            || req.headers.origin !== (https ? "https://" : "http://") + host || req.headers["sec-fetch-site"] !== "same-origin") {
            return res.writeHead(403).end()
        }
        if (req.url === endpoint && token === "open") {
            if (channels.size >= 32) return res.writeHead(429).end()
            const key = randomBytes(32).toString("hex")
            const locale = req.headers["x-snap-initial-locale"]
            channels.set(key, channel(res, () => channels.delete(key), {
                initialLocale: typeof locale === "string" && /^[a-zA-Z0-9-]{1,64}$/.test(locale) ? locale : "en",
                launchReason: req.headers["x-snap-launch-reason"] === "login" ? "login" : "manual",
            }))
            res.writeHead(200, { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store" })
            res.write(JSON.stringify({ key }) + "\n")
            return
        }
        const item = channels.get(token)
        if (!item) return res.writeHead(410).end()
        if (req.url !== endpoint) return item.claim(res, next)
        try {
            const chunks = []
            let size = 0
            for await (const chunk of req) {
                size += chunk.length
                if (size > 1024 * 1024) throw Error("Snap reply too large")
                chunks.push(chunk)
            }
            res.writeHead(item.reply(JSON.parse(Buffer.concat(chunks).toString())) ? 204 : 409).end()
        } catch {
            item.close()
            res.writeHead(400).end()
        }
    }

    return { middleware, close }
}

// Vite retains control over HMR and middleware ordering.
/** @returns {import("vite").Plugin} */
export function snapDev({ refreshServer = false } = {}) {
    return {
        name: "snap-framework-actions",
        apply: "serve",
        enforce: "pre",
        hotUpdate({ file, modules, server, timestamp, type }) {
            if (!refreshServer || type !== "update" || this.environment.name !== "ssr" || !modules.length ||
                server.environments.client.moduleGraph.getModulesByFile(file)?.size) return
            const graph = this.environment.moduleGraph
            const seen = new Set()
            for (const mod of modules) graph.invalidateModule(mod, seen, timestamp, true)
            server.environments.client.hot.send({ type: "custom", event: "snap:refresh" })
            return []
        },
        configureServer(server) {
            const { middleware, close } = createSnapDevMiddleware({ https: Boolean(server.config.server.https) })
            server.httpServer?.once("close", close)
            server.middlewares.use(middleware)
        },
    }
}
