# Snap Core capabilities

Start with the task below. Each method links to its signature in the
[SDK reference](sdk/v1.md). Use `window.snapApp` in an app window.
Declare the required scopes in [snapp.json](publish.md#develop-an-app)
and handle denial and revocation. A declaration alone does not grant access.

| Task | Contract |
| --- | --- |
| Manifest, permissions and grants | [`AppManifest`](sdk/v1.d.ts#L266) · [`requestPermission`](sdk/v1.d.ts#L547) |
| Startup, shutdown, localization and timers | [`launchReason`](sdk/v1.d.ts#L506) · [`onBeforeStop`](sdk/v1.d.ts#L458) · [`translations`](sdk/v1.d.ts#L488) · [`timers`](sdk/v1.d.ts#L499) |
| Windows, focus, child views, popups and menus | [`windows`](sdk/v1.d.ts#L662) · [`popup`](sdk/v1.d.ts#L648) · [`dropdown`](sdk/v1.d.ts#L693) |
| Messages and forms | [`alert`](sdk/v1.d.ts#L526) · [`dialog`](sdk/v1.d.ts#L534) · [`dialogForm`](sdk/v1.d.ts#L540) |
| Notifications and action callbacks | [`call`](sdk/v1.d.ts#L521) · [`onNotificationAction`](sdk/v1.d.ts#L951) |
| Tray, taskbar, sleep and process information | [`tray`](sdk/v1.d.ts#L628) · [`taskbar`](sdk/v1.d.ts#L637) · [`power`](sdk/v1.d.ts#L619) · [`processes`](sdk/v1.d.ts#L579) |
| Clipboard, browser links, file types and protocols | [`desktop`](sdk/v1.d.ts#L553) · [`shortcuts`](sdk/v1.d.ts#L785) · [`fileAssociations`](sdk/v1.d.ts#L799) · [`protocols`](sdk/v1.d.ts#L808) |
| Private storage, file pickers and grants | [`data`](sdk/v1.d.ts#L705) · [`files`](sdk/v1.d.ts#L854) |
| SQLite and remote database profiles | [`database`](sdk/v1.d.ts#L747) · [`remoteDatabases`](sdk/v1.d.ts#L748) · [`postgres`](sdk/v1.d.ts#L753) · [`mysql`](sdk/v1.d.ts#L762) · [`mongodb`](sdk/v1.d.ts#L766) |
| Network requests and local servers | [`internet`](sdk/v1.d.ts#L819) · [`localServer`](sdk/v1.d.ts#L770) |
| System traffic and VPN adapters | [`tunnel`](sdk/v1.d.ts#L467) · [`wireGuard`](sdk/v1.d.ts#L474) · [`sstp`](sdk/v1.d.ts#L481) |
| Isolated processes, backend calls and server actions | [`runtime`](sdk/v1.d.ts#L719) · [`backend`](sdk/v1.d.ts#L508) · [`fetchAction`](sdk/v1.d.ts#L460) |
| Background scheduling and worker API | [`background`](sdk/v1.d.ts#L548) · [`snapBackground`](sdk/v1.d.ts#L963) |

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

## Compatibility

`version` identifies your release. The inclusive `coreApi.min`–`coreApi.max`
range targets the bridge API. Multiple Core releases implement API 1 with
different optional methods. Check method availability before use and provide
a fallback or explain which Core update is needed. Core blocks incompatible
packages, including local imports. A local install verifies the signed
package. Catalog downloads also check the signed listing and package digest.
Keep the same ID and publisher key for updates.
