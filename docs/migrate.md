# Port an existing project to Snap Core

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
test that path as well.

[App API and types](sdk/v1.md) · [Automation checks](agent.md) · [Publication](publish.md)
