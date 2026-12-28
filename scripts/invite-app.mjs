import { execFileSync } from "node:child_process";
import { createCipheriv, createDecipheriv, createHash, createPrivateKey, createPublicKey, randomBytes, sign, verify } from "node:crypto";
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const format = 1;
const limit = 32 * 1024 * 1024;
const maxInvites = 512;
const accessLimit = 128 * 1024;
const sealedOverhead = 28;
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
  encrypt-listing <state.snapp-invites.json> <app.snapp> <publisher.pem> <new-output-directory> <listing.json>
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

function fields(value, required, optional = []) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype ||
      !required.every((key) => Object.hasOwn(value, key)) ||
      !Object.keys(value).every((key) => required.includes(key) || optional.includes(key))) {
    throw new Error("Invalid encrypted listing structure.");
  }
  return value;
}

function listingText(value, max) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new Error("Invalid encrypted listing text.");
  return value;
}

async function localized(value, parseValue) {
  if (!value || Object.getPrototypeOf(value) !== Object.prototype || !Object.hasOwn(value, "default")) return parseValue(value);
  const { default: fallback, ...variants } = value;
  if (Object.keys(variants).length > 32) throw new Error("Too many listing locales.");
  const entries = new Map();
  for (const [locale, item] of Object.entries(variants)) {
    if (locale.length > 64 || !/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(locale)) throw new Error("Invalid listing locale.");
    const tag = Intl.getCanonicalLocales(locale)[0];
    if (!tag || tag === "default" || entries.has(tag)) throw new Error("Invalid or duplicate listing locale.");
    entries.set(tag, await parseValue(item));
  }
  return { default: await parseValue(fallback), ...Object.fromEntries([...entries].sort(([a], [b]) => a < b ? -1 : 1)) };
}

async function encryptListing(filename, manifest, revision, sealMedia) {
  const row = fields(parse(await bounded(filename, accessLimit), "Invalid listing JSON."), ["name", "description"], ["image", "screenshots"]);
  const name = await localized(row.name, (value) => listingText(value, 80));
  if ((typeof name === "string" ? name : name.default) !== manifest.name) throw new Error("The default listing name must match snapp.json.");
  const description = await localized(row.description, (value) => listingText(value, 1200));
  const assets = new Map();
  const encrypted = new Map();
  let mediaBytes = 0;
  async function media(file, max, width, height) {
    if (typeof file !== "string" || !file || isAbsolute(file)) throw new Error("Use relative paths to PNG files.");
    const absolute = resolve(dirname(filename), file);
    const bytes = await bounded(absolute, max);
    if (bytes.length < 33 || bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a" || bytes.readUInt32BE(8) !== 13 ||
        bytes.toString("ascii", 12, 16) !== "IHDR" || !bytes.readUInt32BE(16) || bytes.readUInt32BE(16) > width ||
        !bytes.readUInt32BE(20) || bytes.readUInt32BE(20) > height) throw new Error("Invalid PNG or listing image dimensions.");
    const fingerprint = digest(bytes);
    if (assets.has(fingerprint)) return assets.get(fingerprint);
    mediaBytes += bytes.length;
    if (mediaBytes > 64 * 1024 * 1024) throw new Error("Encrypted listing media exceeds 64 MiB.");
    const asset = revision + "." + opaque() + ".media.enc";
    const fileBytes = sealMedia(bytes, asset);
    const descriptor = { asset, digest: digest(fileBytes), bytes: bytes.length };
    assets.set(fingerprint, descriptor);
    encrypted.set(asset, fileBytes);
    return descriptor;
  }
  const image = row.image === undefined ? undefined : await localized(row.image, (file) => media(file, 512 * 1024, 1024, 1024));
  const screenshots = row.screenshots === undefined ? undefined : await localized(row.screenshots, async (value) => {
    if (!Array.isArray(value) || !value.length || value.length > 6) throw new Error("Expected one to six screenshots.");
    const items = [];
    for (const item of value) {
      const { thumbnail, image, caption } = fields(item, ["thumbnail", "image"], ["caption"]);
      items.push({
        thumbnail: await media(thumbnail, 256 * 1024, 640, 480),
        image: await media(image, 3 * 1024 * 1024, 2560, 1600),
        caption: caption === undefined ? undefined : await localized(caption, (value) => listingText(value, 240)),
      });
    }
    return items;
  });
  return { listing: { name, description, image, screenshots }, encrypted };
}

