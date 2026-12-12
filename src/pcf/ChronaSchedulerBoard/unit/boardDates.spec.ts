/**
 * The dates a read asks for (SchedulerBoard/boardDates.ts): local dates of the scheduler, written as the board
 * package's dates read. The board holds no instants and no overlap rule: the server makes both.
 */
import assert from "node:assert/strict";

import { englishDateNames, resolveWindowForScale } from "@chrona/scheduler-ui";

import { askedDates, datesAwaitAnswer, datesOfWindow, localDate, sayInstantOnClock, todaysOnEarth } from "../SchedulerBoard/boardDates";

const wall = (year: number, month: number, day: number, hour = 0): Date => new Date(year, month - 1, day, hour);
const week = (day: Date): { start: Date; end: Date } => resolveWindowForScale(day, { representation: "timeline", timeScale: "week", weekStartsOn: 1 });
const oneDay = (day: Date): { start: Date; end: Date } => resolveWindowForScale(day, { representation: "topDown", timeScale: "week", weekStartsOn: 1 });

// A date is written as it reads on the scheduler's clock, whatever this machine's time zone is.
assert.equal(localDate(wall(2026, 11, 16)), "2026-11-16");
assert.equal(localDate(wall(2026, 3, 9, 23)), "2026-03-09");
assert.equal(localDate(wall(987, 1, 5)), "0987-01-05");

// The dates of a window of whole days: its first day and the day after its last. A week that holds a daylight saving
// change is seven dates like any other: its length in hours is the server's to work out.
assert.deepEqual(datesOfWindow(week(wall(2026, 11, 18))), { endBefore: "2026-11-23", first: "2026-11-16" });
assert.deepEqual(datesOfWindow(week(wall(2026, 10, 25))), { endBefore: "2026-10-26", first: "2026-10-19" });
assert.deepEqual(datesOfWindow(week(wall(2026, 3, 29))), { endBefore: "2026-03-30", first: "2026-03-23" });
assert.deepEqual(datesOfWindow(oneDay(wall(2026, 3, 29))), { endBefore: "2026-03-30", first: "2026-03-29" });
// A window that is not whole days has no dates: no day is rounded to.
assert.equal(datesOfWindow({ end: wall(2026, 11, 17), start: wall(2026, 11, 16, 6) }), undefined);
assert.equal(datesOfWindow({ end: wall(2026, 11, 16, 18), start: wall(2026, 11, 16) }), undefined);
assert.equal(datesOfWindow({ end: wall(2026, 11, 16), start: wall(2026, 11, 16) }), undefined);

// Every date that is today somewhere: two, or three while the earliest and the latest clocks are two dates apart.
assert.deepEqual(todaysOnEarth(new Date("2026-11-18T09:00:00Z")).map(localDate), ["2026-11-17", "2026-11-18"]);
assert.deepEqual(todaysOnEarth(new Date("2026-11-18T10:30:00Z")).map(localDate), ["2026-11-17", "2026-11-18", "2026-11-19"]);
assert.deepEqual(todaysOnEarth(new Date("2026-11-18T13:00:00Z")).map(localDate), ["2026-11-18", "2026-11-19"]);

