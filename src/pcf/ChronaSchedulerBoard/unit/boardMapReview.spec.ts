/**
 * Review on the map (SchedulerBoard/boardMapReview.ts; brief S17, "The map: design", "Review: before and proposed",
 * part M4): the two stop lists of a row's day (before the run, as proposed), what left a row and what joined it, the
 * sums of each side's trips, and the comparison. Cases: an unchanged row, moved work, work gained, work lost, a dropped
 * change, and a day before the run whose trips were never worked out.
 */
import assert from "node:assert/strict";

import { mapRoutes, type MapRoute, NO_FOCUS } from "../SchedulerBoard/boardMapPanel";
import {
  BEFORE_SLOT,
  beforeDay,
  compare,
  type DaySide,
  isBeforeKey,
  movedWork,
  notWorkedOut,
  placesAt,
  plannedRoute,
  REVIEW_OPENS,
  reviewDraws,
  reviewShowOffered,
  savedDayTravel,
  savingSaid,
} from "../SchedulerBoard/boardMapReview";
import { linesSummary, routeRuns } from "../SchedulerBoard/boardRoadLines";
import { planRoute, type PlanRouteShift, type RouteEnds, type RouteStop, rowSegments, type Trip, underWayTrips } from "../SchedulerBoard/boardTravel";
import { START_LOCATION, type TravelDocument } from "../SchedulerBoard/boardTravelDocument";

const DAY = "2026-11-23";
const at = (hour: number, minute = 0): number => Date.UTC(2026, 10, 23, hour, minute);
const dayOf = (instant: number): string => new Date(instant).toISOString().slice(0, 10);
const HOME = { latitude: 52.5, longitude: 13.4 };
const place = (index: number): { latitude: number; longitude: number } => ({ latitude: 52.5 + index / 100, longitude: 13.4 + index / 100 });
type Placed = { id: string; place: { latitude: number; longitude: number } };
/** A saved trip as a move or a run saves it: from the stop before (or the start), `minutes` long, 600 m a minute; the trip home where given. */
const saved = (stop: Placed, before: Placed | undefined, minutes: number, home?: number): RouteStop["saved"] => {
  const from = before ? before.place : HOME;
  const document: TravelDocument = {
    calculatedAt: "2026-11-22T08:00:00Z",
    location: [stop.place.latitude, stop.place.longitude],
    method: "plan",
    multiplier: 1.25,
    previousStandstill: before ? before.id : START_LOCATION,
    previousStandstillLocation: [from.latitude, from.longitude],
    profile: "car",
    provider: "simplerouting",
    travelDistanceMetersFromPreviousStandstill: minutes * 600,
    travelTimeFromPreviousStandstill: `PT${minutes}M`,
    ...(home === undefined ? {} : { endLocation: [HOME.latitude, HOME.longitude] as const, travelDistanceFromLastVisitToEndLocationMeters: home * 600, travelTimeFromLastVisitToEndLocation: `PT${home}M` }),
  };
  return { document, kind: "document" };
};

// The day before the run. Anna: A then B. Ben: E. Dana: G, a row the run leaves as it is. Erik: H, never worked out.
const A = { end: at(9), id: "wo-a", place: place(1), start: at(8) };
const B = { end: at(11), id: "wo-b", place: place(2), start: at(10) };
const E = { end: at(10), id: "wo-e", place: place(3), start: at(9) };
const F = { end: at(13), id: "wo-f", place: place(4), start: at(12) };
const G = { end: at(15), id: "wo-g", place: place(5), start: at(14) };
const H = { end: at(15), id: "wo-h", place: place(6), start: at(14) };
const ends = new Map<string, RouteEnds>(["anna", "ben", "dana", "erik"].map((id) => [id, { id, start: HOME }]));
const ROWS = ["anna", "ben", "dana", "erik"];
const rowDay = (): ((instant: number) => string) => dayOf;
const routesOf = (stops: ReadonlyMap<string, readonly RouteStop[]>): MapRoute[] => mapRoutes({ day: DAY, dayOf: rowDay, ends, rows: ROWS, stops });
const beforeStops = new Map<string, readonly RouteStop[]>([
  ["anna", [{ ...A, saved: saved(A, undefined, 18) }, { ...B, saved: saved(B, A, 12, 20) }]],
  ["ben", [{ ...E, saved: saved(E, undefined, 20, 25) }]],
  ["dana", [{ ...G, saved: saved(G, undefined, 30, 30) }]],
  ["erik", [{ ...H, saved: { kind: "empty" } }]],
]);
const before = routesOf(beforeStops);

