/*
 * The board's height on a form. A form gives a field control no height (context.mode.allocatedHeight is -1), so the
 * control sizes itself (the spike of 2026-11-17, Docs/operations/briefs/chrona-data-wrangler-s12-board.md).
 *
 * The board's rows are never cut and the board draws no scrollbar up and down (Matt 2026-12-06: "there should not be a
 * scrollbar and hidden rows, more rows should just push the parent container down, we can't have the board so
 * vertically truncated, a large vertical screen should show as many rows as possible"). A long board ends on screen
 * with its legend after the last row (Matt 2026-12-11: "I expect that a long vertical board pushes down the parent
 * container, now I find it is not doing that, it is disappearing behind the footer as shown"; he chose "Legend after
 * the last row (Recommended)"). How is agent design, not ruled. The board is two boxes:
 * - its room, which is as tall as the board's own box at rest plus the rows the view does not show then: more rows
 *   make the room taller, and the form's scrolling section scrolls it;
 * - its own box inside the room, which stays in sight while the section scrolls the room (stickTop). The section's
 *   offset is the rows' offset (@chrona/scheduler-ui, rowsFollow.ts): the planner scrolls the form and the rows move.
 *
 * The box's height:
 * - every row shows in a box that reaches the section's bottom edge, less what the section holds under it
 *   (fitHeight): the box has that height, its legend is in sight at its foot and nothing scrolls;
 * - rows run past the view at that height: the box is taller by what it holds under its layout (the legend) and by
 *   what the section holds under it (grownHeight), so its layout - the rows, the side list, the map and the time
 *   axis's scrollbar - ends at the section's bottom edge and the legend is under it. The last of the section's scroll
 *   makes the box shorter from its foot, back to the fitted height (endShrink): its top, the toolbar and the view's
 *   header stay where they are, the rows keep moving with the scroll, and at the section's end the last row is whole
 *   above the legend. The room keeps its height meanwhile (moreRowsHeight), so the section scrolls as far as before.
 * Whether rows run past is measured with the box at its fitted height, in the same task as the height it then gets
 * (restOf), so the answer does not depend on the height the box had and nothing is painted in between.
 *
 * What sits under the board inside the section (the section's own padding, measured by the spike at 34 px) is
 * measured, not assumed, and measured at the room's own bottom edge: the board's own height, its rows and what the
 * room holds for the map panel's slide never count as "under", so nothing the board does can make the next fit shorter.
 *
 * A square map beside the view does not make the box taller (slideRoom, panelSlide).
 */

/** Below this the board is not usable: on a window that small it keeps this height and the form's section scrolls. */
export const MIN_BOARD_HEIGHT = 320;

export interface Fit {
  /** The scrolling section's visible height. */
  readonly viewport: number;
  /** The top of the board's room inside the section's content. */
  readonly top: number;
  /** What the section's content holds under the board's room. */
  readonly under: number;
}

/** The board's fitted height: from its top to the section's bottom edge, less what the section holds under it; never under the minimum. */
export function fitHeight(fit: Fit): number {
  return Math.max(MIN_BOARD_HEIGHT, Math.floor(fit.viewport - fit.top - Math.max(0, fit.under)));
}

/**
 * The board's height while its rows run past the view (Matt 2026-12-11: "Legend after the last row (Recommended)";
 * the rest is agent design, not ruled): the fitted height and, on top of it, what the box holds under its layout
 * (`foot`: the legend, measured) and what the section holds under the box, so the layout ends at the section's bottom
 * edge and the legend is under it. Whole pixels, and never past the edge. A box whose fitted height already takes its
 * layout to that edge or past it (its least height on a short window) grows by nothing.
 */
export function grownHeight(fit: Fit, foot: number): number {
  return Math.max(fitHeight(fit), Math.floor(fit.viewport - fit.top + Math.max(0, foot)));
}

/** What is measured of the board's box at its fitted height. */
export interface AtFitted {
  /** How far the rows run past the view: 0 when every row shows. */
  readonly extra: number;
  /** What the box holds under its layout: the legend, and the box's own padding and border under it. */
  readonly foot: number;
}

/** The board's box at rest, and how its rows lie in it. */
export interface Rest {
  /** The height the box is given at rest: the fitted one where every row shows, the grown one where rows run past. */
  readonly height: number;
  /** How far the rows run past the view with the box at rest. Under zero: the room to spare under the last row then. */
  readonly base: number;
  /** The most the box gets shorter at the end of the section's scroll: back to its fitted height. */
  readonly most: number;
}

/**
 * The height the box rests at, decided by what was measured at its fitted height and by nothing else: not by the
 * height the box had, so the same rows in the same section give the same answer at every fit and the box does not
 * flip between two heights. Rows that all show at the fitted height leave the box there. Rows that run past it grow
 * the box (grownHeight), and the box gives that back at the end of the section's scroll. Nothing else makes the box
 * taller: a map beside the view that needs more height than the box has slides in its own column (panelSlide).
 */
