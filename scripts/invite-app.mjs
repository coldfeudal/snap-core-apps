import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify } from "node:crypto";
import { mkdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const format = 1;
const limit = 32 * 1024 * 1024;
const maxInvites = 512;
const privateFile = { flag: "wx", mode: 0o600 };
const opaqueId = /^[a-f0-9]{32}$/;
const secret = /^[A-Za-z0-9_-]{43}$/;
const label = /^[a-z0-9_-]{1,63}$/;
const packer = fileURLToPath(new URL("pack-app.mjs", import.meta.url));

const usage = `Usage: node scripts/invite-app.mjs
  init <state.snapp-invites.json> <app.snapp>
  issue <state.snapp-invites.json> <label>
  export <state.snapp-invites.json> <label> <recipient.snapp-invite>
  revoke <state.snapp-invites.json> <label>
  encrypt <state.snapp-invites.json> <app.snapp> <publisher.pem> <new-output-directory>
  decrypt <recipient.snapp-invite> <access.json> <output.snapp>
  upload <access.json> <owner/repo> <existing-tag>`;

const json = (value) => Buffer.from(JSON.stringify(value));
const digest = (value) => createHash("sha256").update(value).digest("hex");
const encode = (value) => value.toString("base64url");
const decode = (value) => Buffer.from(value, "base64url");
const opaque = () => randomBytes(16).toString("hex");

function parse(bytes, message) {
  try {
    return JSON.parse(bytes);
  } catch {
    throw new Error(message);
  }
}

async function bounded(file, max) {
  const info = await stat(file);
  if (!info.isFile() || info.size > max) throw new Error("Input is not a regular file of the expected size.");
  const bytes = await readFile(file);
  if (bytes.length > max) throw new Error("Input is too large.");
  return bytes;
}

function seal(bytes, key, context) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, nonce).setAAD(json(context));
  const ciphertext = Buffer.concat([cipher.update(bytes), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), ciphertext]);
}

function unseal(bytes, key, context) {
  if (bytes.length < 28) throw new Error("Truncated encrypted data.");
  const decipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  decipher.setAAD(json(context)).setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
}

async function readState(file) {
  const state = parse(await bounded(file, 128 * 1024), "Invalid invitation state.");
  if (state?.schema !== format || !opaqueId.test(state.id) || !Array.isArray(state.active) ||
      state.active.length > maxInvites || state.active.some((invite) => !invite || !label.test(invite.label) || !secret.test(invite.secret)) ||
      new Set(state.active.map((invite) => invite.label)).size !== state.active.length) {
    throw new Error("Invalid invitation state.");
  }
  return state;
}

async function changeState(file, command, name) {
  const lock = file + ".lock";
  await writeFile(lock, "", privateFile);
  const next = file + "." + opaque() + ".tmp";
  try {
    const state = await readState(file);
    const existing = state.active.findIndex((invite) => invite.label === name);
    if (command === "issue") {
      if (existing !== -1 || state.active.length === maxInvites) throw new Error("Invitation label is in use or the invitation limit was reached.");
      state.active.push({ label: name, secret: encode(randomBytes(32)) });
    } else {
      if (existing === -1) throw new Error("Invitation label does not exist.");
      state.active.splice(existing, 1);
    }
    await writeFile(next, json(state), privateFile);
    await rename(next, file);
  } finally {
    try {
      await unlink(next).catch((error) => { if (error.code !== "ENOENT") throw error; });
    } finally {
      await unlink(lock);
    }
  }
}

function inspect(packageFile) {
  return JSON.parse(execFileSync(process.execPath, [packer, "inspect", packageFile], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
  }));
}

async function encrypt(stateFile, packageFile, keyFile, output) {
  const { id, appId, publisher, active } = await readState(stateFile);
  if (!active.length) throw new Error("Issue at least one invitation first.");
  const info = inspect(packageFile);
  if (info.manifest.id !== appId || info.publisher !== publisher) throw new Error("Keep the app ID and publisher key across updates.");
  const signer = createPrivateKey(await bounded(keyFile, 16 * 1024));
  const publicKey = createPublicKey(signer).export({ format: "der", type: "spki" });
  if (signer.asymmetricKeyType !== "ed25519" || digest(publicKey) !== info.publisher) {
    throw new Error("Use the Ed25519 key that signed the package.");
  }
  const bytes = await bounded(packageFile, limit);
  if (info.digest !== digest(bytes)) throw new Error("Package changed during inspection.");
  const revision = opaque();
  const context = ["snap-core-invite", format, id, revision, info.publisher];
  const key = randomBytes(32);
  const encrypted = seal(bytes, key, [...context, "package"]);
  const access = {
    schema: format, id, revision, key: encode(publicKey), encryptedDigest: digest(encrypted),
    wraps: active.map((invite) => {
      const wrappingKey = decode(invite.secret);
      const recipient = digest(wrappingKey);
      return { recipient, wrap: encode(seal(key, wrappingKey, [...context, "wrap", recipient])) };
    }),
    metadata: encode(seal(json(info), key, [...context, "metadata"])),
  };
  await mkdir(output);
  await writeFile(resolve(output, revision + ".enc"), encrypted, { flag: "wx" });
  const manifest = revision + ".access.json";
  await writeFile(resolve(output, manifest), json({ ...access, signature: encode(sign(null, json(access), signer)) }), { flag: "wx" });
  console.log(manifest);
}

