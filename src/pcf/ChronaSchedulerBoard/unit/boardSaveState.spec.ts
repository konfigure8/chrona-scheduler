/**
 * What the save's two dialogs show (SchedulerBoard/boardSaveState.ts): each refusal of a plan's read, a check and a
 * save in the planner's words with what to do, from the saved faults of chr_AdapterPrepareApply and chr_AdapterApply
 * in packages/chrona-contracts/cases/adapter (prepare-fault, apply-fault); when a save is offered in parts and how far
 * a part came; the bar's words for each stage of an Apply and the confirmation of a whole save; and the check's lists.
 */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import type { Prepared } from "../SchedulerBoard/boardProposal";
import type { RunRefusal } from "../SchedulerBoard/boardRun";
import { runNames } from "../SchedulerBoard/boardRunState";
import {
  type SaveStage,
  inFlight,
  mayHaveWritten,
  partFailed,
  partsOffered,
  savedInPart,
  sayApplied,
  sayApply,
  sayChangedReason,
  sayCount,
  saySaveRefusal,
  sayUnassignedParts,
  unassignedParts,
} from "../SchedulerBoard/boardSaveState";
import { englishBoardWords, namedWords, tableInSentence } from "../SchedulerBoard/boardStrings";

// The board's words as a board with no table names of its own says them: the control's words for a resource and a work item (namedWords).
const words = namedWords(englishBoardWords, {}, (name) => name.toLowerCase());

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
interface Fault { code: string; message: string; parameters?: { name: string; value: string }[] }
const adapter = (from: Fault, status = 400): RunRefusal => ({ adapter: true, code: from.code, message: from.message, parameters: Object.fromEntries((from.parameters ?? []).map((one) => [one.name, one.value])), status });
const fault = (folder: string, file: string): RunRefusal => adapter(JSON.parse(readFileSync(join(CASES, folder, file), "utf8")) as Fault);
const refusal = (code: string, parameters: Record<string, string> = {}, message = "The server’s own sentence."): RunRefusal => ({ adapter: true, code, message, parameters, status: 400 });

const inText = (name: string): string => tableInSentence(name, 1033, "en-US");
const names = runNames({ resources: "Technicians", work: "Work Orders", workItem: "Work Order" }, words, inText);
const WO8 = "b0000000-0000-4000-8000-000000000008";
const nameOf = (record: string): string | undefined => (record === WO8 ? "WO-1008" : undefined);
const say = (from: RunRefusal, at: "plan" | "check" | "save") => saySaveRefusal(from, at, words, names, nameOf, inText);

