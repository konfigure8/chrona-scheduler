/**
 * The board's check of a placement (SchedulerBoard/boardPlacement.ts) held to the shared cases of
 * packages/chrona-contracts/cases/adapter/placement, the same files the server's AdapterPlacement is held to
 * (plugins/ChronaCore.Plugins.Tests/AdapterPlacementTests.cs): the board and the server say the same of the same
 * facts. Then the first moment of a day on a clock, and the strict read of a resource's details and of the rules.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type PlacementFacts,
  type PlacementFinding,
  OUTCOMES,
  PLACEMENT_CHECKS,
  PlacementUnread,
  checkPlacement,
  dayStart,
  resourceDetailsOf,
  rulesOf,
  verdictOf,
} from "../SchedulerBoard/boardPlacement";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");

interface Case extends PlacementFacts {
  readonly name: string;
  readonly expect: { readonly verdict: "allow" | "warn" | "block"; readonly findings: readonly PlacementFinding[] };
}

// ---------------------------------------------------------------- every shared case
const files = readdirSync(join(CASES, "placement")).sort();
assert.deepEqual(files, ["daylight-saving.json", "outcomes.json", "rules.json"], "the placement cases the board is held to");
// The check against the break, held to the same cases as AdapterPlacement (Matt 2026-11-23: "Follow the Outside working hours setting").
assert.deepEqual(readdirSync(join(CASES, "placement-break")).sort(), ["rules.json"], "the break's placement cases");
let count = 0;
const seen = new Set<string>();
for (const file of [...files.map((one) => join("placement", one)), join("placement-break", "rules.json")]) {
  const held = JSON.parse(readFileSync(join(CASES, file), "utf8")) as { cases: Case[] };
  assert.ok(held.cases.length > 0, `${file} holds cases`);
  for (const one of held.cases) {
    const found = checkPlacement(one);
    assert.deepEqual(found, one.expect.findings, `${file}: ${one.name}`);
    assert.equal(verdictOf(found), one.expect.verdict, `${file}: ${one.name} (verdict)`);
    // The findings come in the check's own order.
    const order = found.map((finding) => PLACEMENT_CHECKS.indexOf(finding.check));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), `${file}: ${one.name} (order)`);
    found.forEach((finding) => seen.add(finding.check));
    count += 1;
  }
}
assert.ok(count >= 20, `the shared cases are read (${count})`);
// Every check the contract names is met by a case: none of the ten is untested here.
assert.deepEqual([...seen].sort(), [...PLACEMENT_CHECKS].sort(), "each check is found by a shared case");
// What no rule covers has one outcome each, the server's (AdapterPlacement.Outcomes).
assert.deepEqual(OUTCOMES, { doesnt_work_in: "block", excluded_resource: "block", not_ready: "warn", not_works_in: "warn", outside_time_window: "warn", pinned: "block" });

// ---------------------------------------------------------------- overlap: never allowed, at every setting of the rules
for (const rules of [{ availability: "off", skillMismatch: "off", workingHours: "off" }, { availability: "block", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "warn" }] as const) {
  const over = checkPlacement({ end: "2026-11-19T10:30:00Z", resource: { id: "a", otherWork: [{ end: "2026-11-19T10:00:00Z", start: "2026-11-19T09:00:00Z" }], timeZone: "UTC" }, rules, start: "2026-11-19T09:30:00Z", work: {}, worksInUsed: false });
  assert.deepEqual(over, [{ check: "overlap", outcome: "block" }], JSON.stringify(rules));
}

// ---------------------------------------------------------------- overtime at Warn: the scheduler's Overtime up to past the end
const overtime = (end: string, overtimeMinutes: number | undefined, timeZone = "Europe/Berlin"): PlacementFinding[] =>
  checkPlacement({ end, resource: { id: "a", timeZone, workingHours: [{ end: "2026-11-19T16:00:00Z", start: "2026-11-19T07:00:00Z" }] }, rules: { availability: "off", skillMismatch: "off", workingHours: "warn", ...(overtimeMinutes === undefined ? {} : { overtimeMinutes }) }, start: "2026-11-19T15:00:00Z", work: {}, worksInUsed: false });
// 240 minutes: to 20:00 UTC, whatever the resource's clock; past it is refused.
assert.deepEqual(overtime("2026-11-19T20:00:00Z", 240), [{ check: "outside_working_hours", outcome: "warn" }]);
assert.deepEqual(overtime("2026-11-19T20:00:01Z", 240), [{ check: "outside_working_hours", outcome: "block" }]);
assert.deepEqual(overtime("2026-11-19T20:00:00Z", 240, "Australia/Brisbane"), [{ check: "outside_working_hours", outcome: "warn" }]);
// 60 minutes: to 17:00 UTC.
assert.deepEqual(overtime("2026-11-19T17:00:00Z", 60), [{ check: "outside_working_hours", outcome: "warn" }]);
assert.deepEqual(overtime("2026-11-19T17:30:00Z", 60), [{ check: "outside_working_hours", outcome: "block" }]);
assert.deepEqual(overtime("2026-11-19T16:00:00Z", 240), []);
// Warn without the minutes, or with minutes outside 15 to 720, is refused: no value is borrowed (AGENTS.md 0.1).
assert.throws(() => overtime("2026-11-19T17:00:00Z", undefined));
assert.throws(() => overtime("2026-11-19T17:00:00Z", 14));
assert.throws(() => overtime("2026-11-19T17:00:00Z", 721));
assert.throws(() => checkPlacement({ end: "2026-11-19T08:00:00Z", resource: { id: "a", timeZone: "UTC" }, rules: { availability: "off", skillMismatch: "off", workingHours: "off" }, start: "2026-11-19T09:00:00Z", work: {}, worksInUsed: false }));

// ---------------------------------------------------------------- what the read answers, read strictly
assert.deepEqual(rulesOf({ availability: "block", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "warn" }), { availability: "block", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "warn" });
// Overtime up to: required at Warn, in its range; none at Off or Don't allow.
assert.equal(rulesOf({ availability: "block", skillMismatch: "warn", workingHours: "warn" }), undefined);
assert.equal(rulesOf({ availability: "block", overtimeMinutes: 10, skillMismatch: "warn", workingHours: "warn" }), undefined);
assert.equal(rulesOf({ availability: "block", overtimeMinutes: "240", skillMismatch: "warn", workingHours: "warn" }), undefined);
assert.equal(rulesOf({ availability: "block", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "block" }), undefined);
assert.deepEqual(rulesOf({ availability: "block", skillMismatch: "warn", workingHours: "block" }), { availability: "block", skillMismatch: "warn", workingHours: "block" });
// A rule that is missing or not one of the three is no rules: Off is never put in its place.
assert.equal(rulesOf({ availability: "off", skillMismatch: "warn" }), undefined);
assert.equal(rulesOf({ availability: "off", skillMismatch: "allow", workingHours: "warn" }), undefined);
// Not available takes Warn too (Matt 2026-12-10: "Not available should have a warn"); another value is not read.
assert.deepEqual(rulesOf({ availability: "warn", skillMismatch: "block", workingHours: "block" }), { availability: "warn", skillMismatch: "block", workingHours: "block" });
assert.equal(rulesOf({ availability: "strict", skillMismatch: "warn", workingHours: "block" }), undefined);
// Overlap is no setting: an answer that carries one is not the shape the board reads.
assert.equal(rulesOf({ availability: "off", overlap: "off", skillMismatch: "warn", workingHours: "warn" }), undefined);
assert.equal(rulesOf(undefined), undefined);

const saved = JSON.parse(readFileSync(join(CASES, "read-result", "resources-saves.json"), "utf8")) as { resources: { details?: unknown }[] };
for (const resource of saved.resources) {
  if (resource.details !== undefined) {
    // The saved answer's details are read whole: nothing is dropped and nothing is added.
    assert.deepEqual(resourceDetailsOf(resource.details), resource.details);
  }
}
assert.ok(saved.resources.some((resource) => resource.details !== undefined), "the saved answer carries details");
// The read's breaks: a floating break whose minutes are not whole or do not fit its window, a break out of order or with another member, is not read.
for (const breaks of [[{ end: "2026-11-19T14:00:00Z", minutes: 30.5, start: "2026-11-19T12:00:00Z" }], [{ end: "2026-11-19T12:20:00Z", minutes: 30, start: "2026-11-19T12:00:00Z" }], [{ end: "2026-11-19T12:00:00Z", start: "2026-11-19T12:30:00Z" }], [{ end: "2026-11-19T12:30:00Z", kind: "fixed", start: "2026-11-19T12:00:00Z" }]]) {
  assert.throws(() => resourceDetailsOf({ breaks, id: "a", timeZone: "UTC" }), PlacementUnread, JSON.stringify(breaks));
}
assert.deepEqual(resourceDetailsOf({ breaks: [{ end: "2026-11-19T14:00:00Z", minutes: 30, start: "2026-11-19T12:00:00Z" }], id: "a", timeZone: "UTC" }).breaks, [{ end: "2026-11-19T14:00:00Z", minutes: 30, start: "2026-11-19T12:00:00Z" }]);
// The working hours are kept whole (resources-saves.json): the board never plans or allows work over a fixed break. At
// Don't allow such a drop is refused and at Warn it warns, though the hours hold it whole.
const overFixed = (workingHours: "warn" | "block"): PlacementFinding[] =>
  checkPlacement({
    end: "2026-11-19T12:15:00Z",
    resource: { breaks: [{ end: "2026-11-19T12:30:00Z", start: "2026-11-19T12:00:00Z" }], id: "a", timeZone: "UTC", workingHours: [{ end: "2026-11-19T17:00:00Z", start: "2026-11-19T08:00:00Z" }] },
    rules: { availability: "off", skillMismatch: "off", workingHours, ...(workingHours === "warn" ? { overtimeMinutes: 60 } : {}) },
    start: "2026-11-19T11:45:00Z",
    work: {},
    worksInUsed: false,
  });
assert.deepEqual(overFixed("block"), [{ check: "no_room_for_break", outcome: "block" }]);
assert.deepEqual(overFixed("warn"), [{ check: "no_room_for_break", outcome: "warn" }]);
for (const broken of [undefined, {}, { id: "a" }, { id: "a", timeZone: "UTC", skills: [{ skill: "B", from: "soon" }] }, { id: "a", timeZone: "UTC", workingHours: [{ start: "x", end: "y" }] }, { id: "a", timeZone: "UTC", unread: ["mood"] }, { id: "a", noWorksIn: "nowhere", timeZone: "UTC" }]) {
  assert.throws(() => resourceDetailsOf(broken), PlacementUnread, JSON.stringify(broken));
}

console.log("boardPlacement tests passed");
