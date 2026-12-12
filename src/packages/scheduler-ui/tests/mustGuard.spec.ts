import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BoardLocaleProvider } from "../src/boardLocale";
import { ProposalScorecard } from "../src/ProposalScorecard";
import type { MustBreachCounts, ScheduleSolveAnalysis } from "../src/schedulingContract";
import {
  logUncountedMustBreak,
  proposalMustReport,
  proposalMustRules,
  reviewMustWord,
  type MustReport,
  type ProposalPreviewOptions,
  type ScheduleProposal,
} from "../src/solve";
import { defaultSchedulerStrings } from "../src/stringResources";

/*
 * The Must guard (Matt 2026-12-11, AGENTS.md 0.1): the solver calls the proposal broken while its counts total 0, a
 * counting gap. The review then says Must rules are broken and that the broken rule is not listed, never "kept" or 0,
 * and the cause is logged once per proposal. The guard holds only while the solver's verdict stands: after a drop or
 * a hold-back the review makes no claim from it.
 */

const zero: MustBreachCounts = {
  averageHours: 0,
  daysInARow: 0,
  daysOff: 0,
  maximumHours: 0,
  onLeaveOrUnavailable: 0,
  other: { overlap: 0, unlisted: 0 },
  restBetweenShifts: 0,
  site: 0,
  skills: 0,
  weeklyRest: 0,
};
const oneRest: MustBreachCounts = { ...zero, restBetweenShifts: 1 };
const analysed = (proposed: MustBreachCounts): ScheduleSolveAnalysis => ({
  current: { matches: [], mustBreaches: zero, openShifts: 0 },
  proposed: { matches: [], mustBreaches: proposed, openShifts: 0 },
});
const proposalOf = (feasible: boolean, proposed: MustBreachCounts, runId = "run-7"): ScheduleProposal => ({
  analysis: analysed(proposed),
  events: [],
  feasible,
  runId,
});
const line = defaultSchedulerStrings.mustUncounted;

/** The Must tile as the review draws it. */
function tile(report: MustReport, must: "broken" | "kept" | undefined): string {
  const html = renderToStaticMarkup(
    React.createElement(
      BoardLocaleProvider,
      { hourFormat: "24" },
      React.createElement(ProposalScorecard, {
        must,
        mustReport: report,
        openShifts: [],
        peopleTotal: 4,
        score: { filledNow: 3, filledProposed: 4, kept: 1, leftEnded: 0, leftPinned: 0, peopleAffected: 1, total: 4 },
      }),
    ),
  );
  const start = html.lastIndexOf("<div", html.indexOf('data-testid="score-must"'));
  const end = html.lastIndexOf("<div", html.indexOf('data-testid="score-filled"'));
  assert.ok(start >= 0 && end > start, "the Must tile comes before Shifts filled");
  return html.slice(start, end);
}

function brokenWithNoCountSaysBrokenAndTheLine(): void {
  const proposal = proposalOf(false, zero);
  const report = proposalMustReport(proposal);
  const verdict = proposalMustRules(proposal);
  assert.equal(verdict, "broken");
  assert.equal(reviewMustWord(report, verdict), "broken", "the bar never says kept over a broken verdict");
  const html = tile(report, verdict);
  assert.match(html, new RegExp(`>${defaultSchedulerStrings.scoreSome}<`), "the tile's value is the verdict's word, not 0");
  assert.doesNotMatch(html, />0</, "no 0 on the tile");
  assert.match(html, /chrona-sched__score--bad/, "the tile is in the broken tone");
  assert.ok(html.includes(line.replace("'", "&#x27;")), `the line shows under the tile: ${html}`);
  assert.equal(report.uncounted, true, "the report carries the counting gap");
  // An approved match is left out of the counts after the guard reads them: the gap is the solver's own counts'.
  assert.equal(proposalMustReport(proposal, {}, undefined, undefined, () => true).uncounted, true);
}

