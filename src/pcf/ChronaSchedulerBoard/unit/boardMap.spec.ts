/**
 * The read's answer as the board's rows and bars (SchedulerBoard/boardMap.ts), on the saved answers of
 * chr_AdapterRead in packages/chrona-contracts/cases/adapter: instants become dates on the scheduler's clock, a work
 * item with a time and no row shows in the open row, one with no time in the side list, and no record is left out.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { chipCode } from "@chrona/scheduler-ui";

import { GROUP_SET, OPEN_ROW_ID, SUBGROUP_SET, mapBoard, mapResources, mapWork } from "../SchedulerBoard/boardMap";
import type { ReadResource, ReadWork } from "../SchedulerBoard/boardRead";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(file: string): T => JSON.parse(readFileSync(join(CASES, file), "utf8")) as T;

const WORDS = { label: "Label couldn’t be read", name: "Name couldn’t be read" };
const ZONE = "Europe/Amsterdam";
/** A date on the board's clock as text: the wall-clock fields the board draws, whatever zone the test runs in. */
const wall = (date: Date): string =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

const resources = saved<{ resources: ReadResource[] }>("read-result/resources.json").resources;
const fixedWork = saved<{ work: ReadWork[] }>("read-result/work-fixed-date.json").work;
const rangeWork = saved<{ work: ReadWork[] }>("read-result/work-date-range.json").work;
const noneWork = saved<{ work: ReadWork[] }>("read-result/work-none-half-dated.json").work;
const noneUnscheduled = saved<{ unscheduled: ReadWork[] }>("read-result/unscheduled-none.json").unscheduled;

// Resources: a row each, in the server's order, with Group and Subgroup as the sets the scheduler control uses.
const rows = mapResources(resources, WORDS);
assert.deepEqual(rows.map((row) => row.name), ["Ana", "Ben", "Dev"]);
assert.deepEqual(rows.map((row) => row.id), resources.map((resource) => resource.id.toLowerCase()));
assert.deepEqual(rows[0]?.groups, { [GROUP_SET]: "North", [SUBGROUP_SET]: "Electrical" });
assert.deepEqual(rows[1]?.groups, { [GROUP_SET]: "South" });
// A resource that is not ready is still a row: the server decides what is ready, the board draws what it answers.
assert.equal(rows.length, 3);
// No group: no sets. A name the server could not read: the board says so, it borrows no other value.
assert.deepEqual(mapResources([{ causes: [], id: "{AB000000-0000-4000-8000-000000000001}", status: "notReady" }], WORDS), [{ id: "ab000000-0000-4000-8000-000000000001", name: WORDS.name }]);

const ids = new Set(rows.map((row) => row.id));
const ana = resources[0]?.id as string;

// Fixed date, on the scheduler's clock (Amsterdam is UTC+1 in November).
{
  const mapped = mapWork(fixedWork, ids, ZONE, WORDS);
  const byTitle = (title: string) => [...mapped.events, ...mapped.unscheduled, ...mapped.undated].find((event) => event.title === title);
  // A time and a resource that is a row: a bar on that row.
  const bar = byTitle("WO-1001");
  assert.ok(bar && mapped.events.includes(bar));
  assert.equal(bar.resourceId, ana);
  assert.equal(bar.status, "assigned");
  assert.equal(bar.pinned, true);
  assert.equal(wall(bar.start), "2026-11-16 09:00");
  assert.equal(wall(bar.end), "2026-11-16 10:30");
  // A time and no resource: the open row (and the side list), at its time.
  const open = byTitle("WO-1002");
  assert.ok(open && mapped.unscheduled.includes(open));
  assert.equal(open.resourceId, OPEN_ROW_ID);
  assert.equal(open.status, "needsCover");
  assert.equal(open.pinned, undefined, "not pinned");
  assert.equal(wall(open.start), "2026-11-16 11:00");
  // Not ready, with a time and a row: still that row's bar (its mark is S12.3's).
  const notReady = byTitle("WO-1003");
  assert.ok(notReady && mapped.events.includes(notReady));
  // Assigned to a resource the Which filter leaves out: no row of the board, so the open row.
  const leftOut = byTitle("WO-1004");
  assert.ok(leftOut && mapped.unscheduled.includes(leftOut));
  assert.equal(leftOut.resourceId, OPEN_ROW_ID);
  assert.equal(leftOut.pinned, true);
  // No time that reads: the side list only, though it has a resource.
  const undated = byTitle("WO-1041");
  assert.ok(undated && mapped.undated.includes(undated));
  assert.equal(undated.undated, true);
  assert.equal(undated.resourceId, OPEN_ROW_ID);
  // Every work item is in exactly one place.
  assert.equal(mapped.events.length + mapped.unscheduled.length + mapped.undated.length, fixedWork.length);
  assert.deepEqual([mapped.events.length, mapped.unscheduled.length, mapped.undated.length], [2, 2, 1]);
}

