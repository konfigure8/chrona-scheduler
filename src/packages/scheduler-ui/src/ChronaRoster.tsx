import * as React from "react";
import { Add16Regular, Location12Filled, Shifts20Regular } from "@fluentui/react-icons";

import { useDragController, type DragController } from "./dragContext";
import { useResourceOpens } from "./resourceOpen";
import {
  allowVerdict,
  createRestingCheck,
  dragTargetKey,
  refusesChange,
  shownKind,
  resourceNameProps,
  computeCellDropResult,
  type ChangeVerdict,
  type DragResult,
  type OnDragAim,
  type ValidateChange,
} from "./interactions";
import { formatClockRange } from "./clock";
import { asksStartTime, dayAnswer, dayTakesDrop, fitsOfDay, gridTimeResult, itemLengthMinutes, type DayFit } from "./gridTime";
import { GridTimeDialog } from "./GridTimeDialog";
import { formatHoursMinutes } from "./hoverCard";
import { chipCode, chipStartTime } from "./compactChip";
import { dateNamesFrom } from "./dateNames";
import {
  dayPickProps,
  useBoardExtension,
  type BoardExtension,
  type ViewPanelDay,
  type RosterExtension,
  type RosterGroup,
  type RosterStatColumn,
} from "./extension";
import {
  calendarDaysBetween,
  layoutOpenRow,
  moveRosterFocus,
  revealScroll,
  rosterGroupRows,
  rosterLabelAbove,
  rosterMarkPlacement,
  rosterNearFoot,
  RosterLayoutMemo,
  type RosterCell,
  type RosterFocus,
  type RosterRowLayout,
} from "./rosterLayout";
import { isDragLocked, showsPin } from "./locks";
import { shownBand } from "./EventHoverCard";
import { FlagGlyph } from "./FlagGlyph";
import { flagReasonText } from "./stringResources";
import { NightGlyph } from "./NightGlyph";
import { ShiftMarkGlyph, useOpenShiftKind, useShiftMarks } from "./ShiftMark";
import { PinGlyph } from "./PinGlyph";
import { openShiftClass } from "./solve";
import { formatString, useSchedulerStrings } from "./strings";
import type { SchedulerStrings } from "./stringResources";
import type { HourFormat } from "./timeAxis";
import {
  isSameDay,
  resolveEventColor,
  textOnEventColor,
  tintFill,
  type StatusColorRule,
} from "./viewConfig";
import type { TimelineChange } from "./ChronaTimeline";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  TimeWindow,
} from "./types";

/**
 * The Roster grid's widths, as styles.css sets them
 * (--chrona-roster-day, --chrona-roster-people).
 */
export const rosterDayWidthPx = 66;
export const rosterPeopleWidthPx = 196;

export type { RosterStatColumn } from "./extension";

export interface ChronaRosterProps {
  /** Review: the shifts the proposal leaves alone step back. */
  readonly changesOnly?: boolean;
  readonly editable?: boolean;
  /** Under the empty grid's message: what to do about it (an extension's action). */
  readonly emptyAction?: React.ReactNode;
  readonly events: readonly SchedulerUiEvent[];
  /** A scenario package's columns, groups and person details. */
  readonly extension?: RosterExtension;
  readonly hourFormat: HourFormat;
  readonly onEventChange?: (change: TimelineChange) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  /** The ids of the selected items: each shows the selection ring a selected bar of the timeline has. Absent = no item shows a selection, as before. */
  readonly selectedIds?: ReadonlySet<string>;
  /** Enter on a focused shift opens it, as Enter does on the Timeline. Absent = Enter clicks it. */
  readonly onEventOpen?: (event: SchedulerUiEvent) => void;
  /**
   * A new item in a day cell: a double-click on the cell's empty space, its "+" or Enter on the focused cell, on a
   * person's row or an open row (never the Filled / needed rows or the stats). Absent = no create gesture.
   */
  readonly onCellCreate?: (cell: RosterCell) => void;
  /**
   * The shifts nobody works, in their own row above the people, in
   * both products (F41). Absent = no row.
   */
  readonly openEvents?: readonly SchedulerUiEvent[];
  /** The host's id for nobody: a drop on the open row takes the person off. */
  readonly openResourceId?: string;
  readonly resources: readonly SchedulerResource[];
  readonly showWeekends?: boolean;
  readonly statusColorRules?: readonly StatusColorRule[];
  readonly today?: Date;
  /** A panel beside the view shows one day: the day's column header marks it and each takes a click (BoardExtension.viewPanel). */
  readonly panelDay?: ViewPanelDay;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  readonly validateChange?: ValidateChange;
  /**
   * The grid takes a drop from the work list (the side list's drag), as the timeline and top-down do: the same check
   * (validateChange), the drop's mark and reason on the cell, and the same save (onEventChange). An item with a time
   * goes to the cell's resource on the cell's day at its own time of day; an item whose host says a drag keeps its
   * time (SchedulerUiEvent.moves "row") keeps it. An item with no time that a drag may give one (`undated`, a length
   * alone; gridTime.ts, asksStartTime) is not saved by the drop: a cell is a day, so the grid asks for the start
   * time in a dialog (GridTimeDialog; Matt 2026-12-09: "can we pop a dialog asking for the exact time in roster
   * mode?"; the rest is agent design, not ruled). While such an item is dragged, the cell aimed at shows the neutral
   * outline and a line saying the drop asks for the time, never a verdict: no time is chosen yet. The dialog's Apply
   * is the same drop, checked again and saved through onEventChange. Needs `snapMinutes`. Absent = the grid takes no
   * drop from the work list, as before.
   */
  readonly takesWorkListDrops?: boolean;
  /** The board's snap, in minutes: the steps of the start times the grid's time dialog offers (takesWorkListDrops). */
  readonly snapMinutes?: number;
  /** A host's own words for a length under an hour (SchedulerSurfaceProps.minutesLength): the time dialog's length. */
  readonly minutesLength?: string;
  /** The board's day start, in minutes from midnight (SchedulerSurfaceProps.dayStartMinutes): the time dialog looks for its first time from there. */
  readonly dayStartMinutes?: number;
  readonly window: TimeWindow;
}

interface CellDragState {
  readonly event: SchedulerUiEvent;
  readonly originDayIndex: number;
}

/** A row of day cells the keyboard walks and a new item can be made in: an open row, or a person's. */
interface GridRow {
  readonly cells: readonly (readonly SchedulerUiEvent[])[];
  /** The row's band (RosterGroup.groups and requiredTags). */
  readonly groups?: Readonly<Record<string, string>>;
  readonly requiredTags?: readonly string[];
  readonly open?: { readonly key: string; readonly lightsUp: boolean };
  readonly person?: RosterRowLayout;
}

/** The keys that move the grid's focus (moveRosterFocus); the grid takes them from the page's scrolling. */
const GRID_KEYS = new Set(["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", "End", "Home"]);

let nextRosterId = 0;

/** The grid stop an element is, or is inside: a day cell, or a shift in one. */
function gridStopOf(target: EventTarget | null): RosterFocus | undefined {
  const element = target instanceof Element ? target : null;
  const cell = element?.closest<HTMLElement>("[data-grid-row]");
  if (!cell) {
    return undefined;
  }
  const row = Number(cell.dataset["gridRow"]);
  const col = Number(cell.dataset["gridCol"]);
  if (!Number.isFinite(row) || !Number.isFinite(col)) {
    return undefined;
  }
  const chip = element?.closest<HTMLElement>("[data-grid-chip]");
  return chip && cell.contains(chip) ? { chip: Number(chip.dataset["gridChip"]), col, row } : { col, row };
}

const NO_MISFITS: ReadonlySet<string> = new Set<string>();

interface CellHover {
  readonly dayIndex: number;
  /** People the dragged shift does not fit on the hovered day: their cells hatch, as the Timeline's rows do. */
  readonly misfits: ReadonlySet<string>;
  /** The work and the day its misfits were worked out for: they hold while the same work is aimed at the same day, on any row. */
  readonly misfitsFor?: string;
  readonly resourceId: string;
  /** Absent until the pointer has rested on the cell and the check has run: the neutral outline, no mark, no reason. */
  readonly verdict?: ChangeVerdict;
  /** The work aimed at the cell has no time yet and the drop asks for one (gridTime.ts): the neutral outline and a line that says so, never a verdict. */
  readonly asks?: true;
  /** Where the drop's reason line sits by the cell: over it near the bottom of what is in view, else under it; from its right edge in the right half. */
  readonly labelAbove: boolean;
  readonly labelEnd: boolean;
  /** A day no time fits on: its reasons, one to a line under "No time fits this day." (names may hold the separator of a one-line list). */
  readonly dayReasons?: readonly string[];
  /** A day that could not be checked (ChangeVerdict.unchecked): what failed, under "The times couldn't be checked.". Never drawn as a day the work does not fit. */
  readonly dayFailed?: readonly string[];
}

