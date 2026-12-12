import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { PLAN_PRODUCT, type RunAllowance, allowanceOf } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";

/*
 * An Auto Schedule run, as the board asks for it and follows it (Chrona Data Wrangler, brief S13, part S13.5):
 * - chr_AdapterStartRun counts what a run would send (`submit: false`) and starts the run. The server reads every
 *   record and builds the request; the board sends the planner's id for the start and the days, and no source fact.
 * - chr_ChronaSolveSession (product scheduler: Chrona Scheduler's one product for Auto Schedule, brief S18, the lead's
 *   answer 1) gives the board a session of its own, with which it reads the run's status, its plan and stops it on
 *   Chrona's API (services/solver-api, Field Service Routing API v1).
 * Every answer is read strictly: one that is not its shape is a failure the dialog shows, never a count of nothing or
 * a run that looks finished (AGENTS.md 0.1). Nothing is retried here; the dialog decides what the planner can try
 * again. The types mirror AdapterStartRunRequest, AdapterStartRunResult and AdapterRunCount of
 * packages/chrona-contracts (src/adapter.ts), which the free scheduler's public source does not carry;
 * unit/boardRun.spec.ts holds them to that package's case files. No React and no PCF types: tested as it is.
 */

export const START_ACTION = "chr_AdapterStartRun";
export const SESSION_ACTION = "chr_ChronaSolveSession";
export const RUN_PRODUCT = PLAN_PRODUCT;
export const RUN_PATH = "/solve/field-service-routing/v1/route-plans";
/** One call to Chrona's API has this long to answer. */
export const API_TIMEOUT_MS = 30_000;

export type ActionCall = (request: ActionRequest) => Promise<ActionAnswer>;

/** The kinds of record a run leaves out, in the server's order. */
export const LEFT_OUT_KINDS = ["workNotReady", "workOutsideWindow", "heldWork", "resourcesNotReady", "resourcesNoAvailableTime"] as const;
export type LeftOutKind = (typeof LEFT_OUT_KINDS)[number];

export interface LeftOut {
  readonly what: LeftOutKind;
  readonly count: number;
  /** Of `count`: the records whose place is outside the regions Chrona works out travel for. Absent when there is none. */
  readonly outsideRegions?: number;
  /** Of `count`: the records with no location (a coordinate with no value where the setup plans travel). Absent when there is none. */
  readonly noLocation?: number;
}

/** The planning window's two instants: from `start`, before `end`. */
export interface RunWindow {
  readonly start: string;
  readonly end: string;
}

/** Why the server did not do what was asked: an adapter fault, or the caller's own account of an answer that is none. */
export interface RunRefusal {
  /** The adapter fault's code; for an answer that is no adapter fault the HTTP status, `network`, `no_client_url` or `bad_answer`. */
  readonly code: string;
  /** True when the server's adapter worded the refusal: `message` is then its own sentence. */
  readonly adapter: boolean;
  readonly message: string;
  readonly parameters: Readonly<Record<string, string>>;
  readonly status: number;
}

/** What a run of `days` days would send and leave out (AdapterRunCount). */
export interface RunCount {
  readonly revision: string;
  readonly window: RunWindow;
  readonly days: number;
  readonly mostDays: number;
  readonly visits: number;
  readonly resources: number;
  readonly leftOut: readonly LeftOut[];
  /** The refusal a run of these days would get for these numbers (nothing ready, too many work items, above the free resources). */
  readonly refused?: RunRefusal;
  /** Where the account stands on Auto Schedule with this run's resources, as Chrona's allowance route answered it (brief S18). */
  readonly allowance: RunAllowance;
}

/** A started run, as the action answered it (AdapterStartRunResult): the board keeps what its dialogs show. */
export interface RunStarted {
  readonly runId: string;
  readonly revision: string;
  readonly window: RunWindow;
  readonly visits: number;
  readonly resources: number;
  readonly leftOut: readonly LeftOut[];
  /** Each vehicle code of the request with its resource's record id: what places a warning about a vehicle shift on its resource's row. */
  readonly vehicles: readonly { readonly id: string; readonly resource: string }[];
  /**
   * Each fixed break of the request that stands at a work item's location, with that work item's record id
   * (`heldBreaks`): what places a warning about such a break on its work item. Empty when the request holds none.
   */
  readonly heldBreaks: readonly { readonly id: string; readonly work: string }[];
  /** What the start's read, check and send took (`stepMilliseconds`); absent when the answer carries none. */
  readonly took?: StartTimes;
  /**
   * The days whose floating break the run did not send, its window too short in the run's time (RunBreaksLeftOut): how
   * many, and the first five by day then resource. Absent when every break is sent (brief S21, "To the solver").
   */
  readonly breaksLeftOut?: { readonly count: number; readonly first: readonly { readonly resource: string; readonly date: string }[] };
}

/**
 * What each part of a start took, in whole milliseconds, as the start action measured it (AdapterStartRunResult's
 * `stepMilliseconds`; a refused start's `readMilliseconds`, `checkMilliseconds` and `sendMilliseconds`): the times of
 * the steps Reading your data, Checking and Sending. A part that did not run has none.
 */
