import {
  BREEDS,
  poseOf,
  spawnFlock,
  stepFlock,
  type Breed,
  type Chicken,
  type Field,
} from "./flock.ts";

const SCENERY = [
  "sky",
  "clouds",
  "hills_far",
  "hills_near",
  "trees",
  "house",
  "ground_edge",
  "path_top",
  "path_bottom",
  "ground_front",
] as const;

// The smallest part of the farm that fits on the screen, in scenery pixels.
const MIN_VIEW = 180;
const HORIZON = 0.38;

// How far things reach below the horizon, so the grass overlaps them.
const SKY_OVERLAP = 3;
const HILLS_OVERLAP = 2;
const PROPS_OVERLAP = 3;

export const SKY_COLOR = "#b5dfe8"; // top row of sky.png
const SHADOW = "rgb(60 30 40 / 20%)";
const INK = "#4b3329";

// Puts a valley in the middle of the screen.
const HILLS_START = -133;
const PROP = 32;
const TILE = 16;
const TILE_VARIANTS = 10;

// Middle of each tree, and its variant from the smallest (0) to the biggest (4).
const TREES = [
  [-343, 1], [-321, 3], [-298, 2], [-276, 4], [-253, 3], [-232, 0], [-208, 4], [-187, 1],
  [-162, 3], [-141, 2],
  [-114, 2], [-94, 4], [-74, 4], [-50, 3], [-28, 0], [-4, 1], [16, 2], [72, 4], [94, 3],
  [113, 0], [138, 4], [158, 2], [184, 1], [206, 4], [228, 4], [250, 2], [271, 0], [295, 3],
  [318, 1], [340, 4],
];
const HOUSE = 43;

const CLOUD = { width: 48, height: 16 };
const CLOUD_SPACING = 50;
const CLOUD_JITTER = 33;
const CLOUD_LAYERS = [
  { scale: 1.75 / 3, opacity: 0.3, speed: 1 },
  { scale: 2.5 / 3, opacity: 0.75, speed: 3 },
];

const CHICKEN = 20;
const CHICKEN_SCALE = 2.5 / 3;
// The upper of the two beak marks, in sprite pixels from the front of the chicken and up from
// the beak. The lower one is its mirror image.
const MARK = [[3, 1], [4, 2], [5, 3]];

interface Sprites {
  scenery: Record<(typeof SCENERY)[number], HTMLImageElement>;
  chickens: Record<Breed, HTMLImageElement>;
}

// Sizes are in device pixels, and px is how many of them one scenery pixel takes.
interface View {
  width: number;
  height: number;
  px: number;
  centerX: number;
  horizonY: number;
}

// Everything that depends only on the size of the canvas.
interface Scene {
  view: View;
  field: Field;
  land: HTMLCanvasElement;
}

async function loadAll<K extends string>(names: readonly K[], path: (name: K) => string) {
  const images = names.map(async (name) => {
    const image = new Image();
    image.src = path(name);
    await image.decode();
    return [name, image];
  });
  return Object.fromEntries(await Promise.all(images)) as Record<K, HTMLImageElement>;
}

async function loadSprites(): Promise<Sprites> {
  const [scenery, chickens] = await Promise.all([
    loadAll(SCENERY, (name) => `/images/farm/${name}.png`),
    loadAll(Object.keys(BREEDS) as Breed[], (breed) => BREEDS[breed].sprite),
  ]);
  return { scenery, chickens };
}

function viewOf(width: number, height: number): View {
  return {
    width,
    height,
    px: Math.max(1, Math.round(Math.min(width, height) / MIN_VIEW)),
    centerX: Math.round(width / 2),
    horizonY: Math.round(height * HORIZON),
  };
}

function sidesOf({ width, px, centerX }: View) {
  return { left: -centerX / px, right: (width - centerX) / px };
}

function fieldOf(view: View): Field {
  const { left, right } = sidesOf(view);
  return {
    left: left + 12,
    right: right - 12,
    back: 28 / 3,
    front: (view.height - view.horizonY) / view.px - 2,
  };
}

// Stateless, so the same place always gets the same number.
function hash(a: number, b: number): number {
  let h = 7;
  for (const n of [a, b]) {
    h = (h + Math.imul(n, 374761)) | 0;
    h = Math.imul((h >> 16) ^ h, 0x45d9f3b);
    h = Math.imul((h >> 16) ^ h, 0x45d9f3b);
  }
  return ((h >> 16) ^ h) >>> 0;
}

// Draws one cell of a horizontal sheet with its top left corner at x, y.
function drawCell(
  ctx: CanvasRenderingContext2D,
  { px, centerX, horizonY }: View,
  image: HTMLImageElement,
  x: number,
  y: number,
  width = image.width,
  cell = 0,
) {
  ctx.drawImage(
    image,
    cell * width, 0, width, image.height,
    centerX + x * px, horizonY + y * px, width * px, image.height * px,
  );
}

// Left edges of the copies that fill the screen, one of them at start.
function* repeat(view: View, start: number, width: number) {
  const { left, right } = sidesOf(view);
  for (let x = start + Math.floor((left - start) / width) * width; x < right; x += width) yield x;
}

