import { createStore, getMany, promisifyRequest } from "idb-keyval";

const key = "tide-duet";
const versionKey = key + ":revision";
export const store = createStore("keyval-store", "keyval");

// Only ESE media belongs to the portable archive. Never copy unrelated
// same-origin data, older conversations or device credentials.
export function mediaKey(k: unknown): k is string {
  return (
    typeof k === "string" &&
    /^(?:TideFont_[a-z0-9]+:|ese-(?:audio:ese-disc:file:|lrc:ese-disc:|disc:|last-track$))/.test(
      k,
    )
  );
}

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
  async function replace(
    value: T,
    media: Map<string, unknown>,
    keepMusic: boolean,
  ) {
    if (writing) await writing;
    if (!ready) throw new StalePage();
    // Hold the same revision guard as a normal write. Only this tab reloads.
    ready = false;
    try {
      await store("readwrite", async (s) => {
        const done = promisifyRequest(s.transaction);
        const revision = s.get(versionKey);
        const keys = s.getAllKeys();
        let failure: unknown;
        keys.onsuccess = () => {
          try {
            if (revision.result !== version) throw new StalePage();
            for (const k of keys.result)
              if (mediaKey(k) && !(keepMusic && k.startsWith("ese-")))
                s.delete(k);
            for (const [k, v] of media) {
              if (!mediaKey(k)) throw Error("无效附件");
              s.put(v, k);
            }
            s.put(value, key);
            s.put((version ?? 0) + 1, versionKey);
            s.delete("ese-github-device");
          } catch (e) {
            failure = e;
            s.transaction.abort();
          }
        };
        try {
          await done;
        } catch (e) {
          throw failure ?? e;
        }
      });
    } catch (e) {
      ready = !(e instanceof StalePage);
      throw e;
    }
  }
  return { load, write, replace };
}