export interface StartTimes {
  readonly read?: number;
  readonly check?: number;
  readonly send?: number;
}

export type Asked<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly refusal: RunRefusal };

export const unreadable = (why: string): RunRefusal => ({ adapter: false, code: "bad_answer", message: why, parameters: {}, status: 200 });

/** A fault as the adapter writes it (`code`, `message`, `parameters` as name and value pairs); undefined when the value is not one. */
function faultOf(value: unknown, status: number): RunRefusal | undefined {
  const fault = value as { code?: unknown; message?: unknown; parameters?: unknown } | null;
  if (!fault || typeof fault !== "object" || typeof fault.code !== "string" || typeof fault.message !== "string") {
    return undefined;
  }
  const parameters: Record<string, string> = {};
  if (Array.isArray(fault.parameters)) {
    for (const one of fault.parameters as { name?: unknown; value?: unknown }[]) {
      if (typeof one?.name === "string" && typeof one.value === "string") {
        parameters[one.name] = one.value;
      }
    }
  }
  return { adapter: true, code: fault.code, message: fault.message, parameters, status };
}

/**
 * Whether a refusal says the environment has no Chrona connection: the adapter's `prerequisite_missing` with
 * `connection: false`, as the solve session, a run and a lookup refuse it (cases/adapter/session-fault/not-connected.json).
 * Read from the code, never from the sentence.
 */
export function notConnected(refusal: RunRefusal): boolean {
  return refusal.adapter && refusal.code === "prerequisite_missing" && refusal.parameters.connection === "false";
}

export function refusalOf(answer: ActionAnswer): RunRefusal {
  const raw = answer.error?.message ?? "";
  try {
    const fault = faultOf(JSON.parse(raw), answer.status);
    if (fault) {
      return fault;
    }
  } catch {
    // Not the adapter's fault JSON: Dataverse's own message, or none.
  }
  return { adapter: false, code: answer.error?.code ?? String(answer.status), message: raw, parameters: {}, status: answer.status };
}

const count = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const instant = (value: unknown): value is string => text(value) && !Number.isNaN(Date.parse(value));

function windowOf(value: unknown): RunWindow | undefined {
  const window = value as { start?: unknown; end?: unknown } | null | undefined;
  return window && instant(window.start) && instant(window.end) && Date.parse(window.end) > Date.parse(window.start) ? { end: window.end, start: window.start } : undefined;
}

/** What was left out, by kind; undefined when the list is not its shape or names a kind the board has no words for. */
function leftOutOf(value: unknown): LeftOut[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const found: LeftOut[] = [];
  for (const one of value as { what?: unknown; count?: unknown; outsideRegions?: unknown; noLocation?: unknown }[]) {
    const what = LEFT_OUT_KINDS.find((kind) => kind === one?.what);
    if (!what || !count(one.count) || found.some((other) => other.what === what)) {
      return undefined;
    }
    // A part of the count: a number above it is no answer the board can show.
    if (one.outsideRegions !== undefined && (!count(one.outsideRegions) || one.outsideRegions < 1 || one.outsideRegions > one.count)) {
      return undefined;
    }
    if (one.noLocation !== undefined && (!count(one.noLocation) || one.noLocation < 1 || one.noLocation + (one.outsideRegions ?? 0) > one.count)) {
      return undefined;
    }
    found.push({ count: one.count, what, ...(one.outsideRegions === undefined ? {} : { outsideRegions: one.outsideRegions }), ...(one.noLocation === undefined ? {} : { noLocation: one.noLocation }) });
  }
  return found;
}

