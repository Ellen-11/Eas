export const platforms = { netease: "网易云音乐", qq: "QQ 音乐" } as const;
export type Platform = keyof typeof platforms;
export type Song = {
  id: string;
  title: string;
  artist: string;
  cover?: string;
  vip?: boolean;
};
export type Playlist = {
  id: string;
  name: string;
  cover?: string;
  trackCount?: number;
  own: boolean;
  liked?: boolean;
};
export type Page = { tracks: Song[]; next?: number };
export type Profile = { nickname: string; avatar?: string };
export type Commands = {
  profile: Profile | null;
  qr: { image: string };
  poll: {
    status: "waiting" | "scanned" | "expired" | "success";
    profile?: Profile;
  };
  logout: null;
  search: Page;
  playlists: Playlist[];
  playlist: Page;
  daily: Page;
  fm: Page;
  stream: { url: string; trial?: { start: number; end: number } };
  lyrics: { at: number; text: string }[];
  liked: string[];
  like: null;
};
export type Command = {
  source: Platform;
  op: keyof Commands;
  id?: string;
  query?: string;
  offset?: number;
  like?: boolean;
};
