import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup as renderBare } from "react-dom/server";

import { BoardLocaleProvider } from "../src/boardLocale";

import { bandIn, EventHoverCard, hoverCardKey, hoverEntriesLink, HoverCardRows, placeHoverCard, placeInView, ResourceHoverCard, visibleRange } from "../src/EventHoverCard";
import { BoardExtensionProvider } from "../src/extension";
import { type HoverCardEntry } from "../src/hoverCard";
import { type ClosestTarget, ownTargetCell, PENCIL_MIN_BAR_PX, PENCIL_ROOM_PX, pencilLabel, pencilPlace, type PencilTarget, type RecordPencil } from "../src/RecordPencil";
import { SchedulerSurface, type SchedulerSurfaceProps } from "../src/SchedulerSurface";
import { defaultTimelineConfig } from "../src/types";
import type { SchedulerResource, SchedulerUiEvent } from "../src/types";

// The board writes its times in the hour format the host provides (BoardLocaleProvider); 24-hour here.
const renderToStaticMarkup = (node: React.ReactElement): string => renderBare(React.createElement(BoardLocaleProvider, { hourFormat: "24", children: node }));

/*
 * The pencil that opens a record, a resource's hover card and the card on focus: optional inputs of the board for a
 * host that asks (the board on a scheduler's record, Matt 2026-11-17), and what every other host gets when it passes
 * none of them: exactly what it got before.
 * - recordPencil: where the pencil goes for a target, and a board with no pencil draws none and listens to no focus;
 * - ownTargetCell: the focus on a row summary (its own hover target) in a resource's cell keeps that cell's pencil;
 * - resourceCard: a resource's card has the frame, the heading, the mark's note and the rows of a shift's card, one
 *   width in every state and no pencil (its name cell always has one);
 * - hoverCardKey: the keyboard's way into a card that holds a button, back out of it, and Esc;
 * - hoverOnFocus: absent and false are the board as it was;
 * - HoverCardEntry.lines: a row with no lines is written as before;
 * - EventHoverCardProps.pencil: a card with no pencil has none and takes no pointer;
 * - placeHoverCard: a shift's card is placed as before; a card that grows keeps the pointer as it grows.
 */
// The server render has no layout effects to run: their warning is not this test's subject.
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const day = new Date(2026, 10, 16);
const at = (hour: number): Date => new Date(2026, 10, 16, hour);
const resources: readonly SchedulerResource[] = [
  { id: "r-ana", name: "Ana" },
  { id: "r-ben", name: "Ben" },
];
const events: readonly SchedulerUiEvent[] = [{ end: at(11), id: "e-1", resourceId: "r-ana", start: at(9), status: "assigned", title: "WO-1" }];
const open: readonly SchedulerUiEvent[] = [{ end: at(15), id: "e-open", resourceId: "nobody", start: at(13), status: "needsCover", title: "WO-OPEN" }];
const pencil: RecordPencil = { icon: React.createElement("svg", { "data-icon": "edit" }), label: "Open {record}" };

function board(view: SchedulerSurfaceProps["view"], extra: Partial<SchedulerSurfaceProps>): string {
  const props: SchedulerSurfaceProps = {
    config: defaultTimelineConfig,
    editable: false,
    hourFormat: "24",
    events,
    resources,
    unassignedResourceId: "nobody",
    unscheduledEvents: open,
    view,
    window: view === "topDown" ? { end: new Date(2026, 10, 17), start: day } : { end: new Date(2026, 10, 23), start: day },
    ...extra,
  };
  return renderToStaticMarkup(React.createElement(SchedulerSurface, props));
}

