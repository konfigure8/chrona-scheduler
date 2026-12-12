import * as React from "react";
import { makeStyles, mergeClasses, shorthands, Spinner, tokens, Tooltip } from "@fluentui/react-components";
import { ErrorCircle12Filled, VehicleCar16Regular } from "@fluentui/react-icons";
import { labelWidth, type RowUnderlayInput } from "@chrona/scheduler-ui";

import { type Efficiency, type EfficiencyPart, MISFIT_MARKER_Z, markerPx, misfitTitleInset, placeRow, visiblePart, type RouteStop, type RowTrip, segmentPlace, type Span, TRAVEL_ICON_PX, TRAVEL_ON_TOP_Z, type TravelSegment } from "./boardTravel";

/*
 * What the board draws of travel (brief S17b; Matt 2026-11-20: "2, to scale plus the efficiency bar"): each row's trips
 * to scale behind its bars, in Matt's concept's style: a solid line with a dot at each end, the car in a circle on it
 * and "18 min · 12 km" under it; the dotted wait until the next service starts; and the row's efficiency bar under its
 * name. Every trip shows its car, wherever its line is too short to hold it (placeRow). A trip that does not fit is
 * drawn to scale along the top border of the stop it runs into (no end dots, so the item's pin and title stay clear),
 * in the warning tone, its car at the stop's start and "{time} · doesn't fit" in the stop past the car, on the bar's
 * last line, with no box (ui-gate 2026-11-21 item B). Every label stays inside the canvas in view (item C); on the row a drag is aimed at, the labels hide while
 * the drag's chip says the reason (item D). Fluent tokens only, from the platform library: neutral for travel and
 * waiting (it is no status), the warning tone for a trip that does not fit.
 */

const ON_TOP = TRAVEL_ON_TOP_Z;
/** A bar's top edge in its lane, as the timeline places a bar (ChronaTimeline: `top: lane * rowHeight + 4`). */
const BAR_INSET_PX = 4;
/** A label's line: Fluent's lineHeightBase200. */
const LABEL_LINE_PX = 16;

