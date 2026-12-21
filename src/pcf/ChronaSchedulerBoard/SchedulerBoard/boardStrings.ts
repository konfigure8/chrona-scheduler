import { defaultSchedulerStrings, type SchedulerStrings } from "@chrona/scheduler-ui";

import { type CauseWords, englishCauseWords } from "./boardCauseWords";

/*
 * The control's words. Two sets, one resx for each language (SchedulerBoard/strings/SchedulerBoard.<language id>.resx,
 * merged at build time by scripts/prepare.mjs):
 * - the board package's own strings, which the scheduler control translates (its resx is the source);
 * - this control's host sentences below: the states of the board on a scheduler's record, the mark's words, the
 *   side list's title and what stands where a name could not be read. Their home is this control's strings/ folder, one resx per language.
 *   With them, the words a record's cause is said with (boardCauseWords.ts): the setup's field names (`sbc_`) and
 *   the board's own short form of each cause (`sbs_`).
 * The English here is the text of the 1033 file (unit/strings.spec.ts holds the two together) and what a user of a
 * language Chrona does not ship reads.
 */
export interface BoardWords extends CauseWords {
  /** The pencil's name and tooltip, with the record's own name: "Open WO-1009". */
  readonly sbOpenRecord: string;
  /** A resource's card while its facts are asked for, and when the call failed (Try again is the board package's). */
  readonly sbCardLoading: string;
  readonly sbCardFailed: string;
  /** A resource's territories by meaning, in the setup page's words; and what "no Works in territory" means by the setup's choice. */
  readonly sbCardWorksIn: string;
  readonly sbCardPrefers: string;
  readonly sbCardDoesntWorkIn: string;
  readonly sbCardAnywhere: string;
  readonly sbCardNoTerritoryWork: string;
  /** A resource with none of the skills the setup reads. */
  readonly sbCardNoSkills: string;
  /** A skill held from a date, and to a date. */
  readonly sbCardSkillFrom: string;
  readonly sbCardSkillTo: string;
  /** The working hours on the dates shown: the row's name, a day with none, a day that can't be read, and the days past the seventh. */
  readonly sbCardHours: string;
  readonly sbCardNoHours: string;
  readonly sbCardDayUnread: string;
  readonly sbCardMoreDays: string;
  readonly sbCardMoreDay: string;
  /**
   * Under a day of the working hours, why it differs, worded here from the read's reason (its kind): not a usual
   * working day, usual hours that are not finished and so left out, and no row that says Available. A source's row is
   * said with the customer's own table name and value, and needs no words.
   */
  readonly sbCardWhyNotWorking: string;
  readonly sbCardWhyHoursLeftOut: string;
  readonly sbCardWhyNoRow: string;
  /** A work item's card, what the setup reads of it: its time window, the resources it prefers and excludes (the setup page's words), and a work item that requires no skill. */
  readonly sbCardTimeWindow: string;
  readonly sbCardPreferred: string;
  readonly sbCardExcluded: string;
  readonly sbCardNoRequired: string;
  /** A location on a card: the row's name (a work item's, and a resource's one location), a resource's start location beside its end location, and the link that opens the map. No coordinate is written. */
  readonly sbCardLocation: string;
  readonly sbCardStartLocation: string;
  readonly sbCardOpenMap: string;
  /** The link's name for a screen reader: its section's heading, its words, and that it opens in a new tab. */
  readonly sbCardLinkName: string;
  /** The link's map did not open. */
  readonly sbMapNotOpened: string;
  /** Under a marked item's first reason in the side list: how many more reasons it has. */
  readonly sbMarkMore: string;
  /** Why a record carries the mark, in a mode that plans: the run leaves it out. The hover card's and the tooltip's heading. */
  readonly sbMarkSkipped: string;
  /** The legend's entry for the marks, in a mode that plans: of all the marked records at once. With Manual the legend says sbMarkNotShown. */
  readonly sbLegendSkipped: string;
  /** Why a work item the board has no place for carries the mark. */
  readonly sbMarkNotShown: string;
  /** What to do about a mark, with the table's own name for one record; and with no such name. */
  readonly sbMarkFix: string;
  readonly sbMarkFixRecord: string;
  /** Under a ready work item whose resource the setup's filter leaves out: why it is in the side list. With the resource table's name for one record; and with no such name. */
  readonly sbLeftOut: string;
  readonly sbLeftOutResource: string;
  /** The waiting state's label. */
  readonly sbReading: string;
  /** A record that is not saved yet. */
  readonly sbStateNotSaved: string;
  /** No active setup and no draft. */
  readonly sbStateNoSetup: string;
  /** The board's own state for no active setup and no draft, beside its Start setup button (Matt 2026-11-24). */
  readonly sbStateNoSetupStart: string;
  /** A draft that was never activated. */
  readonly sbStateDraft: string;
  /** The scheduler's row lacks a board setting: the planner sets them in Scheduler settings. */
  readonly sbStateNoSettings: string;
  /** The gear's dialog did not open. */
  readonly sbSettingsNotOpened: string;
  /** The active setup has a problem. */
  readonly sbStateRepair: string;
  /** The planner cannot read something the setup reads; the server named no table. */
  readonly sbStateNoAccess: string;
  /** The same, with the table's name. */
  readonly sbStateNoAccessTable: string;
  /** The scheduler has no time zone. */
  readonly sbStateNoZone: string;
  /** A time zone the browser does not know, with its name. */
  readonly sbStateZoneUnknown: string;
  /** A read that failed for one table, named with the customer's own name for it. */
  readonly sbStateFailedTable: string;
  /** A read that failed and nothing says for which table: the scheduler's setup or records. */
  readonly sbStateFailedScheduler: string;
  /** Nothing answered: the connection. */
  readonly sbStateFailedConnection: string;
  /** The side list's title, named with the customer's own table: the work that waits for a time or a resource. */
  readonly sbSideTitle: string;
  /** The side list's heading for the work that has a date, as the board package's "No date" heads the rest. */
  readonly sbSideDated: string;
  /** What the side list says of work with no date: its heading, each card's line and the hover card's Times row (Matt 2026-11-26: "yes: 'Not scheduled' in place of 'No date'"). */
  readonly sbSideUndated: string;
  /** A length under an hour, in the side list and the hover card. */
  readonly sbMinutes: string;
  /** In the hover card, who a work item with no resource is assigned to. */
  readonly sbNotAssigned: string;
  /** The side list with nothing in it. */
  readonly sbSideEmpty: string;
  /** The layout switch's name, and its three layouts. */
  /** The toolbar's choice of what the items are coloured by: its label, what it does, its info button's name after the label (Fluent's InfoLabel names the button by both), None, and the two tables where the read answers no name for one record. */
  /** A record's card, beside Colour: the record holds a value that is no hex colour, so the board draws none. */
  readonly sbColorNotHex: string;
  /** Open record failed. */
  readonly sbRecordNotOpened: string;
  /** In place of a resource's name the server could not read. */
  readonly sbNameUnread: string;
  /** In place of a work item's label the server could not read. */
  readonly sbLabelUnread: string;
  /** The start dialog: its title, the line under it, and that line when the run is refused. */
  readonly sbRunTitle: string;
  readonly sbRunSubtitle: string;
  readonly sbRunCantRun: string;
  /** The dates one run plans, and the days control that shortens them for this run: its label, what it takes, and what to enter when the value is not that. */
  readonly sbRunDates: string;
  readonly sbRunDaysLabel: string;
  readonly sbRunDaysHint: string;
  readonly sbRunDaysInvalid: string;
  /** The days control where a refusal named no most for it: what it takes, and what to enter when the value is not that. */
  readonly sbRunDaysHintOpen: string;
  readonly sbRunDaysInvalidOpen: string;
  /** The summary card: its name, the words for the two tables where the read answered no name, and the row of what is left out. */
  readonly sbRunSummary: string;
  readonly sbRunWorkItems: string;
  readonly sbRunWorkItem: string;
  readonly sbRunResources: string;
  /** The control's word for one resource, where its table has no name for one record in the user's language (namedWords). */
  readonly sbRunResource: string;
  readonly sbRunLeftOutRow: string;
  /** The warning under the summary: how many work items the run leaves out (several, and one), and each reason with its count. */
  readonly sbRunLeftOutMany: string;
  readonly sbRunLeftOutOne: string;
  readonly sbRunWhyNotReady: string;
  readonly sbRunWhyOutsideRegions: string;
  readonly sbRunWhyHeld: string;
  readonly sbRunWhyOutside: string;
  /** The start dialog's primary button, and at the footer's left why it is off: the count is not there yet, the days are no days of the window, nothing is ready, and any other refusal. */
  readonly sbRunGo: string;
  readonly sbRunNoteCounting: string;
  readonly sbRunNoteDays: string;
  readonly sbRunNoteNothing: string;
  readonly sbRunNoteRefused: string;
  /** Why Run is off for a refusal the planner answers in Scheduler settings, and for one that fewer days answer. */
  readonly sbRunNoteSettings: string;
  readonly sbRunNoteFewerDays: string;
  /** When the counts could not be read. */
  readonly sbRunCountFailed: string;
  /** A start that failed with no words of the control's own, and a refusal of Chrona's with none: the server's sentence follows. */
  readonly sbRunStartFailed: string;
  readonly sbRunChronaRefused: string;
  /**
   * The account’s solver time for the day is used ({minutes}, the day’s minutes): waiting is the only cure, so no Try
   * again. {time} is when the day starts again on the scheduler’s clock, with the day when that is not today
   * ("10:00", "10:00, Fri 27 Nov"). The second is an account no one from its organization has signed in to the Chrona
   * Portal for.
   */
  readonly sbRunDayUsed: string;
  readonly sbRunDayUsedUnclaimed: string;
  /** A run is already going for this scheduler, and the button that shows it. */
  readonly sbRunInFlight: string;
  readonly sbRunFollow: string;
  /** Every place kept for free runs is in use (all accounts together): a place frees when a run ends, so Try again is offered. */
  readonly sbRunFreePlaces: string;
  /** Each refusal of a count or a start, with what to do. */
  /** The account started Auto Schedule more often in a minute than Chrona takes: the minute passes, so Try again is offered. */
  readonly sbRunTooOften: string;
  readonly sbRunWindowNotSet: string;
  readonly sbRunNotConnected: string;
  readonly sbRunNoWork: string;
  readonly sbRunNoResources: string;
  readonly sbRunByHand: string;
  readonly sbRunTooMany: string;
  readonly sbRunTooSlow: string;
  readonly sbRunUnreachable: string;
  readonly sbRunStartUnknown: string;
  /** The progress dialog: the line under its title, the four steps, and what a step's mark says to a screen reader. */
  readonly sbRunKeepWorking: string;
  readonly sbRunStepReading: string;
  readonly sbRunStepChecking: string;
  readonly sbRunStepSending: string;
  readonly sbRunStepScheduling: string;
  readonly sbRunStepDone: string;
  readonly sbRunStepActive: string;
  readonly sbRunStepWaiting: string;
  readonly sbRunStepFailed: string;
  readonly sbRunStepStopped: string;
  /** A step that ended without finishing for a reason that only warns (a travel outcome of tone warning): not Failed. */
  readonly sbRunStepNotFinished: string;
  /** A span of time inside a sentence, with its units: minutes, seconds, and both. */
  readonly sbRunMinutes: string;
  readonly sbRunSeconds: string;
  readonly sbRunMinutesSeconds: string;
  /** The run's live counter: the scenarios the solver has evaluated; at the end with the time the run took; before the solver has counted a step. */
  readonly sbRunScenarios: string;
  readonly sbRunScenariosNone: string;
  /** The bar's label: the run's own time limit ("Up to 1 min"); the time used is the bar's fill and the step's own time. */
  readonly sbRunTimeLimit: string;
  /** The run's status is no answer the board can read. */
  readonly sbRunStatusUnreadable: string;
  // Chrona Scheduler's Auto Schedule plan (brief S18, the states table): the start dialog's line, the line over the board.
  /** While the count asks Chrona for the plan: the busy overlay on the counts. */
  readonly sbPlanChecking: string;
  /** The plan under the counts: free, with this run's resources of the free ones. */
  readonly sbPlanFree: string;
  /** Above the free resources, before a trial; and once a trial was used. */
  readonly sbPlanOverFree: string;
  readonly sbPlanOverFreeUsed: string;
  /** In the free trial, until its end. */
  readonly sbPlanTrial: string;
  /** Before the free plan's words once the trial has ended. */
  readonly sbPlanTrialEnded: string;
  /** Subscribed, with this run's resources. */
  readonly sbPlanPaid: string;
  /** Chrona's last payment didn't go through. */
  readonly sbPlanPayment: string;
  /** Chrona couldn't check the plan, and the same after the count's timeout. */
  readonly sbPlanCheckFailed: string;
  readonly sbPlanTimedOut: string;
  /** No Chrona account connected; then who can connect, and who cannot. */
  readonly sbPlanNoAccount: string;
  readonly sbPlanConnectHere: string;
  readonly sbPlanAskAdmin: string;
  /** The no-account refusal's button, which opens Scheduler settings. */
  readonly sbPlanOpenSettings: string;
  /** The line over the board: Auto Schedule is paused above the free resources, then what to do before and after a trial. */
  readonly sbPlanPaused: string;
  readonly sbPlanPausedTrial: string;
  readonly sbPlanPausedSubscribe: string;
  /** The line in the trial's last three days, then what to do. */
  readonly sbPlanTrialEnds: string;
  readonly sbPlanTrialEndsTomorrow: string;
  readonly sbPlanTrialEndsToday: string;
  readonly sbPlanTrialKeep: string;
  /** The plan's three buttons. */
  readonly sbPlanStartTrial: string;
  readonly sbPlanSubscribe: string;
  readonly sbPlanBilling: string;
  /** Plan and billing can't be offered: the portal's address couldn't be read; and the host didn't open it. */
  readonly sbPlanNoPortal: string;
  readonly sbPlanNotOpened: string;
  /** The progress dialog's two buttons, a stop Chrona could not make, and at the footer's left why Stop is off while the run starts. */
  readonly sbRunStop: string;
  readonly sbRunBackground: string;
  readonly sbRunStopFailed: string;
  readonly sbRunNoteStarting: string;
  readonly sbRunStarting: string;
  /** A run that did not end with a plan: each cause with what to do. */
  readonly sbRunFailed: string;
  readonly sbRunDataInvalid: string;
  readonly sbRunOverdue: string;
  readonly sbRunLost: string;
  readonly sbRunNoPlan: string;
  /** The result: the line under the title for a run that finished (with the time it took, and without), one that was stopped with a plan, and one stopped before it had one. */
  readonly sbRunFinished: string;
  readonly sbRunStopped: string;
  readonly sbRunStoppedNothing: string;
  /** The result's counts, and the line that says the board is as it was. */
  readonly sbRunPlaced: string;
  readonly sbRunUnassigned: string;
  readonly sbRunBoardUnchanged: string;
  /** The board's indicator of a run that ended: with a result, and failed. */
  readonly sbRunIndicatorDone: string;
  readonly sbRunIndicatorFailed: string;
  /** The board's indicator of a run the board lost the connection to. */
  readonly sbRunLostTitle: string;
  /** The progress dialog's line under its title for a start that was refused, a run that failed, and a run the board lost the connection to. */
  readonly sbRunNotStarted: string;
  readonly sbRunFailedSubtitle: string;
  readonly sbRunLostSubtitle: string;
  /** The result's primary button: shows the run's plan on the board as a proposal. */
  readonly sbRunReview: string;
  /** The proposal bar while the plan is read, and when it could not be read. */
  readonly sbProposalReading: string;
  readonly sbProposalFailed: string;
  /** The proposal bar's counts beside the changes: work taken off its resource, work with no resource once the changes kept are applied (the confirmation's count too), and changes that can't be saved. */
  readonly sbProposalTakenOff: string;
  readonly sbProposalLeftUnassigned: string;
  readonly sbProposalCantSave: string;
  /** A plan that changes nothing. */
  readonly sbProposalEmpty: string;
  /** The proposal bar's actions: Drop and Keep for the change picked on the board, why Drop is off, Drop for every change that can't be saved, Discard, and why Apply is off. */
  readonly sbProposalDrop: string;
  readonly sbProposalKeep: string;
  readonly sbProposalDropHint: string;
  readonly sbProposalDropCant: string;
  readonly sbProposalDiscard: string;
  readonly sbProposalDiscardOther: string;
  readonly sbProposalNothingToSave: string;
  /** A proposed change's mark on the board: its heading, where the work item was before, and that its time changes. */
  readonly sbMarkProposed: string;
  readonly sbMarkFrom: string;
  readonly sbMarkNewlyAssigned: string;
  readonly sbMarkTimeMoved: string;
  /** Work the plan takes off its resource: its mark with the resource's name, and the legend's entry. */
  readonly sbMarkTakenOff: string;
  readonly sbMarkTakenOffLegend: string;
  /** A change the planner dropped. */
  readonly sbMarkDropped: string;
  /** A change the board leaves out of a save: its heading, why (its time is not the record's, and Fixed date writes no time), and what to do. */
  readonly sbMarkCantSave: string;
  readonly sbCantTimeChanged: string;
  readonly sbCantClosing: string;
  /** The causes of the bar's count of work with no resource once the changes kept are applied, each with its count (the count's tooltip): the plan had no place for it, Apply takes it off its resource, its change was dropped, its change can't be saved. */
  readonly sbSaveUnassignedNoPlace: string;
  readonly sbSaveUnassignedTakenOff: string;
  readonly sbSaveUnassignedDropped: string;
  readonly sbSaveUnassignedCant: string;
  /** Records changed since the review (several, and one), a record with its reason, and each reason. */
  readonly sbSaveChangedMany: string;
  readonly sbSaveChangedOne: string;
  readonly sbSaveNameReason: string;
  readonly sbChangedNotRead: string;
  readonly sbChangedPinned: string;
  readonly sbChangedResource: string;
  readonly sbChangedTime: string;
  readonly sbChangedOther: string;
  /** What the planner does when records changed since the review: review again; and that nothing was applied. */
  readonly sbSaveReviewAgain: string;
  /**
   * Each refusal of Prepare or a save. A refusal is a bold first line and a reason line: the first line says what did
   * not happen (the plan's read, sbProposalFailed; Apply, sbApplyFailed) unless the refusal has a first line of its own,
   * and the reason says why and what to do.
   */
  readonly sbSaveTryMoment: string;
  readonly sbSaveBusy: string;
  /** The run's plan is no longer kept: the first line, and the reason. */
  readonly sbSaveRunGone: string;
  readonly sbSaveRunAgain: string;
  readonly sbSaveNotPrepared: string;
  /** No Write access to the work table (named in the plural), or to one record (by its label, or the table's name for one record); and the reason under each. */
  readonly sbSaveNoWrite: string;
  readonly sbSaveNoWriteRecord: string;
  readonly sbSaveNoWriteOne: string;
  readonly sbSaveAskAdmin: string;
  /** Prepare's refusals for a plan that can't be applied: planned by hand now, too large, the read ran out of time, and data Chrona can't use. */
  readonly sbSaveByHand: string;
  readonly sbSaveTooMany: string;
  readonly sbSaveTooSlow: string;
  readonly sbSaveDataInvalid: string;
  readonly sbSaveExpired: string;
  readonly sbSaveOtherSave: string;
  readonly sbSaveChangedSince: string;
  readonly sbSaveConflict: string;
  readonly sbSaveWriteFailed: string;
  readonly sbSaveWriteFailedOne: string;
  readonly sbSaveUnreachable: string;
  /** The disclosure that holds the platform's own message with a failed write. */
  readonly sbSaveDetails: string;
  /** A save call that gave no answer: the receipt says nothing was written; the receipt could not be read; and the button that reads it. */
  readonly sbSaveNotWritten: string;
  readonly sbSaveUnknown: string;
  readonly sbSaveCheckResult: string;
  /** Three reasons a drop is not offered, in the planner's words (boardManual.ts). */
  readonly sbRuleMissingSkill: string;
  readonly sbRuleTerritory: string;
  readonly sbRuleExcluded: string;
  /** A drop's reasons, as the preview and the card say them: the resource has other work then. */
  readonly sbDropOverlap: string;
  /** The overlap with the work it overlaps: {name} is its label, {time} its times on the board's clock. */
  readonly sbDropOverlapWith: string;
  readonly sbDropOutsideHours: string;
  /** Outside working hours at Warn (ui-gate 2026-11-19): offered as overtime, past Overtime up to, before the hours. {amount} is a length. */
  readonly sbDropOvertime: string;
  readonly sbDropPastOvertime: string;
  readonly sbDropBeforeHours: string;
  readonly sbDropNotAvailable: string;
  readonly sbDropDoesntWorkIn: string;
  readonly sbDropOutsideWindow: string;
  /**
   * A drop's reasons with the facts the board holds (Matt 2026-12-10: the bare reason "seems lazy"; the wording is
   * agent design, not ruled): the side of the time window it breaks, with that moment ({time}); the skills the
   * resource lacks ({skills}); the work item's territory by its name ({territory}).
   */
  readonly sbDropWindowFrom: string;
  readonly sbDropWindowTo: string;
  readonly sbDropMissingSkill: string;
  readonly sbDropMissingSkills: string;
  readonly sbDropTerritoryNamed: string;
  readonly sbDropDoesntWorkInNamed: string;
  /** The Roster grid's start time dialog, when no time of the day fits: what to do (the board package's gridTimeTry, with the resource table's own name). */
  readonly sbGridTimeTry: string;
  readonly sbDropPinned: string;
  readonly sbDropNotReady: string;
  /** What the planning mode lets a drag change: the time and the length are the record's; a work item with no time has no place. */
  readonly sbDropKeepsTime: string;
  readonly sbDropKeepsLength: string;
  readonly sbDropNoTime: string;
  /** What a check reads of the work item, or of the resource, can't be read: the drop is not offered. */
  readonly sbDropUnreadWork: string;
  readonly sbDropUnreadResource: string;
  /** A work item whose change is being saved: its mark, and why it takes no other edit meanwhile. */
  readonly sbDropSaving: string;
  /** The read answered no rules: the board takes no drag, and says why. */
  readonly sbEditOffRules: string;
  /** A saved change's mark: the heading over the server's warnings. */
  readonly sbMarkSavedWarning: string;
  /**
   * Assign anyway (Matt 2026-12-10: manual drops can be overridden, "no reason record"): after a blocked drop's reasons
   * on the drag line; the dialog's title and its primary button; the line over the rules the placement breaks; and
   * what the next Auto Schedule does with it, where the save pins it and where the setup maps no Pinned field, each
   * for one work item and for several.
   */
  readonly sbAnywayDrop: string;
  readonly sbAnywayTitle: string;
  readonly sbAnywayLead: string;
  readonly sbAnywayPins: string;
  readonly sbAnywayPinsMany: string;
  readonly sbAnywayMayMove: string;
  readonly sbAnywayMayMoveMany: string;
  /** The saved notice of a drop at Warn onto Not available time, or where it leaves the break no room, where the save pinned the work (no dialog said so before). */
  readonly sbWarnPinned: string;
  /** The same after a save of several changes: how many of them the save pinned, in the legend's words (sbMarkWarning). */
  readonly sbWarnPinnedMany: string;
  /** After a save of several changes: how many of them were saved with a warning of their own, in the mark's words (sbMarkSavedWarning). */
  readonly sbWarnSavedMany: string;
  /** A refused manual change: the record by its label, by the table's name for one record, and several at once. */
  readonly sbManualNotSaved: string;
  readonly sbManualNotSavedOne: string;
  readonly sbManualNotSavedMany: string;
  /** Why: the record changed since the board read it; the resource is no longer read; no Pinned field; no rules; and the wait for a save in flight. */
  readonly sbManualChanged: string;
  readonly sbManualResourceGone: string;
  readonly sbManualNoPinned: string;
  readonly sbManualRulesNotSet: string;
  readonly sbManualWait: string;
  /** More work items in one action than one save holds. */
  readonly sbManualTooMany: string;
  /** What to do after a refusal of the check: put the work item somewhere else; or, for one of the four rules, change the rule. */
  readonly sbManualElsewhere: string;
  readonly sbManualElsewhereOrRule: string;
  /** A save with no answer whose result is still not known: the record by its label, by the table's name for one record, and several at once. */
  readonly sbManualMaybe: string;
  readonly sbManualMaybeOne: string;
  readonly sbManualMaybeMany: string;
  /** A drop's reason that the work item or the resource is not ready: the flag the side list shows ({what}). */
  readonly sbDropToFix: string;
  /** A drop's reasons, one after the other: {reasons} so far, then the next {reason}. */
  readonly sbDropReasons: string;
  /** The result of a save at its card: moved to a resource at a time; unscheduled; pinned; unpinned; several. */
  readonly sbResultSavedTo: string;
  readonly sbResultUnscheduled: string;
  readonly sbResultPinned: string;
  readonly sbResultUnpinned: string;
  readonly sbResultSavedMany: string;
  /** A result whose card is out of view, at its row's edge: the result, then when the work item is. */
  readonly sbResultAt: string;
  /** The work item's menu on the board: its dialog shows the details, and Reassign. */
  readonly sbMenuShowDetails: string;
  readonly sbMenuReassign: string;
  /** Unschedule's confirmation: the work item by its label ({title}); where it goes ({table} or {Table}: the side list's table). */
  readonly sbUnscheduleTitle: string;
  readonly sbUnscheduleMessage: string;
  readonly sbUnscheduleMessageMany: string;
  /** The legend's word for a row's shading while a work item is dragged. */
  readonly sbLegendCantTake: string;
  /** Beside the proposal: why no work moves by hand while it is reviewed; also each bar's title then. */
  readonly sbProposalHandsOff: string;
  /**
   * Apply (Matt 2026-11-19: "they can be "Applied" which would save"): the proposal bar's primary button; the busy
   * overlay while Prepare runs and while the changes are saved, with the one count over every part; the first line of a
   * refusal; the button that prepares and applies again.
   */
  readonly sbApply: string;
  readonly sbApplying: string;
  readonly sbApplyingOf: string;
  readonly sbApplyFailed: string;
  readonly sbApplyAgain: string;
  readonly sbAppliedPart: string;
  readonly sbAppliedOf: string;
  readonly sbApplyNotApplied: string;
  readonly sbApplyRest: string;
  readonly sbApplyDropOne: string;
  readonly sbApplyDropIt: string;
  readonly sbAppliedMany: string;
  readonly sbAppliedOne: string;
  readonly sbAppliedUnassignedMany: string;
  readonly sbAppliedUnassignedOne: string;
  readonly sbApplyAsking: string;
  readonly sbApplyUnknownTitle: string;
  /** A proposed card's live rule marks, from the board's placement check: the heading of what a rule at Warn says (also the legend's entry, shared with a saved change's warning), and of what a rule at Don't allow says, which a plan never holds: a defect, shown and logged. */
  readonly sbMarkWarning: string;
  readonly sbMarkNotAllowed: string;
  /**
   * Work held where a rule at Don't allow refuses it (Assign anyway, or records that came so): the heading of its
   * mark, the legend's entry and the saved notice's words, a warning (lead's call 2026-12-10: one voice, warning tone;
   * the words are agent design, not ruled). Never "Not allowed": a planner was allowed to keep it.
   */
  readonly sbMarkAgainstRules: string;
  /** The progress dialog's step while a run works out its travel times, and the line under it while it does. */
  readonly sbRunStepTravel: string;
  /** The progress dialog's step while the solver starts after idle, between Travel times and Scheduling. */
  readonly sbRunStepStarting: string;
  readonly sbRunTravelNote: string;
  /** A run that failed for its travel times, by Chrona's failureCode, with what to do: {time} is when to try again on the scheduler's clock, {count} and {most} the run's distinct locations and the most a run plans travel for. */
  readonly sbRunTravelFillIncomplete: string;
  readonly sbRunTravelAllowanceAt: string;
  readonly sbRunTravelAllowance: string;
  readonly sbRunTravelTooMany: string;
  readonly sbRunTravelServiceDown: string;
  readonly sbRunTravelStoreDown: string;
  readonly sbRunTravelFailed: string;
  /** The button of a run whose travel times are still being worked out: a new run goes on where it stopped. */
  readonly sbRunAgain: string;
  /** The result card's travel row ({time}, {distance}), a span in hours, a distance in kilometres, and a time with its distance. */
  readonly sbRunTravelRow: string;
  /** The three parts of the plan's travel under it, as Timefold splits them. */
  readonly sbRunTravelFromStart: string;
  readonly sbRunTravelBetween: string;
  readonly sbRunTravelHome: string;
  readonly sbRunKilometres: string;
  readonly sbRunTimeDistance: string;
  /** Locations no road reaches: the result card's row and the legend's entry, a work item's mark, and a resource's mark. */
  readonly sbRunNoRoad: string;
  readonly sbMarkNoRoad: string;
  readonly sbMarkNoRoadResource: string;
  /** A proposed work item's hover row: the trip to it from the stop before, as the plan answers it. */
  readonly sbCardTravelFrom: string;
  /** The result card's sub-row of Left unassigned: how many of them no road reaches. */
  readonly sbRunNoRoadOfThese: string;
  /** The indicator of a run the read found for this scheduler: it opens the run's progress or result. */
  readonly sbRunIndicatorFound: string;
  /** A trip's label on the timeline (Matt's concept, 2026-11-20): its time and its distance. */
  readonly sbTravelLabel: string;
  /** A trip's hover on the timeline ({travel} its label, {times} when it leaves and arrives), the trip home's, and a wait's ({length}). */
  readonly sbTravelTrip: string;
  readonly sbTravelHome: string;
  /** The day's first trip, from the start location: its tooltip names it, as the trip home's does. */
  readonly sbTravelFirst: string;
  readonly sbTravelWait: string;
  /** A trip that does not fit before the next stop: on the timeline and as a drop's reason ({needed}, {free} lengths). */
  readonly sbTravelNoFit: string;
  /** The gap before a stop whose trip no run has worked out, and before one no road reaches. */
  readonly sbTravelNotWorkedOut: string;
  readonly sbTravelNoRoad: string;
  readonly sbTravelNotOnMap: string;
  readonly sbTravelUnreadable: string;
  readonly sbTravelUnreadableTip: string;
  readonly sbTravelFromPlan: string;
  readonly sbTravelFromMove: string;
  readonly sbTravelStale: string;
  readonly sbTravelStaleLegend: string;
  readonly sbTravelSomeOld: string;
  readonly sbTravelEffSome: string;
  readonly sbTravelUpdate: string;
  readonly sbTravelUpdating: string;
  readonly sbTravelUpdateNoAccount: string;
  readonly sbTravelWorkingOut: string;
  readonly sbTravelOutLimitAt: string;
  readonly sbTravelOutLimit: string;
  readonly sbTravelOutProvider: string;
  readonly sbTravelOutRun: string;
  readonly sbTravelOutUnreachable: string;
  readonly sbTravelOutNotSetUp: string;
  readonly sbTravelOutNoAccount: string;
  readonly sbTravelOutFree: string;
  readonly sbTravelOutPlans: string;
  readonly sbTravelUpLimitAt: string;
  readonly sbTravelUpLimit: string;
  readonly sbTravelUpProvider: string;
  readonly sbTravelUpUnreachable: string;
  readonly sbTravelUpNotSetUp: string;
  readonly sbTravelUpFree: string;
  readonly sbTravelUpPlans: string;
  /** A run, a move or Update travel that got no answer because Chrona's travel service was still starting (travel_provider_unavailable with `starting`). */
  readonly sbTravelStarting: string;
  /** A run refused or failed for places in no region Chrona has travel for (travel_outside_coverage): {count} such places, more than one. */
  readonly sbRunTravelOutside: string;
  /** The same for one place. */
  readonly sbRunTravelOutsideOne: string;
  /** A run refused or failed for places in more than one region (travel_regions_mixed): {regions} the regions' names. */
  readonly sbRunTravelRegions: string;
  /** Under a coverage line: the work items and resources at the places outside the regions ({names}). */
  readonly sbTravelOutsideNames: string;
  /** The regions Chrona works out travel in, by their codes (na, eu, au, nz). */
  readonly sbRegionNa: string;
  readonly sbRegionEu: string;
  readonly sbRegionAu: string;
  readonly sbRegionNz: string;
  /** A move's line: a place of the move is in no region Chrona has travel for (travel_outside_coverage). */
  readonly sbTravelOutOutside: string;
  /** A move's line: the move's places are in more than one region (travel_regions_mixed). */
  readonly sbTravelOutRegions: string;
  /** Update travel's line: some places are in no region Chrona has travel for. */
  readonly sbTravelUpOutside: string;
  /** Update travel's line: the places are in more than one region. */
  readonly sbTravelUpRegions: string;
  /** The bar over the board when its read of the stored travel times is refused for places in no region; with Scheduler settings. */
  readonly sbTravelReadOutside: string;
  readonly sbLeftOutOutsideMany: string;
  readonly sbLeftOutOutsideOne: string;
  /** The bar over the board when its read is refused for places in more than one region. */
  readonly sbTravelReadRegions: string;
  /** The credit where the board draws travel and on a run's result card: {name} is OpenStreetMap, a link to its copyright page, the same in every language. */
  readonly sbTravelAttribution: string;
  readonly sbManualTravelNoFit: string;
  /** The line while the board reads the stored travel times, and after a failed read (with Try again). */
  readonly sbTravelReadFailed: string;
  /** The row's efficiency bar (Timefold's row summary): its title and legend entry, its five parts, and one line of its hover ({part}, {length}). */
  readonly sbEffTitle: string;
  readonly sbEffService: string;
  readonly sbEffTravel: string;
  readonly sbEffWaiting: string;
  readonly sbEffBreaks: string;
  readonly sbEffUnused: string;
  readonly sbEffPart: string;
  /** A rule the plan breaks, on its work item and resource ({rule} the rule's name), the result card's row, and work under way's mark. */
  readonly sbMarkConflict: string;
  readonly sbMarkUnderWay: string;
  /** A trip that does not fit, under its car on the timeline ({time} the trip's time). */
  readonly sbTravelNoFitShort: string;
  /** The legend's entry for work under way, kept in place in the plan in review. */
  readonly sbLegendUnderWay: string;
  /** A hard rule the plan breaks, in the planner's words (boardRuleWords.ts maps Timefold's constraint names to these and to the board's existing rule words). */
  readonly sbRuleMissingTag: string;
  readonly sbRuleTravelTooLong: string;
  readonly sbRuleBreakOverlap: string;
  readonly sbRuleBreakDelayed: string;
  readonly sbBreak: string;
  readonly sbBreakTimes: string;
  readonly sbBreakAt: string;
  readonly sbBreakCanMove: string;
  readonly sbBreakNoRoom: string;
  /** A break of the plan that ends after its latest end: the hover's title, its why line, and the map stop's one line. */
  readonly sbBreakLateName: string;
  readonly sbBreakLate: string;
  readonly sbBreakLateAt: string;
  /** A fixed break the plan skips because work held at its actual times ran into it: the hover's title (and the legend's), its why line, and the map stop's one line. */
  readonly sbBreakSkippedName: string;
  readonly sbBreakSkipped: string;
  readonly sbBreakSkippedAt: string;
  readonly sbDropNoBreakRoom: string;
  readonly sbRunBreaksNoRoom: string;
  readonly sbRunBreaksNoRoomDay: string;
  readonly sbRulePinnedTime: string;
  readonly sbRulePinnedResource: string;
  /** The result card's Breaks a rule row when the run's score analysis can't be read: in place of the count. */
  readonly sbRunConflictsUnread: string;
  /** The map panel (brief S17, "The map: design"): the toolbar's toggle, which also names the panel's region and the map itself. */
  readonly sbMap: string;
  /** The panel's header: Close, Fit and its tooltip, Expand and Restore. */
  readonly sbMapClose: string;
  readonly sbMapFit: string;
  readonly sbMapFitTip: string;
  readonly sbMapExpand: string;
  readonly sbMapRestore: string;
  /** The map's day on a board that shows more than one: the day before and after, the calendar's name, a day of the view's header as a button ({date}), why other days can't be picked ({from}, {to}), the hint under the view, and why a step is off at the board's first and last day. */
  readonly sbMapPrevDay: string;
  readonly sbMapNextDay: string;
  readonly sbMapDayPick: string;
  readonly sbMapDayShow: string;
  readonly sbMapDayRange: string;
  readonly sbMapDayHint: string;
  readonly sbMapDayFirst: string;
  readonly sbMapDayLast: string;
  /** On the map: the hint when the wheel turns over a map not yet clicked, the two zoom buttons, and the splitter's name. */
  readonly sbMapWheelHint: string;
  readonly sbMapZoomIn: string;
  readonly sbMapZoomOut: string;
  readonly sbMapResize: string;
  /** A stop's tooltip and name ({number} of {count} on the row's day, the work item's label, its times, the resource), and a stop's card line. */
  readonly sbMapTipStop: string;
  readonly sbMapStopOf: string;
  /** The trip to a stop, with where it comes from: {travel} is the saved trip's words ("19 min · 11 km"). */
  readonly sbMapTripFrom: string;
  readonly sbMapTripFromStart: string;
  /** A start or end place's tooltip: the resource with its stops of the day ({stops} is the foot line's count), with the day's travel where every trip is saved ({travel}), and which end of the day the place is. */
  readonly sbMapTipStart: string;
  readonly sbMapTipStartTravel: string;
  readonly sbMapStart: string;
  readonly sbMapEnd: string;
  readonly sbMapStartEnd: string;
  /** The foot line: what is drawn (routes, stops, work to schedule) and what is not (work with no location; a place not on the map, with Show it). */
  readonly sbMapFootRoutes: string;
  readonly sbMapFootRoute: string;
  readonly sbMapFootStops: string;
  readonly sbMapFootStop: string;
  readonly sbMapFootUnscheduled: string;
  readonly sbMapFootNoLocation: string;
  /** Under an unscheduled item's name in its tooltip and its card: what it is, in the foot line's word. */
  readonly sbMapToSchedule: string;
  readonly sbMapNotOnMap: string;
  readonly sbMapNotOnMapOne: string;
  readonly sbMapNotOnMapAlone: string;
  readonly sbMapFootNoLine: string;
  readonly sbMapFootNoLineOne: string;
  readonly sbMapDrawing: string;
  readonly sbMapNoAccount: string;
  readonly sbMapNotConnected: string;
  /** Under "Not connected to Chrona" in the map panel: what to do; the same word for the connection as the board's bar. */
  readonly sbMapNotConnectedDetail: string;
  readonly sbMapMixed: string;
  readonly sbMapNoRoad: string;
  readonly sbMapRoadsFailed: string;
  readonly sbMapRoadsFailedOne: string;
  readonly sbMapRoadsBusy: string;
  readonly sbMapRoadsStarting: string;
  readonly sbMapRoadsLimit: string;
  readonly sbMapRoadsLimitSoon: string;
  readonly sbMapRoadsUnreadable: string;
  readonly sbMapRoadsUnreadableOne: string;
  readonly sbMapRoadsSlow: string;
  readonly sbMapRoadsSlowOne: string;
  readonly sbMapTipLeg: string;
  readonly sbMapTipLegStart: string;
  readonly sbMapTipLegEnd: string;
  readonly sbMapShowIt: string;
  /** The panel's states: the wait for the map file, a day with nothing to show ({date}), places outside the regions Chrona has travel for, and a map file that can't be reached (with Try again) or that the organization blocks ({host}). */
  readonly sbMapLoading: string;
  readonly sbMapEmpty: string;
  readonly sbMapEmptyDetail: string;
  readonly sbMapOutside: string;
  readonly sbMapUnreachable: string;
  readonly sbMapUnreachableDetail: string;
  readonly sbMapBlocked: string;
  /** The header's second row: the routes picker at rest, its name, its search box, a search with no match, how to keep several, and its way back to every route. */
  readonly sbMapAllRoutes: string;
  readonly sbMapRoutesPicker: string;
  readonly sbMapRoutesFind: string;
  readonly sbMapRoutesNoMatch: string;
  readonly sbMapRoutesSeveral: string;
  readonly sbMapRoutesSeveralMac: string;
  readonly sbMapClearFocus: string;
  /** A row with nothing on the map's day: beside its name in the picker, and in the foot line while it is in focus. */
  readonly sbMapNoStopsOn: string;
  readonly sbMapFocusEmpty: string;
  /** The switch beside the picker, with one row in focus and with several; why it is disabled; what the foot line counts while it is on. */
  readonly sbMapOnlyRoute: string;
  readonly sbMapOnlyRoutes: string;
  readonly sbMapOnlyRouteNeeds: string;
  readonly sbMapHidden: string;
  readonly sbMapHiddenOne: string;
  /** The map's own menu on a start place: beside Show all routes, Only this route and the board's Open record. */
  readonly sbMapMenuFocus: string;
  readonly sbMapMenuFit: string;
  /** The foot line: work to schedule that is dated to another day and so not drawn on this day's map, and why. */
  readonly sbMapFootOtherDays: string;
  readonly sbMapOtherDaysTip: string;
  /** What the keyboard does on the map, said with the map's name. */
  readonly sbMapKeys: string;
  /** A side list item the map draws: the words of its diamond. */
  readonly sbMapOnMap: string;
  /** The map's credit, always in sight in its corner: {name} is OpenStreetMap, a link to its copyright page, the same in every language. */
  readonly sbMapAttribution: string;
  /** The routes before the run, in review: the three-way control and the comparison card's line. */
  readonly sbMapBefore: string;
  /** The routes as the run proposes them, in review. */
  readonly sbMapProposed: string;
  /** Before and proposed together, in review. */
  readonly sbMapBoth: string;
  /** The three-way control's name for a screen reader. */
  readonly sbMapShowPicker: string;
  /** Work that leaves a route in review: where the plan puts it. */
  readonly sbMapMovedTo: string;
  /** Work that leaves a route in review for another day. */
  readonly sbMapMovedToDay: string;
  /** Work that joins a route in review: where it was before the run. */
  readonly sbMapMovedFrom: string;
  /** Work that joins a route in review from another day. */
  readonly sbMapMovedFromDay: string;
  /** A tooltip of a route before the run: {what} is the stop's or the leg's own line. */
  readonly sbMapBeforeTip: string;
  /** The comparison card's name for a screen reader. */
  readonly sbMapCompare: string;
  /** A side of the comparison: the day's travel and its stops. */
  readonly sbMapCompareSide: string;
  /** A side of the comparison whose trips are not all worked out. */
  readonly sbMapNotWorkedOut: string;
  /** The comparison shows no saving: the trips before the run were not all worked out. */
  readonly sbMapBeforeUnknown: string;
  /** The comparison shows no saving: the proposed trips are not all worked out (a dropped change leaves the day as saved). */
  readonly sbMapProposedUnknown: string;
  /** The comparison: the plan's travel time is the same as before. */
  readonly sbMapSameTravel: string;
  /** The comparison: the travel the plan saves, time and distance. */
  readonly sbMapLess: string;
  /** The comparison: the travel the plan adds, time and distance. */
  readonly sbMapMore: string;
  /** The comparison: the travel time the plan saves, where the distance does not differ the same way. */
  readonly sbMapLessTime: string;
  /** The comparison: the travel time the plan adds, where the distance does not differ the same way. */
  readonly sbMapMoreTime: string;
  /** The comparison with no route in focus: how to see one route before the run. */
  readonly sbMapComparePick: string;
  /** The comparison shows no saving: one trip of the proposed day is not worked out; {work} is the work item it leads to. */
  readonly sbMapNoCompareTrip: string;
  /** The comparison shows no saving: {count} trips of the proposed day are not worked out. */
  readonly sbMapNoCompareTrips: string;
  /** The comparison of a route that had no stops before the run: its proposed travel, with no saving to say. */
  readonly sbMapNewRoute: string;
}

