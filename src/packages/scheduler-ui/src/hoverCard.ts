/**
 * What a shift's hover card shows, row by row (Matt 2026-11-13; decisions 2026-11-16: "yes, take
 * recommendations"). Every extra row shows only when the shift has it; the full detail stays one click
 * away in the shift dialog, so the card has no "More" expander. The card is shared by the free board and
 * the Workforce board: an extension's own rows come in as entries (BoardExtension.hoverEntries).
 *
 * - The status as a chip beside the title, never also as a row: the field keyed "status".
 * - Pinned as a mark beside the title; On call, night, split shift and busy elsewhere as chips.
 * - One Times row: the day, start and end, and the length in brackets. A shift past midnight names its
 *   end day. Time worked and the span both show when breaks make them differ.
 * - Breaks as tags, paid or unpaid in brackets; the board's time zone.
 */
import { formatClock, formatClockRange } from "./clock";
import { formatDayLabel, type DateNames } from "./dateNames";
import { showsPin } from "./locks";
import { normalizeGaps, spanMinutes, workedMinutes } from "./spans";
import { formatString, type SchedulerStrings } from "./stringResources";
import type { HourFormat } from "./timeAxis";
import { clockMinutesBetween } from "./timeZone";
import type { SchedulerEventField, SchedulerUiEvent } from "./types";

/** A tag in a hover card row: filled (a Must skill) or outlined. */
export interface HoverCardTag {
  readonly label: string;
  /** Absent = outlined. */
  readonly look?: "filled";
}

/** The icons a row's label can carry (HoverCardEntry.icon). */
export type HoverCardIcon = "calendar" | "clock" | "person" | "pin" | "place" | "prefers" | "priority" | "prohibited" | "skills" | "territory" | "window";

/**
 * A link in a row (HoverCardEntry.link): its words, and what a click does. The host opens the target itself (a new
 * tab, through its platform), so the card asks nothing of the target until the click.
 */
export interface HoverCardLink {
  readonly label: string;
  readonly onOpen: () => void;
  /**
   * The link's accessible name, where its words alone do not tell it from another link of the card: the words with
   * the section's heading before them ("Start location: Open in Google Maps"). It holds the link's words, so a
   * speech user can still say them. Absent = the link is named by its words, as before.
   */
  readonly name?: string;
  /** The link leaves the app (a new tab): Fluent's Open icon stands after its words. Absent = the words alone, as before. */
  readonly external?: boolean;
}

/** One line of a row's small table (HoverCardEntry.pairs). */
export interface HoverCardPair {
  readonly label: string;
  readonly value: string;
  /** Under the value, in the muted tone: why the value is what it is (a day's time off). Absent = none. */
  readonly note?: string;
  /** Absent = the card's text. "muted": nothing to say of this line (not available). "attention": the value could not be read. */
  readonly tone?: "attention" | "muted";
}

/** A line of a shift's hover card. */
export interface HoverCardEntry {
  readonly label: string;
  /** The line's words; with `tags`, the tags' words for a reader that reads no tags. */
  readonly value: string;
  /** Full width, on a line of its own. */
  readonly wide?: boolean;
  /** Shown as tags in place of the value. */
  readonly tags?: readonly HoverCardTag[];
  /**
   * Shown in place of the value, as a small table: each pair's label in the muted tone, its value beside it, such as a
   * resource's working hours, a day to a line. Absent = the value.
   */
  readonly pairs?: readonly HoverCardPair[];
  /**
   * Shown in place of the value, as Fluent's Link: a place on the map a click opens (Matt 2026-11-18). The row's
   * value is its words for a reader that draws no link. A card that holds one takes the pointer and stays while the
   * pointer is on it, as a card with a pencil does, and Tab reaches the link as it reaches the card's buttons
   * (hoverCardKey). Absent = the value, as before.
   */
  readonly link?: HoverCardLink;
  /** A Fluent icon before the label, where a card's rows are its sections (a resource's card). Absent = no icon. */
  readonly icon?: HoverCardIcon;
  /** A rule across the card above this row, where one block of rows holds more than one section. Absent = none. */
  readonly rule?: boolean;
  /**
   * The row stands for rows that are not there yet: `busy` while they are read (a spinner in the icon column), `failed`
   * when the read failed (an error glyph there, the label in the danger tone, and `action` as a small button beside
   * it). The label is the whole row: it has no value. Said as a status. Absent = an ordinary row.
   */
  readonly state?: "busy" | "failed";
  /** With `state: "failed"`: what the planner can do about it, as a small button on the row (Try again). */
  readonly action?: { readonly label: string; readonly onSelect: () => void };
  /**
   * Shown as the card's chip of this kind, in its own words (the value), in place of a row: a Workforce duty ("On call
   * from home") is the On call chip.
   */
  readonly chip?: "onCall";
}

