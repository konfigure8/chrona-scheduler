import type { MapPoint } from "./boardDetails";
import type { MapRoute } from "./boardMapPanel";
import { type ActionCall, type ApiFetch, notConnected, openSession, type RunSession } from "./boardRun";
import { coordinateKey, placeKey, TRAVEL_PATH } from "./boardTravel";
import { regionsOf, type TravelRegion } from "./boardTravelCoverage";
import type { Clock } from "./mapFile";

/*
 * The map's road lines (brief S17, "The map: design", part M3; "Data and the seam", the route lines' read): what the
 * board asks of Chrona's API, when, what it holds, and what it makes of each answer. The contract, with its saved
 * exchanges: packages/chrona-contracts/src/travel.ts (road lines), cases/travel/routes.
 *
 * - A line is the road's own or it is not drawn: no straight line and no guessed geometry (AGENTS.md 0.1). A trip with
 *   no line is counted, and its cause is said.
 * - Matt 2026-11-23: "road lines count nothing"; "no!" to waking a container when a board opens. Lines are asked only
 *   while the map panel is open and shows a day, never during a drag, and never twice for the same route and stops in
 *   a visit. The board holds them in memory for the open map and drops them when a row's stops change; Chrona's server
 *   stores each trip's line beside its road time, with the same expiry.
 * - A read takes at most 12 routes. More are asked in turn, the rows in focus first in a call of their own: a limit
 *   met by asking again, never by leaving routes out.
 * - A trip's time and distance are never read from a line: they have one home, the saved travel.
 *
 * No React, no PCF types and no map library (unit/boardRoadLines.spec.ts).
 */

/** The path of the read on Chrona's API, and its bounds. */
export const ROAD_LINES_PATH = `${TRAVEL_PATH}/routes`;
export const ROUTES_A_READ = 12;
export const PLACES_A_ROUTE = 100;
/** The board waits this long for a read (its session and its answer); the server ends its own work inside it. */
export const ROAD_LINES_WAIT_MS = 30_000;
/** Lines are asked this long after the last change of what the map shows. */
export const ROAD_LINES_SETTLE_MS = 300;

/** A point of a line: latitude, then longitude. */
export type LinePoint = readonly [number, number];

// ---------------------------------------------------------------- the line

/**
 * An encoded polyline of 6 decimals (Google's algorithm with a factor of 1,000,000), latitude then longitude, as its
 * points. Undefined for text that is not one: a character outside the alphabet, a number cut short, a point off the
 * globe, or fewer than two points.
 */
export function decodeLine(text: string): LinePoint[] | undefined {
  const points: LinePoint[] = [];
  let at = 0;
  let latitude = 0;
  let longitude = 0;
  const next = (): number | undefined => {
    let result = 0;
    let shift = 0;
    for (;;) {
      if (at >= text.length) {
        return undefined;
      }
      const value = text.charCodeAt(at) - 63;
      at += 1;
      if (value < 0 || value > 63 || shift > 30) {
        return undefined;
      }
      result += (value & 0x1f) * 2 ** shift;
      shift += 5;
      if (value < 0x20) {
        return result % 2 === 1 ? -(result + 1) / 2 : result / 2;
      }
    }
  };
  while (at < text.length) {
    const north = next();
    const east = north === undefined ? undefined : next();
    if (north === undefined || east === undefined) {
      return undefined;
    }
    latitude += north;
    longitude += east;
    if (Math.abs(latitude) > 90_000_000 || Math.abs(longitude) > 180_000_000) {
      return undefined;
    }
    points.push([latitude / 1_000_000, longitude / 1_000_000]);
  }
  return points.length < 2 ? undefined : points;
}

const millionths = (value: number): number => Math.round(value * 1_000_000);
const samePoint = (one: LinePoint, other: LinePoint): boolean => millionths(one[0]) === millionths(other[0]) && millionths(one[1]) === millionths(other[1]);

/**
 * Where a line is cut into legs: the place of each waypoint among the line's points, in order (a waypoint in the
 * middle can be two points running; the first is taken). Undefined when a waypoint is no point of the line, or the
 * line does not start at the first and end at the last: that line is drawn whole.
 */
