/*
 * A resource's breaks on the board (Chrona Data Wrangler, brief S21, part S21.4; Matt 2026-11-23: "When you drop work by
 * hand and it leaves no room for the break: Follow the Outside working hours setting"). Nothing is stored for a planned
 * break: a floating break's moment is worked out from the day's work as it stands, by the one rule the plug-in holds in
 * C# (plugins/ChronaCore.Plugins/AdapterBreaks.cs, Derive). Both are held to
 * packages/chrona-contracts/cases/adapter/break/derived-moment.json, which states the rule (unit/boardBreaks.spec.ts
 * here). The windows themselves are the read's (`details.breaks`): the board holds no copy of the rule that sets them
 * from each shift's start. Pure: no React and no PCF types, tested as it is.
 *
 * Timefold's page on a floating break with no location
 * (https://docs.timefold.ai/field-service-routing/latest/vehicle-resource-constraints/lunch-breaks-and-personal-appointments):
 * the technician drives first when the next stop is reached by the latest time the break can start, and takes the
 * break there; otherwise takes it where they already are. A break never moves a stop.
 */

/** From `start`, before `end`: two instants in ms. */
export interface MsSpan {
  readonly start: number;
  readonly end: number;
}

/** One stop of a resource's day as the break's rule reads it: a work item where its record holds it, in ms. */
export interface BreakStop extends MsSpan {
  /** The trip into the stop, in seconds; absent when it is not known, and then it counts as none. */
  readonly travelSeconds?: number;
  /** On the day's last stop: the trip home, in seconds; absent when it is not known. */
  readonly homeSeconds?: number;
}

/** Where a floating break falls, in ms; `beforeTrip` when it is taken where the resource is, before the trip that follows. */
export interface BreakMoment extends MsSpan {
  readonly beforeTrip: boolean;
}

/** The spans as stretches in time order; spans that overlap or touch are one stretch. */
export function stretchesOf(spans: readonly MsSpan[]): MsSpan[] {
  const joined: { start: number; end: number }[] = [];
  for (const span of [...spans].filter((one) => one.end > one.start).sort((one, other) => one.start - other.start || one.end - other.end)) {
    const last = joined[joined.length - 1];
    if (last && span.start <= last.end) {
      last.end = Math.max(last.end, span.end);
    } else {
      joined.push({ end: span.end, start: span.start });
    }
  }
  return joined;
}

/** Spans less every cut: what is left of each span outside the cuts (AdapterBreaks.Less). */
export function lessOf(spans: readonly MsSpan[], cuts: readonly MsSpan[]): MsSpan[] {
  let left = stretchesOf(spans);
  for (const cut of cuts) {
    const next: MsSpan[] = [];
    for (const span of left) {
      if (cut.end <= span.start || cut.start >= span.end) {
        next.push(span);
        continue;
      }
      if (cut.start > span.start) next.push({ end: cut.start, start: span.start });
      if (cut.end < span.end) next.push({ end: span.end, start: cut.end });
    }
    left = next;
  }
  return left;
}

/**
 * A floating break's moment among a day's stops; undefined when the day has no room for it. `free` is the time the
 * break may lie in (the working hours, less Not available time while that rule is on).
 */