/** A chip under the title: what kind of shift it is. */
export interface HoverCardChip {
  readonly kind: "elsewhere" | "night" | "onCall" | "split";
  readonly label: string;
}

/** The status chip's look: assigned, needing cover (the board's warm attention), or plain. */
export type HoverCardStatusTone = "assigned" | "needsCover" | "neutral";

export interface HoverCardModel {
  readonly title: string;
  readonly status?: { readonly text: string; readonly tone: HoverCardStatusTone };
  readonly pinned: boolean;
  readonly chips: readonly HoverCardChip[];
  /** Times, breaks and the time zone. */
  readonly when: readonly HoverCardEntry[];
  /** Who works it and the shift's own details. */
  readonly details: readonly HoverCardEntry[];
}

/**
 * A host's own words for a length under an hour, such as "{minutes} min" (SchedulerSurfaceProps.minutesLength). Absent
 * = such a length is written with its hours, "0 h 45 min", as before.
 */
export interface MinutesWords {
  readonly hoverMinutes?: string;
}
type LengthWords = Pick<SchedulerStrings, "hoverHours" | "hoverHoursMinutes"> & MinutesWords;

export type HoverCardStrings = Pick<
  SchedulerStrings,
  | "assignedTo"
  | "hoverBreak"
  | "hoverBreakPaid"
  | "hoverBreakUnpaid"
  | "hoverBreaks"
  | "hoverDayTime"
  | "hoverHours"
  | "hoverHoursMinutes"
  | "hoverSplitShift"
  | "hoverTimes"
  | "hoverTimesLength"
  | "hoverWorkedAndSpan"
  | "legendBusyElsewhere"
  | "legendOnCall"
  | "needsCover"
  | "nightShift"
  | "requiredSkills"
  | "timeZoneChip"
  | "unassigned"
> &
  MinutesWords;

export interface HoverCardInput {
  readonly strings: HoverCardStrings;
  readonly dateNames: DateNames;
  readonly hourFormat: HourFormat;
  /** The board's time zone (the toolbar's chip). Absent = the board shows none. */
  readonly timeZoneLabel?: string;
  /** The assigned worker's name. */
  readonly resourceName?: string;
  /** Open work that is no gap in cover (on call, or an extension's open kind): "Unassigned", not "Needs cover". */
  readonly openWork: boolean;
  /** An extension's own rows, in place of the shift's fields (BoardExtension.hoverEntries). Absent = the fields. */
  readonly extensionEntries?: readonly HoverCardEntry[];
  /** What the Times row says for an item with no date yet (`undated`), such as "No date". Absent = such an item's row is written from its dates, as before. */
  readonly undatedText?: string;
  /** The rows carry their sections' icons (the card in sections). Absent = no icon, as before. */
  readonly icons?: boolean;
}

/** The field the status chip shows. */
export const STATUS_FIELD_KEY = "status";

/** A break of 1 hour or more makes a split shift (Matt 2026-11-14). */
const SPLIT_BREAK_MINUTES = 60;

