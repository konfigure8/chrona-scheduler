import { Tooltip } from "@fluentui/react-components";
import * as React from "react";

import { useBoardHourFormat } from "./boardLocale";
import { dayAndClockRange, formatClockRange } from "./clock";
import { useDragController } from "./dragContext";
import { useFullScreen } from "./fullScreen";
import { VerticalSplitter } from "./Splitter";
import { FlagGlyph } from "./FlagGlyph";
import { NightGlyph } from "./NightGlyph";
import { listLengthText, type MinutesWords } from "./hoverCard";
import { flagReasonText, type SchedulerStrings } from "./stringResources";
import { UNGROUPED } from "./groupSets";
import { useSchedulerStrings } from "./strings";
import { tagPillStyle, type TagColorMap } from "./tagColors";
import { eventFill } from "./viewConfig";
import { beginAssignSession } from "./interactions";
import { dateNamesFrom, formatDayLabel } from "./dateNames";
import { ShiftMarkGlyph, useOpenShiftKind, useOpenWorkMarks } from "./ShiftMark";
import { compareSameStart, isOpenOnCall, openKindOf } from "./solve";
import { eventIntersectsWindow } from "./timelineLayout";
import type { SchedulerUiEvent, TimeWindow } from "./types";

export type UnscheduledFilter = "all" | "window";

export interface UnscheduledPanelProps {
  readonly events: readonly SchedulerUiEvent[];
  /** "window" lists only items intersecting the visible window. */
  readonly filter?: UnscheduledFilter;
  /** Renders the All / In view toggle; the host persists the choice. */
  readonly onFilterChange?: (filter: UnscheduledFilter) => void;
  /** Active primary grouping set; buckets the list like the board. */
  readonly groupSet?: string;
  /**
   * Whether the board's coverage falls short anywhere in the window. With
   * nothing open, a short board says there are no open shifts, never that
   * everything is covered. Called only while the list is empty.
   */
  readonly isShort?: () => boolean;
  /** Plain click (no drag): hosts navigate the calendar to the item. */
  readonly onItemClick?: (event: SchedulerUiEvent) => void;
  /** Renders the left-edge splitter; the host owns and persists the width. */
  readonly onWidthChange?: (width: number) => void;
  /** Maker-configured colors for skill/tag pills. */
  readonly tagColors?: TagColorMap;
  readonly title?: string;
  /**
   * A heading for the items that have a date and no group of their own, with their count, as "No date" heads the
   * items without one: such as "With a date". Absent = such items have the heading they had before (none with no
   * grouping set, Ungrouped with one).
   */
  readonly datedTitle?: string;
  /**
   * A host's own words for an item with no date yet, such as "Not scheduled": the heading of such items, each one's
   * line and its spoken name. Absent = "No date" (strings.noDate), as before.
   */
  readonly undatedText?: string;
  /** A host's own words for a length under an hour, such as "{minutes} min". Absent = "0 h 45 min", as before. */
  readonly minutesLength?: string;
  /**
   * True = an item that carries a colour (SchedulerUiEvent.color) is filled with it, with text that reads on it, as
   * its bar on the board is. Absent = no item is filled, as before.
   */
  readonly itemColors?: boolean;
  /**
   * The ids of the selected items: each such item shows as selected, with the board's selection ring, and says so to
   * a screen reader. Absent = no item shows a selection, as before.
   */
  readonly selectedIds?: ReadonlySet<string>;
  /** Panel width in px; user-resizable when the callback is set. */
  readonly width?: number;
  /** Visible window, required for the "window" filter to apply. */
  readonly window?: TimeWindow;
}

const defaultPanelWidth = 200;
/** The bucket key for rows with no dates; never a group name a host sends. */
const UNDATED_GROUP = "chrona:undated";
/** The bucket key for dated rows under a host's own heading (datedTitle); never a group name a host sends. */
const DATED_GROUP = "chrona:dated";
const panelMinWidth = 160;
const panelMaxWidth = 480;

