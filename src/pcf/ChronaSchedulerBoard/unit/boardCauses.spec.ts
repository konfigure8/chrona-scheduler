/**
 * What the board says of a record the read answers as not ready (SchedulerBoard/boardCauses.ts), on the causes of
 * the saved answers of chr_AdapterRead in packages/chrona-contracts/cases/adapter and on each shape the server's
 * causes take. The words are the board's own short forms (Matt 2026-11-17): the thing that is missing, and never "Not
 * ready". Every cause code the setup page words has a short form here; the setup's field names are the setup page's.
 * A cause the control has no words for shows the server's sentence and is reported; no cause is dropped.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  AVAILABILITY_SHORT_FORMS,
  SHORT_FORMS,
  SKILL_SHORT_FORMS,
  TERRITORY_SHORT_FORMS,
  causeText,
  resourceMark,
  timeOf,
  workMark,
} from "../SchedulerBoard/boardCauses";
import { englishCauseWords } from "../SchedulerBoard/boardCauseWords";
import type { ReadCause, ReadResource, ReadWork } from "../SchedulerBoard/boardRead";
import { BOARD_WORD_KEYS, SHIPPED_LANGUAGES, boardWordsFor, englishBoardWords, tableInSentence } from "../SchedulerBoard/boardStrings";

// Compiled into out-unit/ChronaSchedulerBoard/unit; the control folders stay in the source tree.
const ROOT = join(__dirname, "..", "..", "..");
const REPO = join(ROOT, "..", "..");
const CASES = join(REPO, "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(file: string): T => JSON.parse(readFileSync(join(CASES, file), "utf8")) as T;

function readResx(path: string): Record<string, string> {
  const xml = readFileSync(path, "utf8");
  const entries: Record<string, string> = {};
  const pattern = /<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g;
  for (let match = pattern.exec(xml); match; match = pattern.exec(xml)) {
    entries[match[1] as string] = (match[2] as string).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
  }
  return entries;
}

// ---------------------------------------------------------------- the setup's field names: the setup page's
/**
 * The setup page's words of one language, read from its source as text (the package is not this control's to compile):
 * each `key: "text",` line of the dictionary, the first of a key.
 */
function setupWords(file: string): Record<string, string> {
  const found: Record<string, string> = {};
  for (const line of readFileSync(join(REPO, "packages", "data-wrangler", file), "utf8").split(/\r?\n/)) {
    const match = /^ {4}(\w+): ("(?:[^"\\]|\\.)*"),?\s*(?:\/\/.*)?$/.exec(line);
    if (match && !((match[1] as string) in found)) {
      found[match[1] as string] = JSON.parse(match[2] as string) as string;
    }
  }
  return found;
}
const SETUP: Readonly<Record<number, Readonly<Record<string, string>>>> = {
  1031: setupWords("languages/germanWords.ts"),
  1033: setupWords("src/setupWords.tsx"),
  1036: setupWords("languages/frenchWords.ts"),
  1040: setupWords("languages/italianWords.ts"),
  1043: setupWords("languages/dutchWords.ts"),
  1046: setupWords("languages/brazilianPortugueseWords.ts"),
  2070: setupWords("languages/portugueseWords.ts"),
  3082: setupWords("languages/spanishWords.ts"),
};
const fieldKeys = Object.keys(englishCauseWords).filter((key) => key.startsWith("sbc_"));
const shortKeys = Object.keys(englishCauseWords).filter((key) => key.startsWith("sbs_"));
assert.ok(fieldKeys.length >= 26 && shortKeys.length >= 25 && fieldKeys.length + shortKeys.length === Object.keys(englishCauseWords).length);
for (const [id, setup] of Object.entries(SETUP)) {
  const own = readResx(join(ROOT, "strings", `SchedulerBoard.${id}.resx`));
  for (const key of fieldKeys) {
    const setupKey = key.slice("sbc_".length);
    assert.equal(typeof setup[setupKey], "string", `the setup page has the key ${setupKey}`);
    assert.equal(own[key], setup[setupKey], `${id}: ${key} is the setup page's ${setupKey}`);
  }
  // The board never says the status: no text of it holds Review's "Not ready".
  for (const [key, text] of Object.entries(own)) {
    if (key.startsWith("sb")) {
      assert.ok(!text.includes(setup.rvNotReady as string), `${id}: ${key} does not say “${String(setup.rvNotReady)}”`);
    }
  }
}

