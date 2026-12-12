/**
 * What the progress dialog draws for a run that failed for its travel times (SchedulerBoard/RunDialogs.tsx), rendered
 * from the component itself: the run's view is the state the board holds after reading a status with that failureCode
 * (boardRunState.ts withStatus); no answer is intercepted, nothing is asked. A warning-toned outcome (the travel times
 * still being worked out) marks its step Not finished, says what happened and what to do politely (role status), and
 * offers Run again; an error marks the step Failed and interrupts (role alert) (ui-gate S17.3, round 3, finding 1).
 */
import assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { defaultSchedulerStrings } from "@chrona/scheduler-ui";

import type { RunStatus } from "../SchedulerBoard/boardRun";
import { finished, type RunView, runNames, withStatus } from "../SchedulerBoard/boardRunState";
import { englishBoardWords as words } from "../SchedulerBoard/boardStrings";
import { ProgressPanel, useRunStyles } from "../SchedulerBoard/RunDialogs";
import type { BoardRun } from "../SchedulerBoard/useBoardRun";

const failedFor = (failureCode: string, failureParameters?: RunStatus["failureParameters"]): RunView =>
  withStatus(
    { failure: { at: "scheduling", why: "failed" }, operationId: "op", phase: "failed", runId: "run", travel: true },
    { failureCode, id: "run", status: "SOLVING_FAILED", submitted: "2026-11-20T10:00:00.000Z", ...(failureParameters ? { failureParameters } : {}) } as RunStatus,
  );

const nothing = (): void => undefined;
/** The dialog's clock in every render here. */
const NOW = Date.parse("2026-11-20T10:05:00Z");
const runOf = (view: RunView): BoardRun => ({
  again: nothing,
  closeProgress: nothing,
  closeStart: nothing,
  countAgain: nothing,
  discarded: nothing,
  dismiss: nothing,
  dismissPlanLine: nothing,
  follow: nothing,
  found: undefined,
  go: nothing,
  clock: { hear: () => nothing, read: () => NOW },
  openProgress: nothing,
  openStart: nothing,
  pickUp: nothing,
  plan: {},
  progressOpen: true,
  setDays: nothing,
  start: undefined,
  stop: nothing,
  view,
  waiting: { count: false, start: false, stop: false },
});

/** The dialog's panel with the board's own styles, as RunDialogs draws it inside its layer. */
const LINKS = { billing: "https://portal.example.test/plan", trial: "https://portal.example.test/plan?start=trial&product=scheduler" };
function Panel(props: { readonly view: RunView; readonly linksFailed?: boolean }): JSX.Element {
  const styles = useRunStyles();
  return (
    <ProgressPanel
      inText={(name) => name.toLowerCase()}
      names={runNames({}, words, (name) => name.toLowerCase())}
      number={(value) => String(value)}
      onReview={nothing}
      openSettings={nothing}
      placeName={(place) => ("work" in place ? "WO-1042" : "Ana Weber")}
      plan={{ linksFailed: props.linksFailed === true, open: nothing, sayDate: () => undefined, sayInstant: () => undefined, ...(props.linksFailed ? {} : { links: LINKS }) }}
      now={NOW}
      run={runOf(props.view)}
      sayDay={(date) => date}
      sayMoment={() => undefined}
      sayWindow={() => "window"}
      strings={defaultSchedulerStrings}
      styles={styles}
      view={props.view}
      words={words}
    />
  );
}

const render = (view: RunView, linksFailed = false): string => renderToStaticMarkup(<Panel linksFailed={linksFailed} view={view} />);

// A start Chrona refused above the free resources (brief S18): its numbers, Start free trial and Subscribe under it;
// with the portal's address unread, no button and the reason instead.
const overFreeAtStart: RunView = {
  days: 7,
  failure: { at: "start", refusal: { adapter: true, code: "forbidden", message: "", parameters: { apiCode: "free_people_exceeded", free: "5", resources: "6", status: "402", step: "submit", trialUsed: "false" }, status: 400 } },
  operationId: "op",
  phase: "failed",
};
const refusedMarkup = render(overFreeAtStart);
assert.ok(refusedMarkup.includes('data-refusal="overFree"'), "the refusal is the one above the free resources");
assert.ok(refusedMarkup.includes("scheduler-board-plan-trial") && refusedMarkup.includes("scheduler-board-plan-subscribe"), "Start free trial and Subscribe are offered");
assert.ok(!refusedMarkup.includes("scheduler-board-plan-no-portal"));
const unread = render(overFreeAtStart, true);
assert.ok(!unread.includes("scheduler-board-plan-trial") && !unread.includes("scheduler-board-plan-subscribe"), "no button opens an address that wasn't read");
assert.ok(unread.includes(words.sbPlanNoPortal.replace(/’/g, "’")), "and the board says why");