export const englishBoardWords: BoardWords = {
  sbCardAnywhere: "Anywhere",
  sbCardDayUnread: "Can’t be read",
  sbCardDoesntWorkIn: "Doesn’t work in",
  sbCardExcluded: "Excluded",
  sbCardFailed: "Couldn’t load the details.",
  sbCardHours: "Availability",
  sbCardLinkName: "{section}: {link}, opens in a new tab",
  sbCardLoading: "Loading details…",
  sbCardLocation: "Location",
  sbCardMoreDay: "and 1 more day",
  sbCardMoreDays: "and {count} more days",
  sbCardNoHours: "Not available",
  sbCardNoRequired: "None",
  sbCardNoSkills: "No skills",
  sbCardNoTerritoryWork: "No work with a territory",
  sbCardOpenMap: "Open in Google Maps",
  sbCardPreferred: "Preferred",
  sbCardPrefers: "Prefers",
  sbCardSkillFrom: "{skill} (from {date})",
  sbCardSkillTo: "{skill} (to {date})",
  sbCardStartLocation: "Start location",
  sbCardTimeWindow: "Time window",
  sbCardWhyHoursLeftOut: "Usual hours left out",
  sbCardWhyNoRow: "No Available row",
  sbCardWhyNotWorking: "Not a usual working day",
  sbCardWorksIn: "Works in",
  sbColorNotHex: "Not a hex colour like #0078d4",
  sbLabelUnread: "Label couldn’t be read",
  sbLeftOut: "Its {resource} isn’t on this board",
  sbLeftOutResource: "Its resource isn’t on this board",
  sbLegendSkipped: "Auto Schedule skips these",
  sbMapNotOpened: "The map couldn’t be opened.",
  sbMarkFix: "Open the {record} to fix it.",
  sbMarkFixRecord: "Open the record to fix it.",
  sbMarkMore: "+{count} more",
  sbMarkNotShown: "Can’t be shown on the board",
  sbMarkSkipped: "Auto Schedule skips this",
  sbMinutes: "{minutes} min",
  sbNameUnread: "Name couldn’t be read",
  sbNotAssigned: "Not assigned",
  sbOpenRecord: "Open {record}",
  sbReading: "Loading the board…",
  sbRecordNotOpened: "This record couldn’t be opened.",
  sbSettingsNotOpened: "Scheduler settings couldn’t be opened.",
  sbStateNoSettings: "This scheduler’s board settings aren’t set. Set them in Scheduler settings.",
  sbSideDated: "With a date",
  sbSideUndated: "Not scheduled",
  sbSideEmpty: "Nothing to schedule.",
  sbSideTitle: "{Table} to schedule",
  sbStateDraft: "Finish and activate the setup in Scheduler settings.",
  sbStateFailedConnection: "Couldn’t reach the server. Check your connection, then try again.",
  sbStateFailedScheduler: "Couldn’t read this scheduler’s setup or records. Try again in a moment.",
  sbStateFailedTable: "Couldn’t read your {table}. Try again in a moment.",
  sbStateNoAccess: "You don’t have access to the records this scheduler reads. Ask your administrator for Read access.",
  sbStateNoAccessTable: "You don’t have access to the table {table}. Ask your administrator for Read access.",
  sbStateNoSetup: "This scheduler isn’t set up yet. Set it up in Scheduler settings.",
  sbStateNoSetupStart: "This scheduler isn’t set up yet. Start setup to pick the tables it plans.",
  sbStateNoZone: "This scheduler has no time zone. Set its time zone in Scheduler settings.",
  sbStateNotSaved: "Save this scheduler to see its board.",
  sbStateRepair: "This scheduler’s setup needs repair. Fix it in Scheduler settings.",
  sbStateZoneUnknown: "This browser doesn’t know this scheduler’s time zone, {zone}. Set another time zone in Scheduler settings.",
  sbRunTitle: "Run Auto Schedule?",
  sbRunSubtitle: "Plans your work for the dates below.",
  sbRunCantRun: "Auto Schedule can’t run yet.",
  sbRunDates: "Dates",
  sbRunDaysLabel: "Days to plan",
  sbRunDaysHint: "1 to {most}, for this run only",
  sbRunDaysInvalid: "Enter a whole number from 1 to {most}.",
  sbRunDaysHintOpen: "For this run only",
  sbRunDaysInvalidOpen: "Enter a whole number of days.",
  sbRunSummary: "Summary",
  sbRunWorkItems: "Work items",
  sbRunWorkItem: "Work item",
  sbRunResources: "Resources",
  sbRunResource: "Resource",
  sbRunLeftOutRow: "Left out",
  sbRunLeftOutMany: "{count} {table} will be left out",
  sbRunLeftOutOne: "1 {record} will be left out",
  sbRunWhyNotReady: "{count} not ready",
  sbRunWhyOutsideRegions: "{count} outside the regions Chrona covers",
  sbRunWhyHeld: "{count} held in place",
  sbRunWhyOutside: "{count} outside these dates",
  sbRunGo: "Run",
  sbRunNoteCounting: "Still counting…",
  sbRunNoteDays: "Enter the days to plan.",
  sbRunNoteNothing: "Nothing is ready to schedule.",
  sbRunNoteRefused: "Auto Schedule can’t run right now.",
  sbRunNoteSettings: "Fix the setup in Scheduler settings to run.",
  sbRunNoteFewerDays: "Plan fewer days to run.",
  sbRunCountFailed: "Couldn’t count what this run will schedule. Try again in a moment.",
  sbRunStartFailed: "Auto Schedule couldn’t start. Try again in a moment.",
  sbRunChronaRefused: "Chrona didn’t start the run.",
  sbRunDayUsed: "Today’s {minutes} minutes of Auto Schedule time are used. Run Auto Schedule again after {time}.",
  sbRunDayUsedUnclaimed: "Auto Schedule has {minutes} minutes a day until someone from your organization signs in to the Chrona Portal, and today’s are used. Sign in to the Chrona Portal for more.",
  sbRunInFlight: "Auto Schedule is already running for this scheduler.",
  sbRunFollow: "Show progress",
  sbRunFreePlaces: "Every place for a free Auto Schedule run is in use right now. Try again in a minute.",
  sbRunTooOften: "Auto Schedule was started too many times in a minute. Try again in a minute.",
  sbRunWindowNotSet: "This scheduler’s planning window isn’t set. Set it in Scheduler settings.",
  sbRunNotConnected: "Chrona isn’t connected in this environment. Ask an administrator to connect it in Scheduler settings.",
  sbRunNoWork: "No {table} are ready to schedule in these dates. Fix the marked ones on the board, then run again.",
  sbRunNoResources: "No {table} are ready with available time in these dates. Fix the marked ones on the board, then run again.",
  sbRunByHand: "This scheduler is planned by hand, so Auto Schedule doesn’t run. Change the planning mode in Scheduler settings to use it.",
  sbRunTooMany: "This run would schedule {count} {table}, and one run takes up to {most}. Plan fewer days.",
  sbRunTooSlow: "Reading your records took too long. Plan fewer days, then try again.",
  sbRunUnreachable: "Couldn’t reach Chrona, so no run started. Try again in a moment.",
  sbRunStartUnknown: "Chrona didn’t answer in time. Try again: it won’t start a second run.",
  sbRunKeepWorking: "You can keep working while this runs.",
  sbRunStepReading: "Reading your data",
  sbRunStepChecking: "Checking",
  sbRunStepSending: "Sending",
  sbRunStepScheduling: "Scheduling",
  sbRunStepDone: "Done",
  sbRunStepActive: "In progress",
  sbRunStepWaiting: "Waiting",
  sbRunStepFailed: "Failed",
  sbRunStepStopped: "Stopped",
  sbRunStepNotFinished: "Not finished",
  sbRunMinutes: "{minutes} min",
  sbRunSeconds: "{seconds} s",
  sbRunMinutesSeconds: "{minutes} min {seconds} s",
  sbRunScenarios: "Scenarios evaluated",
  sbRunScenariosNone: "No scenarios counted yet",
  sbRunTimeLimit: "Up to {limit}",
  sbRunStatusUnreadable: "Chrona’s answer about this run can’t be read. Try again.",
  sbPlanChecking: "Checking your plan…",
  sbPlanFree: "Free plan: this run brings Auto Schedule to {count} of {free} {table} this month.",
  sbPlanOverFree: "This run would bring Auto Schedule to {count} {table} this month, and {free} are free. Start a free trial or subscribe, or plan fewer {table} with Which {table}.",
  sbPlanOverFreeUsed: "This run would bring Auto Schedule to {count} {table} this month, and {free} are free. Subscribe, or plan fewer {table} with Which {table}.",
  sbPlanTrial: "Free trial: no limit on {table} until {date}.",
  sbPlanTrialEnded: "Your free trial has ended.",
  sbPlanPaid: "Subscribed. {Table} scheduled this month with this run: {count}.",
  sbPlanPayment: "Auto Schedule is paused because Chrona’s last payment didn’t go through.",
  sbPlanCheckFailed: "Chrona couldn’t check your plan, so the run can’t start. Try again in a moment.",
  sbPlanTimedOut: "Chrona didn’t answer in {seconds} seconds, so the run can’t start. Try again in a moment.",
  sbPlanNoAccount: "Auto Schedule needs a Chrona account. Drag and drop works without one.",
  sbPlanConnectHere: "Connect Chrona in Scheduler settings.",
  sbPlanAskAdmin: "Ask an administrator to connect Chrona in Scheduler settings.",
  sbPlanOpenSettings: "Open settings",
  sbPlanPaused: "Auto Schedule is paused: it has scheduled {count} {table} this month, and {free} are free.",
  sbPlanPausedTrial: "Start a free trial or subscribe to plan more.",
  sbPlanPausedSubscribe: "Subscribe to plan more.",
  sbPlanTrialEnds: "Your free trial ends in {days} days, on {date}.",
  sbPlanTrialEndsTomorrow: "Your free trial ends tomorrow.",
  sbPlanTrialEndsToday: "Your free trial ends today.",
  sbPlanTrialKeep: "Subscribe to keep Auto Schedule for more than {free} {table}.",
  sbPlanStartTrial: "Start free trial",
  sbPlanSubscribe: "Subscribe",
  sbPlanBilling: "Plan and billing",
  sbPlanNoPortal: "Plan and billing can’t open: the Chrona Portal’s address couldn’t be read.",
  sbPlanNotOpened: "Plan and billing didn’t open. Try again.",
  sbRunStop: "Stop",
  sbRunBackground: "Run in background",
  sbRunStopFailed: "Couldn’t stop the run. It carries on.",
  sbRunNoteStarting: "You can stop the run once it has started.",
  sbRunStarting: "Starting Auto Schedule…",
  sbRunFailed: "Auto Schedule failed, so nothing was scheduled. Try again in a moment.",
  sbRunDataInvalid: "Auto Schedule couldn’t use this scheduler’s data, so nothing was scheduled. Check the setup in Scheduler settings, then run again.",
  sbRunOverdue: "The run didn’t finish in the time it has, so the board stopped waiting. Try again in a moment.",
  sbRunLost: "Lost the connection to the run. It may still be working. Check your connection, then try again.",
  sbRunNoPlan: "The run finished, but its plan couldn’t be read. Try again in a moment.",
  sbRunFinished: "Finished.",
  sbRunStopped: "Stopped. This is the best plan found so far.",
  sbRunStoppedNothing: "Stopped before a plan was found. Nothing changed.",
  sbRunPlaced: "In the plan",
  sbRunUnassigned: "Left unassigned",
  sbRunBoardUnchanged: "Nothing on the board changes until you apply the plan.",
  sbRunIndicatorDone: "Auto Schedule result",
  sbRunIndicatorFailed: "Auto Schedule failed",
  sbRunLostTitle: "Connection lost",
  sbRunNotStarted: "The run didn’t start.",
  sbRunFailedSubtitle: "The run failed.",
  sbRunLostSubtitle: "Lost the connection.",
  sbRunReview: "Review changes",
  sbProposalReading: "Reading the plan…",
  sbProposalFailed: "Couldn’t read the plan",
  sbProposalTakenOff: "{count} taken off",
  sbProposalLeftUnassigned: "{count} left unassigned",
  sbProposalCantSave: "{count} can’t be saved",
  sbProposalEmpty: "The plan matches your records. There’s nothing to change.",
  sbProposalDrop: "Drop",
  sbProposalKeep: "Keep",
  sbProposalDropHint: "Select a change on the board to drop it.",
  sbProposalDropCant: "Drop all that can’t be saved",
  sbProposalDiscard: "Discard proposal",
  sbProposalDiscardOther: "Discard the other {count}",
  sbProposalNothingToSave: "No changes left to apply.",
  sbMarkProposed: "Proposed change",
  sbMarkFrom: "Before: {name}",
  sbMarkNewlyAssigned: "Before: not assigned",
  sbMarkTimeMoved: "Its time changes",
  sbMarkTakenOff: "Taken off {name}",
  sbMarkTakenOffLegend: "Assignment removed",
  sbMarkDropped: "Change dropped",
  sbMarkCantSave: "Can’t be saved",
  sbCantTimeChanged: "Its time differs from the record",
  sbCantClosing: "Drop it, or run Auto Schedule again.",




  sbSaveUnassignedNoPlace: "{count} had no place in the plan",
  sbSaveUnassignedTakenOff: "{count} with the assignment removed",
  sbSaveUnassignedDropped: "{count} in changes you dropped, which stay as they are",
  sbSaveUnassignedCant: "{count} in changes that can’t be saved, which stay as they are",
  sbSaveChangedMany: "Nothing was applied: {count} {table} changed since you reviewed them",
  sbSaveChangedOne: "Nothing was applied: 1 {record} changed since you reviewed it",
  sbSaveNameReason: "{name}: {reason}",
  sbChangedNotRead: "no longer on the board",
  sbChangedPinned: "pinned now",
  sbChangedResource: "its {resource} is no longer ready",
  sbChangedTime: "its time changed",
  sbChangedOther: "was changed by someone else",
  sbSaveReviewAgain: "Review again",
  sbSaveTryMoment: "Try again in a moment.",
  sbSaveBusy: "Chrona is busy right now. Try again in a moment.",
  sbSaveRunGone: "This plan has expired",
  sbSaveRunAgain: "Run Auto Schedule again.",
  sbSaveNotPrepared: "These changes are no longer ready to apply. Apply them again.",
  sbSaveNoWrite: "You need Write access to {table}",
  sbSaveNoWriteRecord: "You don’t have Write access to {name}",
  sbSaveNoWriteOne: "You don’t have Write access to a {record}",
  sbSaveAskAdmin: "Ask your administrator.",
  sbSaveByHand: "This scheduler is now planned by hand, so there’s no Auto Schedule plan to apply. Discard the proposal.",
  sbSaveTooMany: "This plan is too large to apply. Run Auto Schedule for fewer days.",
  sbSaveTooSlow: "Reading your records took too long to apply this plan. Run Auto Schedule for fewer days.",
  sbSaveDataInvalid: "Chrona couldn’t use this scheduler’s data to apply the plan. Check the setup in Scheduler settings, then run Auto Schedule again.",
  sbSaveExpired: "These changes were prepared more than 15 minutes ago. Apply them again.",
  sbSaveOtherSave: "Another save is under way for the same {resource}. Try again in a moment.",
  sbSaveChangedSince: "Records changed in the meantime. Review the changes again.",
  sbSaveConflict: "These changes can’t be applied as they are. Apply them again.",
  sbSaveWriteFailed: "Dataverse refused the save of {name}",
  sbSaveWriteFailedOne: "Dataverse refused the save of a {record}",
  sbSaveUnreachable: "Couldn’t reach Chrona. Try again in a moment.",
  sbSaveDetails: "Details",













  sbSaveNotWritten: "The server didn’t answer, and nothing was applied. You can apply again.",
  sbSaveUnknown: "The server didn’t answer, so the result isn’t known yet. Check the result before you apply again.",
  sbSaveCheckResult: "Check the result",
  sbRuleMissingSkill: "Missing a required skill",
  sbRuleTerritory: "Outside the {resource}’s territory",
  sbRuleExcluded: "On an excluded {resource}",
  sbDropOverlap: "Overlaps other work",
  sbDropOverlapWith: "Overlaps {name}, {time}",
  sbDropOutsideHours: "Outside working hours",
  sbDropOvertime: "{amount} overtime",
  sbDropPastOvertime: "Runs past {amount} overtime",
  sbDropBeforeHours: "Starts before working hours",
  sbDropNotAvailable: "Not available then",
  sbDropDoesntWorkIn: "Doesn’t work in this territory",
  sbDropOutsideWindow: "Outside its time window",
  sbDropWindowFrom: "Can’t start before {time}",
  sbDropWindowTo: "Must end by {time}",
  sbDropMissingSkill: "Missing skill: {skills}",
  sbDropMissingSkills: "Missing skills: {skills}",
  sbDropTerritoryNamed: "{territory} is outside the {resource}’s territory",
  sbDropDoesntWorkInNamed: "Doesn’t work in {territory}",
  sbGridTimeTry: "Try another day or another {resource}.",
  sbDropPinned: "Pinned. Unpin it to move it.",
  sbDropNotReady: "The {record} or the {resource} has something to fix",
  sbDropKeepsTime: "Keeps its time. Drop it on another {resource}.",
  sbDropKeepsLength: "Keeps its length. Open it to change how long it is.",
  sbDropNoTime: "No start and end. Open it to set them.",
  sbDropUnreadWork: "Can’t be checked: part of this {record} can’t be read",
  sbDropUnreadResource: "Can’t be checked: part of this {resource} can’t be read",
  sbDropSaving: "Saving…",
  sbEditOffRules: "Drag and drop is off: this scheduler’s rules couldn’t be read.",
  sbMarkSavedWarning: "Saved with a warning",
  sbAnywayDrop: "Drop to assign anyway",
  sbAnywayTitle: "Assign anyway",
  sbAnywayLead: "Your rules don’t allow this:",
  sbAnywayPins: "Assigning pins it, so Auto Schedule keeps it here.",
  sbAnywayPinsMany: "Assigning pins them, so Auto Schedule keeps them here.",
  sbAnywayMayMove: "The next Auto Schedule may move it.",
  sbAnywayMayMoveMany: "The next Auto Schedule may move them.",
  sbWarnPinned: "Pinned, so Auto Schedule keeps it here.",
  sbWarnPinnedMany: "{count} of {total} pinned with a warning. Auto Schedule keeps pinned work here.",
  sbWarnSavedMany: "{count} of {total} saved with a warning",
  sbManualNotSaved: "{name} wasn’t saved",
  sbManualNotSavedOne: "A {record} wasn’t saved",
  sbManualNotSavedMany: "{count} changes weren’t saved",
  sbManualChanged: "It changed after the board read it. The board now shows it as it is.",
  sbManualResourceGone: "That {resource} is no longer on this board. The board now shows the records as they are.",
  sbManualNoPinned: "This scheduler’s setup has no Pinned field, so work can’t be pinned here.",
  sbManualRulesNotSet: "This scheduler’s rules aren’t set. Set them in Scheduler settings.",
  sbManualWait: "Wait until {name} is saved.",
  sbManualTooMany: "That’s more than {most} at once. Select fewer, then try again.",
  sbManualElsewhere: "Drop it somewhere else.",
  sbManualElsewhereOrRule: "Drop it somewhere else, or change this rule in Scheduler settings.",
  sbManualMaybe: "{name} may not be saved",
  sbManualMaybeOne: "A {record} may not be saved",
  sbManualMaybeMany: "{count} changes may not be saved",
  sbDropToFix: "To fix: {what}",
  sbDropReasons: "{reasons} · {reason}",
  sbResultSavedTo: "{name} saved to {resource}, {when}",
  sbResultUnscheduled: "{name} unscheduled",
  sbResultPinned: "{name} pinned",
  sbResultUnpinned: "{name} unpinned",
  sbResultSavedMany: "{count} changes saved",
  sbResultAt: "{result} · {when}",
  sbMenuShowDetails: "Show details",
  sbMenuReassign: "Reassign to…",
  sbUnscheduleTitle: "Unschedule {title}?",
  sbUnscheduleMessage: "It keeps its time and goes back to {table} to schedule.",
  sbUnscheduleMessageMany: "They keep their times and go back to {table} to schedule.",
  sbLegendCantTake: "Can’t take this work",
  sbProposalHandsOff: "Apply or discard the proposal to move work by hand.",
  sbRunIndicatorFound: "Latest Auto Schedule run",
  sbTravelLabel: "{time} · {distance}",
  sbTravelTrip: "Travel: {travel}, {times}",
  sbTravelHome: "Travel home: {travel}, {times}",
  sbTravelFirst: "Travel from the start location: {travel}, {times}",
  sbTravelWait: "Waiting: {length}, {times}",
  sbTravelNoFit: "Travel doesn’t fit: {needed} needed, {free} free",
  sbTravelNotWorkedOut: "Travel not worked out yet",
  sbTravelNoRoad: "No road between these places",
  sbTravelNotOnMap: "This place isn’t on the map",
  sbTravelUnreadable: "Saved travel can’t be read",
  sbTravelUnreadableTip: "Update travel to save it again.",
  sbTravelFromPlan: "By car, from Auto Schedule, {date}",
  sbTravelFromMove: "By car, from a move, {date}",
  sbTravelStale: "Saved before a change. Update travel to work it out again.",
  sbTravelStaleLegend: "Travel out of date",
  sbTravelSomeOld: "Some travel here is out of date or not worked out.",
  sbTravelEffSome: "Some travel isn’t worked out or is out of date",
  sbTravelUpdate: "Update travel",
  sbTravelUpdating: "Updating travel…",
  sbTravelUpdateNoAccount: "Connect this scheduler to Chrona to update travel.",
  sbTravelWorkingOut: "Working out travel…",
  sbTravelOutLimitAt: "Chrona’s travel service is at its limit, so travel for this move isn’t worked out. Try again after {time}.",
  sbTravelOutLimit: "Chrona’s travel service is at its limit, so travel for this move isn’t worked out. Try again later.",
  sbTravelOutProvider: "Chrona’s travel service didn’t answer, so travel for this move isn’t worked out.",
  sbTravelOutRun: "Chrona is working out travel for a run now. Update travel when it ends.",
  sbTravelOutUnreachable: "Chrona couldn’t be reached, so travel for this move isn’t worked out.",
  sbTravelOutNotSetUp: "Chrona couldn’t work out travel for this move.",
  sbTravelOutNoAccount: "Connect this scheduler to Chrona to work out travel when you move work.",
  sbTravelOutFree: "Travel for this move isn’t worked out: Auto Schedule’s {free} free {table} this month are used.",
  sbTravelOutPlans: "Chrona couldn’t check your plan, so travel for this move isn’t worked out. Try again in a moment.",
  sbTravelUpLimitAt: "Chrona’s travel service is at its limit, so travel isn’t updated. Try again after {time}.",
  sbTravelUpLimit: "Chrona’s travel service is at its limit, so travel isn’t updated. Try again later.",
  sbTravelUpProvider: "Chrona’s travel service didn’t answer, so travel isn’t updated.",
  sbTravelUpUnreachable: "Chrona couldn’t be reached, so travel isn’t updated.",
  sbTravelUpNotSetUp: "Chrona couldn’t update travel.",
  sbTravelUpFree: "Travel isn’t updated: Auto Schedule’s {free} free {table} this month are used.",
  sbTravelUpPlans: "Chrona couldn’t check your plan, so travel isn’t updated. Try again in a moment.",
  sbTravelStarting: "Chrona’s travel service is still starting. Try again in a minute.",
  sbRunTravelOutside: "Chrona can’t work out travel for {count} places: they’re outside the regions it covers. Nothing was scheduled. To plan without travel, turn Plan travel off in Scheduler settings.",
  sbRunTravelOutsideOne: "Chrona can’t work out travel for 1 place: it’s outside the regions it covers. Nothing was scheduled. To plan without travel, turn Plan travel off in Scheduler settings.",
  sbRunTravelRegions: "These places are in more than one region ({regions}). Chrona works out travel inside one region at a time, so nothing was scheduled. Choose fewer {resources} or dates.",
  sbTravelOutsideNames: "Outside the regions: {names}",
  sbRegionNa: "USA and Canada",
  sbRegionEu: "Europe",
  sbRegionAu: "Australia",
  sbRegionNz: "New Zealand",
  sbTravelOutOutside: "Chrona can’t work out travel for this move: a place is outside the regions it covers. To plan without travel, turn Plan travel off in Scheduler settings.",
  sbTravelOutRegions: "Chrona can’t work out travel for this move: its places are in more than one region ({regions}). Check the places’ coordinates.",
  sbTravelUpOutside: "Travel isn’t updated: some places are outside the regions Chrona covers. To plan without travel, turn Plan travel off in Scheduler settings.",
  sbTravelUpRegions: "Travel isn’t updated: the places are in more than one region ({regions}). Check the places’ coordinates.",
  sbTravelReadOutside: "Chrona can’t work out travel here: some places are outside the regions it covers. To plan without travel, turn Plan travel off in Scheduler settings.",
  sbLeftOutOutsideMany: "Auto Schedule and travel leave out {count} {table}: their places are outside the regions Chrona covers.",
  sbLeftOutOutsideOne: "Auto Schedule and travel leave out 1 {record}: its place is outside the regions Chrona covers.",
  sbTravelReadRegions: "Chrona can’t work out travel here: places are in more than one region ({regions}). Check the places’ coordinates.",
  sbTravelAttribution: "Travel times © {name} contributors",
  sbManualTravelNoFit: "The travel before or after it doesn’t fit.",
  sbTravelReadFailed: "Travel for moves can’t be shown while you drag right now. Moves still work it out.",
  sbEffTitle: "Shift time use",
  sbEffService: "Service",
  sbEffTravel: "Travel",
  sbEffWaiting: "Waiting",
  sbEffBreaks: "Breaks",
  sbEffUnused: "Unused",
  sbEffPart: "{part}: {length} ({share})",
  sbMarkConflict: "Not allowed by your rules: {rule}",
  sbMarkUnderWay: "Under way, kept in place",
  sbTravelNoFitShort: "{time} · doesn’t fit",
  sbLegendUnderWay: "Under way",
  sbRuleMissingTag: "Missing a required tag",
  sbRuleTravelTooLong: "Travel to it is too long",
  sbRuleBreakOverlap: "Overlaps a break",
  sbRuleBreakDelayed: "Delays a break",
  sbBreak: "Break",
  sbBreakTimes: "{times} · {length}",
  sbBreakAt: "Break {times}",
  sbBreakCanMove: "Can move between {start} and {end}",
  sbBreakNoRoom: "No room for the {length} break between {start} and {end}. Move work out of this time, or run Auto Schedule.",
  sbBreakLateName: "Late break",
  sbBreakLate: "It should end by {end}, but pinned work fills that time.",
  sbBreakLateAt: "Late break, {times}. It should end by {end}, but pinned work fills that time.",
  sbBreakSkippedName: "Break skipped",
  sbBreakSkipped: "{work} ran into it.",
  sbBreakSkippedAt: "Break skipped, {times}. {work} ran into it.",
  sbDropNoBreakRoom: "Leaves no room for the break",
  sbRunBreaksNoRoom: "Days with no room for a break",
  sbRunBreaksNoRoomDay: "{name}, {date}",
  sbRulePinnedTime: "Moved off its pinned time",
  sbRulePinnedResource: "Pinned assignment changed",
  sbRunConflictsUnread: "Couldn’t be counted",
  sbApply: "Apply",
  sbApplying: "Applying…",
  sbApplyingOf: "Applying… {done} of {total}",
  sbApplyFailed: "The changes weren’t applied",
  sbApplyAgain: "Apply again",
  sbAppliedPart: "Applied in part",
  sbAppliedOf: "{done} of {total} applied",
  sbApplyNotApplied: "Not applied: {names}",
  sbApplyRest: "Apply the rest",
  sbApplyDropOne: "Drop {name} and apply the rest",
  sbApplyDropIt: "Drop it and apply the rest",
  sbAppliedMany: "{count} changes applied",
  sbAppliedOne: "1 change applied",
  sbAppliedUnassignedMany: "{count} {table} still unassigned",
  sbAppliedUnassignedOne: "1 {record} still unassigned",
  sbApplyAsking: "Checking the result…",
  sbApplyUnknownTitle: "The result isn’t known",
  sbMarkWarning: "With a warning",
  sbMarkNotAllowed: "Not allowed by your rules",
  sbMarkAgainstRules: "Against your rules",
  sbRunStepTravel: "Travel times",
  sbRunStepStarting: "Starting the solver",
  sbRunTravelNote: "Working out the travel between locations. The first run can take a few minutes.",
  sbRunTravelFillIncomplete: "Travel times for some locations are still being worked out. Run Auto Schedule again to continue.",
  sbRunTravelAllowanceAt: "Chrona’s travel service is at its limit, so nothing was scheduled. Try again after {time}.",
  sbRunTravelAllowance: "Chrona’s travel service is at its limit, so nothing was scheduled. Try again later.",
  sbRunTravelTooMany: "This run has {count} different locations, and Auto Schedule plans travel for at most {most}. Plan fewer days.",
  sbRunTravelServiceDown: "Chrona’s travel service didn’t answer, so nothing was scheduled. Try again in a minute.",
  sbRunTravelStoreDown: "Chrona couldn’t read its stored travel times, so nothing was scheduled. Try again in a few minutes.",
  sbRunTravelFailed: "Chrona couldn’t work out travel times, so nothing was scheduled. Contact Chrona support if this keeps happening.",
  sbRunAgain: "Run again",
  sbRunTravelRow: "Travel in this plan",
  sbRunTravelFromStart: "From the start location",
  sbRunTravelBetween: "Between stops",
  sbRunTravelHome: "Home",
  sbRunKilometres: "{distance} km",
  sbRunTimeDistance: "{time}, {distance}",
  sbRunNoRoad: "Unreachable by road",
  sbMarkNoRoad: "No road reaches this location",
  sbMarkNoRoadResource: "No road reaches where this {resource} starts or ends the day",
  sbCardTravelFrom: "Travel from the previous stop",
  sbRunNoRoadOfThese: "Of these, unreachable by road",
  ...englishCauseWords,
  sbMap: "Map",
  sbMapClose: "Close map",
  sbMapFit: "Fit",
  sbMapFitTip: "Fit the routes shown",
  sbMapExpand: "Expand map",
  sbMapRestore: "Restore map",
  sbMapPrevDay: "Previous day",
  sbMapNextDay: "Next day",
  sbMapDayPick: "Choose the map’s day",
  sbMapDayShow: "Show {date} on the map",
  sbMapDayRange: "The board shows {from} to {to}.",
  sbMapDayHint: "The day with the pin is on the map. Click a day to change it.",
  sbMapDayFirst: "The board starts on {date}",
  sbMapDayLast: "The board ends on {date}",
  sbMapWheelHint: "Click the map to zoom with the wheel.",
  sbMapZoomIn: "Zoom in",
  sbMapZoomOut: "Zoom out",
  sbMapResize: "Resize the map",
  sbMapTipStop: "Stop {number} of {count} · {work} · {times} · {resource}",
  sbMapStopOf: "Stop {number} of {count} · {resource}",
  sbMapTripFrom: "{travel} from stop {number}",
  sbMapTripFromStart: "{travel} from the start",
  sbMapTipStart: "{resource} · {stops}",
  sbMapTipStartTravel: "{resource} · {stops} · {travel} travel",
  sbMapStart: "Start",
  sbMapEnd: "End",
  sbMapStartEnd: "Start and end",
  sbMapFootRoutes: "{count} routes",
  sbMapFootRoute: "1 route",
  sbMapFootStops: "{count} stops",
  sbMapFootStop: "1 stop",
  sbMapFootUnscheduled: "{count} to schedule",
  sbMapFootNoLocation: "{count} without a location",
  sbMapToSchedule: "To schedule",
  sbMapNotOnMap: "{work} isn’t on the map, so {count} trips aren’t drawn.",
  sbMapNotOnMapOne: "{work} isn’t on the map, so 1 trip isn’t drawn.",
  sbMapNotOnMapAlone: "{work} isn’t on the map.",
  sbMapFootNoLine: "{count} trips without a line",
  sbMapFootNoLineOne: "1 trip without a line",
  sbMapDrawing: "Drawing routes…",
  sbMapNoAccount: "Connect this scheduler to Chrona to see routes on roads.",
  sbMapNotConnected: "Not connected to Chrona",
  sbMapNotConnectedDetail: "Ask an administrator to connect this scheduler to Chrona in Scheduler settings. The board works without the map.",
  sbMapMixed: "{resource}’s route crosses regions ({regions}), so it isn’t drawn.",
  sbMapNoRoad: "No road joins {resource}’s stops in this order, so the route isn’t drawn.",
  sbMapRoadsFailed: "Roads for {count} routes couldn’t be drawn. The stops are numbered in order.",
  sbMapRoadsFailedOne: "Roads for 1 route couldn’t be drawn. The stops are numbered in order.",
  sbMapRoadsBusy: "The map is busy, so some routes aren’t drawn yet. Try again in a minute.",
  sbMapRoadsStarting: "Chrona’s travel service is still starting, so some routes aren’t drawn yet. Try again in a moment.",
  sbMapRoadsLimit: "Chrona’s travel service is at its limit, so some routes aren’t drawn. Try again after {time}.",
  sbMapRoadsLimitSoon: "Chrona’s travel service is at its limit, so some routes aren’t drawn. Try again later.",
  sbMapRoadsUnreadable: "The roads for {count} routes came back unreadable, so they aren’t drawn.",
  sbMapRoadsUnreadableOne: "The roads for 1 route came back unreadable, so it isn’t drawn.",
  sbMapRoadsSlow: "The roads for {count} routes took too long to arrive. The stops are numbered in order.",
  sbMapRoadsSlowOne: "The roads for 1 route took too long to arrive. The stops are numbered in order.",
  sbMapTipLeg: "Stop {from} to stop {to} · {resource}",
  sbMapTipLegStart: "Start to stop {to} · {resource}",
  sbMapTipLegEnd: "Stop {from} to end · {resource}",
  sbMapShowIt: "Show it",
  sbMapLoading: "Loading the map…",
  sbMapEmpty: "Nothing to show on {date}",
  sbMapEmptyDetail: "Nothing with a location is scheduled or waiting on this day.",
  sbMapOutside: "Routes aren’t drawn here: the places are outside the regions Chrona covers.",
  sbMapUnreachable: "The map can’t be reached",
  sbMapUnreachableDetail: "Check your connection, then try again. The board works without the map.",
  sbMapBlocked: "Your organization blocks the map’s address. Ask an administrator to allow {host} in Power Platform.",
  sbMapAllRoutes: "All routes",
  sbMapRoutesPicker: "Routes shown",
  sbMapRoutesFind: "Find a name",
  sbMapRoutesNoMatch: "No name matches.",
  sbMapRoutesSeveral: "Ctrl+click a name or a route to keep several.",
  sbMapRoutesSeveralMac: "Cmd+click a name or a route to keep several.",
  sbMapClearFocus: "Show all routes",
  sbMapNoStopsOn: "No stops on {date}",
  sbMapFocusEmpty: "{resource} has no stops on {date}",
  sbMapOnlyRoute: "Only this route",
  sbMapOnlyRoutes: "Only these routes",
  sbMapOnlyRouteNeeds: "Pick a route first.",
  sbMapHidden: "{count} routes hidden",
  sbMapHiddenOne: "1 route hidden",
  sbMapMenuFocus: "Focus on this route",
  sbMapMenuFit: "Fit this route",
  sbMapFootOtherDays: "{count} on other days",
  sbMapOtherDaysTip: "Dated to another day: on that day’s map.",
  sbMapKeys: "Press Enter to step through the stops, Escape to leave them.",
  sbMapOnMap: "On the map",
  sbMapBefore: "Before",
  sbMapProposed: "Proposed",
  sbMapBoth: "Both",
  sbMapShowPicker: "Routes in review",
  sbMapMovedTo: "to {resource}",
  sbMapMovedToDay: "to {resource}, {date}",
  sbMapMovedFrom: "from {resource}",
  sbMapMovedFromDay: "from {resource}, {date}",
  sbMapBeforeTip: "Before · {what}",
  sbMapCompare: "Travel before and proposed",
  sbMapCompareSide: "{travel} · {stops}",
  sbMapNotWorkedOut: "Not worked out",
  sbMapBeforeUnknown: "No comparison: travel before the run wasn’t worked out. Update travel before the next run.",
  sbMapProposedUnknown: "No comparison: the proposed travel isn’t all worked out.",
  sbMapSameTravel: "The same travel time",
  sbMapLess: "{time} and {distance} less travel",
  sbMapMore: "{time} and {distance} more travel",
  sbMapLessTime: "{time} less travel",
  sbMapMoreTime: "{time} more travel",
  sbMapComparePick: "Pick a route to see it before the run.",
  sbMapNoCompareTrip: "No comparison: the trip to {work} isn’t worked out.",
  sbMapNoCompareTrips: "No comparison: {count} trips aren’t worked out.",
  sbMapNewRoute: "New route: {travel}",
  sbMapAttribution: "© {name} contributors",
};

