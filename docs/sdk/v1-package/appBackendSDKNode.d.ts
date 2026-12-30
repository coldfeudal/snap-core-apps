import type { BackendContract, EventValue, MethodInput, MethodOutput } from "./appBackendSDKContract.js";
export { defineBackendContract } from "./appBackendSDKContract.js";
export type { Guard } from "./appBackendSDKContract.js";
type Handlers<C extends BackendContract> = {
    [M in keyof C["methods"]]: (value: MethodInput<C, M>) => MethodOutput<C, M> | Promise<MethodOutput<C, M>>;
};
type WebAppServer = {
    readonly listening: boolean;
    emit(event: string, ...args: unknown[]): boolean;
};
type StopHandler = (reason: "stop" | "update" | "remove", seconds: number) => void | Promise<void>;
export declare function onBeforeStop(handler: StopHandler): () => void;
/** Attach a Node HTTP server to Core's private transport. Leave it unbound and do not call listen(). */
export declare function serveWebApp(httpServer: WebAppServer): void;
/** Register the signed backend's operations on one private Core channel. Call once at startup. */
export declare function serveBackend<C extends BackendContract>(contract: C, handlers: Handlers<C>): {
    /** Publish a validated event to this app's windows. Returns false if the channel is closed. */
    emit<E extends keyof C["events"] & string>(name: E, value: EventValue<C, E>): boolean;
};