/** The Travel times step's markup: from its list item to the next. */
const travelStep = (html: string): string => {
  const at = html.indexOf('data-step="travel"');
  assert.ok(at >= 0, "the dialog lists Travel times");
  const next = html.indexOf('data-step="scheduling"', at);
  return html.slice(at, next < 0 ? undefined : next);
};

// The travel times still being worked out: paused, the sentence, polite, Run again.
const paused = travelStep(render(failedFor("travel_fill_incomplete")));
assert.match(paused, /data-step-state="paused"/);
assert.match(paused, new RegExp(`aria-label="${words.sbRunStepNotFinished}"`));
assert.match(paused, /data-testid="scheduler-board-run-failure"/);
assert.match(paused, /data-tone="warning"/);
assert.match(paused, /role="status"/);
assert.ok(!paused.includes('role="alert"'), "a warning does not interrupt");
assert.ok(paused.includes(words.sbRunTravelFillIncomplete.replace(/’/g, "’")), "the fill_incomplete sentence");
assert.match(paused, /data-testid="scheduler-board-run-again"/);
assert.ok(!paused.includes('data-testid="scheduler-board-run-retry"'), "Run again, not Try again");

// The travel time service down: failed, the sentence, an alert, Try again.
const failed = travelStep(render(failedFor("travel_provider_unavailable")));
assert.match(failed, /data-step-state="failed"/);
assert.match(failed, new RegExp(`aria-label="${words.sbRunStepFailed}"`));
assert.match(failed, /data-tone="error"/);
assert.match(failed, /role="alert"/);
assert.ok(failed.includes(words.sbRunTravelServiceDown.replace(/’/g, "’")));
assert.match(failed, /data-testid="scheduler-board-run-retry"/);

// The result card of a plan that breaks rules: one row, "Not allowed by your rules" (the board's one word for it), with the count; or what failed in its place;
// none for a plan that breaks none.
const finishedWith = (conflicts: number | "unread" | undefined): RunView =>
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView,
    { completed: "2026-11-20T10:04:00.000Z", id: "run", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { placed: 4, unassigned: 1, ...(conflicts === undefined ? {} : { breaksRules: true as const, conflicts }) },
  );
const conflictRow = (html: string): string => {
  const at = html.indexOf('data-testid="scheduler-board-run-conflicts"');
  return at < 0 ? "" : html.slice(at, html.indexOf("</li>", at));
};
assert.ok(conflictRow(render(finishedWith(3))).includes(words.sbMarkNotAllowed) && conflictRow(render(finishedWith(3))).includes(">3<"), "Not allowed by your rules, 3");
assert.equal(words.sbMarkNotAllowed, "Not allowed by your rules");
assert.ok(conflictRow(render(finishedWith("unread"))).includes(words.sbRunConflictsUnread.replace(/’/g, "’")), "the count that couldn't be read says so");
assert.equal(conflictRow(render(finishedWith(undefined))), "", "no row for a plan that breaks no rule");

console.log("runDialogs render tests passed");


