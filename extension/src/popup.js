import { MSG } from "./shared/messages.js";
import { describePage } from "./shared/page.js";
import { exportLimitFor } from "./shared/entitlements.js";
import { DEFAULT_SETTINGS, normalizeSettings } from "./shared/settings.js";

const state = {
  tab: null,
  page: null,
  settings: DEFAULT_SETTINGS,
  entitlement: { plan: "free" },
  items: [],
  selected: new Set(),
  filterText: "",
  job: null,
  history: [],
  scanLimitations: [],
  loading: false,
  loadingCount: 0
};

const els = {
  pageStatus: document.querySelector("#pageStatus"),
  imageCount: document.querySelector("#imageCount"),
  selectedCount: document.querySelector("#selectedCount"),
  planLabel: document.querySelector("#planLabel"),
  limitLabel: document.querySelector("#limitLabel"),
  scanVisible: document.querySelector("#scanVisible"),
  scanScroll: document.querySelector("#scanScroll"),
  stopScan: document.querySelector("#stopScan"),
  selectAll: document.querySelector("#selectAll"),
  selectNone: document.querySelector("#selectNone"),
  openOptions: document.querySelector("#openOptions"),
  organizationMode: document.querySelector("#organizationMode"),
  delayMs: document.querySelector("#delayMs"),
  mappingNote: document.querySelector("#mappingNote"),
  jobPanel: document.querySelector("#jobPanel"),
  jobText: document.querySelector("#jobText"),
  progressBar: document.querySelector("#progressBar"),
  pauseJob: document.querySelector("#pauseJob"),
  resumeJob: document.querySelector("#resumeJob"),
  cancelJob: document.querySelector("#cancelJob"),
  exportSelected: document.querySelector("#exportSelected"),
  retryFailed: document.querySelector("#retryFailed"),
  filterText: document.querySelector("#filterText"),
  emptyState: document.querySelector("#emptyState"),
  imageList: document.querySelector("#imageList"),
  summaryPanel: document.querySelector("#summaryPanel")
};

const chromeApi = globalThis.chrome;
const isExtensionContext = Boolean(chromeApi?.runtime?.id && chromeApi?.tabs);

document.addEventListener("DOMContentLoaded", isExtensionContext ? init : initPreview);
els.scanVisible.addEventListener("click", () => scan("visible"));
els.scanScroll.addEventListener("click", () => scan("scroll"));
els.stopScan.addEventListener("click", stopLoading);
els.selectAll.addEventListener("click", selectAll);
els.selectNone.addEventListener("click", selectNone);
els.exportSelected.addEventListener("click", startExport);
els.retryFailed.addEventListener("click", retryFailed);
els.pauseJob.addEventListener("click", () => send(MSG.PAUSE_EXPORT));
els.resumeJob.addEventListener("click", () => send(MSG.RESUME_EXPORT));
els.cancelJob.addEventListener("click", () => send(MSG.CANCEL_EXPORT));
els.openOptions.addEventListener("click", () => {
  if (isExtensionContext) chrome.runtime.openOptionsPage();
  else window.location.href = "options.html";
});
els.organizationMode.addEventListener("change", saveQuickSettings);
els.delayMs.addEventListener("change", saveQuickSettings);
els.filterText.addEventListener("input", () => {
  state.filterText = els.filterText.value.trim().toLowerCase();
  render();
});

if (isExtensionContext) {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === MSG.PROGRESS) {
      state.job = message.payload.activeJob;
      render();
    }
    if (message?.type === MSG.SCAN_PROGRESS) {
      const found = message.payload.found || 0;
      state.loadingCount = found;
      els.imageCount.textContent = String(found);
      els.pageStatus.textContent = message.payload.stopped
        ? `Stopped · ${found} image${found === 1 ? "" : "s"} loaded`
        : `Loading · ${found} image${found === 1 ? "" : "s"} found`;
    }
  });
}

async function init() {
  state.tab = await resolveChatGptTab();
  const runtimeState = await send(MSG.GET_STATE);
  applyRuntimeState(runtimeState);
  await refreshPageStatus();
  render();
}

function initPreview() {
  state.page = {
    supported: true,
    kind: "conversation",
    mappingReliable: true,
    conversationTitle: "Preview conversation"
  };
  state.items = [
    previewItem("1", "A ceramic mug on a oak table", true),
    previewItem("2", "Evening market poster", true)
  ];
  state.selected = new Set(state.items.map((item) => item.id));
  els.organizationMode.value = state.settings.organizationMode;
  els.delayMs.value = String(state.settings.delayMs);
  els.pageStatus.textContent = "Preview mode";
  render();
}

