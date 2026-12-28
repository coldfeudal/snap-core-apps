# Bundled Fetch SSR

Use Snap Core 0.1.4 or later on Windows. The app package supplies a single Web
ES module and its client assets. Core runs the module in a sandboxed renderer
inside its existing Electron instance. The app needs no running development
server for a signed installation. For SvelteKit 2, use the SDK's
[production adapter](migrate.md#server-rendering-on-windows). Other frameworks
can ship the same handler contract if their build targets Web APIs.

## Package a handler

In the package directory, keep `index.html`, `server.mjs`, the built client
assets and `snapp.json`. Set `"entry": "index.html"` and
`"fetchEntry": "server.mjs"` in the manifest created by [the CLI](start.md).
Bundle the server code and its dependencies as a single ES module. Leave
the HTML file in the package for entry validation.

```js
export default function handle(request) {
  const { pathname } = new URL(request.url);
  if (pathname !== "/" && pathname !== "/index.html") {
    return new Response("Not found", { status: 404 });
  }
  return new Response("<!doctype html><title>Snap SSR</title><h1>Rendered in Core</h1>", {
    headers: { "content-type": "text/html; charset=utf-8" }
  });
}
```

Core sends the root, the declared entry and navigation to missing HTML pages
to the handler. Existing package assets take precedence on other paths.
Framework data refresh can mark same-app GETs with `x-snap-fetch: 1`.
Same-app redirects are supported. Core preserves status, Content-Type and
validated redirect targets. The runtime has no Node APIs or cookie handling.
For a Node-only build, see the [Node backend option](migrate.md#node-and-electron-projects).

## Call the SDK from server actions

Use `installSnapActions()` from `@coldfeudal/snap-app-sdk/client` to forward
same-app action POSTs. A generic Fetch handler receives the SDK as its second
argument. In SvelteKit actions use `event.platform.snap` and submit with
`use:enhance`. Initial page GETs have no interactive permission context.
Calls from an action use the originating app window's grants and focus rules.
The action loses that binding when its document navigates or closes.

For iterative development, use your framework's server and HMR. The SDK's
`snapDev()` Vite plugin bridges calls from development server actions. Run
the signed build as well to check the packaged runtime and permissions.

## Verify the signed build

Run `snapp doctor <output-directory>`, then
[sign and install the package](start.md#sign-and-install-locally). Open the
installed app with the dev server stopped. Check rendered HTML, local assets,
hydration and nested routes. For actions using the SDK, check permission
grant, denial and revocation from the installed app.

Page GET bodies can stream. Action bodies are buffered. Each request or
response body is limited to 1 MiB, and the request has a 15-second deadline
that includes user interaction. Core enforces a 128 MiB commit limit on the
Windows runner process and unloads it after 30 seconds idle or on app close.
