import { musicResponse, overview } from "#lib/server/music.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async () => musicResponse(await overview());