// ---------------------------------------------------------------- every saved fault has its words
/** Each saved fault of the check: the kind it is said as, and what the planner can do. */
const CHECK: Record<string, [string, string | undefined]> = {
  "another-schedulers-operation.json": ["conflict", "applyAgain"],
  "another-users-operation.json": ["other", "retry"],
  "coordination-row-being-created.json": ["otherSave", "retry"],
  "dropped-not-placed.json": ["other", undefined],
  "no-write-access.json": ["noWrite", undefined],
  "not-connected.json": ["notConnected", undefined],
  "operation-already-saved.json": ["conflict", "applyAgain"],
  "operation-holds-another-change.json": ["conflict", "applyAgain"],
  "operation-id-not-sound.json": ["other", undefined],
  "part-unknown.json": ["other", undefined],
  "plan-not-reached.json": ["other", "retry"],
  "planned-by-hand.json": ["byHand", "discard"],
  "reads-out-of-time.json": ["tooSlow", "discard"],
  "run-expired.json": ["runGone", "discard"],
  "run-id-not-sound.json": ["other", undefined],
  "run-names-no-setup.json": ["runGone", "discard"],
  "run-not-found.json": ["runGone", "discard"],
  "run-without-plan.json": ["runGone", "discard"],
  "seen-missing.json": ["other", undefined],
  "session-no-answer.json": ["unreachable", "retry"],
  "session-refused.json": ["chrona", "retry"],
  "user-disabled.json": ["other", "retry"],
};
/** Each saved fault of the save. */
const SAVE: Record<string, [string, string | undefined]> = {
  "another-change.json": ["conflict", "applyAgain"],
  "another-schedulers-operation.json": ["conflict", "applyAgain"],
  "another-users-operation.json": ["other", "retry"],
  "continuation-not-sound.json": ["other", undefined],
  "continuation-without-parts.json": ["other", undefined],
  "coordination-row-being-created.json": ["otherSave", "retry"],
  "expired.json": ["expired", "applyAgain"],
  "fingerprint-moved.json": ["changedSince", "reviewAgain"],
  "later-part-changed.json": ["changedSince", "reviewAgain"],
  "later-part-write-failed.json": ["writeFailed", undefined],
  "no-prepared-change.json": ["other", undefined],
  "no-receipt.json": ["notPrepared", "applyAgain"],
  "no-write-access.json": ["noWrite", undefined],
  "not-in-a-transaction.json": ["other", "retry"],
  "operation-id-not-sound.json": ["other", undefined],
  "pins-a-work-item.json": ["other", undefined],
  "read-with-more.json": ["other", undefined],
  "row-version-moved.json": ["changedSince", "reviewAgain"],
  "too-large-for-one-save.json": ["other", undefined],
  "user-disabled.json": ["other", "retry"],
  "write-not-allowed.json": ["noWriteRecord", undefined],
  "write-refused-by-a-plug-in.json": ["writeFailed", undefined],
  "write-time-ran-out.json": ["other", undefined],
  "write-version-moved.json": ["changedSince", "reviewAgain"],
};
for (const [folder, at, expected] of [["prepare-fault", "check", CHECK], ["apply-fault", "save", SAVE]] as const) {
  // A new saved fault is worded here before it ships.
  assert.deepEqual(readdirSync(join(CASES, folder)).sort(), Object.keys(expected).sort(), `every fault of ${folder} is said`);
  for (const [file, [kind, action]] of Object.entries(expected)) {
    const said = say(fault(folder, file), at);
    assert.deepEqual([said.kind, said.action], [kind, action], `${folder}/${file}`);
    // Each is a first line with no full stop, and a reason line, the server's sentence or the platform's message under it.
    assert.ok(said.title.trim().length > 0 && !said.title.trim().endsWith("."), `${folder}/${file} has a first line`);
    assert.ok((said.sentence ?? said.detail ?? said.platform ?? "").trim().length > 0, `${folder}/${file} has a reason`);
    // A refusal the control has no words of its own for keeps the server's own sentence under the control's.
    if (kind === "other" || kind === "chrona") {
      assert.equal(said.detail, fault(folder, file).message, `${folder}/${file} keeps the server's sentence`);
    } else {
      // The control's own words: the server's sentence is in no line the planner reads.
      assert.equal(said.detail, undefined, `${folder}/${file} is said in the control's words`);
    }
  }
}

