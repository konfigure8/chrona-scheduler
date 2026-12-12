import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ChronaRoster } from "../src/ChronaRoster";
import { chipCode } from "../src/compactChip";
import { englishDateNames } from "../src/dateNames";
import { buildRosterDays, layoutOpenRow, layoutRoster, rosterLayout, RosterLayoutMemo } from "../src/rosterLayout";
import { defaultSchedulerStrings } from "../src/stringResources";
import { SchedulerStringsProvider } from "../src/strings";
import type { SchedulerResource, SchedulerUiEvent } from "../src/types";

/*
 * The Roster grid draws again only when what it draws from is another (ChronaRoster's memo, RosterLayoutMemo): each
 * case Data Wrangler named must still draw at once, and a render that changed nothing draws from the layout before.
 */
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};
const at = (day: number, hour: number): Date => new Date(2026, 10, day, hour);
const shift = (id: string, resourceId: string, day: number, extra: Partial<SchedulerUiEvent> = {}): SchedulerUiEvent => ({
  end: at(day, 15),
  id,
  resourceId,
  start: at(day, 7),
  status: "assigned",
  title: "Early shift",
  ...extra,
});
const resources: readonly SchedulerResource[] = [
  { id: "ana", name: "Ana" },
  { id: "ben", name: "Ben" },
];
const week = { end: new Date(2026, 10, 9), start: new Date(2026, 10, 2) };
const events = [shift("s1", "ana", 3), shift("s2", "ben", 4)];
const open = [shift("o1", "open", 5, { status: "needsCover" })];
const input = { events, names: englishDateNames, openEvents: open, resources, showWeekends: true, window: week };

// The same answer as the layout functions give.
const memo = new RosterLayoutMemo();
const first = memo.of(input);
const days = buildRosterDays(week, true, englishDateNames);
assert.deepEqual(first.days, days, "the days");
assert.deepEqual(first.rows, layoutRoster(resources, events, days), "the people's rows");
assert.deepEqual(first.openCells, layoutOpenRow(open, days), "the open row");
assert.deepEqual(first, rosterLayout(input), "the whole layout");

// Nothing changed: the layout before, also for a new window object at the same instants.
assert.equal(memo.of({ ...input }), first, "the same inputs: the layout before");
assert.equal(memo.of({ ...input, window: { end: new Date(week.end), start: new Date(week.start) } }), first, "the same window: the layout before");

// A saved drag: the shift on Ben's Wednesday draws there.
const dragged = [shift("s1", "ben", 4), events[1] as SchedulerUiEvent];
const afterDrag = memo.of({ ...input, events: dragged });
assert.notEqual(afterDrag, first, "a saved drag lays the grid out again");
assert.deepEqual(afterDrag.rows[1]?.cells[2]?.map((one) => one.id), ["s1", "s2"], "the moved shift is on its new day and row");
assert.deepEqual(afterDrag.rows[0]?.cells[1], [], "and gone from where it was");

// A proposal under review appears, then changes: its shifts draw, its ghosts do not.
const proposed = [shift("s1", "ana", 3, { review: "ghost" }), shift("s1p", "ben", 6, { review: "proposed" }), events[1] as SchedulerUiEvent];
const review = memo.of({ ...input, events: proposed });
assert.deepEqual(review.shownEvents.map((one) => one.id), ["s1p", "s2"], "the review's ghost steps out");
assert.deepEqual(review.rows[1]?.cells[4]?.map((one) => one.id), ["s1p"], "the proposed shift draws");
const changed = memo.of({ ...input, events: [proposed[0] as SchedulerUiEvent, shift("s1p", "ben", 7, { review: "proposed" }), events[1] as SchedulerUiEvent] });
assert.deepEqual(changed.rows[1]?.cells[5]?.map((one) => one.id), ["s1p"], "a changed proposal draws its new day");

// Discarding the preview: the grid is today's roster again.
const discarded = memo.of(input);
assert.notEqual(discarded, changed, "discarding the preview lays the grid out again");
assert.deepEqual(discarded, first, "with today's shifts where they were");

// The Month view: a month's window, its days; weekends hidden, theirs gone.
assert.equal(memo.of({ ...input, window: { end: new Date(2026, 11, 1), start: new Date(2026, 10, 1) } }).days.length, 30, "November's thirty days");
assert.equal(memo.of({ ...input, showWeekends: false }).days.length, 5, "a week without its weekend");

// The grid itself: React's memo, comparing every prop by identity, so any new drawn prop draws it again.
const memoType = ChronaRoster as unknown as { readonly $$typeof: symbol; readonly compare: unknown };
assert.equal(memoType.$$typeof, Symbol.for("react.memo"), "ChronaRoster is memoised");
assert.equal(memoType.compare, null, "on React's comparison of each prop");
const draw = (props: Partial<React.ComponentProps<typeof ChronaRoster>>): string =>
  renderToStaticMarkup(
    React.createElement(
      SchedulerStringsProvider,
      { strings: defaultSchedulerStrings },
      React.createElement(ChronaRoster, { events, hourFormat: "24", resources, window: week, ...props }),
    ),
  );
// The pinned day (the map's day, a header day's click): its column header is marked.
const pinOn = (day: number): React.ComponentProps<typeof ChronaRoster>["panelDay"] => ({
  hint: "The map shows the marked day.",
  label: () => "Show the day on the map",
  marked: at(day, 0),
  onPick: () => undefined,
});
const unpinned = draw({});
const pinned = draw({ panelDay: pinOn(4) });
assert.notEqual(pinned, unpinned, "a pinned day draws");
assert.notEqual(draw({ panelDay: pinOn(5) }), pinned, "another pinned day draws");
assert.notEqual(draw({ events: dragged }), unpinned, "a saved drag draws");

// A chip's code, once per item: the same answer each time.
assert.equal(chipCode(events[0] as SchedulerUiEvent), "ES");
assert.equal(chipCode(events[0] as SchedulerUiEvent), "ES", "asked again, the same code");
assert.equal(chipCode({ code: " N ", title: "Night" }), "N");

console.log("roster memo tests passed");
