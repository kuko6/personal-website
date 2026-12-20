import { distance, type Point } from "./field.ts";
import { carry, cluck, letGo, pickUp, type Breed, type Chicken, type Farm } from "./flock.ts";
import { dropSeed } from "./seeds.ts";
import { chickenSizeOf, toField, type View } from "./view.ts";

// How far the pointer can move in a click, in CSS pixels.
const CLICK_REACH = 6;
// How far apart the seeds are when the pointer is dragged, in scenery pixels.
const SEED_SPACING = 8;

// What a pointer does from when it goes down until it's released.
interface Gesture {
  cursor: string;
  move(event: PointerEvent): void;
  end(finished: boolean): void;
}

// The front one when there are more. A chicken in the hand can't be grabbed again.
function chickenAt(point: Point, flock: Chicken[], view: View): Chicken | undefined {
  const size = chickenSizeOf(view);
  return flock
    .filter(({ action }) => action.kind !== "held" && action.kind !== "carried")
    .filter(({ x, y, height }) => {
      const up = y - height - point.y;
      return Math.abs(point.x - x) <= size / 2 && up >= 0 && up <= size;
    })
    .sort((a, b) => a.y - b.y)
    .at(-1);
}

// Lets the visitor feed the chickens, click them and carry them around, until the signal is aborted.
export function listenToPointers(
  canvas: HTMLCanvasElement,
  farm: Farm,
  // The view changes with the size of the window.
  getView: () => View,
  onClick: (breed: Breed) => void,
  signal: AbortSignal,
) {
  // By pointer, because every finger can do something else.
  const gestures = new Map<number, Gesture>();

  function pointOf({ offsetX, offsetY }: PointerEvent): Point {
    return toField(getView(), { x: offsetX * devicePixelRatio, y: offsetY * devicePixelRatio });
  }

  function hold(chicken: Chicken, down: PointerEvent): Gesture {
    const from = pointOf(down);
    // From the pointer to the feet, so the chicken doesn't jump under the pointer.
    const offset = { x: chicken.x - from.x, y: chicken.y - chicken.height - from.y };
    let carried = false;
    pickUp(chicken);
    return {
      cursor: "grabbing",
      move(event) {
        const moved = Math.hypot(event.offsetX - down.offsetX, event.offsetY - down.offsetY);
        carried ||= moved > CLICK_REACH;
        const { x, y } = pointOf(event);
        if (carried) carry(chicken, { x: x + offset.x, y: y + offset.y });
      },
      end(finished) {
        if (carried || !finished) return letGo(chicken);
        onClick(chicken.breed);
        cluck(chicken, farm.field);
      },
    };
  }

  function feed(down: PointerEvent): Gesture {
    let last = pointOf(down);
    farm.seeds.push(dropSeed(last, farm.field));
    return {
      cursor: "",
      // Fast pointers skip far between events, so the gap is filled with seeds too.
      move(event) {
        const to = pointOf(event);
        for (let left = distance(last, to); left >= SEED_SPACING; left = distance(last, to)) {
          const part = SEED_SPACING / left;
          last = { x: last.x + (to.x - last.x) * part, y: last.y + (to.y - last.y) * part };
          farm.seeds.push(dropSeed(last, farm.field));
        }
      },
      end() {},
    };
  }

  function showCursor(event: PointerEvent) {
    const hovered = chickenAt(pointOf(event), farm.flock, getView());
    canvas.style.cursor = gestures.get(event.pointerId)?.cursor ?? (hovered ? "grab" : "");
  }

  function start(event: PointerEvent) {
    if (event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    const chicken = chickenAt(pointOf(event), farm.flock, getView());
    gestures.set(event.pointerId, chicken ? hold(chicken, event) : feed(event));
    showCursor(event);
  }

  function move(event: PointerEvent) {
    // A context menu can swallow the pointerup.
    if (event.buttons === 0) end(event);
    gestures.get(event.pointerId)?.move(event);
    showCursor(event);
  }

  function end(event: PointerEvent) {
    gestures.get(event.pointerId)?.end(event.type === "pointerup");
    gestures.delete(event.pointerId);
    showCursor(event);
  }

  canvas.addEventListener("pointerdown", start, { signal });
  canvas.addEventListener("pointermove", move, { signal });
  canvas.addEventListener("pointerup", end, { signal });
  canvas.addEventListener("pointercancel", end, { signal });
}