export function bodyOf(answer: ActionAnswer): Record<string, unknown> | undefined {
  const json = answer.outputs.ResultJson;
  if (typeof json !== "string") {
    return undefined;
  }
  try {
    const body = JSON.parse(json) as unknown;
    return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** The request of a count or a start: the planner's id, the days when the planner shortened the run, and for a count `submit: false`. */
export function runRequest(operationId: string, days: number | undefined, submit: boolean): Record<string, unknown> {
  return { operationId, ...(days === undefined ? {} : { days }), ...(submit ? {} : { submit: false }) };
}

async function ask(call: ActionCall, recordId: string, request: Record<string, unknown>): Promise<ActionAnswer> {
  return call({ name: START_ACTION, parameters: { CalendarId: recordId.replace(/[{}]/g, ""), RequestJson: JSON.stringify(request) } });
}

/** Counts what a run of these days would send and leave out. Nothing is started. */
export async function countRun(call: ActionCall, recordId: string, operationId: string, days: number | undefined): Promise<Asked<RunCount>> {
  const answer = await ask(call, recordId, runRequest(operationId, days, false));
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  const body = bodyOf(answer);
  const sent = body?.sent as { visits?: unknown; resources?: unknown } | null | undefined;
  const window = windowOf(body?.window);
  const leftOut = leftOutOf(body?.leftOut);
  if (!body || !text(body.revision) || !window || !leftOut || !sent || !count(sent.visits) || !count(sent.resources) || !count(body.days) || !count(body.mostDays) || body.days < 1 || body.days > body.mostDays) {
    return { ok: false, refusal: unreadable("The count's answer is not a count of a run.") };
  }
  // A count that answered reached Chrona, so it carries the plan: a count without one is no count the board can show.
  const allowance = allowanceOf(body.allowance);
  if (!allowance) {
    return { ok: false, refusal: unreadable("The count's answer holds no Auto Schedule plan of its shape.") };
  }
  let refused: RunRefusal | undefined;
  if (body.refused !== undefined) {
    refused = faultOf(body.refused, 200);
    if (!refused) {
      return { ok: false, refusal: unreadable("The count's refusal is not a fault.") };
    }
  }
  return {
    ok: true,
    value: { allowance, days: body.days, leftOut, mostDays: body.mostDays, resources: sent.resources, revision: body.revision, visits: sent.visits, window, ...(refused ? { refused } : {}) },
  };
}

/** Starts the run. The same id asked again starts no second run. */
export async function startRun(call: ActionCall, recordId: string, operationId: string, days: number | undefined): Promise<Asked<RunStarted>> {
  const answer = await ask(call, recordId, runRequest(operationId, days, true));
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  const body = bodyOf(answer);
  const sent = body?.sent as { visits?: unknown; resources?: unknown } | null | undefined;
  const window = windowOf(body?.window);
  const leftOut = leftOutOf(body?.leftOut);
  const vehicles = body?.vehicles as { id?: unknown; resource?: unknown }[] | undefined;
  if (!body || !text(body.runId) || !text(body.revision) || !window || !leftOut || !sent || !count(sent.visits) || !count(sent.resources)) {
    return { ok: false, refusal: unreadable("The start's answer names no run.") };
  }
  if (!Array.isArray(vehicles) || vehicles.some((one) => !one || !text(one.id) || !text(one.resource))) {
    return { ok: false, refusal: unreadable("The start's answer lists no vehicle of the run as its shape.") };
  }
  // The fixed breaks at a work item's location: a list of break and work ids, or absent when the request holds none.
  const heldBreaks = body.heldBreaks as { id?: unknown; work?: unknown }[] | undefined;
  if (heldBreaks !== undefined && (!Array.isArray(heldBreaks) || heldBreaks.length === 0 || heldBreaks.some((one) => !one || !text(one.id) || !text(one.work)))) {
    return { ok: false, refusal: unreadable("The start's answer lists the breaks of held work not as its shape.") };
  }
  // The time of each part, where the answer carries it: a time that is no whole number of milliseconds is no time to show.
  const times = body.stepMilliseconds as { read?: unknown; check?: unknown; send?: unknown } | null | undefined;
  if (times !== undefined && (!times || typeof times !== "object" || [times.read, times.check, times.send].some((one) => one !== undefined && !count(one)))) {
    return { ok: false, refusal: unreadable("The start's answer holds the time of its steps not as its shape.") };
  }
  const took: StartTimes | undefined = times
    ? { ...(count(times.read) ? { read: times.read } : {}), ...(count(times.check) ? { check: times.check } : {}), ...(count(times.send) ? { send: times.send } : {}) }
    : undefined;
  // The breaks left out: a count of 1 or more with its first five days, each a resource and a day; or absent.
  const breaks = body.breaksLeftOut as { count?: unknown; first?: unknown } | null | undefined;
  const firstOk = (list: unknown): list is { resource: string; date: string }[] =>
    Array.isArray(list) && list.length <= 5 && list.every((one: { resource?: unknown; date?: unknown } | null) => one && text(one.resource) && typeof one.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(one.date));
  if (breaks !== undefined && (!breaks || !count(breaks.count) || breaks.count < 1 || !firstOk(breaks.first) || breaks.first.length > breaks.count || breaks.first.length === 0)) {
    return { ok: false, refusal: unreadable("The start's answer holds the breaks left out not as its shape.") };
  }
  return {
    ok: true,
    value: {
      ...(breaks ? { breaksLeftOut: { count: breaks.count as number, first: (breaks.first as { resource: string; date: string }[]).map((one) => ({ date: one.date, resource: one.resource })) } } : {}),
      heldBreaks: (heldBreaks ?? []).map((one) => ({ id: one.id as string, work: one.work as string })),
      leftOut,
      resources: sent.resources,
      revision: body.revision,
      runId: body.runId,
      ...(took ? { took } : {}),
      vehicles: vehicles.map((one) => ({ id: one.id as string, resource: one.resource as string })),
      visits: sent.visits,
      window,
    },
  };
}

/** What the parts of a refused start took, from the refusal's own parameters: each a whole number of milliseconds, or absent. */
export function refusedTimes(refusal: RunRefusal): StartTimes {
  const of = (name: string): number | undefined => (/^\d+$/.test(refusal.parameters[name] ?? "") ? Number(refusal.parameters[name]) : undefined);
  const read = of("readMilliseconds");
  const check = of("checkMilliseconds");
  const send = of("sendMilliseconds");
  return { ...(read === undefined ? {} : { read }), ...(check === undefined ? {} : { check }), ...(send === undefined ? {} : { send }) };
}

// ---------------------------------------------------------------- the board's own session

/** What the board reads of a solve session: where Chrona's API is, the token, and the longest a run may take on the account's plan. */
export interface RunSession {
  readonly apiBaseUrl: string;
  readonly token: string;
  /** `solverSeconds.max` of the session: the plan's ceiling for one run, in seconds. */
  readonly limitSeconds: number;
  /**
   * `travelFillSeconds` of a route plan session: the longest a run works out its travel times before it solves (brief
   * S17, the lead's answer 3). The board follows a run that works them out this much longer. Absent when the session
   * answers none.
   */
  readonly fillSeconds?: number;
}

/** Opens the board's own solve session for the scheduler's routing runs. */
export async function openSession(call: ActionCall, recordId: string): Promise<Asked<RunSession>> {
  const answer = await call({ name: SESSION_ACTION, parameters: { CalendarId: recordId.replace(/[{}]/g, ""), SolutionType: RUN_PRODUCT } });
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  interface SessionRead { apiBaseUrl?: unknown; token?: unknown; solverSeconds?: { max?: unknown } | null; travelFillSeconds?: unknown }
  const read = (): SessionRead | null => {
    try {
      return typeof answer.outputs.Session === "string" ? (JSON.parse(answer.outputs.Session) as SessionRead | null) : null;
    } catch {
      return null;
    }
  };
  const session = read();
  const limit = session?.solverSeconds?.max;
  if (!session || !text(session.apiBaseUrl) || !/^https?:\/\//i.test(session.apiBaseUrl) || !text(session.token) || !count(limit) || limit < 1) {
    return { ok: false, refusal: unreadable("The solve session's answer holds no address, no token or no time limit.") };
  }
  const fill = session.travelFillSeconds;
  if (fill !== undefined && (!count(fill) || fill < 1)) {
    return { ok: false, refusal: unreadable("The solve session's travel fill budget is not a whole number of seconds.") };
  }
  return {
    ok: true,
    value: { apiBaseUrl: session.apiBaseUrl.trim().replace(/\/+$/, ""), limitSeconds: limit, token: session.token, ...(fill === undefined ? {} : { fillSeconds: fill }) },
  };
}

// ---------------------------------------------------------------- the run on Chrona's API

/**
 * The states a run's metadata answers, Timefold's `SolvingStatus` names (services/solver-api README, Field Service
 * Routing API v1). `SOLVING_STARTED`: the run works out its travel times before it solves (S16).
 */
export const RUN_STATUSES = ["SOLVING_SCHEDULED", "SOLVING_STARTED", "SOLVING_ACTIVE", "SOLVING_COMPLETED", "SOLVING_INCOMPLETE", "SOLVING_FAILED", "DATASET_INVALID"] as const;
export type SolverStatus = (typeof RUN_STATUSES)[number];

export const isWorking = (status: SolverStatus): boolean => status === "SOLVING_SCHEDULED" || status === "SOLVING_STARTED" || status === "SOLVING_ACTIVE";

/**
 * Every way a run fails for its travel times, as Chrona's API names it (`failureCode`; services/solver-api,
 * src/services/travel-provider.ts, TRAVEL_FAILURE_CODES). unit/boardRunState.spec.ts fails while one has no words.
 */
export const TRAVEL_FAILURE_CODES = [
  "travel_not_configured",
  "travel_provider_unavailable",
  "travel_allowance_used",
  "travel_outside_coverage",
  "travel_regions_mixed",
  "travel_fill_incomplete",
  "travel_answer_unreadable",
  "travel_store_unavailable",
  "travel_locations_over_limit",
  "travel_store_unreadable",
] as const;
export type TravelFailureCode = (typeof TRAVEL_FAILURE_CODES)[number];

/**
 * The numbers of a travel failure, beside its code (`failureParameters`): when to try again; how many locations against
 * the most (travel_locations_over_limit), or how many places lie in no region (travel_outside_coverage); the regions the
 * places span (travel_regions_mixed), as the API names them.
 */
export interface TravelFailureParameters {
  readonly retryAt?: string;
  readonly locations?: number;
  readonly most?: number;
  readonly regions?: readonly string[];
  /** travel_provider_unavailable: the tries ran out while Chrona's travel service was still starting. */
  readonly starting?: boolean;
}

/**
 * Timefold's codes for a location no road reaches (its API definition's validation issues), each naming its entity by
 * id in the issue's `detail`: a visit (`visitId`, the work record's id), a vehicle shift (`vehicleShiftId`, the vehicle's
 * code and the day) and a fixed break (`breakId`, held work on a vehicle shift).
 */
export const OUT_OF_MAP_CODES = {
  LOCATION_REFERENCED_BY_BREAK_OUT_OF_MAP: "breakId",
  LOCATION_REFERENCED_BY_VEHICLE_SHIFT_OUT_OF_MAP: "vehicleShiftId",
  LOCATION_REFERENCED_BY_VISIT_OUT_OF_MAP: "visitId",
} as const;

/** One entity whose location no road reaches, as the run's warnings name it. */
export interface OutOfMap {
  readonly kind: "visit" | "vehicleShift" | "break";
  readonly id: string;
}

/**
 * The run's status as its metadata reports it: the status, when it was submitted, started, was sent to the solver, was
 * taken by the solver and completed, the run's own time limit (`spentLimit`) and the solver's count of scenarios evaluated
 * (`scenariosEvaluated`), absent until the solver has counted one step (services/solver-api README, Field Service
 * Routing API v1).
 */
export interface RunStatus {
  readonly id: string;
  readonly status: SolverStatus;
  readonly submitted: string;
  /** When the worker took the run (`startDateTime`), before its travel times are worked out. */
  readonly started?: string;
  /** Timefold's `activeDateTime`, "The moment the solving phase begins": what the time bar measures from. Absent until then. */
  readonly active?: string;
  /**
   * Chrona's `solverStartedDateTime`: the instant the solver took the run. Between `active` and it the run waits on the
   * solver, which starts after idle; the time bar and the Scheduling step measure from it. Absent until then.
   */
  readonly solving?: string;
  readonly completed?: string;
  /** The run's own time limit, in seconds; absent when the metadata answers none (its ledger holds no seconds). */
  readonly limitSeconds?: number;
  /** Timefold's count of the run's move evaluations, rising while it solves and final when it is done. */
  readonly scenarios?: number;
  /** The solver's own cause of a failed run: for the log, never shown as it is. */
  readonly failureMessage?: string;
  /** Why a failed run failed for its travel times, as Chrona names it; any text, so a code the control has no words for is logged as it came. */
  readonly failureCode?: string;
  readonly failureParameters?: TravelFailureParameters;
  /** The entities whose location no road reaches, from the run's validation warnings; absent when it names none. */
  readonly outOfMap?: readonly OutOfMap[];
}

/** The plan's travel, from Timefold's `kpis`: its total travel time and, when the travel table holds distances, its total distance. */
export interface PlanTravel {
  readonly seconds: number;
  readonly meters?: number;
  /**
   * Its three parts as Timefold splits them (`travelTimeFromStartLocationToFirstVisit`, `travelTimeBetweenVisits`,
   * `travelTimeFromLastVisitToEndLocation`, and their distances): from the start to the first stop, between stops, and
   * home. They add up to the total.
   */
  readonly parts: { readonly first: TravelPart; readonly between: TravelPart; readonly home: TravelPart };
}

/** One part of a plan's travel: its time and, when the travel table holds distances, its distance. */
export interface TravelPart {
  readonly seconds: number;
  readonly meters?: number;
}

/** A plan's counts: the work items in an itinerary, the ones left unassigned, and the plan's travel once its answer carries `kpis`. */
export interface PlanCounts {
  readonly placed: number;
  readonly unassigned: number;
  /** The floating breaks the plan takes, with their times; absent when it takes none. */
  readonly breaks?: number;
  readonly travel?: PlanTravel;
  /** The plan's score is below 0hard (Timefold's `score`): it breaks a hard rule, which its score analysis counts. */
  readonly breaksRules?: true;
  /**
   * With `breaksRules`: how many times the plan breaks a hard rule (each match of a hard rule in the run's score
   * analysis, as the plan part answers its conflicts), or `unread` when the analysis could not be read: never 0.
   */
  readonly conflicts?: number | "unread";
}

/** A run with its plan's counts, once it has a plan. */
export interface RunPlan {
  readonly status: RunStatus;
  readonly plan?: PlanCounts;
}

/** A call to Chrona's API that gave no answer the board can use. */
export interface ApiFailure {
  /** `network`: nothing answered in time. `http`: Chrona refused. `unreadable`: an answer that is not its shape. */
  readonly kind: "network" | "http" | "unreadable";
  readonly status: number;
  /** Chrona's own code and sentence, when its refusal carried them. */
  readonly code?: string;
  readonly message: string;
  /** Chrona's own parameters beside its code, as its refusal carried them (a coverage refusal's `places` and `regions`). */
  readonly parameters?: Readonly<Record<string, unknown>>;
}

export type Answered<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly failure: ApiFailure };

/** The fetch the board calls Chrona's API with; a test feeds saved exchanges through it. */
export type ApiFetch = (
  url: string,
  init: { readonly method: string; readonly headers: Record<string, string>; readonly body?: string; readonly signal?: AbortSignal },
) => Promise<{ readonly status: number; text(): Promise<string> }>;

/** An ISO 8601 duration of hours, minutes and seconds ("PT30S", "PT1M30S", "PT10M") in whole seconds; undefined for anything else. */
export function durationSeconds(value: unknown): number | undefined {
  const found = typeof value === "string" ? /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value) : null;
  if (!found || (found[1] === undefined && found[2] === undefined && found[3] === undefined)) {
    return undefined;
  }
  const seconds = (Number(found[1] ?? 0) * 60 + Number(found[2] ?? 0)) * 60 + Number(found[3] ?? 0);
  return seconds > 0 ? seconds : undefined;
}

