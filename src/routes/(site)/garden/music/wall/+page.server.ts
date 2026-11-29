import { wallPage } from "$lib/server/lastfm";
import { loadMusic } from "$lib/server/music";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ fetch }) => ({
  music: await loadMusic((config) => wallPage(fetch, config, null)),
});
