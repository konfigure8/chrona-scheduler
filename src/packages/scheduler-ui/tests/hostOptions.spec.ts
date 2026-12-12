import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ContextMenu, type ContextMenuItem, dressMenuItem, EVENT_MENU_ACTIONS } from "../src/ContextMenu";
import { barPress, resourceNameProps, resourceOpens } from "../src/interactions";
import { SchedulerSurface, type SchedulerSurfaceProps } from "../src/SchedulerSurface";
import { markOnShift } from "../src/ShiftMark";
import { defaultTimelineConfig } from "../src/types";
import type { SchedulerResource, SchedulerUiEvent } from "../src/types";

/*
 * Two optional inputs of the board for a host that asks (the board on a scheduler's record), and what every other host
 * gets when it passes neither: exactly what it got before.
 * - openWorkInEveryLayout: the top-down layout draws an open column first, and the roster keeps the side list;
 * - onOpenResource: a resource's name takes focus and opens the resource's record;
 * - openWorkInSideListOnly: no layout draws the open work, and each keeps the side list;
 * - hoverUndated: an item of the side list with no date yet gets the hover card (the card's rows: hoverCard.spec.ts).
 * - unscheduledDatedTitle: the side list's dated items get a heading with their count;
 * - timelineEdgeDays: the day strip names the neighbouring day at an edge days lie beyond (the rule: timelineLayout.spec.ts);
 * - wholeBarTimes: a bar of the timeline shows its times whole or not at all.
 * - pickReadOnly: a read-only board takes a click on a bar as a pick.
 * - ShiftMark.onReview: an extension's mark also stands on a shift under review.
 */
// The server render has no layout effects to run: their warning is not this test's subject.
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const OPEN = "nobody";
const day = new Date(2026, 10, 16);
const at = (hour: number): Date => new Date(2026, 10, 16, hour);
const resources: readonly SchedulerResource[] = [
  { id: "r-ana", name: "Ana" },
  { id: "r-ben", name: "Ben" },
];
const events: readonly SchedulerUiEvent[] = [{ end: at(11), id: "e-1", resourceId: "r-ana", start: at(9), status: "assigned", title: "WO-1" }];
const open: readonly SchedulerUiEvent[] = [{ end: at(15), id: "e-open", resourceId: OPEN, start: at(13), status: "needsCover", title: "WO-OPEN" }];

function board(view: SchedulerSurfaceProps["view"], extra: Partial<SchedulerSurfaceProps>): string {
  const props: SchedulerSurfaceProps = {
    config: defaultTimelineConfig,
    editable: false,
    hourFormat: "24",
    events,
    resources,
    unassignedResourceId: OPEN,
    unscheduledEvents: open,
    view,
    window: view === "topDown" ? { end: new Date(2026, 10, 17), start: day } : { end: new Date(2026, 10, 23), start: day },
    ...extra,
  };
  return renderToStaticMarkup(React.createElement(SchedulerSurface, props));
}

