// Encode every container, so a user object cannot impersonate a wire tag.
/** @param {unknown} value @returns {unknown} */
export function pack(value) {
    if (value === undefined) return ["u"]
    if (typeof value === "bigint") return ["i", String(value)]
    if (value instanceof Uint8Array) {
        let raw = ""
        for (let i = 0; i < value.length; i += 8192) raw += String.fromCharCode(...value.subarray(i, i + 8192))
        return ["b", btoa(raw)]
    }
    if (Array.isArray(value)) return ["a", value.map(pack)]
    if (value && typeof value === "object" && [null, Object.prototype].includes(Object.getPrototypeOf(value))) {
        return ["o", Object.entries(value).map(([k, v]) => [k, pack(v)])]
    }
    if (value === null || typeof value === "boolean" || typeof value === "string" || Number.isFinite(value)) return value
    throw Error("Unsupported Snap action value")
}

/** @param {any} value @returns {any} */
export function unpack(value) {
    if (!Array.isArray(value)) {
        if (value === null || ["boolean", "string", "number"].includes(typeof value)) return value
        throw Error("Invalid Snap action primitive")
    }
    const [tag, body] = value
    switch (tag) {
        case "u": return undefined
        case "i": return BigInt(body)
        case "b": return Uint8Array.from(atob(body), c => c.charCodeAt(0))
        case "a": return body.map(unpack)
        case "o": return Object.fromEntries(body.map(/** @param {[string, unknown]} pair */ pair => [pair[0], unpack(pair[1])]))
        default: throw Error("Invalid Snap action value")
    }
}

/** @param {Iterable<[string, string]>} entries */
export function createTranslator(entries) {
    /** @param {string} message @param {readonly (string | number)[]} args */
    function formatAppTranslation(message, args) {
        let sequential = 0

        return message.replace(/%(?:(\d+)\$)?([sd])|%%/g, (token, position, type) => {
            if (token === "%%") return "%"
            const value = args[position ? Number(position) - 1 : sequential]
            if (!position) sequential += 1
            if (type === "s" && typeof value === "string") return value
            if (type === "d" && typeof value === "number" && Number.isFinite(value)) return String(Math.trunc(value))
            throw new TypeError("Invalid app translation argument")
        })
    }

    const messages = new Map(entries)
    return {
        /** @param {string} key @param {(string | number)[]} args */
        t(key, ...args) {
            const message = messages.get(key)
            return message === undefined ? key : formatAppTranslation(message, args)
        },
    }
}

/** @typedef {{ initialLocale: string, launchReason: "manual" | "login" }} ActionMetadata */

/**
 * @param {(path: string[], args: unknown[]) => Promise<unknown>} call
 * @param {ActionMetadata} metadata
 * @param {string[]} [path]
 * @returns {object}
 */
export function actionSDK(call, metadata, path = []) {
    return new Proxy(() => {}, {
        get(_, key) {
            if (typeof key !== "string" || key === "then") return undefined
            if (path.length === 0 && key === "launchReason") return metadata.launchReason
            if (path.length === 1 && path[0] === "translations" && key === "initialLocale") return metadata.initialLocale
            if (path.length === 1 && path[0] === "database" && key === "open") {
                return (/** @type {string} */ name) => ({
                    ensureTable: (/** @type {unknown[]} */ ...args) => call(["database", "open", "ensureTable"], [name, ...args]),
                    query: (/** @type {unknown[]} */ ...args) => call(["database", "open", "query"], [name, ...args]),
                    execute: (/** @type {unknown[]} */ ...args) => call(["database", "open", "execute"], [name, ...args]),
                })
            }
            if (path.length === 1 && path[0] === "translations" && key === "load") {
                return async (/** @type {string | undefined} */ locale) =>
                    createTranslator(/** @type {[string, string][]} */ (await call(["translations", "entries"], [locale])))
            }
            return actionSDK(call, metadata, [...path, key])
        },
        apply(_, __, args) { return call(path, args) },
    })
}
