/**
 * The map panel's rules (SchedulerBoard/boardMapPanel.ts; brief S17, "The map: design"): the map's day, the stops'
 * order and numbers, the colour a route takes (with the random pick's source given here), what the foot line counts,
 * when the map fits and when it stays, what the wheel does, and the panel's size.
 */
import assert from "node:assert/strict";

import {
  boundsOf,
  cardMaxHeight,
  cardNudge,
  cardPlace,
  contrast,
  dayStep,
  escapeDoes,
  fitPlaces,
  focusHeld,
  focusOne,
  focusOnly,
  focusRows,
  focusToggle,
  hiddenRoutes,
  initialsOf,
  KEY_CONTRAST,
  KEY_GROUND_DARK,
  KEY_GROUND_LIGHT,
  keyColor,
  type MapFocus,
  NO_FOCUS,
  NUMBERED_STOPS,
  onlySwitch,
  pickerReads,
  routeMenu,
  routeMenuOnly,
  routeStrength,
  stopLook,
  unscheduledOnDay,
  unscheduledStrength,
  walkStep,
  walkStops,
  isStacked,
  mapCounts,
  mapDayOf,
  mapMove,
  mapRoutes,
  type MapEvent,
  type MapView,
  ON_ROUTE_DARK,
  ON_ROUTE_LIGHT,
  onRoute,
  panelHeights,
  panelWidth,
  panelWidths,
  panelWidthSquare,
  placesOf,
  ROUTE_COLORS_DARK,
  ROUTE_COLORS_LIGHT,
  routeColor,
  routePicks,
  tripFrom,
  viewAfter,
  wheelDoes,
  squareFit,
  zoomFollows,
} from "../SchedulerBoard/boardMapPanel";
import { byStop, type RouteEnds, type RouteStop } from "../SchedulerBoard/boardTravel";
import { type TravelDocument, START_LOCATION } from "../SchedulerBoard/boardTravelDocument";

// ---------------------------------------------------------------- the map's day
const WEEK = ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29"];
// A board that shows one day (Timeline Day, Top-down): that day, whatever the map held and whatever today is.
assert.equal(mapDayOf(["2026-11-25"], "2026-11-23", "2026-11-24"), "2026-11-25");
// A board that shows more: today when it is among the dates shown, else the first day.
assert.equal(mapDayOf(WEEK, "2026-11-26", undefined), "2026-11-26");
assert.equal(mapDayOf(WEEK, "2026-12-02", undefined), "2026-11-23");
// The day stays when the board's dates change and still hold it; a day the dates no longer hold gives way.
assert.equal(mapDayOf(WEEK, "2026-11-26", "2026-11-28"), "2026-11-28");
assert.equal(mapDayOf(WEEK, "2026-11-26", "2026-11-30"), "2026-11-26");
assert.equal(mapDayOf(WEEK, "2026-12-02", "2026-11-30"), "2026-11-23");
// No day while the board shows none: none is made up.
assert.equal(mapDayOf([], "2026-11-26", undefined), undefined);
// With no day held (other dates, Today): today when it has work, else the first day with work, never an empty day while another has work.
assert.equal(mapDayOf(WEEK, "2026-11-26", undefined, new Set(["2026-11-24", "2026-11-26"])), "2026-11-26", "today has work");
assert.equal(mapDayOf(WEEK, "2026-11-26", undefined, new Set(["2026-11-24", "2026-11-27"])), "2026-11-24", "today is empty: the first day with work");
assert.equal(mapDayOf(WEEK, "2026-12-02", undefined, new Set(["2026-11-25"])), "2026-11-25", "today is on other dates: the first day with work, not the first day");
assert.equal(mapDayOf(WEEK, "2026-11-26", undefined, new Set()), "2026-11-26", "no work at all: today");
assert.equal(mapDayOf(WEEK, "2026-11-26", "2026-11-28", new Set(["2026-11-24"])), "2026-11-28", "the day the planner is on stands, with or without work");
// Previous and next stop at the board's first and last day.
assert.equal(dayStep(WEEK, "2026-11-24", -1), "2026-11-23");
assert.equal(dayStep(WEEK, "2026-11-23", -1), undefined);
assert.equal(dayStep(WEEK, "2026-11-28", 1), "2026-11-29");
assert.equal(dayStep(WEEK, "2026-11-29", 1), undefined);
assert.equal(dayStep(WEEK, "2026-12-05", 1), undefined);

