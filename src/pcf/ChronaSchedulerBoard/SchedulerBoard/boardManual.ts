import { findOverlap, formatClockRange, type HourFormat, type RosterDayMark, type RowDecoration, toDisplayZone } from "@chrona/scheduler-ui";

import {
  type HoursReason,
  type PlacementCheck,
  type PlacementFinding,
  type PlacementResource,
  type PlacementRules,
  type PlacementSpan,
  type PlacementStop,
  type PlacementWork,
  PLACEMENT_CHECKS,
  checkPlacement,
  holds,
  hoursReasonOf,
  verdictOf,
} from "./boardPlacement";
import type { PlanningMode, ReadResource, ReadWork } from "./boardRead";
import { type ActionCall, type Asked, type RunRefusal, bodyOf, refusalOf, unreadable } from "./boardRun";
import type { RunNames } from "./boardRunState";
import { type BoardWords, fill } from "./boardStrings";

/*
 * A manual change from the board: a drag of a work item to another resource (and, by mode, to another time),
 * Reassign, Unschedule, a pin and an unpin (Chrona Data Wrangler, brief S14, part S14.8; apply.md section 3, "A manual
 * change"). This file holds what the board works out itself, with no React:
 * - what a drag may change in each planning mode;
 * - the check of a drop as it is aimed (boardPlacement.ts), with what stops a drop before any rule is read;
 * - the request of chr_AdapterApply with `changes`, and its answer read strictly;
 * - each refusal in the planner's words, by its code and values, from the saved faults of
 *   packages/chrona-contracts/cases/adapter/manual-fault (unit/boardManual.spec.ts fails when one has no words).
 * Nothing is shown as saved before the server says so, and nothing the server refuses is kept on the board.
 */

export const APPLY_ACTION = "chr_AdapterApply";
/** The most work records one call changes (AdapterManual.MostChanges). */
export const MOST_CHANGES = 50;

// ---------------------------------------------------------------- what a drag may change

/**
 * What a drag may change, by planning mode (agent call, delegated 2026-11-18; brief S14, answer 7; not ruled):
 * - Fixed date: the row only. The time is the record's.
 * - Date range: the row and the start, inside the work item's time window. The length is the record's.
 * - Manual: the row, at the time the work item has. The server writes a time only where the setup maps Start and End
 *   as written; the read answers no such fact and every setup reads both today, so the board offers no time change.
 */
export function movesOf(mode: PlanningMode): "row" | "rowAndStart" {
  return mode === "dateRange" ? "rowAndStart" : "row";
}

// ---------------------------------------------------------------- the check of a drop

/** What stops a drop before the rules are read. */
export type DropStop =
  /** A save of this work item is in flight. */
  | "saving"
  /** The scheduler's rules, or whether Works in is used, were not answered: nothing can be checked. */
  | "rulesUnread"
  /** The target is no row of the board. */
  | "noRow"
  /** The work item has no start and end, and the mode gives it none. */
  | "noTime"
  /** The mode moves the row only, and the drop is at another time. */
  | "keepsTime"
  /** The drop would change the work item's length. */
  | "keepsLength"
  /** Date range: the drop is outside the work item's time window. */
  | "outsideWindow"
  /** What a check reads of the resource can't be read: its details are absent, or a part a rule that is on reads. */
  | "resourceUnread"
  /** What a check reads of the work item can't be read. */
  | "workUnread";

export interface DropVerdict {
  readonly kind: "allow" | "warn" | "block";
  /** Why the drop is not offered, when it is no finding of the check. With "outsideWindow", `findings` are what else blocks the placement. */
  readonly stop?: DropStop;
  /** The findings that decide: the ones that block when it is blocked, every one when it warns. */
  readonly findings: readonly PlacementFinding[];
  /** With an overlap among the findings: the first other work it overlaps, which the reason names. */
  readonly clash?: OtherWork;
  /** With Outside working hours among the findings at Warn: overtime, past Overtime up to, or before the hours. */
  readonly hours?: HoursReason;
  /**
   * The facts a reason says (Matt 2026-12-10: a bare "Outside its time window" "seems lazy"; which facts is agent
   * design, not ruled), each from what the board holds of the work item and the resource, never read again:
   * outside its time window (the stop, or the finding), the window's start when the placement starts before it and its
   * end when the placement ends after it; with a missing skill among the findings, the skills the work item requires
   * and the resource does not hold then, as the card names them; with a territory among the findings, the work item's
   * territory by its name.
   */
  readonly window?: WindowBroken;
  readonly missingSkills?: readonly string[];
  readonly territory?: string;
}

/** The sides of its time window a placement breaks, as the window's own instants. */
export interface WindowBroken {
  readonly from?: string;
  readonly to?: string;
}

/** Other work a resource holds: its time, its record's id where the board holds the record, and the trips into it and home after it where known. */
export interface OtherWork extends PlacementStop {
  readonly id?: string;
}

export interface DropInput {
  readonly mode: PlanningMode;
  /** The scheduler's four rules, as the read answered them; undefined when it answered none. */
  readonly rules: PlacementRules | undefined;
  /** Whether a finished territory card means Works in, as the read answered it. */
  readonly worksInUsed: boolean | undefined;
  /** The work item as the board holds its record. */
  readonly item: ReadWork;
  /** The row it is dropped on; undefined when the target is no resource of the board. */
  readonly target: ReadResource | undefined;
  /** Where it is dropped: two instants. */
  readonly start: Date | undefined;
  readonly end: Date | undefined;
  /** The other work the target holds on the board (othersOf). */
  readonly others: readonly OtherWork[];
  /** A save of the work item is in flight. */
  readonly saving?: boolean;
  /** With travel: the trip into the work item where it is dropped, and its trip home, as the drop will send them (dropTrips). */
  readonly trip?: Pick<PlacementWork, "travelSeconds" | "homeSeconds">;
}

const ms = (value: string | undefined): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : at;
};

const same = (one: string, other: string): boolean => one.replace(/[{}]/g, "").toLowerCase() === other.replace(/[{}]/g, "").toLowerCase();

/** An instant as the adapter takes it: UTC, to the second. */
export const stamp = (instant: Date): string => `${instant.toISOString().slice(0, 19)}Z`;

/** The other work a resource holds on the board: every work item of its row with a time, without the one that moves. */
export function othersOf(work: readonly ReadWork[], resourceId: string, exceptId: string): OtherWork[] {
  const found: OtherWork[] = [];
  for (const one of work) {
    if (one.resource === undefined || one.resourceLeftOut === true || !same(one.resource, resourceId) || same(one.id, exceptId)) {
      continue;
    }
    const { end, start } = one;
    if (start !== undefined && end !== undefined && ms(start) !== undefined && ms(end) !== undefined) {
      found.push({ end, id: one.id, start });
    }
  }
  return found;
}

/** Another change of the same save, as it will be once saved: the work item, the resource it will be on (none: unassigned) and its time. */
export interface SavedWith {
  readonly id: string;
  readonly resource?: string;
  readonly start?: string;
  readonly end?: string;
}

/**
 * The other work on a resource once every change of one save is written. The server checks the changes of a call
 * against each other and saves them together or not at all (AdapterManual), so the board checks them the same way
 * where the change is made (AGENTS.md 0.2): a work item another change of the save moves is no longer where the
 * records hold it, and one another change puts on this resource is there at its new time.
 */
export function othersWith(others: readonly OtherWork[], together: readonly SavedWith[], resourceId: string, exceptId: string): OtherWork[] {
  const moved = together.filter((one) => !same(one.id, exceptId));
  const kept = others.filter((one) => !moved.some((other) => one.id !== undefined && same(other.id, one.id)));
  const placed = moved.flatMap((one) => (one.resource !== undefined && same(one.resource, resourceId) && one.start !== undefined && one.end !== undefined ? [{ end: one.end, id: one.id, start: one.start }] : []));
  return [...kept, ...placed];
}

const stopped = (stop: DropStop): DropVerdict => ({ findings: [], kind: "block", stop });

/** The sides of the work item's time window a placement breaks; undefined when it breaks neither. */
function windowBroken(item: Pick<ReadWork, "windowStart" | "windowEnd">, start: number, end: number): WindowBroken | undefined {
  const from = ms(item.windowStart);
  const to = ms(item.windowEnd);
  const early = from !== undefined && start < from;
  const late = to !== undefined && end > to;
  return early || late ? { ...(early && item.windowStart !== undefined ? { from: item.windowStart } : {}), ...(late && item.windowEnd !== undefined ? { to: item.windowEnd } : {}) } : undefined;
}

/** The skills a work item requires, each once. */
const requiredOf = (item: ReadWork): string[] => [...new Set((item.details?.requiredSkills ?? []).map((one) => one.skill))];
/** A work item's territory, by its key; undefined when it has none. */
const territoryOf = (item: ReadWork): string | undefined => (item.details?.territory && "key" in item.details.territory ? item.details.territory.key : undefined);