/**
 * Hours and minutes in the board's language (W2-P12: never the component's own "h" and "m"). One amount never splits
 * over two lines ("8 Std. 30 Min."): its spaces are no-break spaces. The Unscheduled panel uses it too.
 */
/**
 * An item's length in the unscheduled list: its hours and minutes from start to end. Empty for an undated item whose
 * host knows no length (SchedulerUiEvent.lengthUnknown): its placeholder start and end are not a length to show.
 */
export function listLengthText(
  event: Pick<SchedulerUiEvent, "end" | "lengthUnknown" | "start" | "undated">,
  words: LengthWords,
): string {
  if (event.undated === true && event.lengthUnknown === true) {
    return "";
  }
  return formatHoursMinutes(clockMinutesBetween(event.start, event.end), words);
}

export function formatHoursMinutes(totalMinutes: number, words: LengthWords): string {
  const minutes = Math.round(totalMinutes);
  const hours = String(Math.floor(minutes / 60));
  const rest = minutes % 60;
  // A host's own words for a length under an hour (MinutesWords); without them the hours are written.
  const amount =
    rest === 0
      ? formatString(words.hoverHours, { hours })
      : words.hoverMinutes !== undefined && minutes > 0 && minutes < 60
        ? formatString(words.hoverMinutes, { minutes: String(rest) })
        : formatString(words.hoverHoursMinutes, { hours, minutes: String(rest) });
  return amount.replace(/ /g, " ");
}

const sameDay = (first: Date, second: Date): boolean =>
  first.getFullYear() === second.getFullYear() && first.getMonth() === second.getMonth() && first.getDate() === second.getDate();

/**
 * The Times row's value: "Tue 3 Nov, 1pm-9:30pm (8 h)". A shift past midnight names its end day ("Tue 3 Nov,
 * 8pm-Wed 4 Nov, 6am (10 h)"). The length is TIME WORKED; when breaks make the span differ, both show ("(8 h worked, 9 h
 * span)"): a chef on 9-2 then 5-10 works 10 h across a 13 h span, and the span is what span-of-hours rules count
 * (Docs/domain_model.md section 4).
 */
export function formatShiftTimes(event: Pick<SchedulerUiEvent, "end" | "gaps" | "start">, input: Pick<HoverCardInput, "dateNames" | "hourFormat" | "strings">): string {
  const { dateNames, hourFormat, strings } = input;
  const start = formatClock(event.start, hourFormat);
  const end = formatClock(event.end, hourFormat);
  const startDay = formatDayLabel(event.start, dateNames);
  // Every time range on the board is compact, a hyphen and no spaces (Matt 2026-11-20, "compact is better").
  const times = sameDay(event.start, event.end)
    ? formatString(strings.hoverDayTime, { day: startDay, time: formatClockRange(event.start, event.end, hourFormat) })
    : `${formatString(strings.hoverDayTime, { day: startDay, time: start })}-${formatString(strings.hoverDayTime, { day: formatDayLabel(event.end, dateNames), time: end })}`;
  const shift = event as SchedulerUiEvent;
  const worked = workedMinutes(shift);
  const span = spanMinutes(shift);
  const length =
    Math.round(worked) === Math.round(span)
      ? formatHoursMinutes(worked, strings)
      : formatString(strings.hoverWorkedAndSpan, { span: formatHoursMinutes(span, strings), worked: formatHoursMinutes(worked, strings) });
  // The length in brackets wraps as one piece, never "(8 h worked, 9 h" over "span)".
  return formatString(strings.hoverTimesLength, { length: length.replace(/ /g, " "), times });
}

