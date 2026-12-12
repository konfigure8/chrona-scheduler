/**
 * Travel on the timeline and the efficiency bar (SchedulerBoard/boardTravel.ts; brief S17b, Matt 2026-11-20: "2, to
 * scale plus the efficiency bar"): the store's keys of a place, the strict read of the stored table, the segments of a
 * plan (held to the saved plans of packages/chrona-contracts: every trip ends at Timefold's arrival and leaves when the
 * stop before departs, and the legs of a shift add up to its `totalTravelTime`), the segments of records from the
 * stored table (first trip, between, home, a trip that does not fit, a pair not stored, no road, no place), where a
 * segment is drawn and how much of it fits, the drop's travel check, and the efficiency bar's sums.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { readRunPlan } from "../SchedulerBoard/boardProposal";
import { resolveWrites, tableAnswer, updateWrites } from "../SchedulerBoard/boardTravelMove";
import { coverageState } from "../SchedulerBoard/useBoardTravel";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";
import type { ActionAnswer } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import {
  BAR_ACCENT_PX,
  BAR_PADDING_PX,
  LABEL_EDGE_PX,
  MISFIT_MARKER_Z,
  TRAVEL_BADGE_PX,
  TRAVEL_ICON_PX,
  TRAVEL_PAD_PX,
  type DayOf,
  type RouteEnds,
  type RouteStop,
  type TravelSegment,
  type TravelTable,
  adjustedSeconds,
  adjustedTable,
  adjustedTrip,
  clampLabel,
  coordinateKey,
  dayRoute,
  efficiencyOf,
  freeAround,
  isDarkTheme,
  markerPx,
  misfitTitleInset,
  placeKey,
  placeMisfit,
  placeRow,
  placeTrip,
  planRoute,
  planShiftDays,
  planRouteShifts,
  readTravelTable,
  recordRoute,
  recordUse,
  dayTravel,
  needsUpdate,
  routeStops,
  rowSegments,
  sayTrip,
  segmentPlace,
  shiftBoundsOf,
  shiftTimeOf,
  takenBy,
  travelMisfit,
  travelRequest,
  travelTableOf,
  tripsKeepClear,
  visiblePart,
  workDays,
} from "../SchedulerBoard/boardTravel";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases");
const json = <T>(...path: string[]): T => JSON.parse(readFileSync(join(CASES, ...path), "utf8")) as T;

async function main(): Promise<void> {
  // ---------------------------------------------------------------- places: the store's keys
  const rounding = json<{ cases: { coordinate: string; sent: number; key: string }[] }>("travel", "coordinate-rounding.json");
  for (const one of rounding.cases) {
    assert.equal(coordinateKey(Number(one.coordinate)), one.key, `the key of ${one.coordinate}`);
    assert.equal(Number(coordinateKey(Number(one.coordinate))), one.sent, `the number sent for ${one.coordinate}`);
  }
  assert.throws(() => coordinateKey(Number.NaN));
  const a = { latitude: 52.531, longitude: 13.384 };
  const b = { latitude: 52.5200066, longitude: 13.404954 };
  const c = { latitude: 52.49, longitude: 13.42 };
  const home = { latitude: 52.51, longitude: 13.39 };
  // Each place once, as the store keys it: a place that rounds to another is the same place.
  assert.deepEqual(travelRequest([a, b, { latitude: 52.531000004, longitude: 13.384 }, c]).locations, [
    [52.531, 13.384],
    [52.52001, 13.40495],
    [52.49, 13.42],
  ]);

  // ---------------------------------------------------------------- the stored table, read strictly
  const sent = travelRequest([home, a, b, c]).locations;
  const answer = {
    distancesMeters: [
      [0, 3000, 4000, null],
      [3000, 0, 5400, null],
      [4000, 5400, 0, null],
      [null, null, null, 0],
    ],
    durationsSeconds: [
      [0, 600, 900, null],
      [600, 0, 720, null],
      [900, 720, 0, null],
      [null, null, null, 0],
    ],
    locations: sent,
    answeredAt: "2026-11-21T04:04:07Z",
    profile: "car",
    provider: "simplerouting",
    // c to and from home, a and b: not worked out yet, but c to home has no road.
    pairsNotStored: [
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 1],
      [3, 2],
    ],
  };
  const table = travelTableOf(answer, sent);
  assert.ok(table);
  assert.equal(table.size, 4);
  assert.deepEqual(table.source, { answeredAt: "2026-11-21T04:04:07Z", profile: "car", provider: "simplerouting" });
  assert.deepEqual(table.trip(a, b), { kind: "trip", meters: 5400, seconds: 720 });
  assert.deepEqual(table.trip(a, { latitude: 52.5310000001, longitude: 13.384 }), { kind: "trip", meters: 0, seconds: 0 });
  assert.deepEqual(table.trip(a, c), { kind: "notStored" });
  assert.deepEqual(table.trip(c, home), { kind: "noRoad" });
  // A place the board did not send is not stored, never a guess.
  assert.deepEqual(table.trip(a, { latitude: 48.1, longitude: 11.5 }), { kind: "notStored" });
  // A time with no distance is a trip with no length.
  const noMeters = travelTableOf({ ...answer, distancesMeters: answer.distancesMeters.map((row, from) => row.map((one, to) => (from === 1 && to === 2 ? null : one))) }, sent);
  assert.deepEqual(noMeters?.trip(a, b), { kind: "trip", seconds: 720 });
  const replace = (rows: (number | null)[][], from: number, to: number, value: unknown): unknown[][] => rows.map((row, i) => row.map((one, j) => (i === from && j === to ? value : one)));
  for (const broken of [
    null,
    "table",
    { ...answer, locations: sent.slice(1) },
    { ...answer, locations: [sent[1], sent[0], sent[2], sent[3]] },
    { ...answer, locations: [sent[0], sent[0], sent[2], sent[3]] },
    { ...answer, durationsSeconds: answer.durationsSeconds.slice(1) },
    { ...answer, durationsSeconds: replace(answer.durationsSeconds, 1, 2, -5) },
    { ...answer, durationsSeconds: replace(answer.durationsSeconds, 1, 2, 7.5) },
    { ...answer, durationsSeconds: replace(answer.durationsSeconds, 1, 1, 30) },
    { ...answer, distancesMeters: replace(answer.distancesMeters, 0, 3, 50) },
    { ...answer, distancesMeters: replace(answer.distancesMeters, 1, 2, "far") },
    { ...answer, pairsNotStored: undefined },
    { ...answer, pairsNotStored: [[1, 2]] },
    { ...answer, pairsNotStored: [[0, 9]] },
    { ...answer, pairsNotStored: [[2, 2]] },
    // Who answered it, and when: required, in codes the board knows and in whole seconds.
    { ...answer, provider: undefined },
    { ...answer, provider: "osrm" },
    { ...answer, profile: "bike" },
    { ...answer, answeredAt: "2026-11-21T04:04:07.5Z" },
  ]) {
    assert.equal(travelTableOf(broken, sent), undefined, `not a stored table: ${JSON.stringify(broken).slice(0, 120)}`);
  }

  // The read: one POST with the places, the session's token; a refusal, a silence or a broken answer is a failure.
  const session = { apiBaseUrl: "https://api.example.test", limitSeconds: 60, token: "t" };
  const asked: { url: string; method: string; body?: string; headers: Record<string, string> }[] = [];
  const api = (status: number, body: unknown) => async (url: string, init: { method: string; headers: Record<string, string>; body?: string }) => {
    asked.push({ url, ...init });
    return { status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) };
  };
  const read = await readTravelTable(api(200, answer), session, [home, a, b, c, a], 1);
  assert.ok(read.ok);
  assert.deepEqual(read.value.trip(home, a), { kind: "trip", meters: 3000, seconds: 600 });
  assert.equal(asked.length, 1);
  assert.equal(asked[0]?.url, "https://api.example.test/solve/field-service-routing/v1/travel-times");
  assert.equal(asked[0]?.method, "POST");
  assert.equal(asked[0]?.headers.Authorization, "Bearer t");
  assert.deepEqual(JSON.parse(asked[0]?.body ?? "{}"), { locations: sent });
  const refused = await readTravelTable(api(503, { code: "travel_store_unavailable", message: "The store is down." }), session, [home, a], 1);
  assert.ok(!refused.ok && refused.failure.kind === "http" && refused.failure.code === "travel_store_unavailable");
  const garbled = await readTravelTable(api(200, { locations: [] }), session, [home, a], 1);
  assert.ok(!garbled.ok && garbled.failure.kind === "unreadable");
  const silent = await readTravelTable(async () => Promise.reject(new Error("offline")), session, [home, a], 1);
  assert.ok(!silent.ok && silent.failure.kind === "network");
  // The retired source's code is one the board doesn't know: its table is not read.
  assert.equal(travelTableOf({ ...answer, provider: "azuremaps" }, sent), undefined);

  // ---------------------------------------------------------------- the travel time adjustment (travel sources design, "The factor")
  // The shared rounding case, which the solver's read of the table is held to as well: exact decimals, half up. The
  // board sets no extraTime, so its rows are the ones without; a place to itself is the table's own 0.
  const shared = JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "travel", "adjustment", "adjusted-seconds.json"), "utf8")) as {
    cases: { why: string; roadSeconds: number; multiplier: number; extraTime: string; samePlace: boolean; adjustedSeconds: number }[];
  };
  const multiplierOnly = shared.cases.filter((one) => one.extraTime === "PT0S" && !one.samePlace);
  assert.ok(multiplierOnly.length >= 12 && multiplierOnly.some((one) => one.multiplier === 1.13), "the case holds the rows binary floating point gets wrong");
  for (const one of multiplierOnly) {
    assert.equal(adjustedSeconds(one.roadSeconds, one.multiplier), one.adjustedSeconds, one.why);
  }
  assert.equal(Math.round(1.13 * 50), 56, "what a product in binary floating point would say of 56.5");
  for (const bad of [[1.5, 1.25], [-1, 1.25], [600, 0], [600, -1], [600, Number.NaN], [600, 1e-7]] as const) {
    assert.throws(() => adjustedSeconds(bad[0], bad[1]), `${bad[0]} x ${bad[1]} is refused`);
  }
  // A trip with a time is lengthened; its metres, a trip with no time and a place to itself stay as they are.
  assert.deepEqual(adjustedTrip({ kind: "trip", meters: 3000, seconds: 600 }, 1.5), { kind: "trip", meters: 3000, seconds: 900 });
  assert.deepEqual([adjustedTrip({ kind: "noRoad" }, 1.5), adjustedTrip({ kind: "notStored" }, 1.5), adjustedTrip({ kind: "notOnMap" }, 1.5)], [{ kind: "noRoad" }, { kind: "notStored" }, { kind: "notOnMap" }]);
  const longer = adjustedTable(table, 1.5);
  assert.deepEqual(longer.trip(home, a), { kind: "trip", meters: 3000, seconds: 900 });
  assert.deepEqual(longer.trip(a, a), { kind: "trip", meters: 0, seconds: 0 });
  assert.deepEqual([longer.size, longer.source], [table.size, table.source]);
  assert.throws(() => adjustedTable(table, 0));
  // The read lengthens the store's road times by the setup's multiplier, where the board reads them.
  const readLonger = await readTravelTable(api(200, answer), session, [home, a, b, c, a], 1.5);
  assert.ok(readLonger.ok);
  assert.deepEqual(readLonger.value.trip(home, a), { kind: "trip", meters: 3000, seconds: 900 });
  assert.deepEqual(readLonger.value.trip(a, b), { kind: "trip", meters: table.trip(a, b).kind === "trip" ? (table.trip(a, b) as { meters?: number }).meters : undefined, seconds: 1080 });
  // A read refused for places Chrona has no travel for carries what the refusal names (cases/travel/lookup holds the API's answers).
  const coverageCase = (name: string): { status: number; body: unknown } =>
    (JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "travel", "lookup", name), "utf8")) as { response: { status: number; body: unknown } }).response;
  const outsideCase = coverageCase("outside-coverage.json");
  const outsideRead = await readTravelTable(api(outsideCase.status, outsideCase.body), session, [home, a], 1.25);
  assert.ok(!outsideRead.ok && outsideRead.failure.code === "travel_outside_coverage");
  assert.deepEqual(outsideRead.ok ? undefined : outsideRead.failure.parameters, { locations: 1, places: [1] });
  assert.deepEqual(coverageState(outsideRead.ok ? {} : outsideRead.failure, [[home.latitude, home.longitude], [a.latitude, a.longitude]]), { kind: "outside", places: new Set([placeKey(a)]) });
  const mixed = coverageCase("regions-mixed.json");
  assert.deepEqual(coverageState({ code: "travel_regions_mixed", parameters: (mixed.body as { parameters: Record<string, unknown> }).parameters }, []), { kind: "regions", regions: ["eu", "au"] });
  // A list the board can't read, a position it did not send, a region it has no name for: a failed read, never coverage.
  assert.equal(coverageState({ code: "travel_outside_coverage", parameters: { locations: 1 } }, [[1, 2]]), undefined);
  assert.equal(coverageState({ code: "travel_outside_coverage", parameters: { places: [3] } }, [[1, 2]]), undefined);
  assert.equal(coverageState({ code: "travel_regions_mixed", parameters: { regions: ["eu", "mars"] } }, []), undefined);
  assert.equal(coverageState({ code: "travel_store_unavailable" }, []), undefined);

  // One place: no call, every trip to itself.
  const before = asked.length;
  const single = await readTravelTable(api(500, ""), session, [a, a], 1);
  assert.ok(single.ok && single.value.size === 1 && single.value.source === undefined);
  assert.equal(asked.length, before);

  // ---------------------------------------------------------------- the records' route, from the stored table
  const at = (time: string): number => Date.parse(`2026-11-19T${time}:00Z`);
  const dayOf: DayOf = (instant) => new Date(instant).toISOString().slice(0, 10);
  const stop = (id: string, from: string, to: string, place?: { latitude: number; longitude: number }): RouteStop => ({ end: at(to), id, start: at(from), ...(place ? { place } : {}) });
  const ends = { id: "r1", start: home };
  // The records' saved documents as the table's trips: Update travel's rows of empty documents, from the table alone.
  const saveAll = (rowEnds: RouteEnds, stops: readonly RouteStop[]): RouteStop[] => {
    const writes = updateWrites({ dayOf: () => dayOf, inView: () => true, rows: new Map([[rowEnds.id, rowEnds]]), stops: new Map([[rowEnds.id, stops]]) });
    const resolved = resolveWrites(writes, (leg) => tableAnswer(table, leg), 1.25);
    return stops.map((one) => {
      const document = resolved.find((each) => each.work === one.id)?.document;
      return document ? { ...one, saved: { document, kind: "document" as const } } : one;
    });
  };
  const day = dayRoute(ends, [stop("w2", "11:00", "12:00", b), stop("w1", "09:00", "10:00", a)], table);
  assert.deepEqual(day, [
    // From home, ending at the first stop's start.
    { first: true, from: at("08:50"), kind: "trip", meters: 3000, resource: "r1", seconds: 600, to: at("09:00"), toStop: "w1" },
    // Leaves when the first ends, then waits until the next starts.
    { from: at("10:00"), kind: "trip", meters: 5400, resource: "r1", seconds: 720, to: at("10:12"), toStop: "w2" },
    { from: at("10:12"), kind: "wait", resource: "r1", to: at("11:00"), toStop: "w2" },
    // Home after the last stop, the day ending where it starts.
    { from: at("12:00"), home: true, kind: "trip", meters: 4000, resource: "r1", seconds: 900, to: at("12:15") },
  ]);
  // A trip that does not fit before the next stop: drawn in full and marked with its time and the time free.
  const tight = dayRoute({ ...ends, end: a }, [stop("w1", "09:00", "10:00", a), stop("w2", "10:10", "11:00", b)], table);
  assert.deepEqual(tight[1], { from: at("10:00"), kind: "trip", meters: 5400, misfit: { free: 600, needed: 720 }, resource: "r1", seconds: 720, to: at("10:12"), toStop: "w2" });
  assert.equal(tight.some((one) => one.kind === "wait"), false);
  // The trip home to its own end location.
  assert.deepEqual(tight[2], { from: at("11:00"), home: true, kind: "trip", meters: 5400, resource: "r1", seconds: 720, to: at("11:12") });
  // The working day (shiftBoundsOf): a first trip that would leave before it starts, and a trip home that would arrive
  // after it ends, are marked with the time they need and the time free, as a trip between two stops is.
  const bounds = shiftBoundsOf([{ end: "2026-11-19T12:00:00Z", start: "2026-11-19T08:55:00Z" }, { end: "2026-11-19T12:10:00Z", start: "2026-11-19T12:05:00Z" }], dayOf);
  assert.deepEqual([...bounds.entries()], [["2026-11-19", { end: at("12:10"), start: at("08:55") }]]);
  assert.equal(shiftBoundsOf(undefined, dayOf).size, 0);
  const bounded = dayRoute(ends, [stop("w2", "11:00", "12:00", b), stop("w1", "09:00", "10:00", a)], table, bounds.get("2026-11-19"));
  // The first trip leaves when the working day starts (08:55) and arrives at 09:05, after w1 starts: drawn to scale over it.
  assert.deepEqual(bounded[0], { first: true, from: at("08:55"), kind: "trip", meters: 3000, misfit: { free: 300, needed: 600 }, resource: "r1", seconds: 600, to: at("09:05"), toStop: "w1" });
  assert.deepEqual(bounded[3]?.misfit, { free: 600, needed: 900 });
  assert.equal(bounded[1]?.misfit, undefined);
  // Inside the working day: nothing marked; Timefold's itinerary rule: the vehicle leaves its start location when the
  // shift starts, arrives after its travel time, and waits at the visit until the service starts.
  const ruled = dayRoute(ends, [stop("w1", "09:00", "10:00", a)], table, { end: at("18:00"), start: at("08:00") });
  assert.ok(ruled.every((one) => one.misfit === undefined));
  assert.deepEqual(ruled.slice(0, 2), [
    { first: true, from: at("08:00"), kind: "trip", meters: 3000, resource: "r1", seconds: 600, to: at("08:10"), toStop: "w1" },
    { from: at("08:10"), kind: "wait", resource: "r1", to: at("09:00"), toStop: "w1" },
  ]);
  // One rule before and after Apply: the plan's own itinerary for the same route (Timefold's times) draws the same
  // trips and waits as the stored times draw from the records, so the bar's travel and waiting are the same sums.
  const sameRoute = {
    home: { arrival: at("12:15"), meters: 4000, seconds: 900 },
    items: [
      { arrival: at("08:10"), end: at("10:00"), id: "w1", kind: "visit" as const, meters: 3000, seconds: 600, start: at("09:00") },
      { arrival: at("10:12"), end: at("12:00"), id: "w2", kind: "visit" as const, meters: 5400, seconds: 720, start: at("11:00") },
    ],
    resource: "r1",
    startTime: at("08:00"),
  };
  const fromRecords = dayRoute(ends, [stop("w1", "09:00", "10:00", a), stop("w2", "11:00", "12:00", b)], table, { end: at("18:00"), start: at("08:00") });
  assert.deepEqual(planRoute(sameRoute), fromRecords, "the plan's route and the records' route are one drawing");
  // A pinned visit Timefold reaches after its start: the trip is marked in review as the stored times mark it after Apply.
  const lateRoute = { ...sameRoute, items: sameRoute.items.map((item) => (item.id === "w2" ? { ...item, arrival: at("10:12"), start: at("10:10") } : item)) };
  const lateRecords = dayRoute(ends, [stop("w1", "09:00", "10:00", a), stop("w2", "10:10", "12:00", b)], table, { end: at("18:00"), start: at("08:00") });
  assert.deepEqual(planRoute(lateRoute)[2], { from: at("10:00"), kind: "trip", meters: 5400, misfit: { free: 600, needed: 720 }, resource: "r1", seconds: 720, to: at("10:12"), toStop: "w2" });
  assert.deepEqual(planRoute(lateRoute)[2], lateRecords[2]);
  // Two pinned visits back to back (ui-gate 2026-11-21 item A): the board draws w2 at its record's 10:00, right after w1
  // ends, while Timefold starts its service once it arrives (10:12), so the plan's arrival is not after its placement's
  // start. Judged by the times drawn, the trip does not fit: marked as after Apply, its car on the 10:00 boundary.
  const pinned = { ...sameRoute, items: sameRoute.items.map((item) => (item.id === "w2" ? { ...item, arrival: at("10:12"), end: at("11:12"), start: at("10:12") } : item)) };
  const drawnPinned = [stop("w1", "09:00", "10:00", a), stop("w2", "10:00", "11:00", b)];
  const pinnedRecords = dayRoute(ends, [stop("w1", "09:00", "10:00", a), stop("w2", "10:00", "11:00", b)], table, { end: at("18:00"), start: at("08:00") });
  const pinnedReview = planRoute(pinned, undefined, drawnPinned);
  assert.equal(planRoute(pinned).some((one) => one.misfit), false, "by the plan's own start alone it fits");
  assert.deepEqual(pinnedReview[2], { from: at("10:00"), kind: "trip", meters: 5400, misfit: { free: 0, needed: 720 }, resource: "r1", seconds: 720, to: at("10:12"), toStop: "w2" });
  assert.deepEqual(pinnedReview[2], pinnedRecords[2], "review and after Apply mark the same trip");
  assert.equal(pinnedReview.some((one) => one.kind === "wait" && one.toStop === "w2"), false);
  // A plan whose trip would have to leave before the stop before ends as drawn (w1 drawn to 10:05): drawn from 10:05.
  const early = planRoute(pinned, undefined, [stop("w1", "09:00", "10:05", a), stop("w2", "10:12", "11:12", b)]);
  assert.deepEqual(early[2], { from: at("10:05"), kind: "trip", meters: 5400, misfit: { free: 420, needed: 720 }, resource: "r1", seconds: 720, to: at("10:17"), toStop: "w2" });
  // Held work right after a visit: a located fixed break in the plan, which Timefold delays to 10:12 when it arrives,
  // drawn by the board at its record's 10:00. Judged by the times drawn: marked, its trip to the record, as after Apply.
  const heldRoute = { items: [sameRoute.items[0] as (typeof sameRoute.items)[number], { end: at("11:12"), id: "shift-b1", kind: "break" as const, meters: 5400, seconds: 720, start: at("10:12") }], resource: "r1", startTime: at("08:00") };
  const heldReview = planRoute(heldRoute, undefined, [stop("w1", "09:00", "10:00", a), stop("h1", "10:00", "11:00", b)]);
  assert.deepEqual(heldReview[2], { from: at("10:00"), kind: "trip", meters: 5400, misfit: { free: 0, needed: 720 }, resource: "r1", seconds: 720, to: at("10:12"), toStop: "h1" });
  assert.deepEqual(heldReview[2], pinnedRecords[2] && { ...pinnedRecords[2], toStop: "h1" });
  assert.equal(planRoute(heldRoute).some((one) => one.misfit), false, "by the break's own delayed times alone it fits");
  // Drawn where the plan puts it, the plan's own times stand.
  assert.deepEqual(planRoute(sameRoute, undefined, [stop("w1", "09:00", "10:00", a), stop("w2", "11:00", "12:00", b)]), fromRecords);
  const sums = (segments: readonly { kind: string; from: number; to: number; seconds?: number }[]): number[] => [
    segments.filter((one) => one.kind === "trip").reduce((sum, one) => sum + (one.seconds ?? 0), 0),
    segments.filter((one) => one.kind === "wait").reduce((sum, one) => sum + (one.to - one.from) / 1000, 0),
  ];
  assert.deepEqual(sums(fromRecords), [600 + 720 + 900, 50 * 60 + 48 * 60]);
  // A pair not stored, and a pair with no road: the gap says so, with no time.
  const unknown = dayRoute({ id: "r1" }, [stop("w1", "09:00", "10:00", a), stop("w3", "11:00", "12:00", c)], table);
  assert.deepEqual(unknown, [{ from: at("10:00"), kind: "notWorkedOut", resource: "r1", to: at("11:00"), toStop: "w3" }]);
  const noRoad = dayRoute({ id: "r1", end: home }, [stop("w3", "09:00", "10:00", c), stop("w4", "11:00", "12:00", home)], table);
  assert.deepEqual(noRoad, [{ from: at("10:00"), kind: "noRoad", resource: "r1", to: at("11:00"), toStop: "w4" }]);
  // A stop with no place has no trip into or out of it; two stops at one place only wait.
  assert.deepEqual(dayRoute({ id: "r1" }, [stop("w1", "09:00", "10:00", a), stop("w5", "10:30", "11:00"), stop("w6", "12:00", "13:00", b)], table), []);
  assert.deepEqual(dayRoute({ id: "r1" }, [stop("w1", "09:00", "10:00", a), stop("w7", "10:30", "11:00", a)], table), [{ from: at("10:00"), kind: "wait", resource: "r1", to: at("10:30"), toStop: "w7" }]);
  // No ends read: no first trip and no trip home.
  assert.deepEqual(dayRoute({ id: "r1" }, [stop("w1", "09:00", "10:00", a)], table), []);
  // Every day is its own route.
  const twoDays = recordRoute(ends, [stop("w1", "09:00", "10:00", a), { ...stop("w2", "09:00", "10:00", b), end: at("10:00") + 86_400_000, start: at("09:00") + 86_400_000 }], table, dayOf);
  assert.equal(twoDays.filter((one) => one.home).length, 2);
  assert.equal(twoDays.filter((one) => one.kind === "trip" && !one.home).length, 2);

  // ---------------------------------------------------------------- the plan's route, from Timefold's own times
  const caller = (result: string) => async (): Promise<ActionAnswer> => ({ ok: true, outputs: { ResultJson: result }, status: 200 });
  for (const name of ["plan-travel.json", "plan-under-way.json"]) {
    const saved = json<{ runId: string }>("adapter", "prepare-result", name);
    const plan = await readRunPlan(caller(JSON.stringify(saved)), "{s}", saved.runId, true);
    assert.ok(plan.ok, name);
    const rows = new Set(["a0000000-0000-4000-8000-000000000001", "a0000000-0000-4000-8000-000000000002", "a0000000-0000-4000-8000-000000000003"]);
    const shifts = planRouteShifts(plan.value, (resource) => (rows.has(resource) ? resource : undefined));
    assert.equal(shifts.length, plan.value.shifts?.length);
    shifts.forEach((shift, index) => {
      const read = plan.value.shifts?.[index];
      assert.ok(read);
      const segments = planRoute(shift);
      // Every leg of the shift is drawn once: their times add up to its totalTravelTime (work under way's trip is
      // clamped to zero by the timestamps, and the plan carries none for it).
      const legs = segments.filter((one) => one.kind === "trip").reduce((sum, one) => sum + (one.seconds ?? 0), 0);
      assert.equal(legs, read.seconds.totalTravelTime, `${name} shift ${index}: the legs add up to totalTravelTime`);
      // Each trip is to scale, and leaves when the stop before departs (or the shift starts).
      let departure = shift.startTime;
      for (const item of shift.items) {
        const trip = segments.find((one) => one.kind === "trip" && one.toStop === item.id);
        if (trip) {
          assert.equal(trip.to - trip.from, (trip.seconds ?? 0) * 1000);
          assert.equal(trip.from, departure, `${name} ${item.id}: the trip leaves when the stop before departs`);
          if (item.kind === "visit") {
            assert.equal(trip.to, item.arrival, `${name} ${item.id}: the trip ends at Timefold's arrival`);
          }
          const wait = segments.find((one) => one.kind === "wait" && one.toStop === item.id);
          assert.equal(wait ? wait.to : trip.to, item.start, `${name} ${item.id}: the wait ends when the service starts`);
        }
        if (item.kind === "visit" || item.seconds !== undefined) {
          departure = item.end;
        }
      }
      const homeTrip = segments.find((one) => one.home);
      if (homeTrip) {
        assert.equal(homeTrip.from, departure, `${name} shift ${index}: the trip home leaves from the last standstill`);
        assert.equal(homeTrip.to, Date.parse(read.endLocationArrivalTime ?? ""));
      }
      // The efficiency bar in review sums what is drawn: the plan's travel and waiting, as Timefold's metrics sum them.
      const window = { end: shift.startTime + 86_400_000, start: shift.startTime - 86_400_000 };
      // The plan's breaks with no location are no standstill: the waits they overlap are not waiting.
      const gaps = shift.items.filter((item) => item.kind === "break" && item.seconds === undefined).map((item) => ({ end: item.end, start: item.start }));
      const use = recordUse([], segments, gaps, window);
      assert.equal(use.travel, read.seconds.totalTravelTime, `${name} shift ${index}: the bar's travel is totalTravelTime`);
      assert.equal(use.waiting, read.seconds.totalWaitingTime, `${name} shift ${index}: the bar's waiting is totalWaitingTime`);
    });
    // The trip to held work (a located break) is drawn with its own time and length.
    if (name === "plan-travel.json") {
      const first = shifts[0];
      assert.ok(first);
      const toBreak = planRoute(first).find((one) => one.toStop === "r-GVNbhcUboSkS2OjabF9f_w-2026-11-19-b3" && one.kind === "trip");
      assert.deepEqual([toBreak?.seconds, toBreak?.meters, toBreak?.from], [1122, 7374, Date.parse("2026-11-19T13:30:00Z")]);
      assert.deepEqual(planRoute(first).find((one) => one.home), { from: Date.parse("2026-11-19T15:00:00Z"), home: true, kind: "trip", meters: 3814, resource: first.resource, seconds: 609, to: Date.parse("2026-11-19T15:10:09Z") });
    } else {
      // Work under way: pinned at its record's times, the next trip leaving when it ends; its own trip from the
      // stored table where the board holds one, by the itinerary's rule: leaving when the shift starts, marked when it
      // arrives after the work started (a locked record that itself breaks a rule).
      const first = shifts[0];
      assert.ok(first);
      const underWay = first.items[0];
      assert.ok(underWay && underWay.kind === "visit" && underWay.underWay === true);
      const withTrip = planRoute(first, () => ({ trip: { kind: "trip", meters: 3178, seconds: 400 } }));
      const arrives = first.startTime + 400_000;
      assert.deepEqual(withTrip[0], {
        first: true,
        from: first.startTime,
        kind: "trip",
        meters: 3178,
        resource: first.resource,
        seconds: 400,
        to: arrives,
        toStop: underWay.id,
        ...(arrives > underWay.start ? { misfit: { free: Math.max(0, Math.round((underWay.start - first.startTime) / 1000)), needed: 400 } } : {}),
      });
      if (arrives < underWay.start) {
        assert.deepEqual(withTrip[1], { from: arrives, kind: "wait", resource: first.resource, to: underWay.start, toStop: underWay.id });
      }
      // The same under way item, in a shift that starts in time for it: the trip, then the wait until it started.
      const early = planRoute({ ...first, items: [underWay], startTime: underWay.start - 3_600_000 }, () => ({ trip: { kind: "trip", seconds: 400 } }));
      assert.deepEqual(early.slice(0, 2), [
        { first: true, from: underWay.start - 3_600_000, kind: "trip", resource: first.resource, seconds: 400, to: underWay.start - 3_200_000, toStop: underWay.id },
        { from: underWay.start - 3_200_000, kind: "wait", resource: first.resource, to: underWay.start, toStop: underWay.id },
      ]);
      // No trip stored to it: the gap before it is marked not worked out, never left blank.
      assert.deepEqual(planRoute({ ...first, items: [underWay], startTime: underWay.start - 3_600_000 }, () => ({ trip: { kind: "notStored" } })).filter((one) => one.toStop === underWay.id), [
        { from: underWay.start - 3_600_000, kind: "notWorkedOut", resource: first.resource, to: underWay.start, toStop: underWay.id },
      ]);
    }
  }

  // ---------------------------------------------------------------- where a segment is drawn, its car and its label
  const window = { end: at("18:00"), start: at("06:00") };
  const offset = (instant: number): number => ((instant - window.start) / 3_600_000) * 100;
  // The line is to scale, cut at the dates drawn; one outside them is not drawn.
  assert.deepEqual(segmentPlace({ from: at("10:00"), to: at("10:15") }, window, offset), { left: 400, right: 425 });
  assert.deepEqual(segmentPlace({ from: at("05:00"), to: at("07:00") }, window, offset), { left: 0, right: 100 });
  assert.equal(segmentPlace({ from: at("04:00"), to: at("05:00") }, window, offset), undefined);
  // The free stretch around a trip: from the item before to the item after; the row's edges where there is none.
  const items = [{ left: 100, right: 200 }, { left: 300, right: 400 }, { left: 402, right: 500 }];
  assert.deepEqual(freeAround({ left: 200, right: 210 }, items, 1000), { left: 200, right: 300 });
  assert.deepEqual(freeAround({ left: 40, right: 100 }, items, 1000), { left: 0, right: 100 });
  assert.deepEqual(freeAround({ left: 500, right: 520 }, items, 1000), { left: 500, right: 1000 });
  // A trip that does not fit, drawn over the next item: its join is the item's end.
  assert.deepEqual(freeAround({ left: 350, right: 420 }, items, 1000), { left: 400, right: 400 });
  const labelPx = 70;
  // A short trip (8 px, a 5-minute drive at the board's zoom) still shows the car on the line, centred in the free
  // stretch where the trip itself is too short, and its label under it, over the wait that follows.
  const short = placeTrip({ left: 200, right: 208 }, { left: 200, right: 300 }, labelPx);
  assert.equal(short.marker, "full");
  assert.equal(short.x, 200 + TRAVEL_PAD_PX + TRAVEL_ICON_PX / 2);
  assert.equal(short.labelLeft, 200 + TRAVEL_PAD_PX, "the label slides along the free stretch, never over the item before");
  // A long trip: the car on its middle, the label centred under it.
  assert.deepEqual(placeTrip({ left: 200, right: 300 }, { left: 200, right: 300 }, labelPx), { labelLeft: 250 - labelPx / 2, marker: "full", x: 250 });
  // At the free stretch's end (a trip ending at the next item): the label stays clear of that item too.
  const late = placeTrip({ left: 290, right: 300 }, { left: 200, right: 300 }, labelPx);
  assert.equal(late.x, 300 - TRAVEL_PAD_PX - TRAVEL_ICON_PX / 2);
  assert.equal((late.labelLeft ?? 0) + labelPx, 300 - TRAVEL_PAD_PX);
  // Room for the car but not the label: the car alone, the label in the tooltip.
  assert.deepEqual(placeTrip({ left: 200, right: 210 }, { left: 200, right: 240 }, labelPx), { marker: "full", x: 200 + TRAVEL_PAD_PX + TRAVEL_ICON_PX / 2 });
  // A free stretch narrower than the car and its 4 px clearance: the compact car on top of the items, in the middle of
  // the free stretch; narrower than the compact car: at the join.
  assert.deepEqual(placeTrip({ left: 200, right: 210 }, { left: 200, right: 220 }, labelPx), { marker: "join", x: 200 + TRAVEL_BADGE_PX / 2 });
  assert.deepEqual(placeTrip({ left: 200, right: 204 }, { left: 200, right: 206 }, labelPx), { marker: "join", x: 203 });
  assert.deepEqual(placeTrip({ left: 400, right: 420 }, { left: 400, right: 400 }, labelPx), { marker: "join", x: 400 });
  assert.equal(markerPx("join"), TRAVEL_BADGE_PX);
  assert.equal(markerPx("misfit"), TRAVEL_ICON_PX);
  // The car on the line never sits over a work item, and keeps 4 px clear of it; a compact car stays inside a free
  // stretch that holds it.
  for (const [left, right, freeLeft, freeRight] of [[0, 3, 0, 30], [95, 100, 0, 100], [200, 400, 220, 260], [230, 236, 228, 246]] as const) {
    const placed = placeTrip({ left, right }, { left: freeLeft, right: freeRight }, labelPx);
    const half = markerPx(placed.marker) / 2;
    const pad = placed.marker === "full" ? TRAVEL_PAD_PX : 0;
    assert.ok(placed.x - half >= freeLeft + pad && placed.x + half <= freeRight - pad, `the marker inside ${freeLeft}-${freeRight}`);
  }

  // A trip that does not fit (ui-gate 2026-11-20 item 1): its car centred where the stop it runs into starts, its label
  // under it; placed first, so the trip after the short item moves past it, never within 4 px of it.
  // Its label starts in the stop past the car (ui-gate 2026-11-21 item B), clear of the stop's leading stripe.
  const misfit = placeMisfit(200, 90);
  assert.deepEqual(misfit, { labelLeft: 200 + TRAVEL_ICON_PX / 2 + TRAVEL_PAD_PX, marker: "misfit", x: 200 });
  const row = placeRow(
    [
      { labelPx: 60, place: { left: 205, right: 230 } },
      { labelPx: 90, misfitAt: 200, place: { left: 200, right: 215 } },
    ],
    [{ left: 100, right: 200 }, { left: 200, right: 205 }],
    1000,
  );
  assert.deepEqual(row[1], { labelLeft: 214, marker: "misfit", x: 200 });
  const after = row[0];
  assert.ok(after && after.marker === "full");
  assert.ok(after.x - TRAVEL_ICON_PX / 2 >= 200 + TRAVEL_ICON_PX / 2 + TRAVEL_PAD_PX, "the other car keeps clear of the misfit's");
  assert.equal(after.labelLeft, undefined, "its label would touch the misfit's: it gives it up");
  // Two trips that do not fit side by side: the second car moves past the first, never onto it.
  const two = placeRow(
    [
      { labelPx: 90, misfitAt: 300, place: { left: 290, right: 310 } },
      { labelPx: 90, misfitAt: 305, place: { left: 300, right: 330 } },
    ],
    [],
    1000,
  );
  assert.ok((two[1]?.x ?? 0) - (two[0]?.x ?? 0) >= TRAVEL_ICON_PX + TRAVEL_PAD_PX);
  assert.equal(two[1]?.labelLeft, undefined);
  // A compact car at a join that would touch another moves past it, on top of the items.
  const joined = placeTrip({ left: 400, right: 420 }, { left: 400, right: 400 }, labelPx, { labels: [], markers: [{ left: 390, right: 410 }] });
  assert.deepEqual(joined, { marker: "join", x: 410 + TRAVEL_PAD_PX + TRAVEL_BADGE_PX / 2 });
  // Two trips in one free stretch (to a located break and on from it): the second car goes past the first, and a label
  // that would overlap the first one's is left to the tooltip.
  const firstTrip = placeTrip({ left: 200, right: 210 }, { left: 200, right: 400 }, labelPx);
  const taken = takenBy(firstTrip, labelPx);
  const second = placeTrip({ left: 212, right: 220 }, { left: 200, right: 400 }, labelPx, { labels: taken.label ? [taken.label] : [], markers: [taken.marker] });
  assert.equal(second.marker, "full");
  assert.ok(second.x - TRAVEL_ICON_PX / 2 >= taken.marker.right, "the second car after the first");
  assert.equal(second.labelLeft, undefined);
  // Every label inside the canvas in view (ui-gate 2026-11-21 item C): LABEL_EDGE_PX clear of the row-header divider and
  // of the scroll edge, left-aligned under its car when the centred place would cross the left edge, right-aligned at
  // the right; none where the view is narrower than the label.
  const view = { left: 0, right: 600 };
  assert.equal(clampLabel(-10, 40, 100, 10, view), 30, "left-aligned under the car");
  assert.equal(clampLabel(-60, 5, 130, 10, view), LABEL_EDGE_PX, "a car at the edge: the label at the margin");
  assert.equal(clampLabel(560, 590, 80, 10, view), 600 - LABEL_EDGE_PX - 80, "right-aligned at the scroll edge");
  assert.equal(clampLabel(540, 580, 60, 10, view), 530, "right-aligned under the car");
  assert.equal(clampLabel(200, 250, 100, 10, view), 200, "inside: as placed");
  assert.equal(clampLabel(200, 250, 100, 10), 200, "no view measured: as placed");
  assert.equal(clampLabel(0, 10, 100, 10, { left: 0, right: 100 }), undefined, "no room in view");
  // A car out of view: its label is never pulled to the edge, and is left to the tooltip where it would be cut.
  assert.equal(clampLabel(-200, -150, 100, 10, view), -200, "wholly out of view: as placed");
  assert.equal(clampLabel(-40, -5, 70, 10, view), undefined, "its car out of view and the label cut: none");
  assert.equal(clampLabel(580, 620, 80, 10, view), undefined);
  // Scrolled: the view starts at 1000, and a misfit's car there keeps its label in view.
  const edgeMisfit = placeMisfit(1790, 120, undefined, { left: 1000, right: 1800 });
  assert.equal(edgeMisfit.labelLeft, 1800 - LABEL_EDGE_PX - 120, "at the scroll edge: kept in view");
  const inViewMisfit = placeMisfit(1300, 120, undefined, { left: 1000, right: 1800 });
  assert.equal(inViewMisfit.labelLeft, 1314);
  // A trip's label clamped into view must still sit in its free stretch; if it can't, the tooltip carries it.
  const clamped = placeTrip({ left: 0, right: 60 }, { left: 0, right: 200 }, labelPx, undefined, { left: 0, right: 600 });
  assert.ok(clamped.labelLeft !== undefined && clamped.labelLeft >= LABEL_EDGE_PX);
  const outside = placeTrip({ left: 990, right: 1010 }, { left: 960, right: 1040 }, 60, undefined, { left: 1000, right: 1600 });
  assert.equal(outside.labelLeft, undefined, "pushed into view it would leave its free stretch");

  // The theme's mode, from its own background (ui-gate 2026-11-21 item E): Fluent's dark and light backgrounds.
  assert.equal(isDarkTheme("#292929"), true);
  assert.equal(isDarkTheme("#ffffff"), false);
  assert.equal(isDarkTheme("#fff"), false);
  assert.equal(isDarkTheme("rgb(41, 41, 41)"), true);
  assert.equal(isDarkTheme(undefined), false);

  // ---------------------------------------------------------------- words
  // The label joins the time and the distance as Matt's concept does; each is said as the result card says it.
  const words = { ...englishBoardWords, hoverHours: "{hours} h", hoverHoursMinutes: "{hours} h {minutes} min" };
  const nbsp = (said: string): string => said.replace(/ /g, " ");
  assert.equal(sayTrip(1080, 12_000, words), `${nbsp("18 min")} · 12 km`);
  assert.equal(sayTrip(1122, 7374, words, new Intl.NumberFormat("de").format), `${nbsp("19 min")} · 7,4 km`);
  assert.equal(sayTrip(4500, 81_400, words), `${nbsp("1 h 15 min")} · 81 km`);
  assert.equal(sayTrip(300, undefined, words), nbsp("5 min"));

  // ---------------------------------------------------------------- the drop's travel check
  const others = [stop("w1", "09:00", "10:00", a), stop("w2", "12:00", "13:00", b)];
  // 10:05 to 11:00 at b: the trip from a needs 12 min, 5 min free.
  assert.deepEqual(travelMisfit(stop("x", "10:05", "11:00", b), others, table, dayOf), { free: 300, needed: 720, side: "before" });
  // 10:30 to 11:55 at a: from a fits (same place); to b at 12:00 needs 12 min, 5 min free.
  assert.deepEqual(travelMisfit(stop("x", "10:30", "11:55", a), others, table, dayOf), { free: 300, needed: 720, side: "after" });
  // Room both ways: nothing.
  assert.equal(travelMisfit(stop("x", "10:15", "11:45", b), others, table, dayOf), undefined);
  // A pair not stored, no road, no place, or another day: never a misfit.
  assert.equal(travelMisfit(stop("x", "10:01", "11:00", c), others, table, dayOf), undefined);
  assert.equal(travelMisfit(stop("x", "10:01", "11:00"), others, table, dayOf), undefined);
  assert.equal(travelMisfit({ ...stop("x", "10:01", "11:00", b), end: at("11:00") + 86_400_000, start: at("10:01") + 86_400_000 }, others, table, dayOf), undefined);
  // The day's first stop: the trip from the start location must fit after the working day starts; the last stop: the
  // trip home must fit before it ends. No working day read, or no location: nothing is checked.
  const workDay = { end: at("17:00"), start: at("08:00") };
  assert.deepEqual(travelMisfit(stop("x", "08:05", "08:30", a), others, table, dayOf, ends, workDay), { free: 300, needed: 600, side: "before" });
  assert.equal(travelMisfit(stop("x", "08:15", "08:30", a), others, table, dayOf, ends, workDay), undefined);
  assert.deepEqual(travelMisfit(stop("x", "16:00", "16:55", a), others, table, dayOf, ends, workDay), { free: 300, needed: 600, side: "after" });
  assert.deepEqual(travelMisfit(stop("x", "16:00", "16:55", b), others, table, dayOf, { ...ends, end: a }, workDay), { free: 300, needed: 720, side: "after" });
  assert.equal(travelMisfit(stop("x", "08:05", "08:30", a), others, table, dayOf, ends), undefined);
  assert.equal(travelMisfit(stop("x", "08:05", "08:30", a), others, table, dayOf, { id: "r1" }, workDay), undefined);
  // The item itself among the others (a move on its own row) is not its own neighbour.
  assert.equal(travelMisfit(stop("w2", "10:15", "11:15", b), others, table, dayOf), undefined);

  // ---------------------------------------------------------------- the efficiency bar after Apply
  const hours = [
    { end: "2026-11-19T12:00:00Z", start: "2026-11-19T08:00:00Z" },
    { end: "2026-11-19T17:00:00Z", start: "2026-11-19T13:00:00Z" },
    { end: "2026-11-20T17:00:00Z", start: "2026-11-20T08:00:00Z" },
  ];
  const oneDay = { end: Date.parse("2026-11-20T00:00:00Z"), start: Date.parse("2026-11-19T00:00:00Z") };
  const lunch = { end: Date.parse("2026-11-19T13:00:00Z"), start: Date.parse("2026-11-19T12:00:00Z") };
  assert.deepEqual(shiftTimeOf(hours, oneDay, dayOf), { breaks: 3600, gaps: [lunch], seconds: 9 * 3600 });
  assert.deepEqual(shiftTimeOf(hours, { ...oneDay, end: oneDay.end + 86_400_000 }, dayOf), { breaks: 3600, gaps: [lunch], seconds: 18 * 3600 });
  assert.equal(shiftTimeOf(undefined, oneDay, dayOf), undefined);
  // The days with work alone (workDays): an idle day is left out, so it does not swamp the bar; none named, every day.
  const twoDayWindow = { ...oneDay, end: oneDay.end + 86_400_000 };
  const worked = workDays([stop("w1", "09:00", "10:00", a)], twoDayWindow, dayOf);
  assert.deepEqual([...worked], ["2026-11-19"]);
  assert.deepEqual(shiftTimeOf(hours, twoDayWindow, dayOf, worked), { breaks: 3600, gaps: [lunch], seconds: 9 * 3600 });
  assert.deepEqual(shiftTimeOf(hours, twoDayWindow, dayOf, new Set()), { breaks: 3600, gaps: [lunch], seconds: 18 * 3600 });
  assert.deepEqual([...workDays([stop("w1", "09:00", "10:00", a)], { end: at("08:00"), start: at("06:00") }, dayOf)], []);
  const use = recordUse([stop("w1", "09:00", "10:00", a), stop("w2", "11:00", "12:00", b)], day, [lunch], oneDay);
  assert.deepEqual(use, { breaks: 3600, service: 7200, travel: 600 + 720 + 900, waiting: 48 * 60 });
  // A wait across a break: the break's time is no waiting, as Timefold's totalWaitingTime leaves it out.
  assert.equal(recordUse([], [{ from: at("11:30"), kind: "wait", resource: "r1", to: at("13:30") }], [lunch], oneDay).waiting, 3600);
  const bar = efficiencyOf(use, 9 * 3600);
  assert.deepEqual(bar.parts.map((one) => one.part), ["service", "travel", "waiting", "breaks", "unused"]);
  assert.equal(bar.total, 9 * 3600);
  assert.equal(bar.parts[4]?.seconds, 9 * 3600 - 7200 - 2220 - 2880 - 3600);
  // Over the shift (overtime): no unused time, never below zero; no shift time known: no unused part.
  assert.equal(efficiencyOf(use, 3600).parts[4]?.seconds, 0);
  assert.deepEqual(efficiencyOf(use, undefined).parts.map((one) => one.part), ["service", "travel", "waiting", "breaks"]);

  // ---------------------------------------------------------------- every row: the plan where it keeps, else the stored times
  {
    const shift = { home: { arrival: at("12:15"), seconds: 900 }, items: [{ arrival: at("09:00"), end: at("10:00"), id: "w1", kind: "visit" as const, seconds: 600, start: at("09:30") }], resource: "r1", startTime: at("08:00") };
    const rows = [ends, { id: "r2", start: home }, { id: "r3" }];
    const rowStops = new Map([["r1", saveAll(ends, [stop("w1", "09:30", "10:00", a)])], ["r2", saveAll({ id: "r2", start: home }, [stop("w8", "09:00", "10:00", a), stop("w9", "11:00", "12:00", b)])]]);
    const both = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [shift] }, rows, stops: rowStops, table });
    // r1 from the plan: its trip ends at Timefold's arrival, then waits; the trip home leaves when its last stop ends.
    assert.deepEqual(both.get("r1")?.map((one) => [one.kind, one.from, one.to]), [["trip", at("08:50"), at("09:00")], ["wait", at("09:00"), at("09:30")], ["trip", at("10:00"), at("10:15")]]);
    // r2 from its saved documents; r3 has no stops and no shift: nothing.
    assert.equal(both.get("r2")?.filter((one) => one.kind === "trip").length, 3);
    assert.equal(both.has("r3"), false);
    // A day the planner changed is drawn from the saved documents instead.
    const changed = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => false, shifts: [shift] }, rows, stops: rowStops, table });
    assert.deepEqual(changed.get("r1")?.map((one) => [one.kind, one.from, one.to]), [["trip", at("09:20"), at("09:30")], ["trip", at("10:00"), at("10:10")]]);
    // No table (a failed read): every day drawn as before, from the plan in review and the saved documents.
    const noTable = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [shift] }, rows, stops: rowStops });
    assert.deepEqual([...noTable.keys()], ["r1", "r2"]);
    assert.deepEqual(noTable.get("r2"), both.get("r2"));
  }

  // ---------------------------------------------------------------- a night's shift, sent with its real start
  {
    // A night shift from 22:00 on the 19th to 06:00 on the 20th, and the next night's from 22:00 on the 20th. A run
    // starting at 01:00 on the 20th sends the shift with its real start, 22:00 on the 19th (models.md, The freeze): its
    // stops, trips and located break all lie on the 20th, so they are drawn there, from the plan, once.
    const t = (day: string, time: string): number => Date.parse(`2026-11-${day}T${time}:00Z`);
    const nights = new Map([["r1", new Map([["2026-11-19", { end: t("20", "06:00"), start: t("19", "22:00") }], ["2026-11-20", { end: t("21", "06:00"), start: t("20", "22:00") }]])]]);
    const nightStop = (id: string, day: string, from: string, to: string, place: { latitude: number; longitude: number }): RouteStop => ({ end: t(day, to), id, place, start: t(day, from) });
    const cutRun = {
      home: { arrival: t("20", "05:15"), seconds: 900 },
      items: [
        { arrival: t("20", "01:10"), end: t("20", "02:30"), id: "n1", kind: "visit" as const, seconds: 600, start: t("20", "01:30") },
        { arrival: t("20", "02:42"), end: t("20", "04:00"), id: "n2", kind: "visit" as const, seconds: 720, start: t("20", "03:00") },
        { end: t("20", "05:00"), id: "r1-2026-11-19-b1", kind: "break" as const, seconds: 900, start: t("20", "04:30") },
      ],
      resource: "r1",
      startTime: t("19", "22:00"),
    };
    const nightStops = new Map([["r1", saveAll(ends, [nightStop("n1", "20", "01:30", "02:30", a), nightStop("n2", "20", "03:00", "04:00", b), nightStop("held", "20", "04:30", "05:00", c)])]]);
    assert.deepEqual(planShiftDays(cutRun, dayOf), ["2026-11-20"], "the days of its items, not of its real start");
    const drawn = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [cutRun] }, rows: [ends], shifts: nights, stops: nightStops, table }).get("r1") ?? [];
    assert.deepEqual(drawn.map((one) => [one.kind, one.from, one.to, one.toStop ?? (one.home ? "home" : "")]), [
      ["trip", t("20", "01:00"), t("20", "01:10"), "n1"],
      ["wait", t("20", "01:10"), t("20", "01:30"), "n1"],
      ["trip", t("20", "02:30"), t("20", "02:42"), "n2"],
      ["wait", t("20", "02:42"), t("20", "03:00"), "n2"],
      ["trip", t("20", "04:00"), t("20", "04:15"), "held"],
      ["wait", t("20", "04:15"), t("20", "04:30"), "held"],
      ["trip", t("20", "05:00"), t("20", "05:15"), "home"],
    ], "the plan's trips, the located break's among them, once: never the saved ones beside them");
    // Day on the 20th draws every one; Day on the 19th none; Week holds each once.
    const offset = (instant: number): number => (instant - t("16", "00:00")) / 60_000;
    const placed = (window: { start: number; end: number }): number => drawn.filter((one) => segmentPlace(one, window, offset) !== undefined).length;
    assert.equal(placed({ end: t("21", "00:00"), start: t("20", "00:00") }), drawn.length);
    assert.equal(placed({ end: t("20", "00:00"), start: t("19", "00:00") }), 0);
    assert.equal(placed({ end: t("23", "00:00"), start: t("16", "00:00") }), drawn.length);
    // The first trip's working day is the night it belongs to (its real start's), never the next night's.
    const late = { ...cutRun, items: [{ end: t("20", "02:30"), id: "n1", kind: "visit" as const, start: t("20", "01:30"), underWay: true as const }, ...cutRun.items.slice(1)] };
    const underWay = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [late] }, rows: [ends], shifts: nights, stops: nightStops, table }).get("r1") ?? [];
    assert.ok(underWay.every((one) => one.from >= t("19", "22:00") && one.to <= t("20", "06:00")), "inside the night of the 19th");

    // The same night run before midnight: its stops lie on both days, and the shift is drawn on both, from the plan, once.
    const whole = {
      home: { arrival: t("20", "02:45"), seconds: 900 },
      items: [
        { arrival: t("19", "23:10"), end: t("20", "00:30"), id: "n1", kind: "visit" as const, seconds: 600, start: t("19", "23:30") },
        { arrival: t("20", "00:42"), end: t("20", "02:30"), id: "n2", kind: "visit" as const, seconds: 720, start: t("20", "01:00") },
      ],
      resource: "r1",
      startTime: t("19", "22:00"),
    };
    const wholeStops = new Map([["r1", saveAll(ends, [{ end: t("20", "00:30"), id: "n1", place: a, start: t("19", "23:30") }, nightStop("n2", "20", "01:00", "02:30", b)])]]);
    assert.deepEqual(planShiftDays(whole, dayOf), ["2026-11-19", "2026-11-20"]);
    const both = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [whole] }, rows: [ends], shifts: nights, stops: wholeStops, table }).get("r1") ?? [];
    assert.deepEqual(both.map((one) => [one.kind, one.from, one.to]), [
      ["trip", t("19", "23:00"), t("19", "23:10")],
      ["wait", t("19", "23:10"), t("19", "23:30")],
      ["trip", t("20", "00:30"), t("20", "00:42")],
      ["wait", t("20", "00:42"), t("20", "01:00")],
      ["trip", t("20", "02:30"), t("20", "02:45")],
    ]);
    // A change on either day draws both from the saved trips: the night is one shift.
    const changedNight = rowSegments({ dayOf: () => dayOf, plan: { keeps: (_row, day) => day !== "2026-11-20", shifts: [whole] }, rows: [ends], shifts: nights, stops: wholeStops, table }).get("r1") ?? [];
    const saved = rowSegments({ dayOf: () => dayOf, rows: [ends], shifts: nights, stops: wholeStops, table }).get("r1") ?? [];
    assert.ok(saved.length > 0);
    assert.deepEqual(changedNight, saved, "drawn as after Apply, from the saved trips");
  }

  // ---------------------------------------------------------------- review: pinned work the run leaves out, and work under way after it
  {
    // r1's day as drawn: wA, pinned and done before the plan's vehicle shift starts, so the run leaves it out and the
    // plan answers no trip to it; then wB, work under way at the shift's start. Working day 08:00 to 17:00.
    const workday = new Map([["r1", new Map([["2026-11-19", { end: at("17:00"), start: at("08:00") }]])]]);
    const underWayShift = { items: [{ end: at("10:00"), id: "wB", kind: "visit" as const, start: at("09:00"), underWay: true as const }], resource: "r1", startTime: at("09:00") };
    const reviewOf = (first: { latitude: number; longitude: number }): TravelSegment[] =>
      rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [underWayShift] }, rows: [ends], shifts: workday, stops: new Map([["r1", [stop("wA", "08:10", "08:40", first), stop("wB", "09:00", "10:00", b)]]]), table }).get("r1") ?? [];
    const review = reviewOf(a);
    // The trip into the work the run leaves out is not worked out: the gap before it is marked, never left blank.
    assert.deepEqual(review.filter((one) => one.toStop === "wA"), [{ from: at("08:00"), kind: "notWorkedOut", resource: "r1", to: at("08:10"), toStop: "wA" }]);
    // The trip to work under way leaves the stop drawn before it (wA, at a), when it ends: a to b, never the start place's.
    assert.deepEqual(review.filter((one) => one.toStop === "wB"), [
      { from: at("08:40"), kind: "trip", meters: 5400, resource: "r1", seconds: 720, to: at("08:52"), toStop: "wB" },
      { from: at("08:52"), kind: "wait", resource: "r1", to: at("09:00"), toStop: "wB" },
    ]);
    // Pinned work after the shift ends, left out too: the gap to it is marked, the plan's trip home (from w1) is not the
    // one driven, so it is not drawn, and the trip home after the left-out work is marked as on a load.
    const lateShift = { home: { arrival: at("10:15"), meters: 4000, seconds: 900 }, items: [{ arrival: at("09:00"), end: at("10:00"), id: "w1", kind: "visit" as const, meters: 3000, seconds: 600, start: at("09:00") }], resource: "r1", startTime: at("08:00") };
    const late = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [lateShift] }, rows: [ends], shifts: new Map([["r1", new Map([["2026-11-19", { end: at("18:00"), start: at("08:00") }]])]]), stops: new Map([["r1", [stop("w1", "09:00", "10:00", a), stop("wL", "16:30", "17:30", b)]]]), table }).get("r1");
    assert.deepEqual(late?.map((one) => [one.kind, one.from, one.to, one.toStop ?? (one.home ? "home" : "")]), [
      ["trip", at("08:50"), at("09:00"), "w1"],
      ["notWorkedOut", at("10:00"), at("16:30"), "wL"],
      ["notWorkedOut", at("17:30"), at("18:00"), "home"],
    ]);
    // That trip not stored (c to b): the gap before the work under way is marked too.
    assert.deepEqual(reviewOf(c).filter((one) => one.toStop === "wB"), [{ from: at("08:40"), kind: "notWorkedOut", resource: "r1", to: at("09:00"), toStop: "wB" }]);
  }

  // ---------------------------------------------------------------- held work at a location no road reaches
  {
    // r1's day: w1 at a, then wH, held work at c, which the run named as on no road: it went to the solver as a fixed
    // break with no location, so the plan holds it as a break with no trip, and the trip to w2 runs from w1.
    const iso = (time: string): string => `2026-11-19T${time}:00Z`;
    const ready = "ready" as const;
    const [first, held, second] = [
      { details: { location: a }, end: iso("10:00"), id: "{W1}", resource: "{R1}", start: iso("09:00"), status: ready },
      { details: { location: c }, end: iso("11:30"), id: "{WH}", resource: "{R1}", start: iso("10:30"), status: ready },
      { details: { location: b }, end: iso("13:00"), id: "{W2}", resource: "{R1}", start: iso("12:00"), status: ready },
    ] as const;
    const work = [first, held, second];
    // The cause: read as any work with a location, wH is a stop with a place. Named as on no road, it has none, as
    // held work with no location has none; the rest keep theirs. Work a run leaves out has none either.
    const asRead = routeStops(work, { multiplier: 1.25 });
    const named = routeStops(work, { multiplier: 1.25, noRoad: new Set(["wh"]) });
    assert.deepEqual(asRead.get("r1")?.map((one) => [one.id, one.place]), [["w1", a], ["wh", c], ["w2", b]]);
    assert.deepEqual(named.get("r1")?.map((one) => [one.id, one.place]), [["w1", a], ["wh", undefined], ["w2", b]]);
    assert.deepEqual(named.get("r1")?.map((one) => [one.start, one.end, one.saved]), [[at("09:00"), at("10:00"), { kind: "empty" }], [at("10:30"), at("11:30"), { kind: "empty" }], [at("12:00"), at("13:00"), { kind: "empty" }]]);
    assert.equal(routeStops([{ ...first, status: "notReady" as const }], { multiplier: 1.25 }).get("r1")?.[0]?.place, undefined);
    assert.equal(routeStops([{ ...first, resource: undefined }, { ...held, resourceLeftOut: true as const }, { ...second, start: undefined }], { multiplier: 1.25 }).size, 0);
    // A session's mark stays on an empty document.
    assert.equal(routeStops(work, { marks: new Map([["w2", "noRoad" as const]]), multiplier: 1.25 }).get("r1")?.[2]?.mark, "noRoad");

    const workday = new Map([["r1", new Map([["2026-11-19", { end: at("17:00"), start: at("08:00") }]])]]);
    const planned = {
      home: { arrival: at("13:15"), meters: 4000, seconds: 900 },
      items: [
        { arrival: at("09:00"), end: at("10:00"), id: "w1", kind: "visit" as const, meters: 3000, seconds: 600, start: at("09:00") },
        { end: at("11:30"), id: "v1-2026-11-19-b1", kind: "break" as const, start: at("10:30") },
        { arrival: at("11:42"), end: at("13:00"), id: "w2", kind: "visit" as const, meters: 5400, seconds: 720, start: at("12:00") },
      ],
      resource: "r1",
      startTime: at("08:00"),
    };
    const reviewOf = (stops: Map<string, RouteStop[]>): TravelSegment[] => rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [planned] }, rows: [ends], shifts: workday, stops, table }).get("r1") ?? [];
    // In review, read with its place: the plan answers no trip to it, so the gap before its card was marked not worked out.
    assert.deepEqual(reviewOf(asRead).filter((one) => one.toStop === "wh"), [{ from: at("10:00"), kind: "notWorkedOut", resource: "r1", to: at("10:30"), toStop: "wh" }]);
    // With no place: no line leads to its card, and the plan's trip runs from w1 to w2 as the plan has it, then home.
    const review = reviewOf(named);
    assert.deepEqual(review.filter((one) => one.toStop === "wh"), []);
    assert.equal(review.some((one) => one.kind !== "trip" && one.kind !== "wait"), false);
    assert.deepEqual(review.filter((one) => one.toStop === "w2"), [
      { from: at("11:30"), kind: "trip", meters: 5400, resource: "r1", seconds: 720, to: at("11:42"), toStop: "w2" },
      { from: at("11:42"), kind: "wait", resource: "r1", to: at("12:00"), toStop: "w2" },
    ]);
    assert.deepEqual(review.filter((one) => one.home), [{ from: at("13:00"), home: true, kind: "trip", meters: 4000, resource: "r1", seconds: 900, to: at("13:15") }]);
    // Held work on no road as the day's last stop: the plan's trip home leaves w1, the stop before it, and stays drawn.
    const lastHeld = { home: { arrival: at("10:15"), meters: 4000, seconds: 900 }, items: planned.items.slice(0, 2), resource: "r1", startTime: at("08:00") };
    const lastOf = (stops: Map<string, RouteStop[]>): TravelSegment[] =>
      rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [lastHeld] }, rows: [ends], shifts: workday, stops: new Map([["r1", (stops.get("r1") ?? []).slice(0, 2)]]), table }).get("r1") ?? [];
    assert.deepEqual(lastOf(asRead).filter((one) => one.toStop === "wh" || one.home).map((one) => [one.kind, one.from, one.to]), [["notWorkedOut", at("10:00"), at("10:30")], ["notWorkedOut", at("11:30"), at("17:00")]]);
    assert.deepEqual(lastOf(named).filter((one) => one.toStop === "wh" || one.home), [{ from: at("10:00"), home: true, kind: "trip", meters: 4000, resource: "r1", seconds: 900, to: at("10:15") }]);

    // After Apply the plug-in has emptied wH's travel column and saved w2's trip from w1 (AdapterPlanTravel.Of). Read
    // with its place, wH's empty column drew as a trip not worked out, w2's trip as out of date, and both asked for
    // Update travel. With no place it has no trip into or out of it, and nothing there asks for Update travel.
    const [saved1, saved2] = saveAll(ends, [stop("w1", "09:00", "10:00", a), stop("w2", "12:00", "13:00", b)]) as [RouteStop, RouteStop];
    const appliedOf = (held: RouteStop): { segments: TravelSegment[]; asks: string[] } => {
      const stops = [saved1, { ...held, saved: { kind: "empty" as const } }, saved2];
      return {
        asks: dayTravel(ends, stops).filter((one) => needsUpdate(one.state)).map((one) => one.stop.id),
        segments: rowSegments({ dayOf: () => dayOf, rows: [ends], shifts: workday, stops: new Map([["r1", stops]]) }).get("r1") ?? [],
      };
    };
    const before = appliedOf(stop("wh", "10:30", "11:30", c));
    assert.deepEqual(before.segments.filter((one) => one.toStop === "wh").map((one) => one.kind), ["notWorkedOut"]);
    assert.equal(before.segments.some((one) => one.toStop === "w2" && one.stale === true), true);
    assert.deepEqual(before.asks, ["wh", "w2"]);
    const after = appliedOf(stop("wh", "10:30", "11:30"));
    assert.deepEqual(after.segments.filter((one) => one.toStop === "wh"), []);
    assert.equal(after.segments.some((one) => one.kind !== "trip" && one.kind !== "wait"), false);
    assert.equal(after.segments.some((one) => one.stale === true), false);
    assert.deepEqual(after.asks, []);
    // The stop after it follows the saved route's rule for a stop with no place before it (dayTravel, "none"): no trip
    // can be saved to it there, so its saved trip from w1 and its trip home are not drawn, as after held work with no
    // location. Only the day's first trip is.
    assert.deepEqual(dayTravel(ends, [saved1, stop("wh", "10:30", "11:30"), saved2]).map((one) => one.state.kind), ["trip", "none", "none"]);
    assert.deepEqual(after.segments.map((one) => one.toStop ?? "home"), ["w1", "w1"].slice(0, after.segments.length));
    assert.equal(after.segments.some((one) => one.home === true || one.toStop === "w2"), false);
  }

  // ---------------------------------------------------------------- the display leftovers (brief S17d)
  {
    // 1. The trip home that arrives after the working day ends: marked in review as after Apply, from the times drawn.
    const workday = new Map([["r1", new Map([["2026-11-19", { end: at("12:10"), start: at("08:00") }]])]]);
    const drawnStops = new Map([["r1", [stop("w1", "09:00", "10:00", a), stop("w2", "11:00", "12:00", b)]]]);
    const review = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [sameRoute] }, rows: [ends], shifts: workday, stops: drawnStops, table });
    const applied = rowSegments({ dayOf: () => dayOf, rows: [ends], shifts: workday, stops: new Map([["r1", saveAll(ends, drawnStops.get("r1") ?? [])]]) });
    const homeOf = (segments: Map<string, readonly TravelSegment[]>): unknown => {
      const found = segments.get("r1")?.find((one) => one.home);
      if (!found) return undefined;
      const { source: _source, ...drawn } = found;
      return drawn;
    };
    assert.deepEqual(homeOf(applied), { from: at("12:00"), home: true, kind: "trip", meters: 4000, misfit: { free: 600, needed: 900 }, resource: "r1", seconds: 900, to: at("12:15") });
    assert.deepEqual(homeOf(review), homeOf(applied), "review marks the trip home as after Apply");
    // Inside the working day: marked neither way.
    const longDay = new Map([["r1", new Map([["2026-11-19", { end: at("18:00"), start: at("08:00") }]])]]);
    assert.equal((homeOf(rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [sameRoute] }, rows: [ends], shifts: longDay, stops: drawnStops, table })) as { misfit?: unknown }).misfit, undefined);

    // 2. A misfit's "{time} · doesn't fit" stays inside its stop: past the stop's end it is left to the tooltip.
    assert.deepEqual(placeRow([{ labelPx: 90, misfitAt: 200, misfitRoom: 260, place: { left: 190, right: 215 } }], [{ left: 200, right: 260 }], 1000)[0], { marker: "misfit", x: 200 });
    assert.deepEqual(placeRow([{ labelPx: 90, misfitAt: 200, misfitRoom: 400, place: { left: 190, right: 215 } }], [{ left: 200, right: 400 }], 1000)[0], { labelLeft: 214, marker: "misfit", x: 200 });
    assert.equal(placeMisfit(200, 90, undefined, undefined, 214 + 90 + TRAVEL_PAD_PX).labelLeft, 214, "exactly room for it");

    // 3. A misfit's car stays above a drag's drop preview (the timeline's `.chrona-sched__preview`).
    const css = readFileSync(join(__dirname, "..", "..", "..", "..", "..", "packages", "scheduler-ui", "src", "styles.css"), "utf8");
    const previewZ = Number(/\.chrona-sched__preview \{[^}]*z-index:\s*(\d+)/.exec(css)?.[1]);
    assert.ok(Number.isInteger(previewZ), "the preview's z-index is read");
    assert.ok(MISFIT_MARKER_Z > previewZ, "the misfit's car is drawn over the drop preview");

    // 4. Every car inside the timeline in view, never under the resource name column; none for a trip out of view.
    const scrolled = { left: 1000, right: 1800 };
    const kept = placeRow(
      [
        { labelPx: 60, place: { left: 960, right: 1004 } },
        { labelPx: 90, misfitAt: 1002, place: { left: 990, right: 1010 } },
        { labelPx: 60, place: { left: 500, right: 560 } },
        { labelPx: 60, place: { left: 1795, right: 1810 } },
      ],
      [{ left: 1002, right: 1100 }, { left: 1798, right: 1900 }],
      4000,
      scrolled,
    );
    for (const one of [kept[0], kept[1], kept[3]]) {
      assert.ok(one, "a trip in view keeps its car");
      const half = markerPx(one.marker) / 2;
      assert.ok(one.x - half >= scrolled.left && one.x + half <= scrolled.right, `the car at ${one.x} inside the view`);
    }
    assert.equal(kept[2], undefined, "a trip wholly out of view draws no car");
    // Unscrolled, at the window's start: the car clear of the name column too.
    const atStart = placeRow([{ labelPx: 60, place: { left: 0, right: 3 } }], [{ left: 3, right: 100 }], 1000, { left: 0, right: 800 })[0];
    assert.ok(atStart && atStart.x - markerPx(atStart.marker) / 2 >= 0);
    // A misfit's line, drawn over the items, is cut at the canvas in view, so it never paints over the name column.
    assert.deepEqual(visiblePart({ left: 990, right: 1030 }, scrolled), { left: 1000, right: 1030 });
    assert.equal(visiblePart({ left: 900, right: 990 }, scrolled), undefined);
    assert.deepEqual(visiblePart({ left: 900, right: 990 }), { left: 900, right: 990 });
  }

  // ---------------------------------------------------------------- the display leftovers, round 2 (brief S17d)
  {
    // 1. The plan leaves for home later than the last stop ends as drawn (Timefold's endLocationArrivalTime 12 min on):
    // in review the trip home leaves when the stop ends as drawn, as after Apply, and is judged from that time.
    const lateHome = { ...sameRoute, home: { arrival: at("12:27"), meters: 4000, seconds: 900 } };
    const drawnStops = new Map([["r1", [stop("w1", "09:00", "10:00", a), stop("w2", "11:00", "12:00", b)]]]);
    for (const end of ["12:10", "18:00"]) {
      const workday = new Map([["r1", new Map([["2026-11-19", { end: at(end), start: at("08:00") }]])]]);
      const homeOf = (segments: Map<string, readonly TravelSegment[]>): unknown => {
        const found = segments.get("r1")?.find((one) => one.home);
        if (!found) return undefined;
        const { source: _source, ...drawn } = found;
        return drawn;
      };
      const review = homeOf(rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [lateHome] }, rows: [ends], shifts: workday, stops: drawnStops, table }));
      const applied = homeOf(rowSegments({ dayOf: () => dayOf, rows: [ends], shifts: workday, stops: new Map([["r1", saveAll(ends, drawnStops.get("r1") ?? [])]]) }));
      assert.deepEqual(review, applied, `the trip home in review drawn where it is after Apply (day ending ${end})`);
      assert.equal((review as { from?: number }).from, at("12:00"));
    }

    // 2. A misfit's car kept inside its stop (clamped at the canvas in view): the stop's title starts 4 px past the car.
    // The sample (Chloe, WO-1018): the stop starts 2 px right of the canvas in view; its car, kept in view, sits on the
    // stop's stripe; placed by placeRow as the board places it.
    const view = { left: 1000, right: 1800 };
    const into = { left: 1002, right: 1100 };
    const [car] = placeRow([{ labelPx: 90, misfitAt: into.left, misfitRoom: into.right, place: { left: 990, right: 1010 } }], [into], 4000, view);
    assert.ok(car && car.marker === "misfit" && car.x - TRAVEL_ICON_PX / 2 < into.left + BAR_ACCENT_PX, "the car covers the stop's stripe");
    const inset = misfitTitleInset(car.x, into.left, into);
    assert.equal(inset, car.x + TRAVEL_ICON_PX / 2 + TRAVEL_PAD_PX - into.left - BAR_ACCENT_PX, "the title starts 4 px past the car");
    assert.ok(inset !== undefined && inset > BAR_PADDING_PX);
    // Further in (moved past another car): the same rule.
    assert.equal(misfitTitleInset(1040, into.left, into), 1040 + TRAVEL_ICON_PX / 2 + TRAVEL_PAD_PX - into.left - BAR_ACCENT_PX);
    // Unclamped, the car straddles the stop's start as placed: the stop as it is.
    assert.equal(misfitTitleInset(into.left, into.left, into), undefined);
    // Not on the stop: nothing.
    assert.equal(misfitTitleInset(1200, into.left, into), undefined);

    // 3. A drag's drop label beside its preview covered the trip out of it: the trips the row draws, the one out of the
    // preview and the one home after it, are stretches the label keeps clear of, each at least its car's room.
    const preview = stop("x", "10:15", "10:45", b);
    const dragged = dayRoute(ends, [stop("w1", "09:00", "10:00", a), preview, stop("w2", "12:00", "13:00", a)], table);
    const pxOf = (from: number, to: number) => segmentPlace({ from, to }, window, offset);
    const clear = tripsKeepClear(dragged, pxOf);
    const out = dragged.find((one) => one.kind === "trip" && one.toStop === "w2");
    assert.ok(out && out.from === preview.end, "the trip out of the preview is drawn");
    assert.deepEqual(clear.find((one) => one.left === offset(preview.end)), { left: offset(preview.end), right: Math.max(offset(preview.end + 720_000), offset(preview.end) + TRAVEL_ICON_PX + 2 * TRAVEL_PAD_PX) });
    assert.equal(clear.length, dragged.filter((one) => one.kind === "trip").length, "every trip, never a wait");
    // A short trip keeps its car's room; a misfit's car is kept clear where it is centred.
    assert.deepEqual(tripsKeepClear([{ from: at("10:00"), kind: "trip", resource: "r1", seconds: 60, to: at("10:01") }], pxOf), [{ left: 400, right: 400 + TRAVEL_ICON_PX + 2 * TRAVEL_PAD_PX }]);
    const late = tripsKeepClear([{ from: at("10:00"), kind: "trip", misfit: { free: 300, needed: 720 }, resource: "r1", seconds: 720, to: at("10:12") }], pxOf);
    assert.deepEqual(late[1], { left: offset(at("10:05")) - TRAVEL_ICON_PX / 2 - TRAVEL_PAD_PX, right: offset(at("10:05")) + TRAVEL_ICON_PX / 2 + TRAVEL_PAD_PX });
  }

  // A table the board holds stands for every trip (a drag redraws from it, with no call).
  const held: TravelTable = table;
  const moved = dayRoute(ends, [stop("w1", "09:00", "10:00", a), stop("w2", "10:30", "11:30", b)], held);
  assert.equal(moved.find((one) => one.toStop === "w2" && one.kind === "wait")?.to, at("10:30"));
  assert.equal(placeKey(a), "52.53100,13.38400");

  console.log("boardTravel.spec: passed");
}

main().catch((cause: unknown) => {
  console.error(cause);
  process.exit(1);
});