/** A length of time Timefold answers (a travel total, "PT14H20M", "PT0S") in whole seconds, zero included; undefined for anything else. */
export function spanSeconds(value: unknown): number | undefined {
  if (value === "PT0S") {
    return 0;
  }
  return durationSeconds(value);
}

/** A travel failure's numbers as the metadata answers them; undefined when they are not their shape. */
function failureParametersOf(value: unknown): TravelFailureParameters | undefined {
  const read = value as Record<string, unknown> | null | undefined;
  if (!read || typeof read !== "object" || Array.isArray(read)) {
    return undefined;
  }
  // travel_outside_coverage may list what is at the places (`outside`, the request's own ids) or their positions
  // (`places`): lists the board reads the shape of and does not use here, since the run's start names the records.
  const known = Object.entries(read).every(([name, one]) =>
    name === "retryAt"
      ? instant(one)
      : name === "locations" || name === "most"
        ? count(one)
        : name === "starting"
          ? typeof one === "boolean"
          : name === "regions"
          ? Array.isArray(one) && one.every(text)
          : name === "outside"
            ? Array.isArray(one) && one.every((entry) => entry !== null && typeof entry === "object" && !Array.isArray(entry))
            : name === "places" && Array.isArray(one) && one.every(count),
  );
  if (!known) {
    return undefined;
  }
  return {
    ...(read.retryAt === undefined ? {} : { retryAt: read.retryAt as string }),
    ...(read.locations === undefined ? {} : { locations: read.locations as number }),
    ...(read.most === undefined ? {} : { most: read.most as number }),
    ...(read.regions === undefined ? {} : { regions: read.regions as string[] }),
    ...(read.starting === undefined ? {} : { starting: read.starting as boolean }),
  };
}

