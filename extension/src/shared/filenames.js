import { ORGANIZATION_MODES } from "./constants.js";
import { sanitizePathSegment, slugText, uniqueName } from "./sanitize.js";

export function formatDateParts(now = new Date()) {
  const pad = (value) => String(value).padStart(2, "0");
  return {
    date: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
    time: `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`,
    iso: now.toISOString()
  };
}

export function exportArchiveName(now = new Date()) {
  return `ChatGPT-Image-Export-${formatDateParts(now).date}.zip`;
}

export function buildExportPlan(items, settings, options = {}) {
  const usedPaths = new Set();
  const mappingAvailable = items.some((item) => item.mappingReliable && item.conversationTitle);
  const requestedMode = settings.organizationMode;
  const effectiveMode = requestedMode === ORGANIZATION_MODES.CONVERSATION && !mappingAvailable
    ? ORGANIZATION_MODES.FLAT
    : requestedMode;

  const planned = items.map((item, index) => {
    const oneBasedIndex = index + 1;
    const extension = item.extension || "bin";
    const folder = folderForItem(item, effectiveMode, mappingAvailable);
    const filename = uniqueName(
      `${renderFilename(settings.filenameTemplate, item, oneBasedIndex)}.${extension}`,
      usedPathsForFolder(usedPaths, folder)
    );
    const zipPath = folder ? `${folder}/${filename}` : filename;
    usedPaths.add(zipPath.toLowerCase());
    return {
      ...item,
      exportIndex: oneBasedIndex,
      folder,
      filename,
      zipPath,
      organizationMode: effectiveMode
    };
  });

  return {
    items: planned,
    requestedMode,
    effectiveMode,
    mappingAvailable,
    fallbackUsed: requestedMode === ORGANIZATION_MODES.CONVERSATION && !mappingAvailable,
    fallbackReason: requestedMode === ORGANIZATION_MODES.CONVERSATION && !mappingAvailable
      ? "Conversation folders were requested, but no image had a reliable source conversation. Files were placed in one Images folder."
      : "",
    archiveName: options.archiveName || exportArchiveName(options.now)
  };
}

export function folderForItem(item, mode, mappingAvailable) {
  if (mode === ORGANIZATION_MODES.DATE) {
    const date = dateFolder(item.createdAt);
    return `By-Date/${date}`;
  }

  if (mode === ORGANIZATION_MODES.CONVERSATION && mappingAvailable) {
    if (item.mappingReliable && item.conversationTitle) {
      return sanitizePathSegment(`Conversation - ${item.conversationTitle}`, "Conversation");
    }
    return "Unmapped";
  }

  return "Images";
}

export function renderFilename(template, item, oneBasedIndex) {
  const parts = formatDateParts();
  const values = {
    date: parts.date,
    time: parts.time,
    index: String(oneBasedIndex).padStart(3, "0"),
    prompt: slugText(item.prompt || item.alt || "chatgpt-image", 60, "chatgpt-image"),
    conversation: slugText(item.conversationTitle || "unmapped", 60, "unmapped"),
    imageId: sanitizePathSegment(item.id || `image-${oneBasedIndex}`, `image-${oneBasedIndex}`)
  };

  const rendered = String(template || "{index}").replace(/\{([a-zA-Z0-9_]+)\}/gu, (_, key) => {
    return Object.prototype.hasOwnProperty.call(values, key) ? values[key] : "";
  });
  return sanitizePathSegment(rendered, values.index);
}

function dateFolder(createdAt) {
  if (!createdAt) return "Unknown-Date";
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return "Unknown-Date";
  return formatDateParts(date).date;
}

function usedPathsForFolder(usedPaths, folder) {
  const prefix = folder ? `${folder.toLowerCase()}/` : "";
  const names = new Set();
  for (const path of usedPaths) {
    if (!prefix) {
      if (!path.includes("/")) names.add(path);
      continue;
    }
    if (path.startsWith(prefix)) names.add(path.slice(prefix.length));
  }
  return names;
}
