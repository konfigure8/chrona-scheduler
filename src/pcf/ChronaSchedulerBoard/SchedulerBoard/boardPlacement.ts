import { findOverlap, OVERLAP_NEVER_ALLOWED, zoneOffsetMinutes } from "@chrona/scheduler-ui";

import { type BreakStop, leavesNoRoom, lessOf } from "./boardBreaks";

/*
 * The check of one work item on one resource at one time, as the board makes it the moment a drop is aimed (Chrona
 * Data Wrangler, brief S14, part S14.8; apply.md section 3, "A manual change"). It is the board's copy of the
 * server's AdapterPlacement.Check (plugins/ChronaCore.Plugins/AdapterPlacement.cs): overlap, never allowed and with no
 * setting, through the one shared overlap rule (findOverlap of @chrona/scheduler-ui; Matt 2026-11-19: "yes, one shared
 * overlap rule, go ahead"); the scheduler's three rules (each Off, Warn or Don't allow); and the same six cases no
 * rule covers, in the same order. Both are held to the shared cases of
 * packages/chrona-contracts/cases/adapter/placement (unit/boardPlacement.spec.ts here, AdapterPlacementTests there),
 * so the board and the server say the same of the same facts.
 *
 * The board reads only what the read answered with `saves` (the resource's `details`, the scheduler's rules, the work
 * item's details and what is unread of it) and the other work it holds. It decides nothing the server does not check
 * again at the save: the server reads every booking of the resource, also outside the dates the board shows. What a
 * rule reads and the read could not answer is never passed: such a drop is not offered (AGENTS.md 0.1, 0.2).
 *
 * The types mirror PlacementRules, PlacementFinding, PlacementWork and PlacementResource of
 * packages/chrona-contracts (src/adapter.ts), which the free scheduler's public source does not carry. Pure: no React
 * and no PCF types, tested as it is.
 */

export type PlacementPolicy = "off" | "warn" | "block";

/**
 * The scheduler's three rules (Scheduler settings, Rules). Overlap is no setting: never allowed. Not available at
 * Warn (Matt 2026-12-10: "Not available should have a warn"; "A, hand drops only") is for a drop by hand: the drop is
 * saved with the warning and, where the setup maps Pinned, pinned, so a run keeps it (pinsAtWarn in boardManual.ts). A
 * run itself never plans work in Not available time at Warn, as at Don't allow.
 */
export interface PlacementRules {
  readonly skillMismatch: PlacementPolicy;
  /** Warn is Timefold's overtime: past the shift's end, up to the scheduler's Overtime up to (overtimeLimit). */
  readonly workingHours: PlacementPolicy;
  readonly availability: PlacementPolicy;
  /**
   * Overtime up to (chr_overtimelimitminutes, Matt 2026-11-19): at Outside working hours: Warn, the minutes work may run
   * past a day's last stretch, 15 to 720 (agent design). Required at Warn; a Warn without it is refused, never given a value.
   */
  readonly overtimeMinutes?: number;
}

/** The shortest and longest Overtime up to a scheduler takes (AdapterPlacement.OvertimeMinutesMin and Max). */
export const OVERTIME_MINUTES_MIN = 15;
export const OVERTIME_MINUTES_MAX = 720;

/** What a check can find, in the order it is answered. */
export const PLACEMENT_CHECKS = [
  "overlap",
  "skill_mismatch",
  "outside_working_hours",
  /** Over the fixed break, or it leaves the day's floating break no room: Outside working hours' outcome (Matt 2026-11-23). */
  "no_room_for_break",
  "not_available",
  "excluded_resource",
  "doesnt_work_in",
  "not_works_in",
  "outside_time_window",
  "pinned",
  "not_ready",
] as const;
export type PlacementCheck = (typeof PLACEMENT_CHECKS)[number];

export interface PlacementFinding {
  readonly check: PlacementCheck;
  readonly outcome: "warn" | "block";
}

/** From `start`, before `end`: two instants in UTC. */
export interface PlacementSpan {
  readonly start: string;
  readonly end: string;
}

export interface PlacementWork {
  readonly pinned?: boolean;
  readonly notReady?: boolean;
  readonly requiredSkills?: readonly string[];
  /** Its territory's key. */
  readonly territory?: string;
  /** The ids of the resources its preferences exclude. */
  readonly excluded?: readonly string[];
  readonly windowStart?: string;
  readonly windowEnd?: string;
  /** The check of a drop only: the trip into the work item where it is placed, and its trip home, in seconds, where known. */
  readonly travelSeconds?: number;
  readonly homeSeconds?: number;
}

