/**
 * What a panel beside the view asks of the board (src/viewActions.ts; extension.tsx, BoardViewActions): the item a
 * menu opens for is the same for a right-click on the item and for the panel, and an element is scrolled into sight
 * only when it is out of it.
 */
import * as assert from "node:assert/strict";

import type { SchedulerUiEvent } from "../src/types";
import { clearOfCover, menuSubject, sightScroll } from "../src/viewActions";

const item = (id: string, extra: Partial<SchedulerUiEvent> = {}): SchedulerUiEvent => ({
  end: new Date(2026, 10, 23, 10),
  id,
  resourceId: "anna",
  start: new Date(2026, 10, 23, 8),
  status: "assigned",
  title: id,
  ...extra,
});

// ---------------------------------------------------------------- the item a menu opens for
const bar = item("wo-1");
const open = item("wo-2", { resourceId: "open", status: "needsCover" });
const undated = item("wo-3", { resourceId: "open", status: "needsCover", undated: true });
const board = { events: [bar, open], undated: [undated], undatedOpens: true };
// An item of the board, and an item of its open work: the item itself, so the menu built for it is the board's own.
assert.equal(menuSubject("wo-1", board), bar);
assert.equal(menuSubject("wo-2", board), open);
// An item with no date yet: only for a host whose items open their record (its menu is Open record alone).
assert.equal(menuSubject("wo-3", board), undated);
assert.equal(menuSubject("wo-3", { ...board, undatedOpens: false }), undefined);
assert.equal(menuSubject("wo-3", { events: [bar, open], undatedOpens: true }), undefined);
// No such item, and no id: no menu.
assert.equal(menuSubject("wo-9", board), undefined);
assert.equal(menuSubject(undefined, board), undefined);
assert.equal(menuSubject("", board), undefined);
// A dated item wins over one with no date under the same id: what the board draws is what the menu is for.
assert.equal(menuSubject("wo-1", { events: [bar], undated: [item("wo-1", { undated: true })], undatedOpens: true }), bar);

// ---------------------------------------------------------------- an element scrolled into sight
const AREA = { height: 300, left: 100, top: 50, width: 600 };
// Whole inside the area and not covered: nothing moves.
assert.deepEqual(sightScroll({ height: 40, left: 300, top: 100, width: 120 }, AREA, false), { x: 0, y: 0 });
// Past the area's end: its middle goes to the area's middle, across and down.
assert.deepEqual(sightScroll({ height: 40, left: 900, top: 100, width: 120 }, AREA, false), { x: 560, y: -80 });
assert.deepEqual(sightScroll({ height: 40, left: 300, top: 500, width: 120 }, AREA, false), { x: -40, y: 320 });
// Before its start: back.
assert.deepEqual(sightScroll({ height: 40, left: -200, top: 100, width: 120 }, AREA, false), { x: -540, y: -80 });
// Inside the area but under a header or a name column that stays put: it moves to the middle.
assert.deepEqual(sightScroll({ height: 40, left: 110, top: 100, width: 120 }, AREA, true), { x: -230, y: -80 });
// Longer than the area (a day of a zoomed-in timeline): in sight while it fills half of it; else its leading part
// comes to the area's leading edge.
assert.deepEqual(sightScroll({ height: 40, left: -400, top: 100, width: 2400 }, AREA, false), { x: 0, y: 0 });
assert.deepEqual(sightScroll({ height: 40, left: 500, top: 100, width: 2400 }, AREA, false), { x: 400, y: -80 });
assert.deepEqual(sightScroll({ height: 40, left: -2300, top: 100, width: 2400 }, AREA, false), { x: -2400, y: -80 });

// What stays put still lies over the item's leading corner after the move: back by the lesser way clear of it.
const ITEM = { height: 40, left: 100, top: 200, width: 400 };
// A name column 168 px wide at the area's start: back across by its width.
assert.deepEqual(clearOfCover(ITEM, { height: 300, left: 100, top: 50, width: 168 }, { across: true, down: true }), { x: -168, y: 0 });
// A header 60 px tall over it, on a scroller that only moves down.
assert.deepEqual(clearOfCover({ ...ITEM, top: 50 }, { height: 60, left: 100, top: 50, width: 600 }, { across: false, down: true }), { x: 0, y: -60 });
// Nothing over it: nothing more.
assert.deepEqual(clearOfCover(ITEM, { height: 60, left: 0, top: 0, width: 80 }, { across: true, down: true }), { x: 0, y: 0 });

console.log("viewActions.spec: ok");
