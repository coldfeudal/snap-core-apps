// Generated from the Snap Core app contract and preload.

export declare const appRateScopes: readonly ["notifications", "focused", "unfocused", "children"];

export type AppRateScope = typeof appRateScopes[number];

export type AppRate = {
    count: number;
    seconds: number;
} | null;

export type AppRateRequests = Partial<Record<AppRateScope, AppRate>>;

export type AppRateGrant = `limit:${AppRateScope}:${string}`;

export type AppLaunchReason = "manual" | "login";

export type AppPostgresValue = string | number | boolean | bigint | Uint8Array | null;

export type AppTrayAction = {
    id: string;
    label: string;
};

export type AppPostgresResult = {
    columns: string[];
    rows: (string | null)[][];
    rowCount: number | null;
};

export type AppMongoValue = string | number | boolean | null | AppMongoValue[] | AppMongoDocument;

export type AppMongoDocument = {
    [key: string]: AppMongoValue;
};

export type AppMongoRequest = {
    collection: string;
} & ({
    operation: "find";
    filter: AppMongoDocument;
    limit?: number;
} | {
    operation: "insertOne";
    document: AppMongoDocument;
} | {
    operation: "replaceOne";
    filter: AppMongoDocument;
    document: AppMongoDocument;
} | {
    operation: "deleteOne";
    filter: AppMongoDocument;
});

export type AppMongoResult = {
    documents: string[];
} | {
    affected: number;
    insertedId?: string;
};

export type SqliteDatabaseLimit = number | null;

export type AppSqliteLimits = {
    total?: number;
    databases?: Record<string, SqliteDatabaseLimit>;
};

export type AppSqliteLimitChoice = {
    bytes: SqliteDatabaseLimit;
    database?: string;
};

export type AppSqliteLimitGrant = `sqlite:${string}:${number | "unlimited"}`;

export type AppSqlValue = string | number | bigint | Uint8Array | null;

export type AppSqlColumn = {
    name: string;
    type: "INTEGER" | "REAL" | "TEXT" | "BLOB";
    primaryKey?: boolean;
    required?: boolean;
};

export type AppSqlDatabase = {
    /** Create a private table if missing, with up to 16 columns. Identifiers use lowercase ASCII letters, digits and underscores. */
    ensureTable(name: string, columns: AppSqlColumn[]): Promise<void>;
    /** Run one read-only statement with positional parameters. Returns at most 128 rows and 256 KiB. */
    query(sql: string, parameters?: AppSqlValue[]): Promise<Record<string, AppSqlValue>[]>;
    /** Execute one INSERT, UPDATE or DELETE with positional parameters. Returns the number of affected rows. */
    execute(sql: string, parameters?: AppSqlValue[]): Promise<number>;
};

export type AppSqlStorage = AppSqlDatabase & {
    /** Select a private database by name. "default" selects the original database. */
    open(name: string): AppSqlDatabase;
};

export type AppSocketMessage = string | Uint8Array;

export type AppPrivateData = {
    /** Read a record as UTF-8 text. Returns null when absent. */
    get(key: string): Promise<string | null>;
    /** Replace a record with UTF-8 text of at most 1 MiB. */
    set(key: string, value: string): Promise<void>;
    /** Read the raw bytes of a record. Returns null when absent. */
    getBytes(key: string): Promise<Uint8Array | null>;
    /** Replace a record with at most 1 MiB of bytes under the same key namespace. */
    setBytes(key: string, value: Uint8Array): Promise<void>;
    /** Return the private record keys in lexicographic order. */
    keys(): Promise<string[]>;
    /** Delete the record if present. */
    remove(key: string): Promise<void>;
};

export type AppFolderListing = {
    entries: Array<{
        name: string;
        kind: "file" | "directory";
    }>;
    truncated: boolean;
    nextOffset?: number;
};

declare const buttonVariants: readonly ["primary", "secondary", "ghost"];

export type AppDownload = {
    id: string;
    status: number;
    contentType?: string;
    contentRange?: string;
    etag?: string;
    lastModified?: string;
};

export type AppHttpHeaders = Partial<Record<"Authorization" | "X-Api-Key" | "Range" | "If-Range" | "If-Match" | "If-None-Match" | "If-Modified-Since" | "If-Unmodified-Since", string>>;

export type AppHttpTransferMode = "bulk" | "low-latency";

export type AppLocalServerScope = {
    scope: "loopback" | "all";
    family: 4 | 6;
} | {
    scope: "interface";
    address: string;
};

export type AppLocalServerRequest = {
    id: string;
    method: "GET" | "POST";
    target: string;
    body: Uint8Array;
};

export type AppLocalServerLease = {
    id: string;
    address: string;
    port: number;
    token: string;
};

export type AppCapability = "notifications" | "alerts" | "background" | "internet" | "timers" | "audio-playback" | "login";

export type AppTimer = {
    id: string;
    dueAt: number;
    repeatMs?: number;
};

export type AppPermissionRequest = AppCapability | "alerts-unfocused" | "node-backend" | "local-network";

declare const desktopPermissions: readonly ["tray", "awake", "content-shortcuts", "taskbar-icon", "taskbar-attention", "processes", "process-details", "clipboard-write", "clipboard-write-children", "system-traffic", "native-runtime", "native-network-unfocused"];

export type AppDesktopPermission = typeof desktopPermissions[number];

export type AppTaskbarPermission = Extract<AppDesktopPermission, "taskbar-icon" | "taskbar-attention">;