export function cutLine(points: readonly LinePoint[], waypoints: readonly LinePoint[]): number[] | undefined {
  const cuts: number[] = [];
  let from = 0;
  for (const waypoint of waypoints) {
    let found = -1;
    for (let index = from; index < points.length; index += 1) {
      const point = points[index];
      if (point !== undefined && samePoint(point, waypoint)) {
        found = index;
        break;
      }
    }
    if (found < 0) {
      return undefined;
    }
    cuts.push(found);
    from = found;
  }
  // The last waypoint is the line's last point: where the line ends on the same point twice, the cut is the end.
  const last = waypoints[waypoints.length - 1];
  const end = points[points.length - 1];
  if (cuts.length < 2 || cuts[0] !== 0 || last === undefined || end === undefined || !samePoint(end, last)) {
    return undefined;
  }
  cuts[cuts.length - 1] = points.length - 1;
  return cuts;
}

// ---------------------------------------------------------------- a row's day as runs of places

/** A place of a route as driven: the row's start place, a stop (by its work item and its number), or where the day ends. */
export type RouteNode = { readonly kind: "start" } | { readonly kind: "stop"; readonly id: string; readonly number: number } | { readonly kind: "end" };

/**
 * A run of a row's day: two or more places next to each other, each with a location, in the order driven. A row's day
 * is one run, from its start place through its stops to where the day ends (the end place, else the start place). A
 * stop with no location breaks it in two, since no trip to or from that stop is known; a run of more than 100 places
 * is asked in parts that share the place they meet at. `key` is the row, the day and the places to 5 decimals: the
 * same key is the same route and stops.
 */
export interface RouteRun {
  readonly key: string;
  readonly row: string;
  readonly nodes: readonly RouteNode[];
  readonly places: readonly MapPoint[];
}

const SLOT_ENDS = "\n";
const slotOf = (key: string): string => key.slice(0, key.indexOf(SLOT_ENDS));

export function routeRuns(route: MapRoute, day: string): RouteRun[] {
  const runs: RouteRun[] = [];
  let nodes: RouteNode[] = [];
  let places: MapPoint[] = [];
  const close = (): void => {
    // Parts of at most PLACES_A_ROUTE places; each next part starts on the place the one before ends on.
    for (let from = 0; nodes.length - from >= 2; from += PLACES_A_ROUTE - 1) {
      const part = places.slice(from, from + PLACES_A_ROUTE);
      runs.push({ key: `${route.row}@${day}${SLOT_ENDS}${part.map(placeKey).join(">")}`, nodes: nodes.slice(from, from + PLACES_A_ROUTE), places: part, row: route.row });
    }
    nodes = [];
    places = [];
  };
  if (route.stops.length === 0) {
    return runs;
  }
  if (route.start) {
    nodes.push({ kind: "start" });
    places.push(route.start);
  }
  for (const stop of route.stops) {
    if (!stop.place) {
      close();
      continue;
    }
    nodes.push({ id: stop.id, kind: "stop", number: stop.number });
    places.push(stop.place);
  }
  const home = route.end ?? route.start;
  if (home && nodes.length > 0) {
    nodes.push({ kind: "end" });
    places.push(home);
  }
  close();
  return runs;
}

// ---------------------------------------------------------------- the read

/** One route of a read: the board's id for it in that read, and its places to 5 decimals, latitude then longitude. */
export interface AskedRoute {
  readonly id: string;
  readonly locations: readonly (readonly [number, number])[];
}

export const askedRoute = (run: RouteRun, id: string): AskedRoute => ({ id, locations: run.places.map((place) => [Number(coordinateKey(place.latitude)), Number(coordinateKey(place.longitude))] as const) });

export type RoadLineCode = "travel_outside_coverage" | "travel_regions_mixed" | "no_road" | "travel_allowance_used" | "travel_provider_unavailable" | "travel_answer_unreadable";
const CODES: readonly string[] = ["travel_outside_coverage", "travel_regions_mixed", "no_road", "travel_allowance_used", "travel_provider_unavailable", "travel_answer_unreadable"];

