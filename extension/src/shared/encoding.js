export function bytesToBase64(bytes) {
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < view.length; offset += chunkSize) {
    binary += String.fromCharCode(...view.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export function base64ToBytes(base64) {
  const binary = atob(String(base64 || ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export function classifyFetchError(status) {
  if (status === 401 || status === 403) {
    return { errorCode: "access_denied", error: "The image could not be accessed with the current ChatGPT session." };
  }
  if (status === 404 || status === 410) {
    return { errorCode: "expired", error: "The image link is no longer available." };
  }
  return { errorCode: "fetch_failed", error: `Image download failed with HTTP ${status}.` };
}
