import { askPastRows } from "./rowsFollow";
import type { SchedulerUiEvent } from "./types";

/*
 * What a panel beside the view asks of the board (extension.tsx, BoardViewActions), without React: which item a menu
 * is for, and the scroll that brings an element into sight.
 */

/**
 * The item a menu opens for, by its id: an item of the board or of its open work; or, for a host whose items open
 * their record (`undatedOpens`), an item with no date yet. The same answer for a right-click on the item and for a
 * panel that asks for the item's menu (BoardViewActions.openItemMenu): the two open one menu.
 */
export function menuSubject(
  id: string | undefined,
  input: { readonly events: readonly SchedulerUiEvent[]; readonly undated?: readonly SchedulerUiEvent[] | undefined; readonly undatedOpens: boolean },
): SchedulerUiEvent | undefined {
  if (id === undefined || id === "") {
    return undefined;
  }
  return input.events.find((candidate) => candidate.id === id) ?? (input.undatedOpens ? input.undated?.find((candidate) => candidate.id === id) : undefined);
}

/** A box on the page: an element's, or a scroller's visible area. */
export interface SightBox {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * How far a scroller moves, across and down, to bring `item` into sight inside `area` (the scroller's visible box):
 * nothing when the item is whole inside it and `covered` is false; else the item's middle goes to the area's middle
 * (of an item wider or taller than the area, its leading part). `covered`: something that stays put over the
 * scroller (a header, a name column) lies over the item.
 */
export function sightScroll(item: SightBox, area: SightBox, covered: boolean): { readonly x: number; readonly y: number } {
  // In sight along one line: whole inside the area, or, for an item longer than the area, filling at least half of it.
  const seen = (start: number, size: number, from: number, room: number): boolean =>
    size <= room ? start >= from && start + size <= from + room : Math.min(start + size, from + room) - Math.max(start, from) >= room / 2;
  if (!covered && seen(item.left, item.width, area.left, area.width) && seen(item.top, item.height, area.top, area.height)) {
    return { x: 0, y: 0 };
  }
  // An item that fits goes to the middle; a longer one shows its leading part from the area's leading edge.
  const move = (start: number, size: number, from: number, room: number): number => Math.round(size <= room ? start + size / 2 - (from + room / 2) : start - from);
  return { x: move(item.left, item.width, area.left, area.width), y: move(item.top, item.height, area.top, area.height) };
}

/**
 * How far back a scroller moves once more when, after sightScroll, something that stays put (`cover`) still lies over
 * the item's leading corner: across, clear of a cover taller than it is wide (a name column); down, clear of one
 * wider than it is tall (a header); by the other way where the scroller has only that one.
 */
export function clearOfCover(item: SightBox, cover: SightBox, ways: { readonly across: boolean; readonly down: boolean }): { readonly x: number; readonly y: number } {
  const x = ways.across ? Math.max(0, Math.ceil(cover.left + cover.width - item.left)) : 0;
  const y = ways.down ? Math.max(0, Math.ceil(cover.top + cover.height - item.top)) : 0;
  const column = cover.height > cover.width;
  if (x > 0 && (column || y === 0)) {
    return { x: -x, y: 0 };
  }
  return y > 0 ? { x: 0, y: -y } : { x: 0, y: 0 };
}

/** A scroller's height less what the window and the elements around it that clip their content cut off its foot; its own height where nothing of it shows. */
function shownHeight(scroller: HTMLElement, top: number, view: Window): number {
  let foot = view.innerHeight;
  for (let around = scroller.parentElement; around; around = around.parentElement) {
    if (/(auto|scroll|hidden|clip)/.test(view.getComputedStyle(around).overflowY)) {
      foot = Math.min(foot, around.getBoundingClientRect().top + around.clientTop + around.clientHeight);
    }
  }
  const shown = Math.min(scroller.clientHeight, Math.floor(foot - top));
  return shown > 0 ? shown : scroller.clientHeight;
}

/**
 * Scrolls the scrollers between an element and `boundary` so the element is in sight: none of them when it already
 * is. Nothing outside the boundary moves, so the page the board sits in never scrolls.
 */
export function scrollIntoSight(element: HTMLElement, boundary: HTMLElement): void {
  const view = element.ownerDocument.defaultView;
  if (!view) {
    return;
  }
  for (let at = element.parentElement; at && at !== boundary.parentElement && boundary.contains(at); at = at.parentElement) {
    const style = view.getComputedStyle(at);
    const across = /(auto|scroll)/.test(style.overflowX) && at.scrollWidth > at.clientWidth + 1;
    // A view whose rows the host scrolls (rowsFollow.ts) still moves its rows here: the host's scroller then follows.
    const down = (/(auto|scroll)/.test(style.overflowY) || at.hasAttribute("data-rows-follow")) && at.scrollHeight > at.clientHeight + 1;
    if (!across && !down) {
      continue;
    }
    const rect = element.getBoundingClientRect();
    const box = at.getBoundingClientRect();
    const areaTop = box.top + at.clientTop;
    // A view whose rows the host scrolls may reach under the foot of what the host shows of it (a board taller than
    // its form's section): in sight there is what shows, so an item is not left in the part out of sight.
    const height = at.hasAttribute("data-rows-follow") ? shownHeight(at, areaTop, view) : at.clientHeight;
    const area = { height, left: box.left + at.clientLeft, top: areaTop, width: at.clientWidth };
    // What lies over the element's leading part, when it is not the element: a header or a column that stays put.
    const over = element.ownerDocument.elementFromPoint(rect.left + Math.min(rect.width / 2, 12), rect.top + rect.height / 2);
    const covered = over !== null && at.contains(over) && !element.contains(over) && !over.contains(element);
    const move = sightScroll({ height: rect.height, left: rect.left, top: rect.top, width: rect.width }, area, covered);
    if (across && move.x !== 0) {
      at.scrollLeft += move.x;
    }
    if (down && move.y !== 0) {
      const from = at.scrollTop;
      at.scrollTop += move.y;
      // Rows at their end with the element still under the foot of what the host shows: the host scrolls on by the rest.
      const rest = Math.round(move.y - (at.scrollTop - from));
      if (rest > 0 && height < at.clientHeight) {
        askPastRows(at, rest);
      }
    }
    if (move.x === 0 && move.y === 0) {
      continue;
    }
    // A header or a name column that stays put may still lie over the item's leading corner: once more, clear of it.
    const after = element.getBoundingClientRect();
    const cover = element.ownerDocument.elementFromPoint(Math.max(after.left, area.left) + 2, Math.max(after.top, area.top) + 2);
    if (cover !== null && at.contains(cover) && !element.contains(cover) && !cover.contains(element)) {
      const edge = cover.getBoundingClientRect();
      const back = clearOfCover({ height: after.height, left: Math.max(after.left, area.left), top: Math.max(after.top, area.top), width: after.width }, { height: edge.height, left: edge.left, top: edge.top, width: edge.width }, { across, down });
      at.scrollLeft += back.x;
      at.scrollTop += back.y;
    }
  }
}

/**
 * Scrolls the view to a day of its header (the day a panel beside the view shows). A day wider than half of what is
 * seen (a timeline zoomed to hours) keeps the hours in sight: the view moves by whole days, from the day at its
 * middle to that day. A narrower day (a month, the Roster grid's columns) is brought into sight like any element.
 */
export function scrollToDay(day: HTMLElement, boundary: HTMLElement): void {
  const view = day.ownerDocument.defaultView;
  let scroller: HTMLElement | null = day.parentElement;
  while (scroller && boundary.contains(scroller) && !(view && /(auto|scroll)/.test(view.getComputedStyle(scroller).overflowX) && scroller.scrollWidth > scroller.clientWidth + 1)) {
    scroller = scroller.parentElement;
  }
  if (!scroller || !boundary.contains(scroller) || day.offsetWidth <= scroller.clientWidth / 2) {
    scrollIntoSight(day, boundary);
    return;
  }
  const middle = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
  const days = [...(day.parentElement?.querySelectorAll<HTMLElement>("[data-day-pick]") ?? [])];
  const seen = days.find((one) => {
    const box = one.getBoundingClientRect();
    return box.left <= middle && middle < box.right;
  });
  if (seen && seen !== day) {
    // Marked as the board's own scroll: the view does not report it as a day the planner scrolled to.
    scroller.dataset["boardScrolledAt"] = String(Date.now());
    scroller.scrollLeft += Math.round(day.getBoundingClientRect().left - seen.getBoundingClientRect().left);
  } else if (!seen) {
    scrollIntoSight(day, boundary);
  }
}