/** A leg of a line: from one place of the run to a later one (the next, unless the line could not be cut), by their positions in the run. */
export interface RoadLeg {
  readonly from: number;
  readonly to: number;
  readonly points: readonly LinePoint[];
}

/** What Chrona answered for one route: its legs and the places not on the map; or why it has no line; or an answer the board can't read. */
export type RoadAnswer =
  | { readonly kind: "drawn"; readonly legs: readonly RoadLeg[]; readonly offMap: readonly number[] }
  | { readonly kind: "refused"; readonly code: Exclude<RoadLineCode, "travel_answer_unreadable">; readonly regions?: readonly TravelRegion[]; readonly retryAt?: number; readonly starting: boolean }
  | { readonly kind: "unreadable" };

const pointOf = (value: unknown): LinePoint | undefined => {
  if (!Array.isArray(value) || value.length !== 2) {
    return undefined;
  }
  const [latitude, longitude] = value as unknown[];
  return typeof latitude === "number" && typeof longitude === "number" && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? [latitude, longitude] : undefined;
};
const position = (value: unknown, count: number): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0 && value < count;

/**
 * One route of the answer, read strictly, for a route of `count` places. A route with pieces: each piece's line must
 * decode, and its places must lie inside the route, after the piece before and never across a place not on the map. A
 * route with a code: one of the read's codes, with what it names. Anything else is unreadable, and nothing is drawn.
 */
export function roadAnswerOf(entry: unknown, count: number): RoadAnswer {
  const read = entry as { pieces?: unknown; notOnMap?: unknown; code?: unknown; parameters?: unknown } | null;
  if (!read || typeof read !== "object") {
    return { kind: "unreadable" };
  }
  if (read.pieces !== undefined) {
    if (!Array.isArray(read.pieces) || read.code !== undefined || (read.notOnMap !== undefined && !Array.isArray(read.notOnMap))) {
      return { kind: "unreadable" };
    }
    const offMap = (read.notOnMap ?? []) as unknown[];
    if (!offMap.every((one) => position(one, count))) {
      return { kind: "unreadable" };
    }
    const legs: RoadLeg[] = [];
    let after = 0;
    for (const one of read.pieces as unknown[]) {
      const piece = one as { from?: unknown; line?: unknown; waypoints?: unknown } | null;
      if (!piece || typeof piece !== "object" || !position(piece.from, count) || typeof piece.line !== "string" || !Array.isArray(piece.waypoints) || piece.waypoints.length < 2) {
        return { kind: "unreadable" };
      }
      const waypoints = (piece.waypoints as unknown[]).map(pointOf);
      const last = piece.from + waypoints.length - 1;
      const points = decodeLine(piece.line);
      // No piece holds a place not on the map, and none starts before the one before it ends.
      if (!points || waypoints.some((point) => point === undefined) || piece.from < after || last >= count || offMap.some((off) => off >= (piece.from as number) && off <= last)) {
        return { kind: "unreadable" };
      }
      after = last + 1;
      const cuts = cutLine(points, waypoints as LinePoint[]);
      if (!cuts) {
        // A line that cannot be cut at every place is drawn whole: its legs get the route's tooltip, not a guessed trip.
        legs.push({ from: piece.from, points, to: last });
        continue;
      }
      const first = piece.from;
      cuts.slice(1).forEach((cut, index) => {
        legs.push({ from: first + index, points: points.slice(cuts[index], cut + 1), to: first + index + 1 });
      });
    }
    return { kind: "drawn", legs, offMap };
  }
  if (typeof read.code !== "string" || !CODES.includes(read.code)) {
    return { kind: "unreadable" };
  }
  if (read.code === "travel_answer_unreadable") {
    return { kind: "unreadable" };
  }
  const parameters = (read.parameters && typeof read.parameters === "object" ? read.parameters : {}) as { regions?: unknown; retryAt?: unknown; starting?: unknown };
  const code = read.code as Exclude<RoadLineCode, "travel_answer_unreadable">;
  if (code === "travel_regions_mixed") {
    // The sentence names the regions: without them the answer says nothing the board can show.
    const regions = regionsOf(parameters.regions);
    return regions ? { code, kind: "refused", regions, starting: false } : { kind: "unreadable" };
  }
  const retryAt = typeof parameters.retryAt === "string" ? Date.parse(parameters.retryAt) : Number.NaN;
  return { code, kind: "refused", starting: code === "travel_provider_unavailable" && parameters.starting === true, ...(code === "travel_allowance_used" && !Number.isNaN(retryAt) ? { retryAt } : {}) };
}

