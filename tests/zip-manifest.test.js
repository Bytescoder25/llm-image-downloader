import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ZipBuilder } from "../extension/src/shared/zip.js";
import { buildManifest, buildManifestCsv } from "../extension/src/shared/manifest.js";
import { sniffImageType } from "../extension/src/shared/mime.js";
import { assertExportAllowed } from "../extension/src/shared/entitlements.js";

test("ZIP archives keep Unicode folders and a readable manifest", async () => {
  const zip = new ZipBuilder();
  zip.addFile("Conversation - बाज़ार/image-001.png", "png-bytes");
  zip.addFile("manifest.json", "{\"ok\":true}\n");
  const bytes = zip.toUint8Array();

  const dir = await mkdtemp(join(tmpdir(), "cim-zip-"));
  const zipPath = join(dir, "export.zip");
  await writeFile(zipPath, bytes);

  const unzip = spawnSync("unzip", ["-t", zipPath], { encoding: "utf8" });
  assert.equal(unzip.status, 0, unzip.stderr || unzip.stdout);

  const extracted = spawnSync("unzip", ["-p", zipPath, "manifest.json"], { encoding: "utf8" });
  assert.equal(extracted.status, 0);
  assert.match(extracted.stdout, /"ok":true/);
});

test("manifest omits credentials and records mapping honestly", () => {
  const manifest = buildManifest({
    total: 1,
    completed: 1,
    failed: 0,
    skipped: 0,
    results: [{
      id: "img-1",
      filename: "001.png",
      zipPath: "Images/001.png",
      status: "downloaded",
      mappingReliable: false,
      conversationTitle: "Should not be guessed",
      prompt: "A poster"
    }]
  }, {
    archiveName: "ChatGPT-Image-Export-2026-12-29.zip",
    requestedMode: "conversation",
    effectiveMode: "flat",
    mappingAvailable: false,
    fallbackUsed: true,
    fallbackReason: "No reliable mapping"
  });

  assert.equal(manifest.items[0].conversationTitle, "");
  assert.equal(manifest.items[0].mappingReliable, false);
  assert.equal(JSON.stringify(manifest).includes("accessToken"), false);
  assert.match(buildManifestCsv(manifest), /mapping_reliable/);
});

test("MIME sniffing preserves original formats", () => {
  const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(sniffImageType(png).extension, "png");
  const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(sniffImageType(jpeg).extension, "jpg");
});

test("development exports have no image-count limit", () => {
  assert.equal(assertExportAllowed(21, { plan: "free" }).allowed, true);
  assert.equal(assertExportAllowed(250, { plan: "free" }).allowed, true);
  assert.equal(assertExportAllowed(0, { plan: "free" }).allowed, false);
});
