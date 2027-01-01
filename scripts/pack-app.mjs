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
var internalSchemes = /* @__PURE__ */ new Set(["chrome-devtools", "devtools", "electron", "search", "search-ms", "shell", "snap-app", "snap-core", "snapp"]);
var reservedExtensions = new Set("bat cab cmd com cpl dll exe hta inf ins isp js jse lnk msc msi msp ocx pif ps1 psm1 reg scr sct snap snapp snappx sys url vb vbe vbs wsc wsf wsh".split(" "));
function validProtocolSchemeName(value) {
  return typeof value === "string" && value.length <= 40 && schemePattern.exec(value)?.[0] === value;
}
function appProtocolScheme(scheme) {
  if (!validProtocolSchemeName(scheme) || registeredUriSchemes.has(scheme) || internalSchemes.has(scheme) || scheme.startsWith("ms-") || scheme.startsWith("windows.") || scheme.startsWith("chrome-")) return void 0;
  return scheme;
}
function validFileExtension(value) {
  return typeof value === "string" && /^\.[a-z][a-z0-9-]{1,39}$/.exec(value)?.[0] === value;
}
function appFileExtension(value) {
  return validFileExtension(value) && !reservedExtensions.has(value.slice(1)) ? value : void 0;
}

// electron/appTranslations.ts
var maxDictionaryBytes = 128 * 1024;
var maxDictionaries = 32;
var maxDictionaryTotalBytes = 1024 * 1024;
function appLocale(value) {
  if (typeof value !== "string" || value.length > 64 || !/^[a-zA-Z0-9]+(?:-[a-zA-Z0-9]+)*$/.test(value)) return;
  try {
    return Intl.getCanonicalLocales(value)[0];
  } catch {
    return void 0;
  }
}
function dictionaryPath(locale) {
  return `lang/${locale}.json`;
}
function dictionaryBytes(bytes) {
  if (bytes.byteLength > maxDictionaryBytes) throw new Error("App dictionary exceeds 128 KiB");
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}
function parseDictionary(input) {
  const messages = /* @__PURE__ */ new Map();
  const whitespace = /[ \r\n\t]*/y;
  const stringToken = /"(?:[^"\\]|\\.)*"/sy;
  let offset = 0;
  function peek() {
    whitespace.lastIndex = offset;
    whitespace.exec(input);
    offset = whitespace.lastIndex;
    return input[offset];
  }
  function expect(character) {
    if (peek() !== character) throw new Error("Invalid app dictionary JSON");
    offset += 1;
  }
  function readString() {
    peek();
    stringToken.lastIndex = offset;
    const token = stringToken.exec(input);
    if (!token) throw new Error("App dictionaries require string leaves");
    offset = stringToken.lastIndex;
    return JSON.parse(token[0]);
  }
  function object(prefix, depth) {
    if (depth > 16) throw new Error("App dictionary nesting exceeds 16 levels");
    expect("{");
    const keys2 = /* @__PURE__ */ new Set();
    if (peek() !== "}") {
      do {
        if (keys2.size) expect(",");
        const key = readString();
        if (!/^[\p{L}\p{N}_-]{1,64}$/u.test(key)) throw new Error("Invalid app dictionary key segment");
        if (keys2.has(key)) throw new Error("Duplicate app dictionary key");
        keys2.add(key);
        expect(":");
        const path2 = prefix + key;
        if (peek() === "{") object(path2 + ".", depth + 1);
        else messages.set(path2, readString());
      } while (peek() === ",");
    }
    expect("}");
    if (prefix && !keys2.size) throw new Error("Empty nested app dictionary object");
  }
  object("", 1);
  if (peek() !== void 0) throw new Error("Invalid app dictionary JSON");
  return messages;
}
function argumentTypeSignature(message) {
  const positions = /* @__PURE__ */ new Map();
  let sequential = 0;
  let positional = false;
  for (const token of message.matchAll(/%(?:(\d+)\$)?([sd])|%%|%/g)) {
    if (token[0] === "%%") continue;
    if (!token[2]) throw new Error("Invalid app dictionary placeholder");
    if (!token[1]) sequential += 1;
    const position = token[1] ? Number(token[1]) : sequential;
    positional ||= Boolean(token[1]);
    if (positional && sequential || !Number.isInteger(position) || position < 1 || position > 64 || positions.has(position) && positions.get(position) !== token[2]) {
      throw new Error("Invalid app dictionary placeholder position");
    }
    positions.set(position, token[2]);
  }
  if (Math.max(0, ...positions.keys()) !== positions.size) throw new Error("Missing app dictionary placeholder position");
  return Array.from({ length: positions.size }, (_, index) => positions.get(index + 1)).join("");
}
function validateAppDictionaries(defaultLocale, files) {
  const dictionaries = [...files].filter(([name]) => /^lang\/[^/]+\.json$/i.test(name));
  if (!defaultLocale && !dictionaries.length) return;
  if (!defaultLocale || !files.has(dictionaryPath(defaultLocale))) throw new Error("Missing default app dictionary");
  if (dictionaries.length > maxDictionaries) throw new Error("Too many app dictionaries");
  const reference = parseDictionary(dictionaryBytes(files.get(dictionaryPath(defaultLocale))));
  const signatures = new Map([...reference].map(([
    key,
    text
  ]) => [
    key,
    argumentTypeSignature(text)
  ]));
  let bytes = 0;
  for (const [
    name,
    content
  ] of dictionaries) {
    const locale = appLocale(name.slice(5, -5));
    if (!locale || dictionaryPath(locale) !== name) throw new Error("Use canonical locale names for app dictionaries");
    bytes += content.byteLength;
    if (bytes > maxDictionaryTotalBytes) throw new Error("App dictionaries exceed 1 MiB");
    if (locale === defaultLocale) continue;
    for (const [
      key,
      message
    ] of parseDictionary(dictionaryBytes(content))) {
      if (signatures.get(key) !== argumentTypeSignature(message)) {
        throw new Error(`Invalid app dictionary key or placeholders: ${key}`);
      }
    }
  }
}

// electron/appRateContract.ts
var appRateScopes = ["notifications", "focused", "unfocused", "children"];
var maxRateCount = 100;
var maxRateSeconds = 3600;
function isAppRateScope(value) {
  return appRateScopes.some((scope) => scope === value);
}
function parseAppRate(value) {
  if (value === null) return null;
  if (typeof value !== "object" || !value || !("count" in value) || !("seconds" in value) || Object.keys(value).length !== 2 || typeof value.count !== "number" || !Number.isInteger(value.count) || value.count < 1 || value.count > maxRateCount || typeof value.seconds !== "number" || !Number.isInteger(value.seconds) || value.seconds < 1 || value.seconds > maxRateSeconds) {
    throw new Error("\u0423\u043A\u0430\u0436\u0438\u0442\u0435 \u0447\u0430\u0441\u0442\u043E\u0442\u0443 \u043E\u0442 1 \u0434\u043E 100 \u0441\u043E\u0431\u044B\u0442\u0438\u0439 \u0438 \u0438\u043D\u0442\u0435\u0440\u0432\u0430\u043B \u043E\u0442 1 \u0434\u043E 3600 \u0441\u0435\u043A\u0443\u043D\u0434.");
  }
  return { count: value.count, seconds: value.seconds };
}