/** A day's break: without `minutes` a fixed break from `start` to `end`; with it a floating break of that length between `start`, its earliest start, and `end`, its latest end. */
export interface PlacementBreak extends PlacementSpan {
  readonly minutes?: number;
}

/** Other work of a resource, with the trip into it and its trip home (the day's last stop), in seconds, where known. */
export interface PlacementStop extends PlacementSpan {
  readonly travelSeconds?: number;
  readonly homeSeconds?: number;
}

export const RESOURCE_UNREAD = ["skills", "availability", "territories"] as const;
export type ResourceUnread = (typeof RESOURCE_UNREAD)[number];

export interface PlacementResource {
  readonly id: string;
  readonly notReady?: boolean;
  /** The clock its skills' dates are on: an IANA name. */
  readonly timeZone: string;
  readonly skills?: readonly { readonly skill: string; readonly from?: string; readonly to?: string }[];
  readonly worksIn?: readonly string[];
  readonly doesntWorkIn?: readonly string[];
  readonly noWorksIn?: "anywhere" | "noWorkWithTerritory";
  /** Absent when the setup reads no availability: the rules about it then find nothing. The break is not cut from them: it is in `breaks`. */
  readonly workingHours?: readonly PlacementSpan[];
  readonly notAvailable?: readonly PlacementSpan[];
  /** The other work it holds; the read's answer carries none, the board adds the work it holds. */
  readonly otherWork?: readonly PlacementStop[];
  /** The breaks of the days read, as instants: a fixed break, or a floating break's window with its `minutes`. Absent when none. */
  readonly breaks?: readonly PlacementBreak[];
  /** The read's answer only: what the setup reads of the resource and could not for this record. */
  readonly unread?: readonly ResourceUnread[];
}

/** The facts of one check: a shared case's, or a drop's. */
export interface PlacementFacts {
  readonly rules: PlacementRules;
  /** Where the work item is placed: two instants in UTC. */
  readonly start: string;
  readonly end: string;
  readonly work: PlacementWork;
  readonly resource: PlacementResource;
  /** A finished territory card of the setup means Works in. */
  readonly worksInUsed: boolean;
}

/**
 * The outcome of each case no rule covers: the one place the board holds it, as the server's AdapterPlacement.Outcomes
 * (brief S14, question 8; agent call, delegated 2026-11-18): an excluded resource and a territory the resource doesn't
 * work in block, a pinned work item does not move, the rest warn.
 */
export const OUTCOMES: Readonly<Record<Exclude<PlacementCheck, "overlap" | "skill_mismatch" | "outside_working_hours" | "no_room_for_break" | "not_available">, "warn" | "block">> = {
  doesnt_work_in: "block",
  excluded_resource: "block",
  not_ready: "warn",
  not_works_in: "warn",
  outside_time_window: "warn",
  pinned: "block",
};

const POLICIES: readonly string[] = ["off", "warn", "block"];
const RULE_NAMES: readonly string[] = ["availability", "overtimeMinutes", "skillMismatch", "workingHours"];

/**
 * An answer's three rules; undefined when it carries none the board can read: a rule missing or with another value,
 * or a rule it does not know (an `overlap` one included). No rule is given a value here.
 */
export function rulesOf(value: unknown): PlacementRules | undefined {
  const rules = value as Partial<Record<keyof PlacementRules, unknown>> | null | undefined;
  const policy = (one: unknown): one is PlacementPolicy => typeof one === "string" && POLICIES.includes(one);
  if (!rules || typeof rules !== "object" || Object.keys(rules).some((name) => !RULE_NAMES.includes(name)) || !policy(rules.skillMismatch) || !policy(rules.workingHours) || !policy(rules.availability)) {
    return undefined;
  }
  // Overtime up to: a whole number in its range at Warn, and none otherwise; any other shape is not read.
  const minutes = rules.overtimeMinutes;
  const wanted = rules.workingHours === "warn";
  if (wanted !== (minutes !== undefined) || (minutes !== undefined && (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < OVERTIME_MINUTES_MIN || minutes > OVERTIME_MINUTES_MAX))) {
    return undefined;
  }
  return { availability: rules.availability, skillMismatch: rules.skillMismatch, workingHours: rules.workingHours, ...(typeof minutes === "number" ? { overtimeMinutes: minutes } : {}) };
}

