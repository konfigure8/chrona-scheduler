import type { RunAllowance } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import type { RunRefusal } from "./boardRun";
import { type BoardWords, fill } from "./boardStrings";

/*
 * Chrona Scheduler's Auto Schedule plan on the board (brief S18, "The planner-facing states on the Scheduler board and
 * in Scheduler settings", approved by Matt 2026-11-21 with "Plan and billing" added where Chrona can't check the plan):
 * the line under the start dialog's counts, and the one line over the board. Chrona's server decides the plan, counts
 * the resources and refuses a run above the free ones (Matt 2026-11-21: "all this is enforced strictly on the chrona
 * server side - not in the customer env"): this module counts nothing and allows nothing. It words what an answer of
 * this session said, with the server's own numbers. The line makes no call on the board's load: it shows only what a
 * count or a refusal answered while the form is open (drag and drop needs no account and no Chrona call). No React:
 * tested as it is.
 */

/** The trial's last days, in which the line says when it ends (as Chrona Workforce Scheduler's line). */
export const TRIAL_ENDING_DAYS = 3;
const DAY_MS = 86_400_000;

/** What a plan's words offer: Start free trial, Subscribe, Plan and billing. */
export interface PlanOffer {
  readonly trial?: true;
  readonly subscribe?: true;
  readonly billing?: true;
}

/** The table's name for the resources, as the dialogs say it inside a sentence and as the customer wrote it. */
export interface ResourceWords {
  readonly table: string;
  readonly Table: string;
}

/** The account started its free trial and it is over: no trial and no subscription now, and the trial's end is past. */
export function trialEnded(allowance: RunAllowance, nowMs: number): boolean {
  return allowance.trialUsed && (allowance.state === "free" || allowance.state === "over_free") && allowance.trialEndsAt !== undefined && Date.parse(allowance.trialEndsAt) <= nowMs;
}

/**
 * The trial's end as one calendar day, the same on every surface and for every viewer (Matt 2026-12-06: "the trial end
 * show as one calendar date everywhere"): a UTC date, never the scheduler's or the browser's. The stored end is
 * exclusive, so the day is that of the last instant the trial runs, and an end at exactly 00:00 UTC is the day before
 * (agent call, not ruled). The day comes back at local midnight, as the board's day formatter reads a date's own
 * fields; undefined for an end that is no instant. Auto Schedule still stops at the stored instant.
 */
