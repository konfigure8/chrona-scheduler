/**
 * Each refusal of the board's read to its state and sentence (SchedulerBoard/boardStates.ts), from the saved faults of
 * chr_AdapterRead in packages/chrona-contracts/cases/adapter/read-fault and the other codes the read refuses with.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { Refusal } from "../SchedulerBoard/boardRead";
import { defaultSchedulerStrings } from "@chrona/scheduler-ui";

import { boardHourOf, failedState, type KnownNames, notSavedState, noZoneState, stateOf, zoneUnknownState } from "../SchedulerBoard/boardStates";
import { englishBoardWords as words } from "../SchedulerBoard/boardStrings";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter", "read-fault");
interface Fault { code: string; message: string; parameters?: { name: string; value: string }[] }
const fault = (file: string): Fault => JSON.parse(readFileSync(join(CASES, file), "utf8")) as Fault;
const adapter = (from: Fault, status = 400): Refusal => ({
  adapter: true,
  code: from.code,
  message: from.message,
  parameters: Object.fromEntries((from.parameters ?? []).map((one) => [one.name, one.value])),
  part: "resources",
  status,
});

// No active setup and no draft; a draft never activated: the refusal's `draft` tells the two apart.
assert.deepEqual(stateOf(adapter(fault("no-active-setup.json")), words), {
  kind: "noSetup",
  rereadOnShow: true,
  retry: false,
  sentence: "This scheduler isn’t set up yet. Start setup to pick the tables it plans.",
  settings: true,
});
assert.deepEqual(stateOf(adapter(fault("no-active-setup-with-draft.json")), words), {
  kind: "draft",
  rereadOnShow: true,
  retry: false,
  sentence: "Finish and activate the setup in Scheduler settings.",
  settings: true,
});
// The setup needs repair: fixed in Scheduler settings, which the state offers to open, so it offers no Try again.
assert.deepEqual(stateOf(adapter({ code: "invalid_config", message: "The setup has 2 problems." }), words), {
  kind: "repair",
  rereadOnShow: true,
  retry: false,
  sentence: "This scheduler’s setup needs repair. Fix it in Scheduler settings.",
  settings: true,
});
// The scheduler's row lacks a board setting: the read gives none a value, and the planner sets them in Scheduler
// settings. No Try again: reading again answers the same.
assert.deepEqual(stateOf(adapter(fault("no-board-settings.json")), words), {
  kind: "noSettings",
  rereadOnShow: true,
  retry: false,
  sentence: "This scheduler’s board settings aren’t set. Set them in Scheduler settings.",
  settings: true,
});
// What the planner fixes in Scheduler settings offers to open them; what someone else or a moment fixes does not.
const opensSettings = (state: { settings?: true }): boolean => state.settings === true;
assert.equal(opensSettings(stateOf(adapter({ code: "forbidden", message: "x" }, 403), words)), false);
assert.equal(opensSettings(stateOf(adapter({ code: "service_unavailable", message: "x" }, 503), words)), false);
assert.equal(opensSettings(failedState(words)), false);
assert.equal(opensSettings(notSavedState(words)), false, "a record that is not saved has no settings to open");
// The table's name reads as it does in every other sentence of the board: the way the caller writes a name in a text.
assert.equal(
  stateOf(adapter({ code: "forbidden", message: "x", parameters: [{ name: "tableName", value: "Work Orders" }] }, 403), words, undefined, (name) => name.toLowerCase()).sentence,
  "You don’t have access to the table work orders. Ask your administrator for Read access.",
);
// Missing access: the server names the table; without a name, the general sentence.
assert.deepEqual(
  stateOf(adapter({ code: "forbidden", message: "You need Read access to the table Work Orders.", parameters: [{ name: "table", value: "fsdemo_workorder" }, { name: "tableName", value: "Work Orders" }] }, 403), words),
  { kind: "noAccess", rereadOnShow: false, retry: true, sentence: "You don’t have access to the table Work Orders. Ask your administrator for Read access." },
);
assert.equal(
  stateOf(adapter({ code: "forbidden", message: "You need Read access to this scheduler." }, 403), words).sentence,
  "You don’t have access to the records this scheduler reads. Ask your administrator for Read access.",
);
// A table's name is put in as it is, never read as a placeholder.
assert.equal(
  stateOf(adapter({ code: "forbidden", message: "x", parameters: [{ name: "tableName", value: "{count} $& Orders" }] }), words).sentence,
  "You don’t have access to the table {count} $& Orders. Ask your administrator for Read access.",
);
// No time zone: the read refuses it (the row is read on the server), and the board says so; no zone is borrowed.
const noZone = { kind: "noZone", rereadOnShow: true, retry: true, sentence: "This scheduler has no time zone. Set its time zone in Scheduler settings.", settings: true };
assert.deepEqual(noZoneState(words), noZone);
assert.deepEqual(stateOf(adapter({ code: "prerequisite_missing", message: "This scheduler has no time zone. Set its time zone, then open setup again." }), words), noZone);
// A time zone Chrona cannot read dates in: the same state, with the server's sentence, which names the zone.
assert.deepEqual(
  stateOf(adapter({ code: "prerequisite_missing", message: "This scheduler’s time zone, Mars/Olympus, isn’t one Chrona can read dates in.", parameters: [{ name: "timeZone", value: "Mars/Olympus" }] }), words),
  { ...noZone, detail: "This scheduler’s time zone, Mars/Olympus, isn’t one Chrona can read dates in." },
);
// Try again shows where reading again can help: not where the planner must first set the scheduler up or save it.
const tryAgain = (state: { retry: boolean }): boolean => state.retry;
assert.equal(tryAgain(stateOf(adapter(fault("no-active-setup.json")), words)), false, "not set up: no Try again");
assert.equal(tryAgain(stateOf(adapter(fault("no-active-setup-with-draft.json")), words)), false, "a draft not activated: no Try again");
assert.equal(tryAgain(notSavedState(words)), false);
assert.equal(tryAgain(failedState(words)), true, "a failed read: Try again");
assert.equal(tryAgain(stateOf(adapter({ code: "service_unavailable", message: "x" }, 503), words)), true);
assert.equal(tryAgain(stateOf(adapter({ code: "forbidden", message: "x" }, 403), words)), true);
// No time zone keeps Try again beside Scheduler settings, where the zone is set.
assert.equal(tryAgain(noZoneState(words)), true);
assert.equal(tryAgain(stateOf(adapter({ code: "invalid_config", message: "x" }), words)), false, "needs repair: no Try again");
// A zone the server reads and this browser does not know: named, and no Try again (reading again answers the same zone).
assert.deepEqual(zoneUnknownState(words, "Mars/Olympus"), {
  kind: "noZone",
  rereadOnShow: true,
  retry: false,
  sentence: "This browser doesn’t know this scheduler’s time zone, Mars/Olympus. Set another time zone in Scheduler settings.",
  settings: true,
});
// The two still read again when the board shows again.
assert.equal(stateOf(adapter(fault("no-active-setup.json")), words).rereadOnShow, true);
assert.equal(stateOf(adapter(fault("no-active-setup-with-draft.json")), words).rereadOnShow, true);
// A record that is not saved yet: nothing to read again until it is saved.
assert.deepEqual(notSavedState(words), { kind: "notSaved", rereadOnShow: false, retry: false, sentence: "Save this scheduler to see its board." });

// Every other refusal is a failed read with Try again, and says what was not read and what to do.
const failed = (sentence: string, detail?: string): unknown => ({ ...(detail === undefined ? {} : { detail }), kind: "failed", rereadOnShow: false, retry: true, sentence });
const SCHEDULER_SENTENCE = "Couldn’t read this scheduler’s setup or records. Try again in a moment.";
/** The names the board knows from an earlier answer; the read's own, where a part of it answered, come first. */
const known: KnownNames = (which, fromRead) => {
  const name = fromRead?.[which] ?? { resources: "Technicians", work: "Work Orders" }[which];
  return { Table: name, table: name.toLowerCase() };
};
const down = { code: "service_unavailable", message: "The records of Work orders couldn’t be read." };
// The work alone (with Manual also the work with no time): the work table's own name, as the customer wrote it.
assert.deepEqual(stateOf({ ...adapter(down, 503), part: "work", parts: ["work", "unscheduled"] }, words, known), failed("Couldn’t read your work orders. Try again in a moment.", down.message));
assert.deepEqual(stateOf({ ...adapter(down, 503), part: "work" }, words, known), failed("Couldn’t read your work orders. Try again in a moment.", down.message));
// The name another part of the same read answered is the one used.
assert.equal(stateOf({ ...adapter(down, 503), names: { work: "Visits" }, part: "unscheduled", parts: ["unscheduled"] }, words, known).sentence, "Couldn’t read your visits. Try again in a moment.");
// The resources alone: the resources' table.
assert.equal(stateOf({ ...adapter(down, 503), part: "resources", parts: ["resources"] }, words, known).sentence, "Couldn’t read your technicians. Try again in a moment.");
// Both, or a table whose name the board does not know: the scheduler's setup or records; no name is made up.
assert.deepEqual(stateOf({ ...adapter(down, 503), parts: ["resources", "work", "unscheduled"] }, words, known), failed(SCHEDULER_SENTENCE, down.message));
assert.deepEqual(stateOf({ ...adapter(down, 503), part: "work", parts: ["work"] }, words), failed(SCHEDULER_SENTENCE, down.message));
assert.deepEqual(failedState(words), failed(SCHEDULER_SENTENCE));
// A table's name is put in as it is, never read as a placeholder.
assert.equal(
  stateOf({ ...adapter(down, 503), part: "work" }, words, () => ({ Table: "{count} $& Orders", table: "{count} $& orders" })).sentence,
  "Couldn’t read your {count} $& orders. Try again in a moment.",
);
assert.deepEqual(stateOf(adapter(fault("unscheduled-in-fixed-date.json")), words).kind, "failed");
// Nothing answered: the connection. A platform error and an answer that cannot be read: what was not read; the
// platform's message is not shown (it is logged).
assert.deepEqual(
  stateOf({ adapter: false, code: "network", message: "Failed to fetch", parameters: {}, part: "work", status: 0 }, words, known),
  failed("Couldn’t reach the server. Check your connection, then try again."),
);
assert.deepEqual(stateOf({ adapter: false, code: "no_client_url", message: "x", parameters: {}, part: "resources", status: 0 }, words, known), failed("Couldn’t reach the server. Check your connection, then try again."));
assert.deepEqual(stateOf({ adapter: false, code: "500", message: "An unexpected error occurred.", parameters: {}, part: "work", status: 500 }, words, known), failed("Couldn’t read your work orders. Try again in a moment."));
assert.deepEqual(
  stateOf({ adapter: false, code: "500", message: "An unexpected error occurred.", parameters: {}, part: "resources", parts: ["resources", "work", "unscheduled"], status: 500 }, words, known),
  failed(SCHEDULER_SENTENCE),
);
assert.deepEqual(stateOf({ adapter: false, code: "bad_answer", message: "The read answered no ResultJson.", parameters: {}, part: "resources", status: 200 }, words, known), failed("Couldn’t read your technicians. Try again in a moment."));
// A setup that changed twice while the board read: the failure, with no sentence of the server's under it.
assert.deepEqual(stateOf({ ...adapter({ code: "stale_revision", message: "The setup changed. Read again." }, 412), parts: ["resources", "work"] }, words, known), failed(SCHEDULER_SENTENCE));
// A prerequisite the control has no words for: never taken for "not set up" or "no time zone"; the server's sentence shows.
assert.deepEqual(
  stateOf({ ...adapter({ code: "prerequisite_missing", message: "This scheduler needs a licence.", parameters: [{ name: "licence", value: "none" }] }), parts: ["resources", "work", "unscheduled"] }, words, known),
  failed(SCHEDULER_SENTENCE, "This scheduler needs a licence."),
);
// A code that is not the adapter's is never read as one: a platform error that happens to say forbidden is a failure.
assert.equal(stateOf({ adapter: false, code: "forbidden", message: "", parameters: {}, part: "work", status: 403 }, words).kind, "failed");