// With the date the board shows: the dates around it, exactly.
assert.deepEqual(askedDates(wall(2026, 11, 18), new Date("2026-11-18T09:00:00Z"), week), { dates: { endBefore: "2026-11-23", first: "2026-11-16" } });
// Before the board has one: the dates around each date that could be the scheduler's today, for the server to pick.
assert.deepEqual(askedDates(undefined, new Date("2026-11-18T09:00:00.250Z"), week), {
  datesByToday: {
    at: "2026-11-18T09:00:00Z",
    days: [
      { endBefore: "2026-11-23", first: "2026-11-16", today: "2026-11-17" },
      { endBefore: "2026-11-23", first: "2026-11-16", today: "2026-11-18" },
    ],
  },
});
// At the week's turn the dates differ by the day: Sunday 22 November is the old week, Monday 23 the new one.
assert.deepEqual(askedDates(undefined, new Date("2026-11-22T20:00:00Z"), week), {
  datesByToday: {
    at: "2026-11-22T20:00:00Z",
    days: [
      { endBefore: "2026-11-23", first: "2026-11-16", today: "2026-11-22" },
      { endBefore: "2026-11-30", first: "2026-11-23", today: "2026-11-23" },
    ],
  },
});
// Dates that are not whole days are not asked.
assert.equal(askedDates(wall(2026, 11, 18), new Date(), () => ({ end: wall(2026, 11, 19), start: wall(2026, 11, 18, 6) })), undefined);
assert.equal(askedDates(undefined, new Date(), () => ({ end: wall(2026, 11, 19), start: wall(2026, 11, 18, 6) })), undefined);


// An instant on the scheduler's clock: the time, and the day when that is not today there. Midnight UTC is 10:00 in
// Brisbane (UTC+10, no daylight saving) and 01:00 in Berlin in winter.
const midnightUtc = "2026-11-27T00:00:00.000Z";
const at = (text: string): number => new Date(text).getTime();
// 08:00 on the 27th in Brisbane: the same day there.
assert.equal(sayInstantOnClock(midnightUtc, at("2026-11-26T22:00:00Z"), "Australia/Brisbane", "24", englishDateNames), "10:00");
assert.equal(sayInstantOnClock(midnightUtc, at("2026-11-26T22:00:00Z"), "Australia/Brisbane", "12", englishDateNames), "10am");
// 15:00 on the 26th in Brisbane: the next day there, so the day is written after the time.
const nextDay = sayInstantOnClock(midnightUtc, at("2026-11-26T05:00:00Z"), "Australia/Brisbane", "24", englishDateNames);
assert.ok(nextDay?.startsWith("10:00, ") && nextDay.includes("27"), String(nextDay));
// 22:00 on the 26th in Berlin: 01:00 the next day.
assert.ok(sayInstantOnClock(midnightUtc, at("2026-11-26T21:00:00Z"), "Europe/Berlin", "24", englishDateNames)?.startsWith("01:00, "));
// Nothing is written without the zone, the hour format or a real instant: no zone is borrowed.
assert.equal(sayInstantOnClock(midnightUtc, at("2026-11-26T05:00:00Z"), undefined, "24", englishDateNames), undefined);
assert.equal(sayInstantOnClock(midnightUtc, at("2026-11-26T05:00:00Z"), "Australia/Brisbane", undefined, englishDateNames), undefined);
assert.equal(sayInstantOnClock("soon", at("2026-11-26T05:00:00Z"), "Australia/Brisbane", "24", englishDateNames), undefined);

// The dates on screen wait for their answer from the draw that shows them: the answer held is for other dates, its
// resources were judged for other dates, or there is none. The same dates on both do not wait.
const day17 = "2026-11-17|2026-11-18";
const day18 = "2026-11-18|2026-11-19";
const week47 = "2026-11-16|2026-11-23";
assert.equal(datesAwaitAnswer({ resourceKey: day18, windowKey: week47 }, week47, day18), false);
assert.equal(datesAwaitAnswer({ resourceKey: day18, windowKey: day18 }, day17, day17), true);
assert.equal(datesAwaitAnswer({ resourceKey: day18, windowKey: week47 }, week47, day17), true);
assert.equal(datesAwaitAnswer({ resourceKey: day17, windowKey: day18 }, day17, day17), true);
assert.equal(datesAwaitAnswer(undefined, week47, day18), true);
// Before the board has dates, nothing is drawn that an answer could be missing for.
assert.equal(datesAwaitAnswer(undefined, undefined, undefined), false);
assert.equal(datesAwaitAnswer({ resourceKey: day18, windowKey: day18 }, undefined, undefined), false);

console.log("boardDates tests passed");
