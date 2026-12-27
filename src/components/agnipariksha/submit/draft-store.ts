// Unsent answers, kept only on this phone. IndexedDB because localStorage
// can't hold recordings. Everything here may fail (private windows, full
// storage), and the page then simply works without it.

import { isFresh, type Draft } from "./draft";

const STORE = "draft";
const KEY = "current";
const FINISHED = "finished";
let database: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  database ??= new Promise((resolve, reject) => {
    const request = indexedDB.open("agnipariksha-submit", 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return database;
}

/** Resolves to what `work` handed to `give`, or null when storage doesn't work. */
async function inStore<T>(work: (store: IDBObjectStore, give: (value: T) => void) => void): Promise<T | null> {
  try {
    const transaction = (await open()).transaction(STORE, "readwrite");
    let given: T | null = null;
    work(transaction.objectStore(STORE), (value) => { given = value; });
    return await new Promise<T | null>((resolve, reject) => {
      transaction.oncomplete = () => resolve(given);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    database = null;
    return null;
  }
}

/** Runs `then` with the keys that were already sent or deleted. An old tab may still hold such answers. */
function withFinished(store: IDBObjectStore, then: (finished: string[]) => void) {
  const request = store.get(FINISHED) as IDBRequest<string[] | undefined>;
  request.onsuccess = () => then(request.result ?? []);
}

export const saveDraft = (draft: Draft) =>
  inStore((store) => withFinished(store, (finished) => {
    if (!finished.includes(draft.key)) store.put({ ...draft, savedAt: Date.now() }, KEY);
  }));

/** Forgets the answers for good, in every tab. Another person's answers stay. */
export const finishDraft = (key: string) =>
  inStore((store) => withFinished(store, (finished) => {
    store.put([...finished, key].slice(-50), FINISHED);
    const current = store.get(KEY) as IDBRequest<Draft | undefined>;
    current.onsuccess = () => { if (current.result?.key === key) store.delete(KEY); };
  }));

export const isFinished = async (key: string) =>
  (await inStore<boolean>((store, give) => withFinished(store, (finished) => give(finished.includes(key))))) ?? false;

export const loadDraft = () =>
  inStore<Draft>((store, give) => {
    const request = store.get(KEY) as IDBRequest<Draft | undefined>;
    request.onsuccess = () => {
      if (!request.result) return;
      if (isFresh(request.result, Date.now())) give(request.result);
      else store.delete(KEY);
    };
  });

// The private link outlives a reload of this tab, but not the tab: the next
// person to use this phone must not find it.
const LINK_KEY = "agnipariksha-link";
export const sentLink = {
  read: () => {
    try { return sessionStorage.getItem(LINK_KEY); } catch { return null; }
  },
  write: (path: string | null) => {
    try {
      if (path) sessionStorage.setItem(LINK_KEY, path);
      else sessionStorage.removeItem(LINK_KEY);
    } catch { /* The link is still on screen. */ }
  },
};
