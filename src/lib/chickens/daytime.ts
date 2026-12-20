export type Stage = "sunrise" | "day" | "sunset" | "night";

// The hour when each stage starts to fade in. The night lasts until the next sunrise.
const STAGES: { stage: Stage; start: number }[] = [
  { stage: "sunrise", start: 6 },
  { stage: "day", start: 8 },
  { stage: "sunset", start: 18 },
  { stage: "night", start: 20 },
];
const FADE_HOURS = 0.5;

export interface Daytime {
  from: Stage;
  to: Stage;
  // How much of `to` covers `from`. It grows once a minute, and stays at 1 after the fade.
  mix: number;
}

export function daytimeAt(date: Date): Daytime {
  const hour = date.getHours() + date.getMinutes() / 60;
  // -1 before the sunrise, which is still the last stage of the day before.
  const index = STAGES.findLastIndex(({ start }) => hour >= start);
  const { stage, start } = STAGES.at(index)!;
  return {
    from: STAGES.at(index - 1)!.stage,
    to: stage,
    mix: Math.min(1, ((hour - start + 24) % 24) / FADE_HOURS),
  };
}