// ---------------------------------------------------------------- the sentences
// A box is a bold first line and a reason line; a reason that says to discard offers Discard proposal.
assert.deepEqual(say(fault("prepare-fault", "run-expired.json"), "plan"), { action: "discard", kind: "runGone", sentence: "Run Auto Schedule again.", title: "This plan has expired" });
// The work table is said in the plural, in the customer's own words: never "the table work order".
assert.deepEqual(say(fault("prepare-fault", "no-write-access.json"), "check"), { kind: "noWrite", sentence: "Ask your administrator.", title: "You need Write access to work orders" });
assert.equal(say(refusal("forbidden", { access: "write", tableName: "Bookings" }), "check").title, "You need Write access to bookings");
assert.deepEqual(say(fault("apply-fault", "expired.json"), "save"), { action: "applyAgain", kind: "expired", sentence: words.sbSaveExpired, title: "The changes weren’t applied" });
// Each refusal of a check that had only the general sentence has its own, with no number of the server's in it.
assert.equal(say(fault("prepare-fault", "reads-out-of-time.json"), "check").sentence, words.sbSaveTooSlow);
assert.equal(say(fault("prepare-fault", "planned-by-hand.json"), "check").sentence, words.sbSaveByHand);
// A failed write names the work item by its label on the board. The server's sentence, with Dataverse's own, is in no
// line of the sentence: it is kept apart for Details, and the record is named for "Drop it and save the rest".
const failedWrite = say(fault("apply-fault", "write-refused-by-a-plug-in.json"), "save");
assert.deepEqual(failedWrite, { kind: "writeFailed", platform: fault("apply-fault", "write-refused-by-a-plug-in.json").message, record: WO8, title: "Dataverse refused the save of WO-1008" });
assert.match(failedWrite.platform ?? "", /Dataverse said: A work order on hold can’t be reassigned\./);
const noAccess = say(fault("apply-fault", "write-not-allowed.json"), "save");
assert.deepEqual([noAccess.title, noAccess.sentence, noAccess.record, noAccess.detail], ["You don’t have Write access to WO-1008", "Ask your administrator.", WO8, undefined]);
assert.match(noAccess.platform ?? "", /prvWritefsdemo_workorder/);
// A record the board holds no label for is said with the table's own name for one record.
assert.equal(say(refusal("service_unavailable", { record: "another", step: "write" }), "save").title, "Dataverse refused the save of a work order");
assert.equal(say(refusal("forbidden", { record: "another" }), "save").title, "You don’t have Write access to a work order");
// The same code at the check and at the save: a check is held up by another save, a save by a record that changed.
assert.deepEqual([say(refusal("schedule_conflict", { count: "1", records: "x" }), "check").kind, say(refusal("schedule_conflict", { count: "1", records: "x" }), "save").kind], ["otherSave", "changedSince"]);
// Nothing answered: the connection. An answer that is none: said as what was asked, with Try again and no detail.
const lost: RunRefusal = { adapter: false, code: "network", message: "Failed to fetch", parameters: {}, status: 0 };
assert.deepEqual(say(lost, "save"), { action: "retry", kind: "noConnection", sentence: words.sbStateFailedConnection, title: "The changes weren’t applied" });
const unread: RunRefusal = { adapter: false, code: "bad_answer", message: "The answer is not a run's plan.", parameters: {}, status: 200 };
assert.deepEqual(say(unread, "plan"), { action: "retry", kind: "other", sentence: "Try again in a moment.", title: "Couldn’t read the plan" });
assert.equal(say(unread, "check").title, "The changes weren’t applied");
assert.equal(say(unread, "save").title, "The changes weren’t applied");
assert.equal(say(fault("prepare-fault", "session-refused.json"), "plan").title, "Couldn’t read the plan");
// What the planner fixes in Scheduler settings.
// The check's size refusal (the prepared change does not fit its receipt): the board's own words and a way forward, not
// the server's sentence. A save refused for its size with `calls` or `seconds` is saved in parts instead (partsOffered).
const tooLarge = say(refusal("capacity_exceeded", { rows: "11200" }), "check");
assert.deepEqual([tooLarge.kind, tooLarge.sentence, tooLarge.action, tooLarge.detail], ["tooMany", "This plan is too large to apply. Run Auto Schedule for fewer days.", "discard", undefined]);
assert.equal(say(refusal("capacity_exceeded", { calls: "3", most: "500", rows: "1200" }), "save").kind, "other");
assert.deepEqual([say(refusal("invalid_config"), "check").action, say(refusal("prerequisite_missing", { draft: "true" }), "check").action], ["settings", "settings"]);

// ---------------------------------------------------------------- a save too large for one transaction, and a part that failed
assert.deepEqual(partsOffered(fault("apply-fault", "too-large-for-one-save.json")), { calls: 2 });
// The write time ran out: the server names no number of parts.
assert.deepEqual(partsOffered(fault("apply-fault", "write-time-ran-out.json")), {});
assert.equal(partsOffered(refusal("capacity_exceeded", { calls: "1", rows: "2" })), undefined);
assert.equal(partsOffered({ ...lost }), undefined);
assert.deepEqual(partFailed(fault("apply-fault", "later-part-write-failed.json")), { changes: 1, changesRemaining: 1, written: 1 });
assert.deepEqual(partFailed(fault("apply-fault", "later-part-changed.json")), { changes: 1, changesRemaining: 1, written: 1 });
assert.equal(partFailed(fault("apply-fault", "write-refused-by-a-plug-in.json")), undefined);
// The rows written hold other work too, written for its travel alone: the refusal's own count of the changes is the one read.
assert.deepEqual(partFailed(refusal("service_unavailable", { changesRemaining: "0", changesWritten: "13", remaining: "37", written: "50" })), { changes: 13, changesRemaining: 0, written: 50 });
// A refusal that says rows were written and not how many changes are saved is not read: no row count stands in for them.
assert.equal(partFailed(refusal("service_unavailable", { remaining: "37", written: "50" })), "unreadable");
assert.equal(partFailed(refusal("service_unavailable", { changesRemaining: "0", changesWritten: "51", remaining: "37", written: "50" })), "unreadable");
assert.equal(partFailed(refusal("service_unavailable", { changesRemaining: "x", changesWritten: "13", remaining: "37", written: "50" })), "unreadable");
assert.equal(partFailed(refusal("service_unavailable", { changesRemaining: "0", changesWritten: "13", remaining: "0", written: "50" })), "unreadable");

