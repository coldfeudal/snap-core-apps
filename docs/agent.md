# Build and verify an app with automation

Write catalog pull request titles and descriptions in English. Keep the app name
and localized listing text in their original languages. See [publication](publish.md#publish-a-listing).

Check the [capability index](capabilities.md) before choosing an API.
Follow the method link for its signature and check the
[SDK limits and grants](capabilities.md#sdk-limits-and-grants) before provisioning
resources or choosing a transfer strategy.
Check optional methods on the target Core build.

Choose [New app](start.md) or [Existing project](migrate.md). The public CLI and
SDK supply the build contract. You can work without a Core source checkout.

| Need | Look here first |
| --- | --- |
| Manifest and runtime | `web/snapp.json` in a starter, `snap/snapp.json` in a migrated project |
| App source | `web/` in a starter, existing source layout in a migrated project |
| Package input | Directory that directly contains `snapp.json` and the built entry |
| SDK contract | [API reference](sdk/v1.md), generated types in `sdk/` or `snap/sdk/` |
| Signing and catalog | [Publish guide](publish.md) |

1. Identify the existing entry and build command. Use `snapp init --dry-run`
   before creating files. Use `--existing` for a project that already has sources.
2. Add the SDK calls and declare only the scopes the app uses. Check for the
   bridge at runtime if the app also runs on the web.
3. Build the app. Copy its manifest into the output directory if the build
   does not already do that. Run `snapp doctor <directory> --json`.
   Inspect the exit code and `ok` field. On failure check `code`, `file` when
   present, `message` and `hint`.
4. Sign and inspect the package. Verify the app ID, version, capabilities and
   runtime. Keep identity and key stable across updates.
5. Install via **Catalog → From file**. Verify that the app starts, the
   requested feature works after consent and the app handles denial and
   revocation. Test an update when changing persisted data or permissions.
   SDK calls that require focus must originate from a focused main window.
6. If you only ran static checks, report the install and permission checks as
   pending. Local packaging does not publish to the catalog.

Run checks against the intended Core release. `coreApi` sets the API range.
It does not identify which optional capabilities were implemented in a
particular Core release. The SDK package version identifies the Core source
used to generate it.
