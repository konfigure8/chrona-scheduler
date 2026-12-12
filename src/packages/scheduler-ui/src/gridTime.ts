import type { ChangeVerdict, DragResult } from "./interactions";
import { isTimeLocked } from "./locks";
import type { SchedulerUiEvent } from "./types";

/*
 * The start time of a work-list item with no time, dropped on a Roster grid cell (agent design, not ruled; Matt
 * 2026-12-09: "can we pop a dialog asking for the exact time in roster mode?"). The cell gives the resource and the
 * day; the item gives its length; the planner gives the start, in the grid's dialog (GridTimeDialog.tsx). The item's
 * placeholder start (SchedulerUiEvent.undated) is read for its length alone, never for a time of day: that time of
 * day was the browser's time zone's reading of a placeholder instant, 10:00 in Brisbane and 19:00 in New York.
 *
 * No React and no DOM. Every Date here is a display date (timeZone.ts): its local fields are the scheduler's wall
 * clock, and the host converts at its boundary. The times are built from fields, so they are the same wall clock in
 * every browser time zone.
 */

const DAY_MINUTES = 1440;

/**
 * Whether a drop of the item on a grid cell asks for its start: it has no time yet (`undated`), and a drag may give
 * it one. An item that keeps its time (`moves: "row"`) or is pinned takes none from a drop, so nothing is asked.
 */
export function asksStartTime(event: Pick<SchedulerUiEvent, "moves" | "pinned" | "undated">): boolean {
  return event.undated === true && !isTimeLocked(event);
}

/** The item's length in whole minutes: its placeholder start and end are one length apart. */
export function itemLengthMinutes(event: Pick<SchedulerUiEvent, "end" | "start">): number {
  return Math.round((event.end.getTime() - event.start.getTime()) / 60_000);
}

/** A minute of a day as a display date on that day. */
export function minuteOfDay(day: Date, minutes: number): Date {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes);
}

/** The item on the cell's day from a start time: it ends one length later, on the wall clock. */
export function gridTimeResult(day: Date, startMinutes: number, lengthMinutes: number, resourceId: string): DragResult {
  return { end: minuteOfDay(day, startMinutes + lengthMinutes), resourceId, start: minuteOfDay(day, startMinutes) };
}

/**
 * A typed time of day as minutes from midnight, in either hour format: "9", "9:30", "930", "9.30", "9am", "9:30 pm",
 * "14:00", "14h30". Undefined for anything that is no time of day; nothing is rounded or guessed.
 */
export function parseTimeOfDay(text: string): number | undefined {
  const value = text.trim().toLowerCase().replace(/\s+/g, "").replace(/([ap])\.?m\.?$/, "$1m");
  const match = /^(\d{1,2})(?:[:.h]?(\d{2}))?(am|pm|a|p)?$/.exec(value);
  if (!match) {
    return undefined;
  }
  let hours = Number(match[1]);
  const minutes = match[2] ? Number(match[2]) : 0;
  const meridiem = match[3];
  if (minutes > 59) {
    return undefined;
  }
  if (meridiem) {
    if (hours < 1 || hours > 12) {
      return undefined;
    }
    hours = (hours % 12) + (meridiem.startsWith("p") ? 12 : 0);
  }
  return hours > 23 ? undefined : hours * 60 + minutes;
}

/** A day's start times checked: the ones that fit, and the one the dialog opens with. */
export interface DayFit {
  /** The host can't check yet (ChangeVerdict.pending): nothing was searched, and the dialog waits. */
  readonly pending: boolean;
  /** The start times the check takes (allowed, or allowed with a warning), earliest first. */
  readonly fits: readonly number[];
  /** The start the dialog opens with (fitsOfDay); undefined when no time that day fits. */
  readonly first?: number;
  /**
   * When no time fits: why the day can't work, never every reason some hour can't (Matt 2026-12-10: "yes mark it and
   * with the reason"; which reasons is agent design, not ruled; dayReasons). Three lines at most. Absent when no
   * refusal gives a reason.
   */
  readonly reasons?: readonly string[];
  /**
   * The day could not be checked (ChangeVerdict.unchecked): what failed, as the host says it. Nothing was searched;
   * it is never told as "no time fits".
   */
  readonly failed?: readonly string[];
  /**
   * When no time fits: the host takes none of the day's times, also where it takes blocked changes (every refusal is
   * ChangeVerdict.refused). Such a day is refused on every host (dayAnswer).
   */
  readonly refused?: true;
  /** With `failed`: the host's way to read again what failed (ChangeVerdict.retry), when it gives one. */
  readonly retry?: () => void;
}

/** A verdict's reasons one by one: the host's list (ChangeVerdict.reasons), else its one line. */
export function reasonsOf(verdict: Pick<ChangeVerdict, "reason" | "reasons">): readonly string[] {
  return verdict.reasons ?? (verdict.reason === undefined ? [] : [verdict.reason]);
}

/** The most lines a day's reasons take. */
const DAY_REASONS_MOST = 3;

/** A reason as a day tells it: by its general wording where the host gives one (ChangeVerdict.reasonsInGeneral). */
const inGeneral = (verdict: Pick<ChangeVerdict, "reasonsInGeneral">, reason: string): string => verdict.reasonsInGeneral?.[reason] ?? reason;

