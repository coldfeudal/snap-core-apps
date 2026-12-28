import type { SnapApp } from "./index.js";
type Remote<T> = T extends (...args: infer A) => infer R ? (...args: A) => Promise<Awaited<R>>
  : T extends object ? { [K in keyof T]: Remote<T[K]> } : never;
type TranslationActions = Pick<SnapApp["translations"], "load" | "entries" | "initialLocale" | "currentLocale">;
type ActionSDK = Omit<Remote<SnapApp>, "database" | "translations" | "launchReason" | "tray" | "backend" | "onNotificationAction"> & {
  readonly launchReason: SnapApp["launchReason"];
  database: SnapApp["database"];
  translations: TranslationActions;
  tray: Omit<Remote<SnapApp["tray"]>, "onAction">;
  backend: Omit<Remote<SnapApp["backend"]>, "onEvent">;
};
export type FetchHandler = (request: Request, snap: ActionSDK) => Response | Promise<Response>;
export function getSnap(): ActionSDK;
export function snapDev(options?: { refreshServer?: boolean }): import("vite").Plugin;
export function createSnapDevMiddleware(options?: { https?: boolean }): {
  middleware(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse, next: () => void): Promise<void>;
  close(): void;
};
