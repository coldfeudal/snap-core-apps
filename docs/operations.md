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
Submission automation reads only Git objects, trusts the validator at the
base revision, and restricts a PR to one regular JSON record. The write job
checks the PR head and commits only those validated bytes. GitHub checks the
expected `main` revision as part of the branch update. If it moved, the
publisher updates the PR branch and the next validation uses the new base.
On success the workflow logs the catalog commit SHA and closes the matching
PR. GitHub displays it as closed because the workflow creates a catalog
commit instead of importing the contributor branch's history.
Before activating `CATALOG_AUTO_MERGE=true`, verify the workflow with a
disposable submission, including the GitHub App's write access to `main`
under the repository rules and handling of two competing updates.

The publishing workflow reads the current protected `main`, uses the
`SNAP_CATALOG_SIGNING_KEY` repository secret, and writes the signed index to a
versioned release. Keep a secure backup of that key. Build Snap Core with
the stable release URL and the base64 DER Ed25519 public key as
`SNAP_CATALOG_URL` and `SNAP_CATALOG_PUBLIC_KEY`. Enable scheduled publication
with `CATALOG_PUBLISH=true` after verification. Maintainers can run it on demand.

The on-wire format is a 64-byte Ed25519 signature followed by the signed
payload. The payload is an ASCII format marker followed by gzip-compressed
UTF-8 JSON. The registry uses `SNAPCAT1` for the basic index and `SNAPCAT2`
when a listing includes a pinned details reference.
The JSON contains `schema`, monotonic `sequence` and `entries`. Future
incompatible formats keep the signature framing and advance the format
number, so an older client can authenticate the update notice. Roll back
listings by publishing the corrected entry set with a higher sequence.
For delisting, maintainers can add `revocations/<app-hash>.json` on `main`.
The presence of the file excludes the ID from the next index and stops
new submissions for it. Keep the original record and its history.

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

The GitHub workflow, signing secret and remote feed must be verified before
enabling production installations.
