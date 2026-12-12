import type { PlanOffer } from "./boardAllowance";
import type { MapPoint } from "./boardDetails";
import { type ActionCall, type Asked, bodyOf, notConnected, refusalOf, type RunRefusal, unreadable } from "./boardRun";
import { type BoardWords, fill } from "./boardStrings";
import { adjustedSeconds, byStop, type DayOf, dayTravel, needsUpdate, placeOfPoint, type RouteEnds, type RouteStop, type TravelSource, travelSourceOf, type TravelTable } from "./boardTravel";
import { coverageOfRefusal, type OutsidePlace, sayOutsideNames, sayRegions, type TravelRegion } from "./boardTravelCoverage";
import { durationOf, holdsHome, type Place, samePlace, START_LOCATION, type TravelDocument, travelSeconds } from "./boardTravelDocument";

/*
 * Travel saved with a move on the board (brief S17, "Travel and routing, version 1", slice 1, "A drop by hand" and
 * "Update travel"; agent design, not ruled, unless it quotes Matt). A drop rewrites the documents of the records whose
 * stop before, or whose place as the day's last stop, the move changes (the drop table: at most five records and three
 * legs a moved work item); each leg is taken from the table the board holds, and the legs it lacks from
 * chr_AdapterTravelLookup; the documents ride on the drop's one chr_AdapterApply call. A trip not worked out is saved
 * empty and its reason shows, never a guess (AGENTS.md 0.1). Update travel fills every stale, missing or unreadable
 * trip in view the same way, as travel-only rows. Pure apart from the lookup's call (unit/boardTravelMove.spec.ts).
 */

/** One trip a document needs: from a work record (or the resource's start) to a work record (or the resource's end). */
export interface TravelLeg {
  readonly resource: string;
  readonly from?: string;
  readonly to?: string;
  readonly fromPlace: MapPoint;
  readonly toPlace: MapPoint;
}

/**
 * What a save writes in one record's travel column:
 * - `clear`: empty it (unscheduled, no place, nothing to measure from, or a day's last stop with no end to go home to);
 * - `keep`: the saved document less its trip home (the stop is no longer the day's last; its own trip still holds);
 * - `legs`: a new document from its trip in and, on the day's last stop, its trip home.
 */
export type TravelWrite =
  | { readonly work: string; readonly kind: "clear" }
  | { readonly work: string; readonly kind: "keep"; readonly document: TravelDocument }
  | { readonly work: string; readonly kind: "legs"; readonly trip: TravelLeg; readonly home?: TravelLeg };

/** A move as a save sends it: the work item, and its new row and times (undefined: unscheduled). */
export interface TravelMove {
  readonly work: string;
  readonly place?: MapPoint;
  readonly to?: { readonly row: string; readonly start: number; readonly end: number };
}

export interface DropPlan {
  readonly writes: readonly TravelWrite[];
  /** Each touched row's stops as the moves leave them. */
  readonly after: ReadonlyMap<string, readonly RouteStop[]>;
}

const dayKey = (row: string, day: string): string => `${row}|${day}`;

/** The legs of one stop at its place in its day, or a clear when no document can be saved there. */
function writeFor(ends: RouteEnds, order: readonly RouteStop[], index: number): TravelWrite {
  const stop = order[index];
  if (!stop) {
    throw new Error("No stop at that place of the day.");
  }
  const before = index > 0 ? order[index - 1] : undefined;
  const from = before ? before.place : ends.start;
  const home = ends.end ?? ends.start;
  const last = index === order.length - 1;
  // The plug-in takes a document only with its stop before's place, and the trip home on the day's last stop.
  if (!stop.place || !from || (last && !home)) {
    return { kind: "clear", work: stop.id };
  }
  const trip: TravelLeg = { fromPlace: from, resource: ends.id, to: stop.id, toPlace: stop.place, ...(before ? { from: before.id } : {}) };
  return { kind: "legs", trip, work: stop.id, ...(last && home ? { home: { from: stop.id, fromPlace: stop.place, resource: ends.id, toPlace: home } } : {}) };
}