/**
 * What a check of the work item on the resource would read and the read could not answer; undefined when everything
 * it reads is read. A rule's data counts only while that rule is on; what an excluded resource and a territory are
 * read from counts whatever the rules say, since those refuse whatever the rules say (AdapterManual.UnreadRefusal).
 */
function unreadStop(item: ReadWork, target: ReadResource, rules: PlacementRules): DropStop | undefined {
  const details = target.details;
  // No details: the record's own time zone can't be read, so no placement on it can be checked.
  if (!details) {
    return "resourceUnread";
  }
  const unread = item.unread ?? [];
  const mine = details.unread ?? [];
  if (unread.includes("excluded") || unread.includes("territory")) {
    return "workUnread";
  }
  if (mine.includes("territories") && territoryOf(item) !== undefined) {
    return "resourceUnread";
  }
  if (rules.skillMismatch !== "off") {
    if (unread.includes("requiredSkills")) {
      return "workUnread";
    }
    if (mine.includes("skills") && requiredOf(item).length > 0) {
      return "resourceUnread";
    }
  }
  if (mine.includes("availability") && (rules.workingHours !== "off" || rules.availability !== "off")) {
    return "resourceUnread";
  }
  return undefined;
}

/**
 * The check of a drop, the moment it is aimed. Cheapest first: what stops a drop whatever the rules (a save in
 * flight, a pin, facts that were not answered, what the mode lets a drag change), then what a check would read and
 * the read could not answer (never passed), then the shared check of the placement.
 */
export function checkDrop(input: DropInput): DropVerdict {
  const { item, mode, rules, target, worksInUsed } = input;
  if (input.saving === true) {
    return stopped("saving");
  }
  if (item.pinned === true) {
    return { findings: [{ check: "pinned", outcome: "block" }], kind: "block" };
  }
  if (!rules || worksInUsed === undefined) {
    return stopped("rulesUnread");
  }
  if (!target) {
    return stopped("noRow");
  }
  const had = { end: ms(item.end), start: ms(item.start) };
  const start = input.start?.getTime() ?? had.start;
  const end = input.end?.getTime() ?? had.end;
  if (start === undefined || end === undefined || end <= start) {
    return stopped("noTime");
  }
  if (movesOf(mode) === "row") {
    // The time is the record's: a work item with none has no place, and one with a time keeps it.
    if (had.start === undefined || had.end === undefined) {
      return stopped("noTime");
    }
    if (start !== had.start || end !== had.end) {
      return stopped("keepsTime");
    }
  } else {
    // The length is the record's: the time it holds now, or its own length where it holds none. A plan's Apply saves a
    // visit with its overhead on arrival inside its time, so the time held can be longer than the work's own length;
    // a change may keep either, and stretches the work to neither (Matt 2026-11-25: no card could be moved by hand).
    const lengths = [item.durationMinutes, had.start !== undefined && had.end !== undefined ? (had.end - had.start) / 60_000 : undefined]
      .filter((one): one is number => one !== undefined)
      .map((one) => Math.round(one));
    if (lengths.length > 0 && !lengths.includes(Math.round((end - start) / 60_000))) {
      return stopped("keepsLength");
    }
    const window = windowBroken(item, start, end);
    if (window) {
      // Outside its time window stops the drop whatever the rules. What else refuses the placement is said with it
      // (agent design, not ruled; seen 2026-12-10): a reason that holds at any time, such as a missing skill, is then
      // given at every time of a day, also at the times past the window, and the Roster grid's day check can tell it
      // as the day's one reason (gridTime.ts dayReasons). What a check can't read is not said here: the stop stands.
      const also = checkAt(item, target, rules, worksInUsed, start, end, input.others, input.trip);
      const blocking = also.stop === undefined && also.kind === "block" ? also.findings.filter((one) => one.check !== "outside_time_window") : [];
      return blocking.length > 0 ? { ...also, findings: blocking, kind: "block", stop: "outsideWindow", window } : { ...stopped("outsideWindow"), window };
    }
  }
  return checkAt(item, target, rules, worksInUsed, start, end, input.others, input.trip);
}

/**
 * A proposed placement of a run's plan, held to the same check as a drop (Chrona Data Wrangler, batch B3): the marks a
 * proposed card carries, live, as a manual drop's. What the mode lets a drag change is no part of it (the plan's own
 * placement is checked as it is, and one the board leaves out of a save is marked so already); what a rule reads and
 * the read could not answer is never passed. A solver that obeys the rules never answers `block`.
 */
export function checkProposed(input: { readonly item: ReadWork; readonly target: ReadResource; readonly rules: PlacementRules; readonly worksInUsed: boolean; readonly start: string; readonly end: string; readonly others: readonly OtherWork[] }): DropVerdict {
  const start = ms(input.start);
  const end = ms(input.end);
  if (start === undefined || end === undefined || end <= start) {
    return stopped("noTime");
  }
  return checkAt(input.item, input.target, input.rules, input.worksInUsed, start, end, input.others);
}

// ---------------------------------------------------------------- Assign anyway: what a planner can accept

/** The check of a trip that doesn't fit under the scheduler's Don't allow (AdapterManual.TravelDoesNotFit). */
export const TRAVEL_DOES_NOT_FIT = "travel_does_not_fit";

/**
 * The checks a planner can accept for a manual change (Assign anyway; Matt 2026-12-10: "workforce let's overrides
 * happend for manual drops which makes sense because of life's full of exceptions we need to allow for that",
 * "overlap can be overridden"), in the order they are answered: every check that can block a placement, and Travel
 * doesn't fit at Don't allow. Never pinned work (it is unpinned first) and never a check that could not be made. The
 * server's AdapterPlacement.Acceptable; both are held to cases/adapter/placement-accepted. Which checks: agent design,
 * not ruled.
 */
export const ACCEPTABLE = ["overlap", "skill_mismatch", "outside_working_hours", "no_room_for_break", "not_available", "excluded_resource", "doesnt_work_in", TRAVEL_DOES_NOT_FIT] as const;
export type Accepted = (typeof ACCEPTABLE)[number];

/** The checks that block and the planner did not accept, or can't: these refuse the change (AdapterPlacement.Unaccepted). */
export function unaccepted(blocks: readonly string[], accepted: readonly string[]): string[] {
  const taken = new Set(accepted.filter((check) => (ACCEPTABLE as readonly string[]).includes(check)));
  return blocks.filter((check) => !taken.has(check));
}

/**
 * Whether a planner can take a blocked drop anyway: nothing stopped it before the check (a save in flight, facts that
 * were not answered, what the mode lets a drag change, what a check can't read; outside its time window can be
 * taken), and every finding that blocks is one a planner can accept (pinned work is not).
 */
export function overridable(verdict: DropVerdict): boolean {
  if (verdict.kind !== "block" || (verdict.stop !== undefined && verdict.stop !== "outsideWindow")) {
    return false;
  }
  return unaccepted(verdict.findings.filter((one) => one.outcome === "block").map((one) => one.check), ACCEPTABLE).length === 0;
}

/**
 * How a row is shaded while work is dragged, from the row's verdict: nothing where the check lets the work through or
 * only warns; "againstRules" (the warning tone, "Against your rules") where it blocks and a planner can take the drop
 * anyway, as the drop's target and the drag line show it; "unavailable" (the red hatch, "Can't take this work") only
 * where no planner can take it: pinned work, a check that could not be made, what the mode keeps.
 */
export function rowShadeOf(verdict: DropVerdict): "againstRules" | "unavailable" | undefined {
  if (verdict.kind !== "block") {
    return undefined;
  }
  return overridable(verdict) ? "againstRules" : "unavailable";
}

/**
 * The checks a planner accepts by taking a drop anyway, in the check's order: the verdict's findings that block, and
 * the travel that doesn't fit under Don't allow. None for a drop no planner can take.
 */
export function acceptedOf(verdict: DropVerdict, travelBlocked: boolean): Accepted[] {
  if (verdict.kind === "block" && !overridable(verdict)) {
    return [];
  }
  const blocks = new Set<string>(verdict.findings.filter((one) => one.outcome === "block").map((one) => one.check));
  if (travelBlocked) {
    blocks.add(TRAVEL_DOES_NOT_FIT);
  }
  return ACCEPTABLE.filter((check) => blocks.has(check));
}

/**
 * The findings that pin a drop saved with a warning: the placements a run never makes itself, so only the pin keeps
 * the work there through the next Auto Schedule. Not available time (Matt 2026-12-10: "Not available should have a
 * warn"; on what a Warn drop does: "Pin it (Recommended)"), and the usual hours' break left no room at Outside working
 * hours: Warn (Matt 2026-12-11, asked "Should a Warn drop over a fixed break also pin the work, as a Not available
 * drop does?": "Pin it too"). The break's finding is one for both kinds of break, so work that leaves a floating break
 * no room is pinned too (Matt 2026-12-11, told it pins for both kinds of break, fixed and floating: "Land it, both kinds
 * (Recommended)"). No other rule pins at Warn: a run can itself return work that breaks
 * Missing skill or runs into overtime at Warn (agent design, not ruled).
 */
