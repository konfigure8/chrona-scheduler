/**
 * The board's height on a form (SchedulerBoard/boardSize.ts). Its fitted height reaches from its top to the bottom
 * edge of the form's scrolling section, less what the section holds under the board, measured. The spike of
 * 2026-11-17 found 34 px there (a section 820 px tall in a box of 786): the fake section below holds the same. The
 * board's room is taller than its box by the rows not shown at once, and by what the map panel's slide needs: neither
 * is ever taken for what the section holds under the board, so no fit makes the board shorter than the section has
 * room for (Matt 2026-12-06: "we can't have the board so vertically truncated").
 *
 * Rows that run past the view at the fitted height: the box's layout runs to the section's bottom edge and the legend
 * comes after the last row (Matt 2026-12-11: "Legend after the last row (Recommended)"). How is agent design, not
 * ruled: the grown height, the end of the scroll that makes the box shorter again, the room that keeps its height and
 * the rows' offset are checked here as numbers; the bench (boardRows.spec.ts) checks them on the form.
 *
 * The map beside the view never makes the box taller (Matt 2026-12-11: "Toolbar, day header and map still stay in
 * sight while you scroll"). How is agent design, not ruled: a panel taller than its column slides up in it over the
 * last of the section's scroll (panelSlide), the room holds what that needs (slideRoom), and a control of the panel
 * the column's edge hides is brought into sight by the section's scroll (scrollForSlide).
 */
import assert from "node:assert/strict";

import { MIN_BOARD_HEIGHT, type MeasureHost, type Measured, type Rest, boxOffset, endShrink, fitHeight, fitToSection, grownHeight, measureSection, moreRowsHeight, panelSlide, restOf, rowsOffsetAt, scrollForRows, scrollForSlide, slideRoom, scrollerOf, staysAtEnd, stickTop } from "../SchedulerBoard/boardSize";

// From its top to the section's bottom edge, less what is under it; whole pixels; never under the minimum.
assert.equal(fitHeight({ top: 45, under: 0, viewport: 786 }), 741);
assert.equal(fitHeight({ top: 45, under: 34, viewport: 786 }), 707);
assert.equal(fitHeight({ top: 45, under: -12, viewport: 786 }), 741, "room to spare is not under the board");
assert.equal(fitHeight({ top: 45.6, under: 0, viewport: 786 }), 740);
assert.equal(fitHeight({ top: 600, under: 0, viewport: 786 }), MIN_BOARD_HEIGHT);

// The box stays where it sits at the form's top: it does not move while the section scrolls its rows.
assert.equal(stickTop({ top: 45, under: 34, viewport: 786 }), 45);
// A box taller than the section has room for (its least height, or grown for a square map) keeps its top there too, so
// its toolbar, the view's header and the map stay while the rows move (Matt 2026-12-07: "only change is floating"):
// whatever the section's height, and whole pixels. Its foot comes with the last of the form's scroll, where the box
// meets the foot of its room.
assert.equal(stickTop({ top: 45, under: 34, viewport: 400 }), 45);
assert.equal(stickTop({ top: 600, under: 0, viewport: 786 }), 600);
assert.equal(stickTop({ top: 45.6, under: 34, viewport: 786 }), 45);

interface Fake extends Measured {
  overflowY: string;
}

/** An element whose box is read as the measure reads it. */
function box(over: Partial<Fake> & { top: number; height?: () => number }, parent: Fake | null = null): Fake {
  return {
    clientHeight: 0,
    clientTop: 0,
    getBoundingClientRect: () => ({ bottom: over.top + (over.height?.() ?? 0), top: over.top }),
    overflowY: "visible",
    parentElement: parent,
    scrollHeight: 0,
    scrollTop: 0,
    ...over,
  };
}

interface Form {
  /** The board's own box: the fit writes its height. */
  readonly board: { style: { height: string }; least: number };
  readonly host: MeasureHost;
  /** The board's room: its own box and the rows not shown at once. */
  readonly room: Fake;
  readonly section: Fake;
}

/**
 * A form: a page that does not scroll, a section that does (786 px tall, its top 245 px down the window, scrolled by
 * `scrollTop`), a cell inside it, and the board's room 45 px down the section's content with `under` px beneath it.
 * The room holds the board's own box (never under `least`, what a square map makes it) and `moreRows` px of rows.
 */
