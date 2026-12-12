import { dateToOffset } from "./timeAxis";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  TimeWindow,
} from "./types";

export interface PositionedTimelineEvent {
  readonly event: SchedulerUiEvent;
  readonly lane: number;
  readonly left: number;
  readonly width: number;
}

export interface TimelineRowLayout {
  readonly events: readonly PositionedTimelineEvent[];
  readonly laneCount: number;
  readonly resource: SchedulerResource;
}

const minimumBarWidth = 4;

/** Where a drop preview's label goes: after the preview, before it, above it or below it. */
export type PreviewLabelSide = "after" | "before" | "above" | "below";

/** A span of a row in the row's pixels. */
export interface PreviewLabelSpan {
  readonly left: number;
  readonly right: number;
}

/**
 * The lanes next to a drop preview, for a label that cannot go beside it: the bars of the lane just above the preview
 * (the bottom lane of the row above) and just below it (the preview's row's next lane, or the top lane of the row
 * below). Undefined where no lane lies there, which counts as taken.
 */
export interface PreviewLabelNeighbours {
  readonly above: readonly PreviewLabelSpan[] | undefined;
  readonly below: readonly PreviewLabelSpan[] | undefined;
}

/**
 * A drop preview's label in free space (ChronaTimelineProps.previewLabelInFreeSpace; ui-gate 2026-11-19, finding 7):
 * beside the preview, kept inside the view, where it covers no bar of its lane and not the preview, the side away from
 * the nearer edge of the view first; else, with the lane taken on both sides, above the preview, kept inside the view.
 * With `neighbours`, above only where it covers no bar of the lane above; where it would, below the preview when it
 * covers no bar there; with both taken, above. `offset` is the label's left edge from the preview's left. All in the
 * row's pixels.
 */
export function previewLabelSpot(
  preview: PreviewLabelSpan,
  bars: readonly PreviewLabelSpan[],
  labelWidth: number,
  view: PreviewLabelSpan,
  neighbours?: PreviewLabelNeighbours,
  gap = 4,
): { readonly side: PreviewLabelSide; readonly offset: number } {
  const inView = (left: number): number => Math.max(view.left + gap, Math.min(left, view.right - gap - labelWidth));
  const covers = (lane: readonly PreviewLabelSpan[], left: number): boolean => lane.some((bar) => bar.left < left + labelWidth && bar.right > left);
  const free = (left: number): boolean => !(left < preview.right && left + labelWidth > preview.left) && !covers(bars, left);
  const after = inView(preview.right + gap);
  const before = inView(preview.left - gap - labelWidth);
  const inRightHalf = (preview.left + preview.right) / 2 > (view.left + view.right) / 2;
  const sides: readonly (readonly [PreviewLabelSide, number])[] = inRightHalf ? [["before", before], ["after", after]] : [["after", after], ["before", before]];
  const found = sides.find(([, left]) => free(left));
  if (found) {
    return { offset: found[1] - preview.left, side: found[0] };
  }
  const left = inView(preview.left);
  const clear = (lane: readonly PreviewLabelSpan[] | undefined): boolean => lane !== undefined && !covers(lane, left);
  if (neighbours && !clear(neighbours.above) && clear(neighbours.below)) {
    return { offset: left - preview.left, side: "below" };
  }
  return { offset: left - preview.left, side: "above" };
}

/**
 * The side of a column a preview's label floats on (VerticalGridProps.previewLabelInFreeSpace): away from the nearer
 * edge of what is in view first, else the other side, judged by whether the column next to it on that side has work in
 * the label's band (the preview's middle, the label's height); with both taken or both free, the first.
 */
export function floatLabelSide(
  inRightHalf: boolean,
  bandTaken: { readonly after: boolean; readonly before: boolean },
): "after" | "before" {
  const first = inRightHalf ? "before" : "after";
  const second = inRightHalf ? "after" : "before";
  return bandTaken[first] && !bandTaken[second] ? second : first;
}

/** The widest a floated column label grows before its words wrap (floatLabelPlacement). */
export const FLOAT_LABEL_MAX_PX = 320;

