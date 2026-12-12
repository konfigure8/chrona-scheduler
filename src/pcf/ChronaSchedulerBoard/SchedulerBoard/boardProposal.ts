import { type DropVerdict, checkProposed, othersOf } from "./boardManual";
import type { PlacementRules } from "./boardPlacement";
import type { PlanningMode, ReadDates, ReadResource, ReadWork } from "./boardRead";
import { type ActionCall, type Asked, type RunRefusal, type RunWindow, bodyOf, refusalOf, spanSeconds, unreadable } from "./boardRun";

/*
 * A run's plan as a proposal on the board, and its save (Chrona Data Wrangler, brief S14, part S14.7):
 * - chr_AdapterPrepareApply `part: "plan"` answers the run's plan by record; the board compares it with the work it
 *   reads for the run's planning window and shows each difference as a change the planner keeps or drops;
 * - `part: "prepare"` checks the changes kept. The board sends no time and no resource of the plan: the run's id, the
 *   work items whose change is dropped, and for every other work item of the plan what the board showed of it (`seen`);
 * - chr_AdapterApply saves the prepared change, whole or in parts, and `read: true` answers what became of a save.
 * Every answer is read strictly: one that is not its shape is a failure the proposal bar shows, never a plan with nothing in
 * it or a save that looks done (AGENTS.md 0.1). Nothing is retried here. The types mirror AdapterPlanResult,
 * AdapterPrepareRequest, AdapterPrepareResult, AdapterApplyRequest and AdapterApplyResult of packages/chrona-contracts
 * (src/adapter.ts), which the free scheduler's public source does not carry; unit/boardProposal.spec.ts holds them to
 * that package's case files. No React and no PCF types: tested as it is.
 */

export const PREPARE_ACTION = "chr_AdapterPrepareApply";
export const APPLY_ACTION = "chr_AdapterApply";

/** A record's id as the board's rows and bars carry it (boardMap.ts, idOf). */
const boardId = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

export interface PlanPlacement {
  readonly work: string;
  /** Absent when the plan's resource is no row of the board now: the placement can't be saved. */
  readonly resource?: string;
  readonly start: string;
  readonly end: string;
  /**
   * With travel on (brief S17, "The travel the solver answers"; absent with travel off): the trip to the work item from
   * the stop before, under Timefold's names `travelTimeFromPreviousStandstill` (in seconds here) and
   * `travelDistanceMetersFromPreviousStandstill` (absent when the travel table holds no distance), and Timefold's
   * `arrivalTime`, where the trip ends (brief S17b: the trip is drawn to scale, ending there).
   */
  readonly travel?: { readonly seconds: number; readonly meters?: number; readonly arrival: string };
}

/**
 * Held work under way at a shift's start, as the plan keeps it (PlanHeld; Matt 2026-11-20: "treat it as work under way,
 * a visit pinned in the route with its real times"): no change, drawn pinned at its record's times.
 */
export interface PlanHeldRead {
  readonly work: string;
  /** Absent when the plan's vehicle is no row of the board now. */
  readonly resource?: string;
  readonly start: string;
  readonly end: string;
}

/**
 * One match of a hard rule the plan breaks, as the run's score analysis names it (PlanConflict; Matt 2026-11-20: "a
 * locked record that itself breaks a rule shows as a conflict"): the rule's name, and the work item and resource it is
 * about where it names them.
 */
export interface PlanConflictRead {
  readonly rule: string;
  readonly work?: string;
  readonly resource?: string;
}

export interface PlanUnassignment {
  readonly work: string;
  /** The resource the work item is taken off. */
  readonly from: string;
  readonly start?: string;
  readonly end?: string;
}

/** A vehicle shift's durations as Timefold names them (`VehicleShiftMetrics`), each always answered. */
export const SHIFT_DURATIONS = [
  "totalServiceDuration",
  "totalBreakDuration",
  "totalWaitingTime",
  "totalTravelTime",
  "travelTimeFromStartLocationToFirstVisit",
  "travelTimeBetweenVisits",
  "travelTimeFromLastVisitToEndLocation",
  "overtime",
  "availableOvertime",
] as const;
/** A vehicle shift's distances (`VehicleShiftMetrics`), each absent when the travel table gives none. */
export const SHIFT_DISTANCES = ["totalTravelDistanceMeters", "travelDistanceFromStartLocationToFirstVisitMeters", "travelDistanceBetweenVisitsMeters", "travelDistanceFromLastVisitToEndLocationMeters"] as const;
/** A plan's travel durations as Timefold names them (`RoutePlanOutputMetrics`), each always answered. */
export const KPI_DURATIONS = ["totalTravelTime", "travelTimeFromStartLocationToFirstVisit", "travelTimeBetweenVisits", "travelTimeFromLastVisitToEndLocation", "averageTravelTimePerVisit"] as const;
/** A plan's travel distances (`RoutePlanOutputMetrics`), each absent when the travel table gives none. */
export const KPI_DISTANCES = [...SHIFT_DISTANCES, "averageTravelDistanceMetersPerVisit"] as const;

/** One vehicle shift of a plan with travel on (PlanShift): its durations in seconds and its distances in meters, by Timefold's names. */
export interface PlanShiftRead {
  /** Absent when the plan's vehicle is no row of the board now. */
  readonly resource?: string;
  readonly startTime: string;
  readonly seconds: Readonly<Record<(typeof SHIFT_DURATIONS)[number], number>>;
  readonly meters: Readonly<Partial<Record<(typeof SHIFT_DISTANCES)[number], number>>>;
  /** Absent when it can't be determined (an unreachable stop). */
  readonly endLocationArrivalTime?: string;
  /** The shift's itinerary in its order (PlanShiftItem): each visit by its work item, each break with its times and trip. */
  readonly itinerary: readonly PlanItemRead[];
}