// ---------------------------------------------------------------- the day before the run: its saved trips, summed
const side = (route: MapRoute | undefined): DaySide => ({ stops: route?.stops.length ?? 0, travel: route ? savedDayTravel(route) : { homes: 0, kind: "unknown", to: [] } });
const beforeSides = new Map(before.map((route) => [route.row, side(route)]));
assert.deepEqual(beforeSides.get("anna"), { stops: 2, travel: { kind: "known", meters: (18 + 12 + 20) * 600, seconds: (18 + 12 + 20) * 60 } }, "each trip to a stop and the trip home");
assert.deepEqual(beforeSides.get("ben"), { stops: 1, travel: { kind: "known", meters: 45 * 600, seconds: 45 * 60 } });
// Before not worked out: an empty travel column leaves the day with no total, never a part of it.
assert.deepEqual(beforeSides.get("erik"), { stops: 1, travel: { homes: 0, kind: "unknown", to: ["wo-h"] } }, "the trip to H is named");
// A trip out of date (another stop before it than the document says) is no figure either.
const stale = routesOf(new Map([["anna", [{ ...B, saved: saved(B, A, 12, 20) }]]]))[0];
assert.equal(stale && savedDayTravel(stale).kind, "unknown", "a saved trip from another stop is out of date");
// A missing trip home, and a stop with no place, leave the day not worked out.
const noHome = routesOf(new Map([["anna", [{ ...A, saved: saved(A, undefined, 18) }]]]))[0];
assert.deepEqual(noHome && savedDayTravel(noHome), { homes: 1, kind: "unknown", to: [] }, "the last stop's document holds no trip home");
const unplaced = routesOf(new Map([["anna", [{ end: at(9), id: "wo-x", start: at(8) }]]]))[0];
assert.equal(unplaced && savedDayTravel(unplaced).kind, "unknown", "a stop with no place: no trip to it is known");
// A day with no stops has no travel, and it is known.
assert.deepEqual(savedDayTravel({ stops: [] }), { kind: "known", meters: 0, seconds: 0 });

// ---------------------------------------------------------------- the plan: B moves from Anna to Ben, F (no resource) joins Anna, E is taken off
const proposedStops = new Map<string, readonly RouteStop[]>([
  ["anna", [{ ...A, saved: saved(A, undefined, 18) }, { ...F, saved: { kind: "empty" } }]],
  ["ben", [{ ...B, end: at(12), saved: saved(B, A, 12, 20), start: at(11) }]],
  ["dana", [{ ...G, saved: saved(G, undefined, 30, 30) }]],
  ["erik", [{ ...H, saved: { kind: "empty" } }]],
]);
const proposed = routesOf(proposedStops);
const moves = movedWork({ before, beforeAt: placesAt(beforeStops, rowDay), day: DAY, proposed, proposedAt: placesAt(proposedStops, rowDay) });
// Moved work: B leaves Anna for Ben, and joins Ben from Anna.
assert.deepEqual(moves.leaving.get("wo-b"), { day: DAY, row: "ben" });
assert.deepEqual(moves.joining.get("wo-b"), { day: DAY, row: "anna" });
// Work gained: F had no resource.
assert.equal(moves.joining.has("wo-f"), true);
assert.equal(moves.joining.get("wo-f"), undefined, "F comes from no resource");
// Work lost: E is taken off Ben, to no resource.
assert.equal(moves.leaving.has("wo-e"), true);
assert.equal(moves.leaving.get("wo-e"), undefined, "E goes to no resource");
// An unchanged row: nothing leaves or joins A, G or H.
for (const id of ["wo-a", "wo-g", "wo-h"]) {
  assert.equal(moves.leaving.has(id) || moves.joining.has(id), false, `${id} stays where it was`);
}
assert.deepEqual([...moves.leaving.keys()].sort(), ["wo-b", "wo-e"]);
assert.deepEqual([...moves.joining.keys()].sort(), ["wo-b", "wo-f"]);
// Moved to another day: the day says so.
const nextDay = new Map<string, readonly RouteStop[]>([...proposedStops, ["ben", [{ ...B, end: Date.UTC(2026, 10, 24, 12), saved: saved(B, A, 12, 20), start: Date.UTC(2026, 10, 24, 11) }]]]);
assert.deepEqual(movedWork({ before, beforeAt: placesAt(beforeStops, rowDay), day: DAY, proposed: routesOf(nextDay), proposedAt: placesAt(nextDay, rowDay) }).leaving.get("wo-b"), { day: "2026-11-24", row: "ben" });