/** OpenStreetMap's name, the same in every language (the credit's link text), and its copyright page. */
export const OPEN_STREET_MAP = "OpenStreetMap";
export const OPEN_STREET_MAP_COPYRIGHT = "https://www.openstreetmap.org/copyright";

export const BOARD_WORD_KEYS = Object.keys(englishBoardWords) as readonly (keyof BoardWords)[];

/** The languages the control ships a resx for; unit/strings.spec.ts holds this list to the files. */
export const SHIPPED_LANGUAGES: readonly number[] = [1031, 1033, 1036, 1040, 1043, 1046, 2070, 3082];

type ResourceReader = { getString?: (id: string) => string } | undefined;

function lookup(resources: ResourceReader, key: string): string | undefined {
  const value = resources?.getString?.(key);
  // A host with no text for a key echoes the key or answers nothing.
  return typeof value === "string" && value.trim() && value !== key ? value : undefined;
}

/**
 * The control's host sentences for a user. A language Chrona ships is read from its resx, and every key must have a
 * text: a key the resources do not hold is never replaced by English, the control throws and names it (a broken
 * install, since the build refuses a resx that lacks a key). A language Chrona does not ship reads English, the
 * product's language for it on every surface.
 */
export function boardWordsFor(context: unknown, languageId: number): BoardWords {
  if (!SHIPPED_LANGUAGES.includes(languageId)) {
    return englishBoardWords;
  }
  const resources = (context as { resources?: ResourceReader }).resources;
  const words: Record<string, string> = {};
  const missing: string[] = [];
  for (const key of BOARD_WORD_KEYS) {
    const value = lookup(resources, key);
    if (value === undefined) {
      missing.push(key);
    } else {
      words[key] = value;
    }
  }
  if (missing.length > 0) {
    throw new Error(`Chrona Scheduler board: the control's string resources hold no text for ${missing.join(", ")}.`);
  }
  return words as unknown as BoardWords;
}