// ---- where the pencil goes
const cell: PencilTarget = { offsetLeft: 0, offsetParent: {}, offsetTop: 0, offsetWidth: 60, parentElement: {}, tagName: "DIV" };
assert.deepEqual(pencilPlace(cell), { kind: "corner" }, "a resource's name cell is no button: the pencil is in its corner, whatever its width");
const row = {};
const bar = (width: number, parent: unknown = row): PencilTarget => ({ offsetLeft: 300, offsetParent: row, offsetTop: 4, offsetWidth: width, parentElement: parent, tagName: "BUTTON" });
assert.deepEqual(pencilPlace(bar(200)), { kind: "beside", left: 300 + 200 - 24 - 2, top: 6 }, "a wide bar: beside it, over its top right corner");
assert.deepEqual(pencilPlace(bar(PENCIL_MIN_BAR_PX)), { kind: "beside", left: 300 + PENCIL_MIN_BAR_PX - 26, top: 6 });
assert.equal(pencilPlace(bar(PENCIL_MIN_BAR_PX - 1)), undefined, "a bar too narrow for it: no pencil on the bar (its hover card holds it)");
assert.equal(pencilPlace(bar(200, {})), undefined, "a button its parent does not place (a chip in a table cell): no pencil on it");
assert.equal(pencilPlace({ ...bar(200), parentElement: null }), undefined);
// The room past what the bar shows: with less than the pencil takes, the pencil would cover the name or the times.
assert.equal(pencilPlace(bar(200), PENCIL_ROOM_PX - 1), undefined, "a bar whose name and times leave no room: no pencil on it");
assert.deepEqual(pencilPlace(bar(200), PENCIL_ROOM_PX), { kind: "beside", left: 474, top: 6 });
assert.equal(pencilLabel(pencil, "WO-1009"), "Open WO-1009");

// ---- the focus on a hover target of its own (an extension's row summary) in a resource's cell
/*
 * A resource's cell as the timeline draws it: the name, the row summary in its own hover target with something to
 * focus in it (the board's efficiency bar), and the pencil the board puts in the cell's corner. The focus on the
 * summary belongs to the cell, so the cell's pencil stays and Tab reaches it; the board opens no card for it (the
 * summary has its own tooltip). Before this, the focus on the summary belonged to nothing and the pencil left.
 */
interface Node extends ClosestTarget {
  readonly name: string;
}
const tree = (name: string, attributes: readonly string[], parent?: Node): Node => {
  const made: Node = {
    closest: (selector: string): Node | null => {
      const wanted = /^\[([a-z-]+)\]$/.exec(selector)?.[1];
      assert.ok(wanted, `a selector this test knows: ${selector}`);
      return attributes.includes(wanted) ? made : ((parent?.closest(selector) as Node | null | undefined) ?? null);
    },
    name,
  };
  return made;
};
const grid = tree("grid", []);
const nameCellNode = tree("cell", ["data-resource-id"], grid);
const nameText = tree("name", [], nameCellNode);
const summary = tree("summary", ["data-hover-own"], nameCellNode);
const efficiencyBar = tree("bar", [], summary);
const barPart = tree("part", [], efficiencyBar);
const cornerPencil = tree("pencil", [], nameCellNode);
assert.equal(ownTargetCell(efficiencyBar), nameCellNode, "the focus on a row summary's bar: its resource's cell, whose pencil stays");
assert.equal(ownTargetCell(barPart), nameCellNode, "and on anything inside it");
assert.equal(ownTargetCell(summary), nameCellNode, "and on the summary itself");
// Everything else in the cell is the cell's already (subjectOf): not an own target.
assert.equal(ownTargetCell(nameCellNode), undefined, "the name's cell itself is no own target");
assert.equal(ownTargetCell(nameText), undefined);
assert.equal(ownTargetCell(cornerPencil), undefined, "the pencil in the cell's corner is no own target");
// The focus left the cell: nothing keeps the pencil.
assert.equal(ownTargetCell(grid), undefined, "outside every cell: no cell");
assert.equal(ownTargetCell(null), undefined);
assert.equal(ownTargetCell(undefined), undefined);
// An own hover target in no resource's cell (a layer over a row's bars): no cell, so no pencil for it.
const canvas = tree("canvas", [], grid);
const layer = tree("layer", ["data-hover-own"], canvas);
assert.equal(ownTargetCell(tree("car", [], layer)), undefined, "an own hover target outside a resource's cell keeps no pencil");

