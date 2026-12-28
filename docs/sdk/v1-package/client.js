import { pack, unpack } from "./frameworkWire.mjs"

const endpoint = "/__snap_action__"

// Always invoke the existing isolated preload in this document. Never dispatch
// arbitrary properties of window or methods inherited from Object.prototype.
/** @param {unknown} sdk @param {string[]} path @param {unknown[]} args */
export async function invokeSnap(sdk, path, args) {
    if (!Array.isArray(path) || !path.length || path.length > 8 || !Array.isArray(args)) throw Error("Invalid SDK call")
    if (path.length === 3 && path[0] === "database" && path[1] === "open") {
        const [name, ...parameters] = args
        const database = await invokeSnap(sdk, path.slice(0, 2), [name])
        return invokeSnap(database, [path[2]], parameters)
    }
    let owner
    let method = sdk
    for (const key of path) {
        if (typeof key !== "string" || !/^[a-zA-Z][a-zA-Z0-9]*$/.test(key) ||
            !method || typeof method !== "object" || !Object.hasOwn(method, key)) throw Error("Unknown SDK operation")
        owner = method
        method = Reflect.get(method, key)
    }
    if (typeof method !== "function") throw Error("Unknown SDK operation")
    return Reflect.apply(method, owner, args)
}

/** @param {Response} response */
async function* messages(response) {
    if (!response.ok || !response.body) throw Error("Snap action channel unavailable")
    let buffer = ""
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
    for (;;) {
        const { done, value } = await reader.read()
        if (done) return
        buffer += value
        let end
        while ((end = buffer.indexOf("\n")) >= 0) {
            yield JSON.parse(buffer.slice(0, end))
            buffer = buffer.slice(end + 1)
        }
        if (buffer.length > 1048576) throw Error("Snap call too large")
    }
}

// Reserve HTTP/1.1 connections for the action itself and its SDK replies.
// Windows sharing a dev origin also share Chromium's connection pool.
/** @param {AbortSignal} signal @param {() => Promise<Response>} run */
function limited(signal, run) {
    return navigator.locks.request("snap-action:0", { ifAvailable: true }, lock =>
        lock ? run() : navigator.locks.request("snap-action:1", { signal }, run))
}

/**
 * @param {Window & typeof globalThis} [target]
 * @param {(url: URL, request: Request) => boolean} [matches]
 * @param {{ eventRoute?: string, onEventError?: (error: unknown) => void }} [options]
 */
