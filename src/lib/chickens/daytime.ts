import { sunAngles, type SunAngles } from "./sun.ts";
import { placeOf } from "./zones.ts";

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
  const place = placeOf(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return lightOf(place ? sunAngles(date, place.latitude, place.longitude) : byClock(date));
}

// A timezone with no city keeps the sun up from 6 to 18, with half an hour of twilight.
function byClock(date: Date): SunAngles {
  const hours = date.getHours() + date.getMinutes() / 60;
  return { hour: ((hours - 12) / 24) * TURN, horizon: TURN / 4, dark: TURN / 4 + TURN / 48 };
}

function lightOf({ hour, horizon, dark }: SunAngles): Daylight {
  // The sun stays up all day, or down all day.
  if (horizon === Math.PI) return { sun: 0.5, moon: 0, cover: 0 };
  if (horizon === 0) return { sun: 0, moon: turned(hour) / TURN, cover: 1 };
  return {
    sun: clamp((hour + horizon) / (2 * horizon)),
    // The night runs from the sunset horizon, past midnight, to the sunrise horizon.
    moon: clamp(turned(hour - horizon) / (TURN - 2 * horizon)),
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