// ---------------------------------------------------------------- colour
// Matt 2026-11-23: "always by resource and if the resource has no color, assign a random strong primari-ish color".
assert.equal(ROUTE_COLORS_LIGHT.length, 8);
assert.equal(ROUTE_COLORS_DARK.length, 8);
// Each colour of the set carries its number at 4.5:1 or better: white on the light set, near black on the dark one.
for (const color of ROUTE_COLORS_LIGHT) {
  assert.ok(contrast(color, ON_ROUTE_LIGHT) >= 4.5, `${color} under white numbers`);
  assert.equal(onRoute(color), ON_ROUTE_LIGHT);
}
for (const color of ROUTE_COLORS_DARK) {
  assert.ok(contrast(color, ON_ROUTE_DARK) >= 4.5, `${color} under dark numbers`);
  assert.equal(onRoute(color), ON_ROUTE_DARK);
}
// A customer's colour is drawn as given, with the number that reads better on it.
assert.equal(onRoute("#ffee00"), ON_ROUTE_DARK);
assert.equal(onRoute("#1a237e"), ON_ROUTE_LIGHT);
/** A source of "random" numbers a test names: the values in turn, then again from the first. */
const source = (values: readonly number[]): (() => number) => {
  let at = 0;
  return () => values[at++ % values.length] as number;
};
const ROWS = [{ color: "#aa0000", id: "anna" }, { id: "ben" }, { id: "carla" }, { id: "dev" }];
// A resource with its own Colour takes it and gets no pick; the others get one each, no two the same.
const picks = routePicks(ROWS, new Map(), source([0, 0, 0]));
assert.deepEqual([...picks], [["ben", 0], ["carla", 1], ["dev", 2]], "the first free place each time: no hue twice while the set allows");
assert.equal(routeColor(ROWS[0] as { id: string; color?: string }, picks, false), "#aa0000");
assert.equal(routeColor(ROWS[0] as { id: string; color?: string }, picks, true), "#aa0000", "the resource's own Colour in the dark theme too");
assert.equal(routeColor({ id: "ben" }, picks, false), ROUTE_COLORS_LIGHT[0]);
assert.equal(routeColor({ id: "ben" }, picks, true), ROUTE_COLORS_DARK[0], "the same pick, in the dark set");
// The source decides the pick: another number, another colour.
assert.deepEqual([...routePicks([{ id: "ben" }], new Map(), source([0.99]))], [["ben", 4]]);
assert.deepEqual([...routePicks([{ id: "ben" }], new Map(), source([0.5]))], [["ben", 2]]);
// The five colours furthest apart go first, whatever the source says: five rows never hold two near hues.
for (const numbers of [[0], [0.99], [0.3, 0.9, 0.1, 0.7, 0.5], [0.99, 0, 0.5]]) {
  const five = routePicks(Array.from({ length: 5 }, (_, index) => ({ id: `row-${index}` })), new Map(), source(numbers));
  assert.deepEqual([...five.values()].sort(), [0, 1, 2, 3, 4], `five rows, the first five colours (${numbers.join(", ")})`);
}
// The sixth row takes one of the rest.
assert.equal(routePicks(Array.from({ length: 6 }, (_, index) => ({ id: `row-${index}` })), new Map(), source([0])).get("row-5"), 5);
// Held while the board is open: a pick made stays, whatever the source says later, and a new row avoids it.
const later = routePicks([...ROWS, { id: "elif" }], picks, source([0]));
assert.deepEqual([...later], [["ben", 0], ["carla", 1], ["dev", 2], ["elif", 3]]);
// More rows than colours: the colours repeat, and every row still has one.
const many = Array.from({ length: 11 }, (_, index) => ({ id: `row-${index}` }));
const crowded = routePicks(many, new Map(), source([0]));
assert.equal(crowded.size, 11);
assert.deepEqual([...new Set(crowded.values())].sort(), [0, 1, 2, 3, 4, 5, 6, 7]);
// A value that is no colour of the read ("#rrggbb" in lower case) is not drawn as one: the row takes a pick.
assert.deepEqual([...routePicks([{ color: "red", id: "ben" }], new Map(), source([0]))], [["ben", 0]]);
assert.equal(routeColor({ color: "red", id: "ben" }, new Map([["ben", 2]]), false), ROUTE_COLORS_LIGHT[2]);
// A row with no pick is a defect, not a default colour.
assert.throws(() => routeColor({ id: "nobody" }, new Map(), false), /no colour picked/);
assert.equal(initialsOf("Anna Keller"), "AK");
assert.equal(initialsOf("  lena  maria schmidt "), "LM");
assert.equal(initialsOf("Okafor"), "OK");
assert.equal(initialsOf(""), "");