/**
 * One item of a shift's itinerary (PlanShiftVisit, PlanShiftBreak): a visit names its work item, whose times and trip
 * are its placement's; a break has its times and, when it has a location, the trip to it (seconds, meters where the
 * travel table gives them). `unreachable`: no road leads to the break.
 */
export type PlanItemRead =
  /** `pinned`: work under way, kept at its place (Timefold's `VisitPlan.pinned`); it is in `held`, never a placement. */
  | { readonly kind: "VISIT"; readonly id: string; readonly pinned?: true }
  | {
      readonly kind: "BREAK";
      readonly id: string;
      readonly startTime: string;
      readonly endTime: string;
      readonly travel?: { readonly seconds: number; readonly meters?: number };
      readonly unreachable?: true;
    }
  /**
   * A floating break at its place in the shift's order (PlanShiftFloatingBreak): its id only; its moment is in the plan's
   * `breaks`. It is no stop: it has no trip. `unreachable`: after a stop no road leads to, it has no moment.
   */
  | { readonly kind: "BREAK"; readonly id: string; readonly floating: true; readonly unreachable?: true };

/** One floating break of a plan (PlanBreak): where the solver put it; `late` when it ends after its latest end. */
export interface PlanBreakRead {
  readonly id: string;
  /** Absent when the plan's vehicle is no row of the board now. */
  readonly resource?: string;
  readonly start: string;
  readonly end: string;
  readonly late?: true;
}

/** A plan's travel totals with travel on (PlanKpis): durations in seconds, distances in meters, by Timefold's names. */
export interface PlanKpisRead {
  readonly seconds: Readonly<Record<(typeof KPI_DURATIONS)[number], number>>;
  readonly meters: Readonly<Partial<Record<(typeof KPI_DISTANCES)[number], number>>>;
}

/** A run's plan in record ids (AdapterPlanResult). */
export interface RunPlanRead {
  readonly runId: string;
  readonly revision: string;
  readonly window: RunWindow;
  readonly score: string;
  readonly placements: readonly PlanPlacement[];
  readonly unassigned: readonly string[];
  readonly unassignments: readonly PlanUnassignment[];
  /** Of `unassigned`: the work the answer held in an itinerary with no times, because no road leads to it or to a stop before it. Absent when there is none. */
  readonly unreachable?: readonly string[];
  /** With travel on: each vehicle shift with its totals. Absent with travel off. */
  readonly shifts?: readonly PlanShiftRead[];
  /** With travel on: the plan's travel totals. Absent with travel off. */
  readonly kpis?: PlanKpisRead;
  /** Held work under way at a shift's start, by resource then start. Absent when the plan holds none. */
  readonly held?: readonly PlanHeldRead[];
  /** The hard rules the plan breaks, one a match. Absent when it breaks none. */
  readonly conflicts?: readonly PlanConflictRead[];
  /** The floating breaks the plan takes, by resource then start. Absent when it takes none. */
  readonly breaks?: readonly PlanBreakRead[];
}

const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const instant = (value: unknown): value is string => text(value) && !Number.isNaN(Date.parse(value));
const count = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const length = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const optional = (value: unknown, is: (one: unknown) => boolean): boolean => value === undefined || is(value);
const texts = (value: unknown): value is string[] => Array.isArray(value) && value.every(text);

/** Durations and distances by Timefold's names: every duration in seconds, each distance read where answered; undefined when one is not its shape. */
function totalsOf<D extends string, M extends string>(
  value: unknown,
  durations: readonly D[],
  distances: readonly M[],
): { readonly seconds: Record<D, number>; readonly meters: Partial<Record<M, number>> } | undefined {
  if (!value || typeof value !== "object") {
    return undefined;
  }
  const read = value as Record<string, unknown>;
  const seconds = {} as Record<D, number>;
  for (const name of durations) {
    const one = spanSeconds(read[name]);
    if (one === undefined) {
      return undefined;
    }
    seconds[name] = one;
  }
  const meters: Partial<Record<M, number>> = {};
  for (const name of distances) {
    const one = read[name];
    if (one !== undefined) {
      if (!(name === "averageTravelDistanceMetersPerVisit" ? length(one) : count(one))) {
        return undefined;
      }
      meters[name] = one as number;
    }
  }
  return { meters, seconds };
}