// ---------------------------------------------------------------- the plan's own trips, where the planner keeps the day as planned
const annaShift: PlanRouteShift = {
  home: { arrival: at(13, 25), meters: 25 * 600, seconds: 25 * 60 },
  items: [
    { arrival: at(8), end: at(9), id: "wo-a", kind: "visit", meters: 18 * 600, seconds: 18 * 60, start: at(8) },
    { arrival: at(11, 45), end: at(13), id: "wo-f", kind: "visit", meters: 15 * 600, seconds: 15 * 60, start: at(12) },
  ],
  resource: "anna",
  startTime: at(7, 30),
};
const notStored = (): { trip: Trip } => ({ trip: { kind: "notStored" } });
const annaProposed = proposed[0] as MapRoute;
const planned = plannedRoute(annaProposed, [annaShift], proposedStops.get("anna") ?? [], notStored);
// The sum is the trips the Timeline draws from the plan for that day, the trip home among them.
const drawnTrips = planRoute(annaShift, notStored, proposedStops.get("anna") ?? []).filter((segment) => segment.kind === "trip");
assert.deepEqual(planned.travel, { kind: "known", meters: drawnTrips.reduce((sum, one) => sum + (one.meters ?? 0), 0), seconds: drawnTrips.reduce((sum, one) => sum + (one.seconds ?? 0), 0) });
assert.deepEqual(planned.travel, { kind: "known", meters: (18 + 15 + 25) * 600, seconds: (18 + 15 + 25) * 60 });
assert.deepEqual(planned.route.travel, { meters: (18 + 15 + 25) * 600, seconds: (18 + 15 + 25) * 60 }, "the start place's tooltip says the same day");
// Each stop carries the plan's trip to it; the last also the trip home. Not the record's saved trip: F has none.
assert.deepEqual(planned.route.stops.map((stop) => stop.travel), [
  { kind: "planned", trip: { meters: 18 * 600, seconds: 18 * 60 } },
  { home: { meters: 25 * 600, seconds: 25 * 60 }, kind: "planned", trip: { meters: 15 * 600, seconds: 15 * 60 } },
]);
assert.deepEqual(savedDayTravel(planned.route), planned.travel, "the stops' trips add up to the day");
// A visit the plan answers no trip for: the day is not worked out.
const tripless: PlanRouteShift = { ...annaShift, items: [annaShift.items[0] as PlanRouteShift["items"][number], { end: at(13), id: "wo-f", kind: "visit", start: at(12) }] };
assert.deepEqual(plannedRoute(annaProposed, [tripless], proposedStops.get("anna") ?? [], notStored).travel, { homes: 0, kind: "unknown", to: ["wo-f"] });
// A stop of the day the plan does not hold (pinned work the run left out): no trip into it is known.
assert.deepEqual(plannedRoute(annaProposed, [{ ...annaShift, items: [annaShift.items[1] as PlanRouteShift["items"][number]] }], proposedStops.get("anna") ?? [], notStored).travel, { homes: 0, kind: "unknown", to: ["wo-a"] });
// Work under way: its trip is the stored table's, from where the day starts; with none stored, not worked out.
const underWay: PlanRouteShift = { ...annaShift, items: [{ end: at(9), id: "wo-a", kind: "visit", start: at(8), underWay: true }, annaShift.items[1] as PlanRouteShift["items"][number]] };
assert.equal(plannedRoute(annaProposed, [underWay], proposedStops.get("anna") ?? [], notStored).travel.kind, "unknown");
const stored = (): { trip: Trip } => ({ trip: { kind: "trip", meters: 9000, seconds: 900 } });
assert.deepEqual(plannedRoute(annaProposed, [underWay], proposedStops.get("anna") ?? [], stored).travel, { kind: "known", meters: 9000 + (15 + 25) * 600, seconds: 900 + (15 + 25) * 60 });
// Work under way after pinned work the run leaves out (A, done before the shift): its trip is the table's from A, the
// stop drawn before it, never from the start place; the trip into A is not worked out, and the card names it.
{
  const table = { size: 3, trip: (from: { latitude: number; longitude: number }, to: { latitude: number; longitude: number }): Trip => (from === A.place && to === F.place ? { kind: "trip", meters: 6000, seconds: 600 } : from === HOME && to === F.place ? { kind: "trip", meters: 30000, seconds: 2400 } : { kind: "notStored" }) };
  const fUnderWay: PlanRouteShift = { items: [{ end: at(13), id: "wo-f", kind: "visit", start: at(12), underWay: true }], resource: "anna", startTime: at(12) };
  const trips = underWayTrips(ends.get("anna"), proposedStops.get("anna") ?? [], table, dayOf);
  assert.deepEqual(trips("wo-f"), { leaves: at(9), trip: { kind: "trip", meters: 6000, seconds: 600 } });
  const afterLeftOut = plannedRoute(annaProposed, [fUnderWay], proposedStops.get("anna") ?? [], trips);
  assert.deepEqual(afterLeftOut.route.stops.map((stop) => stop.travel), [{ kind: "missing", last: false }, { kind: "planned", trip: { meters: 6000, seconds: 600 } }]);
  assert.deepEqual(afterLeftOut.travel, { homes: 0, kind: "unknown", to: ["wo-a"] });
  // The Timeline marks the same trip the card names: the gap into A, and the trip to F from A.
  const drawn = rowSegments({ dayOf: () => dayOf, plan: { keeps: () => true, shifts: [fUnderWay] }, rows: [ends.get("anna") as RouteEnds], shifts: new Map([["anna", new Map([[DAY, { end: at(17), start: at(7) }]])]]), stops: proposedStops, table }).get("anna") ?? [];
  assert.deepEqual(drawn.filter((one) => one.toStop === "wo-a").map((one) => one.kind), ["notWorkedOut"]);
  assert.deepEqual(drawn.filter((one) => one.toStop === "wo-f" && one.kind === "trip").map((one) => [one.from, one.seconds]), [[at(9), 600]]);
}
// A located break of no time (the same place as the stop before) is a trip all the same: the card counts it as the Timeline draws it.
{
  const sameSpot: PlanRouteShift = { items: [{ end: at(9), id: "wo-a", kind: "visit", meters: 18 * 600, seconds: 18 * 60, arrival: at(8), start: at(8) }, { end: at(13), id: "break-f", kind: "break", meters: 0, seconds: 0, start: at(12) }], resource: "anna", startTime: at(7, 30) };
  assert.deepEqual(plannedRoute(annaProposed, [sameSpot], proposedStops.get("anna") ?? [], notStored).route.stops.map((stop) => stop.travel.kind), ["planned", "planned"]);
}

