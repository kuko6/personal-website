import {
  around,
  between,
  distance,
  keepInside,
  randomPoint,
  type Field,
  type Point,
} from "./field.ts";
import type { Seed } from "./seeds.ts";

export type Breed = "white" | "brown" | "combless" | "rooster";

interface BreedInfo {
  sprite: string;
  sound: string;
  // Start and end of the loud parts of the sound.
  calls: [number, number][];
  // Chance to cluck each time the chicken picks something new to do.
  cluckChance: number;
}

const HEN = {
  sound: "/sounds/chicken.m4a",
  calls: [[0.12, 0.2], [0.27, 0.47]],
  cluckChance: 0.028,
} satisfies Partial<BreedInfo>;

export const BREEDS: Record<Breed, BreedInfo> = {
  white: { ...HEN, sprite: "/images/chickens/chicken.png" },
  brown: { ...HEN, sprite: "/images/chickens/chicken2.png" },
  combless: { ...HEN, sprite: "/images/chickens/chicken3.png" },
  rooster: {
    sprite: "/images/chickens/rooster.png",
    sound: "/sounds/rooster.m4a",
    calls: [[0.07, 0.3], [0.45, 1.9], [1.97, 2.4]],
    cluckChance: 0.014,
  },
};

const FLOCK: Breed[] = ["white", "white", "brown", "brown", "combless", "rooster"];

type Action =
  // What a chicken does on its own.
  | { kind: "idle" | "peck" | "cluck"; duration: number }
  | { kind: "walk"; to: Point }
  // Runs to a seed and eats it.
  | { kind: "fetch"; to: Point; seed: Seed }
  | { kind: "eat"; seed: Seed }
  // In the hand. It's carried to where the feet should go once the pointer really moves.
  | { kind: "held" }
  // `ahead` is the furthest it was carried in the direction it faces.
  | { kind: "carried"; to: Point; ahead: number }
  | { kind: "glide" };

type Habit = "idle" | "walk" | "peck" | "cluck";

// x and y are the point on the ground between the feet, or below them when it's in the air.
export interface Chicken extends Point {
  // How far the feet are above the ground.
  height: number;
  breed: Breed;
  facingRight: boolean;
  action: Action;
  // Time since the action started.
  elapsed: number;
}

const SPEED = { walk: 15, fetch: 35 };
const STEP_LENGTH = 4;
const STROLL_REACH = 60;

// How far the chickens notice seeds.
const SEED_REACH = 120;
// From the middle of the chicken to where its beak touches the ground.
const BEAK_REACH = 4;

const CARRY_HEIGHT = 6;
// How quickly a carried chicken catches up with the pointer, per second.
const CARRY_RATE = 20;
// The chicken turns only when it's carried this far back, so it doesn't flip in a still hand.
const TURN_DISTANCE = 2;
const FALL_SPEED = 20;
const GLIDE_SPEED = 10;
const FLUTTER_TIME = 4 / 60;
const KICK_TIME = 0.12;

// Peck at the ground twice, then come up with a seed in the beak.
const PECK_FRAMES = [
  { column: 1, until: 0.1 },
  { column: 2, until: 0.23 },
  { column: 1, until: 0.37 },
  { column: 2, until: 0.57 },
  { column: 3, until: 1.32 },
];
const PECK_DURATION = PECK_FRAMES.at(-1)!.until;
const SEED_PICKED = PECK_FRAMES.at(-2)!.until;

// Time to settle after the last call.
const CLUCK_END = 0.27;
// The beak marks switch between two and three pixels.
const MARK_TIME = 0.1;

// What can follow the action that just ended, idle if it isn't here. Repeated entries are more
// likely.
const AFTER_PECK: Habit[] = ["peck", "peck", "peck", "peck", "idle", "idle", "idle", "walk", "walk"];
const NEXT: Partial<Record<Action["kind"], Habit[]>> = {
  idle: ["walk", "walk", "walk", "peck", "peck"],
  walk: ["peck", "peck", "peck", "idle"],
  peck: AFTER_PECK,
  eat: AFTER_PECK,
};

