/**
 * The map's road lines (SchedulerBoard/boardRoadLines.ts; brief S17, "The map: design", part M3): the line and its
 * legs, a row's day as runs of places, the read against the contract's saved exchanges, what is asked and when
 * (nothing during a drag, nothing twice, nothing with the panel closed, at most 12 routes a read), and what the map
 * says of each answer. The clock and the ask are this spec's own; the refusals no saved exchange holds are authored.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { MapPoint } from "../SchedulerBoard/boardDetails";
import type { MapRoute, MapStop } from "../SchedulerBoard/boardMapPanel";
import {
  type AskedRoute,
  askedRoute,
  cutLine,
  decodeLine,
  HOME_DASH,
  legCorners,
  LINE_PX,
  lineLook,
  type LinePoint,
  linesAsker,
  type LinesRead,
  linesSummary,
  PLACES_A_ROUTE,
  readRoadLines,
  retryable,
  ROAD_LINES_PATH,
  ROAD_LINES_SETTLE_MS,
  ROAD_LINES_WAIT_MS,
  type RoadAnswer,
  roadAnswerOf,
  RoadLineReader,
  type RouteRun,
  routeRuns,
  ROUTES_A_READ,
  type RunState,
} from "../SchedulerBoard/boardRoadLines";
import type { ActionCall, ApiFetch } from "../SchedulerBoard/boardRun";
import type { Clock } from "../SchedulerBoard/mapFile";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases");
const saved = (...path: string[]): string => readFileSync(join(CASES, ...path), "utf8");

interface Exchange {
  request: { method: string; path: string; body: { routes: AskedRoute[] } };
  response: { status: number; body: { routes: { id: string; pieces?: { from: number; line: string; waypoints: [number, number][] }[]; notOnMap?: number[]; code?: string }[] } };
}
const answered = JSON.parse(saved("travel", "routes", "answered.json")) as Exchange;
const offMiddle = JSON.parse(saved("travel", "routes", "off-map-in-the-middle.json")) as Exchange;

function clockOf(): Clock & { advance(ms: number): void; readonly waiting: number } {
  let now = 5_000;
  let timers: { at: number; run: () => void }[] = [];
  return {
    advance(ms) {
      now += ms;
      const due = timers.filter((timer) => timer.at <= now).sort((one, other) => one.at - other.at);
      timers = timers.filter((timer) => timer.at > now);
      for (const timer of due) timer.run();
    },
    after(ms, run) {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((one) => one !== timer);
      };
    },
    now: () => now,
    get waiting() {
      return timers.length;
    },
  };
}
const settled = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};
const same = (one: LinePoint | undefined, other: LinePoint | undefined): boolean => one !== undefined && other !== undefined && Math.round(one[0] * 1e6) === Math.round(other[0] * 1e6) && Math.round(one[1] * 1e6) === Math.round(other[1] * 1e6);

/** A line as the sources encode it (Google's algorithm, 6 decimals), for the spec's own lines. */
function encoded(points: readonly LinePoint[]): string {
  let text = "";
  let before: readonly [number, number] = [0, 0];
  for (const point of points) {
    const now = [Math.round(point[0] * 1e6), Math.round(point[1] * 1e6)] as const;
    for (const delta of [now[0] - before[0], now[1] - before[1]]) {
      let value = delta < 0 ? -2 * delta - 1 : 2 * delta;
      while (value >= 0x20) {
        text += String.fromCharCode((0x20 + (value % 0x20)) + 63);
        value = Math.floor(value / 0x20);
      }
      text += String.fromCharCode(value + 63);
    }
    before = now;
  }
  return text;
}

