// Generated from the Snap Core app contract and preload.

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
};

declare const buttonVariants: readonly ["primary", "secondary", "ghost"];

export type AppDownload = {
    id: string;
    status: number;
    contentType?: string;
};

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

export type AppCapability = "notifications" | "alerts" | "background" | "internet";

export type AppProxyProfileStatus = "pending" | "approved" | "denied";

export type AppBackground = {
    entry: string;
    intervalMinutes: number;
};

export type AppManifest = {
    schemaVersion: 1;
    id: string;
    name: string;
    version: string;
    entry: string;
    coreApi: {
        min: number;
        max: number;
    };
    capabilities: AppCapability[];
    background?: AppBackground;
};

export type NotificationPayload = {
    title: string;
    body?: string;
    clickAction?: string;
    actions?: {
        id: string;
        label: string;
        variant?: typeof buttonVariants[number];
    }[];
};

export type AppDialogRequest = {
    html: string;
    actions: NonNullable<NotificationPayload["actions"]>;
};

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

declare const snapApp: {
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
     * Request a declared capability. Resolves true for an active or newly approved grant.
     * Temporary grants expire when the main window closes. Core rate-limits repeated prompts.
     */
    requestPermission: (capability: AppCapability) => Promise<boolean>;
    /** Desktop actions with one-time consent in the app's focused main window. */
    desktop: {
        /** Read up to 64 KiB of plain text. Returns null on denial, if throttled, or if the text is too large. */
        readClipboardText: () => Promise<string | null>;
        /** Replace the clipboard with up to 64 KiB of nonempty UTF-8 text. Returns false on denial or invalid input. */
        writeClipboardText: (text: string) => Promise<boolean>;
        /** Show a web destination for confirmation and open it in the external browser. Accepts HTTP(S) URLs without credentials. */
        openWebLink: (url: string) => Promise<boolean>;
        /** Let the user select a text file, image or PDF to open in their default desktop application. Returns only success. */
        openDocument: () => Promise<boolean>;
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
    /** Manage HTML child windows owned by this app. */
    windows: {
        /**
         * Open or focus a bundled HTML page from the focused main app window.
         * Pass a package-relative path. Concurrent requests for the same page share one window.
         * Resolves false if the request is invalid or the app already owns four child windows.
         */
        openChild: (entry: string) => Promise<boolean>;
        /** Close the calling child window. Calling this from the main window has no effect. */
        closeChild: () => void;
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
    data: AppPrivateData;
    /** Use the installed or development profile's private SQLite database. One operation at a time per profile. */
    database: AppSqlDatabase;
    /** Query a PostgreSQL connection approved in this app's settings. Requires the internet grant. */
    postgres: {
        /**
         * Execute one statement using PostgreSQL parameters ($1, $2, etc.).
         * Available in the app's main window. The profile chooses the credentials and read or write access.
         * Results are text or null in column order. Await the result before starting another query.
         */
        query: (profile: string, sql: string, parameters?: AppPostgresValue[]) => Promise<AppPostgresResult>;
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
        /** Wait for the next URI, including a link that cold-started the app. One pending read per app. Returns null without a grant or on loss of the last grant. Treat the URI as untrusted input. */
        next: () => Promise<string | null>;
    };
    /** Open HTTP(S) transfers and WebSockets from the app's main window with the user's internet grant. Local addresses also need exact origin approval in app settings. */
    internet: {
        /** Propose a named route for one HTTP(S) origin. The user supplies its proxy in app settings. Repeat the same proposal to read its status. */
        proposeProxy: (name: string, origin: string) => Promise<AppProxyProfileStatus>;
        /** Open a GET and return response metadata. An optional approved proxy profile scopes the request and all its redirects to the approved origin. Up to four open transfers per app. */
        open: (url: string, profile?: string) => Promise<AppDownload>;
        /** Start a POST, PUT or PATCH with a known body size of up to 64 MiB and an optional approved proxy profile. Returns a transfer ID. Core does not follow upload redirects. */
        openUpload: (url: string, method: "POST" | "PUT" | "PATCH", size: number, contentType?: string, profile?: string) => Promise<string>;
        /** Write 1–64 KiB (up to 512 KiB with bulk = true). Await each write. False means the server already replied. */
        write(id: string, chunk: Uint8Array, bulk?: boolean): Promise<boolean>;
        /** Finish sending and return response metadata. Call this after all declared bytes or an early response, then read the response using the same ID. */
        finishUpload: (id: string) => Promise<AppDownload>;
        /** Read up to 64 KiB, or wait for 512 KiB or end of body with bulk = true. Only one pending read. Null marks end of the response. */
        read: (id: string, bulk?: boolean) => Promise<Uint8Array | null>;
        /** Open a WebSocket. A public destination can use an approved proxy profile. Shares the four-connection app quota with HTTP. */
        openSocket: (url: string, profile?: string) => Promise<string>;
        /** Receive the next text or binary message. One pending read per socket. Null means the peer closed normally. */
        readSocket: (id: string) => Promise<AppSocketMessage | null>;
        /** Send one UTF-8 or binary message of at most 64 KiB, awaiting completion before sending another. */
        writeSocket(id: string, message: AppSocketMessage): Promise<void>;
        /** Cancel an open transfer or disconnect a WebSocket. */
        cancel: (id: string) => Promise<void>;
    };
    /** Access user-selected files and folders from the main app window. */
    files: {
        /**
         * Open the Core-owned native file picker from the focused app window.
         * Core returns an opaque ID and display name. Cancellation, a pending picker or throttling return null.
         */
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
        /** List a directory by absolute Windows drive path using a filesystem read grant. Scans at most 129 entries. */
        listFilesystem(id: string, directory: string): Promise<AppFolderListing>;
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
        /**
         * List regular files and directories under the selected folder. Use slash-separated paths.
         * An empty path lists the root. Scans at most 128 entries plus one to detect truncation.
         */
        listFolder(id: string, relative?: string): Promise<AppFolderListing>;
        /** Read up to 64 KiB from a file at a slash-separated relative path. One folder operation at a time. */
        readInFolder(id: string, relative: string, offset: number, length: number): Promise<Uint8Array>;
    };
    /** Subscribe to button or custom click actions from this app's live cards. Call the returned function to unsubscribe. */
    onNotificationAction: (listener: (action: NotificationAction) => void) => () => void;
};

export type SnapApp = typeof snapApp;

declare const snapBackground: {
    /** Send a notification using the app's permanent notification grant and shared quota. */
    notify: (payload: NotificationPayload) => Promise<AppReply>;
    /** Access the same bounded private data as the app window. */
    data: AppPrivateData;
    /** Use the same private SQLite database as the app window. Await writes before finishing the wake. */
    database: AppSqlDatabase;
    /** End the current wake. Await pending SDK operations before calling this. */
    finish: () => void;
};

export type SnapBackground = typeof snapBackground;

declare global {
    interface Window {
        readonly snapApp: SnapApp;
        readonly snapBackground?: SnapBackground;
    }
}