// ---------------------------------------------------------------- the stops of the day, in the board's order
const DAY = "2026-11-23";
const at = (hour: number, minute = 0, day = 23): number => Date.UTC(2026, 10, day, hour, minute);
const dayOf = (instant: number): string => new Date(instant).toISOString().slice(0, 10);
const HOME = { latitude: 52.5, longitude: 13.4 };
const DEPOT = { latitude: 52.45, longitude: 13.3 };
const place = (index: number): { latitude: number; longitude: number } => ({ latitude: 52.5 + index / 100, longitude: 13.4 + index / 100 });
const saved = (stop: { id: string; place: { latitude: number; longitude: number } }, before: { id: string; place: { latitude: number; longitude: number } } | undefined, minutes: number, home?: number): RouteStop["saved"] => {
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
    ...(home === undefined ? {} : { endLocation: [DEPOT.latitude, DEPOT.longitude] as const, travelDistanceFromLastVisitToEndLocationMeters: home * 600, travelTimeFromLastVisitToEndLocation: `PT${home}M` }),
  };
  return { document, kind: "document" };
};
const A = { end: at(9), id: "wo-a", place: place(1), start: at(8) };
const B = { end: at(11), id: "wo-b", place: place(2), start: at(10) };
const C = { end: at(13), id: "wo-c", start: at(12) };
const D = { end: at(15), id: "wo-d", place: place(4), start: at(14) };
const TOMORROW = { end: at(9, 0, 24), id: "wo-t", place: place(5), start: at(8, 0, 24) };
const annaStops: RouteStop[] = [
  // Not in order here: the map orders them as the Timeline does.
  { ...D, saved: { kind: "empty" } },
  { ...B, saved: saved(B, A, 12) },
  { ...TOMORROW, saved: { kind: "empty" } },
  { ...A, saved: saved(A, undefined, 18) },
  { ...C },
];
const ends = new Map<string, RouteEnds>([
  ["anna", { id: "anna", start: HOME }],
  ["ben", { end: DEPOT, id: "ben", start: HOME }],
  ["carla", { end: HOME, id: "carla", start: HOME }],
]);
const benOnly = { end: at(10), id: "wo-e", place: place(6), start: at(9) };
const stops = new Map<string, readonly RouteStop[]>([
  ["anna", annaStops],
  ["ben", [{ ...benOnly, saved: saved(benOnly, undefined, 20, 25) }]],
]);
const routes = mapRoutes({ day: DAY, dayOf: () => dayOf, ends, rows: ["anna", "ben", "carla", "dana"], stops });
assert.deepEqual(routes.map((route) => route.row), ["anna", "ben", "carla", "dana"], "the board's rows, in the board's order");
const anna = routes[0];
assert.ok(anna);
// The numbers are the Timeline's order of the row's day (byStop); work of another day is not on the map's day.
assert.deepEqual(anna.stops.map((stop) => [stop.number, stop.id]), [[1, "wo-a"], [2, "wo-b"], [3, "wo-c"], [4, "wo-d"]]);
assert.deepEqual(anna.stops.map((stop) => stop.id), annaStops.filter((stop) => dayOf(stop.start) === DAY).sort(byStop).map((stop) => stop.id), "the same order the Timeline draws");
assert.ok(anna.stops.every((stop) => stop.count === 4));
// A work item with no location keeps its number and is not drawn; the next keeps its own.
assert.equal(anna.stops[2]?.place, undefined);
assert.equal(anna.stops[3]?.number, 4);
// Each stop carries what its saved travel says of the trip to it, and where that trip comes from.
assert.deepEqual(anna.stops.map((stop) => stop.travel.kind), ["trip", "trip", "none", "none"]);
assert.deepEqual(tripFrom(anna.stops[0] as (typeof anna.stops)[number]), { kind: "start" });
assert.deepEqual(tripFrom(anna.stops[1] as (typeof anna.stops)[number]), { kind: "stop", number: 1 });
// A day with a trip that is not saved has no travel total: none is made from the trips that are.
assert.equal(anna.travel, undefined);
assert.deepEqual(anna.start, HOME);
assert.equal(anna.end, undefined, "a row with no end of its own ends where it starts: one mark");
// A row whose every trip is saved, with its trip home: the day's travel, summed.
const ben = routes[1];
assert.ok(ben);
assert.deepEqual(ben.travel, { meters: 45 * 600, seconds: 45 * 60 });
assert.deepEqual(ben.end, DEPOT, "an end place of its own is drawn");
// An end at the start's own place is not a second mark; a row with no stops has no travel to say.
assert.equal(routes[2]?.end, undefined);
assert.equal(routes[2]?.travel, undefined);
assert.deepEqual(routes[2]?.stops, []);
// A row the read gave no ends for is still a row of the map, with nothing to place it by.
assert.deepEqual(routes[3], { row: "dana", stops: [] });
// A place the map service can't put on a road, as a move's lookup found it this session.
const off = mapRoutes({ day: DAY, dayOf: () => dayOf, ends, rows: ["anna"], stops: new Map([["anna", [{ ...A, mark: "notOnMap" as const, saved: { kind: "empty" as const } }]]]) });
assert.equal(off[0]?.stops[0]?.notOnMap, true);
assert.equal(off[0]?.stops[0]?.travel.kind, "missing");

