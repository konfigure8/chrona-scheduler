import type { ExtensionAgreementRuleKinds } from "./ruleRegistry";

export type SchedulerViewKind =
  | "agenda"
  | "day"
  | "month"
  | "roster"
  | "timeline"
  | "topDown"
  | "week";

export interface TimeWindow {
  readonly end: Date;
  readonly start: Date;
}

export interface SchedulerResource {
  /**
   * The agreement the person works under (SchedulerAgreement.id): its
   * rules in force on a date limit their rest and days in a row.
   * Absent = no agreement, so neither limit is checked for them.
   */
  readonly agreementId?: string;
  /** Weekly capacity in hours; shown as "assigned/capacity" when present. */
  readonly capacityHours?: number;
  /**
   * F65 Contracts and employment types: the person's own terms, one in
   * force on each day. Absent = no contract: no contract hours, and no
   * hourly rate from a contract.
   */
  readonly contracts?: readonly PersonContract[];
  /** Employer cost per hour in cents; activates the cost tier
   * (F22 deliverable 2) and travels on the wire (F23: ruled kept). */
  readonly costCentsPerHour?: number;
  /**
   * Generic mapped attributes (skills, location, capacity, ...). The host
   * adapter decides meaning; components only display, group, and filter.
   */
  readonly fields?: readonly SchedulerEventField[];
  /**
   * Classification map: grouping-set name -> value ("Teams" ->
   * "Kitchen", "Locations" -> "Upstairs"). The board groups rows by
   * any set; people without a value in the active set land in the
   * Ungrouped bucket. chr_groupset/chr_group in Dataverse.
   */
  readonly groups?: Readonly<Record<string, string>>;
  readonly id: string;
  readonly name: string;
  /** Short badge labels (e.g. skill tags) rendered on the resource row. */
  readonly tags?: readonly string[];
  /**
   * A note per held tag the resource is not fully backed for (an assigned
   * role whose skills are not all present): the pill shows the warning
   * stroke and the note as its tooltip.
   */
  readonly tagNotes?: Readonly<Record<string, string>>;
  /**
   * F4 Validated role membership: when each held tag holds, for a tag held
   * only on some days (a role whose licence expires). A tag with no entry
   * holds at any time; an empty list holds at none, so a role whose
   * required skill is missing stays on the row and blocks every shift.
   */
  readonly tagSpans?: Readonly<Record<string, readonly TagSpan[]>>;
}

/** F4: one span in which a held tag holds; no start or end leaves that side open, the end exclusive. */
export interface TagSpan {
  readonly end?: Date;
  readonly start?: Date;
}

/**
 * F4 Validated role membership: whether the resource holds a tag over a
 * span, from its start to its end. With no span given, holding the tag is
 * enough.
 */
export function tagHolds(
  resource: Pick<SchedulerResource, "tagSpans" | "tags"> | undefined,
  tag: string,
  during?: { readonly end: Date; readonly start: Date },
): boolean {
  if (!(resource?.tags ?? []).includes(tag)) {
    return false;
  }
  const spans = resource?.tagSpans?.[tag];
  if (!spans || !during) {
    return true;
  }
  return spans.some(
    (span) =>
      (span.start === undefined || span.start.getTime() <= during.start.getTime()) &&
      (span.end === undefined || span.end.getTime() >= during.end.getTime()),
  );
}

/**
 * F65 Contracts and employment types: one person's own terms from a day
 * to an optional last day, both "YYYY-MM-DD" on the board's clock (no
 * last day = ongoing). The agreement's rules still hold beside them: a
 * contract can add limits but cannot loosen the agreement's.
 */
export interface PersonContract {
  readonly end?: string;
  /** The hours the person is guaranteed each period: a Should target. */
  readonly guaranteedHours?: number;
  readonly hourlyRateCents?: number;
  /** The most hours the person works each period: a Must limit. */
  readonly maxHours?: number;
  /** The period the hours count over. Absent = week. */
  readonly period?: "fortnight" | "month" | "rosterPeriod" | "week";
  readonly start: string;
}