/**
 * What a read came to: an answer for each route asked, in order; or the whole read failed; or the environment has no
 * Chrona connection. Any answer but 200 is the whole read's failure (the store's 503 `travel_store_unavailable` and
 * 500 `travel_store_unreadable` among them); `travel_not_configured` is one Try again can't change.
 */
export type LinesRead =
  | { readonly kind: "answered"; readonly answers: readonly RoadAnswer[] }
  | { readonly kind: "failed"; readonly cause: ReadFailure; readonly detail: string }
  | { readonly kind: "unconnected" };
export type LinesAsk = (routes: readonly AskedRoute[]) => Promise<LinesRead>;
/** Why a whole read failed. `notConfigured`: Chrona's travel service has no source set up for the read; Try again can't change it. */
/** `busy`: Chrona took no more reads from the account this minute (429 rate_limited); a minute later it does. */
export type ReadFailure = "timeout" | "network" | "refused" | "unreadable" | "notConfigured" | "busy";

/** One read of the road lines with a solve session: 1 to 12 routes. The answer is read strictly: one entry a route, in the request's order. */
export async function readRoadLines(api: ApiFetch, session: RunSession, routes: readonly AskedRoute[], signal?: AbortSignal): Promise<LinesRead> {
  try {
    const response = await api(`${session.apiBaseUrl}${ROAD_LINES_PATH}`, {
      body: JSON.stringify({ routes }),
      headers: { Accept: "application/json", Authorization: `Bearer ${session.token}`, "Content-Type": "application/json" },
      method: "POST",
      ...(signal ? { signal } : {}),
    });
    const raw = await response.text();
    let body: unknown;
    try {
      body = raw ? (JSON.parse(raw) as unknown) : undefined;
    } catch {
      body = undefined;
    }
    if (response.status !== 200) {
      const code = (body as { code?: unknown } | undefined)?.code;
      if (response.status === 403 && (code === "consent_required" || code === "environment_claim_required")) {
        return { kind: "unconnected" };
      }
      if (response.status === 429) {
        return { cause: "busy", detail: `429${typeof code === "string" ? ` ${code}` : ""}`, kind: "failed" };
      }
      return { cause: code === "travel_not_configured" ? "notConfigured" : "refused", detail: `${response.status}${typeof code === "string" ? ` ${code}` : ""}`, kind: "failed" };
    }
    const answered = (body as { routes?: unknown } | undefined)?.routes;
    if (!Array.isArray(answered) || answered.length !== routes.length || answered.some((one, index) => (one as { id?: unknown } | null)?.id !== routes[index]?.id)) {
      return { cause: "unreadable", detail: "the answer does not hold one entry for each route asked, in order", kind: "failed" };
    }
    return { answers: (answered as unknown[]).map((one, index) => roadAnswerOf(one, routes[index]?.locations.length ?? 0)), kind: "answered" };
  } catch (problem) {
    return { cause: "network", detail: problem instanceof Error ? problem.message : String(problem), kind: "failed" };
  }
}

/**
 * The board's read: a solve session, then the lines, both inside ROAD_LINES_WAIT_MS. Past it the read is given up and
 * says so. Each read logs its routes, what came of them and its milliseconds, never a coordinate (AGENTS.md 8).
 */