// ---- a host that passes none of the three: the board as it was, in every layout
for (const view of ["timeline", "roster", "topDown"] as const) {
  const before = board(view, { onOpenRecord: () => undefined, onOpenResource: () => undefined });
  assert.doesNotMatch(before, /chrona-sched__pencil|chrona-sched__shell--pencil|record-pencil|resource-hover-card/, `${view}: no pencil and no resource card for a host that does not ask`);
  assert.equal(board(view, { hoverOnFocus: false, onOpenRecord: () => undefined, onOpenResource: () => undefined }), before, `${view}: hoverOnFocus false is the same as absent`);
  // The pencil shows only on what the pointer is over or the focus is on: a board at rest draws none. The host that
  // asks differs from one that does not in one class on the shell (the side list's items and the cells make room).
  const asking = board(view, { hoverOnFocus: true, onOpenRecord: () => undefined, onOpenResource: () => undefined, recordPencil: pencil, resourceCard: () => ({ entries: [] }) });
  assert.doesNotMatch(asking, /record-pencil|resource-hover-card/, `${view}: at rest the board draws no pencil and no card`);
  assert.equal(asking.replace('class="chrona-sched__shell chrona-sched__shell--pencil"', 'class="chrona-sched__shell"'), before, `${view}: the host that asks gets the same board at rest, but for the shell's class`);
}

// ---- a shift's card with no pencil: as before, and it takes no pointer
const cardProps = { anchor: { height: 20, left: 100, top: 300, width: 80 }, bounds: { height: 600, width: 900 }, event: events[0] as SchedulerUiEvent, resource: resources[0] };
const plain = renderToStaticMarkup(React.createElement(EventHoverCard, cardProps));
assert.doesNotMatch(plain, /chrona-sched__hover-card-pencil|chrona-sched__hover-card--action|chrona-sched__hover-card-body|chrona-sched__hover-card--resource|data-tabster|tabindex/, "a card with no pencil has none, takes no pointer, has no inner wrapper, is no resource's card and says nothing of Tab");
const withPencil = renderToStaticMarkup(React.createElement(EventHoverCard, { ...cardProps, pencil: React.createElement("button", { type: "button" }, "p") }));
assert.match(withPencil, /chrona-sched__hover-card--action/, "a card that holds the pencil takes the pointer");
assert.match(withPencil, /<span class="chrona-sched__hover-card-pencil"><button type="button">p<\/button><\/span><\/div>/, "the pencil ends the heading's line");
assert.equal(withPencil.replace(' chrona-sched__hover-card--action', "").replace('<span class="chrona-sched__hover-card-pencil"><button type="button">p</button></span>', ""), plain, "and nothing else of the card differs");

