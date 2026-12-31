# Snap Core capabilities

Start with the task below. Each method links to its signature in the
[SDK reference](sdk/v1.md). Use `window.snapApp` in an app window.
Declare the required scopes in [snapp.json](publish.md#develop-an-app)
and handle denial and revocation. A declaration alone does not grant access.

| Task | Contract |
| --- | --- |
| Manifest, permissions and grants | [`AppManifest`](sdk/v1.d.ts#L252) · [`requestPermission`](sdk/v1.d.ts#L533) |
| Startup, shutdown, localization and timers | [`launchReason`](sdk/v1.d.ts#L492) · [`onBeforeStop`](sdk/v1.d.ts#L444) · [`translations`](sdk/v1.d.ts#L474) · [`timers`](sdk/v1.d.ts#L485) |
| Windows, focus, child views, popups and menus | [`windows`](sdk/v1.d.ts#L647) · [`popup`](sdk/v1.d.ts#L634) · [`dropdown`](sdk/v1.d.ts#L678) |
| Messages and forms | [`alert`](sdk/v1.d.ts#L512) · [`dialog`](sdk/v1.d.ts#L520) · [`dialogForm`](sdk/v1.d.ts#L526) |
| Notifications and action callbacks | [`call`](sdk/v1.d.ts#L507) · [`onNotificationAction`](sdk/v1.d.ts#L934) |
| Tray, taskbar, sleep and process information | [`tray`](sdk/v1.d.ts#L614) · [`taskbar`](sdk/v1.d.ts#L623) · [`power`](sdk/v1.d.ts#L605) · [`processes`](sdk/v1.d.ts#L565) |
| Clipboard, browser links, file types and protocols | [`desktop`](sdk/v1.d.ts#L539) · [`shortcuts`](sdk/v1.d.ts#L768) · [`fileAssociations`](sdk/v1.d.ts#L782) · [`protocols`](sdk/v1.d.ts#L791) |
| Private storage, file pickers and grants | [`data`](sdk/v1.d.ts#L690) · [`files`](sdk/v1.d.ts#L837) |
| SQLite and remote database profiles | [`database`](sdk/v1.d.ts#L730) · [`remoteDatabases`](sdk/v1.d.ts#L731) · [`postgres`](sdk/v1.d.ts#L736) · [`mysql`](sdk/v1.d.ts#L745) · [`mongodb`](sdk/v1.d.ts#L749) |
| Network requests and local servers | [`internet`](sdk/v1.d.ts#L802) · [`localServer`](sdk/v1.d.ts#L753) |
| System traffic and VPN adapters | [`tunnel`](sdk/v1.d.ts#L453) · [`wireGuard`](sdk/v1.d.ts#L460) · [`sstp`](sdk/v1.d.ts#L467) |
| Isolated processes, backend calls and server actions | [`runtime`](sdk/v1.d.ts#L704) · [`backend`](sdk/v1.d.ts#L494) · [`fetchAction`](sdk/v1.d.ts#L446) |
| Background scheduling and worker API | [`background`](sdk/v1.d.ts#L534) · [`snapBackground`](sdk/v1.d.ts#L946) |

## Integration guides

- [Server rendering and request handlers](ssr.md). [Backend consent and failure handling](migrate.md#optional-backend-consent-and-status).
- [Build a new app](start.md) or [adapt an existing project](migrate.md).md#server-rendering-on-windows).
- [Design dialogs and collect form data](dialogs.md). [Test native windows](test.md#schema-2).
- [Launch a workspace from a tool](publish.md#external-workspace-launch) or [test a signed package](test.md).
- [Sign and publish](publish.md#publish-a-listing), [configure mirrors](publish.md#package-mirrors) or [share encrypted invitations](publish.md#test-encrypted-invitations).

## Compatibility

`version` identifies your release. The inclusive `coreApi.min`–`coreApi.max`
range targets the bridge API. Multiple Core releases implement API 1 with
different optional methods. Check method availability before use and provide
a fallback or explain which Core update is needed. Core blocks incompatible
packages, including local imports. A local install verifies the signed
package. Catalog downloads also check the signed listing and package digest.
Keep the same ID and publisher key for updates.