const titles = (html: string): string[] => [...html.matchAll(/class="chrona-sched__vertical-title[^"]*"[^>]*>([^<]*)</g)].map((match) => match[1] as string);
const count = (html: string, pattern: RegExp): number => (html.match(pattern) ?? []).length;

// ---- the open work in every layout
const topDownBefore = board("topDown", {});
assert.deepEqual(titles(topDownBefore), ["Ana", "Ben"], "a host that does not ask: one column for each resource and no other");
assert.doesNotMatch(topDownBefore, /data-event-id="e-open"[^>]*class="chrona-sched__vertical-event/, "and the open work is on no column");
assert.equal(board("topDown", { openWorkInEveryLayout: false }), topDownBefore, "false is the same as absent");
const topDownOpen = board("topDown", { openWorkInEveryLayout: true, strings: { rosterOpenShifts: "Unassigned work orders" } });
assert.deepEqual(titles(topDownOpen), ["Unassigned work orders", "Ana", "Ben"], "a host that asks: the open column first, named as the roster's open row");
assert.equal(count(topDownOpen, /class="chrona-sched__vertical-event[ "]/g), 2, "the open work is a bar on the open column");
assert.match(topDownOpen, /chrona-sched__vertical-event chrona-sched__bar--needs-cover/, "drawn as open work");
// Without a nobody of the host's there is no column to hold the work.
assert.deepEqual(titles(board("topDown", { openWorkInEveryLayout: true, unassignedResourceId: undefined })), ["Ana", "Ben"]);

const rosterBefore = board("roster", {});
assert.equal(count(rosterBefore, /chrona-sched__unscheduled-item/g), 0, "a host that does not ask: the roster has no side list");
const rosterOpen = board("roster", { openWorkInEveryLayout: true });
assert.ok(count(rosterOpen, /chrona-sched__unscheduled-item/g) > 0, "a host that asks: the roster keeps the side list");
// The timeline is the same either way.
assert.equal(board("timeline", { openWorkInEveryLayout: true }), board("timeline", {}));

// ---- the open work in the side list alone
for (const view of ["timeline", "roster", "topDown"] as const) {
  const before = board(view, {});
  assert.equal(board(view, { openWorkInSideListOnly: false }), before, `${view}: false is the same as absent`);
  // An input that changes nothing until the pointer moves: the markup is the same.
  assert.equal(board(view, { hoverUndated: true }), before, `${view}: hoverUndated draws nothing of its own`);
  // Where the timeline opens is a scroll position, set once it is laid out: the markup is the same with it.
  assert.equal(board(view, { initialScrollDate: at(8) }), before, `${view}: initialScrollDate draws nothing of its own`);
  const only = board(view, { openWorkInSideListOnly: true });
  assert.equal(count(only, /chrona-sched__unscheduled-item/g), 1, `${view}: the open work is in the side list`);
  assert.equal(count(only, /data-event-id="e-open"/g), 1, `${view}: and nowhere else`);
  assert.doesNotMatch(only, /data-testid="unscheduled-lane"|chrona-sched__roster-open|chrona-sched__bar--needs-cover/, `${view}: no open row, no open column and no legend entry for it`);
  assert.match(only, /data-event-id="e-1"/, `${view}: the assigned work stays on its row`);
  // With the option for every layout too: the side list alone wins.
  assert.equal(board(view, { openWorkInEveryLayout: true, openWorkInSideListOnly: true }), only);
}
assert.match(board("timeline", {}), /data-testid="unscheduled-lane"/, "a host that does not ask: the timeline's open row, as before");
assert.match(board("roster", {}), /chrona-sched__roster-open/, "and the roster's");

// ---- a resource's name opens its record
assert.equal(resourceOpens({}), false);
assert.equal(resourceOpens({ onOpenResource: undefined }), false);
assert.equal(resourceOpens({ onOpenResource: (): void => undefined }), true);
assert.deepEqual(resourceNameProps(false), {}, "a name is no control for a host that opens no resource");
assert.deepEqual(resourceNameProps(true), { tabIndex: 0 });
const onOpenResource = (): void => undefined;
for (const view of ["timeline", "roster", "topDown"] as const) {
  const before = board(view, { openWorkInEveryLayout: true });
  assert.equal(count(before, /data-resource-id="[^"]*"[^>]*tabindex|tabindex="0"[^>]*data-resource-id/g), 0, `${view}: no name takes focus for a host that opens no resource`);
  const after = board(view, { onOpenResource, openWorkInEveryLayout: true });
  for (const resource of resources) {
    assert.match(after, new RegExp(`<[^>]*data-resource-id="${resource.id}"[^>]*tabindex="0"|<[^>]*tabindex="0"[^>]*data-resource-id="${resource.id}"`), `${view}: ${resource.name}'s name takes focus`);
  }
  // The open row is no resource: it has no record to open and takes no focus.
  assert.doesNotMatch(after, new RegExp(`data-resource-id="${OPEN}"`), `${view}: the open row is no resource`);
  // Nothing else of the markup changes: without the focus the two are the same.
  const plain = after.replace(/(<[^>]*data-resource-id="[^"]*"[^>]*?) tabindex="0"/g, "$1");
  assert.equal(view === "topDown" ? plain.replace(/ data-resource-id="r-(ana|ben)"/g, "") : plain, before, `${view}: only the names change`);
}

// ---- the side list's heading for its dated items
const undated: readonly SchedulerUiEvent[] = [{ end: new Date(3_600_000), id: "e-undated", resourceId: OPEN, start: new Date(0), status: "needsCover", title: "WO-UNDATED", undated: true }];
const headings = (html: string): string[] =>
  [...html.matchAll(/chrona-sched__unscheduled-group-name">([^<]*)<\/span>[^<]*<span class="chrona-sched__unscheduled-group-count">\(([0-9]+)\)/g)].map((match) => `${match[1]} (${match[2]})`);
for (const view of ["timeline", "roster", "topDown"] as const) {
  const before = board(view, { openWorkInSideListOnly: true, undatedEvents: undated });
  assert.deepEqual(headings(before), ["No date (1)"], `${view}: a host that does not ask: the dated items have no heading, as before`);
  const headed = board(view, { openWorkInSideListOnly: true, undatedEvents: undated, unscheduledDatedTitle: "With a date" });
  assert.deepEqual(headings(headed), ["With a date (1)", "No date (1)"], `${view}: a host that asks: the dated items first under their heading, No date last`);
  assert.ok(headed.indexOf('data-event-id="e-open"') < headed.indexOf('data-event-id="e-undated"'), `${view}: in that order`);
  // A host's own words for an item with no date: the heading, the item's line and its spoken name; "No date" is gone.
  const worded = board(view, { openWorkInSideListOnly: true, undatedEvents: undated, unscheduledUndatedText: "Not scheduled" });
  assert.deepEqual(headings(worded), ["Not scheduled (1)"], `${view}: the heading takes the host's words`);
  assert.ok(worded.includes('chrona-sched__unscheduled-time">Not scheduled</span>'), `${view}: the item's line takes them`);
  assert.ok(worded.includes('aria-label="WO-UNDATED, Not scheduled'), `${view}: its spoken name takes them`);
  assert.ok(!worded.includes("No date"), `${view}: nothing says No date`);
}
// A layout with no side list draws no heading.
assert.equal(board("roster", { unscheduledDatedTitle: "With a date" }), board("roster", {}), "the heading is the side list's alone");
// A group of the host's own keeps its name; only the items with none take the heading.
const grouped = board("timeline", {
  groupBy: ["Team"],
  openWorkInSideListOnly: true,
  unscheduledDatedTitle: "With a date",
  unscheduledEvents: [...open, { ...(open[0] as SchedulerUiEvent), groups: { Team: "North" }, id: "e-north" }],
});
assert.deepEqual(headings(grouped), ["North (1)", "With a date (1)"]);

// ---- a length under an hour in the host's own words
const brief: readonly SchedulerUiEvent[] = [{ end: new Date(2026, 10, 16, 13, 45), id: "e-brief", resourceId: OPEN, start: at(13), status: "needsCover", title: "WO-BRIEF" }];
const durations = (html: string): string[] => [...html.matchAll(/chrona-sched__unscheduled-duration">([^<]*)</g)].map((match) => (match[1] as string).replace(/\s/g, " "));
assert.deepEqual(durations(board("timeline", { unscheduledEvents: brief })), ["0 h 45 min"], "a host that supplies no words: the hours are written, as before");
assert.deepEqual(durations(board("timeline", { minutesLength: "{minutes} min", unscheduledEvents: brief })), ["45 min"]);
assert.equal(board("timeline", { minutesLength: "{minutes} min" }), board("timeline", {}), "an hour or more is written as before");

// ---- the day strip's edges, and a bar's times
// The server render has no width yet, so no edge is named: the markup is the same with the input.
assert.equal(board("timeline", { timelineEdgeDays: true }), board("timeline", {}), "timelineEdgeDays draws nothing before the board has a width");
assert.equal(board("timeline", { timelineEdgeDays: false, wholeBarTimes: false }), board("timeline", {}), "false is the same as absent");
const wide = { ...defaultTimelineConfig, fitToWidth: false, pxPerHour: 100 };
const times = (html: string): number => count(html, /class="chrona-sched__bar-time"/g);
const hourLong: readonly SchedulerUiEvent[] = [{ end: at(10), id: "e-short", resourceId: "r-ben", start: at(9), status: "assigned", title: "WO-1009" }];
const cut = board("timeline", { config: wide, events: [...events, ...hourLong], openWorkInSideListOnly: true });
assert.equal(times(cut), 2, "a host that does not ask: every bar carries its times, cut at its edge where it is narrow");
const whole = board("timeline", { config: wide, events: [...events, ...hourLong], openWorkInSideListOnly: true, wholeBarTimes: true });
assert.equal(times(whole), 1, "a host that asks: the bar an hour wide leaves its times out");
assert.match(whole, /data-event-id="e-1"[^>]*>(?:(?!<\/button>).)*chrona-sched__bar-time/, "the two-hour bar shows them whole");
assert.doesNotMatch(whole, /data-event-id="e-short"[^>]*>(?:(?!<\/button>).)*chrona-sched__bar-time/);
assert.equal(whole.replace(/<span class="chrona-sched__bar-time">[^<]*<\/span>/g, ""), cut.replace(/<span class="chrona-sched__bar-time">[^<]*<\/span>/g, ""), "nothing else of the markup changes");


// ---- a pick on a read-only board
// A host that does not ask: a press on a read-only board's bar starts nothing, so the click that follows neither selects nor reports it.
assert.equal(barPress(false, undefined), "none", "a host that does not ask: a read-only bar takes no click");
assert.equal(barPress(false, false), "none", "false is the same as absent");
// A host that asks: the press is noted for the click, and nothing is dragged.
assert.equal(barPress(false, true), "pick");
// A board that can be edited drags as before, whatever the host says about picks.
assert.deepEqual([barPress(true, undefined), barPress(true, false), barPress(true, true)], ["drag", "drag", "drag"]);
// Nothing is drawn differently for a pick: the board's markup is the same with it and without, in every layout.
for (const view of ["timeline", "topDown", "roster"] as const) {
  assert.equal(board(view, { pickReadOnly: true }), board(view, {}), `${view}: a pick changes no markup`);
  assert.equal(board(view, { pickReadOnly: false }), board(view, {}), `${view}: false is the same as absent`);
}

// ---- what a drag may change (SchedulerUiEvent.moves; the drag results: interactions.spec.ts, locks.spec.ts)
// A host whose items carry no `moves`: an editable board draws each bar's resize handles, as before. With either
// value the bar has none, and nothing else of the markup changes.
const handle = /<span aria-hidden="true" class="chrona-sched__(?:bar|vertical)-handle chrona-sched__(?:bar|vertical)-handle--(?:start|end)"[^>]*>(?:(?!<\/span>).)*<\/span>/g;
for (const view of ["timeline", "topDown"] as const) {
  const before = board(view, { config: wide, editable: true });
  assert.ok(count(before, handle) > 0, `${view}: a host that does not say what a drag may change: the bars resize, as before`);
  for (const moves of ["row", "rowAndStart"] as const) {
    const limited = board(view, { config: wide, editable: true, events: events.map((event) => ({ ...event, moves })) });
    assert.equal(count(limited, handle), 0, `${view} ${moves}: no resize handle`);
    assert.equal(limited, before.replace(handle, ""), `${view} ${moves}: only the handles change`);
  }
}

// ---- a host's dress of a work item's menu (eventMenu): an icon for each action, and a divider
// Absent, or an action the dress names nothing for: the very same item, so the menu is exactly as before.
const pinItem: ContextMenuItem = { id: "pin", label: "Pin", onSelect: (): void => undefined };
assert.equal(dressMenuItem(pinItem, "pin", undefined), pinItem, "a host that dresses nothing: the same item");
assert.equal(dressMenuItem(pinItem, "pin", {}), pinItem, "an empty dress: the same item");
assert.equal(dressMenuItem(pinItem, "pin", { dividerBefore: ["unschedule"], icons: { unpin: "U" } }), pinItem, "a dress for other actions: the same item");
const icon = React.createElement("svg", { "data-icon": "pin" });
assert.deepEqual(dressMenuItem(pinItem, "pin", { icons: { pin: icon } }), { ...pinItem, icon }, "a host that gives the action an icon: the item carries it");
assert.deepEqual(dressMenuItem(pinItem, "unschedule", { dividerBefore: ["unschedule"] }), { ...pinItem, dividerBefore: true }, "and a divider before the actions it names");
assert.deepEqual([...EVENT_MENU_ACTIONS].sort(), ["delete", "move-to", "open", "open-record", "pin", "reassign-to", "unpin", "unschedule", "why-not"]);
// The menu a host gives no icon is drawn as before: each item its label alone, with the classes it always had.
const menu = (items: readonly ContextMenuItem[]): string => renderToStaticMarkup(React.createElement(ContextMenu, { items, onClose: (): void => undefined, x: 0, y: 0 }));
const plain = menu([pinItem, { danger: true, dividerBefore: true, id: "delete", label: "Delete", onSelect: (): void => undefined }]);
assert.equal(
  plain,
  '<div class="chrona-sched__menu" role="menu" style="left:0;top:0;visibility:hidden">' +
    '<button class="chrona-sched__menu-item" data-item-id="pin" role="menuitem" type="button">Pin</button>' +
    '<div class="chrona-sched__menu-separator" role="separator"></div>' +
    '<button class="chrona-sched__menu-item chrona-sched__menu-item--danger" data-item-id="delete" role="menuitem" type="button">Delete</button></div>',
  "a menu with no icon: the markup it always had",
);
const iconed = menu([{ ...pinItem, icon }, { id: "open", label: "Open", onSelect: (): void => undefined }]);
assert.equal(count(iconed, /class="chrona-sched__menu-item chrona-sched__menu-item--iconed"/g), 2, "a menu with an icon: every item keeps the icon column");
assert.match(iconed, /<span aria-hidden="true" class="chrona-sched__menu-icon"><svg data-icon="pin"><\/svg><\/span>Pin/, "the icon before the label");
assert.match(iconed, /<span aria-hidden="true" class="chrona-sched__menu-icon"><\/span>Open/, "an item with none keeps its label in line");
// The menu is closed until a right-click: the board's markup is the same with a dress and without, in every layout.
for (const view of ["timeline", "topDown", "roster"] as const) {
  assert.equal(board(view, { editable: true, eventMenu: { dividerBefore: ["unschedule"], icons: { pin: icon } } }), board(view, { editable: true }), `${view}: a dress changes no markup`);
}

// ---- why a read-only board takes no drag (readOnlyNote)
const noted = /title="Save or discard the plan first\."/g;
for (const view of ["timeline", "topDown"] as const) {
  const before = board(view, {});
  assert.equal(count(before, noted), 0, `${view}: a host that says nothing: no bar has a title, as before`);
  const said = board(view, { readOnlyNote: "Save or discard the plan first." });
  assert.equal(count(said, noted), 1, `${view}: a host that says it: the bar carries it as its title`);
  assert.match(said, /chrona-sched__bar--read-only-note/, `${view}: with the not-allowed cursor`);
  // The top-down bar's title was its times: the note takes its place there.
  const unnoted = (html: string): string => html.replace(/ chrona-sched__bar--read-only-note/g, "").replace(/ title="(Save or discard the plan first\.|09:00[^"]*)"/g, "");
  assert.equal(unnoted(said), unnoted(before), `${view}: nothing else of the markup changes`);
  // A board that can be edited takes drags: the note is not drawn.
  assert.equal(board(view, { editable: true, readOnlyNote: "Save or discard the plan first." }), board(view, { editable: true }), `${view}: an editable board draws no note`);
}

// ---- an extension's mark on a shift under review (ShiftMark.onReview)
{
  const shift = events[0] as SchedulerUiEvent;
  const proposed: SchedulerUiEvent = { ...shift, review: "proposed" };
  const mark = { glyph: null, label: "With a warning" };
  // A mark that does not ask: on a shift not under review it stands; under review it does not, as before.
  assert.equal(markOnShift(shift, mark), mark);
  assert.equal(markOnShift(proposed, mark), undefined, "a host that does not ask: no mark under review, as before");
  assert.equal(markOnShift(proposed, { ...mark, onReview: false }), undefined, "false is the same as absent");
  assert.equal(markOnShift({ ...shift, review: "ghost" }, mark), undefined);
  // A mark that asks stands under review too, and on a shift not under review as any mark does.
  const asks = { ...mark, onReview: true };
  assert.equal(markOnShift(proposed, asks), asks);
  assert.equal(markOnShift(shift, asks), asks);
  assert.equal(markOnShift(proposed, undefined), undefined);
}

console.log("host options tests passed");
