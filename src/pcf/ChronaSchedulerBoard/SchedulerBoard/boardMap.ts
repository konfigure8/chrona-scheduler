import { toDisplayZone, type SchedulerResource, type SchedulerUiEvent } from "@chrona/scheduler-ui";

import type { PlanningMode, ReadResource, ReadWork } from "./boardRead";

/*
 * The read's answer as the board package's rows and bars. This is the host boundary: instants (UTC) become dates on
 * the scheduler's clock here and nowhere else. The server decided what is in scope, what each value is and what is
 * ready; this file only places what it answered:
 * - a resource is a row, in the order the server answered;
 * - a work item with a time and a resource that is a row is a bar on that row;
 * - a work item with a time and no such resource is in the side list, with its date and time (Matt 2026-11-17: work
 *   with no resource is not drawn on the board);
 * - a work item with no time that can be drawn is in the side list, under "Not scheduled".
 * No record is left out.
 */

/** What stands for the resource of work that has none: the id of no row. The board draws no row for it. */
export const OPEN_ROW_ID = "chrona-unassigned";

/** The grouping sets Group and Subgroup become, as the scheduler control names them. */
export const GROUP_SET = "Team";
export const SUBGROUP_SET = "Subteam";

/** An item with no date has only a length in the side list: a placeholder start, as the scheduler control's. */
const UNDATED_ANCHOR = new Date(0);
/** The placeholder length of an item with no date and no length of its own; such an item is marked lengthUnknown, so nothing shows it. */
const UNDATED_MINUTES = 60;

/** What the board says where the server could not read a record's Name or Label (the causes say why). */
export interface UnreadWords {
  readonly name: string;
  readonly label: string;
}

export interface BoardRows {
  readonly resources: readonly SchedulerResource[];
  /** Bars on a resource's row. */
  readonly events: readonly SchedulerUiEvent[];
  /** Work with a time and no row: the side list, with its date and time. */
  readonly unscheduled: readonly SchedulerUiEvent[];
  /** Work with no time to draw: the side list only. */
  readonly undated: readonly SchedulerUiEvent[];
}

/** A record's id as the board's rows and bars carry it. */
export const idOf = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

export function mapResources(resources: readonly ReadResource[], words: UnreadWords): SchedulerResource[] {
  return resources.map((resource) => ({
    ...(resource.group !== undefined || resource.subgroup !== undefined
      ? {
          groups: {
            ...(resource.group !== undefined ? { [GROUP_SET]: resource.group } : {}),
            ...(resource.subgroup !== undefined ? { [SUBGROUP_SET]: resource.subgroup } : {}),
          },
        }
      : {}),
    id: idOf(resource.id),
    name: resource.name ?? words.name,
  }));
}

/** An instant of the answer; undefined when the answer has none or it is no date. */
function instant(value: string | undefined): Date | undefined {
  if (value === undefined) {
    return undefined;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

/**
 * The work of a read on the board. `rows` are the ids of the board's rows (mapResources); `zone` is the scheduler's
 * time zone, an IANA name. A work item's own time zone changed how the server read its values; what arrives is the
 * instant, shown on the scheduler's clock like every other.
 */
export function mapWork(
  work: readonly ReadWork[],
  rows: ReadonlySet<string>,
  zone: string,
  words: UnreadWords,
  mode?: PlanningMode,
): Pick<BoardRows, "events" | "undated" | "unscheduled"> {
  const events: SchedulerUiEvent[] = [];
  const unscheduled: SchedulerUiEvent[] = [];
  const undated: SchedulerUiEvent[] = [];
  for (const item of work) {
    const start = instant(item.start);
    const end = instant(item.end);
    const base = {
      // The roster's chip names the work item: its label, as the timeline's bar and the side list show it, in the
      // chip's code slot. Without it the chip shows the label's first letters, alike for every work order.
      ...(item.label !== undefined && item.label.trim() !== "" ? { code: item.label.trim() } : {}),
      id: idOf(item.id),
      ...(item.pinned === true ? { pinned: true } : {}),
      title: item.label ?? words.label,
    };
    // Date range: work with no resource is work to schedule, and the time its record still holds is where a run or a
    // planner once put it, not its schedule (an unassignment leaves the dates, apply.md). The side list shows it as
    // other work to schedule, with its length and no time (the lead's call 2026-11-25). In the other modes the time is
    // the record's own and stays.
    const stale = mode === "dateRange" && item.resource === undefined && start !== undefined && end !== undefined && end.getTime() > start.getTime();
    // A bar needs a start and a later end. Without them the item has no place on the dates: the side list holds it.
    if (stale || !start || !end || end.getTime() <= start.getTime()) {
      const own = typeof item.durationMinutes === "number" && item.durationMinutes > 0 ? item.durationMinutes : undefined;
      const minutes = own ?? (stale && start && end ? Math.round((end.getTime() - start.getTime()) / 60_000) : undefined);
      undated.push({
        ...base,
        end: new Date(UNDATED_ANCHOR.getTime() + (minutes ?? UNDATED_MINUTES) * 60_000),
        // No length of its own (every mode but Date range): the list shows none, never the placeholder's.
        ...(minutes === undefined ? { lengthUnknown: true } : {}),
        resourceId: OPEN_ROW_ID,
        start: UNDATED_ANCHOR,
        status: "needsCover",
        undated: true,
      });
      continue;
    }
    const dated = { ...base, end: toDisplayZone(end, zone), start: toDisplayZone(start, zone) };
    const row = item.resource !== undefined && item.resourceLeftOut !== true ? idOf(item.resource) : undefined;
    // A resource that is no row of the board (the server says so, or the two parts were read a moment apart) has no
    // row to draw on: the item shows in the side list, never nowhere.
    if (row !== undefined && rows.has(row)) {
      events.push({ ...dated, resourceId: row, status: "assigned" });
    } else {
      unscheduled.push({ ...dated, resourceId: OPEN_ROW_ID, status: "needsCover" });
    }
  }
  return { events, undated, unscheduled };
}

/** The whole answer on the board: the work of the dates shown and, with Manual, the work that has no time yet. */
export function mapBoard(
  answer: { readonly resources: readonly ReadResource[]; readonly work: readonly ReadWork[]; readonly unscheduled?: readonly ReadWork[] },
  zone: string,
  words: UnreadWords,
): BoardRows {
  const resources = mapResources(answer.resources, words);
  const rows = new Set(resources.map((resource) => resource.id));
  const work = mapWork([...answer.work, ...(answer.unscheduled ?? [])], rows, zone, words);
  return { resources, ...work };
}
