// scripts/pack-app.ts
import {
  createPrivateKey,
  generateKeyPairSync
} from "node:crypto";
import * as fs from "node:fs/promises";
import path from "node:path";

// electron/registeredUriSchemes.ts
var registeredUriSchemes = new Set(`
    aaa aaas about acap acct acd ace aceap acedp aceep
    acelp aceup acr adiumxtra adt aet afp afs agtp aim
    alter amss android appdata apt ar ari ark ars arv
    at attachment aw barion bb beshare bitcoin bitcoincash bl blob
    bluetooth bolo brid browserext cabal caip calculator callto canactid cap
    cast casts chrome chrome-extension cid cm coap coap+tcp coap+ws coaps
    coaps+tcp coaps+ws com-eventbrite-attendee content content-type creduent crid cstr cttps cvs
    dab dat data dav dhttp diaspora dict did dilithium3 dis
    dlna-playcontainer dlna-playsingle dnp dns dntp doi donau dpp drm drop
    dtmi dtn dvb dvx dweb ed2k eid elsi embedded ens
    esim ethereum example ez facetime fax feed feedready fido file
    filesystem finger first-run-pen-experience fish fm ftp fuchsia-pkg gcx gdsi geo
    gg git gitoid gizmoproject go gopher graph grd gsos gtalk
    h323 haie ham hcap hcp hs20 http https hxxp hxxps
    hydrazone hyper i0 iax ibi ibi- icap icon ilstring im
    imap info interaction iotdisco ipfs ipn ipns ipp ipps iqa
    irc irc6 ircs iris iris.beep iris.lwz iris.xpc iris.xpcs isostore itms
    jabber jar jms keyparc lastfm lbry ldap ldaps leaptofrogans lid
    linkid locus lorawan lpa lvlt magnet mailserver mailto maps market
    matrix maya mdoc mdoc-openid4vp message microsoft.windows.camera microsoft.windows.camera.multipicker microsoft.windows.camera.picker mid mms
    modem mongodb moz mqtt mqtts ms-access ms-appinstaller ms-browser-extension ms-calculator ms-clicktocommunicate
    ms-drive-to ms-enrollment ms-excel ms-eyecontrolspeech ms-gamebarservices ms-gamingoverlay ms-getoffice ms-help ms-infopath ms-inputapp
    ms-launchremotedesktop ms-lockscreencomponent-config ms-media-stream-id ms-meetnow ms-mixedrealitycapture ms-mobileplans ms-newsandinterests ms-officeapp ms-people ms-personacard
    ms-powerpoint ms-project ms-publisher ms-recall ms-remotedesktop ms-remotedesktop-launch ms-restoretabcompanion ms-screenclip ms-screensketch ms-search
    ms-search-repair ms-secondary-screen-controller ms-secondary-screen-setup ms-settings ms-settings-airplanemode ms-settings-bluetooth ms-settings-camera ms-settings-cellular ms-settings-cloudstorage ms-settings-connectabledevices
    ms-settings-displays-topology ms-settings-emailandaccounts ms-settings-language ms-settings-location ms-settings-lock ms-settings-nfctransactions ms-settings-notifications ms-settings-power ms-settings-privacy ms-settings-proximity
    ms-settings-screenrotation ms-settings-wifi ms-settings-workplace ms-spd ms-stickers ms-sttoverlay ms-transit-to ms-useractivityset ms-uup ms-virtualtouchpad
    ms-visio ms-walk-to ms-whiteboard ms-whiteboard-cmd ms-widgetboard ms-widgets ms-word msnim msrp msrps
    mss mt mtqp mtrust mumble mupdate musik mvn mvrp mvrps
    myceta news nfs ni nih nntp nostr notes npamp num
    ocf oid onenote onenote-cmd op opaquelocktoken openid openpgp4fpr opns ord
    ordmail otpauth p1 pack palm paparazzi payment payto pbcp pkcs11
    pkg platform pop pres prospero proxy psyc pttp pwid qb
    query quic-transport redis rediss reload res resource rmi rsync rtmfp
    rtmp rtsp rtsps rtspu rttp sarif secondlife secret-token seki service
    session sftp sgn shc shelter shttp sieve simpleledger simplex sip
    sips skype smb smp sms smtp snews snmp sns soap.beep
    soap.beeps soldat spacify spiffe spotify ssb ssh sss starknet steam
    stun stuns submit svn swh swid swidpath tag taler tcxp
    teamspeak teapot teapots tel teliaeid telnet tftp things thismessage thzp
    tii tip tn3270 tool tttps turn turns tv udp una
    unreal upn upt urn ust ut2004 uuaid uuid-in-package v-event vemmi
    ventrilo ves videotex view-source vnc vscode vscode-insiders vsls w3 wais
    wasm wasm-js wcr web+ap web+interaction web3 webcal wifi wpid ws
    wss wtai wyciwyg xcompute xcon xcon-userid xfire xftp xmlrpc.beep xmlrpc.beeps
    xmpp xrcp xri xudanu ymsgr z39.50 z39.50r z39.50s ztdnaid
`.trim().split(/\s+/));

