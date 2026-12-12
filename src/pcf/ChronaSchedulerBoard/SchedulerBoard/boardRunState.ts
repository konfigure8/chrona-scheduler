import {
  type LeftOut,
  type LeftOutKind,
  type OutOfMap,
  type PlanCounts,
  type RunRefusal,
  type RunStarted,
  type RunStatus,
  type StartTimes,
  TRAVEL_FAILURE_CODES,
  type TravelFailureCode,
  type TravelFailureParameters,
  isWorking,
  refusedTimes,
} from "./boardRun";
import type { RunAllowance } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import { type PlanOffer, overFreeOf, paymentRefused, sayOverFree, trialEnded } from "./boardAllowance";
import { type LengthWords, sayLength } from "./boardManual";
import { type BoardWords, fill } from "./boardStrings";
import { coverageOfRefusal, type OutsidePlace, regionsOf, sayOutsideNames, sayOutsideRun, sayRegions } from "./boardTravelCoverage";

/*
 * What the run's two dialogs show, worked out from what the server answered (Chrona Data Wrangler, brief S13, part
 * S13.5): the words of each refusal with what to do, what is left out and why, the four steps and their states, the
 * scenarios the solver has evaluated and the time the run has used of its own limit (Matt 2026-11-19: "the scenarios as
 * a counter, time as a progress bar"), and when the board stops following a run. No rule of the server is
 * copied: a refusal is worded by its code and values (`apiCode` first, where Chrona's API refused), and a refusal the
 * control has no words for keeps the server's own sentence under the control's (AGENTS.md 0.1). No React: tested as it is.
 */

/** A table's own names for a sentence: `Table` as the customer wrote it, `table` as it reads inside a sentence. */
export interface NameWords {
  readonly Table: string;
  readonly table: string;
}

/** The names the dialogs say the two tables with: the customer's own where the read answered them, else the control's words (runNames). */
export interface RunNames {
  /** The work table's plural name ("Work orders"). */
  readonly work: NameWords;
  /** The work table's name for one record ("Work order"). */
  readonly workItem: NameWords;
  /** The resource table's plural name ("Technicians"). */
  readonly resources: NameWords;
}

/** The names for the dialogs: each table's own name as the read answered it, else the control's word for it; `inText` writes a name inside a sentence. */
export function runNames(known: { readonly work?: string; readonly workItem?: string; readonly resources?: string }, words: BoardWords, inText: (name: string) => string): RunNames {
  const of = (name: string): NameWords => ({ Table: name, table: inText(name) });
  return { resources: of(known.resources ?? words.sbRunResources), work: of(known.work ?? words.sbRunWorkItems), workItem: of(known.workItem ?? words.sbRunWorkItem) };
}

/** What the planner can do about a refusal, as a button beside it. */
export type RefusalAction = "retry" | "settings" | "follow";

export type RefusalKind =
  | "noConnection"
  | "inFlight"
  | "overFree"
  | "payment"
  | "dayUsed"
  | "planCheck"
  | "freePlaces"
  | "tooOften"
  | "noAccount"
  | "chrona"
  | "draft"
  | "noSetup"
  | "windowNotSet"
  | "noWork"
  | "noResources"
  | "byHand"
  | "repair"
  | "noAccess"
  | "tooMany"
  | "tooManyLocations"
  | "outsideCoverage"
  | "regionsMixed"
  | "tooSlow"
  | "unreachable"
  | "startUnknown"
  | "other";

export interface RefusalSaid {
  readonly kind: RefusalKind;
  /** One sentence, or two short ones: what stopped the run and what to do. */
  readonly sentence: string;
  /** The server's own sentence, for a refusal the control has no words for. */
  readonly detail?: string;
  readonly action?: RefusalAction;
  /** The run that is already going, for `follow`. */
  readonly runId?: string;
  /** A refusal that waits on the planner's own setup or records is calm; one that failed is an error. */
  readonly tone: "error" | "warning";
  /** What the plan's words offer beside it: Start free trial, Subscribe, Plan and billing (brief S18). */
  readonly offer?: PlanOffer;
}

/** What the board knows of the plan beside a refusal: the count's allowance, and whether the user may connect Chrona. */
export interface RefusalPlan {
  readonly allowance?: RunAllowance;
  /** From chr_ChronaAutoSchedulePlan, asked when a count is refused for no connection; undefined when it could not be read. */
  readonly canConnect?: boolean;
  readonly nowMs: number;
  /**
   * An instant on the scheduler’s clock, as a time, with its day when that is not today ("10:00", "10:00, Fri 27 Nov");
   * undefined when it can’t be written (no time zone or hour format read, or no instant).
   */
  readonly sayInstant?: (instant: string) => string | undefined;
  /** The name the board holds of a work item or a resource a coverage refusal names; undefined for a record it holds no name for. */
  readonly placeName?: (place: OutsidePlace) => string | undefined;
}

/**
 * A refusal of a count or a start in the planner's words. `what` says which was asked, for the refusals the control
 * has no words of its own for: the sentence then says that the count or the run did not happen, and the server's
 * sentence follows as the detail.
 */