// ---------------------------------------------------------------- the bar's states (batch B3: Apply, no dialog)
// The save writes 758 rows, and 120 of them are the planner's changes: the others are work written for its travel alone.
const prepared: Prepared = { counts: { changes: 120, noChange: 1, toWrite: 758, unassignments: 2 }, expiresAt: "2026-11-18T10:05:00Z", operationId: "op-12345678", preparedChangeId: "change", status: "prepared", unassigned: 7 };
const number = (value: number): string => new Intl.NumberFormat("en-US").format(value);
const labels = { settings: "Scheduler settings", tryAgain: "Try again" };
const isChange = (record: string): boolean => record.replace(/[{}]/g, "").toLowerCase() === WO8;
const bar = (view: SaveStage) => sayApply(view, words, names, nameOf, inText, number, labels, isChange);
// In flight: a spinner, what it does and one count over every part; Apply is off. Nothing counts as saved until a call answers.
assert.deepEqual(bar({ stage: "preparing" }), { busy: true, kind: "preparing", lines: [], title: "Applying…" });
assert.deepEqual(bar({ changes: 0, parts: false, prepared, stage: "saving", written: 0 }), { busy: true, kind: "saving", lines: [], title: "Applying… 0 of 120" });
// A save in parts shows no part: one count, the share saved on its bar (Matt 2026-11-19: "it should be transparent").
// The count is of the planner's changes; the bar's share is of the rows, which are never said as a number.
assert.deepEqual(bar({ changes: 120, parts: true, prepared, stage: "saving", written: 500 }), { busy: true, kind: "saving", lines: [], progress: 500 / 758, title: "Applying… 120 of 120" });
assert.deepEqual(bar({ parts: false, prepared, stage: "asking", written: 0 }), { busy: true, kind: "asking", lines: [], title: "Checking the result…" });
assert.deepEqual([inFlight({ stage: "preparing" }), inFlight({ changes: 0, parts: false, prepared, stage: "saving", written: 0 }), inFlight({ parts: false, prepared, stage: "asking", written: 0 })], [true, true, true]);
assert.deepEqual([mayHaveWritten({ changes: 1, changesRemaining: 1, prepared, stage: "partly", written: 1 }), mayHaveWritten({ parts: false, prepared, stage: "unknown", written: 0 }), mayHaveWritten({ parts: false, prepared, refusal: lost, stage: "failed" })], [true, true, false]);
// Every result is an error with what to do in Apply's place; none is a warning.
const changed = bar({ changed: { count: 5, first: [{ id: WO8, reason: "pinned" }, { id: "other", reason: "time_changed" }], status: "changed" }, stage: "changed" });
assert.deepEqual(changed, {
  busy: false,
  intent: "error",
  kind: "changed",
  lines: ["WO-1008: pinned now", "Work Order: its time changed", "+3 more"],
  next: { does: "reviewAgain", label: "Review again" },
  // ui-gate 2026-11-19: the title leads with the outcome.
  title: "Nothing was applied: 5 work orders changed since you reviewed them",
});
assert.equal(bar({ changed: { count: 1, first: [{ id: WO8, reason: "other" }], status: "changed" }, stage: "changed" }).title, "Nothing was applied: 1 work order changed since you reviewed it");
assert.equal(sayChangedReason("other", words), "was changed by someone else");
// Applied in part: the changes saved are those sent that the receipt does not name as not saved; before it names them, none.
{
  const changes = [
    { id: "a", work: "{A}" },
    { id: "b", work: "B" },
    { cant: "noResource", id: "c", work: "C" },
    { id: "d", work: "D" },
  ];
  assert.deepEqual([...(savedInPart(changes, new Set(["d"]), { changes: 1, changesRemaining: 1, notSaved: ["b"], prepared, stage: "partly", written: 1 }) ?? [])], ["a"], "dropped, left out and not saved are not saved");
  assert.equal(savedInPart(changes, new Set(), { changes: 2, changesRemaining: 2, prepared, stage: "partly", written: 2 }), undefined, "no receipt yet: none is shown as saved");
  assert.equal(savedInPart(changes, new Set(), { stage: "preparing" }), undefined);
}
// Prepare refused: the connection lost, with Try again (the whole Apply again); expired, with Apply again.
assert.deepEqual(bar({ refusal: lost, stage: "refused" }), { busy: false, intent: "error", kind: "noConnection", lines: [words.sbStateFailedConnection], next: { does: "applyAgain", label: "Try again" }, title: "The changes weren’t applied" });
assert.deepEqual(bar({ parts: false, prepared, refusal: fault("apply-fault", "expired.json"), stage: "failed" }).next, { does: "applyAgain", label: "Apply again" });
// A failed write: one plain sentence, the platform's message under Details only; Try again sends the same prepared change.
const write = bar({ parts: false, prepared, refusal: fault("apply-fault", "write-refused-by-a-plug-in.json"), stage: "failed" });
assert.deepEqual([write.intent, write.title, write.lines, write.next], ["error", "Dataverse refused the save of WO-1008", [], undefined]);
assert.match(write.platform ?? "", /Dataverse said/);
assert.equal(bar({ parts: false, prepared, refusal: lost, stage: "failed" }).next?.does, "saveAgain");
// No answer: the receipt is read, never a new save; nothing written offers Apply again, a result not known Check the result.
assert.deepEqual(bar({ parts: false, prepared, stage: "notWritten" }), { busy: false, intent: "error", kind: "notWritten", lines: [words.sbSaveNotWritten], next: { does: "saveAgain", label: "Apply again" }, title: "The changes weren’t applied" });
assert.deepEqual(bar({ parts: false, prepared, stage: "unknown", written: 0 }).next, { does: "checkResult", label: "Check the result" });
// Saved in part: how many of how many, the cause, the work items not applied; a record a retry can't save is dropped and the rest applied.
const partly = bar({ cause: fault("apply-fault", "later-part-write-failed.json"), changes: 1, changesRemaining: 1, notSaved: [WO8], prepared, stage: "partly", written: 1 });
assert.equal(partly.title, "Applied in part");
assert.equal(partly.intent, "error");
assert.deepEqual(partly.lines.filter((line) => line.startsWith("1 of") || line.startsWith("Not applied")), ["1 of 2 applied", "Not applied: WO-1008"]);
assert.deepEqual(partly.next, { does: "dropAndApplyRest", label: "Drop WO-1008 and apply the rest" });
// One that changed: Review again. One found unfinished with where it stands: Apply the rest.
const partChanged = bar({ cause: fault("apply-fault", "later-part-changed.json"), changes: 1, changesRemaining: 1, prepared, stage: "partly", written: 1 });
assert.equal(partChanged.next?.does, "reviewAgain");
// Under "Applied in part" the cause is said by its reason: "The changes weren't applied" would contradict the count.
assert.deepEqual(partChanged.lines, ["1 of 2 applied", words.sbSaveChangedSince]);
assert.deepEqual(bar({ changes: 100, changesRemaining: 20, continuation: "c1", prepared, stage: "partly", written: 500 }).next, { does: "applyRest", label: "Apply the rest" });
// The numbers are the planner's changes, never the rows: 500 rows are written and 258 are left, and 100 of 120 changes are applied.
// Of the rows not saved, only the planner's changes are named: a row written for its travel alone has a name on the board and is no change.
{
  const named = (record: string): string | undefined => (record === "travel-only" ? "WO-1009" : nameOf(record));
  const rows = sayApply({ changes: 100, changesRemaining: 20, continuation: "c1", notSaved: ["travel-only", WO8], prepared, stage: "partly", written: 500 }, words, names, named, inText, number, labels, isChange);
  assert.deepEqual(rows.lines, ["100 of 120 applied", "Not applied: WO-1008 +19 more"]);
}
// The confirmation of a whole save names what was applied and what stays unassigned.
assert.equal(sayApplied(17, 7, words, names, number), "17 changes applied · 7 work orders still unassigned");
assert.equal(sayApplied(1, 1, words, names, number), "1 change applied · 1 work order still unassigned");
assert.equal(sayApplied(1200, 0, words, names, number), "1,200 changes applied");
// The defect of 2026-12-07: the bar said 13 changes and the confirmation 87, the rows written. The confirmation says the save's `changes`.
assert.equal(sayApplied(13, 0, words, names, number), "13 changes applied");