/**
 * The documents a set of moves rewrites (the drop table, generalised to every stop of the days it touches): a moved work
 * item; a stop whose stop before changes; a stop that becomes the day's last (its trip home); a stop that is no longer the
 * day's last keeps its document less the trip home where its own trip still holds, else gets its trip again. Untouched
 * work keeps its saved trips, stale or not. An unscheduled work item is cleared.
 */
export function planDrop(input: {
  readonly rows: ReadonlyMap<string, RouteEnds>;
  readonly stops: ReadonlyMap<string, readonly RouteStop[]>;
  readonly dayOf: (row: string) => DayOf;
  readonly moves: readonly TravelMove[];
}): DropPlan {
  const moved = new Map(input.moves.map((one) => [one.work, one]));
  const before = new Map<string, { row: string; day: string; index: number; last: boolean; pred: string }>();
  const days = new Map<string, RouteStop[]>();
  for (const [row, stops] of input.stops) {
    const dayOf = input.dayOf(row);
    for (const stop of stops) {
      const key = dayKey(row, dayOf(stop.start));
      days.set(key, [...(days.get(key) ?? []), stop]);
    }
  }
  for (const [key, stops] of days) {
    const order = [...stops].sort(byStop);
    const [row = "", day = ""] = key.split("|");
    order.forEach((stop, index) => before.set(stop.id, { day, index, last: index === order.length - 1, pred: index > 0 ? (order[index - 1]?.id ?? START_LOCATION) : START_LOCATION, row }));
  }
  const touched = new Set<string>();
  const after = new Map<string, RouteStop[]>();
  for (const [row, stops] of input.stops) {
    after.set(row, stops.filter((one) => !moved.has(one.id)));
  }
  const writes: TravelWrite[] = [];
  for (const move of input.moves) {
    const was = before.get(move.work);
    if (was) {
      touched.add(dayKey(was.row, was.day));
    }
    if (!move.to) {
      writes.push({ kind: "clear", work: move.work });
      continue;
    }
    const held = was ? input.stops.get(was.row)?.find((one) => one.id === move.work) : undefined;
    const stop: RouteStop = { end: move.to.end, id: move.work, start: move.to.start, ...(move.place ? { place: move.place } : {}), ...(held?.saved ? { saved: held.saved } : {}) };
    after.set(move.to.row, [...(after.get(move.to.row) ?? []), stop]);
    touched.add(dayKey(move.to.row, input.dayOf(move.to.row)(move.to.start)));
  }
  for (const key of touched) {
    const [row = "", day = ""] = key.split("|");
    const ends = input.rows.get(row) ?? { id: row };
    const dayOf = input.dayOf(row);
    const order = (after.get(row) ?? []).filter((one) => dayOf(one.start) === day).sort(byStop);
    order.forEach((stop, index) => {
      const was = before.get(stop.id);
      const pred = index > 0 ? (order[index - 1]?.id ?? START_LOCATION) : START_LOCATION;
      const last = index === order.length - 1;
      if (moved.has(stop.id) || !was || was.row !== row || was.pred !== pred) {
        writes.push(writeFor(ends, order, index));
        return;
      }
      if (last === was.last) {
        return;
      }
      if (last) {
        // Now the day's last: its trip home is worked out, and so its whole document (one document, one source).
        writes.push(writeFor(ends, order, index));
        return;
      }
      // No longer the day's last: its own trip still holds where its document matches the day as left (and includes
      // the setup's travel time adjustment), and the trip home goes. A document that is empty, stale or unreadable is
      // untouched work: it keeps what it holds.
      const saved = stop.saved;
      const from = index > 0 ? order[index - 1]?.place : ends.start;
      if (saved?.kind === "document" && saved.otherFactor !== true && holdsHome(saved.document) && stop.place && from && saved.document.previousStandstill === pred && samePlace(saved.document.previousStandstillLocation, placeOfPoint(from)) && samePlace(saved.document.location, placeOfPoint(stop.place))) {
        const { endLocation: _end, travelTimeFromLastVisitToEndLocation: _time, travelDistanceFromLastVisitToEndLocationMeters: _meters, ...rest } = saved.document;
        writes.push({ document: rest, kind: "keep", work: stop.id });
      }
    });
  }
  return { after, writes };
}