export function sayRefusal(
  refusal: RunRefusal,
  what: "count" | "start",
  words: BoardWords,
  names: RunNames,
  format: (value: number) => string = String,
  inText: (name: string) => string = (name) => name,
  plan: RefusalPlan = { nowMs: Date.now() },
): RefusalSaid {
  const { parameters } = refusal;
  const said = (kind: RefusalKind, sentence: string, tone: RefusalSaid["tone"], action?: RefusalAction): RefusalSaid => ({ kind, sentence, tone, ...(action ? { action } : {}) });
  const other = (): RefusalSaid => ({
    action: "retry",
    kind: "other",
    sentence: what === "count" ? words.sbRunCountFailed : words.sbRunStartFailed,
    tone: "error",
    ...(refusal.adapter && refusal.message.trim() ? { detail: refusal.message.trim() } : {}),
  });
  if (!refusal.adapter) {
    // Nothing answered (the network, no address): the connection. Anything else is a failure with no words of the server's to show.
    return refusal.status === 0 ? said("noConnection", words.sbStateFailedConnection, "error", "retry") : other();
  }
  // Chrona's own refusal, by Chrona's code: the planner reads "above the free resources", not the HTTP status's meaning.
  if (parameters.apiCode !== undefined) {
    if (parameters.apiCode === "run_in_flight" && parameters.runId) {
      return { ...said("inFlight", words.sbRunInFlight, "warning", "follow"), runId: parameters.runId };
    }
    // Above the free resources: Chrona's own numbers, with the trial (until it was used) and Subscribe.
    const over = overFreeOf(refusal);
    if (over) {
      const ended = plan.allowance !== undefined && trialEnded(plan.allowance, plan.nowMs);
      const overSaid = sayOverFree(over.resources, over.free, over.trialUsed, ended, words, names.resources, format);
      return { kind: "overFree", offer: overSaid.offer, sentence: overSaid.sentence, tone: "warning" };
    }
    if (paymentRefused(refusal)) {
      return { kind: "payment", offer: { billing: true }, sentence: words.sbPlanPayment, tone: "warning" };
    }
    // The account's solver time for this UTC day is used (402 quota_exceeded, reason daily_solver_time): trying again
    // does not help before the day starts again, so no action is offered. The sentence says when that is on the
    // scheduler's clock, from Chrona's resetsAt. Without its minutes as a number, or without that time, the board makes
    // none up: Chrona's own sentence under the control's (it says midnight UTC), still with no Try again.
    if (parameters.apiCode === "quota_exceeded" && parameters.reason === "daily_solver_time") {
      const minutes = /^\d+$/.test(parameters.limitMinutes ?? "") ? format(Number(parameters.limitMinutes)) : undefined;
      if (minutes !== undefined && parameters.account === "unclaimed") {
        return said("dayUsed", fill(words.sbRunDayUsedUnclaimed, { minutes }), "warning");
      }
      const time = parameters.resetsAt ? plan.sayInstant?.(parameters.resetsAt) : undefined;
      if (minutes !== undefined && time !== undefined) {
        return said("dayUsed", fill(words.sbRunDayUsed, { minutes, time }), "warning");
      }
      return { kind: "chrona", sentence: words.sbRunChronaRefused, tone: "error", ...(refusal.message.trim() ? { detail: refusal.message.trim() } : {}) };
    }
    if (parameters.apiCode === "plans_unreadable") {
      return { ...said("planCheck", words.sbPlanCheckFailed, "error", "retry"), offer: { billing: true } };
    }
    // Every place kept for free runs is in use (429 rate_limited, reason free_places): a place frees when a run ends.
    if (parameters.apiCode === "rate_limited" && parameters.reason === "free_places") {
      return said("freePlaces", words.sbRunFreePlaces, "warning", "retry");
    }
    // The account started more runs in a minute than Chrona takes (429 rate_limited, reason solve_rate).
    if (parameters.apiCode === "rate_limited" && parameters.reason === "solve_rate") {
      return said("tooOften", words.sbRunTooOften, "warning", "retry");
    }
    // Places Chrona has no travel for: how many lie in no region, with the work items and resources there by name, or
    // the regions the places span. Nothing was asked of a source and nothing was scheduled.
    const coverage = coverageOfRefusal(refusal);
    if (coverage?.kind === "outside") {
      const detail = plan.placeName ? sayOutsideNames(coverage.places, plan.placeName, words, format) : undefined;
      return { ...said("outsideCoverage", sayOutsideRun(coverage.count, words, format), "warning", "settings"), ...(detail ? { detail } : {}) };
    }
    if (coverage?.kind === "regions") {
      return said("regionsMixed", fill(words.sbRunTravelRegions, { regions: sayRegions(coverage.regions, words) }), "warning");
    }
    // Any other code of Chrona's, or free_people_exceeded without its numbers: Chrona's own sentence under the control's.
    return { ...other(), kind: "chrona", sentence: words.sbRunChronaRefused };
  }
  // A count's calls to Chrona, its session and its allowance, that gave no answer: the plan could not be checked.
  if (what === "count" && refusal.code === "service_unavailable" && (parameters.step === "session" || parameters.step === "allowance")) {
    const seconds = Number(parameters.seconds);
    const sentence = /^\d+$/.test(parameters.seconds ?? "") ? fill(words.sbPlanTimedOut, { seconds: format(seconds) }) : words.sbPlanCheckFailed;
    return { ...said("planCheck", sentence, "error", "retry"), offer: { billing: true } };
  }
  switch (refusal.code) {
    case "prerequisite_missing":
      if (parameters.draft === "true") {
        return said("draft", words.sbStateDraft, "warning", "settings");
      }
      if (parameters.draft === "false") {
        return said("noSetup", words.sbStateNoSetup, "warning", "settings");
      }
      if (parameters.settings !== undefined) {
        return said("windowNotSet", words.sbRunWindowNotSet, "warning", "settings");
      }
      if (parameters.connection === "false") {
        // No account: who can connect is asked of the plan's read; when it could not be read, the count is asked again.
        return plan.canConnect === true
          ? said("noAccount", `${words.sbPlanNoAccount} ${words.sbPlanConnectHere}`, "warning", "settings")
          : plan.canConnect === false
            ? said("noAccount", `${words.sbPlanNoAccount} ${words.sbPlanAskAdmin}`, "warning")
            : said("noAccount", words.sbPlanNoAccount, "warning", "retry");
      }
      if (parameters.visits === "0") {
        return said("noWork", fill(words.sbRunNoWork, { ...names.work }), "warning");
      }
      if (parameters.resources === "0") {
        return said("noResources", fill(words.sbRunNoResources, { ...names.resources }), "warning");
      }
      return other();
    case "unsupported_capability":
      if (parameters.mode !== undefined) {
        return said("byHand", words.sbRunByHand, "warning", "settings");
      }
      return other();
    case "invalid_config":
      return said("repair", words.sbStateRepair, "warning", "settings");
    case "forbidden":
      return parameters.tableName ? said("noAccess", fill(words.sbStateNoAccessTable, { Table: parameters.tableName, table: inText(parameters.tableName) }), "error", "retry") : other();
    case "capacity_exceeded": {
      const visits = Number(parameters.visits);
      const most = Number(parameters.most);
      if (Number.isInteger(visits) && Number.isInteger(most)) {
        return said("tooMany", fill(words.sbRunTooMany, { ...names.work, count: format(visits), most: format(most) }), "warning");
      }
      // More distinct locations than a run plans travel for (brief S17, the lead's answer 5): refused at the count, before any outside call.
      const locations = Number(parameters.locations);
      if (parameters.locations !== undefined && Number.isInteger(locations) && Number.isInteger(most)) {
        return said("tooManyLocations", fill(words.sbRunTravelTooMany, { count: format(locations), most: format(most) }), "warning");
      }
      return parameters.resourcesRead !== undefined ? said("tooSlow", words.sbRunTooSlow, "warning") : other();
    }
    case "service_unavailable":
      if (parameters.step === "submit" && parameters.seconds !== undefined) {
        // Chrona took the request and did not answer: the same id asked again starts no second run.
        return said("startUnknown", words.sbRunStartUnknown, "error", "retry");
      }
      return parameters.step !== undefined ? said("unreachable", words.sbRunUnreachable, "error", "retry") : other();
    default:
      return other();
  }
}

