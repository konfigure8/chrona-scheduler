import { readdirSync, readFileSync } from "fs";
import { join } from "path";
import {
  defaultSchedulerStrings,
  formatString,
  resolveStrings,
} from "../src/stringResources";
import { schedulerLanguages } from "../harness/languages";

function assertEqual<T>(actual: T, expected: T): void {
  if (actual !== expected) {
    throw new Error(`Expected ${String(expected)}, received ${String(actual)}`);
  }
}

function fillsPlaceholders(): void {
  assertEqual(formatString("Delete {count} items", { count: 3 }), "Delete 3 items");
  assertEqual(formatString("+{count} more", { count: 12 }), "+12 more");
  assertEqual(formatString("Hello {name}", { name: "Matt" }), "Hello Matt");
  // Unknown placeholders survive so a bad override degrades visibly,
  // not silently.
  assertEqual(formatString("Hi {missing}", {}), "Hi {missing}");
  assertEqual(formatString("No placeholders", { count: 1 }), "No placeholders");
  // A value that ends in an abbreviation point takes the sentence's full stop: one point, not two.
  assertEqual(
    formatString("Über einen Link geöffnet: Dienstplan {range}. Es wurde nichts geändert.", { range: "9. Nov. – 22. Nov." }),
    "Über einen Link geöffnet: Dienstplan 9. Nov. – 22. Nov. Es wurde nichts geändert.",
  );
  assertEqual(formatString("Pick a day on or after {from}.", { from: "Mon 9 Nov" }), "Pick a day on or after Mon 9 Nov.");
  assertEqual(formatString("{count}. Woche", { count: 3 }), "3. Woche");
  assertEqual(formatString("Bis {day}.", {}), "Bis {day}.");
}

function mergesOverridesOverDefaults(): void {
  const merged = resolveStrings({ today: "Heute" });
  assertEqual(merged.today, "Heute");
  assertEqual(merged.cancel, defaultSchedulerStrings.cancel);
  // No overrides returns the default object untouched.
  assertEqual(resolveStrings(), defaultSchedulerStrings);
}

function defaultsCoverEveryKeyWithText(): void {
  for (const [key, value] of Object.entries(defaultSchedulerStrings)) {
    if (typeof value !== "string" || value.length === 0) {
      throw new Error(`Default string missing for ${key}`);
    }
  }
}

fillsPlaceholders();
mergesOverridesOverDefaults();
defaultsCoverEveryKeyWithText();

for (const [locale, { strings }] of Object.entries(schedulerLanguages)) {
  assertEqual(Object.keys(strings).sort().join(','), Object.keys(defaultSchedulerStrings).sort().join(','));
  const placeholders = (value: string): string => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',');
  for (const key of Object.keys(defaultSchedulerStrings) as Array<keyof typeof defaultSchedulerStrings>) {
    if (!strings[key].trim()) throw new Error(`${locale}:${key} is empty`);
    assertEqual(placeholders(strings[key]), placeholders(defaultSchedulerStrings[key]));
  }
  assertEqual(strings.monthsLong.split('|').length, 12);
  assertEqual(strings.monthsShort.split('|').length, 12);
  assertEqual(strings.weekdaysShort.split('|').length, 7);
  assertEqual(strings.conversionAxisLabels.split('|').length, 4);
  for (const key of ['today', 'apply', 'save', 'cancel', 'delete', 'intervalDay', 'intervalWeek', 'intervalMonth'] as const) {
    if (strings[key].length > 16) throw new Error(`${locale}:${key} exceeds the compact label budget`);
  }
}

/**
 * The scheduler's resx (packages/scheduler-ui/strings, one per language) carries every board string with text and
 * the English placeholders, and its English file is the code's English, so a control that reads it never shows a
 * key or an older English text.
 */
function resxCarriesEveryBoardString(): void {
  const folder = join(__dirname, "..", "..", "..", "strings");
  const files = readdirSync(folder).filter((name) => /^SchedulerControl\.\d+\.resx$/.test(name)).sort();
  assertEqual(files.join(","), [1031, 1033, 1036, 1040, 1043, 1046, 2070, 3082].map((id) => `SchedulerControl.${id}.resx`).join(","));
  const placeholders = (value: string): string => [...value.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(",");
  for (const file of files) {
    const entries = new Map<string, string>();
    for (const match of readFileSync(join(folder, file), "utf8").matchAll(/<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g)) {
      const value = (match[2] as string).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&");
      entries.set(match[1] as string, value);
    }
    for (const [key, english] of Object.entries(defaultSchedulerStrings)) {
      const value = entries.get(key);
      if (value === undefined || !value.trim()) throw new Error(`${file}: ${key} has no text`);
      assertEqual(placeholders(value), placeholders(english));
      if (file === "SchedulerControl.1033.resx") assertEqual(value, english);
    }
  }
}

resxCarriesEveryBoardString();

console.log("strings tests passed");
