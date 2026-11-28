export type MusicSource = "lastfm" | "unconfigured";

export interface MusicTrack {
  name: string;
  artist: string;
  album: string;
  image: string;
  url: string;
  playedAt: number | null;
  isPlaying: boolean;
}

export interface MusicFeed {
  username: string;
  profileUrl: string;
  source: MusicSource;
  nowPlaying: MusicTrack | null;
  recentTracks: MusicTrack[];
  wallTracks: MusicTrack[];
  nextCursor: string | null;
  message?: string;
}

export function trackId(track: Pick<MusicTrack, "artist" | "name">): string {
  return [track.artist, track.name]
    .map((value) => value.normalize("NFKC").trim().toLowerCase())
    .join("\u0000");
}

// Keeps the first (most recent) play of each song, filling gaps from older plays.
export function uniqueTracks(tracks: MusicTrack[]): MusicTrack[] {
  const unique = new Map<string, MusicTrack>();
  for (const track of tracks) {
    const id = trackId(track);
    const previous = unique.get(id);
    if (!previous) {
      unique.set(id, { ...track });
    } else {
      previous.image ||= track.image;
      previous.playedAt ??= track.playedAt;
    }
  }
  return [...unique.values()];
}

export function appendTracks(current: MusicTrack[], older: MusicTrack[]): MusicTrack[] {
  return uniqueTracks([...current, ...older]);
}

export function relativeTime(playedAt: number | null, now = Date.now()): string {
  if (playedAt === null) return "";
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