void (async () => {
  // ---------------------------------------------------------------- the line
  assert.deepEqual(decodeLine(encoded([[52.51628, 13.3777], [-36.84846, 174.76219], [0, 0]])), [[52.51628, 13.3777], [-36.84846, 174.76219], [0, 0]]);
  // Google's own example, read with 6 decimals: latitude, then longitude.
  assert.deepEqual(decodeLine("_p~iF~ps|U_ulLnnqC_mqNvxq`@"), [[3.85, -12.02], [4.07, -12.095], [4.3252, -12.6453]]);
  // Not a line: nothing, one point, a number cut short, a character outside the alphabet, a point off the globe.
  for (const broken of ["", "_p~iF~ps|U", "_p~iF~ps|U_ulL", "_p~iF ~ps|U_ulLnnqC", "_p~iF~ps|U_ulLnnqC\n", encoded([[52.5, 13.4], [95, 13.4]]), encoded([[52.5, 13.4], [52.5, 181]])]) {
    assert.equal(decodeLine(broken), undefined, `not a line: ${JSON.stringify(broken)}`);
  }
  // Cut at its places: each waypoint is a point of the line, in order; the first of two points running is taken, and the last is the line's end.
  const LINE: LinePoint[] = [[1, 1], [1, 2], [1, 3], [1, 3], [2, 3], [3, 3], [3, 3]];
  assert.deepEqual(cutLine(LINE, [[1, 1], [1, 3], [3, 3]]), [0, 2, 6]);
  // A route that comes back to a place it has passed: each place is found after the one before.
  assert.deepEqual(cutLine([[1, 1], [1, 2], [1, 1], [1, 2]], [[1, 1], [1, 2], [1, 1], [1, 2]]), [0, 1, 2, 3]);
  // A waypoint that is no point of the line, places out of order, a line that starts or ends elsewhere: it cannot be cut.
  assert.equal(cutLine(LINE, [[1, 1], [1, 2.5], [3, 3]]), undefined);
  assert.equal(cutLine(LINE, [[1, 3], [1, 1], [3, 3]]), undefined);
  assert.equal(cutLine(LINE, [[1, 2], [3, 3]]), undefined);
  assert.equal(cutLine(LINE, [[1, 1], [2, 3]]), undefined);

  // ---------------------------------------------------------------- the saved exchanges
  const asked: { url: string; method: string; headers: Record<string, string>; body?: string }[] = [];
  const api =
    (status: number, body: unknown): ApiFetch =>
    async (url, init) => {
      asked.push({ url, ...init });
      return { status, text: async () => (typeof body === "string" ? body : JSON.stringify(body)) };
    };
  const session = { apiBaseUrl: "https://api.chrona.example", limitSeconds: 60, token: "session-token" };
  const read = await readRoadLines(api(answered.response.status, answered.response.body), session, answered.request.body.routes);
  assert.equal(asked[0]?.url, `https://api.chrona.example${answered.request.path}`);
  assert.equal(answered.request.path, ROAD_LINES_PATH);
  assert.equal(asked[0]?.method, "POST");
  assert.deepEqual(asked[0]?.headers, { Accept: "application/json", Authorization: "Bearer session-token", "Content-Type": "application/json" });
  assert.deepEqual(JSON.parse(asked[0]?.body ?? ""), answered.request.body, "the request is the saved one");
  assert.ok(read.kind === "answered");
  const [berlin, auckland, atSea, tokyo, twoRegions] = read.answers;
  // Berlin, from Simple Routing, and Auckland, from Chrona's own source: one piece each, cut into a leg a trip.
  for (const [name, answer, index] of [["berlin", berlin, 0], ["auckland", auckland, 1]] as const) {
    assert.ok(answer?.kind === "drawn", name);
    assert.deepEqual(answer.legs.map((leg) => [leg.from, leg.to]), [[0, 1], [1, 2]], `${name}: a leg from each place to the next`);
    assert.deepEqual(answer.offMap, []);
    const piece = answered.response.body.routes[index]?.pieces?.[0];
    assert.ok(piece);
    const whole = decodeLine(piece.line);
    assert.ok(whole);
    // The line follows roads: many more points than places. Each leg starts on its place's point of the road and ends on the next one's.
    assert.ok(whole.length > 20 * piece.waypoints.length, `${name}: ${whole.length} points for ${piece.waypoints.length} places`);
    answer.legs.forEach((leg, at) => {
      assert.ok(same(leg.points[0], piece.waypoints[at]), `${name}: leg ${at} starts on its place`);
      assert.ok(same(leg.points[leg.points.length - 1], piece.waypoints[at + 1]), `${name}: leg ${at} ends on the next place`);
    });
    // The legs are the line and nothing else: joined at the places, they are its points in order.
    const joined = answer.legs.flatMap((leg, at) => (at === 0 ? leg.points : leg.points.slice(1)));
    assert.deepEqual(joined, whole, `${name}: the legs are the line, cut`);
  }
  // A place 66 km from any road at the route's end: the piece of the two places before it, and the place named.
  assert.ok(atSea?.kind === "drawn");
  assert.deepEqual(atSea.legs.map((leg) => [leg.from, leg.to]), [[0, 1]]);
  assert.deepEqual(atSea.offMap, [2]);
  // A place in no region, and places in two: a code each, with what it names.
  assert.deepEqual(tokyo, { code: "travel_outside_coverage", kind: "refused", starting: false });
  assert.deepEqual(twoRegions, { code: "travel_regions_mixed", kind: "refused", regions: ["eu", "nz"], starting: false });
  // A place off the map in the middle: a piece each side of it, and no leg to it, from it or across it.
  const middle = await readRoadLines(api(200, offMiddle.response.body), session, offMiddle.request.body.routes);
  assert.ok(middle.kind === "answered" && middle.answers[0]?.kind === "drawn");
  assert.deepEqual(middle.answers[0].legs.map((leg) => [leg.from, leg.to]), [[0, 1], [3, 4]]);
  assert.deepEqual(middle.answers[0].offMap, [2]);
  assert.ok(middle.answers[0].legs.every((leg) => leg.from !== 2 && leg.to !== 2 && leg.to - leg.from === 1));

  // ---------------------------------------------------------------- an answer read strictly
  const piece = answered.response.body.routes[0]?.pieces?.[0];
  assert.ok(piece);
  // A line that cannot be cut at every place is drawn whole, as one leg over its places: no leg of it is guessed.
  const uncut = roadAnswerOf({ id: "0", pieces: [{ ...piece, waypoints: [piece.waypoints[0], [52.6, 13.5], piece.waypoints[2]] }], provider: "simplerouting" }, 3);
  assert.ok(uncut.kind === "drawn");
  assert.deepEqual(uncut.legs.map((leg) => [leg.from, leg.to, leg.points.length]), [[0, 2, decodeLine(piece.line)?.length]]);
  // A route with no run of two places on the map: no pieces, and nothing drawn.
  assert.deepEqual(roadAnswerOf({ id: "0", notOnMap: [0, 1], pieces: [], provider: "chronaosrm" }, 2), { kind: "drawn", legs: [], offMap: [0, 1] });
  // Each refusal by its code. The limit carries its time when it names one; "starting" only with a source that did not answer.
  assert.deepEqual(roadAnswerOf({ code: "no_road", id: "0", message: "No road." }, 3), { code: "no_road", kind: "refused", starting: false });
  assert.deepEqual(roadAnswerOf({ code: "travel_allowance_used", id: "0", message: "x", parameters: { retryAt: "2026-11-24T00:00:00.000Z" } }, 3), { code: "travel_allowance_used", kind: "refused", retryAt: Date.parse("2026-11-24T00:00:00.000Z"), starting: false });
  assert.deepEqual(roadAnswerOf({ code: "travel_allowance_used", id: "0", message: "x" }, 3), { code: "travel_allowance_used", kind: "refused", starting: false });
  assert.deepEqual(roadAnswerOf({ code: "travel_allowance_used", id: "0", message: "x", parameters: { retryAt: "later" } }, 3), { code: "travel_allowance_used", kind: "refused", starting: false });
  assert.deepEqual(roadAnswerOf({ code: "travel_provider_unavailable", id: "0", message: "x", parameters: { starting: true } }, 3), { code: "travel_provider_unavailable", kind: "refused", starting: true });
  assert.deepEqual(roadAnswerOf({ code: "travel_provider_unavailable", id: "0", message: "x" }, 3), { code: "travel_provider_unavailable", kind: "refused", starting: false });
  assert.deepEqual(roadAnswerOf({ code: "travel_answer_unreadable", id: "0", message: "x" }, 3), { kind: "unreadable" });
  // Unreadable, and nothing drawn: a line that does not decode, a route with neither a line nor a code, a code the read
  // does not have, two regions that are not named, a piece outside its route, over the piece before, or across a place
  // not on the map, a waypoint that is no point.
  for (const broken of [
    undefined,
    null,
    "line",
    { id: "0" },
    { code: "travel_weather", id: "0", message: "x" },
    { code: "travel_regions_mixed", id: "0", message: "x" },
    { code: "travel_regions_mixed", id: "0", message: "x", parameters: { regions: ["eu", "mars"] } },
    { code: "no_road", id: "0", pieces: [piece] },
    { id: "0", pieces: "none" },
    { id: "0", pieces: [{ ...piece, line: "not a line" }] },
    { id: "0", pieces: [{ ...piece, line: 7 }] },
    { id: "0", pieces: [{ ...piece, from: 1 }] },
    { id: "0", pieces: [{ ...piece, from: -1 }] },
    { id: "0", pieces: [{ ...piece, waypoints: [piece.waypoints[0]] }] },
    { id: "0", pieces: [{ ...piece, waypoints: [piece.waypoints[0], [200, 13], piece.waypoints[2]] }] },
    { id: "0", pieces: [piece, piece] },
    { id: "0", notOnMap: [1], pieces: [piece] },
    { id: "0", notOnMap: [3], pieces: [piece] },
    { id: "0", notOnMap: "none", pieces: [piece] },
  ]) {
    assert.deepEqual(roadAnswerOf(broken, 3), { kind: "unreadable" }, `unreadable: ${JSON.stringify(broken)?.slice(0, 90)}`);
  }
  // The whole read: an answer that does not hold one entry a route, in the request's order, is unreadable; the door's
  // refusals; a silence.
  const two = answered.request.body.routes.slice(0, 2);
  const shuffled = await readRoadLines(api(200, { routes: [answered.response.body.routes[1], answered.response.body.routes[0]] }), session, two);
  assert.ok(shuffled.kind === "failed" && shuffled.cause === "unreadable");
  const short = await readRoadLines(api(200, { routes: [answered.response.body.routes[0]] }), session, two);
  assert.ok(short.kind === "failed" && short.cause === "unreadable");
  const garbled = await readRoadLines(api(200, "<html>"), session, two);
  assert.ok(garbled.kind === "failed" && garbled.cause === "unreadable");
  assert.deepEqual(await readRoadLines(api(403, { code: "environment_claim_required" }), session, two), { kind: "unconnected" });
  assert.deepEqual(await readRoadLines(api(403, { code: "consent_required" }), session, two), { kind: "unconnected" });
  assert.deepEqual(await readRoadLines(api(400, { code: "validation_error" }), session, two), { cause: "refused", detail: "400 validation_error", kind: "failed" });
  assert.deepEqual(await readRoadLines(api(401, undefined), session, two), { cause: "refused", detail: "401", kind: "failed" });
  // The read's store on Chrona's server can refuse the whole read: each is the read's failure, and Try again can
  // change it; a read with no source set up is a failure Try again can't change. Any other status is a failure too.
  const store = [
    { body: { code: "travel_store_unavailable", message: "The travel store can't be reached." }, cause: "refused", status: 503 },
    { body: { code: "travel_store_unreadable", message: "The travel store answered something unreadable." }, cause: "refused", status: 500 },
    { body: { code: "travel_not_configured", message: "No travel source is set up." }, cause: "notConfigured", status: 503 },
    { body: undefined, cause: "refused", status: 502 },
  ] as const;
  for (const refusal of store) {
    const failed = await readRoadLines(api(refusal.status, refusal.body), session, two);
    assert.deepEqual(failed, { cause: refusal.cause, detail: `${refusal.status}${refusal.body ? ` ${refusal.body.code}` : ""}`, kind: "failed" }, `${refusal.status} ${refusal.body?.code ?? ""}`);
    assert.equal(retryable({ cause: refusal.cause, kind: "failed" }), refusal.cause !== "notConfigured", `${refusal.status}: Try again where it can help`);
  }
  assert.deepEqual(await readRoadLines(async () => Promise.reject(new Error("offline")), session, two), { cause: "network", detail: "offline", kind: "failed" });

  // ---------------------------------------------------------------- a row's day as runs of places
  const at = (index: number): MapPoint => ({ latitude: 52.5 + index / 100, longitude: 13.4 + index / 100 });
  const HOME = at(0);
  const DEPOT = at(90);
  const stop = (number: number, place: MapPoint | undefined): MapStop => ({ count: 0, end: 0, id: `wo-${number}`, notOnMap: false, number, row: "anna", start: 0, travel: { kind: "none" }, ...(place ? { place } : {}) });
  const route = (stops: MapStop[], ends: { start?: MapPoint; end?: MapPoint } = { start: HOME }, row = "anna"): MapRoute => ({ row, stops, ...ends });
  const DAY = "2026-11-24";
  // From the start place through the stops to where the day ends: the end place, else the start place.
  const [whole, none] = [routeRuns(route([stop(1, at(1)), stop(2, at(2)), stop(3, at(3))], { end: DEPOT, start: HOME }), DAY), routeRuns(route([]), DAY)];
  assert.equal(whole.length, 1);
  assert.deepEqual(whole[0]?.nodes, [{ kind: "start" }, { id: "wo-1", kind: "stop", number: 1 }, { id: "wo-2", kind: "stop", number: 2 }, { id: "wo-3", kind: "stop", number: 3 }, { kind: "end" }]);
  assert.deepEqual(whole[0]?.places, [HOME, at(1), at(2), at(3), DEPOT]);
  assert.deepEqual(routeRuns(route([stop(1, at(1))]), DAY)[0]?.places, [HOME, at(1), HOME], "a day that ends where it starts");
  assert.deepEqual(none, [], "a row with no stops has no trip to draw");
  // No start place: the route starts at its first stop, and has no trip home.
  assert.deepEqual(routeRuns(route([stop(1, at(1)), stop(2, at(2))], {}), DAY)[0]?.nodes.map((node) => node.kind), ["stop", "stop"]);
  assert.deepEqual(routeRuns(route([stop(1, at(1))], {}), DAY), [], "one place is no trip");
  // A stop with no location breaks the day in two: no trip to it or from it is known, and none is drawn across it.
  const broken = routeRuns(route([stop(1, at(1)), stop(2, undefined), stop(3, at(3)), stop(4, at(4))]), DAY);
  assert.deepEqual(broken.map((run) => run.nodes.map((node) => (node.kind === "stop" ? node.number : node.kind))), [["start", 1], [3, 4, "end"]]);
  // More than 100 places: asked in parts of at most 100 that share the place they meet at, so every trip is in one part.
  const long = routeRuns(route(Array.from({ length: 150 }, (_, index) => stop(index + 1, at(index + 1)))), DAY);
  assert.deepEqual(long.map((run) => run.places.length), [PLACES_A_ROUTE, 53]);
  assert.deepEqual(long[0]?.places[99], long[1]?.places[0]);
  assert.equal(long.reduce((trips, run) => trips + run.nodes.length - 1, 0), 151, "every trip of the day, once");
  // The key is the row, the day and the places to 5 decimals: the same route and stops is the same key.
  const sameAgain = routeRuns(route([stop(1, { latitude: 52.510000004, longitude: 13.41 }), stop(2, at(2)), stop(3, at(3))], { end: DEPOT, start: HOME }), DAY);
  assert.equal(sameAgain[0]?.key, whole[0]?.key);
  assert.notEqual(routeRuns(route([stop(1, at(1)), stop(3, at(3)), stop(2, at(2))], { end: DEPOT, start: HOME }), DAY)[0]?.key, whole[0]?.key, "another order is another route");
  assert.notEqual(routeRuns(route([stop(1, at(1)), stop(2, at(2)), stop(3, at(3))], { end: DEPOT, start: HOME }), "2026-11-25")[0]?.key, whole[0]?.key);
  // The request: the board's id for the route in that read, and its places to 5 decimals, latitude then longitude.
  assert.deepEqual(askedRoute(sameAgain[0] as RouteRun, "0"), { id: "0", locations: [[52.5, 13.4], [52.51, 13.41], [52.52, 13.42], [52.53, 13.43], [53.4, 14.3]] });

  // ---------------------------------------------------------------- what is asked, and when
  const runOf = (row: string, places = 2, day = DAY): RouteRun => routeRuns(route(Array.from({ length: places }, (_, index) => stop(index + 1, at(index + 1 + row.length))), { start: HOME }, row), day)[0] as RouteRun;
  const DRAWN: RoadAnswer = { kind: "drawn", legs: [], offMap: [] };
  /** A reader whose reads the spec answers by hand. */
  const reading = (): { reader: RoadLineReader; clock: ReturnType<typeof clockOf>; calls: AskedRoute[][]; answer: (result?: LinesRead) => Promise<void>; changes: () => number } => {
    const clock = clockOf();
    const calls: AskedRoute[][] = [];
    const waiting: ((result: LinesRead) => void)[] = [];
    let changes = 0;
    const reader = new RoadLineReader((routes) => {
      calls.push([...routes]);
      return new Promise<LinesRead>((resolve) => waiting.push(resolve));
    }, clock);
    reader.listen(() => {
      changes += 1;
    });
    return {
      answer: async (result) => {
        const resolve = waiting.shift();
        assert.ok(resolve, "no read waits for an answer");
        resolve(result ?? { answers: (calls[calls.length - waiting.length - 1] ?? []).map(() => DRAWN), kind: "answered" });
        await settled();
      },
      calls,
      changes: () => changes,
      clock,
      reader,
    };
  };
  const [anna, ben, carla] = [runOf("anna"), runOf("ben"), runOf("carla")];
  {
    // Asked 300 ms after the last change, once: the rows in focus first, in a call of their own; then the rest.
    const { answer, calls, clock, reader } = reading();
    reader.want([], [anna, ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS - 1);
    await settled();
    assert.equal(calls.length, 0, "not before the map has settled");
    // The focus moves meanwhile: the wait starts again, and the read is the one the map then needs.
    reader.want([ben], [anna, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS - 1);
    await settled();
    assert.equal(calls.length, 0);
    clock.advance(1);
    await settled();
    assert.deepEqual(calls.map((call) => call.map((one) => one.locations)), [[askedRoute(ben, "0").locations]], "the row in focus, alone");
    assert.deepEqual(reader.stateOf(ben.key), { kind: "reading" });
    assert.equal(reader.stateOf(anna.key), undefined, "the others wait their turn");
    await answer();
    assert.deepEqual(calls[1]?.map((one) => one.locations), [askedRoute(anna, "0").locations, askedRoute(carla, "1").locations], "then the rest, in the board's order");
    assert.deepEqual(calls[1]?.map((one) => one.id), ["0", "1"], "ids of the read, once each");
    await answer();
    assert.equal(calls.length, 2);
    assert.deepEqual([anna, ben, carla].map((run) => reader.stateOf(run.key)?.kind), ["drawn", "drawn", "drawn"]);
    // Never twice for the same route and stops: the same runs wanted again, by any change of focus or day and back, ask nothing.
    reader.want([anna], [ben, carla], false);
    reader.want([], [anna, ben, carla], false);
    reader.want([], [runOf("anna"), runOf("ben"), runOf("carla")], false);
    clock.advance(10 * ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 2, "nothing is asked twice");
    assert.equal(clock.waiting, 0, "and nothing waits to be");
    // A row's stops change: what was held for that row's day is dropped, and the new route is asked. The others stay.
    const annaMoved = runOf("anna", 3);
    reader.want([], [annaMoved, ben, carla], false);
    assert.equal(reader.stateOf(anna.key), undefined, "dropped when the stops change");
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.deepEqual(calls[2]?.map((one) => one.locations), [askedRoute(annaMoved, "0").locations]);
    await answer();
    // Another day's route of the same row is another route; the first day's stays held for the way back.
    const annaNext = runOf("anna", 2, "2026-11-25");
    reader.want([], [annaNext], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 4);
    await answer();
    reader.want([], [annaMoved, ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 4, "the day before is still held");
  }
  {
    // Nothing during a drag, whatever the board draws meanwhile; once the drag ends, what the map then shows.
    const { answer, calls, clock, reader } = reading();
    reader.want([], [anna, ben], true);
    clock.advance(60_000);
    await settled();
    assert.equal(calls.length, 0, "nothing is asked during a drag");
    assert.equal(clock.waiting, 0);
    reader.want([], [anna, ben], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 1);
    await answer();
    // A drag starts with lines held: a row drawn as the drop would leave it drops nothing and asks nothing.
    reader.want([], [runOf("anna", 4), ben], true);
    clock.advance(60_000);
    await settled();
    assert.equal(calls.length, 1);
    assert.equal(reader.stateOf(anna.key)?.kind, "drawn", "the saved route's lines stay through the drag");
    // The drag ends where it began: nothing is asked.
    reader.want([], [anna, ben], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 1);
    // A drag that starts while a read is under way: the read ends, and the next waits for the drop.
    reader.want([], [anna, ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 2);
    reader.want([], [anna, ben, carla, runOf("dana")], true);
    await answer();
    assert.equal(calls.length, 2, "no next read while the drag lasts");
    reader.want([], [anna, ben, carla, runOf("dana")], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 3);
    assert.equal(calls[2]?.length, 1);
  }
  {
    // More than 12 routes: asked in turn, 12 a read, one read at a time, until every route is asked. None is left out.
    const { answer, calls, clock, reader } = reading();
    const many = Array.from({ length: 30 }, (_, index) => runOf(`row-${String(index).padStart(2, "0")}`, 2 + (index % 3)));
    reader.want([many[20] as RouteRun, many[21] as RouteRun], many.filter((_, index) => index !== 20 && index !== 21), false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 1, "one read at a time");
    assert.equal(calls[0]?.length, 2, "the rows in focus first, in their own call");
    await answer();
    assert.equal(calls.length, 2);
    await answer();
    assert.equal(calls.length, 3);
    await answer();
    await answer();
    assert.deepEqual(calls.map((call) => call.length), [2, ROUTES_A_READ, ROUTES_A_READ, 4]);
    assert.ok(many.every((run) => reader.stateOf(run.key)?.kind === "drawn"), "every route was asked");
    assert.equal(calls.flat().length, 30, "and none twice");
  }
  {
    // A refusal that stands is held as an answer; one a new read can change is asked again only on Try again.
    const { answer, calls, clock, reader } = reading();
    const outside: RoadAnswer = { code: "travel_outside_coverage", kind: "refused", starting: false };
    const limit: RoadAnswer = { code: "travel_allowance_used", kind: "refused", retryAt: 9_000_000, starting: false };
    reader.want([], [anna, ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    await answer({ answers: [outside, limit, DRAWN], kind: "answered" });
    reader.want([anna], [ben, carla], false);
    reader.want([], [anna, ben, carla], false);
    clock.advance(60_000);
    await settled();
    assert.equal(calls.length, 1, "a refused route is not asked again by itself");
    reader.retry();
    await settled();
    assert.deepEqual(calls[1]?.map((one) => one.locations), [askedRoute(ben, "0").locations], "Try again asks for the route at the limit, not for the one outside coverage");
    await answer();
    assert.deepEqual([anna, ben, carla].map((run) => reader.stateOf(run.key)?.kind), ["refused", "drawn", "drawn"]);
  }
  {
    // A read that fails as a whole: its routes and those still waiting say why, and nothing more is asked until Try again.
    const { answer, calls, clock, reader } = reading();
    const many = Array.from({ length: 14 }, (_, index) => runOf(`row-${String(index).padStart(2, "0")}`, 2 + (index % 3)));
    reader.want([], many, false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    await answer({ cause: "timeout", detail: "no answer within 30 s", kind: "failed" });
    assert.equal(calls.length, 1, "no read after one that failed");
    assert.ok(many.every((run) => { const state = reader.stateOf(run.key); return state?.kind === "failed" && state.cause === "timeout"; }));
    clock.advance(600_000);
    await settled();
    assert.equal(calls.length, 1, "no retry without end");
    reader.retry();
    await settled();
    assert.equal(calls[1]?.length, ROUTES_A_READ);
    await answer({ kind: "unconnected" });
    assert.ok(many.every((run) => reader.stateOf(run.key)?.kind === "unconnected"));
  }
  {
    // The panel closes before its lines are asked: nothing is asked with the panel closed.
    const { answer, calls, clock, reader } = reading();
    reader.want([], [anna, ben, carla], false);
    reader.close();
    clock.advance(60_000);
    await settled();
    assert.equal(calls.length, 0, "nothing is asked with the panel closed");
    assert.equal(clock.waiting, 0);
    // It opens again, and closes while a read of the rows in focus is under way: that read's answer is kept, and the
    // rest is not asked while the panel is closed.
    reader.want([anna], [ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.equal(calls.length, 1);
    reader.close();
    await answer();
    clock.advance(60_000);
    await settled();
    assert.equal(calls.length, 1, "no next read with the panel closed");
    assert.equal(reader.stateOf(anna.key)?.kind, "drawn");
    // Opened again in the same visit: what is held is not asked again; only the rest is.
    reader.want([], [anna, ben, carla], false);
    clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    assert.deepEqual(calls[1]?.map((one) => one.locations), [askedRoute(ben, "0").locations, askedRoute(carla, "1").locations]);
    await answer();
    // The board goes: everything is dropped, a read under way is answered to nobody, and nothing is asked again.
    const gone = reading();
    gone.reader.want([], [anna], false);
    gone.clock.advance(ROAD_LINES_SETTLE_MS);
    await settled();
    const before = gone.changes();
    gone.reader.stop();
    await gone.answer();
    assert.equal(gone.reader.stateOf(anna.key), undefined);
    assert.equal(gone.changes(), before, "a board that is gone is told nothing");
    gone.reader.want([], [anna], false);
    gone.reader.retry();
    gone.clock.advance(60_000);
    await settled();
    assert.equal(gone.calls.length, 1);
  }

  // ---------------------------------------------------------------- the board's read: the session, the wait, the log
  const caller = (reply: { fault?: string; session?: string }): ActionCall => () =>
    Promise.resolve(reply.fault !== undefined ? { error: { code: "400", message: reply.fault }, ok: false, outputs: {}, status: 400 } : { ok: true, outputs: { Session: reply.session }, status: 200 });
  const SCHEDULER = "11111111-1111-4111-8111-111111111111";
  const sessionJson = saved("adapter", "run-exchange", "session.json");
  {
    const clock = clockOf();
    const logged: string[] = [];
    const through = await linesAsker(caller({ session: sessionJson }), SCHEDULER, api(200, answered.response.body), clock, (line) => logged.push(line))(answered.request.body.routes);
    assert.ok(through.kind === "answered" && through.answers.length === 5);
    assert.equal(clock.waiting, 0, "the wait is called off once the read has answered");
    // The log: the routes and what came of them, never a coordinate.
    assert.deepEqual(JSON.parse(logged[0] ?? ""), { drawn: 3, event: "board.map.lines", ms: 0, refused: 2, result: "answered", routes: 5, unreadable: 0 });
    assert.ok(!/\d+\.\d{3,}/.test(logged[0] ?? ""), "no coordinate in the log");
    // No Chrona connection: known from the session's fault.
    assert.deepEqual(await linesAsker(caller({ fault: saved("adapter", "session-fault", "not-connected.json") }), SCHEDULER, api(200, {}), clock, () => undefined)(two), { kind: "unconnected" });
    const refused = await linesAsker(caller({ fault: "Something else." }), SCHEDULER, api(200, {}), clock, () => undefined)(two);
    assert.ok(refused.kind === "failed" && refused.cause === "refused");
    // No answer within 30 s: the read is given up, and says so.
    let given = false;
    const slow: ApiFetch = (_url, init) =>
      new Promise((_resolve, reject) => {
        init.signal?.addEventListener("abort", () => {
          given = true;
          reject(new Error("aborted"));
        });
      });
    const late = linesAsker(caller({ session: sessionJson }), SCHEDULER, slow, clock, () => undefined)(two);
    await settled();
    clock.advance(ROAD_LINES_WAIT_MS - 1);
    await settled();
    assert.equal(given, false);
    clock.advance(1);
    assert.deepEqual(await late, { cause: "timeout", detail: "no answer within 30 s", kind: "failed" });
    assert.equal(given, true, "the call is given up with the wait");
  }

  // ---------------------------------------------------------------- what the map draws and says
  const states = new Map<string, RunState>();
  const say = (runs: RouteRun[]): ReturnType<typeof linesSummary> => linesSummary(runs, (key) => states.get(key));
  const five = routeRuns(route([stop(1, at(1)), stop(2, at(2)), stop(3, at(3))], { end: DEPOT, start: HOME }), DAY)[0] as RouteRun;
  const P: LinePoint[] = [[1, 1], [1, 2]];
  // Not asked yet, and being read: the roads are being drawn, and nothing is counted as missing.
  assert.deepEqual(say([five, ben]), { legs: [], noLine: 0, notices: [], offMap: [], reading: 2 });
  states.set(five.key, { kind: "reading" });
  assert.equal(say([five]).reading, 1);
  // Drawn: a leg a trip, each with the two places it joins; the trip home is the leg to the end.
  states.set(five.key, { kind: "drawn", legs: [0, 1, 2, 3].map((from) => ({ from, points: P, to: from + 1 })), offMap: [] });
  const drawn = say([five]);
  assert.deepEqual(drawn.legs.map((leg) => [leg.from.kind === "stop" ? leg.from.number : leg.from.kind, leg.to.kind === "stop" ? leg.to.number : leg.to.kind, leg.whole]), [["start", 1, false], [1, 2, false], [2, 3, false], [3, "end", false]]);
  assert.equal(new Set(drawn.legs.map((leg) => leg.key)).size, 4);
  assert.deepEqual([drawn.noLine, drawn.reading, drawn.notices, drawn.offMap], [0, 0, [], []]);
  // A place not on the map in the middle: the two trips that touch it have no line, and the place is named with them.
  states.set(five.key, { kind: "drawn", legs: [{ from: 0, points: P, to: 1 }, { from: 3, points: P, to: 4 }], offMap: [2] });
  const gap = say([five]);
  assert.equal(gap.legs.length, 2);
  assert.equal(gap.noLine, 2, "the trip to the place and the trip from it");
  assert.deepEqual(gap.offMap, [{ node: { id: "wo-2", kind: "stop", number: 2 }, row: "anna", trips: 2 }]);
  assert.deepEqual(gap.notices, [], "the foot line names the place; no route is refused");
  // The place at the route's start or end: one trip touches it.
  states.set(five.key, { kind: "drawn", legs: [{ from: 1, points: P, to: 2 }, { from: 2, points: P, to: 3 }, { from: 3, points: P, to: 4 }], offMap: [0] });
  assert.deepEqual(say([five]).offMap, [{ node: { kind: "start" }, row: "anna", trips: 1 }]);
  assert.equal(say([five]).noLine, 1);
  // A line that could not be cut: drawn whole, over its trips, and none counted as missing.
  states.set(five.key, { kind: "drawn", legs: [{ from: 0, points: P, to: 4 }], offMap: [] });
  assert.deepEqual(say([five]).legs.map((leg) => leg.whole), [true]);
  assert.equal(say([five]).noLine, 0);
  // Each state of a route with no line has its sentence, and its trips are counted. Try again only where a new read can help.
  const noticeOf = (state: RunState): unknown => {
    states.set(five.key, state);
    const summary = say([five]);
    assert.equal(summary.noLine, 4, `${JSON.stringify(state)}: every trip of the route has no line`);
    assert.equal(summary.legs.length, 0);
    assert.equal(summary.notices.length, 1);
    assert.equal(summary.notices[0]?.retry, retryable(state), "Try again is offered where the reader asks again");
    return summary.notices[0];
  };
  assert.deepEqual(noticeOf({ code: "travel_outside_coverage", kind: "refused", starting: false }), { kind: "outside", retry: false });
  assert.deepEqual(noticeOf({ code: "travel_regions_mixed", kind: "refused", regions: ["eu", "nz"], starting: false }), { kind: "mixed", regions: ["eu", "nz"], retry: false, row: "anna" });
  assert.deepEqual(noticeOf({ code: "no_road", kind: "refused", starting: false }), { kind: "noRoad", retry: false, row: "anna" });
  assert.deepEqual(noticeOf({ code: "travel_allowance_used", kind: "refused", retryAt: 7_000, starting: false }), { kind: "limit", retry: true, retryAt: 7_000 });
  assert.deepEqual(noticeOf({ code: "travel_allowance_used", kind: "refused", starting: false }), { kind: "limit", retry: true });
  assert.deepEqual(noticeOf({ code: "travel_provider_unavailable", kind: "refused", starting: true }), { kind: "starting", retry: true });
  // The account's reads of a minute are used (429): busy, with Try again; never a failed read.
  assert.deepEqual(noticeOf({ cause: "busy", kind: "failed" }), { kind: "busy", retry: true });
  assert.deepEqual(noticeOf({ code: "travel_provider_unavailable", kind: "refused", starting: false }), { kind: "failed", retry: true, routes: 1 });
  assert.deepEqual(noticeOf({ kind: "unreadable" }), { kind: "unreadable", retry: true, routes: 1 });
  assert.deepEqual(noticeOf({ cause: "unreadable", kind: "failed" }), { kind: "unreadable", retry: true, routes: 1 });
  assert.deepEqual(noticeOf({ cause: "timeout", kind: "failed" }), { kind: "slow", retry: true, routes: 1 });
  assert.deepEqual(noticeOf({ cause: "network", kind: "failed" }), { kind: "failed", retry: true, routes: 1 });
  assert.deepEqual(noticeOf({ cause: "refused", kind: "failed" }), { kind: "failed", retry: true, routes: 1 });
  // No source set up: the failure's sentence, and no Try again, since a new read is refused the same way.
  assert.deepEqual(noticeOf({ cause: "notConfigured", kind: "failed" }), { kind: "notSetUp", retry: false, routes: 1 });
  // Not connected says what to do; Try again asks again once the environment is connected.
  states.set(five.key, { kind: "unconnected" });
  assert.deepEqual(say([five]).notices, [{ kind: "unconnected", retry: false }]);
  // Several routes: a sentence a cause, each row once; the limit's time is the latest named, and none when one names none.
  states.set(five.key, { code: "travel_allowance_used", kind: "refused", retryAt: 7_000, starting: false });
  states.set(ben.key, { code: "travel_allowance_used", kind: "refused", retryAt: 9_000, starting: false });
  states.set(carla.key, { cause: "network", kind: "failed" });
  states.set(anna.key, { cause: "network", kind: "failed" });
  assert.deepEqual(say([five, ben, carla, anna]).notices, [{ kind: "limit", retry: true, retryAt: 9_000 }, { kind: "failed", retry: true, routes: 2 }]);
  states.set(ben.key, { code: "travel_allowance_used", kind: "refused", starting: false });
  assert.deepEqual(say([five, ben]).notices, [{ kind: "limit", retry: true }]);
  // A hidden row's runs are not among those shown: nothing of it is drawn, counted or said.
  assert.deepEqual(say([]), { legs: [], noLine: 0, notices: [], offMap: [], reading: 0 });

  // How a leg is drawn. The trip home is the same width and colour as the trips between stops, dashed over a solid
  // casing (Matt 2026-11-23: "trip home dashed"; "same thickness and color"); a quiet row's trip home is as thin as its
  // other quiet legs, and dashed too.
  for (const strength of ["strong", "quiet"] as const) {
    const between = lineLook(strength, false);
    const home = lineLook(strength, true);
    assert.deepEqual(home.casing, between.casing, `${strength}: the same solid casing`);
    assert.equal(home.line.weight, between.line.weight, `${strength}: the same width`);
    assert.equal(home.line.opacity, between.line.opacity, `${strength}: the same strength`);
    assert.equal(between.line.dashArray, undefined, `${strength}: a trip between stops is solid`);
    assert.equal(home.line.dashArray, HOME_DASH, `${strength}: the trip home is dashed`);
    assert.equal(home.line.lineCap, "butt", "square dash ends keep the dash and its gap as given");
    assert.equal(between.line.lineCap, "round");
  }
  assert.equal(HOME_DASH, "8 6");
  assert.deepEqual([lineLook("strong", true).line.weight, lineLook("strong", true).casing.weight], [LINE_PX.line, LINE_PX.casing]);
  assert.ok(lineLook("quiet", false).line.weight < lineLook("strong", false).line.weight && lineLook("quiet", false).line.opacity < 1, "a quiet row is thinner and faint");
  // What a fit takes in of a leg: the corners of the box that holds it.
  assert.deepEqual(legCorners([[52.5, 13.4], [52.7, 13.1], [52.4, 13.3]]), [{ latitude: 52.4, longitude: 13.1 }, { latitude: 52.7, longitude: 13.4 }]);
  assert.deepEqual(legCorners([]), []);

  console.log("boardRoadLines.spec: ok");
})().catch((cause: unknown) => {
  console.error(cause);
  process.exitCode = 1;
});