// ---- a resource's card: the frame, the heading, the mark's note and the rows of a shift's card
const resourceCard = renderToStaticMarkup(
  React.createElement(ResourceHoverCard, {
    anchor: cardProps.anchor,
    bounds: cardProps.bounds,
    card: {
      entries: [{ label: "Group", value: "North" }],
      mark: { details: { closing: "Open the technician to fix it.", lines: ["No start latitude"], title: "Auto Schedule skips this" }, glyph: React.createElement("i"), label: "Auto Schedule skips this: No start latitude", tone: "attention" },
      more: React.createElement("p", { "data-more": "" }, "facts"),
    },
    grows: "after",
    resource: resources[0] as SchedulerResource,
  }),
);
// Its own class gives it one width in every state.
assert.match(resourceCard, /^<div class="chrona-sched__hover-card chrona-sched__hover-card--action chrona-sched__hover-card--resource chrona-sched__hover-card--sections" data-testid="resource-hover-card" style="[^"]*">/);
// For a host whose card follows the focus, the card tells the platform's focus library to leave Tab to the board.
const tabster = ' data-tabster="{&quot;focusable&quot;:{&quot;ignoreKeydown&quot;:{&quot;Tab&quot;:true}}}"';
const ownsTab = renderToStaticMarkup(React.createElement(EventHoverCard, { ...cardProps, ownsTab: true }));
assert.ok(ownsTab.includes(tabster));
assert.equal(ownsTab.replace(tabster, ""), plain, "and nothing else of the card differs");
assert.ok(renderToStaticMarkup(React.createElement(ResourceHoverCard, { anchor: cardProps.anchor, bounds: cardProps.bounds, card: {}, grows: "under", ownsTab: true, resource: resources[1] as SchedulerResource })).includes(tabster));
// No pencil in a resource's card: the resource's name cell always has one, and one resource has one pencil.
assert.doesNotMatch(resourceCard, /chrona-sched__hover-card-pencil|record-pencil/);
assert.ok(!("pencil" in ({} as Parameters<typeof ResourceHoverCard>[0])) && !ResourceHoverCard.toString().includes("pencil"), "a resource's card takes no pencil");
assert.match(resourceCard, /<div class="chrona-sched__hover-card-head"><span aria-hidden="true" class="chrona-sched__hover-card-avatar"><svg[^>]*>.*?<\/svg><\/span><span class="chrona-sched__hover-card-title">Ana<\/span><\/div>/, "the heading is the resource's avatar and name, in the work card's heading");
assert.doesNotMatch(plain, /hover-card-avatar|hover-card-icon|hover-card-ruled|data-icon|hover-card--sections/, "a shift's card has no avatar, no icon and no rule above a row");
// Asked for (EventHoverCardProps.sections), an item's card is in sections: the class, the avatar and its rows' icons.
const sectioned = renderToStaticMarkup(React.createElement(EventHoverCard, { ...cardProps, sections: true }));
assert.match(sectioned, /^<div class="chrona-sched__hover-card[^"]* chrona-sched__hover-card--sections"/);
assert.match(sectioned, /<div class="chrona-sched__hover-card-head"><span aria-hidden="true" class="chrona-sched__hover-card-avatar">/);
assert.match(sectioned, /data-icon="calendar"/);
assert.match(sectioned, /data-icon="person"/);
assert.match(resourceCard, /chrona-sched__hover-card--resource chrona-sched__hover-card--sections"/, "a resource's card is always in sections");
assert.match(
  renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [{ icon: "skills", label: "Skills", value: "B", wide: true }, { icon: "place", label: "Works in", rule: true, value: "North" }], testId: "rows" })),
  /^<dl class="chrona-sched__hover-card-grid" data-testid="rows"><div class="chrona-sched__hover-card-wide" data-icon="skills"><dt><span class="chrona-sched__hover-card-icon"><svg[^>]*>.*?<\/svg><\/span>Skills<\/dt><dd>B<\/dd><\/div><div class="chrona-sched__hover-card-ruled" data-icon="place"><dt><span class="chrona-sched__hover-card-icon"><svg[^>]*>.*?<\/svg><\/span>Works in<\/dt><dd>North<\/dd><\/div><\/dl>$/,
  "a row's icon and its rule",
);
// The mark's note is the work card's own: the same element, classes and order (title, lines, closing).
const note = /<div class="chrona-sched__shift-mark-details chrona-sched__hover-card-mark" data-testid="shift-mark-details">.*?<\/div>/;
const eventWithMark = renderToStaticMarkup(
  React.createElement(SchedulerSurfaceMark, {
    card: React.createElement(EventHoverCard, cardProps),
    mark: { details: { closing: "Open the technician to fix it.", lines: ["No start latitude"], title: "Auto Schedule skips this" }, glyph: React.createElement("i"), label: "Auto Schedule skips this: No start latitude", tone: "attention" },
  }),
);
assert.equal(resourceCard.match(note)?.[0], eventWithMark.match(note)?.[0], "the mark's heading, reasons and closing line are drawn as in the work card");
assert.ok(resourceCard.match(note)?.[0]?.includes("chrona-sched__shift-mark-closing"));
assert.match(resourceCard, /<dl class="chrona-sched__hover-card-grid" data-testid="hover-card-details"><div><dt>Group<\/dt><dd>North<\/dd><\/div><\/dl><p data-more="">facts<\/p>/, "the rows are the work card's rows, then what the host adds");
assert.doesNotMatch(renderToStaticMarkup(React.createElement(ResourceHoverCard, { anchor: cardProps.anchor, bounds: cardProps.bounds, card: {}, grows: "under", resource: resources[1] as SchedulerResource })), /shift-mark|hover-card-grid|hover-card-pencil/, "a card with no mark, no rows and no pencil has none");

