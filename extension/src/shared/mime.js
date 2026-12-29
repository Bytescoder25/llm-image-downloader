const SIGNATURES = [
  { mime: "image/png", ext: "png", test: (bytes) => startsWith(bytes, [0x89, 0x50, 0x4e, 0x47]) },
  { mime: "image/jpeg", ext: "jpg", test: (bytes) => startsWith(bytes, [0xff, 0xd8, 0xff]) },
  { mime: "image/gif", ext: "gif", test: (bytes) => startsWith(bytes, [0x47, 0x49, 0x46, 0x38]) },
  {
    mime: "image/webp",
    ext: "webp",
    test: (bytes) => startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  }
];

export function sniffImageType(input, fallbackMime = "") {
  const bytes = toBytes(input);
  for (const signature of SIGNATURES) {
    if (bytes.length >= 12 && signature.test(bytes)) {
      return { mimeType: signature.mime, extension: signature.ext, source: "signature" };
    }
  }

  const mime = normalizeMime(fallbackMime);
  return {
    mimeType: mime || "application/octet-stream",
    extension: extensionForMime(mime, "bin"),
    source: mime ? "header" : "unknown"
  };
}

export function extensionForMime(mime, fallback = "bin") {
  const normalized = normalizeMime(mime);
  if (normalized === "image/png") return "png";
  if (normalized === "image/jpeg" || normalized === "image/jpg") return "jpg";
  if (normalized === "image/webp") return "webp";
  if (normalized === "image/gif") return "gif";
  return fallback;
}

export function normalizeMime(mime) {
  return String(mime || "").split(";")[0].trim().toLowerCase();
}

function toBytes(input) {
  if (!input) return new Uint8Array();
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  return new Uint8Array();
}

function startsWith(bytes, signature) {
  return signature.every((value, index) => bytes[index] === value);
}
