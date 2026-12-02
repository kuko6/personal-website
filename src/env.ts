import { defineEnvVars } from "@sveltejs/kit/env";

// Optional: without it the music pages render as "unconfigured".
const optional = (value: string | undefined) => value;

export const variables = defineEnvVars({
  MUSIC_HISTORY_URL: { schema: optional },
});
