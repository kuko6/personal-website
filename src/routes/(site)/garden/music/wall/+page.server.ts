import { wallPage } from "#lib/server/lastfm.ts";
import { loadMusic } from "#lib/server/music.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ fetch }) => ({
  music: await loadMusic((config) => wallPage(fetch, config, null)),
});