/**
 * The entities the run's validation warnings name for a location no road reaches; an empty list when it names none.
 * Undefined when the validation result, or such a warning, is not its shape: the board never reads a warning it can't
 * place as no warning (AGENTS.md 0.1). Every other issue is the solver's own, and is not read here.
 */
function outOfMapOf(value: unknown): OutOfMap[] | undefined {
  if (value === undefined) {
    return [];
  }
  const result = value as { issues?: unknown } | null;
  if (!result || typeof result !== "object" || !Array.isArray(result.issues)) {
    return undefined;
  }
  const found: OutOfMap[] = [];
  for (const issue of result.issues as { code?: unknown; detail?: unknown }[]) {
    const field = typeof issue?.code === "string" ? (OUT_OF_MAP_CODES as Record<string, string>)[issue.code] : undefined;
    if (field === undefined) {
      continue;
    }
    const id = (issue.detail as Record<string, unknown> | null | undefined)?.[field];
    if (!text(id)) {
      return undefined;
    }
    found.push({ id, kind: field === "visitId" ? "visit" : field === "vehicleShiftId" ? "vehicleShift" : "break" });
  }
  return found;
}

function statusOf(value: unknown): RunStatus | undefined {
  const metadata = value as Record<string, unknown> | null | undefined;
  const status = RUN_STATUSES.find((one) => one === metadata?.solverStatus);
  // The run's own limit is what its bar measures, and the count is what its counter shows: an answer that holds either
  // not as its shape is no status the board can show (AGENTS.md 0.1). Neither is estimated: absent stays absent.
  const limitSeconds = durationSeconds(metadata?.spentLimit);
  const failureParameters = metadata?.failureParameters === undefined ? undefined : failureParametersOf(metadata.failureParameters);
  const outOfMap = metadata ? outOfMapOf(metadata.validationResult) : undefined;
  if (
    !metadata ||
    !status ||
    (metadata.spentLimit !== undefined && limitSeconds === undefined) ||
    (metadata.scenariosEvaluated !== undefined && !count(metadata.scenariosEvaluated)) ||
    !text(metadata.id) ||
    !instant(metadata.submitDateTime) ||
    (metadata.startDateTime !== undefined && !instant(metadata.startDateTime)) ||
    (metadata.activeDateTime !== undefined && !instant(metadata.activeDateTime)) ||
    (metadata.solverStartedDateTime !== undefined && !instant(metadata.solverStartedDateTime)) ||
    (metadata.completeDateTime !== undefined && !instant(metadata.completeDateTime)) ||
    (metadata.failureMessage !== undefined && typeof metadata.failureMessage !== "string") ||
    (metadata.failureCode !== undefined && !text(metadata.failureCode)) ||
    (metadata.failureParameters !== undefined && failureParameters === undefined) ||
    !outOfMap
  ) {
    return undefined;
  }
  return {
    id: metadata.id,
    status,
    ...(limitSeconds === undefined ? {} : { limitSeconds }),
    submitted: metadata.submitDateTime,
    ...(metadata.scenariosEvaluated === undefined ? {} : { scenarios: metadata.scenariosEvaluated }),
    ...(metadata.startDateTime === undefined ? {} : { started: metadata.startDateTime }),
    ...(metadata.activeDateTime === undefined ? {} : { active: metadata.activeDateTime }),
    ...(metadata.solverStartedDateTime === undefined ? {} : { solving: metadata.solverStartedDateTime }),
    ...(metadata.completeDateTime === undefined ? {} : { completed: metadata.completeDateTime }),
    ...(metadata.failureMessage === undefined ? {} : { failureMessage: metadata.failureMessage }),
    ...(metadata.failureCode === undefined ? {} : { failureCode: metadata.failureCode }),
    ...(failureParameters === undefined ? {} : { failureParameters }),
    ...(outOfMap.length === 0 ? {} : { outOfMap }),
  };
}