export type AppRegistrationPermission = "protocol" | "file-type";

export type AppRegistrationGrant = `${AppRegistrationPermission}:${string}`;

export declare const filesystemWriteGrant = "files:filesystem-write";

export declare const filesystemReadGrant = "files:filesystem-read";

export declare const databaseEngines: {
    readonly postgres: {
        readonly label: "PostgreSQL";
        readonly port: 5432;
    };
    readonly mysql: {
        readonly label: "MySQL / MariaDB";
        readonly port: 3306;
    };
    readonly mongodb: {
        readonly label: "MongoDB";
        readonly port: 27017;
    };
};

export type AppDatabaseEngine = keyof typeof databaseEngines;

export type AppDatabaseRequest = {
    engine: AppDatabaseEngine;
    name: string;
    hostname: string;
    port: number;
    database: string;
    mode: "read" | "write";
    local: boolean;
};

export type AppDatabaseGrant = `database:${AppDatabaseRequest["engine"]}:${string}`;

export type AppInstallGrant = `shutdown:${number}` | AppDatabaseGrant | AppCapability | "alerts-unfocused" | "node-backend" | AppDesktopPermission | AppRegistrationGrant | AppRateGrant | AppSqliteLimitGrant | typeof filesystemReadGrant | typeof filesystemWriteGrant | `http-server:${string}` | `local-network:${string}` | `internet:${string}` | `storage:${number}`;

export type AppProxyProfileStatus = "pending" | "approved" | "denied";

export type AppBackground = {
    entry: string;
    intervalMinutes?: number;
};

export type AppBackend = {
    entry: string;
    rendererOnly?: true;
    server?: "node-http";
};

type PopupRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};

export type PopupMeasureOptions = {
    insets?: Partial<PopupInsets>;
    gap?: number;
};

export type PopupInsets = {
    top: number;
    right: number;
    bottom: number;
    left: number;
};

export type PopupPlacement = {
    side: "top" | "bottom";
    bounds: PopupRect;
    available: PopupRect;
    windowBounds: PopupRect;
    insets: PopupInsets;
};

export type AppWindowOptions = {
    frame?: "native" | "none";
    transparent?: boolean;
    hitTestGutter?: number;
    width?: number;
    height?: number;
    placement?: "display-center" | "owner-center";
    resizable?: boolean;
};

export type AppManifest = {
    schemaVersion: 1;
    id: string;
    name: string;
    version: string;
    entry: string;
    fetchEntry?: string;
    coreApi: {
        min: number;
        max: number;
    };
    capabilities: AppCapability[];
    defaultLocale?: string;
    shutdownTimeoutSeconds?: number;
    desktopPermissions?: AppDesktopPermission[];
    nativeNetworkScopes?: ("internet" | "local-network")[];
    protocolSchemes?: string[];
    fileExtensions?: string[];
    fileTypeIcons?: Record<string, string>;
    httpServerAddresses?: string[];
    localNetworkOrigins?: string[];
    internetHosts?: string[];
    /** Legacy aggregate storage hint for earlier Core versions. */
    storageBytes?: number;
    sqliteLimits?: AppSqliteLimits;
    filesystemRead?: true;
    filesystemWrite?: true;
    databaseRequests?: AppDatabaseRequest[];
    rateRequests?: AppRateRequests;
    sstpProfileId?: string;
    tunnel?: true;
    backend?: AppBackend;
    background?: AppBackground;
    timers?: {
        entry: string;
    };
    window?: AppWindowOptions;
};

export type NotificationPayload = {
    title: string;
    body?: string;
    silent?: boolean;
    clickAction?: string;
    actions?: {
        id: string;
        label: string;
        variant?: typeof buttonVariants[number];
    }[];
};

export type AppDialogActionColors = {
    background?: string;
    border?: string;
};

export type AppDialogColors = AppDialogActionColors & {
    primary?: string;
    error?: string;
};

export type AppDialogRequest = {
    html: string;
    actions: (NonNullable<NotificationPayload["actions"]>[number] & {
        colors?: AppDialogActionColors;
    })[];
    colors?: AppDialogColors;
};

export type AppDialogFrame = {
    html: string;
    css?: string;
    /** Package-relative UTF-8 stylesheet, up to 64 KiB. Requires Core 0.1.15. */
    cssFile?: string;
    height?: number;
};

export type AppDialogField = {
    name: string;
    label: string;
    required?: boolean;
} & ({
    type: "input" | "textarea";
    value?: string;
    placeholder?: string;
    maxLength?: number;
} | {
    type: "checkbox";
    checked?: boolean;
} | {
    type: "select";
    options: {
        label: string;
        value: string;
    }[];
    value?: string;
    placeholder?: string;
});

export type AppDialogBlock = {
    type: "text";
    text: string;
} | {
    type: "space" | "divider";
    size?: "sm" | "md" | "lg";
} | ({
    type: "iframe";
} & AppDialogFrame) | {
    type: "fields";
    fields: AppDialogField[];
    shape?: "square" | "round";
    compact?: boolean;
};

export type AppDialogFormRequest = (AppDialogFrame | {
    content: AppDialogBlock[];
}) & {
    colors?: AppDialogColors & {
        fieldBackground?: string;
        fieldBorder?: string;
    };
};

export type AppDialogFormData = [name: string, value: string][];

export type AppDialogContent = AppDialogRequest | {
    form: true;
    content: AppDialogBlock[];
    colors?: AppDialogFormRequest["colors"];
};

