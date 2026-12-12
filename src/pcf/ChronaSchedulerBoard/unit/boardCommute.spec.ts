/**
 * The commute options on the board (SchedulerBoard/boardCommute.ts): the bounds of the day's first trip and trip home,
 * held to the shared cases of packages/chrona-contracts/cases/adapter/commute/bounds.json, the file the plug-in's
 * AdapterCommute is held to (AdapterCommuteTests.cs); the Timeline's segments and the drop check by the same rule; the
 * read's shape; the run Summary's three parts of travel; and the first trip's tooltip name.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { firstTrip, isAllowance, tripHome } from "../SchedulerBoard/boardCommute";
import { RULE_WORDS } from "../SchedulerBoard/boardRuleWords";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";
import { type DayOf, type RouteStop, type TravelTable, dayRoute, planRoute, savedRoute, shiftBoundsOf, travelMisfit } from "../SchedulerBoard/boardTravel";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter", "commute");

interface CommuteCase {
  readonly name: string;
  readonly day: { readonly start: string; readonly end: string };
  readonly allowances?: { readonly startMinutes?: number; readonly endMinutes?: number };
  readonly first?: { readonly start: string; readonly seconds: number; readonly expected: { readonly departs: string; readonly arrives: string; readonly fits: boolean; readonly freeSeconds: number } };
  readonly last?: { readonly end: string; readonly seconds: number; readonly expected: { readonly arrives: string; readonly latest: string; readonly fits: boolean; readonly freeSeconds: number } };
}

const cases = (JSON.parse(readFileSync(join(CASES, "bounds.json"), "utf8")) as { cases: CommuteCase[] }).cases;
assert.ok(cases.length >= 10, "the shared commute cases");
const stamp = (ms: number): string => new Date(ms).toISOString().replace(".000Z", "Z");

// ---------------------------------------------------------------- the shared cases
for (const one of cases) {
  const allowances = { after: one.allowances?.endMinutes ?? 0, before: one.allowances?.startMinutes ?? 0 };
  if (one.first) {
    const trip = firstTrip(Date.parse(one.day.start), allowances.before, one.first.seconds, Date.parse(one.first.start));
    assert.deepEqual([stamp(trip.departs), stamp(trip.arrives), trip.fits, trip.free], [one.first.expected.departs, one.first.expected.arrives, one.first.expected.fits, one.first.expected.freeSeconds], one.name);
  }
  if (one.last) {
    const trip = tripHome(Date.parse(one.day.end), allowances.after, one.last.seconds, Date.parse(one.last.end));
    assert.deepEqual([stamp(trip.arrives), stamp(trip.latest), trip.fits, trip.free], [one.last.expected.arrives, one.last.expected.latest, one.last.expected.fits, one.last.expected.freeSeconds], one.name);
  }
}

// ---------------------------------------------------------------- the read line's shape
for (const good of [undefined, 1, 30, 240]) assert.equal(isAllowance(good), true, String(good));
for (const wrong of [null, 0, 241, 12.5, -1, "30"]) assert.equal(isAllowance(wrong), false, JSON.stringify(wrong));

// ---------------------------------------------------------------- the Timeline and the drop check
const at = (time: string): number => Date.parse(`2026-11-19T${time}:00Z`);
const dayOf: DayOf = (instant) => new Date(instant).toISOString().slice(0, 10);
const home = { latitude: 52.52, longitude: 13.4 };
const site = { latitude: 52.5, longitude: 13.45 };
/** A table of one trip each way, of `minutes`. */
const tableOf = (minutes: number): TravelTable => ({ size: 2, trip: (from, to) => (from === to ? { kind: "trip", seconds: 0 } : { kind: "trip", seconds: minutes * 60 }) });
const ends = { id: "r1", start: home };
const stop = (id: string, from: string, to: string): RouteStop => ({ end: at(to), id, place: site, start: at(from) });
const hours = [{ end: "2026-11-19T17:00:00Z", start: "2026-11-19T09:00:00Z" }];
const off = shiftBoundsOf(hours, dayOf).get("2026-11-19");
const on = shiftBoundsOf(hours, dayOf, { after: 30, before: 30 }).get("2026-11-19");
assert.deepEqual(on, { after: 30, before: 30, end: at("17:00"), start: at("09:00") });
assert.deepEqual(off, { end: at("17:00"), start: at("09:00") }, "off: today's bounds, nothing added");