/** The shift's length in the board's words (W2-P12), as the hover card writes it. */
function formatDuration(event: SchedulerUiEvent, words: Pick<SchedulerStrings, "hoverHours" | "hoverHoursMinutes"> & MinutesWords): string {
  return listLengthText(event, words);
}

/**
 * Open/unassigned work. Drag an item onto a matching row to assign it; the
 * drop goes through the same validateChange verdict seam as any edit, and
 * items carry the same context menu and hover card as scheduled events.
 */
export function UnscheduledPanel(props: UnscheduledPanelProps): JSX.Element {
  const drag = useDragController();
  const strings = useSchedulerStrings();
  const mountNode = useFullScreen()?.mountNode;
  const hourFormat = useBoardHourFormat();
  const kindOf = useOpenShiftKind();
  // An extension's mark that asks to show on open work (ShiftMark.inOpenWork); none for every other mark.
  const openMarkOf = useOpenWorkMarks();
  const formatTimeRange = (event: SchedulerUiEvent): string => formatClockRange(event.start, event.end, hourFormat);
  // The weekday and month names are split from the bundle once for the panel, not for each item it lists.
  const dateNames = React.useMemo(() => dateNamesFrom(strings), [strings]);
  const sideListWhen = (event: SchedulerUiEvent): { readonly day: string; readonly range: string } =>
    dayAndClockRange(formatDayLabel(event.start, dateNames), event.start, event.end, hourFormat);
  const {
    events,
    filter = "all",
    onFilterChange,
    onItemClick,
    onWidthChange,
    tagColors,
    groupSet,
    datedTitle,
    undatedText,
    minutesLength,
    itemColors,
    title = strings.unscheduledTitle,
    width,
  } = props;
  const noDate = undatedText ?? strings.noDate;
  const lengthWords = minutesLength === undefined ? strings : { ...strings, hoverMinutes: minutesLength };
  const windowFilterActive = filter === "window" && props.window !== undefined;
  const visibleEvents = React.useMemo(
    () =>
      windowFilterActive && props.window
        ? events.filter((event) => eventIntersectsWindow(event, props.window as TimeWindow))
        : events,
    [events, windowFilterActive, props.window],
  );
  const panelWidth = width ?? defaultPanelWidth;
  const panelRef = React.useRef<HTMLDivElement | null>(null);
  // Groups collapse like resource groups on the canvas.
  const [collapsedGroups, setCollapsedGroups] = React.useState<
    ReadonlySet<string>
  >(new Set());
  const toggleGroup = (name: string): void => {
    setCollapsedGroups((previous) => {
      const next = new Set(previous);
      if (next.has(name)) {
        next.delete(name);
      } else {
        next.add(name);
      }
      return next;
    });
  };
  const pointerDownRef = React.useRef<{ x: number; y: number } | undefined>(
    undefined,
  );

  /*
   * Items bucket by the event's organizational group in first-seen
   * order. Items with no value in the set close the named groups under
   * an Ungrouped header of their own, as the board's rows do, so they
   * never read as part of the group above; undated rows close the list
   * under their own header. With no grouping set the list has no
   * headers. Cross-group drop policy is the host's rule via
   * validateChange, not a panel wall.
   */
  const groups = React.useMemo(() => {
    const order: (string | undefined)[] = [];
    const buckets = new Map<string | undefined, SchedulerUiEvent[]>();
    for (const event of visibleEvents) {
      const own = groupSet ? event.groups?.[groupSet] : undefined;
      const key = event.undated
        ? UNDATED_GROUP
        : own !== undefined
          ? own
          : datedTitle !== undefined
            ? DATED_GROUP
            : groupSet
              ? UNGROUPED
              : undefined;
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.push(event);
      } else {
        buckets.set(key, [event]);
        order.push(key);
      }
    }
    // Ungrouped trail the named groups; undated rows come last.
    const rank = (key: string | undefined): number =>
      key === UNDATED_GROUP ? 2 : key === UNGROUPED || key === DATED_GROUP ? 1 : 0;
    order.sort((first, second) => rank(first) - rank(second));
    // Shifts that start together: the ones that need cover first.
    const byStart = (first: SchedulerUiEvent, second: SchedulerUiEvent): number =>
      Math.floor(first.start.getTime() / 60_000) - Math.floor(second.start.getTime() / 60_000) || compareSameStart(first, second, kindOf);
    return order.map((name) => ({
      items: [...(buckets.get(name) ?? [])].sort(byStart),
      label:
        name === UNDATED_GROUP
          ? noDate
          : name === UNGROUPED
            ? strings.ungrouped
            : name === DATED_GROUP
              ? datedTitle
              : name,
      name,
    }));
  }, [visibleEvents, groupSet, datedTitle, noDate, strings.ungrouped]);

  return (
    <div className="chrona-sched__unscheduled-wrap" ref={panelRef}>
    {onWidthChange ? (
      <VerticalSplitter
        ariaLabel={strings.resizeUnscheduled}
        className="chrona-sched__splitter--panel"
        defaultValue={defaultPanelWidth}
        max={panelMaxWidth}
        min={panelMinWidth}
        onChange={onWidthChange}
        toWidth={(clientX) =>
          (panelRef.current?.getBoundingClientRect().right ?? 0) - clientX
        }
        value={panelWidth}
      />
    ) : null}
    <aside
      aria-label={title}
      className="chrona-sched__unscheduled"
      style={{ flex: `0 0 ${panelWidth}px`, width: panelWidth }}
    >
      <h3 className="chrona-sched__unscheduled-title">
        {title} ({visibleEvents.length})
      </h3>
      {onFilterChange && props.window ? (
        <div
          aria-label={strings.unscheduledFilterLabel}
          className="chrona-sched__unscheduled-filter"
          role="group"
        >
          <button
            aria-pressed={!windowFilterActive}
            className="chrona-sched__unscheduled-filter-option"
            onClick={() => onFilterChange("all")}
            type="button"
          >
            {strings.unscheduledAll}
          </button>
          <button
            aria-pressed={windowFilterActive}
            className="chrona-sched__unscheduled-filter-option"
            onClick={() => onFilterChange("window")}
            type="button"
          >
            {strings.unscheduledInView}
          </button>
        </div>
      ) : null}
      {visibleEvents.length === 0 ? (
        <p className="chrona-sched__unscheduled-empty">
          {windowFilterActive && events.length > 0
            ? strings.unscheduledEmptyInView
            : props.isShort?.()
              ? strings.unscheduledEmptyShort
              : strings.unscheduledEmpty}
        </p>
      ) : null}
      {groups.map((group) => (
      <React.Fragment key={group.name ?? "__ungrouped__"}>
      {group.name !== undefined ? (
        <h4 className="chrona-sched__unscheduled-group">
          <button
            aria-expanded={!collapsedGroups.has(group.name)}
            className="chrona-sched__unscheduled-group-toggle"
            onClick={() => toggleGroup(group.name as string)}
            type="button"
          >
            <span aria-hidden="true" className="chrona-sched__unscheduled-caret">
              &#9662;
            </span>
            {/* One line: a long name shortens, its tip holds it whole, and the count stays in view. */}
            <Tooltip content={group.label ?? ""} mountNode={mountNode} relationship="inaccessible">
              <span className="chrona-sched__unscheduled-group-name">{group.label}</span>
            </Tooltip>{" "}
            <span className="chrona-sched__unscheduled-group-count">({group.items.length})</span>
          </button>
        </h4>
      ) : null}
      {group.name !== undefined && collapsedGroups.has(group.name) ? null : (
      <ul className="chrona-sched__unscheduled-list">
        {group.items.map((event) => (
          <li key={event.id}>
            <button
              aria-label={`${event.title}, ${event.undated ? noDate : formatTimeRange(event)}${formatDuration(event, lengthWords) ? `, ${formatDuration(event, lengthWords)}` : ""}${event.night ? `, ${strings.nightShift}` : ""}${isOpenOnCall(event) ? `, ${strings.legendOnCall}` : openKindOf(event, kindOf) ? `, ${openKindOf(event, kindOf)?.label ?? ""}` : ""}${openMarkOf(event) ? `, ${openMarkOf(event)?.label ?? ""}` : ""}`}
              className={[
                "chrona-sched__unscheduled-item",
                drag.session?.sourceEvent?.id === event.id ? "chrona-sched__unscheduled-item--dragging" : "",
                event.flag ? "chrona-sched__unscheduled-item--flagged" : "",
                props.selectedIds?.has(event.id) ? "chrona-sched__unscheduled-item--selected" : "",
                // F24 Repair mode: an open on-call shift is backup cover, neutral as on the board.
                isOpenOnCall(event) ? "chrona-sched__unscheduled-item--on-call" : "",
                openKindOf(event, kindOf) ? `chrona-sched__unscheduled-item--${openKindOf(event, kindOf)?.kind ?? ""}` : "",
              ].filter(Boolean).join(" ")}
              data-event-id={event.id}
              {...(props.selectedIds ? { "aria-pressed": props.selectedIds.has(event.id) } : {})}
              {...(itemColors === true && eventFill(event, undefined).background !== undefined
                ? { "data-on-color": eventFill(event, undefined).color !== undefined ? "" : undefined, "data-tint": eventFill(event, undefined).borderLeftColor !== undefined ? "" : undefined, style: eventFill(event, undefined) }
                : {})}
              onClick={(clickEvent) => {
                const down = pointerDownRef.current;
                if (
                  down &&
                  Math.abs(clickEvent.clientX - down.x) <= 4 &&
                  Math.abs(clickEvent.clientY - down.y) <= 4
                ) {
                  onItemClick?.(event);
                }
              }}
              onPointerDown={(downEvent) => {
                if (downEvent.button !== 0) {
                  return;
                }
                downEvent.preventDefault();
                pointerDownRef.current = {
                  x: downEvent.clientX,
                  y: downEvent.clientY,
                };
                drag.begin(beginAssignSession(event));
              }}
              type="button"
            >
              <span className="chrona-sched__unscheduled-head">
                {event.flag ? (
                  <FlagGlyph title={flagReasonText(strings, event.flag)} />
                ) : null}
                <span className="chrona-sched__unscheduled-name">
                  {event.title}
                  {event.night ? <NightGlyph title={strings.nightShift} /> : null}
                </span>
                <span className="chrona-sched__unscheduled-duration">
                  {formatDuration(event, lengthWords)}
                </span>
              </span>
              {event.undated ? (
                <span className="chrona-sched__unscheduled-time">{noDate}</span>
              ) : (
                <span className="chrona-sched__unscheduled-time">
                  {/* The one break is between the day and the times: neither breaks inside (dayAndClockRange). */}
                  <span className="chrona-sched__unscheduled-date">{sideListWhen(event).day}</span>{" "}
                  {sideListWhen(event).range}
                </span>
              )}
              {isOpenOnCall(event) ? (
                <span className="chrona-sched__unscheduled-time">{strings.legendOnCall}</span>
              ) : openKindOf(event, kindOf) ? (
                <span className="chrona-sched__unscheduled-time">{openKindOf(event, kindOf)?.label}</span>
              ) : null}
              {openMarkOf(event) ? (
                <span
                  className={openMarkOf(event)?.list?.muted === true ? "chrona-sched__unscheduled-mark chrona-sched__unscheduled-mark--muted" : "chrona-sched__unscheduled-mark"}
                  data-testid="unscheduled-mark"
                >
                  <ShiftMarkGlyph mark={openMarkOf(event)} />
                  <span>{openMarkOf(event)?.list?.text ?? openMarkOf(event)?.label}</span>
                </span>
              ) : null}
              {openMarkOf(event)?.list?.more !== undefined ? (
                <span className="chrona-sched__unscheduled-mark-more" data-testid="unscheduled-mark-more">{openMarkOf(event)?.list?.more}</span>
              ) : null}
              {event.requiredTags && event.requiredTags.length > 0 ? (
                <span className="chrona-sched__unscheduled-tags">
                  {event.requiredTags.map((tag) => {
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
                </span>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
      )}
      </React.Fragment>
      ))}
    </aside>
    </div>
  );
}
