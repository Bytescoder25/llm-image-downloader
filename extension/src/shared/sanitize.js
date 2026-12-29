const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/iu;

export function sanitizePathSegment(value, fallback = "untitled") {
  const cleaned = String(value || "")
    .normalize("NFC")
    .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim()
    .replace(/[. ]+$/u, "");

  let safe = cleaned || fallback;
  if (WINDOWS_RESERVED.test(safe)) safe = `${safe}-file`;
  return safe.slice(0, 120);
}

export function sanitizePath(pathValue, fallback = "download") {
  return String(pathValue || "")
    .split(/[\\/]+/u)
    .filter((part) => part && part !== "." && part !== "..")
    .map((part) => sanitizePathSegment(part, fallback))
    .filter(Boolean)
    .join("/");
}

export function slugText(value, maxLength = 80, fallback = "item") {
  return sanitizePathSegment(String(value || "").replace(/\s+/gu, " ").trim(), fallback)
    .slice(0, maxLength)
    .replace(/[-_ ]+$/u, "") || fallback;
}

export function uniqueName(baseName, usedNames) {
  const name = baseName || "untitled";
  if (!usedNames.has(name.toLowerCase())) {
    usedNames.add(name.toLowerCase());
    return name;
  }

  const match = name.match(/^(.*?)(\.[^.]+)?$/u);
  const stem = match?.[1] || name;
  const ext = match?.[2] || "";
  let index = 2;
  let candidate = `${stem}-${index}${ext}`;
  while (usedNames.has(candidate.toLowerCase())) {
    index += 1;
    candidate = `${stem}-${index}${ext}`;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

export function cleanVisibleText(value) {
  return String(value || "")
    .replace(/\b(Copy|Edit|Share|Download|Retry|Like|Dislike|Regenerate)\b/giu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function cleanConversationTitle(value) {
  return cleanVisibleText(String(value || "").replace(/\s+[-|]\s+ChatGPT$/iu, "")) || "ChatGPT conversation";
}