export function deriveBreak(earliest: number, latestEnd: number, minutes: number, free: readonly MsSpan[], stops: readonly BreakStop[]): BreakMoment | undefined {
  if (!Number.isInteger(minutes) || minutes < 1) {
    throw new Error("A break lasts a whole number of minutes, 1 or more.");
  }
  const length = minutes * 60_000;
  const latestStart = latestEnd - length;
  if (latestStart < earliest) {
    return undefined;
  }
  const stretches = stretchesOf(free);
  // The first start at or after a time at which the whole break lies inside one stretch of free time, and is in time.
  const clear = (from: number): number | undefined => {
    for (const stretch of stretches) {
      const at = Math.max(from, stretch.start);
      if (at + length <= stretch.end) {
        return at <= latestStart ? at : undefined;
      }
    }
    return undefined;
  };
  const open = (at: number): number => Math.max(at, earliest);
  const moment = (start: number, beforeTrip: boolean): BreakMoment => ({ beforeTrip, end: start + length, start });

  const ordered = [...stops].sort((one, other) => one.start - other.start || one.end - other.end);
  // When the resource is free of the stops so far; undefined before the first one.
  let leaves: number | undefined;
  for (const stop of ordered) {
    const trip = (stop.travelSeconds ?? 0) * 1000;
    if (leaves === undefined) {
      const at = clear(earliest);
      if (at !== undefined && at + length <= stop.start) {
        return moment(at, false);
      }
    } else if (leaves + trip <= latestStart) {
      // Travel comes first: the break is taken on arrival, in the wait before the stop starts.
      const at = clear(open(leaves + trip));
      if (at !== undefined && at + length <= stop.start) {
        return moment(at, false);
      }
    } else {
      // The stop can't be reached by the latest start: the break is taken first, then the trip.
      const at = clear(open(leaves));
      if (at !== undefined && at + length + trip <= stop.start) {
        return moment(at, trip > 0);
      }
    }
    if (leaves === undefined || stop.end > leaves) {
      leaves = stop.end;
    }
  }

  if (leaves === undefined) {
    const alone = clear(earliest);
    return alone === undefined ? undefined : moment(alone, false);
  }
  const home = ordered[ordered.length - 1]?.homeSeconds;
  if (home !== undefined && leaves + home * 1000 <= latestStart) {
    const there = clear(open(leaves + home * 1000));
    return there === undefined ? undefined : moment(there, false);
  }
  const here = clear(open(leaves));
  return here === undefined ? undefined : moment(here, home !== undefined && home > 0);
}

/** A day's break as the read answers it: without `minutes` a fixed break; with it a floating break's window and length. */
export interface DayBreak extends MsSpan {
  readonly minutes?: number;
}

/**
 * Whether a placement leaves a break no room (AdapterPlacement.LeavesNoRoomForBreak): it is over a fixed break; or a
 * floating break has a moment among the resource's other work and none once the work item is placed. A day that has no
 * room without the work item is not its doing.
 */
export function leavesNoRoom(placed: BreakStop, breaks: readonly DayBreak[], free: readonly MsSpan[], others: readonly BreakStop[]): boolean {
  if (breaks.some((one) => one.minutes === undefined && one.start < placed.end && one.end > placed.start)) {
    return true;
  }
  const withIt = [...others, placed];
  return breaks.some((one) => one.minutes !== undefined && deriveBreak(one.start, one.end, one.minutes, free, withIt) === undefined && deriveBreak(one.start, one.end, one.minutes, free, others) !== undefined);
}

/**
 * A row's travel as drawn around its breaks: a trip that leaves as a break starts is driven after it (Timefold's
 * breaks page: the break is taken where the resource is, then the trip), so it starts when the break ends and the wait
 * after it shrinks by as much. A trip that would then arrive after its stop starts is left as it is: nothing is hidden.
 */
export function tripsAfterBreaks<T extends { readonly kind: string; readonly from: number; readonly to: number; readonly toStop?: string; readonly misfit?: unknown }>(segments: readonly T[], breaks: readonly RowBreak[]): T[] {
  const moments = breaks.map(momentOf).filter((one): one is MsSpan => one !== undefined);
  const moved = new Map<T, number>();
  for (const one of segments) {
    const taken = one.kind === "trip" && one.misfit === undefined ? moments.find((at) => at.start === one.from) : undefined;
    if (taken) {
      const shift = taken.end - taken.start;
      const wait = segments.find((other) => other.kind === "wait" && other.toStop === one.toStop && other.from === one.to);
      if (one.toStop === undefined || (wait !== undefined && wait.to - wait.from >= shift)) {
        moved.set(one, shift);
      }
    }
  }
  return segments.flatMap((one): T[] => {
    const shift = moved.get(one);
    if (shift !== undefined) {
      return [{ ...one, from: one.from + shift, to: one.to + shift }];
    }
    const before = [...moved.entries()].find(([trip]) => one.kind === "wait" && trip.toStop === one.toStop && trip.to === one.from);
    if (before) {
      const from = one.from + before[1];
      return from < one.to ? [{ ...one, from }] : [];
    }
    return [one];
  });
}

/** The trips a row's drawn segments know: into each stop, and home after one, in seconds, by the stop's id. */
export function tripsOf(
  segments: readonly { readonly kind: string; readonly from: number; readonly toStop?: string; readonly seconds?: number; readonly home?: true }[],
  stops: readonly { readonly id: string; readonly end: number }[],
): Map<string, { travelSeconds?: number; homeSeconds?: number }> {
  const trips = new Map<string, { travelSeconds?: number; homeSeconds?: number }>();
  for (const one of segments) {
    if (one.kind !== "trip" || one.seconds === undefined) {
      continue;
    }
    const id = one.home ? stops.find((stop) => stop.end === one.from)?.id : one.toStop;
    if (id !== undefined) {
      trips.set(id, { ...trips.get(id), ...(one.home ? { homeSeconds: one.seconds } : { travelSeconds: one.seconds }) });
    }
  }
  return trips;
}