// ---------------------------------------------------------------- what is left out

const WORK_KINDS: readonly LeftOutKind[] = ["workNotReady", "heldWork", "workOutsideWindow"];

/** How many work items a run leaves out: not ready, held in place, outside the dates. */
export function workLeftOut(leftOut: readonly LeftOut[]): number {
  return leftOut.filter((one) => WORK_KINDS.includes(one.what)).reduce((sum, one) => sum + one.count, 0);
}

export interface LeftOutSaid {
  readonly total: number;
  /** "3 work orders will be left out". */
  readonly title: string;
  /** Why, the largest reason first: "2 not ready, 1 held in place". */
  readonly reasons: string;
}

/** The warning under the summary: how many work items are left out and why, the largest reason first. Undefined when none is. */
export function sayLeftOut(leftOut: readonly LeftOut[], words: BoardWords, names: RunNames, format: (value: number) => string = String): LeftOutSaid | undefined {
  type Why = LeftOutKind | "outsideRegions" | "noLocation";
  const reasonOf = (kind: Why): string =>
    kind === "heldWork" ? words.sbRunWhyHeld : kind === "workNotReady" ? words.sbRunWhyNotReady : kind === "outsideRegions" ? words.sbRunWhyOutsideRegions : kind === "noLocation" ? words.sbMapFootNoLocation : words.sbRunWhyOutside;
  // Work that is not ready because its place is outside the travel regions is said with that reason, apart from the
  // rest of the not ready work (Matt 2026-11-25: "yes leave it out and list as not ready").
  // So is work with no location: each group of the work not ready says its own reason, and "not ready" is the rest.
  const outsideRegions = leftOut.find((one) => one.what === "workNotReady")?.outsideRegions ?? 0;
  const noLocation = leftOut.find((one) => one.what === "workNotReady")?.noLocation ?? 0;
  const kinds: { count: number; kind: Why; order: number }[] = [
    ...WORK_KINDS.map((kind, order) => ({ count: (leftOut.find((one) => one.what === kind)?.count ?? 0) - (kind === "workNotReady" ? outsideRegions + noLocation : 0), kind: kind as Why, order })),
    { count: noLocation, kind: "noLocation" as const, order: WORK_KINDS.length },
    { count: outsideRegions, kind: "outsideRegions" as const, order: WORK_KINDS.length + 1 },
  ]
    .filter((one) => one.count > 0)
    .sort((one, other) => other.count - one.count || one.order - other.order);
  const total = kinds.reduce((sum, one) => sum + one.count, 0);
  if (total === 0) {
    return undefined;
  }
  const title =
    total === 1
      ? fill(words.sbRunLeftOutOne, { Record: names.workItem.Table, record: names.workItem.table })
      : fill(words.sbRunLeftOutMany, { ...names.work, count: format(total) });
  return { reasons: kinds.map((one) => fill(reasonOf(one.kind), { count: format(one.count) })).join(", "), title, total };
}

// ---------------------------------------------------------------- the days of one run

/**
 * The days typed in the start dialog: a whole number from 1 to the most the planning window holds; undefined for
 * anything else. Where the server has not said the most (a count refused with no days), any whole number from 1 is
 * taken, and the server's own check of the days answers the rest.
 */
export function daysTyped(value: string, most: number | undefined): number | undefined {
  if (!/^\d{1,3}$/.test(value.trim())) {
    return undefined;
  }
  const days = Number(value.trim());
  return days >= 1 && (most === undefined || days <= most) ? days : undefined;
}

/** Whether a refusal is one that fewer days answer: too many work items for one run, or a read that ran out of time. */
export const fewerDaysHelp = (kind: RefusalKind | undefined): boolean => kind === "tooMany" || kind === "tooManyLocations" || kind === "tooSlow";

/** The days field as it is typed: digits only, two at most. Anything else typed leaves the field as it was. */
export function digitsTyped(previous: string, next: string): string {
  return /^\d{0,2}$/.test(next) ? next : previous;
}

// ---------------------------------------------------------------- the run as the progress dialog shows it

