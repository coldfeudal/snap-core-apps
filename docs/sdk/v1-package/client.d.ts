export function installSnapActions(
  target?: Window & typeof globalThis,
  matches?: (url: URL, request: Request) => boolean,
  options?: { eventRoute?: string; onEventError?: (error: unknown) => void },
): () => void;
