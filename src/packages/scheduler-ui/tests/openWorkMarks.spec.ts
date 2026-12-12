import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BoardLocaleProvider } from "../src/boardLocale";
import { ChronaTimeline } from "../src/ChronaTimeline";
import { BoardExtensionProvider, type BoardExtension, type ShiftMark } from "../src/extension";
import { SchedulerLegend } from "../src/SchedulerLegend";
import { ShiftMarkNote } from "../src/ShiftMark";
import { defaultTimelineConfig, type SchedulerResource, type SchedulerUiEvent } from "../src/types";
import { UnscheduledPanel } from "../src/UnscheduledPanel";
import { TopDownView } from "../src/VerticalViews";

/*
 * Three optional inputs let a host's marks show where the board drew none: on open work (ShiftMark.inOpenWork: the
 * bars of the timeline's open row and the items of the side list), with a title and lines of their own in the hover
 * card and the dialog (ShiftMark.details), and at the head of a Top-down column (BoardExtension.personMarkOnColumns).
 * A host that passes none of them draws what it drew before: the markup with such a host's extension is the markup
 * with the same extension as it was before these inputs existed, compared whole.
 */
// The server render has no layout effects to run: their warning is not this test's subject.
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const window = { end: new Date(2026, 10, 9), start: new Date(2026, 10, 2) };
const resources: SchedulerResource[] = [
  { id: "r1", name: "Avery" },
  { id: "r2", name: "Blake" },
];
const open: SchedulerUiEvent[] = [
  { end: new Date(2026, 10, 3, 12), id: "open-1", resourceId: "nobody", start: new Date(2026, 10, 3, 9), status: "needsCover", title: "WO-1" },
  { end: new Date(2026, 10, 4, 12), id: "open-2", resourceId: "nobody", start: new Date(2026, 10, 4, 9), status: "needsCover", title: "WO-2" },
];
const assigned: SchedulerUiEvent[] = [
  { end: new Date(2026, 10, 2, 12), id: "bar-1", resourceId: "r1", start: new Date(2026, 10, 2, 9), status: "assigned", title: "WO-3" },
];

const glyph = React.createElement("i", { "data-glyph": "" });
const mark = (more: Partial<ShiftMark>): ((event: SchedulerUiEvent) => ShiftMark | undefined) => (event) =>
  event.id === "open-1" || event.id === "bar-1" ? { glyph, label: "Not ready. Longitude: Empty", tone: "attention", ...more } : undefined;
const personMark = (resource: SchedulerResource): React.ReactNode =>
  resource.id === "r2" ? React.createElement("span", { "data-person-mark": resource.id }, "!") : null;

const render = (extension: BoardExtension | undefined, node: React.ReactElement): string =>
  // The board writes its times in the hour format the host provides (BoardLocaleProvider); 24-hour here.
  renderToStaticMarkup(React.createElement(BoardLocaleProvider, { hourFormat: "24", children: React.createElement(BoardExtensionProvider, { extension, children: node }) }));

// ---------------------------------------------------------------- the side list
const panel = React.createElement(UnscheduledPanel, { events: open, window });
const plainPanel = render(undefined, panel);
assert.equal(render({}, panel), plainPanel, "an extension with no mark: the side list as with none");
// A mark that does not ask to show on open work (every mark before this input): the list is what it was.
assert.equal(render({ shiftMark: mark({}) }, panel), plainPanel, "a mark with no inOpenWork draws nothing in the side list");
assert.equal(render({ shiftMark: mark({ details: { lines: ["a"], title: "t" } }) }, panel), plainPanel);
assert.ok(!plainPanel.includes("unscheduled-mark"));
const markedPanel = render({ shiftMark: mark({ inOpenWork: true }) }, panel);
assert.equal((markedPanel.match(/data-testid="unscheduled-mark"/g) ?? []).length, 1, "the marked item alone carries the mark");
assert.match(markedPanel, /chrona-sched__shift-mark--attention[^>]*title="Not ready\. Longitude: Empty"/);
assert.match(markedPanel, /<span>Not ready\. Longitude: Empty<\/span>/, "the side list says the mark's words");
assert.match(markedPanel, /aria-label="WO-1, [^"]*, Not ready\. Longitude: Empty"/, "the item's name ends with the mark's words");
assert.match(markedPanel, /aria-label="WO-2, [^"]*"/);
assert.ok(!/aria-label="WO-2, [^"]*Not ready/.test(markedPanel), "an item with no mark is named as before");
// The side list's own words (ShiftMark.list): the text beside the glyph, the rest on a muted line of its own; the
// item's name keeps the label. A mark with no `list` is drawn as above, compared whole.
assert.ok(!markedPanel.includes("unscheduled-mark-more") && !markedPanel.includes("unscheduled-mark--muted"));
const listed = render({ shiftMark: mark({ inOpenWork: true, list: { more: "+2 more", text: "No longitude" } }) }, panel);
assert.match(listed, /<span>No longitude<\/span><\/span><span class="chrona-sched__unscheduled-mark-more" data-testid="unscheduled-mark-more">\+2 more<\/span>/);
assert.match(listed, /aria-label="WO-1, [^"]*, Not ready\. Longitude: Empty"/);
const oneReason = render({ shiftMark: mark({ inOpenWork: true, list: { text: "No longitude" } }) }, panel);
assert.equal(oneReason, markedPanel.replace("<span>Not ready. Longitude: Empty</span>", "<span>No longitude</span>"), "a list with no more: the same markup with its text");
const mutedNote = render({ shiftMark: mark({ inOpenWork: true, list: { muted: true, text: "Its technician isn’t on this board" }, quiet: true }) }, panel);
assert.match(mutedNote, /class="chrona-sched__unscheduled-mark chrona-sched__unscheduled-mark--muted" data-testid="unscheduled-mark"><span>Its technician/);
assert.equal(render({ shiftMark: mark({ list: { more: "+2 more", text: "No longitude" } }) }, panel), plainPanel, "list without inOpenWork draws nothing");
// A quiet mark keeps its glyph off the list, as it does off a shift; its words stay.
assert.ok(!render({ shiftMark: mark({ inOpenWork: true, quiet: true }) }, panel).includes("data-glyph"));

