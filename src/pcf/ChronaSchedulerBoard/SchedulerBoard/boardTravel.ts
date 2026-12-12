import type { MapPoint } from "./boardDetails";
import { type Allowances, NO_ALLOWANCES, firstTrip, tripHome } from "./boardCommute";
import type { PlacementSpan } from "./boardPlacement";
import type { PlanShiftRead, RunPlanRead } from "./boardProposal";
import { API_TIMEOUT_MS, type ApiFailure, type ApiFetch, type Answered, type RunSession } from "./boardRun";
import { type DurationWords, sayDistance, sayTravelTime } from "./boardRunState";
import { type BoardWords, fill } from "./boardStrings";
import { leftOutOfTravel } from "./boardTravelCoverage";
import { holdsHome, instantOf, type Place, START_LOCATION, samePlace, type SavedTravel, savedTravelOf, TRAVEL_PROFILES, TRAVEL_PROVIDERS, travelSeconds, type TravelMethod } from "./boardTravelDocument";

/*
 * Travel on the board's timeline and the row's efficiency bar (Chrona Data Wrangler, brief S17b; Matt 2026-11-20:
 * "2, to scale plus the efficiency bar - because timefold is our guide and it makes best sense"):
 * - a trip is drawn to scale, from the stop it leaves to the stop it reaches, then a thin dotted wait until the next
 *   service starts; a trip to held work (a located fixed break) and to work under way is drawn the same way, and the
 *   trip home after the last stop where the plan's shift metrics give it (`travelTimeFromLastVisitToEndLocation`);
 * - in review the times are the plan's own itinerary (Timefold's `arrivalTime`, `travelTimeFromPreviousStandstill`);
 *   after Apply and on a load they are derived from the account's stored travel times (the lead's answer 7), read once
 *   a load with `POST /solve/field-service-routing/v1/travel-times`, stored pairs only, never a provider call;
 * - the store holds road times; the board lengthens each by the setup's travel time adjustment (adjustedSeconds), as
 *   the solver does, where it reads the table and a lookup's answer. A plan's and a saved document's times arrive adjusted;
 * - the efficiency bar splits each row's shift time into service, travel, waiting, breaks and unused time, as Timefold's
 *   row summary does (https://docs.timefold.ai/field-service-routing/latest/user-guide/visualizations), one rule before
 *   and after Apply: the work as drawn and the trips and waits drawn (the plan's itinerary times in review);
 * - a manual drop whose trip before or after it does not fit is warned or refused by the scheduler's setting (Matt
 *   2026-11-20: "A board setting : should the board warn or refuse").
 * A pair the store does not hold is "not worked out yet", never a guess; a pair no road connects says so; a read that
 * fails draws no travel at all (AGENTS.md 0.1). No React and no PCF types: tested as it is (unit/boardTravel.spec.ts).
 */

// ---------------------------------------------------------------- places

/** A coordinate rounded to 5 decimal places, half away from zero, as text: the store's key (cases/travel/coordinate-rounding.json). */
export function coordinateKey(value: number): string {
  if (!Number.isFinite(value)) {
    throw new Error("A coordinate is a finite number.");
  }
  // Rounded on its decimal digits, not on the binary double: 52.123455 is "52.12346" as the run builder writes it.
  const [whole = "0", fraction = ""] = Math.abs(value).toFixed(10).split(".");
  // A coordinate is at most 180 degrees: its hundred-thousandths stay well inside a safe integer.
  const rounded = Number(`${whole}${fraction.slice(0, 5)}`) + (Number(fraction.charAt(5)) >= 5 ? 1 : 0);
  const text = String(rounded).padStart(6, "0");
  return `${value < 0 && rounded !== 0 ? "-" : ""}${text.slice(0, -5)}.${text.slice(-5)}`;
}

/** A place's key: its two coordinates as the store keys them. */
export const placeKey = (point: MapPoint): string => `${coordinateKey(point.latitude)},${coordinateKey(point.longitude)}`;

/** The read's request: each place once, rounded as the store keys it, latitude then longitude, in the order first met. */
export function travelRequest(points: readonly MapPoint[]): { readonly locations: readonly (readonly [number, number])[] } {
  const seen = new Set<string>();
  const locations: [number, number][] = [];
  for (const point of points) {
    const key = placeKey(point);
    if (!seen.has(key)) {
      seen.add(key);
      locations.push([Number(coordinateKey(point.latitude)), Number(coordinateKey(point.longitude))]);
    }
  }
  return { locations };
}

// ---------------------------------------------------------------- the travel time adjustment

/**
 * A road time lengthened by the setup's travel time adjustment, in whole seconds: Timefold's
 * `adjustedTravelTime = multiplier * mapTravelTime` (the board sets no `extraTime`), worked out in exact decimals and
 * rounded half up, as the solver's read of the table rounds it (packages/chrona-contracts,
 * cases/travel/adjustment/adjusted-seconds.json; unit/boardTravel.spec.ts holds both to it). The multiplier's decimal
 * is the shortest that reads back as the number (`String`): 1.13 times 50 is 56.5 and rounds to 57, where binary
 * floating point gives 56.49999999999999. A value that is no whole road time or no plain decimal is refused.
 */
export function adjustedSeconds(roadSeconds: number, multiplier: number): number {
  const text = String(multiplier);
  if (!Number.isInteger(roadSeconds) || roadSeconds < 0 || !Number.isFinite(multiplier) || multiplier <= 0 || !/^\d+(\.\d+)?$/.test(text)) {
    throw new Error("A travel time is whole seconds from zero up, and its multiplier a plain decimal above zero.");
  }
  const [whole = "0", fraction = ""] = text.split(".");
  const scale = 10 ** fraction.length;
  const product = roadSeconds * Number(`${whole}${fraction}`);
  if (!Number.isSafeInteger(product)) {
    throw new Error("A travel time this long is not worked out.");
  }
  const down = Math.floor(product / scale);
  return down + ((product - down * scale) * 2 >= scale ? 1 : 0);
}

/** A trip with the adjustment in its time; a trip with no time, and a trip from a place to itself (0 seconds), as it is. */
export const adjustedTrip = (trip: Trip, multiplier: number): Trip => (trip.kind === "trip" ? { ...trip, seconds: adjustedSeconds(trip.seconds, multiplier) } : trip);

/** A table of road times as the board uses it: every trip lengthened by the setup's multiplier. A place to itself stays 0. */
export function adjustedTable(road: TravelTable, multiplier: number): TravelTable {
  // Refused here, once, when the multiplier is no plain decimal: never at a drag.
  adjustedSeconds(0, multiplier);
  return { ...road, trip: (from, to) => adjustedTrip(road.trip(from, to), multiplier) };
}

// ---------------------------------------------------------------- the stored table

/** One trip between two places, as the stored table holds it. */
export type Trip =
  /** A trip the store holds: its time (as the board holds it, with the setup's travel time adjustment), and its length where the provider gave one. */
  | { readonly kind: "trip"; readonly seconds: number; readonly meters?: number }
  /** No run has worked it out yet, or the board read no table holding the place: never estimated. */
  | { readonly kind: "notStored" }
  /** The provider found no road between the two places. */
  | { readonly kind: "noRoad" }
  /** A place the map service can't place (a lookup's answer): no trip to or from it. */
  | { readonly kind: "notOnMap" };

/** Who worked a table's or a lookup's trips out and when (Chrona's answer): a move's document takes them. */
export interface TravelSource {
  readonly provider: string;
  readonly profile: string;
  /** A UTC instant in whole seconds. */
  readonly answeredAt: string;
}

export interface TravelTable {
  readonly trip: (from: MapPoint, to: MapPoint) => Trip;
  /** How many places it holds. */
  readonly size: number;
  /** Who answered it and when; absent for a table of one place, which no call answered. */
  readonly source?: TravelSource;
}

/** A table's or a lookup's `provider`, `profile` and `answeredAt`, read strictly: codes the board knows and an instant in whole seconds. */
export function travelSourceOf(body: unknown): TravelSource | undefined {
  const read = body as { provider?: unknown; profile?: unknown; answeredAt?: unknown } | null | undefined;
  if (!read || typeof read.provider !== "string" || typeof read.profile !== "string" || typeof read.answeredAt !== "string") {
    return undefined;
  }
  const at = instantOf(read.answeredAt);
  return TRAVEL_PROVIDERS.includes(read.provider) && TRAVEL_PROFILES.includes(read.profile) && at !== undefined ? { answeredAt: at, profile: read.profile, provider: read.provider } : undefined;
}

/**
 * A table with more pairs in it: a lookup's answers join the table the board holds, so the next drag draws them with no
 * read (brief S17, slice 1, "A drop by hand", step 3). Undefined base: the answered pairs alone.
 */
export function withPairs(base: TravelTable | undefined, pairs: readonly { readonly from: MapPoint; readonly to: MapPoint; readonly trip: Trip }[], source?: TravelSource): TravelTable {
  const known = new Map(pairs.map((one) => [`${placeKey(one.from)}>${placeKey(one.to)}`, one.trip]));
  const places = new Set(pairs.flatMap((one) => [placeKey(one.from), placeKey(one.to)]));
  return {
    size: Math.max(base?.size ?? 0, places.size),
    trip: (from, to) => {
      const own = known.get(`${placeKey(from)}>${placeKey(to)}`);
      if (own) {
        return own;
      }
      return base ? base.trip(from, to) : placeKey(from) === placeKey(to) ? { kind: "trip", meters: 0, seconds: 0 } : { kind: "notStored" };
    },
    ...(base?.source ? { source: base.source } : source ? { source } : {}),
  };
}

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const length = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;

/**
 * The stored table the read answered (Chrona's `travelTimes` shape with `pairsNotStored`), read strictly: its places
 * are the ones sent, in their order; each row holds a time or null for every place; a distance only with a time; each
 * pair not stored is a null. Undefined when it is not that shape: the board then draws no travel and says so.
 */