/**
 * Where a top-down preview's floated label sits (VerticalGridProps.previewLabelInFreeSpace; ui-gate round 6): beside
 * the column on `preferred` (floatLabelSide's pick) where the label fits between the column and the view's edge, else
 * on the other side where it fits there; with neither, at most `maxWidth` wide and wrapped, beside the column on the
 * side with more room where that width fits, else against that side's edge of the view. Never outside the view.
 * `offset` is the label's left edge from the preview's left; `width` is set only when the label wraps. All in one
 * frame of pixels (the page's).
 */
export function floatLabelPlacement(
  preview: PreviewLabelSpan,
  labelWidth: number,
  view: PreviewLabelSpan,
  preferred: "after" | "before",
  maxWidth = FLOAT_LABEL_MAX_PX,
  gap = 4,
): { readonly side: "after" | "before"; readonly offset: number; readonly width?: number } {
  const room = { after: view.right - gap - (preview.right + gap), before: preview.left - gap - (view.left + gap) };
  const beside = (side: "after" | "before", width: number): number => (side === "after" ? preview.right + gap : preview.left - gap - width);
  const other = preferred === "after" ? "before" : "after";
  for (const side of [preferred, other] as const) {
    if (room[side] >= labelWidth) {
      return { offset: beside(side, labelWidth) - preview.left, side };
    }
  }
  const width = Math.max(0, Math.min(labelWidth, maxWidth, view.right - view.left - 2 * gap));
  const side = room[other] > room[preferred] ? other : preferred;
  const left = Math.max(view.left + gap, Math.min(beside(side, width), view.right - gap - width));
  return { offset: left - preview.left, side, ...(width < labelWidth ? { width } : {}) };
}

/**
 * The days that lie beyond the edges of a timeline scrolled sideways, by their place in the window's days: `before`
 * is the day before the one at the left edge, `after` the first day that starts beyond the right edge. Each is absent
 * where no day lies beyond that edge, and both are while the board has no width yet.
 */
export function daysBeyondEdges(
  scrollLeft: number,
  visibleWidth: number,
  dayWidth: number,
  days: number,
): { readonly before?: number; readonly after?: number } {
  if (visibleWidth <= 0 || dayWidth <= 0 || days <= 0) {
    return {};
  }
  const atLeft = Math.floor((scrollLeft + 0.5) / dayWidth);
  const after = Math.ceil((scrollLeft + visibleWidth - 0.5) / dayWidth);
  return {
    ...(atLeft >= 1 && atLeft <= days ? { before: atLeft - 1 } : {}),
    ...(after >= 1 && after < days ? { after } : {}),
  };
}

/** A requested scroll's lead-in before its moment when the host asks for none of its own (ChronaTimelineProps.scrollLeadsIn absent). */
export const SCROLL_REQUEST_LEAD_PX = 48;

/**
 * The timeline's scroll for a requested moment (ChronaTimelineProps.scrollToRequest, a click on an item of the side
 * list): the moment `offset` px into the window, with a lead-in before it, never before the window's start. With
 * `labelMinutes` (ChronaTimelineProps.scrollLeadsIn) the lead-in is one column the zoom in view labels: an hour or
 * a few in Day and Week, a day in a Month zoomed out (Matt 2026-11-20: "an offset from the left end of the calendar area for a
 * bit of spacing"). Without, SCROLL_REQUEST_LEAD_PX.
 */
export function requestedScrollLeft(offset: number, lead?: { readonly labelMinutes: number; readonly pxPerHour: number }): number {
  const leadIn = lead ? (lead.labelMinutes / 60) * lead.pxPerHour : SCROLL_REQUEST_LEAD_PX;
  return Math.max(0, offset - leadIn);
}

/**
 * The timeline's scroll as a dated side-list item's drag starts (ChronaTimelineProps.revealsListDrag; ui-gate round 5,
 * finding 3): its start `offset` px into the window brought into view with the list click's lead-in
 * (requestedScrollLeft) when it lies outside what is seen; undefined when it is in view already, so nothing moves.
 */
