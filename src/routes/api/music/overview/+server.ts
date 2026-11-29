import { overview } from "$lib/server/lastfm";
import { musicResponse } from "$lib/server/music";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ fetch }) => musicResponse((config) => overview(fetch, config));