export function installSnapActions(target = window, matches = () => true, options = {}) {
    const packaged = target.location.protocol === "snap-app:"
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(target.location.hostname)
    if (target !== window || target !== target.top || (!packaged && !local)) return () => {}
    const original = target.fetch
    const send = original.bind(target)
    const availableSdk = /** @type {import("./appPreload").SnapApp | undefined} */ (Reflect.get(target, "snapApp"))
    if (!availableSdk) return () => {}
    const sdk = availableSdk
    /** @param {RequestInfo | URL} input @param {RequestInit} [init] @param {boolean} [event] */
    async function wrapped(input, init, event = false) {
        const method = init?.method ?? (input instanceof Request ? input.method : "GET")
        const url = new URL(input instanceof Request ? input.url : input, target.location.href)
        if (url.protocol !== target.location.protocol || url.host !== target.location.host || url.pathname === endpoint) {
            return send(input, init)
        }
        if (packaged && method.toUpperCase() === "GET") {
            const request = new Request(input, init)
            if (!matches(url, request)) return send(request)
            const headers = new Headers(request.headers)
            headers.set("x-snap-fetch", "1")
            return send(request, { headers })
        }
        if (method.toUpperCase() !== "POST") return send(input, init)
        const request = new Request(input, init)
        if (request.headers.has("x-snap-action") || (!event && !matches(url, request))) return send(request)
        if (packaged) {
            if (typeof sdk.fetchAction !== "function") return send(request)
            const limit = 1048576
            const chunks = []
            const reader = request.body?.getReader()
            let size = 0
            try {
                while (reader) {
                    const { value, done } = await reader.read()
                    if (done) break
                    size += value.byteLength
                    if (size > limit) throw Error("Fetch action body too large")
                    chunks.push(value)
                }
                request.signal.throwIfAborted()
                const bytes = new Uint8Array(size)
                let offset = 0
                for (const chunk of chunks) {
                    bytes.set(chunk, offset)
                    offset += chunk.byteLength
                }
                const result = await sdk.fetchAction(url.pathname + url.search, "POST", [...request.headers], bytes)
                request.signal.throwIfAborted()
                const headers = new Headers({ "content-type": result.type })
                if (result.location) headers.set("location", result.location)
                return new Response([204, 205, 304].includes(result.status) ? null : Uint8Array.from(result.body), {
                    status: result.status, headers,
                })
            } finally { await reader?.cancel().catch(() => undefined) }
        }
        return limited(request.signal, () => dispatch(request))
    }
    /** @param {Request} request */
    async function dispatch(request) {
        request.signal.throwIfAborted()
        const lifetime = new AbortController()
        const signal = AbortSignal.any([request.signal, lifetime.signal])
        const stop = () => lifetime.abort()
        target.addEventListener("pagehide", stop, { once: true })
        try {
            const stream = messages(await send(endpoint, {
                method: "POST", signal, redirect: "error",
                headers: {
                    "x-snap-action": "open",
                    "x-snap-initial-locale": sdk.translations?.initialLocale ?? "en",
                    "x-snap-launch-reason": sdk.launchReason ?? "manual",
                },
            }))
            const { key } = (await stream.next()).value
            if (!/^[a-f0-9]{64}$/.test(key)) throw Error("Invalid action token")
            request.headers.set("x-snap-action", key)
            const serve = async () => {
                for await (const { id, path, args } of stream) {
                    signal.throwIfAborted()
                    let body
                    try {
                        const value = await invokeSnap(sdk, path, unpack(args))
                        body = JSON.stringify({ id, value: pack(value) })
                    } catch (error) {
                        body = JSON.stringify({ id, error: error instanceof Error ? error.message : "SDK call failed" })
                    }
                    signal.throwIfAborted()
                    const reply = await send(endpoint, {
                        method: "POST", headers: { "x-snap-action": key }, body, signal, redirect: "error",
                    })
                    if (!reply.ok) throw Error("Snap action expired")
                }
            }
            void serve().catch(stop)
            return await send(request, { redirect: "error", signal: request.signal })
        } finally {
            target.removeEventListener("pagehide", stop)
            stop()
        }
    }
    const stopEvents = options.eventRoute
        ? forwardSnapEvents(sdk, options.eventRoute, (url, init) => wrapped(url, init, true), options.onEventError)
        : () => {}
    /** @type {typeof fetch} */
    const fetchAction = (input, init) => wrapped(input, init)
    target.fetch = fetchAction
    return () => {
        stopEvents()
        if (target.fetch === fetchAction) target.fetch = original
    }
}

/**
 * Forward document-owned events to an ordinary framework POST handler.
 * @param {import("./appPreload").SnapApp} sdk
 * @param {string} route
 * @param {(url: URL, init: RequestInit) => Promise<Response>} send
 * @param {(error: unknown) => void} [onError]
 */
function forwardSnapEvents(sdk, route, send, onError = console.error) {
    const url = new URL(route, window.location.href)
    if (url.protocol !== window.location.protocol || url.host !== window.location.host || url.pathname === endpoint) {
        throw Error("Invalid Snap event route")
    }
    const lifetime = new AbortController()
    /** @type {string[]} */
    const pending = []
    let sending = false
    async function flush() {
        sending = true
        try {
            while (pending.length && !lifetime.signal.aborted) {
                try {
                    const response = await send(url, {
                        method: "POST",
                        headers: { "content-type": "application/json" },
                        body: pending.shift(),
                        signal: lifetime.signal,
                        redirect: "error",
                    })
                    await response.body?.cancel()
                    if (!response.ok) throw Error("Snap event handler returned " + response.status)
                } catch (error) {
                    if (!lifetime.signal.aborted) onError(error)
                }
            }
        } finally { sending = false }
    }
    /** @param {string} type @param {unknown} detail */
    function enqueue(type, detail) {
        if (lifetime.signal.aborted) return
        if (pending.length >= 8) {
            onError(Error("Snap event queue is full"))
            return
        }
        pending.push(JSON.stringify({ type, detail }))
        if (!sending) void flush()
    }
    const unsubscribe = [
        sdk.translations.onLocaleChange(locale => enqueue("locale", locale)),
        sdk.onNotificationAction(action => enqueue("notification", action)),
        sdk.tray.onAction(action => enqueue("tray", action)),
        sdk.backend.onEvent((name, value) => enqueue("backend", { name, value })),
    ]
    function dispose() {
        if (lifetime.signal.aborted) return
        lifetime.abort()
        pending.length = 0
        for (const stop of unsubscribe) stop()
        window.removeEventListener("pagehide", dispose)
    }
    window.addEventListener("pagehide", dispose, { once: true })
    return dispose
}
