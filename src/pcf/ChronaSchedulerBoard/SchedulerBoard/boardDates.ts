import { type DateNames, formatClock, formatDayLabel, type HourFormat, toDisplayZone } from "@chrona/scheduler-ui";

import { type AskedDates, instantText, type ReadDates } from "./boardRead";

/*
 * The dates a read asks for, as local dates of the scheduler. The board package's dates are dates on the scheduler's
 * clock already (their year, month and day are read from the local fields), so a date is written as it reads: no time
 * zone is needed to ask, and none is borrowed. The server turns the dates into instants and holds the overlap rule
 * (design.md section 10, The board's read); nothing of it is here.
 *
 * Before the first answer the board does not know the scheduler's today, the date it opens on. It sends its own
 * moment and the dates it would show for each date that moment is somewhere on earth, and the server takes the entry
 * of the date the moment is on the scheduler's clock: a load is exact, and three calls, at every hour.
 */

/** A date on the scheduler's clock: its year, month and day are read from the local fields, as the board package's dates are. */
type Wall = Date;

/** The clocks on earth run from 12 hours behind UTC to 14 hours ahead. */
const BEHIND_MS = 12 * 3_600_000;
const AHEAD_MS = 14 * 3_600_000;

const two = (value: number): string => String(value).padStart(2, "0");

/** A wall date as the read takes it: `YYYY-MM-DD`. */
export function localDate(wall: Wall): string {
  return `${String(wall.getFullYear()).padStart(4, "0")}-${two(wall.getMonth() + 1)}-${two(wall.getDate())}`;
}

/**
 * The dates of a window of whole days: its first day and the day after its last. Undefined for a window that does not
 * start and end at midnight: such dates cannot be asked as days, and no day is rounded to.
 */
export function datesOfWindow(window: { readonly start: Wall; readonly end: Wall }): ReadDates | undefined {
  const whole = (wall: Wall): boolean => wall.getHours() === 0 && wall.getMinutes() === 0 && wall.getSeconds() === 0 && wall.getMilliseconds() === 0;
  if (!whole(window.start) || !whole(window.end) || window.end.getTime() <= window.start.getTime()) {
    return undefined;
  }
  return { endBefore: localDate(window.end), first: localDate(window.start) };
}

/**
 * Whether the dates on screen wait for their answer: the board shows dates (`windowKey` the dates read, `shownKey`
 * the dates drawn) and the answer it holds is for other dates, for resources judged for other dates, or there is
 * none. False before the board has dates at all: then nothing is drawn that an answer could be missing for. It is
 * worked out from what the board holds as it draws, so it is true from the first draw of the new dates, before the
 * read for them has started.
 */
export function datesAwaitAnswer(held: { readonly windowKey: string; readonly resourceKey: string } | undefined, windowKey: string | undefined, shownKey: string | undefined): boolean {
  if (windowKey === undefined || shownKey === undefined) {
    return false;
  }
  return !held || held.windowKey !== windowKey || held.resourceKey !== shownKey;
}

/** Every date that is today on some clock at the instant `now`: two or three days. */
export function todaysOnEarth(now: Date): Wall[] {
  const days: Wall[] = [];
  const first = new Date(now.getTime() - BEHIND_MS);
  const last = new Date(now.getTime() + AHEAD_MS);
  const end = Date.UTC(last.getUTCFullYear(), last.getUTCMonth(), last.getUTCDate());
  for (let at = Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), first.getUTCDate()); at <= end; at += 86_400_000) {
    const day = new Date(at);
    days.push(new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate()));
  }
  return days;
}

/**
 * What a read asks for. With the date the board shows (`day`), the dates around it. Before the board has one, the
 * dates around each date that is today somewhere at `now`, for the server to pick its own today's. `datesFor` is the
 * board's rule for the dates read around a day. Undefined when a day's dates are not whole days.
 */
export function askedDates(day: Wall | undefined, now: Date, datesFor: (day: Wall) => { readonly start: Wall; readonly end: Wall }): AskedDates | undefined {
  if (day) {
    const dates = datesOfWindow(datesFor(day));
    return dates ? { dates } : undefined;
  }
  const days = [];
  for (const today of todaysOnEarth(now)) {
    const dates = datesOfWindow(datesFor(today));
    if (!dates) {
      return undefined;
    }
    days.push({ ...dates, today: localDate(today) });
  }
  return { datesByToday: { at: instantText(now), days } };
}

/**
 * An instant on the scheduler's clock as a time, with its day when that is not the day `nowMs` is on that clock:
 * "10:00" or "10:00, Fri 27 Nov" (the time first, so a sentence's "after" reads on in every language). Undefined when
 * it can't be written: no time zone or hour format was read, or the text is no instant. No zone is borrowed.
 */
export function sayInstantOnClock(instant: string, nowMs: number, zone: string | undefined, hourFormat: HourFormat | undefined, names: DateNames): string | undefined {
  const at = new Date(instant);
  if (!zone || !hourFormat || Number.isNaN(at.getTime())) {
    return undefined;
  }
  const wall = toDisplayZone(at, zone);
  const today = toDisplayZone(new Date(nowMs), zone);
  const clock = formatClock(wall, hourFormat);
  return localDate(wall) === localDate(today) ? clock : `${clock}, ${formatDayLabel(wall, names)}`;
}
