/**
 * The board control's strings. Its own host sentences and manifest labels live in strings/SchedulerBoard.<id>.resx,
 * one file for each language; scripts/prepare.mjs merges each with the scheduler control's resx into the file the
 * manifest declares (SchedulerBoard/strings, made at build time and never kept in git; test:unit runs prepare first).
 * Every language carries the same keys, no value is empty, placeholders match the English, and the control reads a
 * whole language from each file: a new key without a translation fails here, not in a customer's German session.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { defaultSchedulerStrings } from "@chrona/scheduler-ui";

import { BOARD_WORD_KEYS, NAMED_WORD_KEYS, SHIPPED_LANGUAGES, type BoardWords, boardWordsFor, englishBoardWords, fill, namedWords, surfaceStringsFor, tableInSentence } from "../SchedulerBoard/boardStrings";

// Compiled into out-unit/ChronaSchedulerBoard/unit; the control folders stay in the source tree.
const ROOT = join(__dirname, "..", "..", "..");
const OWN = join(ROOT, "strings");
const MERGED = join(ROOT, "SchedulerBoard", "strings");

function readResx(path: string): Record<string, string> {
  const xml = readFileSync(path, "utf8");
  const entries: Record<string, string> = {};
  const pattern = /<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g;
  for (let match = pattern.exec(xml); match; match = pattern.exec(xml)) {
    entries[match[1] as string] = (match[2] as string).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
  }
  return entries;
}

/** A text's placeholders; {Table} and {table} are the same value in two casings. */
const placeholders = (value: string): string => [...new Set([...value.matchAll(/\{(\w+)\}/g)].map((m) => (m[1] as string).toLowerCase()))].sort().join(",");

const manifest = readFileSync(join(ROOT, "SchedulerBoard", "ControlManifest.Input.xml"), "utf8");
const labelKeys = [...new Set(
  [...manifest.matchAll(/<(?:control|property)\b[^>]*>/g)].flatMap((tag) =>
    [...(tag[0] as string).matchAll(/\b(?:display-name-key|description-key)="([^"]+)"/g)].map((m) => m[1] as string),
  ),
)];
assert.deepEqual(labelKeys, ["Ctl_SchedulerBoard", "Ctl_SchedulerBoard_Desc", "Prop_Scheduler", "Prop_Scheduler_Desc"]);
const declared = [...manifest.matchAll(/<resx path="strings\/([^"]+)"/g)].map((m) => m[1] as string).sort();
const expectedFiles = [...SHIPPED_LANGUAGES].sort((x, y) => x - y).map((id) => `SchedulerBoard.${id}.resx`);
assert.deepEqual(declared, expectedFiles, "the manifest declares a resx for each language the control ships");
assert.deepEqual(readdirSync(OWN).filter((name) => name.endsWith(".resx")).sort(), expectedFiles, "strings/ holds this control's texts for each language");
assert.deepEqual(readdirSync(MERGED).filter((name) => name.endsWith(".resx")).sort(), expectedFiles, "prepare.mjs made each language's file");

// This control's own texts: the manifest's labels and the host sentences, and nothing else.
const ownEnglish = readResx(join(OWN, "SchedulerBoard.1033.resx"));
assert.deepEqual(Object.keys(ownEnglish).sort(), [...labelKeys, ...BOARD_WORD_KEYS].sort());
// The English in the code is the 1033 file's text: a user of a language Chrona does not ship reads the same words.
for (const key of BOARD_WORD_KEYS) {
  assert.equal(ownEnglish[key], englishBoardWords[key], `${key}: the code's English is the resx's`);
}
// No host sentence takes a key the board package or the scheduler control uses.
const schedulerEnglish = readResx(join(ROOT, "..", "..", "packages", "scheduler-ui", "strings", "SchedulerControl.1033.resx"));
for (const key of Object.keys(ownEnglish)) {
  assert.ok(!(key in schedulerEnglish), `${key} is not a key of the scheduler control's resx`);
}
const mergedEnglish = readResx(join(MERGED, "SchedulerBoard.1033.resx"));
const expectedKeys = Object.keys(mergedEnglish).sort();
// The merged file: this control's keys, and every string of the board package.
for (const key of [...Object.keys(ownEnglish), ...Object.keys(defaultSchedulerStrings)]) {
  assert.ok(key in mergedEnglish, `the merged resx holds ${key}`);
}
// The scheduler control's own manifest labels stay out: this control declares no dataset and none of its properties.
assert.deepEqual(expectedKeys.filter((key) => /^(Prop_|DataSet_)/.test(key)), ["Prop_Scheduler", "Prop_Scheduler_Desc"]);