// Places Chrona has no travel for, on a run that failed for them (travel sources design, "Failure states"): calm, the
// design's sentence with the count, Scheduler settings (where Plan travel is switched off), and no Try again.
const outsideFailed = travelStep(render(failedFor("travel_outside_coverage", { locations: 3 })));
assert.match(outsideFailed, /data-step-state="paused"/);
assert.match(outsideFailed, /data-tone="warning"/);
assert.ok(outsideFailed.includes(words.sbRunTravelOutside.replace("{count}", "3").replace(/’/g, "’")), "the outside coverage sentence with its count");
assert.match(outsideFailed, /data-testid="scheduler-board-run-settings"/);
assert.ok(!outsideFailed.includes('data-testid="scheduler-board-run-retry"'), "Try again can't help");
const mixedFailed = travelStep(render(failedFor("travel_regions_mixed", { regions: ["eu", "au"] })));
assert.ok(mixedFailed.includes(words.sbRunTravelRegions.replace("{regions}", "Europe, Australia")), "the regions by name");
assert.ok(!mixedFailed.includes('data-testid="scheduler-board-run-settings"') && !mixedFailed.includes('data-testid="scheduler-board-run-retry"'));
// The same refusal at the start: the notice names the work items and resources there, and opens Scheduler settings.
const outsideAtStart = render({
  days: 7,
  failure: {
    at: "start",
    refusal: {
      adapter: true,
      code: "invalid_data",
      message: "",
      parameters: { apiCode: "travel_outside_coverage", locations: "2", outside: JSON.stringify([{ work: "00000000-0000-4000-8000-0000000000b2" }, { resource: "00000000-0000-4000-8000-0000000000a4" }]), status: "422", step: "submit" },
      status: 400,
    },
  },
  operationId: "op",
  phase: "failed",
});
assert.ok(outsideAtStart.includes('data-refusal="outsideCoverage"'));
assert.ok(outsideAtStart.includes("Outside the regions: WO-1042, Ana Weber"), "the work item and the resource by name");
assert.match(outsideAtStart, /data-testid="scheduler-board-run-settings"/);