/** A resource's `details` that are not their shape: the read fails visibly, the resource is never read as one with none. */
export class PlacementUnread extends Error {}

const text = (value: unknown): value is string => typeof value === "string" && value.trim() !== "";
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const instantMs = (value: string): number => Date.parse(value);

function texts(value: unknown, what: string): readonly string[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value) || value.some((one) => !text(one))) {
    throw new PlacementUnread(`${what} is not a list of text.`);
  }
  return value as string[];
}

function spans(value: unknown, what: string): readonly PlacementSpan[] | undefined {
  if (value === undefined) {
    return undefined;
  }
  if (!Array.isArray(value)) {
    throw new PlacementUnread(`${what} is not a list of times.`);
  }
  return value.map((one) => {
    const span = one as { start?: unknown; end?: unknown } | null;
    if (!span || !text(span.start) || !text(span.end) || Number.isNaN(instantMs(span.start)) || Number.isNaN(instantMs(span.end))) {
      throw new PlacementUnread(`${what} holds a time that is not two instants.`);
    }
    return { end: span.end, start: span.start };
  });
}

/** The read's breaks: each two instants in order, a floating one with its whole minutes, 1 or more, that fit its window. */
function breaksOf(value: unknown): readonly PlacementBreak[] | undefined {
  const times = spans(value, "breaks");
  if (!times) {
    return undefined;
  }
  return times.map((span, index) => {
    const one = (value as Record<string, unknown>[])[index] ?? {};
    const minutes = one.minutes;
    if (Object.keys(one).some((key) => key !== "start" && key !== "end" && key !== "minutes") || instantMs(span.end) <= instantMs(span.start)) {
      throw new PlacementUnread("A break is not two instants in order, with its minutes.");
    }
    if (minutes === undefined) {
      return span;
    }
    if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 1 || minutes * 60_000 > instantMs(span.end) - instantMs(span.start)) {
      throw new PlacementUnread("A floating break's minutes are not a whole number that fits its window.");
    }
    return { ...span, minutes };
  });
}

/** A resource's `details` as the read answers them with `saves`, read strictly. Nothing is filled in. */
export function resourceDetailsOf(value: unknown): PlacementResource {
  const from = value as Record<string, unknown> | null;
  if (!from || typeof from !== "object" || !text(from.id) || !text(from.timeZone)) {
    throw new PlacementUnread("The details carry no id or no time zone.");
  }
  if (from.notReady !== undefined && typeof from.notReady !== "boolean") {
    throw new PlacementUnread("notReady is not true or false.");
  }
  if (from.noWorksIn !== undefined && from.noWorksIn !== "anywhere" && from.noWorksIn !== "noWorkWithTerritory") {
    throw new PlacementUnread("noWorksIn is not one of its two values.");
  }
  let skills: PlacementResource["skills"];
  if (from.skills !== undefined) {
    if (!Array.isArray(from.skills)) {
      throw new PlacementUnread("skills is not a list.");
    }
    skills = from.skills.map((one) => {
      const line = one as { skill?: unknown; from?: unknown; to?: unknown } | null;
      const day = (date: unknown): boolean => date === undefined || (typeof date === "string" && DAY.test(date));
      if (!line || !text(line.skill) || !day(line.from) || !day(line.to)) {
        throw new PlacementUnread("A skill is not a name with its days.");
      }
      return { skill: line.skill, ...(line.from === undefined ? {} : { from: line.from as string }), ...(line.to === undefined ? {} : { to: line.to as string }) };
    });
  }
  const unread = texts(from.unread, "unread");
  if (unread?.some((one) => !(RESOURCE_UNREAD as readonly string[]).includes(one))) {
    throw new PlacementUnread("unread names something the board does not know.");
  }
  const worksIn = texts(from.worksIn, "worksIn");
  const doesntWorkIn = texts(from.doesntWorkIn, "doesntWorkIn");
  const workingHours = spans(from.workingHours, "workingHours");
  const notAvailable = spans(from.notAvailable, "notAvailable");
  const breaks = breaksOf(from.breaks);
  return {
    id: from.id,
    timeZone: from.timeZone,
    ...(from.notReady === true ? { notReady: true } : {}),
    ...(skills ? { skills } : {}),
    ...(worksIn ? { worksIn } : {}),
    ...(doesntWorkIn ? { doesntWorkIn } : {}),
    ...(from.noWorksIn === undefined ? {} : { noWorksIn: from.noWorksIn }),
    ...(workingHours ? { workingHours } : {}),
    ...(notAvailable ? { notAvailable } : {}),
    ...(breaks ? { breaks } : {}),
    ...(unread && unread.length > 0 ? { unread: unread as ResourceUnread[] } : {}),
  };
}