// The clock is the scheduler's: the same instants in another zone, and across a daylight saving change.
{
  const mapped = mapWork(fixedWork, ids, "America/New_York", WORDS);
  assert.equal(wall(mapped.events[0]?.start as Date), "2026-11-16 03:00");
  const summer = mapWork([{ causes: [], end: "2026-03-29T02:00:00Z", id: "a", label: "Across the change", resource: ana, start: "2026-03-29T00:30:00Z", status: "ready" }], ids, ZONE, WORDS).events[0];
  assert.equal(wall(summer?.start as Date), "2026-03-29 01:30");
  assert.equal(wall(summer?.end as Date), "2026-03-29 04:00");
}
// A work item with a time zone of its own: the server read its values on that clock and answers the instant, which
// the board shows on the scheduler's clock like any other. 09:00 in New York is 15:00 in Amsterdam.
{
  const own = mapWork([{ causes: [], end: "2026-11-16T15:00:00Z", id: "b", label: "New York visit", resource: ana, start: "2026-11-16T14:00:00Z", status: "ready" }], ids, ZONE, WORDS).events[0];
  assert.equal(wall(own?.start as Date), "2026-11-16 15:00");
  assert.equal(wall(own?.end as Date), "2026-11-16 16:00");
}

// Date range: work with no time yet is in the side list, with its own length; none is made up for one that has none.
{
  const mapped = mapWork(rangeWork, ids, ZONE, WORDS);
  assert.deepEqual(mapped.events.map((event) => event.title), ["WO-1001"]);
  assert.deepEqual(mapped.undated.map((event) => event.title), ["WO-1002", "WO-1006"]);
  assert.deepEqual(mapped.undated.map((event) => (event.end.getTime() - event.start.getTime()) / 60_000), [60, 45]);
  assert.deepEqual(mapped.undated.map((event) => event.lengthUnknown), [undefined, undefined], "each has a length of its own");
}

// Manual: a work item with only one of Start and End has no bar to draw, and stays visible in the side list; the work
// with no time yet (the part `unscheduled`) is there too.
{
  const board = mapBoard({ resources, unscheduled: noneUnscheduled, work: noneWork }, ZONE, WORDS);
  assert.deepEqual(board.events.map((event) => event.title), ["WO-1014"]);
  assert.deepEqual(board.unscheduled, []);
  assert.deepEqual(board.undated.map((event) => event.title), ["WO-1015", "WO-1016", "WO-1011", "WO-1012", WORDS.label]);
  assert.ok(board.undated.every((event) => event.undated === true && event.resourceId === OPEN_ROW_ID));
  // Manual holds no length: the side list shows none for these, never a length the board made up.
  assert.ok(board.undated.every((event) => event.lengthUnknown === true));
  assert.equal(board.resources.length, 3);
}

// An end that is not after its start is no bar; a resource that is no row of the board is the open row, never nowhere;
// ids compare whatever their case and braces.
{
  const odd = mapWork(
    [
      { causes: [], end: "2026-11-16T08:00:00Z", id: "c", label: "Ends before it starts", resource: ana, start: "2026-11-16T09:00:00Z", status: "notReady" },
      { causes: [], end: "2026-11-16T10:00:00Z", id: "d", label: "Unknown row", resource: "ffffffff-0000-4000-8000-000000000001", start: "2026-11-16T09:00:00Z", status: "ready" },
      { causes: [], end: "2026-11-16T10:00:00Z", id: "{E0000000-0000-4000-8000-00000000000E}", label: "Upper case", resource: `{${ana.toUpperCase()}}`, start: "2026-11-16T09:00:00Z", status: "ready" },
      { causes: [], end: "not a date", id: "f", label: "No date to read", start: "2026-11-16T09:00:00Z", status: "notReady" },
    ],
    ids,
    ZONE,
    WORDS,
  );
  assert.deepEqual(odd.undated.map((event) => event.title), ["Ends before it starts", "No date to read"]);
  assert.deepEqual(odd.unscheduled.map((event) => event.title), ["Unknown row"]);
  assert.deepEqual(odd.events.map((event) => [event.id, event.resourceId]), [["e0000000-0000-4000-8000-00000000000e", ana]]);
}

