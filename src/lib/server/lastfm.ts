import {
  mergeRepeats,
  MUSIC_UNAVAILABLE,
  type MusicOverview,
  type MusicTrack,
  type WallPage,
} from "../music";

export interface MusicConfig {
  username: string;
  apiKey: string;
}

// An error whose message is safe to show to visitors.
export class MusicRequestError extends Error {
  constructor(message = MUSIC_UNAVAILABLE) {
    super(message);
  }
}

interface RecentPage {
  tracks: MusicTrack[];
  totalPages: number;
}

const API_URL = "https://ws.audioscrobbler.com/2.0/";
// Last.fm serves this grey star image when a track has no artwork.
const PLACEHOLDER_IMAGE_ID = "2a96cbd8b46e442fc41c2b86b821562f";
const CURRENT_TTL = 30_000;
// Anchored pages are history, so they can be kept longer.
const ANCHORED_TTL = 300_000;

export async function overview(fetcher: typeof fetch, config: MusicConfig): Promise<MusicOverview> {
  const { tracks } = await recentPage(fetcher, config, 1);
  const nowPlaying = tracks.find((track) => track.isPlaying);
  const played = tracks.filter((track) => !track.isPlaying);
  const [featured = null, ...recent] = nowPlaying ? [nowPlaying, ...played] : played;
  return {
    profileUrl: `https://www.last.fm/user/${encodeURIComponent(config.username)}`,
    featured,
    recent: recent.slice(0, 5),
  };
}

export async function wallPage(
  fetcher: typeof fetch,
  config: MusicConfig,
  cursor: string | null,
): Promise<WallPage> {
  const { page, anchor } = parseCursor(cursor);
  const [history, latest] = await Promise.all([
    recentPage(fetcher, config, page, anchor),
    page === 1 ? recentPage(fetcher, config, 1) : null,
  ]);
  const nowPlaying = latest?.tracks.find((track) => track.isPlaying) ?? null;
  const plays = mergeRepeats([
    ...(nowPlaying ? [nowPlaying] : []),
    ...history.tracks.filter((track) => !track.isPlaying),
  ]);
  return {
    nowPlaying,
    // Merge again, as dropping songs without art can make repeats adjacent.
    tracks: mergeRepeats(plays.filter((track) => track.image)),
    nextCursor: page < history.totalPages ? `${page + 1}:${anchor}` : null,
  };
}

// A cursor is "page:anchor". The anchor freezes the history at one moment, so new
// scrobbles don't move songs between pages.
function parseCursor(cursor: string | null): { page: number; anchor: number } {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (cursor === null) return { page: 1, anchor: nowSeconds - (nowSeconds % 30) };
  const match = /^(\d{1,6}):(\d{10})$/.exec(cursor);
  const page = Number(match?.[1]);
  const anchor = Number(match?.[2]);
  if (!match || page < 1 || anchor > nowSeconds) {
    throw new MusicRequestError("Invalid history cursor.");
  }
  return { page, anchor };
}

function recentPage(
  fetcher: typeof fetch,
  config: MusicConfig,
  page: number,
  anchor?: number,
): Promise<RecentPage> {
  return cachedPage(
    `${config.username}:${page}:${anchor ?? "current"}`,
    anchor ? ANCHORED_TTL : CURRENT_TTL,
    () => fetchRecentPage(fetcher, config, page, anchor),
  );
}

async function fetchRecentPage(
  fetcher: typeof fetch,
  config: MusicConfig,
  page: number,
  anchor?: number,
): Promise<RecentPage> {
  const url = new URL(API_URL);
  url.search = new URLSearchParams({
    method: "user.getRecentTracks",
    user: config.username,
    api_key: config.apiKey,
    format: "json",
    limit: "200",
    page: String(page),
    ...(anchor ? { to: String(anchor) } : {}),
  }).toString();
  const response = await fetcher(url, {
    headers: { "User-Agent": "jpovinec.me/music (personal listening history)" },
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new MusicRequestError();
  return parseRecentPage(await response.json());
}

// A small per-worker cache that also merges concurrent requests for the same key.
// Failed requests are dropped, so the next request tries again.
function createCache<T>(limit: number) {
  const entries = new Map<string, { expiresAt: number; value: Promise<T> }>();
  return (key: string, ttl: number, load: () => Promise<T>): Promise<T> => {
    const now = Date.now();
    const hit = entries.get(key);
    if (hit && hit.expiresAt > now) return hit.value;
    entries.delete(key);
    if (entries.size >= limit) {
      for (const [k, entry] of entries) if (entry.expiresAt <= now) entries.delete(k);
      if (entries.size >= limit) entries.delete(entries.keys().next().value!);
    }
    const value = load();
    entries.set(key, { expiresAt: now + ttl, value });
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key);
    });
    return value;
  };
}

const cachedPage = createCache<RecentPage>(128);

function parseRecentPage(payload: unknown): RecentPage {
  const body = record(payload);
  if (body.error || !body.recenttracks) throw new MusicRequestError();
  const recent = record(body.recenttracks);
  if (!recent.track) return { tracks: [], totalPages: 0 };
  const entries = Array.isArray(recent.track) ? recent.track : [recent.track];
  const total = Number(record(recent["@attr"]).totalPages);
  return {
    tracks: entries.map(parseTrack).filter((track) => track !== null),
    totalPages: Number.isFinite(total) ? Math.max(0, total) : 1,
  };
}

function parseTrack(entry: unknown): MusicTrack | null {
  const item = record(entry);
  const name = text(item.name);
  const artist = text(item.artist);
  if (!name || !artist) return null;
  // Images are listed smallest first, so keep the last usable one.
  let image = "";
  for (const candidate of Array.isArray(item.image) ? item.image : []) {
    const url = safeUrl(text(candidate));
    if (url && !url.includes(PLACEHOLDER_IMAGE_ID)) image = url;
  }
  const isPlaying = record(item["@attr"]).nowplaying === "true";
  const timestamp = Number(record(item.date).uts);
  return {
    name,
    artist,
    album: text(item.album),
    image,
    url:
      safeUrl(item.url) ||
      `https://www.last.fm/music/${encodeURIComponent(artist)}/_/${encodeURIComponent(name)}`,
    playedAt: !isPlaying && Number.isFinite(timestamp) && timestamp > 0 ? timestamp * 1000 : null,
    isPlaying,
  };
}

function record(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {};
}

// Last.fm gives text either as a string or as an object with "#text" or "name".
function text(value: unknown): string {
  if (typeof value === "string") return value;
  const object = record(value);
  if (typeof object["#text"] === "string") return object["#text"];
  return typeof object.name === "string" ? object.name : "";
}

function safeUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}