const useStyles = makeStyles({
  layer: { position: "absolute", inset: "0", pointerEvents: "none" },
  // A segment's hover band around its line: the line's own height and a few pixels each side, never the whole lane.
  segment: { position: "absolute", height: "12px", pointerEvents: "auto" },
  onTop: { zIndex: ON_TOP },
  line: { position: "absolute", left: "0", right: "0", top: "5px", height: "0", borderTopWidth: "2px", borderTopStyle: "solid", borderTopColor: tokens.colorNeutralForeground3 },
  // The trip's end dots, as the concept draws them.
  ends: {
    "::before": { content: '""', position: "absolute", left: "-3px", top: "-4px", width: "6px", height: "6px", borderRadius: tokens.borderRadiusCircular, backgroundColor: tokens.colorNeutralForeground3 },
    "::after": { content: '""', position: "absolute", right: "-3px", top: "-4px", width: "6px", height: "6px", borderRadius: tokens.borderRadiusCircular, backgroundColor: tokens.colorNeutralForeground3 },
  },
  // The wait: on the trip's axis, dotted, lighter than the trip's solid line.
  wait: { borderTopStyle: "dotted", borderTopColor: tokens.colorNeutralStroke1Pressed },
  unknown: { top: "6px", borderTopWidth: "1px", borderTopStyle: "dashed", borderTopColor: tokens.colorNeutralStroke1 },
  // A trip that does not fit, along the top border of the stop it runs into: the warning tone, 2px, no end dots.
  misfit: { borderTopColor: tokens.colorStatusWarningBorderActive },
  // A saved trip measured before a change (Staleness): drawn as saved, its line and car in the warning tone.
  stale: {
    borderTopColor: tokens.colorStatusWarningBorderActive,
    "::before": { backgroundColor: tokens.colorStatusWarningBorderActive },
    "::after": { backgroundColor: tokens.colorStatusWarningBorderActive },
  },
  // Its own shape, apart from a misfit's solid warning ring and warning car (ui-gate 2026-11-21 item 1): a dashed ring in
  // the warning tone round a neutral car. The legend's glyph is the same.
  carStale: { ...shorthands.borderStyle("dashed"), ...shorthands.borderColor(tokens.colorStatusWarningBorderActive) },
  // Saved travel that can't be read: the gap in the error tone, with no time.
  unreadable: { borderTopColor: tokens.colorStatusDangerBorderActive },
  noteUnreadable: { color: tokens.colorStatusDangerForeground1 },
  // Where the words don't fit: the error mark, centred on the gap, its tooltip the same (ui-gate 2026-11-21 item 4).
  markUnreadable: {
    position: "absolute",
    top: "0",
    left: "50%",
    transform: "translateX(-50%)",
    display: "flex",
    borderRadius: tokens.borderRadiusCircular,
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorStatusDangerForeground1,
  },
  // While a drop's travel is looked up: the row's own busy overlay, over its bars; the other rows stay as they are.
  busy: {
    position: "absolute",
    inset: "0",
    zIndex: 6,
    pointerEvents: "auto",
    backgroundColor: tokens.colorNeutralBackgroundAlpha,
  },
  // The card's place: the part of the row in view, so the words show at any scroll (ui-gate 2026-11-21 item 2).
  busyInView: { position: "absolute", top: "0", bottom: "0", display: "flex", alignItems: "center", justifyContent: "center" },
  busyCard: { paddingLeft: tokens.spacingHorizontalS, paddingRight: tokens.spacingHorizontalS, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground1, boxShadow: tokens.shadow4 },
  marker: { position: "absolute", pointerEvents: "auto" },
  car: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
    borderRadius: tokens.borderRadiusCircular,
    ...shorthands.border("1px", "solid", tokens.colorNeutralStroke1),
    backgroundColor: tokens.colorNeutralBackground1,
    color: tokens.colorNeutralForeground2,
  },
  full: { width: `${TRAVEL_ICON_PX}px`, height: `${TRAVEL_ICON_PX}px` },
  // On top of the items: a ring in the board's background keeps it apart from the bars under it.
  ring: { zIndex: ON_TOP, boxShadow: `0 0 0 2px ${tokens.colorNeutralBackground1}` },
  join: { "& svg": { width: "10px", height: "10px" } },
  // Over a drag's drop preview too, so the warning stays in sight while the item is dragged (brief S17d item 3).
  carMisfit: { zIndex: MISFIT_MARKER_Z, ...shorthands.borderColor(tokens.colorStatusWarningBorderActive), color: tokens.colorStatusWarningForeground1 },
  label: {
    position: "absolute",
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    whiteSpace: "nowrap",
  },
  // No box: nothing of it covers the item's stripe or border.
  labelMisfit: { zIndex: ON_TOP, color: tokens.colorStatusWarningForeground1 },
  note: { position: "absolute", top: "-8px", left: "50%", transform: "translateX(-50%)", paddingLeft: tokens.spacingHorizontalXS, paddingRight: tokens.spacingHorizontalXS, backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, whiteSpace: "nowrap" },
  // The bar's hover target: the bar and a few pixels around it, its own target apart from the resource's name.
  // Its focus ring is the board's own (MapRoutes.tsx, pick): the browser's ring is black on the dark cell.
  barTarget: {
    display: "block",
    width: "100%",
    maxWidth: "160px",
    paddingTop: tokens.spacingVerticalXS,
    paddingBottom: tokens.spacingVerticalXS,
    cursor: "default",
    borderRadius: tokens.borderRadiusMedium,
    ":focus-visible": { outlineColor: tokens.colorStrokeFocus2, outlineOffset: "1px", outlineStyle: "solid", outlineWidth: tokens.strokeWidthThick },
  },
  bar: { display: "flex", width: "100%", maxWidth: "160px", height: "8px", borderRadius: tokens.borderRadiusSmall, overflow: "hidden", flex: "none" },
  service: { backgroundColor: tokens.colorBrandBackground },
  travel: { backgroundColor: tokens.colorNeutralForeground3 },
  // In dark, colorNeutralForeground3 is the bar's brightest grey: the stroke a step darker keeps service the strongest part.
  travelDark: { backgroundColor: tokens.colorNeutralStroke1Pressed },
  // Waiting is a brand tint, not a second grey; breaks a marigold fill, solid so it shows at the bar's height.
  waiting: { backgroundColor: tokens.colorBrandBackground2, boxShadow: `inset 0 0 0 1px ${tokens.colorBrandStroke2}` },
  breaks: { backgroundColor: tokens.colorPaletteMarigoldBackground2 },
  unused: { backgroundColor: tokens.colorNeutralBackground3, boxShadow: `inset 0 0 0 1px ${tokens.colorNeutralStroke2}` },
  glyph: { display: "inline-flex", alignItems: "center", width: "24px", height: "16px" },
});