// ---------------------------------------------------------------- the comparison
const benShift: PlanRouteShift = {
  home: { arrival: at(12, 20), meters: 20 * 600, seconds: 20 * 60 },
  items: [{ arrival: at(10, 50), end: at(12), id: "wo-b", kind: "visit", meters: 10 * 600, seconds: 10 * 60, start: at(11) }],
  resource: "ben",
  startTime: at(7, 30),
};
const benPlanned = plannedRoute(proposed[1] as MapRoute, [benShift], proposedStops.get("ben") ?? [], notStored);
const proposedSides = new Map<string, DaySide>([
  ["anna", { stops: 2, travel: planned.travel }],
  ["ben", { stops: 1, travel: benPlanned.travel }],
  ["dana", side(proposed[2])],
  ["erik", side(proposed[3])],
]);
// An unchanged row: the same trips before and as proposed, so no saving.
const dana = compare(["dana"], beforeSides, proposedSides);
assert.deepEqual(dana.saving, { meters: 0, seconds: 0 });
assert.equal(savingSaid(dana.saving ?? { seconds: 1 }).kind, "same");
// Anna alone: 50 min before, 58 min proposed (she gains F): more travel.
const annaCompared = compare(["anna"], beforeSides, proposedSides);
assert.deepEqual(annaCompared.saving, { meters: -8 * 600, seconds: -8 * 60 });
assert.deepEqual(savingSaid(annaCompared.saving ?? { seconds: 0 }), { kind: "more", meters: 8 * 600, seconds: 8 * 60 });
// Anna and Ben together: 95 min before, 88 min proposed.
const both = compare(["anna", "ben"], beforeSides, proposedSides);
assert.deepEqual(both.before, { stops: 3, travel: { kind: "known", meters: 95 * 600, seconds: 95 * 60 } });
assert.deepEqual(both.proposed, { stops: 3, travel: { kind: "known", meters: 88 * 600, seconds: 88 * 60 } });
assert.deepEqual(savingSaid(both.saving ?? { seconds: 0 }), { kind: "less", meters: 7 * 600, seconds: 7 * 60 });
// Before not worked out: Erik's day before the run has no figure, so the comparison shows no saving, also among all rows.
assert.equal(compare(["erik"], beforeSides, proposedSides).saving, undefined);
assert.equal(compare(ROWS, beforeSides, proposedSides).before.travel.kind, "unknown");
assert.equal(compare(ROWS, beforeSides, proposedSides).saving, undefined);
// The card names a single trip not worked out, and counts several.
assert.deepEqual(notWorkedOut(compare(ROWS, beforeSides, proposedSides).before.travel), { count: 1, to: "wo-h" });
assert.deepEqual(notWorkedOut({ homes: 1, kind: "unknown", to: ["wo-h"] }), { count: 2 });
assert.deepEqual(notWorkedOut({ homes: 1, kind: "unknown", to: [] }), { count: 1 });
assert.equal(notWorkedOut({ kind: "known", seconds: 1 }), undefined);
// A row with no day on one side counts nothing there.
assert.deepEqual(compare(["nobody"], beforeSides, proposedSides).saving, { meters: 0, seconds: 0 });

