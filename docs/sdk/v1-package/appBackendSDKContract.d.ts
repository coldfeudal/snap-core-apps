import type { BackendValue } from "./appBackendProtocol.js";
export type Guard<T extends BackendValue = BackendValue> = (value: unknown) => value is T;
export type BackendContract = {
    methods: Record<string, {
        request: Guard;
        response: Guard;
    }>;
    events: Record<string, Guard>;
};
type Decoded<G> = G extends Guard<infer T> ? T : never;
export type MethodInput<C extends BackendContract, M extends keyof C["methods"]> = Decoded<C["methods"][M]["request"]>;
export type MethodOutput<C extends BackendContract, M extends keyof C["methods"]> = Decoded<C["methods"][M]["response"]>;
export type EventValue<C extends BackendContract, E extends keyof C["events"]> = Decoded<C["events"][E]>;
/** Share one contract between the renderer and backend to infer and validate their messages. */
export declare function defineBackendContract<const C extends BackendContract>(contract: C): C;
export {};
