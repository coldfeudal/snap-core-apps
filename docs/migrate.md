# Port an existing project to Snap Core

Use the [capability index](capabilities.md) to find SDK methods and permission requirements.

Keep your existing development workflow. Add a Snap manifest and point the
author CLI at the files you ship. See [CLI setup](start.md) for prerequisites.

| Project | Start with | Installed entry |
| --- | --- | --- |
| Static HTML or SPA | Existing production build | HTML in the output directory |
| SPA with a remote API | Static output plus declared network access | HTML in the output directory |
| Server rendering using Web APIs | Bundled Fetch handler | HTML entry and `fetchEntry` |
| Node or Electron desktop integration | Renderer plus SDK, with an optional Node backend | HTML and/or a declared backend entry |

## Static SvelteKit package

Use a separate build for Snap if your website uses server routes. This example
uses SvelteKit 2, Vite and `@sveltejs/adapter-static` in an existing ESM
project. Install the adapter as a development dependency. Keep the existing
Svelte preprocessor and Vite plugin. Use a clean build directory.

```js
// svelte.config.js
import adapter from "@sveltejs/adapter-static"

export default {
  kit: {
    adapter: adapter({ fallback: "index.html" }),
    router: { type: "hash" },
    paths: { relative: false }
  }
}
```

Use a normal app.html with `<head>%sveltekit.head%</head>` and
`<body><div>%sveltekit.body%</div></body>`. Hash mode runs entirely in the
browser. Remove page-level SSR and prerender options from this build.
Use these files for a minimal test:

```svelte
<!-- src/routes/+page.svelte -->
<h1>Home</h1>
<img src="/logo.svg" alt="Logo">
<a href="#/settings">Settings</a>
```

```svelte
<!-- src/routes/settings/+page.svelte -->
<h1>Settings</h1>
<img src="/logo.svg" alt="Logo">
```

Put a logo in `static/logo.svg`. Run `npx vite build`. The installed app
allows scripts and CSS from its own package. Inline executable scripts,
inline styles and external CDNs are blocked. Extract the generated Kit
bootstrap **before signing**. Keep the script at its original DOM position
because Kit uses document.currentScript. Inspect the output if Kit changes
its bootstrap shape or emits inline styles. Avoid loading route data with
fetch in a static package. Use the SDK broker for remote requests.

```js
// prepare-snap.mjs (outside build/)
import { readFile, writeFile, copyFile } from "node:fs/promises"

const html = await readFile("build/index.html", "utf8")
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
if (scripts.length !== 1) throw Error("Inspect the Kit bootstrap")
const [tag, source] = scripts[0]
const route = 'if (location.pathname === "/settings.html" && !location.hash) location.hash = "/settings";'
await writeFile("build/boot.js", route + "\n" + source, { flag: "wx" })
const page = html.replace(tag, () => '<script src="/boot.js"></script>')
await writeFile("build/index.html", page)
await writeFile("build/settings.html", page, { flag: "wx" })
await copyFile("snap/snapp.json", "build/snapp.json")
```

Use `index.html` as the manifest entry, keep generated assets under the
same build root, and omit the backend for this example. Run
`node prepare-snap.mjs`, then `snapp doctor build` and
`snapp app build build ../local.pem ../static-kit.snapp` with a
[local signing key](start.md). Install the archive from a file in Core.
The settings link should change the URL to `index.html#/settings`.
From the focused owner, `await snapApp.windows.openChild("settings.html")`
opens a separate packaged document. A hash route by itself is not a child
entry. Use one physical HTML entry per distinct view on older hosts.

For reload diagnostics, compare the installed URL, the CSP console and the
first failed asset. Use hash navigation for route changes and ordinary reload
for the current page. An isolated installed Electron probe passed startup,
logo decoding, navigation, reload on Settings, the child entry and a second
host loadURL on the same URL. A previous preview reported
`ERR_NETWORK_ACCESS_REVOKED`. Record the host version, preview vs installed
mode and navigation sequence if it recurs. That error alone does not establish
a missing Internet permission or a need for unrestricted Node access.

## Custom title bars and child windows

