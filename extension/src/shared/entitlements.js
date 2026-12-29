export const DEFAULT_ENTITLEMENT = Object.freeze({
  plan: "free",
  source: "default",
  activatedAt: "",
  note: "Local development entitlement. Production licensing is not connected yet."
});

export function normalizeEntitlement(input = {}) {
  const plan = input.plan === "pro" ? "pro" : "free";
  return {
    ...DEFAULT_ENTITLEMENT,
    ...input,
    plan
  };
}

export function exportLimitFor() {
  return null;
}

export function assertExportAllowed(selectedCount) {
  if (selectedCount <= 0) {
    return { allowed: false, limit: null, reason: "Select at least one image to export." };
  }
  return { allowed: true, limit: null, reason: "" };
}

export function activateLocalLicense(licenseKey) {
  const normalized = String(licenseKey || "").trim().toUpperCase();
  if (normalized === "CIM-PRO-DEV") {
    return {
      plan: "pro",
      source: "local-dev-key",
      activatedAt: new Date().toISOString(),
      note: "Development-only Pro flag. This is not a production license."
    };
  }
  throw new Error("That license key is not valid for this development build.");
}
