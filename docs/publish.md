# Build and publish a Snap Core app

[Create an app](start.md) · [Port a project](migrate.md) · [Automation checklist](agent.md)

See [capabilities by task](capabilities.md) for SDK methods and integration guides.

## Author CLI

With Node.js 22.12 or later, install the `snapp` command directly from the
public repository, or use `npm ci` in a checkout.

```sh
npm install -g github:coldfeudal/snap-core-apps
snapp
snapp --help
snapp app build ./dist ./publisher.pem ./timer.snapp
snapp release prepare ./timer.snapp ./publisher.pem ./listing.json ./submission
snapp invite encrypt ./private/timer.snapp-invites.json ./timer.snapp ./publisher.pem ./release
```

In an interactive terminal, run `snapp` without arguments to choose an
operation and enter its inputs one at a time. Enter paths without quotes in
the menu. Use subcommands and arguments in shell scripts or CI. Each group
has its own help, for example `snapp invite --help`. To run from a checkout
after `npm ci`, use `npm run snapp -- app inspect ./timer.snapp`.

Run the standalone `node scripts/*.mjs` commands from a catalog checkout.
They run without installing JavaScript dependencies. Release uploads require
GitHub CLI.

Use `snapp app format ./dist/snapp.json` or `snapp catalog format ./submission/record.json`
to format a local file. Add `--check` to validate formatting without writing.
The submission workflow formats accepted catalog records before committing them.
It uses two-space indentation, LF line endings and the schema's field order.
Array elements stay in submission order. If an older tool signed an unordered
map inside a listing and its signature cannot survive formatting, prepare the
listing again with the current CLI before submitting it.

## Run the example app locally

Use a recent Snap Core build that includes the SDK services used by the
[example app](../examples/sdk-example/) and Node.js 22.12 or later.
Run these commands from the catalog checkout.
Generate the key once and keep it outside the catalog and app directories.

```sh
node scripts/pack-app.mjs keygen ../publisher.pem
node scripts/pack-app.mjs build examples/sdk-example ../publisher.pem ../sdk-example.snapp
node scripts/pack-app.mjs inspect ../sdk-example.snapp
```

In Snap Core, open **Catalog → From file**, choose `sdk-example.snapp`,
review the requested permissions, then open the installed app. Start with
**Usage examples** to request a grant, send one notification, show a
dialog, or open a dropdown. Try the notification with its grant enabled and
revoked to see how the app handles both results.

The same app includes opt-in load scenarios for limits, including 120
notification requests and ten concurrent dropdown requests. Some scenarios
require an installed app, separate approval in Core, a configured PostgreSQL
profile, or a test network endpoint. Start the optional background service
from the installed app's settings. It sends one notification per wake by
default. Enable **Enable background load** in the app to test a burst on
the next wake, then disable it after testing.

Production apps should request access when needed, cap concurrent operations,
and handle denial and throttling. Check the deadlines, timeouts and retry delays
that Core returns. If the result has only a denial or quota code, yield and let
the user retry later instead of immediately resubmitting the request.

## Develop an app

Use [the runnable example](../examples/sdk-example/) to see how to call the SDK.
The app root contains `snapp.json`, the entry HTML file and bundled assets.
Use separate files for scripts and styles and bundle dependencies to local
assets. API 1 runs the app in a sandboxed web window with its own origin.
Scripts can call the [App API 1 reference](sdk/v1.md) through
`window.snapApp`. Install the [SDK package](sdk/v1-package/) from a
local catalog checkout with `npm install -D <catalog-checkout>/docs/sdk/v1-package`.
Add `import type {} from "@coldfeudal/snap-app-sdk/window"` in a declaration
file included in the app project to opt in to the window types. You can also
include the [standalone declarations](sdk/v1.d.ts) in a TypeScript or checked
JavaScript project. Snap Core supplies the runtime bridge.

Set `schemaVersion` to `1`, `coreApi` to `{"min":1,"max":1}`, and
`entry` to a relative HTML path like `index.html`. Use a numeric three-part
version such as `1.0.0`. Choose any available valid app ID, for example `timer`.
Set `namespace` in the listing to your lowercase GitHub username. List the
optional capabilities you use in `capabilities` or use `[]` for none. The
packer supports the legacy filename `snap.json` when `snapp.json` is absent.

