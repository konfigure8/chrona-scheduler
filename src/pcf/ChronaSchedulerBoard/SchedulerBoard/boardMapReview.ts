import type { MapFocus, MapRoute, MapStop, MapTravel } from "./boardMapPanel";
import { type DayOf, planRoute, type PlanRouteShift, type RouteStop, type ShiftBounds, type UnderWayTrip } from "./boardTravel";

/*
 * Review on the map (brief S17, "The map: design", "Review: before and proposed", part M4; the research's
 * differentiator "Before/after in review, per resource and on the map, applied per change"): which routes of the rows
 * in focus are drawn, what left a row and what joined it, and the comparison of a row's day before the run and as
 * proposed. No React, no PCF types and no map library (unit/boardMapReview.spec.ts).
 *
 * - The figures are the trips the Timeline draws (brief: "the sums of the trips the Timeline draws for that row and
 *   day"): before, the records' saved trips; proposed, the plan's own trips where the planner keeps the row's day as
 *   planned, else the saved trips of the stops where the board draws them. Both carry the travel time adjustment: the
 *   saved trips are measured with it, the plan's are the solver's with it. Never a figure from a road line.
 * - A day with a trip not worked out, out of date or unreadable has no total: the card says so and shows no saving
 *   (AGENTS.md 0.1). No part of a day stands in for the whole.
 */

/** Which routes of the rows in focus the map draws in review: before the run, as proposed, or both (it opens on Both). */
export type ReviewShow = "before" | "proposed" | "both";
export const REVIEW_SHOWS: readonly ReviewShow[] = ["before", "proposed", "both"];
export const REVIEW_OPENS: ReviewShow = "both";

/** The control acts on the rows in focus: with none in focus it changes nothing, so it is disabled with its reason. */
export const reviewShowOffered = (focus: MapFocus): boolean => focus.rows.length > 0;

/** What the map draws of a row in review: its proposed route; its route before the run (dotted); the work that left it; its stops before, numbered. */
export interface ReviewDraws {
  readonly proposed: boolean;
  /** The route before the run, a dotted line under the proposed one. */
  readonly before: boolean;
  /** Work that left the row: a hollow disc at its place, labelled where it went. */
  readonly leaving: boolean;
  /** Every stop of the day before the run as a hollow disc with its number then (Before alone: no proposed disc covers them). */
  readonly beforeNumbers: boolean;
  /** Work that joined the row is labelled where it came from. */
  readonly joining: boolean;
}

/** With no row in focus the map draws every proposed route and nothing of before; a row in focus is drawn as the control says. */
export function reviewDraws(show: ReviewShow, inFocus: boolean): ReviewDraws {
  if (!inFocus) {
    return { before: false, beforeNumbers: false, joining: false, leaving: false, proposed: true };
  }
  return { before: show !== "proposed", beforeNumbers: show === "before", joining: show !== "before", leaving: show !== "proposed", proposed: show !== "before" };
}

/** The road lines of a route before the run are a slot of their own: they are held beside the proposed route's, never in its place. */
export const BEFORE_SLOT = "~before";
/** A run's key (boardRoadLines.ts, routeRuns: the row, "@", the day, then the places) for a route before the run. */
export const beforeDay = (day: string): string => `${day}${BEFORE_SLOT}`;
export const isBeforeKey = (key: string): boolean => key.slice(0, key.indexOf("\n")).endsWith(BEFORE_SLOT);

// ---------------------------------------------------------------- what moved

/** Where a work item stands: its row and its day on the row's clock. */
export interface At {
  readonly row: string;
  readonly day: string;
}

/** Each work item of these rows' stops, by its id, where it stands. */
export function placesAt(stops: ReadonlyMap<string, readonly RouteStop[]>, dayOf: (row: string) => DayOf): Map<string, At> {
  const at = new Map<string, At>();
  for (const [row, list] of stops) {
    const day = dayOf(row);
    for (const stop of list) {
      at.set(stop.id, { day: day(stop.start), row });
    }
  }
  return at;
}

/**
 * The work that leaves each row's day and the work that joins it: a stop of a row's day before the run that the plan
 * (as the planner keeps it) has on another row or day, or on none; a stop of a row's day as proposed that was on
 * another row or day before, or on none. Each by its work item's id, with where it goes or came from (undefined: no
 * resource). A dropped change is drawn where its record has it, so it is in neither.
 */