function form(under: number, options: { scrollTop?: number; moreRows?: number; least?: number; height?: string } = {}): Form {
  const scrollTop = options.scrollTop ?? 0;
  const page = box({ clientHeight: 1031, top: 0 });
  const board = { least: options.least ?? 0, style: { height: options.height ?? "" } };
  const roomHeight = (): number => Math.max(board.least, parseFloat(board.style.height || "0")) + (options.moreRows ?? 0);
  const section: Fake = {
    ...box({ clientHeight: 786, overflowY: "auto", scrollTop, top: 245 }, page),
    // The section's content: what is above the board, the board's room, and what is under it.
    get scrollHeight(): number {
      return Math.max(786, 45 + roomHeight() + under);
    },
  };
  const cell = box({ top: 245 + 45 - scrollTop }, section);
  const room = box({ height: roomHeight, top: 245 + 45 - scrollTop }, cell);
  return { board, host: { overflowOf: (element) => (element as Fake).overflowY, page, pageHeight: 1031 }, room, section };
}

// The nearest ancestor that scrolls is the section, not the cell and not the page.
{
  const { host, room, section } = form(34);
  assert.equal(scrollerOf(room, host), section);
}
// The spike's form: 34 px under the board. The board ends where the section's content fits its box exactly.
{
  const { board, host, room, section } = form(34);
  const fit = fitToSection(room, board, host);
  assert.equal(fit.height, 786 - 45 - 34);
  assert.equal(board.style.height, "707px");
  assert.deepEqual({ edge: fit.edge, top: fit.top, under: fit.under, viewport: fit.viewport }, { edge: 245, top: 45, under: 34, viewport: 786 });
  assert.equal(section.scrollHeight, section.clientHeight, "with no more rows than it shows, the section has nothing to scroll");
}
// Nothing under the board: it reaches the section's bottom edge.
{
  const { board, host, room } = form(0);
  assert.equal(fitToSection(room, board, host).height, 741);
}
// Measured again at another padding, the answer follows it: nothing is assumed.
{
  const { board, host, room, section } = form(12);
  assert.equal(fitToSection(room, board, host).height, 729);
  assert.equal(section.scrollHeight, section.clientHeight);
  // The same measure again gives the same height: it does not creep.
  assert.equal(fitToSection(room, board, host).height, 729);
}
// A section that is scrolled: the board's top is taken inside the section's content, not on the window.
{
  const { board, host, room } = form(34, { height: "707px", moreRows: 900, scrollTop: 20 });
  const fit = fitToSection(room, board, host);
  assert.equal(fit.height, 707);
  assert.equal(fit.top, 45);
}
// So much under the board that it would vanish: it keeps its minimum, and the section scrolls.
{
  const { board, host, room, section } = form(600);
  assert.equal(fitToSection(room, board, host).height, MIN_BOARD_HEIGHT);
  assert.ok(section.scrollHeight > section.clientHeight);
}

// More rows than the board shows at once: the room is taller, the section scrolls it, and the board's box is as tall as before.
{
  const { board, host, room, section } = form(34, { moreRows: 1_540 });
  assert.equal(fitToSection(room, board, host).height, 707);
  assert.equal(section.scrollHeight - section.clientHeight, 1_540, "the section scrolls by the rows not shown at once, and by nothing else");
  assert.equal(fitToSection(room, board, host).height, 707, "the rows never count as what the section holds under the board");
}
/*
 * The defect of 2026-12-06: with the map open the board grew for a square map, the section overflowed by 213 px, the
 * fit took the 213 px off the board (398 px in a section with room for 611) and the board stayed that short after the
 * map closed. What the board grew by is inside its room: the fit is the same with the map open, and after it closes.
 */
{
  const open = form(34, { height: "707px", least: 920 });
  assert.equal(open.section.scrollHeight - open.section.clientHeight, 213);
  assert.equal(fitToSection(open.room, open.board, open.host).height, 707, "the map's 213 px are not taken off the board");
  open.board.least = 0;
  assert.equal(fitToSection(open.room, open.board, open.host).height, 707, "and the board is as tall after the map closes");
  // A box left short by an earlier fit grows back at the next one.
  const short = form(34, { height: "398px" });
  assert.equal(fitToSection(short.room, short.board, short.host).height, 707);
}
// A taller window: the section has more room, and the board takes it at the next fit.
{
  const { board, host, room, section } = form(34, { height: "707px", moreRows: 300 });
  (section as { clientHeight: number }).clientHeight = 1_100;
  assert.equal(fitToSection(room, board, host).height, 1_100 - 45 - 34);
}