export const PINS_AT_WARN: readonly PlacementCheck[] = ["not_available", "no_room_for_break"];

/**
 * Whether a drop the check lets through with a warning is pinned by its save: one of PINS_AT_WARN warns. A drop that
 * is blocked is Assign anyway's, which pins by its own rule.
 */
export function pinsAtWarn(verdict: DropVerdict): boolean {
  return verdict.kind === "warn" && verdict.findings.some((one) => PINS_AT_WARN.includes(one.check) && one.outcome === "warn");
}

// ---------------------------------------------------------------- the mark of work that breaks a rule where it is

/**
 * Each work item the board holds on a resource, put to the same check where it is (Assign anyway stores nothing, so
 * the mark of work that breaks a rule is worked out from what the read answered, also after a reload; agent design,
 * not ruled). By the work item's id: its findings, the ones that block and the ones that warn, with what the reasons
 * name. A work item that breaks nothing has no entry. No read is made: a work item whose details are not read yet,
 * and one a check can't read something of, is not judged (no guess, AGENTS.md 0.1); neither is anything while the
 * rules are not read. That it is pinned or not ready is no finding here: each has its own mark. The trips are not
 * counted: Timeline's travel row marks a trip that doesn't fit.
 * One pass over the work to group it by resource, then each item against its own row's work.
 */
export function checkHeld(input: { readonly mode: PlanningMode; readonly rules: PlacementRules | undefined; readonly worksInUsed: boolean | undefined; readonly work: readonly ReadWork[]; readonly resources: ReadonlyMap<string, ReadResource> }): Map<string, DropVerdict> {
  const found = new Map<string, DropVerdict>();
  const { rules, worksInUsed } = input;
  if (!rules || worksInUsed === undefined) {
    return found;
  }
  const rows = new Map<string, { readonly item: ReadWork; readonly other: OtherWork; readonly start: number; readonly end: number }[]>();
  for (const item of input.work) {
    const start = ms(item.start);
    const end = ms(item.end);
    if (item.resource === undefined || item.resourceLeftOut === true || item.start === undefined || item.end === undefined || start === undefined || end === undefined || end <= start) {
      continue;
    }
    const row = recordId(item.resource);
    const held = rows.get(row) ?? [];
    held.push({ end, item, other: { end: item.end, id: item.id, start: item.start }, start });
    rows.set(row, held);
  }
  for (const [row, held] of rows) {
    const target = input.resources.get(row);
    if (!target) {
      continue;
    }
    for (const one of held) {
      if (input.mode !== "none" && one.item.detailed !== true) {
        continue;
      }
      const others = held.filter((other) => other !== one).map((other) => other.other);
      const { pinned: _pinned, ...unpinned } = one.item;
      const verdict = checkAt(unpinned, target, rules, worksInUsed, one.start, one.end, others, undefined, true);
      const findings = verdict.findings.filter((finding) => finding.check !== "not_ready");
      if (verdict.stop === undefined && findings.length > 0) {
        found.set(one.item.id, { ...verdict, findings, kind: verdictOf(findings) });
      }
    }
  }
  return found;
}

/**
 * Which marks of work held against a rule the legend explains: only the ones a card shows. `held` is what the
 * records' own check found, `said` the work items that still carry the Assign anyway dialog's words (the mark of a
 * rule at Don't allow). `covered` names a card whose own mark stands before either (a proposed change, a conflict of
 * the plan, work under way, a place no road reaches, a change being saved), so the legend never explains a mark that
 * no card carries (agent design, not ruled).
 */
export function heldLegendOf(held: ReadonlyMap<string, DropVerdict>, said: Iterable<string>, covered: (id: string) => boolean): { readonly notAllowed: boolean; readonly warned: boolean } {
  const shown = [...held].filter(([id]) => !covered(id)).map(([, verdict]) => verdict.kind);
  return { notAllowed: shown.includes("block") || [...said].some((id) => !covered(id)), warned: shown.includes("warn") };
}

/**
 * The reasons the Assign anyway dialog showed, by work item, after the board's records or its saves changed. Matt
 * 2026-12-20, asked on a card what review should show of the mark: "Show it in review, as saved (Recommended)", the
 * option that clears the session mark on each read. A work item keeps the dialog's words only while its save is
 * shown (`shown`) or, in a mode that plans, until its details are read, the moment the records' own check judges it
 * (checkHeld); with no blink between the two (agent design, not ruled). One the read no longer holds, or holds on no
 * resource, has no card to mark. The same map when nothing leaves.
 */
export function anywayStill(said: ReadonlyMap<string, readonly string[]>, shown: ReadonlyMap<string, unknown>, records: ReadonlyMap<string, Pick<ReadWork, "detailed" | "resource">>, mode: PlanningMode): ReadonlyMap<string, readonly string[]> {
  const kept = [...said].filter(([id]) => {
    if (shown.has(id)) {
      return true;
    }
    const record = records.get(id);
    return record?.resource !== undefined && mode !== "none" && record.detailed !== true;
  });
  return kept.length === said.size ? said : new Map(kept);
}

/** The warnings on the cards without the ones of `ids`: the records' own check says them from here on. The same map when none is held. */
export function warnedWithout(warned: ReadonlyMap<string, readonly PlacementCheck[]>, ids: readonly string[]): ReadonlyMap<string, readonly PlacementCheck[]> {
  return ids.some((id) => warned.has(id)) ? new Map([...warned].filter(([id]) => !ids.includes(id))) : warned;
}

/** What a check reads that the read could not answer stops it; else the shared check of the placement. With `every`, every finding is kept, not only the ones that decide. */
function checkAt(item: ReadWork, target: ReadResource, rules: PlacementRules, worksInUsed: boolean, start: number, end: number, others: readonly OtherWork[], trip?: Pick<PlacementWork, "travelSeconds" | "homeSeconds">, every = false): DropVerdict {
  const unreadPart = unreadStop(item, target, rules);
  const details = target.details;
  if (unreadPart || !details) {
    return stopped(unreadPart ?? "resourceUnread");
  }
  const required = requiredOf(item);
  const territory = territoryOf(item);
  const findings = checkPlacement({
    end: stamp(new Date(end)),
    resource: { ...details, otherWork: others, ...(target.status === "notReady" ? { notReady: true } : {}) },
    rules,
    start: stamp(new Date(start)),
    work: {
      excluded: (item.details?.excluded ?? []).map((one) => one.id),
      notReady: item.status === "notReady",
      // A drop of a pinned work item stops before this (checkDrop); a proposed placement of one is checked here.
      ...(item.pinned === true ? { pinned: true } : {}),
      requiredSkills: required,
      ...(territory === undefined ? {} : { territory }),
      ...(item.windowStart === undefined ? {} : { windowStart: item.windowStart }),
      ...(item.windowEnd === undefined ? {} : { windowEnd: item.windowEnd }),
      ...trip,
    },
    worksInUsed,
  });
  const kind = verdictOf(findings);
  // What pins at Warn (Not available, no room for the break) is kept beside what blocks: Assign anyway then lists it
  // with the reasons it accepts, and no second notice says it after the save (agent design, not ruled).
  const deciding = kind === "block" && !every ? findings.filter((one) => one.outcome === "block" || PINS_AT_WARN.includes(one.check)) : findings;
  // What the reasons name: the work it overlaps, and which part of working hours it meets.
  const clash = deciding.some((one) => one.check === "overlap")
    ? findOverlap(
        others.map((other) => ({ end: new Date(other.end), other, start: new Date(other.start) })).sort((one, next) => one.start.getTime() - next.start.getTime()),
        { end: new Date(end), start: new Date(start) },
      )?.other
    : undefined;
  const hours = deciding.some((one) => one.check === "outside_working_hours") && details.workingHours ? hoursReasonOf(details.workingHours, stamp(new Date(start)), stamp(new Date(end)), rules) : undefined;
  // And the facts the other reasons say: the window's side, the skills not held then, the territory's name.
  const has = (check: PlacementCheck): boolean => deciding.some((one) => one.check === check);
  const window = has("outside_time_window") ? windowBroken(item, start, end) : undefined;
  const missingSkills = has("skill_mismatch") ? required.filter((skill) => !holds(details, skill, start, end)) : [];
  const named = item.details?.territory;
  const territoryName = (has("not_works_in") || has("doesnt_work_in")) && named && "name" in named ? named.name : undefined;
  return {
    findings: deciding,
    kind,
    ...(clash ? { clash } : {}),
    ...(hours ? { hours } : {}),
    ...(window ? { window } : {}),
    ...(missingSkills.length > 0 ? { missingSkills } : {}),
    ...(territoryName === undefined ? {} : { territory: territoryName }),
  };
}

/**
 * Whether a row takes the work item at all, whatever the time: what stops a drop on it before a time is aimed (a
 * save in flight, a pin, facts that were not answered, what a check reads that can't be read) and the two findings
 * that block at any time (an excluded resource, a territory the resource doesn't work in). The board marks such a row
 * as not offered while the work item is dragged. A row this allows can still refuse a time (checkDrop).
 */