function brokenWithCountsIsUnchanged(): void {
  const proposal = proposalOf(false, oneRest);
  const report = proposalMustReport(proposal);
  assert.equal(report.uncounted, undefined);
  assert.equal(reviewMustWord(report, proposalMustRules(proposal)), "broken");
  const html = tile(report, "broken");
  assert.match(html, />1</, "the tile counts the breaks");
  assert.match(html, /chrona-sched__score--bad/);
  assert.equal(html.includes(line.replace("'", "&#x27;")), false, "no line when the counts name the break");
}

function keptWithNoCountIsKept(): void {
  const proposal = proposalOf(true, zero);
  const report = proposalMustReport(proposal);
  assert.equal(report.uncounted, undefined);
  assert.equal(reviewMustWord(report, proposalMustRules(proposal)), "kept");
  const html = tile(report, "kept");
  assert.match(html, />0</);
  assert.match(html, /chrona-sched__score--good/);
  assert.equal(html.includes(line.replace("'", "&#x27;")), false);
}

function afterADropThereIsNoClaim(): void {
  const proposal = proposalOf(false, zero);
  for (const options of [{ dropped: new Set(["a"]) }, { withheld: new Set(["a"]) }] as readonly ProposalPreviewOptions[]) {
    const verdict = proposalMustRules(proposal, options);
    assert.equal(verdict, undefined, "the solver's verdict no longer stands");
    // The board's own count of the roster Apply would leave: its 0 is the board's, not the solver's.
    const counted = proposalMustReport(proposal, options, () => ({ matches: [], mustBreaches: zero }));
    assert.equal(counted.uncounted, undefined);
    assert.equal(reviewMustWord(counted, verdict), "kept");
    assert.equal(tile(counted, verdict).includes(line.replace("'", "&#x27;")), false);
    // The free board has no counter: nothing counted, no verdict, no claim.
    const bare = proposalMustReport(proposal, options);
    assert.equal(bare.uncounted, undefined);
    assert.equal(reviewMustWord(bare, verdict), undefined);
    assert.equal(tile(bare, verdict).includes(line.replace("'", "&#x27;")), false);
  }
  // No report at all (a board with no extension): the solver's verdict is the word, as before.
  assert.equal(reviewMustWord(undefined, "broken"), "broken");
  assert.equal(reviewMustWord(undefined, "kept"), "kept");
}

function theCauseIsLoggedOncePerProposal(): void {
  const lines: string[] = [];
  const log = (text: string): void => {
    lines.push(text);
  };
  const logged = new Set<string>();
  const proposal = proposalOf(false, zero);
  const report = proposalMustReport(proposal);
  logUncountedMustBreak(proposal, report, logged, log);
  logUncountedMustBreak(proposal, report, logged, log);
  assert.equal(lines.length, 1, "one line per proposal");
  assert.match(lines[0] ?? "", /run-7/, "the line names the run");
  // Kept, counted or held back: nothing to log.
  logUncountedMustBreak(proposalOf(true, zero, "run-8"), proposalMustReport(proposalOf(true, zero, "run-8")), logged, log);
  logUncountedMustBreak(proposalOf(false, oneRest, "run-9"), proposalMustReport(proposalOf(false, oneRest, "run-9")), logged, log);
  logUncountedMustBreak(proposal, undefined, logged, log);
  assert.equal(lines.length, 1);
  // The next proposal with the gap logs again.
  const next = proposalOf(false, zero, "run-10");
  logUncountedMustBreak(next, proposalMustReport(next), logged, log);
  assert.equal(lines.length, 2);
  assert.match(lines[1] ?? "", /run-10/);
}

brokenWithNoCountSaysBrokenAndTheLine();
brokenWithCountsIsUnchanged();
keptWithNoCountIsKept();
afterADropThereIsNoClaim();
theCauseIsLoggedOncePerProposal();

console.log("mustGuard tests passed");
