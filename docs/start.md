# Your first Snap Core app

Use the [capability index](capabilities.md) to find SDK methods and permission requirements.

Use Snap Core and Node.js 22.12 or later. Install the author CLI once with
`npm install -g github:coldfeudal/snap-core-apps` (requires Git). Alternatively,
download the public catalog source, run `npm ci` there and use
`node /path/to/snap-core-apps/scripts/snapp.mjs` instead of `snapp`.
No publisher account or signing key is needed to start.

## Create and run

From a parent directory, choose a new folder. Choose an available app ID.

```sh
snapp init my-notes --id example-notes
cd my-notes
snapp doctor web
```

Already have a web project? Follow the [migration guide](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/migrate.md).
If this README is inside a generated project, start at the next step.

1. In Snap Core open **Settings → App development** and enable **Allow apps to run in development mode**.
2. Select **Choose HTML**, pick `web/index.html`, then **Run HTML**.
3. Expect **First launch**. Close and reopen the same workspace to see **Last opened**.
   Edit `web/app.js` and save to check automatic reload. Restart after manifest edits.

The starter runs offline without a dependency install. The host provides
`window.snapApp`. Opening the file in an ordinary browser won't load that bridge.
`web/` contains the entire package input. Edit `web/snapp.json` for identity,
version and permissions. Keep `sdk/` and `window.d.ts` in the project for editor
support. See the [API reference](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/sdk/v1.md).
For a dual web/desktop build check `typeof window !== "undefined" && window.snapApp`
before using the bridge.

## Try a permission

Add `"notifications"` to the manifest's `capabilities` array. Put a button with
`id="enable"` in the HTML and add this to the external module:

```js
document.getElementById("enable")?.addEventListener("click", async () => {
  const granted = await window.snapApp.requestPermission("notifications");
  if (status) status.textContent = granted ? "Notifications enabled" : "Notifications off";
});
```

Request access from the focused app window when the user asks for the feature.
Keep the rest usable after denial. Development grants can be automatic.
Check denial, approval and revocation on a regular installation.

## Sign and install locally

Run from the project directory. Create the key once in a private location outside
the repository. Keep it for every update. Replace the sample paths if necessary.

```sh
snapp doctor web
snapp app keygen ../notes-private.pem
snapp app build web ../notes-private.pem ../notes-1.0.0.snapp
snapp app inspect ../notes-1.0.0.snapp
```

Check the ID, version and publisher fingerprint. In **Catalog → From file**
select the package, review permissions and launch it from **Installed**.
The installed app has separate private data. A first launch here is expected.
Change a file, increment the version, rebuild and install with the same key to
test an update. Use a fresh output filename each time.

## If something fails

| Symptom | Next check |
| --- | --- |
| Missing manifest | Run `snapp doctor` on the directory that directly contains `snapp.json`. |
| Missing entry | Match the entry's relative path and case to the built files. |
| Unsupported manifest | Check field names, update the CLI and compare with the target Core version. |
| Works in development only | Check installed grants, local assets, CSP and the signed output directory. |
| Permission denied | Check the declaration, global rule, app grant and window focus. Never loop on denial. |

[Publishing and updates](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/publish.md) ·
[Automation checklist](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/agent.md)