/** A shift's itinerary (PlanShiftItem[]); undefined when an item is not its shape. */
function itineraryOf(value: unknown): PlanItemRead[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const items: PlanItemRead[] = [];
  for (const one of value as {
    id?: unknown;
    kind?: unknown;
    startTime?: unknown;
    endTime?: unknown;
    travelTimeFromPreviousStandstill?: unknown;
    travelDistanceMetersFromPreviousStandstill?: unknown;
    unreachable?: unknown;
  }[]) {
    if (!one || !text(one.id)) {
      return undefined;
    }
    if (one.kind === "VISIT") {
      // A visit's times and trip are its placement's (or its held work's): an item that carries its own is not the
      // shape. `pinned` is true or absent.
      const pinned = (one as { pinned?: unknown }).pinned;
      if (Object.keys(one).some((key) => key !== "id" && key !== "kind" && key !== "pinned") || (pinned !== undefined && pinned !== true)) {
        return undefined;
      }
      items.push({ id: one.id, kind: "VISIT", ...(pinned === true ? { pinned: true as const } : {}) });
      continue;
    }
    // A floating break: its id, its kind and `floating`, and `unreachable` where no road leads to the stop before it.
    if (one.kind === "BREAK" && (one as { floating?: unknown }).floating !== undefined) {
      if ((one as { floating?: unknown }).floating !== true || Object.keys(one).some((key) => key !== "id" && key !== "kind" && key !== "floating" && key !== "unreachable") || (one.unreachable !== undefined && one.unreachable !== true)) {
        return undefined;
      }
      items.push({ floating: true, id: one.id, kind: "BREAK", ...(one.unreachable === true ? { unreachable: true as const } : {}) });
      continue;
    }
    if (one.kind !== "BREAK" || !instant(one.startTime) || !instant(one.endTime) || Date.parse(one.endTime) < Date.parse(one.startTime) || (one.unreachable !== undefined && one.unreachable !== true)) {
      return undefined;
    }
    // A trip to a break with a location: a time, and a distance only with it.
    const seconds = one.travelTimeFromPreviousStandstill === undefined ? undefined : spanSeconds(one.travelTimeFromPreviousStandstill);
    const meters = one.travelDistanceMetersFromPreviousStandstill;
    if ((one.travelTimeFromPreviousStandstill !== undefined && seconds === undefined) || (meters !== undefined && (seconds === undefined || !count(meters)))) {
      return undefined;
    }
    items.push({
      endTime: one.endTime,
      id: one.id,
      kind: "BREAK",
      startTime: one.startTime,
      ...(seconds === undefined ? {} : { travel: { seconds, ...(meters === undefined ? {} : { meters }) } }),
      ...(one.unreachable === true ? { unreachable: true as const } : {}),
    });
  }
  return items;
}

/** A plan's vehicle shifts (PlanShift); undefined when one is not its shape. */
function shiftsOf(value: unknown): PlanShiftRead[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const shifts: PlanShiftRead[] = [];
  for (const one of value as { resource?: unknown; startTime?: unknown; metrics?: { endLocationArrivalTime?: unknown }; itinerary?: unknown }[]) {
    const totals = one ? totalsOf(one.metrics, SHIFT_DURATIONS, SHIFT_DISTANCES) : undefined;
    const itinerary = one ? itineraryOf(one.itinerary) : undefined;
    if (!one || !totals || !itinerary || !optional(one.resource, text) || !instant(one.startTime) || !optional(one.metrics?.endLocationArrivalTime, instant)) {
      return undefined;
    }
    const arrival = one.metrics?.endLocationArrivalTime as string | undefined;
    shifts.push({
      ...totals,
      itinerary,
      startTime: one.startTime,
      ...(one.resource === undefined ? {} : { resource: one.resource as string }),
      ...(arrival === undefined ? {} : { endLocationArrivalTime: arrival }),
    });
  }
  return shifts;
}

/** A plan's work under way (PlanHeld[]); undefined when one is not its shape, or ends before it starts. */
function heldOf(value: unknown): PlanHeldRead[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const held: PlanHeldRead[] = [];
  for (const one of value as { work?: unknown; resource?: unknown; start?: unknown; end?: unknown }[]) {
    if (!one || !text(one.work) || !optional(one.resource, text) || !instant(one.start) || !instant(one.end) || Date.parse(one.end) <= Date.parse(one.start)) {
      return undefined;
    }
    held.push({ end: one.end, start: one.start, work: one.work, ...(one.resource === undefined ? {} : { resource: one.resource as string }) });
  }
  return held;
}

/** A plan's floating breaks (PlanBreak[]); undefined when one is not its shape. An empty list is no answer: absent means none. */
function breaksOf(value: unknown): PlanBreakRead[] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined;
  }
  const breaks: PlanBreakRead[] = [];
  for (const one of value as { id?: unknown; resource?: unknown; start?: unknown; end?: unknown; late?: unknown }[]) {
    if (!one || !text(one.id) || !optional(one.resource, text) || !instant(one.start) || !instant(one.end) || Date.parse(one.end) <= Date.parse(one.start) || (one.late !== undefined && one.late !== true)) {
      return undefined;
    }
    breaks.push({ end: one.end, id: one.id, start: one.start, ...(one.resource === undefined ? {} : { resource: one.resource as string }), ...(one.late === true ? { late: true as const } : {}) });
  }
  return breaks;
}

/** A plan's conflicts (PlanConflict[]); undefined when one is not its shape. An empty list is no answer: absent means none. */
function conflictsOf(value: unknown): PlanConflictRead[] | undefined {
  if (!Array.isArray(value) || value.length === 0) {
    return undefined;
  }
  const conflicts: PlanConflictRead[] = [];
  for (const one of value as { rule?: unknown; work?: unknown; resource?: unknown }[]) {
    if (!one || !text(one.rule) || !optional(one.work, text) || !optional(one.resource, text)) {
      return undefined;
    }
    conflicts.push({ rule: one.rule, ...(one.work === undefined ? {} : { work: one.work as string }), ...(one.resource === undefined ? {} : { resource: one.resource as string }) });
  }
  return conflicts;
}

async function ask(call: ActionCall, action: string, recordId: string, request: unknown): Promise<Asked<Record<string, unknown>>> {
  const answer = await call({ name: action, parameters: { CalendarId: recordId.replace(/[{}]/g, ""), RequestJson: JSON.stringify(request) } });
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  const body = bodyOf(answer);
  return body ? { ok: true, value: body } : { ok: false, refusal: unreadable("The answer holds no result.") };
}

/**
 * The run's plan by record. Nothing is written. `travel`: whether the setup plans travel (the board's read): a plan of a
 * travel setup carries each placement's trip, its vehicle shifts and its `kpis`; one of a setup without travel carries
 * none of them. A plan that does not is an answer that can't be read, never a plan shown without its travel.
 */