export function linesAsker(call: ActionCall, recordId: string, api: ApiFetch, clock: Clock, log: (line: string) => void = (line) => console.info(line)): LinesAsk {
  return (routes) => {
    const started = clock.now();
    const stop = typeof AbortController === "undefined" ? undefined : new AbortController();
    const read = async (): Promise<LinesRead> => {
      const session = await openSession(call, recordId);
      if (!session.ok) {
        return notConnected(session.refusal) ? { kind: "unconnected" } : { cause: "refused", detail: `the solve session was refused (${session.refusal.code})`, kind: "failed" };
      }
      return readRoadLines(api, session.value, routes, stop?.signal);
    };
    return new Promise<LinesRead>((resolve) => {
      let done = false;
      const end = (result: LinesRead): void => {
        if (done) {
          return;
        }
        done = true;
        cancel();
        const count = (kind: RoadAnswer["kind"]): number => (result.kind === "answered" ? result.answers.filter((one) => one.kind === kind).length : 0);
        log(JSON.stringify({ event: "board.map.lines", routes: routes.length, result: result.kind === "failed" ? result.cause : result.kind, drawn: count("drawn"), refused: count("refused"), unreadable: count("unreadable"), ms: clock.now() - started }));
        resolve(result);
      };
      const cancel = clock.after(ROAD_LINES_WAIT_MS, () => {
        stop?.abort();
        end({ cause: "timeout", detail: `no answer within ${ROAD_LINES_WAIT_MS / 1000} s`, kind: "failed" });
      });
      read()
        .then(end)
        .catch((problem: unknown) => end({ cause: "network", detail: problem instanceof Error ? problem.message : String(problem), kind: "failed" }));
    });
  };
}

// ---------------------------------------------------------------- what the board holds, and when it asks

/** A run's lines as the board holds them: being read; answered; or not read, and why. Absent: not asked yet. */
export type RunState = { readonly kind: "reading" } | RoadAnswer | { readonly kind: "failed"; readonly cause: ReadFailure } | { readonly kind: "unconnected" };

/** Whether Try again can change a run's state: a failed read, a source that was down, starting or at its limit, an answer that could not be read. */
export function retryable(state: RunState): boolean {
  switch (state.kind) {
    case "failed":
      return state.cause !== "notConfigured";
    case "unreadable":
    case "unconnected":
      return true;
    case "refused":
      return state.code === "travel_allowance_used" || state.code === "travel_provider_unavailable";
    default:
      return false;
  }
}

/**
 * The road lines of one board, held in memory for the open map over the visit (Chrona's server stores each trip's line
 * beside its road time, with the same expiry). `want` says which runs the open map panel
 * draws now, the rows in focus apart: the reader asks for those it does not hold, ROAD_LINES_SETTLE_MS after the last
 * change, at most ROUTES_A_READ a read, one read at a time, the rows in focus first in a call of their own. While
 * `dragging` it asks nothing; it asks once the drag ends. A run it holds is never asked again in the visit, also not
 * one refused for a cause that stands (outside coverage, two regions, no road), and also not after the panel was
 * closed and opened again; `retry` asks again for what Try again can help. A row's runs of a day whose places changed
 * are dropped. A read that fails as a whole ends the asking: its runs and those still waiting say the cause. `close`
 * (the panel closes) asks no more until the panel wants lines again; `stop` (the board goes) drops everything.
 */
export class RoadLineReader {
  private readonly held = new Map<string, RunState>();
  private first: readonly RouteRun[] = [];
  private rest: readonly RouteRun[] = [];
  private dragging = false;
  private cancel: (() => void) | undefined;
  private reading = false;
  private stopped = false;
  private readonly listeners = new Set<() => void>();

  public constructor(
    private readonly ask: LinesAsk,
    private readonly clock: Clock,
  ) {}

  /** The open panel hears when what is held changes; the answer ends the hearing. */
  public listen(changed: () => void): () => void {
    this.listeners.add(changed);
    return () => {
      this.listeners.delete(changed);
    };
  }

  private changed(): void {
    for (const listener of [...this.listeners]) {
      listener();
    }
  }

  public stateOf(key: string): RunState | undefined {
    return this.held.get(key);
  }