/** How the layer words a segment: its label on the line, its whole hover text, and a misfit's short label. */
export interface TravelSay {
  readonly label: (segment: TravelSegment) => string;
  /** A trip that does not fit: "{time} · doesn't fit". */
  readonly misfitLabel: (segment: TravelSegment) => string;
  readonly tip: (segment: TravelSegment) => string;
  /** An instant on the board's clock (the scheduler's time zone), as the timeline's bars are drawn. */
  readonly toBoard: (instant: number) => Date;
  readonly notWorkedOut: string;
  readonly noRoad: string;
  readonly notOnMap: string;
  readonly unreadable: string;
}

/**
 * A row's travel behind its bars: each segment's line to scale where it falls, and each trip's car with
 * "{time} · {distance}" under it where the free stretch around it has room (placeRow).
 */
export function TravelLayer(props: { readonly input: RowUnderlayInput; readonly segments: readonly TravelSegment[]; readonly stops: readonly RouteStop[]; readonly say: TravelSay; readonly keepClear?: readonly { readonly start: number; readonly end: number }[] }): JSX.Element | null {
  const { input, say, segments } = props;
  const styles = useStyles();
  if (segments.length === 0) {
    return null;
  }
  const window = { end: input.window.end.getTime(), start: input.window.start.getTime() };
  const font = `12px ${input.boardFont}`;
  // The board's clock: the same instants the bars are drawn at; the timeline's window is on the board's clock already.
  const px = (instant: number): number => input.offset(say.toBoard(instant));
  const items: Span[] = props.stops.map((stop) => ({ left: px(stop.start), right: px(stop.end) }));
  const width = input.offset(input.window.end);
  const middle = input.laneHeight / 2;
  // The row a drag is aimed at: its labels hide under the drag's chip, which says the reason (ui-gate 2026-11-21 item D).
  const dragged = input.drag?.resourceId === input.resource.id;
  const drawn = segments
    .map((segment) => ({ place: segmentPlace({ from: say.toBoard(segment.from).getTime(), to: say.toBoard(segment.to).getTime() }, window, (instant) => input.offset(new Date(instant))), segment }))
    .filter((one): one is { place: Span; segment: TravelSegment } => one.place !== undefined)
    .sort((one, other) => one.place.left - other.place.left);
  // A misfit's line is drawn over the items, and so over the resource name column too: cut at the canvas in view.
  const lineOf = (segment: TravelSegment, place: Span): Span | undefined => (segment.misfit ? visiblePart(place, input.visible) : place);
  // Every trip's car and label at once: the trips that do not fit first, at the start of the stop they run into.
  const trips = drawn.filter((one) => one.segment.kind === "trip");
  const labelOf = (segment: TravelSegment): string => (segment.misfit ? say.misfitLabel(segment) : say.label(segment));
  // The space a misfit's label has: the stop it runs into, as drawn; for the trip home, up to the next item on the row.
  const stopRight = new Map(props.stops.map((stop) => [stop.id, px(stop.end)]));
  const roomOf = (segment: TravelSegment, at: number): number =>
    (segment.toStop === undefined ? undefined : stopRight.get(segment.toStop)) ?? Math.min(width, ...items.filter((item) => item.left >= at).map((item) => item.left));
  const rowTrips: RowTrip[] = trips.map(({ place, segment }) => {
    const misfitAt = segment.misfit ? px(segment.from + segment.misfit.free * 1000) : undefined;
    return { labelPx: labelWidth(labelOf(segment), font), place, ...(segment.misfit && misfitAt !== undefined ? { misfitAt, misfitRoom: roomOf(segment, misfitAt) } : {}) };
  });
  const places = placeRow(rowTrips, items, width, input.visible);
  const placed = new Map(places.map((place, index) => [trips[index]?.segment, place] as const));
  // A misfit's car moved onto its stop (clamped at the canvas in view): the stop's title starts past the car (brief S17d
  // round 2 item 2). The stop's bar is the layer's sibling in the row, by its work item's id; never the item a drag
  // moves, whose stop here is its preview.
  const stopSpan = new Map(props.stops.map((stop) => [stop.id, { left: px(stop.start), right: px(stop.end) }]));
  const insets: string[] = [];
  places.forEach((trip, index) => {
    const segment = trips[index]?.segment;
    const at = rowTrips[index]?.misfitAt;
    const to = segment?.toStop;
    const span = to === undefined || to === input.drag?.eventId ? undefined : stopSpan.get(to);
    // A trip wholly out of view has no car (placeRow): nothing to keep clear of.
    const inset = trip?.marker === "misfit" && at !== undefined && span ? misfitTitleInset(trip.x, at, span) : undefined;
    if (to !== undefined && inset !== undefined) {
      const bar = `[data-testid="scheduler-board-travel"][data-row=${JSON.stringify(input.resource.id)}] ~ .chrona-sched__bar[data-event-id=${JSON.stringify(to)}]`;
      // A leading mark (work under way) pulls itself 5 px into the padding: here it starts where the padding ends.
      insets.push(`${bar}{padding-left:${inset}px}`, `${bar} > .chrona-sched__shift-mark--leads{margin-left:0}`);
    }
  });
  return (
    // Its own hover target (data-hover-own): a car's or a line's tooltip never opens the resource's card with it, and it
    // names its row as data-row, never data-resource-id, which the timeline takes for the resource's name cell.
    <div aria-hidden="true" className={styles.layer} data-hover-own="" data-row={input.resource.id} data-testid="scheduler-board-travel">
      {insets.length > 0 ? <style data-testid="scheduler-board-travel-inset">{insets.join("\n")}</style> : null}
      {drawn.map(({ place, segment }) => {
        const key = `${segment.kind}-${segment.from}-${segment.toStop ?? "home"}`;
        const tip = <TipLines text={say.tip(segment)} />;
        const note =
          segment.kind === "notWorkedOut" ? say.notWorkedOut : segment.kind === "noRoad" ? say.noRoad : segment.kind === "notOnMap" ? say.notOnMap : segment.kind === "unreadable" ? say.unreadable : "";
        // The note in the part of the gap in view, centred there, or not at all: never a few letters at the canvas's edge.
        // A gap's note keeps clear of the row's breaks drawn in it (brief S21): the widest part of the gap beside them.
        const seen = widestBeside(visiblePart(place, input.visible), (props.keepClear ?? []).map((one) => ({ left: px(one.start), right: px(one.end) })));
        const noteFits = note !== "" && seen !== undefined && seen.right - seen.left >= labelWidth(note, font) + 16;
        const shown = lineOf(segment, place);
        const line = !shown ? null : (
          <Tooltip content={tip} key={key} positioning="above" relationship="description" withArrow>
            <div
              className={mergeClasses(styles.segment, segment.misfit && styles.onTop)}
              data-first={segment.first ? "" : undefined}
              data-home={segment.home ? "" : undefined}
              data-kind={segment.kind}
              data-misfit={segment.misfit ? "" : undefined}
              data-seconds={segment.seconds}
              data-source={segment.source?.method}
              data-stale={segment.stale ? "" : undefined}
              data-testid="scheduler-board-travel-segment"
              data-to={segment.toStop}
              style={{ left: shown.left, top: segment.misfit ? BAR_INSET_PX - 6 : middle - 6, width: shown.right - shown.left }}
            >
              <span
                className={mergeClasses(
                  styles.line,
                  segment.kind === "trip" && !segment.misfit && styles.ends,
                  segment.kind === "wait" && styles.wait,
                  (segment.kind === "notWorkedOut" || segment.kind === "noRoad" || segment.kind === "notOnMap" || segment.kind === "unreadable") && styles.unknown,
                  segment.kind === "unreadable" && styles.unreadable,
                  segment.stale && !segment.misfit && styles.stale,
                  segment.misfit && styles.misfit,
                )}
              />
              {noteFits && seen && shown ? (
                <span className={mergeClasses(styles.note, segment.kind === "unreadable" && styles.noteUnreadable)} style={{ left: (seen.left + seen.right) / 2 - shown.left }}>
                  {note}
                </span>
              ) : null}
              {!noteFits && segment.kind === "unreadable" ? (
                <span className={styles.markUnreadable} data-testid="scheduler-board-travel-unreadable-mark">
                  <ErrorCircle12Filled />
                </span>
              ) : null}
            </div>
          </Tooltip>
        );
        const trip = placed.get(segment);
        if (segment.kind !== "trip" || !trip) {
          return line;
        }
        const size = markerPx(trip.marker);
        return (
          <React.Fragment key={key}>
            {line}
            <Tooltip content={tip} positioning="above" relationship="description" withArrow>
              <span
                className={mergeClasses(styles.marker, styles.car, trip.marker === "join" ? styles.join : styles.full, trip.marker !== "full" && styles.ring, segment.stale && !segment.misfit && styles.carStale, segment.misfit && styles.carMisfit)}
                data-first={segment.first ? "" : undefined}
                data-home={segment.home ? "" : undefined}
                data-marker={trip.marker}
                data-stale={segment.stale ? "" : undefined}
                data-testid="scheduler-board-travel-marker"
                data-to={segment.toStop}
                style={{ height: size, left: trip.x - size / 2, top: middle - size / 2, width: size }}
              >
                <VehicleCar16Regular />
              </span>
            </Tooltip>
            {trip.labelLeft !== undefined && !dragged ? (
              <span
                className={mergeClasses(styles.label, segment.misfit && styles.labelMisfit)}
                data-testid="scheduler-board-travel-label"
                data-to={segment.toStop}
                // A misfit's label sits in the stop, on its last line inside the bar, under the title and past the car.
                style={{ left: trip.labelLeft, top: segment.misfit ? input.laneHeight - BAR_INSET_PX - 1 - LABEL_LINE_PX : middle + TRAVEL_ICON_PX / 2 + 1 }}
              >
                {labelOf(segment)}
              </span>
            ) : null}
          </React.Fragment>
        );
      })}
    </div>
  );
}

