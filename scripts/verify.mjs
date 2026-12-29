import { readdir, readFile, stat } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { bundleContentScript } from "./bundle-content.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const failures = [];
const FORBIDDEN = [
  "accessToken",
  "/api/auth/session",
  "/backend-api/my/recent/image_gen",
  "/backend-api/conversation/"
];

await checkManifest();
await checkRequiredFiles();
await checkJavascriptSyntax();
await checkContentScriptBundle();
await checkForbiddenApis();
runTests();

if (failures.length) {
  for (const failure of failures) console.error(`FAIL ${failure}`);
  process.exit(1);
}

console.log("Verification passed.");

async function checkManifest() {
  const manifest = JSON.parse(await readFile(join(root, "extension/manifest.json"), "utf8"));
  if (manifest.manifest_version !== 3) failures.push("manifest_version must be 3");
  for (const permission of ["downloads", "storage", "offscreen"]) {
    if (!manifest.permissions.includes(permission)) failures.push(`missing permission ${permission}`);
  }
  if (!manifest.background?.service_worker) failures.push("background service worker missing");
  if (manifest.background?.type !== "module") failures.push("background worker must use ES modules");
  for (const entry of manifest.content_scripts || []) {
    if (entry.type === "module") {
      failures.push("content scripts must be bundled as classic scripts; Chrome does not load content-script imports");
    }
  }
}

async function checkContentScriptBundle() {
  try {
    const bundled = await bundleContentScript(join(root, "extension"));
    const checked = spawnSync(process.execPath, ["--check", "-"], {
      input: bundled,
      encoding: "utf8"
    });
    if (checked.status !== 0) {
      failures.push(`bundled content script failed syntax check: ${checked.stderr.trim()}`);
    }
    if (/^\s*(?:import|export)\b/mu.test(bundled)) {
      failures.push("bundled content script still uses ES module syntax");
    }
  } catch (error) {
    failures.push(`content script bundle failed: ${error.message}`);
  }
}

async function checkRequiredFiles() {
  const required = [
    "extension/manifest.json",
    "extension/popup.html",
    "extension/options.html",
    "extension/offscreen.html",
    "extension/src/background.js",
    "extension/src/content.js",
    "extension/src/popup.js",
    "PRIVACY.md",
    "UPSTREAM.md",
    "THIRD_PARTY_NOTICES.md"
  ];
  for (const file of required) {
    try {
      await stat(join(root, file));
    } catch {
      failures.push(`missing ${file}`);
    }
  }
}

async function checkJavascriptSyntax() {
  const files = await listFiles(join(root, "extension"));
  const scripts = await listFiles(join(root, "scripts"));
  for (const file of [...files, ...scripts].filter((entry) => /\.(mjs|js)$/u.test(entry))) {
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) failures.push(`syntax error in ${relative(root, file)}: ${result.stderr.trim()}`);
  }
}

async function checkForbiddenApis() {
  const files = await listFiles(join(root, "extension"));
  for (const file of files.filter((entry) => entry.endsWith(".js"))) {
    const source = await readFile(file, "utf8");
    for (const pattern of FORBIDDEN) {
      if (source.includes(pattern)) {
        failures.push(`${relative(root, file)} contains restricted pattern ${pattern}`);
      }
    }
  }
}

function runTests() {
  const result = spawnSync(process.execPath, ["--test", "tests/sanitize.test.js", "tests/page.test.js", "tests/filenames.test.js", "tests/zip-manifest.test.js"], {
    cwd: root,
    encoding: "utf8"
  });
  if (result.status !== 0) failures.push(`unit tests failed:\n${result.stdout}\n${result.stderr}`);
}

async function listFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(path));
    else files.push(path);
  }
  return files;
}
