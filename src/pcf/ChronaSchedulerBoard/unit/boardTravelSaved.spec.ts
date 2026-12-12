/**
 * Travel saved with the work (brief S17, "Travel and routing, version 1", slice 1, part S17e.4): the document's reader
 * and writer against the plug-in's cases, the saved route and the Staleness table's board-alone rows, the drop table's
 * rows, the move documents against the saved request, the lookup's request and answer against the saved exchange,
 * each outcome's line, and Update travel's rows in parts.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActionAnswer } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { manualRequest, MOST_TRAVEL, saveManual } from "../SchedulerBoard/boardManual";
import { refusalOf } from "../SchedulerBoard/boardRun";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";
import { type DayOf, dayTravel, needsUpdate, type RouteEnds, type RouteStop, savedRoute, travelTableOf } from "../SchedulerBoard/boardTravel";
import { travelBars } from "../SchedulerBoard/boardTravelCoverage";
import { durationOf, readTravelDocument, savedTravelOf, type TravelDocument, travelSeconds, writeTravelDocument } from "../SchedulerBoard/boardTravelDocument";
import { legsOf, lookupAnswerOf, lookupTravel, outcomeOf, partsOf, planDrop, resolveWrites, sayTravelOutcome, tableAnswer, type TravelLeg, updateWrites } from "../SchedulerBoard/boardTravelMove";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const text = (...path: string[]): string => readFileSync(join(CASES, ...path), "utf8");
const json = <T>(...path: string[]): T => JSON.parse(text(...path)) as T;

async function main(): Promise<void> {
  // ---------------------------------------------------------------- the document: the plug-in's cases, read and written
  for (const name of ["last-stop.json", "first-stop-moved.json"]) {
    const raw = json<Record<string, unknown>>("travel-document", name);
    const read = readTravelDocument(JSON.stringify(raw));
    assert.ok(read.ok, name);
    // Written in the fixed member order: the case's members in their order, as one line.
    assert.equal(writeTravelDocument(read.document), JSON.stringify(raw), `${name} is written as the plug-in writes it`);
  }
  const last = (readTravelDocument(JSON.stringify(json("travel-document", "last-stop.json"))) as { ok: true; document: TravelDocument }).document;
  assert.equal(travelSeconds(last.travelTimeFromPreviousStandstill), 23 * 60 + 14);
  assert.equal(travelSeconds("P1DT23H59M59S"), 86_400 + 23 * 3600 + 59 * 60 + 59);
  assert.equal(durationOf(1394), "PT23M14S");
  assert.equal(durationOf(0), "PT0S");
  assert.equal(durationOf(86_400), "P1D");
  assert.throws(() => durationOf(1.5));
  // Every shape rule: each a wrong shape with its cause, never a trip.
  const base = json<Record<string, unknown>>("travel-document", "last-stop.json");
  const without = (name: string): Record<string, unknown> => Object.fromEntries(Object.entries(base).filter(([key]) => key !== name));
  const wrong: [unknown, string][] = [
    ["not json", "it is no JSON"],
    [[1, 2], "it is no JSON object"],
    [without("previousStandstill"), "previousStandstill is missing"],
    [{ ...base, previousStandstill: "WO-1" }, "previousStandstill is no record id and not startLocation"],
    [without("location"), "location is missing"],
    [{ ...base, location: [1] }, "location is no [latitude, longitude]"],
    [{ ...base, travelTimeFromPreviousStandstill: "P1M" }, "travelTimeFromPreviousStandstill is no ISO 8601 duration of days, hours, minutes and seconds"],
    [{ ...base, travelTimeFromPreviousStandstill: 1394 }, "travelTimeFromPreviousStandstill is no ISO 8601 duration of days, hours, minutes and seconds"],
    [{ ...base, travelDistanceMetersFromPreviousStandstill: -1 }, "travelDistanceMetersFromPreviousStandstill is no whole number of metres from 0 up"],
    [{ ...base, travelDistanceMetersFromPreviousStandstill: 1.5 }, "travelDistanceMetersFromPreviousStandstill is no whole number of metres from 0 up"],
    [without("endLocation"), "it holds the trip home on part"],
    [without("travelTimeFromLastVisitToEndLocation"), "it holds the trip home on part"],
    [{ ...without("endLocation"), travelTimeFromLastVisitToEndLocation: undefined }, "it holds the trip home on part"],
    [{ ...base, provider: "osrm" }, "provider is a code Chrona doesn't know"],
    // The retired source's code is no code the board knows: a document that holds it reads "Saved travel can't be read".
    [{ ...base, provider: "azuremaps" }, "provider is a code Chrona doesn't know"],
    // The factor the times include: required, a number a setup can hold (1 to 3, at most two decimals).
    [without("multiplier"), "multiplier is missing"],
    [{ ...base, multiplier: "1.25" }, "multiplier is no number from 1 to 3 with at most two decimals"],
    [{ ...base, multiplier: 0.99 }, "multiplier is no number from 1 to 3 with at most two decimals"],
    [{ ...base, multiplier: 3.01 }, "multiplier is no number from 1 to 3 with at most two decimals"],
    [{ ...base, multiplier: 1.255 }, "multiplier is no number from 1 to 3 with at most two decimals"],
    [{ ...base, profile: "bike" }, "profile is a code Chrona doesn't know"],
    [{ ...base, method: "guess" }, "method is a code Chrona doesn't know"],
    [without("calculatedAt"), "calculatedAt is missing"],
    [{ ...base, calculatedAt: "2026-11-21T03:14:07.000Z" }, "calculatedAt is no UTC instant in whole seconds"],
    [{ ...base, calculatedAt: "2026-02-30T03:14:07Z" }, "calculatedAt is no UTC instant in whole seconds"],
  ];
  for (const [value, cause] of wrong) {
    const read = readTravelDocument(typeof value === "string" ? value : JSON.stringify(value));
    assert.deepEqual(read, { cause, ok: false }, `wrong shape: ${cause}`);
  }
  // A member the board doesn't know is ignored; an upper-case record id is read in lower case.
  const extra = readTravelDocument(JSON.stringify({ ...base, plannedAgainstActual: { minutes: 3 }, previousStandstill: "0F8FAD5B-D9CB-469F-A165-70867728950E" }));
  assert.ok(extra.ok && extra.document.previousStandstill === "0f8fad5b-d9cb-469f-a165-70867728950e");
  // The longest document the writer allows fits the column's 2,000.
  const longest: TravelDocument = {
    ...last,
    endLocation: [-33.868820000000000000000000001, 151.209290000000000000000000001],
    location: [-33.791710000000000000000000001, 151.081340000000000000000000001],
    previousStandstillLocation: [-33.868820000000000000000000001, 151.209290000000000000000000001],
    travelDistanceFromLastVisitToEndLocationMeters: 9_999_999_999,
    travelDistanceMetersFromPreviousStandstill: 9_999_999_999,
    travelTimeFromLastVisitToEndLocation: "P1DT23H59M59S",
    travelTimeFromPreviousStandstill: "P1DT23H59M59S",
  };
  assert.ok(writeTravelDocument(longest).length < 2000);
  // The read's column: empty, a document, a document the read marked unreadable, a document the board can't read.
  assert.deepEqual(savedTravelOf({ id: "w" }, 1.25), { kind: "empty" });
  assert.deepEqual(savedTravelOf({ id: "w", travelUnreadable: true }, 1.25), { kind: "unreadable" });
  // The case's document includes the factor 1.25: the setup's own, or another's (marked, so its trips are out of date).
  assert.deepEqual(savedTravelOf({ id: "w", travel: text("travel-document", "last-stop.json") }, 1.25), { document: last, kind: "document" });
  assert.deepEqual(savedTravelOf({ id: "w", travel: text("travel-document", "last-stop.json") }, 1.5), { document: last, kind: "document", otherFactor: true });
  assert.equal(last.multiplier, 1.25);
  for (const whole of [1, 3, 1.5, 2.75]) {
    assert.ok(readTravelDocument(JSON.stringify({ ...base, multiplier: whole })).ok, `${whole} is a multiplier a setup can hold`);
  }
  const quiet = console.error;
  console.error = () => undefined;
  assert.deepEqual(savedTravelOf({ id: "w", travel: "{\"broken\":true}" }, 1.25), { kind: "unreadable" });
  console.error = quiet;

  // ---------------------------------------------------------------- the saved route and the Staleness table
  const at = (time: string): number => Date.parse(`2026-11-19T${time}:00Z`);
  const dayOf: DayOf = (instant) => new Date(instant).toISOString().slice(0, 10);
  const home = { latitude: -33.86882, longitude: 151.20929 };
  const a = { latitude: -33.8829, longitude: 151.20656 };
  const b = { latitude: -33.79171, longitude: 151.08134 };
  const ends: RouteEnds = { id: "r1", start: home };
  const W1 = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const W2 = "c56a4180-65aa-42ec-a945-5fd21dec0538";
  const W3 = "a3bb189e-8bf9-3888-9912-ace4e6543002";
  const doc = (over: Partial<TravelDocument>): TravelDocument => ({
    calculatedAt: "2026-11-21T03:14:07Z",
    location: [a.latitude, a.longitude],
    method: "plan",
    previousStandstill: "startLocation",
    previousStandstillLocation: [home.latitude, home.longitude],
    multiplier: 1.25,
    profile: "car",
    provider: "chronaosrm",
    travelTimeFromPreviousStandstill: "PT10M",
    ...over,
  });
  const saved = (document: TravelDocument) => ({ document, kind: "document" as const });
  const first: RouteStop = { end: at("10:00"), id: W1, place: a, saved: saved(doc({ travelDistanceMetersFromPreviousStandstill: 3000 })), start: at("09:00") };
  const second: RouteStop = {
    end: at("12:00"),
    id: W2,
    place: b,
    saved: saved(doc({ endLocation: [home.latitude, home.longitude], location: [b.latitude, b.longitude], previousStandstill: W1, previousStandstillLocation: [a.latitude, a.longitude], travelTimeFromLastVisitToEndLocation: "PT15M", travelTimeFromPreviousStandstill: "PT12M" })),
    start: at("11:00"),
  };
  const shift = { end: at("18:00"), start: at("08:00") };
  const route = savedRoute(ends, [second, first], shift);
  assert.deepEqual(
    route.map((one) => [one.kind, one.from, one.to, one.seconds, one.home === true, one.stale === true, one.source?.method]),
    [
      ["trip", at("08:00"), at("08:10"), 600, false, false, "plan"],
      ["wait", at("08:10"), at("09:00"), undefined, false, false, undefined],
      ["trip", at("10:00"), at("10:12"), 720, false, false, "plan"],
      ["wait", at("10:12"), at("11:00"), undefined, false, false, undefined],
      ["trip", at("12:00"), at("12:15"), 900, true, false, "plan"],
    ],
    "each saved trip, the trip home, by Timefold's itinerary rule; no table",
  );
  assert.ok(dayTravel(ends, [first, second]).every((one) => !needsUpdate(one.state)));
  // The Staleness table, board alone: each row stale (drawn as saved and marked), never a guessed time.
  const staleOf = (day: readonly RouteStop[], endsOf: RouteEnds = ends): boolean[] => dayTravel(endsOf, day).map((one) => one.state.kind === "trip" && (one.state.trip.stale === true || (one.state.home !== undefined && one.state.home !== "missing" && one.state.home.stale === true)));
  // A record moved outside the board: W2's stop before is no longer W1 (a third stop between).
  assert.deepEqual(staleOf([first, { end: at("10:40"), id: W3, place: a, start: at("10:20") }, second]), [false, false, true]);
  // The work item's location changed; the stop before's location changed; the resource's start changed.
  assert.deepEqual(staleOf([first, { ...second, place: { latitude: -33.7, longitude: 151.1 } }]), [false, true]);
  assert.deepEqual(staleOf([{ ...first, place: { latitude: -33.88291, longitude: 151.20656 } }, second]), [true, true]);
  assert.deepEqual(staleOf([first, second], { ...ends, start: { latitude: -33.9, longitude: 151.2 } }), [true, true], "the start moved: the first trip, and the end (the start where none is mapped)");
  // The resource's end changed: the trip home is stale.
  assert.deepEqual(staleOf([first, second], { ...ends, end: { latitude: -33.95, longitude: 151.2 } }), [false, true]);
  // Home members on a stop that is no longer the day's last: stale; a last stop with none: its trip home is missing.
  const later: RouteStop = { end: at("14:00"), id: W3, place: a, start: at("13:00") };
  assert.deepEqual(staleOf([first, second, later]), [false, true, false]);
  const lastWithout = dayTravel(ends, [first])[0]?.state;
  assert.ok(lastWithout?.kind === "trip" && lastWithout.home === "missing" && needsUpdate(lastWithout));
  assert.ok(savedRoute(ends, [first], shift).some((one) => one.home === true && one.kind === "notWorkedOut" && one.from === at("10:00") && one.to === at("18:00")));
  // A stale trip draws as saved, marked.
  const movedStart = savedRoute(ends, [first, { end: at("10:40"), id: W3, place: a, start: at("10:20") }, second], shift);
  assert.ok(movedStart.some((one) => one.kind === "trip" && one.toStop === W2 && one.stale === true && one.seconds === 720));
  // Empty: "Travel not worked out yet" in the gap before, and home after the day's last; unreadable: its own gap, no time.
  const empty = savedRoute(ends, [first, { ...second, saved: { kind: "empty" } }], shift);
  assert.deepEqual(
    empty.filter((one) => one.kind !== "trip" && one.kind !== "wait").map((one) => [one.kind, one.from, one.to, one.home === true]),
    [
      ["notWorkedOut", at("10:00"), at("11:00"), false],
      ["notWorkedOut", at("12:00"), at("18:00"), true],
    ],
  );
  const broken = savedRoute(ends, [first, { ...second, saved: { kind: "unreadable" } }], shift);
  assert.deepEqual(broken.filter((one) => one.toStop === W2).map((one) => [one.kind, one.seconds]), [["unreadable", undefined]]);
  assert.ok(needsUpdate({ kind: "unreadable" }));
  // A session's no road and not on the map: their own gap, no Update travel asked again.
  const noRoad = savedRoute(ends, [first, { ...second, mark: "notOnMap", saved: { kind: "empty" } }], shift);
  assert.deepEqual(noRoad.filter((one) => one.toStop === W2).map((one) => one.kind), ["notOnMap"]);
  assert.equal(needsUpdate({ kind: "missing", last: false, mark: "noRoad" }), false);
  // No place, or nothing to measure from: no trip, nothing to update.
  assert.deepEqual(dayTravel({ id: "r1" }, [first]).map((one) => one.state.kind), ["none"]);
  const placeless: RouteStop = { end: at("10:30"), id: W3, start: at("10:15") };
  assert.deepEqual(dayTravel(ends, [first, placeless, second]).map((one) => one.state.kind), ["trip", "none", "none"]);

  // ---------------------------------------------------------------- the drop table, from the table the board holds
  const R1 = "7c9e6679-7425-40de-944b-e07fc1f90ae7";
  const R2 = "16fd2706-8baf-433b-82eb-8c7fada847da";
  const rows = new Map<string, RouteEnds>([
    [R1, { id: R1, start: home }],
    [R2, { id: R2, start: home }],
  ]);
  const W4 = "b0000000-0000-4000-8000-000000000004";
  const c = { latitude: -33.8, longitude: 151.0 };
  // R1: W1 (09-10), W2 (11-12). R2: W3 (09-10), W4 (11-12).
  const r1 = [{ ...first, id: W1 }, { ...second, id: W2 }];
  const r2: RouteStop[] = [
    { end: at("10:00"), id: W3, place: c, saved: saved(doc({ location: [c.latitude, c.longitude] })), start: at("09:00") },
    { end: at("12:00"), id: W4, place: b, saved: saved(doc({ endLocation: [home.latitude, home.longitude], location: [b.latitude, b.longitude], previousStandstill: W3, previousStandstillLocation: [c.latitude, c.longitude], travelTimeFromLastVisitToEndLocation: "PT15M" })), start: at("11:00") },
  ];
  const stops = new Map([
    [R1, r1],
    [R2, r2],
  ]);
  const writesOf = (plan: ReturnType<typeof planDrop>): Record<string, string> =>
    Object.fromEntries(plan.writes.map((one) => [one.work, one.kind === "legs" ? `${one.trip.from ?? "start"}>${one.trip.to}${one.home ? "+home" : ""}` : one.kind]));
  // X (W1) moved onto R2 between W3 and W4: X from W3; W4 from X; R1's W2 from the start, still the day's last.
  const between = planDrop({ dayOf: () => dayOf, moves: [{ place: a, to: { end: at("10:45"), row: R2, start: at("10:15") }, work: W1 }], rows, stops });
  assert.deepEqual(writesOf(between), { [W1]: `${W3}>${W1}`, [W2]: `start>${W2}+home`, [W4]: `${W1}>${W4}+home` });
  // X moved to the end of R2: X with home, the former last (W4) without home (its own trip still holds).
  const toEnd = planDrop({ dayOf: () => dayOf, moves: [{ place: a, to: { end: at("13:30"), row: R2, start: at("13:00") }, work: W1 }], rows, stops });
  assert.deepEqual(writesOf(toEnd), { [W1]: `${W4}>${W1}+home`, [W2]: `start>${W2}+home`, [W4]: "keep" });
  const kept = toEnd.writes.find((one) => one.work === W4);
  assert.ok(kept?.kind === "keep" && kept.document.travelTimeFromLastVisitToEndLocation === undefined && kept.document.previousStandstill === W3);
  // X was the day's last (W2 leaves R1): the stop before it there (W1) gets its trip home.
  const lastLeaves = planDrop({ dayOf: () => dayOf, moves: [{ place: b, to: { end: at("13:30"), row: R2, start: at("13:00") }, work: W2 }], rows, stops });
  assert.deepEqual(writesOf(lastLeaves), { [W1]: `start>${W1}+home`, [W2]: `${W4}>${W2}+home`, [W4]: "keep" });
  // Unschedule: X cleared; the stop that followed it from the stop before it there.
  const off = planDrop({ dayOf: () => dayOf, moves: [{ work: W1 }], rows, stops });
  assert.deepEqual(writesOf(off), { [W1]: "clear", [W2]: `start>${W2}+home` });
  // Three legs at most for one moved work item: two on its new row, one on its old (the drop table).
  assert.ok(legsOf(between.writes).length <= 5 && between.writes.length <= 5);
  // A moved work item with no place: its column cleared.
  assert.deepEqual(writesOf(planDrop({ dayOf: () => dayOf, moves: [{ to: { end: at("10:45"), row: R2, start: at("10:15") }, work: W1 }], rows, stops }))[W1], "clear");
  // A drop on a row with no start or end: nothing can be measured, the column is cleared.
  assert.equal(writesOf(planDrop({ dayOf: () => dayOf, moves: [{ place: a, to: { end: at("10:45"), row: "r9", start: at("10:15") }, work: W1 }], rows, stops }))[W1], "clear");

  // ---------------------------------------------------------------- the move's documents: the saved request
  const table = travelTableOf(
    {
      answeredAt: "2026-11-21T04:04:07Z",
      distancesMeters: [
        [0, 13689],
        [13689, 0],
      ],
      durationsSeconds: [
        [0, 1022],
        [1061, 0],
      ],
      locations: [
        [home.latitude, home.longitude],
        [a.latitude, a.longitude],
      ],
      pairsNotStored: [],
      profile: "car",
      provider: "chronaosrm",
    },
    [
      [home.latitude, home.longitude],
      [a.latitude, a.longitude],
    ],
  );
  assert.ok(table);
  // W1 to R1's start, a day of its own: from the start, and home, all from the table.
  const alone = planDrop({ dayOf: () => dayOf, moves: [{ place: a, to: { end: at("10:00") + 86_400_000, row: R1, start: at("09:00") + 86_400_000 }, work: W1 }], rows, stops });
  const resolved = resolveWrites(alone.writes, (leg) => tableAnswer(table, leg), 1.25);
  const moved = resolved.find((one) => one.work === W1);
  assert.ok(moved?.document);
  assert.deepEqual(
    { ...moved.document },
    {
      calculatedAt: "2026-11-21T04:04:07Z",
      endLocation: [home.latitude, home.longitude],
      location: [a.latitude, a.longitude],
      method: "move",
      multiplier: 1.25,
      previousStandstill: "startLocation",
      previousStandstillLocation: [home.latitude, home.longitude],
      profile: "car",
      provider: "chronaosrm",
      travelDistanceFromLastVisitToEndLocationMeters: 13689,
      travelDistanceMetersFromPreviousStandstill: 13689,
      travelTimeFromLastVisitToEndLocation: "PT17M41S",
      travelTimeFromPreviousStandstill: "PT17M2S",
    },
  );
  // The saved request of a move with travel: the document's text as the case holds it (the case is a first stop).
  const request = json<{ travel: { work: string; version: string; travel?: string }[] }>("apply-request", "manual-move-with-travel.json");
  const sentDocument = readTravelDocument(request.travel[0]?.travel ?? "");
  assert.ok(sentDocument.ok);
  const firstOnly = { ...moved.document, endLocation: undefined, travelDistanceFromLastVisitToEndLocationMeters: undefined, travelTimeFromLastVisitToEndLocation: undefined };
  delete firstOnly.endLocation;
  delete firstOnly.travelTimeFromLastVisitToEndLocation;
  delete firstOnly.travelDistanceFromLastVisitToEndLocationMeters;
  assert.equal(writeTravelDocument(firstOnly), request.travel[0]?.travel);
  assert.deepEqual(
    manualRequest("op-8b1d3c2e-move-travel", [{ resource: R1, version: "1043", work: W1 }], [
      { travel: writeTravelDocument(firstOnly), version: "1043", work: W1 },
      { version: "988", work: W2 },
    ]),
    json("apply-request", "manual-move-with-travel.json"),
  );
  // Update travel: travel alone, no change; at most 250 rows a save.
  assert.deepEqual(manualRequest("op-8b1d3c2e-update-travel", [], [{ travel: writeTravelDocument(firstOnly), version: "1043", work: W1 }]), json("apply-request", "update-travel.json"));
  assert.throws(() => manualRequest("op", [], []));
  assert.throws(() => manualRequest("op", [], Array.from({ length: MOST_TRAVEL + 1 }, (_, index) => ({ version: "1", work: `w${index}` }))));
  assert.throws(() => manualRequest("op", [{ resource: R1, version: "1", work: W1 }], Array.from({ length: 6 }, (_, index) => ({ version: "1", work: `w${index}` }))), "five a change");
  // The save's answer with versions, in the order of records.
  const answered = (body: unknown) => async (): Promise<ActionAnswer> => ({ ok: true, outputs: { ResultJson: JSON.stringify(body) }, status: 200 });
  const withVersions = json<{ operationId: string }>("apply-result", "manual-saved-with-travel.json");
  const savedAnswer = await saveManual(answered(withVersions), "{s}", withVersions.operationId, [], [{ version: "1", work: W1 }]);
  assert.ok(savedAnswer.ok && savedAnswer.value.versions?.join(",") === "100001,100002");
  const badVersions = await saveManual(answered({ ...withVersions, versions: ["100001"] }), "{s}", withVersions.operationId, [], [{ version: "1", work: W1 }]);
  assert.ok(!badVersions.ok, "versions that don't match the records are no answer the board takes");

  // ---------------------------------------------------------------- the lookup: the saved exchange
  const legs: TravelLeg[] = [
    { fromPlace: home, resource: R1, to: W1, toPlace: a },
    { from: W1, fromPlace: a, resource: R1, toPlace: home },
    { from: W3, fromPlace: c, resource: R2, to: W2, toPlace: b },
  ];
  const asked: { name: string; parameters: Record<string, unknown> }[] = [];
  const lookupCall = async (requestIn: { name: string; parameters: Record<string, unknown> }): Promise<ActionAnswer> => {
    asked.push(requestIn);
    return { ok: true, outputs: { ResultJson: text("lookup-result", "answered.json") }, status: 200 };
  };
  const looked = await lookupTravel(lookupCall as never, "{8B1D3C2E-0000-4000-8000-000000000001}", legs, 1);
  assert.equal(asked[0]?.name, "chr_AdapterTravelLookup");
  assert.deepEqual(JSON.parse(String(asked[0]?.parameters.RequestJson)), json("lookup-request", "drop-between-two-rows.json"), "record ids only, never places or codes");
  assert.equal(asked[0]?.parameters.CalendarId, "8B1D3C2E-0000-4000-8000-000000000001");
  assert.ok(looked.ok);
  assert.deepEqual(looked.value.source, { answeredAt: "2026-11-21T04:04:07Z", profile: "car", provider: "chronaosrm" });
  assert.deepEqual(
    legs.map((leg) => looked.value.answers.get(`${leg.resource}|${leg.from ?? ""}|${leg.to ?? ""}`)?.kind),
    ["time", "time", "noPlace"],
  );
  const answer = json<Record<string, unknown>>("lookup-result", "answered.json");
  assert.equal(lookupAnswerOf({ ...answer, legs: (answer.legs as unknown[]).slice(1) }, legs, 1), undefined, "a leg missing: no answer");
  assert.equal(lookupAnswerOf({ ...answer, legs: (answer.legs as Record<string, unknown>[]).map((one, index) => (index === 0 ? { ...one, state: "guess" } : one)) }, legs, 1), undefined);
  assert.equal(lookupAnswerOf({ ...answer, answeredAt: "yesterday" }, legs, 1), undefined);
  // The lookup's places are the documents' places, as measured.
  const fromLookup = resolveWrites([{ home: legs[1] as TravelLeg, kind: "legs", trip: legs[0] as TravelLeg, work: W1 }], (leg) => looked.value.answers.get(`${leg.resource}|${leg.from ?? ""}|${leg.to ?? ""}`) ?? { kind: "missing" }, 1);
  assert.equal(fromLookup[0]?.document?.multiplier, 1, "the document names the factor its times include");
  assert.equal(fromLookup[0]?.document?.travelTimeFromPreviousStandstill, "PT17M2S");
  assert.equal(fromLookup[0]?.document?.travelTimeFromLastVisitToEndLocation, "PT17M41S");
  assert.equal(fromLookup[0]?.document?.travelDistanceFromLastVisitToEndLocationMeters, undefined, "metres only where held");
  // Each leg's other answers: no road and not on the map leave the document empty with their mark; no place with none; a leg not worked out with "missing".
  const write = { home: legs[1] as TravelLeg, kind: "legs" as const, trip: legs[0] as TravelLeg, work: W1 };
  assert.deepEqual(resolveWrites([write], () => ({ kind: "noRoad" }), 1.25), [{ mark: "noRoad", work: W1 }]);
  assert.deepEqual(resolveWrites([write], () => ({ kind: "notOnMap" }), 1.25), [{ mark: "notOnMap", work: W1 }]);
  assert.deepEqual(resolveWrites([write], () => ({ kind: "noPlace" }), 1.25), [{ work: W1 }]);
  assert.deepEqual(resolveWrites([write], () => ({ kind: "missing" }), 1.25), [{ mark: "missing", work: W1 }]);
  assert.equal(tableAnswer(undefined, legs[0] as TravelLeg).kind, "missing", "no table: every leg is asked");
  // The lookup answers road seconds: the board lengthens each by the setup's multiplier as it reads them (1022 s and
  // 1061 s at 1.5 are 1533 s and 1591.5 s, half up), and the document it writes names that multiplier.
  const longer = lookupAnswerOf(answer, legs, 1.5);
  assert.ok(longer);
  const longerLegs = legs.map((leg) => longer.answers.get(`${leg.resource}|${leg.from ?? ""}|${leg.to ?? ""}`));
  assert.deepEqual(longerLegs.map((one) => (one?.kind === "time" ? one.seconds : one?.kind)), [1533, 1592, "noPlace"]);
  assert.equal(longerLegs[0]?.kind === "time" ? longerLegs[0].meters : undefined, 13689, "metres are the road's");
  const longerDocument = resolveWrites([write], (leg) => longer.answers.get(`${leg.resource}|${leg.from ?? ""}|${leg.to ?? ""}`) ?? { kind: "missing" }, 1.5)[0]?.document;
  assert.deepEqual([longerDocument?.multiplier, longerDocument?.travelTimeFromPreviousStandstill, longerDocument?.travelTimeFromLastVisitToEndLocation], [1.5, "PT25M33S", "PT26M32S"]);
  assert.ok(longerDocument && writeTravelDocument(longerDocument).includes('"profile":"car","multiplier":1.5,"method":"move"'), "the member order of the plug-in");

  // ---------------------------------------------------------------- each outcome: its line and action
  const fault = (name: string): ReturnType<typeof refusalOf> => refusalOf({ error: { message: text("lookup-fault", name) }, ok: false, outputs: {}, status: 400 } as ActionAnswer);
  const lookupFault = (parameters: Record<string, string>, code = "service_unavailable") => ({ adapter: true, code, message: "Chrona’s sentence.", parameters: { step: "lookup", ...parameters }, status: 400 });
  const say = (refusal: Parameters<typeof outcomeOf>[0], update = false) => sayTravelOutcome(outcomeOf(refusal), update, englishBoardWords, String, "resources", () => "21 Nov, 14:30");
  assert.deepEqual(say(fault("free-five.json")), { action: "plan", offer: { subscribe: true, trial: true }, sentence: "Travel for this move isn’t worked out: Auto Schedule’s 5 free resources this month are used." });
  assert.deepEqual(outcomeOf(fault("free-five.json")), { free: 5, kind: "overFree", portalUrl: "https://portal.chrona365.com/", resources: 6, trialUsed: false });
  assert.deepEqual(say(lookupFault({ apiCode: "free_people_exceeded", free: "5", resources: "6", trialUsed: "true" }, "forbidden")).offer, { subscribe: true }, "Start free trial absent once used");
  assert.deepEqual(say(fault("timed-out.json")), { action: "update", sentence: englishBoardWords.sbTravelOutUnreachable });
  assert.deepEqual(say(lookupFault({ apiCode: "travel_allowance_used", retryAt: "2026-11-21T03:30:00Z" })).sentence, "Chrona’s travel service is at its limit, so travel for this move isn’t worked out. Try again after 21 Nov, 14:30.");
  assert.deepEqual(say(lookupFault({ apiCode: "travel_allowance_used" })).sentence, "Chrona’s travel service is at its limit, so travel for this move isn’t worked out. Try again later.");
  assert.equal(say(lookupFault({ apiCode: "travel_allowance_used" }), true).sentence, "Chrona’s travel service is at its limit, so travel isn’t updated. Try again later.");
  // Places Chrona has no travel for (travel sources design, "Failure states"): a place in no region, with the work items
  // and resources there by the names the board holds; places in more than one region, by the regions' names. Nothing
  // on the board can help. The action's refusal is cases/travel/lookup's `action`.
  const coverage = (name: string): Record<string, string> =>
    (JSON.parse(readFileSync(join(CASES, "..", "travel", "lookup", name), "utf8")) as { action: { parameters: Record<string, string> } }).action.parameters;
  const outsideFault = lookupFault(coverage("outside-coverage.json"), "invalid_data");
  assert.deepEqual(outcomeOf(outsideFault), { kind: "outside", places: [{ work: "b0000000-0000-4000-8000-000000000008" }] });
  const names = (place: { work: string } | { resource: string }): string | undefined => ("work" in place ? (place.work.startsWith("b") ? "WO-1008" : undefined) : "Ana Weber");
  const sayNamed = (refusal: Parameters<typeof outcomeOf>[0], update = false) => sayTravelOutcome(outcomeOf(refusal), update, englishBoardWords, String, "resources", () => undefined, names);
  assert.deepEqual(sayNamed(outsideFault), {
    action: "settings",
    detail: "Outside the regions: WO-1008",
    sentence: "Chrona can’t work out travel for this move: a place is outside the regions it covers. To plan without travel, turn Plan travel off in Scheduler settings.",
  });
  assert.deepEqual(sayNamed(outsideFault, true).sentence, "Travel isn’t updated: some places are outside the regions Chrona covers. To plan without travel, turn Plan travel off in Scheduler settings.");
  // A record the board holds no name for is counted, never named by its id; with no name at all the sentence stands alone.
  const two = lookupFault({ apiCode: "travel_outside_coverage", locations: "2", outside: JSON.stringify([{ resource: "a1" }, { work: "c1" }, { work: "b1" }]) }, "invalid_data");
  assert.equal(sayNamed(two).detail, "Outside the regions: Ana Weber, WO-1008 +1 more");
  assert.equal(say(two).detail, undefined);
  const mixedFault = lookupFault({ apiCode: "travel_regions_mixed", regions: "[\"eu\",\"au\"]" }, "invalid_data");
  assert.deepEqual(say(mixedFault), { action: "none", sentence: "Chrona can’t work out travel for this move: its places are in more than one region (Europe, Australia). Check the places’ coordinates." });
  assert.deepEqual(say(mixedFault, true), { action: "none", sentence: "Travel isn’t updated: the places are in more than one region (Europe, Australia). Check the places’ coordinates." });
  // A coverage refusal whose list can't be read, or that names a region the board has no name for: Chrona's own sentence, never another cause.
  for (const broken of <Record<string, string>[]>[{ apiCode: "travel_outside_coverage", locations: "1" }, { apiCode: "travel_outside_coverage", locations: "1", outside: "[{\"visitId\":\"x\"}]" }, { apiCode: "travel_regions_mixed", regions: "[\"eu\",\"mars\"]" }]) {
    assert.deepEqual(say(lookupFault(broken, "invalid_data")), { action: "update", detail: "Chrona’s sentence.", sentence: englishBoardWords.sbTravelOutNotSetUp }, JSON.stringify(broken));
  }
  // Chrona's travel service still starting when the tries ran out: the same code with `starting`, said as that.
  assert.deepEqual(say(lookupFault({ apiCode: "travel_provider_unavailable", starting: "true" })), { action: "update", sentence: "Chrona’s travel service is still starting. Try again in a minute." });
  assert.equal(say(lookupFault({ apiCode: "travel_provider_unavailable", starting: "true" }), true).sentence, englishBoardWords.sbTravelStarting);
  assert.equal(outcomeOf(lookupFault({ apiCode: "travel_provider_unavailable", starting: "false" })).kind, "provider");
  // The key's refusals are gone with the key: one the plug-in no longer sends is said with Chrona's own sentence.
  assert.equal(outcomeOf(lookupFault({ apiCode: "travel_key_refused" }, "invalid_data")).kind, "notSetUp");
  assert.equal(say(lookupFault({ apiCode: "travel_provider_unavailable" })).sentence, "Chrona’s travel service didn’t answer, so travel for this move isn’t worked out.");
  assert.equal(say(lookupFault({ apiCode: "travel_provider_unavailable" }), true).sentence, "Chrona’s travel service didn’t answer, so travel isn’t updated.");
  for (const code of ["travel_provider_unavailable", "travel_answer_unreadable"]) {
    assert.deepEqual(say(lookupFault({ apiCode: code })), { action: "update", sentence: englishBoardWords.sbTravelOutProvider }, code);
  }
  assert.deepEqual(say(lookupFault({ apiCode: "travel_fill_incomplete" }, "schedule_conflict")), { action: "update", sentence: englishBoardWords.sbTravelOutRun });
  for (const code of ["travel_not_configured", "travel_store_unavailable", "travel_store_unreadable"]) {
    assert.deepEqual(say(lookupFault({ apiCode: code })), { action: "update", detail: "Chrona’s sentence.", sentence: englishBoardWords.sbTravelOutNotSetUp }, code);
  }
  assert.deepEqual(say(lookupFault({ connection: "false" }, "prerequisite_missing")), { action: "settings", sentence: englishBoardWords.sbTravelOutNoAccount });
  assert.deepEqual(say(lookupFault({ apiCode: "payment_required" }, "forbidden")), { action: "plan", offer: { billing: true }, sentence: englishBoardWords.sbPlanPayment });
  assert.deepEqual(say(lookupFault({ apiCode: "plans_unreadable" })), { action: "update", sentence: englishBoardWords.sbTravelOutPlans });
  assert.deepEqual(say(lookupFault({ step: "session" })), { action: "update", sentence: englishBoardWords.sbTravelOutUnreachable });
  assert.deepEqual(say({ adapter: false, code: "network", message: "offline", parameters: {}, status: 0 }), { action: "update", sentence: englishBoardWords.sbTravelOutUnreachable });
  // Update travel's own words.
  assert.equal(say(lookupFault({ apiCode: "travel_provider_unavailable" }), true).sentence, englishBoardWords.sbTravelUpProvider);
  assert.equal(sayTravelOutcome({ kind: "limit", retryAt: "x" }, true, englishBoardWords, String, "resources", () => undefined).sentence, englishBoardWords.sbTravelUpLimit, "a time it can't write: no time");

  // ---------------------------------------------------------------- one bar for one cause
  // Where the board draws travel: the out-of-date bar alone; a move's line takes its place while it shows.
  assert.deepEqual(travelBars({ drawn: true, outcome: undefined, read: undefined, stale: true }), { outcome: false, stale: true });
  assert.deepEqual(travelBars({ drawn: true, outcome: "unreachable", read: undefined, stale: true }), { outcome: true, stale: false });
  // The read refused for places in no region: its bar stands, so a move's line of that cause and the out-of-date bar
  // (whose Update travel would be refused for the same places) do not; a line of another cause still shows.
  assert.deepEqual(travelBars({ drawn: true, outcome: "outside", read: "outside", stale: true }), { outcome: false, stale: false });
  assert.deepEqual(travelBars({ drawn: true, outcome: undefined, read: "regions", stale: true }), { outcome: false, stale: false });
  assert.deepEqual(travelBars({ drawn: true, outcome: "limit", read: "outside", stale: true }), { outcome: true, stale: false });
  // A layout that draws no travel has no read and no out-of-date bar: a move's line is the one place its cause shows.
  assert.deepEqual(travelBars({ drawn: false, outcome: "outside", read: "outside", stale: true }), { outcome: true, stale: false });
  assert.deepEqual(travelBars({ drawn: false, outcome: undefined, read: undefined, stale: true }), { outcome: false, stale: false });

  // ---------------------------------------------------------------- Update travel: every stale, missing or unreadable trip in view
  const inView = (stop: RouteStop): boolean => stop.start < at("23:59");
  const dirty = new Map([
    [R1, [{ ...first, saved: { kind: "unreadable" as const } }, second]],
    [R2, [r2[0] as RouteStop, { ...(r2[1] as RouteStop), place: a }]],
  ]);
  const update = updateWrites({ dayOf: () => dayOf, inView, rows, stops: dirty });
  assert.deepEqual(
    update.map((one) => (one.kind === "legs" ? `${one.work}:${one.trip.from ?? "start"}${one.home ? "+home" : ""}` : one.kind)),
    [`${W1}:start`, `${W4}:${W3}+home`],
    "the unreadable trip and the stale one (W4's place changed); the ones that hold are left",
  );
  assert.deepEqual(updateWrites({ dayOf: () => dayOf, inView: () => false, rows, stops: dirty }), [], "only the days in view");

  // ---------------------------------------------------------------- a saved trip with another factor is stale (travel sources design, "The saved document")
  // The day's two stops hold trips saved with 1.25. With the setup at 1.25 nothing is out of date.
  const holds = dayTravel(ends, [first, second]);
  assert.deepEqual(holds.map((one) => needsUpdate(one.state)), [false, false]);
  // The setup's factor changes to 1.5: the read marks each document (savedTravelOf), and its trip and its trip home
  // draw as saved, marked out of date, as a moved place's do.
  const other = (stop: RouteStop): RouteStop => (stop.saved?.kind === "document" ? { ...stop, saved: { ...stop.saved, otherFactor: true } } : stop);
  const changed = dayTravel(ends, [other(first), other(second)]);
  assert.deepEqual(
    changed.map((one) => (one.state.kind === "trip" ? [one.state.trip.seconds, one.state.trip.stale === true, one.state.home === undefined || one.state.home === "missing" ? one.state.home : one.state.home.stale === true] : one.state.kind)),
    [
      [600, true, undefined],
      [720, true, true],
    ],
  );
  assert.deepEqual(changed.map((one) => needsUpdate(one.state)), [true, true]);
  assert.deepEqual(
    savedRoute(ends, [other(first), other(second)], shift).filter((one) => one.kind === "trip").map((one) => [one.seconds, one.stale === true]),
    [
      [600, true],
      [720, true],
      [900, true],
    ],
    "drawn with the saved times, each marked",
  );
  // One stop saved with the setup's factor beside one saved with another: only the other is out of date.
  assert.deepEqual(dayTravel(ends, [first, other(second)]).map((one) => needsUpdate(one.state)), [false, true]);
  // Update travel rewrites them: each with its trip in, the day's last with its trip home; the new documents name the setup's factor.
  const rewrites = updateWrites({ dayOf: () => dayOf, inView: () => true, rows: new Map([[ends.id, ends]]), stops: new Map([[ends.id, [other(first), other(second)]]]) });
  assert.deepEqual(rewrites.map((one) => (one.kind === "legs" ? `${one.work}:${one.trip.from ?? "start"}${one.home ? "+home" : ""}` : one.kind)), [`${W1}:start`, `${W2}:${W1}+home`]);
  const rewritten = resolveWrites(rewrites, () => ({ fromPlace: [0, 0], kind: "time", seconds: 900, source: { answeredAt: "2026-11-23T01:00:00Z", profile: "car", provider: "simplerouting" }, toPlace: [1, 1] }), 1.5);
  assert.deepEqual(rewritten.map((one) => [one.document?.multiplier, one.document?.provider, one.document?.travelTimeFromPreviousStandstill]), [
    [1.5, "simplerouting", "PT15M"],
    [1.5, "simplerouting", "PT15M"],
  ]);
  // A stop that is no longer the day's last keeps its document less the trip home only when it includes the setup's
  // factor: one with another factor is not written again as it is (Apply would refuse it), and stays out of date.
  const W9 = "9a3bb189-8bf9-4888-9912-ace4e6543009";
  const afterwards = { place: a, to: { end: at("15:00"), row: ends.id, start: at("14:00") }, work: W9 };
  const keeps = planDrop({ dayOf: () => dayOf, moves: [afterwards], rows: new Map([[ends.id, ends]]), stops: new Map([[ends.id, [first, second]]]) });
  assert.deepEqual(keeps.writes.map((one) => `${one.work}:${one.kind}`).sort(), [`${W2}:keep`, `${W9}:legs`].sort());
  const keepsNot = planDrop({ dayOf: () => dayOf, moves: [afterwards], rows: new Map([[ends.id, ends]]), stops: new Map([[ends.id, [first, other(second)]]]) });
  assert.deepEqual(keepsNot.writes.map((one) => `${one.work}:${one.kind}`), [`${W9}:legs`]);
  assert.deepEqual(partsOf([1, 2, 3, 4, 5], 2), [[1, 2], [3, 4], [5]]);
  assert.equal(partsOf(Array.from({ length: 251 }, (_, index) => index), MOST_TRAVEL).length, 2);

  console.log("boardTravelSaved.spec: passed");
}

main().catch((cause: unknown) => {
  console.error(cause);
  process.exit(1);
});
