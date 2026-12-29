import { readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const IMPORT_LINE = /^import\s+(?:\{[\s\S]*?\}\s+from\s+)?["']([^"']+)["'];?\s*$/gmu;

export async function bundleContentScript(extensionRoot, outputFile) {
  const entry = resolve(extensionRoot, "src/content.js");
  const modules = new Map();
  await collectModules(entry, modules);
  const ordered = topologicalSort(modules);
  const body = ordered.map((module) => transformModule(module.source, module.file)).join("\n\n");
  const output = [
    "/* Bundled classic content script. Chrome content scripts cannot use ES module imports. */",
    "(() => {",
    '"use strict";',
    body,
    "})();",
    ""
  ].join("\n");

  if (/^\s*(?:import|export)\b/mu.test(output)) {
    throw new Error("Bundled content script still contains import or export syntax.");
  }

  if (outputFile) await writeFile(outputFile, output);
  return output;
}

async function collectModules(file, modules) {
  const resolved = resolve(file);
  if (modules.has(resolved)) return;
  const source = await readFile(resolved, "utf8");
  const imports = [];
  for (const match of source.matchAll(IMPORT_LINE)) {
    if (!match[1].startsWith(".")) {
      throw new Error(`Content script import must be relative: ${match[1]} in ${resolved}`);
    }
    imports.push(resolve(dirname(resolved), match[1]));
  }
  modules.set(resolved, { file: resolved, source, imports });
  for (const dependency of imports) await collectModules(dependency, modules);
}

function topologicalSort(modules) {
  const visited = new Set();
  const visiting = new Set();
  const ordered = [];

  function visit(file) {
    if (visited.has(file)) return;
    if (visiting.has(file)) throw new Error(`Circular content script import at ${file}`);
    visiting.add(file);
    const module = modules.get(file);
    for (const dependency of module.imports) visit(dependency);
    visiting.delete(file);
    visited.add(file);
    ordered.push(module);
  }

  for (const file of modules.keys()) visit(file);
  return ordered;
}

function transformModule(source, file) {
  const withoutImports = source.replace(IMPORT_LINE, "").trim();
  if (/^\s*import\b/mu.test(withoutImports) || /^\s*export\b/mu.test(withoutImports.replace(/^export\s+/gmu, ""))) {
    throw new Error(`Unsupported module syntax in ${file}`);
  }
  const classic = withoutImports
    .replace(/^export\s+async\s+function\b/gmu, "async function")
    .replace(/^export\s+function\b/gmu, "function")
    .replace(/^export\s+const\b/gmu, "const")
    .replace(/^export\s+let\b/gmu, "let")
    .replace(/^export\s+class\b/gmu, "class")
    .replace(/^export\s*\{[^}]*\}\s*;?\s*$/gmu, "");
  if (/^\s*export\b/mu.test(classic)) {
    throw new Error(`Could not convert exports in ${file}`);
  }
  return `// ${file.split("/extension/").at(-1) || file}\n${classic}`;
}

const invokedDirectly = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]);
if (invokedDirectly) {
  const root = fileURLToPath(new URL("../", import.meta.url));
  const outputFile = join(root, "dist/src/content.js");
  const output = await bundleContentScript(join(root, "extension"), outputFile);
  process.stdout.write(`Bundled content script (${output.length} bytes) to ${outputFile}\n`);
}