export type RunFailure =
  /** The start was refused: its refusal says what and what to do. */
  | { readonly at: "start"; readonly refusal: RunRefusal }
  /** The run ended failed, its data was refused, it did not end in its time, the board lost it, or its status can't be read. */
  | { readonly at: "scheduling"; readonly why: "failed" | "dataInvalid" | "overdue" | "lost" | "noPlan" | "unreadable" };

/** One Auto Schedule run on this board, from the press of Run to its result. */
export interface RunView {
  readonly phase: "starting" | "scheduling" | "stopping" | "completed" | "stopped" | "stoppedNothing" | "failed";
  /** The planner's id of the start and its days: Try again asks with the same, so no second run starts. */
  readonly operationId: string;
  readonly days?: number;
  /** The start's answer; absent while it is asked, and for a run this board follows and did not start. */
  readonly started?: RunStarted;
  readonly runId?: string;
  /** The run's status as last read. */
  readonly status?: RunStatus;
  /**
   * The run works out travel times: its setup plans travel (the board's read, `AdapterReadResult.travel`), its status
   * has read `SOLVING_STARTED`, or it failed for them. Kept once known, so the Travel times step stays when the run goes
   * on to solve. A run of a travel setup is one from its start, also when every travel time is already stored.
   */
  readonly travel?: true;
  /** The plan's counts, once the run has one. */
  readonly plan?: PlanCounts;
  readonly failure?: RunFailure;
  /** Stop was asked and Chrona could not stop the run: it carries on. */
  readonly stopFailed?: boolean;
}

export const working = (view: RunView | undefined): boolean => view !== undefined && (view.phase === "starting" || view.phase === "scheduling" || view.phase === "stopping");

/** Whether a failure code is one of a run that failed for its travel times. */
export const isTravelFailure = (code: string | undefined): code is TravelFailureCode => code !== undefined && (TRAVEL_FAILURE_CODES as readonly string[]).includes(code);

/** A new run's view, marked as one with travel when the board's read says the setup plans travel (brief S17, part S17.3). */
export const withSetupTravel = (view: RunView, travel: boolean): RunView => (travel ? { ...view, travel: true as const } : view);

/** The view with a status the board read: a status that works out travel times, or failed for them, marks the run as one with travel. */
export function withStatus(view: RunView, status: RunStatus): RunView {
  const travel = view.travel === true || status.status === "SOLVING_STARTED" || isTravelFailure(status.failureCode);
  // A status that says what the view holds already is the same view: the board draws nothing for it.
  if (view.status !== undefined && travel === (view.travel === true) && JSON.stringify(view.status) === JSON.stringify(status)) {
    return view;
  }
  return { ...view, status, ...(travel ? { travel: true as const } : {}) };
}

/**
 * A step's state. `paused`: the step ended without finishing for a reason that only warns (a travel outcome of tone
 * warning: the travel times are still being worked out, today's lookups are used, too many locations); `failed` is
 * kept for an error (ui-gate S17.3, finding 3).
 */
export type StepState = "waiting" | "active" | "done" | "failed" | "paused" | "stopped";

/**
 * The tone of a run that failed for its travel times, as the brief's table gives it (S17, "The run on the board"):
 * `warning` for the travel times still being worked out, today's lookups used, and too many locations with its numbers;
 * `error` for the rest. Undefined for a code that is no travel failure, and for too many locations without its numbers,
 * which is said as failed (sayTravelFailure).
 */
export function travelTone(code: string | undefined, parameters: TravelFailureParameters | undefined): "warning" | "error" | undefined {
  if (!isTravelFailure(code)) {
    return undefined;
  }
  if (code === "travel_fill_incomplete" || code === "travel_allowance_used") {
    return "warning";
  }
  // Places Chrona has no travel for wait on the planner's own records and setup: calm, with their numbers.
  if (code === "travel_outside_coverage") {
    return parameters?.locations !== undefined && parameters.locations >= 1 ? "warning" : undefined;
  }
  if (code === "travel_regions_mixed") {
    return regionsOf(parameters?.regions) ? "warning" : undefined;
  }
  if (code === "travel_locations_over_limit") {
    return parameters?.locations !== undefined && parameters.most !== undefined ? "warning" : undefined;
  }
  return "error";
}
/**
 * The steps, in order; Travel times only for a run that works out travel times (brief S17, the lead's answer 6).
 * Starting the solver: the solver's start after idle is a step of its own, so Scheduling and its time limit cover only
 * the time the solver solves (Docs/operations/briefs/solver-abuse-guards.md, section C).
 */
export const STEPS = ["reading", "checking", "sending", "travel", "starting", "scheduling"] as const;
export type StepName = (typeof STEPS)[number];

/** Which of the start's three steps a refusal stopped, as the refusal itself reports it. */
export function stepRefused(refusal: RunRefusal): 0 | 1 | 2 {
  const { parameters } = refusal;
  if (!refusal.adapter) {
    return 0;
  }
  // Chrona's API was asked: the records were read and checked before it.
  if (parameters.step !== undefined || parameters.apiCode !== undefined) {
    return 2;
  }
  // What the check of the built request refuses: nothing ready, more work items than one run takes.
  if ((refusal.code === "prerequisite_missing" || refusal.code === "capacity_exceeded") && (parameters.visits !== undefined || parameters.locations !== undefined)) {
    return 1;
  }
  return 0;
}

/**
 * Whether the solver took the run, as the server reports it: the instant the solver said the solve began, once the run
 * left the solver's own queue (`solverStartedDateTime`), a plan, or a dataset the solver's own check refused.
 */
export function solverTook(view: RunView): boolean {
  return view.status?.solving !== undefined || view.plan !== undefined || view.status?.status === "DATASET_INVALID";
}