// ---------------------------------------------------------------- the foot line's counts
const waiting = [{ id: "wo-x", place: place(7) }, { id: "wo-y" }, { id: "wo-z", place: place(8) }];
assert.deepEqual(mapCounts(routes, waiting), { noLocation: 2, notOnMap: [], routes: 2, stops: 4, unscheduled: 2 });
assert.deepEqual(mapCounts(off, []), { noLocation: 0, notOnMap: ["wo-a"], routes: 1, stops: 1, unscheduled: 0 });
assert.deepEqual(mapCounts([], []), { noLocation: 0, notOnMap: [], routes: 0, stops: 0, unscheduled: 0 });
// What a fit takes in: every start and end place, every stop with a place, every unscheduled item with one.
assert.equal(placesOf(routes, waiting).length, 3 + 1 + 4 + 2);
assert.deepEqual(boundsOf([HOME, DEPOT, place(8)]), { east: 13.48, north: 52.58, south: 52.45, west: 13.3 });
// Nothing to show: no bounds. The map borrows no place to open on.
assert.equal(boundsOf([]), undefined);
assert.equal(boundsOf(placesOf([], [])), undefined);

// ---------------------------------------------------------------- when the map moves by itself
// The design's table, row by row: [what happens, when fitted, when the planner has moved the map].
const TABLE: readonly (readonly [MapEvent, string, string])[] = [
  ["open", "fit", "fit"],
  ["day", "fit", "fit"],
  ["fit", "fit", "fit"],
  ["select", "reveal", "reveal"],
  ["data", "fit", "stay"],
  ["resize", "fit", "keep"],
  // The focus moves to another row, or is cleared; Only this route goes on; it goes off.
  ["focus", "fit", "fit"],
  ["onlyOn", "fit", "fit"],
  ["onlyOff", "stay", "stay"],
];
for (const [event, fitted, moved] of TABLE) {
  assert.equal(mapMove(event, "fitted"), fitted, `${event} on a fitted map`);
  assert.equal(mapMove(event, "moved"), moved, `${event} on a map the planner moved`);
}
// The map never moves under a planner who has placed it, unless they ask for another day or Fit.
const movesUnderPlanner = (["open", "day", "fit", "select", "data", "resize", "focus", "onlyOn", "onlyOff"] as MapEvent[]).filter((event) => mapMove(event, "moved") === "fit");
assert.deepEqual(movesUnderPlanner, ["open", "day", "fit", "focus", "onlyOn"], "only another day, another route or Fit moves a map the planner placed");
// Fit makes the map count as fitted again; nothing else does.
assert.equal(viewAfter("fit", "moved"), "fitted");
for (const move of ["stay", "reveal", "keep"] as const) {
  assert.equal(viewAfter(move, "moved"), "moved" satisfies MapView);
  assert.equal(viewAfter(move, "fitted"), "fitted" satisfies MapView);
}

// ---------------------------------------------------------------- the wheel
// The page scrolls until the map is clicked; Ctrl with the wheel zooms, clicked or not.
assert.equal(wheelDoes(false, false), "page");
assert.equal(wheelDoes(true, false), "zoom");
assert.equal(wheelDoes(false, true), "zoom");
assert.equal(wheelDoes(true, true), "zoom");

// ---------------------------------------------------------------- the panel's size
// Under 900 px the panel stacks under the view.
assert.equal(isStacked(899), true);
assert.equal(isStacked(900), false);
// Beside the view: opens at 40% of the board, at least 320 px, at most the board less 480 px.
// At most half the board (Matt 2026-11-25: "Square up to half the board's width, then stop growing, so the timeline always keeps at least half").
assert.deepEqual(panelWidths(1600), { max: 800, min: 320, opens: 640 });
assert.deepEqual(panelWidths(1000), { max: 500, min: 320, opens: 400 });
assert.deepEqual(panelWidths(900), { max: 420, min: 320, opens: 360 });
assert.deepEqual(panelWidths(700), { max: 320, min: 320, opens: 320 }, "never under its least width");
// The kept width within the board's limits; none kept is the width it opens at.
assert.equal(panelWidth(1600, undefined), 640);
assert.equal(panelWidth(1600, 500), 500);