export function checkRow(input: Omit<DropInput, "start" | "end" | "others">): DropVerdict {
  const { item, rules, target, worksInUsed } = input;
  if (input.saving === true) {
    return stopped("saving");
  }
  if (item.pinned === true) {
    return { findings: [{ check: "pinned", outcome: "block" }], kind: "block" };
  }
  if (!rules || worksInUsed === undefined) {
    return stopped("rulesUnread");
  }
  if (!target) {
    return stopped("noRow");
  }
  const unread = unreadStop(item, target, rules);
  if (unread) {
    return stopped(unread);
  }
  const territory = territoryOf(item);
  const findings: PlacementFinding[] = [];
  if ((item.details?.excluded ?? []).some((one) => same(one.id, target.id))) {
    findings.push({ check: "excluded_resource", outcome: "block" });
  }
  const named = item.details?.territory;
  const outside = territory !== undefined && (target.details?.doesntWorkIn ?? []).includes(territory);
  if (outside) {
    findings.push({ check: "doesnt_work_in", outcome: "block" });
  }
  return { findings, kind: findings.length > 0 ? "block" : "allow", ...(outside && named && "name" in named ? { territory: named.name } : {}) };
}

// ---------------------------------------------------------------- a verdict in the planner's words

export type DropWords = Pick<
  BoardWords,
  | "sbDropOverlap"
  | "sbDropOverlapWith"
  | "sbRuleMissingSkill"
  | "sbDropOutsideHours"
  | "sbDropOvertime"
  | "sbDropPastOvertime"
  | "sbDropBeforeHours"
  | "sbDropNoBreakRoom"
  | "sbDropNotAvailable"
  | "sbRuleExcluded"
  | "sbDropDoesntWorkIn"
  | "sbRuleTerritory"
  | "sbDropOutsideWindow"
  | "sbDropWindowFrom"
  | "sbDropWindowTo"
  | "sbDropMissingSkill"
  | "sbDropMissingSkills"
  | "sbDropTerritoryNamed"
  | "sbDropDoesntWorkInNamed"
  | "sbDropPinned"
  | "sbDropNotReady"
  | "sbDropToFix"
  | "sbDropReasons"
  | "sbDropKeepsTime"
  | "sbDropKeepsLength"
  | "sbDropNoTime"
  | "sbDropUnreadWork"
  | "sbDropUnreadResource"
  | "sbDropSaving"
  | "sbEditOffRules"
>;

const CHECK_WORDS: Readonly<Record<PlacementCheck, keyof DropWords>> = {
  doesnt_work_in: "sbDropDoesntWorkIn",
  excluded_resource: "sbRuleExcluded",
  no_room_for_break: "sbDropNoBreakRoom",
  not_available: "sbDropNotAvailable",
  not_ready: "sbDropNotReady",
  not_works_in: "sbRuleTerritory",
  outside_time_window: "sbDropOutsideWindow",
  outside_working_hours: "sbDropOutsideHours",
  overlap: "sbDropOverlap",
  pinned: "sbDropPinned",
  skill_mismatch: "sbRuleMissingSkill",
};

const STOP_WORDS: Readonly<Record<DropStop, keyof DropWords>> = {
  keepsLength: "sbDropKeepsLength",
  keepsTime: "sbDropKeepsTime",
  noRow: "sbDropUnreadResource",
  noTime: "sbDropNoTime",
  outsideWindow: "sbDropOutsideWindow",
  resourceUnread: "sbDropUnreadResource",
  rulesUnread: "sbEditOffRules",
  saving: "sbDropSaving",
  workUnread: "sbDropUnreadWork",
};

export const isCheck = (value: string): value is PlacementCheck => (PLACEMENT_CHECKS as readonly string[]).includes(value);

/** One finding of the check, as a short reason. */
export const sayCheck = (check: PlacementCheck, words: DropWords): string => words[CHECK_WORDS[check]];

/** The words of a length: the board's own for under an hour, the scheduler's hours and minutes for the rest. */
export interface LengthWords {
  readonly sbMinutes: string;
  readonly hoverHours: string;
  readonly hoverHoursMinutes: string;
}

/** A length in whole minutes, as a reason says it: "30 min", "1 h", "1 h 30 min", never broken across lines. */
export function sayLength(minutes: number, words: LengthWords): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  const said = hours === 0 ? fill(words.sbMinutes, { minutes: String(rest) }) : rest === 0 ? fill(words.hoverHours, { hours: String(hours) }) : fill(words.hoverHoursMinutes, { hours: String(hours), minutes: String(rest) });
  return said.replace(/ /g, "\u00a0");
}

/**
 * What the board says of the details a verdict carries: a length (the overtime and Overtime up to), a work item by its
 * label (undefined when it holds none), and the times of other work on the board's clock.
 */
export interface DropSay {
  readonly length: (minutes: number) => string;
  readonly work: (id: string) => string | undefined;
  readonly times: (span: PlacementSpan) => string;
  /**
   * An instant as a day and a time on the scheduler's clock ("Wed 9 Dec 17:00"), as the card's Time window row writes
   * it; undefined when the board has no clock to write it on. `side`: the instant is a side of a time window, which at
   * midnight is said by a day alone (dayOfMoment).
   */
  readonly moment: (instant: string, side?: MomentSide) => string | undefined;
}

/** The side of a time window a moment is: when it opens, or when it closes. */
export type MomentSide = "opens" | "closes";

/**
 * The day that says a time window's side at midnight, with no time (agent design, not ruled; seen 2026-12-10: a
 * window to the end of Fri 11 Dec read "Must end by Sat 12 Dec 12am"): the day it opens on ("Can't start before
 * Fri 20 Nov"), and the last day it may run on, which is the day before the midnight it closes at ("Must end by
 * Fri 11 Dec"). Undefined at any other time, and for a moment that is no side of a window: those are said by day and
 * time. `shown` is a display date (the scheduler's wall clock in its local fields), and so is the day returned.
 */
export function dayOfMoment(shown: Date, side: MomentSide | undefined): Date | undefined {
  if (side === undefined || shown.getHours() !== 0 || shown.getMinutes() !== 0 || shown.getSeconds() !== 0 || shown.getMilliseconds() !== 0) {
    return undefined;
  }
  return new Date(shown.getFullYear(), shown.getMonth(), shown.getDate() - (side === "closes" ? 1 : 0));
}

/**
 * The times of other work on the scheduler's clock in the board's hour format, as the bar and the side list write them
 * ("09:00-11:00", "9am-11am"), so an overlap's reason reads like the work it names. The two times join with a
 * non-breaking hyphen (U+2011): a range inside a reason or a drag card never breaks over two lines (ui-gate round 5,
 * finding 3).
 */
export function sayTimes(span: PlacementSpan, zone: string, hourFormat: HourFormat): string {
  return formatClockRange(toDisplayZone(new Date(span.start), zone), toDisplayZone(new Date(span.end), zone), hourFormat, "‑");
}

/**
 * A resource's own non-working time over the dates shown, as its row shades it while work is dragged: every stretch of
 * `window` (on the scheduler's clock) outside its working hours read for the placement check, so a planner sees where
 * its working day ends and overtime begins. Working hours that overlap or touch read as one stretch.
 */
export function nonWorkingOf(resourceId: string, hours: readonly PlacementSpan[], window: { readonly start: Date; readonly end: Date }, zone: string, label: string): readonly RowDecoration[] {
  const end = window.end.getTime();
  const spans = hours
    .map((span) => [toDisplayZone(new Date(span.start), zone).getTime(), toDisplayZone(new Date(span.end), zone).getTime()] as const)
    .filter(([from, to]) => to > from)
    .sort((one, other) => one[0] - other[0]);
  const shaded: RowDecoration[] = [];
  const shade = (from: number, to: number): void => {
    if (to > from) {
      shaded.push({ end: new Date(to), kind: "nonWorking", label, resourceId, start: new Date(from) });
    }
  };
  let cursor = window.start.getTime();
  for (const [from, to] of spans) {
    shade(cursor, Math.min(from, end));
    cursor = Math.max(cursor, to);
  }
  shade(cursor, end);
  return shaded;
}

/**
 * A resource's own not-available time (leave, training) over the dates shown, as its row draws it at rest, so a
 * planner sees why a drop there is not offered before dragging. It is drawn from what the drop is checked against and
 * by the same rule (checkPlacement, "not_available"): the spans of the resource's `details`, while Not available is not
 * Off. At Off a drop there is not stopped, and nothing is drawn; so too while the rules or the details are not read.
 * Each span is cut to `window` (on the scheduler's clock); `say` words a span as read, for its tooltip.
 */
export function notAvailableOf(
  resourceId: string,
  details: Pick<PlacementResource, "notAvailable"> | undefined,
  rules: Pick<PlacementRules, "availability"> | undefined,
  window: { readonly start: Date; readonly end: Date },
  zone: string,
  say: (span: PlacementSpan) => string,
): readonly RowDecoration[] {
  if (rules === undefined || rules.availability === "off") {
    return [];
  }
  return (details?.notAvailable ?? []).flatMap((span): RowDecoration[] => {
    const start = Math.max(toDisplayZone(new Date(span.start), zone).getTime(), window.start.getTime());
    const end = Math.min(toDisplayZone(new Date(span.end), zone).getTime(), window.end.getTime());
    return end > start ? [{ end: new Date(end), kind: "notAvailable", label: say(span), resourceId, start: new Date(start) }] : [];
  });
}