// electron/appContract.ts
var CORE_API_VERSION = 1;
var MAX_FILE_EXPORT_BYTES = 64 * 1024;
var MAX_CLIPBOARD_TEXT_BYTES = 64 * 1024;
var MAX_CLIPBOARD_PNG_BYTES = 4 * 1024 * 1024;
var MAX_APP_DATA_BYTES = 1024 * 1024;
var DEFAULT_APP_STORAGE_BYTES = 5e6;
var MAX_APP_STORAGE_BYTES = 128e6;
function validStorageIncrease(bytes) {
  return typeof bytes === "number" && Number.isSafeInteger(bytes) && bytes > DEFAULT_APP_STORAGE_BYTES && bytes <= MAX_APP_STORAGE_BYTES;
}
var MAX_SOCKET_MESSAGE_BYTES = 64 * 1024;
var MAX_HTTP_CHUNK_BYTES = 64 * 1024;
var MAX_HTTP_BATCH_BYTES = 512 * 1024;
var MAX_SQLITE_VALUE_BYTES = 64 * 1024;
var DEFAULT_SQLITE_DATABASE_BYTES = 16 * 1024 * 1024;
var SQLITE_PAGE_BYTES = 4096;
var MAX_SQLITE_DATABASES = 32;
function validSqliteLimit(bytes) {
  return typeof bytes === "number" && Number.isSafeInteger(bytes) && bytes >= SQLITE_PAGE_BYTES && bytes <= MAX_APP_STORAGE_BYTES;
}
function parseAppSqliteLimits(value) {
  if (!record(value) || !keys(value, ["total", "databases"]) || !Object.keys(value).length) {
    throw new Error("Invalid SQLite limits");
  }
  const { total, databases } = value;
  if (total !== void 0 && !validSqliteLimit(total)) throw new Error("Invalid SQLite total limit");
  if (databases !== void 0 && (!record(databases) || !Object.keys(databases).length || Object.keys(databases).length > MAX_SQLITE_DATABASES || Object.entries(databases).some(([name, bytes]) => !validAppSqlDatabaseName(name) || bytes !== null && !validSqliteLimit(bytes)))) {
    throw new Error("Invalid SQLite database limits");
  }
  return {
    ...total !== void 0 ? { total } : {},
    ...databases ? { databases } : {}
  };
}
function validAppSqlDatabaseName(value) {
  return typeof value === "string" && /^[a-z][a-z0-9_-]{0,62}$/.test(value);
}
var desktopPermissions = ["tray", "awake", "content-shortcuts", "taskbar-icon", "taskbar-attention", "processes", "process-details", "clipboard-write", "clipboard-write-children", "system-traffic", "native-runtime", "native-network-unfocused"];
var databaseEngines = {
  postgres: { label: "PostgreSQL", port: 5432 },
  mysql: { label: "MySQL / MariaDB", port: 3306 },
  mongodb: { label: "MongoDB", port: 27017 }
};
function isDatabaseEngine(value) {
  return typeof value === "string" && Object.hasOwn(databaseEngines, value);
}
function validDatabaseName(engine, value) {
  return typeof value === "string" && value.length > 0 && value.length <= 63 && !value.includes("\0") && new TextEncoder().encode(value).length <= 63 && (engine !== "mongodb" || !/[\s.$/"<>:|?*\\]/.test(value));
}
var DEFAULT_SHUTDOWN_SECONDS = 5;
var MAX_SHUTDOWN_SECONDS = 120;
function validShutdownSeconds(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= DEFAULT_SHUTDOWN_SECONDS && value <= MAX_SHUTDOWN_SECONDS;
}
function isDesktopPermission(value) {
  return desktopPermissions.some((permission) => permission === value);
}
function internetHostPattern(input) {
  if (typeof input !== "string" || input.length > 255) return void 0;
  const text = input.trim().toLowerCase();
  const wildcard = text.startsWith("*.");
  const suffix = (wildcard ? text.slice(2) : text).replace(/\.$/, "");
  if (!suffix || /[\s/*@?#%\\]/.test(suffix)) return void 0;
  const ip6 = suffix.includes(":");
  if (ip6 && (wildcard || !/^\[?[a-f0-9:.]+\]?$/.test(suffix) || suffix.startsWith("[") !== suffix.endsWith("]"))) return void 0;
  try {
    const host = new URL("http://" + (ip6 && !suffix.startsWith("[") ? "[" + suffix + "]" : suffix)).hostname;
    if (ip6) return host;
    if (/^\d+(?:\.\d+){3}$/.test(host)) return !wildcard && suffix === host ? host : void 0;
    if (host.length > 253 || !host.includes(".") || !host.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
      return void 0;
    }
    return wildcard ? "*." + host : host;
  } catch {
    return void 0;
  }
}
var ALL_LOCAL_ORIGINS = "*";
function localNetworkAddress(url) {
  const host = url.hostname;
  if (host === "localhost") return "127.0.0.1";
  if (host.startsWith("[")) {
    return host === "[::1]" || /^\[f[cd][0-9a-f]{2}:/.test(host) ? host.slice(1, -1) : void 0;
  }
  if (!/^\d+\.\d+\.\d+\.\d+$/.test(host)) return void 0;
  const [first, second] = host.split(".").map(Number);
  if (first === 10 || first === 127 || first === 172 && second >= 16 && second <= 31 || first === 192 && second === 168) {
    return host;
  }
  return void 0;
}
function localNetworkOrigin(input) {
  if (typeof input !== "string" || input.length > 2048) return void 0;
  try {
    const url = new URL(input.trim());
    if ((url.protocol === "http:" || url.protocol === "https:") && localNetworkAddress(url) && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash && url.port !== "0") {
      return url.origin;
    }
  } catch {
    return void 0;
  }
  return void 0;
}
function canonicalHttpAddress(address) {
  if (typeof address !== "string" || !/^[a-fA-F0-9:.]{1,45}$/.test(address)) return false;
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
  "internet",
  "timers",
  "audio-playback",
  "login"
];
function validAppCapability(value) {
  return appCapabilities.some((capability) => capability === value);
}
function parseAppCapabilities(capabilities) {
  if (!Array.isArray(capabilities) || capabilities.length > appCapabilities.length || new Set(capabilities).size !== capabilities.length || !capabilities.every(validAppCapability)) throw new Error("Unsupported capability");
  return capabilities;
}
function isBackendPath(filename) {
  return filename.toLowerCase().split("/")[0] === "backend";
}
function validPackagePath(name) {
  return name.length <= 240 && name.split("/").every((part) => /^[a-z0-9_-][a-z0-9._-]{0,99}$/i.test(part) && !part.endsWith(".") && !/^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])(?:\.|$)/i.test(part));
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
function validSstpProfileId(id) {
  return typeof id === "string" && /^[a-z0-9][a-z0-9-]{0,31}$/.test(id);
}
function validAppVersion(version) {
  return typeof version === "string" && version.length <= 32 && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version);
}
var UnsupportedAppManifestError = class extends Error {
  constructor(message = "\u0421\u0445\u0435\u043C\u0430 \u043C\u0430\u043D\u0438\u0444\u0435\u0441\u0442\u0430 \u043F\u0430\u043A\u0435\u0442\u0430 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u044D\u0442\u043E\u0439 \u0432\u0435\u0440\u0441\u0438\u0435\u0439 Snap Core.") {
    super(message);
  }
};
function parseAppDatabaseRequest(value) {
  if (!record(value) || !keys(value, ["engine", "name", "hostname", "port", "database", "mode", "local"])) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0437\u0430\u043F\u0440\u043E\u0441 \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u0431\u0430\u0437\u044B \u0434\u0430\u043D\u043D\u044B\u0445.");
  }
  const { engine, name, hostname, port, database, mode, local } = value;
  if (!isDatabaseEngine(engine) || typeof name !== "string" || !/^[a-z][a-z0-9-]{0,31}$/.test(name) || typeof hostname !== "string" || !/^[a-z0-9.:-]{1,253}$/.test(hostname) || typeof port !== "number" || !Number.isInteger(port) || port < 1 || port > 65535 || !validDatabaseName(engine, database) || mode !== "read" && mode !== "write" || typeof local !== "boolean") {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0437\u0430\u043F\u0440\u043E\u0441 \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u0431\u0430\u0437\u044B \u0434\u0430\u043D\u043D\u044B\u0445.");
  }
  const url = URL.parse(hostname.includes(":") ? "https://[" + hostname + "]/" : "https://" + hostname + "/");
  if (!url || url.hostname.replace(/^\[|\]$/g, "") !== hostname || Boolean(localNetworkAddress(url)) !== local || !hostname.includes(":") && !/^\d+\.\d+\.\d+\.\d+$/.test(hostname) && !hostname.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0430\u0434\u0440\u0435\u0441 \u043F\u0440\u043E\u0444\u0438\u043B\u044F \u0431\u0430\u0437\u044B \u0434\u0430\u043D\u043D\u044B\u0445.");
  }
  return { engine, name, hostname, port, database, mode, local };
}
function parseAppWindowOptions(value, child) {
  if (value === void 0) return;
  if (!record(value) || !keys(value, ["frame", "transparent", "hitTestGutter", "width", "height", "placement", "resizable"])) {
    throw new Error("Invalid app window options");
  }
  const { frame, transparent, hitTestGutter, width, height, placement, resizable } = value;
  const dimension = (size, minimum) => size === void 0 || typeof size === "number" && Number.isInteger(size) && size >= minimum && size <= 4096;
  if (frame !== void 0 && frame !== "native" && frame !== "none" || transparent !== void 0 && typeof transparent !== "boolean" || transparent && frame !== "none" || hitTestGutter !== void 0 && (!transparent || typeof hitTestGutter !== "number" || !Number.isInteger(hitTestGutter) || hitTestGutter < 0 || hitTestGutter > 100) || !dimension(width, 320) || !dimension(height, 200) || placement !== void 0 && placement !== "display-center" && !(child && placement === "owner-center") || resizable !== void 0 && typeof resizable !== "boolean") throw new Error("Invalid app window options");
  return {
    ...frame !== void 0 ? { frame } : {},
    ...transparent ? { transparent, hitTestGutter } : {},
    ...typeof width === "number" ? { width } : {},
    ...typeof height === "number" ? { height } : {},
    ...placement !== void 0 ? { placement } : {},
    ...resizable !== void 0 ? { resizable } : {}
  };
}
function parseManifest(value) {
  if (!record(value) || !keys(value, [
    "schemaVersion",
    "id",
    "name",
    "version",
    "entry",
    "fetchEntry",
    "coreApi",
    "capabilities",
    "requiredCapabilities",
    "defaultLocale",
    "shutdownTimeoutSeconds",
    "desktopPermissions",
    "nativeNetworkScopes",
    "protocolSchemes",
    "fileExtensions",
    "fileTypeIcons",
    "httpServerAddresses",
    "localNetworkOrigins",
    "internetHosts",
    "storageBytes",
    "sqliteLimits",
    "filesystemRead",
    "filesystemWrite",
    "databaseRequests",
    "rateRequests",
    "sstpProfileId",
    "tunnel",
    "backend",
    "background",
    "timers",
    "window"
  ]) || value.schemaVersion !== 1) throw new UnsupportedAppManifestError();
  const {
    id,
    name,
    version,
    entry,
    coreApi,
    requiredCapabilities,
    background
  } = value;
  if (!validAppId(id)) throw new Error("Invalid app ID");
  const sstpProfileId = value.sstpProfileId;
  if (sstpProfileId !== void 0 && !validSstpProfileId(sstpProfileId)) throw new Error("Invalid SSTP profile ID");
  if (value.tunnel !== void 0 && value.tunnel !== true) throw new Error("Invalid tunnel declaration");
  const defaultLocale = appLocale(value.defaultLocale);
  if (value.defaultLocale !== void 0 && (!defaultLocale || defaultLocale !== value.defaultLocale)) {
    throw new Error("Invalid default app locale");
  }
  if (!boundedText(name, 80) || !validAppVersion(version)) throw new Error("Invalid app name or version");
  if (typeof entry !== "string" || entry.length > 240 || isBackendPath(entry) || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(entry)) throw new Error("Invalid app entry");
  const fetchEntry = value.fetchEntry;
  if (fetchEntry !== void 0 && (value.backend !== void 0 || typeof fetchEntry !== "string" || fetchEntry.length > 240 || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.mjs$/.test(fetchEntry))) throw Error("Invalid Fetch entry");
  if (!record(coreApi) || !keys(coreApi, [
    "min",
    "max"
  ]) || typeof coreApi.min !== "number" || typeof coreApi.max !== "number" || !Number.isSafeInteger(coreApi.min) || !Number.isSafeInteger(coreApi.max) || coreApi.min < 1 || coreApi.max < coreApi.min) throw new Error("Invalid core API range");
  const capabilities = parseAppCapabilities(value.capabilities);
  const window = parseAppWindowOptions(value.window, false);
  let rateRequests;
  if (value.rateRequests !== void 0) {
    const requested = value.rateRequests;
    if (!record(requested) || !Object.keys(requested).length || !Object.keys(requested).every(isAppRateScope)) {
      throw new Error("Invalid rate limit requests");
    }
    rateRequests = {};
    for (const scope of appRateScopes) {
      if (!Object.hasOwn(requested, scope)) continue;
      if (scope === "notifications" && !capabilities.includes("notifications") || (scope === "focused" || scope === "unfocused") && !capabilities.includes("alerts")) {
        throw new Error("Rate limit request needs its capability");
      }
      rateRequests[scope] = parseAppRate(requested[scope]);
    }
  }
  if (value.shutdownTimeoutSeconds !== void 0 && !validShutdownSeconds(value.shutdownTimeoutSeconds)) {
    throw new Error("shutdownTimeoutSeconds must be an integer from 5 through 120");
  }
  const desktop = value.desktopPermissions;
  const scopes = value.nativeNetworkScopes;
  if (scopes !== void 0 && (!Array.isArray(desktop) || !desktop.includes("native-runtime") || !Array.isArray(scopes) || scopes.length < 1 || scopes.length > 2 || new Set(scopes).size !== scopes.length || scopes.some((scope) => scope !== "internet" && scope !== "local-network")))
    throw new Error("Invalid native network scopes");
  if (desktop !== void 0 && (!Array.isArray(desktop) || !desktop.length || desktop.length > desktopPermissions.length || desktop.some((permission) => !isDesktopPermission(permission)) || desktop.includes("native-network-unfocused") && !desktop.includes("native-runtime") || desktop.includes("clipboard-write-children") && !desktop.includes("clipboard-write") || desktop.includes("process-details") && !desktop.includes("processes") || new Set(desktop).size !== desktop.length)) throw new Error("Invalid desktop permissions");
  function registrationNames(input, resolve, field) {
    if (input === void 0) return void 0;
    if (!Array.isArray(input) || !input.length || input.length > 4 || new Set(input).size !== input.length || input.some((value2) => resolve(value2) === void 0)) throw new Error("Invalid " + field);
    return input;
  }
  const protocolSchemes = registrationNames(value.protocolSchemes, appProtocolScheme, "URI schemes");
  const fileExtensions = registrationNames(value.fileExtensions, appFileExtension, "file extensions");
  let fileTypeIcons;
  if (value.fileTypeIcons !== void 0) {
    if (!record(value.fileTypeIcons) || !Object.keys(value.fileTypeIcons).length || !fileExtensions || !keys(value.fileTypeIcons, fileExtensions) || Object.values(value.fileTypeIcons).some((icon) => typeof icon !== "string" || !validPackagePath(icon) || isBackendPath(icon) || !icon.endsWith(".png"))) throw new Error("Invalid file type icons");
    fileTypeIcons = value.fileTypeIcons;
  }
  const sqliteLimits = value.sqliteLimits === void 0 ? void 0 : parseAppSqliteLimits(value.sqliteLimits);
  const storageBytes = value.storageBytes;
  if (storageBytes !== void 0 && !validStorageIncrease(storageBytes)) throw new Error("Invalid private storage quota");
  if (value.filesystemWrite !== void 0 && (value.filesystemWrite !== true || value.filesystemRead !== true)) throw new Error("Filesystem write requires filesystem read");
  if (value.filesystemRead !== void 0 && value.filesystemRead !== true) throw new Error("Invalid filesystem read declaration");
  const databaseRequests = value.databaseRequests;
  let databases;
  if (databaseRequests !== void 0) {
    if (!Array.isArray(databaseRequests) || !databaseRequests.length || databaseRequests.length > 8) {
      throw new Error("Invalid database profile requests");
    }
    databases = Array.from(databaseRequests, parseAppDatabaseRequest);
    if (!capabilities.includes("internet") && databases.some((request) => !request.local)) {
      throw new Error("Public database profiles require internet capability");
    }
    if (new Set(databases.map(({ name: name2 }) => name2)).size !== databases.length) {
      throw new Error("Duplicate database profile requests");
    }
  }
  const addresses = value.httpServerAddresses;
  if (addresses !== void 0 && (!Array.isArray(addresses) || addresses.length < 1 || addresses.length > 16 || new Set(addresses).size !== addresses.length || addresses.some((address) => !canonicalHttpAddress(address)))) {
    throw new Error("Invalid HTTP server addresses");
  }
  const origins = value.localNetworkOrigins;
  if (origins !== void 0 && (!Array.isArray(origins) || origins.length < 1 || origins.length > 16 || new Set(origins).size !== origins.length || origins.some((origin) => origin !== ALL_LOCAL_ORIGINS && (typeof origin !== "string" || localNetworkOrigin(origin) !== origin)))) {
    throw new Error("Invalid local network origins");
  }
  const internetHosts = value.internetHosts;
  if (internetHosts !== void 0 && (!Array.isArray(internetHosts) || internetHosts.length < 1 || internetHosts.length > 32 || new Set(internetHosts).size !== internetHosts.length || internetHosts.some((host) => typeof host !== "string" || internetHostPattern(host) !== host))) {
    throw new Error("Invalid internet host patterns");
  }
  let service;
  if (background !== void 0) {
    if (!record(background) || !keys(background, ["entry", "intervalMinutes"]) || typeof background.entry !== "string" || background.entry.length > 240 || isBackendPath(background.entry) || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.m?js$/.test(background.entry)) throw new Error("Invalid background service");
    const { entry: entry2, intervalMinutes } = background;
    if (intervalMinutes !== void 0 && (typeof intervalMinutes !== "number" || !Number.isInteger(intervalMinutes) || intervalMinutes < 5 || intervalMinutes > 1440)) throw new Error("Invalid background service interval");
    service = intervalMinutes === void 0 ? { entry: entry2 } : { entry: entry2, intervalMinutes };
  }
  if (Boolean(service) !== capabilities.includes("background")) throw new Error("Background service and capability must be declared together");
  const timers = value.timers;
  if (timers !== void 0 && (!record(timers) || !keys(timers, ["entry"]) || typeof timers.entry !== "string" || timers.entry.length > 240 || isBackendPath(timers.entry) || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.m?js$/.test(timers.entry))) throw new Error("Invalid timer module");
  if (timers !== void 0 !== capabilities.includes("timers")) throw new Error("Timer module and capability must be declared together");
  if (timers && service?.intervalMinutes !== void 0) throw new Error("Use one timer module");
  let node;
  if (value.backend !== void 0) {
    const backend = value.backend;
    if (!record(backend) || !keys(backend, ["entry", "rendererOnly", "server"]) || typeof backend.entry !== "string" || backend.entry.length > 240 || !/^backend\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.[cm]js$/.test(backend.entry) || backend.rendererOnly !== void 0 && backend.rendererOnly !== true || backend.server !== void 0 && backend.server !== "node-http") {
      throw new Error("Invalid Node backend declaration");
    }
    node = {
      entry: backend.entry,
      ...backend.rendererOnly ? { rendererOnly: true } : {},
      ...backend.server ? { server: backend.server } : {}
    };
  }
  if (requiredCapabilities !== void 0 && (!Array.isArray(requiredCapabilities) || requiredCapabilities.length)) {
    throw new Error("This core API has no mandatory capabilities");
  }
  return {
    schemaVersion: 1,
    id,
    name,
    version,
    entry,
    ...fetchEntry ? { fetchEntry } : {},
    coreApi: {
      min: coreApi.min,
      max: coreApi.max
    },
    capabilities,
    ...defaultLocale ? { defaultLocale } : {},
    ...value.shutdownTimeoutSeconds !== void 0 ? { shutdownTimeoutSeconds: value.shutdownTimeoutSeconds } : {},
    ...desktop ? { desktopPermissions: desktop } : {},
    ...scopes ? { nativeNetworkScopes: scopes } : {},
    ...protocolSchemes ? { protocolSchemes } : {},
    ...fileExtensions ? { fileExtensions } : {},
    ...fileTypeIcons ? { fileTypeIcons } : {},
    ...addresses ? { httpServerAddresses: addresses } : {},
    ...origins ? { localNetworkOrigins: origins } : {},
    ...internetHosts ? { internetHosts } : {},
    ...storageBytes ? { storageBytes } : {},
    ...sqliteLimits ? { sqliteLimits } : {},
    ...value.filesystemRead ? { filesystemRead: true } : {},
    ...value.filesystemWrite ? { filesystemWrite: true } : {},
    ...databases ? { databaseRequests: databases } : {},
    ...rateRequests ? { rateRequests } : {},
    ...sstpProfileId ? { sstpProfileId } : {},
    ...value.tunnel === true ? { tunnel: true } : {},
    ...node ? { backend: node } : {},
    ...service ? { background: service } : {},
    ...timers ? { timers: { entry: timers.entry } } : {},
    ...window ? { window } : {}
  };
}
var dialogTags = new Set("blockquote br code div em h2 h3 li ol p pre span strong ul".split(" "));

// scripts/author-json.ts
function decodeAuthorJson(contents) {
  return JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(contents));
}
function prettyAuthorJson(value) {
  return Buffer.from(JSON.stringify(value, null, 2) + "\n");
}
function sortedKeys(values) {
  return Object.fromEntries(Object.keys(values).sort().map((key) => [key, values[key]]));
}
function orderedManifest(manifest) {
  return {
    ...manifest,
    ...manifest.fileTypeIcons ? { fileTypeIcons: sortedKeys(manifest.fileTypeIcons) } : {},
    ...manifest.sqliteLimits?.databases ? {
      sqliteLimits: { ...manifest.sqliteLimits, databases: sortedKeys(manifest.sqliteLimits.databases) }
    } : {}
  };
}
function formatManifest(contents) {
  const value = decodeAuthorJson(contents);
  const manifest = orderedManifest(parseManifest(value));
  if (value && typeof value === "object" && "requiredCapabilities" in value) {
    const { capabilities, ...fields } = manifest;
    const { schemaVersion, id, name, version, entry, coreApi, ...optional } = fields;
    return prettyAuthorJson({ schemaVersion, id, name, version, entry, coreApi, capabilities, requiredCapabilities: [], ...optional });
  }
  return prettyAuthorJson(manifest);
}

// electron/appPackage.ts
import {
  createHash as createHash2,
  createPublicKey,
  sign,
  verify
} from "node:crypto";
import { constants } from "node:fs";
import { lstat, open, realpath } from "node:fs/promises";
import { extname, join, relative } from "node:path";
import {
  gunzip,
  gzipSync
} from "node:zlib";
import { promisify } from "node:util";

// electron/appTunnelDeclaration.ts
import { createHash } from "node:crypto";
import { isIP } from "node:net";
var tunnelDeclarationPath = "native-tunnel/request.tunnel";
var tunnelWorkerPath = "native-tunnel/worker.exe";
var digestPattern = /^[a-f0-9]{64}$/;
var scopeLimits = {
  "address": 16,
  "route": 128,
  "dns": 8,
  "peer": 16,
  "default4": 1,
  "default6": 1,
  "system-dns": 1,
  "udp-endpoint": 1,
  "tcp-endpoint": 1,
  "runtime-endpoint": 1,
  "packets": 1
};
var maxScopeEntries = Object.values(scopeLimits).reduce((total, limit) => total + limit, 0);
var scopeFlags = /* @__PURE__ */ new Set([
  "default4",
  "default6",
  "system-dns",
  "runtime-endpoint",
  "packets"
]);
function validEndpointAddress(ip) {
  const family = isIP(ip);
  if (family === 4) return ip !== "0.0.0.0" && Number(ip.split(".")[0]) < 224;
  if (family !== 6) return false;
  const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  return canonical !== "::" && !/^(?:ff|fe[89ab]|::ffff:[0-9a-f]+:[0-9a-f]+$)/.test(canonical);
}
function grantAddress(kind, ip) {
  if (isIP(ip) === 4) {
    const [first, second] = ip.split(".").map(Number);
    if (kind !== "peer" && (first === 0 || first === 127 || first >= 224 || kind === "address" && first === 169 && second === 254)) throw new Error("Invalid tunnel scope address");
    return ip;
  }
  const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
  if (canonical.startsWith("::ffff:") || kind !== "peer" && /^(?:ff|fe[89ab]|::(?:[0-9a-f]{1,4}(?::[0-9a-f]{1,4})?)?$)/.test(canonical)) {
    throw new Error("Invalid tunnel scope address");
  }
  return canonical;
}
function scopeKind(scope) {
  if (scopeFlags.has(scope)) return scope;
  const endpoint = /^(udp|tcp)-endpoint=([0-9a-fA-F:.]+)@([1-9][0-9]{0,4})$/.exec(scope);
  if (endpoint && validEndpointAddress(endpoint[2]) && +endpoint[3] <= 65535) return endpoint[1] === "tcp" ? "tcp-endpoint" : "udp-endpoint";
  const match = /^(address|route|dns|peer)=([0-9a-fA-F:.]+)(?:\/([0-9]{1,3}))?$/.exec(scope);
  if (match) {
    const [
      ,
      kind,
      ip,
      prefix
    ] = match;
    const family = isIP(ip);
    if (family && (kind === "route" ? prefix !== void 0 && +prefix <= (family === 4 ? 32 : 128) : prefix === void 0)) {
      return kind;
    }
  }
  throw new Error("Invalid tunnel scope");
}
function routePrefix(scope) {
  const [
    ip,
    lengthText
  ] = scope.slice("route=".length).split("/");
  const family = isIP(ip);
  const length = Number(lengthText);
  const bits = family === 4 ? 32 : 128;
  let address = 0n;
  if (family === 4) {
    for (const byte of ip.split(".")) address = address << 8n | BigInt(byte);
  } else {
    const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
    if (canonical.startsWith("::ffff:")) throw new Error("Invalid tunnel route prefix");
    const [
      left,
      right
    ] = canonical.split("::");
    const start = left ? left.split(":") : [];
    const end = right ? right.split(":") : [];
    const words = [
      ...start,
      ...Array(8 - start.length - end.length).fill("0"),
      ...end
    ];
    for (const word of words) address = address << 16n | BigInt(`0x${word}`);
  }
  const size = 1n << BigInt(bits - length);
  if (address % size) throw new Error("Invalid tunnel route prefix");
  return {
    family,
    network: address,
    length
  };
}
function reachesDefault(routes, family) {
  const bits = family === 4 ? 32 : 128;
  let end = 0n;
  const prefixes = routes.filter((route) => route.family === family).sort((left, right) => {
    if (left.network === right.network) return 0;
    return left.network < right.network ? -1 : 1;
  });
  for (const {
    network,
    length
  } of prefixes) {
    if (network > end) return false;
    const next = network + (1n << BigInt(bits - length));
    if (next > end) end = next;
  }
  return end === 1n << BigInt(bits);
}
function checkedTunnelScopes(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > maxScopeEntries) throw new Error("Invalid tunnel scope list");
  const counts = /* @__PURE__ */ new Map();
  const declarations = /* @__PURE__ */ new Set();
  const hosts = {
    address: /* @__PURE__ */ new Set(),
    dns: /* @__PURE__ */ new Set(),
    peer: /* @__PURE__ */ new Set()
  };
  const prefixes = [];
  for (const scope of input) {
    if (typeof scope !== "string" || scope.length > 64 || scope.trim() !== scope || declarations.has(scope)) throw new Error("Invalid tunnel scope");
    const kind = scopeKind(scope);
    if (kind === "route") {
      const prefix = routePrefix(scope);
      if (prefixes.some(({
        family,
        network,
        length
      }) => family === prefix.family && network === prefix.network && length === prefix.length)) {
        throw new Error("Duplicate tunnel route prefix");
      }
      prefixes.push(prefix);
    } else if (kind === "address" || kind === "dns" || kind === "peer") {
      const canonical = grantAddress(kind, scope.slice(kind.length + 1));
      const values = hosts[kind];
      if (values.has(canonical)) throw new Error("Duplicate tunnel scope address");
      values.add(canonical);
    }
    const count = (counts.get(kind) ?? 0) + 1;
    if (count > scopeLimits[kind]) throw new Error("Too many tunnel scopes of one kind");
    counts.set(kind, count);
    declarations.add(scope);
  }
  const routes = counts.has("route");
  const dns = counts.has("dns");
  const peers = counts.has("peer");
  const defaults = counts.has("default4") || counts.has("default6");
  if ([...hosts.address].some((address) => hosts.peer.has(address))) {
    throw new Error("A tunnel address cannot be its own peer");
  }
  const ipv6Resolvers = [...hosts.dns].filter((address) => isIP(address) === 6);
  if (ipv6Resolvers.length === 3 && ipv6Resolvers.every((address, index) => address === `fec0:0:0:ffff::${index + 1}`)) {
    throw new Error("Invalid legacy tunnel DNS servers");
  }
  const runtime = counts.has("runtime-endpoint");
  const fixed = counts.has("udp-endpoint") || counts.has("tcp-endpoint");
  if (runtime && fixed || counts.has("tcp-endpoint") && counts.has("udp-endpoint")) throw new Error("Multiple tunnel transports");
  if (!counts.has("address") && !routes && !dns || peers && !routes || defaults && !peers && !runtime || runtime && (!counts.has("packets") || peers) || counts.has("packets") && !(counts.has("address") && routes && (runtime || fixed)) || dns !== counts.has("system-dns")) throw new Error("Incomplete tunnel scope");
  if (!counts.has("default4") && reachesDefault(prefixes, 4) || !counts.has("default6") && reachesDefault(prefixes, 6)) {
    throw new Error("Default tunnel routes require explicit consent for each address family");
  }
  return [...declarations];
}
function readTunnelWorker(request, worker) {
  if (!request || request.length > 16 * 1024 || !worker?.length) throw new Error("Missing tunnel declaration or worker");
  const declaration = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(request));
  if (!declaration || typeof declaration !== "object" || Object.keys(declaration).length !== 3 || !("version" in declaration) || declaration.version !== 1 || !("workerDigest" in declaration) || typeof declaration.workerDigest !== "string" || !digestPattern.test(declaration.workerDigest) || !("scopes" in declaration)) {
    throw new Error("Invalid signed tunnel declaration");
  }
  const workerDigest = createHash("sha256").update(worker).digest("hex");
  if (workerDigest !== declaration.workerDigest) throw new Error("Signed tunnel worker differs from approval");
  return {
    worker,
    workerDigest,
    scopes: checkedTunnelScopes(declaration.scopes)
  };
}

// electron/appPackage.ts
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
var isTunnelArtifact = (name) => name === tunnelDeclarationPath || name === tunnelWorkerPath;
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
  ".wav": "audio/wav",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff2": "font/woff2",
  ".woff": "font/woff"
};
function appContentType(name) {
  if (isBackendPath(name)) return void 0;
  return contentTypes[extname(name).toLowerCase()];
}
var backendExtensions = /* @__PURE__ */ new Set([".js", ".cjs", ".mjs", ".json", ".node", ".wasm", ".txt"]);
function allowedPackageFile(name, manifest) {
  if (isTunnelArtifact(name)) return manifest.tunnel === true;
  if (!isBackendPath(name)) return Boolean(appContentType(name));
  const extension = extname(name).toLowerCase();
  return Boolean(manifest.backend && name.startsWith("backend/") && (backendExtensions.has(extension) || manifest.backend.server && contentTypes[extension]));
}
var MAX_APP_ICON_BYTES = 512 * 1024;
function validAppIconPng(bytes) {
  return bytes.length >= 33 && bytes.length <= MAX_APP_ICON_BYTES && bytes.readBigUInt64BE(0) === 0x89504e470d0a1a0an && bytes.readUInt32BE(8) === 13 && bytes.toString("ascii", 12, 16) === "IHDR" && bytes.readUInt32BE(16) > 0 && bytes.readUInt32BE(16) <= 1024 && bytes.readUInt32BE(20) > 0 && bytes.readUInt32BE(20) <= 1024;
}
async function readAppPackageBytes(filename, physical = false) {
  if (extname(filename).toLowerCase() !== `.${APP_PACKAGE_EXTENSION}`) throw new AppPackageValidationError("package.failure.extension", `\u0412\u044B\u0431\u0435\u0440\u0438\u0442\u0435 \u043F\u0430\u043A\u0435\u0442 .${APP_PACKAGE_EXTENSION}.`);
  const before = physical ? await lstat(filename, { bigint: true }) : void 0;
  if (before && (!before.isFile() || before.nlink !== 1n || relative(filename, await realpath(filename)))) {
    throw new AppPackageValidationError("package.failure.changed", "\u0418\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F \u0444\u0430\u0439\u043B \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u043E\u0433\u043E \u043F\u0430\u043A\u0435\u0442\u0430.");
  }
  const flags = physical ? constants.O_RDONLY | constants.O_NONBLOCK | (constants.O_NOFOLLOW ?? 0) : "r";
  const handle = await open(filename, flags);
  let bytes;
  try {
    const info = await handle.stat({ bigint: true });
    if (before && (info.dev !== before.dev || info.ino !== before.ino || info.nlink !== 1n)) {
      throw new AppPackageValidationError("package.failure.changed", "\u0418\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F \u0444\u0430\u0439\u043B \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u043D\u043E\u0433\u043E \u043F\u0430\u043A\u0435\u0442\u0430.");
    }
    if (!info.isFile() || info.size <= headerSize || info.size > MAX_APP_PACKAGE_BYTES) {
      throw new AppPackageValidationError("package.failure.size", "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u043F\u0430\u043A\u0435\u0442\u0430.");
    }
    bytes = Buffer.alloc(Number(info.size));
    const { bytesRead } = await handle.read(bytes, 0, bytes.length, 0);
    if (bytesRead !== bytes.length || (await handle.stat()).size !== bytes.length) throw new AppPackageValidationError("package.failure.changed", "\u041F\u0430\u043A\u0435\u0442 \u0438\u0437\u043C\u0435\u043D\u0438\u043B\u0441\u044F \u043F\u0440\u0438 \u0447\u0442\u0435\u043D\u0438\u0438.");
  } finally {
    await handle.close();
  }
  return bytes;
}
async function readAppPackage(filename) {
  return decodeAppPackage(await readAppPackageBytes(filename));
}
var AppPackageDigestError = class extends Error {
};
var AppPackageValidationError = class extends Error {
  constructor(key, message, cause) {
    super(message, { cause });
    this.key = key;
  }
  key;
};
async function decodeAppPackage(bytes, expectedDigest) {
  return (await decodePackageContents(bytes, expectedDigest, false)).package;
}
async function decodePackageContents(bytes, expectedDigest, allowPrototype) {
  if (bytes.length > MAX_APP_PACKAGE_BYTES) throw new AppPackageValidationError("package.failure.size", "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u043F\u0430\u043A\u0435\u0442\u0430.");
  const digest = createHash2("sha256").update(bytes).digest("hex");
  if (expectedDigest !== void 0 && expectedDigest !== digest) throw new AppPackageDigestError();
  if (bytes.length <= headerSize) throw new AppPackageValidationError("package.failure.size", "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u043F\u0430\u043A\u0435\u0442\u0430.");
  if (!bytes.subarray(0, magic.length).equals(magic)) throw new AppPackageValidationError("package.failure.format", "\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 \u043F\u0430\u043A\u0435\u0442\u0430.");
  const encodedKey = bytes.subarray(magic.length, magic.length + keySize);
  const signature = bytes.subarray(magic.length + keySize, headerSize);
  const payload = bytes.subarray(headerSize);
  const key = createPublicKey({
    key: encodedKey,
    format: "der",
    type: "spki"
  });
  if (key.asymmetricKeyType !== "ed25519" || !verify(null, payload, key, signature)) {
    throw new AppPackageValidationError("package.failure.signature", "\u041F\u043E\u0434\u043F\u0438\u0441\u044C \u043F\u0430\u043A\u0435\u0442\u0430 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u0430.");
  }
  const parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(
    await expand(payload, { maxOutputLength: expandedLimit })
  ));
  if (!parsed || typeof parsed !== "object" || !("manifest" in parsed) || !("files" in parsed) || Object.keys(parsed).length !== 2 || !Array.isArray(parsed.files) || parsed.files.length > 2048) {
    throw new AppPackageValidationError("package.failure.content", "\u041D\u0435\u0432\u0435\u0440\u043D\u043E\u0435 \u0441\u043E\u0434\u0435\u0440\u0436\u0438\u043C\u043E\u0435 \u043F\u0430\u043A\u0435\u0442\u0430.");
  }
  let manifest;
  try {
    manifest = parseManifest(parsed.manifest);
  } catch (error) {
    if (error instanceof UnsupportedAppManifestError) throw error;
    throw new AppPackageValidationError("package.failure.invalidManifest", error instanceof Error ? error.message : "\u041C\u0430\u043D\u0438\u0444\u0435\u0441\u0442 \u043F\u0430\u043A\u0435\u0442\u0430 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u0435\u043D.", error);
  }
  if (manifest.coreApi.min > CORE_API_VERSION || manifest.coreApi.max < CORE_API_VERSION) {
    throw new AppPackageValidationError("package.failure.compatibility", "\u0412\u0435\u0440\u0441\u0438\u044F \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u043D\u0435\u0441\u043E\u0432\u043C\u0435\u0441\u0442\u0438\u043C\u0430 \u0441 \u044D\u0442\u0438\u043C Snap Core.");
  }
  const files = /* @__PURE__ */ new Map();
  const tunnelFiles = /* @__PURE__ */ new Map();
  const names = /* @__PURE__ */ new Set();
  const folders = /* @__PURE__ */ new Set();
  for (const file of parsed.files) {
    if (!Array.isArray(file) || file.length !== 2 || typeof file[0] !== "string" || typeof file[1] !== "string") {
      throw new AppPackageValidationError("package.failure.entry", "\u041D\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u0444\u0430\u0439\u043B\u0430.");
    }
    const [
      name,
      data
    ] = file;
    const lower = name.toLowerCase();
    const allowed = allowPrototype && isTunnelArtifact(name) || allowedPackageFile(name, manifest);
    if (!validPackagePath(name) || !allowed || names.has(lower) || folders.has(lower)) {
      throw new AppPackageValidationError("package.failure.path", "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u043F\u0443\u0442\u044C \u0444\u0430\u0439\u043B\u0430 \u0438\u043B\u0438 \u0441\u043E\u0432\u043F\u0430\u0434\u0435\u043D\u0438\u0435 \u0438\u043C\u0451\u043D \u0432 \u043F\u0430\u043A\u0435\u0442\u0435.");
    }
    for (let slash = lower.indexOf("/"); slash !== -1; slash = lower.indexOf("/", slash + 1)) {
      const folder = lower.slice(0, slash);
      if (names.has(folder)) throw new AppPackageValidationError("package.failure.pathCollision", "\u0424\u0430\u0439\u043B \u0438 \u043F\u0430\u043F\u043A\u0430 \u0438\u043C\u0435\u044E\u0442 \u043E\u0434\u0438\u043D\u0430\u043A\u043E\u0432\u044B\u0439 \u043F\u0443\u0442\u044C.");
      folders.add(folder);
    }
    const buffer = Buffer.from(data, "base64");
    if (buffer.toString("base64") !== data || buffer.length > MAX_APP_FILE_BYTES) throw new AppPackageValidationError("package.failure.fileData", "\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0444\u0430\u0439\u043B\u0430.");
    names.add(lower);
    const destination = isTunnelArtifact(name) ? tunnelFiles : files;
    destination.set(name, buffer);
  }
  let tunnel;
  if (tunnelFiles.size) {
    try {
      tunnel = readTunnelWorker(tunnelFiles.get(tunnelDeclarationPath), tunnelFiles.get(tunnelWorkerPath));
    } catch (error) {
      if (allowPrototype) throw error;
      throw new AppPackageValidationError("package.failure.fileData", "\u041D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u0434\u0430\u043D\u043D\u044B\u0435 \u0440\u0430\u0431\u043E\u0442\u043D\u0438\u043A\u0430 \u0442\u0443\u043D\u043D\u0435\u043B\u044F.", error);
    }
  }
  try {
    validateAppDictionaries(manifest.defaultLocale, files);
  } catch (error) {
    throw new AppPackageValidationError("package.failure.dictionaries", error instanceof Error ? error.message : "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0434\u0435\u0439\u0441\u0442\u0432\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0435 \u043F\u0435\u0440\u0435\u0432\u043E\u0434\u044B.", error);
  }
  if ((!manifest.backend?.server || manifest.backend.rendererOnly) && !files.has(manifest.entry)) throw new AppPackageValidationError("package.failure.missingEntry", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u0442\u043E\u0447\u043A\u0438 \u0432\u0445\u043E\u0434\u0430.");
  if (manifest.fetchEntry && !files.has(manifest.fetchEntry)) throw new AppPackageValidationError("package.failure.missingEntry", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u0442\u043E\u0447\u043A\u0438 \u0432\u0445\u043E\u0434\u0430.");
  if (manifest.background && !files.has(manifest.background.entry)) throw new AppPackageValidationError("package.failure.background", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u043C\u043E\u0434\u0443\u043B\u044F \u0444\u043E\u043D\u043E\u0432\u043E\u0439 \u0441\u043B\u0443\u0436\u0431\u044B.");
  if (manifest.timers && !files.has(manifest.timers.entry)) throw new AppPackageValidationError("package.failure.timers", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u043C\u043E\u0434\u0443\u043B\u044F \u0442\u0430\u0439\u043C\u0435\u0440\u043E\u0432.");
  if (manifest.backend && !files.has(manifest.backend.entry)) throw new AppPackageValidationError("package.failure.backend", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u0442\u043E\u0447\u043A\u0438 \u0432\u0445\u043E\u0434\u0430 \u0431\u044D\u043A\u0435\u043D\u0434\u0430.");
  for (const filename of new Set(Object.values(manifest.fileTypeIcons ?? {}))) {
    const icon = files.get(filename);
    if (!icon || !validAppIconPng(icon)) throw new AppPackageValidationError("package.failure.icon", "\u0412 \u043F\u0430\u043A\u0435\u0442\u0435 \u043D\u0435\u0442 \u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0439 PNG-\u0438\u043A\u043E\u043D\u043A\u0438 \u0434\u043B\u044F \u0442\u0438\u043F\u0430 \u0444\u0430\u0439\u043B\u0430.");
  }
  return {
    tunnel,
    package: {
      manifest,
      files,
      digest,
      publisher: createHash2("sha256").update(encodedKey).digest("hex"),
      ...manifest.tunnel ? { signedArchive: bytes } : {}
    }
  };
}
function encodeAppPackage(input, key) {
  if (key.type !== "private" || key.asymmetricKeyType !== "ed25519") throw new Error("Expected an Ed25519 private key");
  const data = Buffer.from(JSON.stringify(input));
  if (data.length > expandedLimit) throw new Error("Package expands beyond 64 MiB");
  const payload = gzipSync(data);
  if (payload.length + headerSize > MAX_APP_PACKAGE_BYTES) throw new Error("Package exceeds 32 MiB");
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
  output,
  ...extra
] = process.argv.slice(2);
async function main() {
  if (command === "doctor" && root && (!keyName || keyName === "--json") && !output && !extra.length) {
    const directory2 = await fs.realpath(root);
    const input2 = await collectApp(directory2, true);
    const { privateKey } = generateKeyPairSync("ed25519");
    const { manifest } = await decodeAppPackage(encodeAppPackage(input2, privateKey));
    const warnings = [];
    if (manifest.id === "snap-starter") warnings.push("Choose your own app ID before distributing this app.");
    const runtime = manifest.fetchEntry ? "fetch" : manifest.backend ? "node" : "web";
    const result = { ok: true, directory: directory2, id: manifest.id, runtime, files: input2.files.length, warnings };
    if (keyName === "--json") console.log(JSON.stringify(result));
    else {
      console.log(`OK: ${manifest.id} (${runtime}, ${input2.files.length} files). Ready to sign.`);
      for (const warning of warnings) console.warn(warning);
    }
    return;
  }
  if (command === "format" && root && (!keyName || keyName === "--check") && !output && !extra.length) {
    const original = await fs.readFile(root);
    const formatted = formatManifest(original);
    if (original.equals(formatted)) return;
    if (keyName === "--check") throw new Error("Manifest is not formatted.");
    await fs.writeFile(root, formatted);
    return;
  }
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
    throw new Error("Usage: pack-app doctor <app-directory> [--json] | keygen <private.pem> | build <app-directory> <private.pem> <app.snapp> | inspect <app.snapp> | format <snapp.json> [--check]");
  }
  const directory = await fs.realpath(root);
  const keyFile = await fs.realpath(keyName);
  const keyRelative = path.relative(directory, keyFile);
  if (!keyRelative.startsWith(`..${path.sep}`) && !path.isAbsolute(keyRelative)) throw new Error("Keep the signing key outside the app directory");
  const input = await collectApp(directory);
  const key = createPrivateKey(await fs.readFile(keyFile));
  await fs.writeFile(output, encodeAppPackage(input, key), { flag: "wx" });
  try {
    await readAppPackage(output);
  } catch (error) {
    await fs.unlink(output);
    throw error;
  }
}
async function collectApp(directory, diagnose = false) {
  const manifests = (await fs.readdir(directory)).filter((name) => name === "snapp.json" || name === "snap.json");
  if (manifests.length > 1) throw new Error("Keep only snapp.json in the app directory");
  const [manifestName] = manifests;
  if (!manifestName) throw new Error("Expected a snapp.json manifest");
  const manifestFile = path.join(directory, manifestName);
  if (!(await fs.lstat(manifestFile)).isFile()) throw new Error("Expected a regular manifest file");
  const rawManifest = await fs.readFile(manifestFile, "utf8");
  let manifest;
  try {
    manifest = parseManifest(JSON.parse(rawManifest));
  } catch (error) {
    if (!diagnose) throw error;
    const detail = error instanceof UnsupportedAppManifestError ? "Unsupported manifest schema. Check field names and update snapp." : error instanceof Error ? error.message : "Invalid manifest.";
    throw new AuthorCheckError("manifest", manifestName, detail);
  }
  const files = [];
  let bytes = 0;
  async function collect(parent) {
    for (const entry of (await fs.readdir(path.join(directory, parent), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      const name = parent ? `${parent}/${entry.name}` : entry.name;
      if (name === manifestName) continue;
      if (!validPackagePath(name)) throw new Error(`Invalid package path: ${name}`);
      if (entry.isDirectory()) await collect(name);
      else {
        if (!entry.isFile() || !allowedPackageFile(name, manifest) || files.length >= 2048) {
          if (diagnose) throw new AuthorCheckError("package-file", name, `Unsupported file: ${name}`);
          throw new Error(`Unsupported file: ${name}`);
        }
        const file = path.join(directory, name);
        const { size } = await fs.stat(file);
        bytes += size;
        if (size > MAX_APP_FILE_BYTES || bytes > MAX_PACKAGE_JSON_BYTES * 0.75) throw new Error("Package limit exceeded");
        files.push([
          name,
          (await fs.readFile(file)).toString("base64")
        ]);
      }
    }
  }
  await collect("");
  if (diagnose) {
    const html = manifest.backend?.server && !manifest.backend.rendererOnly ? void 0 : manifest.entry;
    const entries = [html, manifest.fetchEntry, manifest.backend?.entry, manifest.background?.entry, manifest.timers?.entry];
    for (const entry of entries) {
      if (entry && !files.some(([name]) => name === entry)) {
        throw new AuthorCheckError("missing-entry", entry, `Missing entry file: ${entry}`);
      }
    }
  }
  return { manifest, files };
}
var AuthorCheckError = class extends Error {
  constructor(code, file, message) {
    super(message);
    this.code = code;
    this.file = file;
  }
  code;
  file;
};
await main().catch((error) => {
  let message = error instanceof Error ? error.message : "Package creation failed";
  if (command === "doctor") {
    const code = error instanceof AuthorCheckError ? error.code : error instanceof AppPackageValidationError ? error.key : "invalid-input";
    if (error instanceof AppPackageValidationError && /[А-Яа-я]/.test(message)) {
      message = error.key.replace("package.failure.", "Invalid package: ");
    }
    const hint = code === "manifest" || message.includes("manifest") ? "Check snapp.json in the output directory and run snapp app format <manifest> --check." : "Rebuild the output directory. Check entry paths, bundled assets and the declared API range.";
    const file = error instanceof AuthorCheckError ? error.file : void 0;
    const report = { ok: false, directory: path.resolve(root || "."), code, file, message, hint };
    if (keyName === "--json") console.log(JSON.stringify(report));
    else console.error(`${report.directory}: ${message}
${hint}`);
  } else console.error(message);
  process.exitCode = 1;
});
