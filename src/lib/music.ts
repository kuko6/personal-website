export const MUSIC_UNAVAILABLE = "Listening history is temporarily unavailable.";

// The music-history service has the same types.
export interface MusicTrack {
  name: string;
  artist: string;
  album: string;
  image: string;
  url: string;
  // Null for the song that's playing, which always comes first.
  playedAt: number | null;
}

export interface MusicPage {
  // Newest first.
  tracks: MusicTrack[];
  nextCursor: string | null;
}

export type MusicState<T> =
  | { status: "ready"; value: T }
  | { status: "unconfigured" }
  | { status: "error" };

export async function fetchMusic<T>(path: string): Promise<MusicState<T>> {
  try {
    const response = await fetch(path);
    if (response.ok) return await response.json();
  } catch {
    // Offline or interrupted: report it like any other failure.
  }
  return { status: "error" };
}

export function trackId(track: Pick<MusicTrack, "artist" | "name">): string {
  return [track.artist, track.name]
    .map((value) => value.normalize("NFKC").trim().toLowerCase())
    .join("\u0000");
}

// Key for a tile. A song can have several, so the play time tells them apart.
export function playKey(track: MusicTrack): string {
  return `${trackId(track)}\u0000${track.playedAt ?? "now"}`;
}

// Keeps only the most recent of back-to-back plays of a song.
export function mergeRepeats(tracks: MusicTrack[]): MusicTrack[] {
  return tracks.filter((track, i) => i === 0 || trackId(track) !== trackId(tracks[i - 1]));
}

// Replaces the start of a list of plays with a newer page of them.
export function withNewest(newest: MusicTrack[], tracks: MusicTrack[]): MusicTrack[] {
  const oldest = newest.at(-1)?.playedAt ?? Infinity;
  return [
    ...newest,
    ...tracks.filter(({ playedAt }) => playedAt !== null && playedAt < oldest),
  ];
}

export function relativeTime(playedAt: number, now = Date.now()): string {
  const minutes = Math.max(0, Math.floor((now - playedAt) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${hours === 1 ? "hr" : "hrs"} ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(days > 365 ? { year: "numeric" as const } : {}),
  }).format(playedAt);
}