/**
 * The Roster grid's marks of one resource's day from the spans its row draws: each where the day's time puts it. A
 * mark over the whole day carries `caption`, the word an empty cell shows.
 */
export function dayMarksOf(spans: readonly RowDecoration[], resourceId: string, day: { readonly start: Date; readonly end: Date }, caption: string): readonly RosterDayMark[] {
  const from = day.start.getTime();
  const length = day.end.getTime() - from;
  return spans.flatMap((span): RosterDayMark[] => {
    const start = Math.max(span.start.getTime(), from);
    const end = Math.min(span.end.getTime(), from + length);
    const whole = start <= from && end >= from + length;
    return span.resourceId === resourceId && end > start ? [{ ...(whole ? { caption } : {}), from: (start - from) / length, kind: span.kind, label: span.label ?? "", to: (end - from) / length }] : [];
  });
}

/** Outside working hours at Warn, by the part it meets (HoursReason). */
export function sayHours(hours: HoursReason, words: DropWords, say: Pick<DropSay, "length">): string {
  switch (hours.kind) {
    case "overtime":
      return fill(words.sbDropOvertime, { amount: say.length(hours.minutes) });
    case "pastOvertime":
      return fill(words.sbDropPastOvertime, { amount: say.length(hours.minutes) });
    default:
      return words.sbDropBeforeHours;
  }
}

/**
 * Outside its time window, by the sides the placement breaks, each with its moment: "Can't start before Wed 9 Dec 13:00",
 * "Must end by Wed 9 Dec 17:00"; a side at midnight by its day alone (dayOfMoment): "Must end by Wed 9 Dec" for a
 * window to the end of that day. Undefined when the verdict or `say` carries none.
 */
function sayWindow(verdict: Pick<DropVerdict, "window">, words: DropWords, say: DropSay | undefined): readonly string[] | undefined {
  const from = verdict.window?.from === undefined ? undefined : say?.moment(verdict.window.from, "opens");
  const to = verdict.window?.to === undefined ? undefined : say?.moment(verdict.window.to, "closes");
  const said = [...(from === undefined ? [] : [fill(words.sbDropWindowFrom, { time: from })]), ...(to === undefined ? [] : [fill(words.sbDropWindowTo, { time: to })])];
  return said.length > 0 ? said : undefined;
}

/**
 * One finding of a verdict, with the facts the verdict and `say` carry: the work it overlaps by its label and times,
 * the part of working hours it meets, the side of its time window with its moment, the skills not held, the
 * territory by its name. A finding whose facts the verdict does not carry is said as the rule alone.
 */
function sayFinding(check: PlacementCheck, verdict: Pick<DropVerdict, "clash" | "hours" | "window" | "missingSkills" | "territory">, words: DropWords, say: DropSay | undefined): readonly string[] {
  return sayFindingLines(check, verdict, words, say) ?? [sayCheck(check, words)];
}

function sayFindingLines(check: PlacementCheck, verdict: Pick<DropVerdict, "clash" | "hours" | "window" | "missingSkills" | "territory">, words: DropWords, say: DropSay | undefined): readonly string[] | undefined {
  if (check === "outside_time_window") {
    return sayWindow(verdict, words, say);
  }
  if (check === "skill_mismatch" && verdict.missingSkills && verdict.missingSkills.length > 0) {
    return [fill(verdict.missingSkills.length === 1 ? words.sbDropMissingSkill : words.sbDropMissingSkills, { skills: verdict.missingSkills.join(", ") })];
  }
  if (verdict.territory !== undefined && (check === "not_works_in" || check === "doesnt_work_in")) {
    return [fill(check === "not_works_in" ? words.sbDropTerritoryNamed : words.sbDropDoesntWorkInNamed, { territory: verdict.territory })];
  }
  const one = sayFindingLine(check, verdict, words, say);
  return one === undefined ? undefined : [one];
}

function sayFindingLine(check: PlacementCheck, verdict: Pick<DropVerdict, "clash" | "hours">, words: DropWords, say: DropSay | undefined): string | undefined {
  if (say && check === "overlap" && verdict.clash) {
    const name = verdict.clash.id === undefined ? undefined : say.work(verdict.clash.id);
    if (name !== undefined) {
      return fill(words.sbDropOverlapWith, { name, time: say.times(verdict.clash) });
    }
  }
  if (say && check === "outside_working_hours" && verdict.hours) {
    return sayHours(verdict.hours, words, say);
  }
  return undefined;
}

/**
 * Each reason of a verdict, in the check's order; none for a drop that breaks nothing. `toFix` are the flags the side
 * list and the resource's name show for a work item or a resource that is not ready (boardCauses.ts): that finding is
 * said as what to fix, one reason for each flag. Without flags (none was read for the dates shown) it is said whole.
 * With `say`, an overlap names the work it overlaps ("Overlaps WO-1012, 09:00-11:00") and Outside working hours at
 * Warn says its part ("1 h overtime", "Runs past 4 h overtime", "Starts before working hours"; ui-gate 2026-11-19).
 * A reason says the facts the verdict carries (DropVerdict.window, missingSkills, territory; Matt 2026-12-10).
 */
export function sayVerdict(verdict: DropVerdict, words: DropWords, toFix: readonly string[] = [], say?: DropSay): readonly string[] {
  // A stop is said first; only Outside its time window carries findings with it (checkDrop).
  const stop = verdict.stop === undefined ? [] : ((verdict.stop === "outsideWindow" ? sayWindow(verdict, words, say) : undefined) ?? [words[STOP_WORDS[verdict.stop]]]);
  return [...stop, ...sayFindings(verdict, words, toFix, say)];
}

function sayFindings(verdict: DropVerdict, words: DropWords, toFix: readonly string[], say: DropSay | undefined): readonly string[] {
  return verdict.findings.flatMap((one) => (one.check === "not_ready" && toFix.length > 0 ? toFix.map((what) => fill(words.sbDropToFix, { what })) : sayFinding(one.check, verdict, words, say)));
}

/**
 * The verdict of the warnings a saved change answered for one work record, with the part of working hours it meets:
 * the server answers which rule warns, and the board tells overtime by its amount from the resource's working hours
 * as the board read them and the placement the warning names. Without those hours the rule's own reason stands.
 */
export function savedVerdict(warnings: readonly ManualWarning[], work: string, rules: PlacementRules | undefined, workingHours: readonly PlacementSpan[] | undefined): DropVerdict {
  const mine = warnings.filter((one) => same(one.work, work));
  const hoursWarning = mine.find((one) => one.check === "outside_working_hours");
  const hours = hoursWarning && rules && workingHours ? hoursReasonOf(workingHours, hoursWarning.start, hoursWarning.end, rules) : undefined;
  return { findings: mine.map((one) => ({ check: one.check, outcome: "warn" as const })), kind: mine.length > 0 ? "warn" : "allow", ...(hours ? { hours } : {}) };
}

/** A reason as the board writes it: starting with a capital letter. */
const capital = (reason: string, locale: string | undefined): string => reason.charAt(0).toLocaleUpperCase(locale) + reason.slice(1);

/**
 * Whether a refused placement's time is itself outside when the work may be done there, whatever else the resource
 * holds (ChangeVerdict.outsideTime; agent design, not ruled): outside its time window, or outside working hours.
 */
export function isOutsideTime(verdict: DropVerdict): boolean {
  return verdict.kind === "block" && (verdict.stop === "outsideWindow" || verdict.findings.some((one) => one.outcome === "block" && (one.check === "outside_working_hours" || one.check === "outside_time_window")));
}

/**
 * An overlap's reason that names the work it overlaps, by the rule's own reason (ChangeVerdict.reasonsInGeneral;
 * agent design, not ruled), each as `joinedReasons` writes it. Undefined when the verdict says no overlap by a name.
 */
export function overlapInGeneral(verdict: DropVerdict, words: DropWords, say: DropSay | undefined, locale?: string): Readonly<Record<string, string>> | undefined {
  const named = verdict.findings.some((one) => one.check === "overlap") ? sayFindingLine("overlap", verdict, words, say) : undefined;
  return named === undefined || named === words.sbDropOverlap ? undefined : { [capital(named, locale)]: capital(words.sbDropOverlap, locale) };
}

/** The reasons of a verdict one by one, as `joinReasons` writes each: starting with a capital letter. */
export function joinedReasons(reasons: readonly string[], locale?: string): readonly string[] {
  return reasons.map((reason) => capital(reason, locale));
}

