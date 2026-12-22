import type { Daylight } from "./daytime.ts";
import { loadAll, loadImage } from "./images.ts";
import { sidesOf, type View } from "./view.ts";

const LAND = [
  "hills_far",
  "hills_near",
  "trees",
  "house",
  "ground_edge",
  "path_top",
  "path_bottom",
  "ground_front",
] as const;

const SKY = ["sunrise", "day", "sunset", "night"] as const;

const TINT = { sunrise: "#f2e2f0", sunset: "#ffe2cc" };

// Half-width and height of the arc, in scenery pixels.
const ARC_X = 72;
const ARC_Y = 46;

// How far things reach below the horizon, so the grass overlaps them.
const SKY_OVERLAP = 3;
const HILLS_OVERLAP = 2;
const PROPS_OVERLAP = 3;

// Puts a valley in the middle of the screen.
const HILLS_START = -133;
const PROP = 32;
const TILE = 16;
const TILE_VARIANTS = 10;

// Middle of each tree, and its variant from the smallest (0) to the biggest (4).
const TREES = [
  [-343, 1], [-321, 3], [-298, 2], [-276, 4], [-253, 3], [-232, 0], [-208, 4], [-187, 1],
  [-162, 3], [-141, 2], [-114, 2], [-94, 4], [-74, 4], [-50, 3], [-28, 0], [-4, 1],
  [16, 2], [72, 4], [94, 3], [113, 0], [138, 4], [158, 2], [184, 1], [206, 4],
  [228, 4], [250, 2], [271, 0], [295, 3], [318, 1], [340, 4],
];
const HOUSE = 43;

const CLOUD = { width: 48, height: 16 };
const CLOUD_SPACING = 50;
const CLOUD_JITTER = 33;
const CLOUD_LAYERS = [
  { scale: 1.75 / 3, opacity: 0.3, speed: 1 },
  { scale: 2.5 / 3, opacity: 0.75, speed: 3 },
];

const PETAL_COLORS = ["#f7b6b6", "#fffaf0", "#fffaf0"];
// How much of the screen there is for each petal, in square scenery pixels.
const PETAL_AREA = 8000;
// How far past the edges the petals go before they come back on the other side.
const PETAL_MARGIN = 4;

type Land = Record<(typeof LAND)[number], HTMLImageElement>;

export interface Scenery {
  skies: Record<(typeof SKY)[number], HTMLImageElement>;
  orbs: Record<"sun" | "moon", HTMLImageElement>;
  lands: Record<"day" | "night", Land>;
  clouds: HTMLImageElement;
}

// The land by day and by night, as big as the screen. The light only blends them.
export interface Grounds {
  day: HTMLCanvasElement;
  night: HTMLCanvasElement;
}

// The parts that don't move, as big as the screen. The clouds go between them.
export interface Backdrop {
  sky: HTMLCanvasElement;
  land: HTMLCanvasElement;
}

export async function loadScenery(): Promise<Scenery> {
  const [skies, orbs, lands, clouds] = await Promise.all([
    loadAll(SKY, (name) => loadImage(`/images/farm/${name}/sky.png`)),
    loadAll(["sun", "moon"], (orb) => loadImage(`/images/farm/${orb}.png`)),
    loadAll(["day", "night"], (time) =>
      loadAll(LAND, (name) => loadImage(`/images/farm/${time}/${name}.png`)),
    ),
    loadImage("/images/farm/clouds.png"),
  ]);
  return { skies, orbs, lands, clouds };
}

