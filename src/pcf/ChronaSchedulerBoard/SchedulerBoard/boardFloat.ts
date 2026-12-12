/*
 * Where a floating line of the board goes: the line beside the pointer while a work item is dragged, and the result
 * of a save at its card (Matt 2026-11-19: "can it wrap so it's not quite so wide" and "not place it directly over the
 * edited item"), then "fix the roster message covering the neighbouring chip"). The line keeps to a width and wraps
 * inside it, and sits beside what it is about, never over it, nor over any other card where a spot is free, inside an
 * area of the board: the grid drawn, in every layout.
 */

/** A box in the page, in pixels from the page's top left. */
export interface Box {
  readonly bottom: number;
  readonly left: number;
  readonly right: number;
  readonly top: number;
}

/** The widest a floating line gets: the work item and its time on the first line, the rest wraps below. */
export const LINE_WIDTH = 320;
/** The room a line keeps from what it is beside and from the area's edges. */
export const LINE_GAP = 4;

/** A side of what a line is about: after it (to its right), before it, below it or above it. */
export type Side = "after" | "before" | "below" | "above";

export interface Float {
  readonly left: number;
  readonly top: number;
  readonly side: Side;
  /**
   * False when no side had a free spot (room in the area and no card under it): the line is then kept inside the area
   * on the side that covers the least card area, never over what it is about while another side is off it.
   */
  readonly fits: boolean;
}

/** The widest a line may be in an area: its own width, or the area's less its edges where the area is narrower. */
export const lineWidthIn = (area: Box): number => Math.max(0, Math.min(LINE_WIDTH, area.right - area.left - 2 * LINE_GAP));

const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, Math.max(low, high)));

/** The area two boxes share, in square pixels. */
export const sharedArea = (one: Box, other: Box): number =>
  Math.max(0, Math.min(one.right, other.right) - Math.max(one.left, other.left)) * Math.max(0, Math.min(one.bottom, other.bottom) - Math.max(one.top, other.top));

/**
 * A line of `size` beside `box`, inside `area`. The spots are the `sides` in order; along a side the line starts at
 * `along`'s start (its left, below and above; its top, after and before) and, where the area ends first, it ends at
 * `along`'s end (its right; its bottom) instead. `along` is the box itself unless a line follows something else along
 * it, such as the pointer. It takes the first spot with room in the area that covers none of `cards` (the cards drawn,
 * the one it is about among them or not). Where none is free, it takes, of the spots with room, the one that covers the
 * least card area; with no room anywhere, the one that covers the least, never one over `box` while another is off it,
 * and keeps it inside the area.
 */
export function floatBeside(area: Box, box: Box, size: { readonly width: number; readonly height: number }, sides: readonly Side[], along: Box = box, cards: readonly Box[] = []): Float {
  const { height, width } = size;
  const gap = LINE_GAP;
  const acrossX = (): number => (along.left + width > area.right - gap ? along.right - width : along.left);
  const acrossY = (): number => (along.top + height > area.bottom - gap ? along.bottom - height : along.top);
  const tried = sides.map((side) => {
    const spot = ((): { left: number; top: number; room: number } => {
      switch (side) {
        case "after":
          return { left: box.right + gap, room: area.right - gap - (box.right + gap + width), top: acrossY() };
        case "before":
          return { left: box.left - gap - width, room: box.left - gap - width - (area.left + gap), top: acrossY() };
        case "below":
          return { left: acrossX(), room: area.bottom - gap - (box.bottom + gap + height), top: box.bottom + gap };
        default:
          return { left: acrossX(), room: box.top - gap - height - (area.top + gap), top: box.top - gap - height };
      }
    })();
    const left = within(spot.left, area.left + gap, area.right - gap - width);
    const top = within(spot.top, area.top + gap, area.bottom - gap - height);
    const line: Box = { bottom: top + height, left, right: left + width, top };
    const covered = cards.reduce((sum, card) => sum + sharedArea(line, card), 0);
    return { covered, left, onOwn: sharedArea(line, box) > 0, room: spot.room, side, top };
  });
  const [first] = tried;
  if (!first) {
    throw new Error("A floating line needs a side to go on.");
  }
  const free = tried.find((one) => one.room >= 0 && one.covered === 0);
  // With no free spot: a spot with room, off what the line is about, first (a spot without room is pushed back into the
  // area, onto what it is beside); then the least card area covered, then the most room.
  const roomy = tried.filter((one) => one.room >= 0 && !one.onOwn);
  const offOwn = tried.filter((one) => !one.onOwn);
  const pool = roomy.length > 0 ? roomy : offOwn.length > 0 ? offOwn : tried;
  const chosen = free ?? pool.reduce((best, one) => (one.covered < best.covered || (one.covered === best.covered && one.room > best.room) ? one : best));
  return { fits: free !== undefined, left: chosen.left, side: chosen.side, top: chosen.top };
}

/** Whether two boxes overlap. */
export const overlaps = (one: Box, other: Box): boolean => one.left < other.right && other.left < one.right && one.top < other.bottom && other.top < one.bottom;
