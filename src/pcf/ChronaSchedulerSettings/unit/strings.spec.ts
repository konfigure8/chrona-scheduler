/**
 * The Scheduler settings control's resx files: every language carries the same keys,
 * no value is empty, every manifest label key has a value with the English
 * placeholders, and the control reads a whole language of the page's words
 * from each file - so a new key without a translation fails here, not in a
 * customer's German session.
 *
 * The files are made at build time and never kept in git: scripts/strings.mjs
 * writes the words of both packages (Scheduler settings: SS_ plus the key;
 * Chrona Data Wrangler: DW_ plus the key) from each package's language
 * files and the manifest's labels from strings/manifestLabels.json. test:unit
 * runs it first, so this spec reads what a build ships. The words'
 * placeholders are checked where the words are written
 * (packages/data-wrangler/tests/setup-page.test.mjs).
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { SETTINGS_PREFIX, SHIPPED_LANGUAGES, WORD_PREFIX, wordsOf } from "../SchedulerSettings/settingsHost";

// Compiled into out-unit/ChronaSchedulerSettings/unit; the control folders stay in the source tree.
const ROOT = join(__dirname, "..", "..", "..");
const CONTROL = "SchedulerSettings";

function readResx(path: string): Record<string, string> {
  const xml = readFileSync(path, "utf8");
  const entries: Record<string, string> = {};
  const pattern = /<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g;
  for (let match = pattern.exec(xml); match; match = pattern.exec(xml)) {
    entries[match[1] as string] = (match[2] as string)
      .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
  }
  return entries;
}

const placeholders = (value: string): string =>
  [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

const dir = join(ROOT, CONTROL);
const manifest = readFileSync(join(dir, "ControlManifest.Input.xml"), "utf8");
const labelKeys = [...new Set(
  [...manifest.matchAll(/<(?:control|property)\b[^>]*>/g)].flatMap((tag) =>
    [...(tag[0] as string).matchAll(/\b(?:display-name-key|description-key)="([^"]+)"/g)].map((m) => m[1] as string),
  ),
)];
assert.ok(labelKeys.length > 0, "the manifest names its labels through keys");
const declared = [...manifest.matchAll(/<resx path="strings\/([^"]+)"/g)].map((m) => m[1] as string).sort();
const files = readdirSync(join(dir, "strings")).filter((name) => name.endsWith(".resx")).sort();
assert.ok(files.length > 0, "no resx files: scripts/strings.mjs makes them (test:unit runs it first)");
assert.deepEqual(files, declared, "the manifest declares the resx files that exist");
// The languages the control reads from a resx are the files that exist: any other language reads English.
assert.deepEqual(files, [...SHIPPED_LANGUAGES].sort((x, y) => x - y).map((id) => `${CONTROL}.${id}.resx`));
const english = readResx(join(dir, "strings", `${CONTROL}.1033.resx`));
// The page's words: every name in the English file that starts with DW_. The control reads each of them.
const wordNames = Object.keys(english).filter((name) => name.startsWith(WORD_PREFIX));
const wordKeys = wordNames.map((name) => name.slice(WORD_PREFIX.length));
assert.ok(wordKeys.length > 900, "the English file holds the page's words");
// Scheduler settings' own words: every name that starts with SS_.
const settingNames = Object.keys(english).filter((name) => name.startsWith(SETTINGS_PREFIX));
const settingKeys = settingNames.map((name) => name.slice(SETTINGS_PREFIX.length));
assert.ok(settingKeys.length > 100, "the English file holds Scheduler settings' words");
assert.deepEqual(Object.keys(english).filter((name) => !name.startsWith(WORD_PREFIX) && !name.startsWith(SETTINGS_PREFIX)).sort(), [...labelKeys].sort(), "apart from the words, the file holds the manifest's labels and nothing else");
const expected = [...new Set([...labelKeys, ...wordNames, ...settingNames])].sort();
for (const file of files) {
  const entries = readResx(join(dir, "strings", file));
  assert.deepEqual(Object.keys(entries).sort(), expected, `${file} must carry every key once`);
  for (const key of expected) {
    const value = entries[key] as string;
    assert.ok(value.trim().length > 0, `${file}: ${key} is empty`);
  }
  for (const key of labelKeys) {
    assert.equal(placeholders(entries[key] as string), placeholders(english[key] as string), `${file}: ${key} keeps the placeholders`);
  }
  // The control reads a whole language from the file, as it does from the platform's resources (which echo a name they do not hold).
  const words = wordsOf({ resources: { getString: (id: string) => entries[id] ?? id } }, wordKeys) as unknown as Record<string, string>;
  assert.equal(Object.keys(words).length, wordKeys.length, `${file}: every word is read`);
  assert.equal(words.product, "Chrona Data Wrangler", `${file}: the product's name`);
  const settings = wordsOf<Record<string, string>>({ resources: { getString: (id: string) => entries[id] ?? id } }, settingKeys, SETTINGS_PREFIX);
  assert.equal(Object.keys(settings).length, settingKeys.length, `${file}: every word of Scheduler settings is read`);
  assert.equal(settings.dataTitle, "Chrona Data Wrangler", `${file}: the product's name`);
}
// One word taken out of a file stops the control, naming it: nothing stands in for it.
const german = readResx(join(dir, "strings", `${CONTROL}.1031.resx`));
assert.equal(german.DW_back, "Zurück");
const { DW_back: _taken, ...withoutBack } = german;
assert.throws(() => wordsOf({ resources: { getString: (id: string) => withoutBack[id] ?? id } }, wordKeys), /no text for 1 of \d+ keys: DW_back\./);
assert.equal(german.SS_save, "Speichern");
const { SS_save: _saved, ...withoutSave } = german;
assert.throws(() => wordsOf({ resources: { getString: (id: string) => withoutSave[id] ?? id } }, settingKeys, SETTINGS_PREFIX), /no text for 1 of \d+ keys: SS_save\./);
// Portugal and Brazil each have their own text.
const portugal = readResx(join(dir, "strings", `${CONTROL}.2070.resx`));
const brazil = readResx(join(dir, "strings", `${CONTROL}.1046.resx`));
assert.notDeepEqual(portugal, brazil, "Portugal and Brazil are written separately");

console.log("strings tests passed");