/**
 * Calendar 365-style mapped display field. The hosting adapter (PCF) maps
 * customer Dataverse columns into these; the components never assume a
 * fixed domain shape beyond id/resource/start/end/title.
 */
export interface SchedulerEventField {
  /** A stable name a host can find the field by; the label is localized. */
  readonly key?: string;
  readonly label: string;
  readonly value: string;
}

export type SchedulerEventStatus = "assigned" | "needsCover";

/**
 * A rostered non-working gap inside a shift: a meal break, a smoko, or
 * the break of 1 hour or more of a split shift. Only gaps the customer
 * actually rosters exist here - an unrostered smoko is absent by
 * design, not missing (Docs/domain_model.md section 4).
 */
export interface ShiftGap {
  readonly end: Date;
  /** "Meal break", "Tea" - shown on hover. */
  readonly label?: string;
  /** Paid gaps count as worked time; every gap still counts as cover. */
  readonly paid?: boolean;
  readonly start: Date;
}

export interface SchedulerUiEvent {
  /**
   * Short code for the Roster grid's compact chip (the Code binding),
   * such as "AM" or "ND". Absent = the title's initials.
   */
  readonly code?: string;
  readonly color?: string;
  /**
   * "tint" = the colour is drawn as a soft tint of itself with a stripe
   * of the full colour on the leading edge, and the board's own text
   * (Matt 2026-11-18: "tint, stripe no other changes"), for a host whose
   * colours are a customer's own values: any colour reads calm and the
   * text keeps its contrast. Absent = the colour fills the item, as before.
   */
  readonly colorStyle?: "tint";
  /**
   * Busy elsewhere (Docs/domain_model.md, BUSY ELSEWHERE): the person's
   * shift on another board, which a solve must see but cannot move. It
   * travels pinned and as history, so it counts for rest, overlap and
   * hours, and a breach made only of such shifts is the other board's.
   * Absent = the board's own shift.
   */
  readonly elsewhere?: boolean;
  readonly end: Date;
  readonly fields?: readonly SchedulerEventField[];
  /** See EventFlag: surplus marker owned by generation runs. */
  readonly flag?: EventFlag;
  /**
   * Rostered non-working gaps inside this shift. `start`/`end` remain the
   * ENVELOPE (first start to last end), which is also the span-of-hours
   * measure, so layout and drag maths are unaffected by gaps.
   */
  readonly gaps?: readonly ShiftGap[];
  /**
   * Organizational bucket (department, team, ...), mapped data like
   * everything else. Groups the unscheduled panel; cross-group drop
   * policy stays a host rule via validateChange.
   */
  readonly groups?: Readonly<Record<string, string>>;
  readonly id: string;
  /**
   * A night shift (night rules design): the host decides it from the
   * site's night time or the shift type. The board draws a moon on it,
   * and it travels to the solver with the Night tag, the one the
   * agreement's Nights rules count. Absent = not a night shift.
   */
  readonly night?: boolean;
  /**
   * Set by the surface's proposal preview only, never by a host:
   * "proposed" marks a change under review at its proposed place;
   * "ghost" is the faded, non-interactive copy of a moved item at
   * its current place.
   */
  readonly review?: "ghost" | "proposed";
  /**
   * The pin: it holds the shift's time and date and its person, if it
   * has one, and the solver leaves the shift alone (Timefold
   * `@PlanningPin`). Read it through `src/locks.ts`, never off this
   * field directly - one rule interpreted two ways is the defect class
   * described in Docs/domain_model.md section 12.
   */
  readonly pinned?: boolean;
  /**
   * F24 Repair mode: an on-call shift, Timefold's backup capacity. Its
   * person steps in when someone calls in sick; it is not required
   * work. Absent = an ordinary shift.
   */
  readonly onCall?: boolean;
  /**
   * Provenance of a generated shift (domain model 6.4): the
   * reconciliation identity (template, date, slot). Hand-created
   * shifts have none and are invisible to generation.
   */
  readonly origin?: GeneratedShiftOrigin;
  /**
   * Generic requirement tags (skills, certifications, ...). Matched against
   * `SchedulerResource.tags` for mismatch highlighting; the host decides
   * whether a mismatch warns or blocks via validateChange.
   */
  readonly requiredTags?: readonly string[];
  readonly resourceId: string;
  readonly start: Date;
  readonly status: SchedulerEventStatus;
  readonly title: string;
  /**
   * A row with no start or end yet. It waits in the unscheduled list
   * only - never on the board, in rules, counts or an optimization -
   * and `start`/`end` are placeholders one duration apart, so a drop
   * starts it on the snapped slot and keeps its length.
   */
  readonly undated?: boolean;
  /**
   * With `undated`: the host knows no length for the item, so the unscheduled list shows none (the placeholder
   * `start` and `end` say nothing). Absent = the list shows the length from start to end, as before.
   */
  readonly lengthUnknown?: boolean;
  /**
   * What a drag of the item may change, for a host whose records decide it. "row": the row only; the item keeps its
   * time (a drag across the grid, a drop from the side list and a Roster cell drop all leave its start and end as
   * they are), and "Move to…" is not offered for it. "rowAndStart": the row and the start; the item keeps its
   * length. With either, the item has no resize handles. Read it through `src/locks.ts`. Absent = a drag changes
   * the row, the start and, by its edges, the length, as before.
   */
  readonly moves?: "row" | "rowAndStart";
}

