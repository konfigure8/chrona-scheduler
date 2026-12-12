import * as React from "react";
import { Button, Portal, Switch } from "@fluentui/react-components";
import {
  ChevronDown20Regular,
  ChevronUp20Regular,
  Eye20Regular,
  Heart16Regular,
  PanelRightExpand20Regular,
  ShieldCheckmark16Regular,
  Shifts16Regular,
  ErrorCircle16Regular,
  Warning16Regular,
} from "@fluentui/react-icons";

import { AgendaView } from "./AgendaView";
import {
  ChronaRoster,
  rosterDayWidthPx,
  rosterPeopleWidthPx,
} from "./ChronaRoster";
import { ChronaTimeline, type TimelineChange } from "./ChronaTimeline";
import { ConversionDialog } from "./ConversionDialog";
import type { SolveCapability } from "./capabilities";
import { formatCapabilityList } from "./capabilityText";
import { groupSetNames } from "./groupSets";
import { drawnRangeTarget } from "./resourceGrouping";
import { ContextMenu, type ContextMenuItem, dressMenuItem, EVENT_MENU_ACTIONS, type EventMenuAction, type EventMenuDress } from "./ContextMenu";
import type { RowDecoration } from "./decorations";
import { dateNamesFrom, formatDateLabel, formatDayTimeLabel } from "./dateNames";
import { planUsageUrl, type EntitlementDisplay } from "./entitlement";
import { DragProvider, useDragController } from "./dragContext";
import { useKeptSame, useLatestHandler, useSlotAnswer } from "./steadyBoard";
import {
  BoardExtensionProvider,
  BoardViewActionsProvider,
  useBoardExtension,
  type BoardExtension,
  type BoardState,
  type BoardViewActions,
} from "./extension";
import { menuSubject, scrollIntoSight, scrollToDay } from "./viewActions";
import { BoardEventDialog, type DraftEventInput } from "./EventDialog";
import { EventHoverCard, hoverCardKey, hoverEntriesLink, ResourceHoverCard, type HoverAnchorRect, type HoverCardGrows, type ResourceCard } from "./EventHoverCard";
import { HoverWaits } from "./hoverWaits";
import { ownTargetCell, PencilButton, pencilPlace, type PencilPlace, type RecordPencil } from "./RecordPencil";

/**
 * The free width at the right end of a bar, past what it shows (its name, its marks, its times): what the pencil may
 * take without covering any of it. Undefined for a side-list item, whose first line makes room for the pencil itself
 * (styles.css), and for an element that is no button.
 */
function roomAtEnd(element: HTMLElement): number | undefined {
  if (element.tagName !== "BUTTON" || element.classList.contains("chrona-sched__unscheduled-item")) {
    return undefined;
  }
  const box = element.getBoundingClientRect();
  let end = box.left;
  for (const child of Array.from(element.children)) {
    const rect = child.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      end = Math.max(end, rect.right);
    }
  }
  return box.right - end;
}
import { buildRosterDays, rosterCellTarget, type RosterCell } from "./rosterLayout";
import { BoardLookProvider, DialogLayer, type BoardLook } from "./dialogLayer";
import { FullScreenProvider, useFullScreen, useFullScreenRoot } from "./fullScreen";
import {
  GroupActionDialog,
  type GroupActionKind,
} from "./GroupActionDialog";
import {
  isDeleteLocked,
  isPinned,
  isTimeLocked,
  showsPin,
} from "./locks";
import { MonthView } from "./MonthView";
import {
  dayOfPeriod,
  periodBoundariesInRange,
  periodContaining,
  stepPeriod,
  type SchedulerPeriodConfig,
} from "./periods";
import {
  applyProposalChanges,
  diffProposal,
  isGhostEvent,
  isOpenRequired,
  logUncountedMustBreak,
  mustRowMatches,
  openOnCallAfter,
  openShiftsAfter,
  previewProposal,
  proposalDoubleBookings,
  proposalMustReport,
  withoutApproved,
  proposalMustRules,
  proposalScore,
  reviewMustWord,
  type AppliedOutcome,
  type MustRow,
  type ProposalChange,
  type ProposalDoubleBooking,
  type ProposalPreviewOptions,
  type ScheduleProposal,
  type ResumeRunDisplay,
  type SolveProgress,
  type SolveQuotaDisplay,
  type SolveState,
} from "./solve";
import { ProposalPanel, type ProposalDrillDown } from "./ProposalPanel";
import { leftOpenNotes, mustRowLabel, ProposalScorecard, ScoreTile } from "./ProposalScorecard";
import { drillDownEntries, personFixCounts, proposalReasons } from "./proposalReasons";
import { isMustRule, mustBreachTotal, type ScheduleRuleMatch } from "./schedulingContract";
import { WhyNotGroup } from "./WhyNotGroup";
import { rosterVersionOf, whyNotAction, type WhyNotAction } from "./whyNot";
import { useElapsedSeconds } from "./SolveProgress";
import {
  ChipMotion,
  LiveNumberTile,
  REPLAY_FIRST_LANDING_MS,
  REPLAY_MS,
  SolveProgressPanel,
  useLiveChartPoints,
  useLiveRedraw,
  usePrefersReducedMotion,
} from "./liveSolve";
import { SchedulerLegend } from "./SchedulerLegend";
import { SchedulerToolbar } from "./SchedulerToolbar";
import { colorSchemeOf, themeToCssVariables, type SchedulerTheme } from "./theme";
import { BoardLocaleProvider } from "./boardLocale";
import {
  SchedulerStringsProvider,
  formatString,
  useSchedulerStrings,
  type SchedulerStrings,
} from "./strings";
import {
  UnscheduledPanel,
  type UnscheduledFilter,
} from "./UnscheduledPanel";
import { DayColumnsView, TopDownView } from "./VerticalViews";
import type { HourFormat } from "./timeAxis";
import { allowVerdict, boardEditing, hoverCardKeeps, itemOpensRecord, resourceOpens, type DragResult, type OnDragAim, type ValidateChange } from "./interactions";
import type { OnRowsInView } from "./rowVirtualization";
import { type RowsFollow, useRowsFollow } from "./rowsFollow";
import { ResourceOpenProvider } from "./resourceOpen";
import type { RulePolicy } from "./scheduleRules";
import {
  drawsOneDay,
  resolveTimeScaleOptions,
  type SchedulerTimeScale,
  type StatusColorRule,
} from "./viewConfig";
import type { TagColorMap } from "./tagColors";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  SchedulerViewKind,
  TimelineConfig,
  TimeWindow,
} from "./types";

/** A host's note about its data (SchedulerSurfaceProps.dataNotice): "error" for a read that failed, else "info". */
export interface DataNotice {
  readonly level: "error" | "info";
  readonly text: string;
}

export interface SchedulerSurfaceProps {
  /** Maker lock: false hides the user-facing time-scale menu. */
  readonly allowUserTimeScale?: boolean;
  /**
   * Navigation anchor date. Providing it together with onAnchorChange and
   * onIntervalChange renders the package toolbar (New event, Today,
   * arrows, date picker, range label, and the Day/Week/Month interval
   * switcher). The representation is maker configuration via `view`.
   */
  readonly anchor?: Date;
  /** Announced politely to screen readers when it changes (e.g. "Shift moved"). */
  readonly announcement?: string;
  /**
   * The host's latest notice, as the app's notification bar shows it;
   * a new id is a new notice. The board shows it itself only while
   * it is full screen, where the page and its bar are hidden.
   */
  readonly notice?: {
    readonly id: number;
    readonly level: "error" | "info" | "success" | "warning";
    readonly text: string;
  };
  /**
   * Maker period grid (unit + anchor). Present = the period chip,
   * stepping, and canvas boundary marks render; absent = no period
   * concept on screen.
   */
  readonly periodConfig?: SchedulerPeriodConfig;
  /** Opens the maker's settings for this board; the host shows it only to users who can change them. */
  readonly onOpenSettings?: () => void;
  /** Undo/redo for the toolbar buttons; keyboard stays host-side. */
  readonly undoRedo?: {
    readonly canRedo: boolean;
    readonly canUndo: boolean;
    readonly onRedo: () => void;
    readonly onUndo: () => void;
  };
  /** A scenario package's toolbar items, dialogs and row content. */
  readonly extension?: BoardExtension;
  /** Active constraint tiers the host's mapping resolved (F22
   * deliverable 2). Rendered as "Optimizing with: ..." beside the
   * solve entry and drives the conversion dialog's claim. Absent =
   * the dialog computes presence-based tiers from its own data. */
  readonly solveCapabilities?: readonly SolveCapability[];
  /** Server-reported free-tier allowance; display-only (F19). Absent
   * = no quota to show (paid/unlimited or not connected). */
  readonly solveQuota?: SolveQuotaDisplay;
  /** F27: the entitlement's state beside the solve entry - a warning chip
   * for paused (with Retry) or grace, a warning bar for lapsed, and the
   * standing Plan and usage link. The usage count stays in the portal
   * (Matt 2026-10-17). Display only; the host withdraws Optimize and
   * Generate itself from the claims. */
  readonly entitlement?: EntitlementDisplay;
  /** F26: resume-or-discard prompt for a run the session reported. */
  readonly resumeRun?: ResumeRunDisplay;
  /** A host-side note about the data, as a line above the grid: "info" (a row cap reached, for instance) is the
   * calm status line; "error" (a read that failed, AGENTS.md 0.1) is the danger notice with its icon, announced at once. */
  readonly dataNotice?: DataNotice;
  /** A host-side warning about the board's settings that stays until the maker fixes them (a scheduler with no time
   * zone, for instance): the warning notice with its icon, as a line above the grid, with a Scheduler settings button
   * when the viewer can open them (onOpenSettings). */
  readonly settingsWarning?: string;
  readonly solveState?: SolveState;
  /**
   * A solver answer to review (F31): the board previews it, the
   * planner drops what they disagree with, Apply hands the kept
   * changes to the host. Editing is off while it is open.
   */
  readonly proposal?: ScheduleProposal;
  /**
   * F41 Live solve: the host's colour for a shift as the run moves it, by the maker's
   * "Color by", so a live chip already has the colour Apply leaves it. Absent = none.
   */
  readonly eventColor?: (event: SchedulerUiEvent) => string | undefined;
  /**
   * Changes whose data changed after the solver ran (F31 rework): the
   * host checks when the answer lands and before Apply writes, and
   * names each reason, by the change's current event id. Apply
   * leaves them out.
   */
  readonly proposalOutOfDate?: ReadonlyMap<string, string>;
  /**
   * The maker's overlap setting, for the double booking a dropped
   * change can cause (F31 rework). Absent = "warn".
   */
  readonly proposalOverlapPolicy?: RulePolicy;
  readonly onRequestSolve?: () => void;
  /** Why Optimize cannot run here, such as a period that has passed. */
  readonly solveUnavailableReason?: string;
  /** Cancel (F41 Live solve): ends a running solve and keeps nothing. Renders Cancel while solving. */
  readonly onCancelSolve?: () => void;
  /** Stop and review (F41 Live solve): ends a running solve; the board reviews the best roster found so far. */
  readonly onStopSolve?: () => void;
  /**
   * The kept changes to write, none dropped or withheld, and what Apply
   * leaves in the period as the review counts it; the host clears the
   * proposal.
   */
  readonly onPublishProposal?: (
    changes: readonly ProposalChange[],
    outcome: AppliedOutcome,
  ) => void;
  readonly onDiscardProposal?: () => void;
  readonly config: TimelineConfig;
  /** Extra host/scenario context-menu items appended to the built-ins. */
  readonly contextMenuItems?: (
    event: SchedulerUiEvent,
  ) => readonly ContextMenuItem[];
  /** Selectable tags for the create and edit dialogs (host-supplied). */
  readonly availableTags?: readonly string[];
  /** "single" makes the dialog chips a one-of choice (a role). */
  readonly tagMode?: "single" | "multiple";
  readonly decorations?: readonly RowDecoration[];
  readonly editable?: boolean;
  /**
   * With editable false: why the host locked the board, in its notice's own sentence (a read that failed, Matt
   * 2026-11-16 "Yes, both boards"). The board hands it to its extension (BoardState.lockReason), whose actions wait
   * with it rather than as a proposal under review.
   */
  readonly lockReason?: string;
  readonly events: readonly SchedulerUiEvent[];
  /** The board's hour format for every time it writes, as the host resolves it (resolveHourFormat). */
  readonly hourFormat: HourFormat;
  /**
   * Hour of day time-axis views open scrolled to (e.g. the working-day
   * start), re-applied on navigation. Defaults to just before the
   * earliest visible event.
   */
  readonly initialScrollHour?: number;
  /**
   * The moment the timeline opens scrolled to when it is in the dates shown (ChronaTimelineProps.initialScrollDate).
   * Absent = the working-day rule on the first day shown, as before.
   */
  readonly initialScrollDate?: Date;
  /** Active time interval driving the window span and navigation step. */
  readonly interval?: SchedulerTimeScale;
  /** Intervals offered by the toolbar switcher. */
  readonly intervals?: readonly SchedulerTimeScale[];
  /** Finest slot granularity the maker permits (e.g. 15 forbids 5/6/10). */
  readonly minSlotMinutes?: number;
  /** Span in days used when the "daySpan" interval is active. */
  readonly navigationStepDays?: number;
  readonly now?: Date;
  readonly onAnchorChange?: (next: Date) => void;
  /**
   * Previous and Next step here instead of by the interval: the host
   * steps by the roster period its Roster grid shows.
   */
  readonly onStep?: (direction: -1 | 1) => void;
  /**
   * The week's first day, 0 Sunday to 6 Saturday, for the month grid
   * and the date picker; the host builds its week windows with it.
   * Default Monday.
   */
  readonly weekStartsOn?: number;
  /** A confirmed create-dialog save; the host materializes the item. */
  /** A host that must wait before it saves returns whether it saved; the dialog waits. */
  readonly onCreateEvent?: (draft: DraftEventInput) => void | Promise<boolean>;
  /**
   * The resource id the host gives rows without an assignee. New event
   * drafts against it when no resource lane exists, so a calendar layout
   * (no Resource bound) and a lane layout before its first rows can both
   * create.
   */
  readonly unassignedResourceId?: string;
  readonly onDeleteEvent?: (event: SchedulerUiEvent) => void;
  /** Group delete in one host transaction; falls back to onDeleteEvent. */
  readonly onDeleteEvents?: (events: readonly SchedulerUiEvent[]) => void;
  readonly onDuplicateEvent?: (event: SchedulerUiEvent) => void;
  /** Group duplicate (ctrl+V of a multi-copy) in one host transaction. */
  readonly onDuplicateEvents?: (events: readonly SchedulerUiEvent[]) => void;
  readonly onEventChange?: (change: TimelineChange) => void;
  /** Edit-dialog skill changes; the host persists them. */
  readonly onRequiredTagsChange?: (
    event: SchedulerUiEvent,
    tags: readonly string[],
  ) => void;
  /** Group move in one host transaction; falls back to onEventChange. */
  readonly onEventsChange?: (changes: readonly TimelineChange[]) => void;
  readonly onEventClick?: (event: SchedulerUiEvent) => void;
  /**
   * True = a board that is not editable still takes a click on a bar as a pick: the timeline selects it
   * (onSelectionChange), and the timeline and the top-down layout report it (onEventClick), as on a board that can be
   * edited; nothing can be dragged. For a host whose own actions work on the picked item while the board is read-only
   * (a plan in review on a scheduler's record). Absent = a read-only board's bars take no click, as before.
   */
  readonly pickReadOnly?: boolean;
  /**
   * Why a read-only board takes no drag, for a host that says it (a plan in review on a scheduler's record): each bar
   * of the timeline and the top-down layout carries it as its title and shows the not-allowed cursor. Absent = the
   * bars carry no title, as before.
   */
  readonly readOnlyNote?: string;
  /**
   * How the host dresses a work item's menu: a Fluent icon for each action, and the actions that start a group of
   * their own (ContextMenu.tsx, EventMenuDress). Absent = the menu is exactly as before.
   */
  readonly eventMenu?: EventMenuDress;
  readonly onOpenEvent?: (event: SchedulerUiEvent) => void;
  /** F28: the host opens the record's own form (the platform's open-item
   * method); rendered as "Open record" ahead of Chrona's own Open. */
  readonly onOpenRecord?: (event: SchedulerUiEvent) => void;
  /**
   * With onOpenRecord: a double-click on an item, and Enter on a focused one, open the record's own form instead of
   * the board's dialog (the board on a scheduler's record, Matt 2026-11-17). The menu keeps both. Absent = the
   * board's dialog, as before.
   */
  readonly openRecordOnDoubleClick?: boolean;
  /**
   * The host opens a resource's own record. With it, a double-click on a resource's name, and Enter on the focused
   * name, open the record; the name takes focus. Absent = a name is no control, as before.
   */
  readonly onOpenResource?: (resource: SchedulerResource) => void;
  /**
   * The host's open work (unscheduledEvents, undatedEvents) shows in every layout: the top-down layout draws an open
   * column first, named as the roster's open row and held by unassignedResourceId, and the roster keeps the side
   * list. Absent = the top-down layout has no open column and the roster no side list, as before.
   */
  readonly openWorkInEveryLayout?: boolean;
  /**
   * The host's open work (unscheduledEvents, undatedEvents) shows in the side list alone, in every layout: the
   * timeline and the roster draw no open row, the top-down layout no open column, and each layout keeps the side
   * list. Absent = each layout draws its open work as before.
   */
  readonly openWorkInSideListOnly?: boolean;
  /**
   * An item with no date yet, in the side list, gets the hover card every other item gets; its Times row says it has
   * no date. Absent = such an item has no hover card, as before.
   */
  readonly hoverUndated?: boolean;
  /**
   * True = an item of the side list that carries a colour (SchedulerUiEvent.color) is filled with it, as its bar on
   * the board is. Absent = the side list fills no item, as before.
   */
  readonly colorOpenWork?: boolean;
  /**
   * A pencil that opens a record (Matt 2026-11-17). With it, the resource's name cell, the bar or the side-list item
   * the pointer is over or the focus is on shows a pencil in its top right corner: a click opens the resource's record
   * (onOpenResource) or the item's (onOpenRecord). On an item too narrow for it, the pencil is in the item's hover
   * card. Absent = no pencil, and the board draws and listens as before.
   */
  readonly recordPencil?: RecordPencil;
  /**
   * A hover card for a resource, on its name cell in every layout: the frame and the style of an item's hover card,
   * with the resource's name and what the host says here. It holds no pencil: the name cell always has one.
   * Undefined for a resource = no card for it. Absent = a resource has no hover card, as before.
   */
  readonly resourceCard?: (resource: SchedulerResource) => ResourceCard | undefined;
  /**
   * The hover card also shows for the item or the resource the keyboard's focus is on, and leaves with the focus.
   * A card that holds a button comes straight after its item in the Tab order (hoverCardKey): Tab on the item goes
   * to the card's first button, Shift+Tab there goes back, Esc closes the card and gives the focus back to the item,
   * and the card stays while the focus is inside it. A button of the card pressed by the keyboard gives the focus
   * back to the item. Absent = the card follows the pointer alone, as before.
   */
  readonly hoverOnFocus?: boolean;
  /**
   * How an item's hover card is drawn: "sections" = as a resource's card is, with a tinted head, the mark as a
   * message bar and each row under its icon and heading. Such a card is never cut off at the board's edge: where it
   * fits neither above nor below its item it stands beside it, and scrolls inside itself where it is taller than the
   * board. Absent = the card as before.
   */
  readonly cardDesign?: "sections";
  /**
   * A heading for the side list's items that have a date, with their count (UnscheduledPanelProps.datedTitle).
   * Absent = they have the heading they had before.
   */
  readonly unscheduledDatedTitle?: string;
  /**
   * A host's own words for an item with no date yet, such as "Not scheduled": the side list's heading and line for
   * such items (UnscheduledPanelProps.undatedText) and the hover card's Times row (hoverUndated). Absent = "No date".
   */
  readonly unscheduledUndatedText?: string;
  /**
   * The host's own words for a length under an hour, such as "{minutes} min", in the side list and the hover card.
   * Absent = such a length is written with its hours, "0 h 45 min", as before.
   */
  readonly minutesLength?: string;
  /**
   * The timeline names the neighbouring day at each edge of its day strip where more days lie beyond it
   * (ChronaTimelineProps.edgeDays). Absent = the strip names the days in view alone, as before.
   */
  readonly timelineEdgeDays?: boolean;
  /**
   * A bar of the timeline shows its times whole or not at all (ChronaTimelineProps.wholeBarTimes). Absent = a bar too
   * narrow for its times cuts them at its edge, as before.
   */
  readonly wholeBarTimes?: boolean;
  /**
   * A drop preview's label on the timeline sits in free space, never over a bar of its lane
   * (ChronaTimelineProps.previewLabelInFreeSpace), and top-down's floats beside its column, whole
   * (TopDownViewProps.previewLabelInFreeSpace). Absent = the timeline's goes on the side away from the nearer edge and
   * top-down's sits inside the preview, as before.
   */
  readonly previewLabelInFreeSpace?: boolean;
  /**
   * The Roster layout takes a drop from the work list, with the timeline's checks, mark, reason and save
   * (ChronaRosterProps.takesWorkListDrops). Absent = it takes none, as before.
   */
  readonly rosterTakesWorkListDrops?: boolean;
  /**
   * The board's day start, in minutes from midnight (a host's working day's start): with rosterTakesWorkListDrops, the
   * Roster grid's start time dialog looks for the time it opens with from there (gridTime.ts, fitsOfDay). Absent =
   * from midnight.
   */
  readonly dayStartMinutes?: number;
  /**
   * A click on a dated side-list item scrolls the timeline to its start with one labelled column at the zoom in view
   * before it, never before the window's start (ChronaTimelineProps.scrollLeadsIn). Absent = 48 px, as before.
   */
  readonly listClickLeadsIn?: boolean;
  /**
   * As a dated side-list item's drag starts, the timeline scrolls its start into view with listClickLeadsIn's lead-in
   * when it lies outside what is seen (ChronaTimelineProps.revealsListDrag). Absent = the view stays put, as before.
   */
  readonly timelineRevealsListDrag?: boolean;
  /**
   * A side-list card's long title wraps clear of its length, which stays whole on its line (ui-gate round 5, finding 2:
   * German titles ran into it). Absent = the card's head as before.
   */
  readonly listCardsWrapTitle?: boolean;
  /**
   * True = a selected item (selectedEventIds) shows the selection ring a selected bar of the timeline has wherever it
   * is drawn: a chip of the Roster grid, an item of the Top-down layout, an item of the side list. For a host whose
   * items are selected from elsewhere, such as a map beside the view. Absent = only the timeline's bars show a
   * selection, as before.
   */
  readonly selectionShowsEverywhere?: boolean;
  /**
   * True = no hover card opens while a mouse button is held, so none covers a drop target in any view mode (a cell's
   * drag in the roster, top-down and month views is not the timeline's drag session); pressing outside a card closes
   * the card that is open or waiting. Absent = only the timeline's drag session holds hover cards back, as before.
   */
  readonly noHoverWhilePressed?: boolean;
  /**
   * Spans the top-down view draws in each resource's column under its work, as the timeline draws `decorations` on a
   * row: a host passes what a drag shades (non-working time, the resources that can't take the work). Absent = the
   * top-down view draws none, as before.
   */
  readonly topDownDecorations?: readonly RowDecoration[];
  /** F28: host menu items that arrive later (the app's own record
   * commands); appended to the open menu when they resolve. */
  readonly loadContextMenuItems?: (
    event: SchedulerUiEvent,
  ) => Promise<readonly ContextMenuItem[]>;
  /** Pin/unpin toggle; a pin protects an assignment from every change. */
  readonly onTogglePin?: (event: SchedulerUiEvent) => void;
  /** Group pin/unpin in one host transaction; falls back to onTogglePin. */
  readonly onSetPinned?: (
    events: readonly SchedulerUiEvent[],
    pinned: boolean,
  ) => void;
  readonly onIntervalChange?: (interval: SchedulerTimeScale) => void;
  /** Selection is a set: click replaces, ctrl toggles, shift extends. */
  readonly onSelectionChange?: (ids: readonly string[]) => void;
  /** Renders the resource-column splitter; the host persists the width. */
  readonly onResourceColumnWidthChange?: (width: number) => void;
  /**
   * Teams-style time-scale change (user picked a granularity). Providing
   * it renders the toolbar menu; the host owns and persists the value.
   */
  readonly onSlotMinutesChange?: (minutes: number) => void;
  /** Renders the All / In view panel filter; the host persists the choice. */
  readonly onUnscheduledFilterChange?: (filter: UnscheduledFilter) => void;
  /** Renders the unscheduled-panel splitter; the host persists the width. */
  readonly onUnscheduledPanelWidthChange?: (width: number) => void;
  /** Enables ctrl+wheel zoom on the timeline; the host owns pxPerHour. */
  readonly onZoomChange?: (pxPerHour: number) => void;
  /**
   * Standalone conversion surface (F22): the quiet Optimize entry and
   * its explainer. The entry renders whenever this prop is present
   * and no real solve is offered; `hidden` is honored ONLY when
   * `connected` is true - the ratified price of the free control.
   */
  readonly conversionSurface?: {
    readonly connected: boolean;
    readonly hidden?: boolean;
    readonly onConnect?: () => void;
    readonly onLearnMore?: () => void;
    /** F26: "Open Chrona account" link in the dialog; absent = no link. */
    readonly portalUrl?: string;
  };
  /** Ordered grouping-set names; [] = flat. Omitted: first set. */
  readonly groupBy?: readonly string[];
  /** The review's scorecard is open (default true); the host remembers the person's choice. */
  readonly scorecardVisible?: boolean;
  /** The scorecard's chevron folded or opened it. */
  readonly onScorecardVisibleChange?: (visible: boolean) => void;
  /** Sends a scheduled event back to the unscheduled list. */
  readonly onUnscheduleEvent?: (event: SchedulerUiEvent) => void;
  /** Deterministic "today" for the toolbar; defaults to the real clock. */
  readonly today?: Date;
  readonly resources: readonly SchedulerResource[];
  readonly selectedEventIds?: readonly string[];
  /** Renders the shading legend under the view. Defaults to on. */
  readonly showLegend?: boolean;
  readonly showWeekends?: boolean;
  /**
   * Requested time scale (maker default overlaid with the stored user
   * preference). Clamped per representation/interval at render time;
   * the requested value itself is never rewritten.
   */
  readonly slotMinutes?: number;
  readonly statusColorRules?: readonly StatusColorRule[];
  /** Maker-configured colors for skill/tag pills, keyed by exact tag. */
  readonly tagColors?: TagColorMap;
  /**
   * The colour a lane group's shifts take while the maker colours by group: a swatch before
   * the group's name says which colour is which. Absent, or undefined for a group = no swatch.
   */
  readonly groupColor?: (group: string) => string | undefined;
  /** Resource column width in px (user preference over the maker default). */
  readonly resourceColumnWidth?: number;
  /** Unscheduled panel width in px (user preference over the maker default). */
  readonly unscheduledPanelWidth?: number;
  /**
   * Label overrides merged over the English defaults. The PCF adapter
   * feeds resx resources here in Phase F; components read via context.
   */
  readonly strings?: Partial<SchedulerStrings>;
  /**
   * The user's locale for numbers (hours, counts), as a BCP 47 tag: the
   * host reads it from the user's settings (localeForLanguage). Absent =
   * the browser's.
   */
  readonly locale?: string;
  /** Fluent token overrides applied as CSS custom properties on the root. */
  readonly theme?: Partial<SchedulerTheme>;
  /** Display-zone label chip shown in the toolbar (host converts dates). */
  readonly timeZoneLabel?: string;
  /** The zone in full, for the chip's tooltip. */
  readonly timeZoneDetail?: string;
  /**
   * Turns a board date back into the real moment it stands for (the
   * host's zone conversion). The connect dialog's exact payload uses it,
   * as a real solve request does.
   */
  readonly toInstant?: (display: Date) => Date;
  /** The site's time zone as a solve request names it. */
  readonly wireTimeZone?: string;
  /** Events shown in the unscheduled side panel (drag onto a row to assign). */
  readonly unscheduledEvents?: readonly SchedulerUiEvent[];
  /** Rows with no dates yet (`undated`): listed after the unscheduled items, dated by a drop. */
  readonly undatedEvents?: readonly SchedulerUiEvent[];
  /** Panel scope: every open item or only those in the visible window. */
  readonly unscheduledFilter?: UnscheduledFilter;
  /** Told the target a drag is aimed at as it changes, before any check of it (interactions.ts, OnDragAim). */
  readonly onDragAim?: OnDragAim;
  /** Timeline: told the resources of the rows drawn whenever they change (rowVirtualization.ts, OnRowsInView). The other layouts draw every row and tell nothing. */
  readonly onRowsInView?: OnRowsInView;
  /**
   * A host that scrolls the board's rows itself (rowsFollow.ts): the view draws no scrollbar up and down and takes its
   * rows' offset from the host. Absent = the view scrolls inside the board, as before.
   */
  readonly rowsFollow?: RowsFollow;
  readonly validateChange?: ValidateChange;
  /**
   * The check a drag and its drop use, where the host says more on a drag than in a dialog (how a blocked drop is taken
   * anyway, say). Absent = validateChange. The dialogs and the why-not check use validateChange.
   */
  readonly validateDrop?: ValidateChange;
  readonly view: SchedulerViewKind;
  readonly window: TimeWindow;
}