export async function readRunPlan(call: ActionCall, recordId: string, runId: string, travel = false): Promise<Asked<RunPlanRead>> {
  const answer = await ask(call, PREPARE_ACTION, recordId, { part: "plan", runId });
  if (!answer.ok) {
    return answer;
  }
  const body = answer.value;
  const window = body.window as { start?: unknown; end?: unknown } | null | undefined;
  const placements = body.placements as {
    work?: unknown;
    resource?: unknown;
    start?: unknown;
    end?: unknown;
    arrivalTime?: unknown;
    travelTimeFromPreviousStandstill?: unknown;
    travelDistanceMetersFromPreviousStandstill?: unknown;
  }[];
  // A placement's trip, as Timefold names it: all of it or none; a distance only with a time.
  // A trip arrives no later than its service starts (Timefold's early arrival waits).
  const tripOf = (one: (typeof placements)[number]): { ok: boolean; travel?: { seconds: number; meters?: number; arrival: string } } => {
    if (one.travelTimeFromPreviousStandstill === undefined) {
      return { ok: one.travelDistanceMetersFromPreviousStandstill === undefined && one.arrivalTime === undefined };
    }
    const seconds = spanSeconds(one.travelTimeFromPreviousStandstill);
    const meters = one.travelDistanceMetersFromPreviousStandstill;
    if (seconds === undefined || !optional(meters, count) || !instant(one.arrivalTime) || (instant(one.start) && Date.parse(one.arrivalTime) > Date.parse(one.start))) {
      return { ok: false };
    }
    return { ok: true, travel: { arrival: one.arrivalTime, seconds, ...(meters === undefined ? {} : { meters: meters as number }) } };
  };
  const unassignments = body.unassignments as { work?: unknown; from?: unknown; start?: unknown; end?: unknown }[];
  const unassigned: unknown = body.unassigned;
  const unreachable: unknown = body.unreachable;
  const revision: unknown = body.revision;
  if (
    body.runId !== runId ||
    !text(revision) ||
    typeof body.score !== "string" ||
    !window ||
    !instant(window.start) ||
    !instant(window.end) ||
    Date.parse(window.end) <= Date.parse(window.start) ||
    !Array.isArray(placements) ||
    placements.some((one) => !one || !text(one.work) || !optional(one.resource, text) || !instant(one.start) || !instant(one.end) || !tripOf(one).ok) ||
    !texts(unassigned) ||
    (unreachable !== undefined && (!texts(unreachable) || (unreachable).some((id) => !(unassigned).some((other) => boardId(other) === boardId(id))))) ||
    !Array.isArray(unassignments) ||
    unassignments.some((one) => !one || !text(one.work) || !text(one.from) || !optional(one.start, instant) || !optional(one.end, instant))
  ) {
    return { ok: false, refusal: unreadable("The answer is not a run's plan.") };
  }
  // A work item is in a plan once: placed, or left unassigned. An answer that names one twice is not read.
  const named = [...placements.map((one) => boardId(one.work as string)), ...unassigned.map(boardId)];
  if (new Set(named).size !== named.length || unassignments.some((one) => !unassigned.some((id) => boardId(id) === boardId(one.work as string)))) {
    return { ok: false, refusal: unreadable("The plan names a work item twice, or takes off one it does not leave unassigned.") };
  }
  // The plan's travel (brief S17, "The travel the solver answers"): all of it with travel on, none of it with travel off.
  const shifts = body.shifts === undefined ? undefined : shiftsOf(body.shifts);
  const kpis = body.kpis === undefined ? undefined : totalsOf(body.kpis, KPI_DURATIONS, KPI_DISTANCES);
  if ((body.shifts !== undefined && !shifts) || (body.kpis !== undefined && !kpis)) {
    return { ok: false, refusal: unreadable("The plan's travel totals are not their shape.") };
  }
  // Work under way (`held`) and the rules the plan breaks (`conflicts`), each absent or a list of its shape.
  const held = body.held === undefined ? undefined : heldOf(body.held);
  const conflicts = body.conflicts === undefined ? undefined : conflictsOf(body.conflicts);
  if ((body.held !== undefined && !held) || (body.conflicts !== undefined && !conflicts)) {
    return { ok: false, refusal: unreadable("The plan's work under way or its conflicts are not their shape.") };
  }
  // The floating breaks the plan takes (brief S21, "From the solver"): absent, or a list of its shape.
  const breaks = body.breaks === undefined ? undefined : breaksOf(body.breaks);
  if (body.breaks !== undefined && !breaks) {
    return { ok: false, refusal: unreadable("The plan's breaks are not their shape.") };
  }
  // Work under way is in a plan once, and is neither placed nor left unassigned: it is pinned in an itinerary.
  const heldIds = (held ?? []).map((one) => boardId(one.work));
  if (new Set(heldIds).size !== heldIds.length || heldIds.some((id) => named.includes(id)) || (held !== undefined && !shifts)) {
    return { ok: false, refusal: unreadable("The plan's work under way is named twice, placed, or held outside a vehicle shift.") };
  }
  // Every placement is one visit of one itinerary, and every visit of an itinerary is a placement; every pinned visit
  // is work under way, and all of it is pinned.
  if (shifts) {
    const items = shifts.flatMap((shift) => shift.itinerary.filter((item): item is Extract<PlanItemRead, { kind: "VISIT" }> => item.kind === "VISIT"));
    const visits = items.filter((item) => item.pinned !== true).map((item) => boardId(item.id));
    const pinned = items.filter((item) => item.pinned === true).map((item) => boardId(item.id));
    const placed = new Set(placements.map((one) => boardId(one.work as string)));
    if (new Set(visits).size !== visits.length || visits.length !== placed.size || visits.some((id) => !placed.has(id))) {
      return { ok: false, refusal: unreadable("The plan's itineraries do not name each placement once.") };
    }
    if (new Set(pinned).size !== pinned.length || pinned.length !== heldIds.length || pinned.some((id) => !heldIds.includes(id))) {
      return { ok: false, refusal: unreadable("The plan's pinned visits are not its work under way.") };
    }
  }
  // A trip is read whole or not at all (tripOf): a time without its arrival, or the reverse, was refused above.
  const tripped = placements.filter((one) => one.travelTimeFromPreviousStandstill !== undefined && one.arrivalTime !== undefined).length;
  if (travel ? !shifts || !kpis || tripped !== placements.length : shifts !== undefined || kpis !== undefined || placements.some((one) => one.travelTimeFromPreviousStandstill !== undefined)) {
    return {
      ok: false,
      refusal: unreadable(travel ? "The plan of a setup with travel answers no travel for every placement, or no shifts or kpis." : "The plan of a setup without travel answers travel."),
    };
  }
  return {
    ok: true,
    value: {
      ...(shifts ? { shifts } : {}),
      ...(kpis ? { kpis } : {}),
      ...(held ? { held } : {}),
      ...(conflicts ? { conflicts } : {}),
      ...(breaks ? { breaks } : {}),
      placements: placements.map((one) => {
        const trip = tripOf(one).travel;
        return { end: one.end as string, start: one.start as string, work: one.work as string, ...(one.resource === undefined ? {} : { resource: one.resource as string }), ...(trip ? { travel: trip } : {}) };
      }),
      revision,
      runId,
      score: body.score,
      unassigned,
      ...(unreachable === undefined ? {} : { unreachable: unreachable }),
      unassignments: unassignments.map((one) => ({
        from: one.from as string,
        work: one.work as string,
        ...(one.start === undefined ? {} : { start: one.start as string }),
        ...(one.end === undefined ? {} : { end: one.end as string }),
      })),
      window: { end: window.end, start: window.start },
    },
  };
}

