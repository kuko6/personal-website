import { MUSIC_HISTORY_URL } from "$app/env/private";
import { json } from "@sveltejs/kit";
import { mergeRepeats, type MusicPage, type MusicState, type MusicTrack } from "../music";

// One song to feature and five recent ones.
const OVERVIEW_SONGS = 6;

export function overview(): Promise<MusicState<MusicTrack[]>> {
  return load(async () => mergeRepeats((await historyPage(null)).tracks).slice(0, OVERVIEW_SONGS));
}

// The newest plays, or older ones with a cursor from an earlier page.
export function wall(cursor: string | null): Promise<MusicState<MusicPage>> {
  return load(() => historyPage(cursor));
}

export function musicResponse(state: MusicState<unknown>): Response {
  return json(state, { headers: { "Cache-Control": "no-store" } });
}

async function load<T>(run: () => Promise<T>): Promise<MusicState<T>> {
  if (!MUSIC_HISTORY_URL) return { status: "unconfigured" };
  try {
    return { status: "ready", value: await run() };
  } catch (error) {
    console.error("Music request failed:", error);
    return { status: "error" };
  }
}

// Everything comes from the music-history service, which also does the caching.
async function historyPage(cursor: string | null): Promise<MusicPage> {
  const url = new URL("/plays", MUSIC_HISTORY_URL);
  if (cursor !== null) url.searchParams.set("cursor", cursor);
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`Music history returned ${response.status}`);
  return response.json();
}