// No ancestor scrolls (a page that scrolls itself): the section is the page, its height the window's.
{
  const style = { height: "" };
  const scrolled = 100;
  const page: Fake = {
    ...box({ clientHeight: 900, top: -scrolled }),
    get scrollHeight(): number {
      return Math.max(900, 180 + parseFloat(style.height || "0") + 32);
    },
  };
  const wrapper = box({ top: 180 - scrolled }, page);
  const room = box({ height: () => parseFloat(style.height || "0"), top: 180 - scrolled }, wrapper);
  const host: MeasureHost = { overflowOf: () => "visible", page, pageHeight: 900 };
  assert.equal(scrollerOf(room, host), page);
  const fit = fitToSection(room, { style }, host);
  assert.equal(fit.height, 900 - 180 - 32);
  assert.equal(fit.edge, 0, "the window's own top edge");
  assert.equal(page.scrollHeight, 900);
  assert.equal(measureSection(room, host).under, 32);
}

// ---------------------------------------------------------------- the legend after the last row (Matt 2026-12-11)
const FIT = { top: 45, under: 34, viewport: 786 };
/** The legend's row under the layout, as the box holds it: measured on the form, a number here. */
const FOOT = 40;

// Rows run past the view: the box is taller by its foot and by what the section holds under it, so its layout ends at the section's bottom edge.
assert.equal(fitHeight(FIT), 707);
assert.equal(grownHeight(FIT, FOOT), 707 + FOOT + 34);
assert.equal(FIT.top + grownHeight(FIT, FOOT) - FOOT, FIT.viewport, "the layout's foot is the section's bottom edge");
// Whole pixels, and the layout never past the edge: a scaled display gives fractions of a pixel.
assert.equal(grownHeight({ top: 45.7, under: 34.6, viewport: 786 }, 40.4), 780);
assert.ok(45.7 + 780 - 40.4 <= 786 && 45.7 + 780 - 40.4 > 785);
// A box that holds nothing under its layout still runs to the edge; a foot measured under zero counts as none.
assert.equal(grownHeight(FIT, 0), 741);
assert.equal(grownHeight(FIT, -3), 741);
// A short window: the least height already takes the layout past the section's edge, and the box grows by nothing.
assert.equal(grownHeight({ top: 45, under: 34, viewport: 300 }, FOOT), MIN_BOARD_HEIGHT);
// A window where the least height ends just above the edge: the box grows to the edge and no further.
assert.equal(grownHeight({ top: 45, under: 34, viewport: 380 }, FOOT), 375);

// The decision, from what is measured at the fitted height. Every row shows: the box keeps its fitted height.
assert.deepEqual(restOf(FIT, { extra: 0, foot: FOOT }), { base: 0, height: 707, most: 0 });
// Rows run 500 px past: the box grows by 74, and at that height 426 px of rows are still not shown.
assert.deepEqual(restOf(FIT, { extra: 500, foot: FOOT }), { base: 426, height: 781, most: 74 });
// Rows run 30 px past, less than the box grows by: at rest they all show, with 44 px to spare under the last row.
assert.deepEqual(restOf(FIT, { extra: 30, foot: FOOT }), { base: -44, height: 781, most: 74 });

/**
 * A view in the box: `chrome` px of the box are not the view's (the toolbar, the view's header, the foot), and its
 * rows are `rows` px tall. How far they run past the view in a box `height` px tall.
 */
const runPast = (rows: number, chrome: number, height: number): number => Math.max(0, rows - (height - chrome));

/**
 * No flip between two heights: the answer is the same whatever height the box had when the fit began, for rows that
 * all show, rows that run just past the fitted height (and all show in the grown box), rows at the very edge and rows
 * far past. A fit measures at the fitted height; the box then takes the height at rest; the next fit starts from there.
 */