for (const id of SHIPPED_LANGUAGES) {
  const file = `SchedulerBoard.${id}.resx`;
  const own = readResx(join(OWN, file));
  assert.deepEqual(Object.keys(own).sort(), Object.keys(ownEnglish).sort(), `strings/${file} carries every key once`);
  for (const [key, value] of Object.entries(own)) {
    assert.ok(value.trim().length > 0, `strings/${file}: ${key} is empty`);
    assert.equal(placeholders(value), placeholders(ownEnglish[key] as string), `strings/${file}: ${key} keeps the placeholders`);
  }
  const merged = readResx(join(MERGED, file));
  assert.deepEqual(Object.keys(merged).sort(), expectedKeys, `${file} carries every key once`);
  for (const key of expectedKeys) {
    assert.ok((merged[key] as string).trim().length > 0, `${file}: ${key} is empty`);
  }
  // The control reads a whole language from the file, as it does from the platform's resources (which echo a name they do not hold).
  const context = { resources: { getString: (name: string) => merged[name] ?? name } };
  const words = boardWordsFor(context, id);
  assert.deepEqual(Object.keys(words).sort(), [...BOARD_WORD_KEYS].sort());
  assert.equal(words.sbStateNotSaved, own.sbStateNotSaved);
  const surface = surfaceStringsFor(context, id);
  assert.equal(Object.keys(surface).length, Object.keys(defaultSchedulerStrings).length, `${file}: every string of the board package is read`);
}
// The create state of a new scheduler reads Scheduler settings' words, merged into every language as SS_<key>.
for (const id of SHIPPED_LANGUAGES) {
  const merged = readResx(join(MERGED, `SchedulerBoard.${id}.resx`));
  for (const key of ["SS_createTitle", "SS_createAction", "SS_name", "SS_timeZone", "SS_nameRequired", "SS_timeZoneRequired", "SS_createFailed"]) {
    assert.ok((merged[key] ?? "").trim().length > 0, `SchedulerBoard.${id}.resx holds ${key}`);
  }
}
assert.equal(readResx(join(MERGED, "SchedulerBoard.1033.resx")).SS_createAction, "Create scheduler");
assert.equal(readResx(join(MERGED, "SchedulerBoard.1031.resx")).SS_createAction, "Planer erstellen");

// Each language has its own words, not the English.
const german = readResx(join(MERGED, "SchedulerBoard.1031.resx"));
assert.equal(german.sbStateNotSaved, "Speichern Sie diesen Planer, um sein Board zu sehen.");
assert.equal(german.tryAgain, "Erneut versuchen");
assert.notEqual(readResx(join(OWN, "SchedulerBoard.2070.resx")).sbRecordNotOpened, readResx(join(OWN, "SchedulerBoard.1046.resx")).sbRecordNotOpened, "Portugal and Brazil each have their own text");

// One text taken out of a file stops the control, naming it: nothing stands in for it.
const { sbStateNoSetup: _taken, ...without } = german;
assert.throws(() => boardWordsFor({ resources: { getString: (name: string) => (without as Record<string, string>)[name] ?? name } }, 1031), /hold no text for sbStateNoSetup\./);
assert.throws(() => boardWordsFor({}, 1033), /hold no text for /);
// A language Chrona does not ship reads English, and no resource.
const never = { resources: { getString: (): string => { throw new Error("not read"); } } };
assert.equal(boardWordsFor(never, 1053), englishBoardWords);
assert.deepEqual(surfaceStringsFor(never, 1053), {});

