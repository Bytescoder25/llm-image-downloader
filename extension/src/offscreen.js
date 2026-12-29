import { MSG, fail, ok } from "./shared/messages.js";
import { getExportBlob } from "./shared/idb.js";
import { ZipBuilder } from "./shared/zip.js";
import { buildManifest, buildManifestCsv } from "./shared/manifest.js";

let currentObjectUrl = "";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "offscreen") return undefined;
  handleMessage(message)
    .then((payload) => sendResponse(ok(payload)))
    .catch((error) => sendResponse(fail(error, "offscreen_error")));
  return true;
});

async function handleMessage(message) {
  switch (message?.type) {
    case MSG.OFFSCREEN_BUILD_ZIP:
      return buildZip(message.payload);
    case MSG.OFFSCREEN_REVOKE_ZIP:
      revokeCurrentUrl();
      return { revoked: true };
    default:
      throw new Error(`Unknown offscreen message: ${message?.type || "missing"}`);
  }
}

async function buildZip(payload = {}) {
  const job = payload.job;
  const plan = payload.plan;
  if (!job?.id || !Array.isArray(payload.files)) {
    throw new Error("ZIP build payload is incomplete.");
  }

  const zip = new ZipBuilder();
  for (const file of payload.files) {
    const record = await getExportBlob(job.id, file.id);
    if (!record?.bytes) {
      throw new Error(`Missing downloaded bytes for ${file.zipPath || file.id}.`);
    }
    zip.addFile(file.zipPath, record.bytes);
  }

  const manifest = buildManifest(job, plan);
  if (payload.includeManifest !== false) {
    zip.addFile("manifest.json", `${JSON.stringify(manifest, null, 2)}\n`);
  }
  if (payload.includeCsv) {
    zip.addFile("manifest.csv", `${buildManifestCsv(manifest)}\n`);
  }

  revokeCurrentUrl();
  const blob = new Blob([zip.toUint8Array()], { type: "application/zip" });
  currentObjectUrl = URL.createObjectURL(blob);
  return {
    objectUrl: currentObjectUrl,
    byteLength: blob.size,
    entryCount: zip.entries.length
  };
}

function revokeCurrentUrl() {
  if (!currentObjectUrl) return;
  URL.revokeObjectURL(currentObjectUrl);
  currentObjectUrl = "";
}