// Off, a 20 minute first trip leaves at 09:00 and misses a 09:00 stop; on, it leaves at 08:40 and arrives on time.
const offDay = dayRoute(ends, [stop("w1", "09:00", "10:00")], tableOf(20), off);
assert.deepEqual(offDay[0], { first: true, from: at("09:00"), kind: "trip", misfit: { free: 0, needed: 1200 }, resource: "r1", seconds: 1200, to: at("09:20"), toStop: "w1" });
const onDay = dayRoute(ends, [stop("w1", "09:00", "10:00")], tableOf(20), on);
assert.deepEqual(onDay[0], { first: true, from: at("08:40"), kind: "trip", resource: "r1", seconds: 1200, to: at("09:00"), toStop: "w1" });
// A 45 minute first trip leaves at the floor, 08:30, and arrives 15 minutes into the day: it misses a 09:00 stop.
assert.deepEqual(dayRoute(ends, [stop("w1", "09:00", "10:00")], tableOf(45), on)[0], { first: true, from: at("08:30"), kind: "trip", misfit: { free: 1800, needed: 2700 }, resource: "r1", seconds: 2700, to: at("09:15"), toStop: "w1" });
// The trip home: off, home by 17:00; on, by 17:30. A 20 minute trip from a stop ending 17:00 fits only with the option.
const lastOff = dayRoute(ends, [stop("w1", "16:00", "17:00")], tableOf(20), off).find((one) => one.home);
const lastOn = dayRoute(ends, [stop("w1", "16:00", "17:00")], tableOf(20), on).find((one) => one.home);
assert.deepEqual(lastOff?.misfit, { free: 0, needed: 1200 });
assert.equal(lastOn?.misfit, undefined);
assert.deepEqual(dayRoute(ends, [stop("w1", "16:00", "17:00")], tableOf(45), on).find((one) => one.home)?.misfit, { free: 1800, needed: 2700 });

// The drop check: the same bounds.
assert.deepEqual(travelMisfit(stop("w1", "09:00", "10:00"), [], tableOf(20), dayOf, ends, off), { free: 0, needed: 1200, side: "before" });
assert.equal(travelMisfit(stop("w1", "09:00", "10:00"), [], tableOf(20), dayOf, ends, on), undefined);
assert.equal(travelMisfit(stop("w1", "09:15", "10:00"), [], tableOf(45), dayOf, ends, on), undefined);
assert.deepEqual(travelMisfit(stop("w1", "09:10", "10:00"), [], tableOf(45), dayOf, ends, on), { free: 2400, needed: 2700, side: "before" });
assert.equal(travelMisfit(stop("w1", "16:30", "17:00"), [], tableOf(30), dayOf, ends, on), undefined);
assert.deepEqual(travelMisfit(stop("w1", "16:30", "17:00"), [], tableOf(45), dayOf, ends, on), { free: 1800, needed: 2700, side: "after" });
// A stop between two others is judged by the stops beside it, never by the options.
assert.deepEqual(travelMisfit(stop("w2", "10:10", "11:00"), [stop("w1", "09:00", "10:00")], { size: 2, trip: () => ({ kind: "trip", seconds: 900 }) }, dayOf, ends, on), { free: 600, needed: 900, side: "before" });

// The records' saved trips (after Apply) follow the same rule.
const saved: RouteStop = {
  ...stop("w1", "09:00", "10:00"),
  saved: {
    document: { calculatedAt: "2026-11-19T07:00:00Z", location: [52.5, 13.45], method: "plan", multiplier: 1, previousStandstill: "startLocation", previousStandstillLocation: [52.52, 13.4], profile: "car", provider: "chronaosrm", travelTimeFromPreviousStandstill: "PT20M" },
    kind: "document",
  },
};
const fromSaved = savedRoute(ends, [saved], on);
assert.deepEqual([fromSaved[0]?.first, fromSaved[0]?.from, fromSaved[0]?.misfit], [true, at("08:40"), undefined]);

// A plan in review: Timefold's own times leave at 08:40 with the option, and the first trip is named.
const planned = planRoute({ items: [{ arrival: at("09:00"), end: at("10:00"), id: "w1", kind: "visit", seconds: 1200, start: at("09:00") }], resource: "r1", startTime: at("08:30") }, undefined, [stop("w1", "09:00", "10:00")], on);
assert.deepEqual(planned[0], { first: true, from: at("08:40"), kind: "trip", resource: "r1", seconds: 1200, to: at("09:00"), toStop: "w1" });
// The trip home of a plan: judged by the end allowance.
const plannedHome = planRoute({ home: { arrival: at("17:20"), seconds: 1200 }, items: [{ arrival: at("16:00"), end: at("17:00"), id: "w1", kind: "visit", seconds: 0, start: at("16:00") }], resource: "r1", startTime: at("08:30") }, undefined, [stop("w1", "16:00", "17:00")], on);
assert.equal(plannedHome.find((one) => one.home)?.misfit, undefined);

// ---------------------------------------------------------------- words
// The solver's new hard rule is said as the working hours' rule.
assert.equal(RULE_WORDS["Max last visit departure time (hard)"], "sbDropOutsideHours");
assert.equal(englishBoardWords.sbTravelFirst, "Travel from the start location: {travel}, {times}");
assert.deepEqual([englishBoardWords.sbRunTravelFromStart, englishBoardWords.sbRunTravelBetween, englishBoardWords.sbRunTravelHome], ["From the start location", "Between stops", "Home"]);

console.log("boardCommute: ok");
