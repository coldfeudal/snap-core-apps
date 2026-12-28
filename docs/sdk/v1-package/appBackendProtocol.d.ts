export declare const APP_BACKEND_CALL = "snap-app:backend-call";
export declare const APP_BACKEND_EVENT = "snap-app:backend-event";
export declare const BACKEND_CONNECT = "snap-backend:connect:v1";
export declare const BACKEND_HTTP_CONNECT = "snap-backend:http-port:v1";
export declare const MAX_BACKEND_CALLS = 16;
export declare const MAX_BACKEND_VALUE_BYTES: number;
export type BackendValue = null | boolean | number | string | BackendValue[] | {
    [key: string]: BackendValue;
};
export type BackendRequest = {
    type: "call";
    id: number;
    method: string;
    value: BackendValue;
};
export type BackendMessage = {
    type: "ready";
} | {
    type: "http-ready";
} | {
    type: "result";
    id: number;
    value: BackendValue;
} | {
    type: "failure";
    id: number;
} | {
    type: "event";
    name: string;
    value: BackendValue;
};
export declare function validBackendName(name: unknown): name is string;
export declare function validBackendValue(value: unknown): value is BackendValue;