  public want(first: readonly RouteRun[], rest: readonly RouteRun[], dragging: boolean): void {
    if (this.stopped) {
      return;
    }
    this.dragging = dragging;
    if (dragging) {
      // A drag draws rows as the drop would leave them: nothing is asked and nothing held is dropped until it ends.
      this.cancel?.();
      this.cancel = undefined;
      return;
    }
    this.first = first;
    this.rest = rest;
    // A row's day whose places changed: what was held for it is dropped.
    const wanted = new Map<string, Set<string>>();
    for (const run of [...first, ...rest]) {
      const slot = slotOf(run.key);
      wanted.set(slot, (wanted.get(slot) ?? new Set<string>()).add(run.key));
    }
    let dropped = false;
    for (const key of [...this.held.keys()]) {
      const keys = wanted.get(slotOf(key));
      if (keys && !keys.has(key)) {
        this.held.delete(key);
        dropped = true;
      }
    }
    if (dropped) {
      this.changed();
    }
    this.cancel?.();
    this.cancel = undefined;
    if (this.pending(this.first).length + this.pending(this.rest).length === 0) {
      return;
    }
    this.cancel = this.clock.after(ROAD_LINES_SETTLE_MS, () => {
      this.cancel = undefined;
      void this.read();
    });
  }

  /** The runs not held and not being read, each key once. */
  private pending(runs: readonly RouteRun[]): RouteRun[] {
    const seen = new Set<string>();
    return runs.filter((run) => !this.held.has(run.key) && !seen.has(run.key) && seen.add(run.key) !== undefined);
  }

  private async read(): Promise<void> {
    if (this.reading) {
      return;
    }
    this.reading = true;
    try {
      for (;;) {
        if (this.stopped || this.dragging) {
          return;
        }
        const inFocus = this.pending(this.first);
        const batch = (inFocus.length > 0 ? inFocus : this.pending(this.rest)).slice(0, ROUTES_A_READ);
        if (batch.length === 0) {
          return;
        }
        for (const run of batch) {
          this.held.set(run.key, { kind: "reading" });
        }
        this.changed();
        const result = await this.ask(batch.map((run, index) => askedRoute(run, String(index))));
        if (this.stopped) {
          return;
        }
        // A run dropped meanwhile (its stops changed) takes no answer.
        const settle = (run: RouteRun, state: RunState): void => {
          if (this.held.get(run.key)?.kind === "reading") {
            this.held.set(run.key, state);
          }
        };
        if (result.kind === "answered") {
          batch.forEach((run, index) => settle(run, result.answers[index] ?? { kind: "unreadable" }));
          this.changed();
          continue;
        }
        // The read failed as a whole: its runs, and those still waiting, say why. Nothing more is asked until Try again.
        const state: RunState = result.kind === "unconnected" ? { kind: "unconnected" } : { cause: result.cause, kind: "failed" };
        batch.forEach((run) => settle(run, state));
        for (const run of [...this.pending(this.first), ...this.pending(this.rest)]) {
          this.held.set(run.key, state);
        }
        this.changed();
        return;
      }
    } finally {
      this.reading = false;
    }
  }

  /** Try again: what a new read can change is asked again, at once. */
  public retry(): void {
    if (this.stopped) {
      return;
    }
    for (const [key, state] of [...this.held]) {
      if (retryable(state)) {
        this.held.delete(key);
      }
    }
    this.changed();
    this.cancel?.();
    this.cancel = undefined;
    void this.read();
  }

  /** The panel closes: nothing is wanted, so nothing more is asked. What is held stays for the visit. */
  public close(): void {
    this.first = [];
    this.rest = [];
    this.dragging = false;
    this.cancel?.();
    this.cancel = undefined;
  }

  public stop(): void {
    this.stopped = true;
    this.cancel?.();
    this.cancel = undefined;
    this.held.clear();
    this.listeners.clear();
  }
}

// ---------------------------------------------------------------- what the map draws and says

/** A leg the map draws: its row, the two places it joins, and its points. `whole`: a line that could not be cut, drawn as one. */
export interface DrawnLeg {
  readonly key: string;
  readonly row: string;
  readonly from: RouteNode;
  readonly to: RouteNode;
  readonly whole: boolean;
  readonly points: readonly LinePoint[];
}