`notifications` enables desktop notification cards. `alerts` enables a
Core-owned message dialog. At install, the user chooses which declared
permissions to grant. From an app action, call
`window.snapApp.requestPermission(capability)` when the feature needs a
grant. Core supports a persistent grant, a grant until the main app window
closes, and denial. Handle denial in the app. Sending notifications requires
a grant even after the diagnostic validation call succeeds.

For private persistent settings, use `window.snapApp.data`. This stores
strings and supports up to 128 keys per app, with up to 1 MiB per value.
Keys contain lowercase letters, digits, underscores or hyphens, start with
a letter or digit, and contain at most 63 characters. The user can keep or
delete app data when uninstalling.

### Request more private storage

For apps that need more than the default 5 MB of private storage, set
`storageBytes` in `snapp.json` to the requested total in bytes, above
5,000,000 and up to 128,000,000. The user can decline the increase and
still install the app. A focused main window can read the limit with
`snapApp.data.quota()` and ask again with `snapApp.data.requestQuota(bytes)`.

### Request a tray icon or sleep blocker

On Core versions that support this field, set `"desktopPermissions": ["tray",
"awake"]` in `snapp.json` to request approval at installation. Include only
the permissions the app uses. The app still calls the SDK from its main
window to start each lease. Core asks at runtime for any unapproved
request under the global **Ask** rule.

### Request a local HTTP server address

Use optional `protocolSchemes` and `fileExtensions` arrays to request Windows
handlers during installation. Each array accepts up to four exact names.
Use app-specific names. Core and the packer reserve the bundled IANA schemes,
Core's internal names and Windows and Chromium prefixes.
For example, use `"protocolSchemes": ["my-app-links"]` and
`"fileExtensions": [".my-app-data"]`. After the user approves a name,
the app still requests it from its main window through the SDK. Core
registers it if Windows has no conflicting handler and policy permits it.

On Windows, `"filesystemRead": true` requests separate approval at
installation for reading the files available to the OS user. Obtain a
document-scoped handle through the SDK. Use the file and folder pickers
when the app only needs access to specific user-selected data.

Use the optional `httpServerAddresses` array in `snapp.json` to show requested
IP addresses in the installation review. Each address is a separate choice.
For example, `["127.0.0.1", "::1"]` requests IPv4 and IPv6 loopback. Use
canonical IP literals and at most 16 distinct addresses. Unchecked declared
addresses are denied. Addresses outside the list still require runtime consent.

### Package a background service

For direct distribution to a Core build with background support, add
`"background"` to `capabilities` and add a manifest field such as
`"background": {"entry":"service.mjs","intervalMinutes":15}`. Include the
referenced JS or MJS file in the bundle. The schedule accepts whole minutes
from 5 through 1440. In Core, grant the background capability and enable the
schedule in the installed app's settings. The service uses
`window.snapBackground` for private data and granted notifications. Call
`window.snapBackground.finish()` when the work is done.

Use the same build, inspect and listing preparation commands for these
signed `.snapp` files. The catalog accepts listings with background and
internet capabilities.

### Run a development workspace

In Core, open **Settings → App development** and enable developer
mode. Choose one of these setups:

- **Choose HTML.** Select the entry file, such as `examples/sdk-example/index.html`.
  Core serves relative assets from the containing directory and uses the
  app identity and capabilities from a sibling `snapp.json` when present.
  An empty watch list watches the selected entry and JS, MJS and CSS files.
  Add relative patterns such as `assets/**/*.js` to replace the defaults.
  Core groups matching writes and reloads the app window.
- **Website.** Enter the exact page URL. HTTP is available on localhost
  and loopback IPs. For a hosted site, use HTTPS and a valid certificate.
  Serve assets from the same origin. For Vite, run
  `npm run dev -- --host 127.0.0.1` if your dev script starts Vite, and
  enter the URL it prints. Keep HMR on the same host and port as the page.

For a site with declared permissions, select its HTML file first and enable
**Use snapp.json from the selected HTML file's folder**. Start the workspace.
Standalone pages get a development identity with notifications and alerts.
For grant and revocation tests, use a regular installation. The installed copy can run
alongside the workspace with the same ID and has separate data and grants.
The workspace retains SDK data when reopened with the same file or site origin.
Restart it after changing `snapp.json`. Closing it releases its windows and
watcher. After restarting Core, start the workspace explicitly from settings.

### External workspace launch