/** The plan's travel from Timefold's `kpis`; undefined when they are not their shape. Absent `kpis` is no travel read. */
function travelOf(value: unknown): { readonly ok: true; readonly travel?: PlanTravel } | { readonly ok: false } {
  if (value === undefined) {
    return { ok: true };
  }
  const kpis = value as Record<string, unknown> | null;
  const part = (time: string, distance: string): TravelPart | undefined => {
    const seconds = spanSeconds(kpis?.[time]);
    const meters = kpis?.[distance];
    return seconds === undefined || (meters !== undefined && !count(meters)) ? undefined : { seconds, ...(meters === undefined ? {} : { meters }) };
  };
  const total = part("totalTravelTime", "totalTravelDistanceMeters");
  // The three parts are Timefold's own split of the total: a plan whose kpis lack one, or whose parts do not add up to
  // the total, is not read (no part is taken as zero).
  const first = part("travelTimeFromStartLocationToFirstVisit", "travelDistanceFromStartLocationToFirstVisitMeters");
  const between = part("travelTimeBetweenVisits", "travelDistanceBetweenVisitsMeters");
  const home = part("travelTimeFromLastVisitToEndLocation", "travelDistanceFromLastVisitToEndLocationMeters");
  if (!kpis || typeof kpis !== "object" || !total || !first || !between || !home || first.seconds + between.seconds + home.seconds !== total.seconds) {
    return { ok: false };
  }
  return { ok: true, travel: { ...total, parts: { between, first, home } } };
}

