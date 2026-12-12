import * as React from "react";

/*
 * A board whose rows are scrolled by its host (SchedulerSurfaceProps.rowsFollow), not inside the board: the board on a
 * scheduler's form, where the form's own section scrolls and the board draws no scrollbar up and down. Opt-in: a host
 * that passes none gets the view that scrolls inside the board, as before. While the board is full screen (the browser's
 * own, fullScreen.ts) no host scrolls it, and the view scrolls inside the board too.
 *
 * The view keeps its own scroller (the timeline, the Roster grid, the top-down layout), so its header stays, its rows
 * stay virtualised and every hit test reads as before. That scroller takes no wheel and draws no scrollbar up and down
 * (styles.css, [data-rows-follow]); its offset is the host's to set:
 * - the view tells the host how far its rows run past its box (onExtra), and the host makes that much room in its own
 *   scroller;
 * - the host tells the view where its scroller is (subscribe), and the view puts its rows there;
 * - when the view moves its rows itself (a reveal, a focus the browser brings into sight), it asks the host (onAsk),
 *   and the host moves its scroller so both agree.
 */

export interface RowsFollow {
  /** How far the view's rows run past its box, in pixels: told when it changes, and 0 when the view goes. */
  readonly onExtra: (px: number) => void;
  /**
   * The view put its rows at this offset itself: the host moves its scroller there. An offset past the rows' end
   * (askPastRows) asks the host to scroll on by the rest, where it has more to scroll: a board taller than the host
   * shows of it then shows its foot.
   */
  readonly onAsk: (offset: number) => void;
  /** The host's scroller moved: the listener gets the rows' offset, and at once the one that holds now. Answers the way to stop. */
  readonly subscribe: (listener: (offset: number) => void) => () => void;
}

/** Where the host's scroller is, in the window's pixels. */
export interface RowsScroll {
  /** Where the board's box stays while its rows scroll: the top edge of what the host's scroller shows, plus the box's place under it. */
  readonly pinnedAt: number;
  /** The top of the room the host made for the board and its rows: it moves up as the host's scroller moves down. */
  readonly roomTop: number;
  /** How far the rows run past the view's box (RowsFollow.onExtra). */
  readonly extra: number;
}

/** The rows' offset for where the host's scroller is: none until the board's box stays, never past the rows' end. */
export function rowsOffset(scroll: RowsScroll): number {
  return Math.min(Math.max(0, Math.round(scroll.pinnedAt - scroll.roomTop)), Math.max(0, Math.round(scroll.extra)));
}

/**
 * How far the host's scroller moves so the rows are at the offset the view asked for. Rows asked to their start move
 * the scroller only back to where the box begins to stay: what is above the board keeps its place.
 */
export function scrollDeltaForRows(asked: number, scroll: RowsScroll): number {
  const now = scroll.pinnedAt - scroll.roomTop;
  const to = asked > 0 ? Math.min(asked, Math.max(0, scroll.extra)) : Math.min(now, 0);
  return Math.round(to - now);
}

/** The attribute of a view's scroller whose rows the host scrolls (styles.css; viewActions.ts, scrollIntoSight). */
export const ROWS_FOLLOW = "data-rows-follow";

/** Each view scroller the host scrolls, with its way to ask the host past the rows' end. */
const pastRows = new WeakMap<Element, (px: number) => void>();

/**
 * Asks the host of a view whose rows it scrolls to scroll on by `px` past the rows' end: the rows are at their end and
 * what the view must show is still under the foot of what the host shows (viewActions.ts, scrollIntoSight). Nothing
 * happens for a scroller no host scrolls.
 */
export function askPastRows(scroller: Element, px: number): void {
  pastRows.get(scroller)?.(px);
}

/** The scroller of each layout that has rows to scroll. */
const SCROLLERS = ".chrona-sched__timeline, .chrona-sched__roster, .chrona-sched__vertical";

/** Offsets within this of each other are the same place: a scaled display rounds a scroller's offset. */
const SAME_PX = 1.5;

/**
 * Ties the view's scroller inside `layout` to the host's (RowsFollow). It runs after every render of the board, so a
 * change of layout finds the new scroller; with no `follow` it does nothing.
 */
export function useRowsFollow(layout: React.RefObject<HTMLElement | null>, follow: RowsFollow | undefined): void {
  const held = React.useRef<{ readonly element: HTMLElement; readonly follow: RowsFollow; readonly measure: () => void; readonly stop: () => void } | undefined>(undefined);
  React.useLayoutEffect(() => {
    const element = follow ? (layout.current?.querySelector<HTMLElement>(SCROLLERS) ?? undefined) : undefined;
    if (held.current && (held.current.element !== element || held.current.follow !== follow)) {
      held.current.stop();
      held.current = undefined;
    }
    if (!follow || !element) {
      return;
    }
    if (held.current) {
      // The same scroller, drawn again: its rows may have changed.
      held.current.measure();
      return;
    }
    let extra = -1;
    let applied = element.scrollTop;
    const measure = (): void => {
      const now = Math.max(0, element.scrollHeight - element.clientHeight);
      if (now !== extra) {
        extra = now;
        follow.onExtra(now);
      }
    };
    const asked = (): void => {
      if (Math.abs(element.scrollTop - applied) >= SAME_PX) {
        applied = element.scrollTop;
        follow.onAsk(applied);
      }
    };
    element.setAttribute(ROWS_FOLLOW, "");
    pastRows.set(element, (px) => follow.onAsk(Math.max(0, element.scrollHeight - element.clientHeight) + px));
    element.addEventListener("scroll", asked);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(element);
    for (const child of Array.from(element.children)) {
      observer?.observe(child);
    }
    measure();
    // A view that comes with its rows already moved (the board back from full screen) keeps them there: the host follows.
    if (applied >= SAME_PX) {
      follow.onAsk(applied);
    }
    const unsubscribe = follow.subscribe((offset) => {
      applied = offset;
      if (Math.abs(element.scrollTop - offset) >= 1) {
        element.scrollTop = offset;
        // Rows that end sooner than the host knows yet: the offset the scroller took is the one that holds.
        applied = Math.abs(element.scrollTop - offset) < SAME_PX ? offset : element.scrollTop;
        if (applied !== offset) {
          follow.onAsk(applied);
        }
      }
    });
    held.current = {
      element,
      follow,
      measure,
      stop: () => {
        unsubscribe();
        observer?.disconnect();
        element.removeEventListener("scroll", asked);
        element.removeAttribute(ROWS_FOLLOW);
        pastRows.delete(element);
        follow.onExtra(0);
      },
    };
  });
  React.useEffect(
    () => () => {
      held.current?.stop();
      held.current = undefined;
    },
    [],
  );
}