/** The widest part of a span outside the spans given; the span itself when none falls in it. */
function widestBeside(span: Span | undefined, clear: readonly Span[]): Span | undefined {
  if (!span) {
    return undefined;
  }
  let parts: Span[] = [span];
  for (const cut of clear) {
    parts = parts.flatMap((part) => (cut.right <= part.left || cut.left >= part.right ? [part] : [...(cut.left > part.left ? [{ left: part.left, right: cut.left }] : []), ...(cut.right < part.right ? [{ left: cut.right, right: part.right }] : [])]));
  }
  return parts.sort((one, other) => other.right - other.left - (one.right - one.left))[0];
}

/** The efficiency bar's words: each part's name, the line of its hover with its share, and a length. */
export interface EfficiencySay {
  readonly title: string;
  readonly part: Readonly<Record<EfficiencyPart, string>>;
  /** A part's line: its name, its length and its share of the whole (0 to 1). */
  readonly line: (part: string, seconds: number, share: number) => string;
}

/** A row's shift time split into service, travel, waiting, breaks and unused time (Timefold's row summary). */
export function EfficiencyBar(props: { readonly efficiency: Efficiency; readonly say: EfficiencySay; readonly resourceId: string; readonly dark: boolean; readonly note?: string }): JSX.Element | null {
  const { efficiency, say } = props;
  const styles = useStyles();
  if (efficiency.total <= 0) {
    return null;
  }
  // A row whose travel isn't all worked out says so under its parts.
  const tip = [say.title, ...efficiency.parts.map((one) => say.line(say.part[one.part], one.seconds, one.seconds / efficiency.total)), ...(props.note ? [props.note] : [])].join("\n");
  return (
    // Its own hover target: the timeline keeps the resource's card off a row summary (TimelineExtension.rowSummary), so
    // the bar's tooltip and the card never open together.
    <Tooltip content={<TipLines text={tip} />} positioning="below-start" relationship="description" withArrow>
      <span aria-label={tip.replace(/\n/g, ", ")} className={styles.barTarget} data-row={props.resourceId} data-testid="scheduler-board-efficiency" role="img" tabIndex={0}>
        <span className={styles.bar}>
          {efficiency.parts.map((one) =>
            one.seconds > 0 ? <span className={one.part === "travel" && props.dark ? styles.travelDark : styles[one.part]} data-part={one.part} data-seconds={one.seconds} key={one.part} style={{ flexBasis: `${(one.seconds / efficiency.total) * 100}%` }} /> : null,
          )}
        </span>
      </span>
    </Tooltip>
  );
}

