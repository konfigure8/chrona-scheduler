// The control's resx files, made at build time and never kept in git: one home for each text.
// - The words of the two packages the control shows, English in each package's src and each other language in its
//   languages/<name>Words.ts:
//     Scheduler settings (packages/scheduler-settings, src/settingsWords.ts): a word's resx name is SS_ plus its key;
//     Chrona Data Wrangler (packages/data-wrangler, src/setupWords.tsx): a word's resx name is DW_ plus its key.
// - The manifest's labels (the control's name and its property's): SchedulerSettings/strings/manifestLabels.json,
//   by language id then by the key the manifest names.
// A language that lacks a key or a label, or holds one English does not, fails here: no resx is written.
// Every script that needs the files runs this first (package.json: build, build:production, rebuild, lint, start,
// start:watch, test:unit; the release's msbuild runs `npm run build`), and so does the bench before it serves.
//
//   node scripts/strings.mjs   writes SchedulerSettings/strings/SchedulerSettings.<language id>.resx
import { existsSync, readFileSync, readdirSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const project = join(dirname(fileURLToPath(import.meta.url)), "..");
const packages = join(project, "..", "..", "packages");
const control = join(project, "SchedulerSettings");
const strings = join(control, "strings");

/** Each package whose words the control ships: its folder, the prefix of its words' resx names, and where its English is. */
export const WORD_SETS = [
  { english: "src/settingsWords.ts", folder: "scheduler-settings", prefix: "SS_" },
  { english: "src/setupWords.tsx", folder: "data-wrangler", prefix: "DW_" },
];
/** Chrona Data Wrangler's prefix: scripts/check-terminology.mjs and the unit specs name it. */
export const WORD_PREFIX = "DW_";
/** Each language the control ships: its Dataverse language id and the name its file and constant carry in every package. */
export const LANGUAGES = [
  { id: 1033, name: "ENGLISH" },
  { id: 1031, name: "german" },
  { id: 1036, name: "french" },
  { id: 3082, name: "spanish" },
  { id: 2070, name: "portuguese" },
  { id: 1046, name: "brazilianPortuguese" },
  { id: 1043, name: "dutch" },
  { id: 1040, name: "italian" },
];
const ENGLISH_ID = 1033;
const LABELS_FILE = "manifestLabels.json";

const HEAD = `<?xml version="1.0" encoding="utf-8"?>
<root>
  <resheader name="resmimetype">
    <value>text/microsoft-resx</value>
  </resheader>
  <resheader name="version">
    <value>2.0</value>
  </resheader>
  <resheader name="reader">
    <value>System.Resources.ResXResourceReader</value>
  </resheader>
  <resheader name="writer">
    <value>System.Resources.ResXResourceWriter</value>
  </resheader>
`;

/** The object a file's constant is written as: its keys and texts. `file` is relative to the packages folder. */
export function wordsIn(file, name) {
  const path = join(packages, file);
  const source = ts.createSourceFile(path, readFileSync(path, "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  for (const node of source.statements) {
    if (!ts.isVariableStatement(node)) continue;
    for (const declaration of node.declarationList.declarations) {
      if (declaration.name.getText(source) === name && declaration.initializer && ts.isObjectLiteralExpression(declaration.initializer)) {
        return vm.runInNewContext(`(${declaration.initializer.getText(source)})`);
      }
    }
  }
  throw new Error(`${file} has no object named ${name}.`);
}

/** Where a set's words of one language are written, and the constant's name there. */
export function wordsFile(set, language) {
  return language.id === ENGLISH_ID ? { file: `${set.folder}/${set.english}`, name: "ENGLISH" } : { file: `${set.folder}/languages/${language.name}Words.ts`, name: `${language.name}Words` };
}

/** The label keys the manifest names on its control and its properties, in the manifest's order. */
export function manifestLabelKeys() {
  const manifest = readFileSync(join(control, "ControlManifest.Input.xml"), "utf8");
  const keys = [...new Set(
    [...manifest.matchAll(/<(?:control|property)\b[^>]*>/g)].flatMap((tag) =>
      [...tag[0].matchAll(/\b(?:display-name-key|description-key)="([^"]+)"/g)].map((match) => match[1]),
    ),
  )];
  if (keys.length === 0) throw new Error("ControlManifest.Input.xml names no label keys.");
  return keys;
}

/** The manifest's labels by language id: every language holds every key the manifest names, and nothing else. */
export function manifestLabels() {
  const path = join(strings, LABELS_FILE);
  if (!existsSync(path)) throw new Error(`${path} does not exist: the manifest's labels are written there.`);
  const all = JSON.parse(readFileSync(path, "utf8"));
  const keys = manifestLabelKeys();
  const ids = LANGUAGES.map((language) => String(language.id));
  const problems = [];
  for (const id of Object.keys(all)) {
    if (!ids.includes(id)) problems.push(`language ${id} is not one the control ships`);
  }
  for (const id of ids) {
    const mine = all[id];
    if (!mine || typeof mine !== "object") {
      problems.push(`no labels for language ${id}`);
      continue;
    }
    const missing = keys.filter((key) => typeof mine[key] !== "string" || mine[key].trim() === "");
    const extra = Object.keys(mine).filter((key) => !keys.includes(key));
    if (missing.length) problems.push(`language ${id}: no text for ${missing.join(", ")}`);
    if (extra.length) problems.push(`language ${id}: not in the manifest: ${extra.join(", ")}`);
    const clash = Object.keys(mine).filter((key) => WORD_SETS.some((set) => key.startsWith(set.prefix)));
    if (clash.length) problems.push(`language ${id}: ${clash.join(", ")} starts with a prefix of the words`);
  }
  if (problems.length) throw new Error(`${LABELS_FILE}: ${problems.join("; ")}`);
  return { all, keys };
}

const escaped = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const entryOf = (name, text) => `  <data name="${name}" xml:space="preserve">\n    <value>${escaped(text)}</value>\n  </data>\n`;

/** One set's entries in one language, in the English order. A language that lacks a text, or holds one English does not, fails. */
function wordEntries(set, language, english) {
  const { file, name } = wordsFile(set, language);
  const mine = language.id === ENGLISH_ID ? english : wordsIn(file, name);
  const keys = Object.keys(english);
  const missing = keys.filter((key) => typeof mine[key] !== "string" || mine[key].trim() === "");
  const extra = Object.keys(mine).filter((key) => !(key in english));
  if (missing.length || extra.length) {
    throw new Error(`${file}: ${missing.length ? `no text for ${missing.join(", ")}` : ""}${missing.length && extra.length ? "; " : ""}${extra.length ? `not in English: ${extra.join(", ")}` : ""}`);
  }
  return keys.map((key) => entryOf(`${set.prefix}${key}`, mine[key]));
}

/** One language's resx text (LF line ends): the head, the manifest's labels in the manifest's order, then each set's words in its English order. */
export function resxOf(language, englishBySet, labels) {
  const head = labels.keys.map((key) => entryOf(key, labels.all[language.id][key]));
  const body = WORD_SETS.flatMap((set) => wordEntries(set, language, englishBySet.get(set)));
  return `${HEAD}${head.join("")}${body.join("")}</root>\n`;
}

/** Every language's resx text by file name. Nothing is written when one language fails. */
export function makeAll() {
  const englishBySet = new Map(WORD_SETS.map((set) => [set, wordsIn(`${set.folder}/${set.english}`, "ENGLISH")]));
  const labels = manifestLabels();
  const made = new Map(LANGUAGES.map((language) => [`SchedulerSettings.${language.id}.resx`, resxOf(language, englishBySet, labels)]));
  return { made, words: [...englishBySet.values()].reduce((count, english) => count + Object.keys(english).length, 0) };
}

function run() {
  const { made, words: count } = makeAll();
  const written = [];
  for (const [name, text] of made) {
    const path = join(strings, name);
    if (existsSync(path) && readFileSync(path, "utf8") === text) continue;
    // Whole files only: benches that start together (one per lane) never read a half-written file.
    const part = join(strings, `${name}.${process.pid}.tmp`);
    writeFileSync(part, text);
    renameSync(part, path);
    written.push(name);
  }
  // The folder holds the languages the control ships and no other: a file of a language taken out goes.
  const removed = readdirSync(strings).filter((name) => name.endsWith(".resx") && !made.has(name));
  for (const name of removed) unlinkSync(join(strings, name));
  console.log(`[scheduler-settings strings] ${LANGUAGES.length} languages, ${count} words each${written.length ? `; wrote ${written.join(", ")}` : "; nothing to write"}${removed.length ? `; removed ${removed.join(", ")}` : ""}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === join(process.argv[1])) {
  run();
}