// A chicken drops these as soon as it notices a seed.
const CALM = new Set<Action["kind"]>(["idle", "walk", "peck"]);

// Everything on the field.
export interface Farm {
  field: Field;
  flock: Chicken[];
  seeds: Seed[];
}

export function spawnFlock(field: Field): Chicken[] {
  return FLOCK.map((breed) => ({
    ...randomPoint(field),
    height: 0,
    breed,
    facingRight: Math.random() < 0.5,
    action: { kind: "idle", duration: between(0, 5) },
    elapsed: 0,
  }));
}

function pickHabit(kind: Action["kind"], breed: Breed): Habit {
  if (kind !== "cluck" && Math.random() < BREEDS[breed].cluckChance) return "cluck";

  const habits = NEXT[kind] ?? ["idle"];
  return habits[Math.floor(Math.random() * habits.length)];
}

function startHabit(habit: Habit, chicken: Chicken, field: Field): Action {
  switch (habit) {
    case "idle":
      return { kind: habit, duration: between(1.5, 5) };
    case "walk":
      // Close to the chicken, so the flock spreads evenly on any screen.
      return { kind: habit, to: randomPoint(around(chicken, STROLL_REACH, field)) };
    case "peck":
      return { kind: habit, duration: PECK_DURATION };
    case "cluck":
      return { kind: habit, duration: BREEDS[chicken.breed].calls.at(-1)![1] + CLUCK_END };
  }
}

// The closest seed on the ground that no other chicken is after.
function findSeed(chicken: Chicken, { flock, seeds }: Farm): Seed | undefined {
  const taken = flock.flatMap(({ action }) => ("seed" in action ? [action.seed] : []));
  return seeds
    .filter((seed) => seed.height === 0 && distance(chicken, seed) <= SEED_REACH)
    .filter((seed) => !taken.includes(seed))
    .sort((a, b) => distance(chicken, a) - distance(chicken, b))
    .at(0);
}

// Stands on the closer side of the seed, unless that is out of the field.
function fetch(seed: Seed, chicken: Chicken, { left, right }: Field): Action {
  const fromLeft = seed.x + BEAK_REACH > right || (chicken.x < seed.x && seed.x - BEAK_REACH >= left);
  const x = seed.x + (fromLeft ? -BEAK_REACH : BEAK_REACH);
  return { kind: "fetch", to: { x, y: seed.y }, seed };
}

function startAction(chicken: Chicken, action: Action) {
  chicken.action = action;
  chicken.elapsed = 0;
}

export function pickUp(chicken: Chicken) {
  startAction(chicken, { kind: "held" });
}

// Keeps the elapsed time, so the legs don't start over with every move of the pointer.
export function carry(chicken: Chicken, to: Point) {
  const { action } = chicken;
  let ahead = action.kind === "carried" ? action.ahead : chicken.x;
  const back = chicken.facingRight ? ahead - to.x : to.x - ahead;
  if (back > TURN_DISTANCE) chicken.facingRight = !chicken.facingRight;
  if (back > TURN_DISTANCE || back < 0) ahead = to.x;
  chicken.action = { kind: "carried", to, ahead };
}

export function letGo(chicken: Chicken) {
  startAction(chicken, { kind: "glide" });
}

// A chicken in the air still has to land.
export function cluck(chicken: Chicken, field: Field) {
  if (chicken.height > 0) letGo(chicken);
  else startAction(chicken, startHabit("cluck", chicken, field));
}

function walkTowards(chicken: Chicken, to: Point, reach: number) {
  const left = distance(chicken, to);
  if (left <= reach) {
    chicken.x = to.x;
    chicken.y = to.y;
  } else {
    chicken.x += ((to.x - chicken.x) * reach) / left;
    chicken.y += ((to.y - chicken.y) * reach) / left;
  }
}

