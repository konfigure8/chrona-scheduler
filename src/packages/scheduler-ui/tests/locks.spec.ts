import {
  buildOffsetChanges,
  buildReassignChanges,
  computeCellDropResult,
} from "../src/interactions";
import {
  isDeleteLocked,
  isDragLocked,
  isPinned,
  isResizeLocked,
  isTimeLocked,
  keepsTime,
  showsPin,
  withPin,
} from "../src/locks";
import type { SchedulerUiEvent } from "../src/types";

function assertEqual<T>(actual: T, expected: T, label = ""): void {
  if (actual !== expected) {
    throw new Error(
      `${label} expected ${String(expected)} but received ${String(actual)}`,
    );
  }
}

function event(
  id: string,
  overrides: Partial<SchedulerUiEvent> = {},
): SchedulerUiEvent {
  return {
    end: new Date(2026, 7, 21, 17, 0),
    id,
    resourceId: "r-alice",
    start: new Date(2026, 7, 21, 9, 0),
    status: "assigned",
    title: id,
    ...overrides,
  };
}

// A pin holds the shift's time and date and its person; there is no
// lock in between (Matt 2026-09-30 and 2026-10-04).
function aPinHoldsEverything(): void {
  const pinned = event("a", { pinned: true });
  assertEqual(isPinned(pinned), true, "pinned");
  assertEqual(isDragLocked(pinned), true, "a pin blocks drag and resize");
  assertEqual(isDeleteLocked(pinned), true, "a pin blocks delete and unschedule");
  assertEqual(showsPin(pinned), true, "a pin shows the mark");
  for (const free of [event("b", { pinned: false }), event("c")]) {
    assertEqual(isPinned(free), false, "free");
    assertEqual(isDragLocked(free), false, "free drags");
    assertEqual(isDeleteLocked(free), false, "free deletes");
    assertEqual(showsPin(free), false, "free shows no mark");
  }
}

// Unpin leaves every shift free, a generated one included.
function unpinLeavesTheShiftFree(): void {
  const origin = {
    dateKey: "2026-08-21",
    generated: { end: "", start: "", tags: [], title: "g" },
    slotId: "slot",
    templateId: "template",
  };
  const generated = withPin(event("d", { origin }), true);
  assertEqual(isPinned(generated), true, "pinned");
  const unpinned = withPin(generated, false);
  assertEqual(isPinned(unpinned), false, "generated: free after Unpin");
  assertEqual(unpinned.pinned, undefined, "no pin left behind");
}

function groupActionsSkipPinnedMembers(): void {
  const events = [event("free"), event("pinned", { pinned: true })];
  const offset = buildOffsetChanges(events, { amount: 1, direction: 1, unit: "days" }, undefined);
  assertEqual(offset.changes.map((change) => change.event?.id).join(","), "free", "move skips the pin");
  assertEqual(offset.changes[0]?.result.start.getDate(), 22, "shifted a day later");
  const reassign = buildReassignChanges(events, "r-morgan", undefined);
  assertEqual(reassign.changes.map((change) => change.event?.id).join(","), "free", "reassign skips the pin");
  assertEqual(reassign.changes[0]?.result.resourceId, "r-morgan");
}

function aPinnedShiftNeverMovesOnACellDrop(): void {
  const pinned = event("pinned", { pinned: true });
  const result = computeCellDropResult(pinned, 2, "r-morgan");
  assertEqual(result.start.getTime(), pinned.start.getTime(), "same start");
  assertEqual(result.resourceId, "r-alice", "same person");
  const free = computeCellDropResult(event("free"), 2, "r-morgan");
  assertEqual(free.start.getDate(), 23, "free moves two days");
  assertEqual(free.resourceId, "r-morgan", "free changes person");
}

/*
 * SchedulerUiEvent.moves: what a drag may change, for a host whose records decide it. An item with no `moves` is
 * read exactly as before: only a pin locks its edges and its time.
 */
function movesSaysWhatADragMayChange(): void {
  const free = event("free");
  assertEqual(keepsTime(free), false, "absent: the time moves");
  assertEqual(isResizeLocked(free), false, "absent: the edges resize");
  assertEqual(isTimeLocked(free), false, "absent: Move to is offered");
  assertEqual(isResizeLocked(event("pinned", { pinned: true })), true, "a pin locks the edges, as before");
  assertEqual(isTimeLocked(event("pinned", { pinned: true })), true, "a pin locks the time, as before");

  const row = event("row", { moves: "row" });
  assertEqual(keepsTime(row), true, "row: keeps its time");
  assertEqual(isResizeLocked(row), true, "row: no resize");
  assertEqual(isTimeLocked(row), true, "row: no Move to");
  assertEqual(isDragLocked(row), false, "row: still dragged");
  assertEqual(isDeleteLocked(row), false, "row: Unschedule stays");

  const start = event("start", { moves: "rowAndStart" });
  assertEqual(keepsTime(start), false, "rowAndStart: the start moves");
  assertEqual(isResizeLocked(start), true, "rowAndStart: keeps its length");
  assertEqual(isTimeLocked(start), false, "rowAndStart: Move to is offered");

  // A Roster cell drop on another day and another person: the row changes, the day does not.
  const dropped = computeCellDropResult(row, 2, "r-morgan");
  assertEqual(dropped.start.getTime(), row.start.getTime(), "row: same day");
  assertEqual(dropped.end.getTime(), row.end.getTime(), "row: same end");
  assertEqual(dropped.resourceId, "r-morgan", "row: the person changes");
  assertEqual(computeCellDropResult(start, 2, "r-morgan").start.getDate(), free.start.getDate() + 2, "rowAndStart moves by days, as an item with no moves does");
  assertEqual(computeCellDropResult(free, 2, "r-morgan").start.getDate(), free.start.getDate() + 2, "absent: moves by days, as before");

  // "Move to…" leaves out the item that keeps its time, and moves the others as before.
  const offset = buildOffsetChanges([free, row, start], { amount: 1, direction: 1, unit: "days" }, undefined);
  assertEqual(offset.changes.map((change) => change.event?.id).join(","), "free,start", "Move to skips the item that keeps its time");
  // Reassign changes the person only: every one of them takes it.
  const reassign = buildReassignChanges([free, row, start], "r-morgan", undefined);
  assertEqual(reassign.changes.map((change) => change.event?.id).join(","), "free,row,start", "reassign takes each");
}

aPinHoldsEverything();
movesSaysWhatADragMayChange();
unpinLeavesTheShiftFree();
groupActionsSkipPinnedMembers();
aPinnedShiftNeverMovesOnACellDrop();

console.log("locks tests passed");
