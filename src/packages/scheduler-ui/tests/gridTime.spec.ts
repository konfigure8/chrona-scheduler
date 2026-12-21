import { asksStartTime, dayAnswer, dayTakesDrop, fitsOfDay, gridTimeResult, itemLengthMinutes, minuteOfDay, parseTimeOfDay, reasonsOf } from "../src/gridTime";
import { computeCellDropResult, type ChangeVerdict } from "../src/interactions";
import type { SchedulerUiEvent } from "../src/types";

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
  }
}

/** A work-list item with no time, as the board's host maps it in Date range: a placeholder start at the epoch, 65 minutes long. */
function undatedItem(moves?: "row" | "rowAndStart"): SchedulerUiEvent {
  return {
    end: new Date(65 * 60_000),
    id: "wo-1",
    ...(moves ? { moves } : {}),
    resourceId: "nobody",
    start: new Date(0),
    status: "needsCover",
    title: "WO-1",
    undated: true,
  };
}

const wall = (date: Date): string => `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()} ${date.getHours()}:${String(date.getMinutes()).padStart(2, "0")}`;

/** The zones the placeholder read differently in: 10:00 in Brisbane, 19:00 in New York, 01:00 in Berlin. */
const ZONES = ["Australia/Brisbane", "America/New_York", "Europe/Berlin", "UTC"];

function inZone<T>(zone: string, run: () => T): T {
  const before = process.env.TZ;
  process.env.TZ = zone;
  try {
    return run();
  } finally {
    if (before === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = before;
    }
  }
}

function asksForWorkWithNoTime(): void {
  assertEqual(asksStartTime(undatedItem("rowAndStart")), true, "work with no time that a drag may give one asks for its start");
  assertEqual(asksStartTime(undatedItem()), true, "work with no time and no lock asks for its start");
  // Manual and Fixed date: a drag changes the row only, so a drop gives no time and nothing is asked.
  assertEqual(asksStartTime(undatedItem("row")), false, "work that keeps its time asks for none");
  assertEqual(asksStartTime({ ...undatedItem("rowAndStart"), pinned: true }), false, "pinned work asks for none");
  assertEqual(asksStartTime({ ...undatedItem("rowAndStart"), undated: false }), false, "work with a time asks for none");
}

/**
 * The defect: the grid moved the placeholder to the cell's day, so the time it checked and would save was the
 * browser's reading of the epoch. This is why a drop of such work must not go through computeCellDropResult.
 */
function placeholderTimeDependsOnTheBrowserZone(): void {
  const times = ZONES.map((zone) =>
    inZone(zone, () => {
      const item = undatedItem("rowAndStart");
      const day = new Date(2026, 10, 18);
      const delta = Math.round((new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime() - new Date(item.start.getFullYear(), item.start.getMonth(), item.start.getDate()).getTime()) / 86_400_000);
      return wall(computeCellDropResult(item, delta, "r-1").start).split(" ")[1];
    }),
  );
  assertEqual(times.join(","), "10:00,19:00,1:00,0:00", "the placeholder's time of day is the browser zone's (the old drop)");
}

function theChosenTimeIsTheSameInEveryBrowserZone(): void {
  const results = ZONES.map((zone) =>
    inZone(zone, () => {
      const item = undatedItem("rowAndStart");
      assertEqual(itemLengthMinutes(item), 65, `${zone}: the length is the placeholder's span`);
      const result = gridTimeResult(new Date(2026, 10, 18, 13, 45), 9 * 60 + 30, itemLengthMinutes(item), "r-1");
      return `${wall(result.start)}>${wall(result.end)}@${result.resourceId}`;
    }),
  );
  for (const one of results) {
    assertEqual(one, "2026-11-18 9:30>2026-11-18 10:35@r-1", "the start is the cell's day at the chosen time, the end one length later");
  }
  // Past midnight the end is on the next day, still one length later on the wall clock.
  const late = inZone("America/New_York", () => wall(gridTimeResult(new Date(2026, 10, 18), 23 * 60 + 30, 65, "r-1").end));
  assertEqual(late, "2026-11-19 0:35", "an end past midnight is on the next day");
  // The day a clock changes in the browser's zone (New York, 1 Nov 2026): the wall clock is kept.
  const change = inZone("America/New_York", () => {
    const result = gridTimeResult(new Date(2026, 10, 1), 30, 180, "r-1");
    return `${wall(result.start)}>${wall(result.end)}`;
  });
  assertEqual(change, "2026-11-1 0:30>2026-11-1 3:30", "a browser zone's clock change moves no wall time");
  assertEqual(wall(minuteOfDay(new Date(2026, 10, 18, 22, 10), 0)), "2026-11-18 0:00", "minute 0 is the day's midnight");
}