/** A drop label's height (16px line, its padding and border) and a character of its 12px text, roughly. */
const ROSTER_LABEL_PX = 22;
const ROSTER_LABEL_CHAR_PX = 6.5;

/** The cell under a point: its day and resource (data-cell-day-index, data-cell-resource-id). */
function cellAtPoint(clientX: number, clientY: number): { dayIndex: number; resourceId: string } | undefined {
  const cell = document.elementFromPoint(clientX, clientY)?.closest<HTMLElement>("[data-cell-day-index]");
  if (!cell) {
    return undefined;
  }
  const dayIndex = Number(cell.dataset["cellDayIndex"]);
  const resourceId = cell.dataset["cellResourceId"];
  return Number.isFinite(dayIndex) && resourceId ? { dayIndex, resourceId } : undefined;
}


function formatTimeRange(event: SchedulerUiEvent, hourFormat: HourFormat): string {
  return formatClockRange(event.start, event.end, hourFormat);
}

/**
 * Shared cell-drag hook for grid views (roster, month). Listeners attach
 * synchronously on pointer-down, so same-frame releases cannot strand a
 * drag; cells are targeted with elementFromPoint via data attributes.
 */
export function useCellDrag(input: {
  readonly onDrop: (
    drag: CellDragState,
    cell: { dayIndex: number; resourceId: string },
  ) => void;
  readonly onHover: (
    drag: CellDragState,
    cell: { dayIndex: number; resourceId: string } | undefined,
  ) => void;
}): {
  readonly begin: (
    downEvent: React.PointerEvent<HTMLElement>,
    state: CellDragState,
  ) => void;
  readonly draggingEventId: string | undefined;
} {
  const { onDrop, onHover } = input;
  const [draggingEventId, setDraggingEventId] = React.useState<
    string | undefined
  >();
  const movedRef = React.useRef(false);

  const begin = React.useCallback(
    (
      downEvent: React.PointerEvent<HTMLElement>,
      state: CellDragState,
    ): void => {
      if (downEvent.button !== 0) {
        return;
      }
      downEvent.preventDefault();
      const startX = downEvent.clientX;
      const startY = downEvent.clientY;
      movedRef.current = false;
      setDraggingEventId(state.event.id);

      const cellAt = cellAtPoint;

      let hoveredCell: { dayIndex: number; resourceId: string } | undefined;
      const handleMove = (moveEvent: PointerEvent): void => {
        movedRef.current =
          movedRef.current ||
          Math.abs(moveEvent.clientX - startX) > 3 ||
          Math.abs(moveEvent.clientY - startY) > 3;
        const cell = cellAt(moveEvent.clientX, moveEvent.clientY);
        // Eligibility belongs to the cell, not each pixel inside it. A drop
        // still reads its actual target and validates it through onDrop.
        if (cell?.dayIndex !== hoveredCell?.dayIndex || cell?.resourceId !== hoveredCell?.resourceId) {
          hoveredCell = cell;
          onHover(state, cell);
        }
      };

      const cleanup = (): void => {
        document.removeEventListener("pointermove", handleMove);
        document.removeEventListener("pointerup", handleUp);
        document.removeEventListener("keydown", handleKey);
        setDraggingEventId(undefined);
        onHover(state, undefined);
      };

      const handleUp = (upEvent: PointerEvent): void => {
        const cell = cellAt(upEvent.clientX, upEvent.clientY);
        const moved = movedRef.current;
        cleanup();
        if (moved && cell) {
          onDrop(state, cell);
        }
      };

      const handleKey = (keyEvent: KeyboardEvent): void => {
        if (keyEvent.key === "Escape") {
          cleanup();
        }
      };

      document.addEventListener("pointermove", handleMove);
      document.addEventListener("pointerup", handleUp);
      document.addEventListener("keydown", handleKey);
    },
    [onDrop, onHover],
  );

  return { begin, draggingEventId };
}

/** What the grid reads from the board's contexts, handed in by ChronaRoster so the memoised grid sees each as a prop. */
interface RosterGridProps extends ChronaRosterProps {
  readonly board: {
    readonly drag: DragController;
    readonly fit: BoardExtension["fit"];
    readonly kindOf: ReturnType<typeof useOpenShiftKind>;
    readonly nameOpens: boolean;
    readonly personMark: BoardExtension["personMark"];
    readonly shiftMarkOf: ReturnType<typeof useShiftMarks>;
    readonly strings: SchedulerStrings;
    readonly takesBlockedChanges: BoardExtension["takesBlockedChanges"];
  };
}

/**
 * The Roster grid. It draws again only when one of its props or the context values it reads (the board's words, the
 * drag, the extension's marks, fit and kinds) is another; the board keeps those the same while they hold
 * (SchedulerSurface, steadyBoard.ts), so a render that changed something else (a dialog, a menu, a panel) skips it.
 */
export const ChronaRoster = React.memo(function ChronaRoster(props: ChronaRosterProps): JSX.Element {
  const strings = useSchedulerStrings();
  const drag = useDragController();
  // A host that opens a resource's record from its name: the name takes focus. Every other host: as before.
  const nameOpens = useResourceOpens();
  const extension = useBoardExtension();
  const shiftMarkOf = useShiftMarks();
  const kindOf = useOpenShiftKind();
  const board = React.useMemo(
    () => ({
      drag,
      fit: extension?.fit,
      kindOf,
      nameOpens,
      // A mark after a person's name, such as a scenario's glyph with its reason.
      personMark: extension?.personMark,
      shiftMarkOf,
      strings,
      takesBlockedChanges: extension?.takesBlockedChanges,
    }),
    [drag, extension?.fit, extension?.personMark, extension?.takesBlockedChanges, kindOf, nameOpens, shiftMarkOf, strings],
  );
  return <RosterGrid {...props} board={board} />;
});

/** The marks a day cell says in its own tooltip: a break's and a not-available time's, whose strips are narrow. */
const saidByCell = (mark: { readonly kind: string }): boolean => mark.kind.startsWith("break") || mark.kind === "notAvailable";