/**
 * The board package's strings from the resx, as the scheduler control feeds them: the keys the resources hold. A user
 * of a language Chrona does not ship gets the package's English.
 */
export function surfaceStringsFor(context: unknown, languageId: number): Partial<SchedulerStrings> {
  if (!SHIPPED_LANGUAGES.includes(languageId)) {
    return {};
  }
  const resources = (context as { resources?: ResourceReader }).resources;
  const found: Record<string, string> = {};
  for (const key of Object.keys(defaultSchedulerStrings)) {
    const value = lookup(resources, key);
    if (value !== undefined) {
      found[key] = value;
    }
  }
  return found as Partial<SchedulerStrings>;
}

/** A sentence with its values put in. A value is never read as a placeholder: each name is replaced once, in the template. */
export function fill(template: string, values: Readonly<Record<string, string>>): string {
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => values[name] ?? whole);
}

/**
 * A name inside a sentence (a table's own name, a field's): in lower case except where the language keeps its nouns'
 * capitals (German), as the setup page writes it (packages/data-wrangler, namesOf).
 */
export function tableInSentence(displayCollectionName: string, languageId: number, locale: string | undefined): string {
  return languageId === 1031 ? displayCollectionName : displayCollectionName.toLocaleLowerCase(locale);
}

/**
 * The sentences that say what a row or a work record is called (Matt 2026-12-10: "we need to use the name for the
 * resource - Technician, Estimator whatever, same for teh work thing - "Workorder, Job, Task" etc"; the rest is
 * agent design, not ruled). {resource} and {Resource} are the resource table's name for one record, {resources} its
 * plural name, {record} and {Record} the work table's name for one record: lower case inside a sentence
 * (tableInSentence), as the customer wrote it with the capital. Each language words them so the name needs no article,
 * gender or case ending.
 */
