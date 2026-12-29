import { MIN_IMAGE_SIDE, SCAN_MODES } from "../shared/constants.js";
import { parseChatGptPage } from "../shared/page.js";
import { cleanConversationTitle, cleanVisibleText } from "../shared/sanitize.js";
import { dedupeImageRecords } from "../shared/duplicates.js";

const MESSAGE_SELECTORS = [
  "[data-message-author-role]",
  "[data-testid^='conversation-turn']",
  "article"
];
const GENERIC_IMAGE_LABEL = /^(generated image|image|chatgpt image)(\s+\d+)?$/iu;
let activeScan = null;

export function stopActiveScan() {
  if (!activeScan) return { stopped: false };
  activeScan.stopRequested = true;
  return { stopped: true };
}

export function getPageStatus() {
  const context = parseChatGptPage(location.href, document.title);
  const signedOut = isLikelySignedOut();
  return {
    ...context,
    signedOut,
    kind: signedOut && context.supported ? "signed-out" : context.kind,
    visibleImageCount: context.supported ? collectVisibleImages(context).length : 0
  };
}

export async function scanPage(options = {}) {
  const context = parseChatGptPage(location.href, document.title);
  if (!context.supported) {
    throw new Error("Open a ChatGPT page before scanning.");
  }

  const mode = options.mode === SCAN_MODES.SCROLL ? SCAN_MODES.SCROLL : SCAN_MODES.VISIBLE;
  const scrollResult = mode === SCAN_MODES.SCROLL
    ? await scanByScrolling(context, options)
    : { items: collectVisibleImages(context), stopped: false };

  const deduped = dedupeImageRecords(scrollResult.items);
  return {
    page: getPageStatus(),
    mode,
    items: deduped.items,
    duplicateCount: deduped.duplicates.length,
    mappingReliable: context.mappingReliable,
    stopped: Boolean(scrollResult.stopped),
    limitations: scanLimitations(context, mode)
  };
}