async function resolveChatGptTab() {
  const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (isChatGptTab(active)) return active;
  const tabs = await chrome.tabs.query({ currentWindow: true });
  return tabs.find((tab) => isChatGptTab(tab)) || active || null;
}

function isChatGptTab(tab) {
  return Boolean(tab?.url && /^https:\/\/(chatgpt\.com|chat\.openai\.com)\//u.test(tab.url));
}

async function refreshPageStatus() {
  if (!state.tab?.id) {
    state.page = { supported: false, kind: "unsupported" };
    els.pageStatus.textContent = describePage(state.page);
    return;
  }

  try {
    const page = await sendTab(MSG.GET_PAGE_STATUS);
    state.page = page;
    els.pageStatus.textContent = page.signedOut
      ? "Sign in to ChatGPT, then scan."
      : describePage(page);
  } catch {
    state.page = { supported: false, kind: "unsupported" };
    els.pageStatus.textContent = "Reload the ChatGPT tab, then open this popup again.";
  }
}

async function scan(mode) {
  if (!isExtensionContext) return;
  state.loading = mode === "scroll";
  state.loadingCount = 0;
  setBusy(true, mode === "scroll" ? "Loading images" : "Scanning loaded images");
  try {
    const result = await sendTab(MSG.SCAN, {
      mode,
      delayMs: state.settings.delayMs
    });
    state.page = result.page;
    state.items = result.items || [];
    state.scanLimitations = result.limitations || [];
    state.selected = new Set(state.items.map((item) => item.id));
    const countLabel = `${state.items.length} image${state.items.length === 1 ? "" : "s"}`;
    els.pageStatus.textContent = result.stopped
      ? `Stopped · ${countLabel} loaded`
      : `${countLabel} found`;
  } catch (error) {
    els.pageStatus.textContent = error.message;
  } finally {
    state.loading = false;
    setBusy(false);
    render();
  }
}

async function stopLoading() {
  if (!state.loading) return;
  els.pageStatus.textContent = "Stopping image load";
  els.stopScan.disabled = true;
  try {
    await sendTab(MSG.STOP_SCAN);
  } catch (error) {
    els.pageStatus.textContent = error.message;
  }
}

function selectAll() {
  state.selected = new Set(filteredItems().map((item) => item.id));
  render();
}

function selectNone() {
  state.selected.clear();
  render();
}

async function startExport() {
  const items = state.items.filter((item) => state.selected.has(item.id));
  try {
    await send(MSG.START_EXPORT, {
      tabId: state.tab.id,
      items,
      settings: currentSettings(),
      scope: items.length === state.items.length ? "all-discovered" : "selected"
    });
  } catch (error) {
    els.pageStatus.textContent = error.message;
  }
}

async function retryFailed() {
  try {
    await send(MSG.RETRY_FAILED, {
      tabId: state.tab?.id,
      settings: currentSettings()
    });
  } catch (error) {
    els.pageStatus.textContent = error.message;
  }
}

async function saveQuickSettings() {
  state.settings = currentSettings();
  if (isExtensionContext) await send(MSG.SAVE_SETTINGS, { settings: state.settings });
  render();
}

function currentSettings() {
  return normalizeSettings({
    ...state.settings,
    organizationMode: els.organizationMode.value,
    delayMs: els.delayMs.value
  });
}

function applyRuntimeState(payload) {
  state.settings = normalizeSettings(payload.settings);
  state.entitlement = payload.entitlement || { plan: "free" };
  state.job = payload.activeJob;
  state.history = payload.history || [];
  els.organizationMode.value = state.settings.organizationMode;
  els.delayMs.value = String(state.settings.delayMs);
}

function render() {
  const items = filteredItems();
  const selectedCount = state.items.filter((item) => state.selected.has(item.id)).length;
  const limit = exportLimitFor(state.entitlement);
  els.imageCount.textContent = String(state.loading ? state.loadingCount || 0 : state.items.length);
  els.selectedCount.textContent = String(selectedCount);
  els.planLabel.textContent = "Dev";
  els.limitLabel.textContent = limit ? `${limit} / export` : "No limit";

  const mappingReliable = state.items.some((item) => item.mappingReliable);
  els.mappingNote.hidden = !state.items.length;
  els.mappingNote.textContent = mappingReliable
    ? "Conversation folders will be used for images with a reliable source conversation."
    : "No reliable conversation mapping is available for this scan. The ZIP will use a truthful fallback folder instead of guessing.";

  renderJob();
  renderSummary();
  els.retryFailed.disabled = !state.history.some((job) => job.failed > 0) || isJobActive();
  els.exportSelected.disabled = selectedCount === 0 || isJobActive() || state.loading;
  els.emptyState.hidden = items.length > 0;
  els.imageList.replaceChildren(...items.map(renderCard));
}

function renderJob() {
  const job = state.job;
  const active = isJobActive();
  els.jobPanel.hidden = !job || (!active && job.status === "idle");
  if (!job) return;
  const done = (job.completed || 0) + (job.failed || 0) + (job.skipped || 0);
  const percent = job.total ? Math.round((done / job.total) * 100) : 0;
  els.progressBar.style.width = `${percent}%`;
  els.jobText.textContent = job.current || job.status;
  els.pauseJob.hidden = job.status !== "running";
  els.resumeJob.hidden = job.status !== "paused";
  els.cancelJob.disabled = !active;
}

function renderSummary() {
  const job = state.job;
  if (!job || isJobActive() || !job.finishedAt) {
    els.summaryPanel.hidden = true;
    return;
  }
  els.summaryPanel.hidden = false;
  const failed = (job.results || []).filter((item) => item.status === "failed");
  els.summaryPanel.innerHTML = `
    <strong>${escapeHtml(job.current || "Export finished")}</strong>
    <p>Downloaded ${job.completed || 0}, failed ${job.failed || 0}, skipped ${job.skipped || 0}.</p>
    ${job.plan?.fallbackUsed ? `<p>${escapeHtml(job.plan.fallbackReason)}</p>` : ""}
    ${failed.length ? `<p class="failed">${failed.map((item) => escapeHtml(item.error || item.filename || item.id)).join("<br>")}</p>` : ""}
  `;
}

function renderCard(item) {
  const card = document.createElement("label");
  card.className = "image-card";
  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = state.selected.has(item.id);
  checkbox.addEventListener("change", () => {
    if (checkbox.checked) state.selected.add(item.id);
    else state.selected.delete(item.id);
    render();
  });
  const image = document.createElement("img");
  image.alt = "";
  image.src = item.thumbnailUrl || item.sourceUrl;
  const meta = document.createElement("div");
  meta.innerHTML = `
    <strong>${escapeHtml(item.prompt || item.alt || "Generated image")}</strong>
    <span>${escapeHtml(item.mappingReliable ? item.conversationTitle : "Conversation unmapped")}</span>
  `;
  card.append(checkbox, image, meta);
  return card;
}

function filteredItems() {
  if (!state.filterText) return state.items;
  return state.items.filter((item) => {
    return `${item.prompt} ${item.conversationTitle} ${item.alt}`.toLowerCase().includes(state.filterText);
  });
}

function isJobActive() {
  return state.job?.status === "running" || state.job?.status === "paused";
}

function setBusy(busy, text) {
  els.scanVisible.disabled = busy;
  els.scanScroll.disabled = busy;
  els.stopScan.hidden = !state.loading;
  els.stopScan.disabled = !state.loading;
  els.selectAll.disabled = busy;
  els.selectNone.disabled = busy;
  els.exportSelected.disabled = busy || state.selected.size === 0;
  if (text) els.pageStatus.textContent = text;
}

async function send(type, payload) {
  const response = await chrome.runtime.sendMessage({ type, payload });
  if (!response?.ok) throw new Error(response?.error || "Extension request failed.");
  return response.payload;
}

async function sendTab(type, payload) {
  if (!state.tab?.id) throw new Error("Open a ChatGPT tab first.");
  const response = await chrome.tabs.sendMessage(state.tab.id, { type, payload });
  if (!response?.ok) throw new Error(response?.error || "The ChatGPT tab did not respond.");
  return response.payload;
}

function previewItem(id, prompt, mappingReliable) {
  return {
    id,
    prompt,
    conversationTitle: "Preview conversation",
    mappingReliable,
    thumbnailUrl: "assets/icon-48.png",
    sourceUrl: "assets/icon-48.png"
  };
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