function readsTypedTimes(): void {
  const cases: readonly (readonly [string, number | undefined])[] = [
    ["9", 540],
    ["09:30", 570],
    ["9:30", 570],
    ["930", 570],
    ["9.30", 570],
    ["9am", 540],
    ["9:30 PM", 21 * 60 + 30],
    ["9:30pm", 21 * 60 + 30],
    ["12am", 0],
    ["12pm", 720],
    ["12:15 a.m.", 15],
    ["14:00", 840],
    ["14h30", 870],
    ["0:00", 0],
    ["23:59", 1439],
    ["", undefined],
    ["24:00", undefined],
    ["13pm", undefined],
    ["0am", undefined],
    ["9:75", undefined],
    ["noon", undefined],
    ["9:3", undefined],
    ["-9", undefined],
  ];
  for (const [text, minutes] of cases) {
    assertEqual(parseTimeOfDay(text), minutes, `"${text}"`);
  }
}

function findsTheEarliestTimeThatFits(): void {
  const allow: ChangeVerdict = { kind: "allow" };
  const warn: ChangeVerdict = { kind: "warn", reason: "Outside working hours" };
  const block: ChangeVerdict = { kind: "block", reason: "Overlaps" };
  let asked = 0;
  // Working hours 8:00 to 12:00 warn outside; 8:00 to 9:00 is taken.
  const fit = fitsOfDay(30, (minutes) => {
    asked += 1;
    return minutes >= 480 && minutes < 540 ? block : minutes >= 480 && minutes < 720 ? allow : warn;
  });
  assertEqual(asked, 48, "each step of the day is checked once");
  assertEqual(fit.pending, false, "checked");
  assertEqual(fit.first, 540, "the earliest allowed time, before any with a warning");
  assertEqual(fit.fits.length, 46, "every time that is not refused is offered");
  assertEqual(fit.fits.includes(480), false, "a refused time is not offered");
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 600 ? block : warn)).first, 600, "no allowed time: the earliest with a warning");
  // From the board's day start: the first allowed time from 8:00 on, not midnight's; an allowed time before it when none follows; a warned one last.
  assertEqual(fitsOfDay(30, () => allow).first, 0, "no day start: midnight");
  assertEqual(fitsOfDay(30, () => allow, 480).first, 480, "the first allowed time from the day's start on");
  assertEqual(fitsOfDay(30, (minutes) => (minutes === 480 ? block : allow), 480).first, 510, "the day's start is taken: the next");
  assertEqual(fitsOfDay(30, (minutes) => (minutes < 300 ? allow : block), 480).first, 0, "nothing allowed from the day's start on: the earliest before it");
  assertEqual(fitsOfDay(30, (minutes) => (minutes >= 480 ? warn : minutes === 60 ? allow : block), 480).first, 60, "an allowed time before the day's start goes before a warned one after it");
  assertEqual(fitsOfDay(30, (minutes) => (minutes >= 600 ? warn : block), 480).first, 600, "no allowed time: the first warned one from the day's start on");
  const none = fitsOfDay(15, () => block);
  assertEqual(none.first, undefined, "no time fits: nothing is filled in");
  assertEqual(none.fits.length, 0, "no time fits: nothing is offered");
  assertEqual(none.reasons?.join("|"), "Overlaps", "no time fits, all for one reason: the reason");
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 600 ? block : warn)).reasons, undefined, "a time fits: no reason");
  // The host can't check yet: the search stops at once and says so, it does not guess.
  let waited = 0;
  const pending = fitsOfDay(5, () => {
    waited += 1;
    return { kind: "block", pending: true };
  });
  assertEqual(pending.pending, true, "pending");
  assertEqual(pending.first, undefined, "pending: nothing is filled in");
  assertEqual(waited, 1, "pending: the search stops at the first answer");
  let most = 0;
  fitsOfDay(5, () => {
    most += 1;
    return allow;
  });
  assertEqual(most, 288, "the search is bounded by the day's steps");
}

/** A check that failed is told as that, with what failed and the host's way to read again: never as a day no time fits on. */
function tellsAFailedCheck(): void {
  const retry = (): void => undefined;
  const failed = fitsOfDay(60, (minutes) => (minutes === 0 ? { kind: "block", reason: "Overlaps" } : { kind: "block", reason: "Couldn't load the details.", retry, unchecked: true }));
  assertEqual(JSON.stringify(failed.failed), JSON.stringify(["Couldn't load the details."]), "what failed");
  assertEqual(failed.retry, retry, "the host's way to read again");
  assertEqual(failed.reasons, undefined, "no reason of a time that does not fit");
  assertEqual(failed.first, undefined, "no time is offered");
  assertEqual(failed.pending, false, "it does not wait");
  assertEqual(failed.fits.length, 0, "nothing was searched");
  const silent = fitsOfDay(60, () => ({ kind: "block", unchecked: true }));
  assertEqual(JSON.stringify(silent.failed), "[]", "a failed check with no reason is still a failed check");
}

