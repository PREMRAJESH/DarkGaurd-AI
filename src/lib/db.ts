import type { DetectionEvidence } from "@/types";

const DB_NAME = "darkguard-ai";
const DB_VERSION = 1;
const STORE_EVIDENCE = "evidence";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_EVIDENCE)) {
        const store = db.createObjectStore(STORE_EVIDENCE, { keyPath: "id" });
        store.createIndex("domain", "domain", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

export async function saveEvidence(items: DetectionEvidence[]): Promise<void> {
  if (items.length === 0) return;
  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_EVIDENCE, "readwrite");
    const store = tx.objectStore(STORE_EVIDENCE);
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getEvidenceForDomain(
  domain: string
): Promise<DetectionEvidence[]> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EVIDENCE, "readonly");
    const index = tx.objectStore(STORE_EVIDENCE).index("domain");
    const request = index.getAll(IDBKeyRange.only(domain));

    request.onsuccess = () => resolve(request.result as DetectionEvidence[]);
    request.onerror = () => reject(request.error);
  });
}

export async function clearEvidenceForDomain(domain: string): Promise<void> {
  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_EVIDENCE, "readwrite");
    const index = tx.objectStore(STORE_EVIDENCE).index("domain");
    const request = index.openCursor(IDBKeyRange.only(domain));

    request.onsuccess = () => {
      const cursor = request.result;
      if (cursor) {
        cursor.delete();
        cursor.continue();
      } else {
        resolve();
      }
    };
    request.onerror = () => reject(request.error);
  });
}

export async function getAllDomains(): Promise<string[]> {
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_EVIDENCE, "readonly");
    const index = tx.objectStore(STORE_EVIDENCE).index("domain");
    const request = index.getAllKeys();

    request.onsuccess = () => {
      const unique = Array.from(new Set(request.result as string[]));
      resolve(unique);
    };
    request.onerror = () => reject(request.error);
  });
}