/**
 * The steps' states: Reading, Checking, Sending, Travel times, Starting the solver and Scheduling. Reading, Checking
 * and Sending are one call: one spinner on the first while it runs, all three ticked together when it answers, and on a
 * refusal the mark on the step the refusal names. Travel times has its spinner while the status reads `SOLVING_STARTED`
 * and is ticked once the run is sent to the solver (`activeDateTime`) or ends with a plan; a run that ended before that
 * ends on it. Starting the solver has its spinner from then (and while a run with no travel is queued) until the solver
 * took the run (`solverStartedDateTime`): a second or two on a solver that is up, its start after idle otherwise. A run
 * that failed or was stopped before the solver took it ends on that step. Scheduling works from the instant the solver
 * took the run. No step moves that the server did not report.
 */
export function stepsOf(view: RunView): readonly [StepState, StepState, StepState, StepState, StepState, StepState] {
  if (view.phase === "starting") {
    return ["active", "waiting", "waiting", "waiting", "waiting", "waiting"];
  }
  if (view.phase === "failed" && view.failure?.at === "start") {
    const at = stepRefused(view.failure.refusal);
    return [at === 0 ? "failed" : "done", at === 1 ? "failed" : at > 1 ? "done" : "waiting", at === 2 ? "failed" : "waiting", "waiting", "waiting", "waiting"];
  }
  const status = view.status;
  // Whether the run was sent to the solver: it reported the moment the solving phase began, or it holds a plan.
  const solved = status?.active !== undefined || view.plan !== undefined;
  const took = solverTook(view);
  const travelFailed = isTravelFailure(status?.failureCode);
  if (view.phase === "failed") {
    // Failed for its travel times, or lost while it worked them out: the mark is on Travel times, and nothing was scheduled.
    if (travelFailed || (view.travel === true && !solved && status?.status === "SOLVING_STARTED")) {
      // A travel outcome that only warns is not finished, never Failed in red; an error is.
      return ["done", "done", "done", travelTone(status?.failureCode, status?.failureParameters) === "warning" ? "paused" : "failed", "waiting", "waiting"];
    }
    // Failed before the solver took the run: the mark is on Starting the solver, and Scheduling never began.
    return took ? ["done", "done", "done", "done", "done", "failed"] : ["done", "done", "done", "done", "failed", "waiting"];
  }
  if (view.phase === "completed" || view.phase === "stopped") {
    return ["done", "done", "done", "done", "done", "done"];
  }
  if (view.phase === "stoppedNothing") {
    if (view.travel === true && !solved) {
      return ["done", "done", "done", "stopped", "waiting", "waiting"];
    }
    return took ? ["done", "done", "done", "done", "done", "stopped"] : ["done", "done", "done", "done", "stopped", "waiting"];
  }
  // Working: while the status reads SOLVING_STARTED the travel times are worked out; then the run is sent to the solver.
  if (status?.status === "SOLVING_STARTED") {
    return ["done", "done", "done", "active", "waiting", "waiting"];
  }
  // A run with travel that has not been sent to the solver (queued, or no status read yet): Travel times comes first,
  // and is ticked only then, so a run whose travel times were all stored ticks it when Starting the solver begins.
  if (view.travel === true && !solved && status?.status !== "SOLVING_ACTIVE") {
    return ["done", "done", "done", "active", "waiting", "waiting"];
  }
  // Sent, or queued with no travel to work out: the solver starts. Once it took the run, the run solves.
  return took ? ["done", "done", "done", "done", "done", "active"] : ["done", "done", "done", "done", "active", "waiting"];
}

/**
 * The steps in order, each with its state: what the progress dialog lists. Travel times is listed only for a run that
 * works out travel times; with travel off a run has the four steps of Matt's concept (2026-11-18) and Starting the
 * solver, which is always listed.
 */
export function stepList(view: RunView): readonly { readonly name: StepName; readonly state: StepState }[] {
  const [reading, checking, sending, travel, starting, scheduling] = stepsOf(view);
  return [
    { name: "reading" as const, state: reading },
    { name: "checking" as const, state: checking },
    { name: "sending" as const, state: sending },
    ...(view.travel === true ? [{ name: "travel" as const, state: travel }] : []),
    { name: "starting" as const, state: starting },
    { name: "scheduling" as const, state: scheduling },
  ];
}

/** The board asks for the run's status this often while it works. */
export const POLL_MS = 2000;
/** This many status calls in a row with no answer, and the board says it lost the run. */
export const MAX_MISSES = 3;
/** After the longest a run may take, a run has this much longer to be queued, stopped and read. */
export const OVERDUE_MARGIN_SECONDS = 120;

/**
 * Whether the board has followed a run for longer than a run can take: it stops asking and says so. `fillSeconds`: the
 * session's budget for working out travel times, added for a run that works them out (brief S17, the lead's answer 3).
 */
export function overdue(followedSinceMs: number, nowMs: number, limitSeconds: number, fillSeconds = 0): boolean {
  return nowMs - followedSinceMs > (limitSeconds + fillSeconds + OVERDUE_MARGIN_SECONDS) * 1000;
}

export type Progress =
  /** The run is queued, or the solver has not taken it yet: no time has been used and nothing is evaluated. */
  | { readonly queued: true }
  | {
      readonly queued: false;
      /** The scenarios the solver has evaluated, as its status last reported them; absent until it has counted one step. */
      readonly scenarios?: number;
      readonly elapsedSeconds: number;
      readonly limitSeconds: number;
      readonly fraction: number;
    };

/**
 * The live figure, all of it as the run's status reports it: the scenarios the solver has evaluated, and the time the
 * solve has used since the solver took the run (`solverStartedDateTime`, not the run's start or `activeDateTime`:
 * working out travel times and the solver's start after idle come first) against the run's own time limit
 * (`spentLimit`). Undefined while the run is not working or
 * works out its travel times, and for a solving run whose status holds no limit: the board then says it can't read the
 * run's status (useBoardRun), and no bar is drawn against a limit that was not reported.
 */