async function encrypt(stateFile, packageFile, keyFile, output, listingFile) {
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
  const schema = listingFile ? 2 : format;
  const context = ["snap-core-invite", schema, id, revision, info.publisher];
  const key = randomBytes(32);
  const encrypted = seal(bytes, key, [...context, "package"]);
  const asset = listingFile ? revision + "." + opaque() + ".enc" : revision + ".enc";
  const media = listingFile && await encryptListing(resolve(listingFile), info.manifest, revision,
    (bytes, asset) => seal(bytes, key, [...context, "media", asset]));
  const metadata = media ? { ...info, packageAsset: asset, listing: media.listing } : info;
  const access = {
    schema, id, revision, key: encode(publicKey), encryptedDigest: digest(encrypted),
    wraps: active.map((invite) => {
      const wrappingKey = decode(invite.secret);
      const recipient = digest(wrappingKey);
      return { recipient, wrap: encode(seal(key, wrappingKey, [...context, "wrap", recipient])) };
    }),
    metadata: encode(seal(json(metadata), key, [...context, "metadata"])),
  };
  const manifest = revision + ".access.json";
  const accessBytes = json({ ...access, signature: encode(sign(null, json(access), signer)) });
  if (accessBytes.length > accessLimit) throw new Error("Encrypted access file exceeds 128 KiB.");
  await mkdir(output);
  await writeFile(resolve(output, asset), encrypted, { flag: "wx" });
  if (media) for (const [file, bytes] of media.encrypted) await writeFile(resolve(output, file), bytes, { flag: "wx" });
  await writeFile(resolve(output, manifest), accessBytes, { flag: "wx" });
  console.log(manifest);
}

async function readAccess(file) {
  const { signature, ...access } = parse(await bounded(file, accessLimit), "Invalid invitation release.") ?? {};
  const { schema, id, revision, key, wraps, metadata } = access;
  if ((schema !== format && schema !== 2) || !opaqueId.test(id) || !opaqueId.test(revision) || !Array.isArray(wraps) || wraps.length > maxInvites ||
      typeof signature !== "string" || typeof key !== "string" || typeof metadata !== "string") {
    throw new Error("Invalid invitation release.");
  }
  const publicKey = createPublicKey({ key: decode(key), format: "der", type: "spki" });
  if (publicKey.asymmetricKeyType !== "ed25519" || !verify(null, json(access), publicKey, decode(signature))) {
    throw new Error("Invalid publisher signature.");
  }
  return { access, publisher: digest(decode(key)) };
}

function packagePattern(revision) {
  return new RegExp(`^${revision}\\.[a-f0-9]{32}\\.enc$`);
}

async function decrypt(inviteFile, accessFile, output) {
  const [id, keyText] = /^(?<id>[a-f0-9]{32})-(?<key>[A-Za-z0-9_-]{43})$/.exec((await bounded(inviteFile, 128)).toString("utf8").trim())?.slice(1) ?? [];
  if (!id) throw new Error("Invalid invitation file.");
  const { access, publisher } = await readAccess(accessFile);
  const wrappingKey = decode(keyText);
  const recipient = digest(wrappingKey);
  const wrap = access.wraps.find((entry) => entry.recipient === recipient);
  if (id !== access.id || !wrap) throw new Error("Invitation does not grant access to this release.");
  const context = ["snap-core-invite", access.schema, id, access.revision, publisher];
  const key = unseal(decode(wrap.wrap), wrappingKey, [...context, "wrap", recipient]);
  const metadata = parse(unseal(decode(access.metadata), key, [...context, "metadata"]), "Invalid encrypted metadata.");
  const asset = access.schema === 1 ? access.revision + ".enc" : metadata.packageAsset;
  if (typeof asset !== "string" || (access.schema === 2 && !packagePattern(access.revision).test(asset))) throw new Error("Invalid package locator.");
  const encrypted = await bounded(resolve(dirname(accessFile), asset), limit + sealedOverhead);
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
  const files = access.schema === 2 ? await readdir(directory) : [];
  const packages = access.schema === 2 ? files.filter((file) => packagePattern(access.revision).test(file)) : [access.revision + ".enc"];
  if (packages.length !== 1) throw new Error("Expected one encrypted package in the generated directory.");
  const packageFile = resolve(directory, packages[0]);
  if (access.encryptedDigest !== digest(await bounded(packageFile, limit + sealedOverhead))) {
    throw new Error("Encrypted package failed integrity verification.");
  }
  const mediaPattern = new RegExp(`^${access.revision}\\.[a-f0-9]{32}\\.media\\.enc$`);
  const media = files.filter((file) => mediaPattern.test(file));
  // Keep the command line bounded on Windows, and expose the access file last.
  const uploadFiles = (files) => execFileSync("gh", ["release", "upload", "--repo", repository, "--", tag, ...files],
    { cwd: directory, stdio: ["ignore", "pipe", "pipe"] });
  for (let offset = 0; offset < media.length; offset += 20) uploadFiles(media.slice(offset, offset + 20));
  uploadFiles([packages[0], access.revision + ".access.json"]);
}

async function main() {
  const [command, first, second, third, fourth, ...rest] = process.argv.slice(2);
  const args = [first, second, third, fourth].filter(Boolean).length;
  if (rest.length && (command !== "encrypt-listing" || rest.length !== 1)) throw new Error(usage);
  switch (command) {
    case "init":
    case "issue":
    case "revoke":
    case "export":
    case "encrypt":
    case "encrypt-listing":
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
  if (command === "encrypt-listing" && args === 4 && rest[0]) return encrypt(first, second, third, fourth, rest[0]);
  if (command === "decrypt" && args === 3 && third.endsWith(".snapp")) return decrypt(first, second, third);
  if (command === "upload" && args === 3) return upload(first, second, third);
  throw new Error(usage);
}

main().catch((error) => {
  console.error(error.stderr?.toString().trim() || error.message);
  process.exitCode = 1;
});