// ---------------------------------------------------------------- each leg's answer

/** A leg's answer: a time (with the setup's travel time adjustment in it) with who worked it out, no road, not on the map, no place, or not in what the board holds. */
export type LegAnswer =
  | { readonly kind: "time"; readonly seconds: number; readonly meters?: number; readonly source: TravelSource; readonly fromPlace: Place; readonly toPlace: Place }
  | { readonly kind: "noRoad" }
  | { readonly kind: "notOnMap" }
  | { readonly kind: "noPlace" }
  | { readonly kind: "missing" };

export const legKey = (leg: Pick<TravelLeg, "resource" | "from" | "to">): string => `${leg.resource}|${leg.from ?? ""}|${leg.to ?? ""}`;

/** Every leg of the writes, once each. */
export function legsOf(writes: readonly TravelWrite[]): TravelLeg[] {
  const seen = new Map<string, TravelLeg>();
  for (const write of writes) {
    if (write.kind === "legs") {
      for (const leg of write.home ? [write.trip, write.home] : [write.trip]) {
        seen.set(legKey(leg), leg);
      }
    }
  }
  return [...seen.values()];
}

/** A leg from the table the board holds: a stored time with the table's source, no road, or missing (not stored, or no table). */
export function tableAnswer(table: TravelTable | undefined, leg: TravelLeg): LegAnswer {
  const trip = table?.trip(leg.fromPlace, leg.toPlace);
  if (!trip || !table?.source) {
    return { kind: "missing" };
  }
  switch (trip.kind) {
    case "trip":
      return { fromPlace: placeOfPoint(leg.fromPlace), kind: "time", seconds: trip.seconds, source: table.source, toPlace: placeOfPoint(leg.toPlace), ...(trip.meters === undefined ? {} : { meters: trip.meters }) };
    case "noRoad":
      return { kind: "noRoad" };
    case "notOnMap":
      return { kind: "notOnMap" };
    default:
      return { kind: "missing" };
  }
}

/** One record's travel as the save writes it: the document, or empty with why (none where nothing can be measured). */
export interface ResolvedTravel {
  readonly work: string;
  readonly document?: TravelDocument;
  /** Why an empty document is empty this session; absent for a clear. */
  readonly mark?: "noRoad" | "notOnMap" | "missing";
}

const later = (one: TravelSource, other: TravelSource): TravelSource => (other.answeredAt > one.answeredAt ? other : one);

/**
 * The documents of the writes from each leg's answer (`method` `move`, `calculatedAt` the latest answer's time,
 * `multiplier` the setup's, which the answers' times include). A leg with no time empties its document: no road, not
 * on the map, or not worked out (`missing`); no place empties it with no mark (the board draws no trip there).
 */
export function resolveWrites(writes: readonly TravelWrite[], answer: (leg: TravelLeg) => LegAnswer, multiplier: number): ResolvedTravel[] {
  return writes.map((write): ResolvedTravel => {
    if (write.kind === "clear") {
      return { work: write.work };
    }
    if (write.kind === "keep") {
      return { document: write.document, work: write.work };
    }
    const trip = answer(write.trip);
    const home = write.home ? answer(write.home) : undefined;
    for (const one of [trip, home]) {
      if (one && one.kind !== "time") {
        return one.kind === "noPlace" ? { work: write.work } : { mark: one.kind, work: write.work };
      }
    }
    if (trip.kind !== "time" || (home !== undefined && home.kind !== "time")) {
      return { mark: "missing", work: write.work };
    }
    const source = home ? later(trip.source, home.source) : trip.source;
    const document: TravelDocument = {
      calculatedAt: source.answeredAt,
      location: trip.toPlace,
      method: "move",
      multiplier,
      previousStandstill: write.trip.from ?? START_LOCATION,
      previousStandstillLocation: trip.fromPlace,
      profile: source.profile,
      provider: source.provider,
      travelTimeFromPreviousStandstill: durationOf(trip.seconds),
      ...(trip.meters === undefined ? {} : { travelDistanceMetersFromPreviousStandstill: trip.meters }),
      ...(home
        ? {
            endLocation: home.toPlace,
            travelTimeFromLastVisitToEndLocation: durationOf(home.seconds),
            ...(home.meters === undefined ? {} : { travelDistanceFromLastVisitToEndLocationMeters: home.meters }),
          }
        : {}),
    };
    return { document, work: write.work };
  });
}

