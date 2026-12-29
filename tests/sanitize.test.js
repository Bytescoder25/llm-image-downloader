import test from "node:test";
import assert from "node:assert/strict";
import { sanitizePath, sanitizePathSegment, uniqueName } from "../extension/src/shared/sanitize.js";

test("sanitizePathSegment removes illegal filename characters", () => {
  assert.equal(sanitizePathSegment('Product: Label / Design?*'), "Product Label Design");
});

test("sanitizePathSegment keeps Unicode conversation titles", () => {
  assert.equal(sanitizePathSegment("સામાન્ય ડિઝાઇન"), "સામાન્ય ડિઝાઇન");
  assert.equal(sanitizePathSegment("बाज़ार पोस्टर"), "बाज़ार पोस्टर");
  assert.equal(sanitizePathSegment("Night market 🌙"), "Night market 🌙");
});

test("sanitizePath blocks traversal segments", () => {
  assert.equal(sanitizePath("../../secret/../Photos"), "secret/Photos");
});

test("uniqueName does not overwrite distinct files", () => {
  const used = new Set();
  assert.equal(uniqueName("image-001.png", used), "image-001.png");
  assert.equal(uniqueName("image-001.png", used), "image-001-2.png");
  assert.equal(uniqueName("image-001.png", used), "image-001-3.png");
});