export function progressOf(status: RunStatus | undefined, nowMs: number): Progress | undefined {
  if (!status || !isWorking(status.status) || status.status === "SOLVING_STARTED") {
    return undefined;
  }
  if (status.status === "SOLVING_SCHEDULED" || status.solving === undefined) {
    return { queued: true };
  }
  if (status.limitSeconds === undefined) {
    return undefined;
  }
  const elapsedSeconds = Math.max(0, Math.floor((nowMs - Date.parse(status.solving)) / 1000));
  return {
    elapsedSeconds,
    fraction: Math.min(1, elapsedSeconds / status.limitSeconds),
    limitSeconds: status.limitSeconds,
    queued: false,
    ...(status.scenarios === undefined ? {} : { scenarios: status.scenarios }),
  };
}

/** Whether a working run's status lacks what the live figure needs: it solves, and reports no time limit. */
export const limitMissing = (status: RunStatus): boolean => status.status === "SOLVING_ACTIVE" && status.active !== undefined && status.limitSeconds === undefined;

/**
 * The bar's label: the run's own time limit, with its units ("Up to 1 min"). The time used is the bar's fill, and in
 * figures it stands once, at the end of the Scheduling step's line (ui-gate 2026-11-23, finding 1).
 */
export function sayTimeLimit(limitSeconds: number, words: Pick<BoardWords, "sbRunTimeLimit" | "sbRunMinutes" | "sbRunSeconds" | "sbRunMinutesSeconds">, format: (value: number) => string = String): string {
  return fill(words.sbRunTimeLimit, { limit: saySpan(limitSeconds, words, format) });
}

/**
 * The time a step took, or has taken so far, in seconds and their fractions (Matt 2026-11-23: "would be great to know
 * time elapsed for step and we have that data"). Every time is the server's own; none is estimated, and a step whose
 * time is not reported has none:
 * - Reading your data, Checking and Sending: what the start action measured for its read, its check and its send
 *   (`start`: the start's answer, or a refused start's refusal), once the call has answered. While the one call is in
 *   flight the board can't tell which of the three runs, so nothing counts: the spinner alone, then the three times.
 * - Travel times: from the moment the worker took the run (`startDateTime`) to the moment it was sent to the solver
 *   (`activeDateTime`), or to the run's end (`completeDateTime`) for a run that ended on it.
 * - Starting the solver: from `activeDateTime` to the instant the solver took the run (`solverStartedDateTime`), or to
 *   the run's end for a run that ended on it. A queued run has none yet.
 * - Scheduling: from `solverStartedDateTime` to `completeDateTime`.
 * - Travel times, Starting the solver and Scheduling in progress: from their start to the board's clock, never below
 *   zero for a clock behind the server's.
 * - A step not reached has none.
 */
export function stepSeconds(name: StepName, state: StepState, status: RunStatus | undefined, nowMs: number, start?: StartTimes): number | undefined {
  if (state === "waiting") {
    return undefined;
  }
  if (name !== "travel" && name !== "starting" && name !== "scheduling") {
    const took = name === "reading" ? start?.read : name === "checking" ? start?.check : start?.send;
    return state === "active" || took === undefined ? undefined : took / 1000;
  }
  const from = name === "travel" ? status?.started : name === "starting" ? status?.active : status?.solving;
  if (!status || from === undefined) {
    return undefined;
  }
  if (state === "active") {
    return Math.max(0, (nowMs - Date.parse(from)) / 1000);
  }
  const to = state !== "done" || name === "scheduling" ? status.completed : name === "travel" ? status.active : status.solving;
  if (to === undefined) {
    return undefined;
  }
  const seconds = (Date.parse(to) - Date.parse(from)) / 1000;
  return seconds >= 0 ? seconds : undefined;
}

/** What the start's three parts took, for a run's view: the start's answer, or the refusal of a start that was refused. */
export function startTimesOf(view: RunView): StartTimes | undefined {
  return view.failure?.at === "start" ? refusedTimes(view.failure.refusal) : view.started?.took;
}

/**
 * A step's time in words, in the run's own duration words (saySpan). A step in progress counts whole seconds up from
 * "0 s". A step that ended in under a second reads "< 1 s" in the language's own unit: "0 s" would say it took no time,
 * and "1 s" a time it did not take.
 */
export function sayStepTime(
  seconds: number,
  counting: boolean,
  words: Pick<BoardWords, "sbRunMinutes" | "sbRunSeconds" | "sbRunMinutesSeconds">,
  format: (value: number) => string = String,
): string {
  if (counting) {
    return saySpan(Math.floor(seconds), words, format);
  }
  return seconds < 1 ? fill(words.sbRunSeconds, { seconds: `< ${format(1)}` }) : saySpan(seconds, words, format);
}

/**
 * A span of seconds in words, with its units: "5 s", "1 min", "1 min 5 s". The units are the language's own, from the
 * strings; the numbers are written as the user's locale writes them.
 */
export function saySpan(seconds: number, words: Pick<BoardWords, "sbRunMinutes" | "sbRunSeconds" | "sbRunMinutesSeconds">, format: (value: number) => string = String): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  if (minutes === 0) {
    return fill(words.sbRunSeconds, { seconds: format(rest) });
  }
  return rest === 0 ? fill(words.sbRunMinutes, { minutes: format(minutes) }) : fill(words.sbRunMinutesSeconds, { minutes: format(minutes), seconds: format(rest) });
}

/** The view after a status the board read: the run goes on, or it ended and its plan is read next. */
export function ended(status: RunStatus): "working" | "plan" | "failed" | "dataInvalid" {
  if (isWorking(status.status)) {
    return "working";
  }
  if (status.status === "SOLVING_FAILED") {
    return "failed";
  }
  return status.status === "DATASET_INVALID" ? "dataInvalid" : "plan";
}

