import { barHoldsTimes, daysBeyondEdges, floatLabelPlacement, floatLabelSide, layoutTimeline, layoutTimelineRow, listDragScrollLeft, previewLabelSpot, requestedScrollLeft, SCROLL_REQUEST_LEAD_PX } from "../src/timelineLayout";
import type {
  SchedulerResource,
  SchedulerUiEvent,
  TimeWindow,
} from "../src/types";

const window: TimeWindow = {
  end: new Date(2026, 7, 18, 0, 0),
  start: new Date(2026, 7, 17, 0, 0),
};

const resource: SchedulerResource = { id: "r-1", name: "Alex Chen" };

function buildEvent(
  id: string,
  startHour: number,
  endHour: number,
  overrides?: Partial<SchedulerUiEvent>,
): SchedulerUiEvent {
  return {
    end: new Date(2026, 7, 17, endHour, 0),
    id,
    resourceId: "r-1",
    start: new Date(2026, 7, 17, startHour, 0),
    status: "assigned",
    title: id,
    ...overrides,
  };
}

function stacksOverlappingEventsIntoLanes(): void {
  const row = layoutTimelineRow(
    resource,
    [
      buildEvent("a", 6, 14),
      buildEvent("b", 12, 20),
      buildEvent("c", 14, 22),
    ],
    window,
    60,
  );

  assertEqual(row.laneCount, 2);
  const byId = new Map(row.events.map((entry) => [entry.event.id, entry]));
  assertEqual(byId.get("a")?.lane, 0);
  assertEqual(byId.get("b")?.lane, 1);
  assertEqual(byId.get("c")?.lane, 0);
  assertEqual(byId.get("a")?.left, 360);
  assertEqual(byId.get("a")?.width, 480);
}

function clampsBarsToTheVisibleWindow(): void {
  const row = layoutTimelineRow(
    resource,
    [
      {
        ...buildEvent("early", 0, 2),
        start: new Date(2026, 7, 16, 20, 0),
      },
    ],
    window,
    60,
  );

  const bar = row.events[0];
  if (!bar) {
    throw new Error("Expected a positioned bar");
  }
  assertEqual(bar.left, 0);
  assertEqual(bar.width, 120);
}

function excludesEventsOutsideTheWindowAndOtherResources(): void {
  const rows = layoutTimeline(
    [resource, { id: "r-2", name: "Riley Patel" }],
    [
      buildEvent("mine", 6, 10),
      buildEvent("other", 6, 10, { id: "other", resourceId: "r-2" }),
      buildEvent("outside", 6, 10, {
        end: new Date(2026, 7, 19, 10, 0),
        id: "outside",
        start: new Date(2026, 7, 19, 6, 0),
      }),
    ],
    window,
    60,
  );

  assertEqual(rows.length, 2);
  assertEqual(rows[0]?.events.length, 1);
  assertEqual(rows[0]?.events[0]?.event.id, "mine");
  assertEqual(rows[1]?.events.length, 1);
  assertEqual(rows[1]?.events[0]?.event.id, "other");
  assertEqual(rows[1]?.laneCount, 1);
}

function assertEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, received ${String(actual)}`);
  }
}

/** The days beyond a scrolled timeline's edges (ChronaTimelineProps.edgeDays): a week of days 2400 px wide in a board 1170 px wide. */
function namesTheDaysBeyondTheEdges(): void {
  const beyond = (scrollLeft: number, visible = 1170): string => JSON.stringify(daysBeyondEdges(scrollLeft, visible, 2400, 7));
  // On the first day: no day before, the second day after.
  assertEqual(beyond(0), JSON.stringify({ after: 1 }));
  assertEqual(beyond(800), JSON.stringify({ after: 1 }));
  // The fourth day at 08:00: the third lies before, the fifth after.
  assertEqual(beyond(3 * 2400 + 800), JSON.stringify({ before: 2, after: 4 }));
  // A day's start in view names itself: the edge names the day after it.
  assertEqual(beyond(2 * 2400 - 600), JSON.stringify({ before: 0, after: 3 }));
  // The last day: nothing after, also at the very end.
  assertEqual(beyond(6 * 2400 + 100), JSON.stringify({ before: 5 }));
  assertEqual(beyond(7 * 2400 - 1170), JSON.stringify({ before: 5 }));
  // A board with no width yet, or a window that fits it, names nothing.
  assertEqual(beyond(0, 0), "{}");
  assertEqual(JSON.stringify(daysBeyondEdges(0, 1200, 160, 7)), "{}");
}

/** A bar's times whole or not at all (ChronaTimelineProps.wholeBarTimes). */
function aBarHoldsItsTimesWholeOrNot(): void {
  const parts = { glyphs: 0, leadMark: false, time: 62, title: 50 };
  // 20 of the bar's own, the title, a gap and the times: 138.
  assertEqual(barHoldsTimes(138, parts), true);
  assertEqual(barHoldsTimes(137, parts), false);
  assertEqual(barHoldsTimes(100, parts), false);
  // A mark that leads takes 11 more; a glyph beside the title 18.
  assertEqual(barHoldsTimes(148, { ...parts, leadMark: true }), false);
  assertEqual(barHoldsTimes(149, { ...parts, leadMark: true }), true);
  assertEqual(barHoldsTimes(155, { ...parts, glyphs: 1 }), false);
  assertEqual(barHoldsTimes(156, { ...parts, glyphs: 1 }), true);
}

/** A drop preview's label in free space (ChronaTimelineProps.previewLabelInFreeSpace). */
function placesThePreviewLabelInFreeSpace(): void {
  const view = { left: 0, right: 1000 };
  const spot = (preview: { left: number; right: number }, bars: { left: number; right: number }[], width = 200): string => JSON.stringify(previewLabelSpot(preview, bars, width, view));
  // Nothing beside it: after it in the left half, before it in the right half, 4 px off it.
  assertEqual(spot({ left: 300, right: 400 }, []), JSON.stringify({ offset: 104, side: "after" }));
  assertEqual(spot({ left: 600, right: 700 }, []), JSON.stringify({ offset: -204, side: "before" }));
  // A bar after it: before it; a bar before it: after it, also in the right half.
  assertEqual(spot({ left: 300, right: 400 }, [{ left: 450, right: 550 }]), JSON.stringify({ offset: -204, side: "before" }));
  assertEqual(spot({ left: 600, right: 700 }, [{ left: 450, right: 550 }]), JSON.stringify({ offset: 104, side: "after" }));
  // Near an edge, a side is kept inside the view; one that would then cover the preview or a bar is not taken.
  assertEqual(spot({ left: 850, right: 950 }, []), JSON.stringify({ offset: -204, side: "before" }));
  assertEqual(spot({ left: 100, right: 200 }, [{ left: 210, right: 300 }]), JSON.stringify({ offset: 0, side: "above" }));
  // A preview scrolled out of view: the label at the view's edge in its lane, where the lane is free there.
  assertEqual(spot({ left: -300, right: -100 }, []), JSON.stringify({ offset: 304, side: "after" }));
  // The lane taken on both sides: above it, kept inside the view.
  assertEqual(spot({ left: 400, right: 500 }, [{ left: 250, right: 390 }, { left: 510, right: 650 }]), JSON.stringify({ offset: 0, side: "above" }));
  assertEqual(spot({ left: 900, right: 990 }, [{ left: 800, right: 895 }]), JSON.stringify({ offset: -104, side: "above" }));
  assertEqual(spot({ left: -300, right: -100 }, [{ left: 0, right: 300 }]), JSON.stringify({ offset: 304, side: "above" }));
  // With the lanes next to it: above where the lane above is free under the label; else below where that lane is
  // free; with both taken, or no lane there, above.
  const taken = { left: 400, right: 500 };
  const sides = [{ left: 250, right: 390 }, { left: 510, right: 650 }];
  const near = (above: { left: number; right: number }[] | undefined, below: { left: number; right: number }[] | undefined): string =>
    JSON.stringify(previewLabelSpot(taken, sides, 200, view, { above, below }));
  assertEqual(near([], []), JSON.stringify({ offset: 0, side: "above" }));
  assertEqual(near([{ left: 620, right: 800 }], []), JSON.stringify({ offset: 0, side: "above" }));
  assertEqual(near([{ left: 400, right: 600 }], []), JSON.stringify({ offset: 0, side: "below" }));
  assertEqual(near([{ left: 350, right: 420 }], undefined), JSON.stringify({ offset: 0, side: "above" }));
  assertEqual(near(undefined, []), JSON.stringify({ offset: 0, side: "below" }));
  assertEqual(near([{ left: 400, right: 600 }], [{ left: 590, right: 700 }]), JSON.stringify({ offset: 0, side: "above" }));
  // Beside the preview still comes first, whatever lies above.
  assertEqual(JSON.stringify(previewLabelSpot({ left: 300, right: 400 }, [], 200, view, { above: [{ left: 0, right: 1000 }], below: undefined })), JSON.stringify({ offset: 104, side: "after" }));
}

/** Top-down's drop label beside its column (TopDownViewProps.previewLabelInFreeSpace; round 3, finding 4). */
function floatsTheColumnLabelInFreeSpace(): void {
  const free = { after: false, before: false };
  // Away from the nearer edge first: after the column in the left half, before it in the right half.
  assertEqual(floatLabelSide(false, free), "after");
  assertEqual(floatLabelSide(true, free), "before");
  // Work in the label's band on that side, and none on the other: the other side.
  assertEqual(floatLabelSide(false, { after: true, before: false }), "before");
  assertEqual(floatLabelSide(true, { after: false, before: true }), "after");
  // Both taken, or work only on the other side: the first side.
  assertEqual(floatLabelSide(false, { after: true, before: true }), "after");
  assertEqual(floatLabelSide(true, { after: true, before: false }), "before");
}

/** Top-down's floated label stays inside the board's visible area (ui-gate round 6): other side, else wrapped and clamped. */
function keepsTheFloatedLabelInsideTheView(): void {
  const view = { left: 56, right: 1000 };
  const spot = (left: number, right: number, width: number, preferred: "after" | "before"): string =>
    JSON.stringify(floatLabelPlacement({ left, right }, width, view, preferred));
  // Room on the preferred side: beside the column there, unwrapped.
  assertEqual(spot(100, 200, 300, "after"), JSON.stringify({ offset: 104, side: "after" }));
  assertEqual(spot(700, 800, 300, "before"), JSON.stringify({ offset: -304, side: "before" }));
  // The preferred side lacks room, the other has it: the other side.
  assertEqual(spot(100, 200, 300, "before"), JSON.stringify({ offset: 104, side: "after" }));
  assertEqual(spot(800, 900, 300, "after"), JSON.stringify({ offset: -304, side: "before" }));
  // A long German label (900 px) beside a column near the left edge: neither side holds it, so it wraps at 320 px on
  // the side with more room, beside the column.
  assertEqual(spot(100, 200, 900, "before"), JSON.stringify({ offset: 104, side: "after", width: 320 }));
  // Near the right edge: before the column, wrapped.
  assertEqual(spot(850, 950, 900, "after"), JSON.stringify({ offset: -324, side: "before", width: 320 }));
  // A wide column (top-down Day) leaves 300 px on each side: wrapped at 320 px against the edge, over the column.
  assertEqual(spot(356, 700, 500, "after"), JSON.stringify({ offset: 1000 - 4 - 320 - 356, side: "after", width: 320 }));
  // Whatever the case, the box lies inside the view.
  for (const [left, right, width] of [[60, 990, 900], [100, 200, 2000], [900, 996, 400], [56, 120, 50]] as const) {
    for (const preferred of ["after", "before"] as const) {
      const placed = floatLabelPlacement({ left, right }, width, view, preferred);
      const from = left + placed.offset;
      const to = from + (placed.width ?? width);
      if (from < view.left || to > view.right) {
        throw new Error(`label ${from}..${to} leaves the view for ${left}..${right}, ${width} px, ${preferred}`);
      }
    }
  }
}

stacksOverlappingEventsIntoLanes();
placesThePreviewLabelInFreeSpace();
floatsTheColumnLabelInFreeSpace();
keepsTheFloatedLabelInsideTheView();
namesTheDaysBeyondTheEdges();
aBarHoldsItsTimesWholeOrNot();
clampsBarsToTheVisibleWindow();
excludesEventsOutsideTheWindowAndOtherResources();

/**
 * A click on a side-list item scrolls the timeline to its start with a lead-in (Matt 2026-11-20): one labelled column at
 * the zoom in view for a host that asks, never before the window's start.
 */
function aRequestedScrollLeadsInByOneLabelledColumn(): void {
  // Week at 20 px an hour, labels every 3 hours: an item 50 hours in sits 60 px (3 h) from the left edge.
  if (requestedScrollLeft(50 * 20, { labelMinutes: 180, pxPerHour: 20 }) !== 50 * 20 - 60) {
    throw new Error("Week: one labelled column of lead-in");
  }
  // Day at 120 px an hour, labels every hour: one hour, 120 px.
  if (requestedScrollLeft(9 * 120, { labelMinutes: 60, pxPerHour: 120 }) !== 8 * 120) {
    throw new Error("Day: an hour of lead-in");
  }
  // Month at 3 px an hour, a label a day: one day, 72 px.
  if (requestedScrollLeft(10 * 72, { labelMinutes: 1440, pxPerHour: 3 }) !== 9 * 72) {
    throw new Error("Month: a day of lead-in");
  }
  // Near the window's start: never before it.
  if (requestedScrollLeft(30, { labelMinutes: 60, pxPerHour: 120 }) !== 0) {
    throw new Error("clamped at the window's start");
  }
  // A host that asks for none: the board's own 48 px, as before.
  if (requestedScrollLeft(500) !== 500 - SCROLL_REQUEST_LEAD_PX || SCROLL_REQUEST_LEAD_PX !== 48) {
    throw new Error("the board's own lead-in");
  }
}

aRequestedScrollLeadsInByOneLabelledColumn();

/** ui-gate round 5, finding 3: a dated list item's drag brings its start into view, with the list click's lead-in. */
function aListDragRevealsItsStart(): void {
  const week = { labelMinutes: 180, pxPerHour: 20 };
  // Seen: 1000-1800 px. A start at 1200 px is in view: nothing moves.
  assertEqual(String(listDragScrollLeft(1200, 1000, 800, week)), "undefined");
  // Before what is seen (Mon 14:00 while Wed shows): its start one labelled column in.
  assertEqual(String(listDragScrollLeft(38 * 20, 1000, 800, week)), String(38 * 20 - 60));
  // Past what is seen: the same.
  assertEqual(String(listDragScrollLeft(2400, 1000, 800, week)), String(2400 - 60));
  // The right edge itself is out of view.
  assertEqual(String(listDragScrollLeft(1800, 1000, 800, week)), String(1800 - 60));
}

aListDragRevealsItsStart();

console.log("timelineLayout tests passed");