// ---- the keyboard's way into a card that holds a button: the card comes straight after its item in the Tab order
const tab = { key: "Tab", shiftKey: false };
const back = { key: "Tab", shiftKey: true };
assert.equal(hoverCardKey(tab, { buttons: 1, on: "item" }), "intoCard", "Tab on the item goes to the card's first button");
assert.equal(hoverCardKey(tab, { buttons: 0, on: "item" }), undefined, "a card with no button leaves Tab alone");
assert.equal(hoverCardKey(back, { buttons: 1, on: "item" }), undefined, "Shift+Tab on the item goes where it always went");
assert.equal(hoverCardKey(back, { buttons: 2, first: true, last: false, on: "card" }), "backToItem", "Shift+Tab on the card's first button goes back to the item");
assert.equal(hoverCardKey(back, { buttons: 2, first: false, last: true, on: "card" }), undefined, "between the card's buttons the browser's own order holds");
assert.equal(hoverCardKey(tab, { buttons: 2, first: true, last: false, on: "card" }), undefined);
assert.equal(hoverCardKey(tab, { buttons: 2, first: false, last: true, on: "card" }), "pastCard", "Tab on the card's last button goes on from the item");
assert.equal(hoverCardKey(tab, { buttons: 1, first: true, last: true, on: "card" }), "pastCard");
assert.equal(hoverCardKey({ key: "Escape", shiftKey: false }, { buttons: 1, first: true, last: true, on: "card" }), "close", "Esc closes the card from inside it");
assert.equal(hoverCardKey({ key: "Escape", shiftKey: false }, { buttons: 0, on: "item" }), "close", "and from its item");
assert.equal(hoverCardKey({ key: "Enter", shiftKey: false }, { buttons: 1, on: "item" }), undefined, "every other key is left alone");

// ---- a card shown whole (an item's card in sections): beside its item where it fits neither above nor below it
{
  const room = { height: 600, width: 900 };
  const item = { height: 20, left: 400, top: 300, width: 80 };
  const tallCard = { height: 420, width: 280 };
  // Not asked for: above or below its item whatever its height, as before, also where that cuts the card off.
  assert.deepEqual(placeHoverCard(item, room, tallCard), { beakLeft: 132, below: true, left: 300, top: 328 });
  // Asked for: beside the item, moved up as far as it must to show whole, with no beak; taller than the board, it starts at the top and scrolls.
  assert.deepEqual(placeHoverCard(item, room, tallCard, undefined, true), { beakLeft: 132, below: false, beside: true, left: 488, maxHeight: 584, top: 172 });
  assert.equal(placeHoverCard(item, room, { height: 900, width: 280 }, undefined, true).top, 8);
  // Near the board's right edge it stands before the item.
  assert.equal(placeHoverCard({ ...item, left: 800 }, room, tallCard, undefined, true).left, 800 - 280 - 8);
  // A card that fits above or below its item is placed as before, asked for or not.
  const fitting = { height: 180, width: 280 };
  assert.deepEqual(placeHoverCard(item, room, fitting, undefined, true), placeHoverCard(item, room, fitting));
  assert.deepEqual(placeHoverCard({ ...item, top: 100 }, room, fitting, undefined, true), placeHoverCard({ ...item, top: 100 }, room, fitting));
  // A resource's card is placed by `grows` alone.
  assert.deepEqual(placeHoverCard(item, room, tallCard, "under", true), placeHoverCard(item, room, tallCard, "under"));
}

