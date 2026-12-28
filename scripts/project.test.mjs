import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("./snapp.mjs", import.meta.url));
function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "snap project "));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return (args, code = 0) => {
    const result = spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8", timeout: 15000 });
    assert.ifError(result.error);
    assert.equal(result.status, code, result.stderr + result.stdout);
    return { ...result, cwd };
  };
}

test("new project works offline, passes preflight and round-trips through signing", t => {
  const run = fixture(t);
  const { cwd } = run(["init", "new app", "--id", "example-notes", "--dry-run"]);
  assert.deepEqual(readdirSync(cwd), []);
  run(["init", "new app", "--id", "example-notes"]);
  const web = "new app/web";
  const report = JSON.parse(run(["doctor", web, "--json"]).stdout);
  assert.equal(report.id, "example-notes");
  assert.equal(report.ok, true);
  assert.equal(report.runtime, "web");
  assert.ok(existsSync(join(cwd, "new app/sdk/window.d.ts")));
  run(["init", "new app"], 1);
  run(["app", "keygen", "test.pem"]);
  run(["app", "build", web, "test.pem", "test.snapp"]);
  assert.equal(JSON.parse(run(["app", "inspect", "test.snapp"]).stdout).manifest.id, report.id);
});

test("existing project keeps its files and reports build errors without a signing key", t => {
  const run = fixture(t);
  const { cwd } = run(["doctor", "missing", "--json"], 1);
  const pkg = join(cwd, "package.json");
  writeFileSync(pkg, "{}");
  run(["init", ".", "--existing", "--id", "../bad"], 1);
  assert.deepEqual(readdirSync(cwd), ["package.json"]);
  run(["init", "--existing", "--id", "example-existing"]);
  run(["init", "--existing"], 1);
  assert.equal(readFileSync(pkg, "utf8"), "{}");
  const dir = join(cwd, "dist");
  cpSync(join(cwd, "snap/snapp.json"), join(dir, "snapp.json"));
  const doctor = (code = 0) => JSON.parse(run(["doctor", "dist", "--json"], code).stdout);
  const missingEntry = doctor(1);
  assert.equal(missingEntry.code, "missing-entry");
  assert.equal(missingEntry.file, "index.html");
  writeFileSync(join(dir, "index.html"), '<script type="module" src="./main.js"></script>');
  writeFileSync(join(dir, "main.js"), "document.title = 'Existing';");
  assert.equal(doctor().runtime, "web");
  const file = join(dir, "snapp.json");
  const manifest = JSON.parse(readFileSync(file, "utf8"));
  writeFileSync(file, JSON.stringify({ ...manifest, fetchEntry: "server.mjs" }));
  assert.match(doctor(1).message, /server.mjs/);
  writeFileSync(join(dir, "server.mjs"), 'export default () => new Response("OK");');
  assert.equal(doctor().runtime, "fetch");
  run(["app", "keygen", "test.pem"]);
  run(["app", "build", "dist", "test.pem", "fetch.snapp"]);
  assert.equal(JSON.parse(run(["app", "inspect", "fetch.snapp"]).stdout).manifest.fetchEntry, "server.mjs");
  writeFileSync(file, JSON.stringify({ ...manifest, coreApi: { min: 99, max: 99 } }));
  assert.equal(doctor(1).ok, false);
  writeFileSync(file, JSON.stringify({ ...manifest, protocolSchemes: ["https"] }));
  assert.equal(doctor(1).ok, false);
  assert.deepEqual(readdirSync(cwd).sort(), ["dist", "fetch.snapp", "package.json", "snap", "test.pem"]);
});
