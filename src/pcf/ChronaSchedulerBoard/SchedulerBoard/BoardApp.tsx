import * as React from "react";
import {
  Button,
  FluentProvider,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  Spinner,
  type Theme,
  makeStyles,
  mergeClasses,
  tokens,
  webLightTheme,
} from "@fluentui/react-components";

import {
  CalendarArrowRight20Regular,
  CalendarCancel20Regular,
  Checkmark16Regular,
  CheckmarkCircle16Regular,
  CheckmarkCircleWarning16Regular,
  Dismiss16Regular,
  DismissCircle16Regular,
  ErrorCircle16Regular,
  Info16Regular,
  LocationOff16Regular,
  Map20Regular,
  Open20Regular,
  PersonSubtract16Regular,
  PersonSwap20Regular,
  Pin20Regular,
  PinOff20Regular,
  Play16Regular,
  Prohibited16Regular,
  Sparkle16Regular,
  TextDescription20Regular,
  Warning16Regular,
} from "@fluentui/react-icons";

import {
  AttentionGlyph,
  type BoardExtension,
  type ViewPanel,
  buildNonWorkingDecorations,
  type ChangeVerdict,
  type DragAim,
  dateNamesFrom,
  defaultSchedulerStrings,
  defaultTimelineConfig,
  EditGlyph,
  EventDialog,
  type EventMenuDress,
  colorSchemeOf,
  fluentThemeToSchedulerTheme,
  themeToCssVariables,
  type FluentV9Tokens,
  formatClock,
  formatDateLabel,
  formatDayLabel,
  formatTimeZoneCity,
  formatTimeZoneLabel,
  formatUtcOffsetLabel,
  fromDisplayZone,
  ghostIdOf,
  HoverCardRows,
  logHourFormatUnread,
  normalizeTimeZoneId,
  type RecordPencil,
  type ResourceCard,
  resolveWindowForScale,
  type RosterDay,
  type RosterDayMark,
  type RowDecoration,
  type RowUnderlayInput,
  type SchedulerResource,
  type SchedulerStrings,
  SchedulerSurface,
  type SchedulerSurfaceProps,
  type SchedulerTimeScale,
  type SchedulerUiEvent,
  type RowsFollow,
  type TimelineChange,
  toDisplayZone,
  useBoardHourFormat,
  useDragController,
  zoneOffsetMinutes,
} from "@chrona/scheduler-ui";

import type { NavigateTo } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import type { SettingsHost } from "../../../packages/scheduler-settings/src/host";
import { activatingThenRead, savingThenRead } from "./boardSettings";
import { SettingsDialog } from "./SettingsDialog";
import { type BoardLayout, FIRST_ASKED_LAYOUT, layoutFrom, noRoadFrom, openingMoment, READABLE_PX_PER_HOUR, type ViewStore } from "./boardLayout";
import { type CardFormats, CardFailure, cardScope, FactsCache, factsBlocks, readFacts, type ResourceFacts, type SayCause } from "./boardCard";
import { type DetailFormats, detailRows, detailsById as detailsOfWork, type MapPoint, mapsUrl } from "./boardDetails";
import { type CauseNames, causeText, type MarkWords, resourceMark, workMark } from "./boardCauses";
import { colorByFor, colorsOf, warnedOf } from "./boardColor";
import { initialsOf, isStacked, mapCounts, mapDayOf, type MapRoute, mapRoutes, type MapStop, routeColor, routePicks, MAP_SLID, squareFit, tripFrom, zoomFollows, unscheduledOnDay } from "./boardMapPanel";
import { type At, compare, type DaySide, movedWork, notWorkedOut, placesAt, plannedRoute, savedDayTravel, savingSaid } from "./boardMapReview";
import { MapDialog } from "./MapDialog";
import { MapPanel, type PanelBreakLine, type PanelCard, type PanelCompare, type PanelReview, type PanelRoute, type PanelUnscheduled, type Tip } from "./MapPanel";
import { linesAsker, type LinesAsk, RoadLineReader, type RouteNode } from "./boardRoadLines";
import { browserApi, browserClock, type PassAsk, passAsker } from "./mapFile";
import { RouteKey } from "./MapRoutes";
import { EfficiencyBar, EfficiencyGlyph, RowBusy, StaleTripGlyph, TravelLayer, TripGlyph, UnknownTripGlyph, WaitGlyph } from "./TravelLayer";
import {
  type DayOf,
  efficiencyOf,
  isDarkTheme,
  planRouteShifts,
  recordUse,
  type RouteStop,
  recordRoute,
  routeStops,
  placeKey,
  planShiftDays,
  rowSegments,
  sayTrip,
  segmentPlace,
  type ShiftBounds,
  shiftBoundsOf,
  shiftTimeOf,
  type TravelFitSetting,
  travelMisfit,
  type TravelSegment,
  type TravelSource,
  type TravelTable,
  type Trip,
  tripsKeepClear,
  underWayTrips,
  withPairs,
  workDays,
} from "./boardTravel";
import { writeTravelDocument } from "./boardTravelDocument";
import {
  dropTrips,
  type LegAnswer,
  legKey,
  legsOf,
  LOOKUP_MOST_LEGS,
  LOOKUP_TIMEOUT_MS,
  lookupTravel,
  MOST_TRAVEL_ROWS,
  outcomeOf,
  partsOf,
  planDrop,
  type ResolvedTravel,
  resolveWrites,
  sayTravelOutcome,
  tableAnswer,
  type TravelLeg,
  type TravelMove,
  type TravelOutcome,
  updateWrites,
} from "./boardTravelMove";
import { sayRules } from "./boardRuleWords";
import { useBoardTravel } from "./useBoardTravel";
import { type OutsidePlace, leftOutOfTravel, outsideWork, sayLeftOutOutside, sayOutsideNames, sayRegions, travelBars } from "./boardTravelCoverage";
import { TravelCredit } from "./TravelCredit";
import { type Box, floatBeside, LINE_GAP, LINE_WIDTH, lineWidthIn, type Side } from "./boardFloat";
import {
  type ChangeTo,
  type DropInput,
  type DropSay,
  type DropVerdict,
  type ManualChange,
  type ManualSaved,
  type ManualTravel,
  MOST_CHANGES,
  type Accepted,
  TRAVEL_DOES_NOT_FIT,
  acceptedOf,
  anywayStill,
  othersWith,
  type SavedWith,
  heldLegendOf,
  PINS_AT_WARN,
  pinsAtWarn,
  sayWarnedMany,
  cardWarnings,
  checkDrop,
  checkHeld,
  checkRow,
  overridable,
  rowShadeOf,
  dayMarksOf,
  drawnWork,
  joinReasons,
  joinedReasons,
  isOutsideTime,
  overlapInGeneral,
  dayOfMoment,
  type MomentSide,
  movesOf,
  nonWorkingOf,
  notAvailableOf,
  othersOf,
  savedVerdict,
  movesItem,
  askedReasons,
  saySaved,
  sayWarnPin,
  savedTone,
  sayCheck,
  sayHours,
  sayLength,
  sayManualRefusal,
  sayTimes,
  sayUnknownTitle,
  sayVerdict,
  sayWarnings,
  saveManual,
  stamp,
} from "./boardManual";
import type { Allowances } from "./boardCommute";
import { type BreakStop, type HeldStop, knownTrips, lessOf, momentOf, type PlannedBreak, type RowBreak, rowBreaks, stopOfBreak, tripsAfterBreaks, tripsOf } from "./boardBreaks";
import { BreakGlyph, BreakLayer } from "./BreakLayer";
import { hoursReasonOf, type PlacementSpan } from "./boardPlacement";
import { idOf, mapResources, mapWork, OPEN_ROW_ID } from "./boardMap";
import { askedDates, datesAwaitAnswer, datesOfWindow, sayInstantOnClock } from "./boardDates";
import {
  type ActionCall,
  type BoardAnswer,
  type BoardSettings,
  dateParts,
  DETAILS_TIMEOUT_MS,
  type DetailsAsk,
  type PlanningMode,
  readBoard,
  type ReadDates,
  type ReadResource,
  type ReadWork,
  readWorkDetails,
  type TableNames,
  withDetails,
  workParts,
} from "./boardRead";
import { boxOffset, endShrink, fitToSection, type Measured, type MeasureHost, moreRowsHeight, panelSlide, type Rest, restOf, rowsOffsetAt, type Scrolled, scrollerOf, scrollForRows, scrollForSlide, type Section, staysAtEnd, stickTop } from "./boardSize";
import { boardScrollbar } from "./boardScrollbar";
import { type BoardState, boardHourOf, failedState, type KnownNames, notSavedState, stateOf, zoneUnknownState } from "./boardStates";
import { type BoardWords, fill, namedWords, tableInSentence } from "./boardStrings";
import { proposalChecks, proposedWork } from "./boardProposal";
import { newOperationId, type RunWindow } from "./boardRun";
import { type KeptNoRoad, keepNoRoad, noRoadOf, runNames, sayDistance, sayTravel, sayTravelTime, windowDays } from "./boardRunState";
import { AppliedNotice, BusyOverlay, ProposalBar, applySaid } from "./ProposalBar";
import { useBusyAction } from "./busyAction";
import { sayApplied } from "./boardSaveState";
import { type PlanView, PlanLineBar, PlanOfferButtons, RunDialogs, RunEntry } from "./RunDialogs";
import { lineKey, lineOf, trialEndDay } from "./boardAllowance";
import { type PlanLinks, planLinks } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import { type ManualAsk, type TravelAsk, useBoardManual } from "./useBoardManual";
import { type AnywayItem, AssignAnywayDialog } from "./AssignAnywayDialog";
import { type KeptProposal, useBoardProposal } from "./useBoardProposal";
import { type KeptRun, useBoardRun } from "./useBoardRun";

/**
 * What the board keeps while the form is open, held by the control and not by React: the dates shown and how the
 * planner sized things. It outlives a new mount of the React tree (the platform mounts the tree anew when it changes
 * how it hosts the control). The two widths, the planner's own time scale and the zoom are also kept for the next
 * visit (boardLayout.ts, ViewStore); the dates and the interval are gone when the form closes. The layout and what
 * the bars are coloured by are the scheduler's settings: they come with every read.
 */
export interface BoardKept {
  /** The date the board shows, on the scheduler's clock; undefined until the planner has moved or the zone is known. */
  anchor?: Date;
  /** The scheduler's time zone, as the last read answered it; undefined until a read has answered. */
  zone?: string;
  /** The layout the last answer named: the dates a first read asks by (boardLayout.ts), never the layout drawn. */
  layout?: BoardLayout;
  interval: SchedulerTimeScale;
  resourceColumnWidth: number;
  panelWidth: number;
  /** The map panel: open or closed, the planner's width for it, and the colour picked for each resource that has none (held while the form is open, never saved). */
  mapOpen: boolean;
  mapWidth?: number;
  mapPicks: Map<string, number>;
  unscheduledFilter: "all" | "window";
  zoomByInterval: Record<string, number>;
  slotMinutes?: number;
  /** The two tables' own names, as the last answer carried them: a read that fails later is named with them. */
  names: TableNames;
  /** The Auto Schedule run of this form's visit: followed on, and reachable from the board's indicator, after a new mount. */
  run: KeptRun;
  /** The plan under review on the board and its save: kept across a new mount, as the run is. */
  proposal: KeptProposal;
}

export function newBoardKept(): BoardKept {
  return { interval: "week", mapOpen: false, mapPicks: new Map(), names: {}, panelWidth: 200, proposal: {}, resourceColumnWidth: 168, run: { open: false }, unscheduledFilter: "all", zoomByInterval: {} };
}

/** What the control hands the board from the form: read from the PCF context in index.ts. */
export interface BoardHost {
  /** The scheduler's record id; undefined on a record that is not saved yet. */
  readonly recordId: string | undefined;
  readonly languageId: number;
  /** The user's locale for numbers and names, as a BCP 47 tag. */
  readonly locale: string | undefined;
  /** The week's first day, 0 Sunday to 6 Saturday, from the user's settings. */
  readonly weekStartsOn: number;
  readonly words: BoardWords;
  readonly surfaceStrings: Partial<SchedulerStrings>;
  /** Scheduler settings' own "Start setup", in the user's language: the one action of a scheduler with no setup. */
  readonly startSetup: string;
  /** Scheduler settings' host for this record, with Chrona Data Wrangler's inside it: what the board's own dialog shows them through. */
  readonly settings: SettingsHost;
  /** The host's resolved Fluent theme; undefined with modern theming off. */
  readonly tokenTheme: Theme | undefined;
  readonly call: ActionCall;
  /** Where the planner's view is kept: for the user and this scheduler. */
  readonly viewStore: ViewStore;
  /** The app's navigateTo, read when a record opens; undefined outside a model-driven app. */
  readonly navigate: () => NavigateTo;
  /** Opens an address outside the app, in a new tab, through the platform (context.navigation.openUrl); throws where the host has none. */
  readonly openUrl: (url: string) => void;
  /**
   * The Chrona Portal's address as the environment holds it (chr_ChronaPortalUrl), for Plan and billing where no answer of
   * Chrona's carried it (planHost.ts portalUrlReader); it rejects with the cause. Asked only when such a state shows.
   */
  readonly readPortalUrl: () => Promise<string>;
  /** The environment's host name, which Plan and billing's address names ("org.crm6.dynamics.com"). */
  readonly environmentHost: string | undefined;
  readonly kept: BoardKept;
  /** The height the platform gives the control, when it gives one; on a form it gives none and the control sizes itself. */
  readonly allocatedHeight: number;
  /** The user's Power Apps date and time formats (context.userSettings.dateFormattingInfo): the user's own hour format comes from its short time pattern. */
  readonly dateFormattingInfo: unknown;
}

/** What the board holds of the last read. */
interface BoardData {
  readonly revision: string;
  readonly mode: PlanningMode;
  readonly resourceTable: string;
  readonly workTable: string;
  /** The two tables' own names in the user's language, as the read answered them. */
  readonly names: TableNames;
  /** The tables whose Colour field the setup sets: what the board can colour by. */
  readonly colorFields: readonly string[];
  /** Whether the active setup plans travel, as the read answered it: a run shows its Travel times step by it from the start. */
  readonly travel: boolean;
  /** Whether a save can pin a work item (the setup maps a Pinned column a save writes): Assign anyway pins there. */
  readonly pins: boolean;
  /** With travel: the scheduler's Travel doesn't fit rule, what a drop whose travel does not fit does (S17c). */
  readonly travelDoesNotFit?: TravelFitSetting;
  /** With travel: the setup's travel time adjustment's multiplier, as the read answered it. */
  readonly travelMultiplier?: number;
  /** With travel: the setup's commute allowances, as the read answered them. */
  readonly commute?: Allowances;
  /** The scheduler's board settings, as the read answered them. */
  readonly board: BoardSettings;
  /** Whether the user can change the scheduler's settings, as the read answered it: the failures send them there, or to their admin. */
  readonly canChangeSettings: boolean;
  readonly resources: readonly ReadResource[];
  readonly work: readonly ReadWork[];
  /** Manual's work with no time yet; empty in the other modes. */
  readonly unscheduled: readonly ReadWork[];
  /** The dates the work was read for. */
  readonly windowKey: string;
  /** The same dates as the answer named them: the details of the rows in view are asked for these. */
  readonly workDates: ReadDates;
  /** A number each read of the work takes: the details read for one answer of the work are no part of the next. */
  readonly workStamp: number;
  /** The dates the resources were judged for: the dates the layout drew when they were read. */
  readonly resourceKey: string;
  /** The same dates as the answer named them: the board holds each resource's working hours, time not available and breaks for these days alone. */
  readonly resourceDates: ReadDates;
  /** Whether a finished territory card of the setup means Works in, as the resources' read answered it; undefined when it answered none. */
  readonly worksInUsed: boolean | undefined;
}

/** The words of each record the board marks, by the record's id on the board. */
interface BoardMarks {
  readonly resources: ReadonlyMap<string, MarkWords>;
  readonly work: ReadonlyMap<string, MarkWords>;
  /** The ready work whose resource the setup's filter leaves out: why each is in the side list. */
  readonly leftOut: ReadonlySet<string>;
}

const NO_MARKS: BoardMarks = { leftOut: new Set(), resources: new Map(), work: new Map() };

/** A work item's menu on the board: each action with its Fluent icon, and Unschedule apart from the edits before it. */
const EVENT_MENU: EventMenuDress = {
  dividerBefore: ["unschedule"],
  icons: {
    "move-to": <CalendarArrowRight20Regular />,
    open: <TextDescription20Regular />,
    "open-record": <Open20Regular />,
    pin: <Pin20Regular />,
    "reassign-to": <PersonSwap20Regular />,
    unpin: <PinOff20Regular />,
    unschedule: <CalendarCancel20Regular />,
  },
};

/**
 * The layout's own area in the page: the grid drawn, without the side list beside it or the resources' names before
 * it; the board's when none is drawn.
 */
function layoutArea(root: HTMLElement): Box {
  let view = root.querySelector(".chrona-sched__layout")?.firstElementChild;
  // With a panel beside the view (the map's slot), the view's wrapper is drawn with display: contents and has no box of
  // its own: the area is then its first child that has one. Measured as it was, a save's result was placed in an area
  // of no size, at the board's top left corner, one word to a line.
  while (view instanceof HTMLElement && view.getClientRects().length === 0 && view.firstElementChild) {
    view = view.firstElementChild;
  }
  const box = (view instanceof HTMLElement ? view : root).getBoundingClientRect();
  const names = view?.querySelector(".chrona-sched__resource-label")?.getBoundingClientRect();
  const left = names && names.right > box.left && names.right < box.right ? names.right : box.left;
  return { bottom: box.bottom, left, right: box.right, top: box.top };
}

const within = (value: number, low: number, high: number): number => Math.max(low, Math.min(value, Math.max(low, high)));

/**
 * Puts a floating line beside what it is about, inside an area of the board (boardFloat.ts): it keeps to its width and
 * wraps, takes the first side that has room and covers no card, and is never over what it is about while a side is off it.
 */
function placeBeside(element: HTMLElement, root: HTMLElement, area: Box, box: Box, sides: readonly Side[], along?: Box): void {
  const board = root.getBoundingClientRect();
  putLength(element, "maxWidth", `${lineWidthIn(area)}px`);
  const float = floatBeside(area, box, { height: element.offsetHeight, width: element.offsetWidth }, sides, along, cardBoxes(root));
  putLength(element, "left", `${float.left - board.left}px`);
  putLength(element, "top", `${float.top - board.top}px`);
  putData(element, "floatSide", float.side);
  // Whether a spot covered no card: where one did, the line covers none (boardManual.spec.ts reads it).
  putData(element, "floatFree", String(float.fits));
  if (element.style.visibility !== "visible") {
    element.style.visibility = "visible";
  }
}

/*
 * A floating line is placed again every frame while it shows, to follow the board under it. A value written to the
 * page, even the value already there, makes the browser lay the page out again at the next read: a line at rest then
 * cost one layout a frame for as long as it showed (measured 2026-12-07, boardResultIdle.spec.ts). So each write is made
 * only when the value changes. The browser gives a length back in its own rounding, so a length is compared with the
 * one asked for last, kept per element.
 */
const lengthsAsked = new WeakMap<HTMLElement, Partial<Record<"left" | "maxWidth" | "top", string>>>();
function putLength(element: HTMLElement, name: "left" | "maxWidth" | "top", value: string): void {
  const asked = lengthsAsked.get(element) ?? {};
  if (asked[name] === value && element.style[name] !== "") {
    return;
  }
  element.style[name] = value;
  lengthsAsked.set(element, { ...asked, [name]: value });
}
function putData(element: HTMLElement, name: string, value: string): void {
  if (element.dataset[name] !== value) {
    element.dataset[name] = value;
  }
}

/** Every card drawn on the board, in the page: a floating line covers none of them where it has a free spot. */
function cardBoxes(root: HTMLElement): Box[] {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-event-id]"))
    .filter((one) => !one.classList.contains("chrona-sched__bar--ghost"))
    .flatMap((one) => Array.from(one.getClientRects()))
    .filter((rect) => rect.width > 0 && rect.height > 0)
    .map((rect) => ({ bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top }));
}

/** A timeline row of a resource in the page: its name cell carries the resource's id, and the row follows it. */
const rowElement = (root: HTMLElement, resourceId: string): Element | null => root.querySelector(`[data-resource-id="${CSS.escape(resourceId)}"] + [role="row"]`) ?? root.querySelector(`[data-resource-id="${CSS.escape(resourceId)}"]`);

/** A work item's card in the page: its bar, or its item in the side list; a faded copy of it is not it. */
function cardElement(root: HTMLElement, id: string): HTMLElement | undefined {
  const found = Array.from(root.querySelectorAll<HTMLElement>(`[data-event-id="${CSS.escape(id)}"]`)).filter((one) => !one.classList.contains("chrona-sched__bar--ghost") && one.getClientRects().length > 0);
  return found[0];
}

/** The result of a save, said at the card of the work item it is about. */
interface CardResult {
  /** A new result replaces the one before, and its time starts again. */
  readonly key: number;
  /** The work item whose card it is at. */
  readonly id: string;
  /** Its row: where the result goes when the card is out of view. */
  readonly resourceId?: string;
  readonly tone: "success" | "warning" | "error" | "info";
  /** With `warning`: saved against the rules (Assign anyway): the mark's own glyph, not the one of a saved warning. */
  readonly against?: true;
  readonly text: string;
  /** The line below the first: why, and what to do, for a save that was not made; the warnings of one that was. */
  readonly sentence?: string;
  /** The text with when the work item is: at the row's edge, where the card is not in view. */
  readonly timed: string;
}

/** How long the result of a save stays at its card: saved, and what did not go as asked. */
const RESULT_MS = 6_000;
const RESULT_PROBLEM_MS = 12_000;

const keyOf = (dates: ReadDates): string => `${dates.first}|${dates.endBefore}`;

/** The view's scroller whose rows the form scrolls (@chrona/scheduler-ui, rowsFollow.ts, which marks it). */
const ROWS_VIEW = "[data-rows-follow]";
// The map panel's sliding box under its pinned header and routes rows (MapPanel, styles.own: the square map and the
// foot line): what the board slides at the end of the form's scroll.
const MAP_OWN = "[data-map-own]";
// The map's own box in it, and the map's zoom buttons (MapPanel).
const MAP_BOX = "[data-map-box]";
const MAP_ZOOM = "[data-map-zoom]";

const useStyles = makeStyles({
  // The board's room on a form (boardSize.ts): the board's own box, then the height of the rows not shown at rest and of what the box is shorter by at the end of the scroll.
  room: {
    minWidth: 0,
    position: "relative",
    width: "100%",
  },
  root: {
    backgroundColor: tokens.colorNeutralBackground1,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    overflow: "hidden",
    position: "relative",
    width: "100%",
    // Notices that stack above the toolbar keep a gap between them, and the last one from what follows it (Matt
    // 2026-11-26: "yeah stacked need a gap").
    "& > .fui-MessageBar + *": {
      marginTop: tokens.spacingVerticalS,
    },
    /*
     * The grid takes focus when the pointer goes down on a bar, so its keys work after a drag. The browser draws its
     * focus frame then when a key was the last thing pressed (Escape to let go of a drag, say): a drop with the pointer
     * draws no frame around the grid. The next key brings it back (data-board-pointer, set and cleared by the board).
     */
    "&[data-board-pointer] .chrona-sched__timeline:focus-visible": {
      outlineStyle: "none",
    },
  },
  // The toolbar's Map toggle: its icon beside its word; pressed, Fluent's selected look of a toggle button.
  mapToggle: { alignItems: "center", columnGap: tokens.spacingHorizontalXS, display: "inline-flex" },
  // A route's key after its resource's name, while the map is open.
  mapRowKey: { marginInlineStart: tokens.spacingHorizontalXS, verticalAlign: "middle" },
  mapToggleOn: { backgroundColor: tokens.colorNeutralBackground1Selected, "& svg": { color: tokens.colorCompoundBrandForeground1 } },
  surface: {
    flexBasis: 0,
    flexGrow: 1,
    minHeight: 0,
    // The Roster grid's chip names the work item by the record's label, not a two-letter shift code: a day is wide
    // enough for one mark (the pin, or the wider mark of a change saved with a warning), a label of seven characters
    // and the longest start time, "12:36pm" (the board package's own width variable, 66px for a code).
    "& .chrona-sched__roster": {
      "--chrona-roster-day": "132px",
    },
    // A chip with less room than its content (both marks, a longer label) shows its start time whole: the label gives
    // way and ends in an ellipsis. The chip's hover card and its accessible name carry the whole label.
    "& .chrona-sched__roster .chrona-sched__chip--compact .chrona-sched__chip-code": {
      flexShrink: 1,
      minWidth: 0,
    },
    "& .chrona-sched__roster .chrona-sched__chip--compact .chrona-sched__chip-time": {
      flexShrink: 0,
    },
    /*
     * The timeline is wider than the board (it is never fitted to it), so its scrollbar always shows: drawn by the
     * page, never an overlay that hides while the pointer is elsewhere. Side to side the grid scrolls inside the
     * board; up and down the form's section scrolls its rows (boardSize.ts). Every part of the board that scrolls (the
     * layouts, the side list) has the same one.
     */
    ...boardScrollbar("inside"),
    /*
     * The hover card of a marked item. Its width is its content's, up to the package's limit, wherever the item is:
     * near the board's right edge the package's card took what room was left and broke short values in two. A
     * heading that still wraps keeps the glyph on its first line.
     */
    "& .chrona-sched__hover-card": {
      minWidth: "280px",
    },
    // A resource's card keeps the package's one width in every state (its wait, its failure, its facts).
    "& .chrona-sched__hover-card:not(.chrona-sched__hover-card--resource)": {
      width: "max-content",
    },
    /*
     * On a bar, a chip or a side-list item filled with a record's colour the warm tone of a mark may not read: the
     * mark takes the item's own text, which is picked to read on the fill. A selected item gets a ring of the board's
     * background inside the brand ring, so the selection shows on a fill of the brand's own colour too.
     */
    "& [data-on-color] .chrona-sched__shift-mark--attention": {
      color: "inherit",
    },
    "& .chrona-sched__bar--selected[data-on-color]": {
      boxShadow: `0 0 0 2px ${tokens.colorNeutralBackground1}, 0 0 0 4px ${tokens.colorBrandStroke1}`,
    },
    // A row the dragged work item can't go on, under the pointer: its hatch alone, no brand stroke or tint of a drop target.
    "& .chrona-sched__row-canvas--drop-hover:has(.chrona-sched__preview--block)": {
      backgroundColor: "transparent",
      boxShadow: "none",
    },
    "& .chrona-sched__shift-mark-details-title": {
      alignItems: "flex-start",
      lineHeight: tokens.lineHeightBase200,
    },
    "& .chrona-sched__shift-mark-details-title > .chrona-sched__shift-mark": {
      alignItems: "center",
      height: tokens.lineHeightBase200,
    },
  },
  notice: {
    flexShrink: 0,
  },
  /*
   * A notice with an action is one row: the icon, the message wrapping in its own cell, and a cell at the right that
   * holds the button, level with the icon and the first line, so the notice is only as tall as its text (Matt
   * 2026-11-25: "reserve a cell for the button to move up to the same level as the message icon"). Fluent's multiline
   * layout puts the actions on a row of their own under the text; this keeps its top alignment and wrapping and moves
   * the actions up beside the text. A board narrower than NOTICE_ROW_MIN keeps Fluent's own layout, button under the text.
   */
  noticeRow: {
    gridTemplateAreas: '"icon body secondaryActions actions"',
    gridTemplateColumns: "auto minmax(0, 1fr) auto auto",
    paddingBottom: tokens.spacingVerticalMNudge,
    "& .fui-MessageBarActions": {
      alignSelf: "start",
      marginBottom: 0,
      marginTop: 0,
      paddingRight: tokens.spacingHorizontalM,
    },
    "& .fui-MessageBarActions__containerAction": {
      alignSelf: "start",
    },
  },
  /*
   * While a work item is dragged: a line beside the pointer, under the row it is over, that names the work item with
   * its time, the row and whether that row takes it, with the reason when it does not (Matt 2026-11-19: "move it close
   * to the action"). The board package's own outline sits at the work item's time, which in a mode that keeps the time
   * can be outside the hours in view; this line follows the pointer. It stays inside the layout's own area, never over
   * the side list, and flips to the pointer's other side at an edge. It takes no pointer and moves nothing. It keeps
   * to 320 px (Matt 2026-11-19: "can it wrap so it's not quite so wide"): the work item and its time on the first
   * line, the row with its verdict and reasons below (boardFloat.ts).
   */
  dragLine: {
    alignItems: "flex-start",
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    fontSize: tokens.fontSizeBase300,
    left: 0,
    lineHeight: tokens.lineHeightBase300,
    maxWidth: `${LINE_WIDTH}px`,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalS,
    pointerEvents: "none",
    position: "absolute",
    rowGap: tokens.spacingVerticalXXS,
    top: 0,
    // Placed once the pointer is known (placeBeside).
    visibility: "hidden",
    width: "max-content",
    zIndex: 3,
  },
  /*
   * The result of a save at its card (Matt 2026-11-19): saved, saved with a warning, not saved with what to do, or not
   * known. A few seconds, then gone; the notice above keeps a refusal's action. Beside the card and never over it
   * (Matt 2026-11-19: "not place it directly over the edited item"), or at its row's edge with the time when the card
   * is out of view. It keeps to 320 px: what was saved, where and when on the first line, the reasons below.
   */
  result: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
    boxSizing: "border-box",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    fontSize: tokens.fontSizeBase300,
    left: 0,
    lineHeight: tokens.lineHeightBase300,
    maxWidth: `${LINE_WIDTH}px`,
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalS,
    pointerEvents: "none",
    position: "absolute",
    top: 0,
    visibility: "hidden",
    width: "max-content",
    zIndex: 3,
  },
  resultGlyph: {
    display: "flex",
    flexShrink: 0,
    paddingTop: "2px",
  },
  resultSuccess: {
    color: tokens.colorStatusSuccessForeground1,
  },
  resultWarning: {
    color: tokens.colorStatusWarningForeground1,
  },
  resultError: {
    color: tokens.colorStatusDangerForeground1,
  },
  resultInfo: {
    color: tokens.colorNeutralForeground2,
  },
  resultText: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  resultTitle: {
    fontWeight: tokens.fontWeightSemibold,
  },
  resultSentence: {
    color: tokens.colorNeutralForeground2,
  },
  // The drag line's first line: the work item and its time, wrapped inside the line's width.
  dragHead: {
    columnGap: tokens.spacingHorizontalM,
    display: "flex",
    flexWrap: "wrap",
    rowGap: tokens.spacingVerticalNone,
  },
  dragTitle: {
    fontWeight: tokens.fontWeightSemibold,
  },
  dragSoft: {
    color: tokens.colorNeutralForeground2,
  },
  dragAim: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalXS,
    display: "flex",
  },
  dragAllow: {
    color: tokens.colorStatusSuccessForeground1,
    display: "flex",
  },
  dragUnchecked: {
    flexShrink: 0,
    height: "16px",
    width: "16px",
  },
  dragWarn: {
    color: tokens.colorStatusWarningForeground1,
  },
  dragBlock: {
    color: tokens.colorStatusDangerForeground1,
  },
  // Under a refusal's sentence: the server's own sentence, or Dataverse's message with a failed write.
  noticeDetail: {
    color: tokens.colorNeutralForeground2,
    display: "block",
    marginTop: tokens.spacingVerticalXS,
  },
  state: {
    alignItems: "center",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    paddingBottom: tokens.spacingVerticalXXL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalXXXL,
  },
  stateBar: {
    // Wide enough for the longest state's sentence with Try again beside it, on one line.
    maxWidth: "760px",
    width: "100%",
  },
  // A resource's card while its facts are asked for: a small spinner where the facts will be, on one line.
  factsWait: {
    alignItems: "center",
    display: "flex",
    justifyContent: "flex-start",
  },
  // The card after a failed call: the sentence, then Try again, on one line where they fit.
  factsFailed: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexWrap: "wrap",
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    rowGap: tokens.spacingVerticalXS,
  },
  stateDetail: {
    color: tokens.colorNeutralForeground2,
    display: "block",
    marginTop: tokens.spacingVerticalXS,
  },
  wait: {
    alignItems: "center",
    display: "flex",
    inset: 0,
    justifyContent: "center",
    pointerEvents: "none",
    position: "absolute",
    zIndex: 2,
  },
  waitAlone: {
    position: "static",
    flexGrow: 1,
  },
  waitCard: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
    paddingBottom: tokens.spacingVerticalM,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalM,
  },
});

/** The tone of a state: a read that failed is the danger notice; what waits on the planner's own setup is calm. */
function intentOf(state: BoardState): "error" | "info" | "warning" {
  if (state.kind === "failed" || state.kind === "noAccess") {
    return "error";
  }
  return state.kind === "repair" || state.kind === "noZone" ? "warning" : "info";
}

function midnight(date: Date): Date {
  const day = new Date(date.getTime());
  day.setHours(0, 0, 0, 0);
  return day;
}

const NOTICE_MS = 8000;

/** What a mark says in full: its heading, every reason and what to do. */
interface MarkSaid {
  readonly heading: string;
  readonly lines: readonly string[];
  readonly closing: string;
  /** For a screen reader, and a bar's own tooltip: the heading, then every reason. */
  readonly label: string;
}

/**
 * A resource's mark after its name: a status, not a control. Its words are its name for a screen reader; the
 * resource's hover card lists every reason, one to a line, under the heading that says why the mark is there.
 */
function ResourceMark(props: { readonly said: MarkSaid }): JSX.Element {
  const { said } = props;
  return (
    <span aria-label={said.label} className="chrona-sched__shift-mark chrona-sched__shift-mark--attention" data-testid="scheduler-board-resource-mark" role="img">
      <AttentionGlyph />
    </span>
  );
}

/** A resource's mark under review: no road reaches where it starts or ends the day (the run's warnings; brief S17). */
function NoRoadMark(props: { readonly label: string }): JSX.Element {
  return (
    <span aria-label={props.label} className="chrona-sched__shift-mark chrona-sched__shift-mark--attention" data-testid="scheduler-board-resource-no-road" role="img" title={props.label}>
      <LocationOff16Regular />
    </span>
  );
}

/**
 * The one glyph of a placement your rules don't allow, wherever the board says it (ui-gate 2026-11-20 item 4: one idea,
 * one word, one glyph): the live drop check's refusal, a proposed card at Don't allow, and a rule the plan breaks (work
 * under way that itself breaks a rule; Matt 2026-11-20). ErrorCircle in the danger colour.
 */
function NotAllowedGlyph(): JSX.Element {
  return (
    <span data-glyph="not-allowed" style={{ color: tokens.colorStatusDangerForeground1, display: "inline-flex" }}>
      <ErrorCircle16Regular />
    </span>
  );
}

/**
 * Work that is where your rules don't allow it and is held there (Assign anyway, or records that came so): the circled
 * exclamation of "Not allowed by your rules", in the warning tone its mark, its legend entry and its saved notice
 * give it, since a planner was allowed to keep it (lead's call 2026-12-10 on ui-gate P2-1: one voice, warning tone;
 * agent design, not ruled).
 */
function AgainstRulesGlyph(): JSX.Element {
  return (
    <span data-glyph="against-rules" style={{ display: "inline-flex" }}>
      <ErrorCircle16Regular />
    </span>
  );
}

/** Work under way, kept in place in the route (Matt 2026-11-20): its own glyph, never the pin of pinned work. */
/** The map's mark of unscheduled work, on a side list item the map draws: the same diamond, with its warm centre. */
function MapDiamondGlyph(): JSX.Element {
  return (
    <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16">
      <rect fill="none" height="8.5" rx="1" stroke="currentColor" strokeWidth="1.5" transform="rotate(45 8 8)" width="8.5" x="3.75" y="3.75" />
      <rect fill={tokens.colorPaletteDarkOrangeForeground1} height="3" rx="0.5" transform="rotate(45 8 8)" width="3" x="6.5" y="6.5" />
    </svg>
  );
}

function UnderWayGlyph(): JSX.Element {
  return (
    <span data-glyph="under-way" style={{ display: "inline-flex" }}>
      <Play16Regular />
    </span>
  );
}

/** A resource's mark under review: the plan breaks a rule on its shift (work under way that breaks a rule; Matt 2026-11-20). */
function ConflictMark(props: { readonly label: string }): JSX.Element {
  return (
    <span aria-label={props.label} className="chrona-sched__shift-mark" data-testid="scheduler-board-resource-conflict" role="img" title={props.label}>
      <NotAllowedGlyph />
    </span>
  );
}


interface ResourceFactsProps {
  readonly id: string;
  /** What the facts are kept for (cardScope): another scope asks again. */
  readonly scope: string;
  readonly cache: FactsCache;
  /** The one call for this resource and the dates the board draws. */
  readonly load: () => Promise<ResourceFacts>;
  /** The answer was of another revision of the setup: the board reads again. */
  readonly onStale: () => void;
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  /** The scheduler's time zone. */
  readonly zone: string;
  /** Opens the map at a location of the resource. */
  readonly openMap: (point: MapPoint) => void;
  /** A cause in the board's short form, in the user's language: how a day that can't be read says why. */
  readonly sayCause: SayCause;
}

/**
 * The part of a resource's hover card that is asked for when the card opens: its skills, its territories and its
 * working hours on the dates shown, as rows of the card. While the call runs, a small spinner where the facts will
 * be; after a failed call, a sentence that says so and Try again. A failure is never shown as a resource with none.
 */