export function movedWork(input: {
  readonly before: readonly MapRoute[];
  readonly proposed: readonly MapRoute[];
  readonly beforeAt: ReadonlyMap<string, At>;
  readonly proposedAt: ReadonlyMap<string, At>;
  readonly day: string;
}): { readonly leaving: ReadonlyMap<string, At | undefined>; readonly joining: ReadonlyMap<string, At | undefined> } {
  const leaving = new Map<string, At | undefined>();
  const joining = new Map<string, At | undefined>();
  const elsewhere = (at: At | undefined, row: string): boolean => at === undefined || at.row !== row || at.day !== input.day;
  for (const route of input.before) {
    for (const stop of route.stops) {
      const now = input.proposedAt.get(stop.id);
      if (elsewhere(now, route.row)) leaving.set(stop.id, now);
    }
  }
  for (const route of input.proposed) {
    for (const stop of route.stops) {
      const was = input.beforeAt.get(stop.id);
      if (elsewhere(was, route.row)) joining.set(stop.id, was);
    }
  }
  return { joining, leaving };
}

// ---------------------------------------------------------------- a row's day of travel

/**
 * A day's travel: the sum of its trips, metres where every trip has them; or not worked out, with the trips that are
 * not: `to` the stops whose trip into them is not, `homes` how many trips home are not. The card names them.
 */
export type DayTravel = { readonly kind: "known"; readonly seconds: number; readonly meters?: number } | { readonly kind: "unknown"; readonly to: readonly string[]; readonly homes: number };

const add = (one: { seconds: number; meters: number | undefined }, trip: { readonly seconds: number; readonly meters?: number }): void => {
  one.seconds += trip.seconds;
  one.meters = one.meters === undefined || trip.meters === undefined ? undefined : one.meters + trip.meters;
};
const known = (sum: { seconds: number; meters: number | undefined }): DayTravel => ({ kind: "known", seconds: sum.seconds, ...(sum.meters === undefined ? {} : { meters: sum.meters }) });

/**
 * A row's day from its stops' travel as drawn: the trip to each stop and, after the last, the trip home. Not worked
 * out when a stop has no place (no trip to it or from it is known), when a trip is missing, out of date or unreadable,
 * or when the trip home is missing or out of date. A first stop with no start place to come from has no trip: none is
 * missing. A day with no stops has no travel.
 */
export function savedDayTravel(route: Pick<MapRoute, "stops">): DayTravel {
  const sum = { meters: 0 as number | undefined, seconds: 0 };
  const to: string[] = [];
  let home = false;
  for (const stop of route.stops) {
    const state = stop.travel;
    if (!stop.place) {
      to.push(stop.id);
      continue;
    }
    switch (state.kind) {
      case "none":
        continue;
      case "missing":
      case "unreadable":
        to.push(stop.id);
        continue;
      case "planned":
        add(sum, state.trip);
        if (state.home) add(sum, state.home);
        continue;
      default:
        if (state.trip.stale === true) {
          to.push(stop.id);
        } else {
          add(sum, state.trip);
        }
        if (state.home === "missing" || state.home?.stale === true) {
          home = true;
        } else if (state.home) {
          add(sum, state.home);
        }
    }
  }
  return to.length > 0 || home ? { homes: home ? 1 : 0, kind: "unknown", to } : known(sum);
}

/**
 * A row's day as the plan has it, where the planner keeps it as planned: its stops with the plan's trips (the trip to
 * each stop, and the trip home after the last) and its travel, the sum of every trip the Timeline draws from the plan
 * for that day (planRoute), the legs to located breaks among them. `shifts` are the plan's vehicle shifts of the row on
 * that day; `drawn` the row's stops where the board draws them; `underWayTrip` the stored trip to work under way, which
 * the plan does not answer (underWayTrips: from the stop drawn before it). Not worked out when a stop has no place, a
 * visit has no trip (from the plan, or for work under way from the stored table), or the plan neither places nor holds
 * the stop (pinned work the run leaves out): the Timeline marks the same trips (rowSegments).
 */
