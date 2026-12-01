# Publish a Snap Core app

1. Make a directory with `snapp.json`, an HTML entry point and local
   assets. Set `schemaVersion` to `1`, `coreApi` to `{"min":1,"max":1}`,
   and list any requested `notifications` or `alerts` capabilities.
   Use an app ID prefixed by your lowercase GitHub username and a hyphen.
   Use a numeric three-part version such as `1.0.0`.
   The packer also accepts `snap.json` in older projects. Keep one manifest.
2. With Node.js, run `node scripts/pack-app.mjs keygen publisher.pem`
   once, then `node scripts/pack-app.mjs build examples/timer publisher.pem timer.snapp`.
   Copy the example and change its app ID for your own submission. Use that
   same key for each later version. Keep a backup of the private key outside Git.
3. Host the resulting `.snapp` at a pinned GitHub commit, in a GitHub Release
   (a separate binaries repository is fine), or at an HTTPS endpoint using
   the default port. Snap Core asks the user before contacting a publisher site.
4. Create an entry such as the one below. Get the publisher fingerprint,
   hash and byte count with `node scripts/pack-app.mjs inspect timer.snapp`. Run
   `node scripts/catalog.mjs attest entry.json publisher.pem`. Save stdout as
   UTF-8 at the path printed on stderr, then submit that one file through a PR.
   If `main` advances while the request is being checked, update your branch
   from `main` and push to retry. An accepted PR closes and its workflow links
   the commit containing the record.
5. To publish an update, repeat with the same app ID, GitHub account and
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

Run your local package through **Установить из файла** in Snap Core before
submitting it. Verify the app works with permissions denied and requests
each capability only when needed. Use GitHub Issues to report abusive
listings, transfer or key-recovery requests.
