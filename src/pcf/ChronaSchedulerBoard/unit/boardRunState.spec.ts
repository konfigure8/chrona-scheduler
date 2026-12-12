/**
 * What the run's two dialogs show (SchedulerBoard/boardRunState.ts): each refusal of a count or a start in the
 * planner's words with what to do, from the saved faults of chr_AdapterStartRun in
 * packages/chrona-contracts/cases/adapter/run-fault and the other codes the action refuses with; what is left out and
 * why; the days typed; the four steps; the live figure; and when the board stops following a run.
 */
import { leftOutOfTravel, outsideWork, sayLeftOutOutside } from "../SchedulerBoard/boardTravelCoverage";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { type RunRefusal, type RunStatus, TRAVEL_FAILURE_CODES } from "../SchedulerBoard/boardRun";
import {
  MAX_MISSES,
  OVERDUE_MARGIN_SECONDS,
  type RefusalPlan,
  type RunView,
  daysTyped,
  fewerDaysHelp,
  keepNoRoad,
  noRoadOf,
  sayDistance,
  saySpan,
  sayStepTime,
  sayTravel,
  sayTravelFailure,
  sayTravelTime,
  travelTone,
  withSetupTravel,
  withStatus,
  digitsTyped,
  limitMissing,
  sayTimeLimit,
  ended,
  finished,
  overdue,
  picksUp,
  progressOf,
  runNames,
  sayLeftOut,
  sayRefusal,
  stepList,
  stepRefused,
  startTimesOf,
  stepSeconds,
  stepsOf,
  windowDays,
  workLeftOut,
  working,
} from "../SchedulerBoard/boardRunState";
import { SHIPPED_LANGUAGES, boardWordsFor, englishBoardWords, namedWords, tableInSentence } from "../SchedulerBoard/boardStrings";
import { sayLength } from "../SchedulerBoard/boardManual";

// The board's words as a board with no table names of its own says them: the control's words for a resource and a work item (namedWords).
const words = namedWords(englishBoardWords, {}, (name) => name.toLowerCase());

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter", "run-fault");
interface Fault { code: string; message: string; parameters?: { name: string; value: string }[] }
const adapter = (from: Fault, status = 400): RunRefusal => ({ adapter: true, code: from.code, message: from.message, parameters: Object.fromEntries((from.parameters ?? []).map((one) => [one.name, one.value])), status });
const fault = (file: string): RunRefusal => adapter(JSON.parse(readFileSync(join(CASES, file), "utf8")) as Fault);
const refusal = (code: string, parameters: Record<string, string> = {}, message = "The server’s own sentence."): RunRefusal => ({ adapter: true, code, message, parameters, status: 400 });

const inText = (name: string): string => tableInSentence(name, 1033, "en-US");
const names = runNames({ resources: "Technicians", work: "Work Orders", workItem: "Work Order" }, words, inText);
const number = (value: number): string => new Intl.NumberFormat("en-US").format(value);
const NOW = Date.parse("2026-11-21T10:00:00Z");
const say = (from: RunRefusal, what: "count" | "start" = "start", plan: Omit<RefusalPlan, "nowMs"> = {}) => sayRefusal(from, what, words, names, number, inText, { ...plan, nowMs: NOW });

// ---------------------------------------------------------------- the names
assert.deepEqual(names, { resources: { Table: "Technicians", table: "technicians" }, work: { Table: "Work Orders", table: "work orders" }, workItem: { Table: "Work Order", table: "work order" } });
// A table the read answered no name for is said with the control's own word.
assert.deepEqual(runNames({}, words, inText), { resources: { Table: "Resources", table: "resources" }, work: { Table: "Work items", table: "work items" }, workItem: { Table: "Work item", table: "work item" } });

// ---------------------------------------------------------------- each refusal, one sentence with what to do
// The saved faults of the action.
// No account (brief S18, the states table): who can connect is told where, who cannot asks an administrator; when the
// plan's read could not say which, the count is asked again.
assert.deepEqual(say(fault("not-connected.json"), "count", { canConnect: true }), {
  action: "settings",
  kind: "noAccount",
  sentence: "Auto Schedule needs a Chrona account. Drag and drop works without one. Connect Chrona in Scheduler settings.",
  tone: "warning",
});
assert.deepEqual(say(fault("not-connected.json"), "count", { canConnect: false }), {
  kind: "noAccount",
  sentence: "Auto Schedule needs a Chrona account. Drag and drop works without one. Ask an administrator to connect Chrona in Scheduler settings.",
  tone: "warning",
});
assert.deepEqual(say(fault("not-connected.json"), "count"), { action: "retry", kind: "noAccount", sentence: "Auto Schedule needs a Chrona account. Drag and drop works without one.", tone: "warning" });
assert.deepEqual(say(fault("planned-by-hand.json")), {
  action: "settings",
  kind: "byHand",
  sentence: "This scheduler is planned by hand, so Auto Schedule doesn’t run. Change the planning mode in Scheduler settings to use it.",
  tone: "warning",
});
assert.deepEqual(say(fault("window-not-set.json")), { action: "settings", kind: "windowNotSet", sentence: "This scheduler’s planning window isn’t set. Set it in Scheduler settings.", tone: "warning" });
assert.deepEqual(say(fault("nothing-ready.json")), { kind: "noWork", sentence: "No work orders are ready to schedule in these dates. Fix the marked ones on the board, then run again.", tone: "warning" });
assert.deepEqual(say(fault("too-many-work-items.json")), { kind: "tooMany", sentence: "This run would schedule 2,001 work orders, and one run takes up to 2,000. Plan fewer days.", tone: "warning" });
// A run already going: the planner follows it.
assert.deepEqual(say(fault("run-in-flight.json")), { action: "follow", kind: "inFlight", runId: "dc4205c9-9390-41a7-85de-af6fca8194ff", sentence: "Auto Schedule is already running for this scheduler.", tone: "warning" });

// No setup, and a draft never activated: the board's own sentences for them.
assert.equal(say(refusal("prerequisite_missing", { draft: "false" })).sentence, "This scheduler isn’t set up yet. Set it up in Scheduler settings.");
assert.deepEqual([say(refusal("prerequisite_missing", { draft: "true" })).kind, say(refusal("prerequisite_missing", { draft: "true" })).action], ["draft", "settings"]);
// No resource ready with available time.
assert.equal(say(refusal("prerequisite_missing", { resources: "0", visits: "4" })).sentence, "No technicians are ready with available time in these dates. Fix the marked ones on the board, then run again.");
// The setup needs repair.
assert.deepEqual([say(refusal("invalid_config")).kind, say(refusal("invalid_config")).sentence, say(refusal("invalid_config")).action], ["repair", "This scheduler’s setup needs repair. Fix it in Scheduler settings.", "settings"]);
// A table the planner cannot read, named as a sentence writes it.
assert.equal(say(refusal("forbidden", { tableName: "Work Orders" })).sentence, "You don’t have access to the table work orders. Ask your administrator for Read access.");
// The reads ran out of their time.
assert.deepEqual(say(refusal("capacity_exceeded", { days: "7", mostDays: "7", resourcesRead: "3", seconds: "60", workRead: "2" })), { kind: "tooSlow", sentence: "Reading your records took too long. Plan fewer days, then try again.", tone: "warning" });

