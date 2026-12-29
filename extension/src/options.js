import { MSG } from "./shared/messages.js";
import { DEFAULT_SETTINGS, normalizeSettings } from "./shared/settings.js";

const els = {
  filenameTemplate: document.querySelector("#filenameTemplate"),
  organizationMode: document.querySelector("#organizationMode"),
  delayMs: document.querySelector("#delayMs"),
  maxRetries: document.querySelector("#maxRetries"),
  includeManifest: document.querySelector("#includeManifest"),
  includeCsv: document.querySelector("#includeCsv"),
  saveSettings: document.querySelector("#saveSettings"),
  saveStatus: document.querySelector("#saveStatus"),
  planStatus: document.querySelector("#planStatus"),
  licenseKey: document.querySelector("#licenseKey"),
  activateLicense: document.querySelector("#activateLicense"),
  resetLicense: document.querySelector("#resetLicense"),
  licenseStatus: document.querySelector("#licenseStatus")
};

const isExtensionContext = Boolean(globalThis.chrome?.runtime?.id);

document.addEventListener("DOMContentLoaded", init);
els.saveSettings.addEventListener("click", saveSettings);
els.activateLicense.addEventListener("click", activateLicense);
els.resetLicense.addEventListener("click", resetLicense);

async function init() {
  if (!isExtensionContext) {
    fillSettings(DEFAULT_SETTINGS);
    els.planStatus.textContent = "Preview mode";
    return;
  }
  const state = await send(MSG.GET_STATE);
  fillSettings(state.settings);
  renderPlan(state.entitlement);
}

function fillSettings(settings) {
  const normalized = normalizeSettings(settings);
  els.filenameTemplate.value = normalized.filenameTemplate;
  els.organizationMode.value = normalized.organizationMode;
  els.delayMs.value = String(normalized.delayMs);
  els.maxRetries.value = String(normalized.maxRetries);
  els.includeManifest.checked = normalized.includeManifest;
  els.includeCsv.checked = normalized.includeCsv;
}

async function saveSettings() {
  const settings = normalizeSettings({
    filenameTemplate: els.filenameTemplate.value,
    organizationMode: els.organizationMode.value,
    delayMs: els.delayMs.value,
    maxRetries: els.maxRetries.value,
    includeManifest: els.includeManifest.checked,
    includeCsv: els.includeCsv.checked
  });
  if (isExtensionContext) await send(MSG.SAVE_SETTINGS, { settings });
  els.saveStatus.textContent = "Settings saved.";
}

async function activateLicense() {
  try {
    const result = await send("ACTIVATE_LICENSE", { licenseKey: els.licenseKey.value });
    renderPlan(result.entitlement);
    els.licenseStatus.textContent = "Local Pro development flag enabled.";
  } catch (error) {
    els.licenseStatus.textContent = error.message;
  }
}

async function resetLicense() {
  const state = await send("RESET_LICENSE");
  renderPlan(state.entitlement);
  els.licenseStatus.textContent = "Plan reset to Free.";
}

function renderPlan(entitlement) {
  els.planStatus.textContent = entitlement?.plan === "pro"
    ? "Pro development flag is active on this device."
    : "Development build: no export image limit.";
}

async function send(type, payload) {
  const response = await chrome.runtime.sendMessage({ type, payload });
  if (!response?.ok) throw new Error(response?.error || "Extension request failed.");
  return response.payload;
}