for (const rows of [200, 547, 548, 549, 577, 621, 622, 623, 5_000]) {
  const answers = new Set<string>();
  for (const start of ["", "320px", "707px", "781px", "1200px"]) {
    const options = { height: start, moreRows: 0 };
    const { board, host, room } = form(34, options);
    let rest: Rest = { base: 0, height: 0, most: 0 };
    for (let turn = 0; turn < 4; turn += 1) {
      const fit = fitToSection(room, board, host);
      assert.equal(fit.height, 707, `rows ${rows}, from "${start}", turn ${turn}: the fitted height does not depend on the box's height or its rows`);
      // Measured with the box at its fitted height, as the fit leaves it.
      rest = restOf(fit, { extra: runPast(rows, 160, parseFloat(board.style.height)), foot: FOOT });
      board.style.height = `${rest.height}px`;
      options.moreRows = moreRowsHeight(rest, 0, 0);
      answers.add(JSON.stringify(rest));
    }
    // The rows in the box at rest are the rows the decision counted.
    assert.equal(Math.max(0, rest.base), runPast(rows, 160, rest.height), `rows ${rows}: what runs past the box at rest`);
  }
  assert.equal(answers.size, 1, `rows ${rows}: one answer at every fit (${[...answers].join(" / ")})`);
  // 547 px of rows are what the view shows at the fitted height (707 - 160): one more pixel and the box grows.
  assert.equal(JSON.parse([...answers][0] as string).height, rows <= 547 ? 707 : 781);
}

/**
 * The whole scroll, at every half pixel a scaled display gives: the room keeps its height, the box is never taller
 * than its room leaves it (so its top does not move), the rows never pass their end in the box as tall as it is, they
 * only move on, and at the end the box is at its fitted height with the rows at their end.
 */
for (const rows of [577, 621, 622, 900, 5_000]) {
  const rest = restOf(FIT, { extra: runPast(rows, 160, 707), foot: FOOT });
  const room = rest.height + Math.max(0, rest.base);
  const range = room - 707;
  let before = 0;
  for (let by = 0; by <= range; by += 0.5) {
    const scrolled = { atEnd: range - by <= 1, by };
    const shrink = endShrink(rest, scrolled);
    const offset = rowsOffsetAt(rest, shrink, scrolled);
    assert.equal(shrink, Math.round(shrink), "whole pixels");
    assert.equal(rest.height - shrink + moreRowsHeight(rest, shrink, 0), room, `rows ${rows} at ${by}: the room keeps its height`);
    assert.ok(by + rest.height - shrink <= room + 1e-9 || scrolled.atEnd, `rows ${rows} at ${by}: the box's foot is not under its room's`);
    assert.ok(offset <= runPast(rows, 160, rest.height - shrink), `rows ${rows} at ${by}: the rows are not past their end (${offset})`);
    assert.ok(offset >= before, `rows ${rows} at ${by}: the rows only move on`);
    assert.equal(boxOffset(rest, shrink, scrolled, 0), Math.min(Math.round(by), room - (rest.height - shrink)), "the box stays until it meets its room's foot");
    before = offset;
  }
  const end = { atEnd: true, by: range };
  assert.equal(rest.height - endShrink(rest, end), 707, `rows ${rows}: at the section's end the box is at its fitted height, its legend in sight`);
  assert.equal(rowsOffsetAt(rest, endShrink(rest, end), end), runPast(rows, 160, 707), `rows ${rows}: and the last row is whole above it`);
}

