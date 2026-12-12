import * as React from "react";
import { Location12Filled } from "@fluentui/react-icons";

import { useDragController } from "./dragContext";
import { groupSetNames, groupValue, UNGROUPED } from "./groupSets";
import {
  allowVerdict,
  createMisfitMemo,
  createRestingCheck,
  dragTargetKey,
  refusesChange,
  shownKind,
  resourceNameProps,
  barPress,
  beginCreateSession,
  beginLaneAssignSession,
  beginMoveSession,
  beginResizeSession,
  buildGroupChanges,
  computeDragResult,
  dragResultChangesEvent,
  type ChangeVerdict,
  type DragResult,
  type DragSession as DragSessionType,
  type TimelineChange,
  type OnDragAim,
  type ValidateChange,
} from "./interactions";

export type { TimelineChange } from "./interactions";
import {
  decorationsForResource,
  type RowDecoration,
} from "./decorations";
import type { RowUnderlayInput, TimelineExtension } from "./extension";
import { dateNamesFrom, formatDateLabel } from "./dateNames";
import { labelWidth, overlaps } from "./labelWidth";
import {
  buildTimeTicksEvery,
  buildWeekSpans,
  dateToOffset,
  fitPxPerHour,
  formatDayLabelToFit,
  formatHourLabel,
  offsetToDate,
  MIN_PX_PER_HOUR,
  resolveTimeResolution,
  snapDate,
  stepZoom,
  windowWidth,
  type HourFormat,
} from "./timeAxis";
import { formatClockRange } from "./clock";
import { buildResourceGroups, groupCollapseKey, showsGroupHeader } from "./resourceGrouping";
import { useResourceOpens } from "./resourceOpen";
import { isOpenOnCall, openKindOf, openShiftClass, openShiftNote } from "./solve";
import { formatString, useSchedulerStrings } from "./strings";
import {
  isDeleteLocked,
  isDragLocked,
  isResizeLocked,
  showsPin,
} from "./locks";
import { gapFractions, normalizeGaps } from "./spans";
import { FlagGlyph } from "./FlagGlyph";
import { flagReasonText } from "./stringResources";
import { NightGlyph } from "./NightGlyph";
import { ShiftMarkGlyph, useOpenShiftKind, useOpenWorkMarks, useShiftMarks } from "./ShiftMark";
import { PinGlyph } from "./PinGlyph";
import { VerticalSplitter } from "./Splitter";
import { RolePill } from "./RolePill";
import { tagPillStyle, type TagColorMap } from "./tagColors";
import { computeVisibleEntryRange, type OnRowsInView, resourcesInRange } from "./rowVirtualization";
import { dayPickProps, useBoardExtension, type ViewPanelDay } from "./extension";
import { assignedHours, capacityForWindow } from "./hours";
import {
  barHoldsTimes,
  daysBeyondEdges,
  eventIntersectsWindow,
  packEventLanes,
  type PreviewLabelNeighbours,
  type PreviewLabelSpan,
  previewLabelSpot,
  listDragScrollLeft,
  requestedScrollLeft,
  type TimelineRowLayout,
} from "./timelineLayout";
import {
  isSameDay,
  eventFill,
  resolveInitialScrollHour,
  type StatusColorRule,
} from "./viewConfig";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  TimelineConfig,
  TimeWindow,
} from "./types";

export interface ChronaTimelineProps {
  readonly config: TimelineConfig;
  /** The week band's first day of the week, 0 = Sunday; Monday when absent. */
  readonly weekStartsOn?: number;
  readonly decorations?: readonly RowDecoration[];
  /** Temporary create-dialog range rendered as a ghost until confirmed. */
  readonly draftRange?: DragResult;
  readonly editable?: boolean;
  /** A read-only board takes a click on a bar as a pick (SchedulerSurfaceProps.pickReadOnly). Absent = it takes none, as before. */
  readonly pickReadOnly?: boolean;
  /** Why a read-only board takes no drag (SchedulerSurfaceProps.readOnlyNote): each bar's title, with the not-allowed cursor. Absent = no title, as before. */
  readonly readOnlyNote?: string;
  /** Under the empty board's message: what to do about it (an extension's action). */
  readonly emptyAction?: React.ReactNode;
  readonly events: readonly SchedulerUiEvent[];
  /** A scenario package's strips. */
  readonly extension?: TimelineExtension;
  /** A lane group's colour while shifts are coloured by group: its swatch leads the group's name. */
  readonly groupColor?: (group: string) => string | undefined;
  readonly hourFormat: HourFormat;
  readonly now?: Date;
  /** Roster-period starts to mark as vertical boundary lines. */
  readonly periodBoundaries?: readonly Date[];
  /**
   * A drag, double-click, or long-press proposed a new item. The host (the
   * surface) opens the create dialog; nothing is created until it saves.
   */
  readonly onDraftRange?: (result: DragResult) => void;
  readonly onDeleteEvent?: (event: SchedulerUiEvent) => void;
  /** Group delete in one host transaction; falls back to onDeleteEvent per event. */
  readonly onDeleteEvents?: (events: readonly SchedulerUiEvent[]) => void;
  readonly onEventChange?: (change: TimelineChange) => void;
  /** Group move in one host transaction; falls back to onEventChange per change. */
  readonly onEventsChange?: (changes: readonly TimelineChange[]) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  readonly onOpenEvent?: (event: SchedulerUiEvent) => void;
  /** Selection is a set: click replaces, ctrl toggles, shift extends. */
  readonly onSelectionChange?: (ids: readonly string[]) => void;
  /**
   * Enables ctrl+wheel zoom: reports the next pxPerHour; the host owns
   * the config value. The time under the pointer stays put.
   */
  readonly onZoomChange?: (pxPerHour: number) => void;
  /** Group rows by resource group with collapsible headers. Defaults to on when any resource has a group. */
  /**
   * Ordered grouping-set names (two honored): [] = flat,
   * ["Teams"] = one level, ["Regions", "Teams"] = nested. Omitted:
   * the first set found in the data.
   */
  readonly groupBy?: readonly string[];
  /**
   * Hour of day the view opens scrolled to, re-applied on navigation so
   * the time-of-day position holds. Defaults to one hour before the
   * earliest visible event (08:00 when empty).
   */
  readonly initialScrollHour?: number;
  /**
   * The moment the timeline opens scrolled to, and scrolls to again on navigation and on a zoom, when it is in the
   * window: such as the working day's start of today in a week or a month. Absent, or outside the window = the
   * working-day rule (`initialScrollHour`) on the window's first day, as before.
   */
  readonly initialScrollDate?: Date;
  /**
   * True = where days lie beyond an edge of the day strip, that edge names the neighbouring day: "‹ Tue 17 Nov" at
   * the left, "Thu 19 Nov ›" at the right, so a timeline wider than the board says there is more to scroll to. Only
   * where a day is wide enough to keep its date in view. Absent = the strip names the days in view alone, as before.
   */
  readonly edgeDays?: boolean;
  /**
   * True = a bar shows its times whole or not at all: a bar too narrow for its title and its times leaves the times
   * out (the hover card has them). Absent = the times are cut at the bar's edge, as before.
   */
  readonly wholeBarTimes?: boolean;
  /**
   * True = a drop preview's label sits in free space: beside the preview where no bar of its lane is under it, else
   * above the preview, inside the view (previewLabelSpot). Absent = the label goes on the side away from the nearer
   * edge of the view, as before.
   */
  readonly previewLabelInFreeSpace?: boolean;
  /** Resource column width in px; user-resizable when the callback is set. */
  readonly labelColumnWidth?: number;
  /** Renders the column splitter; the host owns and persists the width. */
  readonly onLabelColumnWidthChange?: (width: number) => void;
  /**
   * Imperative scroll request: bring this instant into view. The nonce
   * lets repeated requests for the same date re-trigger.
   */
  readonly scrollToRequest?: { readonly date: Date; readonly nonce: number };
  /**
   * True = a scroll request leaves one labelled column at the zoom in view before its moment, clamped at the window's
   * start (requestedScrollLeft). Absent = 48 px, as before.
   */
  readonly scrollLeadsIn?: boolean;
  /**
   * True = as a dated side-list item's drag starts, its start scrolls into view with the list click's lead-in when it lies
   * outside what is seen (listDragScrollLeft; ui-gate round 5, finding 3). Absent = the view stays put, as before.
   */
  readonly revealsListDrag?: boolean;
  readonly resources: readonly SchedulerResource[];
  readonly selectedEventIds?: readonly string[];
  /** Effective time scale; drives sub-hour tick lines at readable zooms. */
  readonly slotMinutes?: number;
  readonly statusColorRules?: readonly StatusColorRule[];
  /** Maker-configured colors for skill/tag pills. */
  readonly tagColors?: TagColorMap;
  /**
   * Unassigned demand rendered as pale bars in an "Unscheduled" lane
   * at the top of each group (single lane when grouping is off).
   */
  readonly unscheduledEvents?: readonly SchedulerUiEvent[];
  /** Deterministic "today" for the column highlight; defaults to the real clock. */
  readonly today?: Date;
  /** A panel beside the view shows one day: the day strip marks it and each day takes a click (BoardExtension.viewPanel). */
  readonly panelDay?: ViewPanelDay;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  /** Told the resources of the rows drawn (in view and around it) whenever they change (rowVirtualization.ts, OnRowsInView). */
  readonly onRowsInView?: OnRowsInView;
  readonly validateChange?: ValidateChange;
  readonly window: TimeWindow;
}

interface DisplayEntry {
  /** Collapse-state key for header entries (group or group+subgroup). */
  readonly collapseKey?: string;
  /** A collapsed group's open shifts in the window, counted in its header. */
  readonly collapsedOpen?: number;
  /** 0 = group header, 1 = subgroup header. */
  readonly depth?: number;
  readonly groupName?: string;
  readonly height: number;
  readonly kind: "coverage" | "header" | "lane" | "row";
  readonly memberCount?: number;
  readonly row?: TimelineRowLayout;
  readonly top: number;
}

const groupHeaderHeight = 28;
/**
 * The lanes next to a row's drop preview (previewLabelSpot): the bottom lane of the row drawn just above, and the
 * row's own second lane or else the top lane of the row drawn just below. Undefined where a group header or the
 * board's edge lies there.
 */
function previewLabelNeighbours(
  entries: readonly { readonly kind: string; readonly row?: TimelineRowLayout }[],
  entry: { readonly kind: string; readonly row?: TimelineRowLayout },
  row: TimelineRowLayout,
): PreviewLabelNeighbours {
  const at = entries.indexOf(entry);
  const lane = (of: TimelineRowLayout, index: number): readonly PreviewLabelSpan[] =>
    of.events.filter((positioned) => positioned.lane === index).map((positioned) => ({ left: positioned.left, right: positioned.left + positioned.width }));
  const before = at > 0 ? entries[at - 1] : undefined;
  const after = at >= 0 ? entries[at + 1] : undefined;
  return {
    above: before?.kind === "row" && before.row ? lane(before.row, before.row.laneCount - 1) : undefined,
    below: row.laneCount > 1 ? lane(row, 1) : after?.kind === "row" && after.row ? lane(after.row, 0) : undefined,
  };
}

/** Unscheduled-lane rows are denser than resource rows. */
const laneRowHeight = 34;

interface DragPreview {
  /** Number of events moving together; badge shown when above one. */
  readonly groupCount: number;
  readonly result: DragResult;
  /** Absent until the pointer has rested on the target and the check has run: the neutral outline, no mark, no reason. */
  readonly verdict?: ChangeVerdict;
}

const defaultLabelColumnWidth = 168;
const labelColumnMinWidth = 96;
const labelColumnMaxWidth = 480;
const axisRowHeight = 22;
const resizeZoneWidth = 8;
const dragStartThresholdPx = 3;
const autoScrollZonePx = 40;
const autoScrollStepPx = 24;


