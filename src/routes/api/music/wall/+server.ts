import { wallPage } from "#lib/server/lastfm.ts";
import { musicResponse } from "#lib/server/music.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ fetch, url }) =>
  musicResponse((config) => wallPage(fetch, config, url.searchParams.get("cursor")));
