# Build and publish a Snap Core app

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

The standalone `node scripts/*.mjs …` commands in this guide are also
available. They accept the same arguments as before and run without
installing any JavaScript dependencies. Release uploads require GitHub CLI.

## Run the timer locally

Use an installed or development build of Snap Core with App API 1, plus
Node.js 22.12 or later. Run these commands from the catalog checkout.
Generate the key once and keep it outside the catalog and app directories.

```sh
node scripts/pack-app.mjs keygen ../publisher.pem
node scripts/pack-app.mjs build examples/timer ../publisher.pem ../timer.snapp
node scripts/pack-app.mjs inspect ../timer.snapp
```

In Snap Core, open **Установить из файла**, choose `timer.snapp`, review the
publisher and permissions, then open the installed timer. Press **Start five-second timer**.
With the notification grant, a card appears when the timer ends. Repeat with
the grant disabled from the app's settings to test its fallback message.

## Develop an app

Copy [the runnable timer](../examples/timer/) to a project of your own. The
app root contains `snapp.json`, the entry HTML file and bundled assets.
Use separate files for scripts and styles and bundle dependencies to local
assets. API 1 runs the app in a sandboxed web window with its own origin.
Scripts can call the [App API 1 reference](sdk/v1.md) through
`window.snapApp`. Copy the [standalone declarations](sdk/v1.d.ts) into a
TypeScript or checked JavaScript project for editor completion.

Set `schemaVersion` to `1`, `coreApi` to `{"min":1,"max":1}`, and
`entry` to a relative HTML path like `index.html`. Use a numeric three-part
version such as `1.0.0`. Public app IDs start with the publisher's lowercase
GitHub username followed by a hyphen, for example `example-timer`. List the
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

For each local iteration, rebuild the web assets, increase the package
version and rebuild with the same signing key. Install the new package
through **Установить из файла**. Replacing an installed app with changed
bytes requires a newer version. Use the same ID and signing key to retain
private data across updates. A dedicated hot-reload mode is planned.

## Publish a listing

1. Host the signed `.snapp` at a pinned GitHub commit, in a GitHub Release
   (a separate binaries repository is fine), or at an HTTPS endpoint using
   the default port. Snap Core asks the user before contacting a publisher site.
2. Create an entry such as the one below. Get the publisher fingerprint,
   hash and byte count with `node scripts/pack-app.mjs inspect timer.snapp`. Run
   `node scripts/catalog.mjs attest entry.json publisher.pem`. Save stdout as
   UTF-8 at the path printed on stderr, then submit that one file through a PR.
   If `main` advances while the request is being checked, update your branch
   from `main` and push to retry. An accepted PR closes and its workflow links
   the commit containing the record.
3. To publish an update, repeat with the same app ID, GitHub account and
   publisher key. Increment the version and replace that same record.

```json
{
  "id": "example-timer",
  "name": "Timer",
  "version": "1.0.0",
  "coreApi": {"min": 1, "max": 1},
  "capabilities": ["notifications"],
  "namespace": "example",
  "description": "A desktop timer",
  "tags": ["timer"],
  "runtime": "sandbox",
  "publisher": "<SHA-256 of the DER public key>",
  "digest": "<SHA-256 of the .snapp file>",
  "bytes": 4821,
  "source": {"kind": "release", "repository": "example/timer-releases", "tag": "v1.0.0", "asset": "timer.snapp"}
}
```

For a pinned source, use
`{"kind":"commit","repository":"example/timer","commit":"<40-character commit>","path":"dist/timer.snapp"}`.
For HTTPS, use `{"kind":"external","url":"https://example.com/timer-1.0.0.snapp"}`.
The listing and package must agree on ID, title, version, publisher,
compatibility, capabilities, byte count and hash.

An optional `image` object accepts `repository`, a pinned `commit`, the
PNG `path`, SHA-256 `digest` and exact `bytes`. Host the image in GitHub.
Use a PNG no larger than 512 KiB or 1024 × 1024 pixels. Core fetches it
when a user opens the listing details.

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

Run your local package in Snap Core before submitting it. See
[catalog operations](operations.md#reports-delisting-and-recovery) for
listing reports and publisher recovery.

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
`.snapp` from the packer. This workflow installs via **Установить из файла**
after the recipient decrypts the package locally. It covers the author
workflow while catalog discovery, automatic encrypted updates and
`snapp://` imports are planned in Core.

```sh
node scripts/invite-app.mjs init ../private/timer.snapp-invites.json ../timer-1.0.0.snapp
node scripts/invite-app.mjs issue ../private/timer.snapp-invites.json alice
node scripts/invite-app.mjs export ../private/timer.snapp-invites.json alice ../private/alice.snapp-invite
node scripts/invite-app.mjs encrypt ../private/timer.snapp-invites.json ../timer-1.0.0.snapp ../publisher.pem ../release-1
```

Create the private directory outside the checkout and keep it accessible
only to the publisher. Back up the local state and signing key. The state
contains the active invitation secrets. Send each invitation file privately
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

The access file exposes the publisher's verification key, opaque IDs and
the number of active invitations. The title, real app ID and version are
inside authenticated encrypted metadata. Use opaque tags and release titles
when those details should stay private. The hosting account and asset sizes
are still visible to anyone who can view the release.
