import path from "node:path"
import { writeFileSync } from "node:fs"

/**
 * @param {{ build: typeof import("esbuild").build, out?: string }} options
 * @returns {import("@sveltejs/kit").Adapter}
 */
export function snapKit({ build, out = "snap-output" }) {
    return {
        name: "snap-fetch",
        async adapt(builder) {
            const server = path.resolve(builder.getServerDirectory())
            if (builder.config.kit.paths.base || builder.config.kit.paths.assets) {
                throw Error("Use a root-relative app with local assets")
            }
            if (builder.prerendered.paths.includes("/")) throw Error("The Snap entry must use server rendering")
            builder.mkdirp(out)
            builder.writeClient(out)
            builder.writePrerendered(out)
            await build({
                stdin: {
                    resolveDir: server,
                    contents: `
                        import { Server } from "./index.js"
                        const server = new Server(${builder.generateManifest({ relativePath: "." })})
                        await server.init({ env: {} })
                        export default (request, snap) => {
                            const url = new URL(request.url)
                            if (url.pathname === "/index.html" && request.method === "GET") {
                                return new Response(null, { status: 307, headers: { location: "/" + url.search } })
                            }
                            return server.respond(request, { platform: { snap } })
                        }
                    `,
                },
                platform: "browser",
                format: "esm",
                bundle: true,
                outfile: path.join(out, "server.mjs"),
                target: "es2022",
            })
            writeFileSync(path.join(out, "index.html"), "<!doctype html><title>Snap</title>")
        },
    }
}
