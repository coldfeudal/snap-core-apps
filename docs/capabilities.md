# Snap Core capabilities

Start with the task below. Each method links to its signature in the
[SDK reference](sdk/v1.md). Use `window.snapApp` in an app window.
Declare the required scopes in [snapp.json](publish.md#develop-an-app)
and handle denial and revocation. A declaration alone does not grant access.

| Task | Contract |
| --- | --- |
| Manifest, permissions and grants | [`AppManifest`](sdk/v1.d.ts#L266) · [`requestPermission`](sdk/v1.d.ts#L548) |
| Startup, shutdown, localization and timers | [`launchReason`](sdk/v1.d.ts#L507) · [`onBeforeStop`](sdk/v1.d.ts#L459) · [`translations`](sdk/v1.d.ts#L489) · [`timers`](sdk/v1.d.ts#L500) |
| Windows, focus, child views, popups and menus | [`windows`](sdk/v1.d.ts#L673) · [`popup`](sdk/v1.d.ts#L649) · [`dropdown`](sdk/v1.d.ts#L704) |
| Messages and forms | [`alert`](sdk/v1.d.ts#L527) · [`dialog`](sdk/v1.d.ts#L535) · [`dialogForm`](sdk/v1.d.ts#L541) |
| Notifications and action callbacks | [`call`](sdk/v1.d.ts#L522) · [`onNotificationAction`](sdk/v1.d.ts#L981) |
| Tray, taskbar, sleep and process information | [`tray`](sdk/v1.d.ts#L628) · [`taskbar`](sdk/v1.d.ts#L637) · [`power`](sdk/v1.d.ts#L619) · [`processes`](sdk/v1.d.ts#L580) |
| Clipboard, browser links, file types and protocols | [`desktop`](sdk/v1.d.ts#L554) · [`shortcuts`](sdk/v1.d.ts#L815) · [`fileAssociations`](sdk/v1.d.ts#L829) · [`protocols`](sdk/v1.d.ts#L838) |
| Private storage, file pickers and grants | [`data`](sdk/v1.d.ts#L716) · [`files`](sdk/v1.d.ts#L884) |
| SQLite and remote database profiles | [`database`](sdk/v1.d.ts#L777) · [`remoteDatabases`](sdk/v1.d.ts#L778) · [`postgres`](sdk/v1.d.ts#L783) · [`mysql`](sdk/v1.d.ts#L792) · [`mongodb`](sdk/v1.d.ts#L796) |
| Network requests and local servers | [`internet`](sdk/v1.d.ts#L849) · [`localServer`](sdk/v1.d.ts#L800) |
| System traffic and VPN adapters | [`tunnel`](sdk/v1.d.ts#L468) · [`wireGuard`](sdk/v1.d.ts#L475) · [`sstp`](sdk/v1.d.ts#L482) |
| Isolated processes, backend calls and server actions | [`runtime`](sdk/v1.d.ts#L730) · [`backend`](sdk/v1.d.ts#L508) · [`fetchAction`](sdk/v1.d.ts#L461) |
| Background scheduling and worker API | [`background`](sdk/v1.d.ts#L549) · [`snapBackground`](sdk/v1.d.ts#L993) |

## Integration guides

- [Server rendering and request handlers](ssr.md). [Backend consent and failure handling](migrate.md#optional-backend-consent-and-status).
- [Build a new app](start.md) or [adapt an existing project](migrate.md).
- [Design dialogs and collect form data](dialogs.md). [Test native windows](test.md#schema-2).
- [Launch a workspace from a tool](publish.md#external-workspace-launch) or [test a signed package](test.md).
- [Sign and publish](publish.md#publish-a-listing), [configure mirrors](publish.md#package-mirrors) or [share a GitHub release](publish.md#share-a-github-release).

## Anchored popups

Open a packaged view with `snapApp.popup.open()`. The view measures the
visible panel with `snapApp.popup.measure(width, height, { gap, insets })`.
Sizes and offsets are in DIP. Core returns the side, panel and window bounds,
plus the effective per-edge shadow insets. An anchor spanning displays uses
the work area containing most of the visible anchor. Keep the viewport
transparent and position the panel at those insets. Pointer events pass through
the shadow.
The app renders its own controls and returns a selection with `popup.finish()`.

`popup.open()` returns the choice after the view closes. To update the owner
during the exit animation, use `popup.openTracked()` with the same arguments,
read `await tracked.result`, then wait for `tracked.closed` before reopening.
The result resolves once, with the selected value or `null` for dismissal
or an unaccepted request. The view and its input handling stay active through
cleanup. The `closed` promise also reports unexpected IPC failures. Feature
detect `typeof snapApp.popup.openTracked === "function"` and fall back to
`popup.open()` when supporting older Core versions.

## Isolated processes and storage

Declare `native-runtime` and check `runtime.access()` before provisioning.
Choose a read-only runtime and a distinct writable root for each process.
`runtime.link()` shares immutable objects within one app's store. Each
committed digest counts once. Use `runtime.linkIf()` with `null` to seed a
missing name or an old digest to replace a known shared revision. A modified
destination stays intact. A write publishes new bytes for its destination.
Each job gets a private writable work tree. Its read-only runtime view shares
verified objects where the filesystem supports hard links and keeps them
available while the job runs. The launch result reports committed bytes and
initial temporary copy costs separately.

When a program needs canonical paths (e.g. Java `Path.toRealPath()`), use
`runtime.start(id, "tools", "bin/java.exe", work, ["-jar", "../runtime/app.jar"], { canonicalPaths: true })`.
This reserves a temporary Windows drive visible in the user session. Launch
fails if no letter is available. Use relative paths across runs.

On Windows, start with `{ network: true }` from a focused window. This
requires the matching supervisor in `%ProgramFiles%\Snap Core Runtime`,
user consent and Windows elevation. Missing prerequisites fail launch.
Keep the start promise for exit. While the job runs, call
`runtime.requestDestination(id, { address: "10.1.1.5", port: 443, protocol: "tcp" })`
for one numeric IP, port and transport (TCP or UDP, up to 64 per job).
Allow background job prompts only with the additional declared and granted
`native-network-unfocused` permission.

For all outbound TCP/UDP ports, declare the desired entries in
`"nativeNetworkScopes": ["internet", "local-network"]`. Internet covers public
addresses and LAN covers RFC 1918 and IPv6 unique local addresses.
`runtime.requestNetwork(id, "internet", true)` requests a foreground decision
for both the current job and the installed app's network broker. The broker
also requires `capabilities: ["internet"]` or `localNetworkOrigins: ["*"]` for
LAN. Read the independent `{ app, job }` results. Omit the last argument to
request only job access (`app` then returns false). Handle rejection or
false when access is unavailable. App approval lasts for the session.
Job approvals cover its descendants, expire on exit and never transfer to a
reused ID. Revoking job access stops the entire job.

## Compatibility

`version` identifies your release. The inclusive `coreApi.min`–`coreApi.max`
range targets the bridge API. Multiple Core releases implement API 1 with
different optional methods. Check method availability before use and provide
a fallback or explain which Core update is needed. Core blocks incompatible
packages, including local imports. A local install verifies the signed
package. Catalog downloads also check the signed listing and package digest.
Keep the same ID and publisher key for updates.
