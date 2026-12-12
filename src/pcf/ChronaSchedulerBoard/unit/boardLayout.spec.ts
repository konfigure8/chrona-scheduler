/**
 * The planner's view (SchedulerBoard/boardLayout.ts): what the board keeps for the next visit, in the board package's
 * preference store for the user and the scheduler, and where the timeline opens.
 */
import assert from "node:assert/strict";

import { createPreferenceStore } from "@chrona/scheduler-ui";

import { type ViewStore, READABLE_PX_PER_HOUR, layoutFrom, noRoadFrom, openingMoment, viewFrom } from "../SchedulerBoard/boardLayout";

// ---------------------------------------------------------------- the store: one key for a user and a scheduler
const held = new Map<string, string>();
const storage = { getItem: (key: string): string | null => held.get(key) ?? null, setItem: (key: string, value: string): void => void held.set(key, value) };
const KEY = "chrona-sched:v1:user-1:scheduler-1";
const store: ViewStore = createPreferenceStore(KEY, storage);
assert.equal(store.load(), undefined, "nothing kept yet");
assert.deepEqual(viewFrom(store.load()), {}, "a user with nothing kept opens with the board's own sizes");
// Each value is saved on its own and the others stay.
store.save({ layout: "roster" });
store.save({ resourceColumnWidth: 220 });
store.save({ unscheduledPanelWidth: 260 });
store.save({ slotMinutes: 30 });
store.save({ zoomByInterval: { week: 96 } });
assert.deepEqual([...held.keys()], [KEY], "one entry, under the user's and the scheduler's key");
// Another visit: a new store on the same key reads what was kept.
const again: ViewStore = createPreferenceStore(KEY, storage);
assert.equal(layoutFrom(again.load()?.layout), "roster");
assert.deepEqual(viewFrom(again.load()), { panelWidth: 260, resourceColumnWidth: 220, slotMinutes: 30, zoomByInterval: { week: 96 } });
// Another scheduler, or another user, has its own.
assert.equal(createPreferenceStore("chrona-sched:v1:user-1:scheduler-2", storage).load(), undefined);
assert.equal(createPreferenceStore("chrona-sched:v1:user-2:scheduler-1", storage).load(), undefined);
// A kept value that is no size is left out; the others are taken.
assert.deepEqual(viewFrom({ resourceColumnWidth: -4, slotMinutes: Number.NaN, unscheduledPanelWidth: 240, zoomByInterval: { day: 0, week: 96 } }), { panelWidth: 240, zoomByInterval: { week: 96 } });
assert.equal(layoutFrom("agenda"), undefined, "a kept value that is no layout of this board");
// The map panel: closed until the planner has opened it; open and its width are kept with the rest, each on its own.
assert.equal(viewFrom(again.load()).mapOpen, undefined, "nothing kept: the board opens with the map closed");
store.save({ viewPanelOpen: true });
store.save({ viewPanelWidth: 520 });
const withMap = viewFrom(createPreferenceStore(KEY, storage).load());
assert.deepEqual([withMap.mapOpen, withMap.mapWidth, withMap.panelWidth, withMap.resourceColumnWidth], [true, 520, 260, 220]);
store.save({ viewPanelOpen: false });
assert.equal(viewFrom(createPreferenceStore(KEY, storage).load()).mapOpen, false);
assert.deepEqual(viewFrom({ viewPanelWidth: -1 }), {}, "a kept width that is no size is left out");

// ---------------------------------------------------------------- where the timeline opens
assert.ok(READABLE_PX_PER_HOUR >= 60 && READABLE_PX_PER_HOUR <= 120);
const wall = (day: number, hour = 0, minute = 0): Date => new Date(2026, 10, day, hour, minute);
const text = (date: Date): string => `${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
const week = { end: wall(23), start: wall(16) };
const events = [
  { end: wall(16, 7), start: wall(16, 6) },
  { end: wall(18, 11), start: wall(18, 9, 30) },
  { end: wall(18, 15), start: wall(18, 13) },
];
// Today is in the dates shown: an hour before today's first work.
assert.equal(text(openingMoment(week, wall(18, 14, 20), events, 420)), "18 08:00");
// Today has no work: the scheduler's working start, of today.
assert.equal(text(openingMoment(week, wall(19, 14), events, 420)), "19 07:00");
assert.equal(text(openingMoment(week, wall(19, 14), events, 555)), "19 09:15");
// Today is not in the dates shown: the first day, an hour before its first work.
assert.equal(text(openingMoment(week, wall(30, 9), events, 420)), "16 05:00");
assert.equal(text(openingMoment({ end: wall(30), start: wall(23) }, wall(18, 9), events, 480)), "23 08:00");
// Work that began the day before starts the day at midnight; a first hour of 0 stays 0.
assert.equal(text(openingMoment(week, wall(18, 9), [{ end: wall(18, 2), start: wall(17, 22) }], 480)), "18 00:00");
assert.equal(text(openingMoment(week, wall(18, 9), [{ end: wall(18, 1), start: wall(18, 0, 15) }], 480)), "18 00:00");

console.log("board layout tests passed");

// The work no road reaches is kept with its run, so its card keeps the reason when the form is opened again.
assert.equal(noRoadFrom(undefined), undefined);
assert.equal(noRoadFrom({ noRoad: { held: [], work: [] } }), undefined, "empty lists are none");
assert.equal(noRoadFrom({ noRoad: { held: [], work: ["a", 3] as unknown as string[] } }), undefined, "another shape is none");
assert.equal(noRoadFrom({ noRoad: { work: ["a"] } as unknown as { work: string[]; held: string[] } }), undefined, "a note with no list of held work is another shape");
{
  const kept = noRoadFrom({ noRoad: { held: ["h"], runId: "run-1", work: ["a", "b"] } });
  assert.deepEqual([kept?.runId, [...(kept?.work ?? [])], [...(kept?.held ?? [])]], ["run-1", ["a", "b"], ["h"]]);
  // Held work alone is kept.
  assert.deepEqual([...(noRoadFrom({ noRoad: { held: ["h"], work: [] } })?.held ?? [])], ["h"]);
}
// Kept through the board package's store, which reads back only what it knows: the note comes back as it was saved.
store.save({ noRoad: { held: ["h1"], runId: "run-2", work: ["w1", "w2"] } });
assert.deepEqual([noRoadFrom(store.load())?.runId, [...(noRoadFrom(store.load())?.work ?? [])], [...(noRoadFrom(store.load())?.held ?? [])]], ["run-2", ["w1", "w2"], ["h1"]]);
store.save({ noRoad: { held: [], work: [] } });
assert.equal(noRoadFrom(store.load()), undefined);