// The board's hour format: the scheduler's Time format, else the user's Power Apps pattern.
assert.deepEqual(boardHourOf(undefined, { shortTimePattern: "h:mm tt" }), { format: "12" });
assert.deepEqual(boardHourOf(1, { shortTimePattern: "HH:mm" }), { format: "24" });
assert.deepEqual(boardHourOf(2, { shortTimePattern: "HH:mm" }), { format: "12" });
assert.deepEqual(boardHourOf(3, { shortTimePattern: "h:mm tt" }), { format: "24" });
// A pattern that cannot be read, or a code the board does not know: the board carries on on the 24-hour clock and
// names the cause for the log (Matt 2026-12-11: "24-hour, keep working"). Never the user's 12-hour for an unknown code.
assert.deepEqual(boardHourOf(undefined, {}), { format: "24", unread: "pattern" });
assert.deepEqual(boardHourOf(1, { shortTimePattern: "mm:ss" }), { format: "24", unread: "pattern" });
assert.deepEqual(boardHourOf(undefined, undefined), { format: "24", unread: "pattern" });
assert.deepEqual(boardHourOf(7, { shortTimePattern: "h:mm tt" }), { format: "24", unread: "setting" });
// A fixed format stands when the user's pattern cannot be read.
assert.deepEqual(boardHourOf(2, {}), { format: "12" });

console.log("boardStates tests passed");