export type AppDialogResult = string | AppDialogFormData | null;

export type AppRequest = {
    apiVersion: 1;
    method: "notifications.validate" | "notifications.send";
    payload: NotificationPayload;
};

export type NotificationAction = {
    notificationId: number;
    actionId: string;
};

export type AppFailure = {
    ok: false;
    code: "UNKNOWN_SENDER" | "INVALID_REQUEST" | "INCOMPATIBLE_API" | "UNSUPPORTED_METHOD" | "CAPABILITY_NOT_REQUESTED" | "INVALID_NOTIFICATION" | "PERMISSION_DENIED" | "RATE_LIMITED" | "CAPACITY_REACHED";
};

export type AppReply = {
    ok: true;
    appId: string;
    notificationId?: number;
} | AppFailure;

export type AppWireGuardStatus = {
    phase: "starting" | "running" | "stopping" | "stopped";
} | {
    phase: "failed";
    code?: number;
};

export type AppSstpStatus = {
    phase: "starting" | "connected" | "stopped";
} | {
    phase: "error" | "cleanup-error";
    code: number;
} | {
    phase: "helper-error";
};

export type BackendValue = null | boolean | number | string | BackendValue[] | {
    [key: string]: BackendValue;
};

export interface DropdownOption {
    value: string;
    label: string;
}

export interface DropdownRequest {
    label: string;
    options: readonly DropdownOption[];
    value: string;
    anchor: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
}

type RuntimeConsumer = (chunk: Uint8Array) => void | Promise<void>;

