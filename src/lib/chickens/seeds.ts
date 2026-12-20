import { around, keepInside, randomPoint, type Field, type Point } from "./field.ts";

// How far from the pointer a seed can land, so a trail of them isn't a straight line.
const SCATTER = 2;
// How far above the pointer a seed starts to fall.
const DROP_HEIGHT = 10;
const GRAVITY = 200;

// x and y are the point on the ground where the seed lands.
export interface Seed extends Point {
  height: number;
  fallSpeed: number;
}

// Seeds dropped in the sky land at the far end of the field.
export function dropSeed(from: Point, field: Field): Seed {
  const below = { ...from };
  keepInside(below, field);
  const ground = randomPoint(around(below, SCATTER, field));
  return { ...ground, height: ground.y - from.y + DROP_HEIGHT, fallSpeed: 0 };
}

export function stepSeeds(seeds: Seed[], dt: number, field: Field) {
  for (const seed of seeds) {
    // The field shrinks with the window.
    keepInside(seed, field);
    if (seed.height === 0) continue;
    seed.fallSpeed += GRAVITY * dt;
    seed.height = Math.max(0, seed.height - seed.fallSpeed * dt);
  }
}
