import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import test from 'node:test';

// Scheduler settings' rules (Docs/shared/chrona-data-wrangler/design.md section 11, "Scheduler settings"): what a row
// holds, what each setting accepts as it is typed or picked, what a save writes, what the one bar shows, where the
// section list becomes a dropdown, and the planning window's dates on the scheduler's clock. The test runs the two
// modules that hold no screen code, settingsWords.ts and settingsLogic.ts, as they are.
const require = createRequire(import.meta.url);
const ts = require('typescript');

function load(name, imports = {}) {
  const source = readFileSync(new URL('../src/' + name + '.ts', import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const module = { exports: {} };
  const context = vm.createContext({ module, exports: module.exports, require: (id) => imports[id], Error, JSON, Object, Array, String, RegExp, Number, Intl, Date, Math });
  vm.runInContext(compiled, context);
  return module.exports;
}
const wordsModule = load('settingsWords');
const logic = load('settingsLogic', { './settingsWords': wordsModule });
const planLogic = load('planLogic', { './settingsWords': wordsModule });
const w = wordsModule.ENGLISH;
const plain = (value) => JSON.parse(JSON.stringify(value));

const LANGUAGE_FILES = { 1031: 'german', 1036: 'french', 3082: 'spanish', 2070: 'portuguese', 1043: 'dutch', 1040: 'italian', 1046: 'brazilianPortuguese' };
function languageWords(name) {
  const url = new URL('../languages/' + name + 'Words.ts', import.meta.url);
  const source = ts.createSourceFile(name + 'Words.ts', readFileSync(url, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  for (const node of source.statements) {
    if (!ts.isVariableStatement(node)) continue;
    for (const d of node.declarationList.declarations) if (d.name.getText(source) === name + 'Words') return vm.runInNewContext('(' + d.initializer.getText(source) + ')');
  }
  throw new Error(name + 'Words.ts holds no ' + name + 'Words');
}

/** A row as Dataverse answers it for a scheduler that holds every setting. */
const ROW = {
  chr_name: 'Service visits',
  chr_timezone: 'Europe/Berlin',
  chr_boardlayout: 1,
  chr_boardcolorby: 1,
  chr_boardworkingstart: 480,
  chr_boardworkingend: 1020,
  chr_boardshowweekends: true,
  chr_boardslotminutes: 30,
  // Empty: the column's default, each user's Power Apps format.
  chr_timeformat: null,
  chr_planningwindowanchor: 1,
  chr_planningwindowoffsetdays: 1,
  chr_planningwindowdays: 7,
  chr_skillmismatchpolicy: 3,
  chr_workinghourspolicy: 3,
  chr_availabilitypolicy: 3,
  chr_overtimelimitminutes: 240,
  chr_autoscheduleovertime: 1,
  chr_travelfitpolicy: 2,
  chr_autoscheduleshortens: 1,
  chr_minimizewaitingtime: false,
  chr_autoschedulecanwait: 1,
};
const FACTS = { colorFields: ['work'], zones: ['Europe/Berlin', 'America/New_York', 'Australia/Lord_Howe'] };
const settings = (changes = {}) => ({ ...logic.settingsOf(ROW), ...changes });
// The page's clock as the board writes times (scheduler-ui formatClock), in each hour format.
const TWENTY_FOUR = { format: '24', text: (hours, minutes) => String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') };
const TWELVE = { format: '12', text: (hours, minutes) => `${hours % 12 === 0 ? 12 : hours % 12}${minutes === 0 ? '' : ':' + String(minutes).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}` };
const problems = (changes = {}, facts = FACTS) => plain(logic.problemsOf(settings(changes), facts));

test('every language carries every string, with its placeholders', () => {
  const keys = Object.keys(w).sort();
  assert.deepEqual(readdirSync(new URL('../languages/', import.meta.url)).sort(), Object.values(LANGUAGE_FILES).map((name) => name + 'Words.ts').sort());
  const holes = (text) => [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort().join(',');
  for (const name of Object.values(LANGUAGE_FILES)) {
    const words = languageWords(name);
    assert.deepEqual(Object.keys(words).sort(), keys, name + ' holds every key and no other');
    for (const key of keys) {
      assert.ok(words[key].trim().length > 0, `${name}.${key} has a text`);
      assert.equal(holes(words[key]), holes(w[key]), `${name}.${key} keeps the placeholders`);
    }
    // The product's name is the same words in every language.
    assert.equal(words.dataTitle, 'Chrona Data Wrangler');
  }
  assert.notEqual(languageWords('portuguese').save, languageWords('brazilianPortuguese').save, 'Portugal and Brazil each have their own text');
  // The modules hold English only: none imports a language file.
  for (const name of readdirSync(new URL('../src/', import.meta.url))) assert.doesNotMatch(readFileSync(new URL('../src/' + name, import.meta.url), 'utf8'), /from '[^']*languages\//, name);
  assert.equal(wordsModule.fill('{a} and {b}', { a: 'one' }), 'one and {b}');
});

test('a row is read as it is: a setting it does not hold stays unset, and a value that cannot be read stops the read', () => {
  assert.deepEqual(plain(logic.settingsOf(ROW)), {
    name: 'Service visits', timeZone: 'Europe/Berlin', layout: 1, colorBy: 1, workingStart: 480, workingEnd: 1020, showWeekends: true, slotMinutes: 30, timeFormat: null,
    anchor: 1, offsetDays: '1', days: '7', skill: 3, hours: 3, availability: 3, overtime: '240', overtimeUse: 1, travelFit: 2, shortens: 1, waiting: false, canWait: 1,
  });
  // A scheduler made before the settings existed: nothing is filled in.
  const old = logic.settingsOf({ ...ROW, chr_boardlayout: null, chr_boardshowweekends: null, chr_planningwindowdays: null, chr_availabilitypolicy: null });
  assert.deepEqual([old.layout, old.showWeekends, old.days, old.availability], [null, null, '', null]);
  assert.deepEqual(plain(logic.problemsOf(old, FACTS)), { layout: 'layoutPick', showWeekends: 'weekendsPick', days: 'daysRange', availability: 'polPick' });
  // One read asks for every column, and a column the answer lacks or a value of another type is not read as unset.
  assert.deepEqual([...logic.SELECT].sort(), Object.keys(ROW).sort());
  const { chr_boardlayout: _gone, ...without } = ROW;
  assert.throws(() => logic.settingsOf(without), /without chr_boardlayout/);
  assert.throws(() => logic.settingsOf({ ...ROW, chr_boardlayout: 'timeline' }), /can’t read in chr_boardlayout/);
  assert.throws(() => logic.settingsOf({ ...ROW, chr_planningwindowdays: 7.5 }), /chr_planningwindowdays/);
  assert.throws(() => logic.settingsOf({ ...ROW, chr_boardshowweekends: 1 }), /chr_boardshowweekends/);
  assert.throws(() => logic.settingsOf({ ...ROW, chr_minimizewaitingtime: 0 }), /chr_minimizewaitingtime/);
});

test('a yes/no setting the row holds no value for is a choice of both values, neither picked, until a value is saved', () => {
  // Unset: one click sets On or Off. A switch would be drawn Off and take two clicks to set Off.
  assert.equal(logic.flagControl(null), 'choice');
  // Held, On or Off: a switch.
  assert.equal(logic.flagControl(true), 'switch');
  assert.equal(logic.flagControl(false), 'switch');
  // The value it is drawn from is the saved one: a value picked but not saved keeps the choice.
  const unset = logic.settingsOf({ ...ROW, chr_boardshowweekends: null, chr_minimizewaitingtime: null });
  assert.deepEqual([logic.flagControl(unset.showWeekends), logic.flagControl(unset.waiting)], ['choice', 'choice']);
  // It is required: unset, it is to fix where it is asked for, with the words of a choice.
  assert.equal(logic.problemsOf(unset, { ...FACTS, runs: true }).waiting, 'weekendsPick');
  assert.equal(logic.problemsOf(unset, FACTS).showWeekends, 'weekendsPick');
  assert.equal(w.weekendsPick, 'Pick one.');
});

test('travel and Auto Schedule: each setting is asked for where it applies, and a value no choice holds is always to fix', () => {
  const none = { chr_travelfitpolicy: null, chr_autoscheduleshortens: null, chr_minimizewaitingtime: null, chr_autoschedulecanwait: null };
  const empty = logic.settingsOf({ ...ROW, ...none });
  // Travel on: Travel doesn't fit and Auto Schedule shortens are asked for; a run: Minimize waiting time and Work that can wait.
  assert.deepEqual(plain(logic.problemsOf(empty, { ...FACTS, travel: true, runs: true })), { travelFit: 'travelFitPick', shortens: 'shortensPick', waiting: 'weekendsPick', canWait: 'canWaitPick' });
  // A setup that plans no travel, or runs no Auto Schedule, or is not read: none is asked for.
  assert.deepEqual(plain(logic.problemsOf(empty, { ...FACTS, travel: false, runs: true })), { waiting: 'weekendsPick', canWait: 'canWaitPick' });
  assert.deepEqual(plain(logic.problemsOf(empty, { ...FACTS, travel: false, runs: false })), {});
  assert.deepEqual(plain(logic.problemsOf(empty, FACTS)), {});
  // Off is no choice of Travel doesn't fit, and a code Chrona does not know is never read as another, travel on or off.
  assert.deepEqual(problems({ travelFit: 1, shortens: 3 }), { travelFit: 'travelFitPick', shortens: 'shortensPick' });
  assert.deepEqual(problems({ travelFit: 3, shortens: 2, waiting: true }, { ...FACTS, travel: true, runs: true }), {});
  // A setting shows where it applies, and wherever its value is to fix.
  assert.deepEqual([logic.showsWhere(true, undefined), logic.showsWhere(false, undefined), logic.showsWhere(undefined, undefined), logic.showsWhere(false, 'travelFitPick')], [true, false, false, true]);
  // Travel is on where the active setup runs Auto Schedule with Plan travel on, as the board's read says it: the switch alone.
  const active = (mode, on) => ({ state: 'active', active: { mode, ...(on === undefined ? {} : { travel: { on } }) } });
  assert.deepEqual([logic.travelOn(active('fixedDate', true)), logic.travelOn(active('dateRange', true)), logic.travelOn(active('fixedDate', false)), logic.travelOn(active('none', true)), logic.travelOn({ state: 'draft' }), logic.travelOn(undefined)], [true, true, false, false, false, undefined]);
  // A setup that states nothing about travel plans none: a mode that plans travel starts with Plan travel off.
  assert.deepEqual([logic.travelOn(active('fixedDate', undefined)), logic.travelOn(active('dateRange', undefined))], [false, false]);
  // A save writes each as its column takes it.
  assert.deepEqual(plain(logic.changesOf(settings(), settings({ travelFit: 3, shortens: 2, waiting: true }))), { chr_travelfitpolicy: 3, chr_autoscheduleshortens: 2, chr_minimizewaitingtime: true });
});

test('the two choices only a run reads: shown and required where the scheduler runs Auto Schedule, a stored value no choice holds always to fix', () => {
  const runsFacts = { ...FACTS, runs: true, travel: false };
  // Work that can wait: required where the scheduler runs Auto Schedule, whatever the rules say; not asked for elsewhere.
  assert.deepEqual(problems({ canWait: null }, runsFacts), { canWait: 'canWaitPick' });
  assert.deepEqual(problems({ canWait: null }, { ...FACTS, runs: false }), {});
  assert.deepEqual(problems({ canWait: null }), {});
  assert.deepEqual([problems({ canWait: 1 }, runsFacts), problems({ canWait: 2 }, runsFacts)], [{}, {}]);
  // A code Chrona does not know is never read as a choice, on a scheduler planned by hand too.
  assert.deepEqual(problems({ canWait: 3 }, { ...FACTS, runs: false }), { canWait: 'canWaitPick' });
  assert.deepEqual([logic.showsWhere(true, undefined), logic.showsWhere(false, 'canWaitPick')], [true, true]);
  // Auto Schedule uses overtime: required only at Outside working hours: Warn on a scheduler that runs Auto Schedule.
  assert.deepEqual(problems({ hours: 2, overtimeUse: null }, runsFacts), { overtimeUse: 'overtimeUsePick' });
  assert.deepEqual(problems({ hours: 3, overtimeUse: null }, runsFacts), {});
  assert.deepEqual(problems({ hours: 1, overtimeUse: null }, runsFacts), {});
  assert.deepEqual(problems({ hours: 2, overtimeUse: null }, { ...FACTS, runs: false }), {});
  assert.deepEqual(problems({ hours: 2, overtimeUse: null }), {});
  assert.deepEqual([problems({ hours: 2, overtimeUse: 1 }, runsFacts), problems({ hours: 2, overtimeUse: 2 }, runsFacts)], [{}, {}]);
  assert.deepEqual(problems({ hours: 3, overtimeUse: 7 }, { ...FACTS, runs: false }), { overtimeUse: 'overtimeUsePick' });
  // It shows where a run reads it, and wherever its stored value needs fixing; a scheduler planned by hand never sees it.
  const at = (hours) => settings({ hours });
  assert.deepEqual([
    logic.showsOvertimeUse(at(2), true, undefined), logic.showsOvertimeUse(at(3), true, undefined), logic.showsOvertimeUse(at(1), true, undefined),
    logic.showsOvertimeUse(at(2), false, undefined), logic.showsOvertimeUse(at(2), undefined, undefined), logic.showsOvertimeUse(at(3), false, 'overtimeUsePick'),
  ], [true, false, false, false, false, true]);
  // Picking Warn on a row with no choice sets the default, Only when work would otherwise stay unassigned, with the
  // pick, and only where the field shows; a choice held is kept; opening the settings changes nothing.
  const none = settings({ hours: 3, overtimeUse: null });
  assert.equal(logic.isDirty(none, none), false);
  assert.deepEqual(plain(logic.changesOf(none, logic.withHours(none, 2, true))), { chr_workinghourspolicy: 2, chr_autoscheduleovertime: 1 });
  assert.deepEqual(plain(logic.changesOf(none, logic.withHours(none, 2, false))), { chr_workinghourspolicy: 2 });
  assert.deepEqual(plain(logic.changesOf(none, logic.withHours(none, 2, undefined))), { chr_workinghourspolicy: 2 });
  assert.equal(logic.withHours(settings({ overtimeUse: 2 }), 2, true).overtimeUse, 2);
  assert.equal(logic.withHours(none, 1, true).overtimeUse, null);
  // A row that holds Warn with no choice, on a scheduler that runs Auto Schedule: to fix from the start, Save off.
  const warnNone = settings({ hours: 2, overtimeUse: null });
  const found = logic.problemsOf(warnNone, runsFacts);
  assert.deepEqual(plain(logic.missingOf(warnNone, found)), ['overtimeUse']);
  assert.deepEqual(plain(logic.barOf(true, found, 'idle')), { canDiscard: true, canSave: false, note: 'fixToSave', status: 'unsaved' });
  assert.deepEqual(plain(logic.sectionsToFix(found)), ['rules']);
  assert.deepEqual(plain(logic.sectionsToFix(logic.problemsOf(settings({ canWait: null }), runsFacts))), ['planning']);
  // A save writes each as its column takes it.
  assert.deepEqual(plain(logic.changesOf(settings(), settings({ overtimeUse: 2, canWait: 2 }))), { chr_autoscheduleovertime: 2, chr_autoschedulecanwait: 2 });
  // The sentences say what to pick, and the two info texts each have a variant without the travel words.
  assert.equal(w.overtimeUsePick, 'Pick when Auto Schedule uses overtime.');
  assert.equal(w.canWaitPick, 'Pick what Auto Schedule does with work that can wait.');
  assert.match(w.overtimeUseInfo, /shorten travel/);
  assert.doesNotMatch(w.overtimeUseInfoNoTravel, /travel/);
  assert.match(w.canWaitInfo, /longer trips/);
  assert.doesNotMatch(w.canWaitInfoNoTravel, /trips|far away/);
  // The info texts name the choices and the settings by their own labels.
  for (const text of [w.overtimeUseInfo, w.overtimeUseInfoNoTravel]) for (const label of [w.overtimeUseLastResort, w.overtimeUseTrades, w.canWait, w.canWaitPlan]) assert.ok(text.includes(label), label);
  for (const text of [w.canWaitInfo, w.canWaitInfoNoTravel]) for (const label of [w.canWaitLeave, w.canWaitPlan, w.overtimeUseTrades]) assert.ok(text.includes(label), label);
  assert.ok(w.polSkillAuto.includes(w.canWait) && w.polSkillAuto.includes(w.canWaitPlan));
  assert.ok(w.polHoursAuto.includes(w.overtimeUse) && w.polHoursAuto.includes(w.overtime));
});

test('each setting is checked as it is typed or picked, with one sentence that says what to enter', () => {
  assert.deepEqual(problems(), {});
  // Required values.
  assert.deepEqual(problems({ name: '   ' }), { name: 'nameRequired' });
  assert.deepEqual(problems({ timeZone: '' }), { timeZone: 'timeZoneRequired' });
  assert.deepEqual(problems({ timeZone: 'Mars/Olympus' }), { timeZone: 'timeZoneUnknown' });
  // The time zone list couldn't be read: the zone is not judged against a list that isn't there, and an empty one is still asked for.
  assert.deepEqual(problems({ timeZone: 'Mars/Olympus' }, { ...FACTS, zones: null }), {});
  assert.deepEqual(problems({ timeZone: '' }, { ...FACTS, zones: null }), { timeZone: 'timeZoneRequired' });
  // A choice that is none of the column's.
  assert.deepEqual(problems({ layout: 4, slotMinutes: 7, anchor: 0, hours: 9 }), { layout: 'layoutPick', slotMinutes: 'slotPick', anchor: 'anchorPick', hours: 'polPick' });
  // A choice the row does not hold: each field's own sentence says what to pick, never a bare "Pick one."
  assert.deepEqual(problems({ layout: null, colorBy: null, workingStart: null, workingEnd: null, slotMinutes: null, anchor: null, skill: null, hours: null, availability: null }), {
    layout: 'layoutPick', colorBy: 'colorByPick', workingStart: 'workStartPick', workingEnd: 'workEndPick', slotMinutes: 'slotPick', anchor: 'anchorPick', skill: 'polPick', hours: 'polPick', availability: 'polPick',
  });
  // Not available takes Off, Warn or Don't allow, as the other two rules (Matt 2026-12-10: "Not available should have a warn").
  assert.deepEqual([problems({ availability: 1 }), problems({ availability: 2 }), problems({ availability: 3 }), problems({ hours: 2, skill: 2 })], [{}, {}, {}, {}]);
  assert.deepEqual(problems({ availability: 4 }), { availability: 'polPick' });
  assert.deepEqual([w.polPickOffDeny, w.polWarnNotTaken], [undefined, undefined]);
  assert.deepEqual([w.layoutPick, w.colorByPick, w.workStartPick, w.workEndPick, w.slotPick, w.anchorPick, w.polPick], ['Pick a layout.', 'Pick what to colour by.', 'Pick a start time.', 'Pick an end time.', 'Pick a slot length.', 'Pick where the window starts.', 'Pick Off, Warn or Don’t allow.']);
  assert.equal(w.pickOne, undefined);
  // Colour by a table whose Colour field the setup does not set; not judged when the setup couldn't be read.
  assert.deepEqual(problems({ colorBy: 2 }), {});
  assert.deepEqual(problems({ colorBy: 3 }), { colorBy: 'colorStale' });
  assert.deepEqual(problems({ colorBy: 3 }, { ...FACTS, colorFields: null }), {});
  assert.deepEqual(problems({ colorBy: 2 }, { ...FACTS, colorFields: [] }), { colorBy: 'colorStale' });
  // Two values cannot contradict each other: the end is after the start, and within 24 hours of it.
  assert.deepEqual(problems({ workingStart: 600, workingEnd: 600 }), { workingEnd: 'workEndAfter' });
  assert.deepEqual(problems({ workingStart: 600, workingEnd: 540 }), { workingEnd: 'workEndAfter' });
  assert.deepEqual(problems({ workingStart: 600, workingEnd: 2040 }), {});
  assert.deepEqual(problems({ workingStart: 600, workingEnd: 2055 }), { workingEnd: 'workEndTooLate' });
  assert.deepEqual(problems({ workingStart: 485 }), { workingStart: 'workStartPick' });
  // Numbers and their ranges.
  for (const text of ['', '15', '99']) assert.deepEqual(problems({ offsetDays: text }), { offsetDays: 'offsetRange' }, text);
  for (const text of ['0', '14']) assert.deepEqual(problems({ offsetDays: text }), {}, text);
  for (const text of ['', '0', '15']) assert.deepEqual(problems({ days: text }), { days: 'daysRange' }, text);
  for (const text of ['1', '14']) assert.deepEqual(problems({ days: text }), {}, text);
  // Overtime up to: at Warn a whole number from 15 to 720; at Off or Don't allow it is not asked for.
  for (const text of ['', '14', '721']) assert.deepEqual(problems({ hours: 2, overtime: text }), { overtime: 'overtimeRange' }, text);
  for (const text of ['15', '240', '720']) assert.deepEqual(problems({ hours: 2, overtime: text }), {}, text);
  for (const hours of [1, 3]) assert.deepEqual(problems({ hours, overtime: '' }), {}, String(hours));
  // Every problem has its sentence in the words.
  for (const key of ['nameRequired', 'timeZoneRequired', 'timeZoneUnknown', 'layoutPick', 'colorByPick', 'workStartPick', 'workEndPick', 'slotPick', 'anchorPick', 'polPick', 'colorStale', 'workEndAfter', 'workEndTooLate', 'weekendsPick', 'offsetRange', 'daysRange', 'overtimeRange']) assert.ok(w[key], key);
  // A typed number box refuses anything but digits, and more digits than its range has, as it is typed.
  assert.equal(logic.typedDigits('1', '12', 2), '12');
  assert.equal(logic.typedDigits('1', '1a', 2), '1');
  assert.equal(logic.typedDigits('12', '123', 2), '12');
  assert.equal(logic.typedDigits('1', '-1', 2), '1');
  assert.equal(logic.typedDigits('1', '1.5', 3), '1');
  assert.equal(logic.typedDigits('1', '', 2), '');
});

test('the sections that hold a setting to fix are marked', () => {
  assert.deepEqual(plain(logic.sectionsToFix(logic.problemsOf(settings({ name: '', days: '', hours: null }), FACTS))), ['general', 'planning', 'rules']);
  assert.deepEqual(plain(logic.sectionsToFix({})), []);
  assert.deepEqual(plain(logic.SECTIONS), ['general', 'data', 'board', 'planning', 'rules', 'plan']);
  // Every setting has a section, and none is in Data: Chrona Data Wrangler has its own save.
  assert.deepEqual(Object.keys(logic.FIELD_SECTION).sort(), [...logic.FIELDS].sort());
  assert.ok(!Object.values(logic.FIELD_SECTION).includes('data'));
  assert.deepEqual(plain(logic.SECTIONS.map((section) => logic.sectionLabel(section, w))), ['General', 'Data', 'Board', 'Planning window', 'Rules', 'Auto Schedule']);
  // Narrow shows one section and no list with marks: a setting to fix in a section that is not shown is named by
  // its section, with every other section to fix. Wide marks the list, and the section shown marks its own fields.
  assert.deepEqual(plain(logic.sectionsToName(['board', 'planning'], 'general', 'narrow')), ['board', 'planning']);
  assert.deepEqual(plain(logic.sectionsToName(['board', 'planning'], 'board', 'narrow')), ['board', 'planning']);
  assert.deepEqual(plain(logic.sectionsToName(['board'], 'board', 'narrow')), []);
  assert.deepEqual(plain(logic.sectionsToName(['board', 'planning'], 'general', 'wide')), []);
  assert.deepEqual(plain(logic.sectionsToName([], 'general', 'narrow')), []);
  // The names as a list in the user's language.
  const named = (sections, locale, words) => wordsModule.fill(words.fixSections, { sections: logic.listText(sections.map((section) => logic.sectionLabel(section, words)), locale) });
  assert.equal(named(['board', 'planning'], 'en-GB', w), 'Fix Board and Planning window to save.');
  assert.equal(named(['board'], 'en-GB', w), 'Fix Board to save.');
  assert.equal(named(['general', 'board', 'rules'], 'en-GB', w), 'Fix General, Board and Rules to save.');
  assert.equal(named(['board', 'planning'], 'de-DE', languageWords('german')), 'Korrigieren Sie Board und Planungsfenster, um zu speichern.');
  assert.equal(named(['general', 'board', 'rules'], 'fr-FR', languageWords('french')), 'Corrigez Général, Tableau et Règles pour enregistrer.');
});

test('a save writes the changed columns only, as their columns take them', () => {
  const saved = logic.settingsOf(ROW);
  assert.deepEqual(plain(logic.changesOf(saved, saved)), {});
  assert.equal(logic.isDirty(saved, saved), false);
  // Spaces around a name are no change; a typed number that reads the same is no change.
  assert.deepEqual(plain(logic.changesOf(saved, { ...saved, name: ' Service visits ' })), {});
  assert.deepEqual(plain(logic.changesOf(saved, { ...saved, offsetDays: '01' })), {});
  const edited = { ...saved, name: ' Night visits ', layout: 2, colorBy: 2, showWeekends: false, days: '14' };
  assert.deepEqual(plain(logic.changesOf(saved, edited)), { chr_name: 'Night visits', chr_boardlayout: 2, chr_boardcolorby: 2, chr_boardshowweekends: false, chr_planningwindowdays: 14 });
  assert.equal(logic.isDirty(saved, edited), true);
  // A row with no Overtime up to: opening is no change; picking Warn gives 240 with the pick, which Save writes; a value held is kept.
  const bare = logic.settingsOf({ ...ROW, chr_overtimelimitminutes: null });
  assert.equal(bare.overtime, '');
  assert.equal(logic.isDirty(bare, bare), false);
  assert.deepEqual(plain(logic.changesOf(bare, logic.withHours({ ...bare, hours: 3 }, 2, false))), { chr_workinghourspolicy: 2, chr_overtimelimitminutes: 240 });
  assert.equal(logic.withHours(bare, 3, false).overtime, '');
  assert.equal(logic.withHours({ ...saved, overtime: '90' }, 2, false).overtime, '90');
  // A row that holds Warn with no Overtime up to shows it as to fix, with nothing filled in.
  assert.equal(logic.problemsOf({ ...bare, hours: 2 }, { colorFields: [], zones: null }).overtime, 'overtimeRange');
  assert.deepEqual([logic.showsOvertime({ ...saved, hours: 2 }, undefined), logic.showsOvertime({ ...saved, hours: 3 }, undefined), logic.showsOvertime({ ...saved, hours: 1 }, 'overtimeRange')], [true, false, true]);
  // A rule's choice sits beside its label where the rows are wide enough for both, and under it where not.
  assert.deepEqual([logic.ruleRows(720), logic.ruleRows(640), logic.ruleRows(639), logic.ruleRows(0)], ['side', 'side', 'stacked', 'stacked']);
  // After a save the row holds what was written.
  assert.equal(logic.afterSave(edited).name, 'Night visits');
  assert.deepEqual(plain(logic.changesOf(logic.afterSave(edited), edited)), {});
});

test('the one bar: Save is on only with a change, nothing to fix and no save running', () => {
  const bar = (dirty, found, save) => plain(logic.barOf(dirty, found, save));
  assert.deepEqual(bar(false, {}, 'idle'), { status: 'none', note: '', canSave: false, canDiscard: false });
  assert.deepEqual(bar(true, {}, 'idle'), { status: 'unsaved', note: '', canSave: true, canDiscard: true });
  assert.deepEqual(bar(true, { name: 'nameRequired' }, 'idle'), { status: 'unsaved', note: 'fixToSave', canSave: false, canDiscard: true });
  // A setting to fix says so also with no change to save: a row that lacks a setting is asked for it at once.
  assert.deepEqual(bar(false, { layout: 'layoutPick' }, 'idle'), { status: 'none', note: 'fixToSave', canSave: false, canDiscard: false });
  assert.deepEqual(bar(true, { layout: 'layoutPick' }, 'failed'), { status: 'failed', note: 'fixToSave', canSave: false, canDiscard: true });
  assert.deepEqual(bar(false, { layout: 'layoutPick' }, 'saved'), { status: 'saved', note: 'fixToSave', canSave: false, canDiscard: false });
  assert.deepEqual(bar(true, {}, 'saving'), { status: 'saving', note: '', canSave: false, canDiscard: false });
  assert.deepEqual(bar(false, {}, 'saved'), { status: 'saved', note: '', canSave: false, canDiscard: false });
  // A failed save keeps the edits: Save and Discard stay on.
  assert.deepEqual(bar(true, {}, 'failed'), { status: 'failed', note: '', canSave: true, canDiscard: true });
});

test('the dialog’s X and Escape: nothing while a save runs, the question with unsaved changes, close otherwise', () => {
  assert.equal(logic.closeOf({ unsaved: false, busy: false }), 'close');
  assert.equal(logic.closeOf({ unsaved: true, busy: false }), 'ask');
  // A save or an activation that runs holds the dialog open, with or without a change left to save.
  assert.equal(logic.closeOf({ unsaved: true, busy: true }), 'wait');
  assert.equal(logic.closeOf({ unsaved: false, busy: true }), 'wait');
});

test('the bar’s fix-to-save line goes to the first setting to fix, in the sections’ order', () => {
  assert.equal(logic.firstToFix({}), undefined);
  assert.deepEqual(plain(logic.firstToFix({ layout: 'layoutPick' })), { field: 'layout', section: logic.FIELD_SECTION.layout });
  // General comes before the board's section, whatever order the problems were found in.
  assert.deepEqual(plain(logic.firstToFix({ layout: 'layoutPick', name: 'nameRequired' })), { field: 'name', section: 'general' });
});

test('the section list becomes a dropdown below the control’s own narrow width', () => {
  assert.equal(logic.NARROW_WIDTH, 640);
  assert.equal(logic.layoutAt(0), 'wide', 'before the control is measured');
  assert.equal(logic.layoutAt(639), 'narrow');
  assert.equal(logic.layoutAt(640), 'wide');
  assert.equal(logic.layoutAt(360), 'narrow');
  assert.equal(logic.layoutAt(1200), 'wide');
});

test('working hours: the end’s choices follow the start, and a time past midnight says so', () => {
  assert.equal(logic.START_TIMES.length, 96);
  assert.deepEqual([logic.START_TIMES[0], logic.START_TIMES[95]], [0, 1425]);
  const ends = logic.endTimes(480);
  assert.deepEqual([ends[0], ends[ends.length - 1], ends.length], [495, 1920, 96]);
  assert.ok(ends.every((minutes) => minutes > 480 && minutes - 480 <= 1440));
  // The last start of the day still ends within the choice's own last value.
  assert.equal(logic.endTimes(1425).slice(-1)[0], 2865);
  assert.deepEqual([logic.endTimes(null)[0], logic.endTimes(null).slice(-1)[0]], [15, 2865]);
  // A start picked past the end moves the end to the nearest time that holds; one that fits moves nothing.
  assert.equal(logic.movedWorkingEnd(480, 1020), null);
  assert.equal(logic.movedWorkingEnd(1020, 1020), 1035);
  assert.equal(logic.movedWorkingEnd(1200, 1020), 1215);
  assert.equal(logic.movedWorkingEnd(0, 1920), 1440, 'an end more than a day after the start goes to a day after it');
  assert.equal(logic.movedWorkingEnd(600, null), null);
  // Every start of the list with every end a row can hold ends in a pair the settings' own check takes.
  for (const start of logic.START_TIMES) {
    for (const end of logic.endTimes(null)) {
      const moved = logic.movedWorkingEnd(start, end);
      assert.ok(logic.endTimes(start).includes(moved === null ? end : moved), start + ' ' + end);
    }
  }
  // In the page's clock (the board's formatClock): 24-hour, and 12-hour, where the end of the day is Midnight.
  const timeWords = { midnight: 'Midnight', nextDay: w.nextDay };
  assert.equal(logic.timeLabel(480, timeWords, TWENTY_FOUR), '08:00');
  assert.equal(logic.timeLabel(1440, timeWords, TWENTY_FOUR), '24:00');
  assert.equal(logic.timeLabel(1560, timeWords, TWENTY_FOUR), '02:00 next day');
  assert.equal(logic.timeLabel(510, timeWords, TWELVE), '8:30am');
  assert.equal(logic.timeLabel(1440, timeWords, TWELVE), 'Midnight');
  assert.equal(logic.timeLabel(1560, timeWords, TWELVE), '2am next day');
  assert.deepEqual(plain(logic.SLOT_MINUTES), [5, 6, 10, 15, 30, 60]);
});

test('the planning window’s dates are worked out on the scheduler’s clock, across a daylight saving change', () => {
  const dates = (anchor, offset, days, at, zone) => plain(logic.windowDates(anchor, offset, days, new Date(at), zone));
  const day = (year, month, d) => ({ year, month, day: d });
  // The starting window (STARTING): the start of today, no days added, seven days. 18 Nov 2026 in Berlin plans 18 to 24 Nov.
  assert.deepEqual(dates(logic.STARTING.anchor, String(logic.STARTING.offsetDays), String(logic.STARTING.days), '2026-11-18T09:00:00Z', 'Europe/Berlin'), { first: day(2026, 11, 18), last: day(2026, 11, 24) });
  // The start of today plus one day, seven days: 18 Nov 2026 in Berlin plans 19 to 25 Nov.
  assert.deepEqual(dates(1, '1', '7', '2026-11-18T09:00:00Z', 'Europe/Berlin'), { first: day(2026, 11, 19), last: day(2026, 11, 25) });
  // The scheduler's today, not the browser's and not UTC's: 23:30 UTC on the 18th is already the 19th in Berlin, and still the 18th in New York.
  assert.deepEqual(dates(1, '0', '1', '2026-11-18T23:30:00Z', 'Europe/Berlin'), { first: day(2026, 11, 19), last: day(2026, 11, 19) });
  assert.deepEqual(dates(1, '0', '1', '2026-11-18T23:30:00Z', 'America/New_York'), { first: day(2026, 11, 18), last: day(2026, 11, 18) });
  // Clocks go back in Berlin on 25 Oct 2026, a day of 25 hours. Steps of 24 hours from 23:30 on the 24th would
  // land on the same date twice; the window counts calendar days.
  assert.deepEqual(dates(1, '1', '3', '2026-10-24T21:30:00Z', 'Europe/Berlin'), { first: day(2026, 10, 25), last: day(2026, 10, 27) });
  // Clocks go forward in New York on 8 Mar 2026, a day of 23 hours: 00:30 local on the 7th, plus one day, seven days.
  assert.deepEqual(dates(1, '1', '7', '2026-03-07T05:30:00Z', 'America/New_York'), { first: day(2026, 3, 8), last: day(2026, 3, 14) });
  // Now: the window starts and ends at the run's own clock time on the scheduler's clock, also across the change.
  assert.deepEqual(dates(2, '0', '2', '2026-10-24T21:30:00Z', 'Europe/Berlin'), { first: day(2026, 10, 24), last: day(2026, 10, 26), time: { hour: 23, minute: 30 } });
  assert.deepEqual(dates(2, '1', '14', '2026-03-07T05:30:00Z', 'America/New_York'), { first: day(2026, 3, 8), last: day(2026, 3, 22), time: { hour: 0, minute: 30 } });
  // A zone with a half-hour change (Lord Howe) and the month's and year's ends.
  assert.deepEqual(dates(1, '14', '14', '2026-12-20T00:00:00Z', 'Australia/Lord_Howe'), { first: day(2027, 1, 3), last: day(2027, 1, 16) });
  // Nothing is worked out from another zone or another number.
  assert.equal(logic.windowDates(1, '1', '7', new Date('2026-11-18T09:00:00Z'), 'Mars/Olympus'), undefined);
  assert.equal(logic.windowDates(1, '1', '7', new Date('2026-11-18T09:00:00Z'), ''), undefined);
  assert.equal(logic.windowDates(1, '15', '7', new Date('2026-11-18T09:00:00Z'), 'Europe/Berlin'), undefined);
  assert.equal(logic.windowDates(null, '1', '7', new Date('2026-11-18T09:00:00Z'), 'Europe/Berlin'), undefined);
  assert.deepEqual(plain(logic.addDays(day(2026, 2, 28), 1)), day(2026, 3, 1));
});

test('the dates shown are the dates of the instants a run makes: the planning window’s shared cases', () => {
  // One rule in two places (models.md section 7): the dates here, and the run's two instants in the plug-in
  // (AdapterRunWindow). Both tests read these cases, so the two cannot drift apart.
  const file = JSON.parse(readFileSync(new URL('../../chrona-contracts/cases/adapter/planning-window/windows.json', import.meta.url), 'utf8'));
  assert.ok(file.cases.length > 0);
  const two = (value) => String(value).padStart(2, '0');
  const text = (day) => `${day.year}-${two(day.month)}-${two(day.day)}`;
  for (const one of file.cases) {
    const dates = logic.windowDates(one.anchor, String(one.offsetDays), String(one.days), new Date(one.at), one.timeZone);
    assert.ok(dates, one.name);
    const shown = { first: text(dates.first), last: text(dates.last), ...(dates.time ? { time: `${two(dates.time.hour)}:${two(dates.time.minute)}` } : {}) };
    assert.deepEqual(shown, one.dates, one.name);
    // The dates are the instants' own: the first day is the window's start on the scheduler's clock, and the last
    // day is the day its last moment is on (Start of today) or the day it ends on (Now).
    const start = logic.localMoment(new Date(one.window.start), one.timeZone);
    const end = logic.localMoment(new Date(new Date(one.window.end).getTime() - (one.anchor === 1 ? 1000 : 0)), one.timeZone);
    assert.equal(text(start.day), one.dates.first, one.name);
    assert.equal(text(end.day), one.dates.last, one.name);
  }
});

test('the line under the planning window says the dates, or why it cannot', () => {
  const at = new Date('2026-11-18T09:00:00Z');
  const line = (changes, found = {}, clock = TWENTY_FOUR) => plain(logic.windowLine(settings(changes), found, at, 'en-GB', w, clock));
  assert.deepEqual(line({}), { known: true, text: 'A run started today plans Thu 19 Nov 2026 to Wed 25 Nov 2026.' });
  assert.deepEqual(line({ anchor: 2, offsetDays: '0', days: '2' }), { known: true, text: 'A run started now plans Wed 18 Nov 2026, 10:00 to Fri 20 Nov 2026, 10:00.' });
  // Its time in the page's clock.
  assert.deepEqual(line({ anchor: 2, offsetDays: '0', days: '2' }, {}, TWELVE), { known: true, text: 'A run started now plans Wed 18 Nov 2026, 10am to Fri 20 Nov 2026, 10am.' });
  assert.deepEqual(line({ timeZone: '' }), { known: false, text: w.windowNoZone });
  assert.deepEqual(line({ days: '' }, { days: 'daysRange' }), { known: false, text: w.windowToFix });
  assert.deepEqual(line({ timeZone: 'Mars/Olympus' }), { known: false, text: 'This browser doesn’t know the time zone Mars/Olympus, so it can’t show the dates.' });
  // The dates follow the time zone as it is picked, before it is saved.
  assert.match(line({ timeZone: 'Australia/Lord_Howe' }).text, /plans Thu 19 Nov 2026 to/);
  assert.match(logic.windowLine(settings({ timeZone: 'Australia/Lord_Howe' }), {}, new Date('2026-11-18T14:00:00Z'), 'en-GB', w, TWENTY_FOUR).text, /plans Fri 20 Nov 2026 to/);
});

test('Time format: empty is each user’s format, the three choices are taken, and a code Chrona does not know is to fix', () => {
  assert.deepEqual(plain(logic.TIME_FORMATS), { user: 1, twelve: 2, twentyFour: 3 });
  for (const value of [null, 1, 2, 3]) assert.equal(logic.problemsOf(settings({ timeFormat: value }), FACTS).timeFormat, undefined, String(value));
  assert.equal(logic.problemsOf(settings({ timeFormat: 7 }), FACTS).timeFormat, 'timeFormatCodeUnread');
  assert.equal(w.timeFormatCodeUnread, 'This time format isn’t one Chrona knows. Pick a time format.');
  // A pick is saved as its column takes it.
  assert.deepEqual(plain(logic.changesOf(settings({}), settings({ timeFormat: 2 }))), { chr_timeformat: 2 });
});

test('the since line writes a day and a time as the board does: a space, no comma', () => {
  assert.equal(logic.dayAndTime('20 Nov 2026', '1:21pm'), '20 Nov 2026 1:21pm');
  assert.equal(logic.dayAndTime('20. Nov. 2026', '13:22'), '20. Nov. 2026 13:22');
});

test('the Data section’s tiles and Colour by come from the setup alone', () => {
  const when = (instant) => 'on ' + instant;
  const tiles = (setup) => plain(logic.tilesOf(setup, w, when));
  assert.deepEqual(tiles({ state: 'none' }), { attention: 0, notReady: 0, counts: 'waits', mode: 'Not picked yet', resources: 'Not picked yet', since: '', status: 'Not set up', statusNote: '', tone: 'neutral', work: 'Not picked yet' });
  assert.deepEqual(tiles({ state: 'draft', draft: { config: { mode: 'fixedDate', resourceTable: 'fsdemo_technician' } } }), { attention: 0, notReady: 0, counts: 'waits', mode: 'Fixed date', resources: 'fsdemo_technician', since: '', status: 'Draft, not active yet', statusNote: '', tone: 'neutral', work: 'Not picked yet' });
  const active = { state: 'active', active: { mode: 'none', resourceTable: 'fsdemo_technician', workTable: 'fsdemo_workorder', work: { fields: { color: { path: {} } } }, resources: { fields: {} } }, revision: 'r', activatedOn: '2026-11-17T10:00:00Z', resourceTableName: 'Technicians', workTableName: 'Work orders' };
  // The badge says the state alone; the date has its own line. Until the records are counted an active setup is a plain Active, never green.
  assert.deepEqual(tiles(active), { attention: 0, notReady: 0, counts: 'count', mode: 'Manual', resources: 'Technicians', since: 'Since on 2026-11-17T10:00:00Z', status: 'Active', statusNote: '', tone: 'checking', work: 'Work orders' });
  assert.deepEqual([tiles({ ...active, activatedOn: undefined }).status, tiles({ ...active, activatedOn: undefined }).since], ['Active', '']);
  // The status follows the whole check, in the setup page's own words and with the check's own count of records not ready.
  const SETUP_WORDS = { activeAttention: 'Active · {count} need attention', activeAttentionOne: 'Active · {count} needs attention' };
  const counted = (resources, work, complete = true) => ({ complete, resources: { notReady: resources, ready: 5 - resources, total: 5 }, work: { notReady: work, ready: 43 - work, total: 43 } });
  const checked = (counts, setup = active) => plain(logic.tilesOf(setup, w, when, counts, SETUP_WORDS));
  assert.deepEqual([checked(counted(0, 0)).status, checked(counted(0, 0)).tone, checked(counted(0, 0)).attention], ['Active', 'active', 0]);
  assert.deepEqual([checked(counted(0, 1)).status, checked(counted(0, 1)).tone, checked(counted(0, 1)).attention], ['Active · 1 needs attention', 'attention', 1]);
  assert.deepEqual([checked(counted(1, 2)).status, checked(counted(1, 2)).tone, checked(counted(1, 2)).attention], ['Active · 3 need attention', 'attention', 3]);
  assert.equal(checked(counted(1, 2)).since, 'Since on 2026-11-17T10:00:00Z');
  // A setup with something left to set or fix is not judged by its records, as on the setup page.
  assert.deepEqual([checked(counted(0, 1, false)).status, checked(counted(0, 1, false)).tone], ['Active', 'checking']);
  // Records not ready with no words to say so is not shown as Active.
  assert.throws(() => logic.tilesOf(active, w, when, counted(0, 1), null), /setup page’s words/);
  // The sentence under the counts has a form for one record, in every language.
  assert.equal(wordsModule.fill(w.readyShortOne, { count: '1' }), '1 record isn’t ready. Fix it in Edit setup.');
  assert.equal(wordsModule.fill(w.readyShort, { count: '3' }), '3 records aren’t ready. Fix them in Edit setup.');
  for (const name of Object.values(LANGUAGE_FILES)) assert.notEqual(languageWords(name).readyShort, languageWords(name).readyShortOne, name);
  assert.equal(tiles({ ...active, draft: { config: { mode: 'dateRange' } } }).statusNote, w.stDraftBeside);
  assert.equal(tiles({ ...active, draft: { config: { mode: 'dateRange' } } }).mode, 'Manual', 'the active setup’s mode, not the draft’s');
  // A table with no name in the user's language shows as the setup stores it.
  assert.equal(tiles({ ...active, workTableName: undefined }).work, 'fsdemo_workorder');
  assert.deepEqual([tiles({ ...active, state: 'needsRepair' }).status, tiles({ ...active, state: 'needsRepair' }).counts, tiles({ ...active, state: 'needsRepair' }).tone], ['Needs repair', 'repair', 'repair']);
  // Colour by: only the tables whose Colour field the active setup sets.
  assert.deepEqual(plain(logic.colorFieldsOf(active)), ['work']);
  assert.deepEqual(plain(logic.colorFieldsOf({ state: 'draft', draft: { config: {} } })), []);
  assert.deepEqual(plain(logic.colorFieldsOf({ ...active, active: { ...active.active, resources: { fields: { color: { path: {} } } } } })), ['work', 'resource']);
  // An answer that is no setup is a failed read, never a scheduler with no setup.
  assert.equal(logic.setupOf({}), undefined);
  assert.equal(logic.setupOf({ setup: { state: 'gone' } }), undefined);
  assert.equal(logic.setupOf({ setup: { state: 'active' } }), undefined);
  assert.equal(logic.setupOf({ setup: active }).state, 'active');
  // The whole check's counts; an answer without them is not read as zero.
  const answer = { counts: { resources: { ready: 4, total: 5, notReady: 1 }, work: { ready: 41, total: 43, notReady: 2 } }, setupProblems: [], continuation: 'next' };
  assert.deepEqual(plain(logic.countsOf(answer)), { complete: true, continuation: 'next', resources: { notReady: 1, ready: 4, total: 5 }, work: { notReady: 2, ready: 41, total: 43 } });
  assert.equal(logic.attentionOf(logic.countsOf(answer)), 3);
  // A required skill no resource holds (Matt 2026-11-25: "ruling is yes"): those ready work items need attention on the
  // status, and are no part of the records that aren't ready.
  const nobody = logic.countsOf({ ...answer, continuation: undefined, counts: { resources: { ready: 5, total: 5, notReady: 0 }, work: { ready: 43, total: 43, notReady: 0, nobodyHolds: 2 } } });
  assert.deepEqual(plain(nobody.work), { notReady: 0, ready: 43, total: 43, nobodyHolds: 2 });
  assert.deepEqual([logic.attentionOf(nobody), logic.notReadyOf(nobody)], [2, 0]);
  const said = logic.tilesOf({ state: 'active', active: { mode: 'dateRange', resourceTable: 'fsdemo_technician', workTable: 'fsdemo_workorder' } }, w, when, nobody, SETUP_WORDS);
  assert.deepEqual([said.tone, said.attention, said.notReady, said.status], ['attention', 2, 0, SETUP_WORDS.activeAttention.replace('{count}', '2')]);
  assert.equal(logic.countsOf({ ...answer, counts: { ...answer.counts, work: { ready: 41, total: 43, notReady: 2, nobodyHolds: '2' } } }), undefined);
  assert.equal(logic.countsOf({ ...answer, setupProblems: [{ code: 'x' }] }).complete, false);
  // The records not ready are the check's own count: an answer without it, or without what is left to fix, is not read.
  assert.equal(logic.countsOf({ ...answer, counts: { ...answer.counts, work: { ready: 41, total: 43 } } }), undefined);
  assert.equal(logic.countsOf({ counts: answer.counts }), undefined);
  assert.equal(logic.countsOf({ counts: { resources: { ready: 4, total: 5, notReady: 1 } }, setupProblems: [] }), undefined);
  assert.equal(logic.countsOf({ status: {} }), undefined);
});

// The rules' tooltips (Matt 2026-11-19, "Yes, say it plainly", and "what if they don't use the solver?"): what a setting
// does for a drop by hand always; what Auto Schedule does under it only for a scheduler that runs Auto Schedule.
test('a rule tooltip adds Auto Schedule only where the scheduler runs it', () => {
  const active = (mode) => ({ active: { mode }, state: 'active' });
  assert.deepEqual(
    [logic.runsAutoSchedule(active('fixedDate')), logic.runsAutoSchedule(active('dateRange')), logic.runsAutoSchedule(active('none')), logic.runsAutoSchedule({ state: 'none' }), logic.runsAutoSchedule({ draft: { config: { mode: 'fixedDate' } }, state: 'draft' }), logic.runsAutoSchedule({ active: { mode: 'fixedDate' }, state: 'needsRepair' }), logic.runsAutoSchedule(undefined)],
    [true, true, false, false, false, false, undefined],
  );
  // Overlap is no setting: never allowed, so it has no tooltip.
  assert.equal(w.polOverlap, undefined);
  // Each of the three rules offers Off, Warn and Don't allow.
  const options = { Skill: ['Off', 'Warn', 'Don’t allow'], Hours: ['Off', 'Warn', 'Don’t allow'], Availability: ['Off', 'Warn', 'Don’t allow'] };
  for (const rule of ['Skill', 'Hours', 'Availability']) {
    const manual = w['pol' + rule + 'Info'];
    const auto = w['pol' + rule + 'Auto'];
    assert.equal(logic.ruleInfo(manual, auto, true), manual + '\n\n' + auto);
    assert.equal(logic.ruleInfo(manual, auto, false), manual);
    assert.equal(logic.ruleInfo(manual, auto, undefined), manual);
    // The drop-by-hand sentence never speaks of Auto Schedule; the other always does.
    assert.ok(!/Auto Schedule/.test(manual) && /Auto Schedule/.test(auto), rule);
    // ui-gate 2026-11-19: it opens with the drop, then each option on its own line; Auto Schedule's part opens with its name.
    assert.match(manual, /^When you drop work by hand onto /, rule);
    assert.deepEqual(manual.split('\n').slice(1).map((line) => line.split(':')[0]), options[rule], rule);
    assert.match(auto, /^Auto Schedule: /, rule);
    // Every language in the same pattern: a lead line, the three options, and Auto Schedule's own paragraph with no break.
    for (const name of Object.values(LANGUAGE_FILES)) {
      const words = languageWords(name);
      const lines = words['pol' + rule + 'Info'].split('\n');
      assert.equal(lines.length, options[rule].length + 1, `${name} ${rule}: a lead line and each option`);
      const named = [words.polOff, words.polWarn, words.polDeny];
      assert.deepEqual(lines.slice(1).map((line) => line.split(/[ \u202f]?:/)[0]), named, `${name} ${rule}: the options by their names`);
      assert.ok(!words['pol' + rule + 'Auto'].includes('\n'), `${name} ${rule}: Auto Schedule is one paragraph`);
    }
  }
  // What the solver does (RoutePlanRules.java, AdapterRoutePlan.DayTime and Overtime): Warn on working hours is overtime
  // up to Overtime up to; when a run uses it is the setting Auto Schedule uses overtime, which the text names.
  assert.match(w.polHoursAuto, /^Auto Schedule: with Don’t allow, it never plans outside working hours.* With Warn, it may plan overtime after the working day, for up to the minutes in “Overtime up to”\. The setting “Auto Schedule uses overtime” says when\./);
  // Not available: a run never uses that time at Warn or at Don't allow (Matt 2026-12-10: "A, hand drops only"), and a
  // drop by hand at Warn is pinned where the setup maps Pinned ("Pin it (Recommended)").
  assert.match(w.polAvailabilityAuto, /^Auto Schedule: with Warn or Don’t allow, it never plans into time the resource isn’t available.* Work you drop there by hand at Warn is pinned where your setup has a Pinned field, so Auto Schedule keeps it\. With Off, it may use that time\.$/);
  // Don't allow on a drop by hand is Assign anyway's question, in every language and for every rule that says it.
  for (const [name, words] of [['english', w], ...Object.values(LANGUAGE_FILES).map((file) => [file, languageWords(file)])]) {
    const deny = ['polSkillInfo', 'polHoursInfo', 'polAvailabilityInfo', 'travelFitInfo'].map((key) => words[key].split('\n').pop());
    assert.equal(new Set(deny).size, 1, `${name}: one sentence for Don't allow`);
  }
  assert.equal(w.polAvailabilityInfo.split('\n').pop(), 'Don’t allow: the board asks you to confirm with “Assign anyway”.');
  // Missing skill at Warn: must-do work only, as a last resort, a skilled resource in overtime first (Matt 2026-12-10).
  assert.match(w.polSkillAuto, /With Warn, must-do work goes to a resource without the skill only when it would otherwise stay unassigned\./);
  // Every language's info text of the two run choices: a lead line and a line a choice, opened by the choice's own label. Work that can wait's
  // three are paragraphs, a blank line between them.
  for (const [name, words] of [['english', w], ...Object.values(LANGUAGE_FILES).map((file) => [file, languageWords(file)])]) {
    for (const key of ['overtimeUseInfo', 'overtimeUseInfoNoTravel']) assert.deepEqual(words[key].split('\n').slice(1).map((line) => line.split(/[ \u202f]?:/)[0]), [words.overtimeUseLastResort, words.overtimeUseTrades], `${name} ${key}`);
    for (const key of ['canWaitInfo', 'canWaitInfoNoTravel']) assert.deepEqual(words[key].split('\n\n').slice(1).map((line) => line.split(/[ \u202f]?:/)[0]), [words.canWaitLeave, words.canWaitPlan], `${name} ${key}`);
    // The texts cite the other setting and its choice by their labels.
    assert.ok(words.overtimeUseInfo.includes(words.canWait) && words.overtimeUseInfo.includes(words.canWaitPlan), `${name}: overtimeUseInfo names Work that can wait`);
    assert.ok(words.canWaitInfo.includes(words.overtimeUseTrades) && words.polHoursAuto.includes(words.overtimeUse) && words.polSkillAuto.includes(words.canWaitPlan), `${name}: the labels cited`);
  }
  // Overtime up to's tooltip speaks of Auto Schedule only where the scheduler runs it, in its own paragraph, like the rules
  // (ui-gate round 5, finding 4: no "it").
  assert.ok(!/Auto Schedule/.test(w.overtimeInfo) && w.overtimeAuto === 'Auto Schedule plans no overtime past this either.');
  for (const name of Object.values(LANGUAGE_FILES)) assert.ok(!languageWords(name).overtimeAuto.includes('\n'), `${name} overtimeAuto is one paragraph`);
  assert.match(w.polHoursInfo, /\nWarn: work that runs past the end of the working day by up to the minutes in “Overtime up to”, or leaves no room for the break, is saved with a warning\. For work that starts earlier or runs longer, the board asks you to confirm with “Assign anyway”\.\n/);
  // Auto Schedule's name leads its paragraph unquoted, in every language.
  for (const [name, title] of [['german', 'Automatisch planen'], ['dutch', 'Automatisch plannen']]) {
    const words = languageWords(name);
    for (const rule of ['Skill', 'Hours', 'Availability']) assert.ok(words['pol' + rule + 'Auto'].startsWith(title + ':'), `${name} ${rule}`);
  }
  // Working hours at Warn: no tooltip names midnight any more; each names the setting by its label.
  for (const name of Object.values(LANGUAGE_FILES)) {
    const words = languageWords(name);
    for (const key of ['polHoursInfo', 'polHoursAuto']) assert.ok(words[key].includes(words.overtime), `${name} ${key} names ${words.overtime}`);
  }
});

// The section "Auto Schedule plan" (brief S18, the states table): each answer of its one read in its words, with
// Chrona's own numbers, and the buttons the state offers. Nothing is counted or allowed here.
test('the Auto Schedule plan section words each state of the read', () => {
  const now = Date.parse('2026-11-21T10:00:00Z');
  const sayDate = (instant) => '<' + instant.slice(0, 10) + '>';
  const format = (value) => new Intl.NumberFormat('en-US').format(value);
  const allowance = (more) => ({ free: 5, portalUrl: 'https://portal.chrona365.com/', resourcesThisMonth: 4, resourcesWithRequest: 4, state: 'free', trialUsed: false, ...more });
  const table = planLogic.planTableOf('Technicians', 1033, 'en-GB', w);
  const said = (answer, named = table) => plain(planLogic.planSaid(answer, now, w, sayDate, format, named));
  const plan = (more) => ({ allowance: allowance(more), canConnect: true, connected: true, kind: 'plan' });
  assert.deepEqual(said({ canConnect: true, connected: false, kind: 'plan' }), { actions: { connect: true }, kind: 'notConnected', text: 'Not connected. Connect to use Auto Schedule: it’s free for up to 5 resources a month.' });
  // Connect only for a user who may connect; anyone else is told who can.
  assert.deepEqual(said({ canConnect: false, connected: false, kind: 'plan' }), { actions: {}, kind: 'notConnected', note: 'Ask an administrator to connect Chrona.', text: 'Not connected. Connect to use Auto Schedule: it’s free for up to 5 resources a month.' });
  assert.deepEqual(said(plan({})), { actions: { billing: true }, kind: 'free', text: 'Free plan: 4 of 5 technicians scheduled this month.' });
  // With no active setup to name the resources, the plain word: the count is the account's.
  assert.equal(said(plan({}), planLogic.planTableOf(undefined, 1033, 'en-GB', w)).text, 'Free plan: 4 of 5 resources scheduled this month.');
  // German keeps the table's capital inside a sentence, as the board does.
  assert.deepEqual(plain(planLogic.planTableOf('Techniker', 1031, 'de-DE', w)), { Table: 'Techniker', table: 'Techniker' });
  assert.deepEqual(plain(planLogic.planTableOf(undefined, 1033, 'en-GB', w)), { Table: 'Resources', table: 'resources' });
  assert.deepEqual(said(plan({ resourcesThisMonth: 8, resourcesWithRequest: 8, state: 'over_free' })), {
    actions: { subscribe: true, trial: true },
    kind: 'overFree',
    text: 'Free plan: 8 of 5 technicians scheduled this month. Above 5, Auto Schedule needs a free trial or a subscription.',
  });
  // A trial once used is not offered again: the sentence asks for a subscription alone, as its one button does.
  assert.deepEqual(said(plan({ resourcesThisMonth: 8, state: 'over_free', trialUsed: true })), {
    actions: { subscribe: true },
    kind: 'overFree',
    text: 'Free plan: 8 of 5 technicians scheduled this month. Above 5, Auto Schedule needs a subscription.',
  });
  assert.deepEqual(said(plan({ state: 'trial', trialEndsAt: '2026-12-05T00:00:00Z', trialUsed: true })), { actions: { subscribe: true }, kind: 'trial', text: 'Free trial until <2026-12-05>. No limit on technicians.' });
  assert.equal(planLogic.planSaid(plan({ state: 'trial', trialEndsAt: '2026-12-05T00:00:00Z', trialUsed: true }), now, w, () => undefined, format, table), undefined, 'a trial is never said without its end');
  assert.deepEqual(said(plan({ resourcesThisMonth: 1200, state: 'paid' })), { actions: { billing: true }, kind: 'paid', text: 'Subscribed. Technicians scheduled this month: 1,200.' });
  // One reads right too: the count follows its label.
  assert.equal(said(plan({ resourcesThisMonth: 1, state: 'paid' })).text, 'Subscribed. Technicians scheduled this month: 1.');
  // The trial has ended: said first, and Subscribe alone.
  assert.deepEqual(said(plan({ trialEndsAt: '2026-11-01T00:00:00Z', trialUsed: true })), { actions: { subscribe: true }, kind: 'free', text: 'Your free trial has ended. Free plan: 4 of 5 technicians scheduled this month.' });
  // Trial ended and above the free resources: nothing offers the trial again, in words or buttons.
  assert.deepEqual(said(plan({ resourcesThisMonth: 9, state: 'over_free', trialEndsAt: '2026-11-01T00:00:00Z', trialUsed: true })), {
    actions: { subscribe: true },
    kind: 'overFree',
    text: 'Your free trial has ended. Free plan: 9 of 5 technicians scheduled this month. Above 5, Auto Schedule needs a subscription.',
  });
  // Chrona's refusal: a payment that didn't go through has words and Plan and billing; any other is the failed read.
  assert.deepEqual(said({ kind: 'refused', message: 'x', payment: true }), { actions: { billing: true }, kind: 'payment', text: 'Auto Schedule is paused because Chrona’s last payment didn’t go through.' });
  assert.equal(planLogic.planSaid({ kind: 'refused', message: 'x', payment: false }, now, w, sayDate, format, table), undefined);
  // Connected with no month is no plan to word.
  assert.equal(planLogic.planSaid({ canConnect: true, connected: true, kind: 'plan' }, now, w, sayDate, format, table), undefined);
  // Each wait has its timeout.
  assert.equal(planLogic.PLAN_WAIT_MS, 130000);
});

test('the create state lists every value the create writes, in four groups, in Scheduler settings’ words', () => {
  const groups = plain(logic.startingSummary(w, '8:00am to 5:00pm'));
  // Board, Planning window, Rules and Auto Schedule plan (Matt 2026-11-24: "yes add the fourth group").
  assert.deepEqual(groups.map((group) => [group.key, group.title]), [['board', w.secBoard], ['planning', w.secPlanning], ['rules', w.secRules], ['plan', w.secAutoConfig]]);
  // Every column createRow writes is shown, but the name and the time zone, which are asked, and the product: a new
  // column of the create fails here until the summary shows it.
  const shown = new Set(['name', 'timeZone', ...groups.flatMap((group) => group.rows.flatMap((row) => row.fields))].map((field) => logic.COLUMNS[field]));
  const written = Object.keys(logic.createRow('Field service', 'Europe/Berlin')).filter((column) => column !== logic.PRODUCT_COLUMN);
  assert.deepEqual([...shown].sort(), written.sort());
  const value = Object.fromEntries(groups.flatMap((group) => group.rows.map((row) => [row.key, `${row.term}: ${row.value}`])));
  assert.deepEqual(value, {
    layout: 'Layout: Timeline',
    colorBy: 'Colour by: None',
    workingHours: 'Working hours: 8:00am to 5:00pm',
    slotMinutes: 'Slot length: 30 minutes',
    showWeekends: 'Show weekends: Shown',
    timeFormat: 'Time format: Each user’s Power Apps format',
    anchor: 'Starts from: Start of today',
    offsetDays: 'Plus days: 0',
    days: 'Days ahead: 7',
    skill: 'Missing skill: Don’t allow',
    hours: 'Outside working hours: Don’t allow',
    availability: 'Not available: Don’t allow',
    overtime: 'Overtime up to: 240 minutes',
    overtimeUse: 'Auto Schedule uses overtime: Only when work would otherwise stay unassigned',
    travelFit: 'Travel doesn’t fit: Warn',
    shortens: 'Auto Schedule shortens: Travel time',
    waiting: 'Minimize waiting time: Off',
    canWait: 'Work that can wait: Plan it where there’s room',
  });
});

test('a new scheduler: one create with every setting, the starting values valid by themselves, and only the name and the time zone to give', () => {
  const zones = ['Europe/Berlin', 'Australia/Perth'];
  // The starting values (the one home: STARTING) are what a create writes; Matt's planning window: start of today,
  // no days added (2026-11-24: "start today I change my ruling"), 7 days (2026-11-17).
  assert.deepEqual(plain(logic.createRow('  Field service  ', 'Europe/Berlin')), {
    chr_product: 1,
    chr_name: 'Field service',
    chr_timezone: 'Europe/Berlin',
    chr_boardlayout: 1,
    chr_boardcolorby: 1,
    chr_boardworkingstart: 480,
    chr_boardworkingend: 1020,
    chr_boardshowweekends: true,
    chr_boardslotminutes: 30,
    chr_timeformat: 1,
    chr_planningwindowanchor: 1,
    chr_planningwindowoffsetdays: 0,
    chr_planningwindowdays: 7,
    chr_skillmismatchpolicy: 3,
    chr_workinghourspolicy: 3,
    chr_availabilitypolicy: 3,
    chr_overtimelimitminutes: 240,
    chr_autoscheduleovertime: 1,
    chr_travelfitpolicy: 2,
    chr_autoscheduleshortens: 1,
    chr_minimizewaitingtime: false,
    chr_autoschedulecanwait: 1,
  });
  // Every column Scheduler settings reads is in the create, so the new row opens with nothing to set.
  const row = logic.createRow('Field service', 'Europe/Berlin');
  for (const column of logic.SELECT) assert.ok(column in row, column);
  const opened = logic.settingsOf(row);
  assert.deepEqual(plain(logic.problemsOf(opened, { colorFields: [], runs: true, travel: true, zones })), {}, 'a created scheduler has nothing to fix, with travel and runs too');
  assert.equal(logic.isDirty(opened, opened), false, 'and opens with no unsaved change');
  // The create asks for the name and the time zone, and nothing else.
  assert.deepEqual(plain(logic.createProblems('', '', zones)), { name: 'nameRequired', timeZone: 'timeZoneRequired' });
  assert.deepEqual(plain(logic.createProblems('   ', 'Europe/Berlin', zones)), { name: 'nameRequired' });
  assert.deepEqual(plain(logic.createProblems('Field service', 'Mars/Olympus', zones)), { timeZone: 'timeZoneUnknown' });
  assert.deepEqual(plain(logic.createProblems('Field service', 'Australia/Perth', zones)), {});
  // A scheduler made elsewhere without them keeps today's behaviour: each lacking setting is to set, nothing is filled in.
  const bare = { ...plain(row) };
  for (const column of ['chr_boardlayout', 'chr_boardcolorby', 'chr_boardworkingstart', 'chr_boardworkingend', 'chr_boardslotminutes', 'chr_planningwindowanchor', 'chr_planningwindowoffsetdays', 'chr_planningwindowdays']) bare[column] = null;
  assert.deepEqual(Object.keys(logic.problemsOf(logic.settingsOf(bare), { colorFields: [], zones })).sort(), ['colorBy', 'days', 'layout', 'offsetDays', 'slotMinutes', 'workingEnd', 'workingStart', 'anchor'].sort());
  assert.equal(logic.CREATE_WAIT_MS, 30000);
  // The words say the timeout the wait has.
  assert.match(w.createTimedOut, /30 seconds/);
});

test('required messages after a touch: a setting that is simply empty is held back, a wrong one never', () => {
  // Matt 2026-11-25: "yes show them only after touch". What can be saved, the bar's note and the sections' marks
  // read the whole list (problemsOf); only what a field shows reads shownProblems.
  const facts = { colorFields: null, zones: ['Europe/Berlin'] };
  const empty = settings({ name: '  ', timeZone: '', layout: null, days: '', availability: null });
  const found = logic.problemsOf(empty, facts);
  assert.deepEqual(plain(logic.missingOf(empty, found)).sort(), ['availability', 'days', 'layout', 'name', 'timeZone']);
  const nothing = () => false;
  assert.deepEqual(plain(logic.shownProblems(found, logic.missingOf(empty, found), nothing)), {}, 'untouched, a missing setting shows nothing');
  assert.equal(plain(logic.barOf(true, found, 'idle')).note, 'fixToSave', 'the bar still says why Save is off');
  assert.deepEqual(plain(logic.sectionsToFix(found)), ['general', 'board', 'planning', 'rules'], 'the sections keep their marks');
  // A touch shows that field; a try shows all.
  assert.deepEqual(plain(logic.shownProblems(found, logic.missingOf(empty, found), (field) => field === 'name')), { name: 'nameRequired' });
  assert.deepEqual(plain(logic.shownProblems(found, logic.missingOf(empty, found), () => true)), plain(found));
  // Scheduler settings marks a setting the saved row itself lacks from the start (the board sent the planner here
  // for it): the page passes those as shown. Emptied in the form, a setting was touched by that.
  const rowLacks = logic.missingOf(empty, found);
  assert.deepEqual(plain(logic.shownProblems(found, logic.missingOf(empty, found), (field) => rowLacks.indexOf(field) >= 0)), plain(found));
  // A value that is wrong is no missing value: it shows at once.
  const wrong = settings({ timeZone: 'Mars/Olympus', workingStart: 600, workingEnd: 540, days: '99', availability: logic.POLICIES.warn, layout: 9 });
  const wrongFound = logic.problemsOf(wrong, facts);
  assert.deepEqual(plain(logic.missingOf(wrong, wrongFound)), []);
  assert.deepEqual(plain(logic.shownProblems(wrongFound, [], nothing)), plain(wrongFound));
  assert.equal(wrongFound.timeZone, 'timeZoneUnknown');
  // The New scheduler panel: both fields are missing as it opens.
  const create = logic.createProblems('', '', ['Europe/Berlin']);
  assert.deepEqual(plain(create), { name: 'nameRequired', timeZone: 'timeZoneRequired' });
  assert.deepEqual(plain(logic.missingOf(logic.startingSettings('', ''), create)), ['name', 'timeZone']);
});
