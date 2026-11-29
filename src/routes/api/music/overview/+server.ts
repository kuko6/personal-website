import { overview } from "#lib/server/lastfm.ts";
import { musicResponse } from "#lib/server/music.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = ({ fetch }) => musicResponse((config) => overview(fetch, config));
