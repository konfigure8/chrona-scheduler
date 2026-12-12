import { Button, Combobox, Field, Option, Spinner, type FieldProps } from "@fluentui/react-components";
import { ErrorCircle16Regular } from "@fluentui/react-icons";
import * as React from "react";

import { formatClock } from "./clock";
import { dateNamesFrom, formatDayLabel } from "./dateNames";
import { DialogLayer } from "./dialogLayer";
import { useFullScreen } from "./fullScreen";
import { dayAnswer, fitsOfDay, gridTimeResult, reasonsOf, itemLengthMinutes, minuteOfDay, parseTimeOfDay } from "./gridTime";
import { allowVerdict, refusesChange, type ChangeVerdict, type DragResult, type ValidateChange } from "./interactions";
import { formatString, useSchedulerStrings } from "./strings";
import type { HourFormat } from "./timeAxis";
import type { SchedulerResource, SchedulerUiEvent } from "./types";

/**
 * How long the dialog waits for a check the host can't run yet (ChangeVerdict.pending) before it says so
 * (AGENTS.md 0.2: no silent wait). The host's own reads fail sooner with their own reason; this ends a wait that
 * nothing else ends.
 */
export const GRID_TIME_WAIT_MS = 35_000;

export interface GridTimeDialogProps {
  /** The cell's day, a display date; its time of day is not read. */
  readonly day: Date;
  /** The day as the grid names it ("Wed 18 Nov"). */
  readonly dayLabel: string;
  /** The work-list item dropped: it has a length and no time (gridTime.ts, asksStartTime). */
  readonly event: SchedulerUiEvent;
  readonly hourFormat: HourFormat;
  /** The item's length as the side list writes it ("1 h 5 min"). */
  readonly lengthText: string;
  /** The start the planner gave, as the drop it makes: the grid checks it again and hands it to the host to save. */
  readonly onApply: (result: DragResult) => void;
  readonly onClose: () => void;
  /** The cell's row. */
  readonly resource: SchedulerResource;
  /** The board's snap: the steps of the times offered. */
  readonly snapMinutes: number;
  /** The board's day start, in minutes from midnight: where the time the dialog opens with is looked for from. Absent = midnight. */
  readonly dayStartMinutes?: number;
  /** The host takes a blocked change and decides itself (BoardExtension.takesBlockedChanges). */
  readonly takesBlockedChanges?: boolean;
  /** The host's check, the one a drop on a cell is held to. Absent = every time is allowed. */
  readonly validateChange?: ValidateChange;
}

/**
 * The start time of a work-list item with no time, asked when it is dropped on a Roster grid cell (Matt 2026-12-09:
 * "can we pop a dialog asking for the exact time in roster mode?"; the rest is agent design, not ruled). The cell
 * gives the resource and the day and the item its length: shown, not changed here. The planner picks or types the
 * start; it is checked as it is entered, by the host's check of a drop. It opens with the earliest time of the day
 * that fits. A refused time says why next to the field and Apply is off; a time with a warning says it and can be
 * applied, as a drop with a warning. Apply is the grid's drop; Cancel, Escape and Close leave the item in the list.
 *
 * A host that takes blocked changes and decides itself (BoardExtension.takesBlockedChanges; Matt 2026-12-10: "workforce
 * let's overrides happend for manual drops"; the how is agent design, not ruled): a refused time is told as a note
 * and can be applied, and the host gets it with its block verdict, as it gets a blocked timed drop. A day no time fits
 * on opens with an empty field, the day's reasons as a note and no times to pick: the planner types the start. A
 * check that failed (ChangeVerdict.unchecked) is applied on no host.
 *
 * The layout (Matt 2026-12-10: "revisit and polish the design of the popup - it's unbalanced looks like it's done
 * without love to detail, font hierarchy, beautiful layout etc."; the design is agent design, not ruled): the dialog
 * pattern's single-column form, 560 px, on one grid of two equal columns. First what the cell gave, quiet: the
 * resource and the date. Then the one thing asked: Start, with End beside it, which follows the start by the item's
 * length. The field's message takes the dialog's whole width under both, and keeps its place.
 */
