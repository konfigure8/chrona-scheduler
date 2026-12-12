import * as React from "react";

import { useBoardHourFormat } from "./boardLocale";
import { useCellDrag } from "./ChronaRoster";
import { useBoardExtension } from "./extension";
import { formatClock } from "./clock";
import { isDragLocked, showsPin } from "./locks";
import { NightGlyph } from "./NightGlyph";
import { ShiftMarkGlyph, useOpenShiftKind, useShiftMarks } from "./ShiftMark";
import { PinGlyph } from "./PinGlyph";
import { openShiftClass, openShiftNote } from "./solve";
import { formatString, useSchedulerStrings } from "./strings";
import {
  allowVerdict,
  createRestingCheck,
  dragTargetKey,
  refusesChange,
  shownKind,
  computeCellDropResult,
  type ChangeVerdict,
  type ValidateChange,
} from "./interactions";
import { dateNamesFrom, weekdayShort } from "./dateNames";
import { buildMonthMatrix, eventsForDay } from "./monthLayout";
import {
  isSameDay,
  eventFill,
  type StatusColorRule,
} from "./viewConfig";
import type { TimelineChange } from "./ChronaTimeline";
import type { SchedulerUiEvent } from "./types";

export interface MonthViewProps {
  readonly anchor: Date;
  readonly editable?: boolean;
  readonly events: readonly SchedulerUiEvent[];
  readonly maxChipsPerDay?: number;
  readonly onEventChange?: (change: TimelineChange) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  readonly showWeekends?: boolean;
  readonly statusColorRules?: readonly StatusColorRule[];
  readonly today?: Date;
  readonly validateChange?: ValidateChange;
  /** The week's first day, 0 Sunday to 6 Saturday; default Monday. */
  readonly weekStartsOn?: number;
}


function dayNumber(date: Date): number {
  const midnight = new Date(date.getTime());
  midnight.setHours(0, 0, 0, 0);
  return Math.round(midnight.getTime() / 86_400_000);
}

