import { env } from "$env/dynamic/private";
import { json } from "@sveltejs/kit";
import { MUSIC_UNAVAILABLE, type MusicState } from "../music";
import { MusicRequestError, type MusicConfig } from "./lastfm";

// Runs a Last.fm request with the deployment's config and turns the outcome into a
// state the pages can render. On Cloudflare, `env` holds the worker's bindings.
export async function loadMusic<T>(
  run: (config: MusicConfig) => Promise<T>,
): Promise<MusicState<T>> {
  const { LASTFM_USERNAME: username, LASTFM_API_KEY: apiKey } = env;
  if (!username || !apiKey) return { status: "unconfigured" };
  try {
    return { status: "ready", value: await run({ username, apiKey }) };
  } catch (error) {
    const message = error instanceof MusicRequestError ? error.message : MUSIC_UNAVAILABLE;
    return { status: "error", message };
  }
}

export async function musicResponse<T>(run: (config: MusicConfig) => Promise<T>): Promise<Response> {
  return json(await loadMusic(run), { headers: { "Cache-Control": "no-store" } });
}