// ---------------------------------------------------------------- the comparisons

const touches = (list: readonly PlacementSpan[] | undefined, start: number, end: number): boolean =>
  (list ?? []).some((span) => instantMs(span.start) < end && instantMs(span.end) > start);

interface Stretch {
  readonly from: number;
  readonly to: number;
}

/** The spans as stretches in time order; spans that overlap or touch are one stretch. */
function stretches(list: readonly PlacementSpan[]): Stretch[] {
  const ordered = list
    .map((span) => ({ from: instantMs(span.start), to: instantMs(span.end) }))
    .filter((span) => span.to > span.from)
    .sort((one, other) => one.from - other.from || one.to - other.to);
  const joined: { from: number; to: number }[] = [];
  for (const span of ordered) {
    const last = joined[joined.length - 1];
    if (last && span.from <= last.to) {
      last.to = Math.max(last.to, span.to);
    } else {
      joined.push({ ...span });
    }
  }
  return joined;
}

const dayStarts = new Map<string, number>();

/** The local date of an instant on a clock, as "YYYY-MM-DD". */
function localDay(ms: number, zone: string): string {
  return new Date(ms + zoneOffsetMinutes(new Date(ms), zone) * 60_000).toISOString().slice(0, 10);
}

/**
 * The first moment of a day (`YYYY-MM-DD`) on a clock, as the server's AdapterAvailabilityDays.DayStart: the first
 * instant whose date on that clock is the day. Found to the second between the day's two possible ends, so a day whose
 * midnight the clock skips starts where the clock says it does.
 */
export function dayStart(day: string, zone: string): number {
  const key = `${zone}|${day}`;
  const known = dayStarts.get(key);
  if (known !== undefined) {
    return known;
  }
  const midnight = Date.parse(`${day}T00:00:00Z`);
  if (Number.isNaN(midnight)) {
    throw new Error(`${day} is no day.`);
  }
  // No clock is more than 14 hours from UTC: the day starts inside these 28 hours.
  let low = midnight / 1000 - 14 * 3600 - 1;
  let high = midnight / 1000 + 14 * 3600;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (localDay(middle * 1000, zone) >= day) {
      high = middle;
    } else {
      low = middle;
    }
  }
  dayStarts.set(key, high * 1000);
  return high * 1000;
}

function nextDay(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
}

/** Whether the resource holds a line of the skill that is valid from the placement's start to its end. */
export function holds(resource: Pick<PlacementResource, "skills" | "timeZone">, skill: string, start: number, end: number): boolean {
  for (const line of resource.skills ?? []) {
    if (line.skill !== skill) {
      continue;
    }
    if (line.from === undefined && line.to === undefined) {
      return true;
    }
    // The first moment of Valid from's day, to the first moment of the day after Valid to: the last day counts.
    const from = line.from === undefined ? undefined : dayStart(line.from, resource.timeZone);
    const to = line.to === undefined ? undefined : dayStart(nextDay(line.to), resource.timeZone);
    if ((from === undefined || from <= start) && (to === undefined || to >= end)) {
      return true;
    }
  }
  return false;
}

/**
 * How far work may run past a stretch of working hours at Warn, as the run's builder sends the shift's `maxEndTime`
 * (AdapterPlacement.OvertimeEnd): the stretch's end plus the scheduler's Overtime up to; else the stretch's own end when
 * another stretch starts before then, since the time between is a fixed break
 * (https://docs.timefold.ai/field-service-routing/latest/vehicle-resource-constraints/shift-hours-and-overtime).
 */
function overtimeLimit(all: readonly Stretch[], stretch: Stretch, minutes: number): number {
  const limit = stretch.to + minutes * 60_000;
  return all.some((other) => other.from >= stretch.to && other.from < limit) ? stretch.to : limit;
}

