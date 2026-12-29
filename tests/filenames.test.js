import test from "node:test";
import assert from "node:assert/strict";
import { buildExportPlan } from "../extension/src/shared/filenames.js";
import { ORGANIZATION_MODES } from "../extension/src/shared/constants.js";

const settings = {
  organizationMode: ORGANIZATION_MODES.CONVERSATION,
  filenameTemplate: "{index}-{prompt}"
};

test("conversation mode creates sanitized folders when mapping is reliable", () => {
  const plan = buildExportPlan([
    {
      id: "a",
      prompt: "Blue mug",
      extension: "png",
      mappingReliable: true,
      conversationTitle: "Product Label Design"
    },
    {
      id: "b",
      prompt: "Blue mug",
      extension: "webp",
      mappingReliable: true,
      conversationTitle: "Product Label Design"
    }
  ], settings);

  assert.equal(plan.effectiveMode, "conversation");
  assert.equal(plan.items[0].zipPath, "Conversation - Product Label Design/001-Blue mug.png");
  assert.equal(plan.items[1].zipPath, "Conversation - Product Label Design/002-Blue mug.webp");
});

test("conversation mode falls back instead of guessing", () => {
  const plan = buildExportPlan([
    {
      id: "a",
      prompt: "Poster",
      extension: "png",
      mappingReliable: false,
      conversationTitle: ""
    }
  ], settings);

  assert.equal(plan.fallbackUsed, true);
  assert.equal(plan.effectiveMode, "flat");
  assert.equal(plan.items[0].zipPath, "Images/001-Poster.png");
});

test("duplicate filenames in the same folder stay distinct", () => {
  const plan = buildExportPlan([
    { id: "a", prompt: "Same", extension: "png", mappingReliable: false },
    { id: "b", prompt: "Same", extension: "png", mappingReliable: false }
  ], { ...settings, organizationMode: ORGANIZATION_MODES.FLAT, filenameTemplate: "{prompt}" });

  assert.equal(plan.items[0].filename, "Same.png");
  assert.equal(plan.items[1].filename, "Same-2.png");
});