export function restOf(fit: Fit, at: AtFitted): Rest {
  const fitted = fitHeight(fit);
  if (!(at.extra > 0)) {
    return { base: 0, height: fitted, most: 0 };
  }
  const height = grownHeight(fit, at.foot);
  const most = Math.max(0, Math.round(height - fitted));
  return { base: Math.round(at.extra) - most, height, most };
}

/** Where the section's scroll is, for the board. */
export interface Scrolled {
  /** How far the section has scrolled the board's room past the place where the box stays. */
  readonly by: number;
  /** The section is at its end: it scrolls no further. */
  readonly atEnd: boolean;
}

/**
 * How much shorter than at rest the box is: nothing while the section scrolls the rows that run past the box at rest,
 * then as much as the section scrolls on, up to `most`. Whole pixels, rounded up: the box is never taller than its
 * room leaves it, so its top does not move. At the section's end it is `most`, whatever a scaled display rounds.
 */
export function endShrink(rest: Rest, scrolled: Scrolled): number {
  return scrolled.atEnd ? rest.most : Math.min(rest.most, Math.max(0, Math.ceil(scrolled.by - Math.max(0, rest.base))));
}

/**
 * The map panel beside the view, where it is taller than its column (Matt 2026-12-11: "Toolbar, day header and map
 * still stay in sight while you scroll"; the map is square, Matt 2026-11-25: "I asked for square so here this means
 * height = width"). The rest is agent design, not ruled: the board's box is not made taller for the map, so its top,
 * the toolbar and the view's header never move for it. The panel keeps its own height (its header, the square map,
 * its foot line); its header and routes rows are pinned at the column's top (Matt 2026-12-11: "pin the map header
 * too"; that the routes row is pinned with it is agent design, not ruled) and what the column has under them is a
 * window onto the map and the foot line, which slide. `overhang` is how much taller the panel is than
 * its column with the box at its fitted height: 0 where the column holds all of it (squareFit in boardMapPanel).
 *
 * How far the section scrolls for the rows alone: the rows not shown at rest, then what the box gives back.
 */
function rowsRange(rest: Rest): number {
  return Math.max(0, rest.base) + rest.most;
}

/**
 * What the room holds for the panel's slide alone: nothing where the rows give the section at least `overhang` to
 * scroll (the panel slides over the last of that), else what is missing, so a board whose rows all show still lets
 * the section scroll by the overhang and the map's foot is reached.
 */
export function slideRoom(rest: Rest, overhang: number): number {
  return Math.max(0, Math.max(0, overhang) - rowsRange(rest));
}

/**
 * How far up the panel's map and foot line are slid under its pinned rows: nothing while the map's top can stay,
 * then as much as the section scrolls over the last `overhang` pixels of its range, so at the section's end the
 * panel's foot line is at its column's foot. Whole pixels. At the section's end it is `overhang`, whatever a scaled display rounds.
 */
export function panelSlide(rest: Rest, overhang: number, scrolled: Scrolled): number {
  if (!(overhang > 0)) {
    return 0;
  }
  if (scrolled.atEnd) {
    return overhang;
  }
  const starts = rowsRange(rest) + slideRoom(rest, overhang) - overhang;
  return Math.min(overhang, Math.max(0, Math.round(scrolled.by - starts)));
}

/**
 * How far the section moves so the panel is slid `change` further (under zero: back), for a control of the panel's
 * sliding part that takes the focus while the edge of its window hides it: the slide follows the section's scroll and nothing else, so
 * the section is what moves. Never past either end of the slide.
 */
export function scrollForSlide(rest: Rest, overhang: number, scrolled: Scrolled, change: number): number {
  if (!(overhang > 0)) {
    return 0;
  }
  const starts = rowsRange(rest) + slideRoom(rest, overhang) - overhang;
  const to = Math.min(overhang, Math.max(0, panelSlide(rest, overhang, scrolled) + Math.round(change)));
  return Math.round(starts + to - scrolled.by);
}

/**
 * Whether the section, at its end when the map panel's overhang changed (another day picked from the panel's pinned
 * header, a foot line of another height), is put back at its end once the room is sized for the new overhang: the
 * panel's foot line then stays whole at its column's foot. `was` is the section before the room is sized again:
 * whether it was at its end, and how far it had scrolled. A section with nothing to scroll is at its top as much as
 * at its end: it stays at its top. Agent design, not ruled.
 */
export function staysAtEnd(was: { readonly atEnd: boolean; readonly at: number }, overBefore: number, overNow: number): boolean {
  return overNow !== overBefore && was.atEnd && was.at > 1;
}

/**
 * The height of what the room holds under the box: the rows not shown at rest, what the box is shorter by now, and
 * what the map panel's slide needs on top (slideRoom). The room so keeps one height through the scroll, and the
 * section's own scroll range does not change under the planner.
 */
export function moreRowsHeight(rest: Rest, shrink: number, overhang: number): number {
  return Math.max(0, rest.base) + shrink + slideRoom(rest, overhang);
}