/** Overtime up to at Warn: refused when absent or outside its range (AGENTS.md 0.1). */
function overtimeMinutesOf(rules: PlacementRules): number {
  const minutes = rules.overtimeMinutes;
  if (minutes === undefined || !Number.isInteger(minutes) || minutes < OVERTIME_MINUTES_MIN || minutes > OVERTIME_MINUTES_MAX) {
    throw new Error(`Outside working hours is set to Warn without overtime minutes from ${OVERTIME_MINUTES_MIN} to ${OVERTIME_MINUTES_MAX}.`);
  }
  return minutes;
}

/**
 * What Outside working hours finds of a placement. Inside one stretch: nothing. At Don't allow: `block` elsewhere. At
 * Warn, Timefold's overtime: `warn` from a day's last stretch to its overtime limit ("Max shift end time (soft)"), and
 * `block` past it ("(hard)"), before a stretch or over a break, which no shift takes.
 */
function workingHoursOutcome(list: readonly PlacementSpan[], start: number, end: number, policy: "warn" | "block", minutes: number): "warn" | "block" | undefined {
  const all = stretches(list);
  if (all.some((one) => one.from <= start && end <= one.to)) {
    return undefined;
  }
  if (policy === "block") {
    return "block";
  }
  return all.some((one) => {
    const limit = overtimeLimit(all, one, minutes);
    return limit > one.to && one.from <= start && end <= limit;
  })
    ? "warn"
    : "block";
}

/**
 * Which part of Outside working hours at Warn a placement meets, for the reason the board shows (ui-gate 2026-11-19,
 * finding 2): offered as overtime, with the overtime in minutes; refused because it runs past the scheduler's Overtime
 * up to, with that limit in minutes; refused because it starts before a stretch of working hours. Every other finding of
 * the rule (Don't allow, the break, a resource with no working hours read) has the rule's own reason.
 */
export type HoursReason =
  | { readonly kind: "overtime"; readonly minutes: number }
  | { readonly kind: "pastOvertime"; readonly minutes: number }
  | { readonly kind: "beforeHours" };

/**
 * The part of Outside working hours a placement meets (HoursReason); undefined when the rule finds nothing, is not at
 * Warn, or the placement falls in a break. The same stretches and limits as workingHoursOutcome: a placement it calls
 * `warn` is overtime, one it calls `block` is told as past the limit or before the hours. A placement that lies wholly
 * between one day's overtime limit and the next stretch is told by the nearer of the two.
 */
export function hoursReasonOf(list: readonly PlacementSpan[], start: string, end: string, rules: PlacementRules): HoursReason | undefined {
  const from = instantMs(start);
  const to = instantMs(end);
  if (rules.workingHours !== "warn" || Number.isNaN(from) || Number.isNaN(to) || to <= from) {
    return undefined;
  }
  const all = stretches(list);
  if (all.some((one) => one.from <= from && to <= one.to)) {
    return undefined;
  }
  const minutes = overtimeMinutesOf(rules);
  for (const one of all) {
    const limit = overtimeLimit(all, one, minutes);
    if (limit > one.to && one.from <= from && to <= limit) {
      return { kind: "overtime", minutes: Math.round((to - Math.max(from, one.to)) / 60_000) };
    }
  }
  const last = all.filter((one) => one.from <= from).pop();
  const next = all.find((one) => one.from > from);
  if (!last) {
    return next ? { kind: "beforeHours" } : undefined;
  }
  const limit = overtimeLimit(all, last, minutes);
  // A stretch that takes no overtime ends at a break: the placement falls in it.
  if (limit === last.to) {
    return undefined;
  }
  if (from < limit || !next || from - limit <= next.from - to) {
    return { kind: "pastOvertime", minutes };
  }
  return { kind: "beforeHours" };
}

