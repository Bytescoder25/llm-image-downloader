import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { bundleContentScript } from "./bundle-content.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const source = join(root, "extension");
const dist = join(root, "dist");

const icons = spawnSync(process.execPath, [join(root, "scripts/make-icons.mjs")], {
  cwd: root,
  stdio: "inherit"
});
if (icons.status !== 0) process.exit(icons.status ?? 1);

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });
await cp(source, dist, { recursive: true });
await bundleContentScript(source, join(dist, "src/content.js"));

const manifestPath = join(dist, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
for (const entry of manifest.content_scripts || []) delete entry.type;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

console.log(`Built unpacked extension at ${dist}`);
