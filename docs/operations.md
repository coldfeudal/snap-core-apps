# Catalog operations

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
Submission automation preflights the PR head and changed-file count with
GitHub, reads only Git objects from contributor branches, trusts the validator at the
base revision, and restricts a PR to one regular JSON record. The write job
checks the PR head and commits only those validated bytes. GitHub checks the
expected `main` revision as part of the branch update. If it moved, the
publisher updates the PR branch and the next validation uses the new base.
On success the workflow logs the catalog commit SHA and closes the matching
PR. GitHub displays it as closed because the workflow creates a catalog
commit instead of importing the contributor branch's history.
`CATALOG_AUTO_MERGE=true` enables writes by the workflow. The
[main ruleset](https://github.com/coldfeudal/snap-core-apps/rules/28513250)
protects the branch from deletion and force pushes and allows the workflow's
fast-forward commits.

Each validation or write job has a five-minute deadline. Each submission
changes at most one 8 KiB record. The registry admits at most 10,000
reserved IDs, including delisted IDs. It still accepts updates to existing
active records at capacity. These bounds protect individual runs and the
index. GitHub accounts alone do not prevent coordinated spam. Maintainers can
turn off automatic acceptance with `CATALOG_AUTO_MERGE=false` and use
GitHub's repository interaction limits during a flood.

The publishing workflow reads the current protected `main`, uses the
`SNAP_CATALOG_SIGNING_KEY` repository secret, and signs two assets from
the same commit and sequence for one versioned release.
`snap-core-apps.catalog` keeps the stable URL and v1/v2 format. It includes
listings with only `notifications` and `alerts`.
`snap-core-apps-v4.catalog` includes the full set. Replacing a compatible
version with a version that declares an extended capability removes that
listing from the compatibility asset. Existing installations remain.
Keep a secure backup of the signing key. Build Snap Core with
the stable release URL and the base64 DER Ed25519 public key as
`SNAP_CATALOG_URL` and `SNAP_CATALOG_PUBLIC_KEY` for alternative feeds.
`CATALOG_PUBLISH=true` enables automatic publication on the schedule.
Maintainers can run it on demand. Publish both assets and verify the
live endpoints with both client generations before setting
`CATALOG_EXTENDED_SUBMISSIONS=true`. That setting allows records with the
`background` or `internet` capability to pass submission validation.

The on-wire format is a 64-byte Ed25519 signature followed by the signed
payload. The payload is an ASCII format marker followed by gzip-compressed
UTF-8 JSON. The marker is `SNAPCAT4` for background listings, `SNAPCAT3`
for internet listings, `SNAPCAT2` for pinned details and `SNAPCAT1` otherwise.
The JSON contains `schema`, monotonic `sequence` and `entries`. Future
incompatible formats keep the signature framing and advance the format
number, so an older client can authenticate the update notice. Publication
checks GitHub's latest stable release independently of app prereleases.

## Submission branches

[Publishers submit from their own forks](publish.md#publish-a-listing).
Push access to the catalog is reserved for its maintainers and authorized
automation. A fork PR gives its author a place to update the proposed JSON
until the submission is accepted. The author manages their fork and its
branches. The workflow leaves them alone.

Maintainers can use a temporary branch in the catalog repository for an
internal test. The `codex/catalog-*` prefix came from the timer test branches.
The cleanup rule applies only to branches with that prefix in this repository.
After acceptance, the workflow deletes one if its tip still matches the
accepted head and no open PR uses it. Closed submissions without an acceptance
commit are reviewed individually before their temporary branches are deleted.

## Reports, delisting and recovery

[Report a catalog listing](https://github.com/coldfeudal/snap-core-apps/issues/new?template=catalog-report.yml)
with its app ID, version and public evidence. Reports are public and
maintainers review them. Delisting affects discovery after clients fetch the
new index. Installed packages and offline copies remain on the device.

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

## Publisher recovery and ownership

An app ID is permanently bound to its namespace and signing key in this
format. Recover a lost signing key from a backup and recover GitHub access
through GitHub before submitting updates. A team handover can preserve the
same app ID only if the existing namespace and key remain under authorized
control. If the key is compromised, ask the maintainers to delist the app.
If the key is lost without a backup or the publisher namespace changes,
publish under a new ID with a new key. Users install that app separately.
Core enforces the original publisher on installed apps and when reusing
retained data, so editing the catalog alone cannot transfer either.

Catalog CI validates metadata and publisher proof without downloading an
app's payload. Snap Core verifies the actual package when a user downloads
it. An external host can learn the connecting IP once the user consents.
