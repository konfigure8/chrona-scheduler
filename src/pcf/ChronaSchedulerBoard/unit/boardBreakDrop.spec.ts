/**
 * A drop's preview and its save judge the break's room from the same trips (brief S21, "Rules the build settled": "In
 * the check of a drop, a saved trip counts only when its document names the stop now before it on the resource"; brief
 * S17, "A drop by hand": a drop of X writes "X's new next stop" a document "From X").
 *
 * The day seen on 2026-12-08: a technician works 08:00 to 17:00 with a 30 min floating break between 11:00 and 13:00.
 * WO-3056 is 08:00 to 09:35, WO-3058 12:00 to 13:05, WO-3059 13:30 to 14:30. WO-3057 is dropped at 10:00 to 11:30, so
 * the break's only room is 11:30 to 12:00, and it is room only while the trip from WO-3057 into WO-3058 counts as none.
 * The board holds that trip in its table (10 min) and sends it with the drop, in WO-3058's document; the plug-in's
 * check counts a trip "from the document the request sends for the record" (AdapterManual.KnownTrips) and refuses.
 * The preview (BoardApp.tsx dropOf: tripsOf, dropTrips, knownTrips) counts the trips the drop will send, so it refuses
 * too. A leg the table lacks stays not known and counts as none (brief S21, section 3).
 */
import assert from "node:assert/strict";

import { knownTrips, tripsOf } from "../SchedulerBoard/boardBreaks";
import type { MapPoint } from "../SchedulerBoard/boardDetails";
import { checkPlacement, type PlacementFacts, type PlacementRules, type PlacementStop, verdictOf } from "../SchedulerBoard/boardPlacement";
import type { RouteEnds, RouteStop, TravelTable } from "../SchedulerBoard/boardTravel";
import { travelSeconds } from "../SchedulerBoard/boardTravelDocument";
import { dropTrips, planDrop, resolveWrites, tableAnswer } from "../SchedulerBoard/boardTravelMove";

const DAY = "2026-12-08";
const stamp = (time: string): string => `${DAY}T${time}:00Z`;
const at = (time: string): number => Date.parse(stamp(time));
const ROW = "a0000000-0000-4000-8000-000000000001";
const [W56, W57, W58, W59] = ["b0000000-0000-4000-8000-000000003056", "b0000000-0000-4000-8000-000000003057", "b0000000-0000-4000-8000-000000003058", "b0000000-0000-4000-8000-000000003059"] as const;
const point = (latitude: number, longitude: number): MapPoint => ({ latitude, longitude });
const HOME = point(52.52, 13.405);
const places: Record<string, MapPoint> = { [W56]: point(52.5, 13.4), [W57]: point(52.487, 13.425), [W58]: point(52.47, 13.44), [W59]: point(52.46, 13.46) };

// The table the board holds: every trip between two places takes 10 min.
const TRIP = 600;
const table: TravelTable = {
  size: 5,
  source: { answeredAt: stamp("07:00"), profile: "car", provider: "chronaosrm" },
  trip: (from, to) => ({ kind: "trip", seconds: from.latitude === to.latitude && from.longitude === to.longitude ? 0 : TRIP }),
};

// The row before the drop: WO-3057 is unscheduled, so WO-3058 follows WO-3056.
const held = [
  { end: stamp("09:35"), id: W56, start: stamp("08:00") },
  { end: stamp("13:05"), id: W58, start: stamp("12:00") },
  { end: stamp("14:30"), id: W59, start: stamp("13:30") },
];
const stops: RouteStop[] = held.map((one) => ({ end: Date.parse(one.end), id: one.id, place: places[one.id] as MapPoint, start: Date.parse(one.start) }));
const ends: RouteEnds = { end: HOME, id: ROW, start: HOME };
const placed = { end: at("11:30"), start: at("10:00") };