// ---- a card on a board taller than the window (it grows with its rows, the page scrolls it): placed where it shows
{
  const board = { height: 3000, width: 900 };
  const card = { height: 180, width: 280 };
  // The board's top is 1200 px above the window's, which is 900 px tall: the window shows 1200 to 2100 of it.
  const range = visibleRange(-1200, board.height, bandIn(900));
  assert.deepEqual(range, { bottom: 2100, top: 1200 });
  // A chip 10 px below the window's top: the card goes under it, not above the window, where the board has room.
  const nearTop = { height: 40, left: 400, top: 1210, width: 80 };
  assert.equal(placeHoverCard(nearTop, board, card).below, false, "against the board alone it would go above the window");
  const shown = placeInView(nearTop, board, card, range);
  assert.equal(shown.below, true);
  assert.equal(shown.top, 1210 + 40 + 8);
  // A chip at the window's foot: the card goes above it.
  const atFoot = { height: 40, left: 400, top: 2050, width: 80 };
  assert.equal(placeInView(atFoot, board, card, range).below, false);
  assert.equal(placeInView(atFoot, board, card, range).top, 2050 - 180 - 8);
  // A board inside the window (the free board, which scrolls inside itself) shows whole: placed as before.
  const room = { height: 600, width: 900 };
  const whole = visibleRange(120, room.height, bandIn(900));
  assert.deepEqual(whole, { bottom: 600, top: 0 });
  for (const anchor of [{ height: 20, left: 400, top: 10, width: 80 }, { height: 20, left: 400, top: 300, width: 80 }, { height: 20, left: 400, top: 570, width: 80 }]) {
    assert.deepEqual(placeInView(anchor, room, card, whole), placeHoverCard(anchor, room, card));
    assert.deepEqual(placeInView(anchor, room, card, whole, "after"), placeHoverCard(anchor, room, card, "after"));
  }
  // On a form: its scrolling area starts under the form's header (window 0 to 140) and ends 40 px above the window's foot.
  const formArea = bandIn(900, { bottom: 860, top: 140 });
  assert.deepEqual(formArea, { bottom: 860, top: 140 });
  assert.deepEqual(bandIn(900, { bottom: 1400, top: -300 }), { bottom: 900, top: 0 }, "an area larger than the window: the window");
  // The board's top is 1000 px up the window: the area shows 1140 to 1860 of it.
  const underHeader = visibleRange(-1000, board.height, formArea);
  assert.deepEqual(underHeader, { bottom: 1860, top: 1140 });
  // A chip 10 px under the form's header: the card goes under it, not behind the header.
  const underHead = placeInView({ height: 40, left: 400, top: 1150, width: 80 }, board, card, underHeader);
  assert.equal(underHead.below, true);
  assert.ok(underHead.top >= underHeader.top);
  // A chip at the area's foot, still inside the window: the card goes above it.
  const atAreaFoot = placeInView({ height: 40, left: 400, top: 1810, width: 80 }, board, card, underHeader);
  assert.equal(atAreaFoot.below, false);
  assert.equal(atAreaFoot.top, 1810 - 180 - 8);
}