// ---------------------------------------------------------------- the proposal: the plan against the board's work

/**
 * Why the board leaves a change out of a save, before the server is asked:
 * - `noResource`: the plan's resource is no row of the board now;
 * - `timeChanged`: in Fixed date, the plan's time is not the record's, and Fixed date writes no time (the server's
 *   `time_changed`);
 * - `notRead`: the board read no such work item for the run's dates, so it has nothing it showed of it.
 */
export type CantSave = "noResource" | "timeChanged" | "notRead";

/** One difference between the plan and the records: a placement on another resource or at another time, or work taken off its resource. */
export interface PlanChange {
  /** The work item's id on the board. */
  readonly id: string;
  /** The work record's id as the plan names it: what `dropped` sends. */
  readonly work: string;
  /** `assign`: the record has no resource. `move`: another resource or time. `takeOff`: the plan leaves it unassigned. */
  readonly kind: "assign" | "move" | "takeOff";
  /** The resource the record holds, as the board's rows carry it. */
  readonly from?: string;
  /** The resource the plan places it on. */
  readonly to?: string;
  /** Where the plan places it, two instants; absent for `takeOff`. */
  readonly start?: string;
  readonly end?: string;
  readonly cant?: CantSave;
}

export interface Proposal {
  readonly plan: RunPlanRead;
  readonly changes: readonly PlanChange[];
  /** How many work items the plan leaves with no resource that had none: nothing is written for them. */
  readonly leftUnassigned: number;
}

const sameInstant = (one: string | undefined, other: string | undefined): boolean => one !== undefined && other !== undefined && Date.parse(one) === Date.parse(other);

/**
 * The plan as changes of the records the board read for the run's dates (`work`, by the board's id). A placement that
 * equals its record is no change. `rows` are the ids of the board's rows: a placement on a resource that is none of
 * them can't be shown, so it can't be reviewed or saved from this board.
 */
export function proposalOf(plan: RunPlanRead, work: ReadonlyMap<string, ReadWork>, mode: PlanningMode, rows: ReadonlySet<string>): Proposal {
  const changes: PlanChange[] = [];
  for (const placed of plan.placements) {
    const id = boardId(placed.work);
    const record = work.get(id);
    const to = placed.resource === undefined ? undefined : boardId(placed.resource);
    const base = { end: placed.end, id, start: placed.start, work: placed.work, ...(to === undefined ? {} : { to }) };
    if (!record) {
      changes.push({ ...base, cant: "notRead", kind: "assign" });
      continue;
    }
    const from = record.resource === undefined ? undefined : boardId(record.resource);
    const sameTime = sameInstant(placed.start, record.start) && sameInstant(placed.end, record.end);
    if (to !== undefined && to === from && sameTime) {
      continue;
    }
    const cant: CantSave | undefined = to === undefined || !rows.has(to) ? "noResource" : mode === "fixedDate" && !sameTime ? "timeChanged" : undefined;
    changes.push({ ...base, kind: from === undefined ? "assign" : "move", ...(from === undefined ? {} : { from }), ...(cant ? { cant } : {}) });
  }
  for (const off of plan.unassignments) {
    const id = boardId(off.work);
    changes.push({ from: boardId(off.from), id, kind: "takeOff", work: off.work, ...(work.has(id) ? {} : { cant: "notRead" as const }) });
  }
  // Work the plan places nowhere and does not take off: with no resource in its record (or none read), it has none.
  // One that keeps a resource the plan never takes off (pinned work) is not unassigned.
  const takenOff = new Set(plan.unassignments.map((off) => boardId(off.work)));
  const leftUnassigned = plan.unassigned.map(boardId).filter((id) => !takenOff.has(id) && work.get(id)?.resource === undefined).length;
  return { changes, leftUnassigned, plan };
}

