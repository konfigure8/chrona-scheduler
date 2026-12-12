import * as React from "react";

import { formatClockRange } from "./clock";
import { useDragController } from "./dragContext";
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
  beginMoveSession,
  beginResizeSession,
  computeDragResult,
  dragResultChangesEvent,
  type ChangeVerdict,
  type DragResult,
  type DragSession,
  type OnDragAim,
  type ValidateChange,
} from "./interactions";
import { buildRosterDays } from "./rosterLayout";
import { isDragLocked, isResizeLocked, showsPin } from "./locks";
import { gapFractions } from "./spans";
import { NightGlyph } from "./NightGlyph";
import { ShiftMarkGlyph, useOpenShiftKind, useShiftMarks } from "./ShiftMark";
import { PinGlyph } from "./PinGlyph";
import { dateNamesFrom } from "./dateNames";
import { useResourceOpens } from "./resourceOpen";
import { isOpenOnCall, openKindOf, openShiftClass, openShiftNote } from "./solve";
import { useSchedulerStrings } from "./strings";
import {
  formatHourLabel,
  offsetToDate,
  resolveTimeResolution,
  snapDate,
  VERTICAL_RESOLUTION_LIMITS,
  type HourFormat,
} from "./timeAxis";
import { useBoardExtension } from "./extension";
import { floatLabelPlacement, floatLabelSide, packEventLanes } from "./timelineLayout";
import {
  isSameDay,
  eventFill,
  resolveVerticalHourRange,
  type StatusColorRule,
} from "./viewConfig";
import type { TimelineChange } from "./ChronaTimeline";
import { decorationsForResource, type RowDecoration } from "./decorations";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  TimeWindow,
} from "./types";

interface VerticalColumn {
  readonly events: readonly SchedulerUiEvent[];
  readonly key: string;
  /** Set when the column IS a resource (top-down); drops reassign to it. */
  readonly resourceId?: string;
  readonly showResourceName: boolean;
  readonly title: string;
  readonly window: TimeWindow;
}

interface VerticalGridProps {
  /** Spans drawn in a resource's column under its work, as the timeline draws them on a row (decorations.ts). */
  readonly decorations?: readonly RowDecoration[];
  readonly columns: readonly VerticalColumn[];
  readonly draftRange?: DragResult;
  readonly editable?: boolean;
  /** A read-only board takes a click on a bar as a pick (SchedulerSurfaceProps.pickReadOnly). Absent = it takes none, as before. */
  readonly pickReadOnly?: boolean;
  /** Why a read-only board takes no drag (SchedulerSurfaceProps.readOnlyNote). Absent = no title, as before. */
  readonly readOnlyNote?: string;
  /** Shown when there are no columns (e.g. no resources configured). */
  readonly emptyMessage?: string;
  /** Under the empty message: what to do about it (an extension's action). */
  readonly emptyAction?: React.ReactNode;
  readonly endHour: number;
  readonly hourFormat: HourFormat;
  readonly onDraftRange?: (result: DragResult) => void;
  readonly onEventChange?: (change: TimelineChange) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  /** The ids of the selected items: each shows the selection ring a selected bar of the timeline has. Absent = no item shows a selection, as before. */
  readonly selectedIds?: ReadonlySet<string>;
  readonly pxPerHourVertical: number;
  readonly resourcesById: ReadonlyMap<string, SchedulerResource>;
  /** Effective time scale: slot gridlines and snapping follow it. */
  readonly slotMinutes?: number;
  readonly snapMinutes: number;
  readonly startHour: number;
  readonly statusColorRules?: readonly StatusColorRule[];
  readonly today?: Date;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  readonly validateChange?: ValidateChange;
  /**
   * A drop preview's words float in a label beside its column, outside the preview, in free space, so none is cut
   * (ui-gate round 3, finding 4; ChronaTimelineProps.previewLabelInFreeSpace's twin). Absent = inside the preview, as before.
   */
  readonly previewLabelInFreeSpace?: boolean;
}

interface VerticalPreview {
  readonly columnKey: string;
  readonly height: number;
  readonly label: string;
  readonly top: number;
  /** Absent until the pointer has rested on the target and the check has run: the neutral outline, no mark, no reason. */
  readonly verdict?: ChangeVerdict;
  /**
   * With previewLabelInFreeSpace and a reason: the side of the column its label floats on, outside the preview, whole
   * (ui-gate round 3, finding 4). Absent = the words sit inside the preview, as before.
   */
  readonly labelSide?: "after" | "before";
  /** With labelSide: the label's middle, in pixels from the preview's top. */
  readonly labelTop?: number;
}

/** A floated label's height and the gap it keeps, for the band beside a preview it is judged in. */
const FLOAT_LABEL_HALF_PX = 12;
/** A character of a floated label's 12px text, roughly, for the columns it would lie over. */
const FLOAT_LABEL_CHAR_PX = 6.5;

const minimumLaneWidthPx = 96;
const resizeZonePx = 8;
const dragThresholdPx = 3;