// Chrona's own refusal is worded by Chrona's code, not by what the HTTP status means: 402 above the free resources reads
// Chrona's numbers, with the trial and Subscribe (the saved fault of the start, and the count's own refusal).
const overFree = {
  kind: "overFree",
  offer: { subscribe: true, trial: true },
  sentence: "This run would bring Auto Schedule to 6 technicians this month, and 5 are free. Start a free trial or subscribe, or plan fewer technicians with Which technicians.",
  tone: "warning",
};
assert.deepEqual(say(fault("free-resources-exceeded.json")), overFree);
assert.deepEqual(say(fault("free-resources-exceeded.json"), "count"), overFree);
// Once the trial was used: Subscribe alone; and once it has ended, that comes first.
const used = refusal("forbidden", { apiCode: "free_people_exceeded", free: "5", resources: "9", status: "402", step: "submit", trialUsed: "true" });
assert.deepEqual(say(used), { kind: "overFree", offer: { subscribe: true }, sentence: "This run would bring Auto Schedule to 9 technicians this month, and 5 are free. Subscribe, or plan fewer technicians with Which technicians.", tone: "warning" });
const trialOver = { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 4, resourcesWithRequest: 9, state: "over_free" as const, trialEndsAt: "2026-11-01T00:00:00Z", trialUsed: true };
assert.equal(say(used, "count", { allowance: trialOver }).sentence, "Your free trial has ended. This run would bring Auto Schedule to 9 technicians this month, and 5 are free. Subscribe, or plan fewer technicians with Which technicians.");
// Too many starts in a minute (429 rate_limited, solve_rate): why, and Try again.
assert.deepEqual(say(refusal("capacity_exceeded", { apiCode: "rate_limited", reason: "solve_rate", retryAfterSeconds: "23", status: "429", step: "submit" })), {
  action: "retry",
  kind: "tooOften",
  sentence: "Auto Schedule was started too many times in a minute. Try again in a minute.",
  tone: "warning",
});
// Every place kept for free runs is in use (429 rate_limited, free_places): why, and Try again, at a count and at a start.
for (const what of ["start", "count"] as const) {
  assert.deepEqual(say(refusal("capacity_exceeded", { apiCode: "rate_limited", reason: "free_places", status: "429", step: "submit" }), what), {
    action: "retry",
    kind: "freePlaces",
    sentence: "Every place for a free Auto Schedule run is in use right now. Try again in a minute.",
    tone: "warning",
  });
}
// free_people_exceeded without its numbers as their shape is no number the board makes up: Chrona's sentence under the control's.
for (const broken of [{ free: "5", trialUsed: "false" }, { free: "five", resources: "6", trialUsed: "false" }, { free: "5", resources: "6" }, { free: "0", resources: "6", trialUsed: "false" }] as Record<string, string>[]) {
  assert.equal(say(refusal("forbidden", { apiCode: "free_people_exceeded", status: "402", step: "submit", ...broken })).kind, "chrona", JSON.stringify(broken));
}
// The day's solver time is used (402 quota_exceeded, daily_solver_time): why and what to do, and no Try again, at a count
// and at a start. An account no one has signed in to the Chrona Portal for is told to sign in.
const dayUsed = (more: Record<string, string>): RunRefusal => refusal("forbidden", { apiCode: "quota_exceeded", reason: "daily_solver_time", resetsAt: "2026-11-27T00:00:00.000Z", status: "402", step: "submit", ...more });
// The board writes when the day starts again on the scheduler’s clock, from Chrona’s resetsAt.
const clock = { sayInstant: (instant: string): string | undefined => (instant === "2026-11-27T00:00:00.000Z" ? "10:00 AM" : undefined) };
for (const what of ["start", "count"] as const) {
  assert.deepEqual(say(dayUsed({ account: "free", limitMinutes: "200" }), what, clock), { kind: "dayUsed", sentence: "Today’s 200 minutes of Auto Schedule time are used. Run Auto Schedule again after 10:00 AM.", tone: "warning" });
  assert.deepEqual(say(dayUsed({ account: "paid", limitMinutes: "1000" }), what, clock), { kind: "dayUsed", sentence: "Today’s 1,000 minutes of Auto Schedule time are used. Run Auto Schedule again after 10:00 AM.", tone: "warning" });
  assert.deepEqual(say(dayUsed({ account: "unclaimed", limitMinutes: "50" }), what), {
    kind: "dayUsed",
    sentence: "Auto Schedule has 50 minutes a day until someone from your organization signs in to the Chrona Portal, and today’s are used. Sign in to the Chrona Portal for more.",
    tone: "warning",
  });
}
// Without its minutes, or without the time on the scheduler’s clock, the board makes none up: Chrona’s own sentence, and still no Try again.
const unsaid = { detail: "The server’s own sentence.", kind: "chrona", sentence: "Chrona didn’t start the run.", tone: "error" };
assert.deepEqual(say(dayUsed({ account: "free" }), "start", clock), unsaid);
assert.deepEqual(say(dayUsed({ account: "free", limitMinutes: "200" })), unsaid);
assert.deepEqual(say(dayUsed({ account: "free", limitMinutes: "200", resetsAt: "soon" }), "start", clock), unsaid);
// Any other quota_exceeded keeps Chrona's sentence and Try again.
assert.equal(say(refusal("forbidden", { apiCode: "quota_exceeded", status: "402", step: "submit" })).action, "retry");
// A payment that didn't go through: Plan and billing.
assert.deepEqual(say(refusal("forbidden", { apiCode: "payment_required", status: "402", step: "session" }), "count"), {
  kind: "payment",
  offer: { billing: true },
  sentence: "Auto Schedule is paused because Chrona’s last payment didn’t go through.",
  tone: "warning",
});
// Chrona couldn't check the plan (503 plans_unreadable, or the count's session or allowance unanswered, or past its
// timeout): Try again and Plan and billing (Matt 2026-11-21), never a plan taken as allowed.
const checkFailed = { action: "retry", kind: "planCheck", offer: { billing: true }, sentence: "Chrona couldn’t check your plan, so the run can’t start. Try again in a moment.", tone: "error" };
assert.deepEqual(say(refusal("service_unavailable", { apiCode: "plans_unreadable", status: "503", step: "allowance" }), "count"), checkFailed);
assert.deepEqual(say(refusal("service_unavailable", { step: "allowance" }), "count"), checkFailed);
assert.deepEqual(say(refusal("service_unavailable", { step: "session" }), "count"), checkFailed);
assert.deepEqual(say(refusal("service_unavailable", { seconds: "30", step: "allowance" }), "count"), {
  ...checkFailed,
  sentence: "Chrona didn’t answer in 30 seconds, so the run can’t start. Try again in a moment.",
});
// A code of Chrona's the control has no words for: its own sentence, then Chrona's.
assert.deepEqual(say(refusal("forbidden", { apiCode: "consent_required", status: "403", step: "session" }, "Chrona didn’t open a solve session, so no run was started: consent is required.")), {
  action: "retry",
  detail: "Chrona didn’t open a solve session, so no run was started: consent is required.",
  kind: "chrona",
  sentence: "Chrona didn’t start the run.",
  tone: "error",
});
// Chrona could not be reached; and Chrona took the request and did not answer (the same id starts no second run).
assert.deepEqual(say(refusal("service_unavailable", { step: "session" })), { action: "retry", kind: "unreachable", sentence: "Couldn’t reach Chrona, so no run started. Try again in a moment.", tone: "error" });
assert.deepEqual(say(refusal("service_unavailable", { seconds: "30", step: "submit" })), { action: "retry", kind: "startUnknown", sentence: "Chrona didn’t answer in time. Try again: it won’t start a second run.", tone: "error" });
// Nothing answered at all: the connection.
assert.deepEqual(say({ adapter: false, code: "network", message: "Failed to fetch", parameters: {}, status: 0 }), { action: "retry", kind: "noConnection", sentence: "Couldn’t reach the server. Check your connection, then try again.", tone: "error" });
// A refusal with no words of the control's: what did not happen, with the server's sentence under it. Never dropped.
assert.deepEqual(say(refusal("invalid_data", { setting: "anchor" }), "count"), { action: "retry", detail: "The server’s own sentence.", kind: "other", sentence: "Couldn’t count what this run will schedule. Try again in a moment.", tone: "error" });
assert.deepEqual(say(refusal("invalid_data", { setting: "anchor" }), "start"), { action: "retry", detail: "The server’s own sentence.", kind: "other", sentence: "Auto Schedule couldn’t start. Try again in a moment.", tone: "error" });
// Dataverse's own failure has no sentence of the adapter's to show: the cause stays in the log.
assert.deepEqual(say({ adapter: false, code: "500", message: "Object reference not set.", parameters: {}, status: 500 }, "count"), { action: "retry", kind: "other", sentence: "Couldn’t count what this run will schedule. Try again in a moment.", tone: "error" });
// A disabled user is no missing table access.
assert.equal(say(refusal("forbidden", {}, "Your user is disabled, so you can’t start a run.")).detail, "Your user is disabled, so you can’t start a run.");

// ---------------------------------------------------------------- what is left out, the largest reason first
const leftOut = [
  { count: 1, what: "workNotReady" as const },
  { count: 1, what: "workOutsideWindow" as const },
  { count: 3, what: "heldWork" as const },
  { count: 2, what: "resourcesNotReady" as const },
];
assert.equal(workLeftOut(leftOut), 5);
assert.deepEqual(sayLeftOut(leftOut, words, names, number), { reasons: "3 held in place, 1 not ready, 1 outside these dates", title: "5 work orders will be left out", total: 5 });
assert.deepEqual(sayLeftOut([{ count: 1, what: "workNotReady" }], words, names, number), { reasons: "1 not ready", title: "1 work order will be left out", total: 1 });
// Not ready work at a place outside the travel regions is said with that reason, apart from the rest (Matt 2026-11-25).
assert.deepEqual(sayLeftOut([{ count: 1, outsideRegions: 1, what: "workNotReady" }], words, names, number), { reasons: "1 outside the regions Chrona covers", title: "1 work order will be left out", total: 1 });
assert.deepEqual(sayLeftOut([{ count: 3, outsideRegions: 1, what: "workNotReady" }, { count: 1, what: "heldWork" }], words, names, number), {
  reasons: "2 not ready, 1 held in place, 1 outside the regions Chrona covers",
  title: "4 work orders will be left out",
  total: 4,
});
// Nothing of the work is left out: no warning. Resources left out are not work.
assert.equal(sayLeftOut([{ count: 2, what: "resourcesNoAvailableTime" }], words, names, number), undefined);
assert.equal(sayLeftOut([], words, names, number), undefined);
// Each group of the work not ready says its own reason (the brief: "the reason per group"): no location, outside the regions, and the rest.
assert.deepEqual(sayLeftOut([{ count: 2, noLocation: 1, outsideRegions: 1, what: "workNotReady" }], words, names, number), {
  reasons: "1 without a location, 1 outside the regions Chrona covers",
  title: "2 work orders will be left out",
  total: 2,
});
assert.equal(sayLeftOut([{ count: 4, noLocation: 2, what: "workNotReady" }], words, names, number)?.reasons, "2 not ready, 2 without a location");