/** What the proposal bar counts, as the planner's drops leave it. */
export interface ProposalCounts {
  /** The changes a save would write: kept, and none the board leaves out. */
  readonly toSave: number;
  /** Of them, the work taken off its resource. */
  readonly takenOff: number;
  readonly leftUnassigned: number;
  /** The changes the board leaves out of a save, that the planner has not dropped. */
  readonly cantSave: number;
  /** The changes the planner dropped. */
  readonly dropped: number;
  /** Of the dropped changes, the placements of work whose record has no resource: it stays unassigned. */
  readonly droppedUnassigned: number;
  /** Of the changes the board leaves out, the placements of work whose record has no resource: it stays unassigned. */
  readonly cantUnassigned: number;
  /**
   * The work with no resource once the changes kept are saved, counted as the check counts it: what the plan had no
   * place for, what the save takes off its resource, and the work with no resource whose placement is dropped or
   * left out. One number, for the proposal bar and the save dialog.
   */
  readonly unassigned: number;
}

export function countsOf(proposal: Proposal, dropped: ReadonlySet<string>): ProposalCounts {
  const kept = proposal.changes.filter((change) => !dropped.has(change.id));
  const savable = kept.filter((change) => change.cant === undefined);
  // A placement of work the board read with no resource: left as it is, that work has none.
  const stays = (change: PlanChange): boolean => change.kind === "assign" && change.cant !== "notRead";
  const takenOff = savable.filter((change) => change.kind === "takeOff").length;
  const droppedUnassigned = proposal.changes.filter((change) => dropped.has(change.id) && stays(change)).length;
  const cantUnassigned = kept.filter((change) => change.cant !== undefined && stays(change)).length;
  return {
    cantSave: kept.length - savable.length,
    cantUnassigned,
    dropped: proposal.changes.length - kept.length,
    droppedUnassigned,
    leftUnassigned: proposal.leftUnassigned,
    takenOff,
    toSave: savable.length,
    unassigned: proposal.leftUnassigned + takenOff + droppedUnassigned + cantUnassigned,
  };
}

/** What the board showed of a work item when its change was reviewed (SeenWork): each member as the read answered it. */
export interface SeenWork {
  readonly id: string;
  readonly resource?: string;
  readonly start?: string;
  readonly end?: string;
}

export interface PrepareRequest {
  readonly part: "prepare";
  readonly operationId: string;
  readonly runId: string;
  readonly dropped: readonly string[];
  readonly seen: readonly SeenWork[];
}

/**
 * The check's request. `dropped`: the changes the planner dropped and the ones the board leaves out (a placement at
 * another time in Fixed date among them), by the plan's own record ids. `seen`: every other work item the plan places
 * or takes off, a change or not, as the board read it.
 */
export function prepareRequest(operationId: string, proposal: Proposal, work: ReadonlyMap<string, ReadWork>, dropped: ReadonlySet<string>): PrepareRequest {
  const out = new Map(proposal.changes.filter((change) => dropped.has(change.id) || change.cant !== undefined).map((change) => [change.id, change.work]));
  const seen: SeenWork[] = [];
  for (const one of [...proposal.plan.placements, ...proposal.plan.unassignments]) {
    const id = boardId(one.work);
    const record = work.get(id);
    if (out.has(id) || !record) {
      continue;
    }
    seen.push({
      id: record.id,
      ...(record.resource === undefined ? {} : { resource: record.resource }),
      ...(record.start === undefined ? {} : { start: record.start }),
      ...(record.end === undefined ? {} : { end: record.end }),
    });
  }
  return { dropped: [...out.values()].sort(), operationId, part: "prepare", runId: proposal.plan.runId, seen };
}

/**
 * The work as the board draws it while the proposal is reviewed: each kept change that can be saved at the plan's
 * resource and time, work taken off with no resource, and everything else as its record holds it (a dropped change,
 * and a change the board leaves out of a save, which the board marks where it stands). `shown` is the
 * work of the dates on screen; the work read for the run's dates stands for any work item of the plan, so what is
 * drawn is what `seen` sends.
 */
export function proposedWork(shown: readonly ReadWork[], proposal: Proposal, work: ReadonlyMap<string, ReadWork>, dropped: ReadonlySet<string>): ReadWork[] {
  const kept = new Map(proposal.changes.filter((change) => !dropped.has(change.id) && change.cant === undefined).map((change) => [change.id, change]));
  const inPlan = new Set([...proposal.plan.placements.map((one) => boardId(one.work)), ...proposal.plan.unassigned.map(boardId)]);
  const drawn: ReadWork[] = [];
  const done = new Set<string>();
  const place = (record: ReadWork): void => {
    const id = boardId(record.id);
    if (done.has(id)) {
      return;
    }
    done.add(id);
    const change = kept.get(id);
    if (!change) {
      drawn.push(record);
    } else if (change.kind === "takeOff") {
      const { resource: _taken, resourceLeftOut: _left, ...rest } = record;
      drawn.push(rest);
    } else if (change.to !== undefined && change.start !== undefined && change.end !== undefined) {
      const { resourceLeftOut: _left, ...rest } = record;
      drawn.push({ ...rest, end: change.end, resource: change.to, start: change.start });
    } else {
      drawn.push(record);
    }
  };
  for (const record of shown) {
    place(inPlan.has(boardId(record.id)) ? (work.get(boardId(record.id)) ?? record) : record);
  }
  // A work item the plan moves onto the dates shown from outside them.
  for (const id of kept.keys()) {
    const record = work.get(id);
    if (record) {
      place(record);
    }
  }
  return drawn;
}

