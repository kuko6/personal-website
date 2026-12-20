// Distances are in scenery art pixels: x = 0 is the middle of the screen, y = 0 is the horizon
// and y grows down. Times are in seconds.

export interface Point {
  x: number;
  y: number;
}

export interface Area {
  left: number;
  right: number;
  back: number;
  front: number;
}

export interface Field extends Area {
  // The highest the feet can be carried.
  top: number;
}

export function between(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function randomPoint({ left, right, back, front }: Area): Point {
  return { x: between(left, right), y: between(back, front) };
}

export function keepInside(point: Point, { left, right, back, front }: Area) {
  point.x = Math.max(left, Math.min(right, point.x));
  point.y = Math.max(back, Math.min(front, point.y));
}

// The part of the area that is within reach of the point.
export function around({ x, y }: Point, reach: number, area: Area): Area {
  return {
    left: Math.max(area.left, x - reach),
    right: Math.min(area.right, x + reach),
    back: Math.max(area.back, y - reach),
    front: Math.min(area.front, y + reach),
  };
}
