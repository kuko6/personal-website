import { sunAngles, type SunAngles } from "./sun.ts";
import { placeOf, type Place } from "./zones.ts";

const MINUTE_MS = 60000;
const TURN = 2 * Math.PI;

// The sun and the moon on one arc, from the sunrise horizon (0) to the sunset
// horizon (1), and how much the night covers the day, from 0 to 1.
export interface Daylight {
  sun: number;
  moon: number;
  cover: number;
}

// The sky changes once a minute.
export function minuteOf(date: Date): number {
  return Math.floor(date.getTime() / MINUTE_MS);
}

export function daylightAt(minute: number): Daylight {
  const date = new Date(minute * MINUTE_MS);
  const { latitude, longitude } =
    placeOf(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? onEquator(date);
  return lightOf(sunAngles(date, latitude, longitude));
}

// A timezone with no city, like UTC, gets the equator, where the sun is up from about 6 to 18.
function onEquator(date: Date): Place {
  // The offset is in minutes, positive to the west, and the earth turns a degree in 4 of them.
  return { latitude: 0, longitude: -date.getTimezoneOffset() / 4 };
}

function lightOf({ hour, horizon, dark }: SunAngles): Daylight {
  // The sun stays up all day, or down all day. Down all day is plain night, without the
  // twilight that some of these places get around noon.
  if (horizon === Math.PI) return { sun: 0.5, moon: 0, cover: 0 };
  if (horizon === 0) return { sun: 0, moon: turned(hour) / TURN, cover: 1 };
  return {
    sun: clamp((hour + horizon) / (2 * horizon)),
    // The night runs from the sunset horizon, past midnight, to the sunrise horizon.
    moon: clamp(turned(hour - horizon) / (TURN - 2 * horizon)),
    // Always 1 at midnight, even where the summer night never gets dark. The sun jumps from the
    // sunset horizon to the sunrise one then, and only a full cover hides it.
    cover: clamp((Math.abs(hour) - horizon) / (dark - horizon)),
  };
}

// The angle from 0 to a full turn.
function turned(angle: number): number {
  return ((angle % TURN) + TURN) % TURN;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}