/** Why a flagged generated shift could not be removed. */
export type EventFlagCause = "assigned" | "edited" | "pinned";

/**
 * Generation's surplus marker (domain model 6.4): demand no longer
 * requires this shift and reconciliation was not allowed to remove
 * it. Owned by reconciliation - set and cleared only by generation
 * runs, so it survives storage between sessions.
 */
export interface EventFlag {
  readonly cause: EventFlagCause;
  /** Shifts existing at this origin when flagged. */
  readonly existing: number;
  /** Shifts the template requires at this origin. */
  readonly required: number;
}

/** Generated-shift origin identity (domain model 6.4). */
export interface GeneratedShiftOrigin {
  /** Local occurrence day, "YYYY-MM-DD". */
  readonly dateKey: string;
  /**
   * What generation created (ISO instants), so "unedited" stays
   * decidable after the slot or day leaves the template - section
   * 6.4 demands both removing untouched no-longer-required shifts
   * and never touching edited ones, which requires remembering the
   * created values.
   */
  readonly generated: GeneratedShiftValues;
  readonly slotId: string;
  readonly templateId: string;
}

/** The values Generate gave a shift (GeneratedShiftOrigin.generated); a scenario package may add its own. */
export interface GeneratedShiftValues {
  readonly end: string;
  readonly start: string;
  readonly tags: readonly string[];
  readonly title: string;
}

export type AvailabilityBandKind =
  | "busyElsewhere"
  | "preferred"
  | "unavailable"
  | "unpreferred";

/**
 * The working-time limits and the overtime an agreement rule sets, one
 * kind per rule type the maker picks. The solver checks rest and days
 * in a row; the other kinds stay on the board until the solver takes
 * them (release 2, R2.11).
 */
export type AgreementRuleKind =
  | "averageHours"
  | "daysInARow"
  | "daysOff"
  | "maximumHours"
  | "minimumHours"
  | "minimumRest"
  | "overtime"
  | "weeklyRest"
  | "nightShiftsInARow"
  | "nightShifts"
  | "nightShiftHours"
  | "restAfterNight"
  | "restAfterNights"
  | keyof ExtensionAgreementRuleKinds;

/** Must: a limit a roster keeps. Should: a cost a roster weighs. */
export type AgreementRuleLevel = "must" | "should";

/**
 * The stretch a rule counts over: a day, a week from the board's week
 * start, a fortnight, a calendar month, or the view's roster period. On
 * the site's clock.
 */
