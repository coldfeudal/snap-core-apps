import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const catalog = "coldfeudal/snap-core-apps";
const usage = "Usage: node scripts/publish-app.mjs <prepare|publish> <app.snapp> <publisher.pem> <listing.json> <output-directory>";

function run(bin, args) {
  const { stdout, stderr, status, error } = spawnSync(bin, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  if (error) throw error;
  if (status !== 0) throw new Error(stderr.trim() || `${bin} failed.`);
  return { stdout: stdout.trim(), stderr: stderr.trim() };
}

async function prepare(packageFile, keyFile, listingFile) {
  const inspect = fileURLToPath(new URL("pack-app.mjs", import.meta.url));
  const attest = fileURLToPath(new URL("catalog.mjs", import.meta.url));
  const { manifest, publisher, digest, bytes } = JSON.parse(run(process.execPath, [inspect, "inspect", packageFile]).stdout);
  if (manifest.capabilities.some((capability) => capability === "background" || capability === "internet")) {
    throw new Error("The public catalog does not yet support background or internet capabilities. Distribute this signed .snapp directly.");
  }
  const listing = JSON.parse(await readFile(listingFile, "utf8"));
  if (!listing || typeof listing !== "object" || Array.isArray(listing)) throw new Error("Expected a listing object.");
  const { id, name, version, coreApi, capabilities } = manifest;
  const entry = { ...listing, id, name, version, coreApi, capabilities, runtime: "sandbox", publisher, digest, bytes };
  const temporary = await mkdtemp(resolve(tmpdir(), "snapp-record-"));
  try {
    const input = resolve(temporary, "entry.json");
    await writeFile(input, JSON.stringify(entry), { flag: "wx" });
    const { stdout: record, stderr: name } = run(process.execPath, [attest, "attest", input, keyFile]);
    if (!/^entries\/[0-9a-f]{2}\/[0-9a-f]{64}\.json$/.test(name)) throw new Error("Invalid catalog record path.");
    return { name, record, source: JSON.parse(record).entry.source };
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

async function main() {
  const [command, packageFile, keyFile, listingFile, output, ...extra] = process.argv.slice(2);
  if (!["prepare", "publish"].includes(command) || !packageFile || !keyFile || !listingFile || !output || extra.length) {
    throw new Error(usage);
  }
  const { name, record, source } = await prepare(packageFile, keyFile, listingFile);
  if (command === "publish") {
    if (source.kind !== "release" || source.repository.toLowerCase() === catalog || basename(packageFile) !== source.asset) {
      throw new Error("Publish requires a matching filename and a GitHub Release in your binaries repository.");
    }
    const { isPrivate } = JSON.parse(run("gh", ["repo", "view", "github.com/" + source.repository, "--json", "isPrivate"]).stdout);
    if (isPrivate !== false) throw new Error("Use a public release repository for a public listing.");
  }
  const destination = resolve(output, name);
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(destination, record + "\n", { flag: "wx" });
  if (command === "publish") {
    try {
      run("gh", ["release", "upload", "--repo", source.repository, "--", source.tag, resolve(packageFile)]);
    } catch (error) {
      throw new Error(`${error.message}\nPrepared record kept at ${destination}. Verify the release asset before submitting it.`);
    }
  }
  console.log(name);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
