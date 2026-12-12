/**
 * The notice control's resx files: every language carries the same keys,
 * no value is empty, and every manifest label key and every string the
 * code reads has a value - so a key without a localization fails here,
 * not in a customer's German session.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NOTICE_KEYS } from "../SchedulerControl/noticeKeys";

// Compiled into out-unit/unit; the control folder stays in the source tree.
const CONTROL = join(__dirname, "..", "..", "SchedulerControl");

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

const manifest = readFileSync(join(CONTROL, "ControlManifest.Input.xml"), "utf8");
const labelKeys = [...new Set(
  [...manifest.matchAll(/<(?:control|property|data-set|property-set)\b[^>]*>/g)].flatMap((tag) =>
    [...tag[0].matchAll(/\b(?:display-name-key|description-key)="([^"]+)"/g)].map((match) => match[1] as string),
  ),
)];
assert.ok(labelKeys.length > 0, "the manifest names its labels through keys");

// The manifest lists exactly the language files that exist.
const declared = [...manifest.matchAll(/<resx path="strings\/([^"]+)"/g)].map((match) => match[1] as string).sort();
const files = readdirSync(join(CONTROL, "strings")).filter((name) => name.endsWith(".resx")).sort();
assert.deepEqual(files, declared, "the manifest declares the resx files that exist");
assert.deepEqual(files, [1031, 1033, 1036, 1040, 1043, 1046, 2070, 3082].map((id) => `SchedulerControl.${id}.resx`));

const expectedKeys = [...new Set([...labelKeys, ...Object.values(NOTICE_KEYS)])].sort();
const english = readResx(join(CONTROL, "strings", "SchedulerControl.1033.resx"));
for (const file of files) {
  const entries = readResx(join(CONTROL, "strings", file));
  assert.deepEqual(Object.keys(entries).sort(), expectedKeys, `${file} must carry every key once`);
  for (const key of expectedKeys) {
    const value = entries[key] ?? "";
    assert.ok(value.trim().length > 0, `${file}: ${key} is empty`);
    // The version the board moved in reads the same in every language.
    assert.equal(value.includes("0.2.0"), (english[key] ?? "").includes("0.2.0"), `${file}: ${key} names the version as the English does`);
  }
}

console.log("SchedulerControl strings tests passed");
