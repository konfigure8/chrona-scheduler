/**
 * Every user-facing label the components render. The host supplies a
 * partial override (the PCF adapter will feed resx resources in Phase
 * F); anything omitted falls back to English. Templates use {name}
 * placeholders resolved by formatString.
 */
import type { EventFlag } from "./types";

export interface SchedulerStrings {
  readonly agendaEmpty: string;
  readonly apply: string;
  readonly assignedTo: string;
  /** The create dialog's assignee when no resource lane exists yet. */
  readonly unassigned: string;
  readonly cancel: string;
  readonly close: string;
  readonly delete: string;
  readonly deleteConfirmAction: string;
  readonly deleteConfirmCount: string;
  readonly deleteConfirmMessage: string;
  /** The body of a set's delete confirm, under its counted title. */
  readonly deleteConfirmUndone: string;
  readonly deleteConfirmTitle: string;
  readonly dialogFinishAfterStart: string;
  readonly directionEarlier: string;
  readonly directionLater: string;
  readonly dialogNameRequired: string;
  readonly dialogBestOptions: string;
  readonly dialogNotAllowed: string;
  readonly dialogOtherOptions: string;
  readonly draftItem: string;
  /** The hover card's lengths: whole hours, and hours and minutes (W2-P12). */
  readonly hoverHours: string;
  readonly hoverHoursMinutes: string;
  /** The hover card's Times row (Matt 2026-11-13): its label, a day with its time, start to end, and the length in brackets. */
  readonly hoverTimes: string;
  readonly hoverDayTime: string;
  readonly hoverTimesLength: string;
  /** The length when breaks make time worked and the span differ (decision 2026-11-16). */
  readonly hoverWorkedAndSpan: string;
  /** The hover card's breaks as tags: the row's label, a break with no name, and paid or unpaid in brackets. */
  readonly hoverBreaks: string;
  readonly hoverBreak: string;
  readonly hoverBreakPaid: string;
  readonly hoverBreakUnpaid: string;
  /** The pin mark beside the hover card's title: its name. */
  readonly hoverPinned: string;
  /** The hover card's chip on a shift with a break of 1 hour or more (Matt 2026-11-14). */
  readonly hoverSplitShift: string;
  readonly emptyResources: string;
  /** F27: entitlement states beside the solve entry (display only). */
  readonly entitlementGrace: string;
  readonly entitlementLapsed: string;
  readonly entitlementPaused: string;
  readonly entitlementPlanUsage: string;
  readonly entitlementRetry: string;
  readonly finish: string;
  readonly flagCauseAssigned: string;
  readonly flagCauseEdited: string;
  readonly flagCausePinned: string;
  readonly flagReason: string;
  readonly goToDate: string;
  /** The Roster grid's start time dialog, for work with no time dropped on a cell (GridTimeDialog): its title, the cell's hint while such work is dragged, its labels, its field's messages ({example} is a time in the board's format) and its wait. */
  readonly gridTimeCheckFailed: string;
  readonly gridTimeChecking: string;
  readonly gridTimeDate: string;
  readonly gridTimeDropHint: string;
  readonly gridTimeEnd: string;
  readonly gridTimeInvalid: string;
  readonly gridTimeNoFit: string;
  /** The cell's line while work with no time is held over a day no time fits on: the day's reasons in one line ({reason}). */
  readonly gridTimeNoFitReason: string;
  /** The day's reasons in one line: the line so far ({reasons}), then the next one ({reason}). */
  readonly gridTimeReasons: string;
  readonly gridTimeRequired: string;
  readonly gridTimeTitle: string;
  /** What to do when no time of the day fits. A host that knows what its rows are called says it with that name. */
  readonly gridTimeTry: string;
  readonly interval: string;
  readonly intervalDay: string;
  readonly itemsCount: string;
  readonly intervalDaySpan: string;
  readonly intervalMonth: string;
  readonly intervalWeek: string;
  readonly legendBusyElsewhere: string;
  readonly legendCustom: string;
  readonly legendHoliday: string;
  readonly legendNeedsCover: string;
  /** F24 Repair mode: an on-call shift left open, in the legend, the agenda and the hover card. */
  readonly legendOnCall: string;
  /** The legend's accessible name. */
  readonly legendName: string;
  /** Under the review's open-shift list: the on-call shifts left open, which are not counted. */
  readonly drillOnCallOpenOne: string;
  readonly drillOnCallOpenMany: string;
  readonly legendNonWorking: string;
  readonly legendPreferred: string;
  readonly legendUnavailable: string;
  readonly legendUnpreferred: string;
  readonly menuDeleteCount: string;
  readonly menuOpen: string;
  readonly menuOpenRecord: string;
  readonly menuPin: string;
  readonly menuPinCount: string;
  readonly menuUnpin: string;
  readonly menuUnpinCount: string;
  readonly menuMoveTo: string;
  readonly menuMoveToCount: string;
  readonly menuReassign: string;
  readonly menuReassignCount: string;
  readonly ungrouped: string;
  readonly conversionOptimize: string;
  readonly conversionTitle: string;
  readonly conversionPitchProblem: string;
  readonly conversionPitchMechanism: string;
  readonly conversionInfoLead: string;
  readonly conversionInfoBody: string;
  readonly conversionClaimBase: string;
  readonly conversionClaimRespected: string;
  readonly capabilityAssignment: string;
  readonly capabilityLocks: string;
  readonly capabilityRoles: string;
  readonly capabilityAvailability: string;
  readonly capabilityHours: string;
  readonly capabilityCost: string;
  readonly listAnd: string;
  readonly solveCapabilitiesLine: string;
  readonly conversionCountsSuffix: string;
  readonly conversionCoverageGaps: string;
  readonly conversionSampleTitle: string;
  readonly conversionSampleBefore: string;
  readonly conversionSampleAfter: string;
  readonly conversionSampleCounts: string;
  readonly conversionAxisLabels: string;
  readonly conversionSentTitle: string;
  readonly conversionSentWork: string;
  readonly conversionSentPeople: string;
  readonly conversionSentNothingElse: string;
  readonly conversionInspect: string;
  readonly conversionPayloadNote: string;
  readonly conversionLockLine: string;
  readonly conversionAllClear: string;
  readonly conversionNotNow: string;
  readonly conversionConnect: string;
  readonly conversionLearnMore: string;
  readonly menuUnschedule: string;
  /** Unschedule on a multi-selection, as the other set actions name their count; also its confirmation's title. */
  readonly menuUnscheduleCount: string;
  readonly unscheduleConfirmTitle: string;
  readonly unscheduleConfirmMessage: string;
  /** A set's Unschedule confirm: its title, counted as Delete's is, and its body. */
  readonly unscheduleConfirmCountTitle: string;
  readonly unscheduleConfirmCount: string;
  readonly unscheduleConfirmAction: string;
  readonly unscheduledLaneLabel: string;
  readonly monthMore: string;
  /** Pipe-separated month and weekday names, January first / Sunday first. */
  readonly monthsLong: string;
  readonly monthsShort: string;
  /** A date: {day} and {month} (the short month name). */
  readonly dateLabelPattern: string;
  /** A date with its year: {day}, {month} (the long month name) and {year}. */
  readonly dateLongPattern: string;
  /** A day: {weekday} (the short weekday name), {day} and {month} (the short month name). */
  readonly dayLabelPattern: string;
  /** Days in one month: {from} and {to} (the first and last day numbers) and {month} (the short month name). */
  readonly dayRangePattern: string;
  /** A day where space is short: {weekday} (the short weekday name) and {day}. */
  readonly dayShortPattern: string;
  readonly moveAmount: string;
  readonly moveDialogTitle: string;
  readonly moveDirection: string;
  readonly moveUnit: string;
  readonly name: string;
  readonly needsCover: string;
  readonly newEvent: string;
  readonly next: string;
  readonly noticeBlocked: string;
  readonly noticeWarning: string;
  readonly pinnedNotice: string;
  readonly previous: string;
  readonly reassignDialogTitle: string;
  readonly periodNext: string;
  readonly periodOf: string;
  readonly redo: string;
  /** The Roster grid's row of shifts nobody works. */
  readonly rosterOpenShifts: string;
  /** The Roster grid's hint for a screen reader: Enter on a focused day cell makes a new item there. */
  readonly rosterCreateHint: string;
  readonly periodPrevious: string;
  /** The week band's tick where a roster period starts: {date} is its first day. */
  readonly periodBoundaryLabel: string;
  /** An ISO week's number in the week band, as the user's language writes it: "W45", "KW 45". */
  readonly weekNumberLabel: string;
  readonly proposalApply: string;
  readonly proposalAppliedMany: string;
  readonly proposalAppliedOne: string;
  readonly proposalDiscard: string;
  readonly proposalEmpty: string;
  readonly proposalDropped: string;
  readonly proposalDropChange: string;
  readonly proposalKeepChange: string;
  readonly proposalKeepAll: string;
  readonly proposalKeepNone: string;
  readonly proposalPerPerson: string;
  readonly proposalPersonShifts: string;
  readonly proposalPersonShiftOne: string;
  readonly proposalHeldBack: string;
  readonly proposalHeldBackHint: string;
  readonly proposalApplyAll: string;
  readonly proposalApplySome: string;
  readonly proposalReviewHint: string;
  readonly proposalStoppedHint: string;
  readonly proposalShowCurrent: string;
  readonly proposalShowProposed: string;
  /** Roster grid review: shows today's roster while held. */
  readonly proposalHoldCompare: string;
  /** Roster grid review: dims the shifts the proposal leaves alone. */
  readonly proposalChangesOnly: string;
  readonly proposalPanelTitle: string;
  /** Roster grid: the folded change list's tab. */
  readonly proposalPanelToggle: string;
  readonly panelCollapse: string;
  readonly panelExpand: string;
  /** The name of the info button beside a label with a tip. */
  readonly infoButton: string;
  readonly proposalGroupAssigned: string;
  readonly proposalGroupMoved: string;
  readonly proposalGroupUnassigned: string;
  readonly proposalMustBroken: string;
  readonly proposalMustKept: string;
  readonly proposalWas: string;
  readonly proposalTitle: string;
  readonly proposalSummaryChangeOne: string;
  readonly proposalSummaryChanges: string;
  readonly proposalFilled: string;
  /** Open shifts in the period that had ended when Solve ran: it leaves them open. */
  readonly proposalLeftEnded: string;
  /** Pinned open shifts in the period: Solve leaves them open. */
  readonly proposalLeftPinned: string;
  readonly scorecardLabel: string;
  readonly scoreFilled: string;
  /** F158: today's Shifts filled beside Apply's, when the run takes shifts off the roster. */
  readonly scoreFilledToday: string;
  readonly scoreMustBroken: string;
  readonly scoreNone: string;
  readonly scoreSome: string;
  readonly scoreNotChecked: string;
  readonly scoreChanges: string;
  readonly scorePeople: string;
  readonly scoreVsNow: string;
  readonly scoreNoChange: string;
  readonly scoreOfPeople: string;
  readonly scorecardToggle: string;
  readonly scoreSearch: string;
  readonly scoreSearchNote: string;
  readonly scoreSearchNoteOne: string;
  readonly scoreSearchUnit: string;
  /** The Must tile without counts or a verdict: the run was not analysed. */
  readonly scoreNotCounted: string;
  /** The Must tile's line and its breakdown's foot when the run breaks a Must rule that no row counts (AGENTS.md 0.1). */
  readonly mustUncounted: string;
  /** The Must tile's breakdown (design Pass 1 call 2, DR2 call 6). */
  readonly mustBreakdownTitle: string;
  readonly mustRowRest: string;
  readonly mustRowDaysInARow: string;
  readonly mustRowSkills: string;
  /** F63 Person sites: a person on a shift at a site they do not work at. */
  readonly mustRowSite: string;
  readonly mustRowOnLeave: string;
  readonly mustRowMaximumHours: string;
  readonly mustRowDaysOff: string;
  readonly mustRowWeeklyRest: string;
  readonly mustRowAverageHours: string;
  /** The Must report's row for the five Nights rules of an agreement. */
  readonly mustRowNights: string;
  /** The moon's tooltip and name on a night shift. */
  readonly nightShift: string;
  readonly mustRowOther: string;
  /** The kinds "Other Must rules" names. */
  readonly mustKindOverlap: string;
  readonly mustKindUnlisted: string;
  /** A breakdown row read in full: plain, and as a button that opens its shifts. */
  readonly mustRowSummary: string;
  readonly mustRowOpen: string;
  /** People whose rest and day limits are not checked (no agreement). */
  readonly mustUncheckedOne: string;
  readonly mustUnchecked: string;
  readonly mustNoAgreementOne: string;
  readonly mustNoAgreement: string;
  readonly mustNoAgreementNobody: string;
  readonly proposalMustKeptUncheckedOne: string;
  readonly proposalMustKeptUnchecked: string;
  /** The change list's group of a breakdown row's shifts, capped. */
  readonly drillGroup: string;
  readonly drillGroupFixed: string;
  readonly drillMore: string;
  /** One reason line per change (design R10, Pass 1 call 5). */
  readonly reasonFixesRest: string;
  readonly reasonFixesDaysInARow: string;
  readonly reasonFixesSkill: string;
  readonly reasonFixesSite: string;
  readonly reasonFixesMust: string;
  readonly reasonAddsRest: string;
  readonly reasonAddsMust: string;
  readonly reasonUnpreferred: string;
  readonly reasonAvoidsUnpreferred: string;
  readonly reasonFillsOpen: string;
  readonly reasonPersonFixesOne: string;
  readonly reasonPersonFixes: string;
  /** Above the size limit the run is counted, not explained (RR2-D8). */
  readonly countsOnlyNote: string;
  /** Asks again for what failed. */
  readonly tryAgain: string;
  /** "Why not…?" (E2, A2; design DR2 calls 1 to 4, 11, 12): the shift menu's item, the change list's button and the group's heading. */
  readonly menuWhyNot: string;
  /** The Why not panel's heading: the menu command without its ellipsis. */
  readonly whyNotHeading: string;
  /** The picker's visible label. */
  readonly whyNotPerson: string;
  readonly whyNotPlaceholder: string;
  readonly whyNotNoMatch: string;
  /** The shift's person on the roster as it would be applied. */
  readonly whyNotNow: string;
  readonly whyNotChecking: string;
  /** The verdict, first in the answer. */
  readonly whyNotVerdictMustOne: string;
  readonly whyNotVerdictMust: string;
  readonly whyNotVerdictShould: string;
  readonly whyNotVerdictEqual: string;
  /** In review: Optimize picked one of two as good fits. */
  readonly whyNotVerdictEqualReview: string;
  readonly whyNotVerdictBetter: string;
  /** The lines for the person taken off the shift. */
  readonly whyNotTakingOff: string;
  /** Preferred time, missed or given; unpreferred time reads as reasonUnpreferred. */
  readonly whyNotPrefers: string;
  /** Should rules by name, with a direction word and never a count (design DR2 call 4). */
  readonly ruleSpreadOfShifts: string;
  readonly ruleMinimumHours: string;
  readonly whyNotLessEven: string;
  readonly whyNotMoreEven: string;
  readonly whyNotWorse: string;
  readonly whyNotBetter: string;
  readonly whyNotNoAgreement: string;
  /** 429, 503, 504 or no answer; on a rate limit, when to try again. */
  readonly whyNotUnavailable: string;
  readonly whyNotRetryIn: string;
  /** The roster changed while the answer was out or on screen (S4-2, DR2 call 11). */
  readonly whyNotRosterChanged: string;
  readonly whyNotAskAgain: string;
  /** What the answer offers on the current roster (DR2-Q2). */
  readonly whyNotAssign: string;
  readonly whyNotSwap: string;
  readonly whyNotTakes: string;
  readonly whyNotLeftOpen: string;
  /** In review there is no action (DR2-Q2). */
  readonly whyNotInReview: string;
  /** The Preferences met tile (E4, A4; design DR2 call 7) and the Stats menu's stat. */
  readonly scorePreferences: string;
  readonly scorePreferencesValue: string;
  readonly scorePreferencesNone: string;
  readonly preferencesUnmetTitle: string;
  readonly proposalCheckFoundMany: string;
  readonly proposalCheckFoundOne: string;
  readonly proposalDoubleBookingMany: string;
  readonly proposalDoubleBookingOne: string;
  readonly proposalDoubleBooks: string;
  readonly proposalGroupOutOfDate: string;
  readonly proposalOutOfDate: string;
  readonly proposalOutOfDateOne: string;
  readonly proposalReasonChanged: string;
  readonly proposalReasonNewShift: string;
  readonly proposalReasonPersonChanged: string;
  readonly proposalReasonStarted: string;
  readonly proposalReasonUnavailable: string;
  readonly solvePeriodPassed: string;
  readonly solveQueued: string;
  readonly solveElapsed: string;
  readonly requiredSkills: string;
  readonly resizeResources: string;
  readonly resizeUnscheduled: string;
  readonly resourceHeader: string;
  readonly save: string;
  readonly start: string;
  readonly solve: string;
  readonly solveFailed: string;
  readonly solveQuotaRemaining: string;
  readonly solveQuotaExhausted: string;
  /** F26 stage 3: resume-or-discard prompt and the portal link. */
  readonly resumeFinished: string;
  readonly resumeRunning: string;
  readonly resumeChanged: string;
  readonly resumeReview: string;
  readonly resumeFollow: string;
  readonly resumeDiscard: string;
  readonly openChronaAccount: string;
  readonly solveQuotaUpgrade: string;
  readonly solveSolving: string;
  readonly solveStop: string;
  /** F41 Live solve: the progress panel's name for the run. */
  readonly solveRunTitle: string;
  readonly solveStageReading: string;
  readonly solveStageFirst: string;
  readonly solveStageImproving: string;
  readonly solveStagePolish: string;
  readonly solveChartLabel: string;
  readonly solveChartBetter: string;
  readonly solveChartWorse: string;
  /** F41 Cancel: the notice once the run ended and kept nothing. */
  readonly solveCancelled: string;
  /** F41: the run lost the Chrona API; nothing changed, Try again asks again. */
  readonly solveConnectionLost: string;
  readonly solveStopping: string;
  readonly solveStoppedNothing: string;
  readonly solveStopFailed: string;
  readonly timeScale: string;
  readonly timeScaleLeast: string;
  readonly timeScaleMinutes: string;
  readonly timeScaleMost: string;
  readonly timeScaleShort: string;
  readonly timeZoneChip: string;
  readonly timelineLabel: string;
  readonly today: string;
  readonly undo: string;
  readonly unitDays: string;
  readonly unitHours: string;
  readonly unitWeeks: string;
  readonly unscheduledAll: string;
  readonly unscheduledEmpty: string;
  readonly unscheduledEmptyInView: string;
  /** The empty side panel while coverage falls short in the window. */
  readonly unscheduledEmptyShort: string;
  readonly unscheduledFilterLabel: string;
  readonly unscheduledInView: string;
  readonly unscheduledTitle: string;
  readonly weekdaysShort: string;
  readonly nextMonth: string;
  readonly previousMonth: string;
  readonly schedulerSettings: string;
  /** BoardFailure when the user's Power Apps time format could not be read (resolveHourFormat), for a viewer who can open Scheduler settings. */
  readonly timeFormatPatternUnread: string;
  /** The same, for a viewer who cannot open Scheduler settings: what they can do, and whom to ask. */
  readonly timeFormatPatternUnreadAskAdmin: string;
  /** BoardFailure when the scheduler's Time format is a code the board does not know, for a viewer who can open Scheduler settings. */
  readonly timeFormatSettingUnread: string;
  /** The same, for a viewer who cannot open Scheduler settings. */
  readonly timeFormatSettingUnreadAskAdmin: string;
  /** The toolbar's full-screen button, and its name while full screen. */
  readonly fullScreen: string;
  readonly fullScreenExit: string;
  readonly weekdaysLong: string;
  readonly noDate: string;
}

