// scripts/catalog-admin.ts
import { execFileSync } from "node:child_process";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign,
  verify
} from "node:crypto";
import {
  readFileSync,
  writeFileSync
} from "node:fs";
import { gzipSync as gzipSync2 } from "node:zlib";
import { isDeepStrictEqual } from "node:util";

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
var reservedExtensions = new Set("bat cab cmd com cpl dll exe hta inf ins isp js jse lnk msc msi msp ocx pif ps1 psm1 reg scr sct snap snapp sys url vb vbe vbs wsc wsf wsh".split(" "));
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
var MAX_FILE_EXPORT_BYTES = 64 * 1024;
var MAX_CLIPBOARD_TEXT_BYTES = 64 * 1024;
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
  return typeof value === "string" && value.length > 0 && value.length <= 63 && !value.includes("\0") && new TextEncoder().encode(value).length <= 63 && (engine !== "mongodb" || !/[\s.$/"<>:|?*\\]/.test(value));
}
function isDesktopPermission(value) {
  return desktopPermissions.some((permission) => permission === value);
}
function internetHostPattern(input) {
  if (typeof input !== "string" || input.length > 255)
    return;
  const text = input.trim().toLowerCase();
  const wildcard = text.startsWith("*.");
  const suffix = (wildcard ? text.slice(2) : text).replace(/\.$/, "");
  if (!suffix || /[\s\/*@?#%\\]/.test(suffix))
    return;
  const ip6 = suffix.includes(":");
  if (ip6 && (wildcard || !/^\[?[a-f0-9:.]+\]?$/.test(suffix) || suffix.startsWith("[") !== suffix.endsWith("]")))
    return;
  try {
    const host = new URL("http://" + (ip6 && !suffix.startsWith("[") ? "[" + suffix + "]" : suffix)).hostname;
    if (ip6)
      return host;
    if (/^\d+(?:\.\d+){3}$/.test(host))
      return !wildcard && suffix === host ? host : undefined;
    if (host.length > 253 || !host.includes(".") || !host.split(".").every((label) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label))) {
      return;
    }
    return wildcard ? "*." + host : host;
  } catch {
    return;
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
  const [first2, second2] = host.split(".").map(Number);
  if (first2 === 10 || first2 === 127 || first2 === 172 && second2 >= 16 && second2 <= 31 || first2 === 192 && second2 === 168) {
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
  "internet"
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
function validAppVersion(version) {
  return typeof version === "string" && version.length <= 32 && /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/.test(version);
}
var UnsupportedAppManifestError = class extends Error {
  constructor() {
    super("\u0421\u0445\u0435\u043C\u0430 \u043C\u0430\u043D\u0438\u0444\u0435\u0441\u0442\u0430 \u043F\u0430\u043A\u0435\u0442\u0430 \u043D\u0435 \u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u044D\u0442\u043E\u0439 \u0432\u0435\u0440\u0441\u0438\u0435\u0439 Snap Core.");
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
    "fileTypeIcons",
    "httpServerAddresses",
    "localNetworkOrigins",
    "internetHosts",
    "storageBytes",
    "sqliteLimits",
    "filesystemRead",
    "databaseRequests",
    "rateRequests",
    "backend",
    "background"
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
  if (!boundedText(name, 80) || !validAppVersion(version)) throw new Error("Invalid app name or version");
  if (typeof entry !== "string" || entry.length > 240 || isBackendPath(entry) || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(entry)) throw new Error("Invalid app entry");
  if (!record(coreApi) || !keys(coreApi, [
    "min",
    "max"
  ]) || typeof coreApi.min !== "number" || typeof coreApi.max !== "number" || !Number.isSafeInteger(coreApi.min) || !Number.isSafeInteger(coreApi.max) || coreApi.min < 1 || coreApi.max < coreApi.min) throw new Error("Invalid core API range");
  const capabilities = parseAppCapabilities(value.capabilities);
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
  const desktop = value.desktopPermissions;
  if (desktop !== void 0 && (!Array.isArray(desktop) || !desktop.length || desktop.length > desktopPermissions.length || desktop.some((permission) => !isDesktopPermission(permission)) || new Set(desktop).size !== desktop.length)) throw new Error("Invalid desktop permissions");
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
  if (origins !== undefined && (!Array.isArray(origins) || origins.length < 1 || origins.length > 16 || new Set(origins).size !== origins.length || origins.some((origin) => origin !== ALL_LOCAL_ORIGINS && (typeof origin !== "string" || localNetworkOrigin(origin) !== origin)))) {
    throw new Error("Invalid local network origins");
  }
  const internetHosts = value.internetHosts;
  if (internetHosts !== undefined && (!Array.isArray(internetHosts) || internetHosts.length < 1 || internetHosts.length > 32 || new Set(internetHosts).size !== internetHosts.length || internetHosts.some((host) => typeof host !== "string" || internetHostPattern(host) !== host))) {
    throw new Error("Invalid internet host patterns");
  }
  let service;
  if (background !== void 0) {
    if (!record(background) || !keys(background, ["entry", "intervalMinutes"]) || typeof background.entry !== "string" || background.entry.length > 240 || isBackendPath(background.entry) || !/^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.m?js$/.test(background.entry) || typeof background.intervalMinutes !== "number" || !Number.isInteger(background.intervalMinutes) || background.intervalMinutes < 5 || background.intervalMinutes > 1440) throw new Error("Invalid background service");
    service = { entry: background.entry, intervalMinutes: background.intervalMinutes };
  }
  if (Boolean(service) !== capabilities.includes("background")) throw new Error("Background service and capability must be declared together");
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
    coreApi: {
      min: coreApi.min,
      max: coreApi.max
    },
    capabilities,
    ...desktop ? { desktopPermissions: desktop } : {},
    ...protocolSchemes ? { protocolSchemes } : {},
    ...fileExtensions ? { fileExtensions } : {},
    ...fileTypeIcons ? { fileTypeIcons } : {},
    ...addresses ? { httpServerAddresses: addresses } : {},
    ...origins ? { localNetworkOrigins: origins } : {},
    ...internetHosts ? { internetHosts } : {},
    ...storageBytes ? { storageBytes } : {},
    ...sqliteLimits ? { sqliteLimits } : {},
    ...value.filesystemRead ? { filesystemRead: true } : {},
    ...databases ? { databaseRequests: databases } : {},
    ...rateRequests ? { rateRequests } : {},
    ...node ? { backend: node } : {},
    ...service ? { background: service } : {}
  };
}
var dialogTags = new Set("blockquote br code div em h2 h3 li ol p pre span strong ul".split(" "));

// electron/appPackage.ts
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
var MAX_APP_FILE_BYTES = 16 * 1024 * 1024;
var MAX_APP_ICON_BYTES = 512 * 1024;

// electron/catalogContract.ts
var invitationRoutePrefix = /^[a-f0-9]{32}(?:-|$)/;

// electron/catalogSchema.ts
var hash = /^[a-f0-9]{64}$/;
var repository = /^[a-z0-9][a-z0-9-]{0,38}\/(?!\.{1,2}$)[a-z0-9_.-]{1,100}$/i;
var packagePath = /^(?:[a-z0-9_-][a-z0-9._-]{0,99}\/)*[a-z0-9_-][a-z0-9._-]{0,99}\.snapp$/i;
var versionTag = /^[a-z0-9_-][a-z0-9._/-]{0,127}$/i;
var imagePath = /^(?:[a-z0-9_-][a-z0-9._-]{0,99}\/)*[a-z0-9_-][a-z0-9._-]{0,99}\.png$/i;
var detailsPath = /^(?:[a-z0-9_-][a-z0-9._-]{0,99}\/)*[a-z0-9_-][a-z0-9._-]{0,99}\.json$/i;
var fullCommit = /^[a-f0-9]{40}$/;
var maxImageBytes = 512 * 1024;
var MAX_CATALOG_SCHEMA = 8;
var CatalogVersionError = class extends Error {
  constructor() {
    super("\u0424\u043E\u0440\u043C\u0430\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u043D\u043E\u0432\u0435\u0435. \u041E\u0431\u043D\u043E\u0432\u0438\u0442\u0435 Snap Core.");
  }
};
function object(value, fields, optional = []) {
  if (value === null || typeof value !== "object" || Object.getPrototypeOf(value) !== Object.prototype || !fields.every((field) => Object.hasOwn(value, field)) || !Object.keys(value).every((field) => fields.includes(field) || optional.includes(field))) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0444\u043E\u0440\u043C\u0430\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  }
  return value;
}
function text(value, max) {
  if (typeof value !== "string" || value.length > max || !value.trim()) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0435 \u0442\u0435\u043A\u0441\u0442\u043E\u0432\u043E\u0435 \u043F\u043E\u043B\u0435 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  }
  return value;
}
function matches(value, pattern) {
  if (typeof value !== "string" || !pattern.test(value)) throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u043E\u0435 \u043F\u043E\u043B\u0435 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  return value;
}
function httpsURL(value) {
  const url = new URL(value);
  if (url.protocol !== "https:" || url.port || url.username || url.password || url.hash || !url.hostname.includes(".") || url.hostname.endsWith(".") || url.hostname.startsWith("[")) {
    throw new Error("\u0418\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u0434\u043E\u043B\u0436\u0435\u043D \u0438\u043C\u0435\u0442\u044C \u043E\u0431\u044B\u0447\u043D\u044B\u0439 HTTPS-\u0430\u0434\u0440\u0435\u0441.");
  }
  return url;
}
function parseSource(value) {
  const kind = value && typeof value === "object" && "kind" in value ? value.kind : void 0;
  if (kind === "commit") {
    const row2 = object(value, [
      "kind",
      "repository",
      "commit",
      "path"
    ]);
    return {
      kind,
      repository: matches(row2.repository, repository),
      commit: matches(row2.commit, fullCommit),
      path: matches(row2.path, packagePath)
    };
  }
  if (kind === "release") {
    const row2 = object(value, [
      "kind",
      "repository",
      "tag",
      "asset"
    ]);
    const asset = matches(row2.asset, packagePath);
    const tag = matches(row2.tag, versionTag);
    if (asset.includes("/") || tag.split("/").some((part) => !part || part === "." || part === "..")) {
      throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0430\u0434\u0440\u0435\u0441 \u0440\u0435\u043B\u0438\u0437\u0430.");
    }
    return {
      kind,
      repository: matches(row2.repository, repository),
      tag,
      asset
    };
  }
  if (kind !== "external") throw new Error("\u041D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u044B\u0439 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A \u043F\u0430\u043A\u0435\u0442\u0430.");
  const row = object(value, [
    "kind",
    "url"
  ]);
  return {
    kind,
    url: httpsURL(text(row.url, 2048)).href
  };
}
function parseFile(value, pattern, min, max) {
  const row = object(value, [
    "repository",
    "commit",
    "path",
    "digest",
    "bytes"
  ]);
  if (typeof row.bytes !== "number" || !Number.isSafeInteger(row.bytes) || row.bytes < min || row.bytes > max) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u044B\u0439 \u0440\u0430\u0437\u043C\u0435\u0440 \u0444\u0430\u0439\u043B\u0430 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  }
  return {
    repository: matches(row.repository, repository),
    commit: matches(row.commit, fullCommit),
    path: matches(row.path, pattern),
    digest: matches(row.digest, hash),
    bytes: row.bytes
  };
}
function catalogVersionAfter(version, previous) {
  const parts = version.split(".").map(BigInt);
  const old = previous.split(".").map(BigInt);
  const difference = parts.findIndex((part, i) => part !== old[i]);
  return difference !== -1 && parts[difference] > old[difference];
}
function parseCatalogEntry(value, schema = MAX_CATALOG_SCHEMA) {
  const row = object(value, [
    "id",
    "name",
    "version",
    "coreApi",
    "capabilities",
    "namespace",
    "description",
    "tags",
    "runtime",
    "publisher",
    "digest",
    "bytes",
    "source"
  ], ["image", ...schema >= 2 ? ["details"] : [], ...schema >= 5 ? ["installManifest"] : []]);
  const {
    id,
    name,
    version,
    coreApi
  } = parseManifest({
    schemaVersion: 1,
    id: row.id,
    name: row.name,
    version: row.version,
    coreApi: row.coreApi,
    capabilities: [],
    entry: "index.html"
  });
  if (invitationRoutePrefix.test(id)) throw new Error("ID \u0437\u0430\u0440\u0435\u0437\u0435\u0440\u0432\u0438\u0440\u043E\u0432\u0430\u043D \u0434\u043B\u044F \u043F\u0440\u0438\u0433\u043B\u0430\u0448\u0435\u043D\u0438\u0439.");
  if (row.runtime !== "sandbox" && (schema < 6 || row.runtime !== "hybrid") || typeof row.bytes !== "number" || !Number.isSafeInteger(row.bytes) || row.bytes <= 0 || row.bytes > MAX_APP_PACKAGE_BYTES || !Array.isArray(row.tags) || row.tags.length > 12) {
    throw new Error("\u041D\u0435\u0434\u043E\u043F\u0443\u0441\u0442\u0438\u043C\u0430\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  }
  const tags = row.tags.map((tag) => text(tag, 32));
  if (new Set(tags).size !== tags.length) throw new Error("\u041F\u043E\u0432\u0442\u043E\u0440\u044F\u044E\u0449\u0438\u0439\u0441\u044F \u0442\u0435\u0433.");
  const capabilities = parseAppCapabilities(row.capabilities);
  if (schema < 3 && capabilities.includes("internet")) throw new Error("\u0420\u0430\u0437\u0440\u0435\u0448\u0435\u043D\u0438\u0435 \u043D\u0430 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442 \u0442\u0440\u0435\u0431\u0443\u0435\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 3.");
  if (schema < 4 && capabilities.includes("background")) throw new Error("\u0424\u043E\u043D\u043E\u0432\u044B\u0435 \u0441\u043B\u0443\u0436\u0431\u044B \u0442\u0440\u0435\u0431\u0443\u044E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 4.");
  const installManifest = row.installManifest === void 0 ? void 0 : parseManifest(row.installManifest);
  if (schema < 6 && installManifest?.rateRequests) throw new Error("\u0417\u0430\u043F\u0440\u043E\u0441\u044B \u043B\u0438\u043C\u0438\u0442\u043E\u0432 \u0442\u0440\u0435\u0431\u0443\u044E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 6.");
  if (schema < 8 && installManifest?.sqliteLimits) throw new Error("\u041B\u0438\u043C\u0438\u0442\u044B SQLite \u0442\u0440\u0435\u0431\u0443\u044E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 8.");
  if (schema < 7 && installManifest?.fileTypeIcons) throw new Error("\u0418\u043A\u043E\u043D\u043A\u0438 \u0442\u0438\u043F\u043E\u0432 \u0444\u0430\u0439\u043B\u043E\u0432 \u0442\u0440\u0435\u0431\u0443\u044E\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0432\u0435\u0440\u0441\u0438\u0438 7.");
  if (installManifest && Boolean(installManifest.backend) !== (row.runtime === "hybrid")) {
    throw new Error("\u0422\u0438\u043F \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0441 \u043C\u0430\u043D\u0438\u0444\u0435\u0441\u0442\u043E\u043C \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438.");
  }
  if (installManifest && (installManifest.id !== id || installManifest.name !== name || installManifest.version !== version || installManifest.coreApi.min !== coreApi.min || installManifest.coreApi.max !== coreApi.max || installManifest.capabilities.length !== capabilities.length || installManifest.capabilities.some((capability) => !capabilities.includes(capability)))) {
    throw new Error("\u041C\u0430\u043D\u0438\u0444\u0435\u0441\u0442 \u0443\u0441\u0442\u0430\u043D\u043E\u0432\u043A\u0438 \u043D\u0435 \u0441\u043E\u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0441 \u0437\u0430\u043F\u0438\u0441\u044C\u044E \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430.");
  }
  return {
    id,
    name,
    version,
    coreApi,
    capabilities,
    namespace: matches(row.namespace, /^[a-z0-9][a-z0-9-]{0,38}$/),
    description: text(row.description, 1200),
    tags,
    runtime: row.runtime,
    publisher: matches(row.publisher, hash),
    digest: matches(row.digest, hash),
    bytes: row.bytes,
    source: parseSource(row.source),
    ...installManifest ? { installManifest } : {},
    ...row.image === void 0 ? {} : { image: parseFile(row.image, imagePath, 33, maxImageBytes) },
    ...row.details === void 0 ? {} : { details: parseFile(row.details, detailsPath, 1, 64 * 1024) }
  };
}
function parseCatalog(value) {
  if (value && typeof value === "object" && "schema" in value && typeof value.schema === "number" && value.schema > MAX_CATALOG_SCHEMA) {
    throw new CatalogVersionError();
  }
  const {
    schema,
    sequence,
    entries
  } = object(value, [
    "schema",
    "sequence",
    "entries"
  ]);
  if (typeof schema !== "number" || !Number.isInteger(schema) || schema < 1 || schema > MAX_CATALOG_SCHEMA || typeof sequence !== "number" || !Number.isSafeInteger(sequence) || sequence < 1 || !Array.isArray(entries) || entries.length > 1e4) throw new Error("\u041D\u0435\u043F\u043E\u0434\u0434\u0435\u0440\u0436\u0438\u0432\u0430\u0435\u043C\u044B\u0439 \u043A\u0430\u0442\u0430\u043B\u043E\u0433.");
  const parsed = entries.map((entry) => parseCatalogEntry(entry, schema));
  if (new Set(parsed.map((item) => item.id)).size !== parsed.length) throw new Error("\u041F\u043E\u0432\u0442\u043E\u0440\u044F\u044E\u0449\u0438\u0439\u0441\u044F \u0438\u0434\u0435\u043D\u0442\u0438\u0444\u0438\u043A\u0430\u0442\u043E\u0440 \u043F\u0440\u0438\u043B\u043E\u0436\u0435\u043D\u0438\u044F.");
  return {
    schema,
    sequence,
    entries: parsed
  };
}

// scripts/catalog-admin.ts
var recordLimit = 32 * 1024;
var catalogLimit = 1e4;
var domain = "SNAP-CATALOG-PUBLISHER-1\0";
var removalDomain = "SNAP-CATALOG-REMOVE-1\0";
var recordPath = /^entries\/[a-f0-9]{2}\/[a-f0-9]{64}\.json$/;
var revision = /^[a-f0-9]{40}$/;
var git = (...args) => execFileSync("git", args, {
  encoding: "utf8",
  maxBuffer: 8 * 1024 * 1024
});
var digest = (data) => createHash("sha256").update(data).digest("hex");
function serialized(entry) {
  return Buffer.from(domain + JSON.stringify(entry));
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
    ...(manifest.fileTypeIcons ? { fileTypeIcons: sortedKeys(manifest.fileTypeIcons) } : {}),
    ...(manifest.sqliteLimits?.databases ? {
      sqliteLimits: { ...manifest.sqliteLimits, databases: sortedKeys(manifest.sqliteLimits.databases) }
    } : {}),
  };
}
function formatManifest(contents) {
  const value = decode(contents);
  const manifest = orderedManifest(parseManifest(value));
  if ("requiredCapabilities" in value) {
    const { schemaVersion, id, name, version, entry, coreApi, capabilities, ...optional } = manifest;
    return prettyAuthorJson({ schemaVersion, id, name, version, entry, coreApi, capabilities, requiredCapabilities: [], ...optional });
  }
  return prettyAuthorJson(manifest);
}
function orderedEntry(entry) {
  return entry.installManifest ? { ...entry, installManifest: orderedManifest(entry.installManifest) } : entry;
}
function expectedPath(entry) {
  const key = digest(entry.id);
  return `entries/${key.slice(0, 2)}/${key}.json`;
}
function revocationPath(file) {
  return "revocations/" + file.split("/").at(-1);
}
function catalogFiles(commit, directory) {
  return git("ls-tree", "-r", "--name-only", "-z", commit, "--", directory + "/").split("\0").filter(Boolean);
}
function normalize(value) {
  const entry = parseCatalogEntry(value);
  if (entry.id === "snap-sdk-stress") {
    if (entry.namespace !== "coldfeudal" || entry.publisher !== "8e8035362ec7dbe01852dccc6bed7a36d24318338f4362022e601484e21d5f2f") {
      throw new Error("The bundled SDK example ID is reserved for its original publisher.");
    }
  } else if (!entry.id.startsWith(entry.namespace + "-")) {
    throw new Error("App ID must start with the publisher namespace followed by a hyphen.");
  }
  return entry;
}
function record2(decoded, order = false) {
  if (!decoded || typeof decoded !== "object" || Object.keys(decoded).length !== 3 || !("entry" in decoded) || !("key" in decoded) || !("signature" in decoded) || typeof decoded.key !== "string" || typeof decoded.signature !== "string") {
    throw new Error("Expected an entry, publisher key and signature.");
  }
  const normalized = normalize(decoded.entry);
  const entry = order ? orderedEntry(normalized) : normalized;
  const keyBytes = Buffer.from(decoded.key, "base64");
  const signature = Buffer.from(decoded.signature, "base64");
  if (keyBytes.length !== 44 || signature.length !== 64 || keyBytes.toString("base64") !== decoded.key || signature.toString("base64") !== decoded.signature || digest(keyBytes) !== entry.publisher) throw new Error("Invalid publisher proof.");
  const key = createPublicKey({
    format: "der",
    type: "spki",
    key: keyBytes
  });
  if (key.asymmetricKeyType !== "ed25519" || !verify(null, serialized(entry), key, signature)) throw new Error("Invalid publisher signature.");
  return entry;
}
function readBlob(commit, file) {
  if (!revision.test(commit) || !recordPath.test(file)) throw new Error("Invalid revision or record path.");
  const meta = git("ls-tree", commit, "--", file);
  if (!/^100644 blob [a-f0-9]{40}\t/.test(meta)) throw new Error("Catalog record must be an ordinary file.");
  const ref = `${commit}:${file}`;
  if (Number(git("cat-file", "-s", ref).trim()) > recordLimit) throw new Error("Catalog record exceeds 32 KiB.");
  return execFileSync("git", [
    "cat-file",
    "blob",
    ref
  ], { maxBuffer: recordLimit });
}
function decode(contents) {
  return JSON.parse(new TextDecoder("utf-8", {
    fatal: true,
    ignoreBOM: true
  }).decode(contents));
}
function formatListing(input) {
  let entry;
  try {
    entry = record2(input, true);
  } catch (error) {
    // Keep reading legacy proofs for existing entries. Newly accepted entries
    // must verify after formatting because their committed bytes will differ.
    record2(input);
    throw new Error("The publisher must attest this record again to use the current field order.", { cause: error });
  }
  const { key, signature } = input;
  const formatted = prettyAuthorJson({ entry, key, signature });
  if (formatted.length > recordLimit) throw new Error("Formatted catalog record exceeds 32 KiB.");
  record2(decode(formatted));
  return { entry, formatted };
}
function readRecord(commit, file) {
  const contents = readBlob(commit, file);
  const entry = record2(decode(contents));
  if (expectedPath(entry) !== file) throw new Error("Catalog record path does not match its app ID.");
  return {
    entry,
    contents
  };
}
function removalPayload(file, contents) {
  return Buffer.from(removalDomain + file + "\0" + digest(contents));
}
function validateRemoval(file, contents, proof) {
  if (!proof || typeof proof !== "object" || Object.keys(proof).length !== 2 || !("remove" in proof) || proof.remove !== digest(contents) || !("signature" in proof) || typeof proof.signature !== "string") {
    throw new Error("Removal must identify the current catalog record.");
  }
  const { key } = decode(contents);
  const publicKey = createPublicKey({ format: "der", type: "spki", key: Buffer.from(key, "base64") });
  const signature = Buffer.from(proof.signature, "base64");
  if (signature.length !== 64 || signature.toString("base64") !== proof.signature || !verify(null, removalPayload(file, contents), publicKey, signature)) {
    throw new Error("Removal must be signed by the registered publisher.");
  }
}
function validate(base, head, author) {
  if (!revision.test(base) || !revision.test(head) || !/^[a-z0-9][a-z0-9-]{0,38}$/i.test(author)) throw new Error("Invalid GitHub PR metadata.");
  git("merge-base", "--is-ancestor", base, head);
  const change = git("diff", "--name-status", "--no-renames", base, head, "--").trim().split("	");
  const [
    kind,
    file
  ] = change;
  if (change.length !== 2 || kind !== "A" && kind !== "M" || !recordPath.test(file ?? "")) {
    throw new Error("A submission must add or update exactly one catalog JSON file.");
  }
  const contents = readBlob(head, file);
  const next = decode(contents);
  if (kind === "M" && next && typeof next === "object" && "remove" in next) {
    const previous = readRecord(base, file);
    if (previous.entry.namespace !== author.toLowerCase()) throw new Error("Publisher namespace must match the pull request author.");
    validateRemoval(file, previous.contents, next);
    return { path: file, remove: true };
  }
  const { entry, formatted } = formatListing(next);
  if (expectedPath(entry) !== file) throw new Error("Catalog record path does not match its app ID.");
  if (entry.namespace !== author.toLowerCase()) throw new Error("Publisher namespace must match the pull request author.");
  if (git("ls-tree", base, "--", revocationPath(file)).trim()) throw new Error("This app ID has been delisted.");
  if (kind === "M") {
    const { entry: previous } = readRecord(base, file);
    const { installManifest, ...listing } = entry;
    const metadataOnly = installManifest && !previous.installManifest && isDeepStrictEqual(listing, previous);
    if (previous.id !== entry.id || previous.namespace !== entry.namespace || previous.publisher !== entry.publisher || !metadataOnly && !catalogVersionAfter(entry.version, previous.version)) {
      throw new Error("Submit a newer version signed by the registered publisher.");
    }
  } else if (catalogFiles(base, "entries").length >= catalogLimit) {
    throw new Error("Catalog has reached its record limit. Updates to existing apps are still accepted.");
  }
  return {
    path: file,
    contents: formatted.toString("base64")
  };
}
function snapshotEntries(commit) {
  if (!revision.test(commit)) throw new Error("Invalid catalog revision.");
  const files = catalogFiles(commit, "entries");
  if (files.length > catalogLimit) throw new Error("Catalog has too many entries.");
  const blocked = new Set(catalogFiles(commit, "revocations"));
  return files.filter((file) => !blocked.has(revocationPath(file))).map((file) => readRecord(commit, file).entry).sort((a, b) => a.id.localeCompare(b.id, "en"));
}
function signedSnapshot(entries, sequence, privateKey) {
  const schema = entries.some((entry) => entry.installManifest?.sqliteLimits) ? 8 : entries.some((entry) => entry.installManifest?.fileTypeIcons) ? 7 : entries.some((entry) => entry.runtime === "hybrid" || entry.installManifest?.rateRequests) ? 6 : entries.some((entry) => entry.installManifest) ? 5 : entries.some((entry) => entry.capabilities.includes("background")) ? 4 : entries.some((entry) => entry.capabilities.includes("internet")) ? 3 : entries.some((entry) => entry.details) ? 2 : 1;
  const index = {
    schema,
    sequence,
    entries
  };
  parseCatalog(index);
  const json = Buffer.from(JSON.stringify(index));
  if (json.length > 24 * 1024 * 1024) throw new Error("Expanded index exceeds 24 MiB.");
  const payload = Buffer.concat([
    Buffer.from(`SNAPCAT${index.schema}`),
    gzipSync2(json)
  ]);
  const key = createPrivateKey(privateKey);
  if (key.asymmetricKeyType !== "ed25519") throw new Error("Expected an Ed25519 catalog key.");
  const envelope = Buffer.concat([
    sign(null, payload, key),
    payload
  ]);
  if (envelope.length > 5 * 1024 * 1024) throw new Error("Signed index exceeds 5 MiB.");
  return envelope;
}
var [
  command,
  first,
  second,
  third,
  ...extra
] = process.argv.slice(2);
try {
  if (extra.length) throw new Error("Unexpected catalog arguments.");
  if ((command === "format" || command === "format-manifest") && first && (!second || second === "--check") && !third) {
    const original = readFileSync(first);
    if (command === "format" && original.length > recordLimit) throw new Error("Catalog record exceeds 32 KiB.");
    const formatted = command === "format" ? formatListing(decode(original)).formatted : formatManifest(original);
    if (!original.equals(formatted)) {
      if (second === "--check") throw new Error("JSON is not formatted.");
      writeFileSync(first, formatted);
    }
  } else if (command === "attest" && first && second && !third) {
    const input = readFileSync(first);
    if (input.length > recordLimit) throw new Error("Entry exceeds 32 KiB.");
    const entry = orderedEntry(normalize(decode(input)));
    const key = createPrivateKey(readFileSync(second));
    if (key.asymmetricKeyType !== "ed25519") throw new Error("Expected the Ed25519 key used for the package.");
    const publicKey = createPublicKey(key).export({
      format: "der",
      type: "spki"
    });
    if (entry.publisher !== digest(publicKey)) throw new Error("Publisher fingerprint does not match your key.");
    const signed = JSON.stringify({
      entry,
      key: publicKey.toString("base64"),
      signature: sign(null, serialized(entry), key).toString("base64")
    }, null, 2);
    if (Buffer.byteLength(signed) + 1 > recordLimit) throw new Error("Catalog record exceeds 32 KiB.");
    console.error(expectedPath(entry));
    console.log(signed);
  } else if (command === "remove" && first && second && third) {
    const { entry, contents } = readRecord(git("rev-parse", "--verify", first + "^{commit}").trim(), second);
    const key = createPrivateKey(readFileSync(third));
    if (key.asymmetricKeyType !== "ed25519" || digest(createPublicKey(key).export({ format: "der", type: "spki" })) !== entry.publisher) {
      throw new Error("Removal must be signed by the registered publisher.");
    }
    console.log(JSON.stringify({ remove: digest(contents), signature: sign(null, removalPayload(second, contents), key).toString("base64") }, null, 2));
  } else if (command === "validate" && first && second && third) {
    console.log(JSON.stringify(validate(first, second, third)));
  } else if (command === "snapshot" && first && second && third) {
    const entries = snapshotEntries(git("rev-parse", "--verify", first + "^{commit}").trim());
    const privateKey = readFileSync(0);
    const sequence = Number(second);
    writeFileSync(third, signedSnapshot(entries, sequence, privateKey), { flag: "wx" });
  } else throw new Error("Usage: attest <entry.json> <publisher.pem> | format <record.json> [--check] | format-manifest <snapp.json> [--check] | remove <ref> <entry-path> <publisher.pem> | validate <base> <head> <author> | snapshot <ref> <sequence> <output> (catalog key on stdin)");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Catalog command failed.");
  process.exitCode = 1;
}