// Work a run leaves out is no place of the board's travel or its map; the notice names it and gives no advice on Plan travel.
{
  const ready = { causes: [], id: "a", status: "ready" as const };
  const outside = { causes: [{ code: "outside_travel_regions" }], id: "b", status: "notReady" as const };
  const empty = { causes: [{ code: "value_empty" }], id: "c", status: "notReady" as const };
  assert.deepEqual([leftOutOfTravel(ready), leftOutOfTravel(outside), leftOutOfTravel(empty), leftOutOfTravel(ready, true), leftOutOfTravel(undefined)], [false, true, true, true, false]);
  assert.deepEqual(outsideWork([ready, outside, empty]).map((one) => one.id), ["b"]);
  const nameOf = (id: string): string | undefined => (id === "b" ? "WO-3125" : undefined);
  assert.equal(sayLeftOutOutside([], nameOf, words, names, number), undefined);
  const one = sayLeftOutOutside([{ id: "b" }], nameOf, words, names, number);
  assert.deepEqual(one, { detail: "Outside the regions: WO-3125", sentence: "Auto Schedule and travel leave out 1 work order: its place is outside the regions Chrona covers." });
  const two = sayLeftOutOutside([{ id: "b" }, { id: "x" }], nameOf, words, names, number);
  assert.equal(two?.sentence, "Auto Schedule and travel leave out 2 work orders: their places are outside the regions Chrona covers.");
  for (const said of [one?.sentence ?? "", two?.sentence ?? "", words.sbTravelReadOutside, words.sbMapOutside, words.sbRunTravelOutside, words.sbTravelOutOutside, words.sbTravelUpOutside]) {
    assert.doesNotMatch(said, /USA|Canada|Europe|Australia|New Zealand/, said);
  }
  assert.doesNotMatch((one?.sentence ?? "") + (two?.sentence ?? ""), /Plan travel|can’t work out/);
}
assert.equal(sayLeftOut([{ count: 1200, what: "workOutsideWindow" }], words, names, number)?.title, "1,200 work orders will be left out");

// ---------------------------------------------------------------- the days typed
assert.deepEqual(["1", "7", " 3 ", "0", "8", "", "2.5", "-1", "x"].map((text) => daysTyped(text, 7)), [1, 7, 3, undefined, undefined, undefined, undefined, undefined, undefined]);
// A refusal that named no most: any whole number from 1 is taken, and the server checks the days.
assert.deepEqual(["1", "8", "0", "", "x"].map((text) => daysTyped(text, undefined)), [1, 8, undefined, undefined, undefined]);
// The refusals that fewer days answer keep the days field in the start dialog.
assert.deepEqual([say(fault("too-many-work-items.json")).kind, say(refusal("capacity_exceeded", { days: "7", mostDays: "7", resourcesRead: "3", seconds: "60", workRead: "2" })).kind, say(fault("not-connected.json")).kind, undefined].map(fewerDaysHelp), [true, true, false, false]);
// The field takes digits only, as they are typed; anything else leaves it as it was.
assert.deepEqual([digitsTyped("7", "70"), digitsTyped("7", ""), digitsTyped("7", "7a"), digitsTyped("7", "-7"), digitsTyped("14", "140")], ["70", "", "7", "7", "14"]);

// ---------------------------------------------------------------- the four steps
const view = (rest: Partial<RunView> & Pick<RunView, "phase">): RunView => ({ operationId: "5b2f6c1e-9d0a-4c3b-8e47-0a1b2c3d4e5f", ...rest });
// The start is one call: one spinner on the first step, the three ticked together when it answers.
assert.deepEqual(stepsOf(view({ phase: "starting" })), ["active", "waiting", "waiting", "waiting", "waiting", "waiting"]);
// Sent, and nothing reported of the solver yet: Starting the solver works, and Scheduling waits.
assert.deepEqual(stepsOf(view({ phase: "scheduling" })), ["done", "done", "done", "done", "active", "waiting"]);
assert.deepEqual(stepsOf(view({ phase: "stopping" })), ["done", "done", "done", "done", "active", "waiting"]);
assert.deepEqual(stepsOf(view({ phase: "completed" })), ["done", "done", "done", "done", "done", "done"]);
assert.deepEqual(stepsOf(view({ phase: "stopped" })), ["done", "done", "done", "done", "done", "done"]);
// Stopped before a plan: the step neither ended nor failed.
// Stopped before a plan: the step is stopped, not waiting.
assert.deepEqual(stepsOf(view({ phase: "stoppedNothing" })), ["done", "done", "done", "done", "stopped", "waiting"]);
assert.deepEqual(stepsOf(view({ failure: { at: "scheduling", why: "failed" }, phase: "failed" })), ["done", "done", "done", "done", "failed", "waiting"]);
// A refused start marks the step the refusal names: the read, the check of what was built, or the call to Chrona.
assert.deepEqual([stepRefused(fault("not-connected.json")), stepRefused(fault("window-not-set.json")), stepRefused(refusal("capacity_exceeded", { resourcesRead: "3", seconds: "60" }))], [0, 0, 0]);
assert.deepEqual([stepRefused(fault("nothing-ready.json")), stepRefused(fault("too-many-work-items.json"))], [1, 1]);
assert.deepEqual([stepRefused(fault("run-in-flight.json")), stepRefused(refusal("service_unavailable", { step: "session" }))], [2, 2]);
assert.equal(stepRefused({ adapter: false, code: "network", message: "", parameters: {}, status: 0 }), 0);
assert.deepEqual(stepsOf(view({ failure: { at: "start", refusal: fault("not-connected.json") }, phase: "failed" })), ["failed", "waiting", "waiting", "waiting", "waiting", "waiting"]);
assert.deepEqual(stepsOf(view({ failure: { at: "start", refusal: fault("nothing-ready.json") }, phase: "failed" })), ["done", "failed", "waiting", "waiting", "waiting", "waiting"]);
assert.deepEqual(stepsOf(view({ failure: { at: "start", refusal: fault("run-in-flight.json") }, phase: "failed" })), ["done", "done", "failed", "waiting", "waiting", "waiting"]);
assert.deepEqual(stepList(view({ failure: { at: "start", refusal: fault("nothing-ready.json") }, phase: "failed" })), [
  { name: "reading", state: "done" },
  { name: "checking", state: "failed" },
  { name: "sending", state: "waiting" },
  { name: "starting", state: "waiting" },
  { name: "scheduling", state: "waiting" },
]);
assert.deepEqual([working(undefined), working(view({ phase: "starting" })), working(view({ phase: "stopping" })), working(view({ phase: "completed" })), working(view({ phase: "failed" }))], [false, true, true, false, false]);