export type AgreementRulePeriod = "day" | "fortnight" | "month" | "rosterPeriod" | "week";

/**
 * One dated rule of an agreement, as the maker entered it. The host
 * converts units at its boundary, as it does dates and times: hours
 * entered in hours arrive here in minutes (hours x 60).
 */
export interface SchedulerAgreementRule {
  /** The agreement clause the rule comes from, as the maker wrote it. Absent = none. */
  readonly clause?: string;
  /**
   * restAfterNights: the night shifts in a row, 1 to 14, that start the
   * rest. Absent = 1.
   */
  readonly count?: number;
  /**
   * The rule's last day, inclusive: "YYYY-MM-DD" on the site's clock.
   * Absent = no end.
   */
  readonly end?: string;
  readonly kind: AgreementRuleKind;
  /** Absent = must. Minimum hours and overtime are always should. */
  readonly level?: AgreementRuleLevel;
  /** Off rules stay with the agreement and never apply. */
  readonly on: boolean;
  /**
   * maximumHours, minimumHours, daysOff and overtime: the stretch the
   * value counts over. Absent = week. The other kinds carry none.
   */
  readonly period?: AgreementRulePeriod;
  /**
   * overtime: what an hour past the value pays, as a percentage of the
   * person's hourly rate (150 = time and a half). Absent = not set.
   */
  readonly rate?: number;
  /**
   * The rule's first day: "YYYY-MM-DD" on the site's clock. Absent =
   * always.
   */
  readonly start?: string;
  /**
   * Above 0; a value of 0 or less sets no limit. minimumRest: whole
   * minutes from the end of one shift to the start of the next.
   * daysInARow: the most days a person may work in a row.
   * maximumHours and minimumHours: the most and the fewest minutes
   * worked in each period. daysOff: the fewest days off in each period.
   * overtime: the minutes worked in each period before its rate pays;
   * each overtime rule is one tier. weeklyRest: the minutes off in one
   * stretch in every window of weeks. averageHours: the most minutes a
   * week, on average over each window of weeks. The Nights rules count
   * only night shifts: nightShiftsInARow, the most on days in a row;
   * nightShifts, the most in each period or rolling window of weeks;
   * nightShiftHours, the most minutes worked in one; restAfterNight, the
   * minutes off after one; restAfterNights, the minutes off after a run
   * of at least count of them. A package's own kinds count as it says.
   */
  readonly value: number;
  /**
   * weeklyRest and averageHours: the weeks of each window, 1 to 52.
   * Absent = 1. nightShifts with weeks and no period counts every
   * rolling window of that many weeks.
   */
  readonly weeks?: number;
}

/**
 * A named set of working-time rules people work under. Two rules of
 * one kind in force on one date both hold, so the stricter wins; the
 * rule in force when the later work starts applies.
 */
export interface SchedulerAgreement {
  readonly id: string;
  readonly rules: readonly SchedulerAgreementRule[];
}

/** Host-supplied per-resource availability span rendered as a row background. */
export interface AvailabilityBand {
  readonly end: Date;
  readonly kind: AvailabilityBandKind;
  /**
   * Source label shown on the band ("Ward B roster"). Reserved for
   * `busyElsewhere` cross-view commitments (domain model section 3):
   * read-only spans projected from another roster or any mapped
   * commitment table.
   */
  readonly label?: string;
  readonly resourceId: string;
  readonly start: Date;
}

export interface TimelineConfig {
  /**
   * Week and month open fitted to the board (ruled 2026-09-26): while
   * true the timeline sizes its zoom so the window fills the visible
   * width, and `pxPerHour` waits until the planner zooms.
   */
  readonly fitToWidth?: boolean;
  readonly pxPerHour: number;
  readonly rowHeight: number;
  readonly snapMinutes: number;
}

export const defaultTimelineConfig: TimelineConfig = {
  pxPerHour: 60,
  rowHeight: 56,
  snapMinutes: 15,
};