// electron/appRegistrationNames.ts
var schemePattern = /^[a-z][a-z0-9+.-]{1,39}$/;
var internalSchemes = new Set(["chrome-devtools", "devtools", "electron", "search", "search-ms", "shell", "snap-app", "snap-core", "snapp"]);
var reservedExtensions = new Set("bat cab cmd com cpl dll exe hta inf ins isp js jse lnk msc msi msp ocx pif ps1 psm1 reg scr sct snap snapp sys url vb vbe vbs wsc wsf wsh".split(" "));
function validProtocolSchemeName(value) {
  return typeof value === "string" && value.length <= 40 && schemePattern.exec(value)?.[0] === value;
}
function appProtocolScheme(scheme) {
  if (!validProtocolSchemeName(scheme) || registeredUriSchemes.has(scheme) || internalSchemes.has(scheme) || scheme.startsWith("ms-") || scheme.startsWith("windows.") || scheme.startsWith("chrome-"))
    return;
  return scheme;
}
function validFileExtension(value) {
  return typeof value === "string" && /^\.[a-z][a-z0-9-]{1,39}$/.exec(value)?.[0] === value;
}
function appFileExtension(value) {
  return validFileExtension(value) && !reservedExtensions.has(value.slice(1)) ? value : undefined;
}

// electron/appContract.ts
var CORE_API_VERSION = 1;
var MAX_FILE_EXPORT_BYTES = 64 * 1024;
var MAX_CLIPBOARD_TEXT_BYTES = 64 * 1024;
var MAX_APP_DATA_BYTES = 1024 * 1024;
var DEFAULT_APP_STORAGE_BYTES = 5000000;
var MAX_APP_STORAGE_BYTES = 128000000;
function validStorageIncrease(bytes) {
  return typeof bytes === "number" && Number.isSafeInteger(bytes) && bytes > DEFAULT_APP_STORAGE_BYTES && bytes <= MAX_APP_STORAGE_BYTES;
}
var MAX_SOCKET_MESSAGE_BYTES = 64 * 1024;
var MAX_HTTP_CHUNK_BYTES = 64 * 1024;
var MAX_HTTP_BATCH_BYTES = 512 * 1024;
var MAX_SQLITE_VALUE_BYTES = 64 * 1024;
var desktopPermissions = ["tray", "awake"];
var databaseEngines = {
  postgres: { label: "PostgreSQL", port: 5432 },
  mysql: { label: "MySQL / MariaDB", port: 3306 },
  mongodb: { label: "MongoDB", port: 27017 }
};
function isDatabaseEngine(value) {
  return typeof value === "string" && Object.hasOwn(databaseEngines, value);
}
function validDatabaseName(engine, value) {
  return typeof value === "string" && value.length > 0 && value.length <= 63 && !value.includes("\x00") && new TextEncoder().encode(value).length <= 63 && (engine !== "mongodb" || !/[\s.$/"<>:|?*\\]/.test(value));
}
function isDesktopPermission(value) {
  return desktopPermissions.some((permission) => permission === value);
}
function localNetworkAddress(url) {
  const host = url.hostname;
  if (host === "localhost")
    return "127.0.0.1";
  if (host.startsWith("[")) {
    return host === "[::1]" || /^\[f[cd][0-9a-f]{2}:/.test(host) ? host.slice(1, -1) : undefined;
  }
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host))
    return;
  const [first, second] = host.split(".").map(Number);
  if (first === 10 || first === 127 || first === 172 && second >= 16 && second <= 31 || first === 192 && second === 168) {
    return host;
  }
  return;
}
function localNetworkOrigin(input) {
  if (typeof input !== "string" || input.length > 2048)
    return;
  try {
    const url = new URL(input.trim());
    if ((url.protocol === "http:" || url.protocol === "https:") && localNetworkAddress(url) && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash && url.port !== "0") {
      return url.origin;
    }
  } catch {
    return;
  }
  return;
}
function canonicalHttpAddress(address) {
  if (typeof address !== "string" || !/^[a-fA-F0-9:.]{1,45}$/.test(address))
    return false;
  try {
    const ipv6 = address.includes(":");
    const host = new URL(ipv6 ? `http://[${address}]/` : `http://${address}/`).hostname;
    return ipv6 ? host.slice(1, -1) === address : /^\d+\.\d+\.\d+\.\d+$/.test(address) && host === address;
  } catch {
    return false;
  }
}
var appCapabilities = [
  "notifications",
  "alerts",
  "background",
  "internet"
];
function validAppCapability(value) {
  return appCapabilities.some((capability) => capability === value);
}
function parseAppCapabilities(capabilities) {
  if (!Array.isArray(capabilities) || capabilities.length > appCapabilities.length || new Set(capabilities).size !== capabilities.length || !capabilities.every(validAppCapability))
    throw new Error("Unsupported capability");
  return capabilities;
}
function record(value) {
  return typeof value === "object" && value !== null && Object.getPrototypeOf(value) === Object.prototype;
}
function keys(value, allowed) {
  return Object.keys(value).every((key) => allowed.includes(key));
}
function boundedText(value, limit) {
  return typeof value === "string" && value.length <= limit && value.trim().length > 0;
}
function validAppId(id) {
  return typeof id === "string" && id.length <= 63 && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(id) && id !== "localhost" && !id.endsWith("-localhost") && !Object.hasOwn(Object.prototype, id);
}
function validAppVersion(version) {
  return typeof version === "string" && version.length <= 32 && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version);
}
class UnsupportedAppManifestError extends Error {
  constructor() {
    super("Схема манифеста пакета не поддерживается этой версией Snap Core.");
  }
}
function parseAppDatabaseRequest(value) {
  if (!record(value) || !keys(value, ["engine", "name", "hostname", "port", "database", "mode", "local"])) {
    throw new Error("Недопустимый запрос профиля базы данных.");
  }
  const { engine, name, hostname, port, database, mode, local } = value;
  if (!isDatabaseEngine(engine) || typeof name !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(name) || typeof hostname !== "string" || !/^[a-z0-9.:-]{1,253}$/.test(hostname) || typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65535 || !validDatabaseName(engine, database) || mode !== "read" && mode !== "write" || typeof local !== "boolean") {
    throw new Error("Недопустимый запрос профиля базы данных.");
  }
  const url = URL.parse(hostname.includes(":") ? "https://[" + hostname + "]/" : "https://" + hostname + "/");
  if (!url || url.hostname.replace(/^\[|\]$/g, "") !== hostname || Boolean(localNetworkAddress(url)) !== local || !hostname.includes(":") && !/^\d+\.\d+\.\d+\.\d+$/.test(hostname) && !hostname.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw new Error("Недопустимый адрес профиля базы данных.");
  }
  return { engine, name, hostname, port, database, mode, local };
}
function parseManifest(value) {
  if (!record(value) || !keys(value, [
    "schemaVersion",
    "id",
    "name",
    "version",
    "entry",
    "coreApi",
    "capabilities",
    "requiredCapabilities",
    "desktopPermissions",
    "protocolSchemes",
    "fileExtensions",
    "httpServerAddresses",
    "localNetworkOrigins",
    "storageBytes",
    "filesystemRead",
    "databaseRequests",
    "background"
  ]) || value.schemaVersion !== 1)
    throw new UnsupportedAppManifestError;
  const {
    id,
    name,
    version,
    entry,
    coreApi,
    requiredCapabilities,
    background
  } = value;
  if (!validAppId(id))
    throw new Error("Invalid app ID");
  if (!boundedText(name, 80) || !validAppVersion(version))
    throw new Error("Invalid app name or version");
  if (typeof entry !== "string" || entry.length > 240 || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(entry))
    throw new Error("Invalid app entry");
  if (!record(coreApi) || !keys(coreApi, [
    "min",
    "max"
  ]) || typeof coreApi.min !== "number" || typeof coreApi.max !== "number" || !Number.isSafeInteger(coreApi.min) || !Number.isSafeInteger(coreApi.max) || coreApi.min < 1 || coreApi.max < coreApi.min)
    throw new Error("Invalid core API range");
  const capabilities = parseAppCapabilities(value.capabilities);
  const desktop = value.desktopPermissions;
  if (desktop !== undefined && (!Array.isArray(desktop) || !desktop.length || desktop.length > desktopPermissions.length || desktop.some((permission) => !isDesktopPermission(permission)) || new Set(desktop).size !== desktop.length))
    throw new Error("Invalid desktop permissions");
  function registrationNames(input, resolve, field) {
    if (input === undefined)
      return;
    if (!Array.isArray(input) || !input.length || input.length > 4 || new Set(input).size !== input.length || input.some((value) => resolve(value) === undefined))
      throw new Error("Invalid " + field);
    return input;
  }
  const protocolSchemes = registrationNames(value.protocolSchemes, appProtocolScheme, "URI schemes");
  const fileExtensions = registrationNames(value.fileExtensions, appFileExtension, "file extensions");
  const storageBytes = value.storageBytes;
  if (storageBytes !== undefined && !validStorageIncrease(storageBytes))
    throw new Error("Invalid private storage quota");
  if (value.filesystemRead !== undefined && value.filesystemRead !== true)
    throw new Error("Invalid filesystem read declaration");
  const databaseRequests = value.databaseRequests;
  let databases;
  if (databaseRequests !== undefined) {
    if (!capabilities.includes("internet") || !Array.isArray(databaseRequests) || !databaseRequests.length || databaseRequests.length > 8) {
      throw new Error("Invalid database profile requests");
    }
    databases = Array.from(databaseRequests, parseAppDatabaseRequest);
    if (new Set(databases.map(({ name }) => name)).size !== databases.length) {
      throw new Error("Duplicate database profile requests");
    }
  }
  const addresses = value.httpServerAddresses;
  if (addresses !== undefined && (!Array.isArray(addresses) || addresses.length < 1 || addresses.length > 16 || new Set(addresses).size !== addresses.length || addresses.some((address) => !canonicalHttpAddress(address)))) {
    throw new Error("Invalid HTTP server addresses");
  }
  const origins = value.localNetworkOrigins;
  if (origins !== undefined && (!capabilities.includes("internet") || !Array.isArray(origins) || origins.length < 1 || origins.length > 16 || new Set(origins).size !== origins.length || origins.some((origin) => typeof origin !== "string" || localNetworkOrigin(origin) !== origin))) {
    throw new Error("Invalid local network origins");
  }
  let service;
  if (background !== undefined) {
    if (!record(background) || !keys(background, ["entry", "intervalMinutes"]) || typeof background.entry !== "string" || background.entry.length > 240 || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.m?js$/.test(background.entry) || typeof background.intervalMinutes !== "number" || !Number.isInteger(background.intervalMinutes) || background.intervalMinutes < 5 || background.intervalMinutes > 1440)
      throw new Error("Invalid background service");
    service = { entry: background.entry, intervalMinutes: background.intervalMinutes };
  }
  if (Boolean(service) !== capabilities.includes("background"))
    throw new Error("Background service and capability must be declared together");
  if (requiredCapabilities !== undefined && (!Array.isArray(requiredCapabilities) || requiredCapabilities.length)) {
    throw new Error("This core API has no mandatory capabilities");
  }
  return {
    schemaVersion: 1,
    id,
    name,
    version,
    entry,
    coreApi: {
      min: coreApi.min,
      max: coreApi.max
    },
    capabilities,
    ...desktop ? { desktopPermissions: desktop } : {},
    ...protocolSchemes ? { protocolSchemes } : {},
    ...fileExtensions ? { fileExtensions } : {},
    ...addresses ? { httpServerAddresses: addresses } : {},
    ...origins ? { localNetworkOrigins: origins } : {},
    ...storageBytes ? { storageBytes } : {},
    ...value.filesystemRead ? { filesystemRead: true } : {},
    ...databases ? { databaseRequests: databases } : {},
    ...service ? { background: service } : {}
  };
}
var dialogTags = new Set("blockquote br code div em h2 h3 li ol p pre span strong ul".split(" "));

