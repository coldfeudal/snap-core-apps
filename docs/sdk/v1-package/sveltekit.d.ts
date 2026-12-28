export function snapKit(options: {
  build: typeof import("esbuild").build;
  out?: string;
}): import("@sveltejs/kit").Adapter;
