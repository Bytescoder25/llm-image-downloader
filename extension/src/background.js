import {
  JOB_HISTORY_LIMIT,
  JOB_STATUS,
  STORAGE_KEYS
} from "./shared/constants.js";
import { MSG, fail, ok } from "./shared/messages.js";
import { DEFAULT_SETTINGS, normalizeSettings } from "./shared/settings.js";
import {
  DEFAULT_ENTITLEMENT,
  activateLocalLicense,
  assertExportAllowed,
  normalizeEntitlement
} from "./shared/entitlements.js";
import { buildExportPlan } from "./shared/filenames.js";
import { sniffImageType } from "./shared/mime.js";
import { sha256Hex } from "./shared/hash.js";
import { base64ToBytes } from "./shared/encoding.js";
import { deleteJobBlobs, putExportBlob } from "./shared/idb.js";
import { parseChatGptPage } from "./shared/page.js";

let activeJob = null;
let pauseRequested = false;
let cancelRequested = false;
let resumeWaiter = null;

chrome.runtime.onInstalled.addListener(async () => {
  const stored = await chrome.storage.local.get([STORAGE_KEYS.SETTINGS, STORAGE_KEYS.ENTITLEMENT]);
  const patch = {};
  if (!stored.settings) patch.settings = DEFAULT_SETTINGS;
  if (!stored.entitlement) patch.entitlement = DEFAULT_ENTITLEMENT;
  if (Object.keys(patch).length) await chrome.storage.local.set(patch);
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.target === "offscreen") return undefined;
  if (message?.type === MSG.SCAN_PROGRESS) {
    broadcast({ type: MSG.SCAN_PROGRESS, payload: message.payload });
    return undefined;
  }
  handleMessage(message, sender)
    .then((payload) => sendResponse(ok(payload)))
    .catch((error) => sendResponse(fail(error, error.code || "background_error")));
  return true;
});

async function handleMessage(message) {
  switch (message?.type) {
    case MSG.GET_STATE:
      return getPublicState();
    case MSG.SAVE_SETTINGS:
      return saveSettings(message.payload);
    case MSG.START_EXPORT:
      return startExport(message.payload);
    case MSG.PAUSE_EXPORT:
      return pauseExport();
    case MSG.RESUME_EXPORT:
      return resumeExport();
    case MSG.CANCEL_EXPORT:
      return cancelExport();
    case MSG.RETRY_FAILED:
      return retryFailed(message.payload);
    case "ACTIVATE_LICENSE":
      return activateLicense(message.payload?.licenseKey);
    case "RESET_LICENSE":
      await chrome.storage.local.set({ entitlement: DEFAULT_ENTITLEMENT });
      return getPublicState();
    default:
      throw new Error(`Unknown message type: ${message?.type || "missing"}`);
  }
}

async function getPublicState() {
  const stored = await chrome.storage.local.get([
    STORAGE_KEYS.SETTINGS,
    STORAGE_KEYS.ENTITLEMENT,
    STORAGE_KEYS.JOB_HISTORY,
    "defaultsVersion"
  ]);
  let settings = normalizeSettings(stored.settings);
  if (stored.defaultsVersion !== 2) {
    settings = normalizeSettings({ ...settings, organizationMode: DEFAULT_SETTINGS.organizationMode });
    await chrome.storage.local.set({ settings, defaultsVersion: 2 });
  }
  return {
    settings,
    entitlement: normalizeEntitlement(stored.entitlement),
    activeJob: summarizeJob(activeJob),
    history: Array.isArray(stored.jobHistory) ? stored.jobHistory : []
  };
}

async function saveSettings(payload = {}) {
  const settings = normalizeSettings(payload.settings || payload);
  await chrome.storage.local.set({ settings });
  return { settings };
}

