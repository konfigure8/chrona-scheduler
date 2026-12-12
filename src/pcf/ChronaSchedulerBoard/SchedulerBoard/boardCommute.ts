/*
 * The commute allowances on the board: two settings of the scheduler's setup, one pair for every resource (Matt
 * 2026-11-23: "We need 2 settings"; "I think on resource level requires to much data entry and can be a source of
 * confusion"; "an aallowance of 30 mins in place of commute"; a depot team sets 0). The minutes come with the read's
 * answer, beside the travel time adjustment. The solver keeps Timefold's
 * bounds (the shift-hours page, sections 3 and 4,
 * https://docs.timefold.ai/field-service-routing/latest/vehicle-resource-constraints/shift-hours-and-overtime): the first
 * trip leaves no earlier than the day's start less the start allowance (`minStartTime`) and arrives no earlier than the
 * day's start (`minFirstVisitArrivalTime`); the trip home arrives by the day's end plus the end allowance (`maxEndTime`).
 * Off, an allowance is 0 and the bounds are today's. The board's drop check and its Timeline judge the day's first trip
 * and trip home by the same rule as the plug-in's manual save (AdapterCommute.cs): both are tested against
 * packages/chrona-contracts/cases/adapter/commute/bounds.json. No React and no PCF types.
 */

/** The commute allowances in whole minutes, 0 where the trip is inside the working day. */
export interface Allowances {
  readonly before: number;
  readonly after: number;
}

export const NO_ALLOWANCES: Allowances = { after: 0, before: 0 };

/**
 * Whether the read's commute allowance is the shape the board draws: absent, or whole minutes from 1 to 240 (the
 * read answers none for 0). Any other value is not read as no allowance: the trips would be judged by bounds the
 * solver does not keep.
 */
export function isAllowance(value: unknown): value is number | undefined {
  return value === undefined || (typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 240);
}

/** The day's first trip as the solver plans it: when it leaves and arrives, whether it reaches the stop by its start, and the time free for it (seconds). */
export interface FirstTrip {
  readonly departs: number;
  readonly arrives: number;
  readonly fits: boolean;
  readonly free: number;
}

/** The first trip of `seconds` from a day starting at `dayStart` (ms) to a stop starting at `stopStart`. */
export function firstTrip(dayStart: number, beforeMinutes: number, seconds: number, stopStart: number): FirstTrip {
  const earliest = dayStart - beforeMinutes * 60_000;
  const arrives = Math.max(earliest + seconds * 1000, dayStart);
  const departs = arrives - seconds * 1000;
  return { arrives, departs, fits: arrives <= stopStart, free: Math.max(0, Math.round((stopStart - departs) / 1000)) };
}

/** The trip home: when it arrives, the latest it may, whether it fits, and the time free for it (seconds). */
export interface TripHome {
  readonly arrives: number;
  readonly latest: number;
  readonly fits: boolean;
  readonly free: number;
}

/** The trip home of `seconds` from a stop ending at `stopEnd` (ms) on a day ending at `dayEnd`. */
export function tripHome(dayEnd: number, afterMinutes: number, seconds: number, stopEnd: number): TripHome {
  const latest = dayEnd + afterMinutes * 60_000;
  const arrives = stopEnd + seconds * 1000;
  return { arrives, fits: arrives <= latest, free: Math.max(0, Math.round((latest - stopEnd) / 1000)), latest };
}