// ---------------------------------------------------------------- the timeline's open row
const timeline = React.createElement(ChronaTimeline, {
  config: defaultTimelineConfig,
  hourFormat: "24",
  events: assigned,
  resources,
  today: new Date(2026, 10, 2),
  unscheduledEvents: open,
  window,
});
const plainTimeline = render(undefined, timeline);
const laneOf = (html: string): string => {
  const from = html.indexOf('data-testid="unscheduled-lane"');
  assert.ok(from >= 0, "the open row is drawn");
  return html.slice(from, html.indexOf("chrona-sched__resource-label", from));
};
assert.match(laneOf(plainTimeline), /data-event-id="open-1"/);
// A mark on a shift shows on its bar, as it always did, and not in the open row unless it asks to.
const quietLane = render({ shiftMark: mark({}) }, timeline);
assert.equal(laneOf(quietLane), laneOf(plainTimeline), "a mark with no inOpenWork leaves the open row as it was");
assert.match(quietLane, /data-glyph/, "the same mark still shows on the assigned bar");
const markedLane = laneOf(render({ shiftMark: mark({ inOpenWork: true }) }, timeline));
assert.equal((markedLane.match(/data-glyph/g) ?? []).length, 1, "the marked bar of the open row carries the glyph");
assert.match(markedLane, /aria-label="WO-1, [^"]*, Not ready\. Longitude: Empty"/);
assert.ok(!/aria-label="WO-2, [^"]*Not ready/.test(markedLane));