// ---- a row that is a link (HoverCardEntry.link): absent, a row and its card are as before
const linkRow = { icon: "pin" as const, label: "Location", link: { label: "Open in Google Maps", onOpen: () => undefined }, value: "Open in Google Maps", wide: true };
const linked = renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [linkRow], testId: "rows" }));
assert.match(
  linked,
  /^<dl class="chrona-sched__hover-card-grid" data-testid="rows"><div class="chrona-sched__hover-card-wide" data-icon="pin"><dt><span class="chrona-sched__hover-card-icon"><svg[^>]*>.*?<\/svg><\/span>Location<\/dt><dd class="chrona-sched__hover-card-link"><button type="button" data-testid="hover-card-link" class="fui-Link [^"]*">Open in Google Maps<\/button><\/dd><\/div><\/dl>$/,
  "the link is Fluent's Link, a button Tab reaches as it reaches the card's other buttons, in place of the value",
);
assert.doesNotMatch(linked, /href=|google\.com/, "the card holds no address: the host opens the target on the click");
// The same row with no link is the row as it always was: its value.
const { link: _link, ...valueRow } = linkRow;
assert.match(renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [valueRow], testId: "rows" })), /<\/dt><dd>Open in Google Maps<\/dd><\/div><\/dl>$/);
assert.doesNotMatch(renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [valueRow], testId: "rows" })), /hover-card-link|fui-Link|<button/);
// A link that names itself and leaves the app (HoverCardLink.name, external): its accessible name starts with its
// section's heading and holds its words, and Fluent's Open icon stands after the words, hidden from a screen reader.
// Without either, the link is the one above, mark for mark.
const namedRow = { ...linkRow, link: { ...linkRow.link, external: true, name: "Location: Open in Google Maps, opens in a new tab" } };
const named = renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [namedRow], testId: "rows" }));
assert.match(
  named,
  /<dd class="chrona-sched__hover-card-link"><button type="button" data-testid="hover-card-link" aria-label="Location: Open in Google Maps, opens in a new tab" class="fui-Link [^"]*">Open in Google Maps<span aria-hidden="true" class="chrona-sched__hover-card-link-open"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg><\/span><\/button><\/dd>/,
);
assert.equal(
  named.replace(' aria-label="Location: Open in Google Maps, opens in a new tab"', "").replace(/<span aria-hidden="true" class="chrona-sched__hover-card-link-open">.*?<\/span>/, ""),
  linked,
  "a link with no name and no Open icon is the link as it was",
);
assert.doesNotMatch(linked, /aria-label|hover-card-link-open/);
// A territory's icon is the map, a location's the pin: two ideas, two icons; a host's "place" is drawn as before.
const iconOf = (icon: "pin" | "place" | "territory"): string => renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [{ icon, label: "x", value: "y" }], testId: "rows" })).replace(`data-icon="${icon}"`, "");
assert.notEqual(iconOf("territory"), iconOf("pin"));
assert.notEqual(iconOf("territory"), iconOf("place"));
assert.equal(hoverEntriesLink(undefined), false);
assert.equal(hoverEntriesLink([valueRow]), false);
assert.equal(hoverEntriesLink([valueRow, linkRow]), true);
// An item's card whose extension rows hold no link takes no pointer, as before; with a link it does, and nothing else of the card differs.
const cardWith = (entries: readonly HoverCardEntry[]): string =>
  renderToStaticMarkup(React.createElement(BoardExtensionProvider, { extension: { hoverEntries: () => entries } }, React.createElement(EventHoverCard, cardProps)));
const unlinkedCard = cardWith([valueRow]);
assert.doesNotMatch(unlinkedCard, /chrona-sched__hover-card--action|hover-card-link|fui-Link/, "a card whose rows hold no link takes no pointer and draws none");
const linkedCard = cardWith([linkRow]);
assert.match(linkedCard, /^<div class="chrona-sched__hover-card chrona-sched__hover-card--action"/, "a card that holds a link takes the pointer, and stays while the pointer is on it");
assert.equal(
  linkedCard.replace(" chrona-sched__hover-card--action", "").replace(/<dd class="chrona-sched__hover-card-link"><button[^>]*>Open in Google Maps<\/button><\/dd>/, "<dd>Open in Google Maps</dd>"),
  unlinkedCard,
  "and nothing else of the card differs",
);

