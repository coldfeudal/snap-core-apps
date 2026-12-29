import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, createPublicKey, sign, verify } from "node:crypto";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";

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
      ...example, defaultLocale: "es",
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
    const languages = join(app, "lang");
    await mkdir(languages);
    await writeFile(join(languages, "es.json"), JSON.stringify({ timer: { started: "%s: %d%%" } }));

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
    await writeFile(join(languages, "en.json"), JSON.stringify({ timer: { started: "%s: %s%%" } }));
    command("snapp.mjs", ["app", ...build], /Invalid app dictionary key or placeholders/);
    await writeFile(join(languages, "en.json"), JSON.stringify({ timer: { started: "%2$d%%: %1$s" } }));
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
    assert.deepEqual(signed.entry.installManifest, inspected.manifest);
    assert.equal(signed.entry.digest, inspected.digest);
    assert.equal(signed.entry.name, manifest.name);

    const metadata = JSON.parse(await readFile(listing, "utf8"));
    const fallback = { kind: "external", url: "https://mirror.example/service.snapp" };
    await writeFile(listing, JSON.stringify({ ...metadata, source: [fallback, metadata.source] }));
    const mirrors = join(root, "mirror-submission");
    const prepared = command("snapp.mjs", ["release", "prepare", packageFile, key, listing, mirrors]);
    assert.deepEqual(JSON.parse(await readFile(resolve(mirrors, prepared), "utf8")).entry.source, [metadata.source, fallback]);
    const localizedName = { ru: "Таймер", default: manifest.name };
    const localizedDescription = { default: "Temporizador", ru: "Тест таймера" };
    await writeFile(listing, JSON.stringify({ ...metadata, name: localizedName, description: localizedDescription }));
    const localizedOutput = join(root, "localized-submission");
    const localizedRecord = command("snapp.mjs", ["release", "prepare", packageFile, key, listing, localizedOutput]);
    const localized = JSON.parse(await readFile(resolve(localizedOutput, localizedRecord), "utf8")).entry;
    assert.deepEqual(localized.name, localizedName);
    assert.deepEqual(Object.keys(localized.name), ["default", "ru"]);
    assert.deepEqual(localized.description, localizedDescription);
    assert.equal(localized.installManifest.name, manifest.name);
    await writeFile(listing, JSON.stringify({ ...metadata, name: { ...localizedName, default: "Other name" } }));
    command("snapp.mjs", ["release", "prepare", packageFile, key, listing, localizedOutput], /манифест/i);
    await writeFile(listing, JSON.stringify(metadata));

    await writeFile(manifestFile, JSON.stringify({ ...manifest, id: "snap-sdk-stress" }));
    const reservedPackage = join(root, "reserved.snapp");
    command("pack-app.mjs", ["build", app, key, reservedPackage]);
    command("snapp.mjs", ["release", "prepare", reservedPackage, key, listing, output], /reserved for its original publisher/);
    await writeFile(listing, JSON.stringify({ ...metadata, namespace: "coldfeudal" }));
    command("snapp.mjs", ["release", "prepare", reservedPackage, key, listing, output], /reserved for its original publisher/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("pack, submit and index LAN-only, scoped network and required SSR manifests", async () => {
  const root = await mkdtemp(join(tmpdir(), "snap-lan-manifest-"));
  const git = (...args) => {
    const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  try {
    const app = join(root, "app");
    const manifestFile = join(app, "snapp.json");
    const key = join(root, "publisher.pem");
    const pkg = join(root, "lan.snapp");
    const listing = join(root, "listing.json");
    const localDb = {
      engine: "postgres", name: "local", hostname: "127.0.0.1",
      port: 5432, database: "demo", mode: "read", local: true,
    };
    const manifest = {
      schemaVersion: 1, id: "nedolauncher", name: "LAN example", version: "1.0.0",
      entry: "index.html", coreApi: { min: 1, max: 1 }, capabilities: [],
      localNetworkOrigins: ["https://[fd00::1]", "http://127.0.0.1:8080"],
      databaseRequests: [localDb],
    };
    await cp(fileURLToPath(new URL("../examples/sdk-example/", import.meta.url)), app, { recursive: true });
    command("pack-app.mjs", ["keygen", key]);
    const build = ["build", app, key, pkg];
    await writeFile(manifestFile, JSON.stringify({
      ...manifest, databaseRequests: [{ ...localDb, hostname: "db.example.com", local: false }],
    }));
    command("pack-app.mjs", build, /Public database profiles require internet capability/);
    await writeFile(manifestFile, JSON.stringify({ ...manifest, localNetworkOrigins: ["https://example.com"] }));
    command("pack-app.mjs", build, /Invalid local network origins/);
    await writeFile(manifestFile, JSON.stringify(manifest));
    command("pack-app.mjs", build);
    await writeFile(listing, JSON.stringify({
      namespace: "example", description: "Local network test", tags: [],
      source: { kind: "release", repository: "example/binaries", tag: "test", asset: "lan.snapp" },
    }));

    git("init", "--quiet", "--initial-branch=fixture-base");
    git("config", "user.name", "Catalog test");
    git("config", "user.email", "test@example.invalid");
    git("commit", "--quiet", "--allow-empty", "-m", "Catalog base");
    const base = git("rev-parse", "HEAD");
    const record = command("publish-app.mjs", ["prepare", pkg, key, listing, root]);
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Submit signed LAN app");
    const head = git("rev-parse", "HEAD");

    const catalog = fileURLToPath(new URL("catalog.mjs", import.meta.url));
    const output = join(root, "snap-core-apps.catalog");
    const runCatalog = (args, input, expectedError) => {
      const result = spawnSync(process.execPath, [catalog, ...args], { cwd: root, input, encoding: "utf8" });
      if (result.error) throw result.error;
      if (expectedError) {
        assert.equal(result.status, 1, result.stderr);
        assert.match(result.stderr, expectedError);
        return;
      }
      assert.equal(result.status, 0, result.stderr);
      return result.stdout.trim();
    };
    runCatalog(["validate", base, head, "other"], undefined, /namespace must match/);
    const validated = JSON.parse(runCatalog(["validate", base, head, "example"]));
    assert.equal(validated.path, record);
    assert.deepEqual(JSON.parse(Buffer.from(validated.contents, "base64")).entry.installManifest, manifest);

    const signingKey = await readFile(key);
    runCatalog(["snapshot", head, "1", output], signingKey);
    const envelope = await readFile(output);
    const payload = envelope.subarray(64);
    assert.ok(verify(null, payload, createPublicKey(signingKey), envelope.subarray(0, 64)));
    assert.equal(payload.subarray(0, 8).toString(), "SNAPCAT5");
    const index = JSON.parse(gunzipSync(payload.subarray(8)));
    assert.deepEqual(index.entries.map((entry) => entry.installManifest), [manifest]);

    const hybrid = {
      ...manifest, version: "1.1.0", rateRequests: { children: null },
      localNetworkOrigins: ["*", ...manifest.localNetworkOrigins],
      internetHosts: ["api.example.com", "*.assets.example.com", "1.1.1.1", "[2606:4700::1111]"],
      backend: { entry: "backend/server.mjs", server: "node-http" },
    };
    const updatedPackage = join(root, "hybrid.snapp");
    const stagedUpdate = join(root, "update");
    await mkdir(join(app, "backend"));
    await writeFile(join(app, hybrid.backend.entry), 'export default (_request, response) => response.end("LAN");');
    for (const invalid of ["*", "https://example.com", "*.1.1.1.1", "API.EXAMPLE.COM", "api.example.com"]) {
      await writeFile(manifestFile, JSON.stringify({ ...hybrid, internetHosts: [...hybrid.internetHosts, invalid] }));
      command("pack-app.mjs", ["build", app, key, updatedPackage], /Invalid internet host patterns/);
    }
    await writeFile(manifestFile, JSON.stringify(hybrid));
    command("pack-app.mjs", ["build", app, key, updatedPackage]);
    assert.equal(command("publish-app.mjs", ["prepare", updatedPackage, key, listing, stagedUpdate]), record);
    await cp(join(stagedUpdate, record), join(root, record));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Submit signed required SSR update");
    const updatedHead = git("rev-parse", "HEAD");
    const updated = JSON.parse(runCatalog(["validate", head, updatedHead, "example"]));
    const updatedRecord = JSON.parse(Buffer.from(updated.contents, "base64"));
    const updatedEntry = updatedRecord.entry;
    assert.equal(updatedEntry.runtime, "hybrid");
    assert.deepEqual(updatedEntry.installManifest, hybrid);
    const newOutput = join(root, "updated.catalog");
    runCatalog(["snapshot", updatedHead, "2", newOutput], signingKey);
    const newSnapshot = await readFile(newOutput);
    const newPayload = newSnapshot.subarray(64);
    assert.equal(newPayload.subarray(0, 8).toString(), "SNAPCAT6");
    assert.ok(verify(null, newPayload, createPublicKey(signingKey), newSnapshot.subarray(0, 64)));
    assert.deepEqual(JSON.parse(gunzipSync(newPayload.subarray(8))).entries[0].installManifest, hybrid);

    const icons = {
      ...hybrid, version: "1.2.0", fileExtensions: [".lan-document"],
      fileTypeIcons: { ".lan-document": "document.png" },
    };
    const iconPackage = join(root, "icons.snapp");
    const iconUpdate = join(root, "icon-update");
    await writeFile(join(app, "document.png"), Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9ZkJgAAAAASUVORK5CYII=", "base64",
    ));
    await writeFile(manifestFile, JSON.stringify(icons));
    command("pack-app.mjs", ["build", app, key, iconPackage]);
    assert.equal(command("publish-app.mjs", ["prepare", iconPackage, key, listing, iconUpdate]), record);
    await cp(join(iconUpdate, record), join(root, record));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Submit signed document icon update");
    const iconsHead = git("rev-parse", "HEAD");
    runCatalog(["validate", updatedHead, iconsHead, "example"]);
    const iconsOutput = join(root, "icons.catalog");
    runCatalog(["snapshot", iconsHead, "3", iconsOutput], signingKey);
    const iconsPayload = (await readFile(iconsOutput)).subarray(64);
    assert.equal(iconsPayload.subarray(0, 8).toString(), "SNAPCAT7");
    const iconsIndex = JSON.parse(gunzipSync(iconsPayload.subarray(8)));
    assert.deepEqual(iconsIndex.entries.map((entry) => entry.installManifest), [icons]);

    const sqliteLimits = { total: 14_000_000, databases: { default: 8_000_000, archive: null } };
    const sqlite = { ...icons, version: "1.3.0", sqliteLimits };
    const sqlitePackage = join(root, "sqlite.snapp");
    const sqliteUpdate = join(root, "sqlite-update");
    await writeFile(manifestFile, JSON.stringify(sqlite));
    command("pack-app.mjs", ["build", app, key, sqlitePackage]);
    assert.equal(command("publish-app.mjs", ["prepare", sqlitePackage, key, listing, sqliteUpdate]), record);
    await cp(join(sqliteUpdate, record), join(root, record));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Submit signed SQLite limit requests");
    const sqliteHead = git("rev-parse", "HEAD");
    const canonical = JSON.parse(runCatalog(["validate", iconsHead, sqliteHead, "example"]));
    const canonicalBytes = await readFile(join(root, record));
    assert.deepEqual(Buffer.from(canonical.contents, "base64"), canonicalBytes);
    const shuffleFields = (_key, value) => value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).reverse()) : value;
    await writeFile(join(root, record), JSON.stringify(JSON.parse(canonicalBytes), shuffleFields, "\t").replaceAll("\n", "\r\n"));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Submit equivalent record with shuffled keys and CRLF");
    const shuffledHead = git("rev-parse", "HEAD");
    assert.deepEqual(JSON.parse(runCatalog(["validate", iconsHead, shuffledHead, "example"])), canonical);
    command("snapp.mjs", ["catalog", "format", join(root, record), "--check"], /not formatted/);
    command("snapp.mjs", ["catalog", "format", join(root, record)]);
    command("snapp.mjs", ["catalog", "format", join(root, record), "--check"]);
    assert.deepEqual(await readFile(join(root, record)), canonicalBytes);
    await writeFile(manifestFile, JSON.stringify(sqlite, shuffleFields));
    command("snapp.mjs", ["app", "format", manifestFile, "--check"], /not formatted/);
    command("snapp.mjs", ["app", "format", manifestFile]);
    command("snapp.mjs", ["app", "format", manifestFile, "--check"]);
    assert.equal(await readFile(manifestFile, "utf8"), JSON.stringify(JSON.parse(canonicalBytes).entry.installManifest, null, 2) + "\n");

    git("restore", "--", record);
    git("switch", "--detach", iconsHead);
    const legacy = JSON.parse(canonicalBytes);
    legacy.entry.installManifest.sqliteLimits.databases = sqliteLimits.databases;
    legacy.signature = sign(null, Buffer.from("SNAP-CATALOG-PUBLISHER-1\0" + JSON.stringify(legacy.entry)), signingKey).toString("base64");
    await writeFile(join(root, record), JSON.stringify(legacy));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Represent a record signed before deterministic map ordering");
    const legacyHead = git("rev-parse", "HEAD");
    const legacyValidation = spawnSync(process.execPath, [catalog, "validate", iconsHead, legacyHead, "example"], { cwd: root, encoding: "utf8" });
    assert.equal(legacyValidation.status, 1, legacyValidation.stderr);
    assert.match(legacyValidation.stderr, /attest this record again/);
    runCatalog(["snapshot", legacyHead, "5", join(root, "legacy.sqlite.catalog")], signingKey);

    git("switch", "-c", "main", iconsHead);
    await writeFile(join(root, record), Buffer.from(canonical.contents, "base64"));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Apply the trusted workflow output");
    const acceptedHead = git("rev-parse", "HEAD");
    assert.deepEqual(JSON.parse(runCatalog(["validate", iconsHead, acceptedHead, "example"])), canonical);
    const sqliteOutput = join(root, "sqlite.catalog");
    runCatalog(["snapshot", acceptedHead, "4", sqliteOutput], signingKey);
    const sqlitePayload = (await readFile(sqliteOutput)).subarray(64);
    assert.equal(sqlitePayload.subarray(0, 8).toString(), "SNAPCAT8");
    const sqliteIndex = JSON.parse(gunzipSync(sqlitePayload.subarray(8)));
    assert.deepEqual(sqliteIndex.entries.map((entry) => entry.installManifest), [sqlite]);

    const { entry: acceptedEntry, key: publisherKey } = JSON.parse(canonicalBytes);
    for (const [overrides, error] of [
      [{ internetHosts: ["*"] }, /Invalid internet host patterns/],
      [{ localNetworkOrigins: ["https://example.com"] }, /Invalid local network origins/],
    ]) {
      const version = "1.4.0";
      const invalid = { ...acceptedEntry, version, installManifest: { ...sqlite, version, ...overrides } };
      await writeFile(join(root, record), JSON.stringify({
        entry: invalid,
        key: publisherKey,
        signature: sign(null, Buffer.from("SNAP-CATALOG-PUBLISHER-1\0" + JSON.stringify(invalid)), signingKey).toString("base64"),
      }));
      git("add", "--", record);
      git("commit", "--quiet", "-m", "Submit signed update with invalid network declaration");
      runCatalog(["validate", acceptedHead, git("rev-parse", "HEAD"), "example"], undefined, error);
    }

    const localizedManifest = { ...sqlite, version: "1.5.0" };
    const localizedPackage = join(root, "localized.snapp");
    const localizedUpdate = join(root, "localized-update");
    const image = (path) => ({ repository: "example/binaries", commit: "a".repeat(40), path, digest: "b".repeat(64), bytes: 42 });
    const screenshot = (name) => ({ thumbnail: image(`${name}-preview.png`), image: image(`${name}.png`) });
    const localizedMetadata = {
      ...JSON.parse(await readFile(listing, "utf8")),
      name: { ru: "Пример локальной сети", default: localizedManifest.name, en: "LAN example" },
      screenshots: [screenshot("second"), screenshot("first")],
    };
    await writeFile(manifestFile, JSON.stringify(localizedManifest));
    command("pack-app.mjs", ["build", app, key, localizedPackage]);
    await writeFile(listing, JSON.stringify(localizedMetadata));
    assert.equal(command("publish-app.mjs", ["prepare", localizedPackage, key, listing, localizedUpdate]), record);
    const localizedRecord = JSON.parse(await readFile(join(localizedUpdate, record), "utf8"));
    const submit = async (value, message) => {
      await writeFile(join(root, record), JSON.stringify(value, shuffleFields, "\t").replaceAll("\n", "\r\n"));
      git("add", "--", record);
      git("commit", "--quiet", "-m", message);
      return git("rev-parse", "HEAD");
    };
    const localizedHead = await submit(localizedRecord, "Submit shuffled localized record with CRLF");
    const formatted = JSON.parse(runCatalog(["validate", acceptedHead, localizedHead, "example"]));
    const formattedBytes = Buffer.from(formatted.contents, "base64");
    assert.deepEqual(formattedBytes, await readFile(join(localizedUpdate, record)));
    const formattedEntry = JSON.parse(formattedBytes).entry;
    assert.deepEqual(Object.keys(formattedEntry.name), ["default", "en", "ru"]);
    assert.deepEqual(formattedEntry.screenshots.map(({ image }) => image.path), ["second.png", "first.png"]);
    await writeFile(join(root, record), formattedBytes);
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Apply trusted localized bytes");
    const localizedAcceptedHead = git("rev-parse", "HEAD");
    assert.deepEqual(JSON.parse(runCatalog(["validate", acceptedHead, localizedAcceptedHead, "example"])), formatted);
    const localizedOutput = join(root, "localized.catalog");
    runCatalog(["snapshot", localizedAcceptedHead, "6", localizedOutput], signingKey);
    const localizedSnapshot = await readFile(localizedOutput);
    const localizedPayload = localizedSnapshot.subarray(64);
    assert.ok(verify(null, localizedPayload, createPublicKey(signingKey), localizedSnapshot.subarray(0, 64)));
    assert.equal(localizedPayload.subarray(0, 9).toString(), "SNAPCAT11");
    assert.deepEqual(JSON.parse(gunzipSync(localizedPayload.subarray(9))).entries[0], formattedEntry);
    const tampered = { ...localizedRecord, entry: { ...formattedEntry, name: { ...formattedEntry.name, ru: "Подмена" } } };
    const tamperedHead = await submit(tampered, "Submit changed translation with original signature");
    runCatalog(["validate", acceptedHead, tamperedHead, "example"], undefined, /signature|подпись/i);

    const webpUpdate = join(root, "webp-update");
    const iconsByLocale = { default: image("icon.png"), ru: image("icon.webp") };
    await writeFile(listing, JSON.stringify({ ...localizedMetadata, image: iconsByLocale }));
    assert.equal(command("publish-app.mjs", ["prepare", localizedPackage, key, listing, webpUpdate]), record);
    const webpRecord = JSON.parse(await readFile(join(webpUpdate, record), "utf8"));
    const webpHead = await submit(webpRecord, "Submit localized WebP icon");
    const verified = JSON.parse(runCatalog(["validate", acceptedHead, webpHead, "example"]));
    assert.deepEqual(Buffer.from(verified.contents, "base64"), await readFile(join(webpUpdate, record)));
    const webpOutput = join(root, "webp.catalog");
    await writeFile(join(root, record), Buffer.from(verified.contents, "base64"));
    git("add", "--", record);
    git("commit", "--quiet", "-m", "Apply trusted WebP record formatting");
    runCatalog(["snapshot", git("rev-parse", "HEAD"), "7", webpOutput], signingKey);
    const webpSnapshot = await readFile(webpOutput);
    const webpPayload = webpSnapshot.subarray(64);
    assert.ok(verify(null, webpPayload, createPublicKey(signingKey), webpSnapshot.subarray(0, 64)));
    assert.equal(webpPayload.subarray(0, 9).toString(), "SNAPCAT12");
    assert.deepEqual(JSON.parse(gunzipSync(webpPayload.subarray(9))).entries[0].image, iconsByLocale);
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
    const previous = JSON.parse(await readFile(access1, "utf8"));
    assert.match(payload.id, /^[a-f0-9]{32}$/);
    assert.equal(payload.id, previous.id);
    assert.notEqual(payload.revision, previous.revision);
    assert.notEqual(payload.revision, payload.id);
    const reserved = join(root, "reserved-entry.json");
    const reservedNamespace = "a".repeat(32);
    await writeFile(reserved, JSON.stringify({
      ...outputs[0].record.entry, id: reservedNamespace + "-timer", namespace: reservedNamespace,
    }));
    command("catalog.mjs", ["attest", reserved, key], /ID зарезервирован для приглашений/);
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
