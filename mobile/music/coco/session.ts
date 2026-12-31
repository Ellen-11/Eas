import type { CatalogSource, UserProfile } from "./types";
import { call } from "../transport";
import { Buffer } from "buffer";

type Login = {
  cookie: Record<string, string>;
  profile?: UserProfile;
  savedAt: number;
};
type State = {
  deviceId: string;
  sessions: Partial<Record<CatalogSource, Login>>;
};
let state: State;
let dirty = false;
let writing: Promise<void> = Promise.resolve();
export async function restore() {
  const saved = JSON.parse((await call({ op: "read" })).body);
  state = saved.deviceId
    ? saved
    : {
        deviceId: Buffer.from(crypto.getRandomValues(new Uint8Array(26)))
          .toString("hex")
          .toUpperCase(),
        sessions: {},
      };
  dirty = !saved.deviceId;
}
export function flush() {
  if (dirty) {
    dirty = false;
    const body = JSON.stringify(state);
    writing = writing
      .catch(() => {})
      .then(async () => {
        try {
          await call({ op: "write", body });
        } catch (e) {
          dirty = true;
          throw e;
        }
      });
  }
  return writing;
}
export const session = {
  deviceId: () => state.deviceId,
  get: (source: CatalogSource) => state.sessions[source],
  set(source: CatalogSource, cookie: Login["cookie"]) {
    state.sessions[source] = { cookie, savedAt: Date.now() };
    dirty = true;
  },
  updateCookie(source: CatalogSource, patch: Login["cookie"]) {
    const login = state.sessions[source];
    if (!login) return;
    login.cookie = {
      ...login.cookie,
      ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v)),
    };
    dirty = true;
  },
  setProfile(
    source: CatalogSource,
    profile: UserProfile,
    cookie?: Login["cookie"],
  ) {
    const login = state.sessions[source];
    if (!login || (cookie && cookie !== login.cookie)) return false;
    login.profile = profile;
    dirty = true;
    return true;
  },
  clear(
    source: CatalogSource,
    opts?: { expired?: boolean; expectedSavedAt?: number },
  ) {
    if (
      opts?.expectedSavedAt !== undefined &&
      opts.expectedSavedAt !== state.sessions[source]?.savedAt
    )
      return false;
    delete state.sessions[source];
    dirty = true;
    return true;
  },
};