// ---------------------------------------------------------------- a dropped change
// The planner drops B's move: B is drawn where its record has it, on Anna, so it neither leaves nor joins. Anna's day
// is no longer the plan's (a change of it is dropped): it is drawn from the saved trips of its stops where the board
// draws them, and F's trip was never saved, so the day is not worked out and no saving is shown.
const droppedStops = new Map<string, readonly RouteStop[]>([
  ["anna", [{ ...A, saved: saved(A, undefined, 18) }, { ...B, saved: saved(B, A, 12, 20) }, { ...F, saved: { kind: "empty" } }]],
  ["ben", []],
  ["dana", [{ ...G, saved: saved(G, undefined, 30, 30) }]],
  ["erik", [{ ...H, saved: { kind: "empty" } }]],
]);
const dropped = routesOf(droppedStops);
const droppedMoves = movedWork({ before, beforeAt: placesAt(beforeStops, rowDay), day: DAY, proposed: dropped, proposedAt: placesAt(droppedStops, rowDay) });
assert.equal(droppedMoves.leaving.has("wo-b") || droppedMoves.joining.has("wo-b"), false, "a dropped change returns its stop to its route before the run");
assert.deepEqual([...droppedMoves.leaving.keys()].sort(), ["wo-e"]);
assert.equal(savedDayTravel(dropped[0] as MapRoute).kind, "unknown");
// With F's change dropped too, Anna's day is as it was: the same saved trips, the same figure as before.
const asBefore = routesOf(new Map([...droppedStops, ["anna", beforeStops.get("anna") ?? []]]));
assert.deepEqual(savedDayTravel(asBefore[0] as MapRoute), beforeSides.get("anna")?.travel);