/** The reasons of a verdict or a refusal in one line, each starting with a capital letter, joined as the language joins them. */
export function joinReasons(reasons: readonly string[], words: Pick<DropWords, "sbDropReasons">, locale?: string): string {
  return reasons.map((reason) => capital(reason, locale)).reduce((line, reason) => (line === "" ? reason : fill(words.sbDropReasons, { reason, reasons: line })), "");
}

// ---------------------------------------------------------------- the request and its answer

/** One work record a planner changes by hand, and what the change sets (ManualChange of packages/chrona-contracts). */
export interface ManualChange {
  readonly work: string;
  /** The row's version as the board read it. */
  readonly version: string;
  readonly resource?: string;
  readonly clearResource?: true;
  readonly start?: string;
  readonly end?: string;
  readonly pinned?: boolean;
  /** Assign anyway: the checks the planner accepted for this placement (ACCEPTABLE), in the check's order. */
  readonly accepted?: readonly Accepted[];
}

/** What a change sets of a work item. */
export interface ChangeTo {
  /** The new resource's record id. */
  readonly resource?: string;
  /** Unschedule: the assignment is cleared, the dates stay. */
  readonly clear?: true;
  /** A new start and end: both, where the mode moves the start. */
  readonly start?: Date;
  readonly end?: Date;
  readonly pinned?: boolean;
  /** Assign anyway: the checks the planner accepted. Sent only with a change that places the work item. */
  readonly accepted?: readonly Accepted[];
}

const recordId = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

/**
 * The change of one work item, with the row version the board read. Undefined when the read answered no version for
 * it: the board can't say which row it changes, so it sends nothing. Only what differs from the record is set.
 */
export function changeOf(item: ReadWork, to: ChangeTo): ManualChange | undefined {
  if (item.version === undefined) {
    return undefined;
  }
  const resource = to.resource !== undefined && (item.resource === undefined || !same(item.resource, to.resource)) ? recordId(to.resource) : undefined;
  const timed = to.start !== undefined && to.end !== undefined && (ms(item.start) !== to.start.getTime() || ms(item.end) !== to.end.getTime());
  const accepted = to.clear !== true && (resource !== undefined || timed) ? ACCEPTABLE.filter((check) => (to.accepted ?? []).includes(check)) : [];
  return {
    ...(accepted.length > 0 ? { accepted } : {}),
    ...(to.clear === true ? { clearResource: true as const } : {}),
    ...(timed && to.start && to.end ? { end: stamp(to.end), start: stamp(to.start) } : {}),
    ...(to.pinned === undefined ? {} : { pinned: to.pinned }),
    ...(resource === undefined ? {} : { resource }),
    version: item.version,
    work: recordId(item.id),
  };
}

/** Whether a change sets anything: one that sets nothing is not sent. */
export const changes = (change: ManualChange): boolean => change.resource !== undefined || change.clearResource === true || change.start !== undefined || change.pinned !== undefined;

/** One record's travel as a save writes it (brief S17, slice 1): the document as the column will hold it, or none to empty it. */
export interface ManualTravel {
  readonly work: string;
  readonly version: string;
  readonly travel?: string;
}

/** The most travel rows of one save: five for each change, 250 in all (chr_AdapterApply's bounds). */
export const TRAVEL_PER_CHANGE = 5;
export const MOST_TRAVEL = 250;

/**
 * A manual save's request: its changes and, with travel, the documents the save writes. Update travel sends travel
 * alone (no change).
 */
export function manualRequest(operationId: string, sent: readonly ManualChange[], travel: readonly ManualTravel[] = []): { readonly operationId: string; readonly changes?: readonly ManualChange[]; readonly travel?: readonly ManualTravel[] } {
  if ((sent.length < 1 && travel.length < 1) || sent.length > MOST_CHANGES) {
    throw new Error(`A manual save holds 1 to ${MOST_CHANGES} work records.`);
  }
  const most = sent.length === 0 ? MOST_TRAVEL : Math.min(MOST_TRAVEL, sent.length * TRAVEL_PER_CHANGE);
  if (travel.length > most) {
    throw new Error(`A manual save writes the travel of at most ${most} work records.`);
  }
  return { ...(sent.length > 0 ? { changes: sent } : {}), operationId, ...(travel.length > 0 ? { travel } : {}) };
}

/** What a saved change breaks that only warns (ManualWarning). */
export interface ManualWarning {
  readonly work: string;
  readonly resource: string;
  readonly start: string;
  readonly end: string;
  readonly check: PlacementCheck;
}

export interface ManualSaved {
  /** The work records written, in the order written. */
  readonly records: readonly string[];
  readonly warnings: readonly ManualWarning[];
  /** Each written record's row version after the save, in the order of `records`; absent where the answer gives none. */
  readonly versions?: readonly string[];
}

const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";

/** A saved answer, read strictly; undefined when it is not one. */
function savedOf(body: Record<string, unknown>, operationId: string): ManualSaved | undefined {
  if (body.status !== "saved" || body.operationId !== operationId || !Array.isArray(body.records) || !body.records.every(text) || body.count !== body.records.length) {
    return undefined;
  }
  const warnings: ManualWarning[] = [];
  if (body.warnings !== undefined) {
    if (!Array.isArray(body.warnings)) {
      return undefined;
    }
    for (const one of body.warnings as Partial<Record<keyof ManualWarning, unknown>>[]) {
      if (!one || !text(one.work) || !text(one.resource) || !text(one.start) || !text(one.end) || !text(one.check) || !isCheck(one.check)) {
        return undefined;
      }
      warnings.push({ check: one.check, end: one.end, resource: one.resource, start: one.start, work: one.work });
    }
  }
  if (body.versions !== undefined) {
    // One version for each record written, in its order: else the next drag could send a version the save moved.
    if (!Array.isArray(body.versions) || body.versions.length !== body.records.length || !body.versions.every((one) => typeof one === "string" && /^\d+$/.test(one))) {
      return undefined;
    }
    return { records: body.records, versions: body.versions as string[], warnings };
  }
  return { records: body.records, warnings };
}

async function ask(call: ActionCall, schedulerId: string, request: unknown): Promise<Asked<Record<string, unknown>>> {
  const answer = await call({ name: APPLY_ACTION, parameters: { CalendarId: schedulerId.replace(/[{}]/g, ""), RequestJson: JSON.stringify(request) } });
  if (!answer.ok) {
    return { ok: false, refusal: refusalOf(answer) };
  }
  const body = bodyOf(answer);
  return body ? { ok: true, value: body } : { ok: false, refusal: unreadable("The answer holds no result.") };
}

/** Saves the changes in one call: checked, locked, written and recorded together, or not at all. */
export async function saveManual(call: ActionCall, schedulerId: string, operationId: string, sent: readonly ManualChange[], travel: readonly ManualTravel[] = []): Promise<Asked<ManualSaved>> {
  const answer = await ask(call, schedulerId, manualRequest(operationId, sent, travel));
  if (!answer.ok) {
    return answer;
  }
  const saved = savedOf(answer.value, operationId);
  return saved ? { ok: true, value: saved } : { ok: false, refusal: unreadable("The answer is not a save's result.") };
}

/** What a receipt's read says of a manual save: saved, nothing written (a refused call leaves no receipt), or not known. */
export type ReceiptSaid = { readonly kind: "saved"; readonly saved: ManualSaved } | { readonly kind: "notSaved" } | { readonly kind: "unknown"; readonly refusal: RunRefusal };

/**
 * After a save with no answer: what its receipt holds. It writes nothing, and no save is sent again. A refused call
 * leaves no receipt, which the server says as `prerequisite_missing` with `receipt: false`: nothing was saved.
 */
export async function readManualReceipt(call: ActionCall, schedulerId: string, operationId: string): Promise<ReceiptSaid> {
  const answer = await ask(call, schedulerId, { operationId, read: true });
  if (answer.ok) {
    const saved = savedOf(answer.value, operationId);
    return saved ? { kind: "saved", saved } : { kind: "unknown", refusal: unreadable("The receipt is not a manual save's.") };
  }
  if (answer.refusal.adapter && answer.refusal.code === "prerequisite_missing" && answer.refusal.parameters.receipt === "false") {
    return { kind: "notSaved" };
  }
  return { kind: "unknown", refusal: answer.refusal };
}

/** Whether a refusal is no answer of the adapter at all: the call ended with no result the board can trust. */
export const noAnswer = (refusal: RunRefusal): boolean => !refusal.adapter;

// ---------------------------------------------------------------- what the board shows of a save

/** Where a work item is drawn while its change is saved: what the change sets, on its record. */
export interface ShownChange {
  /** The new resource's id; null for an Unschedule; undefined when the change sets none. */
  readonly resource?: string | null;
  readonly start?: string;
  readonly end?: string;
  readonly pinned?: boolean;
  /** "saving": the call is in flight. "saved": the server confirmed it, and the board reads its work again. */
  readonly state: "saving" | "saved";
}

/** A change as the card shows it while the call is in flight. */
export function shownChange(change: ManualChange): ShownChange {
  return {
    ...(change.clearResource === true ? { resource: null } : change.resource !== undefined ? { resource: change.resource } : {}),
    ...(change.start !== undefined && change.end !== undefined ? { end: change.end, start: change.start } : {}),
    ...(change.pinned === undefined ? {} : { pinned: change.pinned }),
    state: "saving",
  };
}

