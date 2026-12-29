import { PRODUCT_NAME, EXTENSION_VERSION } from "./constants.js";

export function buildManifest(job, plan) {
  return {
    product: PRODUCT_NAME,
    version: EXTENSION_VERSION,
    generatedAt: new Date().toISOString(),
    archiveName: plan.archiveName,
    organization: {
      requestedMode: plan.requestedMode,
      effectiveMode: plan.effectiveMode,
      mappingAvailable: plan.mappingAvailable,
      fallbackUsed: plan.fallbackUsed,
      fallbackReason: plan.fallbackReason
    },
    counts: {
      selected: job.total,
      downloaded: job.completed,
      failed: job.failed,
      skipped: job.skipped,
      duplicates: job.duplicateCount || 0
    },
    notes: [
      "This archive was created locally in the browser.",
      "Conversation folders are used only when the source conversation could be identified from the open ChatGPT page.",
      "Authentication tokens, cookies, and request headers are not included."
    ],
    items: (job.results || []).map((item) => ({
      id: item.id || "",
      filename: item.filename || "",
      zipPath: item.zipPath || "",
      status: item.status || "",
      mimeType: item.mimeType || "",
      extension: item.extension || "",
      conversationId: item.mappingReliable ? item.conversationId || "" : "",
      conversationTitle: item.mappingReliable ? item.conversationTitle || "" : "",
      conversationUrl: item.mappingReliable ? item.conversationUrl || "" : "",
      mappingReliable: Boolean(item.mappingReliable),
      createdAt: item.createdAt || "",
      prompt: item.prompt || "",
      promptSource: item.promptSource || "",
      contentHash: item.contentHash || "",
      errorCode: item.errorCode || "",
      error: item.error || ""
    }))
  };
}

export function buildManifestCsv(manifest) {
  const header = [
    "id",
    "zip_path",
    "status",
    "mime_type",
    "conversation_title",
    "conversation_url",
    "mapping_reliable",
    "created_at",
    "prompt",
    "content_hash",
    "error"
  ];
  const rows = (manifest.items || []).map((item) => [
    item.id,
    item.zipPath,
    item.status,
    item.mimeType,
    item.conversationTitle,
    item.conversationUrl,
    item.mappingReliable ? "true" : "false",
    item.createdAt,
    item.prompt,
    item.contentHash,
    item.error
  ]);
  return [header, ...rows].map((row) => row.map(csvCell).join(",")).join("\n");
}

function csvCell(value) {
  return `"${String(value ?? "").replace(/"/gu, '""')}"`;
}