async function startExport(payload = {}) {
  if (activeJob?.status === JOB_STATUS.RUNNING || activeJob?.status === JOB_STATUS.PAUSED) {
    throw new Error("An export is already running.");
  }

  const tabId = payload.tabId;
  if (!tabId) throw new Error("No ChatGPT tab is available for this export.");

  const items = Array.isArray(payload.items) ? payload.items : [];
  const state = await getPublicState();
  const permission = assertExportAllowed(items.length, state.entitlement);
  if (!permission.allowed) {
    const error = new Error(permission.reason);
    error.code = "free_limit";
    throw error;
  }

  const settings = normalizeSettings(payload.settings || state.settings);
  const plan = buildExportPlan(items, settings);
  pauseRequested = false;
  cancelRequested = false;

  activeJob = {
    id: crypto.randomUUID(),
    tabId,
    createdAt: new Date().toISOString(),
    finishedAt: "",
    status: JOB_STATUS.RUNNING,
    scope: payload.scope || "selected",
    organizationMode: plan.effectiveMode,
    total: plan.items.length,
    completed: 0,
    failed: 0,
    skipped: 0,
    duplicateCount: 0,
    current: "Preparing export",
    cancelRequested: false,
    archiveName: plan.archiveName,
    downloadId: null,
    settings,
    plan,
    results: plan.items.map((item) => ({ ...item, status: "queued" }))
  };

  runExport(plan, settings).catch((error) => {
    if (!activeJob) return;
    activeJob.status = cancelRequested ? JOB_STATUS.CANCELLED : JOB_STATUS.FAILED;
    activeJob.current = error.message;
    activeJob.finishedAt = new Date().toISOString();
    persistHistory(activeJob);
    broadcastProgress();
  });

  broadcastProgress();
  return { activeJob: summarizeJob(activeJob) };
}

async function runExport(plan, settings) {
  const downloadedFiles = [];

  for (let index = 0; index < plan.items.length; index += 1) {
    await waitIfPaused();
    if (cancelRequested) break;

    const item = plan.items[index];
    updateJob({ current: `Downloading ${index + 1} of ${plan.items.length}` });
    activeJob.results[index].status = "downloading";
    broadcastProgress();

    try {
      const downloaded = await downloadWithRetries(item, settings);
      activeJob.results[index] = {
        ...activeJob.results[index],
        ...downloaded,
        status: "downloaded"
      };
      downloadedFiles.push({
        id: item.id,
        zipPath: item.zipPath
      });
      activeJob.completed += 1;
    } catch (error) {
      if (isCancelError(error) || cancelRequested) break;
      activeJob.failed += 1;
      activeJob.results[index] = {
        ...activeJob.results[index],
        status: "failed",
        error: error.message,
        errorCode: error.code || "fetch_failed"
      };
    }

    broadcastProgress();
    if (settings.delayMs > 0) await sleep(settings.delayMs);
  }

  if (cancelRequested) {
    markRemainingSkipped();
    activeJob.status = JOB_STATUS.CANCELLED;
    activeJob.current = "Export cancelled";
    activeJob.finishedAt = new Date().toISOString();
    await persistHistory(activeJob);
    await deleteJobBlobs(activeJob.id);
    broadcastProgress();
    return;
  }

  if (!downloadedFiles.length) {
    activeJob.status = JOB_STATUS.FAILED;
    activeJob.current = "No images could be downloaded.";
    activeJob.finishedAt = new Date().toISOString();
    await persistHistory(activeJob);
    broadcastProgress();
    return;
  }

  const refreshedPlan = refreshPlanAfterDownload(settings);
  updateJob({ current: "Building ZIP archive", plan: refreshedPlan, archiveName: refreshedPlan.archiveName });
  const zip = await buildZipArchive(
    refreshedPlan.items.map((item) => ({ id: item.id, zipPath: item.zipPath })),
    settings
  );
  const downloadId = await chrome.downloads.download({
    url: zip.objectUrl,
    filename: plan.archiveName,
    conflictAction: "uniquify",
    saveAs: true
  });

  activeJob.downloadId = downloadId;
  activeJob.status = JOB_STATUS.COMPLETED;
  activeJob.current = "Export complete";
  activeJob.finishedAt = new Date().toISOString();
  activeJob.zipBytes = zip.byteLength;
  await persistHistory(activeJob);
  await deleteJobBlobs(activeJob.id);
  await sendOffscreen({ type: MSG.OFFSCREEN_REVOKE_ZIP, target: "offscreen" }).catch(() => {});
  broadcastProgress();
}

