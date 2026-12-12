import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ChronaTimeline } from "../src/ChronaTimeline";
import type { RowUnderlayInput, TimelineExtension } from "../src/extension";
import { defaultTimelineConfig, type SchedulerResource, type SchedulerUiEvent } from "../src/types";

/*
 * Two optional inputs of the timeline's extension (brief S17b, travel on the timeline and the efficiency bar): a layer
 * of each resource row behind its bars (TimelineExtension.rowUnderlay) and a summary under the row's name
 * (TimelineExtension.rowSummary). A host that passes neither draws what it drew before: the markup with an extension
 * that has neither is the markup with none, compared whole.
 */
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const window = { end: new Date(2026, 10, 20), start: new Date(2026, 10, 19) };
const resources: SchedulerResource[] = [
  { id: "r1", name: "Avery" },
  { id: "r2", name: "Blake" },
];
const events: SchedulerUiEvent[] = [{ end: new Date(2026, 10, 19, 12), id: "w1", resourceId: "r1", start: new Date(2026, 10, 19, 9), status: "assigned", title: "WO-1" }];
const config = { ...defaultTimelineConfig, pxPerHour: 100 };
const render = (extension: TimelineExtension | undefined): string =>
  renderToStaticMarkup(React.createElement(ChronaTimeline, { config, events, hourFormat: "24" as const, resources, window, ...(extension ? { extension } : {}) }));

const plain = render(undefined);
assert.equal(render({}), plain, "an extension with neither input: the timeline as with none");
assert.equal(render({ rowSummary: () => null, rowUnderlay: () => null }, ), plain, "inputs that draw nothing: the timeline as before");

// The layer: once a row, behind the row's bars, with the row's resource, its zoom and where an instant lies.
const seen: RowUnderlayInput[] = [];
const layered = render({
  rowUnderlay: (input) => {
    seen.push(input);
    return React.createElement("i", { "data-underlay": input.resource.id, style: { left: input.offset(new Date(2026, 10, 19, 10)) } });
  },
});
assert.deepEqual(seen.map((one) => one.resource.id), ["r1", "r2"]);
assert.equal(seen[0]?.pxPerHour, 100);
assert.equal(seen[0]?.laneHeight, config.rowHeight);
assert.equal(seen[0]?.drag, undefined, "no drag under way: none is handed");
// The stretch in view comes once the timeline has measured its width (a layout effect, not run on the server).
assert.equal(seen[0]?.visible, undefined, "not measured yet: none is handed");
assert.equal(seen[0]?.offset(new Date(2026, 10, 19, 10)), 1000);
const underlayAt = layered.indexOf('data-underlay="r1"');
assert.ok(underlayAt > 0 && underlayAt < layered.indexOf('data-event-id="w1"'), "the layer comes before the row's bars: drawn behind them");

// The summary: under the name, in the row's label.
const summed = render({ rowSummary: (resource) => React.createElement("b", { "data-summary": resource.id }) });
assert.match(summed, /chrona-sched__resource-label[^>]*data-resource-id="r2"[^>]*>.*?Blake.*?data-summary="r2"/);
// Its own hover target: wrapped in data-hover-own, which keeps the resource's card off it (SchedulerSurface.subjectOf),
// so a summary's tooltip and the resource's card never open together.
assert.match(summed, /data-hover-own=""[^>]*><b data-summary="r2">/);

// A third optional input: a bar's cut title ends in an ellipsis (TimelineExtension.titleEllipsis); absent, as before.
assert.match(render({ titleEllipsis: true }), /<span class="chrona-sched__bar-title--ellipsis">WO-1<\/span>/);
assert.ok(!plain.includes("chrona-sched__bar-title--ellipsis"), "absent: the title as before");
assert.equal(render({ titleEllipsis: false }), plain, "false: the timeline as with none");

console.log("rowUnderlay.spec: passed");
