export function dedupeImageRecords(items) {
  const byKey = new Map();
  const duplicates = [];

  for (const item of items) {
    const key = stableRecordKey(item);
    if (!key) continue;
    if (byKey.has(key)) {
      duplicates.push({
        keptId: byKey.get(key).id,
        duplicateId: item.id,
        key
      });
      continue;
    }
    byKey.set(key, item);
  }

  return {
    items: Array.from(byKey.values()),
    duplicates
  };
}

export function stableRecordKey(item) {
  if (item?.fileId) return `file:${item.fileId}`;
  if (item?.id && !String(item.id).startsWith("tmp-")) return `id:${item.id}`;
  if (item?.sourceUrl) return `url:${normalizeUrl(item.sourceUrl)}`;
  return "";
}

export function findContentDuplicates(records) {
  const byHash = new Map();
  const groups = [];

  for (const record of records) {
    if (!record?.contentHash) continue;
    const existing = byHash.get(record.contentHash) || [];
    existing.push(record);
    byHash.set(record.contentHash, existing);
  }

  for (const [contentHash, group] of byHash) {
    if (group.length > 1) {
      groups.push({
        contentHash,
        ids: group.map((item) => item.id),
        zipPaths: group.map((item) => item.zipPath)
      });
    }
  }

  return groups;
}

function normalizeUrl(urlValue) {
  try {
    const url = new URL(urlValue);
    url.hash = "";
    return url.href;
  } catch {
    return String(urlValue || "");
  }
}
