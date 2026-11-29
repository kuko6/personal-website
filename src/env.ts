import { defineEnvVars } from "@sveltejs/kit/env";

// Both stay optional: without them the music pages render as "unconfigured".
const optional = (value: string | undefined) => value;

export const variables = defineEnvVars({
  LASTFM_USERNAME: { schema: optional },
  LASTFM_API_KEY: { schema: optional },
});