/**
 * The trips a drop's check counts from the documents the drop will send, by work record, in seconds: the trip into the
 * work item where it is placed, the trip into its new next stop, and the trip home on the day's last stop. They are the
 * drop's own documents (planDrop, resolveWrites), each leg from the table the board holds; the plug-in's check of the
 * save counts a trip from the document the request sends for the record (AdapterManual.KnownTrips), so the preview
 * counts the same. A leg the table lacks is not known: its record has no entry and its trip counts as none (brief S21,
 * section 3: "A trip not worked out yet is not counted"). No lookup is asked.
 */
export function dropTrips(input: {
  readonly row: string;
  readonly work: string;
  readonly place?: MapPoint;
  readonly placed: { readonly start: number; readonly end: number };
  readonly ends: ReadonlyMap<string, RouteEnds>;
  /** The row's stops as the records hold them. */
  readonly stops: readonly RouteStop[];
  readonly dayOf: DayOf;
  readonly table: TravelTable | undefined;
  readonly multiplier: number;
}): Map<string, { travelSeconds?: number; homeSeconds?: number }> {
  const plan = planDrop({
    dayOf: () => input.dayOf,
    moves: [{ to: { end: input.placed.end, row: input.row, start: input.placed.start }, work: input.work, ...(input.place ? { place: input.place } : {}) }],
    rows: input.ends,
    stops: new Map([[input.row, input.stops]]),
  });
  const trips = new Map<string, { travelSeconds?: number; homeSeconds?: number }>();
  for (const one of resolveWrites(plan.writes, (leg) => tableAnswer(input.table, leg), input.multiplier)) {
    const trip = one.document ? travelSeconds(one.document.travelTimeFromPreviousStandstill) : undefined;
    if (!one.document || trip === undefined) {
      continue;
    }
    const home = one.document.travelTimeFromLastVisitToEndLocation === undefined ? undefined : travelSeconds(one.document.travelTimeFromLastVisitToEndLocation);
    trips.set(one.work, { travelSeconds: trip, ...(home === undefined ? {} : { homeSeconds: home }) });
  }
  return trips;
}

// ---------------------------------------------------------------- the lookup (chr_AdapterTravelLookup)

export const LOOKUP_ACTION = "chr_AdapterTravelLookup";
/** The most legs one lookup asks (the Custom API's bound). */
export const LOOKUP_MOST_LEGS = 150;
/** The lookup's wait: the plug-in's own calls (its lookup waits 45 s for a source that starts from asleep) and the call (travel sources design, "Request shape and limits", A drop's lookup). */
export const LOOKUP_TIMEOUT_MS = 60_000;
/** The most travel rows one save writes (chr_AdapterApply's bound for Update travel). */
export const MOST_TRAVEL_ROWS = 250;

export interface LookupAnswer {
  readonly source?: TravelSource;
  readonly answers: ReadonlyMap<string, LegAnswer>;
  readonly checked: boolean;
}

const pair = (value: unknown): Place | undefined =>
  Array.isArray(value) && value.length === 2 && value.every((one) => typeof one === "number" && Number.isFinite(one)) ? [value[0] as number, value[1] as number] : undefined;
const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;

/**
 * The lookup's answer read strictly against the legs asked: each in order, its state, a time with its seconds;
 * undefined when it is not that shape. The answer's seconds are road times: each is lengthened by the setup's
 * `multiplier` here, where the board reads it (adjustedSeconds).
 */
