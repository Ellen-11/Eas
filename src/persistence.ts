import { createStore, getMany, promisifyRequest } from "idb-keyval";

const key = "tide-duet";
const versionKey = key + ":revision";
export const preview = typeof document !== "undefined" && !!document.querySelector("meta[name=ese-preview]");
export const store = createStore(preview ? "ese-swing-demo" : "keyval-store", "keyval");

export class StalePage extends Error {}

// The version and the snapshot must be read and written in the same transaction.
// A small separate version key avoids deserializing all photos on every save.
export function archive<T>() {
  let version: number | undefined;
  let ready = false;
  let writing: Promise<void> | undefined;
  let pending: T | undefined;

  async function load() {
    const [value, revision] = await getMany<unknown>([key, versionKey], store);
    if (
      revision !== undefined &&
      (!Number.isSafeInteger(revision) || Number(revision) < 0)
    )
      throw Error("存档版本无效");
    version = revision as number | undefined;
    ready = true;
    return value as T | undefined;
  }

  async function flush() {
    while (pending !== undefined) {
      const next = (version ?? 0) + 1;
      await store(
        "readwrite",
        (s) =>
          new Promise<void>((resolve, reject) => {
            const tx = s.transaction;
            const check = s.get(versionKey);
            const done = promisifyRequest(tx);
            done.then(() => resolve(), reject);
            check.onsuccess = () => {
              if (check.result !== version) {
                ready = false;
                reject(new StalePage());
                tx.abort();
                return;
              }
              try {
                s.put(pending, key);
                s.put(next, versionKey);
                pending = undefined;
              } catch (err) {
                reject(err);
                tx.abort();
              }
            };
          }),
      );
      version = next;
    }
  }

  function write(value: T) {
    if (!ready) return Promise.reject(new StalePage());
    pending = value;
    // Clear the lock in the same continuation as the final dirty check.
    if (!writing)
      writing = (async () => {
        try {
          do {
            await flush();
          } while (pending !== undefined);
        } finally {
          writing = undefined;
        }
      })();
    return writing;
  }
  return { load, write };
}
