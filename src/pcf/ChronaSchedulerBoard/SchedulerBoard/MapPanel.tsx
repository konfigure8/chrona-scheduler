import * as React from "react";
import { Button, Link, makeStyles, mergeClasses, Popover, PopoverSurface, type PositioningImperativeRef, shorthands, Spinner, Text, tokens, Tooltip } from "@fluentui/react-components";
import { Add20Regular, ArrowMaximize20Regular, ArrowMinimize20Regular, ArrowStepOver16Regular, ArrowTrending16Regular, ArrowTrendingDown16Regular, CalendarLtr20Regular, Checkmark20Regular, ChevronLeft20Regular, ChevronRight20Regular, Dismiss16Regular, Dismiss20Regular, DrinkCoffee16Regular, ErrorCircle20Regular, Eye20Regular, Open20Regular, Subtract20Regular, Warning16Regular, Warning20Regular, ZoomFit20Regular } from "@fluentui/react-icons";
import { PMTiles } from "pmtiles";

import { BoardDayPicker, ContextMenu, type ContextMenuItem, type HoverCardEntry, HoverCardRows, type SchedulerStrings, useBoardViewActions, useFullScreen, usePrefersReducedMotion, VerticalSplitter } from "@chrona/scheduler-ui";

import type { MapPoint } from "./boardDetails";
import {
  MAP_SLID,
  cardMaxHeight,
  cardNudge,
  cardPlace,
  dayStep,
  escapeDoes,
  FIT_MS,
  fitPlaces,
  focusHeld,
  focusOne,
  focusOnly,
  focusRows,
  focusToggle,
  hiddenRoutes,
  keyColor,
  MAP_LOAD_TIMEOUT_MS,
  type MapCounts,
  type MapFocus,
  mapMove,
  type MapEvent,
  type MapRoute,
  type MapStop,
  type MapView,
  NO_FOCUS,
  onRoute,
  panelHeights,
  panelWidths,
  panelWidthSquare,
  placesOf,
  routeMenu,
  routeMenuOnly,
  routeStrength,
  stopLook,
  unscheduledStrength,
  viewAfter,
  walkStep,
  walkStops,
  WHEEL_HINT_MS,
} from "./boardMapPanel";
import { beforeDay, type Compared, isBeforeKey, REVIEW_OPENS, type ReviewShow, reviewDraws, reviewShowOffered } from "./boardMapReview";
import { type DrawnLeg, legCorners, linesSummary, type RoadLineReader, type RoadNotice, type RouteNode, type RouteRun, routeRuns } from "./boardRoadLines";
import { type BoardWords, fill, OPEN_STREET_MAP, OPEN_STREET_MAP_COPYRIGHT } from "./boardStrings";
import type { TravelRegion } from "./boardTravelCoverage";
import { type CanvasLine, type CanvasMark, MapCanvas, MARK_ORDER } from "./mapCanvas";
import { blockedHost, browserClock, browserFileFetch, hostOf, type MapPass, MapPassKeeper, type PassAsk, PassedSource, rangeReadsSkipCache } from "./mapFile";
import { MapRoutes, RouteKey } from "./MapRoutes";
import { mapStyle } from "./mapStyle";
import { BusyOverlay } from "./ProposalBar";

/*
 * The map panel (brief S17, "The map: design"; Matt 2026-11-23: "Yes, build the map"): beside the view in every
 * layout, between the view and the side list; under the view on a narrow board. This file draws the panel and gives
 * the map its marks; the rules are boardMapPanel.ts's, the map is mapCanvas.ts's. BoardApp hands it the board's own
 * rows, stops and selection: the map reads nothing of its own but the map file.
 *
 * Part M2: the header's day, Fit, Expand and Close, and under them the routes picker and Only this route
 * (MapRoutes.tsx); the start places, the stops and the unscheduled work with their tooltips; focus, with the other
 * rows quiet or hidden; selection both ways and the stop's card; the board's own menu on a stop and on unscheduled
 * work, the map's small menu on a start place; the keyboard's walk through the stops; the map file's states and the
 * foot line.
 *
 * Part M3: the map file read with a map pass (mapFile.ts); the road lines (boardRoadLines.ts), asked while the panel
 * is open and shows a day, drawn as legs over a casing, strong for the rows in focus and quiet for the others; a
 * leg's click, tooltip and menu; a sentence for every route that has no line, and the foot line's count of the trips
 * without one.
 *
 * Part M4: review (brief S17, "Review: before and proposed"). In review the header's second row offers Before,
 * Proposed and Both for the rows in focus: their routes as the run proposes them, their routes before the run as a
 * dotted neutral line with the work that left them as hollow discs labelled where it went, or both; work that joined a
 * row is labelled where it came from. A card in the map's lower leading corner compares the rows in focus (or every
 * row) before and as proposed, from the trips the Timeline draws (boardMapReview.ts).
 */

/** A route as the panel draws it: the model's route with its resource's name, initials and colour. */
export interface PanelRoute extends MapRoute {
  readonly name: string;
  readonly initials: string;
  readonly color: string;
}

/** A work item of the side list with its place, if it has one. */
export interface PanelUnscheduled {
  readonly id: string;
  readonly place?: MapPoint;
}

/** A node's tooltip: one line, or two. */
export type Tip = readonly [string] | readonly [string, string];

/** What the panel draws and says in review (boardMapReview.ts; BoardApp works out and words it). */
export interface PanelReview {
  /** Each row's day before the run, in the board's order of rows, in its route's colour. */
  readonly before: readonly PanelRoute[];
  /** Work that leaves a row's day, by its id: where the plan puts it ("to Anna Keller"). */
  readonly leaving: ReadonlyMap<string, string>;
  /** Work that joins a row's day, by its id: where it was before the run ("from Ben Ott"), and whether the map tags it (work from another resource; newly assigned work says it in its tooltip and card only, so a day that gains much work stays calm). */
  readonly joining: ReadonlyMap<string, { readonly text: string; readonly tagged: boolean }>;
  /** The comparison of these rows' day, said. */
  readonly compare: (rows: readonly string[]) => PanelCompare;
}

/** The comparison card's lines: each side's travel and stops, and the saving, or why there is none. */
export interface PanelCompare {
  readonly before: string;
  readonly proposed: string;
  readonly result: { readonly text: string; readonly tone: "less" | "more" | "same" | "unknown" };
  /** The figures the lines say. */
  readonly compared: Compared;
}

/**
 * A break at a stop (brief S21, section 4, the map): its line with the cup where it is taken there (`on`), with the
 * warning glyph when it ends after its latest end (`late`), and with the step-over glyph where it was skipped for the
 * work at the stop (`skipped`).
 */
export interface PanelBreakLine {
  readonly text: string;
  readonly look: "on" | "late" | "skipped";
  /** A name in the text kept on one line (a work item's, as "WO-1001"), never broken at its hyphen. */
  readonly keep?: string;
}

/** A stop's or a diamond's card: the work item's label, the lines under it, and the board's own card rows. */
export interface PanelCard {
  readonly title: string;
  readonly lines: readonly string[];
  readonly breakLine?: PanelBreakLine;
  readonly rows: readonly HoverCardEntry[];
}

export interface MapPanelProps {
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  readonly dark: boolean;
  /** The language of the map's own labels, as a two-letter code. */
  readonly lang: string;
  /** The days the board shows, as keys in order, and the map's day among them. */
  readonly days: readonly string[];
  readonly day: string;
  readonly dayLabel: (day: string) => string;
  /** A day's key as a date on the board's clock, and back. */
  readonly dateOf: (day: string) => Date;
  readonly keyOf: (date: Date) => string;
  readonly onDay: (day: string) => void;
  readonly today: Date;
  readonly weekStartsOn: number;
  readonly routes: readonly PanelRoute[];
  /** The unscheduled work the map draws on its day: dated to it, or with no date. */
  readonly unscheduled: readonly PanelUnscheduled[];
  /** Unscheduled work dated to another day: not drawn on this day's map, counted in the foot line. */
  readonly otherDays: readonly string[];
  readonly counts: MapCounts;
  /** Another value when what the board holds changes (a save, a drop, an applied run, another read). */
  readonly revision: unknown;
  readonly selected: readonly string[];
  readonly onSelect: (id: string) => void;
  /** Selects several of the board's items at once: the work the map can't draw. */
  readonly onSelectMany: (ids: readonly string[]) => void;
  readonly stopTip: (stop: MapStop, route: PanelRoute) => Tip;
  /** A break taken at the stop (brief S21, section 4, the map): its disc carries a small cup badge, a warning one when it ends late. */
  readonly breakAt?: (stop: MapStop, route: PanelRoute) => "on" | "late" | undefined;
  readonly endTip: (route: PanelRoute, which: "start" | "end" | "both") => Tip;
  readonly unscheduledTip: (id: string) => Tip;
  readonly card: (id: string, stop: { readonly stop: MapStop; readonly route: PanelRoute } | undefined) => PanelCard;
  readonly nameOf: (id: string) => string;
  /** Opens a row's own record, where the board opens a resource's record; absent where it does not. */
  readonly onOpenRow?: (row: string) => void;
  /** Asks Chrona for a map pass with the board's solve session: the map file is read only with one. */
  readonly pass: PassAsk;
  /** The board's road lines: asked by the open panel, held for the board's visit. */
  readonly lines: RoadLineReader;
  /** An item is being dragged on the board: no road line is asked meanwhile. */
  readonly dragging: boolean;
  /** A leg's tooltip: the two places it joins and the saved trip between them. A line that could not be cut (`whole`) says its route. */
  readonly legTip: (route: PanelRoute, leg: { readonly from: RouteNode; readonly to: RouteNode; readonly whole: boolean }) => Tip;
  /** A moment on the board's clock, for "Try again after {time}"; undefined where the board can't say it. */
  readonly timeLabel: (instant: number) => string | undefined;
  /** The board's read says some places lie in no region Chrona has travel for. */
  readonly outside: boolean;
  readonly expanded: boolean;
  readonly onExpanded: (expanded: boolean) => void;
  readonly onClose: () => void;
  readonly stacked: boolean;
  /** The planner's own width beside the view; undefined until they have sized it. */
  readonly width: number | undefined;
  readonly onWidth: (width: number) => void;
  /**
   * Beside the view the map is at least as tall as it is wide, so it is never clipped from above and below (Matt
   * 2026-11-25: "can the map when it shows in the board split view always be square"). The panel says the height it
   * needs for that and the height its column has; where it needs more, the board slides its map and foot line under
   * its pinned rows at the end of the form's scroll (boardSize.ts, panelSlide). Undefined while the panel is under the view or expanded: then it
   * asks for nothing.
   */
  readonly onNeeds: (needs: { readonly needed: number; readonly height: number } | undefined) => void;
  /** The height of the panel's column at the board's fitted height (the board's box is taller while its rows run past the view): from it the panel finds the width at which the map is square. Undefined until the board has measured. */
  readonly fits: number | undefined;
  /** A run's plan is in review: the routes before the run, what moved, and the comparison. Absent outside review. */
  readonly review?: PanelReview;
}

const STOP_PX = 22;
const SELECTED_PX = 26;
const DIAMOND_PX = 14;
const END_PX = 22;
/** A tooltip shows after this long, and at once when the pointer goes from one node to the next. */
const TIP_DELAY_MS = 100;
const TIP_LINGER_MS = 300;
/** A mark whose menu was asked for is drawn again within this long; a pointer that leaves it later has left it. */
const MENU_SETTLES_MS = 400;
/** A map that has not moved for this long is still: the tooltip of the mark under the pointer comes back. */
const TIP_SETTLES_MS = 200;
const CARD_WIDTH_PX = 264;
/** A card stands this far above its mark, and the map keeps it this far inside its edge. */
const CARD_OFFSET_PX = 8;
const CARD_MARGIN_PX = 8;
/** A quiet row's stop: a dot this wide, in the middle of a stop's own box, which still takes the click. */
const DOT_PX = 9;
const RESIZE_SETTLES_MS = 120;
/** Under this panel width Fit is its icon alone, with its tooltip. */
const COMPACT_UNDER_PX = 420;
const TIP_WIDTH_PX = 320;
/** Under this panel width, in review, Before, Proposed and Both take a line of their own under the routes picker. */
const REVIEW_ROW_UNDER_PX = 560;
/** The comparison card's width, and how far it stands from the map's edges. */
const COMPARE_WIDTH_PX = 280;
/** A comparison card's height before it is drawn, and the room a fit keeps above it. */
const COMPARE_LINES_PX = 112;
const COMPARE_GAP_PX = 36;
/** The room a "to {resource}" tag takes after its mark: what a fit keeps clear at the trailing edge in review. */
const MOVED_TAG_PX = 128;

/** How far the board has slid the map up under the panel's pinned rows (boardMapPanel.ts, MAP_SLID): nothing where it has not. */
const SLID = `var(${MAP_SLID}, 0px)`;

