import type { SnapApp, SnapBackground } from "./index.js";

declare global {
    interface Window {
        readonly snapApp: SnapApp;
        readonly snapBackground?: SnapBackground;
    }
}