/**
 * Why no time of a day fits, from the day's refusals in the order of their times (agent design, not ruled; seen
 * 2026-12-10: a full day listed eight reasons, one for each hour's own):
 * 1. The reasons every refused time gives, in the host's order: they hold all day (a missing skill), so what refuses
 *    only some of the times is left out.
 * 2. When the times share none: the reasons of the times that came closest to fitting, each once, in the order the
 *    day meets them. Closest are the times that are not outside when the item may be done (ChangeVerdict.outsideTime),
 *    when the day has such times, and among them the ones with the fewest reasons. So "Outside working hours" and the
 *    window's end are left out when the times inside them are refused for something else. A refusal that gives no
 *    reason tells none and hides none.
 * 3. Reasons that differ by a name are one reason (reasonsInGeneral): one of them among the times told is said with
 *    its name, several as the general one, once ("Overlaps other work").
 * 4. The first three lines.
 */
export function dayReasons(refusals: readonly Pick<ChangeVerdict, "outsideTime" | "reason" | "reasons" | "reasonsInGeneral">[]): readonly string[] {
  const told = refusals.map((verdict) => ({ outside: verdict.outsideTime === true, said: reasonsOf(verdict), verdict }));
  const [first] = told;
  if (!first) {
    return [];
  }
  const keysOf = (one: (typeof told)[number]): readonly string[] => one.said.map((reason) => inGeneral(one.verdict, reason));
  const shared = [...new Set(keysOf(first))].filter((key) => told.every((one) => keysOf(one).includes(key)));
  let from = told;
  let keys = shared;
  if (shared.length === 0) {
    const withReason = told.filter((one) => one.said.length > 0);
    const inside = withReason.filter((one) => !one.outside);
    const nearest = inside.length > 0 ? inside : withReason;
    const fewest = Math.min(...nearest.map((one) => one.said.length));
    from = nearest.filter((one) => one.said.length === fewest);
    keys = [...new Set(from.flatMap(keysOf))];
  }
  return keys.slice(0, DAY_REASONS_MOST).map((key) => {
    const named = new Set(from.flatMap((one) => one.said.filter((reason) => inGeneral(one.verdict, reason) === key)));
    const [only] = named;
    return named.size === 1 && only !== undefined ? only : key;
  });
}

/**
 * What a checked day answers a drop of work with no time (agent design, not ruled):
 * - "pending": the host can't check yet; the dialog opens and waits.
 * - "failed": the check failed (ChangeVerdict.unchecked); refused on every host, with what failed (AGENTS.md 0.1).
 * - "fits": some time of the day fits; the drop asks for the start.
 * - "hostDecides": no time fits, and the host takes blocked changes and decides itself (BoardExtension
 *   takesBlockedChanges; Matt 2026-12-10: "workforce let's overrides happend for manual drops which makes sense because
 *   of life's full of exceptions we need to allow for that"). The day is not refused: its reasons are a warning, the
 *   drop asks for the start, and the time given goes to the host with its block verdict, as a blocked timed drop does.
 * - "refused": no time fits, and the board refuses it itself, or the host takes none of the day's times (DayFit.refused).
 */
export type DayAnswer = "pending" | "failed" | "fits" | "hostDecides" | "refused";

export function dayAnswer(fit: Pick<DayFit, "failed" | "first" | "pending" | "refused">, takesBlockedChanges: boolean | undefined): DayAnswer {
  if (fit.pending) {
    return "pending";
  }
  if (fit.failed !== undefined) {
    return "failed";
  }
  if (fit.first !== undefined) {
    return "fits";
  }
  return takesBlockedChanges === true && fit.refused !== true ? "hostDecides" : "refused";
}

/** Whether a drop of work with no time on a checked day opens the dialog that asks for its start (dayAnswer). */
export function dayTakesDrop(fit: Pick<DayFit, "failed" | "first" | "pending" | "refused">, takesBlockedChanges: boolean | undefined): boolean {
  const answer = dayAnswer(fit, takesBlockedChanges);
  return answer === "pending" || answer === "fits" || answer === "hostDecides";
}

/**
 * The day's start times, from midnight in steps of the board's snap, each put to the check once: at most a day's
 * steps (288 at 5 minutes), in one pass. The first answer that is pending ends the search: the dialog waits for the
 * host, it does not guess. When no time fits, the day's reasons are told from the refusals' own (dayReasons). The time
 * the dialog opens with is looked for from the day's start as the board has it
 * (`dayStartMinutes`, its working day's start; midnight when absent): the first allowed time from there on, else the
 * earliest allowed one before it, else the same among the times with a warning.
 */
export function fitsOfDay(stepMinutes: number, check: (startMinutes: number) => ChangeVerdict, dayStartMinutes = 0): DayFit {
  const step = Math.max(1, Math.round(stepMinutes));
  const fits: number[] = [];
  const allowed: number[] = [];
  const refusals: ChangeVerdict[] = [];
  for (let minutes = 0; minutes < DAY_MINUTES; minutes += step) {
    const verdict = check(minutes);
    if (verdict.pending === true) {
      return { fits: [], pending: true };
    }
    if (verdict.kind === "block" && verdict.unchecked === true) {
      return { failed: reasonsOf(verdict), fits: [], pending: false, ...(verdict.retry ? { retry: verdict.retry } : {}) };
    }
    if (verdict.kind === "block") {
      refusals.push(verdict);
      continue;
    }
    fits.push(minutes);
    if (verdict.kind === "allow") {
      allowed.push(minutes);
    }
  }
  const fromStart = (times: readonly number[]): number | undefined => times.find((minutes) => minutes >= dayStartMinutes) ?? times[0];
  const first = fromStart(allowed) ?? fromStart(fits);
  if (first !== undefined) {
    return { first, fits, pending: false };
  }
  const reasons = dayReasons(refusals);
  const refused = refusals.length > 0 && refusals.every((verdict) => verdict.refused === true);
  return { fits, pending: false, ...(reasons.length > 0 ? { reasons } : {}), ...(refused ? { refused: true as const } : {}) };
}