// ---------------------------------------------------------------- the live marks of a proposed placement

/**
 * The dates the board holds the resources' facts for: the dates its resources were judged for, as the read answered
 * them (the dates the layout draws), and the scheduler's time zone. A resource's days are these dates on its own clock.
 */
export interface FactDates {
  readonly dates: ReadDates;
  /** The scheduler's time zone: the clock of a resource whose own the read did not answer. */
  readonly timeZone: string;
}

/**
 * The live rule marks of each kept placement the board draws (Chrona Data Wrangler, batch B3; Matt 2026-11-19: "any
 * action will instantly be highlghted and in sync with configured rules and solver and board follow same rules"): the
 * board's own check of a drop (boardManual.ts, checkProposed, held to the shared `placement` cases), on the work as it
 * stands once the changes kept are applied (`proposedWork` over the run's window). Only verdicts that say something
 * are kept: `warn` with its findings, `block` (a defect: a plan breaks no rule at Don't allow) with its findings or
 * what could not be read. A placement whose resource the board holds no row of is no kept placement here (it can't be
 * saved, and says so).
 *
 * Only the placements on the dates shown are checked (Matt 2026-12-07, option "A": check only the changes on the dates
 * shown). The board holds a resource's working hours, time not available and breaks for the dates its resources were
 * judged for (`held`) and for no other day, so on another day every placement would read as outside working hours. A
 * placement on a date not shown gets no verdict here: it is checked when its day is shown. So is a placement that
 * runs over the edge of the dates shown (agent call): part of it is on a day the board holds no facts for.
 */
export function proposalChecks(
  proposal: Proposal,
  work: ReadonlyMap<string, ReadWork>,
  dropped: ReadonlySet<string>,
  resources: ReadonlyMap<string, ReadResource>,
  rules: PlacementRules,
  worksInUsed: boolean,
  held: FactDates,
): Map<string, DropVerdict> {
  const after = proposedWork([...work.values()], proposal, work, dropped);
  const checked = new Map<string, DropVerdict>();
  const formats = new Map<string, Intl.DateTimeFormat>();
  /** The local date of an instant on a clock, as the read's dates are written: `YYYY-MM-DD`. */
  const dateOn = (timeZone: string, instant: number): string => {
    let format = formats.get(timeZone);
    if (!format) {
      format = new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone, year: "numeric" });
      formats.set(timeZone, format);
    }
    return format.format(instant);
  };
  for (const change of proposal.changes) {
    if (dropped.has(change.id) || change.cant !== undefined || change.kind === "takeOff" || change.to === undefined || change.start === undefined || change.end === undefined) {
      continue;
    }
    const item = work.get(change.id);
    const target = resources.get(change.to);
    if (!item || !target) {
      continue;
    }
    // The days are the resource's own, on its clock, as its facts are read; the scheduler's where the read answered none.
    const from = Date.parse(change.start);
    const to = Date.parse(change.end);
    const timeZone = target.details?.timeZone ?? held.timeZone;
    // A placement with no real time has no date: the check itself says so (noTime).
    if (to > from && (dateOn(timeZone, from) < held.dates.first || dateOn(timeZone, to - 1) >= held.dates.endBefore)) {
      continue;
    }
    const verdict = checkProposed({ end: change.end, item, others: othersOf(after, target.id, item.id), rules, start: change.start, target, worksInUsed });
    // A record that is not ready says so with its own mark: that warning adds no second one (as a saved change's).
    const findings = verdict.kind === "warn" ? verdict.findings.filter((one) => one.check !== "not_ready") : verdict.findings;
    if (verdict.kind === "block" || findings.length > 0) {
      checked.set(change.id, { ...verdict, findings });
    }
  }
  return checked;
}

// ---------------------------------------------------------------- the check

/**
 * The check passed: the save is ready. A save checks no rule (Matt 2026-11-19: "we're not checking at save time"): a
 * manual change is checked as it is dropped and the solver's plan holds the rules, so the check reads row versions and
 * the records changed since the review, and answers how many rows a save writes (`toWrite`) and how many of them are
 * the planner's changes (`changes`): the rest are other work on the same routes, written for its travel alone.
 */
export interface Prepared {
  readonly status: "prepared";
  readonly operationId: string;
  readonly preparedChangeId: string;
  readonly expiresAt: string;
  readonly counts: { readonly toWrite: number; readonly noChange: number; readonly unassignments: number; readonly changes: number };
  /** Work with no resource once the save is done: how many. */
  readonly unassigned: number;
  /** The hard rules the run's plan breaks, as the plan part answers them; absent when it breaks none. */
  readonly conflicts?: readonly PlanConflictRead[];
}

export interface PlanChanged {
  readonly status: "changed";
  readonly count: number;
  readonly first: readonly { readonly id: string; readonly reason: string }[];
}

export type PrepareAnswer = Prepared | PlanChanged;