In **App development → External launch**, enable external launch and copy the
profile's launch key. Put the key and launch parameters in a private local JSON
file and call the Core executable directly. The request filename must be
absolute. Run the command from a development tool or a local script.

```powershell
& "C:\Program Files\Snap Core\Snap Core.exe" --snap-dev -- "D:\dev\request.json"
```

```json
{
  "key": "replace with the copied snapp_ key",
  "directory": "D:\\dev\\my-app",
  "entry": "index.html",
  "watch": "**/*.js"
}
```

For a dev server, supply `server` as its URL and omit `entry` and `watch`.
Use `"directory": ""` for a server without a manifest. For a local manifest
entry point, omit `entry`. Set `"approveRequested": true` to approve the
declared permissions eligible for workspace approval. Requests default to
ordinary permission prompts. Native runtime review still requires the
interactive development page. The usual workspace sandbox, global permission
policy and single active workspace limit apply.

Keep the request file available until the workspace opens. Never commit the key.

### Package a local installation

Build your web assets into a directory containing `snapp.json` and its HTML
entry. Use the same signing key and app ID for each version, and increase the
numeric version whenever you package changed files. Build and verify it with
`snapp app build ./dist ../publisher.pem ../timer.snapp` and
`snapp app inspect ../timer.snapp`, then install through **Catalog → From file**.
The same package and permission review are used for locally installed updates.

### Test signed updates on a development channel

