// Dictionary cache in IndexedDB, on this computer only. Listings are never stored.
import type { Release } from "./dictionary.ts";

const STORE = "releases";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("term-lotse", 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "key" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req?.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export const loadReleases = async () => (await run<Release[]>("readonly", (s) => s.getAll())) ?? [];
export const saveReleases = (list: Release[]) => run("readwrite", (s) => list.forEach((r) => s.put(r)));
export const deleteReleases = (keys: string[]) => run("readwrite", (s) => keys.forEach((k) => s.delete(k)));
