import {
  BREEDS,
  poseOf,
  spawnFlock,
  stepFlock,
  type Breed,
  type Chicken,
  type Farm,
} from "./flock.ts";
import type { Field } from "./field.ts";
import { daylightAt, minuteOf, type Daylight } from "./daytime.ts";
import { loadAll, loadImage } from "./images.ts";
import { listenToPointers } from "./pointer.ts";
import {
  drawClouds,
  drawPetals,
  loadScenery,
  paintBackdrop,
  paintGrounds,
  type Backdrop,
  type Grounds,
  type Scenery,
} from "./scenery.ts";
import { stepSeeds, type Seed } from "./seeds.ts";
import type { Sound } from "./sound.svelte.ts";
import {
  CHICKEN,
  chickenPxOf,
  chickenSizeOf,
  sidesOf,
  toScreen,
  viewOf,
  type View,
} from "./view.ts";

const SHADOW = "rgb(60 30 40 / 20%)";
const INK = "#4b3329";
// The same two pixels as the seed in the beak.
const SEED = ["#b45f28", "#5f2615"];

// The upper of the two beak marks, in sprite pixels from the front of the chicken and up from
// the beak. The lower one is its mirror image.
const MARK = [[3, 1], [4, 2], [5, 3]];

interface Sprites {
  scenery: Scenery;
  chickens: Record<Breed, HTMLImageElement>;
}

// What has to change only when the canvas is resized.
interface Scene {
  view: View;
  field: Field;
  grounds: Grounds;
}

// The backdrop in the light of one minute.
interface Lit {
  minute: number;
  daylight: Daylight;
  backdrop: Backdrop;
}

async function loadSprites(): Promise<Sprites> {
  const [scenery, chickens] = await Promise.all([
    loadScenery(),
    loadAll(Object.keys(BREEDS) as Breed[], (breed) => loadImage(BREEDS[breed].sprite)),
  ]);
  return { scenery, chickens };
}

function fieldOf(view: View): Field {
  const { left, right } = sidesOf(view);
  return {
    left: left + 12,
    right: right - 12,
    back: 28 / 3,
    front: (view.height - view.horizonY) / view.px - 2,
    top: chickenSizeOf(view) - view.horizonY / view.px,
  };
}

// Draws the chicken facing right, with its feet at the origin.
function drawChicken(
  ctx: CanvasRenderingContext2D,
  chicken: Chicken,
  sheet: HTMLImageElement,
  px: number,
) {
  const { row, column, marks } = poseOf(chicken);
  // The chicken gets a bit taller and thinner with every call.
  const halfWidth = Math.round((CHICKEN / 2) * px * (marks ? 0.95 : 1));
  const height = Math.round(CHICKEN * px * (marks ? 1.06 : 1));
  ctx.drawImage(
    sheet,
    column * CHICKEN, row * CHICKEN, CHICKEN, CHICKEN,
    -halfWidth, -height, halfWidth * 2, height,
  );

  ctx.fillStyle = INK;
  for (const [x, y] of MARK.slice(0, marks)) {
    for (const side of [-y, y]) {
      ctx.fillRect((CHICKEN / 2 + x) * px, (side - 12) * px, px, px);
    }
  }
}

function drawFlock(
  ctx: CanvasRenderingContext2D,
  view: View,
  sheets: Record<Breed, HTMLImageElement>,
  flock: Chicken[],
) {
  const px = chickenPxOf(view);
  const standing = [...flock]
    .sort((a, b) => a.y - b.y)
    .map((chicken) => ({
      chicken,
      ground: toScreen(view, chicken),
      feet: toScreen(view, { x: chicken.x, y: chicken.y - chicken.height }),
    }));

  ctx.fillStyle = SHADOW;
  for (const { ground: { x, y } } of standing) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1.6 * px, 6.8 * px, 2 * px, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const { chicken, feet } of standing) {
    ctx.save();
    ctx.translate(feet.x, feet.y);
    if (!chicken.facingRight) ctx.scale(-1, 1);
    drawChicken(ctx, chicken, sheets[chicken.breed], px);
    ctx.restore();
  }
}

function drawSeeds(ctx: CanvasRenderingContext2D, view: View, seeds: Seed[]) {
  const px = chickenPxOf(view);
  for (const seed of seeds) {
    const { x, y } = toScreen(view, { x: seed.x, y: seed.y - seed.height });
    SEED.forEach((color, i) => {
      ctx.fillStyle = color;
      ctx.fillRect(x + (i - 1) * px, y - px, px, px);
    });
  }
}

function drawFarm(
  ctx: CanvasRenderingContext2D,
  view: View,
  backdrop: Backdrop,
  { scenery, chickens }: Sprites,
  { flock, seeds }: Farm,
  time: number,
) {
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(backdrop.sky, 0, 0);
  drawClouds(ctx, view, scenery.clouds, time);
  ctx.drawImage(backdrop.land, 0, 0);
  drawPetals(ctx, view, time);
  drawSeeds(ctx, view, seeds);
  drawFlock(ctx, view, chickens, flock);
}

function deviceSize(canvas: HTMLCanvasElement) {
  return {
    width: Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio)),
    height: Math.max(1, Math.round(canvas.clientHeight * devicePixelRatio)),
  };
}

function buildScene(canvas: HTMLCanvasElement, { scenery }: Sprites): Scene {
  const { width, height } = deviceSize(canvas);
  canvas.width = width;
  canvas.height = height;
  const view = viewOf(width, height);
  return { view, field: fieldOf(view), grounds: paintGrounds(view, scenery) };
}

function light({ view, grounds }: Scene, { scenery }: Sprites, minute: number): Lit {
  const daylight = daylightAt(minute);
  return { minute, daylight, backdrop: paintBackdrop(view, scenery, grounds, daylight) };
}

// Runs the farm on the canvas until the signal is aborted. Rejects if the images don't load.
// Calls onLight whenever the light changes, starting with the first frame.
export async function runFarm(
  canvas: HTMLCanvasElement,
  sound: Sound,
  signal: AbortSignal,
  onLight: (daylight: Daylight) => void,
) {
  const sprites = await loadSprites();
  if (signal.aborted) return;

  const ctx = canvas.getContext("2d")!;
  let scene = buildScene(canvas, sprites);
  let lit: Lit | undefined;
  const farm: Farm = { field: scene.field, flock: spawnFlock(scene.field), seeds: [] };
  listenToPointers(canvas, farm, () => scene.view, sound.playClicked, signal);
  let previous: number | undefined;

  function tick(now: number) {
    if (signal.aborted) return;
    requestAnimationFrame(tick);

    // Checked every frame, because moving to another monitor changes only the pixel ratio.
    const { width, height } = deviceSize(canvas);
    const resized = canvas.width !== width || canvas.height !== height;
    if (resized) {
      scene = buildScene(canvas, sprites);
      farm.field = scene.field;
    }
    const minute = minuteOf(new Date());
    if (!lit || resized || minute !== lit.minute) {
      lit = light(scene, sprites, minute);
      onLight(lit.daylight);
    }

    // Frames stop while the tab is hidden, and the chickens should wait too.
    const dt = Math.min((now - (previous ?? now)) / 1000, 0.1);
    previous = now;
    stepSeeds(farm.seeds, dt, farm.field);
    stepFlock(farm, dt, sound.play);
    drawFarm(ctx, scene.view, lit.backdrop, sprites, farm, now / 1000);
  }
  requestAnimationFrame(tick);
}
