import { mkdir, rm } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const releaseDir = join(root, "release");
const zipPath = join(releaseDir, "chatgpt-image-manager.zip");

const build = spawnSync(process.execPath, [join(root, "scripts/build.mjs")], {
  cwd: root,
  stdio: "inherit"
});
if (build.status !== 0) process.exit(build.status ?? 1);

await mkdir(releaseDir, { recursive: true });
await rm(zipPath, { force: true });

const zip = spawnSync("zip", ["-r", zipPath, "."], {
  cwd: dist,
  stdio: "inherit"
});
if (zip.status !== 0) {
  console.error("The zip command is required to package a release archive.");
  process.exit(zip.status ?? 1);
}

console.log(`Packaged ${zipPath}`);