export function trialEndDay(instant: string): Date | undefined {
  const endsMs = Date.parse(instant);
  if (!Number.isFinite(endsMs)) {
    return undefined;
  }
  const last = new Date(endsMs - 1);
  return new Date(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
}

/** "Your free trial has ended." before a sentence, where it has. */
const afterTrial = (ended: boolean, sentence: string, words: BoardWords): string => (ended ? `${words.sbPlanTrialEnded} ${sentence}` : sentence);

/** Above the free resources: the sentence that says this run would go over, with what the planner can do. */
export function sayOverFree(resources: number, free: number, trialUsed: boolean, ended: boolean, words: BoardWords, table: ResourceWords, format: (value: number) => string): { readonly sentence: string; readonly offer: PlanOffer } {
  const sentence = fill(trialUsed ? words.sbPlanOverFreeUsed : words.sbPlanOverFree, { Table: table.Table, count: format(resources), free: format(free), table: table.table });
  return { offer: trialUsed ? { subscribe: true } : { subscribe: true, trial: true }, sentence: afterTrial(ended, sentence, words) };
}

/** The line under the counts of a count Chrona answered. */
export interface CountPlanSaid {
  readonly kind: "free" | "overFree" | "trial" | "paid";
  readonly sentence: string;
  readonly tone: "info" | "warning";
  readonly offer: PlanOffer;
}

/**
 * The start dialog's line under the counts, from the count's own allowance: the free plan with this run's resources
 * of the free ones, above them, the trial with its end, or the subscription with this run's resources. `sayDate` writes
 * the trial's end as its one calendar day (trialEndDay); a trial whose end it can't write is said as an answer that
 * can't be read (undefined), never without its date.
 */
export function sayCountPlan(
  allowance: RunAllowance,
  nowMs: number,
  words: BoardWords,
  table: ResourceWords,
  format: (value: number) => string,
  sayDate: (instant: string) => string | undefined,
): CountPlanSaid | undefined {
  const ended = trialEnded(allowance, nowMs);
  const values = { Table: table.Table, count: format(allowance.resourcesWithRequest), free: format(allowance.free), table: table.table };
  switch (allowance.state) {
    case "free":
      return { kind: "free", offer: ended ? { subscribe: true } : {}, sentence: afterTrial(ended, fill(words.sbPlanFree, values), words), tone: "info" };
    case "over_free": {
      const said = sayOverFree(allowance.resourcesWithRequest, allowance.free, allowance.trialUsed, ended, words, table, format);
      return { kind: "overFree", offer: said.offer, sentence: said.sentence, tone: "warning" };
    }
    case "trial": {
      const date = allowance.trialEndsAt === undefined ? undefined : sayDate(allowance.trialEndsAt);
      return date === undefined ? undefined : { kind: "trial", offer: {}, sentence: fill(words.sbPlanTrial, { date, table: table.table }), tone: "info" };
    }
    case "paid":
      return { kind: "paid", offer: {}, sentence: fill(words.sbPlanPaid, values), tone: "info" };
  }
}

/** Chrona's numbers of a refusal above the free resources (402 free_people_exceeded); undefined when it names them not as their shape. */
export function overFreeOf(refusal: RunRefusal): { readonly resources: number; readonly free: number; readonly trialUsed: boolean } | undefined {
  const { parameters } = refusal;
  if (parameters.apiCode !== "free_people_exceeded") return undefined;
  const resources = Number(parameters.resources);
  const free = Number(parameters.free);
  const trialUsed = parameters.trialUsed === "true" ? true : parameters.trialUsed === "false" ? false : undefined;
  return /^\d+$/.test(parameters.resources ?? "") && /^\d+$/.test(parameters.free ?? "") && free >= 1 && trialUsed !== undefined ? { free, resources, trialUsed } : undefined;
}

/** A refusal of Chrona's for a payment that didn't go through (402 payment_required). */
export const paymentRefused = (refusal: RunRefusal): boolean => refusal.adapter && refusal.parameters.apiCode === "payment_required";

// ---------------------------------------------------------------- the line over the board

/** What this session's answers said of the plan, kept while the form is open (BoardKept.run.plan). */
export interface PlanMemory {
  /** The latest count's allowance. */
  readonly allowance?: RunAllowance;
  /** A start Chrona refused above the free resources since that count, with Chrona's numbers. */
  readonly startRefused?: { readonly resources: number; readonly free: number; readonly trialUsed: boolean };
  /** A count or a start Chrona refused for a payment that didn't go through. */
  readonly payment?: true;
  /** The line the planner closed: it stays closed for the session, unless what it says changes. */
  readonly dismissed?: string;
}

/**
 * A count Chrona answered: its allowance is the latest word. A start refused above the free resources still stands
 * while the count is above them too, with the count's numbers; a count within them, in a trial or a subscription ends it.
 */
export function rememberCount(memory: PlanMemory, allowance: RunAllowance): PlanMemory {
  const stillOver = memory.startRefused !== undefined && allowance.state === "over_free";
  return {
    allowance,
    ...(stillOver ? { startRefused: { free: allowance.free, resources: allowance.resourcesWithRequest, trialUsed: allowance.trialUsed } } : {}),
    ...(memory.dismissed === undefined ? {} : { dismissed: memory.dismissed }),
  };
}

/** A refusal of a count or a start: kept where the line says it (a payment, a start above the free resources). */
export function rememberRefusal(memory: PlanMemory, refusal: RunRefusal, at: "count" | "start"): PlanMemory {
  if (paymentRefused(refusal)) {
    return { ...memory, payment: true };
  }
  const over = at === "start" ? overFreeOf(refusal) : undefined;
  return over ? { ...memory, startRefused: over } : memory;
}

export type PlanLine =
  /** Auto Schedule is held back: a start was refused above the free resources, or the month is already above them. */
  | { readonly kind: "paused"; readonly count: number; readonly free: number; readonly trialUsed: boolean; readonly trialEnded: boolean }
  /** The trial's last days. `daysLeft`: calendar days on the scheduler's clock, 0 today, 1 tomorrow, up to 3. */
  | { readonly kind: "trialEnding"; readonly daysLeft: number; readonly endsAt: string; readonly free: number }
  /** Chrona's last payment didn't go through. */
  | { readonly kind: "payment" };

/**
 * The line over the board from what this session's answers said, or none: a payment refused; a start refused above the
 * free resources, with Chrona's numbers; a count whose month is already above them (`resourcesThisMonth`, the month
 * without this run); a trial in its last days. `daysBetween` counts calendar days from one instant to another on the
 * scheduler's clock; a trial's end it can't place shows no line.
 */
export function lineOf(memory: PlanMemory, nowMs: number, daysBetween: (fromMs: number, toMs: number) => number | undefined): PlanLine | undefined {
  if (memory.payment) {
    return { kind: "payment" };
  }
  const allowance = memory.allowance;
  const ended = allowance !== undefined && trialEnded(allowance, nowMs);
  if (memory.startRefused) {
    return { count: memory.startRefused.resources, free: memory.startRefused.free, kind: "paused", trialEnded: ended, trialUsed: memory.startRefused.trialUsed };
  }
  if (!allowance) {
    return undefined;
  }
  if (allowance.state === "over_free" && allowance.resourcesThisMonth > allowance.free) {
    return { count: allowance.resourcesThisMonth, free: allowance.free, kind: "paused", trialEnded: ended, trialUsed: allowance.trialUsed };
  }
  if (allowance.state === "trial" && allowance.trialEndsAt !== undefined) {
    const endsMs = Date.parse(allowance.trialEndsAt);
    const left = endsMs - nowMs;
    if (left > 0 && left <= TRIAL_ENDING_DAYS * DAY_MS) {
      const daysLeft = daysBetween(nowMs, endsMs);
      return daysLeft === undefined ? undefined : { daysLeft, endsAt: allowance.trialEndsAt, free: allowance.free, kind: "trialEnding" };
    }
  }
  return undefined;
}

/** The line's identity: closing it closes this one, and a line that says something else shows again. */
export function lineKey(line: PlanLine): string {
  return line.kind === "paused" ? `paused:${line.count}:${line.free}:${line.trialUsed}:${line.trialEnded}` : line.kind === "trialEnding" ? `trialEnding:${line.daysLeft}` : "payment";
}

/** The line in the planner's words. `sayDate` writes the trial's end as its one calendar day (trialEndDay); undefined when it can't, and no line is shown. */
export function sayLine(
  line: PlanLine,
  words: BoardWords,
  table: ResourceWords,
  format: (value: number) => string,
  sayDate: (instant: string) => string | undefined,
): { readonly sentence: string; readonly tone: "info" | "warning"; readonly offer: PlanOffer } | undefined {
  if (line.kind === "payment") {
    return { offer: { billing: true }, sentence: words.sbPlanPayment, tone: "warning" };
  }
  if (line.kind === "paused") {
    const sentence = `${fill(words.sbPlanPaused, { count: format(line.count), free: format(line.free), table: table.table })} ${line.trialUsed ? words.sbPlanPausedSubscribe : words.sbPlanPausedTrial}`;
    return { offer: line.trialUsed ? { subscribe: true } : { subscribe: true, trial: true }, sentence: afterTrial(line.trialEnded, sentence, words), tone: "warning" };
  }
  const keep = fill(words.sbPlanTrialKeep, { free: format(line.free), table: table.table });
  if (line.daysLeft <= 0) {
    return { offer: { subscribe: true }, sentence: `${words.sbPlanTrialEndsToday} ${keep}`, tone: "info" };
  }
  if (line.daysLeft === 1) {
    return { offer: { subscribe: true }, sentence: `${words.sbPlanTrialEndsTomorrow} ${keep}`, tone: "info" };
  }
  const date = sayDate(line.endsAt);
  return date === undefined ? undefined : { offer: { subscribe: true }, sentence: `${fill(words.sbPlanTrialEnds, { date, days: format(line.daysLeft) })} ${keep}`, tone: "info" };
}