// electron/appPackage.ts
import {
  createHash,
  createPublicKey,
  sign,
  verify
} from "node:crypto";
import { open } from "node:fs/promises";
import { extname } from "node:path";
import {
  gunzip,
  gzipSync
} from "node:zlib";
import { promisify } from "node:util";
var magic = Buffer.from("SNAPAPP1");
var keySize = 44;
var signatureSize = 64;
var headerSize = magic.length + keySize + signatureSize;
var MAX_APP_PACKAGE_BYTES = 32 * 1024 * 1024;
var expandedLimit = 64 * 1024 * 1024;
var expand = promisify(gunzip);
var APP_PACKAGE_EXTENSION = "snapp";
var MAX_PACKAGE_JSON_BYTES = expandedLimit;
var MAX_APP_FILE_BYTES = 16 * 1024 * 1024;
var contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff"
};
function appContentType(name) {
  return contentTypes[extname(name).toLowerCase()];
}
function validPackagePath(name) {
  return name.length <= 240 && name.split("/").every((part) => /^[a-z0-9_-][a-z0-9._-]{0,99}$/i.test(part) && !part.endsWith(".") && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part));
}
async function readAppPackageBytes(filename) {
  if (extname(filename).toLowerCase() !== `.${APP_PACKAGE_EXTENSION}`)
    throw new Error(`Выберите пакет .${APP_PACKAGE_EXTENSION}.`);
  const handle = await open(filename, "r");
  let bytes;
  try {
    const info = await handle.stat();
    if (!info.isFile() || info.size <= headerSize || info.size > MAX_APP_PACKAGE_BYTES) {
      throw new Error("Недопустимый размер пакета.");
    }
    bytes = Buffer.alloc(info.size);
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (bytesRead !== bytes.length || (await handle.stat()).size !== bytes.length)
      throw new Error("Пакет изменился при чтении.");
  } finally {
    await handle.close();
  }
  return bytes;
}
async function readAppPackage(filename) {
  return decodeAppPackage(await readAppPackageBytes(filename));
}

