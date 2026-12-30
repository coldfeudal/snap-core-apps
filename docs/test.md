# Test a signed app in a disposable profile

Download the [0.1.12 author runtime](https://github.com/coldfeudal/snap-core-releases/releases/download/v0.1.12/snap-author-runtime-0.1.12.zip)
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

The number after the scenario is an optional timeout in milliseconds. Use a package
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

Each invocation uses hidden Electron windows by default, a fresh temporary
profile and no desktop shortcut. The CLI cleans up after exit. Windows timeout
handling terminates the current process tree. A temporary profile cannot
contain unrestricted Node code or undo writes outside the profile.

## Schema 2 with Core 0.1.12

Use the separate runtime above. Schema 1 still runs existing main-window
scenarios. Set `"schema": 2` for the steps below. The host resolves a child
by its package entry and optional key, waits for its main document and fails
if the child is missing or closed. Omit `target` for the main window.
Omitting the key selects the unkeyed instance only. Wait for the app's
open promise before addressing a new child.

```json
{
  "schema": 2,
  "archive": "example.snapp",
  "steps": [
    {"name":"Open A","type":"assert","script":"return await snapApp.windows.openChild('settings.html',{frame:'none'},{id:'a'},'a')"},
    {"name":"Open B","type":"assert","script":"return await snapApp.windows.openChild('settings.html',{frame:'none'},{id:'b'},'b')"},
    {"name":"Inspect A","type":"assert","target":{"entry":"settings.html","key":"a"},"script":"return (await snapApp.windows.launchData()).id==='a' && await snapApp.windows.maximize()===false"},
    {"name":"Check frame","type":"window","action":"state","target":{"entry":"settings.html","key":"a"},"expect":{"frame":false,"maximizable":false}},
    {"name":"Close A","type":"window","action":"close","target":{"entry":"settings.html","key":"a"}},
    {"name":"B survived","type":"assert","target":{"entry":"settings.html","key":"b"},"script":"return (await snapApp.windows.launchData()).id==='b'"},
    {"name":"Parent survived","type":"assert","script":"return Boolean(document.body)"}
  ]
}
```

### Window controls

Only the test host accepts these steps. Add `--visible` on an isolated
desktop for activation and pointer input. Visible windows may take focus.

- `window` accepts `action` values `focus`, `minimize`, `restore` (all require
  visible mode), `close` (waits for destruction) and `state`. Supply a nonempty
  `expect` subset of `x`, `y`, `width`, `height` (Electron bounds in DIP),
  `frame` (configured native frame), `focused`, `visible`, `minimized`,
  `maximized` and `maximizable`. State checks retry for up to four seconds.
- `{"name":"Hit minimize","type":"pointer","selector":"[data-minimize]"}`
  sends Electron mouse input to a focused window. Use a selector with an
  uncovered center or integer content coordinates `x` and `y`. Follow with
  a state or DOM assertion to verify the effect. This exercises the content
  area. Use native desktop testing for OS drag regions and physical mouse input.
- With `--output=existing-directory`, use
  `{"name":"One window","type":"capture","file":"a.png","target":{"entry":"settings.html","key":"a"}}`.
  Captures only that window's web contents. Use a fresh basename of letters,
  digits, underscores or hyphens followed by `.png`. Existing files are protected.

### Reviewed Node fixtures and maintenance

Review the complete archive including backend code before running it. Node
can execute programs and access your files outside the temporary profile.
Compute the lowercase SHA-256 with
`(Get-FileHash .\example.snapp -Algorithm SHA256).Hash.ToLowerInvariant()`.
Pass `--approve-node=<hash>` once for each reviewed archive. This only permits
a grant decision in this invocation. An archive change needs a separate hash
and fresh consent. Keep approvals outside scenario files.

For a required backend set `"backend":"grant"` at the scenario root before
the first launch. Optional backends can start with the renderer alone. Use
`{"name":"Approve","type":"backend","decision":"grant"}` or choose `deny` or
`revoke`. After granting, use `stop` then `launch` and poll
`await snapApp.backend.status()` until `running`. Revocation stops an active
optional worker. A required backend can also close the app.

Each step needs a name. The initial archive installs and launches automatically.
Continue within the same temporary profile with these steps:

```json
[
  {"name":"Save","type":"assert","script":"await snapApp.data.set('key','saved');return true"},
  {"name":"Update","type":"update","archive":"v2.snapp"},
  {"name":"Review reset","type":"installed","present":true,"version":"1.0.2","approved":false},
  {"name":"Launch update","type":"launch"},
  {"name":"Preserved","type":"assert","script":"return await snapApp.data.get('key')==='saved'"},
  {"name":"Keep data","type":"remove","deleteData":false},
  {"name":"Removed","type":"installed","present":false},
  {"name":"Install again","type":"install","archive":"v2.snapp"},
  {"name":"Reopen","type":"launch"},
  {"name":"Retained","type":"assert","script":"return await snapApp.data.get('key')==='saved'"},
  {"name":"Erase","type":"remove","deleteData":true},
  {"name":"Fresh install","type":"install","archive":"v2.snapp"},
  {"name":"Open fresh","type":"launch"},
  {"name":"Empty","type":"assert","script":"return await snapApp.data.get('key')===null"}
]
```

This example assumes a renderer-only fallback and an optional backend in v2.
Use the same app ID and publisher for both signed packages. Approve a required
backend between update or reinstall and launch. The `installed` check requires
`present` and optionally checks `version`, `approved` and `running`.