declare const snapApp: {
    /** Return a promise only when cleanup needs time. The maximum includes response time. */
    onBeforeStop: (handler: (reason: "stop" | "update" | "remove", seconds: number) => void | Promise<void>) => (() => void);
    /** Execute a bundled Fetch handler in this app's sandbox for the lifetime of the current document. */
    fetchAction: (pathname: string, method: "GET" | "POST", headers: string[][], body?: Uint8Array) => Promise<{
        status: number;
        type: string;
        body: Uint8Array;
        location?: string;
    }>;
    /** Start the signed app worker with the enrolled IP and UDP channels. */
    tunnel: {
        start: (configuration?: Uint8Array) => Promise<boolean>;
        status: () => Promise<AppWireGuardStatus | null>;
        diagnostics: () => Promise<AppWireGuardStatus[]>;
        stop: () => Promise<boolean>;
    };
    /** Use the protected, operator-enrolled WireGuard profile for this signed package. */
    wireGuard: {
        start: (backend: "wireguard-windows-amd64-1.1.1") => Promise<boolean>;
        status: () => Promise<AppWireGuardStatus | null>;
        diagnostics: () => Promise<AppWireGuardStatus[]>;
        stop: () => Promise<boolean>;
    };
    /** Use the user-approved Windows SSTP profile declared in the signed app manifest. */
    sstp: {
        start: () => Promise<boolean>;
        status: () => Promise<AppSstpStatus | null>;
        /** Bounded phase and numeric error history for this app window's latest lease. */
        diagnostics: () => Promise<AppSstpStatus[]>;
        stop: () => Promise<AppSstpStatus | null>;
    };
    translations: {
        initialLocale: string;
        currentLocale: () => Promise<string>;
        onLocaleChange(callback: (locale: string) => void): () => void;
        /** Read resolved key-message pairs for the bundled locale and its fallbacks. */
        entries: (locale?: string) => Promise<[string, string][]>;
        /** Load a bundled locale and its fallbacks. Lookups after loading are synchronous. */
        load(locale?: string): Promise<{
            t(key: string, ...args: (string | number)[]): string;
        }>;
    };
    timers: {
        /** Create or replace a named scheduled wake. All intervals are milliseconds. */
        schedule: (id: string, delayMs: number, repeatMs?: number) => Promise<void>;
        cancel: (id: string) => Promise<void>;
        list: () => Promise<AppTimer[]>;
    };
    /** Reason the current app instance was first opened, shared by its windows. */
    launchReason: AppLaunchReason;
    /** Private request and event channel to this installed app's explicitly approved Node backend. */
    backend: {
        /** Current Node availability. A newly granted optional backend starts on the next launch. */
        status: () => Promise<"starting" | "running" | "permission-required" | "denied" | "restart-required" | "failed" | "workspace-unavailable" | "unavailable">;
        /** Call a named operation with bounded JSON data. Rejected if the backend is stopped or unavailable. */
        call: (method: string, value: BackendValue) => Promise<BackendValue>;
        /** Subscribe to this app's events. Returns an unsubscribe function. */
        onEvent: (callback: (name: string, value: BackendValue) => void) => () => void;
    };
    /**
     * Validate a notification request without displaying it, or send a card.
     * Both methods require a manifest declaration. Sending also requires the user's grant.
     * Check the result for permission, rate limit and queue capacity errors.
     */
    call: (request: AppRequest) => Promise<AppReply>;
    /**
     * Show up to 500 characters of plain text in a Core-owned dialog using the alerts grant.
     * Resolves true on acknowledgment and false on denial, dismissal or throttling.
     */
    alert: (message: string) => Promise<boolean>;
    /**
     * Show formatted HTML in a sandboxed Core-owned dialog using the alerts grant.
     * Supply up to 4096 characters of balanced basic markup with no attributes,
     * and 1–3 Core-rendered action buttons with distinct IDs.
     * Resolves to the selected action ID, or null on dismissal, denial, invalid input or throttling.
     * Shares the plain alert rate limit.
     */
    dialog: (request: AppDialogRequest) => Promise<string | null>;
    /**
     * Show text, Vibrant fields and an optional static iframe (always last) from Core 0.1.15.
     * Returns ordered name/value pairs on Apply or null on dismissal or rejection.
     * The original HTML form shorthand works from 0.1.14.
     */
    dialogForm: (request: AppDialogFormRequest) => Promise<AppDialogFormData | null>;
    /**
     * Request a declared capability. Resolves true for an active or newly approved grant.
     * Temporary grants expire when the main window closes. Core rate-limits repeated prompts.
     * An optional Node backend can request "node-backend" from the focused main window.
     * A new Node grant takes effect the next time the app starts.
     */
    requestPermission: (capability: AppPermissionRequest) => Promise<boolean>;
    background: {
        /** Schedule the declared continuous service with an existing grant. Does not enable persistent startup. */
        start: () => Promise<boolean>;
    };
    /** Desktop actions with one-time consent in the app's focused main window. */
    desktop: {
        /** Read up to 64 KiB of plain text. Returns null on denial, if throttled, or if the text is too large. */
        readClipboardText: () => Promise<string | null>;
        /** Replace the clipboard with up to 64 KiB of nonempty UTF-8 text. Returns false on denial or invalid input. */
        writeClipboardText: (text: string) => Promise<boolean>;
        /** Read the clipboard image as PNG, up to 2048 by 2048 pixels and 4 MiB. Returns null when unavailable or denied. */
        readClipboardPng: () => Promise<Uint8Array | null>;
        /** Replace the clipboard with a PNG of up to 2048 by 2048 pixels and 4 MiB. Returns false on denial or invalid input. */
        writeClipboardPng: (bytes: Uint8Array) => Promise<boolean>;
        /** Show a web destination for confirmation and open it in the external browser. Accepts HTTP(S) URLs without credentials. */
        openWebLink: (url: string) => Promise<boolean>;
        /** Distinguish cancellation from a temporary prompt limit. Retry only on a fresh user action. */
        openWebLinkResult: (url: string) => Promise<{
            status: "opened" | "invalid" | "unavailable" | "dismissed";
        } | {
            status: "cooldown";
            retryAfterMs: number;
        }>;
        /** Let the user select a text file, image or PDF to open in their default desktop application. Returns only success. */
        openDocument: () => Promise<boolean>;
        /** Confirm and reveal a directory within a live files.pickFolder grant or a temporary snapshot via ("runtime", subtree). Windows only. */
        revealFolder: (folder: string, relative?: string) => Promise<boolean>;
        /** Confirm and open a text file, image or PDF within a live files.pickFolder grant. Windows only. */
        openFolderDocument: (folder: string, relative: string) => Promise<boolean>;
    };
    /** Focused Windows snapshots for installed apps. Each call checks current grants. */
    processes: {
        /** Bound UDP endpoints only. Multiple owners may share a local port. */
        udpOwners: () => Promise<{
            sockets: {
                pid: number;
                path: string;
                localAddress: string;
                localPort: number;
            }[];
            truncated: boolean;
            unresolved: number;
        } | null>;
        /** Established TCP endpoints in this Windows session. Requires processes and system-traffic. */
        tcpOwners: () => Promise<{
            sockets: {
                pid: number;
                path: string;
                localAddress: string;
                localPort: number;
                remoteAddress: string;
                remotePort: number;
            }[];
            truncated: boolean;
            unresolved: number;
        } | null>;
        list: () => Promise<{
            pid: number;
            name: string;
            path: string;
        }[] | null>;
        details: () => Promise<{
            pid: number;
            name: string;
            path: string;
            startedAt: string;
            memoryBytes: number;
            sessionId: number;
        }[] | null>;
    };
    /** Individually approved Windows power operations for an installed app's focused main document. */
    power: {
        /** Read the current power source once. Returns null when unavailable, denied or throttled. */
        readSource: () => Promise<"battery" | "external" | null>;
        /** Request up to 60 seconds without automatic system sleep. The display can still turn off. */
        keepAwake: () => Promise<boolean>;
        /** Release this document's pending or active sleep blocker. Returns false if none exists. */
        releaseAwake: () => Promise<boolean>;
    };
    /** A separately approved Windows tray icon for the installed app's open main document. */
    tray: {
        /** Ask to show the app icon and up to six menu actions. Core adds Open and Remove. Returns false on denial or throttling. */
        open: (actions?: AppTrayAction[]) => Promise<boolean>;
        /** Receive tray menu action IDs until the subscription is removed or the document closes. Replaces an earlier listener. */
        onAction: (listener: (action: string) => void) => (() => void);
        /** Remove the icon and invalidate its grant. */
        close: () => Promise<boolean>;
    };
    /** Windows taskbar controls for the installed app's main document. */
    taskbar: {
        /** Prompt from the focused app window for a permission declared in desktopPermissions. */
        requestPermission: (permission: AppTaskbarPermission) => Promise<boolean>;
        /** Set a bundled PNG as the window icon, or restore the original icon with null. */
        setIcon: (path: string | null) => Promise<boolean>;
        /** Draw attention to an unfocused app window without activating it. */
        requestAttention: () => Promise<boolean>;
        /** Clear a pending attention request. */
        clearAttention: () => Promise<boolean>;
    };
    /** Show a bundled view anchored to a viewport rectangle. */
    popup: {
        open: (entry: string, anchor: {
            x: number;
            y: number;
            width: number;
            height: number;
        }, side?: "top" | "bottom", data?: BackendValue) => Promise<BackendValue>;
        /** Read the result when dismissal starts. Wait for closed before opening the next view. */
        openTracked(entry: string, anchor: {
            x: number;
            y: number;
            width: number;
            height: number;
        }, side?: "top" | "bottom", data?: BackendValue): {
            result: Promise<BackendValue>;
            closed: Promise<void>;
        };
        /** Measure the visible panel in DIP. Optional shadow insets and anchor gap are in DIP. */
        measure: (width: number, height: number, options?: PopupMeasureOptions) => Promise<PopupPlacement | null>;
        reveal: () => Promise<boolean>;
        finish: (value?: BackendValue) => void;
        onDismiss: (callback: () => void | Promise<void>) => () => void;
    };
    /** Manage HTML child windows owned by this app. */
    windows: {
        /**
         * Open or focus a bundled HTML page from the focused main app window.
         * Pass a package-relative path. Concurrent requests for the same page share one window.
         * Resolves false for invalid requests, at the four-window cap, or when the
         * user's creation rate limit is reached. Reusing an existing child does not count.
         */
        openChild: (entry: string, presentation?: AppWindowOptions, data?: BackendValue, key?: string) => Promise<boolean>;
        /** Omit undefined object fields. A denied request can also mean an unavailable entry or owner. */
        openChildResult: (entry: string, presentation?: AppWindowOptions, data?: BackendValue, key?: string) => Promise<"opened" | "invalid-request" | "invalid-data" | "throttled" | "capacity" | "denied">;
        /** Target only an existing child of this main window by package entry and optional resource key. */
        focusChild: (entry: string, key?: string) => Promise<boolean>;
        closeOwnedChild: (entry: string, key?: string) => Promise<boolean>;
        /** Read the most recent bounded JSON payload supplied by the owner. */
        launchData: () => Promise<BackendValue>;
        /** A reused child receives a new value when the caller provides launch data. */
        onLaunchData: (handler: (data: BackendValue) => void) => (() => void);
        /** Resize this focused, resizable child within its monitor's work area. */
        resizeChild: (width: number, height: number) => Promise<boolean>;
        /** Close the calling child window. Calling this from the main window has no effect. */
        closeChild: () => void;
        /** Close the calling window. Closing the main window also closes its children. */
        close: () => void;
        /** Native actions apply only to the caller. Child windows cannot maximize. */
        minimize: () => Promise<boolean>;
        maximize: () => Promise<boolean>;
        unmaximize: () => Promise<boolean>;
        isMaximized: () => Promise<boolean>;
        onMaximized: (handler: (maximized: boolean) => void) => (() => void);
    };
    /** Render a native service-window dropdown for the focused app window. */
    dropdown: {
        /**
         * Anchor a dropdown using the calling window's viewport coordinates in CSS pixels.
         * Supply 1–128 options with distinct values. Resolves with the chosen value,
         * or null on dismissal, loss of focus or an overlapping app dropdown.
         * Invalid options or geometry reject the promise.
         */
        open: (request: DropdownRequest) => Promise<string | null>;
        /** Dismiss the dropdown opened by this window. */
        close: () => Promise<void>;
    };
    /** Access the app's private store. Up to 128 keys of 1–63 lowercase ASCII letters, digits, underscores and hyphens, starting with a letter or digit. */
    data: {
        /** Legacy compatibility method. Returns Infinity when aggregate storage is unmetered. */
        quota: () => Promise<number>;
        /** Legacy compatibility method. On an unmetered Core, a valid whole-byte request from the main session succeeds without a prompt. */
        requestQuota: (bytes: number) => Promise<boolean>;
        get(key: string): Promise<string | null>;
        set(key: string, value: string): Promise<void>;
        getBytes(key: string): Promise<Uint8Array | null>;
        setBytes(key: string, value: Uint8Array): Promise<void>;
        keys(): Promise<string[]>;
        remove(key: string): Promise<void>;
    };
    /** Use the installed or development profile's private SQLite database. One operation at a time per profile. */
    /** Windows only. Requires an explicit native-runtime grant in an installed main window. */
    runtime: {
        /** Windows direct storage. Persist this private UUID. Direct launch requires the native-runtime grant and local NTFS. */
        createRoot: () => Promise<string>;
        /** Seed a fresh tree with exclusive-create chunks before the first writable launch. */
        writeRoot: (root: string, path: string, bytes: Uint8Array, offset?: number) => Promise<number>;
        /** Create 1–1024 new files in a fresh root, up to 1 MiB per file and 8 MiB total.
         * Failure may leave partial files. Discard the unpublished root on error. */
        writeRootBatch: (root: string, files: {
            path: string;
            bytes: Uint8Array;
        }[]) => Promise<number>;
        /** Permanently delete a stopped root. */
        removeRoot: (root: string) => Promise<boolean>;
        /** Main-window launch context and native approval. Workspace review applies only to the current snapshot. */
        access: () => Promise<{
            mode: "workspace" | "installed";
            status: "unavailable" | "approved" | "review-required" | "denied" | "permission-required";
        }>;
        /** Stream one file at a time in sequential chunks up to 1 MiB. True after atomic SHA-256 publication. */
        write: (path: string, hash: string, size: number, offset: number, bytes: Uint8Array) => Promise<boolean>;
        /** Read up to 1 MiB at offset. An absent asset returns null. */
        read: (path: string, offset?: number) => Promise<Uint8Array | null>;
        /** List asset names below a private directory. */
        list: (path: string) => Promise<string[]>;
        /** Reuse the current immutable contents at a second name. */
        link: (source: string, path: string) => Promise<boolean>;
        /** Link only if the destination has the expected digest, or is absent when expectedDigest is null. */
        linkIf: (source: string, path: string, expectedDigest: string | null) => Promise<boolean>;
        /** Prepare an exact replacement under path. Entries are relative. A null id means already current. */
        beginImport: (path: string, entries: {
            path: string;
            hash: string;
            size: number;
        }[]) => Promise<{
            id: string | null;
            missing: string[];
        }>;
        /** Supply each missing SHA-256 once in sequential chunks up to 1 MiB. True completes one object. */
        stage: (id: string, hash: string, offset: number, bytes: Uint8Array) => Promise<boolean>;
        /** Atomically replace the selected subtree. Fails if incomplete or concurrently changed. */
        publish: (id: string) => Promise<boolean>;
        /** Cancel an unfinished import and remove its staging files. */
        discard: (id: string) => Promise<boolean>;
        /** Remove one file or subtree. */
        remove: (path: string) => Promise<boolean>;
        /** Delete a stopped private instance, including all its saves. False if absent. */
        removeInstance: (instance: string) => Promise<boolean>;
        /** Check before relying on live logs on older hosts. */
        supportsOutputStream: true;
        /** Run in separate runtime and work trees. Await onOutput for backpressure.
         * instance is a private persistent folder ID (1-64 lowercase ASCII letters, digits, _ or -).
         * Work seeds it once. Direct writes survive cancellation.
         * output is the first 256 KiB. outputTail holds up to the last 256 KiB after that prefix.
         * outputBytes counts the full merged stream. Use onOutput for a complete log. */
        start: (id: string, runtime: string, image: string, work: string, args?: string[], options?: {
            instance?: string;
            roots?: {
                id: string;
                write: boolean;
            }[];
            canonicalPaths?: boolean;
            network?: boolean;
            onOutput?: RuntimeConsumer;
        }) => Promise<{
            exitCode: number;
            output: Uint8Array;
            outputBytes: number;
            outputTruncated: boolean;
            outputTail: Uint8Array;
            storage: {
                persistentBytes: number | null;
                temporaryRuntimeBytes: number;
                temporaryWorkBytes: number;
            };
        }>;
        /** Request one endpoint for a running, network-enabled job. */
        requestDestination: (id: string, endpoint: {
            address: string;
            port: number;
            protocol: "tcp" | "udp";
        }) => Promise<boolean>;
        /** Ask for outbound TCP/UDP for this job. Optionally request broker access for the app in the same foreground dialog. */
        requestNetwork: (id: string, scope: "internet" | "local-network", includeApp?: boolean) => Promise<{
            app: boolean;
            job: boolean;
        }>;
        /** Check whether a launch with this ID is still pending. */
        running: (id: string) => Promise<boolean>;
        /** Stop the job and discard uncommitted changes. */
        stop: (id: string) => Promise<boolean>;
    };
    database: AppSqlStorage;
    remoteDatabases: {
        /** Offer to open Core's profile editor. A successful request still requires user configuration. */
        requestSetup: (request: AppDatabaseRequest) => Promise<boolean>;
    };
    /** Query a PostgreSQL connection approved in this app's settings. Requires the internet grant. */
    postgres: {
        /**
         * Execute one statement using PostgreSQL parameters ($1, $2, etc.).
         * Available in the app's main window. The profile chooses the credentials and read or write access.
         * Results are text or null in column order. Await the result before starting another query.
         */
        query: (profile: string, sql: string, parameters?: AppPostgresValue[]) => Promise<AppPostgresResult>;
    };
    /** Execute a single prepared MySQL or MariaDB statement with ? parameters. */
    mysql: {
        query: (profile: string, sql: string, parameters?: AppPostgresValue[]) => Promise<AppPostgresResult>;
    };
    /** Execute a bounded document operation. Returned documents use canonical Extended JSON. */
    mongodb: {
        execute: (profile: string, operation: AppMongoRequest) => Promise<AppMongoResult>;
    };
    /** Receive bounded HTTP requests from external clients. Available in an app's main window. */
    localServer: {
        /**
         * Ask the user to open one short-lived server bound to the requested address scope.
         * Core allocates the port. Clients must present the returned token as an Authorization: Bearer header.
         * Returns null on denial or throttling. The server stops on navigation, close or revocation.
         */
        open: (scope: AppLocalServerScope) => Promise<AppLocalServerLease | null>;
        /** Pull the next GET or POST request. Body size is at most 64 KiB. One pending read per lease; revocation completes it with null. */
        next: (id: string) => Promise<AppLocalServerRequest | null>;
        /** Reply to a request with up to 64 KiB of plain text. Returns false if the request has already ended. */
        respond: (id: string, request: string, status: number, body: string) => Promise<boolean>;
        /** Stop the listener, disconnect clients and invalidate the lease. */
        close: (id: string) => Promise<void>;
    };
    /** Manage Windows Start Menu shortcuts to this app's own content. */
    shortcuts: {
        /** Create a shortcut and return its ID. Pass a non-secret local content or profile ID of up to 128 ASCII letters, digits, hyphens or underscores. */
        create: (input: {
            label: string;
            contentId: string;
        }) => Promise<string | null>;
        remove: (id: string) => Promise<boolean>;
        /** Take one queued activation in the main window, or null. Poll while interested in Windows shortcut activations. */
        next: () => Promise<{
            id: string;
            contentId: string;
        } | null>;
    };
    /** Handle custom Windows links in the app's main window. */
    fileAssociations: {
        /** Ask to handle an unused Windows file extension such as .project-doc. */
        request: (extension: string) => Promise<boolean>;
        /** Wait for a file opened in Windows. Read and close the handle through files.read and files.close. */
        next: () => Promise<{
            id: string;
            name: string;
        } | null>;
    };
    protocols: {
        /** Ask to handle one unclaimed scheme. Use 2–40 lowercase ASCII letters, digits, plus, dots or hyphens, starting with a letter. Returns false on denial, a reserved or occupied name, throttling or an unsupported host. */
        request: (scheme: string) => Promise<boolean>;
        /** An occupied scheme needs another name. Never replace the existing handler. */
        requestResult: (scheme: string) => Promise<{
            status: "granted" | "occupied" | "dismissed" | "unavailable";
        }>;
        /** Wait for the next URI, including a link that cold-started the app. One pending read per app. Returns null without a grant or on loss of the last grant. Treat the URI as untrusted input. */
        next: () => Promise<string | null>;
    };
    /** Open HTTP(S) transfers and WebSockets from the app's main window with the user's internet grant. Local addresses also need exact origin approval in app settings. */
    internet: {
        /** Decode an SDK network rejection independently of the localized text. */
        failure(error: unknown): {
            code: "DENIED" | "REVOKED" | "CONNECTION_FAILED" | "REQUEST_FAILED";
            message: string;
        } | null;
        /** Propose a named route for one HTTP(S) origin. The user supplies its proxy in app settings. Repeat the same proposal to read its status. */
        proposeProxy: (name: string, origin: string) => Promise<AppProxyProfileStatus>;
        /** Open a GET in bulk mode (512 KiB) by default. Choose low-latency mode for early reads of up to 64 KiB. An approved proxy profile scopes the request and redirects to its approved origin. */
        open(url: string, profile?: string, mode?: AppHttpTransferMode): Promise<AppDownload>;
        /** Reserve a GET and return its ID before connecting. Then call waitDownload(id) or cancel(id).
         * Caller headers require an explicitly granted LAN origin or an exact public HTTPS host. */
        prepareDownload: (url: string, headers?: AppHttpHeaders, profile?: string, mode?: AppHttpTransferMode) => Promise<string>;
        /** Start the prepared GET and wait for response metadata. cancel(id) works while this is pending. */
        waitDownload: (id: string) => Promise<AppDownload>;
        /** Start a POST, PUT or PATCH with explicitly scoped headers. Redirects are returned as responses. */
        openScopedUpload: (url: string, method: "POST" | "PUT" | "PATCH", size: number, headers: AppHttpHeaders, contentType?: string, profile?: string, mode?: AppHttpTransferMode) => Promise<string>;
        /** Start a POST, PUT or PATCH with a known, safe integer byte count. The mode applies to writes and response reads. Returns a transfer ID. Core does not follow upload redirects. */
        openUpload(url: string, method: "POST" | "PUT" | "PATCH", size: number, contentType?: string, profile?: string, mode?: AppHttpTransferMode): Promise<string>;
        /** Await each write. The transfer mode limits chunks to 512 KiB in bulk mode or 64 KiB in low-latency mode. The optional bulk flag overrides the mode for this call. False means the server already replied. */
        write(id: string, chunk: Uint8Array, bulk?: boolean): Promise<boolean>;
        /** Finish sending and return response metadata. Call this after all declared bytes or an early response, then read the response using the same ID. */
        finishUpload: (id: string) => Promise<AppDownload>;
        /** Read up to 64 KiB in low-latency mode or wait for 512 KiB or EOF in bulk mode. The optional bulk flag overrides the mode for this call. Only one pending read. Null marks EOF. */
        read: (id: string, bulk?: boolean) => Promise<Uint8Array | null>;
        /** Open a WebSocket. A public destination can use an approved proxy profile. Shares the four-connection app quota with HTTP. */
        openSocket: (url: string, profile?: string, redirect?: "error") => Promise<string>;
        /** Receive the next text or binary message. One pending read per socket. Null means the peer closed normally. */
        readSocket: (id: string) => Promise<AppSocketMessage | null>;
        /** Send one UTF-8 or binary message of at most 64 KiB, awaiting completion before sending another. */
        writeSocket(id: string, message: AppSocketMessage): Promise<void>;
        /** Cancel an open transfer or disconnect a WebSocket. */
        cancel: (id: string) => Promise<void>;
    };
    /** Access user-selected files and folders from the main app window. */
    files: {
        /** Share only the selected paths, without authorizing content access. */
        pickPaths: (options?: {
            extensions?: string[];
            multiple?: boolean;
        }) => Promise<string[] | null>;
        /** Open a native picker for scoped reading or editing. Close each returned ID when done. */
        select: (access: "read" | "edit", options?: {
            extensions?: string[];
            multiple?: boolean;
        }) => Promise<{
            id: string;
            name: string;
        }[] | null>;
        /** Replace up to 64 KiB on an explicitly editable handle. Returns false on denial or failure. */
        writeSelected: (id: string, bytes: Uint8Array) => Promise<boolean>;
        /** Choose one file for reading. Cancellation returns null. */
        pick: () => Promise<{
            id: string;
            name: string;
        } | null>;
        /** Read up to 64 KiB by byte offset. An empty result marks EOF. Allow one read in flight per file. */
        read(id: string, offset: number, length: number): Promise<Uint8Array>;
        /** Release an opened file or folder. Navigation, app exit and Core settings also revoke access. */
        close: (id: string) => Promise<void>;
        /**
         * Export up to 64 KiB to one new file chosen by the user in a separate save dialog.
         * Returns the display name after success, or null on dismissal or throttling.
         * Existing files are preserved. No file path or reusable write grant is returned.
         */
        save(bytes: Uint8Array): Promise<{
            name: string;
        } | null>;
        /**
         * Replace the contents of an existing file after native selection and a separate confirmation.
         * Both the file and its new contents are limited to 64 KiB. No reusable write grant is created.
         * Returns the display name after success, or null on dismissal or throttling.
         * An I/O error during the in-place write can leave partial contents.
         */
        replace(bytes: Uint8Array): Promise<{
            name: string;
        } | null>;
        /** Open a separate native folder picker for read access to one directory for this document. */
        pickFolder(): Promise<{
            id: string;
            name: string;
        } | null>;
        /**
         * Choose a directory for writes, then confirm the separate write grant.
         * Only one writable folder is held by the current main document. Returns null on dismissal or throttling.
         */
        pickWritableFolder(): Promise<{
            id: string;
            name: string;
        } | null>;
        /**
         * Ask the user for read or write access to one exact absolute directory in a native confirmation.
         * Uses the same document-scoped grants and rate limit as the folder pickers.
         * Returns null on dismissal or throttling. Throws for an invalid path or an unavailable approved directory.
         */
        requestFolder(directory: string, access: "read" | "write"): Promise<{
            id: string;
            name: string;
        } | null>;
        /**
         * Ask for filesystem-wide read access for this main document on Windows.
         * Returns a grant ID, or null on dismissal or throttling. Pass the ID to close() to release it.
         */
        requestFilesystemRead(): Promise<string | null>;
        /** List a directory by absolute Windows drive path using a filesystem read grant. Pass nextOffset while truncated. */
        listFilesystem(id: string, directory: string, offset?: number): Promise<AppFolderListing>;
        /** Read up to 64 KiB from an absolute Windows drive path using a filesystem read grant. */
        readFilesystem(id: string, filename: string, offset: number, length: number): Promise<Uint8Array>;
        /**
         * Write up to 64 KiB to one file by slash-separated relative path under a writable folder.
         * Create refuses existing files. Replace requires an existing regular file of up to 64 KiB.
         * Replacement writes in place. An I/O error can leave partial contents.
         * Await each write before starting another. Null indicates withdrawal before the write was submitted.
         */
        writeInFolder(id: string, relative: string, bytes: Uint8Array, mode?: "create" | "replace"): Promise<{
            name: string;
        } | null>;
        /** Requires a live full read lease and independent approval in the installed main window. */
        requestFilesystemWrite(readId: string): Promise<string | null>;
        /** Create a local file or explicitly replace an existing file, up to 64 KiB. */
        writeFilesystem(id: string, filename: string, bytes: Uint8Array, mode?: "create" | "replace"): Promise<{
            name: string;
        } | null>;
        /**
         * List regular files and directories under the selected folder. Use slash-separated paths.
         * An empty path lists the root. Pass nextOffset while truncated. Enumeration order can change during edits.
         */
        listFolder(id: string, relative?: string, offset?: number): Promise<AppFolderListing>;
        /** Read up to 64 KiB from a file at a slash-separated relative path. One folder operation at a time. */
        readInFolder(id: string, relative: string, offset: number, length: number): Promise<Uint8Array>;
    };
    /** Subscribe to button or custom click actions from this app's live cards. Call the returned function to unsubscribe. */
    onNotificationAction: (listener: (action: NotificationAction) => void) => () => void;
};