/** The shift's breaks as tags: "Meal break (unpaid)"; a break with no name is "Break". */
export function breakTags(event: SchedulerUiEvent, strings: Pick<SchedulerStrings, "hoverBreak" | "hoverBreakPaid" | "hoverBreakUnpaid">): readonly HoverCardTag[] {
  return normalizeGaps(event).map((gap) => {
    const name = gap.label?.trim() ? gap.label.trim() : strings.hoverBreak;
    return { label: formatString(gap.paid === true ? strings.hoverBreakPaid : strings.hoverBreakUnpaid, { break: name }) };
  });
}

/** A split shift: one shift with a break of 1 hour or more (Matt 2026-11-14), never two linked rows. */
export function isSplitShift(event: SchedulerUiEvent): boolean {
  return normalizeGaps(event).some((gap) => clockMinutesBetween(gap.start, gap.end) >= SPLIT_BREAK_MINUTES);
}

/** The card's rows for one shift. */
export function hoverCardModel(event: SchedulerUiEvent, input: HoverCardInput): HoverCardModel {
  const { strings } = input;
  const statusField = (event.fields ?? []).find((field) => field.key === STATUS_FIELD_KEY && field.value.trim().length > 0);
  const tone: HoverCardStatusTone = event.status === "assigned" ? "assigned" : input.openWork ? "neutral" : "needsCover";
  const onCallEntry = input.extensionEntries?.find((entry) => entry.chip === "onCall");
  const onCall = onCallEntry?.value ?? (event.onCall === true ? strings.legendOnCall : undefined);
  const chips: HoverCardChip[] = [
    ...(onCall ? [{ kind: "onCall" as const, label: onCall }] : []),
    ...(event.night === true ? [{ kind: "night" as const, label: strings.nightShift }] : []),
    ...(isSplitShift(event) ? [{ kind: "split" as const, label: strings.hoverSplitShift }] : []),
    ...(event.elsewhere === true ? [{ kind: "elsewhere" as const, label: strings.legendBusyElsewhere }] : []),
  ];
  const breaks = breakTags(event, strings);
  // An item with no date yet has no times to write: the row says so, with its length where it has one.
  const length = event.undated === true && input.undatedText !== undefined ? listLengthText(event, strings) : undefined;
  const times =
    length === undefined || input.undatedText === undefined
      ? formatShiftTimes(event, input)
      : length === ""
        ? input.undatedText
        : formatString(strings.hoverTimesLength, { length, times: input.undatedText });
  const when: HoverCardEntry[] = [
    { ...(input.icons ? { icon: "calendar" as const } : {}), label: strings.hoverTimes, value: times, wide: true },
    ...(breaks.length > 0 ? [{ label: strings.hoverBreaks, tags: breaks, value: breaks.map((tag) => tag.label).join(", "), wide: true }] : []),
    // A full row: "Your time zone (UTC-08:00)" never breaks inside its offset. An item with no date has no clock to name.
    ...(input.timeZoneLabel && length === undefined ? [{ ...(input.icons ? { icon: "clock" as const } : {}), label: strings.timeZoneChip, value: input.timeZoneLabel, wide: true }] : []),
  ];
  // The status is the chip's: its field never shows again as a row.
  const fields = (event.fields ?? []).filter((field: SchedulerEventField) => field.key !== STATUS_FIELD_KEY);
  const details: HoverCardEntry[] = [
    {
      ...(input.icons ? { icon: "person" as const } : {}),
      label: strings.assignedTo,
      value: event.status === "needsCover" ? (input.openWork ? strings.unassigned : strings.needsCover) : (input.resourceName ?? event.resourceId),
    },
    ...(event.requiredTags && event.requiredTags.length > 0 ? [{ ...(input.icons ? { icon: "skills" as const } : {}), label: strings.requiredSkills, value: event.requiredTags.join(", ") }] : []),
    ...(input.extensionEntries?.filter((entry) => entry.chip === undefined) ?? fields),
  ];
  return {
    chips,
    details,
    pinned: showsPin(event),
    ...(statusField ? { status: { text: statusField.value.trim(), tone } } : {}),
    title: event.title,
    when,
  };
}