class AppPackageDigestError extends Error {
}
async function decodeAppPackage(bytes, expectedDigest) {
  if (bytes.length > MAX_APP_PACKAGE_BYTES)
    throw new Error("Недопустимый размер пакета.");
  const digest = createHash("sha256").update(bytes).digest("hex");
  if (expectedDigest !== undefined && expectedDigest !== digest)
    throw new AppPackageDigestError;
  if (bytes.length <= headerSize)
    throw new Error("Недопустимый размер пакета.");
  if (!bytes.subarray(0, magic.length).equals(magic))
    throw new Error("Неизвестный формат пакета.");
  const encodedKey = bytes.subarray(magic.length, magic.length + keySize);
  const signature = bytes.subarray(magic.length + keySize, headerSize);
  const payload = bytes.subarray(headerSize);
  const key = createPublicKey({
    key: encodedKey,
    format: "der",
    type: "spki"
  });
  if (key.asymmetricKeyType !== "ed25519" || !verify(null, payload, key, signature)) {
    throw new Error("Подпись пакета недействительна.");
  }
  const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await expand(payload, { maxOutputLength: expandedLimit })));
  if (!parsed || typeof parsed !== "object" || !("manifest" in parsed) || !("files" in parsed) || Object.keys(parsed).length !== 2 || !Array.isArray(parsed.files) || parsed.files.length > 2048) {
    throw new Error("Неверное содержимое пакета.");
  }
  const manifest = parseManifest(parsed.manifest);
  if (manifest.coreApi.min > CORE_API_VERSION || manifest.coreApi.max < CORE_API_VERSION) {
    throw new Error("Версия приложения несовместима с этим Snap Core.");
  }
  const files = new Map;
  const names = new Set;
  const folders = new Set;
  for (const file of parsed.files) {
    if (!Array.isArray(file) || file.length !== 2 || typeof file[0] !== "string" || typeof file[1] !== "string") {
      throw new Error("Неверная запись файла.");
    }
    const [
      name,
      data
    ] = file;
    const lower = name.toLowerCase();
    if (!validPackagePath(name) || !appContentType(name) || names.has(lower) || folders.has(lower)) {
      throw new Error("Недопустимый путь файла или совпадение имён в пакете.");
    }
    for (let slash = lower.indexOf("/");slash !== -1; slash = lower.indexOf("/", slash + 1)) {
      const folder = lower.slice(0, slash);
      if (names.has(folder))
        throw new Error("Файл и папка имеют одинаковый путь.");
      folders.add(folder);
    }
    const buffer = Buffer.from(data, "base64");
    if (buffer.toString("base64") !== data || buffer.length > MAX_APP_FILE_BYTES)
      throw new Error("Недопустимые данные файла.");
    names.add(lower);
    files.set(name, buffer);
  }
  if (!files.has(manifest.entry))
    throw new Error("В пакете нет точки входа.");
  if (manifest.background && !files.has(manifest.background.entry))
    throw new Error("В пакете нет модуля фоновой службы.");
  return {
    manifest,
    files,
    digest,
    publisher: createHash("sha256").update(encodedKey).digest("hex")
  };
}
function encodeAppPackage(input, key) {
  if (key.type !== "private" || key.asymmetricKeyType !== "ed25519")
    throw new Error("Expected an Ed25519 private key");
  const data = Buffer.from(JSON.stringify(input));
  if (data.length > expandedLimit)
    throw new Error("Package expands beyond 64 MiB");
  const payload = gzipSync(data);
  if (payload.length + headerSize > MAX_APP_PACKAGE_BYTES)
    throw new Error("Package exceeds 32 MiB");
  return Buffer.concat([
    magic,
    createPublicKey(key).export({
      format: "der",
      type: "spki"
    }),
    sign(null, payload, key),
    payload
  ]);
}

