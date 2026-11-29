import { wallPage } from "$lib/server/lastfm";
import { musicResponse } from "$lib/server/music";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ fetch, url }) =>
  musicResponse((config) => wallPage(fetch, config, url.searchParams.get("cursor")));