export function GridTimeDialog(props: GridTimeDialogProps): JSX.Element {
  const { day, dayStartMinutes, event, hourFormat, onApply, onClose, resource, snapMinutes, takesBlockedChanges, validateChange } = props;
  const strings = useSchedulerStrings();
  const mountNode = useFullScreen()?.mountNode;
  const lengthMinutes = itemLengthMinutes(event);
  const clock = React.useCallback((minutes: number): string => formatClock(minuteOfDay(day, minutes), hourFormat), [day, hourFormat]);
  // Try again asks the host once more: the count is all that changes.
  const [asked, setAsked] = React.useState(0);
  const check = React.useCallback(
    (minutes: number): ChangeVerdict => validateChange?.(event, gridTimeResult(day, minutes, lengthMinutes, resource.id)) ?? allowVerdict,
    // `asked` is read by no line: a new count is a new check.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [asked, day, event, lengthMinutes, resource.id, validateChange],
  );
  // The day's times, each put to the check once per check the host gives (gridTime.ts, fitsOfDay).
  const dayFit = React.useMemo(() => fitsOfDay(snapMinutes, check, dayStartMinutes), [check, dayStartMinutes, snapMinutes]);
  const [text, setText] = React.useState("");
  const [open, setOpen] = React.useState(false);
  // Whether the box holds typed text that no arrow key has moved off since (the list's pick is the list's to take).
  const typed = React.useRef(false);
  // The dialog opens with the earliest time that fits, once the day could be checked.
  const [opened, setOpened] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  React.useEffect(() => {
    if (opened || dayFit.pending || dayFit.failed !== undefined) {
      return;
    }
    setOpened(true);
    setText(dayFit.first === undefined ? "" : clock(dayFit.first));
  }, [clock, dayFit, opened]);
  React.useEffect(() => {
    if (opened) {
      inputRef.current?.focus({ preventScroll: true });
      inputRef.current?.select();
    }
  }, [opened]);

  const minutes = parseTimeOfDay(text);
  const verdict = React.useMemo(() => (minutes === undefined ? undefined : check(minutes)), [check, minutes]);
  const waits = dayFit.pending || verdict?.pending === true;
  // A wait that does not end says so, with what to do.
  const [waitedOut, setWaitedOut] = React.useState(false);
  React.useEffect(() => {
    if (!waits) {
      setWaitedOut(false);
      return undefined;
    }
    const timer = setTimeout(() => setWaitedOut(true), GRID_TIME_WAIT_MS);
    return () => clearTimeout(timer);
  }, [asked, waits]);
  const busy = waits && !waitedOut;
  // The check failed (ChangeVerdict.unchecked), for the day or for the time entered: what failed, as the host says it.
  const unchecked = dayFit.failed ?? (verdict?.kind === "block" && verdict.unchecked === true ? reasonsOf(verdict) : undefined);
  const failed = (waits && waitedOut) || unchecked !== undefined;

  const ids = React.useRef(`chrona-grid-time-${Math.random().toString(36).slice(2)}`).current;
  const refused = verdict !== undefined && refusesChange(verdict, takesBlockedChanges);
  const canApply = opened && !waits && unchecked === undefined && minutes !== undefined && verdict !== undefined && !refused;
  const apply = (): void => {
    if (canApply && minutes !== undefined) {
      onApply(gridTimeResult(day, minutes, lengthMinutes, resource.id));
    }
  };

  // The field's one line: what is missing, why a time is refused, or what a time is noted for.
  const message = ((): { readonly reasons?: readonly string[]; readonly state: "error" | "warning"; readonly text: string; readonly todo?: string } | undefined => {
    if (!opened || waits || unchecked !== undefined) {
      return undefined;
    }
    if (text.trim() === "") {
      if (dayFit.first !== undefined) {
        return { state: "error", text: strings.gridTimeRequired };
      }
      // No time fits: the day's reasons one by one (gridTime.ts, DayFit.reasons), then what to do: another day or
      // resource, or, where the host decides on blocked changes, a start to type.
      return dayAnswer(dayFit, takesBlockedChanges) === "hostDecides"
        ? { reasons: dayFit.reasons ?? [], state: "warning", text: strings.gridTimeNoFit, todo: strings.gridTimeRequired }
        : { reasons: dayFit.reasons ?? [], state: "error", text: strings.gridTimeNoFit, todo: strings.gridTimeTry };
    }
    if (minutes === undefined || verdict === undefined) {
      return { state: "error", text: formatString(strings.gridTimeInvalid, { example: clock(9 * 60 + 30) }) };
    }
    if (verdict.kind === "block" && !refused) {
      // The host decides on a blocked change: the reason is a note, and the time can be applied.
      return verdict.reason ? { state: "warning", text: formatString(strings.noticeWarning, { reason: verdict.reason }) } : undefined;
    }
    if (verdict.kind === "block") {
      return { state: "error", text: verdict.reason ? formatString(strings.noticeBlocked, { reason: verdict.reason }) : strings.dialogNotAllowed };
    }
    if (verdict.kind === "warn" && verdict.reason) {
      return { state: "warning", text: formatString(strings.noticeWarning, { reason: verdict.reason }) };
    }
    return undefined;
  })();
  // When it ends: the time, with its day when that is the next one.
  const ends = ((): string | undefined => {
    if (minutes === undefined || !opened || waits) {
      return undefined;
    }
    const end = minuteOfDay(day, minutes + lengthMinutes);
    const sameDay = end.getDate() === day.getDate() && end.getMonth() === day.getMonth();
    const time = formatClock(end, hourFormat);
    return sameDay ? time : formatString(strings.hoverDayTime, { day: formatDayLabel(end, dateNamesFrom(strings)), time });
  })();
  // The field's message: one sentence; for a day no time fits on, the sentence, each reason on a line of its own, and what to do.
  const said =
    message === undefined ? undefined : message.reasons === undefined ? (
      message.text
    ) : (
      <React.Fragment>
        <span>{message.text}</span>
        {message.reasons.length > 0 ? (
          <ul className="chrona-sched__grid-time-reasons" data-testid="grid-time-reasons">
            {message.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        ) : null}
        <span className="chrona-sched__grid-time-todo">{message.todo}</span>
      </React.Fragment>
    );

  return (
    <DialogLayer onEscape={onClose} role="presentation">
      <div
        aria-busy={busy}
        aria-labelledby={`${ids}-title ${ids}-context`}
        aria-modal="true"
        className="chrona-sched__dialog chrona-sched__grid-time"
        data-testid="grid-time-dialog"
        role="dialog"
      >
        <div className="chrona-sched__dialog-header">
          <span className="chrona-sched__grid-time-heading">
            <span className="chrona-sched__dialog-title" id={`${ids}-title`}>
              {strings.gridTimeTitle}
            </span>
            <span className="chrona-sched__grid-time-context" data-testid="grid-time-item" id={`${ids}-context`} title={event.title}>
              {event.title}
            </span>
          </span>
          <button aria-label={strings.close} className="chrona-sched__dialog-close" data-testid="grid-time-close" onClick={onClose} type="button">
            ×
          </button>
        </div>
        <div className="chrona-sched__dialog-body">
          {/* What the cell gave: read, not entered. */}
          <dl className="chrona-sched__grid-time-facts">
            <div>
              <dt>{strings.resourceHeader}</dt>
              <dd data-testid="grid-time-resource" title={resource.name}>
                {resource.name}
              </dd>
            </div>
            <div>
              <dt>{strings.gridTimeDate}</dt>
              <dd data-testid="grid-time-date">{props.dayLabel}</dd>
            </div>
          </dl>
          {/* What is asked: Start, and End beside it. The field's parts lie on the form's grid (styles.css), so its message takes the whole width under both and keeps its place. */}
          <div className="chrona-sched__grid-time-form">
            <Field
              className="chrona-sched__grid-time-start"
              label={{ children: strings.start, className: "chrona-sched__grid-time-label" }}
              required
              validationMessage={said === undefined ? undefined : ({ children: said, className: "chrona-sched__grid-time-message", "data-testid": "grid-time-message", id: `${ids}-message` } as FieldProps["validationMessage"])}
              validationState={message?.state ?? "none"}
            >
              <Combobox
                className="chrona-sched__grid-time-picker"
                data-testid="grid-time-start"
                disabled={!opened || failed}
                freeform
                input={{ className: "chrona-sched__grid-time-input" }}
                // Seven times, then the list scrolls: Fluent would size it to the window's height, so it sizes the width alone.
                listbox={{ className: "chrona-sched__grid-time-list", style: { maxHeight: "240px" } }}
                positioning={{ autoSize: "width" }}
                mountNode={mountNode}
                // A typed time reads in the board's time format once the box is left ("14:30" on a 12-hour board becomes "2:30pm").
                onBlur={() => {
                  if (minutes !== undefined) {
                    setText(clock(minutes));
                  }
                }}
                onChange={(changeEvent) => {
                  typed.current = true;
                  setText(changeEvent.target.value);
                }}
                onKeyDown={(keyEvent) => {
                  if (keyEvent.key === "ArrowDown" || keyEvent.key === "ArrowUp" || keyEvent.key === "PageDown" || keyEvent.key === "PageUp") {
                    typed.current = false;
                  }
                  // Enter on a typed time, or with the list closed, applies it; a time picked in the list with the arrow keys is the list's to take.
                  if (keyEvent.key === "Enter" && (typed.current || !open)) {
                    keyEvent.preventDefault();
                    setOpen(false);
                    apply();
                  }
                }}
                onOpenChange={(_, data) => setOpen(data.open)}
                onOptionSelect={(selectEvent, data) => {
                  // Typing opens the list, and Enter or Tab would then make the list pick its own active time over the typed one.
                  if (typed.current && "key" in selectEvent) {
                    return;
                  }
                  if (data.optionValue !== undefined) {
                    typed.current = false;
                    setText(clock(Number(data.optionValue)));
                    setOpen(false);
                  }
                }}
                // No time to pick (a day no time fits on, on a host that decides): no empty list opens; the start is typed.
                open={open && dayFit.fits.length > 0}
                // An empty box shows the shape of a time, never a time: no time is chosen.
                placeholder={hourFormat === "24" ? "--:--" : "--:-- --"}
                ref={inputRef}
                selectedOptions={minutes === undefined ? [] : [String(minutes)]}
                value={text}
              >
                {dayFit.fits.map((fit) => (
                  <Option key={fit} text={clock(fit)} value={String(fit)}>
                    {clock(fit)}
                  </Option>
                ))}
              </Combobox>
            </Field>
            <div className="chrona-sched__grid-time-end">
              <span className="chrona-sched__grid-time-label" id={`${ids}-end`}>
                {strings.gridTimeEnd}
              </span>
              <span aria-labelledby={`${ids}-end`} aria-live="polite" className="chrona-sched__grid-time-end-value" role="group">
                {/* No end yet: a dash alone. The length follows an end only: after a dash it reads as a minus, and alone as the end. */}
                {ends === undefined ? (
                  <span className="chrona-sched__grid-time-length" data-testid="grid-time-ends">
                    {"\u2013"}
                  </span>
                ) : (
                  <>
                    <span data-testid="grid-time-ends">{ends}</span>
                    <span className="chrona-sched__grid-time-length" data-testid="grid-time-length">
                      {props.lengthText}
                    </span>
                  </>
                )}
              </span>
            </div>
            {/* The wait covers what waits, the times: the facts above stay readable, Cancel and Close stay in reach. */}
            {busy ? (
              <div className="chrona-sched__grid-time-wait" data-testid="grid-time-wait">
                <Spinner label={strings.gridTimeChecking} size="tiny" />
              </div>
            ) : null}
            {failed ? (
              <p className="chrona-sched__grid-time-failed" data-testid="grid-time-failed" role="alert">
                <ErrorCircle16Regular aria-hidden="true" className="chrona-sched__grid-time-failed-glyph" />
                {/* What the dialog could not do, then what failed as the host says it. */}
                <span>
                  {strings.gridTimeCheckFailed}
                  {unchecked !== undefined && unchecked.length > 0 ? (
                    <span className="chrona-sched__grid-time-failed-cause" data-testid="grid-time-failed-cause">
                      {unchecked.join(" ")}
                    </span>
                  ) : null}
                </span>
                <Button
                  data-testid="grid-time-retry"
                  onClick={() => {
                    // A failed read is read again by the host; then the day is put to the check again.
                    (dayFit.retry ?? (verdict?.unchecked === true ? verdict.retry : undefined))?.();
                    setWaitedOut(false);
                    setAsked((count) => count + 1);
                  }}
                  size="small"
                >
                  {strings.tryAgain}
                </Button>
              </p>
            ) : null}
          </div>
        </div>
        <div className="chrona-sched__dialog-actions">
          <button data-testid="grid-time-cancel" onClick={onClose} type="button">
            {strings.cancel}
          </button>
          <button
            aria-describedby={message ? `${ids}-message` : undefined}
            className="chrona-sched__dialog-primary"
            data-testid="grid-time-apply"
            disabled={!canApply}
            onClick={apply}
            type="button"
          >
            {strings.apply}
          </button>
        </div>
      </div>
    </DialogLayer>
  );
}