const RosterGrid = React.memo(function RosterGrid(props: RosterGridProps): JSX.Element {
  const {
    changesOnly = false,
    editable = true,
    events,
    extension,
    hourFormat,
    onCellCreate,
    onEventChange,
    onEventClick,
    selectedIds,
    onEventOpen,
    openEvents,
    openResourceId,
    resources,
    showWeekends = true,
    statusColorRules,
    takesWorkListDrops = false,
    snapMinutes,
    minutesLength,
    dayStartMinutes,
    today,
    panelDay,
    onDragAim,
    validateChange,
    window,
  } = props;
  const { drag, fit, kindOf, nameOpens, personMark, shiftMarkOf, strings, takesBlockedChanges } = props.board;
  const chipStyle = props.extension?.chip;
  // The days, the rows and the open row, made again only when the window, the shifts or the people are other ones
  // (rosterLayout.ts RosterLayoutMemo): a hover, a focus or a drag step draws from the same layout.
  const names = React.useMemo(() => dateNamesFrom(strings), [strings]);
  const layoutMemo = React.useRef<RosterLayoutMemo | undefined>(undefined);
  layoutMemo.current ??= new RosterLayoutMemo();
  // The review marks each change with a ring and a dot, and Hold to
  // compare shows where it was, so the grid shows no ghosts.
  const { days, openCells, rows, shownEvents } = layoutMemo.current.of({ events, names, openEvents, resources, showWeekends, window });
  const extensionGroups = extension?.groups;
  const groups = React.useMemo(
    () => extensionGroups?.({ days, events: shownEvents, openEvents: openEvents ?? [], resources }),
    [days, extensionGroups, openEvents, resources, shownEvents],
  );
  const stats = extension?.columns;
  const [hover, setHover] = React.useState<CellHover | undefined>();
  const restingCheck = React.useMemo(() => createRestingCheck(), []);
  // The host's ear for the target aimed at, read when it is told: a new function from the host restarts no drag.
  const onDragAimRef = React.useRef(onDragAim);
  onDragAimRef.current = onDragAim;
  // The check that waits runs the rules as they are when it runs, not as they were when the cell was aimed at.
  const validateChangeRef = React.useRef(validateChange);
  validateChangeRef.current = validateChange;
  React.useEffect(() => () => restingCheck.cancel(), [restingCheck]);
  // The host can check now what it could not (a verdict it gave as pending): the cell the pointer rests on is checked
  // again, so its outline says the real verdict without the pointer moving.
  React.useEffect(() => {
    restingCheck.again((verdict) => verdict.pending === true);
  }, [restingCheck, validateChange]);
  /*
   * The days checked for work with no time (gridTime.ts, fitsOfDay): one pass of a day's start times for each cell
   * the pointer rests on, kept by item, resource and day while the host's check is the same one (agent design, not
   * ruled). Another check from the host is other facts: the days are checked again. A day the host can't check yet is
   * not kept.
   */
  const dayFits = React.useRef<{ readonly check: typeof validateChange; readonly fits: Map<string, DayFit> } | undefined>(undefined);
  const dayFitOf = (event: SchedulerUiEvent, day: Date, resourceId: string): DayFit => {
    const check = validateChangeRef.current;
    const before = dayFits.current;
    const checked = before !== undefined && before.check === check ? before : { check, fits: new Map<string, DayFit>() };
    dayFits.current = checked;
    const key = `${event.id}|${resourceId}|${day.getTime()}`;
    const held = checked.fits.get(key);
    if (held) {
      return held;
    }
    if (snapMinutes === undefined) {
      // The day's times are the board's snap apart (as the dialog offers them): no step stands in for it.
      throw new Error("ChronaRoster: work with no time needs snapMinutes");
    }
    const length = itemLengthMinutes(event);
    const fit = fitsOfDay(snapMinutes, (minutes) => check?.(event, gridTimeResult(day, minutes, length, resourceId)) ?? allowVerdict, dayStartMinutes);
    // A day the host can't check yet, or couldn't check, is asked again: only an answer is kept.
    if (!fit.pending && fit.failed === undefined) {
      checked.fits.set(key, fit);
    }
    return fit;
  };
  /**
   * A checked day as a cell's verdict: not checked yet, some time fits, or none does, with the day's reasons in one
   * line. On a host that takes blocked changes (gridTime.ts, dayAnswer "hostDecides"; agent design, not ruled) a day
   * no time fits on is a warning with the same reasons, not a refusal: the drop asks for the start and the host decides.
   */
  const dayVerdict = (fit: DayFit): ChangeVerdict => {
    if (fit.pending) {
      return { kind: "block", pending: true };
    }
    const inLine = (reasons: readonly string[]): string => reasons.reduce((said, reason) => (said === "" ? reason : formatString(strings.gridTimeReasons, { reason, reasons: said })), "");
    if (fit.failed !== undefined) {
      // The check failed: the cell is refused with what failed, never with "no time fits".
      const line = inLine(fit.failed);
      return { kind: "block", ...(line === "" ? {} : { reason: line, reasons: fit.failed }), unchecked: true };
    }
    if (fit.first !== undefined) {
      return allowVerdict;
    }
    const reasons = fit.reasons ?? [];
    const line = inLine(reasons);
    return {
      kind: dayAnswer(fit, takesBlockedChanges) === "hostDecides" ? "warn" : "block",
      reason: line === "" ? strings.gridTimeNoFit : formatString(strings.gridTimeNoFitReason, { reason: line }),
      ...(reasons.length > 0 ? { reasons } : {}),
    };
  };
  // No cell is aimed at: nothing waits to be checked and no verdict is remembered.
  const clearHover = (): void => {
    restingCheck.cancel(() => onDragAimRef.current?.(undefined));
    setHover(undefined);
  };
  const [focusAt, setFocusAt] = React.useState<RosterFocus | undefined>();
  const tableRef = React.useRef<HTMLTableElement | null>(null);
  const hintId = React.useRef(`chrona-roster-hint-${(nextRosterId += 1)}`).current;
  const effectiveToday = today ?? new Date();
  const todayDayIndex = days.findIndex((day) =>
    isSameDay(day.start, effectiveToday),
  );

  /*
   * Every picked stat shows after the last day. When the period is
   * wider than the board, the stats stay at its right edge and the days
   * scroll under them: each cell is pinned by the stats to its right
   * (see styles.css). A stat column is a day wide, or wider when its
   * header would not fit in two lines, as a word does not wrap
   * ("Überstunden", "Max. dagen op rij"), or its total would not: a
   * total is the widest
   * figure in its column, as a sum is at least any of its parts
   * ("145.030 AU$"). Both are measured in their own fonts once they
   * render, and again when they change.
   */
  const shownStats = stats ?? [];
  const headRef = React.useRef<HTMLTableRowElement | null>(null);
  const footRef = React.useRef<HTMLTableRowElement | null>(null);
  const [statWidths, setStatWidths] = React.useState<readonly number[]>([]);
  React.useLayoutEffect(() => {
    const heads = headRef.current?.querySelectorAll<HTMLElement>("th.chrona-sched__roster-stat");
    const feet = footRef.current?.querySelectorAll<HTMLElement>("td.chrona-sched__roster-stat");
    const context =
      typeof document === "undefined" ? null : document.createElement("canvas").getContext?.("2d") ?? null;
    const fits = (cell: HTMLElement | undefined, header: boolean): number => {
      if (!cell || !context) {
        return 0;
      }
      const style = getComputedStyle(cell);
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const text = (cell.textContent ?? "").trim();
      const width = (part: string): number => context.measureText(part).width;
      const words = text.split(/\s+/);
      const widest = header
        ? Math.max(
            // A header word gets 4 px more each side, so it does not touch the lines.
            Math.max(0, ...words.map(width)) + 8,
            // Two lines at most: the narrowest break of the words into a first and a second line.
            words.length > 1
              ? Math.min(...words.slice(1).map((_word, index) =>
                  Math.max(width(words.slice(0, index + 1).join(" ")), width(words.slice(index + 1).join(" ")))))
              : 0,
          )
        : width(text);
      const room =
        parseFloat(style.paddingLeft) +
        parseFloat(style.paddingRight) +
        parseFloat(style.borderLeftWidth) +
        parseFloat(style.borderRightWidth);
      return Math.ceil(widest + room + 2);
    };
    const widths = [...(heads ?? [])].map((head, index): number =>
      Math.max(rosterDayWidthPx, fits(head, true), fits(feet?.[index], false)),
    );
    setStatWidths((previous) =>
      previous.length === widths.length && previous.every((width, index) => width === widths[index]) ? previous : widths,
    );
  });
  const statWidth = (index: number): number => statWidths[index] ?? rosterDayWidthPx;
  const statsWidth = shownStats.reduce((sum, _stat, index) => sum + statWidth(index), 0);
  const statCell = (index: number): { className: string; style: React.CSSProperties } => {
    let right = 0;
    for (let after = index + 1; after < shownStats.length; after += 1) {
      right += statWidth(after);
    }
    return {
      className: [
        "chrona-sched__roster-stat",
        index === 0 ? "chrona-sched__roster-stat--first" : "",
        shownStats[index]?.align === "end" ? "chrona-sched__roster-stat--end" : "",
      ]
        .filter(Boolean)
        .join(" "),
      style: {
        ["--chrona-roster-stat-right" as string]: `${right}px`,
        ["--chrona-roster-stat-width" as string]: `${statWidth(index)}px`,
      } as React.CSSProperties,
    };
  };
  const totals = extension?.totals;
  const totalValues = totals ? totals.values(shownStats.map((stat) => stat.id)) : {};

  // While days lie under the stats, the board marks it, and the divider casts a shadow.
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const markDaysUnder = React.useCallback((): void => {
    const root = rootRef.current;
    const firstStat = root?.querySelector("thead .chrona-sched__roster-stat--first");
    const lastDay = firstStat?.previousElementSibling;
    root?.classList.toggle(
      "chrona-sched__roster--days-under",
      Boolean(
        firstStat &&
          lastDay &&
          firstStat.getBoundingClientRect().left < lastDay.getBoundingClientRect().right - 1,
      ),
    );
  }, []);
  React.useLayoutEffect(() => {
    markDaysUnder();
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(markDaysUnder);
    observer.observe(root);
    return () => observer.disconnect();
  }, [days.length, markDaysUnder, shownStats.length]);

  // The open row is nobody: a move there cannot break a person's rule.
  const dropVerdict = (event: SchedulerUiEvent, result: DragResult): ChangeVerdict =>
    result.resourceId === openResourceId
      ? allowVerdict
      : (validateChange?.(event, result) ?? allowVerdict);

  // A drop on a cell: checked, refused where the board refuses it, else handed to the host to save (true).
  const dropOn = (event: SchedulerUiEvent, result: DragResult): boolean => {
    const verdict = dropVerdict(event, result);
    if (refusesChange(verdict, takesBlockedChanges)) {
      return false;
    }
    // Nothing moves: the same day and person, or an open shift back on the open row.
    if (
      result.start.getTime() === event.start.getTime() &&
      (result.resourceId === event.resourceId ||
        (result.resourceId === openResourceId &&
          event.status === "needsCover"))
    ) {
      return false;
    }
    onEventChange?.({ event, result, verdict });
    return Boolean(onEventChange);
  };
  /** Where a cell's line sits (its drop's reason, or that the drop asks for a time): over or under the cell, from its start or its end. */
  const labelPlaceOf = (dayIndex: number, resourceId: string, text: string | undefined): { readonly labelAbove: boolean; readonly labelEnd: boolean } => {
    const root = rootRef.current;
    const view = root?.getBoundingClientRect();
    const box = [...(root?.querySelectorAll<HTMLElement>("td[data-cell-day-index]") ?? [])]
      .find((element) => element.dataset["cellDayIndex"] === String(dayIndex) && element.dataset["cellResourceId"] === resourceId)
      ?.getBoundingClientRect();
    const labelEnd = view && box ? box.left + box.width / 2 > view.left + view.width / 2 : false;
    /*
     * A host that takes work-list drops (ui-gate round 5, finding 4): the label's band under the cell and over it, by
     * its rough width (12px text, its padding) from the cell's start or end, and whether a chip or mark of another cell
     * lies in it.
     */
    const covers = ((): { above: boolean; below: boolean } | undefined => {
      if (!takesWorkListDrops || !root || !box || !text) {
        return undefined;
      }
      const width = text.length * ROSTER_LABEL_CHAR_PX + 18;
      const left = labelEnd ? box.right - width : box.left;
      const work = [...root.querySelectorAll<HTMLElement>("td[data-cell-day-index] [data-event-id], td[data-cell-day-index] [data-roster-mark]")]
        .map((element) => ({ cell: element.closest("td"), rect: element.getBoundingClientRect() }))
        .filter((one) => one.cell?.dataset["cellDayIndex"] !== String(dayIndex) || one.cell?.dataset["cellResourceId"] !== resourceId);
      const lies = (top: number): boolean =>
        work.some(({ rect }) => rect.width > 0 && rect.left < left + width && rect.right > left && rect.top < top + ROSTER_LABEL_PX && rect.bottom > top);
      // The sticky day header counts as covered above: a label over the first row would hide the day it names.
      const headBottom = headRef.current?.getBoundingClientRect().bottom ?? -Infinity;
      const aboveTop = box.top - 2 - ROSTER_LABEL_PX;
      return { above: lies(aboveTop) || aboveTop < headBottom, below: lies(box.bottom + 2) };
    })();
    const labelAbove = view && box && root ? rosterLabelAbove(rosterNearFoot(box.bottom, view.bottom, shownBand(root).bottom), covers) : false;
    return { labelAbove, labelEnd };
  };
  /*
   * A cell aimed at. The rules are asked once the pointer has rested on it (interactions.ts, RestingCheck): until then
   * the cell shows the neutral outline with no mark, no reason and no other cell hatched, and a drop checks its own
   * cell. Then: its verdict, who the work does not fit that day, and where its reason line goes.
   */
  const hoverOn = (event: SchedulerUiEvent, cell: { dayIndex: number; resourceId: string }, dayDelta: number): void => {
    const day = days[cell.dayIndex];
    if (day && asksStartTime(event) && cell.resourceId !== openResourceId) {
      /*
       * Work with no time yet: the drop asks for its start (GridTimeDialog), so the cell is checked as a day, once the
       * pointer has rested on it as for any target (Matt 2026-12-10: "yes mark it and with the reason"; the how is
       * agent design, not ruled). Some time of the day fits: the neutral outline and a line saying the drop asks. No
       * time fits: the refused cell with the day's reasons, and the drop is not taken; on a host that takes blocked
       * changes (BoardExtension.takesBlockedChanges; agent design, not ruled) the cell warns with the same reasons, is
       * not hatched, and the drop is taken. Until the day is checked, and
       * while the host can't check: the outline of a cell not checked yet. Its placeholder's time of day is never
       * read. The host hears the row aimed at, then the day's verdict.
       */
      const result = gridTimeResult(day.start, 0, itemLengthMinutes(event), cell.resourceId);
      const rested = restingCheck.aim(
        `${event.id}|${cell.dayIndex}|${cell.resourceId}|day`,
        () => dayVerdict(dayFitOf(event, day.start, cell.resourceId)),
        (checked) => {
          if (checked.pending) {
            return;
          }
          onDragAimRef.current?.({ event, result, verdict: checked });
          // A day with a time that fits says the drop asks; a day with none says its reasons, as a refusal or as a warning.
          const asks = checked.kind === "allow";
          setHover({
            ...(asks ? { asks: true as const } : { verdict: checked }),
            dayIndex: cell.dayIndex,
            ...labelPlaceOf(cell.dayIndex, cell.resourceId, asks ? strings.gridTimeDropHint : checked.reason),
            ...(!asks && checked.unchecked !== true && checked.reasons && checked.reasons.length > 0 ? { dayReasons: checked.reasons } : {}),
            ...(checked.unchecked === true ? { dayFailed: checked.reasons ?? [] } : {}),
            // A day no time fits on hatches, as a row the work does not fit; a day that could not be checked does not,
            // nor does a day the host decides on (a warning).
            misfits: checked.kind !== "block" || checked.unchecked === true ? NO_MISFITS : new Set([cell.resourceId]),
            resourceId: cell.resourceId,
          });
        },
        () => onDragAimRef.current?.({ event, result }),
      );
      if (rested) {
        return;
      }
      setHover((held) =>
        held && held.verdict === undefined && held.asks === undefined && held.dayIndex === cell.dayIndex && held.resourceId === cell.resourceId
          ? held
          : { dayIndex: cell.dayIndex, labelAbove: false, labelEnd: false, misfits: NO_MISFITS, resourceId: cell.resourceId },
      );
      return;
    }
    const result = computeCellDropResult(event, dayDelta, cell.resourceId);
    const key = dragTargetKey(result, `${event.id}|${cell.dayIndex}`);
    const rested = restingCheck.aim(
      key,
      // The open row is nobody, as at the drop (dropVerdict).
      () => (result.resourceId === openResourceId ? allowVerdict : (validateChangeRef.current?.(event, result) ?? allowVerdict)),
      // The host can't check yet (ChangeVerdict.pending): the cell stays as one that is not checked, until it can.
      (checked) => (checked.pending ? undefined : hoverChecked(event, cell, dayDelta, result, checked)),
      () => onDragAimRef.current?.({ event, result }),
    );
    if (rested) {
      // The same cell, already checked and drawn (as not checked, while the host can't check yet).
      return;
    }
    const landsOn = days.findIndex((day) => isSameDay(day.start, result.start));
    // Who the work does not fit depends on the work and the day, not on the row: down one day the hatching stays.
    const misfitsFor = `${event.id}|${dayDelta}`;
    const dayIndex = landsOn >= 0 ? landsOn : cell.dayIndex;
    setHover((held) => {
      const misfits = held && held.misfitsFor === misfitsFor ? held.misfits : NO_MISFITS;
      // A move inside the same cell, still not checked, draws nothing again.
      if (held && held.verdict === undefined && held.dayIndex === dayIndex && held.resourceId === cell.resourceId && held.misfits === misfits) {
        return held;
      }
      return {
        dayIndex,
        labelAbove: false,
        labelEnd: false,
        misfits,
        ...(held && held.misfitsFor === misfitsFor ? { misfitsFor } : {}),
        resourceId: cell.resourceId,
      };
    });
  };
  const hoverChecked = (event: SchedulerUiEvent, cell: { dayIndex: number; resourceId: string }, dayDelta: number, result: DragResult, verdict: ChangeVerdict): void => {
    // Who the shift does not fit on that day, judged as the Timeline judges its rows.
    const misfits = new Set(
      fit
        ? resources
            .filter((resource) => {
              const moved = computeCellDropResult(event, dayDelta, resource.id);
              return fit.missing(resource, { ...event, end: moved.end, resourceId: resource.id, start: moved.start }).length > 0;
            })
            .map((resource) => resource.id)
        : [],
    );
    // The cell the work would land in: the drop's own day on the row aimed at (an item that keeps its time stays on its
    // day wherever the pointer is), else the cell under the pointer when that day is not shown.
    const landsOn = days.findIndex((day) => isSameDay(day.start, result.start));
    const dayIndex = landsOn >= 0 ? landsOn : cell.dayIndex;
    const { labelAbove, labelEnd } = labelPlaceOf(dayIndex, cell.resourceId, verdict.reason);
    setHover({ dayIndex, labelAbove, labelEnd, misfits, misfitsFor: `${event.id}|${dayDelta}`, resourceId: cell.resourceId, verdict });
  };
  const cellDrag = useCellDrag({
    onDrop: (dragged, cell) => dropOn(dragged.event, computeCellDropResult(dragged.event, cell.dayIndex - dragged.originDayIndex, cell.resourceId)),
    onHover: (dragged, cell) => {
      if (!cell) {
        clearHover();
        return;
      }
      hoverOn(dragged.event, cell, cell.dayIndex - dragged.originDayIndex);
    },
  });

  /*
   * A drop from the work list (takesWorkListDrops): the side list starts the board's drag session; the grid marks the
   * cell under the pointer as it marks its own drags, and takes the drop at pointer-up, on the cell's day.
   */
  const workListItem = takesWorkListDrops && drag.session?.kind === "assign" ? drag.session.sourceEvent : undefined;
  const dayDeltaTo = (event: SchedulerUiEvent, dayIndex: number): number | undefined => {
    const day = days[dayIndex];
    return day ? calendarDaysBetween(event.start, day.start) : undefined;
  };
  /*
   * ui-gate round 5, finding 6 (takesWorkListDrops only): in a period wider than the grid (Month), a work-list item's
   * day is brought into view as its drag starts, and the item saved from it once it shows: into the part of the grid
   * the names, the day headers, the stats and the totals do not cover (the root's scroll-padding), the root alone.
   */
  const reveal = (element: Element | null | undefined, axes: { readonly across: boolean; readonly down: boolean; readonly leadIn?: boolean }): void => {
    const root = rootRef.current;
    if (!root || !element) {
      return;
    }
    const view = root.getBoundingClientRect();
    const box = element.getBoundingClientRect();
    const style = getComputedStyle(root);
    // "auto" scroll-padding is none: nothing sticks over that edge.
    const padding = (value: string): number => (value === "auto" ? 0 : parseFloat(value));
    if (axes.across) {
      const start = box.left - view.left - root.clientLeft + root.scrollLeft;
      root.scrollLeft = revealScroll({
        end: start + box.width,
        max: root.scrollWidth - root.clientWidth,
        padEnd: padding(style.scrollPaddingRight),
        padStart: padding(style.scrollPaddingLeft),
        // One day column of room beside a revealed day, as the list click leaves (ui-gate round 5, finding 5).
        ...(axes.leadIn === true ? { lead: box.width } : {}),
        scroll: root.scrollLeft,
        size: root.clientWidth,
        start,
      });
    }
    if (axes.down) {
      const start = box.top - view.top - root.clientTop + root.scrollTop;
      root.scrollTop = revealScroll({
        end: start + box.height,
        max: root.scrollHeight - root.clientHeight,
        padEnd: padding(style.scrollPaddingBottom),
        padStart: padding(style.scrollPaddingTop),
        scroll: root.scrollTop,
        size: root.clientHeight,
        start,
      });
    }
  };
  // The work-list item handed to the host to save: its chip is brought into view when it shows.
  const savedFromList = React.useRef<string | undefined>(undefined);
  // The drop that waits for its start time: the item, and the cell it was dropped on.
  const [timeAsk, setTimeAsk] = React.useState<{ readonly day: (typeof days)[number]; readonly event: SchedulerUiEvent; readonly resource: SchedulerResource } | undefined>();
  if (takesWorkListDrops && snapMinutes === undefined) {
    // The time dialog offers its times in steps of the board's snap: a host that takes work-list drops gives it.
    throw new Error("ChronaRoster: takesWorkListDrops needs snapMinutes");
  }
  const asksTimeOn = (event: SchedulerUiEvent, cell: { dayIndex: number; resourceId: string }): boolean =>
    asksStartTime(event) && cell.resourceId !== openResourceId && days[cell.dayIndex] !== undefined && resources.some((resource) => resource.id === cell.resourceId);
  const latest = React.useRef({ asksTimeOn, dayDeltaTo, dayFitOf, days, dropOn, hoverOn, resources, takesBlockedChanges });
  latest.current = { asksTimeOn, dayDeltaTo, dayFitOf, days, dropOn, hoverOn, resources, takesBlockedChanges };
  React.useEffect(() => {
    if (!takesWorkListDrops) {
      return;
    }
    drag.registerUpHandler((upEvent, session) => {
      clearHover();
      const event = session.kind === "assign" ? session.sourceEvent : undefined;
      const cell = cellAtPoint(upEvent.clientX, upEvent.clientY);
      // Work with no time on a resource's cell: nothing is saved by the drop. The grid asks for the start (GridTimeDialog).
      if (event && cell && latest.current.asksTimeOn(event, cell)) {
        const day = latest.current.days[cell.dayIndex];
        const resource = latest.current.resources.find((one) => one.id === cell.resourceId);
        // The drop checks its own cell, as every drop does: a day no time fits on takes no drop, and no dialog opens,
        // unless the host takes blocked changes and decides itself (gridTime.ts, dayTakesDrop; agent design, not ruled):
        // then the dialog opens, says the day's reasons and takes a typed time.
        // A day the host can't check yet opens the dialog, which waits for the check and says what it finds, or what
        // failed with Try again. A day whose check has failed takes no drop: its cell says what failed.
        if (day && resource) {
          if (dayTakesDrop(latest.current.dayFitOf(event, day.start, resource.id), latest.current.takesBlockedChanges)) {
            setTimeAsk({ day, event, resource });
          }
        }
        return;
      }
      const dayDelta = event && cell ? latest.current.dayDeltaTo(event, cell.dayIndex) : undefined;
      if (event && cell && dayDelta !== undefined && latest.current.dropOn(event, computeCellDropResult(event, dayDelta, cell.resourceId))) {
        savedFromList.current = event.id;
      }
    });
  });
  // A dated item's day off the grid's view: its column scrolls in as the drag starts.
  const workListDay = workListItem && workListItem.undated !== true ? days.findIndex((day) => isSameDay(day.start, workListItem.start)) : -1;
  React.useLayoutEffect(() => {
    if (!workListItem) {
      return;
    }
    savedFromList.current = undefined;
    if (workListDay >= 0) {
      // The header row's first cell is the names' column; each day's header follows.
      reveal(headRef.current?.children[workListDay + 1], { across: true, down: false, leadIn: true });
    }
    // Once per drag: the item and its day are what start it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workListItem?.id, workListDay]);
  React.useLayoutEffect(() => {
    const id = savedFromList.current;
    if (id === undefined) {
      return;
    }
    const chip = [...(rootRef.current?.querySelectorAll<HTMLElement>("[data-event-id]") ?? [])].find((element) => element.dataset["eventId"] === id);
    if (chip) {
      savedFromList.current = undefined;
      reveal(chip, { across: true, down: true });
    }
  });
  React.useEffect(() => {
    if (!workListItem) {
      return undefined;
    }
    const move = (moveEvent: PointerEvent): void => {
      const cell = cellAtPoint(moveEvent.clientX, moveEvent.clientY);
      const dayDelta = cell ? latest.current.dayDeltaTo(workListItem, cell.dayIndex) : undefined;
      if (!cell || dayDelta === undefined) {
        clearHover();
        return;
      }
      latest.current.hoverOn(workListItem, cell, dayDelta);
    };
    const key = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === "Escape") {
        drag.end();
        clearHover();
      }
    };
    document.addEventListener("pointermove", move);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointermove", move);
      document.removeEventListener("keydown", key);
      clearHover();
    };
  }, [drag, workListItem]);

  const renderChip = (event: SchedulerUiEvent, dayIndex: number, stop: RosterFocus): JSX.Element => {
    const color = resolveEventColor(event, statusColorRules);
    // Text that reads on the maker's colour in any theme.
    const ink = textOnEventColor(event, color);
    const shiftMark = shiftMarkOf(event);
    const chipMarks = (
      <>
        <ShiftMarkGlyph mark={shiftMark} place="lead" />
        {showsPin(event) ? <PinGlyph /> : null}
        {event.flag ? <FlagGlyph title={flagReasonText(strings, event.flag)} /> : null}
        <span className="chrona-sched__chip-code">{chipCode(event)}</span>
        {event.night ? <NightGlyph size={10} title={strings.nightShift} /> : null}
        <ShiftMarkGlyph mark={shiftMark} place="trail" />
      </>
    );
    return (
      <button
        aria-label={`${event.title}, ${formatTimeRange(event, hourFormat)}${event.night ? `, ${strings.nightShift}` : ""}${shiftMark ? `, ${shiftMark.label}` : ""}`}
        data-event-id={event.id}
        data-grid-chip={stop.chip}
        className={[
          "chrona-sched__chip",
          "chrona-sched__chip--compact",
          chipStyle?.className ?? "",
          color ? "chrona-sched__chip--colored" : "",
          openShiftClass(event, "chip", kindOf),
          event.flag ? "chrona-sched__chip--flagged" : "",
          selectedIds?.has(event.id) ? "chrona-sched__chip--selected" : "",
          cellDrag.draggingEventId === event.id ? "chrona-sched__chip--dragging" : "",
          editable ? "chrona-sched__bar--editable" : "",
          event.review === "proposed" ? "chrona-sched__chip--proposed" : "",
          // A pin and a moon: tighter spacing keeps the start hour whole in a day column.
          event.night && showsPin(event) ? "chrona-sched__chip--dense" : "",
          changesOnly && event.review !== "proposed" ? "chrona-sched__chip--dim" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        key={event.id}
        onClick={onEventClick ? () => onEventClick(event) : undefined}
        onPointerDown={
          editable && !isDragLocked(event)
            ? (downEvent) => cellDrag.begin(downEvent, { event, originDayIndex: dayIndex })
            : undefined
        }
        data-on-color={ink ? "" : undefined}
        data-tint={event.colorStyle === "tint" && color !== undefined ? "" : undefined}
        style={event.colorStyle === "tint" && color !== undefined ? tintFill(color) : { background: color, color: ink }}
        // The grid is one tab stop (the ARIA grid pattern): only its focused cell or shift is in the tab order.
        tabIndex={isActive(stop) ? 0 : -1}
        type="button"
      >
        {chipStyle ? (
          // An extension's chip: the code and its marks in a line of their own.
          <span className="chrona-sched__chip-line">{chipMarks}</span>
        ) : (
          chipMarks
        )}
        <span className="chrona-sched__chip-time">
          {chipStyle ? chipStyle.time(event.start, hourFormat) : chipStartTime(event.start, hourFormat)}
        </span>
      </button>
    );
  };

  /*
   * A shift dragged off a person drops into its own group's open row,
   * so only that row lights up under the pointer.
   */
  const draggedEvent = groups
    ? [...events, ...(openEvents ?? [])].find((event) => event.id === cellDrag.draggingEventId)
    : undefined;
  const draggingGroup = draggedEvent ? extension?.groupOf?.(draggedEvent) : undefined;

  /*
   * The rows of day cells, in the grid's order: each group's open row and its people, or, with no groups, the open row
   * and the people. The keyboard walks them; the headings, the Filled / needed rows and the totals are not among them.
   */
  const gridRows: GridRow[] = [];
  const groupGridRows: (readonly number[])[] = [];
  if (groups) {
    for (const group of groups) {
      const shows = rosterGroupRows(group, openEvents !== undefined);
      const members = new Set(group.resources.map((resource) => resource.id));
      const band = { ...(group.groups ? { groups: group.groups } : {}), ...(group.requiredTags ? { requiredTags: group.requiredTags } : {}) };
      const at: number[] = [];
      if (shows.open && openEvents) {
        at.push(gridRows.length);
        gridRows.push({ cells: layoutOpenRow(group.open, days), ...band, open: { key: `open-${group.id}`, lightsUp: draggingGroup === group.id } });
      }
      if (shows.people) {
        for (const row of rows.filter((one) => members.has(one.resource.id))) {
          at.push(gridRows.length);
          gridRows.push({ cells: row.cells, ...band, person: row });
        }
      }
      groupGridRows.push(at);
    }
  } else {
    if (openCells) {
      gridRows.push({ cells: openCells, open: { key: "open", lightsUp: true } });
    }
    for (const row of rows) {
      gridRows.push({ cells: row.cells, person: row });
    }
  }
  const chipCounts = gridRows.map((row) => row.cells.map((cell) => cell.length));

  /*
   * Roving focus: the cell or shift focused last is the grid's one tab stop, so Tab comes back to it; before any, today's
   * cell on the first row (else its first day). A stop the grid no longer has gives way to the nearest one it has.
   */
  const active = ((): RosterFocus | undefined => {
    if (chipCounts.length === 0 || days.length === 0) {
      return undefined;
    }
    const wanted = focusAt ?? { col: Math.max(0, todayDayIndex), row: 0 };
    const row = Math.min(wanted.row, chipCounts.length - 1);
    const col = Math.min(wanted.col, (chipCounts[row]?.length ?? 1) - 1);
    const count = chipCounts[row]?.[col] ?? 0;
    return wanted.chip !== undefined && count > 0 ? { chip: Math.min(wanted.chip, count - 1), col, row } : { col, row };
  })();
  const isActive = (stop: RosterFocus): boolean =>
    active !== undefined && active.row === stop.row && active.col === stop.col && active.chip === stop.chip;

  // A cell on a person's row, or on an open row when the host has a nobody, takes a new item.
  const cellOf = (row: number, col: number): RosterCell | undefined => {
    const grid = gridRows[row];
    const day = days[col];
    if (!grid || !day || !onCellCreate || (grid.person === undefined && openResourceId === undefined)) {
      return undefined;
    }
    return {
      day,
      ...(grid.groups ? { groups: grid.groups } : {}),
      ...(grid.requiredTags ? { requiredTags: grid.requiredTags } : {}),
      ...(grid.person ? { resource: grid.person.resource } : {}),
    };
  };
  const createIn = (row: number, col: number): void => {
    const cell = cellOf(row, col);
    if (cell && cellDrag.draggingEventId === undefined) {
      onCellCreate?.(cell);
    }
  };
  const focusStop = (stop: RosterFocus): void => {
    const cell = tableRef.current?.querySelector<HTMLElement>(`[data-grid-row="${stop.row}"][data-grid-col="${stop.col}"]`);
    const target = stop.chip === undefined ? cell : cell?.querySelector<HTMLElement>(`[data-grid-chip="${stop.chip}"]`);
    target?.focus();
    setFocusAt(stop);
  };
  const onGridFocus = (focusEvent: React.FocusEvent<HTMLTableElement>): void => {
    const stop = gridStopOf(focusEvent.target);
    if (stop) {
      setFocusAt((previous) =>
        previous && previous.row === stop.row && previous.col === stop.col && previous.chip === stop.chip ? previous : stop,
      );
    }
  };
  const onGridKeyDown = (keyEvent: React.KeyboardEvent<HTMLTableElement>): void => {
    if (keyEvent.altKey || keyEvent.shiftKey || keyEvent.defaultPrevented) {
      return;
    }
    const stop = gridStopOf(keyEvent.target);
    const target = keyEvent.target as HTMLElement;
    // Only the cell or the shift itself: a control inside a cell keeps its own keys.
    if (!stop || !(target.matches("[data-grid-row]") || target.matches("[data-grid-chip]"))) {
      return;
    }
    if (keyEvent.key === "Enter" && stop.chip === undefined) {
      keyEvent.preventDefault();
      createIn(stop.row, stop.col);
      return;
    }
    const shift = stop.chip === undefined ? undefined : gridRows[stop.row]?.cells[stop.col]?.[stop.chip];
    if (keyEvent.key === "Enter" && shift && onEventOpen) {
      keyEvent.preventDefault();
      onEventOpen(shift);
      return;
    }
    if (!GRID_KEYS.has(keyEvent.key)) {
      return;
    }
    keyEvent.preventDefault();
    const next = moveRosterFocus(stop, { ctrlKey: keyEvent.ctrlKey || keyEvent.metaKey, key: keyEvent.key }, chipCounts);
    if (next) {
      focusStop(next);
    }
  };

  // A day cell's own keyboard stop, and its way to a new item.
  const gridCell = (row: number, col: number): {
    readonly add: JSX.Element | null;
    /** The cell's class when it takes a new item: it tints on hover. */
    readonly className: string;
    readonly props: React.TdHTMLAttributes<HTMLTableCellElement> & { readonly "data-grid-col": number; readonly "data-grid-row": number };
  } => {
    const creates = cellOf(row, col) !== undefined;
    return {
      className: creates ? "chrona-sched__roster-cell--creates" : "",
      // Only in a day with no shifts, where it covers none; a day with shifts takes a double-click on its empty space, or Enter.
      add: creates && (chipCounts[row]?.[col] ?? 0) === 0 ? (
        // The mouse's way in, in the cell's corner on hover; the keyboard's is Enter on the cell.
        <span
          aria-hidden="true"
          className="chrona-sched__roster-add"
          data-testid="roster-add"
          onClick={(clickEvent) => {
            clickEvent.stopPropagation();
            createIn(row, col);
          }}
          title={strings.draftItem}
        >
          <Add16Regular />
        </span>
      ) : null,
      props: {
        "data-grid-col": col,
        "data-grid-row": row,
        ...(creates
          ? {
              onDoubleClick: (clickEvent: React.MouseEvent<HTMLTableCellElement>) => {
                // A double-click on a shift is the shift's.
                if (!(clickEvent.target as HTMLElement).closest("[data-event-id]")) {
                  createIn(row, col);
                }
              },
              // A double-click makes an item, so it selects no text.
              onMouseDown: (downEvent: React.MouseEvent<HTMLTableCellElement>) => {
                if (downEvent.detail > 1) {
                  downEvent.preventDefault();
                }
              },
            }
          : {}),
        tabIndex: isActive({ col, row }) ? 0 : -1,
      },
    };
  };

  const renderOpenRow = (
    cells: readonly (readonly SchedulerUiEvent[])[],
    key: string,
    lightsUp: boolean,
    gridRow: number,
  ): JSX.Element => (
    <tr
      className={
        // A day stacking more than three chips keeps the row's label at the top, by the first of them.
        cells.some((cell) => cell.length > 3)
          ? "chrona-sched__roster-open chrona-sched__roster-open--tall"
          : "chrona-sched__roster-open"
      }
      data-testid="roster-open-row"
      key={key}
    >
      <td className="chrona-sched__roster-resource" role="rowheader">
        <div className="chrona-sched__roster-name chrona-sched__roster-open-name">
          <Shifts20Regular />
          {strings.rosterOpenShifts}
        </div>
      </td>
      {cells.map((cell, dayIndex) => {
        const isHovered =
          lightsUp &&
          hover !== undefined &&
          openResourceId !== undefined &&
          hover.dayIndex === dayIndex &&
          hover.resourceId === openResourceId;
        const grid = gridCell(gridRow, dayIndex);
        return (
          <td
            {...grid.props}
            className={
              [isHovered ? `chrona-sched__cell-drop chrona-sched__cell-drop--${hover.verdict ? shownKind(hover.verdict, takesBlockedChanges) : "pending"}` : "", grid.className]
                .filter(Boolean)
                .join(" ") || undefined
            }
            data-cell-day-index={openResourceId === undefined ? undefined : dayIndex}
            data-cell-resource-id={openResourceId}
            key={days[dayIndex]?.start.getTime() ?? dayIndex}
          >
            {cell.map((event, chip) => renderChip(event, dayIndex, { chip, col: dayIndex, row: gridRow }))}
            {grid.add}
          </td>
        );
      })}
      {shownStats.map((stat, index) => (
        <td {...statCell(index)} key={stat.id} />
      ))}
    </tr>
  );

  // The name, then the extension's mark; a long name gives way, never the mark.
  const renderName = (resource: SchedulerResource): JSX.Element => {
    const mark = personMark?.(resource, { resources, window });
    return mark === undefined || mark === null || mark === false ? (
      <div className="chrona-sched__roster-name">{resource.name}</div>
    ) : (
      <div className="chrona-sched__roster-name chrona-sched__roster-name--marked">
        <span className="chrona-sched__roster-name-text">{resource.name}</span>
        {mark}
      </div>
    );
  };

  const renderPersonRow = (row: RosterRowLayout, gridRow: number): JSX.Element => {
    const statValues =
      shownStats.length > 0
        ? (extension?.columnValues?.(row.resource, shownStats.map((stat) => stat.id)) ?? {})
        : {};
    return (
      <tr key={row.resource.id}>
        <td className="chrona-sched__roster-resource" data-resource-id={row.resource.id} role="rowheader" {...resourceNameProps(nameOpens)}>
          {renderName(row.resource)}
          {extension?.personDetail?.(row.resource)}
        </td>
        {row.cells.map((cell, dayIndex) => {
          // The extension's marks: the person's day across the cell, behind the shifts.
          const day = days[dayIndex];
          const marks = (day ? (extension?.dayMarks?.(row.resource, day) ?? []) : []).flatMap((mark) => {
            const placement = rosterMarkPlacement(mark);
            return placement ? [{ ...mark, placement }] : [];
          });
          const isHovered =
            hover &&
            hover.dayIndex === dayIndex &&
            hover.resourceId === row.resource.id;
          const grid = gridCell(gridRow, dayIndex);
          return (
            <td
              {...grid.props}
              className={
                [
                  isHovered
                    ? `chrona-sched__cell-drop chrona-sched__cell-drop--${hover.asks ? "asks" : hover.verdict ? shownKind(hover.verdict, takesBlockedChanges) : "pending"}`
                    : "",
                  hover && hover.dayIndex === dayIndex && hover.misfits.has(row.resource.id)
                    ? "chrona-sched__roster-cell--mismatch"
                    : "",
                  dayIndex === todayDayIndex
                    ? "chrona-sched__roster-cell--today"
                    : "",
                  days[dayIndex]?.weekend
                    ? "chrona-sched__roster-cell--weekend"
                    : "",
                  marks.length > 0 ? "chrona-sched__roster-cell--marked" : "",
                  grid.className,
                ]
                  .filter(Boolean)
                  .join(" ") || undefined
              }
              data-cell-day-index={dayIndex}
              data-cell-resource-id={row.resource.id}
              key={days[dayIndex]?.start.getTime() ?? dayIndex}
              // The whole cell says a break's lines and a not-available time's (an extension's marks), not only its narrow strip.
              title={isHovered ? (hover.asks ? strings.gridTimeDropHint : hover.verdict?.reason) : marks.some(saidByCell) ? marks.filter(saidByCell).map((mark) => mark.label).join("\n") : undefined}
            >
              {marks.map((mark, index) => (
                <span
                  aria-hidden="true"
                  className={`chrona-sched__decoration chrona-sched__decoration--${mark.kind} chrona-sched__roster-mark${mark.from <= 0 && mark.to >= 1 ? "" : " chrona-sched__roster-mark--part"}`}
                  data-roster-mark={mark.kind}
                  key={`mark-${index}`}
                  style={mark.placement}
                  title={mark.label}
                />
              ))}
              {marks.length > 0 ? <span className="chrona-sched__sr-only">{marks.map((mark) => mark.label).join(", ")}</span> : null}
              {cell.length === 0 && marks.some((mark) => mark.caption) ? (
                <span aria-hidden="true" className="chrona-sched__roster-mark-caption">
                  {marks.find((mark) => mark.caption)?.caption}
                </span>
              ) : null}
              {cell.map((event, chip) => renderChip(event, dayIndex, { chip, col: dayIndex, row: gridRow }))}
              {grid.add}
              {isHovered && (hover.asks || hover.verdict?.reason || hover.dayFailed) ? (
                // The drop's reason on the cell it is aimed at, as the timeline's label says it (ui-gate round 3, finding 5);
                // for work with no time yet, that the drop asks for its start.
                <span
                  className={[
                    "chrona-sched__roster-drop-label",
                    `chrona-sched__roster-drop-label--${hover.asks ? "asks" : hover.verdict ? shownKind(hover.verdict, takesBlockedChanges) : "pending"}`,
                    hover.labelEnd ? "chrona-sched__roster-drop-label--end" : "",
                    hover.labelAbove ? "chrona-sched__roster-drop-label--above" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  data-testid="roster-drop-label"
                  role="status"
                >
                  {hover.asks ? (
                    strings.gridTimeDropHint
                  ) : hover.dayFailed ? (
                    <>
                      <span className="chrona-sched__roster-drop-label-line">{strings.gridTimeCheckFailed}</span>
                      {hover.dayFailed.map((cause) => (
                        <span className="chrona-sched__roster-drop-label-line chrona-sched__roster-drop-label-reason" key={cause}>
                          {cause}
                        </span>
                      ))}
                    </>
                  ) : hover.dayReasons ? (
                    <>
                      <span className="chrona-sched__roster-drop-label-line">{strings.gridTimeNoFit}</span>
                      {hover.dayReasons.map((reason) => (
                        <span className="chrona-sched__roster-drop-label-line chrona-sched__roster-drop-label-reason" key={reason}>
                          {reason}
                        </span>
                      ))}
                    </>
                  ) : (
                    hover.verdict?.reason
                  )}
                </span>
              ) : null}
            </td>
          );
        })}
        {shownStats.map((stat, index) => (
          <td {...statCell(index)} key={stat.id}>
            {statValues[stat.id]}
          </td>
        ))}
      </tr>
    );
  };

  // A group's heading, its open shifts, its people, then its footer.
  const renderGridRow = (index: number): JSX.Element | null => {
    const grid = gridRows[index];
    if (grid?.open) {
      return renderOpenRow(grid.cells, grid.open.key, grid.open.lightsUp, index);
    }
    return grid?.person ? renderPersonRow(grid.person, index) : null;
  };

  const renderGroup = (group: RosterGroup, groupIndex: number): JSX.Element => {
    return (
      <React.Fragment key={`group-${group.id}`}>
        <tr
          className={group.collapsed ? "chrona-sched__roster-group chrona-sched__roster-group--collapsed" : "chrona-sched__roster-group"}
          data-group-id={group.id}
          data-level={group.level ?? 1}
          data-testid="roster-group"
        >
          <td className="chrona-sched__roster-resource">{group.header ? group.header.resource : group.heading}</td>
          <td colSpan={days.length + shownStats.length}>{group.header?.days}</td>
        </tr>
        {(groupGridRows[groupIndex] ?? []).map(renderGridRow)}
        {group.footer ? (
          <tr className="chrona-sched__roster-need" data-testid="roster-need-row">
            <td className="chrona-sched__roster-resource">
              <div className="chrona-sched__roster-need-label">{group.footer.label}</div>
            </td>
            {group.footer.cells.map((cell, dayIndex) => (
              <td key={days[dayIndex]?.start.getTime() ?? dayIndex}>{cell}</td>
            ))}
            {shownStats.map((stat, index) => (
              <td {...statCell(index)} key={stat.id} />
            ))}
          </tr>
        ) : null}
      </React.Fragment>
    );
  };

  // The day header: the people column, a column per day, then the stats.
  const headRow = (
    <tr ref={headRef}>
      <th className="chrona-sched__roster-resource">
        {strings.resourceHeader}
        {groups ? extension?.groupsHeader : null}
      </th>
      {days.map((day, dayIndex) => (
        <th
          className={
            [
              dayIndex === todayDayIndex
                ? "chrona-sched__roster-day--today"
                : "",
              day.weekend ? "chrona-sched__roster-day--weekend" : "",
            ]
              .filter(Boolean)
              .join(" ") || undefined
          }
          key={day.start.getTime()}
        >
          {panelDay ? (
            // The cell stays the column's header; the button is inside it.
            <span
              className={isSameDay(day.start, panelDay.marked) ? "chrona-sched__day-pick chrona-sched__day-pick--marked" : "chrona-sched__day-pick"}
              {...dayPickProps(panelDay, day.start)}
            >
              <span className="chrona-sched__roster-dow">
                {isSameDay(day.start, panelDay.marked) ? <Location12Filled aria-hidden="true" className="chrona-sched__day-pick-pin" /> : null}
                {day.weekday}
              </span>{" "}
              {day.date}
            </span>
          ) : (
            <React.Fragment>
              {/* The space keeps "Mon 17 Aug" as the header's text. */}
              <span className="chrona-sched__roster-dow">{day.weekday}</span> {day.date}
            </React.Fragment>
          )}
        </th>
      ))}
      {shownStats.map((stat, index) => (
        <th {...statCell(index)} key={stat.id} title={stat.title}>
          {stat.label}
        </th>
      ))}
    </tr>
  );
  // The day count and the stats' width size the fixed-layout table (see styles.css).
  const tableStyle = {
    ["--chrona-roster-columns" as string]: days.length,
    ["--chrona-roster-stats-width" as string]: `${statsWidth}px`,
  } as React.CSSProperties;

  // Open shifts on the grid's days fill the open row, so a grid with no people is empty only without them. It keeps its
  // day header over the message, as the timeline does, so the planner still sees which days the board is on.
  if (resources.length === 0 && !(openCells ?? []).some((cell) => cell.length > 0)) {
    return (
      <div className="chrona-sched__roster">
        {/* The header and the message share one width, so the message sits under the days it belongs to. */}
        <div className="chrona-sched__roster-empty" style={tableStyle}>
          <table className="chrona-sched__roster-table" style={tableStyle}>
            <thead>{headRow}</thead>
          </table>
          <div className="chrona-sched__empty">
            <span>{strings.emptyResources}</span>
            {props.emptyAction}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      // While a shift is dragged, no cell offers a new one.
      className={cellDrag.draggingEventId || workListItem ? "chrona-sched__roster chrona-sched__roster--dragging" : "chrona-sched__roster"}
      onScroll={shownStats.length > 0 ? markDaysUnder : undefined}
      ref={rootRef}
      // The stats' width and the totals row, so a focused chip scrolls clear of them (see styles.css).
      style={
        {
          ["--chrona-roster-foot" as string]: totals ? "37px" : "0px",
          ["--chrona-roster-stats-width" as string]: `${statsWidth}px`,
        } as React.CSSProperties
      }
    >
      <table
        aria-describedby={onCellCreate ? hintId : undefined}
        className="chrona-sched__roster-table"
        onFocus={onGridFocus}
        onKeyDown={onGridKeyDown}
        ref={tableRef}
        // The ARIA grid pattern: one tab stop, the arrow keys move between the days and their shifts.
        role="grid"
        style={tableStyle}
      >
        <thead>{headRow}</thead>
        <tbody>
          {groups ? (
            groups.map(renderGroup)
          ) : (
            gridRows.map((_row, index) => renderGridRow(index))
          )}
        </tbody>
        {totals ? (
          <tfoot>
            <tr className="chrona-sched__roster-totals" data-testid="roster-totals" ref={footRef}>
              <td className="chrona-sched__roster-resource">
                <div className="chrona-sched__roster-name">{totals.label}</div>
              </td>
              <td className="chrona-sched__roster-totals-note" colSpan={days.length}>
                {totals.note ? <span className="chrona-sched__roster-totals-text">{totals.note}</span> : null}
              </td>
              {shownStats.map((stat, index) => (
                <td {...statCell(index)} key={stat.id}>
                  {totalValues[stat.id]}
                </td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
      {onCellCreate ? (
        <span className="chrona-sched__sr-only" id={hintId}>
          {strings.rosterCreateHint}
        </span>
      ) : null}
      {timeAsk && snapMinutes !== undefined ? (
        <GridTimeDialog
          day={timeAsk.day.start}
          dayLabel={timeAsk.day.label}
          event={timeAsk.event}
          hourFormat={hourFormat}
          lengthText={formatHoursMinutes(itemLengthMinutes(timeAsk.event), minutesLength === undefined ? strings : { ...strings, hoverMinutes: minutesLength })}
          onApply={(result) => {
            // The same drop a cell takes: checked again, then handed to the host to save; its chip is brought into view.
            if (dropOn(timeAsk.event, result)) {
              savedFromList.current = timeAsk.event.id;
              setTimeAsk(undefined);
            }
          }}
          onClose={() => setTimeAsk(undefined)}
          resource={timeAsk.resource}
          snapMinutes={snapMinutes}
          {...(dayStartMinutes === undefined ? {} : { dayStartMinutes })}
          {...(takesBlockedChanges === undefined ? {} : { takesBlockedChanges })}
          {...(validateChange ? { validateChange } : {})}
        />
      ) : null}
    </div>
  );
});