/** A tooltip's lines, one a row: the first in the tooltip's own weight, the rest after it. */
function TipLines(props: { readonly text: string }): JSX.Element {
  return (
    <span data-testid="scheduler-board-travel-tip">
      {props.text.split("\n").map((line, index) => (
        <span key={index} style={{ display: "block" }}>
          {line}
        </span>
      ))}
    </span>
  );
}

/** The legend's glyphs: a trip (the car in its circle), a wait (the dotted line) and the efficiency bar. */
export function TripGlyph(): JSX.Element {
  const styles = useStyles();
  return (
    <span className={mergeClasses(styles.car, styles.full)}>
      <VehicleCar16Regular />
    </span>
  );
}

export function WaitGlyph(): JSX.Element {
  return (
    <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16">
      <line stroke="currentColor" strokeDasharray="1 3" strokeLinecap="round" strokeWidth="2" x1="1" x2="15" y1="8" y2="8" />
    </svg>
  );
}

/** The bar's glyph: all five parts, in the bar's own colours and order. */
export function EfficiencyGlyph(props: { readonly dark: boolean }): JSX.Element {
  const styles = useStyles();
  return (
    <span className={styles.glyph}>
      <span className={styles.bar} style={{ width: 24 }}>
        <span className={styles.service} style={{ flexBasis: "30%" }} />
        <span className={props.dark ? styles.travelDark : styles.travel} style={{ flexBasis: "15%" }} />
        <span className={styles.waiting} style={{ flexBasis: "20%" }} />
        <span className={styles.breaks} style={{ flexBasis: "15%" }} />
        <span className={styles.unused} style={{ flexBasis: "20%" }} />
      </span>
    </span>
  );
}

