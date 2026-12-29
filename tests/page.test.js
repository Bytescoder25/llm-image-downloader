import test from "node:test";
import assert from "node:assert/strict";
import { extractConversationId, parseChatGptPage } from "../extension/src/shared/page.js";

test("conversation URLs expose a reliable conversation id", () => {
  const page = parseChatGptPage("https://chatgpt.com/c/abc-123", "Product Labels - ChatGPT");
  assert.equal(page.kind, "conversation");
  assert.equal(page.conversationId, "abc-123");
  assert.equal(page.mappingReliable, true);
  assert.equal(page.conversationTitle, "Product Labels");
});

test("gallery URLs are supported without guessed conversation mapping", () => {
  const page = parseChatGptPage("https://chatgpt.com/images/", "Images - ChatGPT");
  assert.equal(page.kind, "gallery");
  assert.equal(page.mappingReliable, false);
  assert.equal(page.conversationId, "");
});

test("non ChatGPT pages are unsupported", () => {
  const page = parseChatGptPage("https://example.com/c/abc", "Example");
  assert.equal(page.supported, false);
  assert.equal(page.kind, "unsupported");
});

test("extractConversationId reads nested conversation paths", () => {
  assert.equal(extractConversationId("/g/g-abc/c/xyz-9"), "xyz-9");
});