/**
 * The other work of a row with the trips that still hold once a work item is placed among it (as the server counts a
 * saved trip only when its document names the stop now before it): the trip into the stop the work item now comes
 * just before, and the trip home after the stop it now comes just after, are not known and count as none. `sent`
 * answers the trips of a stop whose document the drop will send (boardTravelMove.ts, dropTrips): the server counts a
 * sent document's trips first, so they stand in place of the row's.
 */
export function knownTrips<T extends { readonly id?: string; readonly start: string; readonly end: string }>(
  others: readonly T[],
  trips: ReadonlyMap<string, { travelSeconds?: number; homeSeconds?: number }>,
  placed: MsSpan,
  sent?: (id: string) => { travelSeconds?: number; homeSeconds?: number } | undefined,
): (T & { travelSeconds?: number; homeSeconds?: number })[] {
  const ordered = [...others].sort((one, other) => Date.parse(one.start) - Date.parse(other.start));
  return ordered.map((one, index) => {
    const own = one.id === undefined ? undefined : sent?.(one.id);
    if (own) {
      return { ...one, ...own };
    }
    const known = one.id === undefined ? undefined : trips.get(one.id);
    const before = ordered[index - 1];
    const after = ordered[index + 1];
    const justBefore = placed.end <= Date.parse(one.start) && (before === undefined || placed.start >= Date.parse(before.end));
    const justAfter = placed.start >= Date.parse(one.end) && (after === undefined || placed.end <= Date.parse(after.start));
    return {
      ...one,
      ...(known?.travelSeconds !== undefined && !justBefore ? { travelSeconds: known.travelSeconds } : {}),
      ...(known?.homeSeconds !== undefined && !justAfter ? { homeSeconds: known.homeSeconds } : {}),
    };
  });
}

// ---------------------------------------------------------------- what a row draws

/** A break the board draws on a row, in ms. */
export type RowBreak =
  /**
   * A fixed break: always at its times. `skipped`: the plan in review holds work at its actual times (finished work or
   * work under way) that the break overlaps and that leaves before the break ends, so the break is not taken (the work
   * item is named by its id; skippedBy).
   */
  | { readonly kind: "fixed"; readonly start: number; readonly end: number; readonly skipped?: string }
  /**
   * A floating break: its window, its length, and its moment: the plan's in review (`planned`), else derived from the
   * day's work. No moment: the day has no room for it. `late`: the plan's break ends after its latest end (held work
   * filled the window), and the plan breaks "Max floating break end time (hard)".
   */
  | {
      readonly kind: "floating";
      readonly window: MsSpan;
      readonly minutes: number;
      readonly moment?: MsSpan;
      readonly planned?: true;
      readonly late?: true;
      /** The derived moment is taken where the resource is, before the trip that follows (deriveBreak). */
      readonly beforeTrip?: true;
    };

/** A floating break of the plan in review: its resource's row, its moment and whether it ends late. */
export interface PlannedBreak extends MsSpan {
  readonly row: string;
  readonly late?: true;
}

/**
 * Work a plan holds at its actual times (the plan's `held`: finished work and work under way, each at its record's
 * times), in ms. Its end is its departure: finished work leaves at its actual departure, its record's end; work under
 * way has none, and the end of its service stands for it, also its record's end (Visit.breakConflictSeconds in the fork).
 */
export interface HeldStop extends MsSpan {
  readonly id: string;
}

/**
 * The held work a fixed break is skipped for, by the fork's rule (Visit.breakConflictSeconds, LocatedBreaks): Timefold's
 * actual times page, "Breaks overlapping with actual times", applies a fixed break to a visit's schedule only if it
 * ends at or before the visit's actual departure, and otherwise skips it for that visit with no warning
 * (https://docs.timefold.ai/field-service-routing/latest/real-time-planning/real-time-planning-actual-times). So a
 * break that overlaps held work and ends after it leaves is skipped; one that ends by then is taken. The first such
 * work item by start; undefined when there is none.
 */