function ResourceFactsRows(props: ResourceFactsProps): JSX.Element | null {
  const { cache, id, load, onStale, openMap, sayCause, scope, strings, words, zone } = props;
  const styles = useStyles();
  const hourFormat = useBoardHourFormat();
  const [attempt, setAttempt] = React.useState(0);
  const [state, setState] = React.useState<{ readonly kind: "loading" } | { readonly kind: "failed" } | { readonly kind: "ready"; readonly facts: ResourceFacts }>(() => {
    const known = cache.known(scope, id);
    return known ? { facts: known, kind: "ready" } : { kind: "loading" };
  });
  // The render's latest call and way to read again: the effect asks once for a resource, a scope and an attempt.
  const latest = React.useRef({ load, onStale });
  latest.current = { load, onStale };
  React.useEffect(() => {
    const known = cache.known(scope, id);
    if (known) {
      setState({ facts: known, kind: "ready" });
      return undefined;
    }
    let live = true;
    setState({ kind: "loading" });
    cache
      .ask(scope, id, () => latest.current.load())
      .then((facts) => {
        if (live) {
          setState({ facts, kind: "ready" });
        }
        return null;
      })
      .catch((cause: unknown) => {
        // The cause, as it came: the card says the details did not load, the log says why.
        console.error(`Chrona Scheduler board: the details of the resource ${id} were not read.`, cause);
        if (live) {
          setState({ kind: "failed" });
        }
        if (cause instanceof CardFailure && cause.stale) {
          latest.current.onStale();
        }
      });
    return () => {
      live = false;
    };
  }, [attempt, cache, id, scope]);

  const formats = React.useMemo<CardFormats>(() => {
    const dateNames = dateNamesFrom(strings);
    return {
      clock: (hours, minutes) => formatClock(new Date(2000, 0, 1, hours, minutes), hourFormat),
      // "30 Nov 2026": the board's own date, with its year.
      date: (year, month, day) => `${formatDateLabel(new Date(year, month - 1, day), dateNames)} ${year}`,
      day: (year, month, day) => formatDayLabel(new Date(year, month - 1, day), dateNames),
      schedulerZone: zone,
      zone: (name) => formatTimeZoneLabel(name),
    };
  }, [hourFormat, strings, zone]);

  // Three blocks, each under its own rule: the skills and the territories, the working hours, then where the day starts and ends.
  const facts = state.kind === "ready" ? state.facts : undefined;
  const blocks = React.useMemo(() => (facts ? factsBlocks(facts, words, formats, openMap, sayCause) : undefined), [facts, formats, openMap, sayCause, words]);
  // A reason of a day the control has no words for shows the server's sentence; the log names each, once for an answer.
  const unworded = blocks?.notWorded.join(", ") ?? "";
  React.useEffect(() => {
    if (unworded !== "") {
      console.warn(`Chrona Scheduler board: no words for the day reason ${unworded} of the resource ${id}; the server's sentence is shown.`);
    }
  }, [id, unworded]);

  if (state.kind === "loading") {
    return (
      <div className="chrona-sched__hover-card-grid" data-testid="scheduler-board-card-loading" role="status">
        <div className={mergeClasses("chrona-sched__hover-card-wide", styles.factsWait)}>
          <Spinner label={words.sbCardLoading} labelPosition="after" size="tiny" />
        </div>
      </div>
    );
  }
  if (state.kind === "failed" || !blocks) {
    return (
      <div className="chrona-sched__hover-card-grid" data-testid="scheduler-board-card-failed" role="alert">
        <div className={mergeClasses("chrona-sched__hover-card-wide", styles.factsFailed)}>
          <span>{words.sbCardFailed}</span>
          <Button data-testid="scheduler-board-card-retry" onClick={() => setAttempt((count) => count + 1)} size="small">
            {strings.tryAgain}
          </Button>
        </div>
      </div>
    );
  }
  return (
    <React.Fragment>
      {blocks.facts.length > 0 ? <HoverCardRows entries={blocks.facts} testId="scheduler-board-card-facts" /> : null}
      {blocks.hours.length > 0 ? <HoverCardRows entries={blocks.hours} testId="scheduler-board-card-hours" /> : null}
      {blocks.places.length > 0 ? <HoverCardRows entries={blocks.places} testId="scheduler-board-card-places" /> : null}
    </React.Fragment>
  );
}

/**
 * Tells the board which work item is being dragged, and when the drag ends: it reads the board package's own drag
 * session, from inside the board. The board marks the rows and the time the item can't go to while it is dragged.
 */
function DragWatch(props: { readonly onChange: (id: string | undefined) => void }): null {
  const { onChange } = props;
  const dragged = useDragController().session?.sourceEvent?.id;
  React.useEffect(() => {
    onChange(dragged);
  }, [dragged, onChange]);
  React.useEffect(() => () => onChange(undefined), [onChange]);
  return null;
}

/** The row a drag is over and, once the check has run, what it says of a drop there. */
interface DragAimed {
  readonly resourceId: string;
  /** Absent until the pointer has rested on the row and the check has run. */
  readonly kind?: ChangeVerdict["kind"];
  /** With `block`: a planner can take it anyway (Assign anyway), so the line shows a warning, not a refusal. */
  readonly anyway?: true;
  readonly reason?: string;
}

/**
 * Where the drag's aim is held: outside the board's own state, so a new row or a verdict draws the drag line again and
 * nothing else (at 200 resources a draw of the whole board took about 100 ms for each row crossed).
 */
interface DragAimStore {
  readonly get: () => DragAimed | undefined;
  readonly set: (next: DragAimed | undefined) => void;
  readonly subscribe: (listener: () => void) => () => void;
}