/** The view of a run that ended with the plan's counts as they were read (none for a run stopped before it had a plan). */
export function finished(view: RunView, status: RunStatus, plan: PlanCounts | undefined): RunView {
  const { stopFailed: _dropped, ...rest } = withStatus(view, status);
  if (plan && rest.travel === true && plan.travel === undefined) {
    // A plan of a run with travel that answers no travel totals (`kpis`): an answer that can't be read, never a plan
    // shown without its travel (AGENTS.md 0.1).
    return { ...rest, failure: { at: "scheduling", why: "noPlan" }, phase: "failed", status };
  }
  if (status.status === "SOLVING_INCOMPLETE") {
    return plan ? { ...rest, phase: "stopped", plan, status } : { ...rest, phase: "stoppedNothing", status };
  }
  // A completed run always has a plan: one without is an answer that can't be read, and is said as that.
  return plan ? { ...rest, phase: "completed", plan, status } : { ...rest, failure: { at: "scheduling", why: "noPlan" }, phase: "failed", status };
}

// ---------------------------------------------------------------- a run that failed for its travel times

export interface TravelFailureSaid {
  /** One sentence, or two short ones: what failed and what to do. */
  readonly sentence: string;
  readonly tone: "error" | "warning";
  /**
   * `runAgain`: a new run goes on where this one stopped. `retry`: the same run, once the service answers again.
   * `setup`: Scheduler settings, where Plan travel is switched off for places Chrona has no travel for. None: nothing
   * the planner can do now.
   */
  readonly action?: "runAgain" | "retry" | "setup";
}

/**
 * A run that failed for its travel times, in the planner's words, by its `failureCode` and its numbers (brief S17,
 * "The run on the board"). `moment` writes an instant on the scheduler's clock. Undefined for a code the control has no
 * words for, and for a code whose words need numbers the answer did not carry: the run is then said as failed
 * (sbRunFailed) and its code logged, never in other words of the control's (AGENTS.md 0.1).
 */
export function sayTravelFailure(
  code: string | undefined,
  parameters: TravelFailureParameters | undefined,
  words: BoardWords,
  moment: (instant: string) => string | undefined,
  format: (value: number) => string = String,
): TravelFailureSaid | undefined {
  if (!isTravelFailure(code)) {
    return undefined;
  }
  switch (code) {
    case "travel_fill_incomplete":
      return { action: "runAgain", sentence: words.sbRunTravelFillIncomplete, tone: "warning" };
    case "travel_allowance_used": {
      const at = parameters?.retryAt === undefined ? undefined : moment(parameters.retryAt);
      return { sentence: at === undefined ? words.sbRunTravelAllowance : fill(words.sbRunTravelAllowanceAt, { time: at }), tone: "warning" };
    }
    case "travel_locations_over_limit":
      return parameters?.locations === undefined || parameters.most === undefined
        ? undefined
        : { sentence: fill(words.sbRunTravelTooMany, { count: format(parameters.locations), most: format(parameters.most) }), tone: "warning" };
    case "travel_provider_unavailable":
      // Still starting (its source was asleep and the tries ran out): the same code, said as that; nothing was scheduled either way.
      return { action: "retry", sentence: parameters?.starting === true ? words.sbTravelStarting : words.sbRunTravelServiceDown, tone: "error" };
    case "travel_outside_coverage":
      // The count of places in no region; without it the run is said as failed, never with a number of the board's.
      return parameters?.locations === undefined || parameters.locations < 1 ? undefined : { action: "setup", sentence: sayOutsideRun(parameters.locations, words, format), tone: "warning" };
    case "travel_regions_mixed": {
      const regions = regionsOf(parameters?.regions);
      return regions ? { sentence: fill(words.sbRunTravelRegions, { regions: sayRegions(regions, words) }), tone: "warning" } : undefined;
    }
    case "travel_store_unavailable":
      return { action: "retry", sentence: words.sbRunTravelStoreDown, tone: "error" };
    case "travel_not_configured":
    case "travel_answer_unreadable":
    case "travel_store_unreadable":
      return { sentence: words.sbRunTravelFailed, tone: "error" };
  }
}

// ---------------------------------------------------------------- the plan's travel

/**
 * The board's own duration words, the ones its side list writes a work item's length with (boardManual.ts sayLength):
 * the board's minutes, and the scheduler's hours and hours with minutes. One form of a duration on one screen (ui-gate
 * S17.3, finding 6).
 */
export type DurationWords = LengthWords;

/**
 * A travel time to the minute, written as the side list writes a length (sayLength): "12 min", "2 h", "14 h 20 min"
 * (de "12 Min.", "14 Std. 20 Min."), never broken across lines.
 */
export function sayTravelTime(seconds: number, words: DurationWords): string {
  return sayLength(Math.max(0, seconds) / 60, words);
}

/** A distance in kilometres: one decimal below 10 km ("5.4 km"), whole above ("812 km"), in the locale's numbers. */
export function sayDistance(meters: number, words: Pick<BoardWords, "sbRunKilometres">, format: (value: number) => string = String): string {
  const km = Math.max(0, meters) / 1000;
  return fill(words.sbRunKilometres, { distance: format(km < 10 ? Math.round(km * 10) / 10 : Math.round(km)) });
}

/** A trip, or a plan's travel: its time, and its distance where the travel table holds one ("14 h 20 min, 812 km"). */
export function sayTravel(
  travel: { readonly seconds: number; readonly meters?: number },
  words: DurationWords & Pick<BoardWords, "sbRunKilometres" | "sbRunTimeDistance">,
  format: (value: number) => string = String,
): string {
  const time = sayTravelTime(travel.seconds, words);
  return travel.meters === undefined ? time : fill(words.sbRunTimeDistance, { distance: sayDistance(travel.meters, words, format), time });
}

// ---------------------------------------------------------------- locations no road reaches

