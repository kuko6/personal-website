import { wall } from "#lib/server/music.ts";
import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async () => ({ music: await wall(null) });