export function MonthView(props: MonthViewProps): JSX.Element {
  const {
    anchor,
    editable = true,
    events,
    maxChipsPerDay = 3,
    onEventChange,
    onEventClick,
    showWeekends = true,
    statusColorRules,
    today,
    validateChange,
    weekStartsOn = 1,
  } = props;
  const strings = useSchedulerStrings();
  const shiftMarkOf = useShiftMarks();
  const kindOf = useOpenShiftKind();
  const hourFormat = useBoardHourFormat();
  const formatStart = (event: SchedulerUiEvent): string => formatClock(event.start, hourFormat);
  const weeks = React.useMemo(
    () => buildMonthMatrix(anchor, showWeekends, weekStartsOn),
    [anchor, showWeekends, weekStartsOn],
  );
  const headers = weeks[0] ?? [];
  const effectiveToday = today ?? new Date();
  // The verdict is absent until the pointer has rested on the cell and the check has run (interactions.ts, RestingCheck).
  const [hover, setHover] = React.useState<
    { readonly dayIndex: number; readonly verdict?: ChangeVerdict } | undefined
  >();
  const restingCheck = React.useMemo(() => createRestingCheck(), []);
  React.useEffect(() => () => restingCheck.cancel(), [restingCheck]);

  /*
   * Month cells have no resource axis; the drop keeps the event's resource
   * and the cell's day index is the absolute day number of its date.
   */
  const takesBlockedChanges = useBoardExtension()?.takesBlockedChanges;
  const cellDrag = useCellDrag({
    onDrop: (drag, cell) => {
      const result = computeCellDropResult(
        drag.event,
        cell.dayIndex - drag.originDayIndex,
      );
      const verdict = validateChange?.(drag.event, result) ?? allowVerdict;
      if (refusesChange(verdict, takesBlockedChanges)) {
        return;
      }
      if (result.start.getTime() === drag.event.start.getTime()) {
        return;
      }
      onEventChange?.({ event: drag.event, result, verdict });
    },
    onHover: (drag, cell) => {
      if (!cell) {
        restingCheck.cancel();
        setHover(undefined);
        return;
      }
      const result = computeCellDropResult(
        drag.event,
        cell.dayIndex - drag.originDayIndex,
      );
      // The day is checked once the pointer has rested on it; until then its cell shows the neutral outline. The drop
      // checks its own day (onDrop).
      const verdict = restingCheck.aim(
        dragTargetKey(result, `${drag.event.id}|${cell.dayIndex}`),
        () => validateChange?.(drag.event, result) ?? allowVerdict,
        (checked) => setHover((held) => (held && held.dayIndex === cell.dayIndex ? { dayIndex: cell.dayIndex, verdict: checked } : held)),
      );
      setHover((held) => (held && held.dayIndex === cell.dayIndex && held.verdict === verdict ? held : { dayIndex: cell.dayIndex, ...(verdict ? { verdict } : {}) }));
    },
  });

  return (
    <div className="chrona-sched__month">
      <table className="chrona-sched__month-table">
        <thead>
          <tr>
            {headers.map((cell) => (
              <th key={cell.date.getTime()}>
                {weekdayShort(cell.date, dateNamesFrom(strings))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week, weekIndex) => (
            <tr key={weekIndex}>
              {week.map((cell) => {
                const dayEvents = eventsForDay(events, cell.date);
                const overflow = dayEvents.length - maxChipsPerDay;
                const cellDayNumber = dayNumber(cell.date);
                const isHovered = hover && hover.dayIndex === cellDayNumber;
                const isToday = isSameDay(cell.date, effectiveToday);
                return (
                  <td
                    className={[
                      "chrona-sched__month-cell",
                      cell.inMonth ? "" : "chrona-sched__month-cell--outside",
                      isToday ? "chrona-sched__month-cell--today" : "",
                      isHovered
                        ? `chrona-sched__cell-drop chrona-sched__cell-drop--${hover.verdict ? shownKind(hover.verdict, takesBlockedChanges) : "pending"}`
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    data-cell-day-index={cellDayNumber}
                    data-cell-resource-id="-"
                    key={cell.date.getTime()}
                    title={isHovered ? hover.verdict?.reason : undefined}
                  >
                    <div
                      className={
                        isToday
                          ? "chrona-sched__month-day chrona-sched__month-day--today"
                          : "chrona-sched__month-day"
                      }
                    >
                      {cell.dayOfMonth}
                    </div>
                    {dayEvents.slice(0, maxChipsPerDay).map((event) => (
                      <button
                        aria-label={[event.title, formatStart(event), event.night ? strings.nightShift : undefined, shiftMarkOf(event)?.label, openShiftNote(event, strings, kindOf)]
                          .filter(Boolean)
                          .join(", ")}
                        data-event-id={event.id}
                        disabled={event.review === "ghost"}
                        className={[
                          "chrona-sched__chip",
                          "chrona-sched__chip--month",
                          openShiftClass(event, "chip", kindOf),
                          cellDrag.draggingEventId === event.id
                            ? "chrona-sched__chip--dragging"
                            : "",
                          editable ? "chrona-sched__bar--editable" : "",
                          event.review === "proposed"
                            ? "chrona-sched__chip--proposed"
                            : "",
                          event.review === "ghost"
                            ? "chrona-sched__chip--ghost"
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        key={event.id}
                        onClick={
                          onEventClick ? () => onEventClick(event) : undefined
                        }
                        onPointerDown={
                          editable && !isDragLocked(event)
                            ? (downEvent) =>
                                cellDrag.begin(downEvent, {
                                  event,
                                  originDayIndex: dayNumber(event.start),
                                })
                            : undefined
                        }
                        data-on-color={eventFill(event, statusColorRules).color !== undefined ? "" : undefined}
                        data-tint={eventFill(event, statusColorRules).borderLeftColor !== undefined ? "" : undefined}
                        style={eventFill(event, statusColorRules)}
                        type="button"
                      >
                        {showsPin(event) ? <PinGlyph /> : null}
                        <span className="chrona-sched__chip-time">
                          {formatStart(event)}
                        </span>{" "}
                        <span className="chrona-sched__title-text">{event.title}</span>
                        {event.night ? <NightGlyph title={strings.nightShift} /> : null}
                        <ShiftMarkGlyph mark={shiftMarkOf(event)} />
                      </button>
                    ))}
                    {overflow > 0 ? (
                      <div className="chrona-sched__month-more">
                        {formatString(strings.monthMore, { count: overflow })}
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