export function skippedBy(fixed: MsSpan, held: readonly HeldStop[]): string | undefined {
  return [...held].sort((one, other) => one.start - other.start).find((work) => fixed.start < work.end && fixed.end > work.start && fixed.end > work.end)?.id;
}

/**
 * A row's breaks for the dates read. `breaks` are the read's, `free` the row's working hours less its Not available time
 * while that rule is on, `stops` the row's work as the board draws it, with the trips into them where known. In review,
 * `planned` gives the plan's own moment of a window it answers (the break of the plan whose start lies in the window or
 * that ends late after it), unless the planner changed that day (`keeps`), and `held` the row's work the plan holds at
 * its actual times, which a fixed break may be skipped for (skippedBy).
 */
export function rowBreaks(input: {
  readonly breaks: readonly DayBreak[];
  readonly free: readonly MsSpan[];
  readonly stops: readonly BreakStop[];
  readonly planned?: readonly PlannedBreak[];
  readonly keeps?: (window: MsSpan) => boolean;
  readonly held?: readonly HeldStop[];
}): RowBreak[] {
  return input.breaks.map((one): RowBreak => {
    if (one.minutes === undefined) {
      const skipped = skippedBy(one, input.held ?? []);
      return { end: one.end, kind: "fixed", start: one.start, ...(skipped === undefined ? {} : { skipped }) };
    }
    const window = { end: one.end, start: one.start };
    // The plan's break of this window: one that starts in it, or a late one (held work filled the window) that starts
    // after it and before the row's next window.
    const nextWindow = Math.min(...input.breaks.filter((other) => other.minutes !== undefined && other.start > one.start).map((other) => other.start));
    const ofWindow = (planned: PlannedBreak): boolean => planned.start >= window.start && (planned.start < window.end || (planned.late === true && planned.start < nextWindow));
    const plan = input.keeps === undefined || input.keeps(window) ? input.planned?.find(ofWindow) : undefined;
    if (plan) {
      return { kind: "floating", minutes: one.minutes, moment: { end: plan.end, start: plan.start }, planned: true, window, ...(plan.late ? { late: true as const } : {}) };
    }
    const moment = deriveBreak(one.start, one.end, one.minutes, input.free, input.stops);
    return { kind: "floating", minutes: one.minutes, window, ...(moment ? { moment: { end: moment.end, start: moment.start } } : {}), ...(moment?.beforeTrip ? { beforeTrip: true as const } : {}) };
  });
}

/**
 * The stop a break is taken at, for the map's stop (brief S21, section 4, the map): a break taken on arrival is the next
 * stop's (Timefold drives first when it can), one taken before the trip the stop's before it; with no stop on one
 * side, the other's. Undefined when the break has no moment or the day has no stop.
 */
export function stopOfBreak<S extends MsSpan & { readonly id: string }>(one: RowBreak, stops: readonly S[]): S | undefined {
  const at = momentOf(one);
  if (!at) {
    return undefined;
  }
  const sorted = [...stops].sort((a, b) => a.start - b.start);
  const next = sorted.find((stop) => stop.start >= at.end);
  const before = [...sorted].reverse().find((stop) => stop.end <= at.start);
  return one.kind === "floating" && one.beforeTrip ? (before ?? next) : (next ?? before);
}

/**
 * When a break is taken, where its pill is drawn: the moment of a floating break, the times of a fixed one; none when
 * it has no room, or when it is skipped (it is not taken: no pill, no stop, no time in the efficiency bar's Breaks).
 */
export const momentOf = (one: RowBreak): MsSpan | undefined => (one.kind === "fixed" ? (one.skipped === undefined ? { end: one.end, start: one.start } : undefined) : one.moment);

/** The seconds of the breaks of a row that lie in `window`: each break's length where it has a moment (the efficiency bar's Breaks). */
export function breakSeconds(breaks: readonly RowBreak[], window: MsSpan): number {
  let seconds = 0;
  for (const one of breaks) {
    const at = momentOf(one);
    if (at) {
      seconds += Math.max(0, Math.min(at.end, window.end) - Math.max(at.start, window.start)) / 1000;
    }
  }
  return seconds;
}

/** A break pill's look at a width in px (brief S21, section 4): the glyph from 24 px, a pill from 6 px, a 2 px tick from 1 px, else no mark. */
export function breakLook(px: number): "glyph" | "pill" | "tick" | "none" {
  if (px >= 24) return "glyph";
  if (px >= 6) return "pill";
  if (px >= 1) return "tick";
  return "none";
}