export function lookupAnswerOf(body: Record<string, unknown>, legs: readonly TravelLeg[], multiplier: number): LookupAnswer | undefined {
  if (!Array.isArray(body.legs) || body.legs.length !== legs.length || typeof body.checked !== "boolean") {
    return undefined;
  }
  const source = body.provider === undefined && body.profile === undefined && body.answeredAt === undefined ? undefined : travelSourceOf(body);
  if ((body.provider !== undefined || body.answeredAt !== undefined) && !source) {
    return undefined;
  }
  const answers = new Map<string, LegAnswer>();
  for (let index = 0; index < legs.length; index += 1) {
    const leg = legs[index];
    if (!leg) {
      return undefined;
    }
    const one = (body.legs as Record<string, unknown>[])[index];
    const id = (value: unknown): string | undefined => (typeof value === "string" ? value.replace(/[{}]/g, "").toLowerCase() : undefined);
    if (!one || typeof one !== "object" || id(one.resource) !== leg.resource || id(one.from) !== leg.from || id(one.to) !== leg.to) {
      return undefined;
    }
    if (one.state === "time") {
      const from = pair(one.fromLocation);
      const to = pair(one.toLocation);
      if (!whole(one.seconds) || (one.meters !== undefined && !whole(one.meters)) || !from || !to || !source) {
        return undefined;
      }
      answers.set(legKey(leg), { fromPlace: from, kind: "time", seconds: adjustedSeconds(one.seconds, multiplier), source, toPlace: to, ...(one.meters === undefined ? {} : { meters: one.meters }) });
    } else if (one.state === "noRoad" || one.state === "notOnMap" || one.state === "noPlace") {
      answers.set(legKey(leg), { kind: one.state });
    } else {
      return undefined;
    }
  }
  return { answers, checked: body.checked, ...(source ? { source } : {}) };
}

/** Asks Chrona, through the plug-in, for the legs (1 to 150): record ids only, never places or codes. */
export async function lookupTravel(call: ActionCall, schedulerId: string, legs: readonly TravelLeg[], multiplier: number): Promise<Asked<LookupAnswer>> {
  if (legs.length < 1 || legs.length > LOOKUP_MOST_LEGS) {
    throw new Error(`A lookup asks 1 to ${LOOKUP_MOST_LEGS} legs.`);
  }
  const request = { legs: legs.map((leg) => ({ resource: leg.resource, ...(leg.from ? { from: leg.from } : {}), ...(leg.to ? { to: leg.to } : {}) })) };
  const answer = await call({ name: LOOKUP_ACTION, parameters: { CalendarId: schedulerId.replace(/[{}]/g, ""), RequestJson: JSON.stringify(request) } });
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  const body = bodyOf(answer);
  const read = body ? lookupAnswerOf(body, legs, multiplier) : undefined;
  return read ? { ok: true, value: read } : { ok: false, refusal: unreadable("The answer is not a lookup's result.") };
}

// ---------------------------------------------------------------- what the planner is told

/** A lookup that answered no time, as the planner is told it (the Outcomes table). */
export type TravelOutcome =
  | { readonly kind: "limit"; readonly retryAt?: string }
  | { readonly kind: "provider" }
  /** Chrona's travel service was still starting when the tries ran out. */
  | { readonly kind: "starting" }
  /** A place of the move lies in no region Chrona has travel for: what is there, in ids the board holds. */
  | { readonly kind: "outside"; readonly places: readonly OutsidePlace[] }
  /** The move's places lie in more than one region. */
  | { readonly kind: "regions"; readonly regions: readonly TravelRegion[] }
  | { readonly kind: "runFilling" }
  | { readonly kind: "unreachable" }
  | { readonly kind: "notSetUp"; readonly detail: string }
  | { readonly kind: "noAccount" }
  | { readonly kind: "overFree"; readonly resources: number; readonly free: number; readonly trialUsed: boolean; readonly portalUrl?: string }
  | { readonly kind: "payment"; readonly portalUrl?: string }
  | { readonly kind: "plansUnreadable" };