function createLayer(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

// A copy of the layer multiplied by a color, from not at all (0) to fully (1). Keeps the
// transparent parts.
function lightLayer(layer: HTMLCanvasElement, color: string, amount: number) {
  const { canvas, ctx } = createLayer(layer.width, layer.height);
  ctx.drawImage(layer, 0, 0);
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = amount;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, layer.width, layer.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.globalAlpha = 1;
  ctx.drawImage(layer, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  return { canvas, ctx };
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

// The colors of the low sun, in the morning or in the evening.
function lowOf(sun: number): "sunrise" | "sunset" {
  return sun < 0.5 ? "sunrise" : "sunset";
}

// From 0 with the sun on the horizon to 1 at the top of the arc.
function heightOf(sun: number): number {
  return Math.sin(Math.PI * sun);
}

function drawSky(ctx: CanvasRenderingContext2D, view: View, sky: HTMLImageElement, alpha: number) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  const top = SKY_OVERLAP - sky.height;
  // Tall screens continue the color of the top row. Only above the sky, or it would blend twice.
  const above = Math.max(0, view.horizonY + top * view.px);
  ctx.drawImage(sky, 0, 0, 1, 1, 0, 0, ctx.canvas.width, above);
  for (const x of repeat(view, -Math.floor(sky.width / 2), sky.width)) {
    drawCell(ctx, view, sky, x, top);
  }
}

// One arc from the left horizon (0) to the right (1). drawCell takes the top left.
function drawOnArc(
  ctx: CanvasRenderingContext2D,
  view: View,
  image: HTMLImageElement,
  t: number,
  alpha: number,
) {
  if (alpha <= 0) return;
  ctx.globalAlpha = alpha;
  drawCell(
    ctx,
    view,
    image,
    Math.round(-ARC_X * Math.cos(Math.PI * t) - image.width / 2),
    Math.round(-ARC_Y * Math.sin(Math.PI * t) - image.height / 2),
  );
}

function paintSky(
  view: View,
  { skies, orbs }: Scenery,
  { sun, moon, cover }: Daylight,
): HTMLCanvasElement {
  const { canvas, ctx } = createLayer(view.width, view.horizonY + SKY_OVERLAP * view.px);
  drawSky(ctx, view, skies[lowOf(sun)], 1);
  drawSky(ctx, view, skies.day, heightOf(sun));
  drawSky(ctx, view, skies.night, cover);
  drawOnArc(ctx, view, orbs.sun, sun, 1 - cover);
  drawOnArc(ctx, view, orbs.moon, moon, cover);
  ctx.globalAlpha = 1;
  return canvas;
}

// Hills, trees, the house and the ground.
function paintGround(view: View, land: Land): HTMLCanvasElement {
  const { canvas, ctx } = createLayer(view.width, view.height);

  for (const hills of [land.hills_far, land.hills_near]) {
    for (const x of repeat(view, HILLS_START, hills.width)) {
      drawCell(ctx, view, hills, x, HILLS_OVERLAP - hills.height);
    }
  }

  const propsY = PROPS_OVERLAP - PROP;
  for (const [x, variant] of TREES) {
    drawCell(ctx, view, land.trees, x - PROP / 2, propsY, PROP, variant);
  }
  drawCell(ctx, view, land.house, HOUSE - PROP / 2, propsY);

  const rows = [land.ground_edge, land.path_top, land.path_bottom];
  for (let row = 0; view.horizonY + row * TILE * view.px < view.height; row++) {
    for (const x of repeat(view, 0, TILE)) {
      const variant = hash(x / TILE, row) % TILE_VARIANTS;
      drawCell(ctx, view, rows[row] ?? land.ground_front, x, row * TILE, TILE, variant);
    }
  }
  return canvas;
}

export function paintGrounds(view: View, { lands }: Scenery): Grounds {
  return { day: paintGround(view, lands.day), night: paintGround(view, lands.night) };
}

function paintLand({ day, night }: Grounds, { sun, cover }: Daylight): HTMLCanvasElement {
  const { canvas, ctx } = lightLayer(day, TINT[lowOf(sun)], 1 - heightOf(sun));
  ctx.globalAlpha = cover;
  ctx.drawImage(night, 0, 0);
  ctx.globalAlpha = 1;
  return canvas;
}

export function paintBackdrop(
  view: View,
  scenery: Scenery,
  grounds: Grounds,
  daylight: Daylight,
): Backdrop {
  return { sky: paintSky(view, scenery, daylight), land: paintLand(grounds, daylight) };
}

// The sky is an endless row of slots that drifts left. The hash of a slot decides what is in it.
export function drawClouds(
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

// Wraps the value into the range from 0 to size.
function wrap(value: number, size: number): number {
  return ((value % size) + size) % size;
}

// Petals that fall and drift to the left. Their positions come only from the time.
export function drawPetals(
  ctx: CanvasRenderingContext2D,
  { width, height, px }: View,
  time: number,
) {
  const across = width / px + 2 * PETAL_MARGIN;
  const down = height / px + 2 * PETAL_MARGIN;
  const count = Math.round((width * height) / (px * px * PETAL_AREA));
  for (let i = 0; i < count; i++) {
    const x = wrap(i * 137 - time * 7.3 + Math.sin(time + i) * 6.7, across) - PETAL_MARGIN;
    const y = wrap(i * 92 + time * (4.7 + (i % 5)), down) - PETAL_MARGIN;
    // Switching between wide and narrow makes the petal seem to turn.
    const petalWidth = Math.sin(time * 3 + i) > 0 ? 2 : 1;
    ctx.fillStyle = PETAL_COLORS[i % PETAL_COLORS.length];
    ctx.fillRect(Math.round(x * px), Math.round(y * px), petalWidth * px, px);
  }
}