/**
 * A day no time fits on says why (Matt 2026-12-10), as the reason the day can't work and never every reason some hour
 * can't (agent design, not ruled): the reasons every refused time shares; else the reasons of the times that came
 * closest to fitting; several reasons that differ by a name as the one without it; three lines at most.
 */
function saysWhyNoTimeFits(): void {
  const due = "Must end by Tue 8 Dec 17:00";
  const skill = "Missing skill: Gas";
  const refused = (...reasons: string[]): ChangeVerdict => ({ kind: "block", reason: reasons.join(" · "), reasons });
  // Every time is past the window; the mornings also overlap other work, the evenings are outside working hours.
  const shared = fitsOfDay(60, (minutes) => (minutes < 720 ? refused("Overlaps WO-1, 00:00-12:00", due, skill) : refused(due, "Outside working hours", skill)));
  assertEqual(shared.first, undefined, "no time fits");
  assertEqual(shared.reasons?.join("|"), `${due}|${skill}`, "the reasons every time of the day gives, in the host's order");
  // No reason is common to the day: the reasons of the times that give the fewest, each once, in the order the day meets them.
  const apart = fitsOfDay(60, (minutes) => (minutes < 480 ? refused("Outside working hours") : minutes < 960 ? refused("Overlaps WO-1, 08:00-16:00") : refused("Outside working hours", "Not available then")));
  assertEqual(apart.reasons?.join("|"), "Outside working hours|Overlaps WO-1, 08:00-16:00", "no reason in common: the reasons of the times with the fewest");
  // A full day (seen 2026-12-10): the night is outside working hours, the last hour also past the window, and each
  // time inside working hours overlaps one of five work items or leaves the break no room.
  const overlaps = "Overlaps other work";
  const outside = (...reasons: string[]): ChangeVerdict => ({ ...refused(...reasons), outsideTime: true });
  const over = (name: string): ChangeVerdict => ({ ...refused(`Overlaps ${name}`), reasonsInGeneral: { [`Overlaps ${name}`]: overlaps } });
  const full = fitsOfDay(60, (minutes) => {
    const hour = minutes / 60;
    if (hour === 23) {
      return outside("Must end by Sat 12 Dec 12am", "Outside working hours");
    }
    if (hour < 8 || hour >= 17) {
      return outside("Outside working hours");
    }
    return hour === 12 ? refused("Leaves no room for the break") : over(`WO-30${18 + Math.min(4, Math.floor((hour - 8) / 2))}`);
  });
  assertEqual(full.reasons?.join("|"), `${overlaps}|Leaves no room for the break`, "a full day: why the times inside working hours are refused, the overlaps as one line");
  // Every time of the day is outside working hours or the window: those are the day's reasons.
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 720 ? outside("Outside working hours") : outside("Outside working hours", "Must end by noon"))).reasons?.join("|"), "Outside working hours", "outside all day: said");
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 720 ? outside("Outside working hours") : outside("Must end by noon"))).reasons?.join("|"), "Outside working hours|Must end by noon", "no time inside: the fewest among the times outside");
  // A missing skill refuses every time: it alone is said, whatever else refuses some of them.
  const unskilled = fitsOfDay(60, (minutes) => (minutes < 480 ? outside(skill, "Outside working hours") : minutes < 1380 ? refused(skill) : outside("Must end by Sat 12 Dec 12am", skill, "Outside working hours")));
  assertEqual(unskilled.reasons?.join("|"), skill, "the reason every time shares wins");
  // Overlaps: one work item is named; several are one line; every time overlapping some work is a shared reason.
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 720 ? over("WO-1") : refused("Not available then"))).reasons?.join("|"), "Overlaps WO-1|Not available then", "one overlap keeps its name");
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 720 ? over("WO-1") : minutes < 900 ? over("WO-2") : outside("Overlaps WO-2", "Outside working hours"))).reasons?.join("|"), overlaps, "every time overlaps some work: the one line");
  assertEqual(fitsOfDay(60, () => over("WO-1")).reasons?.join("|"), "Overlaps WO-1", "every time overlaps the same work: named");
  // Three lines at most, the first the day meets.
  assertEqual(fitsOfDay(60, (minutes) => refused(`Reason ${Math.floor(minutes / 300)}`)).reasons?.join("|"), "Reason 0|Reason 1|Reason 2", "at most three lines");
  assertEqual(fitsOfDay(60, () => refused("A", "B", "C", "D")).reasons?.join("|"), "A|B|C", "at most three shared lines");
  // A verdict with one line and no list is one reason.
  assertEqual(fitsOfDay(60, (minutes) => ({ kind: "block", reason: minutes < 600 ? "Overlaps" : "Not available then" })).reasons?.join("|"), "Overlaps|Not available then", "one-line verdicts are one reason each");
  assertEqual(reasonsOf({ reason: "A · B", reasons: ["A", "B"] }).join("|"), "A|B", "the host's list goes before its line");
  assertEqual(reasonsOf({}).length, 0, "no reason: none");
  // A refusal that gives no reason shares none with the others, which are still said.
  const partly = fitsOfDay(60, (minutes) => (minutes < 600 ? { kind: "block" } : refused(due)));
  assertEqual(partly.reasons?.join("|"), due, "a refusal with no reason hides none of the others'");
  assertEqual(fitsOfDay(60, () => ({ kind: "block" })).reasons, undefined, "no refusal gives a reason: none is made up");
  // Pending ends the search with nothing said.
  assertEqual(fitsOfDay(60, (minutes) => (minutes < 600 ? refused(due) : { kind: "block", pending: true })).reasons, undefined, "the host can't check yet: no reason");
}

