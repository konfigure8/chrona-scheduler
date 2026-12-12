import * as React from "react";

import { useBoardHourFormat } from "./boardLocale";
import { formatClock } from "./clock";
import { dateNamesFrom, formatDayLabel } from "./dateNames";
import { useBoardExtension, type ShiftMark } from "./extension";
import type { OpenShiftKindOf } from "./solve";
import { formatString, useSchedulerStrings } from "./strings";
import type { SchedulerUiEvent } from "./types";

/**
 * The extension's mark as a shift draws it: every mark on a shift not under review; on a shift under review only a mark
 * that asks to stand there (ShiftMark.onReview). Absent, a shift under review draws none, as before.
 */
export function markOnShift(event: SchedulerUiEvent, mark: ShiftMark | undefined): ShiftMark | undefined {
  return event.review === undefined || mark?.onReview === true ? mark : undefined;
}

/** The extension's read-only mark on a shift (BoardExtension.shiftMark), if any. */
export function useShiftMarks(): (event: SchedulerUiEvent) => ShiftMark | undefined {
  const shiftMark = useBoardExtension()?.shiftMark;
  return React.useCallback((event: SchedulerUiEvent) => markOnShift(event, shiftMark?.(event)), [shiftMark]);
}

/** The extension's kinds of shift (BoardExtension.openShift), if any. */
export function useOpenShiftKind(): OpenShiftKindOf | undefined {
  return useBoardExtension()?.openShift;
}

const markClass = (mark: ShiftMark): string =>
  mark.tone === "attention" ? "chrona-sched__shift-mark chrona-sched__shift-mark--attention" : "chrona-sched__shift-mark";

/**
 * The mark's glyph on a shift; its tooltip is the mark's words. A bar and a chip have two places for it: "trail",
 * after the title, where every mark sits unless it asks to lead, and "lead", before the title, for a mark that asks to
 * (ShiftMark.leads). With no place the glyph is drawn for every mark.
 */
export function ShiftMarkGlyph({ mark, place }: { readonly mark: ShiftMark | undefined; readonly place?: "lead" | "trail" }): JSX.Element | null {
  if (!mark || mark.quiet || (place !== undefined && (mark.leads === true) !== (place === "lead"))) {
    return null;
  }
  return (
    <span aria-hidden="true" className={place === "lead" ? `${markClass(mark)} chrona-sched__shift-mark--leads` : markClass(mark)} title={mark.label}>
      {mark.glyph}
    </span>
  );
}

/** The mark in a shift's hover card or dialog: its glyph and words, then its times. */
export function ShiftMarkNote({ className, mark }: { readonly className?: string; readonly mark: ShiftMark }): JSX.Element {
  const hourFormat = useBoardHourFormat();
  const dateNames = dateNamesFrom(useSchedulerStrings());
  const [first, ...rest] = (mark.times ?? []).map((time) =>
    formatString(time.label, { date: formatDayLabel(time.at, dateNames), time: formatClock(time.at, hourFormat) }),
  );
  // A note that is no warning (ShiftMark.note): the neutral info box, with its own glyph.
  const info = mark.note?.tone === "info";
  const glyph = info && mark.note?.glyph !== undefined ? mark.note.glyph : mark.glyph;
  const note = (words: string, noteClass: string | undefined): JSX.Element => (
    <p className={["chrona-sched__shift-mark-note", info ? "chrona-sched__shift-mark-note--info" : "", noteClass ?? ""].filter(Boolean).join(" ")} data-note-tone={info ? "info" : undefined}>
      {glyph ? (
        <span aria-hidden="true" className={markClass(mark)}>
          {glyph}
        </span>
      ) : null}
      <span>{words}</span>
    </p>
  );
  if (mark.details) {
    // The mark's own title and lines (ShiftMark.details): the title beside the glyph, then each line on its own row.
    return (
      <div className={className ? `chrona-sched__shift-mark-details ${className}` : "chrona-sched__shift-mark-details"} data-testid="shift-mark-details">
        {note(mark.details.title, "chrona-sched__shift-mark-details-title")}
        <ul className="chrona-sched__shift-mark-lines">
          {mark.details.lines.map((line, index) => (
            <li key={`${index}-${line}`}>{line}</li>
          ))}
        </ul>
        {mark.details.closing !== undefined ? <p className="chrona-sched__shift-mark-closing">{mark.details.closing}</p> : null}
      </div>
    );
  }
  return note([first ? `${mark.label} ${first}` : mark.label, ...rest].join(" · "), className);
}

/** The mark where open work is listed (ShiftMark.inOpenWork): the extension's mark, only when it asks to show there. */
export function useOpenWorkMarks(): (event: SchedulerUiEvent) => ShiftMark | undefined {
  const markOf = useShiftMarks();
  return React.useCallback(
    (event: SchedulerUiEvent) => {
      const mark = markOf(event);
      return mark?.inOpenWork === true ? mark : undefined;
    },
    [markOf],
  );
}

/** The legend's entries for the marks on the shifts in view: one per kind of mark, in the order first met. */
export function useShiftMarkLegend(events: readonly SchedulerUiEvent[]): readonly ShiftMark[] {
  const markOf = useShiftMarks();
  const seen = new Map<string, ShiftMark>();
  for (const event of events) {
    const mark = markOf(event);
    // A mark with legend words of its own (ShiftMark.legend) is listed by them, once for all that share them.
    const words = mark?.legend ?? mark?.label;
    if (mark && words !== undefined && !mark.quiet && !seen.has(words)) {
      seen.set(words, mark.legend === undefined ? mark : { ...mark, label: mark.legend });
    }
  }
  return [...seen.values()];
}