// The map beside the view is square (Matt 2026-11-25: "always be square"). The panel is never narrower than the width
// at which the map is as wide as the board's fitted height makes it tall; the planner's wider width stands, and the
// board grows for it; the view keeps its 480 px, so past that the map stays taller than it is wide.
assert.equal(panelWidthSquare(1600, undefined, undefined), 640, "not measured yet: the width it opens at");
assert.equal(panelWidthSquare(1600, undefined, 562), 640, "a short board: the opening width, and the board grows");
assert.equal(panelWidthSquare(1600, undefined, 712), 712, "a tall board: as wide as the map is tall");
assert.equal(panelWidthSquare(1600, 400, 712), 712, "the planner's narrower width does not make the map taller than wide");
assert.equal(panelWidthSquare(1600, 700, 612), 700, "the planner's wider width stands");
assert.equal(panelWidthSquare(1600, 900, 812), 800, "never more than half the board");
assert.equal(panelWidthSquare(1600, undefined, 1300), 800, "the view keeps half the board: the map is then taller than it is wide");
assert.equal(panelWidthSquare(900, undefined, 562), 420);
// The board's box: 700 px fitted, the panel's column 560 px of it, and a square map needs 782 px of panel: the box
// stays 700 px (Matt 2026-12-11: "Toolbar, day header and map still stay in sight while you scroll") and the panel is
// 222 px taller than its column.
assert.deepEqual(squareFit({ fitted: 700, held: 700, needed: 782, panel: 560 }), { fits: 560, over: 222 });
// Read while the box is taller for rows that run past the view (62 px): the same answer, for the fitted height.
assert.deepEqual(squareFit({ fitted: 700, held: 762, needed: 782, panel: 622 }), { fits: 560, over: 222 });
// A fitted height that gives the panel what it needs, or more: nothing over; the panel widens from `fits`.
assert.deepEqual(squareFit({ fitted: 1200, held: 1200, needed: 782, panel: 1060 }), { fits: 1060, over: 0 });
assert.deepEqual(squareFit({ fitted: 1200, held: 1200, needed: 1060, panel: 1060 }), { fits: 1060, over: 0 });
assert.equal(panelWidth(1000, 900), 500);
assert.equal(panelWidth(1600, 100), 320);
// Stacked: 45% of the board's body, at least 320 px (the lead's call 2026-11-23), and the view keeps 160 px above it.
assert.deepEqual(panelHeights(800), { max: 640, min: 320, opens: 360 });
assert.deepEqual(panelHeights(1200), { max: 1040, min: 320, opens: 540 });
assert.deepEqual(panelHeights(600), { max: 440, min: 320, opens: 320 });
assert.deepEqual(panelHeights(400), { max: 320, min: 320, opens: 320 }, "never under its least height");

// ---------------------------------------------------------------- unscheduled work on the map's day
// The lead's call 2026-11-23: work dated to the map's day and work with no date are drawn; work dated to another day
// is not, and is counted apart so the foot line can say why.
const openWork = [{ day: DAY, id: "today" }, { id: "no-date" }, { day: "2026-11-24", id: "tomorrow" }, { day: "2026-11-20", id: "earlier" }];
assert.deepEqual(unscheduledOnDay(openWork, DAY).drawn.map((item) => item.id), ["today", "no-date"]);
assert.deepEqual(unscheduledOnDay(openWork, DAY).otherDays.map((item) => item.id), ["tomorrow", "earlier"]);
assert.deepEqual(unscheduledOnDay(openWork, "2026-11-24").drawn.map((item) => item.id), ["no-date", "tomorrow"]);
assert.deepEqual(unscheduledOnDay([], DAY), { drawn: [], otherDays: [] });

