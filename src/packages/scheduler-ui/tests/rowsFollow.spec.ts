import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { computeVisibleEntryRange, type VirtualEntry } from "../src/rowVirtualization";
import { rowsOffset, scrollDeltaForRows, type RowsScroll } from "../src/rowsFollow";
import { SchedulerSurface, type SchedulerSurfaceProps } from "../src/SchedulerSurface";
import { defaultTimelineConfig } from "../src/types";

/*
 * A board whose rows its host scrolls (rowsFollow.ts): the board on a scheduler's form, where the form's section
 * scrolls and the board draws no scrollbar up and down. The rows' offset is where the host's scroller is; the rows
 * stay virtualised against it; a host that passes no rowsFollow gets the board as before.
 */

/**
 * A form's section 786 px tall whose top edge is 245 px down the window, with the board's room 45 px down its content
 * and the board's own box staying 45 px under the section's edge. The room's top moves up as the section scrolls.
 */
const scrolled = (sectionScroll: number, extra: number): RowsScroll => ({ extra, pinnedAt: 245 + 45, roomTop: 245 + 45 - sectionScroll });

// ---- the rows' offset is the section's scroll, from the first pixel to the rows' end
assert.equal(rowsOffset(scrolled(0, 1_540)), 0);
assert.equal(rowsOffset(scrolled(1, 1_540)), 1);
assert.equal(rowsOffset(scrolled(700, 1_540)), 700);
assert.equal(rowsOffset(scrolled(1_540, 1_540)), 1_540);
assert.equal(rowsOffset(scrolled(1_600, 1_540)), 1_540, "never past the rows' end");
assert.equal(rowsOffset(scrolled(300, 0)), 0, "no more rows than the view shows: nothing to scroll");
// A box that stays nearer the section's edge than it starts (a short window): the rows wait until it stays.
assert.equal(rowsOffset({ extra: 500, pinnedAt: 245, roomTop: 245 + 45 - 30 }), 0);
assert.equal(rowsOffset({ extra: 500, pinnedAt: 245, roomTop: 245 + 45 - 145 }), 100);
// A scaled display gives parts of a pixel: the offset is whole.
assert.equal(rowsOffset({ extra: 500, pinnedAt: 290, roomTop: 189.6 }), 100);

// ---- the view moved its rows itself: how far the host's scroller moves so both agree
assert.equal(scrollDeltaForRows(400, scrolled(0, 1_540)), 400);
assert.equal(scrollDeltaForRows(400, scrolled(700, 1_540)), -300);
assert.equal(scrollDeltaForRows(400, scrolled(400, 1_540)), 0);
assert.equal(scrollDeltaForRows(2_000, scrolled(0, 1_540)), 1_540, "no further than the rows' end");
assert.equal(scrollDeltaForRows(0, scrolled(700, 1_540)), -700, "rows asked to their start: back to where the box begins to stay");
// What is above the board keeps its place when the rows are asked to their start and are there already.
assert.equal(scrollDeltaForRows(0, { extra: 500, pinnedAt: 245, roomTop: 260 }), 0);
assert.equal(scrollDeltaForRows(120, { extra: 500, pinnedAt: 245, roomTop: 260 }), 135, "the box is brought to where it stays, then the rows");

// ---- the rows stay virtualised against the host's scroller
{
  const ROW = 44;
  const entries: readonly VirtualEntry[] = Array.from({ length: 400 }, (_, index) => ({ height: ROW, top: index * ROW }));
  // The view's box shows 600 px of rows; 400 rows run 17,000 px past it.
  const extra = 400 * ROW - 600;
  const drawnAt = (sectionScroll: number): { first: number; last: number; count: number } => {
    const range = computeVisibleEntryRange(entries, rowsOffset(scrolled(sectionScroll, extra)), 600);
    return { count: range.endIndex - range.startIndex, first: range.startIndex, last: range.endIndex - 1 };
  };
  const top = drawnAt(0);
  assert.equal(top.first, 0);
  assert.ok(top.count < 40, `at the form's top ${top.count} of 400 rows are drawn`);
  const middle = drawnAt(8_800);
  assert.ok(middle.first <= 200 && middle.last >= 200 + Math.floor(600 / ROW), "the rows the section's scroll shows are drawn");
  assert.ok(middle.count < 40, `scrolled to the middle ${middle.count} of 400 rows are drawn`);
  const end = drawnAt(extra + 500);
  assert.equal(end.last, 399, "at the section's end the last row is drawn");
  assert.ok(end.count < 40);
  // Every row is drawn at some offset of the section: none is out of reach.
  const seen = new Set<number>();
  for (let at = 0; at <= extra; at += 300) {
    const range = drawnAt(at);
    for (let index = range.first; index <= range.last; index += 1) seen.add(index);
  }
  assert.equal(seen.size, 400);
}

// ---- a host that passes no rowsFollow gets the board as before; one that does gets the same first render
{
  // The server render has no layout effects to run: their warning is not this test's subject.
  const warn = console.error;
  console.error = (...args: unknown[]): void => {
    if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
  };
  const day = new Date(2026, 10, 16);
  const props: SchedulerSurfaceProps = {
    config: defaultTimelineConfig,
    editable: false,
    events: [{ end: new Date(2026, 10, 16, 11), id: "e-1", resourceId: "r-ana", start: new Date(2026, 10, 16, 9), status: "assigned", title: "WO-1" }],
    hourFormat: "24",
    resources: [{ id: "r-ana", name: "Ana" }],
    view: "timeline",
    window: { end: new Date(2026, 10, 23), start: day },
  };
  const before = renderToStaticMarkup(React.createElement(SchedulerSurface, props));
  assert.ok(!before.includes("data-rows-follow"), "no host is followed unless it asks");
  const told: number[] = [];
  const followed = renderToStaticMarkup(React.createElement(SchedulerSurface, { ...props, rowsFollow: { onAsk: () => undefined, onExtra: (px) => told.push(px), subscribe: () => () => undefined } }));
  assert.equal(followed, before, "the board draws the same elements: the view's scroller is tied to the host's once it is in the page");
  console.error = warn;
}

console.log("rowsFollow tests passed");