interface MenuState {
  readonly event: SchedulerUiEvent;
  /** The shift's element the menu opened on; focus returns to it. */
  readonly origin?: HTMLElement;
  readonly x: number;
  readonly y: number;
}

/** An open "Why not…?" question: the shift, and where focus returns when it closes. */
interface WhyNotQuestion {
  /** A new value moves focus to the picker. */
  readonly focusKey: number;
  readonly origin?: HTMLElement;
  readonly shiftId: string;
}

interface HoverState {
  readonly anchor: HoverAnchorRect;
  readonly bounds: { readonly height: number; readonly width: number };
  readonly event: SchedulerUiEvent;
  /** The item is too narrow for the pencil (recordPencil): its card holds it. */
  readonly pencilInCard?: boolean;
}

/** A resource's hover card (resourceCard): where it is anchored and whose it is. */
interface ResourceHoverState {
  readonly anchor: HoverAnchorRect;
  readonly bounds: { readonly height: number; readonly width: number };
  readonly resource: SchedulerResource;
  /** "under" a column's head, "after" a row's name cell: where the card can grow without leaving the pointer. */
  readonly grows: HoverCardGrows;
}

/** What the pointer is over or the focus is on: an item, or a resource's name cell. */
type HoverSubject =
  | { readonly element: HTMLElement; readonly event: SchedulerUiEvent; readonly resource?: undefined }
  | { readonly element: HTMLElement; readonly event?: undefined; readonly resource: SchedulerResource };

const subjectKey = (subject: HoverSubject | undefined): string | undefined =>
  subject === undefined ? undefined : subject.event ? `e:${subject.event.id}` : `r:${subject.resource.id}`;

/** Where the pencil (recordPencil) is drawn: the subject it opens, the element that holds it and its place there. */
interface PencilState {
  readonly subject: HoverSubject;
  readonly container: HTMLElement;
  readonly place: PencilPlace;
}

const hoverDelayMs = 250;
/** How long a hover card with an action stays once the pointer leaves its shift: time to move onto the card. */
const hoverGraceMs = 300;
/** Fixed slot height (Teams-style): density comes from slots per hour. */
const verticalSlotHeightPx = 24;

