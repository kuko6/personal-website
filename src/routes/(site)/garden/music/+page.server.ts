import { overview } from "$lib/server/lastfm";
import { loadMusic } from "$lib/server/music";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async ({ fetch }) => ({
  music: await loadMusic((config) => overview(fetch, config)),
});