/**
 * A host that takes blocked changes and decides itself (BoardExtension.takesBlockedChanges; Matt 2026-12-10: "workforce
 * let's overrides happend for manual drops") is handed a day no time fits on, as it is handed a blocked timed drop.
 */
function aHostThatTakesBlockedChangesTakesADayNoTimeFitsOn(): void {
  const allow: ChangeVerdict = { kind: "allow" };
  const block: ChangeVerdict = { kind: "block", reason: "Overlaps" };
  const none = fitsOfDay(60, () => block);
  const some = fitsOfDay(60, (minutes) => (minutes === 540 ? allow : block));
  const pending = fitsOfDay(60, () => ({ kind: "block", pending: true }));
  const failed = fitsOfDay(60, () => ({ kind: "block", reason: "Rules couldn't be read", unchecked: true }));
  // Without the switch: as before.
  for (const takes of [undefined, false]) {
    assertEqual(dayAnswer(none, takes), "refused", "no time fits: refused");
    assertEqual(dayTakesDrop(none, takes), false, "no time fits: no drop");
    assertEqual(dayAnswer(some, takes), "fits", "a time fits");
    assertEqual(dayTakesDrop(some, takes), true, "a time fits: the drop asks");
    assertEqual(dayAnswer(pending, takes), "pending", "not checked yet");
    assertEqual(dayTakesDrop(pending, takes), true, "not checked yet: the dialog waits");
    assertEqual(dayAnswer(failed, takes), "failed", "the check failed");
    assertEqual(dayTakesDrop(failed, takes), false, "the check failed: no drop");
  }
  // With it: a day no time fits on is the host's to decide; nothing else changes.
  assertEqual(dayAnswer(none, true), "hostDecides", "no time fits, the host takes blocked changes: it decides");
  assertEqual(dayTakesDrop(none, true), true, "no time fits, the host takes blocked changes: the drop asks");
  assertEqual(dayAnswer(some, true), "fits", "a time fits, with the switch");
  assertEqual(dayTakesDrop(some, true), true, "a time fits, with the switch: the drop asks");
  assertEqual(dayAnswer(pending, true), "pending", "not checked yet, with the switch");
  assertEqual(dayTakesDrop(pending, true), true, "not checked yet, with the switch: the dialog waits");
  // A failed check is no verdict to override: refused on every host (AGENTS.md 0.1).
  assertEqual(dayAnswer(failed, true), "failed", "the check failed, with the switch: still failed");
  assertEqual(dayTakesDrop(failed, true), false, "the check failed, with the switch: no drop");
  // A day whose every time the host says it does not take (ChangeVerdict.refused) is refused on that host too; a day
  // with one time it would take is still its to decide.
  const never = fitsOfDay(60, () => ({ ...block, refused: true }));
  assertEqual(dayAnswer(never, true), "refused", "the host takes no time of the day: refused");
  assertEqual(dayTakesDrop(never, true), false, "the host takes no time of the day: no drop");
  const oneTaken = fitsOfDay(60, (minutes) => (minutes === 540 ? block : { ...block, refused: true }));
  assertEqual(dayAnswer(oneTaken, true), "hostDecides", "the host would take one time: it decides");
}

asksForWorkWithNoTime();
aHostThatTakesBlockedChangesTakesADayNoTimeFitsOn();
saysWhyNoTimeFits();
tellsAFailedCheck();
placeholderTimeDependsOnTheBrowserZone();
theChosenTimeIsTheSameInEveryBrowserZone();
readsTypedTimes();
findsTheEarliestTimeThatFits();
console.log("gridTime.spec passed");