/**
 * The cards of a call once it has its answer. Saved: each stays where the change put it, as saved, until the board
 * has read its work again (the row's version moved, so it takes no other change before). Not saved: each is back
 * where its record holds it.
 */
export function shownAfter(shown: ReadonlyMap<string, ShownChange>, ids: readonly string[], saved: boolean): Map<string, ShownChange> {
  const next = new Map(shown);
  for (const id of ids) {
    const one = next.get(id);
    if (one && saved) {
      next.set(id, { ...one, state: "saved" });
    } else {
      next.delete(id);
    }
  }
  return next;
}

/** The board read its work again: the cards of saved changes are the records' own. A change still in flight stays. */
export function shownSettled(shown: ReadonlyMap<string, ShownChange>): ReadonlyMap<string, ShownChange> {
  return [...shown.values()].some((one) => one.state === "saved") ? new Map([...shown].filter(([, one]) => one.state !== "saved")) : shown;
}

/** Whether a change moves its work item: to another resource, to none, or to another time. Only a pin, it does not. */
export const movesItem = (change: ManualChange): boolean => change.resource !== undefined || change.clearResource === true || change.start !== undefined;

/** A saved change's result at its card: `text` beside the card, `timed` with the time when the card is out of view. */
export interface SavedSaid {
  readonly text: string;
  readonly timed: string;
}

/**
 * What a confirmed save did, in the planner's words. `name` is the work item's; `resource` the name of the resource
 * it is on after the change, `when` its start after the change, as said to the planner. A change that moves the work
 * item (to another resource, or to another time on its own row) says where it now is; only a change that is a pin or
 * an unpin and nothing else says so: a move writes no pin. Several changes say how many.
 */
export function saySaved(changes: readonly ManualChange[], at: { readonly name: string; readonly resource: string; readonly when?: string }, words: BoardWords, numberOf: (count: number) => string = String): SavedSaid | undefined {
  const [first] = changes;
  if (!first) {
    return undefined;
  }
  const timed = (text: string): SavedSaid => ({ text, timed: at.when === undefined ? text : fill(words.sbResultAt, { result: text, when: at.when }) });
  if (changes.length > 1) {
    return timed(fill(words.sbResultSavedMany, { count: numberOf(changes.length) }));
  }
  if (first.clearResource === true) {
    return timed(fill(words.sbResultUnscheduled, { name: at.name }));
  }
  if (movesItem(first) && at.when !== undefined) {
    const text = fill(words.sbResultSavedTo, { name: at.name, resource: at.resource, when: at.when });
    return { text, timed: text };
  }
  if (!movesItem(first) && first.pinned !== undefined) {
    return timed(fill(first.pinned ? words.sbResultPinned : words.sbResultUnpinned, { name: at.name }));
  }
  return undefined;
}

/**
 * What the saved notice says of the next Auto Schedule after a drop at Warn that pins (PINS_AT_WARN; Matt 2026-12-10,
 * 2026-12-11: "Pin it too"), which no dialog said before the save. One change, where the answer warns of it: pinned by
 * the save, or maybe moved where the setup maps no Pinned field. Several changes: how many of them the save pinned, of how many it saved.
 * Nothing after Assign anyway (its dialog said it), and nothing in a scheduler planned by hand, which has no run.
 */
export function sayWarnPin(
  changes: readonly ManualChange[],
  warnings: readonly ManualWarning[],
  run: { readonly pins: boolean; readonly plans: boolean },
  words: BoardWords,
  numberOf: (count: number) => string = String,
): string | undefined {
  const [first] = changes;
  if (!first || !run.plans || changes.some((one) => (one.accepted?.length ?? 0) > 0)) {
    return undefined;
  }
  if (changes.length > 1) {
    const pinned = changes.filter((one) => movesItem(one) && one.pinned === true).length;
    return pinned === 0 ? undefined : fill(words.sbWarnPinnedMany, { count: numberOf(pinned), total: numberOf(changes.length) });
  }
  if (!movesItem(first) || !warnings.some((one) => PINS_AT_WARN.includes(one.check))) {
    return undefined;
  }
  return first.pinned === true ? words.sbWarnPinned : run.pins ? undefined : words.sbAnywayMayMove;
}

/**
 * After a save of several changes: how many of the work items it moved were saved with a warning the card marks
 * (cardWarnings), of how many it saved, in the mark's words. One change says its reasons itself, and a change the save
 * pinned for its warning is counted by sayWarnPin. Nothing after Assign anyway: its dialog listed each reason.
 * Derived from Matt's go on the pin sentence of such a save (2026-12-20, "Fix the 5 bugs and decide the 3 gaps"):
 * the reasons line was dropped for several changes the same way; the wording is agent design, not ruled.
 */
export function sayWarnedMany(changes: readonly ManualChange[], warnings: readonly ManualWarning[], words: Pick<BoardWords, "sbWarnSavedMany">, numberOf: (count: number) => string = String): string | undefined {
  if (changes.length < 2 || changes.some((one) => (one.accepted?.length ?? 0) > 0)) {
    return undefined;
  }
  const warned = changes.filter((one) => movesItem(one) && one.pinned !== true && cardWarnings(warnings.filter((warning) => same(warning.work, one.work)).map((warning) => warning.check)).length > 0).length;
  return warned === 0 ? undefined : fill(words.sbWarnSavedMany, { count: numberOf(warned), total: numberOf(changes.length) });
}

/**
 * The saved notice's tone: a warning where the save went against the rules, where it says the server's reasons, and
 * where a save of several changes pinned work (sayWarnPin's sentence), as the notice of one such change is.
 */
export function savedTone(against: boolean, reasons: number, changes: number, warnPin: string | undefined): "success" | "warning" {
  return against || reasons > 0 || (changes > 1 && warnPin !== undefined) ? "warning" : "success";
}

/**
 * The reasons the Assign anyway dialog showed, for the saved notice: only for the one change its planner confirmed
 * there (it carries the checks accepted). A later save of the same work item (a plain move, a pin, an unpin) says none
 * of them: they were the reasons of another placement.
 */
export function askedReasons(changes: readonly ManualChange[], asked: readonly string[] | undefined): readonly string[] {
  const [first] = changes;
  return changes.length === 1 && first !== undefined && (first.accepted?.length ?? 0) > 0 ? (asked ?? []) : [];
}

/**
 * The warnings on the cards after a saved answer, by work item. `moved` are the work items of the call whose change
 * moved them: the server checked each new placement again (AdapterManual, step 7, for a change that places the work
 * item), or there is no placement left (Unschedule), so each takes the answer's warnings for it and a move that
 * breaks nothing clears what an earlier save left. A pin or an unpin is not checked again: its mark stays.
 */
export function warnedAfter(warned: ReadonlyMap<string, readonly PlacementCheck[]>, moved: readonly string[], saved: ManualSaved): Map<string, readonly PlacementCheck[]> {
  const next = new Map(warned);
  for (const id of moved) {
    next.delete(id);
  }
  for (const warning of saved.warnings) {
    const id = recordId(warning.work);
    next.set(id, [...(next.get(id) ?? []), warning.check]);
  }
  return next;
}

/**
 * What the board reads again after a refusal: its work when a record changed since the board read it (a row version
 * that moved, a work item that is no longer read), its resources too when the resource is no longer one the scheduler
 * reads. A refusal of the check (a rule, what can't be read) is about records the board holds as they are: nothing.
 */
export function rereadAfter(refusal: RunRefusal): "work" | "dates" | undefined {
  if (!refusal.adapter) {
    return undefined;
  }
  if (refusal.code === "schedule_conflict" && refusal.parameters.rule === undefined) {
    return "work";
  }
  if (refusal.code === "invalid_data" && refusal.parameters.resource !== undefined && refusal.parameters.unread === undefined && refusal.parameters.rule === undefined) {
    return "dates";
  }
  return undefined;
}

/** The work as the board draws it: each record, with the change being saved (or just saved) where the change puts it. */
export function drawnWork(work: readonly ReadWork[], shown: ReadonlyMap<string, ShownChange>): readonly ReadWork[] {
  if (shown.size === 0) {
    return work;
  }
  return work.map((item) => {
    const change = shown.get(recordId(item.id));
    if (!change) {
      return item;
    }
    const { resource: _held, resourceLeftOut: _out, ...rest } = item;
    const placed = change.resource === undefined ? item : change.resource === null ? rest : { ...rest, resource: change.resource };
    return {
      ...placed,
      ...(change.start !== undefined && change.end !== undefined ? { end: change.end, start: change.start } : {}),
      ...(change.pinned === undefined ? {} : { pinned: change.pinned }),
    };
  });
}

// ---------------------------------------------------------------- a refusal in the planner's words