/** What a placement breaks, in the order of PLACEMENT_CHECKS; none when it breaks nothing. */
export function checkPlacement(facts: PlacementFacts): PlacementFinding[] {
  const start = instantMs(facts.start);
  const end = instantMs(facts.end);
  if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
    throw new Error("A placement ends after it starts.");
  }
  const { resource, rules, work } = facts;
  const found: PlacementFinding[] = [];
  const rule = (check: PlacementCheck, policy: PlacementPolicy): void => {
    if (policy !== "off") {
      found.push({ check, outcome: policy });
    }
  };
  const other = (check: keyof typeof OUTCOMES): void => {
    found.push({ check, outcome: OUTCOMES[check] });
  };

  const others = (resource.otherWork ?? []).map((span) => ({ end: new Date(span.end), start: new Date(span.start) }));
  if (findOverlap(others, { end: new Date(end), start: new Date(start) })) {
    rule("overlap", OVERLAP_NEVER_ALLOWED);
  }
  if (rules.skillMismatch !== "off" && (work.requiredSkills ?? []).some((skill) => !holds(resource, skill, start, end))) {
    rule("skill_mismatch", rules.skillMismatch);
  }
  const overtimeMinutes = rules.workingHours === "warn" ? overtimeMinutesOf(rules) : 0;
  if (rules.workingHours !== "off" && resource.workingHours !== undefined) {
    const outcome = workingHoursOutcome(resource.workingHours, start, end, rules.workingHours, overtimeMinutes);
    if (outcome) {
      rule("outside_working_hours", outcome);
    }
    // The break follows Outside working hours (Matt 2026-11-23): warn at Warn, block at Don't allow, nothing at Off.
    if (breakLeftNoRoom(facts, start, end)) {
      rule("no_room_for_break", rules.workingHours);
    }
  }
  if (rules.availability !== "off" && touches(resource.notAvailable, start, end)) {
    rule("not_available", rules.availability);
  }
  if ((work.excluded ?? []).some((id) => id.toLowerCase() === resource.id.toLowerCase())) {
    other("excluded_resource");
  }
  if (work.territory !== undefined) {
    if ((resource.doesntWorkIn ?? []).includes(work.territory)) {
      other("doesnt_work_in");
    }
    // As a run sends it: a resource with Works in territories takes work in those; one with none works anywhere, or takes no work that has a territory.
    if (facts.worksInUsed) {
      const works = resource.worksIn ?? [];
      const takes = works.length > 0 ? works.includes(work.territory) : resource.noWorksIn === "anywhere";
      if (!takes) {
        other("not_works_in");
      }
    }
  }
  if ((work.windowStart !== undefined && start < instantMs(work.windowStart)) || (work.windowEnd !== undefined && end > instantMs(work.windowEnd))) {
    other("outside_time_window");
  }
  if (work.pinned === true) {
    other("pinned");
  }
  if (work.notReady === true || resource.notReady === true) {
    other("not_ready");
  }
  return found;
}

/** Whether the placement leaves a break no room (boardBreaks.ts, leavesNoRoom; AdapterPlacement.LeavesNoRoomForBreak). */
function breakLeftNoRoom(facts: PlacementFacts, start: number, end: number): boolean {
  const { resource, rules, work } = facts;
  const breaks = (resource.breaks ?? []).map((one) => ({ end: instantMs(one.end), start: instantMs(one.start), ...(one.minutes === undefined ? {} : { minutes: one.minutes }) }));
  if (breaks.length === 0) {
    return false;
  }
  const ms = (list: readonly PlacementSpan[] | undefined): { start: number; end: number }[] => (list ?? []).map((span) => ({ end: instantMs(span.end), start: instantMs(span.start) }));
  const free = lessOf(ms(resource.workingHours), rules.availability !== "off" ? ms(resource.notAvailable) : []);
  const trips = (one: { readonly travelSeconds?: number; readonly homeSeconds?: number }): Pick<BreakStop, "travelSeconds" | "homeSeconds"> => ({
    ...(one.travelSeconds === undefined ? {} : { travelSeconds: one.travelSeconds }),
    ...(one.homeSeconds === undefined ? {} : { homeSeconds: one.homeSeconds }),
  });
  const others = (resource.otherWork ?? []).map((one): BreakStop => ({ end: instantMs(one.end), start: instantMs(one.start), ...trips(one) }));
  return leavesNoRoom({ end, start, ...trips(work) }, breaks, free, others);
}

/** `block` when a finding blocks, else `warn` when one warns, else `allow`. */
export function verdictOf(findings: readonly PlacementFinding[]): "allow" | "warn" | "block" {
  if (findings.some((finding) => finding.outcome === "block")) {
    return "block";
  }
  return findings.length > 0 ? "warn" : "allow";
}
