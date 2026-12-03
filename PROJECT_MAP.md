# Snap Core app catalog

- `.github/ISSUE_TEMPLATE/catalog-report.yml` — Structured reports for published listings.
- `.github/ISSUE_TEMPLATE/sdk-capability.yml` — SDK capability requests with behavior, workload and permission requirements.

- `.github/workflows/`
  - `submissions.yml` — Validates data-only pull requests and commits their verified records when enabled.
  - `publish.yml` — Signs a snapshot from the current catalog and publishes it as a release asset.
- `docs/`
  - `publish.md` — App authors' package and submission guide.
  - `operations.md` — Maintainer guide for publishing signed indexes, sparse checkout and delisting.
  - `sdk/` — Versioned references and standalone type declarations generated from the Core app bridge.
    - `v1.d.ts`
    - `v1.md`
- `entries/<prefix>/<sha256>.json` — Signed records grouped by the first byte of the app ID hash.
- `revocations/<sha256>.json` — Maintainer-controlled delisting markers.
- `examples/timer/` — Minimal notification-capable sandboxed app with an HTML view, script and manifest.
  - `index.html`
  - `main.js`
  - `snapp.json` — App manifest
- `scripts/catalog.mjs` — Standalone schema, publisher proof and index tool built from the Snap Core contract.
- `scripts/pack-app.mjs` — Standalone publisher key generator and signed package builder.
- `scripts/publish-app.mjs` — Prepares signed catalog records from verified packages and uploads public release assets.
- `scripts/invite-app.mjs` — Manages local invitations and encrypts, decrypts and uploads invitation-only release assets.
- `scripts/author-tools.test.mjs` — Isolated publisher preparation, rotation and tamper checks.
- `scripts/snapp.mjs` — Installable author command and interactive menu over the standalone scripts.
- `package.json`, `package-lock.json` — Author command, npm scripts and pinned CLI dependency.
- `.gitignore` — Excludes private keys, local packages and generated indexes.
- `README.md` — Catalog purpose and quick links.
- `PROJECT_MAP.md` — Tracked files and record layout.
