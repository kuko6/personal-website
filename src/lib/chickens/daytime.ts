import { sunAt } from "./sun.ts";
import { placeOf } from "./zones.ts";

export type Stage = "sunrise" | "day" | "sunset" | "night";

// How long the low sun stays after sunrise, and dusk after sunset. A short day
// or a short night shrinks this so the stages stay in order.
const LOW_SUN_HOURS = 2;
const FADE_HOURS = 0.5;

export interface Daytime {
  from: Stage;
  to: Stage;
  // How much of `to` covers `from`. It grows once a minute, and stays at 1 after the fade.
  mix: number;
}

interface StageStart {
  stage: Stage;
  // Hour in the local day, from 0 to 24.
  start: number;
}

// A timezone with no city in the table keeps these hours.
const BY_CLOCK: StageStart[] = [
  { stage: "sunrise", start: 6 },
  { stage: "day", start: 8 },
  { stage: "sunset", start: 18 },
  { stage: "night", start: 20 },
];

export function daytimeAt(date: Date): Daytime {
  const place = placeOf(Intl.DateTimeFormat().resolvedOptions().timeZone);
  if (!place) return fade(date, BY_CLOCK);

  // Noon stands in for the whole local day, so the stages don't drift between frames.
  const sun = sunAt(noonOf(date), place.latitude, place.longitude);
  if (sun === "up") return { from: "day", to: "day", mix: 1 };
  if (sun === "down") return { from: "night", to: "night", mix: 1 };
  return fade(date, stagesBetween(sun.sunrise, sun.sunset));
}

function fade(date: Date, stages: StageStart[]): Daytime {
  const hour = date.getHours() + date.getMinutes() / 60;
  // -1 before the first stage, which is still the last stage of the day before.
  const index = stages.findLastIndex(({ start }) => hour >= start);
  const { stage, start } = stages.at(index)!;
  return {
    from: stages.at(index - 1)!.stage,
    to: stage,
    mix: Math.min(1, ((hour - start + 24) % 24) / FADE_HOURS),
  };
}

function stagesBetween(sunrise: Date, sunset: Date): StageStart[] {
  const daylight = (sunset.getTime() - sunrise.getTime()) / 3600000;
  const night = 24 - daylight;
  const low = Math.min(LOW_SUN_HOURS, daylight / 2, night / 2);
  const stages: StageStart[] = [
    { stage: "sunrise", start: clockHour(sunrise) },
    { stage: "day", start: clockHour(hoursLater(sunrise, low)) },
    { stage: "sunset", start: clockHour(sunset) },
    { stage: "night", start: clockHour(hoursLater(sunset, low)) },
  ];
  return stages.sort((a, b) => a.start - b.start);
}

function noonOf(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
}

function hoursLater(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 3600000);
}

function clockHour(date: Date): number {
  return date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600;
}