/** A row's busy overlay while a drop's travel is looked up (brief S17, slice 1): a Fluent Spinner and what it does. */
export function RowBusy(props: { readonly label: string; readonly input: RowUnderlayInput }): JSX.Element {
  const styles = useStyles();
  // The row in view (the timeline measures it on each scroll); before it is measured, the whole row.
  const visible = props.input.visible ?? { left: 0, right: props.input.offset(props.input.window.end) };
  return (
    <div aria-busy="true" className={styles.busy} data-testid="scheduler-board-travel-busy" role="status">
      <div className={styles.busyInView} style={{ left: visible.left, width: Math.max(0, visible.right - visible.left) }}>
        <span className={styles.busyCard}>
          <Spinner label={props.label} labelPosition="after" size="extra-tiny" />
        </span>
      </div>
    </div>
  );
}

/**
 * The legend's glyph of a gap no run has worked out: the thin dashed line the board draws in the gap. With
 * `unreadable`, saved travel that can't be read: the same line in the error tone, with the error mark the board draws
 * where the words don't fit.
 */
export function UnknownTripGlyph(props: { readonly unreadable?: boolean }): JSX.Element {
  const styles = useStyles();
  return (
    <span className={styles.glyph} style={{ position: "relative" }}>
      <span className={mergeClasses(styles.line, styles.unknown, props.unreadable === true && styles.unreadable)} style={{ top: "7px" }} />
      {props.unreadable === true ? (
        <span className={styles.markUnreadable} style={{ top: "2px" }}>
          <ErrorCircle12Filled />
        </span>
      ) : null}
    </span>
  );
}

/** The legend's glyph of a stale trip: the car in a dashed ring in the warning tone, as the board draws it. */
export function StaleTripGlyph(): JSX.Element {
  const styles = useStyles();
  return (
    <span className={mergeClasses(styles.car, styles.full, styles.carStale)}>
      <VehicleCar16Regular />
    </span>
  );
}