async function downloadWithRetries(item, settings) {
  let lastError = null;
  for (let attempt = 1; attempt <= settings.maxRetries + 1; attempt += 1) {
    if (cancelRequested) throw createCancelError();
    updateJob({ current: `Attempt ${attempt} · ${item.filename}` });
    try {
      return await downloadOne(item);
    } catch (error) {
      lastError = error;
      if (attempt <= settings.maxRetries) await sleep(Math.min(4000, 500 * attempt));
    }
  }
  throw lastError || new Error("Download failed.");
}

async function downloadOne(item) {
  const payload = await fetchImageBytes(item);
  const bytes = payload.bytes;
  const sniffed = sniffImageType(bytes, payload.mimeType);
  const contentHash = await sha256Hex(bytes);
  await putExportBlob(activeJob.id, item.id, {
    bytes,
    mimeType: sniffed.mimeType,
    extension: sniffed.extension
  });

  return {
    mimeType: sniffed.mimeType,
    extension: sniffed.extension,
    contentHash,
    byteLength: bytes.length
  };
}

async function fetchImageBytes(item) {
  if (!String(item.sourceUrl || "").startsWith("blob:")) {
    try {
      return await fetchImageFromExtension(item.sourceUrl);
    } catch {
      // Fall back to the open ChatGPT tab for page-scoped URLs.
    }
  }

  const response = await sendTabMessage(activeJob.tabId, {
    type: MSG.FETCH_IMAGE,
    payload: { url: item.sourceUrl }
  });
  if (!response?.ok) {
    const error = new Error(response?.error || "The ChatGPT tab could not download this image.");
    error.code = response?.code || "fetch_failed";
    throw error;
  }
  return {
    mimeType: response.payload.mimeType,
    bytes: base64ToBytes(response.payload.bytesBase64)
  };
}

async function fetchImageFromExtension(url) {
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store"
  });
  if (!response.ok) {
    const error = new Error(`Image download failed with HTTP ${response.status}.`);
    error.code = response.status === 401 || response.status === 403
      ? "access_denied"
      : response.status === 404 || response.status === 410
        ? "expired"
        : "fetch_failed";
    throw error;
  }
  return {
    mimeType: response.headers.get("content-type") || "",
    bytes: new Uint8Array(await response.arrayBuffer())
  };
}

function refreshPlanAfterDownload(settings) {
  const downloaded = activeJob.results.filter((item) => item.status === "downloaded");
  const refreshedPlan = buildExportPlan(downloaded, settings, {
    archiveName: activeJob.plan.archiveName
  });
  const byId = new Map(refreshedPlan.items.map((item) => [item.id, item]));
  activeJob.results = activeJob.results.map((item) => {
    const planned = byId.get(item.id);
    return planned ? { ...item, ...planned, status: item.status } : item;
  });
  activeJob.plan = refreshedPlan;
  return refreshedPlan;
}

async function buildZipArchive(files, settings) {
  await ensureOffscreenDocument();
  const response = await sendOffscreen({
    type: MSG.OFFSCREEN_BUILD_ZIP,
    target: "offscreen",
    payload: {
      job: summarizeJob(activeJob, true),
      plan: activeJob.plan,
      files,
      includeManifest: settings.includeManifest,
      includeCsv: settings.includeCsv
    }
  });
  if (!response?.ok) throw new Error(response?.error || "ZIP packaging failed.");
  return response.payload;
}

async function retryFailed(payload = {}) {
  const history = (await getPublicState()).history;
  const lastJob = history.find((job) => job.failed > 0);
  const failedItems = lastJob?.results?.filter((item) => item.status === "failed" && item.sourceUrl) || [];
  if (!failedItems.length) throw new Error("No failed images are available to retry.");
  return startExport({
    tabId: payload.tabId || lastJob.tabId,
    items: failedItems,
    settings: payload.settings || lastJob.settings,
    scope: "retry-failed"
  });
}

function pauseExport() {
  if (activeJob?.status !== JOB_STATUS.RUNNING) return { activeJob: summarizeJob(activeJob) };
  pauseRequested = true;
  activeJob.status = JOB_STATUS.PAUSED;
  activeJob.current = "Paused";
  broadcastProgress();
  return { activeJob: summarizeJob(activeJob) };
}