// ---------------------------------------------------------------- focus
// Matt 2026-11-23: "quiet, with the only this route switch"; "Hold several Ctrl+click a second route or name to keep two
// or more strong, with the rest quiet -> great idea".
// Nothing in focus: every route at full strength, the picker rests on "All routes", the switch is disabled.
assert.deepEqual(NO_FOCUS, { only: false, rows: [] });
assert.deepEqual(["anna", "ben"].map((row) => routeStrength(NO_FOCUS, row)), ["strong", "strong"]);
assert.equal(unscheduledStrength(NO_FOCUS), "strong");
assert.deepEqual(pickerReads(NO_FOCUS), { kind: "all" });
assert.deepEqual(onlySwitch(NO_FOCUS), { disabled: true, on: false, words: "one" });
// One row: a plain click, a selected item, a pick in the picker. That row strong, the others quiet.
const one = focusOne(NO_FOCUS, "anna");
assert.deepEqual(one, { only: false, rows: ["anna"] });
assert.deepEqual(["anna", "ben", "carla"].map((row) => routeStrength(one, row)), ["strong", "quiet", "quiet"]);
assert.equal(unscheduledStrength(one), "quiet");
assert.deepEqual(pickerReads(one), { kind: "one", row: "anna" });
assert.deepEqual(onlySwitch(one), { disabled: false, on: false, words: "one" });
assert.equal(focusOne(one, "anna"), one, "the same row again changes nothing");
// A plain click moves the focus to one row.
assert.deepEqual(focusOne(one, "ben").rows, ["ben"]);
// Several: Ctrl+click adds a row, and takes it out again; the last one out clears the focus.
const two = focusToggle(one, "ben");
assert.deepEqual(two, { only: false, rows: ["anna", "ben"] });
assert.deepEqual(["anna", "ben", "carla"].map((row) => routeStrength(two, row)), ["strong", "strong", "quiet"]);
assert.deepEqual(pickerReads(two), { count: 2, kind: "several" });
assert.deepEqual(onlySwitch(two), { disabled: false, on: false, words: "several" });
assert.deepEqual(focusToggle(two, "anna"), { only: false, rows: ["ben"] });
assert.equal(focusToggle(focusToggle(two, "anna"), "ben"), NO_FOCUS);
assert.deepEqual(focusOne(two, "carla").rows, ["carla"], "a plain click after several is one row again");
// The board's selection of several items: their rows are the focus; the same rows again, or none, change nothing.
assert.deepEqual(focusRows(NO_FOCUS, ["ben", "anna", "ben"]).rows, ["ben", "anna"]);
assert.equal(focusRows(two, ["ben", "anna"]), two);
assert.equal(focusRows(two, []), two);
// Only this route, with one row and with several: every row not in focus is hidden, and the unscheduled work with them.
const onlyOne = focusOnly(one, true);
assert.deepEqual(onlyOne, { only: true, rows: ["anna"] });
assert.deepEqual(["anna", "ben", "carla"].map((row) => routeStrength(onlyOne, row)), ["strong", "hidden", "hidden"]);
assert.equal(unscheduledStrength(onlyOne), "hidden");
assert.deepEqual(onlySwitch(onlyOne), { disabled: false, on: true, words: "one" });
const onlyTwo = focusOnly(two, true);
assert.deepEqual(["anna", "ben", "carla"].map((row) => routeStrength(onlyTwo, row)), ["strong", "strong", "hidden"]);
assert.deepEqual(onlySwitch(onlyTwo), { disabled: false, on: true, words: "several" });
// It stays on as the focus moves from row to row, and as a row joins or leaves.
assert.deepEqual(focusOne(onlyOne, "ben"), { only: true, rows: ["ben"] });
assert.deepEqual(focusToggle(onlyOne, "ben"), { only: true, rows: ["anna", "ben"] });
assert.deepEqual(focusRows(onlyOne, ["ben"]), { only: true, rows: ["ben"] });
// It switches off when the focus clears, and cannot go on with nothing in focus.
assert.equal(focusToggle(onlyOne, "anna"), NO_FOCUS);
assert.equal(focusOnly(NO_FOCUS, true), NO_FOCUS);
assert.deepEqual(focusOnly(onlyOne, false), one);
// A row the board no longer has leaves the focus; the last one out clears it.
assert.deepEqual(focusHeld(onlyTwo, ["anna", "carla"]), { only: true, rows: ["anna"] });
assert.equal(focusHeld(onlyTwo, ["carla"]), NO_FOCUS);
assert.equal(focusHeld(two, ["anna", "ben", "carla"]), two);
// What the foot line counts as hidden: rows not in focus that have a stop with a place on the day.
assert.equal(hiddenRoutes(routes, onlyOne), 1, "ben; carla and dana have no stop to hide");
assert.equal(hiddenRoutes(routes, one), 0);
assert.equal(hiddenRoutes(routes, focusOnly(focusOne(NO_FOCUS, "ben"), true)), 1);

// How a stop is drawn: numbered at full strength, a dot when quiet, not at all when hidden; the selected item always.
assert.equal(stopLook(NO_FOCUS, "anna", false, 10), "numbered");
assert.equal(stopLook(one, "anna", false, 10), "numbered");
assert.equal(stopLook(one, "ben", false, 10), "dot");
assert.equal(stopLook(onlyOne, "ben", false, 10), "hidden");
assert.equal(stopLook(onlyOne, "ben", true, 10), "numbered", "a selected item is always drawn, also with Only this route on");
// Past the stop limit focus does the thinning: only the rows in focus keep their numbers.
assert.equal(stopLook(NO_FOCUS, "anna", false, NUMBERED_STOPS), "numbered");
assert.equal(stopLook(NO_FOCUS, "anna", false, NUMBERED_STOPS + 1), "dot");
assert.equal(stopLook(one, "anna", false, NUMBERED_STOPS + 1), "numbered");
assert.equal(stopLook(NO_FOCUS, "anna", true, NUMBERED_STOPS + 1), "numbered");