function InteractionShell(props: SchedulerSurfaceProps): JSX.Element {
  const strings = useSchedulerStrings();
  const drag = useDragController();
  // The layouts check drags with it; the dialogs and the why-not check keep validateChange.
  const dragCheck = props.validateDrop ?? props.validateChange;
  /*
   * Full screen hides the page, so the board leaves it before the
   * host opens a record, its settings or an app command's dialog.
   */
  const fullScreen = useFullScreen();
  /*
   * Full screen hides the app's notification bar, so meanwhile the
   * board shows the host's notices itself (Matt 2026-09-30), as the
   * bar does: success and information clear after five seconds,
   * errors and warnings wait to be closed. Leaving full screen hands
   * them back to the bar. The notice sits at the bottom of the board:
   * at the top, the toolbar's tooltips flip below in full screen and
   * cover its close button (a Fluent tooltip stays open while hovered).
   */
  const [boardNotice, setBoardNotice] = React.useState<SchedulerSurfaceProps["notice"]>();
  const seenNoticeId = React.useRef(props.notice?.id);
  const fullScreenActive = fullScreen?.active ?? false;
  React.useEffect(() => {
    const notice = props.notice;
    if (!notice || notice.id === seenNoticeId.current) {
      return;
    }
    seenNoticeId.current = notice.id;
    if (fullScreenActive) {
      setBoardNotice(notice);
    }
  }, [fullScreenActive, props.notice]);
  React.useEffect(() => {
    if (!fullScreenActive) {
      setBoardNotice(undefined);
    }
  }, [fullScreenActive]);
  React.useEffect(() => {
    if (!boardNotice || boardNotice.level === "error" || boardNotice.level === "warning") {
      return undefined;
    }
    const timer = setTimeout(() => {
      setBoardNotice((current) => (current?.id === boardNotice.id ? undefined : current));
    }, 5000);
    return () => clearTimeout(timer);
  }, [boardNotice]);
  const leavingFullScreen = <T extends unknown[]>(
    action: (...args: T) => void,
  ): ((...args: T) => void) => (...args: T) => {
    fullScreen?.exit();
    action(...args);
  };

  /*
   * Time scale: the requested value (maker default overlaid with the
   * user preference) resolves against what this representation and
   * window can support. Snapping everywhere follows the effective
   * scale; vertical density is slots-per-hour times a fixed slot height.
   */
  const windowDays =
    (props.window.end.getTime() - props.window.start.getTime()) / 86_400_000;
  const resolvedScale = resolveTimeScaleOptions(
    props.view,
    windowDays,
    {
      allowUserTimeScale: props.allowUserTimeScale,
      minSlotMinutes: props.minSlotMinutes,
    },
    props.slotMinutes ?? props.config.snapMinutes,
  );
  const effectiveSlotMinutes = resolvedScale.effective;
  const effectiveConfig = React.useMemo(
    () => ({ ...props.config, snapMinutes: effectiveSlotMinutes }),
    [props.config, effectiveSlotMinutes],
  );
  const pxPerHourVertical =
    verticalSlotHeightPx * (60 / effectiveSlotMinutes);
  const wrapperRef = React.useRef<HTMLDivElement | null>(null);
  // The hover cards' two waits: before a card opens, and before one with something to click closes (hoverWaits.ts).
  const hoverWaitsRef = React.useRef<HoverWaits>();
  hoverWaitsRef.current ??= new HoverWaits();
  const hoverWaits = hoverWaitsRef.current;
  const [menu, setMenu] = React.useState<MenuState | undefined>();
  // A person's menu, from their name: the extension's items only.
  const [personMenu, setPersonMenu] = React.useState<
    { readonly items: readonly ContextMenuItem[]; readonly x: number; readonly y: number } | undefined
  >();
  const [loadedMenuItems, setLoadedMenuItems] = React.useState<
    | { readonly eventId: string; readonly items: readonly ContextMenuItem[] }
    | undefined
  >();
  const openMenu = (event: SchedulerUiEvent, x: number, y: number, origin?: HTMLElement): void => {
    setMenu({ event, origin, x, y });
    setLoadedMenuItems(undefined);
    props.loadContextMenuItems?.(event).then(
      (items) =>
        setLoadedMenuItems({
          eventId: event.id,
          items: items.map((item) => ({ ...item, onSelect: leavingFullScreen(item.onSelect) })),
        }),
      () => undefined,
    );
  };
  const [dialogEvent, setDialogEvent] = React.useState<
    SchedulerUiEvent | undefined
  >();
  const [conversionOpen, setConversionOpen] = React.useState(false);
  const conversion = props.conversionSurface;
  // Hiding the conversion surface is a connected-instance privilege.
  const conversionVisible =
    conversion !== undefined &&
    !props.onRequestSolve &&
    !(conversion.hidden && conversion.connected);
  const [pendingUnschedule, setPendingUnschedule] = React.useState<
    readonly SchedulerUiEvent[] | undefined
  >(undefined);
  const [draftRange, setDraftRange] = React.useState<DragResult | undefined>();
  const [hover, setHover] = React.useState<HoverState | undefined>();
  const [resourceHover, setResourceHover] = React.useState<ResourceHoverState | undefined>();
  const [pencilAt, setPencilAt] = React.useState<PencilState | undefined>();
  // The item the open hover card belongs to (a bar, a side-list item, a resource's name cell): where the keyboard's
  // focus goes back to from the card.
  const hoverElementRef = React.useRef<HTMLElement | undefined>(undefined);
  // What the focus is on, for the pencil: it shows there while the pointer is on nothing.
  const focusSubjectRef = React.useRef<HoverSubject | undefined>(undefined);
  const [scrollRequest, setScrollRequest] = React.useState<
    { readonly date: Date; readonly nonce: number } | undefined
  >();
  const [groupAction, setGroupAction] = React.useState<
    | {
        readonly events: readonly SchedulerUiEvent[];
        readonly kind: GroupActionKind;
      }
    | undefined
  >();

  /*
   * Proposal review (F31): the solver returns a complete schedule;
   * the diff against current state is ours to compute, verdict and
   * preview. While a proposal is open the board shows the proposed
   * state (or the current one, on the pill), editing is off, and the
   * planner drops single changes before Apply.
   */
  const proposalChanges = React.useMemo(
    () =>
      props.proposal
        ? diffProposal(
            // Assigns come FROM the unscheduled panel: diff against
            // the whole schedule, not just the placed items.
            [...props.events, ...(props.unscheduledEvents ?? [])],
            props.proposal,
          )
        : undefined,
    [props.events, props.proposal, props.unscheduledEvents],
  );
  const resourceNameById = React.useMemo(
    () => new Map(props.resources.map((resource) => [resource.id, resource.name])),
    [props.resources],
  );
  /*
   * The solver judged its plan as a whole (F31 rework), so the board
   * runs no rules of its own on the changes. The host names the ones
   * whose data went out of date; a drop can leave a kept change double
   * booking its person, and the maker's overlap setting decides that.
   */
  const outOfDateIds = React.useMemo(
    () => new Set<string>(props.proposalOutOfDate?.keys() ?? []),
    [props.proposalOutOfDate],
  );
  const [droppedChangeIds, setDroppedChangeIds] = React.useState<
    ReadonlySet<string>
  >(() => new Set<string>());
  const [reviewView, setReviewView] = React.useState<"current" | "proposed">(
    "proposed",
  );
  // Roster grid: Hold to compare shows today's roster while held;
  // Changes only dims the shifts the proposal leaves alone.
  const [peek, setPeek] = React.useState(false);
  const [changesOnly, setChangesOnly] = React.useState(false);
  // Roster grid: the change list opened from its folded tab.
  const [changesOpen, setChangesOpen] = React.useState(false);
  // "Why not…?" (E2, A2): the open question, if any.
  const [whyNot, setWhyNot] = React.useState<WhyNotQuestion | undefined>();
  const proposalRunId = props.proposal?.runId;
  React.useEffect(() => {
    // A new answer starts a fresh review; a question about the last roster closes.
    setDroppedChangeIds(new Set<string>());
    setReviewView("proposed");
    setPeek(false);
    setChangesOnly(false);
    setChangesOpen(false);
    setWhyNot(undefined);
  }, [proposalRunId]);
  const toggleDropped = React.useCallback((change: ProposalChange): void => {
    setDroppedChangeIds((previous) => {
      const next = new Set(previous);
      if (next.has(change.current.id)) {
        next.delete(change.current.id);
      } else {
        next.add(change.current.id);
      }
      return next;
    });
  }, []);
  const doubleBookings = React.useMemo(
    () =>
      proposalChanges
        ? proposalDoubleBookings(proposalChanges, {
            dropped: droppedChangeIds,
            outOfDate: outOfDateIds,
            policy: props.proposalOverlapPolicy ?? "warn",
          })
        : new Map<string, ProposalDoubleBooking>(),
    [droppedChangeIds, outOfDateIds, proposalChanges, props.proposalOverlapPolicy],
  );
  // What Apply leaves out besides the drops.
  const withheldChangeIds = React.useMemo(() => {
    const ids = new Set<string>(outOfDateIds);
    doubleBookings.forEach((booking, id) => {
      if (booking.kind === "block") {
        ids.add(id);
      }
    });
    return ids;
  }, [doubleBookings, outOfDateIds]);
  const applicableChanges = React.useMemo(
    () =>
      proposalChanges?.filter(
        (change) =>
          !droppedChangeIds.has(change.current.id) &&
          !withheldChangeIds.has(change.current.id),
      ) ?? [],
    [droppedChangeIds, proposalChanges, withheldChangeIds],
  );
  // F40 Three-level score: whether a Must rule breaks, as the planner's
  // drops leave the proposal.
  const proposalMust = React.useMemo(
    () =>
      props.proposal
        ? proposalMustRules(props.proposal, {
            dropped: droppedChangeIds,
            withheld: withheldChangeIds,
          })
        : undefined,
    [droppedChangeIds, props.proposal, withheldChangeIds],
  );
  /*
   * The Must report (design Pass 1 calls 2 and 6, DR2-Q1, RR3-D1), when
   * an extension supplies one: the solver's counts right after Optimize;
   * once a change is dropped or held back, the extension counts the
   * roster as Apply would leave it, at once and with no call.
   */
  const boardExtension = useBoardExtension();
  // Drop and Keep, the extension's kinds of open shift and the shifts a proposal adds or removes, for the review's figures.
  const openShiftKind = boardExtension?.openShift;
  const proposalShift = boardExtension?.proposalShift;
  const reviewOptions = React.useMemo<ProposalPreviewOptions>(
    () => ({
      dropped: droppedChangeIds,
      ...(openShiftKind ? { openKind: openShiftKind } : {}),
      ...(proposalShift ? { proposalShift } : {}),
      withheld: withheldChangeIds,
    }),
    [droppedChangeIds, openShiftKind, proposalShift, withheldChangeIds],
  );
  const review = boardExtension?.review;
  const reviewPeriod = props.proposal?.window ?? props.window;
  // Every item as it stands, and as Apply would leave it (the current roster when no proposal is open).
  const currentAll = React.useMemo(
    () => [...props.events, ...(props.unscheduledEvents ?? [])],
    [props.events, props.unscheduledEvents],
  );
  const appliedAll = React.useMemo(
    () => (proposalChanges ? applyProposalChanges(currentAll, applicableChanges) : currentAll),
    [applicableChanges, currentAll, proposalChanges],
  );
  // E4, A4: preferences met over Optimize's window, now and as Apply would leave the roster.
  const preferencesMet = boardExtension?.preferencesMet;
  const preferenceFigures = React.useMemo(
    () =>
      preferencesMet && proposalChanges
        ? {
            now: preferencesMet({ events: currentAll, resources: props.resources, window: reviewPeriod }),
            proposed: preferencesMet({ events: appliedAll, resources: props.resources, window: reviewPeriod }),
          }
        : undefined,
    [appliedAll, currentAll, preferencesMet, proposalChanges, props.resources, reviewPeriod],
  );
  // An extension's scorecard tiles (R2.17 wages), from the same two rosters.
  const scoreTiles = boardExtension?.scoreTiles;
  const extraTiles = React.useMemo(
    () =>
      scoreTiles && proposalChanges
        ? scoreTiles({
            now: { events: currentAll, resources: props.resources, window: reviewPeriod },
            proposed: { events: appliedAll, resources: props.resources, window: reviewPeriod },
          })
        : undefined,
    [appliedAll, currentAll, proposalChanges, props.resources, reviewPeriod, scoreTiles],
  );
  const mustNeighbourOf = boardExtension?.mustNeighbourTile;
  const mustNeighbour = React.useMemo(
    () =>
      mustNeighbourOf && proposalChanges
        ? mustNeighbourOf({
            now: { events: currentAll, resources: props.resources, window: reviewPeriod },
            proposed: { events: appliedAll, resources: props.resources, window: reviewPeriod },
          })
        : undefined,
    [appliedAll, currentAll, mustNeighbourOf, proposalChanges, props.resources, reviewPeriod],
  );
  const mustReport = React.useMemo(() => {
    if (!review || !props.proposal || !proposalChanges) {
      return undefined;
    }
    return proposalMustReport(
      props.proposal,
      reviewOptions,
      () =>
        review.checkMust({
          events: appliedAll,
          resources: props.resources,
          window: reviewPeriod,
        }),
      () => review.checkMust({ events: currentAll, resources: props.resources, window: reviewPeriod }),
      review.approved,
    );
  }, [
    appliedAll,
    currentAll,
    proposalChanges,
    props.proposal,
    props.resources,
    review,
    reviewOptions,
    reviewPeriod,
  ]);
  // The Must guard's cause, once per proposal (AGENTS.md 0.1).
  const uncountedLogged = React.useRef(new Set<string>());
  React.useEffect(() => {
    if (props.proposal) {
      logUncountedMustBreak(props.proposal, mustReport, uncountedLogged.current);
    }
  }, [mustReport, props.proposal]);
  const unchecked = React.useMemo(
    () =>
      review && proposalChanges
        ? review.unchecked({ resources: props.resources, window: reviewPeriod })
        : undefined,
    [proposalChanges, props.resources, review, reviewPeriod],
  );
  const ruleRows = React.useMemo(
    () =>
      review?.ruleRows && proposalChanges
        ? new Set(review.ruleRows({ resources: props.resources, window: reviewPeriod }))
        : undefined,
    [proposalChanges, props.resources, review, reviewPeriod],
  );
  // Every shift the run answered for, by id: the reasons' rest gaps and the drill-down's times.
  const proposalEventsById = React.useMemo(() => {
    const byId = new Map<string, SchedulerUiEvent>();
    for (const event of [...props.events, ...(props.unscheduledEvents ?? [])]) {
      byId.set(event.id, event);
    }
    for (const event of props.proposal?.events ?? []) {
      if (!byId.has(event.id)) {
        byId.set(event.id, event);
      }
    }
    return byId;
  }, [props.events, props.proposal, props.unscheduledEvents]);
  // The shifts Apply would leave open in the period the run solved, for Shifts filled.
  const openShifts = React.useMemo(() => {
    if (!props.proposal || !proposalChanges) {
      return [];
    }
    return openShiftsAfter(props.proposal, proposalChanges, reviewOptions, reviewPeriod);
  }, [proposalChanges, props.proposal, reviewOptions, reviewPeriod]);
  // F24 Repair mode: the on-call shifts Apply would leave open; the open-shift list says they are not counted.
  const openOnCall = React.useMemo(() => {
    if (!props.proposal || !proposalChanges) {
      return 0;
    }
    return openOnCallAfter(props.proposal, proposalChanges, reviewOptions, reviewPeriod).length;
  }, [proposalChanges, props.proposal, reviewOptions, reviewPeriod]);
  // What Apply leaves in the period, handed to the host with the changes (F53 saved counts).
  const outcomeFigures = boardExtension?.outcomeFigures;
  const appliedOutcome = React.useMemo<AppliedOutcome>(
    () => ({
      ...(outcomeFigures && proposalChanges
        ? { figures: outcomeFigures({ events: appliedAll, resources: props.resources, window: reviewPeriod }) }
        : {}),
      ...(mustReport?.proposed ? { mustBreaches: mustReport.proposed } : {}),
      openShifts: openShifts.length,
      ...(preferenceFigures
        ? { preferences: { met: preferenceFigures.proposed.met, total: preferenceFigures.proposed.total } }
        : {}),
      ...(unchecked ? { unchecked: unchecked.count } : {}),
      window: reviewPeriod,
    }),
    [appliedAll, mustReport, openShifts, outcomeFigures, preferenceFigures, proposalChanges, props.resources, reviewPeriod, unchecked],
  );
  // A breakdown row opened into the change list; a new nonce moves focus to its heading.
  const [drill, setDrill] = React.useState<{ readonly nonce: number; readonly row: MustRow } | undefined>();
  React.useEffect(() => {
    setDrill(undefined);
  }, [props.proposal?.runId]);
  // F31 rework: the summary and the scorecard, as Apply would leave the
  // roster. The period the run solved counts, not the days on screen,
  // so the figures match the change list and what Apply writes.
  const proposalFigures = React.useMemo(
    () =>
      props.proposal && proposalChanges
        ? proposalScore(
            props.proposal,
            proposalChanges,
            reviewOptions,
            props.proposal.window ?? props.window,
          )
        : undefined,
    [proposalChanges, props.proposal, props.window, reviewOptions],
  );
  // High-level only (Matt): the canvas is the detail; the bar
  // carries counts.
  const doubleBookingBlocks = [...doubleBookings.values()].some(
    (booking) => booking.kind === "block",
  );
  const preview = React.useMemo(
    () =>
      proposalChanges && reviewView === "proposed" && !peek
        ? previewProposal(
            [...props.events, ...(props.unscheduledEvents ?? [])],
            proposalChanges,
            reviewOptions,
          )
        : undefined,
    [peek, proposalChanges, props.events, props.unscheduledEvents, reviewOptions, reviewView],
  );
  const reviewing = proposalChanges !== undefined;
  /*
   * A removal the planner unticks or Apply holds back (BoardExtension.proposalShift) leaves the
   * shift as it is today. The extension's kind of it was the removal's, so the board draws it, in
   * both views, as the shift it is.
   */
  const drawnExtension = React.useMemo(() => {
    if (!boardExtension || !openShiftKind || !proposalShift || !proposalChanges) {
      return boardExtension;
    }
    const staying = new Set(
      proposalChanges
        .filter((change) => droppedChangeIds.has(change.current.id) || withheldChangeIds.has(change.current.id))
        .filter((change) => proposalShift(change.current) === "removed")
        .map((change) => change.current.id),
    );
    return staying.size === 0
      ? boardExtension
      : { ...boardExtension, openShift: (event: SchedulerUiEvent) => (staying.has(event.id) ? undefined : openShiftKind(event)) };
  }, [boardExtension, droppedChangeIds, openShiftKind, proposalChanges, proposalShift, withheldChangeIds]);

  /*
   * F31 rework, on the Roster grid: the change list stays beside the
   * grid while the whole period fits next to it. When the days need
   * its room, it folds to a tab at the right edge, and the tab opens
   * it over the board (Matt 2026-09-30, A): the days never shrink or
   * jump. The layout's width does not depend on the fold, so the
   * fold cannot flicker.
   */
  const layoutRef = React.useRef<HTMLDivElement | null>(null);
  // Full screen the board is the whole screen and no host scrolls it: the view scrolls its rows itself meanwhile.
  useRowsFollow(layoutRef, fullScreenActive ? undefined : props.rowsFollow);
  const changesTabRef = React.useRef<HTMLButtonElement | null>(null);
  // The review's scorecard folds under its chevron; the summary line stays.
  const [scorecardOpenLocal, setScorecardOpenLocal] = React.useState(true);
  const scorecardOpen = props.scorecardVisible ?? scorecardOpenLocal;
  const scorecardId = React.useRef(
    `chrona-scorecard-${Math.random().toString(36).slice(2)}`,
  ).current;
  const toggleScorecard = (): void => {
    setScorecardOpenLocal(!scorecardOpen);
    props.onScorecardVisibleChange?.(!scorecardOpen);
  };
  const changesPanelId = React.useRef(
    `chrona-changes-${Math.random().toString(36).slice(2)}`,
  ).current;
  const rosterReview =
    props.view === "roster" &&
    proposalChanges !== undefined &&
    proposalChanges.length > 0;
  // The side panel on the Roster grid: the change list, or a "Why not…?" question on its own.
  const rosterSidePanel =
    rosterReview || (props.view === "roster" && (whyNot !== undefined || boardExtension?.sidePanel !== undefined));
  /*
   * Design R2.02 DR15: the change list and an extension's panel collapse
   * to a strip at the side, so a long roster gets the grid's width. Each
   * new panel opens expanded.
   */
  const sidePanelKind = rosterReview ? "changes" : props.view === "roster" && boardExtension?.sidePanel ? "extension" : undefined;
  const [sideCollapsed, setSideCollapsed] = React.useState(false);
  React.useEffect(() => setSideCollapsed(false), [sidePanelKind]);
  const sideStripRef = React.useRef<HTMLButtonElement | null>(null);
  const sidePanelRef = React.useRef<HTMLDivElement | null>(null);
  const sideFocus = React.useRef<"panel" | "strip" | undefined>(undefined);
  React.useEffect(() => {
    // Focus follows the toggle: the strip after Collapse, the panel's Collapse after Expand.
    if (sideFocus.current === "strip") {
      sideStripRef.current?.focus();
    } else if (sideFocus.current === "panel") {
      sidePanelRef.current?.querySelector<HTMLElement>('[data-testid="panel-collapse"]')?.focus();
    }
    sideFocus.current = undefined;
  }, [sideCollapsed]);
  const collapseSide = React.useCallback(() => {
    sideFocus.current = "strip";
    setSideCollapsed(true);
  }, []);
  const expandSide = React.useCallback(() => {
    sideFocus.current = "panel";
    setSideCollapsed(false);
  }, []);
  const sideStrip = (title: string): JSX.Element => (
    <button
      aria-label={formatString(strings.panelExpand, { title })}
      className="chrona-sched__panel-reopen chrona-sched__panel-reopen--strip"
      data-testid="side-panel-expand"
      onClick={expandSide}
      ref={sideStripRef}
      type="button"
    >
      <PanelRightExpand20Regular aria-hidden="true" className="chrona-sched__panel-reopen-icon" />
      {title}
    </button>
  );
  const [layoutWidth, setLayoutWidth] = React.useState(0);
  React.useLayoutEffect(() => {
    const layout = layoutRef.current;
    if (!rosterSidePanel || !layout) {
      return undefined;
    }
    const measure = (): void => setLayoutWidth(layout.clientWidth);
    measure();
    if (typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(layout);
    return () => observer.disconnect();
  }, [rosterSidePanel]);
  const rosterDayCount = React.useMemo(
    () =>
      props.view === "roster"
        ? buildRosterDays(props.window, props.showWeekends ?? true).length
        : 0,
    [props.showWeekends, props.view, props.window],
  );
  // The panel's width (the change list's 240px, an extension's 360px) and the layout's 12px gap, as styles.css sets them.
  const sidePanelFolds =
    rosterSidePanel &&
    layoutWidth > 0 &&
    layoutWidth - (sidePanelKind === "extension" ? 360 : 240) - 12 < rosterPeopleWidthPx + rosterDayCount * rosterDayWidthPx;
  const changesFolded = rosterReview && sidePanelFolds;
  React.useEffect(() => {
    if (!changesFolded) {
      setChangesOpen(false);
    }
  }, [changesFolded]);
  React.useEffect(() => {
    if (!changesOpen) {
      return undefined;
    }
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        setChangesOpen(false);
        changesTabRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [changesOpen]);
  // The current roster leaves out an added shift whose change is dropped (BoardExtension.proposalShift), as the proposed one does.
  const notAdded = React.useMemo(() => {
    if (!proposalShift || !proposalChanges) {
      return undefined;
    }
    const ids = new Set(
      proposalChanges
        .filter((change) => droppedChangeIds.has(change.current.id) || withheldChangeIds.has(change.current.id))
        .filter((change) => proposalShift(change.current) === "added")
        .map((change) => change.current.id),
    );
    return ids.size > 0 ? ids : undefined;
  }, [droppedChangeIds, proposalChanges, proposalShift, withheldChangeIds]);
  const currentEvents = React.useMemo(
    () => (notAdded ? props.events.filter((event) => !notAdded.has(event.id)) : props.events),
    [notAdded, props.events],
  );
  const currentUnscheduled = React.useMemo(
    () => (notAdded ? props.unscheduledEvents?.filter((event) => !notAdded.has(event.id)) : props.unscheduledEvents),
    [notAdded, props.unscheduledEvents],
  );
  /*
   * F41 Live solve: while a run works, the board follows its best roster so far,
   * redrawn at the ruling's pace (half a second of quiet, at least every two
   * seconds). It draws the roster as Apply would leave it, with no review marks;
   * editing waits, as in the review. The answer opens F31's review.
   */
  const solveLive = !props.proposal && solveIsRunning(props.solveState) ? props.solveState?.live : undefined;
  const shownLive = useLiveRedraw(solveLive?.proposal);
  const liveView = React.useMemo(() => {
    if (!shownLive) {
      return undefined;
    }
    const all = [...props.events, ...(props.unscheduledEvents ?? [])];
    const changes = diffProposal(all, shownLive);
    const drawn = previewProposal(all, changes, reviewOptions);
    const colorOf = props.eventColor;
    const plain = (events: readonly SchedulerUiEvent[]): SchedulerUiEvent[] =>
      events
        .filter((event) => event.review !== "ghost")
        .map((event) => {
          if (!event.review) {
            return event;
          }
          // A moved shift takes the host's colour for where it is now, as Apply leaves it.
          const { color: _old, ...rest } = event;
          const color = colorOf?.(rest);
          return { ...rest, review: undefined, ...(color ? { color } : {}) };
        });
    return {
      applied: applyProposalChanges(all, changes),
      changes,
      scheduled: plain(drawn.scheduled),
      unscheduled: plain(drawn.unscheduled),
    };
  }, [props.eventColor, props.events, props.unscheduledEvents, reviewOptions, shownLive]);
  const boardEvents = preview ? preview.scheduled : liveView ? liveView.scheduled : currentEvents;

  const boardUnscheduled = preview
    ? props.unscheduledEvents === undefined
      ? undefined
      : preview.unscheduled
    : liveView && props.unscheduledEvents !== undefined
      ? liveView.unscheduled
      : currentUnscheduled;
  const { canEdit, lockReason } = boardEditing({
    editable: props.editable,
    live: liveView !== undefined,
    lockReason: props.lockReason,
    reviewing,
    solving: solveIsRunning(props.solveState),
  });
  const canCreate = canEdit && Boolean(props.onCreateEvent);
  /* A running solve shows as progress with Cancel; the board stays live. */
  const solving =
    props.solveState?.status === "queued" ||
    props.solveState?.status === "running" ||
    props.solveState?.status === "stopping";
  const stopping = props.solveState?.status === "stopping";
  const solveSeconds = useElapsedSeconds(solving);
  /*
   * Design R14 (D22): a read the solve needs failed, so nothing was
   * sent. The notice says so with Try again; while the retried solve
   * reads again, Try again stays busy; once the solve is under way the
   * notice closes.
   */
  const solveStatus = props.solveState?.status;
  const readFailure =
    solveStatus === "failed" && props.solveState?.reason === "read"
      ? (props.solveState.message ?? "")
      : undefined;
  const [retryingRead, setRetryingRead] = React.useState(false);
  const [lastReadFailure, setLastReadFailure] = React.useState("");
  React.useEffect(() => {
    if (readFailure !== undefined) {
      setLastReadFailure(readFailure);
    }
  }, [readFailure]);
  React.useEffect(() => {
    if (solveStatus !== "queued") {
      setRetryingRead(false);
    }
  }, [solveStatus]);
  const readNotice =
    readFailure !== undefined
      ? { busy: false, message: readFailure }
      : retryingRead && solveStatus === "queued"
        ? { busy: true, message: lastReadFailure }
        : undefined;
  // Kept while it holds the same (steadyBoard.ts), so the board state below is too.
  const solveProgress: SolveProgress | undefined = useKeptSame(solving
    ? {
        label: stopping
          ? strings.solveStopping
          : props.solveState?.status === "queued"
            ? strings.solveQueued
            : strings.solveSolving,
        onCancel: props.onCancelSolve,
        onStop: props.onStopSolve,
        phases: [strings.solveQueued, strings.solveSolving, strings.solveStopping],
        seconds: solveSeconds,
        stopping,
      }
    : undefined);
  const reducedMotion = usePrefersReducedMotion();
  // The live scorecard (F41) counts the roster drawn: the best so far, or today's before the first.
  const liveFigures = React.useMemo(() => {
    if (!solving) {
      return undefined;
    }
    const all = [...props.events, ...(props.unscheduledEvents ?? [])];
    const roster = liveView?.applied ?? all;
    const period = props.window;
    const proposal = shownLive ?? { events: all, runId: "" };
    const score = proposalScore(proposal, liveView?.changes ?? [], reviewOptions, period);
    const rosterNow = { events: all, resources: props.resources, window: period };
    const rosterLive = { events: roster, resources: props.resources, window: period };
    const counted = boardExtension?.review?.checkMust(rosterLive);
    // Approved matches (ReviewExtension.approved) are shown apart by the extension, never as Must breaks.
    const approved = boardExtension?.review?.approved;
    const check = counted && approved ? withoutApproved(counted.mustBreaches, counted.matches, approved) : counted;
    const mustShifts = check
      ? new Set(check.matches.filter((match) => isMustRule(match.rule)).flatMap((match) => match.shiftIds))
      : undefined;
    return {
      extraTiles: boardExtension?.scoreTiles?.({ now: rosterNow, proposed: rosterLive }) ?? [],
      mustNeighbour: boardExtension?.mustNeighbourTile?.({ now: rosterNow, proposed: rosterLive }),
      // Without the extension's counter the board knows only whether the run kept the Must rules.
      must: check ? mustBreachTotal(check.mustBreaches) : shownLive?.feasible === false ? undefined : shownLive?.feasible ? 0 : undefined,
      mustBroken: shownLive?.feasible === false && !check,
      mustShifts,
      open: new Set(roster.filter((event) => isOpenRequired(event, openShiftKind)).map((event) => event.id)),
      preferences: boardExtension?.preferencesMet?.(rosterLive),
      score,
    };
  }, [boardExtension, liveView, openShiftKind, props.events, props.resources, props.unscheduledEvents, props.window, reviewOptions, shownLive, solving]);
  const liveOpenCount = liveFigures ? liveFigures.score.total - liveFigures.score.filledProposed : 0;
  const livePoints = useLiveChartPoints(
    props.solveState?.status === "queued" && !solveLive ? "queued" : solving ? "run" : "idle",
    shownLive,
    shownLive && liveFigures
      ? { mustBroken: liveFigures.must ?? (liveFigures.mustBroken ? 1 : 0), open: liveOpenCount }
      : undefined,
    solveSeconds,
  );
  /*
   * The replay (F41 ruling: "The answer replays shift by shift"): the run's first roster, or an
   * answer that came with no best roster before it, lands shift by shift. Read against the render
   * before this one, as the motion layer measures it.
   */
  const lastRender = React.useRef<{ followed: boolean; proposal?: ScheduleProposal; shown?: ScheduleProposal; solving: boolean }>({
    followed: false,
    solving: false,
  });
  const firstLive = Boolean(shownLive) && !lastRender.current.shown;
  const answerNoBest =
    Boolean(props.proposal) && props.proposal !== lastRender.current.proposal && lastRender.current.solving && !lastRender.current.followed;
  // The last live figures by tile id, so the review's tiles ease on from them (F41 handover).
  const lastLiveCounts = React.useRef(new Map<string, number>());
  if (firstLive) {
    lastLiveCounts.current = new Map();
  }
  if (shownLive && liveFigures) {
    for (const tile of [...liveFigures.extraTiles, ...(liveFigures.mustNeighbour ? [liveFigures.mustNeighbour] : [])]) {
      if (tile.count) lastLiveCounts.current.set(tile.id, tile.count.value);
    }
  }
  // The replay's one end time, so every live tile lands with the last chip (F41).
  const replayEndsAt = React.useRef<number | undefined>(undefined);
  if ((firstLive || answerNoBest) && !reducedMotion) {
    replayEndsAt.current = Date.now() + REPLAY_FIRST_LANDING_MS + REPLAY_MS;
  } else if (!solving && !props.proposal) {
    replayEndsAt.current = undefined;
  }
  // The motion runs while the board follows a run, and once more as the review takes over from it.
  const followedRun = React.useRef(false);
  if (shownLive) {
    followedRun.current = true;
  } else if (!props.proposal && !solving) {
    followedRun.current = false;
  }
  const motionActive = Boolean(shownLive) || (Boolean(props.proposal) && followedRun.current) || answerNoBest;
  React.useEffect(() => {
    lastRender.current = { followed: followedRun.current, proposal: props.proposal, shown: shownLive, solving };
  });
  const [appliedSweep, setAppliedSweep] = React.useState(0);
  React.useEffect(() => {
    if (appliedSweep === 0) {
      return undefined;
    }
    const timer = setTimeout(() => setAppliedSweep(0), 1300);
    return () => clearTimeout(timer);
  }, [appliedSweep]);
  // While the replay plays, the roster's totals wait for the chips (F41): the shell says so for the styles.
  const [replaying, setReplaying] = React.useState(false);
  const replayEnd = replayEndsAt.current;
  React.useEffect(() => {
    if (replayEnd === undefined || replayEnd <= Date.now()) {
      setReplaying(false);
      return undefined;
    }
    setReplaying(true);
    const timer = setTimeout(() => setReplaying(false), replayEnd - Date.now());
    return () => clearTimeout(timer);
  }, [replayEnd]);
  const liveSweep: "applied" | "reading" | undefined =
    appliedSweep > 0 ? "applied" : solving && !shownLive && !stopping ? "reading" : undefined;
  const liveTitle = formatString(strings.solveRunTitle, {
    shifts: String(liveFigures?.score.total ?? 0),
    workers: String(props.resources.length),
  });
  const liveTiles = liveFigures ? (
    <>
      {liveFigures.must !== undefined && shownLive ? (
        <LiveNumberTile
          icon={<ShieldCheckmark16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.scoreMustBroken}
          note=""
          replayEndsAt={replayEndsAt.current}
          reduced={reducedMotion}
          testId="live-score-must"
          tone={!shownLive ? undefined : liveFigures.must > 0 ? "bad" : "good"}
          value={liveFigures.must}
        />
      ) : (
        <ScoreTile
          icon={<ShieldCheckmark16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.scoreMustBroken}
          note=""
          testId="live-score-must"
          tone={shownLive && liveFigures.mustBroken ? "bad" : undefined}
          value={shownLive && liveFigures.mustBroken ? strings.scoreSome : "—"}
        />
      )}
      {liveFigures.mustNeighbour?.count && shownLive ? (
        <LiveNumberTile
          replayEndsAt={replayEndsAt.current}
          format={liveFigures.mustNeighbour.count.format}
          icon={liveFigures.mustNeighbour.icon}
          label={liveFigures.mustNeighbour.label}
          note=""
          reduced={reducedMotion}
          testId={`live-score-${liveFigures.mustNeighbour.id}`}
          {...(liveFigures.mustNeighbour.tone ? { tone: liveFigures.mustNeighbour.tone } : {})}
          value={liveFigures.mustNeighbour.count.value}
        />
      ) : liveFigures.mustNeighbour ? (
        <ScoreTile
          icon={liveFigures.mustNeighbour.icon}
          label={liveFigures.mustNeighbour.label}
          // While the run goes the tile shows the figure alone; the review compares it with now.
          note=""
          testId={`live-score-${liveFigures.mustNeighbour.id}`}
          {...(shownLive && liveFigures.mustNeighbour.tone ? { tone: liveFigures.mustNeighbour.tone } : {})}
          value={shownLive ? liveFigures.mustNeighbour.value : "—"}
        />
      ) : null}
      {boardExtension?.solveScore === "filled" ? (
        <LiveNumberTile
          format={(value) => `${value} / ${liveFigures.score.total}`}
          icon={<Shifts16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.scoreFilled}
          note=""
          replayEndsAt={replayEndsAt.current}
          reduced={reducedMotion}
          testId="live-score-filled"
          goodAt={liveFigures.score.total}
          tone={shownLive && liveOpenCount === 0 ? "good" : undefined}
          value={liveFigures.score.filledProposed}
        />
      ) : (
        <LiveNumberTile
          icon={<Shifts16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.rosterOpenShifts}
          note=""
          replayEndsAt={replayEndsAt.current}
          reduced={reducedMotion}
          testId="live-score-open"
          tone={!shownLive ? undefined : liveOpenCount > 0 ? "bad" : "good"}
          value={liveOpenCount}
        />
      )}
      {liveFigures.preferences && liveFigures.preferences.total > 0 && !shownLive ? (
        <ScoreTile
          icon={<Heart16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.scorePreferences}
          note=""
          testId="live-score-preferences"
          value="—"
        />
      ) : null}
      {liveFigures.preferences && liveFigures.preferences.total > 0 && shownLive ? (
        <LiveNumberTile
          format={(value) => formatString(strings.scorePreferencesValue, { met: String(value), total: String(liveFigures.preferences?.total ?? 0) })}
          icon={<Heart16Regular aria-hidden="true" className="chrona-sched__score-icon" />}
          label={strings.scorePreferences}
          note=""
          replayEndsAt={replayEndsAt.current}
          reduced={reducedMotion}
          testId="live-score-preferences"
          value={liveFigures.preferences.met}
        />
      ) : null}
      {liveFigures.extraTiles.map((tile) =>
        tile.count && shownLive ? (
          <LiveNumberTile
            replayEndsAt={replayEndsAt.current}
            format={tile.count.format}
            icon={tile.icon}
            key={tile.id}
            label={tile.label}
            note=""
            reduced={reducedMotion}
            testId={`live-score-${tile.id}`}
            value={tile.count.value}
          />
        ) : (
        <ScoreTile
          icon={tile.icon}
          key={tile.id}
          label={tile.label}
          // While the run goes the tile shows the figure alone; the review compares it with now.
          note=""
          testId={`live-score-${tile.id}`}
          value={shownLive ? tile.value : "—"}
        />
        ),
      )}
    </>
  ) : null;
  /*
   * Optimize gives way to the progress while a solve runs, so the button
   * that had focus leaves the page. When the run ends - an answer, or a
   * failed read's notice (design Pass 6: focus does not jump) - focus
   * returns to the button, unless the planner has moved it since.
   */
  const solveButtonRef = React.useRef<HTMLButtonElement | null>(null);
  const solveHadFocus = React.useRef(false);
  React.useEffect(() => {
    if (solving || !solveHadFocus.current) {
      return;
    }
    solveHadFocus.current = false;
    const active = document.activeElement;
    if (!active || active === document.body) {
      solveButtonRef.current?.focus();
    }
  }, [solving]);
  /*
   * F41 Stop and review: the planner asked to review, so when the stopped
   * run's roster opens, focus goes to its review rather than back to Solve.
   */
  const proposedTabRef = React.useRef<HTMLButtonElement | null>(null);
  // Each board names its own hint, so two boards on one page never read each other's.
  const stoppedHintId = React.useRef(`chrona-stopped-hint-${Math.random().toString(36).slice(2)}`).current;
  const stoppedRunId = props.proposal?.stopped ? props.proposal.runId : undefined;
  React.useEffect(() => {
    if (stoppedRunId) {
      proposedTabRef.current?.focus();
    }
  }, [stoppedRunId]);
  const extension = useBoardExtension();
  // The same object while every part of it is (steadyBoard.ts): the slots' answers made from it are kept with it.
  const boardState: BoardState = useKeptSame<BoardState>({
    anchor: props.anchor,
    canEdit,
    events: boardEvents,
    locale: props.locale,
    ...(lockReason !== undefined ? { lockReason } : {}),
    resources: props.resources,
    reviewing: proposalChanges !== undefined,
    sidePanel: { collapsed: sideCollapsed, expand: expandSide },
    solveProgress,
    strings,
    unscheduled: boardUnscheduled,
    view: props.view,
    window: props.window,
  });
  // An extension's header takes the place of the period bar and the Optimize entry.
  const header = extension?.header?.(boardState);
  const extensionNotice = extension?.notice?.(boardState);
  const extensionPanel = extension?.sidePanel?.(boardState, { onCollapse: collapseSide });
  // A panel beside the view (the board's map). A host that gives the slot gets the view in a slot of its own, so the
  // view stays mounted, and keeps its scroll position, while the panel has its place.
  const viewPanel = extension?.viewPanel?.(boardState);
  const viewSlotRef = React.useRef<HTMLDivElement | null>(null);
  const viewAway = viewPanel?.expanded === true;
  // The view's size as it was drawn last, held while it is away: its scrollers keep their offsets.
  const viewSizeRef = React.useRef<{ readonly width: number; readonly height: number } | undefined>(undefined);
  if (!viewAway) {
    const box = viewSlotRef.current?.getBoundingClientRect();
    viewSizeRef.current = box && box.width > 0 ? { height: box.height, width: box.width } : viewSizeRef.current;
  }
  const hasHeader = header !== undefined && header !== null && header !== false;
  /*
   * Every delete path (menu, keyboard, dialog, group) funnels through
   * one confirmation - deletion is the one edit undo cannot honestly
   * reverse once a host has removed the row (found live in the F3
   * environment pass).
   */
  const [pendingDelete, setPendingDelete] = React.useState<
    readonly SchedulerUiEvent[] | undefined
  >();
  const requestDelete = React.useCallback(
    (targets: readonly SchedulerUiEvent[]): void => {
      const deletable = targets.filter(
        (target) => !isDeleteLocked(target),
      );
      if (deletable.length > 0) {
        setPendingDelete(deletable);
      }
    },
    [],
  );
  const confirmPendingDelete = (): void => {
    const targets = pendingDelete ?? [];
    setPendingDelete(undefined);
    if (targets.length === 0) {
      return;
    }
    if (targets.length === 1) {
      const only = targets[0];
      if (only) {
        props.onDeleteEvent?.(only);
      }
      return;
    }
    if (props.onDeleteEvents) {
      props.onDeleteEvents(targets);
    } else {
      for (const target of targets) {
        props.onDeleteEvent?.(target);
      }
    }
    props.onSelectionChange?.([]);
  };
  // A new item: the extension's own form when it has one, else the board's dialog.
  // A range drawn in a band of grouped rows (the timeline's) carries that band's groups to the extension's form.
  const openDraft = React.useCallback(
    (range: DragResult): void => {
      const groupBy =
        props.view === "timeline"
          ? props.groupBy ?? groupSetNames(props.resources, [...props.events, ...(props.unscheduledEvents ?? [])]).slice(0, 1)
          : [];
      const target = drawnRangeTarget(range, extension?.createEvent !== undefined, props.resources, groupBy);
      if ("request" in target) {
        extension?.createEvent?.(target.request);
        return;
      }
      setDraftRange(target.range);
    },
    [extension, props.events, props.groupBy, props.resources, props.unscheduledEvents, props.view],
  );
  const handleDraftRange = React.useCallback(
    (result: DragResult): void => {
      // No creation handler means no create affordance: a dialog whose
      // Save has nowhere to go is worse than no dialog (found live in
      // the F3 environment pass when the host omitted onCreateEvent).
      if (!canCreate) {
        return;
      }
      openDraft(result);
    },
    [canCreate, openDraft],
  );

  // A new item from a Roster day cell: the extension's form gets the day with no times, else the board's dialog the cell's range.
  const handleCellCreate = React.useCallback(
    (cell: RosterCell): void => {
      if (!canCreate) {
        return;
      }
      const target = rosterCellTarget(cell, extension?.createEvent !== undefined, props.unassignedResourceId);
      if (!target) {
        return;
      }
      if ("request" in target) {
        extension?.createEvent?.(target.request);
        return;
      }
      setDraftRange(target.range);
    },
    [canCreate, extension, props.unassignedResourceId],
  );

  const draftDialogEvent = React.useMemo<SchedulerUiEvent | undefined>(
    () =>
      draftRange
        ? {
            end: draftRange.end,
            id: "__draft__",
            resourceId: draftRange.resourceId,
            start: draftRange.start,
            status: "assigned",
            title: "New item",
          }
        : undefined,
    [draftRange],
  );

  const allEvents = React.useMemo(
    () => boardEvents.concat(boardUnscheduled ?? []),
    [boardEvents, boardUnscheduled],
  );

  const groupSetOptions = React.useMemo(
    () =>
      groupSetNames(props.resources, [
        ...props.events,
        ...(props.unscheduledEvents ?? []),
      ]),
    [props.resources, props.events, props.unscheduledEvents],
  );

  /*
   * Internal clipboard: ctrl+C snapshots the selection, ctrl+V
   * materializes copies through the duplicate seam (copies keep their
   * original slots, Bryntum-style). Snapshots survive deletion of the
   * originals. Never intercepts typing surfaces or open dialogs.
   */
  const clipboardRef = React.useRef<readonly SchedulerUiEvent[]>([]);
  const selectedIdSet = React.useMemo(
    () => new Set(props.selectedEventIds ?? []),
    [props.selectedEventIds],
  );
  const {
    events,
    onDuplicateEvent,
    onDuplicateEvents,
  } = props;
  React.useEffect(() => {
    const handler = (keyEvent: KeyboardEvent): void => {
      if (!keyEvent.ctrlKey && !keyEvent.metaKey) {
        return;
      }
      const key = keyEvent.key.toLowerCase();
      if (key !== "c" && key !== "v") {
        return;
      }
      const target = keyEvent.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (dialogEvent || draftRange) {
        return;
      }
      if (key === "c") {
        const selected = events.filter((candidate) =>
          selectedIdSet.has(candidate.id),
        );
        if (selected.length > 0) {
          clipboardRef.current = selected;
        }
        return;
      }
      if (!canEdit || clipboardRef.current.length === 0) {
        return;
      }
      if (clipboardRef.current.length > 1 && onDuplicateEvents) {
        onDuplicateEvents(clipboardRef.current);
        return;
      }
      for (const event of clipboardRef.current) {
        onDuplicateEvent?.(event);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [
    events,
    selectedIdSet,
    dialogEvent,
    draftRange,
    canEdit,
    onDuplicateEvent,
    onDuplicateEvents,
  ]);
  const resourcesById = React.useMemo(
    () => new Map(props.resources.map((resource) => [resource.id, resource])),
    [props.resources],
  );

  const findEvent = React.useCallback(
    (target: EventTarget | null): SchedulerUiEvent | undefined => {
      const element = (target as HTMLElement | null)?.closest<HTMLElement>(
        "[data-event-id]",
      );
      const id = element?.dataset["eventId"];
      return id
        ? allEvents.find((candidate) => candidate.id === id)
        : undefined;
    },
    [allEvents],
  );

  const toLocal = (clientX: number, clientY: number): { x: number; y: number } => {
    const rect = wrapperRef.current?.getBoundingClientRect();
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  };

  // A hover card whose mark offers an action stays a moment after the pointer leaves the shift, so it can reach the card.
  const keepHover = React.useCallback((): void => hoverWaits.keep(), [hoverWaits]);
  const clearHover = React.useCallback((): void => {
    hoverWaits.clear();
    setHover(undefined);
    setResourceHover(undefined);
  }, [hoverWaits]);
  React.useEffect(() => keepHover, [keepHover]);
  // The open hover card, and whether the keyboard's focus is inside it, for a host whose card follows the focus
  // (hoverOnFocus): such a card stays while the focus is in it, wherever the pointer goes.
  const openCard = (): HTMLElement | null => wrapperRef.current?.querySelector<HTMLElement>(".chrona-sched__hover-card") ?? null;
  const focusInCard = (): boolean => {
    if (props.hoverOnFocus !== true) {
      return false;
    }
    const cardElement = openCard();
    return cardElement !== null && cardElement.contains(cardElement.ownerDocument.activeElement);
  };
  // A card that holds something to click takes the pointer: a mark's action, the pencil of a narrow item, a row
  // that is a link, and every resource's card (its way to try again).
  const hoverHasAction =
    (hover !== undefined &&
      (hoverCardKeeps(boardExtension?.shiftMark?.(hover.event)) || hover.pencilInCard === true || hoverEntriesLink(boardExtension?.hoverEntries?.(hover.event)))) ||
    resourceHover !== undefined;
  const leaveHover = (): void => {
    if (focusInCard()) {
      return;
    }
    if (!hoverHasAction) {
      clearHover();
      return;
    }
    // The open card waits a moment for the pointer to reach it. A card that was about to open for what the pointer
    // just left does not open; one the pointer goes on to within that moment still does: the wait closes the open
    // card alone, never the card of the next item (HoverWaits.leave; tests/hoverWaits.spec.ts).
    hoverWaits.leave(() => {
      setHover(undefined);
      setResourceHover(undefined);
    }, hoverGraceMs);
  };

  React.useEffect(() => {
    if (drag.session) {
      clearHover();
      setMenu(undefined);
    }
  }, [drag.session, clearHover]);

  const openDialog = React.useCallback(
    (event: SchedulerUiEvent): void => {
      clearHover();
      setDialogEvent(event);
      props.onOpenEvent?.(event);
    },
    [clearHover, props],
  );

  // A person's name opens the extension's items for them, such as marking them absent.
  const openPersonMenu = (contextEvent: React.MouseEvent<HTMLDivElement>): void => {
    const cell = (contextEvent.target as HTMLElement | null)?.closest<HTMLElement>("[data-resource-id]");
    const resource = cell ? resourcesById.get(cell.dataset.resourceId ?? "") : undefined;
    const items = resource ? (boardExtension?.personMenu?.(resource) ?? []) : [];
    if (!cell || items.length === 0) {
      return;
    }
    contextEvent.preventDefault();
    clearHover();
    const keyboard = contextEvent.clientX === 0 && contextEvent.clientY === 0;
    const rect = keyboard ? cell.getBoundingClientRect() : undefined;
    const local = rect ? toLocal(rect.left, rect.bottom) : toLocal(contextEvent.clientX, contextEvent.clientY);
    setPersonMenu({ items, x: local.x, y: local.y });
  };

  // The item a menu is for: the same for a right-click on it and for a panel beside the view that asks (viewActions.ts).
  const menuEvent = (id: string | undefined): SchedulerUiEvent | undefined =>
    menuSubject(id, { events: allEvents, undated: props.undatedEvents, undatedOpens: itemOpensRecord(props) });

  /*
   * What a panel beside the view asks of the board (BoardViewActions): the item's own menu, opened as a right-click
   * opens it, and an item or the marked day scrolled into sight inside the board's body.
   */
  const viewActions: BoardViewActions = {
    openItemMenu: (id, at, origin) => {
      const event = menuEvent(id);
      if (!event || isGhostEvent(event)) {
        return false;
      }
      clearHover();
      const local = toLocal(at.clientX, at.clientY);
      openMenu(event, local.x, local.y, origin);
      return true;
    },
    revealItem: (id) => {
      const layout = layoutRef.current;
      const view = layout?.ownerDocument.defaultView;
      if (!layout || !view) {
        return;
      }
      // Once the selection has drawn: the item's bar, chip or card, where the view or the side list holds one.
      view.requestAnimationFrame(() => {
        const item = [...layout.querySelectorAll<HTMLElement>("[data-event-id]")].find((candidate) => candidate.dataset["eventId"] === id);
        if (item) {
          scrollIntoSight(item, layout);
        }
      });
    },
    revealMarkedDay: () => {
      const layout = layoutRef.current;
      const view = layout?.ownerDocument.defaultView;
      if (!layout || !view) {
        return;
      }
      // Once the header has drawn the mark on the new day.
      view.requestAnimationFrame(() =>
        view.requestAnimationFrame(() => {
          const day = layout.querySelector<HTMLElement>('[data-day-pick="marked"]');
          if (day) {
            scrollToDay(day, layout);
          }
        }),
      );
    },
  };

  const handleContextMenu = (
    contextEvent: React.MouseEvent<HTMLDivElement>,
  ): void => {
    const event = menuEvent((contextEvent.target as HTMLElement | null)?.closest<HTMLElement>("[data-event-id]")?.dataset["eventId"]);
    if (!event) {
      openPersonMenu(contextEvent);
      return;
    }
    if (isGhostEvent(event)) {
      return;
    }
    contextEvent.preventDefault();
    clearHover();
    const origin =
      (contextEvent.target as HTMLElement | null)?.closest<HTMLElement>("[data-event-id]") ?? undefined;
    // From the keyboard (the menu key, Shift+F10) the menu opens at the
    // shift, not at a pointer that is somewhere else.
    const keyboard = contextEvent.clientX === 0 && contextEvent.clientY === 0;
    const rect = keyboard ? origin?.getBoundingClientRect() : undefined;
    const local = rect
      ? toLocal(rect.left, rect.bottom)
      : toLocal(contextEvent.clientX, contextEvent.clientY);
    openMenu(event, local.x, local.y, origin);
  };

  // Lane bars open the same context menu on a plain click: the ruled
  // entry points are right-click and click, and a per-bar ellipsis
  // would not fit a dense lane.
  const handleLaneClick = (
    clickEvent: React.MouseEvent<HTMLDivElement>,
  ): void => {
    const target = clickEvent.target as HTMLElement | null;
    if (!target?.closest(".chrona-sched__lane-bar")) {
      return;
    }
    const event = findEvent(clickEvent.target);
    if (!event || isGhostEvent(event)) {
      return;
    }
    clearHover();
    const local = toLocal(clickEvent.clientX, clickEvent.clientY);
    openMenu(event, local.x, local.y, target.closest<HTMLElement>("[data-event-id]") ?? undefined);
  };

  // What the pointer is over, for the hover card: an item of the board, and for a host that asks (hoverUndated) an
  // item of the side list with no date yet.
  const findHovered = (target: EventTarget | null): SchedulerUiEvent | undefined => {
    const found = findEvent(target);
    if (found || props.hoverUndated !== true) {
      return found;
    }
    const id = (target as HTMLElement | null)?.closest<HTMLElement>("[data-event-id]")?.dataset["eventId"];
    return id ? props.undatedEvents?.find((candidate) => candidate.id === id) : undefined;
  };

  /*
   * What a target belongs to, for the hover card and the pencil: an item (as findHovered finds it), or, for a host
   * that gives resources a card or a pencil, a resource's name cell. The pencil drawn beside an item stands for that
   * item. For a host with neither, only items are found, as before.
   */
  const pencilOpensResources = props.recordPencil !== undefined && resourceOpens(props);
  const pencilOpensItems = props.recordPencil !== undefined && props.onOpenRecord !== undefined;
  const subjectOf = (target: EventTarget | null): HoverSubject | undefined => {
    const node = target as HTMLElement | null;
    if (pencilAt && node?.closest?.(".chrona-sched__pencil--beside")) {
      return pencilAt.subject;
    }
    // An extension's row summary is its own hover target (TimelineExtension.rowSummary): no card opens over it.
    if (node?.closest?.("[data-hover-own]")) {
      return undefined;
    }
    const element = node?.closest?.<HTMLElement>("[data-event-id]");
    const event = findHovered(target);
    if (event && element) {
      return isGhostEvent(event) ? undefined : { element, event };
    }
    if (props.resourceCard === undefined && !pencilOpensResources) {
      return undefined;
    }
    const cell = node?.closest?.<HTMLElement>("[data-resource-id]");
    const resource = cell ? resourcesById.get(cell.dataset.resourceId ?? "") : undefined;
    return cell && resource ? { element: cell, resource } : undefined;
  };

  /*
   * The resource's cell the focus is in while it is on a hover target of its own in that cell (an extension's row
   * summary, ownTargetCell), for a host whose pencil opens resources: the cell's pencil stays for it, so Tab reaches
   * the pencil from there, and no card opens over the summary. For every other host and target: nothing.
   */
  const ownCellOf = (target: EventTarget | null): HoverSubject | undefined => {
    const cell = pencilOpensResources ? ownTargetCell(target as HTMLElement | null) : undefined;
    const resource = cell ? resourcesById.get(cell.dataset.resourceId ?? "") : undefined;
    return cell && resource ? { element: cell, resource } : undefined;
  };

  // The pencil for a subject: in a resource's cell, or beside an item wide enough for it. None for a host with no pencil.
  const pencilFor = (subject: HoverSubject | undefined): PencilState | undefined => {
    if (!subject || (subject.event ? !pencilOpensItems : !pencilOpensResources)) {
      return undefined;
    }
    const place = pencilPlace(subject.element, roomAtEnd(subject.element));
    const container = place?.kind === "corner" ? subject.element : subject.element.parentElement;
    return place && container ? { container, place, subject } : undefined;
  };
  const showPencil = (subject: HoverSubject | undefined): void => {
    if (props.recordPencil === undefined) {
      return;
    }
    const next = pencilFor(subject);
    setPencilAt((current) => (current?.subject.element === next?.subject.element && current?.place.kind === next?.place.kind ? current : next));
  };

  // The hover card of a subject, after a wait: an item's, or a resource's where the host gives it one.
  const showCard = (subject: HoverSubject, delayMs: number): void => {
    hoverWaits.open(() => {
      const wrapperRect = wrapperRef.current?.getBoundingClientRect();
      const elementRect = subject.element.getBoundingClientRect();
      if (!wrapperRect) {
        return;
      }
      const anchor = {
        height: elementRect.height,
        left: elementRect.left - wrapperRect.left,
        top: elementRect.top - wrapperRect.top,
        width: elementRect.width,
      };
      const bounds = { height: wrapperRect.height, width: wrapperRect.width };
      hoverElementRef.current = subject.element;
      // A card that is about to close (the pointer or the focus just left another one) does not take this one with it.
      keepHover();
      if (subject.event) {
        setResourceHover(undefined);
        setHover({
          anchor,
          bounds,
          event: subject.event,
          // An item with no room for the pencil: its card holds it.
          ...(pencilOpensItems && pencilPlace(subject.element, roomAtEnd(subject.element)) === undefined ? { pencilInCard: true } : {}),
        });
        return;
      }
      setHover(undefined);
      setResourceHover({ anchor, bounds, grows: subject.element.classList.contains("chrona-sched__vertical-title") ? "under" : "after", resource: subject.resource });
    }, delayMs);
  };
  const cardShownFor = (subject: HoverSubject): boolean =>
    subject.event ? hover?.event.id === subject.event.id : resourceHover?.resource.id === subject.resource.id;
  const hasCard = (subject: HoverSubject): boolean => subject.event !== undefined || props.resourceCard?.(subject.resource) !== undefined;

  // A press outside the open card (noHoverWhilePressed): the card, and one about to open, close before a drag begins.
  const handlePressForHover = (downEvent: React.PointerEvent<HTMLDivElement>): void => {
    if ((downEvent.target as HTMLElement | null)?.closest(".chrona-sched__hover-card")) {
      return;
    }
    clearHover();
  };

  const handleMouseOver = (overEvent: React.MouseEvent<HTMLDivElement>): void => {
    if (drag.session || menu || dialogEvent) {
      return;
    }
    // A button held: a drag in some view mode. No card opens, and one open or waiting closes (noHoverWhilePressed).
    if (props.noHoverWhilePressed === true && overEvent.buttons !== 0) {
      clearHover();
      return;
    }
    // The keyboard's focus is in the open card: the pointer neither closes it nor opens another.
    if (focusInCard()) {
      return;
    }
    // On a card that offers an action, the card keeps itself open (EventHoverCard).
    if (hoverHasAction && (overEvent.target as HTMLElement | null)?.closest(".chrona-sched__hover-card")) {
      keepHover();
      return;
    }
    const subject = subjectOf(overEvent.target);
    showPencil(subject ?? focusSubjectRef.current);
    if (!subject || !hasCard(subject)) {
      leaveHover();
      return;
    }
    if (cardShownFor(subject)) {
      keepHover();
      return;
    }
    showCard(subject, hoverDelayMs);
  };

  const handleMouseOut = (outEvent: React.MouseEvent<HTMLDivElement>): void => {
    const from = subjectOf(outEvent.target);
    const to = subjectOf(outEvent.relatedTarget);
    if (from && subjectKey(from) !== subjectKey(to)) {
      if (hasCard(from)) {
        leaveHover();
      }
      // The pointer left the board's items: the pencil goes back to what the focus is on, if anything.
      if (!to) {
        showPencil(focusSubjectRef.current);
      }
    }
  };

  /*
   * The focus, for a host that asks for the pencil or for the card on focus (recordPencil, hoverOnFocus): the pencil
   * shows on the item or the resource's cell that holds the focus, and the card shows for it when the keyboard put
   * the focus there. Both leave with the focus. For every other host these do nothing.
   */
  const followsFocus = props.recordPencil !== undefined || props.hoverOnFocus === true;
  const handleFocus = (focusEvent: React.FocusEvent<HTMLDivElement>): void => {
    if (!followsFocus || drag.session || menu || dialogEvent) {
      return;
    }
    const subject = subjectOf(focusEvent.target);
    // On a row summary in a resource's cell: the cell's pencil stays, and the cell's card leaves the summary to its own tooltip.
    const ownCell = subject ? undefined : ownCellOf(focusEvent.target);
    focusSubjectRef.current = subject ?? ownCell;
    if (ownCell) {
      showPencil(ownCell);
      if (props.hoverOnFocus === true) {
        leaveHover();
      }
      return;
    }
    if (!subject) {
      return;
    }
    showPencil(subject);
    let byKeyboard = false;
    try {
      byKeyboard = (focusEvent.target as HTMLElement).matches(":focus-visible");
    } catch {
      // A browser with no :focus-visible: the card follows the pointer alone there.
    }
    if (props.hoverOnFocus === true && byKeyboard && hasCard(subject) && !cardShownFor(subject)) {
      showCard(subject, 0);
    }
  };
  const handleBlur = (blurEvent: React.FocusEvent<HTMLDivElement>): void => {
    if (!followsFocus) {
      return;
    }
    // The focus left the card: for anything but the card's own item, the card closes.
    const left = props.hoverOnFocus === true ? (blurEvent.target as HTMLElement | null)?.closest?.<HTMLElement>(".chrona-sched__hover-card") : undefined;
    if (left) {
      const next = blurEvent.relatedTarget as HTMLElement | null;
      const item = hoverElementRef.current;
      if (!next || !(left.contains(next) || item === next || item?.contains(next) || next.closest(".chrona-sched__pencil") !== null)) {
        // The item's pencil stayed while the focus was in its card: it leaves with the focus now.
        focusSubjectRef.current = undefined;
        setPencilAt((current) => (current?.subject.element === item ? undefined : current));
        clearHover();
      }
      return;
    }
    const from = focusSubjectRef.current;
    const to = subjectOf(blurEvent.relatedTarget) ?? ownCellOf(blurEvent.relatedTarget);
    if (!from || subjectKey(from) === subjectKey(to)) {
      return;
    }
    // The focus went into the card (its pencil, its Try again): the card stays, and so does the item's pencil, which
    // is what Tab reaches next after the card.
    if (props.hoverOnFocus === true && (blurEvent.relatedTarget as HTMLElement | null)?.closest?.(".chrona-sched__hover-card")) {
      return;
    }
    focusSubjectRef.current = undefined;
    setPencilAt((current) => (current?.subject.element === from.element ? undefined : current));
    if (props.hoverOnFocus === true) {
      leaveHover();
    }
  };

  /*
   * The keyboard's way into the open card, for a host whose card follows the focus (hoverOnFocus): a card that holds a
   * button (a failed read's Try again, a narrow item's pencil, a mark's action) comes straight after its item in the
   * Tab order, and Esc closes it (hoverCardKey). For every other host this does nothing.
   */
  const handleCardKey = (keyEvent: React.KeyboardEvent<HTMLDivElement>): void => {
    if (props.hoverOnFocus !== true || (keyEvent.key !== "Tab" && keyEvent.key !== "Escape") || (!hover && !resourceHover)) {
      return;
    }
    const cardElement = openCard();
    const item = hoverElementRef.current;
    const target = keyEvent.target as HTMLElement;
    if (!cardElement || !item || !item.isConnected) {
      return;
    }
    const inCard = cardElement.contains(target);
    if (!inCard && target !== item) {
      return;
    }
    const buttons = Array.from(cardElement.querySelectorAll<HTMLElement>("button:not([disabled])"));
    const move = hoverCardKey(keyEvent, {
      buttons: buttons.length,
      first: target === buttons[0],
      last: target === buttons[buttons.length - 1],
      on: inCard ? "card" : "item",
    });
    if (move === "intoCard") {
      keyEvent.preventDefault();
      buttons[0]?.focus();
    } else if (move === "backToItem") {
      keyEvent.preventDefault();
      item.focus();
    } else if (move === "pastCard") {
      // What follows the item: its own pencil, which stayed while the focus was in the card. With none, the focus
      // goes back to the item and the browser's own Tab goes on from there.
      const own = pencilAt && pencilAt.subject.element === item ? pencilAt.container.querySelector<HTMLElement>(".chrona-sched__pencil") : null;
      if (own) {
        keyEvent.preventDefault();
        own.focus();
      } else {
        item.focus();
      }
    } else if (move === "close") {
      keyEvent.preventDefault();
      if (inCard) {
        item.focus();
      }
      clearHover();
    }
  };

  /*
   * A button of the open card pressed by the keyboard (a click with no pointer), for a host whose card follows the
   * focus: the focus goes back to the card's item first. The button may leave with what it did (Try again, once the
   * read runs), and a focus that stayed on it would be lost with it. A row's link (HoverCardEntry.link) gives the
   * focus back however it was pressed: it opens a page elsewhere, and a focus left on it would hold the card open
   * after the pointer has gone.
   */
  const handleCardClick = (clickEvent: React.MouseEvent<HTMLDivElement>): void => {
    const target = clickEvent.target as HTMLElement | null;
    if (clickEvent.detail !== 0 && !target?.closest?.(".chrona-sched__hover-card-link")) {
      return;
    }
    const item = hoverElementRef.current;
    if (item?.isConnected && target?.closest?.(".chrona-sched__hover-card")) {
      item.focus();
    }
  };

  // The element that holds the pencil says so, so its own content makes room for it; a pencil whose element left the
  // page (the board read again) goes with it.
  const pencilElement = pencilAt?.subject.element;
  React.useEffect(() => {
    if (!pencilElement) {
      return undefined;
    }
    pencilElement.setAttribute("data-pencil", "");
    return () => pencilElement.removeAttribute("data-pencil");
  }, [pencilElement]);
  React.useEffect(() => {
    if (pencilAt && !pencilAt.subject.element.isConnected) {
      setPencilAt(undefined);
    }
  });

  /*
   * For a host whose double-click opens the record (openRecordOnDoubleClick): an item with no date yet, in the side
   * list, is found too. Its record opens on a double-click and on Enter, and its menu holds Open record alone, since
   * the board's own dialog has no date to show for it. For every other host this finds nothing, as before.
   */
  const findUndated = (target: EventTarget | null): SchedulerUiEvent | undefined => {
    if (!itemOpensRecord(props)) {
      return undefined;
    }
    const id = (target as HTMLElement | null)?.closest<HTMLElement>("[data-event-id]")?.dataset["eventId"];
    return id ? props.undatedEvents?.find((candidate) => candidate.id === id) : undefined;
  };

  // A double-click or Enter on an item: the board's dialog, or the record's own form for a host that asks for it.
  // One function over the renders, calling this render's: the Roster grid takes it on Enter and redraws for nothing.
  const openItem = useLatestHandler((event: SchedulerUiEvent): void => {
    if (itemOpensRecord(props) && props.onOpenRecord) {
      clearHover();
      leavingFullScreen(props.onOpenRecord)(event);
      return;
    }
    openDialog(event);
  });

  /*
   * For a host that opens a resource's record (onOpenResource): the resource whose name cell the target is in. The
   * open row is no resource and is not found. For every other host this finds nothing, as before.
   */
  const findResource = (target: EventTarget | null): { readonly cell: HTMLElement; readonly resource: SchedulerResource } | undefined => {
    if (!resourceOpens(props)) {
      return undefined;
    }
    const cell = (target as HTMLElement | null)?.closest<HTMLElement>("[data-resource-id]");
    const resource = cell ? resourcesById.get(cell.dataset.resourceId ?? "") : undefined;
    return cell && resource ? { cell, resource } : undefined;
  };

  const openResource = (resource: SchedulerResource): void => {
    if (props.onOpenResource) {
      clearHover();
      leavingFullScreen(props.onOpenResource)(resource);
    }
  };

  const handleDoubleClick = (
    clickEvent: React.MouseEvent<HTMLDivElement>,
  ): void => {
    const event = findEvent(clickEvent.target) ?? findUndated(clickEvent.target);
    if (event) {
      openItem(event);
      return;
    }
    const named = findResource(clickEvent.target);
    if (named) {
      openResource(named.resource);
    }
  };

  // Enter on a focused item of the side list opens its record, for a host whose double-click does.
  const handleItemKey = (keyEvent: React.KeyboardEvent<HTMLDivElement>): void => {
    if (keyEvent.key !== "Enter") {
      return;
    }
    // Enter on a resource's focused name opens its record, for a host that opens one; not from a control inside the cell.
    const named = findResource(keyEvent.target);
    if (named && named.cell === keyEvent.target) {
      keyEvent.preventDefault();
      openResource(named.resource);
      return;
    }
    if (!itemOpensRecord(props)) {
      return;
    }
    if (!(keyEvent.target as HTMLElement | null)?.closest(".chrona-sched__unscheduled-item")) {
      return;
    }
    const event = findEvent(keyEvent.target) ?? findUndated(keyEvent.target);
    if (event) {
      keyEvent.preventDefault();
      openItem(event);
    }
  };

  const buildMenuItems = (event: SchedulerUiEvent): readonly ContextMenuItem[] => {
    const items: ContextMenuItem[] = [];
    // The single Pin item that unpins: its action is Unpin, under the id Pin has always had.
    const unpinning = new Set<ContextMenuItem>();
    // Each item as the host dresses it for its action (props.eventMenu); without one, the same items.
    const dressed = (list: readonly ContextMenuItem[]): readonly ContextMenuItem[] =>
      props.eventMenu === undefined
        ? list
        : list.map((item) => {
            const action = unpinning.has(item) ? "unpin" : (EVENT_MENU_ACTIONS as readonly string[]).includes(item.id) ? (item.id as EventMenuAction) : undefined;
            return action === undefined ? item : dressMenuItem(item, action, props.eventMenu);
          });
    // An item with no date yet (findUndated): its record's form is the one thing to open.
    if (event.undated && itemOpensRecord(props) && props.onOpenRecord) {
      const openRecord = leavingFullScreen(props.onOpenRecord);
      return dressed([{ id: "open-record", label: strings.menuOpenRecord, onSelect: () => openRecord(event) }]);
    }
    // "Why not…?" on a shift that has not started (A2, DR2 call 1).
    const whyNotItem: ContextMenuItem | undefined = askableShift(event)
      ? { id: "why-not", label: strings.menuWhyNot, onSelect: () => openWhyNot(event.id, menu?.origin) }
      : undefined;
    if (reviewing) {
      // The board's own edit first, then the record's form.
      items.push({ id: "open", label: strings.menuOpen, onSelect: () => openDialog(event) });
      if (props.onOpenRecord) {
        const openRecord = leavingFullScreen(props.onOpenRecord);
        items.push({
          id: "open-record",
          label: strings.menuOpenRecord,
          onSelect: () => openRecord(event),
        });
      }
      const change = proposalChanges?.find(
        (candidate) => candidate.current.id === event.id,
      );
      if (change && !outOfDateIds.has(change.current.id)) {
        const dropped = droppedChangeIds.has(change.current.id);
        items.push({
          id: dropped ? "keep-change" : "drop-change",
          label: dropped ? strings.proposalKeepChange : strings.proposalDropChange,
          onSelect: () => toggleDropped(change),
        });
      }
      if (whyNotItem) {
        items.push(whyNotItem);
      }
      return dressed(items);
    }
    // The board's own edit first, then the record's form.
    items.push({ id: "open", label: strings.menuOpen, onSelect: () => openDialog(event) });
    if (props.onOpenRecord) {
      const openRecord = leavingFullScreen(props.onOpenRecord);
      items.push({
        id: "open-record",
        label: strings.menuOpenRecord,
        onSelect: () => openRecord(event),
      });
    }
    if (whyNotItem) {
      items.push(whyNotItem);
    }
    // An extension's own items for the shift, such as marking its person absent.
    const extensionItems = boardExtension?.shiftMenu?.(event) ?? [];
    items.push(...extensionItems);
    // After the extension's items, the edits start a group of their own.
    const editsFrom = extensionItems.length > 0 ? items.length : undefined;
    // A pin holds an open shift too: the solver leaves it open.
    if (canEdit && props.onTogglePin) {
      const setPinned = (
        targets: readonly SchedulerUiEvent[],
        pinned: boolean,
      ): void => {
        if (props.onSetPinned) {
          props.onSetPinned(targets, pinned);
          return;
        }
        for (const target of targets) {
          props.onTogglePin?.(target);
        }
      };
      const inSelection =
        selectedIdSet.has(event.id) && selectedIdSet.size > 1;
      if (!inSelection) {
        const pinItem: ContextMenuItem = {
          id: "pin",
          label: showsPin(event) ? strings.menuUnpin : strings.menuPin,
          onSelect: () => setPinned([event], !showsPin(event)),
        };
        if (showsPin(event)) {
          unpinning.add(pinItem);
        }
        items.push(pinItem);
      } else {
        // A mixed selection offers both directions, each acting only on
        // the members that actually change.
        const selected = props.events.filter((candidate) =>
          selectedIdSet.has(candidate.id),
        );
        const toPin = selected.filter((candidate) => !showsPin(candidate));
        const toUnpin = selected.filter((candidate) => showsPin(candidate));
        if (toPin.length > 0) {
          items.push({
            id: "pin",
            label:
              toPin.length === 1
                ? strings.menuPin
                : formatString(strings.menuPinCount, {
                    count: toPin.length,
                  }),
            onSelect: () => setPinned(toPin, true),
          });
        }
        if (toUnpin.length > 0) {
          items.push({
            id: "unpin",
            label:
              toUnpin.length === 1
                ? strings.menuUnpin
                : formatString(strings.menuUnpinCount, {
                    count: toUnpin.length,
                  }),
            onSelect: () => setPinned(toUnpin, false),
          });
        }
      }
    }
    if (
      canEdit &&
      (props.onEventsChange || props.onEventChange) &&
      event.status !== "needsCover"
    ) {
      // Field Service-style explicit group actions: act on the whole
      // selection when the right-clicked event is part of one. Locked
      // members sit out PER DIMENSION - "Move to..." only changes times,
      // so a resource-locked booking still moves; "Reassign to..." only
      // changes the assignee, so a time-locked booking still reassigns.
      // A fully locked event yields two empty lists and neither action.
      const inSelection =
        selectedIdSet.has(event.id) && selectedIdSet.size > 1;
      const candidates = inSelection
        ? props.events.filter(
            (candidate) =>
              selectedIdSet.has(candidate.id) &&
              candidate.status !== "needsCover",
          )
        : [event];
      // "Move to…" changes the time: an item that keeps its time (SchedulerUiEvent.moves "row") sits it out.
      const reassignTargets = candidates.filter((candidate) => !isPinned(candidate));
      const moveTargets = reassignTargets.filter((candidate) => !isTimeLocked(candidate));
      if (moveTargets.length > 0) {
        items.push({
          id: "move-to",
          label:
            moveTargets.length === 1
              ? strings.menuMoveTo
              : formatString(strings.menuMoveToCount, {
                  count: moveTargets.length,
                }),
          onSelect: () => setGroupAction({ events: moveTargets, kind: "move" }),
        });
      }
      if (reassignTargets.length > 0) {
        items.push({
          id: "reassign-to",
          label:
            reassignTargets.length === 1
              ? strings.menuReassign
              : formatString(strings.menuReassignCount, {
                  count: reassignTargets.length,
                }),
          onSelect: () =>
            setGroupAction({ events: reassignTargets, kind: "reassign" }),
        });
      }
    }
    if (
      canEdit &&
      props.onUnscheduleEvent &&
      event.status !== "needsCover" &&
      !isDeleteLocked(event)
    ) {
      // Inside a multi-selection it unschedules the set, as the other set actions do; pinned and open ones sit out.
      const groupUnschedule = selectedIdSet.has(event.id) && selectedIdSet.size > 1;
      const unscheduleTargets = groupUnschedule
        ? props.events.filter(
            (candidate) =>
              selectedIdSet.has(candidate.id) && candidate.status !== "needsCover" && !isDeleteLocked(candidate),
          )
        : [event];
      items.push({
        id: "unschedule",
        label:
          unscheduleTargets.length > 1
            ? formatString(strings.menuUnscheduleCount, { count: unscheduleTargets.length })
            : strings.menuUnschedule,
        onSelect: () => setPendingUnschedule(unscheduleTargets),
      });
    }
    if (canEdit && props.onDeleteEvent && !isDeleteLocked(event)) {
      // Right-clicking inside a multi-selection deletes the whole group;
      // pinned members are protected and sit deletion out.
      const groupDelete =
        selectedIdSet.has(event.id) && selectedIdSet.size > 1;
      const selectedEvents = props.events.filter(
        (candidate) => selectedIdSet.has(candidate.id) && !isDeleteLocked(candidate),
      );
      items.push({
        danger: true,
        // Delete stands apart from the edits before it.
        dividerBefore: true,
        id: "delete",
        label: groupDelete
          ? formatString(strings.menuDeleteCount, {
              count: selectedEvents.length,
            })
          : strings.delete,
        onSelect: () =>
          requestDelete(groupDelete ? selectedEvents : [event]),
      });
    }
    const grouped = dressed(items).map((item, index) =>
      index === editsFrom && index > 0 && !item.dividerBefore ? { ...item, dividerBefore: true } : item,
    );
    return grouped.concat(
      props.contextMenuItems?.(event) ?? [],
      loadedMenuItems?.eventId === event.id ? loadedMenuItems.items : [],
    );
  };

  // A host whose open work is in the side list alone (openWorkInSideListOnly): no layout draws it, each keeps the list.
  const sideListOnly = props.openWorkInSideListOnly === true;
  const panelAllowed =
    (props.view === "timeline" || props.view === "topDown" || (props.view === "roster" && (props.openWorkInEveryLayout === true || sideListOnly))) &&
    props.unscheduledEvents !== undefined;
  // While a proposal is reviewed with nothing left open, the empty panel gives its width to the board.
  const nothingOpen = (boardUnscheduled?.length ?? 0) + (props.undatedEvents?.length ?? 0) === 0;
  const showPanel = panelAllowed && !(reviewing && nothingOpen);

  // The extension's way out of an empty board (nobody on it), under the board's message.
  // Each slot's answer is kept while the slot and the board state are the same (steadyBoard.ts).
  const emptyAction = useSlotAnswer(extension?.empty, boardState);
  // The Roster grid's extension; its day marks put the decorations in the legend too.
  const rosterExtension = useSlotAnswer(props.view === "roster" ? extension?.roster : undefined, boardState);
  const renderView = (): JSX.Element => {
    if (props.view === "roster") {
      return (
        <ChronaRoster
          changesOnly={preview !== undefined && changesOnly}
          editable={canEdit}
          emptyAction={emptyAction}
          events={boardEvents}
          extension={rosterExtension}
          hourFormat={props.hourFormat}
          onCellCreate={canCreate ? handleCellCreate : undefined}
          onEventChange={props.onEventChange}
          onEventClick={props.onEventClick}
          {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
          onEventOpen={openItem}
          openEvents={sideListOnly ? undefined : boardUnscheduled}
          openResourceId={props.unassignedResourceId}
          resources={props.resources}
          showWeekends={props.showWeekends}
          statusColorRules={props.statusColorRules}
          {...(props.rosterTakesWorkListDrops === true ? { takesWorkListDrops: true } : {})}
          snapMinutes={effectiveSlotMinutes}
          {...(props.minutesLength !== undefined ? { minutesLength: props.minutesLength } : {})}
          {...(props.dayStartMinutes !== undefined ? { dayStartMinutes: props.dayStartMinutes } : {})}
          today={props.today}
          {...(viewPanel?.day ? { panelDay: viewPanel.day } : {})}
          onDragAim={props.onDragAim}
          validateChange={dragCheck}
          window={props.window}
        />
      );
    }
    if (props.view === "topDown") {
      return (
        <TopDownView
          {...(props.topDownDecorations === undefined ? {} : { decorations: props.topDownDecorations })}
          draftRange={draftRange}
          editable={canEdit}
          pickReadOnly={props.pickReadOnly}
          {...(props.readOnlyNote === undefined ? {} : { readOnlyNote: props.readOnlyNote })}
          emptyAction={emptyAction}
          events={boardEvents}
          hourFormat={props.hourFormat}
          onDraftRange={canCreate ? handleDraftRange : undefined}
          onEventChange={props.onEventChange}
          onEventClick={props.onEventClick}
          {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
          openColumn={
            props.openWorkInEveryLayout === true && !sideListOnly && props.unassignedResourceId !== undefined && boardUnscheduled !== undefined
              ? { events: boardUnscheduled, resourceId: props.unassignedResourceId, title: strings.rosterOpenShifts }
              : undefined
          }
          pxPerHourVertical={pxPerHourVertical}
          {...(props.previewLabelInFreeSpace === true ? { previewLabelInFreeSpace: true } : {})}
          resources={props.resources}
          slotMinutes={effectiveSlotMinutes}
          snapMinutes={effectiveSlotMinutes}
          statusColorRules={props.statusColorRules}
          today={props.today}
          onDragAim={props.onDragAim}
          validateChange={dragCheck}
          window={props.window}
        />
      );
    }
    if (props.view === "day" || props.view === "week") {
      return (
        <DayColumnsView
          editable={canEdit}
          events={allEvents}
          hourFormat={props.hourFormat}
          onEventChange={props.onEventChange}
          onEventClick={props.onEventClick}
          {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
          pxPerHourVertical={pxPerHourVertical}
          resources={props.resources}
          showWeekends={props.showWeekends}
          slotMinutes={effectiveSlotMinutes}
          snapMinutes={effectiveSlotMinutes}
          statusColorRules={props.statusColorRules}
          today={props.today}
          onDragAim={props.onDragAim}
          validateChange={dragCheck}
          window={props.window}
        />
      );
    }
    if (props.view === "month") {
      return (
        <MonthView
          anchor={props.window.start}
          editable={canEdit}
          events={allEvents}
          onEventChange={props.onEventChange}
          onEventClick={props.onEventClick}
          {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
          showWeekends={props.showWeekends}
          statusColorRules={props.statusColorRules}
          today={props.today}
          validateChange={dragCheck}
          weekStartsOn={props.weekStartsOn}
        />
      );
    }
    if (props.view === "agenda") {
      return (
        <AgendaView
          events={allEvents}
          onEventClick={props.onEventClick}
          {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
          resources={props.resources}
          window={props.window}
        />
      );
    }
    return (
      <ChronaTimeline
        {...(viewPanel?.day ? { panelDay: viewPanel.day } : {})}
        periodBoundaries={periodBoundaries}
        weekStartsOn={props.weekStartsOn}
        config={effectiveConfig}
        decorations={props.decorations}
        draftRange={draftRange}
        editable={canEdit}
        emptyAction={emptyAction}
        events={boardEvents}
        extension={extension?.timeline?.(boardState)}
        groupBy={props.groupBy}
        groupColor={props.groupColor}
        hourFormat={props.hourFormat}
        initialScrollHour={props.initialScrollHour}
        initialScrollDate={props.initialScrollDate}
        {...(props.timelineEdgeDays === true ? { edgeDays: true } : {})}
        {...(props.wholeBarTimes === true ? { wholeBarTimes: true } : {})}
        {...(props.previewLabelInFreeSpace === true ? { previewLabelInFreeSpace: true } : {})}
        labelColumnWidth={props.resourceColumnWidth}
        now={props.now}
        onDeleteEvent={
          props.onDeleteEvent
            ? (event) => requestDelete([event])
            : undefined
        }
        onDeleteEvents={
          props.onDeleteEvent || props.onDeleteEvents
            ? (doomed) => requestDelete(doomed)
            : undefined
        }
        onDraftRange={canCreate ? handleDraftRange : undefined}
        onEventChange={props.onEventChange}
        onEventsChange={props.onEventsChange}
        onEventClick={props.onEventClick}
        pickReadOnly={props.pickReadOnly}
        {...(props.readOnlyNote === undefined ? {} : { readOnlyNote: props.readOnlyNote })}
        onLabelColumnWidthChange={props.onResourceColumnWidthChange}
        onOpenEvent={openItem}
        onSelectionChange={props.onSelectionChange}
        onZoomChange={props.onZoomChange}
        resources={props.resources}
        scrollToRequest={scrollRequest}
        {...(props.listClickLeadsIn === true ? { scrollLeadsIn: true } : {})}
        {...(props.timelineRevealsListDrag === true ? { revealsListDrag: true } : {})}
        selectedEventIds={props.selectedEventIds}
        slotMinutes={effectiveSlotMinutes}
        statusColorRules={props.statusColorRules}
        tagColors={props.tagColors}
        unscheduledEvents={sideListOnly ? undefined : boardUnscheduled}
        today={props.today}
        onDragAim={props.onDragAim}
        onRowsInView={props.onRowsInView}
        validateChange={dragCheck}
        window={props.window}
      />
    );
  };


  /*
   * The roster period the planner is in: derived from config plus the
   * navigation anchor (window start when no toolbar). Boundaries mark
   * where one block ends on the canvas.
   */
  const currentPeriod = React.useMemo(
    () =>
      props.periodConfig
        ? periodContaining(
            props.periodConfig,
            props.anchor ?? props.window.start,
          )
        : undefined,
    [props.anchor, props.periodConfig, props.window.start],
  );
  const periodBoundaries = React.useMemo(
    () =>
      props.periodConfig
        ? periodBoundariesInRange(
            props.periodConfig,
            props.window.start,
            props.window.end,
          )
        : undefined,
    [props.periodConfig, props.window.end, props.window.start],
  );
  const periodDay = React.useMemo(
    () =>
      currentPeriod
        ? dayOfPeriod(currentPeriod, props.anchor ?? props.window.start)
        : undefined,
    [currentPeriod, props.anchor, props.window.start],
  );
  const formatPeriodDate = (date: Date): string =>
    formatDateLabel(date, dateNamesFrom(strings));
  const stepToPeriod = (direction: -1 | 1): void => {
    if (!props.periodConfig || !props.onAnchorChange) {
      return;
    }
    const next = stepPeriod(
      props.periodConfig,
      props.anchor ?? props.window.start,
      direction,
    );
    props.onAnchorChange(next.start);
  };

  const handleNewEvent = (): void => {
    // From the toolbar no row is picked: the draft belongs to nobody yet, the host's unassigned lane,
    // else the first row when the host has none.
    const resourceId = props.unassignedResourceId ?? props.resources[0]?.id;
    if (!resourceId) {
      return;
    }
    const inView = (date: Date): boolean =>
      date.getTime() >= props.window.start.getTime() && date.getTime() < props.window.end.getTime();
    // Today at 09:00 on the board's clock when today is in view, else the window's first day.
    const day = props.today && inView(props.today) ? props.today : props.window.start;
    const start = new Date(day.getTime());
    start.setHours(9, 0, 0, 0);
    if (!inView(start)) {
      start.setTime(props.window.start.getTime());
    }
    openDraft({
      end: new Date(start.getTime() + 3_600_000),
      resourceId,
      start,
    });
  };

  /*
   * Design R10: what each change fixes or adds, from the run's analysis,
   * on the reviewed changes whatever the planner drops (A14).
   */
  const nameOfResource = React.useCallback(
    (resourceId: string): string => resourceNameById.get(resourceId) ?? resourceId,
    [resourceNameById],
  );
  const changeReasons = React.useMemo(
    () =>
      proposalChanges && review
        ? proposalReasons(proposalChanges, props.proposal?.analysis, {
            eventsById: proposalEventsById,
            hourFormat: props.hourFormat,
            locale: props.locale,
            nameOf: nameOfResource,
            strings,
            toInstant: props.toInstant,
          })
        : undefined,
    [nameOfResource, proposalChanges, proposalEventsById, props.locale, props.proposal, props.toInstant, review, strings],
  );
  const personFixes = React.useMemo(
    () => (proposalChanges && review ? personFixCounts(proposalChanges, props.proposal?.analysis) : undefined),
    [proposalChanges, props.proposal, review],
  );

  /*
   * "Why not…?" (E2, A2; design DR2 calls 1 to 4, 11, 12, DR2-Q2, Pass
   * 6): a question on a shift that has not started, from its menu or its
   * change-list entry, about the roster as it would be applied (A14). It
   * is answered at the top of the change list, or in the side panel on
   * its own when no proposal is open. Each request carries the roster's
   * version, so an answer for a roster that has changed since is never
   * shown as current (S4-2). On the current roster the answer offers an
   * assign or a swap; during review it offers nothing.
   */
  const whyNotExtension = boardExtension?.whyNot;
  const askableShift = (event: SchedulerUiEvent): boolean =>
    whyNotExtension !== undefined &&
    !isGhostEvent(event) &&
    event.undated !== true &&
    (whyNotExtension.now === undefined || event.start >= whyNotExtension.now) &&
    (!props.proposal || (event.start >= reviewPeriod.start && event.start < reviewPeriod.end));
  const whyNotShift = whyNot ? appliedAll.find((event) => event.id === whyNot.shiftId) : undefined;
  const whyNotWindow = whyNotShift
    ? props.proposal
      ? reviewPeriod
      : props.periodConfig
        ? periodContaining(props.periodConfig, whyNotShift.start)
        : props.window
    : undefined;
  const whyNotOpen = whyNot !== undefined;
  const rosterVersion = React.useMemo(
    () => (whyNotOpen ? rosterVersionOf(appliedAll) : ""),
    [appliedAll, whyNotOpen],
  );
  const rosterVersionRef = React.useRef(rosterVersion);
  rosterVersionRef.current = rosterVersion;
  const currentRosterVersion = React.useCallback(() => rosterVersionRef.current, []);
  // A shift that left the board takes its question with it.
  React.useEffect(() => {
    if (whyNot && !whyNotShift) {
      setWhyNot(undefined);
    }
  }, [whyNot, whyNotShift]);
  const openWhyNot = (shiftId: string, origin?: HTMLElement): void => {
    setWhyNot((previous) => ({ focusKey: (previous?.focusKey ?? 0) + 1, origin, shiftId }));
    // A folded change list opens over the board.
    if (changesFolded) {
      setChangesOpen(true);
    }
  };
  // Focus returns to the shift, or the change-list entry, the question came from.
  const closeWhyNot = (): void => {
    const question = whyNot;
    setWhyNot(undefined);
    if (!question) {
      return;
    }
    // After the board has drawn the edit: a moved shift is a new element.
    window.setTimeout(() => {
      const back = question.origin?.isConnected
        ? question.origin
        : wrapperRef.current?.querySelector<HTMLElement>(`[data-event-id="${question.shiftId}"]`);
      back?.focus();
    }, 0);
  };
  const actOnWhyNot = (action: Extract<WhyNotAction, { kind: "assign" | "swap" }>): void => {
    const changes = action.kind === "assign" ? [action.change] : [...action.changes];
    if (action.kind === "swap" && whyNotExtension?.writeInOrder) {
      // A swap writes its two moves in order and stops at the first that fails (RR3-F4).
      whyNotExtension.writeInOrder(changes);
    } else if (props.onEventsChange) {
      props.onEventsChange(changes);
    } else {
      for (const change of changes) {
        props.onEventChange?.(change);
      }
    }
    closeWhyNot();
  };
  const whyNotPeople = React.useMemo(
    () =>
      whyNotShift
        ? props.resources
            .filter(
              (resource) =>
                resource.id !== props.unassignedResourceId &&
                !(whyNotShift.status !== "needsCover" && resource.id === whyNotShift.resourceId),
            )
            .sort((first, second) => first.name.localeCompare(second.name))
        : [],
    [props.resources, props.unassignedResourceId, whyNotShift],
  );
  const canWrite = props.onEventsChange !== undefined || props.onEventChange !== undefined;
  const whyNotActionFor =
    whyNotShift && whyNotWindow && canEdit && canWrite
      ? (picked: SchedulerResource): WhyNotAction =>
          whyNotAction({
            checkMust: review
              ? (events) => review.checkMust({ events, resources: props.resources, window: whyNotWindow })
              : undefined,
            events: currentAll,
            hourFormat: props.hourFormat,
            locale: props.locale,
            names: dateNamesFrom(strings),
            nameOf: nameOfResource,
            picked,
            resources: props.resources,
            shift: whyNotShift,
            strings,
            toInstant: props.toInstant,
            validateChange: props.validateChange,
          })
      : undefined;
  const personMark = boardExtension?.personMark;
  const whyNotNode =
    whyNot && whyNotShift && whyNotWindow && whyNotExtension ? (
      <WhyNotGroup
        actionFor={whyNotActionFor}
        currentRosterVersion={currentRosterVersion}
        extension={whyNotExtension}
        focusKey={whyNot.focusKey}
        key={whyNot.shiftId}
        nameOf={nameOfResource}
        onAct={actOnWhyNot}
        onClose={closeWhyNot}
        people={whyNotPeople}
        personMark={
          personMark
            ? (resource) => personMark(resource, { resources: props.resources, window: whyNotWindow })
            : undefined
        }
        review={
          proposalChanges
            ? {
                isChange: applicableChanges.some((change) => change.current.id === whyNot.shiftId),
              }
            : undefined
        }
        roster={{ events: appliedAll, resources: props.resources, window: whyNotWindow }}
        rosterVersion={rosterVersion}
        shift={whyNotShift}
        toInstant={props.toInstant}
      />
    ) : null;
  // Bring shifts into view on the board and select them; the period the run solved comes first.
  const focusShifts = (ids: readonly string[]): void => {
    const shown = ids
      .map((id) => proposalEventsById.get(id))
      .filter((event): event is SchedulerUiEvent => event !== undefined);
    const inPeriod = shown.filter(
      (event) => event.start >= reviewPeriod.start && event.start < reviewPeriod.end,
    );
    const first = (inPeriod.length > 0 ? inPeriod : shown).reduce<SchedulerUiEvent | undefined>(
      (earliest, event) => (!earliest || event.start < earliest.start ? event : earliest),
      undefined,
    );
    if (first) {
      props.onAnchorChange?.(first.start);
      setScrollRequest((previous) => ({
        date: first.start,
        nonce: (previous?.nonce ?? 0) + 1,
      }));
    }
    props.onSelectionChange?.(shown.map((event) => event.id));
  };
  // Design Pass 1 call 4: a breakdown row's shifts as a group at the top of the change list.
  const drillMatches = drill && mustReport ? mustRowMatches(mustReport, drill.row) : undefined;
  const drillDown: ProposalDrillDown | undefined =
    drill && drillMatches
      ? {
          entries: drillDownEntries(drillMatches.matches, {
            ...(review?.describe
              ? {
                  // A row of the roster as it stands opens today's matches: their words come from today's roster.
                  describe: (match: ScheduleRuleMatch) =>
                    review.describe?.(
                      match,
                      { events: drillMatches.roster === "now" ? props.events : appliedAll, resources: props.resources, window: reviewPeriod },
                      dateNamesFrom(strings),
                      props.locale,
                    ),
                }
              : {}),
            eventsById: proposalEventsById,
            hourFormat: props.hourFormat,
            locale: props.locale,
            nameOf: nameOfResource,
            names: dateNamesFrom(strings),
            strings,
            toInstant: props.toInstant,
          }),
          // Today's matches open only when the proposal leaves none: the proposal fixes them.
          ...(drillMatches.roster === "now" ? { fixed: true } : {}),
          focusKey: drill.nonce,
          heading: formatString(drillMatches.roster === "now" ? strings.drillGroupFixed : strings.drillGroup, {
            count: String(drillMatches.matches.length),
            rule: mustRowLabel(strings, drill.row),
          }),
          onClose: () => setDrill(undefined),
          onFocusEntry: (entry) => focusShifts(entry.shiftIds),
        }
      : undefined;
  const openMustRow = (row: MustRow): void => {
    const opened = mustReport ? mustRowMatches(mustReport, row) : undefined;
    if (!opened) {
      return;
    }
    setDrill((previous) => ({ nonce: (previous?.nonce ?? 0) + 1, row }));
    // A folded change list opens over the board.
    if (changesFolded) {
      setChangesOpen(true);
    }
    focusShifts([...new Set(opened.matches.flatMap((match) => match.shiftIds))]);
  };

  /*
   * The bar's Must word: from the counts when there are counts, else the
   * solver's verdict; counts of 0 under a broken verdict say broken
   * (reviewMustWord). "A clean report must mean clean" (eng D16, design
   * Pass 1 call 7): kept says who was not checked, unless nobody on the
   * board is checked (call 6: a board without agreements is not nagged).
   */
  const summaryMust = reviewMustWord(mustReport, proposalMust);
  const summaryUnchecked =
    mustReport && unchecked && !unchecked.nobody && unchecked.count > 0 ? unchecked.count : undefined;

  // The change list's props, beside the grid or over it.
  const focusChange = (change: ProposalChange): void => {
    props.onAnchorChange?.(change.proposed.start);
    setScrollRequest((previous) => ({
      date: change.proposed.start,
      nonce: (previous?.nonce ?? 0) + 1,
    }));
    props.onSelectionChange?.([change.current.id]);
  };
  // An extension's groups (such as a repair's covers) come first, and own their changes.
  const changeGroups = proposalChanges
    ? boardExtension?.changeGroups?.({
        changes: proposalChanges.map((change) => ({ change, dropped: droppedChangeIds.has(change.current.id) })),
        onFocus: focusChange,
        resourceNameById,
        setDropped: (changeIds, dropped) =>
          setDroppedChangeIds((previous) => {
            const next = new Set(previous);
            for (const id of changeIds) {
              if (dropped) {
                next.add(id);
              } else {
                next.delete(id);
              }
            }
            return next;
          }),
      })
    : undefined;
  const proposalPanelProps = {
    canAskWhyNot: (change: ProposalChange): boolean => askableShift(change.current),
    claimed: changeGroups?.claimed,
    countsOnly: review ? props.proposal?.analysis?.countsOnly === true : false,
    drillDown,
    entries: (proposalChanges ?? []).map((change) => {
      const booking = doubleBookings.get(change.current.id);
      return {
        change,
        dropped: droppedChangeIds.has(change.current.id),
        note: booking
          ? {
              kind: booking.kind,
              reason: formatString(strings.proposalDoubleBooks, {
                person:
                  resourceNameById.get(change.proposed.resourceId) ??
                  change.proposed.resourceId,
                title: booking.with.title,
              }),
            }
          : undefined,
        outOfDate: props.proposalOutOfDate?.get(change.current.id),
        reason: changeReasons?.get(change.current.id),
      };
    }),
    lead: changeGroups?.node,
    onFocus: focusChange,
    personFixes,
    // Keep all clears the drops; Keep none drops every change that could apply.
    onKeepAll: (keep: boolean): void => {
      setDroppedChangeIds(
        keep
          ? new Set<string>()
          : new Set(
              (proposalChanges ?? [])
                .filter((change) => !outOfDateIds.has(change.current.id))
                .map((change) => change.current.id),
            ),
      );
    },
    onToggleDrop: toggleDropped,
    onWhyNot: whyNotExtension
      ? (change: ProposalChange, origin: HTMLElement): void => openWhyNot(change.current.id, origin)
      : undefined,
    resourceNameById,
    whyNot: whyNotNode,
  };

  const toolbarAnchor = props.anchor;
  const toolbarAnchorChange = props.onAnchorChange;
  // Top-down draws one day: the toolbar steps by the day and offers no other range.
  const oneDay = drawsOneDay(props.view);
  const toolbarInterval = oneDay && props.interval ? "day" : props.interval;
  const toolbarIntervals = oneDay ? [] : props.intervals;
  const toolbarIntervalChange = props.onIntervalChange;

  // The pencil's own open: the record's form, as a double-click opens it.
  const openSubject = (subject: HoverSubject): void => {
    setPencilAt(undefined);
    if (subject.event) {
      if (props.onOpenRecord) {
        clearHover();
        leavingFullScreen(props.onOpenRecord)(subject.event);
      }
      return;
    }
    openResource(subject.resource);
  };
  const recordPencil = props.recordPencil;
  // The pointer left the card: it closes, unless the keyboard's focus is inside it.
  const leaveCard = (): void => {
    if (!focusInCard()) {
      clearHover();
    }
  };
  // Drawn where it belongs in the page (in the cell, or beside the item in its parent) through Fluent's Portal, the
  // platform's own: the board bundles no react-dom.
  const pencilNode =
    recordPencil && pencilAt && !menu && !dialogEvent && !drag.session && pencilAt.subject.element.isConnected ? (
      <Portal mountNode={pencilAt.container}>
        <PencilButton
          {...(pencilAt.place.kind === "beside" ? { left: pencilAt.place.left, top: pencilAt.place.top } : {})}
          name={pencilAt.subject.event ? pencilAt.subject.event.title : pencilAt.subject.resource.name}
          onOpen={() => openSubject(pencilAt.subject)}
          pencil={recordPencil}
          place={pencilAt.place.kind}
        />
      </Portal>
    ) : null;
  const resourceCard = resourceHover ? props.resourceCard?.(resourceHover.resource) : undefined;

  const shell = (
    <div
      className={[
        "chrona-sched__shell",
        replaying ? "chrona-sched__shell--replaying" : undefined,
        // A host with the pencil: the side list's items and the cells make room for it.
        recordPencil ? "chrona-sched__shell--pencil" : undefined,
        // A host that asks: a side-list card's long title wraps clear of its length (listCardsWrapTitle).
        props.listCardsWrapTitle === true ? "chrona-sched__shell--list-wrap" : undefined,
      ]
        .filter(Boolean)
        .join(" ")}
      onBlur={followsFocus ? handleBlur : undefined}
      onClick={handleLaneClick}
      onContextMenu={handleContextMenu}
      onDoubleClick={handleDoubleClick}
      onFocus={followsFocus ? handleFocus : undefined}
      onClickCapture={props.hoverOnFocus === true ? handleCardClick : undefined}
      onKeyDown={
        props.hoverOnFocus === true
          ? (keyEvent) => {
              handleCardKey(keyEvent);
              handleItemKey(keyEvent);
            }
          : handleItemKey
      }
      onMouseOut={handleMouseOut}
      onMouseOver={handleMouseOver}
      onPointerDownCapture={props.noHoverWhilePressed === true ? handlePressForHover : undefined}
      ref={wrapperRef}
    >
      {pencilNode}
      <ChipMotion
        active={motionActive}
        handover={Boolean(props.proposal) && !answerNoBest}
        replay={firstLive || answerNoBest}
        mustBroken={liveFigures?.mustShifts}
        open={liveFigures?.open}
        reduced={reducedMotion}
        scope={wrapperRef}
        sweep={liveSweep}
        sweepKey={appliedSweep}
        version={shownLive ?? props.proposal ?? props.events}
      />
      {toolbarAnchor &&
      toolbarAnchorChange &&
      toolbarInterval &&
      toolbarIntervalChange ? (
        <SchedulerToolbar
          anchor={toolbarAnchor}
          undoRedo={props.undoRedo}
          settings={
            props.onOpenSettings
              ? { onOpen: leavingFullScreen(props.onOpenSettings) }
              : undefined
          }
          fullScreen={
            fullScreen
              ? { active: fullScreen.active, onToggle: fullScreen.toggle }
              : undefined
          }
          conversionOptimize={
            conversionVisible
              ? { onOpen: () => setConversionOpen(true) }
              : undefined
          }
          afterIntervals={extension?.toolbar?.afterIntervals?.(boardState)}
          daySpanDays={props.navigationStepDays}
          interval={toolbarInterval}
          intervals={toolbarIntervals}
          onAnchorChange={toolbarAnchorChange}
          // Top-down steps a day, the range it draws, whatever the host steps by.
          onStep={oneDay ? undefined : props.onStep}
          weekStartsOn={props.weekStartsOn}
          onIntervalChange={toolbarIntervalChange}
          onNewEvent={
            canEdit && props.onCreateEvent
              ? handleNewEvent
              : undefined
          }
          timeScale={
            resolvedScale.visible && props.onSlotMinutesChange
              ? {
                  effective: effectiveSlotMinutes,
                  onChange: props.onSlotMinutesChange,
                  options: resolvedScale.options,
                }
              : undefined
          }
          timeZoneDetail={props.timeZoneDetail}
          timeZoneLabel={props.timeZoneLabel}
          today={props.today}
          window={props.window}
        />
      ) : null}
      {header}
      {!hasHeader && currentPeriod && periodDay ? (
        <div className="chrona-sched__period-bar" data-testid="period-bar">
          {props.onAnchorChange ? (
            <button
              aria-label={strings.periodPrevious}
              className="chrona-sched__toolbar-button chrona-sched__toolbar-arrow"
              onClick={() => stepToPeriod(-1)}
              type="button"
            >
              &#8249;
            </button>
          ) : null}
          <span className="chrona-sched__toolbar-label chrona-sched__period-chip">
            {formatPeriodDate(currentPeriod.start)}
            {" – "}
            {formatPeriodDate(new Date(currentPeriod.end.getTime() - 1))}
            {" · "}
            {formatString(strings.periodOf, {
              day: String(periodDay.day),
              days: String(periodDay.days),
            })}
          </span>
          {props.onAnchorChange ? (
            <button
              aria-label={strings.periodNext}
              className="chrona-sched__toolbar-button chrona-sched__toolbar-arrow"
              onClick={() => stepToPeriod(1)}
              type="button"
            >
              &#8250;
            </button>
          ) : null}
        </div>
      ) : null}
      {props.dataNotice ? (
        props.dataNotice.level === "error" ? (
          <div
            className="chrona-sched__horizon-notice chrona-sched__horizon-notice--error"
            data-level="error"
            data-testid="data-notice"
            role="alert"
          >
            <span className="chrona-sched__read-notice-text">
              <ErrorCircle16Regular aria-hidden="true" className="chrona-sched__data-notice-icon" />
              <span>{props.dataNotice.text}</span>
            </span>
          </div>
        ) : (
          <div className="chrona-sched__horizon-notice" data-level="info" data-testid="data-notice" role="status">
            <span>{props.dataNotice.text}</span>
          </div>
        )
      ) : null}
      {props.settingsWarning ? (
        <div
          className="chrona-sched__horizon-notice chrona-sched__horizon-notice--warning"
          data-level="warning"
          data-testid="settings-warning"
          role="status"
        >
          <span className="chrona-sched__read-notice-text">
            <Warning16Regular aria-hidden="true" className="chrona-sched__read-notice-icon" />
            <span>{props.settingsWarning}</span>
          </span>
          {props.onOpenSettings ? (
            <span className="chrona-sched__resume-actions">
              <button
                className="chrona-sched__toolbar-button chrona-sched__entitlement-action"
                data-testid="settings-warning-open"
                onClick={leavingFullScreen(props.onOpenSettings)}
                type="button"
              >
                {strings.schedulerSettings}
              </button>
            </span>
          ) : null}
        </div>
      ) : null}
      {extensionNotice}
      {props.resumeRun ? (
        <div
          className="chrona-sched__horizon-notice chrona-sched__resume-notice"
          data-testid="resume-notice"
          role="status"
        >
          <span>
            {props.resumeRun.kind === "running"
              ? strings.resumeRunning
              : props.resumeRun.kind === "changed"
                ? strings.resumeChanged
                : strings.resumeFinished}
          </span>
          <span className="chrona-sched__resume-actions">
            {props.resumeRun.onReview ? (
              <button
                className="chrona-sched__toolbar-primary chrona-sched__resume-review"
                data-testid="resume-review"
                onClick={props.resumeRun.onReview}
                type="button"
              >
                {props.resumeRun.kind === "running"
                  ? strings.resumeFollow
                  : strings.resumeReview}
              </button>
            ) : null}
            <button
              className="chrona-sched__toolbar-button"
              data-testid="resume-discard"
              onClick={props.resumeRun.onDiscard}
              type="button"
            >
              {strings.resumeDiscard}
            </button>
          </span>
        </div>
      ) : null}
      {props.entitlement?.kind === "lapsed" ? (
        <div
          className="chrona-sched__horizon-notice chrona-sched__horizon-notice--warning"
          data-testid="entitlement-notice"
          role="status"
        >
          <span>{strings.entitlementLapsed}</span>
          {props.entitlement.planUrl ? (
            <span className="chrona-sched__resume-actions">
              <a
                className="chrona-sched__toolbar-button chrona-sched__entitlement-action"
                data-testid="entitlement-plan-link"
                href={props.entitlement.planUrl}
                rel="noreferrer"
                target="_blank"
              >
                {strings.entitlementPlanUsage}
              </a>
            </span>
          ) : null}
        </div>
      ) : null}
      {readNotice ? (
        <div
          className="chrona-sched__horizon-notice chrona-sched__horizon-notice--error chrona-sched__read-notice"
          data-testid="read-notice"
          role="alert"
        >
          <span className="chrona-sched__read-notice-text">
            <ErrorCircle16Regular aria-hidden="true" className="chrona-sched__data-notice-icon" />
            <span>{readNotice.message}</span>
          </span>
          {props.onRequestSolve ? (
            <Button
              appearance="secondary"
              data-testid="read-notice-retry"
              disabled={readNotice.busy}
              icon={readNotice.busy ? <span aria-hidden="true" className="chrona-sched__spinner" /> : undefined}
              onClick={() => {
                setRetryingRead(true);
                props.onRequestSolve?.();
              }}
              size="small"
            >
              {strings.tryAgain}
            </Button>
          ) : null}
        </div>
      ) : null}
      {props.onRequestSolve || props.solveState || props.entitlement ? (
        <div className="chrona-sched__solve-bar">
          {props.onRequestSolve && !hasHeader && extension?.ownsRun !== true ? (
            // F41: while a run works, the progress panel above the board shows it; the button waits.
            (
              <button
                className="chrona-sched__toolbar-primary chrona-sched__solve-button"
                disabled={props.solveUnavailableReason !== undefined || solveProgress !== undefined}
                onClick={(clickEvent) => {
                  solveHadFocus.current = document.activeElement === clickEvent.currentTarget;
                  props.onRequestSolve?.();
                }}
                ref={solveButtonRef}
                type="button"
              >
                {strings.solve}
              </button>
            )
          ) : null}
          {props.onRequestSolve && props.solveUnavailableReason && !solveProgress ? (
            <span
              className="chrona-sched__solve-unavailable"
              data-testid="solve-unavailable"
            >
              {props.solveUnavailableReason}
            </span>
          ) : null}
          {/* A 402 renders as the calm quota notice below when a free
              allowance is shown; without one (paid tiers) the server's
              own message is the honest line. */}
          {props.solveState?.status === "failed" &&
          props.solveState.reason !== "read" &&
          !(props.solveState.reason === "quota" && props.solveQuota) ? (
            <span className="chrona-sched__solve-error" role="alert">
              {formatString(strings.solveFailed, {
                message: props.solveState.message ?? "",
              })}
            </span>
          ) : null}
          {props.solveCapabilities && props.solveCapabilities.length > 0 ? (
            <span
              className="chrona-sched__solve-capabilities"
              data-testid="solve-capabilities"
            >
              {formatString(strings.solveCapabilitiesLine, {
                list: formatCapabilityList(strings, props.solveCapabilities),
              })}
            </span>
          ) : null}
          {/* F19/F22 deliverable 3 (Q6-A): quota is ATTENTION, never
              error - the solve button stays enabled, the wall is a
              door. The counter shows while solves remain; the calm
              notice replaces it at zero or on a server 402. */}
          {props.solveQuota &&
          (props.solveQuota.remainingSolves <= 0 ||
            props.solveState?.reason === "quota") ? (
            <span
              className="chrona-sched__solve-quota-notice"
              data-testid="solve-quota-notice"
              role="status"
            >
              {strings.solveQuotaExhausted}
              {props.solveQuota.onUpgrade ? (
                <button
                  className="chrona-sched__solve-quota-upgrade"
                  data-testid="solve-quota-upgrade"
                  onClick={props.solveQuota.onUpgrade}
                  type="button"
                >
                  {strings.solveQuotaUpgrade}
                </button>
              ) : null}
            </span>
          ) : props.solveQuota ? (
            <span
              className="chrona-sched__solve-quota"
              data-testid="solve-quota-count"
            >
              {formatString(strings.solveQuotaRemaining, {
                limit: props.solveQuota.dailySolveLimit,
                remaining: props.solveQuota.remainingSolves,
              })}
            </span>
          ) : null}
          {/* F27 stage 2: never modal, never blocking. Lapsed is the
              warning bar above; paused and grace are warning chips
              (paused with Retry); otherwise only the Plan and usage link. */}
          {props.entitlement?.kind === "paused" ? (
            <>
              <span
                className="chrona-sched__progress-chip chrona-sched__progress-chip--late"
                data-testid="entitlement-chip"
                role="status"
              >
                {formatString(strings.entitlementPaused, {
                  since: props.entitlement.pausedSince
                    ? formatDayTimeLabel(props.entitlement.pausedSince, dateNamesFrom(strings), props.hourFormat)
                    : "",
                })}
              </span>
              {props.entitlement.onRetry ? (
                <button
                  className="chrona-sched__solve-quota-upgrade"
                  data-testid="entitlement-retry"
                  onClick={props.entitlement.onRetry}
                  type="button"
                >
                  {strings.entitlementRetry}
                </button>
              ) : null}
            </>
          ) : props.entitlement?.kind === "grace" ? (
            <span
              className="chrona-sched__progress-chip chrona-sched__progress-chip--late"
              data-testid="entitlement-chip"
              role="status"
            >
              {formatString(strings.entitlementGrace, {
                date: props.entitlement.graceUntil
                  ? formatDateLabel(props.entitlement.graceUntil, dateNamesFrom(strings))
                  : "",
              })}
            </span>
          ) : null}
          {props.entitlement?.planUrl ?? planUsageUrl(props.solveQuota?.portalUrl) ? (
            <a
              className="chrona-sched__account-link"
              data-testid="plan-usage-link"
              href={props.entitlement?.planUrl ?? planUsageUrl(props.solveQuota?.portalUrl)}
              rel="noreferrer"
              target="_blank"
            >
              {strings.entitlementPlanUsage}
            </a>
          ) : null}
        </div>
      ) : null}
      {solveProgress ? (
        <SolveProgressPanel
          points={livePoints}
          progress={solveProgress}
          stage={solveLive?.stage ?? "reading"}
          tiles={liveTiles}
          title={liveTitle}
        />
      ) : null}
      {proposalChanges ? (
        <div
          className="chrona-sched__proposal-bar"
          data-testid="proposal-bar"
          role="region"
        >
          <span
            className="chrona-sched__proposal-summary"
            data-testid="proposal-summary"
          >
            <span className="chrona-sched__proposal-count">
              {strings.proposalTitle}
            </span>
            {/* The figures show once: here only while the scorecard is folded or absent. */}
            {proposalChanges.length > 0 && proposalFigures && scorecardOpen ? null : (
              <span className="chrona-sched__proposal-figures">
                <span data-testid="proposal-changes">
                  {proposalChanges.length === 0
                    ? strings.proposalEmpty
                    : proposalFigures?.kept === 1
                      ? strings.proposalSummaryChangeOne
                      : formatString(strings.proposalSummaryChanges, {
                          count: String(proposalFigures?.kept ?? proposalChanges.length),
                        })}
                </span>
                {proposalFigures && proposalFigures.total > 0 ? (
                  <>
                    <span aria-hidden="true">{" · "}</span>
                    <span data-testid="proposal-filled">
                      {formatString(strings.proposalFilled, {
                        filled: String(proposalFigures.filledProposed),
                        total: String(proposalFigures.total),
                      })}
                    </span>
                  </>
                ) : null}
                {proposalFigures
                  ? leftOpenNotes(strings, proposalFigures).map((note) => (
                      <React.Fragment key={note}>
                        <span aria-hidden="true">{" · "}</span>
                        <span className="chrona-sched__proposal-note--warn" data-testid="proposal-left-open">
                          {note}
                        </span>
                      </React.Fragment>
                    ))
                  : null}
                {summaryMust ? (
                  <>
                    <span aria-hidden="true">{" · "}</span>
                    <span
                      className={
                        summaryMust === "broken"
                          ? "chrona-sched__proposal-note--block"
                          : undefined
                      }
                      data-testid="proposal-must"
                    >
                      {summaryMust === "broken"
                        ? strings.proposalMustBroken
                        : summaryUnchecked === undefined
                          ? strings.proposalMustKept
                          : summaryUnchecked === 1
                            ? strings.proposalMustKeptUncheckedOne
                            : formatString(strings.proposalMustKeptUnchecked, {
                                count: String(summaryUnchecked),
                              })}
                    </span>
                  </>
                ) : null}
              </span>
            )}
          </span>
          {outOfDateIds.size > 0 ? (
            <span
              className="chrona-sched__proposal-note--block"
              data-testid="proposal-out-of-date"
            >
              {outOfDateIds.size === 1
                ? strings.proposalOutOfDateOne
                : formatString(strings.proposalOutOfDate, {
                    count: String(outOfDateIds.size),
                  })}
            </span>
          ) : null}
          {doubleBookings.size > 0 ? (
            <span
              className={
                doubleBookingBlocks
                  ? "chrona-sched__proposal-note--block"
                  : "chrona-sched__proposal-note--warn"
              }
              data-testid="proposal-double-bookings"
            >
              {doubleBookings.size === 1
                ? strings.proposalDoubleBookingOne
                : formatString(strings.proposalDoubleBookingMany, {
                    count: String(doubleBookings.size),
                  })}
            </span>
          ) : null}
          {droppedChangeIds.size > 0 ? (
            <span
              className="chrona-sched__proposal-note--dropped"
              data-testid="proposal-dropped"
            >
              {formatString(strings.proposalDropped, {
                count: String(droppedChangeIds.size),
              })}
            </span>
          ) : null}
          {proposalChanges.length > 0 ? (
            <span
              aria-label={strings.proposalPanelTitle}
              className="chrona-sched__mode-pill"
              role="tablist"
            >
              <button
                aria-selected={reviewView === "current"}
                className="chrona-sched__mode-tab"
                data-testid="review-current"
                onClick={() => setReviewView("current")}
                role="tab"
                type="button"
              >
                {strings.proposalShowCurrent}
              </button>
              <button
                aria-selected={reviewView === "proposed"}
                className="chrona-sched__mode-tab"
                aria-describedby={props.proposal?.stopped ? stoppedHintId : undefined}
                data-testid="review-proposed"
                onClick={() => setReviewView("proposed")}
                ref={proposedTabRef}
                role="tab"
                type="button"
              >
                {strings.proposalShowProposed}
              </button>
            </span>
          ) : null}
          {props.view === "roster" && proposalChanges.length > 0 ? (
            <>
              <Button
                appearance="subtle"
                data-testid="review-hold"
                disabled={reviewView === "current"}
                icon={<Eye20Regular />}
                onBlur={() => setPeek(false)}
                onKeyDown={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    event.preventDefault();
                    setPeek(true);
                  }
                }}
                onKeyUp={(event) => {
                  if (event.key === " " || event.key === "Enter") {
                    setPeek(false);
                  }
                }}
                onPointerCancel={() => setPeek(false)}
                onPointerDown={(event) => {
                  if (event.button === 0) {
                    setPeek(true);
                  }
                }}
                onPointerLeave={() => setPeek(false)}
                onPointerUp={() => setPeek(false)}
                size="small"
              >
                {strings.proposalHoldCompare}
              </Button>
              <Switch
                checked={changesOnly}
                data-testid="review-changes-only"
                disabled={reviewView === "current"}
                label={strings.proposalChangesOnly}
                onChange={(_, data) => setChangesOnly(data.checked)}
              />
            </>
          ) : null}
          {/* A stopped run's proposal is the best roster it found by then (R2.15). */}
          {/* Focus lands on Proposed after a stop; the tab names this hint, so it is read out. */}
          <span
            className="chrona-sched__proposal-hint"
            data-testid="proposal-hint"
            id={props.proposal?.stopped ? stoppedHintId : undefined}
            role={props.proposal?.stopped ? "status" : undefined}
          >
            {props.proposal?.stopped ? strings.proposalStoppedHint : strings.proposalReviewHint}
          </span>
          {props.onPublishProposal ? (
            <button
              className="chrona-sched__toolbar-primary chrona-sched__proposal-apply"
              data-testid="proposal-apply"
              disabled={applicableChanges.length === 0}
              onClick={() => {
                setAppliedSweep(Date.now());
                props.onPublishProposal?.(applicableChanges, appliedOutcome);
              }}
              type="button"
            >
              {/* What the planner reviews is what Apply writes: it names the count. */}
              {proposalChanges.length === 0
                ? strings.proposalApply
                : applicableChanges.length === proposalChanges.length
                  ? formatString(strings.proposalApplyAll, {
                      count: String(proposalChanges.length),
                    })
                  : formatString(strings.proposalApplySome, {
                      count: String(proposalChanges.length),
                      kept: String(applicableChanges.length),
                    })}
            </button>
          ) : null}
          {props.onDiscardProposal ? (
            <button
              className="chrona-sched__toolbar-button chrona-sched__proposal-discard"
              data-testid="proposal-discard"
              onClick={props.onDiscardProposal}
              type="button"
            >
              {strings.proposalDiscard}
            </button>
          ) : null}
          {proposalChanges.length > 0 ? (
            <Button
              appearance="subtle"
              aria-controls={scorecardId}
              aria-expanded={scorecardOpen}
              className="chrona-sched__scorecard-toggle"
              data-testid="scorecard-toggle"
              icon={scorecardOpen ? <ChevronUp20Regular /> : <ChevronDown20Regular />}
              iconPosition="after"
              onClick={toggleScorecard}
              size="small"
            >
              {strings.scorecardToggle}
            </Button>
          ) : null}
        </div>
      ) : null}
      {proposalChanges && proposalChanges.length > 0 && proposalFigures ? (
        <ProposalScorecard
          hidden={!scorecardOpen}
          id={scorecardId}
          must={proposalMust}
          mustReport={mustReport}
          {...(ruleRows ? { ruleRows } : {})}
          nameOf={nameOfResource}
          onFocusShift={(event) => focusShifts([event.id])}
          onOpenRow={openMustRow}
          openShifts={openShifts}
          openOnCall={openOnCall}
          peopleTotal={props.resources.length}
          preferences={preferenceFigures}
          extraTiles={extraTiles}
          mustNeighbour={mustNeighbour}
          countFrom={lastLiveCounts.current}
          score={proposalFigures}
          search={props.proposal?.search}
          unchecked={unchecked}
        />
      ) : null}
      <div className="chrona-sched__layout" ref={layoutRef}>
        {extension?.viewPanel ? (
          <div className={viewPanel?.stacked ? "chrona-sched__view-area chrona-sched__view-area--stacked" : "chrona-sched__view-area"}>
            <div
              aria-hidden={viewAway ? true : undefined}
              className={viewAway ? "chrona-sched__view-slot chrona-sched__view-slot--away" : "chrona-sched__view-slot"}
              data-testid="view-slot"
              ref={viewSlotRef}
              style={viewAway && viewSizeRef.current ? viewSizeRef.current : undefined}
            >
              {renderView()}
            </div>
            <BoardViewActionsProvider value={viewActions}>{viewPanel?.node}</BoardViewActionsProvider>
          </div>
        ) : (
          renderView()
        )}
        {proposalChanges && changesFolded ? (
          <div className="chrona-sched__proposal-fold">
            <button
              aria-controls={changesPanelId}
              aria-expanded={changesOpen}
              className="chrona-sched__panel-reopen chrona-sched__panel-reopen--strip"
              data-testid="proposal-panel-tab"
              onClick={() => setChangesOpen((open) => !open)}
              ref={changesTabRef}
              type="button"
            >
              <PanelRightExpand20Regular aria-hidden="true" className="chrona-sched__panel-reopen-icon" />
              {formatString(strings.proposalPanelToggle, {
                count: proposalChanges.length,
              })}
            </button>
            {changesOpen ? (
              <ProposalPanel {...proposalPanelProps} id={changesPanelId} overlay />
            ) : null}
          </div>
        ) : proposalChanges && proposalChanges.length > 0 ? (
          sideCollapsed ? (
            sideStrip(formatString(strings.proposalPanelToggle, { count: proposalChanges.length }))
          ) : (
            <div className="chrona-sched__side-slot" ref={sidePanelRef}>
              <ProposalPanel {...proposalPanelProps} id={changesPanelId} onCollapse={collapseSide} />
            </div>
          )
        ) : whyNotNode ? (
          // No change list: the question has the side panel to itself, over the board when the days need the room.
          sidePanelFolds ? (
            <div className="chrona-sched__proposal-fold">
              <aside
                aria-label={strings.menuWhyNot}
                className="chrona-sched__proposal-panel chrona-sched__proposal-panel--overlay"
                data-testid="why-not-panel"
              >
                {whyNotNode}
              </aside>
            </div>
          ) : (
            <aside aria-label={strings.menuWhyNot} className="chrona-sched__proposal-panel" data-testid="why-not-panel">
              {whyNotNode}
            </aside>
          )
        ) : extensionPanel && sideCollapsed ? (
          sideStrip(extensionPanel.label)
        ) : extensionPanel ? (
          // The extension's own panel, over the board when the days need the room.
          sidePanelFolds ? (
            <div className="chrona-sched__proposal-fold" ref={sidePanelRef}>
              <aside
                aria-label={extensionPanel.label}
                className="chrona-sched__proposal-panel chrona-sched__proposal-panel--overlay chrona-sched__proposal-panel--wide"
                data-testid="extension-panel"
              >
                {extensionPanel.node}
              </aside>
            </div>
          ) : (
            <div className="chrona-sched__side-slot" ref={sidePanelRef}>
              <aside
                aria-label={extensionPanel.label}
                className="chrona-sched__proposal-panel chrona-sched__proposal-panel--wide"
                data-testid="extension-panel"
              >
                {extensionPanel.node}
              </aside>
            </div>
          )
        ) : null}
        {showPanel && boardUnscheduled ? (
          <UnscheduledPanel
            events={
              props.undatedEvents && props.undatedEvents.length > 0
                ? [...boardUnscheduled, ...props.undatedEvents]
                : boardUnscheduled
            }
            filter={props.unscheduledFilter}
            {...(props.colorOpenWork === true ? { itemColors: true } : {})}
            {...(props.selectionShowsEverywhere === true ? { selectedIds: selectedIdSet } : {})}
            onFilterChange={props.onUnscheduledFilterChange}
            onItemClick={(event) => {
              // Clicking an open shift brings its date into view: the
              // anchor moves the window, the scroll request positions
              // the canvas at the item's start. An undated row has no date to show.
              if (event.undated) {
                props.onEventClick?.(event);
                return;
              }
              props.onAnchorChange?.(event.start);
              setScrollRequest((previous) => ({
                date: event.start,
                nonce: (previous?.nonce ?? 0) + 1,
              }));
              props.onEventClick?.(event);
            }}
            groupSet={(props.groupBy ?? groupSetOptions.slice(0, 1))[0]}
            isShort={() =>
              extension?.timeline?.(boardState)?.strip?.short?.({
                events: boardEvents,
                groupSet: (props.groupBy ?? groupSetOptions.slice(0, 1))[0],
                resources: props.resources,
                window: props.window,
              }) ?? false
            }
            onWidthChange={props.onUnscheduledPanelWidthChange}
            {...(props.unscheduledDatedTitle !== undefined ? { datedTitle: props.unscheduledDatedTitle } : {})}
            {...(props.unscheduledUndatedText !== undefined ? { undatedText: props.unscheduledUndatedText } : {})}
            {...(props.minutesLength !== undefined ? { minutesLength: props.minutesLength } : {})}
            tagColors={props.tagColors}
            width={props.unscheduledPanelWidth}
            window={props.window}
          />
        ) : null}
      </div>
      {props.showLegend !== false ? (
        <SchedulerLegend
          decorations={
            props.view === "timeline"
              ? props.decorations
              : props.view === "topDown" && props.topDownDecorations !== undefined
                ? props.topDownDecorations
                : rosterExtension?.dayMarks
                  ? props.decorations?.filter((decoration) => decoration.kind !== "nonWorking")
                  : undefined
          }
          // The legend explains what the board draws: open work in the side list alone is not on it.
          events={sideListOnly ? boardEvents : allEvents}
        />
      ) : null}
      {viewPanel?.day && !viewAway ? (
        <div className="chrona-sched__view-panel-hint" data-testid="view-panel-hint">
          {viewPanel.day.hint}
        </div>
      ) : null}
      {boardNotice ? (
        <div
          className={`chrona-sched__horizon-notice chrona-sched__board-notice chrona-sched__horizon-notice--${boardNotice.level}`}
          data-testid="board-notice"
        >
          <span>{boardNotice.text}</span>
          <button
            aria-label={strings.close}
            className="chrona-sched__horizon-notice-close"
            onClick={() => setBoardNotice(undefined)}
            type="button"
          >
            &#10005;
          </button>
        </div>
      ) : null}
      {menu ? (
        <ContextMenu
          items={buildMenuItems(menu.event)}
          onClose={() => {
            setMenu(undefined);
            setLoadedMenuItems(undefined);
          }}
          x={menu.x}
          y={menu.y}
        />
      ) : null}
      {personMenu ? (
        <ContextMenu items={personMenu.items} onClose={() => setPersonMenu(undefined)} x={personMenu.x} y={personMenu.y} />
      ) : null}
      {hover && !menu && !dialogEvent ? (
        <EventHoverCard
          anchor={hover.anchor}
          bounds={hover.bounds}
          event={hover.event}
          onAction={clearHover}
          onPointerEnter={keepHover}
          onPointerLeave={leaveCard}
          {...(props.hoverOnFocus === true ? { ownsTab: true } : {})}
          {...(props.cardDesign === "sections" ? { sections: true } : {})}
          resource={resourcesById.get(hover.event.resourceId)}
          {...(props.timeZoneLabel ? { timeZoneLabel: props.timeZoneLabel } : {})}
          {...(props.hoverUndated === true ? { undatedText: props.unscheduledUndatedText ?? strings.noDate } : {})}
          {...(props.minutesLength !== undefined ? { minutesLength: props.minutesLength } : {})}
          {...(recordPencil && hover.pencilInCard === true
            ? { pencil: <PencilButton name={hover.event.title} onOpen={() => openSubject({ element: wrapperRef.current as HTMLElement, event: hover.event })} pencil={recordPencil} place="card" /> }
            : {})}
        />
      ) : null}
      {resourceHover && resourceCard && !menu && !dialogEvent ? (
        <ResourceHoverCard
          anchor={resourceHover.anchor}
          bounds={resourceHover.bounds}
          card={resourceCard}
          grows={resourceHover.grows}
          onPointerEnter={keepHover}
          onPointerLeave={leaveCard}
          {...(props.hoverOnFocus === true ? { ownsTab: true } : {})}
          resource={resourceHover.resource}
        />
      ) : null}
      {dialogEvent ? (
        <BoardEventDialog
          availableTags={props.availableTags}
          tagMode={props.tagMode}
          onRequiredTagsChange={props.onRequiredTagsChange}
          editable={canEdit}
          event={dialogEvent}
          onClose={() => setDialogEvent(undefined)}
          onDeleteEvent={
            props.onDeleteEvent
              ? (event) => {
                  setDialogEvent(undefined);
                  requestDelete([event]);
                }
              : undefined
          }
          onEventChange={props.onEventChange}
          onTogglePin={props.onTogglePin}
          resources={props.resources}
          tagColors={props.tagColors}
          validateChange={props.validateChange}
        />
      ) : null}
      {pendingDelete ? (
        // An alert dialog: a click outside leaves it open, as in Fluent.
        <DialogLayer onEscape={() => setPendingDelete(undefined)}>
          <div
            aria-label={
              pendingDelete.length === 1
                ? strings.deleteConfirmTitle
                : formatString(strings.deleteConfirmCount, { count: pendingDelete.length })
            }
            aria-modal="true"
            className="chrona-sched__dialog chrona-sched__confirm-dialog"
            onClick={(clickEvent) => clickEvent.stopPropagation()}
            role="alertdialog"
          >
            <div className="chrona-sched__dialog-header">
              <span className="chrona-sched__dialog-title">
                {/* A set is counted in the title, the body and the button alike. */}
                {pendingDelete.length === 1
                  ? strings.deleteConfirmTitle
                  : formatString(strings.deleteConfirmCount, { count: pendingDelete.length })}
              </span>
            </div>
            <p>
              {pendingDelete.length === 1
                ? formatString(strings.deleteConfirmMessage, {
                    title: pendingDelete[0]?.title ?? "",
                  })
                : strings.deleteConfirmUndone}
            </p>
            <div className="chrona-sched__dialog-actions">
              <button
                onClick={() => setPendingDelete(undefined)}
                type="button"
              >
                {strings.cancel}
              </button>
              <button
                className="chrona-sched__dialog-danger-primary"
                onClick={confirmPendingDelete}
                type="button"
              >
                {pendingDelete.length === 1
                  ? strings.deleteConfirmAction
                  : formatString(strings.menuDeleteCount, { count: pendingDelete.length })}
              </button>
            </div>
          </div>
        </DialogLayer>
      ) : null}
      {pendingUnschedule && pendingUnschedule.length > 0 ? (
        <DialogLayer onEscape={() => setPendingUnschedule(undefined)}>
          <div
            aria-label={
              pendingUnschedule.length > 1
                ? formatString(strings.unscheduleConfirmCountTitle, { count: pendingUnschedule.length })
                : formatString(strings.unscheduleConfirmTitle, { title: pendingUnschedule[0]?.title ?? "" })
            }
            aria-modal="true"
            className="chrona-sched__dialog chrona-sched__confirm-dialog"
            role="alertdialog"
          >
            <div className="chrona-sched__dialog-header">
              <span className="chrona-sched__dialog-title">
                {/* A set is counted in the title and the button, as Delete is; the body says what happens. */}
                {/* A host's title may name the item ({title}); the package's own names none, so it reads as before. */}
                {pendingUnschedule.length > 1
                  ? formatString(strings.unscheduleConfirmCountTitle, { count: pendingUnschedule.length })
                  : formatString(strings.unscheduleConfirmTitle, { title: pendingUnschedule[0]?.title ?? "" })}
              </span>
            </div>
            <p>
              {pendingUnschedule.length > 1
                ? strings.unscheduleConfirmCount
                : formatString(strings.unscheduleConfirmMessage, {
                    title: pendingUnschedule[0]?.title ?? "",
                  })}
            </p>
            <div className="chrona-sched__dialog-actions">
              <button
                onClick={() => setPendingUnschedule(undefined)}
                type="button"
              >
                {strings.cancel}
              </button>
              <button
                className="chrona-sched__dialog-primary"
                data-testid="confirm-unschedule"
                onClick={() => {
                  const [single] = pendingUnschedule;
                  if (pendingUnschedule.length === 1 && single) {
                    props.onUnscheduleEvent?.(single);
                  } else if (props.unassignedResourceId && props.onEventsChange) {
                    // The set goes to nobody in one change, one undo step: the host writes each as Unschedule does.
                    const nobody = props.unassignedResourceId;
                    props.onEventsChange(
                      pendingUnschedule.map((event) => ({
                        event,
                        result: { end: event.end, resourceId: nobody, start: event.start },
                        verdict: allowVerdict,
                      })),
                    );
                  } else {
                    for (const event of pendingUnschedule) {
                      props.onUnscheduleEvent?.(event);
                    }
                  }
                  setPendingUnschedule(undefined);
                }}
                type="button"
              >
                {pendingUnschedule.length > 1
                  ? formatString(strings.menuUnscheduleCount, { count: pendingUnschedule.length })
                  : strings.unscheduleConfirmAction}
              </button>
            </div>
          </div>
        </DialogLayer>
      ) : null}
      {extension?.overlays?.(boardState)}
      {conversionOpen && conversion ? (
        <ConversionDialog
          capabilities={props.solveCapabilities}
          decorations={props.decorations}
          events={props.events}
          onClose={() => setConversionOpen(false)}
          // The click closes the dialog at once: the run's progress, or
          // the reason it could not start, shows on the board.
          onConnect={
            conversion.onConnect
              ? () => {
                  setConversionOpen(false);
                  conversion.onConnect?.();
                }
              : undefined
          }
          onLearnMore={conversion.onLearnMore}
          portalUrl={conversion.portalUrl}
          resources={props.resources}
          timeZone={props.wireTimeZone}
          toInstant={props.toInstant}
          unscheduledEvents={props.unscheduledEvents}
          window={props.window}
        />
      ) : null}
      {groupAction ? (
        <GroupActionDialog
          events={groupAction.events}
          kind={groupAction.kind}
          onApply={(changes) => {
            if (changes.length > 1 && props.onEventsChange) {
              props.onEventsChange(changes);
            } else {
              for (const change of changes) {
                props.onEventChange?.(change);
              }
            }
          }}
          onClose={() => setGroupAction(undefined)}
          resources={props.resources}
          validateChange={props.validateChange}
        />
      ) : null}
      {draftDialogEvent ? (
        <BoardEventDialog
          availableTags={props.availableTags}
          tagMode={props.tagMode}
          onRequiredTagsChange={props.onRequiredTagsChange}
          editable
          event={draftDialogEvent}
          mode="create"
          onClose={() => setDraftRange(undefined)}
          onSaveDraft={(draft) => props.onCreateEvent?.(draft)}
          resources={props.resources}
          tagColors={props.tagColors}
          validateChange={props.validateChange}
        />
      ) : null}
    </div>
  );
  return (
    <BoardExtensionProvider extension={drawnExtension}>
      <ResourceOpenProvider value={resourceOpens(props)}>{shell}</ResourceOpenProvider>
    </BoardExtensionProvider>
  );
}

export function SchedulerSurface(props: SchedulerSurfaceProps): JSX.Element {
  const rootRef = React.useRef<HTMLDivElement | null>(null);
  const portalsRef = React.useRef<HTMLDivElement | null>(null);
  const fullScreen = useFullScreenRoot(rootRef, portalsRef);
  // The portals node as state, so a pop-up rendered before it mounted still finds it.
  const [popups, setPopups] = React.useState<HTMLDivElement | null>(null);
  const portals = React.useCallback((node: HTMLDivElement | null): void => {
    portalsRef.current = node;
    setPopups(node);
  }, []);
  const { locale, theme } = props;
  // The board's words, the same object while they are: the board state and every view that reads them keep theirs.
  const strings = useKeptSame(props.extension?.strings ? { ...props.strings, ...props.extension.strings } : props.strings);
  // The board's look, which its dialogs carry over the window (dialogLayer.tsx).
  const look = React.useMemo<BoardLook>(
    () => ({
      lang: locale,
      popups: popups ?? undefined,
      root: rootRef,
      style: theme ? { ...themeToCssVariables(theme), colorScheme: colorSchemeOf(theme.background) } : undefined,
    }),
    [locale, popups, theme],
  );
  return (
    <div
      className="chrona-sched"
      // The user's language on the control, so the browser hyphenates its words as that language does.
      lang={props.locale}
      ref={rootRef}
      style={look.style}
    >
      <FullScreenProvider value={fullScreen}>
        <BoardLookProvider value={look}>
          <DragProvider>
            <SchedulerStringsProvider strings={strings}>
              <BoardLocaleProvider hourFormat={props.hourFormat} locale={props.locale}>
                <BoardExtensionProvider extension={props.extension}>
                  <InteractionShell {...props} />
                </BoardExtensionProvider>
              </BoardLocaleProvider>
            </SchedulerStringsProvider>
          </DragProvider>
        </BoardLookProvider>
      </FullScreenProvider>
      <div aria-live="polite" className="chrona-sched__live" role="status">
        {props.announcement}
      </div>
      <div className="chrona-sched__portals" ref={portals} />
    </div>
  );
}

/** A solve that is under way: queued, running or stopping. */
function solveIsRunning(state: SolveState | undefined): boolean {
  return state?.status === "queued" || state?.status === "running" || state?.status === "stopping";
}
