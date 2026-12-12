// The board control's build inputs, made from their one source each (as the Workforce control's prepare.mjs does):
// - css: the board package's stylesheet, and the map library's (Leaflet) for the map panel;
// - strings: for each language, the scheduler's resx (packages/scheduler-ui/strings, the board package's strings) plus
//   this control's own host sentences and manifest labels in strings/, plus Scheduler settings' words as SS_<key>
//   and the setup page's as DW_<key> (packages/scheduler-settings and packages/data-wrangler, read as
//   pcf/ChronaSchedulerSettings/scripts/strings.mjs reads them), which the board's settings dialog and the create state
//   of a new scheduler show;
// - the control's manifest types, which its code imports (the unit tests compile it before a build has made them).
// A language that lacks one of this control's keys, or holds one English does not, fails here: nothing is written.
// Every script that needs the inputs runs this first (package.json), and so does the bench before it serves.
//
//   node scripts/prepare.mjs
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { LANGUAGES, WORD_SETS, wordsFile, wordsIn } from "../../ChronaSchedulerSettings/scripts/strings.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const project = join(here, "..");
const control = join(project, "SchedulerBoard");
const scheduler = join(project, "..", "..", "packages", "scheduler-ui", "strings");
const own = join(project, "strings");

/** Whole files only: benches that start together never read a half-written file. Unchanged text is not written. */
function write(path, text) {
  if (existsSync(path) && readFileSync(path, "utf8") === text) return false;
  const part = `${path}.${process.pid}.tmp`;
  writeFileSync(part, text);
  renameSync(part, path);
  return true;
}