// ---------------------------------------------------------------- the live figure: scenarios as a counter, time as a bar
// Matt 2026-11-19: "the scenarios as a counter, time as a progress bar". Both are the run's status's own: the solver's
// count (scenariosEvaluated) and the time used since its start against its own limit (spentLimit).
const status = (rest: Partial<RunStatus> & Pick<RunStatus, "status">): RunStatus => ({ id: "run", submitted: "2026-11-18T01:00:00.000Z", ...rest });
const at = (text: string): number => Date.parse(text);
// Queued: no time has been used and nothing is evaluated, and no number is shown.
assert.deepEqual(progressOf(status({ limitSeconds: 60, status: "SOLVING_SCHEDULED" }), at("2026-11-18T01:00:05Z")), { queued: true });
// Working: the count as reported, and the time against the run's own limit.
assert.deepEqual(progressOf(status({ limitSeconds: 60, scenarios: 1_234_567, active: "2026-11-18T00:59:42.000Z", solving: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:00:24.400Z")), {
  elapsedSeconds: 23,
  fraction: 23 / 60,
  limitSeconds: 60,
  queued: false,
  scenarios: 1_234_567,
});
// Before the solver has counted a step the count is absent, never 0 or a guess.
assert.deepEqual(progressOf(status({ limitSeconds: 30, solving: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:00:03Z")), { elapsedSeconds: 2, fraction: 2 / 30, limitSeconds: 30, queued: false });
// Past the limit the bar is full, never over; a clock behind the server's never shows a time below zero.
assert.deepEqual(progressOf(status({ limitSeconds: 60, solving: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:02:01Z")), { elapsedSeconds: 120, fraction: 1, limitSeconds: 60, queued: false });
assert.deepEqual(progressOf(status({ limitSeconds: 60, solving: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T00:59:00Z")), { elapsedSeconds: 0, fraction: 0, limitSeconds: 60, queued: false });
// No status read yet, a started run that reports no limit, a run that ended: no figure. None is made up; a started run
// with no limit is the failure the hook shows (limitMissing).
assert.equal(progressOf(undefined, at("2026-11-18T01:00:05Z")), undefined);
assert.equal(progressOf(status({ active: "2026-11-18T01:00:01.000Z", solving: "2026-11-18T01:00:02.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:00:05Z")), undefined);
assert.equal(progressOf(status({ limitSeconds: 60, status: "SOLVING_COMPLETED" }), at("2026-11-18T01:00:05Z")), undefined);
assert.deepEqual(
  [
    limitMissing(status({ active: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" })),
    limitMissing(status({ limitSeconds: 60, active: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" })),
    limitMissing(status({ status: "SOLVING_SCHEDULED" })),
    limitMissing(status({ status: "SOLVING_COMPLETED" })),
  ],
  [true, false, false, false],
);
// The bar's label: the run's own limit, with units, numbers as the locale writes them. The time used is the bar's fill.
assert.deepEqual([sayTimeLimit(60, words), sayTimeLimit(32, words), sayTimeLimit(90, words)], ["Up to 1 min", "Up to 32 s", "Up to 1 min 30 s"]);
assert.equal(sayTimeLimit(90, { sbRunMinutes: "{minutes} Min.", sbRunMinutesSeconds: "{minutes} Min. {seconds} Sek.", sbRunSeconds: "{seconds} Sek.", sbRunTimeLimit: "Bis zu {limit}" }, (value) => `<${value}>`), "Bis zu <1> Min. <30> Sek.");
// The counter as each language writes a number: thousands separators of the locale.
const counted = 1_234_567;
assert.deepEqual(
  ["en-US", "de-DE", "fr-FR", "nl-NL", "pt-BR", "es-ES", "it-IT", "pt-PT"].map((locale) => new Intl.NumberFormat(locale).format(counted)),
  ["1,234,567", "1.234.567", "1 234 567", "1.234.567", "1.234.567", "1.234.567", "1.234.567", "1 234 567"],
);
// A span inside a sentence names its units, from the strings.
assert.deepEqual([saySpan(5, words), saySpan(60, words), saySpan(65, words), saySpan(600, words), saySpan(0, words), saySpan(-4, words)], ["5 s", "1 min", "1 min 5 s", "10 min", "0 s", "0 s"]);
assert.equal(saySpan(65, { sbRunMinutes: "{minutes} Min.", sbRunMinutesSeconds: "{minutes} Min. {seconds} Sek.", sbRunSeconds: "{seconds} Sek." }, (value) => `<${value}>`), "<1> Min. <5> Sek.");

// ---------------------------------------------------------------- the time each step took (Matt 2026-11-23)
// Every time is the run's own, from its status; the board's clock only counts the step in progress.
const timed = status({ active: "2026-11-18T01:00:13.400Z", completed: "2026-11-18T01:00:43.400Z", solving: "2026-11-18T01:00:15.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_COMPLETED" });
// Scheduling: from the instant the solver took the run to the run's end. Starting the solver: from the run sent to the
// solver to the solver taking it. Travel times: from the worker taking the run to the run sent to the solver.
assert.equal(stepSeconds("scheduling", "done", timed, at("2026-11-18T02:00:00Z")), 28.4);
assert.equal(stepSeconds("starting", "done", timed, at("2026-11-18T02:00:00Z")), 1.6);
assert.equal(stepSeconds("travel", "done", timed, at("2026-11-18T02:00:00Z")), 12.4);
// Reading, Checking and Sending: what the start action measured for its read, its check and its send, in whole
// milliseconds, once the call has answered. The run's status and the board's clock play no part in them.
const startTook = { check: 12, read: 1840, send: 2310 };
assert.deepEqual(
  (["reading", "checking", "sending"] as const).map((name) => stepSeconds(name, "done", timed, at("2026-11-18T01:00:50Z"), startTook)),
  [1.84, 0.012, 2.31],
);
assert.deepEqual(
  (["reading", "checking", "sending"] as const).map((name) => stepSeconds(name, "done", undefined, at("2026-11-18T01:00:50Z"), startTook)),
  [1.84, 0.012, 2.31],
);
// A step the start was refused in took until the refusal; a step it did not reach has none, also when a time came for it.
assert.equal(stepSeconds("checking", "failed", undefined, 0, startTook), 0.012);
assert.equal(stepSeconds("sending", "waiting", undefined, 0, startTook), undefined);
// While the one call is in flight the board can't tell which of the three runs: nothing counts on any of them.
for (const name of ["reading", "checking", "sending"] as const) {
  assert.equal(stepSeconds(name, "active", timed, at("2026-11-18T01:00:50Z"), startTook), undefined);
  // An answer that carries no time of a part (a run this board follows and did not start): none, whatever the state.
  for (const state of ["active", "done", "failed"] as const) {
    assert.equal(stepSeconds(name, state, timed, at("2026-11-18T01:00:50Z")), undefined);
    assert.equal(stepSeconds(name, state, timed, at("2026-11-18T01:00:50Z"), {}), undefined);
  }
}
// The times of a view: the start's answer, or the refusal's own parameters for a start that was refused (each a whole number, else none).
assert.deepEqual(startTimesOf(view({ phase: "scheduling", started: { leftOut: [], resources: 3, revision: "r", runId: "run", heldBreaks: [], took: startTook, vehicles: [], visits: 5, window: { end: "2026-11-20T23:00:00Z", start: "2026-11-18T23:00:00Z" } } })), startTook);
assert.equal(startTimesOf(view({ phase: "scheduling", runId: "run" })), undefined);
assert.deepEqual(startTimesOf(view({ failure: { at: "start", refusal: fault("nothing-ready-timed.json") }, phase: "failed" })), { check: 12, read: 1840 });
assert.deepEqual(startTimesOf(view({ failure: { at: "start", refusal: refusal("service_unavailable", { readMilliseconds: "soon", sendMilliseconds: "-4", step: "submit" }) }, phase: "failed" })), {});
// The refusal reads as it did without its times: nothing ready, on the Checking step.
assert.equal(say(fault("nothing-ready-timed.json")).kind, "noWork");
assert.equal(stepRefused(fault("nothing-ready-timed.json")), 1);
// A step not reached has none.
assert.equal(stepSeconds("scheduling", "waiting", timed, at("2026-11-18T01:00:50Z")), undefined);
// The step in progress counts on the board's clock from its own start; a clock behind the server's never goes below zero.
const fillingNow = status({ started: "2026-11-18T01:00:01.000Z", status: "SOLVING_STARTED" });
assert.equal(stepSeconds("travel", "active", fillingNow, at("2026-11-18T01:00:08.500Z")), 7.5);
assert.equal(stepSeconds("travel", "active", fillingNow, at("2026-11-18T01:00:00Z")), 0);
assert.equal(stepSeconds("scheduling", "active", status({ active: "2026-11-18T01:00:02.000Z", limitSeconds: 60, solving: "2026-11-18T01:00:13.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:00:55Z")), 42);
// Queued, or no status read yet: nothing has started, so nothing is counted.
assert.equal(stepSeconds("travel", "active", status({ status: "SOLVING_SCHEDULED" }), at("2026-11-18T01:00:08Z")), undefined);
assert.equal(stepSeconds("scheduling", "active", status({ status: "SOLVING_SCHEDULED" }), at("2026-11-18T01:00:08Z")), undefined);
assert.equal(stepSeconds("scheduling", "active", undefined, at("2026-11-18T01:00:08Z")), undefined);
// A step the run ended on (failed, not finished, stopped) took until the run's end, where its status reports the end.
const endedOnTravel = status({ completed: "2026-11-18T01:02:05.000Z", failureCode: "travel_provider_unavailable", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_FAILED" });
assert.deepEqual(
  (["failed", "paused", "stopped"] as const).map((state) => stepSeconds("travel", state, endedOnTravel, at("2026-11-18T03:00:00Z"))),
  [124, 124, 124],
);
assert.equal(stepSeconds("scheduling", "stopped", status({ solving: "2026-11-18T01:00:01.000Z", completed: "2026-11-18T01:00:09.000Z", status: "SOLVING_INCOMPLETE" }), at("2026-11-18T03:00:00Z")), 8);
assert.equal(stepSeconds("scheduling", "failed", status({ solving: "2026-11-18T01:00:01.000Z", completed: "2026-11-18T01:00:03.000Z", status: "SOLVING_FAILED" }), at("2026-11-18T03:00:00Z")), 2);
// A time the status does not report is not shown: no end (a run the board lost), no start of the step, an end before its start.
assert.equal(stepSeconds("scheduling", "failed", status({ solving: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T03:00:00Z")), undefined);
assert.equal(stepSeconds("scheduling", "failed", status({ completed: "2026-11-18T01:00:31.000Z", status: "SOLVING_FAILED" }), at("2026-11-18T03:00:00Z")), undefined);
assert.equal(stepSeconds("scheduling", "done", status({ completed: "2026-11-18T01:00:31.000Z", status: "SOLVING_COMPLETED" }), at("2026-11-18T03:00:00Z")), undefined);
assert.equal(stepSeconds("travel", "done", status({ completed: "2026-11-18T01:00:31.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_COMPLETED" }), at("2026-11-18T03:00:00Z")), undefined);
assert.equal(stepSeconds("travel", "done", status({ active: "2026-11-18T01:00:13.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T03:00:00Z")), undefined);
assert.equal(stepSeconds("scheduling", "done", status({ solving: "2026-11-18T01:00:31.000Z", completed: "2026-11-18T01:00:01.000Z", status: "SOLVING_COMPLETED" }), at("2026-11-18T03:00:00Z")), undefined);
// In words: the run's own duration words. A step that ended in under a second reads "< 1 s", never "0 s"; the step in
// progress counts whole seconds up from "0 s".
assert.deepEqual([sayStepTime(30, false, words), sayStepTime(12.4, false, words), sayStepTime(72, false, words), sayStepTime(0.4, false, words), sayStepTime(0, false, words)], ["30 s", "12 s", "1 min 12 s", "< 1 s", "< 1 s"]);
assert.deepEqual([sayStepTime(0.4, true, words), sayStepTime(7.9, true, words), sayStepTime(65.2, true, words)], ["0 s", "7 s", "1 min 5 s"]);
assert.equal(sayStepTime(0.4, false, { sbRunMinutes: "{minutes} Min.", sbRunMinutesSeconds: "{minutes} Min. {seconds} Sek.", sbRunSeconds: "{seconds} Sek." }, (value) => `<${value}>`), "< <1> Sek.");

// ---------------------------------------------------------------- no retry without end
assert.equal(MAX_MISSES, 3);
// The board stops following a run after the longest a run may take plus the margin.
assert.equal(overdue(0, (60 + OVERDUE_MARGIN_SECONDS) * 1000, 60), false);
assert.equal(overdue(0, (60 + OVERDUE_MARGIN_SECONDS) * 1000 + 1, 60), true);

// ---------------------------------------------------------------- how a run ends
assert.deepEqual([ended(status({ status: "SOLVING_SCHEDULED" })), ended(status({ status: "SOLVING_ACTIVE" })), ended(status({ status: "SOLVING_COMPLETED" })), ended(status({ status: "SOLVING_INCOMPLETE" })), ended(status({ status: "SOLVING_FAILED" })), ended(status({ status: "DATASET_INVALID" }))], ["working", "working", "plan", "plan", "failed", "dataInvalid"]);
const running = view({ phase: "stopping", runId: "run", stopFailed: true });
const done = status({ status: "SOLVING_COMPLETED" });
assert.deepEqual(finished(running, done, { placed: 11, unassigned: 5 }), { operationId: running.operationId, phase: "completed", plan: { placed: 11, unassigned: 5 }, runId: "run", status: done });
const halted = status({ status: "SOLVING_INCOMPLETE" });
assert.equal(finished(running, halted, { placed: 2, unassigned: 3 }).phase, "stopped");
assert.equal(finished(running, halted, undefined).phase, "stoppedNothing");
// A completed run with no plan is an answer that can't be read, and is said as that.
assert.deepEqual(finished(running, done, undefined).failure, { at: "scheduling", why: "noPlan" });

// ---------------------------------------------------------------- a run that works out travel times (brief S17, S17.3)
// SOLVING_STARTED is a working state, never an answer the board can't read.
assert.equal(ended(status({ status: "SOLVING_STARTED" })), "working");
// The Travel times step: only for a run that works out travel times (the lead's answer 6); a travel-off run keeps four steps.
const filling = withStatus(view({ phase: "scheduling", runId: "run" }), status({ started: "2026-11-18T01:00:01.000Z", status: "SOLVING_STARTED" }));
assert.equal(filling.travel, true);
assert.deepEqual(stepList(filling), [
  { name: "reading", state: "done" },
  { name: "checking", state: "done" },
  { name: "sending", state: "done" },
  { name: "travel", state: "active" },
  { name: "starting", state: "waiting" },
  { name: "scheduling", state: "waiting" },
]);
assert.deepEqual(stepList(view({ phase: "scheduling" })).map((one) => one.name), ["reading", "checking", "sending", "starting", "scheduling"]);
assert.equal(withStatus(view({ phase: "scheduling" }), status({ status: "SOLVING_ACTIVE" })).travel, undefined);
// Once the run is sent to the solver, Travel times is ticked and stays listed, and Starting the solver works.
const sent = withStatus(filling, status({ active: "2026-11-18T01:04:59.000Z", limitSeconds: 60, started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }));
assert.deepEqual(stepsOf(sent), ["done", "done", "done", "done", "active", "waiting"]);
// A status read again that says the same is the same view (the board sets nothing for it); a status that says more is a new one.
assert.equal(withStatus(sent, status({ active: "2026-11-18T01:04:59.000Z", limitSeconds: 60, started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" })), sent);
assert.notEqual(withStatus(sent, status({ active: "2026-11-18T01:04:59.000Z", limitSeconds: 60, scenarios: 12, started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" })), sent);
// Once the solver took it, the run solves; the bar measures the solve, from solverStartedDateTime, never the fill or the solver's start.
const solving = withStatus(sent, status({ active: "2026-11-18T01:04:59.000Z", limitSeconds: 60, solving: "2026-11-18T01:05:01.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }));
assert.deepEqual(stepsOf(solving), ["done", "done", "done", "done", "done", "active"]);
assert.deepEqual(stepList(solving).map((one) => one.name), ["reading", "checking", "sending", "travel", "starting", "scheduling"]);
assert.deepEqual(progressOf(solving.status, at("2026-11-18T01:05:11Z")), { elapsedSeconds: 10, fraction: 10 / 60, limitSeconds: 60, queued: false });
// While the travel times are worked out there is no figure: no time of the solve has been used.
assert.equal(progressOf(filling.status, at("2026-11-18T01:03:00Z")), undefined);
// Sent, the solver not yet up: no time is drawn, as for a queued run.
assert.deepEqual(progressOf(status({ limitSeconds: 60, started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }), at("2026-11-18T01:00:05Z")), { queued: true });
// The solve's time is measured from solverStartedDateTime, never from the run's start: the travel times and the solver's start come before it.
assert.equal(stepSeconds("scheduling", "done", status({ active: "2026-11-18T01:04:40.000Z", solving: "2026-11-18T01:05:01.000Z", completed: "2026-11-18T01:05:31.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_COMPLETED" }), at("2026-11-18T02:00:00Z")), 30);
assert.equal(stepSeconds("travel", "done", status({ active: "2026-11-18T01:05:01.000Z", completed: "2026-11-18T01:05:31.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_COMPLETED" }), at("2026-11-18T02:00:00Z")), 300);
// Ended with a plan: every step ticked. Stopped while it worked out travel times: the mark on Travel times.
assert.deepEqual(stepsOf(finished(solving, status({ active: "2026-11-18T01:05:01.000Z", status: "SOLVING_COMPLETED" }), { placed: 4, travel: { parts: { between: { seconds: 2100 }, first: { seconds: 900 }, home: { seconds: 750 } }, seconds: 3750 }, unassigned: 1 })), ["done", "done", "done", "done", "done", "done"]);
// A plan of a run with travel that answers no travel totals is an answer that can't be read, never a plan without its travel.
assert.deepEqual(finished(solving, status({ active: "2026-11-18T01:05:01.000Z", status: "SOLVING_COMPLETED" }), { placed: 4, unassigned: 1 }).failure, { at: "scheduling", why: "noPlan" });
assert.equal(finished(solving, status({ active: "2026-11-18T01:05:01.000Z", status: "SOLVING_INCOMPLETE" }), { placed: 4, unassigned: 1 }).phase, "failed");
assert.deepEqual(stepsOf(finished(filling, status({ status: "SOLVING_INCOMPLETE" }), undefined)), ["done", "done", "done", "stopped", "waiting", "waiting"]);
assert.deepEqual(stepsOf(finished(solving, status({ active: "2026-11-18T01:04:59.000Z", solving: "2026-11-18T01:05:01.000Z", status: "SOLVING_INCOMPLETE" }), undefined)), ["done", "done", "done", "done", "done", "stopped"]);
// Failed for its travel times: the run is marked as one with travel (a board that picked it up never saw SOLVING_STARTED), and the mark is on Travel times.
const travelFailed = withStatus(view({ failure: { at: "scheduling", why: "failed" }, phase: "failed" }), status({ failureCode: "travel_provider_unavailable", status: "SOLVING_FAILED" }));
assert.deepEqual(stepList(travelFailed).map((one) => [one.name, one.state]), [
  ["reading", "done"],
  ["checking", "done"],
  ["sending", "done"],
  ["travel", "failed"],
  ["starting", "waiting"],
  ["scheduling", "waiting"],
]);
// A travel outcome that only warns is not finished, never Failed in red (ui-gate S17.3, finding 3): the step is paused;
// an error stays failed. The tone is the brief's table's, as sayTravelFailure says it.
const failedFor = (failureCode: string, failureParameters?: { locations?: number; most?: number; regions?: readonly string[]; retryAt?: string }): RunView =>
  withStatus(view({ failure: { at: "scheduling", why: "failed" }, phase: "failed" }), status({ failureCode, ...(failureParameters ? { failureParameters } : {}), status: "SOLVING_FAILED" }));
assert.equal(stepsOf(failedFor("travel_fill_incomplete"))[3], "paused");
assert.equal(stepsOf(failedFor("travel_allowance_used"))[3], "paused");
assert.equal(stepsOf(failedFor("travel_locations_over_limit", { locations: 1200, most: 1000 }))[3], "paused");
// Too many locations without its numbers is said as failed (sayTravelFailure), so it is marked failed too.
assert.equal(stepsOf(failedFor("travel_locations_over_limit"))[3], "failed");
// Places Chrona has no travel for wait on the planner's records and setup: paused with their numbers, failed without.
assert.equal(stepsOf(failedFor("travel_outside_coverage", { locations: 3 }))[3], "paused");
assert.equal(stepsOf(failedFor("travel_regions_mixed", { regions: ["eu", "au"] }))[3], "paused");
assert.deepEqual([stepsOf(failedFor("travel_outside_coverage"))[3], stepsOf(failedFor("travel_regions_mixed"))[3]], ["failed", "failed"]);
for (const code of ["travel_provider_unavailable", "travel_store_unavailable", "travel_not_configured", "travel_answer_unreadable", "travel_store_unreadable"]) {
  assert.equal(stepsOf(failedFor(code))[3], "failed", code);
}
for (const code of TRAVEL_FAILURE_CODES) {
  const parameters = { locations: 1200, most: 1000, regions: ["eu", "au"], retryAt: "2026-11-19T00:00:00Z" };
  assert.equal(travelTone(code, parameters), sayTravelFailure(code, parameters, words, (instant) => instant)?.tone, `${code}: one tone for the mark and the sentence`);
}
assert.equal(travelTone("travel_something_new", undefined), undefined);
// Lost or overdue while it worked out travel times: the mark on Travel times; after the solve began, on Scheduling.
assert.deepEqual(stepsOf({ ...filling, failure: { at: "scheduling", why: "overdue" }, phase: "failed" }), ["done", "done", "done", "failed", "waiting", "waiting"]);
assert.deepEqual(stepsOf({ ...solving, failure: { at: "scheduling", why: "lost" }, phase: "failed" }), ["done", "done", "done", "done", "done", "failed"]);
// The board follows a run that works out travel times for the session's fill budget longer (the lead's answer 3).
assert.equal(overdue(0, (60 + 600 + OVERDUE_MARGIN_SECONDS) * 1000, 60, 600), false);
assert.equal(overdue(0, (60 + 600 + OVERDUE_MARGIN_SECONDS) * 1000 + 1, 60, 600), true);

// The setup's travel, as the board's read answers it (AdapterReadResult.travel, S17.2): a run of a travel setup is one
// with travel from its start, so it shows the five steps, follows for the fill budget and shows the plan's travel row,
// also when every travel time is already stored and its status never reads SOLVING_STARTED.
const setupStart = withSetupTravel(view({ phase: "starting" }), true);
assert.equal(setupStart.travel, true);
assert.equal(withSetupTravel(view({ phase: "starting" }), false).travel, undefined);
assert.deepEqual(stepList(setupStart).map((one) => [one.name, one.state]), [
  ["reading", "active"],
  ["checking", "waiting"],
  ["sending", "waiting"],
  ["travel", "waiting"],
  ["starting", "waiting"],
  ["scheduling", "waiting"],
]);
// Started, no status read yet, and queued: Travel times comes first and is not ticked before the run solves.
const setupRun = withSetupTravel(view({ phase: "scheduling", runId: "run" }), true);
assert.deepEqual(stepsOf(setupRun), ["done", "done", "done", "active", "waiting", "waiting"]);
const setupQueued = withStatus(setupRun, status({ started: "2026-11-18T01:00:01.000Z", status: "SOLVING_SCHEDULED" }));
assert.deepEqual(stepsOf(setupQueued), ["done", "done", "done", "active", "waiting", "waiting"]);
assert.deepEqual(progressOf(setupQueued.status, at("2026-11-18T01:00:05Z")), { queued: true });
// Every travel time stored: the run goes from queued to the solver, and Travel times is ticked when Starting the solver begins.
const setupSolving = withStatus(setupQueued, status({ active: "2026-11-18T01:00:03.000Z", limitSeconds: 60, solving: "2026-11-18T01:00:04.000Z", started: "2026-11-18T01:00:01.000Z", status: "SOLVING_ACTIVE" }));
assert.deepEqual(stepList(setupSolving).map((one) => [one.name, one.state]), [
  ["reading", "done"],
  ["checking", "done"],
  ["sending", "done"],
  ["travel", "done"],
  ["starting", "done"],
  ["scheduling", "active"],
]);
// Its plan carries the travel row; one without travel totals can't be read.
const TRAVEL = { meters: 23544, parts: { between: { meters: 12000, seconds: 2100 }, first: { meters: 6544, seconds: 900 }, home: { meters: 5000, seconds: 750 } }, seconds: 3750 };
const setupDone = finished(setupSolving, status({ active: "2026-11-18T01:00:03.000Z", status: "SOLVING_COMPLETED" }), { placed: 3, travel: TRAVEL, unassigned: 2 });
assert.deepEqual([setupDone.phase, setupDone.travel, setupDone.plan?.travel], ["completed", true, TRAVEL]);
assert.equal(finished(setupSolving, status({ status: "SOLVING_COMPLETED" }), { placed: 3, unassigned: 2 }).phase, "failed");
// Stopped while queued: the mark on Travel times. A travel-off setup's queued run lists no Travel times: Starting the solver is next.
assert.deepEqual(stepsOf(finished(setupQueued, status({ status: "SOLVING_INCOMPLETE" }), undefined)), ["done", "done", "done", "stopped", "waiting", "waiting"]);
const offQueued = withStatus(withSetupTravel(view({ phase: "scheduling", runId: "run" }), false), status({ status: "SOLVING_SCHEDULED" }));
assert.deepEqual(stepList(offQueued).map((one) => [one.name, one.state]), [
  ["reading", "done"],
  ["checking", "done"],
  ["sending", "done"],
  ["starting", "active"],
  ["scheduling", "waiting"],
]);

// ---------------------------------------------------------------- Starting the solver (solver-abuse-guards.md, section C)
// The solver's start after idle is its own step: Scheduling's time and its "Up to N" cover only the time the solver solves.
{
  const run = view({ phase: "scheduling", runId: "run" });
  const states = (one: RunView): readonly string[] => stepList(one).map((step) => `${step.name}:${step.state}`).slice(3);
  const SENT = "2026-11-26T09:00:05.000Z";
  // Cold: sent at :05, the solver starts after idle and takes the run at :24, the run ends at :59 (TEST 2026-11-26: 19 s, then 35 s).
  const coldSent = withStatus(run, status({ active: SENT, limitSeconds: 120, started: "2026-11-26T09:00:04.000Z", status: "SOLVING_ACTIVE" }));
  assert.deepEqual(states(coldSent), ["starting:active", "scheduling:waiting"]);
  // The step shows its own time, counting; Scheduling has no time, no bar and no "Up to N" yet.
  assert.equal(stepSeconds("starting", "active", coldSent.status, at("2026-11-26T09:00:17.200Z")), 12.2);
  assert.equal(stepSeconds("scheduling", "waiting", coldSent.status, at("2026-11-26T09:00:17.200Z")), undefined);
  assert.deepEqual(progressOf(coldSent.status, at("2026-11-26T09:00:17.200Z")), { queued: true });
  // A solving run with no limit is the hook's failure only once it is sent; the wait on the solver changes nothing of it.
  const coldSolving = withStatus(coldSent, status({ active: SENT, limitSeconds: 120, scenarios: 48_000, solving: "2026-11-26T09:00:24.000Z", started: "2026-11-26T09:00:04.000Z", status: "SOLVING_ACTIVE" }));
  assert.deepEqual(states(coldSolving), ["starting:done", "scheduling:active"]);
  assert.equal(stepSeconds("starting", "done", coldSolving.status, at("2026-11-26T09:00:30Z")), 19);
  assert.equal(stepSeconds("scheduling", "active", coldSolving.status, at("2026-11-26T09:00:30Z")), 6);
  // The bar starts when solving starts: 6 s of 120 s, never 25 s.
  assert.deepEqual(progressOf(coldSolving.status, at("2026-11-26T09:00:30Z")), { elapsedSeconds: 6, fraction: 6 / 120, limitSeconds: 120, queued: false, scenarios: 48_000 });
  const coldDone = finished(coldSolving, status({ active: SENT, completed: "2026-11-26T09:00:59.000Z", limitSeconds: 120, scenarios: 910_000, solving: "2026-11-26T09:00:24.000Z", started: "2026-11-26T09:00:04.000Z", status: "SOLVING_COMPLETED" }), { placed: 9, unassigned: 0 });
  assert.deepEqual(states(coldDone), ["starting:done", "scheduling:done"]);
  assert.deepEqual([stepSeconds("starting", "done", coldDone.status, 0), stepSeconds("scheduling", "done", coldDone.status, 0)], [19, 35]);

  // Warm: the solver is up and takes the run at once. The step is listed and ticked with its own short time, never hidden.
  const warm = withStatus(run, status({ active: SENT, limitSeconds: 120, solving: "2026-11-26T09:00:05.300Z", started: "2026-11-26T09:00:04.000Z", status: "SOLVING_ACTIVE" }));
  assert.deepEqual(states(warm), ["starting:done", "scheduling:active"]);
  assert.equal(sayStepTime(stepSeconds("starting", "done", warm.status, at("2026-11-26T09:00:07Z")) ?? -1, false, words), "< 1 s");
  // Between the two reads of a warm run the step works as any quick step does: a spinner and its seconds, no failure mark.
  const warmSent = withStatus(run, status({ active: SENT, limitSeconds: 120, status: "SOLVING_ACTIVE" }));
  assert.deepEqual(states(warmSent), ["starting:active", "scheduling:waiting"]);
  assert.equal(warmSent.failure, undefined);
  // Queued, with no travel to work out: Starting the solver is the step that waits, and it has no time yet.
  const queued = withStatus(run, status({ limitSeconds: 120, status: "SOLVING_SCHEDULED" }));
  assert.deepEqual(states(queued), ["starting:active", "scheduling:waiting"]);
  assert.equal(stepSeconds("starting", "active", queued.status, at("2026-11-26T09:00:17Z")), undefined);

  // Failed before the solver took the run: the existing failure shows on Starting the solver, with the time until it failed.
  const neverStarted: RunView = { ...withStatus(coldSent, status({ active: SENT, completed: "2026-11-26T09:01:35.000Z", failureMessage: "Solver error (502)", limitSeconds: 120, status: "SOLVING_FAILED" })), failure: { at: "scheduling", why: "failed" }, phase: "failed" };
  assert.deepEqual(states(neverStarted), ["starting:failed", "scheduling:waiting"]);
  assert.equal(stepSeconds("starting", "failed", neverStarted.status, 0), 90);
  assert.equal(stepSeconds("scheduling", "waiting", neverStarted.status, 0), undefined);
  // Lost or overdue while the solver starts: the mark is there too. After the solver took the run: on Scheduling.
  assert.deepEqual(states({ ...coldSent, failure: { at: "scheduling", why: "overdue" }, phase: "failed" }), ["starting:failed", "scheduling:waiting"]);
  assert.deepEqual(states({ ...coldSolving, failure: { at: "scheduling", why: "failed" }, phase: "failed" }), ["starting:done", "scheduling:failed"]);
  // A dataset the solver's own check refused: the solver took the run, so the mark stays on Scheduling.
  assert.deepEqual(states({ ...withStatus(coldSent, status({ completed: "2026-11-26T09:00:25.000Z", status: "DATASET_INVALID" })), failure: { at: "scheduling", why: "dataInvalid" }, phase: "failed" }), ["starting:done", "scheduling:failed"]);

  // Stopped during the start: the run ends on Starting the solver, stopped, with its time; nothing was scheduled.
  const stopping: RunView = { ...coldSent, phase: "stopping" };
  assert.deepEqual(states(stopping), ["starting:active", "scheduling:waiting"]);
  const stoppedInStart = finished(stopping, status({ active: SENT, completed: "2026-11-26T09:00:12.000Z", limitSeconds: 120, status: "SOLVING_INCOMPLETE" }), undefined);
  assert.equal(stoppedInStart.phase, "stoppedNothing");
  assert.deepEqual(states(stoppedInStart), ["starting:stopped", "scheduling:waiting"]);
  assert.equal(stepSeconds("starting", "stopped", stoppedInStart.status, 0), 7);
  // Stopped once the solver took it, before a plan: on Scheduling, as before.
  assert.deepEqual(states(finished({ ...coldSolving, phase: "stopping" }, status({ active: SENT, completed: "2026-11-26T09:00:26.000Z", solving: "2026-11-26T09:00:24.000Z", status: "SOLVING_INCOMPLETE" }), undefined)), ["starting:done", "scheduling:stopped"]);
  // A time the status does not report is not shown: a finished run whose answer holds no instant of the solver's start.
  const old = status({ active: SENT, completed: "2026-11-26T09:00:59.000Z", status: "SOLVING_COMPLETED" });
  assert.deepEqual([stepSeconds("starting", "done", old, 0), stepSeconds("scheduling", "done", old, 0)], [undefined, undefined]);
}

// Each travel failure in the planner's words, by its code, with what to do; every code of TRAVEL_FAILURE_CODES has words.
const moment = (instant: string): string => `<${instant}>`;
const travelSay = (code: string, parameters?: { retryAt?: string; locations?: number; most?: number; regions?: readonly string[]; starting?: boolean }) => sayTravelFailure(code, parameters, words, moment, number);
// The API's own list of travel failure codes (services/solver-api, travel-provider.ts): the board's is the same.
assert.deepEqual([...TRAVEL_FAILURE_CODES], [
  "travel_not_configured",
  "travel_provider_unavailable",
  "travel_allowance_used",
  "travel_outside_coverage",
  "travel_regions_mixed",
  "travel_fill_incomplete",
  "travel_answer_unreadable",
  "travel_store_unavailable",
  "travel_locations_over_limit",
  "travel_store_unreadable",
]);
for (const code of TRAVEL_FAILURE_CODES) {
  const said = travelSay(code, { locations: 1200, most: 1000, regions: ["eu", "au"], retryAt: "2026-11-19T00:00:00Z" });
  assert.ok(said && said.sentence.trim() !== "", `${code} has words`);
}
assert.deepEqual(travelSay("travel_fill_incomplete"), { action: "runAgain", sentence: "Travel times for some locations are still being worked out. Run Auto Schedule again to continue.", tone: "warning" });
assert.deepEqual(travelSay("travel_allowance_used", { retryAt: "2026-11-19T00:00:00Z" }), { sentence: "Chrona’s travel service is at its limit, so nothing was scheduled. Try again after <2026-11-19T00:00:00Z>.", tone: "warning" });
assert.deepEqual(travelSay("travel_allowance_used"), { sentence: "Chrona’s travel service is at its limit, so nothing was scheduled. Try again later.", tone: "warning" });
// Places Chrona has no travel for (travel sources design, "Failure states"), the design's sentences: how many lie in
// no region, with Scheduler settings (where Plan travel is switched off); the regions the places span, by name.
assert.deepEqual(travelSay("travel_outside_coverage", { locations: 1200 }), {
  action: "setup",
  sentence: "Chrona can’t work out travel for 1,200 places: they’re outside the regions it covers. Nothing was scheduled. To plan without travel, turn Plan travel off in Scheduler settings.",
  tone: "warning",
});
assert.equal(travelSay("travel_outside_coverage", { locations: 1 })?.sentence, "Chrona can’t work out travel for 1 place: it’s outside the regions it covers. Nothing was scheduled. To plan without travel, turn Plan travel off in Scheduler settings.");
assert.deepEqual(travelSay("travel_regions_mixed", { regions: ["eu", "au"] }), {
  sentence: "These places are in more than one region (Europe, Australia). Chrona works out travel inside one region at a time, so nothing was scheduled. Choose fewer resources or dates.",
  tone: "warning",
});
assert.equal(travelSay("travel_regions_mixed", { regions: ["na", "nz"] })?.sentence.includes("(USA and Canada, New Zealand)"), true);
// Without their numbers, or with a region the board has no name for: none of the control's words.
assert.deepEqual([travelSay("travel_outside_coverage"), travelSay("travel_outside_coverage", { locations: 0 }), travelSay("travel_regions_mixed"), travelSay("travel_regions_mixed", { regions: ["eu", "mars"] })], [undefined, undefined, undefined, undefined]);
assert.deepEqual([travelTone("travel_outside_coverage", { locations: 2 }), travelTone("travel_outside_coverage", undefined), travelTone("travel_regions_mixed", { regions: ["eu", "au"] }), travelTone("travel_regions_mixed", undefined)], ["warning", undefined, "warning", undefined]);
// The key's codes are gone with the key: no words, so such a run is said as failed.
assert.deepEqual([travelSay("travel_key_refused"), travelSay("travel_key_missing"), travelSay("travel_out_of_region"), travelSay("travel_pairs_unanswered")], [undefined, undefined, undefined, undefined]);

// The same two refusals at a run's start (and a count), as chr_AdapterStartRun answers them (cases/travel/run holds
// the action's parameters): calm, the design's sentence, the work items and resources there by the names the board
// holds, and Scheduler settings for a place in no region.
const coverageCase = (name: string): Record<string, string> =>
  (JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "travel", "run", name), "utf8")) as { action: { parameters: Record<string, string> } }).action.parameters;
const outsideStart = refusal("invalid_data", coverageCase("submit-outside-coverage.json"));
const placeName = (place: { work: string } | { resource: string }): string | undefined => ("work" in place ? "WO-1042" : "Ana Weber");
assert.deepEqual(say(outsideStart, "start", { placeName }), {
  action: "settings",
  detail: "Outside the regions: WO-1042, Ana Weber",
  kind: "outsideCoverage",
  sentence: "Chrona can’t work out travel for 2 places: they’re outside the regions it covers. Nothing was scheduled. To plan without travel, turn Plan travel off in Scheduler settings.",
  tone: "warning",
});
// Records the board holds no name for: the count stands alone, never an id.
assert.deepEqual(say(outsideStart, "start", { placeName: () => undefined }).detail, undefined);
assert.equal(stepRefused(outsideStart), 2, "refused at Sending: Chrona was asked");
assert.deepEqual(say(refusal("invalid_data", { apiCode: "travel_regions_mixed", regions: "[\"eu\",\"au\"]", status: "422", step: "submit" })), {
  kind: "regionsMixed",
  sentence: "These places are in more than one region (Europe, Australia). Chrona works out travel inside one region at a time, so nothing was scheduled. Choose fewer resources or dates.",
  tone: "warning",
});
// A coverage refusal whose list can't be read is Chrona's own refusal with its sentence, never coverage with a made-up count.
assert.equal(say(refusal("invalid_data", { apiCode: "travel_outside_coverage", locations: "2", outside: "not a list" })).kind, "chrona");
assert.equal(say(refusal("invalid_data", { apiCode: "travel_regions_mixed", regions: "[\"mars\"]" })).kind, "chrona");
assert.deepEqual(travelSay("travel_locations_over_limit", { locations: 1200, most: 1000 }), {
  sentence: "This run has 1,200 different locations, and Auto Schedule plans travel for at most 1,000. Plan fewer days.",
  tone: "warning",
});
assert.deepEqual(travelSay("travel_provider_unavailable"), { action: "retry", sentence: "Chrona’s travel service didn’t answer, so nothing was scheduled. Try again in a minute.", tone: "error" });
assert.deepEqual(travelSay("travel_store_unavailable"), { action: "retry", sentence: "Chrona couldn’t read its stored travel times, so nothing was scheduled. Try again in a few minutes.", tone: "error" });
assert.deepEqual(travelSay("travel_provider_unavailable", { starting: true }), { action: "retry", sentence: "Chrona’s travel service is still starting. Try again in a minute.", tone: "error" });
assert.equal(travelSay("travel_provider_unavailable", { starting: false })?.sentence, words.sbRunTravelServiceDown);
for (const code of ["travel_not_configured", "travel_answer_unreadable", "travel_store_unreadable"]) {
  assert.deepEqual(travelSay(code), { sentence: "Chrona couldn’t work out travel times, so nothing was scheduled. Contact Chrona support if this keeps happening.", tone: "error" }, code);
}
// A code the control has no words for, no code, and a code whose words need numbers the answer did not carry: none of the control's words (the run is said as failed, and its code logged).
assert.deepEqual([travelSay("travel_something_new"), sayTravelFailure(undefined, undefined, words, moment), travelSay("travel_locations_over_limit")], [undefined, undefined, undefined]);
// A retryAt the board can't write on the scheduler's clock is no time: "Try again later."
assert.equal(sayTravelFailure("travel_allowance_used", { retryAt: "2026-11-19T00:00:00Z" }, words, () => undefined)?.sentence, words.sbRunTravelAllowance);
// Each language's numbers.
assert.equal(sayTravelFailure("travel_locations_over_limit", { locations: 1200, most: 1000 }, { ...words, sbRunTravelTooMany: "{count} / {most}" }, moment, (value) => new Intl.NumberFormat("de-DE").format(value))?.sentence, "1.200 / 1.000");
// Too many locations at the count (S17.2's refusal, capacity_exceeded with locations and most): the same sentence, and fewer days answer it.
const overLimit = say(refusal("capacity_exceeded", { locations: "1200", most: "1000" }), "count");
assert.deepEqual(overLimit, { kind: "tooManyLocations", sentence: "This run has 1,200 different locations, and Auto Schedule plans travel for at most 1,000. Plan fewer days.", tone: "warning" });
assert.equal(fewerDaysHelp(overLimit.kind), true);
// S17.2's saved refusal reads the same, at the count and at the start, which the Checking step marks.
const savedOverLimit = fault("too-many-locations.json");
assert.deepEqual(say(savedOverLimit, "count"), { kind: "tooManyLocations", sentence: "This run has 4 different locations, and Auto Schedule plans travel for at most 3. Plan fewer days.", tone: "warning" });
assert.equal(stepRefused(savedOverLimit), 1);
assert.equal(stepRefused(refusal("capacity_exceeded", { locations: "1200", most: "1000" })), 1);

// The plan's travel, as the result card says it: to the minute, hours past the hour, a distance in kilometres.
// Travel times in the board's own duration words (ui-gate S17.3, finding 6): its minutes and the scheduler's hours.
const duration = { ...words, hoverHours: "{hours} h", hoverHoursMinutes: "{hours} h {minutes} min" };
assert.deepEqual([sayTravelTime(0, duration), sayTravelTime(29, duration), sayTravelTime(720, duration), sayTravelTime(7200, duration), sayTravelTime(51_600, duration)], ["0 min", "0 min", "12 min", "2 h", "14 h 20 min"].map((one) => one.replace(/ /g, "\u00a0")));
assert.deepEqual([sayDistance(5400, words), sayDistance(812_345, words), sayDistance(0, words)], ["5.4 km", "812 km", "0 km"]);
assert.equal(sayTravel({ meters: 812_000, seconds: 51_600 }, duration, number), "14\u00a0h\u00a020\u00a0min, 812 km");
assert.equal(sayTravel({ seconds: 2880 }, duration, number), "48\u00a0min");
// Every language, read as the control reads it (the merged resx): a travel time is written as the side list writes a
// length (boardManual sayLength), and German reads "Std." and "Min." alike.
const MERGED = join(__dirname, "..", "..", "..", "SchedulerBoard", "strings");
const resxOf = (id: number): Record<string, string> => {
  const xml = readFileSync(join(MERGED, `SchedulerBoard.${id}.resx`), "utf8");
  const entries: Record<string, string> = {};
  const pattern = /<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g;
  for (let match = pattern.exec(xml); match; match = pattern.exec(xml)) {
    entries[match[1] as string] = (match[2] as string).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
  }
  return entries;
};
for (const id of SHIPPED_LANGUAGES) {
  const resx = resxOf(id);
  const own = boardWordsFor({ resources: { getString: (name: string) => resx[name] ?? name } }, id);
  const theirs = { hoverHours: resx.hoverHours as string, hoverHoursMinutes: resx.hoverHoursMinutes as string, sbMinutes: own.sbMinutes };
  assert.ok(theirs.hoverHours && theirs.hoverHoursMinutes, `${id}: the scheduler's hour words are merged`);
  for (const minutes of [12, 60, 90, 860]) {
    assert.equal(sayTravelTime(minutes * 60, { ...own, ...theirs }), sayLength(minutes, theirs), `${id}: ${minutes} min as the side list writes it`);
  }
  if (id === 1031) {
    assert.deepEqual([sayTravelTime(720, { ...own, ...theirs }), sayTravelTime(7500, { ...own, ...theirs })], ["12\u00a0Min.", "2\u00a0Std.\u00a05\u00a0Min."]);
  }
}

// Where no road reaches: a visit by its work record's id, a vehicle shift on the resource the start gave its vehicle,
// a fixed break on the work item the start gave that break: held work, never counted with the unassigned.
const vehicles = [{ id: "r-GVNbhcUboSkS2OjabF9f_w", resource: "A0000000-0000-4000-8000-000000000001" }];
const heldBreaks = [
  { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18-b1", work: "{B0000000-0000-4000-8000-000000000003}" },
  { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18-b2", work: "b0000000-0000-4000-8000-000000000004" },
];
const outOfMap = [
  { id: "b0000000-0000-4000-8000-000000000007", kind: "visit" },
  { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18", kind: "vehicleShift" },
  { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18-b1", kind: "break" },
  { id: "r-unknown0000000000000a-2026-11-18", kind: "vehicleShift" },
] as const;
const noRoad = noRoadOf(outOfMap, vehicles, heldBreaks);
assert.deepEqual(
  [[...noRoad.work], [...noRoad.held], [...noRoad.resources], noRoad.workCount, noRoad.unplaced],
  [["b0000000-0000-4000-8000-000000000007"], ["b0000000-0000-4000-8000-000000000003"], ["a0000000-0000-4000-8000-000000000001"], 1, 1],
);
// Where the held work stands: the resource and the day of its break's vehicle shift, from the break's id.
assert.deepEqual(noRoad.heldAt, [{ date: "2026-11-18", resource: "a0000000-0000-4000-8000-000000000001", work: "b0000000-0000-4000-8000-000000000003" }]);
assert.deepEqual(noRoadOf(outOfMap, [], heldBreaks).heldAt, [{ work: "b0000000-0000-4000-8000-000000000003" }], "a vehicle the board does not know: no resource and no day");
// A break the start's answer names no work item for (a run this board did not start, or a break of another shift) is
// counted as unplaced, never as a work item and never dropped.
assert.deepEqual([noRoadOf(outOfMap, vehicles).held.size, noRoadOf(outOfMap, vehicles).workCount, noRoadOf(outOfMap, vehicles).unplaced], [0, 1, 2]);
assert.deepEqual([noRoadOf(outOfMap, vehicles, heldBreaks.slice(1)).held.size, noRoadOf(outOfMap, vehicles, heldBreaks.slice(1)).unplaced], [0, 2]);
assert.deepEqual(noRoadOf(undefined, undefined), { held: new Set(), heldAt: [], resources: new Set(), unplaced: 0, work: new Set(), workCount: 0 });

// The work no road reaches outlives its review: the proposal's state is cleared before the board hears of the whole save.
const reached = new Set(["b0000000-0000-4000-8000-000000000007"]);
const heldReached = new Set(["b0000000-0000-4000-8000-000000000003"]);
const inReview = keepNoRoad(undefined, true, "run-1", reached, heldReached);
assert.deepEqual(inReview, { held: heldReached, runId: "run-1", work: reached });
assert.equal(keepNoRoad(inReview, true, "run-1", reached, heldReached), inReview);
assert.equal(keepNoRoad(inReview, false, undefined, undefined, undefined), inReview, "the review ended: what it named is still held for the save");
assert.equal(keepNoRoad(inReview, true, "run-2", undefined, undefined), undefined, "another review that names none holds none");
assert.equal(keepNoRoad(inReview, true, "run-2", new Set(), new Set()), undefined);
// Held work alone is kept too: its card keeps its reason after Apply.
assert.deepEqual(keepNoRoad(undefined, true, "run-3", undefined, heldReached), { held: heldReached, runId: "run-3", work: new Set() });

// ---------------------------------------------------------------- the dates of a run
// Whole days: from the first day to the last day the window holds (it ends before its end).
assert.deepEqual(windowDays(new Date(2026, 10, 20), new Date(2026, 10, 27)), { first: new Date(2026, 10, 20), last: new Date(2026, 10, 26), whole: true });
assert.deepEqual(windowDays(new Date(2026, 10, 20), new Date(2026, 10, 21)), { first: new Date(2026, 10, 20), last: new Date(2026, 10, 20), whole: true });
// From now: its two moments, as they are.
assert.deepEqual(windowDays(new Date(2026, 10, 20, 14, 5), new Date(2026, 10, 27, 14, 5)), { whole: false });

// ---------------------------------------------------------------- a run a read found
// Taken up while the board follows no run; never the run it already holds, and never one whose proposal was discarded here.
assert.equal(picksUp({ following: false }, "run-1"), true);
assert.equal(picksUp({ following: true }, "run-1"), false);
assert.equal(picksUp({ following: false, found: "run-1" }, "run-1"), false);
assert.equal(picksUp({ discarded: ["run-1"], following: false }, "run-1"), false);
assert.equal(picksUp({ discarded: ["run-1"], following: false }, "run-2"), true);

console.log("boardRunState tests passed");