/** The outcome of a lookup's refusal (or of no answer within its wait: `timedOut`). Every refusal has one; none is passed as found. */
export function outcomeOf(refusal: RunRefusal): TravelOutcome {
  const values = refusal.parameters;
  const apiCode = values.apiCode;
  const portal = values.portalUrl === undefined ? {} : { portalUrl: values.portalUrl };
  if (refusal.adapter) {
    switch (apiCode) {
      case "travel_allowance_used":
        return { kind: "limit", ...(values.retryAt === undefined ? {} : { retryAt: values.retryAt }) };
      case "travel_provider_unavailable":
        // Still starting: the plug-in passes Chrona's parameter on as text.
        return values.starting === "true" ? { kind: "starting" } : { kind: "provider" };
      case "travel_answer_unreadable":
        return { kind: "provider" };
      case "travel_outside_coverage":
      case "travel_regions_mixed": {
        const coverage = coverageOfRefusal(refusal);
        // A coverage refusal whose list can't be read is said with Chrona's own sentence, never as another cause.
        return coverage === undefined ? { detail: refusal.message, kind: "notSetUp" } : coverage.kind === "outside" ? { kind: "outside", places: coverage.places } : { kind: "regions", regions: coverage.regions };
      }
      case "travel_fill_incomplete":
        return { kind: "runFilling" };
      case "travel_not_configured":
      case "travel_store_unavailable":
      case "travel_store_unreadable":
        return { detail: refusal.message, kind: "notSetUp" };
      case "free_people_exceeded": {
        const resources = Number(values.resources);
        const free = Number(values.free);
        if (Number.isInteger(resources) && Number.isInteger(free)) {
          return { free, kind: "overFree", resources, trialUsed: values.trialUsed === "true", ...portal };
        }
        return { detail: refusal.message, kind: "notSetUp" };
      }
      case "payment_required":
        return { kind: "payment", ...portal };
      case "plans_unreadable":
        return { kind: "plansUnreadable" };
      default:
        break;
    }
    if (notConnected(refusal)) {
      return { kind: "noAccount" };
    }
    if (refusal.code === "service_unavailable" && (values.timedOut === "true" || values.step === "session" || values.step === "lookup")) {
      return { kind: "unreachable" };
    }
    return { detail: refusal.message, kind: "notSetUp" };
  }
  // No answer at all: the network, the platform, or the board's own wait.
  return { kind: "unreachable" };
}

// ---------------------------------------------------------------- Update travel

/**
 * The writes of Update travel: every stop of the rows' days in view whose saved trip is stale, missing or unreadable
 * (needsUpdate), with its trip in and, on the day's last stop, its trip home. `inView` says whether a day is drawn.
 */
export function updateWrites(input: {
  readonly rows: ReadonlyMap<string, RouteEnds>;
  readonly stops: ReadonlyMap<string, readonly RouteStop[]>;
  readonly dayOf: (row: string) => DayOf;
  readonly inView: (stop: RouteStop) => boolean;
}): TravelWrite[] {
  const writes: TravelWrite[] = [];
  for (const [row, stops] of input.stops) {
    const ends = input.rows.get(row) ?? { id: row };
    const dayOf = input.dayOf(row);
    const days = new Map<string, RouteStop[]>();
    for (const stop of stops) {
      days.set(dayOf(stop.start), [...(days.get(dayOf(stop.start)) ?? []), stop]);
    }
    for (const day of days.values()) {
      const read = dayTravel(ends, day);
      const order = read.map((one) => one.stop);
      read.forEach(({ state, stop }, index) => {
        if (input.inView(stop) && needsUpdate(state)) {
          writes.push(writeFor(ends, order, index));
        }
      });
    }
  }
  return writes;
}

/** A list in parts of at most `most`, in order. */
export function partsOf<T>(items: readonly T[], most: number): T[][] {
  const parts: T[][] = [];
  for (let index = 0; index < items.length; index += most) {
    parts.push(items.slice(index, index + most));
  }
  return parts;
}

// ---------------------------------------------------------------- the outcome's line