// The end of the scroll in numbers: 426 px of rows not shown at rest, 74 px the box gives back.
{
  const rest = restOf(FIT, { extra: 500, foot: FOOT });
  // While the section scrolls the rows that run past the box at rest, the box keeps its height.
  assert.equal(endShrink(rest, { atEnd: false, by: 0 }), 0);
  assert.equal(endShrink(rest, { atEnd: false, by: 426 }), 0);
  assert.equal(rowsOffsetAt(rest, 0, { atEnd: false, by: 300 }), 300);
  // Then it gets shorter by what the section scrolls on, rounded up, and the rows keep following the scroll.
  assert.equal(endShrink(rest, { atEnd: false, by: 426.5 }), 1);
  assert.equal(endShrink(rest, { atEnd: false, by: 460 }), 34);
  assert.equal(rowsOffsetAt(rest, 34, { atEnd: false, by: 460 }), 460);
  assert.equal(moreRowsHeight(rest, 34, 0), 460);
  // Never by more than it grew.
  assert.equal(endShrink(rest, { atEnd: false, by: 9_000 }), 74);
  assert.equal(rowsOffsetAt(rest, 74, { atEnd: false, by: 9_000 }), 500);
  /*
   * The defect of 2026-12-11 on a display scaled to 110%: the section at its end (374.5 of 375) left the rows short of
   * theirs, and the last row's bottom edge cut. Sizes with fractions of a pixel put the section's end up to a few
   * pixels before the place the sums give: at the section's end the box is at its shortest and the rows at their end.
   */
  assert.equal(endShrink(rest, { atEnd: true, by: 498.3 }), 74);
  assert.equal(rowsOffsetAt(rest, 74, { atEnd: true, by: 498.3 }), 500);
  assert.equal(rowsOffsetAt(rest, 74, { atEnd: false, by: 498.3 }), 498, "short of the section's end the rows are where the section is");
  // A section that does not scroll is at its end: nothing moves where every row shows.
  const all = restOf(FIT, { extra: 0, foot: FOOT });
  assert.equal(endShrink(all, { atEnd: true, by: 0 }), 0);
  assert.equal(rowsOffsetAt(all, 0, { atEnd: true, by: 0 }), 0);
  assert.equal(moreRowsHeight(all, 0, 0), 0);
}
// Rows with room to spare in the grown box (30 px past the fitted height, 44 px to spare at rest): the box gives the
// room back first, and the rows move with the last 30 px of the scroll.
{
  const rest = restOf(FIT, { extra: 30, foot: FOOT });
  assert.equal(moreRowsHeight(rest, 0, 0), 0, "nothing of the rows is under the box at rest");
  assert.equal(endShrink(rest, { atEnd: false, by: 20 }), 20);
  assert.equal(rowsOffsetAt(rest, 20, { atEnd: false, by: 20 }), 0);
  assert.equal(rowsOffsetAt(rest, 50, { atEnd: false, by: 50 }), 6);
  assert.equal(rowsOffsetAt(rest, 74, { atEnd: true, by: 74 }), 30);
  // A reveal that put the rows at 6 px asks the section to where that is: 50 px.
  assert.equal(scrollForRows(rest, 6, { atEnd: false, by: 20 }), 30);
}
// A reveal: the section moves to the offset the view put its rows at; rows asked to their start move it only back to
// where the box begins to stay; an offset past the rows' end is asked as it is, and the section goes as far as it can.
{
  const rest = restOf(FIT, { extra: 500, foot: FOOT });
  assert.equal(scrollForRows(rest, 300, { atEnd: false, by: 120 }), 180);
  assert.equal(scrollForRows(rest, 100, { atEnd: false, by: 120.4 }), -20);
  assert.equal(scrollForRows(rest, 0, { atEnd: false, by: 120 }), -120);
  assert.equal(scrollForRows(rest, 0, { atEnd: false, by: -30 }), 0, "what is above the board keeps its place");
  assert.equal(scrollForRows(rest, 426 + 60, { atEnd: false, by: 426 }), 60);
}