async function readAccess(file) {
  const { signature, ...access } = parse(await bounded(file, 128 * 1024), "Invalid invitation release.") ?? {};
  const { schema, id, revision, key, wraps, metadata } = access;
  if (schema !== format || !opaqueId.test(id) || !opaqueId.test(revision) || !Array.isArray(wraps) || wraps.length > maxInvites ||
      typeof signature !== "string" || typeof key !== "string" || typeof metadata !== "string") {
    throw new Error("Invalid invitation release.");
  }
  const publicKey = createPublicKey({ key: decode(key), format: "der", type: "spki" });
  if (publicKey.asymmetricKeyType !== "ed25519" || !verify(null, json(access), publicKey, decode(signature))) {
    throw new Error("Invalid publisher signature.");
  }
  return { access, publisher: digest(decode(key)) };
}

async function decrypt(inviteFile, accessFile, output) {
  const [id, keyText] = /^(?<id>[a-f0-9]{32})-(?<key>[A-Za-z0-9_-]{43})$/.exec((await bounded(inviteFile, 128)).toString("utf8").trim())?.slice(1) ?? [];
  if (!id) throw new Error("Invalid invitation file.");
  const { access, publisher } = await readAccess(accessFile);
  const wrappingKey = decode(keyText);
  const recipient = digest(wrappingKey);
  const wrap = access.wraps.find((entry) => entry.recipient === recipient);
  if (id !== access.id || !wrap) throw new Error("Invitation does not grant access to this release.");
  const context = ["snap-core-invite", format, id, access.revision, publisher];
  const key = unseal(decode(wrap.wrap), wrappingKey, [...context, "wrap", recipient]);
  const metadata = parse(unseal(decode(access.metadata), key, [...context, "metadata"]), "Invalid encrypted metadata.");
  const encrypted = await bounded(resolve(dirname(accessFile), access.revision + ".enc"), limit + 28);
  if (metadata.publisher !== publisher || access.encryptedDigest !== digest(encrypted)) throw new Error("Encrypted package failed integrity verification.");
  const packageBytes = unseal(encrypted, key, [...context, "package"]);
  if (metadata.bytes !== packageBytes.length || metadata.digest !== digest(packageBytes)) throw new Error("Package failed integrity verification.");
  await writeFile(output, packageBytes, privateFile);
  try {
    if (inspect(output).publisher !== publisher) throw new Error("Package publisher does not match the release.");
  } catch (error) {
    await unlink(output);
    throw error;
  }
}

async function upload(accessFile, repository, tag) {
  const { access } = await readAccess(accessFile);
  const directory = dirname(resolve(accessFile));
  const manifest = resolve(directory, access.revision + ".access.json");
  if (resolve(accessFile) !== manifest || !/^[\w-]+\/[\w.-]+$/.test(repository) || /^coldfeudal\/snap-core-apps$/i.test(repository)) throw new Error("Supply the generated manifest and a separate binaries repository.");
  const packageFile = resolve(directory, access.revision + ".enc");
  if (access.encryptedDigest !== digest(await bounded(packageFile, limit + 28))) {
    throw new Error("Encrypted package failed integrity verification.");
  }
  execFileSync("gh", ["release", "upload", "--repo", repository, "--", tag, packageFile, manifest], { stdio: ["ignore", "pipe", "pipe"] });
}

async function main() {
  const [command, first, second, third, fourth, ...rest] = process.argv.slice(2);
  const args = [first, second, third, fourth].filter(Boolean).length;
  if (rest.length) throw new Error(usage);
  switch (command) {
    case "init":
    case "issue":
    case "revoke":
    case "export":
    case "encrypt":
      if (!first?.endsWith(".snapp-invites.json")) throw new Error("Expected a private .snapp-invites.json file.");
  }
  if (command === "init" && args === 2) {
    const { manifest, publisher } = inspect(second);
    const id = digest(json(["snap-core-invitation-id", publisher, manifest.id, encode(randomBytes(32))])).slice(0, 32);
    return writeFile(first, json({ schema: format, id, appId: manifest.id, publisher, active: [] }), privateFile);
  }
  if (["issue", "revoke"].includes(command) && args === 2 && label.test(second)) return changeState(first, command, second);
  if (command === "export" && args === 3 && third.endsWith(".snapp-invite")) {
    const { id, active } = await readState(first);
    const invite = active.find((entry) => entry.label === second);
    if (!invite) throw new Error("Invitation label does not exist.");
    return writeFile(third, `${id}-${invite.secret}\n`, privateFile);
  }
  if (command === "encrypt" && args === 4) return encrypt(first, second, third, fourth);
  if (command === "decrypt" && args === 3 && third.endsWith(".snapp")) return decrypt(first, second, third);
  if (command === "upload" && args === 3) return upload(first, second, third);
  throw new Error(usage);
}

main().catch((error) => {
  console.error(error.stderr?.toString().trim() || error.message);
  process.exitCode = 1;
});