function VerticalGrid(props: VerticalGridProps): JSX.Element {
  const {
    columns,
    decorations,
    draftRange,
    editable = true,
    pickReadOnly,
    readOnlyNote,
    emptyMessage,
    endHour,
    hourFormat,
    onDraftRange,
    onEventChange,
    onEventClick,
    selectedIds,
    pxPerHourVertical,
    resourcesById,
    slotMinutes,
    snapMinutes,
    startHour,
    statusColorRules,
    today,
    onDragAim,
    validateChange,
    previewLabelInFreeSpace,
  } = props;
  const columnHeight = (endHour - startHour) * pxPerHourVertical;
  /*
   * A floated drop label (previewLabelInFreeSpace) stays inside the board's visible area, right of the sticky hours
   * (ui-gate round 6): measured at its natural width each draw, then placed by floatLabelPlacement on the side the
   * drag chose, the other side, or wrapped against the edge. Only the opt-in label is touched.
   */
  const floatLabelRef = React.useRef<HTMLSpanElement | null>(null);
  React.useLayoutEffect(() => {
    const label = floatLabelRef.current;
    const preview = label?.parentElement;
    const board = label?.closest<HTMLElement>(".chrona-sched__vertical");
    if (!label || !preview || !board) {
      return;
    }
    label.style.removeProperty("left");
    label.style.removeProperty("right");
    label.style.removeProperty("width");
    label.classList.remove("chrona-sched__preview-label--wrap");
    const boardBox = board.getBoundingClientRect();
    const hours = board.querySelector(".chrona-sched__vertical-hours")?.getBoundingClientRect();
    const viewLeft = boardBox.left + board.clientLeft;
    const view = { left: Math.max(viewLeft, hours?.right ?? viewLeft), right: viewLeft + board.clientWidth };
    const box = preview.getBoundingClientRect();
    const preferred = label.classList.contains("chrona-sched__preview-label--start") ? "before" : "after";
    const placed = floatLabelPlacement({ left: box.left, right: box.right }, label.offsetWidth, view, preferred);
    label.style.left = `${placed.offset}px`;
    label.style.right = "auto";
    if (placed.width !== undefined) {
      label.style.width = `${placed.width}px`;
      label.classList.add("chrona-sched__preview-label--wrap");
    }
  });
  // Ruled 2026-09-26: the resolution follows the zoom, and a drag snaps to the visible slot.
  const resolution = React.useMemo(
    () => resolveTimeResolution(pxPerHourVertical, slotMinutes ?? 30, VERTICAL_RESOLUTION_LIMITS),
    [pxPerHourVertical, slotMinutes],
  );
  const labelHours = Math.max(1, Math.round(resolution.labelMinutes / 60));
  const hours = Array.from(
    { length: endHour - startHour },
    (_, index) => startHour + index,
  ).filter((hour) => hour % labelHours === 0);
  /*
   * Hour and sub-hour slot lines are painted with repeating gradients,
   * not one div per line: a 5-minute scale across a week would otherwise
   * render thousands of nodes (the same regression the timeline hit).
   */
  const canvasGridBackground = React.useMemo(() => {
    const labelHeight = (resolution.labelMinutes / 60) * pxPerHourVertical;
    const showSlots = resolution.slotMinutes < resolution.labelMinutes;
    const labelLayer = `linear-gradient(to bottom, ${
      showSlots ? "var(--csui-stroke)" : "var(--csui-surface-hover)"
    } 1px, transparent 1px)`;
    if (!showSlots) {
      return {
        backgroundImage: labelLayer,
        backgroundSize: `100% ${labelHeight}px`,
      };
    }
    const slotHeight = (resolution.slotMinutes / 60) * pxPerHourVertical;
    const slotLayer =
      "linear-gradient(to bottom, var(--csui-surface-hover) 1px, transparent 1px)";
    return {
      backgroundImage: `${labelLayer}, ${slotLayer}`,
      backgroundSize: `100% ${labelHeight}px, 100% ${slotHeight}px`,
    };
  }, [resolution.labelMinutes, resolution.slotMinutes, pxPerHourVertical]);

  const strings = useSchedulerStrings();
  // A host that opens a resource's record from its name: a column's title takes focus. Every other host: as before.
  const nameOpens = useResourceOpens();
  const shiftMarkOf = useShiftMarks();
  const kindOf = useOpenShiftKind();
  // Every time the columns write reads in the user's hour format.
  const formatTimeRange = (start: Date, end: Date): string => formatClockRange(start, end, hourFormat);
  const drag = useDragController();
  const fit = useBoardExtension()?.fit;
  // An extension that asks for its person marks at the head of a column (BoardExtension.personMarkOnColumns); none otherwise.
  const boardExtension = useBoardExtension();
  const markedColumns = boardExtension?.personMarkOnColumns === true ? boardExtension.personMark : undefined;
  const columnMark = (column: VerticalColumn): React.ReactNode => {
    const resource = markedColumns && column.resourceId !== undefined ? resourcesById.get(column.resourceId) : undefined;
    return resource && markedColumns ? markedColumns(resource, { resources: [...resourcesById.values()], window: column.window }) : null;
  };
  const takesBlockedChanges = useBoardExtension()?.takesBlockedChanges;
  const canvasRefs = React.useRef(new Map<string, HTMLDivElement>());
  const pointerMovedRef = React.useRef(false);
  const pointerDownXRef = React.useRef(0);
  const pointerDownYRef = React.useRef(0);
  const longPressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const [preview, setPreview] = React.useState<VerticalPreview | undefined>();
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

  const geometryFor = React.useCallback(
    (column: VerticalColumn) => ({
      pxPerHour: pxPerHourVertical,
      snapMinutes: resolution.slotMinutes,
      window: column.window,
    }),
    [pxPerHourVertical, resolution.slotMinutes],
  );

  const hitTestColumn = React.useCallback(
    (
      clientX: number,
      clientY: number,
    ): { column: VerticalColumn; offsetY: number } | undefined => {
      for (const column of columns) {
        const element = canvasRefs.current.get(column.key);
        if (!element) {
          continue;
        }
        const rect = element.getBoundingClientRect();
        if (
          clientX >= rect.left &&
          clientX < rect.right &&
          clientY >= rect.top - 40 &&
          clientY < rect.bottom + 40
        ) {
          return { column, offsetY: clientY - rect.top };
        }
      }
      return undefined;
    },
    [columns],
  );

  const processUp = React.useCallback(
    (upEvent: PointerEvent, session: DragSession): void => {
      setPreview(undefined);
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
      const hit = hitTestColumn(upEvent.clientX, upEvent.clientY);
      if (!hit) {
        return;
      }
      const result = computeDragResult(
        session,
        {
          left: hit.offsetY,
          resourceId:
            hit.column.resourceId ?? session.sourceEvent?.resourceId,
        },
        geometryFor(hit.column),
      );
      if (!result) {
        return;
      }
      if (session.kind === "create") {
        if (pointerMovedRef.current) {
          onDraftRange?.(result);
        }
        return;
      }
      if (session.sourceEvent && !pointerMovedRef.current) {
        return;
      }
      if (
        session.sourceEvent &&
        !dragResultChangesEvent(session.sourceEvent, result)
      ) {
        return;
      }
      const verdict =
        validateChange?.(session.sourceEvent, result) ?? allowVerdict;
      if (refusesChange(verdict, takesBlockedChanges)) {
        return;
      }
      onEventChange?.({ event: session.sourceEvent, result, verdict });
    },
    [hitTestColumn, geometryFor, validateChange, onEventChange, takesBlockedChanges],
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
    const left = (): void => onDragAimRef.current?.(undefined);

    const handleMove = (moveEvent: PointerEvent): void => {
      pointerMovedRef.current =
        pointerMovedRef.current ||
        Math.abs(moveEvent.clientY - pointerDownYRef.current) >
          dragThresholdPx ||
        Math.abs(moveEvent.clientX - pointerDownXRef.current) >
          dragThresholdPx;
      const hit = hitTestColumn(moveEvent.clientX, moveEvent.clientY);
      if (!hit) {
        restingCheck.cancel(left);
        setPreview(undefined);
        return;
      }
      const result = computeDragResult(
        session,
        {
          left: hit.offsetY,
          resourceId:
            hit.column.resourceId ?? session.sourceEvent?.resourceId,
        },
        geometryFor(hit.column),
      );
      if (!result) {
        restingCheck.cancel(left);
        setPreview(undefined);
        return;
      }
      // The target is checked once the pointer has rested on it (interactions.ts, RestingCheck): until then its
      // preview carries no verdict and no reason, and the drop checks its own target.
      const key = dragTargetKey(result, hit.column.key);
      const place = (checked: ChangeVerdict | undefined): void => {
      // The host can't check yet (ChangeVerdict.pending): the preview is drawn as one that is not checked.
      const verdict = checked?.pending ? undefined : checked;
      const columnWindow = hit.column.window;
      const clampedStart = Math.max(
        result.start.getTime(),
        columnWindow.start.getTime(),
      );
      const clampedEnd = Math.min(
        result.end.getTime(),
        columnWindow.end.getTime(),
      );
      const top =
        ((clampedStart - columnWindow.start.getTime()) / 3_600_000) *
        pxPerHourVertical;
      const height = Math.max(
        ((clampedEnd - clampedStart) / 3_600_000) * pxPerHourVertical,
        12,
      );
      // Its label beside the column, on the side with room and no work in the label's band.
      let labelSide: VerticalPreview["labelSide"];
      let labelTop: number | undefined;
      if (previewLabelInFreeSpace === true && verdict?.reason) {
        const canvas = canvasRefs.current.get(hit.column.key);
        const view = canvas?.closest(".chrona-sched__vertical")?.getBoundingClientRect();
        const box = canvas?.getBoundingClientRect();
        const inRightHalf = view && box ? box.left + box.width / 2 > view.left + view.width / 2 : false;
        const middle = top + height / 2;
        // The columns the label would lie over on each side, by the label's rough width (12px text, its padding), and
        // whether any has work in the label's band; no column on a side counts as taken.
        const labelPx = (verdict.reason.length + 14) * FLOAT_LABEL_CHAR_PX + 24;
        const hourMs = 3_600_000 / pxPerHourVertical;
        const busy = (column: VerticalColumn, centre: number): boolean => {
          const from = column.window.start.getTime() + (centre - FLOAT_LABEL_HALF_PX) * hourMs;
          const to = column.window.start.getTime() + (centre + FLOAT_LABEL_HALF_PX) * hourMs;
          return column.events.some((other) => other.id !== session.sourceEvent?.id && other.start.getTime() < to && other.end.getTime() > from);
        };
        const under = (side: "after" | "before"): readonly VerticalColumn[] =>
          box
            ? columns.filter((column) => {
                const rect = column.key === hit.column.key ? undefined : canvasRefs.current.get(column.key)?.getBoundingClientRect();
                return rect !== undefined && (side === "after" ? rect.left >= box.right - 1 && rect.left < box.right + labelPx : rect.right <= box.left + 1 && rect.right > box.left - labelPx);
              })
            : [];
        const taken = (side: "after" | "before", centre: number): boolean => {
          const lying = under(side);
          return lying.length === 0 || lying.some((column) => busy(column, centre));
        };
        // Level with the preview's middle first, else its top, where the work beside it may leave room; else the middle.
        const centres = [middle, top + FLOAT_LABEL_HALF_PX + 2];
        const placed = centres
          .map((centre) => {
            const bandTaken = { after: taken("after", centre), before: taken("before", centre) };
            const side = floatLabelSide(inRightHalf, bandTaken);
            return { centre, free: !bandTaken[side], side };
          })
          .find((spot) => spot.free);
        labelSide = placed?.side ?? floatLabelSide(inRightHalf, { after: taken("after", middle), before: taken("before", middle) });
        labelTop = (placed?.centre ?? middle) - top;
      }
      setPreview({
        columnKey: hit.column.key,
        height,
        label: formatTimeRange(result.start, result.end),
        ...(labelSide ? { labelSide } : {}),
        ...(labelTop !== undefined ? { labelTop } : {}),
        top,
        ...(verdict ? { verdict } : {}),
      });
      };
      place(
        restingCheck.aim(
          key,
          () => validateChangeRef.current?.(session.sourceEvent, result) ?? allowVerdict,
          place,
          () => onDragAimRef.current?.({ ...(session.sourceEvent ? { event: session.sourceEvent } : {}), result }),
        ),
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
  }, [drag, hitTestColumn, geometryFor, validateChange, pxPerHourVertical, previewLabelInFreeSpace, columns, restingCheck]);

  const handleEventPointerDown = (
    downEvent: React.PointerEvent<HTMLElement>,
    event: SchedulerUiEvent,
    column: VerticalColumn,
  ): void => {
    const press = barPress(editable, pickReadOnly);
    if (press === "none" || downEvent.button !== 0) {
      return;
    }
    if (press === "pick" || isDragLocked(event)) {
      // No session tracks movement for pinned items; record the down
      // position so the click handler can reject attempted drags.
      pointerMovedRef.current = false;
      pointerDownXRef.current = downEvent.clientX;
      pointerDownYRef.current = downEvent.clientY;
      return;
    }
    downEvent.preventDefault();
    downEvent.stopPropagation();
    pointerMovedRef.current = false;
    pointerDownXRef.current = downEvent.clientX;
    pointerDownYRef.current = downEvent.clientY;
    const rect = downEvent.currentTarget.getBoundingClientRect();
    const withinBar = downEvent.clientY - rect.top;
    // An item whose host says what a drag may change keeps its length: its edges start no resize.
    const resizable = !isResizeLocked(event);
    if (resizable && withinBar <= resizeZonePx && rect.height > resizeZonePx * 3) {
      drag.begin(beginResizeSession(event, "start"));
      return;
    }
    if (
      resizable &&
      withinBar >= rect.height - resizeZonePx &&
      rect.height > resizeZonePx * 3
    ) {
      drag.begin(beginResizeSession(event, "end"));
      return;
    }
    const canvas = canvasRefs.current.get(column.key);
    if (!canvas) {
      return;
    }
    const offsetY = downEvent.clientY - canvas.getBoundingClientRect().top;
    drag.begin(beginMoveSession(event, offsetY, geometryFor(column)));
  };

  const buildHourDraft = React.useCallback(
    (column: VerticalColumn, offsetY: number): DragResult => {
      const geometry = geometryFor(column);
      const start = snapDate(
        offsetToDate(offsetY, geometry.window, geometry.pxPerHour),
        geometry.snapMinutes,
      );
      return {
        end: new Date(start.getTime() + 3_600_000),
        resourceId: column.resourceId ?? "",
        start,
      };
    },
    [geometryFor],
  );

  const handleCanvasPointerDown = (
    downEvent: React.PointerEvent<HTMLDivElement>,
    column: VerticalColumn,
  ): void => {
    // A board that creates nothing draws no new item: no outline, no time label, no long press.
    if (!editable || downEvent.button !== 0 || !column.resourceId || !onDraftRange) {
      return;
    }
    if (
      (downEvent.target as HTMLElement).closest(".chrona-sched__vertical-event")
    ) {
      return;
    }
    pointerMovedRef.current = false;
    pointerDownXRef.current = downEvent.clientX;
    pointerDownYRef.current = downEvent.clientY;
    const offsetY =
      downEvent.clientY - downEvent.currentTarget.getBoundingClientRect().top;
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
    }
    longPressTimerRef.current = setTimeout(() => {
      longPressTimerRef.current = null;
      if (!pointerMovedRef.current) {
        drag.end();
        onDraftRange?.(buildHourDraft(column, offsetY));
      }
    }, 500);
    drag.begin(beginCreateSession(offsetY, geometryFor(column)));
  };

  const handleCanvasDoubleClick = (
    clickEvent: React.MouseEvent<HTMLDivElement>,
    column: VerticalColumn,
  ): void => {
    if (!editable || !column.resourceId) {
      return;
    }
    if (
      (clickEvent.target as HTMLElement).closest(".chrona-sched__vertical-event")
    ) {
      return;
    }
    const offsetY =
      clickEvent.clientY - clickEvent.currentTarget.getBoundingClientRect().top;
    onDraftRange?.(buildHourDraft(column, offsetY));
  };

  if (columns.length === 0) {
    return (
      <div className="chrona-sched__vertical">
        <div className="chrona-sched__empty">
          <span>{emptyMessage ?? strings.emptyResources}</span>
          {props.emptyAction}
        </div>
      </div>
    );
  }

  return (
    <div className="chrona-sched__vertical">
      <div className="chrona-sched__vertical-hours">
        <div className="chrona-sched__vertical-corner" />
        <div style={{ height: columnHeight, position: "relative" }}>
          {hours.map((hour) => (
            <div
              className="chrona-sched__vertical-hour"
              key={hour}
              style={{ top: (hour - startHour) * pxPerHourVertical }}
            >
              {formatHourLabel(new Date(2026, 0, 1, hour, 0, 0), hourFormat)}
            </div>
          ))}
        </div>
      </div>
      {columns.map((column) => {
        const packed = packEventLanes(
          column.events,
          column.window,
          pxPerHourVertical,
        );
        const columnMinWidth = Math.max(
          120,
          packed.laneCount * minimumLaneWidthPx,
        );
        const columnPreview =
          preview && preview.columnKey === column.key ? preview : undefined;
        const sourceEvent = drag.session?.sourceEvent;
        const columnResource = column.resourceId ? resourcesById.get(column.resourceId) : undefined;
        const columnMismatch =
          drag.session && column.resourceId && sourceEvent && fit
            ? columnResource
              ? misfitOf(fit, sourceEvent, columnResource)
              : fit.missing(undefined, sourceEvent).length > 0
            : false;
        // Only day columns can be "today"; top-down columns are resources
        // sharing one day, where a whole-grid tint would be noise.
        const columnIsToday =
          column.resourceId === undefined &&
          isSameDay(column.window.start, today ?? new Date());
        return (
          <div
            className={
              columnMismatch
                ? "chrona-sched__vertical-column chrona-sched__vertical-column--mismatch"
                : "chrona-sched__vertical-column"
            }
            key={column.key}
            style={{ minWidth: columnMinWidth }}
          >
            <div
              className={
                columnIsToday
                  ? "chrona-sched__vertical-title chrona-sched__vertical-title--today"
                  : "chrona-sched__vertical-title"
              }
              {...(nameOpens && column.resourceId !== undefined && resourcesById.has(column.resourceId)
                ? // A column that is a resource, for a host that opens a resource's record from its name.
                  { "data-resource-id": column.resourceId, ...resourceNameProps(true) }
                : {})}
            >
              {column.title}
              {columnMark?.(column)}
            </div>
            <div
              className={
                columnIsToday
                  ? "chrona-sched__vertical-canvas chrona-sched__vertical-canvas--today"
                  : "chrona-sched__vertical-canvas"
              }
              onDoubleClick={(clickEvent) =>
                handleCanvasDoubleClick(clickEvent, column)
              }
              onPointerDown={(downEvent) =>
                handleCanvasPointerDown(downEvent, column)
              }
              ref={(element) => {
                if (element) {
                  canvasRefs.current.set(column.key, element);
                } else {
                  canvasRefs.current.delete(column.key);
                }
              }}
              style={{ height: columnHeight, ...canvasGridBackground }}
            >
              {decorations && column.resourceId !== undefined
                ? decorationsForResource(decorations, column.resourceId).map((decoration, decorationIndex) => {
                    const from = Math.max(decoration.start.getTime(), column.window.start.getTime());
                    const to = Math.min(decoration.end.getTime(), column.window.end.getTime());
                    if (to <= from) {
                      return null;
                    }
                    // A break's window, and a skipped break, is a bracket down the column's right edge, not a band across it.
                    const edge = decoration.kind === "breakWindow" || decoration.kind === "breakNoRoom" || decoration.kind === "breakSkipped";
                    return (
                      <div
                        className={`chrona-sched__decoration chrona-sched__decoration--${decoration.kind}`}
                        key={`${decoration.kind}-${decorationIndex}-${from}`}
                        style={{
                          bottom: "auto",
                          height: ((to - from) / 3_600_000) * pxPerHourVertical,
                          left: edge ? "auto" : 0,
                          right: 0,
                          top: ((from - column.window.start.getTime()) / 3_600_000) * pxPerHourVertical,
                        }}
                        title={decoration.label}
                      />
                    );
                  })
                : null}
              {packed.events.map((positioned) => {
                const laneWidth = 100 / packed.laneCount;
                const resourceName = resourcesById.get(
                  positioned.event.resourceId,
                )?.name;
                const isDragSource =
                  drag.session?.sourceEvent?.id === positioned.event.id;
                const clipStart =
                  positioned.event.start.getTime() <
                  column.window.start.getTime();
                const clipEnd =
                  positioned.event.end.getTime() > column.window.end.getTime();
                const fill = eventFill(positioned.event, statusColorRules);
                return (
                  <button
                    aria-label={[
                      positioned.event.title,
                      formatTimeRange(positioned.event.start, positioned.event.end),
                      positioned.event.night ? strings.nightShift : undefined,
                      shiftMarkOf(positioned.event)?.label,
                      openShiftNote(positioned.event, strings, kindOf),
                    ]
                      .filter(Boolean)
                      .join(", ")}
                    data-event-id={positioned.event.id}
                    disabled={positioned.event.review === "ghost"}
                    className={[
                      "chrona-sched__vertical-event",
                      selectedIds?.has(positioned.event.id) ? "chrona-sched__vertical-event--selected" : "",
                      openShiftClass(positioned.event, "bar", kindOf),
                      editable && !isDragLocked(positioned.event)
                        ? "chrona-sched__bar--editable"
                        : "",
                      showsPin(positioned.event)
                        ? "chrona-sched__bar--pinned"
                        : "",
                      isDragSource ? "chrona-sched__bar--drag-source" : "",
                      positioned.event.review === "proposed"
                        ? "chrona-sched__bar--proposed"
                        : "",
                      positioned.event.review === "ghost"
                        ? "chrona-sched__bar--ghost"
                        : "",
                      clipStart ? "chrona-sched__vertical-event--clip-start" : "",
                      clipEnd ? "chrona-sched__vertical-event--clip-end" : "",
                      readOnlyNote !== undefined && !editable ? "chrona-sched__bar--read-only-note" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    key={positioned.event.id}
                    onClick={(clickEvent) => {
                      const travelled = Math.max(
                        Math.abs(clickEvent.clientX - pointerDownXRef.current),
                        Math.abs(clickEvent.clientY - pointerDownYRef.current),
                      );
                      if (
                        !pointerMovedRef.current &&
                        (Number.isNaN(travelled) ||
                          travelled <= dragThresholdPx)
                      ) {
                        onEventClick?.(positioned.event);
                      }
                    }}
                    onPointerDown={(downEvent) =>
                      handleEventPointerDown(
                        downEvent,
                        positioned.event,
                        column,
                      )
                    }
                    data-on-color={fill.color !== undefined ? "" : undefined}
                    data-tint={fill.borderLeftColor !== undefined ? "" : undefined}
                    style={{
                      ...fill,
                      height: Math.max(positioned.width - 2, 14),
                      left: `${positioned.lane * laneWidth}%`,
                      top: positioned.left,
                      width: `${laneWidth}%`,
                    }}
                    // A read-only board's host says why it takes no drag: the note in place of the times (on the bar).
                    title={readOnlyNote !== undefined && !editable ? readOnlyNote : formatTimeRange(
                      positioned.event.start,
                      positioned.event.end,
                    )}
                    type="button"
                  >
                    {gapFractions(positioned.event).map((fraction) => (
                      <span
                        className="chrona-sched__bar-gap chrona-sched__bar-gap--vertical"
                        key={fraction.gap.start.getTime()}
                        style={{
                          height: `${
                            (fraction.endFraction - fraction.startFraction) * 100
                          }%`,
                          top: `${fraction.startFraction * 100}%`,
                        }}
                        title={[
                          fraction.gap.label,
                          formatTimeRange(fraction.gap.start, fraction.gap.end),
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      />
                    ))}
                    {editable && !isResizeLocked(positioned.event) && positioned.width > 30 ? (
                      <span
                        aria-hidden="true"
                        className="chrona-sched__vertical-handle chrona-sched__vertical-handle--start"
                        onPointerDown={(downEvent) => {
                          if (downEvent.button !== 0) {
                            return;
                          }
                          downEvent.preventDefault();
                          downEvent.stopPropagation();
                          pointerMovedRef.current = false;
                          pointerDownXRef.current = downEvent.clientX;
                          pointerDownYRef.current = downEvent.clientY;
                          drag.begin(
                            beginResizeSession(positioned.event, "start"),
                          );
                        }}
                      />
                    ) : null}
                    {clipStart ? (
                      <span
                        aria-hidden="true"
                        className="chrona-sched__vclip chrona-sched__vclip--start"
                      >
                        ⌃
                      </span>
                    ) : null}
                    <span className="chrona-sched__vertical-event-title">
                      <ShiftMarkGlyph mark={shiftMarkOf(positioned.event)} place="lead" />
                      {showsPin(positioned.event) ? <PinGlyph /> : null}
                      <span className="chrona-sched__title-text">{positioned.event.title}</span>
                      {positioned.event.night ? <NightGlyph title={strings.nightShift} /> : null}
                      <ShiftMarkGlyph mark={shiftMarkOf(positioned.event)} place="trail" />
                    </span>
                    {column.showResourceName && openShiftNote(positioned.event, strings, kindOf) ? (
                      <span
                        className={
                          isOpenOnCall(positioned.event)
                            ? "chrona-sched__bar-time chrona-sched__open-note--on-call"
                            : openKindOf(positioned.event, kindOf)
                              ? `chrona-sched__bar-time chrona-sched__open-note--${openKindOf(positioned.event, kindOf)?.kind ?? ""}`
                              : "chrona-sched__bar-time chrona-sched__open-note--needs-cover"
                        }
                      >
                        {openShiftNote(positioned.event, strings, kindOf)}
                      </span>
                    ) : (
                      <span className="chrona-sched__bar-time">
                        {column.showResourceName && resourceName
                          ? resourceName
                          : formatTimeRange(
                              positioned.event.start,
                              positioned.event.end,
                            )}
                      </span>
                    )}
                    {editable && !isResizeLocked(positioned.event) && positioned.width > 30 ? (
                      <span
                        aria-hidden="true"
                        className="chrona-sched__vertical-handle chrona-sched__vertical-handle--end"
                        onPointerDown={(downEvent) => {
                          if (downEvent.button !== 0) {
                            return;
                          }
                          downEvent.preventDefault();
                          downEvent.stopPropagation();
                          pointerMovedRef.current = false;
                          pointerDownXRef.current = downEvent.clientX;
                          pointerDownYRef.current = downEvent.clientY;
                          drag.begin(
                            beginResizeSession(positioned.event, "end"),
                          );
                        }}
                      />
                    ) : null}
                    {clipEnd ? (
                      <span
                        aria-hidden="true"
                        className="chrona-sched__vclip chrona-sched__vclip--end"
                      >
                        ⌄
                      </span>
                    ) : null}
                  </button>
                );
              })}
              {draftRange &&
              column.resourceId &&
              draftRange.resourceId === column.resourceId ? (
                <div
                  className="chrona-sched__preview chrona-sched__preview--allow chrona-sched__preview--vertical chrona-sched__preview--draft"
                  style={{
                    height: Math.max(
                      ((Math.min(
                        draftRange.end.getTime(),
                        column.window.end.getTime(),
                      ) -
                        Math.max(
                          draftRange.start.getTime(),
                          column.window.start.getTime(),
                        )) /
                        3_600_000) *
                        pxPerHourVertical,
                      12,
                    ),
                    top:
                      ((Math.max(
                        draftRange.start.getTime(),
                        column.window.start.getTime(),
                      ) -
                        column.window.start.getTime()) /
                        3_600_000) *
                      pxPerHourVertical,
                  }}
                >
                  <span>{strings.draftItem}</span>
                </div>
              ) : null}
              {columnPreview ? (
                <div
                  className={`chrona-sched__preview chrona-sched__preview--${columnPreview.verdict ? shownKind(columnPreview.verdict, takesBlockedChanges) : "pending"} chrona-sched__preview--vertical`}
                  data-drop-check={columnPreview.verdict ? "checked" : "pending"}
                  style={{
                    height: columnPreview.height,
                    top: columnPreview.top,
                  }}
                >
                  {columnPreview.labelSide ? (
                    // Beside the column, whole: its time, then the blocking reason, the timeline label's order
                    // (a host that asks, previewLabelInFreeSpace; ui-gate round 5, finding 1).
                    <span
                      className={`chrona-sched__preview-label chrona-sched__preview-label--column${
                        columnPreview.labelSide === "before" ? " chrona-sched__preview-label--start" : ""
                      }`}
                      data-testid="preview-label"
                      ref={floatLabelRef}
                      style={columnPreview.labelTop !== undefined ? { top: columnPreview.labelTop } : undefined}
                    >
                      <span>{columnPreview.label}</span>
                      <span className="chrona-sched__preview-reason">{columnPreview.verdict?.reason}</span>
                    </span>
                  ) : (
                    <>
                      <span>{columnPreview.label}</span>
                      {columnPreview.verdict?.reason ? (
                        <span className="chrona-sched__preview-reason">
                          {columnPreview.verdict?.reason}
                        </span>
                      ) : null}
                    </>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** The open column of the top-down layout: work with a time and no resource, drawn first. */
export interface TopDownOpenColumn {
  readonly events: readonly SchedulerUiEvent[];
  /** The host's nobody (SchedulerSurfaceProps.unassignedResourceId). */
  readonly resourceId: string;
  readonly title: string;
}

export interface TopDownViewProps {
  /** Spans drawn in each resource's column under its work (VerticalGridProps.decorations). Absent = none, as before. */
  readonly decorations?: readonly RowDecoration[];
  /** A first column for the open work. Absent = no such column, as for every host that does not ask for one. */
  readonly openColumn?: TopDownOpenColumn;
  readonly draftRange?: DragResult;
  readonly editable?: boolean;
  /** A read-only board takes a click on a bar as a pick (SchedulerSurfaceProps.pickReadOnly). Absent = it takes none, as before. */
  readonly pickReadOnly?: boolean;
  /** Why a read-only board takes no drag (SchedulerSurfaceProps.readOnlyNote). Absent = no title, as before. */
  readonly readOnlyNote?: string;
  /** Under the empty view's message: what to do about it (an extension's action). */
  readonly emptyAction?: React.ReactNode;
  readonly events: readonly SchedulerUiEvent[];
  readonly hourFormat: HourFormat;
  readonly onDraftRange?: (result: DragResult) => void;
  readonly onEventChange?: (change: TimelineChange) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  /** The ids of the selected items: each shows the selection ring a selected bar of the timeline has. Absent = no item shows a selection, as before. */
  readonly selectedIds?: ReadonlySet<string>;
  readonly pxPerHourVertical?: number;
  readonly resources: readonly SchedulerResource[];
  readonly slotMinutes?: number;
  readonly snapMinutes?: number;
  readonly statusColorRules?: readonly StatusColorRule[];
  readonly today?: Date;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  readonly validateChange?: ValidateChange;
  /**
   * A drop preview's words float in a label beside its column, outside the preview, in free space, so none is cut
   * (ui-gate round 3, finding 4; ChronaTimelineProps.previewLabelInFreeSpace's twin). Absent = inside the preview, as before.
   */
  readonly previewLabelInFreeSpace?: boolean;
  readonly window: TimeWindow;
}

/** Calendar 365-style top-down view: one column per resource, vertical time. */
export function TopDownView(props: TopDownViewProps): JSX.Element {
  const { openColumn } = props;
  const hourRange = React.useMemo(
    () => resolveVerticalHourRange(openColumn ? [...props.events, ...openColumn.events] : props.events),
    [openColumn, props.events],
  );
  const dayWindow: TimeWindow = React.useMemo(() => {
    const dayStart = new Date(props.window.start.getTime());
    dayStart.setHours(0, 0, 0, 0);
    const start = new Date(dayStart.getTime());
    start.setHours(hourRange.startHour, 0, 0, 0);
    const end = new Date(dayStart.getTime());
    end.setHours(hourRange.endHour, 0, 0, 0);
    return { end, start };
  }, [props.window.start, hourRange]);
  const resourcesById = React.useMemo(
    () => new Map(props.resources.map((resource) => [resource.id, resource])),
    [props.resources],
  );

  return (
    <VerticalGrid
      columns={[
        ...(openColumn
          ? [{ events: openColumn.events, key: openColumn.resourceId, resourceId: openColumn.resourceId, showResourceName: false, title: openColumn.title, window: dayWindow }]
          : []),
        ...props.resources.map((resource) => ({
          events: props.events.filter(
            (event) => event.resourceId === resource.id,
          ),
          key: resource.id,
          resourceId: resource.id,
          showResourceName: false,
          title: resource.name,
          window: dayWindow,
        })),
      ]}
      {...(props.decorations === undefined ? {} : { decorations: props.decorations })}
      draftRange={props.draftRange}
      editable={props.editable}
      pickReadOnly={props.pickReadOnly}
      {...(props.readOnlyNote === undefined ? {} : { readOnlyNote: props.readOnlyNote })}
      emptyAction={props.emptyAction}
      endHour={hourRange.endHour}
      hourFormat={props.hourFormat}
      onDraftRange={props.onDraftRange}
      onEventChange={props.onEventChange}
      onEventClick={props.onEventClick}
      {...(props.selectedIds ? { selectedIds: props.selectedIds } : {})}
      pxPerHourVertical={props.pxPerHourVertical ?? 48}
      resourcesById={resourcesById}
      slotMinutes={props.slotMinutes}
      snapMinutes={props.snapMinutes ?? 15}
      startHour={hourRange.startHour}
      statusColorRules={props.statusColorRules}
      today={props.today}
      onDragAim={props.onDragAim}
      validateChange={props.validateChange}
      {...(props.previewLabelInFreeSpace === true ? { previewLabelInFreeSpace: true } : {})}
    />
  );
}

export interface DayColumnsViewProps {
  readonly editable?: boolean;
  readonly events: readonly SchedulerUiEvent[];
  readonly hourFormat: HourFormat;
  readonly onEventChange?: (change: TimelineChange) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  /** The ids of the selected items: each shows the selection ring a selected bar of the timeline has. Absent = no item shows a selection, as before. */
  readonly selectedIds?: ReadonlySet<string>;
  readonly pxPerHourVertical?: number;
  readonly resources: readonly SchedulerResource[];
  readonly showWeekends?: boolean;
  readonly slotMinutes?: number;
  readonly snapMinutes?: number;
  readonly statusColorRules?: readonly StatusColorRule[];
  readonly today?: Date;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  readonly validateChange?: ValidateChange;
  readonly window: TimeWindow;
}

/** Classic vertical day/week view: one column per day, all resources mixed. */
export function DayColumnsView(props: DayColumnsViewProps): JSX.Element {
  const strings = useSchedulerStrings();
  // The day headers in the board's language, as the roster's and the month's.
  const names = React.useMemo(() => dateNamesFrom(strings), [strings]);
  const days = buildRosterDays(props.window, props.showWeekends ?? true, names);
  const hourRange = React.useMemo(
    () => resolveVerticalHourRange(props.events),
    [props.events],
  );
  const resourcesById = React.useMemo(
    () => new Map(props.resources.map((resource) => [resource.id, resource])),
    [props.resources],
  );

  return (
    <VerticalGrid
      columns={days.map((day) => {
        const start = new Date(day.start.getTime());
        start.setHours(hourRange.startHour, 0, 0, 0);
        const end = new Date(day.start.getTime());
        end.setHours(hourRange.endHour, 0, 0, 0);
        return {
          events: props.events,
          key: day.start.toISOString(),
          showResourceName: true,
          title: day.label,
          window: { end, start },
        };
      })}
      editable={props.editable}
      endHour={hourRange.endHour}
      hourFormat={props.hourFormat}
      onEventChange={props.onEventChange}
      onEventClick={props.onEventClick}
      {...(props.selectedIds ? { selectedIds: props.selectedIds } : {})}
      pxPerHourVertical={props.pxPerHourVertical ?? 48}
      resourcesById={resourcesById}
      slotMinutes={props.slotMinutes}
      snapMinutes={props.snapMinutes ?? 15}
      startHour={hourRange.startHour}
      statusColorRules={props.statusColorRules}
      today={props.today}
      onDragAim={props.onDragAim}
      validateChange={props.validateChange}
    />
  );
}
