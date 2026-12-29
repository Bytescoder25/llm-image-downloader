export const PRODUCT_NAME = "ChatGPT Image Manager";
export const PRODUCT_SHORT_NAME = "Image Manager";
export const EXTENSION_VERSION = "0.1.0";

export const FREE_EXPORT_LIMIT = 20;
export const MAX_EXPORT_ITEMS = 500;
export const JOB_HISTORY_LIMIT = 12;
export const DEFAULT_DELAY_MS = 400;
export const DEFAULT_MAX_RETRIES = 2;
export const MIN_IMAGE_SIDE = 256;

export const ORGANIZATION_MODES = Object.freeze({
  CONVERSATION: "conversation",
  DATE: "date",
  FLAT: "flat"
});

export const SCAN_MODES = Object.freeze({
  VISIBLE: "visible",
  SCROLL: "scroll"
});

export const PAGE_KINDS = Object.freeze({
  UNSUPPORTED: "unsupported",
  CHATGPT_OTHER: "chatgpt-other",
  CONVERSATION: "conversation",
  GALLERY: "gallery",
  SIGNED_OUT: "signed-out"
});

export const ITEM_STATUS = Object.freeze({
  DISCOVERED: "discovered",
  QUEUED: "queued",
  DOWNLOADING: "downloading",
  DOWNLOADED: "downloaded",
  FAILED: "failed",
  SKIPPED: "skipped"
});

export const JOB_STATUS = Object.freeze({
  IDLE: "idle",
  RUNNING: "running",
  PAUSED: "paused",
  CANCELLED: "cancelled",
  COMPLETED: "completed",
  FAILED: "failed"
});

export const ERROR_CODES = Object.freeze({
  UNSUPPORTED_PAGE: "unsupported_page",
  NO_TAB: "no_tab",
  NO_IMAGES: "no_images",
  FREE_LIMIT: "free_limit",
  FETCH_FAILED: "fetch_failed",
  ACCESS_DENIED: "access_denied",
  EXPIRED: "expired",
  CANCELLED: "cancelled",
  ZIP_FAILED: "zip_failed"
});

export const CHATGPT_MATCHES = Object.freeze([
  "https://chatgpt.com/*",
  "https://chat.openai.com/*"
]);

export const IMAGE_HOST_MATCHES = Object.freeze([
  "https://*.oaistatic.com/*",
  "https://*.oaiusercontent.com/*"
]);

export const STORAGE_KEYS = Object.freeze({
  SETTINGS: "settings",
  ENTITLEMENT: "entitlement",
  ACTIVE_JOB: "activeJob",
  JOB_HISTORY: "jobHistory",
  ONBOARDING: "onboardingComplete"
});

export const DB_NAME = "chatgpt-image-manager";
export const DB_VERSION = 1;
export const BLOB_STORE = "exportBlobs";