/** How far down its room the box is drawn: it stays in sight until it meets the foot of its room. */
export function boxOffset(rest: Rest, shrink: number, scrolled: Scrolled, overhang: number): number {
  return Math.min(Math.max(0, Math.round(scrolled.by)), moreRowsHeight(rest, shrink, overhang));
}

/**
 * The rows' offset: the section's, never past the rows' end in the box as tall as it is now. Rows with room to spare
 * at rest (`base` under zero) start to move when the box has given that room back. At the section's end the rows are
 * at their end: a scaled display rounds the section's offset and the sizes around the board, and no rounding leaves
 * the last row cut.
 */
export function rowsOffsetAt(rest: Rest, shrink: number, scrolled: Scrolled): number {
  const end = Math.max(0, rest.base + shrink);
  return scrolled.atEnd ? end : Math.min(Math.max(0, Math.round(scrolled.by)), end);
}

/**
 * How far the section moves so the rows are at the offset the view put them at itself (a reveal). Rows asked to their
 * start move the section only back to where the box begins to stay: what is above the board keeps its place. An
 * offset past the rows' end is asked as it is: the section scrolls on by the rest, as far as it goes.
 */
export function scrollForRows(rest: Rest, asked: number, scrolled: Scrolled): number {
  const to = asked > 0 ? asked + Math.max(0, -rest.base) : Math.min(scrolled.by, 0);
  return Math.round(to - scrolled.by);
}

/**
 * How far under the section's top edge the board's box stays while the section scrolls its rows: where it sits when
 * the form is at its top, so the box does not move while the rows do, and its toolbar, the view's header and the map
 * beside the view stay in sight (the map floats: Matt 2026-12-07, "it has to be minimum square as before - only
 * change is floating"). The rest is agent design, not ruled. A box taller than the section has room for when it is
 * at its shortest (its least height, 320 px, on a short window: the only such box, since a square map no longer makes
 * the box taller, panelSlide) keeps its top there too, with its foot under the section's foot, for as long as the
 * section scrolls its rows and the box gets shorter; the box cannot leave its room, so the last of the section's
 * scroll moves the box up with the form until its foot, with the last rows, the time axis's scrollbar and the legend,
 * is at the section's foot. The form scrolled back shows its top again.
 */
export function stickTop(fit: Fit): number {
  return Math.floor(fit.top);
}

/** The few things the measure reads of an element. */
export interface Measured {
  readonly parentElement: Measured | null;
  readonly clientHeight: number;
  readonly clientTop: number;
  readonly scrollHeight: number;
  readonly scrollTop: number;
  getBoundingClientRect(): { readonly top: number; readonly bottom: number };
}

/** The board's own box: the measure writes its height. */
export interface Sized {
  readonly style: { height: string };
}

export interface MeasureHost {
  /** The computed overflow-y of an element. */
  readonly overflowOf: (element: Measured) => string;
  /** The page's own scrolling element: the section when no ancestor scrolls. */
  readonly page: Measured;
  /** The window's visible height: the page's viewport. */
  readonly pageHeight: number;
}

/** The nearest ancestor that scrolls its content; the page when none does. */
export function scrollerOf(element: Measured, host: MeasureHost): Measured {
  for (let parent = element.parentElement; parent && parent !== host.page; parent = parent.parentElement) {
    if (/^(auto|scroll|overlay)$/.test(host.overflowOf(parent))) {
      return parent;
    }
  }
  return host.page;
}

/** The section the board is in, as the window shows it now. */
export interface Section extends Fit {
  /** The top edge of what the section shows, in the window. */
  readonly edge: number;
  /** Whether the section's content is taller than the section: only then does it say what it holds under the board. */
  readonly overflows: boolean;
}

/** Where the section is and what it holds around the board's room. */
export function measureSection(room: Measured, host: MeasureHost): Section {
  const scroller = scrollerOf(room, host);
  const page = scroller === host.page;
  const viewport = page ? host.pageHeight : scroller.clientHeight;
  const box = scroller.getBoundingClientRect();
  // The page's own box moves with its scroll, so its top already holds the scroll; a section's does not.
  const edge = page ? 0 : box.top + scroller.clientTop;
  const start = page ? box.top : edge - scroller.scrollTop;
  const own = room.getBoundingClientRect();
  return { edge, overflows: scroller.scrollHeight > viewport, top: own.top - start, under: start + scroller.scrollHeight - own.bottom, viewport };
}

/**
 * Sizes the board's own box to its fitted height and answers the fit. A section whose content does not fill it says
 * nothing of what it holds under the board (the room to spare would count as "under"): the box is then first made to
 * reach the section's bottom edge, in the same task, so nothing is painted in between. A section that overflows is
 * measured as it is. The caller measures the rows in the box at this height and gives it its height at rest (restOf),
 * still in the same task.
 */
export function fitToSection(room: Measured, box: Sized, host: MeasureHost): Section & { readonly height: number } {
  let section = measureSection(room, host);
  if (!section.overflows) {
    box.style.height = `${fitHeight({ ...section, under: 0 })}px`;
    section = measureSection(room, host);
  }
  const height = fitHeight(section);
  box.style.height = `${height}px`;
  return { ...section, height };
}