// ---------------------------------------------------------------- every code the setup page words has a short form
/** The codes of a map of the setup page's (packages/data-wrangler, setupLogic.tsx), read from its source as text. */
function setupCodes(name: string): string[] {
  const source = readFileSync(join(REPO, "packages", "data-wrangler", "src", "setupLogic.tsx"), "utf8");
  const found = new RegExp(`export const ${name}: Record<string, string> = \\{([^}]*)\\}`).exec(source);
  assert.ok(found, `the setup page has ${name}`);
  return [...(found[1] as string).matchAll(/(\w+):\s*'/g)].map((match) => match[1] as string);
}
const worded = (map: Readonly<Record<string, unknown>>, code: string): boolean => Object.prototype.hasOwnProperty.call(map, code);
const recordCodes = setupCodes("RECORD_WORDS");
assert.ok(recordCodes.length >= 21 && recordCodes.includes("value_empty") && recordCodes.includes("pinned_resource_left_out"));
for (const code of recordCodes) {
  assert.ok(worded(SHORT_FORMS, code), `${code}: the board has a short form`);
}
for (const code of setupCodes("SKILL_RECORD_WORDS")) {
  assert.ok(worded(SKILL_SHORT_FORMS, code), `${code}: the board has a short form`);
}
for (const code of setupCodes("TERRITORY_RECORD_WORDS")) {
  assert.ok(worded(TERRITORY_SHORT_FORMS, code), `${code}: the board has a short form`);
}
for (const code of setupCodes("AVAILABILITY_RECORD_WORDS")) {
  assert.ok(worded(AVAILABILITY_SHORT_FORMS, code), `${code}: the board has a short form`);
}
// Each short form is a text of the control, in every language (unit/strings.spec.ts holds the languages to the keys).
const allForms = [...Object.values(SHORT_FORMS), ...Object.values(TERRITORY_SHORT_FORMS), ...Object.values(AVAILABILITY_SHORT_FORMS), ...Object.values(SKILL_SHORT_FORMS).flatMap((one) => Object.values(one))];
for (const key of allForms) {
  assert.ok((BOARD_WORD_KEYS as readonly string[]).includes(key), `${key} is a text of the control`);
}
// And every short form is used: no text is kept that nothing says.
for (const key of shortKeys) {
  assert.ok(
    allForms.includes(key) || ["sbs_noWindowEnd", "sbs_noWindowStart", "sbs_pinnedLeftOutNoName", "sbs_hoursSkipped", "sbs_hoursTwice", "sbs_availabilityNoStart", "sbs_availabilityNoEnd", "sbs_availabilityColumnEmpty"].includes(key),
    `${key} is said for a cause`,
  );
}

const EN = englishBoardWords;
const lower = (name: string): string => tableInSentence(name, 1033, "en-GB");
const NAMES = { Resource: "Technician", resource: "technician" };
const text = (cause: ReadCause, names: { Resource?: string; resource?: string } = NAMES): string => causeText(cause, EN, names, lower, "en-GB").text;
const cause = (code: string, field: string, more: Partial<ReadCause> = {}): ReadCause => ({ code, field, sentence: `The server's sentence for ${code}.`, ...more });
const value = (name: string, of: string): { name: string; value: string } => ({ name, value: of });

// ---------------------------------------------------------------- the saved answers' causes
const fixedWork = saved<{ work: ReadWork[] }>("read-result/work-fixed-date.json").work;
const resources = saved<{ resources: ReadResource[] }>("read-result/resources.json").resources;
const noneWork = saved<{ work: ReadWork[] }>("read-result/work-none-half-dated.json").work;
const noneUnscheduled = saved<{ unscheduled: ReadWork[] }>("read-result/unscheduled-none.json").unscheduled;
const allCauses = [...fixedWork, ...resources, ...saved<{ work: ReadWork[] }>("read-result/work-date-range.json").work, ...noneWork, ...noneUnscheduled].flatMap((record) => record.causes);
assert.ok(allCauses.length >= 8, "the saved answers carry causes");
const outOfRange = fixedWork.flatMap((item) => item.causes).find((one) => one.code === "coordinate_out_of_range");
assert.ok(outOfRange);
assert.equal(text(outOfRange), "Longitude out of range");
// Every cause of the saved answers is worded, with the resource table's name for one record and without it.
for (const names of [NAMES, {}]) {
  for (const one of allCauses) {
    const said = causeText(one, EN, names, lower, "en-GB");
    assert.equal(said.worded, true, `${one.code} at ${String(one.field)} is worded`);
    assert.ok(!/[{}]/.test(said.text), `${one.code}: no placeholder is left in ${said.text}`);
    assert.ok(!said.text.includes("Not ready"));
  }
}

// ---------------------------------------------------------------- each shape, as it reads
assert.equal(text(cause("value_empty", "duration")), "No duration");
assert.equal(text(cause("value_empty", "longitude")), "No longitude");
// A start with no end, and an end with no start.
assert.equal(text(cause("value_empty", "end", { parameters: [value("with", "start")] })), "No end");
assert.equal(text(cause("value_empty", "start", { parameters: [value("with", "end")] })), "No start");
assert.equal(text(cause("value_empty", "endLocation")), "No end location");
// A field whose name does not read after "No" has its own text.
assert.equal(text(cause("value_empty", "windowStart")), "No time window start");
assert.equal(text(cause("value_empty", "windowEnd")), "No time window end");
assert.equal(text(cause("length_empty", "duration", { parameters: [value("columnName", "Hours")] })), "No duration");
// A value a modifier cannot read.
for (const code of ["no_word", "no_separator", "no_start_mark", "no_end_mark", "not_a_number", "not_a_length"]) {
  assert.equal(text(cause(code, "priority")), "Priority can’t be read", code);
}
assert.equal(text(cause("no_match", "priority", { parameters: [value("value", "Urgent")] })), "Priority has no match");
assert.equal(text(cause("coordinate_out_of_range", "endLocation")), "End location out of range");
assert.equal(text(cause("date_out_of_range", "start")), "Start out of range");
// A priority that is no whole number from 1 to 10 (brief S13, answer 8).
assert.equal(text(cause("priority_out_of_range", "priority", { parameters: [value("min", "1"), value("max", "10")] })), "Priority out of range");
assert.equal(text(cause("length_too_long", "duration")), "Duration too long");
assert.equal(text(cause("negative_length", "duration")), "Duration below zero");
assert.equal(text(cause("ends_before_start", "end")), "Ends before it starts");
assert.equal(text(cause("duration_longer_than_window", "duration")), "Longer than its time window");
assert.equal(text(cause("window_ends_before_start", "windowEnd")), "Time window ends before it starts");
assert.equal(text(cause("time_does_not_exist", "start")), "Start is a time the clocks skip");
assert.equal(text(cause("time_occurs_twice", "start")), "Start is a time the clocks show twice");
assert.equal(text(cause("time_zone_unknown", "timeZone", { parameters: [value("value", "Mars/Olympus")] })), "Unknown time zone");
assert.equal(text(cause("time_zone_not_read", "timeZone")), "Time zone can’t be read");
// The resource's table is named for one record, as the customer calls it; with no such name the text names none.
assert.equal(text(cause("pinned_resource_left_out", "pinned")), "Pinned, but its technician isn’t on this board");
assert.equal(text(cause("pinned_resource_left_out", "pinned"), {}), "Pinned, but its resource isn’t on this board");
// Skills, territories, availability.
assert.equal(text(cause("skill_part_empty", "requiredSkills", { parameters: [value("columnName", "Level")] })), "Required skill: can’t be read");
assert.equal(text(cause("skill_part_empty", "skills")), "Skill: can’t be read");
assert.equal(text(cause("skill_validity_unknown", "skills", { parameters: [value("columnName", "Valid to")] })), "Skill: validity not known");
assert.equal(text(cause("territory_empty", "territory")), "No territory");
assert.equal(text(cause("no_match", "territories", { parameters: [value("value", "North")] })), "Territories has no match");
assert.equal(text(cause("value_empty", "availability", { place: "/resources/availability/0/starts" })), "Availability: no start");
assert.equal(text(cause("value_empty", "availability", { place: "/resources/availability/1/ends" })), "Availability: no end");
assert.equal(text(cause("value_empty", "availability", { parameters: [value("columnName", "Kind")], place: "/resources/availability/0/decides/column" })), "Availability: Kind is empty");
assert.equal(text(cause("ends_before_start", "availability", { place: "/resources/availability/0" })), "Availability: ends before it starts");
assert.equal(
  text(cause("time_does_not_exist", "availability", { parameters: [value("date", "2026-03-29"), value("time", "02:30")], place: "/resources/usualHours/monday" })),
  "Clock change: no 02:30 on 29 Mar 2026",
);
assert.equal(
  text(cause("time_occurs_twice", "availability", { parameters: [value("date", "2026-10-25"), value("time", "02:30")], place: "/resources/usualHours" })),
  "Clock change: 02:30 twice on 25 Oct 2026",
);
// A clock change with no date to name: the server's sentence, never half a sentence.
const noDate = cause("time_does_not_exist", "availability", { parameters: [value("time", "02:30")], place: "/resources/usualHours" });
assert.deepEqual(causeText(noDate, EN, NAMES, lower, "en-GB"), { text: noDate.sentence, worded: false });
// A value is never read as a placeholder.
assert.equal(text(cause("value_empty", "availability", { parameters: [value("columnName", "{field} $1")], place: "/resources/availability/0/decides/column" })), "Availability: {field} $1 is empty");

// ---------------------------------------------------------------- a cause the control has no words for
const newCode = cause("a_code_of_next_year", "duration");
assert.deepEqual(causeText(newCode, EN, NAMES, lower, "en-GB"), { text: "The server's sentence for a_code_of_next_year.", worded: false });
// A field the control has no name for: the server's sentence, whole; no raw field name is shown.
assert.deepEqual(causeText(cause("value_empty", "aFieldOfNextYear"), EN, NAMES, lower, "en-GB"), { text: "The server's sentence for value_empty.", worded: false });
// No sentence came with it: the code shows. Nothing is dropped.
assert.deepEqual(causeText({ code: "a_code_of_next_year", field: "duration" }, EN, NAMES, lower, "en-GB"), { text: "a_code_of_next_year", worded: false });

// ---------------------------------------------------------------- which work the board marks, and why
const at = { end: "2026-11-16T10:00:00Z", start: "2026-11-16T09:00:00Z" };
const work = (more: Partial<ReadWork>): ReadWork => ({ causes: [], id: "w", status: "notReady", ...more });
const mark = (item: ReadWork, mode: "none" | "fixedDate" | "dateRange"): ReturnType<typeof workMark> => workMark(item, mode, EN, NAMES, lower, "en-GB");
assert.equal(timeOf(at), "bar");
assert.equal(timeOf({}), "noDate");
assert.equal(timeOf({ start: at.start }), "notDrawn");
assert.equal(timeOf({ end: at.end }), "notDrawn");
assert.equal(timeOf({ end: at.start, start: at.end }), "notDrawn");
// A ready work item carries no mark, whatever it holds.
assert.equal(mark(work({ ...at, causes: [cause("value_empty", "longitude")], status: "ready" }), "fixedDate"), undefined);
// In a mode that plans: Auto Schedule skips it, and every reason is listed in the server's order.
const three = mark(work({ ...at, causes: [cause("value_empty", "longitude"), cause("value_empty", "duration"), newCode] }), "fixedDate");
assert.deepEqual(three, { lines: ["No longitude", "No duration", "The server's sentence for a_code_of_next_year."], notWorded: ["a_code_of_next_year at duration"], why: "skipped" });
assert.deepEqual(mark(work({ ...at, causes: [cause("value_empty", "longitude")] }), "dateRange"), { lines: ["No longitude"], notWorded: [], why: "skipped" });
// Not ready with no cause: still marked, and reported.
assert.deepEqual(mark(work(at), "fixedDate"), { lines: [], notWorded: ["no cause"], why: "skipped" });
// No Start and no End: it sits under "Not scheduled", and that says it. Never marked for that; other causes alone show.
const emptyTimes = [cause("value_empty", "start"), cause("value_empty", "end")];
for (const mode of ["none", "fixedDate", "dateRange"] as const) {
  assert.equal(mark(work({ causes: emptyTimes }), mode), undefined, `${mode}: an item with no date is not marked for having none`);
}
assert.deepEqual(mark(work({ causes: [...emptyTimes, cause("value_empty", "longitude")] }), "fixedDate"), { lines: ["No longitude"], notWorded: [], why: "skipped" });
// A start with no end, or an end with no start: the board cannot draw it, and says so in every mode.
const half = work({ causes: [cause("value_empty", "end", { parameters: [value("with", "start")] })], start: at.start });
for (const mode of ["none", "fixedDate"] as const) {
  assert.deepEqual(mark(half, mode), { lines: ["No end"], notWorded: [], why: "notShown" }, mode);
}
assert.deepEqual(mark(work({ causes: [cause("value_empty", "start", { parameters: [value("with", "end")] })], end: at.end }), "none")?.lines, ["No start"]);
// A time that can't be read is no date to draw either.
assert.deepEqual(mark(work({ causes: [cause("no_match", "start")] }), "none"), { lines: ["Start has no match"], notWorded: [], why: "notShown" });
// Manual has no Auto Schedule: a record the board can draw, or one with no date, is not marked whatever its causes,
// and a record it cannot draw lists the causes about its time alone.
assert.equal(mark(work({ ...at, causes: [cause("pinned_resource_left_out", "pinned")] }), "none"), undefined);
assert.equal(mark(work({ causes: [cause("value_empty", "label")] }), "none"), undefined);
assert.deepEqual(mark(work({ causes: [cause("value_empty", "label"), ...(half.causes ?? [])], start: at.start }), "none")?.lines, ["No end"]);
assert.deepEqual(mark(work({ causes: [cause("value_empty", "label"), ...(half.causes ?? [])], start: at.start }), "fixedDate")?.lines, ["No label", "No end"]);
// The saved Manual answers: the half-dated work alone is marked, as work the board can't show.
const manualMarks = [...noneWork, ...noneUnscheduled].map((item) => mark(item, "none")).filter((one) => one !== undefined);
assert.ok(manualMarks.length >= 1 && manualMarks.every((one) => one?.why === "notShown"));
assert.equal([...noneWork, ...noneUnscheduled].filter((item) => timeOf(item) !== "notDrawn" && mark(item, "none") !== undefined).length, 0);

// ---------------------------------------------------------------- a resource's mark
const notReady = resources.find((one) => one.status === "notReady");
assert.ok(notReady, "the saved resources hold one that is not ready");
const skipped = resourceMark(notReady, "fixedDate", EN, NAMES, lower, "en-GB");
assert.ok(skipped && skipped.why === "skipped" && skipped.lines.length === notReady.causes.length && skipped.notWorded.length === 0);
assert.equal(resourceMark(notReady, "none", EN, NAMES, lower, "en-GB"), undefined, "Manual marks no resource");
assert.equal(resourceMark({ ...notReady, status: "ready" }, "fixedDate", EN, NAMES, lower, "en-GB"), undefined);

// ---------------------------------------------------------------- every language, read as the control reads it
for (const id of SHIPPED_LANGUAGES) {
  const resx = readResx(join(ROOT, "SchedulerBoard", "strings", `SchedulerBoard.${id}.resx`));
  const words = boardWordsFor({ resources: { getString: (name: string) => resx[name] ?? name } }, id);
  const inText = (name: string): string => tableInSentence(name, id, undefined);
  const said = causeText(cause("value_empty", "longitude"), words, {}, inText, undefined);
  assert.equal(said.worded, true);
  assert.ok(said.text.toLowerCase().includes((words.sbc_f_longitude).toLowerCase()), `${id}: the reason names the field`);
  assert.ok(!/[{}]/.test(said.text));
  for (const one of allCauses) {
    for (const names of [{ Resource: "Techniker", resource: inText("Techniker") }, {}]) {
      const wordedHere = causeText(one, words, names, inText, undefined);
      assert.equal(wordedHere.worded, true, `${id}: ${one.code} is worded`);
      assert.ok(!/[{}]/.test(wordedHere.text), `${id}: ${wordedHere.text}`);
    }
  }
}
// German keeps a noun's capital inside the text.
{
  const resx = readResx(join(ROOT, "SchedulerBoard", "strings", "SchedulerBoard.1031.resx"));
  const german = boardWordsFor({ resources: { getString: (name: string) => resx[name] ?? name } }, 1031);
  assert.equal(causeText(cause("value_empty", "longitude"), german, {}, (name) => tableInSentence(name, 1031, "de-DE"), "de-DE").text, "Längengrad fehlt");
  assert.equal(causeText(cause("value_empty", "end", { parameters: [value("with", "start")] }), german, {}, (name) => name, "de-DE").text, "Ende fehlt");
}

console.log("board causes tests passed");