// ---------------------------------------------------------------- the map panel taller than its column (Matt 2026-12-11)
// Many rows (426 px not shown at rest, 74 px the box gives back: the section scrolls 500 px for them) and a panel
// 222 px over: the room holds nothing more, the panel's top stays for the first 278 px and the panel slides over the
// last 222, so at the section's end its foot is at its column's foot. The box's own sums are as without the map.
{
  const rest = restOf(FIT, { extra: 500, foot: FOOT });
  assert.equal(slideRoom(rest, 222), 0);
  assert.equal(moreRowsHeight(rest, 0, 222), 426);
  assert.equal(moreRowsHeight(rest, 74, 222), 500);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 0 }), 0);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 278 }), 0);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 300.4 }), 22);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 499 }), 221);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 9_000 }), 222, "never by more than it is over");
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: -40 }), 0);
  // A scaled display leaves the section's end short of the sums: at its end the panel's foot shows all the same.
  assert.equal(panelSlide(rest, 222, { atEnd: true, by: 498.3 }), 222);
  assert.equal(boxOffset(rest, 74, { atEnd: true, by: 500 }, 222), 500, "the box does not leave its place for the map");
  // The whole scroll: the room keeps its height, and the slide only moves on, a pixel a pixel.
  let before = 0;
  for (let by = 0; by <= 500; by += 0.5) {
    const scrolled = { atEnd: 500 - by <= 1, by };
    const shrink = endShrink(rest, scrolled);
    const slide = panelSlide(rest, 222, scrolled);
    assert.equal(rest.height - shrink + moreRowsHeight(rest, shrink, 222), 781 + 426, `at ${by}: the room keeps its height`);
    assert.ok(slide >= before && slide - before <= 2, `at ${by}: the slide follows the scroll (${before} to ${slide})`);
    before = slide;
  }
  assert.equal(before, 222);
  // A control in the panel's header, 60 px above its column's top edge at the section's end: the section goes back 60 px.
  assert.equal(scrollForSlide(rest, 222, { atEnd: true, by: 500 }, -60), -60);
  // All of the slide back, and no further: the rows the section scrolled before the slide keep their place.
  assert.equal(scrollForSlide(rest, 222, { atEnd: true, by: 500 }, -900), -222);
  // A control in the panel's foot, 40 px under the column's foot with the form at its top: the section goes to where
  // the slide begins and 40 px on.
  assert.equal(scrollForSlide(rest, 222, { atEnd: false, by: 0 }, 40), 318);
  assert.equal(scrollForSlide(rest, 222, { atEnd: false, by: 400 }, 900), 100, "never past the section's end");
  assert.equal(scrollForSlide(rest, 0, { atEnd: false, by: 100 }, -60), 0, "a panel its column holds does not move the section");
}
// Few rows, they all show, and the panel is 222 px over: the room holds those 222 px, the section scrolls by them
// alone, the box stays in its place meanwhile and only the panel slides.
{
  const rest = restOf(FIT, { extra: 0, foot: FOOT });
  assert.equal(slideRoom(rest, 222), 222);
  assert.equal(moreRowsHeight(rest, 0, 222), 222);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 0 }), 0);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 100 }), 100);
  assert.equal(panelSlide(rest, 222, { atEnd: true, by: 221.6 }), 222);
  assert.equal(boxOffset(rest, 0, { atEnd: false, by: 100 }, 222), 100, "the box stays in sight: it is drawn as far down its room as the section scrolled");
  assert.equal(endShrink(rest, { atEnd: true, by: 222 }), 0);
  assert.equal(rowsOffsetAt(rest, 0, { atEnd: true, by: 222 }), 0, "the rows do not move");
  assert.equal(scrollForSlide(rest, 222, { atEnd: true, by: 222 }, -30), -30);
  // No panel, or one its column holds: the room holds nothing and nothing slides.
  assert.equal(moreRowsHeight(rest, 0, 0), 0);
  assert.equal(panelSlide(rest, 0, { atEnd: true, by: 0 }), 0);
}
// The panel is over by more than the rows let the section scroll (30 px of rows past the fitted height: 74 px of
// scroll): the room holds the 148 px missing, the panel slides through all of the scroll, the rows and the box's end
// come as without the map over the first 74 px, and the room keeps its height.
{
  const rest = restOf(FIT, { extra: 30, foot: FOOT });
  assert.equal(slideRoom(rest, 222), 148);
  assert.equal(moreRowsHeight(rest, 0, 222), 148);
  assert.equal(moreRowsHeight(rest, 74, 222), 222);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 50 }), 50);
  assert.equal(endShrink(rest, { atEnd: false, by: 50 }), 50);
  assert.equal(rowsOffsetAt(rest, 50, { atEnd: false, by: 50 }), 6);
  assert.equal(panelSlide(rest, 222, { atEnd: false, by: 150 }), 150);
  assert.equal(endShrink(rest, { atEnd: false, by: 150 }), 74);
  assert.equal(rowsOffsetAt(rest, 74, { atEnd: false, by: 150 }), 30);
  assert.equal(panelSlide(rest, 222, { atEnd: true, by: 222 }), 222);
}

// The panel's overhang changed with the section at its end: the section stays at its end. Not where the overhang
// is what it was, not where the section was elsewhere, and not where it had nothing to scroll (the map arriving on
// a board whose rows all show must not send the form to its end).
assert.equal(staysAtEnd({ at: 427, atEnd: true }, 190, 220), true, "a taller foot line at the section's end");
assert.equal(staysAtEnd({ at: 427, atEnd: true }, 220, 190), true, "a shorter one");
assert.equal(staysAtEnd({ at: 427, atEnd: true }, 220, 220), false, "the same overhang");
assert.equal(staysAtEnd({ at: 200, atEnd: false }, 190, 220), false, "the section is part way");
assert.equal(staysAtEnd({ at: 0, atEnd: true }, 0, 220), false, "nothing to scroll: the section is at its top");
assert.equal(staysAtEnd({ at: 0, atEnd: false }, 0, 220), false, "at its top");

console.log("boardSize tests passed");