// ---------------------------------------------------------------- the check's lists
assert.deepEqual(["not_read", "pinned", "resource_not_ready", "time_changed", "differs_from_seen", "outside_window"].map((reason) => sayChangedReason(reason, words)), [
  "no longer on the board",
  "pinned now",
  "its resource is no longer ready",
  "its time changed",
  "was changed by someone else",
  "was changed by someone else",
]);
assert.equal(sayCount(1, words.sbAppliedUnassignedOne, words.sbAppliedUnassignedMany, names.workItem, names.work, number), "1 work order still unassigned");

// ---------------------------------------------------------------- one count of unassigned work, split by cause
// The check counted 6: the plan had no place for 4, the save takes 1 off its resource, and 1 is in a change the planner dropped.
const six = unassignedParts(6, 1, { cantUnassigned: 0, droppedUnassigned: 1 });
assert.deepEqual(six, { cant: 0, dropped: 1, noPlace: 4, takenOff: 1 });
assert.equal(sayUnassignedParts(six, words, number), "4 had no place in the plan · 1 with the assignment removed · 1 in changes you dropped, which stay as they are");
// A cause with none is left out; the parts always add up to the count.
assert.equal(sayUnassignedParts(unassignedParts(3, 0, { cantUnassigned: 0, droppedUnassigned: 0 }), words, number), "3 had no place in the plan");
assert.equal(sayUnassignedParts(unassignedParts(2, 0, { cantUnassigned: 1, droppedUnassigned: 0 }), words, number), "1 had no place in the plan · 1 in changes that can’t be saved, which stay as they are");
for (const [total, off, cant, dropped] of [[6, 1, 0, 1], [1, 3, 2, 2], [0, 0, 0, 0], [5, 0, 9, 9]] as const) {
  const parts = unassignedParts(total, off, { cantUnassigned: cant, droppedUnassigned: dropped });
  assert.equal(parts.cant + parts.dropped + parts.noPlace + parts.takenOff, total);
  assert.ok(Math.min(parts.cant, parts.dropped, parts.noPlace, parts.takenOff) >= 0);
}
assert.equal(sayCount(1200, words.sbSaveChangedOne, words.sbSaveChangedMany, names.workItem, names.work, number), "Nothing was applied: 1,200 work orders changed since you reviewed them");

// A plan that came and can't be read (AdapterPlan, answer=unreadable): asking again answers the same, so no Try again;
// the proposal is discarded and Auto Schedule runs again. A plan's call that failed for another cause keeps Try again.
assert.deepEqual(say(refusal("service_unavailable", { answer: "unreadable", step: "plan" }, "Chrona’s answer of the run’s plan couldn’t be read: an itinerary item is of the kind TRAVEL. Nothing was saved."), "plan"), {
  action: "discard",
  detail: "Chrona’s answer of the run’s plan couldn’t be read: an itinerary item is of the kind TRAVEL. Nothing was saved.",
  kind: "planUnreadable",
  sentence: words.sbSaveRunAgain,
  title: words.sbProposalFailed,
});
assert.equal(say(refusal("service_unavailable", { step: "plan" }), "plan").action, "retry");

console.log("boardSaveState tests passed");