// The roster's chip names the work item: two work orders at the same hour read apart, by the record's label, where
// the board package's chip would show the label's first letters ("WO") for both. A label the server could not read
// gives the chip no code: the words that stand for it are no name.
{
  const ids = new Set(mapResources(resources, WORDS).map((resource) => resource.id));
  const ana = resources[0]?.id as string;
  const at = { causes: [], end: "2026-11-16T10:00:00Z", start: "2026-11-16T09:00:00Z", status: "ready" as const };
  const mapped = mapWork(
    [
      { ...at, id: "c1", label: "WO-1001", resource: ana },
      { ...at, id: "c2", label: " WO-1002 " },
      { ...at, id: "c3", resource: ana },
      { causes: [], id: "c4", label: "WO-1004", status: "ready" },
    ],
    ids,
    ZONE,
    WORDS,
  );
  assert.deepEqual(mapped.events.map((event) => chipCode(event)), ["WO-1001", "LC"], "a bar's chip is its label; an unread label has none");
  assert.equal(mapped.events[1]?.code, undefined);
  assert.deepEqual(mapped.unscheduled.map((event) => [event.code, event.title]), [["WO-1002", " WO-1002 "]]);
  assert.deepEqual(mapped.undated.map((event) => event.code), ["WO-1004"]);
  assert.equal(chipCode({ title: "WO-1001" }), chipCode({ title: "WO-1002" }), "without the label the two read alike");
}

console.log("boardMap tests passed");

// Date range: work with no resource is work to schedule. The time its record still holds (an unassignment leaves the
// dates) is not its schedule: the side list shows it with its length and no time, as other work to schedule. With a
// resource that is no row, and in every other mode, the time is the record's own and stays.
{
  const ids = new Set(["r1"]);
  const words = { label: "No name", resource: "No name" } as unknown as Parameters<typeof mapWork>[3];
  const off: ReadWork = { causes: [], durationMinutes: 60, end: "2026-11-26T02:56:00Z", id: "w1", label: "WO-3124", start: "2026-11-26T01:51:00Z", status: "ready" };
  const ranged = mapWork([off], ids, "Pacific/Auckland", words, "dateRange");
  assert.deepEqual([ranged.events.length, ranged.unscheduled.length, ranged.undated.length], [0, 0, 1]);
  assert.equal(ranged.undated[0]?.undated, true);
  assert.equal(((ranged.undated[0]?.end.getTime() ?? 0) - (ranged.undated[0]?.start.getTime() ?? 0)) / 60_000, 60, "its own length");
  const noLength = mapWork([{ ...off, durationMinutes: undefined }], ids, "Pacific/Auckland", words, "dateRange").undated[0];
  assert.equal(((noLength?.end.getTime() ?? 0) - (noLength?.start.getTime() ?? 0)) / 60_000, 65, "with no length of its own, the time it held");
  for (const mode of ["fixedDate", "none", undefined] as const) {
    const kept = mapWork([off], ids, "Pacific/Auckland", words, mode);
    assert.deepEqual([kept.unscheduled.length, kept.undated.length], [1, 0], String(mode));
  }
  const elsewhere = mapWork([{ ...off, resource: "r9" }], ids, "Pacific/Auckland", words, "dateRange");
  assert.deepEqual([elsewhere.unscheduled.length, elsewhere.undated.length], [1, 0], "a resource that is no row keeps the time");
  assert.equal(mapWork([{ ...off, resource: "r1" }], ids, "Pacific/Auckland", words, "dateRange").events.length, 1);
}