// ---------------------------------------------------------------- how the saving is said
assert.deepEqual(savingSaid({ meters: 13_000, seconds: 21 * 60 }), { kind: "less", meters: 13_000, seconds: 21 * 60 });
assert.deepEqual(savingSaid({ meters: -2_000, seconds: -5 * 60 }), { kind: "more", meters: 2_000, seconds: 5 * 60 });
// Less time and more distance: the time is said, the distance not, as it does not differ the same way.
assert.deepEqual(savingSaid({ meters: -3_000, seconds: 6 * 60 }), { kind: "less", seconds: 6 * 60 });
// Under half a minute is the same time, as the board says minutes.
assert.deepEqual(savingSaid({ meters: 400, seconds: 20 }), { kind: "same", seconds: 0 });
// A distance under 50 m says 0.0 km: not said.
assert.deepEqual(savingSaid({ meters: 30, seconds: 120 }), { kind: "less", seconds: 120 });
assert.deepEqual(savingSaid({ seconds: 600 }), { kind: "less", seconds: 600 });

// ---------------------------------------------------------------- what is drawn of a row
assert.equal(REVIEW_OPENS, "both");
// With no row in focus every proposed route is drawn and nothing of before: the control has nothing to act on.
assert.deepEqual(reviewDraws("before", false), { before: false, beforeNumbers: false, joining: false, leaving: false, proposed: true });
assert.equal(reviewShowOffered(NO_FOCUS), false);
assert.equal(reviewShowOffered({ only: false, rows: ["anna"] }), true);
assert.deepEqual(reviewDraws("proposed", true), { before: false, beforeNumbers: false, joining: true, leaving: false, proposed: true });
assert.deepEqual(reviewDraws("before", true), { before: true, beforeNumbers: true, joining: false, leaving: true, proposed: false });
assert.deepEqual(reviewDraws("both", true), { before: true, beforeNumbers: false, joining: true, leaving: true, proposed: true });
// The lines of a route before the run are a slot of their own: held beside the proposed route's, never in its place.
const [beforeRun] = routeRuns(before[0] as MapRoute, beforeDay(DAY));
const [proposedRun] = routeRuns(proposed[0] as MapRoute, DAY);
assert.ok(beforeRun && proposedRun);
assert.equal(isBeforeKey(beforeRun.key), true);
assert.equal(isBeforeKey(`${beforeRun.key}#0`), true, "a leg's key keeps its run's");
assert.equal(isBeforeKey(proposedRun.key), false);
assert.ok(beforeRun.key.startsWith(`anna@${DAY}${BEFORE_SLOT}\n`));
// Lines failing: a read of the route before the run that fails is said as any route's (Try again), and the proposed
// route keeps its drawn line. Nothing stands in for the line that is missing.
const line = { from: 0, points: [[52.5, 13.4], [52.51, 13.41]] as const, to: 1 };
const summary = linesSummary([proposedRun, beforeRun], (key) => (key === beforeRun.key ? { cause: "network", kind: "failed" } : { kind: "drawn", legs: [line, { ...line, from: 1, to: 2 }, { ...line, from: 2, to: 3 }], offMap: [] }));
assert.deepEqual(summary.notices, [{ kind: "failed", retry: true, routes: 1 }]);
assert.equal(summary.legs.some((leg) => isBeforeKey(leg.key)), false, "no line of before is drawn");
assert.equal(summary.legs.length, proposedRun.nodes.length - 1);
assert.equal(summary.noLine, beforeRun.nodes.length - 1, "the trips of before with no line are counted");

console.log("boardMapReview.spec: ok");