function carryTowards(chicken: Chicken, to: Point, dt: number, field: Field) {
  const feetY = Math.max(field.top, Math.min(field.front, to.y));
  const ground = { x: to.x, y: feetY + CARRY_HEIGHT };
  keepInside(ground, field);
  // The ground point and the height ease together, so the shadow doesn't jump at the start.
  const ease = 1 - Math.exp(-CARRY_RATE * dt);
  chicken.x += (ground.x - chicken.x) * ease;
  chicken.y += (ground.y - chicken.y) * ease;
  chicken.height += (ground.y - feetY - chicken.height) * ease;
}

// Returns whether the action is over.
function act(chicken: Chicken, dt: number, { field, seeds }: Farm): boolean {
  const { action } = chicken;
  switch (action.kind) {
    case "idle":
    case "peck":
    case "cluck":
      return chicken.elapsed >= action.duration;
    case "walk":
    case "fetch":
      keepInside(action.to, field);
      walkTowards(chicken, action.to, SPEED[action.kind] * dt);
      return distance(chicken, action.to) === 0;
    case "eat":
      if (chicken.elapsed >= SEED_PICKED && seeds.includes(action.seed)) {
        seeds.splice(seeds.indexOf(action.seed), 1);
      }
      return chicken.elapsed >= PECK_DURATION;
    case "held":
      return false;
    case "carried":
      carryTowards(chicken, action.to, dt, field);
      return false;
    case "glide":
      chicken.x += (chicken.facingRight ? 1 : -1) * GLIDE_SPEED * dt;
      chicken.height = Math.max(0, chicken.height - FALL_SPEED * dt);
      return chicken.height === 0;
  }
}

// Undefined when the chicken should go on with what it's doing.
function nextAction(chicken: Chicken, done: boolean, farm: Farm): Action | undefined {
  const { action, breed } = chicken;
  if (done && action.kind === "fetch") return { kind: "eat", seed: action.seed };

  const seed = done || CALM.has(action.kind) ? findSeed(chicken, farm) : undefined;
  if (seed) return fetch(seed, chicken, farm.field);
  if (done) return startHabit(pickHabit(action.kind, breed), chicken, farm.field);
}

export function stepFlock(farm: Farm, dt: number, onCluck: (breed: Breed) => void) {
  for (const chicken of farm.flock) {
    chicken.elapsed += dt;
    // The field shrinks with the window.
    keepInside(chicken, farm.field);

    const next = nextAction(chicken, act(chicken, dt, farm), farm);
    if (!next) continue;
    startAction(chicken, next);
    if (next.kind === "walk" || next.kind === "fetch") chicken.facingRight = next.to.x > chicken.x;
    if (next.kind === "eat") chicken.facingRight = next.seed.x > chicken.x;
    if (next.kind === "cluck") onCluck(chicken.breed);
  }
}

export interface Pose {
  // The cell of the sprite sheet.
  row: number;
  column: number;
  // Length of the marks at the beak, 0 unless a call can be heard right now.
  marks: number;
}

export function poseOf({ breed, action, elapsed }: Chicken): Pose {
  switch (action.kind) {
    case "idle":
    case "held":
      return { row: 0, column: 0, marks: 0 };
    case "walk":
    case "fetch": {
      const steps = (elapsed * SPEED[action.kind]) / STEP_LENGTH;
      return { row: 3, column: Math.floor(steps) % 2, marks: 0 };
    }
    case "peck":
    case "eat":
      return { row: 5, column: PECK_FRAMES.find(({ until }) => elapsed < until)!.column, marks: 0 };
    case "cluck": {
      const call = BREEDS[breed].calls.find(([start, end]) => elapsed >= start && elapsed < end);
      const marks = call ? 2 + (Math.floor((elapsed - call[0]) / MARK_TIME) % 2) : 0;
      return { row: 0, column: 0, marks };
    }
    case "carried":
      return { row: 3, column: Math.floor(elapsed / KICK_TIME) % 2, marks: 0 };
    case "glide":
      return { row: 1, column: Math.floor(elapsed / FLUTTER_TIME) % 2, marks: 0 };
  }
}
