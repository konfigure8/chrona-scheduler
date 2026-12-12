/*
 * The board's layouts: the three the board package draws rows of resources in. The layout is a setting of the
 * scheduler (Scheduler settings, Board; Matt 2026-11-17: "leave it so you can switch until the settins slice"), the
 * same for every planner, and comes with every answer of the board's read.
 *
 * The layout decides which dates the resources are read for (Top-down draws one day), and the first read of a load
 * goes out before any answer has said the layout. For that one read the board asks by the layout the last answer for
 * this scheduler named (kept for the user and the scheduler), or by the timeline's dates when none is kept. That
 * choice only names the dates asked: the answer's layout is the one drawn, and when it draws other dates the
 * resources are read again for them.
 */
export type BoardLayout = "timeline" | "roster" | "topDown";

export const BOARD_LAYOUTS: readonly BoardLayout[] = ["timeline", "roster", "topDown"];

/** The layout whose dates a first read asks by when no answer for this scheduler has named one yet. */
export const FIRST_ASKED_LAYOUT: BoardLayout = "timeline";

/** A kept value as a layout; undefined for none kept and for a value that is no layout of this board. */
export function layoutFrom(value: unknown): BoardLayout | undefined {
  return BOARD_LAYOUTS.find((one) => one === value);
}

/**
 * What the board keeps of the planner's view for the next visit: the resource column's width, the side list's width,
 * the planner's own time scale and the zoom of each interval; and the layout the last answer named, for the first
 * read's dates alone. The names are the board package's own (SchedulerPreferencesV1), so the store is the one the
 * scheduler control keeps a user's choices in.
 */
export interface KeptView {
  /** The layout the last answer named: the dates a first read asks by, never the layout drawn. */
  readonly layout?: string;
  readonly resourceColumnWidth?: number;
  readonly unscheduledPanelWidth?: number;
  readonly slotMinutes?: number;
  readonly zoomByInterval?: Readonly<Record<string, number>>;
  /** The map panel: whether the planner left it open, and its width beside the view (the store's names for a panel beside the view). */
  readonly viewPanelOpen?: boolean;
  readonly viewPanelWidth?: number;
  /**
   * The work the last applied plan left unassigned because no road reaches it, with that plan's run: Dataverse holds
   * nothing of it, so the board keeps it here and the card keeps its reason when the form is opened again. An empty
   * list is none.
   */
  readonly noRoad?: { readonly runId?: string; readonly work: readonly string[]; readonly held: readonly string[] };
}

/**
 * The kept no-road work, read strictly: the unassigned work and the held work, each a list of ids. Undefined when none
 * is kept or the stored value is another shape.
 */
export function noRoadFrom(stored: KeptView | undefined): { readonly runId: string | undefined; readonly work: ReadonlySet<string>; readonly held: ReadonlySet<string> } | undefined {
  const kept = stored?.noRoad as { runId?: unknown; work?: unknown; held?: unknown } | undefined;
  const ids = (value: unknown): value is string[] => Array.isArray(value) && value.every((one) => typeof one === "string" && one !== "");
  if (!kept || !ids(kept.work) || !ids(kept.held) || kept.work.length + kept.held.length === 0) {
    return undefined;
  }
  return { held: new Set(kept.held), runId: typeof kept.runId === "string" ? kept.runId : undefined, work: new Set(kept.work) };
}

/** Where the planner's view is kept: for the user and the scheduler. A save changes the named values and keeps the others. */
export interface ViewStore {
  /** The kept values as they were stored; undefined when none is kept. */
  readonly load: () => KeptView | undefined;
  readonly save: (patch: KeptView) => void;
}

const size = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined);

/**
 * The kept values the board opens with: each that is a size the board can take. A value that is none is left out, and
 * the board opens with its own for it, as for a user with nothing kept.
 */
export function viewFrom(stored: KeptView | undefined): { resourceColumnWidth?: number; panelWidth?: number; slotMinutes?: number; zoomByInterval?: Record<string, number>; mapOpen?: boolean; mapWidth?: number } {
  const resourceColumnWidth = size(stored?.resourceColumnWidth);
  const panelWidth = size(stored?.unscheduledPanelWidth);
  const slotMinutes = size(stored?.slotMinutes);
  const mapWidth = size(stored?.viewPanelWidth);
  const zooms = Object.entries(stored?.zoomByInterval ?? {}).filter((entry): entry is [string, number] => size(entry[1]) !== undefined);
  return {
    ...(resourceColumnWidth !== undefined ? { resourceColumnWidth } : {}),
    ...(panelWidth !== undefined ? { panelWidth } : {}),
    ...(slotMinutes !== undefined ? { slotMinutes } : {}),
    ...(zooms.length > 0 ? { zoomByInterval: Object.fromEntries(zooms) } : {}),
    // The map opens closed until the planner has opened it: no map file is read for a planner who never does.
    ...(typeof stored?.viewPanelOpen === "boolean" ? { mapOpen: stored.viewPanelOpen } : {}),
    ...(mapWidth !== undefined ? { mapWidth } : {}),
  };
}

/**
 * The timeline's zoom until the planner picks one, in pixels for an hour (Matt 2026-11-17: the timeline is never
 * fitted to the board's width). A work item an hour long shows a record name such as "WO-1009" whole from 88 pixels
 * (measured on the bench: the bar's border and padding and the name at the board's 12 px font); the warning mark
 * before the name takes 11 more. 100 is the first round number that holds both (boardSetup.spec.ts holds it).
 */
export const READABLE_PX_PER_HOUR = 100;

/**
 * The moment the timeline opens scrolled to: on today when today is in the dates shown, else on the first day; an
 * hour before that day's first work item, as the board package opens a day, and the scheduler's working start
 * (`workingStart`, minutes from midnight) on a day with none.
 */
export function openingMoment(
  window: { readonly start: Date; readonly end: Date },
  today: Date,
  events: readonly { readonly start: Date; readonly end: Date }[],
  workingStart: number,
): Date {
  const day = new Date((today.getTime() >= window.start.getTime() && today.getTime() < window.end.getTime() ? today : window.start).getTime());
  day.setHours(0, 0, 0, 0);
  const next = new Date(day.getTime());
  next.setDate(next.getDate() + 1);
  let hour: number | undefined;
  for (const event of events) {
    if (event.start.getTime() < next.getTime() && event.end.getTime() > day.getTime()) {
      const starts = event.start.getTime() < day.getTime() ? 0 : event.start.getHours();
      hour = hour === undefined ? starts : Math.min(hour, starts);
    }
  }
  const moment = new Date(day.getTime());
  if (hour === undefined) {
    moment.setHours(0, workingStart, 0, 0);
  } else {
    moment.setHours(Math.max(0, hour - 1), 0, 0, 0);
  }
  return moment;
}
