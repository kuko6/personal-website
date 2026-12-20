// Distances are in scenery art pixels: x = 0 is the middle of the screen, y = 0 is the horizon
// and y grows down. Times are in seconds.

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

interface Point {
  x: number;
  y: number;
}

export interface Field {
  left: number;
  right: number;
  back: number;
  front: number;
}

type Action =
  | { kind: "idle" | "peck" | "cluck"; duration: number }
  | { kind: "walk"; to: Point };

// x and y are the point on the ground between the feet.
export interface Chicken extends Point {
  breed: Breed;
  facingRight: boolean;
  action: Action;
  // Time since the action started.
  elapsed: number;
}

const WALK_SPEED = 15;
const STEP_LENGTH = 4;
const STROLL_REACH = 60;

// Peck at the ground twice, then come up with a seed in the beak.
const PECK_FRAMES = [
  { column: 1, until: 0.1 },
  { column: 2, until: 0.23 },
  { column: 1, until: 0.37 },
  { column: 2, until: 0.57 },
  { column: 3, until: 1.32 },
];
const PECK_DURATION = PECK_FRAMES.at(-1)!.until;

// Time to settle after the last call.
const CLUCK_END = 0.27;
// The beak marks switch between two and three pixels.
const MARK_TIME = 0.1;

// What can follow the action that just ended. Repeated entries are more likely.
const NEXT: Record<Action["kind"], Action["kind"][]> = {
  idle: ["walk", "walk", "walk", "peck", "peck"],
  walk: ["peck", "peck", "peck", "idle"],
  peck: ["peck", "peck", "peck", "peck", "idle", "idle", "idle", "walk", "walk"],
  cluck: ["idle"],
};

function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function randomPoint(field: Field): Point {
  return { x: between(field.left, field.right), y: between(field.back, field.front) };
}

function keepInside(point: Point, field: Field) {
  point.x = Math.max(field.left, Math.min(field.right, point.x));
  point.y = Math.max(field.back, Math.min(field.front, point.y));
}

export function spawnFlock(field: Field): Chicken[] {
  return FLOCK.map((breed) => ({
    ...randomPoint(field),
    breed,
    facingRight: Math.random() < 0.5,
    action: { kind: "idle", duration: between(0, 5) },
    elapsed: 0,
  }));
}

// Picked from the part of the field around the chicken, so the flock spreads evenly on any screen.
function strollTarget({ x, y }: Point, field: Field): Point {
  return randomPoint({
    left: Math.max(field.left, x - STROLL_REACH),
    right: Math.min(field.right, x + STROLL_REACH),
    back: Math.max(field.back, y - STROLL_REACH),
    front: Math.min(field.front, y + STROLL_REACH),
  });
}

function pickNext(chicken: Chicken): Action["kind"] {
  const { kind } = chicken.action;
  if (kind !== "cluck" && Math.random() < BREEDS[chicken.breed].cluckChance) return "cluck";

  return NEXT[kind][Math.floor(Math.random() * NEXT[kind].length)];
}

function startAction(kind: Action["kind"], chicken: Chicken, field: Field): Action {
  switch (kind) {
    case "idle":
      return { kind, duration: between(1.5, 5) };
    case "walk":
      return { kind, to: strollTarget(chicken, field) };
    case "peck":
      return { kind, duration: PECK_DURATION };
    case "cluck":
      return { kind, duration: BREEDS[chicken.breed].calls.at(-1)![1] + CLUCK_END };
  }
}

function isDone({ action, elapsed, x, y }: Chicken): boolean {
  if (action.kind === "walk") return x === action.to.x && y === action.to.y;
  return elapsed >= action.duration;
}

function walkTowards(chicken: Chicken, to: Point, reach: number) {
  const distance = Math.hypot(to.x - chicken.x, to.y - chicken.y);
  if (distance <= reach) {
    chicken.x = to.x;
    chicken.y = to.y;
  } else {
    chicken.x += ((to.x - chicken.x) * reach) / distance;
    chicken.y += ((to.y - chicken.y) * reach) / distance;
  }
}

export function stepFlock(
  flock: Chicken[],
  dt: number,
  field: Field,
  onCluck: (breed: Breed) => void,
) {
  for (const chicken of flock) {
    chicken.elapsed += dt;
    // The field shrinks with the window.
    keepInside(chicken, field);
    if (chicken.action.kind === "walk") {
      keepInside(chicken.action.to, field);
      walkTowards(chicken, chicken.action.to, WALK_SPEED * dt);
    }
    if (!isDone(chicken)) continue;

    const action = startAction(pickNext(chicken), chicken, field);
    chicken.action = action;
    chicken.elapsed = 0;
    if (action.kind === "walk") chicken.facingRight = action.to.x > chicken.x;
    if (action.kind === "cluck") onCluck(chicken.breed);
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
      return { row: 0, column: 0, marks: 0 };
    case "walk":
      return { row: 3, column: Math.floor((elapsed * WALK_SPEED) / STEP_LENGTH) % 2, marks: 0 };
    case "peck":
      return { row: 5, column: PECK_FRAMES.find(({ until }) => elapsed < until)!.column, marks: 0 };
    case "cluck": {
      const call = BREEDS[breed].calls.find(([start, end]) => elapsed >= start && elapsed < end);
      const marks = call ? 2 + (Math.floor((elapsed - call[0]) / MARK_TIME) % 2) : 0;
      return { row: 0, column: 0, marks };
    }
  }
}