mkdirSync(join(control, "css"), { recursive: true });
write(join(control, "css", "SchedulerBoard.css"), readFileSync(join(project, "../../packages/scheduler-ui/src/styles.css"), "utf8"));
// The map library's own stylesheet (the map panel), less the rules that name its pictures: the board uses neither its
// layer switch nor its default marker, and the control ships no picture.
const leafletCss = readFileSync(join(project, "node_modules", "leaflet", "dist", "leaflet.css"), "utf8").replace(/\r\n/g, "\n");
const leafletOwn = leafletCss.replace(/[^{}]*\{[^{}]*url\([^{}]*\}\n?/g, "");
if (/url\(/.test(leafletOwn)) {
  throw new Error("Leaflet's stylesheet still names a picture after its picture rules were taken out.");
}
write(join(control, "css", "leaflet.css"), leafletOwn);

const entry = /  <data name="([^"]+)"[^>]*>[\s\S]*?<\/data>\r?\n/g;
const entries = (text) => new Map([...text.matchAll(entry)].map((match) => [match[1], match[0].replace(/\r\n/g, "\n")]));
const manifest = readFileSync(join(control, "ControlManifest.Input.xml"), "utf8");
const declared = [...manifest.matchAll(/<resx path="strings\/SchedulerBoard\.(\d+)\.resx"/g)].map((match) => match[1]).sort();
const files = readdirSync(own).filter((file) => /^SchedulerBoard\.\d+\.resx$/.test(file));
const languages = files.map((file) => /\.(\d+)\.resx$/.exec(file)[1]).sort();
if (declared.join() !== languages.join()) {
  throw new Error(`The manifest declares the languages ${declared.join(", ")}; strings/ holds ${languages.join(", ")}.`);
}
const english = entries(readFileSync(join(own, "SchedulerBoard.1033.resx"), "utf8"));
// Scheduler settings' words, one home in their package: each language's entries as SS_<key>, every English key with a text.
const settingsSet = WORD_SETS.find((set) => set.prefix === "SS_");
const settingsEnglish = wordsIn(`${settingsSet.folder}/${settingsSet.english}`, "ENGLISH");
const escaped = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
function settingsEntries(lcid) {
  const language = LANGUAGES.find((one) => String(one.id) === lcid);
  if (!language) throw new Error(`Scheduler settings ships no words for language ${lcid}.`);
  const { file, name } = wordsFile(settingsSet, language);
  const words = language.id === 1033 ? settingsEnglish : wordsIn(file, name);
  const missing = Object.keys(settingsEnglish).filter((key) => typeof words[key] !== "string" || words[key].trim() === "");
  if (missing.length) throw new Error(`${file}: no text for ${missing.join(", ")}`);
  return new Map(Object.keys(settingsEnglish).map((key) => [`SS_${key}`, `  <data name="SS_${key}" xml:space="preserve">
    <value>${escaped(words[key])}</value>
  </data>
`]));
}
// The setup page's words, from their one home, as DW_<key>: Chrona Data Wrangler opens inside Scheduler settings in
// the board's own dialog, and the New scheduler panel's time zone search says one of them (its clear button).
const setupSet = WORD_SETS.find((set) => set.prefix === "DW_");
const setupEnglish = wordsIn(`${setupSet.folder}/${setupSet.english}`, "ENGLISH");
const SETUP_KEYS = Object.keys(setupEnglish);
function setupEntries(lcid) {
  const language = LANGUAGES.find((one) => String(one.id) === lcid);
  if (!language) throw new Error(`The setup page ships no words for language ${lcid}.`);
  const { file, name } = wordsFile(setupSet, language);
  const words = language.id === 1033 ? setupEnglish : wordsIn(file, name);
  const missing = SETUP_KEYS.filter((key) => typeof words[key] !== "string" || words[key].trim() === "");
  if (missing.length) throw new Error(`${file}: no text for ${missing.join(", ")}`);
  return new Map(SETUP_KEYS.map((key) => [`DW_${key}`, `  <data name="DW_${key}" xml:space="preserve">
    <value>${escaped(words[key])}</value>
  </data>
`]));
}
const made = new Map();
for (const lcid of languages) {
  const mine = entries(readFileSync(join(own, `SchedulerBoard.${lcid}.resx`), "utf8"));
  const missing = [...english.keys()].filter((key) => !mine.has(key));
  const extra = [...mine.keys()].filter((key) => !english.has(key));
  if (missing.length || extra.length) {
    throw new Error(`strings/SchedulerBoard.${lcid}.resx: ${missing.length ? `no text for ${missing.join(", ")}` : ""}${missing.length && extra.length ? "; " : ""}${extra.length ? `not in English: ${extra.join(", ")}` : ""}`);
  }
  const schedulerText = readFileSync(join(scheduler, `SchedulerControl.${lcid}.resx`), "utf8").replace(/\r\n/g, "\n");
  const shared = entries(schedulerText);
  const clash = [...mine.keys()].filter((key) => shared.has(key));
  if (clash.length) {
    throw new Error(`strings/SchedulerBoard.${lcid}.resx: ${clash.join(", ")} is a key of the scheduler's resx too.`);
  }
  // The property and dataset labels in the scheduler's resx are the Workforce control's manifest labels, not this control's.
  for (const key of [...shared.keys()].filter((name) => /^(Prop_|DataSet_)/.test(name))) {
    shared.delete(key);
  }
  const settingsWords = settingsEntries(lcid);
  const settingsClash = [...settingsWords.keys()].filter((key) => shared.has(key) || mine.has(key));
  if (settingsClash.length) {
    throw new Error(`strings/SchedulerBoard.${lcid}.resx: ${settingsClash.join(", ")} is a key of Scheduler settings' words too.`);
  }
  const setupWords = setupEntries(lcid);
  const setupClash = [...setupWords.keys()].filter((key) => shared.has(key) || mine.has(key) || settingsWords.has(key));
  if (setupClash.length) {
    throw new Error(`strings/SchedulerBoard.${lcid}.resx: ${setupClash.join(", ")} is a key of the setup page's words too.`);
  }
  const merged = new Map([...shared, ...mine, ...settingsWords, ...setupWords]);
  const head = schedulerText.slice(0, schedulerText.indexOf("  <data "));
  made.set(lcid, `${head}${[...merged.keys()].sort().map((key) => merged.get(key)).join("")}</root>\n`);
}
mkdirSync(join(control, "strings"), { recursive: true });
let written = 0;
for (const [lcid, text] of made) {
  if (write(join(control, "strings", `SchedulerBoard.${lcid}.resx`), text)) written += 1;
}

if (!existsSync(join(control, "generated", "ManifestTypes.d.ts"))) {
  execFileSync(process.execPath, [join(project, "node_modules", "pcf-scripts", "bin", "pcf-scripts.js"), "refreshTypes"], {
    cwd: project,
    stdio: "inherit",
  });
}
console.log(`[scheduler-board inputs] css and ${languages.length} languages${written ? `; wrote ${written}` : "; nothing to write"}`);
