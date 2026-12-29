import { BLOB_STORE, DB_NAME, DB_VERSION } from "./constants.js";

export async function putExportBlob(jobId, itemId, record) {
  const db = await openDb();
  await requestToPromise(db.transaction(BLOB_STORE, "readwrite").objectStore(BLOB_STORE).put({
    key: blobKey(jobId, itemId),
    jobId,
    itemId,
    mimeType: record.mimeType || "",
    extension: record.extension || "",
    bytes: record.bytes
  }));
  db.close();
}

export async function getExportBlob(jobId, itemId) {
  const db = await openDb();
  const record = await requestToPromise(
    db.transaction(BLOB_STORE, "readonly").objectStore(BLOB_STORE).get(blobKey(jobId, itemId))
  );
  db.close();
  return record || null;
}

export async function deleteJobBlobs(jobId) {
  const db = await openDb();
  const store = db.transaction(BLOB_STORE, "readwrite").objectStore(BLOB_STORE);
  const keys = await requestToPromise(store.getAllKeys());
  await Promise.all(
    keys
      .filter((key) => String(key).startsWith(`${jobId}:`))
      .map((key) => requestToPromise(store.delete(key)))
  );
  db.close();
}

function blobKey(jobId, itemId) {
  return `${jobId}:${itemId}`;
}

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB failed to open."));
  });
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("IndexedDB request failed."));
  });
}