// scripts/pack-app.ts
var [
  command,
  root,
  keyName,
  output
] = process.argv.slice(2);
async function main() {
  if (command === "inspect" && root && !keyName) {
    const {
      manifest,
      publisher,
      digest
    } = await readAppPackage(root);
    const { size } = await fs.stat(root);
    console.log(JSON.stringify({
      manifest,
      publisher,
      digest,
      bytes: size
    }, null, 2));
    return;
  }
  if (command === "keygen" && root && !keyName) {
    const { privateKey } = generateKeyPairSync("ed25519");
    await fs.writeFile(root, privateKey.export({
      type: "pkcs8",
      format: "pem"
    }), {
      flag: "wx",
      mode: 384
    });
    return;
  }
  if (command !== "build" || !root || !keyName || !output || path.extname(output) !== `.${APP_PACKAGE_EXTENSION}`) {
    throw new Error("Usage: pack-app keygen <private.pem> | build <app-directory> <private.pem> <app.snapp> | inspect <app.snapp>");
  }
  const directory = await fs.realpath(root);
  const keyFile = await fs.realpath(keyName);
  const keyRelative = path.relative(directory, keyFile);
  if (!keyRelative.startsWith(`..${path.sep}`) && !path.isAbsolute(keyRelative))
    throw new Error("Keep the signing key outside the app directory");
  const manifests = (await fs.readdir(directory)).filter((name) => name === "snapp.json" || name === "snap.json");
  if (manifests.length > 1)
    throw new Error("Keep only snapp.json in the app directory");
  const [manifestName] = manifests;
  if (!manifestName)
    throw new Error("Expected a snapp.json manifest");
  const manifestFile = path.join(directory, manifestName);
  if (!(await fs.lstat(manifestFile)).isFile())
    throw new Error("Expected a regular manifest file");
  const manifest = parseManifest(JSON.parse(await fs.readFile(manifestFile, "utf8")));
  const files = [];
  let bytes = 0;
  async function collect(parent) {
    for (const entry of (await fs.readdir(path.join(directory, parent), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const name = parent ? `${parent}/${entry.name}` : entry.name;
      if (name === manifestName)
        continue;
      if (!validPackagePath(name))
        throw new Error(`Invalid package path: ${name}`);
      if (entry.isDirectory())
        await collect(name);
      else {
        if (!entry.isFile() || !appContentType(name) || files.length >= 2048)
          throw new Error(`Unsupported file: ${name}`);
        const file = path.join(directory, name);
        const { size } = await fs.stat(file);
        bytes += size;
        if (size > MAX_APP_FILE_BYTES || bytes > MAX_PACKAGE_JSON_BYTES * 0.75)
          throw new Error("Package limit exceeded");
        files.push([
          name,
          (await fs.readFile(file)).toString("base64")
        ]);
      }
    }
  }
  await collect("");
  const key = createPrivateKey(await fs.readFile(keyFile));
  await fs.writeFile(output, encodeAppPackage({
    manifest,
    files
  }, key), { flag: "wx" });
  try {
    await readAppPackage(output);
  } catch (error) {
    await fs.unlink(output);
    throw error;
  }
}
await main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Package creation failed");
  process.exitCode = 1;
});
