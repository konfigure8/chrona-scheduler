/**
 * The board's floating break (SchedulerBoard/boardBreaks.ts) held to packages/chrona-contracts/cases/adapter/break/
 * derived-moment.json, the cases the plug-in's AdapterBreaks.Derive is held to: the board and the server place a break
 * by the same rule. Then what a row draws: a fixed break at its times, a floating break at the plan's moment in review
 * and at its derived moment otherwise, no moment when the day has no room, a fixed break skipped for work the plan holds
 * at its actual times (Timefold's actual times page, section 5), and the pill's look by its width.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { breakLook, breakSeconds, deriveBreak, lessOf, momentOf, type RowBreak, rowBreaks, skippedBy, stopOfBreak, tripsAfterBreaks } from "../SchedulerBoard/boardBreaks";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");

interface Span {
  readonly start: string;
  readonly end: string;
}
interface Case {
  readonly name: string;
  readonly earliestStart: string;
  readonly latestEnd: string;
  readonly minutes: number;
  readonly free: readonly Span[];
  readonly stops: readonly (Span & { readonly travelSeconds?: number; readonly homeSeconds?: number })[];
  readonly expect: (Span & { readonly beforeTrip?: boolean }) | null;
}

const at = Date.parse;
const ms = (span: Span): { start: number; end: number } => ({ end: at(span.end), start: at(span.start) });

// ---------------------------------------------------------------- every shared case
const held = JSON.parse(readFileSync(join(CASES, "break", "derived-moment.json"), "utf8")) as { cases: Case[] };
assert.ok(held.cases.length >= 15, `the shared cases are read (${held.cases.length})`);
for (const one of held.cases) {
  const found = deriveBreak(
    at(one.earliestStart),
    at(one.latestEnd),
    one.minutes,
    one.free.map(ms),
    one.stops.map((stop) => ({ ...ms(stop), ...(stop.travelSeconds === undefined ? {} : { travelSeconds: stop.travelSeconds }), ...(stop.homeSeconds === undefined ? {} : { homeSeconds: stop.homeSeconds }) })),
  );
  assert.deepEqual(found, one.expect === null ? undefined : { beforeTrip: one.expect.beforeTrip === true, end: at(one.expect.end), start: at(one.expect.start) }, one.name);
}
// A length that is no whole number of minutes is refused, never rounded (AGENTS.md 0.1).
assert.throws(() => deriveBreak(0, 3_600_000, 0, [{ end: 3_600_000, start: 0 }], []));
assert.throws(() => deriveBreak(0, 3_600_000, 1.5, [{ end: 3_600_000, start: 0 }], []));

// ---------------------------------------------------------------- free time: the working hours less Not available time
assert.deepEqual(lessOf([{ end: 100, start: 0 }], [{ end: 60, start: 40 }]), [
  { end: 40, start: 0 },
  { end: 100, start: 60 },
]);
assert.deepEqual(lessOf([{ end: 50, start: 0 }, { end: 100, start: 50 }], []), [{ end: 100, start: 0 }], "spans that touch are one");

// ---------------------------------------------------------------- what a row draws
const H = 3_600_000;
const day = Date.parse("2026-11-19T00:00:00Z");
const window = { end: day + 14 * H, start: day + 12 * H };
const free = [{ end: day + 17 * H, start: day + 8 * H }];
const fixed = { end: day + 12.5 * H, start: day + 12 * H };
// A fixed break at its times; a floating one at its derived moment; a day with no work has it at its earliest start.
assert.deepEqual(rowBreaks({ breaks: [fixed], free, stops: [] }), [{ end: fixed.end, kind: "fixed", start: fixed.start }]);
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, stops: [] }), [{ kind: "floating", minutes: 30, moment: { end: day + 12.5 * H, start: day + 12 * H }, window }]);
// Work over the window's start: the break follows it.
const after = rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, stops: [{ end: day + 12.75 * H, start: day + 11 * H }] });
assert.deepEqual(after, [{ kind: "floating", minutes: 30, moment: { end: day + 13.25 * H, start: day + 12.75 * H }, window }]);
// Work that fills the window: no moment, the day has no room.
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, stops: [{ end: day + 13.9 * H, start: day + 11.9 * H }] }), [{ kind: "floating", minutes: 30, window }]);
// In review the plan's own moment, late or not; a day the planner changed is derived again.
const planned = [{ end: day + 13 * H, row: "r1", start: day + 12.5 * H }];
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, planned, stops: [] }), [{ kind: "floating", minutes: 30, moment: { end: day + 13 * H, start: day + 12.5 * H }, planned: true, window }]);
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, keeps: () => false, planned, stops: [] })[0], { kind: "floating", minutes: 30, moment: { end: day + 12.5 * H, start: day + 12 * H }, window });
const late = [{ end: day + 14.5 * H, late: true as const, row: "r1", start: day + 13.999 * H }];
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, planned: late, stops: [] })[0], { kind: "floating", late: true, minutes: 30, moment: { end: day + 14.5 * H, start: day + 13.999 * H }, planned: true, window });
// A late break that starts after its window (held work filled it) is that window's, until the row's next window.
const lateAfter = [{ end: day + 15 * H, late: true as const, row: "r1", start: day + 14.5 * H }];
assert.deepEqual(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, planned: lateAfter, stops: [] })[0], { kind: "floating", late: true, minutes: 30, moment: { end: day + 15 * H, start: day + 14.5 * H }, planned: true, window });
const nextDay = { end: window.end + 24 * H, minutes: 30, start: window.start + 24 * H };
assert.equal(rowBreaks({ breaks: [{ ...window, minutes: 30 }, nextDay], free, planned: [{ end: nextDay.start + 0.5 * H, late: true, row: "r1", start: nextDay.start }], stops: [] })[0]?.kind === "floating" && "planned" in (rowBreaks({ breaks: [{ ...window, minutes: 30 }, nextDay], free, planned: [{ end: nextDay.start + 0.5 * H, late: true, row: "r1", start: nextDay.start }], stops: [] })[0] ?? {}), false, "a break of the next window is not this one's");

// The efficiency bar's Breaks: each break with a moment, inside the dates drawn; a day with no room counts none.
assert.equal(breakSeconds([...rowBreaks({ breaks: [fixed, { ...window, minutes: 30 }], free, stops: [] })], { end: day + 24 * H, start: day }), 3600);
assert.equal(breakSeconds(rowBreaks({ breaks: [{ ...window, minutes: 30 }], free, stops: [{ end: day + 13.9 * H, start: day + 11.9 * H }] }), { end: day + 24 * H, start: day }), 0);

// A fixed break and the work a plan holds at its actual times (Timefold's actual times page, section 5): one that
// overlaps held work and ends after the work leaves (its record's end, for finished work and for work under way alike)
// is skipped for it; one that ends by then is taken; one clear of it is taken.
const finished = { end: day + 12.25 * H, id: "w-finished", start: day + 11.5 * H };
assert.equal(skippedBy(fixed, [finished]), "w-finished", "ends after the work's departure: skipped");
assert.equal(skippedBy(fixed, [{ ...finished, end: day + 12.5 * H }]), undefined, "ends at the departure: taken");
assert.equal(skippedBy(fixed, [{ ...finished, end: day + 13 * H }]), undefined, "ends before the departure: taken");
assert.equal(skippedBy(fixed, [{ end: day + 12 * H, id: "w-before", start: day + 11 * H }]), undefined, "work that leaves as it starts: no overlap, taken");
assert.equal(skippedBy(fixed, [{ end: day + 13 * H, id: "w-after", start: day + 12.5 * H }]), undefined, "work that starts as it ends: no overlap, taken");
// Work under way has no actual departure: its record's end (the plan's held end) stands for it.
const underWay = { end: day + 12.4 * H, id: "w-under-way", start: day + 12.1 * H };
assert.equal(skippedBy(fixed, [underWay]), "w-under-way", "work under way inside the break, gone before it ends: skipped");
assert.equal(skippedBy(fixed, [{ ...underWay, end: day + 12.75 * H }]), undefined, "work under way past the break's end: taken");
// Two held items it overlaps: the first by start is named.
assert.equal(skippedBy(fixed, [underWay, finished]), "w-finished");
// What the row draws: the skipped break has no moment (no pill, no stop, no Breaks time); a floating break is never skipped.
const skippedRow = rowBreaks({ breaks: [fixed, { ...window, minutes: 30 }], free, held: [finished], stops: [] });
assert.deepEqual(skippedRow[0], { end: fixed.end, kind: "fixed", skipped: "w-finished", start: fixed.start });
assert.equal(skippedRow[1]?.kind === "floating" && "skipped" in skippedRow[1], false);
assert.equal(momentOf(skippedRow[0] as RowBreak), undefined);
assert.equal(breakSeconds(skippedRow, { end: day + 24 * H, start: day }), 1800, "only the floating break counts");
assert.equal(stopOfBreak(skippedRow[0] as RowBreak, [{ end: day + 13 * H, id: "w-next", start: day + 12.75 * H }]), undefined, "a skipped break is taken at no stop");
assert.deepEqual(rowBreaks({ breaks: [fixed], free, held: [{ ...finished, end: day + 13 * H }], stops: [] }), [{ end: fixed.end, kind: "fixed", start: fixed.start }]);

// The pill's look by its width.
assert.deepEqual([30, 24, 23, 6, 5, 1, 0.9].map(breakLook), ["glyph", "glyph", "pill", "pill", "tick", "tick", "none"]);

// Travel drawn around a break taken before the trip: the trip starts when the break ends, the wait after it shrinks.
const taken = [{ end: day + 12.5 * H, kind: "fixed" as const, start: day + 12 * H }];
const trip = { from: day + 12 * H, kind: "trip", to: day + 12.25 * H, toStop: "w2" };
const wait = { from: day + 12.25 * H, kind: "wait", to: day + 13 * H, toStop: "w2" };
assert.deepEqual(tripsAfterBreaks([trip, wait], taken), [
  { ...trip, from: day + 12.5 * H, to: day + 12.75 * H },
  { ...wait, from: day + 12.75 * H },
]);
// A trip that would then arrive after its stop starts is drawn as it is; so is a trip that leaves at another time.
assert.deepEqual(tripsAfterBreaks([trip, { ...wait, to: day + 12.5 * H }], taken), [trip, { ...wait, to: day + 12.5 * H }]);
assert.deepEqual(tripsAfterBreaks([{ ...trip, from: day + 11 * H }], taken), [{ ...trip, from: day + 11 * H }]);
// The trip home after a break: driven when it ends.
assert.deepEqual(tripsAfterBreaks([{ from: day + 12 * H, kind: "trip", to: day + 12.25 * H }], taken), [{ from: day + 12.5 * H, kind: "trip", to: day + 12.75 * H }]);

console.log("boardBreaks tests passed");