/**
 * A floating break's itinerary item in the solver's answer: its id is its vehicle shift's, `-f` and a number (brief
 * S21, "To the solver", The id); a break after a stop no road leads to has no times and is not counted.
 */
const FLOATING_BREAK_ID = /-f\d+$/;

/** The plan's counts; undefined when the plan is not its shape. `breaks`: the floating breaks it takes. */
function planOf(value: unknown): { placed: number; unassigned: number; breaks?: number } | undefined {
  const output = value as { vehicles?: unknown; unassignedVisits?: unknown } | null;
  if (!output || !Array.isArray(output.vehicles) || (output.unassignedVisits !== undefined && !Array.isArray(output.unassignedVisits))) {
    return undefined;
  }
  let placed = 0;
  let breaks = 0;
  let unreachable = 0;
  for (const vehicle of output.vehicles as { shifts?: unknown }[]) {
    if (!Array.isArray(vehicle?.shifts)) {
      return undefined;
    }
    for (const shift of vehicle.shifts as { itinerary?: unknown }[]) {
      if (shift?.itinerary === undefined) {
        continue;
      }
      if (!Array.isArray(shift.itinerary)) {
        return undefined;
      }
      for (const item of shift.itinerary as { kind?: unknown; id?: unknown; startTime?: unknown; startServiceTime?: unknown; unreachable?: unknown; pinned?: unknown }[]) {
        if (typeof item?.kind !== "string") {
          return undefined;
        }
        if (item.kind === "VISIT" && item.unreachable === true && item.pinned !== true && typeof item.startServiceTime !== "string") {
          // In an itinerary with no times, because no road leads to it or to a stop before it: nothing places it, so
          // it counts as left unassigned, as the plan's read takes it (AdapterPlan.Read).
          unreachable += 1;
        } else if (item.kind === "VISIT") {
          placed += 1;
        }
        if (item.kind === "BREAK" && typeof item.id === "string" && FLOATING_BREAK_ID.test(item.id) && typeof item.startTime === "string") {
          breaks += 1;
        }
      }
    }
  }
  return { placed, unassigned: ((output.unassignedVisits as unknown[] | undefined) ?? []).length + unreachable, ...(breaks > 0 ? { breaks } : {}) };
}