export const defaultSchedulerStrings: SchedulerStrings = {
  agendaEmpty: "Nothing scheduled in this window.",
  apply: "Apply",
  assignedTo: "Assigned to",
  unassigned: "Unassigned",
  cancel: "Cancel",
  close: "Close",
  delete: "Delete",
  deleteConfirmAction: "Delete",
  deleteConfirmCount: "Delete {count} items?",
  deleteConfirmMessage: "Delete {title}? This cannot be undone.",
  deleteConfirmUndone: "You can't undo this.",
  deleteConfirmTitle: "Confirm delete",
  dialogFinishAfterStart: "Finish must be after start.",
  directionEarlier: "Earlier",
  directionLater: "Later",
  dialogNameRequired: "Name is required.",
  dialogBestOptions: "Best options",
  dialogNotAllowed: "This change is not allowed.",
  dialogOtherOptions: "Other",
  draftItem: "New item",
  hoverHours: "{hours} h",
  hoverHoursMinutes: "{hours} h {minutes} min",
  hoverTimes: "Times",
  hoverDayTime: "{day} {time}",
  hoverTimesLength: "{times} ({length})",
  hoverWorkedAndSpan: "{worked} worked, {span} span",
  hoverBreaks: "Breaks",
  hoverBreak: "Break",
  hoverBreakPaid: "{break} (paid)",
  hoverBreakUnpaid: "{break} (unpaid)",
  hoverPinned: "Pinned",
  hoverSplitShift: "Split shift",
  emptyResources:
    "No resources to display. Check the view's resource configuration.",
  entitlementGrace: "Payment past due, grace until {date}",
  entitlementLapsed: "Chrona subscription lapsed. Auto Schedule and Generate are paused until billing is resolved.",
  entitlementPaused: "Auto Schedule paused since {since}. Chrona is unreachable; scheduling works as normal.",
  entitlementPlanUsage: "Plan and usage",
  entitlementRetry: "Retry",
  finish: "Finish",
  flagCauseAssigned: "assigned",
  flagCauseEdited: "edited",
  flagCausePinned: "pinned",
  flagReason:
    "No longer required by demand: {required} needed, {existing} exist. Kept because it is {cause}.",
  goToDate: "Go to date",
  gridTimeCheckFailed: "The times couldn’t be checked.",
  gridTimeChecking: "Checking times…",
  gridTimeDate: "Date",
  gridTimeDropHint: "Drop to set the start time",
  gridTimeEnd: "End",
  gridTimeInvalid: "Enter a time, such as {example}.",
  gridTimeNoFit: "No time fits this day.",
  gridTimeNoFitReason: "No time fits this day: {reason}",
  gridTimeReasons: "{reasons} · {reason}",
  gridTimeRequired: "Enter a start time.",
  gridTimeTitle: "Set start time",
  gridTimeTry: "Try another day or resource.",
  interval: "Interval",
  intervalDay: "Day",
  itemsCount: "{count} items",
  intervalDaySpan: "Span",
  intervalMonth: "Month",
  intervalWeek: "Week",
  legendBusyElsewhere: "Busy elsewhere",
  legendCustom: "Highlighted",
  legendHoliday: "Holiday",
  legendNeedsCover: "Needs cover",
  legendOnCall: "On call",
  legendName: "Legend",
  drillOnCallOpenOne: "1 on-call shift open, not counted",
  drillOnCallOpenMany: "{count} on-call shifts open, not counted",
  legendNonWorking: "Non-working time",
  legendPreferred: "Preferred hours",
  legendUnavailable: "Unavailable",
  legendUnpreferred: "Unpreferred hours",
  menuDeleteCount: "Delete {count} items",
  menuOpen: "Open",
  menuOpenRecord: "Open record",
  menuPin: "Pin",
  menuPinCount: "Pin {count} items",
  menuUnpin: "Unpin",
  menuUnpinCount: "Unpin {count} items",
  menuMoveTo: "Move to...",
  menuMoveToCount: "Move {count} items to...",
  menuReassign: "Reassign to...",
  menuReassignCount: "Reassign {count} items to...",
  ungrouped: "Ungrouped",
  conversionOptimize: "Auto Schedule",
  conversionTitle: "The whole board, solved at once",
  conversionPitchProblem: "Scheduling one item at a time misses the interactions.",
  conversionPitchMechanism:
    "Chrona considers the whole schedule at once - skills, availability, hours, cost and conflicts.",
  conversionInfoLead: "Optional. Free to try.",
  conversionInfoBody:
    "Connecting Chrona doesn't change how this scheduler works.",
  conversionClaimBase: "Open work filled. Conflicts resolved.",
  conversionClaimRespected: "{list} respected.",
  capabilityAssignment: "assignment",
  capabilityLocks: "locks",
  capabilityRoles: "roles",
  capabilityAvailability: "availability",
  capabilityHours: "hours",
  capabilityCost: "cost",
  listAnd: "and",
  solveCapabilitiesLine: "Auto Schedule uses: {list}",
  conversionCountsSuffix: " \u2014 counted locally, nothing sent.",
  conversionCoverageGaps: "{gaps} coverage gaps",
  conversionSampleTitle: "A sample run",
  conversionSampleBefore: "Before",
  conversionSampleAfter: "After Auto Schedule",
  conversionSampleCounts: "{open} open items \u00b7 {conflicts} conflicts",
  conversionAxisLabels: "Mon 8 AM|Mon 12 PM|Mon 4 PM|Tue 8 AM",
  conversionSentTitle: "What a real run would use",
  conversionSentWork:
    "Work items \u2014 times, requirements, current assignee as an ID",
  conversionSentPeople:
    "People \u2014 resource IDs, skills, availability windows, hours and cost rates",
  conversionSentNothingElse:
    "Nothing else \u2014 no names, no notes, no contact details, no unrelated records",
  conversionInspect: "Inspect the exact payload",
  conversionPayloadNote: "This exact JSON. Nothing is sent until you connect.",
  conversionLockLine:
    "Free. No credit card. Nothing is sent until you connect. A sample run never changes your schedule.",
  conversionAllClear:
    "Nothing is flagged in the current data \u2014 counted locally, nothing sent.",
  conversionNotNow: "Not now",
  conversionConnect: "Try a free sample run",
  conversionLearnMore: "Learn more",
  menuUnschedule: "Unschedule",
  menuUnscheduleCount: "Unschedule {count} items",
  unscheduleConfirmTitle: "Unschedule shift",
  unscheduleConfirmMessage:
    "Unschedule {title}? The shift keeps its time and returns to Unscheduled for reassignment.",
  unscheduleConfirmCountTitle: "Unschedule {count} items?",
  unscheduleConfirmCount: "They keep their times and go back to Unscheduled.",
  unscheduleConfirmAction: "Unschedule",
  unscheduledLaneLabel: "Unscheduled \u00b7 {count}",
  monthMore: "+{count} more",
  monthsLong: "January|February|March|April|May|June|July|August|September|October|November|December",
  monthsShort: "Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec",
  dateLabelPattern: "{day} {month}",
  dateLongPattern: "{day} {month} {year}",
  dayLabelPattern: "{weekday} {day} {month}",
  dayRangePattern: "{from}–{to} {month}",
  dayShortPattern: "{weekday} {day}",
  moveAmount: "Amount",
  moveDialogTitle: "Move to",
  moveDirection: "Direction",
  moveUnit: "Unit",
  name: "Name",
  needsCover: "Needs cover",
  newEvent: "New",
  next: "Next",
  noticeBlocked: "Not allowed: {reason}",
  noticeWarning: "Note: {reason}",
  pinnedNotice: "Pinned - unpin to make changes.",
  previous: "Previous",
  reassignDialogTitle: "Reassign to",
  periodNext: "Next period",
  periodOf: "day {day} of {days}",
  redo: "Redo",
  rosterOpenShifts: "Open shifts",
  rosterCreateHint: "Press Enter on a day to add an item.",
  periodPrevious: "Previous period",
  periodBoundaryLabel: "Period from {date}",
  weekNumberLabel: "W{week}",
  proposalApply: "Apply",
  proposalAppliedMany: "Applied {count} changes",
  proposalAppliedOne: "Applied 1 change",
  proposalDiscard: "Discard",
  proposalEmpty: "No changes proposed",
  proposalDropped: "{count} dropped",
  proposalDropChange: "Drop this change",
  proposalKeepChange: "Keep this change",
  proposalKeepAll: "Keep all",
  proposalKeepNone: "Keep none",
  proposalPerPerson: "{count} changes, summarised per person.",
  proposalPersonShifts: "{count} shifts · {hours} h",
  proposalPersonShiftOne: "1 shift · {hours} h",
  proposalHeldBack: "Held back ({count})",
  proposalHeldBackHint: "Each would double-book someone, so Apply leaves it out.",
  proposalApplyAll: "Apply all {count}",
  proposalApplySome: "Apply {kept} of {count}",
  proposalReviewHint: "Reviewing a proposal. Apply or discard to edit.",
  proposalStoppedHint: "Stopped early: the best roster so far. Apply or discard to edit.",
  proposalShowCurrent: "Current",
  proposalShowProposed: "Proposed",
  proposalHoldCompare: "Hold to compare",
  proposalChangesOnly: "Changes only",
  proposalPanelTitle: "Proposed changes",
  proposalPanelToggle: "Proposed changes ({count})",
  panelCollapse: "Collapse",
  panelExpand: "Expand {title}",
  infoButton: "More information",
  proposalGroupAssigned: "Assigned ({count})",
  proposalGroupMoved: "Moved ({count})",
  proposalGroupUnassigned: "Unassigned ({count})",
  proposalMustBroken: "Some Must rules broken",
  proposalMustKept: "All Must rules kept",
  proposalWas: "was {detail}",
  proposalTitle: "Proposed roster",
  proposalSummaryChangeOne: "1 change",
  proposalSummaryChanges: "{count} changes",
  proposalFilled: "{filled} of {total} shifts filled",
  proposalLeftEnded: "{count} already ended, left open",
  proposalLeftPinned: "{count} pinned, left open",
  scorecardLabel: "Against today's roster",
  scoreFilled: "Shifts filled",
  scoreFilledToday: "(now {filled} / {total})",
  scoreMustBroken: "Must rules broken",
  scoreNone: "None",
  scoreSome: "Some",
  scoreNotChecked: "Not checked",
  scoreChanges: "Changes",
  scorePeople: "People affected",
  scoreVsNow: "{delta} vs now",
  scoreNoChange: "No change",
  scoreOfPeople: "of {count} people",
  scorecardToggle: "Scorecard",
  scoreSearch: "Rosters checked",
  scoreSearchNote: "{better} improvements · {seconds} s",
  scoreSearchNoteOne: "1 improvement · {seconds} s",
  scoreSearchUnit: "versions",
  scoreNotCounted: "Not counted this run",
  mustUncounted: "A broken Must rule isn't listed here.",
  mustBreakdownTitle: "Must rules",
  mustRowRest: "Rest between shifts",
  mustRowDaysInARow: "Days in a row",
  mustRowSkills: "Skills",
  mustRowSite: "Wrong site",
  mustRowOnLeave: "On leave or unavailable",
  mustRowMaximumHours: "Maximum hours",
  mustRowDaysOff: "Days off",
  mustRowWeeklyRest: "Weekly rest",
  mustRowAverageHours: "Average hours",
  mustRowNights: "Night shifts",
  nightShift: "Night shift",
  mustRowOther: "Other Must rules",
  mustKindOverlap: "Double booking",
  mustKindUnlisted: "Other",
  mustRowSummary: "{rule}: {now} now, {proposed} proposed",
  mustRowOpen: "{rule}: {now} now, {proposed} proposed. Show shifts",
  mustUncheckedOne: "Not checked for 1 person",
  mustUnchecked: "Not checked for {count} people",
  mustNoAgreementOne: "1 person has no agreement: rest and day limits not checked.",
  mustNoAgreement: "{count} people have no agreement: rest and day limits not checked.",
  mustNoAgreementNobody: "No one has an agreement: rest and day limits not checked.",
  proposalMustKeptUncheckedOne: "Must rules kept · not checked for 1 person",
  proposalMustKeptUnchecked: "Must rules kept · not checked for {count} people",
  drillGroup: "{rule} ({count})",
  drillGroupFixed: "{rule} ({count}) · fixed",
  drillMore: "and {count} more",
  reasonFixesRest: "Fixes {name}'s rest ({hours} h)",
  reasonFixesDaysInARow: "Fixes {name}'s days in a row",
  reasonFixesSkill: "Fixes a skill gap",
  reasonFixesSite: "Fixes a wrong site",
  reasonFixesMust: "Fixes a Must rule break",
  reasonAddsRest: "Adds a short rest for {name} ({hours} h)",
  reasonAddsMust: "Adds a Must rule break",
  reasonUnpreferred: "{name} prefers not to work then",
  reasonAvoidsUnpreferred: "Avoids {name}'s unpreferred time",
  reasonFillsOpen: "Fills an open shift",
  reasonPersonFixesOne: "Fixes 1 rule break",
  reasonPersonFixes: "Fixes {count} rule breaks",
  countsOnlyNote: "Large roster: counts only. Reasons are not shown.",
  tryAgain: "Try again",
  menuWhyNot: "Why not…?",
  whyNotHeading: "Why not?",
  whyNotPerson: "Person",
  whyNotPlaceholder: "Type a name",
  whyNotNoMatch: "No match",
  whyNotNow: "now {name}",
  whyNotChecking: "Checking {name}…",
  whyNotVerdictMustOne: "{name} would break 1 Must rule",
  whyNotVerdictMust: "{name} would break {count} Must rules",
  whyNotVerdictShould: "{name} keeps every Must rule but fits less well",
  whyNotVerdictEqual: "{name} fits as well.",
  whyNotVerdictEqualReview: "{name} fits as well. Auto Schedule had to pick one.",
  whyNotVerdictBetter: "{name} fits better.",
  whyNotTakingOff: "Taking it off {name}",
  whyNotPrefers: "{name} prefers to work then",
  ruleSpreadOfShifts: "Spread of shifts",
  ruleMinimumHours: "Minimum hours",
  whyNotLessEven: "{rule}: less even",
  whyNotMoreEven: "{rule}: more even",
  whyNotWorse: "{rule}: worse",
  whyNotBetter: "{rule}: better",
  whyNotNoAgreement: "{name} has no agreement: rest and day limits not checked.",
  whyNotUnavailable: "Could not check this now",
  whyNotRetryIn: "Could not check this now. Try again in {seconds} s.",
  whyNotRosterChanged: "The roster changed.",
  whyNotAskAgain: "Ask again",
  whyNotAssign: "Assign {name}",
  whyNotSwap: "Swap {name} and {other}",
  whyNotTakes: "{name} takes {shift}",
  whyNotLeftOpen: "{name}'s {shift} would be left open",
  whyNotInReview: "To use {name}, drop this change and act after Apply.",
  scorePreferences: "Preferences met",
  scorePreferencesValue: "{met} of {total}",
  scorePreferencesNone: "No preferences entered",
  preferencesUnmetTitle: "Preferences not met",
  proposalCheckFoundMany: "{count} changes went out of date. Check them, then apply again.",
  proposalCheckFoundOne: "1 change went out of date. Check it, then apply again.",
  proposalDoubleBookingMany: "{count} double bookings",
  proposalDoubleBookingOne: "1 double booking",
  proposalDoubleBooks: "Double-books {person} with {title}",
  proposalGroupOutOfDate: "Out of date ({count})",
  proposalOutOfDate: "{count} out of date",
  proposalOutOfDateOne: "1 out of date",
  proposalReasonChanged: "Changed after the plan was made",
  proposalReasonNewShift: "{person} now has another shift at this time",
  proposalReasonPersonChanged: "{person}'s details changed after the plan was made",
  proposalReasonStarted: "Already started",
  proposalReasonUnavailable: "{person} is now unavailable at this time",
  solvePeriodPassed: "This period has passed",
  solveQueued: "Queued…",
  solveElapsed: "{seconds} s",
  requiredSkills: "Role",
  resizeResources: "Resize the resources column",
  resizeUnscheduled: "Resize the unscheduled panel",
  resourceHeader: "Resource",
  save: "Save",
  start: "Start",
  solve: "Auto Schedule",
  solveFailed: "Auto Schedule failed: {message}",
  solveQuotaRemaining: "{remaining} of {limit} free runs left today",
  solveQuotaExhausted:
    "Today's free runs are used. More tomorrow — or upgrade for unlimited.",
  solveQuotaUpgrade: "Upgrade",
  resumeFinished: "An Auto Schedule run finished while you were away.",
  resumeRunning: "Auto Schedule is running for this schedule.",
  resumeChanged:
    "An Auto Schedule run finished while you were away, but the schedule has changed since. Its result no longer applies.",
  resumeReview: "Review",
  resumeFollow: "Follow",
  resumeDiscard: "Discard",
  openChronaAccount: "Open Chrona account",
  solveSolving: "Auto scheduling…",
  solveStop: "Stop and review",
  solveRunTitle: "Auto scheduling {shifts} shifts for {workers} workers",
  solveStageReading: "Reading rules and workers",
  solveStageFirst: "First roster",
  solveStageImproving: "Improving",
  solveStagePolish: "Final polish",
  solveChartLabel: "Roster quality over the run",
  solveChartBetter: "Better",
  solveChartWorse: "Worse",
  solveCancelled: "Cancelled. Nothing changed.",
  solveConnectionLost: "Auto Schedule lost the connection. Nothing changed.",
  solveStopping: "Stopping…",
  solveStoppedNothing: "Stopped before a first roster. Nothing changed.",
  solveStopFailed: "Couldn't stop the run. It carries on, and its roster opens when it ends.",
  timeScale: "Time scale",
  timeScaleLeast: "{count} minutes - least space for details",
  timeScaleMinutes: "{count} minutes",
  timeScaleMost: "{count} minutes - most space for details",
  timeScaleShort: "{count} min",
  timeZoneChip: "Displayed time zone",
  timelineLabel: "Resource timeline",
  today: "Today",
  undo: "Undo",
  unitDays: "Days",
  unitHours: "Hours",
  unitWeeks: "Weeks",
  unscheduledAll: "All",
  unscheduledEmpty: "Everything covered.",
  unscheduledEmptyInView: "Nothing in this window.",
  unscheduledEmptyShort: "No open shifts.",
  unscheduledFilterLabel: "Filter unscheduled items",
  unscheduledInView: "In view",
  unscheduledTitle: "Unscheduled",
  weekdaysShort: "Sun|Mon|Tue|Wed|Thu|Fri|Sat",
  nextMonth: "Next month",
  previousMonth: "Previous month",
  schedulerSettings: "Scheduler settings",
  timeFormatPatternUnread: "Can't show times: Chrona couldn't read your Power Apps time format. Set it in Power Apps (Settings > Personal settings > Formats), or pick 12-hour or 24-hour in Scheduler settings.",
  timeFormatPatternUnreadAskAdmin: "Can't show times: Chrona couldn't read your Power Apps time format. Set it in Power Apps (Settings > Personal settings > Formats), or ask your admin to pick 12-hour or 24-hour in Scheduler settings.",
  timeFormatSettingUnread: "Can't show times: this scheduler's Time format isn't one Chrona knows. Pick a Time format in Scheduler settings.",
  timeFormatSettingUnreadAskAdmin: "Can't show times: this scheduler's Time format isn't one Chrona knows. Ask your admin to pick a Time format in Scheduler settings.",
  fullScreen: "Full screen",
  fullScreenExit: "Exit full screen",
  weekdaysLong: "Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday",
  noDate: "No date",
};

/** Fills {name} placeholders; unknown placeholders are left intact. */
export function formatString(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  // A value that ends in an abbreviation point ("22. Nov.") takes the sentence's full stop: never "..".
  return template.replace(/\{(\w+)\}(\.?)/g, (match, key: string, stop: string) => {
    const value = values[key];
    if (value === undefined) {
      return match;
    }
    const text = String(value);
    return stop === "." && text.endsWith(".") ? text : text + stop;
  });
}

/** Pure merge used by the provider; exported for spec coverage. */
export function resolveStrings(
  overrides?: Partial<SchedulerStrings>,
): SchedulerStrings {
  return overrides
    ? { ...defaultSchedulerStrings, ...overrides }
    : defaultSchedulerStrings;
}

/** One localized sentence: why this shift is flagged and why it was kept. */
export function flagReasonText(
  strings: SchedulerStrings,
  flag: EventFlag,
): string {
  const cause =
    flag.cause === "assigned"
      ? strings.flagCauseAssigned
      : flag.cause === "pinned"
        ? strings.flagCausePinned
        : strings.flagCauseEdited;
  return formatString(strings.flagReason, {
    cause,
    existing: String(flag.existing),
    required: String(flag.required),
  });
}