export function listDragScrollLeft(
  offset: number,
  scrollLeft: number,
  visibleWidth: number,
  lead?: { readonly labelMinutes: number; readonly pxPerHour: number },
): number | undefined {
  return offset >= scrollLeft && offset < scrollLeft + visibleWidth ? undefined : requestedScrollLeft(offset, lead);
}

/** A bar's own room: its two borders (3px and 1px) and its padding (8px each side). */
const BAR_CHROME_PX = 20;
/** The gap between a bar's parts, and a glyph's width with that gap. */
const BAR_GAP_PX = 6;
const BAR_GLYPH_PX = 18;
/** A mark that leads the bar sits close to its edge: its glyph and gap, less the room it takes from the padding. */
const BAR_LEAD_MARK_PX = 11;

/**
 * Whether a bar as wide as `width` holds its title and its times whole, side by side. `title` and `time` are the two
 * texts' widths in the bar's font; `glyphs` counts the glyphs the bar draws beside the title (a pin, a flag, a moon, a
 * mark after the title), `leadMark` says a mark leads it.
 */
export function barHoldsTimes(width: number, parts: { readonly title: number; readonly time: number; readonly glyphs: number; readonly leadMark: boolean }): boolean {
  const needed = BAR_CHROME_PX + (parts.leadMark ? BAR_LEAD_MARK_PX : 0) + parts.glyphs * BAR_GLYPH_PX + parts.title + BAR_GAP_PX + parts.time;
  return needed <= width;
}

export function eventIntersectsWindow(
  event: SchedulerUiEvent,
  window: TimeWindow,
): boolean {
  return (
    event.start.getTime() < window.end.getTime() &&
    event.end.getTime() > window.start.getTime()
  );
}

export interface PackedLanes {
  readonly events: readonly PositionedTimelineEvent[];
  readonly laneCount: number;
}

/**
 * Greedy lane packing: events sorted by start fill the first lane whose last
 * event ends at or before this event's start. Overlapping events stack into
 * additional lanes so nothing is hidden. Offsets are along the time axis in
 * pixels - horizontal for the timeline, vertical for top-down/day views.
 */
export function packEventLanes(
  events: readonly SchedulerUiEvent[],
  window: TimeWindow,
  pxPerHour: number,
): PackedLanes {
  const visible = events
    .filter((event) => eventIntersectsWindow(event, window))
    .sort((first, second) => first.start.getTime() - second.start.getTime());

  const laneEnds: number[] = [];
  const positioned: PositionedTimelineEvent[] = [];

  for (const event of visible) {
    let lane = laneEnds.findIndex(
      (laneEnd) => laneEnd <= event.start.getTime(),
    );
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = event.end.getTime();

    const clampedStart = Math.max(
      event.start.getTime(),
      window.start.getTime(),
    );
    const clampedEnd = Math.min(event.end.getTime(), window.end.getTime());
    const left = dateToOffset(new Date(clampedStart), window, pxPerHour);
    const right = dateToOffset(new Date(clampedEnd), window, pxPerHour);

    positioned.push({
      event,
      lane,
      left,
      width: Math.max(right - left, minimumBarWidth),
    });
  }

  return {
    events: positioned,
    laneCount: Math.max(laneEnds.length, 1),
  };
}

export function layoutTimelineRow(
  resource: SchedulerResource,
  events: readonly SchedulerUiEvent[],
  window: TimeWindow,
  pxPerHour: number,
): TimelineRowLayout {
  const packed = packEventLanes(
    events.filter((event) => event.resourceId === resource.id),
    window,
    pxPerHour,
  );
  return {
    events: packed.events,
    laneCount: packed.laneCount,
    resource,
  };
}

export function layoutTimeline(
  resources: readonly SchedulerResource[],
  events: readonly SchedulerUiEvent[],
  window: TimeWindow,
  pxPerHour: number,
): readonly TimelineRowLayout[] {
  return resources.map((resource) =>
    layoutTimelineRow(resource, events, window, pxPerHour),
  );
}