Use a test registry with the catalog scripts and a separate Ed25519 index key.
Keep both private keys outside Git. Build the first signed package and prepare
its listing with the [author CLI](#prepare-a-release-with-the-author-cli). Commit
the prepared `entries/` record to the test registry. The entry can point to
a pinned GitHub commit, a GitHub Release asset, or a package on the same HTTPS
host as the index. Save and serve each signed snapshot at the same HTTPS
URL on the default port. From the test registry in a POSIX shell:

```sh
node scripts/pack-app.mjs keygen ../dev-index.pem
node scripts/catalog.mjs snapshot HEAD 1 ../dev.catalog < ../dev-index.pem
node -e "const fs = require('node:fs'); const crypto = require('node:crypto'); console.log(crypto.createPublicKey(fs.readFileSync(process.argv[1])).export({format:'der',type:'spki'}).toString('base64'))" ../dev-index.pem
```

Generate the index key once. Use the printed base64 public key and the
`publisher` fingerprint from `snapp app inspect` in
**Settings → App development → Development update channel**.
Enter the app ID and HTTPS index URL. Save, select **Check for updates**
to download, and select **Run development build**. Automatic checks are opt-in
and run at launch and hourly while that development package is open. An update
is used on the next launch. The channel keeps its own package and SDK data
alongside the workspace and normal installations.

In PowerShell, pass the private key to the snapshot command with
`Get-Content -Raw ../dev-index.pem | node scripts/catalog.mjs snapshot HEAD 1 ../dev.catalog`.

For the next update, build with the same app signing key and ID and a higher
app version. Prepare and commit the updated publisher record, and sign a
snapshot with a higher sequence using the original index key. If the download
fails or is interrupted, launch the last verified version, repair the host or
listing, and check again. A listing repair requires a higher index sequence.
For a regression in the package itself, publish the fix as a higher app version.

### Test external hosting with two signed snapshots

Use the full catalog for this check. It exercises the publisher download
confirmation, which is separate from the development update channel.
Use a disposable Windows profile or VM with a test Core build configured for
your index URL and the matching index public key. If you have Core build
access, set `SNAP_CATALOG_URL` and `SNAP_CATALOG_PUBLIC_KEY` together before
building. If you use a provided test build, agree on the URL and send its
maintainer only the public key. The released client uses its own catalog feed.

The PowerShell 7.4+ example below uses Node, Git and a checkout of this public
repository. Run it from that checkout. Replace both HTTPS origins with
test endpoints you control that use port 443 and valid TLS. The publisher
box in Core identifies the second origin. The commands create local files
and commits in a temporary directory.

```powershell
$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$tools = (Resolve-Path scripts).Path
$publisherOrigin = 'https://downloads.example.com'
$indexUrl = 'https://catalog.example.com/snap-core-apps.catalog'
$lab = Join-Path ([System.IO.Path]::GetTempPath()) ("snap-catalog-" + [guid]::NewGuid())
$site = Join-Path $lab 'site'
$registry = Join-Path $lab 'registry'
$assets = Join-Path $lab 'assets'
$publisherKey = Join-Path $lab 'publisher.pem'
$indexKey = Join-Path $lab 'index.pem'
$null = New-Item -ItemType Directory -Path $site, $registry, $assets
node "$tools/snapp.mjs" app keygen $publisherKey
node "$tools/snapp.mjs" app keygen $indexKey
$indexPublicKey = node -e "const fs = require('node:fs'); const crypto = require('node:crypto'); console.log(crypto.createPublicKey(fs.readFileSync(process.argv[1])).export({format:'der',type:'spki'}).toString('base64'))" $indexKey
git -C $registry init --quiet

foreach ($sequence in 1, 2) {
    $version = "1.0.$($sequence - 1)"
    $name = "catalog-test-$version.snapp"
    $package = Join-Path $site $name
    @{
        schemaVersion = 1
        id = 'catalog-test'
        name = 'Catalog Test'
        version = $version
        entry = 'index.html'
        coreApi = @{ min = 1; max = 1 }
        capabilities = @()
    } | ConvertTo-Json | Set-Content (Join-Path $assets 'snapp.json')
    "<!doctype html><meta charset=utf-8><title>Catalog Test</title><p>Version $version</p>" |
        Set-Content (Join-Path $assets 'index.html')
    $listing = Join-Path $lab "listing-$sequence.json"
    @{
        namespace = 'catalog-test'
        description = 'External publisher fixture'
        tags = @('test')
        source = @{ kind = 'external'; url = "$publisherOrigin/$name" }
    } | ConvertTo-Json | Set-Content $listing
    node "$tools/snapp.mjs" app build $assets $publisherKey $package
    $staging = Join-Path $lab "submission-$sequence"
    $record = node "$tools/snapp.mjs" release prepare $package $publisherKey $listing $staging
    $destination = Join-Path $registry $record
    $null = New-Item -ItemType Directory -Force -Path (Split-Path $destination)
    Copy-Item -LiteralPath (Join-Path $staging $record) -Destination $destination -Force
    git -C $registry add -- entries
    git -C $registry -c "core.hooksPath=$lab/no-hooks" -c user.name='Catalog Test' -c user.email=catalog-test@example.invalid -c commit.gpgSign=false commit --quiet -m "Test version $version"
    Push-Location $registry
    try {
        Get-Content -Raw -LiteralPath $indexKey |
            node "$tools/catalog.mjs" snapshot HEAD $sequence (Join-Path $site "snapshot-$sequence.catalog")
    } finally {
        Pop-Location
    }
}
"Test artifacts: $site"
"Core index URL: $indexUrl"
"Core index public key: $indexPublicKey"
```

1. Upload `catalog-test-1.0.0.snapp` to the publisher origin, then serve
   `snapshot-1.catalog` at the index URL. Refresh the catalog and start an
   install. Cancel the publisher confirmation and check the publisher's
   access log for zero requests for the package. Retry, approve once, and
   open the installed app to see `Version 1.0.0`.
2. Upload `catalog-test-1.0.1.snapp` at the listed URL, then serve
   `snapshot-2.catalog` at the same index URL. Refresh the catalog. For the
   integrity check, temporarily serve the version 1.0.0 bytes at the 1.0.1
   package URL. Accept the external download and verify that Core refuses
   the update and still opens version 1.0.0. Restore the exact 1.0.1 bytes
   at that URL, retry and verify that the app now displays `Version 1.0.1`.
   Disable caching on the test endpoints or purge intermediate caches between
   responses so the client sees each change.
3. Keep the same Core profile and serve `snapshot-1.catalog` again. Refresh
   and verify Core keeps the last accepted snapshot. Installing the old
   signed archive through **Catalog → From file** should also refuse the
   downgrade. To publish a production fix, issue a higher app version and a
   higher snapshot sequence.

Remove the test files and TLS endpoints when finished. Upload only files from
`site`. Keep both private keys out of Git and off the web servers.

## Request an SDK capability

Use the permission-scoped SDK for every operation it supports. For an
unsupported operation, describe the full workflow and prototype it if useful.
A hybrid app can keep that part in an unrestricted Node backend with explicit
user approval while the renderer uses the permission-scoped SDK.

Once the requirements are clear, open one
[capability request](https://github.com/coldfeudal/snap-core-apps/issues/new?template=sdk-capability.yml)
for the related gaps in that workflow. After Snap Core adds the required
operations, migrate to the SDK and remove the corresponding backend code.
Include enough detail for a maintainer to reproduce the gap and check
the proposed behavior.

- Name the missing operation, the SDK and Core versions you tested, and the
  existing operations you tried.
- Explain the user task and which part of the app depends on this behavior.
  Mention any workable fallback and where it falls short.
- Give a small example with inputs, outputs and the expected behavior on error,
  cancellation, app exit and permission revocation where applicable.
- Estimate typical and peak usage. Include call frequency, concurrent calls,
  data size, and any latency or streaming requirements that affect the feature.
- Explain why existing permissions are insufficient, if applicable. Specify
  the minimum permission and resource scope. Describe what happens
  when the user declines or revokes access, what data crosses the app boundary,
  and whether another app can see or change it.
- If you have a shareable prototype or a working implementation, link it and
  mention its license, dependencies, and what Core could reuse.

For example, an app that imports photos could request read-only access to one
user-selected folder and change events while the window is open. The request
could state that a burst of 200 renamed files should arrive in batches and that
watching stops immediately when access is revoked. Use sample data and scrub
secrets, private URLs and personal information from logs and repro code.

## Publish a listing

1. Host the signed `.snapp` at a pinned GitHub commit, in a GitHub Release
   (a separate binaries repository is fine), or at an HTTPS endpoint using
   the default port. Snap Core asks the user before contacting a publisher site.
2. Prepare the signed entry with
   `snapp release prepare timer.snapp publisher.pem listing.json .`. The
   tool reads the signed manifest from the package and sets the runtime from
   its backend declaration. It prints the entry path to commit.
3. Fork [coldfeudal/snap-core-apps](https://github.com/coldfeudal/snap-core-apps).
   Create a branch in your fork from the catalog's current `main`, commit only
   that JSON file, and open a PR from your branch to
   `coldfeudal/snap-core-apps:main`. Choose any branch name in your fork.
   Write the PR title and description in English for new listings, updates and
   withdrawals. Keep the published app name and localized metadata as supplied.
   If the workflow reports that the base revision moved, sync your branch
   with the catalog's `main` and push again. On acceptance, the workflow logs
   the catalog commit and closes the PR. The listing appears in
   Snap Core after publication and refresh of the signed index. You can
   delete the submission branch and reuse the fork for later updates.
4. To publish an update, repeat with the same app ID, GitHub account and
   publisher key. Increment the version and replace that same record.

```json
{
  "namespace": "example",
  "description": "A desktop timer",
  "tags": ["timer"],
  "source": {"kind": "release", "repository": "example/timer-releases", "tag": "v1.0.0", "asset": "timer.snapp"}
}
```

For a pinned source, use
`{"kind":"commit","repository":"example/timer","commit":"<40-character commit>","path":"dist/timer.snapp"}`.
For HTTPS, use `{"kind":"external","url":"https://example.com/timer-1.0.0.snapp"}`.

### Package mirrors

Use a single source as before or an array of 1–8 distinct sources in the public
listing. All must serve identical signed bytes. For example:

```json
{
  "source": [
    {"kind": "release", "repository": "example/timer-releases", "tag": "v1.0.0", "asset": "timer.snapp"},
    {"kind": "external", "url": "https://example.com/timer-1.0.0.snapp"}
  ]
}
```

Preparation orders GitHub sources first, preserving relative order within
each group. Use release or commit records for GitHub's built-in redirect
policy. Explicit external URLs retain consent even on GitHub. The publish
command uploads only the first release if it is the first source. Stage
other copies yourself, or use prepare for fully manual hosting.
To repair links, sign a new submission changing only source with the original
key and package. Arrays require schema 13. Wait for compatible Core and
catalog tooling before submitting one.

### Localize a public listing

The listing can provide a locale map for `name`, `description`, `image`,
`screenshots` and individual screenshot captions. Each map requires
`default`. Add up to 32 canonical BCP 47 tags such as `ru` or `pt-BR`.
Core tries the exact language tag, then less specific tags, then `default`.
You can write `default` in any language and omit its matching tag.

```json
{
  "name": {"default": "Temporizador", "en": "Timer"},
  "description": {"default": "Un temporizador de escritorio", "en": "A desktop timer"}
}
```

Add these fields to `listing.json` alongside the namespace, tags and package
source. The default name must match the signed package manifest. With no
`name` field, the author tool uses the manifest's name. Each image variant
uses the ordinary pinned GitHub image reference. Each gallery variant keeps
its own screenshot order. Localized entries require Core with schema 11 support.

### Additional listing and manifest options

Use `internetHosts` for specific public destinations, such as
`["api.example.com", "*.assets.example.com", "1.1.1.1", "[2606:4700::1111]"]`.
A wildcard covers the named domain and its subdomains. Request the `internet`
capability if the app needs access to arbitrary internet destinations. Public
database profiles require that capability.

Use `localNetworkOrigins` for LAN destinations, such as
`["http://127.0.0.1:8080"]`. Include `"*"` in that list to request a separate
grant for the whole LAN. You may declare specific origins alongside it.
Keep database credentials out of the manifest.

On Windows, declare up to four custom extensions in `fileExtensions`, then
optionally map an extension to a packaged PNG in `fileTypeIcons`, for example
`{".project-doc": "icons/document.png"}`. Use a case-sensitive package-relative
path. PNGs are limited to 512 KiB and 1024 × 1024 pixels. Core applies the icon
when the app requests and receives the matching Windows association. A catalog
containing this field uses schema 7.

An app can suggest local SQLite quotas in `sqliteLimits`, with a shared
`total` and an optional `databases` map keyed by the SDK database name.
Use byte counts between 4,096 and 128,000,000. A `null` value for a named
database asks to remove its individual limit. Users decide at installation
and can change the quotas later. SQLite files still share the private storage
budget with the app's record data. Catalog entries using this field need a
Core version that supports schema 8.

`snapp release prepare` copies the verified package manifest into the
publisher-signed record as `installManifest`. Snap Core can then show the
package's permission requests before downloading it. The catalog binds the
manifest to the exact package hash, and Core checks both before installing.
For an existing listing, the registered publisher can add this field once
with the same version by preparing the original package and preserving every
other listing field.

An optional `image` object accepts `repository`, a pinned `commit`, the
PNG or WebP `path`, SHA-256 `digest` and exact `bytes`. Host the image in GitHub.
Use an icon no larger than 512 KiB or 1024 × 1024 pixels. Core fetches it
independently of the app package. WebP icons require Snap Core 0.1.3 or later.

An optional `details` object accepts the same reference fields with a
`.json` path and a file limit of 64 KiB. Commit the file in your public
GitHub repository and use the exact commit ID, file size and SHA-256.
The short description in the listing remains searchable. Core displays
the extended description and release notes as plain text.

```json
{
  "schema": 1,
  "id": "example-timer",
  "version": "1.0.0",
  "description": "Set a timer and receive a desktop notification when it ends.",
  "history": [
    {"version": "1.0.0", "notes": "First public release."}
  ]
}
```

Match the app ID and version to the listing. Use at most 8,000 UTF-16 code
units for the full description and 2,000 per note. The history can be empty
or contain up to 20 versions in descending order, ending at the earliest
release you want to show. The newest note can describe the listed version
or an older one.

Run your local package in Snap Core before submitting it. Catalog validation
checks the listing and publisher signature. Snap Core verifies the signed
package on download. If you host it externally, your host can see the
connecting IP when a user agrees to download it.

## Withdraw a listing

Start a branch in your fork based on the latest catalog main branch. From
your catalog checkout, use your original publisher key to sign the withdrawal
for the current record. Replace the contents of that record with the JSON
printed by this command.

```sh
npm run snapp -- catalog remove HEAD "$entry_path" "$publisher_key"
```

Set `entry_path` to the catalog-relative path under `entries/` and
`publisher_key` to the path of your publisher PEM.

Commit that one changed file and open a PR from your publisher account.
The workflow checks your account, signature and the exact published record,
then deletes the entry from main. If the record changed while the PR was
open, sign again against the current main. Discovery changes when the next
signed catalog is published. Installed copies remain available.

## Publisher recovery and ownership

App IDs are globally unique across publishers. The catalog
reserves 32 lowercase hexadecimal characters, alone or followed by a hyphen,
for invitation routing.

The app ID is bound to the publisher namespace and signing key. Recover a
lost signing key from backup or recover access to the publisher account
through GitHub before submitting updates. A team can keep the app ID during
a handover while it retains authorized control of the same account and key.

If a signing key is compromised, [report the listing](https://github.com/coldfeudal/snap-core-apps/issues/new?template=catalog-report.yml)
and ask for delisting. If the key is lost without a backup or the publisher
namespace changes, publish with a new app ID and key. Users install the new
app separately. Snap Core reserves the previous app's retained data for its
original publisher.

## Prepare a release with the author CLI

Put `namespace`, `description`, `tags` and `source` in a listing JSON file.
Optional `image` and `details` use the references above. The CLI fills the
remaining fields from the verified signed package and writes the record under
its expected `entries/` path in a fresh staging directory.

```sh
node scripts/publish-app.mjs prepare ../timer.snapp ../publisher.pem ../listing.json ../submission
```

For a public GitHub Release, create the release tag in the destination
repository and sign in to GitHub CLI. Use `publish` instead of `prepare` to
also upload the named asset. The local filename must match `source.asset`.
If upload fails, verify what GitHub received before retrying or submitting
the prepared record. Copy that one record into your catalog fork and open a
PR. An update uses a higher package version, a fresh staging directory and
the same app ID, publisher key and catalog record path.

## Test encrypted invitations

The invitation CLI works with Node.js 22.12 or later and uses the signed
`.snapp` from the packer.

Send the key or `.snapp-invite` file privately. For catalog discovery,
publish the signed access record. The public index exposes an opaque ID,
publisher, revision and encrypted asset locations, sizes and digests.
Recipients open **Catalog → Invitations** to verify access and install.
Reopen the invitation to check for updates. Revocation blocks future access
through Core. Recipients can keep previously decrypted files.

For a standalone transfer, decrypt locally and use **Catalog → From file**
with the resulting `.snapp`.

```sh
node scripts/invite-app.mjs init ../private/timer.snapp-invites.json ../timer-1.0.0.snapp
node scripts/invite-app.mjs issue ../private/timer.snapp-invites.json alice
node scripts/invite-app.mjs export ../private/timer.snapp-invites.json alice ../private/alice.snapp-invite
node scripts/invite-app.mjs encrypt ../private/timer.snapp-invites.json ../timer-1.0.0.snapp ../publisher.pem ../release-1
```

Create the private directory outside the checkout and keep it accessible
only to the publisher. Back up the local state and signing key. The state
contains the stable routing ID and active invitation secrets. Reuse it for
every release of the same app. Starting a new state file creates a different
routing ID. Send each invitation file privately
to its recipient. The release output holds two files with opaque filenames.
Upload those files to an existing GitHub Release in your binaries repository
with `upload`, or upload them together to your own HTTPS host.

```sh
node scripts/invite-app.mjs upload ../release-1/<revision>.access.json owner/binaries preview-1
node scripts/invite-app.mjs decrypt alice.snapp-invite <revision>.access.json timer.snapp
```

Recipients download both files into the same directory. To withdraw access,
run `revoke <state.snapp-invites.json> alice`, then run `encrypt` again with
a new output directory and upload the new pair. Each encryption creates a
fresh content key, so remaining recipients can use their previous invitation
files and the removed invitation cannot decrypt the new pair. Old assets
already obtained by a recipient can still be opened and redistributed.

### Include a localized listing

For a Core build with invitation access format 2 support, use
`snapp invite encrypt-listing STATE PACKAGE KEY OUTPUT LISTING`. `LISTING`
is a JSON file such as:

```json
{
  "name": { "default": "Timer", "en-GB": "Timer" },
  "description": { "default": "A desktop timer", "en-GB": "A desktop timer" },
  "image": "cover.png",
  "screenshots": [
    { "thumbnail": "preview.png", "image": "screenshot.png", "caption": "Main window" }
  ]
}
```

Only `name` and `description` are required. The default name matches
`snapp.json`. Use plain values or objects with a `default` and BCP 47
locale keys for the name, description, cover, screenshot list and captions.
Paths are relative to the listing file. Use PNG files with a cover up to
512 KiB and 1024 × 1024 px, up to six screenshots per locale, thumbnails up
to 256 KiB and 640 × 480 px, and full images up to 3 MiB and 2560 × 1600 px.
The encrypted access file is limited to 128 KiB. Upload from the generated
directory using an opaque release tag. The upload includes the encrypted
package, media and access file. Recipients using manual `decrypt` need only
the access and package files.

The access file exposes the publisher's verification key, opaque IDs and
the number of active invitations. The title, real app ID, version and optional listing are
inside authenticated encrypted metadata. Use opaque tags and release titles
when those details should stay private. The hosting account and asset sizes
are still visible to anyone who can view the release.
