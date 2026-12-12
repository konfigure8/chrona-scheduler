/**
 * Where the board's floating lines go (SchedulerBoard/boardFloat.ts): the drag line and the result of a save keep to
 * 320 px and sit beside what they are about, never over it, inside the grid; they flip at its edges.
 */
import assert from "node:assert/strict";

import { LINE_GAP, LINE_WIDTH, type Box, floatBeside, lineWidthIn, overlaps, sharedArea } from "../SchedulerBoard/boardFloat";

const area: Box = { bottom: 800, left: 200, right: 1360, top: 120 };
const size = { height: 40, width: 300 };
const boxOf = (float: { left: number; top: number }): Box => ({ bottom: float.top + size.height, left: float.left, right: float.left + size.width, top: float.top });

// The width: 320 px, or the area's less its edges where the area is narrower.
assert.equal(lineWidthIn(area), LINE_WIDTH);
assert.equal(lineWidthIn({ bottom: 800, left: 0, right: 200, top: 0 }), 200 - 2 * LINE_GAP);
assert.equal(lineWidthIn({ bottom: 800, left: 0, right: 4, top: 0 }), 0);

// After a card with room after it: level with its top, never over it.
const card: Box = { bottom: 280, left: 500, right: 700, top: 230 };
const after = floatBeside(area, card, size, ["after", "below", "above", "before"]);
assert.deepEqual(after, { fits: true, left: 700 + LINE_GAP, side: "after", top: 230 });
assert.equal(overlaps(boxOf(after), card), false);

// A card near the grid's right edge: below it, ending at its right edge where its left would run past the grid.
const late: Box = { bottom: 280, left: 1200, right: 1340, top: 230 };
const below = floatBeside(area, late, size, ["after", "below", "above", "before"]);
assert.deepEqual(below, { fits: true, left: 1340 - 300, side: "below", top: 280 + LINE_GAP });
assert.equal(overlaps(boxOf(below), late), false);

// Near the bottom right corner: above it.
const corner: Box = { bottom: 790, left: 1200, right: 1340, top: 760 };
const above = floatBeside(area, corner, size, ["after", "below", "above", "before"]);
assert.equal(above.side, "above");
assert.equal(above.top, 760 - LINE_GAP - 40);
assert.equal(overlaps(boxOf(above), corner), false);

// A card as tall as the grid at its right edge (a Top-down column at the end): before it.
const column: Box = { bottom: 800, left: 1100, right: 1360, top: 120 };
const before = floatBeside(area, column, size, ["after", "before"], { bottom: 380, left: 0, right: 0, top: 420 });
assert.deepEqual(before, { fits: true, left: 1100 - LINE_GAP - 300, side: "before", top: 420 });
// Along the side it starts level with what it follows and flips to end there at the area's bottom.
const low = floatBeside(area, column, size, ["after", "before"], { bottom: 770, left: 0, right: 0, top: 790 });
assert.equal(low.top, 770 - 40);

// The drag line under the row, from right of the pointer; flipped to end left of it at the grid's right edge.
const row: Box = { bottom: 340, left: 200, right: 4000, top: 284 };
const pointer = (x: number): Box => ({ bottom: 0, left: x + 16, right: x - 16, top: 0 });
assert.deepEqual(floatBeside(area, row, size, ["below", "above"], pointer(600)), { fits: true, left: 616, side: "below", top: 344 });
assert.deepEqual(floatBeside(area, row, size, ["below", "above"], pointer(1300)), { fits: true, left: 1284 - 300, side: "below", top: 344 });

// No side has room: the side with the most, kept inside the area, and said so.
const huge: Box = { bottom: 790, left: 210, right: 1350, top: 130 };
const none = floatBeside(area, huge, size, ["after", "below", "above", "before"]);
assert.equal(none.fits, false);
assert.ok(none.left >= area.left + LINE_GAP && none.left + size.width <= area.right - LINE_GAP);
assert.ok(none.top >= area.top + LINE_GAP && none.top + size.height <= area.bottom - LINE_GAP);

assert.throws(() => floatBeside(area, card, size, []), /needs a side/);

// Matt 2026-11-19: "fix the roster message covering the neighbouring chip". A line covers no other card where a spot is free.
const SIDES = ["after", "below", "above", "before"] as const;
const coversNone = (float: { left: number; top: number }, cards: readonly Box[]): boolean => cards.every((one) => !overlaps(boxOf(float), one));
// Timeline: the next card in the same row is where "after" would go; the line goes below the card.
const timelineCard: Box = { bottom: 280, left: 500, right: 620, top: 240 };
const timelineCards: Box[] = [timelineCard, { bottom: 280, left: 630, right: 900, top: 240 }];
const timeline = floatBeside(area, timelineCard, size, SIDES, timelineCard, timelineCards);
assert.deepEqual([timeline.side, timeline.fits], ["below", true]);
assert.ok(coversNone(timeline, timelineCards));
// Roster: chips on the next day and on the next row's same day; the line goes above the chip.
const chip: Box = { bottom: 260, left: 500, right: 640, top: 230 };
const rosterCards: Box[] = [chip, { bottom: 260, left: 644, right: 784, top: 230 }, { bottom: 296, left: 500, right: 640, top: 266 }, { bottom: 332, left: 500, right: 640, top: 302 }];
const roster = floatBeside(area, chip, size, SIDES, chip, rosterCards);
assert.deepEqual([roster.side, roster.fits], ["above", true]);
assert.ok(coversNone(roster, rosterCards));
// Roster, a chip with a neighbour on every side but before it: before it.
const inner: Box = { bottom: 260, left: 800, right: 940, top: 230 };
const boxedIn: Box[] = [inner, { bottom: 260, left: 944, right: 1084, top: 230 }, { bottom: 296, left: 800, right: 940, top: 266 }, { bottom: 226, left: 800, right: 940, top: 196 }];
const roster2 = floatBeside(area, inner, size, SIDES, inner, boxedIn);
assert.deepEqual([roster2.side, roster2.fits], ["before", true]);
assert.ok(coversNone(roster2, boxedIn));
// Top-down: the next column's card lies after the card; the line goes before it.
const columnCard: Box = { bottom: 520, left: 800, right: 900, top: 400 };
const topDownCards: Box[] = [columnCard, { bottom: 520, left: 904, right: 1004, top: 380 }, { bottom: 800, left: 800, right: 900, top: 524 }, { bottom: 396, left: 800, right: 900, top: 120 }];
const topDown = floatBeside(area, columnCard, size, SIDES, columnCard, topDownCards);
assert.deepEqual([topDown.side, topDown.fits], ["before", true]);
assert.ok(coversNone(topDown, topDownCards));
// No spot is free: the one that covers the least card area, never the card it is about.
const crowded: Box[] = [chip, { bottom: 260, left: 644, right: 1360, top: 120 }, { bottom: 800, left: 200, right: 1360, top: 264 }, { bottom: 226, left: 200, right: 640, top: 120 }, { bottom: 260, left: 200, right: 496, top: 226 }];
const least = floatBeside(area, chip, size, SIDES, chip, crowded);
assert.equal(least.fits, false);
assert.equal(overlaps(boxOf(least), chip), false);
const coveredBy = (float: { left: number; top: number }): number => crowded.reduce((sum, one) => sum + sharedArea(boxOf(float), one), 0);
for (const side of SIDES) assert.ok(coveredBy(least) <= coveredBy(floatBeside(area, chip, size, [side], chip, crowded)) || overlaps(boxOf(floatBeside(area, chip, size, [side], chip, crowded)), chip), `${side} covers less`);

console.log("boardFloat tests passed");