export interface NoRoad {
  /** The work items left unassigned whose location no road reaches, by the board's id: each visit the warnings name. */
  readonly work: ReadonlySet<string>;
  /**
   * The work items that keep their time and whose location no road reaches, by the board's id: the work each fixed
   * break the warnings name stands for (held work, never unassigned). Its time stays its resource's; no trip is planned.
   */
  readonly held: ReadonlySet<string>;
  /**
   * Where each of the held work items stands, in the warnings' order: the resource and the day of the vehicle shift
   * its break is in, read from the break's id (`<vehicle code>-<day>-b<n>`). A vehicle the board knows no resource
   * for leaves the resource out.
   */
  readonly heldAt: readonly { readonly work: string; readonly resource?: string; readonly date?: string }[];
  /** The resources whose start or end of the day no road reaches, by the board's id. */
  readonly resources: ReadonlySet<string>;
  /** How many unassigned work items' locations no road reaches: the visits the warnings name. */
  readonly workCount: number;
  /**
   * What the warnings name that the board can't place, counted, never dropped: a vehicle shift whose vehicle is no
   * vehicle the board knows of the run, and a fixed break the start's answer names no work item for.
   */
  readonly unplaced: number;
}

const boardIdOf = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

/**
 * Where the run's warnings say no road reaches (brief S17, "The run on the board"; Timefold's out-of-map codes): a
 * visit by its work record's id; a vehicle shift, `<vehicle code>-<day>`, on the resource the start's answer gave that
 * vehicle code; a fixed break, `<vehicle shift>-b<n>`, on the work item the start's answer gave that break
 * (`heldBreaks`). A vehicle the board knows no resource for, and a break it knows no work item for (a run it did not
 * start), is counted as unplaced.
 */
export function noRoadOf(
  outOfMap: readonly OutOfMap[] | undefined,
  vehicles: readonly { readonly id: string; readonly resource: string }[] | undefined,
  heldBreaks?: readonly { readonly id: string; readonly work: string }[],
): NoRoad {
  const work = new Set<string>();
  const held = new Set<string>();
  const heldAt: { work: string; resource?: string; date?: string }[] = [];
  const resources = new Set<string>();
  let unplaced = 0;
  for (const one of outOfMap ?? []) {
    if (one.kind === "visit") {
      work.add(boardIdOf(one.id));
    } else if (one.kind === "break") {
      const stands = heldBreaks?.find((known) => known.id === one.id);
      if (stands && !held.has(boardIdOf(stands.work))) {
        held.add(boardIdOf(stands.work));
        const vehicle = vehicles?.find((known) => one.id.startsWith(`${known.id}-`));
        const date = /^(\d{4}-\d{2}-\d{2})-b\d+$/.exec(vehicle ? one.id.slice(vehicle.id.length + 1) : "")?.[1];
        heldAt.push({ work: boardIdOf(stands.work), ...(vehicle ? { resource: boardIdOf(vehicle.resource) } : {}), ...(date === undefined ? {} : { date }) });
      } else if (!stands) {
        unplaced += 1;
      }
    } else {
      const vehicle = vehicles?.find((known) => one.id.startsWith(`${known.id}-`));
      if (vehicle) {
        resources.add(boardIdOf(vehicle.resource));
      } else {
        unplaced += 1;
      }
    }
  }
  return { held, heldAt, resources, unplaced, work, workCount: work.size };
}

/** The work no road reaches that a review named, with its run: the unassigned work, and the held work that keeps its time. */
export interface KeptNoRoad {
  readonly runId: string | undefined;
  readonly work: ReadonlySet<string>;
  readonly held: ReadonlySet<string>;
}

/**
 * The work no road reaches of the plan in review, kept until Apply's save takes it: while a review is open it is what
 * that review names (nothing, when it names none); once the review has ended it is what the last review named. The
 * proposal's state is cleared before the board hears that its save is whole, so the board can't read it from the
 * review at that moment.
 */
export function keepNoRoad(
  kept: KeptNoRoad | undefined,
  reviewing: boolean,
  runId: string | undefined,
  work: ReadonlySet<string> | undefined,
  held: ReadonlySet<string> | undefined,
): KeptNoRoad | undefined {
  if (!reviewing) {
    return kept;
  }
  if ((!work || work.size === 0) && (!held || held.size === 0)) {
    return undefined;
  }
  const named = { held: held ?? new Set<string>(), work: work ?? new Set<string>() };
  return kept && kept.runId === runId && kept.work === named.work && kept.held === named.held ? kept : { runId, ...named };
}

// ---------------------------------------------------------------- the dates of a run

/**
 * How a planning window reads, from its two moments on the scheduler's clock: whole days (from the first day to the
 * last day it holds) when both are a day's first moment, else its two moments as they are.
 */
export function windowDays(startShown: Date, endShown: Date): { readonly whole: true; readonly first: Date; readonly last: Date } | { readonly whole: false } {
  const atMidnight = (moment: Date): boolean => moment.getHours() === 0 && moment.getMinutes() === 0 && moment.getSeconds() === 0;
  if (!atMidnight(startShown) || !atMidnight(endShown) || endShown.getTime() <= startShown.getTime()) {
    return { whole: false };
  }
  // The window ends before its end: the last day it holds is the day before.
  const last = new Date(endShown.getFullYear(), endShown.getMonth(), endShown.getDate() - 1);
  return { first: startShown, last, whole: true };
}

/**
 * Whether a run the board's read found is taken up: not while the board follows a run of its own, not the run it
 * already holds as found, and never a run whose proposal the planner discarded on this board. Dataverse still holds
 * that run as the scheduler's latest (a discard writes nothing), so every read after it finds the run again.
 */
export function picksUp(held: { readonly following: boolean; readonly found?: string; readonly discarded?: readonly string[] }, runId: string): boolean {
  return !held.following && held.found !== runId && !(held.discarded ?? []).includes(runId);
}
