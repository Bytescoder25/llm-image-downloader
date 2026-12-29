import { PAGE_KINDS } from "./constants.js";
import { cleanConversationTitle } from "./sanitize.js";

const CHATGPT_HOSTS = new Set(["chatgpt.com", "chat.openai.com", "www.chatgpt.com"]);

export function parseChatGptPage(urlValue, titleValue = "") {
  let url;
  try {
    url = new URL(String(urlValue || ""));
  } catch {
    return emptyContext(PAGE_KINDS.UNSUPPORTED, urlValue, titleValue);
  }

  if (!CHATGPT_HOSTS.has(url.hostname)) {
    return emptyContext(PAGE_KINDS.UNSUPPORTED, url.href, titleValue);
  }

  const conversationId = extractConversationId(url.pathname);
  const isGallery = /^\/images\/?/u.test(url.pathname);
  const kind = isGallery
    ? PAGE_KINDS.GALLERY
    : conversationId
      ? PAGE_KINDS.CONVERSATION
      : PAGE_KINDS.CHATGPT_OTHER;

  return {
    kind,
    supported: true,
    pageUrl: url.href,
    origin: url.origin,
    conversationId: conversationId || "",
    conversationTitle: conversationId ? cleanConversationTitle(titleValue) : "",
    conversationUrl: conversationId ? `${url.origin}${url.pathname}` : "",
    mappingReliable: Boolean(conversationId),
    title: cleanConversationTitle(titleValue)
  };
}

export function extractConversationId(pathname) {
  const match = String(pathname || "").match(/\/c\/([a-zA-Z0-9-]+)/u);
  return match?.[1] || "";
}

export function describePage(context) {
  if (!context?.supported) {
    return "Open ChatGPT in this tab to export generated images.";
  }
  if (context.kind === PAGE_KINDS.GALLERY) {
    return "ChatGPT Images page detected. This version scans images currently loaded on the page. Conversation folders are used only when a source conversation is visible.";
  }
  if (context.kind === PAGE_KINDS.CONVERSATION) {
    return "Conversation page detected. Images found here can be mapped to this conversation.";
  }
  return "ChatGPT is open. Open a conversation or the Images page, then scan.";
}

function emptyContext(kind, pageUrl, titleValue) {
  return {
    kind,
    supported: false,
    pageUrl: String(pageUrl || ""),
    origin: "",
    conversationId: "",
    conversationTitle: "",
    conversationUrl: "",
    mappingReliable: false,
    title: cleanConversationTitle(titleValue)
  };
}