export async function fetchImagePayload(url) {
  if (!url) throw new Error("Image URL is missing.");
  const response = await fetch(url, {
    credentials: "include",
    cache: "no-store"
  });
  if (!response.ok) {
    const error = new Error(`Image fetch failed: HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const buffer = await response.arrayBuffer();
  return {
    mimeType: response.headers.get("content-type") || "",
    bytes: new Uint8Array(buffer)
  };
}

function collectVisibleImages(context) {
  const blocks = collectMessageBlocks();
  return Array.from(document.images)
    .filter(isLikelyGeneratedImage)
    .map((image, index) => buildImageRecord(image, blocks, context, index))
    .filter(Boolean);
}

async function scanByScrolling(context, options) {
  const maxSteps = clamp(options.maxSteps, 1, 800, 400);
  const delayMs = clamp(options.delayMs, 250, 2000, 500);
  const seen = new Map();
  const scan = { stopRequested: false };
  activeScan = scan;

  try {
    scrollGalleryToTop();
    await waitForStop(scan, delayMs);

    let stableRounds = 0;
    let previousCount = 0;
    let previousHeight = 0;

    for (let step = 0; step < maxSteps; step += 1) {
      if (scan.stopRequested) break;

      rememberImages(seen, collectVisibleImages(parseChatGptPage(location.href, document.title)));
      reportScanProgress(seen.size, step + 1, false);

      const root = findScrollRoot();
      const loadedCount = galleryImages().length;
      const height = scrollMetrics(root).height;
      const grew = loadedCount > previousCount || height > previousHeight + 8;
      previousCount = loadedCount;
      previousHeight = height;

      if (isGalleryAtBottom(root) && !grew) {
        stableRounds += 1;
        if (stableRounds >= 4) break;
      } else {
        stableRounds = 0;
      }

      advanceGallery(root);
      await waitForGalleryChange(scan, loadedCount, height, delayMs);
    }

    rememberImages(seen, collectVisibleImages(parseChatGptPage(location.href, document.title)));
    reportScanProgress(seen.size, maxSteps, scan.stopRequested);
    return { items: Array.from(seen.values()), stopped: scan.stopRequested };
  } finally {
    if (activeScan === scan) activeScan = null;
  }
}

function rememberImages(seen, items) {
  for (const item of items) {
    const key = item.fileId || item.sourceUrl;
    if (!key) continue;
    const existing = seen.get(key);
    if (!existing || (!existing.prompt && item.prompt) || (!existing.mappingReliable && item.mappingReliable)) {
      seen.set(key, item);
    }
  }
}

function reportScanProgress(found, step, stopped) {
  chrome.runtime.sendMessage({
    type: "SCAN_PROGRESS",
    payload: { found, step, stopped }
  }).catch(() => {});
}

function buildImageRecord(image, blocks, context, index) {
  const sourceUrl = bestImageUrl(image);
  if (!sourceUrl) return null;
  const promptInfo = findPromptForImage(image, blocks);
  const rect = image.getBoundingClientRect();
  const mapping = resolveConversationMapping(image, context);

  return {
    id: fileIdFromUrl(sourceUrl) || stableId(sourceUrl, index),
    fileId: fileIdFromUrl(sourceUrl),
    sourceUrl,
    thumbnailUrl: image.currentSrc || image.src || sourceUrl,
    prompt: promptInfo.text,
    promptSource: promptInfo.source,
    alt: cleanVisibleText(image.alt || image.getAttribute("aria-label") || ""),
    width: image.naturalWidth || Math.round(rect.width) || null,
    height: image.naturalHeight || Math.round(rect.height) || null,
    pageUrl: location.href,
    conversationId: mapping.conversationId,
    conversationTitle: mapping.conversationTitle,
    conversationUrl: mapping.conversationUrl,
    mappingReliable: mapping.mappingReliable,
    createdAt: "",
    status: "discovered"
  };
}

function resolveConversationMapping(image, context) {
  if (context.mappingReliable && context.conversationId) {
    return {
      conversationId: context.conversationId,
      conversationTitle: context.conversationTitle || cleanConversationTitle(document.title),
      conversationUrl: context.conversationUrl,
      mappingReliable: true
    };
  }

  const conversationLink = image.closest("a[href*='/c/']")
    || image.parentElement?.querySelector?.("a[href*='/c/']");
  if (conversationLink) {
    try {
      const url = new URL(conversationLink.href, location.href);
      const linked = parseChatGptPage(url.href, conversationLink.textContent || "");
      if (linked.conversationId) {
        return {
          conversationId: linked.conversationId,
          conversationTitle: cleanConversationTitle(conversationLink.getAttribute("aria-label") || conversationLink.textContent || linked.conversationTitle),
          conversationUrl: linked.conversationUrl,
          mappingReliable: true
        };
      }
    } catch {
      // Ignore malformed links and keep the image unmapped.
    }
  }

  return {
    conversationId: "",
    conversationTitle: "",
    conversationUrl: "",
    mappingReliable: false
  };
}

function collectMessageBlocks() {
  const nodes = uniqueElements([
    ...MESSAGE_SELECTORS.flatMap((selector) => Array.from(document.querySelectorAll(selector))),
    ...conversationHeadingContainers()
  ]);
  return nodes
    .filter((node) => cleanVisibleText(node.innerText).length > 0 || node.querySelector("img"))
    .map((node) => ({
      node,
      role: inferRole(node),
      text: cleanMessageText(node)
    }))
    .sort((left, right) => {
      if (left.node === right.node) return 0;
      return left.node.compareDocumentPosition(right.node) & Node.DOCUMENT_POSITION_PRECEDING ? 1 : -1;
    })
    .map((entry, index) => ({ ...entry, index }));
}

function findPromptForImage(image, blocks) {
  const block = blocks.find((entry) => entry.node.contains(image));
  if (block?.role === "user" && usablePrompt(block.text)) {
    return { text: block.text, source: "same-message" };
  }

  if (block) {
    const previousUser = blocks
      .filter((entry) => entry.index < block.index && entry.role === "user" && usablePrompt(entry.text))
      .at(-1);
    if (previousUser?.text) {
      return { text: previousUser.text, source: "previous-user-message" };
    }
  }

  const nearbyUser = previousUserPrompt(image);
  if (nearbyUser) return { text: nearbyUser, source: "previous-user-message" };

  const alt = cleanVisibleText(image.alt || "");
  if (usablePrompt(alt)) return { text: alt, source: "image-alt" };

  const label = visibleImageLabel(image);
  if (usablePrompt(label)) return { text: label, source: "visible-label" };

  return { text: "", source: "unavailable" };
}

function usablePrompt(value) {
  const text = cleanVisibleText(value);
  return Boolean(text) && !GENERIC_IMAGE_LABEL.test(text);
}

function visibleImageLabel(image) {
  const labeled = image.closest("button[aria-label], a[aria-label], [aria-label], [title]");
  return cleanVisibleText(
    labeled?.getAttribute("aria-label")
    || labeled?.getAttribute("title")
    || image.getAttribute("aria-label")
    || ""
  );
}

function previousUserPrompt(image) {
  const headings = Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6"));
  let latest = "";
  for (const heading of headings) {
    if (!(heading.compareDocumentPosition(image) & Node.DOCUMENT_POSITION_FOLLOWING)) continue;
    const label = cleanVisibleText(heading.innerText).toLowerCase();
    if (label !== "you said:" && label !== "you said") continue;
    const container = heading.closest("[data-message-author-role], article, section")
      || heading.parentElement?.parentElement
      || heading.parentElement;
    const text = cleanMessageText(container || heading);
    if (usablePrompt(text)) latest = text.replace(/^you said:?\s*/iu, "").trim();
  }
  return latest;
}

function isLikelyGeneratedImage(image) {
  const url = bestImageUrl(image);
  if (!url || url.startsWith("chrome-extension:") || url.startsWith("data:image/svg")) return false;
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  if (Math.max(width, height) < MIN_IMAGE_SIDE) return false;
  if (image.closest("nav, header, footer")) return false;
  if (/avatar|icon|sprite|emoji|logo/iu.test(`${url} ${image.alt}`)) return false;
  return /openai|oai|usercontent|blob:|dalle|estuary\/content|\/files\//iu.test(url)
    || Boolean(image.closest("[data-message-author-role='assistant']"));
}

function bestImageUrl(image) {
  if (image.currentSrc) return image.currentSrc;
  const srcset = image.getAttribute("srcset");
  if (srcset) {
    const candidates = srcset.split(",")
      .map((part) => part.trim().split(/\s+/u))
      .map(([url, size]) => ({ url, width: Number.parseInt(size, 10) || 0 }))
      .sort((left, right) => right.width - left.width);
    if (candidates[0]?.url) return new URL(candidates[0].url, location.href).href;
  }
  return image.src ? new URL(image.src, location.href).href : "";
}

function fileIdFromUrl(urlValue) {
  try {
    const url = new URL(urlValue, location.href);
    const rawId = decodeURIComponent(url.searchParams.get("id") || "");
    const match = `${rawId} ${url.pathname} ${urlValue}`.match(/file_[a-zA-Z0-9]+/u);
    return match?.[0] || "";
  } catch {
    const match = String(urlValue || "").match(/file_[a-zA-Z0-9]+/u);
    return match?.[0] || "";
  }
}

function conversationHeadingContainers() {
  return Array.from(document.querySelectorAll("h1, h2, h3, h4, h5, h6"))
    .filter((heading) => /^(you said|chatgpt said):?$/iu.test(cleanVisibleText(heading.innerText)))
    .map((heading) => heading.closest("[data-message-author-role], article, section")
      || heading.parentElement?.parentElement
      || heading.parentElement)
    .filter(Boolean);
}

function inferRole(node) {
  const attr = node.getAttribute("data-message-author-role");
  if (attr === "user" || attr === "assistant") return attr;
  const heading = node.querySelector?.("h1, h2, h3, h4, h5, h6");
  const headingText = cleanVisibleText(heading?.innerText || "").toLowerCase();
  if (headingText.startsWith("you said")) return "user";
  if (headingText.startsWith("chatgpt said")) return "assistant";
  const testId = node.getAttribute("data-testid") || "";
  if (/user/iu.test(testId)) return "user";
  if (/assistant|bot|response/iu.test(testId)) return "assistant";
  return node.querySelector("img") ? "assistant" : "unknown";
}

function cleanMessageText(node) {
  const clone = node.cloneNode(true);
  clone.querySelectorAll("button, svg, img, canvas, video, style, script").forEach((element) => element.remove());
  clone.querySelectorAll("h1, h2, h3, h4, h5, h6, span, div, p").forEach((element) => {
    const text = cleanVisibleText(element.textContent);
    if (/^(you said|chatgpt said|you|chatgpt):?$/iu.test(text)) element.remove();
  });
  return cleanVisibleText(clone.innerText)
    .replace(/^(you said|chatgpt said):?\s*/iu, "")
    .replace(/^you(?=[A-Z0-9])/u, "")
    .trim();
}

function findScrollRoot() {
  const anchor = galleryImages().at(-1) || galleryImages()[0] || null;
  const candidates = [];
  const consider = (node) => {
    if (!node || candidates.includes(node)) return;
    if (scrollMetrics(node).room > 8) candidates.push(node);
  };

  let node = anchor;
  while (node) {
    consider(node);
    node = node.parentElement;
  }
  consider(document.scrollingElement);
  consider(document.documentElement);
  consider(document.body);
  for (const candidate of document.querySelectorAll("main, [data-radix-scroll-area-viewport]")) {
    consider(candidate);
  }

  if (anchor) {
    let parent = anchor.parentElement;
    while (parent) {
      if (candidates.includes(parent) && canOverflowScroll(parent)) return parent;
      parent = parent.parentElement;
    }
  }

  return candidates.sort((left, right) => scrollMetrics(right).room - scrollMetrics(left).room)[0]
    || document.scrollingElement
    || document.documentElement;
}

function galleryImages() {
  return Array.from(document.images).filter(isLikelyGeneratedImage);
}

function scrollMetrics(node) {
  const height = node?.scrollHeight || 0;
  const view = node?.clientHeight || 0;
  return {
    top: node?.scrollTop || 0,
    height,
    view,
    room: height - view
  };
}

function canOverflowScroll(node) {
  if (node === document.scrollingElement || node === document.documentElement || node === document.body) {
    return true;
  }
  const style = getComputedStyle(node);
  return /(auto|scroll|overlay)/u.test(`${style.overflowY} ${style.overflow}`);
}

function isGalleryAtBottom(root) {
  const metrics = scrollMetrics(root);
  const rootAtBottom = metrics.top + metrics.view >= metrics.height - 8;
  const last = galleryImages().at(-1);
  if (!last) return rootAtBottom;
  const rect = last.getBoundingClientRect();
  const lastVisible = rect.top < window.innerHeight - 24 && rect.bottom > 0;
  return rootAtBottom && lastVisible && rect.bottom <= window.innerHeight + 48;
}

function scrollGalleryToTop() {
  const root = findScrollRoot();
  root.scrollTop = 0;
  if (root === document.scrollingElement || root === document.documentElement || root === document.body) {
    window.scrollTo(0, 0);
  }
  galleryImages()[0]?.scrollIntoView({ block: "start", inline: "nearest", behavior: "auto" });
  root.dispatchEvent(new Event("scroll", { bubbles: true }));
}

function advanceGallery(root) {
  const before = scrollMetrics(root).top;
  const last = galleryImages().at(-1);
  last?.scrollIntoView({ block: "end", inline: "nearest", behavior: "auto" });

  const nextTop = Math.min(root.scrollHeight, root.scrollTop + Math.max(root.clientHeight * 0.85, 280));
  root.scrollTop = nextTop;
  if (root === document.scrollingElement || root === document.documentElement || root === document.body) {
    window.scrollTo(0, nextTop);
  }
  root.dispatchEvent(new Event("scroll", { bubbles: true }));
  window.dispatchEvent(new Event("scroll"));

  if (Math.abs(scrollMetrics(findScrollRoot()).top - before) < 2 && last) {
    last.scrollIntoView({ block: "center", inline: "nearest", behavior: "auto" });
  }
}

async function waitForGalleryChange(scan, previousCount, previousHeight, delayMs) {
  const deadline = Date.now() + Math.max(delayMs, 700);
  while (Date.now() < deadline) {
    if (scan.stopRequested) return;
    const count = galleryImages().length;
    const height = scrollMetrics(findScrollRoot()).height;
    if (count > previousCount || height > previousHeight + 8) {
      await waitForStop(scan, 180);
      return;
    }
    await waitForStop(scan, 120);
  }
}

async function waitForStop(scan, ms) {
  const deadline = Date.now() + ms;
  while (Date.now() < deadline) {
    if (scan.stopRequested) return;
    await wait(Math.min(80, deadline - Date.now()));
  }
}

function isLikelySignedOut() {
  return Boolean(document.querySelector("button[data-testid='login-button'], a[href*='/auth/login']"))
    && !document.querySelector("[data-message-author-role], img[src*='estuary/content']");
}

function scanLimitations(context, mode) {
  const notes = [
    "Discovery reads images already loaded in the open ChatGPT page.",
    "This extension does not call ChatGPT account APIs or read session tokens."
  ];
  if (context.kind === "gallery") {
    notes.push("On the Images page, Load images scrolls the gallery and keeps newly loaded cards. Stop when the count is enough.");
    notes.push("Gallery images stay unmapped unless the page exposes a conversation link.");
  }
  if (mode === SCAN_MODES.SCROLL) {
    notes.push("Scroll scan moves through the current page to load additional visible images.");
  }
  return notes;
}

function uniqueElements(nodes) {
  return Array.from(new Set(nodes)).filter((node) => node instanceof Element);
}

function stableId(url, index) {
  let hash = 0;
  for (const char of String(url || "")) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return `tmp-${index}-${hash.toString(36)}`;
}

function clamp(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