// The side list is named with the customer's own table: at the start of a name as the customer wrote it; inside a
// sentence in lower case, except where the language keeps its nouns' capitals.
assert.equal(fill(englishBoardWords.sbSideTitle, { Table: "Work Orders", table: tableInSentence("Work Orders", 1033, "en-US") }), "Work Orders to schedule");
assert.equal(tableInSentence("Work Orders", 1033, "en-US"), "work orders");
assert.equal(tableInSentence("Arbeitsaufträge", 1031, "de-DE"), "Arbeitsaufträge");
// What to do about a mark names the table's own word for one record, and no word of the sentence agrees with it.
assert.equal(fill(englishBoardWords.sbMarkFix, { Record: "Work Order", record: "work order" }), "Open the work order to fix it.");
assert.equal(fill(german.sbMarkFix as string, { Record: "Arbeitsauftrag", record: "Arbeitsauftrag" }), "Arbeitsauftrag öffnen, um das zu beheben.");
assert.equal(fill(englishBoardWords.sbLeftOut, { Resource: "Technician", resource: "technician" }), "Its technician isn’t on this board");
assert.equal(fill(englishBoardWords.sbMarkMore, { count: "2" }), "+2 more");
// The sentences that say what a row or a work record is called take the two tables' own names (Matt 2026-12-10), in
// every language without an article, a gender or a case ending of their own; a table with no name is said with the
// control's word; every other placeholder stays for the place that fills it.
{
  const lower = (name: string): string => name.toLowerCase();
  const named = namedWords(englishBoardWords, { resource: "Technician", resources: "Technicians", workItem: "Work Order" }, lower);
  assert.equal(named.sbDropNotReady, "The work order or the technician has something to fix");
  assert.equal(named.sbRuleTerritory, "Outside the technician’s territory");
  assert.equal(named.sbGridTimeTry, "Try another day or another technician.");
  assert.equal(named.sbDropTerritoryNamed, "{territory} is outside the technician’s territory");
  assert.equal(named.sbRunTravelRegions.endsWith("Choose fewer technicians or dates.") && named.sbRunTravelRegions.includes("({regions})"), true);
  assert.equal(named.sbResultSavedTo, englishBoardWords.sbResultSavedTo, "a resource's own name ({resource} of another sentence) is not the table's");
  const plain = namedWords(englishBoardWords, {}, lower);
  assert.equal(plain.sbDropUnreadWork, "Can’t be checked: part of this work item can’t be read");
  assert.equal(plain.sbRuleExcluded, "On an excluded resource");
  // German keeps its nouns' capitals and words the name so it needs no article or ending.
  const deutsch = namedWords({ ...englishBoardWords, ...(german as Partial<BoardWords>) }, { resource: "Techniker", resources: "Techniker", workItem: "Arbeitsauftrag" }, (name) => tableInSentence(name, 1031, "de-DE"));
  assert.equal(deutsch.sbRuleExcluded, "Techniker: ausgeschlossen");
  assert.equal(deutsch.sbDropNotReady, "Arbeitsauftrag oder Techniker: Etwas ist zu beheben");
  // No named sentence of any language keeps a name's placeholder, and each names a table.
  for (const id of SHIPPED_LANGUAGES) {
    const merged = readResx(join(MERGED, `SchedulerBoard.${id}.resx`));
    const words = namedWords(boardWordsFor({ resources: { getString: (name: string) => merged[name] ?? name } }, id), { resource: "R", resources: "RS", workItem: "W" }, lower);
    for (const key of NAMED_WORD_KEYS) {
      assert.equal(/\{(resource|resources|record)\}/i.test(words[key]), false, `${id} ${key}`);
      assert.equal(/\b(R|RS|W|r|rs|w)\b/.test(words[key]), true, `${id} ${key} names a table`);
    }
  }
}
// A length under an hour, as the side list and the hover card write it; the minutes' word is each language's own.
assert.equal(fill(englishBoardWords.sbMinutes, { minutes: "45" }), "45 min");
assert.equal(fill(german.sbMinutes as string, { minutes: "45" }), "45 Min.");
// A resource's reasons have the short form's shape in every language: what it is about, a colon, what is missing.
for (const id of SHIPPED_LANGUAGES) {
  const own = readResx(join(OWN, `SchedulerBoard.${id}.resx`));
  for (const key of ["sbs_availabilityNoEnd", "sbs_availabilityNoStart", "sbs_availabilityEndsBeforeStart", "sbs_availabilityColumnEmpty", "sbs_skillCantRead", "sbs_requiredSkillCantRead", "sbs_skillValidity"]) {
    assert.match(own[key] as string, /^[^:.]+: \S[^.]*$/, `${id} ${key}: a short form, no sentence`);
  }
  // The legend's words are of all the marked records; the heading's of one.
  assert.ok((own.sbLegendSkipped as string).length > 0 && (own.sbSideDated as string).length > 0 && (own.sbNotAssigned as string).length > 0);
}
// The open row is gone from this board, and with it its strings.
for (const key of ["sbOpenRow", "sbOpenLane", "sbMarkLabel"]) {
  assert.ok(!(key in ownEnglish), `${key} is no text of the control`);
}
// A value is never read as a placeholder.
assert.equal(fill("Unassigned {table}", { table: "{count} $1" }), "Unassigned {count} $1");

console.log("strings tests passed");
