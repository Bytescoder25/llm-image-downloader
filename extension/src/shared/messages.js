export const MSG = Object.freeze({
  GET_PAGE_STATUS: "GET_PAGE_STATUS",
  SCAN: "SCAN",
  STOP_SCAN: "STOP_SCAN",
  SCAN_PROGRESS: "SCAN_PROGRESS",
  FETCH_IMAGE: "FETCH_IMAGE",
  START_EXPORT: "START_EXPORT",
  PAUSE_EXPORT: "PAUSE_EXPORT",
  RESUME_EXPORT: "RESUME_EXPORT",
  CANCEL_EXPORT: "CANCEL_EXPORT",
  RETRY_FAILED: "RETRY_FAILED",
  GET_STATE: "GET_STATE",
  SAVE_SETTINGS: "SAVE_SETTINGS",
  PROGRESS: "PROGRESS",
  OFFSCREEN_BUILD_ZIP: "OFFSCREEN_BUILD_ZIP",
  OFFSCREEN_REVOKE_ZIP: "OFFSCREEN_REVOKE_ZIP"
});

export function ok(payload = {}) {
  return { ok: true, payload };
}

export function fail(error, code = "error") {
  return {
    ok: false,
    error: error instanceof Error ? error.message : String(error || "Unknown error"),
    code
  };
}
