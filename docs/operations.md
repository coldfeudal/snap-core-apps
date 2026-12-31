# Catalog maintainer guide

Use this guide to operate the registry, publish signed indexes and handle
delisting. To submit an app, see the [publisher guide](publish.md#publish-a-listing).

## Sparse checkout

```powershell
git clone --filter=blob:none --sparse --no-tags https://github.com/coldfeudal/snap-core-apps.git
cd snap-core-apps
git sparse-checkout set --cone --sparse-index docs scripts examples .github
git pull --ff-only
```

Git downloads commit and tree metadata. File contents under `entries/` come
on demand when an operation needs them. To add one shard to the worktree,
run `git sparse-checkout add entries/ab`. The built index is a release asset.

## Trust and publication

The listing record binds an Ed25519 public key to the package and metadata.
The bundled SDK example keeps its existing app ID and requires its original
publisher key and GitHub account. Reuse the signed package from the stable
Core build for the same version so its bundled and hosted copies are identical.
Submission automation preflights the PR head and changed-file count with
GitHub, reads only Git objects from contributor branches, trusts the validator at the
base revision, and restricts a PR to one regular JSON record. The validator
formats the accepted record and verifies that the formatted bytes still carry
the publisher's proof. The write job checks the PR head and commits that
formatted output. GitHub checks the
expected `main` revision as part of the branch update. If it moved, the
publisher updates the PR branch and the next validation uses the new base.
On success the workflow logs the catalog commit SHA and closes the matching
PR. GitHub displays it as closed because the workflow creates a catalog
commit instead of importing the contributor branch's history.
After acceptance, the bot cleans up same-repository submission branches
regardless of name. It preserves main, branches used by open PRs and
branches whose tip has changed since validation.
The repository Actions event policy allows `pull_request_target` only for
`.github/workflows/submissions.yml`. That workflow runs the base revision's
validator and reads the submitted Git object as data.
`CATALOG_AUTO_MERGE=true` enables writes by the workflow. The
[main ruleset](https://github.com/coldfeudal/snap-core-apps/rules/28513250)
protects the branch from deletion and force pushes and allows the workflow's
fast-forward commits.

Each validation or write job has a five-minute deadline. Each submission
changes at most one 32 KiB record. The same byte limit applies after formatting.
The registry admits at most 10,000
reserved IDs, including delisted IDs. It still accepts updates to existing
active records at capacity. These bounds protect individual runs and the
index. GitHub accounts alone do not prevent coordinated spam. Maintainers can
turn off automatic acceptance with `CATALOG_AUTO_MERGE=false` and use
GitHub's repository interaction limits during a flood.

The publishing workflow reads the current protected `main`, uses the
`SNAP_CATALOG_SIGNING_KEY` repository secret, and publishes one signed
`snap-core-apps.catalog` asset containing all active listings.
Keep a secure backup of the signing key. Build Snap Core with
the stable release URL and the base64 DER Ed25519 public key as
`SNAP_CATALOG_URL` and `SNAP_CATALOG_PUBLIC_KEY` for alternative feeds.
`CATALOG_PUBLISH=true` enables publication after each accepted submission.
A separate job with only `actions: write` dispatches `publish.yml` on `main`.
Manual runs and a six-hour fallback schedule use the same queue. One run
can be active and one pending. Unchanged inputs skip the build. Changed
inputs wait until five minutes after the last publication, then read
`main` again. Further submissions do not reset this deadline.
It republishes when the catalog records, moderation records or snapshot
generator change. Before signing, it runs the author and submission checks
against disposable Git repositories and fixture keys.

The on-wire format is a 64-byte Ed25519 signature followed by the signed
payload. The payload is an ASCII format marker followed by gzip-compressed
UTF-8 JSON. The marker is `SNAPCAT` followed by the decimal schema number.
The JSON contains `schema`, monotonic `sequence` and `entries`. The
publisher picks the minimum schema that preserves the included fields.
Check reader support before merging records that increase the schema.
Localized listings require schema 11 or higher. For SDK changes, verify
the public installer, publish matching types and guides, check the
[capability index](capabilities.md) links and add public documentation
commit links to the Core release notes.

`snapshot-legacy` generates a separately signed export that uses the
`default` metadata values. The remaining fields still determine the
minimum reader schema. The production workflow publishes the single
canonical catalog asset. Publication checks GitHub's latest stable release
independently of app prereleases.

## Reports, delisting and recovery

[Report a catalog listing](https://github.com/coldfeudal/snap-core-apps/issues/new?template=catalog-report.yml)
with its app ID, version and public evidence. Reports are public and
maintainers review them. Delisting affects discovery after clients fetch the
new index. Installed packages and offline copies remain on the device.

Publishers can request [withdrawal of their own listing](publish.md#withdraw-a-listing).
The submission workflow deletes the entry from main after verifying the
publisher account and signed proof. Publication applies on the next run.
Use the steps below for maintainer-enforced moderation.

1. Find the record at `entries/<prefix>/<app-hash>.json`. Its filename is the
   SHA-256 of the UTF-8 app ID. Add `revocations/<app-hash>.json` containing
   `{}` in a new maintainer commit on `main`. Keep the original entry.
2. Dispatch **Publish signed catalog** from `main` for an immediate delisting.
   The signed release excludes the app and submission validation rejects
   later changes to its record while the marker exists.
3. If the delisting was a mistake, revert the marker commit and dispatch
   again. This restores the original publisher and version under a higher
   index sequence.

For a bad app release, delist it or have the publisher ship the fix with a
newer signed package version. For a bad index, correct the inputs on
`main` and publish a fresh snapshot with a higher sequence. Keep the
existing releases and the publisher's version history. Clients with a
verified snapshot reject earlier sequences and conflicting bytes at the
same sequence.

See [publisher recovery and ownership](publish.md#publisher-recovery-and-ownership)
for lost keys, account access and team handovers.
