import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cp, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

function command(script, args, expectedError) {
  const { stdout, stderr, status, error } = spawnSync(process.execPath, [
    fileURLToPath(new URL(script, import.meta.url)), ...args,
  ], { encoding: "utf8" });
  if (error) throw error;
  if (expectedError) {
    assert.equal(status, 1, stderr);
    assert.match(stderr, expectedError);
  } else {
    assert.equal(status, 0, stderr);
  }
  return stdout.trim();
}

test("build, inspect and prepare a signed background package listing", async () => {
  const root = await mkdtemp(join(tmpdir(), "snap-background-package-"));
  try {
    const app = join(root, "app");
    const key = join(root, "publisher.pem");
    const packageFile = join(root, "service.snapp");
    const manifestFile = join(app, "snapp.json");
    const output = join(root, "submission");
    await cp(fileURLToPath(new URL("../examples/sdk-example/", import.meta.url)), app, {
      recursive: true,
      filter: (source) => !source.endsWith("service.mjs"),
    });
    command("pack-app.mjs", ["keygen", key]);
    const example = JSON.parse(await readFile(manifestFile, "utf8"));
    const manifest = {
      ...example,
      id: "example-sdk",
      capabilities: ["notifications", "background", "internet"],
      desktopPermissions: ["tray", "awake"],
      protocolSchemes: ["example-sdk-links"],
      fileExtensions: [".example-sdk-data"],
      filesystemRead: true,
      localNetworkOrigins: ["http://127.0.0.1:8080", "https://[fd00::1]"],
      storageBytes: 8_000_000,
    };
    const build = ["build", app, key, packageFile];

    await writeFile(manifestFile, JSON.stringify({ ...manifest, desktopPermissions: ["tray", "tray"] }));
    command("pack-app.mjs", build, /Invalid desktop permissions/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, desktopPermissions: ["power"] }));
    command("pack-app.mjs", build, /Invalid desktop permissions/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, protocolSchemes: ["https"] }));
    command("pack-app.mjs", build, /Invalid URI schemes/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, fileExtensions: [".exe"] }));
    command("pack-app.mjs", build, /Invalid file extensions/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, filesystemRead: "write" }));
    command("pack-app.mjs", build, /Invalid filesystem read declaration/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, capabilities: ["notifications", "internet"] }));
    command("pack-app.mjs", build, /must be declared together/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, localNetworkOrigins: ["https://example.com"] }));
    command("pack-app.mjs", build, /Invalid local network origins/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, storageBytes: 5_000_000 }));
    command("pack-app.mjs", build, /Invalid private storage quota/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, background: { ...manifest.background, intervalMinutes: 4 } }));
    command("pack-app.mjs", build, /Invalid background service/);
    await writeFile(manifestFile, JSON.stringify(manifest));
    command("pack-app.mjs", build, /нет модуля фоновой службы/);
    assert.ok(!(await readdir(root)).includes("service.snapp"));

    await cp(fileURLToPath(new URL("../examples/sdk-example/service.mjs", import.meta.url)), join(app, manifest.background.entry));
    command("snapp.mjs", ["app", ...build]);
    const inspected = JSON.parse(command("snapp.mjs", ["app", "inspect", packageFile]));
    assert.deepEqual(inspected.manifest, manifest);
    assert.equal(inspected.digest, createHash("sha256").update(await readFile(packageFile)).digest("hex"));
    const listing = join(root, "listing.json");
    await writeFile(listing, JSON.stringify({
      namespace: "example", description: "Test service", tags: ["timer"],
      source: { kind: "release", repository: "example/binaries", tag: "test", asset: "service.snapp" },
    }));
    const record = command("snapp.mjs", ["release", "prepare", packageFile, key, listing, output]);
    const signed = JSON.parse(await readFile(resolve(output, record), "utf8"));
    assert.deepEqual(signed.entry.capabilities, manifest.capabilities);
    assert.equal(signed.entry.digest, inspected.digest);

    await writeFile(manifestFile, JSON.stringify({ ...manifest, id: "snap-sdk-stress" }));
    const reservedPackage = join(root, "reserved.snapp");
    command("pack-app.mjs", ["build", app, key, reservedPackage]);
    command("snapp.mjs", ["release", "prepare", reservedPackage, key, listing, output], /reserved for its original publisher/);
    const metadata = JSON.parse(await readFile(listing, "utf8"));
    await writeFile(listing, JSON.stringify({ ...metadata, namespace: "coldfeudal" }));
    command("snapp.mjs", ["release", "prepare", reservedPackage, key, listing, output], /reserved for its original publisher/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("prepare two signed releases and revoke one invitation for future builds", async () => {
  const root = await mkdtemp(join(tmpdir(), "snap-author-tools-"));
  try {
    const app = join(root, "app");
    const key = join(root, "publisher.pem");
    const package1 = join(root, "timer-1.0.0.snapp");
    const package2 = join(root, "timer-1.1.0.snapp");
    await cp(fileURLToPath(new URL("../examples/sdk-example/", import.meta.url)), app, { recursive: true });
    command("pack-app.mjs", ["keygen", key]);
    const manifestFile = join(app, "snapp.json");
    const manifest = JSON.parse(await readFile(manifestFile, "utf8"));
    const fixture = { ...manifest, id: "example-sdk" };
    await writeFile(manifestFile, JSON.stringify(fixture));
    command("pack-app.mjs", ["build", app, key, package1]);
    await writeFile(manifestFile, JSON.stringify({ ...fixture, version: "1.1.0" }));
    command("snapp.mjs", ["app", "build", app, key, package2]);
    assert.equal(command("snapp.mjs", ["app", "inspect", package2]), command("pack-app.mjs", ["inspect", package2]));
    assert.match(command("snapp.mjs", ["invite", "--help"]), /revoke <state\.snapp-invites\.json> <label>/);

    const listing = join(root, "listing.json");
    const outputs = [];
    for (const [index, packageFile] of [package1, package2].entries()) {
      await writeFile(listing, JSON.stringify({
        namespace: "example", description: "Test timer", tags: ["timer"],
        source: { kind: "release", repository: "example/binaries", tag: `test-${index}`, asset: `timer-1.${index}.0.snapp` },
      }));
      const stage = join(root, `listing-${index}`);
      const name = index === 0
        ? command("publish-app.mjs", ["prepare", packageFile, key, listing, stage])
        : command("snapp.mjs", ["release", "prepare", packageFile, key, listing, stage]);
      const record = JSON.parse(await readFile(resolve(stage, name), "utf8"));
      assert.equal(record.entry.version, `1.${index}.0`);
      assert.equal(record.entry.digest, JSON.parse(command("pack-app.mjs", ["inspect", packageFile])).digest);
      outputs.push({ name, record });
    }
    assert.equal(outputs[0].name, outputs[1].name);
    assert.equal(outputs[0].record.entry.publisher, outputs[1].record.entry.publisher);
    const otherKey = join(root, "other.pem");
    command("pack-app.mjs", ["keygen", otherKey]);
    command("publish-app.mjs", ["prepare", package2, otherKey, listing, join(root, "wrong-key")], /fingerprint does not match/);

    function invite(...args) {
      return command("invite-app.mjs", args);
    }
    const state = join(root, "timer.snapp-invites.json");
    const revoked = join(root, "revoked.snapp-invite");
    const retained = join(root, "retained.snapp-invite");
    invite("init", state, package1);
    invite("issue", state, "alice");
    invite("issue", state, "bob");
    invite("export", state, "alice", revoked);
    invite("export", state, "bob", retained);
    const first = join(root, "encrypted-1");
    const access1 = join(first, invite("encrypt", state, package1, key, first));
    command("snapp.mjs", ["invite", "revoke", state, "alice"]);
    const second = join(root, "encrypted-2");
    const access2 = join(second, invite("encrypt", state, package2, key, second));
    command("invite-app.mjs", ["export", state, "alice", join(root, "gone.snapp-invite")], /does not exist/);
    const opened1 = join(root, "opened-1.snapp");
    const opened2 = join(root, "opened-2.snapp");
    invite("decrypt", revoked, access1, opened1);
    assert.deepEqual(await readFile(opened1), await readFile(package1));
    command("invite-app.mjs", ["decrypt", revoked, access2, opened2], /does not grant access/);
    invite("decrypt", retained, access2, opened2);
    assert.deepEqual(await readFile(opened2), await readFile(package2));

    const payload = JSON.parse(await readFile(access2, "utf8"));
    assert.equal(payload.wraps.length, 1);
    assert.doesNotMatch(JSON.stringify(payload), /example-sdk|1\.1\.0/);
    const tampered = join(root, "tampered.access.json");
    await writeFile(tampered, JSON.stringify({ ...payload, metadata: payload.metadata + "A" }));
    command("invite-app.mjs", ["decrypt", retained, tampered, opened2], /Invalid publisher signature/);
    const ciphertext = join(dirname(access2), `${payload.revision}.enc`);
    await writeFile(ciphertext, await readFile(package2));
    command("invite-app.mjs", ["upload", access2, "example/binaries", "test"], /failed integrity verification/);
    command("invite-app.mjs", ["decrypt", retained, access2, opened2], /failed integrity verification/);
    assert.equal((await readdir(second)).length, 2);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
