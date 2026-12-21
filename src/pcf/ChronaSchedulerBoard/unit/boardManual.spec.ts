/**
 * A manual change from the board (SchedulerBoard/boardManual.ts): what a drag may change in each planning mode, the
 * check of a drop (what stops it before a rule is read, what a rule reads that can't be read, each rule by its
 * setting), the request and its answer against the saved cases of packages/chrona-contracts/cases/adapter
 * (apply-request, apply-result), and every refusal of manual-fault in the planner's words: a new saved fault fails
 * here until it is worded.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { toDisplayZone } from "@chrona/scheduler-ui";

import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import {
  type DropInput,
  type DropVerdict,
  type MomentSide,
  type ManualAction,
  type ManualRefusalKind,
  ACCEPTABLE,
  askedReasons,
  acceptedOf,
  anywayStill,
  cardWarnings,
  changeOf,
  checkHeld,
  heldLegendOf,
  overridable,
  pinsAtWarn,
  rowShadeOf,
  unaccepted,
  changes,
  dayMarksOf,
  dayOfMoment,
  isOutsideTime,
  othersWith,
  overlapInGeneral,
  checkDrop,
  checkRow,
  drawnWork,
  joinReasons,
  joinedReasons,
  sayCheck,
  manualRequest,
  movesItem,
  movesOf,
  noAnswer,
  othersOf,
  savedVerdict,
  sayLength,
  saySaved,
  sayWarnPin,
  sayWarnedMany,
  savedTone,
  readManualReceipt,
  rereadAfter,
  saveManual,
  sayManualRefusal,
  sayTimes,
  nonWorkingOf,
  notAvailableOf,
  sayUnknownTitle,
  sayVerdict,
  sayWarnings,
  shownAfter,
  shownChange,
  shownSettled,
  warnedAfter,
  warnedWithout,
} from "../SchedulerBoard/boardManual";
import type { PlacementResource, PlacementRules } from "../SchedulerBoard/boardPlacement";
import type { ReadResource, ReadWork } from "../SchedulerBoard/boardRead";
import type { RunRefusal } from "../SchedulerBoard/boardRun";
import { runNames } from "../SchedulerBoard/boardRunState";
import { englishBoardWords, namedWords, tableInSentence } from "../SchedulerBoard/boardStrings";

// The board's words as a board with no table names of its own says them: the control's words for a resource and a work item (namedWords).
const words = namedWords(englishBoardWords, {}, (name) => name.toLowerCase());

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(...parts: string[]): T => JSON.parse(readFileSync(join(CASES, ...parts), "utf8")) as T;
interface Fault { code: string; message: string; parameters?: { name: string; value: string }[] }
const fault = (file: string): RunRefusal => {
  const from = saved<Fault>("manual-fault", file);
  return { adapter: true, code: from.code, message: from.message, parameters: Object.fromEntries((from.parameters ?? []).map((one) => [one.name, one.value])), status: 400 };
};

const inText = (name: string): string => tableInSentence(name, 1033, "en-US");
const names = runNames({ resources: "Technicians", work: "Work Orders", workItem: "Work Order" }, words, inText);
const W1 = "b0000000-0000-4000-8000-000000000001";
const ANA = "a0000000-0000-4000-8000-000000000001";
const BEN = "a0000000-0000-4000-8000-000000000002";
const nameOf = (record: string): string | undefined => (record === W1 ? "WO-1001" : undefined);
const say = (from: RunRefusal, sent: readonly string[] = [W1]) => sayManualRefusal(from, sent, words, names, nameOf);

// ---------------------------------------------------------------- what a drag may change, by mode
assert.deepEqual([movesOf("fixedDate"), movesOf("dateRange"), movesOf("none")], ["row", "rowAndStart", "row"]);

// ---------------------------------------------------------------- the check of a drop
const ALL_OFF: PlacementRules = { availability: "off", skillMismatch: "off", workingHours: "off" };
const details = (more: Partial<PlacementResource> = {}): PlacementResource => ({
  id: ANA,
  skills: [{ skill: "B" }],
  timeZone: "Europe/Berlin",
  workingHours: [{ end: "2026-11-19T16:00:00Z", start: "2026-11-19T07:00:00Z" }],
  ...more,
});
const ana = (more: Partial<PlacementResource> = {}, status: ReadResource["status"] = "ready"): ReadResource => ({ causes: [], details: details(more), id: ANA, name: "Ana", status });
const item = (more: Partial<ReadWork> = {}): ReadWork => ({ causes: [], end: "2026-11-19T10:00:00Z", id: W1, label: "WO-1001", start: "2026-11-19T09:00:00Z", status: "ready", version: "101", ...more });
const drop = (more: Partial<DropInput> = {}): DropInput => ({ item: item(), mode: "fixedDate", others: [], rules: ALL_OFF, start: undefined, end: undefined, target: ana(), worksInUsed: false, ...more });
const said = (input: DropInput): readonly [string, readonly string[]] => {
  const verdict = checkDrop(input);
  return [verdict.kind, sayVerdict(verdict, words)];
};
const at = (start: string, end: string): Pick<DropInput, "start" | "end"> => ({ end: new Date(end), start: new Date(start) });

// A drop that breaks nothing is offered, and says nothing.
assert.deepEqual(said(drop()), ["allow", []]);
// A save in flight, a pin, facts the read did not answer: not offered, each with its reason, whatever the rules.
assert.deepEqual(said(drop({ saving: true })), ["block", ["Saving…"]]);
assert.deepEqual(said(drop({ item: item({ pinned: true }) })), ["block", ["Pinned. Unpin it to move it."]]);
assert.deepEqual(said(drop({ rules: undefined })), ["block", [words.sbEditOffRules]]);
assert.deepEqual(said(drop({ worksInUsed: undefined })), ["block", [words.sbEditOffRules]]);
assert.equal(checkDrop(drop({ target: undefined })).stop, "noRow");
// A resource whose details the read left out (its own time zone can't be read): no placement on it is offered.
assert.deepEqual(said(drop({ target: { causes: [], id: ANA, status: "notReady" } })), ["block", [words.sbDropUnreadResource]]);

// Fixed date and Manual move the row only: another time is not offered, and a work item with no time has no place.
for (const mode of ["fixedDate", "none"] as const) {
  assert.deepEqual(said(drop({ mode, ...at("2026-11-19T11:00:00Z", "2026-11-19T12:00:00Z") })), ["block", ["Keeps its time. Drop it on another resource."]], mode);
  assert.deepEqual(said(drop({ mode, ...at("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z") })), ["allow", []], mode);
  assert.deepEqual(said(drop({ item: item({ end: undefined, start: undefined }), mode })), ["block", ["No start and end. Open it to set them."]], mode);
}
// Date range moves the row and the start inside the time window, and keeps the length.
const ranged = item({ durationMinutes: 60, windowEnd: "2026-11-19T16:00:00Z", windowStart: "2026-11-19T07:00:00Z" });
assert.deepEqual(said(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:00:00Z") })), ["allow", []]);
assert.deepEqual(said(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T15:30:00Z", "2026-11-19T16:30:00Z") })), ["block", ["Outside its time window"]]);
assert.deepEqual(said(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T06:30:00Z", "2026-11-19T07:30:00Z") })), ["block", ["Outside its time window"]]);
assert.deepEqual(said(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:30:00Z") })), ["block", ["Keeps its length. Open it to change how long it is."]]);
// A plan's Apply saved the visit with 5 minutes of overhead on arrival inside its time: the record holds 65 minutes and its
// own length is 60. A reassign at the same time, a move that keeps the 65 and one at its own 60 are all taken; no other length is.
const withOverhead = item({ durationMinutes: 60, end: "2026-11-19T10:05:00Z", start: "2026-11-19T09:00:00Z", windowEnd: "2026-11-19T16:00:00Z", windowStart: "2026-11-19T07:00:00Z" });
assert.deepEqual(said(drop({ item: withOverhead, mode: "dateRange" })), ["allow", []], "a reassign at the time the record holds");
assert.deepEqual(said(drop({ item: withOverhead, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:05:00Z") })), ["allow", []], "a move that keeps the time held");
assert.deepEqual(said(drop({ item: withOverhead, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:00:00Z") })), ["allow", []], "a move at its own length");
assert.deepEqual(said(drop({ item: withOverhead, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:10:00Z") })), ["block", ["Keeps its length. Open it to change how long it is."]]);
// A work item with no time yet is placed at the drop's time, at its own length.
const untimed = item({ durationMinutes: 90, end: undefined, start: undefined, windowEnd: "2026-11-19T16:00:00Z", windowStart: "2026-11-19T07:00:00Z" });
assert.deepEqual(said(drop({ item: untimed, mode: "dateRange", ...at("2026-11-19T12:00:00Z", "2026-11-19T13:30:00Z") })), ["allow", []]);
assert.equal(checkDrop(drop({ item: untimed, mode: "dateRange" })).stop, "noTime");

// Overlap is never allowed, whatever the rules: one shared rule with no setting (Matt 2026-11-19).
const busy: Partial<DropInput> = { others: [{ end: "2026-11-19T09:30:00Z", start: "2026-11-19T08:30:00Z" }] };
for (const rules of [ALL_OFF, { availability: "block", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "warn" } as const]) {
  assert.deepEqual(said(drop({ ...busy, rules })), ["block", ["Overlaps other work"]], JSON.stringify(rules));
}
// Each of the three rules follows its setting: Off says nothing, Warn is offered with its reason, Don't allow is not offered.
// Outside working hours at Warn is overtime past the shift's end.
const cases: readonly [keyof PlacementRules, Partial<DropInput>, string, boolean][] = [
  ["skillMismatch", { item: item({ details: { requiredSkills: [{ skill: "C1" }] } }) }, "Missing skill: C1", true],
  ["workingHours", { item: item({ end: "2026-11-19T17:00:00Z", start: "2026-11-19T16:00:00Z" }) }, "Outside working hours", true],
  ["availability", { target: ana({ notAvailable: [{ end: "2026-11-19T12:00:00Z", start: "2026-11-19T09:30:00Z" }] }) }, "Not available then", true],
];
{
  // Not available at Warn (Matt 2026-12-10: "Not available should have a warn"; "Pin it (Recommended)"). Its four
  // differences from Don't allow, as the board draws them: the drop is let through with the plain warning, so no
  // Assign anyway dialog (not overridable, nothing to accept) and no "Against your rules" shade or drag line; the save
  // pins it. No other rule at Warn pins, and neither does Don't allow by this rule (Assign anyway pins there).
  const away = ana({ notAvailable: [{ end: "2026-11-19T12:00:00Z", start: "2026-11-19T09:30:00Z" }] });
  const atWarn = checkDrop(drop({ rules: { ...ALL_OFF, availability: "warn" }, target: away }));
  assert.deepEqual([atWarn.kind, overridable(atWarn), rowShadeOf(atWarn), acceptedOf(atWarn, false), pinsAtWarn(atWarn)], ["warn", false, undefined, [], true]);
  const atBlock = checkDrop(drop({ rules: { ...ALL_OFF, availability: "block" }, target: away }));
  assert.deepEqual([atBlock.kind, overridable(atBlock), rowShadeOf(atBlock), acceptedOf(atBlock, false), pinsAtWarn(atBlock)], ["block", true, "againstRules", ["not_available"], false]);
  const skillOnly = checkDrop(drop({ item: item({ details: { requiredSkills: [{ skill: "C1" }] } }), rules: { ...ALL_OFF, skillMismatch: "warn" } }));
  assert.deepEqual([skillOnly.kind, pinsAtWarn(skillOnly)], ["warn", false]);
  // Overtime at Warn alone does not pin either: a run can itself plan overtime.
  const overtimeOnly = checkDrop(drop({ item: item({ end: "2026-11-19T17:00:00Z", start: "2026-11-19T16:00:00Z" }), rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" } }));
  assert.deepEqual([overtimeOnly.kind, pinsAtWarn(overtimeOnly)], ["warn", false]);
  assert.equal(pinsAtWarn(checkDrop(drop({ rules: { ...ALL_OFF, availability: "warn" } }))), false, "nothing found, nothing pinned");
  // The mixed drop: other work in that time blocks, so it is Assign anyway's. The dialog lists the Not available
  // reason with the overlap, the planner accepts the overlap only (a warning needs no acceptance), and the pin is
  // Assign anyway's own, once.
  const mixedDrop = drop({ others: [{ end: "2026-11-19T09:45:00Z", start: "2026-11-19T08:30:00Z" }], rules: { ...ALL_OFF, availability: "warn" }, target: away });
  const mixed = checkDrop(mixedDrop);
  assert.deepEqual(said(mixedDrop), ["block", ["Overlaps other work", "Not available then"]]);
  assert.deepEqual([overridable(mixed), rowShadeOf(mixed), acceptedOf(mixed, false), pinsAtWarn(mixed)], [true, "againstRules", ["overlap"], false]);
  // With a skill at Don't allow instead of the overlap, the same.
  const unskilled = drop({ item: item({ details: { requiredSkills: [{ skill: "C1" }] } }), rules: { ...ALL_OFF, availability: "warn", skillMismatch: "block" }, target: away });
  assert.deepEqual([said(unskilled), acceptedOf(checkDrop(unskilled), false)], [["block", ["Missing skill: C1", "Not available then"]], ["skill_mismatch"]]);
  // Work held on Not available time at Warn carries the plain warning's mark, not "Against your rules".
  const held = checkHeld({ mode: "fixedDate", resources: new Map([[ANA, away]]), rules: { ...ALL_OFF, availability: "warn" }, work: [item({ detailed: true, pinned: true, resource: ANA })], worksInUsed: false });
  assert.deepEqual([held.get(W1)?.kind, held.get(W1)?.findings], ["warn", [{ check: "not_available", outcome: "warn" }]]);
}
for (const [rule, more, reason, warns] of cases) {
  assert.deepEqual(said(drop(more)), ["allow", []], `${rule} off`);
  if (warns) {
    assert.deepEqual(said(drop({ ...more, rules: { ...ALL_OFF, [rule]: "warn", ...(rule === "workingHours" ? { overtimeMinutes: 240 } : {}) } })), ["warn", [reason]], `${rule} warn`);
  }
  assert.deepEqual(said(drop({ ...more, rules: { ...ALL_OFF, [rule]: "block" } })), ["block", [reason]], `${rule} block`);
}
// Outside working hours at Warn: before the shift, and past the scheduler's Overtime up to, are blocked, and a planner can take the block with Assign anyway
// (Scheduler settings says so: polHoursInfo, overtimeInfo).
for (const time of [{ end: "2026-11-19T06:00:00Z", start: "2026-11-19T05:00:00Z" }, { end: "2026-11-19T23:30:00Z", start: "2026-11-19T15:00:00Z" }]) {
  const outside = checkDrop(drop({ item: item(time), rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" } }));
  assert.deepEqual([outside.kind, overridable(outside), acceptedOf(outside, false)], ["block", true, ["outside_working_hours"]]);
}
assert.deepEqual(said(drop({ item: item({ end: "2026-11-19T06:00:00Z", start: "2026-11-19T05:00:00Z" }), rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" } })), ["block", ["Outside working hours"]]);
// A drop that leaves no room for the break follows Outside working hours (Matt 2026-11-23): Warn warns, Don't allow
// refuses, Off checks nothing. Over the fixed break; and work that fills the floating break's window.
for (const breaks of [[{ end: "2026-11-19T09:30:00Z", start: "2026-11-19T09:00:00Z" }], [{ end: "2026-11-19T10:10:00Z", minutes: 30, start: "2026-11-19T09:00:00Z" }]]) {
  const target = ana({ breaks });
  assert.deepEqual(said(drop({ rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" }, target })), ["warn", ["Leaves no room for the break"]], JSON.stringify(breaks));
  assert.deepEqual(said(drop({ rules: { ...ALL_OFF, workingHours: "block" }, target })), ["block", ["Leaves no room for the break"]], JSON.stringify(breaks));
  assert.deepEqual(said(drop({ target })), ["allow", []], JSON.stringify(breaks));
  // The drop at Warn is pinned by its save, for both kinds of break (Matt 2026-12-11, asked "Should a Warn drop over a
  // fixed break also pin the work, as a Not available drop does?": "Pin it too"; the floating kind is agent design, the
  // finding being one). No dialog: not overridable, nothing to accept, no "Against your rules" shade. At Don't allow it
  // is Assign anyway's, which pins by its own rule; at Off nothing is found and nothing pinned.
  const breakWarn: PlacementRules = { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" };
  const overWarn = checkDrop(drop({ rules: breakWarn, target }));
  assert.deepEqual([overWarn.kind, overridable(overWarn), rowShadeOf(overWarn), acceptedOf(overWarn, false), pinsAtWarn(overWarn)], ["warn", false, undefined, [], true], JSON.stringify(breaks));
  const overBlock = checkDrop(drop({ rules: { ...ALL_OFF, workingHours: "block" }, target }));
  assert.deepEqual([overridable(overBlock), acceptedOf(overBlock, false), pinsAtWarn(overBlock)], [true, ["no_room_for_break"], false], JSON.stringify(breaks));
  assert.equal(pinsAtWarn(checkDrop(drop({ target }))), false);
  // The mixed drop: other work in that time blocks. Assign anyway lists the break's reason with the overlap, accepts
  // the overlap only, and its own pin is the one pin.
  const mixedBreak = drop({ others: [{ end: "2026-11-19T09:20:00Z", start: "2026-11-19T08:30:00Z" }], rules: breakWarn, target });
  if (breaks.every((one) => !("minutes" in one))) {
    assert.deepEqual(said(mixedBreak), ["block", ["Overlaps other work", "Leaves no room for the break"]]);
    assert.deepEqual([overridable(checkDrop(mixedBreak)), acceptedOf(checkDrop(mixedBreak), false), pinsAtWarn(checkDrop(mixedBreak))], [true, ["overlap"], false]);
  }
  // Work held where it leaves the break no room carries the plain warning's mark after a reload.
  const heldOver = checkHeld({ mode: "fixedDate", resources: new Map([[ANA, target]]), rules: breakWarn, work: [item({ detailed: true, pinned: true, resource: ANA })], worksInUsed: false });
  assert.deepEqual([heldOver.get(W1)?.kind, heldOver.get(W1)?.findings], ["warn", [{ check: "no_room_for_break", outcome: "warn" }]], JSON.stringify(breaks));
}
assert.deepEqual(said(drop({ item: item({ end: "2026-11-19T23:30:00Z", start: "2026-11-19T15:00:00Z" }), rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" } })), ["block", ["Outside working hours"]]);
// With the board's words for the details (ui-gate 2026-11-19, findings 2 and 6): an overtime drop says how much, a
// refusal at Warn says why (past Overtime up to, or before the hours), and an overlap names the work and its times.
const lengths = { hoverHours: "{hours} h", hoverHoursMinutes: "{hours} h {minutes} min", sbMinutes: words.sbMinutes };
// A length is never broken across lines: its own spaces are no-break spaces.
const nb = (text: string): string => text.replace(/\d+ h \d+ min|\d+ h|\d+ min/g, (amount) => amount.replace(/ /g, "\u00a0"));
assert.deepEqual([sayLength(30, lengths), sayLength(60, lengths), sayLength(90, lengths), sayLength(240, lengths), sayLength(59.6, lengths)], ["30 min", "1 h", "1 h 30 min", "4 h", "1 h"].map(nb));
// A moment as the board writes one: here the instant's day and time in UTC.
// At midnight a time window's side is said by a day alone (dayOfMoment).
const isoDay = (day: Date): string => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
const sayMoment = (instant: string, side?: MomentSide): string => {
  const day = dayOfMoment(toDisplayZone(new Date(instant), "UTC"), side);
  return day ? isoDay(day) : `${instant.slice(0, 10)} ${instant.slice(11, 16)}`;
};
const sayDetails = { length: (minutes: number) => sayLength(minutes, lengths), moment: sayMoment, times: (span: { start: string; end: string }) => sayTimes(span, "Europe/London", "24"), work: (id: string) => (id === "w2" ? "WO-1012" : undefined) };
const told = (input: DropInput): readonly [string, readonly string[]] => {
  const verdict = checkDrop(input);
  return [verdict.kind, sayVerdict(verdict, words, [], sayDetails)];
};
const warnHours: PlacementRules = { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" };
// Working hours 07:00 to 16:00 UTC, Overtime up to 4 h: to 20:00.
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T17:00:00Z", start: "2026-11-19T16:00:00Z" }), rules: warnHours })), ["warn", [nb("1 h overtime")]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T16:30:00Z", start: "2026-11-19T15:30:00Z" }), rules: warnHours })), ["warn", [nb("30 min overtime")]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T17:30:00Z", start: "2026-11-19T15:00:00Z" }), rules: warnHours })), ["warn", [nb("1 h 30 min overtime")]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T20:30:00Z", start: "2026-11-19T15:00:00Z" }), rules: warnHours })), ["block", [nb("Runs past 4 h overtime")]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T22:00:00Z", start: "2026-11-19T21:00:00Z" }), rules: warnHours })), ["block", [nb("Runs past 4 h overtime")]], "after the limit, nearer the day than the next");
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T08:00:00Z", start: "2026-11-19T06:00:00Z" }), rules: warnHours })), ["block", ["Starts before working hours"]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T06:00:00Z", start: "2026-11-19T05:00:00Z" }), rules: warnHours })), ["block", ["Starts before working hours"]]);
// The next morning, nearer its hours than the day before's limit: before the hours.
const twoDays = ana({ workingHours: [{ end: "2026-11-19T16:00:00Z", start: "2026-11-19T07:00:00Z" }, { end: "2026-11-20T16:00:00Z", start: "2026-11-20T07:00:00Z" }] });
assert.deepEqual(told(drop({ item: item({ end: "2026-11-20T06:00:00Z", start: "2026-11-20T05:00:00Z" }), rules: warnHours, target: twoDays })), ["block", ["Starts before working hours"]]);
// A break takes no overtime: the rule's own reason. So does Don't allow, and a drop with no hours read on any side.
const split = ana({ workingHours: [{ end: "2026-11-19T11:00:00Z", start: "2026-11-19T07:00:00Z" }, { end: "2026-11-19T16:00:00Z", start: "2026-11-19T12:00:00Z" }] });
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T11:30:00Z", start: "2026-11-19T10:30:00Z" }), rules: warnHours, target: split })), ["block", ["Outside working hours"]]);
assert.deepEqual(told(drop({ item: item({ end: "2026-11-19T17:00:00Z", start: "2026-11-19T16:00:00Z" }), rules: { ...ALL_OFF, workingHours: "block" } })), ["block", ["Outside working hours"]]);
assert.deepEqual(told(drop({ rules: warnHours, target: ana({ workingHours: [] }) })), ["block", ["Outside working hours"]]);
// The work's times read as the bar and the side list write them, on the scheduler's clock.
assert.equal(sayTimes({ end: "2026-11-19T11:00:00Z", start: "2026-11-19T09:00:00Z" }, "Europe/Berlin", "24"), "10:00‑12:00");
assert.equal(sayTimes({ end: "2026-11-19T13:30:00Z", start: "2026-11-19T09:00:00Z" }, "Europe/Berlin", "12"), "10am‑2:30pm");
// While work is dragged, a resource's row shades its own non-working time over the dates shown, on the scheduler's
// clock: before, between and after its working hours; hours that overlap read as one stretch; none read, all day.
{
  const shown = { end: new Date(2026, 10, 20, 0, 0), start: new Date(2026, 10, 19, 0, 0) };
  const stretches = (hours: readonly { start: string; end: string }[]): readonly string[] =>
    nonWorkingOf("r1", hours, shown, "Europe/Berlin", "Non-working time").map((one) => `${one.kind} ${one.resourceId} ${one.start.getHours()}:${String(one.start.getMinutes()).padStart(2, "0")}-${one.end.getHours()}:${String(one.end.getMinutes()).padStart(2, "0")}`);
  // Working hours 07:00-11:00 and 12:00-16:00 UTC: 08:00-12:00 and 13:00-17:00 in Berlin.
  const day = [{ end: "2026-11-19T11:00:00Z", start: "2026-11-19T07:00:00Z" }, { end: "2026-11-19T16:00:00Z", start: "2026-11-19T12:00:00Z" }];
  assert.deepEqual(stretches(day), ["nonWorking r1 0:00-8:00", "nonWorking r1 12:00-13:00", "nonWorking r1 17:00-0:00"]);
  assert.deepEqual(stretches([{ end: "2026-11-19T16:00:00Z", start: "2026-11-19T12:00:00Z" }, { end: "2026-11-19T12:30:00Z", start: "2026-11-19T07:00:00Z" }]), ["nonWorking r1 0:00-8:00", "nonWorking r1 17:00-0:00"]);
  assert.deepEqual(stretches([]), ["nonWorking r1 0:00-0:00"]);
}
// A resource's own not-available time is drawn at rest from what a drop is checked against, by the same rule: where a
// span is drawn the drop is not offered ("Not available then"), where none is drawn it is, and at Off neither.
{
  const zone = "Europe/Berlin";
  // The dates shown: Thu 19 and Fri 20 Nov, on the scheduler's clock.
  const shown = { end: new Date(2026, 10, 21, 0, 0), start: new Date(2026, 10, 19, 0, 0) };
  // Leave from Thu 13:00 (12:00 UTC) to the end of Fri (23:00 UTC), as the read answers it.
  const leave = [{ end: "2026-11-20T23:00:00Z", start: "2026-11-19T12:00:00Z" }];
  const target = ana({ notAvailable: leave });
  const block = { ...ALL_OFF, availability: "block" as const };
  const drawnFor = (rules: PlacementRules | undefined) => notAvailableOf(ANA, target.details, rules, shown, zone, () => "Unavailable");
  const covers = (spans: readonly { start: Date; end: Date }[], instant: string): boolean => {
    const moment = toDisplayZone(new Date(instant), zone).getTime();
    return spans.some((span) => span.start.getTime() <= moment && moment < span.end.getTime());
  };
  const offered = (rules: PlacementRules, start: string, end: string) => said(drop({ ...at(start, end), mode: "dateRange", rules, target }));
  const drawn = drawnFor(block);
  assert.deepEqual(drawn.map((one) => [one.kind, one.resourceId, one.label, one.start.getDate(), one.start.getHours(), one.end.getDate(), one.end.getHours()]), [["notAvailable", ANA, "Unavailable", 19, 13, 21, 0]]);
  // The same instant: drawn, and the drop refused.
  assert.equal(covers(drawn, "2026-11-19T13:00:00Z"), true);
  assert.deepEqual(offered(block, "2026-11-19T13:00:00Z", "2026-11-19T14:00:00Z"), ["block", ["Not available then"]]);
  // Before the leave, up to its first moment: not drawn, and the drop offered.
  assert.equal(covers(drawn, "2026-11-19T11:00:00Z"), false);
  assert.deepEqual(offered(block, "2026-11-19T11:00:00Z", "2026-11-19T12:00:00Z"), ["allow", []]);
  // Not available at Off: a drop there is not stopped, and nothing is drawn. Rules not read: nothing is drawn.
  assert.deepEqual(offered(ALL_OFF, "2026-11-19T13:00:00Z", "2026-11-19T14:00:00Z"), ["allow", []]);
  assert.deepEqual([drawnFor(ALL_OFF), drawnFor(undefined), notAvailableOf(ANA, undefined, block, shown, zone, () => "Unavailable")], [[], [], []]);
  // A span outside the dates shown draws nothing; one that reaches past them is cut to them.
  assert.deepEqual(notAvailableOf(ANA, { notAvailable: [{ end: "2026-11-18T12:00:00Z", start: "2026-11-18T08:00:00Z" }] }, block, shown, zone, (span) => span.start), []);
  // The tooltip words the span as read, not as cut to the dates shown.
  assert.deepEqual(notAvailableOf(ANA, { notAvailable: [{ end: "2026-11-25T12:00:00Z", start: "2026-11-18T08:00:00Z" }] }, block, shown, zone, (span) => `${span.start} ${span.end}`).map((one) => one.label), ["2026-11-18T08:00:00Z 2026-11-25T12:00:00Z"]);
  // The Roster grid: a strip over the part of Thursday it covers, the whole of Friday, and only on its own resource.
  const day = (date: number) => ({ end: new Date(2026, 10, date + 1, 0, 0), start: new Date(2026, 10, date, 0, 0) });
  // A whole day carries the word an empty cell shows.
  assert.deepEqual(dayMarksOf(drawn, ANA, day(19), "Unavailable"), [{ from: 13 / 24, kind: "notAvailable", label: "Unavailable", to: 1 }]);
  assert.deepEqual(dayMarksOf(drawn, ANA, day(20), "Unavailable"), [{ caption: "Unavailable", from: 0, kind: "notAvailable", label: "Unavailable", to: 1 }]);
  assert.deepEqual([dayMarksOf(drawn, BEN, day(20), "Unavailable"), dayMarksOf(drawn, ANA, day(21), "Unavailable")], [[], []]);
}
// An overlap names the first work it overlaps, by its label and times; work the board holds no label for, by the rule's own reason.
assert.deepEqual(told(drop({ others: [{ end: "2026-11-19T11:00:00Z", id: "w3", start: "2026-11-19T09:45:00Z" }, { end: "2026-11-19T09:30:00Z", id: "w2", start: "2026-11-19T08:30:00Z" }] })), ["block", ["Overlaps WO-1012, 08:30‑09:30"]]);
assert.deepEqual(told(drop({ others: [{ end: "2026-11-19T09:30:00Z", id: "w9", start: "2026-11-19T08:30:00Z" }] })), ["block", ["Overlaps other work"]]);
assert.deepEqual(told(drop({ others: [{ end: "2026-11-19T09:30:00Z", start: "2026-11-19T08:30:00Z" }] })), ["block", ["Overlaps other work"]]);
// A reason says the facts the board holds (Matt 2026-12-10: a bare "Outside its time window" "seems lazy").
// The time window, by the side the drop breaks, with that moment: the stop in Date range, the finding elsewhere.
assert.deepEqual(told(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T15:30:00Z", "2026-11-19T16:30:00Z") })), ["block", ["Must end by 2026-11-19 16:00"]]);
assert.deepEqual(told(drop({ item: ranged, mode: "dateRange", ...at("2026-11-19T06:30:00Z", "2026-11-19T07:30:00Z") })), ["block", ["Can’t start before 2026-11-19 07:00"]]);
{
  // A window shorter than the work breaks both sides at once: both are said.
  const tight = item({ durationMinutes: 60, windowEnd: "2026-11-19T09:45:00Z", windowStart: "2026-11-19T09:15:00Z" });
  const both = checkDrop(drop({ item: tight, mode: "dateRange", ...at("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z") }));
  assert.deepEqual(both.window, { from: "2026-11-19T09:15:00Z", to: "2026-11-19T09:45:00Z" });
  assert.deepEqual(sayVerdict(both, words, [], sayDetails), ["Can’t start before 2026-11-19 09:15", "Must end by 2026-11-19 09:45"]);
  // The finding (a mode that keeps the time warns): the same words.
  const kept = item({ windowEnd: "2026-11-19T09:30:00Z" });
  assert.deepEqual(told(drop({ item: kept })), ["warn", ["Must end by 2026-11-19 09:30"]]);
  // A window that opens at midnight is said by its day alone, and one that ends at midnight by the last day it may run on
  // (seen 2026-12-10: due Fri 11 Dec read "Must end by Sat 12 Dec 12am").
  const fromMidnight = item({ durationMinutes: 60, windowEnd: "2026-11-21T00:00:00Z", windowStart: "2026-11-20T00:00:00Z" });
  assert.deepEqual(told(drop({ item: fromMidnight, mode: "dateRange", ...at("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z") })), ["block", ["Can’t start before 2026-11-20"]]);
  assert.deepEqual(told(drop({ item: fromMidnight, mode: "dateRange", ...at("2026-11-21T09:00:00Z", "2026-11-21T10:00:00Z") })), ["block", ["Must end by 2026-11-20"]]);
  // The day is the scheduler's: midnight at the end of Fri 11 Dec in Brisbane is 14:00 UTC that day.
  const brisbane = (instant: string): Date => toDisplayZone(new Date(instant), "Australia/Brisbane");
  assert.equal(isoDay(dayOfMoment(brisbane("2026-12-11T14:00:00Z"), "closes") ?? new Date(0)), "2026-12-11");
  assert.equal(isoDay(dayOfMoment(brisbane("2026-12-11T14:00:00Z"), "opens") ?? new Date(0)), "2026-12-12");
  // The end of a month's last day names that day; any other time, and a moment that is no side of a window, keeps day and time.
  assert.equal(isoDay(dayOfMoment(new Date(2026, 11, 1, 0, 0), "closes") ?? new Date(0)), "2026-11-30");
  assert.deepEqual([dayOfMoment(brisbane("2026-12-11T14:30:00Z"), "closes"), dayOfMoment(brisbane("2026-12-11T07:00:00Z"), "opens"), dayOfMoment(brisbane("2026-12-11T14:00:00Z"), undefined)], [undefined, undefined, undefined]);
  // A board with no clock to write the moment on says the rule alone, never a moment made up.
  assert.deepEqual(sayVerdict(checkDrop(drop({ item: kept })), words, [], { ...sayDetails, moment: () => undefined }), ["Outside its time window"]);
}
// Outside its time window in Date range, on a resource that is refused there for more: every reason is said, so a
// reason that holds at every time of a day is given at every time (the Roster grid's day check, gridTime.ts fitsOfDay).
{
  const gas = item({ details: { requiredSkills: [{ skill: "Gas" }] }, durationMinutes: 60, windowEnd: "2026-11-19T16:00:00Z" });
  const strict: PlacementRules = { ...ALL_OFF, skillMismatch: "block", workingHours: "block" };
  const late = drop({ item: gas, mode: "dateRange", rules: strict, ...at("2026-11-19T15:30:00Z", "2026-11-19T16:30:00Z") });
  assert.deepEqual(told(late), ["block", ["Must end by 2026-11-19 16:00", "Missing skill: Gas", "Outside working hours"]]);
  assert.equal(checkDrop(late).stop, "outsideWindow");
  assert.deepEqual(told(drop({ item: gas, mode: "dateRange", rules: strict, ...at("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z") })), ["block", ["Missing skill: Gas"]]);
  // What only warns there is no reason of the refusal.
  assert.deepEqual(told(drop({ item: gas, mode: "dateRange", rules: { ...ALL_OFF, skillMismatch: "warn" }, ...at("2026-11-19T15:30:00Z", "2026-11-19T16:30:00Z") })), ["block", ["Must end by 2026-11-19 16:00"]]);
  // What the grid's day check reads of a refusal: whether the time itself is outside, and an overlap without its name.
  assert.deepEqual([isOutsideTime(checkDrop(late)), isOutsideTime(checkDrop(drop({ item: gas, mode: "dateRange", rules: strict, ...at("2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z") })))], [true, false]);
  assert.equal(isOutsideTime(checkDrop(drop({ item: item({ end: "2026-11-19T23:30:00Z", start: "2026-11-19T22:30:00Z" }), rules: strict }))), true);
  const clash = checkDrop(drop({ others: [{ end: "2026-11-19T09:30:00Z", id: "w2", start: "2026-11-19T08:30:00Z" }] }));
  assert.deepEqual(overlapInGeneral(clash, words, sayDetails, "en-US"), { "Overlaps WO-1012, 08:30‑09:30": "Overlaps other work" });
  assert.equal(overlapInGeneral(checkDrop(drop({ others: [{ end: "2026-11-19T09:30:00Z", id: "w9", start: "2026-11-19T08:30:00Z" }] })), words, sayDetails, "en-US"), undefined);
  assert.equal(overlapInGeneral(checkDrop(late), words, sayDetails, "en-US"), undefined);
}
// The skills the resource does not hold then, by name: one, several, and one held only before the drop's day.
{
  const skilled = (skills: readonly string[], target = ana()): DropInput => drop({ item: item({ details: { requiredSkills: skills.map((skill) => ({ skill })) } }), rules: { ...ALL_OFF, skillMismatch: "block" }, target });
  assert.deepEqual(told(skilled(["B", "Gas"])), ["block", ["Missing skill: Gas"]]);
  assert.deepEqual(told(skilled(["Gas", "B", "Electrical", "Gas"])), ["block", ["Missing skills: Gas, Electrical"]]);
  assert.deepEqual(checkDrop(skilled(["B"])).missingSkills, undefined);
  assert.deepEqual(told(skilled(["B"], ana({ skills: [{ skill: "B", to: "2026-11-18" }] }))), ["block", ["Missing skill: B"]]);
}
// The territory by its name, with the resource table's own name where the board knows it.
{
  const technician = namedWords(englishBoardWords, { resource: "Technician", workItem: "Work Order" }, (name) => name.toLowerCase());
  const south = checkDrop(drop({ item: item({ details: { territory: { key: "south", name: "South" } } }), target: ana({ worksIn: ["north"] }), worksInUsed: true }));
  assert.equal(south.territory, "South");
  assert.deepEqual(sayVerdict(south, technician), ["South is outside the technician’s territory"]);
  assert.equal(sayCheck("not_works_in", technician), "Outside the technician’s territory");
  assert.deepEqual(sayVerdict(checkDrop(drop({ item: item({ status: "notReady" }) })), technician), ["The work order or the technician has something to fix"]);
  assert.deepEqual(sayVerdict(checkDrop(drop({ mode: "fixedDate", ...at("2026-11-19T11:00:00Z", "2026-11-19T12:00:00Z") })), technician), ["Keeps its time. Drop it on another technician."]);
}
// The reasons one by one, as the one line writes each (the Roster grid's day check reads them: ChangeVerdict.reasons).
assert.deepEqual(joinedReasons(["must end by Tue", "Missing skill: Gas"], "en-US"), ["Must end by Tue", "Missing skill: Gas"]);
assert.equal(joinReasons(["must end by Tue", "Missing skill: Gas"], words, "en-US"), joinedReasons(["must end by Tue", "Missing skill: Gas"], "en-US").join(" · "));
// A saved change with Outside working hours at Warn says its overtime from the warning's place and the hours read.
const savedHours = [{ check: "outside_working_hours" as const, end: "2026-11-19T17:00:00Z", resource: ANA, start: "2026-11-19T16:00:00Z", work: W1 }];
assert.deepEqual(sayVerdict(savedVerdict(savedHours, W1.toUpperCase(), warnHours, details().workingHours), words, [], sayDetails), [nb("1 h overtime")]);
assert.deepEqual(sayVerdict(savedVerdict(savedHours, W1, warnHours, undefined), words, [], sayDetails), ["Outside working hours"]);
assert.deepEqual(savedVerdict(savedHours, "w9", warnHours, details().workingHours), { findings: [], kind: "allow" });

// What no rule covers: an excluded resource and a territory the resource doesn't work in are not offered, the rest warn.
assert.deepEqual(said(drop({ item: item({ details: { excluded: [{ id: ANA.toUpperCase(), name: "Ana" }] } }) })), ["block", ["On an excluded resource"]]);
assert.deepEqual(said(drop({ item: item({ details: { territory: { key: "east", name: "East" } } }), target: ana({ doesntWorkIn: ["east"] }) })), ["block", ["Doesn’t work in East"]]);
assert.deepEqual(said(drop({ item: item({ details: { territory: { key: "south", name: "South" } } }), target: ana({ worksIn: ["north"] }), worksInUsed: true })), ["warn", ["South is outside the resource’s territory"]]);
assert.deepEqual(said(drop({ item: item({ status: "notReady" }) })), ["warn", [words.sbDropNotReady]]);
assert.deepEqual(said(drop({ target: ana({}, "notReady") })), ["warn", [words.sbDropNotReady]]);
// A blocked drop names what blocks it, not what would only warn; a warned one names each reason, in the check's order.
assert.deepEqual(said(drop({ item: item({ status: "notReady" }), others: [{ end: "2026-11-19T09:30:00Z", start: "2026-11-19T08:30:00Z" }] })), ["block", ["Overlaps other work"]]);
assert.deepEqual(said(drop({ item: item({ details: { requiredSkills: [{ skill: "C1" }] }, status: "notReady" }), rules: { ...ALL_OFF, skillMismatch: "warn" } })), ["warn", ["Missing skill: C1", words.sbDropNotReady]]);

// What a rule reads and the read could not answer is never passed: not offered while the rule is on, read by nothing while it is off.
const needs = item({ details: { requiredSkills: [{ skill: "B" }] } });
assert.deepEqual(said(drop({ item: needs, rules: { ...ALL_OFF, skillMismatch: "warn" }, target: ana({ unread: ["skills"] }) })), ["block", [words.sbDropUnreadResource]]);
assert.deepEqual(said(drop({ item: needs, target: ana({ unread: ["skills"] }) })), ["allow", []]);
assert.deepEqual(said(drop({ rules: { ...ALL_OFF, skillMismatch: "warn" }, target: ana({ unread: ["skills"] }) })), ["allow", []], "a work item that requires no skill reads none");
assert.deepEqual(said(drop({ item: item({ unread: ["requiredSkills"] }), rules: { ...ALL_OFF, skillMismatch: "block" } })), ["block", [words.sbDropUnreadWork]]);
assert.deepEqual(said(drop({ item: item({ unread: ["requiredSkills"] }) })), ["allow", []]);
assert.deepEqual(said(drop({ rules: { ...ALL_OFF, overtimeMinutes: 240, workingHours: "warn" }, target: ana({ unread: ["availability"] }) })), ["block", [words.sbDropUnreadResource]]);
assert.deepEqual(said(drop({ rules: { ...ALL_OFF, availability: "block" }, target: ana({ unread: ["availability"] }) })), ["block", [words.sbDropUnreadResource]]);
assert.deepEqual(said(drop({ target: ana({ unread: ["availability"] }) })), ["allow", []]);
// A territory and the excluded resources refuse whatever the rules say, so what they are read from refuses too.
assert.deepEqual(said(drop({ item: item({ unread: ["territory"] }) })), ["block", [words.sbDropUnreadWork]]);
assert.deepEqual(said(drop({ item: item({ unread: ["excluded"] }) })), ["block", [words.sbDropUnreadWork]]);
assert.deepEqual(said(drop({ item: item({ details: { territory: { key: "east", name: "East" } } }), target: ana({ unread: ["territories"] }) })), ["block", [words.sbDropUnreadResource]]);
assert.deepEqual(said(drop({ target: ana({ unread: ["territories"] }) })), ["allow", []], "a work item with no territory reads none");

// The other work of a row: the work the board holds on it with a time, without the item that moves.
assert.deepEqual(
  othersOf([item(), item({ id: "w2", resource: ANA.toUpperCase() }), item({ id: "w3", resource: BEN }), item({ end: undefined, id: "w4", resource: ANA, start: undefined }), item({ id: "w5", resource: ANA, resourceLeftOut: true }), item({ id: W1, resource: ANA })], ANA, W1),
  [{ end: "2026-11-19T10:00:00Z", id: "w2", start: "2026-11-19T09:00:00Z" }],
);

// ---------------------------------------------------------------- the request
const OPERATION = "9c4e2a10-7b1d-4e0f-8a55-1d2e3f4a5b61";
const request = (...sent: (ReturnType<typeof changeOf>)[]): unknown => manualRequest(OPERATION, sent.filter((one): one is NonNullable<typeof one> => one !== undefined));
assert.deepEqual(request(changeOf(item(), { resource: `{${ANA.toUpperCase()}}` })), saved("apply-request", "manual-change.json"));
assert.deepEqual(request(changeOf(item({ end: "2026-11-19T09:00:00Z", start: "2026-11-19T08:00:00Z" }), { end: new Date("2026-11-19T10:00:00Z"), resource: ANA, start: new Date("2026-11-19T09:00:00Z") })), saved("apply-request", "manual-move-in-time.json"));
assert.deepEqual(request(changeOf(item(), { pinned: true })), saved("apply-request", "manual-pin.json"));
assert.deepEqual(request(changeOf(item({ id: "b0000000-0000-4000-8000-000000000002", resource: ANA, version: "102" }), { clear: true })), saved("apply-request", "manual-unschedule.json"));
// Only what differs from the record is set: the same resource and the same time set nothing, and such a change is not sent.
const nothing = changeOf(item({ resource: ANA }), { end: new Date("2026-11-19T10:00:00Z"), resource: ANA, start: new Date("2026-11-19T09:00:00Z") });
assert.deepEqual(nothing, { version: "101", work: W1 });
assert.equal(nothing !== undefined && changes(nothing), false);
// A work item the read answered no version for can't be saved: no version is made up.
assert.equal(changeOf(item({ version: undefined }), { resource: ANA }), undefined);
assert.throws(() => manualRequest(OPERATION, []));
assert.throws(() => manualRequest(OPERATION, Array.from({ length: 51 }, () => ({ version: "1", work: W1 }))));

// ---------------------------------------------------------------- the answer
const done = (page: unknown): ActionAnswer => ({ ok: true, outputs: { ResultJson: JSON.stringify(page) }, status: 200 });
const refused = (from: unknown, status = 400): ActionAnswer => ({ error: { code: String(status), message: JSON.stringify(from) }, ok: false, outputs: {}, status });
const server = (answer: ActionAnswer): { call: (action: ActionRequest) => Promise<ActionAnswer>; sent: ActionRequest[] } => {
  const sent: ActionRequest[] = [];
  return { call: async (action) => (sent.push(action), answer), sent };
};

async function main(): Promise<void> {
  const change = changeOf(item(), { resource: ANA });
  assert.ok(change);
  const plain = server(done(saved("apply-result", "manual-saved.json")));
  assert.deepEqual(await saveManual(plain.call, `{${OPERATION}}`, OPERATION, [change]), { ok: true, value: { records: [W1], versions: ["100001"], warnings: [] } });
  // One call, to chr_AdapterApply, with the saved request.
  assert.deepEqual(plain.sent.map((one) => [one.name, JSON.parse(one.parameters.RequestJson as string)]), [["chr_AdapterApply", saved("apply-request", "manual-change.json")]]);
  const warned = await saveManual(server(done(saved("apply-result", "manual-saved-with-warning.json"))).call, OPERATION, OPERATION, [change]);
  assert.ok(warned.ok);
  assert.deepEqual(sayWarnings(warned.value.warnings, "B0000000-0000-4000-8000-000000000003", words), ["Missing a required skill"]);
  assert.deepEqual(sayWarnings(warned.value.warnings, W1, words), []);
  // An answer that is not a saved result is not read as one: of another operation, a save in parts, a warning the board does not know.
  for (const broken of [{ ...saved<object>("apply-result", "manual-saved.json"), operationId: "other" }, saved("apply-result", "partly-saved.json"), { ...saved<object>("apply-result", "manual-saved.json"), count: 2 }, { ...saved<object>("apply-result", "manual-saved.json"), warnings: [{ check: "mood", end: "x", resource: "r", start: "x", work: "w" }] }]) {
    const answer = await saveManual(server(done(broken)).call, OPERATION, OPERATION, [change]);
    assert.deepEqual([answer.ok, answer.ok ? "" : answer.refusal.code], [false, "bad_answer"]);
  }
  // A refusal is the server's fault, as it came.
  const no = await saveManual(server(refused(saved("manual-fault", "overlap.json"))).call, OPERATION, OPERATION, [change]);
  assert.deepEqual([no.ok, no.ok ? "" : no.refusal.code, no.ok ? "" : no.refusal.parameters.rule], [false, "schedule_conflict", "overlap"]);

  // After no answer: the receipt. Saved; no receipt (a refused call leaves none, so nothing was saved); or not known.
  const receipt = server(done(saved("apply-result", "manual-saved.json")));
  assert.deepEqual(await readManualReceipt(receipt.call, OPERATION, OPERATION), { kind: "saved", saved: { records: [W1], versions: ["100001"], warnings: [] } });
  // The saved read request, with this save's own id.
  assert.deepEqual(JSON.parse(receipt.sent[0]?.parameters.RequestJson as string), { ...saved<object>("apply-request", "read.json"), operationId: OPERATION });
  assert.deepEqual(await readManualReceipt(server(refused(saved("apply-fault", "no-receipt.json"))).call, OPERATION, OPERATION), { kind: "notSaved" });
  assert.equal((await readManualReceipt(server({ error: { code: "network", message: "Failed to fetch" }, ok: false, outputs: {}, status: 0 }).call, OPERATION, OPERATION)).kind, "unknown");
  assert.equal((await readManualReceipt(server(done(saved("apply-result", "not-saved.json"))).call, OPERATION, OPERATION)).kind, "unknown");

  // ---------------------------------------------------------------- every saved fault has its words
  const SAID: Record<string, [ManualRefusalKind, ManualAction | undefined]> = {
    "another-change.json": ["other", undefined],
    "doesnt-work-in.json": ["rule", undefined],
    "excluded-resource.json": ["rule", undefined],
    "length-changed.json": ["keepsLength", undefined],
    "no-active-setup.json": ["noSetup", "settings"],
    "no-pinned-column.json": ["noPinned", "settings"],
    "no-room-for-the-break.json": ["rule", "settings"],
    "no-time.json": ["noTime", undefined],
    "no-write-access.json": ["noWrite", undefined],
    "not-available.json": ["rule", "settings"],
    "not-in-a-transaction.json": ["other", undefined],
    "outside-working-hours.json": ["rule", "settings"],
    "over-the-break.json": ["rule", "settings"],
    "overlap.json": ["rule", undefined],
    "pinned.json": ["rule", undefined],
    "request-changes-nothing.json": ["other", undefined],
    "request-clear-with-a-time.json": ["other", undefined],
    "request-end-not-after-start.json": ["other", undefined],
    "request-no-change.json": ["other", undefined],
    "request-resource-and-clear.json": ["other", undefined],
    "request-resource-not-an-id.json": ["other", undefined],
    "request-start-without-end.json": ["other", undefined],
    "request-time-not-an-instant.json": ["other", undefined],
    "request-too-many.json": ["other", undefined],
    "request-version-not-a-number.json": ["other", undefined],
    "request-with-a-prepared-change.json": ["other", undefined],
    "request-work-not-an-id.json": ["other", undefined],
    "request-work-twice.json": ["other", undefined],
    "resource-not-read.json": ["resourceGone", undefined],
    "resource-time-zone-unread.json": ["unread", undefined],
    "rule-data-unread.json": ["unread", undefined],
    "rules-not-set.json": ["rulesNotSet", "settings"],
    "skill-mismatch.json": ["rule", "settings"],
    "time-in-fixed-date.json": ["keepsTime", undefined],
    "time-not-written.json": ["keepsTime", undefined],
    "travel-changed.json": ["changed", undefined],
    "travel-does-not-fit.json": ["rule", "settings"],
    "user-disabled.json": ["other", undefined],
    "version-moved.json": ["changed", undefined],
    "work-exclusions-unread.json": ["unread", undefined],
    "work-territory-unread.json": ["unread", undefined],
    "write-refused-by-a-plug-in.json": ["writeFailed", undefined],
    "write-version-moved.json": ["changed", undefined],
  };
  // A new saved fault is worded here before it ships.
  assert.deepEqual(readdirSync(join(CASES, "manual-fault")).sort(), Object.keys(SAID).sort(), "every fault of manual-fault is said");
  for (const [file, [kind, action]] of Object.entries(SAID)) {
    const one = say(fault(file));
    assert.deepEqual([one.kind, one.action], [kind, action], file);
    // Each names what was not saved, with no full stop, and says why: in the control's words, or with the server's sentence or the platform's message under it.
    assert.ok(one.title.trim().length > 0 && !one.title.trim().endsWith("."), `${file} has a first line`);
    assert.ok((one.sentence ?? one.platform ?? "").trim().length > 0, `${file} has a reason`);
    if (kind === "other") {
      assert.equal(one.detail, fault(file).message, `${file} keeps the server's sentence`);
    } else {
      assert.equal(one.detail, undefined, `${file} is said in the control's words`);
    }
    // No instant, id or code of the server's is in a line the planner reads.
    assert.doesNotMatch(`${one.title} ${one.sentence ?? ""}`, /\d{4}-\d{2}-\d{2}T|[0-9a-f]{8}-[0-9a-f]{4}-|_/, file);
  }

  // ---------------------------------------------------------------- the sentences
  // The record by its label, the rule, and what to do.
  // An overlap is never allowed and no setting: the work item goes somewhere else, and Scheduler settings is not named.
  const overlapping = { kind: "rule", sentence: "Overlaps other work", todo: "Drop it somewhere else." };
  assert.deepEqual(say(fault("overlap.json"), ["b0000000-0000-4000-8000-000000000010"]), { ...overlapping, title: "A work order wasn’t saved" });
  assert.deepEqual(say({ ...fault("overlap.json"), parameters: { ...fault("overlap.json").parameters, record: W1 } }), { ...overlapping, title: "WO-1001 wasn’t saved" });
  // One of the scheduler's three rules: the work item goes somewhere else, or the rule is changed in Scheduler settings.
  assert.deepEqual([say(fault("outside-working-hours.json")).action, say(fault("outside-working-hours.json")).todo], ["settings", "Drop it somewhere else, or change this rule in Scheduler settings."]);
  // The break follows Outside working hours (Matt 2026-11-23): its own words, and the rule can be changed in Scheduler settings.
  assert.deepEqual([say(fault("over-the-break.json")).sentence, say(fault("over-the-break.json")).action], ["Leaves no room for the break", "settings"]);
  assert.equal(say(fault("no-room-for-the-break.json")).sentence, "Leaves no room for the break");
  // An excluded resource and a territory are no setting of the scheduler: the work item goes somewhere else.
  assert.deepEqual([say(fault("excluded-resource.json")).sentence, say(fault("excluded-resource.json")).todo, say(fault("excluded-resource.json")).action], ["On an excluded resource", "Drop it somewhere else.", undefined]);
  assert.deepEqual([say(fault("doesnt-work-in.json")).sentence, say(fault("doesnt-work-in.json")).todo], ["Doesn’t work in this territory", "Drop it somewhere else."]);
  // A pin says what to do itself.
  assert.deepEqual([say(fault("pinned.json")).sentence, say(fault("pinned.json")).todo], ["Pinned. Unpin it to move it.", undefined]);
  // The card's own mark of a saved change leaves out "not ready": the record's own mark says that, with its reasons.
  assert.deepEqual(cardWarnings(["not_ready", "overlap", "overlap", "outside_time_window"]), ["overlap", "outside_time_window"]);
  assert.deepEqual([cardWarnings(["not_ready"]), cardWarnings(undefined)], [[], []]);
  // Several checks refuse one change: each is said, in the check's order.
  assert.equal(say({ ...fault("overlap.json"), parameters: { ...fault("overlap.json").parameters, rule: "overlap,skill_mismatch" } }).sentence, "Overlaps other work · Missing a required skill");
  // Reasons in one line: each with a capital letter, joined as the language joins them.
  assert.equal(joinReasons(["overlaps other work", "To fix: No territory"], words), "Overlaps other work · To fix: No territory");
  assert.equal(joinReasons([], words), "");
  assert.equal(joinReasons(["ä"], { sbDropReasons: "{reasons} / {reason}" }, "de-DE"), "Ä");
  assert.equal(joinReasons(["a", "b", "c"], { sbDropReasons: "{reasons} / {reason}" }), "A / B / C");
  // "Not ready" names what to fix: the flag the side list shows, one reason for each; the whole sentence when none was read.
  const notReady = checkDrop(drop({ item: item({ status: "notReady" }), target: ana({}, "notReady") }));
  assert.deepEqual(sayVerdict(notReady, words, ["No territory", "No skills"]), ["To fix: No territory", "To fix: No skills"]);
  assert.deepEqual(sayVerdict(notReady, words), [words.sbDropNotReady]);
  // A save whose result is not known is never said as failed: the record may not be saved.
  assert.equal(sayUnknownTitle([W1], words, names, nameOf), "WO-1001 may not be saved");
  assert.equal(sayUnknownTitle(["w9"], words, names, nameOf), "A work order may not be saved");
  assert.equal(sayUnknownTitle([W1, "w2"], words, names, nameOf), "2 changes may not be saved");
  assert.doesNotMatch(sayUnknownTitle([W1], words, names, nameOf), /fail/i);
  // A record that changed since the board read it: the board reads again, and says so.
  assert.deepEqual(say(fault("version-moved.json")), { kind: "changed", reread: true, sentence: words.sbManualChanged, title: "WO-1001 wasn’t saved" });
  assert.deepEqual(say(fault("resource-not-read.json")), { kind: "resourceGone", reread: true, sentence: words.sbManualResourceGone, title: "WO-1001 wasn’t saved" });
  // What can't be read is said of the work item or of the resource, as the server names the part.
  assert.equal(say(fault("rule-data-unread.json")).sentence, words.sbDropUnreadResource);
  assert.equal(say(fault("resource-time-zone-unread.json")).sentence, words.sbDropUnreadResource);
  assert.equal(say(fault("work-territory-unread.json")).sentence, words.sbDropUnreadWork);
  assert.equal(say(fault("work-exclusions-unread.json")).sentence, words.sbDropUnreadWork);
  // The work table is said in the plural, in the customer's own words.
  assert.deepEqual(say(fault("no-write-access.json")), { kind: "noWrite", sentence: "Ask your administrator.", title: "You need Write access to work orders" });
  // A failed write names the work item; Dataverse's own sentence is kept apart, in no line of the sentence.
  const failed = say(fault("write-refused-by-a-plug-in.json"));
  assert.deepEqual(failed, { kind: "writeFailed", platform: fault("write-refused-by-a-plug-in.json").message, title: "Dataverse refused the save of WO-1001" });
  assert.match(failed.platform ?? "", /Dataverse said: Work orders can't be changed after 5 pm\./);
  // A small batch with no record named: how many changes were not saved.
  assert.equal(say(fault("another-change.json"), [W1, "w2", "w3"]).title, "3 changes weren’t saved");
  assert.equal(say(fault("another-change.json"), ["w9"]).title, "A work order wasn’t saved");
  // No answer: the result is not known, and the notice offers to check it. Nothing is said as saved or as not saved.
  const lost: RunRefusal = { adapter: false, code: "network", message: "Failed to fetch", parameters: {}, status: 0 };
  assert.deepEqual(say(lost), { action: "checkResult", kind: "noConnection", sentence: words.sbStateFailedConnection, title: "WO-1001 wasn’t saved" });
  assert.equal(noAnswer(lost), true);
  assert.deepEqual(say({ adapter: false, code: "bad_answer", message: "The answer is not a save's result.", parameters: {}, status: 200 }), { action: "checkResult", kind: "unknown", sentence: words.sbSaveUnknown, title: "WO-1001 wasn’t saved" });
  assert.equal(noAnswer(fault("overlap.json")), false);

  // ---------------------------------------------------------------- what the board shows of a save
  // While the call is in flight the card is where the change puts it, marked as saving; nothing is the record's yet.
  const toBen = changeOf(item({ resource: ANA }), { resource: BEN });
  const cleared = changeOf(item({ id: "w2", resource: ANA }), { clear: true });
  const pinnedOn = changeOf(item({ id: "w3" }), { pinned: true });
  const timedTo = changeOf(item({ id: "w4" }), { end: new Date("2026-11-19T12:00:00Z"), resource: BEN, start: new Date("2026-11-19T11:00:00Z") });
  assert.ok(toBen && cleared && pinnedOn && timedTo);
  assert.deepEqual(shownChange(toBen), { resource: BEN, state: "saving" });
  assert.deepEqual(shownChange(cleared), { resource: null, state: "saving" });
  assert.deepEqual(shownChange(pinnedOn), { pinned: true, state: "saving" });
  assert.deepEqual(shownChange(timedTo), { end: "2026-11-19T12:00:00Z", resource: BEN, start: "2026-11-19T11:00:00Z", state: "saving" });
  const inFlight = new Map([[W1, shownChange(toBen)], ["w2", shownChange(cleared)]]);
  const work = [item({ resource: ANA }), item({ id: "w2", resource: ANA, resourceLeftOut: true }), item({ id: "w3" })];
  assert.deepEqual(drawnWork(work, inFlight).map((one) => [one.id, one.resource, one.resourceLeftOut]), [[W1, BEN, undefined], ["w2", undefined, undefined], ["w3", undefined, undefined]]);
  // The records themselves are not touched: what the board holds stays what the read answered.
  assert.deepEqual(work.map((one) => one.resource), [ANA, ANA, undefined]);
  assert.equal(drawnWork(work, new Map()), work);
  // A refusal puts the card back where its record holds it; a saved answer keeps it, as saved, until the board has read again.
  assert.deepEqual([...shownAfter(inFlight, [W1], false)], [["w2", { resource: null, state: "saving" }]]);
  const kept = shownAfter(inFlight, [W1], true);
  assert.deepEqual([...kept], [[W1, { resource: BEN, state: "saved" }], ["w2", { resource: null, state: "saving" }]]);
  // The read after the save settles the saved card; the change still in flight stays, and so takes no other edit.
  assert.deepEqual([...shownSettled(kept)], [["w2", { resource: null, state: "saving" }]]);
  assert.equal(shownSettled(inFlight), inFlight);
  // The warnings on the cards are the last saved answer's: a change that breaks nothing clears an earlier warning.
  const withWarning = warnedAfter(new Map(), ["b0000000-0000-4000-8000-000000000003"], warned.value);
  assert.deepEqual([...withWarning], [["b0000000-0000-4000-8000-000000000003", ["skill_mismatch"]]]);
  assert.deepEqual([...warnedAfter(withWarning, ["b0000000-0000-4000-8000-000000000003"], { records: ["b0000000-0000-4000-8000-000000000003"], warnings: [] })], []);
  assert.deepEqual([...warnedAfter(withWarning, [W1], { records: [W1], warnings: [] })], [["b0000000-0000-4000-8000-000000000003", ["skill_mismatch"]]]);
  // A pin is not checked again by the server (AdapterManual: only a change that places the work item is): its answer
  // has no warnings, and the mark stays. A move or an Unschedule of it clears the mark.
  const marked = "b0000000-0000-4000-8000-000000000003";
  const pin = changeOf(item({ id: marked, resource: ANA }), { pinned: true });
  const moveIt = changeOf(item({ id: marked, resource: ANA }), { resource: BEN });
  const unscheduleIt = changeOf(item({ id: marked, resource: ANA }), { clear: true });
  assert.ok(pin && moveIt && unscheduleIt);
  assert.deepEqual([movesItem(pin), movesItem(moveIt), movesItem(unscheduleIt), movesItem(timedTo)], [false, true, true, true]);
  // The result at the card says what the save did. A move says where the work item now is, also a move in time on
  // its own row (which sends no resource); only a pin or an unpin says so: a move writes no pin.
  const said = (change: typeof pin, resource = "Ana", more: Partial<{ when: string }> = { when: "Tue 17 Nov, 10:00" }) => saySaved(change ? [change] : [], { name: "WO-3127", resource, ...more }, words);
  const sameRow = changeOf(item({ id: marked, resource: ANA }), { end: new Date("2026-11-17T12:00:00Z"), resource: ANA, start: new Date("2026-11-17T10:00:00Z") });
  const fromList = changeOf(item({ id: marked }), { end: new Date("2026-11-17T12:00:00Z"), resource: BEN, start: new Date("2026-11-17T10:00:00Z") });
  const unpin = changeOf(item({ id: marked, pinned: true, resource: ANA }), { pinned: false });
  assert.ok(sameRow && fromList && unpin);
  assert.equal(sameRow.resource, undefined, "a move on its own row sends no resource");
  assert.deepEqual(said(sameRow), { text: "WO-3127 saved to Ana, Tue 17 Nov, 10:00", timed: "WO-3127 saved to Ana, Tue 17 Nov, 10:00" });
  assert.equal(said(moveIt, "Ben")?.text, "WO-3127 saved to Ben, Tue 17 Nov, 10:00");
  assert.equal(said(fromList, "Ben")?.text, "WO-3127 saved to Ben, Tue 17 Nov, 10:00");
  assert.deepEqual(said(pin), { text: "WO-3127 pinned", timed: "WO-3127 pinned · Tue 17 Nov, 10:00" });
  assert.deepEqual(said(unpin), { text: "WO-3127 unpinned", timed: "WO-3127 unpinned · Tue 17 Nov, 10:00" });
  assert.equal(said(unscheduleIt, "Ana", {})?.text, "WO-3127 unscheduled");
  assert.equal(saySaved([sameRow, pin], { name: "WO-3127", resource: "Ana" }, words)?.text, "2 changes saved");
  assert.equal(saySaved([], { name: "WO-3127", resource: "Ana" }, words), undefined);
  // The reasons the Assign anyway dialog showed are said with the save its planner confirmed there, and with no later
  // save of that work item: a plain move back, a pin or an unpin said the reasons of the old placement.
  const dialogReasons = ["Overlaps WO-3117, 8am-10:05am", "Travel doesn't fit: 38 min needed, 0 min free"];
  assert.deepEqual(askedReasons([{ ...moveIt, accepted: ["overlap"] }], dialogReasons), dialogReasons);
  assert.deepEqual(askedReasons([moveIt], dialogReasons), [], "a plain move says none of them");
  assert.deepEqual(askedReasons([unpin], dialogReasons), [], "an unpin says none of them");
  assert.deepEqual(askedReasons([{ ...moveIt, accepted: ["overlap"] }, pin], dialogReasons), [], "several changes say how many");
  assert.deepEqual(askedReasons([{ ...moveIt, accepted: ["overlap"] }], undefined), []);
  // Defects 2026-12-20, BUG 3: a drop at Warn onto Not available time, or one that leaves the break no room, is pinned by
  // its save, and the saved notice says so: for one change in the dialog's words, and for a save of several changes with
  // how many it pinned (before, a save of several pinned them and said nothing of it).
  const warn = (check: "not_available" | "no_room_for_break" | "skill_mismatch") => ({ check, end: "2026-11-17T12:00:00Z", resource: BEN, start: "2026-11-17T10:00:00Z", work: marked });
  const pinnedMove = { ...moveIt, pinned: true };
  const run = { pins: true, plans: true };
  assert.equal(sayWarnPin([pinnedMove], [warn("not_available")], run, words), "Pinned, so Auto Schedule keeps it here.");
  assert.equal(sayWarnPin([moveIt], [warn("no_room_for_break")], { pins: false, plans: true }, words), "The next Auto Schedule may move it.");
  assert.equal(sayWarnPin([moveIt], [warn("not_available")], run, words), undefined);
  assert.equal(sayWarnPin([pinnedMove], [warn("skill_mismatch")], run, words), undefined, "one change: only where the answer warns of what pins");
  assert.equal(sayWarnPin([pinnedMove], [warn("not_available")], { pins: true, plans: false }, words), undefined, "planned by hand: no run");
  assert.equal(sayWarnPin([{ ...pinnedMove, accepted: ["overlap"] }], [warn("not_available")], run, words), undefined, "Assign anyway said it in its dialog");
  assert.equal(sayWarnPin([pinnedMove, pinnedMove, fromList], [warn("not_available")], run, words), "2 of 3 pinned with a warning. Auto Schedule keeps pinned work here.");
  assert.equal(sayWarnPin([moveIt, pinnedMove], [], run, words, (count) => `<${count}>`), "<1> of <2> pinned with a warning. Auto Schedule keeps pinned work here.");
  assert.equal(sayWarnPin([moveIt, fromList], [warn("not_available")], run, words), undefined, "several changes, none pinned");
  assert.equal(sayWarnPin([pinnedMove, pin], [], run, words), "1 of 2 pinned with a warning. Auto Schedule keeps pinned work here.", "a pin the planner made is not a drop the save pinned");
  assert.equal(sayWarnPin([pinnedMove, { ...moveIt, accepted: ["overlap"] }], [], run, words), undefined, "against the rules is said instead");
  assert.equal(sayWarnPin([pinnedMove, pinnedMove], [], { pins: true, plans: false }, words), undefined);
  // The notice of several changes that pinned work takes the warning tone, as the notice of one such change does.
  assert.equal(savedTone(false, 0, 2, sayWarnPin([moveIt, pinnedMove], [], run, words)), "warning");
  assert.equal(savedTone(false, 0, 2, sayWarnPin([moveIt, fromList], [], run, words)), "success", "several changes, none pinned");
  // A save of several changes says how many of the moved work items were saved with a warning the card marks (before,
  // it said nothing and read as a plain success). Not the ones the save pinned (sayWarnPin counts those), not a
  // warning that is "not ready" (its own mark), not one change (its reasons are said), not after Assign anyway.
  const other = "b0000000-0000-4000-8000-000000000004";
  const moveOther = { ...moveIt, work: other };
  const warnOf = (work: string, check: "skill_mismatch" | "not_ready" | "outside_working_hours") => ({ ...warn("skill_mismatch"), check, work });
  assert.equal(sayWarnedMany([moveIt, moveOther], [warn("skill_mismatch")], words), "1 of 2 saved with a warning");
  assert.equal(sayWarnedMany([moveIt, moveOther], [warn("skill_mismatch"), warnOf(marked, "outside_working_hours"), warnOf(`{${other.toUpperCase()}}`, "skill_mismatch")], words, (count) => `<${count}>`), "<2> of <2> saved with a warning");
  assert.equal(sayWarnedMany([moveIt, moveOther], [], words), undefined);
  assert.equal(sayWarnedMany([moveIt, moveOther], [warnOf(marked, "not_ready")], words), undefined);
  assert.equal(sayWarnedMany([pinnedMove, moveOther], [warn("not_available")], words), undefined, "pinned for its warning: said by sayWarnPin");
  assert.equal(sayWarnedMany([pin, moveOther], [warn("skill_mismatch")], words), undefined, "a pin moves nothing");
  assert.equal(sayWarnedMany([moveIt], [warn("skill_mismatch")], words), undefined, "one change says its reasons");
  assert.equal(sayWarnedMany([moveIt, { ...moveOther, accepted: ["overlap"] }], [warn("skill_mismatch")], words), undefined, "Assign anyway listed the reasons");
  assert.equal(savedTone(false, 1, 1, undefined), "warning");
  assert.equal(savedTone(true, 0, 1, undefined), "warning");
  assert.equal(savedTone(false, 0, 1, undefined), "success");
  const pinnedAnswer = { records: [marked], warnings: [] };
  assert.deepEqual([...warnedAfter(withWarning, [pin].filter(movesItem).map((one) => one.work), pinnedAnswer)], [[marked, ["skill_mismatch"]]], "a pin keeps the mark");
  assert.deepEqual([...warnedAfter(withWarning, [moveIt].filter(movesItem).map((one) => one.work), pinnedAnswer)], [], "a move that breaks nothing clears it");
  assert.deepEqual([...warnedAfter(withWarning, [unscheduleIt].filter(movesItem).map((one) => one.work), pinnedAnswer)], [], "so does an Unschedule: no placement is left");
  // What is read again after a refusal: the work for a record that changed, the resources too for one that is gone, nothing for a rule.
  assert.deepEqual(
    ["version-moved.json", "write-version-moved.json", "resource-not-read.json", "overlap.json", "pinned.json", "rule-data-unread.json", "work-territory-unread.json", "no-write-access.json", "request-no-change.json"].map((file) => rereadAfter(fault(file))),
    ["work", "work", "dates", undefined, undefined, undefined, undefined, undefined, undefined],
  );
  assert.equal(rereadAfter(lost), undefined);

  // A row takes a work item or not, whatever the time: what the board shades while the item is dragged.
  const onRow = (more: Partial<DropInput> = {}) => {
    const { end: _end, others: _others, start: _start, ...row } = drop(more);
    return checkRow(row);
  };
  assert.deepEqual([onRow().kind, onRow({ rules: { availability: "block", skillMismatch: "block", workingHours: "block" } }).kind], ["allow", "allow"]);
  assert.deepEqual(sayVerdict(onRow({ item: item({ details: { excluded: [{ id: ANA, name: "Ana" }] } }) }), words), ["On an excluded resource"]);
  assert.deepEqual(sayVerdict(onRow({ item: item({ details: { territory: { key: "east", name: "East" } } }), target: ana({ doesntWorkIn: ["east"] }) }), words), ["Doesn’t work in East"]);
  assert.deepEqual([onRow({ saving: true }).stop, onRow({ rules: undefined }).stop, onRow({ target: undefined }).stop, onRow({ item: item({ unread: ["territory"] }) }).stop, onRow({ target: { causes: [], id: ANA, status: "ready" } }).stop], ["saving", "rulesUnread", "noRow", "workUnread", "resourceUnread"]);
  assert.equal(onRow({ item: item({ pinned: true }) }).kind, "block");

  console.log("boardManual tests passed");
}

main().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});

// ---------------------------------------------------------------- Assign anyway: what a planner can accept
// (Matt 2026-12-10: "workforce let's overrides happend for manual drops which makes sense because of life's full of
// exceptions we need to allow for that", "overlap can be overridden"; which checks is agent design, not ruled.)
{
  // The board and the server are held to the same cases (AdapterPlacementTests, What_a_planner_accepted_...).
  const shared = saved<{ acceptable: string[]; cases: { name: string; blocks: string[]; accepted: string[]; expect: { refused: string[] } }[] }>("placement-accepted", "cases.json");
  assert.deepEqual([...ACCEPTABLE], shared.acceptable, "the checks a planner can accept are the server's");
  assert.ok(shared.cases.length >= 7);
  for (const one of shared.cases) {
    assert.deepEqual(unaccepted(one.blocks, one.accepted), one.expect.refused, one.name);
  }

  const BLOCK: PlacementRules = { availability: "block", skillMismatch: "block", workingHours: "block" };
  const over = drop({ others: [{ end: "2026-11-19T09:30:00Z", id: "x", start: "2026-11-19T08:30:00Z" }] });
  // An overlap, a missing skill, outside working hours, not available, an excluded resource, a territory: each can be taken anyway.
  const overlap = checkDrop(over);
  assert.deepEqual([overlap.kind, overridable(overlap), acceptedOf(overlap, false)], ["block", true, ["overlap"]]);
  const skill = checkDrop(drop({ item: item({ details: { requiredSkills: [{ skill: "C1" }] } }), rules: BLOCK }));
  assert.deepEqual([overridable(skill), acceptedOf(skill, false)], [true, ["skill_mismatch"]]);
  const early = checkDrop(drop({ item: item({ end: "2026-11-19T06:00:00Z", start: "2026-11-19T05:00:00Z" }), rules: BLOCK }));
  assert.deepEqual([overridable(early), acceptedOf(early, false)], [true, ["outside_working_hours"]]);
  const away = checkDrop(drop({ rules: BLOCK, target: ana({ notAvailable: [{ end: "2026-11-19T12:00:00Z", start: "2026-11-19T08:00:00Z" }] }) }));
  assert.deepEqual([overridable(away), acceptedOf(away, false)], [true, ["not_available"]]);
  const excluded = checkDrop(drop({ item: item({ details: { excluded: [{ id: ANA, name: "Ana" }] } }) }));
  assert.deepEqual([overridable(excluded), acceptedOf(excluded, false)], [true, ["excluded_resource"]]);
  // Several at once, in the check's order, with the travel that doesn't fit last.
  const both = checkDrop({ ...over, item: item({ details: { requiredSkills: [{ skill: "C1" }] } }), rules: BLOCK });
  assert.deepEqual(acceptedOf(both, true), ["overlap", "skill_mismatch", "travel_does_not_fit"]);
  // A drop that only warns, or breaks nothing, has nothing to accept; travel that doesn't fit alone is accepted alone.
  assert.deepEqual([overridable(checkDrop(drop())), acceptedOf(checkDrop(drop()), false), acceptedOf(checkDrop(drop()), true)], [false, [], ["travel_does_not_fit"]]);
  // Date range: outside its time window stops a drop, and the planner can take it anyway; the server only warns of it.
  const late = checkDrop(drop({ item: item({ windowEnd: "2026-11-19T12:00:00Z", windowStart: "2026-11-19T08:00:00Z" }), mode: "dateRange", ...at("2026-11-19T13:00:00Z", "2026-11-19T14:00:00Z") }));
  assert.deepEqual([late.stop, overridable(late), acceptedOf(late, false)], ["outsideWindow", true, []]);

  // Never: a save in flight, pinned work, rules that were not read, no row, what the mode keeps, what can't be read.
  const never: DropInput[] = [
    drop({ saving: true }),
    drop({ item: item({ pinned: true }) }),
    drop({ rules: undefined }),
    drop({ target: undefined }),
    drop({ ...at("2026-11-19T11:00:00Z", "2026-11-19T12:00:00Z") }),
    drop({ mode: "dateRange", ...at("2026-11-19T11:00:00Z", "2026-11-19T12:30:00Z") }),
    drop({ item: item({ end: undefined, start: undefined }) }),
    drop({ target: { causes: [], id: ANA, name: "Ana", status: "ready" } }),
    drop({ item: item({ unread: ["excluded"] }) }),
  ];
  assert.deepEqual(never.map((one) => checkDrop(one).stop ?? checkDrop(one).findings[0]?.check), ["saving", "pinned", "rulesUnread", "noRow", "keepsTime", "keepsLength", "noTime", "resourceUnread", "workUnread"]);
  for (const one of never) {
    const verdict = checkDrop(one);
    assert.deepEqual([verdict.kind, overridable(verdict), acceptedOf(verdict, true)], ["block", false, []], `${verdict.stop ?? "pinned"} is never taken anyway`);
    // Its row, while the work is dragged: the red hatch, "Can't take this work".
    assert.equal(rowShadeOf(verdict), "unavailable", `${verdict.stop ?? "pinned"} shades its row as refused`);
  }
  // A row's shade while work is dragged: the warning tone where a planner can take the drop anyway, as the drop's
  // target shows it; nothing where the check lets it through or only warns.
  assert.deepEqual([overlap, skill, early, away, excluded, both, late].map(rowShadeOf), Array.from({ length: 7 }, () => "againstRules"));
  assert.equal(rowShadeOf(checkDrop(drop())), undefined);
  const warned = checkDrop(drop({ item: item({ details: { requiredSkills: [{ skill: "C1" }] } }), rules: { availability: "off", skillMismatch: "warn", workingHours: "off" } }));
  assert.deepEqual([warned.kind, rowShadeOf(warned)], ["warn", undefined]);
  // The row alone (a mode that moves the time too): an excluded resource is taken anyway, one that can't be read is refused.
  assert.equal(rowShadeOf(checkRow({ ...drop({ item: item({ details: { excluded: [{ id: ANA, name: "Ana" }] } }) }) })), "againstRules");
  assert.equal(rowShadeOf(checkRow({ ...drop({ item: item({ unread: ["excluded"] }) }) })), "unavailable");

  // The request: the accepted checks ride on a change that places the work item, with the pin of the same save.
  const anyway = changeOf(item(), { accepted: ["overlap"], pinned: true, resource: ANA });
  assert.deepEqual(request(anyway), saved("apply-request", "manual-assign-anyway.json"));
  // Nothing accepted: no member. A change that places nothing (the same row and time) carries none either.
  assert.equal("accepted" in (changeOf(item(), { accepted: [], resource: ANA }) ?? {}), false);
  assert.equal("accepted" in (changeOf(item({ resource: ANA }), { accepted: ["overlap"], pinned: true, resource: ANA }) ?? {}), false);
}

// ---------------------------------------------------------------- the mark of work that breaks a rule where it is
{
  const BLOCK: PlacementRules = { availability: "block", skillMismatch: "block", workingHours: "block" };
  const resources = new Map([[ANA, ana()]]);
  const w = (id: string, start: string, end: string, more: Partial<ReadWork> = {}, detailed = true): ReadWork => item({ ...(detailed ? { detailed: true as const } : {}), end, id, resource: ANA, start, ...more });
  const held = [
    w("w-a", "2026-11-19T09:00:00Z", "2026-11-19T10:00:00Z"),
    w("w-b", "2026-11-19T09:30:00Z", "2026-11-19T10:30:00Z"),
    w("w-c", "2026-11-19T12:00:00Z", "2026-11-19T13:00:00Z", { details: { requiredSkills: [{ skill: "C1" }] } }),
    w("w-d", "2026-11-19T14:00:00Z", "2026-11-19T15:00:00Z"),
    // Pinned where it is breaks nothing by being pinned; one with no resource, and one whose details are not read, are not judged.
    w("w-e", "2026-11-19T15:00:00Z", "2026-11-19T16:00:00Z", { pinned: true }),
    item({ id: "w-f" }),
    w("w-g", "2026-11-19T05:00:00Z", "2026-11-19T06:00:00Z", {}, false),
    // What a check reads and can't: no guess.
    w("w-h", "2026-11-19T05:00:00Z", "2026-11-19T06:00:00Z", { unread: ["excluded"] }),
  ];
  const marks = checkHeld({ mode: "fixedDate", resources, rules: BLOCK, work: held, worksInUsed: false });
  assert.deepEqual([...marks.keys()].sort(), ["w-a", "w-b", "w-c"]);
  assert.deepEqual(marks.get("w-a")?.findings, [{ check: "overlap", outcome: "block" }]);
  assert.equal(marks.get("w-a")?.clash?.id, "w-b");
  assert.deepEqual([marks.get("w-c")?.findings.map((one) => one.check), marks.get("w-c")?.missingSkills], [["skill_mismatch"], ["C1"]]);
  // A rule at Warn marks too, as a warning; with the rules unread nothing is judged.
  const warn = checkHeld({ mode: "fixedDate", resources, rules: { ...BLOCK, skillMismatch: "warn" }, work: held, worksInUsed: false });
  assert.deepEqual(warn.get("w-c")?.kind, "warn");
  assert.equal(checkHeld({ mode: "fixedDate", resources, rules: undefined, work: held, worksInUsed: false }).size, 0);
  assert.equal(checkHeld({ mode: "fixedDate", resources, rules: BLOCK, work: held, worksInUsed: undefined }).size, 0);
  // Manual mode reads its work whole: no details wait.
  assert.equal(checkHeld({ mode: "none", resources, rules: BLOCK, work: [w("w-g", "2026-11-19T05:00:00Z", "2026-11-19T06:00:00Z", {}, false)], worksInUsed: false }).has("w-g"), true);
}

// ---------------------------------------------------------------- the marks of held work in review, and the dialog's words
{
  // The legend explains only a mark a card shows: in review a card with a mark of the plan shows that one.
  const held = new Map<string, DropVerdict>([
    ["w-a", { findings: [{ check: "overlap", outcome: "block" }], kind: "block" }],
    ["w-b", { findings: [{ check: "skill_mismatch", outcome: "warn" }], kind: "warn" }],
  ]);
  assert.deepEqual(heldLegendOf(held, [], () => false), { notAllowed: true, warned: true });
  assert.deepEqual(heldLegendOf(held, [], (id) => id === "w-a"), { notAllowed: false, warned: true });
  assert.deepEqual(heldLegendOf(held, [], (id) => id === "w-b"), { notAllowed: true, warned: false });
  assert.deepEqual(heldLegendOf(new Map(), [], () => false), { notAllowed: false, warned: false });
  // A work item that still carries the Assign anyway dialog's words: its mark is the one of a rule at Don't allow,
  // explained while its card shows it, not while another mark stands before it (no road, a plan's change).
  assert.deepEqual(heldLegendOf(new Map(), ["w-c"], () => false), { notAllowed: true, warned: false });
  assert.deepEqual(heldLegendOf(new Map(), ["w-c"], (id) => id === "w-c"), { notAllowed: false, warned: false });
  assert.deepEqual(heldLegendOf(held, ["w-c"], (id) => id !== "w-b"), { notAllowed: false, warned: true });

  // The dialog's words stay while the save is shown, and in a mode that plans until the details are read: the
  // records' own check judges the work item from then on. Nothing leaves: the same map.
  const said = new Map<string, readonly string[]>([["w-a", ["Overlaps other work"]]]);
  const shown = new Map([["w-a", {}]]);
  const none = new Map<string, unknown>();
  const read = new Map([["w-a", { resource: ANA }]]);
  const detailed = new Map([["w-a", { detailed: true as const, resource: ANA }]]);
  assert.equal(anywayStill(said, shown, detailed, "fixedDate"), said);
  assert.equal(anywayStill(said, none, read, "fixedDate"), said);
  assert.equal(anywayStill(said, none, detailed, "fixedDate").size, 0);
  // Planned by hand, the read is whole: judged at once. Work the read no longer holds, or holds on no resource, has no card to mark.
  assert.equal(anywayStill(said, none, read, "none").size, 0);
  assert.equal(anywayStill(said, none, new Map(), "fixedDate").size, 0);
  assert.equal(anywayStill(said, none, new Map([["w-a", {}]]), "fixedDate").size, 0);
  // Only the judged one leaves.
  const two = new Map<string, readonly string[]>([...said, ["w-b", []]]);
  assert.deepEqual([...anywayStill(two, none, new Map<string, { readonly detailed?: true; readonly resource: string }>([...detailed, ["w-b", { resource: ANA }]]), "fixedDate").keys()], ["w-b"]);

  // The warnings a save answered leave with the dialog's words, only for those work items.
  const warned = new Map([["w-a", ["overlap" as const]], ["w-b", ["skill_mismatch" as const]]]);
  assert.deepEqual([...warnedWithout(warned, ["w-a"]).keys()], ["w-b"]);
  assert.equal(warnedWithout(warned, ["w-z"]), warned);
}

// ---------------------------------------------------------------- the changes of one save, checked against each other
{
  // The server checks the changes of a call against each other (AdapterManualTests: "checked against each other and
  // saved together or not at all"): the board's check counts each other change as saved.
  const others = [
    { end: "2026-11-19T10:00:00Z", id: "w-a", start: "2026-11-19T09:00:00Z" },
    { end: "2026-11-19T12:00:00Z", id: "w-b", start: "2026-11-19T11:00:00Z" },
  ];
  // w-b moves to another resource and w-c comes here: w-b's old place is free, w-c's new one is taken. The work item
  // judged (w-d) is never its own other work, and a change to no resource, or with no time, takes no place.
  const together = [
    { end: "2026-11-19T12:00:00Z", id: "w-b", resource: BEN, start: "2026-11-19T11:00:00Z" },
    { end: "2026-11-19T15:00:00Z", id: "w-c", resource: ANA, start: "2026-11-19T14:00:00Z" },
    { end: "2026-11-19T15:00:00Z", id: "w-d", resource: ANA, start: "2026-11-19T14:00:00Z" },
    { end: "2026-11-19T16:00:00Z", id: "w-e", start: "2026-11-19T15:00:00Z" },
    { id: "w-f", resource: ANA },
  ];
  assert.deepEqual(
    othersWith(others, together, ANA, "w-d").map((one) => [one.id, one.start]),
    [
      ["w-a", "2026-11-19T09:00:00Z"],
      ["w-c", "2026-11-19T14:00:00Z"],
    ],
  );
  // Ids are compared as record ids: braces and case don't matter. With no other change, the records as they are.
  assert.deepEqual(othersWith(others, [{ id: "{W-A}", resource: BEN }], ANA, "w-d").map((one) => one.id), ["w-b"]);
  assert.deepEqual(othersWith(others, [], ANA, "w-d"), others);
  // Two work items at the same time onto one free resource: each finds the other, which the records alone do not hold.
  const both = [
    { end: "2026-11-19T10:00:00Z", id: "w-x", resource: BEN, start: "2026-11-19T09:00:00Z" },
    { end: "2026-11-19T10:00:00Z", id: "w-y", resource: BEN, start: "2026-11-19T09:00:00Z" },
  ];
  assert.deepEqual(othersWith([], both, BEN, "w-x").map((one) => one.id), ["w-y"]);
  assert.deepEqual(othersWith([], both, BEN, "w-y").map((one) => one.id), ["w-x"]);
}
