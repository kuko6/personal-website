// The smallest part of the farm that fits on the screen, in scenery pixels.
const MIN_VIEW = 180;
const HORIZON = 0.38;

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

// The edges of the screen in scenery pixels from its middle.
export function sidesOf({ width, px, centerX }: View) {
  return { left: -centerX / px, right: (width - centerX) / px };
}