// The credit of the travel times' source under the result card of a plan with travel: the sentence, and OpenStreetMap
// as a link to its copyright page (travel sources design, "Attribution"). A plan without travel shows none.
const withTravel = render(
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", travel: true } as unknown as RunView,
    { completed: "2026-11-20T10:04:00.000Z", id: "run", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { placed: 4, travel: { meters: 23544, parts: { between: { meters: 12000, seconds: 2100 }, first: { meters: 6544, seconds: 900 }, home: { meters: 5000, seconds: 750 } }, seconds: 3750 }, unassigned: 1 },
  ),
);
const credit = withTravel.slice(withTravel.indexOf('data-testid="scheduler-board-run-attribution"'));
assert.ok(withTravel.includes('data-testid="scheduler-board-run-attribution"'), "the credit shows with the plan's travel");
assert.match(credit.slice(0, 600), /Travel times © <a[^>]*href="https:\/\/www\.openstreetmap\.org\/copyright"[^>]*>OpenStreetMap<\/a> contributors/);
assert.match(credit.slice(0, 600), /target="_blank"/);
assert.match(credit.slice(0, 600), /rel="noopener noreferrer"/);
assert.ok(!render(finishedWith(undefined)).includes("scheduler-board-run-attribution"), "no credit on a plan without travel");
// The plan's travel in its three parts, as Timefold splits them, indented under the total in that order: from the start,
// between stops, home; each with its time and distance (R2).
const parts = [...withTravel.matchAll(/data-part="(\w+)"[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<span[^>]*>([^<]+)<\/span>/g)].map((m) => [m[1], m[2], m[3]]);
assert.deepEqual(parts.map((one) => one[0]), ["first", "between", "home"]);
assert.deepEqual(parts.map((one) => one[1]), [words.sbRunTravelFromStart, words.sbRunTravelBetween, words.sbRunTravelHome]);
assert.ok(parts.every((one) => / km$/.test(one[2] as string)), JSON.stringify(parts));
assert.ok(!render(finishedWith(undefined)).includes("scheduler-board-run-travel-part"), "no parts on a plan without travel");
console.log("runDialogs travel coverage and credit render tests passed");

// The time each step took, at the end of its line (Matt 2026-11-23: "would be great to know time elapsed for step").
// Each row reads its mark, its label, then its time: "Done", "Travel times", "12 s".
const stepRow = (html: string, name: string): string => {
  const at = html.indexOf(`data-step="${name}"`);
  assert.ok(at >= 0, `the dialog lists ${name}`);
  const end = html.indexOf("</li>", at);
  return html.slice(at, end);
};
const timeOf = (row: string): string | undefined => /data-testid="scheduler-board-run-step-time">([^<]*)</.exec(row)?.[1];
const spoken = (row: string): string[] => [/aria-label="([^"]*)"/.exec(row)?.[1] ?? "", .../<span class="[^"]*">([^<]+)<\/span>/g.exec(row)?.slice(1, 2) ?? [], timeOf(row) ?? ""];
// A finished run with travel: Travel times from startDateTime to activeDateTime, Scheduling from solverStartedDateTime to
// completeDateTime; Reading, Checking and Sending show none (their one call answers no time of its parts).
const timedDone = render(
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", travel: true } as unknown as RunView,
    { active: "2026-11-20T10:00:14.000Z", completed: "2026-11-20T10:01:26.000Z", id: "run", scenarios: 512622, solving: "2026-11-20T10:00:14.000Z", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { placed: 4, travel: { meters: 23544, parts: { between: { meters: 12000, seconds: 2100 }, first: { meters: 6544, seconds: 900 }, home: { meters: 5000, seconds: 750 } }, seconds: 3750 }, unassigned: 1 },
  ),
);
assert.deepEqual(
  ["reading", "checking", "sending", "travel", "scheduling"].map((name) => timeOf(stepRow(timedDone, name))),
  [undefined, undefined, undefined, "12 s", "1 min 12 s"],
);
assert.deepEqual(spoken(stepRow(timedDone, "travel")), [words.sbRunStepDone, words.sbRunStepTravel, "12 s"], "the row reads its state, its name, then its time");
// The solve's time shows once, on the step's line: the line under the count names the count alone.
const figure = timedDone.slice(timedDone.indexOf('data-testid="scheduler-board-run-figure"'));
assert.ok(figure.slice(0, figure.indexOf("</div>")).includes(`>${words.sbRunScenarios}<`), "Scenarios evaluated, with no time beside it");
assert.equal((timedDone.match(/1 min 12 s/g) ?? []).length, 1, "the time shows once");
// Travel times that were all stored end in under a second: "< 1 s", never "0 s".
const stored = render(
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", travel: true } as unknown as RunView,
    { active: "2026-11-20T10:00:02.300Z", completed: "2026-11-20T10:00:07.300Z", id: "run", solving: "2026-11-20T10:00:02.300Z", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { placed: 4, travel: { parts: { between: { seconds: 2100 }, first: { seconds: 900 }, home: { seconds: 750 } }, seconds: 3750 }, unassigned: 1 },
  ),
);
assert.deepEqual([timeOf(stepRow(stored, "travel")), timeOf(stepRow(stored, "scheduling"))], ["&lt; 1 s", "5 s"]);
// In progress, on the board's clock (10:05:00): Travel times counts up from the worker taking the run; Scheduling, not reached, shows none.
const counting = render(
  withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: true }, { id: "run", started: "2026-11-20T10:04:18.000Z", status: "SOLVING_STARTED", submitted: "2026-11-20T10:04:00.000Z" } as RunStatus),
);
assert.match(stepRow(counting, "travel"), /data-step-state="active"/);
assert.deepEqual([timeOf(stepRow(counting, "travel")), timeOf(stepRow(counting, "scheduling"))], ["42 s", undefined]);
// Scheduling in progress counts up from solverStartedDateTime, with Travel times' own time kept beside its tick.
const solvingNow = render(
  withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: true }, {
    active: "2026-11-20T10:04:30.000Z",
    id: "run",
    limitSeconds: 60,
    scenarios: 1200,
    solving: "2026-11-20T10:04:30.000Z",
    started: "2026-11-20T10:04:18.000Z",
    status: "SOLVING_ACTIVE",
    submitted: "2026-11-20T10:04:00.000Z",
  } as RunStatus),
);
assert.deepEqual([timeOf(stepRow(solvingNow, "travel")), timeOf(stepRow(solvingNow, "scheduling"))], ["12 s", "30 s"]);
// While it works the time used stands in figures once, on the step's line: the bar's label names the run's limit alone.
assert.match(solvingNow, /data-testid="scheduler-board-run-time"[^>]*>Up to 1 min</);
assert.equal((solvingNow.match(/30 s/g) ?? []).length, 1, "the time used shows once");
// Starting the solver (solver-abuse-guards.md, section C), on the board's clock (10:05:00). Sent at 10:04:41 and the
// solver not up yet: the step works with its own time and nothing else; Scheduling waits with no time, no count, no bar
// and no "Up to N".
const coldStatus = { active: "2026-11-20T10:04:41.000Z", id: "run", limitSeconds: 120, started: "2026-11-20T10:04:40.000Z", status: "SOLVING_ACTIVE", submitted: "2026-11-20T10:04:00.000Z" } as RunStatus;
const coldNow = render(withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView, coldStatus));
assert.ok(coldNow.indexOf('data-step="sending"') < coldNow.indexOf('data-step="starting"') && coldNow.indexOf('data-step="starting"') < coldNow.indexOf('data-step="scheduling"'), "between Sending and Scheduling");
assert.match(stepRow(coldNow, "starting"), /data-step-state="active"/);
assert.ok(stepRow(coldNow, "starting").includes(`>${words.sbRunStepStarting}<`));
assert.deepEqual([timeOf(stepRow(coldNow, "starting")), timeOf(stepRow(coldNow, "scheduling"))], ["19 s", undefined]);
assert.match(stepRow(coldNow, "scheduling"), /data-step-state="waiting"/);
for (const absent of ["scheduler-board-run-figure", "scheduler-board-run-time", "scheduler-board-run-scenarios", "scheduler-board-run-failure", "fui-ProgressBar"]) {
  assert.ok(!coldNow.includes(absent), `${absent} is not shown while the solver starts`);
}
// With travel it stands between Travel times and Scheduling.
const coldTravel = render(withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: true }, coldStatus));
assert.ok(coldTravel.indexOf('data-step="travel"') < coldTravel.indexOf('data-step="starting"') && coldTravel.indexOf('data-step="starting"') < coldTravel.indexOf('data-step="scheduling"'));
// The solver took the run at 10:04:58: the step is ticked with its own 17 s, and Scheduling's time and bar start there.
const tookNow = render(withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView, { ...coldStatus, solving: "2026-11-20T10:04:58.000Z" }));
assert.deepEqual(spoken(stepRow(tookNow, "starting")), [words.sbRunStepDone, words.sbRunStepStarting, "17 s"]);
assert.equal(timeOf(stepRow(tookNow, "scheduling")), "2 s");
assert.match(tookNow, /data-testid="scheduler-board-run-time"[^>]*>Up to 2 min</);
assert.match(tookNow, /aria-valuenow="0\.01\d*"|value="0\.01\d*"/, "the bar measures 2 s of 120 s, never the 19 s since the run was sent");
// A solver that is up: ticked in under a second, never hidden.
const warmNow = render(withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView, { ...coldStatus, solving: "2026-11-20T10:04:41.400Z" }));
assert.deepEqual(spoken(stepRow(warmNow, "starting")), [words.sbRunStepDone, words.sbRunStepStarting, "&lt; 1 s"]);
// Stop asked while the solver starts: said on that step, where the run is.
const stoppingCold = render({ ...withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView, coldStatus), phase: "stopping" });
assert.ok(stepRow(stoppingCold, "starting").includes(`>${defaultSchedulerStrings.solveStopping}<`) && !stepRow(stoppingCold, "scheduling").includes(`>${defaultSchedulerStrings.solveStopping}<`));
// The solver never started: the run's failure, its sentence and Try again are on Starting the solver, with the time until it failed.
const neverStarted = render({
  ...withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: false } as unknown as RunView, { ...coldStatus, completed: "2026-11-20T10:06:11.000Z", status: "SOLVING_FAILED" }),
  failure: { at: "scheduling", why: "failed" },
  phase: "failed",
});
assert.deepEqual(spoken(stepRow(neverStarted, "starting")), [words.sbRunStepFailed, words.sbRunStepStarting, "1 min 30 s"]);
assert.ok(stepRow(neverStarted, "starting").includes('data-testid="scheduler-board-run-failure"') && stepRow(neverStarted, "starting").includes('data-testid="scheduler-board-run-retry"'));
assert.match(stepRow(neverStarted, "scheduling"), /data-step-state="waiting"/);
assert.ok(!stepRow(neverStarted, "scheduling").includes("scheduler-board-run-failure"));
// Queued: nothing has started, so no time counts.
const queuedNow = render(withStatus({ operationId: "op", phase: "scheduling", runId: "run", travel: true }, { id: "run", status: "SOLVING_SCHEDULED", submitted: "2026-11-20T10:04:00.000Z" } as RunStatus));
assert.equal(timeOf(stepRow(queuedNow, "travel")), undefined);
// The start in progress: the one call's three steps can't be told apart, so the spinner alone and no time on any step.
assert.ok(!render({ days: 7, operationId: "op", phase: "starting" }).includes("scheduler-board-run-step-time"));
// A start refused with no time in its refusal (nothing answered, or Chrona's own refusal here): none.
assert.ok(!refusedMarkup.includes("scheduler-board-run-step-time"));
// Reading your data, Checking and Sending: what the start action measured for each, once it answered.
const startedWith = { leftOut: [], resources: 3, revision: "r", runId: "run", heldBreaks: [], took: { check: 12, read: 1840, send: 2310 }, vehicles: [], visits: 5, window: { end: "2026-11-20T23:00:00Z", start: "2026-11-18T23:00:00Z" } };
const allTimed = render(
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", started: startedWith, travel: true } as unknown as RunView,
    { active: "2026-11-20T10:00:14.000Z", completed: "2026-11-20T10:01:26.000Z", id: "run", scenarios: 512622, solving: "2026-11-20T10:00:14.000Z", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { placed: 4, travel: { meters: 23544, parts: { between: { meters: 12000, seconds: 2100 }, first: { meters: 6544, seconds: 900 }, home: { meters: 5000, seconds: 750 } }, seconds: 3750 }, unassigned: 1 },
  ),
);
assert.deepEqual(
  ["reading", "checking", "sending", "travel", "scheduling"].map((name) => timeOf(stepRow(allTimed, name))),
  ["2 s", "&lt; 1 s", "2 s", "12 s", "1 min 12 s"],
);
assert.deepEqual(spoken(stepRow(allTimed, "sending")), [words.sbRunStepDone, words.sbRunStepSending, "2 s"]);
// Locations no road reaches, in the Summary: a visit is part of Left unassigned; held work, which keeps its time, is
// part of Left out (the fixed break the warning names, on the work item the start gave it). Each count is its own.
{
  const startedHeld = {
    ...startedWith,
    heldBreaks: [{ id: "r-1-2026-11-20-b1", work: "b0000000-0000-4000-8000-000000000003" }],
    leftOut: [{ count: 2, what: "heldWork" }],
    vehicles: [{ id: "r-1", resource: "a0000000-0000-4000-8000-000000000001" }],
  };
  const ended = { active: "2026-11-20T10:00:14.000Z", completed: "2026-11-20T10:01:26.000Z", id: "run", solving: "2026-11-20T10:00:14.000Z", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" };
  const rowOf = (markup: string, testId: string): string | undefined => new RegExp(`<li[^>]*data-testid="${testId}"[^>]*>(.*?)</li>`).exec(markup)?.[1];
  const numberOf = (row: string | undefined): string | undefined => (row === undefined ? undefined : />([^<>]+)<\/span>$/.exec(row)?.[1]);
  const both = render(
    finished(
      { operationId: "op", phase: "scheduling", runId: "run", started: startedHeld, travel: false } as unknown as RunView,
      { ...ended, outOfMap: [{ id: "b0000000-0000-4000-8000-000000000007", kind: "visit" }, { id: "r-1-2026-11-20-b1", kind: "break" }] } as RunStatus,
      { placed: 4, unassigned: 3 },
    ),
  );
  assert.deepEqual(
    ["scheduler-board-run-unassigned", "scheduler-board-run-no-road", "scheduler-board-run-left-out", "scheduler-board-run-held-no-road"].map((id) => numberOf(rowOf(both, id))),
    ["3", "1", "2", "1"],
  );
  assert.ok(rowOf(both, "scheduler-board-run-held-no-road")?.includes(words.sbRunNoRoadOfThese));
  // The held row can be reached by keyboard: its hover names where the work is.
  assert.match(both, /<li[^>]*data-testid="scheduler-board-run-held-no-road"[^>]*tabindex="0"/);
  // The sub-row follows its own row: Left unassigned, its part, Left out, its part.
  assert.ok(both.indexOf("scheduler-board-run-no-road") < both.indexOf("scheduler-board-run-left-out") && both.indexOf("scheduler-board-run-left-out") < both.indexOf("scheduler-board-run-held-no-road"));
  // Held work alone: Left unassigned has no part on no road.
  const heldOnly = render(
    finished(
      { operationId: "op", phase: "scheduling", runId: "run", started: startedHeld, travel: false } as unknown as RunView,
      { ...ended, outOfMap: [{ id: "r-1-2026-11-20-b1", kind: "break" }] } as RunStatus,
      { placed: 4, unassigned: 0 },
    ),
  );
  assert.deepEqual([heldOnly.includes("scheduler-board-run-no-road"), numberOf(rowOf(heldOnly, "scheduler-board-run-held-no-road"))], [false, "1"]);
  // A break the start named no work item for is on neither row.
  const unknown = render(
    finished(
      { operationId: "op", phase: "scheduling", runId: "run", started: { ...startedHeld, heldBreaks: [] }, travel: false } as unknown as RunView,
      { ...ended, outOfMap: [{ id: "r-1-2026-11-20-b1", kind: "break" }] } as RunStatus,
      { placed: 4, unassigned: 0 },
    ),
  );
  assert.ok(!unknown.includes("scheduler-board-run-no-road") && !unknown.includes("scheduler-board-run-held-no-road"));
}
// While Travel times works, the three times of the start stand beside their ticks.
const startedCounting = render(
  withStatus({ operationId: "op", phase: "scheduling", runId: "run", started: startedWith, travel: true } as unknown as RunView, { id: "run", started: "2026-11-20T10:04:18.000Z", status: "SOLVING_STARTED", submitted: "2026-11-20T10:04:00.000Z" } as RunStatus),
);
assert.deepEqual(["reading", "checking", "sending", "travel", "scheduling"].map((name) => timeOf(stepRow(startedCounting, name))), ["2 s", "&lt; 1 s", "2 s", "42 s", undefined]);
// A start Chrona refused, with the time of the parts that ran: Reading and Checking took theirs, Sending took until the
// refusal, and the steps not reached show none.
const refusedTimed = render({
  days: 7,
  failure: { at: "start", refusal: { adapter: true, code: "service_unavailable", message: "", parameters: { checkMilliseconds: "12", readMilliseconds: "1840", sendMilliseconds: "30004", seconds: "30", step: "submit" }, status: 400 } },
  operationId: "op",
  phase: "failed",
  travel: true,
});
assert.deepEqual(["reading", "checking", "sending", "travel", "scheduling"].map((name) => timeOf(stepRow(refusedTimed, name))), ["2 s", "&lt; 1 s", "30 s", undefined, undefined]);
assert.deepEqual(spoken(stepRow(refusedTimed, "sending")), [words.sbRunStepFailed, words.sbRunStepSending, "30 s"]);
// Refused by the check: Reading took its time, Checking until the refusal, and Sending, not reached, none.
const refusedAtCheck = render({
  days: 7,
  failure: { at: "start", refusal: { adapter: true, code: "prerequisite_missing", message: "", parameters: { checkMilliseconds: "12", readMilliseconds: "1840", resources: "3", visits: "0" }, status: 400 } },
  operationId: "op",
  phase: "failed",
});
assert.deepEqual(["reading", "checking", "sending", "scheduling"].map((name) => timeOf(stepRow(refusedAtCheck, name))), ["2 s", "&lt; 1 s", undefined, undefined]);
// A run that failed on Travel times says the time until it failed, where its status reports its end; without an end, none.
const failedAfter = withStatus(
  { failure: { at: "scheduling", why: "failed" }, operationId: "op", phase: "failed", runId: "run", travel: true },
  { completed: "2026-11-20T10:02:06.000Z", failureCode: "travel_provider_unavailable", id: "run", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_FAILED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
);
assert.deepEqual(spoken(stepRow(render(failedAfter), "travel")), [words.sbRunStepFailed, words.sbRunStepTravel, "2 min 4 s"]);
assert.equal(timeOf(stepRow(render(failedFor("travel_provider_unavailable")), "travel")), undefined);
// The Summary's breaks (brief S21): the plan's breaks counted, and the days the start left no room for one, as a part of
// it; a resource the board names by name and day, one it holds no name for by its day alone.
const withBreaks = render(
  finished(
    { operationId: "op", phase: "scheduling", runId: "run", started: { ...startedWith, breaksLeftOut: { count: 7, first: [{ date: "2026-11-19", resource: "a1" }] } }, travel: false } as unknown as RunView,
    { active: "2026-11-20T10:00:14.000Z", completed: "2026-11-20T10:01:26.000Z", id: "run", scenarios: 512622, solving: "2026-11-20T10:00:14.000Z", started: "2026-11-20T10:00:02.000Z", status: "SOLVING_COMPLETED", submitted: "2026-11-20T10:00:00.000Z" } as RunStatus,
    { breaks: 12, placed: 4, unassigned: 1 },
  ),
);
assert.ok(withBreaks.includes('data-testid="scheduler-board-run-breaks"') && withBreaks.includes(">12<"), "the Breaks row counts the plan's breaks");
assert.ok(withBreaks.includes('data-testid="scheduler-board-run-breaks-no-room"') && withBreaks.includes(`>${words.sbRunBreaksNoRoom}<`) && withBreaks.includes(">7<"), "the days with no room, under Breaks");
// No break planned and none left out: no row.
assert.ok(!allTimed.includes("scheduler-board-run-breaks"));
console.log("runDialogs step time render tests passed");