// ---------------------------------------------------------------- the fit rules with focus
const diamond = { place: place(9) };
// Nothing in focus: every route and the unscheduled work drawn.
assert.deepEqual(fitPlaces(routes, [diamond], NO_FOCUS), placesOf(routes, [diamond]));
// One row: its start place and its stops; nothing of the others, and no unscheduled work.
assert.deepEqual(fitPlaces(routes, [diamond], one), [HOME, place(1), place(2), place(4)]);
// Several: the rows in focus, in the board's order of rows, whatever order they came into focus.
assert.deepEqual(fitPlaces(routes, [diamond], focusToggle(focusOne(NO_FOCUS, "ben"), "anna")), [HOME, place(1), place(2), place(4), HOME, DEPOT, place(6)]);
// A row with nothing on the day: its start place alone; a row with no place at all gives the fit nothing to move to.
assert.deepEqual(fitPlaces(routes, [diamond], focusOne(NO_FOCUS, "carla")), [HOME]);
assert.deepEqual(fitPlaces(routes, [diamond], focusOne(NO_FOCUS, "dana")), []);
// Only this route does not change what a fit takes in.
assert.deepEqual(fitPlaces(routes, [diamond], onlyOne), fitPlaces(routes, [diamond], one));

// ---------------------------------------------------------------- Escape's order
// Closes a menu, then a card, then leaves the stops, then clears the focus: one key, one step.
const every = { card: true, focus: true, menu: true, stops: true };
assert.equal(escapeDoes(every), "menu");
assert.equal(escapeDoes({ ...every, menu: false }), "card");
assert.equal(escapeDoes({ ...every, card: false, menu: false }), "stops");
assert.equal(escapeDoes({ card: false, focus: true, menu: false, stops: false }), "focus");
assert.equal(escapeDoes({ card: false, focus: false, menu: false, stops: false }), "nothing", "Escape does not close the panel");

// ---------------------------------------------------------------- the keyboard's walk through the stops
// The stops of the rows in focus, in route order, rows in the board's order; every row's with none in focus. A work
// item with no location is not drawn, so it is no stop of the walk.
assert.deepEqual(walkStops(routes, NO_FOCUS).map((stop) => stop.id), ["wo-a", "wo-b", "wo-d", "wo-e"]);
assert.deepEqual(walkStops(routes, one).map((stop) => stop.id), ["wo-a", "wo-b", "wo-d"]);
assert.deepEqual(walkStops(routes, focusToggle(focusOne(NO_FOCUS, "ben"), "anna")).map((stop) => stop.id), ["wo-a", "wo-b", "wo-d", "wo-e"]);
assert.deepEqual(walkStops(routes, focusOne(NO_FOCUS, "carla")), []);
// The arrows step and stop at both ends; Home and End; the first step goes to the first stop.
assert.equal(walkStep(3, undefined, "next"), 0);
assert.equal(walkStep(3, undefined, "previous"), 2);
assert.equal(walkStep(3, 0, "next"), 1);
assert.equal(walkStep(3, 2, "next"), 2);
assert.equal(walkStep(3, 0, "previous"), 0);
assert.equal(walkStep(3, 1, "first"), 0);
assert.equal(walkStep(3, 1, "last"), 2);
assert.equal(walkStep(0, undefined, "next"), undefined);

// ---------------------------------------------------------------- the map's own menu on a start place
assert.deepEqual(routeMenu(NO_FOCUS, "anna", true), { items: ["focus", "only", "fit", "openRecord"], onlyTicked: false });
assert.deepEqual(routeMenu(one, "anna", true), { items: ["showAll", "only", "fit", "openRecord"], onlyTicked: false });
assert.deepEqual(routeMenu(one, "ben", false), { items: ["focus", "only", "fit"], onlyTicked: false }, "an end place, and a board that opens no record: no Open record");
assert.deepEqual(routeMenu(onlyOne, "anna", false), { items: ["showAll", "only", "fit"], onlyTicked: true });
assert.equal(routeMenu(onlyOne, "ben", false).onlyTicked, false);
// Only this route puts the row in focus and turns the switch on; ticked, it turns the switch off.
assert.deepEqual(routeMenuOnly(NO_FOCUS, "anna"), onlyOne);
assert.deepEqual(routeMenuOnly(one, "ben"), { only: true, rows: ["ben"] });
assert.deepEqual(routeMenuOnly(two, "ben"), onlyTwo, "a row among several in focus keeps them");
assert.deepEqual(routeMenuOnly(onlyOne, "anna"), one);
assert.deepEqual(routeMenuOnly(onlyOne, "ben") satisfies MapFocus, { only: true, rows: ["ben"] });

