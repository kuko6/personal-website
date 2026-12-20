import type { Point } from "./field.ts";

// The smallest part of the farm that fits on the screen, in scenery pixels.
const MIN_VIEW = 180;
const HORIZON = 0.38;

// The size of a chicken in its own sprite pixels.
export const CHICKEN = 20;
const CHICKEN_SCALE = 2.5 / 3;

// Sizes are in device pixels, and px is how many of them one scenery pixel takes.
export interface View {
  width: number;
  height: number;
  px: number;
  centerX: number;
  horizonY: number;
}

export function viewOf(width: number, height: number): View {
  return {
    width,
    height,
    px: Math.max(1, Math.round(Math.min(width, height) / MIN_VIEW)),
    centerX: Math.round(width / 2),
    horizonY: Math.round(height * HORIZON),
  };
}

// How many device pixels one pixel of the chicken takes.
export function chickenPxOf({ px }: View): number {
  return Math.max(1, Math.round(px * CHICKEN_SCALE));
}

// The size of a drawn chicken in scenery pixels.
export function chickenSizeOf(view: View): number {
  return (CHICKEN * chickenPxOf(view)) / view.px;
}

// The edges of the screen in scenery pixels from its middle.
export function sidesOf({ width, px, centerX }: View) {
  return { left: -centerX / px, right: (width - centerX) / px };
}

// From scenery pixels to the device pixels of the canvas, and back.
export function toScreen({ px, centerX, horizonY }: View, { x, y }: Point): Point {
  return { x: Math.round(centerX + x * px), y: Math.round(horizonY + y * px) };
}

export function toField({ px, centerX, horizonY }: View, { x, y }: Point): Point {
  return { x: (x - centerX) / px, y: (y - horizonY) / px };
}
