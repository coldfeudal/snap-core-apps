// Generated from the Snap Core app contract and preload.

declare const buttonVariants: readonly ["primary", "secondary", "ghost"];

export type AppCapability = "notifications" | "alerts";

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
    code: "UNKNOWN_SENDER" | "INVALID_REQUEST" | "INCOMPATIBLE_API" | "UNSUPPORTED_METHOD" | "CAPABILITY_NOT_REQUESTED" | "INVALID_NOTIFICATION" | "PERMISSION_DENIED" | "RATE_LIMITED";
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
    /** Validate a notification request or send a card with the app's notification grant. */
    call: (request: AppRequest) => Promise<AppReply>;
    /** Show a Core-owned plain-text dialog with the app's alerts grant. */
    alert: (message: string) => Promise<boolean>;
    /** Request a declared capability. A temporary grant lasts until the main app window closes. */
    requestPermission: (capability: AppCapability) => Promise<boolean>;
    /** Manage HTML child windows owned by this app. */
    windows: {
        /** Open or focus a bundled HTML page from the focused main app window. */
        openChild: (entry: string) => Promise<boolean>;
        /** Close the calling child window. */
        closeChild: () => void;
    };
    /** Render a native service-window dropdown for the focused app window. */
    dropdown: {
        /** Resolve with the chosen value or null on dismissal. */
        open: (request: DropdownRequest) => Promise<string | null>;
        /** Dismiss the dropdown opened by this window. */
        close: () => Promise<void>;
    };
    /** Read or write private persistent string values for the installed app. */
    data: {
        /** Read a value or return null if the key is absent. */
        get: (key: string) => Promise<string | null>;
        /** Store or replace a value. */
        set: (key: string, value: string) => Promise<void>;
        /** Delete a stored value. */
        remove: (key: string) => Promise<void>;
    };
    /** Subscribe to actions from this app's live notification cards and return an unsubscribe function. */
    onNotificationAction: (listener: (action: NotificationAction) => void) => () => void;
};

export type SnapApp = typeof snapApp;

declare global {
    interface Window {
        readonly snapApp: SnapApp;
    }
}