// A mark follows its shift's title unless it asks to lead (ShiftMark.leads): then it comes first, on the bar and in
// the open row, and is drawn once.
const trailing = render({ shiftMark: mark({ inOpenWork: true }) }, timeline);
assert.match(trailing, /<span>WO-3<\/span><span aria-hidden="true" class="chrona-sched__shift-mark chrona-sched__shift-mark--attention"/, "a mark with no leads: after the title, as before");
assert.match(laneOf(trailing), /WO-1<\/span><span aria-hidden="true" class="chrona-sched__shift-mark chrona-sched__shift-mark--attention"/);
assert.ok(!trailing.includes("chrona-sched__shift-mark--leads"));
const leading = render({ shiftMark: mark({ inOpenWork: true, leads: true }) }, timeline);
assert.match(leading, /chrona-sched__shift-mark--leads" title="[^"]*"><i data-glyph=""><\/i><\/span><span>WO-3<\/span>/, "a mark that leads: before the title");
assert.match(laneOf(leading), /chrona-sched__shift-mark--leads" title="[^"]*"><i data-glyph=""><\/i><\/span><span class="chrona-sched__lane-bar-title">WO-1</);
assert.equal((leading.match(/data-glyph/g) ?? []).length, 2, "each marked bar carries its glyph once");

// ---------------------------------------------------------------- the Top-down column's head
const topDown = React.createElement(TopDownView, { events: assigned, hourFormat: "24", resources, window: { end: new Date(2026, 10, 3), start: new Date(2026, 10, 2) } });
const plainTopDown = render(undefined, topDown);
assert.equal(render({ personMark }, topDown), plainTopDown, "a person mark with no personMarkOnColumns: the columns' heads as before");
assert.equal(render({ personMarkOnColumns: true }, topDown), plainTopDown, "no person mark: nothing to draw");
const markedTopDown = render({ personMark, personMarkOnColumns: true }, topDown);
assert.match(markedTopDown, />Blake<span data-person-mark="r2">!<\/span><\/div>/, "the mark follows the name at the column's head");
assert.equal((markedTopDown.match(/data-person-mark/g) ?? []).length, 1, "a resource with no mark has none");

// ---------------------------------------------------------------- the note in the hover card and the dialog
const note = (one: ShiftMark): string => renderToStaticMarkup(React.createElement(BoardLocaleProvider, { hourFormat: "24", children: React.createElement(ShiftMarkNote, { className: "x", mark: one }) }));
assert.equal(
  note({ glyph, label: "Clocked in", tone: "attention" }),
  '<p class="chrona-sched__shift-mark-note x"><span aria-hidden="true" class="chrona-sched__shift-mark chrona-sched__shift-mark--attention"><i data-glyph=""></i></span><span>Clocked in</span></p>',
  "a mark with no details: the note as it was",
);
const detailed = note({ details: { lines: ["Longitude: Empty", "Duration: Empty"], title: "Not ready" }, glyph, label: "Not ready. Longitude: Empty, and 1 more", tone: "attention" });
assert.match(detailed, /^<div class="chrona-sched__shift-mark-details x"/);
assert.match(detailed, /<span>Not ready<\/span><\/p><ul class="chrona-sched__shift-mark-lines"><li>Longitude: Empty<\/li><li>Duration: Empty<\/li><\/ul>/);
assert.ok(!detailed.includes("and 1 more"), "the card lists every line in place of the label");
assert.ok(!detailed.includes("shift-mark-closing"), "details with no closing line end with the lines, as before");
const closed = note({ details: { closing: "Open the work order to fix it.", lines: ["No longitude"], title: "Auto Schedule skips this" }, glyph, label: "No longitude", tone: "attention" });
assert.match(closed, /<li>No longitude<\/li><\/ul><p class="chrona-sched__shift-mark-closing">Open the work order to fix it\.<\/p><\/div>$/);
// A note that is no warning (ShiftMark.note "info"): the neutral info box, with its own glyph in place of the mark's.
assert.equal(
  note({ glyph, label: "Under way, kept in place", note: { glyph: React.createElement("b", { "data-info": "" }), tone: "info" } }),
  '<p class="chrona-sched__shift-mark-note chrona-sched__shift-mark-note--info x" data-note-tone="info"><span aria-hidden="true" class="chrona-sched__shift-mark"><b data-info=""></b></span><span>Under way, kept in place</span></p>',
);

// ---------------------------------------------------------------- the legend
const twoMarks = (more: Partial<ShiftMark>): ((event: SchedulerUiEvent) => ShiftMark | undefined) => (event) => ({ glyph, label: `Not ready. ${event.title}`, ...more });
const legend = React.createElement(SchedulerLegend, { events: [...assigned, ...open] });
const eachLabel = render({ shiftMark: twoMarks({}) }, legend);
assert.equal((eachLabel.match(/data-glyph/g) ?? []).length, 3, "marks with no legend words: an entry for each different label, as before");
assert.match(eachLabel, /Not ready\. WO-3/);
// An extension that says its legend entries itself (BoardExtension.legendMarks): those alone, also with no mark on a
// shift in view; an empty list is no entry. Absent = the entries gathered above, compared whole.
assert.equal(render({ legendMarks: undefined, shiftMark: twoMarks({}) }, legend), eachLabel, "absent: the gathered entries, as before");
const ownEntry = render({ legendMarks: [{ glyph, label: "Auto Schedule skips these", tone: "attention" }], shiftMark: twoMarks({}) }, legend);
assert.equal((ownEntry.match(/data-glyph/g) ?? []).length, 1, "the extension's own entry, in place of the gathered ones");
assert.match(ownEntry, /chrona-sched__shift-mark--attention[^>]*>.*Auto Schedule skips these/);
assert.match(render({ legendMarks: [{ glyph, label: "Auto Schedule skips these" }] }, React.createElement(SchedulerLegend, { events: [] })), /Auto Schedule skips these/, "with no shift in view too");
assert.equal(render({ legendMarks: [], shiftMark: twoMarks({}) }, legend), render({}, legend), "an empty list: no mark entry");
// An extension's notice at the legend's end (BoardExtension.legendNote): after the entries, also with none; absent = the legend as before.
assert.equal(render({ legendNote: undefined, shiftMark: twoMarks({}) }, legend), eachLabel, "absent: no notice, the legend as before");
assert.equal(render({}, React.createElement(SchedulerLegend, { events: [] })), "", "absent and nothing to explain: no legend");
const noted = render({ legendNote: "© openrouteservice by HeiGIT | Data from OpenStreetMap", shiftMark: twoMarks({}) }, legend);
assert.match(noted, /Not ready\. WO-3.*<span class="chrona-sched__legend-note" data-testid="legend-note">© openrouteservice by HeiGIT \| Data from OpenStreetMap<\/span><\/div>$/);
assert.match(render({ legendNote: "Notice" }, React.createElement(SchedulerLegend, { events: [] })), /role="note".*legend-note[^>]*>Notice</, "a notice alone: the legend shows it");
const oneEntry = render({ shiftMark: twoMarks({ legend: "Not ready" }) }, legend);
assert.equal((oneEntry.match(/data-glyph/g) ?? []).length, 1, "marks that share legend words share one entry");
assert.match(oneEntry, /title="Not ready"[^>]*><i data-glyph=""><\/i><\/span>Not ready<\/span>/);
assert.ok(!oneEntry.includes("WO-3"), "the legend says the shared words, not one mark's label");

console.log("open work marks tests passed");