export type ManualRefusalKind =
  | "unknown"
  | "noConnection"
  | "changed"
  | "rule"
  | "unread"
  | "keepsTime"
  | "keepsLength"
  | "noTime"
  | "noPinned"
  | "resourceGone"
  | "noWrite"
  | "noWriteRecord"
  | "writeFailed"
  | "noSetup"
  | "rulesNotSet"
  | "repair"
  | "other";

/** What the notice offers: Scheduler settings, or the receipt's read. */
export type ManualAction = "settings" | "checkResult";

export interface ManualRefusalSaid {
  readonly kind: ManualRefusalKind;
  /** What was not saved: the record by its label, with no full stop. */
  readonly title: string;
  /** Why, and what to do. */
  readonly sentence?: string;
  /** What to do, where the reason alone does not say it: a sentence of its own after the reason. */
  readonly todo?: string;
  /** The server's own sentence, for a refusal the control has no words of its own for. */
  readonly detail?: string;
  /** The platform's own message with a failed write: kept apart, never part of a sentence. */
  readonly platform?: string;
  readonly action?: ManualAction;
  /** The board read the records again: what it shows is what the records hold. */
  readonly reread?: true;
}

export type ManualWords = DropWords &
  Pick<
    BoardWords,
    | "sbManualNotSaved"
    | "sbManualNotSavedOne"
    | "sbManualNotSavedMany"
    | "sbManualTravelNoFit"
    | "sbManualChanged"
    | "sbManualResourceGone"
    | "sbManualNoPinned"
    | "sbManualRulesNotSet"
    | "sbManualElsewhere"
    | "sbManualElsewhereOrRule"
    | "sbManualMaybe"
    | "sbManualMaybeOne"
    | "sbManualMaybeMany"
    | "sbSaveUnknown"
    | "sbSaveNoWrite"
    | "sbSaveNoWriteRecord"
    | "sbSaveNoWriteOne"
    | "sbSaveAskAdmin"
    | "sbSaveWriteFailed"
    | "sbSaveWriteFailedOne"
    | "sbSaveTryMoment"
    | "sbStateNoSetup"
    | "sbStateRepair"
    | "sbStateFailedConnection"
  >;

const WORK_UNREAD: readonly string[] = ["requiredSkills", "territory", "excluded"];
/**
 * The checks that follow one of the scheduler's three rules; the break follows Outside working hours (Matt 2026-11-23).
 * Overlap is none: never allowed, and no setting changes it.
 */
const RULE_CHECKS: readonly PlacementCheck[] = ["skill_mismatch", "outside_working_hours", "no_room_for_break", "not_available"];

/**
 * A refused manual save in the planner's words: the record, the rule and what to do. `sent` are the work records the
 * call held; the refusal names the one it is about where it names one. A refusal the control has no words for keeps
 * the server's own sentence under the control's.
 */
export function sayManualRefusal(
  refusal: RunRefusal,
  sent: readonly string[],
  words: ManualWords,
  names: RunNames,
  nameOf: (record: string) => string | undefined,
  format: (value: number) => string = String,
): ManualRefusalSaid {
  const values = refusal.parameters;
  const named = values.record ?? values.records?.split(",")[0];
  const record = named ?? (sent.length === 1 ? sent[0] : undefined);
  const label = record === undefined ? undefined : nameOf(record);
  // The record by its label; one the board holds no label for by the table's own name for one record.
  const one = label === undefined ? fill(words.sbManualNotSavedOne, { record: names.workItem.table }) : fill(words.sbManualNotSaved, { name: label });
  const title = named === undefined && sent.length > 1 ? fill(words.sbManualNotSavedMany, { count: format(sent.length) }) : one;
  const said = (kind: ManualRefusalKind, sentence: string, more: Partial<ManualRefusalSaid> = {}): ManualRefusalSaid => ({ kind, sentence, title, ...more });

  if (!refusal.adapter) {
    // No answer, or one that is none: the result is not known until the receipt is read.
    return refusal.code === "network" || refusal.status === 0
      ? said("noConnection", words.sbStateFailedConnection, { action: "checkResult" })
      : said("unknown", words.sbSaveUnknown, { action: "checkResult" });
  }
  switch (refusal.code) {
    case "schedule_conflict":
      if (values.rule === "travel_does_not_fit") {
        // The scheduler's Travel doesn't fit at Don't allow, checked again by the server from the documents sent.
        return said("rule", words.sbManualTravelNoFit, { action: "settings", todo: words.sbManualElsewhereOrRule });
      }
      if (values.rule !== undefined) {
        const checks = values.rule.split(",").filter(isCheck);
        if (checks.length > 0) {
          // A pin says what to do itself. One of the scheduler's three rules can be changed in Scheduler settings; an
          // overlap, an excluded resource and a territory can't, so the work item goes somewhere else.
          const byRule = checks.some((check) => RULE_CHECKS.includes(check));
          const pinned = checks.length === 1 && checks[0] === "pinned";
          return said("rule", joinReasons(checks.map((check) => sayCheck(check, words)), words), pinned ? {} : byRule ? { action: "settings", todo: words.sbManualElsewhereOrRule } : { todo: words.sbManualElsewhere });
        }
        break;
      }
      // A row version that moved, or a work item that is no longer read: the board reads again.
      return said("changed", words.sbManualChanged, { reread: true });
    case "invalid_data":
      if (values.unread !== undefined) {
        return said("unread", WORK_UNREAD.includes(values.unread) ? words.sbDropUnreadWork : words.sbDropUnreadResource);
      }
      if (values.record !== undefined && values.field === "start") {
        return said("noTime", words.sbDropNoTime);
      }
      if (values.record !== undefined && values.field === "end") {
        return said("keepsLength", words.sbDropKeepsLength);
      }
      if (values.record !== undefined && values.resource !== undefined) {
        return said("resourceGone", words.sbManualResourceGone, { reread: true });
      }
      break;
    case "unsupported_capability":
      if (values.field === "start") {
        return said("keepsTime", words.sbDropKeepsTime);
      }
      if (values.field === "pinned") {
        // The Pinned field is set in the setup: the notice opens Scheduler settings, where Chrona Data Wrangler is.
        return said("noPinned", words.sbManualNoPinned, { action: "settings" });
      }
      break;
    case "prerequisite_missing":
      if (values.settings !== undefined) {
        return said("rulesNotSet", words.sbManualRulesNotSet, { action: "settings" });
      }
      if (values.receipt === undefined) {
        return said("noSetup", words.sbStateNoSetup, { action: "settings" });
      }
      break;
    case "invalid_config":
      return said("repair", words.sbStateRepair, { action: "settings" });
    case "forbidden":
      if (values.access === "write" && values.record === undefined) {
        return { kind: "noWrite", sentence: words.sbSaveAskAdmin, title: fill(words.sbSaveNoWrite, { table: names.work.table }) };
      }
      if (values.record !== undefined) {
        return {
          kind: "noWriteRecord",
          platform: refusal.message,
          sentence: words.sbSaveAskAdmin,
          title: label === undefined ? fill(words.sbSaveNoWriteOne, { record: names.workItem.table }) : fill(words.sbSaveNoWriteRecord, { name: label }),
        };
      }
      break;
    case "service_unavailable":
      if (values.step === "write" && values.record !== undefined) {
        return { kind: "writeFailed", platform: refusal.message, title: label === undefined ? fill(words.sbSaveWriteFailedOne, { record: names.workItem.table }) : fill(words.sbSaveWriteFailed, { name: label }) };
      }
      break;
    default:
      break;
  }
  return said("other", words.sbSaveTryMoment, { detail: refusal.message });
}

/**
 * The title of a save whose result is not known: never that it failed. The record by its label; one the board holds
 * no label for by the table's name for one record; several by their count.
 */
export function sayUnknownTitle(sent: readonly string[], words: ManualWords, names: RunNames, nameOf: (record: string) => string | undefined, format: (value: number) => string = String): string {
  if (sent.length > 1) {
    return fill(words.sbManualMaybeMany, { count: format(sent.length) });
  }
  const [only] = sent;
  const label = only === undefined ? undefined : nameOf(only);
  return label === undefined ? fill(words.sbManualMaybeOne, { record: names.workItem.table }) : fill(words.sbManualMaybe, { name: label });
}

/**
 * The warnings of a saved change that the card says with a mark of their own, in the check's order, each once. That
 * the work item or the resource is not ready is no part of it: the record that is not ready carries its own mark with
 * its own reasons (boardCauses.ts), on the card or on the resource's name, so the warning is said there.
 */
export function cardWarnings(warnings: readonly PlacementCheck[] | undefined): readonly PlacementCheck[] {
  const mine = new Set(warnings ?? []);
  return PLACEMENT_CHECKS.filter((check) => check !== "not_ready" && mine.has(check));
}

/** The reasons of the warnings a saved change answered for one work record, in the check's order, each once. */
export function sayWarnings(warnings: readonly ManualWarning[], work: string, words: DropWords): readonly string[] {
  const mine = new Set(warnings.filter((one) => same(one.work, work)).map((one) => one.check));
  return PLACEMENT_CHECKS.filter((check) => mine.has(check)).map((check) => sayCheck(check, words));
}
