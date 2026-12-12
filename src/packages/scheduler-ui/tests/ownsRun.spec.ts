import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { BoardExtension } from "../src/extension";
import { SchedulerSurface, type SchedulerSurfaceProps } from "../src/SchedulerSurface";
import { defaultTimelineConfig } from "../src/types";

/*
 * BoardExtension.ownsRun: an extension that shows the run button itself takes only the board's own Auto Schedule
 * button. The period bar stays, and a host that does not set the flag gets exactly what it got before.
 */
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const day = new Date(2026, 10, 16);
function board(extension?: BoardExtension, extra: Partial<SchedulerSurfaceProps> = {}): string {
  const props: SchedulerSurfaceProps = {
    anchor: day,
    config: defaultTimelineConfig,
    editable: true,
    events: [],
    hourFormat: "24",
    onAnchorChange: (): void => undefined,
    onRequestSolve: (): void => undefined,
    periodConfig: { anchor: new Date(2026, 10, 2), unit: "fortnight" },
    resources: [{ id: "r-ana", name: "Ana" }],
    unassignedResourceId: "nobody",
    view: "timeline",
    window: { end: new Date(2026, 10, 23), start: day },
    ...(extension ? { extension } : {}),
    ...extra,
  };
  // Fluent numbers its tooltip ids per render; the count is not part of what the board draws.
  return renderToStaticMarkup(React.createElement(SchedulerSurface, props)).replace(/="tooltip-\d+"/g, '="tooltip"');
}

const solveButton = /chrona-sched__solve-button/;
const periodBar = /data-testid="period-bar"/;

// No extension, or one without the flag: the board's run button and its period bar, as before.
const before = board();
assert.match(before, solveButton);
assert.match(before, periodBar);
const without = board({});
assert.match(without, solveButton);
assert.match(without, periodBar);
// The flag: no run button of the board's own; the period bar and the solve bar's row stay.
const owned = board({ ownsRun: true });
assert.doesNotMatch(owned, solveButton);
assert.match(owned, periodBar);
assert.match(owned, /chrona-sched__solve-bar/);

// A board with no flag keeps every run entry exactly as before: the Auto Schedule button, the conversion surface's
// Auto Schedule entry that opens its dialog, and the Review button of a run's result. The flag left out, an
// extension without it and the flag set false draw the same markup.
const resumeRun = { kind: "finished" as const, onDiscard: (): void => undefined, onReview: (): void => undefined, runId: "run-1" };
const withResult = board(undefined, { resumeRun });
assert.match(withResult, /<button[^>]*chrona-sched__solve-button[^>]*>Auto Schedule<\/button>/);
assert.match(withResult, /<button[^>]*data-testid="resume-review"[^>]*>Review<\/button>/);
assert.equal(board({}, { resumeRun }), withResult);
assert.equal(board({ ownsRun: false }, { resumeRun }), withResult);
// The free board without a solve: the conversion entry opens the Auto Schedule dialog.
const conversion = { conversionSurface: { connected: false }, interval: "week" as const, onIntervalChange: (): void => undefined, onRequestSolve: undefined };
const free = board(undefined, conversion);
assert.match(free, /<button[^>]*data-testid="conversion-optimize"[^>]*>Auto Schedule<\/button>/);
assert.equal(board({}, conversion), free);
assert.equal(board({ ownsRun: false }, conversion), free);
// The flag takes only the board's own button: the result's Review button stays.
const ownedResult = board({ ownsRun: true }, { resumeRun });
assert.doesNotMatch(ownedResult, solveButton);
assert.match(ownedResult, /data-testid="resume-review"/);

console.log("ownsRun tests passed");