/** The check of the changes kept. Nothing is written to a work record. */
export async function prepareSave(call: ActionCall, recordId: string, request: PrepareRequest): Promise<Asked<PrepareAnswer>> {
  const answer = await ask(call, PREPARE_ACTION, recordId, request);
  if (!answer.ok) {
    return answer;
  }
  const body = answer.value;
  const bad: Asked<PrepareAnswer> = { ok: false, refusal: unreadable("The answer is not a check of a plan.") };
  if (body.status === "prepared") {
    const counts = body.counts as { toWrite?: unknown; noChange?: unknown; unassignments?: unknown; changes?: unknown } | null | undefined;
    const unassigned = body.unassigned as { count?: unknown } | null | undefined;
    if (
      body.operationId !== request.operationId ||
      !text(body.preparedChangeId) ||
      !instant(body.expiresAt) ||
      !counts ||
      !count(counts.toWrite) ||
      !count(counts.noChange) ||
      !count(counts.unassignments) ||
      !count(counts.changes) ||
      counts.changes > counts.toWrite ||
      !unassigned ||
      !count(unassigned.count)
    ) {
      return bad;
    }
    const conflicts = body.conflicts === undefined ? undefined : conflictsOf(body.conflicts);
    if (body.conflicts !== undefined && !conflicts) {
      return bad;
    }
    return {
      ok: true,
      value: {
        ...(conflicts ? { conflicts } : {}),
        counts: { changes: counts.changes, noChange: counts.noChange, toWrite: counts.toWrite, unassignments: counts.unassignments },
        expiresAt: body.expiresAt,
        operationId: request.operationId,
        preparedChangeId: body.preparedChangeId,
        status: "prepared",
        unassigned: unassigned.count,
      },
    };
  }
  if (body.status === "changed") {
    const first = body.first as { id?: unknown; reason?: unknown }[];
    if (!count(body.count) || body.count < 1 || !Array.isArray(first) || first.length === 0 || first.some((one) => !one || !text(one.id) || !text(one.reason))) {
      return bad;
    }
    return { ok: true, value: { count: body.count, first: first.map((one) => ({ id: one.id as string, reason: one.reason as string })), status: "changed" } };
  }
  return bad;
}

// ---------------------------------------------------------------- the save

/*
 * Rows and changes. A save writes rows: the planner's changes, then other work on the same routes whose saved travel
 * changes. `count` and `remaining` are rows, for the save's progress and its continuation only. `changes` and
 * `changesRemaining` are the planner's changes among them, as the server counts them: the only numbers the board
 * shows as changes. An answer without them is not a save's result (AGENTS.md 0.1: a row count never stands in).
 */

export interface ApplySaved {
  readonly status: "saved";
  /** The rows written. */
  readonly count: number;
  /** Of them, the planner's changes. */
  readonly changes: number;
}

export interface ApplyPartly {
  readonly status: "partlySaved";
  /** The rows written, and the rows not written yet. */
  readonly count: number;
  readonly remaining: number;
  /** The planner's changes saved, and those not saved yet. */
  readonly changes: number;
  readonly changesRemaining: number;
  /** The work records not saved yet, in the order they will be written. */
  readonly notSaved: readonly string[];
  readonly continuation: string;
}

/** A read only: the change is prepared and nothing of it is written. */
export interface ApplyNotWritten {
  readonly status: "notSaved";
}

export type ApplyAnswer = ApplySaved | ApplyPartly | ApplyNotWritten;

/** A save's request: the prepared change, and for a save in parts `parts` and where the call before left it. */
export function applyRequest(prepared: { readonly operationId: string; readonly preparedChangeId: string }, parts: boolean, continuation?: string): Record<string, unknown> {
  return { operationId: prepared.operationId, preparedChangeId: prepared.preparedChangeId, ...(parts ? { parts: true } : {}), ...(continuation === undefined ? {} : { continuation }) };
}

function applyAnswerOf(body: Record<string, unknown>, operationId: string, read: boolean): Asked<ApplyAnswer> {
  const bad: Asked<ApplyAnswer> = { ok: false, refusal: unreadable("The answer is not a save's result.") };
  if (body.operationId !== operationId) {
    return bad;
  }
  if (body.status === "saved") {
    return count(body.count) && texts(body.records) && body.records.length === body.count && instant(body.committedAt) && count(body.changes) && body.changes <= body.count
      ? { ok: true, value: { changes: body.changes, count: body.count, status: "saved" } }
      : bad;
  }
  if (body.status === "partlySaved") {
    return count(body.count) &&
      count(body.remaining) &&
      body.remaining >= 1 &&
      texts(body.notSaved) &&
      body.notSaved.length === body.remaining &&
      text(body.continuation) &&
      count(body.changes) &&
      body.changes <= body.count &&
      count(body.changesRemaining) &&
      body.changesRemaining <= body.remaining
      ? {
          ok: true,
          value: { changes: body.changes, changesRemaining: body.changesRemaining, continuation: body.continuation, count: body.count, notSaved: body.notSaved, remaining: body.remaining, status: "partlySaved" },
        }
      : bad;
  }
  // "Nothing written" is the answer of a read alone: a save never answers it.
  return read && body.status === "notSaved" && instant(body.expiresAt) ? { ok: true, value: { status: "notSaved" } } : bad;
}

/** Saves the prepared change: whole, or with `parts` the next part. One call is one transaction. */
export async function applySave(call: ActionCall, recordId: string, prepared: { readonly operationId: string; readonly preparedChangeId: string }, parts: boolean, continuation?: string): Promise<Asked<ApplyAnswer>> {
  const answer = await ask(call, APPLY_ACTION, recordId, applyRequest(prepared, parts, continuation));
  return answer.ok ? applyAnswerOf(answer.value, prepared.operationId, false) : answer;
}

/** What became of a save, from its receipt. It writes nothing. */
export async function readReceipt(call: ActionCall, recordId: string, operationId: string): Promise<Asked<ApplyAnswer>> {
  const answer = await ask(call, APPLY_ACTION, recordId, { operationId, read: true });
  return answer.ok ? applyAnswerOf(answer.value, operationId, true) : answer;
}

/** Whether a refusal is no answer of the adapter at all: the call ended with no result the board can trust. */
export const noAnswer = (refusal: RunRefusal): boolean => !refusal.adapter;