/** A sentence over the map: why some routes have no line. `retry`: Try again can help. */
export type RoadNotice =
  | { readonly kind: "unconnected"; readonly retry: false }
  | { readonly kind: "outside"; readonly retry: false }
  | { readonly kind: "mixed"; readonly row: string; readonly regions: readonly TravelRegion[]; readonly retry: false }
  | { readonly kind: "noRoad"; readonly row: string; readonly retry: false }
  /** The source is at its limit; `retryAt` when every route at the limit names a time: the latest. */
  | { readonly kind: "limit"; readonly retryAt?: number; readonly retry: true }
  | { readonly kind: "starting"; readonly retry: true }
  /** Chrona took no more road line reads from the account this minute. */
  | { readonly kind: "busy"; readonly retry: true }
  | { readonly kind: "failed"; readonly routes: number; readonly retry: true }
  /** Chrona's travel service has no source set up for these routes: the same sentence as a failure, and no Try again. */
  | { readonly kind: "notSetUp"; readonly routes: number; readonly retry: false }
  | { readonly kind: "unreadable"; readonly routes: number; readonly retry: true }
  | { readonly kind: "slow"; readonly routes: number; readonly retry: true };

export interface LinesSummary {
  /** Runs being read, or waiting to be. */
  readonly reading: number;
  readonly legs: readonly DrawnLeg[];
  /** Trips between two places of a run that have no line, of the runs that are settled. */
  readonly noLine: number;
  /** Places Chrona's source can't put on a road, with the trips each leaves undrawn. */
  readonly offMap: readonly { readonly row: string; readonly node: RouteNode; readonly trips: number }[];
  readonly notices: readonly RoadNotice[];
}

/** What the map draws and says of the runs it shows (the rows not hidden), from what the reader holds. */
export function linesSummary(runs: readonly RouteRun[], stateOf: (key: string) => RunState | undefined): LinesSummary {
  const legs: DrawnLeg[] = [];
  const offMap: { row: string; node: RouteNode; trips: number }[] = [];
  const notices: RoadNotice[] = [];
  const rows = { failed: new Set<string>(), notSetUp: new Set<string>(), slow: new Set<string>(), unreadable: new Set<string>() };
  let reading = 0;
  let busy = false;
  let noLine = 0;
  let unconnected = false;
  let outside = false;
  let starting = false;
  let limit: { retryAt: number | undefined } | undefined;
  const mixed: RoadNotice[] = [];
  const noRoad: RoadNotice[] = [];
  for (const run of runs) {
    const state = stateOf(run.key);
    const trips = run.nodes.length - 1;
    if (state === undefined || state.kind === "reading") {
      reading += 1;
      continue;
    }
    if (state.kind === "drawn") {
      let drawn = 0;
      for (const leg of state.legs) {
        const from = run.nodes[leg.from];
        const to = run.nodes[leg.to];
        if (from && to) {
          drawn += leg.to - leg.from;
          legs.push({ from, key: `${run.key}#${leg.from}`, points: leg.points, row: run.row, to, whole: leg.to - leg.from > 1 });
        }
      }
      noLine += trips - drawn;
      for (const at of state.offMap) {
        const node = run.nodes[at];
        if (node) {
          offMap.push({ node, row: run.row, trips: (at > 0 ? 1 : 0) + (at < trips ? 1 : 0) });
        }
      }
      continue;
    }
    noLine += trips;
    if (state.kind === "unconnected") {
      unconnected = true;
    } else if (state.kind === "unreadable") {
      rows.unreadable.add(run.row);
    } else if (state.kind === "failed" && state.cause === "busy") {
      busy = true;
    } else if (state.kind === "failed") {
      (state.cause === "timeout" ? rows.slow : state.cause === "unreadable" ? rows.unreadable : state.cause === "notConfigured" ? rows.notSetUp : rows.failed).add(run.row);
    } else if (state.code === "travel_outside_coverage") {
      outside = true;
    } else if (state.code === "travel_regions_mixed") {
      if (!mixed.some((one) => one.kind === "mixed" && one.row === run.row)) mixed.push({ kind: "mixed", regions: state.regions ?? [], retry: false, row: run.row });
    } else if (state.code === "no_road") {
      if (!noRoad.some((one) => one.kind === "noRoad" && one.row === run.row)) noRoad.push({ kind: "noRoad", retry: false, row: run.row });
    } else if (state.code === "travel_allowance_used") {
      // One time for the sentence: the latest named; none when a route at the limit names none.
      limit = limit === undefined ? { retryAt: state.retryAt } : { retryAt: limit.retryAt === undefined || state.retryAt === undefined ? undefined : Math.max(limit.retryAt, state.retryAt) };
    } else if (state.starting) {
      starting = true;
    } else {
      rows.failed.add(run.row);
    }
  }
  if (unconnected) notices.push({ kind: "unconnected", retry: false });
  if (outside) notices.push({ kind: "outside", retry: false });
  notices.push(...mixed, ...noRoad);
  if (limit) notices.push({ kind: "limit", retry: true, ...(limit.retryAt === undefined ? {} : { retryAt: limit.retryAt }) });
  if (starting) notices.push({ kind: "starting", retry: true });
  if (busy) notices.push({ kind: "busy", retry: true });
  if (rows.failed.size > 0) notices.push({ kind: "failed", retry: true, routes: rows.failed.size });
  if (rows.notSetUp.size > 0) notices.push({ kind: "notSetUp", retry: false, routes: rows.notSetUp.size });
  if (rows.unreadable.size > 0) notices.push({ kind: "unreadable", retry: true, routes: rows.unreadable.size });
  if (rows.slow.size > 0) notices.push({ kind: "slow", retry: true, routes: rows.slow.size });
  return { legs, noLine, notices, offMap, reading };
}

