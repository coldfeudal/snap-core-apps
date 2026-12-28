import { cp, lstat, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const source = fileURLToPath(new URL("./starter/", import.meta.url));
const sdk = fileURLToPath(new URL("../docs/sdk/v1-package/", import.meta.url));
const json = value => JSON.stringify(value, null, 2) + "\n";

export async function init(target, { existing, id, dryRun }) {
  const root = resolve(target);
  const output = existing ? join(root, "snap") : root;
  if (existing) {
    if (!(await stat(root)).isDirectory()) throw new Error("Choose an existing project directory.");
    const names = await readdir(root);
    if (names.some(name => ["snapp.json", "snap.json"].includes(name.toLowerCase()))) {
      throw new Error("This project already has a manifest. Run snapp doctor on its built app directory.");
    }
  }
  const inferred = basename(root).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const appId = id ?? (/^[a-z]/.test(inferred) ? inferred : "snap-starter");
  if (appId.length > 63 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(appId)
      || appId === "localhost" || appId.endsWith("-localhost") || Object.hasOwn(Object.prototype, appId)) {
    throw new Error("Pass --id with up to 63 lowercase letters, digits and internal hyphens, starting with a letter.");
  }
  const manifest = JSON.parse(await readFile(join(source, "snapp.json"), "utf8"));
  manifest.id = appId;
  manifest.name = appId.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");

  const files = {
    "snapp.json": json(manifest),
    "README.md": existing
      ? "# Snap Core integration\n\nUse snapp.json as the manifest for your build output.\n\n"
        + "See the [migration guide](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/migrate.md) "
        + "and [automation checklist](https://github.com/coldfeudal/snap-core-apps/blob/main/docs/agent.md).\n"
      : await readFile(new URL("../docs/start.md", import.meta.url), "utf8"),
    "window.d.ts": 'import type {} from "./sdk/window.js";\n',
  };
  if (!existing) {
    files["package.json"] = json({ name: appId, private: true, type: "module", scripts: { check: "snapp doctor web" } });
    files[".gitignore"] = "node_modules/\n*.pem\n*.snapp\n";
    files["jsconfig.json"] = json({
      compilerOptions: { checkJs: true, strict: true, noEmit: true, types: [], module: "NodeNext", target: "ES2022" },
      include: ["window.d.ts", "web/**/*.js", "web/**/*.mjs"],
    });
    for (const file of ["app.js", "index.html"]) files["web/" + file] = await readFile(join(source, file));
    files["web/snapp.json"] = files["snapp.json"];
    delete files["snapp.json"];
  }
  const contents = [...Object.keys(files), "sdk/"];
  if (await lstat(output).then(() => true, error => {
    if (error.code === "ENOENT") return false;
    throw error;
  })) {
    throw new Error("Refusing to overwrite " + output + ". Choose a new directory or use --existing in the project root.");
  }
  console.log((dryRun ? "Would create " : "Creating ") + output + " (" + appId + ")\n" + contents.join("\n"));
  if (dryRun) return;
  await mkdir(output);
  if (!existing) await mkdir(join(output, "web"));
  for (const [file, content] of Object.entries(files)) await writeFile(join(output, file), content, { flag: "wx" });
  await cp(sdk, join(output, "sdk"), { recursive: true, force: false, errorOnExist: true });
  console.log(existing
    ? "Copy snap/snapp.json into your build output after each build. Run snapp doctor <output-directory>."
    : "Open web/index.html in Snap Core > Settings > App development. Run snapp doctor web from your project.");
}