export function travelTableOf(body: unknown, sent: readonly (readonly [number, number])[]): TravelTable | undefined {
  const read = body as { locations?: unknown; durationsSeconds?: unknown; distancesMeters?: unknown; pairsNotStored?: unknown } | null | undefined;
  if (!read || typeof read !== "object" || !Array.isArray(read.locations) || read.locations.length !== sent.length) {
    return undefined;
  }
  const keys: string[] = [];
  for (let index = 0; index < sent.length; index += 1) {
    const one = (read.locations as unknown[])[index];
    const mine = sent[index];
    if (!Array.isArray(one) || one.length !== 2 || typeof one[0] !== "number" || typeof one[1] !== "number" || !mine) {
      return undefined;
    }
    const key = placeKey({ latitude: one[0], longitude: one[1] });
    if (key !== placeKey({ latitude: mine[0], longitude: mine[1] }) || keys.includes(key)) {
      return undefined;
    }
    keys.push(key);
  }
  const n = keys.length;
  const square = (value: unknown, cell: (one: unknown) => boolean): value is unknown[][] =>
    Array.isArray(value) && value.length === n && value.every((row) => Array.isArray(row) && row.length === n && row.every((one) => one === null || cell(one)));
  const source = travelSourceOf(body);
  if (!square(read.durationsSeconds, whole) || !square(read.distancesMeters, length) || !Array.isArray(read.pairsNotStored) || !source) {
    return undefined;
  }
  const seconds = read.durationsSeconds as (number | null)[][];
  const meters = read.distancesMeters as (number | null)[][];
  for (let from = 0; from < n; from += 1) {
    for (let to = 0; to < n; to += 1) {
      const time = seconds[from]?.[to];
      const distance = meters[from]?.[to];
      if ((from === to && time !== 0) || (time === null && distance !== null)) {
        return undefined;
      }
    }
  }
  const notStored = new Set<string>();
  for (const pair of read.pairsNotStored as unknown[]) {
    if (!Array.isArray(pair) || pair.length !== 2 || !whole(pair[0]) || !whole(pair[1]) || pair[0] >= n || pair[1] >= n || pair[0] === pair[1] || seconds[pair[0]]?.[pair[1]] !== null) {
      return undefined;
    }
    notStored.add(`${pair[0]},${pair[1]}`);
  }
  const indexOf = new Map(keys.map((key, index) => [key, index]));
  return {
    size: n,
    source,
    trip: (fromPoint, toPoint) => {
      const fromKey = placeKey(fromPoint);
      const toKey = placeKey(toPoint);
      if (fromKey === toKey) {
        return { kind: "trip", meters: 0, seconds: 0 };
      }
      const from = indexOf.get(fromKey);
      const to = indexOf.get(toKey);
      if (from === undefined || to === undefined) {
        return { kind: "notStored" };
      }
      const time = seconds[from]?.[to];
      if (time === null || time === undefined) {
        return notStored.has(`${from},${to}`) ? { kind: "notStored" } : { kind: "noRoad" };
      }
      const distance = meters[from]?.[to];
      return { kind: "trip", seconds: time, ...(distance === null || distance === undefined ? {} : { meters: distance }) };
    },
  };
}

/** The path of the read on Chrona's API. */
export const TRAVEL_PATH = "/solve/field-service-routing/v1/travel-times";

/**
 * Reads the account's stored travel times between the places sent (one call). It asks no provider and fills nothing:
 * a pair no run has worked out comes back as not stored. A refusal, a network failure or an answer that is not the
 * table's shape is a failure the board shows; nothing is drawn in its place. The store's road times are lengthened by
 * the setup's `multiplier` here, where the board reads them. A refusal for places Chrona has no travel for
 * (`travel_outside_coverage`, `travel_regions_mixed`) carries what it names: the positions of those places in the
 * request, or the regions.
 */