// Hills, trees, the house and the ground. They never change, so they are drawn only once.
function paintLand({ scenery }: Sprites, view: View): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = view.width;
  canvas.height = view.height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;

  for (const hills of [scenery.hills_far, scenery.hills_near]) {
    for (const x of repeat(view, HILLS_START, hills.width)) {
      drawCell(ctx, view, hills, x, HILLS_OVERLAP - hills.height);
    }
  }

  const propsY = PROPS_OVERLAP - PROP;
  for (const [x, variant] of TREES) {
    drawCell(ctx, view, scenery.trees, x - PROP / 2, propsY, PROP, variant);
  }
  drawCell(ctx, view, scenery.house, HOUSE - PROP / 2, propsY);

  const rows = [scenery.ground_edge, scenery.path_top, scenery.path_bottom];
  for (let row = 0; view.horizonY + row * TILE * view.px < view.height; row++) {
    for (const x of repeat(view, 0, TILE)) {
      const variant = hash(x / TILE, row) % TILE_VARIANTS;
      drawCell(ctx, view, rows[row] ?? scenery.ground_front, x, row * TILE, TILE, variant);
    }
  }
  return canvas;
}

function drawSky(ctx: CanvasRenderingContext2D, view: View, sky: HTMLImageElement) {
  ctx.fillStyle = SKY_COLOR;
  ctx.fillRect(0, 0, view.width, view.horizonY);
  for (const x of repeat(view, 0, sky.width)) {
    drawCell(ctx, view, sky, x, SKY_OVERLAP - sky.height);
  }
}

// The sky is an endless row of slots that drifts left. The hash of a slot decides what is in it.
function drawClouds(
  ctx: CanvasRenderingContext2D,
  view: View,
  sheet: HTMLImageElement,
  time: number,
) {
  const { width, height } = CLOUD;
  const { left, right } = sidesOf(view);
  CLOUD_LAYERS.forEach(({ scale, opacity, speed }, layer) => {
    const size = Math.max(1, Math.round(view.px * scale));
    const drift = speed * time;
    const firstSlot = Math.floor((left + drift - width - CLOUD_JITTER) / CLOUD_SPACING);
    const lastSlot = Math.ceil((right + drift) / CLOUD_SPACING);

    ctx.globalAlpha = opacity;
    for (let slot = firstSlot; slot <= lastSlot; slot++) {
      const h = hash(slot, layer);
      if (h % 5 === 0) continue; // leave some gaps
      const x = slot * CLOUD_SPACING + ((h >>> 8) % CLOUD_JITTER) - drift;
      const y = (((h >>> 12) % 100) / 100) * 0.6 * view.horizonY;
      const variant = h % (sheet.height / height);
      ctx.drawImage(
        sheet,
        0, variant * height, width, height,
        Math.round(view.centerX + x * view.px), Math.round(y), width * size, height * size,
      );
    }
  });
  ctx.globalAlpha = 1;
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
  sheets: Sprites["chickens"],
  flock: Chicken[],
) {
  const px = Math.max(1, Math.round(view.px * CHICKEN_SCALE));
  const standing = [...flock]
    .sort((a, b) => a.y - b.y)
    .map((chicken) => ({
      chicken,
      x: Math.round(view.centerX + chicken.x * view.px),
      y: Math.round(view.horizonY + chicken.y * view.px),
    }));

  ctx.fillStyle = SHADOW;
  for (const { x, y } of standing) {
    ctx.beginPath();
    ctx.ellipse(x, y - 1.6 * px, 6.8 * px, 2 * px, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const { chicken, x, y } of standing) {
    ctx.save();
    ctx.translate(x, y);
    if (!chicken.facingRight) ctx.scale(-1, 1);
    drawChicken(ctx, chicken, sheets[chicken.breed], px);
    ctx.restore();
  }
}

function drawFarm(
  ctx: CanvasRenderingContext2D,
  { view, land }: Scene,
  sprites: Sprites,
  flock: Chicken[],
  time: number,
) {
  ctx.imageSmoothingEnabled = false;
  drawSky(ctx, view, sprites.scenery.sky);
  drawClouds(ctx, view, sprites.scenery.clouds, time);
  ctx.drawImage(land, 0, 0);
  drawFlock(ctx, view, sprites.chickens, flock);
}

function deviceSize(canvas: HTMLCanvasElement) {
  return {
    width: Math.max(1, Math.round(canvas.clientWidth * devicePixelRatio)),
    height: Math.max(1, Math.round(canvas.clientHeight * devicePixelRatio)),
  };
}

function fitScene(canvas: HTMLCanvasElement, sprites: Sprites): Scene {
  const { width, height } = deviceSize(canvas);
  canvas.width = width;
  canvas.height = height;
  const view = viewOf(width, height);
  return { view, field: fieldOf(view), land: paintLand(sprites, view) };
}

// Runs the farm on the canvas until the signal is aborted. Rejects if the images don't load.
export async function runFarm(
  canvas: HTMLCanvasElement,
  onCluck: (breed: Breed) => void,
  signal: AbortSignal,
) {
  const sprites = await loadSprites();
  if (signal.aborted) return;

  const ctx = canvas.getContext("2d")!;
  let scene = fitScene(canvas, sprites);
  const flock = spawnFlock(scene.field);
  let previous: number | undefined;

  function tick(now: number) {
    if (signal.aborted) return;
    requestAnimationFrame(tick);

    // Checked every frame, because moving to another monitor changes only the pixel ratio.
    const { width, height } = deviceSize(canvas);
    if (canvas.width !== width || canvas.height !== height) scene = fitScene(canvas, sprites);

    // Frames stop while the tab is hidden, and the chickens should wait too.
    const dt = Math.min((now - (previous ?? now)) / 1000, 0.1);
    previous = now;
    stepFlock(flock, dt, scene.field, onCluck);
    drawFarm(ctx, scene, sprites, flock, now / 1000);
  }
  requestAnimationFrame(tick);
}