export const NAMED_WORD_KEYS = [
  "sbChangedResource",
  "sbDropKeepsTime",
  "sbDropNotReady",
  "sbDropTerritoryNamed",
  "sbDropUnreadResource",
  "sbDropUnreadWork",
  "sbGridTimeTry",
  "sbManualResourceGone",
  "sbMarkNoRoadResource",
  "sbRuleExcluded",
  "sbRuleTerritory",
  "sbRunTravelRegions",
  "sbSaveOtherSave",
] as const satisfies readonly (keyof BoardWords)[];

/**
 * The board's words with the two tables' own names in the sentences that name them (NAMED_WORD_KEYS), once for every
 * place that says them. A table with no name in the user's language, and a board whose read has not answered yet, is
 * said with the control's own word (Resource, Resources, Work item), as the plural names are (runNames). Every other
 * placeholder stays for the place that fills it.
 */
export function namedWords(words: BoardWords, names: { readonly resource?: string; readonly resources?: string; readonly workItem?: string }, inText: (name: string) => string): BoardWords {
  const resource = names.resource ?? words.sbRunResource;
  const resources = names.resources ?? words.sbRunResources;
  const record = names.workItem ?? words.sbRunWorkItem;
  const values = { Record: record, Resource: resource, Resources: resources, record: inText(record), resource: inText(resource), resources: inText(resources) };
  const named: Record<string, string> = {};
  for (const key of NAMED_WORD_KEYS) {
    named[key] = fill(words[key], values);
  }
  return { ...words, ...named };
}