function flattenSelectableEvents(
  rows: readonly TimelineRowLayout[],
): readonly SchedulerUiEvent[] {
  const flattened: SchedulerUiEvent[] = [];
  for (const row of rows) {
    for (const positioned of row.events) {
      flattened.push(positioned.event);
    }
  }
  return flattened;
}

/** An extension's row summary in its own hover target (data-hover-own); nothing when it gives none. */
function rowSummaryOf(rowSummary: ((resource: SchedulerResource) => React.ReactNode) | undefined, resource: SchedulerResource): React.ReactNode {
  const summary = rowSummary?.(resource);
  return summary === undefined || summary === null ? null : (
    <span className="chrona-sched__row-summary" data-hover-own="" style={{ alignSelf: "stretch", display: "block", width: "100%" }}>
      {summary}
    </span>
  );
}

export function ChronaTimeline(props: ChronaTimelineProps): JSX.Element {
  const {
    config,
    decorations,
    draftRange,
    editable = true,
    pickReadOnly,
    readOnlyNote,
    events,
    groupBy,
    hourFormat,
    initialScrollHour,
    initialScrollDate,
    edgeDays,
    wholeBarTimes,
    previewLabelInFreeSpace,
    labelColumnWidth: labelColumnWidthProp,
    now,
    onDeleteEvent,
    onDeleteEvents,
    onDraftRange,
    onEventChange,
    onEventsChange,
    onEventClick,
    onLabelColumnWidthChange,
    onOpenEvent,
    onSelectionChange,
    onZoomChange,
    resources,
    scrollToRequest,
    scrollLeadsIn,
    revealsListDrag,
    selectedEventIds,
    slotMinutes,
    statusColorRules,
    tagColors,
    today,
    panelDay,
    unscheduledEvents,
    onDragAim,
    onRowsInView,
    validateChange,
    window: timeWindow,
  } = props;

  const strings = useSchedulerStrings();
  // A host that opens a resource's record from its name: the name takes focus. Every other host: as before.
  const nameOpens = useResourceOpens();
  // Every time the timeline writes reads in the user's hour format.
  const formatTimeRange = (start: Date, end: Date): string => formatClockRange(start, end, hourFormat);
  const labelColumnWidth = labelColumnWidthProp ?? defaultLabelColumnWidth;
  const selection = React.useMemo(
    () => new Set(selectedEventIds ?? []),
    [selectedEventIds],
  );
  // Anchor of the last non-shift selection, for shift-click ranges.
  const selectionAnchorRef = React.useRef<string | undefined>(undefined);

  const drag = useDragController();
  const boardExtension = useBoardExtension();
  const takesBlockedChanges = boardExtension?.takesBlockedChanges;
  const fit = boardExtension?.fit;
  // A mark after a person's name, such as a scenario's glyph with its reason.
  const personMark = boardExtension?.personMark;
  const shiftMarkOf = useShiftMarks();
  // An extension's mark that asks to show on open work (ShiftMark.inOpenWork); none for every other mark.
  const openMarkOf = useOpenWorkMarks();
  const kindOf = useOpenShiftKind();
  const scrollRef = React.useRef<HTMLDivElement | null>(null);
  const pointerMovedRef = React.useRef(false);
  const pointerDownLeftRef = React.useRef(0);
  const pointerDownTopRef = React.useRef(0);
  const [preview, setPreview] = React.useState<DragPreview | undefined>();
  const restingCheck = React.useMemo(() => createRestingCheck(), []);
  const misfitOf = React.useMemo(() => createMisfitMemo<SchedulerResource, SchedulerUiEvent>(), []);
  // The host's ear for the target aimed at, read when it is told: a new function from the host restarts no drag.
  const onDragAimRef = React.useRef(onDragAim);
  onDragAimRef.current = onDragAim;
  // The check that waits runs the rules as they are when it runs, and outlives a new render of the layout: only the
  // drag's end, or leaving every target, drops it.
  const validateChangeRef = React.useRef(validateChange);
  validateChangeRef.current = validateChange;
  const dragSession = drag.session;
  React.useEffect(() => () => restingCheck.cancel(() => onDragAimRef.current?.(undefined)), [dragSession, restingCheck]);
  // The host can check now what it could not (a verdict it gave as pending): the target the pointer rests on is checked
  // again, so its outline says the real verdict without the pointer moving.
  React.useEffect(() => {
    restingCheck.again((verdict) => verdict.pending === true);
  }, [restingCheck, validateChange]);
  const seededSessionRef = React.useRef<unknown>(null);
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [scrollTop, setScrollTop] = React.useState(0);
  const [viewportHeight, setViewportHeight] = React.useState(600);
  const scrollFrameRef = React.useRef(0);

  React.useEffect(() => {
    const outer = scrollRef.current;
    if (!outer) {
      return undefined;
    }
    const measure = (): void => setViewportHeight(outer.clientHeight || 600);
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  /*
   * Week and month open fitted to the board (ruled 2026-09-26): until the
   * planner zooms, the window fills the visible width. The zoom never goes
   * further out than that, since past it the board only gains empty space.
   */
  const [visibleWidth, setVisibleWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const outer = scrollRef.current;
    if (!outer) {
      return undefined;
    }
    const measure = (): void =>
      setVisibleWidth(Math.max(0, outer.clientWidth - labelColumnWidth));
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(outer);
    return () => observer.disconnect();
  }, [labelColumnWidth]);
  const fittedPxPerHour =
    visibleWidth > 0 ? fitPxPerHour(timeWindow, visibleWidth) : undefined;
  const pxPerHour =
    config.fitToWidth && fittedPxPerHour !== undefined
      ? fittedPxPerHour
      : config.pxPerHour;

  // Where the canvas is scrolled across: an hour label cut by the viewport's edge hides.
  const [scrollLeft, setScrollLeft] = React.useState(0);
  // A drop preview's label, measured where it goes in free space (previewLabelInFreeSpace).
  const previewLabelRef = React.useRef<HTMLSpanElement | null>(null);
  const [previewLabelWidth, setPreviewLabelWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    if (previewLabelInFreeSpace !== true) {
      return;
    }
    const width = previewLabelRef.current?.offsetWidth ?? 0;
    setPreviewLabelWidth((held) => (held === width ? held : width));
  });
  const handleScroll = React.useCallback((): void => {
    if (scrollFrameRef.current) {
      return;
    }
    scrollFrameRef.current = requestAnimationFrame(() => {
      scrollFrameRef.current = 0;
      setScrollTop(scrollRef.current?.scrollTop ?? 0);
      setScrollLeft(scrollRef.current?.scrollLeft ?? 0);
    });
  }, []);
  /*
   * The day a panel beside the view shows follows the view: when the planner scrolls to another day, the panel is told
   * the day now at the view's middle (ViewPanelDay.onInView; the same middle scrollToDay moves from). Only a scroll
   * the planner makes counts (the wheel, a key, a touch, the scrollbar or a drag while the pointer is down): a scroll
   * the board makes itself, to a day the panel picked or to where the view opens, tells nothing.
   */
  const userScrollAt = React.useRef(0);
  const pointerHeld = React.useRef(false);
  const noteUserScroll = React.useCallback((): void => {
    userScrollAt.current = Date.now();
  }, []);
  const notePointerDown = React.useCallback((): void => {
    // Only while the pointer is down (the scrollbar, a drag that scrolls the view): a click moves nothing itself, and a
    // scroll the board makes just after one is the board's.
    pointerHeld.current = true;
    const view = scrollRef.current?.ownerDocument.defaultView;
    const release = (): void => {
      pointerHeld.current = false;
      view?.removeEventListener("pointerup", release, true);
      view?.removeEventListener("pointercancel", release, true);
    };
    view?.addEventListener("pointerup", release, true);
    view?.addEventListener("pointercancel", release, true);
  }, []);
  // Read when the view has scrolled, never when the marked day itself changes: a day the panel has just picked is not
  // yet at the view's middle (the board scrolls to it a frame later), and must not be told back as the day before.
  const dayInView = React.useRef({ marked: panelDay?.marked.getTime(), tell: panelDay?.onInView });
  dayInView.current = { marked: panelDay?.marked.getTime(), tell: panelDay?.onInView };
  const scrolledFrom = React.useRef(scrollLeft);
  React.useEffect(() => {
    const scroller = scrollRef.current;
    const { marked: markedDayTime, tell: onDayInView } = dayInView.current;
    const moved = scrolledFrom.current !== scrollLeft;
    scrolledFrom.current = scrollLeft;
    // A scroll the board made to bring a day into sight (scrollToDay marks it) is never the planner's.
    const byBoard = Date.now() - Number(scroller?.dataset["boardScrolledAt"] ?? 0) < 500;
    if (!moved || byBoard || !onDayInView || !scroller || (!pointerHeld.current && Date.now() - userScrollAt.current > 1000)) {
      return;
    }
    const middle = scroller.getBoundingClientRect().left + scroller.clientWidth / 2;
    const days = [...scroller.querySelectorAll<HTMLElement>("[data-day-time]")];
    const seen = days.find((one) => {
      const box = one.getBoundingClientRect();
      return box.left <= middle && middle < box.right;
    });
    // Days narrower than half of what is seen are all in view: none is the view's own.
    if (!seen || seen.offsetWidth <= scroller.clientWidth / 2) {
      return;
    }
    const time = Number(seen.dataset["dayTime"]);
    if (Number.isFinite(time) && time !== markedDayTime) {
      onDayInView(new Date(time));
    }
  }, [scrollLeft]);
  // The board's font, to measure the axis labels in (they hide rather than clip).
  const [boardFont, setBoardFont] = React.useState("'Segoe UI', sans-serif");
  React.useLayoutEffect(() => {
    const outer = scrollRef.current;
    const family = outer && typeof getComputedStyle === "function" ? getComputedStyle(outer).fontFamily : "";
    if (family) {
      setBoardFont(family);
    }
  }, []);

  /*
   * The resolution follows the zoom (ruled 2026-09-26): zooming out steps
   * the slot and the labels up the ladder, never finer than the maker's
   * slot, so the header stays readable and a drag snaps to the lines the
   * planner sees.
   */
  const windowDays =
    (timeWindow.end.getTime() - timeWindow.start.getTime()) / 86_400_000;
  const zoomed = React.useMemo(() => resolveTimeResolution(pxPerHour, slotMinutes ?? 30), [pxPerHour, slotMinutes]);
  // Beyond ~10 days, hourly labels are thousands of cells no one reads: long windows label days.
  const resolution = React.useMemo(() => (windowDays > 10 ? { ...zoomed, labelMinutes: 1440 } : zoomed), [windowDays, zoomed]);
  const dailyLabels = resolution.labelMinutes >= 1440;
  const dateNames = React.useMemo(
    () => dateNamesFrom(strings),
    [strings.monthsLong, strings.monthsShort, strings.weekdaysShort],
  );
  const timeCells = React.useMemo(
    () =>
      dailyLabels
        ? []
        : buildTimeTicksEvery(timeWindow, pxPerHour, resolution.labelMinutes, hourFormat, dateNames),
    [dailyLabels, timeWindow, pxPerHour, resolution.labelMinutes, hourFormat, dateNames],
  );
  const dayWidth = 24 * pxPerHour;
  // Past a comfortable column a centred date drifts out of view: wide days pin it left instead.
  const wideDays = dayWidth >= 240;
  const dayCells = React.useMemo(
    () => buildTimeTicksEvery(timeWindow, pxPerHour, 1440, hourFormat, dateNames),
    [timeWindow, pxPerHour, hourFormat, dateNames],
  );
  // Day-level labels drop the time row and gain an ISO week band above the dates.
  const showWeekBand = dailyLabels;
  const weekSpans = React.useMemo(
    () =>
      showWeekBand ? buildWeekSpans(timeWindow, pxPerHour, strings.weekNumberLabel, props.weekStartsOn) : [],
    [showWeekBand, timeWindow, pxPerHour, strings.weekNumberLabel, props.weekStartsOn],
  );
  const headerHeight = axisRowHeight * 2;
  /*
   * Grid lines are painted with repeating gradients instead of one div per
   * hour per row: at a month span the div approach produced 5,000+ nodes
   * and visible interval-switch lag.
   */
  const rowGridBackground = React.useMemo(() => {
    // Grid ramp (Fluent-2 review): day boundaries keep the stroke, label
    // lines substantially lighter, slot lines lighter still.
    const layers = ["linear-gradient(to right, var(--csui-grid-day) 1px, transparent 1px)"];
    const sizes = [`${24 * pxPerHour}px 100%`];
    if (!dailyLabels) {
      layers.push("linear-gradient(to right, var(--csui-grid-hour) 1px, transparent 1px)");
      sizes.push(`${(resolution.labelMinutes / 60) * pxPerHour}px 100%`);
    }
    if (resolution.slotMinutes < Math.min(resolution.labelMinutes, 1440)) {
      layers.push("linear-gradient(to right, var(--csui-grid-slot) 1px, transparent 1px)");
      sizes.push(`${(resolution.slotMinutes / 60) * pxPerHour}px 100%`);
    }
    return { backgroundImage: layers.join(", "), backgroundSize: sizes.join(", ") };
  }, [dailyLabels, pxPerHour, resolution.labelMinutes, resolution.slotMinutes]);
  const canvasWidth = windowWidth(timeWindow, pxPerHour);

  /*
   * Planners open at the working day, not 00:00, and navigation keeps the
   * time-of-day position (scheduler convention). Long spans render one cell
   * per day, where an hour offset is meaningless - they pin to the left.
   */
  const scrollHourRef = React.useRef(8);
  scrollHourRef.current = resolveInitialScrollHour(
    events,
    timeWindow,
    initialScrollHour,
  );
  /*
   * Ctrl+wheel zoom anchor: the hour under the pointer and where it sat
   * in the viewport, consumed by the effect below once the host applies
   * the new pxPerHour. While pending it suppresses the working-day
   * scroll reset.
   */
  const zoomAnchorRef = React.useRef<
    { hour: number; viewportX: number } | undefined
  >(undefined);
  const windowStartMs = timeWindow.start.getTime();
  const scrollDateRef = React.useRef(initialScrollDate);
  scrollDateRef.current = initialScrollDate;
  React.useEffect(() => {
    const outer = scrollRef.current;
    if (!outer || zoomAnchorRef.current) {
      return;
    }
    // A host's own moment to open at (initialScrollDate), when the window holds it.
    const openAt = scrollDateRef.current;
    if (openAt && openAt.getTime() >= timeWindow.start.getTime() && openAt.getTime() < timeWindow.end.getTime()) {
      outer.scrollLeft = Math.max(0, dateToOffset(openAt, timeWindow, pxPerHour));
      return;
    }
    // Deps are navigation and zoom only: event edits shift the derived
    // hour but must not yank the canvas mid-session.
    outer.scrollLeft = dailyLabels ? 0 : scrollHourRef.current * pxPerHour;
  }, [windowStartMs, pxPerHour, dailyLabels]);

  React.useEffect(() => {
    const outer = scrollRef.current;
    const anchor = zoomAnchorRef.current;
    if (!outer || !anchor) {
      return;
    }
    zoomAnchorRef.current = undefined;
    outer.scrollLeft = anchor.hour * pxPerHour - anchor.viewportX;
  }, [pxPerHour]);

  /*
   * Runs AFTER the working-day initial-scroll effect above, so on a
   * cross-window navigation the requested date wins the final position.
   */
  React.useEffect(() => {
    const outer = scrollRef.current;
    const target = scrollToRequest?.date;
    if (!outer || !target) {
      return;
    }
    if (
      target.getTime() < timeWindow.start.getTime() ||
      target.getTime() >= timeWindow.end.getTime()
    ) {
      return;
    }
    outer.scrollLeft = requestedScrollLeft(
      dateToOffset(target, timeWindow, pxPerHour),
      // The zoom's own labelled column, also in a long window that labels days alone: a day when zoomed out, an hour
      // when zoomed in.
      scrollLeadsIn === true ? { labelMinutes: zoomed.labelMinutes, pxPerHour } : undefined,
    );
    // Re-fire on the nonce only; window/zoom changes re-position via
    // their own effects.
  }, [scrollToRequest?.nonce]);

  // A dated side-list item's drag (revealsListDrag): its start scrolls into view as the drag starts, once per drag.
  const listDragItem = revealsListDrag === true && drag.session?.kind === "assign" ? drag.session.sourceEvent : undefined;
  React.useLayoutEffect(() => {
    const outer = scrollRef.current;
    if (!outer || !listDragItem || listDragItem.undated === true) {
      return;
    }
    const at = listDragItem.start.getTime();
    if (at < timeWindow.start.getTime() || at >= timeWindow.end.getTime()) {
      return;
    }
    const next = listDragScrollLeft(
      dateToOffset(listDragItem.start, timeWindow, pxPerHour),
      outer.scrollLeft,
      visibleWidth,
      scrollLeadsIn === true ? { labelMinutes: zoomed.labelMinutes, pxPerHour } : undefined,
    );
    if (next !== undefined) {
      outer.scrollLeft = next;
    }
    // Once per drag: the item is what starts it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listDragItem?.id]);

  React.useEffect(() => {
    const outer = scrollRef.current;
    if (!outer || !onZoomChange) {
      return undefined;
    }
    // Native non-passive listener: React's synthetic wheel cannot
    // preventDefault reliably, and without it ctrl+wheel zooms the page.
    const handleWheel = (wheelEvent: WheelEvent): void => {
      if (!wheelEvent.ctrlKey) {
        return;
      }
      wheelEvent.preventDefault();
      const next = stepZoom(
        pxPerHour,
        wheelEvent.deltaY < 0 ? "in" : "out",
        fittedPxPerHour ?? MIN_PX_PER_HOUR,
      );
      if (next === pxPerHour) {
        return;
      }
      const rect = outer.getBoundingClientRect();
      const viewportX =
        wheelEvent.clientX - rect.left - labelColumnWidth;
      const canvasX = viewportX + outer.scrollLeft;
      zoomAnchorRef.current = {
        hour: canvasX / pxPerHour,
        viewportX,
      };
      onZoomChange(next);
    };
    outer.addEventListener("wheel", handleWheel, { passive: false });
    return () => outer.removeEventListener("wheel", handleWheel);
  }, [onZoomChange, pxPerHour, fittedPxPerHour, labelColumnWidth]);

  const todayStart = React.useMemo(() => {
    const base = today ?? new Date();
    const midnight = new Date(base.getTime());
    midnight.setHours(0, 0, 0, 0);
    return midnight;
  }, [today]);
  const todayColumn = React.useMemo(() => {
    if (
      todayStart.getTime() < timeWindow.start.getTime() ||
      todayStart.getTime() >= timeWindow.end.getTime()
    ) {
      return undefined;
    }
    const left = dateToOffset(todayStart, timeWindow, pxPerHour);
    return {
      left,
      width: Math.min(24 * pxPerHour, canvasWidth - left),
    };
  }, [todayStart, timeWindow, pxPerHour, canvasWidth]);

  const [collapsedGroups, setCollapsedGroups] = React.useState<
    ReadonlySet<string>
  >(new Set());
  const setNames = React.useMemo(
    () => groupSetNames(resources, events),
    [resources, events],
  );
  const effectiveGroupBy = React.useMemo(
    () => groupBy ?? (setNames[0] !== undefined ? [setNames[0]] : []),
    [groupBy, setNames],
  );
  const primarySet = effectiveGroupBy[0];
  const groupingEnabled = effectiveGroupBy.length > 0;

  // An extension's strip, in each top-level group header or above ungrouped rows.
  const strip = props.extension?.strip;
  const decorationContent = props.extension?.decorationContent;
  const rowUnderlay = props.extension?.rowUnderlay;
  const previewLabelKeepsClear = props.extension?.previewLabelKeepsClear;
  const rowSummary = props.extension?.rowSummary;
  const titleEllipsis = props.extension?.titleEllipsis === true;
  const renderStrip = (group: string | undefined): React.ReactNode =>
    strip?.render({
      events,
      group,
      groupSet: primarySet,
      pxPerHour,
      resources,
      window: timeWindow,
    });

  // The open shifts the window shows in lanes; with these, a board with no people is not empty.
  const openInWindow = React.useMemo(
    () => (unscheduledEvents ?? []).filter((event) => eventIntersectsWindow(event, timeWindow)),
    [unscheduledEvents, timeWindow],
  );

  const displayEntries = React.useMemo<readonly DisplayEntry[]>(() => {
    const entries: DisplayEntry[] = [];
    let cursor = 0;

    const eventsByResource = new Map<string, SchedulerUiEvent[]>();
    for (const event of events) {
      const bucket = eventsByResource.get(event.resourceId);
      if (bucket) {
        bucket.push(event);
      } else {
        eventsByResource.set(event.resourceId, [event]);
      }
    }

    // Only open shifts in the window get a lane, so only their groups get a header without people.
    const laneBuckets = new Map<string, SchedulerUiEvent[]>();
    for (const event of openInWindow) {
      const key = groupValue(event.groups, primarySet);
      const bucket = laneBuckets.get(key);
      if (bucket) {
        bucket.push(event);
      } else {
        laneBuckets.set(key, [event]);
      }
    }

    const pushLane = (bucket: readonly SchedulerUiEvent[]): void => {
      const packed = packEventLanes(bucket, timeWindow, pxPerHour);
      if (packed.events.length === 0) {
        return;
      }
      const row: TimelineRowLayout = {
        events: packed.events,
        laneCount: packed.laneCount,
        resource: { id: "__lane__", name: "" },
      };
      const height = row.laneCount * laneRowHeight;
      entries.push({ height, kind: "lane", row, top: cursor });
      cursor += height;
    };

    const pushRow = (resource: SchedulerResource): void => {
      const packed = packEventLanes(
        eventsByResource.get(resource.id) ?? [],
        timeWindow,
        pxPerHour,
      );
      const row: TimelineRowLayout = {
        events: packed.events,
        laneCount: packed.laneCount,
        resource,
      };
      const height = row.laneCount * config.rowHeight;
      entries.push({ height, kind: "row", row, top: cursor });
      cursor += height;
    };

    if (!groupingEnabled) {
      if (strip) {
        entries.push({ height: groupHeaderHeight, kind: "coverage", top: cursor });
        cursor += groupHeaderHeight;
      }
      pushLane([...laneBuckets.values()].flat());
      for (const resource of resources) {
        pushRow(resource);
      }
      return entries;
    }

    // What the whole board needs has its own row above the groups.
    if (strip?.boardRow) {
      entries.push({ height: groupHeaderHeight, kind: "coverage", top: cursor });
      cursor += groupHeaderHeight;
    }
    // A group whose open shifts have nobody in it still gets its header and lane.
    for (const group of buildResourceGroups(resources, effectiveGroupBy, [...laneBuckets.keys()])) {
      // No "Ungrouped (0)" header: an Ungrouped with nobody in it shows only its open shifts' lane.
      if (!showsGroupHeader(group)) {
        pushLane(laneBuckets.get(group.name) ?? []);
        continue;
      }
      const collapsed = collapsedGroups.has(group.name);
      entries.push({
        collapseKey: group.name,
        collapsedOpen: collapsed ? (laneBuckets.get(group.name)?.length ?? 0) : 0,
        depth: 0,
        groupName: group.name,
        height: groupHeaderHeight,
        kind: "header",
        memberCount: group.subgroups.reduce(
          (count, subgroup) => count + subgroup.members.length,
          0,
        ),
        top: cursor,
      });
      cursor += groupHeaderHeight;
      if (collapsed) {
        continue;
      }
      pushLane(laneBuckets.get(group.name) ?? []);
      for (const subgroup of group.subgroups) {
        if (subgroup.name !== undefined) {
          const key = groupCollapseKey(group.name, subgroup.name);
          entries.push({
            collapseKey: key,
            depth: 1,
            groupName: subgroup.name,
            height: groupHeaderHeight,
            kind: "header",
            memberCount: subgroup.members.length,
            top: cursor,
          });
          cursor += groupHeaderHeight;
          if (collapsedGroups.has(key)) {
            continue;
          }
        }
        for (const resource of subgroup.members) {
          pushRow(resource);
        }
      }
    }
    return entries;
  }, [
    resources,
    events,
    timeWindow,
    pxPerHour,
    config.rowHeight,
    strip,
    groupingEnabled,
    effectiveGroupBy,
    primarySet,
    collapsedGroups,
    openInWindow,
  ]);

  const rows = React.useMemo(
    () =>
      displayEntries
        .filter((entry) => entry.kind === "row" && entry.row)
        .map((entry) => entry.row as TimelineRowLayout),
    [displayEntries],
  );

  const geometry = React.useMemo(
    () => ({
      pxPerHour: pxPerHour,
      // Ruled 2026-09-26: a drag snaps to the visible slot.
      snapMinutes: resolution.slotMinutes,
      window: timeWindow,
    }),
    [pxPerHour, resolution.slotMinutes, timeWindow],
  );

  const pointerToCanvas = React.useCallback(
    (
      clientX: number,
      clientY: number,
    ): { left: number; resourceId: string | undefined } => {
      const outer = scrollRef.current;
      if (!outer) {
        return { left: 0, resourceId: undefined };
      }
      const rect = outer.getBoundingClientRect();
      const left = clientX - rect.left + outer.scrollLeft - labelColumnWidth;
      const y = clientY - rect.top + outer.scrollTop - headerHeight;
      let resourceId: string | undefined;
      for (const entry of displayEntries) {
        if (y >= entry.top && y < entry.top + entry.height) {
          resourceId = entry.kind === "row" ? entry.row?.resource.id : undefined;
          break;
        }
      }
      return { left, resourceId };
    },
    [displayEntries, headerHeight, labelColumnWidth],
  );

  const autoScroll = React.useCallback((clientX: number): void => {
    const outer = scrollRef.current;
    if (!outer) {
      return;
    }
    const rect = outer.getBoundingClientRect();
    // Only pan while the pointer is inside the timeline itself; approaching
    // from outside (e.g. dragging out of the unscheduled panel) must not
    // move the canvas under the pointer.
    if (clientX < rect.left || clientX > rect.right) {
      return;
    }
    if (clientX > rect.right - autoScrollZonePx) {
      outer.scrollLeft += autoScrollStepPx;
    } else if (
      clientX > rect.left + labelColumnWidth &&
      clientX < rect.left + labelColumnWidth + autoScrollZonePx
    ) {
      outer.scrollLeft -= autoScrollStepPx;
    }
  }, [labelColumnWidth]);

  const groupPartners = React.useCallback(
    (session: DragSessionType): readonly SchedulerUiEvent[] => {
      const source = session.sourceEvent;
      if (
        session.kind !== "move" ||
        !source ||
        !selection.has(source.id) ||
        selection.size < 2
      ) {
        return [];
      }
      return events.filter(
        (candidate) =>
          selection.has(candidate.id) && candidate.id !== source.id,
      );
    },
    [events, selection],
  );

  const processUp = React.useCallback(
    (upEvent: PointerEvent, session: DragSessionType): void => {
      setPreview(undefined);
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      const pointer = pointerToCanvas(upEvent.clientX, upEvent.clientY);
      const result = computeDragResult(session, pointer, geometry);
      if (!result) {
        return;
      }
      if (session.kind === "create") {
        // A create drag only proposes a draft, and only when the pointer
        // actually traveled - a plain click must never conjure an item.
        if (pointerMovedRef.current) {
          onDraftRange?.(result);
        }
        return;
      }
      if (
        session.sourceEvent &&
        session.kind !== "assign" &&
        !pointerMovedRef.current
      ) {
        return;
      }
      if (
        session.sourceEvent &&
        session.kind !== "assign" &&
        !dragResultChangesEvent(session.sourceEvent, result)
      ) {
        return;
      }
      /*
       * Assign drops must be real drags released over the canvas. A
       * plain click on a panel item starts an assign session too, and
       * an unbounded release used to hit-test THROUGH the panel into
       * whatever row/time aligned with the pointer - scheduling the
       * item at a nonsense slot, often outside the visible window.
       */
      if (session.kind === "assign") {
        if (!pointerMovedRef.current) {
          return;
        }
        const rect = scrollRef.current?.getBoundingClientRect();
        if (
          !rect ||
          upEvent.clientX < rect.left + labelColumnWidth ||
          upEvent.clientX > rect.right ||
          upEvent.clientY < rect.top ||
          upEvent.clientY > rect.bottom
        ) {
          return;
        }
      }
      const partners = groupPartners(session);
      if (session.sourceEvent && partners.length > 0) {
        const group = buildGroupChanges(
          session.sourceEvent,
          result,
          partners,
          validateChange,
        );
        if (refusesChange(group.blocked, takesBlockedChanges)) {
          return;
        }
        if (onEventsChange) {
          onEventsChange(group.changes);
        } else {
          for (const change of group.changes) {
            onEventChange?.(change);
          }
        }
        return;
      }
      const verdict =
        validateChange?.(session.sourceEvent, result) ?? allowVerdict;
      if (refusesChange(verdict, takesBlockedChanges)) {
        return;
      }
      onEventChange?.({ event: session.sourceEvent, result, verdict });
    },
    [
      pointerToCanvas,
      geometry,
      validateChange,
      onEventChange,
      onEventsChange,
      onDraftRange,
      groupPartners,
      takesBlockedChanges,
    ],
  );

  React.useEffect(() => {
    drag.registerUpHandler(processUp);
  });

  React.useEffect(() => {
    if (!drag.session) {
      setPreview(undefined);
      return undefined;
    }
    const session = drag.session;
    /*
     * Panel assign sessions start outside this component, so the
     * movement anchor is stale and gets seeded lazily from the first
     * move event. Lane sessions (preserveTime) start on our own
     * bars: their pointerdown anchor is fresh and must survive, or a
     * single decisive move would never arm the drop.
     */
    if (
      session.kind === "assign" &&
      !session.preserveTime &&
      seededSessionRef.current !== session
    ) {
      seededSessionRef.current = session;
      pointerMovedRef.current = false;
      pointerDownLeftRef.current = Number.NaN;
      pointerDownTopRef.current = Number.NaN;
    }

    const left = (): void => onDragAimRef.current?.(undefined);
    const handleMove = (moveEvent: PointerEvent): void => {
      if (Number.isNaN(pointerDownLeftRef.current)) {
        pointerDownLeftRef.current = moveEvent.clientX;
      }
      if (Number.isNaN(pointerDownTopRef.current)) {
        pointerDownTopRef.current = moveEvent.clientY;
      }
      // Either axis counts: a lane drag is a deliberate VERTICAL
      // move (row changes, time stays), so x-only tracking would
      // never arm the drop.
      pointerMovedRef.current =
        pointerMovedRef.current ||
        Math.abs(moveEvent.clientX - pointerDownLeftRef.current) >
          dragStartThresholdPx ||
        Math.abs(moveEvent.clientY - pointerDownTopRef.current) >
          dragStartThresholdPx;
      autoScroll(moveEvent.clientX);
      const pointer = pointerToCanvas(moveEvent.clientX, moveEvent.clientY);
      const result = computeDragResult(session, pointer, geometry);
      if (!result) {
        restingCheck.cancel(left);
        setPreview(undefined);
        return;
      }
      // The target is checked once the pointer has rested on it (interactions.ts, RestingCheck): until then its
      // preview carries no verdict, and the drop checks its own target.
      const partners = groupPartners(session);
      const grouped = session.sourceEvent !== undefined && partners.length > 0;
      const groupCount = grouped ? partners.length + 1 : 1;
      const key = dragTargetKey(result, String(groupCount));
      const check = (): ChangeVerdict => {
        if (session.sourceEvent && grouped) {
          const group = buildGroupChanges(
            session.sourceEvent,
            result,
            partners,
            validateChangeRef.current,
          );
          return (
            group.blocked ??
            group.changes.find((change) => change.verdict.kind === "warn")
              ?.verdict ??
            allowVerdict
          );
        }
        return validateChangeRef.current?.(session.sourceEvent, result) ?? allowVerdict;
      };
      const verdict = restingCheck.aim(key, check, (checked) =>
        setPreview((held) =>
          held && dragTargetKey(held.result, String(held.groupCount)) === key
            ? { ...held, verdict: checked }
            : held,
        ),
        () => onDragAimRef.current?.({ ...(session.sourceEvent ? { event: session.sourceEvent } : {}), result }),
      );
      // A move inside the same target draws nothing again: the outline is where it was and says what it said.
      setPreview((held) =>
        held && held.verdict === verdict && dragTargetKey(held.result, String(held.groupCount)) === key
          ? held
          : { groupCount, result, ...(verdict ? { verdict } : {}) },
      );
    };

    const handleKey = (keyEvent: KeyboardEvent): void => {
      if (keyEvent.key === "Escape") {
        if (longPressTimerRef.current) {
          clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        drag.end();
        setPreview(undefined);
      }
    };

    document.addEventListener("pointermove", handleMove);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("keydown", handleKey);
    };
  }, [drag, geometry, pointerToCanvas, autoScroll, validateChange, groupPartners, restingCheck]);

  const handleBarPointerDown = (
    downEvent: React.PointerEvent<HTMLElement>,
    event: SchedulerUiEvent,
    barLeft: number,
    barWidth: number,
  ): void => {
    const press = barPress(editable, pickReadOnly);
    if (press === "none" || downEvent.button !== 0) {
      return;
    }
    if (press === "pick" || isDragLocked(event)) {
      // Pinned items still take focus/selection but never start a drag.
      // Record the down position so the click handler can tell a real
      // click from an attempted (ignored) drag - no session tracks
      // movement here.
      scrollRef.current?.focus({ preventScroll: true });
      pointerMovedRef.current = false;
      pointerDownLeftRef.current = downEvent.clientX;
      pointerDownTopRef.current = downEvent.clientY;
      return;
    }
    downEvent.preventDefault();
    downEvent.stopPropagation();
    scrollRef.current?.focus({ preventScroll: true });
    pointerMovedRef.current = false;
    pointerDownLeftRef.current = downEvent.clientX;
    pointerDownTopRef.current = downEvent.clientY;
    const rect = downEvent.currentTarget.getBoundingClientRect();
    const withinBar = downEvent.clientX - rect.left;
    // A pinned shift has no resize sessions, and neither has an item whose host says what a drag may change.
    const resizable = !isResizeLocked(event);
    if (
      resizable &&
      withinBar <= resizeZoneWidth &&
      barWidth > resizeZoneWidth * 3
    ) {
      drag.begin(beginResizeSession(event, "start"));
      return;
    }
    if (
      resizable &&
      withinBar >= rect.width - resizeZoneWidth &&
      barWidth > resizeZoneWidth * 3
    ) {
      drag.begin(beginResizeSession(event, "end"));
      return;
    }
    const pointer = pointerToCanvas(downEvent.clientX, downEvent.clientY);
    void barLeft;
    drag.begin(beginMoveSession(event, pointer.left, geometry));
  };

  const buildHourDraft = React.useCallback(
    (clientX: number, clientY: number): DragResult | undefined => {
      const pointer = pointerToCanvas(clientX, clientY);
      if (!pointer.resourceId) {
        return undefined;
      }
      const start = snapDate(
        offsetToDate(pointer.left, timeWindow, pxPerHour),
        resolution.slotMinutes,
      );
      return {
        end: new Date(start.getTime() + 3_600_000),
        resourceId: pointer.resourceId,
        start,
      };
    },
    [pointerToCanvas, timeWindow, pxPerHour, resolution.slotMinutes],
  );

  const handleCanvasPointerDown = (
    downEvent: React.PointerEvent<HTMLDivElement>,
  ): void => {
    if (!editable || downEvent.button !== 0) {
      return;
    }
    if (
      (downEvent.target as HTMLElement).closest(
        ".chrona-sched__bar, .chrona-sched__lane-bar",
      )
    ) {
      return;
    }
    scrollRef.current?.focus({ preventScroll: true });
    pointerMovedRef.current = false;
    pointerDownLeftRef.current = downEvent.clientX;
    pointerDownTopRef.current = downEvent.clientY;
    // Clicking empty canvas clears the selection (Outlook behavior).
    if (!downEvent.ctrlKey && !downEvent.metaKey && !downEvent.shiftKey) {
      applySelection([]);
    }
    // A board that creates nothing draws no new item: no outline, no time label, no long press.
    if (!onDraftRange) {
      return;
    }
    const pointer = pointerToCanvas(downEvent.clientX, downEvent.clientY);
    if (!pointer.resourceId) {
      return;
    }
    // Long press without movement proposes a one-hour draft (touch path).
    const downX = downEvent.clientX;
    const downY = downEvent.clientY;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      if (!pointerMovedRef.current) {
        drag.end();
        const draft = buildHourDraft(downX, downY);
        if (draft) {
          onDraftRange?.(draft);
        }
      }
    }, 500);
    drag.begin(beginCreateSession(pointer.left, geometry));
  };

  const handleCanvasDoubleClick = (
    clickEvent: React.MouseEvent<HTMLDivElement>,
  ): void => {
    if (!editable) {
      return;
    }
    if ((clickEvent.target as HTMLElement).closest(".chrona-sched__bar")) {
      return;
    }
    const draft = buildHourDraft(clickEvent.clientX, clickEvent.clientY);
    if (draft) {
      onDraftRange?.(draft);
    }
  };

  const selectable = React.useMemo(() => flattenSelectableEvents(rows), [rows]);

  const applySelection = React.useCallback(
    (ids: readonly string[], anchorId?: string): void => {
      if (anchorId !== undefined) {
        selectionAnchorRef.current = anchorId;
      }
      onSelectionChange?.(ids);
    },
    [onSelectionChange],
  );

  const handleBarSelect = React.useCallback(
    (event: SchedulerUiEvent, modifiers: { ctrl: boolean; shift: boolean }): void => {
      if (modifiers.shift) {
        // Range in flattened row-then-time order from the anchor.
        const anchorId = selectionAnchorRef.current;
        const anchorIndex = selectable.findIndex(
          (candidate) => candidate.id === anchorId,
        );
        const targetIndex = selectable.findIndex(
          (candidate) => candidate.id === event.id,
        );
        if (anchorIndex >= 0 && targetIndex >= 0) {
          const [from, to] =
            anchorIndex <= targetIndex
              ? [anchorIndex, targetIndex]
              : [targetIndex, anchorIndex];
          applySelection(
            selectable.slice(from, to + 1).map((candidate) => candidate.id),
          );
          return;
        }
        applySelection([event.id], event.id);
        return;
      }
      if (modifiers.ctrl) {
        const next = new Set(selection);
        if (next.has(event.id)) {
          next.delete(event.id);
        } else {
          next.add(event.id);
        }
        applySelection([...next], event.id);
        return;
      }
      applySelection([event.id], event.id);
    },
    [selectable, selection, applySelection],
  );

  const selectedEvents = React.useMemo(
    () => selectable.filter((candidate) => selection.has(candidate.id)),
    [selectable, selection],
  );

  const handleKeyDown = (keyEvent: React.KeyboardEvent<HTMLDivElement>): void => {
    if (selectable.length === 0) {
      return;
    }
    // The focused item is the anchor when set, else the first selected.
    const focusId = selectionAnchorRef.current ?? selectedEvents[0]?.id;
    const currentIndex = selectable.findIndex(
      (candidate) => candidate.id === focusId && selection.has(candidate.id),
    );

    if (keyEvent.key === "ArrowRight" || keyEvent.key === "ArrowDown") {
      keyEvent.preventDefault();
      const next =
        selectable[Math.min(currentIndex + 1, selectable.length - 1)] ??
        selectable[0];
      if (next) {
        applySelection([next.id], next.id);
      }
      return;
    }
    if (keyEvent.key === "ArrowLeft" || keyEvent.key === "ArrowUp") {
      keyEvent.preventDefault();
      const previous =
        currentIndex <= 0 ? selectable[0] : selectable[currentIndex - 1];
      if (previous) {
        applySelection([previous.id], previous.id);
      }
      return;
    }
    if (keyEvent.key === "Enter" && selectedEvents.length === 1) {
      keyEvent.preventDefault();
      const only = selectedEvents[0];
      if (only) {
        onOpenEvent?.(only);
      }
      return;
    }
    if (
      (keyEvent.key === "Delete" || keyEvent.key === "Backspace") &&
      selectedEvents.length > 0
    ) {
      keyEvent.preventDefault();
      // Pins protect against deletion too; unpin first.
      const deletable = selectedEvents.filter((event) => !isDeleteLocked(event));
      if (deletable.length === 0) {
        return;
      }
      if (deletable.length > 1 && onDeleteEvents) {
        onDeleteEvents(deletable);
      } else {
        for (const event of deletable) {
          onDeleteEvent?.(event);
        }
      }
      applySelection([]);
    }
  };

  const previewByRow = (resourceId: string): DragPreview | undefined =>
    preview && preview.result.resourceId === resourceId ? preview : undefined;

  const boundaryMarks = React.useMemo(
    () =>
      (props.periodBoundaries ?? [])
        .filter(
          (boundary) =>
            boundary >= timeWindow.start && boundary <= timeWindow.end,
        )
        .map((boundary) => ({
          date: boundary,
          offset: dateToOffset(boundary, timeWindow, pxPerHour),
        })),
    [pxPerHour, props.periodBoundaries, timeWindow],
  );
  const boundaryOffsets = React.useMemo(
    () => boundaryMarks.map((mark) => mark.offset),
    [boundaryMarks],
  );
  /*
   * The week band names where a new roster period starts ("Period from 16 Nov"). A week that
   * starts on the same day leads the tick ("W47 · Period from 16 Nov"). The words always sit
   * right of the line: with too little room before the window's end the tick says only its week
   * ("W49"), and with less still it keeps the line and drops the words. So does a tick that
   * would run into the one before it. A week label hides where it would collide with a tick or
   * not fit its own span.
   */
  const periodTicks = React.useMemo(() => {
    if (!showWeekBand) {
      return [];
    }
    let lastEnd = Number.NEGATIVE_INFINITY;
    // A tick's width: its text, its 6px padding on each side and its 2px line.
    const tickWidth = (text: string): number => labelWidth(text, `600 12px ${boardFont}`) + 14;
    return boundaryMarks.map((mark) => {
      const week = weekSpans.find((span) => Math.abs(span.left - mark.offset) < 1);
      const period = formatString(strings.periodBoundaryLabel, {
        date: formatDateLabel(mark.date, dateNames),
      });
      const room = canvasWidth - mark.offset;
      const full = tickWidth(week ? `${week.label} · ${period}` : period);
      const weekOnly = week ? tickWidth(week.label) : Number.POSITIVE_INFINITY;
      const words: "full" | "week" | "none" = full <= room ? "full" : weekOnly <= room ? "week" : "none";
      const range = [mark.offset, mark.offset + (words === "full" ? full : words === "week" ? weekOnly : 0)] as const;
      const shown = words !== "none" && range[0] >= lastEnd - 0.5;
      if (shown) {
        lastEnd = range[1];
      }
      return {
        left: mark.offset,
        period: words === "full" ? period : undefined,
        range,
        shown,
        week: week?.label,
        weekLeft: week?.left,
      };
    });
  }, [boardFont, boundaryMarks, canvasWidth, dateNames, showWeekBand, strings.periodBoundaryLabel, weekSpans]);
  const shownTicks = periodTicks.filter((tick) => tick.shown);
  const weekLabelShown = (span: { readonly label: string; readonly left: number; readonly width: number }): boolean => {
    // A week that starts a period is named in its tick.
    if (shownTicks.some((tick) => tick.weekLeft === span.left)) {
      return false;
    }
    const width = labelWidth(span.label, `600 12px ${boardFont}`);
    // As a tick's words do: the span holds the label after its 8px and 4px clear of the next line.
    if (span.width < width + 12) {
      return false;
    }
    const range = [span.left + 8, span.left + 8 + width] as const;
    return !shownTicks.some((tick) => overlaps(range, tick.range));
  };
  // An hour label the viewport's edge would cut hides; it shows whole once scrolled into view.
  const tickLabelShown = (cell: { readonly date: Date }, label: string): boolean => {
    if (visibleWidth <= 0) {
      return true;
    }
    const cellWidth = (resolution.labelMinutes / 60) * pxPerHour;
    const centre = dateToOffset(cell.date, timeWindow, pxPerHour) + cellWidth / 2;
    const half = labelWidth(label, `12px ${boardFont}`) / 2;
    const [start, end] = [centre - half, centre + half];
    const cutAt = (edge: number): boolean => start < edge - 0.5 && end > edge + 0.5;
    return !cutAt(scrollLeft) && !cutAt(scrollLeft + visibleWidth);
  };
  // The neighbouring day at each edge of the day strip, for a host that asks (edgeDays): its name, and its width.
  const edgeCues = React.useMemo((): { readonly after?: string; readonly before?: string; readonly beforeWidth?: number; readonly marked?: "before" | "after" } => {
    if (edgeDays !== true || !wideDays) {
      return {};
    }
    const beyond = daysBeyondEdges(scrollLeft, visibleWidth, dayWidth, dayCells.length);
    const nameOf = (index: number | undefined): string | undefined => {
      const cell = index === undefined ? undefined : dayCells[index];
      return cell ? formatDayLabelToFit(cell.date, dayWidth, dateNames) : undefined;
    };
    const before = nameOf(beyond.before);
    const after = nameOf(beyond.after);
    // A cue that names the day a panel beside the view shows carries that day's pin.
    const shows = (index: number | undefined): boolean => {
      const cell = index === undefined ? undefined : dayCells[index];
      return cell !== undefined && panelDay !== undefined && isSameDay(cell.date, panelDay.marked);
    };
    const marked = shows(beyond.before) ? ("before" as const) : shows(beyond.after) ? ("after" as const) : undefined;
    // A cue's words and its 8px on each side; the pin's 16px where it has one.
    const cueWidth = (text: string | undefined, pinned = false): number => (text === undefined ? 0 : Math.ceil(labelWidth(`‹ ${text}`, `12px ${boardFont}`)) + 16 + (pinned ? 16 : 0));
    // A board too narrow for the two cues and a day's own name between them names no neighbour: the day in view comes first.
    const ownWidth = Math.ceil(labelWidth(formatDayLabelToFit(timeWindow.start, dayWidth, dateNames), `600 12px ${boardFont}`)) + 24;
    if (cueWidth(before, marked === "before") + ownWidth + cueWidth(after, marked === "after") > visibleWidth) {
      return {};
    }
    return {
      ...(after !== undefined ? { after: `${after} ›` } : {}),
      ...(before !== undefined ? { before: `‹ ${before}` } : {}),
      // The day's own name starts after the cue.
      beforeWidth: cueWidth(before, marked === "before"),
      ...(marked ? { marked } : {}),
    };
  }, [boardFont, dateNames, dayCells, dayWidth, edgeDays, panelDay, scrollLeft, timeWindow.start, visibleWidth, wideDays]);
  const nowOffset =
    now && now >= timeWindow.start && now <= timeWindow.end
      ? dateToOffset(now, timeWindow, pxPerHour)
      : undefined;

  const virtualRange = React.useMemo(
    () => computeVisibleEntryRange(displayEntries, scrollTop, viewportHeight),
    [displayEntries, scrollTop, viewportHeight],
  );
  const visibleEntries = React.useMemo(
    () => displayEntries.slice(virtualRange.startIndex, virtualRange.endIndex),
    [displayEntries, virtualRange.startIndex, virtualRange.endIndex],
  );
  // The host hears which resources' rows are drawn, once for each change of that list (OnRowsInView).
  const rowsInViewKey = React.useMemo(
    () => resourcesInRange(displayEntries, virtualRange, (entry) => (entry.kind === "row" || entry.kind === "lane" ? entry.row?.resource.id : undefined)).join("\n"),
    [displayEntries, virtualRange],
  );
  const onRowsInViewRef = React.useRef(onRowsInView);
  onRowsInViewRef.current = onRowsInView;
  React.useEffect(() => {
    onRowsInViewRef.current?.(rowsInViewKey === "" ? [] : rowsInViewKey.split("\n"));
  }, [rowsInViewKey]);

  return (
    <div className="chrona-sched__timeline-wrap">
    <div
      aria-label={strings.timelineLabel}
      aria-rowcount={displayEntries.length}
      className="chrona-sched__timeline"
      onKeyDown={handleKeyDown}
      onKeyDownCapture={noteUserScroll}
      onPointerDownCapture={notePointerDown}
      onScroll={handleScroll}
      onTouchStartCapture={noteUserScroll}
      onWheelCapture={noteUserScroll}
      ref={scrollRef}
      role="grid"
      tabIndex={0}
    >
      <div
        className="chrona-sched__timeline-grid"
        style={{
          gridTemplateColumns: `${labelColumnWidth}px 1fr`,
          minWidth: canvasWidth + labelColumnWidth,
        }}
      >
        <div className="chrona-sched__corner" />
        <div
          className="chrona-sched__axis"
          style={{ height: headerHeight, width: canvasWidth }}
        >
          {showWeekBand ? (
            <div className="chrona-sched__axis-weeks">
              {weekSpans.map((span) => (
                <div
                  className="chrona-sched__axis-cell chrona-sched__tick chrona-sched__tick--week"
                  key={span.left}
                  style={{ width: span.width }}
                >
                  {/* Sticky: a week cell can be wider than the viewport. A label that would not fit hides. */}
                  {weekLabelShown(span) ? (
                    <span
                      className="chrona-sched__tick-label"
                      style={{ left: labelColumnWidth + 8 }}
                    >
                      {span.label}
                    </span>
                  ) : null}
                </div>
              ))}
              {periodTicks.map((tick) =>
                tick.shown ? (
                  <div
                    className="chrona-sched__period-tick"
                    data-testid="period-tick"
                    key={`period-tick-${tick.left}`}
                    style={{ left: tick.left }}
                  >
                    {tick.week ? <span className="chrona-sched__period-tick-week">{tick.week}</span> : null}
                    {tick.period ? `${tick.week ? " · " : ""}${tick.period}` : null}
                  </div>
                ) : (
                  // No room for words: the line alone, through the band too.
                  <div
                    aria-hidden="true"
                    className="chrona-sched__period-tick chrona-sched__period-tick--bare"
                    key={`period-tick-${tick.left}`}
                    style={{ left: tick.left }}
                  />
                ),
              )}
            </div>
          ) : null}
          <div className="chrona-sched__axis-days">
            {edgeCues.before !== undefined ? (
              <span aria-hidden="true" className="chrona-sched__edge-day chrona-sched__edge-day--before" data-testid="edge-day-before" style={{ left: labelColumnWidth }}>
                <span>
                  {edgeCues.marked === "before" ? <Location12Filled aria-hidden="true" className="chrona-sched__day-pick-pin" /> : null}
                  {edgeCues.before}
                </span>
              </span>
            ) : null}
            {dayCells.map((cell) => (
              <div
                className={[
                  "chrona-sched__axis-cell chrona-sched__tick--day",
                  wideDays ? "chrona-sched__tick--day-wide" : "",
                  isSameDay(cell.date, todayStart) ? "chrona-sched__axis-cell--today" : "",
                  panelDay ? "chrona-sched__day-pick" : "",
                  panelDay && isSameDay(cell.date, panelDay.marked) ? "chrona-sched__day-pick--marked" : "",
                ].filter(Boolean).join(" ")}
                key={cell.date.getTime()}
                style={{ width: dayWidth }}
                {...(panelDay ? dayPickProps(panelDay, cell.date) : {})}
              >
                {wideDays ? (
                  // Sticky, like the week band: a wide day keeps its date in view while scrolling.
                  <span className="chrona-sched__tick-label" style={{ left: labelColumnWidth + 8 + (edgeCues.beforeWidth ?? 0) }}>
                    {panelDay && isSameDay(cell.date, panelDay.marked) ? <Location12Filled aria-hidden="true" className="chrona-sched__day-pick-pin" /> : null}
                    {formatDayLabelToFit(cell.date, dayWidth, dateNames)}
                  </span>
                ) : (
                  <React.Fragment>
                    {panelDay && isSameDay(cell.date, panelDay.marked) ? <Location12Filled aria-hidden="true" className="chrona-sched__day-pick-pin" /> : null}
                    {formatDayLabelToFit(cell.date, dayWidth, dateNames)}
                  </React.Fragment>
                )}
              </div>
            ))}
            {edgeCues.after !== undefined ? (
              <span aria-hidden="true" className="chrona-sched__edge-day chrona-sched__edge-day--after" data-testid="edge-day-after">
                <span>
                  {edgeCues.marked === "after" ? <Location12Filled aria-hidden="true" className="chrona-sched__day-pick-pin" /> : null}
                  {edgeCues.after}
                </span>
              </span>
            ) : null}
          </div>
          {dailyLabels ? null : (
            <div className="chrona-sched__axis-times">
              {timeCells.map((cell) => {
                const label = formatHourLabel(cell.date, hourFormat);
                return (
                  <div
                    className="chrona-sched__axis-cell chrona-sched__tick"
                    key={cell.date.getTime()}
                    style={{ width: (resolution.labelMinutes / 60) * pxPerHour }}
                  >
                    {tickLabelShown(cell, label) ? label : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {virtualRange.topSpacer > 0 ? (
          <div
            aria-hidden="true"
            style={{
              gridColumn: "1 / -1",
              height: virtualRange.topSpacer,
            }}
          />
        ) : null}
        {visibleEntries.map((entry) => {
          if (entry.kind === "header") {
            const groupName = entry.groupName ?? "Other";
            const collapseKey = entry.collapseKey ?? groupName;
            const isCollapsed = collapsedGroups.has(collapseKey);
            const headerClass =
              entry.depth === 1
                ? "chrona-sched__group-label chrona-sched__group-label--sub"
                : "chrona-sched__group-label";
            return (
              <React.Fragment key={`header-${collapseKey}`}>
                <button
                  aria-expanded={!isCollapsed}
                  className={headerClass}
                  onClick={() =>
                    setCollapsedGroups((previous) => {
                      const next = new Set(previous);
                      if (next.has(collapseKey)) {
                        next.delete(collapseKey);
                      } else {
                        next.add(collapseKey);
                      }
                      return next;
                    })
                  }
                  style={{ height: groupHeaderHeight }}
                  // The full name and count, for a name the column cuts off.
                  title={`${groupName === UNGROUPED ? strings.ungrouped : groupName} (${entry.memberCount ?? 0})`}
                  type="button"
                >
                  <span aria-hidden="true">{isCollapsed ? "▸" : "▾"}</span>{" "}
                  {(() => {
                    // Coloured by group: the swatch says which colour is this group's.
                    const swatch =
                      entry.depth === 0 && groupName !== UNGROUPED ? props.groupColor?.(groupName) : undefined;
                    return swatch ? (
                      <span aria-hidden="true" className="chrona-sched__group-swatch" data-testid="group-swatch" style={{ background: swatch }} />
                    ) : null;
                  })()}
                  <span className="chrona-sched__group-title">
                    <span className="chrona-sched__group-name">
                      {groupName === UNGROUPED ? strings.ungrouped : groupName} ({entry.memberCount})
                    </span>
                    {entry.collapsedOpen ? (
                      // Collapsing never hides open work: the group's open shifts in the window, counted beside its name.
                      <span
                        className="chrona-sched__group-open"
                        data-testid="collapsed-open"
                        title={formatString(strings.unscheduledLaneLabel, {
                          count: entry.collapsedOpen,
                        })}
                      >
                        <span aria-hidden="true">{entry.collapsedOpen}</span>
                        <span className="chrona-sched__sr-only">
                          {formatString(strings.unscheduledLaneLabel, {
                            count: entry.collapsedOpen,
                          })}
                        </span>
                      </span>
                    ) : null}
                  </span>
                </button>
                <div
                  className="chrona-sched__group-canvas"
                  style={{ height: groupHeaderHeight, width: canvasWidth }}
                >
                  {entry.depth === 0 ? renderStrip(entry.groupName) : null}
                </div>
              </React.Fragment>
            );
          }

          if (entry.kind === "coverage") {
            return (
              <React.Fragment key="coverage-strip">
                <div
                  className="chrona-sched__coverage-label"
                  style={{ height: groupHeaderHeight }}
                >
                  {strip?.label}
                </div>
                <div
                  className="chrona-sched__group-canvas"
                  style={{ height: groupHeaderHeight, width: canvasWidth }}
                >
                  {renderStrip(undefined)}
                </div>
              </React.Fragment>
            );
          }

          if (entry.kind === "lane" && entry.row) {
            const lane = entry.row;
            const laneHeight = lane.laneCount * laneRowHeight;
            return (
              <React.Fragment key={`lane-${entry.top}`}>
                <div
                  className="chrona-sched__lane-label"
                  style={{ height: laneHeight }}
                >
                  {formatString(strings.unscheduledLaneLabel, {
                    count: lane.events.length,
                  })}
                </div>
                <div
                  className="chrona-sched__lane-canvas"
                  data-testid="unscheduled-lane"
                  style={{ height: laneHeight, width: canvasWidth }}
                >
                  {nowOffset !== undefined ? (
                    <div
                      className="chrona-sched__now"
                      style={{ left: nowOffset }}
                    />
                  ) : null}
                  {boundaryOffsets.map((offset) => (
                    <div
                      className="chrona-sched__period-boundary"
                      key={`lane-boundary-${offset}`}
                      style={{ left: offset }}
                    />
                  ))}
                  {lane.events.map((positioned) => (
                    <button
                      aria-haspopup="menu"
                      aria-label={[
                        positioned.event.title,
                        formatTimeRange(
                          positioned.event.start,
                          positioned.event.end,
                        ),
                        // Everything in the lane is open: on call, an extension's kind, or needing cover.
                        openShiftNote(positioned.event, strings, kindOf) ?? strings.legendNeedsCover,
                        ...(positioned.event.requiredTags ?? []),
                        ...(openMarkOf(positioned.event) ? [openMarkOf(positioned.event)?.label ?? ""] : []),
                      ].join(", ")}
                      className={[
                        "chrona-sched__lane-bar",
                        // F24 Repair mode: an open on-call shift is backup cover, neutral as on the board.
                        isOpenOnCall(positioned.event) ? "chrona-sched__lane-bar--on-call-open" : "",
                        // An open shift of an extension's own kind: its look.
                        openKindOf(positioned.event, kindOf)
                          ? `chrona-sched__lane-bar--${openKindOf(positioned.event, kindOf)?.kind ?? ""}-open`
                          : "",
                        positioned.event.review === "proposed" ? "chrona-sched__bar--proposed" : "",
                      ].filter(Boolean).join(" ")}
                      data-event-id={positioned.event.id}
                      key={positioned.event.id}
                      onPointerDown={(downEvent) => {
                        if (!editable || downEvent.button !== 0) {
                          return;
                        }
                        pointerMovedRef.current = false;
                        pointerDownLeftRef.current = downEvent.clientX;
                        pointerDownTopRef.current = downEvent.clientY;
                        drag.begin(
                          beginLaneAssignSession(positioned.event),
                        );
                      }}
                      style={{
                        left: positioned.left,
                        top: positioned.lane * laneRowHeight + 5,
                        width: positioned.width,
                      }}
                      type="button"
                    >
                      <ShiftMarkGlyph mark={openMarkOf(positioned.event)} place="lead" />
                      <span className="chrona-sched__lane-bar-title">
                        {positioned.event.title}
                      </span>
                      <ShiftMarkGlyph mark={openMarkOf(positioned.event)} place="trail" />
                      {/* A short bar keeps its title whole; the time and the skills stay in its name and hover card. */}
                      {positioned.width >= 96 ? (
                        <span className="chrona-sched__bar-time">
                          {formatTimeRange(
                            positioned.event.start,
                            positioned.event.end,
                          )}
                        </span>
                      ) : null}
                      {(positioned.width >= 160 ? positioned.event.requiredTags ?? [] : []).map((tag) => {
                        const pill = tagPillStyle(tag, tagColors);
                        return (
                          <span
                            className={
                              pill
                                ? "chrona-sched__tag chrona-sched__tag--colored"
                                : "chrona-sched__tag"
                            }
                            key={tag}
                            style={pill}
                          >
                            {tag}
                          </span>
                        );
                      })}
                    </button>
                  ))}
                </div>
              </React.Fragment>
            );
          }

          const row = entry.row;
          if (!row) {
            return null;
          }
          const rowHeight = row.laneCount * config.rowHeight;
          const rowPreview = previewByRow(row.resource.id);
          const assignActive = drag.session?.kind === "assign";
          const sourceEvent = drag.session?.sourceEvent;
          const sessionMismatch =
            drag.session &&
            (drag.session.kind === "assign" || drag.session.kind === "move") &&
            sourceEvent &&
            fit
              ? misfitOf(fit, sourceEvent, row.resource)
              : false;
          // What an extension's row layer is handed (TimelineExtension.rowUnderlay, previewLabelKeepsClear).
          const underlayInput = (resource: SchedulerResource): RowUnderlayInput => ({
            boardFont,
            laneHeight: config.rowHeight,
            offset: (date) => dateToOffset(date, timeWindow, pxPerHour),
            pxPerHour,
            resource,
            rowHeight,
            window: timeWindow,
            ...(visibleWidth > 0 ? { visible: { left: scrollLeft, right: scrollLeft + visibleWidth } } : {}),
            ...(preview && sourceEvent ? { drag: { end: preview.result.end, eventId: sourceEvent.id, resourceId: preview.result.resourceId, start: preview.result.start } } : {}),
          });
          const rowCanvasClasses = [
            "chrona-sched__row-canvas",
            assignActive && !sessionMismatch
              ? "chrona-sched__row-canvas--droppable"
              : "",
            assignActive && rowPreview
              ? "chrona-sched__row-canvas--drop-hover"
              : "",
            sessionMismatch ? "chrona-sched__row-canvas--mismatch" : "",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <React.Fragment key={row.resource.id}>
              <div
                className="chrona-sched__resource-label"
                data-resource-id={row.resource.id}
                style={{ height: rowHeight }}
                {...resourceNameProps(nameOpens)}
              >
                <span className="chrona-sched__resource-name">
                  {row.resource.name}
                  {personMark?.(row.resource, { resources, window: timeWindow })}
                  {row.resource.capacityHours !== undefined ? (
                    <span className="chrona-sched__resource-load">
                      {assignedHours(events, row.resource.id, timeWindow)}/
                      {capacityForWindow(row.resource.capacityHours, timeWindow)}h
                    </span>
                  ) : null}
                </span>
                {row.resource.tags && row.resource.tags.length > 0 ? (
                  <span
                    className="chrona-sched__resource-tags"
                    title={row.resource.tags.join(", ")}
                  >
                    {row.resource.tags.map((tag) => (
                      <RolePill
                        colors={tagColors}
                        focusable
                        key={tag}
                        note={row.resource.tagNotes?.[tag]}
                        tag={tag}
                      />
                    ))}
                  </span>
                ) : null}
                {/* An extension's summary of the row (TimelineExtension.rowSummary): absent = the label as before. It is its
                    own hover target: the resource's card does not open over it (SchedulerSurface, data-hover-own). */}
                {rowSummaryOf(rowSummary, row.resource)}
              </div>
              <div
                className={rowCanvasClasses}
                onDoubleClick={handleCanvasDoubleClick}
                onPointerDown={handleCanvasPointerDown}
                role="row"
                style={{ height: rowHeight, width: canvasWidth }}
              >
                <div
                  aria-hidden="true"
                  className="chrona-sched__row-grid"
                  style={rowGridBackground}
                />
                {todayColumn ? (
                  <div
                    aria-hidden="true"
                    className="chrona-sched__today-col"
                    style={{
                      left: todayColumn.left,
                      width: todayColumn.width,
                    }}
                  />
                ) : null}
                {decorations
                  ? decorationsForResource(decorations, row.resource.id).map(
                      (decoration, decorationIndex) => {
                        const clampedStart = Math.max(
                          decoration.start.getTime(),
                          timeWindow.start.getTime(),
                        );
                        const clampedEnd = Math.min(
                          decoration.end.getTime(),
                          timeWindow.end.getTime(),
                        );
                        if (clampedEnd <= clampedStart) {
                          return null;
                        }
                        const left = dateToOffset(
                          new Date(clampedStart),
                          timeWindow,
                          pxPerHour,
                        );
                        const width =
                          dateToOffset(
                            new Date(clampedEnd),
                            timeWindow,
                            pxPerHour,
                          ) - left;
                        // An extension's content inside the span (TimelineExtension.decorationContent).
                        const content = decorationContent?.({
                          bars: row.events.filter((positioned) => positioned.lane === 0),
                          boardFont,
                          decoration,
                          span: { left, width },
                          stickyLeft: labelColumnWidth,
                        });
                        return (
                          <div
                            className={`chrona-sched__decoration chrona-sched__decoration--${decoration.kind}`}
                            key={`${decoration.kind}-${decorationIndex}-${clampedStart}`}
                            style={{ left, width }}
                            title={decoration.label}
                          >
                            {content ?? null}
                          </div>
                        );
                      },
                    )
                  : null}
                {/* An extension's layer behind the bars (TimelineExtension.rowUnderlay), with the drag's place: absent = none. */}
                {rowUnderlay?.(underlayInput(row.resource)) ?? null}
                {nowOffset !== undefined ? (
                  <div
                    className="chrona-sched__now"
                    style={{ left: nowOffset }}
                  />
                ) : null}
                {boundaryOffsets.map((offset) => (
                  <div
                    className="chrona-sched__period-boundary"
                    key={`boundary-${offset}`}
                    style={{ left: offset }}
                  />
                ))}
                {row.events.map((positioned) => {
                  const isDragSource =
                    drag.session?.sourceEvent?.id === positioned.event.id;
                  // A pin takes the edit handles away and shows the mark.
                  const isFixed = isDragLocked(positioned.event);
                  const isPinned = showsPin(positioned.event);
                  const fill = eventFill(positioned.event, statusColorRules);
                  const clipStart =
                    positioned.event.start.getTime() <
                    timeWindow.start.getTime();
                  const clipEnd =
                    positioned.event.end.getTime() > timeWindow.end.getTime();
                  const barClasses = [
                    "chrona-sched__bar",
                    openShiftClass(positioned.event, "bar", kindOf),
                    selection.has(positioned.event.id)
                      ? "chrona-sched__bar--selected"
                      : "",
                    isDragSource ? "chrona-sched__bar--drag-source" : "",
                    editable && !isFixed ? "chrona-sched__bar--editable" : "",
                    isPinned ? "chrona-sched__bar--pinned" : "",
                    positioned.event.flag ? "chrona-sched__bar--flagged" : "",
                    positioned.event.review === "proposed"
                      ? "chrona-sched__bar--proposed"
                      : "",
                    positioned.event.review === "ghost"
                      ? "chrona-sched__bar--ghost"
                      : "",
                    clipStart ? "chrona-sched__bar--clip-start" : "",
                    clipEnd ? "chrona-sched__bar--clip-end" : "",
                    readOnlyNote !== undefined && !editable ? "chrona-sched__bar--read-only-note" : "",
                  ]
                    .filter(Boolean)
                    .join(" ");
                  const shiftMark = shiftMarkOf(positioned.event);
                  const barTimes = formatTimeRange(positioned.event.start, positioned.event.end);
                  // For a host that asks (wholeBarTimes): the times show whole beside the title, or not at all.
                  const showsBarTimes =
                    wholeBarTimes !== true ||
                    barHoldsTimes(positioned.width, {
                      glyphs:
                        (isPinned ? 1 : 0) +
                        (positioned.event.flag ? 1 : 0) +
                        (positioned.event.night ? 1 : 0) +
                        (shiftMark && shiftMark.quiet !== true && shiftMark.leads !== true ? 1 : 0),
                      leadMark: shiftMark !== undefined && shiftMark.quiet !== true && shiftMark.leads === true,
                      time: labelWidth(barTimes, `12px ${boardFont}`),
                      title: labelWidth(positioned.event.title, `12px ${boardFont}`),
                    });
                  const barLabel = [
                    positioned.event.title,
                    formatTimeRange(
                      positioned.event.start,
                      positioned.event.end,
                    ),
                    ...(positioned.event.night ? [strings.nightShift] : []),
                    ...(shiftMark ? [shiftMark.label] : []),
                    ...(positioned.event.requiredTags ?? []),
                    ...normalizeGaps(positioned.event).map(
                      (gap) => gap.label ?? "break",
                    ),
                    ...(isPinned ? ["pinned"] : []),
                  ].join(", ");
                  return (
                    <button
                      aria-label={barLabel}
                      aria-selected={selection.has(positioned.event.id)}
                      className={barClasses}
                      data-event-id={positioned.event.id}
                      disabled={positioned.event.review === "ghost"}
                      key={positioned.event.id}
                      onClick={(clickEvent) => {
                        const travelled = Math.abs(
                          clickEvent.clientX - pointerDownLeftRef.current,
                        );
                        if (
                          !pointerMovedRef.current &&
                          (Number.isNaN(travelled) ||
                            travelled <= dragStartThresholdPx)
                        ) {
                          handleBarSelect(positioned.event, {
                            ctrl: clickEvent.ctrlKey || clickEvent.metaKey,
                            shift: clickEvent.shiftKey,
                          });
                          onEventClick?.(positioned.event);
                        }
                      }}
                      onPointerDown={(downEvent) =>
                        handleBarPointerDown(
                          downEvent,
                          positioned.event,
                          positioned.left,
                          positioned.width,
                        )
                      }
                      role="gridcell"
                      title={readOnlyNote !== undefined && !editable ? readOnlyNote : undefined}
                      data-on-color={fill.color !== undefined ? "" : undefined}
                      data-tint={fill.borderLeftColor !== undefined ? "" : undefined}
                      style={{
                        ...fill,
                        height: config.rowHeight - 8,
                        left: positioned.left,
                        top: positioned.lane * config.rowHeight + 4,
                        width: positioned.width,
                      }}
                      type="button"
                    >
                      {gapFractions(positioned.event).map((fraction) => (
                        <span
                          className="chrona-sched__bar-gap"
                          key={fraction.gap.start.getTime()}
                          style={{
                            left: `${fraction.startFraction * 100}%`,
                            width: `${
                              (fraction.endFraction - fraction.startFraction) *
                              100
                            }%`,
                          }}
                          title={[
                            fraction.gap.label,
                            formatTimeRange(fraction.gap.start, fraction.gap.end),
                          ]
                            .filter(Boolean)
                            .join(" ")}
                        />
                      ))}
                      {editable && !isFixed && !isResizeLocked(positioned.event) && positioned.width > 30 ? (
                        <span
                          aria-hidden="true"
                          className="chrona-sched__bar-handle chrona-sched__bar-handle--start"
                          onPointerDown={(downEvent) => {
                            if (downEvent.button !== 0) {
                              return;
                            }
                            downEvent.preventDefault();
                            downEvent.stopPropagation();
                            scrollRef.current?.focus({ preventScroll: true });
                            pointerMovedRef.current = false;
                            pointerDownLeftRef.current = downEvent.clientX;
                            pointerDownTopRef.current = downEvent.clientY;
                            drag.begin(
                              beginResizeSession(positioned.event, "start"),
                            );
                          }}
                        />
                      ) : null}
                      {clipStart ? (
                        <span
                          aria-hidden="true"
                          className="chrona-sched__bar-clip chrona-sched__bar-clip--start"
                        >
                          ‹
                        </span>
                      ) : null}
                      <ShiftMarkGlyph mark={shiftMark} place="lead" />
                      {isPinned ? <PinGlyph /> : null}
                      {positioned.event.flag ? (
                        <FlagGlyph
                          title={flagReasonText(strings, positioned.event.flag)}
                        />
                      ) : null}
                      <span className={titleEllipsis ? "chrona-sched__bar-title--ellipsis" : undefined}>{positioned.event.title}</span>
                      {positioned.event.night ? <NightGlyph title={strings.nightShift} /> : null}
                      <ShiftMarkGlyph mark={shiftMark} place="trail" />
                      {showsBarTimes ? <span className="chrona-sched__bar-time">{barTimes}</span> : null}
                      {clipEnd ? (
                        <span
                          aria-hidden="true"
                          className="chrona-sched__bar-clip chrona-sched__bar-clip--end"
                        >
                          ›
                        </span>
                      ) : null}
                      {editable && !isFixed && !isResizeLocked(positioned.event) && positioned.width > 30 ? (
                        <span
                          aria-hidden="true"
                          className="chrona-sched__bar-handle chrona-sched__bar-handle--end"
                          onPointerDown={(downEvent) => {
                            if (downEvent.button !== 0) {
                              return;
                            }
                            downEvent.preventDefault();
                            downEvent.stopPropagation();
                            scrollRef.current?.focus({ preventScroll: true });
                            pointerMovedRef.current = false;
                            pointerDownLeftRef.current = downEvent.clientX;
                            pointerDownTopRef.current = downEvent.clientY;
                            drag.begin(
                              beginResizeSession(positioned.event, "end"),
                            );
                          }}
                        />
                      ) : null}
                    </button>
                  );
                })}
                {draftRange && draftRange.resourceId === row.resource.id ? (
                  <div
                    className="chrona-sched__preview chrona-sched__preview--allow chrona-sched__preview--draft"
                    style={{
                      height: config.rowHeight - 8,
                      left: dateToOffset(
                        draftRange.start,
                        timeWindow,
                        pxPerHour,
                      ),
                      top: 4,
                      width: Math.max(
                        dateToOffset(
                          draftRange.end,
                          timeWindow,
                          pxPerHour,
                        ) -
                          dateToOffset(
                            draftRange.start,
                            timeWindow,
                            pxPerHour,
                          ),
                        4,
                      ),
                    }}
                  >
                    <span>{strings.draftItem}</span>
                  </div>
                ) : null}
                {rowPreview ? (
                  <div
                    aria-label={rowPreview.verdict?.pending ? undefined : rowPreview.verdict?.reason}
                    className={`chrona-sched__preview chrona-sched__preview--${rowPreview.verdict?.pending ? "pending" : (rowPreview.verdict ? shownKind(rowPreview.verdict, takesBlockedChanges) : "pending")}`}
                    data-drop-check={rowPreview.verdict && !rowPreview.verdict.pending ? "checked" : "pending"}
                    title={rowPreview.verdict?.pending ? undefined : rowPreview.verdict?.reason}
                    style={{
                      height: config.rowHeight - 8,
                      left: dateToOffset(
                        rowPreview.result.start,
                        timeWindow,
                        pxPerHour,
                      ),
                      top: 4,
                      width: Math.max(
                        dateToOffset(
                          rowPreview.result.end,
                          timeWindow,
                          pxPerHour,
                        ) -
                          dateToOffset(
                            rowPreview.result.start,
                            timeWindow,
                            pxPerHour,
                          ),
                        4,
                      ),
                    }}
                  >
                    {/* With a reason, the words sit in a label beside the box, which keeps its true width;
                        the label goes on the box's left when the box is in the right half of what is in view.
                        A host that asks (previewLabelInFreeSpace) has it placed in free space instead. */}
                    {(() => {
                      const viewWidth = visibleWidth > 0 ? visibleWidth : dateToOffset(timeWindow.end, timeWindow, pxPerHour);
                      const previewLeft = dateToOffset(rowPreview.result.start, timeWindow, pxPerHour);
                      const previewEnd = dateToOffset(rowPreview.result.end, timeWindow, pxPerHour);
                      const previewRight = Math.max(previewLeft + 4, previewEnd);
                      const spot =
                        previewLabelInFreeSpace === true && rowPreview.verdict?.reason
                          ? previewLabelSpot(
                              { left: previewLeft, right: previewRight },
                              [
                                ...row.events
                                  .filter((positioned) => positioned.lane === 0 && positioned.event.id !== drag.session?.sourceEvent?.id)
                                  .map((positioned) => ({ left: positioned.left, right: positioned.left + positioned.width })),
                                // An extension's stretches to keep clear (TimelineExtension.previewLabelKeepsClear): absent = none.
                                ...(previewLabelKeepsClear?.(underlayInput(row.resource)) ?? []),
                              ],
                              previewLabelWidth,
                              { left: scrollLeft, right: scrollLeft + viewWidth },
                              previewLabelNeighbours(displayEntries, entry, row),
                            )
                          : undefined;
                      const atStart = spot ? spot.side === "before" : (previewLeft + previewEnd) / 2 - scrollLeft > viewWidth / 2;
                      return (
                    <span
                      ref={spot ? previewLabelRef : undefined}
                      style={spot ? { left: spot.offset, right: "auto" } : undefined}
                      className={
                        rowPreview.verdict?.reason
                          ? `chrona-sched__preview-label${
                              spot?.side === "above"
                                ? " chrona-sched__preview-label--above"
                                : spot?.side === "below"
                                  ? " chrona-sched__preview-label--below"
                                  : atStart
                                    ? " chrona-sched__preview-label--start"
                                    : ""
                            }`
                          : "chrona-sched__preview-inline"
                      }
                    >
                      <span>
                        {formatTimeRange(
                          rowPreview.result.start,
                          rowPreview.result.end,
                        )}
                      </span>
                      {rowPreview.groupCount > 1 ? (
                        <span className="chrona-sched__preview-count">
                          x{rowPreview.groupCount}
                        </span>
                      ) : null}
                      {rowPreview.verdict?.reason ? (
                        <span className="chrona-sched__preview-reason">
                          {rowPreview.verdict?.reason}
                        </span>
                      ) : null}
                    </span>
                      );
                    })()}
                  </div>
                ) : null}
              </div>
            </React.Fragment>
          );
        })}
        {virtualRange.bottomSpacer > 0 ? (
          <div
            aria-hidden="true"
            style={{
              gridColumn: "1 / -1",
              height: virtualRange.bottomSpacer,
            }}
          />
        ) : null}
      </div>
      {displayEntries.length > 0 ? (
        /*
         * The room under the last row, where a host scrolls the rows and its board is taller than they are (rowsFollow.ts;
         * styles.css shows it for such a host alone): the grid's lines, today's column, the non-working time of every
         * row, the line of now and the period lines run on to the view's foot, so the board does not end in a blank band.
         * It holds no row and takes no pointer.
         */
        <div
          aria-hidden="true"
          className="chrona-sched__timeline-rest"
          data-testid="timeline-rest"
          style={{ gridTemplateColumns: `${labelColumnWidth}px 1fr`, minWidth: canvasWidth + labelColumnWidth }}
        >
          <div className="chrona-sched__timeline-rest-label" />
          <div className="chrona-sched__timeline-rest-canvas" style={{ width: canvasWidth }}>
            <div className="chrona-sched__row-grid" style={rowGridBackground} />
            {todayColumn ? <div className="chrona-sched__today-col" style={{ left: todayColumn.left, width: todayColumn.width }} /> : null}
            {(decorations ?? []).map((decoration, decorationIndex) => {
              if (decoration.kind !== "nonWorking" || decoration.resourceId !== undefined) {
                return null;
              }
              const clampedStart = Math.max(decoration.start.getTime(), timeWindow.start.getTime());
              const clampedEnd = Math.min(decoration.end.getTime(), timeWindow.end.getTime());
              if (clampedEnd <= clampedStart) {
                return null;
              }
              const left = dateToOffset(new Date(clampedStart), timeWindow, pxPerHour);
              const width = dateToOffset(new Date(clampedEnd), timeWindow, pxPerHour) - left;
              return <div className="chrona-sched__decoration chrona-sched__decoration--nonWorking" key={`${decorationIndex}-${clampedStart}`} style={{ left, width }} />;
            })}
            {nowOffset !== undefined ? <div className="chrona-sched__now" style={{ left: nowOffset }} /> : null}
            {boundaryOffsets.map((offset) => (
              <div className="chrona-sched__period-boundary" key={`rest-boundary-${offset}`} style={{ left: offset }} />
            ))}
          </div>
        </div>
      ) : null}
      {resources.length === 0 && openInWindow.length === 0 ? (
        // Sibling of the wide grid, not a child: a block here is as wide
        // as the scrollport (not the canvas), and sticky keeps it in view
        // however far the axis is scrolled.
        <div className="chrona-sched__empty chrona-sched__empty--pinned">
          <span>{strings.emptyResources}</span>
          {props.emptyAction}
        </div>
      ) : null}
    </div>
    {onLabelColumnWidthChange ? (
      <VerticalSplitter
        ariaLabel={strings.resizeResources}
        defaultValue={defaultLabelColumnWidth}
        max={labelColumnMaxWidth}
        min={labelColumnMinWidth}
        onChange={onLabelColumnWidthChange}
        style={{ left: labelColumnWidth - 3 }}
        toWidth={(clientX) =>
          clientX -
          (scrollRef.current?.getBoundingClientRect().left ?? 0)
        }
        value={labelColumnWidth}
      />
    ) : null}
    </div>
  );
}