function resumeExport() {
  if (activeJob?.status !== JOB_STATUS.PAUSED) return { activeJob: summarizeJob(activeJob) };
  pauseRequested = false;
  activeJob.status = JOB_STATUS.RUNNING;
  activeJob.current = "Resuming export";
  resumeWaiter?.();
  resumeWaiter = null;
  broadcastProgress();
  return { activeJob: summarizeJob(activeJob) };
}

async function cancelExport() {
  if (!activeJob) return { activeJob: null };
  cancelRequested = true;
  pauseRequested = false;
  activeJob.cancelRequested = true;
  activeJob.current = activeJob.status === JOB_STATUS.RUNNING || activeJob.status === JOB_STATUS.PAUSED
    ? "Stopping"
    : activeJob.current;
  resumeWaiter?.();
  resumeWaiter = null;
  broadcastProgress();
  return { activeJob: summarizeJob(activeJob) };
}

async function activateLicense(licenseKey) {
  const entitlement = activateLocalLicense(licenseKey);
  await chrome.storage.local.set({ entitlement });
  return { entitlement };
}

async function waitIfPaused() {
  while (pauseRequested && !cancelRequested) {
    await new Promise((resolve) => {
      resumeWaiter = resolve;
    });
  }
}

function markRemainingSkipped() {
  for (const result of activeJob.results) {
    if (result.status === "queued" || result.status === "downloading") {
      result.status = "skipped";
      activeJob.skipped += 1;
    }
  }
}

function updateJob(patch = {}) {
  if (activeJob) Object.assign(activeJob, patch);
  broadcastProgress();
}

function summarizeJob(job, includeResults = false) {
  if (!job) return null;
  return {
    id: job.id,
    tabId: job.tabId,
    createdAt: job.createdAt,
    finishedAt: job.finishedAt,
    status: job.status,
    scope: job.scope,
    organizationMode: job.organizationMode,
    total: job.total,
    completed: job.completed,
    failed: job.failed,
    skipped: job.skipped,
    duplicateCount: job.duplicateCount || 0,
    current: job.current,
    archiveName: job.archiveName,
    downloadId: job.downloadId,
    zipBytes: job.zipBytes || 0,
    settings: job.settings,
    plan: job.plan
      ? {
          archiveName: job.plan.archiveName,
          requestedMode: job.plan.requestedMode,
          effectiveMode: job.plan.effectiveMode,
          mappingAvailable: job.plan.mappingAvailable,
          fallbackUsed: job.plan.fallbackUsed,
          fallbackReason: job.plan.fallbackReason
        }
      : null,
    results: includeResults ? job.results : (job.results || []).slice(-30)
  };
}

async function persistHistory(job) {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.JOB_HISTORY);
  const history = Array.isArray(stored.jobHistory) ? stored.jobHistory : [];
  const summary = summarizeJob(job, true);
  await chrome.storage.local.set({
    jobHistory: [summary, ...history.filter((entry) => entry.id !== summary.id)].slice(0, JOB_HISTORY_LIMIT)
  });
}

function broadcastProgress() {
  broadcast({ type: MSG.PROGRESS, payload: { activeJob: summarizeJob(activeJob) } });
}

function broadcast(message) {
  chrome.runtime.sendMessage(message).catch(() => {});
}

async function sendTabMessage(tabId, message) {
  return chrome.tabs.sendMessage(tabId, message);
}

async function sendOffscreen(message) {
  return chrome.runtime.sendMessage(message);
}

async function ensureOffscreenDocument() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"]
  });
  if (contexts.length) return;
  await chrome.offscreen.createDocument({
    url: "offscreen.html",
    reasons: ["BLOBS"],
    justification: "Create a local ZIP download URL for exported ChatGPT images."
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createCancelError() {
  const error = new Error("Export was cancelled.");
  error.name = "AbortError";
  error.code = "cancelled";
  return error;
}

function isCancelError(error) {
  return error?.name === "AbortError" || error?.code === "cancelled";
}

export function inspectTabUrl(url) {
  return parseChatGptPage(url);
}
