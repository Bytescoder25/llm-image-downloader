import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_RETRIES,
  ORGANIZATION_MODES
} from "./constants.js";
import { sanitizePath } from "./sanitize.js";

export const DEFAULT_SETTINGS = Object.freeze({
  organizationMode: ORGANIZATION_MODES.FLAT,
  filenameTemplate: "{index}-{prompt}",
  delayMs: DEFAULT_DELAY_MS,
  maxRetries: DEFAULT_MAX_RETRIES,
  includeCsv: true,
  includeManifest: true,
  preserveOriginalFormat: true
});

export function normalizeSettings(input = {}) {
  const merged = { ...DEFAULT_SETTINGS, ...input };
  const allowedModes = new Set(Object.values(ORGANIZATION_MODES));
  merged.organizationMode = allowedModes.has(merged.organizationMode)
    ? merged.organizationMode
    : DEFAULT_SETTINGS.organizationMode;
  merged.filenameTemplate = String(merged.filenameTemplate || DEFAULT_SETTINGS.filenameTemplate).trim()
    || DEFAULT_SETTINGS.filenameTemplate;
  merged.delayMs = clampNumber(merged.delayMs, 0, 10000, DEFAULT_SETTINGS.delayMs);
  merged.maxRetries = clampNumber(merged.maxRetries, 0, 5, DEFAULT_SETTINGS.maxRetries);
  merged.includeCsv = Boolean(merged.includeCsv);
  merged.includeManifest = merged.includeManifest !== false;
  merged.preserveOriginalFormat = true;
  merged.exportFolderHint = sanitizePath(merged.exportFolderHint || "ChatGPT-Image-Export", "ChatGPT-Image-Export");
  return merged;
}

function clampNumber(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}