const useStyles = makeStyles({
  panel: {
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    borderRadius: tokens.borderRadiusMedium,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    minHeight: 0,
    minWidth: 0,
    position: "relative",
  },
  grown: { flexBasis: 0, flexGrow: 1 },
  header: {
    alignItems: "center",
    ...shorthands.borderBottom(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    boxSizing: "border-box",
    columnGap: tokens.spacingHorizontalXS,
    display: "flex",
    flexShrink: 0,
    minHeight: "40px",
    paddingBlock: tokens.spacingVerticalXS,
    paddingInline: tokens.spacingHorizontalS,
  },
  day: { alignItems: "center", columnGap: tokens.spacingHorizontalXS, display: "inline-flex", fontWeight: tokens.fontWeightSemibold, paddingInline: tokens.spacingHorizontalS, whiteSpace: "nowrap" },
  dayIcon: { color: tokens.colorNeutralForeground3, display: "inline-flex" },
  grow: { flexGrow: 1 },
  body: { flexBasis: 0, flexGrow: 1, minHeight: 0, overflow: "hidden", position: "relative" },
  /*
   * Beside the view the map is square (Matt 2026-11-25: "I asked for square so here this means height = width"). The
   * panel's width stops at half the board's (boardMapPanel.ts, panelWidths); on a board taller than that square the
   * map stays square at the panel's top and does not stretch ("Square up to half the board's width, then stop growing").
   */
  square: { aspectRatio: "1 / 1", overflow: "hidden", position: "relative", width: "100%" },
  /*
   * Beside the view the panel keeps its own height, its header, the square map and its foot line, also where the
   * board's layout gives its column less (Matt 2026-12-11: "Toolbar, day header and map still stay in sight while you
   * scroll": the board's box is not made taller for the map). The panel's header never leaves (Matt 2026-12-11: "pin
   * the map header too"). How is agent design, not ruled: the header row and the routes row are both pinned at the
   * column's top (`pinned`); what the column has under them is a window (`under`) onto the square map and the foot
   * line (`own`), cut at its top and bottom edges only (the splitter's grip is beside it), and the board slides that
   * box up in the window at the end of the form's scroll (BoardApp, MAP_OWN; boardSize.ts, panelSlide), so the map's
   * top goes under the pinned rows and the foot line comes to the column's foot. The cut is the window's own edge,
   * right under the routes row's stroke: nothing of the map is drawn or takes the pointer behind the pinned rows. The
   * body is as tall as the square at least, and the map is never resized for the slide.
   */
  window: { display: "flex", flexBasis: 0, flexDirection: "column", flexGrow: 1, minHeight: 0, minWidth: 0 },
  pinned: { display: "flex", flexDirection: "column", flexShrink: 0, minWidth: 0 },
  under: { display: "flex", flexBasis: 0, flexDirection: "column", flexGrow: 1, minHeight: 0, minWidth: 0, overflowY: "clip" },
  own: { display: "flex", flexBasis: "auto", flexDirection: "column", flexGrow: 1, flexShrink: 0, minWidth: 0 },
  besideBody: { flexBasis: "auto", flexShrink: 0 },
  // No map to draw (noMap; agent design, not ruled): the box is as tall as its window, the body fills it and what
  // the panel says in place of a map has all of the body.
  ownFills: { flexBasis: 0, flexShrink: 1, minHeight: 0 },
  whole: { inset: 0, position: "absolute" },
  // Under the view, and in the dialog, the panel's parts lie in the panel itself.
  through: { display: "contents" },
  filled: { height: "100%", position: "relative" },
  // Leaflet's panes carry z-indexes of their own: they stay inside the map, under the panel's own layers.
  map: { inset: 0, isolation: "isolate", outlineOffset: "-2px", position: "absolute", zIndex: 0 },
  hidden: { visibility: "hidden" },
  zoom: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow4,
    display: "flex",
    flexDirection: "column",
    // Under the pinned rows also while the map is slid up under them (SLID), where the least of the map that then
    // shows holds the whole group (boardMapPanel.ts, zoomFollows; BoardApp writes SLID only there): never cut.
    insetBlockStart: `calc(${SLID} + ${tokens.spacingVerticalM})`,
    insetInlineEnd: tokens.spacingHorizontalM,
    position: "absolute",
    zIndex: 2,
  },
  credit: {
    backgroundColor: tokens.colorNeutralBackgroundAlpha2,
    borderStartStartRadius: tokens.borderRadiusMedium,
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase100,
    insetBlockEnd: 0,
    insetInlineEnd: 0,
    lineHeight: tokens.lineHeightBase100,
    paddingBlock: "2px",
    paddingInline: tokens.spacingHorizontalS,
    position: "absolute",
    zIndex: 2,
  },
  // A line over the map: the wheel's hint, a day with nothing to show, places outside the regions.
  over: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    boxSizing: "border-box",
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase200,
    insetBlockStart: tokens.spacingVerticalM,
    insetInlineStart: tokens.spacingHorizontalM,
    lineHeight: tokens.lineHeightBase200,
    maxWidth: "calc(100% - 72px)",
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    position: "absolute",
    zIndex: 2,
  },
  // What the map says of itself, one under the other: the roads being read, the routes with no line, a day with nothing.
  // In sight with the zoom buttons while the map is slid (SLID).
  says: { alignItems: "flex-start", display: "flex", flexDirection: "column", insetBlockStart: `calc(${SLID} + ${tokens.spacingVerticalM})`, insetInlineStart: tokens.spacingHorizontalM, maxWidth: "calc(100% - 72px)", pointerEvents: "none", position: "absolute", rowGap: tokens.spacingVerticalS, zIndex: 2 },
  say: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    boxSizing: "border-box",
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    maxWidth: "100%",
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    pointerEvents: "auto",
  },
  // The roads are being read: a quiet mark, and the map stays the planner's.
  drawing: { alignItems: "center", borderRadius: tokens.borderRadiusCircular, color: tokens.colorNeutralForeground2, columnGap: tokens.spacingHorizontalS, display: "inline-flex", paddingBlock: tokens.spacingVerticalXS, paddingInlineEnd: tokens.spacingHorizontalM, paddingInlineStart: tokens.spacingHorizontalS, whiteSpace: "nowrap" },
  roads: { alignItems: "flex-start", columnGap: tokens.spacingHorizontalS, display: "flex", maxWidth: "400px" },
  roadsIcon: { color: tokens.colorPaletteDarkOrangeForeground1, display: "inline-flex", flexShrink: 0 },
  roadsText: { display: "flex", flexDirection: "column", flexGrow: 1, minWidth: 0, rowGap: tokens.spacingVerticalXS },
  roadsRetry: { alignSelf: "flex-start", marginBlockStart: tokens.spacingVerticalXXS },
  overTitle: { display: "block", fontWeight: tokens.fontWeightSemibold },
  overSoft: { color: tokens.colorNeutralForeground2, display: "block" },
  hint: { insetBlockEnd: tokens.spacingVerticalXXL, insetBlockStart: "auto", insetInlineStart: "50%", pointerEvents: "none", transform: "translateX(-50%)", whiteSpace: "nowrap" },
  // The map with nothing to place it by, and the map that can't be reached: the sentence alone, on the panel's ground.
  // Beside the view its body is what the column shows under the pinned rows (noMap): the sentence is centred there.
  // Centred by its first and last parts' margins, so a body too short for it starts at its first line and scrolls to
  // its button: nothing of it is cut at both ends (AGENTS.md 0.1: the failure shows, with what to do).
  alone: {
    alignItems: "center",
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    inset: 0,
    overflowY: "auto",
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalXXL,
    position: "absolute",
    rowGap: tokens.spacingVerticalS,
    textAlign: "center",
    "& > :first-child": { marginBlockStart: "auto" },
    "& > :last-child": { marginBlockEnd: "auto" },
  },
  // The wait for the map file: over the body where no map has been drawn yet, and over the part of a drawn map's
  // square that shows while it is slid (SLID).
  inSight: { insetBlockEnd: 0, insetBlockStart: SLID, insetInlineEnd: 0, insetInlineStart: 0, position: "absolute" },
  failedIcon: { color: tokens.colorPaletteRedForeground1, display: "inline-flex" },
  aloneTitle: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, lineHeight: tokens.lineHeightBase300 },
  aloneText: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, maxWidth: "320px" },
  foot: {
    alignItems: "center",
    ...shorthands.borderTop(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    boxSizing: "border-box",
    color: tokens.colorNeutralForeground2,
    columnGap: tokens.spacingHorizontalXS,
    display: "flex",
    flexShrink: 0,
    flexWrap: "wrap",
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    minHeight: "32px",
    paddingBlock: tokens.spacingVerticalXS,
    paddingInline: tokens.spacingHorizontalM,
    rowGap: "2px",
  },
  footWarn: { alignItems: "center", color: tokens.colorPaletteDarkOrangeForeground1, columnGap: tokens.spacingHorizontalXS, display: "inline-flex" },
  // The marks. Their elements are Leaflet's, not React's: the classes are these, the colours are set on each.
  mark: { boxSizing: "border-box", cursor: "pointer", fontFamily: tokens.fontFamilyBase, textAlign: "center", userSelect: "none" },
  stop: { borderRadius: tokens.borderRadiusCircular, ...shorthands.borderStyle("solid"), ...shorthands.borderWidth("2px"), fontSize: tokens.fontSizeBase200, fontWeight: tokens.fontWeightSemibold, height: `${STOP_PX}px`, lineHeight: `${STOP_PX - 4}px`, width: `${STOP_PX}px`, ":focus-visible": { outlineColor: tokens.colorStrokeFocus2, outlineStyle: "solid", outlineWidth: "2px" } },
  // A quiet row's stop: no number, a small dot; the box keeps a stop's size for the pointer and the finger.
  dot: { alignItems: "center", backgroundColor: "transparent", display: "flex", height: `${STOP_PX}px`, justifyContent: "center", width: `${STOP_PX}px`, ":focus-visible": { outlineColor: tokens.colorStrokeFocus2, outlineStyle: "solid", outlineWidth: "2px" } },
  dotDisc: { borderRadius: tokens.borderRadiusCircular, ...shorthands.borderStyle("solid"), ...shorthands.borderWidth("1px"), boxSizing: "border-box", height: `${DOT_PX}px`, width: `${DOT_PX}px` },
  quietDot: { opacity: 0.7 },
  quiet: { opacity: 0.55 },
  stopSelected: { height: `${SELECTED_PX}px`, lineHeight: `${SELECTED_PX - 4}px`, width: `${SELECTED_PX}px` },
  stopOff: { backgroundColor: tokens.colorNeutralBackground1, ...shorthands.borderColor(tokens.colorPaletteDarkOrangeForeground1), color: tokens.colorPaletteDarkOrangeForeground1 },
  end: { ":focus-visible": { outlineColor: tokens.colorStrokeFocus2, outlineStyle: "solid", outlineWidth: "2px" }, backgroundColor: tokens.colorNeutralBackground1, borderRadius: "5px", ...shorthands.borderStyle("solid"), ...shorthands.borderWidth("2px"), fontSize: tokens.fontSizeBase100, fontWeight: tokens.fontWeightBold, height: `${END_PX}px`, lineHeight: `${END_PX - 4}px`, width: `${END_PX}px` },
  endDashed: { ...shorthands.borderStyle("dashed") },
  diamond: { backgroundColor: tokens.colorNeutralBackground1, ...shorthands.border("2px", "solid", tokens.colorNeutralForeground2), borderRadius: "2px", height: `${DIAMOND_PX}px`, position: "relative", transform: "rotate(45deg)", width: `${DIAMOND_PX}px`, "::after": { backgroundColor: tokens.colorPaletteDarkOrangeForeground1, borderRadius: "1px", content: '""', height: "4px", insetBlockStart: "3px", insetInlineStart: "3px", position: "absolute", width: "4px" } },
  diamondSelected: { boxShadow: `0 0 0 2px ${tokens.colorNeutralBackground1}, 0 0 0 4px ${tokens.colorBrandStroke1}` },
  tip: { display: "block", fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
  // A line breaks between its parts, never inside one, and no line ends on the dot.
  tipPart: { display: "inline-block", whiteSpace: "nowrap" },
  tipWide: { maxWidth: `${TIP_WIDTH_PX}px` },
  tipSoft: { color: tokens.colorNeutralForeground2, display: "block", fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
  // Over the map's own controls (the zoom buttons, zIndex 2): a card that opens near them keeps its Close button.
  card: { zIndex: 3, boxSizing: "border-box", display: "flex", flexDirection: "column", padding: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalS, width: `${CARD_WIDTH_PX}px` },
  // In a short map the card's title and its lines stay; its rows scroll.
  cardScroll: { flexShrink: 0, minHeight: "72px", overflowX: "hidden", overflowY: "auto" },
  cardScrolls: { flexShrink: 1 },
  cardFixed: { flexShrink: 0 },
  footPart: { whiteSpace: "nowrap" },
  cardHead: { alignItems: "center", columnGap: tokens.spacingHorizontalS, display: "flex" },
  cardTitle: { flexGrow: 1, fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, lineHeight: tokens.lineHeightBase300, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  cardDisc: { cursor: "default", flexShrink: 0 },
  cardLine: { color: tokens.colorNeutralForeground2, display: "block", fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
  // The break taken at the stop: the cup before its line, in the line's tone; late in the warning tone with its glyph. The
  // glyph sits on the first line when the line wraps, as a MessageBar's.
  cardBreak: { display: "flex", alignItems: "flex-start", columnGap: tokens.spacingHorizontalXS, "& svg": { flexShrink: 0, color: tokens.colorNeutralForeground3 } },
  cardBreakLate: { color: tokens.colorStatusWarningForeground1, "& svg": { color: tokens.colorStatusWarningForeground1 } },
  menuIcon: { display: "inline-flex" },
  // In review: a stop before the run, at its place: a hollow disc with a dashed neutral border (its number then, with Before alone).
  was: { backgroundColor: tokens.colorNeutralBackground1, ...shorthands.borderColor(tokens.colorNeutralForeground1), ...shorthands.borderStyle("dashed"), color: tokens.colorNeutralForeground1 },
  // Where moved work went or came from, beside its disc: a quiet tag that takes no pointer of its own.
  // A break taken at the stop: a 14 px badge at the disc's lower right, the cup on the map's ground, ringed like the disc.
  breakBadge: {
    position: "absolute",
    insetInlineEnd: "-6px",
    insetBlockEnd: "-6px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    width: "14px",
    height: "14px",
    borderRadius: tokens.borderRadiusCircular,
    ...shorthands.borderWidth("1px"),
    ...shorthands.borderStyle("solid"),
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground2,
    pointerEvents: "none",
  },
  breakBadgeLate: { color: tokens.colorStatusWarningForeground1 },
  moved: {
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.border(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow2,
    color: tokens.colorNeutralForeground1,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightRegular,
    insetBlockStart: "50%",
    insetInlineStart: "calc(100% + 4px)",
    lineHeight: tokens.lineHeightBase200,
    paddingBlock: "1px",
    paddingInline: tokens.spacingHorizontalSNudge,
    pointerEvents: "none",
    position: "absolute",
    transform: "translateY(-50%)",
    whiteSpace: "nowrap",
  },
  // The comparison, in the map's lower leading corner, clear of the credit in the trailing one.
  compare: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow8,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    insetBlockEnd: tokens.spacingVerticalXXL,
    insetInlineStart: tokens.spacingHorizontalM,
    maxWidth: "calc(100% - 24px)",
    paddingBlock: tokens.spacingVerticalS,
    paddingInline: tokens.spacingHorizontalM,
    position: "absolute",
    rowGap: tokens.spacingVerticalXS,
    width: `${COMPARE_WIDTH_PX}px`,
    zIndex: 2,
  },
  compareStrip: {
    alignItems: "center",
    backgroundColor: tokens.colorNeutralBackground1,
    ...shorthands.borderBottom(tokens.strokeWidthThin, "solid", tokens.colorNeutralStroke2),
    boxSizing: "border-box",
    columnGap: tokens.spacingHorizontalL,
    display: "flex",
    flexShrink: 0,
    flexWrap: "wrap",
    paddingBlock: tokens.spacingVerticalXS,
    paddingInline: tokens.spacingHorizontalM,
    rowGap: "2px",
  },
  compareRowsStrip: { gridTemplateColumns: "auto auto auto auto" },
  compareHead: { alignItems: "center", columnGap: tokens.spacingHorizontalS, display: "flex", minWidth: 0 },
  compareTitle: { fontSize: tokens.fontSizeBase300, fontWeight: tokens.fontWeightSemibold, lineHeight: tokens.lineHeightBase300, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  compareRows: { columnGap: tokens.spacingHorizontalM, display: "grid", fontSize: tokens.fontSizeBase200, gridTemplateColumns: "auto 1fr", lineHeight: tokens.lineHeightBase200, rowGap: "2px" },
  compareLabel: { color: tokens.colorNeutralForeground2 },
  compareValue: { color: tokens.colorNeutralForeground1, fontVariantNumeric: "tabular-nums" },
  compareResult: { alignItems: "flex-start", columnGap: tokens.spacingHorizontalXS, display: "flex", fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, marginBlockStart: "2px" },
  compareLess: { color: tokens.colorStatusSuccessForeground1, fontWeight: tokens.fontWeightSemibold },
  compareMore: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
  compareSoft: { color: tokens.colorNeutralForeground2 },
  compareIcon: { display: "inline-flex", flexShrink: 0 },
});

type FileState =
  | { readonly kind: "loading" }
  | { readonly kind: "ready"; readonly file: PMTiles }
  | { readonly kind: "unreachable" }
  /** The organization's content security policy blocks the map file's host, or the host the map's pass is asked from. */
  | { readonly kind: "blocked"; readonly host: string }
  /** The environment has no Chrona connection: no pass, so no map. */
  | { readonly kind: "unconnected" };

/**
 * The map file, read once the panel opens (mapFile.ts): a map pass from Chrona, then the file's header with it, both
 * within MAP_LOAD_TIMEOUT_MS, else "The map can’t be reached". The pass is renewed while the panel is open and dropped
 * when it closes, when the read fails and on Try again. `fail` is the map's own report that a part of the file could
 * not be read.
 */
function useMapFile(attempt: number, pass: PassAsk, documentOf: () => Document | undefined): { readonly state: FileState; readonly fail: () => void } {
  const [state, setState] = React.useState<FileState>({ kind: "loading" });
  const ask = React.useRef(pass);
  ask.current = pass;
  const failing = React.useRef<() => void>(() => undefined);
  React.useEffect(() => {
    let live = true;
    let host: string | undefined;
    setState({ kind: "loading" });
    const end = (next: FileState): void => {
      if (live) {
        live = false;
        clearTimeout(timer);
        keeper.stop();
        setState(next);
      }
    };
    const open = (held: MapPass): void => {
      host = new URL(held.address).host;
      const file = new PMTiles(new PassedSource(held.address, keeper, browserFileFetch, browserClock, rangeReadsSkipCache(navigator.userAgent)));
      file
        .getHeader()
        .then(() => {
          if (live) {
            clearTimeout(timer);
            setState({ file, kind: "ready" });
          }
          return undefined;
        })
        .catch((cause: unknown) => {
          if (live) console.error("Chrona Scheduler board: the map file could not be read.", cause);
          end({ kind: "unreachable" });
        });
    };
    // A renewed pass that names another address: the map file was refreshed, and the new one is opened.
    const keeper = new MapPassKeeper(
      () => ask.current(),
      browserClock,
      (next) => {
        if (live) open(next);
      },
    );
    const timer = setTimeout(() => {
      if (live) console.error(`Chrona Scheduler board: the map file did not answer in ${MAP_LOAD_TIMEOUT_MS / 1000} s.`);
      end({ kind: "unreachable" });
    }, MAP_LOAD_TIMEOUT_MS);
    // An organization that blocks the map's address: the browser says so on the panel's own document. The hosts it
    // names are kept, for an ask for the pass that got no answer (blockedHost).
    const owner = documentOf();
    const refused = new Set<string>();
    const blocked = (event: SecurityPolicyViolationEvent): void => {
      const named = hostOf(event.blockedURI);
      if (named !== undefined) {
        refused.add(named);
      }
      if (live && host !== undefined && event.blockedURI.includes(host)) {
        console.error("Chrona Scheduler board: the page's content security policy blocks the map file's address.", event.violatedDirective);
        end({ host, kind: "blocked" });
      }
    };
    owner?.addEventListener("securitypolicyviolation", blocked);
    failing.current = () => end({ kind: "unreachable" });
    void keeper.start().then((answer) => {
      if (!live) {
        return undefined;
      }
      if (answer.ok) {
        open(answer.value);
      } else {
        console.error(`Chrona Scheduler board: the map was not shown; no map pass (${answer.detail}).`);
        // The browser reports a blocked address in a task of its own: read what it named one task later.
        setTimeout(() => {
          const named = blockedHost(answer, refused);
          end(named !== undefined ? { host: named, kind: "blocked" } : { kind: answer.cause === "unconnected" ? "unconnected" : "unreachable" });
        }, 0);
      }
      return undefined;
    });
    return () => {
      live = false;
      clearTimeout(timer);
      keeper.stop();
      owner?.removeEventListener("securitypolicyviolation", blocked);
    };
    // The document is the panel's own for the panel's life; the ask is read when it is made.
  }, [attempt]);
  const fail = React.useCallback(() => failing.current(), []);
  return { fail, state };
}

/** The box of the board's body, which the panel sizes itself in. */
function useBodyBox(panel: React.RefObject<HTMLElement>, tall: boolean): { readonly width: number; readonly height: number } | undefined {
  const [box, setBox] = React.useState<{ readonly width: number; readonly height: number } | undefined>(undefined);
  React.useEffect(() => {
    const body = panel.current?.closest<HTMLElement>(".chrona-sched__layout");
    if (!body) {
      return undefined;
    }
    // The width the view and the map share: the board's body less the side list beside them, so the map's half is half
    // of what the two have, and the view is never the narrower one (Matt 2026-11-25: "so the timeline always keeps at
    // least half").
    const list = body.querySelector<HTMLElement>(".chrona-sched__unscheduled");
    const measure = (): void => {
      // The height is read only for a panel under the view (`tall`): beside the view the panel does not use it, and
      // the board's body changes height with the form's scroll (boardSize.ts, endShrink).
      const now = { height: tall ? body.clientHeight : 0, width: body.clientWidth - (list?.offsetWidth ?? 0) };
      setBox((held) => (held && held.width === now.width && held.height === now.height ? held : now));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    if (list) {
      observer.observe(list);
    }
    return () => observer.disconnect();
  }, [panel, tall]);
  return box;
}

const element = (className: string, text: string, name: string): HTMLElement => {
  const made = document.createElement("div");
  made.className = className;
  made.textContent = text;
  made.setAttribute("role", "button");
  made.setAttribute("aria-label", name);
  made.tabIndex = -1;
  return made;
};

export function MapPanel(props: MapPanelProps): JSX.Element {
  const styles = useStyles();
  const { card: cardOf, counts, day, days, dark, expanded, lang, onSelect, routes, selected, stacked, strings, unscheduled, words } = props;
  const mountNode = useFullScreen()?.mountNode;
  const reducedMotion = usePrefersReducedMotion();
  const reduced = React.useRef(reducedMotion);
  reduced.current = reducedMotion;
  const panelRef = React.useRef<HTMLElement>(null);
  const mapRef = React.useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = React.useState(0);
  const { fail: fileFailed, state: file } = useMapFile(attempt, props.pass, () => panelRef.current?.ownerDocument);
  const body = useBodyBox(panelRef, stacked && !expanded);

  // ---------------------------------------------------------------- the panel's size
  const widths = body ? panelWidths(body.width) : undefined;
  const heights = body ? panelHeights(body.height) : undefined;
  // A stacked panel's height is the planner's for the visit; the width beside the view is kept (BoardApp).
  const [height, setHeight] = React.useState<number | undefined>(undefined);
  // The panel's parts around the map's own box: above and below it, and beside it (the panel's border).
  const [around, setAround] = React.useState<{ readonly chrome: number; readonly frame: number } | undefined>(undefined);
  // The width at which the map is as wide as the board's fitted height makes it tall: the panel is never narrower.
  const square = !expanded && !stacked && around && props.fits !== undefined ? props.fits - around.chrome + around.frame : undefined;
  const width = body ? panelWidthSquare(body.width, props.width, square) : undefined;
  const tall = heights ? (height === undefined ? heights.opens : Math.min(heights.max, Math.max(heights.min, height))) : undefined;
  const size: React.CSSProperties = expanded ? {} : stacked ? { height: tall } : { width };
  // Beside the view the map's own box is square (Matt 2026-11-25: "always be square"). What the panel needs is its
  // parts around the map and the map's width: where the board's fitted height gives its column less, the panel is
  // taller than the column and the board slides its map and foot line there (BoardApp, mapSizes); where it gives more, the panel is as
  // wide as the map is then tall (square, above).
  const mapBoxRef = React.useRef<HTMLDivElement>(null);
  const windowRef = React.useRef<HTMLDivElement>(null);
  const pinnedRef = React.useRef<HTMLDivElement>(null);
  const ownRef = React.useRef<HTMLDivElement>(null);
  const onNeeds = props.onNeeds;
  const beside = !expanded && !stacked;

  // ---------------------------------------------------------------- focus
  // The rows in focus and Only this route: the panel's own state for the visit; none is kept.
  const [focus, setFocus] = React.useState<MapFocus>(NO_FOCUS);
  // In review: which routes of the rows in focus are drawn. The panel's own state; a new review opens on Both.
  const review = props.review;
  const [show, setShow] = React.useState<ReviewShow>(REVIEW_OPENS);
  const reviewing = review !== undefined;
  React.useEffect(() => {
    if (!reviewing) setShow(REVIEW_OPENS);
  }, [reviewing]);
  const beforeOf = React.useMemo(() => new Map((review?.before ?? []).map((route) => [route.row, route])), [review]);
  /** What the map draws of a row: in review as the control says for a row in focus; else its route as it stands. */
  const drawsOf = React.useCallback((row: string) => (review ? reviewDraws(show, focus.rows.includes(row)) : undefined), [review, show, focus]);
  const actions = useBoardViewActions();
  if (!actions) {
    throw new Error("The map panel is drawn outside the board's panel beside the view.");
  }

  // ---------------------------------------------------------------- what the map draws
  const style = React.useMemo(() => mapStyle(dark, lang), [dark, lang]);
  const places = React.useMemo(() => placesOf(routes, unscheduled), [routes, unscheduled]);
  const shown = file.kind === "ready" && places.length > 0;
  // A map has been drawn in this panel: a later wait for its file keeps the map's square.
  const mapDrawn = React.useRef(false);
  if (shown) {
    mapDrawn.current = true;
  }
  /*
   * No map to draw: not connected, can't be reached, blocked, a day with nothing to place the map by, and the wait
   * for the map file before a first map has been drawn. Agent design, not ruled: beside the view the body is then
   * not square (Matt's square is the map's, 2026-11-25: "I asked for square so here this means height = width"; a
   * sentence is not a map). It fills what the column shows under the pinned rows, the panel tells the board it needs
   * no height of its own (no overhang, so nothing slides), and the sentence is centred in that body, in sight at
   * every offset of the form at which the body is tall enough for it; a shorter body starts at its first line and
   * scrolls to the rest (AGENTS.md 0.1: the failure shows where it happens). When the map arrives the body is
   * square again and the overhang returns.
   */
  const noMap = !shown && !(file.kind === "loading" && mapDrawn.current);
  // What the panel needs beside the view, told to the board (the sizes are explained where its refs are, above).
  React.useLayoutEffect(() => {
    const panel = panelRef.current;
    const box = mapBoxRef.current;
    const column = windowRef.current;
    const pinned = pinnedRef.current;
    const own = ownRef.current;
    if (!beside || !panel || !box || !column || !pinned || !own) {
      onNeeds(undefined);
      return undefined;
    }
    const measure = (): void => {
      // The column's height is the layout's; the panel's own parts around the map's box are the pinned rows (the
      // header and the routes row) and what the sliding box holds besides the map (the foot line). That box is taller
      // than its window where the column is shorter than the square needs.
      const height = panel.offsetHeight;
      const now = { chrome: height - column.clientHeight + pinned.offsetHeight + own.offsetHeight - box.clientHeight, frame: panel.offsetWidth - box.clientWidth };
      setAround((held) => (held && held.chrome === now.chrome && held.frame === now.frame ? held : now));
      // No map to draw: the panel needs no height of its own (noMap, above), so the board finds no overhang.
      onNeeds({ height, needed: noMap ? 0 : Math.round(now.chrome + box.clientWidth) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(pinned);
    observer.observe(own);
    observer.observe(box);
    return () => observer.disconnect();
  }, [beside, noMap, onNeeds]);
  React.useEffect(() => () => onNeeds(undefined), [onNeeds]);

  // ---------------------------------------------------------------- road lines
  // Matt 2026-11-23: "road lines count nothing"; "no!" to waking a container when a board opens. The lines are asked
  // only while the panel is open and shows a day (the panel says what it wants, and says nothing once it is closed),
  // never during a drag, never twice for the same route and stops in the board's visit: boardRoadLines.ts.
  const [linesRead, setLinesRead] = React.useState(0);
  const reader = props.lines;
  React.useEffect(() => {
    const unheard = reader.listen(() => setLinesRead((count) => count + 1));
    return () => {
      unheard();
      reader.close();
    };
  }, [reader]);
  // Each row's day as runs of places, the rows in focus apart: they are read first. A hidden row's lines are not asked.
  const wantedNow = React.useMemo(() => {
    const first: RouteRun[] = [];
    const rest: RouteRun[] = [];
    for (const route of routes) {
      if (routeStrength(focus, route.row) !== "hidden") {
        const draws = drawsOf(route.row);
        if (!draws || draws.proposed) (focus.rows.includes(route.row) ? first : rest).push(...routeRuns(route, day));
        // In review, a row in focus before the run: its own runs, beside the proposed ones (boardMapReview.ts, BEFORE_SLOT).
        const was = draws?.before ? beforeOf.get(route.row) : undefined;
        if (was) first.push(...routeRuns(was, beforeDay(day)));
      }
    }
    return { first, rest };
  }, [routes, focus, day, drawsOf, beforeOf]);
  // A drag draws the board's rows as the drop would leave them: the map keeps the lines of the routes as saved.
  const wantedHeld = React.useRef(wantedNow);
  if (!props.dragging) {
    wantedHeld.current = wantedNow;
  }
  const wanted = wantedHeld.current;
  React.useEffect(() => {
    reader.want(shown ? wanted.first : [], shown ? wanted.rest : [], props.dragging);
  }, [reader, wanted, shown, props.dragging]);
  const lines = React.useMemo(() => linesSummary([...wanted.first, ...wanted.rest], (key) => reader.stateOf(key)), [reader, wanted, linesRead]);
  const routeOf = React.useMemo(() => new Map(routes.map((route) => [route.row, route])), [routes]);
  const legs = React.useMemo(() => new Map(lines.legs.map((leg): [string, DrawnLeg] => [leg.key, leg])), [lines.legs]);
  const canvasLines = React.useMemo<CanvasLine[]>(
    () =>
      lines.legs.flatMap((leg): CanvasLine[] => {
        if (isBeforeKey(leg.key)) {
          // A route before the run: dotted and neutral, under the proposed lines.
          return [{ before: true, color: style.before, home: leg.to.kind === "end", key: leg.key, points: leg.points, row: leg.row, strength: "strong" }];
        }
        const route = routeOf.get(leg.row);
        return route ? [{ color: route.color, home: leg.to.kind === "end", key: leg.key, points: leg.points, row: leg.row, strength: routeStrength(focus, leg.row) === "quiet" ? ("quiet" as const) : ("strong" as const) }] : [];
      }),
    [lines.legs, routeOf, focus, style.before],
  );
  // The stops Chrona's source can't put on a road: drawn as a place not on the map, as a stop marked so on the board.
  const offStops = React.useMemo(() => new Set(lines.offMap.flatMap((one) => (one.node.kind === "stop" ? [one.node.id] : []))), [lines.offMap]);
  // What a fit takes in: the rows in focus, else everything the map draws; with their road lines, so a road that swings wide stays in view.
  const fits = React.useMemo(
    () => [
      ...fitPlaces(routes, unscheduled, focus),
      // In review, the routes before the run of the rows in focus that the map draws.
      ...placesOf(focus.rows.flatMap((row) => (drawsOf(row)?.before ? [beforeOf.get(row)].filter((one): one is PanelRoute => one !== undefined) : [])), []),
      ...lines.legs.filter((leg) => focus.rows.length === 0 || focus.rows.includes(leg.row)).flatMap((leg) => legCorners(leg.points)),
    ],
    [routes, unscheduled, focus, lines.legs, drawsOf, beforeOf],
  );
  const placesRef = React.useRef(fits);
  placesRef.current = fits;
  const last = selected[selected.length - 1];
  /** A stop's tooltip; in review, a stop that joined a row in focus also says where it was before the run. */
  const stopTipOf = (stop: MapStop, route: PanelRoute): Tip => {
    const [first, second] = props.stopTip(stop, route);
    const label = drawsOf(route.row)?.joining ? review?.joining.get(stop.id)?.text : undefined;
    const line = label === undefined ? first : `${first} · ${label}`;
    return second === undefined ? [line] : [line, second];
  };
  /** A stop before the run: its tooltip said as before, and where the work went when it left the row. */
  const wasTipOf = (stop: MapStop, route: PanelRoute): Tip => {
    const [first, second] = props.stopTip(stop, route);
    const line = fill(words.sbMapBeforeTip, { what: first });
    const label = review?.leaving.get(stop.id) ?? second;
    return label === undefined ? [line] : [line, label];
  };
  const marks = React.useMemo<CanvasMark[]>(() => {
    const made: CanvasMark[] = [];
    const say = (tip: Tip): string => tip.join(", ");
    for (const route of routes) {
      const strength = routeStrength(focus, route.row);
      const quiet = strength === "quiet";
      if (strength !== "hidden") {
        if (route.start) {
          const tip = say(props.endTip(route, route.end ? "start" : "both"));
          made.push({ element: () => endMark(styles, route, false, tip, quiet, dark), key: `start:${route.row}`, look: `${route.color}|${route.initials}|${quiet}|${dark}|${tip}`, order: quiet ? MARK_ORDER.quietEnd : MARK_ORDER.end, point: route.start, sizePx: END_PX });
        }
        if (route.end) {
          const tip = say(props.endTip(route, "end"));
          made.push({ element: () => endMark(styles, route, true, tip, quiet, dark), key: `end:${route.row}`, look: `${route.color}|${route.initials}|${quiet}|${dark}|${tip}`, order: quiet ? MARK_ORDER.quietEnd : MARK_ORDER.end, point: route.end, sizePx: END_PX });
        }
      }
      const draws = drawsOf(route.row);
      for (const saved of route.stops) {
        // In review with Before alone, a row in focus shows its stops before the run in place of the proposed ones.
        if (!saved.place || (draws && !draws.proposed)) {
          continue;
        }
        const place = saved.place;
        const stop = offStops.has(saved.id) && !saved.notOnMap ? { ...saved, notOnMap: true } : saved;
        const picked = selected.includes(stop.id);
        const look = stopLook(focus, route.row, picked, counts.stops);
        if (look === "hidden") {
          continue;
        }
        // Work that joined a row in focus says where it was before the run.
        const joined = draws?.joining ? review?.joining.get(stop.id) : undefined;
        const label = joined?.tagged ? joined.text : undefined;
        const tip = say(stopTipOf(stop, route));
        made.push(
          look === "dot"
            ? { element: () => dotMark(styles, stop, route, style.ring, tip, quiet), key: `stop:${stop.id}`, look: `dot|${route.color}|${quiet}|${stop.notOnMap}|${style.ring}|${tip}`, order: MARK_ORDER.quietStop, point: place, sizePx: STOP_PX }
            : {
                element: () => stopMark(styles, stop, route, picked, style.ring, tip, label, props.breakAt?.(stop, route)),
                key: `stop:${stop.id}`,
                look: `${route.color}|${stop.number}|${picked}|${stop.notOnMap}|${style.ring}|${tip}|${label ?? ""}|${props.breakAt?.(stop, route) ?? ""}`,
                order: picked ? MARK_ORDER.selected : MARK_ORDER.stop,
                point: place,
                sizePx: picked ? SELECTED_PX : STOP_PX,
              },
        );
      }
      // In review, a row in focus before the run: the work that left it as hollow discs labelled where it went; with
      // Before alone, every stop of its day then, numbered as it was.
      const was = draws && (draws.leaving || draws.beforeNumbers) ? beforeOf.get(route.row) : undefined;
      for (const stop of was?.stops ?? []) {
        const label = review?.leaving.get(stop.id);
        if (!stop.place || !was || (!draws?.beforeNumbers && label === undefined)) {
          continue;
        }
        const numbered = draws?.beforeNumbers === true;
        const tip = say(wasTipOf(stop, was));
        made.push({ element: () => wasMark(styles, stop, was, numbered, tip, label), key: `${WAS}${stop.id}`, look: `was|${numbered}|${stop.number}|${tip}|${label ?? ""}`, order: MARK_ORDER.was, point: stop.place, sizePx: STOP_PX });
      }
    }
    const open = unscheduledStrength(focus);
    for (const one of unscheduled) {
      if (!one.place) {
        continue;
      }
      const picked = selected.includes(one.id);
      // The selected item is always drawn, also with Only this route on.
      if (open === "hidden" && !picked) {
        continue;
      }
      const quiet = open !== "strong" && !picked;
      const tip = say(props.unscheduledTip(one.id));
      made.push({ element: () => diamondMark(styles, one.id, picked, tip, quiet), key: `open:${one.id}`, look: `${picked}|${quiet}|${tip}`, order: picked ? MARK_ORDER.selected : MARK_ORDER.unscheduled, point: one.place, sizePx: DIAMOND_PX });
    }
    return made;
    // The tooltips' words change with the routes and the language, which `routes`, `unscheduled` and `words` carry.
  }, [routes, unscheduled, selected, style.ring, styles, words, focus, counts.stops, dark, offStops, drawsOf, beforeOf, review]);

  /** What a mark's key names: a stop with its route, a row's end, or unscheduled work. */
  const named = React.useCallback(
    (
      key: string,
    ):
      | { readonly kind: "stop"; readonly stop: MapStop; readonly route: PanelRoute }
      | { readonly kind: "was"; readonly stop: MapStop; readonly route: PanelRoute }
      | { readonly kind: "end"; readonly route: PanelRoute; readonly which: "start" | "end" | "both" }
      | { readonly kind: "open"; readonly id: string }
      | undefined => {
      const [kind, id] = [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)];
      if (kind === "open") {
        return { id, kind: "open" };
      }
      if (`${kind}:` === WAS) {
        // A stop of a row's day before the run, in review.
        for (const route of review?.before ?? []) {
          const stop = route.stops.find((one) => one.id === id);
          if (stop) return { kind: "was", route, stop };
        }
        return undefined;
      }
      for (const route of routes) {
        if ((kind === "start" || kind === "end") && route.row === id) {
          return { kind: "end", route, which: kind === "end" ? "end" : route.end ? "start" : "both" };
        }
        const stop = kind === "stop" ? route.stops.find((one) => one.id === id) : undefined;
        if (stop) {
          return { kind: "stop", route, stop };
        }
      }
      return undefined;
    },
    [routes, review],
  );
  // The stops the keyboard walks: those of the rows in focus, every row's with none in focus.
  const walk = React.useMemo(() => walkStops(routes, focus), [routes, focus]);

  // ---------------------------------------------------------------- tooltip, card, menu, hint
  const [tip, setTip] = React.useState<{ readonly key: string; readonly target: HTMLElement | PointerPlace } | undefined>(undefined);
  const tipTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const tipLeft = React.useRef(0);
  const [card, setCard] = React.useState<string | undefined>(undefined);
  const [cardTarget, setCardTarget] = React.useState<HTMLElement | undefined>(undefined);
  const cardAt = React.useRef<PositioningImperativeRef>(null);
  // The map's own small menu, on a start or an end place: where it opens, in the panel.
  const [menu, setMenu] = React.useState<{ readonly row: string; readonly start: boolean; readonly x: number; readonly y: number } | undefined>(undefined);
  const [hint, setHint] = React.useState(false);
  const hintTimer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  React.useEffect(
    () => () => {
      clearTimeout(tipTimer.current);
      clearTimeout(hintTimer.current);
    },
    [],
  );
  // What the map's own listeners read: the panel as it is drawn now.
  const live = React.useRef({ actions, focus, legs, named, onSelect, selected, walk });
  live.current = { actions, focus, legs, named, onSelect, selected, walk };
  // The mark whose menu was asked for: it shows no tooltip again until the pointer or the keyboard has left it.
  const tipHeld = React.useRef<{ readonly key: string; readonly at: number } | undefined>(undefined);
  // The mark the pointer or the keyboard is on now: its tooltip comes back once a move of the map has ended.
  const tipOn = React.useRef<{ readonly key: string; readonly target: HTMLElement } | undefined>(undefined);
  // The leg the pointer is on now, and where: a line has no element of its own, so its tooltip comes back where the pointer still is.
  const lineOn = React.useRef<{ readonly key: string; readonly at: { readonly clientX: number; readonly clientY: number } } | undefined>(undefined);
  // A selection the map made to open an item's menu: it moves no focus and no map under the menu.
  const menuSelect = React.useRef<string | undefined>(undefined);

  // ---------------------------------------------------------------- the map
  const canvasRef = React.useRef<MapCanvas | undefined>(undefined);
  // The room a fit keeps clear for review's comparison card (at the map's foot) and its tags (at the trailing edge): set
  // as the panel is drawn, read at each fit.
  const fitRoom = React.useRef({ end: 0, foot: 0 });
  const view = React.useRef<MapView>("fitted");
  const [placed, setPlaced] = React.useState(false);
  /** One thing happened: the map fits, stays, reveals or keeps, by the rules, and the view is fitted or moved after. */
  const happened = React.useCallback((event: MapEvent, at?: MapPoint): void => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const move = mapMove(event, view.current);
    if (move === "fit" && placesRef.current.length > 0) {
      canvas.keepClear(fitRoom.current);
      // A new size is taken at once: the map is not seen sliding into a box that has already changed.
      canvas.fit(placesRef.current, event === "resize");
      view.current = viewAfter(move, view.current);
      setPlaced(true);
    } else if (move === "reveal" && at) {
      canvas.reveal(at);
    }
  }, []);
  const ready = file.kind === "ready" ? file.file : undefined;
  React.useEffect(() => {
    const container = mapRef.current;
    if (!ready || !container) {
      return undefined;
    }
    /** The keyboard goes to a stop of the walk: it takes the focus, comes into view and says what a pointer over it shows. */
    const go = (index: number | undefined): void => {
      const stop = index === undefined ? undefined : live.current.walk[index];
      const key = stop === undefined ? undefined : `stop:${stop.id}`;
      const target = key === undefined ? undefined : canvas.elementOf(key);
      if (!stop || key === undefined || !target) {
        return;
      }
      target.focus({ preventScroll: true });
      if (stop.place) {
        canvas.reveal(stop.place);
      }
      // The map's own move hides a tooltip; once it has ended, the stop says its line again.
      clearTimeout(tipTimer.current);
      tipTimer.current = setTimeout(() => {
        const now = canvas.elementOf(key);
        if (now && now === now.ownerDocument.activeElement) setTip({ key, target: now });
      }, FIT_MS + TIP_DELAY_MS);
    };
    const markClick = (key: string, target: HTMLElement, several: boolean): void => {
      const now = live.current;
      const what = now.named(key);
      if (!what) {
        return;
      }
      if (what.kind === "open") {
        // Unscheduled work is in no row: it is selected in the side list, and its card opens.
        now.onSelect(what.id);
        now.actions.revealItem(what.id);
        setTip(undefined);
        setCard(key);
        return;
      }
      const row = what.route.row;
      if (several) {
        // Ctrl+click (Cmd on a Mac): the row joins the focus, or leaves it.
        setFocus((held) => focusToggle(held, row));
        return;
      }
      if (what.kind === "was") {
        // A stop before the run: its work is selected on the board, where the plan puts it, and its card opens here.
        // The focus stays on the row the planner is looking at.
        if (!now.selected.includes(what.stop.id)) {
          menuSelect.current = what.stop.id;
          now.onSelect(what.stop.id);
        }
        now.actions.revealItem(what.stop.id);
        setTip(undefined);
        setCard(key);
        return;
      }
      if (what.kind === "stop") {
        now.onSelect(what.stop.id);
        now.actions.revealItem(what.stop.id);
        setTip(undefined);
        setCard(key);
      } else {
        // A start or an end place: a tap shows what a pointer over it shows.
        setTip({ key, target });
      }
      setFocus((held) => focusOne(held, row));
    };
    const enter = (key: string, target: HTMLElement): void => {
      clearTimeout(tipTimer.current);
      if (tipHeld.current?.key === key) {
        return;
      }
      tipOn.current = { key, target };
      const show = (): void => setTip({ key, target });
      if (Date.now() - tipLeft.current < TIP_LINGER_MS) {
        show();
      } else {
        tipTimer.current = setTimeout(show, TIP_DELAY_MS);
      }
    };
    const canvas = new MapCanvas(
      container,
      ready,
      style,
      {
        groundClick: () => setCard(undefined),
        // A line: a click puts its row in focus (Ctrl+click adds it or takes it out) and says its leg, as a tap does;
        // the pointer over it shows the leg's tooltip where the pointer is; a right-click opens the route's menu.
        lineClick: (key, at, several) => {
          const leg = live.current.legs.get(key);
          if (!leg) {
            return;
          }
          clearTimeout(tipTimer.current);
          setTip({ key: `${LEG}${key}`, target: pointerPlace(at) });
          setFocus((held) => (several ? focusToggle(held, leg.row) : focusOne(held, leg.row)));
        },
        lineEnter: (key, at) => {
          clearTimeout(tipTimer.current);
          lineOn.current = { at, key };
          const show = (): void => setTip({ key: `${LEG}${key}`, target: pointerPlace(at) });
          if (Date.now() - tipLeft.current < TIP_LINGER_MS) {
            show();
          } else {
            tipTimer.current = setTimeout(show, TIP_DELAY_MS);
          }
        },
        lineLeave: () => {
          clearTimeout(tipTimer.current);
          lineOn.current = undefined;
          tipLeft.current = Date.now();
          setTip(undefined);
        },
        lineMenu: (key, at) => {
          const leg = live.current.legs.get(key);
          if (!leg) {
            return;
          }
          clearTimeout(tipTimer.current);
          setTip(undefined);
          const box = panelRef.current?.getBoundingClientRect();
          setMenu({ row: leg.row, start: false, x: at.clientX - (box?.left ?? 0), y: at.clientY - (box?.top ?? 0) });
        },
        // The tooltip follows the pointer along the line, a step at a time.
        lineOver: (key, at) => {
          lineOn.current = { at, key };
          setTip((held) => {
            if (held?.key !== `${LEG}${key}` || held.target instanceof HTMLElement) {
              return held;
            }
            const from = held.target.getBoundingClientRect();
            return Math.hypot(from.left - at.clientX, from.top - at.clientY) < TIP_FOLLOWS_PX ? held : { key: held.key, target: pointerPlace(at) };
          });
        },
        key: (event, mark) => {
          const now = live.current;
          if (event.altKey || event.metaKey || (event.ctrlKey && event.key !== "Enter" && event.key !== " ")) {
            return false;
          }
          const count = now.walk.length;
          if (mark === undefined) {
            // Enter on the map goes into the stops: the selected one when the walk holds it, else the first.
            if (event.key !== "Enter" || event.target !== container || count === 0) {
              return false;
            }
            const held = now.walk.findIndex((stop) => now.selected.includes(stop.id));
            go(held >= 0 ? held : walkStep(count, undefined, "next"));
            return true;
          }
          const at = now.walk.findIndex((stop) => `stop:${stop.id}` === mark);
          const from = at < 0 ? undefined : at;
          switch (event.key) {
            case "ArrowRight":
            case "ArrowDown":
              go(walkStep(count, from, "next"));
              return true;
            case "ArrowLeft":
            case "ArrowUp":
              go(walkStep(count, from, "previous"));
              return true;
            case "Home":
              go(walkStep(count, from, "first"));
              return true;
            case "End":
              go(walkStep(count, from, "last"));
              return true;
            case "Enter":
            case " ": {
              const target = canvas.elementOf(mark);
              if (target) {
                markClick(mark, target, event.ctrlKey);
              }
              return true;
            }
            default:
              return false;
          }
        },
        markClick,
        markDoubleClick: (key) => {
          const what = live.current.named(key);
          if (what?.kind === "stop" && what.stop.place) {
            view.current = "moved";
            canvas.toStreet(what.stop.place);
          }
        },
        markEnter: (key, target) => enter(key, target),
        // The pointer moves on a mark the panel does not know it is on (the mark was drawn again under it): as an entry.
        markOver: (key, target) => {
          if (tipOn.current?.key !== key) {
            enter(key, target);
          }
        },
        markLeave: () => {
          // The mark is drawn again as its menu opens (it is selected): that is no leaving.
          if (tipHeld.current && Date.now() - tipHeld.current.at > MENU_SETTLES_MS) {
            tipHeld.current = undefined;
          }
          tipOn.current = undefined;
          clearTimeout(tipTimer.current);
          tipLeft.current = Date.now();
          setTip(undefined);
        },
        markMenu: (key, _target, at) => {
          const now = live.current;
          const what = now.named(key);
          if (!what) {
            return;
          }
          clearTimeout(tipTimer.current);
          tipHeld.current = { at: Date.now(), key };
          tipOn.current = undefined;
          setTip(undefined);
          if (what.kind === "end") {
            const box = panelRef.current?.getBoundingClientRect();
            setMenu({ row: what.route.row, start: what.which !== "end", x: at.clientX - (box?.left ?? 0), y: at.clientY - (box?.top ?? 0) });
            return;
          }
          // A stop and unscheduled work open the board's own menu of the item, as a right-click on its bar does: the
          // item is selected first (inside a selection of several the selection stays, and the menu acts on it).
          const id = what.kind === "stop" || what.kind === "was" ? what.stop.id : what.id;
          if (!now.selected.includes(id)) {
            menuSelect.current = id;
            now.onSelect(id);
          }
          setCard(undefined);
          now.actions.openItemMenu(id, at);
        },
        moved: () => {
          view.current = "moved";
        },
        tileFailed: (cause) => {
          console.error("Chrona Scheduler board: a part of the map file could not be read.", cause);
          fileFailed();
        },
        viewChanged: () => {
          // A tooltip does not follow a moving map: it goes, and comes back on the mark still under the pointer or the
          // keyboard once the map is still.
          setTip(undefined);
          clearTimeout(tipTimer.current);
          tipTimer.current = setTimeout(() => {
            const on = tipOn.current;
            const now = on === undefined ? undefined : canvas.elementOf(on.key);
            if (on && now) {
              setTip({ key: on.key, target: now });
            } else if (lineOn.current) {
              // The pointer rests where it was: the leg now under it, if any, shows its tooltip there.
              const at = lineOn.current.at;
              const under = container.ownerDocument.elementFromPoint(at.clientX, at.clientY)?.getAttribute("data-leg");
              lineOn.current = under ? { at, key: under } : undefined;
              if (under) setTip({ key: `${LEG}${under}`, target: pointerPlace(at) });
            }
            keepCard.current();
          }, TIP_SETTLES_MS);
          cardAt.current?.updatePosition();
        },
        wheelPassed: () => {
          setHint(true);
          clearTimeout(hintTimer.current);
          hintTimer.current = setTimeout(() => setHint(false), WHEEL_HINT_MS);
        },
      },
      () => reduced.current,
      `${words.sbMap}. ${words.sbMapKeys}`,
    );
    canvasRef.current = canvas;
    view.current = "fitted";
    // The panel is resized, expanded or restored: the map keeps its centre and zoom, and fits again when it was fitted.
    // A fitted map fits again once the new size has settled (the width and the height: a bar over the board moves both).
    let settled: ReturnType<typeof setTimeout> | undefined;
    const observer = new ResizeObserver(() => {
      canvas.resized();
      clearTimeout(settled);
      settled = setTimeout(() => happened("resize"), RESIZE_SETTLES_MS);
    });
    observer.observe(container);
    return () => {
      clearTimeout(settled);
      observer.disconnect();
      canvasRef.current = undefined;
      setPlaced(false);
      canvas.destroy();
    };
    // The style is given at the start and changed by the effect below; the words name the map once.
  }, [ready, happened, fileFailed]);
  const drawnStyle = React.useRef(style);
  React.useEffect(() => {
    if (canvasRef.current && drawnStyle.current !== style) {
      canvasRef.current.restyle(style);
    }
    drawnStyle.current = style;
  }, [style, ready]);
  React.useEffect(() => {
    canvasRef.current?.draw(marks);
    setCardTarget(card === undefined ? undefined : canvasRef.current?.elementOf(card));
  }, [marks, ready, card]);
  React.useEffect(() => {
    canvasRef.current?.drawLines(canvasLines, style.ring);
  }, [canvasLines, style.ring, ready]);
  // Road lines arrive, or go: what is drawn changed, so a fitted map fits again and a map the planner moved stays.
  const legsDrawn = lines.legs.length;
  const legsFirst = React.useRef(true);
  React.useEffect(() => {
    if (legsFirst.current) {
      legsFirst.current = false;
      return;
    }
    if (canvasRef.current?.placed) {
      happened("data");
    }
  }, [legsDrawn, happened]);
  // The panel opens, and the day changes: the map fits what it shows.
  React.useEffect(() => happened("day"), [day, ready, happened]);
  // What the board holds changed: a fitted map fits again, a map the planner moved stays. Also the first places of a map that had none.
  const first = React.useRef(true);
  React.useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    happened(canvasRef.current?.placed ? "data" : "open");
  }, [props.revision, places.length > 0, happened]);
  // The focus moves to other rows, or is cleared: the map fits the rows in focus, or all.
  const focusKey = focus.rows.join("|");
  const focusFirst = React.useRef(true);
  React.useEffect(() => {
    if (focusFirst.current) {
      focusFirst.current = false;
      return;
    }
    happened("focus");
  }, [focusKey, happened]);
  // In review, what is drawn of the rows in focus changes: a fitted map fits again, a map the planner moved stays.
  const showFirst = React.useRef(true);
  React.useEffect(() => {
    if (showFirst.current) {
      showFirst.current = false;
      return;
    }
    happened("data");
  }, [show, happened]);
  // Only this route goes on: the map fits the route. It goes off: the map stays.
  const onlyFirst = React.useRef(true);
  React.useEffect(() => {
    if (onlyFirst.current) {
      onlyFirst.current = false;
      return;
    }
    happened(focus.only ? "onlyOn" : "onlyOff");
  }, [focus.only, happened]);
  // A row the board no longer has (filtered out) leaves the focus.
  const rowsKey = routes.map((route) => route.row).join("|");
  React.useEffect(() => {
    setFocus((held) => focusHeld(held, rowsKey === "" ? [] : rowsKey.split("|")));
  }, [rowsKey]);
  // The board's selection: its rows take the focus, and its stop comes into view. An item of another day waits for the
  // map's day to move to it.
  const selectedKey = selected.join("|");
  const followed = React.useRef("");
  React.useEffect(() => {
    // A cleared selection closes the card; the focus stays until it is cleared.
    if (last === undefined) {
      followed.current = "";
      setCard(undefined);
      return;
    }
    if (followed.current === selectedKey) {
      return;
    }
    const rowsOf = selected.flatMap((id) => routes.filter((route) => route.stops.some((stop) => stop.id === id)).map((route) => route.row));
    const at = routes.flatMap((route) => route.stops).find((one) => one.id === last)?.place ?? unscheduled.find((one) => one.id === last)?.place;
    if (rowsOf.length === 0 && at === undefined) {
      return;
    }
    followed.current = selectedKey;
    if (menuSelect.current === selectedKey) {
      menuSelect.current = undefined;
      return;
    }
    const next = focusRows(live.current.focus, rowsOf);
    if (next !== live.current.focus) {
      // The focus moved: the map fits its rows (the effect above).
      setFocus(next);
    } else if (at) {
      // Another item of the rows in focus: the map moves the least that brings its stop into view.
      happened("select", at);
    }
    // The routes are read when the selection or the day changes, not on every redraw of the same stops.
  }, [selectedKey, day, routes, happened]);
  // A card whose mark is gone (another day, a filtered row, a hidden route) closes.
  React.useEffect(() => {
    if (card !== undefined && !marks.some((mark) => mark.key === card)) {
      setCard(undefined);
    }
  }, [card, marks]);
  // A card that opens near the map's edge: the map moves the least that shows it whole. Asked again once the map is
  // still, since a fit that started with the card (its row took the focus) ends after it.
  const keepCard = React.useRef<() => void>(() => undefined);
  keepCard.current = (): void => {
    const surface = panelRef.current?.querySelector<HTMLElement>('[data-testid="scheduler-board-map-card"]');
    const map = mapRef.current?.getBoundingClientRect();
    if (card === undefined || !cardTarget || !surface || !map || !cardTarget.isConnected) {
      return;
    }
    const mark = cardTarget.getBoundingClientRect();
    const size = surface.getBoundingClientRect();
    // Where the card stands when it has the room: above the mark, centred on it; in a short map after the mark, level with it.
    const left = mark.left + mark.width / 2 - size.width / 2;
    const top = mark.top + mark.height / 2 - size.height / 2;
    const nudge =
      cardPlace(map.height) === "beside"
        ? cardNudge({ bottom: Math.max(mark.bottom, top + size.height), left: mark.left, right: mark.right + CARD_OFFSET_PX + size.width, top: Math.min(mark.top, top) }, map, CARD_MARGIN_PX)
        : cardNudge({ bottom: mark.bottom, left, right: left + size.width, top: mark.top - CARD_OFFSET_PX - size.height }, map, CARD_MARGIN_PX);
    canvasRef.current?.panBy(nudge.x, nudge.y);
  };
  React.useEffect(() => {
    const owner = panelRef.current?.ownerDocument.defaultView;
    if (card === undefined || !cardTarget || !owner) {
      return undefined;
    }
    const frame = owner.requestAnimationFrame(() => keepCard.current());
    return () => owner.cancelAnimationFrame(frame);
  }, [card, cardTarget]);
  // The view comes back from behind the expanded map where it was; when another item was selected meanwhile, the board
  // scrolls to it.
  const expandedWith = React.useRef<{ readonly last: string | undefined } | undefined>(expanded ? { last } : undefined);
  React.useEffect(() => {
    if (expanded) {
      expandedWith.current ??= { last };
      return;
    }
    const before = expandedWith.current;
    expandedWith.current = undefined;
    if (before && last !== undefined && last !== before.last) {
      live.current.actions.revealItem(last);
    }
  }, [expanded, last]);

  /** ✕, Escape and "All routes": one action. Every route back at full strength, Only this route off, the card closed, the map fitted to all. The board's selection is not changed. */
  const clearFocus = (): void => {
    setCard(undefined);
    setFocus(NO_FOCUS);
  };
  /** Escape, in order: closes a menu, closes a card, leaves the stops, clears the focus. */
  const onEscape = (event: React.KeyboardEvent<HTMLElement>): void => {
    const target = event.target as HTMLElement;
    // A key from a layer that only belongs to the panel in React's tree (the calendar, the routes list) is that layer's.
    if (event.key !== "Escape" || !panelRef.current?.contains(target)) {
      return;
    }
    const does = escapeDoes({ card: card !== undefined, focus: focus.rows.length > 0, menu: menu !== undefined, stops: target.closest("[data-map-key]") !== null });
    if (does === "card") {
      setCard(undefined);
    } else if (does === "stops") {
      canvasRef.current?.focus();
    } else if (does === "focus") {
      clearFocus();
    } else if (does === "nothing" && expanded) {
      // Expanded, the panel is the board's dialog and is drawn beside its layer in React's tree, so the layer does
      // not hear a key from a control of the panel: an Escape nothing above used closes the dialog here.
      props.onExpanded(false);
    }
    // The menu closes itself and gives the focus back.
  };
  // The board's view shows the map's day whenever that day changes, whatever changed it (other dates, Today, a
  // selection, a plan in review, the panel's own arrows), and when the map opens: the two never show different days.
  // A day the planner scrolled the view to is the view's already, so nothing moves then (scrollToDay).
  const revealDay = React.useRef(actions.revealMarkedDay);
  revealDay.current = actions.revealMarkedDay;
  React.useEffect(() => {
    if (day !== undefined) {
      revealDay.current();
    }
  }, [day]);
  /** The map's day picked in the panel (previous, next, the calendar): the board's view scrolls to that day, so its mark is in sight. */
  const pickDay = (next: string): void => {
    props.onDay(next);
    actions.revealMarkedDay();
  };

  // ---------------------------------------------------------------- the header
  const several = days.length > 1;
  const before = dayStep(days, day, -1);
  const after = dayStep(days, day, 1);
  const firstDay = days[0] ?? day;
  const lastDay = days[days.length - 1] ?? day;
  const empty = counts.stops === 0 && counts.unscheduled === 0;
  const tipOf = (key: string): Tip | undefined => {
    if (key.startsWith(LEG)) {
      const leg = legs.get(key.slice(LEG.length));
      if (leg && isBeforeKey(leg.key)) {
        // A leg of a route before the run: its own stops' numbers and saved trip, said as before.
        const route = beforeOf.get(leg.row);
        const [first, second] = route ? props.legTip(route, leg) : [undefined, undefined];
        return first === undefined ? undefined : second === undefined ? [fill(words.sbMapBeforeTip, { what: first })] : [fill(words.sbMapBeforeTip, { what: first }), second];
      }
      const route = leg ? routeOf.get(leg.row) : undefined;
      return leg && route ? props.legTip(route, leg) : undefined;
    }
    const what = named(key);
    return what === undefined ? undefined : what.kind === "stop" ? stopTipOf(what.stop, what.route) : what.kind === "was" ? wasTipOf(what.stop, what.route) : what.kind === "end" ? props.endTip(what.route, what.which) : props.unscheduledTip(what.id);
  };
  const tipLines = tip ? tipOf(tip.key) : undefined;
  const carded = card === undefined ? undefined : named(card);
  const cardModel = ((): PanelCard | undefined => {
    if (carded?.kind === "open") {
      return cardOf(carded.id, undefined);
    }
    if (carded?.kind !== "stop" && carded?.kind !== "was") {
      return undefined;
    }
    const model = cardOf(carded.stop.id, { route: carded.route, stop: carded.stop });
    if (carded.kind === "was") {
      // A stop before the run: its lines said as before, then where the plan puts the work.
      const [first, ...rest] = model.lines;
      const went = review?.leaving.get(carded.stop.id);
      return { ...model, lines: [...(first === undefined ? [] : [fill(words.sbMapBeforeTip, { what: first })]), ...rest, ...(went === undefined ? [] : [went])] };
    }
    // Work that joined a row says where it was before the run, as its tag does.
    const came = drawsOf(carded.route.row)?.joining ? review?.joining.get(carded.stop.id)?.text : undefined;
    return came === undefined ? model : { ...model, lines: [...model.lines, came] };
  })();
  const [creditBefore = "", creditAfter = ""] = words.sbMapAttribution.split("{name}");
  const compact = !expanded && !stacked && width !== undefined && width < COMPACT_UNDER_PX;
  // The work the map can't draw, by its id: the count in the foot line leads to it.
  const unplaced = [...routes.flatMap((route) => route.stops.filter((stop) => !stop.place).map((stop) => stop.id)), ...unscheduled.filter((item) => !item.place).map((item) => item.id)];
  const stopsOf = (count: number): string => (count === 1 ? words.sbMapFootStop : fill(words.sbMapFootStops, { count: String(count) }));
  // The foot line says what the map shows: every route; or the row in focus with its stops and its day's travel; or
  // how many rows are in focus; then what is hidden.
  const inFocus = routes.filter((route) => focus.rows.includes(route.row));
  const [oneInFocus] = inFocus;
  const hidden = hiddenRoutes(routes, focus);
  /** The row in focus: its stops and its day's travel; in review with Before alone, its day before the run, said as before. */
  const footOfOne = (route: PanelRoute): string => {
    const was = drawsOf(route.row)?.beforeNumbers ? beforeOf.get(route.row) : undefined;
    const shown = was ?? route;
    const line = shown.stops.length === 0 ? fill(words.sbMapFocusEmpty, { date: props.dayLabel(day), resource: shown.name }) : props.endTip(shown, "both")[0];
    return was ? fill(words.sbMapBeforeTip, { what: line }) : line;
  };
  const footParts = [
    ...(oneInFocus === undefined
      ? [counts.routes === 1 ? words.sbMapFootRoute : fill(words.sbMapFootRoutes, { count: String(counts.routes) }), stopsOf(counts.stops)]
      : inFocus.length === 1
        ? [footOfOne(oneInFocus)]
        : [fill(words.sbMapFootRoutes, { count: String(inFocus.length) }), stopsOf(inFocus.reduce((sum, route) => sum + route.stops.filter((stop) => stop.place).length, 0))]),
    ...(counts.unscheduled > 0 && unscheduledStrength(focus) !== "hidden" ? [fill(words.sbMapFootUnscheduled, { count: String(counts.unscheduled) })] : []),
    ...(lines.noLine > 0 ? [lines.noLine === 1 ? words.sbMapFootNoLineOne : fill(words.sbMapFootNoLine, { count: String(lines.noLine) })] : []),
    ...(hidden > 0 ? [hidden === 1 ? words.sbMapHiddenOne : fill(words.sbMapHidden, { count: String(hidden) })] : []),
  ];
  // Why routes have no line, each cause in its own sentence over the map; Try again where a new read can help.
  const regionWords: Record<TravelRegion, string> = { au: words.sbRegionAu, eu: words.sbRegionEu, na: words.sbRegionNa, nz: words.sbRegionNz };
  const routesOf = (count: number, one: string, many: string): string => (count === 1 ? one : fill(many, { count: String(count) }));
  const sayNotice = (notice: RoadNotice): string => {
    switch (notice.kind) {
      case "unconnected":
        return words.sbMapNoAccount;
      case "outside":
        return words.sbMapOutside;
      case "mixed":
        return fill(words.sbMapMixed, { regions: notice.regions.map((region) => regionWords[region]).join(", "), resource: routeOf.get(notice.row)?.name ?? "" });
      case "noRoad":
        return fill(words.sbMapNoRoad, { resource: routeOf.get(notice.row)?.name ?? "" });
      case "limit": {
        const time = notice.retryAt === undefined ? undefined : props.timeLabel(notice.retryAt);
        return time === undefined ? words.sbMapRoadsLimitSoon : fill(words.sbMapRoadsLimit, { time });
      }
      case "starting":
        return words.sbMapRoadsStarting;
      case "busy":
        return words.sbMapRoadsBusy;
      case "failed":
      case "notSetUp":
        return routesOf(notice.routes, words.sbMapRoadsFailedOne, words.sbMapRoadsFailed);
      case "unreadable":
        return routesOf(notice.routes, words.sbMapRoadsUnreadableOne, words.sbMapRoadsUnreadable);
      default:
        return routesOf(notice.routes, words.sbMapRoadsSlowOne, words.sbMapRoadsSlow);
    }
  };
  // The board's own read of the stored travel says some places lie in no region: the same sentence, said once.
  const notices: readonly RoadNotice[] = props.outside && !lines.notices.some((one) => one.kind === "outside") ? [{ kind: "outside", retry: false }, ...lines.notices] : lines.notices;
  // At the source's limit, Try again waits for the time the source names: before it a new read is refused again.
  const waitsUntil = notices.every((one) => !one.retry || (one.kind === "limit" && one.retryAt !== undefined && one.retryAt > Date.now())) ? Math.max(0, ...notices.map((one) => (one.kind === "limit" && one.retryAt !== undefined ? one.retryAt : 0))) : 0;
  // The places not on the map, by the stop or the row's end they are: each with the trips it leaves undrawn.
  const offPlaces = [
    ...lines.offMap.map((one) => {
      const route = routeOf.get(one.row);
      const stop = one.node.kind === "stop" ? one.node.id : undefined;
      const place = stop !== undefined ? route?.stops.find((held) => held.id === stop)?.place : one.node.kind === "start" ? route?.start : (route?.end ?? route?.start);
      return { key: `${one.row}:${stop ?? one.node.kind}`, name: stop !== undefined ? props.nameOf(stop) : `${route?.name ?? ""} · ${one.node.kind === "start" ? words.sbMapStart : words.sbMapEnd}`, place, trips: one.trips };
    }),
    // A stop the board marks as not on the map whose lines are not read (yet): the trips at it in its run.
    ...counts.notOnMap
      .filter((id) => !offStops.has(id))
      .map((id) => {
        const run = [...wanted.first, ...wanted.rest].find((one) => one.nodes.some((node) => node.kind === "stop" && node.id === id));
        const at = run ? run.nodes.findIndex((node) => node.kind === "stop" && node.id === id) : -1;
        return { key: id, name: props.nameOf(id), place: routes.flatMap((route) => route.stops).find((held) => held.id === id)?.place, trips: run ? (at > 0 ? 1 : 0) + (at < run.nodes.length - 1 ? 1 : 0) : 0 };
      }),
  ];
  // In review, the comparison of the rows in focus, else of every row: before the run and as proposed.
  const compareRows = focus.rows.length > 0 ? focus.rows : routes.map((route) => route.row);
  const compared = review && shown ? review.compare(compareRows) : undefined;
  const compareTitle = inFocus.length === 0 ? words.sbMapAllRoutes : inFocus.length === 1 ? (oneInFocus?.name ?? "") : fill(words.sbMapFootRoutes, { count: String(inFocus.length) });
  // A fit keeps the card's room clear at the map's foot, so no stop it fits to lies under the card.
  const compareRef = React.useRef<HTMLElement>(null);
  // Before the card is first drawn its height is not known: a card of four lines stands for it.
  const compareDrawn = compareRef.current?.offsetHeight ?? 0;
  fitRoom.current = {
    end: review && focus.rows.length > 0 ? MOVED_TAG_PX : 0,
    foot: compared && !(stacked && !expanded) ? (compareDrawn > 0 ? compareDrawn : COMPARE_LINES_PX) + COMPARE_GAP_PX : 0,
  };
  // On a short map (the board stacked under 900 px) the card would cover the routes it compares: it stands as a strip
  // between the header and the map instead, with the same lines.
  const compareStrip = stacked && !expanded;
  const compareCard = (strip: boolean): JSX.Element | null =>
    compared ? (
      <section aria-label={words.sbMapCompare} className={strip ? styles.compareStrip : styles.compare} data-after-meters={compared.compared.proposed.travel.kind === "known" ? compared.compared.proposed.travel.meters : undefined} data-after-seconds={compared.compared.proposed.travel.kind === "known" ? compared.compared.proposed.travel.seconds : undefined} data-before-meters={compared.compared.before.travel.kind === "known" ? compared.compared.before.travel.meters : undefined} data-before-seconds={compared.compared.before.travel.kind === "known" ? compared.compared.before.travel.seconds : undefined} data-compare-rows={compareRows.join(" ")} data-testid="scheduler-board-map-compare" data-tone={compared.result.tone} ref={compareRef}>
        <div className={styles.compareHead}>
          {inFocus.slice(0, 3).map((route) => (
            <RouteKey color={route.color} dark={dark} initials={route.initials} key={route.row} />
          ))}
          <span className={styles.compareTitle} title={compareTitle}>
            {compareTitle}
          </span>
        </div>
        <div className={mergeClasses(styles.compareRows, strip && styles.compareRowsStrip)}>
          <span className={styles.compareLabel}>{words.sbMapBefore}</span>
          <span className={styles.compareValue} data-testid="scheduler-board-map-compare-before">
            {compared.before}
          </span>
          <span className={styles.compareLabel}>{words.sbMapProposed}</span>
          <span className={styles.compareValue} data-testid="scheduler-board-map-compare-proposed">
            {compared.proposed}
          </span>
        </div>
        <span className={mergeClasses(styles.compareResult, compared.result.tone === "less" ? styles.compareLess : compared.result.tone === "more" ? styles.compareMore : styles.compareSoft)} data-testid="scheduler-board-map-compare-result" role="status">
          {compared.result.tone === "less" ? (
            <span aria-hidden="true" className={styles.compareIcon}>
              <ArrowTrendingDown16Regular />
            </span>
          ) : compared.result.tone === "more" ? (
            <span aria-hidden="true" className={styles.compareIcon}>
              <ArrowTrending16Regular />
            </span>
          ) : null}
          {compared.result.text}
        </span>
        {focus.rows.length === 0 && !strip ? <span className={mergeClasses(styles.compareResult, styles.compareSoft)}>{words.sbMapComparePick}</span> : null}
      </section>
    ) : null;
  // The map's own small menu on a start or an end place and on a route's line: each item is also in the header.
  const menuRoute = menu ? routes.find((route) => route.row === menu.row) : undefined;
  const menuItems = ((): readonly ContextMenuItem[] => {
    if (!menu || !menuRoute) {
      return [];
    }
    const offered = routeMenu(focus, menu.row, menu.start && props.onOpenRow !== undefined);
    const icon = (node: JSX.Element): JSX.Element => <span className={styles.menuIcon}>{node}</span>;
    return offered.items.map((item): ContextMenuItem => {
      switch (item) {
        case "focus":
          return { icon: icon(<Eye20Regular />), id: "focus", label: words.sbMapMenuFocus, onSelect: () => setFocus((held) => focusOne(held, menu.row)) };
        case "showAll":
          return { icon: icon(<Eye20Regular />), id: "show-all", label: words.sbMapClearFocus, onSelect: clearFocus };
        case "only":
          return { ...(offered.onlyTicked ? { icon: icon(<Checkmark20Regular />) } : {}), id: offered.onlyTicked ? "only-on" : "only", label: words.sbMapOnlyRoute, onSelect: () => setFocus((held) => routeMenuOnly(held, menu.row)) };
        case "fit":
          return {
            icon: icon(<ZoomFit20Regular />),
            id: "fit",
            label: words.sbMapMenuFit,
            onSelect: () => {
              const at = [...placesOf([menuRoute], []), ...lines.legs.filter((leg) => leg.row === menu.row).flatMap((leg) => legCorners(leg.points))];
              if (at.length > 0 && canvasRef.current) {
                // The planner asked for this route: the map stays on it until they ask for something else.
                view.current = "moved";
                canvasRef.current.fit(at);
              }
            },
          };
        default:
          return { dividerBefore: true, icon: icon(<Open20Regular />), id: "open-record", label: strings.menuOpenRecord, onSelect: () => props.onOpenRow?.(menu.row) };
      }
    });
  })();
  const showIt = (place: MapPoint): void => {
    if (canvasRef.current) {
      view.current = "moved";
      canvasRef.current.toStreet(place);
    }
  };
  // The limit's time comes: Try again is offered again.
  React.useEffect(() => {
    if (waitsUntil <= Date.now()) {
      return undefined;
    }
    const timer = setTimeout(() => setLinesRead((count) => count + 1), waitsUntil - Date.now() + 500);
    return () => clearTimeout(timer);
  }, [waitsUntil]);

  return (
    <section
      aria-label={words.sbMap}
      className={mergeClasses(styles.panel, expanded && styles.grown)}
      data-map-day={day}
      data-map-focus={focus.rows.join(" ")}
      data-map-legs={lines.legs.length}
      data-map-lines={!shown ? "none" : lines.reading > 0 ? "reading" : notices.length > 0 ? "said" : "drawn"}
      data-map-no-line={lines.noLine}
      data-map-only={focus.only ? "true" : "false"}
      data-map-state={file.kind === "ready" ? (shown ? (placed ? "ready" : "placing") : "empty") : file.kind}
      data-testid="scheduler-board-map"
      onKeyDown={onEscape}
      ref={panelRef}
      style={size}
    >
      {stacked ? (
        heights && tall !== undefined ? (
          <VerticalSplitter
            ariaLabel={words.sbMapResize}
            className="chrona-sched__splitter--grip"
            defaultValue={heights.opens}
            max={heights.max}
            min={heights.min}
            onChange={(next) => {
              setHeight(next);
              if (expanded) props.onExpanded(false);
            }}
            orientation="horizontal"
            toWidth={(clientY) => (panelRef.current?.getBoundingClientRect().bottom ?? 0) - clientY}
            value={tall}
          />
        ) : null
      ) : widths && width !== undefined ? (
        <VerticalSplitter
          ariaLabel={words.sbMapResize}
          className="chrona-sched__splitter--grip"
          defaultValue={widths.opens}
          max={widths.max}
          min={Math.min(widths.max, Math.max(widths.min, square === undefined ? 0 : Math.round(square)))}
          onChange={(next) => {
            props.onWidth(next);
            if (expanded) props.onExpanded(false);
          }}
          toWidth={(clientX) => (panelRef.current?.getBoundingClientRect().right ?? 0) - clientX}
          value={width}
        />
      ) : null}
      <div className={beside ? styles.window : styles.through} ref={windowRef}>
      {/* Beside the view these two rows are pinned: they never slide (Matt 2026-12-11: "pin the map header too"; that the routes row is pinned with the header is agent design, not ruled). */}
      <div className={beside ? styles.pinned : styles.through} ref={pinnedRef}>
      <div className={styles.header}>
        {several ? (
          <React.Fragment>
            <Tooltip content={before === undefined ? fill(words.sbMapDayFirst, { date: props.dayLabel(firstDay) }) : words.sbMapPrevDay} mountNode={mountNode} relationship="label">
              <Button appearance="subtle" data-testid="scheduler-board-map-prev" disabledFocusable={before === undefined} icon={<ChevronLeft20Regular />} onClick={() => before !== undefined && pickDay(before)} />
            </Tooltip>
            <BoardDayPicker
              label={props.dayLabel(day)}
              max={props.dateOf(lastDay)}
              min={props.dateOf(firstDay)}
              note={fill(words.sbMapDayRange, { from: props.dayLabel(firstDay), to: props.dayLabel(lastDay) })}
              onPick={(date) => pickDay(props.keyOf(date))}
              testId="scheduler-board-map-day"
              today={props.today}
              tooltip={words.sbMapDayPick}
              value={props.dateOf(day)}
              weekStartsOn={props.weekStartsOn}
            />
            <Tooltip content={after === undefined ? fill(words.sbMapDayLast, { date: props.dayLabel(lastDay) }) : words.sbMapNextDay} mountNode={mountNode} relationship="label">
              <Button appearance="subtle" data-testid="scheduler-board-map-next" disabledFocusable={after === undefined} icon={<ChevronRight20Regular />} onClick={() => after !== undefined && pickDay(after)} />
            </Tooltip>
          </React.Fragment>
        ) : (
          <span className={styles.day} data-testid="scheduler-board-map-day">
            <span aria-hidden="true" className={styles.dayIcon}>
              <CalendarLtr20Regular />
            </span>
            {props.dayLabel(day)}
          </span>
        )}
        <span className={styles.grow} />
        <Tooltip content={words.sbMapFitTip} mountNode={mountNode} relationship="description">
          <Button appearance="subtle" aria-label={words.sbMapFit} data-testid="scheduler-board-map-fit" disabled={!shown} icon={<ZoomFit20Regular />} onClick={() => happened("fit")}>
            {compact ? null : words.sbMapFit}
          </Button>
        </Tooltip>
        <Tooltip content={expanded ? words.sbMapRestore : words.sbMapExpand} mountNode={mountNode} relationship="label">
          <Button appearance="subtle" data-map-expanded={expanded ? "true" : "false"} data-testid="scheduler-board-map-expand" icon={expanded ? <ArrowMinimize20Regular /> : <ArrowMaximize20Regular />} onClick={() => props.onExpanded(!expanded)} />
        </Tooltip>
        <Tooltip content={words.sbMapClose} mountNode={mountNode} relationship="label">
          <Button appearance="subtle" data-testid="scheduler-board-map-close" icon={<Dismiss20Regular />} onClick={props.onClose} />
        </Tooltip>
      </div>
      <MapRoutes
        dayLabel={props.dayLabel(day)}
        focus={focus}
        dark={dark}
        mountNode={mountNode}
        onClear={clearFocus}
        onOne={(row) => setFocus((held) => focusOne(held, row))}
        onOnly={(on) => setFocus((held) => focusOnly(held, on))}
        onToggle={(row) => setFocus((held) => focusToggle(held, row))}
        routes={routes.map((route) => ({ color: route.color, initials: route.initials, name: route.name, row: route.row, stops: route.stops.length }))}
        stopsOf={stopsOf}
        // No routes on the map: the picker and the switch say why, as Fit is off.
        unavailable={shown ? undefined : file.kind === "loading" ? words.sbMapLoading : file.kind === "unconnected" ? words.sbMapNotConnected : file.kind === "ready" ? fill(words.sbMapEmpty, { date: props.dayLabel(day) }) : words.sbMapUnreachable}
        {...(review ? { review: { offered: reviewShowOffered(focus), onShow: setShow, ownLine: (expanded || stacked ? (body?.width ?? 0) : (width ?? 0)) < REVIEW_ROW_UNDER_PX, show } } : {})}
        words={words}
      />
      </div>
      {compared && compareStrip ? compareCard(true) : null}
      {/* The window under the pinned rows, and in it the box the board slides (BoardApp, MAP_OWN): the square map and the foot line. */}
      <div className={beside ? styles.under : styles.through}>
      <div className={beside ? mergeClasses(styles.own, noMap && styles.ownFills) : styles.through} data-map-own="" ref={ownRef}>
      <div aria-busy={file.kind === "loading"} className={mergeClasses(styles.body, beside && !noMap && styles.besideBody)} ref={mapBoxRef}>
        {/* The map and everything over it: square beside the view also where the board is taller than the panel is wide (styles.square); with no map to draw, all of the body (noMap). */}
        <div className={beside ? (noMap ? styles.whole : styles.square) : styles.filled} data-map-box="">
        {file.kind === "ready" ? <div className={mergeClasses(styles.map, !shown && styles.hidden)} data-testid="scheduler-board-map-canvas" ref={mapRef} /> : null}
        {file.kind === "loading" ? (
          <div className={styles.inSight}>
            <BusyOverlay label={words.sbMapLoading} testId="scheduler-board-map-loading" />
          </div>
        ) : null}
        {file.kind === "unreachable" || file.kind === "blocked" ? (
          // No marks on an empty ground: the failure, what to do, and one more read on the button.
          <div className={styles.alone} data-testid="scheduler-board-map-failed" role="alert">
            <span aria-hidden="true" className={styles.failedIcon}>
              <ErrorCircle20Regular />
            </span>
            <span className={styles.aloneTitle}>{words.sbMapUnreachable}</span>
            <span className={styles.aloneText}>{file.kind === "blocked" ? fill(words.sbMapBlocked, { host: file.host }) : words.sbMapUnreachableDetail}</span>
            <Button data-testid="scheduler-board-map-retry" onClick={() => setAttempt((count) => count + 1)} size="small">
              {strings.tryAgain}
            </Button>
          </div>
        ) : null}
        {file.kind === "unconnected" ? (
          // No Chrona connection, so no map pass: the map file is read only with one. Try again can't help; connecting does.
          <div className={styles.alone} data-testid="scheduler-board-map-unconnected" role="status">
            <span className={styles.aloneTitle}>{words.sbMapNotConnected}</span>
            <span className={styles.aloneText}>{words.sbMapNotConnectedDetail}</span>
          </div>
        ) : null}
        {file.kind === "ready" && !shown ? (
          // Nothing to place the map by: the sentence alone. No place is borrowed to show a map.
          <div className={styles.alone} data-testid="scheduler-board-map-empty" role="status">
            <span className={styles.aloneTitle}>{fill(words.sbMapEmpty, { date: props.dayLabel(day) })}</span>
            <span className={styles.aloneText}>{words.sbMapEmptyDetail}</span>
          </div>
        ) : null}
        {shown ? (
          <React.Fragment>
            <div className={styles.says}>
              {lines.reading > 0 ? (
                <div className={mergeClasses(styles.say, styles.drawing)} data-testid="scheduler-board-map-drawing" role="status">
                  <Spinner size="tiny" />
                  {words.sbMapDrawing}
                </div>
              ) : null}
              {notices.length > 0 ? (
                <div className={mergeClasses(styles.say, styles.roads)} data-testid="scheduler-board-map-roads" role="status">
                  <span aria-hidden="true" className={styles.roadsIcon}>
                    <Warning20Regular />
                  </span>
                  <span className={styles.roadsText}>
                    {notices.map((notice, index) => (
                      <span data-road-notice={notice.kind} data-testid={notice.kind === "outside" ? "scheduler-board-map-outside" : undefined} key={index}>
                        {sayNotice(notice)}
                      </span>
                    ))}
                    {notices.some((one) => one.retry) ? (
                      <Button className={styles.roadsRetry} data-testid="scheduler-board-map-roads-retry" disabled={waitsUntil > Date.now()} onClick={() => reader.retry()} size="small">
                        {strings.tryAgain}
                      </Button>
                    ) : null}
                  </span>
                </div>
              ) : null}
              {empty ? (
                <div className={styles.say} data-testid="scheduler-board-map-empty" role="status">
                  <span className={styles.overTitle}>{fill(words.sbMapEmpty, { date: props.dayLabel(day) })}</span>
                  <span className={styles.overSoft}>{words.sbMapEmptyDetail}</span>
                </div>
              ) : null}
            </div>
            <div className={styles.zoom} data-map-zoom="">
              <Tooltip content={words.sbMapZoomIn} mountNode={mountNode} positioning="before" relationship="label">
                <Button
                  appearance="subtle"
                  data-testid="scheduler-board-map-zoom-in"
                  icon={<Add20Regular />}
                  onClick={() => {
                    view.current = "moved";
                    canvasRef.current?.zoomBy(1);
                  }}
                />
              </Tooltip>
              <Tooltip content={words.sbMapZoomOut} mountNode={mountNode} positioning="before" relationship="label">
                <Button
                  appearance="subtle"
                  data-testid="scheduler-board-map-zoom-out"
                  icon={<Subtract20Regular />}
                  onClick={() => {
                    view.current = "moved";
                    canvasRef.current?.zoomBy(-1);
                  }}
                />
              </Tooltip>
            </div>
            {hint ? (
              <div className={mergeClasses(styles.over, styles.hint)} data-testid="scheduler-board-map-wheel-hint" role="status">
                {words.sbMapWheelHint}
              </div>
            ) : null}
            {compared && !compareStrip ? compareCard(false) : null}
            <span className={styles.credit} data-testid="scheduler-board-map-credit">
              {creditBefore}
              <Link href={OPEN_STREET_MAP_COPYRIGHT} inline rel="noopener noreferrer" target="_blank">
                {OPEN_STREET_MAP}
              </Link>
              {creditAfter}
            </span>
          </React.Fragment>
        ) : null}
        {tip && tipLines && card !== tip.key ? (
          <Tooltip
            content={{
              className: styles.tipWide,
              children: (
              <React.Fragment>
                <span className={styles.tip}>
                  {tipLines[0].split(" · ").map((part, index) => (
                    <span className={styles.tipPart} key={index}>
                      {index === 0 ? part : `\u00a0· ${part}`}
                    </span>
                  ))}
                </span>
                {tipLines[1] !== undefined ? <span className={styles.tipSoft}>{tipLines[1]}</span> : null}
              </React.Fragment>
              ),
            }}
            mountNode={mountNode}
            positioning={{ position: "above", target: tip.target }}
            relationship="description"
            visible
            withArrow

          >
            <span data-testid="scheduler-board-map-tip-anchor" />
          </Tooltip>
        ) : null}
        {cardModel && cardTarget ? (
          <Popover inline onOpenChange={(_event, data) => !data.open && setCard(undefined)} open positioning={{ align: "center", offset: CARD_OFFSET_PX, position: cardPlace(mapRef.current?.clientHeight ?? 0) === "beside" ? "after" : "above", positioningRef: cardAt, target: cardTarget }} withArrow>
            <PopoverSurface aria-label={cardModel.title} className={styles.card} data-testid="scheduler-board-map-card" style={{ maxHeight: cardMaxHeight(mapRef.current?.clientHeight ?? 0) }}>
              <div className={mergeClasses(styles.cardHead, styles.cardFixed)}>
                {carded?.kind === "stop" || carded?.kind === "was" ? <StopDisc before={carded.kind === "was"} ring={style.ring} route={carded.route} stop={carded.stop} styles={styles} /> : <span aria-hidden="true" className={mergeClasses(styles.mark, styles.diamond, styles.cardDisc)} />}
                <span className={styles.cardTitle} title={cardModel.title}>
                  {cardModel.title}
                </span>
                <Button appearance="subtle" aria-label={strings.close} data-testid="scheduler-board-map-card-close" icon={<Dismiss16Regular />} onClick={() => setCard(undefined)} size="small" />
              </div>
              <div>
                {cardModel.lines.map((line) => (
                  <span className={styles.cardLine} key={line}>
                    {line}
                  </span>
                ))}
                {cardModel.breakLine ? (
                  <span className={mergeClasses(styles.cardLine, styles.cardBreak, cardModel.breakLine.look === "late" && styles.cardBreakLate)} data-late={cardModel.breakLine.look === "late" ? "" : undefined} data-skipped={cardModel.breakLine.look === "skipped" ? "" : undefined} data-testid="scheduler-board-map-card-break">
                    {cardModel.breakLine.look === "late" ? <Warning16Regular aria-hidden="true" /> : cardModel.breakLine.look === "skipped" ? <ArrowStepOver16Regular aria-hidden="true" /> : <DrinkCoffee16Regular aria-hidden="true" />}
                    <span>{keepWhole(cardModel.breakLine.text, cardModel.breakLine.keep)}</span>
                  </span>
                ) : null}
              </div>
              {cardModel.rows.length > 0 ? (
                <div className={mergeClasses(styles.cardScroll, styles.cardScrolls)}>
                  {/* The rows start under the renderer's own rule: the first row's rule would be a second one. */}
                  <HoverCardRows entries={cardModel.rows.map((row, index) => (index === 0 && row.rule ? { ...row, rule: false } : row))} testId="scheduler-board-map-card-rows" />
                </div>
              ) : null}
            </PopoverSurface>
          </Popover>
        ) : null}
        </div>
      </div>
      {shown ? (
        <div className={styles.foot} data-testid="scheduler-board-map-foot" role="status">
          {footParts.map((part, index) => (
            <Text className={styles.footPart} key={part} size={200}>
              {index < footParts.length - 1 || unplaced.length > 0 || props.otherDays.length > 0 ? `${part} ·` : part}
            </Text>
          ))}
          {unplaced.length > 0 ? (
            <Text className={styles.footPart} size={200}>
              <Link as="button" data-testid="scheduler-board-map-no-location" onClick={() => props.onSelectMany(unplaced)} title={unplaced.map(props.nameOf).join(", ")}>
                {fill(words.sbMapFootNoLocation, { count: String(unplaced.length) })}
              </Link>
              {props.otherDays.length > 0 ? " ·" : null}
            </Text>
          ) : null}
          {props.otherDays.length > 0 ? (
            <Text className={styles.footPart} size={200}>
              <Tooltip content={words.sbMapOtherDaysTip} mountNode={mountNode} relationship="description">
                <Link as="button" data-testid="scheduler-board-map-other-days" onClick={() => props.onSelectMany(props.otherDays)}>
                  {fill(words.sbMapFootOtherDays, { count: String(props.otherDays.length) })}
                </Link>
              </Tooltip>
            </Text>
          ) : null}
          {offPlaces.map((off) => {
            const place = off.place;
            return (
              <span className={styles.footWarn} data-testid="scheduler-board-map-not-on-map" key={off.key}>
                {off.trips === 0 ? fill(words.sbMapNotOnMapAlone, { work: off.name }) : off.trips === 1 ? fill(words.sbMapNotOnMapOne, { work: off.name }) : fill(words.sbMapNotOnMap, { count: String(off.trips), work: off.name })}
                {place ? (
                  <Link as="button" onClick={() => showIt(place)}>
                    {words.sbMapShowIt}
                  </Link>
                ) : null}
              </span>
            );
          })}
        </div>
      ) : null}
      </div>
      </div>
      </div>
      {menu && menuItems.length > 0 ? <ContextMenu items={menuItems} onClose={() => setMenu(undefined)} x={menu.x} y={menu.y} /> : null}
    </section>
  );
}

type Styles = ReturnType<typeof useStyles>;

/** A leg's tooltip is kept apart from a mark's by its key. */
const LEG = "leg:";
/** A stop before the run, in review, is kept apart from its proposed stop by its key. */
const WAS = "was:";
/** A leg's tooltip moves with the pointer once the pointer is this far from where it stands. */
const TIP_FOLLOWS_PX = 24;

/** Where the pointer is, as something a tooltip can stand at: a line has no element of its own to point to. */
interface PointerPlace {
  getBoundingClientRect(): { readonly x: number; readonly y: number; readonly top: number; readonly left: number; readonly bottom: number; readonly right: number; readonly width: number; readonly height: number };
}
const pointerPlace = (at: { readonly clientX: number; readonly clientY: number }): PointerPlace => ({
  getBoundingClientRect: () => ({ bottom: at.clientY, height: 0, left: at.clientX, right: at.clientX, top: at.clientY, width: 0, x: at.clientX, y: at.clientY }),
});

function endMark(styles: Styles, route: PanelRoute, end: boolean, name: string, quiet: boolean, dark: boolean): HTMLElement {
  const made = element(mergeClasses(styles.mark, styles.end, end && styles.endDashed, quiet && styles.quiet), route.initials, name);
  made.dataset.strength = quiet ? "quiet" : "strong";
  made.style.borderColor = keyColor(route.color, dark);
  made.style.color = tokens.colorNeutralForeground1;
  made.dataset.mapMark = end ? "end" : "start";
  made.dataset.row = route.row;
  return made;
}

/** Where moved work went or came from, in review: a tag beside its disc. */
function movedTag(styles: Styles, made: HTMLElement, label: string | undefined): void {
  if (label === undefined) {
    return;
  }
  const tag = document.createElement("span");
  tag.className = styles.moved;
  tag.textContent = label;
  tag.setAttribute("aria-hidden", "true");
  tag.dataset.testid = "scheduler-board-map-moved";
  made.appendChild(tag);
  made.dataset.moved = label;
}

/** The cup of a break badge: a small glyph in currentColor (the board's glyph pattern), drawn in the map's own elements. */
const CUP_SVG = '<svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10"><path d="M2 4h6v3.5A2.5 2.5 0 0 1 5.5 10h-1A2.5 2.5 0 0 1 2 7.5V4Zm6 .75h.75a1.25 1.25 0 0 1 0 2.5H8" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linejoin="round"/></svg>';
const LATE_SVG = '<svg aria-hidden="true" viewBox="0 0 12 12" width="10" height="10"><path d="M6 1.5 11 10.5H1L6 1.5Z" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="M6 5v2.3M6 8.6v.3" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/></svg>';

function stopMark(styles: Styles, stop: MapStop, route: PanelRoute, picked: boolean, ring: string, name: string, label?: string, rest?: "on" | "late"): HTMLElement {
  const made = element(mergeClasses(styles.mark, styles.stop, picked && styles.stopSelected, stop.notOnMap && styles.stopOff), String(stop.number), name);
  if (!stop.notOnMap) {
    made.style.backgroundColor = route.color;
    made.style.borderColor = ring;
    made.style.color = onRoute(route.color);
  }
  if (picked) {
    // One treatment for the selected stop: its size, and a brand ring outside a gap.
    made.style.boxShadow = `0 0 0 2px ${ring}, 0 0 0 4px ${tokens.colorBrandStroke1}`;
  }
  made.dataset.mapMark = "stop";
  made.dataset.strength = "strong";
  made.dataset.stop = stop.id;
  made.dataset.row = route.row;
  made.dataset.number = String(stop.number);
  if (picked) made.dataset.selected = "true";
  if (stop.notOnMap) made.dataset.notOnMap = "true";
  movedTag(styles, made, label);
  if (rest) {
    const badge = made.ownerDocument.createElement("span");
    badge.className = mergeClasses(styles.breakBadge, rest === "late" && styles.breakBadgeLate);
    badge.innerHTML = rest === "late" ? LATE_SVG : CUP_SVG;
    badge.dataset.testid = "scheduler-board-map-break-badge";
    badge.style.borderColor = ring;
    made.appendChild(badge);
    made.dataset.break = rest;
  }
  return made;
}

/** In review, a stop of a row's day before the run: a hollow disc with a dashed neutral border, numbered as it was with Before alone, labelled where the work went when it left the row. */
function wasMark(styles: Styles, stop: MapStop, route: PanelRoute, numbered: boolean, name: string, label: string | undefined): HTMLElement {
  const made = element(mergeClasses(styles.mark, styles.stop, styles.was), numbered ? String(stop.number) : "", name);
  made.dataset.mapMark = "was";
  made.dataset.strength = "strong";
  made.dataset.stop = stop.id;
  made.dataset.row = route.row;
  if (numbered) made.dataset.number = String(stop.number);
  movedTag(styles, made, label);
  return made;
}

/** A stop with no number: a quiet row's, and a row's not in focus on a crowded map. Its box keeps a stop's size. */
/** A line's text with one name in it kept on one line; the text as it is without one. */
function keepWhole(text: string, keep: string | undefined): React.ReactNode {
  if (keep === undefined || keep === "" || !text.includes(keep)) {
    return text;
  }
  const at = text.indexOf(keep);
  return (
    <React.Fragment>
      {text.slice(0, at)}
      <span style={{ whiteSpace: "nowrap" }}>{keep}</span>
      {text.slice(at + keep.length)}
    </React.Fragment>
  );
}

function dotMark(styles: Styles, stop: MapStop, route: PanelRoute, ring: string, name: string, quiet: boolean): HTMLElement {
  const made = element(mergeClasses(styles.mark, styles.dot, quiet && styles.quietDot), "", name);
  const disc = document.createElement("span");
  disc.className = mergeClasses(styles.dotDisc, stop.notOnMap && styles.stopOff);
  if (!stop.notOnMap) {
    disc.style.backgroundColor = route.color;
    disc.style.borderColor = ring;
  }
  made.appendChild(disc);
  made.dataset.mapMark = "stop";
  made.dataset.strength = quiet ? "quiet" : "strong";
  made.dataset.look = "dot";
  made.dataset.stop = stop.id;
  made.dataset.row = route.row;
  made.dataset.number = String(stop.number);
  if (stop.notOnMap) made.dataset.notOnMap = "true";
  return made;
}

function diamondMark(styles: Styles, id: string, picked: boolean, name: string, quiet: boolean): HTMLElement {
  const made = element(mergeClasses(styles.mark, styles.diamond, picked && styles.diamondSelected, quiet && styles.quiet), "", name);
  made.dataset.strength = quiet ? "quiet" : "strong";
  made.dataset.mapMark = "unscheduled";
  made.dataset.work = id;
  if (picked) made.dataset.selected = "true";
  return made;
}

/** A stop's disc in its card's header, as the map draws it. */
function StopDisc(props: { readonly styles: Styles; readonly stop: MapStop; readonly route: PanelRoute; readonly ring: string; readonly before?: boolean }): JSX.Element {
  const { ring, route, stop, styles } = props;
  const before = props.before === true;
  return (
    <span
      aria-hidden="true"
      className={mergeClasses(styles.mark, styles.stop, styles.cardDisc, before ? styles.was : stop.notOnMap && styles.stopOff)}
      style={stop.notOnMap || before ? undefined : { backgroundColor: route.color, borderColor: ring, color: onRoute(route.color) }}
    >
      {stop.number}
    </span>
  );
}
