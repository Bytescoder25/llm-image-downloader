import { MSG, fail, ok } from "./shared/messages.js";
import { bytesToBase64, classifyFetchError } from "./shared/encoding.js";
import { fetchImagePayload, getPageStatus, scanPage, stopActiveScan } from "./adapters/chatgpt-discovery.js";

if (!globalThis.__CIM_CONTENT_READY__) {
  globalThis.__CIM_CONTENT_READY__ = true;

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    handleMessage(message)
      .then((payload) => sendResponse(ok(payload)))
      .catch((error) => sendResponse(fail(error, error.code || error.status || "content_error")));
    return true;
  });
}

async function handleMessage(message) {
  switch (message?.type) {
    case MSG.GET_PAGE_STATUS:
      return getPageStatus();
    case MSG.SCAN:
      return scanPage(message.payload || {});
    case MSG.STOP_SCAN:
      return stopActiveScan();
    case MSG.FETCH_IMAGE:
      return fetchImageForExport(message.payload?.url);
    default:
      throw new Error(`Unknown content message: ${message?.type || "missing"}`);
  }
}

async function fetchImageForExport(url) {
  try {
    const payload = await fetchImagePayload(url);
    return {
      mimeType: payload.mimeType,
      bytesBase64: bytesToBase64(payload.bytes)
    };
  } catch (error) {
    if (error.status) {
      const classified = classifyFetchError(error.status);
      const wrapped = new Error(classified.error);
      wrapped.code = classified.errorCode;
      throw wrapped;
    }
    throw error;
  }
}