// ---------------------------------------------------------------- the preview's trips (BoardApp.tsx, dropOf)
// The trips the row draws: into each stop from the stop before it, and home after the last.
const drawn = tripsOf(
  [
    { from: at("07:50"), kind: "trip", seconds: TRIP, toStop: W56 },
    { from: at("09:35"), kind: "trip", seconds: TRIP, toStop: W58 },
    { from: at("13:05"), kind: "trip", seconds: TRIP, toStop: W59 },
    { from: at("14:30"), home: true as const, kind: "trip", seconds: TRIP },
  ],
  stops,
);
// And the trips the drop will send, each leg from the table held.
const rows = new Map([[ROW, ends]]);
const aimed = (held_: TravelTable | undefined): ReturnType<typeof dropTrips> => dropTrips({ dayOf: () => DAY, ends: rows, multiplier: 1, place: places[W57] as MapPoint, placed, row: ROW, stops, table: held_, work: W57 });
const willSend = aimed(table);
const previewed = knownTrips(held, drawn, placed, (id) => willSend.get(id));
assert.equal(previewed.find((one) => one.id === W58)?.travelSeconds, TRIP, "the preview counts the trip the drop will send into the stop the work item now comes just before");
assert.equal(previewed.find((one) => one.id === W59)?.travelSeconds, TRIP, "a stop the drop writes no document for keeps the trip the row draws");
// Without the drop's trips the trip into that stop is not known: the row's old trip into it is from another stop.
const unsent = knownTrips(held, drawn, placed);
assert.equal(unsent.find((one) => one.id === W58)?.travelSeconds, undefined);

// ---------------------------------------------------------------- the trips the save sends (BoardApp.tsx, travelAskRef)
const plan = planDrop({ dayOf: () => () => DAY, moves: [{ place: places[W57] as MapPoint, to: { end: placed.end, row: ROW, start: placed.start }, work: W57 }], rows: new Map([[ROW, ends]]), stops: new Map([[ROW, stops]]) });
const sent = new Map(resolveWrites(plan.writes, (leg) => tableAnswer(table, leg), 1).map((one) => [one.work, one.document]));
assert.deepEqual([...sent.keys()].sort(), [W57, W58], "the drop sends the dropped work item's document and its new next stop's");
assert.equal(sent.get(W58)?.previousStandstill, W57, "the next stop's document is from the dropped work item");
assert.equal(travelSeconds(sent.get(W58)?.travelTimeFromPreviousStandstill ?? ""), TRIP, "and holds the trip the board's table knows");

// The plug-in's rule (AdapterManual.KnownTrips): a trip is known from the document the request sends for the record,
// else as the preview knows it.
const secondsOf = (work: string): number | undefined => {
  const document = sent.get(work);
  return document ? travelSeconds(document.travelTimeFromPreviousStandstill) : undefined;
};
const saved = unsent.map((one) => {
  const seconds = secondsOf(one.id);
  return seconds === undefined ? one : { ...one, travelSeconds: seconds };
});

// ---------------------------------------------------------------- one check, two answers
const rules = { availability: "block", skillMismatch: "off", workingHours: "block" } as PlacementRules;
const facts = (otherWork: readonly PlacementStop[], trip?: number): PlacementFacts => ({
  end: stamp("11:30"),
  resource: {
    breaks: [{ end: stamp("13:00"), minutes: 30, start: stamp("11:00") }],
    id: ROW,
    otherWork,
    timeZone: "UTC",
    workingHours: [{ end: stamp("17:00"), start: stamp("08:00") }],
  },
  rules,
  start: stamp("10:00"),
  work: trip === undefined ? {} : { travelSeconds: trip },
  worksInUsed: false,
});
const preview = verdictOf(checkPlacement(facts(previewed, willSend.get(W57)?.travelSeconds)));
const save = verdictOf(checkPlacement(facts(saved, secondsOf(W57))));
assert.equal(save, "block", "with the trips the drop sends, the day has no room for the break: the save is refused");
assert.equal(preview, save, "the preview of a drop gives the verdict its save gives: the board holds the trip it sends");

// ---------------------------------------------------------------- a leg the table lacks is not known
// No table (or a place it does not hold): no lookup is asked on a drag, the trip counts as none and the drop is offered.
const lacking = aimed(undefined);
assert.equal(lacking.size, 0, "no document is worked out from a table that lacks the legs");
assert.equal(verdictOf(checkPlacement(facts(knownTrips(held, drawn, placed, (id) => lacking.get(id)), lacking.get(W57)?.travelSeconds))), "allow");