In an installed Electron app, set `"window": { "frame": "none" }` in
`snapp.json` for the main window. For a child, pass `{ frame: "none" }`
as the second argument to `snapApp.windows.openChild`. Ship a working
close button in both. Keep a native frame on hosts without the controls
you need. The contained WebView2 bridge only offers basic open and close.
Use `snapApp.windows.openChildResult(entry, options, data, key)` for detailed results.
`openChild` returns a boolean. `openChildResult` returns
`opened` for a new or reused window, `invalid-data` for an invalid payload,
`invalid-request` for invalid options, entry syntax or key, `capacity` for
the window cap, `throttled` for creation rate limits and `denied` for other
refusals such as a missing page. Omit absent fields, including nested fields.
For example, use `mods === undefined ? { id } : { id, mods }`. See the
[host-side window checks](test.md#schema-2).

Use these controls in an Electron window with a custom title bar.

```js
function connectTitleBar(bar) {
  const w = window.snapApp.windows
  const toggle = bar.querySelector("[data-toggle]")
  const render = maximized => {
    toggle.textContent = maximized ? "Restore" : "Maximize"
  }
  bar.querySelector("[data-close]").onclick = () => w.close()
  if (!w.onMaximized || !w.isMaximized || !w.minimize || !w.maximize || !w.unmaximize) {
    toggle.hidden = bar.querySelector("[data-minimize]").hidden = true
    return () => {}
  }
  bar.querySelector("[data-minimize]").onclick = () => w.minimize()
  toggle.onclick = async () => (await w.isMaximized()) ? w.unmaximize() : w.maximize()
  const off = w.onMaximized(render)
  w.isMaximized().then(render)
  return off
}
```

Call the returned unsubscribe function on teardown.
Hide the maximize button on children and fixed-size views. Each command
applies to the calling window. A false result means Core declined the action.

To reuse a view, pass a stable key as the fourth argument.
For example, `await snapApp.windows.openChild("settings.html", { frame: "none" }, { tab: "audio" }, "preferences")`
opens or reuses the owner's settings window. Subscribe with
`onLaunchData(handler)` and read the initial payload with `await launchData()`
on the child's `snapApp.windows`. Validate data before use. Store preferences
with `snapApp.data` and use a same-origin `BroadcastChannel` to signal reloads.
Keep network transfer handles in the main window. Check optional methods
before use on older versions.

## Add Snap files

From your project directory:

```sh
snapp init --existing --id example-my-app --dry-run
snapp init --existing --id example-my-app
```

This creates `snap/` with a manifest and SDK. Your package scripts and sources
stay in place. Include `snap/window.d.ts` in your project's TypeScript or JS
configuration to get `window.snapApp` types. To use runtime adapters, run
`npm install -D ./snap/sdk` or use the equivalent in your package manager.

## Static and Vite projects

1. Build with your usual command. Bundle scripts, styles, fonts and other assets
   locally. For Vite, set `base: "./"` if asset URLs otherwise resolve outside the
   package. Test nested routes. For static SPAs use hash routing if the output
   does not provide a page for each history route.
2. Copy `snap/snapp.json` into the output directory after each build. Set `entry`
   to the case-sensitive relative HTML path. For example, in PowerShell use
   `Copy-Item snap/snapp.json dist/snapp.json`.
3. Run `snapp doctor dist`, then follow [Sign and install locally](start.md#sign-and-install-locally)
   with `dist` as the build input. Keep keys, source files and editor tooling
   outside the package.

To use Vite HMR in Core, start the existing server on `127.0.0.1` and enter its
exact URL in **Settings → App development → Website**. Keep the HMR socket on
the same origin. To test with your manifest, select an HTML file with that
manifest next to it using **Choose HTML**, then turn on
**Use snapp.json from the selected HTML file's folder** before opening the site.
For the generated layout, use the built `dist/index.html` after copying the manifest.
Repeat permission checks in a signed installation with its own grants and data.

For a remote API, declare the required network scopes in the manifest and use
the SDK methods in [App API 1](sdk/v1.md) for managed requests. Handle denied
access and errors in the feature that needs the network.

## Server rendering on Windows

Bundled Fetch SSR and the SvelteKit production adapter require Snap Core 0.1.4
or later. See the [Fetch SSR runtime contract](ssr.md) for a minimal handler,
request routing, permission checks, and testing. Set
`fetchEntry: "server.mjs"` in the manifest and ship an HTML entry. The server
module exports a default handler receiving a Web `Request` and returning a
`Response`. Bundle its dependencies for Web APIs. Keep interactive SDK
operations in actions triggered by an already open app window.

For SvelteKit 2, replace the production adapter in `svelte.config.js`:

```js
import { snapKit } from "@coldfeudal/snap-app-sdk/sveltekit";
import { build } from "esbuild";

export default {
  kit: {
    adapter: snapKit({ build, out: "snap-output" }),
    csp: { mode: "hash", directives: { "script-src": ["self"], "style-src": ["self"] } }
  }
};
```

Install `esbuild` as a build dependency, preserve the project's other config,
keep the root route server-rendered, and leave the base and assets paths empty.
Build as usual, then copy the manifest to `snap-output/` with
`entry: "index.html"` and `fetchEntry: "server.mjs"`. Run
`snapp doctor snap-output` and sign the folder. Check hydration and a server
action in the installed app.

To call the SDK from Kit form actions, install `installSnapActions()` from
`@coldfeudal/snap-app-sdk/client` in `src/hooks.client.js`:

```js
import { installSnapActions } from "@coldfeudal/snap-app-sdk/client";

installSnapActions();
```

Use `use:enhance` on action forms and read `event.platform.snap` in the
installed action. The optional `snapDev()`
Vite plugin and `getSnap()` from the SDK's `/dev` export provide the development
bridge. Add the plugin before the SvelteKit plugin. Keep the dev-only import
outside the installed bundle. Node filesystem access and cookies are outside
the bundled Fetch handler contract.

For a framework with a Node-only server, keep the server remote or use an
explicitly approved hybrid backend. Other frameworks need a build that
produces the same Fetch handler contract to use bundled Fetch SSR.

## Browser callbacks on Windows

Declare one exact scheme in the signed manifest, for example
`"protocolSchemes": ["my-app-login"]`. Call the flow from a user action in
the focused main window. The same renderer module should own all reads from
`snapApp.protocols.next()`. Each browser attempt gets fresh state.

```js
export function createBrowserCallback(snap, scheme) {
  let active;
  let reader;

  function parse(value, state) {
    // Check the raw route as URL parsing can normalize dot segments.
    const queryStart = value.indexOf("?");
    const route = queryStart < 0 ? value : value.slice(0, queryStart);
    if (route !== `${scheme}://auth` && route !== `${scheme}://auth/`) return null;
    const url = new URL(value);
    if (value.includes("#")) return null;
    const states = url.searchParams.getAll("state");
    const codes = url.searchParams.getAll("code");
    if (states.length !== 1 || states[0] !== state) return null;
    return codes.length === 1 && codes[0] ? codes[0] : null;
  }

  async function receive() {
    try {
      for (;;) {
        const value = await snap.protocols.next();
        if (value === null) break;
        const attempt = active;
        if (!attempt) continue;
        const code = parse(value, attempt.state);
        if (code !== null) attempt.finish(code);
      }
    } finally {
      reader = undefined;
      active?.finish(null);
    }
  }

  return async function start(webUrl, { signal, timeoutMs = 120_000 } = {}) {
    if (active) throw new Error("A browser callback is already pending");
    if (signal?.aborted) return null;
    const url = new URL(webUrl);
    const state = crypto.randomUUID();
    url.searchParams.set("state", state);

    let finish;
    const result = new Promise((resolve) => { finish = resolve; });
    const attempt = { state, finish };
    active = attempt;
    const cancel = () => finish(null);
    signal?.addEventListener("abort", cancel, { once: true });
    const timeout = setTimeout(cancel, timeoutMs);
    try {
      // Serialize registration and browser launch with the attempt.
      const launch = async () => {
        if (!await snap.protocols.request(scheme)) return cancel();
        if (active !== attempt || signal?.aborted) return;
        reader ??= receive().catch(cancel);
        if (!await snap.desktop.openWebLink(url.href)) cancel();
      };
      void launch().catch(cancel);
      return await result;
    } finally {
      active = undefined;
      clearTimeout(timeout);
      signal?.removeEventListener("abort", cancel);
    }
  };
}
```

Create one instance per main document. Pass your service's trusted sign-in
URL, which must be configured to return to the exact URI you accept. The
example accepts both `my-app-login://auth?…` and
`my-app-login://auth/?…` because Chrome on Windows may add the slash.
It ignores invalid routes and stale attempts and hands the matching code
back to your application for redemption. Use your service's own expiration
and one-time redemption rules.