export type OutcomeWords = Pick<
  BoardWords,
  | "sbTravelOutLimitAt"
  | "sbTravelOutLimit"
  | "sbTravelOutProvider"
  | "sbTravelOutRun"
  | "sbTravelOutUnreachable"
  | "sbTravelOutNotSetUp"
  | "sbTravelOutNoAccount"
  | "sbTravelOutFree"
  | "sbTravelOutPlans"
  | "sbTravelUpLimitAt"
  | "sbTravelUpLimit"
  | "sbTravelUpProvider"
  | "sbTravelUpUnreachable"
  | "sbTravelUpNotSetUp"
  | "sbTravelUpFree"
  | "sbTravelUpPlans"
  | "sbTravelStarting"
  | "sbTravelOutOutside"
  | "sbTravelOutRegions"
  | "sbTravelUpOutside"
  | "sbTravelUpRegions"
  | "sbTravelOutsideNames"
  | "sbMarkMore"
  | "sbRegionNa"
  | "sbRegionEu"
  | "sbRegionAu"
  | "sbRegionNz"
  | "sbPlanPayment"
>;

/** The line's words, its detail (Chrona's sentence, under Details) and its action, by the Outcomes table. */
export interface OutcomeSaid {
  readonly sentence: string;
  readonly detail?: string;
  /** `none`: nothing on the board can help (places Chrona has no travel for). */
  readonly action: "update" | "settings" | "plan" | "none";
  readonly offer?: PlanOffer;
}

/**
 * The line of a move's (or Update travel's, `update`) travel that wasn't worked out, `table` the resources' name in a
 * sentence. `sayTime` writes `retryAt` on the
 * scheduler's clock; one it can't write is said as no time ("Try again later."). `placeName` is the name the board
 * holds of a work item or a resource at a place outside the regions.
 */
export function sayTravelOutcome(
  outcome: TravelOutcome,
  update: boolean,
  words: OutcomeWords,
  format: (value: number) => string,
  table: string,
  sayTime: (instant: string) => string | undefined,
  placeName: (place: OutsidePlace) => string | undefined = () => undefined,
): OutcomeSaid {
  switch (outcome.kind) {
    case "limit": {
      const time = outcome.retryAt === undefined ? undefined : sayTime(outcome.retryAt);
      return {
        action: "update",
        sentence: time === undefined ? (update ? words.sbTravelUpLimit : words.sbTravelOutLimit) : fill(update ? words.sbTravelUpLimitAt : words.sbTravelOutLimitAt, { time }),
      };
    }
    case "provider":
      return { action: "update", sentence: update ? words.sbTravelUpProvider : words.sbTravelOutProvider };
    case "starting":
      return { action: "update", sentence: words.sbTravelStarting };
    case "outside": {
      const detail = sayOutsideNames(outcome.places, placeName, words, format);
      // Scheduler settings, where Plan travel is switched off: what the sentence says to do.
      return { action: "settings", sentence: update ? words.sbTravelUpOutside : words.sbTravelOutOutside, ...(detail ? { detail } : {}) };
    }
    case "regions": {
      const regions = sayRegions(outcome.regions, words);
      return { action: "none", sentence: fill(update ? words.sbTravelUpRegions : words.sbTravelOutRegions, { regions }) };
    }
    case "runFilling":
      return { action: "update", sentence: words.sbTravelOutRun };
    case "unreachable":
      return { action: "update", sentence: update ? words.sbTravelUpUnreachable : words.sbTravelOutUnreachable };
    case "notSetUp":
      return { action: "update", detail: outcome.detail, sentence: update ? words.sbTravelUpNotSetUp : words.sbTravelOutNotSetUp };
    case "noAccount":
      return { action: "settings", sentence: words.sbTravelOutNoAccount };
    case "overFree":
      return { action: "plan", offer: outcome.trialUsed ? { subscribe: true } : { subscribe: true, trial: true }, sentence: fill(update ? words.sbTravelUpFree : words.sbTravelOutFree, { free: format(outcome.free), table }) };
    case "payment":
      return { action: "plan", offer: { billing: true }, sentence: words.sbPlanPayment };
    default:
      return { action: "update", sentence: update ? words.sbTravelUpPlans : words.sbTravelOutPlans };
  }
}