type AppWindows = typeof snapApp.windows;

type BasicWindows = Pick<AppWindows, "openChild" | "closeChild" | "close">;

export type SnapApp = Omit<typeof snapApp, "windows" | "onBeforeStop"> & {
    onBeforeStop?: typeof snapApp.onBeforeStop;
    windows: BasicWindows & Partial<Omit<AppWindows, keyof BasicWindows>>;
};

declare const snapBackground: {
    /** Send a notification using the app's permanent notification grant and shared quota. */
    notify: (payload: NotificationPayload) => Promise<AppReply>;
    /** Write to the system clipboard using the app's live background grant and Core consent. */
    clipboard: {
        writeText: (value: string) => Promise<boolean>;
        writePng: (value: Uint8Array) => Promise<boolean>;
    };
    /** Access the same bounded private data as the app window. */
    data: AppPrivateData;
    /** Use the same private SQLite databases as the app window. Await writes before finishing. */
    database: AppSqlStorage;
    /** Identify the scheduled wake. Returns null during a continuous service run. */
    timer: () => Promise<AppTimer | null>;
    /** End the current service run or scheduled wake after awaiting SDK operations. */
    finish: () => void;
};

export type SnapBackground = typeof snapBackground;

declare global {
    interface Window {
        readonly snapApp: SnapApp;
        readonly snapBackground?: SnapBackground;
    }
}