Pass an `AbortSignal` when the user can cancel or leave the screen. A
cancelled attempt returns `null`, as do expiry, refused registration,
failed browser launch and loss of the last grant. To present registration
errors individually, use `protocols.requestResult` on Core versions that
expose it. A retry uses fresh state. Cancellation ends the app's wait and
does not close the browser or revoke the user's permission. The shared SDK
read can stay pending and discard late callbacks until the next attempt.
Closing the main document or withdrawing the last protocol grant ends
that read; temporary registrations are cleaned up on window close.

## Package video and brokered images

Put a video in the signed package and use a relative URL, for example
`<video controls preload="metadata" src="./intro.webm"></video>`.
The installed Electron package host streams audio and video and supports
single byte ranges for seeking. The per-file package limit is 16 MiB. Use a
WebM with VP9 for the verified playback path and keep seek points in the
encoded file. Check other codecs on your target platform. This streaming
support requires Core 0.1.11 or later.

For downloaded artwork, use the SDK broker and draw the result onto a canvas.
Keep the renderer's Content Security Policy in place. Declare the exact HTTPS
host in `internetHosts` and grant that host alone. For a local relay use the
exact `localNetworkOrigins` entry, including the port. The broker checks
permission at each redirect. A local response cannot redirect to a different
origin. For public artwork, avoid granting other public hosts or full Internet
access when you need this exact destination boundary. The download result
does not expose the final URL.