// ---- a row of lines; a row with none is written as before
assert.equal(
  renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [{ label: "Times", value: "Mon", wide: true }, { label: "Skills", tags: [{ label: "B" }], value: "B" }], testId: "rows" })),
  '<dl class="chrona-sched__hover-card-grid" data-testid="rows"><div class="chrona-sched__hover-card-wide"><dt>Times</dt><dd>Mon</dd></div><div><dt>Skills</dt><dd aria-label="B" class="chrona-sched__hover-card-tags"><span class="chrona-sched__tag" data-look="outline" title="B">B</span></dd></div></dl>',
);
assert.match(
  renderToStaticMarkup(React.createElement(HoverCardRows, { entries: [{ label: "Working hours", pairs: [{ label: "Mon", value: "08:00-17:00" }, { label: "Tue", note: "Leave", tone: "muted", value: "No working hours" }], value: "x" }], testId: "rows" })),
  /<dd class="chrona-sched__hover-card-pairs"><span class="chrona-sched__hover-card-pair-label">Mon<\/span><span class="chrona-sched__hover-card-pair-value"><span class="chrona-sched__hover-card-pair-text">08:00-17:00<\/span><\/span><span class="chrona-sched__hover-card-pair-label">Tue<\/span><span class="chrona-sched__hover-card-pair-value" data-tone="muted"><span class="chrona-sched__hover-card-pair-text">No working hours<\/span><span class="chrona-sched__hover-card-pair-note">Leave<\/span><\/span><\/dd>/,
);

// ---- where a card goes
const bounds = { height: 600, width: 900 };
const size = { height: 200, width: 280 };
// A shift's card: above its item when there is room, below otherwise, centred and kept inside the sides (as before).
assert.deepEqual(placeHoverCard({ height: 20, left: 400, top: 300, width: 80 }, bounds, size), { beakLeft: 132, below: false, left: 300, top: 92 });
assert.deepEqual(placeHoverCard({ height: 20, left: 400, top: 100, width: 80 }, bounds, size), { beakLeft: 132, below: true, left: 300, top: 128 });
assert.equal(placeHoverCard({ height: 20, left: 0, top: 300, width: 80 }, bounds, size).left, 8);
assert.equal(placeHoverCard({ height: 20, left: 860, top: 300, width: 80 }, bounds, size).left, 900 - 280 - 8);
// A resource's card after a row's name cell: beside it, level with it; as it grows it moves up only as far as it must
// to show whole, so the pointer that was on it is still on it.
const nameCell = { height: 56, left: 0, top: 300, width: 168 };
const short = placeHoverCard(nameCell, bounds, { height: 80, width: 300 }, "after");
assert.deepEqual({ beside: short.beside, left: short.left, top: short.top }, { beside: true, left: 176, top: 300 });
const tall = placeHoverCard(nameCell, bounds, { height: 500, width: 300 }, "after");
assert.equal(tall.top, 600 - 500 - 8);
assert.ok(tall.top <= short.top && tall.top + 500 >= short.top + 80, "the grown card covers where the short one was");
assert.equal(tall.maxHeight, 600 - 16, "and is never taller than the board");
assert.equal(placeHoverCard(nameCell, bounds, { height: 900, width: 300 }, "after").top, 8);
// Under a column's head: its top stays put as it grows, and it is at most as tall as the room below.
const head = { height: 32, left: 300, top: 40, width: 160 };
assert.deepEqual(placeHoverCard(head, bounds, { height: 80, width: 300 }, "under"), { beakLeft: 142, below: true, left: 230, maxHeight: 600 - 80 - 8, top: 80 });
assert.equal(placeHoverCard(head, bounds, { height: 700, width: 300 }, "under").top, 80);

/** A shift's card under a board extension that marks the shift: what the work card draws for a mark with details. */
function SchedulerSurfaceMark(props: { readonly card: React.ReactElement; readonly mark: NonNullable<Parameters<typeof ResourceHoverCard>[0]["card"]["mark"]> }): JSX.Element {
  return React.createElement(BoardExtensionProvider, { extension: { shiftMark: () => props.mark } }, props.card);
}

console.log("record pencil tests passed");