export function plannedRoute(
  route: MapRoute,
  shifts: readonly PlanRouteShift[],
  drawn: readonly RouteStop[],
  underWayTrip: (visitId: string) => UnderWayTrip,
  bounds?: ShiftBounds,
): { readonly route: MapRoute; readonly travel: DayTravel } {
  const segments = shifts.flatMap((shift) => planRoute(shift, underWayTrip, drawn, bounds));
  const visits = new Map(shifts.flatMap((shift) => shift.items).flatMap((item) => (item.kind === "visit" ? [[item.id, item] as const] : [])));
  const to: string[] = [];
  const sum = { meters: 0 as number | undefined, seconds: 0 };
  for (const segment of segments) {
    if (segment.kind === "trip") add(sum, { seconds: segment.seconds ?? 0, ...(segment.meters === undefined ? {} : { meters: segment.meters }) });
  }
  const home = segments.find((segment) => segment.kind === "trip" && segment.home === true);
  const last = route.stops.length - 1;
  const stops = route.stops.map((stop, index): MapStop => {
    const into = segments.find((segment) => segment.kind === "trip" && segment.home !== true && segment.toStop === stop.id);
    const visit = visits.get(stop.id);
    let trip: { readonly seconds: number; readonly meters?: number } | undefined;
    if (into) {
      trip = { seconds: into.seconds ?? 0, ...(into.meters === undefined ? {} : { meters: into.meters }) };
    } else if (visit?.underWay) {
      const stored = underWayTrip(stop.id).trip;
      trip = stored.kind === "trip" ? { seconds: stored.seconds, ...(stored.meters === undefined ? {} : { meters: stored.meters }) } : undefined;
    } else if (visit?.seconds !== undefined) {
      // A trip of no time (the same place) draws no segment: it is a trip all the same.
      trip = { seconds: visit.seconds, ...(visit.meters === undefined ? {} : { meters: visit.meters }) };
    } else if (!visit && segments.some((segment) => segment.kind === "wait" && segment.toStop === stop.id)) {
      // A located break of no time (held work at the place before it): the Timeline draws its wait and no trip.
      trip = { seconds: 0 };
    }
    if (trip === undefined || !stop.place) {
      to.push(stop.id);
      return { ...stop, travel: { kind: "missing", last: index === last } };
    }
    const travel: MapTravel = { kind: "planned", trip, ...(index === last && home ? { home: { seconds: home.seconds ?? 0, ...(home.meters === undefined ? {} : { meters: home.meters }) } } : {}) };
    return { ...stop, travel };
  });
  const travel: DayTravel = to.length === 0 ? known(sum) : { homes: 0, kind: "unknown", to };
  const { travel: _held, ...rest } = route;
  return { route: { ...rest, stops, ...(travel.kind === "known" ? { travel: { seconds: travel.seconds, ...(travel.meters === undefined ? {} : { meters: travel.meters }) } } : {}) }, travel };
}

// ---------------------------------------------------------------- the comparison

/** A row's day, before or as proposed: its stops and its travel. */
export interface DaySide {
  readonly stops: number;
  readonly travel: DayTravel;
}

/** The comparison of some rows' day: before, as proposed, and the travel saved where both are worked out (negative: more travel). */
export interface Compared {
  readonly before: DaySide;
  readonly proposed: DaySide;
  readonly saving?: { readonly seconds: number; readonly meters?: number };
}

const sumSides = (sides: readonly DaySide[]): DaySide => {
  const sum = { meters: 0 as number | undefined, seconds: 0 };
  const to: string[] = [];
  let homes = 0;
  let whole = true;
  for (const side of sides) {
    if (side.travel.kind === "unknown") {
      whole = false;
      to.push(...side.travel.to);
      homes += side.travel.homes;
    } else {
      add(sum, side.travel);
    }
  }
  return { stops: sides.reduce((count, side) => count + side.stops, 0), travel: whole ? known(sum) : { homes, kind: "unknown", to } };
};

/** The trips a side has not worked out: how many, and the one stop when it is a single trip into it. */
export function notWorkedOut(travel: DayTravel): { readonly count: number; readonly to?: string } | undefined {
  if (travel.kind === "known") {
    return undefined;
  }
  const count = travel.to.length + travel.homes;
  const [only] = travel.to;
  return count === 1 && only !== undefined ? { count, to: only } : { count };
}

/** The rows' days added up, before and as proposed; a row with no day on one side counts nothing there. One row not worked out leaves its side's total not worked out. */
export function compare(rows: readonly string[], before: ReadonlyMap<string, DaySide>, proposed: ReadonlyMap<string, DaySide>): Compared {
  const none: DaySide = { stops: 0, travel: { kind: "known", meters: 0, seconds: 0 } };
  const was = sumSides(rows.map((row) => before.get(row) ?? none));
  const now = sumSides(rows.map((row) => proposed.get(row) ?? none));
  if (was.travel.kind === "unknown" || now.travel.kind === "unknown") {
    return { before: was, proposed: now };
  }
  const meters = was.travel.meters === undefined || now.travel.meters === undefined ? undefined : was.travel.meters - now.travel.meters;
  return { before: was, proposed: now, saving: { seconds: was.travel.seconds - now.travel.seconds, ...(meters === undefined ? {} : { meters }) } };
}

/** A distance under this is no difference: it says 0.0 km. */
const METERS_SAID = 50;

/**
 * How the saving is said: less travel, more, or the same, by the time as the board says it (whole minutes); the
 * distance beside the time only where it differs the same way. The figures are said without their sign.
 */
export function savingSaid(saving: { readonly seconds: number; readonly meters?: number }): { readonly kind: "less" | "more" | "same"; readonly seconds: number; readonly meters?: number } {
  const minutes = Math.round(saving.seconds / 60);
  if (minutes === 0) {
    return { kind: "same", seconds: 0 };
  }
  const kind = minutes > 0 ? "less" : "more";
  const meters = saving.meters !== undefined && Math.abs(saving.meters) >= METERS_SAID && Math.sign(saving.meters) === Math.sign(minutes) ? Math.abs(saving.meters) : undefined;
  return { kind, seconds: Math.abs(saving.seconds), ...(meters === undefined ? {} : { meters }) };
}
