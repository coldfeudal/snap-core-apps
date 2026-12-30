# Test a signed app in a disposable profile

Download the [0.1.11 author runtime](https://github.com/coldfeudal/snap-core-releases/releases/download/v0.1.11/snap-author-runtime-0.1.11.zip)
or use the exported **Snap Core author runtime** for the Core build you want to
test. Check its `package.json` for the required stock Electron version.
The export is a separate artifact maintained by Snap Core. The installed
Snap Core executable does not accept scenario commands. The author runtime
can run from its extracted folder without a Core source checkout.

From PowerShell, after extracting the runtime and setting up the matching
stock Electron locally:

```powershell
node .\snap-author-runtime\run-author-scenario.mjs .\node_modules\electron\dist\electron.exe .\scenario.json 30000
```

The last argument is an optional timeout in milliseconds. Use a package
produced by [the signing tools](publish.md). The path to it is relative to
the scenario file. Use scenarios and packages you trust. Scenario scripts
run in the app renderer and can exercise the same SDK it normally uses.

```json
{
  "schema": 1,
  "archive": "./example.snapp",
  "grants": [],
  "origins": [],
  "steps": [
    {
      "name": "Packaged page can access the SDK",
      "type": "assert",
      "script": "return Boolean(window.snapApp && document.body)"
    }
  ]
}
```

Each `assert` runs an async function body and passes when it returns
`true`. Wait for the app's own readiness signal inside the assertion if
necessary. The runner reports JSON on stdout and exits nonzero at the first
failure. The report lists completed steps and identifies the failing step
or runtime phase. Keep independent cases in separate scenarios so one
failure does not prevent the others from running.

For private-data quota tests, `grants` can include the declared
`storage:<bytes>` request. It also accepts declared `timers`,
`background`, `alerts` and `alerts-unfocused` requests. Change those four
permissions after launch with a step such as
`{"name":"Revoke timers","type":"permission","permission":"timers","allowed":false}`.

For brokered networking tests, start your fixture separately on loopback.
Use the same exact HTTP(S) origin in the package manifest's
`localNetworkOrigins` and the scenario's `origins`. Use a step such as
`{"name":"Grant fixture","type":"origin","origin":"http://127.0.0.1:8123","allowed":true}`.
Set `allowed` to `false` to revoke it. An origin entry alone does not grant
access. You can assert denial before the grant, send a request through
`snapApp.internet`, then assert denial again after revocation.

The runner uses hidden Electron windows, a new profile for every invocation
and no desktop shortcut. It cleans the profile after Core exits, including
on scenario failure and timeout. Use interactive Core or the relevant
platform tooling to verify native dialogs, Windows registrations,
unrestricted Node backends and the contained WebView2 host.
