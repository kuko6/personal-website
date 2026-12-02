import { musicResponse, wall } from "#lib/server/music.ts";
import type { RequestHandler } from "./$types";

export const GET: RequestHandler = async ({ url }) =>
  musicResponse(await wall(url.searchParams.get("cursor")));