async function callApi(api: ApiFetch, session: RunSession, method: "GET" | "DELETE", path: string): Promise<Answered<{ status: number; body: unknown }>> {
  const stop = typeof AbortController === "undefined" ? undefined : new AbortController();
  const timer = stop ? setTimeout(() => stop.abort(), API_TIMEOUT_MS) : undefined;
  try {
    const response = await api(`${session.apiBaseUrl}${path}`, {
      headers: { Accept: "application/json", Authorization: `Bearer ${session.token}` },
      method,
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
      const refused = body as { code?: unknown; message?: unknown } | undefined;
      return {
        failure: {
          kind: "http",
          message: typeof refused?.message === "string" ? refused.message : raw.slice(0, 300),
          status: response.status,
          ...(typeof refused?.code === "string" ? { code: refused.code } : {}),
        },
        ok: false,
      };
    }
    return { ok: true, value: { body, status: response.status } };
  } catch (problem) {
    return { failure: { kind: "network", message: problem instanceof Error ? problem.message : String(problem), status: 0 }, ok: false };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

const path = (runId: string, rest = ""): string => `${RUN_PATH}/${encodeURIComponent(runId)}${rest}`;
const notStatus: ApiFailure = { kind: "unreadable", message: "The answer is not a run's status.", status: 200 };

/** The run's status, without its plan (GET /route-plans/{id}/metadata). */
export async function readStatus(api: ApiFetch, session: RunSession, runId: string): Promise<Answered<RunStatus>> {
  const answer = await callApi(api, session, "GET", path(runId, "/metadata"));
  if (!answer.ok) {
    return answer;
  }
  const status = statusOf(answer.value.body);
  return status && status.id === runId ? { ok: true, value: status } : { failure: notStatus, ok: false };
}

function runPlanOf(body: unknown, runId: string): Answered<RunPlan> {
  const read = body as { metadata?: unknown; modelOutput?: unknown; kpis?: unknown } | null | undefined;
  const status = statusOf(read?.metadata);
  if (!read || !status || status.id !== runId || read.modelOutput === undefined) {
    return { failure: notStatus, ok: false };
  }
  if (read.modelOutput === null) {
    return { ok: true, value: { status } };
  }
  const plan = planOf(read.modelOutput);
  const travel = travelOf(read.kpis);
  const hard = hardOf((read.metadata as { score?: unknown }).score);
  return plan && travel.ok && hard.ok
    ? { ok: true, value: { plan: { ...plan, ...(travel.travel ? { travel: travel.travel } : {}), ...(hard.below ? { breaksRules: true as const } : {}) }, status } }
    : { failure: { kind: "unreadable", message: "The run's plan can't be read.", status: 200 }, ok: false };
}

/**
 * Whether a plan's score is below 0hard; absent is not read as either. The score names five parts, ranked in this
 * order: hard, medium, skill, overtime and soft ("-1hard/-20medium/0skill/0overtime/-300soft").
 */
export function hardOf(score: unknown): { ok: true; below: boolean } | { ok: false } {
  if (score === undefined) {
    return { below: false, ok: true };
  }
  const found = typeof score === "string" ? /^(-?\d+)hard\/-?\d+medium\/-?\d+skill\/-?\d+overtime\/-?\d+soft$/.exec(score) : null;
  return found ? { below: Number(found[1]) < 0, ok: true } : { ok: false };
}

/**
 * How many times a run's plan breaks a hard rule (GET /route-plans/{id}/score-analysis): each match of each hard rule,
 * as the plan part counts its conflicts. An analysis that is not its shape, or whose rules count matches as no whole
 * number, is a failure the board shows: never 0.
 */
export async function readConflictCount(api: ApiFetch, session: RunSession, runId: string): Promise<Answered<number>> {
  const answer = await callApi(api, session, "GET", path(runId, "/score-analysis"));
  if (!answer.ok) {
    return answer;
  }
  const body = answer.value.body as { constraints?: unknown } | null | undefined;
  const rules = body && typeof body === "object" && Array.isArray(body.constraints) ? (body.constraints as { type?: unknown; matchCount?: unknown }[]) : undefined;
  if (!rules || rules.some((rule) => !rule || typeof rule.type !== "string" || !count(rule.matchCount))) {
    return { failure: { kind: "unreadable", message: "The run's score analysis can't be read.", status: answer.value.status }, ok: false };
  }
  return { ok: true, value: rules.reduce((sum, rule) => sum + (rule.type === "hard" ? (rule.matchCount as number) : 0), 0) };
}

/** The run with its plan's counts (GET /route-plans/{id}); a run with no plan answers none. */
export async function readPlan(api: ApiFetch, session: RunSession, runId: string): Promise<Answered<RunPlan>> {
  const answer = await callApi(api, session, "GET", path(runId));
  return answer.ok ? runPlanOf(answer.value.body, runId) : answer;
}

/**
 * Asks Chrona to stop the run (DELETE /route-plans/{id}). The answer is the run as a read answers it: stopped with
 * its best plan, or still working when it had not stopped in time (202), which the board keeps following.
 */
export async function stopRun(api: ApiFetch, session: RunSession, runId: string): Promise<Answered<RunPlan>> {
  const answer = await callApi(api, session, "DELETE", path(runId));
  if (!answer.ok) {
    return answer;
  }
  // A 202 carries the run's metadata alone, as a start does; a stopped run the read's shape.
  const body = answer.value.body as { metadata?: unknown } | null | undefined;
  if (body && typeof body === "object" && body.metadata === undefined) {
    const status = statusOf(body);
    return status && status.id === runId ? { ok: true, value: { status } } : { failure: notStatus, ok: false };
  }
  return runPlanOf(answer.value.body, runId);
}

/** An id for one start, as the action takes it: the browser's own random id. */
export function newOperationId(random: () => string = () => (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID?.() ?? ""): string {
  const id = random();
  if (!/^[A-Za-z0-9.:_-]{8,128}$/.test(id)) {
    throw new Error("This browser gives no random id for a run's start.");
  }
  return id;
}