// ---------------------------------------------------------------- a card near the map's edge
const MAP_BOX = { bottom: 400, left: 0, right: 600, top: 0 };
// Inside the map: nothing moves.
assert.deepEqual(cardNudge({ bottom: 300, left: 100, right: 364, top: 120 }, MAP_BOX, 8), { x: 0, y: 0 });
// Past an edge: the least that shows it whole, with the margin.
assert.deepEqual(cardNudge({ bottom: 120, left: 100, right: 364, top: -60 }, MAP_BOX, 8), { x: 0, y: -68 });
assert.deepEqual(cardNudge({ bottom: 300, left: -20, right: 244, top: 120 }, MAP_BOX, 8), { x: -28, y: 0 });
assert.deepEqual(cardNudge({ bottom: 300, left: 400, right: 664, top: 120 }, MAP_BOX, 8), { x: 72, y: 0 });
// A card is never taller than the map leaves room for, with its stop under it; its rows scroll inside it.
assert.equal(cardPlace(600), "above");
assert.equal(cardMaxHeight(600), 546);
// A short map (the board stacked under 900 px): the card stands beside its stop and has the map's height.
assert.equal(cardPlace(300), "above");
assert.equal(cardPlace(299), "beside");
assert.equal(cardMaxHeight(208), 192);
assert.equal(cardMaxHeight(100), 120, "never under a title, a line and a row");

// ---------------------------------------------------------------- a key mark's border on the board's ground
// A colour that reads on the ground is drawn as given, in light and in dark.
assert.equal(keyColor("#0078d4", false), "#0078d4");
assert.equal(keyColor("#56b4e9", true), "#56b4e9");
assert.equal(keyColor("#D13438", false), "#d13438");
// A customer's dark green and dark red on the dark ground, and a pale yellow on the light one: the same hue, moved
// until it reads at 3:1 or more. The set's own colours read as given on their ground.
for (const [color, dark] of [["#107c10", true], ["#d13438", true], ["#000000", true], ["#fff100", false], ["#ffffff", false]] as const) {
  const ground = dark ? KEY_GROUND_DARK : KEY_GROUND_LIGHT;
  assert.ok(contrast(color, ground) < KEY_CONTRAST, `${color} does not read on ${ground} as given`);
  assert.ok(contrast(keyColor(color, dark), ground) >= KEY_CONTRAST, `${color} is moved until it reads on ${ground}`);
}
for (const color of ROUTE_COLORS_LIGHT) assert.equal(keyColor(color, false), color);
for (const color of ROUTE_COLORS_DARK) assert.equal(keyColor(color, true), color);

// No map to draw: the panel needs no height of its own, so it is no taller than its column, whatever the column's height.
assert.deepEqual(squareFit({ fitted: 400, held: 400, needed: 0, panel: 300 }), { fits: 300, over: 0 });
assert.deepEqual(squareFit({ fitted: 400, held: 460, needed: 0, panel: 360 }), { fits: 300, over: 0 });
assert.deepEqual(squareFit({ fitted: 400, held: 400, needed: 520, panel: 300 }), { fits: 300, over: 220 });

// The zoom buttons follow the part of the map that shows only where the least of it holds the whole group with its
// margin at both ends: a 440 px map slid by 300 leaves 140, a group of 64 with 12 above and below needs 88.
assert.equal(zoomFollows({ group: 64, margin: 12, over: 300, square: 440 }), true);
assert.equal(zoomFollows({ group: 64, margin: 12, over: 352, square: 440 }), true, "the strip holds it exactly");
assert.equal(zoomFollows({ group: 64, margin: 12, over: 353, square: 440 }), false, "one pixel short: they keep their place on the map");
assert.equal(zoomFollows({ group: 64, margin: 12, over: 390, square: 440 }), false, "a 50 px strip: never half a group");
assert.equal(zoomFollows({ group: 64, margin: 12, over: 0, square: 440 }), true, "not slid at all");
assert.equal(zoomFollows({ group: 0, margin: 12, over: 100, square: 440 }), false, "no buttons drawn");

console.log("boardMapPanel.spec: ok");