function createDragAimStore(): DragAimStore {
  let aimed: DragAimed | undefined;
  const listeners = new Set<() => void>();
  return {
    get: () => aimed,
    set: (next) => {
      if (next === aimed) {
        return;
      }
      aimed = next;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The line while a work item is dragged: its label and its time, then the row it is over with the check's verdict. */
function DragLine(props: {
  readonly aim: DragAimStore;
  /** Over no row yet: what a drag changes here, in a mode that moves the row only. */
  readonly hint: string | undefined;
  readonly label: string;
  readonly lineRef: React.RefObject<HTMLDivElement>;
  /** The line's words changed: it is placed again at its new size. */
  readonly onChanged: () => void;
  readonly resourceNames: ReadonlyMap<string, string>;
  /** The reason shows in the line (Top-down); elsewhere it shows on the cell or beside the lane's outline. */
  readonly saysReason: boolean;
  readonly when: string | undefined;
}): JSX.Element {
  const styles = useStyles();
  const { aim: store, onChanged } = props;
  const [aimed, setAimed] = React.useState(store.get);
  React.useEffect(() => {
    setAimed(store.get());
    return store.subscribe(() => setAimed(store.get()));
  }, [store]);
  const name = aimed === undefined ? undefined : props.resourceNames.get(aimed.resourceId);
  // What the line shows: a block a planner can take anyway is a warning, as the target's outline shows it.
  const aim = aimed !== undefined && name !== undefined ? { anyway: aimed.anyway === true, kind: aimed.kind, name, reason: props.saysReason ? aimed.reason : undefined, shown: aimed.anyway === true ? ("warn" as const) : aimed.kind } : undefined;
  React.useLayoutEffect(() => {
    onChanged();
  }, [aim?.kind, aim?.shown, aim?.name, aim?.reason, onChanged]);
  return (
    // The outline on the grid says the same to a screen reader: this line is for the eye, wherever the grid is scrolled.
    <div aria-hidden="true" className={styles.dragLine} data-drag-anyway={aim?.anyway ? "true" : undefined} data-drag-verdict={aim ? (aim.kind ?? "pending") : "none"} data-testid="scheduler-board-drag-line" ref={props.lineRef}>
      <span className={styles.dragHead}>
        <span className={styles.dragTitle}>{props.label}</span>
        {props.when ? <span className={styles.dragSoft}>{props.when}</span> : null}
      </span>
      {aim ? (
        <span className={mergeClasses(styles.dragAim, aim.shown === "block" && styles.dragBlock, aim.shown === "warn" && styles.dragWarn)}>
          {/* Not checked yet (the pointer has not rested on the row): the mark's place stays empty, so the row's name does not move when the verdict comes. */}
          {aim.shown === undefined ? <span className={styles.dragUnchecked} /> : aim.shown === "block" ? <Prohibited16Regular /> : aim.shown === "warn" ? <Warning16Regular /> : <span className={styles.dragAllow}><Checkmark16Regular /></span>}
          <span>{aim.reason ? `${aim.name} · ${aim.reason}` : aim.name}</span>
        </span>
      ) : null}
      {aimed === undefined && props.hint ? <span className={styles.dragSoft}>{props.hint}</span> : null}
    </div>
  );
}

/*
 * The board's surface, drawn again only when one of its props changes (Matt 2026-12-07: "build the redraw fix now").
 * The board holds many states the surface shows nothing of (a run's status, the map panel's size, a notice, a read
 * that settles): each draws the board, and drew the whole surface with it, every row, card and travel piece. The
 * board keeps each prop the same while what it says is the same, and this wrapper then keeps the surface's last draw.
 */
const BoardSurface = React.memo(function BoardSurface(props: SchedulerSurfaceProps): JSX.Element {
  return <SchedulerSurface {...props} />;
});

/**
 * What the board draws in the surface's slots that changes with states the surface itself shows nothing of: the plan's
 * bar or a save's confirmation, the toolbar's Map and Auto Schedule entries, the run's dialogs and the map panel. The
 * surface is handed one fixed element for each slot (BoardSlot), which draws what the board holds for it now: a run's
 * status or the map's size draws its slot, not the surface.
 */
interface BoardSlots {
  readonly notice: React.ReactNode;
  readonly afterIntervals: React.ReactNode;
  readonly overlays: React.ReactNode;
  readonly map: React.ReactNode;
}
const BoardSlotsContext = React.createContext<BoardSlots | undefined>(undefined);
function BoardSlot(props: { readonly name: keyof BoardSlots }): JSX.Element {
  const slots = React.useContext(BoardSlotsContext);
  return <React.Fragment>{slots?.[props.name] ?? null}</React.Fragment>;
}
const NOTICE_SLOT = <BoardSlot name="notice" />;
const AFTER_INTERVALS_SLOT = <BoardSlot name="afterIntervals" />;
const OVERLAYS_SLOT = <BoardSlot name="overlays" />;
const MAP_SLOT = <BoardSlot name="map" />;
const noticeSlot = (): React.ReactNode => NOTICE_SLOT;
const overlaysSlot = (): React.ReactNode => OVERLAYS_SLOT;
const TOOLBAR_SLOTS = { afterIntervals: (): React.ReactNode => AFTER_INTERVALS_SLOT };
/** The board's own dialog of a work item stays a view (BoardExtension.shiftDialog, below). */
const shiftDialogSlot = (dialog: React.ComponentProps<typeof EventDialog>): React.ReactNode => <EventDialog {...dialog} editable={false} />;

function Board(props: { readonly host: BoardHost }): JSX.Element {
  const { host } = props;
  const { call, kept, viewStore, navigate: navigateOf, openUrl: openAddress } = host;
  const styles = useStyles();
  const rootRef = React.useRef<HTMLDivElement>(null);
  // The board's room on a form: its own box and, under it, the height of the rows the view does not show at once (boardSize.ts).
  const roomRef = React.useRef<HTMLDivElement>(null);
  const moreRowsRef = React.useRef<HTMLDivElement>(null);
  const mounted = React.useRef(true);
  React.useEffect(() => () => {
    mounted.current = false;
  }, []);

  // ---------------------------------------------------------------- what the board shows
  const [zone, setZone] = React.useState<string | undefined>(kept.zone);
  const [data, setData] = React.useState<BoardData | undefined>();
  // The board's words, with the two tables' own names in the sentences that say what a row or a work record is called
  // (Matt 2026-12-10; boardStrings.ts, namedWords): as the read answered them, else as the last answer carried them.
  const namedResource = data?.names.resource ?? kept.names.resource;
  const namedResources = data?.names.resources ?? kept.names.resources;
  const namedWorkItem = data?.names.workItem ?? kept.names.workItem;
  const words = React.useMemo(
    () =>
      namedWords(
        host.words,
        { ...(namedResource === undefined ? {} : { resource: namedResource }), ...(namedResources === undefined ? {} : { resources: namedResources }), ...(namedWorkItem === undefined ? {} : { workItem: namedWorkItem }) },
        (name) => tableInSentence(name, host.languageId, host.locale),
      ),
    [host.languageId, host.locale, host.words, namedResource, namedResources, namedWorkItem],
  );
  /*
   * The board's hour format for every time it writes (Matt 2026-11-20): the scheduler's Time format as the read answers
   * it, or each user's Power Apps format, through the shared resolver. Before the first answer there is none and no time
   * is written. A code the board does not know, or a pattern it cannot read, draws the board on the 24-hour clock and
   * logs the cause, with no failure in the board's place (boardHourOf; Matt 2026-12-11, "24-hour, keep working").
   */
  const answered = data !== undefined;
  const timeFormat = data?.board.timeFormat;
  const boardHour = React.useMemo(
    () => (answered ? boardHourOf(timeFormat, host.dateFormattingInfo) : undefined),
    [answered, host.dateFormattingInfo, timeFormat],
  );
  const hourFormat = boardHour?.format;
  const hourUnread = boardHour?.unread;
  React.useEffect(() => {
    if (hourUnread) {
      logHourFormatUnread(hourUnread, host.dateFormattingInfo);
    }
  }, [hourUnread, host.dateFormattingInfo]);
  // The layout is the scheduler's setting, as the read answered it. Before any answer, the layout the last answer for
  // this scheduler named says which dates the first read asks the resources for (boardLayout.ts); nothing is drawn by it.
  const [askedLayout] = React.useState<BoardLayout>(() => kept.layout ?? layoutFrom(viewStore.load()?.layout) ?? FIRST_ASKED_LAYOUT);
  const layout: BoardLayout = data?.board.layout ?? kept.layout ?? askedLayout;
  // The layout drawn, for the floating lines placed outside a render: Top-down's resources are columns, not rows.
  const layoutRef = React.useRef(layout);
  layoutRef.current = layout;
  const [state, setState] = React.useState<BoardState | undefined>(host.recordId ? undefined : notSavedState(words));
  // The board's read waits through the busy helper (busyAction.ts) with its timeout. It keeps the latest: other dates
  // asked while a read runs take its place.
  const readBusy = useBusyAction({ label: "read" as const, latest: true });
  const runRead = readBusy.run;
  const readWaiting = readBusy.waiting;
  const [attempt, setAttempt] = React.useState(0);
  // A line above the board: what could not be done (the danger notice), or that a save is done (the success notice).
  const [noticed, setNoticed] = React.useState<{ readonly text: string; readonly tone: "error" | "success" } | undefined>();
  const notice = noticed?.text;
  const setNotice = React.useCallback((text: string | undefined): void => setNoticed(text === undefined ? undefined : { text, tone: "error" }), []);

  const [anchor, setAnchorState] = React.useState<Date | undefined>(kept.anchor);
  const [interval, setIntervalState] = React.useState<SchedulerTimeScale>(kept.interval);
  const [resourceColumnWidth, setResourceColumnWidth] = React.useState(kept.resourceColumnWidth);
  const [panelWidth, setPanelWidth] = React.useState(kept.panelWidth);
  // The map panel (brief S17, "The map: design"): open and its width are kept for the user and the scheduler; its day and the expanded state are the visit's.
  const [mapOpen, setMapOpenState] = React.useState(kept.mapOpen);
  const [mapWidth, setMapWidthState] = React.useState(kept.mapWidth);
  const [mapExpanded, setMapExpanded] = React.useState(false);
  const restoreMap = React.useCallback((): void => setMapExpanded(false), []);
  // The board's theme variables for the map's dialog, which opens outside the board's own tree (as settingsLook, below).
  const mapLook = React.useMemo<React.CSSProperties | undefined>(() => {
    const held = fluentThemeToSchedulerTheme(host.tokenTheme as FluentV9Tokens | undefined);
    return held ? { ...themeToCssVariables(held), colorScheme: colorSchemeOf(held.background) } : undefined;
  }, [host.tokenTheme]);
  /*
   * The map beside the view is square (Matt 2026-11-25: "always be square so it's not veritcally clipped which would
   * push the parent container down"), and it stays in sight, with the toolbar and the view's header, while the form
   * scrolls the rows (Matt 2026-12-07: "it has to be minimum square as before - only change is floating"; Matt
   * 2026-12-11: "Toolbar, day header and map still stay in sight while you scroll"). How is agent design, not ruled:
   * - the board's box is not made taller for the map: its height is the form's fit and its rows' alone (the board's
   *   height, below), so its top, the toolbar and the view's header never move for the map;
   * - where the column the layout gives the panel is shorter than the panel with its square map, the panel keeps its
   *   own height: its header never leaves (Matt 2026-12-11: "pin the map header too"; agent design, not ruled: the
   *   header row and the routes row are both pinned at the column's top), and what the column has under them is a
   *   window onto the square map and the foot line (MapPanel, styles.under): the map's top shows while the form
   *   scrolls the rows, and over the last of the form's scroll the map and the foot line slide up in that window,
   *   the map's top going under the pinned rows, until the map's foot and the panel's foot line show, above the
   *   legend (boardSize.ts, panelSlide; `over` is how much taller the panel is than its column);
   * - where the column is taller, the panel is as wide as the map is then tall (MapPanel, `fits`).
   * The square is the fitted height's: what the box is taller by while its rows run past the view (the legend after
   * the last row, boardSize.ts, grownHeight) is not counted, so the map has one size at every offset of the form.
   */
  // What the box is taller by than its fitted height now, for rows that run past the view (the board's height, below).
  const grownBy = React.useRef(0);
  const [mapSizes, setMapSizes] = React.useState<{ readonly fits: number; readonly over: number } | undefined>(undefined);
  // The panel tells its column's height and its own. Both are kept for the box at its fitted height, so there is no
  // news while the box gets shorter at the end of the form's scroll, and the board is not drawn again for it.
  const setMapNeeds = React.useCallback((next: { readonly needed: number; readonly height: number } | undefined): void => {
    const root = rootRef.current;
    const sizes = next && root ? squareFit({ fitted: root.offsetHeight - grownBy.current, held: root.offsetHeight, needed: next.needed, panel: next.height }) : undefined;
    setMapSizes((held) => (held?.fits === sizes?.fits && held?.over === sizes?.over ? held : sizes));
  }, []);
  const mapFits = mapSizes?.fits;
  const mapOver = mapSizes?.over ?? 0;
  const mapOverNow = React.useRef(0);
  mapOverNow.current = mapOver;
  const [mapDayHeld, setMapDayHeld] = React.useState<string | undefined>(undefined);
  const mapToggleRef = React.useRef<HTMLButtonElement>(null);
  const [boardWidth, setBoardWidth] = React.useState(0);
  // A notice with an action is one row while the message cell keeps a width worth reading (480 px of board, about 300 px of text beside a button); a narrower board keeps Fluent's own layout, the button under the text.
  const noticeWithAction = boardWidth > 0 && boardWidth < 480 ? styles.notice : mergeClasses(styles.notice, styles.noticeRow);
  const [unscheduledFilter, setUnscheduledFilter] = React.useState(kept.unscheduledFilter);
  const [zoomByInterval, setZoomByInterval] = React.useState<Readonly<Record<string, number>>>(kept.zoomByInterval);
  const [slotMinutes, setSlotMinutes] = React.useState<number | undefined>(kept.slotMinutes);
  const [selectedEventIds, setSelectedEventIds] = React.useState<readonly string[]>([]);
  // The work item being dragged, as the board package's drag session says it (DragWatch), or a chip the Roster's own
  // drag moves (below); undefined when none is.
  const [sessionDragging, setSessionDragging] = React.useState<string | undefined>();
  const [chipDragging, setChipDragging] = React.useState<string | undefined>();
  const dragging = sessionDragging ?? chipDragging;
  const draggingRef = React.useRef(dragging);
  draggingRef.current = dragging;
  // The row the drag is over and what the check says of a drop there: what the board's own line says while dragging.
  // The row is known at once (aimAt); the verdict (`kind`) once the pointer has rested there and the check has run.
  // Held in a store the line reads (DragLine): an aim or a verdict draws the line again, not the board.
  const aimStore = React.useMemo(createDragAimStore, []);
  React.useEffect(() => {
    if (dragging === undefined) {
      aimStore.set(undefined);
    }
  }, [aimStore, dragging]);
  // The pointer or the keyboard, whichever was used last on the board: the grid's focus frame is the keyboard's alone.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return undefined;
    }
    const pointer = (): void => {
      root.setAttribute("data-board-pointer", "");
      // The planner moves on (a click, a menu, a drag): the last save's result at its card is put away.
      setResult(undefined);
    };
    const key = (): void => root.removeAttribute("data-board-pointer");
    root.addEventListener("pointerdown", pointer, true);
    root.addEventListener("keydown", key, true);
    return () => {
      root.removeEventListener("pointerdown", pointer, true);
      root.removeEventListener("keydown", key, true);
    };
  }, []);
  // Where the pointer is while a work item is dragged, in the page: the drag line follows it.
  const pointerRef = React.useRef<{ readonly x: number; readonly y: number } | undefined>();
  const lineRef = React.useRef<HTMLDivElement>(null);
  // The result of the latest save at its card, for a few seconds (resultOf, below).
  const [result, setResult] = React.useState<CardResult | undefined>();
  const resultRef = React.useRef<HTMLDivElement>(null);

  /** Whether a day the board is moved to is today on the scheduler's clock; set once the clock is known (below). */
  const anchorIsToday = React.useRef<(day: Date) => boolean>(() => false);
  const setAnchor = React.useCallback(
    (next: Date): void => {
      kept.anchor = next;
      setAnchorState(next);
      // Today: the map's day is the board's again, not a day held before (mapDayOf). Other dates clear the day held
      // where the days change (below); a move the board makes to an item's own day keeps it.
      if (anchorIsToday.current(next)) {
        setMapDayHeld(undefined);
      }
    },
    [kept],
  );

  // The dates the board shows around a day: the layout's and the interval's rule, the board package's own.
  const shownFor = React.useCallback(
    (day: Date) => resolveWindowForScale(day, { representation: layout, timeScale: interval, weekStartsOn: host.weekStartsOn }),
    [host.weekStartsOn, interval, layout],
  );
  /*
   * The dates the work is read for around a day: those of the interval picked (the day, the week, the month), in
   * every layout. The Top-down layout draws one day of them, so the side list holds the same work in the three
   * layouts. A layout that showed dates outside the interval's would read its own. The resources are judged for the
   * dates the layout draws (shownFor): a resource's mark is the answer for the dates on screen, in every layout.
   */
  const readFor = React.useCallback(
    (day: Date) => {
      const shown = shownFor(day);
      const whole = resolveWindowForScale(day, { representation: "timeline", timeScale: interval, weekStartsOn: host.weekStartsOn });
      return whole.start.getTime() <= shown.start.getTime() && whole.end.getTime() >= shown.end.getTime() ? whole : shown;
    },
    [host.weekStartsOn, interval, shownFor],
  );
  // The dates shown, on the scheduler's clock, and the dates read, as the local dates the read takes.
  const window = React.useMemo(() => (anchor ? shownFor(anchor) : undefined), [anchor, shownFor]);
  const readDates = React.useMemo(() => (anchor ? datesOfWindow(readFor(anchor)) : undefined), [anchor, readFor]);
  const windowKey = readDates ? keyOf(readDates) : undefined;
  const shownDates = React.useMemo(() => (window ? datesOfWindow(window) : undefined), [window]);
  const shownKey = shownDates ? keyOf(shownDates) : undefined;
  // The board reads while a read runs, and from the first draw of dates it holds no answer for: the read for them
  // starts after that draw, and the board never says it is ready over dates it has no answer for. A read that failed
  // or was refused is a state, which says so itself: it is not a wait.
  const reading = readBusy.busy || (state === undefined && datesAwaitAnswer(data, windowKey, shownKey));
  // A name inside a sentence, as every sentence of the board writes it.
  const inText = React.useCallback((name: string): string => tableInSentence(name, host.languageId, host.locale), [host.languageId, host.locale]);

  // The tables' own names for a sentence: from the read that failed where a part of it answered, else as last answered.
  const names = React.useCallback<KnownNames>(
    (which, fromRead) => {
      const name = fromRead?.[which] ?? kept.names[which];
      return name === undefined ? undefined : { Table: name, table: tableInSentence(name, host.languageId, host.locale) };
    },
    [host.languageId, host.locale, kept],
  );

  // What a read started from an event handler or an effect sees: the render's latest values.
  const latest = React.useRef({ anchor, data, readFor, shownFor, shownKey, state, windowKey, zone });
  latest.current = { anchor, data, readFor, shownFor, shownKey, state, windowKey, zone };
  /** Each read takes a number; an answer whose number is no longer the latest is dropped. */
  const ticket = React.useRef(0);
  /** Each answer of the work takes a number (BoardData.workStamp). */
  const workStamp = React.useRef(0);

  const fail = React.useCallback((next: BoardState, cause: unknown): void => {
    // The cause, as it came: the state says what to do, the log says what happened.
    console.error("Chrona Scheduler board: the board was not read.", cause);
    setData(undefined);
    setState(next);
  }, []);

  /**
   * Reads the board. "whole": every part, and nothing is shown meanwhile. "dates": the work and the resources for
   * other dates (with Manual also the work with no time yet), over the rows the board holds meanwhile: a resource is
   * judged for the days the layout draws, so its status and causes are read for those. "work": the work alone (with Manual also
   * the work with no time yet), for the same dates, after a work item's record was open. Both must answer the
   * revision the board holds.
   *
   * The dates are asked as local dates of the scheduler, so no read needs the time zone, and every read is exact: the
   * server turns the dates into instants and holds the overlap rule. With a date to show, the dates around it. On a
   * load, before the board knows the scheduler's today, the dates around each date that is today somewhere: the server
   * answers its own today's and says which. The time zone comes with the answer; one that differs from the zone the
   * rows were read in (the scheduler's time zone was changed) makes the board read once more, whole.
   */
  const readRef = React.useRef<(what: "whole" | "dates" | "work") => void>(() => undefined);
  /** Takes the scheduler's latest run from a read; set where the run is held, below. */
  const pickUpRef = React.useRef<(runId: string) => void>(() => undefined);
  const read = React.useCallback(
    (what: "whole" | "dates" | "work"): void => {
      const now = latest.current;
      if (!host.recordId) {
        return;
      }
      const mine = (ticket.current += 1);
      const isCurrent = (): boolean => mounted.current && ticket.current === mine;
      const held = what !== "whole" && now.anchor && now.zone ? now.data : undefined;
      const at = new Date();
      const asked = askedDates(now.anchor, at, now.readFor);
      // The dates the layout draws: the resources are judged for these.
      const drawn = askedDates(now.anchor, at, now.shownFor);
      if (!asked || !drawn) {
        // Dates that are not whole days cannot be asked as days: no day is rounded to.
        fail(failedState(words), "The dates the board shows are not whole days.");
        return;
      }
      if (!held) {
        setData(undefined);
      }
      const recordId = host.recordId;
      runRead(() =>
        readBoard(
          call,
          recordId,
          asked,
          isCurrent,
          held ? { held: { mode: held.mode, revision: held.revision }, parts: what === "dates" ? dateParts(held.mode) : workParts(held.mode) } : undefined,
          drawn,
        ),
      )
        .then((waited) => {
          if (waited.kind === "ignored" || waited.kind === "replaced" || !isCurrent()) {
            return null;
          }
          if (waited.kind !== "done") {
            // No answer by the read's timeout, or a read that threw: said as the board not read, with Try again.
            fail(failedState(words), waited.kind === "timedOut" ? `The board's read gave no answer within ${Math.round(waited.ms / 1000)} s.` : waited.error);
            return null;
          }
          const outcome = waited.value;
          if (outcome.kind === "dropped") {
            return null;
          }
          if (outcome.kind === "refused") {
            fail(stateOf(outcome.refusal, words, names, inText), outcome.refusal);
            return null;
          }
          const answer: BoardAnswer = outcome.answer;
          // The resources as this read answered them, with the dates they were judged for; else the ones held.
          const resourceDates = answer.resources && answer.resourceDates ? answer.resourceDates : held?.resourceDates;
          if ((!answer.whole && !held) || !answer.dates || resourceDates === undefined) {
            return null;
          }
          kept.names = { ...answer.names };
          const named = normalizeTimeZoneId(answer.timeZone);
          if (!named) {
            // A zone this browser does not know: no other zone stands in for it.
            fail(zoneUnknownState(words, answer.timeZone), `The scheduler's time zone is not one this browser knows: ${answer.timeZone}`);
            return null;
          }
          if (held && named !== now.zone) {
            readRef.current("whole");
            return null;
          }
          // The board opens on the scheduler's today, unless the planner has a date already.
          const day = now.anchor ?? midnight(toDisplayZone(new Date(), named));
          kept.zone = named;
          setState(undefined);
          // The layout this answer names is the one the next first read asks by.
          if (kept.layout !== answer.board.layout) {
            kept.layout = answer.board.layout;
            viewStore.save({ layout: answer.board.layout });
          }
          setData({
            board: answer.board,
            canChangeSettings: answer.canChangeSettings,
            colorFields: answer.colorFields,
            mode: answer.mode,
            pins: answer.pins,
            travel: answer.travel,
            ...(answer.travelDoesNotFit ? { travelDoesNotFit: answer.travelDoesNotFit } : {}),
            ...(answer.travelMultiplier === undefined ? {} : { travelMultiplier: answer.travelMultiplier }),
            ...(answer.commute === undefined ? {} : { commute: answer.commute }),
            names: answer.names,
            resourceDates,
            resourceKey: keyOf(resourceDates),
            resourceTable: answer.resourceTable,
            resources: answer.resources ?? held?.resources ?? [],
            revision: answer.revision,
            unscheduled: answer.mode === "none" ? (answer.unscheduled ?? []) : [],
            // The dates the server answered. Where the day turned since (the dates of the scheduler's today are no
            // longer these), the work is read again for the dates shown.
            windowKey: keyOf(answer.dates),
            work: answer.work ?? [],
            workDates: answer.dates,
            workStamp: (workStamp.current += 1),
            workTable: answer.workTable,
            worksInUsed: answer.resources ? answer.worksInUsed : held?.worksInUsed,
          });
          // A run in flight for this scheduler, as Dataverse holds it: its plan is not saved, so the board shows its
          // indicator. The answer came with the load's own three calls.
          if (answer.latestRun && (answer.latestRun.state === "started" || answer.latestRun.state === "checked")) {
            pickUpRef.current(answer.latestRun.runId);
          }
          setZone(named);
          if (!now.anchor) {
            setAnchor(day);
          }
          return null;
        })
        .catch((problem: unknown) => {
          if (isCurrent()) {
            fail(failedState(words), problem);
          }
        });
    },
    [call, fail, host.recordId, inText, kept, names, runRead, setAnchor, viewStore, words],
  );
  readRef.current = read;

  // A load: the three parts, started together, and no other call. `attempt` loads again from the start (Try again).
  React.useEffect(() => {
    ticket.current += 1;
    setData(undefined);
    if (!host.recordId) {
      setState(notSavedState(words));
      return;
    }
    setState(undefined);
    readRef.current("whole");
  }, [attempt, host.recordId, words]);

  // The work and the resources again whenever the dates read or the dates drawn change (other dates, another
  // interval, a layout that draws other dates): two calls, and with Manual a third for the work that has no time yet.
  React.useEffect(() => {
    const now = latest.current;
    if (now.state || !datesAwaitAnswer(now.data, windowKey, shownKey)) {
      return;
    }
    readRef.current("dates");
  }, [shownKey, windowKey]);

  // Try again: a second click while the read it started waits runs nothing.
  const tryAgain = React.useCallback((): void => {
    if (!readWaiting()) {
      setAttempt((count) => count + 1);
    }
  }, [readWaiting]);

  // A state the planner fixes elsewhere on the form (the setup, the time zone) reads again when the board shows again.
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof IntersectionObserver === "undefined") {
      return undefined;
    }
    let shown: boolean | undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting);
      if (visible && shown === false && latest.current.state?.rereadOnShow) {
        tryAgain();
      }
      shown = visible;
    });
    observer.observe(root);
    return () => observer.disconnect();
  }, [tryAgain]);

  // The side list is named with the customer's own table: its plural name, which the read answers.
  const workTable = data?.workTable;
  const tableName = data?.names.work;

  // ---------------------------------------------------------------- the board's height
  /*
   * On a form the board draws no scrollbar up and down and cuts no row (boardSize.ts): its own box stays in sight, its
   * room is taller by the rows the view does not show at once, and the section's scroll is the rows' offset
   * (rowsFollow, which the view takes). Rows that all show: the box reaches the bottom edge of the form's scrolling
   * section, less what the section holds under it, with its legend at its foot. Rows that run past the view: the box's
   * layout runs to the section's bottom edge, the legend comes after the last row, and the last of the section's
   * scroll makes the box shorter from its foot until the legend is in sight under the last row (Matt 2026-12-11: "I
   * expect that a long vertical board pushes down the parent container, now I find it is not doing that, it is
   * disappearing behind the footer as shown"; he chose "Legend after the last row (Recommended)"; how is agent design,
   * not ruled). Full screen, where the platform gives a height and there is no form to scroll, the view scrolls inside
   * the board, as before.
   */
  const allocated = host.allocatedHeight;
  const follows = !(allocated > 0);
  const rowsFollowed = React.useRef({ ask: (_offset: number): void => undefined, fit: (): void => undefined, listeners: new Set<(offset: number) => void>(), offset: 0, rows: (_extra: number): void => undefined });
  const rowsFollow = React.useMemo<RowsFollow>(
    () => ({
      onAsk: (offset) => rowsFollowed.current.ask(offset),
      onExtra: (px) => rowsFollowed.current.rows(px),
      subscribe: (listener) => {
        const held = rowsFollowed.current;
        held.listeners.add(listener);
        listener(held.offset);
        return () => {
          held.listeners.delete(listener);
        };
      },
    }),
    [],
  );
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    const room = roomRef.current;
    const moreRows = moreRowsRef.current;
    if (!root || !room || !moreRows) {
      return undefined;
    }
    if (allocated > 0) {
      // The platform gave a height (it hosts the control full screen): the board takes it.
      root.style.height = `${allocated}px`;
      return undefined;
    }
    // The page and the window the board is drawn in, found from the board itself.
    const view = root.ownerDocument.defaultView;
    if (!view) {
      return undefined;
    }
    const followed = rowsFollowed.current;
    const page = (root.ownerDocument.scrollingElement ?? root.ownerDocument.documentElement) as HTMLElement;
    const measureHost: MeasureHost = {
      overflowOf: (element) => view.getComputedStyle(element as unknown as Element).overflowY,
      page: page as unknown as Measured,
      // Read at each fit: the window's height now, not the one it had when the board was drawn.
      get pageHeight(): number {
        return view.innerHeight;
      },
    };
    let section: (Section & { readonly height: number }) | undefined;
    let scroller: HTMLElement | undefined;
    // The box at rest and how its rows lie in it (boardSize.ts, restOf): every row shows until a fit measures otherwise.
    let rest: Rest = { base: 0, height: 0, most: 0 };
    // How much shorter than at rest the box is now, at the end of the section's scroll (endShrink).
    let shrunk = 0;
    // The size the box had when the board last placed it: the observer's news of that size is none.
    let sized = { height: -1, width: -1 };
    // How far the board moves its own box itself (below): none where the browser keeps it in place.
    let moved = 0;
    // The map panel as far up in its column as the section's scroll has slid it (panelSlide), and the element moved.
    let slid: { readonly by: number; readonly panel: HTMLElement | undefined; readonly follows: boolean } = { by: 0, follows: false, panel: undefined };
    // Whether the map's zoom buttons follow the part of the map that shows while it is slid (boardMapPanel.ts,
    // zoomFollows): decided at each fit, not while the form scrolls.
    let follows = false;
    // The panel's overhang at the last fit: the section that was at its end when it changed stays at its end (fit).
    let fittedOver = mapOverNow.current;
    /** The map's box put back where the layout has it. */
    const unslide = (): void => {
      if (slid.panel) {
        slid.panel.style.transform = "";
        slid.panel.style.removeProperty(MAP_SLID);
      }
      slid = { by: 0, follows: false, panel: undefined };
    };
    /** Whether the least of the map that shows, at the end of its slide, holds the whole group of zoom buttons with its margin above and below. */
    const zoomFollowsNow = (): boolean => {
      const box = root.querySelector<HTMLElement>(MAP_BOX);
      const group = root.querySelector<HTMLElement>(MAP_ZOOM);
      if (!box || !group || !(mapOverNow.current > 0)) {
        return false;
      }
      // The group's own place on the map: its top edge without the slide it follows now.
      const margin = group.offsetTop - (slid.follows ? slid.by : 0);
      return zoomFollows({ group: group.offsetHeight, margin, over: mapOverNow.current, square: box.offsetHeight });
    };
    /** The box as tall as the section's scroll leaves it, with the room as tall as it was. */
    const size = (): void => {
      root.style.height = `${rest.height - shrunk}px`;
      moreRows.style.height = `${moreRowsHeight(rest, shrunk, mapOverNow.current)}px`;
      grownBy.current = section ? rest.height - shrunk - section.height : 0;
    };
    /** Where the section's scroll is: how far the room is past the place where the box stays, and whether the section is at its end. */
    const scrolledNow = (held: Section, from: HTMLElement): Scrolled => {
      const edge = from === page ? 0 : from.getBoundingClientRect().top + from.clientTop;
      const shown = from === page ? view.innerHeight : from.clientHeight;
      return { atEnd: from.scrollHeight - shown - from.scrollTop <= 1, by: edge + stickTop(held) - room.getBoundingClientRect().top };
    };
    /** Where the section's scroll puts the rows, and the board's box with them; `again` tells the view also when nothing moved. */
    const place = (again = false): void => {
      if (!section || !scroller) {
        return;
      }
      root.style.top = `${stickTop(section)}px`;
      // The room has its height before the section says where it is: the section's end is the room's.
      size();
      const scrolled = scrolledNow(section, scroller);
      const shrink = endShrink(rest, scrolled);
      if (shrink !== shrunk) {
        // The box's top stays and its foot comes up; the room is as tall as before, so the section is where it was.
        shrunk = shrink;
        size();
      }
      const offset = rowsOffsetAt(rest, shrunk, scrolled);
      // The box stays in place by itself (position: sticky) unless an element between the board and the section clips
      // its content, which the browser then takes for the box's scroller: there the board moves its box by the same
      // offset itself. Assumed, not measured, for the form (AGENTS.md section 12, (e)): the release gate's form shows which holds.
      const at = boxOffset(rest, shrunk, scrolled, mapOverNow.current);
      const drawn = root.getBoundingClientRect().top - room.getBoundingClientRect().top - moved;
      const move = Math.abs(at - drawn) < 1 ? 0 : Math.round(at - drawn);
      if (move !== moved) {
        moved = move;
        root.style.transform = move === 0 ? "" : `translateY(${move}px)`;
      }
      sized = { height: root.offsetHeight, width: root.offsetWidth };
      // The map panel, taller than its column: its map and foot line are slid up under its pinned rows over the last
      // of the section's scroll (MAP_OWN), written here as the rows' offset is, so the board is not drawn again for
      // it. Its size does not change, so the map's doesn't.
      const slide = panelSlide(rest, mapOverNow.current, scrolled);
      if (slide !== slid.by || (slide > 0 && slid.panel?.isConnected !== true)) {
        unslide();
        const panel = slide > 0 ? (root.querySelector<HTMLElement>(MAP_OWN) ?? undefined) : undefined;
        if (panel) {
          panel.style.transform = `translateY(${-slide}px)`;
          if (follows) {
            // What the map says of itself and its zoom buttons stand that far down the square (MapPanel, SLID): in sight.
            panel.style.setProperty(MAP_SLID, `${slide}px`);
          }
        }
        slid = { by: panel ? slide : 0, follows: panel !== undefined && follows, panel };
      }
      if (again || offset !== followed.offset) {
        followed.offset = offset;
        followed.listeners.forEach((listener) => listener(offset));
      }
    };
    const sectionScrolled = (): void => place();
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver((entries) => {
            // The box the board itself made shorter or taller with the section's scroll (place) is no news.
            if (entries.every((entry) => entry.target === root) && root.offsetHeight === sized.height && root.offsetWidth === sized.width) {
              return;
            }
            fit();
          });
    const fit = (): void => {
      // The panel's overhang changed with the section at its end (another day from the pinned header, a foot line
      // of another height): the section stays at its end, so the foot line's last line is whole above the legend.
      // Agent design, not ruled (boardSize.ts, staysAtEnd). Asked before the room is sized for the new overhang.
      const over = mapOverNow.current;
      const stays = section !== undefined && scroller !== undefined && staysAtEnd({ at: scroller.scrollTop, atEnd: scrolledNow(section, scroller).atEnd }, fittedOver, over);
      fittedOver = over;
      const found = scrollerOf(room as unknown as Measured, measureHost) as unknown as HTMLElement;
      if (found !== scroller) {
        (scroller === page ? view : scroller)?.removeEventListener("scroll", sectionScrolled);
        if (scroller && scroller !== page) {
          observer?.unobserve(scroller);
        }
        scroller = found;
        (scroller === page ? view : scroller).addEventListener("scroll", sectionScrolled, { passive: true });
        if (scroller !== page) {
          observer?.observe(scroller);
        }
      }
      // The box is measured at its fitted height, in this task: the room is first made taller by what the box then
      // loses, so the room is never shorter meanwhile and the section keeps its offset.
      moreRows.style.height = `${moreRowsHeight(rest, shrunk, mapOverNow.current) + Math.max(0, grownBy.current)}px`;
      section = fitToSection(room as unknown as Measured, root, measureHost);
      // Whether rows run past the view is asked of the box at its fitted height, whatever height it had (restOf): the
      // view's own scroller, and what the box holds under its layout (the legend).
      const rows = root.querySelector<HTMLElement>(ROWS_VIEW);
      const layout = root.querySelector<HTMLElement>(".chrona-sched__layout");
      const box = root.getBoundingClientRect();
      rest = restOf(section, { extra: rows ? rows.scrollHeight - rows.clientHeight : 0, foot: layout ? box.bottom - layout.getBoundingClientRect().bottom : 0 });
      shrunk = Math.min(shrunk, rest.most);
      size();
      // Rows that run past the box as tall as it is now are counted there, as the view counts them when it tells (rows, below).
      const past = rows ? rows.scrollHeight - rows.clientHeight : 0;
      if (past > 0) {
        rest = { ...rest, base: past - shrunk };
      }
      const followsNow = zoomFollowsNow();
      if (followsNow !== follows) {
        follows = followsNow;
        unslide();
      }
      place();
      if (stays && scroller) {
        const end = scroller.scrollHeight - (scroller === page ? view.innerHeight : scroller.clientHeight);
        if (end - scroller.scrollTop > 1) {
          scroller.scrollTop = end;
          place();
        }
      }
    };
    root.style.position = "sticky";
    // The section's offset is the rows' offset: a box that grows or shrinks under the planner (the map opens or closes
    // with the rows scrolled, the box gets shorter at the end of the scroll) leaves the section where it is, so the
    // browser does not move the scroll to hold the content under the box in place.
    room.style.overflowAnchor = "none";
    followed.fit = fit;
    // The view tells how far its rows run past it, at the height the box has now. What the box itself is shorter by
    // at the end of the scroll is no news. Anything else (other rows, a legend of another height, rows that begin to
    // run past the view or no longer do) and the box's height at rest is decided again.
    followed.rows = (extra): void => {
      const ranPast = rest.base > 0 || rest.most > 0;
      if (extra > 0 && ranPast && extra - shrunk === rest.base) {
        return;
      }
      if (extra > 0 || ranPast) {
        fit();
      }
    };
    // The view moved its rows itself (a reveal): the section scrolls so its offset is the rows'. Asked past the rows'
    // end (work on the last rows, under the section's foot in a box taller than the section shows): the section
    // scrolls on by the rest, as far as it goes, and the box's foot comes up.
    followed.ask = (asked): void => {
      if (!section || !scroller) {
        return;
      }
      const delta = scrollForRows(rest, asked, scrolledNow(section, scroller));
      if (delta !== 0) {
        if (scroller === page) {
          view.scrollBy(0, delta);
        } else {
          scroller.scrollTop += delta;
        }
      }
      // Where the section could not go that far, the rows go back to where it is.
      place(true);
    };
    // A control of the map panel's foot line takes the focus from the keyboard while the foot of its window hides it
    // (the map is not slid yet, or not all the way): the slide follows the section's scroll and nothing else, so the
    // section moves by what brings the control into sight (scrollForSlide), after the browser's own scroll for the
    // focus. The panel's header and routes rows are pinned outside the sliding box (MAP_OWN), so their controls are
    // never hidden and never move the section. The marks on the map are left where they are: a stop chosen there
    // already moves the rows to its work.
    let focusFrame = 0;
    const focused = (event: FocusEvent): void => {
      const target = event.target as HTMLElement | null;
      const own = target?.closest<HTMLElement>(MAP_OWN);
      // The window the box slides in (MapPanel, styles.under).
      const column = own?.parentElement;
      if (!target || !own || !column || !(mapOverNow.current > 0) || target.closest("[data-map-box]") || !target.matches(":focus-visible")) {
        return;
      }
      view.cancelAnimationFrame(focusFrame);
      focusFrame = view.requestAnimationFrame(() => {
        if (!section || !scroller || !target.isConnected) {
          return;
        }
        const edge = column.getBoundingClientRect();
        const at = target.getBoundingClientRect();
        const change = at.top < edge.top ? at.top - edge.top : at.bottom > edge.bottom ? Math.min(at.bottom - edge.bottom, at.top - edge.top) : 0;
        const delta = scrollForSlide(rest, mapOverNow.current, scrolledNow(section, scroller), change);
        if (delta === 0) {
          return;
        }
        if (scroller === page) {
          view.scrollBy(0, delta);
        } else {
          scroller.scrollTop += delta;
        }
      });
    };
    root.addEventListener("focusin", focused);
    fit();
    // The window, the section, the box the form gives the board's column, and the board's own box: all listeners go
    // when the control does.
    view.addEventListener("resize", fit);
    if (room.parentElement) {
      observer?.observe(room.parentElement);
    }
    observer?.observe(root);
    return () => {
      view.removeEventListener("resize", fit);
      (scroller === page ? view : scroller)?.removeEventListener("scroll", sectionScrolled);
      observer?.disconnect();
      root.removeEventListener("focusin", focused);
      view.cancelAnimationFrame(focusFrame);
      unslide();
      followed.fit = (): void => undefined;
      followed.rows = (): void => undefined;
      followed.ask = (): void => undefined;
      root.style.position = "";
      root.style.top = "";
      root.style.transform = "";
      room.style.overflowAnchor = "";
      moreRows.style.height = "";
      grownBy.current = 0;
    };
  }, [allocated]);
  // The map panel is taller than its column by another amount (above, mapOver): the room holds what its slide needs,
  // and the panel is placed again.
  React.useLayoutEffect(() => {
    rowsFollowed.current.fit();
  }, [mapOver]);

  // ---------------------------------------------------------------- Open record
  React.useEffect(() => {
    if (!notice) {
      return undefined;
    }
    const timer = setTimeout(() => setNotice(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [notice]);

  /** Reads the plan in review again, while one is; set where the proposal is held, below. */
  const reviewAgainRef = React.useRef<() => void>(() => undefined);
  /** Opens a record's own form as a dialog over the board; when it closes, the board reads again, visibly. */
  const openRecord = React.useCallback(
    (table: string, id: string, then: "whole" | "dates" | "work"): void => {
      const refuse = (cause: unknown): void => {
        console.error(`Chrona Scheduler board: the record ${table} ${id} was not opened.`, cause);
        if (mounted.current) {
          setNotice(words.sbRecordNotOpened);
        }
      };
      const navigate = navigateOf();
      if (!navigate) {
        refuse("The host has no Xrm.Navigation.navigateTo.");
        return;
      }
      setNotice(undefined);
      Promise.resolve()
        .then(() => navigate({ entityId: id, entityName: table, pageType: "entityrecord" }, { position: 1, target: 2 }))
        .then(() => {
          if (mounted.current) {
            read(then);
            // A record may have changed under a plan in review: the plan is read again against the records as they are.
            reviewAgainRef.current();
          }
          return null;
        })
        .catch(refuse);
    },
    [navigateOf, read, setNotice, words],
  );

  // ---------------------------------------------------------------- Scheduler settings
  /**
   * The gear, and each state's own way in: Scheduler settings as the board's own dialog over the window, on the same
   * record (Matt 2026-11-25: "ruled: Settings open inside the board"; SettingsDialog.tsx). The board loads again, whole,
   * at once after a save of the settings, after a setup is activated and after Chrona is connected: the setup, the time
   * zone, the board settings and the plan may each have changed. Closing the dialog reads nothing.
   */
  const [settingsOpen, setSettingsOpen] = React.useState(false);
  const openSettings = React.useCallback((): void => {
    if (!host.recordId) {
      console.error("Chrona Scheduler board: Scheduler settings were not opened.", "The record is not saved yet.");
      setNotice(words.sbSettingsNotOpened);
      return;
    }
    setNotice(undefined);
    // The dialog opens on the page's body, which the browser hides while the board is full screen: full screen ends first.
    const page = rootRef.current?.ownerDocument;
    if (page?.fullscreenElement) {
      Promise.resolve(page.exitFullscreen()).catch((cause: unknown) => console.error("Chrona Scheduler board: full screen did not end for Scheduler settings.", cause));
    }
    setSettingsOpen(true);
  }, [host.recordId, setNotice, words]);
  const closeSettings = React.useCallback((): void => setSettingsOpen(false), []);
  const readAfterSettings = React.useCallback((): void => {
    if (mounted.current) {
      setAttempt((count) => count + 1);
    }
  }, []);
  const hostSettings = host.settings;
  const settingsHost = React.useMemo<SettingsHost>(
    () => ({
      ...hostSettings,
      plan: {
        ...hostSettings.plan,
        connect: async (): Promise<void> => {
          await hostSettings.plan.connect();
          readAfterSettings();
        },
      },
      saveRow: savingThenRead(hostSettings.saveRow, readAfterSettings),
      setup: { ...hostSettings.setup, executeAction: activatingThenRead(hostSettings.setup.executeAction, readAfterSettings) },
    }),
    [hostSettings, readAfterSettings],
  );

  // ---------------------------------------------------------------- a location's map
  /**
   * A location is a pin with a link, never coordinates (Matt 2026-11-18): the link opens Google Maps at the point, in
   * a new tab, through the platform. Nothing is asked of Google before the click. A host that cannot open it says so.
   */
  const openMap = React.useCallback(
    (point: MapPoint): void => {
      try {
        openAddress(mapsUrl(point));
        setNotice(undefined);
      } catch (cause) {
        console.error("Chrona Scheduler board: the map was not opened.", cause);
        if (mounted.current) {
          setNotice(words.sbMapNotOpened);
        }
      }
    },
    [openAddress, setNotice, words],
  );

  // ---------------------------------------------------------------- colour by
  // The scheduler's setting, while the setup sets that table's Colour field (boardColor.ts).
  const colorBy = data ? colorByFor(data.board.colorBy, data.colorFields) : "none";

  // ---------------------------------------------------------------- rows and bars
  const unread = React.useMemo(() => ({ label: words.sbLabelUnread, name: words.sbNameUnread }), [words]);
  const resources = React.useMemo<readonly SchedulerResource[]>(() => (data ? mapResources(data.resources, unread) : []), [data, unread]);
  const rowIds = React.useMemo(() => new Set(resources.map((resource) => resource.id)), [resources]);

  // ---------------------------------------------------------------- Auto Schedule, and its plan in review
  /*
   * The run of a scheduler in a mode that plans (boardRun.ts, useBoardRun.ts, RunDialogs.tsx): its entry in the
   * board's command area, the start dialog with the server's count, the progress dialog and the result. A run writes
   * no record. Its plan is reviewed on the board as a proposal and saved from there (boardProposal.ts,
   * useBoardProposal.ts, ProposalBar.tsx): the board draws each change the planner keeps at the plan's resource
   * and time, and nothing else can be edited meanwhile.
   */
  const run = useBoardRun({ call, kept: kept.run, recordId: host.recordId, travel: data?.travel === true });
  const runRef = React.useRef(run);
  runRef.current = run;

  // A whole save's confirmation, in the notice slot once the proposal bar has closed: how many changes are applied and
  // how many work items stay unassigned (the bar's count). A few seconds, then gone; its close button ends it sooner.
  const [applied, setApplied] = React.useState<{ readonly count: number; readonly unassigned: number } | undefined>();
  React.useEffect(() => {
    if (!applied) {
      return undefined;
    }
    const timer = setTimeout(() => setApplied(undefined), NOTICE_MS);
    return () => clearTimeout(timer);
  }, [applied]);
  const takeNoRoadRef = React.useRef<() => void>(() => undefined);
  const appliedNoRoadRef = React.useRef<(value: KeptNoRoad) => void>(() => undefined);
  const proposal = useBoardProposal({
    call,
    kept: kept.proposal,
    mode: data?.mode,
    onApplied: (count, unassigned) => setApplied({ count, unassigned }),
    onDiscarded: (runId) => runRef.current.discarded(runId),
    onWritten: (whole) => {
      // The records changed: the board reads its work again. A save that is done leaves nothing of its run to show.
      readRef.current("work");
      if (whole) {
        takeNoRoadRef.current();
        runRef.current.dismiss();
      }
    },
    recordId: host.recordId,
    travel: data?.travel === true,
    rows: rowIds,
  });
  reviewAgainRef.current = proposal.state ? proposal.again : () => undefined;
  pickUpRef.current = run.pickUp;

  // ---------------------------------------------------------------- manual changes
  /*
   * A scheduler with an active setup is edited by hand on its board (boardManual.ts, useBoardManual.ts): a drag to
   * another resource (and, in Date range, to another time), Reassign, Unschedule, a pin and an unpin. Each is one
   * call to chr_AdapterApply, and the board shows it as saved only after the server says so. Not while a plan is in
   * review (the proposal bar owns the board then), not while a run's dialog starts one, and not when the read
   * answered no rules: a drop that can't be checked is not offered.
   */
  // A save the server confirmed: its result at the card (savedResult, below, once the board's names are known).
  const savedRef = React.useRef<(changes: readonly ManualChange[], saved: ManualSaved) => void>(() => undefined);
  // A drop's travel and a save's answer with travel: set below, where the board's travel is known.
  const travelAskRef = React.useRef<(changes: readonly ManualChange[]) => TravelAsk | undefined>(() => undefined);
  const applySavedRef = React.useRef<(changes: readonly ManualChange[], travel: readonly ManualTravel[], saved: ManualSaved) => boolean>(() => false);
  const manual = useBoardManual({
    applySaved: (changes, travel, saved) => applySavedRef.current(changes, travel, saved),
    call,
    onRead: (what) => readRef.current(what),
    onSaved: (changes, saved) => savedRef.current(changes, saved),
    recordId: host.recordId,
    travel: (changes) => travelAskRef.current(changes),
  });
  const manualRef = React.useRef(manual);
  manualRef.current = manual;
  // Assign anyway: the changes that wait in its dialog (takeChanges, below), and its two buttons. In a mode that plans,
  // where the setup maps Pinned, the save pins each taken work item, so the next Auto Schedule keeps it (held work); a
  // scheduler planned by hand has no run to keep it from, so nothing is pinned there (agent design, not ruled).
  const [anyway, setAnyway] = React.useState<{ readonly items: readonly (AnywayItem & { readonly ask: ManualAsk; readonly accepted: readonly Accepted[] })[]; readonly rest: readonly ManualAsk[] } | undefined>();
  const pinsAnyway = data !== undefined && data.mode !== "none" && data.pins;
  const cancelAnyway = React.useCallback((): void => setAnyway(undefined), []);
  /*
   * What the board says of work saved through Assign anyway until it reads its work again, by work item: the reasons
   * the dialog showed, so the saved notice and the card's mark say the same as the dialog did (ui-gate 2026-12-10,
   * P2-1). `anywayAsked` holds them from the confirmation to the save's answer; `anywaySaid` from a confirmed save
   * until the board has read its work again and the records' own check judges the work item (anywayStill, below), or
   * until the work item is moved again without one.
   */
  const anywayAsked = React.useRef<ReadonlyMap<string, readonly string[]>>(new Map());
  const [anywaySaid, setAnywaySaid] = React.useState<ReadonlyMap<string, readonly string[]>>(() => new Map());
  const confirmAnyway = React.useCallback((): void => {
    if (!anyway) {
      return;
    }
    anywayAsked.current = new Map(anyway.items.map((one) => [one.id, one.reasons]));
    setAnyway(undefined);
    manualRef.current.save([...anyway.rest, ...anyway.items.map((one) => ({ item: one.ask.item, to: { ...one.ask.to, accepted: one.accepted, ...(pinsAnyway ? { pinned: true } : {}) } }))]);
  }, [anyway, pinsAnyway]);
  // The board read its work again: the cards of saved changes are the records' own now. Details that arrive for the
  // rows in view are no read of the work: a saved card waits for the read that follows its save.
  const detailsMerged = React.useRef(false);
  React.useEffect(() => {
    if (detailsMerged.current) {
      detailsMerged.current = false;
      return;
    }
    manualRef.current.settle();
  }, [data]);
  // A load from the start: no warning of an earlier save is kept.
  React.useEffect(() => {
    manualRef.current.forget();
  }, [attempt, host.recordId]);
  const rules = data?.board.rules;
  const worksInUsed = data?.worksInUsed;
  /** The facts a drop is checked against were answered: without them no drop can be checked, so none is offered. */
  const factsRead = rules !== undefined && worksInUsed !== undefined;
  const runStarting = run.start !== undefined || run.view?.phase === "starting";
  const canEdit = data !== undefined && factsRead && proposal.state === undefined && !runStarting;
  const manualShown = manual.shown;
  const review = proposal.proposal;
  const reviewed = proposal.state?.work;
  const dropped = proposal.state?.dropped;
  // The work the board draws: as the records hold it, or under review each kept change where the plan puts it.
  const shownWork = React.useMemo<readonly ReadWork[]>(() => {
    if (!data) {
      return [];
    }
    const held = [...data.work, ...data.unscheduled];
    // Under review each kept change where the plan puts it; else each change being saved where the change puts it.
    return review && reviewed && dropped ? proposedWork(held, review, reviewed, dropped) : drawnWork(held, manualShown);
  }, [data, dropped, manualShown, review, reviewed]);
  // The work as the records hold it, by its id on the board: what a change is checked against and made from.
  const records = React.useMemo(() => new Map([...(data?.work ?? []), ...(data?.unscheduled ?? [])].map((item) => [idOf(item.id), item])), [data]);
  // The mark of work saved through Assign anyway is the records' own once they are read and judged (heldBroken): the
  // dialog's words leave then, with the warnings that save answered, so a card says only what the records hold.
  const readMode = data?.mode;
  React.useEffect(() => {
    if (readMode === undefined || anywaySaid.size === 0) {
      return;
    }
    const still = anywayStill(anywaySaid, manualShown, records, readMode);
    if (still !== anywaySaid) {
      manualRef.current.forgetWork([...anywaySaid.keys()].filter((id) => !still.has(id)));
      setAnywaySaid(still);
    }
  }, [anywaySaid, manualShown, readMode, records]);

  // ---------------------------------------------------------------- the details of the rows in view
  /*
   * In a mode that plans the read answers every work item's line up front, and its details (required skills,
   * territory, preferences, location), its saved travel and its causes' sentences for the work asked for (boardRead.ts,
   * readWorkDetails; AGENTS.md section 6.1, the deferred join). The board asks for the resources whose rows the
   * Timeline draws (in view and around it) as they come into view, for every row in the layouts that draw them all,
   * for one work item when its card opens or it is dragged before its details are read, and for every work item of the
   * dates while the map is open (the map draws every resource's day). What is read is kept until the work is read
   * again. A work item whose details are not read shows that they are loading, or that they couldn't be read: nothing
   * is shown or checked from their absence, and a drop that needs them is not offered until they are there.
   */
  type DetailState = "asked" | "read" | "failed";
  const detailBook = React.useRef<{ stamp: number | undefined; all?: DetailState; readonly rows: Map<string, DetailState>; readonly items: Map<string, DetailState> }>({ items: new Map(), rows: new Map(), stamp: undefined });
  const [detailTick, setDetailTick] = React.useState(0);
  const rowsInView = React.useRef<readonly string[]>([]);
  const askDetails = React.useCallback(
    (ask: DetailsAsk, again = false): void => {
      const held = latest.current.data;
      const recordId = host.recordId;
      if (!held || held.mode === "none" || !recordId) {
        return;
      }
      const book = detailBook.current;
      if (book.stamp !== held.workStamp) {
        book.stamp = held.workStamp;
        book.rows.clear();
        book.items.clear();
        delete book.all;
      }
      // Whether a read of this answer failed: its work reads as failed until it is asked again or a wider ask covers it.
      const someFailed = book.all === "failed" || [...book.rows.values(), ...book.items.values()].includes("failed");
      // Asked once for an answer of the work; again only for what failed, when the planner says so.
      const open = (state: DetailState | undefined): boolean => state === undefined || (again && state === "failed");
      const whole = book.all === "asked" || book.all === "read";
      let wanted: DetailsAsk;
      if ("all" in ask) {
        if (!open(book.all)) {
          return;
        }
        book.all = "asked";
        wanted = ask;
      } else if ("resources" in ask) {
        const rows = whole ? [] : ask.resources.filter((id) => open(book.rows.get(id)));
        if (rows.length === 0) {
          return;
        }
        rows.forEach((id) => book.rows.set(id, "asked"));
        wanted = { resources: rows };
      } else {
        const ids = whole ? [] : ask.ids.filter((id) => open(book.items.get(id)));
        if (ids.length === 0) {
          return;
        }
        ids.forEach((id) => book.items.set(id, "asked"));
        wanted = { ids };
      }
      const stamp = held.workStamp;
      const settle = (state: "read" | "failed"): void => {
        const now = detailBook.current;
        if (now.stamp !== stamp) {
          return;
        }
        if ("all" in wanted) {
          now.all = state;
        } else if ("resources" in wanted) {
          wanted.resources.forEach((id) => now.rows.set(id, state));
        } else {
          wanted.ids.forEach((id) => now.items.set(id, state));
        }
        setDetailTick((count) => count + 1);
      };
      // The ask alone changes nothing the board shows: details nobody asked for yet read as loading, as details asked
      // for do (detailsWait, dropWaits). Where a read failed, the ask may turn its failure into loading: that is drawn.
      if (someFailed) {
        setDetailTick((count) => count + 1);
      }
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<"timedOut">((resolve) => {
        timer = setTimeout(() => resolve("timedOut"), DETAILS_TIMEOUT_MS);
      });
      const failed = (cause: unknown): void => {
        // The cause, as it came: the rows say the details couldn't be read, the log says what happened.
        console.error("Chrona Scheduler board: the details of the work were not read.", cause);
        settle("failed");
      };
      Promise.race([readWorkDetails(call, recordId, held.workDates, wanted, { mode: held.mode, revision: held.revision }, () => mounted.current && detailBook.current.stamp === stamp), timeout])
        .finally(() => clearTimeout(timer))
        .then((outcome) => {
          if (outcome === "timedOut") {
            failed(`No answer within ${DETAILS_TIMEOUT_MS / 1000} s.`);
            return null;
          }
          if (outcome.kind === "dropped") {
            return null;
          }
          if (outcome.kind === "refused") {
            if (outcome.refusal.code === "stale_revision") {
              // The setup changed since the lines were read: the board reads again, whole.
              console.error("Chrona Scheduler board: the details are of another revision of the setup; the board reads again.", outcome.refusal);
              readRef.current("whole");
              return null;
            }
            failed(outcome.refusal);
            return null;
          }
          detailsMerged.current = true;
          setData((now) => (now && now.workStamp === stamp ? { ...now, work: withDetails(now.work, outcome.details) } : now));
          settle("read");
          return null;
        })
        .catch(failed);
    },
    [call, host.recordId],
  );
  /** The answer of the work whose details are asked: none in Manual, whose lines are whole. */
  const detailsFor = data !== undefined && data.mode !== "none" ? data.workStamp : undefined;
  const mapWantsDetails = mapOpen && data?.travel === true;
  React.useEffect(() => {
    if (detailsFor === undefined) {
      return;
    }
    // The map draws every resource's day, and the layouts other than the Timeline draw every row and check a drop from
    // the side list at once: they read the details of every work item of the dates. The Timeline reads its rows in view.
    if (mapWantsDetails || layout !== "timeline") {
      askDetails({ all: true });
    } else {
      askDetails({ resources: rowsInView.current });
    }
  }, [askDetails, detailsFor, layout, mapWantsDetails]);
  const onRowsInView = React.useCallback(
    (ids: readonly string[]): void => {
      rowsInView.current = ids;
      askDetails({ resources: ids });
    },
    [askDetails],
  );
  /** Where a work item's details stand: read, asked, failed, or (undefined) not asked yet. */
  const detailOf = React.useCallback(
    (item: ReadWork): DetailState | undefined => {
      if (item.detailed === true) {
        return "read";
      }
      const book = detailBook.current;
      if (book.stamp !== detailsFor) {
        return undefined;
      }
      const row = item.resource === undefined ? undefined : book.rows.get(idOf(item.resource));
      const states = [book.items.get(idOf(item.id)), row === "read" ? undefined : row, book.all === "read" ? undefined : book.all];
      return states.includes("asked") ? "asked" : states.includes("failed") ? "failed" : undefined;
    },
    [detailsFor, detailTick],
  );
  /** Where the details of a row's work stand. A row with no work is read once its answer came, with nothing in it. */
  const rowDetailOf = React.useCallback(
    (row: string): DetailState | undefined => {
      const book = detailBook.current;
      if (book.stamp !== detailsFor) {
        return undefined;
      }
      return book.all === "read" ? "read" : (book.rows.get(row) ?? book.all);
    },
    [detailsFor, detailTick],
  );
  /*
   * How many reads of details stand as failed. A card's rows of a work item whose details are not read say loading or
   * failed (detailsWait): which of the two changes only when this number does. Details that are read come with the
   * work itself (setData, above). So what the surface draws of the details is drawn again for this number and for the
   * work, not for every read that settles.
   */
  const detailsFailedCount = React.useMemo(() => {
    const book = detailBook.current;
    return book.stamp === detailsFor && detailsFor !== undefined ? (book.all === "failed" ? 1 : 0) + [...book.rows.values(), ...book.items.values()].filter((state) => state === "failed").length : 0;
  }, [detailsFor, detailTick]);
  const detailsFailed = detailsFailedCount > 0;
  const retryDetails = React.useCallback((): void => {
    const book = detailBook.current;
    const failedOf = (states: Map<string, DetailState>): string[] => [...states].filter(([, state]) => state === "failed").map(([id]) => id);
    const rows = failedOf(book.rows);
    const ids = failedOf(book.items);
    if (book.all === "failed") {
      askDetails({ all: true }, true);
    }
    if (rows.length > 0) {
      askDetails({ resources: rows }, true);
    }
    if (ids.length > 0) {
      askDetails({ ids }, true);
    }
  }, [askDetails]);
  /**
   * A card's rows in place of a work item's details while they are not read: that they are loading, or that they
   * couldn't be read. Undefined once they are read (and in Manual): the card draws them. A card that opens for a work
   * item nobody asked the details of asks for them, by its id.
   */
  const detailsWait = React.useCallback(
    (item: ReadWork | undefined): ReturnType<typeof detailRows> | undefined => {
      if (!item || detailsFor === undefined || item.detailed === true) {
        return undefined;
      }
      const state = detailOf(item);
      if (state === undefined) {
        setTimeout(() => askDetails({ ids: [idOf(item.id)] }), 0);
      }
      return [
        state === "failed"
          ? { action: { label: host.surfaceStrings?.tryAgain ?? defaultSchedulerStrings.tryAgain, onSelect: retryDetails }, label: words.sbCardFailed, rule: true, state: "failed" as const, value: "", wide: true }
          : { label: words.sbCardLoading, rule: true, state: "busy" as const, value: "", wide: true },
      ];
    },
    [askDetails, detailOf, detailsFor, host.surfaceStrings, retryDetails, words],
  );
  /**
   * Why a drop can't be checked yet: the dragged work item's details, or with travel the details of the row it is
   * aimed at, are loading ("asked") or couldn't be read ("failed"). Undefined when the check has what it needs. What
   * nobody asked for yet is asked here, before the check: the work item by its id, the row by its resource.
   */
  const dropWaits = React.useCallback(
    (id: string, row: string, withTravel: boolean): "asked" | "failed" | undefined => {
      const item = records.get(id);
      if (!item || detailsFor === undefined) {
        return undefined;
      }
      const own = detailOf(item);
      if (own !== "read") {
        if (own === undefined) {
          askDetails({ ids: [idOf(item.id)] });
        }
        return own === "failed" ? "failed" : "asked";
      }
      if (!withTravel || !rowIds.has(row)) {
        return undefined;
      }
      const target = rowDetailOf(row);
      if (target === "read") {
        return undefined;
      }
      if (target === undefined) {
        askDetails({ resources: [row] });
      }
      return target === "failed" ? "failed" : "asked";
    },
    [askDetails, detailOf, detailsFor, records, rowDetailOf, rowIds],
  );
  // Each change of the plan in review, by the work item's id on the board, with whether the planner dropped it.
  const reviewChanges = React.useMemo(
    () => (review && dropped ? new Map(review.changes.map((change) => [change.id, { change, dropped: dropped.has(change.id) }])) : undefined),
    [dropped, review],
  );
  // The dates read, on the scheduler's clock: under review the plan can bring work from other dates, which is not drawn on these.
  const readWindow = React.useMemo(() => (anchor ? readFor(anchor) : undefined), [anchor, readFor]);

  const rows = React.useMemo(() => {
    if (!data || !zone) {
      return undefined;
    }
    const ids = rowIds;
    const mappedWork = mapWork(shownWork, ids, zone, unread, data.mode);
    let placed = mappedWork;
    if (reviewChanges && reviewed && readWindow) {
      // A kept change that can be saved is drawn where the plan puts it.
      const drawn = (id: string): boolean => {
        const one = reviewChanges.get(id);
        return one !== undefined && !one.dropped && one.change.cant === undefined;
      };
      // A kept placement carries the board's own ring of a proposed placement, in the layouts that draw one (the
      // timeline and the roster). The board draws no extension mark on such an item, so where no ring is drawn (the
      // top-down layout), and on work taken off, the change's own mark says it (proposalMark, below).
      const ringed = (id: string): boolean => layout !== "topDown" && drawn(id) && reviewChanges.get(id)?.change.kind !== "takeOff";
      const proposedAt = (event: SchedulerUiEvent): SchedulerUiEvent => (ringed(event.id) ? { ...event, review: "proposed" as const } : event);
      const inDates = (event: SchedulerUiEvent): boolean => event.end.getTime() > readWindow.start.getTime() && event.start.getTime() < readWindow.end.getTime();
      // Where a moved or taken-off work item is now: its faded copy, on the timeline (the other layouts draw none).
      const before = layout === "timeline" ? [...reviewChanges.values()].filter((one) => one.change.from !== undefined && drawn(one.change.id)).flatMap((one) => reviewed.get(one.change.id) ?? []) : [];
      const ghosts = mapWork(before, ids, zone, unread, data.mode).events.map((event) => ({ ...event, id: ghostIdOf(event.id), review: "ghost" as const }));
      placed = { events: [...mappedWork.events.map(proposedAt), ...ghosts].filter(inDates), undated: mappedWork.undated, unscheduled: mappedWork.unscheduled.map(proposedAt).filter(inDates) };
    }
    // The colour each work item takes: its own, or its resource's, as the planner picked. An item with none is drawn as
    // before. The colours are the customer's own values, so each is drawn as a tint with a stripe of the full colour.
    const { colors } = colorsOf(colorBy, shownWork, data.resources);
    const coloured = (events: readonly SchedulerUiEvent[]): SchedulerUiEvent[] =>
      events.map((event) => {
        const color = colors.get(event.id);
        return color === undefined ? event : { ...event, color, colorStyle: "tint" as const };
      });
    const tinted = colors.size === 0 ? placed : { events: coloured(placed.events), undated: coloured(placed.undated), unscheduled: coloured(placed.unscheduled) };
    // What a drag may change is the planning mode's (boardManual.ts, movesOf): each item says it, so the board
    // package keeps the time, or the length, as the record has it.
    const moves = movesOf(data.mode);
    const moving = (events: readonly SchedulerUiEvent[]): SchedulerUiEvent[] => events.map((event) => ({ ...event, moves }));
    const mapped = canEdit ? { events: moving(tinted.events), undated: moving(tinted.undated), unscheduled: moving(tinted.unscheduled) } : tinted;
    // Work read for other dates than the ones shown is not drawn on them: the bars wait for their own answer.
    return data.windowKey === windowKey ? mapped : { ...mapped, events: [], unscheduled: [] };
  }, [canEdit, colorBy, data, layout, readWindow, reviewChanges, reviewed, rowIds, shownWork, unread, windowKey, zone]);

  // The records whose colour could not be used, while the board colours by that field: each says so in its card.
  const colorWarned = React.useMemo(
    () => (data ? warnedOf(colorBy, shownWork, data.resources) : { resources: new Set<string>(), work: new Set<string>() }),
    [colorBy, data, shownWork],
  );
  // A colour that is not what the read answers is not drawn; the log names the records, once for an answer.
  React.useEffect(() => {
    const refused = data ? colorsOf(colorBy, shownWork, data.resources).refused : [];
    if (refused.length > 0) {
      console.warn(`Chrona Scheduler board: the read answered a colour that is no "#rrggbb" for ${refused.join(", ")}; no colour is drawn for them.`);
    }
  }, [colorBy, data, shownWork]);

  /*
   * The marks: what the board says of a record the read answered as not ready, in the planner's words
   * (boardCauses.ts). The server decided what is ready; the board words and places it. An answer for other dates than
   * the ones on screen marks nothing: a work item's mark waits for the work of the dates read, a resource's for the
   * resources judged for the dates the layout draws, so no mark of other dates is shown as the current one.
   */
  const marks = React.useMemo<BoardMarks>(() => {
    if (!data) {
      return NO_MARKS;
    }
    // The resource table's own name for one record, for a cause that names it, where the read answered one.
    const one = data.names.resource;
    const causeNames: CauseNames = one === undefined ? {} : { Resource: one, resource: inText(one) };
    const work = new Map<string, MarkWords>();
    const leftOut = new Set<string>();
    if (data.windowKey === windowKey) {
      for (const item of [...data.work, ...data.unscheduled]) {
        const mark = workMark(item, data.mode, words, causeNames, inText, host.locale);
        if (mark) {
          work.set(idOf(item.id), mark);
        } else if (item.status === "ready" && item.resourceLeftOut === true) {
          leftOut.add(idOf(item.id));
        }
      }
    }
    const resources = new Map<string, MarkWords>();
    if (data.resourceKey === shownKey) {
      for (const resource of data.resources) {
        const mark = resourceMark(resource, data.mode, words, causeNames, inText, host.locale);
        if (mark) {
          resources.set(idOf(resource.id), mark);
        }
      }
    }
    return { leftOut, resources, work };
  }, [data, host.locale, inText, shownKey, windowKey, words]);

  // A mark in full: the heading that says why it is there, every reason, and what to do, with the table's own name
  // for one record where the read answered it.
  const sayMark = React.useCallback(
    (mark: MarkWords, record: string | undefined): MarkSaid => {
      const heading = mark.why === "skipped" ? words.sbMarkSkipped : words.sbMarkNotShown;
      return {
        closing: record === undefined ? words.sbMarkFixRecord : fill(words.sbMarkFix, { Record: record, record: inText(record) }),
        heading,
        label: mark.lines.length > 0 ? `${heading}: ${mark.lines.join(", ")}` : heading,
        lines: mark.lines,
      };
    },
    [inText, words],
  );
  const workName = data?.names.workItem;
  const resourceName = data?.names.resource;
  // A cause in the board's short form, for a day of a resource's card that can't be read: the words its mark uses.
  const sayCause = React.useCallback<SayCause>(
    (cause) => causeText(cause, words, resourceName === undefined ? {} : { Resource: resourceName, resource: inText(resourceName) }, inText, host.locale),
    [host.locale, inText, resourceName, words],
  );
  // Under a ready work item whose resource is no row of the board: why it is in the side list, in the customer's words.
  const leftOutNote = resourceName === undefined ? words.sbLeftOutResource : fill(words.sbLeftOut, { Resource: resourceName, resource: inText(resourceName) });

  /*
   * A resource's hover card (Matt 2026-11-17): its name, its group, and when it is marked the heading, the reasons
   * and the closing line; then, in a mode that plans, its skills, its territories and its working hours on the dates
   * shown, asked for when the card first opens (boardCard.ts). Manual reads none of those: its card is the name and
   * the group, and a resource with no group and no mark has no card, since it would hold nothing but the name the
   * cell already shows. The card holds no pencil: the cell always has one. The facts are kept while the setup's revision, the dates drawn and the resources the board
   * holds stay the same: a read of the resources (other dates, a record that was open) asks again.
   */
  const factsCache = React.useRef<FactsCache>();
  factsCache.current ??= new FactsCache();
  const cache = factsCache.current;
  const heldResources = React.useRef<{ count: number; resources: readonly ReadResource[] | undefined }>({ count: 0, resources: undefined });
  if (data && heldResources.current.resources !== data.resources) {
    heldResources.current = { count: heldResources.current.count + 1, resources: data.resources };
  }
  const factsScope = data && shownDates && data.resourceKey === shownKey ? cardScope(data.revision, shownDates, heldResources.current.count) : undefined;
  const resourceRows = React.useMemo(() => new Map((data?.resources ?? []).map((resource) => [idOf(resource.id), resource])), [data]);
  /*
   * The work that breaks a rule where it is, by its id on the board (boardManual.ts, checkHeld; agent design, not
   * ruled): Assign anyway stores nothing, so the mark is worked out from what the read answered, each time the records
   * change. No read is made for it. Its cost is logged with the counts (AGENTS.md 6.1: measured, not guessed).
   */
  const heldWorkNow = data?.work;
  const heldMode = data?.mode;
  const heldBroken = React.useMemo(() => {
    if (!heldWorkNow || heldMode === undefined) {
      return new Map<string, DropVerdict>();
    }
    const started = performance.now();
    const found = checkHeld({ mode: heldMode, resources: resourceRows, rules, work: heldWorkNow, worksInUsed });
    console.info(JSON.stringify({ event: "board.held.check", marked: found.size, ms: Math.round((performance.now() - started) * 10) / 10, resources: resourceRows.size, work: heldWorkNow.length }));
    return new Map([...found].map(([id, verdict]) => [idOf(id), verdict]));
  }, [heldMode, heldWorkNow, resourceRows, rules, worksInUsed]);
  const allStrings = React.useMemo<SchedulerStrings>(() => ({ ...defaultSchedulerStrings, ...host.surfaceStrings }), [host.surfaceStrings]);
  /**
   * What a drop's reasons name (ui-gate 2026-11-19): a length ("1 h overtime"), the work an overlap is with by its label,
   * and that work's times on the scheduler's clock.
   */
  // An instant on the scheduler's clock, as the card's Times row and a drop's reason write a day and a time (F20: converted here, at the host's boundary).
  const sayMoment = React.useMemo(() => {
    const dateNames = dateNamesFrom(allStrings);
    // `side`: the moment is a side of a time window. At midnight it is said by a day alone: the day it opens on, the last day it may run on (dayOfMoment).
    return (instant: string, side?: MomentSide): string | undefined => {
      const at = new Date(instant);
      if (!zone || !hourFormat || Number.isNaN(at.getTime())) {
        return undefined;
      }
      const shown = toDisplayZone(at, zone);
      const dayAlone = dayOfMoment(shown, side);
      if (dayAlone) {
        return formatDayLabel(dayAlone, dateNames).replace(/ /g, "\u00a0");
      }
      return fill(allStrings.hoverDayTime, { day: formatDayLabel(shown, dateNames), time: formatClock(shown, hourFormat) }).replace(/ /g, "\u00a0");
    };
  }, [allStrings, hourFormat, zone]);
  const dropSay = React.useMemo<DropSay>(
    () => ({
      length: (minutes) => sayLength(minutes, { hoverHours: allStrings.hoverHours, hoverHoursMinutes: allStrings.hoverHoursMinutes, sbMinutes: words.sbMinutes }),
      moment: sayMoment,
      times: (span) => (zone && hourFormat ? sayTimes(span, zone, hourFormat) : ""),
      work: (id) => records.get(idOf(id))?.label,
    }),
    [allStrings, hourFormat, records, sayMoment, words.sbMinutes, zone],
  );
  /** Outside working hours at Warn, for a card at its place: overtime, past Overtime up to, or before the hours; undefined when no part can be told. */
  const placedHours = React.useCallback(
    (event: SchedulerUiEvent) => {
      const hours = resourceRows.get(idOf(event.resourceId))?.details?.workingHours;
      return zone && rules && hours ? hoursReasonOf(hours, stamp(fromDisplayZone(event.start, zone)), stamp(fromDisplayZone(event.end, zone)), rules) : undefined;
    },
    [resourceRows, rules, zone],
  );
  const revision = data?.revision;
  const mode = data?.mode;
  const recordId = host.recordId;
  const resourceCard = React.useCallback(
    (resource: SchedulerResource): ResourceCard | undefined => {
      const row = resourceRows.get(resource.id);
      if (!row || revision === undefined || !zone) {
        return undefined;
      }
      const mark = marks.resources.get(resource.id);
      const said = mark ? sayMark(mark, resourceName) : undefined;
      const group = [row.group, row.subgroup].filter((part): part is string => part !== undefined).join(" · ");
      const asksFacts = mode !== "none" && factsScope !== undefined && shownDates !== undefined && recordId !== undefined && recordId !== "";
      // The resource's colour is no hex colour, and the board colours by it: its work has none, and the card says why.
      const noColor = colorWarned.resources.has(resource.id);
      // Nothing but the name to show: no card.
      if (group === "" && !said && !asksFacts && !noColor) {
        return undefined;
      }
      return {
        entries: [...(group === "" ? [] : [{ label: words.sbc_f_group, value: group, wide: true }]), ...(noColor ? [{ label: words.sbc_f_color, value: words.sbColorNotHex, wide: true }] : [])],
        ...(said
          ? { mark: { details: { closing: said.closing, lines: said.lines, title: said.heading }, glyph: <AttentionGlyph />, label: said.label, tone: "attention" as const } }
          : {}),
        ...(mode !== "none" && factsScope !== undefined && shownDates && recordId
          ? {
              more: (
                <ResourceFactsRows
                  cache={cache}
                  id={row.id}
                  key={`${factsScope}|${row.id}`}
                  load={() => readFacts(call, recordId, row.id, shownDates, revision)}
                  onStale={() => readRef.current("whole")}
                  openMap={openMap}
                  sayCause={sayCause}
                  scope={factsScope}
                  strings={allStrings}
                  words={words}
                  zone={zone}
                />
              ),
            }
          : {}),
      };
    },
    [allStrings, cache, call, colorWarned, factsScope, marks, mode, openMap, recordId, resourceName, resourceRows, revision, sayCause, sayMark, shownDates, words, zone],
  );

  /*
   * What the board knows of a work item (Matt 2026-11-18): the read's `details`, kept with each work item, and read
   * through one accessor, which a check of a drop reads too (the saves slice). The work card words them after its
   * times and its resource (boardDetails.ts): the time window on the scheduler's clock, the priority, the territory,
   * the required skills, the preferred and the excluded resources, and the location as a pin that opens the map.
   */
  const workItems = React.useMemo(() => new Map(shownWork.map((item) => [idOf(item.id), item])), [shownWork]);
  const detailsById = React.useMemo(() => detailsOfWork([...workItems.values()]), [workItems]);
  const detailFormats = React.useMemo<DetailFormats>(() => {
    const numbers = new Intl.NumberFormat(host.locale);
    return { moment: sayMoment, number: (value) => numbers.format(value) };
  }, [host.locale, sayMoment]);
  // The pencil that opens a record: on a resource's cell, a bar and a side-list item, and in a card where the item is too narrow.
  const recordPencil = React.useMemo<RecordPencil>(() => ({ icon: <EditGlyph />, label: words.sbOpenRecord }), [words]);

  // A cause the control has no words for shows the server's sentence; the log names each, once for an answer.
  React.useEffect(() => {
    const notWorded = new Set<string>();
    for (const one of [...marks.resources.values(), ...marks.work.values()]) {
      one.notWorded.forEach((code) => notWorded.add(code));
    }
    if (notWorded.size > 0) {
      console.warn(`Chrona Scheduler board: no words for the cause ${[...notWorded].sort().join(", ")}; the server's sentence is shown.`);
    }
  }, [marks]);

  /*
   * The board package's words about shifts ("Needs cover", "Unscheduled", "No open shifts") are the free board's. On
   * a scheduler's record the board says the customer's: work with no resource is unassigned, and the side list is
   * named with the work table's own name. Supplied the way every host supplies strings (SchedulerSurfaceProps.strings).
   */
  const strings = React.useMemo<Partial<SchedulerStrings>>(() => {
    const unassigned = host.surfaceStrings.unassigned ?? defaultSchedulerStrings.unassigned;
    const own: Partial<SchedulerStrings> = {
      ...host.surfaceStrings,
      // The board's own words for its menu and its Unschedule (Chrona Scheduler keeps the package's): the dialog of a
      // work item here shows its details; Unschedule names the work item.
      menuOpen: words.sbMenuShowDetails,
      menuReassign: words.sbMenuReassign,
      unscheduleConfirmTitle: words.sbUnscheduleTitle,
      // The board's only shading of a row that can't be dropped on is the drag's own.
      legendUnavailable: words.sbLegendCantTake,
      legendNeedsCover: unassigned,
      // Work with no resource, in its hover card: "Assigned to: Not assigned".
      needsCover: words.sbNotAssigned,
      unscheduledEmpty: words.sbSideEmpty,
      unscheduledEmptyShort: words.sbSideEmpty,
      // The Roster grid's start time dialog, when no time of the day fits: what to do, with the resource table's own name.
      gridTimeTry: words.sbGridTimeTry,
      // The Roster grid's names column and the dialog's fact are headed with the resource table's name for one record, where the read answered one.
      ...(resourceName === undefined ? {} : { resourceHeader: resourceName }),
    };
    // {table} is the name inside a sentence, {Table} the name as the customer wrote it. Where Unschedule sends work:
    // the side list, by the table's own name, or the control's word for work until the read has answered it.
    const listed = tableName ?? words.sbRunWorkItems;
    const unscheduled = { Table: listed, table: inText(listed) };
    const confirm = { ...own, unscheduleConfirmCount: fill(words.sbUnscheduleMessageMany, unscheduled), unscheduleConfirmMessage: fill(words.sbUnscheduleMessage, unscheduled) };
    if (tableName === undefined) {
      return confirm;
    }
    return { ...confirm, unscheduledTitle: fill(words.sbSideTitle, { Table: tableName, table: inText(tableName) }) };
  }, [host.surfaceStrings, inText, resourceName, tableName, words]);

  // ---------------------------------------------------------------- the words of a run and of its plan in review
  const namesWork = data?.names.work;
  const namesWorkItem = data?.names.workItem;
  const namesResources = data?.names.resources;
  const namesOfRun = React.useMemo(
    () => runNames({ ...(namesResources === undefined ? {} : { resources: namesResources }), ...(namesWork === undefined ? {} : { work: namesWork }), ...(namesWorkItem === undefined ? {} : { workItem: namesWorkItem }) }, words, inText),
    [inText, namesResources, namesWork, namesWorkItem, words],
  );

  // ---------------------------------------------------------------- the Auto Schedule plan's buttons and the line (brief S18)
  /*
   * Start free trial, Subscribe and Plan and billing open the Chrona Portal in a new tab: at the address the count's
   * allowance carries, else, where no answer of Chrona's carried one (Chrona couldn't check the plan, a payment that
   * didn't go through), at the address the environment holds, read once when such a state shows. An address that can't
   * be read offers no button, and the notice says why (AGENTS.md 0.1). Nothing is asked on the board's load.
   */
  const allowanceLinks = React.useMemo<PlanLinks | undefined>(
    () => (run.plan.allowance ? planLinks(run.plan.allowance.portalUrl, host.environmentHost) : undefined),
    [host.environmentHost, run.plan.allowance],
  );
  const [portal, setPortal] = React.useState<{ readonly state: "idle" | "reading" | "failed" } | { readonly state: "read"; readonly links: PlanLinks }>({ state: "idle" });
  const [travelPlanAsked, setTravelPlanAsked] = React.useState(false);
  const portalWanted = !allowanceLinks && (run.plan.payment === true || run.start?.count.kind === "refused" || run.view?.failure?.at === "start" || travelPlanAsked);
  const portalState = portal.state;
  const readPortalUrl = host.readPortalUrl;
  const environmentHost = host.environmentHost;
  React.useEffect(() => {
    if (!portalWanted || portalState !== "idle") {
      return;
    }
    setPortal({ state: "reading" });
    readPortalUrl()
      .then((address) => {
        const links = planLinks(address, environmentHost);
        if (!links) {
          throw new Error(`The Chrona Portal's address is no web address: ${address}`);
        }
        if (mounted.current) {
          setPortal({ links, state: "read" });
        }
        return null;
      })
      .catch((cause: unknown) => {
        console.error("Chrona Scheduler board: the Chrona Portal's address wasn't read, so Plan and billing isn't offered.", cause);
        if (mounted.current) {
          setPortal({ state: "failed" });
        }
      });
  }, [environmentHost, portalState, portalWanted, readPortalUrl]);
  const planView = React.useMemo<PlanView>(
    () => ({
      linksFailed: !allowanceLinks && portal.state === "failed",
      open: (url: string): void => {
        try {
          openAddress(url);
        } catch (cause) {
          console.error("Chrona Scheduler board: Plan and billing didn't open.", cause);
          setNotice(words.sbPlanNotOpened);
        }
      },
      // The trial's end: one calendar day for every viewer, on no clock (boardAllowance.trialEndDay).
      sayDate: (instant: string): string | undefined => {
        const day = trialEndDay(instant);
        return day ? formatDayLabel(day, dateNamesFrom(allStrings)) : undefined;
      },
      sayInstant: (instant: string): string | undefined => sayInstantOnClock(instant, Date.now(), zone, hourFormat, dateNamesFrom(allStrings)),
      ...(allowanceLinks ? { links: allowanceLinks } : portal.state === "read" ? { links: portal.links } : {}),
    }),
    [allStrings, allowanceLinks, hourFormat, openAddress, portal, setNotice, words, zone],
  );
  // A calendar day ("YYYY-MM-DD") as the board writes a day: the day itself, on no clock.
  const sayDay = React.useCallback((date: string): string => formatDayLabel(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))), dateNamesFrom(allStrings)), [allStrings]);
  // Calendar days between two instants on the scheduler's clock: the trial's last days are counted in its days.
  const daysBetween = React.useCallback(
    (fromMs: number, toMs: number): number | undefined => {
      if (!zone) {
        return undefined;
      }
      const day = (ms: number): number => {
        const shown = toDisplayZone(new Date(ms), zone);
        return Date.UTC(shown.getFullYear(), shown.getMonth(), shown.getDate());
      };
      return Math.round((day(toMs) - day(fromMs)) / 86_400_000);
    },
    [zone],
  );
  const planLine = lineOf(run.plan, Date.now(), daysBetween);
  const planLineShown = planLine && lineKey(planLine) !== run.plan.dismissed ? planLine : undefined;
  const numberOf = React.useMemo(() => {
    const numbers = new Intl.NumberFormat(host.locale);
    return (value: number): string => numbers.format(value);
  }, [host.locale]);
  // A share of a whole (0 to 1) as a whole percent, in the user's locale: "29%", "29 %".
  const shareOf = React.useMemo(() => {
    const percent = new Intl.NumberFormat(host.locale, { maximumFractionDigits: 0, style: "percent" });
    return (value: number): string => percent.format(value);
  }, [host.locale]);
  // A planning window on the scheduler's clock (F20: converted here, at the host's boundary): its days when it is
  // whole days, else its two moments.
  const sayWindow = React.useCallback(
    (asked: RunWindow): string => {
      if (!zone || !hourFormat) {
        return "";
      }
      const dateNames = dateNamesFrom(allStrings);
      const from = toDisplayZone(new Date(asked.start), zone);
      const to = toDisplayZone(new Date(asked.end), zone);
      const days = windowDays(from, to);
      if (days.whole) {
        const first = formatDayLabel(days.first, dateNames);
        const last = formatDayLabel(days.last, dateNames);
        // Two days as the board package writes a date range, a spaced dash.
        return first === last ? first : `${first} – ${last}`;
      }
      // Two moments, compact as every time range on the board (Matt 2026-11-20, "compact is better"), joined by the
      // no-break hyphen: the line does not break inside the range.
      const moment = (at: Date): string => fill(allStrings.hoverDayTime, { day: formatDayLabel(at, dateNames), time: formatClock(at, hourFormat) });
      return `${moment(from)}‑${moment(to)}`;
    },
    [allStrings, hourFormat, zone],
  );

  // ---------------------------------------------------------------- the plan in review, on the board
  const resourceNames = React.useMemo(() => new Map(resources.map((resource) => [resource.id, resource.name])), [resources]);
  // A work record's label, by its record id: from the work read for the run's dates, else from the work on screen.
  const nameOfWork = React.useCallback((record: string): string | undefined => reviewed?.get(idOf(record))?.label ?? workItems.get(idOf(record))?.label, [reviewed, workItems]);
  /** The name the board holds of what a coverage refusal names at a place outside the regions: a work item's label, or a resource's name. */
  const placeName = React.useCallback(
    (place: OutsidePlace): string | undefined => ("work" in place ? nameOfWork(place.work) : resourceRows.get(idOf(place.resource))?.name),
    [nameOfWork, resourceRows],
  );
  /*
   * A change's mark on its work item, in every layout and in the side list: a proposed placement says where the work
   * item was before, work taken off says whom it is taken off, a change the board leaves out of a save says why and
   * what to do, and a dropped change says that it is dropped. The timeline and the roster also draw the board's own
   * ring of a proposed placement (SchedulerUiEvent.review).
   */
  /** What a kept placement changes, a line for each: where the work item was before (its resource, and its time when the plan moves it). */
  const placementLines = React.useCallback(
    (id: string): readonly string[] | undefined => {
      const one = reviewChanges?.get(id);
      if (!one || one.dropped || one.change.cant !== undefined || one.change.kind === "takeOff") {
        return undefined;
      }
      const { change } = one;
      const from = change.from === undefined ? undefined : (resourceNames.get(change.from) ?? words.sbNameUnread);
      const record = reviewed?.get(id);
      const sameTime = record?.start !== undefined && change.start !== undefined && Date.parse(record.start) === Date.parse(change.start);
      // A moved time names the time it had, on the scheduler's clock; a record with no time says only that the time changes.
      const was = sameTime || record?.start === undefined ? undefined : detailFormats.moment(record.start);
      return [
        ...(from === undefined ? [words.sbMarkNewlyAssigned] : change.from !== change.to ? [fill(words.sbMarkFrom, { name: from })] : []),
        ...(sameTime ? [] : [was === undefined ? words.sbMarkTimeMoved : fill(words.sbMarkFrom, { name: was })]),
      ];
    },
    [detailFormats, resourceNames, reviewChanges, reviewed, words],
  );
  /*
   * The live rule marks of each kept placement (Matt 2026-11-19: "any action will instantly be highlghted and in sync
   * with configured rules and solver and board follow same rules"): the board's own check of a drop on the work as it
   * stands once the changes kept are applied (boardProposal.ts, proposalChecks). A rule at Warn marks the card as a
   * saved change's warning is marked, with the same glyph and legend entry. A plan breaks no rule at Don't allow: if a
   * card ever does, or what the check reads can't be read, it is a defect, marked as an error and logged with the run.
   *
   * Only the changes on the dates shown are checked (Matt 2026-12-07, option "A"): the board holds the resources'
   * working hours for the dates they were judged for (BoardData.resourceDates) and for no other day. A change on
   * another day gets no mark, no legend entry and no log line here; it is checked when its day is shown.
   */
  const resourceDates = data?.resourceDates;
  const reviewChecks = React.useMemo(
    () =>
      review && reviewed && dropped && rules && worksInUsed !== undefined && resourceDates && zone
        ? proposalChecks(review, reviewed, dropped, resourceRows, rules, worksInUsed, { dates: resourceDates, timeZone: zone })
        : undefined,
    [dropped, resourceDates, resourceRows, review, reviewed, rules, worksInUsed, zone],
  );
  const reviewRunId = proposal.state?.runId;
  React.useEffect(() => {
    const broken = [...(reviewChecks ?? new Map<string, DropVerdict>()).entries()].filter(([, verdict]) => verdict.kind === "block");
    if (broken.length > 0) {
      console.error(
        `Chrona Scheduler board: the plan of the run ${reviewRunId ?? "(none)"} places ${broken.length} work item(s) where the board's check does not allow it.`,
        broken.map(([id, verdict]) => ({ findings: verdict.findings.map((one) => one.check), stop: verdict.stop, work: id })),
      );
    }
  }, [reviewChecks, reviewRunId]);
  const proposalMark = React.useCallback(
    (id: string) => {
      const one = reviewChanges?.get(id);
      if (!one) {
        return undefined;
      }
      const { change } = one;
      if (one.dropped) {
        return { glyph: <DismissCircle16Regular />, inOpenWork: true, label: words.sbMarkDropped, list: { muted: true, text: words.sbMarkDropped } };
      }
      if (change.cant !== undefined) {
        const why = change.cant === "timeChanged" ? words.sbCantTimeChanged : words.sbLeftOutResource;
        // Its own glyph, not the one of a record Auto Schedule skips; the reason stands on the card and in the tooltip.
        return {
          details: { closing: words.sbCantClosing, lines: [why], title: words.sbMarkCantSave },
          glyph: <Prohibited16Regular />,
          inOpenWork: true,
          label: `${words.sbMarkCantSave}: ${why}`,
          leads: true,
          legend: words.sbMarkCantSave,
          list: { more: why, text: words.sbMarkCantSave },
          tone: "attention" as const,
        };
      }
      const from = change.from === undefined ? undefined : (resourceNames.get(change.from) ?? words.sbNameUnread);
      if (change.kind === "takeOff") {
        const label = fill(words.sbMarkTakenOff, { name: from ?? words.sbNameUnread });
        return { glyph: <PersonSubtract16Regular />, inOpenWork: true, label, legend: words.sbMarkTakenOffLegend, list: { text: label } };
      }
      const lines = placementLines(id) ?? [];
      const checked = reviewChecks?.get(id);
      if (checked) {
        // The rule marks stand on the card beside the board's ring (onReview), with the reasons first and then where the work item was.
        const reasons = sayVerdict(checked, words, [], dropSay);
        const blocked = checked.kind === "block";
        const title = blocked ? words.sbMarkNotAllowed : words.sbMarkWarning;
        const [first] = reasons;
        return {
          details: { lines: [...reasons, ...lines], title, ...(blocked ? { closing: words.sbCantClosing } : {}) },
          glyph: blocked ? <NotAllowedGlyph /> : <CheckmarkCircleWarning16Regular />,
          inOpenWork: true,
          label: `${title}: ${reasons.join(", ")}`,
          leads: true,
          legend: title,
          list: { ...(reasons.length > 1 ? { more: fill(words.sbMarkMore, { count: String(reasons.length - 1) }) } : {}), text: first ?? title },
          onReview: true,
          ...(blocked ? {} : { tone: "attention" as const }),
        };
      }
      return { details: { lines, title: words.sbMarkProposed }, glyph: <Sparkle16Regular />, label: `${words.sbMarkProposed}: ${lines.join(", ")}`, legend: words.sbMarkProposed };
    },
    [dropSay, placementLines, resourceNames, reviewChanges, reviewChecks, words],
  );
  // Which marks of the plan the legend explains: a kept change that can be saved (the dashed card), and one that can't.
  const reviewLegend = React.useMemo(() => {
    const kept = [...(reviewChanges?.values() ?? [])].filter((one) => !one.dropped);
    const checks = [...(reviewChecks?.values() ?? [])];
    return {
      cant: kept.some((one) => one.change.cant !== undefined),
      notAllowed: checks.some((one) => one.kind === "block"),
      proposed: kept.some((one) => one.change.cant === undefined && one.change.kind !== "takeOff"),
      warned: checks.some((one) => one.kind === "warn"),
    };
  }, [reviewChanges, reviewChecks]);
  // The plan is shown where its changes are: when none of them is in the dates on screen, the board moves to the first one's day.
  const shownRun = React.useRef<string | undefined>();
  React.useEffect(() => {
    const runId = proposal.state?.runId;
    if (!review || !reviewed || !zone || !readWindow || runId === undefined || shownRun.current === runId) {
      return;
    }
    shownRun.current = runId;
    const days = review.changes
      .map((change) => change.start ?? reviewed.get(change.id)?.start)
      .filter((start): start is string => start !== undefined)
      .map((start) => toDisplayZone(new Date(start), zone))
      .sort((one, other) => one.getTime() - other.getTime());
    const [first] = days;
    if (first && !days.some((day) => day.getTime() >= readWindow.start.getTime() && day.getTime() < readWindow.end.getTime())) {
      setAnchor(midnight(first));
    }
  }, [proposal.state?.runId, readWindow, review, reviewed, setAnchor, zone]);
  React.useEffect(() => {
    if (!proposal.state) {
      shownRun.current = undefined;
    }
  }, [proposal.state]);
  // The first change of the dates on screen, on the scheduler's clock: where the timeline opens under review.
  const firstChange = React.useMemo(() => {
    if (!review || !reviewed || !zone || !window) {
      return undefined;
    }
    return review.changes
      .filter((change) => change.cant === undefined)
      .map((change) => change.start ?? reviewed.get(change.id)?.start)
      .filter((start): start is string => start !== undefined)
      .map((start) => toDisplayZone(new Date(start), zone))
      .filter((at) => at.getTime() >= window.start.getTime() && at.getTime() < window.end.getTime())
      .sort((one, other) => one.getTime() - other.getTime())[0];
  }, [review, reviewed, window, zone]);
  const reviewing = proposal.state !== undefined;
  /*
   * Where no road reaches, in review (brief S17, "The run on the board"): the work items and resources the run's
   * warnings name, from the run this board followed to its plan. A vehicle shift the board can't place on a resource
   * (a run it did not start holds no vehicle list) is logged, and the result card still counts the work.
   */
  const runView = run.view;
  const planUnreachable = proposal.state?.plan?.unreachable;
  const reviewNoRoad = React.useMemo(() => {
    const named = reviewing && runView?.runId !== undefined && runView.runId === proposal.state?.runId ? noRoadOf(runView.status?.outOfMap, runView.started?.vehicles, runView.started?.heldBreaks) : undefined;
    if (!reviewing || !planUnreachable || planUnreachable.length === 0) {
      return named;
    }
    // The work the plan's read left unassigned because the answer held it in an itinerary with no times (RunPlanRead.unreachable).
    const work = new Set([...(named?.work ?? []), ...planUnreachable.map(idOf)]);
    return { held: named?.held ?? new Set<string>(), heldAt: named?.heldAt ?? [], resources: named?.resources ?? new Set<string>(), unplaced: named?.unplaced ?? 0, work, workCount: (named?.workCount ?? 0) + work.size - (named?.work.size ?? 0) };
  }, [planUnreachable, proposal.state?.runId, reviewing, runView]);
  /*
   * After Apply the work no road reaches keeps its reason on its card (brief run-not-ready-and-map-size.md, section 1:
   * "the card lost "Unreachable by road" after Apply in B20: it keeps its reason"). Dataverse holds nothing of it, so
   * the board keeps it for the visit: from the applied plan, until the next run starts or the form is opened again.
   */
  /*
   * Held from the review itself: when Apply's save is confirmed, the proposal's state is cleared first and React draws
   * the board again before the board hears of the save, so what the review named is already gone from this render.
   */
  const reviewNoRoadRef = React.useRef<KeptNoRoad | undefined>(undefined);
  reviewNoRoadRef.current = keepNoRoad(reviewNoRoadRef.current, reviewing, proposal.state?.runId, reviewNoRoad?.work, reviewNoRoad?.held);
  // Kept for the user and the scheduler too, so the card keeps its reason when the form is opened again (the lead's
  // call 2026-11-25: "The unreachable mark survives a form reopen"); the next run that starts clears it.
  const [appliedNoRoad, setAppliedNoRoad] = React.useState<KeptNoRoad | undefined>(() => noRoadFrom(viewStore.load()));
  appliedNoRoadRef.current = setAppliedNoRoad;
  React.useEffect(() => {
    viewStore.save({ noRoad: appliedNoRoad ? { ...(appliedNoRoad.runId === undefined ? {} : { runId: appliedNoRoad.runId }), held: [...appliedNoRoad.held], work: [...appliedNoRoad.work] } : { held: [], work: [] } });
  }, [appliedNoRoad, viewStore]);
  // The work no road reaches, as the board knows it now: in review from the run, after Apply from the applied plan.
  const noRoadWork = reviewNoRoad?.work ?? (reviewing ? undefined : appliedNoRoad?.work);
  // The held work no road reaches, alike: a stop with no place on its row's route (routeStops), so no trip is drawn to it or from it.
  const noRoadHeld = reviewNoRoad?.held ?? (reviewing ? undefined : appliedNoRoad?.held);
  const followedRunId = runView?.runId;
  React.useEffect(() => {
    setAppliedNoRoad((held) => (held && followedRunId !== undefined && held.runId !== followedRunId ? undefined : held));
  }, [followedRunId]);
  takeNoRoadRef.current = () => {
    const held = reviewNoRoadRef.current;
    reviewNoRoadRef.current = undefined;
    if (held && held.work.size + held.held.size > 0) {
      appliedNoRoadRef.current(held);
    }
  };
  React.useEffect(() => {
    if (reviewNoRoad && reviewNoRoad.unplaced > 0) {
      console.warn(`Chrona Scheduler board: the run ${runView?.runId ?? "(none)"} names ${reviewNoRoad.unplaced} vehicle shift(s) or fixed break(s) no road reaches whose resource or work item this board does not know.`);
    }
  }, [reviewNoRoad, runView?.runId]);
  // What an Apply in flight says over the board (ProposalBar.tsx, ApplyOverlay): undefined when none is.
  const applyWait = proposal.save ? applySaid({ inText, nameOf: nameOfWork, names: namesOfRun, number: numberOf, openSettings, proposal, strings: allStrings, words }) : undefined;
  const reviewRun = React.useCallback(
    (runId: string): void => {
      runRef.current.closeProgress();
      proposal.open(runId);
    },
    [proposal],
  );

  // ---------------------------------------------------------------- travel on the timeline (brief S17b)
  // Matt 2026-11-20: "2, to scale plus the efficiency bar". Drawn in the Timeline layout (Day, Week and Month), in a
  // setup that plans travel: from the plan in review, from the stored travel times after Apply and on a load.
  // A setup that plans travel saves it with every move, in every layout (brief S17, slice 1); the timeline draws it.
  // The setup's travel time adjustment: the read answers it with travel on, and travel is worked out only with it.
  const travelMultiplier = data?.travel === true ? data.travelMultiplier : undefined;
  const commute = data?.travel === true ? data.commute : undefined;
  const travelSetup = data !== undefined && data.travel === true && data.mode !== "none" && zone !== undefined && travelMultiplier !== undefined && commute !== undefined;
  const travelOn = travelSetup && layout === "timeline";
  // The stored travel table is read where travel is drawn: on the Timeline, and with the map open in any layout.
  const travelReadOn = travelOn || (travelSetup && mapOpen);
  // The efficiency bar's tokens follow the host theme's mode (ui-gate 2026-11-21 item E).
  const darkTheme = isDarkTheme((host.tokenTheme as { colorNeutralBackground1?: string } | undefined)?.colorNeutralBackground1);
  const dayOf = React.useMemo<DayOf | undefined>(() => {
    if (!zone) {
      return undefined;
    }
    const days = new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: zone, year: "numeric" });
    return (instant) => days.format(instant);
  }, [zone]);
  // A row's days on its own clock: the resource's time zone where the read answered it (as the plug-in checks a move's
  // travel), else the scheduler's.
  const dayOfRow = React.useMemo(() => {
    const byZone = new Map<string, DayOf>();
    return (row: string): DayOf => {
      const own = resourceRows.get(row)?.details?.timeZone ?? zone;
      if (!own) {
        // Travel is worked out only once the scheduler's time zone is read (travelSetup): no zone stands in for it.
        throw new Error("A row's days are asked before the scheduler's time zone is read.");
      }
      let found = byZone.get(own);
      if (!found) {
        const days = new Intl.DateTimeFormat("en-CA", { day: "2-digit", month: "2-digit", timeZone: own, year: "numeric" });
        found = (instant: number): string => days.format(instant);
        byZone.set(own, found);
      }
      return found;
    };
  }, [resourceRows, zone]);
  // The places of the dates read: each resource's ends and each work item's location, read once a load.
  const travelPlaces = React.useMemo<readonly MapPoint[]>(() => {
    if (!travelReadOn) {
      return [];
    }
    return [
      ...(data?.resources ?? []).flatMap((one) => [one.startLocation, one.endLocation].filter((point): point is MapPoint => point !== undefined)),
      // Work a run leaves out is not asked: one place outside the regions would refuse the whole read.
      ...[...records.values()].flatMap((one) => (one.details?.location && !leftOutOfTravel(one, noRoadHeld?.has(idOf(one.id)) === true) ? [one.details.location] : [])),
    ];
  }, [data, noRoadHeld, records, travelReadOn]);
  // The table is read once a load in the background, for drags and to tell a drop which trips it lacks; again after a save.
  const [travelSaves, setTravelSaves] = React.useState(0);
  const travelRead = useBoardTravel({ call, multiplier: travelMultiplier, on: travelReadOn, places: travelPlaces, recordId: host.recordId, saves: travelSaves });
  // A lookup's pairs join the table held, so the next drag draws them with no read (until the table is read again).
  const [lookedUp, setLookedUp] = React.useState<{ readonly table: TravelTable | undefined; readonly pairs: readonly { readonly from: MapPoint; readonly to: MapPoint; readonly trip: Trip }[]; readonly source?: TravelSource }>({ pairs: [], table: undefined });
  const readTable = travelRead.state.kind === "ready" ? travelRead.state.table : undefined;
  const travelTable = React.useMemo(
    () => (lookedUp.pairs.length > 0 && lookedUp.table === readTable ? withPairs(readTable, lookedUp.pairs, lookedUp.source) : readTable),
    [lookedUp, readTable],
  );
  const travelRows = React.useMemo(
    () => (travelSetup ? (data?.resources ?? []).map((one) => ({ id: idOf(one.id), ...(one.startLocation ? { start: one.startLocation } : {}), ...(one.endLocation ? { end: one.endLocation } : {}) })) : []),
    [data, travelSetup],
  );
  const travelEnds = React.useMemo(() => new Map(travelRows.map((one) => [one.id, one])), [travelRows]);
  // What this session's moves and Update travel found for an empty document: no road, or not on the map (until a whole read).
  const [travelMarks, setTravelMarks] = React.useState<ReadonlyMap<string, "noRoad" | "notOnMap">>(() => new Map());
  /** A row's stops as the board draws its work: each work item with a row, a time and, where read, its place and saved travel. */
  const stopsOf = React.useCallback(
    (work: readonly ReadWork[]): Map<string, RouteStop[]> => {
      if (travelMultiplier === undefined) {
        // Stops are asked only for a setup that plans travel (travelSetup): no multiplier stands in for the setup's.
        throw new Error("A row's stops are asked before the setup's travel time adjustment is read.");
      }
      return routeStops(work, { marks: travelMarks, multiplier: travelMultiplier, ...(noRoadHeld ? { noRoad: noRoadHeld } : {}) });
    },
    [noRoadHeld, travelMarks, travelMultiplier],
  );
  // A row's stops are its work with their places and saved trips: only work whose details are read has them, so a row
  // not read yet draws no travel, never a trip worked out from a missing place.
  const travelStops = React.useMemo(() => (travelSetup ? stopsOf(shownWork.filter((one) => one.detailed === true)) : new Map<string, RouteStop[]>()), [shownWork, stopsOf, travelSetup]);
  // The stops as the records hold them (no change in flight): what a drop's travel is worked out against.
  const recordStops = React.useMemo(() => (travelSetup ? stopsOf([...(data?.work ?? []), ...(data?.unscheduled ?? [])].filter((one) => one.detailed === true)) : new Map<string, RouteStop[]>()), [data, stopsOf, travelSetup]);
  // In review: the plan's vehicle shifts, each row's day drawn from them while the planner keeps its changes as planned:
  // on the Timeline, and on the map in every layout.
  const reviewShifts = React.useMemo(() => (travelSetup && review ? planRouteShifts(review.plan, (resource) => (resourceRows.has(idOf(resource)) ? idOf(resource) : undefined)) : undefined), [resourceRows, review, travelSetup]);
  const changedDays = React.useMemo(() => {
    const days = new Set<string>();
    if (!review || !dropped || !travelSetup) {
      return days;
    }
    for (const change of review.changes) {
      if (!dropped.has(change.id) && change.cant === undefined) {
        continue;
      }
      if (change.to !== undefined && change.start !== undefined) days.add(`${idOf(change.to)}|${dayOfRow(idOf(change.to))(Date.parse(change.start))}`);
      const record = records.get(change.id);
      if (change.from !== undefined && record?.start !== undefined) days.add(`${idOf(change.from)}|${dayOfRow(idOf(change.from))(Date.parse(record.start))}`);
    }
    return days;
  }, [dayOfRow, dropped, records, review, travelSetup]);
  // Each row's working day (from its working hours as read, on the row's clock): the first trip leaves after it
  // starts, the trip home arrives before it ends, as drawn and as a drop checks them; with the setup's commute
  // allowances, up to their minutes of either trip lie outside it, as the solver plans them (boardCommute.ts).
  const travelShifts = React.useMemo(() => {
    const shifts = new Map<string, Map<string, ShiftBounds>>();
    if (travelSetup && commute !== undefined) {
      for (const [row, resource] of resourceRows) {
        shifts.set(row, shiftBoundsOf(resource.details?.workingHours, dayOfRow(row), commute));
      }
    }
    return shifts;
  }, [commute, dayOfRow, resourceRows, travelSetup]);
  const travelSegments = React.useMemo(
    () =>
      travelOn && dayOf
        ? rowSegments({
            dayOf: dayOfRow,
            rows: travelRows,
            shifts: travelShifts,
            stops: travelStops,
            ...(travelTable ? { table: travelTable } : {}),
            ...(reviewShifts ? { plan: { keeps: (row: string, day: string) => !changedDays.has(`${row}|${day}`), shifts: reviewShifts } } : {}),
          })
        : new Map<string, TravelSegment[]>(),
    [changedDays, dayOf, dayOfRow, reviewShifts, travelOn, travelRows, travelShifts, travelStops, travelTable],
  );
  const durationWords = React.useMemo(() => ({ ...words, hoverHours: allStrings.hoverHours, hoverHoursMinutes: allStrings.hoverHoursMinutes }), [allStrings.hoverHours, allStrings.hoverHoursMinutes, words]);
  const travelSay = React.useMemo(() => {
    const stamp = (instant: number): string => new Date(instant).toISOString();
    const times = (segment: TravelSegment): string => (zone && hourFormat ? sayTimes({ end: stamp(segment.to), start: stamp(segment.from) }, zone, hourFormat) : "");
    const label = (segment: TravelSegment): string => sayTrip(segment.seconds ?? 0, segment.meters, durationWords, numberOf);
    // A saved trip's source and age, on the scheduler's clock in the board's format: "By car, from a move, 21 Nov, 14:04".
    const sourceLine = (segment: TravelSegment): string | undefined => {
      if (!segment.source || !zone || !hourFormat) {
        return undefined;
      }
      const at = toDisplayZone(new Date(segment.source.calculatedAt), zone);
      const date = `${formatDayLabel(at, dateNamesFrom(allStrings))}, ${formatClock(at, hourFormat)}`;
      return fill(segment.source.method === "plan" ? words.sbTravelFromPlan : words.sbTravelFromMove, { date });
    };
    return {
      label,
      misfitLabel: (segment: TravelSegment): string => fill(words.sbTravelNoFitShort, { time: sayTravelTime(segment.misfit?.needed ?? segment.seconds ?? 0, durationWords) }),
      noRoad: words.sbTravelNoRoad,
      notOnMap: words.sbTravelNotOnMap,
      notWorkedOut: words.sbTravelNotWorkedOut,
      unreadable: words.sbTravelUnreadable,
      tip: (segment: TravelSegment): string => {
        switch (segment.kind) {
          case "wait":
            return fill(words.sbTravelWait, { length: sayTravelTime((segment.to - segment.from) / 1000, durationWords), times: times(segment) });
          case "notWorkedOut":
            return words.sbTravelNotWorkedOut;
          case "noRoad":
            return words.sbTravelNoRoad;
          case "notOnMap":
            return words.sbTravelNotOnMap;
          case "unreadable":
            return `${words.sbTravelUnreadable}\n${words.sbTravelUnreadableTip}`;
          default: {
            const trip = fill(segment.home ? words.sbTravelHome : segment.first ? words.sbTravelFirst : words.sbTravelTrip, { times: times(segment), travel: label(segment) });
            const lines = [
              ...(segment.stale ? [words.sbTravelStale] : []),
              ...(segment.misfit ? [fill(words.sbTravelNoFit, { free: sayTravelTime(segment.misfit.free, durationWords), needed: sayTravelTime(segment.misfit.needed, durationWords) })] : []),
              trip,
              ...[sourceLine(segment)].filter((one): one is string => one !== undefined),
            ];
            return lines.join("\n");
          }
        }
      },
      toBoard: (instant: number): Date => (zone ? toDisplayZone(new Date(instant), zone) : new Date(instant)),
    };
  }, [allStrings, durationWords, hourFormat, numberOf, words, zone]);
  // ---------------------------------------------------------------- breaks on the board (brief S21, part S21.4)
  // Each row's breaks for the dates read, from the read's `details.breaks`: a fixed break at its times; a floating break
  // at the plan's own moment in review, else at the moment the shared rule derives from the work as drawn (nothing is
  // stored for a planned break), with its window. At Outside working hours Off a run plans no break, and the board
  // draws none (agent call: Off means the hours, and the break with them, are not applied).
  const breakRules = rules?.workingHours;
  const notAvailableRule = rules?.availability;
  const plannedBreaks = React.useMemo(() => {
    const byRow = new Map<string, PlannedBreak[]>();
    for (const one of review?.plan.breaks ?? []) {
      if (one.resource !== undefined) {
        const row = idOf(one.resource);
        byRow.set(row, [...(byRow.get(row) ?? []), { end: Date.parse(one.end), row, start: Date.parse(one.start), ...(one.late ? { late: true as const } : {}) }]);
      }
    }
    return byRow;
  }, [review]);
  // The work the plan in review holds at its actual times (finished work and work under way), by row: a fixed break it
  // runs into is skipped (boardBreaks.ts, skippedBy; Matt 2026-11-24: show a "Break skipped" mark, "yes"). Outside
  // review the board holds no run's start, so it can't tell finished work from other pinned work, and marks none.
  const heldBreakWork = React.useMemo(() => {
    const byRow = new Map<string, HeldStop[]>();
    for (const one of review?.plan.held ?? []) {
      if (one.resource !== undefined) {
        const row = idOf(one.resource);
        byRow.set(row, [...(byRow.get(row) ?? []), { end: Date.parse(one.end), id: idOf(one.work), start: Date.parse(one.start) }]);
      }
    }
    return byRow;
  }, [review]);
  // The rows and days a planner changed from the plan in review (a change dropped, or one the board can't save): there
  // the break is placed again from the work as drawn, not taken from the plan.
  const breakChanged = React.useMemo(() => {
    const days = new Set<string>();
    if (!review || !dayOf) {
      return days;
    }
    for (const change of review.changes) {
      if (!dropped?.has(change.id) && change.cant === undefined) {
        continue;
      }
      if (change.to !== undefined && change.start !== undefined) days.add(`${idOf(change.to)}|${dayOf(Date.parse(change.start))}`);
      const record = records.get(change.id);
      if (change.from !== undefined && record?.start !== undefined) days.add(`${idOf(change.from)}|${dayOf(Date.parse(record.start))}`);
    }
    return days;
  }, [dayOf, dropped, records, review]);
  /** A row's breaks; with a drag, placed again with the dragged work item where it is aimed and the trips drawn then (`segments`). */
  const breaksForRow = React.useCallback(
    (row: string, drag?: RowUnderlayInput["drag"], segments?: readonly TravelSegment[]): RowBreak[] => {
      const details = resourceRows.get(row)?.details;
      if (!details?.breaks || details.breaks.length === 0 || !details.workingHours || breakRules === "off" || !zone || !dayOf) {
        return [];
      }
      const ms = (list: readonly PlacementSpan[] | undefined): { start: number; end: number }[] => (list ?? []).map((span) => ({ end: Date.parse(span.end), start: Date.parse(span.start) }));
      const free = lessOf(ms(details.workingHours), notAvailableRule !== "off" ? ms(details.notAvailable) : []);
      // The row's work as drawn, the dragged work item where it is aimed, and the trips drawn into each stop.
      const own = shownWork.filter((one) => one.resource !== undefined && one.resourceLeftOut !== true && idOf(one.resource) === row && one.start !== undefined && one.end !== undefined && (!drag || idOf(one.id) !== drag.eventId));
      const stops: { id: string; start: number; end: number }[] = own.flatMap((one) => (one.start !== undefined && one.end !== undefined ? [{ end: Date.parse(one.end), id: idOf(one.id), start: Date.parse(one.start) }] : []));
      if (drag && drag.resourceId === row) {
        stops.push({ end: fromDisplayZone(drag.end, zone).getTime(), id: drag.eventId, start: fromDisplayZone(drag.start, zone).getTime() });
      }
      const trips = travelOn ? tripsOf(segments ?? travelSegments.get(row) ?? [], stops) : new Map<string, { travelSeconds?: number; homeSeconds?: number }>();
      const withTrips = stops.map((one): BreakStop => ({ end: one.end, start: one.start, ...trips.get(one.id) }));
      const planned = plannedBreaks.get(row);
      const held = heldBreakWork.get(row);
      return rowBreaks({
        breaks: details.breaks.map((one) => ({ end: Date.parse(one.end), start: Date.parse(one.start), ...(one.minutes === undefined ? {} : { minutes: one.minutes }) })),
        free,
        stops: withTrips,
        ...(planned ? { keeps: (window: { start: number }) => !breakChanged.has(`${row}|${dayOf(window.start)}`), planned } : {}),
        ...(held ? { held } : {}),
      });
    },
    [breakChanged, breakRules, dayOf, heldBreakWork, notAvailableRule, plannedBreaks, resourceRows, shownWork, travelOn, travelSegments, zone],
  );
  const breakRows = React.useMemo(() => new Map([...resourceRows.keys()].map((row) => [row, breaksForRow(row)] as const).filter(([, list]) => list.length > 0)), [breaksForRow, resourceRows]);
  // Drawn in every layout (Matt's standing rule: board work in every view mode): the Timeline's underlay, the Roster
  // grid's day cells and Top-down's columns.
  const breaksOn = breakRows.size > 0;
  /** The name of the work a break was skipped for; the work table's name where its record's name is not held. */
  const skippedWork = React.useCallback((id: string): string => nameOfWork(id) ?? workName ?? "", [nameOfWork, workName]);
  const breakSay = React.useMemo(() => {
    const iso = (instant: number): string => new Date(instant).toISOString();
    const times = (span: { start: number; end: number }): string => (zone && hourFormat ? sayTimes({ end: iso(span.end), start: iso(span.start) }, zone, hourFormat) : "");
    const clock = (instant: number): string => (zone && hourFormat ? formatClock(toDisplayZone(new Date(instant), zone), hourFormat) : "");
    const length = (minutes: number): string => sayLength(minutes, durationWords);
    return {
      tip: (one: RowBreak): string => {
        if (one.kind === "fixed") {
          const at = fill(words.sbBreakTimes, { length: length((one.end - one.start) / 60_000), times: times(one) });
          // A skipped break says so first, then its time, then why.
          return (one.skipped === undefined ? [words.sbBreak, at] : [words.sbBreakSkippedName, at, fill(words.sbBreakSkipped, { work: skippedWork(one.skipped) })]).join("\n");
        }
        if (!one.moment) {
          return [words.sbBreak, fill(words.sbBreakNoRoom, { end: clock(one.window.end), length: length(one.minutes), start: clock(one.window.start) })].join("\n");
        }
        // A late break says so first, then its time, then why: its window is no longer where it can move.
        return [
          one.late ? words.sbBreakLateName : words.sbBreak,
          fill(words.sbBreakTimes, { length: length(one.minutes), times: times(one.moment) }),
          one.late ? fill(words.sbBreakLate, { end: clock(one.window.end) }) : fill(words.sbBreakCanMove, { end: clock(one.window.end), start: clock(one.window.start) }),
        ].join("\n");
      },
      toBoard: (instant: number): Date => (zone ? toDisplayZone(new Date(instant), zone) : new Date(instant)),
    };
  }, [durationWords, hourFormat, skippedWork, words, zone]);
  /** A break as the Roster grid and Top-down mark it: its time, or its window when the day has no room, with its hover lines. */
  const breakSpans = React.useCallback(
    (row: string): { readonly kind: "break" | "breakNoRoom" | "breakSkipped"; readonly start: number; readonly end: number; readonly label: string }[] =>
      (breakRows.get(row) ?? []).map((one) => {
        const at = momentOf(one);
        const span = at ?? (one.kind === "floating" ? one.window : { end: one.end, start: one.start });
        // No moment: a floating break with no room, or a fixed break skipped.
        const kind = at ? ("break" as const) : one.kind === "fixed" ? ("breakSkipped" as const) : ("breakNoRoom" as const);
        return { end: span.end, kind, label: breakSay.tip(one), start: span.start };
      }),
    [breakRows, breakSay],
  );
  // Top-down: each break as a band across its resource's column at its time (the pill turned to the time axis).
  const breakDecorations = React.useMemo<readonly RowDecoration[]>(
    () =>
      layout === "topDown" && zone
        ? [...breakRows.keys()].flatMap((row) => {
            const shown = (start: number, end: number, kind: RowDecoration["kind"], label: string): RowDecoration => ({ end: toDisplayZone(new Date(end), zone), kind, label, resourceId: row, start: toDisplayZone(new Date(start), zone) });
            // A flexible break's window: the bracket down the column's edge, as the Timeline's at the row's foot.
            const windows = (breakRows.get(row) ?? []).flatMap((one) => (one.kind === "floating" && one.moment ? [shown(one.window.start, one.window.end, "breakWindow", breakSay.tip(one))] : []));
            return [...windows, ...breakSpans(row).map((one) => shown(one.start, one.end, one.kind, one.label))];
          })
        : [],
    [breakRows, breakSay, breakSpans, layout, zone],
  );
  // The Roster grid: each break as a strip at the foot of its day cell, where the day's time puts it, with its hover lines.
  const breakDayMarks = React.useCallback(
    (resource: SchedulerResource, day: RosterDay): readonly RosterDayMark[] => {
      if (!zone) {
        return [];
      }
      const from = day.start.getTime();
      const length = day.end.getTime() - from;
      return breakSpans(idOf(resource.id)).flatMap((one): RosterDayMark[] => {
        const start = toDisplayZone(new Date(one.start), zone).getTime();
        const end = toDisplayZone(new Date(one.end), zone).getTime();
        return end > from && start < from + length ? [{ from: (start - from) / length, kind: one.kind, label: one.label, to: (end - from) / length }] : [];
      });
    },
    [breakSpans, zone],
  );
  /*
   * Each resource's own not-available time (leave, training) in the dates shown, drawn at rest in every layout so a
   * planner sees why a drop there is not offered before dragging (Matt 2026-12-06: "Unavailable time is not drawn"):
   * from the details a drop is checked against and by the same rule (notAvailableOf), so the two can't disagree.
   * The package's own word for it, not this board's "Can't take this work" (the drag's shading).
   */
  const notAvailable = React.useMemo<readonly RowDecoration[]>(() => {
    if (!window || !zone) {
      return [];
    }
    // Its tooltip: the word, then when, as the board writes a day's times ("Wed 18 Nov 9am-12pm") or a range of days.
    const dateNames = dateNamesFrom(allStrings);
    const say = (span: { readonly start: string; readonly end: string }): string => {
      const from = toDisplayZone(new Date(span.start), zone);
      const last = toDisplayZone(new Date(new Date(span.end).getTime() - 1), zone);
      const oneDay = hourFormat !== undefined && from.toDateString() === last.toDateString() && !windowDays(from, toDisplayZone(new Date(span.end), zone)).whole;
      return `${allStrings.legendUnavailable}\n${oneDay && hourFormat ? `${formatDayLabel(from, dateNames)} ${sayTimes(span, zone, hourFormat)}` : sayWindow(span)}`;
    };
    return [...resourceRows.values()].flatMap((resource) => notAvailableOf(idOf(resource.id), resource.details, rules, window, zone, say));
  }, [allStrings, hourFormat, resourceRows, rules, sayWindow, window, zone]);
  // The Roster grid's marks of a day cell: its resource's breaks, and its not-available time.
  const dayMarks = React.useCallback(
    (resource: SchedulerResource, day: RosterDay): readonly RosterDayMark[] => [...dayMarksOf(notAvailable, idOf(resource.id), day, allStrings.legendUnavailable), ...breakDayMarks(resource, day)],
    [allStrings.legendUnavailable, breakDayMarks, notAvailable],
  );
  // ---------------------------------------------------------------- the map (brief S17, "The map: design")
  // Matt 2026-11-23: "Yes, build the map"; "Every layout"; "with map off, hide map form UI and no travel on the board":
  // with Plan travel off there is no Map button and no panel. The panel draws the board's own rows, stops and
  // selection; it reads the map file and nothing else.
  const setMapOpen = React.useCallback(
    (open: boolean): void => {
      setMapOpenState(open);
      kept.mapOpen = open;
      viewStore.save({ viewPanelOpen: open });
      if (!open) {
        setMapExpanded(false);
        // Focus goes back to the toolbar's toggle.
        setTimeout(() => mapToggleRef.current?.focus(), 0);
      }
    },
    [kept, viewStore],
  );
  const setMapWidth = React.useCallback(
    (width: number): void => {
      setMapWidthState(width);
      kept.mapWidth = width;
      viewStore.save({ viewPanelWidth: width });
    },
    [kept, viewStore],
  );
  React.useEffect(() => {
    const root = rootRef.current;
    if (!root || typeof ResizeObserver === "undefined") {
      return undefined;
    }
    const measure = (): void => setBoardWidth(root.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);
  const mapShown = travelSetup && mapOpen;
  // The days the board shows, as the keys a row's day is told by, in order; a key as a date on the board's clock and back.
  const keyOfDate = React.useCallback((date: Date): string => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`, []);
  const dateOfKey = React.useCallback((key: string): Date => new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))), []);
  const mapDays = React.useMemo(() => {
    const days: string[] = [];
    if (window) {
      for (const day = new Date(window.start.getFullYear(), window.start.getMonth(), window.start.getDate()); day.getTime() < window.end.getTime(); day.setDate(day.getDate() + 1)) {
        days.push(keyOfDate(day));
      }
    }
    return days;
  }, [keyOfDate, window]);
  // The days with work on a row, as the board draws it (in review, the plan's): where the map's day goes with no day held.
  const mapWorkDays = React.useMemo(() => {
    const days = new Set<string>();
    for (const [row, stops] of travelStops) {
      const dayOfThis = dayOfRow(row);
      for (const stop of stops) {
        days.add(dayOfThis(stop.start));
      }
    }
    // A day with a route comes first (Matt 2026-11-25: "the first day in view that has routes"). Only where no day has
    // one does work with a date and no row count: it waits on its day, and the map draws it there.
    if (days.size === 0 && rows && dayOf) {
      for (const event of rows.unscheduled) {
        const item = workItems.get(event.id) ?? records.get(event.id);
        if (item?.start !== undefined && item.details?.location !== undefined && !leftOutOfTravel(item)) {
          days.add(dayOf(Date.parse(item.start)));
        }
      }
    }
    return days;
  }, [dayOf, dayOfRow, records, rows, travelStops, workItems]);
  const mapDay = dayOf ? mapDayOf(mapDays, dayOf(Date.now()), mapDayHeld, mapWorkDays) : undefined;
  anchorIsToday.current = (day: Date): boolean => dayOf !== undefined && keyOfDate(day) === dayOf(Date.now());
  // Other dates no longer hold the day held: it is let go for good, so coming back to those dates picks the day anew
  // (mapDayOf). Dates that still hold it (a view that moves by a day as the planner scrolls) keep it.
  const mapDaysKey = mapDays.join(",");
  React.useEffect(() => {
    setMapDayHeld((held) => (held !== undefined && !mapDaysKey.split(",").includes(held) ? undefined : held));
  }, [mapDaysKey]);
  // Selecting an item of another day the board shows moves the map to that day.
  const lastSelected = selectedEventIds[selectedEventIds.length - 1];
  React.useEffect(() => {
    const item = mapShown && lastSelected !== undefined ? workItems.get(lastSelected) : undefined;
    if (item?.start === undefined || item.resource === undefined || !resourceRows.has(idOf(item.resource))) {
      return;
    }
    const day = dayOfRow(idOf(item.resource))(Date.parse(item.start));
    if (mapDays.includes(day)) {
      setMapDayHeld(day);
    }
    // Only a change of the selection moves the day, not the same selection drawn again.
  }, [lastSelected, mapShown]);
  /*
   * Review on the map (brief S17, "The map: design", "Review: before and proposed", part M4): each row's day before the
   * run (the records, with their saved trips) and as proposed (the work where the board draws it in review: the plan's
   * own trips on a day the planner keeps as planned, else the saved trips), what left each row and what joined it, and
   * each side's travel for the comparison. The figures are the trips the Timeline draws, never a road line's.
   */
  const mapReviewModel = React.useMemo(() => {
    if (!mapShown || mapDay === undefined || !review || !reviewShifts) {
      return undefined;
    }
    const rowIds = travelRows.map((one) => one.id);
    const routesOf = (stops: ReadonlyMap<string, readonly RouteStop[]>): MapRoute[] => mapRoutes({ day: mapDay, dayOf: dayOfRow, ends: travelEnds, rows: rowIds, stops });
    const before = routesOf(recordStops);
    const proposed = routesOf(travelStops).map((route) => {
      // The row's shifts with items on the map's day (planShiftDays), as the Timeline draws them: a shift is sent with its
      // real start, which for a night cut after midnight lies the day before.
      const dayOfThis = dayOfRow(route.row);
      const shifts = reviewShifts.filter((shift) => shift.resource === route.row && planShiftDays(shift, dayOfThis).includes(mapDay));
      // A row's days the planner keeps as planned are drawn from the plan's own trips, as the Timeline draws them.
      if (shifts.length === 0 || shifts.some((shift) => planShiftDays(shift, dayOfThis).some((day) => changedDays.has(`${route.row}|${day}`)))) {
        return { route, travel: savedDayTravel(route) };
      }
      const stops = travelStops.get(route.row) ?? [];
      const first = shifts.reduce((one, other) => (other.startTime < one.startTime ? other : one));
      return plannedRoute(route, shifts, stops, underWayTrips(travelEnds.get(route.row), stops, travelTable, dayOfThis), travelShifts.get(route.row)?.get(dayOfThis(first.startTime)));
    });
    const moves = movedWork({ before, beforeAt: placesAt(recordStops, dayOfRow), day: mapDay, proposed: proposed.map((one) => one.route), proposedAt: placesAt(travelStops, dayOfRow) });
    return {
      before,
      beforeSides: new Map(before.map((route) => [route.row, { stops: route.stops.length, travel: savedDayTravel(route) }])),
      moves,
      proposed: new Map(proposed.map((one) => [one.route.row, one.route])),
      proposedSides: new Map(proposed.map((one) => [one.route.row, { stops: one.route.stops.length, travel: one.travel }])),
    };
  }, [changedDays, dayOfRow, mapDay, mapShown, recordStops, review, reviewShifts, travelEnds, travelRows, travelShifts, travelStops, travelTable]);
  const mapRoutesShown = React.useMemo<readonly PanelRoute[]>(() => {
    if (!mapShown || mapDay === undefined) {
      return [];
    }
    // A resource with no Colour of its own takes a strong one, picked at random once and held while the form is open.
    const coloured = travelRows.map((one) => ({ id: one.id, ...(resourceRows.get(one.id)?.color === undefined ? {} : { color: resourceRows.get(one.id)?.color }) }));
    const picks = routePicks(coloured, kept.mapPicks, Math.random);
    kept.mapPicks = picks;
    return mapRoutes({ day: mapDay, dayOf: dayOfRow, ends: travelEnds, rows: travelRows.map((one) => one.id), stops: travelStops }).map((drawn) => {
      // In review, the row's day as proposed, with the plan's trips where the plan draws it.
      const route = mapReviewModel?.proposed.get(drawn.row) ?? drawn;
      const name = resourceNames.get(route.row) ?? "";
      const own = resourceRows.get(route.row)?.color;
      return { ...route, color: routeColor({ id: route.row, ...(own === undefined ? {} : { color: own }) }, picks, darkTheme), initials: initialsOf(name), name };
    });
  }, [darkTheme, dayOfRow, kept, mapDay, mapReviewModel, mapShown, resourceNames, resourceRows, travelEnds, travelRows, travelStops]);
  // The side list's work on the map's day: work dated to that day and work with no date. Work dated to another day is
  // not drawn on this day's map (the lead's call 2026-11-23, agent design, not ruled); the foot line counts it.
  const mapOpenWork = React.useMemo<{ readonly drawn: readonly PanelUnscheduled[]; readonly otherDays: readonly string[] }>(() => {
    if (!mapShown || !rows || !dayOf || mapDay === undefined) {
      return { drawn: [], otherDays: [] };
    }
    const dated = new Set(rows.unscheduled.map((event) => event.id));
    const all = [...rows.unscheduled, ...rows.undated].map((event) => {
      const item = workItems.get(event.id) ?? records.get(event.id);
      // Work a run leaves out (not ready, or on no road in the last run) is listed and not drawn, so Fit keeps to the rest.
      const place = leftOutOfTravel(item, noRoadWork?.has(idOf(event.id)) === true) ? undefined : item?.details?.location;
      // A dated item with no row is on the board's own clock, as the side list says its day.
      const start = dated.has(event.id) && item?.start !== undefined ? Date.parse(item.start) : Number.NaN;
      return { id: event.id, ...(place ? { place } : {}), ...(Number.isNaN(start) ? {} : { day: dayOf(start) }) };
    });
    const { drawn, otherDays } = unscheduledOnDay(all, mapDay);
    return { drawn: drawn.map((one) => ({ id: one.id, ...(one.place ? { place: one.place } : {}) })), otherDays: otherDays.map((one) => one.id) };
  }, [dayOf, mapDay, mapShown, noRoadWork, records, rows, workItems]);
  const mapUnscheduled = mapOpenWork.drawn;
  // The route's key after each resource's name while the map is open, and the diamond on the side list's items the map draws: the rows and the list are the map's legend.
  const mapKeys = React.useMemo(() => new Map(mapRoutesShown.map((route) => [route.row, route])), [mapRoutesShown]);
  const mapDiamonds = React.useMemo(() => new Set(mapUnscheduled.filter((one) => one.place).map((one) => one.id)), [mapUnscheduled]);
  const mapCountsShown = React.useMemo(() => mapCounts(mapRoutesShown, mapUnscheduled), [mapRoutesShown, mapUnscheduled]);
  // What the board holds changed: a fitted map fits again.
  const mapRevision = React.useMemo(() => ({}), [data, shownWork]);
  const mapSay = React.useMemo(() => {
    const dateNames = dateNamesFrom(allStrings);
    const times = (stop: MapStop): string => (zone && hourFormat ? sayTimes({ end: new Date(stop.end).toISOString(), start: new Date(stop.start).toISOString() }, zone, hourFormat) : "");
    const stopsOf = (count: number): string => (count === 1 ? words.sbMapFootStop : fill(words.sbMapFootStops, { count: numberOf(count) }));
    // The trip to a stop, in the saved trip's own words, with where it comes from; or its state in the Timeline's words.
    const tripLine = (stop: MapStop): string | undefined => {
      const state = stop.travel;
      switch (state.kind) {
        case "trip":
        case "planned": {
          const from = tripFrom(stop);
          const travel = sayTrip(state.trip.seconds, state.trip.meters, durationWords, numberOf);
          return from.kind === "start" ? fill(words.sbMapTripFromStart, { travel }) : fill(words.sbMapTripFrom, { number: numberOf(from.number), travel });
        }
        case "missing":
          return state.mark === "noRoad" ? words.sbTravelNoRoad : state.mark === "notOnMap" ? words.sbTravelNotOnMap : words.sbTravelNotWorkedOut;
        case "unreadable":
          return words.sbTravelUnreadable;
        default:
          return undefined;
      }
    };
    const lengthOf = (id: string): string | undefined => {
      const minutes = (workItems.get(id) ?? records.get(id))?.durationMinutes;
      return minutes === undefined ? undefined : sayTravelTime(minutes * 60, durationWords);
    };
    const labelOf = (id: string): string => nameOfWork(id) ?? "";
    // A break taken at this stop (brief S21, section 4, the map): a line of the stop's hover and card, never a pin.
    const breakLine = (stop: MapStop, route: PanelRoute): PanelBreakLine | undefined => {
      for (const one of breakRows.get(route.row) ?? []) {
        // A break skipped for the work at this stop: the stop's card and hover say so, quietly (no badge on its disc).
        if (one.kind === "fixed" && one.skipped === stop.id && zone && hourFormat) {
          const work = skippedWork(one.skipped);
          return { keep: work, look: "skipped", text: fill(words.sbBreakSkippedAt, { times: sayTimes({ end: new Date(one.end).toISOString(), start: new Date(one.start).toISOString() }, zone, hourFormat), work }) };
        }
        const at = momentOf(one);
        if (at && stopOfBreak(one, route.stops)?.id === stop.id && zone && hourFormat) {
          const times = sayTimes({ end: new Date(at.end).toISOString(), start: new Date(at.start).toISOString() }, zone, hourFormat);
          // A late break says so, its time and why, as the Timeline's hover does.
          if (one.kind === "floating" && one.late === true) {
            return { look: "late", text: fill(words.sbBreakLateAt, { end: formatClock(toDisplayZone(new Date(one.window.end), zone), hourFormat), times }) };
          }
          return { look: "on", text: fill(words.sbBreakAt, { times }) };
        }
      }
      return undefined;
    };
    // When a work item to schedule is for, in the side list's words: its day and times, else its time window.
    const whenOf = (id: string): string | undefined => {
      const item = workItems.get(id) ?? records.get(id);
      if (!item || !zone || !hourFormat) {
        return undefined;
      }
      if (item.start !== undefined && item.end !== undefined) {
        return `${formatDayLabel(toDisplayZone(new Date(item.start), zone), dateNames)} ${sayTimes({ end: item.end, start: item.start }, zone, hourFormat)}`;
      }
      const from = item.windowStart === undefined ? undefined : detailFormats.moment(item.windowStart);
      const to = item.windowEnd === undefined ? undefined : detailFormats.moment(item.windowEnd);
      return from !== undefined && to !== undefined ? `${from}-${to}` : undefined;
    };
    return {
      card: (id: string, on: { readonly stop: MapStop; readonly route: PanelRoute } | undefined): PanelCard => {
        const item = workItems.get(id) ?? records.get(id);
        const trip = on ? tripLine(on.stop) : undefined;
        const taken = on ? breakLine(on.stop, on.route) : undefined;
        const length = lengthOf(id);
        return {
          ...(taken ? { breakLine: taken } : {}),
          lines: on
            ? [fill(words.sbMapStopOf, { count: numberOf(on.stop.count), number: numberOf(on.stop.number), resource: on.route.name }), times(on.stop), ...(trip === undefined ? [] : [trip])]
            : [words.sbMapToSchedule, ...[length, whenOf(id)].filter((part): part is string => part !== undefined)],
          rows: item ? (detailsWait(item) ?? detailRows({ details: detailsById(id), windowEnd: item.windowEnd, windowStart: item.windowStart }, words, detailFormats, openMap)) : [],
          title: labelOf(id),
        };
      },
      dayLabel: (day: string): string => formatDayLabel(dateOfKey(day), dateNames),
      endTip: (route: PanelRoute, which: "start" | "end" | "both"): Tip => [
        route.travel
          ? fill(words.sbMapTipStartTravel, { resource: route.name, stops: stopsOf(route.stops.length), travel: sayTrip(route.travel.seconds, route.travel.meters, durationWords, numberOf) })
          : fill(words.sbMapTipStart, { resource: route.name, stops: stopsOf(route.stops.length) }),
        which === "both" ? words.sbMapStartEnd : which === "start" ? words.sbMapStart : words.sbMapEnd,
      ],
      // A leg of a route's line: the two places it joins, and the saved trip between them in the Timeline's own words
      // (the Travel time adjustment is in it); never a figure read from the line. A line that could not be cut says its route.
      legTip: (route: PanelRoute, leg: { readonly from: RouteNode; readonly to: RouteNode; readonly whole: boolean }): Tip => {
        if (leg.whole) {
          return [fill(words.sbMapTipStart, { resource: route.name, stops: stopsOf(route.stops.length) })];
        }
        const to = leg.to.kind === "stop" ? leg.to : undefined;
        const from = leg.from.kind === "stop" ? leg.from : undefined;
        const first = to
          ? from
            ? fill(words.sbMapTipLeg, { from: numberOf(from.number), resource: route.name, to: numberOf(to.number) })
            : fill(words.sbMapTipLegStart, { resource: route.name, to: numberOf(to.number) })
          : fill(words.sbMapTipLegEnd, { from: numberOf(from?.number ?? 0), resource: route.name });
        // The trip to a stop is that stop's saved trip; the trip home is the last stop's.
        const held = route.stops.find((stop) => stop.id === (to ?? from)?.id)?.travel;
        const trip = (saved: { readonly seconds: number; readonly meters?: number }): string => sayTrip(saved.seconds, saved.meters, durationWords, numberOf);
        const second =
          held === undefined || held.kind === "none"
            ? undefined
            : held.kind === "unreadable"
              ? words.sbTravelUnreadable
              : held.kind === "missing"
                ? to && held.mark === "noRoad"
                  ? words.sbTravelNoRoad
                  : to && held.mark === "notOnMap"
                    ? words.sbTravelNotOnMap
                    : words.sbTravelNotWorkedOut
                : to
                  ? trip(held.trip)
                  : held.home === undefined || held.home === "missing"
                    ? words.sbTravelNotWorkedOut
                    : trip(held.home);
        return second === undefined ? [first] : [first, second];
      },
      breakAt: (stop: MapStop, route: PanelRoute): "on" | "late" | undefined => {
        const taken = breakLine(stop, route);
        return taken === undefined || taken.look === "skipped" ? undefined : taken.look;
      },
      stopTip: (stop: MapStop, route: PanelRoute): Tip => {
        const first = fill(words.sbMapTipStop, { count: numberOf(stop.count), number: numberOf(stop.number), resource: route.name, times: times(stop), work: labelOf(stop.id) });
        const trip = tripLine(stop);
        // Its second line: the trip to it, then a break taken there.
        const second = [trip, breakLine(stop, route)?.text].filter((part): part is string => part !== undefined).join(" · ");
        return second === "" ? [first] : [first, second];
      },
      unscheduledTip: (id: string): Tip => [[labelOf(id), lengthOf(id), whenOf(id)].filter((part): part is string => part !== undefined && part !== "").join(" · "), words.sbMapToSchedule],
    };
  }, [allStrings, breakRows, dateOfKey, detailFormats, detailsFor, durationWords, hourFormat, nameOfWork, numberOf, openMap, records, tableName, words, workItems, zone]);
  // What the panel draws and says of review: the routes before the run in the same colours, where moved work went or
  // came from in the board's words, and the comparison of the rows asked, said as the Timeline says trips.
  const mapReview = React.useMemo<PanelReview | undefined>(() => {
    if (!mapReviewModel || mapDay === undefined) {
      return undefined;
    }
    const looks = new Map(mapRoutesShown.map((route) => [route.row, route]));
    const before = mapReviewModel.before.flatMap((route): PanelRoute[] => {
      const look = looks.get(route.row);
      return look ? [{ ...route, color: look.color, initials: look.initials, name: look.name }] : [];
    });
    const nameOf = (row: string): string => resourceNames.get(row) ?? unread.name;
    const elsewhere = (at: At, one: string, other: string): string => (at.day === mapDay ? fill(one, { resource: nameOf(at.row) }) : fill(other, { date: mapSay.dayLabel(at.day), resource: nameOf(at.row) }));
    const leaving = new Map([...mapReviewModel.moves.leaving].map(([id, at]) => [id, at === undefined ? words.sbRunUnassigned : elsewhere(at, words.sbMapMovedTo, words.sbMapMovedToDay)]));
    const joining = new Map([...mapReviewModel.moves.joining].map(([id, at]) => [id, at === undefined ? { tagged: false, text: words.sbMarkNewlyAssigned } : { tagged: true, text: elsewhere(at, words.sbMapMovedFrom, words.sbMapMovedFromDay) }]));
    const stopsSaid = (count: number): string => (count === 1 ? words.sbMapFootStop : fill(words.sbMapFootStops, { count: numberOf(count) }));
    // A side with no stops has no travel to say: its stops alone.
    const side = (one: DaySide): string =>
      one.stops === 0 ? stopsSaid(0) : fill(words.sbMapCompareSide, { stops: stopsSaid(one.stops), travel: one.travel.kind === "known" ? sayTrip(one.travel.seconds, one.travel.meters, durationWords, numberOf) : words.sbMapNotWorkedOut });
    return {
      before,
      compare: (rows: readonly string[]): PanelCompare => {
        const compared = compare(rows, mapReviewModel.beforeSides, mapReviewModel.proposedSides);
        const said = compared.saving ? savingSaid(compared.saving) : undefined;
        const time = said ? sayTravelTime(said.seconds, durationWords) : "";
        const distance = said?.meters === undefined ? undefined : sayDistance(said.meters, words, numberOf);
        // No comparison: said with the trip that is not worked out, or how many, so the planner can find it.
        const missing = notWorkedOut(compared.proposed.travel);
        const why =
          compared.before.travel.kind === "unknown"
            ? words.sbMapBeforeUnknown
            : missing?.to !== undefined
              ? fill(words.sbMapNoCompareTrip, { work: nameOfWork(missing.to) ?? unread.label })
              : missing !== undefined && missing.count > 1
                ? fill(words.sbMapNoCompareTrips, { count: numberOf(missing.count) })
                : words.sbMapProposedUnknown;
        const proposedTravel = compared.proposed.travel;
        const result = ((): PanelCompare["result"] => {
          if (compared.before.stops === 0 && compared.proposed.stops > 0 && proposedTravel.kind === "known") {
            // A route that had no stops before the run saves nothing: its travel is new, said in neutral words.
            return { text: fill(words.sbMapNewRoute, { travel: sayTrip(proposedTravel.seconds, proposedTravel.meters, durationWords, numberOf) }), tone: "same" };
          }
          if (!said) {
            return { text: why, tone: "unknown" };
          }
          if (said.kind === "same") {
            return { text: words.sbMapSameTravel, tone: "same" };
          }
          const less = said.kind === "less";
          return { text: distance === undefined ? fill(less ? words.sbMapLessTime : words.sbMapMoreTime, { time }) : fill(less ? words.sbMapLess : words.sbMapMore, { distance, time }), tone: said.kind };
        })();
        return { before: side(compared.before), compared, proposed: side(compared.proposed), result };
      },
      joining,
      leaving,
    };
  }, [durationWords, mapDay, mapReviewModel, mapRoutesShown, mapSay, nameOfWork, numberOf, resourceNames, unread.label, unread.name, words]);
  const selectOnMap = React.useCallback((id: string): void => setSelectedEventIds([id]), []);
  // The map's two asks of Chrona, each with the board's solve session: the map pass and the road lines. Asked by the
  // open panel only (Matt 2026-11-23: "can we limit what can get to the map"; "road lines count nothing").
  const mapRecord = host.recordId;
  const mapPass = React.useMemo<PassAsk>(
    () => (mapRecord === undefined ? () => Promise.resolve({ cause: "failed", detail: "the board is on no scheduler's record", ok: false }) : passAsker(call, mapRecord, browserApi)),
    [call, mapRecord],
  );
  const mapRoads = React.useMemo<LinesAsk>(
    () => (mapRecord === undefined ? () => Promise.resolve({ cause: "refused", detail: "the board is on no scheduler's record", kind: "failed" }) : linesAsker(call, mapRecord, browserApi, browserClock)),
    [call, mapRecord],
  );
  // The board holds the road lines in memory for the open map over its visit: closing the panel and opening it again asks
  // nothing twice. Chrona's server stores each trip's line beside its road time, with the same expiry.
  const mapRoadsNow = React.useRef(mapRoads);
  mapRoadsNow.current = mapRoads;
  const mapLines = React.useMemo(() => new RoadLineReader((routes) => mapRoadsNow.current(routes), browserClock), []);
  React.useEffect(() => () => mapLines.stop(), [mapLines]);
  const mapDragging = dragging !== undefined;
  const resourceTableName = data?.resourceTable;
  const mapDrawn = mapShown && mapDay !== undefined && zone !== undefined;
  // The panel itself, in the surface's slot for it (BoardSlots.map): its size, its selection and its day draw the panel, not the surface.
  const mapNode = React.useMemo<React.ReactNode>(() => {
    if (!mapShown || mapDay === undefined || !zone) {
      return undefined;
    }
    return (
      // Expanded, the map is the board's own dialog over the whole window (MapDialog): the view keeps its place behind it.
        <MapDialog expanded={mapExpanded} label={words.sbMap} lang={host.locale} look={mapLook} onRestore={restoreMap}>
        <MapPanel
          card={mapSay.card}
          counts={mapCountsShown}
          dark={darkTheme}
          dateOf={dateOfKey}
          day={mapDay}
          dayLabel={mapSay.dayLabel}
          days={mapDays}
          dragging={mapDragging}
          endTip={mapSay.endTip}
          expanded={mapExpanded}
          keyOf={keyOfDate}
          legTip={mapSay.legTip}
          pass={mapPass}
          lines={mapLines}
          timeLabel={(instant) => detailFormats.moment(new Date(instant).toISOString())}
          lang={host.locale ? host.locale.slice(0, 2).toLowerCase() : "en"}
          nameOf={(id) => nameOfWork(id) ?? ""}
          onClose={() => setMapOpen(false)}
          onDay={setMapDayHeld}
          {...(resourceTableName ? { onOpenRow: (row: string) => openRecord(resourceTableName, row, "whole") } : {})}
          otherDays={mapOpenWork.otherDays}
          onExpanded={setMapExpanded}
          onNeeds={setMapNeeds}
          fits={mapFits}
          onSelect={selectOnMap}
          onSelectMany={setSelectedEventIds}
          onWidth={setMapWidth}
          outside={travelRead.state.kind === "outside"}
          revision={mapRevision}
          {...(mapReview ? { review: mapReview } : {})}
          routes={mapRoutesShown}
          selected={selectedEventIds}
          stacked={isStacked(boardWidth)}
          breakAt={mapSay.breakAt}
          stopTip={mapSay.stopTip}
          strings={allStrings}
          today={toDisplayZone(new Date(), zone)}
          unscheduled={mapUnscheduled}
          unscheduledTip={mapSay.unscheduledTip}
          weekStartsOn={host.weekStartsOn}
          width={mapWidth}
          words={words}
        />
        </MapDialog>
    );
  }, [mapFits, mapLook, restoreMap, setMapNeeds, allStrings, boardWidth, darkTheme, dateOfKey, host.locale, host.weekStartsOn, keyOfDate, resourceTableName, mapCountsShown, mapDay, mapDays, mapDragging, mapExpanded, mapOpenWork.otherDays, mapPass, mapLines, detailFormats, mapReview, mapRevision, mapRoutesShown, mapSay, mapShown, mapUnscheduled, mapWidth, openRecord, nameOfWork, selectOnMap, selectedEventIds, setMapOpen, setMapWidth, travelRead.state.kind, words, zone]);
  // What the surface reads of the panel beside the view: that there is one, whether it is under the view, and the day it shows.
  const mapStacked = isStacked(boardWidth);
  const mapDayLabel = mapSay.dayLabel;
  const mapManyDays = mapDays.length > 1;
  const mapPanel = React.useMemo<ViewPanel | undefined>(() => {
    if (!mapDrawn || mapDay === undefined) {
      return undefined;
    }
    return {
      node: MAP_SLOT,
      stacked: mapStacked,
      // A board that shows more than one day: its header marks the map's day and takes a click on a day.
      ...(mapManyDays ? { day: { hint: words.sbMapDayHint, label: (day: Date) => fill(words.sbMapDayShow, { date: mapDayLabel(keyOfDate(day)) }), marked: dateOfKey(mapDay), onInView: (day: Date) => setMapDayHeld(keyOfDate(day)), onPick: (day: Date) => setMapDayHeld(keyOfDate(day)) } } : {}),
    };
  }, [dateOfKey, keyOfDate, mapDay, mapDayLabel, mapDrawn, mapManyDays, mapStacked, words.sbMapDayHint, words.sbMapDayShow]);
  // The toolbar's toggle, before Auto Schedule: pressed while the panel is open; absent with Plan travel off.
  const mapToggle = React.useMemo(
    () =>
      travelSetup ? (
        <button aria-pressed={mapOpen} className={mergeClasses("chrona-sched__toolbar-button", styles.mapToggle, mapOpen && styles.mapToggleOn)} data-testid="scheduler-board-map-toggle" onClick={() => setMapOpen(!mapOpen)} ref={mapToggleRef} type="button">
          <Map20Regular aria-hidden="true" />
          {words.sbMap}
        </button>
      ) : null,
    [mapOpen, setMapOpen, styles.mapToggle, styles.mapToggleOn, travelSetup, words.sbMap],
  );

  // The efficiency bar of each row, for the dates drawn, one rule before and after Apply (ui-gate 2026-11-20 item 2):
  // the work as the board draws it (in review where the plan puts it) and the trips and waits drawn (in review the plan's
  // own itinerary times, else the records' saved trips); its unused time against the row's working hours as read.
  const efficiencyOfRow = React.useCallback(
    (row: string) => {
      if (!travelOn || !dayOf || !window || !zone) {
        return undefined;
      }
      const drawnWindow = { end: fromDisplayZone(window.end, zone).getTime(), start: fromDisplayZone(window.start, zone).getTime() };
      const hours = resourceRows.get(row)?.details?.workingHours;
      // The days the row has work on in the dates drawn (workDays): an idle day does not swamp the bar as unused.
      const stops = travelStops.get(row) ?? [];
      const days = workDays(stops, drawnWindow, dayOf);
      const shift = shiftTimeOf(hours, drawnWindow, dayOf, days);
      // Breaks: the gaps of the working hours, and each break the row takes on the days measured (brief S21: the
      // working hours keep the break whole, so a fixed break is no gap; a day with no room for its break counts none).
      const taken = (breakRows.get(row) ?? []).flatMap((one) => {
        const at = momentOf(one);
        return at && at.start >= drawnWindow.start && at.start < drawnWindow.end && (days.size === 0 || days.has(dayOf(at.start))) ? [at] : [];
      });
      return efficiencyOf(recordUse(stops, travelSegments.get(row) ?? [], [...(shift?.gaps ?? []), ...taken], drawnWindow), shift?.seconds);
    },
    [breakRows, dayOf, resourceRows, travelOn, travelSegments, travelStops, window, zone],
  );
  /** A row whose drawn travel holds a trip out of date, not worked out or unreadable: its bar's tooltip says so. */
  const travelIncomplete = React.useCallback(
    (row: string): boolean => (travelSegments.get(row) ?? []).some((one) => one.stale === true || one.kind === "notWorkedOut" || one.kind === "unreadable" || one.kind === "notOnMap" || one.kind === "noRoad"),
    [travelSegments],
  );
  const efficiencySay = React.useMemo(
    () => ({
      line: (part: string, seconds: number, share: number) => fill(words.sbEffPart, { length: sayTravelTime(seconds, durationWords), part, share: shareOf(share) }),
      part: { breaks: words.sbEffBreaks, service: words.sbEffService, travel: words.sbEffTravel, unused: words.sbEffUnused, waiting: words.sbEffWaiting },
      title: words.sbEffTitle,
    }),
    [durationWords, shareOf, words],
  );
  /** The drop's travel check: the trips beside the work item on its new row, from the stored table the board holds (no call). */
  const travelFit: TravelFitSetting | undefined = data?.travelDoesNotFit;
  const travelMisfitOf = React.useCallback(
    (id: string, resourceId: string, start: Date, end: Date) => {
      const item = records.get(id);
      if (!travelSetup || !travelTable || !zone || !item || travelFit === undefined) {
        return undefined;
      }
      const moved: RouteStop = { end: fromDisplayZone(end, zone).getTime(), id, start: fromDisplayZone(start, zone).getTime(), ...(item.details?.location ? { place: item.details.location } : {}) };
      // The first trip of the day from the start location and the trip home are checked against the working day too.
      const ends = travelEnds.get(resourceId);
      const rowDay = dayOfRow(resourceId);
      return travelMisfit(moved, travelStops.get(resourceId) ?? [], travelTable, rowDay, ends, travelShifts.get(resourceId)?.get(rowDay(moved.start)));
    },
    [dayOfRow, records, travelEnds, travelFit, travelSetup, travelShifts, travelStops, travelTable, zone],
  );

  /** A row's segments, drawn again on a drag step from the table held: the row the item leaves and the row it is aimed at. */
  const segmentsForRow = React.useCallback(
    (row: string, drag: RowUnderlayInput["drag"]): { readonly segments: readonly TravelSegment[]; readonly stops: readonly RouteStop[] } => {
      const own = travelStops.get(row) ?? [];
      const drawn = { segments: travelSegments.get(row) ?? [], stops: own };
      // With no table held, a drag draws the trips as saved: the drop works them out.
      if (!drag || !travelTable || !zone) {
        return drawn;
      }
      const leaves = own.some((one) => one.id === drag.eventId);
      const aimedHere = drag.resourceId === row;
      if (!leaves && !aimedHere) {
        return drawn;
      }
      const item = records.get(drag.eventId);
      const stops = own.filter((one) => one.id !== drag.eventId);
      if (aimedHere && item) {
        stops.push({ end: fromDisplayZone(drag.end, zone).getTime(), id: drag.eventId, start: fromDisplayZone(drag.start, zone).getTime(), ...(item.details?.location ? { place: item.details.location } : {}) });
      }
      const ends = travelEnds.get(row) ?? { id: row };
      return { segments: recordRoute(ends, stops, travelTable, dayOfRow(row), travelShifts.get(row)), stops };
    },
    [dayOfRow, records, travelEnds, travelSegments, travelShifts, travelStops, travelTable, zone],
  );
  // The plan's conflicts, by work item and resource, and its work under way, in review.
  const conflictsOf = React.useMemo(() => {
    const work = new Map<string, string[]>();
    const resources = new Map<string, string[]>();
    for (const one of review?.plan.conflicts ?? []) {
      if (one.work !== undefined) work.set(idOf(one.work), [...new Set([...(work.get(idOf(one.work)) ?? []), one.rule])]);
      if (one.resource !== undefined) resources.set(idOf(one.resource), [...new Set([...(resources.get(idOf(one.resource)) ?? []), one.rule])]);
    }
    return { resources, work };
  }, [review]);
  const underWay = React.useMemo(() => new Set((review?.plan.held ?? []).map((one) => idOf(one.work))), [review]);
  // Which marks of work held against a rule the legend explains: in review too (Matt 2026-12-20: "Show it in review,
  // as saved (Recommended)"), without the cards whose own mark stands before it: every branch of shiftMark (below)
  // that answers before the held mark.
  const heldLegend = React.useMemo(
    () =>
      heldLegendOf(
        heldBroken,
        anywaySaid.keys(),
        (id) =>
          reviewChanges?.has(id) === true ||
          conflictsOf.work.has(id) ||
          underWay.has(id) ||
          reviewNoRoad?.work.has(id) === true ||
          reviewNoRoad?.held.has(id) === true ||
          (!reviewing && appliedNoRoad?.held.has(id) === true) ||
          manualShown.get(id)?.state === "saving",
      ),
    [anywaySaid, appliedNoRoad, conflictsOf, heldBroken, manualShown, reviewChanges, reviewNoRoad, reviewing, underWay],
  );
  // ---------------------------------------------------------------- travel saved with a move (brief S17, slice 1)
  /*
   * A drop's travel: the documents of the records the move changes (boardTravelMove.ts, planDrop), each leg from the
   * table held, the legs it lacks from chr_AdapterTravelLookup while the touched rows say "Working out travel…", then
   * the one save with the move. Every outcome saves the drop (Don't allow on a known misfit aside); a trip not worked out
   * is saved empty and the line says why. Update travel fills every stale, missing or unreadable trip in view the same
   * way, in parts.
   */
  // Not connected: known on load from the table read's refused session (useBoardTravel), or as a lookup answered it; no lookup is asked then.
  const [lookupUnconnected, setTravelUnconnected] = React.useState(false);
  const travelUnconnected = lookupUnconnected || travelRead.state.kind === "unconnected";
  const [travelOutcome, setTravelOutcome] = React.useState<{ readonly outcome: TravelOutcome; readonly update: boolean } | undefined>();
  React.useEffect(() => {
    setTravelMarks(new Map());
    setTravelOutcome(undefined);
    setTravelUnconnected(false);
  }, [attempt, host.recordId]);
  const travelFitFor = data?.travelDoesNotFit;
  /**
   * Asks the lookup for the legs (in parts of 150), with its wait: what each leg answered, or the outcome that stopped it.
   * Not connected asks nothing.
   */
  const lookUp = React.useCallback(
    async (legs: readonly TravelLeg[]): Promise<{ readonly answers: Map<string, LegAnswer>; readonly outcome?: TravelOutcome; readonly source?: TravelSource }> => {
      const answers = new Map<string, LegAnswer>();
      if (legs.length === 0) {
        return { answers };
      }
      if (travelUnconnected || !host.recordId) {
        return { answers, outcome: { kind: "noAccount" } };
      }
      if (travelMultiplier === undefined) {
        throw new Error("A lookup is asked before the setup's travel time adjustment is read.");
      }
      const recordId = host.recordId;
      let source: TravelSource | undefined;
      for (const part of partsOf(legs, LOOKUP_MOST_LEGS)) {
        const started = Date.now();
        let timer: ReturnType<typeof setTimeout> | undefined;
        const waited = await Promise.race([
          lookupTravel(call, recordId, part, travelMultiplier).then((asked) => ({ asked, kind: "answered" as const })),
          new Promise<{ readonly kind: "timedOut" }>((resolve) => {
            timer = setTimeout(() => resolve({ kind: "timedOut" }), LOOKUP_TIMEOUT_MS);
          }),
        ]).finally(() => clearTimeout(timer));
        if (waited.kind === "timedOut") {
          console.error(`Chrona Scheduler board: the travel lookup gave no answer within ${LOOKUP_TIMEOUT_MS / 1000} s.`);
          return { answers, outcome: { kind: "unreachable" }, ...(source ? { source } : {}) };
        }
        if (!waited.asked.ok) {
          const outcome = outcomeOf(waited.asked.refusal);
          console.error(`Chrona Scheduler board: the travel lookup was refused (${waited.asked.refusal.code} ${waited.asked.refusal.parameters.apiCode ?? ""}).`, waited.asked.refusal.message);
          if (outcome.kind === "noAccount") {
            setTravelUnconnected(true);
          }
          return { answers, outcome, ...(source ? { source } : {}) };
        }
        console.info(JSON.stringify({ checked: waited.asked.value.checked, event: "board.travel.lookup", legs: part.length, ms: Date.now() - started }));
        for (const [key, answer] of waited.asked.value.answers) {
          answers.set(key, answer);
        }
        source = waited.asked.value.source ?? source;
      }
      return { answers, ...(source ? { source } : {}) };
    },
    [call, host.recordId, travelMultiplier, travelUnconnected],
  );
  /** The table's answer of each leg, else the lookup's; the lookup's pairs join the table held. */
  const answersFor = React.useCallback(
    async (legs: readonly TravelLeg[]): Promise<{ readonly answer: (leg: TravelLeg) => LegAnswer; readonly outcome?: TravelOutcome; readonly lookedUp: boolean; readonly table: TravelTable | undefined }> => {
      const fromTable = new Map(legs.map((leg) => [legKey(leg), tableAnswer(travelTable, leg)]));
      const missing = legs.filter((leg) => fromTable.get(legKey(leg))?.kind === "missing");
      const asked = await lookUp(missing);
      const pairs = missing.flatMap((leg) => {
        const one = asked.answers.get(legKey(leg));
        if (!one || one.kind === "missing" || one.kind === "noPlace") {
          return [];
        }
        const trip: Trip = one.kind === "time" ? { kind: "trip", seconds: one.seconds, ...(one.meters === undefined ? {} : { meters: one.meters }) } : { kind: one.kind };
        return [{ from: leg.fromPlace, to: leg.toPlace, trip }];
      });
      if (pairs.length > 0) {
        setLookedUp((held) => ({ pairs: [...(held.table === readTable ? held.pairs : []), ...pairs], table: readTable, ...(asked.source ? { source: asked.source } : {}) }));
      }
      const table = pairs.length > 0 ? withPairs(travelTable, pairs, asked.source) : travelTable;
      return {
        answer: (leg) => asked.answers.get(legKey(leg)) ?? fromTable.get(legKey(leg)) ?? { kind: "missing" },
        lookedUp: missing.length > 0,
        table,
        ...(asked.outcome ? { outcome: asked.outcome } : {}),
      };
    },
    [lookUp, readTable, travelTable],
  );
  /** The marks of the empty documents a save writes: no road and not on the map stay in sight this session. */
  const markResolved = React.useCallback((resolved: readonly ResolvedTravel[]): void => {
    setTravelMarks((held) => {
      const next = new Map(held);
      for (const one of resolved) {
        if (one.mark === "noRoad" || one.mark === "notOnMap") {
          next.set(one.work, one.mark);
        } else {
          next.delete(one.work);
        }
      }
      return next;
    });
  }, []);
  const travelRowsOf = React.useCallback((resolved: readonly ResolvedTravel[], versionOf: (work: string) => string | undefined): ManualTravel[] => {
    const rows: ManualTravel[] = [];
    for (const one of resolved) {
      const version = versionOf(one.work);
      if (version === undefined) {
        // The read answered no row version: its travel can't be sent, and it keeps what it holds.
        console.error(`Chrona Scheduler board: the travel of ${one.work} wasn't saved; the read answered no row version for it.`);
        continue;
      }
      rows.push({ version, work: one.work, ...(one.document ? { travel: writeTravelDocument(one.document) } : {}) });
    }
    return rows;
  }, []);
  // The drop's travel, as useBoardManual asks it before the save (set here, where the board's travel is known).
  travelAskRef.current = (changes: readonly ManualChange[]): TravelAsk | undefined => {
    if (!travelSetup || !zone) {
      return undefined;
    }
    const moves: TravelMove[] = [];
    for (const change of changes) {
      if (change.resource === undefined && change.clearResource !== true && change.start === undefined) {
        continue;
      }
      const item = records.get(idOf(change.work));
      if (!item) {
        continue;
      }
      if (change.clearResource === true) {
        moves.push({ work: idOf(change.work) });
        continue;
      }
      const row = change.resource !== undefined ? idOf(change.resource) : item.resource === undefined ? undefined : idOf(item.resource);
      const start = change.start ?? item.start;
      const end = change.end ?? item.end;
      if (row === undefined || start === undefined || end === undefined) {
        continue;
      }
      moves.push({ to: { end: Date.parse(end), row, start: Date.parse(start) }, work: idOf(change.work), ...(item.details?.location ? { place: item.details.location } : {}) });
    }
    if (moves.length === 0) {
      return undefined;
    }
    const plan = planDrop({ dayOf: dayOfRow, moves, rows: travelEnds, stops: recordStops });
    const multiplier = travelMultiplier;
    if (plan.writes.length === 0 || multiplier === undefined) {
      return undefined;
    }
    const legs = legsOf(plan.writes);
    const lacking = legs.filter((leg) => tableAnswer(travelTable, leg).kind === "missing");
    const lookupRows = [...new Set(lacking.map((leg) => leg.resource))];
    const versionOf = (work: string): string | undefined => records.get(work)?.version;
    return {
      lookupRows: travelUnconnected ? [] : lookupRows,
      run: async () => {
        const found = await answersFor(legs);
        const resolved = resolveWrites(plan.writes, found.answer, multiplier);
        // Don't allow, on a trip a lookup made known: judged on the drop as on the drag; nothing is saved.
        if (travelFitFor === "block" && found.lookedUp && found.table) {
          // A change whose planner accepted the travel that doesn't fit (Assign anyway) is not judged again.
          const acceptedTravel = new Set(changes.filter((one) => one.accepted?.includes(TRAVEL_DOES_NOT_FIT)).map((one) => idOf(one.work)));
          for (const move of moves) {
            if (!move.to || acceptedTravel.has(move.work)) {
              continue;
            }
            const stop: RouteStop = { end: move.to.end, id: move.work, start: move.to.start, ...(move.place ? { place: move.place } : {}) };
            const rowDay = dayOfRow(move.to.row);
            const misfit = travelMisfit(stop, plan.after.get(move.to.row) ?? [], found.table, rowDay, travelEnds.get(move.to.row), travelShifts.get(move.to.row)?.get(rowDay(stop.start)));
            if (misfit) {
              return { refused: { sentence: `${fill(words.sbTravelNoFit, { free: sayTravelTime(misfit.free, durationWords), needed: sayTravelTime(misfit.needed, durationWords) })}.` }, travel: [] };
            }
          }
        }
        const travel = travelRowsOf(resolved, versionOf);
        return {
          saved: () => {
            markResolved(resolved);
            setTravelOutcome(found.outcome ? { outcome: found.outcome, update: false } : undefined);
          },
          travel,
        };
      },
    };
  };
  // A save with travel: the records take their new versions, places and documents from what was sent and answered, so
  // the next drag sends current versions with no read. An answer without its versions reads the work again.
  applySavedRef.current = (changes: readonly ManualChange[], travel: readonly ManualTravel[], saved: ManualSaved): boolean => {
    if (!saved.versions) {
      return false;
    }
    const versions = new Map(saved.records.map((id, index) => [idOf(id), saved.versions?.[index]]));
    const changed = new Map(changes.map((one) => [idOf(one.work), one]));
    const documents = new Map(travel.map((one) => [idOf(one.work), one.travel]));
    const patch = (item: ReadWork): ReadWork => {
      const id = idOf(item.id);
      const change = changed.get(id);
      if (!change && !documents.has(id) && !versions.has(id)) {
        return item;
      }
      const { resource: _resource, travel: _travel, travelUnreadable: _unreadable, ...rest } = item;
      const resource = change?.clearResource === true ? undefined : (change?.resource ?? item.resource);
      const document = documents.has(id) ? documents.get(id) : item.travel;
      return {
        ...rest,
        ...(resource === undefined ? {} : { resource }),
        ...(change?.start !== undefined && change.end !== undefined ? { end: change.end, start: change.start } : {}),
        ...(change?.pinned === undefined ? {} : { pinned: change.pinned }),
        ...(documents.has(id) ? (document === undefined ? {} : { travel: document }) : item.travelUnreadable ? { travelUnreadable: true as const } : document === undefined ? {} : { travel: document }),
        ...(versions.get(id) === undefined ? {} : { version: versions.get(id) }),
      };
    };
    setData((held) => (held ? { ...held, unscheduled: held.unscheduled.map(patch), work: held.work.map(patch) } : held));
    setTravelSaves((count) => count + 1);
    return true;
  };

  // ---------------------------------------------------------------- Update travel
  const updateBusy = useBusyAction({ label: "updateTravel" as const });
  const runUpdate = updateBusy.run;
  /** The view's stale, missing and unreadable trips (needsUpdate), in the dates drawn, on the rows drawn. */
  const updateNeeded = React.useMemo(() => {
    if (!travelSetup || !window || !zone || review) {
      return [];
    }
    const from = fromDisplayZone(window.start, zone).getTime();
    const to = fromDisplayZone(window.end, zone).getTime();
    return updateWrites({ dayOf: dayOfRow, inView: (stop) => stop.start >= from && stop.start < to, rows: travelEnds, stops: recordStops });
  }, [dayOfRow, recordStops, review, travelEnds, travelSetup, window, zone]);
  const updateTravel = React.useCallback((): void => {
    if (updateNeeded.length === 0 || !host.recordId || travelUnconnected || travelMultiplier === undefined) {
      return;
    }
    const multiplier = travelMultiplier;
    const recordId = host.recordId;
    const writes = updateNeeded;
    void runUpdate(async (_signal, lap) => {
      setTravelOutcome(undefined);
      const found = await answersFor(legsOf(writes));
      lap();
      const resolved = resolveWrites(writes, found.answer, multiplier);
      const rows = travelRowsOf(resolved, (work) => records.get(work)?.version);
      for (const part of partsOf(rows, MOST_TRAVEL_ROWS)) {
        lap();
        const saved = await saveManual(call, recordId, newOperationId(), [], part);
        if (!saved.ok) {
          // A part that fails stops there; what was saved stays saved, and the line says why.
          console.error("Chrona Scheduler board: Update travel stopped; a part wasn't saved.", saved.refusal);
          setTravelOutcome({ outcome: { detail: saved.refusal.message, kind: "notSetUp" }, update: true });
          readRef.current("work");
          return;
        }
        if (!applySavedRef.current([], part, saved.value)) {
          readRef.current("work");
        }
      }
      markResolved(resolved);
      if (found.outcome) {
        setTravelOutcome({ outcome: found.outcome, update: true });
      }
    }).then((outcome) => {
      // No answer within its timeout is Chrona out of reach; an error is shown as what it said, never as a cause nobody saw.
      if (outcome.kind === "timedOut") {
        console.error(`Chrona Scheduler board: Update travel gave no answer within ${outcome.ms / 1000} s.`);
        setTravelOutcome({ outcome: { kind: "unreachable" }, update: true });
        readRef.current("work");
      } else if (outcome.kind === "failed") {
        console.error("Chrona Scheduler board: Update travel failed.", outcome.error);
        setTravelOutcome({ outcome: { detail: outcome.error instanceof Error ? outcome.error.message : String(outcome.error), kind: "notSetUp" }, update: true });
        readRef.current("work");
      }
      return null;
    }).catch((problem: unknown) => console.error("Chrona Scheduler board: Update travel's result was not shown.", problem));
  }, [answersFor, call, host.recordId, markResolved, records, runUpdate, travelMultiplier, travelRowsOf, travelUnconnected, updateNeeded]);

  // The lines over the board: the table that couldn't be read for drags, the outcome of a move's travel, Update travel.
  const travelOutcomeSaid = travelOutcome ? sayTravelOutcome(travelOutcome.outcome, travelOutcome.update, words, numberOf, namesOfRun.resources.table, (instant) => {
    const at = new Date(instant);
    return zone && hourFormat && !Number.isNaN(at.getTime()) ? `${formatDayLabel(toDisplayZone(at, zone), dateNamesFrom(allStrings))}, ${formatClock(toDisplayZone(at, zone), hourFormat)}` : undefined;
  }, placeName) : undefined;
  // The read of the stored travel times refused for places in no region: the work items and resources at those places, by name.
  const readOutside = travelRead.state.kind === "outside" ? travelRead.state.places : undefined;
  const readOutsideNames = React.useMemo(() => {
    if (!readOutside) {
      return undefined;
    }
    const at = (point: MapPoint | undefined): boolean => point !== undefined && readOutside.has(placeKey(point));
    const places: OutsidePlace[] = [
      ...[...records.values()].filter((one) => at(one.details?.location)).map((one) => ({ work: idOf(one.id) })),
      ...(data?.resources ?? []).filter((one) => at(one.startLocation) || at(one.endLocation)).map((one) => ({ resource: idOf(one.id) })),
    ];
    return sayOutsideNames(places, placeName, words, numberOf);
  }, [data, numberOf, placeName, readOutside, records, words]);
  const travelLinks = travelOutcome && (travelOutcome.outcome.kind === "overFree" || travelOutcome.outcome.kind === "payment") && travelOutcome.outcome.portalUrl ? planLinks(travelOutcome.outcome.portalUrl, host.environmentHost) : undefined;
  // Start free trial, Subscribe and Plan and billing need the Chrona Portal's address where the refusal carried none.
  const travelPlanWanted = travelOutcome !== undefined && (travelOutcome.outcome.kind === "overFree" || travelOutcome.outcome.kind === "payment") && travelOutcome.outcome.portalUrl === undefined;
  React.useEffect(() => {
    if (travelPlanWanted) {
      setTravelPlanAsked(true);
    }
  }, [travelPlanWanted]);
  // One bar for one cause (boardTravelCoverage.ts, travelBars). With travel off in the setup, no travel bar shows at all.
  const bars = travelBars({
    drawn: travelOn,
    outcome: travelOutcomeSaid ? travelOutcome?.outcome.kind : undefined,
    read: travelRead.state.kind === "outside" || travelRead.state.kind === "regions" ? travelRead.state.kind : undefined,
    stale: updateNeeded.length > 0,
  });
  // Work left out because its place is outside the regions: a plain notice with the count, the reason and the names.
  const leftOutOutside = React.useMemo(
    () => (travelOn ? sayLeftOutOutside(outsideWork(records.values()).map((one) => ({ id: idOf(one.id) })), nameOfWork, words, namesOfRun, numberOf) : undefined),
    [nameOfWork, namesOfRun, numberOf, records, travelOn, words],
  );
  const travelLine = (
    <React.Fragment>
      {leftOutOutside ? (
        <MessageBar className={styles.notice} data-testid="scheduler-board-left-out-outside" intent="info" layout="multiline" role="status">
          <MessageBarBody>
            {leftOutOutside.sentence}
            {leftOutOutside.detail ? (
              <span className={styles.noticeDetail} data-testid="scheduler-board-left-out-outside-names">
                {leftOutOutside.detail}
              </span>
            ) : null}
          </MessageBarBody>
        </MessageBar>
      ) : null}
      {travelOn && travelRead.state.kind === "outside" ? (
        // Some places lie in no region Chrona has travel for: which, and where Plan travel is switched off.
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-travel-outside" intent="warning" role="status" layout="multiline">
          <MessageBarBody>
            {words.sbTravelReadOutside}
            {readOutsideNames ? (
              <span className={styles.noticeDetail} data-testid="scheduler-board-travel-outside-names">
                {readOutsideNames}
              </span>
            ) : null}
          </MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-travel-settings" onClick={openSettings} size="small">
              {allStrings.schedulerSettings}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {travelOn && travelRead.state.kind === "regions" ? (
        <MessageBar className={styles.notice} data-testid="scheduler-board-travel-regions" intent="warning" role="status">
          <MessageBarBody>{fill(words.sbTravelReadRegions, { regions: sayRegions(travelRead.state.regions, words) })}</MessageBarBody>
        </MessageBar>
      ) : null}
      {travelOn && travelRead.state.kind === "failed" && !travelUnconnected ? (
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-travel-failed" intent="error" role="alert" layout="multiline">
          <MessageBarBody>{words.sbTravelReadFailed}</MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-travel-retry" onClick={travelRead.retry} size="small">
              {allStrings.tryAgain}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {detailsFailed ? (
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-details-failed" intent="error" role="alert" layout="multiline">
          <MessageBarBody>{words.sbCardFailed}</MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-details-retry" onClick={retryDetails} size="small">
              {allStrings.tryAgain}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {travelOn && travelUnconnected && travelOutcome?.outcome.kind !== "noAccount" ? (
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-travel-unconnected" intent="warning" role="status" layout="multiline">
          <MessageBarBody>{words.sbTravelOutNoAccount}</MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-travel-settings" onClick={openSettings} size="small">
              {allStrings.schedulerSettings}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {travelOutcomeSaid && bars.outcome ? (
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-travel-outcome" data-travel-outcome={travelOutcome?.outcome.kind} intent="warning" role="status" layout="multiline">
          <MessageBarBody>
            {travelOutcomeSaid.sentence}
            {travelOutcomeSaid.detail ? (
              <span className={styles.noticeDetail} data-testid="scheduler-board-travel-detail">
                {travelOutcomeSaid.detail}
              </span>
            ) : null}
          </MessageBarBody>
          <MessageBarActions containerAction={<Button appearance="transparent" aria-label={allStrings.close} data-testid="scheduler-board-travel-dismiss" icon={<Dismiss16Regular />} onClick={() => setTravelOutcome(undefined)} size="small" />}>
            {travelOutcomeSaid.action === "update" && updateNeeded.length > 0 ? (
              <Button data-testid="scheduler-board-travel-update" onClick={updateTravel} size="small">
                {words.sbTravelUpdate}
              </Button>
            ) : null}
            {travelOutcomeSaid.action === "settings" ? (
              <Button data-testid="scheduler-board-travel-settings" onClick={openSettings} size="small">
                {allStrings.schedulerSettings}
              </Button>
            ) : null}
            {travelOutcomeSaid.action === "plan" ? <PlanOfferButtons offer={travelOutcomeSaid.offer} plan={travelLinks ? { ...planView, links: travelLinks } : planView} words={words} /> : null}
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {bars.stale ? (
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-travel-stale" intent="warning" role="status" layout="multiline">
          <MessageBarBody>
            {words.sbTravelSomeOld}
            {travelUnconnected ? <span className={styles.noticeDetail}>{words.sbTravelUpdateNoAccount}</span> : null}
          </MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-travel-update" disabled={travelUnconnected || !canEdit || manual.waiting} onClick={updateTravel} size="small">
              {words.sbTravelUpdate}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
    </React.Fragment>
  );

  const resourceTable = data?.resourceTable;
  const menuOpenRecord = host.surfaceStrings.menuOpenRecord ?? defaultSchedulerStrings.menuOpenRecord;
  // A resource's own record opens from its name: a double-click, Enter and its menu.
  const openResource = React.useMemo(
    () => (resourceTable ? (resource: SchedulerResource): void => openRecord(resourceTable, resource.id, "whole") : undefined),
    [openRecord, resourceTable],
  );
  const plans = data !== undefined && data.mode !== "none";
  /*
   * What the surface's slots hold now (BoardSlots), made at each draw of the board: the surface is handed the slots'
   * fixed elements (extension, below), so a state only these read draws them and not the surface.
   */
  const slots: BoardSlots = {
    // Auto Schedule's entry and the Map toggle, in a mode that plans.
    afterIntervals: plans ? (
      <React.Fragment>
        {mapToggle}
        <RunEntry reviewing={reviewing} run={run} strings={allStrings} words={words} />
      </React.Fragment>
    ) : null,
    map: mapNode,
    // The plan in review: its bar under the toolbar, with Drop for the change picked on the board.
    // Once a save is whole, the bar closes and its confirmation stands there for a few seconds.
    notice: !plans ? null : proposal.state ? (
      <ProposalBar inText={inText} nameOf={nameOfWork} names={namesOfRun} number={numberOf} openSettings={openSettings} proposal={proposal} selected={selectedEventIds} strings={allStrings} words={words} />
    ) : applied ? (
      <AppliedNotice close={allStrings.close} onClose={() => setApplied(undefined)} text={sayApplied(applied.count, applied.unassigned, words, namesOfRun, numberOf)} />
    ) : null,
    // In every mode: which work item is dragged, for the rows and the time it can't go to. In a mode that plans, Auto
    // Schedule's dialogs over the window.
    overlays: (
      <React.Fragment>
        <DragWatch onChange={setSessionDragging} />
        {plans ? (
          <RunDialogs
            inText={inText}
            names={namesOfRun}
            number={numberOf}
            onReview={reviewRun}
            openSettings={openSettings}
            placeName={placeName}
            plan={planView}
            run={run}
            sayDay={sayDay}
            sayMoment={detailFormats.moment}
            sayWindow={sayWindow}
            strings={allStrings}
            words={words}
          />
        ) : null}
        {anyway ? (
          <AssignAnywayDialog items={anyway.items} next={data === undefined || data.mode === "none" ? undefined : pinsAnyway ? "pins" : "mayMove"} onCancel={cancelAnyway} onConfirm={confirmAnyway} strings={allStrings} words={words} />
        ) : null}
      </React.Fragment>
    ),
  };
  // A card's rows while its work item's details are not read, as the board answers them now (detailsFailedCount, above).
  const detailsWaitNow = React.useRef(detailsWait);
  detailsWaitNow.current = detailsWait;
  const extension = React.useMemo<BoardExtension>(
    () => ({
      // Auto Schedule, in a mode that plans: its entry in the command area, and its dialogs over the window.
      // The plan in review's bar and a save's confirmation under the toolbar, and the Map and Auto Schedule entries in
      // the toolbar: each a slot of the board's own (slots, above), drawn with what the board holds now.
      ...(plans ? { notice: noticeSlot, toolbar: TOOLBAR_SLOTS } : {}),
      // The map panel beside the view, in every layout. The slot is always given, so the view keeps its place in the tree
      // (and its scroll position) while the panel opens, closes and expands.
      viewPanel: () => mapPanel,
      // In every mode: which work item is dragged, for the rows and the time it can't go to; and the run's dialogs.
      overlays: overlaysSlot,
      // The board's own dialog of a work item stays a view: what a planner changes by hand here is the resource, the
      // time where the mode moves it, and the pin. Everything else is edited on the record's own form.
      shiftDialog: shiftDialogSlot,
      // A change the check blocks comes to the board, which opens Assign anyway for the ones a planner can take
      // (takeChanges); the ones no planner can take carry ChangeVerdict.refused, and the board package refuses them.
      takesBlockedChanges: true,
      // A resource Auto Schedule skips: the mark after its name, in every layout, for the dates the layout draws.
      personMark: (resource: SchedulerResource) => {
        const mark = marks.resources.get(resource.id);
        const noRoad = reviewNoRoad?.resources.has(resource.id) === true;
        const broken = conflictsOf.resources.get(resource.id);
        const key = mapKeys.get(resource.id);
        if (!mark && !noRoad && !broken && !key) {
          return null;
        }
        return (
          <React.Fragment>
            {key ? <RouteKey className={styles.mapRowKey} color={key.color} dark={darkTheme} initials={key.initials} testId="scheduler-board-map-row-key" /> : null}
            {mark ? <ResourceMark said={sayMark(mark, resourceName)} /> : null}
            {noRoad ? <NoRoadMark label={words.sbMarkNoRoadResource} /> : null}
            {broken ? <ConflictMark label={fill(words.sbMarkConflict, { rule: sayRules(broken, words) })} /> : null}
          </React.Fragment>
        );
      },
      // One legend entry whenever a mark is drawn, on a work item or a resource, in every layout: what the marks mean
      // in this mode. No mark, no entry.
      // Under review, an entry for each mark of the plan that is drawn: the dashed card of a proposed change (the
      // board's own swatch of it), and a change that can't be saved.
      legendMarks: [
        // A resource's own not-available time, while any is drawn in the dates shown: the board's swatch of its hatch,
        // first of the marks, so it follows the package's Non-working time: the two background hatches side by side.
        ...(notAvailable.length > 0 ? [{ glyph: <span className="chrona-sched__legend-swatch chrona-sched__decoration--notAvailable" data-testid="scheduler-board-legend-not-available" />, label: allStrings.legendUnavailable }] : []),
        ...(marks.work.size + marks.resources.size > 0 ? [{ glyph: <AttentionGlyph />, label: data?.mode === "none" ? words.sbMarkNotShown : words.sbLegendSkipped, tone: "attention" as const }] : []),
        ...(reviewLegend.proposed ? [{ glyph: layout === "topDown" ? <Sparkle16Regular /> : <span className="chrona-sched__legend-swatch chrona-sched__bar--proposed" />, label: words.sbMarkProposed }] : []),
        ...(reviewLegend.cant ? [{ glyph: <Prohibited16Regular />, label: words.sbMarkCantSave, tone: "attention" as const }] : []),
        // Where no road reaches: one entry for a work item's mark and a resource's, in review, and after Apply while
        // the work keeps its mark.
        ...((reviewNoRoad && reviewNoRoad.work.size + reviewNoRoad.held.size + reviewNoRoad.resources.size > 0) || (!reviewing && appliedNoRoad !== undefined && appliedNoRoad.work.size + appliedNoRoad.held.size > 0) ? [{ glyph: <LocationOff16Regular />, label: words.sbRunNoRoad, tone: "attention" as const }] : []),
        // Saved with a warning has a shape of its own: the triangle means Auto Schedule skips it. A proposed card a rule
        // at Warn marks shares it, and so does work the records hold against a rule at Warn, in review too: one entry,
        // which names the saved change only while no such card carries one.
        ...(reviewLegend.warned || heldLegend.warned
          ? [{ glyph: <CheckmarkCircleWarning16Regular />, label: words.sbMarkWarning, tone: "attention" as const }]
          : // Only for a card that shows that mark: one held against a rule shows its own (below), and one outside
            // the dates read has no card.
            [...manual.warned].some(([id, checks]) => records.has(id) && !anywaySaid.has(id) && !heldBroken.has(id) && cardWarnings(checks).length > 0)
            ? [{ glyph: <CheckmarkCircleWarning16Regular />, label: words.sbMarkSavedWarning, tone: "attention" as const }]
            : []),
        // Work held where your rules don't allow it (Assign anyway, or records that came so): a warning, in the
        // mark's own words, never "Not allowed": a planner was allowed to keep it. In review too, as the records hold it.
        ...(heldLegend.notAllowed
          ? [{ glyph: <AgainstRulesGlyph />, label: words.sbMarkAgainstRules, tone: "attention" as const }]
          : []),
        // Travel drawn on the timeline: a trip, a wait, and the rows' efficiency bar.
        ...(travelSegments.size > 0
          ? [
              { glyph: <TripGlyph />, label: words.sbEffTravel },
              ...([...travelSegments.values()].some((segments) => segments.some((one) => one.stale === true)) ? [{ glyph: <StaleTripGlyph />, label: words.sbTravelStaleLegend, tone: "attention" as const }] : []),
              // A gap no run has worked out, and saved travel that can't be read: each its entry while one is drawn.
              ...([...travelSegments.values()].some((segments) => segments.some((one) => one.kind === "notWorkedOut")) ? [{ glyph: <UnknownTripGlyph />, label: words.sbTravelNotWorkedOut }] : []),
              ...([...travelSegments.values()].some((segments) => segments.some((one) => one.kind === "unreadable")) ? [{ glyph: <UnknownTripGlyph unreadable />, label: words.sbTravelUnreadable, tone: "attention" as const }] : []),
              ...([...travelSegments.values()].some((segments) => segments.some((one) => one.kind === "wait")) ? [{ glyph: <WaitGlyph />, label: words.sbEffWaiting }] : []),
              { glyph: <EfficiencyGlyph dark={darkTheme} />, label: words.sbEffTitle },
            ]
          : []),
        // A break drawn on a row: one entry while any shows (brief S21, section 4).
        ...(breaksOn ? [{ glyph: <BreakGlyph strip={layout === "roster"} />, label: words.sbBreak }] : []),
        // A break skipped for work held at its actual times: its own entry while one shows.
        ...([...breakRows.values()].some((list) => list.some((one) => one.kind === "fixed" && one.skipped !== undefined)) ? [{ glyph: <BreakGlyph skipped strip={layout === "roster"} />, label: words.sbBreakSkippedName }] : []),
        // Work under way in the plan in review: kept in place, with its own glyph.
        ...(underWay.size > 0 ? [{ glyph: <UnderWayGlyph />, label: words.sbLegendUnderWay }] : []),
        // What your rules don't allow: one entry for the plan's broken rules (work under way that itself breaks a rule)
        // and a proposed card at Don't allow, never one rule's name; each mark says its own rule.
        ...((review?.plan.conflicts?.length ?? 0) > 0 || reviewLegend.notAllowed ? [{ glyph: <NotAllowedGlyph />, label: words.sbMarkNotAllowed }] : []),
      ],
      // The credit of the travel times' source, in sight wherever travel shows (travel sources design, "Attribution"):
      // at the legend's end while a plan of a travel setup is in review (its travel rows show on the proposed cards)
      // and wherever a trip is drawn on the timeline.
      ...((review && data?.travel === true) || travelSegments.size > 0 ? { legendNote: <TravelCredit testId="scheduler-board-travel-credit" words={words} /> } : {}),
      // Travel on the timeline: each row's trips behind its bars (again on each drag step, from the table held), and its
      // efficiency bar under its name. Breaks on the timeline: each row's breaks behind its bars, over its travel, placed
      // again on each drag step on the rows the drag touches (brief S21, section 4).
      // The Roster grid: each day cell marks its resource's break (brief S21, section 4).
      // And its not-available time: the whole cell for a whole day, a strip at its foot for part of one.
      ...((breaksOn || notAvailable.length > 0) && layout === "roster" ? { roster: () => ({ dayMarks: dayMarks }) } : {}),
      ...(travelOn || (breaksOn && layout === "timeline")
        ? {
            timeline: () => ({
              ...(travelOn
                ? {
                    rowSummary: (resource: SchedulerResource) => {
                      const efficiency = efficiencyOfRow(resource.id);
                      return efficiency ? <EfficiencyBar dark={darkTheme} efficiency={efficiency} note={travelIncomplete(resource.id) ? words.sbTravelEffSome : undefined} resourceId={resource.id} say={efficiencySay} /> : null;
                    },
                  }
                : {}),
              rowUnderlay: (input: RowUnderlayInput) => {
                const row = input.resource.id;
                const { segments, stops } = travelOn ? segmentsForRow(row, input.drag) : { segments: [], stops: [] };
                const touched = input.drag !== undefined && (input.drag.resourceId === row || shownWork.some((one) => idOf(one.id) === input.drag?.eventId && one.resource !== undefined && idOf(one.resource) === row));
                const breaks = breaksOn && layout === "timeline" ? (touched ? breaksForRow(row, input.drag, travelOn ? segments : undefined) : (breakRows.get(row) ?? [])) : [];
                // Behind the travel (brief S21, section 4); a trip taken after a break is drawn from the break's end.
                return (
                  <React.Fragment>
                    <BreakLayer breaks={breaks} input={input} say={breakSay} />
                    {travelOn ? <TravelLayer input={input} say={travelSay} keepClear={breaks.flatMap((one) => { const at = momentOf(one); return at ? [at] : []; })} segments={breaks.length > 0 ? tripsAfterBreaks(segments, breaks) : segments} stops={stops} /> : null}
                    {/* While a drop's travel is looked up, the rows it touches say so; the other rows stay as they are. */}
                    {travelOn && manual.lookupRows?.includes(row) ? <RowBusy input={input} label={words.sbTravelWorkingOut} /> : null}
                  </React.Fragment>
                );
              },
              ...(travelOn
                ? {
                    // A drag's drop label keeps clear of the trips into and out of its preview, as of the bars (brief S17d
                    // round 2 item 3): with trips on both sides, it goes above or below the preview.
                    previewLabelKeepsClear: (input: RowUnderlayInput) => {
                      const drawnWindow = { end: input.window.end.getTime(), start: input.window.start.getTime() };
                      const place = (from: number, to: number) => segmentPlace({ from: travelSay.toBoard(from).getTime(), to: travelSay.toBoard(to).getTime() }, drawnWindow, (instant) => input.offset(new Date(instant)));
                      return tripsKeepClear(segmentsForRow(input.resource.id, input.drag).segments, place);
                    },
                    // A short item beside a car: its cut title ends in an ellipsis (ui-gate 2026-11-20 item 8).
                    titleEllipsis: true,
                  }
                : {}),
            }),
          }
        : {}),
      // A work item's own rows in its card: why it has no colour, while the board colours by the work item and its
      // colour is no hex colour; then what the setup reads of it (its details).
      hoverEntries: (event: SchedulerUiEvent) => {
        const item = workItems.get(event.id);
        // A proposed placement the board rings carries no mark of its own: its card says what the plan changes.
        const changes = event.review === "proposed" ? placementLines(event.id) : undefined;
        // The trip to a proposed placement from the stop before, as the plan answers it (with travel on).
        const trip = event.review === "proposed" ? review?.plan.placements.find((one) => idOf(one.work) === event.id)?.travel : undefined;
        const rows = [
          ...(changes ? [{ label: words.sbMarkProposed, value: changes.join(", "), wide: true }] : []),
          ...(trip ? [{ label: words.sbCardTravelFrom, value: sayTravel(trip, { ...words, hoverHours: allStrings.hoverHours, hoverHoursMinutes: allStrings.hoverHoursMinutes }, numberOf), wide: true }] : []),
          ...(colorWarned.work.has(event.id) ? [{ label: words.sbc_f_color, value: words.sbColorNotHex }] : []),
          ...(item ? (detailsWaitNow.current(item) ?? detailRows({ details: detailsById(event.id), windowEnd: item.windowEnd, windowStart: item.windowStart }, words, detailFormats, openMap)) : []),
        ];
        return rows.length > 0 ? rows : undefined;
      },
      personMarkOnColumns: true,
      personMenu: (resource: SchedulerResource) => (openResource ? [{ id: "open-record", label: menuOpenRecord, onSelect: () => openResource(resource) }] : []),
      // A marked work item: the glyph on its bar in every layout; in the side list the glyph, its first reason and how
      // many more; every reason in its hover card, under the heading that says why, with what to do. One legend entry
      // for each heading.
      shiftMark: (event: SchedulerUiEvent) => {
        // Under review, a change's own mark stands before any other: it is what the planner is deciding on.
        const changed = proposalMark(event.id);
        if (changed) {
          return changed;
        }
        // In review, a rule the plan breaks on this work item (Matt 2026-11-20: "a locked record that itself breaks a
        // rule shows as a conflict"), in the planner's words; its legend entry is the one "Not allowed by your rules".
        const broken = conflictsOf.work.get(event.id);
        const under = underWay.has(event.id);
        if (broken) {
          const rule = fill(words.sbMarkConflict, { rule: sayRules(broken, words) });
          // Work under way that itself breaks a rule: both glyphs, and the hover says it is under way, then the rule.
          return under
            ? {
                details: { lines: [rule], title: words.sbMarkUnderWay },
                glyph: (
                  <React.Fragment>
                    <UnderWayGlyph />
                    <NotAllowedGlyph />
                  </React.Fragment>
                ),
                inOpenWork: true,
                label: `${words.sbMarkUnderWay}. ${rule}`,
                leads: true,
                legend: words.sbMarkNotAllowed,
                onReview: true,
              }
            : { details: { lines: [sayRules(broken, words)], title: words.sbMarkNotAllowed }, glyph: <NotAllowedGlyph />, inOpenWork: true, label: rule, leads: true, legend: words.sbMarkNotAllowed, onReview: true };
        }
        // In review, work under way at a shift's start: kept in the route at its real times (Matt 2026-11-20). It breaks
        // no rule, so its hover says so in the neutral info box, not the warning one (ui-gate 2026-11-21 item F).
        if (under) {
          return { glyph: <UnderWayGlyph />, label: words.sbMarkUnderWay, leads: true, legend: words.sbLegendUnderWay, note: { glyph: <Info16Regular />, tone: "info" as const }, onReview: true };
        }
        // In review, a work item whose location no road reaches: the run left it unassigned for that.
        if (reviewNoRoad?.work.has(event.id) || (!reviewing && event.resourceId === OPEN_ROW_ID && appliedNoRoad?.work.has(event.id) === true)) {
          return { glyph: <LocationOff16Regular />, inOpenWork: true, label: words.sbMarkNoRoad, leads: true, legend: words.sbRunNoRoad, list: { text: words.sbRunNoRoad }, tone: "attention" as const };
        }
        // Held work whose location no road reaches: it keeps its time, and the run planned no trip to it. In review
        // from the run; after Apply it keeps its reason as the unassigned work does, until the next run starts.
        if (reviewNoRoad?.held.has(event.id) || (!reviewing && event.resourceId !== OPEN_ROW_ID && appliedNoRoad?.held.has(event.id) === true)) {
          return { glyph: <LocationOff16Regular />, label: words.sbMarkNoRoad, leads: true, legend: words.sbRunNoRoad, onReview: true, tone: "attention" as const };
        }
        // A change being saved: the card is at its new place, and says that it is not saved yet.
        if (manualShown.get(event.id)?.state === "saving") {
          return { glyph: <Spinner size="extra-tiny" />, inOpenWork: true, label: words.sbDropSaving, leads: true, list: { muted: true, text: words.sbDropSaving } };
        }
        // A saved change that breaks something that only warns: the server's warnings, on the card. A record that
        // is not ready says so with its own mark and its own reasons (below, and on the resource's name), so that
        // warning adds no second mark.
        // Work that breaks a rule where it is (heldBroken: what Assign anyway saved, and anything else the records
        // hold), with its reasons: the mark a proposed card carries for the same finding, also after a reload, and
        // while a plan is in review, as the saved records hold it (Matt 2026-12-20: "Show it in review, as saved
        // (Recommended)"); a proposed change's own mark stands before it (above). Not while its own change is being
        // saved, or just was: the records the check read are the ones before it.
        const here = manualShown.has(event.id) ? undefined : heldBroken.get(event.id);
        if (here) {
          const reasons = joinedReasons(sayVerdict(here, words, [], dropSay), host.locale);
          // Held against a rule at Don't allow: a warning with its own words and glyph (AgainstRulesGlyph).
          const blocked = here.kind === "block";
          const title = blocked ? words.sbMarkAgainstRules : words.sbMarkWarning;
          const [first] = reasons;
          return {
            details: { lines: reasons, title },
            glyph: blocked ? <AgainstRulesGlyph /> : <CheckmarkCircleWarning16Regular />,
            inOpenWork: true,
            label: `${title}: ${reasons.join(", ")}`,
            leads: true,
            legend: title,
            list: { ...(reasons.length > 1 ? { more: fill(words.sbMarkMore, { count: String(reasons.length - 1) }) } : {}), text: first ?? title },
            tone: "attention" as const,
          };
        }
        // Saved through Assign anyway, before the board has read its work again and judged it: the same mark, with
        // the reasons the dialog showed (anywaySaid holds a work item no longer than that).
        const taken = anywaySaid.get(event.id);
        if (taken) {
          const title = words.sbMarkAgainstRules;
          const [first] = taken;
          return {
            details: { lines: taken, title },
            glyph: <AgainstRulesGlyph />,
            inOpenWork: true,
            label: taken.length > 0 ? `${title}: ${taken.join(", ")}` : title,
            leads: true,
            legend: title,
            list: { ...(taken.length > 1 ? { more: fill(words.sbMarkMore, { count: String(taken.length - 1) }) } : {}), text: first ?? title },
            tone: "attention" as const,
          };
        }
        const warnings = cardWarnings(manual.warned.get(event.id));
        if (warnings.length > 0) {
          // Overtime by its amount, from the card's place and the resource's working hours (ui-gate 2026-11-19).
          const hours = warnings.includes("outside_working_hours") ? placedHours(event) : undefined;
          const lines = warnings.map((check) => (check === "outside_working_hours" && hours ? sayHours(hours, words, dropSay) : sayCheck(check, words)));
          const [first] = lines;
          return {
            details: { lines, title: words.sbMarkSavedWarning },
            glyph: <CheckmarkCircleWarning16Regular />,
            inOpenWork: true,
            label: `${words.sbMarkSavedWarning}: ${lines.join(", ")}`,
            leads: true,
            list: { ...(lines.length > 1 ? { more: fill(words.sbMarkMore, { count: String(lines.length - 1) }) } : {}), text: first ?? words.sbMarkSavedWarning },
            tone: "attention" as const,
          };
        }
        const mark = marks.work.get(event.id);
        // A side list item the map draws carries the map's diamond, while it has no mark of its own to say.
        if (!mark && !marks.leftOut.has(event.id) && mapDiamonds.has(event.id)) {
          return { glyph: <MapDiamondGlyph />, inOpenWork: true, label: words.sbMapOnMap, list: { muted: true, text: words.sbMapOnMap } };
        }
        if (mark) {
          const said = sayMark(mark, workName);
          const [first] = said.lines;
          return {
            details: { closing: said.closing, lines: said.lines, title: said.heading },
            glyph: <AttentionGlyph />,
            inOpenWork: true,
            label: said.label,
            leads: true,
            list: { ...(said.lines.length > 1 ? { more: fill(words.sbMarkMore, { count: String(said.lines.length - 1) }) } : {}), text: first ?? said.heading },
            tone: "attention" as const,
          };
        }
        // Ready, and assigned to a resource the setup's filter leaves out: one muted line says why it is listed. No warning.
        return marks.leftOut.has(event.id) ? { glyph: null, inOpenWork: true, label: leftOutNote, list: { muted: true, text: leftOutNote }, quiet: true } : undefined;
      },
    }),
    [anywaySaid, heldBroken, heldLegend, host.locale, allStrings, appliedNoRoad, breakRows, breakSay, breaksForRow, breaksOn, colorWarned, conflictsOf, darkTheme, data?.mode, data?.travel, dayMarks, detailFormats, detailsById, detailsFailedCount, detailsFor, dropSay, efficiencyOfRow, efficiencySay, layout, leftOutNote, manual.lookupRows, manual.warned, manualShown, mapDiamonds, mapKeys, mapPanel, marks, menuOpenRecord, notAvailable, numberOf, openMap, openResource, placedHours, placementLines, plans, proposalMark, records, resourceName, review, reviewLegend, reviewNoRoad, reviewing, sayMark, segmentsForRow, shownWork, styles.mapRowKey, travelIncomplete, travelOn, travelSay, travelSegments, underWay, words, workItems, workName],
  );

  // ---------------------------------------------------------------- the check of a drop, and the saves
  const boardMode = data?.mode;
  const heldWork = data?.work;
  /**
   * What a drop of a work item on a row at a time is checked from: the records, never the cards being saved. With
   * `together`, the other changes of the same save count as saved (othersWith): the server checks them against each other.
   */
  const dropOf = React.useCallback(
    (id: string, resourceId: string, start: Date | undefined, end: Date | undefined, together?: readonly SavedWith[]): DropInput | undefined => {
      const item = records.get(id);
      if (!item || boardMode === undefined || !zone) {
        return undefined;
      }
      const target = resourceRows.get(resourceId);
      const from = start ? fromDisplayZone(start, zone) : undefined;
      const to = end ? fromDisplayZone(end, zone) : undefined;
      const held = target ? othersOf(heldWork ?? [], target.id, item.id) : [];
      const others = target && together ? othersWith(held, together, target.id, item.id) : held;
      // The break's check counts the trips the row draws that still hold with the work item in place (boardBreaks.ts).
      const row = target ? idOf(target.id) : undefined;
      const placed = from && to ? { end: to.getTime(), start: from.getTime() } : undefined;
      const trips = row !== undefined && travelOn && placed ? tripsOf(travelSegments.get(row) ?? [], travelStops.get(row) ?? []) : undefined;
      // And the trips the drop will send: into the work item, into its new next stop and home, each from the table held.
      const work = idOf(item.id);
      const sent =
        row !== undefined && trips && placed && travelMultiplier !== undefined
          ? dropTrips({ dayOf: dayOfRow(row), ends: travelEnds, multiplier: travelMultiplier, placed, row, stops: recordStops.get(row) ?? [], table: travelTable, work, ...(item.details?.location ? { place: item.details.location } : {}) })
          : undefined;
      const own = sent?.get(work);
      return {
        // The board draws on the scheduler's clock; the check reads instants (F20: converted here, at the host's boundary).
        end: to,
        item,
        mode: boardMode,
        others: trips && placed ? knownTrips(others, trips, placed, (one) => sent?.get(idOf(one))) : others,
        rules,
        saving: manualShown.has(id),
        start: from,
        target,
        ...(own ? { trip: own } : {}),
        worksInUsed,
      };
    },
    [boardMode, dayOfRow, heldWork, manualShown, recordStops, records, resourceRows, rules, travelEnds, travelMultiplier, travelOn, travelSegments, travelStops, travelTable, worksInUsed, zone],
  );
  /**
   * What a drop's "not ready" reason names: the flags the side list shows for the work item and the resource's name
   * shows for the resource (their marks, boardCauses.ts). None when no mark was read for the dates shown.
   */
  const toFixOf = React.useCallback(
    (itemId: string, resourceId: string): readonly string[] => [...(marks.work.get(itemId)?.lines ?? []), ...(marks.resources.get(resourceId)?.lines ?? [])],
    [marks],
  );
  /**
   * Work with no time on the Roster grid is aimed at a day, not a time: the grid checks the day's times in one pass and
   * tells the day's verdict itself (aimAt), so the checks of its times do not write the drag line.
   */
  const aimsAtDay = React.useCallback((event: SchedulerUiEvent): boolean => event.undated === true && layout === "roster", [layout]);
  /**
   * A work item on a row at a time, judged as a drop: the check's verdict, the travel before or after it from the
   * stored table the board holds (brief S17b: by the scheduler's setting a warning or a refusal, with its reason
   * "Travel doesn't fit: 25 min needed, 10 min free"; a stop the board knows no trip for is never refused), every
   * reason, and whether a planner can take a blocked one anyway with the checks that accepts (Assign anyway; Matt
   * 2026-12-10: "workforce let's overrides happend for manual drops which makes sense because of life's full of
   * exceptions we need to allow for that"; boardManual.ts, overridable). Undefined when the board holds no record of
   * the work item, or no clock.
   */
  const judgeDrop = React.useCallback(
    (event: SchedulerUiEvent, proposed: { readonly end: Date; readonly resourceId: string; readonly start: Date }, together?: readonly SavedWith[]) => {
      // A work item with no time has a placeholder for one on the board: the check is told it has none.
      const timed = event.undated !== true;
      const input = dropOf(event.id, proposed.resourceId, timed || boardMode === "dateRange" ? proposed.start : undefined, timed || boardMode === "dateRange" ? proposed.end : undefined, together);
      if (!input) {
        return undefined;
      }
      const verdict = checkDrop(input);
      const ruleReasons = sayVerdict(verdict, words, toFixOf(event.id, proposed.resourceId), dropSay);
      // What no planner can take (a pin, a save in flight, a check that can't be made, what the mode keeps) is not judged for travel.
      const takeable = verdict.kind !== "block" || overridable(verdict);
      const misfit = timed && takeable ? travelMisfitOf(event.id, proposed.resourceId, proposed.start, proposed.end) : undefined;
      const reasons = misfit ? [...ruleReasons, fill(words.sbTravelNoFit, { free: sayTravelTime(misfit.free, durationWords), needed: sayTravelTime(misfit.needed, durationWords) })] : ruleReasons;
      const kind: ChangeVerdict["kind"] = misfit ? (travelFit === "block" ? "block" : verdict.kind === "allow" ? "warn" : verdict.kind) : verdict.kind;
      const anyway = kind === "block" && takeable;
      return { accepted: anyway ? acceptedOf(verdict, misfit !== undefined && travelFit === "block") : [], anyway, kind, reasons, verdict };
    },
    [boardMode, dropOf, dropSay, durationWords, toFixOf, travelFit, travelMisfitOf, words],
  );
  /** The board package asks this for every place a drag is aimed at, and for Reassign and Move to: the verdict, with its reasons. */
  const validateChange = React.useCallback(
    (event: SchedulerUiEvent | undefined, proposed: { readonly end: Date; readonly resourceId: string; readonly start: Date }): ChangeVerdict => {
      const timed = event !== undefined && event.undated !== true;
      if (!event) {
        return { kind: "block", refused: true };
      }
      // The check reads the work item's details, and with travel the places and saved trips of the row it is aimed at:
      // while they are loading, or couldn't be read, the drop is not offered, and the line says which.
      const waits = event ? dropWaits(event.id, proposed.resourceId, travelOn && timed) : undefined;
      if (event && waits) {
        // Loading: the target shows as one that is not checked yet, as while a check waits; the drop is not taken.
        // Not read: refused, with the reason.
        const held: ChangeVerdict = waits === "failed" ? { kind: "block", reason: words.sbCardFailed, retry: retryDetails, unchecked: true } : { kind: "block", pending: true };
        if (draggingRef.current === event.id && !aimsAtDay(event)) {
          const aim = aimStore.get();
          const kind = held.pending ? undefined : held.kind;
          if (!aim || aim.resourceId !== proposed.resourceId || aim.kind !== kind || aim.reason !== held.reason) {
            aimStore.set({ resourceId: proposed.resourceId, ...(kind === undefined ? {} : { kind }), ...(held.reason === undefined ? {} : { reason: held.reason }) });
          }
        }
        return held;
      }
      const judged = judgeDrop(event, proposed);
      if (!judged) {
        return { kind: "block", refused: true };
      }
      const { kind, reasons, verdict } = judged;
      // A block no planner can take is refused by the board package too (ChangeVerdict.refused); one a planner can
      // take says so after its reasons while it is dragged: "… · Drop to assign anyway".
      const refused = kind === "block" && !judged.anyway;
      const line = joinReasons(reasons, words, host.locale);
      // The reasons in one line, and one by one, with what the Roster grid's day check tells a day's reasons from
      // (gridTime.ts dayReasons): whether the time is itself outside, and an overlap without the work's name.
      // A stop for something the check can't read is no verdict on the place or the time: the check was not made.
      const unread = verdict.stop === "workUnread" || verdict.stop === "resourceUnread" || verdict.stop === "noRow" || verdict.stop === "rulesUnread";
      const overlap = overlapInGeneral(verdict, words, dropSay, host.locale);
      const said: ChangeVerdict =
        reasons.length > 0
          ? {
              kind,
              reason: judged.anyway && draggingRef.current === event.id ? fill(words.sbDropReasons, { reason: words.sbAnywayDrop, reasons: line }) : line,
              reasons: joinedReasons(reasons, host.locale),
              ...(refused ? { refused: true as const } : {}),
              // One a planner can take: the board package draws its target as a warning (ChangeVerdict.anyway).
              ...(judged.anyway ? { anyway: true as const } : {}),
              ...(unread ? { unchecked: true as const } : {}),
              ...(isOutsideTime(verdict) ? { outsideTime: true as const } : {}),
              ...(overlap ? { reasonsInGeneral: overlap } : {}),
            }
          : { kind, ...(refused ? { refused: true as const } : {}) };
      // While the work item is dragged, the row it is over and this verdict are what the board's own line says.
      if (event && draggingRef.current === event.id && !aimsAtDay(event)) {
        const held = aimStore.get();
        // A block a planner can take anyway: the line shows a warning, as the target's outline does (DragLine).
        const anyway = judged.anyway ? (true as const) : undefined;
        if (!held || held.resourceId !== proposed.resourceId || held.kind !== said.kind || held.anyway !== anyway || held.reason !== said.reason) {
          aimStore.set({ kind: said.kind, resourceId: proposed.resourceId, ...(anyway ? { anyway } : {}), ...(said.reason === undefined ? {} : { reason: said.reason }) });
        }
      }
      return said;
    },
    [aimStore, aimsAtDay, dropSay, dropWaits, host.locale, judgeDrop, retryDetails, travelOn, words],
  );
  /**
   * The board package tells every change of the place a drag is aimed at, before it asks for a verdict (it asks once
   * the pointer has rested there, and at the drop): the line names the row at once, with no verdict's mark until then.
   * Off every row the line keeps the row it named last.
   */
  const aimAt = React.useCallback((aim: DragAim | undefined): void => {
    if (aim === undefined) {
      return;
    }
    const held = aimStore.get();
    if (aim.verdict && !aim.verdict.pending) {
      // The layout's own verdict of a day (work with no time on the Roster grid).
      const { kind, reason } = aim.verdict;
      if (!held || held.resourceId !== aim.result.resourceId || held.kind !== kind || held.reason !== reason) {
        aimStore.set({ kind, resourceId: aim.result.resourceId, ...(reason === undefined ? {} : { reason }) });
      }
      return;
    }
    if (held && held.resourceId === aim.result.resourceId && held.kind === undefined) {
      // The same row, still not checked: the line says the same.
      return;
    }
    aimStore.set({ resourceId: aim.result.resourceId });
  }, [aimStore]);
  /** One change the board package reports, as the save takes it: what differs from the record. Undefined when the record is not held. */
  const askOf = React.useCallback(
    (event: SchedulerUiEvent, to: ChangeTo): ManualAsk | undefined => {
      const item = records.get(event.id);
      return item ? { item, to } : undefined;
    },
    [records],
  );
  const saveAsks = React.useCallback((asks: readonly (ManualAsk | undefined)[]): void => {
    const known = asks.filter((one): one is ManualAsk => one !== undefined);
    if (known.length > 0) {
      manualRef.current.save(known);
    }
  }, []);
  /** A drop, Reassign or Move to, as the board package reports it once its check allowed it: the row, and the time where the mode moves it. */
  const placedAsk = React.useCallback(
    (change: TimelineChange): ManualAsk | undefined => {
      const event = change.event;
      if (!event || !zone || boardMode === undefined) {
        return undefined;
      }
      // Work with no resource is not a row: a result on it is an Unschedule.
      if (change.result.resourceId === OPEN_ROW_ID) {
        return askOf(event, { clear: true });
      }
      const timed = movesOf(boardMode) === "rowAndStart";
      return askOf(event, { resource: change.result.resourceId, ...(timed ? { end: fromDisplayZone(change.result.end, zone), start: fromDisplayZone(change.result.start, zone) } : {}) });
    },
    [askOf, boardMode, zone],
  );
  // The work items of one Unschedule on a selection arrive one after the other in the same turn: they are saved together.
  const unscheduling = React.useRef<SchedulerUiEvent[]>([]);
  const unschedule = React.useCallback(
    (event: SchedulerUiEvent): void => {
      unscheduling.current.push(event);
      if (unscheduling.current.length === 1) {
        void Promise.resolve().then(() => {
          const events = unscheduling.current;
          unscheduling.current = [];
          saveAsks(events.map((one) => askOf(one, { clear: true })));
          return null;
        });
      }
    },
    [askOf, saveAsks],
  );

  /*
   * While a work item is dragged: the rows it can't go on are shaded for the dates shown, each with its reason (an
   * excluded resource, a territory the resource doesn't work in, something a check reads that can't be read); in a
   * mode that moves the row only, also the rows its own time breaks a rule set to Don't allow on. In Date range the
   * time outside its time window is shaded on every row. A drop there is not offered: the preview says why. A row the
   * planner can take anyway (Assign anyway) is shaded in the warning tone the drop's target shows there, and the
   * legend names it in the mark's words (boardManual.ts, rowShadeOf).
   */
  const dragDecorations = React.useMemo<readonly RowDecoration[]>(() => {
    const item = dragging === undefined ? undefined : records.get(dragging);
    if (!item || !canEdit || !window || !zone || boardMode === undefined) {
      return [];
    }
    // No row is shaded from details that are not read: the rows are judged once the dragged work item's details are there.
    if (boardMode !== "none" && item.detailed !== true) {
      return [];
    }
    const shaded: RowDecoration[] = [];
    const rowOnly = movesOf(boardMode) === "row";
    for (const resource of resourceRows.values()) {
      const id = idOf(resource.id);
      const input = dropOf(idOf(item.id), id, undefined, undefined);
      if (!input) {
        continue;
      }
      // Its own row is where it is: nothing is said of it.
      if (item.resource !== undefined && idOf(item.resource) === id) {
        continue;
      }
      const verdict = rowOnly && item.start !== undefined ? checkDrop(input) : checkRow(input);
      const shade = rowShadeOf(verdict);
      if (shade) {
        shaded.push({ end: window.end, kind: shade, label: joinReasons(sayVerdict(verdict, words, toFixOf(idOf(item.id), id), dropSay), words, host.locale), resourceId: id, start: window.start });
      }
    }
    if (!rowOnly) {
      const from = item.windowStart === undefined ? undefined : toDisplayZone(new Date(item.windowStart), zone);
      const to = item.windowEnd === undefined ? undefined : toDisplayZone(new Date(item.windowEnd), zone);
      if (from && from.getTime() > window.start.getTime()) {
        shaded.push({ end: new Date(Math.min(from.getTime(), window.end.getTime())), kind: "unavailable", label: words.sbDropOutsideWindow, start: window.start });
      }
      if (to && to.getTime() < window.end.getTime()) {
        shaded.push({ end: window.end, kind: "unavailable", label: words.sbDropOutsideWindow, start: new Date(Math.max(to.getTime(), window.start.getTime())) });
      }
    }
    return shaded;
  }, [boardMode, canEdit, dragging, dropOf, dropSay, host.locale, records, resourceRows, toFixOf, window, words, zone]);

  const theme = React.useMemo(() => fluentThemeToSchedulerTheme(host.tokenTheme as FluentV9Tokens | undefined), [host.tokenTheme]);
  // The board's theme variables for its settings dialog, which opens outside the board package's own tree.
  const settingsLook = React.useMemo<React.CSSProperties | undefined>(() => (theme ? { ...themeToCssVariables(theme), colorScheme: colorSchemeOf(theme.background) } : undefined), [theme]);

  // The scheduler's working hours and weekends, as the board package shades them: the hours outside the working day,
  // and Saturday and Sunday when the scheduler does not show weekends.
  const settings = data?.board;
  const decorations = React.useMemo(
    () => (settings && window ? buildNonWorkingDecorations(window, { endHour: settings.workingEnd / 60, startHour: settings.workingStart / 60 }, !settings.showWeekends) : undefined),
    [settings, window],
  );

  /*
   * While a work item is dragged: each resource shades its own non-working time from the working hours its drop is
   * checked against, not the scheduler's working day, so a planner sees where overtime would begin. A resource whose
   * setup reads no working hours shades none.
   */
  const rowHours = React.useMemo<readonly RowDecoration[] | undefined>(() => {
    if (dragging === undefined || !canEdit || !window || !zone) {
      return undefined;
    }
    const shaded: RowDecoration[] = [];
    for (const resource of resourceRows.values()) {
      const hours = resource.details?.workingHours;
      if (hours) {
        shaded.push(...nonWorkingOf(idOf(resource.id), hours, window, zone, allStrings.legendNonWorking));
      }
    }
    return shaded;
  }, [allStrings.legendNonWorking, canEdit, dragging, resourceRows, window, zone]);
  const dragShading = React.useMemo(() => (rowHours ? [...rowHours, ...notAvailable, ...dragDecorations] : undefined), [dragDecorations, notAvailable, rowHours]);
  /*
   * While work is dragged over rows it can be taken on anyway: their shade in the legend, in the mark's words (the red
   * hatch keeps "Can't take this work"). One entry says the words: where a card's mark of the same finding is in the
   * legend, the shade's swatch joins its glyph there (ui-gate 2026-12-10, P2: never the same words twice); else the
   * swatch has the entry, first among the board's own, next to the shadings the board package names. Only where rows
   * are shaded (the Timeline and Top-down): the Roster shades none.
   */
  const dragTakeable = layout !== "roster" && dragDecorations.some((one) => one.kind === "againstRules");
  const shownExtension = React.useMemo<BoardExtension>(() => {
    if (!dragTakeable) {
      return extension;
    }
    const swatch = <span className="chrona-sched__legend-swatch chrona-sched__decoration--againstRules" data-testid="scheduler-board-legend-drag-anyway" />;
    const marks = extension.legendMarks ?? [];
    const said = marks.some((one) => one.label === words.sbMarkAgainstRules);
    return {
      ...extension,
      legendMarks: said
        ? marks.map((one) =>
            one.label === words.sbMarkAgainstRules
              ? {
                  ...one,
                  glyph: (
                    <span style={{ alignItems: "center", columnGap: tokens.spacingHorizontalXS, display: "inline-flex" }}>
                      {swatch}
                      {one.glyph}
                    </span>
                  ),
                }
              : one,
          )
        : [{ glyph: swatch, label: words.sbMarkAgainstRules }, ...marks],
    };
  }, [dragTakeable, extension, words.sbMarkAgainstRules]);
  // At rest: the scheduler's working day, and each resource's own not-available time over it.
  const restDecorations = React.useMemo(() => (notAvailable.length > 0 ? [...(decorations ?? []), ...notAvailable] : decorations), [decorations, notAvailable]);

  // The line while a work item is dragged: its label and its time on the scheduler's clock, then the row it is over.
  const dragLine = React.useMemo(() => {
    const item = dragging === undefined || !canEdit ? undefined : records.get(dragging);
    if (!item || boardMode === undefined) {
      return undefined;
    }
    // In Date range, work with no resource has no time: its record's old start and end are read for the length alone
    // (boardMap.ts), and the drop gives it a time. The line never shows a time the drop will not use.
    const timeless = boardMode === "dateRange" && item.resource === undefined;
    const from = timeless || item.start === undefined ? undefined : detailFormats.moment(item.start);
    const to = timeless || item.end === undefined || !zone || !hourFormat ? undefined : formatClock(toDisplayZone(new Date(item.end), zone), hourFormat);
    return {
      // Over no row yet: what a drag changes here, in a mode that moves the row only.
      hint: movesOf(boardMode) === "row" ? words.sbDropKeepsTime : undefined,
      label: item.label ?? words.sbLabelUnread,
      // Its day and times, compact as every time range on the board (Matt 2026-11-20, "compact is better"), joined by
      // the no-break hyphen: the line does not break inside the range.
      when: from !== undefined && to !== undefined ? `${from}‑${to}` : undefined,
    };
  }, [allStrings, boardMode, canEdit, detailFormats, dragging, hourFormat, records, words, zone]);

  // A manual change that was not saved, in the planner's words (boardManual.ts): the record by its label, the rule and what to do.
  const manualNotice = manual.notice;
  const manualSaid = React.useMemo(() => {
    if (!manualNotice) {
      return undefined;
    }
    const labelOf = (id: string): string | undefined => records.get(idOf(id))?.label;
    // The notice reads as sentences: what was not saved, then why and what to do.
    const ended = (text: string | undefined): string | undefined => (text === undefined || /[.!?\u2026]$/.test(text.trim()) ? text : `${text.trim()}.`);
    const notSaved = (ids: readonly string[]): string => {
      const [first] = ids;
      const label = ids.length === 1 && first !== undefined ? labelOf(first) : undefined;
      if (ids.length > 1) {
        return fill(words.sbManualNotSavedMany, { count: numberOf(ids.length) });
      }
      return label === undefined ? fill(words.sbManualNotSavedOne, { record: namesOfRun.workItem.table }) : fill(words.sbManualNotSaved, { name: label });
    };
    switch (manualNotice.kind) {
      case "wait": {
        const [first] = manualNotice.sent;
        return { intent: "info" as const, kind: "wait", sentence: fill(words.sbManualWait, { name: (first === undefined ? undefined : labelOf(first)) ?? namesOfRun.workItem.table }), title: ended(notSaved(manualNotice.sent)) };
      }
      case "travelNoFit":
        // A looked-up trip that doesn't fit under Don't allow: today's refusal sentence, nothing saved.
        return { intent: "error" as const, kind: "travelNoFit", sentence: manualNotice.sentence, title: ended(notSaved(manualNotice.sent)) };
      case "tooMany":
        return { intent: "error" as const, kind: "tooMany", sentence: fill(words.sbManualTooMany, { most: numberOf(MOST_CHANGES) }), title: ended(fill(words.sbManualNotSavedMany, { count: numberOf(manualNotice.count) })) };
      case "noVersion":
        // The read answered no row version for it: the board reads again; nothing was sent.
        return { intent: "error" as const, kind: "noVersion", sentence: words.sbSaveTryMoment, title: ended(notSaved(manualNotice.sent)) };
      default: {
        const said = sayManualRefusal(manualNotice.refusal, manualNotice.sent, words, namesOfRun, labelOf, numberOf);
        // A result that is not known is said as that, never as "wasn't saved".
        const unknown = manualNotice.kind === "unknown";
        // A call with no answer whose receipt says nothing was written: not saved, which is known, so it is not said as unknown.
        const unwritten = !unknown && said.kind === "unknown";
        return {
          action: unknown ? ("checkResult" as const) : said.action === "checkResult" ? undefined : said.action,
          detail: said.detail ?? said.platform,
          intent: "error" as const,
          kind: unknown ? "unknown" : unwritten ? "other" : said.kind,
          sentence: unknown ? words.sbSaveUnknown : unwritten ? words.sbSaveTryMoment : [ended(said.sentence), said.todo].filter((part): part is string => part !== undefined).join(" "),
          // A result that is not known is never told as a failure: the record may not be saved.
          title: ended(unknown ? sayUnknownTitle(manualNotice.sent, words, namesOfRun, labelOf, numberOf) : said.title),
        };
      }
    }
  }, [manualNotice, namesOfRun, numberOf, records, words]);

  // ---------------------------------------------------------------- the result at the card
  const resultKey = React.useRef(0);
  /*
   * A save the server confirmed, at its card: what it did, in the planner's words ("WO-1005 saved to Ben, Tue 17 Nov,
   * 10:00"), then each warning the server answered for it. Several changes at once say how many, at the first card.
   */
  savedRef.current = (changes, saved): void => {
    const [first] = changes;
    if (!first) {
      return;
    }
    const id = idOf(first.work);
    const item = records.get(id);
    const name = item?.label ?? namesOfRun.workItem.Table;
    const start = first.start ?? item?.start;
    const when = start === undefined ? undefined : detailFormats.moment(start);
    const resourceId = first.clearResource === true ? undefined : first.resource !== undefined ? idOf(first.resource) : item?.resource === undefined ? undefined : idOf(item.resource);
    // A move says where the work item now is, also on its own row; only a pin or an unpin says so (saySaved).
    const said = saySaved(changes, { name, resource: (resourceId === undefined ? undefined : resourceNames.get(resourceId)) ?? namesOfRun.resources.Table, ...(when === undefined ? {} : { when }) }, words, numberOf);
    if (!said) {
      return;
    }
    // Saved through Assign anyway: the notice says so in the mark's words, with the reasons the dialog showed (one
    // change), and the server's warnings for the checks its planner accepted are not said a second time.
    const accepted: readonly string[] = changes.length === 1 ? (first.accepted ?? []) : [];
    const against = changes.some((one) => (one.accepted?.length ?? 0) > 0);
    const asked = askedReasons(changes, anywayAsked.current.get(id));
    // What pins at Warn among them (Not available, no room for the break) was listed by the dialog with what it
    // accepted: not said a second time either.
    const warnings = accepted.length > 0 ? saved.warnings.filter((one) => !accepted.includes(one.check) && !PINS_AT_WARN.some((check) => check === one.check)) : saved.warnings;
    // The warnings the server answered for these changes: "not ready" by the flags the side list shows.
    const checks = changes.length === 1 ? sayWarnings(warnings, first.work, words).length : 0;
    const reasons =
      checks > 0
        ? sayVerdict(savedVerdict(warnings, first.work, rules, resourceId === undefined ? undefined : resourceRows.get(resourceId)?.details?.workingHours), words, toFixOf(id, resourceId ?? ""), dropSay)
        : [];
    // A save of several changes says how many of them were saved with a warning (sayWarnedMany).
    const many = sayWarnedMany(changes, warnings, words, numberOf);
    // What was saved, where and when on the first line; the reasons on the line below.
    const line = many ?? joinReasons([...new Set([...asked, ...reasons])], words, host.locale);
    // A drop onto Not available time at Warn, or one that leaves the break no room at Outside working hours: Warn
    // (Matt 2026-12-11: "Pin it too"), saved with no dialog: what the next Auto Schedule does with it, in the
    // dialog's own words where they say the same. Pinned by the save (pinsAtWarn), or maybe moved where the setup maps
    // no Pinned field; nothing in a scheduler planned by hand, which has no run.
    // A save of several changes says how many of them it pinned (sayWarnPin).
    const next = data === undefined ? undefined : sayWarnPin(changes, warnings, { pins: data.pins, plans: data.mode !== "none" }, words, numberOf);
    const warned = line === "" ? next : next === undefined ? line : fill(words.sbDropReasons, { reason: next, reasons: line });
    const sentence = against ? (line === "" ? words.sbMarkAgainstRules : fill(words.sbDropReasons, { reason: line, reasons: words.sbMarkAgainstRules })) : warned;
    // The cards' marks until the board reads its work again: a work item moved without Assign anyway loses its own.
    const takenNow = changes.filter((one) => (one.accepted?.length ?? 0) > 0).map((one) => [idOf(one.work), anywayAsked.current.get(idOf(one.work)) ?? []] as const);
    const movedPlain = changes.filter((one) => movesItem(one) && (one.accepted?.length ?? 0) === 0).map((one) => idOf(one.work));
    setAnywaySaid((before) => (takenNow.length === 0 && !movedPlain.some((one) => before.has(one)) ? before : new Map([...[...before].filter(([one]) => !movedPlain.includes(one)), ...takenNow])));
    resultKey.current += 1;
    setResult({
      id,
      key: resultKey.current,
      ...(resourceId === undefined ? {} : { resourceId }),
      ...(sentence === undefined ? {} : { sentence }),
      text: said.text,
      timed: said.timed,
      tone: savedTone(against, reasons.length + (many === undefined ? 0 : 1), changes.length, next),
      ...(against ? { against: true as const } : {}),
    });
  };
  // A save that was not made, or whose result is not known, at its card: the notice's title and sentence.
  React.useEffect(() => {
    if (!manualNotice || !manualSaid || manualNotice.kind === "tooMany") {
      return;
    }
    const [first] = manualNotice.sent;
    if (first === undefined) {
      return;
    }
    const item = records.get(idOf(first));
    resultKey.current += 1;
    setResult({
      id: idOf(first),
      key: resultKey.current,
      ...(item?.resource === undefined ? {} : { resourceId: idOf(item.resource) }),
      ...(manualSaid.sentence ? { sentence: manualSaid.sentence } : {}),
      text: manualSaid.title ?? "",
      timed: manualSaid.title ?? "",
      tone: manualNotice.kind === "unknown" || manualNotice.kind === "wait" ? "info" : "error",
    });
    // A notice is said once at the card, when it comes: the records read again after it do not say it again.
  }, [manualNotice]);
  // The result stays a few seconds: longer for what did not go as asked. A drag starting puts it away.
  React.useEffect(() => {
    if (!result) {
      return undefined;
    }
    const timer = setTimeout(() => setResult((now) => (now?.key === result.key ? undefined : now)), result.tone === "success" ? RESULT_MS : RESULT_PROBLEM_MS);
    return () => clearTimeout(timer);
  }, [result]);
  React.useEffect(() => {
    if (dragging !== undefined) {
      setResult(undefined);
    }
  }, [dragging]);

  /*
   * The result beside its card while the board moves under it (a scroll, a read again): the card when it is in view,
   * else its row's edge on the side the card lies (in Top-down, its column's), with the time; the top of the layout
   * when neither is drawn.
   */
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!result || !root) {
      return undefined;
    }
    let frame = 0;
    const place = (): void => {
      const element = resultRef.current;
      if (element) {
        const area = layoutArea(root);
        const card = cardElement(root, result.id);
        const listed = card?.closest(".chrona-sched__unscheduled-wrap");
        const cardArea = listed instanceof HTMLElement ? listed.getBoundingClientRect() : area;
        const box = card?.getBoundingClientRect();
        const inView = box !== undefined && box.right > cardArea.left && box.left < cardArea.right && box.bottom > cardArea.top && box.top < cardArea.bottom;
        const text = element.querySelector<HTMLElement>("[data-result-text]");
        const said = inView ? result.text : result.timed;
        if (text && text.textContent !== said) {
          text.textContent = said;
        }
        putData(element, "resultAnchor", inView ? "card" : "row");
        const columns = layoutRef.current === "topDown";
        if (inView && box) {
          if (listed instanceof HTMLElement) {
            // A card in the side list: its result reaches over the layout, before the list, level with the card.
            placeBeside(element, root, { bottom: area.bottom, left: area.left, right: Math.max(area.right, cardArea.right), top: area.top }, box, ["before", "below", "above"]);
          } else {
            // After the card, else below, above or before it: whichever has room, never over it.
            placeBeside(element, root, area, box, ["after", "below", "above", "before"]);
          }
        } else {
          const lane = result.resourceId === undefined ? null : rowElement(root, result.resourceId);
          const laneBox = lane?.getBoundingClientRect();
          if (columns && laneBox) {
            // Top-down: the column's edge the card lies beyond, under its name or at the bottom of the hours in view.
            const later = box !== undefined && box.top >= area.bottom;
            const edge = later ? area.bottom : laneBox.bottom;
            placeBeside(element, root, area, { bottom: edge, left: laneBox.left, right: laneBox.right, top: edge }, [later ? "above" : "below"]);
          } else {
            // The row's edge, beside the resources' names; level with the row (the layout's top when no row is drawn).
            const middle = laneBox ? within((laneBox.top + laneBox.bottom - element.offsetHeight) / 2, area.top, area.bottom) : area.top;
            // The edge of the row the card lies beyond: its right edge when the card is later than the hours in view.
            const edge = box !== undefined && box.left >= area.right ? area.right : area.left;
            placeBeside(element, root, area, { bottom: middle - LINE_GAP, left: edge, right: edge, top: middle - LINE_GAP }, ["below"]);
          }
        }
      }
      frame = requestAnimationFrame(place);
    };
    place();
    return () => {
      cancelAnimationFrame(frame);
      if (resultRef.current) {
        resultRef.current.style.visibility = "hidden";
      }
    };
  }, [result]);

  /*
   * A chip dragged in the Roster layout: the board package's roster moves its chips with a drag of its own, which the
   * drag session (DragWatch) does not carry. The board follows it as the roster does: a chip pressed in the roster, then
   * the pointer moved past the roster's own 3 px while the roster says it holds a drag (its dragging class). The pointer
   * coming up or Escape ends it, as they end the roster's. The roster asks validateChange of the cell under the
   * pointer, so the line says the row and its verdict as it does in the other layouts.
   */
  React.useEffect(() => {
    const root = rootRef.current;
    const view = root?.ownerDocument;
    if (!root || !view || layout !== "roster" || !canEdit) {
      return undefined;
    }
    let pressed: { readonly id: string; readonly x: number; readonly y: number } | undefined;
    const down = (event: PointerEvent): void => {
      const chip = event.button === 0 && event.target instanceof Element ? event.target.closest<HTMLElement>(".chrona-sched__roster [data-event-id]") : null;
      const id = chip && root.contains(chip) ? chip.dataset.eventId : undefined;
      pressed = id === undefined ? undefined : { id, x: event.clientX, y: event.clientY };
    };
    const move = (event: PointerEvent): void => {
      if (!pressed || draggingRef.current !== undefined || (Math.abs(event.clientX - pressed.x) <= 3 && Math.abs(event.clientY - pressed.y) <= 3)) {
        return;
      }
      if (root.querySelector(".chrona-sched__roster--dragging")) {
        pointerRef.current = { x: event.clientX, y: event.clientY };
        setChipDragging(pressed.id);
      }
    };
    const end = (): void => {
      pressed = undefined;
      setChipDragging(undefined);
    };
    const key = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        end();
      }
    };
    view.addEventListener("pointerdown", down, true);
    view.addEventListener("pointermove", move, { passive: true });
    view.addEventListener("pointerup", end);
    view.addEventListener("keydown", key);
    return () => {
      view.removeEventListener("pointerdown", down, true);
      view.removeEventListener("pointermove", move);
      view.removeEventListener("pointerup", end);
      view.removeEventListener("keydown", key);
      setChipDragging(undefined);
    };
  }, [canEdit, layout]);

  // The drag line follows the pointer while a work item is dragged, beside it and under the row it is over.
  const placeLine = React.useCallback((): void => {
    const root = rootRef.current;
    const line = lineRef.current;
    const at = pointerRef.current;
    if (!root || !line || !at) {
      return;
    }
    const area = layoutArea(root);
    const over = aimStore.get();
    const lane = over === undefined ? null : rowElement(root, over.resourceId);
    const laneBox = lane?.getBoundingClientRect();
    const gap = 16;
    // Along the side it is on, the line starts past the pointer and flips to end before it at the grid's edge.
    const along: Box = { bottom: at.y - gap, left: at.x + gap, right: at.x - gap, top: at.y + gap };
    if (layoutRef.current === "topDown" && laneBox) {
      // Top-down: beside the column it is over, after it or before it, level with the pointer.
      placeBeside(line, root, area, { bottom: area.bottom, left: laneBox.left, right: laneBox.right, top: area.top }, ["after", "before"], along);
    } else {
      // Under the row (or the pointer, where no row is known), else above it; clear of the drop's label, which may sit
      // above or below the row's preview (previewLabelSpot), or by the Roster cell it is aimed at.
      const label = (
        lane?.querySelector<HTMLElement>(".chrona-sched__preview-label") ?? root.querySelector<HTMLElement>(".chrona-sched__roster-drop-label")
      )?.getBoundingClientRect();
      const top = laneBox ? Math.min(laneBox.top, at.y - gap, label?.top ?? Infinity) : at.y - gap;
      const bottom = laneBox ? Math.max(laneBox.bottom, at.y + gap, label?.bottom ?? -Infinity) : at.y + gap;
      placeBeside(line, root, area, { bottom, left: at.x - gap, right: at.x + gap, top }, ["below", "above"], along);
    }
  }, [aimStore]);
  React.useEffect(() => {
    if (dragging === undefined) {
      pointerRef.current = undefined;
      return undefined;
    }
    const view = rootRef.current?.ownerDocument;
    if (!view) {
      return undefined;
    }
    let frame = 0;
    const move = (moved: PointerEvent): void => {
      pointerRef.current = { x: moved.clientX, y: moved.clientY };
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(placeLine);
    };
    view.addEventListener("pointermove", move, { passive: true });
    // The grid draws the drop's label by its cell once the pointer has rested (a day's check, a verdict): the line
    // keeps clear of that label (placeLine), so it is placed again when the board's own parts change under a still pointer.
    const root = rootRef.current;
    const Watcher = view.defaultView?.MutationObserver;
    const watcher = root && Watcher ? new Watcher(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(placeLine);
    }) : undefined;
    if (root && watcher) {
      watcher.observe(root, { childList: true, subtree: true });
    }
    return () => {
      view.removeEventListener("pointermove", move);
      watcher?.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [dragging, placeLine]);
  // The line's words change with the row it is over: it is placed again at its new size.
  React.useLayoutEffect(() => {
    if (dragLine) {
      placeLine();
    }
  }, [dragLine, placeLine]);

  // ---------------------------------------------------------------- the surface's props
  /*
   * Each prop the surface is handed stays the same value while what it says is the same (BoardSurface, above): the
   * board draws itself for many states the surface shows nothing of, and the surface is drawn only for its own.
   */
  // Never fitted to the board's width (Matt 2026-11-17): the planner's own zoom for the interval, else the zoom at
  // which a one-hour work item shows its label; the grid scrolls sideways.
  const surfaceConfig = React.useMemo(() => ({ ...defaultTimelineConfig, fitToWidth: false, pxPerHour: zoomByInterval[interval] ?? READABLE_PX_PER_HOUR }), [interval, zoomByInterval]);
  const shownDecorations = React.useMemo(
    () => dragShading ?? (dragDecorations.length > 0 ? [...(restDecorations ?? []), ...dragDecorations] : restDecorations),
    [dragDecorations, dragShading, restDecorations],
  );
  // The top-down view shades what a drag shades on the timeline's rows, in each resource's column.
  // Top-down also draws each resource's breaks in its column.
  // And, at rest too, its not-available time (a drag's shading holds it already).
  const topDownDecorations = React.useMemo(
    () => (dragShading || breakDecorations.length > 0 || notAvailable.length > 0 ? [...breakDecorations, ...(dragShading ?? notAvailable)] : undefined),
    [breakDecorations, dragShading, notAvailable],
  );
  /*
   * Assign anyway (Matt 2026-12-10: "workforce let's overrides happend for manual drops which makes sense because of
   * life's full of exceptions we need to allow for that", "no reason record"; the flow is agent design, not ruled). The
   * board package hands on a change the check blocks (BoardExtension.takesBlockedChanges). The board judges each change
   * again as it arrives: one that breaks nothing, or only warns, is saved as ever; one a planner can take anyway waits
   * in the dialog with its reasons, and the whole set with it; one no planner can take is not saved (the board package
   * refuses those itself). Assign anyway saves the set in the one call, each taken change with the checks its planner
   * accepted and, in a mode that plans where the setup maps Pinned, pinned, so the next Auto Schedule keeps it.
   */
  const takeChanges = React.useCallback(
    (changes: readonly TimelineChange[]): void => {
      const rest: ManualAsk[] = [];
      const taken: (AnywayItem & { readonly ask: ManualAsk; readonly accepted: readonly Accepted[] })[] = [];
      const asks = changes.map(placedAsk);
      // Several changes in one save are checked against each other, as the server checks them: each as it will be once
      // saved, so two work items at the same time on one resource are an overlap the planner is asked about here.
      const together: readonly SavedWith[] | undefined =
        changes.length > 1
          ? asks.flatMap((ask) => {
              if (!ask) {
                return [];
              }
              const resource = ask.to.clear === true ? undefined : (ask.to.resource ?? ask.item.resource);
              const start = ask.to.start?.toISOString() ?? ask.item.start;
              const end = ask.to.end?.toISOString() ?? ask.item.end;
              return [{ id: ask.item.id, ...(resource === undefined ? {} : { resource }), ...(start === undefined ? {} : { start }), ...(end === undefined ? {} : { end }) }];
            })
          : undefined;
      for (const [index, change] of changes.entries()) {
        const ask = asks[index];
        const event = change.event;
        if (!ask || !event) {
          continue;
        }
        if (change.result.resourceId !== OPEN_ROW_ID) {
          // A check that can't be made yet, or failed, and a block no planner can take: nothing is saved.
          const judged = dropWaits(event.id, change.result.resourceId, travelOn && event.undated !== true) ? undefined : judgeDrop(event, change.result, together);
          if (!judged || (judged.kind === "block" && !judged.anyway)) {
            return;
          }
          if (judged.anyway) {
            // When it will be, as the drag line writes a day and its times: the change's own, or the record's where the
            // change keeps the time. Work that has no time and gets none says none.
            const start = ask.to.start?.toISOString() ?? (event.undated === true ? undefined : ask.item.start);
            const end = ask.to.end?.toISOString() ?? (event.undated === true ? undefined : ask.item.end);
            const from = start === undefined ? undefined : detailFormats.moment(start);
            const to = end === undefined || !zone || !hourFormat ? undefined : formatClock(toDisplayZone(new Date(end), zone), hourFormat);
            taken.push({
              accepted: judged.accepted,
              ask,
              id: event.id,
              name: ask.item.label ?? words.sbNameUnread,
              reasons: joinedReasons(judged.reasons, host.locale),
              resource: resourceRows.get(change.result.resourceId)?.name ?? words.sbNameUnread,
              ...(from !== undefined && to !== undefined ? { when: `${from}‑${to}` } : {}),
            });
            continue;
          }
          // Not available at Warn, and no room for the break at Outside working hours: Warn: saved with its warning
          // and no dialog, and pinned in the same save where the setup maps Pinned and the mode plans, so the next
          // Auto Schedule keeps it (Matt 2026-12-10: "Pin it (Recommended)"; 2026-12-11, of the break: "Pin it too").
          if (pinsAnyway && pinsAtWarn(judged.verdict)) {
            rest.push({ item: ask.item, to: { ...ask.to, pinned: true } });
            continue;
          }
        }
        rest.push(ask);
      }
      if (taken.length === 0) {
        saveAsks(rest);
      } else {
        setAnyway({ items: taken, rest });
      }
    },
    [detailFormats, dropWaits, host.locale, hourFormat, judgeDrop, pinsAnyway, placedAsk, resourceRows, saveAsks, travelOn, words, zone],
  );
  const saveChange = React.useCallback((change: TimelineChange): void => takeChanges([change]), [takeChanges]);
  const saveChanges = takeChanges;
  const savePinned = React.useCallback((events: readonly SchedulerUiEvent[], pinned: boolean): void => saveAsks(events.map((event) => askOf(event, { pinned }))), [askOf, saveAsks]);
  const savePinToggled = React.useCallback((event: SchedulerUiEvent): void => saveAsks([askOf(event, { pinned: event.pinned !== true })]), [askOf, saveAsks]);
  const changeInterval = React.useCallback(
    (next: SchedulerTimeScale): void => {
      kept.interval = next;
      setIntervalState(next);
    },
    [kept],
  );
  // A plan in review: a click picks a work item, for the proposal bar's Drop. The timeline selects its own bars
  // (one, or several with Ctrl and Shift); the other layouts and the side list report the click.
  // With the map open, a click picks a work item in every layout too: its stop takes the selection and its row
  // the map's focus.
  const pickEvent = React.useCallback(
    (event: SchedulerUiEvent): void => {
      if (layout !== "timeline" || event.status === "needsCover") {
        setSelectedEventIds([event.id]);
      }
    },
    [layout],
  );
  const openWorkRecord = React.useMemo(() => (workTable ? (event: SchedulerUiEvent): void => openRecord(workTable, event.id, "work") : undefined), [openRecord, workTable]);
  const changeResourceColumnWidth = React.useCallback(
    (width: number): void => {
      kept.resourceColumnWidth = width;
      viewStore.save({ resourceColumnWidth: width });
      setResourceColumnWidth(width);
    },
    [kept, viewStore],
  );
  const changeSlotMinutes = React.useCallback(
    (minutes: number): void => {
      kept.slotMinutes = minutes;
      viewStore.save({ slotMinutes: minutes });
      setSlotMinutes(minutes);
    },
    [kept, viewStore],
  );
  const changeUnscheduledFilter = React.useCallback(
    (filter: "all" | "window"): void => {
      kept.unscheduledFilter = filter;
      setUnscheduledFilter(filter);
    },
    [kept],
  );
  const changePanelWidth = React.useCallback(
    (width: number): void => {
      kept.panelWidth = width;
      viewStore.save({ unscheduledPanelWidth: width });
      setPanelWidth(width);
    },
    [kept, viewStore],
  );
  const changeZoom = React.useCallback(
    (next: number): void => {
      const zooms = { ...zoomByInterval, [interval]: next };
      kept.zoomByInterval = zooms;
      viewStore.save({ zoomByInterval: zooms });
      setZoomByInterval(zooms);
    },
    [interval, kept, viewStore, zoomByInterval],
  );
  // What the surface is handed only while the board is edited by hand: none of it draws a board in review.
  const editProps = React.useMemo(
    () => (canEdit ? { onDragAim: aimAt, onEventChange: saveChange, onEventsChange: saveChanges, onSetPinned: savePinned, onTogglePin: savePinToggled, onUnscheduleEvent: unschedule, validateChange } : undefined),
    [aimAt, canEdit, saveChange, saveChanges, savePinToggled, savePinned, unschedule, validateChange],
  );
  // A click picks a work item in review and with the map open (pickEvent, above).
  const picksWork = reviewing || mapShown;
  const toInstant = React.useMemo(() => (zone ? (display: Date): Date => fromDisplayZone(display, zone) : undefined), [zone]);
  const workingStart = data?.board.workingStart;
  const showWeekends = data?.board.showWeekends;
  const boardSlotMinutes = data?.board.slotMinutes;
  /*
   * The scheduler's clock, as the surface draws it (today's column, the line at the time it is): read when the surface's
   * props are made, and again at each turn of the minute. The minute is the board's own state, set by a timer at the
   * minute's turn, so the line and today move on a board nobody touches (Matt 2026-12-07: "yes, add the minute
   * redraw"): one draw of the surface a minute.
   */
  const [clockMinute, setClockMinute] = React.useState(() => Math.floor(Date.now() / 60_000));
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = (): void => {
      // To just past the next minute's turn; a timer that comes late (a tab asleep) reads the minute it is then.
      timer = setTimeout(() => {
        setClockMinute(Math.floor(Date.now() / 60_000));
        arm();
      }, 60_000 - (Date.now() % 60_000) + 25);
    };
    arm();
    return () => clearTimeout(timer);
  }, []);
  const surfaceProps = React.useMemo<SchedulerSurfaceProps | undefined>(() => {
    if (!rows || !zone || !window || !anchor || !openWorkRecord || !toInstant || !hourFormat || workingStart === undefined || showWeekends === undefined || boardSlotMinutes === undefined) {
      return undefined;
    }
    const today = toDisplayZone(new Date(), zone);
    return {
      // On a form the form's section scrolls the rows (the board's height, above); full screen the view scrolls them.
      ...(follows ? { rowsFollow } : {}),
      anchor,
      onRowsInView,
      config: surfaceConfig,
      decorations: shownDecorations,
      ...(topDownDecorations ? { topDownDecorations } : {}),
      // Edited by hand while no plan is in review and no run is being started: a drag to another resource (and, in
      // Date range, to another time), Reassign, Unschedule, a pin and an unpin, each saved by one call. Nothing is
      // created, deleted, resized or renamed here: the board gives the package no way to. A drop is checked as it is
      // aimed (validateChange) and again by the server at the save.
      editable: canEdit,
      // The work item's menu with the platform's Fluent icons, and Unschedule in a group of its own.
      eventMenu: EVENT_MENU,
      // A plan in review: why no work moves by hand, on each bar.
      ...(reviewing ? { readOnlyNote: words.sbProposalHandsOff } : {}),
      ...editProps,
      events: rows.events,
      extension: shownExtension,
      // Every time the board writes, in the scheduler's Time format or the user's own (boardHour).
      hourFormat,
      // The hover card also follows the keyboard's focus: on a bar, a side-list item and a resource's name.
      cardDesign: "sections",
      hoverOnFocus: true,
      // An item of the side list takes its colour too, as its bar would.
      ...(colorBy !== "none" ? { colorOpenWork: true } : {}),
      // An item of the side list with no time gets the hover card every other item gets.
      hoverUndated: true,
      // A length under an hour reads "45 min".
      minutesLength: words.sbMinutes,
      // The week is wider than the board: each edge of the day strip names the day that lies beyond it.
      timelineEdgeDays: true,
      // The side list's work with a date has a heading and a count of its own, as "Not scheduled" has.
      unscheduledDatedTitle: words.sbSideDated,
      // Work with no date reads "Not scheduled" on this board: the heading, the card line and the hover card's Times row.
      unscheduledUndatedText: words.sbSideUndated,
      // A bar too narrow for its times leaves them out (the hover card has them); none is cut mid-way.
      wholeBarTimes: true,
      // A drop's label sits in free space, never over other work (ui-gate 2026-11-19, finding 7).
      previewLabelInFreeSpace: true,
      // The Roster layout takes a drop from the work list, as the timeline and top-down do: the same check, mark, reason
      // and save.
      rosterTakesWorkListDrops: true,
      // Work with no time dropped on a Roster cell is asked its start: the dialog looks for a time that fits from the
      // scheduler's working day's start.
      dayStartMinutes: workingStart,
      // A click on an item of the side list scrolls to its start with a bit of room before it (Matt 2026-11-20).
      listClickLeadsIn: true,
      // A dated work item's drag brings its start into view on the timeline, with the same room (ui-gate round 5, finding 3).
      timelineRevealsListDrag: true,
      // A side-list card's long title wraps clear of its length (ui-gate round 5, finding 2).
      listCardsWrapTitle: true,
      // An item selected on the map, or on the board itself, shows as selected in every layout and in the side list.
      selectionShowsEverywhere: true,
      // No hover card opens during a drag in any view mode, so none covers where the work would go.
      noHoverWhilePressed: true,
      // The timeline opens on today's work when today is in the dates shown, else on the first day's.
      // Under review the timeline opens on the first change of the dates shown.
      initialScrollDate: firstChange ?? openingMoment(window, today, rows.events, workingStart),
      interval,
      locale: host.locale,
      now: today,
      onAnchorChange: setAnchor,
      onIntervalChange: changeInterval,
      // A plan in review: a click picks a work item, for the proposal bar's Drop. The timeline selects its own bars
      // (one, or several with Ctrl and Shift); the other layouts and the side list report the click.
      // With the map open, a click picks a work item in every layout too: its stop takes the selection and its row
      // the map's focus.
      ...(picksWork ? { onEventClick: pickEvent, ...(reviewing ? { pickReadOnly: true } : {}) } : {}),
      onOpenRecord: openWorkRecord,
      // The gear: every setting of the scheduler, Chrona Data Wrangler included.
      onOpenSettings: openSettings,
      ...(openResource ? { onOpenResource: openResource } : {}),
      onResourceColumnWidthChange: changeResourceColumnWidth,
      onSelectionChange: setSelectedEventIds,
      onSlotMinutesChange: changeSlotMinutes,
      onUnscheduledFilterChange: changeUnscheduledFilter,
      onUnscheduledPanelWidthChange: changePanelWidth,
      onZoomChange: changeZoom,
      // A double-click and Enter open the record's own form (Matt 2026-11-17).
      openRecordOnDoubleClick: true,
      // Work with no resource is not drawn on the board (Matt 2026-11-17): the side list is its one place, in every layout.
      openWorkInSideListOnly: true,
      recordPencil,
      resourceCard,
      resourceColumnWidth,
      resources,
      selectedEventIds,
      showWeekends,
      // The time scale: the planner's own pick on the board, kept for them, else the scheduler's slot length.
      slotMinutes: slotMinutes ?? boardSlotMinutes,
      strings,
      theme,
      timeZoneDetail: `${formatTimeZoneLabel(zone)} (${formatUtcOffsetLabel(zoneOffsetMinutes(new Date(), zone))})`,
      timeZoneLabel: formatTimeZoneCity(zone),
      toInstant,
      today,
      undatedEvents: rows.undated,
      unscheduledEvents: rows.unscheduled,
      unscheduledFilter,
      unscheduledPanelWidth: panelWidth,
      view: layout,
      weekStartsOn: host.weekStartsOn,
      window,
    };
    // clockMinute: the clock is read again at each turn of the minute.
  }, [anchor, boardSlotMinutes, canEdit, changeInterval, changePanelWidth, changeResourceColumnWidth, changeSlotMinutes, changeUnscheduledFilter, changeZoom, clockMinute, colorBy, editProps, shownExtension, firstChange, follows, host.locale, host.weekStartsOn, hourFormat, interval, layout, onRowsInView, openResource, openSettings, openWorkRecord, panelWidth, pickEvent, picksWork, recordPencil, resourceCard, rowsFollow, resourceColumnWidth, resources, reviewing, rows, selectedEventIds, setAnchor, showWeekends, shownDecorations, slotMinutes, strings, surfaceConfig, theme, toInstant, topDownDecorations, unscheduledFilter, window, words, workingStart, zone]);

  const board = data && rows && zone && window && anchor && workTable;
  let surface: JSX.Element | null = null;
  if (data && surfaceProps) {
    surface = (
      <div
        className={styles.surface}
        data-board-color-by={colorBy}
        data-board-layout={layout}
        data-board-mode={data.mode}
        data-board-proposal={proposal.state?.phase ?? "none"}
        data-board-revision={data.revision}
        // How many work items have a change being saved, or saved and not read again yet.
        data-board-saves={manualShown.size}
        data-testid="scheduler-board-surface"
      >
        <BoardSlotsContext.Provider value={slots}>
          <BoardSurface {...surfaceProps} />
        </BoardSlotsContext.Provider>
      </div>
    );
  }

  const box = (
    <div
      aria-busy={reading}
      data-board-state={state ? state.kind : board ? "board" : "reading"}
      data-testid="scheduler-board"
      ref={rootRef}
      className={styles.root}
    >
      {notice ? (
        <MessageBar className={styles.notice} data-notice={noticed?.tone} data-testid="scheduler-board-notice" intent={noticed?.tone ?? "error"} role={noticed?.tone === "success" ? "status" : "alert"}>
          <MessageBarBody>{notice}</MessageBarBody>
        </MessageBar>
      ) : null}
      {board && !state ? travelLine : null}
      {board && !state && planLineShown ? (
        // The Auto Schedule plan's one line over the board: only what this session's counts and refusals said.
        <PlanLineBar
          className={styles.notice}
          detailClassName={styles.noticeDetail}
          line={planLineShown}
          number={numberOf}
          onDismiss={run.dismissPlanLine}
          plan={planView}
          strings={allStrings}
          table={namesOfRun.resources}
          words={words}
        />
      ) : null}
      {board && !state && !factsRead ? (
        // The read answered no rules: no drop can be checked, so the board takes none, and says why.
        <MessageBar className={noticeWithAction} data-testid="scheduler-board-edit-off" intent="warning" role="status" layout="multiline">
          <MessageBarBody>{words.sbEditOffRules}</MessageBarBody>
          <MessageBarActions>
            <Button data-testid="scheduler-board-edit-off-retry" onClick={tryAgain} size="small">
              {allStrings.tryAgain}
            </Button>
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {manualSaid ? (
        // A manual change that was not saved: the record, the rule and what to do. It stays until the planner closes it or makes another change.
        <MessageBar className={noticeWithAction} data-manual-notice={manualSaid.kind} data-testid="scheduler-board-manual-notice" intent={manualSaid.intent} role={manualSaid.intent === "error" ? "alert" : "status"} layout="multiline">
          <MessageBarBody>
            <MessageBarTitle>{manualSaid.title}</MessageBarTitle>
            {manualSaid.sentence}
            {manualSaid.detail ? (
              <span className={styles.noticeDetail} data-testid="scheduler-board-manual-detail">
                {manualSaid.detail}
              </span>
            ) : null}
          </MessageBarBody>
          <MessageBarActions containerAction={<Button appearance="transparent" aria-label={allStrings.close} data-testid="scheduler-board-manual-dismiss" icon={<Dismiss16Regular />} onClick={manual.dismiss} size="small" />}>
            {manualSaid.action === "settings" ? (
              <Button data-testid="scheduler-board-manual-settings" onClick={openSettings} size="small">
                {allStrings.schedulerSettings}
              </Button>
            ) : null}
            {manualSaid.action === "checkResult" ? (
              <Button data-testid="scheduler-board-manual-check" onClick={manual.checkResult} size="small">
                {words.sbSaveCheckResult}
              </Button>
            ) : null}
          </MessageBarActions>
        </MessageBar>
      ) : null}
      {state ? (
        <div className={styles.state}>
          <MessageBar
            className={styles.stateBar}
            data-testid="scheduler-board-state"
            intent={intentOf(state)}
            // One line with Try again beside the sentence where it fits; Fluent moves the action under a sentence that wraps.
            layout={state.detail ? "multiline" : "auto"}
            role={intentOf(state) === "error" ? "alert" : "status"}
          >
            <MessageBarBody>
              {state.sentence}
              {state.detail ? <span className={styles.stateDetail}>{state.detail}</span> : null}
            </MessageBarBody>
            {state.kind === "noSetup" ? (
              // A scheduler with no setup (a new one included): Start setup is its one action, and opens Scheduler settings
              // on Data, where Chrona Data Wrangler starts (Matt 2026-11-24: "yes" to "after Create, lead with Start setup and
              // open Scheduler settings on Data"). The settings open on Data by themselves for a scheduler with no setup.
              <MessageBarActions>
                <Button appearance="primary" data-testid="scheduler-board-start-setup" onClick={openSettings} size="small">
                  {host.startSetup}
                </Button>
              </MessageBarActions>
            ) : state.retry || state.settings ? (
              <MessageBarActions>
                {state.settings ? (
                  // What the planner fixes in Scheduler settings: the state opens them, and the board reads again when they close.
                  <Button data-testid="scheduler-board-open-settings" onClick={openSettings} size="small">
                    {host.surfaceStrings.schedulerSettings ?? defaultSchedulerStrings.schedulerSettings}
                  </Button>
                ) : null}
                {state.retry ? (
                  <Button data-testid="scheduler-board-retry" onClick={tryAgain} size="small">
                    {host.surfaceStrings.tryAgain ?? defaultSchedulerStrings.tryAgain}
                  </Button>
                ) : null}
              </MessageBarActions>
            ) : null}
          </MessageBar>
        </div>
      ) : (
        surface
      )}
      {dragLine && board && !state ? (
        // In the Roster layout the reason shows on the cell aimed at (ChronaRosterProps.takesWorkListDrops), in the timeline
        // beside the lane's outline (previewLabelInFreeSpace): the line keeps the row and its verdict's glyph and says it
        // once (ui-gate round 5, findings 8 and 6).
        <DragLine aim={aimStore} hint={dragLine.hint} label={dragLine.label} lineRef={lineRef} onChanged={placeLine} resourceNames={resourceNames} saysReason={layout !== "roster" && layout !== "timeline"} when={dragLine.when} />
      ) : null}
      {board && !state ? (
        // The result of the latest save at its card: always in the page, so a screen reader hears each new one.
        <div className={styles.result} data-result-tone={result?.tone} data-testid="scheduler-board-result" ref={resultRef} role="status">
          {result ? (
            <React.Fragment>
              <span
                aria-hidden="true"
                className={mergeClasses(
                  styles.resultGlyph,
                  result.tone === "success" ? styles.resultSuccess : result.tone === "warning" ? styles.resultWarning : result.tone === "error" ? styles.resultError : styles.resultInfo,
                )}
              >
                {result.tone === "success" ? <CheckmarkCircle16Regular /> : result.tone === "warning" ? result.against ? <AgainstRulesGlyph /> : <CheckmarkCircleWarning16Regular /> : result.tone === "error" ? <ErrorCircle16Regular /> : <Info16Regular />}
              </span>
              <span className={styles.resultText} key={result.key}>
                {/* Its words are put in where it is placed: with the time when it is at the row's edge. */}
                <span className={result.sentence ? styles.resultTitle : undefined} data-result-text="" />
                {result.sentence ? <span className={styles.resultSentence}>{result.sentence}</span> : null}
              </span>
            </React.Fragment>
          ) : null}
        </div>
      ) : null}
      {reading || proposal.waiting.read ? (
        // Every wait shows: alone while there is nothing to show yet, over the board while it reads again or reads a run's plan (Review changes).
        <div aria-busy="true" className={board ? styles.wait : mergeClasses(styles.wait, styles.waitAlone)} data-busy-kind={reading ? "read" : "review"} data-testid="scheduler-board-reading" role="status">
          <div className={board ? styles.waitCard : undefined}>
            <Spinner label={reading ? words.sbReading : words.sbProposalReading} size="small" />
          </div>
        </div>
      ) : null}
      {/* While Apply runs: the busy overlay over the whole board, with what it is doing and the count. */}
      {proposal.waiting.apply ? <BusyOverlay bar kind={applyWait?.kind} label={applyWait?.busy ? applyWait.title : words.sbApplying} progress={applyWait?.busy ? applyWait.progress : undefined} testId="scheduler-board-applying" /> : null}
      {/* While a save by hand runs (a drop, Reassign, Unschedule, a pin or an unpin), or its receipt is read: the same overlay. */}
      {/* While a drop's travel is looked up, the timeline's touched rows say so on their own (RowBusy); the other layouts draw no rows of their own, so the board says it. */}
      {manual.waiting && !(manual.lookupRows && layout === "timeline") ? (
        <BusyOverlay kind={manual.lookupRows ? "travel" : manual.asking ? "asking" : "saving"} label={manual.lookupRows ? words.sbTravelWorkingOut : manual.asking ? words.sbApplyAsking : words.sbDropSaving} testId="scheduler-board-saving" />
      ) : null}
      {/* While Update travel runs: the busy overlay over the board, with what it is doing. */}
      {updateBusy.busy ? <BusyOverlay kind="updateTravel" label={words.sbTravelUpdating} testId="scheduler-board-updating-travel" /> : null}
      {/* Scheduler settings, with Chrona Data Wrangler inside: the board's own dialog, in every state of the board. */}
      {settingsOpen ? <SettingsDialog host={settingsHost} lang={host.locale} look={settingsLook} onClose={closeSettings} /> : null}
    </div>
  );
  return (
    <div className={styles.room} data-testid="scheduler-board-room" ref={roomRef}>
      {box}
      {/* The rows the view does not show at rest, and what the box is shorter by at the end of the scroll: this much taller is the board's room, and the form's section scrolls it. */}
      <div aria-hidden="true" data-testid="scheduler-board-more-rows" ref={moreRowsRef} />
    </div>
  );
}

/**
 * The board on a scheduler's record. With modern theming on, the host's own Fluent context themes the components; the
 * provider re-applies that same resolved theme, and takes Fluent's web light theme when modern theming is off.
 */
export function BoardApp(props: { readonly host: BoardHost }): JSX.Element {
  return (
    <FluentProvider style={{ display: "contents" }} theme={props.host.tokenTheme ?? webLightTheme}>
      <Board host={props.host} />
    </FluentProvider>
  );
}