This example accepts still PNG artwork up to 1 MiB and 1024 × 1024 pixels.
Pass an exact trusted origin and a path, for example
`drawBrokerPng(canvas, "https://artwork.example", "/covers/cover.png")`.
Show a placeholder when the broker denies the request or decoding fails.

```js
async function drawBrokerPng(canvas, origin, path) {
    const url = new URL(path, origin)
    if (url.origin !== origin || url.username || url.password) {
        throw new Error("Unexpected artwork origin")
    }

    const network = window.snapApp.internet
    const response = await network.open(url.href, undefined, "low-latency")
    const limit = 1024 * 1024
    const maxSide = 1024
    const chunks = []
    let size = 0

    try {
        const type = response.contentType?.split(";", 1)[0].trim().toLowerCase()
        if (response.status !== 200 || type !== "image/png") {
            throw new Error("Expected PNG artwork")
        }
        for (let chunk; (chunk = await network.read(response.id)) !== null;) {
            size += chunk.byteLength
            if (size > limit) throw new Error("Artwork exceeds 1 MiB")
            chunks.push(chunk)
        }
    } finally {
        // A completed or revoked transfer may already have been freed.
        await network.cancel(response.id).catch(() => {})
    }

    const png = new Blob(chunks, { type: "image/png" })
    if (png.size < 33) throw new Error("Invalid PNG header")
    const header = new DataView(await png.slice(0, 24).arrayBuffer())
    const width = header.getUint32(16)
    const height = header.getUint32(20)
    if (header.getUint32(0) !== 0x89504e47 || header.getUint32(4) !== 0x0d0a1a0a
        || header.getUint32(8) !== 13 || header.getUint32(12) !== 0x49484452
        || width < 1 || height < 1 || width > maxSide || height > maxSide) {
        throw new Error("Invalid PNG header or dimensions")
    }

    const bitmap = await createImageBitmap(png)
    try {
        canvas.width = width
        canvas.height = height
        canvas.getContext("2d").drawImage(bitmap, 0, 0)
    } finally {
        bitmap.close()
    }
}
```

## Node and Electron projects

Port native features to the closest permission-scoped SDK method first. Keep
the renderer as a web build. If the project needs Node APIs, bundle the
remaining logic under `backend/` and declare its entry:

```json
{ "backend": { "entry": "backend/main.mjs" } }
```

This is a manifest fragment. Use `backend.server: "node-http"` for a Node HTTP
handler when needed. This route requests unrestricted access. If the UI can
operate without the backend, declare `rendererOnly: true` inside `backend` and
ship the manifest's HTML entry as a fallback. It can open before consent and
when Core can't start the optional backend. For HTTP mode, test the installed
HTML separately from the page served by Node.

### Optional backend consent and status

Pin the published `@coldfeudal/snap-app-sdk` version for your minimum supported
Core release. The package version identifies the Core release that generated
the SDK. `coreApi` sets the protocol compatibility range. Feature-detect
`snapApp.backend.status` for older releases and other hosts. The `starting`
state and startup-failure fallback require Core 0.1.11 or later.

Render the base UI first. For optional features that need Node, read the
status and explain the next action. Use the same refresh after requesting
permission and when the window regains focus.

```js
async function backendHint() {
  const backend = window.snapApp?.backend
  if (typeof backend?.status !== "function") return "Backend status is unavailable."
  switch (await backend.status()) {
    case "permission-required": return "Grant unrestricted access to use this feature."
    case "denied": return "Change unrestricted access in the app settings."
    case "restart-required": return "Close and reopen the app to enable the backend."
    case "starting": return "Starting the backend…"
    case "failed": return "Backend failed. Reopen the app to try again."
    case "running": return null
    default: return "This app session has no backend."
  }
}
```

From a deliberate action in the focused main window, an optional app can
call `await snapApp.requestPermission("node-backend")`. Recheck the status
afterward. A dismissed prompt leaves the decision open. Core stores approval
for the exact signed package digest. On update, review the new permission
request and test the renderer-only path again. A required backend blocks
launch until the user grants access.

Use backend features once the status is `running`. While `starting`, refresh
at a bounded interval and stop polling when the window unmounts or the status
changes. Handle call rejection too. Consent can be withdrawn or the worker
can fail after a status read. Core closes the private channel, rejects pending
calls and terminates the managed Node worker on revocation, stop, update,
removal or Core exit. Keep persistent state recoverable and give any
subprocesses your backend launches their own bounded lifetime.
An optional RPC backend can be revoked while the renderer stays open. Node
HTTP windows close on revocation to end their session on the worker's origin.

[App API and types](sdk/v1.md) · [Automation checks](agent.md) · [Publication](publish.md)
