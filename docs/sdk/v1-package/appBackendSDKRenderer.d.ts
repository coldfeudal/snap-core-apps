import type { BackendValue } from "./appBackendProtocol.js";
import type { BackendContract, EventValue, MethodInput, MethodOutput } from "./appBackendSDKContract.js";
export { defineBackendContract } from "./appBackendSDKContract.js";
export type { Guard } from "./appBackendSDKContract.js";
export type BackendBridge = {
    call(method: string, value: BackendValue): Promise<BackendValue>;
    onEvent(callback: (name: string, value: BackendValue) => void): () => void;
};
/** Bind typed operations to the owning window's Snap App bridge. */
export declare function connectBackend<C extends BackendContract>(contract: C, bridge: BackendBridge): {
    /** Validate the request and response. Rejects if Core has stopped the backend. */
    call<M extends keyof C["methods"] & string>(method: M, value: MethodInput<C, M>): Promise<MethodOutput<C, M>>;
    /** Receive validated events and return a function to unsubscribe. */
    on<E extends keyof C["events"] & string>(name: E, callback: (value: EventValue<C, E>) => void): () => void;
};