/**
 * How a leg is drawn: the line in the route's colour over a casing in the map's ground colour, so it parts from the
 * roads under it; strong for the rows in focus (or every row when none is), quiet and thinner for the others; the pointer
 * takes it in a band LINE_PX.hit wide. The trip home after the day's last stop is the same width and the same colour as
 * the trips between stops, dashed over a solid casing (Matt 2026-11-23: "trip home dashed"; "same thickness and color"):
 * a different kind of trip, not a thinner one. The dash has square ends, so its 8 px and its 6 px gap stay as given at
 * every zoom, and the casing shows in the gaps in light and dark.
 */
export const LINE_PX = { casing: 8, hit: 16, line: 4, quiet: 2.5, quietCasing: 5.5 } as const;
export const QUIET_LINE_OPACITY = 0.38;
export const QUIET_CASING_OPACITY = 0.6;
export const HOME_DASH = "8 6";

export interface LineLook {
  readonly casing: { readonly weight: number; readonly opacity: number };
  readonly line: { readonly weight: number; readonly opacity: number; readonly lineCap: "round" | "butt"; readonly dashArray?: string };
}

export function lineLook(strength: "strong" | "quiet", home: boolean): LineLook {
  const quiet = strength === "quiet";
  return {
    casing: { opacity: quiet ? QUIET_CASING_OPACITY : 1, weight: quiet ? LINE_PX.quietCasing : LINE_PX.casing },
    line: { opacity: quiet ? QUIET_LINE_OPACITY : 1, weight: quiet ? LINE_PX.quiet : LINE_PX.line, ...(home ? { dashArray: HOME_DASH, lineCap: "butt" as const } : { lineCap: "round" as const }) },
  };
}
/**
 * A route before the run, in review (brief S17, "Review: before and proposed"): a neutral dotted line of round dots
 * 3.5 px wide over a casing in the map's ground colour, under every proposed line, so a road both routes take shows the
 * proposed route and a road the plan gives up shows dotted. The trip home is dotted as the rest: the dots say before,
 * not the kind of trip.
 */
export const BEFORE_LINE_PX = { casing: 7, line: 3.5 } as const;
export const BEFORE_DOTS = "1 7";
export function beforeLineLook(): LineLook {
  return { casing: { opacity: 0.9, weight: BEFORE_LINE_PX.casing }, line: { dashArray: BEFORE_DOTS, lineCap: "round", opacity: 1, weight: BEFORE_LINE_PX.line } };
}

/** The two corners of the smallest box that holds a leg's points: what a fit takes in beside the places, so a road that swings wide stays in view. */
export function legCorners(points: readonly LinePoint[]): MapPoint[] {
  if (points.length === 0) {
    return [];
  }
  const latitudes = points.map((point) => point[0]);
  const longitudes = points.map((point) => point[1]);
  return [
    { latitude: Math.min(...latitudes), longitude: Math.min(...longitudes) },
    { latitude: Math.max(...latitudes), longitude: Math.max(...longitudes) },
  ];
}