export async function readTravelTable(api: ApiFetch, session: RunSession, points: readonly MapPoint[], multiplier: number): Promise<Answered<TravelTable>> {
  const request = travelRequest(points);
  if (request.locations.length < 2) {
    // One place or none: every trip is to itself, and no call is made; no call answered it, so it names no source.
    return { ok: true, value: { ...withPairs(undefined, []), size: request.locations.length } };
  }
  const stop = typeof AbortController === "undefined" ? undefined : new AbortController();
  const timer = stop ? setTimeout(() => stop.abort(), API_TIMEOUT_MS) : undefined;
  try {
    const response = await api(`${session.apiBaseUrl}${TRAVEL_PATH}`, {
      body: JSON.stringify(request),
      headers: { Accept: "application/json", Authorization: `Bearer ${session.token}`, "Content-Type": "application/json" },
      method: "POST",
      ...(stop ? { signal: stop.signal } : {}),
    });
    const raw = await response.text();
    let body: unknown;
    try {
      body = raw ? (JSON.parse(raw) as unknown) : undefined;
    } catch {
      body = undefined;
    }
    if (response.status < 200 || response.status > 299) {
      const refused = body as { code?: unknown; message?: unknown; parameters?: unknown } | undefined;
      const failure: ApiFailure = {
        kind: "http",
        message: typeof refused?.message === "string" ? refused.message : raw.slice(0, 300),
        status: response.status,
        ...(typeof refused?.code === "string" ? { code: refused.code } : {}),
        ...(refused?.parameters && typeof refused.parameters === "object" && !Array.isArray(refused.parameters) ? { parameters: refused.parameters as Record<string, unknown> } : {}),
      };
      return { failure, ok: false };
    }
    const table = travelTableOf(body, request.locations);
    return table ? { ok: true, value: adjustedTable(table, multiplier) } : { failure: { kind: "unreadable", message: "The answer is not a table of stored travel times.", status: response.status }, ok: false };
  } catch (problem) {
    return { failure: { kind: "network", message: problem instanceof Error ? problem.message : String(problem), status: 0 }, ok: false };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

// ---------------------------------------------------------------- segments

/**
 * One piece of a row's route, in milliseconds since the epoch:
 * - `trip`: driving, from the stop it leaves to the stop it reaches (`seconds`, `meters` where known); `misfit` when it
 *   does not fit before the next stop (drawn in full over the gap); `home` for the trip after the day's last stop;
 * - `wait`: arrived, waiting until the next service starts (the dotted line);
 * - `notWorkedOut`: the gap before a stop whose trip no run has worked out yet (or, after the day's last stop, a trip
 *   home not worked out);
 * - `noRoad`: the gap before a stop no road reaches from the stop before;
 * - `notOnMap`: the gap before a stop the map service can't place (a move's lookup said so, this session);
 * - `unreadable`: the gap before a stop whose saved travel can't be read: no time is drawn.
 */
export interface TravelSegment {
  readonly kind: "trip" | "wait" | "notWorkedOut" | "noRoad" | "notOnMap" | "unreadable";
  readonly resource: string;
  readonly from: number;
  readonly to: number;
  readonly seconds?: number;
  readonly meters?: number;
  /** Seconds: the trip's time, and the time free between the two stops. */
  readonly misfit?: { readonly needed: number; readonly free: number };
  readonly home?: true;
  /** The day's first trip, from the start location: its tooltip names it so. */
  readonly first?: true;
  /** The stop the segment leads to (a work record's id, or a break's); absent for the trip home. */
  readonly toStop?: string;
  /** A saved trip measured before a change the board sees (Staleness: a moved stop or place, or another travel time adjustment): drawn as saved, in the warning tone. */
  readonly stale?: true;
  /** A saved trip's source: how it reached the record and when (`method`, `calculatedAt`). */
  readonly source?: { readonly method: TravelMethod; readonly calculatedAt: string };
}

/** A stop of a row's route: a work item where the board draws it, with its place when the read answered one. */
export interface RouteStop {
  readonly id: string;
  readonly start: number;
  readonly end: number;
  readonly place?: MapPoint;
  /** Its saved travel (the read's `travel`): absent is an empty column. */
  readonly saved?: SavedTravel;
  /** What this session's move or Update travel found for an empty document: no road, or not on the map. */
  readonly mark?: "noRoad" | "notOnMap";
}

/** A work item as the read answers it, for its row's stops: its row, its times, whether a run takes it, its location and its saved travel. */
export interface StopWork {
  readonly id: string;
  readonly resource?: string;
  readonly resourceLeftOut?: true;
  readonly start?: string;
  readonly end?: string;
  readonly status: "ready" | "notReady";
  readonly details?: { readonly location?: MapPoint };
  readonly travel?: string;
  readonly travelUnreadable?: true;
}

/**
 * Each row's stops as the board draws its work: every work item with a row and a time, with its saved travel. A stop
 * has a place only where a trip to it can be planned: not work a run leaves out (leftOutOfTravel), and not held work
 * the run in review, or the plan applied last, named as at a location no road reaches (`noRoad`, by the board's ids).
 * That work went to the solver as a fixed break with no location, which is no standstill of the plan: no trip is
 * planned to it or from it, and Apply empties its travel column. So it is a stop with no place, as held work with no
 * location is, and none of the routes (the plan's in review, the saved one after Apply, a drag's, Update travel's)
 * draws, marks or asks a trip at it.
 */
export function routeStops(
  work: readonly StopWork[],
  input: { readonly multiplier: number; readonly marks?: ReadonlyMap<string, "noRoad" | "notOnMap">; readonly noRoad?: ReadonlySet<string> },
): Map<string, RouteStop[]> {
  const byRow = new Map<string, RouteStop[]>();
  for (const one of work) {
    if (one.resource === undefined || one.resourceLeftOut === true || one.start === undefined || one.end === undefined) {
      continue;
    }
    const row = boardId(one.resource);
    const id = boardId(one.id);
    // A saved trip that includes another travel time adjustment than the setup's is marked: it draws as out of date.
    const saved = savedTravelOf(one, input.multiplier);
    const mark = saved.kind === "empty" ? input.marks?.get(id) : undefined;
    const place = leftOutOfTravel(one, input.noRoad?.has(id) === true) ? undefined : one.details?.location;
    byRow.set(row, [...(byRow.get(row) ?? []), { end: Date.parse(one.end), id, saved, start: Date.parse(one.start), ...(place ? { place } : {}), ...(mark ? { mark } : {}) }]);
  }
  return byRow;
}

/** A row's two ends of the day; with no end of its own the day ends where it starts (the read's contract). */
export interface RouteEnds {
  readonly id: string;
  readonly start?: MapPoint;
  readonly end?: MapPoint;
}

/** A day on the scheduler's clock, as a key ("2026-11-19"), for an instant. */
export type DayOf = (instant: number) => string;

const byStart = (one: RouteStop, other: RouteStop): number => one.start - other.start || one.end - other.end;

/** The stops of one row by day on the scheduler's clock, each day in order. */
export function stopsByDay(stops: readonly RouteStop[], dayOf: DayOf): Map<string, RouteStop[]> {
  const days = new Map<string, RouteStop[]>();
  for (const stop of [...stops].sort(byStart)) {
    const day = dayOf(stop.start);
    days.set(day, [...(days.get(day) ?? []), stop]);
  }
  return days;
}

/**
 * A row's working day on the scheduler's clock: from its first stretch's start to its last stretch's end, in ms. With
 * the setup's commute options (boardCommute.ts), `before` minutes of the first trip may fall before the start and
 * `after` minutes of the trip home after the end; absent, none.
 */
export interface ShiftBounds {
  readonly start: number;
  readonly end: number;
  readonly before?: number;
  readonly after?: number;
}

/** When the day's first trip of `seconds` leaves, by the row's working day and its commute option (firstTrip). */
const firstDeparture = (shift: ShiftBounds, seconds: number, stopStart: number): number => firstTrip(shift.start, shift.before ?? 0, seconds, stopStart).departs;

/** A trip home that arrives at `arrives` after the latest the working day and its commute option allow (tripHome): its misfit, or undefined. */
const homeMisfit = (shift: ShiftBounds | undefined, seconds: number, stopEnd: number): { readonly free: number; readonly needed: number } | undefined => {
  if (!shift) {
    return undefined;
  }
  const home = tripHome(shift.end, shift.after ?? 0, seconds, stopEnd);
  return home.fits ? undefined : { free: home.free, needed: seconds };
};

/**
 * Each day's working bounds of a row, from its working hours as the read answered them: the first stretch's start and
 * the last stretch's end of each day (as the run builder makes a vehicle shift). Empty when the read answered none.
 */
export function shiftBoundsOf(hours: readonly PlacementSpan[] | undefined, dayOf: DayOf, allowances: Allowances = NO_ALLOWANCES): Map<string, ShiftBounds> {
  const days = new Map<string, ShiftBounds>();
  for (const span of hours ?? []) {
    const start = Date.parse(span.start);
    const end = Date.parse(span.end);
    if (!(end > start)) {
      continue;
    }
    const day = dayOf(start);
    const known = days.get(day);
    days.set(day, known ? { ...known, end: Math.max(known.end, end), start: Math.min(known.start, start) } : { end, start, ...(allowances.before > 0 ? { before: allowances.before } : {}), ...(allowances.after > 0 ? { after: allowances.after } : {}) });
  }
  return days;
}

/**
 * A row's route for one day of its records, from the stored table (after Apply, on a load, and on a drag), by the rule
 * Timefold's itinerary follows (the docs' shift examples: the vehicle leaves its start location at the shift's
 * `startTime`, arrives `travelTimeFromPreviousStandstill` later, and waits there until the service starts), the same
 * rule the plan in review draws (planRoute):
 * - the day's first trip leaves the start location when the working day starts (`shift`), then waits until the first
 *   stop starts, or is marked when it arrives after it; with no working day read, the departure is not known, and the
 *   trip is drawn ending at the first stop's start, with no wait (agent design, not ruled);
 * - each trip between two stops leaves when the stop before ends, then waits until the next starts, or is marked when
 *   it does not fit;
 * - the trip home to the end location (the start location when it has none) leaves when the last stop ends, marked when
 *   it arrives after the working day ends.
 * A stop with no place has no trip into or out of it; a pair not stored, or with no road, fills the gap between two
 * stops with its own segment, never a time.
 */
export function dayRoute(ends: RouteEnds, day: readonly RouteStop[], table: TravelTable, shift?: ShiftBounds): TravelSegment[] {
  const segments: TravelSegment[] = [];
  const stops = [...day].sort(byStart);
  const resource = ends.id;
  const tripOf = (seconds: number, meters: number | undefined): { seconds: number; meters?: number } => ({ seconds, ...(meters === undefined ? {} : { meters }) });
  const first = stops[0];
  if (first?.place && ends.start) {
    const trip = table.trip(ends.start, first.place);
    if (trip.kind === "trip" && trip.seconds > 0) {
      if (shift) {
        segments.push(...firstLeg(resource, first, firstDeparture(shift, trip.seconds, first.start), { kind: "trip", seconds: trip.seconds, ...(trip.meters === undefined ? {} : { meters: trip.meters }) }, true));
      } else {
        segments.push({ first: true, from: first.start - trip.seconds * 1000, kind: "trip", resource, to: first.start, toStop: first.id, ...tripOf(trip.seconds, trip.meters) });
      }
    }
  }
  for (let index = 1; index < stops.length; index += 1) {
    const before = stops[index - 1];
    const next = stops[index];
    if (!before?.place || !next?.place) {
      continue;
    }
    const trip = table.trip(before.place, next.place);
    const gap = next.start - before.end;
    if (trip.kind !== "trip") {
      if (gap > 0) {
        segments.push({ from: before.end, kind: trip.kind === "noRoad" || trip.kind === "notOnMap" ? trip.kind : "notWorkedOut", resource, to: next.start, toStop: next.id });
      }
      continue;
    }
    if (trip.seconds === 0) {
      if (gap > 0) {
        segments.push({ from: before.end, kind: "wait", resource, to: next.start, toStop: next.id });
      }
      continue;
    }
    const arrival = before.end + trip.seconds * 1000;
    const misfit = arrival > next.start ? { free: Math.max(0, Math.round(gap / 1000)), needed: trip.seconds } : undefined;
    segments.push({ from: before.end, kind: "trip", resource, to: arrival, toStop: next.id, ...tripOf(trip.seconds, trip.meters), ...(misfit ? { misfit } : {}) });
    if (!misfit && next.start > arrival) {
      segments.push({ from: arrival, kind: "wait", resource, to: next.start, toStop: next.id });
    }
  }
  const last = stops[stops.length - 1];
  const home = ends.end ?? ends.start;
  if (last?.place && home) {
    const trip = table.trip(last.place, home);
    if (trip.kind === "trip" && trip.seconds > 0) {
      const arrives = last.end + trip.seconds * 1000;
      const misfit = homeMisfit(shift, trip.seconds, last.end);
      segments.push({ from: last.end, home: true, kind: "trip", resource, to: arrives, ...tripOf(trip.seconds, trip.meters), ...(misfit ? { misfit } : {}) });
    }
  }
  return segments;
}

/**
 * A trip that leaves at `departs` for a stop (Timefold's itinerary: it arrives after its travel time and waits until
 * the service starts): the trip to scale, then the wait; marked with its time and the time free when it arrives after
 * the stop starts, and then drawn in full, over the stop.
 */
function firstLeg(resource: string, stop: Pick<RouteStop, "id" | "start">, departs: number, trip: { readonly kind: "trip"; readonly seconds: number; readonly meters?: number }, first = false): TravelSegment[] {
  const arrival = departs + trip.seconds * 1000;
  const misfit = arrival > stop.start ? { free: Math.max(0, Math.round((stop.start - departs) / 1000)), needed: trip.seconds } : undefined;
  const leg: TravelSegment = { ...(first ? { first: true as const } : {}), from: departs, kind: "trip", resource, seconds: trip.seconds, to: arrival, toStop: stop.id, ...(trip.meters === undefined ? {} : { meters: trip.meters }), ...(misfit ? { misfit } : {}) };
  return misfit || stop.start <= arrival ? [leg] : [leg, { from: arrival, kind: "wait", resource, to: stop.start, toStop: stop.id }];
}

/** A row's route over every day of its records (dayRoute, one day at a time, each with its working day where known). */
export function recordRoute(ends: RouteEnds, stops: readonly RouteStop[], table: TravelTable, dayOf: DayOf, shifts?: ReadonlyMap<string, ShiftBounds>): TravelSegment[] {
  return [...stopsByDay(stops, dayOf).entries()].flatMap(([key, day]) => dayRoute(ends, day, table, shifts?.get(key)));
}

// ---------------------------------------------------------------- the saved route (brief S17, slice 1, "Load")

/** A stop's order in its day as the board draws it and the plug-in checks it: by start, then end, then id. */
export const byStop = (one: RouteStop, other: RouteStop): number => one.start - other.start || one.end - other.end || (one.id < other.id ? -1 : one.id > other.id ? 1 : 0);

export const placeOfPoint = (point: MapPoint): Place => [point.latitude, point.longitude];

/** A saved trip as drawn: its seconds and metres, and whether it is stale. */
export interface SavedTrip {
  readonly seconds: number;
  readonly meters?: number;
  readonly stale?: true;
}

/**
 * What a stop's saved travel says, on its day as drawn (the Staleness table, board alone):
 * - `none`: no trip can be saved to it (it has no place, or the stop before it, or the resource's start, has none);
 * - `trip`: the document's trip, stale where its stop before, its places or its order differ from the day drawn, or
 *   its times include a travel time adjustment that is not the setup's; on the day's last stop its trip home (`home`),
 *   stale where the end or the adjustment differs, or `missing` where the document holds none;
 * - `missing`: an empty column (with the session's mark, where a move found no road or no place on the map);
 * - `unreadable`: a document the board can't read.
 */
export type StopTravel =
  | { readonly kind: "none" }
  | { readonly kind: "trip"; readonly trip: SavedTrip; readonly source: { readonly method: TravelMethod; readonly calculatedAt: string }; readonly home?: SavedTrip | "missing" }
  | { readonly kind: "missing"; readonly mark?: "noRoad" | "notOnMap"; readonly last: boolean }
  | { readonly kind: "unreadable" };

/** Whether a stop's saved travel asks for Update travel: stale, missing (a session's no road or not on the map aside) or unreadable. */
export function needsUpdate(state: StopTravel): boolean {
  switch (state.kind) {
    case "none":
      return false;
    case "trip":
      return state.trip.stale === true || state.home === "missing" || (state.home !== undefined && state.home.stale === true);
    case "missing":
      return state.mark === undefined;
    default:
      return true;
  }
}

/** Each stop of one row's day, in order, with what its saved travel says (StopTravel). */
export function dayTravel(ends: RouteEnds, day: readonly RouteStop[]): { readonly stop: RouteStop; readonly state: StopTravel }[] {
  const stops = [...day].sort(byStop);
  const homePlace = ends.end ?? ends.start;
  return stops.map((stop, index) => {
    const before = index > 0 ? stops[index - 1] : undefined;
    const from = before ? before.place : ends.start;
    const last = index === stops.length - 1;
    if (!stop.place || !from) {
      return { state: { kind: "none" }, stop };
    }
    const saved = stop.saved ?? { kind: "empty" };
    if (saved.kind === "unreadable") {
      return { state: { kind: "unreadable" }, stop };
    }
    if (saved.kind === "empty") {
      return { state: { kind: "missing", last: last && homePlace !== undefined, ...(stop.mark ? { mark: stop.mark } : {}) }, stop };
    }
    const document = saved.document;
    const stale =
      saved.otherFactor === true ||
      document.previousStandstill !== (before ? before.id : START_LOCATION) ||
      !samePlace(document.previousStandstillLocation, placeOfPoint(from)) ||
      !samePlace(document.location, placeOfPoint(stop.place)) ||
      (holdsHome(document) && !last);
    const trip: SavedTrip = {
      seconds: travelSeconds(document.travelTimeFromPreviousStandstill) ?? 0,
      ...(document.travelDistanceMetersFromPreviousStandstill === undefined ? {} : { meters: document.travelDistanceMetersFromPreviousStandstill }),
      ...(stale ? { stale: true as const } : {}),
    };
    let home: SavedTrip | "missing" | undefined;
    if (last && homePlace) {
      home =
        document.travelTimeFromLastVisitToEndLocation === undefined
          ? "missing"
          : {
              seconds: travelSeconds(document.travelTimeFromLastVisitToEndLocation) ?? 0,
              ...(document.travelDistanceFromLastVisitToEndLocationMeters === undefined ? {} : { meters: document.travelDistanceFromLastVisitToEndLocationMeters }),
              ...(samePlace(document.endLocation, placeOfPoint(homePlace)) && saved.otherFactor !== true ? {} : { stale: true as const }),
            };
    }
    return { state: { kind: "trip", source: { calculatedAt: document.calculatedAt, method: document.method }, trip, ...(home === undefined ? {} : { home }) }, stop };
  });
}

/**
 * A row's route for one day from the records' saved documents (brief S17, slice 1, "Load"): no table and no call. The
 * itinerary's rule is dayRoute's: the day's first trip leaves the start location when the working day starts (with no
 * working day read, it ends at the first stop's start); each next trip leaves when the stop before ends, then waits
 * until the stop starts, or is marked when it does not fit; the trip home leaves the last stop. A stale trip is drawn as
 * saved and marked; a gap with no trip saved, a trip home not saved, a document that can't be read and a session's no
 * road or not on the map each fill the gap with their own segment, never a time.
 */
export function savedRoute(ends: RouteEnds, day: readonly RouteStop[], shift?: ShiftBounds): TravelSegment[] {
  const segments: TravelSegment[] = [];
  const resource = ends.id;
  const read = dayTravel(ends, day);
  read.forEach(({ state, stop }, index) => {
    const before = index > 0 ? read[index - 1]?.stop : undefined;
    const gapFrom = before ? before.end : shift?.start;
    const gap = (kind: TravelSegment["kind"]): void => {
      if (gapFrom !== undefined && stop.start > gapFrom) {
        segments.push({ from: gapFrom, kind, resource, to: stop.start, toStop: stop.id });
      }
    };
    const homeGap = (): void => {
      if (shift && shift.end > stop.end) {
        segments.push({ from: stop.end, home: true, kind: "notWorkedOut", resource, to: shift.end });
      }
    };
    if (state.kind === "none") {
      return;
    }
    if (state.kind === "unreadable") {
      gap("unreadable");
      return;
    }
    if (state.kind === "missing") {
      gap(state.mark ?? "notWorkedOut");
      if (state.last && state.mark === undefined) {
        homeGap();
      }
      return;
    }
    const flags = { source: state.source, ...(state.trip.stale ? { stale: true as const } : {}) };
    const meters = state.trip.meters === undefined ? {} : { meters: state.trip.meters };
    const seconds = state.trip.seconds;
    if (!before) {
      if (seconds > 0 && shift) {
        segments.push(...firstLeg(resource, stop, firstDeparture(shift, seconds, stop.start), { kind: "trip", seconds, ...meters }, true).map((one): TravelSegment => (one.kind === "trip" ? { ...one, ...flags } : one)));
      } else if (seconds > 0) {
        segments.push({ first: true, from: stop.start - seconds * 1000, kind: "trip", resource, seconds, to: stop.start, toStop: stop.id, ...meters, ...flags });
      }
    } else if (seconds === 0) {
      if (stop.start > before.end) {
        segments.push({ from: before.end, kind: "wait", resource, to: stop.start, toStop: stop.id });
      }
    } else {
      const arrival = before.end + seconds * 1000;
      const misfit = arrival > stop.start ? { free: Math.max(0, Math.round((stop.start - before.end) / 1000)), needed: seconds } : undefined;
      segments.push({ from: before.end, kind: "trip", resource, seconds, to: arrival, toStop: stop.id, ...meters, ...flags, ...(misfit ? { misfit } : {}) });
      if (!misfit && stop.start > arrival) {
        segments.push({ from: arrival, kind: "wait", resource, to: stop.start, toStop: stop.id });
      }
    }
    if (state.home === "missing") {
      homeGap();
    } else if (state.home && state.home.seconds > 0) {
      const home = state.home;
      const arrives = stop.end + home.seconds * 1000;
      const misfit = homeMisfit(shift, home.seconds, stop.end);
      segments.push({
        from: stop.end,
        home: true,
        kind: "trip",
        resource,
        seconds: home.seconds,
        source: state.source,
        to: arrives,
        ...(home.meters === undefined ? {} : { meters: home.meters }),
        ...(home.stale ? { stale: true as const } : {}),
        ...(misfit ? { misfit } : {}),
      });
    }
  });
  return segments;
}

/** One item of a plan's vehicle shift with its times, as the board reads them (planRouteShifts). */
export type PlanRouteItem =
  | {
      readonly kind: "visit";
      readonly id: string;
      readonly start: number;
      readonly end: number;
      /** Timefold's `arrivalTime` and `travelTimeFromPreviousStandstill`: absent for work under way, whose trip the plan does not answer. */
      readonly arrival?: number;
      readonly seconds?: number;
      readonly meters?: number;
      /** Work under way, pinned at its record's times (`VisitPlan.pinned`). */
      readonly underWay?: true;
    }
  | { readonly kind: "break"; readonly id: string; readonly start: number; readonly end: number; readonly seconds?: number; readonly meters?: number };

/** A plan's vehicle shift on a row of the board, with its itinerary's times and the trip home. */
export interface PlanRouteShift {
  readonly resource: string;
  readonly startTime: number;
  readonly items: readonly PlanRouteItem[];
  /** From the shift's metrics, where they give it: `endLocationArrivalTime`, `travelTimeFromLastVisitToEndLocation` and its distance. */
  readonly home?: { readonly arrival: number; readonly seconds: number; readonly meters?: number };
}

/**
 * The vehicle shifts of a plan on the board's rows, each item with its times: a visit's from its placement (or from
 * `held` for work under way), a break's from the itinerary. A shift whose vehicle is no row, or whose items the plan
 * does not place, is left out (the strict read already refused a plan whose itineraries and placements disagree).
 */
export function planRouteShifts(plan: RunPlanRead, rowOf: (resource: string) => string | undefined): PlanRouteShift[] {
  const placed = new Map(plan.placements.map((one) => [boardId(one.work), one]));
  const held = new Map((plan.held ?? []).map((one) => [boardId(one.work), one]));
  const shifts: PlanRouteShift[] = [];
  for (const shift of plan.shifts ?? []) {
    const resource = shift.resource === undefined ? undefined : rowOf(shift.resource);
    if (resource === undefined) {
      continue;
    }
    const items: PlanRouteItem[] = [];
    for (const item of shift.itinerary) {
      if (item.kind === "BREAK") {
        // A floating break is no stop of the route: it has no place and no trip (its moment is the plan's `breaks`).
        if ("floating" in item) {
          continue;
        }
        items.push({ end: Date.parse(item.endTime), id: item.id, kind: "break", start: Date.parse(item.startTime), ...(item.travel ? { seconds: item.travel.seconds, ...(item.travel.meters === undefined ? {} : { meters: item.travel.meters }) } : {}) });
        continue;
      }
      const id = boardId(item.id);
      const placement = placed.get(id);
      const under = held.get(id);
      if (placement) {
        items.push({
          end: Date.parse(placement.end),
          id,
          kind: "visit",
          start: Date.parse(placement.start),
          ...(placement.travel ? { arrival: Date.parse(placement.travel.arrival), seconds: placement.travel.seconds, ...(placement.travel.meters === undefined ? {} : { meters: placement.travel.meters }) } : {}),
        });
      } else if (under) {
        items.push({ end: Date.parse(under.end), id, kind: "visit", start: Date.parse(under.start), underWay: true });
      }
    }
    const home = homeOf(shift);
    shifts.push({ items, resource, startTime: Date.parse(shift.startTime), ...(home ? { home } : {}) });
  }
  return shifts;
}

/**
 * The last leg home. Timefold's `travelTimeFromLastVisitToEndLocation` runs from the last visit to the end location, so
 * it holds the legs to the located breaks after that visit, which their own items carry: the leg home is that metric
 * less those legs. A shift with no visit counts its legs to breaks under the first and the last metric alike, so its
 * leg home is `totalTravelTime` less every leg its items carry. Distances alike, where every one is known.
 */
function homeOf(shift: PlanShiftRead): PlanRouteShift["home"] {
  if (shift.endLocationArrivalTime === undefined) {
    return undefined;
  }
  const lastVisit = shift.itinerary.map((item) => item.kind).lastIndexOf("VISIT");
  const breaks = shift.itinerary.filter((item, index): item is Extract<typeof item, { kind: "BREAK"; startTime: string }> => item.kind === "BREAK" && !("floating" in item) && index > lastVisit);
  const legSeconds = breaks.reduce((sum, item) => sum + (item.travel?.seconds ?? 0), 0);
  const legsKnown = breaks.every((item) => item.travel === undefined || item.travel.meters !== undefined);
  const legMeters = breaks.reduce((sum, item) => sum + (item.travel?.meters ?? 0), 0);
  const seconds = (lastVisit < 0 ? shift.seconds.totalTravelTime : shift.seconds.travelTimeFromLastVisitToEndLocation) - legSeconds;
  const metric = lastVisit < 0 ? shift.meters.totalTravelDistanceMeters : shift.meters.travelDistanceFromLastVisitToEndLocationMeters;
  if (seconds <= 0) {
    return undefined;
  }
  const meters = metric === undefined || !legsKnown ? undefined : metric - legMeters;
  return { arrival: Date.parse(shift.endLocationArrivalTime), seconds, ...(meters === undefined || meters < 0 ? {} : { meters }) };
}

function boardId(id: string): string {
  return id.replace(/[{}]/g, "").toLowerCase();
}

/** The trip to work under way, which the plan does not answer: the stored table's, and when it leaves (the end of the stop drawn before it), where a stop is drawn before it. */
export interface UnderWayTrip {
  readonly trip: Trip;
  readonly leaves?: number;
}

/**
 * The trip to each work item under way of a row, from the stored table: from the stop the board draws before it on its
 * day (pinned work the run leaves out, done before the shift starts), leaving when that stop ends; else from the row's
 * start location. A stop before it with no place, or a pair not stored, is a trip not worked out, never a guess.
 */
export function underWayTrips(ends: RouteEnds | undefined, stops: readonly RouteStop[], table: TravelTable | undefined, dayOf: DayOf): (visitId: string) => UnderWayTrip {
  const days = new Map([...stopsByDay(stops, dayOf).values()].flatMap((day) => [...day].sort(byStop).map((stop, index, list) => [stop.id, { before: index > 0 ? list[index - 1] : undefined, stop }] as const)));
  return (visitId) => {
    const found = days.get(visitId);
    if (!found) {
      return { trip: { kind: "notStored" } };
    }
    const { before, stop } = found;
    const from = before ? before.place : ends?.start;
    const trip: Trip = table && from && stop.place ? table.trip(from, stop.place) : { kind: "notStored" };
    return { trip, ...(before ? { leaves: before.end } : {}) };
  };
}

/**
 * A plan's vehicle shift as segments, from Timefold's own times: a visit's trip from its arrival less its travel to its
 * arrival, then the wait until its service starts; a located break's trip from the previous standstill's departure,
 * then the wait until the break; the trip home ending at `endLocationArrivalTime`. Work under way carries no trip in
 * the plan: `underWayTrip` gives the stored trip to it (underWayTrips: from the stop drawn before it, else the start
 * location), drawn by the itinerary's own rule (leaving when that stop ends, else when the shift starts, as dayRoute
 * draws it after Apply), marked when it arrives after the work started; a trip not stored marks the gap before it.
 * A trip is judged by the times the board draws (`drawn`, the row's stops where their bars are; ui-gate 2026-11-21
 * item A), so review and after Apply mark the same trips: where the plan's trip arrives after its stop's drawn start,
 * or would have to leave before the stop before it ends as drawn (held work, a located fixed break the board draws at
 * its record's times while Timefold delays it, or a pinned visit whose service Timefold starts later), it is drawn as
 * dayRoute draws it after Apply: leaving when the stop before ends (or the shift starts), then waiting, or marked when
 * it arrives after the stop starts and drawn to scale over it. A located break is the drawn stop that is none of the
 * shift's visits and shares the most time with it. The trip home leaves when the last stop ends as drawn, as dayRoute
 * draws it after Apply, and is marked when it arrives after the row's working day ends (`bounds`), as dayRoute marks it.
 */
export function planRoute(shift: PlanRouteShift, underWayTrip?: (visitId: string) => UnderWayTrip, drawn: readonly RouteStop[] = [], bounds?: ShiftBounds): TravelSegment[] {
  const segments: TravelSegment[] = [];
  const resource = shift.resource;
  const byId = new Map(drawn.map((one) => [one.id, one]));
  const visits = new Set(shift.items.filter((one) => one.kind === "visit").map((one) => one.id));
  const breakStop = (item: { readonly start: number; readonly end: number }): RouteStop | undefined => {
    let best: RouteStop | undefined;
    let most = 0;
    for (const one of drawn) {
      const shared = Math.min(one.end, item.end) - Math.max(one.start, item.start);
      if (!visits.has(one.id) && shared > most) {
        best = one;
        most = shared;
      }
    }
    return best;
  };
  let departure = shift.startTime;
  // The first standstill's trip leaves from the start location: drawn as the board draws it after Apply, it leaves by
  // the row's working day and its commute option (firstTrip), and its tooltip names it.
  let first = true;
  const leaves = (seconds: number, stopStart: number): number => (first && bounds ? firstDeparture(bounds, seconds, stopStart) : departure);
  const named = (segments: TravelSegment[]): TravelSegment[] => (first ? segments.map((one): TravelSegment => (one.kind === "trip" ? { ...one, first: true } : one)) : segments);
  for (const item of shift.items) {
    const meters = item.meters === undefined ? {} : { meters: item.meters };
    if (item.kind === "visit") {
      // Where the board draws the stop: its bar's times, else the plan's.
      const shown = byId.get(item.id);
      const start = shown?.start ?? item.start;
      const end = shown?.end ?? item.end;
      if (item.underWay && underWayTrip) {
        // From the stop drawn before it, when it ends (pinned work the run leaves out), else from the start location,
        // leaving by the row's working day and its commute option (the day's first trip).
        const { trip, leaves: after } = underWayTrip(item.id);
        if (trip.kind === "trip") {
          if (trip.seconds > 0) {
            const leg = firstLeg(resource, { id: item.id, start }, after ?? leaves(trip.seconds, start), trip);
            segments.push(...(after === undefined ? named(leg) : leg));
          }
        } else if (start > (after ?? departure)) {
          const departs = after ?? departure;
          segments.push({ from: departs, kind: trip.kind === "noRoad" || trip.kind === "notOnMap" ? trip.kind : "notWorkedOut", resource, to: start, toStop: item.id });
        }
      } else if (item.arrival !== undefined && item.seconds !== undefined) {
        const planned = item.arrival - item.seconds * 1000;
        if (item.seconds > 0 && (item.arrival > start || planned < departure)) {
          // Timefold's times disagree with the bars drawn: the trip as the board draws it after Apply.
          segments.push(...named(firstLeg(resource, { id: item.id, start }, leaves(item.seconds, start), { kind: "trip", seconds: item.seconds, ...meters })));
        } else {
          if (item.seconds > 0) {
            segments.push(...named([{ from: planned, kind: "trip", resource, seconds: item.seconds, to: item.arrival, toStop: item.id, ...meters }]));
          }
          if (start > item.arrival) {
            segments.push({ from: item.arrival, kind: "wait", resource, to: start, toStop: item.id });
          }
        }
      }
      departure = end;
      first = false;
      continue;
    }
    // A break with no location is no standstill: the next trip leaves from the stop before it.
    if (item.seconds === undefined) {
      continue;
    }
    // Where the board draws held work: its record's times, not the break's as Timefold delays it.
    const shown = breakStop(item);
    const start = shown?.start ?? item.start;
    const toStop = shown?.id ?? item.id;
    if (item.seconds > 0) {
      segments.push(...named(firstLeg(resource, { id: toStop, start }, leaves(item.seconds, start), { kind: "trip", seconds: item.seconds, ...meters })));
    } else if (start > departure) {
      segments.push({ from: departure, kind: "wait", resource, to: start, toStop });
    }
    departure = shown?.end ?? item.end;
    first = false;
  }
  if (shift.home) {
    // Drawn and judged as dayRoute draws it after Apply (brief S17d round 2 item 1): it leaves when the last stop ends as
    // drawn, never at the plan's later departure, and is marked when it arrives after the row's working day ends.
    const from = departure;
    const to = from + shift.home.seconds * 1000;
    const misfit = homeMisfit(bounds, shift.home.seconds, from);
    segments.push({
      from,
      home: true,
      kind: "trip",
      resource,
      seconds: shift.home.seconds,
      to,
      ...(shift.home.meters === undefined ? {} : { meters: shift.home.meters }),
      ...(misfit ? { misfit } : {}),
    });
  }
  return segments;
}

/**
 * The stops of a row's day in review that the plan neither places nor holds (pinned work the run leaves out, as work
 * done before the shift starts): the plan answers no trip into them, so the gap before each, from the stop drawn
 * before it (or the working day's start), is marked not worked out, as the map's card names it (AGENTS.md 0.1). A stop
 * with no place has no trip, as on a load. Where such a stop is the day's last (work after the shift ends), the plan's
 * trip home is not the one driven: it is not drawn, and the trip home after that stop is marked as on a load.
 */
function withLeftOut(resource: string, day: readonly RouteStop[], shifts: readonly PlanRouteShift[], fromPlan: readonly TravelSegment[], bounds?: ShiftBounds): TravelSegment[] {
  const visits = new Set(shifts.flatMap((shift) => shift.items).flatMap((item) => (item.kind === "visit" ? [item.id] : [])));
  const reached = new Set(fromPlan.flatMap((one) => (one.toStop === undefined ? [] : [one.toStop])));
  const stops = [...day].sort(byStop);
  const leftOut = (stop: RouteStop): boolean => stop.place !== undefined && !visits.has(stop.id) && !reached.has(stop.id);
  const gaps = stops.flatMap((stop, index): TravelSegment[] => {
    const from = index > 0 ? stops[index - 1]?.end : bounds?.start;
    return leftOut(stop) && from !== undefined && stop.start > from ? [{ from, kind: "notWorkedOut", resource, to: stop.start, toStop: stop.id }] : [];
  });
  const last = stops[stops.length - 1];
  if (!last || !leftOut(last)) {
    return [...fromPlan, ...gaps];
  }
  const home: TravelSegment[] = bounds && bounds.end > last.end ? [{ from: last.end, home: true, kind: "notWorkedOut", resource, to: bounds.end }] : [];
  return [...fromPlan.filter((one) => one.home !== true), ...gaps, ...home];
}

/**
 * The days a plan's vehicle shift is drawn on, on the row's clock: each day one of its items starts on, in order; a
 * shift with no item, the day it starts. A shift is sent with its real start (models.md section 3, The freeze), which
 * for a night's shift a run cuts after midnight lies the day before every one of its stops.
 */
export function planShiftDays(shift: PlanRouteShift, dayOf: DayOf): string[] {
  const days = [...new Set([...shift.items].sort((one, other) => one.start - other.start).map((item) => dayOf(item.start)))];
  return days.length > 0 ? days : [dayOf(shift.startTime)];
}

/**
 * Every row's segments for the dates drawn. A row's days the plan in review holds a vehicle shift on (the days its
 * items lie on, planShiftDays), and keeps as the plan has them (`keeps`: no change of that row and day dropped or left
 * out of the save), are drawn from the plan's own times, once; every other day from the stored table, when the board
 * holds one. With neither, the day draws no travel.
 */
export function rowSegments(input: {
  readonly rows: readonly RouteEnds[];
  readonly stops: ReadonlyMap<string, readonly RouteStop[]>;
  readonly table?: TravelTable;
  /** The day of an instant on the row's clock (the resource's time zone where read, else the scheduler's). */
  readonly dayOf: (row: string) => DayOf;
  readonly plan?: { readonly shifts: readonly PlanRouteShift[]; readonly keeps: (row: string, day: string) => boolean };
  /** Each row's working days, where the read answered its working hours. */
  readonly shifts?: ReadonlyMap<string, ReadonlyMap<string, ShiftBounds>>;
}): Map<string, TravelSegment[]> {
  const { plan, table } = input;
  const drawn = new Map<string, TravelSegment[]>();
  for (const ends of input.rows) {
    const dayOf = input.dayOf(ends.id);
    const stops = input.stops.get(ends.id) ?? [];
    const byDay = stopsByDay(stops, dayOf);
    const days = input.shifts?.get(ends.id);
    // Each shift the planner keeps on every day it is drawn on (planShiftDays); shifts that share a day are drawn
    // together, on the first of their days, with the stops of all of them. A shift's working day is its real start's.
    const groups: { days: Set<string>; shifts: PlanRouteShift[] }[] = [];
    for (const shift of plan?.shifts ?? []) {
      const on = shift.resource === ends.id ? planShiftDays(shift, dayOf) : [];
      if (on.length === 0 || !on.every((day) => plan?.keeps(ends.id, day))) {
        continue;
      }
      const joined = groups.filter((group) => on.some((day) => group.days.has(day)));
      const group = { days: new Set([...on, ...joined.flatMap((one) => [...one.days])]), shifts: [...joined.flatMap((one) => one.shifts), shift] };
      for (const one of joined) {
        groups.splice(groups.indexOf(one), 1);
      }
      groups.push(group);
    }
    const planned = new Map<string, { days: readonly string[]; shifts: PlanRouteShift[] }>();
    const covered = new Set<string>();
    for (const group of groups) {
      const ordered = [...group.days].sort();
      const shifts = [...group.shifts].sort((one, other) => one.startTime - other.startTime);
      const [anchor] = ordered;
      if (anchor !== undefined) {
        planned.set(anchor, { days: ordered, shifts });
      }
      ordered.forEach((day) => covered.add(day));
    }
    const boundsOf = (shift: PlanRouteShift): ShiftBounds | undefined => days?.get(dayOf(shift.startTime));
    const underWayTrip = underWayTrips(ends, stops, table, dayOf);
    const segments: TravelSegment[] = [];
    for (const day of [...new Set([...byDay.keys(), ...planned.keys()])].sort()) {
      const group = planned.get(day);
      if (group) {
        const fromPlan = group.shifts.flatMap((shift) => planRoute(shift, underWayTrip, stops, boundsOf(shift)));
        const [earliest] = group.shifts;
        const latest = group.shifts[group.shifts.length - 1];
        const first = earliest && boundsOf(earliest);
        const last = latest && boundsOf(latest);
        const bounds = first && last ? { ...first, end: last.end, ...(last.after === undefined ? {} : { after: last.after }) } : undefined;
        segments.push(...withLeftOut(ends.id, group.days.flatMap((one) => byDay.get(one) ?? []), group.shifts, fromPlan, bounds));
      } else if (covered.has(day)) {
        continue;
      } else {
        const bounds = days?.get(day);
        // After Apply and on every load: the records' saved trips, with no table and no call.
        segments.push(...savedRoute(ends, byDay.get(day) ?? [], bounds));
      }
    }
    if (segments.length > 0) {
      drawn.set(ends.id, segments);
    }
  }
  return drawn;
}

// ---------------------------------------------------------------- where a segment is drawn

/** The car's circle on the line (and of a trip that does not fit), the compact car at a join, and the room kept around each, in pixels. */
export const TRAVEL_ICON_PX = 20;
export const TRAVEL_BADGE_PX = 14;
export const TRAVEL_PAD_PX = 4;
/** The margin a label keeps from the visible canvas's edges: Fluent's spacingHorizontalXS. */
export const LABEL_EDGE_PX = 4;
/** Over the work items: a trip that does not fit, and a car at a join (the bars carry no z-index of their own). */
export const TRAVEL_ON_TOP_Z = 3;
/**
 * A misfit's car: over a drag's drop preview too (the timeline's `.chrona-sched__preview`, z-index 3, drawn after the
 * layer), so the warning stays in sight while the item is dragged (brief S17d item 3).
 */
export const MISFIT_MARKER_Z = 4;

/** A stretch of a row in the timeline's pixels. */
export interface Span {
  readonly left: number;
  readonly right: number;
}

/**
 * The stretches of a row its trips take, for a drag's drop label to keep clear of (TimelineExtension
 * previewLabelKeepsClear; brief S17d round 2 item 3: the label beside the preview covered the trip out of it): each
 * trip's line, at least as long as its car and the car's clearance; a misfit's car where it is centred. `place` turns a
 * segment's times into the row's pixels (segmentPlace), undefined when it is out of the dates drawn.
 */
export function tripsKeepClear(segments: readonly TravelSegment[], place: (from: number, to: number) => Span | undefined): Span[] {
  const half = TRAVEL_ICON_PX / 2;
  const spans: Span[] = [];
  for (const segment of segments) {
    const line = segment.kind === "trip" ? place(segment.from, segment.to) : undefined;
    if (!line) {
      continue;
    }
    if (segment.misfit) {
      const at = place(segment.from, segment.from + segment.misfit.free * 1000);
      const x = at ? at.right : line.left;
      spans.push({ left: line.left, right: line.right }, { left: x - half - TRAVEL_PAD_PX, right: x + half + TRAVEL_PAD_PX });
      continue;
    }
    spans.push({ left: line.left, right: Math.max(line.right, line.left + TRAVEL_ICON_PX + 2 * TRAVEL_PAD_PX) });
  }
  return spans;
}

/** A work item's leading accent stripe and its padding: the timeline's `.chrona-sched__bar` left border and padding. */
export const BAR_ACCENT_PX = 3;
export const BAR_PADDING_PX = 8;

/**
 * A misfit's car moved off its boundary (`at`, the stop's start) onto the stop it runs into (clamped at the canvas in
 * view, or past another car) sits on the stop's accent stripe and title (brief S17d round 2 item 2): the stop's content
 * is then inset so it starts TRAVEL_PAD_PX past the car. Returns the stop's left padding in pixels; undefined where the
 * car straddles the boundary as placed, is not on the stop, or already clears the content.
 */
export function misfitTitleInset(x: number, at: number, stop: Span): number | undefined {
  const half = TRAVEL_ICON_PX / 2;
  if (Math.abs(x - at) < 0.5 || x + half <= stop.left || x - half >= stop.right) {
    return undefined;
  }
  const inset = Math.ceil(x + half + TRAVEL_PAD_PX - stop.left - BAR_ACCENT_PX);
  return inset > BAR_PADDING_PX ? inset : undefined;
}

/**
 * Where a segment's line is drawn on its row, to scale, cut at the dates drawn: `offset` turns an instant into the
 * timeline's pixels (the board's clock and zoom). Undefined when nothing of it is in view.
 */
export function segmentPlace(segment: Pick<TravelSegment, "from" | "to">, window: { readonly start: number; readonly end: number }, offset: (instant: number) => number): Span | undefined {
  const from = Math.max(segment.from, window.start);
  const to = Math.min(segment.to, window.end);
  if (to <= from) {
    return undefined;
  }
  const left = offset(from);
  const right = offset(to);
  return right > left ? { left, right } : undefined;
}

/**
 * The free stretch of the row a trip is drawn in: from the end of the last work item before the trip's start to the
 * start of the first work item after it, within the row (`width`). A trip that starts inside a work item (it does not
 * fit and is drawn over the item) has no free stretch: that item's end.
 */
export function freeAround(segment: Span, items: readonly Span[], width: number): Span {
  const at = segment.left + 0.5;
  const inside = items.find((item) => item.left < at && item.right > at);
  if (inside) {
    return { left: inside.right, right: inside.right };
  }
  const left = Math.max(0, ...items.filter((item) => item.right <= at).map((item) => item.right));
  const right = Math.min(width, ...items.filter((item) => item.left >= at - 1).map((item) => item.left));
  return { left, right: Math.max(left, right) };
}

/**
 * How a trip's marker and label sit (Matt's concept, 2026-11-20: the car in a circle on the line, "18 min · 12 km"
 * under it). Every trip shows its marker, wherever its line is too short to hold it, and no two markers come within
 * TRAVEL_PAD_PX of each other (agent design, not ruled; ui-gate 2026-11-20 items 1 and 8):
 * - `full`: the car's circle on the line, centred on the trip and kept inside the free stretch, TRAVEL_PAD_PX clear of
 *   the work items on both sides; the label centred under it where the free stretch has room, moved along it as far as
 *   it must; with no room the label is in the tooltip alone;
 * - `join`: a free stretch narrower than the car and its clearance: a compact car at the middle of the free stretch
 *   (the join, when the two items touch), drawn on top of the items with a ring, its label in the tooltip;
 * - `misfit`: a trip that does not fit before its stop: the car centred where the stop starts (the boundary between
 *   the two items), on top of the items with a ring, and "{time} · doesn't fit" in the stop past it. A misfit is placed first:
 *   where another marker would come too near it, the other one moves, and gives up its label where that would touch.
 */
export interface TripPlace {
  readonly marker: "full" | "join" | "misfit";
  /** The marker's centre, in pixels from the row's start. */
  readonly x: number;
  /** The label's left edge; absent when it has no room. */
  readonly labelLeft?: number;
}

/** The markers and the labels already placed on a row: no two come within TRAVEL_PAD_PX of each other. */
export interface TakenSpans {
  readonly markers: readonly Span[];
  readonly labels: readonly Span[];
}

const clear = (span: Span, taken: readonly Span[]): boolean => !taken.some((one) => one.left - TRAVEL_PAD_PX < span.right && span.left < one.right + TRAVEL_PAD_PX);

/** The marker's size: the car's circle, or the compact car at a join. */
export const markerPx = (marker: TripPlace["marker"]): number => (marker === "join" ? TRAVEL_BADGE_PX : TRAVEL_ICON_PX);

/**
 * A label's left edge kept inside the visible canvas (`visible`, the row's pixels in view; ui-gate 2026-11-21 item C):
 * LABEL_EDGE_PX clear of each edge, so it never runs past the row-header divider nor is cut by the scroll edge. Where
 * its centred place would cross an edge it aligns with its car's near side instead (left-aligned under the car at the
 * left edge, right-aligned at the right), and still inside the edges. Undefined when the canvas in view is narrower
 * than the label and its margins, or when its car is out of view and the label would cross an edge: the tooltip then
 * carries it. A label wholly out of view stays where it is.
 */
export function clampLabel(labelLeft: number, x: number, labelPx: number, half: number, visible?: Span): number | undefined {
  if (!visible) {
    return labelLeft;
  }
  if (x < visible.left || x > visible.right) {
    return labelLeft + labelPx <= visible.left || labelLeft >= visible.right ? labelLeft : undefined;
  }
  const lowest = visible.left + LABEL_EDGE_PX;
  const highest = visible.right - LABEL_EDGE_PX - labelPx;
  if (highest < lowest) {
    return undefined;
  }
  if (labelLeft < lowest) {
    return Math.min(Math.max(lowest, x - half), highest);
  }
  if (labelLeft > highest) {
    return Math.max(Math.min(highest, x + half - labelPx), lowest);
  }
  return labelLeft;
}

/** The first centre at or after `x` where a marker of `half` is clear of every one taken. */
function clearFrom(x: number, half: number, taken: readonly Span[]): number {
  let at = x;
  for (let step = 0; step <= taken.length; step += 1) {
    const touching = taken.filter((one) => one.left - TRAVEL_PAD_PX < at + half && at - half < one.right + TRAVEL_PAD_PX);
    if (touching.length === 0) {
      return at;
    }
    at = Math.max(...touching.map((one) => one.right)) + TRAVEL_PAD_PX + half;
  }
  return at;
}

/**
 * A marker's centre kept inside the timeline in view (`visible`), so no car sits under the resource name column or past
 * the scroll edge (brief S17d item 4). As it is where no view is measured, or the view is narrower than the marker.
 */
export function markerInView(x: number, half: number, visible?: Span): number {
  if (!visible || visible.right - visible.left < 2 * half) {
    return x;
  }
  return Math.min(Math.max(x, visible.left + half), visible.right - half);
}

/** The part of a line inside the timeline in view; undefined when none of it is. As it is where no view is measured. */
export function visiblePart(span: Span, visible?: Span): Span | undefined {
  if (!visible) {
    return span;
  }
  const left = Math.max(span.left, visible.left);
  const right = Math.min(span.right, visible.right);
  return right > left ? { left, right } : undefined;
}

export function placeTrip(segment: Span, free: Span, labelPx: number, taken: TakenSpans = { labels: [], markers: [] }, visible?: Span): TripPlace {
  const room = free.right - free.left;
  const centre = (segment.left + segment.right) / 2;
  const half = TRAVEL_ICON_PX / 2;
  const highest = free.right - TRAVEL_PAD_PX - half;
  if (room < TRAVEL_ICON_PX + 2 * TRAVEL_PAD_PX) {
    return joinIn(free, centre, taken, visible);
  }
  const around = (at: number): Span => ({ left: at - half, right: at + half });
  let x = Math.min(Math.max(centre, free.left + TRAVEL_PAD_PX + half), highest);
  const seen = markerInView(x, half, visible);
  if (seen !== x) {
    // Kept in view, the car must still sit in its free stretch; where it cannot, the compact car on top, in view.
    if (seen < free.left + TRAVEL_PAD_PX + half || seen > highest) {
      return joinIn({ left: seen, right: seen }, seen, taken, visible);
    }
    x = seen;
  }
  if (!clear(around(x), taken.markers)) {
    // Past the markers it would touch, where the free stretch still holds it.
    x = clearFrom(x, half, taken.markers);
    if (x > highest || markerInView(x, half, visible) !== x) {
      return joinIn(free, centre, taken, visible);
    }
  }
  if (labelPx + 2 * TRAVEL_PAD_PX > room) {
    return { marker: "full", x };
  }
  const inFree = Math.min(Math.max(x - labelPx / 2, free.left + TRAVEL_PAD_PX), free.right - TRAVEL_PAD_PX - labelPx);
  const labelLeft = clampLabel(inFree, x, labelPx, half, visible);
  // Kept in view, it must still sit in its free stretch, clear of the labels placed before it.
  if (labelLeft === undefined || labelLeft < free.left + TRAVEL_PAD_PX - 0.5 || labelLeft + labelPx > free.right - TRAVEL_PAD_PX + 0.5) {
    return { marker: "full", x };
  }
  return clear({ left: labelLeft, right: labelLeft + labelPx }, taken.labels) ? { labelLeft, marker: "full", x } : { marker: "full", x };
}

/** The compact car on top of a free stretch narrower than the car: its middle, or past the markers it would touch. */
function joinIn(free: Span, centre: number, taken: TakenSpans, visible?: Span): TripPlace {
  const half = TRAVEL_BADGE_PX / 2;
  const x = free.right - free.left >= TRAVEL_BADGE_PX ? Math.min(Math.max(centre, free.left + half), free.right - half) : (free.left + free.right) / 2;
  return { marker: "join", x: markerInView(clearFrom(markerInView(x, half, visible), half, taken.markers), half, visible) };
}

/**
 * A trip that does not fit: its car where its stop starts (`boundary`, kept in view), its label "{time} · doesn't fit"
 * in the stop, starting past the car (TRAVEL_PAD_PX clear of it), so it crosses neither the stop's leading stripe nor
 * the car (ui-gate 2026-11-21 item B). The label stays inside the space it has (`room`, the stop's end, or for the trip
 * home the next item's start), TRAVEL_PAD_PX clear of it; with no room there it is left to the tooltip, as a trip's
 * label with no room is (brief S17d item 2).
 */
export function placeMisfit(boundary: number, labelPx: number, taken: TakenSpans = { labels: [], markers: [] }, visible?: Span, room?: number): TripPlace {
  const half = TRAVEL_ICON_PX / 2;
  const x = markerInView(clearFrom(markerInView(boundary, half, visible), half, taken.markers), half, visible);
  const labelLeft = clampLabel(x + half + TRAVEL_PAD_PX, x, labelPx, half, visible);
  // Inside its space: from where the stop starts to TRAVEL_PAD_PX before its end.
  const inRoom = (left: number): boolean => room === undefined || (left >= boundary - 0.5 && left + labelPx <= room - TRAVEL_PAD_PX + 0.5);
  const fits = labelLeft !== undefined && inRoom(labelLeft) && clear({ left: labelLeft, right: labelLeft + labelPx }, taken.labels);
  return fits ? { labelLeft, marker: "misfit", x } : { marker: "misfit", x };
}

/** The spans a placed trip takes, for the trips after it on the row. */
export function takenBy(place: TripPlace, labelPx: number): { readonly marker: Span; readonly label?: Span } {
  const half = markerPx(place.marker) / 2;
  return { marker: { left: place.x - half, right: place.x + half }, ...(place.labelLeft === undefined ? {} : { label: { left: place.labelLeft, right: place.labelLeft + labelPx } }) };
}

/**
 * One trip of a row for placeRow: its line, its label's width, and, for a trip that does not fit, where its stop starts
 * and the right edge of the space its label has (placeMisfit's `room`).
 */
export interface RowTrip {
  readonly place: Span;
  readonly labelPx: number;
  readonly misfitAt?: number;
  readonly misfitRoom?: number;
}

/**
 * Every trip's marker and label on a row, in the order given: the trips that do not fit first, at their boundaries,
 * then the others left to right, each clear of those placed before it; every marker and label inside the canvas in view
 * (`visible`, markerInView and clampLabel) where the timeline gives it. A trip whose line is wholly out of view has no
 * marker (undefined): its car would sit under the resource name column or past the scroll edge (brief S17d item 4).
 */
export function placeRow(trips: readonly RowTrip[], items: readonly Span[], width: number, visible?: Span): (TripPlace | undefined)[] {
  const taken: { markers: Span[]; labels: Span[] } = { labels: [], markers: [] };
  const placed: (TripPlace | undefined)[] = trips.map(() => undefined);
  const keep = (index: number, place: TripPlace, labelPx: number): void => {
    placed[index] = place;
    const spans = takenBy(place, labelPx);
    taken.markers.push(spans.marker);
    if (spans.label) {
      taken.labels.push(spans.label);
    }
  };
  const inView = (trip: RowTrip): boolean => !visible || (trip.place.right > visible.left && trip.place.left < visible.right);
  const order = trips
    .map((trip, index) => ({ index, trip }))
    .filter(({ trip }) => inView(trip))
    .sort((one, other) => one.trip.place.left - other.trip.place.left);
  for (const { index, trip } of order) {
    if (trip.misfitAt !== undefined) {
      keep(index, placeMisfit(trip.misfitAt, trip.labelPx, taken, visible, trip.misfitRoom), trip.labelPx);
    }
  }
  for (const { index, trip } of order) {
    if (trip.misfitAt === undefined) {
      keep(index, placeTrip(trip.place, freeAround(trip.place, items, width), trip.labelPx, taken, visible), trip.labelPx);
    }
  }
  return placed;
}

// ---------------------------------------------------------------- words

export type TripWords = DurationWords & Pick<BoardWords, "sbRunKilometres" | "sbTravelLabel">;

/**
 * A trip's label, Matt's concept's "18 min · 12 km": its time and its distance as the result card says them
 * (sayTravelTime, sayDistance), joined as the concept joins them; the time alone where the store holds no distance.
 */
export function sayTrip(seconds: number, meters: number | undefined, words: TripWords, format: (value: number) => string = String): string {
  const time = sayTravelTime(seconds, words);
  return meters === undefined ? time : fill(words.sbTravelLabel, { distance: sayDistance(meters, words, format), time });
}

// ---------------------------------------------------------------- the drop check

/** A trip that does not fit beside a dropped work item: before it (from the stop before) or after it (to the next). */
export interface TravelMisfit {
  readonly side: "before" | "after";
  /** Seconds: the trip's time, and the time free between the two stops. */
  readonly needed: number;
  readonly free: number;
}

/** The scheduler's setting for a drop whose travel does not fit (S17c, `chr_travelfit`): Warn or Don't allow. */
export type TravelFitSetting = "warn" | "block";

/**
 * Whether the trips beside a work item dropped on a row fit, from the stored table the board holds (no call): from the
 * stop before it on the same day, or, as the day's first stop, from the resource's start location after its working
 * day starts; and to the stop after it, or, as the day's last stop, home to its end location (the start location when
 * it has none) before its working day ends. A pair not stored, with no road, a stop with no place, or a day whose
 * working hours were not read is no misfit: a drop is never refused for travel the board does not know (Matt
 * 2026-11-18, "free drag drop does not need and account"). Undefined when both fit.
 */
export function travelMisfit(item: RouteStop, others: readonly RouteStop[], table: TravelTable, dayOf: DayOf, ends?: RouteEnds, shift?: ShiftBounds): TravelMisfit | undefined {
  const place = item.place;
  if (!place) {
    return undefined;
  }
  const day = dayOf(item.start);
  const same = others.filter((one) => one.id !== item.id && dayOf(one.start) === day).sort(byStart);
  const before = [...same].reverse().find((one) => one.start < item.start || (one.start === item.start && one.end <= item.start));
  const after = same.find((one) => one !== before && one.start >= item.start);
  const check = (from: MapPoint | undefined, to: MapPoint | undefined, leaves: number | undefined, arrives: number | undefined, side: TravelMisfit["side"]): TravelMisfit | undefined => {
    if (!from || !to || leaves === undefined || arrives === undefined) {
      return undefined;
    }
    const trip = table.trip(from, to);
    const free = Math.max(0, Math.round((arrives - leaves) / 1000));
    return trip.kind === "trip" && trip.seconds > free ? { free, needed: trip.seconds, side } : undefined;
  };
  const home = ends?.end ?? ends?.start;
  // The day's first trip and its trip home, by the row's working day and its commute option (boardCommute.ts).
  const firstFrom = (): TravelMisfit | undefined => {
    if (!ends?.start || !shift) {
      return undefined;
    }
    const trip = table.trip(ends.start, place);
    if (trip.kind !== "trip" || trip.seconds === 0) {
      return undefined;
    }
    const judged = firstTrip(shift.start, shift.before ?? 0, trip.seconds, item.start);
    return judged.fits ? undefined : { free: judged.free, needed: trip.seconds, side: "before" };
  };
  const homeTo = (): TravelMisfit | undefined => {
    if (!home || !shift) {
      return undefined;
    }
    const trip = table.trip(place, home);
    const misfit = trip.kind === "trip" && trip.seconds > 0 ? homeMisfit(shift, trip.seconds, item.end) : undefined;
    return misfit ? { ...misfit, side: "after" } : undefined;
  };
  return (before ? check(before.place, item.place, before.end, item.start, "before") : firstFrom()) ?? (after ? check(item.place, after.place, item.end, after.start, "after") : homeTo());
}

/** What a drop does when its travel does not fit: lands with a warning, or is refused. */
export const misfitOutcome = (setting: TravelFitSetting): "warn" | "block" => setting;

// ---------------------------------------------------------------- the efficiency bar

/** A row's use of its shift time, in seconds, as Timefold's metrics name the parts. */
export interface ShiftUse {
  readonly service: number;
  readonly travel: number;
  readonly waiting: number;
  readonly breaks: number;
}

export const EFFICIENCY_PARTS = ["service", "travel", "waiting", "breaks", "unused"] as const;
export type EfficiencyPart = (typeof EFFICIENCY_PARTS)[number];

/** The bar's parts in order, in seconds; `unused` is absent when the row's shift time is not known. */
export interface Efficiency {
  readonly parts: readonly { readonly part: EfficiencyPart; readonly seconds: number }[];
  readonly total: number;
}

const inWindow = (instant: number, window: { readonly start: number; readonly end: number }): boolean => instant >= window.start && instant < window.end;

/**
 * The days the bar measures (agent design, not ruled): the days of the dates drawn on which the row has work. A day
 * with none is left out, so in Week and Month the days off and the idle days do not swamp the bar as unused time. A
 * row with no work in the dates drawn has no such day: its bar then measures every working day there, all unused.
 */
export function workDays(stops: readonly RouteStop[], window: { readonly start: number; readonly end: number }, dayOf: DayOf): Set<string> {
  return new Set(stops.filter((one) => inWindow(one.start, window)).map((one) => dayOf(one.start)));
}

/**
 * A row's shift time over the dates drawn, from its working hours as the read answered them: each day from its first
 * stretch's start to its last stretch's end, and the gaps between its stretches as breaks (as the run builder makes a
 * vehicle shift and its fixed breaks); with `only` not empty, the days it names alone (workDays). Undefined when the
 * read answered no working hours for it: no unused time is then shown, never one worked out from a guessed day.
 */
export function shiftTimeOf(hours: readonly PlacementSpan[] | undefined, window: { readonly start: number; readonly end: number }, dayOf: DayOf, only?: ReadonlySet<string>): { readonly seconds: number; readonly breaks: number; readonly gaps: readonly ShiftBounds[] } | undefined {
  if (hours === undefined) {
    return undefined;
  }
  const days = new Map<string, ShiftBounds[]>();
  for (const span of hours) {
    const from = Math.max(Date.parse(span.start), window.start);
    const to = Math.min(Date.parse(span.end), window.end);
    if (to <= from) {
      continue;
    }
    const day = dayOf(from);
    if (only && only.size > 0 && !only.has(day)) {
      continue;
    }
    days.set(day, [...(days.get(day) ?? []), { end: to, start: from }]);
  }
  let seconds = 0;
  const gaps: ShiftBounds[] = [];
  for (const stretches of days.values()) {
    const sorted = [...stretches].sort((one, other) => one.start - other.start);
    let reach = sorted[0]?.end ?? 0;
    seconds += (Math.max(...sorted.map((one) => one.end)) - (sorted[0]?.start ?? 0)) / 1000;
    for (const stretch of sorted.slice(1)) {
      if (stretch.start > reach) {
        gaps.push({ end: stretch.start, start: reach });
      }
      reach = Math.max(reach, stretch.end);
    }
  }
  const breaks = gaps.reduce((sum, gap) => sum + (gap.end - gap.start) / 1000, 0);
  return { breaks: Math.round(breaks), gaps, seconds: Math.round(seconds) };
}

/**
 * A row's use, in review and after Apply alike, from its work as drawn and the segments drawn: service is the length of
 * its work, travel the trips', breaks the gaps of its working hours (`gaps`, shiftTimeOf), waiting the waits' less the
 * time they share with a break, as Timefold's `totalWaitingTime` leaves a break's time out of the waiting it overlaps;
 * each counted where it starts in the dates drawn.
 */
export function recordUse(stops: readonly RouteStop[], segments: readonly TravelSegment[], gaps: readonly ShiftBounds[], window: { readonly start: number; readonly end: number }): ShiftUse {
  const seconds = (from: number, to: number): number => Math.max(0, (to - from) / 1000);
  const shared = (from: number, to: number): number => gaps.reduce((sum, gap) => sum + seconds(Math.max(from, gap.start), Math.min(to, gap.end)), 0);
  return {
    breaks: Math.round(gaps.reduce((sum, gap) => sum + seconds(gap.start, gap.end), 0)),
    service: Math.round(stops.filter((one) => inWindow(one.start, window)).reduce((sum, one) => sum + seconds(one.start, one.end), 0)),
    travel: Math.round(segments.filter((one) => one.kind === "trip" && inWindow(one.from, window)).reduce((sum, one) => sum + (one.seconds ?? 0), 0)),
    waiting: Math.round(segments.filter((one) => one.kind === "wait" && inWindow(one.from, window)).reduce((sum, one) => sum + seconds(one.from, one.to) - shared(one.from, one.to), 0)),
  };
}

/** The bar: service, travel, waiting, breaks, and the shift time left unused (never below zero) when it is known. */
export function efficiencyOf(use: ShiftUse, shiftSeconds: number | undefined): Efficiency {
  const used = use.service + use.travel + use.waiting + use.breaks;
  const parts: { part: EfficiencyPart; seconds: number }[] = [
    { part: "service", seconds: use.service },
    { part: "travel", seconds: use.travel },
    { part: "waiting", seconds: use.waiting },
    { part: "breaks", seconds: use.breaks },
  ];
  if (shiftSeconds !== undefined) {
    parts.push({ part: "unused", seconds: Math.max(0, shiftSeconds - used) });
  }
  return { parts, total: parts.reduce((sum, one) => sum + one.seconds, 0) };
}

/**
 * Whether the board's Fluent theme is dark, from its own `colorNeutralBackground1` (a Fluent theme names no mode): a
 * background whose relative luminance is under half. The efficiency bar then takes the dark pair of tokens, so service
 * stays its strongest part (ui-gate 2026-11-21 item E). With no theme the board runs on Fluent's light theme.
 */
export function isDarkTheme(background: string | undefined): boolean {
  const hex = background === undefined ? null : /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(background.trim());
  const rgb = background === undefined ? null : /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(background.trim());
  let channels: number[] | undefined;
  if (hex?.[1]) {
    const digits = hex[1].length === 3 ? [...hex[1]].map((one) => one + one) : (hex[1].match(/../g) ?? []);
    channels = digits.map((one) => parseInt(one, 16));
  } else if (rgb) {
    channels = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  }
  if (!channels || channels.length !== 3) {
    return false;
  }
  const [r = 0, g = 0, b = 0] = channels.map((one) => {
    const value = one / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.5;
}
