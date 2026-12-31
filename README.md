# Snap Core app catalog

This repository holds app listings for the Snap Core marketplace. Publishers
host their signed packages and submit a listing from a fork. Snap Core
downloads a [signed catalog index](https://github.com/coldfeudal/snap-core-apps/releases/latest)
to discover apps.

## Develop an app

Use the [Snap Core installer](https://github.com/coldfeudal/snap-core-releases/releases/latest)
and Node.js 22.12 or newer. With Git available, run `npm install -g github:coldfeudal/snap-core-apps`.

| Goal | Start here | First command |
| --- | --- | --- |
| New app | [First launch and signed install](docs/start.md) | `snapp init my-notes --id example-notes` |
| Existing app | [Static, Vite, SSR and Node migration](docs/migrate.md) | `snapp init --existing --dry-run` |
| Server-rendered app | [Fetch SSR runtime](docs/ssr.md) and [SvelteKit 2 setup](docs/migrate.md#server-rendering-on-windows) | Install Snap Core 0.1.4 or later |
| Discover Core features | [Capabilities by task](docs/capabilities.md) | [Dialogs and forms](docs/dialogs.md) |
| Automate checks | [Project map and acceptance checks](docs/agent.md) | `snapp doctor dist --json` |
| Use an API | [SDK reference](docs/sdk/v1.md) and [types](docs/sdk/v1.d.ts) | Search for the method on `window.snapApp` |

## Distribute and maintain

- [Build and sign a package](docs/publish.md)
- [Run the example app locally](docs/publish.md#run-the-example-app-locally)
- [Submit or update a listing](docs/publish.md#publish-a-listing)
- [Run a workspace and test signed updates](docs/publish.md#run-a-development-workspace)
- [Test a signed app in a disposable profile](docs/test.md)
- [Install and run the author CLI](docs/publish.md#author-cli)
- [Create and revoke invitations](docs/publish.md#test-encrypted-invitations)
- [App API 1](docs/sdk/v1.md)
- [Request an SDK capability](docs/publish.md#request-an-sdk-capability)
- [Report a catalog listing](https://github.com/coldfeudal/snap-core-apps/issues/new?template=catalog-report.yml)
- [Catalog maintainer guide](docs/operations.md)
- [Project map](PROJECT_MAP.md)

An accepted listing confirms the publisher's record passed automated
validation. Review the app and its requested permissions before installation.
