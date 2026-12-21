import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import test from 'node:test';


// The setup page's shell (Chrona Data Wrangler, slice S3a; Docs/shared/chrona-data-wrangler/setup-pages.md sections
// 3 and 4): the one draft, the steps' states, the heading's badges, the footer (its status, which button is enabled
// when, the reason tied to a disabled one), what a failed call is, and how long a toast stays. The test runs the
// modules' own declarations by name, without their screen code. The tab keys are Fluent's TabList's own; the bench
// spec setupShell.spec.ts presses them.
const require = createRequire(import.meta.url);
const ts = require('typescript');
/** The package's modules, in the order a later one builds on an earlier one. */
const MODULES = ['setupWords', 'setupLogic', 'setupShell', 'setupConnect', 'setupPicker', 'setupFilter', 'setupModifiers', 'setupAvailability', 'setupSkills', 'setupPreferences', 'setupTerritories', 'setupTableStep', 'setupReview', 'setupPage'];
const sources = MODULES.map((name) => ts.createSourceFile(name + '.tsx', readFileSync(new URL('../src/' + name + '.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));

const NAMES = ['ENGLISH', 'TAGS', 'fill', 'STEPS', 'TOAST_MS', 'STACK_WIDTH', 'ONE_COLUMN_WIDTH', 'layoutAt', 'SMALL_TABS_WIDTH', 'tabSizeAt', 'BLANK', 'canonical', 'sameConfig', 'copyOf', 'modelOf', 'configNow', 'isDirty', 'edited', 'withoutChanges', 'withoutDraft', 'draftDoc', 'connectPicked', 'connectKind', 'stepState', 'tableStepState', 'healthOf', 'stateWord', 'stepLabels', 'badgesOf', 'footerOf', 'failureOf', 'isRefusal', 'toastTimeout',
  // Connect (slice S3b; setup-pages.md section 6).
  'PLACE_RESOURCE', 'PLACE_WORK', 'NO_LIST', 'checkRuns', 'checkAnswered', 'checkFailed', 'NO_CHECK', 'tableOf', 'tableLabel', 'namesOf', 'parameterOf', 'PROBLEM_WORDS', 'codeKnown', 'wordsFor', 'refusalOf', 'resourceOptions', 'workOptions', 'workFits', 'filterOptions', 'setField', 'pickResource', 'pickWork', 'clearWork',
  'MODES', 'PLACE_MODE', 'PLACE_TRIP', 'TRIP_MIN_MINUTES', 'TRIP_MAX_MINUTES', 'TRIP_DIGITS', 'modesOffered', 'plansTravel', 'OVERHEAD_START_MINUTES', 'travelOf', 'putTravel', 'travelOn', 'tripShown', 'tripText', 'tripUnit', 'typedTrip', 'tripWrong', 'setTrip', 'setTripUnit', 'dropWrongTrip', 'setTravel', 'setMode', 'COMMUTE_PARTS', 'commuteOf', 'commuteText', 'typedCommute', 'commuteWrong', 'commuteError', 'commuteHintText', 'setCommute', 'dropWrongCommute', 'COMMUTE_START', 'COMMUTE_MAX_MINUTES', 'COMMUTE_DIGITS', 'PLACE_COMMUTE_START', 'PLACE_COMMUTE_END',
  // Travel time adjustment under Plan travel (travel sources design, The factor).
  'PLACE_ADJUSTMENT', 'ADJUSTMENT_MIN', 'ADJUSTMENT_MAX', 'ADJUSTMENT_DECIMALS', 'ADJUSTMENT_START', 'decimalMark', 'adjustmentOf', 'adjustmentText', 'typedAdjustment', 'adjustmentValue', 'adjustmentWrong', 'adjustmentError', 'setAdjustment', 'dropWrongAdjustment', 'EXAMPLE_TRIP_MINUTES', 'adjustedWhole', 'adjustmentExample', 'adjustmentHintText',
  'problemsAt', 'problemText', 'checkOf', 'recordsLine', 'recordsFailText', 'deniedText', 'notReadText', 'failureShows', 'connectFailure', 'connectOf',
  // The two table steps, the Fields table, the picker and a fixed value (slice S5a; setup-pages.md sections 3, 5, 7.2 and 8.2).
  'wordKey', 'NO_FIELDS', 'MAX_STEPS', 'SIDE_KEY', 'USED_BY', 'DATE_LOCALES', 'END_LOCATION', 'PLACE_END_LOCATION', 'modeOf', 'sectionsOf', 'railMove', 'endLocationOf', 'fieldsShown', 'fieldGroups', 'fieldInfoKey', 'placeOf', 'valueOf', 'putValue', 'pickColumn', 'pickNotUsed', 'fixedType', 'pickFixed', 'setFixed', 'setEndIncluded', 'setEndLocation', 'fieldsSummary', 'fieldsKey',
  'FIXED_DIGITS', 'LENGTH_DIGITS', 'isCoordinate', 'typedFixed', 'fixedOf', 'fixedText', 'columnValueType', 'modesReadable', 'columnRefusal', 'columnFit', 'tooShortText', 'columnsUsed', 'rowsEntry', 'trailStep', 'relationOf', 'tablesOnTrail', 'stepsOf', 'rowsOf', 'columnOf', 'trailOf', 'pathOf', 'pathLabels', 'tablesOfPath', 'samePath', 'typeWord', 'columnOption', 'listedMore', 'GROUP_SHOWN', 'shownGroups', 'levelOf', 'searchOf', 'levelFound', 'noneFound', 'firstUsable',
  'isRecordList', 'isShown', 'fieldsAnswerOf', 'fieldProblems', 'modifierStep', 'sampleValue', 'rowState', 'rowMark', 'markWord', 'fieldsState', 'firstWrong', 'countsText', 'namesLine', 'shownText', 'FIELD_WORDS', 'MODIFIER_CODES', 'RECORD_WORDS', 'TYPE_WORDS', 'HINT_WORDS', 'fieldCodeKnown', 'fieldProblemText', 'recordProblemText', 'warningText', 'tableFailText',
  // The modifiers dialog (slice S5b; setup-pages.md section 9).
  'MOD_GROUPS', 'MOD_NAMES', 'MOD_SETTINGS', 'SEPARATORS', 'SEP_WORDS', 'SEP_SHORT', 'SETTING_DIGITS', 'IFEMPTY_COLUMN_TYPES', 'modKey', 'modSettings', 'modName', 'newModifier', 'changeModifier', 'withSetting', 'typedSetting', 'wholeOf', 'separatorChoice', 'modifiersForDraft', 'setModifiers', 'kindsOf', 'chainOf', 'sampleSteps', 'typeWords', 'modifierMenu', 'searchMenu', 'unitWord', 'fixedShown', 'modSummary',
  'SETTING_WORDS', 'MODIFIER_WORDS', 'modifierProblemText', 'problemSetting', 'chainBlocks', 'doneNote', 'finalTypeText', 'matchText', 'matchFrom', 'withMatch', 'dotted',
  // The filter editor of the two Which sections (slice S6b; setup-pages.md sections 7.1, 8.1 and 10).
  'NO_WHICH', 'OPERATOR_WORDS', 'VALUE_KINDS', 'TAKES', 'NUMBER_DIGITS', 'NUMBER_DECIMALS', 'CHECKS_SHOWN', 'filterPlace', 'filterOf', 'putFilter', 'isMatching', 'filterItems', 'groupLines', 'withUse', 'withJoin', 'addLine', 'addGroup', 'removeLine', 'deleteGroup', 'ungroup', 'lineOf', 'withLine', 'linesOf', 'linePlace', 'conditionKey',
  'withColumn', 'takesOf', 'withOperator', 'withValue', 'withValues', 'toggledValue', 'picksValue', 'lineNeed', 'lineProblems', 'problemPart', 'typedNumber', 'groupedNumber', 'schemeOf', 'optionText', 'optionFixed', 'conditionOf', 'whichAnswerOf', 'whichKey', 'whichState', 'whichSummary', 'whichWrong', 'FILTER_WORDS', 'FILTER_REFUSALS', 'filterCodeKnown', 'filterRefusal', 'filterProblemText',
  // Review and Activate (slice S7b; setup-pages.md sections 3 and 11).
  'NO_WHOLE', 'NO_FILTER', 'MODE_WORDS', 'RECORD_STATUSES', 'LIST_COUNT', 'setupProblemsReadable', 'reviewAnswerOf', 'causesReadable', 'recordPageOf', 'recordDetailOf', 'listRequest', 'lineValuesReadable', 'LIST_NARROW_WIDTH', 'LIST_COLUMN_FIELDS', 'LIST_COLUMN_WORDS', 'listColumns', 'LINE_DASH', 'lineCell', 'attentionOf', 'NOBODY_HOLDS', 'wholeHealth', 'placeTarget', 'placeLabel', 'setupProblemText', 'causeText', 'sinceText', 'reviewLine',
  'pathSaid', 'modSaid', 'valueSaid', 'filterSaid', 'sourceSaid', 'saidText', 'saidMissing', 'changeLabel', 'faultOf', 'activationRefusal', 'activatedOf', 'activatedModel', 'placeStillWrong',
  // Needs repair (slice S7c; setup-pages.md sections 3, 4 and 11).
  'repairBar', 'repairMoreText', 'draftStarted',
  // Availability (slice S8b; setup-pages.md section 7.3).
  'NO_AVAILABILITY', 'NO_SOURCES', 'WEEKDAYS', 'PLACE_HOURS', 'PLACE_SOURCES', 'MEANINGS', 'DAY_RESULTS', 'DAY_REASONS', 'hoursOf', 'sourcesOf', 'putHours', 'putSources', 'startingHours', 'hoursStated', 'startHours', 'setHoursOn', 'setHoursDay', 'setHoursTime', 'setBreakOn', 'setBreakTime', 'breakOf', 'putBreak', 'breakText',
  'PAGE_CLOCK', 'clockText', 'clockRange', 'halfHours', 'startTimes', 'endTimes', 'breakStartTimes', 'dayNames', 'daysText', 'hoursText', 'availabilitySummary', 'sourcePlace', 'sourceAt', 'changeSource', 'addSource', 'removeSource', 'restoreSource', 'setSourceRows', 'setSourceFilter', 'withSourceValue', 'sourceValue',
  'pickSourceColumn', 'pickSourceFixed', 'setSourceFixed', 'setSourceModifiers', 'setSourceEndIncluded', 'setSourceMeans', 'setDecider', 'setDeciderMatches', 'withDeciderMatch', 'sourceTableText', 'sourceTableOf', 'withPicked', 'withSourcesPage', 'sourceRefusal', 'sourceTablesOf',
  'availabilityKey', 'availabilityAnswerOf', 'availabilityState', 'availabilityWrong', 'sourceState', 'sourceProblems', 'AVAILABILITY_WORDS', 'SOURCE_TABLE_WORDS', 'AVAILABILITY_RECORD_WORDS', 'availabilityCodeKnown', 'availabilityProblemText', 'availabilityRecordText',
  'dayText', 'daysRange', 'dayResultText', 'dayReasonText', 'sourceSampleText', 'meansText', 'matchFixOf',
  // The break's choice Fixed or Flexible (brief S21, part S21.3; setup-pages.md section 7.3).
  'BREAK_REASONS', 'PLACE_BREAK', 'BREAK_FIXED', 'BREAK_FLOATING', 'FIXED_BREAK_START', 'FLEXIBLE_BREAK_START', 'BREAK_DIGITS', 'breakFlexible', 'listedTimes', 'timesLeftOut', 'setBreakKind', 'rowsTwice', 'seekBreakHours', 'breakRoom', 'breakMovedText', 'seekHoursTime', 'hoursMovedText', 'BREAK_EARLIEST_MOST', 'breakLengthText', 'typedBreakLength', 'setBreakMinutes', 'clockMinutes', 'breakProblems', 'breakPart', 'breakFieldLabel', 'breakWrong', 'breakLength', 'breakLine', 'BREAK_LIVE_CODES', 'BREAK_HOURS', 'BREAK_HOURS_MOST', 'setBreakHours', 'halfHourSteps', 'breakEarliestHours', 'breakLatestEndHours', 'breakMinShiftHours', 'hoursNumber', 'breakHoursText', 'fixedBreakStartTimes', 'fixedBreakEnd', 'fixedBreakEndText',
  // Skills and Required skills (slice S9b; setup-pages.md sections 7.4 and 8.4).
  'NO_SKILLS', 'SKILL_STEP', 'SKILL_SECTION', 'SKILL_PLACE', 'SKILL_SCOPE', 'VALIDITY_KINDS', 'skillSourcesOf', 'putSkillSources', 'skillSourcePlace', 'skillAt', 'skillPartAt', 'partRows', 'skillRows', 'rowsTable', 'changeSkillSource', 'withParts', 'addSkillSource', 'removeSkillSource', 'restoreSkillSource',
  'pickSkillColumn', 'pickSkillFixed', 'setSkillFixed', 'setSkillModifiers', 'addSkillPart', 'removeSkillPart', 'moveSkillPart', 'setSkillFilter', 'skillDated', 'setSkillDate', 'setSkillEmptyDate', 'skillsKey', 'skillsAnswerOf', 'skillsState', 'skillsWrong', 'skillSourceProblems', 'skillUnset', 'skillsSummary', 'skillTitle', 'skillPartName', 'skillTablesWanted', 'travelSaid',
  'skillDay', 'validityText', 'SKILL_WORDS', 'SKILL_RECORD_WORDS', 'SKILL_REFUSALS', 'skillCodeKnown', 'skillProblemText', 'skillRecordText', 'skillRefusal', 'skillSaid', 'refusedNote',
  // The work's preferences (slice S10; setup-pages.md section 8.3).
  'NO_PREFERENCES', 'PLACE_PREFERENCES', 'PREFERENCE_MEANINGS', 'PREFERENCE_STATES', 'MEANING_WORDS', 'preferencesOf', 'putPreferences', 'preferencePlace', 'preferenceAt', 'preferenceRows', 'changePreference', 'addPreference', 'removePreference', 'restorePreference', 'pickPreferenceLookup', 'setPreferenceMeaning', 'setPreferenceFilter',
  'preferencesKey', 'assignmentColumn', 'preferenceResultReadable', 'preferencesAnswerOf', 'preferencesState', 'preferencesWrong', 'preferenceProblems', 'preferenceUnset', 'preferencesSummary', 'meaningWord', 'preferenceTitle', 'preferenceHeading', 'PREFERENCE_WORDS', 'PREFERENCE_REFUSALS', 'preferenceCodeKnown', 'preferenceProblemText', 'preferenceRefusal', 'preferenceSaid',
  // Territories on both table steps, and a planning mode that is checked and activated (slice S10b; setup-pages.md sections 7.5, 8.5 and 11).
  'modePlans', 'NO_TERRITORIES', 'PLACE_TERRITORIES', 'PLACE_NO_WORKS_IN', 'PLACE_WORK_TERRITORY', 'PLACE_NO_TERRITORY', 'TERRITORY_SCOPE', 'TERRITORY_SECTION', 'TERRITORY_MEANINGS', 'TERRITORY_STATES', 'TERRITORY_MEANING_WORDS', 'TERRITORY_CHOICE_WORDS',
  'territoryCardsOf', 'noWorksInOf', 'noWorksInAsked', 'putTerritoryCards', 'territoryPlace', 'territoryAt', 'territoryRows', 'changeTerritoryCard', 'addTerritoryCard', 'removeTerritoryCard', 'restoreTerritoryCard', 'pickTerritoryColumn', 'setTerritoryModifiers', 'setTerritoryMeaning', 'setTerritoryFilter', 'setNoWorksIn',
  'workTerritoryOf', 'noTerritoryOf', 'putWorkTerritory', 'pickWorkTerritory', 'pickWorkTerritoryNotUsed', 'setWorkTerritoryModifiers', 'setNoTerritory', 'territoriesSet', 'territoryOtherNone', 'territoriesKey', 'territoryNamesReadable', 'territoryResultReadable', 'territoriesAnswerOf',
  'territoriesState', 'territoriesWrong', 'territoryCardProblems', 'territoryUnset', 'territoriesSummary', 'territoryMeaningWord', 'territoryTitle', 'territoryChoiceWord', 'TERRITORY_WORDS', 'TERRITORY_RECORD_WORDS', 'TERRITORY_REFUSALS', 'territoryCodeKnown', 'territoryOther', 'territoryProblemText', 'territoryRecordText', 'territoryGroups', 'territoryRefusal', 'territorySaid',
  // Required messages after a touch (Matt 2026-11-25; setup-pages.md section 5.3).
  'UNTOUCHED', 'touchedField', 'triedPages', 'revealShows', 'connectMissing', 'withoutMissing',
  // A read ends at its timeout (related-table-picker-freeze brief).
  'DESCRIBE', 'ASK_TIMEOUT_MS', 'ask', 'callAction', 'answerOf',
];
function declarations() {
  const found = new Map();
  // A module's top-level declaration, without its export.
  for (const source of sources) {
    for (const node of source.statements) {
      if (ts.isVariableStatement(node)) {
        for (const d of node.declarationList.declarations) if (NAMES.includes(d.name.getText(source))) found.set(d.name.getText(source), `const ${d.name.getText(source)} = ${d.initializer.getText(source)};`);
      }
      if (ts.isFunctionDeclaration(node) && NAMES.includes(node.name?.getText(source))) found.set(node.name.getText(source), node.getText(source).replace(/^export\s+/, ''));
    }
  }
  for (const name of NAMES) assert.ok(found.has(name), `${name} exists in the package's modules`);
  const body = NAMES.map((name) => found.get(name)).join('\n') + `\nglobalThis.page = { ${NAMES.join(', ')} };`;
  const compiled = ts.transpileModule(body, { compilerOptions: { target: ts.ScriptTarget.ES2020 } }).outputText;
  const context = vm.createContext({ Error, JSON, Object, Array, String, RegExp, Number, Intl, parseInt, Date, isNaN, setTimeout, clearTimeout });
  vm.runInContext(compiled, context);
  return context.page;
}
const page = declarations();
// The page writes every time in its clock, which the mount sets (DataWrangler, clock): a 24-hour one here, as the board's
// formatClock writes it; the clock's own test switches it.
const twentyFour = { format: '24', text: (hours, minutes) => String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0') };
page.PAGE_CLOCK.now = twentyFour;
// The page's words: English is in the modules (ENGLISH); each other language is one file under languages/, which no
// module imports. The control's build makes its resx files from these files (pcf/ChronaSchedulerSettings/scripts/strings.mjs).
const LANGUAGE_FILES = { de: 'german', fr: 'french', es: 'spanish', pt: 'portuguese', nl: 'dutch', it: 'italian', 'pt-br': 'brazilianPortuguese' };
function languageWords(name) {
  const url = new URL('../languages/' + name + 'Words.ts', import.meta.url);
  const source = ts.createSourceFile(name + 'Words.ts', readFileSync(url, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  for (const node of source.statements) {
    if (!ts.isVariableStatement(node)) continue;
    for (const d of node.declarationList.declarations) if (d.name.getText(source) === name + 'Words') return vm.runInNewContext('(' + d.initializer.getText(source) + ')');
  }
  throw new Error(name + 'Words.ts holds no ' + name + 'Words');
}
page.WORDS = { en: page.ENGLISH, ...Object.fromEntries(Object.entries(LANGUAGE_FILES).map(([lang, name]) => [lang, languageWords(name)])) };
const plain = (value) => JSON.parse(JSON.stringify(value));
const w = page.WORDS.en;

const CONNECTED = { schemaVersion: 1, resourceTable: 'fsdemo_technician', workTable: 'fsdemo_workorder', mode: 'none' };
const FIXED = { ...CONNECTED, mode: 'fixedDate' };
const none = () => page.modelOf({ schedulerName: 'Service visits', state: 'none' });
const firstDraft = () => page.modelOf({ schedulerName: 'Service visits', state: 'draft', draft: { config: CONNECTED }, draftRevision: 'r1' });
const active = () => page.modelOf({ schedulerName: 'Service visits', state: 'active', active: CONNECTED, revision: 'a1' });
const activeWithDraft = () => page.modelOf({ schedulerName: 'Service visits', state: 'active', active: CONNECTED, revision: 'a1', draft: { config: FIXED, baseRevision: 'a1' }, draftRevision: 'r2' });
const NOT_READ = { read: 'idle', kind: 'set', sentence: '', failure: null };
const DONE = { read: 'done', kind: 'done', sentence: '', failure: null };
const labels = page.stepLabels({ resources: 'Technicians', work: 'Work orders' }, w);
const footer = (step, model, connect = DONE, options = {}) => plain(page.footerOf(step, model, connect, options.picked ?? page.connectPicked(page.configNow(model)), options.wrong ?? null, options.busy ?? false, options.labels ?? labels, w, options.review ?? null, options.checking ?? false, options.unchecked ?? false));

test('every language carries every string, with its placeholders, and the package holds the page’s parts', () => {
  const keys = Object.keys(w).sort();
  assert.deepEqual(Object.keys(page.WORDS).sort(), ['de', 'en', 'es', 'fr', 'it', 'nl', 'pt', 'pt-br']);
  // One file a language, and a Dataverse language id for each.
  assert.deepEqual(readdirSync(new URL('../languages/', import.meta.url)).sort(), Object.values(LANGUAGE_FILES).map((name) => name + 'Words.ts').sort());
  assert.deepEqual(Object.values(plain(page.TAGS)).sort(), Object.keys(page.WORDS).sort());
  // The modules hold English only: none imports a language file, so the control's bundle carries one language.
  for (const name of readdirSync(new URL('../src/', import.meta.url))) assert.ok(!/from '[^']*languages[^']*'/.test(readFileSync(new URL('../src/' + name, import.meta.url), 'utf8')), name + ' imports no language file');
  // A language may name a thing once where English names it twice: the set of placeholders is what must match.
  const holes = (value) => [...new Set(value.match(/\{\w+\}/g) || [])].sort();
  // Where a language says it without the name English uses (localization review of S8): German "alle Datensätze", and "se trabaja" for "{resources} work".
  const unnamed = { 'de.avEverySub': ['{resource}'], 'de.avSumEvery': ['{resource}'], 'es.avHoursInfo': ['{resources}'], 'pt.avHoursInfo': ['{resources}'], 'pt-br.avHoursInfo': ['{resources}'], 'it.avHoursInfo': ['{resources}'] };
  for (const [lang, words] of Object.entries(page.WORDS)) {
    assert.deepEqual(Object.keys(words).sort(), keys, `${lang} has every string`);
    for (const key of keys) {
      assert.ok(words[key].trim().length > 0, `${lang}.${key} is not empty`);
      assert.deepEqual(holes(words[key]), holes(w[key]).filter((hole) => !(unnamed[`${lang}.${key}`] || []).includes(hole)), `${lang}.${key} keeps its placeholders`);
    }
  }
  // The product's name is the same words in every language.
  for (const [lang, words] of Object.entries(page.WORDS)) assert.equal(words.product, 'Chrona Data Wrangler', lang);
  // English is the prototype's wording.
  assert.equal(w.pickBoth, 'Pick both tables and a planning mode to go on.');
  assert.equal(w.draftSavedUnused, 'Draft saved. It isn’t used until you activate it.');
  assert.equal(w.rvReady, 'Ready to activate. Every record is ready.');
  assert.equal(w.notBuilt, undefined, 'the reason Activate was off before its slice is gone');
  // The page's parts are the package's modules: every one of them is read here, and the package holds no other part.
  assert.deepEqual(readdirSync(new URL('../src/', import.meta.url)).filter((name) => /^setup\w+\.tsx$/.test(name)).sort(), MODULES.map((name) => name + '.tsx').sort());
  // The package names no Workforce code: scripts/check-public-source.mjs scans the whole package for it (its words may
  // name the product: a Workforce scheduler's setup is there, and the page says so).
});

test('the draft: nothing saved is a blank first draft; an edit of an active setup starts a draft, and one that undoes itself goes away', () => {
  const first = none();
  assert.deepEqual(plain(first.draft), { schemaVersion: 1 });
  assert.equal(page.isDirty(first), false);
  const changed = page.edited(first, (config) => { config.mode = 'none'; });
  assert.equal(page.isDirty(changed), true);
  assert.deepEqual(plain(page.draftDoc(changed)), { config: { schemaVersion: 1, mode: 'none' } }, 'a first draft states no base revision');
  assert.deepEqual(plain(page.withoutChanges(changed).draft), { schemaVersion: 1 });

  const saved = firstDraft();
  assert.equal(page.isDirty(saved), false);
  assert.equal(saved.savedRevision, 'r1');
  const edited = page.edited(saved, (config) => { config.mode = 'fixedDate'; });
  assert.equal(page.isDirty(edited), true);
  assert.deepEqual(plain(page.withoutChanges(edited).draft), CONNECTED, 'Discard changes goes back to the saved draft');
  // Key order does not make a change.
  assert.equal(page.sameConfig({ mode: 'none', schemaVersion: 1 }, { schemaVersion: 1, mode: 'none' }), true);

  const live = active();
  assert.equal(live.draft, null, 'an active setup with no draft has none');
  assert.deepEqual(plain(page.configNow(live)), CONNECTED);
  assert.equal(page.isDirty(live), false);
  const started = page.edited(live, (config) => { config.mode = 'fixedDate'; });
  assert.deepEqual(plain(started.draft), FIXED);
  assert.equal(page.isDirty(started), true);
  assert.deepEqual(plain(page.draftDoc(started)), { config: FIXED, baseRevision: 'a1' }, 'the draft states the active revision it started from');
  const undone = page.edited(started, (config) => { config.mode = 'none'; });
  assert.equal(undone.draft, null, 'an unsaved draft that is the same as the active setup goes away');
  assert.equal(page.isDirty(undone), false);
  assert.equal(page.withoutChanges(started).draft, null);

  const beside = activeWithDraft();
  const back = page.edited(beside, (config) => { config.mode = 'none'; });
  assert.deepEqual(plain(back.draft), CONNECTED, 'a saved draft stays a draft, also when it now matches the active setup');
  assert.equal(page.isDirty(back), true);
  const gone = page.withoutDraft(beside);
  assert.deepEqual([gone.draft, gone.saved, gone.savedRevision], [null, null, '']);
  // The model's source is never changed in place.
  assert.deepEqual(plain(beside.draft), FIXED);
});

test('steps: Connect is Done only after its read succeeds; what no check has answered reads Not checked, never Done', () => {
  assert.equal(page.connectPicked({ schemaVersion: 1, resourceTable: 'a', workTable: 'b' }), false);
  assert.equal(page.connectPicked(CONNECTED), true);
  assert.equal(page.connectKind(false, 'idle', 0, 0), 'set');
  assert.equal(page.connectKind(true, 'loading', 0, 0), 'set');
  assert.equal(page.connectKind(true, 'done', 0, 0), 'done');
  assert.equal(page.connectKind(true, 'done', 1, 0), 'set');
  assert.equal(page.connectKind(true, 'done', 0, 1), 'fix');
  assert.equal(page.connectKind(true, 'failed', 0, 0), 'fix');

  // The two table steps' states come from their checks; what no check has answered reads Not checked.
  const NOT_YET = { resources: 'unchecked', work: 'unchecked' };
  const states = (model, connect, tables = NOT_YET) => plain(page.STEPS).map((step) => page.stepState(step, model, connect, tables));
  assert.deepEqual(plain(page.STEPS), ['connect', 'resources', 'work', 'review']);
  assert.deepEqual(states(none(), 'set', { resources: 'set', work: 'set' }), ['set', 'set', 'set', 'set']);
  assert.deepEqual(states(firstDraft(), 'done'), ['done', 'unchecked', 'unchecked', 'set']);
  assert.deepEqual(states(firstDraft(), 'done', { resources: 'done', work: 'attention' }), ['done', 'done', 'attention', 'set']);
  assert.deepEqual(states(firstDraft(), 'done', { resources: 'fix', work: 'set' }), ['done', 'fix', 'set', 'set']);
  // Review of an active setup with no draft: Done only when every step is; Needs attention when records have problems; else Not checked.
  assert.deepEqual(states(active(), 'done'), ['done', 'unchecked', 'unchecked', 'unchecked']);
  assert.deepEqual(states(active(), 'done', { resources: 'done', work: 'done' }), ['done', 'done', 'done', 'done']);
  assert.deepEqual(states(active(), 'done', { resources: 'done', work: 'attention' }), ['done', 'done', 'attention', 'attention']);
  assert.deepEqual(states(active(), 'done', { resources: 'set', work: 'done' }), ['done', 'set', 'done', 'unchecked']);
  assert.deepEqual(states(activeWithDraft(), 'done', { resources: 'done', work: 'done' }), ['done', 'done', 'done', 'set']);
  const broken = page.modelOf({ schedulerName: 'S', state: 'needsRepair', active: CONNECTED, revision: 'a1', repair: [{ code: 'gone', place: '/workTable', kind: 'toFix', sentence: 'The table is gone.' }] });
  assert.equal(page.stepState('review', broken, 'fix', NOT_YET), 'fix');
  assert.deepEqual(['set', 'fix', 'attention', 'done', 'unchecked'].map((kind) => page.stateWord(kind, w)), ['To set', 'To fix', 'Needs attention', 'Done', 'Not checked']);
  assert.deepEqual(plain(page.stepLabels({ resources: '', work: '' }, w)), { connect: 'Connect', resources: 'Resources', work: 'Work', review: 'Review' });
  assert.deepEqual(plain(labels), { connect: 'Connect', resources: 'Technicians', work: 'Work orders', review: 'Review' });

  // A table step's state, from its Fields check: To fix and To set from the setup problems, then the records; a check
  // that runs, or failed, is Not checked and never Done. Before Connect is Done the step is To set.
  const answer = (toSet, toFix, counts) => ({ toSet, toFix, problems: [], warnings: [], sample: null, sampleOnly: false, counts, groups: [], defaults: [], read: null, continuation: '', blocked: [] });
  const checked = (toSet, toFix, counts) => ({ state: 'done', answer: answer(toSet, toFix, counts), failure: null, pass: 'done', passFailure: null });
  const NONE_MODE = { mode: 'none', availability: false };
  const PLANS = { mode: 'fixedDate', availability: true };
  const table = (side, mode, connect, check) => page.tableStepState(side, mode, connect, check);
  assert.equal(table('work', NONE_MODE, 'set', checked(0, 0, { total: 5, ready: 5, notReady: 0 })), 'set');
  assert.equal(table('work', NONE_MODE, 'fix', page.NO_FIELDS), 'set');
  assert.equal(table('work', NONE_MODE, 'done', page.NO_FIELDS), 'unchecked');
  assert.equal(table('work', NONE_MODE, 'done', { state: 'loading', answer: null, failure: null, pass: 'idle', passFailure: null }), 'unchecked');
  assert.equal(table('work', NONE_MODE, 'done', { state: 'failed', answer: null, failure: { kind: 'down', code: 'x', sentence: '' }, pass: 'idle', passFailure: null }), 'unchecked');
  assert.equal(table('work', NONE_MODE, 'done', { state: 'done', answer: answer(0, 0, null), failure: null, pass: 'loading', passFailure: null }), 'unchecked');
  assert.equal(table('work', NONE_MODE, 'done', { state: 'done', answer: answer(0, 0, null), failure: null, pass: 'failed', passFailure: { kind: 'down', code: 'x', sentence: '' } }), 'unchecked');
  assert.equal(table('work', NONE_MODE, 'done', checked(0, 0, { total: 43, ready: 43, notReady: 0 })), 'done');
  assert.equal(table('work', NONE_MODE, 'done', checked(0, 0, { total: 43, ready: 41, notReady: 2 })), 'attention');
  assert.equal(table('work', NONE_MODE, 'done', checked(2, 0, null)), 'set');
  assert.equal(table('work', NONE_MODE, 'done', checked(2, 1, null)), 'fix');
  // With a mode that plans, the resources need Availability: its state counts with the step's. Not checked until it has answered.
  const withAvailability = (fields, availability) => page.tableStepState('resources', PLANS, 'done', fields, 'done', availability);
  const allReady = checked(0, 0, { total: 5, ready: 5, notReady: 0 });
  assert.equal(table('resources', PLANS, 'done', allReady), 'unchecked');
  assert.deepEqual(['', 'unchecked', 'set', 'fix', 'attention', 'done'].map((kind) => withAvailability(allReady, kind)), ['unchecked', 'unchecked', 'set', 'fix', 'attention', 'done']);
  assert.equal(withAvailability(checked(0, 0, { total: 5, ready: 4, notReady: 1 }), 'done'), 'attention');
  assert.equal(withAvailability(checked(1, 0, null), 'fix'), 'fix');
  assert.equal(page.tableStepState('work', PLANS, 'done', allReady, 'done', 'set'), 'done', 'the work step does not read Availability');
  assert.equal(table('resources', PLANS, 'done', checked(0, 1, null)), 'fix');
  assert.equal(table('work', PLANS, 'done', checked(0, 0, { total: 43, ready: 43, notReady: 0 })), 'done');
  assert.equal(table('resources', NONE_MODE, 'done', checked(0, 0, { total: 5, ready: 5, notReady: 0 })), 'done');

  // What the checks say of the whole setup: not known while a state is Not checked; complete only with nothing to set or fix.
  assert.equal(page.healthOf('done', 'unchecked', 'done', 0), null);
  assert.deepEqual(plain(page.healthOf('done', 'done', 'attention', 2)), { complete: true, attention: 2 });
  assert.deepEqual(plain(page.healthOf('done', 'set', 'done', 0)), { complete: false, attention: 0 });
  assert.deepEqual(plain(page.healthOf('set', 'set', 'set', 0)), { complete: false, attention: 0 });

  const badges = (model, health = null) => plain(page.badgesOf(model, w, health)).map((badge) => [badge.text, badge.color, badge.icon]);
  const READY = { complete: true, attention: 0 };
  const TWO = { complete: true, attention: 2 };
  assert.deepEqual(badges(none()), [['Draft', 'informative', '']]);
  // A first draft: Draft while it is unfinished or being checked; then what its records say.
  assert.deepEqual(badges(firstDraft()), [['Draft', 'informative', '']]);
  assert.deepEqual(badges(firstDraft(), { complete: false, attention: 0 }), [['Draft', 'informative', '']]);
  assert.deepEqual(badges(firstDraft(), TWO), [['2 need attention', 'warning', 'attention']]);
  assert.deepEqual(badges(firstDraft(), READY), [['Ready to activate', 'success', 'done']]);
  // Green shows only with no exceptions: an active setup that is not checked, or not complete, carries no tick.
  assert.deepEqual(badges(active()), [['Active', 'informative', '']]);
  assert.deepEqual(badges(active(), { complete: false, attention: 0 }), [['Active', 'informative', '']]);
  assert.deepEqual(badges(active(), READY), [['Active', 'success', 'done']]);
  assert.deepEqual(badges(active(), TWO), [['Active · 2 need attention', 'warning', 'attention']]);
  // One record has a form of its own in English; several keep theirs. The other languages say one as they say several.
  const ONE = { complete: true, attention: 1 };
  assert.deepEqual(badges(firstDraft(), ONE), [['1 needs attention', 'warning', 'attention']]);
  assert.deepEqual(badges(active(), ONE), [['Active · 1 needs attention', 'warning', 'attention']]);
  assert.deepEqual(plain(page.badgesOf(activeWithDraft(), w, TWO, ONE)).map((badge) => badge.text), ['Active · 1 needs attention', 'Draft']);
  assert.deepEqual([ONE, TWO].map((health) => page.badgesOf(firstDraft(), page.WORDS.de, health)[0].text), ['1 zu klären', '2 zu klären']);
  assert.deepEqual([ONE, TWO].map((health) => page.badgesOf(active(), page.WORDS.fr, health)[0].text), ['Actif · 1 à vérifier', 'Actif · 2 à vérifier']);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    if (lang === 'en') continue;
    assert.equal(words.needAttentionOne, words.needAttention, lang + ' says one as it says several');
    assert.equal(words.activeAttentionOne, words.activeAttention, lang + ' says one as it says several');
  }
  // Beside an active setup the draft is a plain Draft, and the checks read the draft: the active setup carries no count.
  assert.deepEqual(badges(activeWithDraft(), TWO), [['Active', 'informative', ''], ['Draft', 'informative', '']]);
  assert.deepEqual(badges(broken, READY), [['Needs repair', 'danger', 'fix']]);
  assert.equal(page.WORDS.de.needAttention.replace('{count}', '2'), '2 zu klären');
  // German: the Review tab is "Prüfen"; a step, a row or a record that needs attention is "Zu klären", the page's own word.
  assert.deepEqual([page.WORDS.de.review, page.WORDS.de.attention, page.stateWord('attention', page.WORDS.de)], ['Prüfen', 'Zu klären', 'Zu klären']);
  for (const key of ['activeAttention', 'rvNeedOne', 'rvNeedMany', 'rvNothing']) assert.ok(/zu klären/.test(page.WORDS.de[key]) && !/prüfen/i.test(page.WORDS.de[key]), key);
});

test('the footer on Connect: Next is off until Connect is Done, with the reason beside it and tied to it', () => {
  const first = footer('connect', none(), NOT_READ, { labels: page.stepLabels({ resources: '', work: '' }, w) });
  assert.deepEqual(first.status, { tone: 'plain', text: 'Pick both tables and a planning mode to go on.', id: 'next-why' });
  assert.deepEqual(first.primary, { kind: 'next', text: 'Next: Resources', enabled: false, describedBy: 'next-why', to: 'resources' });
  assert.deepEqual(first.save, { enabled: false, describedBy: '' });
  assert.equal(first.back, null);
  assert.equal(first.link, '');

  const reading = footer('connect', firstDraft(), { read: 'loading', kind: 'set', sentence: '', failure: null });
  assert.equal(reading.status.text, 'Reading your tables…');
  assert.equal(reading.primary.enabled, false);
  const failed = footer('connect', firstDraft(), { read: 'failed', kind: 'fix', sentence: '', failure: { kind: 'down', code: 'network', sentence: 'x' } });
  assert.equal(failed.status.text, 'Chrona couldn’t read a table. Try again above.');
  assert.deepEqual([failed.primary.enabled, failed.primary.describedBy], [false, 'next-why']);
  // A read that failed comes first, also before everything is picked: until it is read again nothing more can be picked.
  assert.equal(footer('connect', none(), { read: 'failed', kind: 'fix', sentence: '', failure: { kind: 'down', code: 'network', sentence: 'x' } }).status.text, 'Chrona couldn’t read a table. Try again above.');
  // The server's own sentence when its check of Connect finds something to fix.
  const refused = footer('connect', firstDraft(), { read: 'done', kind: 'fix', sentence: 'Work order has no lookup to Technician.', failure: null });
  assert.equal(refused.status.text, 'Work order has no lookup to Technician.');
  assert.equal(refused.primary.enabled, false);

  const done = footer('connect', firstDraft());
  assert.deepEqual(done.primary, { kind: 'next', text: 'Next: Technicians', enabled: true, describedBy: '', to: 'resources' });
  assert.deepEqual(done.status, { tone: 'plain', text: 'Draft saved. It isn’t used until you activate it.', id: '' });
  assert.equal(done.link, '', 'Discard draft shows only beside an active setup');
  // Unsaved changes on Connect still waiting for its read: the reason for Next shows, and Save draft is on.
  const dirtyUnread = footer('connect', page.edited(none(), (config) => { config.mode = 'none'; }), NOT_READ);
  assert.equal(dirtyUnread.status.id, 'next-why');
  assert.equal(dirtyUnread.save.enabled, true);
});

test('the footer while a section checks a changed draft: it says it is checking, Save draft waits, and no older answer shows as the current one', () => {
  // The cause (AGENTS.md section 0.1): a section keeps its last answer on screen, under the new draft's key, while the
  // new answer is waited for. That answer is of an older draft: its setting to fix is not the footer's to name.
  const problems = [{ code: 'same_column_twice', place: '/resources/skills/1/validTo', kind: 'toFix', sentence: 'x' }];
  const held = { toSet: 0, toFix: 1, problems };
  const done = { state: 'done', key: 'k', answer: held, failure: null, pass: 'done', passFailure: null };
  const running = { ...done, state: 'loading' };
  for (const wrongOf of [page.skillsWrong, page.preferencesWrong, page.territoriesWrong, page.availabilityWrong]) {
    assert.equal(wrongOf(done, 'k'), '/resources/skills/1/validTo', 'the answer for the draft as it stands names its setting to fix');
    assert.equal(wrongOf(running, 'k'), '', 'while the check runs, the last answer names nothing');
    assert.equal(wrongOf(done, 'other'), '', 'nor does an answer for another draft');
  }
  assert.deepEqual([page.checkRuns(running, 'k'), page.checkRuns(done, 'k'), page.checkRuns(running, 'other'), page.checkRuns({ state: 'idle', key: '' }, 'k')], [true, false, false, false]);
  assert.deepEqual([page.checkAnswered(done, 'k'), page.checkAnswered(running, 'k'), page.checkAnswered(done, 'other')], [true, false, false]);
  // A check that failed gave no answer for the draft as it stands: the answer it still holds is an older one, and names nothing.
  const failed = { ...done, state: 'failed' };
  for (const wrongOf of [page.skillsWrong, page.preferencesWrong, page.territoriesWrong, page.availabilityWrong]) assert.equal(wrongOf(failed, 'k'), '', 'after a failed check, the last answer names nothing');
  assert.deepEqual([page.checkAnswered(failed, 'k'), page.checkFailed(failed, 'k'), page.checkFailed(failed, 'other'), page.checkFailed(done, 'k'), page.checkFailed(running, 'k')], [false, true, false, false, false]);
  // The footer then says the setup couldn't be checked, and Save draft is off and tied to that line until it is checked again.
  const unread = footer('resources', page.edited(firstDraft(), (config) => { config.mode = 'fixedDate'; }), DONE, { unchecked: true });
  assert.deepEqual(unread.status, { tone: 'plain', text: w.rvCheckFailed, id: 'save-why' });
  assert.deepEqual(unread.save, { enabled: false, describedBy: 'save-why' });

  // The footer: checking, with the spinner (wait), and Save draft off and tied to that line until the answer comes.
  const changed = () => page.edited(firstDraft(), (config) => { config.mode = 'fixedDate'; });
  const checking = footer('resources', changed(), DONE, { checking: true });
  assert.deepEqual(checking.status, { tone: 'plain', text: 'Checking your setup…', id: 'save-why', wait: true });
  assert.deepEqual(checking.save, { enabled: false, describedBy: 'save-why' });
  assert.equal(checking.link, '', 'no link to a setting while nothing is known to be wrong');
  assert.equal(checking.primary.enabled, true, 'Next is not held');
  // The answer came: with nothing to fix Save draft is on again; with a setting to fix the footer names it.
  const answered = footer('resources', changed(), DONE, { checking: false });
  assert.deepEqual([answered.status.text, answered.save.enabled], ['Unsaved changes', true]);
  const toFix = footer('resources', changed(), DONE, { checking: false, wrong: { label: 'Skills' } });
  assert.deepEqual([toFix.status.text, toFix.save.enabled, toFix.link], ['Fix Skills to save.', false, 'goToIt']);
  // A value its own control refuses is known without the server: it is named while the check runs too.
  const typed = footer('resources', changed(), DONE, { checking: true, wrong: { label: 'Longest trip' } });
  assert.deepEqual([typed.status.text, typed.status.wait, typed.save.enabled], ['Fix Longest trip to save.', undefined, false]);
  // Nothing changed: nothing to save and nothing to wait for.
  const clean = footer('resources', firstDraft(), DONE, { checking: true });
  assert.notEqual(clean.status && clean.status.text, 'Checking your setup…');
  assert.equal(clean.save.enabled, false);
  // On Review the line belongs to Activate's reason; Save draft still waits, tied to that line.
  const review = footer('review', changed(), DONE, { checking: true });
  assert.equal(review.save.enabled, false);
  assert.equal(review.save.describedBy, review.status.id);
});

test('the footer: Save draft takes changes with no wrong value; the status says unsaved, saved, or the field to fix', () => {
  const dirty = footer('resources', page.edited(firstDraft(), (config) => { config.mode = 'fixedDate'; }));
  assert.deepEqual(dirty.status, { tone: 'plain', text: 'Unsaved changes', id: '' });
  assert.equal(dirty.link, 'discardChanges');
  assert.deepEqual(dirty.save, { enabled: true, describedBy: '' });
  assert.equal(dirty.back, 'connect');
  assert.deepEqual(dirty.primary, { kind: 'next', text: 'Next: Work orders', enabled: true, describedBy: '', to: 'work' });

  const wrong = footer('resources', page.edited(firstDraft(), (config) => { config.mode = 'fixedDate'; }), DONE, { wrong: { label: 'Longest trip' } });
  assert.deepEqual(wrong.status, { tone: 'bad', text: 'Fix Longest trip to save.', id: 'save-why' });
  assert.equal(wrong.link, 'goToIt');
  assert.deepEqual(wrong.save, { enabled: false, describedBy: 'save-why' });

  const busy = footer('resources', page.edited(firstDraft(), (config) => { config.mode = 'fixedDate'; }), DONE, { busy: true });
  assert.deepEqual([busy.save.enabled, busy.primary.enabled], [false, false]);

  const clean = footer('work', firstDraft());
  assert.deepEqual(clean.save, { enabled: false, describedBy: '' });
  assert.deepEqual([clean.back, clean.primary.text, clean.primary.to], ['resources', 'Next: Review', 'review']);

  const justSaved = footer('resources', Object.assign(activeWithDraft(), { justSaved: true }));
  assert.deepEqual([justSaved.status.text, justSaved.link], ['Draft saved', 'discardDraft']);
  const beside = footer('resources', activeWithDraft());
  assert.deepEqual([beside.status.text, beside.link], ['Draft saved. It isn’t used until you activate it.', 'discardDraft']);
  const live = footer('resources', active());
  assert.deepEqual([live.status, live.link, live.save.enabled], [null, '', false], 'an active setup with no draft says nothing and saves nothing');
});

test('the footer on Review: Activate is off with its reason tied to it until the server says the draft can be activated', () => {
  const checked = (more = {}) => ({ state: 'done', toSet: 0, toFix: 0, label: '', canActivate: true, refused: '', ...more });
  const off = (review, model = firstDraft(), options = {}) => {
    const made = footer('review', model, DONE, { review, ...options });
    assert.deepEqual([made.primary.kind, made.primary.text, made.primary.enabled, made.primary.describedBy, made.status.id], ['activate', 'Activate', false, 'act-why', 'act-why']);
    return [made.status.tone, made.status.text];
  };
  // While the check runs, also before it has answered at all, and after a failed check.
  assert.deepEqual(off(null), ['plain', 'Checking your setup…']);
  assert.deepEqual(off(checked({ state: 'checking', canActivate: false })), ['plain', 'Checking your setup…']);
  assert.deepEqual(off(checked({ state: 'failed', canActivate: false })), ['plain', 'Chrona couldn’t check the setup. Try again above.']);
  // Until nothing is left to set or fix: a field to fix is named, in the error tone.
  assert.deepEqual(off(checked({ toSet: 2, canActivate: false })), ['plain', 'Set what’s still needed first.']);
  assert.deepEqual(off(checked({ toSet: 1, toFix: 1, label: 'Label', canActivate: false })), ['bad', 'Fix Label first.']);
  // The server has not said yes: the records are still read. The page never activates on its own reading of the counts.
  assert.deepEqual(off(checked({ canActivate: false })), ['plain', 'Checking your setup…']);
  // With no draft there is nothing to activate.
  assert.deepEqual(off(checked({ canActivate: false }), active()), ['plain', 'Nothing to activate. Change the setup to start a draft.']);
  // A planning mode is checked and activated as None is: once the server says yes, Activate is on with no reason beside it.
  const planning = footer('review', page.modelOf({ schedulerName: 'S', state: 'draft', draft: { config: FIXED }, draftRevision: 'r1' }), DONE, { review: checked() });
  assert.deepEqual([planning.primary.kind, planning.primary.enabled, planning.primary.describedBy], ['activate', true, '']);
  assert.deepEqual(off(checked({ canActivate: false, toSet: 1 }), page.modelOf({ schedulerName: 'S', state: 'draft', draft: { config: FIXED }, draftRevision: 'r1' })), ['plain', 'Set what’s still needed first.']);
  // A refused activation's field comes first while its problem is there.
  assert.deepEqual(off(checked({ refused: 'Label' })), ['bad', 'Fix Label first.']);
  // Before Connect is complete Review asks for it.
  assert.deepEqual(off(null, none(), { picked: false }), ['plain', 'Pick both tables and a planning mode to go on.']);

  const ready = footer('review', firstDraft(), DONE, { review: checked() });
  assert.deepEqual(ready.primary, { kind: 'activate', text: 'Activate', enabled: true, describedBy: '', to: null });
  assert.deepEqual([ready.status.text, ready.back, ready.link], ['Draft saved. It isn’t used until you activate it.', 'work', '']);
  // Activate includes unsaved changes, and says so.
  const dirty = footer('review', page.edited(firstDraft(), (config) => { config.travel = { on: false }; }), DONE, { review: checked() });
  assert.deepEqual([dirty.status.text, dirty.link, dirty.save.enabled, dirty.primary.enabled], ['Activate includes your unsaved changes.', 'discardChanges', true, true]);
  // Nothing else to say: the server checks again.
  const first = footer('review', page.edited(none(), () => {}), DONE, { review: checked(), picked: true });
  assert.equal(first.status.text, 'Chrona checks everything again before it activates.');
  assert.equal(footer('review', firstDraft(), DONE, { review: checked(), busy: true }).primary.enabled, false, 'off while it activates');
  // Beside a draft the active setup's badge takes the count of its own check.
  const badges = (beside) => plain(page.badgesOf(activeWithDraft(), w, { complete: true, attention: 5 }, beside)).map((badge) => badge.text);
  assert.deepEqual(badges(null), ['Active', 'Draft']);
  assert.deepEqual(badges({ complete: true, attention: 2 }), ['Active · 2 need attention', 'Draft']);
  assert.deepEqual(plain(page.badgesOf(activeWithDraft(), w, null, { complete: true, attention: 0 }))[0], { key: 'active', text: 'Active', color: 'success', icon: 'done' });
  assert.deepEqual(badges({ complete: false, attention: 0 }), ['Active', 'Draft']);
});

test('a failed call: the action’s fault shows its sentence; anything else is missing access or no answer, never an empty result', () => {
  const fault = (code, message) => ({ ok: false, status: 400, error: { code: '400', message: JSON.stringify({ code, message }) } });
  assert.deepEqual(plain(page.failureOf(fault('stale_revision', 'The saved draft changed since you opened it. Open it again before you save.'), 'save', w)), { kind: 'fault', code: 'stale_revision', sentence: 'The saved draft changed since you opened it. Open it again before you save.' });
  assert.deepEqual(plain(page.failureOf(fault('forbidden', 'You need Read access to this scheduler.'), 'setup', w)), { kind: 'denied', code: 'forbidden', sentence: 'You can’t read the setup. Ask your admin for read access.' });
  assert.equal(page.failureOf(fault('forbidden', 'You need Write access to this scheduler to save its setup.'), 'save', w).sentence, 'You can’t change this setup. Ask your admin for write access.');
  // A table the caller cannot read: the fault names it in its parameters, and the page words it under that table.
  const named = JSON.stringify({ code: 'forbidden', message: 'You need Read access to the table Technician (fsdemo_technician).', parameters: [{ name: 'table', value: 'fsdemo_technician' }, { name: 'tableName', value: 'Technician' }] });
  const noRead = page.failureOf({ ok: false, status: 400, error: { code: '400', message: named } }, 'records', w);
  assert.deepEqual(plain(noRead), { kind: 'denied', code: 'forbidden', sentence: 'You can’t read your tables. Ask your admin for read access.', table: 'fsdemo_technician' });
  assert.equal(page.recordsFailText(noRead, 'Technician', w), 'You can’t read Technician. Ask your admin for read access.');
  assert.equal(page.recordsFailText(noRead, 'Techniker', page.WORDS.de), 'Sie können Techniker nicht lesen. Bitten Sie Ihren Administrator um Lesezugriff.');
  assert.deepEqual([page.failureShows(noRead, 'fsdemo_technician'), page.failureShows(noRead, 'fsdemo_workorder')], [true, false], 'it shows under the table it names only');
  // The other picked table then says its records were not read, and where the check stopped: no older read shows.
  assert.equal(page.notReadText('Work order', w), 'Not read: the check stopped at Work order.');
  assert.equal(page.notReadText('Work order', page.WORDS.de), 'Nicht gelesen: Die Prüfung wurde bei Work order abgebrochen.');
  // The footer's reason after a refused read is the access sentence, with the table's own name; a refused list read has the list's.
  const tableNames = page.namesOf({ logicalName: 'fsdemo_technician', displayName: 'Technician', displayCollectionName: 'Technicians' }, { logicalName: 'fsdemo_workorder', displayName: 'Work order', displayCollectionName: 'Work orders' }, false, w);
  assert.equal(page.deniedText(noRead, 'fsdemo_technician', 'fsdemo_workorder', tableNames, w), 'You can’t read Technician. Ask your admin for read access.');
  assert.equal(page.deniedText({ ...noRead, table: 'fsdemo_workorder' }, 'fsdemo_technician', 'fsdemo_workorder', tableNames, w), 'You can’t read Work order. Ask your admin for read access.');
  assert.equal(page.deniedText({ ...noRead, table: 'new_other' }, 'fsdemo_technician', 'fsdemo_workorder', tableNames, w), 'You can’t read new_other. Ask your admin for read access.');
  const listDenied = page.failureOf(fault('forbidden', 'You need Read access to this scheduler.'), 'tables', w);
  assert.equal(page.deniedText(listDenied, 'fsdemo_technician', '', tableNames, w), 'You can’t read your tables. Ask your admin for read access.');
  assert.equal(page.deniedText(null, '', '', tableNames, w), '');
  const idle = { state: 'done', tables: [], failure: null, asked: '' };
  const refusedCheck = { ...page.NO_CHECK, state: 'failed', failure: noRead };
  const deniedState = page.connectOf(true, true, idle, idle, refusedCheck, w, page.deniedText(page.connectFailure(true, idle, idle, refusedCheck), 'fsdemo_technician', 'fsdemo_workorder', tableNames, w));
  assert.equal(footer('connect', firstDraft(), plain(deniedState)).status.text, 'You can’t read Technician. Ask your admin for read access.');
  // A read with no answer keeps the footer's general sentence.
  assert.equal(page.deniedText({ kind: 'down', code: 'network', sentence: 'x' }, 'fsdemo_technician', 'fsdemo_workorder', tableNames, w), '');
  // A read Dataverse failed, on Connect: the page's own words for the table, never the server's English.
  const unread = page.failureOf(fault('service_unavailable', 'The records of Work order (fsdemo_workorder) couldn’t be read. Dataverse said: timeout'), 'records', w);
  assert.deepEqual([unread.kind, unread.code, page.recordsFailText(unread, 'Work order', w)], ['down', 'service_unavailable', 'Couldn’t read Work order. Dataverse didn’t answer.']);
  assert.deepEqual([page.failureShows(unread, 'fsdemo_technician'), page.failureShows(unread, 'fsdemo_workorder')], [true, true], 'a failure that names no table shows under both');
  assert.equal(page.failureOf(fault('forbidden', 'You need Read access to this scheduler.'), 'tables', w).sentence, 'You can’t read your tables. Ask your admin for read access.');
  // A fault the page has no words for keeps the server's sentence.
  assert.deepEqual(plain(page.failureOf(fault('invalid_data', 'The continuation belongs to another draft. Check again without it.'), 'records', w)), { kind: 'fault', code: 'invalid_data', sentence: 'The continuation belongs to another draft. Check again without it.' });
  // The two schedulers the setup refuses outright, in the user's language; the second names where the time zone is set.
  assert.equal(page.failureOf(fault('unsupported_capability', 'This is a Workforce scheduler. Its setup is in Chrona Workforce Scheduler.'), 'setup', page.WORDS.de).sentence, 'Das ist ein Workforce-Planer. Seine Einrichtung finden Sie in Chrona Workforce Scheduler.');
  assert.equal(page.failureOf(fault('prerequisite_missing', 'This scheduler has no time zone. Set its time zone, then open setup again.'), 'setup', w).sentence, 'This scheduler has no time zone. Go back to settings, set Time zone under General, save, then open setup again.');
  // The same codes mean something else on a check (a scope that is not built): there the server's sentence stays.
  assert.equal(page.failureOf(fault('unsupported_capability', 'The check of the whole draft isn’t built yet. Ask for the Connect section.'), 'records', w).sentence, 'The check of the whole draft isn’t built yet. Ask for the Connect section.');
  // A fault with no sentence is not a fault the page can show: it falls to the page's own words for what was asked.
  assert.equal(page.failureOf(fault('invalid_data', ''), 'setup', w).sentence, 'Couldn’t read the setup. Dataverse didn’t answer.');

  const denied = (what) => page.failureOf({ ok: false, status: 403, error: { code: '403', message: 'Principal user is missing a privilege.' } }, what, w).sentence;
  assert.deepEqual(['setup', 'tables', 'save', 'discard'].map(denied), ['You can’t read the setup. Ask your admin for read access.', 'You can’t read your tables. Ask your admin for read access.', 'You can’t change this setup. Ask your admin for write access.', 'You can’t change this setup. Ask your admin for write access.']);
  assert.equal(page.failureOf({ ok: false, error: { code: 'not_permitted' } }, 'setup', w).kind, 'denied');

  const down = (what) => page.failureOf({ ok: false, status: 0, error: { code: 'network', message: 'Failed to fetch' } }, what, w);
  assert.deepEqual(['setup', 'tables', 'save', 'discard'].map((what) => down(what).sentence), ['Couldn’t read the setup. Dataverse didn’t answer.', 'Couldn’t read your tables. Dataverse didn’t answer.', 'Couldn’t save the draft. Dataverse didn’t answer.', 'Couldn’t discard the draft. Dataverse didn’t answer.']);
  assert.deepEqual([down('setup').kind, down('setup').code], ['down', 'network']);
  assert.deepEqual(plain(page.failureOf(null, 'setup', w)), { kind: 'down', code: 'no_answer', sentence: 'Couldn’t read the setup. Dataverse didn’t answer.' });
  assert.equal(page.failureOf({ ok: false, error: { code: 'not_bound' } }, 'setup', w).code, 'not_bound');
  assert.equal(page.failureOf({ ok: false, status: 500, error: {} }, 'save', w).code, '500');

  // A scheduler the setup refuses outright, by the action's code; any other fault is a failed read with Try again.
  const refusal = (code) => page.isRefusal(page.failureOf(fault(code, 'A sentence.'), 'setup', w));
  assert.deepEqual(['unsupported_capability', 'prerequisite_missing', 'forbidden', 'service_unavailable', 'invalid_data'].map(refusal), [true, true, false, false, false]);
  assert.equal(page.isRefusal(down('setup')), false);
});

// ------------------------------------------------------------ Connect (slice S3b; setup-pages.md section 6)
const table = (logicalName, displayName, plural, more = {}) => ({ logicalName, displayName, displayCollectionName: plural, primaryIdColumn: logicalName + 'id', ...more });
const ACCOUNT = table('account', 'Account', 'Accounts', { primaryNameColumn: 'name', hasLookupToResource: false });
const PARTNER = table('new_partnerjob', 'Partner job', 'Partner jobs', { refused: 'Virtual and external tables aren’t supported.', refusedCode: 'table_not_supported', hasLookupToResource: true });
const TECHNICIAN = table('fsdemo_technician', 'Technician', 'Technicians', { primaryNameColumn: 'fsdemo_name', hasLookupToResource: false });
const ORDER = table('fsdemo_workorder', 'Work order', 'Work orders', { primaryNameColumn: 'fsdemo_name', hasLookupToResource: true });
// A table with no name in the user's language and no primary name column.
const LOG = table('new_log', '', '', { hasLookupToResource: true });
const TABLES = [ACCOUNT, LOG, PARTNER, TECHNICIAN, ORDER];
const MODE_LIST = [{ mode: 'none', travel: false }, { mode: 'fixedDate', travel: true }, { mode: 'dateRange', travel: true }];
const column = (name) => ({ path: { steps: [], column: name } });

test('Connect: picking a table sets its name field; a work table that no longer fits the resource table is cleared', () => {
  const config = { schemaVersion: 1 };
  page.pickResource(config, TECHNICIAN);
  assert.deepEqual(plain(config), { schemaVersion: 1, resourceTable: 'fsdemo_technician', resources: { fields: { name: column('fsdemo_name') } } });
  page.pickWork(config, ORDER);
  assert.deepEqual(plain(config.work), { fields: { label: column('fsdemo_name') } });
  assert.equal(config.workTable, 'fsdemo_workorder');
  // Picking the same table again changes nothing, also when the builder has since mapped Name to another column.
  config.resources.fields.name = column('new_code');
  page.pickResource(config, TECHNICIAN);
  assert.deepEqual(plain(config.resources.fields.name), column('new_code'));

  // Another resource table: Name follows it. The work table stays until the new table's work list says whether it fits.
  page.pickResource(config, ACCOUNT);
  assert.deepEqual([config.resourceTable, plain(config.resources.fields.name), config.workTable], ['account', column('name'), 'fsdemo_workorder']);
  const forAccount = TABLES.map((one) => ({ ...one, hasLookupToResource: one.logicalName === 'new_log' }));
  assert.equal(page.workFits(forAccount, 'fsdemo_workorder', 'account'), false);
  assert.equal(page.workFits(forAccount, 'new_log', 'account'), true);
  assert.equal(page.workFits(TABLES, 'fsdemo_workorder', 'fsdemo_technician'), true);
  assert.equal(page.workFits(TABLES, 'new_partnerjob', 'fsdemo_technician'), false, 'a refused table does not fit, lookup or not');
  assert.equal(page.workFits(TABLES, 'fsdemo_technician', 'fsdemo_technician'), false, 'the resource table is not its own work table');
  assert.equal(page.workFits(TABLES, 'new_gone', 'fsdemo_technician'), false, 'a table that is not in the list does not fit');
  // Clearing takes the Label it set, and leaves what else is mapped.
  config.work.fields.start = column('fsdemo_start');
  page.clearWork(config);
  assert.deepEqual([config.workTable, plain(config.work)], [undefined, { fields: { start: column('fsdemo_start') } }]);
  delete config.work;
  // A table with no primary name column sets no field.
  page.pickWork(config, LOG);
  assert.deepEqual([config.workTable, config.work], ['new_log', undefined]);
  page.clearWork(config);
  assert.deepEqual(plain(config), { schemaVersion: 1, resourceTable: 'account', resources: { fields: { name: column('name') } } });
});

test('Connect: the work list puts tables with a lookup first; the others are disabled with the reason; the words are the tables’ own', () => {
  const work = plain(page.workOptions(TABLES, 'fsdemo_technician', 'Technician', w));
  assert.deepEqual(work.map((one) => [one.label, one.disabled, one.sub, one.reason]), [
    ['new_log', false, 'Has a lookup to Technician', ''],
    ['Work order', false, 'Has a lookup to Technician', ''],
    ['Account', true, 'account', 'No lookup to Technician, so it can’t hold the assignment.'],
    ['Partner job', true, 'new_partnerjob', 'Virtual and external tables aren’t supported.'],
    ['Technician', true, 'fsdemo_technician', 'This is your resource table.'],
  ]);
  // The resource list keeps the server's order; a refused table is worded from its code in the user's language.
  const resources = plain(page.resourceOptions(TABLES, page.WORDS.de));
  assert.deepEqual(resources.map((one) => one.value), ['account', 'new_log', 'new_partnerjob', 'fsdemo_technician', 'fsdemo_workorder']);
  assert.deepEqual(resources.filter((one) => one.disabled).map((one) => [one.value, one.reason]), [['new_partnerjob', 'Virtuelle und externe Tabellen werden nicht unterstützt.']]);
  assert.equal(page.refusalOf({ ...PARTNER, refusedCode: 'table_kind_unknown' }, w), 'Dataverse didn’t say what kind of table this is.');
  // A refusal with a code the page does not know shows the server's sentence; it is still refused.
  assert.equal(page.refusalOf({ ...PARTNER, refused: 'Elastic tables aren’t supported.', refusedCode: 'table_elastic' }, page.WORDS.de), 'Elastic tables aren’t supported.');
  assert.equal(page.refusalOf(ORDER, w), '');
  // The filter reads the name and the second line.
  assert.deepEqual(plain(page.filterOptions(work, ' ORD ')).map((one) => one.value), ['fsdemo_workorder']);
  assert.deepEqual(plain(page.filterOptions(work, 'new_')).map((one) => one.value), ['new_log', 'new_partnerjob']);
  assert.equal(page.filterOptions(work, 'zzz').length, 0);
  assert.equal(page.filterOptions(work, '  ').length, 5);

  // Before the tables are picked the words are "resource" and "work item"; then the tables' own names, lower case in a sentence.
  const blank = plain(page.namesOf(null, null, false, w));
  assert.deepEqual([blank.resource, blank.resources, blank.work, blank.works, blank.resourcesTab, blank.workTab], ['resource', 'resources', 'work item', 'work items', '', '']);
  const named = plain(page.namesOf(TECHNICIAN, ORDER, false, w));
  assert.deepEqual(named, { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders', resourceTable: 'Technician', workTable: 'Work order', resourcesTab: 'Technicians', workTab: 'Work orders' });
  // German keeps a noun's capital; a table with no name in the user's language keeps the general word and shows its logical name.
  assert.equal(page.namesOf(table('new_techniker', 'Techniker', 'Techniker'), null, true, page.WORDS.de).resource, 'Techniker');
  const unnamed = plain(page.namesOf(TECHNICIAN, LOG, false, w));
  assert.deepEqual([unnamed.work, unnamed.works, unnamed.workTable, unnamed.workTab], ['work item', 'work items', 'new_log', '']);
  assert.deepEqual(plain(page.stepLabels({ resources: unnamed.resourcesTab, work: unnamed.workTab }, w)), { connect: 'Connect', resources: 'Technicians', work: 'Work', review: 'Review' });
});

test('Connect: only the modes the setup lists are offered; Plan travel starts off, the switch alone turns travel on, and a mode change keeps the choice', () => {
  assert.deepEqual(plain(page.modesOffered(MODE_LIST)), ['none', 'fixedDate', 'dateRange']);
  assert.deepEqual(plain(page.modesOffered([{ mode: 'dateRange', travel: true }, { mode: 'none', travel: false }])), ['none', 'dateRange']);
  assert.deepEqual(plain(page.modesOffered([])), []);
  const config = { schemaVersion: 1 };
  page.setMode(config, 'none', MODE_LIST);
  assert.deepEqual(plain(config), { schemaVersion: 1, mode: 'none' }, 'the manual board states nothing about travel');
  assert.equal(page.tripShown(config, MODE_LIST), false);
  // A mode that plans travel starts with Plan travel off: the setup states nothing about travel until the builder acts.
  page.setMode(config, 'fixedDate', MODE_LIST);
  assert.deepEqual(plain(config), { schemaVersion: 1, mode: 'fixedDate' }, 'a mode that plans travel starts with travel off');
  assert.equal(page.travelOn(config), false);
  assert.equal(page.tripShown(config, MODE_LIST), false, 'off: no Travel time adjustment and no Longest trip');
  // The switch turns travel on, and shows the fields. The setup holds no factor: it starts at 1.00 (Matt 2026-11-23:
  // "can we default to 1"), with the worked example for it.
  page.setTravel(config, true);
  // Each commute allowance starts at 30 (Matt 2026-11-23: "remember an aallowance of 30 mins in place of commute").
  assert.deepEqual(plain(config.travel), { on: true, travelTimeAdjustment: { multiplier: 1 }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  assert.equal(page.travelOn(config), true);
  assert.equal(page.tripShown(config, MODE_LIST), true);
  assert.deepEqual([page.ADJUSTMENT_START, page.adjustmentOf(config), page.adjustmentWrong(config)], [1, 1, '']);
  assert.deepEqual([page.adjustmentText(page.adjustmentOf(config), '.'), page.adjustmentText(page.adjustmentOf(config), ',')], ['1.00', '1,00'], 'the field shows it with the page’s decimal mark');
  assert.equal(page.adjustmentHintText(config, page.WORDS.en), '1.00 to 3.00. A 20 min trip is planned as 20 min.');
  assert.equal(page.adjustmentHintText(config, page.WORDS.de), '1,00 bis 3,00. Eine Fahrt von 20 min wird mit 20 min geplant.');
  page.setMode(config, 'dateRange', MODE_LIST);
  assert.deepEqual(plain(config.travel), { on: true, travelTimeAdjustment: { multiplier: 1 }, commuteStartMinutes: 30, commuteEndMinutes: 30 }, 'the mode change keeps the choice');
  // Cleared, the field is empty and required: nothing is put back while travel stays on.
  page.setAdjustment(config, null);
  assert.deepEqual(plain(config.travel), { on: true, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  assert.deepEqual([page.adjustmentOf(config), page.adjustmentWrong(config), page.adjustmentError(config, page.WORDS.en)], [null, 'empty', 'Enter a number from 1.00 to 3.00.']);
  page.setMode(config, 'fixedDate', MODE_LIST);
  assert.deepEqual(plain(config.travel), { on: true, commuteStartMinutes: 30, commuteEndMinutes: 30 }, 'a mode change fills nothing in');
  // The builder’s number is kept: off and on again does not write 1.00 over it.
  page.setAdjustment(config, 1.4);
  page.setTravel(config, false);
  page.setTravel(config, true);
  assert.deepEqual(plain(config.travel), { on: true, travelTimeAdjustment: { multiplier: 1.4 }, commuteStartMinutes: 30, commuteEndMinutes: 30 }, 'off and on again keeps the builder’s number');
  // Overhead on arrival: a new setup in Date range suggests A fixed value, 5 minutes, the first time travel is switched
  // on (Matt 2026-11-25: "suggest 5 min overhead"). Fixed date has no such field, so nothing is written there.
  const fixedDate = { schemaVersion: 1, mode: 'fixedDate' };
  page.setTravel(fixedDate, true);
  assert.equal(page.valueOf(fixedDate, 'work', 'overhead'), null, 'Fixed date: no overhead is written');
  const fresh = { schemaVersion: 1, mode: 'dateRange' };
  page.setTravel(fresh, true);
  assert.deepEqual([page.OVERHEAD_START_MINUTES, plain(page.valueOf(fresh, 'work', 'overhead'))], [5, { fixed: { type: 'duration', unit: 'minutes', value: 5 } }]);
  // Set to Not used, then off and on again: the setup has stated travel, so nothing is suggested a second time.
  page.pickNotUsed(fresh, 'work', 'overhead');
  page.setTravel(fresh, false);
  page.setTravel(fresh, true);
  assert.equal(page.valueOf(fresh, 'work', 'overhead'), null, 'Not used stays Not used');
  // An existing setup or draft keeps what it has: its own value, or none where travel was stated before.
  const own = { schemaVersion: 1, mode: 'dateRange', work: { fields: { overhead: { fixed: { type: 'duration', unit: 'minutes', value: 12 } } } } };
  page.setTravel(own, true);
  assert.equal(page.valueOf(own, 'work', 'overhead').fixed.value, 12);
  const stated = { schemaVersion: 1, mode: 'dateRange', travel: { on: false } };
  page.setTravel(stated, true);
  assert.equal(page.valueOf(stated, 'work', 'overhead'), null);
  // Travel turned on in another mode, then Date range: the field shows for the first time there, with its suggestion.
  const later = { schemaVersion: 1, mode: 'fixedDate' };
  page.setTravel(later, true);
  assert.equal(page.valueOf(later, 'work', 'overhead'), null);
  page.setMode(later, 'dateRange', MODE_LIST);
  assert.deepEqual(plain(page.valueOf(later, 'work', 'overhead')), { fixed: { type: 'duration', unit: 'minutes', value: 5 } }, 'Date range after travel on elsewhere: 5 minutes');
  // Picking Date range again changes nothing, and a value the setup holds is kept by the mode change.
  page.pickNotUsed(later, 'work', 'overhead');
  page.setMode(later, 'dateRange', MODE_LIST);
  assert.equal(page.valueOf(later, 'work', 'overhead'), null, 'the same mode picked again suggests nothing');
  const ownLater = { schemaVersion: 1, mode: 'fixedDate', travel: { on: true }, work: { fields: { overhead: { fixed: { type: 'duration', unit: 'minutes', value: 12 } } } } };
  page.setMode(ownLater, 'dateRange', MODE_LIST);
  assert.equal(page.valueOf(ownLater, 'work', 'overhead').fixed.value, 12);
  // With travel off the field does not show in Date range: nothing is written by the mode.
  const offLater = { schemaVersion: 1, mode: 'fixedDate', travel: { on: false } };
  page.setMode(offLater, 'dateRange', MODE_LIST);
  assert.equal(page.valueOf(offLater, 'work', 'overhead'), null);
  // A setup that holds a number is never changed, by the switch or by the mode.
  const held = { schemaVersion: 1, mode: 'fixedDate', travel: { on: false, travelTimeAdjustment: { multiplier: 2.5 } } };
  page.setTravel(held, true);
  page.setMode(held, 'dateRange', MODE_LIST);
  assert.deepEqual(plain(held.travel), { on: true, travelTimeAdjustment: { multiplier: 2.5 }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  // What is held and is no number is the server’s to refuse: the switch writes nothing over it.
  const text = { schemaVersion: 1, mode: 'fixedDate', travel: { travelTimeAdjustment: { multiplier: '1.5' } } };
  page.setTravel(text, true);
  assert.deepEqual(plain(text.travel), { on: true, travelTimeAdjustment: { multiplier: '1.5' }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  page.setTravel(config, false);
  page.setMode(config, 'fixedDate', MODE_LIST);
  assert.deepEqual(plain(config.travel), { on: false, travelTimeAdjustment: { multiplier: 1.4 }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  assert.equal(page.tripShown(config, MODE_LIST), false);
  // No stated choice is off, as the plug-ins read it (AdapterFields.TravelOn).
  assert.equal(page.travelOn({ schemaVersion: 1, mode: 'dateRange' }), false);
  assert.equal(page.travelOn({ schemaVersion: 1, mode: 'dateRange', travel: { on: true } }), true);
  // A mode the setup says plans no travel shows no switch.
  assert.equal(page.tripShown({ schemaVersion: 1, mode: 'fixedDate', travel: { on: true } }, [{ mode: 'fixedDate', travel: false }]), false);
});

test('the table steps: travel’s fields show only while Plan travel is on', () => {
  const MODES = [{ mode: 'fixedDate', travel: true, resourceFields: [{ field: 'name', usedBy: 'board', when: 'always', accepts: [], columnTypes: [] }, { field: 'startLatitude', usedBy: 'autoSchedule', when: 'travelOn', accepts: [], columnTypes: [] }], workFields: [{ field: 'label', usedBy: 'board', when: 'always', accepts: [], columnTypes: [] }, { field: 'latitude', usedBy: 'autoSchedule', when: 'travelOn', accepts: [], columnTypes: [] }] }];
  const config = (on) => ({ schemaVersion: 1, mode: 'fixedDate', ...(on === undefined ? {} : { travel: { on } }) });
  const fields = (side, on) => page.fieldsShown(side, config(on), MODES).map((one) => one.field);
  assert.deepEqual([fields('resources', true), fields('resources', false), fields('resources', undefined)], [['name', 'startLatitude'], ['name'], ['name']]);
  assert.deepEqual([fields('work', true), fields('work', false), fields('work', undefined)], [['label', 'latitude'], ['label'], ['label']]);
  // The switch asks the fields' check again.
  assert.notEqual(page.fieldsKey('work', config(true)), page.fieldsKey('work', config(false)));
});

test('Connect: Travel time adjustment takes digits and the language’s decimal mark, a number from 1.00 to 3.00 with at most two decimals', () => {
  // The mark is the one numbers are written with in the page's language.
  assert.deepEqual(['en', 'de', 'fr', 'es', 'pt', 'nl', 'it', 'pt-br'].map((lang) => page.decimalMark(page.DATE_LOCALES[lang])), ['.', ',', ',', ',', ',', ',', ',', ',']);
  const typed = (text, before, mark = '.') => plain(page.typedAdjustment(text, before, mark));
  // As typed: a digit, the mark, two decimals.
  assert.deepEqual(typed('1', ''), { text: '1', refused: '' });
  assert.deepEqual(typed('1.', '1'), { text: '1.', refused: '' });
  assert.deepEqual(typed('1.2', '1.'), { text: '1.2', refused: '' });
  assert.deepEqual(typed('1.25', '1.2'), { text: '1.25', refused: '' });
  assert.deepEqual(typed('', '1'), { text: '', refused: '' });
  // A third decimal is refused as typed: the field stays as it was, and says at most two decimals.
  assert.deepEqual(typed('1.255', '1.25'), { text: '1.25', refused: 'adjustmentDecimals' });
  // Letters and any other character are refused; the digits and the mark among them stay.
  assert.deepEqual(typed('1a', '1'), { text: '1', refused: 'adjustmentError' });
  assert.deepEqual(typed('x', ''), { text: '', refused: 'adjustmentError' });
  assert.deepEqual(typed('-1', ''), { text: '1', refused: 'adjustmentError' });
  assert.deepEqual(typed(' 1.5 ', ''), { text: '1.5', refused: 'adjustmentError' });
  assert.deepEqual(typed('1.5x', '1.5'), { text: '1.5', refused: 'adjustmentError' });
  assert.deepEqual(typed('1e2', '1'), { text: '1', refused: 'adjustmentError' });
  // No number from 1.00 to 3.00 has a second digit before the mark, a second mark, or starts with the mark.
  assert.deepEqual(typed('12', '1'), { text: '1', refused: 'adjustmentError' });
  assert.deepEqual(typed('1.2.', '1.2'), { text: '1.2', refused: 'adjustmentError' });
  assert.deepEqual(typed('.', ''), { text: '', refused: 'adjustmentError' });
  // Only the language's mark is one: a comma in English and a point in German are any other character.
  assert.deepEqual(typed('1,', '1'), { text: '1', refused: 'adjustmentError' });
  assert.deepEqual(typed('1,', '1', ','), { text: '1,', refused: '' });
  assert.deepEqual(typed('1,25', '1,2', ','), { text: '1,25', refused: '' });
  assert.deepEqual(typed('1.', '1', ','), { text: '1', refused: 'adjustmentError' });
  assert.deepEqual(typed('1,255', '1,25', ','), { text: '1,25', refused: 'adjustmentDecimals' });

  // The typed text's number, and a stored number as the field writes it.
  assert.deepEqual(['', '1', '1.', '1.2', '1.25', '0'].map((text) => page.adjustmentValue(text, '.')), [null, 1, 1, 1.2, 1.25, 0]);
  assert.deepEqual(['1,', '1,25', '2,5'].map((text) => page.adjustmentValue(text, ',')), [1, 1.25, 2.5]);
  assert.deepEqual([null, 1, 1.5, 1.25, 3, 1.234].map((value) => page.adjustmentText(value, '.')), ['', '1.00', '1.50', '1.25', '3.00', '1.234']);
  assert.deepEqual([1.5, 1.234].map((value) => page.adjustmentText(value, ',')), ['1,50', '1,234']);

  // The range: required while travel is on, 1.00 to 3.00, at most two decimals.
  const wrongAt = (multiplier) => page.adjustmentWrong({ schemaVersion: 1, travel: { on: true, ...(multiplier === undefined ? {} : { travelTimeAdjustment: { multiplier } }) } });
  assert.deepEqual([undefined, 0, 0.99, 1, 1.25, 1.15, 2.5, 3, 3.01, 9, 1.234].map(wrongAt), ['empty', 'range', 'range', '', '', '', '', '', 'range', 'range', 'decimals']);
  assert.equal(page.adjustmentWrong({ schemaVersion: 1, travel: { on: true, travelTimeAdjustment: {} } }), 'empty');
  assert.equal(page.adjustmentWrong({ schemaVersion: 1, travel: { on: true, travelTimeAdjustment: { multiplier: '1.5' } } }), 'empty', 'a text is no number: nothing is read from it');
  assert.deepEqual([page.ADJUSTMENT_MIN, page.ADJUSTMENT_MAX, page.ADJUSTMENT_DECIMALS, page.PLACE_ADJUSTMENT], [1, 3, 2, '/travel/travelTimeAdjustment/multiplier']);
  // The sentence next to the field.
  const errorAt = (multiplier, words = w) => page.adjustmentError({ schemaVersion: 1, travel: { on: true, ...(multiplier === undefined ? {} : { travelTimeAdjustment: { multiplier } }) } }, words);
  assert.deepEqual([undefined, 0.5, 3.5, 1.234, 1.25].map((value) => errorAt(value)), ['Enter a number from 1.00 to 3.00.', 'Enter a number from 1.00 to 3.00.', 'Enter a number from 1.00 to 3.00.', 'Enter a number from 1.00 to 3.00 with at most two decimals.', '']);
  assert.equal(errorAt(undefined, page.WORDS.de), 'Geben Sie eine Zahl von 1,00 bis 3,00 ein.');

  // The draft: the number as Timefold's travelTimeAdjustment holds it; empty holds none.
  const config = { schemaVersion: 1, mode: 'dateRange', travel: { on: true } };
  page.setAdjustment(config, 1.25);
  assert.deepEqual(plain(config.travel), { on: true, travelTimeAdjustment: { multiplier: 1.25 } });
  assert.equal(page.adjustmentOf(config), 1.25);
  page.setAdjustment(config, null);
  assert.deepEqual(plain(config.travel), { on: true });
  assert.equal(page.adjustmentOf(config), null);
  // A number the field refuses does not stay in the draft once the field is gone; one it takes stays.
  page.setAdjustment(config, 5);
  page.setTravel(config, false);
  assert.deepEqual(plain(config.travel), { on: false });
  page.setTravel(config, true);
  page.setAdjustment(config, 1.5);
  page.setTravel(config, false);
  assert.deepEqual(plain(config.travel), { on: false, travelTimeAdjustment: { multiplier: 1.5 }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  page.setTravel(config, true);
  page.setAdjustment(config, 0.5);
  page.setMode(config, 'none', MODE_LIST);
  assert.deepEqual(plain(config.travel), { on: true, commuteStartMinutes: 30, commuteEndMinutes: 30 });

  // The words, in every language: the label, its hint, its two sentences and its info, each with the language's own mark.
  assert.equal(w.travelTimeAdjustment, 'Travel time adjustment');
  assert.equal(w.adjustmentHint, '1.00 to 3.00.');
  assert.equal(w.adjustmentExample, 'A {trip} min trip is planned as {planned} min.');
  assert.equal(w.adjustmentError, 'Enter a number from 1.00 to 3.00.');
  assert.equal(w.adjustmentDecimals, 'Enter a number from 1.00 to 3.00 with at most two decimals.');
  assert.equal(w.travelTimeAdjustmentInfo, 'Road travel times have no traffic in them. This number lengthens every trip to allow for it. 1.00: trips as the roads allow. Higher: longer trips, so fewer {works} fit in a day. Auto Schedule plans with the longer times and the board draws them.');
  assert.match(w.planTravelInfo, / Travel is worked out for places in the USA, Canada, Europe, Australia and New Zealand\.$/);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const mark = page.decimalMark(page.DATE_LOCALES[lang]);
    for (const key of ['adjustmentHint', 'adjustmentError', 'adjustmentDecimals', 'travelTimeAdjustmentInfo']) {
      assert.ok(words[key].includes('1' + mark + '00'), `${lang}.${key} writes 1.00 with the language's mark`);
      assert.ok(!words[key].includes('1' + (mark === '.' ? ',' : '.') + '00'), `${lang}.${key} has no other mark`);
    }
    for (const key of ['adjustmentHint', 'adjustmentError', 'adjustmentDecimals']) assert.ok(words[key].includes('3' + mark + '00'), `${lang}.${key} names the range's end`);
    // The hint is the range alone: the static example (1.25, 25% longer) is gone from every language.
    assert.ok(!/25/.test(words.adjustmentHint) && !/%/.test(words.adjustmentHint) && words.adjustmentHint.endsWith('3' + mark + '00.'), `${lang}.adjustmentHint holds the range only`);
    assert.ok(!/1[.,]25|25\s?%/.test(JSON.stringify([words.adjustmentHint, words.adjustmentExample, words.adjustmentError, words.adjustmentDecimals])), `${lang} holds no fixed example`);
    // The worked example: one sentence with its two numbers, each once, in minutes written "min", with no number of its own.
    assert.deepEqual(words.adjustmentExample.match(/\{\w+\}/g), ['{trip}', '{planned}'], `${lang}.adjustmentExample names the trip, then what is planned`);
    assert.equal(words.adjustmentExample.match(/\} min(?![a-z])/g).length, 2, `${lang}.adjustmentExample writes minutes as min`);
    assert.ok(!/\d/.test(words.adjustmentExample) && /\.$/.test(words.adjustmentExample), `${lang}.adjustmentExample holds no number of its own`);
    assert.ok(words.travelTimeAdjustmentInfo.includes('{works}'), `${lang}.travelTimeAdjustmentInfo names the work`);
    assert.ok(!/Azure/.test(JSON.stringify(words)), `${lang} names no Azure Maps`);
  }

  // The worked example under the field: a 20 minute trip with the number in the box, rounded half up to whole minutes.
  const travelAt = (multiplier) => ({ schemaVersion: 1, travel: { on: true, ...(multiplier === undefined ? {} : { travelTimeAdjustment: { multiplier } }) } });
  const exampleAt = (multiplier, words = w) => page.adjustmentExample(travelAt(multiplier), words);
  const hintAt = (multiplier, words = w) => page.adjustmentHintText(travelAt(multiplier), words);
  assert.equal(page.EXAMPLE_TRIP_MINUTES, 20);
  assert.deepEqual([1, 1.25, 1.33, 2, 3].map((value) => exampleAt(value)), ['A 20 min trip is planned as 20 min.', 'A 20 min trip is planned as 25 min.', 'A 20 min trip is planned as 27 min.', 'A 20 min trip is planned as 40 min.', 'A 20 min trip is planned as 60 min.']);
  // Each step of the range is exact: 1.02 is 20.4 and stays 20, 1.03 is 20.6 and goes to 21, 2.99 is 59.8 and goes to 60.
  assert.deepEqual([1.02, 1.03, 1.1, 1.13, 1.5, 2.99].map((value) => page.adjustedWhole(20, value)), [20, 21, 22, 23, 30, 60]);
  for (let hundredths = 100; hundredths <= 300; hundredths += 1) assert.equal(page.adjustedWhole(20, hundredths / 100), Math.floor((20 * hundredths + 50) / 100), `20 min at ${hundredths / 100}`);
  // While typed: "1." is 1, "1.2" is 1.2.
  assert.deepEqual(['1.', '1.2', '1.25'].map((text) => exampleAt(page.adjustmentValue(text, '.'))), ['A 20 min trip is planned as 20 min.', 'A 20 min trip is planned as 24 min.', 'A 20 min trip is planned as 25 min.']);
  // The hint: the range, then the example. Empty, out of range or with too many decimals: no example, and the hint is the range alone.
  assert.equal(hintAt(1.25), '1.00 to 3.00. A 20 min trip is planned as 25 min.');
  assert.deepEqual([undefined, 0, 0.99, 3.01, 3.5, 1.234].map((value) => exampleAt(value)), ['', '', '', '', '', '']);
  assert.deepEqual([undefined, 3.5, 1.234].map((value) => hintAt(value)), ['1.00 to 3.00.', '1.00 to 3.00.', '1.00 to 3.00.']);
  assert.equal(page.adjustmentExample({ schemaVersion: 1, travel: { on: true, travelTimeAdjustment: { multiplier: '1.5' } } }, w), '', 'a text is no number: no example');
  // A comma-decimal language: the box's "1,33" is 1.33; the hint keeps the language's mark and the example its own words.
  assert.equal(page.decimalMark(page.DATE_LOCALES.de), ',');
  assert.equal(hintAt(page.adjustmentValue('1,33', ','), page.WORDS.de), '1,00 bis 3,00. Eine Fahrt von 20 min wird mit 27 min geplant.');
  assert.equal(hintAt(page.adjustmentValue('1,25', ','), page.WORDS.fr), 'De 1,00 à 3,00. Un trajet de 20 min est compté 25 min.');
  assert.equal(hintAt(undefined, page.WORDS.de), '1,00 bis 3,00.');
  for (const [lang, words] of Object.entries(page.WORDS)) assert.match(exampleAt(1.33, words), /^[^{}\d]* 20 min [^{}\d]*27 min[^{}\d]*\.$/, `${lang}: the example for 1.33`);
  // The rule is the one the solver and the board lengthen a road time by: the contract's rows with no extra time between two places.
  const adjusted = JSON.parse(readFileSync(new URL('../../chrona-contracts/cases/travel/adjustment/adjusted-seconds.json', import.meta.url), 'utf8')).cases.filter((one) => one.extraTime === 'PT0S' && one.samePlace === false);
  assert.ok(adjusted.length >= 10, 'the contract holds the rounding rows');
  for (const one of adjusted) assert.equal(page.adjustedWhole(one.roadSeconds, one.multiplier), one.adjustedSeconds, one.why);
  for (const [time, factor] of [[1.5, 1.25], [-1, 1.25], [20, 0], [20, -1], [20, NaN], [20, Infinity], [20, 1e-7]]) assert.throws(() => page.adjustedWhole(time, factor), `${time} at ${factor} is refused`);

  // The shell's wrong value on Connect: Save draft is off with the field named, empty or out of range alike, and Next waits on the same sentence.
  // The server's check says the same of the draft: the factor is to set while empty, to fix while out of range.
  for (const [travel, kind] of [[{ on: true }, 'set'], [{ on: true, travelTimeAdjustment: { multiplier: 3.5 } }, 'fix']]) {
    const dirty = page.edited(firstDraft(), (draft) => { draft.mode = 'dateRange'; draft.travel = travel; });
    assert.notEqual(page.adjustmentWrong(page.configNow(dirty)), '');
    const held = footer('connect', dirty, { read: 'done', kind, sentence: 'Enter a number from 1.00 to 3.00.', failure: null }, { wrong: { label: w.travelTimeAdjustment } });
    assert.deepEqual(held.status, { tone: 'bad', text: 'Fix Travel time adjustment to save.', id: 'save-why' });
    assert.deepEqual([held.link, held.save, held.primary.enabled, held.primary.describedBy], ['goToIt', { enabled: false, describedBy: 'save-why' }, false, 'save-why']);
  }

  // A problem at the factor leads to its field, named as the field names itself; a changed factor reads with two decimals.
  assert.deepEqual(plain(page.placeTarget('/travel/travelTimeAdjustment/multiplier')), { kind: 'connect', field: 'adjustment' });
  assert.deepEqual(plain(page.placeTarget('/travel/on')), { kind: 'connect', field: 'travel' });
  assert.equal(page.placeLabel('/travel/travelTimeAdjustment/multiplier', REVIEW_NAMES, w), 'Travel time adjustment');
  const change = { place: '/travel/travelTimeAdjustment/multiplier', step: 'connect', setting: 'travelTimeAdjustment', was: { kind: 'multiplier', multiplier: 1.2 }, now: { kind: 'multiplier', multiplier: 1.25 } };
  assert.deepEqual([page.changeLabel(change, REVIEW_NAMES, w), page.saidText(change.was, false, 'en-GB', w), page.saidText(change.now, true, 'en-GB', w)], ['Travel time adjustment', '1.20', '1.25']);
  assert.deepEqual([page.changeLabel(change, REVIEW_NAMES, page.WORDS.de), page.saidText(change.now, true, 'de-DE', page.WORDS.de)], ['Wegezeitanpassung', '1,25']);
  assert.equal(page.saidText(undefined, false, 'en-GB', w), w.rvNotSet, 'a factor first set had none');
});

test('Connect: the two commute allowances are whole minutes from 0 to 240, start at 30, are required while travel is on, and are worded', () => {
  // Matt 2026-11-23: "We need 2 settings"; "I think on resource level requires to much data entry and can be a source of confusion".
  const config = { schemaVersion: 1, mode: 'dateRange', travel: { on: false, travelTimeAdjustment: { multiplier: 1 } }, resources: {} };
  page.setTravel(config, true);
  assert.deepEqual(plain(page.COMMUTE_PARTS).map((part) => [page.commuteOf(config, part), page.commuteText(config, part), page.commuteWrong(config, part)]), [[30, '30', ''], [30, '30', '']]);
  // The hint says what the number does, worked out from it as Travel time adjustment's is.
  assert.equal(page.commuteHintText(config, 'commuteStartMinutes', w), 'Whole minutes from 0 to 240. With 30 min, a 45 min first trip uses 15 min of working time.');
  assert.equal(page.commuteHintText(config, 'commuteEndMinutes', page.WORDS.de), 'Ganze Minuten von 0 bis 240. Bei 30 min zählen von 45 min Heimfahrt nur 15 min als Arbeitszeit.');
  // A depot team sets 0: that trip counts in full.
  page.setCommute(config, 'commuteStartMinutes', '0');
  assert.deepEqual([page.commuteOf(config, 'commuteStartMinutes'), page.commuteWrong(config, 'commuteStartMinutes')], [0, '']);
  assert.equal(page.commuteHintText(config, 'commuteStartMinutes', w), 'Whole minutes from 0 to 240. 0: the whole trip is working time.');
  // As typed: digits stay; anything else is refused; a fourth digit leaves the box as it was.
  assert.deepEqual(plain(page.typedCommute('45', '4')), { digits: '45', refused: false });
  assert.deepEqual(plain(page.typedCommute('4a5', '4')), { digits: '45', refused: true });
  assert.deepEqual(plain(page.typedCommute('2400', '240')), { digits: '240', refused: true });
  // Over 240 is worded; cleared, the box says one is needed and nothing is put back.
  page.setCommute(config, 'commuteEndMinutes', '241');
  assert.deepEqual([page.commuteWrong(config, 'commuteEndMinutes'), page.commuteError(config, 'commuteEndMinutes', w)], ['range', 'Enter whole minutes from 0 to 240.']);
  page.setCommute(config, 'commuteEndMinutes', '');
  assert.deepEqual([page.commuteOf(config, 'commuteEndMinutes'), page.commuteWrong(config, 'commuteEndMinutes'), page.commuteError(config, 'commuteEndMinutes', w)], [null, 'empty', 'Enter the minutes, or 0 to make the whole trip working time.']);
  // Off, a number out of range does not stay; switched on again, the empty one starts at 30 and the 0 is kept.
  page.setCommute(config, 'commuteEndMinutes', '500');
  page.setTravel(config, false);
  assert.equal(page.commuteOf(config, 'commuteEndMinutes'), null);
  page.setTravel(config, true);
  assert.deepEqual([page.commuteOf(config, 'commuteStartMinutes'), page.commuteOf(config, 'commuteEndMinutes')], [0, 30]);
  // The server's problems are worded at their fields.
  assert.deepEqual(['commute_start_not_set', 'commute_end_not_set', 'commute_minutes_out_of_range'].map((code) => page.PROBLEM_WORDS[code]), ['commuteEmpty', 'commuteEmpty', 'commuteError']);
  // A change of either says its minutes.
  assert.equal(page.changeLabel({ setting: 'commuteStart' }, { work: 'Job' }, w), 'Commute allowance at the start');
  // A problem's place leads to its own box.
  assert.deepEqual(plain(page.placeTarget('/travel/commuteEndMinutes')), { kind: 'connect', field: 'commuteEndMinutes' });
  assert.equal(page.placeLabel('/travel/commuteStartMinutes', { work: 'Job' }, w), 'Commute allowance at the start');
  assert.equal(page.saidText({ kind: 'minutes', minutes: 0 }, true, 'en', w), '0 minutes');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const key of ['commuteStart', 'commuteEnd', 'commuteStartInfo', 'commuteEndInfo', 'commuteHint', 'commuteStartExample', 'commuteEndExample', 'commuteZeroExample', 'commuteError', 'commuteEmpty']) {
      const text = page.fill(words[key], { minutes: '30', resource: 'Technician', trip: '45', work: 'Job', works: 'Jobs' });
      assert.ok(text && !/[{}]/.test(text), `${lang}.${key}`);
      if (lang === 'en') assert.ok(!/(person|people|employee)s?/i.test(text), key);
    }
    // The per-resource rows and their record cause are gone.
    for (const key of ['f_commuteStart', 'f_commuteEnd', 'i_commuteStart', 'i_commuteEnd', 'n_commuteStart', 'n_commuteEnd', 'rpCommute']) assert.equal(words[key], undefined, `${lang}.${key}`);
  }
  assert.equal(page.RECORD_WORDS.commute_allowance_out_of_range, undefined);
});

test('Connect: Longest trip takes digits only, a whole number from 5 minutes to 10 hours, and empty is no limit', () => {
  // As typed: digits stay; anything else is refused; a fifth digit leaves the field as it was.
  assert.deepEqual(plain(page.typedTrip('45', '4')), { digits: '45', refused: false });
  assert.deepEqual(plain(page.typedTrip('4a', '4')), { digits: '4', refused: true });
  assert.deepEqual(plain(page.typedTrip('1.5', '1')), { digits: '15', refused: true });
  assert.deepEqual(plain(page.typedTrip('-3', '')), { digits: '3', refused: true });
  assert.deepEqual(plain(page.typedTrip(' 90 min', '')), { digits: '90', refused: true });
  assert.deepEqual(plain(page.typedTrip('12345', '1234')), { digits: '1234', refused: true });
  assert.deepEqual(plain(page.typedTrip('', '5')), { digits: '', refused: false });

  const config = { schemaVersion: 1, mode: 'dateRange', travel: { on: true } };
  assert.deepEqual([page.tripText(config), page.tripUnit(config), page.tripWrong(config)], ['', 'minutes', false], 'Minutes at first; empty is no limit');
  page.setTrip(config, '45');
  assert.deepEqual(plain(config.travel), { on: true, longestTrip: { amount: 45, unit: 'minutes' } });
  const wrongAt = (amount, unit) => page.tripWrong({ schemaVersion: 1, travel: { longestTrip: { amount, unit } } });
  assert.deepEqual([0, 4, 5, 600, 601].map((amount) => wrongAt(amount, 'minutes')), [true, true, false, false, true]);
  assert.deepEqual([0, 1, 10, 11].map((amount) => wrongAt(amount, 'hours')), [true, false, false, true]);
  // The unit: Hours keeps the number; 45 hours is outside the range, and the draft still holds what was typed.
  page.setTripUnit(config, 'hours');
  assert.deepEqual([plain(config.travel.longestTrip), page.tripWrong(config), page.tripText(config), page.tripUnit(config)], [{ amount: 45, unit: 'hours' }, true, '45', 'hours']);
  // Empty again: no limit. Hours stays picked; back on Minutes nothing is kept.
  page.setTrip(config, '');
  assert.deepEqual([plain(config.travel), page.tripWrong(config), page.tripUnit(config)], [{ on: true, longestTrip: { unit: 'hours' } }, false, 'hours']);
  page.setTripUnit(config, 'minutes');
  assert.deepEqual(plain(config.travel), { on: true });
  page.setTrip(config, '007');
  assert.deepEqual([config.travel.longestTrip.amount, page.tripText(config)], [7, '7']);

  // A number the field refuses does not stay in the draft once the field is gone; one it takes stays.
  page.setTrip(config, '3');
  page.setTravel(config, false);
  assert.deepEqual(plain(config.travel), { on: false });
  // The switch started the factor at 1.00 when it went on again: the trip's number alone is what this part follows.
  page.setTravel(config, true);
  page.setTrip(config, '30');
  page.setTravel(config, false);
  assert.deepEqual(plain(config.travel), { on: false, travelTimeAdjustment: { multiplier: 1 }, longestTrip: { amount: 30, unit: 'minutes' }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  page.setTravel(config, true);
  page.setTrip(config, '700');
  page.setMode(config, 'none', MODE_LIST);
  assert.deepEqual(plain(config.travel), { on: true, travelTimeAdjustment: { multiplier: 1 }, commuteStartMinutes: 30, commuteEndMinutes: 30 });
  // A trip saved elsewhere with a number and no unit shows no unit: the server says to pick one.
  assert.equal(page.tripUnit({ schemaVersion: 1, travel: { longestTrip: { amount: 30 } } }), '');

  // The shell's wrong value on Connect: Save draft is off with the field named, and Next waits on the same sentence.
  const dirty = page.edited(firstDraft(), (draft) => { draft.mode = 'dateRange'; draft.travel = { on: true, longestTrip: { amount: 3, unit: 'minutes' } }; });
  const toFix = { read: 'done', kind: 'fix', sentence: 'Enter a whole number, from 5 minutes to 10 hours.', failure: null };
  const held = footer('connect', dirty, toFix, { wrong: { label: 'Longest trip to a work order' } });
  assert.deepEqual(held.status, { tone: 'bad', text: 'Fix Longest trip to a work order to save.', id: 'save-why' });
  assert.deepEqual([held.link, held.save, held.primary.enabled, held.primary.describedBy], ['goToIt', { enabled: false, describedBy: 'save-why' }, false, 'save-why']);
});

test('Connect: each problem and each refusal is worded from its code and parameters, in the user’s language', () => {
  const problem = (code, place, parameters) => ({ code, place, kind: 'toFix', sentence: 'The server’s English sentence.', ...(parameters ? { parameters } : {}) });
  const lookup = [{ name: 'resource', value: 'Technician' }, { name: 'resourceTable', value: 'fsdemo_technician' }, { name: 'workTable', value: 'account' }];
  const cases = [
    ['resource_table_not_set', undefined, 'Pick the table with the resources you schedule, such as Technician.'],
    ['work_table_not_set', undefined, 'Pick the table with the work to schedule, such as Work order.'],
    ['mode_not_set', undefined, 'Pick how Auto Schedule plans this work.'],
    ['longest_trip_unit_not_set', undefined, 'Pick minutes or hours for the longest trip.'],
    ['longest_trip_out_of_range', [{ name: 'minMinutes', value: '5' }, { name: 'maxMinutes', value: '600' }], 'Enter a whole number, from 5 minutes to 10 hours.'],
    // The factor's three codes at /travel/travelTimeAdjustment/multiplier, each with min, max and decimals (AdapterSupport.cs).
    ['travel_time_adjustment_not_set', [{ name: 'min', value: '1.00' }, { name: 'max', value: '3.00' }, { name: 'decimals', value: '2' }], 'Enter a number from 1.00 to 3.00.'],
    ['travel_time_adjustment_out_of_range', [{ name: 'min', value: '1.00' }, { name: 'max', value: '3.00' }, { name: 'decimals', value: '2' }], 'Enter a number from 1.00 to 3.00.'],
    ['travel_time_adjustment_too_many_decimals', [{ name: 'min', value: '1.00' }, { name: 'max', value: '3.00' }, { name: 'decimals', value: '2' }], 'Enter a number from 1.00 to 3.00 with at most two decimals.'],
    // The commute allowances' codes at /travel/commuteStartMinutes and /travel/commuteEndMinutes (AdapterSupport.cs).
    ['commute_start_not_set', undefined, 'Enter the minutes, or 0 to make the whole trip working time.'],
    ['commute_end_not_set', undefined, 'Enter the minutes, or 0 to make the whole trip working time.'],
    ['commute_minutes_out_of_range', [{ name: 'minutes', value: '500' }, { name: 'max', value: '240' }], 'Enter whole minutes from 0 to 240.'],
    ['work_table_is_resource_table', undefined, 'The work table can’t be the resource table.'],
    ['work_table_no_lookup', lookup, 'No lookup to Technician, so it can’t hold the assignment.'],
    ['table_not_found', [{ name: 'table', value: 'new_gone' }], 'The table new_gone no longer exists.'],
    ['table_not_supported', [{ name: 'table', value: 'new_partnerjob' }], 'Virtual and external tables aren’t supported.'],
    ['table_kind_unknown', [{ name: 'table', value: 'new_odd' }], 'Dataverse didn’t say what kind of table this is.'],
  ];
  // Every code the server gives a Connect problem (AdapterSupport.cs) has the page's words, in every language.
  assert.deepEqual(Object.keys(page.PROBLEM_WORDS).sort(), cases.map((one) => one[0]).sort());
  for (const [code, parameters, english] of cases) {
    assert.equal(page.problemText(problem(code, '/x', parameters), w), english, code);
    assert.equal(page.codeKnown(code), true);
    for (const [lang, words] of Object.entries(page.WORDS)) {
      const text = page.problemText(problem(code, '/x', parameters), words);
      assert.ok(text && !/[{}]/.test(text), `${lang} words ${code} with its values`);
      if (lang !== 'en') assert.notEqual(text, 'The server’s English sentence.', `${lang} has its own words for ${code}`);
    }
  }
  assert.equal(page.problemText(problem('work_table_no_lookup', '/workTable', lookup), page.WORDS.de), 'Keine Suchspalte zu Technician, daher kann sie die Zuweisung nicht speichern.');
  // A code the page does not know, or a known one without the value it names, shows the server's sentence.
  assert.equal(page.problemText(problem('column_deleted', '/work/fields/start'), page.WORDS.de), 'The server’s English sentence.');
  assert.equal(page.codeKnown('column_deleted'), false);
  assert.equal(page.codeKnown('constructor'), false);
  assert.equal(page.problemText(problem('table_not_found', '/workTable'), w), 'The server’s English sentence.');

  // A problem shows at its setting, or over it.
  const found = [problem('table_not_found', '/workTable'), problem('longest_trip_unit_not_set', '/travel/longestTrip/unit'), problem('mode_not_set', '/mode')];
  assert.deepEqual(plain(page.problemsAt(found, '/travel/longestTrip')).map((one) => one.code), ['longest_trip_unit_not_set']);
  assert.deepEqual(plain(page.problemsAt(found, '/workTable')).map((one) => one.code), ['table_not_found']);
  assert.equal(page.problemsAt(found, '/resourceTable').length, 0);
  // The factor's problem shows at its own field, and not at Longest trip; a value that is no number shows the server's sentence there.
  const factor = [problem('travel_time_adjustment_not_set', '/travel/travelTimeAdjustment/multiplier'), problem('wrong_value_type', '/travel/travelTimeAdjustment/multiplier')];
  assert.deepEqual(plain(page.problemsAt(factor, page.PLACE_ADJUSTMENT)).map((one) => page.problemText(one, w)), ['Enter a number from 1.00 to 3.00.', 'The server’s English sentence.']);
  assert.equal(page.problemsAt(factor, page.PLACE_TRIP).length, 0);
  assert.equal(page.problemsAt(found, '/work').length, 0, 'a place is matched whole, not by its first letters');
});

test('Connect: the check’s answer is read whole or not at all; Connect is Done only on a clean check with both tables’ records', () => {
  const five = { count: 5, first: ['Ana', 'Ben', 'Chloe', 'Dev', 'Emil'].map((name) => ({ id: name, name })) };
  const many = { count: 43, first: [1, 2, 3, 4, 5].map((n) => ({ id: 'w' + n, name: 'WO-100' + n })) };
  const answer = (more = {}) => ({ sequence: 1, scope: { section: 'connect' }, status: { canActivate: false, toSet: 0, toFix: 0 }, setupProblems: [], recordProblems: [], defaultsUsed: [], warnings: [], records: { resource: five, work: many }, ...more });
  const read = page.checkOf(answer(), 'fsdemo_technician', 'fsdemo_workorder');
  assert.deepEqual(plain(read.check), { state: 'done', toSet: 0, toFix: 0, problems: [], resource: five, work: many, resourceOf: 'fsdemo_technician', workOf: 'fsdemo_workorder', failure: null });
  assert.equal(read.continuation, '');
  // The record line: the count when the server has it, and that the first five show; no count it does not have.
  assert.equal(page.recordsLine(five, w), '5 records.');
  assert.equal(page.recordsLine(many, w), '43 records. Showing the first 5.');
  assert.equal(page.recordsLine({ count: 1, first: [{ id: 'a', name: 'Ana' }] }, w), '1 record.');
  assert.equal(page.recordsLine({ count: 0, first: [] }, w), 'No records.');
  assert.equal(page.recordsLine({ first: many.first }, w), 'Counting the records… Showing the first 5.');
  assert.equal(page.recordsLine(many, page.WORDS.de), '43 Datensätze. Die ersten 5 werden angezeigt.');
  // While a count goes on, the answer carries a continuation and no count.
  const counting = page.checkOf(answer({ records: { resource: five, work: { first: many.first } }, continuation: 'counts:abc' }), 'fsdemo_technician', 'fsdemo_workorder');
  assert.deepEqual([counting.continuation, counting.check.work.count], ['counts:abc', undefined]);

  // Not read as a pass: no counts, no problems list, counts that do not match the problems, a missing count with no
  // continuation, and no records for a picked table that nothing is wrong with.
  const unread = (value, resource = 'fsdemo_technician', work = 'fsdemo_workorder') => page.checkOf(value, resource, work);
  assert.equal(unread(answer({ status: {} })), null);
  assert.equal(unread(answer({ setupProblems: undefined })), null);
  assert.equal(unread(answer({ status: { toSet: 1, toFix: 0 } })), null);
  assert.equal(unread(answer({ records: { resource: five, work: { first: many.first } } })), null);
  assert.equal(unread(answer({ records: { resource: five } })), null);
  assert.equal(unread(answer({ records: undefined })), null);
  assert.equal(unread(answer({ continuation: '' })), null);
  assert.equal(unread(answer({ setupProblems: [{ code: 'x' }], status: { toSet: 0, toFix: 1 } })), null);
  // A table with a problem has no records to show, and that is the answer; one table picked is checked alone.
  const gone = [{ code: 'table_not_found', place: '/workTable', kind: 'toFix', sentence: 'The table new_gone no longer exists.', parameters: [{ name: 'table', value: 'new_gone' }] }];
  const partly = unread(answer({ status: { toSet: 0, toFix: 1 }, setupProblems: gone, records: { resource: five } }), 'fsdemo_technician', 'new_gone');
  assert.deepEqual([partly.check.toFix, partly.check.work, partly.check.resource.count], [1, null, 5]);
  const alone = unread(answer({ status: { toSet: 2, toFix: 0 }, setupProblems: [{ code: 'work_table_not_set', place: '/workTable', kind: 'toSet', sentence: 's' }, { code: 'mode_not_set', place: '/mode', kind: 'toSet', sentence: 's' }], records: { resource: five } }), 'fsdemo_technician', '');
  assert.deepEqual([alone.check.toSet, alone.check.work], [2, null]);

  // Connect's state for the tab and the footer.
  const list = (state, failure = null) => ({ state, tables: state === 'done' ? TABLES : [], failure, asked: '' });
  const down = { kind: 'down', code: 'network', sentence: 'Couldn’t read your tables. Dataverse didn’t answer.' };
  const state = (picked, resources, work, check) => plain(page.connectOf(picked, true, resources, work, check, w));
  assert.deepEqual(state(true, list('done'), list('done'), read.check), { read: 'done', kind: 'done', sentence: '', failure: null });
  assert.deepEqual(state(true, list('done'), list('done'), { ...read.check, state: 'loading' }), { read: 'loading', kind: 'set', sentence: '', failure: null });
  assert.deepEqual(state(true, list('done'), list('loading'), read.check).read, 'loading');
  assert.deepEqual(state(true, list('done'), list('done'), partly.check), { read: 'done', kind: 'fix', sentence: 'The table new_gone no longer exists.', failure: null });
  // To fix after a failed read, whichever read failed.
  assert.deepEqual(state(true, list('failed', down), list('done'), read.check), { read: 'failed', kind: 'fix', sentence: '', failure: down });
  assert.deepEqual(state(true, list('done'), list('failed', down), read.check).kind, 'fix');
  assert.deepEqual(state(true, list('done'), list('done'), { ...page.NO_CHECK, state: 'failed', failure: down }).kind, 'fix');
  // Not everything picked yet: To set, or To fix when the check found a picked table wrong.
  assert.deepEqual(state(false, list('done'), list('done'), alone.check), { read: 'idle', kind: 'set', sentence: '', failure: null });
  assert.deepEqual(state(false, list('done'), list('done'), partly.check).kind, 'fix');
  assert.deepEqual(plain(page.connectOf(false, false, list('done'), page.NO_LIST, page.NO_CHECK, w)), { read: 'idle', kind: 'set', sentence: '', failure: null });
});

test('toasts: a plain one leaves after 4 seconds; one with Undo stays until it is dismissed', () => {
  assert.equal(page.TOAST_MS, 4000);
  assert.equal(page.toastTimeout(false), 4000);
  assert.equal(page.toastTimeout(true), -1);
});

// ------------------------------------------------------------ the two table steps (slice S5a; setup-pages.md sections 3, 5, 7.2 and 8.2)
// The modes as chr_AdapterDescribe lists them (AdapterModes in AdapterDescribePlugin.cs).
const reads = (field, required, usedBy, when, ...accepts) => ({ field, required, use: 'read', usedBy, accepts, fixedValue: true, modifiers: true, when });
const written = (field, required, use, ...accepts) => ({ field, required, use, usedBy: 'boardAndAutoSchedule', accepts, fixedValue: false, modifiers: false, when: 'always' });
const onBoard = (field) => ({ ...field, usedBy: 'board' });
function modeLike(mode) {
  const plans = mode !== 'none';
  const ranged = mode === 'dateRange';
  const resourceFields = [reads('name', true, 'board', 'always', 'text'), reads('group', false, 'board', 'always', 'text'), reads('subgroup', false, 'board', 'always', 'text')];
  const workFields = [reads('label', true, 'board', 'always', 'text')];
  // None holds what places a work item on the board, as Fixed date reads and writes it; the board alone uses it.
  if (!plans) workFields.push(onBoard(written('assignment', true, 'written', 'record')), reads('start', true, 'board', 'always', 'dateTime'), reads('end', true, 'board', 'always', 'dateTime'), onBoard(written('pinned', false, 'readAndWritten', 'boolean')));
  if (plans) {
    resourceFields.push(reads('startLatitude', true, 'autoSchedule', 'travelOn', 'number'), reads('startLongitude', true, 'autoSchedule', 'travelOn', 'number'), reads('endLatitude', true, 'autoSchedule', 'endLocationOther', 'number'), reads('endLongitude', true, 'autoSchedule', 'endLocationOther', 'number'));
    workFields.push(written('assignment', true, 'written', 'record'));
    workFields.push(ranged ? written('start', true, 'written', 'dateTime') : reads('start', true, 'boardAndAutoSchedule', 'always', 'dateTime'));
    workFields.push(ranged ? written('end', true, 'written', 'dateTime') : reads('end', true, 'boardAndAutoSchedule', 'always', 'dateTime'));
    workFields.push(written('pinned', false, 'readAndWritten', 'boolean'));
    if (ranged) workFields.push(reads('duration', true, 'autoSchedule', 'always', 'duration'), reads('windowStart', true, 'autoSchedule', 'always', 'dateTime', 'date'), reads('windowEnd', true, 'autoSchedule', 'always', 'dateTime', 'date'));
    workFields.push(reads('latitude', true, 'autoSchedule', 'travelOn', 'number'), reads('longitude', true, 'autoSchedule', 'travelOn', 'number'));
    if (ranged) workFields.push(reads('overhead', false, 'autoSchedule', 'travelOn', 'duration'));
    workFields.push(reads('priority', false, 'autoSchedule', 'always', 'number'));
  }
  return { mode, autoSchedule: plans, travel: plans, availability: plans, skills: plans, preferences: plans, resourceFields, workFields };
}
const ALL_MODES = ['none', 'fixedDate', 'dateRange'].map(modeLike);
const keysOf = (groups) => plain(groups).map((group) => group.usedBy + ': ' + group.rows.map((one) => one.key).join(' '));
const withMode = (mode, more = {}) => ({ ...CONNECTED, mode, ...more });

test('the table steps: the sections and the rows a mode shows, grouped by what uses the field', () => {
  // With None only Which and Fields show; a mode that plans adds Availability and Skills, or the preferences and Required skills.
  assert.deepEqual(plain(page.sectionsOf('resources', ALL_MODES[0])), ['which', 'fields']);
  assert.deepEqual(plain(page.sectionsOf('work', ALL_MODES[0])), ['which', 'fields']);
  assert.deepEqual(plain(page.sectionsOf('resources', ALL_MODES[1])), ['which', 'fields', 'availability', 'skills']);
  assert.deepEqual(plain(page.sectionsOf('work', ALL_MODES[2])), ['which', 'fields', 'preferences', 'requiredSkills']);
  // Up and Down move between the rail's items and stop at its ends.
  const rail = ['which', 'fields', 'availability', 'skills'];
  assert.deepEqual([page.railMove(rail, 'which', 'ArrowDown'), page.railMove(rail, 'skills', 'ArrowDown'), page.railMove(rail, 'which', 'ArrowUp'), page.railMove(rail, 'fields', 'End'), page.railMove(rail, 'skills', 'Home'), page.railMove(rail, 'fields', 'x')], ['fields', 'skills', 'which', 'skills', 'which', 'fields']);

  // None: the names, and what places a work item on the board, in one Board group.
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('none'), ALL_MODES)), ['board: name group subgroup']);
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('none'), ALL_MODES)), ['board: label assignment start end pinned']);
  // The info of a field only the board uses says nothing of Auto Schedule or of a plan; the planning modes keep their words.
  const infoKeys = (mode) => ALL_MODES.filter((one) => one.mode === mode)[0].workFields.filter((field) => ['assignment', 'start', 'end', 'pinned'].indexOf(field.field) >= 0)
    .map((field) => page.fieldInfoKey(field.field, field.field === 'start' || field.field === 'end' ? field.field + (field.use === 'read' ? 'Read' : 'Written') : field.field, field.usedBy, w));
  assert.deepEqual(infoKeys('none'), ['i_assignmentBoard', 'i_startReadBoard', 'i_endRead', 'i_pinnedBoard']);
  assert.deepEqual(infoKeys('fixedDate'), ['i_assignment', 'i_startRead', 'i_endRead', 'i_pinned']);
  assert.deepEqual(infoKeys('dateRange'), ['i_assignment', 'i_startWritten', 'i_endWritten', 'i_pinned']);
  assert.deepEqual(['startLatitude', 'endLongitude', 'latitude'].map((field) => page.fieldInfoKey(field, field, 'autoSchedule', w)), ['i_startPlace', 'endLocationInfo', 'i_location']);
  for (const key of infoKeys('none')) {
    assert.ok(!/Auto Schedule|applies a plan/.test(w[key]), key);
    for (const [lang, words] of Object.entries(page.WORDS)) assert.ok(words[key], lang + ' ' + key);
  }
  // Fixed date with travel: the start's coordinates and End location's choice; the end's coordinates only with Other columns.
  const travel = { travel: { on: true } };
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', travel), ALL_MODES)), ['board: name group subgroup', 'autoSchedule: startLatitude startLongitude endLocation']);
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', { ...travel, resources: { endLocation: 'otherColumns' } }), ALL_MODES)), ['board: name group subgroup', 'autoSchedule: startLatitude startLongitude endLocation endLatitude endLongitude']);
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', { ...travel, resources: { endLocation: 'sameAsStart' } }), ALL_MODES)), ['board: name group subgroup', 'autoSchedule: startLatitude startLongitude endLocation']);
  const zoned = ALL_MODES.map((mode) => (mode.mode === 'fixedDate' ? { ...mode, resourceFields: mode.resourceFields.concat([{ ...mode.resourceFields[0], field: 'timeZone', required: false, usedBy: 'autoSchedule', when: 'always' }]) } : mode));
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', travel), zoned)), ['board: name group subgroup', 'autoSchedule: startLatitude startLongitude endLocation timeZone']);
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', { ...travel, resources: { endLocation: 'otherColumns' } }), zoned)), ['board: name group subgroup', 'autoSchedule: startLatitude startLongitude endLocation endLatitude endLongitude timeZone']);
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', { travel: { on: false } }), zoned)), ['board: name group subgroup', 'autoSchedule: timeZone']);
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('fixedDate', travel), ALL_MODES)), ['board: label', 'boardAndAutoSchedule: assignment start end pinned', 'autoSchedule: latitude longitude priority']);
  // Travel off: no coordinates and no End location.
  assert.deepEqual(keysOf(page.fieldGroups('resources', withMode('fixedDate', { travel: { on: false } }), ALL_MODES)), ['board: name group subgroup']);
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('fixedDate', { travel: { on: false } }), ALL_MODES)), ['board: label', 'boardAndAutoSchedule: assignment start end pinned', 'autoSchedule: priority']);
  // Date range: Duration and the time window, and Overhead on arrival while travel is on.
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('dateRange', travel), ALL_MODES)), ['board: label', 'boardAndAutoSchedule: assignment start end pinned', 'autoSchedule: duration windowStart windowEnd latitude longitude overhead priority']);
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('dateRange', { travel: { on: false } }), ALL_MODES)), ['board: label', 'boardAndAutoSchedule: assignment start end pinned', 'autoSchedule: duration windowStart windowEnd priority']);
  // A mode the setup does not list shows no row: nothing is offered unasked.
  assert.deepEqual(keysOf(page.fieldGroups('work', withMode('fixedDate'), [ALL_MODES[0]])), []);

  // The draft's values: a pick keeps the field's modifiers and its end date's answer; Not used clears them; a fixed value takes none.
  const config = withMode('dateRange', travel);
  page.putValue(config, 'work', 'windowEnd', { path: { steps: [], column: 'fsdemo_duedate' }, modifiers: [{ trim: {} }], endDateIncluded: true });
  page.pickColumn(config, 'work', 'windowEnd', { steps: [{ lookup: 'fsdemo_contract' }], column: 'fsdemo_enddate' });
  assert.deepEqual(plain(page.valueOf(config, 'work', 'windowEnd')), { path: { steps: [{ lookup: 'fsdemo_contract' }], column: 'fsdemo_enddate' }, modifiers: [{ trim: {} }], endDateIncluded: true });
  page.setEndIncluded(config, 'work', 'windowEnd', false);
  assert.equal(page.valueOf(config, 'work', 'windowEnd').endDateIncluded, false);
  page.pickFixed(config, 'work', 'overhead', 'duration');
  assert.deepEqual(plain(page.valueOf(config, 'work', 'overhead')), { fixed: { type: 'duration', unit: 'minutes' } });
  page.setFixed(config, 'work', 'overhead', { type: 'duration', unit: 'minutes', value: 10 });
  page.pickFixed(config, 'work', 'overhead', 'duration');
  assert.equal(page.valueOf(config, 'work', 'overhead').fixed.value, 10, 'picking A fixed value again keeps what is entered');
  page.pickNotUsed(config, 'work', 'windowEnd');
  assert.equal(page.valueOf(config, 'work', 'windowEnd'), null);
  page.setEndLocation(config, 'otherColumns');
  assert.equal(page.endLocationOf(config), 'otherColumns');
  assert.equal(page.placeOf('work', 'duration'), '/work/fields/duration');
  // The rail's summary counts each column once, fixed values apart.
  page.putValue(config, 'work', 'windowStart', { path: { steps: [], column: 'fsdemo_duedate' } });
  page.putValue(config, 'work', 'windowEnd', { path: { steps: [], column: 'fsdemo_duedate' } });
  page.putValue(config, 'work', 'label', { path: { steps: [], column: 'fsdemo_name' } });
  assert.equal(page.fieldsSummary('work', config, ALL_MODES, w), '2 columns · 1 fixed value');
  assert.equal(page.fieldsSummary('resources', withMode('none'), ALL_MODES, w), '');
  // The check is asked again when the table's own fields change, and not for the other table's.
  const before = page.fieldsKey('resources', config);
  page.putValue(config, 'work', 'priority', { fixed: { type: 'number', value: 1 } });
  assert.equal(page.fieldsKey('resources', config), before);
  page.putValue(config, 'resources', 'group', { path: { steps: [], column: 'fsdemo_team' } });
  assert.notEqual(page.fieldsKey('resources', config), before);
});

// Tables as chr_AdapterDescribe answers them (part `table`): the contract's saved answer for the work order, and the tables it reaches.
const SAVED = JSON.parse(readFileSync(new URL('../../chrona-contracts/cases/adapter/describe-result/table-work-order.json', import.meta.url), 'utf8')).table;
const col = (logicalName, displayName, type, more = {}) => ({ logicalName, displayName, type, requiredLevel: 'none', validForUpdate: true, ...more });
const lookupTo = (table, lookup, displayName) => ({ kind: 'lookup', table, lookup, displayName });
const readDone = (table) => ({ state: 'done', table, failure: null });
const S5_ORDER = {
  logicalName: 'fsdemo_workorder', displayName: 'Work order', displayCollectionName: 'Work orders',
  columns: SAVED.columns.concat([
    col('fsdemo_scheduledend', 'Scheduled end', 'dateTime'), col('fsdemo_duedate', 'Due date', 'date'), col('fsdemo_estimatedtime', 'Estimated time', 'text'), col('fsdemo_estimatedminutes', 'Estimated minutes', 'wholeNumber'),
    col('fsdemo_pinned', 'Pinned', 'boolean'), col('new_locked', 'Locked', 'boolean', { validForUpdate: false }), col('new_tags', 'Tags', 'choices'), col('fsdemo_servicelocation', 'Service location', 'lookup', { target: 'fsdemo_servicelocation' }),
    col('new_backup', 'Backup technician', 'lookup', { target: 'fsdemo_technician' }), col('fsdemo_customer', 'Customer', 'lookup', { refused: 'A lookup that can point to several tables can’t be used.', refusedCode: 'lookup_several_tables' }),
    col('new_calculated', 'Planned by', 'lookup', { target: 'fsdemo_technician', validForUpdate: false }),
  ]),
  relationships: SAVED.relationships.concat([lookupTo('fsdemo_servicelocation', 'fsdemo_servicelocation', 'Service location'), lookupTo('fsdemo_technician', 'new_backup', 'Backup technician')]),
};
const PLACE = { logicalName: 'fsdemo_servicelocation', displayName: 'Service location', displayCollectionName: 'Service locations', columns: [col('fsdemo_name', 'Address', 'text'), col('fsdemo_latitude', 'Latitude', 'decimal'), col('fsdemo_longitude', 'Longitude', 'decimal'), col('fsdemo_region', 'Region', 'lookup', { target: 'fsdemo_region' })], relationships: [lookupTo('fsdemo_region', 'fsdemo_region', 'Region')] };
const REGION = { logicalName: 'fsdemo_region', displayName: 'Region', displayCollectionName: 'Regions', columns: [col('fsdemo_name', 'Name', 'text'), col('new_country', 'Country', 'lookup', { target: 'new_country' }), col('new_lastorder', 'Last order', 'lookup', { target: 'fsdemo_workorder' })], relationships: [lookupTo('new_country', 'new_country', 'Country'), lookupTo('fsdemo_workorder', 'new_lastorder', 'Last order')] };
const COUNTRY = { logicalName: 'new_country', displayName: 'Country', displayCollectionName: 'Countries', columns: [col('new_code', 'Code', 'text'), col('new_union', 'Union', 'lookup', { target: 'new_union' })], relationships: [lookupTo('new_union', 'new_union', 'Union')] };
const S5_TECHNICIAN = { logicalName: 'fsdemo_technician', displayName: 'Technician', displayCollectionName: 'Technicians', columns: [col('fsdemo_name', 'Name', 'text'), col('fsdemo_homelatitude', 'Home latitude', 'decimal')], relationships: [] };
const S5_TABLES = { fsdemo_workorder: readDone(S5_ORDER), fsdemo_servicelocation: readDone(PLACE), fsdemo_region: readDone(REGION), new_country: readDone(COUNTRY), fsdemo_technician: readDone(S5_TECHNICIAN) };
const NAMES_OF = { fsdemo_workorder: 'Work order', fsdemo_servicelocation: 'Service location', fsdemo_region: 'Region', new_country: 'Country', fsdemo_technician: 'Technician', new_union: 'Union' };
const tableName = (table) => NAMES_OF[table] || table;
// Which column types a field can read is the server's answer: the contract's saved setup, the mode Date range first.
const SETUP_MODES = JSON.parse(readFileSync(new URL('../../chrona-contracts/cases/adapter/describe-result/setup-first-draft.json', import.meta.url), 'utf8')).setup.modes;
const fieldInfo = (field) => {
  for (const mode of ['dateRange', 'fixedDate', 'none']) {
    const found = SETUP_MODES.find((one) => one.mode === mode);
    const info = found.resourceFields.concat(found.workFields).find((one) => one.field === field);
    if (info) return info;
  }
  throw new Error(`The saved setup has no field ${field}.`);
};
const fitOf = (field, accepts, more = {}) => {
  assert.deepEqual(fieldInfo(field).accepts, accepts, field);
  return { field, accepts, columnTypes: fieldInfo(field).columnTypes, written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', ...more };
};
const pickerOf = (more = {}) => ({ optional: false, noneSub: '', fixed: true, fieldLabel: 'Latitude', value: null, keepCase: false, ...more });
const level = (trail, fit, of = pickerOf(), tables = S5_TABLES, words = w) => plain(page.levelOf('fsdemo_workorder', trail, tables, fit, of, tableName, words));
const ids = (group) => group.options.map((one) => one.id + (one.disabled ? ' (off)' : ''));
const NUMBER = fitOf('latitude', ['number']);

test('the picker: its levels, order and reasons come from a table’s description', () => {
  // What each field reads is the server's answer (a field's columnTypes), and the page holds no copy of the rule: a column
  // whose type is among them is offered, any other is left out. Priority takes a number, and Visit status is a choice
  // that Match values and Read as number turn into one: it is offered.
  const fits = (type, fit) => page.columnFit(col('new_x', 'X', type), fit, true, tableName, w);
  assert.deepEqual(fieldInfo('priority').columnTypes, ['text', 'number', 'boolean', 'choice']);
  assert.deepEqual(plain(fits('choice', fitOf('priority', ['number']))), { disabled: false, reason: '' });
  assert.deepEqual(['text', 'wholeNumber', 'decimal', 'boolean', 'choice', 'choices', 'date', 'dateTime', 'lookup'].map((type) => !!fits(type, fitOf('priority', ['number']))), [true, true, true, true, true, false, false, false, false]);
  assert.equal(fits('choice', { ...fitOf('priority', ['number']), columnTypes: ['number'] }), null);
  assert.deepEqual(['date', 'dateTime', 'text'].map((type) => !!fits(type, fitOf('windowEnd', ['dateTime', 'date']))), [true, true, false]);
  // A setup whose fields do not say their column types is not read as a setup.
  assert.equal(page.modesReadable(SETUP_MODES), true);
  assert.equal(page.modesReadable([{ mode: 'none', resourceFields: [{ field: 'name', accepts: ['text'] }], workFields: [] }]), false);
  assert.equal(page.modesReadable([{ mode: 'none', resourceFields: [] }]), false);
  assert.deepEqual(['text', 'wholeNumber', 'decimal', 'choices', 'lookup', 'dateTime'].map((type) => page.columnValueType({ type })), ['text', 'number', 'number', 'list', 'record', 'dateTime']);

  // The first level of a required number: A fixed value; the record's own columns that fit; the related records; then what can't be used.
  const first = level([], NUMBER);
  assert.deepEqual(first.map((group) => group.key), ['top', 'on', 'related', 'cant']);
  assert.deepEqual(ids(first[0]), ['fixed']);
  assert.equal(first[1].heading, 'On the work order');
  // Text, choice, number and Yes/No columns, in the description's order: each can become a number through modifiers. A date, a list and a lookup are left out.
  assert.deepEqual(ids(first[1]), ['c:fsdemo_name', 'c:fsdemo_status', 'c:new_margin', 'c:fsdemo_estimatedtime', 'c:fsdemo_estimatedminutes', 'c:fsdemo_pinned', 'c:new_locked']);
  assert.deepEqual(first[1].options[2], { id: 'c:new_margin', kind: 'column', label: 'Margin', sub: 'new_margin · Decimal number', target: '', reason: '', disabled: false, picked: false, trail: [], column: 'new_margin' });
  // Related records: each lookup once, two lookups to one table each listed; a lookup to several tables is no step.
  assert.equal(first[2].heading, 'Related records');
  assert.deepEqual(first[2].options.map((one) => [one.id, one.label, one.target, one.disabled]), [['s:fsdemo_assignedtechnician', 'Assigned technician', 'Technician', false], ['s:fsdemo_servicelocation', 'Service location', '', false], ['s:new_backup', 'Backup technician', 'Technician', false]]);
  // An image column is listed as text: it can't be used here, with its reason in the user's language.
  assert.deepEqual(first[3].options.map((one) => [one.id, one.disabled, one.reason]), [['c:new_photo', true, 'An image column can’t be read as a value.']]);
  assert.equal(level([], NUMBER, pickerOf(), S5_TABLES, page.WORDS.de)[3].options[0].reason, 'Eine Bildspalte lässt sich nicht als Wert lesen.');
  assert.equal(level([], NUMBER, pickerOf(), S5_TABLES, page.WORDS.de)[1].heading, 'In work order');
  assert.equal(level([], NUMBER, pickerOf({ keepCase: true }), S5_TABLES, page.WORDS.de)[1].heading, 'In Work order');

  // An optional field also offers Not used, with what that means; the pick is marked.
  const optional = level([], fitOf('group', ['text']), pickerOf({ optional: true, noneSub: 'The board shows one list', fieldLabel: 'Group' }));
  assert.deepEqual(optional[0].options.map((one) => [one.id, one.label, one.sub, one.picked]), [['notUsed', 'Not used', 'The board shows one list', true], ['fixed', 'A fixed value', 'Use the same value for every record instead of reading a column.', false]]);
  // Text reads the choice column too, and a number or a Yes/No column through Match values.
  assert.deepEqual(ids(optional[1]), ['c:fsdemo_name', 'c:fsdemo_status', 'c:new_margin', 'c:fsdemo_estimatedtime', 'c:fsdemo_estimatedminutes', 'c:fsdemo_pinned', 'c:new_locked']);
  const picked = level([], fitOf('group', ['text']), pickerOf({ optional: true, value: { path: { steps: [], column: 'fsdemo_status' } } }));
  assert.deepEqual(picked[1].options.filter((one) => one.picked).map((one) => one.id), ['c:fsdemo_status']);
  assert.equal(picked[0].options[0].picked, false);

  // A related record's level: its own columns, under its own name; an empty group says why.
  const place = level(['fsdemo_servicelocation'], NUMBER);
  assert.deepEqual(place.map((group) => group.key), ['on', 'related']);
  assert.equal(place[0].heading, 'On the service location');
  assert.deepEqual(ids(place[0]), ['c:fsdemo_servicelocation>fsdemo_name', 'c:fsdemo_servicelocation>fsdemo_latitude', 'c:fsdemo_servicelocation>fsdemo_longitude']);
  assert.deepEqual(plain(page.pathOf(place[0].options[1].trail, place[0].options[1].column)), { steps: [{ lookup: 'fsdemo_servicelocation' }], column: 'fsdemo_latitude' });
  const dates = level(['fsdemo_servicelocation'], fitOf('windowStart', ['dateTime', 'date']), pickerOf({ fieldLabel: 'Time window starts' }));
  assert.deepEqual([dates[0].options.length, dates[0].note], [0, 'Nothing on the service location fits Time window starts.']);
  // No way back: a lookup to a table already on the path is not offered.
  const region = level(['fsdemo_servicelocation', 'fsdemo_region'], NUMBER);
  assert.deepEqual(region[1].options.map((one) => one.id), ['s:fsdemo_servicelocation>fsdemo_region>new_country']);
  // Depth: a path reaches at most 3 tables from the starting table; a deeper step shows disabled with the reason, said once.
  const country = level(['fsdemo_servicelocation', 'fsdemo_region', 'new_country'], NUMBER);
  assert.deepEqual([country[1].reason, country[1].options.map((one) => [one.id, one.disabled, one.reason])], ['Its columns are more than 3 steps from the work order.', [['s:fsdemo_servicelocation>fsdemo_region>new_country>new_union', true, '']]]);
  // A level whose table is not read yet has nothing to list: the picker shows the read.
  assert.deepEqual(level(['fsdemo_servicelocation'], NUMBER, pickerOf(), { fsdemo_workorder: readDone(S5_ORDER) }), []);

  // The assignment: lookups on the work order itself; one to another table, a refused one and a read-only one show disabled with the reason.
  const assignment = level([], fitOf('assignment', ['record'], { written: true }), pickerOf({ fixed: false, fieldLabel: 'Assignment' }));
  assert.deepEqual(assignment.map((group) => group.key), ['on', 'related', 'cant']);
  assert.deepEqual(ids(assignment[0]), ['c:fsdemo_assignedtechnician', 'c:new_backup']);
  assert.deepEqual(assignment[2].options.map((one) => [one.id, one.reason]), [['c:fsdemo_servicelocation', 'Points to Service location, not Technician.'], ['c:fsdemo_customer', 'A lookup that can point to several tables can’t be used.'], ['c:new_calculated', 'A read-only column.']]);
  // Chrona writes only to columns on the record itself: every related record is off, with the one reason in the heading.
  assert.equal(assignment[1].reason, 'Chrona writes only to columns on the work order.');
  assert.ok(assignment[1].options.every((one) => one.disabled && one.reason === ''));
  // A written time: date and time columns that can be written; the column the other time uses is refused.
  const start = level([], fitOf('start', ['dateTime'], { written: true, taken: 'fsdemo_scheduledend', takenBy: 'End' }), pickerOf({ fixed: false, fieldLabel: 'Start' }));
  assert.deepEqual([ids(start[0]), start[2].options.map((one) => [one.id, one.reason])], [['c:fsdemo_scheduledstart'], [['c:fsdemo_scheduledend', 'Already used for End.']]]);
  // Pinned: a Yes/No column that can be written.
  const pinned = level([], fitOf('pinned', ['boolean'], { written: true }), pickerOf({ optional: true, fixed: false, fieldLabel: 'Pinned' }));
  assert.deepEqual([ids(pinned[1]), pinned[3].options.map((one) => [one.id, one.reason])], [['c:fsdemo_pinned'], [['c:new_locked', 'A read-only column.']]]);

  // Search (Matt 2026-11-25: "only search the columns on the current path"): the open level's own choices whose name
  // holds the text, in the level's groups. Nothing is read, and nothing beyond the level is found.
  const holds = (text, needle) => !!text && text.toLowerCase().includes(needle);
  const named = (one, needle) => holds(one.label, needle) || holds(one.target, needle) || holds(one.kind === 'column' ? one.column : one.trail[one.trail.length - 1], needle);
  const whole = level([], fitOf('group', ['text']), pickerOf({ optional: true, noneSub: 'The board shows one list', fieldLabel: 'Group' }));
  const narrowed = plain(page.levelFound(whole, ' STATUS '));
  assert.deepEqual(narrowed.map((group) => [group.key, group.heading, ids(group)]), [['on', 'On the work order', ['c:fsdemo_status']]]);
  // Not used and A fixed value are no part of a search; a group with no match is left out.
  assert.deepEqual(plain(page.levelFound(whole, 'not used')), []);
  assert.equal(plain(page.levelFound(whole, 'e')).some((group) => group.key === 'top' || group.options.length === 0), false);
  // Every choice of the level that holds the text is found, by its display name or its logical name, in the level's order; a related record by its name, its lookup or its table.
  ['e', 'new_', 'location', 'servicelocation'].forEach((needle) => assert.deepEqual(plain(page.levelFound(whole, needle)).flatMap((group) => ids(group)), whole.filter((group) => group.key !== 'top').flatMap((group) => ids({ options: group.options.filter((one) => named(one, needle)) })), needle));
  assert.ok(plain(page.levelFound(whole, 'servicelocation')).some((group) => group.key === 'related' && ids(group).includes('s:fsdemo_servicelocation')), 'a step is found by its name');
  // A column that can't be used here is found with its reason, not left out as if it were not there.
  const cantFound = plain(page.levelFound(level([], NUMBER), 'photo'));
  assert.deepEqual(cantFound.map((group) => [group.key, group.options.map((one) => one.disabled)]), [['cant', [true]]]);
  assert.ok(cantFound[0].options[0].reason);
  // A column of a related record is not found from the level above it: the builder steps in, and its level is searched.
  assert.deepEqual(plain(page.levelFound(level([], NUMBER), 'latitude')), []);
  assert.deepEqual(plain(page.levelFound(level(['fsdemo_servicelocation'], NUMBER), 'latitude')).map((group) => ids(group)), [['c:fsdemo_servicelocation>fsdemo_latitude']]);
  // A group the server searched over its whole level (related tables read in pages) is kept as it is, with no match too: the picker draws its end.
  const served = [{ key: 'on', heading: 'On', reason: '', note: '', options: [] }, { key: 'rows', heading: 'Rows', reason: '', note: 'Any row matches', options: [{ id: 's:~zz_a.zz_x', kind: 'step', label: 'Bookings', sub: '', target: '', reason: '', disabled: false, picked: false, trail: ['~zz_a.zz_x'], column: '', rows: true }] }];
  assert.deepEqual(plain(page.levelFound(served, 'visit', 'rows')).map((group) => [group.key, group.note, group.options.length]), [['rows', 'Any row matches', 1]]);
  assert.deepEqual(plain(page.levelFound(served, 'visit')), []);
  assert.deepEqual(plain(page.levelFound([served[0], { ...served[1], options: [] }], 'visit', 'rows')).map((group) => group.key), ['rows']);
  // Nothing found: one plain sentence, with no heading; where the level has a related record or table to open, it says a search inside starts there.
  assert.deepEqual(plain(page.noneFound(whole, ' zzz ', w)), { key: 'matches', heading: '', reason: '', note: 'Nothing on this table matches “zzz”. Open a related record or table to search inside it.', options: [] });
  assert.equal(page.noneFound(level([], fitOf('start', ['dateTime'], { written: true })), 'zzz', w).note, 'Nothing on this table matches “zzz”.', 'every step is refused for a field Chrona writes');
  assert.equal(page.noneFound(served, 'zzz', w).note, 'Nothing on this table matches “zzz”. Open a related record or table to search inside it.');
  assert.equal(page.noneFound(whole, 'zzz', page.WORDS.de).note, 'In dieser Tabelle gibt es keine Treffer für „zzz“. Öffnen Sie einen verknüpften Datensatz oder eine verknüpfte Tabelle, um darin zu suchen.');
  // A field Chrona writes reaches its own table only, which the page has read: its search needs no call.
  const own = plain(page.searchOf('fsdemo_workorder', { fsdemo_workorder: readDone(S5_ORDER) }, fitOf('start', ['dateTime'], { written: true }), pickerOf(), 'sched', tableName, w));
  assert.deepEqual([own.heading, own.options.map((one) => one.label)], ['Matches', ['Scheduled start', 'Scheduled end']]);
  assert.deepEqual([page.searchOf('fsdemo_workorder', { fsdemo_workorder: readDone(S5_ORDER) }, fitOf('start', ['dateTime'], { written: true }), pickerOf(), 'zzz', tableName, w).note, page.searchOf('fsdemo_workorder', { fsdemo_workorder: readDone(S5_ORDER) }, fitOf('start', ['dateTime'], { written: true }), pickerOf(), 'zzz', tableName, w).heading], ['Nothing matches “zzz”.', '']);
  // Enter picks the first usable column.
  assert.equal(page.firstUsable(first).id, 'c:fsdemo_name');
  assert.equal(page.firstUsable(narrowed).id, 'c:fsdemo_status');
  assert.equal(page.firstUsable(dates), null);

  // A picked path in words, the tables it names, and a column that is gone.
  const path = { steps: [{ lookup: 'fsdemo_servicelocation' }], column: 'fsdemo_latitude' };
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', path, S5_TABLES)), { known: true, deleted: false, steps: ['Service location'], column: 'Latitude' });
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', path, { fsdemo_workorder: readDone(S5_ORDER) })), { known: false, deleted: false, steps: ['Service location'], column: 'fsdemo_latitude' });
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', { steps: [], column: 'new_gone' }, S5_TABLES)), { known: true, deleted: true, steps: [], column: 'new_gone' });
  assert.deepEqual(plain(page.tablesOfPath('fsdemo_workorder', path, S5_TABLES)), ['fsdemo_workorder', 'fsdemo_servicelocation']);
  assert.deepEqual(plain(page.trailOf(path)), ['fsdemo_servicelocation']);
});

test('a fixed value takes only its type as it is typed', () => {
  const typed = (type, coordinate, text, before = '') => plain(page.typedFixed(type, coordinate, text, before));
  // A whole number: digits only.
  assert.deepEqual(typed('number', false, '12'), { text: '12', refused: '' });
  assert.deepEqual(typed('number', false, '1.5', '1'), { text: '1', refused: 'fixedWhole' });
  assert.deepEqual(typed('number', false, '-1', ''), { text: '', refused: 'fixedWhole' });
  assert.deepEqual(typed('number', false, '1234567890', '123456789'), { text: '123456789', refused: 'fixedWhole' });
  // A coordinate: a minus sign and one decimal mark, a point or a comma; a second mark and a letter are refused.
  assert.deepEqual(typed('number', true, '-13,4'), { text: '-13.4', refused: '' });
  assert.deepEqual(typed('number', true, '-'), { text: '-', refused: '' });
  assert.deepEqual(typed('number', true, '52.5.1', '52.5'), { text: '52.5', refused: 'fixedNumber' });
  assert.deepEqual(typed('number', true, '52x', '52'), { text: '52', refused: 'fixedNumber' });
  // A length: whole minutes or hours.
  assert.deepEqual(typed('duration', false, '90'), { text: '90', refused: '' });
  assert.deepEqual(typed('duration', false, '1.5', '1'), { text: '1', refused: 'fixedLength' });
  assert.deepEqual(typed('duration', false, '12345', '1234'), { text: '1234', refused: 'fixedLength' });
  assert.deepEqual(typed('text', false, 'North 1'), { text: 'North 1', refused: '' });
  for (const key of ['fixedWhole', 'fixedNumber', 'fixedLength']) assert.ok(w[key]);
  assert.deepEqual(['startLatitude', 'longitude', 'priority', 'overhead'].map((key) => page.isCoordinate(key)), [true, true, false, false]);
  // The draft holds a value only once the text is one.
  assert.deepEqual(plain(page.fixedOf('number', '52.5', '')), { type: 'number', value: 52.5 });
  assert.deepEqual(plain(page.fixedOf('number', '-', '')), { type: 'number' });
  assert.deepEqual(plain(page.fixedOf('number', '52.', '')), { type: 'number' });
  assert.deepEqual(plain(page.fixedOf('duration', '10', 'hours')), { type: 'duration', unit: 'hours', value: 10 });
  assert.deepEqual(plain(page.fixedOf('duration', '', '')), { type: 'duration', unit: 'minutes' });
  assert.deepEqual(plain(page.fixedOf('dateTime', '2026-11-18T09:00', '')), { type: 'dateTime', value: '2026-11-18T09:00' });
  assert.deepEqual(plain(page.fixedOf('dateTime', '2026-11-18', '')), { type: 'dateTime' });
  assert.deepEqual(plain(page.fixedOf('date', '2026-11-18', '')), { type: 'date', value: '2026-11-18' });
  assert.deepEqual(plain(page.fixedOf('text', '', '')), { type: 'text' });
  assert.equal(page.fixedText({ type: 'number', value: 0 }), '0');
  assert.equal(page.fixedType({ accepts: ['dateTime', 'date'] }), 'dateTime');
});

test('Fields: every code the engine gives is worded from its code and parameters, in every language', () => {
  // The codes the engine's sources give for fields: a setup problem, a path's problem, a record's problem, a warning, a refused column.
  const sources = ['AdapterFields.cs', 'AdapterFieldsCheck.cs', 'AdapterRecordPass.cs', 'AdapterModifiers.cs', 'AdapterValues.cs', 'AdapterDescribePlugin.cs'];
  const codes = new Set();
  for (const file of sources) {
    const source = readFileSync(new URL('../../../plugins/ChronaCore.Plugins/' + file, import.meta.url), 'utf8');
    for (const found of source.matchAll(/(?:Problem|Fail|Refuse)\((?:cursor, |column, )?"([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
    for (const found of source.matchAll(/(?:Code|refusedCode) = "([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
  }
  assert.ok(codes.size > 55, `the sources name the engine's codes (${codes.size})`);
  for (const expected of ['field_not_set', 'wrong_type', 'column_not_found', 'value_empty', 'no_match', 'column_can_be_empty', 'modifier_wrong_place', 'time_occurs_twice', 'column_is_image', 'lookup_no_target', 'end_location_not_set']) assert.ok(codes.has(expected), expected);
  const unknown = [...codes].filter((code) => !page.fieldCodeKnown(code) && !page.RECORD_WORDS[code]);
  assert.deepEqual(unknown, [], 'every code has the page’s words');
  // Each key the maps name is in the dictionary, in every language (the first test holds every language to English's keys).
  for (const map of [page.FIELD_WORDS, page.RECORD_WORDS, page.TYPE_WORDS, page.HINT_WORDS]) for (const key of Object.values(map)) assert.ok(w[key], key);

  const problem = (code, place, kind, parameters) => ({ code, place, kind, sentence: 'The server’s English sentence.', ...(parameters ? { parameters: Object.entries(parameters).map(([name, value]) => ({ name, value })) } : {}) });
  const text = (one, words = w, label = 'Duration') => page.fieldProblemText(one, label, words);
  const cases = [
    [problem('field_not_set', '/work/fields/label', 'toSet', { field: 'label' }), 'Pick a column.'],
    [problem('column_not_found', '/work/fields/latitude/path', 'toFix', { column: 'new_gone', table: 'fsdemo_servicelocation', tableName: 'Service location' }), 'new_gone no longer exists on Service location. Pick another column.'],
    [problem('related_table_not_linked', '/work/fields/label/path', 'toFix', { table: 'new_x', tableName: 'Visits', lookup: 'new_y', owner: 'fsdemo_workorder', ownerName: 'Work order' }), 'Visits is no longer linked to Work order. Pick another column.'],
    [problem('table_not_found', '/work/fields/label/path', 'toFix', { table: 'new_gone' }), 'The table new_gone no longer exists.'],
    [problem('related_table_not_found', '/work/fields/label/path', 'toFix', { table: 'new_gone' }), 'The table new_gone no longer exists.'],
    [problem('step_not_a_lookup', '/work/fields/label/path', 'toFix', { column: 'fsdemo_name', columnName: 'Name', table: 'fsdemo_workorder', tableName: 'Work order' }), 'Name on Work order isn’t a lookup, so no record is reached through it. Pick another column.'],
    [problem('column_read_only', '/work/fields/start/path', 'toFix', { field: 'start', column: 'new_margin', columnName: 'Margin' }), 'Margin is a read-only column. Chrona writes this field. Pick another column.'],
    [problem('lookup_wrong_table', '/work/fields/assignment/path', 'toFix', { field: 'assignment', column: 'new_x', columnName: 'Service location', resourceTable: 'fsdemo_technician' }), 'Service location doesn’t point to the resource table. Pick a lookup to it.'],
    [problem('same_column_twice', '/work/fields/end/path', 'toFix', { column: 'new_x', other: 'start' }), 'Start and End can’t be the same column.'],
    [problem('fixed_length_too_long', '/work/fields/overhead/fixed', 'toFix', { field: 'overhead', maxMinutes: '480' }), 'Enter 480 minutes or less.'],
    [problem('fixed_coordinate_out_of_range', '/work/fields/latitude/fixed', 'toFix', { field: 'latitude', min: '-90', max: '90' }), 'Enter a number from -90 to 90.'],
    [problem('fixed_value_not_set', '/work/fields/overhead/fixed', 'toSet', { field: 'overhead' }), 'Enter the fixed value.'],
    [problem('fixed_unit_not_set', '/work/fields/overhead/fixed/unit', 'toSet', { field: 'overhead' }), 'Pick minutes or hours.'],
    [problem('time_does_not_exist', '/work/fields/start/fixed', 'toFix', { field: 'start' }), 'The scheduler’s clock skips this time. Enter another time.'],
    [problem('end_date_not_stated', '/work/fields/windowEnd/endDateIncluded', 'toSet', { field: 'windowEnd' }), 'Say whether the end date is included.'],
    // The sentence names the resources by their table's own name, which the page fills in where it shows it.
    [problem('end_location_not_set', '/resources/endLocation', 'toSet', { resources: 'technicians' }), 'Pick where technicians end the day.'],
    // The final value's type: what the value gives, what the field needs, and the modifier to add or remove.
    [problem('wrong_type', '/work/fields/duration', 'toFix', { field: 'duration', gives: 'text', needs: 'duration', add: 'duration' }), 'This gives text. Duration needs a length of time. Add Read as length of time in Modifiers.'],
    [problem('wrong_type', '/work/fields/duration/modifiers', 'toFix', { field: 'windowStart', gives: 'list', needs: 'dateTime,date', remove: 'split' }), 'This gives a list. Duration needs a date and time or a date. Remove Split into a list in Modifiers.'],
    [problem('wrong_type', '/work/fields/duration', 'toFix', { field: 'duration', gives: 'boolean', needs: 'duration' }), 'This gives Yes or No. Duration needs a length of time.'],
    // A modifier's own problem names its step, from 1: to fix, or to finish.
    [problem('modifier_wrong_place', '/work/fields/duration/modifiers/1', 'toFix', { modifier: 'number' }), 'Fix step 2 in Modifiers.'],
    [problem('modifier_setting_missing', '/work/fields/duration/modifiers/0', 'toFix', { modifier: 'replace', setting: 'find' }), 'Fix step 1 in Modifiers.'],
    [problem('match_none', '/work/fields/duration/modifiers/2', 'toSet', { modifier: 'map' }), 'Finish step 3 in Modifiers.'],
    [problem('column_not_found', '/work/fields/duration/modifiers/0', 'toFix', { column: 'new_gone', table: 'fsdemo_workorder', tableName: 'Work order' }), 'Fix step 1 in Modifiers.'],
  ];
  for (const [one, english] of cases) {
    assert.equal(text(one), english, one.code);
    for (const [lang, words] of Object.entries(page.WORDS)) {
      const said = text(one, words);
      assert.ok(said && !/[{}]/.test(said), `${lang} words ${one.code} with its values`);
      if (lang !== 'en') assert.notEqual(said, 'The server’s English sentence.', `${lang} has its own words for ${one.code}`);
    }
  }
  assert.equal(text(cases[16][0], page.WORDS.de, 'Dauer'), 'Das ergibt Text. Dauer braucht eine Zeitdauer. Fügen Sie unter „Modifikatoren“ „Als Zeitdauer lesen“ hinzu.');
  // A code the page does not know, or a known one without a value it names, shows the server's sentence.
  assert.equal(text(problem('brand_new_code', '/work/fields/label', 'toFix')), 'The server’s English sentence.');
  assert.equal(page.fieldCodeKnown('brand_new_code'), false);
  assert.equal(text(problem('column_not_found', '/work/fields/label/path', 'toFix')), 'The server’s English sentence.');
  assert.equal(text(problem('wrong_type', '/work/fields/label', 'toFix', { gives: 'colour', needs: 'text' })), 'The server’s English sentence.');
  assert.deepEqual([page.modifierStep('/work/fields/duration/modifiers/2'), page.modifierStep('/work/fields/duration/modifiers'), page.modifierStep('/work/fields/duration')], [3, 0, 0]);
  assert.deepEqual(plain(page.fieldProblems(cases.map((one) => one[0]), '/work/fields/duration')).length, 7);
  assert.equal(page.fieldProblems(cases.map((one) => one[0]), '/work/fields/dur').length, 0);

  // A record's problem as a short phrase, under a value and as the sample's own value.
  const parameters = (held) => Object.entries(held).map(([name, value]) => ({ name, value }));
  const record = (code, held = {}, words = w) => page.recordProblemText(code, parameters(held), 'The server’s English sentence.', words);
  assert.deepEqual([record('value_empty'), record('not_a_number', { modifier: 'number', value: 'abc' }), record('no_match', { modifier: 'map', value: '2 Done' }), record('no_match', { modifier: 'map' }), record('no_end_mark', { mark: ')', after: '(' }), record('length_empty', { column: 'new_x', columnName: 'Planned minutes' }), record('duration_longer_than_window'), record('coordinate_out_of_range'), record('date_out_of_range')],
    ['Empty', 'Not a number', 'No match for 2 Done', 'Other values with no match', 'No “)” after “(”', 'Planned minutes is empty', 'Longer than the time window', 'Out of range', 'Date out of range']);
  assert.equal(record('value_empty', {}, page.WORDS.de), 'Leer');
  // Empty while the field it may be empty together with has a value (None's Start and End): the server's parameter `with`
  // names that field by its key, and the phrase names it by its label. Without the parameter it is the plain Empty.
  assert.equal(record('value_empty', { with: 'start' }), 'Empty, but Start has a value');
  assert.equal(record('value_empty', { with: 'end' }), 'Empty, but End has a value');
  assert.deepEqual(['de', 'fr', 'es', 'pt', 'pt-br', 'nl', 'it'].map((lang) => record('value_empty', { with: 'start' }, page.WORDS[lang])),
    ['Leer, aber Beginn hat einen Wert', 'Vide, mais Début a une valeur', 'Vacío, pero Inicio tiene un valor', 'Vazio, mas Início tem um valor', 'Vazio, mas Início tem um valor', 'Leeg, maar Begin heeft een waarde', 'Vuoto, ma Inizio ha un valore']);
  assert.equal(record('value_empty', { with: 'a_field_of_later' }), 'The server’s English sentence.', 'a field the page has no label for is not named');
  // As the Fields line and Review's cause say it.
  assert.equal(page.fill(w.failsFor, { what: record('value_empty', { with: 'start' }), count: '1', records: 'work order' }), 'Empty, but Start has a value for 1 work order:');
  assert.equal(page.causeText({ code: 'value_empty', field: 'end', place: '/work/fields/end', sentence: 'End is empty, and Start isn’t.', parameters: parameters({ with: 'start' }) }, { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders' }, w), 'End: Empty, but Start has a value');
  assert.equal(page.causeText({ code: 'value_empty', field: 'end', place: '/work/fields/end', sentence: 'End is empty.' }, { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders' }, w), 'End: Empty');
  assert.equal(record('brand_new_code'), 'The server’s English sentence.');
  assert.equal(record('no_start_mark'), 'The server’s English sentence.', 'a phrase without the value it names is not shown');
  // A priority that is no whole number from 1 to 10 (brief S13, answer 8): the two ends come with the cause.
  assert.equal(record('priority_out_of_range', { min: '1', max: '10' }), 'Not a whole number from 1 to 10');
  assert.equal(w.i_priority, 'A whole number from 1 to 10: 1 is the most important. More important work is planned first when not everything fits.');
  for (const [lang, words] of Object.entries(page.WORDS)) for (const code of Object.keys(page.RECORD_WORDS)) assert.ok(record(code, { value: 'x', mark: ')', after: '(', columnName: 'Planned minutes', resource: 'technician', resources: 'technicians', min: '1', max: '10' }, words) !== 'The server’s English sentence.', `${lang} words ${code}`);
  // The pinned problem names the resources by their table's own words, which the page gives: the server sends none.
  const tableWords = { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders' };
  assert.equal(page.recordProblemText('pinned_resource_left_out', undefined, 'The server’s English sentence.', w, tableWords), 'Pinned and assigned to a technician the Which technicians filter leaves out');
  assert.equal(page.recordProblemText('pinned_resource_left_out', undefined, 'The server’s English sentence.', page.WORDS.nl, tableWords), 'Vastgezet, toewijzing (technician) buiten het filter ‘Welke technicians’');
  assert.equal(page.recordProblemText('pinned_resource_left_out', undefined, 'The server’s English sentence.', w), 'The server’s English sentence.', 'without the tables’ words the phrase is not shown');
  // The can-be-empty warning.
  const warning = { code: 'column_can_be_empty', place: '/work/fields/duration', sentence: 'The server’s English sentence.', parameters: parameters({ field: 'duration', column: 'fsdemo_estimatedtime', columnName: 'Estimated time', table: 'fsdemo_workorder', tableName: 'Work order' }) };
  assert.equal(page.warningText(warning, w), 'Estimated time isn’t required on Work order, so it can be empty.');
  assert.equal(page.warningText(warning, page.WORDS.de), 'Estimated time ist in Work order nicht erforderlich, kann also leer sein.');
  // A refused column's reason, by its code.
  assert.equal(page.columnRefusal({ refused: 'x', refusedCode: 'lookup_no_target' }, page.WORDS.fr), 'Dataverse n’a pas indiqué vers quelle table pointe cette colonne de recherche.');
  assert.equal(page.columnRefusal({ refused: 'The server’s sentence.', refusedCode: 'brand_new_code' }, w), 'The server’s sentence.');
});

test('Fields: the check’s answer is read whole or not at all; states, counts and values come from it', () => {
  const answer = (more = {}) => ({ sequence: 1, scope: { section: 'work.fields' }, status: { canActivate: false, toSet: 0, toFix: 0 }, setupProblems: [], recordProblems: [], defaultsUsed: [], warnings: [], samples: { work: { record: { id: 'r1', name: 'WO-0987' }, found: [{ id: 'r1', name: 'WO-0987' }], values: [{ place: '/work/fields/label', source: { type: 'text', text: 'WO-0987' }, steps: [], final: { type: 'text', text: 'WO-0987' }, usedDefault: false }] } }, ...more });
  // The first wrong value, for the footer: the first To fix in the rows' order, never a To set; in the modifiers, the first wrong step.
  const held = (problems) => ({ state: 'done', answer: { toSet: 0, toFix: 0, problems, warnings: [], sample: null, sampleOnly: false, counts: null, groups: [], defaults: [], read: null, blocked: [], continuation: '' }, failure: null, pass: 'idle', passFailure: null });
  const at = (code, place, kind = 'toFix') => ({ code, place, kind, sentence: 'x' });
  const ranged = withMode('dateRange', { travel: { on: true } });
  const wrongIn = (side, problems) => plain(page.firstWrong(side, ranged, ALL_MODES, held(problems)));
  assert.equal(wrongIn('work', []), null);
  assert.equal(wrongIn('work', [at('field_not_set', '/work/fields/duration', 'toSet'), at('match_to_not_set', '/work/fields/priority/modifiers/0', 'toSet')]), null);
  assert.deepEqual(wrongIn('work', [at('fixed_length_below_one', '/work/fields/overhead/fixed'), at('column_not_found', '/work/fields/duration/path')]), { field: 'duration', step: -1 });
  assert.deepEqual(wrongIn('work', [at('wrong_type', '/work/fields/priority'), at('modifier_setting_missing', '/work/fields/priority/modifiers/2'), at('modifier_wrong_place', '/work/fields/priority/modifiers/1')]), { field: 'priority', step: 1 });
  assert.deepEqual(wrongIn('work', [at('wrong_type', '/work/fields/priority')]), { field: 'priority', step: -1 });
  assert.deepEqual(wrongIn('resources', [at('unknown_value', '/resources/endLocation'), at('fixed_coordinate_out_of_range', '/resources/fields/startLatitude/fixed')]), { field: 'startLatitude', step: -1 });
  assert.deepEqual(wrongIn('resources', [at('unknown_value', '/resources/endLocation')]), { field: 'endLocation', step: -1 });
  assert.equal(page.firstWrong('work', ranged, ALL_MODES, page.NO_FIELDS), null);
  // What a table's check reads: its own fields, the tables, the mode and whether travel is planned. The other table's fields and Longest trip ask for no new check.
  const keyed = (config) => page.fieldsKey('work', config);
  assert.equal(keyed({ ...ranged, travel: { on: true, longestTrip: { amount: 45, unit: 'minutes' } } }), keyed(ranged));
  assert.equal(keyed({ ...ranged, resources: { fields: { name: { path: { steps: [], column: 'fsdemo_name' } } } } }), keyed(ranged));
  assert.notEqual(keyed({ ...ranged, travel: { on: false } }), keyed(ranged));
  assert.notEqual(keyed({ ...ranged, work: { fields: { label: { path: { steps: [], column: 'fsdemo_name' } } } } }), keyed(ranged));
  const sampleOnly = page.fieldsAnswerOf(answer({ sampleOnly: true }), 'work');
  assert.deepEqual([sampleOnly.sampleOnly, sampleOnly.counts, sampleOnly.read, sampleOnly.continuation, sampleOnly.sample.record.name], [true, null, null, '', 'WO-0987']);
  const whole = page.fieldsAnswerOf(answer({ counts: { work: { total: 43, ready: 41, notReady: 2 } }, recordsRead: { work: 43 } }), 'work');
  assert.deepEqual([whole.sampleOnly, plain(whole.counts), whole.read], [false, { total: 43, ready: 41, notReady: 2 }, 43]);
  assert.equal(page.fieldsAnswerOf(answer({ continuation: 'pass:abc', recordsRead: { work: 5000 } }), 'work').continuation, 'pass:abc');
  // An answer that lacks what the page draws is a failed check, never a pass.
  const broken = [{ status: {} }, { setupProblems: undefined }, { warnings: undefined }, { recordProblems: {} }, { defaultsUsed: undefined }, { samples: {} }, { samples: { resource: answer().samples.work } }, { continuation: '' },
    { status: { canActivate: false, toSet: 1, toFix: 0 } }, { sampleOnly: true, counts: { work: { total: 1, ready: 1, notReady: 0 } } }, { sampleOnly: true, continuation: 'pass:abc' }, { counts: { work: { total: 1 } } },
    { recordProblems: [{ code: 'value_empty', field: 'end', place: '/work/fields/end', count: 2, records: [{ id: 'r' }] }] }, { samples: { work: { found: [], values: [{ place: '/x' }] } } }];
  for (const one of broken) assert.equal(page.fieldsAnswerOf(answer(one), 'work'), null, JSON.stringify(one));
  // Connect's own problem stops the check before any record: no sample, and that is an answer.
  const stopped = page.fieldsAnswerOf(answer({ samples: undefined, status: { canActivate: false, toSet: 1, toFix: 0 }, setupProblems: [{ code: 'mode_not_set', place: '/mode', kind: 'toSet', sentence: 'x' }] }), 'work');
  assert.deepEqual([stopped.sample, stopped.toSet], [null, 1]);

  // A row's state: To fix, To set, Needs attention when a record fails on it, Done only once the pass has finished.
  const toSet = { code: 'field_not_set', place: '/x', kind: 'toSet', sentence: '' };
  const toFix = { code: 'column_not_found', place: '/x/path', kind: 'toFix', sentence: '' };
  assert.deepEqual([page.rowState([toSet, toFix], 0, true, true), page.rowState([toSet], 0, false, true), page.rowState([], 2, true, true), page.rowState([], 0, true, true), page.rowState([], 0, true, false), page.rowState([], 0, false, true)], ['fix', 'set', 'attention', 'done', '', '']);
  // Fields in the rail: the same language; after a failed check it reads Not checked, and To set and To fix stay.
  const check = (state, pass, held) => ({ state, answer: held ? page.fieldsAnswerOf(answer(held), 'work') : null, failure: null, pass, passFailure: null });
  const counted = { counts: { work: { total: 43, ready: 41, notReady: 2 } }, recordsRead: { work: 43 } };
  const twoToSet = { status: { canActivate: false, toSet: 2, toFix: 1 }, setupProblems: [toSet, toSet, toFix] };
  assert.deepEqual(plain(page.fieldsState(check('done', 'done', counted))), { kind: 'attention', toSet: 0, toFix: 0, notReady: 2 });
  assert.equal(page.fieldsState(check('done', 'done', { counts: { work: { total: 43, ready: 43, notReady: 0 } }, recordsRead: { work: 43 } })).kind, 'done');
  assert.equal(page.fieldsState(check('done', 'loading', { sampleOnly: true })).kind, '', 'no green before the pass has finished');
  assert.deepEqual(plain(page.fieldsState(check('done', 'idle', twoToSet))), { kind: 'fix', toSet: 2, toFix: 1, notReady: 0 });
  assert.equal(page.fieldsState(check('failed', 'idle', null)).kind, 'unchecked');
  assert.equal(page.fieldsState(check('done', 'failed', { sampleOnly: true })).kind, 'unchecked');
  assert.equal(page.fieldsState(check('done', 'failed', { ...twoToSet, sampleOnly: true })).kind, 'fix');
  assert.equal(page.fieldsState(page.NO_FIELDS).kind, '');
  assert.deepEqual([page.countsText(2, 1, w), page.countsText(3, 0, w), page.countsText(0, 1, w)], ['1 to fix · 2 to set', '3 to set', '1 to fix']);

  // Names under a value: up to three, then "and n more", of the count the server gives.
  const named = (...names) => names.map((name, index) => ({ id: 'r' + index, name }));
  assert.deepEqual([page.namesLine(named('WO-1003'), 1, w), page.namesLine(named('WO-1003', 'WO-1015'), 2, w), page.namesLine(named('A', 'B', 'C'), 3, w), page.namesLine(named('A', 'B', 'C', 'D', 'E'), 9, w), page.namesLine(named('A', ''), 2, w)], ['WO-1003', 'WO-1003 and WO-1015', 'A, B and C', 'A, B, C and 6 more', 'A and No name']);
  assert.equal(page.namesLine(named('A', 'B', 'C', 'D'), 4, page.WORDS.de), 'A, B, C und 1 weitere');
  // A value as it shows: a date and time as the scheduler's clock reads it, in the user's language; an end date by the builder's answer.
  const shown = (final, included, end, lang = 'en') => page.shownText(final, included, end, page.DATE_LOCALES[lang], page.WORDS[lang]);
  assert.equal(shown({ type: 'dateTime', text: '2026-10-21T09:00' }, undefined, false), '21 Oct 2026, 09:00');
  assert.equal(shown({ type: 'date', text: '2026-11-20' }, true, true), '20 Nov 2026, whole day');
  assert.equal(shown({ type: 'date', text: '2026-11-20' }, false, true), 'Up to 20 Nov 2026 00:00');
  assert.equal(shown({ type: 'date', text: '2026-11-20' }, undefined, true), '20 Nov 2026');
  assert.equal(shown({ type: 'date', text: '2026-11-20' }, true, false), '20 Nov 2026');
  assert.match(shown({ type: 'dateTime', text: '2026-10-21T09:00' }, undefined, false, 'de'), /^21\. Okt\.? 2026, 09:00$/);
  assert.equal(shown({ type: 'number', text: '52.487' }, undefined, false), '52.487');
  assert.equal(shown({ type: 'text', text: '2026-10-21' }, undefined, false), '2026-10-21', 'a text that looks like a date stays as it is');
  assert.equal(page.sampleValue(whole, '/work/fields/label').final.text, 'WO-0987');
  assert.equal(page.sampleValue(whole, '/work/fields/start'), null);
});

// ------------------------------------------------------------ the modifiers dialog (slice S5b; setup-pages.md section 9)
const KEYS = ['trim', 'nospace', 'upper', 'lower', 'replace', 'remove', 'padleft', 'firstword', 'lastword', 'firstchars', 'lastchars', 'substring', 'before', 'after', 'between', 'split', 'number', 'duration', 'map', 'contains', 'shift', 'end', 'ifempty'];
const TEXT_TAKES = KEYS.filter((key) => key !== 'shift' && key !== 'end');
const WORKS = Object.fromEntries(KEYS.map((key) => [key, ['text']]));
Object.assign(WORKS, { duration: ['number', 'text'], map: ['choice', 'text', 'number', 'boolean'], shift: ['date', 'dateTime'], end: ['dateTime'], ifempty: ['text', 'number', 'date', 'dateTime', 'duration', 'choice', 'boolean'] });
/** A chain as the server describes it: the type at each place, and what each place takes. */
const chainOfTypes = (...types) => ({
  place: '/work/fields/duration',
  places: types.map((type) => (type ? { type, takes: KEYS.filter((key) => WORKS[key].includes(type) || (type === 'list' && WORKS[key].includes('text') && !['split', 'number', 'duration', 'contains', 'ifempty'].includes(key))) } : {})),
  modifiers: KEYS.map((modifier) => ({ modifier, worksOn: WORKS[modifier] })),
});

test('the modifiers dialog: the menu’s groups hold every modifier, and its reasons come from what the server says a place takes', () => {
  // The menu names the engine's 23 modifiers, in the engine's order, each with a name and one line that says what it does, in every language.
  const engine = readFileSync(new URL('../../../plugins/ChronaCore.Plugins/AdapterModifiers.cs', import.meta.url), 'utf8');
  const defined = [...engine.matchAll(/new Definition \{ Key = "([a-z]+)", Name = "([^"]+)"/g)];
  assert.deepEqual(defined.map((found) => found[1]), KEYS);
  assert.deepEqual(plain(page.MOD_GROUPS).flatMap((group) => group.keys), KEYS);
  for (const [, key, name] of defined) assert.equal(page.modName(key, w), name, key);
  assert.equal(page.modName('contains', w, true), 'Contains (gives Yes or No)');
  for (const words of Object.values(page.WORDS)) for (const key of KEYS) assert.ok(words[page.MOD_NAMES[key]] && words['d_' + key], key);
  assert.deepEqual(plain(page.MOD_GROUPS).map((group) => w[group.heading]), ['Clean up text', 'Cut text', 'Turn into', 'Dates', 'Empty values']);
  // Every setting the engine reads has its stored name here, so a changed modifier keeps the settings of the same name.
  for (const [key, names] of Object.entries(page.MOD_SETTINGS)) assert.ok(KEYS.includes(key) && names.length > 0, key);

  // Text: the date modifiers are greyed, and their group says why once; a group with nothing greyed says nothing.
  const text = plain(page.modifierMenu(chainOfTypes('text', 'text'), 1, w, true));
  assert.deepEqual(text.map((group) => group.heading), ['Clean up text', 'Cut text', 'Turn into', 'Dates', 'Empty values']);
  assert.deepEqual(text.map((group) => group.reason), ['', '', '', 'These work on a date or a date and time. Here the value is text.', '']);
  assert.deepEqual(text[3].options, [{ key: 'shift', label: 'Add or subtract time', disabled: true }, { key: 'end', label: 'Start plus length', disabled: true }]);
  assert.deepEqual(text[2].options.map((option) => [option.label, option.disabled]), [['Read as number', false], ['Read as length of time', false], ['Match values', false], ['Contains (gives Yes or No)', false]]);
  // A date: the text groups are greyed whole; Turn into and Dates in part.
  const date = plain(page.modifierMenu(chainOfTypes('date'), 0, w, true));
  assert.deepEqual(date.map((group) => group.reason), [
    'These work on text. Here the value is a date.',
    'These work on text. Here the value is a date.',
    'These work on text or a number or a choice or Yes or No. Here the value is a date.',
    'The greyed ones work on a date and time. Here the value is a date.',
    '',
  ]);
  assert.deepEqual(date[3].options.map((option) => option.disabled), [false, true]);
  // A list, after Split into a list: only what gives text, and Match values.
  const list = plain(page.modifierMenu(chainOfTypes('text', 'list'), 1, w, true));
  assert.deepEqual(list.flatMap((group) => group.options).filter((option) => !option.disabled).map((option) => option.key), ['trim', 'nospace', 'upper', 'lower', 'replace', 'remove', 'padleft', 'firstword', 'lastword', 'firstchars', 'lastchars', 'substring', 'before', 'after', 'between', 'map']);
  // If empty, use is the one modifier of its group: on a list it says itself where it goes (above Split into a list), so the group has no reason of its own.
  assert.deepEqual([list[4].reason, list[4].options.map((option) => [option.key, option.disabled, option.note])], ['', [['ifempty', true, 'Put it above Split into a list.']]]);
  // After a step in a wrong place the type is not known: nothing is offered, and the menu says which step to fix.
  const broken = plain(page.modifierMenu(chainOfTypes('text', 'duration', null, null), 3, w, true));
  assert.ok(broken.every((group) => group.options.every((option) => option.disabled)));
  assert.deepEqual(broken.map((group) => group.reason), ['Fix step 2 first. Until then the value here isn’t known.', '', '', '', '']);
  // Changing a modifier in place names Contains by its own name; the search narrows the groups.
  assert.equal(plain(page.modifierMenu(chainOfTypes('text'), 0, w, false))[2].options[3].label, 'Contains');
  assert.deepEqual(plain(page.searchMenu(text, 'TEXT B')).map((group) => [group.heading, group.options.map((option) => option.key)]), [['Cut text', ['before', 'between']]]);
  assert.deepEqual(plain(page.searchMenu(text, 'zzz')), []);
  assert.equal(page.searchMenu(text, '  ').length, 5);
  for (const words of Object.values(page.WORDS)) assert.ok(!/[{}]/.test(page.modifierMenu(chainOfTypes('date'), 0, words, true).map((group) => group.reason).join(' ')));

  // The chain is read whole or not at all: one for the place, a place for each modifier and one for the end.
  const answer = { chains: [chainOfTypes('text', 'text')] };
  assert.equal(plain(page.chainOf(answer, '/work/fields/duration', 1)).places.length, 2);
  assert.equal(page.chainOf(answer, '/work/fields/duration', 2), null);
  assert.equal(page.chainOf(answer, '/work/fields/label', 1), null);
  assert.equal(page.chainOf({}, '/work/fields/duration', 1), null);
  assert.equal(page.chainOf({ chains: [{ place: '/work/fields/duration', places: [{ type: 'text', takes: 'trim' }], modifiers: [] }] }, '/work/fields/duration', 0), null);
});

test('the modifiers dialog: a new modifier’s starting values, a changed modifier’s kept settings, and what a typed setting takes', () => {
  // The starting values of section 9.
  const start = (key, type = 'text') => plain(page.newModifier(key, type));
  assert.deepEqual([start('trim'), start('padleft'), start('substring'), start('before'), start('after'), start('split'), start('between'), start('duration'), start('shift', 'date'), start('end', 'dateTime'), start('map', 'choice')],
    [{ trim: {} }, { padleft: { character: '0' } }, { substring: { from: 1 } }, { before: { separator: ' ' } }, { after: { separator: ' ' } }, { split: { separator: ',' } }, { between: { startsAfter: '(', endsBefore: ')' } }, { duration: { unit: 'minutes' } }, { shift: { direction: 'subtract', unit: 'days' } }, { end: { unit: 'minutes' } }, { map: { matches: [] } }]);
  // If empty, use starts as a fixed value of the type the value has there; a length in minutes.
  assert.deepEqual([start('ifempty', 'text'), start('ifempty', 'duration'), start('ifempty', 'dateTime'), start('ifempty', '')], [{ ifempty: { fixed: { type: 'text' } } }, { ifempty: { fixed: { type: 'duration', unit: 'minutes' } } }, { ifempty: { fixed: { type: 'dateTime' } } }, { ifempty: {} }]);
  assert.deepEqual([page.modKey({ before: { separator: '-' } }), plain(page.modSettings({ before: { separator: '-' } }))], ['before', { separator: '-' }]);

  // Changing the modifier in place keeps the settings of the same name, and starts the others.
  assert.deepEqual(plain(page.changeModifier({ before: { separator: '-' } }, 'after', 'text')), { after: { separator: '-' } });
  assert.deepEqual(plain(page.changeModifier({ before: { separator: '-' } }, 'split', 'text')), { split: { separator: '-' } });
  assert.deepEqual(plain(page.changeModifier({ substring: { from: 2, length: 3 } }, 'padleft', 'text')), { padleft: { character: '0', length: 3 } });
  assert.deepEqual(plain(page.changeModifier({ firstchars: { characters: 4 } }, 'lastchars', 'text')), { lastchars: { characters: 4 } });
  assert.deepEqual(plain(page.changeModifier({ duration: { unit: 'hours' } }, 'end', 'dateTime')), { end: { unit: 'hours' } });
  // Days stays with a date: a length is in minutes or hours.
  assert.deepEqual(plain(page.changeModifier({ shift: { direction: 'add', amount: 2, unit: 'days' } }, 'end', 'dateTime')), { end: { unit: 'minutes' } });
  assert.deepEqual(plain(page.changeModifier({ replace: { find: 'a', with: 'b' } }, 'trim', 'text')), { trim: {} });
  const same = { before: { separator: '-' } };
  assert.equal(page.changeModifier(same, 'before', 'text'), same);
  // A setting with nothing in it is left out.
  assert.deepEqual([plain(page.withSetting({ padleft: { character: '0' } }, 'length', 3)), plain(page.withSetting({ padleft: { character: '0', length: 3 } }, 'length', undefined))], [{ padleft: { character: '0', length: 3 } }, { padleft: { character: '0' } }]);

  // A whole number takes digits only, from 1 as the server checks; a character one character; a number a minus sign and one decimal mark.
  const typed = (kind, text, before = '') => plain(page.typedSetting(kind, text, before));
  assert.deepEqual([typed('whole', '14'), typed('whole', '1x', '1'), typed('whole', '1.5', '1'), typed('whole', '-1'), typed('whole', ' 7 ')], [{ text: '14', refused: '' }, { text: '1', refused: 'keyDigits' }, { text: '1', refused: 'keyDigits' }, { text: '', refused: 'keyDigits' }, { text: '7', refused: '' }]);
  assert.deepEqual(typed('whole', '1234567', '123456'), { text: '123456', refused: 'keyDigits' }, 'a number the draft can always hold');
  assert.equal(page.SETTING_DIGITS, 6);
  assert.deepEqual([typed('character', '0'), typed('character', ''), typed('character', '00', '0'), typed('character', ' ')], [{ text: '0', refused: '' }, { text: '', refused: '' }, { text: '0', refused: 'msCharacter' }, { text: ' ', refused: '' }]);
  assert.deepEqual([typed('number', '-12,5'), typed('number', '1e3', '1'), typed('number', '-'), typed('number', '1.2.3', '1.2')], [{ text: '-12.5', refused: '' }, { text: '1', refused: 'keyNumber' }, { text: '-', refused: '' }, { text: '1.2', refused: 'keyNumber' }]);
  assert.deepEqual(typed('text', ' any thing '), { text: ' any thing ', refused: '' });
  // A refused key says what the box takes, under a value that is still valid: never the sentence of an empty value.
  assert.deepEqual([w.keyDigits, w.keyNumber], ['Type digits only.', 'Type a number, such as 12.5.']);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const key of ['keyDigits', 'keyNumber', 'msCharacter']) assert.ok(words[key], `${lang} ${key}`);
    assert.notEqual(words.keyDigits, words.fixedWhole, lang);
    assert.notEqual(words.keyDigits, words.msAmount, lang);
    assert.ok(words.keyNumber.includes('12.5'), `${lang}: the example's decimal mark is the point the box takes`);
  }
  assert.deepEqual([page.wholeOf('14'), page.wholeOf(''), page.wholeOf('007')], [14, undefined, 7]);
  // The separator's list: one of the five, or Other text, also while its text is not entered yet.
  assert.deepEqual([' ', '-', '/', ',', ';', 'x', '', undefined].map((one) => page.separatorChoice(one)), [' ', '-', '/', ',', ';', 'other', 'other', 'other']);
  assert.deepEqual(plain(page.SEPARATORS).map((one) => w[page.SEP_WORDS[one]]), ['Space', 'Hyphen (-)', 'Slash (/)', 'Comma (,)', 'Semicolon (;)']);
  // If empty, use: a column not picked yet is held on the page only; the check and the draft get the modifier without it.
  const unpicked = [{ trim: {} }, { ifempty: { column: { steps: [], column: '' } } }, { ifempty: { column: { steps: [], column: 'fsdemo_name' } } }];
  assert.deepEqual(plain(page.modifiersForDraft(unpicked)), [{ trim: {} }, { ifempty: {} }, { ifempty: { column: { steps: [], column: 'fsdemo_name' } } }]);
  assert.deepEqual(plain(page.IFEMPTY_COLUMN_TYPES), ['text', 'number', 'date', 'dateTime']);
  assert.equal(page.kindsOf(unpicked), 'trim ifempty ifempty');

  // Done writes the modifiers to the draft; none leaves the value without the member.
  const config = { schemaVersion: 1, work: { fields: { duration: { path: { steps: [], column: 'fsdemo_estimatedtime' } } } } };
  page.setModifiers(config, 'work', 'duration', [{ trim: {} }]);
  assert.deepEqual(plain(config.work.fields.duration), { path: { steps: [], column: 'fsdemo_estimatedtime' }, modifiers: [{ trim: {} }] });
  page.setModifiers(config, 'work', 'duration', []);
  assert.deepEqual(plain(config.work.fields.duration), { path: { steps: [], column: 'fsdemo_estimatedtime' } });

  // A match's source value is typed to the value at the step; "Add a match" adds the value once.
  assert.deepEqual([plain(page.matchFrom('text', 'A')), plain(page.matchFrom('text', '')), plain(page.matchFrom('number', '2.5')), plain(page.matchFrom('number', '-')), plain(page.matchFrom('choice', '200')), plain(page.matchFrom('boolean', 'true'))],
    [{ type: 'text', value: 'A' }, { type: 'text' }, { type: 'number', value: 2.5 }, { type: 'number' }, { type: 'choice', value: 200 }, { type: 'boolean', value: true }]);
  assert.deepEqual([page.matchText({ type: 'choice', value: 200 }), page.matchText({ type: 'boolean', value: false }), page.matchText({ type: 'text' }), page.matchText(undefined)], ['200', 'false', '', '']);
  const map = [{ trim: {} }, { map: { matches: [{ from: { type: 'choice', value: 100 }, to: 'Open' }] } }];
  const added = page.withMatch(map, 1, { type: 'choice', value: 200 });
  assert.deepEqual([plain(added.mods[1]), added.row], [{ map: { matches: [{ from: { type: 'choice', value: 100 }, to: 'Open' }, { from: { type: 'choice', value: 200 }, to: '' }] } }, 1]);
  assert.equal(map[1].map.matches.length, 1, 'the draft’s own modifiers are not changed');
  assert.equal(page.withMatch(added.mods, 1, { type: 'choice', value: 200 }).row, 1);
  assert.equal(page.withMatch(map, 0, { type: 'choice', value: 200 }).row, -1);
  assert.equal(page.dotted(' 60 min'), '·60·min');
});

test('the modifiers dialog: each of a modifier’s problems has its own sentence, in every language; the note says what to do first', () => {
  const problem = (code, kind, parameters, place = '/work/fields/duration/modifiers/1') => ({ code, place, kind, sentence: 'The server’s English sentence.', parameters: Object.entries(parameters || {}).map(([name, value]) => ({ name, value })) });
  const said = (one, type = 'text', words = w) => page.modifierProblemText(one, type, words);
  const setting = (modifier, name, wrong) => problem(wrong ? 'modifier_setting_wrong' : 'modifier_setting_missing', 'toFix', { modifier, setting: name });
  const cases = [
    [problem('modifier_wrong_place', 'toFix', { modifier: 'before', worksOn: 'text', here: 'duration', moveAboveStep: '2' }), 'text', 'Text before works on text. Move it above step 2, or remove it.'],
    [problem('modifier_wrong_place', 'toFix', { modifier: 'shift', worksOn: 'date,dateTime', here: 'text' }), 'text', 'Add or subtract time works on a date or a date and time. Here the value is text. Remove it.'],
    [setting('replace', 'find'), 'text', 'Enter the text to find.'],
    [setting('remove', 'text'), 'text', 'Enter the text to remove.'],
    [setting('padleft', 'length'), 'text', 'Enter a length from 1.'],
    [setting('padleft', 'length', true), 'text', 'Enter a length from 1 to 4000.'],
    [setting('padleft', 'character'), 'text', 'Enter one character.'],
    [setting('padleft', 'character', true), 'text', 'Enter one character.'],
    [setting('firstchars', 'characters'), 'text', 'Enter a number from 1.'],
    [setting('lastchars', 'characters', true), 'text', 'Enter a number from 1.'],
    [setting('substring', 'from'), 'text', 'Enter a start position from 1.'],
    [setting('substring', 'length', true), 'text', 'Enter a length from 1.'],
    [setting('before', 'separator'), 'text', 'Enter the separator.'],
    [setting('after', 'separator'), 'text', 'Enter the separator.'],
    [setting('split', 'separator'), 'text', 'Enter the separator.'],
    [setting('between', 'startsAfter'), 'text', 'Enter both marks.'],
    [setting('between', 'endsBefore'), 'text', 'Enter both marks.'],
    [setting('duration', 'unit'), 'text', 'Pick minutes or hours.'],
    [setting('contains', 'lookFor'), 'text', 'Enter the text to look for.'],
    [setting('shift', 'direction'), 'date', 'Pick add or subtract.'],
    [setting('shift', 'amount'), 'date', 'Enter a whole number from 1.'],
    [setting('shift', 'amount', true), 'date', 'Enter a whole number from 1.'],
    [setting('shift', 'unit'), 'dateTime', 'Pick minutes, hours or days.'],
    [setting('shift', 'unit'), 'date', 'A date moves by whole days. Pick days.'],
    [setting('shift', 'unit', true), 'date', 'A date moves by whole days. Pick days.'],
    [setting('end', 'lengthColumn'), 'dateTime', 'Pick the column that holds the length.'],
    [setting('end', 'unit'), 'dateTime', 'Pick minutes or hours.'],
    [setting('ifempty', 'fixed'), 'text', 'Enter the value to use.'],
    [setting('ifempty', 'fixed', true), 'duration', 'Enter a length of 1 or more.'],
    [setting('ifempty', 'unit'), 'duration', 'Pick minutes or hours.'],
    [setting('ifempty', 'add', true), 'dateTime', 'Enter a whole number to add.'],
    [setting('ifempty', 'add'), 'dateTime', 'Pick minutes, hours or days.'],
    [setting('ifempty', 'add'), 'date', 'A date moves by whole days. Pick days.'],
    [problem('length_column_not_whole', 'toFix', { modifier: 'end', setting: 'lengthColumn', column: 'fsdemo_name', columnName: 'Name' }), 'dateTime', 'Name isn’t a whole-number column. Pick a whole-number column that holds the length.'],
    [problem('ifempty_wrong_type', 'toFix', { modifier: 'ifempty', setting: 'fixed', gives: 'text', needs: 'number' }), 'number', 'The value to use is text. Here the value is a number. Enter a number.'],
    [problem('ifempty_unknown_choice', 'toFix', { modifier: 'ifempty', setting: 'fixed' }), 'choice', 'This isn’t one of the choice’s values. Pick one of them.'],
    [problem('ifempty_fixed_only', 'toFix', { modifier: 'ifempty', setting: 'column', here: 'duration' }), 'duration', 'Here the value is a length of time, which takes a fixed value only. Enter a fixed value.'],
    [problem('ifempty_same_column', 'toFix', { modifier: 'ifempty', setting: 'column' }), 'text', 'The other column can’t be the empty column itself. Pick another column.'],
    [problem('ifempty_column_wrong_type', 'toFix', { modifier: 'ifempty', setting: 'column', gives: 'number', needs: 'text' }), 'text', 'This column gives a number. Here the value is text. Pick a column that gives text.'],
    [problem('match_none', 'toSet', { modifier: 'map' }), 'choice', 'Add at least one match.'],
    [problem('match_from_not_set', 'toSet', { modifier: 'map', match: '0' }), 'choice', 'Pick a code.'],
    [problem('match_from_not_set', 'toSet', { modifier: 'map', match: '0' }), 'text', 'Enter a value.'],
    [problem('match_to_not_set', 'toSet', { modifier: 'map', match: '1', value: '200 Confirmed' }), 'choice', 'Enter what 200 Confirmed becomes.'],
    [problem('match_other_not_set', 'toSet', { modifier: 'map' }), 'choice', 'Enter what any other value becomes.'],
    [problem('match_twice', 'toFix', { modifier: 'map', match: '1', value: '100 Open' }), 'choice', '100 Open is already matched.'],
    [problem('match_wrong_type', 'toFix', { modifier: 'map', match: '0', gives: 'text', needs: 'choice' }), 'choice', 'A match is for text. Here the value is a choice. Enter a choice.'],
    // The other column's own problem has the fields' words.
    [problem('column_not_found', 'toFix', { column: 'new_gone', table: 'fsdemo_workorder', tableName: 'Work order' }), 'text', 'new_gone no longer exists on Work order. Pick another column.'],
    [problem('time_does_not_exist', 'toFix', { modifier: 'ifempty', setting: 'fixed' }), 'dateTime', 'The scheduler’s clock skips this time. Enter another time.'],
  ];
  for (const [one, type, english] of cases) {
    assert.equal(said(one, type), english, one.code);
    for (const [lang, words] of Object.entries(page.WORDS)) {
      const text = said(one, type, words);
      assert.ok(text && !/[{}]/.test(text), `${lang} words ${one.code} with its values`);
      if (lang !== 'en') assert.notEqual(text, 'The server’s English sentence.', `${lang} has its own words for ${one.code}`);
    }
  }
  // Every code of a modifier's own problems has a case above, and so has every setting the engine names in one.
  const covered = new Set(cases.map((one) => one[0].code));
  assert.deepEqual(plain(page.MODIFIER_CODES).filter((code) => !covered.has(code)), []);
  const engine = readFileSync(new URL('../../../plugins/ChronaCore.Plugins/AdapterModifiers.cs', import.meta.url), 'utf8');
  const named = new Set();
  for (const found of engine.matchAll(/(?:Missing|Wrong|FromOne)\(spec, index, key, "(\w+)"/g)) named.add(found[1]);
  assert.deepEqual([...named].sort(), ['add', 'amount', 'character', 'characters', 'direction', 'endsBefore', 'find', 'fixed', 'from', 'length', 'lengthColumn', 'lookFor', 'separator', 'startsAfter', 'text', 'unit']);
  const settings = new Set(Object.keys(page.SETTING_WORDS).map((key) => key.split('.')[1]));
  assert.deepEqual([...named].filter((name) => !settings.has(name)), []);
  for (const key of Object.values(page.SETTING_WORDS).concat(Object.values(page.MODIFIER_WORDS))) assert.ok(w[key], key);
  // The longest text Fill to a length makes is the engine's, named in the page's sentence.
  assert.match(engine, /public const int LongestFill = 4000;/);
  assert.equal(said(cases[2][0], 'text', page.WORDS.de), 'Geben Sie den zu suchenden Text ein.');
  // A code the page does not know, or a known one without a value it names, shows the server's sentence.
  assert.equal(said(problem('brand_new_code', 'toFix', {})), 'The server’s English sentence.');
  assert.equal(said(problem('match_twice', 'toFix', { modifier: 'map', match: '1' })), 'The server’s English sentence.');
  assert.equal(said(problem('modifier_wrong_place', 'toFix', { modifier: 'brand_new', worksOn: 'text', here: 'text' })), 'The server’s English sentence.');
  assert.equal(said(setting('brand_new', 'thing')), 'The server’s English sentence.');

  // Where a problem shows in the step's settings.
  assert.deepEqual(cases.slice(0, 3).concat(cases.slice(33, 36), cases.slice(39, 44)).map((one) => page.problemSetting(one[0])), ['', '', 'find', 'lengthColumn', 'fixed', 'fixed', 'matches', 'match:0', 'match:0', 'match:1', 'anyOther']);

  // What holds Done back, the first step first, and the note beside Done.
  const place = '/work/fields/duration';
  const wrongType = (parameters, at = place + '/modifiers') => problem('wrong_type', 'toFix', { field: 'duration', gives: 'text', needs: 'duration', ...parameters }, at);
  const found = [wrongType({ add: 'duration' }), problem('modifier_setting_missing', 'toFix', { modifier: 'replace', setting: 'find' }, place + '/modifiers/2'), problem('match_none', 'toSet', { modifier: 'map' }, place + '/modifiers/0'), problem('end_date_not_stated', 'toSet', {}, place + '/endDateIncluded'), problem('field_not_set', 'toSet', {}, '/work/fields/label')];
  const blocking = page.chainBlocks(found, place);
  assert.deepEqual(plain(blocking).map((one) => one.code), ['match_none', 'modifier_setting_missing', 'wrong_type']);
  assert.equal(page.doneNote(blocking, w), 'Finish step 1 first.');
  assert.equal(page.doneNote(blocking.slice(1), w), 'Fix step 3 first.');
  assert.equal(page.doneNote(blocking.slice(2), w), 'Add Read as length of time first.');
  assert.equal(page.doneNote([wrongType({ gives: 'list', needs: 'text', remove: 'split' })], w), 'Remove Split into a list first.');
  assert.equal(page.doneNote([wrongType({ gives: 'boolean', needs: 'dateTime,date' }, place)], w), 'Make the final value a date and time first.');
  assert.equal(page.doneNote([cases[0][0]], w), 'Move step 2 above step 2 first.');
  assert.equal(page.doneNote([cases[1][0]], w), 'Remove step 2 first.');
  assert.equal(page.doneNote([], w), '');
  assert.equal(page.chainBlocks([wrongType({}, place)], place).length, 1, 'a value with no modifiers and the wrong type');
  assert.equal(page.finalTypeText(wrongType({ add: 'duration' }), 'Duration', w), 'This gives text. Duration needs a length of time.');
  assert.equal(page.finalTypeText(wrongType({ gives: 'colour' }), 'Duration', w), 'The server’s English sentence.');
  for (const words of Object.values(page.WORDS)) for (const list of [blocking, blocking.slice(1), blocking.slice(2), [cases[0][0]], [cases[1][0]]]) assert.ok(!/[{}]/.test(page.doneNote(list, words)));
});

test('the modifiers dialog: a step reads as its name with its settings, in the user’s language', () => {
  const of = { type: 'text', columnName: (path) => (path.column === 'fsdemo_estimatedminutes' ? 'Estimated minutes' : path.column === 'fsdemo_scheduledstart' ? 'Scheduled start' : path.column), options: [{ value: 100, label: 'Open' }], locale: 'en-GB' };
  const sum = (mod, more = {}, words = w) => page.modSummary(mod, { ...of, ...more }, words);
  assert.deepEqual([
    sum({ trim: {} }), sum({ replace: { find: 'a', with: 'b' } }), sum({ replace: { find: 'a' } }), sum({ remove: { text: ' min' } }), sum({ padleft: { length: 3, character: '0' } }), sum({ padleft: { character: '0' } }),
    sum({ firstchars: { characters: 2 } }), sum({ substring: { from: 1, length: 4 } }), sum({ before: { separator: ' ' } }), sum({ after: { separator: 'x' } }), sum({ after: { separator: '' } }), sum({ split: { separator: ',' } }), sum({ between: { startsAfter: '(', endsBefore: ')' } }),
    sum({ number: {} }), sum({ duration: { unit: 'minutes' } }), sum({ duration: { unit: 'hours' } }), sum({ contains: { lookFor: 'VIP' } }),
  ], [
    'Trim spaces', 'Replace text (“a” with “b”)', 'Replace text (“a” with “”)', 'Remove text (“ min”)', 'Fill to a length (to 3 with “0”)', 'Fill to a length (to ? with “0”)',
    'First characters (2)', 'Take part of the text (from 1, length 4)', 'Text before (space)', 'Text after (“x”)', 'Text after (?)', 'Split into a list (at comma)', 'Text between (“(” and “)”)',
    'Read as number', 'Read as length of time (minutes)', 'Read as length of time (hours)', 'Contains (“VIP”)',
  ]);
  assert.deepEqual([
    sum({ map: { matches: [] } }), sum({ map: { matches: [{}] } }), sum({ map: { matches: [{}, {}], anyOther: { to: 'x' } } }),
    sum({ shift: { direction: 'subtract', amount: 14, unit: 'days' } }), sum({ shift: { direction: 'add', amount: 1, unit: 'hours' } }), sum({ shift: { direction: 'subtract', unit: 'days' } }),
    sum({ end: { lengthColumn: 'fsdemo_estimatedminutes', unit: 'minutes' } }), sum({ end: { unit: 'hours' } }),
  ], [
    'Match values (0 matches)', 'Match values (1 match)', 'Match values (2 matches, any other value)',
    'Add or subtract time (14 days earlier)', 'Add or subtract time (1 hour later)', 'Add or subtract time (? days earlier)',
    'Start plus length (Estimated minutes, minutes)', 'Start plus length (?, hours)',
  ]);
  // If empty, use: the fixed value as its type reads, or the other column with the time added.
  assert.deepEqual([
    sum({ ifempty: { fixed: { type: 'text', value: 'n/a' } } }), sum({ ifempty: { fixed: { type: 'text' } } }), sum({ ifempty: {} }), sum({ ifempty: { fixed: { type: 'number', value: 2.5 } } }),
    sum({ ifempty: { fixed: { type: 'duration', value: 1, unit: 'hours' } } }), sum({ ifempty: { fixed: { type: 'duration', value: 90, unit: 'minutes' } } }), sum({ ifempty: { fixed: { type: 'date', value: '2026-11-30' } } }), sum({ ifempty: { fixed: { type: 'dateTime', value: '2026-11-30T09:00' } } }),
    sum({ ifempty: { fixed: { type: 'boolean', value: false } } }), sum({ ifempty: { fixed: { type: 'choice', value: 100 } } }),
    sum({ ifempty: { column: { steps: [], column: 'fsdemo_scheduledstart' }, add: { amount: 2, unit: 'hours' } } }, { type: 'dateTime' }), sum({ ifempty: { column: { steps: [], column: 'fsdemo_scheduledstart' }, add: { amount: 1, unit: 'hours' } } }, { type: 'date' }),
    sum({ ifempty: { column: { steps: [], column: 'fsdemo_scheduledstart' } } }), sum({ ifempty: { column: { steps: [], column: '' } } }),
  ], [
    'If empty, use (“n/a”)', 'If empty, use (?)', 'If empty, use (?)', 'If empty, use (2.5)',
    'If empty, use (1 hour)', 'If empty, use (90 minutes)', 'If empty, use (30 Nov 2026)', 'If empty, use (30 Nov 2026, 09:00)',
    'If empty, use (No)', 'If empty, use (100 Open)',
    'If empty, use (Scheduled start plus 2 hours)', 'If empty, use (Scheduled start plus 1 day)',
    'If empty, use (Scheduled start)', 'If empty, use (?)',
  ]);
  assert.equal(sum({ before: { separator: ' ' } }, {}, page.WORDS.de), 'Text davor (Leerzeichen)');
  assert.equal(sum({ shift: { direction: 'subtract', amount: 14, unit: 'days' } }, {}, page.WORDS.de), 'Zeit addieren oder abziehen (14 Tage früher)');
  assert.equal(sum({ replace: { find: 'a', with: 'b' } }, {}, page.WORDS.fr), 'Remplacer du texte (« a » par « b »)');

  // The other column of If empty, use: only a column that gives the type as it is, and never the empty column itself.
  const column = (logicalName, type, more = {}) => ({ logicalName, displayName: logicalName, type, requiredLevel: 'none', validForUpdate: true, ...more });
  const tables = { fsdemo_workorder: { state: 'done', failure: null, table: { logicalName: 'fsdemo_workorder', displayName: 'Work order', displayCollectionName: 'Work orders', columns: [column('fsdemo_name', 'text'), column('fsdemo_summary', 'text'), column('fsdemo_estimatedminutes', 'wholeNumber'), column('fsdemo_status', 'choice')], relationships: [] } } };
  const fit = { field: 'ifempty', accepts: ['text'], columnTypes: ['text'], written: false, resourceTable: '', taken: '', takenBy: '', exact: true, not: { path: { steps: [], column: 'fsdemo_name' }, reason: w.msIsEmptyColumn } };
  const picker = { optional: false, noneSub: '', fixed: false, fieldLabel: w.sValueToUse, value: null, keepCase: false };
  const level = plain(page.levelOf('fsdemo_workorder', [], tables, fit, picker, (name) => name, w));
  assert.deepEqual(level.map((group) => [group.key, group.options.map((option) => [option.column, option.disabled, option.reason])]), [['on', [['fsdemo_summary', false, '']]], ['cant', [['fsdemo_name', true, 'This is the column that is empty.']]]]);
  assert.deepEqual(plain(page.searchOf('fsdemo_workorder', tables, fit, picker, 'fsdemo', (name) => name, w)).options.map((option) => option.column), ['fsdemo_summary']);
  // A field's own picker still offers what a modifier can turn into the type needed.
  assert.deepEqual(plain(page.levelOf('fsdemo_workorder', [], tables, { ...fit, exact: false, not: undefined, columnTypes: fieldInfo('name').columnTypes }, picker, (name) => name, w))[0].options.map((option) => option.column), ['fsdemo_name', 'fsdemo_summary', 'fsdemo_estimatedminutes', 'fsdemo_status']);
});

// ------------------------------------------------------------ the filter editor (slice S6b; setup-pages.md sections 7.1, 8.1 and 10)
const caseOf = (folder, name) => JSON.parse(readFileSync(new URL(`../../chrona-contracts/cases/adapter/${folder}/${name}.json`, import.meta.url), 'utf8'));
const pathTo = (name, ...steps) => ({ steps, column: name });
const FILTER_FIT = { field: 'Condition 1', accepts: [], columnTypes: [], written: false, resourceTable: '', taken: '', takenBy: '', filter: true };

test('filters: the draft’s shape, the order of entry and what a pick clears', () => {
  // A draft with no filter is All records. Only records that match adds one empty line under All of these.
  const config = { ...CONNECTED };
  assert.equal(page.filterOf(config, 'resources'), null);
  assert.equal(page.isMatching(null), false);
  const first = plain(page.withUse(null, 'matching'));
  assert.deepEqual(first, { use: 'matching', join: 'all', items: [{ condition: {} }] });
  page.putFilter(config, 'resources', first);
  assert.deepEqual(plain(config.resources), { filter: first });
  assert.deepEqual(plain(page.filterOf(config, 'resources')), first);
  assert.deepEqual([page.filterPlace('resources'), page.filterPlace('work')], ['/resources/filter', '/work/filter']);
  // All records with nothing entered: the draft holds no filter again, as before the builder looked.
  assert.equal(page.withUse(first, 'all'), null);
  page.putFilter(config, 'resources', null);
  assert.deepEqual(plain(config), CONNECTED);
  // With a column picked the lines stay for a change of mind, and come back with Only records that match.
  const active = pathTo('fsdemo_active');
  const picked = plain(page.withLine(first, { item: 0, inner: -1 }, page.withColumn({}, active)));
  assert.deepEqual(picked.items, [{ condition: { column: active } }]);
  const kept = plain(page.withUse(picked, 'all'));
  assert.deepEqual(kept, { use: 'all', join: 'all', items: picked.items });
  assert.equal(page.isMatching(kept), false);
  assert.deepEqual(plain(page.withUse(kept, 'matching')), picked);

  // Lines and groups: a new group starts as Any of these with one empty line; one level of groups.
  let filter = page.addLine(picked, -1);
  filter = page.addGroup(filter);
  filter = page.addLine(filter, 2);
  assert.deepEqual(plain(filter.items), [{ condition: { column: active } }, { condition: {} }, { group: { join: 'any', conditions: [{}, {}] } }]);
  assert.deepEqual(plain(page.linesOf(filter)).map((one) => one.at), [{ item: 0, inner: -1 }, { item: 1, inner: -1 }, { item: 2, inner: 0 }, { item: 2, inner: 1 }]);
  assert.deepEqual([page.linePlace('/work/filter', { item: 1, inner: -1 }), page.linePlace('/work/filter', { item: 2, inner: 1 })], ['/work/filter/items/1/condition', '/work/filter/items/2/group/conditions/1']);
  assert.equal(plain(page.withJoin(filter, -1, 'any')).join, 'any');
  assert.equal(plain(page.withJoin(filter, 2, 'all')).items[2].group.join, 'all');
  assert.equal(plain(page.withJoin(filter, 2, 'all')).join, 'all');
  const inGroup = page.withLine(filter, { item: 2, inner: 1 }, { column: pathTo('fsdemo_team') });
  assert.deepEqual(plain(page.lineOf(inGroup, { item: 2, inner: 1 })), { column: pathTo('fsdemo_team') });
  assert.deepEqual(plain(page.lineOf(inGroup, { item: 2, inner: 0 })), {});
  assert.equal(page.lineOf(inGroup, { item: 5, inner: -1 }), null);
  // Remove a line of the filter, and of a group; a group with no line stays, to be filled or deleted.
  assert.deepEqual(plain(page.removeLine(inGroup, { item: 1, inner: -1 }).items).length, 2);
  const emptied = page.removeLine(page.removeLine(inGroup, { item: 2, inner: 1 }), { item: 2, inner: 0 });
  assert.deepEqual(plain(emptied.items[2]), { group: { join: 'any', conditions: [] } });
  // Ungroup puts the group's lines in its place; Delete group takes them away.
  assert.deepEqual(plain(page.ungroup(inGroup, 2).items), [{ condition: { column: active } }, { condition: {} }, { condition: {} }, { condition: { column: pathTo('fsdemo_team') } }]);
  assert.deepEqual(plain(page.deleteGroup(inGroup, 2).items), [{ condition: { column: active } }, { condition: {} }]);
  // With a line only in a group, All records still keeps the lines.
  assert.notEqual(page.withUse({ use: 'matching', join: 'all', items: [{ group: { join: 'any', conditions: [{ column: active }] } }] }, 'all'), null);
  assert.equal(page.withUse({ use: 'matching', join: 'all', items: [{ group: { join: 'any', conditions: [{}] } }] }, 'all'), null);

  // The order of entry. Changing the column clears the operator and the value; the same column changes nothing.
  const whole = { column: active, operator: 'equals', value: { type: 'boolean', value: true } };
  assert.deepEqual(plain(page.withColumn(whole, pathTo('fsdemo_team'))), { column: pathTo('fsdemo_team') });
  assert.equal(page.withColumn(whole, pathTo('fsdemo_active')), whole);
  // What an operator takes is the server's answer for the column.
  const TEXT = caseOf('describe-result', 'condition-text').condition;
  assert.deepEqual(['equals', 'in', 'empty', 'atLeast', undefined].map((operator) => page.takesOf(TEXT, operator)), ['one', 'list', 'none', '', '']);
  assert.equal(page.takesOf(null, 'equals'), '');
  // Between two operators that take one value the value stays; to or from "is one of" it is cleared; an operator that takes none holds none.
  const typed = { column: pathTo('fsdemo_state'), operator: 'equals', value: { type: 'text', value: 'KS' } };
  assert.deepEqual(plain(page.withOperator(typed, 'startsWith', 'one', 'one')), { ...typed, operator: 'startsWith' });
  assert.deepEqual(plain(page.withOperator(typed, 'in', 'list', 'one')), { column: typed.column, operator: 'in' });
  const listed = { column: typed.column, operator: 'in', values: [{ type: 'text', value: 'KS' }] };
  assert.deepEqual(plain(page.withOperator(listed, 'equals', 'one', 'list')), { column: typed.column, operator: 'equals' });
  assert.deepEqual(plain(page.withOperator(typed, 'empty', 'none', 'one')), { column: typed.column, operator: 'empty' });
  assert.deepEqual(plain(page.withOperator({ column: typed.column }, 'equals', 'one', '')), { column: typed.column, operator: 'equals' });
  // A value not entered leaves the line without one; a list with none likewise.
  assert.deepEqual(plain(page.withValue(typed, { type: 'text', value: 'MO' })).value, { type: 'text', value: 'MO' });
  assert.deepEqual(plain(page.withValue(typed, null)), { column: typed.column, operator: 'equals' });
  assert.deepEqual(plain(page.withValue(typed, { type: 'number' })), { column: typed.column, operator: 'equals' });
  assert.deepEqual(plain(page.withValues(listed, [])), { column: typed.column, operator: 'in' });
  assert.deepEqual(plain(page.toggledValue(listed.values, { type: 'text', value: 'MO' }, true)), [{ type: 'text', value: 'KS' }, { type: 'text', value: 'MO' }]);
  assert.deepEqual(plain(page.toggledValue(listed.values, { value: 'KS', type: 'text' }, false)), []);
  assert.deepEqual(plain(page.toggledValue(undefined, { type: 'choice', value: 2 }, true)), [{ type: 'choice', value: 2 }]);

  // The part of a line that is still empty, in the order of entry: the line says it at once.
  const need = (line, support = TEXT) => plain(page.lineNeed(line, support));
  assert.deepEqual(need({}), { part: 'column', key: 'pickAColumn' });
  assert.deepEqual(need({ column: typed.column }), { part: 'operator', key: 'needOperator' });
  assert.deepEqual(need({ column: typed.column, operator: 'equals' }), { part: 'value', key: 'needEnterValue' });
  assert.deepEqual(need({ column: typed.column, operator: 'equals', value: { type: 'text', value: '' } }), { part: 'value', key: 'needEnterValue' });
  assert.deepEqual(need({ column: typed.column, operator: 'in' }), { part: 'value', key: 'needValues' });
  assert.deepEqual(need({ column: typed.column, operator: 'in', values: [] }), { part: 'value', key: 'needValues' });
  assert.equal(need({ column: typed.column, operator: 'empty' }), null);
  assert.equal(need(typed), null);
  assert.equal(need(listed), null);
  // A value that is picked says to pick; whether an operator takes a value is not guessed while the column is not read.
  assert.deepEqual(need({ column: active, operator: 'equals' }, caseOf('describe-result', 'condition-boolean').condition), { part: 'value', key: 'needPickValue' });
  assert.deepEqual(need({ column: active, operator: 'equals' }, caseOf('describe-result', 'condition-record').condition), { part: 'value', key: 'needPickValue' });
  assert.equal(need({ column: active, operator: 'equals' }, null), null);
  // A column the server refuses asks for nothing more: the line says why the column can't be used.
  assert.equal(need({ column: active }, caseOf('describe-result', 'condition-refused').condition), null);
  for (const key of ['pickAColumn', 'needOperator', 'needEnterValue', 'needPickValue', 'needValues']) assert.ok(w[key], key);
  assert.deepEqual(['choice', 'boolean', 'record', 'text', 'number', 'date', undefined].map((kind) => page.picksValue(kind)), [true, true, true, false, false, false, false]);

  // A number's box: digits, a minus sign first, one decimal mark (a point or a comma) unless the column holds whole numbers.
  const typedIn = (text, before = '', whole = false) => plain(page.typedNumber(text, before, whole));
  assert.deepEqual(typedIn('12,5'), { text: '12.5', refused: '' });
  assert.deepEqual(typedIn('-0.25'), { text: '-0.25', refused: '' });
  assert.deepEqual(typedIn('-'), { text: '-', refused: '' });
  assert.deepEqual(typedIn('12.5x', '12.5'), { text: '12.5', refused: 'keyNumber' });
  assert.deepEqual(typedIn('1.2.3', '1.2'), { text: '1.2', refused: 'keyNumber' });
  assert.deepEqual(typedIn('2.', '2', true), { text: '2', refused: 'fixedWhole' });
  assert.deepEqual(typedIn('-7', '', true), { text: '-7', refused: '' });
  assert.deepEqual(typedIn('1'.repeat(page.NUMBER_DIGITS + 1), '1', true), { text: '1', refused: 'fixedWhole' });
  assert.deepEqual(typedIn(' 1 000 ', ''), { text: '1000', refused: '' });
  // A choice's value shows with its code, as the prototype does; Yes or No by its label.
  assert.deepEqual([page.optionText({ value: 100, label: 'Open' }), page.optionText({ value: true, label: 'Yes' })], ['100 Open', 'Yes']);
  assert.deepEqual([plain(page.optionFixed({ value: 100, label: 'Open' })), plain(page.optionFixed({ value: false, label: 'No' }))], [{ type: 'choice', value: 100 }, { type: 'boolean', value: false }]);
  // A date input's colour scheme, from the theme's resolved background where the input stands: dark or light by its
  // lightness, and nothing when the colour cannot be read (the browser's own scheme then stays).
  assert.deepEqual(['#ffffff', '#292929', ' #1f1f1f ', '#FAFAFA', '#fff', '#000', 'rgb(41, 41, 41)', 'rgba(250 250 250 / 1)', 'rgb(0, 120, 212)', '', 'white', 'var(--x)'].map((color) => page.schemeOf(color)), ['light', 'dark', 'dark', 'light', 'light', 'dark', 'dark', 'light', 'dark', '', '', '']);
  assert.equal(page.conditionKey('fsdemo_workorder', pathTo('fsdemo_state', { lookup: 'fsdemo_servicelocation' })), 'fsdemo_workorder|{"column":"fsdemo_state","steps":[{"lookup":"fsdemo_servicelocation"}]}');
});

test('filters: the server’s answers are read whole or not at all; the rail’s line and the states come from them', () => {
  // What a picked column takes: every saved answer of the contract is read as it is.
  for (const name of ['condition-text', 'condition-number', 'condition-date', 'condition-boolean', 'condition-choice', 'condition-record']) {
    const saved = caseOf('describe-result', name);
    const read = plain(page.conditionOf(saved));
    assert.deepEqual(read, saved.condition, name);
    assert.ok(page.VALUE_KINDS.includes(read.value) && read.operators.every((one) => page.TAKES.includes(one.takes) && w[page.OPERATOR_WORDS[one.operator]]), name);
  }
  // Every operator of the contract has its words.
  assert.deepEqual(Object.keys(page.OPERATOR_WORDS), ['equals', 'notEquals', 'in', 'startsWith', 'lessThan', 'atMost', 'greaterThan', 'atLeast', 'empty', 'notEmpty']);
  assert.deepEqual(Object.values(page.OPERATOR_WORDS).map((key) => w[key]), ['equals', 'does not equal', 'is one of', 'starts with', 'is less than', 'is at most', 'is greater than', 'is at least', 'is empty', 'is not empty']);
  assert.deepEqual(plain(page.conditionOf(caseOf('describe-result', 'condition-refused'))), { displayName: 'Total', refused: 'A calculated or formula column can’t be used in a filter: Dataverse can’t compare it through an index.', refusedCode: 'column_calculated' });
  // An answer without what a line draws is a failed read, never a column with nothing to pick.
  const text = caseOf('describe-result', 'condition-text').condition;
  const choice = caseOf('describe-result', 'condition-choice').condition;
  const record = caseOf('describe-result', 'condition-record').condition;
  for (const broken of [{}, { condition: { ...text, displayName: undefined } }, { condition: { ...text, value: 'colour' } }, { condition: { ...text, operators: [] } }, { condition: { ...text, operators: undefined } }, { condition: { ...text, operators: [{ operator: 'equals', takes: 'some' }] } }, { condition: { ...text, found: undefined } }, { condition: { ...text, found: [1] } },
    { condition: { ...choice, options: undefined } }, { condition: { ...choice, options: [{ value: '1', label: 'Open' }] } }, { condition: { ...record, records: undefined } }, { condition: { ...record, picked: 'x' } }, { condition: { displayName: 'Total', refusedCode: 'column_calculated' } }]) assert.equal(page.conditionOf(broken), null, JSON.stringify(broken).slice(0, 80));

  // The Which check: counted, counting, and unfinished, as the contract's saved answers have them.
  const counted = page.whichAnswerOf(caseOf('check-result', 'which-counted'), 'resources');
  assert.deepEqual([counted.matching, counted.total, counted.first.length, counted.continuation, counted.problems.length], [4, 5, 2, '', 0]);
  const counting = page.whichAnswerOf(caseOf('check-result', 'which-counting'), 'work');
  assert.deepEqual([counting.matching, counting.total, counting.continuation], [null, 43, 'which:eyJrZXkiOiJhYmMifQ==']);
  const unfinished = page.whichAnswerOf(caseOf('check-result', 'which-unfinished'), 'work');
  assert.deepEqual([unfinished.toSet, unfinished.toFix, unfinished.matching, unfinished.total, unfinished.problems.map((one) => one.code)], [1, 1, null, null, ['condition_value_not_set', 'column_text_too_long']]);
  // Not read as an answer: the other table's count, a finished count without a number, a count beside a problem, a status that disagrees.
  const saved = caseOf('check-result', 'which-counted');
  assert.equal(page.whichAnswerOf(saved, 'work'), null);
  assert.equal(page.whichAnswerOf({ ...saved, matches: { resources: { total: 5 } } }, 'resources'), null);
  assert.equal(page.whichAnswerOf({ ...saved, matches: { resources: { matching: '4', total: 5 } } }, 'resources'), null);
  assert.equal(page.whichAnswerOf({ ...caseOf('check-result', 'which-unfinished'), matches: { work: { matching: 1, total: 2 } } }, 'work'), null);
  assert.equal(page.whichAnswerOf({ ...caseOf('check-result', 'which-unfinished'), status: { toSet: 0, toFix: 0 } }, 'work'), null);
  assert.equal(page.whichAnswerOf({ ...saved, continuation: '' }, 'resources'), null);
  assert.equal(page.whichAnswerOf({ ...saved, setupProblems: undefined }, 'resources'), null);

  // The rail: All records is a stated choice and Done; with conditions the state is the server's, and never one of another filter.
  const matching = { use: 'matching', join: 'all', items: [{ condition: { column: pathTo('fsdemo_active'), operator: 'equals', value: { type: 'boolean', value: true } } }] };
  const config = { ...CONNECTED, resources: { filter: matching } };
  const key = page.whichKey('resources', config);
  assert.notEqual(key, page.whichKey('resources', CONNECTED));
  assert.notEqual(key, page.whichKey('work', config));
  assert.notEqual(key, page.whichKey('resources', { ...config, workTable: 'account' }));
  const check = (state, answer, at = key) => ({ state, key: at, answer, failure: state === 'failed' ? { kind: 'down', code: 'x', sentence: '' } : null });
  const state = (filter, held) => plain(page.whichState(filter, held, key));
  const line = (filter, held, words = w) => page.whichSummary(filter, held, key, 'technicians', words);
  assert.deepEqual(state(null, page.NO_WHICH), { kind: 'done', toSet: 0, toFix: 0 });
  assert.deepEqual(state({ ...matching, use: 'all' }, page.NO_WHICH), { kind: 'done', toSet: 0, toFix: 0 });
  assert.equal(line(null, page.NO_WHICH), 'All records');
  assert.deepEqual([state(matching, page.NO_WHICH).kind, line(matching, page.NO_WHICH)], ['', '']);
  assert.deepEqual([state(matching, check('loading', null)).kind, line(matching, check('loading', null))], ['', '']);
  assert.deepEqual([state(matching, check('loading', counting)).kind, line(matching, check('loading', counting))], ['', '']);
  assert.deepEqual([state(matching, check('done', counted)), line(matching, check('done', counted))], [{ kind: 'done', toSet: 0, toFix: 0 }, '4 of 5 technicians']);
  assert.equal(line(matching, check('done', counted), page.WORDS.de), '4 von 5 technicians');
  assert.deepEqual([state(matching, check('done', unfinished)), line(matching, check('done', unfinished))], [{ kind: 'fix', toSet: 1, toFix: 1 }, 'Conditions not finished']);
  assert.deepEqual([state(matching, check('done', { ...unfinished, toFix: 0 })).kind, state(matching, check('failed', null)).kind, line(matching, check('failed', null))], ['set', 'unchecked', 'Matches not counted']);
  // After a failed count the rail keeps a line that says what happened, in every language.
  for (const words of Object.values(page.WORDS)) assert.ok(line(matching, check('failed', null), words).length > 0);
  // An answer for another filter is never shown: no state, no count.
  assert.deepEqual([state(matching, check('done', counted, 'another filter')).kind, line(matching, check('done', counted, 'another filter'))], ['', '']);
  // The first wrong line: nothing is saved until it is fixed.
  assert.equal(page.whichWrong(matching, check('done', unfinished), key).code, 'column_text_too_long');
  assert.equal(page.whichWrong(matching, check('done', counted), key), null);
  assert.equal(page.whichWrong(matching, check('done', unfinished, 'another filter'), key), null);
  assert.equal(page.whichWrong(null, check('done', unfinished), key), null);

  // A table step with its Which section: To fix and To set come first; a Which that is not Done keeps the step from Done.
  const fieldsDone = { state: 'done', answer: { toSet: 0, toFix: 0, problems: [], warnings: [], sample: null, sampleOnly: false, counts: { total: 4, ready: 4, notReady: 0 }, groups: [], defaults: [], read: 4, continuation: '', blocked: [] }, failure: null, pass: 'done', passFailure: null };
  const step = (which) => page.tableStepState('work', { mode: 'none', availability: false }, 'done', fieldsDone, which);
  assert.deepEqual([step('done'), step('fix'), step('set'), step('unchecked'), step(''), step(undefined)], ['done', 'fix', 'set', 'unchecked', 'unchecked', 'done']);

  // The fields are read inside the filters: a change of the table's own filter, and for the work of the resources' too, asks again.
  const fieldsKey = (side, held) => page.fieldsKey(side, held);
  assert.notEqual(fieldsKey('resources', config), fieldsKey('resources', CONNECTED));
  assert.notEqual(fieldsKey('work', config), fieldsKey('work', CONNECTED));
  assert.equal(fieldsKey('resources', { ...CONNECTED, work: { filter: matching } }), fieldsKey('resources', CONNECTED));
  // A Fields answer a Which filter blocks: it names the filter's problems, has no counts, and with the table's own filter no sample.
  const blocked = page.fieldsAnswerOf(caseOf('check-result', 'fields-blocked-by-filter'), 'work');
  assert.deepEqual([blocked.blocked.map((one) => one.place), blocked.sample, blocked.counts, blocked.toSet], [['/work/filter/items/0/condition/operator'], null, null, 0]);
  assert.equal(page.fieldsState({ state: 'done', answer: blocked, failure: null, pass: 'idle', passFailure: null }).kind, '');
  // The same answer for the other table has no sample and no reason for it: not read. Counts beside a blocked filter: not read.
  assert.equal(page.fieldsAnswerOf(caseOf('check-result', 'fields-blocked-by-filter'), 'resources'), null);
  assert.equal(page.fieldsAnswerOf({ ...caseOf('check-result', 'fields-blocked-by-filter'), blockedBy: [] }, 'work'), null);
  assert.equal(page.fieldsAnswerOf({ ...caseOf('check-result', 'fields-blocked-by-filter'), counts: { work: { total: 1, ready: 1, notReady: 0 } } }, 'work'), null);
  assert.equal(page.fieldsAnswerOf({ ...caseOf('check-result', 'fields-blocked-by-filter'), blockedBy: [{ code: 'x' }] }, 'work'), null);
});

test('filters: every code the filter’s check gives is worded from its code and parameters, in every language', () => {
  const codes = new Set();
  for (const file of ['AdapterFilters.cs', 'AdapterWhichCheck.cs']) {
    const source = readFileSync(new URL('../../../plugins/ChronaCore.Plugins/' + file, import.meta.url), 'utf8');
    for (const found of source.matchAll(/Problem\("([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
    for (const found of source.matchAll(/Code = "([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
  }
  for (const expected of ['filter_no_line', 'filter_join_not_set', 'filter_group_empty', 'condition_column_not_set', 'condition_operator_not_set', 'condition_value_not_set', 'column_calculated', 'column_text_too_long', 'column_holds_several_values', 'condition_operator_not_taken', 'condition_value_not_taken', 'condition_value_wrong_type', 'condition_value_not_whole', 'condition_value_out_of_range', 'condition_choice_not_found', 'filter_too_many_joins', 'filter_too_large']) assert.ok(codes.has(expected), expected);
  assert.deepEqual([...codes].filter((code) => !page.filterCodeKnown(code)), [], 'every code has the page’s words');
  for (const key of Object.values(page.FILTER_WORDS)) assert.ok(w[key], key);

  const problem = (code, place, kind, parameters) => ({ code, place, kind, sentence: 'The server’s English sentence.', ...(parameters ? { parameters: Object.entries(parameters).map(([name, value]) => ({ name, value })) } : {}) });
  const line = '/work/filter/items/0/condition';
  const named = { column: 'fsdemo_priority', columnName: 'Priority' };
  const cases = [
    [problem('filter_no_line', '/work/filter/items', 'toSet'), 'Add a condition.'],
    [problem('filter_join_not_set', '/work/filter/join', 'toSet'), 'Pick All of these or Any of these.'],
    [problem('filter_group_empty', '/work/filter/items/1/group/conditions', 'toSet'), 'Add a condition to the group, or delete the group.'],
    [problem('condition_column_not_set', line + '/column', 'toSet'), 'Pick a column.'],
    [problem('condition_operator_not_set', line + '/operator', 'toSet'), 'Pick an operator.'],
    [problem('condition_value_not_set', line + '/value', 'toSet', { kind: 'number' }), 'Enter a value.'],
    [problem('condition_value_not_set', line + '/value', 'toSet', { kind: 'choice' }), 'Pick a value.'],
    [problem('condition_value_not_set', line + '/value', 'toSet', { kind: 'record' }), 'Pick a value.'],
    [problem('condition_value_not_set', line + '/values', 'toSet', { kind: 'text' }), 'Pick at least one value.'],
    [problem('column_calculated', line + '/column', 'toFix', { column: 'new_total', columnName: 'Total', max: '850' }), 'A calculated or formula column can’t be used in a filter. Pick another column.'],
    [problem('column_text_too_long', line + '/column', 'toFix', { column: 'fsdemo_notes', columnName: 'Notes', max: '850' }), 'A text column longer than 850 characters can’t be used in a filter. Pick another column.'],
    [problem('column_text_too_long', line + '/column', 'toFix'), 'This text column is too long to use in a filter. Pick another column.'],
    [problem('column_holds_several_values', line + '/column', 'toFix', { column: 'new_tags', columnName: 'Tags', max: '850' }), 'A choice column that holds several values can’t be used in a filter. Pick another column.'],
    [problem('condition_operator_not_taken', line + '/operator', 'toFix', { ...named, kind: 'number', operator: 'startsWith' }), 'Priority doesn’t take “starts with”. Pick another operator.'],
    [problem('condition_value_not_taken', line + '/value', 'toFix', { operator: 'empty' }), 'This operator doesn’t take this value. Pick the operator again.'],
    [problem('condition_value_wrong_type', line + '/value', 'toFix', { ...named, gives: 'text', needs: 'number' }), 'This value doesn’t fit Priority. Enter it again.'],
    [problem('condition_value_not_whole', line + '/value', 'toFix', named), 'Priority holds whole numbers. Enter a whole number.'],
    [problem('condition_value_out_of_range', line + '/value', 'toFix', { ...named, min: '-2147483648', max: '2147483647' }), 'Enter a number from -2147483648 to 2147483647.'],
    [problem('condition_value_out_of_range', line + '/value', 'toFix', { column: 'fsdemo_duedate', columnName: 'Due date', min: '1753-01-01', max: '9998-12-31' }), 'Enter a date from 1753 to 9998.'],
    [problem('condition_value_out_of_range', line + '/value', 'toFix', named), 'This number is too large for Priority.'],
    [problem('condition_choice_not_found', line + '/values', 'toFix', { column: 'fsdemo_status', columnName: 'Status', value: '400' }), 'Status has no value 400 any more. Pick another value.'],
    [problem('filter_too_many_joins', '/work/filter', 'toFix', { max: '15' }), 'A filter reads at most 15 related records. Remove some conditions on related records.'],
    [problem('filter_too_large', '/work/filter', 'toFix', { max: '500', size: '512' }), 'A filter takes at most 500 conditions and related records together. Remove some conditions.'],
    // The codes a condition's column shares with a field's column keep their words.
    [problem('column_not_found', line + '/column', 'toFix', { column: 'new_gone', table: 'fsdemo_workorder', tableName: 'Work order' }), 'new_gone no longer exists on Work order. Pick another column.'],
    [problem('related_table_not_linked', line + '/column', 'toFix', { table: 'new_x', tableName: 'Visits', lookup: 'new_y', owner: 'fsdemo_workorder', ownerName: 'Work order' }), 'Visits is no longer linked to Work order. Pick another column.'],
  ];
  for (const [one, english] of cases) {
    assert.equal(page.filterProblemText(one, w), english, one.code);
    for (const [lang, words] of Object.entries(page.WORDS)) {
      const said = page.filterProblemText(one, words);
      assert.ok(said && !/[{}]/.test(said), `${lang} words ${one.code} with its values`);
      if (lang !== 'en') assert.notEqual(said, 'The server’s English sentence.', `${lang} has its own words for ${one.code}`);
    }
  }
  // A range's whole numbers take the user's group separator; a date's years and a decimal limit stay as they are.
  const range = cases.find((one) => one[1] === 'Enter a number from -2147483648 to 2147483647.')[0];
  assert.equal(page.filterProblemText(range, w, 'en-GB'), 'Enter a number from -2,147,483,648 to 2,147,483,647.');
  assert.equal(page.filterProblemText(range, page.WORDS.de, 'de-DE'), 'Geben Sie eine Zahl von -2.147.483.648 bis 2.147.483.647 ein.');
  assert.equal(page.filterProblemText(cases.find((one) => one[1] === 'Enter a date from 1753 to 9998.')[0], w, 'en-GB'), 'Enter a date from 1753 to 9998.');
  assert.deepEqual([page.groupedNumber('1234567', 'en-GB'), page.groupedNumber('-90.5', 'en-GB'), page.groupedNumber('1234567', undefined), page.groupedNumber('abc', 'en-GB')], ['1,234,567', '-90.5', '1234567', 'abc']);
  assert.equal(page.filterProblemText(cases[13][0], page.WORDS.de), 'Priority unterstützt „beginnt mit“ nicht. Wählen Sie einen anderen Operator.');
  // A code the page does not know, or a known one without a value it names, shows the server's sentence.
  assert.equal(page.filterProblemText(problem('brand_new_code', line + '/value', 'toFix'), w), 'The server’s English sentence.');
  assert.equal(page.filterCodeKnown('brand_new_code'), false);
  assert.equal(page.filterProblemText(problem('condition_value_not_whole', line + '/value', 'toFix'), w), 'The server’s English sentence.');
  assert.equal(page.filterProblemText(problem('condition_operator_not_taken', line + '/operator', 'toFix', { ...named, operator: 'resembles' }), w), 'The server’s English sentence.');
  // Where a line's problem is: its column, its operator or its value.
  assert.deepEqual([cases[3][0], cases[4][0], cases[5][0], cases[8][0], problem('x', line + '/values/2', 'toFix'), problem('x', line, 'toFix')].map((one) => page.problemPart(one, line)), ['column', 'operator', 'value', 'value', 'value', '']);
  assert.equal(page.lineProblems(cases.map((one) => one[0]), line).length, 20);
  assert.equal(page.lineProblems(cases.map((one) => one[0]), '/work/filter/items/1').length, 1);
  assert.equal(page.lineProblems(cases.map((one) => one[0]), '/work/filter/items/0/cond').length, 0);
  // Why a filter can't compare a column, as the picker says it under the column: by its code, in every language.
  assert.deepEqual(plain(page.FILTER_REFUSALS.map((code) => page.filterRefusal(code, 'The server’s sentence.', w))), ['A calculated or formula column can’t be used in a filter.', 'This text column is too long to use in a filter.', 'A choice column that holds several values can’t be used in a filter.']);
  for (const words of Object.values(page.WORDS)) for (const code of page.FILTER_REFUSALS) assert.notEqual(page.filterRefusal(code, 'The server’s sentence.', words), 'The server’s sentence.');
  assert.equal(page.filterRefusal('brand_new_code', 'The server’s sentence.', w), 'The server’s sentence.');
});

test('the picker for a filter line: every column the server lets a condition compare, lookups, and the rows of related tables', () => {
  const of = pickerOf({ fixed: false, fieldLabel: 'Condition 1' });
  const first = level([], FILTER_FIT, of);
  // On the record, the rows that belong to it, its related records, then what can't be used. No fixed value, no "Not used".
  assert.deepEqual(first.map((group) => group.key), ['on', 'rows', 'related', 'cant']);
  assert.equal(first[0].heading, 'On the work order');
  // Every type is offered, a lookup included: which columns a condition can compare is the server's answer, column by column.
  assert.ok(['c:fsdemo_name', 'c:fsdemo_status', 'c:fsdemo_scheduledend', 'c:fsdemo_duedate', 'c:fsdemo_pinned', 'c:fsdemo_assignedtechnician', 'c:fsdemo_servicelocation'].every((id) => ids(first[0]).includes(id)), ids(first[0]).join(' '));
  assert.equal(first[0].options.find((one) => one.id === 'c:fsdemo_servicelocation').sub, 'fsdemo_servicelocation · Lookup');
  // The rows of a related table: a step, with what it means.
  assert.equal(first[1].heading, 'Rows that belong to this work order');
  assert.equal(first[1].note, 'Any row matches');
  assert.deepEqual(first[1].options.map((one) => [one.id, one.kind, one.label, one.rows, one.disabled, one.trail]), [['s:~fsdemo_woskill.fsdemo_workorder', 'step', 'Work order skills', true, false, ['~fsdemo_woskill.fsdemo_workorder']]]);
  assert.equal(level([], NUMBER).some((group) => group.key === 'rows'), false, 'a value of Fields reads no rows');
  // What can't be used: a column the server refuses, and one a filter can't compare, each with its reason.
  const cant = first[3].options.map((one) => [one.id, one.reason]);
  assert.ok(cant.some(([id, reason]) => id === 'c:fsdemo_customer' && reason === 'A lookup that can point to several tables can’t be used.'), JSON.stringify(cant));
  const withCalculated = { ...S5_TABLES, fsdemo_workorder: readDone({ ...S5_ORDER, columns: S5_ORDER.columns.concat([col('new_total', 'Total', 'decimal', { filterRefused: 'The server’s sentence.', filterRefusedCode: 'column_calculated' }), col('fsdemo_notes', 'Notes', 'text', { filterRefused: 'The server’s sentence.', filterRefusedCode: 'column_text_too_long' }), col('new_odd', 'Odd', 'text', { filterRefused: 'The server’s sentence.', filterRefusedCode: 'brand_new_code' })]) }) };
  const refused = level([], FILTER_FIT, of, withCalculated)[3].options.map((one) => [one.id, one.disabled, one.reason]);
  assert.deepEqual(refused.filter(([id]) => ['c:new_total', 'c:fsdemo_notes', 'c:new_odd'].includes(id)), [['c:new_total', true, 'A calculated or formula column can’t be used in a filter.'], ['c:fsdemo_notes', true, 'This text column is too long to use in a filter.'], ['c:new_odd', true, 'The server’s sentence.']]);
  assert.equal(level([], FILTER_FIT, of, withCalculated, page.WORDS.de)[3].options.find((one) => one.id === 'c:new_total').reason, 'Eine berechnete Spalte oder Formelspalte lässt sich nicht in einem Filter verwenden.');
  // For a value of Fields the same column is offered: only a filter can't compare it.
  assert.ok(ids(level([], NUMBER, pickerOf(), withCalculated)[1]).includes('c:new_total'));

  // Inside a related table's rows: "On each {table} row", the row's lookups, and no further related table.
  const SKILL = { logicalName: 'fsdemo_woskill', displayName: 'Work order skill', displayCollectionName: 'Work order skills', columns: [col('fsdemo_skill', 'Skill', 'text'), col('fsdemo_workorder', 'Work order', 'lookup', { target: 'fsdemo_workorder' }), col('fsdemo_issuer', 'Issuer', 'lookup', { target: 'fsdemo_region' })], relationships: [lookupTo('fsdemo_workorder', 'fsdemo_workorder', 'Work order'), lookupTo('fsdemo_region', 'fsdemo_issuer', 'Issuer'), { kind: 'rows', table: 'new_audit', lookup: 'fsdemo_woskill', displayName: 'Audits' }] };
  const tables = { ...S5_TABLES, fsdemo_woskill: readDone(SKILL) };
  const names = (table) => (table === 'fsdemo_woskill' ? 'Work order skill' : tableName(table));
  const inRows = plain(page.levelOf('fsdemo_workorder', ['~fsdemo_woskill.fsdemo_workorder'], tables, FILTER_FIT, of, names, w));
  assert.deepEqual(inRows.map((group) => group.key), ['on', 'related']);
  assert.equal(inRows[0].heading, 'On each work order skill row');
  assert.deepEqual(ids(inRows[0]), ['c:~fsdemo_woskill.fsdemo_workorder>fsdemo_skill', 'c:~fsdemo_woskill.fsdemo_workorder>fsdemo_workorder', 'c:~fsdemo_woskill.fsdemo_workorder>fsdemo_issuer']);
  // No way back to the work order; the row's other lookup is a step.
  assert.deepEqual(ids(inRows[1]), ['s:~fsdemo_woskill.fsdemo_workorder>fsdemo_issuer']);
  // The rows of a table that belongs to a related record: offered on its level; a table already on the way is not.
  const REGION_ROWS = { ...REGION, relationships: REGION.relationships.concat([{ kind: 'rows', table: 'fsdemo_servicelocation', lookup: 'fsdemo_region', displayName: 'Service locations' }, { kind: 'rows', table: 'new_depot', lookup: 'fsdemo_region', displayName: 'Depots' }, { kind: 'rows', table: 'new_depot', lookup: 'new_backupregion', displayName: 'Depots' }]) };
  const deeper = plain(page.levelOf('fsdemo_workorder', ['fsdemo_servicelocation', 'fsdemo_region'], { ...S5_TABLES, fsdemo_region: readDone(REGION_ROWS) }, FILTER_FIT, of, tableName, w));
  const rowsGroup = deeper.find((group) => group.key === 'rows');
  // Two lookups back to the record: the table is listed once for each, marked by its lookup.
  assert.deepEqual(rowsGroup.options.map((one) => [one.id, one.sub, one.disabled]), [['s:fsdemo_servicelocation>fsdemo_region>~new_depot.fsdemo_region', 'by fsdemo_region', false], ['s:fsdemo_servicelocation>fsdemo_region>~new_depot.new_backupregion', 'by new_backupregion', false]]);
  // A step deeper than 3 tables shows disabled with the reason, a step into rows too.
  const tooDeep = plain(page.levelOf('fsdemo_workorder', ['fsdemo_servicelocation', 'fsdemo_region', 'new_country'], { ...S5_TABLES, new_country: readDone({ ...COUNTRY, relationships: COUNTRY.relationships.concat([{ kind: 'rows', table: 'new_port', lookup: 'new_country', displayName: 'Ports' }]) }) }, FILTER_FIT, of, tableName, w));
  assert.deepEqual(tooDeep.find((group) => group.key === 'rows').options.map((one) => [one.disabled, one.reason]), [[true, 'Its columns are more than 3 steps from the work order.']]);

  // A path with a step into rows: the trail, the path, its tables and its words.
  const path = { steps: [{ rows: { table: 'fsdemo_woskill', lookup: 'fsdemo_workorder' } }, { lookup: 'fsdemo_issuer' }], column: 'fsdemo_name' };
  assert.deepEqual(plain(page.trailOf(path)), ['~fsdemo_woskill.fsdemo_workorder', 'fsdemo_issuer']);
  assert.deepEqual(plain(page.pathOf(['~fsdemo_woskill.fsdemo_workorder', 'fsdemo_issuer'], 'fsdemo_name')), path);
  assert.deepEqual(plain(page.trailStep('~fsdemo_woskill.fsdemo_workorder')), { rows: { table: 'fsdemo_woskill', lookup: 'fsdemo_workorder' } });
  assert.equal(page.rowsEntry('fsdemo_woskill', 'fsdemo_workorder'), '~fsdemo_woskill.fsdemo_workorder');
  assert.deepEqual(plain(page.tablesOnTrail('fsdemo_workorder', ['~fsdemo_woskill.fsdemo_workorder', 'fsdemo_issuer'], tables)), ['fsdemo_workorder', 'fsdemo_woskill', 'fsdemo_region']);
  assert.equal(page.tablesOnTrail('fsdemo_workorder', ['~fsdemo_woskill.new_other'], tables), null);
  assert.deepEqual(plain(page.tablesOfPath('fsdemo_workorder', path, tables)), ['fsdemo_workorder', 'fsdemo_woskill', 'fsdemo_region']);
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', path, tables)), { known: true, deleted: false, steps: ['Work order skills', 'Issuer'], column: 'Name' });
  // In the picker's box a step into rows reads "Any {table} row".
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', path, tables, (table) => w.anyRow.replace('{table}', names(table)))).steps, ['Any Work order skill row', 'Issuer']);
  assert.deepEqual(plain(page.pathLabels('fsdemo_workorder', { steps: [{ rows: { table: 'new_gone', lookup: 'fsdemo_workorder' } }], column: 'new_x' }, tables)), { known: true, deleted: true, steps: [], column: 'new_x' });
  assert.equal(page.samePath(path, ['~fsdemo_woskill.fsdemo_workorder', 'fsdemo_issuer'], 'fsdemo_name'), true);
  assert.equal(page.samePath(path, ['fsdemo_issuer'], 'fsdemo_name'), false);

  // A filter line's search narrows its level too: the rows of a related table are found by the table's name, and a column inside them only on their own level.
  assert.deepEqual(plain(page.levelFound(first, 'skill')).map((group) => [group.key, ids(group)]), [['rows', ['s:~fsdemo_woskill.fsdemo_workorder']]]);
  assert.deepEqual(plain(page.levelFound(level(['~fsdemo_woskill.fsdemo_workorder'], FILTER_FIT, of, tables), 'skill')).map((group) => [group.key, ids(group)]), [['on', ['c:~fsdemo_woskill.fsdemo_workorder>fsdemo_skill']]]);
});

// ------------------------------------------------------------ Review and Activate (slice S7b)
const REVIEW_NAMES = { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders', resourceTable: 'Technician', workTable: 'Work order', resourcesTab: 'Technicians', workTab: 'Work orders' };
const CHANGES = caseOf('check-result', 'whole-draft-changes');
const faultResult = (fault) => ({ ok: false, error: { code: '0x80040265', message: JSON.stringify(fault) } });

test('Review: the whole draft’s answer is read whole or not at all; the status line and the counts come from it', () => {
  const read = plain(page.reviewAnswerOf(CHANGES));
  assert.deepEqual([read.canActivate, read.toSet, read.toFix, read.continuation], [true, 0, 0, '']);
  assert.deepEqual(read.counts, { resources: { total: 4, ready: 4, notReady: 0 }, work: { total: 43, ready: 42, notReady: 1 } });
  assert.equal(read.groups.length, 1);
  assert.equal(read.changes.settings.length, 11);
  assert.equal(page.attentionOf(read), 1);
  // Not an answer: no status, counts missing with nothing left, "can activate" with a problem or while the records are read.
  const without = (key) => { const copy = plain(CHANGES); delete copy[key]; return copy; };
  assert.equal(page.reviewAnswerOf(without('status')), null);
  assert.equal(page.reviewAnswerOf(without('counts')), null);
  assert.equal(page.reviewAnswerOf(without('recordProblems')), null);
  assert.equal(page.reviewAnswerOf({ ...plain(CHANGES), continuation: 'counts:work:2' }), null, 'can activate while the passes go on is refused');
  assert.equal(page.reviewAnswerOf({ ...plain(CHANGES), status: { toSet: 0, toFix: 0 } }), null);
  assert.equal(page.reviewAnswerOf({ ...plain(CHANGES), changes: { settings: [] } }), null);
  const going = plain(page.reviewAnswerOf({ ...without('counts'), status: { canActivate: false, toSet: 0, toFix: 0 }, continuation: 'counts:work:2' }));
  assert.deepEqual([going.continuation, going.counts], ['counts:work:2', { resources: null, work: null }]);
  // With a setup problem left no record is called ready: no counts and no record problems show.
  const problem = { code: 'field_not_set', place: '/work/fields/label', kind: 'toSet', sentence: 'Pick a column.' };
  const left = plain(page.reviewAnswerOf({ ...without('changes'), status: { canActivate: false, toSet: 1, toFix: 0 }, setupProblems: [problem] }));
  assert.deepEqual([left.counts, left.groups, left.changes], [{ resources: null, work: null }, [], null]);
  assert.equal(page.reviewAnswerOf({ ...plain(CHANGES), status: { canActivate: true, toSet: 1, toFix: 0 }, setupProblems: [problem] }), null);

  // The status line in its four forms.
  const line = (answer, live = false, since = '') => plain(page.reviewLine(answer, live, since, w));
  assert.deepEqual(line(left), { tone: 'neutral', text: '1 thing to set before you can activate.', link: 'only' });
  assert.deepEqual(line({ ...left, toSet: 2, toFix: 1, problems: [problem, problem, problem] }), { tone: 'bad', text: '1 to fix and 2 to set before you can activate.', link: 'first' });
  assert.deepEqual(line({ ...left, toSet: 0, toFix: 2, problems: [problem, problem] }), { tone: 'bad', text: '2 things to fix before you can activate.', link: 'first' });
  assert.deepEqual(line(read), { tone: 'warn', text: 'You can activate. 1 record needs attention.', link: '' });
  const clean = { ...read, counts: { resources: read.counts.resources, work: { total: 43, ready: 43, notReady: 0 } } };
  assert.deepEqual(line(clean), { tone: 'good', text: 'Ready to activate. Every record is ready.', link: '' });
  assert.deepEqual(line(clean, true, '16 Nov 2026, 09:15'), { tone: 'good', text: 'Active since 16 Nov 2026, 09:15. Every record is ready.', link: '' });
  assert.deepEqual(line({ ...read, counts: { resources: read.counts.resources, work: { total: 43, ready: 40, notReady: 3 } } }, true, ''), { tone: 'warn', text: 'This setup is active. 3 records need attention.', link: '' });
  // Since when, in the scheduler's time zone; a time that cannot be read is not shown.
  assert.equal(page.sinceText('2026-11-16T08:15:42Z', 'Europe/Berlin', 'en-GB', w), '16 Nov 2026, 09:15');
  assert.equal(page.sinceText('', 'Europe/Berlin', 'en-GB', w), '');
  assert.equal(page.sinceText('2026-11-16T08:15:42Z', 'Not/AZone', 'en-GB', w), '');
  // What a finished check says of a setup, for the active badge beside a draft.
  assert.deepEqual(plain(page.wholeHealth({ state: 'done', key: 'k', answer: read, failure: null })), { complete: true, attention: 1 });
  assert.equal(page.wholeHealth({ state: 'loading', key: 'k', answer: read, failure: null }), null);
  assert.equal(page.wholeHealth({ state: 'done', key: 'k', answer: null, failure: null }), null);
  assert.equal(page.wholeHealth({ state: 'done', key: 'k', answer: { ...read, continuation: 'more' }, failure: null }), null, 'while the records are still read the health is not known');
  assert.equal(page.wholeHealth(page.NO_WHOLE), null);
});

test('Review: a problem’s place leads to its control, and each problem and cause is worded in the user’s language', () => {
  const target = (place) => plain(page.placeTarget(place));
  assert.deepEqual(target('/resourceTable'), { kind: 'connect', field: 'resource-table' });
  assert.deepEqual(target('/mode'), { kind: 'connect', field: 'mode' });
  assert.deepEqual(target('/travel/longestTrip/amount'), { kind: 'connect', field: 'trip' });
  assert.deepEqual(target('/work/filter/items/0/condition/column'), { kind: 'which', side: 'work' });
  assert.deepEqual(target('/work/fields/label/path'), { kind: 'field', side: 'work', field: 'label', step: -1 });
  assert.deepEqual(target('/resources/fields/name/modifiers/2'), { kind: 'field', side: 'resources', field: 'name', step: 2 });
  assert.deepEqual(target('/resources/endLocation'), { kind: 'field', side: 'resources', field: 'endLocation', step: -1 });
  assert.deepEqual(target('/resources/availability/0'), { kind: 'availability', source: 0 });
  assert.deepEqual(['/resources/usualHours/days', '/resources/availability', '/resources/availability/2/decides/matches'].map(target), [{ kind: 'availability', source: -1 }, { kind: 'availability', source: -1 }, { kind: 'availability', source: 2 }]);
  assert.equal(page.placeLabel('/resources/availability/1/starts', REVIEW_NAMES, w), 'Availability');
  const label = (place) => page.placeLabel(place, REVIEW_NAMES, w);
  assert.deepEqual(['/workTable', '/mode', '/travel/longestTrip', '/resources/filter/items/0', '/work/fields/label', '/resources/endLocation', '/nowhere'].map(label), ['Work table', 'Planning mode', 'Longest trip to a work order', 'Which technicians', 'Label', 'End location', '']);
  const said = (problem, words = w) => page.setupProblemText({ kind: 'toSet', sentence: 'The server’s sentence.', ...problem }, REVIEW_NAMES, words, 'en-GB');
  assert.equal(said({ code: 'field_not_set', place: '/work/fields/label' }), 'Pick a column.');
  assert.equal(said({ code: 'condition_operator_not_set', place: '/work/filter/items/0/condition/operator' }), 'Pick an operator.');
  assert.equal(said({ code: 'end_location_not_set', place: '/resources/endLocation' }), 'Pick where technicians end the day.');
  assert.equal(said({ code: 'work_table_not_set', place: '/workTable' }), w.needWorkTable);
  assert.equal(said({ code: 'match_to_not_set', place: '/work/fields/label/modifiers/1' }), 'Finish step 2 in Modifiers.');
  assert.equal(said({ code: 'a_code_of_later', place: '/work/fields/label' }), 'The server’s sentence.');
  assert.equal(said({ code: 'field_not_set', place: '/work/fields/label' }, page.WORDS.de), page.WORDS.de.pickAColumn);
  const cause = (one, words = w) => page.causeText({ sentence: 'The server’s sentence.', ...one }, REVIEW_NAMES, words);
  assert.equal(cause({ code: 'value_empty', field: 'label' }), 'Label: Empty');
  assert.equal(cause({ code: 'no_match', field: 'label', parameters: [{ name: 'value', value: 'Hold' }] }), 'Label: No match for Hold');
  assert.equal(cause({ code: 'value_empty', field: 'label' }, page.WORDS.fr), page.WORDS.fr.f_label + ' : ' + page.WORDS.fr.rpEmpty);
  assert.equal(cause({ code: 'a_code_of_later', field: 'label' }), 'Label: The server’s sentence.');
  // One page of All records asks for five; while setup problems remain it asks for no status and no cause.
  const filter = { text: 'WO-10', status: 'notReady', cause: { code: 'no_match', place: '/work/fields/label/modifiers/0', unmatched: { type: 'text', value: 'Hold' }, field: 'label', sentence: '', fixes: [] } };
  assert.deepEqual(plain(page.listRequest('work', filter, false, 'after:x')), { on: 'work', count: 5, nameStartsWith: 'WO-10', status: 'notReady', cause: { code: 'no_match', place: '/work/fields/label/modifiers/0', unmatched: { type: 'text', value: 'Hold' } }, after: 'after:x' });
  assert.deepEqual(plain(page.listRequest('work', filter, true, '')), { on: 'work', count: 5, nameStartsWith: 'WO-10' });
  assert.deepEqual(plain(page.listRequest('resource', page.NO_FILTER, false, '')), { on: 'resource', count: 5 });
  // An empty value that names the field that has a value is a cause of its own: the list asks for it with that field.
  const halfDated = { code: 'value_empty', sentence: 'End is empty, and Start isn’t.', field: 'end', place: '/work/fields/end', parameters: [{ name: 'with', value: 'start' }], fixes: ['fillAtRecord'] };
  assert.deepEqual(plain(page.listRequest('work', { text: '', status: '', cause: halfDated }, false, '')), { on: 'work', count: 5, cause: { code: 'value_empty', place: '/work/fields/end', with: 'start' } });
  assert.deepEqual(plain(page.listRequest('work', { text: '', status: '', cause: { ...halfDated, parameters: undefined } }, false, '')), { on: 'work', count: 5, cause: { code: 'value_empty', place: '/work/fields/end' } });
});

test('Review: a page of records and one record are read whole or not at all', () => {
  const listed = caseOf('check-result', 'whole-draft-list');
  const first = plain(page.recordPageOf(listed, 'work', true));
  assert.deepEqual([first.records.length, first.next.slice(0, 6), first.named, first.matching, first.waiting, first.blocked, first.continuation], [2, 'after:', null, null, false, false, 'list:e30='], 'while the numbers are counted they are not shown');
  const counted = plain(page.recordPageOf({ ...listed, continuation: undefined }, 'work', true));
  assert.deepEqual([counted.named, counted.matching, counted.continuation], [9, 9, '']);
  assert.equal(page.recordPageOf(listed, 'resource', true), null, 'another table’s list is not this list');
  assert.equal(page.recordPageOf({ ...listed, list: { ...listed.list, named: undefined }, continuation: undefined }, 'work', true), null, 'a first page counts');
  assert.notEqual(page.recordPageOf({ ...listed, list: { on: 'work', records: listed.list.records }, continuation: undefined }, 'work', false), null, 'a later page carries no numbers');
  assert.equal(page.recordPageOf({ ...listed, list: { ...listed.list, records: [{ id: 'a', name: 'A', status: 'fine', causes: [] }] } }, 'work', true), null);
  const waiting = plain(page.recordPageOf(caseOf('check-result', 'whole-draft-list-waiting'), 'work', true));
  assert.deepEqual([waiting.records, waiting.waiting, waiting.blocked], [[], true, true]);
  const one = caseOf('check-result', 'whole-draft-record');
  const id = one.record.record.id;
  const detail = plain(page.recordDetailOf(one, 'work', id.toUpperCase()));
  assert.deepEqual([detail.record.name, detail.status, detail.causes.length, detail.values[0].place], ['WO-1041', 'notReady', 1, '/work/fields/label']);
  assert.equal(page.recordDetailOf(one, 'work', '00000000-0000-0000-0000-000000000000'), null, 'another record is not the record asked for');
  assert.equal(page.recordDetailOf(one, 'resource', id), null);
  assert.equal(page.recordDetailOf({ ...one, record: { ...one.record, values: undefined } }, 'work', id), null);
});

test('Review: What changes words each setting from the server’s data, in every language', () => {
  const settings = CHANGES.changes.settings;
  const lines = (words) => settings.map((change) => [page.changeLabel(change, REVIEW_NAMES, words), page.saidText(change.was, false, 'en-GB', words), page.saidText(change.now, true, 'en-GB', words)]);
  assert.deepEqual(lines(w), [
    ['Planning mode', 'Fixed date', 'Manual'],
    ['Work table', 'new_job (no longer exists)', 'Work order'],
    ['Plan travel between locations', 'On', 'Removed'],
    ['Longest trip to a work order', '90 minutes', 'Removed'],
    ['Which technicians', 'All records', 'Active equals Yes and (Depot › Region is one of South, 9 or Manager equals Ana)'],
    ['Name', 'Name', 'Name, then If empty, use (Team), then Upper case'],
    ['Group', 'Not set', 'Fixed value: “Field”'],
    ['End location', 'Same as the start', 'Removed'],
    ['Label', 'Not set', 'Status, then Match values (Open → “open”)'],
    ['Assignment', 'new_gone (no longer exists)', 'Removed'],
    ['Time window ends', 'Due date, whole day', 'Removed'],
  ]);
  assert.deepEqual(settings.map((change) => page.saidMissing(change.was)), [false, true, false, false, false, false, false, false, false, true, false]);
  // A length in whole hours reads in hours; no limit; a column Chrona writes to; a filter on the rows of a related table.
  assert.equal(page.saidText({ kind: 'length', minutes: 120 }, false, 'en-GB', w), '2 hours');
  assert.equal(page.saidText({ kind: 'noLimit' }, false, 'en-GB', w), 'No limit');
  // Availability: usual hours in the rail's words, and each source in one line.
  const hours = { on: true, days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], start: '08:00', end: '16:00' };
  assert.equal(page.changeLabel({ place: '/resources/usualHours', step: 'resources', setting: 'usualHours' }, REVIEW_NAMES, w), 'Usual working hours');
  assert.equal(page.saidText({ kind: 'usualHours', usualHours: hours }, true, 'en-GB', w), 'Mon–Fri 08:00-16:00');
  // The break is a setting of its own (the lead's call, 2026-11-23); off, the server says the switch.
  assert.equal(page.changeLabel({ place: '/resources/break', step: 'resources', setting: 'break' }, REVIEW_NAMES, w), 'Breaks');
  assert.equal(page.saidText({ kind: 'break', break: { kind: 'fixed', start: '12:00', minutes: 30 } }, true, 'en-GB', w), 'break 12:00-12:30');
  assert.equal(page.saidText({ kind: 'break', break: { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 5, minShiftHours: 6 } }, true, 'en-GB', w), 'break 30 min, 3-5 h in, shifts over 6 h');
  assert.equal(page.saidText({ kind: 'switch', on: false }, true, 'en-GB', w), w.rvOff);
  assert.equal(page.changeLabel({ place: '/resources/break', step: 'resources', setting: 'break' }, REVIEW_NAMES, page.WORDS.de), 'Pausen');
  assert.equal(page.saidText({ kind: 'usualHours', usualHours: { on: false } }, true, 'en-GB', w), 'No usual hours');
  assert.equal(page.changeLabel({ place: '/resources/availability/1', step: 'resources', setting: 'availabilitySource' }, REVIEW_NAMES, w), 'Source 2');
  const col = (name) => ({ path: { steps: [], column: 'x' }, stepNames: [], displayName: name });
  const timeOff = { table: { logicalName: 'fsdemo_timeoff', displayName: 'Time off' }, lookupNames: [], lookupName: 'Technician', starts: { column: col('From') }, ends: { column: col('To'), endDateIncluded: true }, means: 'notAvailable' };
  assert.equal(page.saidText({ kind: 'availabilitySource', source: timeOff }, false, 'en-GB', w, 'technician'), 'Time off by Technician · Starts: From · Ends: To, whole day · rows are Not available · every row counts');
  const shifts = {
    table: { logicalName: 'new_shift', displayName: 'Shifts' }, lookupNames: ['Depot'], lookupName: 'Depot',
    filter: { join: 'all', items: [{ condition: { column: col('Technician'), operator: 'equals', values: [{ value: { type: 'record', value: 'a' }, label: 'Ana' }] } }] },
    starts: { column: col('Start') }, ends: { fixed: { type: 'dateTime', value: '2026-11-20T17:00' } }, means: 'byColumn',
    decides: { column: col('Status'), matches: [{ from: { type: 'choice', value: 2 }, to: 'available' }, { from: { type: 'choice', value: 9 }, to: 'notAvailable' }], fromLabels: ['Confirmed', ''], anyOther: { to: 'notAvailable' } },
  };
  assert.equal(page.saidText({ kind: 'availabilitySource', source: shifts }, true, 'en-GB', w, 'technician'),
    'Depot › Shifts by Depot · Starts: Start · Ends: Fixed value: 20 Nov 2026, 17:00 · depends on Status (Confirmed → Available, 9 → Not available, any other value → Not available) · only rows that match: Technician equals Ana');
  // A table linked to no resource says so; a source with nothing picked says what is not set; a table that is gone reads with the error mark.
  assert.equal(page.saidText({ kind: 'availabilitySource', source: { table: { logicalName: 'fsdemo_holiday', displayName: 'Holidays' }, everyResource: true, starts: { column: col('From') }, ends: { column: col('To') }, means: 'notAvailable' } }, true, 'en-GB', w, 'technician'),
    'Holidays · Linked to no technician · Starts: From · Ends: To · rows are Not available · every row counts');
  assert.equal(page.saidText({ kind: 'availabilitySource', source: {} }, true, 'en-GB', w, 'technician'), 'Starts: Not set · Ends: Not set · A row means: Not set · every row counts');
  const gone = { kind: 'availabilitySource', source: { ...timeOff, table: { logicalName: 'new_leave', displayName: 'new_leave', missing: true } } };
  assert.equal(page.saidMissing(gone), true);
  assert.equal(page.saidMissing({ kind: 'availabilitySource', source: timeOff }), false);
  assert.ok(page.saidText(gone, false, 'en-GB', w, 'technician').startsWith('new_leave (no longer exists) · '));
  assert.equal(page.saidText({ kind: 'value', value: { column: { path: { steps: [], column: 'a' }, stepNames: [], displayName: 'Scheduled start' }, written: true } }, false, 'en-GB', w), 'Writes to Scheduled start');
  assert.equal(page.saidText({ kind: 'value', value: { column: { path: { steps: [], column: 'a' }, stepNames: [], displayName: 'Due date' }, endDateIncluded: false } }, false, 'en-GB', w), 'Due date, up to the start of that day');
  assert.equal(page.saidText({ kind: 'filter', filter: { join: 'any', items: [{ condition: { column: { path: { steps: [{ rows: { table: 'fsdemo_skill', lookup: 'new_tech' } }], column: 'fsdemo_name' }, stepNames: ['Skills'], displayName: 'Name' }, operator: 'notEmpty' } }, { condition: {} }] } }, false, 'en-GB', w), 'Any Skills row › Name is not empty or ?');
  assert.equal(page.modSaid({ modifier: { map: { matches: [{ from: { type: 'text', value: 'a' }, to: 'b' }], anyOther: { to: 'c' } } } }, 'en-GB', w), 'Match values (a → “b”, any other value → “c”)');
  // Every language words every line with its own words, and leaves no placeholder behind.
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const line of lines(words)) for (const part of line) assert.ok(part && !/\{\w+\}|undefined/.test(part), lang + ': ' + part);
    assert.equal(lines(words)[2][2], words.rvRemoved);
    assert.equal(lines(words)[6][1], words.rvNotSet);
  }
  assert.equal(lines(page.WORDS.de)[5][2], 'Name, dann ' + page.WORDS.de.m_ifempty + ' (Team), dann ' + page.WORDS.de.m_upper);
});

test('Activate: its answer is activated or to be called again; each refusal has its own sentence, in every language', () => {
  assert.deepEqual(plain(page.activatedOf(caseOf('activate-result', 'activated'))), { revision: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08', activatedOn: '2026-11-16T08:15:42Z', continuation: '' });
  assert.deepEqual(plain(page.activatedOf(caseOf('activate-result', 'going-on'))), { revision: '', activatedOn: '', continuation: 'draft:e30=' });
  assert.equal(page.activatedOf({}), null);
  assert.equal(page.activatedOf({ revision: 'r' }), null, 'activated without its time is not an answer');
  assert.equal(page.activatedOf({ revision: 'r', activatedOn: 't', continuation: 'c' }), null);
  const model = page.activatedModel(CONNECTED, 'r9', '2026-11-16T08:15:42Z');
  assert.deepEqual(plain([model.active, model.activeRevision, model.activatedOn, model.draft, model.saved, model.savedRevision, model.base]), [CONNECTED, 'r9', '2026-11-16T08:15:42Z', null, null, '', '']);
  assert.equal(page.isDirty(model), false);
  assert.equal(page.modelOf({ schedulerName: 'S', state: 'active', active: CONNECTED, revision: 'a1', activatedOn: '2026-11-16T08:15:42Z' }).activatedOn, '2026-11-16T08:15:42Z');
  assert.equal(active().activatedOn, '', 'an active setup no activation wrote has no time');

  const refusal = (result, words = w) => plain(page.activationRefusal(result, REVIEW_NAMES, words, 'en-GB'));
  const problems = [{ code: 'column_not_found', place: '/work/fields/label/path', kind: 'toFix', sentence: 'new_x no longer exists on Work order. Pick another column.', parameters: [{ name: 'column', value: 'new_x' }, { name: 'tableName', value: 'Work order' }] }];
  const invalid = faultResult({ code: 'invalid_config', message: 'The setup isn’t complete, so it wasn’t activated: 1 to fix.', problems, parameters: [{ name: 'toSet', value: '0' }, { name: 'toFix', value: '1' }] });
  assert.deepEqual(refusal(invalid), { code: 'invalid_config', text: 'Label: new_x no longer exists on Work order. Pick another column.', place: '/work/fields/label/path' });
  assert.deepEqual(refusal(faultResult({ code: 'invalid_config', message: 'The setup is too large to activate.' })), { code: 'invalid_config', text: 'The setup is too large to activate.', place: '' });
  assert.deepEqual(refusal(faultResult({ code: 'stale_revision', message: 'x' })), { code: 'stale_revision', text: w.rvStale, place: '' });
  assert.deepEqual(refusal(faultResult({ code: 'operation_conflict', message: 'x' })), { code: 'operation_conflict', text: w.rvConflict, place: '' });
  assert.deepEqual(refusal(faultResult({ code: 'forbidden', message: 'x' })), { code: 'forbidden', text: w.writeDenied, place: '' });
  assert.deepEqual(refusal(faultResult({ code: 'service_unavailable', message: 'x' })), { code: 'service_unavailable', text: w.rvActivateDown, place: '' });
  assert.deepEqual(refusal(faultResult({ code: 'unsupported_capability', message: 'x', parameters: [{ name: 'mode', value: 'dateRange' }] })), { code: 'unsupported_capability', text: 'x', place: '' }, 'no planning mode is refused any more: the fault reads as any the page has no words for');
  assert.deepEqual(refusal(faultResult({ code: 'a_code_of_later', message: 'The server’s sentence.' })), { code: 'a_code_of_later', text: 'The server’s sentence.', place: '' });
  assert.deepEqual(refusal({ ok: false, error: { code: 'network', message: 'Failed to fetch' } }), { code: 'network', text: w.rvActivateDown, place: '' });
  assert.deepEqual(refusal({ ok: false, status: 403 }), { code: '403', text: w.writeDenied, place: '' });
  assert.deepEqual(refusal(null), { code: 'no_answer', text: w.rvActivateDown, place: '' });
  for (const [lang, words] of Object.entries(page.WORDS)) {
    assert.equal(refusal(invalid, words).text, words.f_label + (lang === 'fr' ? ' : ' : ': ') + words.columnGone.replace('{column}', 'new_x').replace('{tableName}', 'Work order'), lang);
    assert.equal(refusal(faultResult({ code: 'stale_revision', message: 'x' }), words).text, words.rvStale);
  }
  // No planning mode is refused any more: a fault the page has no words for shows the server's sentence, and names no setting.
  assert.deepEqual(plain(page.activationRefusal(faultResult({ code: 'unsupported_capability', message: 'The server’s sentence.', parameters: [{ name: 'mode', value: 'fixedDate' }] }), REVIEW_NAMES, w)), { code: 'unsupported_capability', text: 'The server’s sentence.', place: '' });
  // The bar of a refused activation stays while a problem is at the place it named, or under it.
  const at = (place) => [{ code: 'c', place, kind: 'toFix', sentence: '' }];
  assert.equal(page.placeStillWrong('/work/fields/label/path', at('/work/fields/label/path')), true);
  assert.equal(page.placeStillWrong('/work/fields/label/path', at('/work/fields/label')), true);
  assert.equal(page.placeStillWrong('/work/fields/label', at('/work/fields/label/modifiers/0')), true);
  assert.equal(page.placeStillWrong('/work/fields/label/path', at('/work/fields/labels')), false);
  assert.equal(page.placeStillWrong('/work/fields/label/path', []), false);
});

test('Needs repair: one bar names the first setting with its link and how many more; the link starts a draft', () => {
  const gone = (place, column, tableName = 'Technician') => ({ code: 'column_not_found', place, kind: 'toFix', sentence: 'The server’s sentence.', parameters: [{ name: 'column', value: column }, { name: 'table', value: 'fsdemo_technician' }, { name: 'tableName', value: tableName }, { name: 'field', value: 'group' }] });
  const bar = (repair, words = w) => plain(page.repairBar(repair, REVIEW_NAMES, words, 'en-GB'));
  assert.equal(page.repairBar([], REVIEW_NAMES, w, 'en-GB'), null);
  // A field's column: the field, the words the Fields table has for it, then what it stops.
  assert.deepEqual(bar([gone('/resources/fields/group/path', 'fsdemo_team')]), { text: 'Group: fsdemo_team no longer exists on Technician. Pick another column. Auto Schedule doesn’t run until you fix this and activate the setup.', place: '/resources/fields/group/path', label: 'Group', more: 0 });
  // A filter's column leads to the Which section, a modifier's other column to its field, a table to Connect.
  const which = bar([gone('/work/filter/items/0/condition/path', 'fsdemo_status', 'Work order'), gone('/resources/fields/group/path', 'fsdemo_team')]);
  assert.deepEqual([which.place, which.label, which.more], ['/work/filter/items/0/condition/path', page.placeLabel('/work/filter', REVIEW_NAMES, w), 1]);
  assert.ok(which.text.includes('fsdemo_status no longer exists on Work order.'));
  const modifier = bar([gone('/work/fields/duration/modifiers/1/column', 'new_minutes', 'Work order'), gone('/resources/fields/group/path', 'fsdemo_team'), gone('/resources/fields/name/path', 'fsdemo_name')]);
  assert.deepEqual([modifier.place, modifier.label, modifier.more], ['/work/fields/duration/modifiers/1/column', w.f_duration, 2]);
  assert.deepEqual(plain(page.placeTarget(modifier.place)), { kind: 'field', side: 'work', field: 'duration', step: 1 });
  const table = bar([{ code: 'table_not_found', place: '/workTable', kind: 'toFix', sentence: 'x', parameters: [{ name: 'table', value: 'fsdemo_workorder' }] }]);
  assert.deepEqual(table, { text: 'Work table: The table fsdemo_workorder no longer exists. ' + w.repairStops, place: '/workTable', label: 'Work table', more: 0 });
  // A place the page has no control for has no link; a code it has no words for shows the server's sentence.
  assert.deepEqual(bar([{ code: 'a_code_of_later', place: '/somewhere/else', kind: 'toFix', sentence: 'The server’s sentence.' }]), { text: 'The server’s sentence. ' + w.repairStops, place: '', label: '', more: 0 });
  for (const [lang, words] of Object.entries(page.WORDS)) {
    assert.equal(bar([gone('/resources/fields/group/path', 'fsdemo_team')], words).text, words.f_group + (lang === 'fr' ? ' : ' : ': ') + words.columnGone.replace('{column}', 'fsdemo_team').replace('{tableName}', 'Technician') + ' ' + words.repairStops, lang);
    assert.equal(page.repairMoreText(1, words), words.repairMoreOne);
    assert.equal(page.repairMoreText(3, words), words.repairMoreMany.replace('{count}', '3'));
  }
  // The states: the badge, Review To fix; with the draft the link starts, Draft beside it and Review To set.
  const broken = page.modelOf({ schedulerName: 'Service visits', state: 'needsRepair', active: CONNECTED, revision: 'a1', repair: [gone('/resources/fields/group/path', 'fsdemo_team')] });
  const states = { resources: 'fix', work: 'done' };
  assert.deepEqual(plain(page.badgesOf(broken, w, null)).map((badge) => badge.key), ['repair']);
  assert.equal(page.stepState('review', broken, 'done', states), 'fix');
  assert.equal(page.stepState('resources', broken, 'done', states), 'fix');
  const started = page.draftStarted(broken);
  assert.deepEqual(plain(started.draft), CONNECTED);
  assert.equal(started.base, 'a1');
  assert.equal(page.isDirty(started), true);
  assert.deepEqual(plain(page.draftDoc(started)), { config: CONNECTED, baseRevision: 'a1' });
  assert.deepEqual(plain(page.badgesOf(started, w, null)).map((badge) => badge.key), ['repair', 'draft']);
  assert.equal(page.stepState('review', started, 'done', states), 'set');
  // A draft that is there stays as it is, and a setup with nothing active starts none.
  const beside = activeWithDraft();
  assert.equal(page.draftStarted(beside), beside);
  const first = none();
  assert.equal(page.draftStarted(first), first);
  // The first change keeps the draft; a change back to the active setup takes it away again.
  const changed = page.edited(started, (config) => { config.mode = 'fixedDate'; });
  assert.equal(changed.base, 'a1');
  assert.equal(page.edited(changed, (config) => { config.mode = CONNECTED.mode; }).draft, null);
});

test('the footer on Review under Needs repair: the setting to fix comes before "nothing to activate"', () => {
  const checked = (more = {}) => ({ state: 'done', toSet: 0, toFix: 1, label: 'Group', canActivate: false, refused: '', ...more });
  const gone = { code: 'column_not_found', place: '/resources/fields/group/path', kind: 'toFix', sentence: 'x', parameters: [{ name: 'column', value: 'fsdemo_team' }, { name: 'tableName', value: 'Technician' }] };
  const broken = page.modelOf({ schedulerName: 'Service visits', state: 'needsRepair', active: CONNECTED, revision: 'a1', repair: [gone] });
  const said = (review, model = broken) => {
    const made = footer('review', model, DONE, { review });
    return [made.status.tone, made.status.text, made.status.id, made.primary.enabled, made.primary.describedBy];
  };
  // No draft: the repair is named, in the error tone, tied to Activate.
  assert.deepEqual(said(checked({ repair: 'Group' })), ['bad', 'Fix Group first.', 'act-why', false, 'act-why']);
  // The check comes first while it runs and after it failed; a refused activation's own field comes before the repair.
  assert.deepEqual(said(checked({ state: 'checking', repair: 'Group' })).slice(0, 2), ['plain', 'Checking your setup…']);
  assert.deepEqual(said(checked({ state: 'failed', repair: 'Group' })).slice(0, 2), ['plain', 'Chrona couldn’t check the setup. Try again above.']);
  assert.deepEqual(said(checked({ refused: 'Label', repair: 'Group' })).slice(0, 2), ['bad', 'Fix Label first.']);
  // An active setup with nothing to repair and no draft still says there is nothing to activate.
  assert.deepEqual(said(checked({ toFix: 0, label: '', canActivate: true }), active()).slice(0, 2), ['plain', 'Nothing to activate. Change the setup to start a draft.']);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const made = page.footerOf('review', broken, DONE, true, null, false, labels, words, checked({ repair: words.f_group }));
    assert.equal(made.status.text, words.rvFixFirst.replace('{label}', words.f_group), lang);
  }
});

test('the layout follows the control’s own width, never the window’s', () => {
  // Not measured yet: the wide layout. Then the rail stacks at 800 pixels or less, and Review's lists go to one column at 640 or less.
  assert.deepEqual(plain(page.layoutAt(0)), { stacked: false, tight: false });
  assert.deepEqual(plain(page.layoutAt(1232)), { stacked: false, tight: false });
  assert.deepEqual(plain(page.layoutAt(801)), { stacked: false, tight: false });
  assert.deepEqual(plain(page.layoutAt(800)), { stacked: true, tight: false });
  assert.deepEqual(plain(page.layoutAt(641)), { stacked: true, tight: false });
  assert.deepEqual(plain(page.layoutAt(640)), { stacked: true, tight: true });
  assert.deepEqual(plain(page.layoutAt(320)), { stacked: true, tight: true });
  // The step tabs take Fluent's small size under 520 pixels, so the four steps keep inside a narrow control.
  assert.deepEqual([page.tabSizeAt(0), page.tabSizeAt(1232), page.tabSizeAt(520), page.tabSizeAt(519), page.tabSizeAt(320)], ['medium', 'medium', 'medium', 'small', 'small']);
  // A width rule on the window stays only in the styles of the dialog, which is laid out on the page's body
  // (AGENTS.md section 12: a control sizes to its container).
  for (const source of sources) {
    for (const line of source.getFullText().split('\n')) {
      if (/@media \((max|min)-width/.test(line)) assert.match(line, /^\s*dlg\w+: /, `${source.fileName}: ${line.trim().slice(0, 60)}`);
    }
  }
});

// ------------------------------------------------------------ Availability (slice S8b; setup-pages.md section 7.3)
const PLANNED = { schemaVersion: 1, resourceTable: 'fsdemo_technician', workTable: 'fsdemo_workorder', mode: 'fixedDate' };
const changed = (config, change) => { const copy = plain(config); change(copy); return plain(copy); };
/** Deep equality of what the page's code gave, read as plain data. */
const same = (actual, expected, message) => assert.deepEqual(plain(actual), expected, message);
const problemAt = (code, place, kind = 'toSet', parameters) => ({ code, place, kind, sentence: 'The server’s English sentence.', ...(parameters ? { parameters: Object.entries(parameters).map(([name, value]) => ({ name, value })) } : {}) });

test('Availability: the starting usual hours, the times each list offers, and what the switches write', () => {
  // The section's first opening on a draft that states no usual hours writes the starting hours: on, Monday to Friday, 08:00 to 17:00, no break.
  assert.equal(page.hoursStated(PLANNED), false);
  const started = changed(PLANNED, (config) => page.startHours(config));
  same(started.resources.usualHours, { on: true, days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], start: '08:00', end: '17:00' });
  assert.equal(page.hoursStated(started), true);
  // A draft that states them is left as it is.
  const off = changed(started, (config) => page.setHoursOn(config, false));
  same(changed(off, (config) => page.startHours(config)), off);
  // Off keeps the days and times for a change of mind; on brings them back.
  same(off.resources.usualHours, { on: false, days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'], start: '08:00', end: '17:00' });
  same(changed(off, (config) => page.setHoursOn(config, true)), started);
  // Days stay in the week's order whatever order they are picked in.
  const weekend = changed(changed(started, (config) => page.setHoursDay(config, 'sunday', true)), (config) => page.setHoursDay(config, 'monday', false));
  same(weekend.resources.usualHours.days, ['tuesday', 'wednesday', 'thursday', 'friday', 'sunday']);

  // Start and End each offer every half-hour, whatever the other holds; a pick the other contradicts moves the other.
  assert.equal(page.halfHours().length, 48);
  same([page.startTimes()[0].value, page.startTimes()[47].value, page.startTimes().filter((one) => one.disabled).length], ['00:00', '23:30', 0]);
  const ends = page.endTimes();
  same([ends[0].value, ends[ends.length - 1].value, ends.length, ends.filter((one) => one.disabled).length], ['00:30', '24:00', 48, 0]);
  const dayHours = { on: true, days: ['monday'], start: '08:00', end: '17:00' };
  same(page.seekHoursTime(dayHours, 'end', '18:00'), { hours: { on: true, days: ['monday'], start: '08:00', end: '18:00' }, moved: null });
  same(page.seekHoursTime(dayHours, 'end', '08:00'), { hours: { on: true, days: ['monday'], start: '07:30', end: '08:00' }, moved: { part: 'start', time: '07:30' } });
  same(page.seekHoursTime(dayHours, 'end', '00:30').hours.start, '00:00');
  same(page.seekHoursTime(dayHours, 'start', '17:00'), { hours: { on: true, days: ['monday'], start: '17:00', end: '17:30' }, moved: { part: 'end', time: '17:30' } });
  same(page.seekHoursTime(dayHours, 'start', '23:30').hours.end, '24:00');
  same(page.seekHoursTime({ on: true }, 'start', '09:00'), { hours: { on: true, start: '09:00' }, moved: null }, 'a time not set is left not set');
  // Every pick of either list ends in a start before its end.
  for (const start of page.startTimes()) for (const end of page.endTimes()) {
    for (const sought of [page.seekHoursTime({ start: start.value, end: '12:00' }, 'end', end.value), page.seekHoursTime({ start: '12:00', end: end.value }, 'start', start.value)]) assert.ok(sought.hours.start < sought.hours.end, JSON.stringify(sought));
  }
  same(page.hoursMovedText({ part: 'end', time: '17:30' }, w), 'Chrona changed End (17:30) to fit.');
  same(page.hoursMovedText(null, w), '');
  // A fixed break's start only inside the hours.
  const starts = page.breakStartTimes('08:00', '17:00').map((one) => one.value);
  same([starts[0], starts[starts.length - 1], starts.length], ['08:00', '16:30', 18]);

  // The break is 30 minutes from 12:00 when it is turned on; off, the draft holds none. A time changes nothing else.
  const withBreak = changed(started, (config) => page.setBreakOn(config, true));
  same(withBreak.resources.break, { kind: 'fixed', start: '12:00', minutes: 30 });
  assert.equal(withBreak.resources.usualHours.break, undefined, 'the break is a block of its own, beside the usual hours');
  assert.equal(changed(withBreak, (config) => page.setBreakOn(config, false)).resources.break, undefined);
  const later = changed(withBreak, (config) => page.setHoursTime(config, 'start', '13:00'));
  same([later.resources.usualHours.start, later.resources.usualHours.end, later.resources.break], ['13:00', '17:00', { kind: 'fixed', start: '12:00', minutes: 30 }]);
  same(changed(withBreak, (config) => page.setBreakTime(config, '13:00')).resources.break, { kind: 'fixed', start: '13:00', minutes: 30 });
  // Usual hours off keep the break: it applies to every shift, from usual hours or from the tables.
  same(changed(withBreak, (config) => page.setHoursOn(config, false)).resources.break, { kind: 'fixed', start: '12:00', minutes: 30 });
  same(changed(withBreak, (config) => page.setBreakHours(config, 'earliestHours', 3)), withBreak, 'a fixed break has no hours to set');
});

test('Availability: a source, what a change resets, and the summaries', () => {
  const ROWS = { lookups: [], table: 'fsdemo_timeoff', lookup: 'fsdemo_technician' };
  const one = changed(PLANNED, (config) => { assert.equal(page.addSource(config), 0); });
  same(one.resources.availability, [{}]);
  const path = (column) => ({ steps: [], column });
  const filled = changed(one, (config) => {
    page.setSourceRows(config, 0, ROWS);
    page.pickSourceColumn(config, 0, 'starts', path('fsdemo_from'));
    page.pickSourceColumn(config, 0, 'ends', path('fsdemo_to'));
    page.setSourceEndIncluded(config, 0, true);
    page.setSourceModifiers(config, 0, 'starts', [{ shift: { direction: 'add', amount: 1, unit: 'days' } }]);
    page.setSourceMeans(config, 0, 'notAvailable');
    page.setSourceFilter(config, 0, { use: 'matching', join: 'all', items: [{ condition: {} }] });
  });
  const source = filled.resources.availability[0];
  same(source, { rows: ROWS, starts: { path: path('fsdemo_from'), modifiers: [{ shift: { direction: 'add', amount: 1, unit: 'days' } }] }, ends: { path: path('fsdemo_to'), endDateIncluded: true }, means: 'notAvailable', filter: { use: 'matching', join: 'all', items: [{ condition: {} }] } });
  // The same table again changes nothing; another table resets the source.
  same(changed(filled, (config) => page.setSourceRows(config, 0, plain(ROWS))), filled);
  same(changed(filled, (config) => page.setSourceRows(config, 0, { table: 'fsdemo_holiday', everyResource: true })).resources.availability, [{ rows: { table: 'fsdemo_holiday', everyResource: true } }]);
  // Another column for Starts or Ends clears its modifiers and the end date's answer; the same column keeps them.
  same(changed(filled, (config) => page.pickSourceColumn(config, 0, 'starts', path('fsdemo_from'))), filled);
  same(changed(filled, (config) => page.pickSourceColumn(config, 0, 'starts', path('new_other'))).resources.availability[0].starts, { path: path('new_other') });
  same(changed(filled, (config) => page.pickSourceColumn(config, 0, 'ends', path('new_other'))).resources.availability[0].ends, { path: path('new_other') });
  // A fixed value is a date and time, still to enter; All rows drops the filter.
  same(changed(filled, (config) => page.pickSourceFixed(config, 0, 'ends')).resources.availability[0].ends, { fixed: { type: 'dateTime' } });
  assert.equal(changed(filled, (config) => page.setSourceFilter(config, 0, null)).resources.availability[0].filter, undefined);
  // It depends on a column: another column clears its matches; another meaning drops the column with them.
  const byColumn = changed(filled, (config) => {
    page.setSourceMeans(config, 0, 'byColumn');
    page.setDecider(config, 0, path('fsdemo_type'));
    page.setDeciderMatches(config, 0, [{ from: { type: 'choice', value: 1 }, to: 'available' }], { to: 'notAvailable' });
  });
  same(byColumn.resources.availability[0].decides, { column: path('fsdemo_type'), matches: [{ from: { type: 'choice', value: 1 }, to: 'available' }], anyOther: { to: 'notAvailable' } });
  same(changed(byColumn, (config) => page.setDecider(config, 0, path('fsdemo_type'))), byColumn);
  same(changed(byColumn, (config) => page.setDecider(config, 0, path('fsdemo_status'))).resources.availability[0].decides, { column: path('fsdemo_status') });
  assert.equal(changed(byColumn, (config) => page.setSourceMeans(config, 0, 'available')).resources.availability[0].decides, undefined);
  // "Add a match": one more match for the value, its meaning still to pick; a value already matched is found.
  same(plain(page.withDeciderMatch(byColumn.resources.availability[0], { type: 'choice', value: 3 })), { matches: [{ from: { type: 'choice', value: 1 }, to: 'available' }, { from: { type: 'choice', value: 3 } }], row: 1 });
  assert.equal(page.withDeciderMatch(byColumn.resources.availability[0], { type: 'choice', value: 1 }).row, 0);
  // Remove, and its Undo, which puts the source back where it was.
  const two = changed(filled, (config) => { page.addSource(config); });
  const removed = changed(two, (config) => page.removeSource(config, 0));
  same(removed.resources.availability, [{}]);
  same(changed(removed, (config) => page.restoreSource(config, 0, source)), two);
  assert.equal(changed(one, (config) => page.removeSource(config, 0)).resources, undefined, 'a draft with no source holds no list');

  // The rail: the usual hours or "No usual hours", and the count of tables.
  const sum = (config) => page.availabilitySummary(config, 'en-GB', w);
  same(sum(PLANNED), []);
  const started = changed(filled, (config) => page.startHours(config));
  same(sum(started), ['Mon–Fri 08:00-17:00', '1 table']);
  same(sum(changed(started, (config) => page.setBreakOn(config, true))), ['Mon–Fri 08:00-17:00', 'break 12:00-12:30', '1 table']);
  same(sum(changed(started, (config) => page.setHoursOn(config, false))), ['No usual hours', '1 table']);
  same(sum(changed(changed(started, (config) => page.setBreakOn(config, true)), (config) => page.setHoursOn(config, false))), ['No usual hours', 'break 12:00-12:30', '1 table']);
  same(sum(changed(changed(started, (config) => { page.addSource(config); page.setSourceRows(config, 1, { table: 'fsdemo_holiday', everyResource: true }); }), (config) => page.setHoursDay(config, 'wednesday', false))), ['Mon, Tue, Thu, Fri 08:00-17:00', '2 tables']);
  assert.equal(page.daysText([], 'en-GB', w), 'No days');
  assert.equal(page.daysText(['saturday', 'sunday', 'monday'], 'en-GB', w), 'Mon, Sat, Sun');
  assert.equal(page.daysText(page.WEEKDAYS, 'de-DE', page.WORDS.de), 'Mo–So');
  // A related table as its box names it, and a table that cannot be a source.
  const owned = [{ rows: { lookups: [], table: 'fsdemo_calendarentry', lookup: 'fsdemo_technician' }, lookupNames: [], displayName: 'Calendar entries', lookupName: 'Technician', twice: true }, { rows: { lookups: [], table: 'fsdemo_calendarentry', lookup: 'fsdemo_bookedby' }, lookupNames: [], displayName: 'Calendar entries', lookupName: 'Booked by', twice: true }, { rows: { lookups: ['fsdemo_account'], table: 'fsdemo_contract', lookup: 'fsdemo_account' }, lookupNames: ['Account'], displayName: 'Contracts', lookupName: 'Account' }, { rows: { lookups: [], table: 'fsdemo_workorder', lookup: 'fsdemo_assignedtechnician' }, lookupNames: [], displayName: 'Work orders', lookupName: 'Assigned technician', refused: 'Assigned work already counts as busy time.', refusedCode: 'source_table_is_work_table' }];
  same(owned.map((table) => page.sourceTableText(table, w)), ['Calendar entries by Technician', 'Calendar entries by Booked by', 'Account › Contracts', 'Work orders']);
  same(owned.map((table) => page.sourceRefusal(table, w)), ['', '', '', 'Assigned work already counts as busy time.']);
  assert.equal(page.sourceRefusal({ rows: { table: 'x', everyResource: true }, lookupNames: [], displayName: 'X', refused: 'No start and end date columns.', refusedCode: 'source_table_no_dates' }, page.WORDS.de), 'Keine Datumsspalten für Beginn und Ende.');
  const listed = { owned, everyResource: [{ rows: { table: 'fsdemo_holiday', everyResource: true }, lookupNames: [], displayName: 'Holidays' }] };
  same(page.sourceTablesOf({ sources: listed }), listed);
  assert.equal(page.sourceTablesOf({ sources: { owned } }), null, 'a list without one of its groups is not read as a list');
  assert.equal(page.sourceTableOf(listed, { table: 'fsdemo_holiday', everyResource: true }).displayName, 'Holidays');
  assert.equal(page.sourceTableOf(listed, { table: 'new_gone', everyResource: true }), null);
  // A level comes a page at a time: the next page of one list follows the rows drawn, and that list goes on from the page's own continuation.
  const level = { ...listed, owned: [owned[0]], ownedMore: true, ownedNext: 'owned:fsdemo_calendarentry:fsdemo_technician:Calendar entries', everyResourceNext: 'every:fsdemo_holiday::Holidays', steps: [{ lookup: 'createdby', displayName: 'Created By', table: 'systemuser', tableName: 'User' }] };
  same(page.sourceTablesOf({ sources: level }), level);
  const paged = page.withSourcesPage(level, 'owned', { owned: owned.slice(1), everyResource: [] });
  same(paged.owned, owned);
  assert.equal(paged.ownedNext, undefined, 'the last page ends the list');
  assert.equal(paged.ownedMore, undefined);
  assert.equal(paged.everyResourceNext, level.everyResourceNext, 'the other list keeps where it goes on');
  same(paged.steps, level.steps);
  same(page.withSourcesPage(level, 'every', { owned: [], everyResource: [listed.everyResource[0]], everyResourceNext: 'every:x::X' }).everyResource.map((one) => one.displayName), ['Holidays', 'Holidays']);
  assert.equal(page.sourceTablesOf({ sources: { ...level, ownedNext: '' } }), null, 'an empty continuation is not read');
  assert.equal(page.sourceTablesOf({ sources: { ...level, steps: [{ lookup: 'createdby' }] } }), null, 'a step without its names is not read');
  // The tables the draft's sources read, and a table picked from a search, name their cards.
  const deep = { rows: { lookups: ['createdby', 'organizationid'], table: 'zz_bulk', lookup: 'organizationid' }, lookupNames: ['Created By', 'Organization'], displayName: 'Bulks', lookupName: 'Organization' };
  const more = { ...listed, ownedMore: true, picked: [listed.everyResource[0]] };
  assert.equal(page.sourceTableOf(more, deep.rows), null);
  const kept = page.withPicked(more, deep);
  assert.equal(page.sourceTableText(page.sourceTableOf(kept, deep.rows), w), 'Created By › Organization › Bulks');
  assert.equal(page.withPicked(kept, deep), kept, 'a table is kept once');
  same(page.sourceTablesOf({ sources: more }), more);
  assert.equal(page.sourceTablesOf({ sources: { ...listed, ownedMore: 'yes' } }), null, 'a more that is not true or false is not read');
  assert.equal(page.sourceTablesOf({ sources: { ...listed, picked: [{ rows: {} }] } }), null, 'a picked table without its table is not read');
  assert.equal(page.sourceTablesOf({ sources: { ...listed, owned: [{ ...owned[0], twice: 'yes' }] } }), null);
  // What a closed card says a row means, and what an open one says of the sample's rows.
  same([page.meansText({ means: 'available' }, '', w), page.meansText({ means: 'notAvailable' }, '', w), page.meansText({ means: 'byColumn' }, 'Type', w), page.meansText({ means: 'byColumn' }, '', w), page.meansText({}, '', w)], ['rows are Available', 'rows are Not available', 'depends on Type', 'depends on a column', '']);
  assert.equal(page.sourceSampleText('Ana', { rows: 0, cannotRead: 0, defaults: 0 }, w), 'Ana has no rows on these 5 days.');
  assert.equal(page.sourceSampleText('Chloe', { rows: 3, cannotRead: 1, defaults: 2 }, w), 'Chloe has 3 rows on these 5 days. 1 can’t be read. Default used for 2 rows.');
  assert.equal(page.sourceSampleText('Dev', { rows: 1, cannotRead: 0, defaults: 1 }, w), 'Dev has 1 row on these 5 days. Default used for 1 row.');
});

test('Availability: the check’s answer, the section’s state, and the preview’s words', () => {
  const dayOf = (date, result, reasons, available = []) => ({ date, result, available, reasons });
  const five = [
    dayOf('2026-11-16', 'available', [{ kind: 'usualHours', sentence: 'Usual hours' }], [{ start: '08:00', end: '17:00' }]),
    dayOf('2026-11-17', 'available', [{ kind: 'source', source: 1, tableName: 'Calendar entries', label: 'Booked', meaning: 'notAvailable', start: '13:00', end: '17:00', sentence: 'x' }], [{ start: '08:00', end: '13:00' }]),
    dayOf('2026-11-18', 'notAvailable', [{ kind: 'source', source: 2, tableName: 'Holidays', meaning: 'notAvailable', sentence: 'x' }]),
    dayOf('2026-11-19', 'cannotRead', [{ kind: 'unreadable', source: 1, place: '/resources/availability/1/ends', tableName: 'Calendar entries', problem: { code: 'value_empty', sentence: 'Ends is empty.' }, sentence: 'Calendar entries: Ends is empty.' }]),
    dayOf('2026-11-21', 'notAvailable', [{ kind: 'notWorkingDay', sentence: 'Not a usual working day' }]),
  ];
  const value = (more = {}) => ({
    sequence: 1, scope: { section: 'resources.availability' }, status: { canActivate: false, toSet: 0, toFix: 0 }, setupProblems: [], recordProblems: [], defaultsUsed: [], warnings: [],
    availability: { from: '2026-11-16', days: 5, usualHours: 'used', sources: [{ source: 0, finished: true, table: 'fsdemo_timeoff', tableName: 'Time off', endsType: 'date', sample: { rows: 0, cannotRead: 0, defaults: 0 } }] },
    samples: { availability: { record: { id: 'a', name: 'Ana' }, found: [{ id: 'a', name: 'Ana' }], values: [], availability: five, timeZone: 'Europe/Berlin' } },
    ...more,
  });
  const read = page.availabilityAnswerOf(value({ counts: { resources: { total: 4, ready: 4, notReady: 0 } }, recordsRead: { resources: 4 } }));
  same([read.from, read.usualHours, read.zone, read.days.length, read.sources[0].tableName, plain(read.counts), read.sample.record.name], ['2026-11-16', 'used', 'Europe/Berlin', 5, 'Time off', { total: 4, ready: 4, notReady: 0 }, 'Ana']);
  // An answer that lacks what the section draws is a failed check, never a pass.
  assert.equal(page.availabilityAnswerOf(value({ availability: { from: '2026-11-16', days: 5, usualHours: 'sometimes', sources: [] } })), null);
  assert.equal(page.availabilityAnswerOf(value({ availability: { from: 'today', days: 5, usualHours: 'used', sources: [] } })), null);
  assert.equal(page.availabilityAnswerOf(value({ availability: { from: '2026-11-16', days: 5, usualHours: 'used', sources: [{ source: 1, finished: true }] } })), null);
  assert.equal(page.availabilityAnswerOf(value({ availability: undefined })), null, 'a sample with no days read is no answer');
  const broken = value();
  broken.samples.availability.availability = five.slice(0, 4);
  assert.equal(page.availabilityAnswerOf(broken), null);
  // What blocks the check (the Which filter, the Time zone field) leaves the answer without a sample; Connect's own problem leaves it without the section.
  const blocked = page.availabilityAnswerOf(value({ samples: undefined, blockedBy: [problemAt('column_not_found', '/resources/fields/timeZone/path', 'toFix')] }));
  same([blocked.sample, blocked.days, blocked.blocked.length], [null, null, 1]);
  const stopped = page.availabilityAnswerOf({ sequence: 1, scope: {}, status: { canActivate: false, toSet: 1, toFix: 0 }, setupProblems: [problemAt('mode_not_set', '/mode')], recordProblems: [], defaultsUsed: [], warnings: [] });
  same(plain([stopped.from, stopped.sources, stopped.toSet]), ['', [], 1]);
  // A record whose time zone cannot be read has no days.
  const unzoned = value();
  delete unzoned.samples.availability.availability;
  delete unzoned.samples.availability.timeZone;
  same([page.availabilityAnswerOf(unzoned).days, page.availabilityAnswerOf(unzoned).zone], [null, '']);

  // The section's state: of the draft as it stands only; To fix, To set, then the resources; Not checked after a failed check.
  const key = page.availabilityKey(PLANNED);
  const check = (more) => ({ state: 'done', key, answer: read, failure: null, pass: 'done', passFailure: null, ...more });
  const kind = (one, forKey = key) => page.availabilityState(one, forKey).kind;
  assert.equal(kind(check({})), 'done');
  assert.equal(kind(check({}), page.availabilityKey({ ...PLANNED, resources: { usualHours: { on: false } } })), '', 'an answer for another draft says nothing');
  assert.equal(kind(check({ pass: 'loading' })), '');
  assert.equal(kind(check({ pass: 'failed' })), 'unchecked');
  assert.equal(kind(check({ state: 'failed', answer: null })), 'unchecked');
  same(plain(page.availabilityState(check({ answer: { ...read, counts: { total: 4, ready: 2, notReady: 2 } } }), key)), { kind: 'attention', toSet: 0, toFix: 0, notReady: 2 });
  const wrong = { ...read, toSet: 1, toFix: 1, problems: [problemAt('source_meaning_not_set', '/resources/availability/0/means'), problemAt('usual_hours_no_day', '/resources/usualHours/days', 'toFix')], counts: null };
  same(plain(page.availabilityState(check({ answer: wrong }), key)), { kind: 'fix', toSet: 1, toFix: 1, notReady: 0 });
  assert.equal(page.availabilityWrong(check({ answer: wrong }), key), '/resources/usualHours/days');
  assert.equal(page.availabilityWrong(check({}), key), '');
  assert.equal(kind(check({ answer: { ...read, blocked: [problemAt('x', '/resources/filter')] } })), '');
  // The key holds what the check reads: the hours, the sources, the resources' filter and their Time zone field; not their other fields.
  assert.notEqual(page.availabilityKey({ ...PLANNED, resources: { fields: { timeZone: { path: { steps: [], column: 'fsdemo_timezone' } } } } }), key);
  assert.equal(page.availabilityKey({ ...PLANNED, resources: { fields: { name: { path: { steps: [], column: 'fsdemo_name' } } } } }), key);
  assert.notEqual(page.availabilityKey({ ...PLANNED, resources: { break: { kind: 'fixed', start: '12:00', minutes: 30 } } }), key, 'the break is read by the check: a change of it asks again');
  // A card's state: To fix, To set while it is not finished, then by the resources that fail on it; Done only after the pass.
  same([page.sourceState([problemAt('x', 'p', 'toFix')], 0, false, true), page.sourceState([problemAt('x', 'p')], 0, false, true), page.sourceState([], 0, false, true), page.sourceState([], 0, true, false), page.sourceState([], 2, true, true), page.sourceState([], 0, true, true)], ['fix', 'set', 'set', '', 'attention', 'done']);
  same(page.sourceProblems(wrong.problems, 0).map((one) => one.code), ['source_meaning_not_set']);

  // The preview: a day's date, its result, and each kind of reason, from the server's data.
  assert.equal(page.dayText('2026-11-16', 'en-GB'), 'Mon 16 Nov');
  assert.equal(page.daysRange(five, 'en-GB'), 'Mon 16 Nov – Sat 21 Nov');
  same(five.map((one) => page.dayResultText(one, w)), ['Available 08:00-17:00', 'Available 08:00-13:00', 'Not available', 'Can’t be read', 'Not available']);
  same(five.map((one) => page.dayReasonText(one.reasons[0], 'en-GB', w)), ['usual hours', 'Calendar entries: Booked 13:00-17:00', 'Holidays', 'Calendar entries: A row has no end', 'not a usual working day']);
  assert.equal(page.dayReasonText({ kind: 'noAvailableRow', sentence: 'x' }, 'en-GB', w), 'no Available row');
  // Usual hours that are not finished: the day says they are left out, which is the server's reason and not the page's guess.
  assert.equal(page.dayReasonText({ kind: 'usualHoursLeftOut', sentence: 'x' }, 'en-GB', w), 'usual hours left out');
  assert.equal(page.dayReasonText({ kind: 'usualHoursLeftOut', sentence: 'x' }, 'de-DE', page.WORDS.de), 'übliche Arbeitszeiten ausgelassen');
  // Usual hours never said on or off: the server's own case, read from its answer, and the day says they are not set.
  const notStated = page.availabilityAnswerOf(caseOf('check-result', 'availability-hours-not-stated'));
  same([notStated.usualHours, notStated.days.map((one) => one.reasons.map((reason) => page.dayReasonText(reason, 'en-GB', w)).join())], ['notStated', ['usual hours not set', 'usual hours not set', 'usual hours not set', 'usual hours not set', 'usual hours not set']]);
  assert.equal(page.dayReasonText({ kind: 'usualHoursNotStated', sentence: 'x' }, 'de-DE', page.WORDS.de), 'übliche Arbeitszeiten nicht festgelegt');
  assert.equal(page.availabilityAnswerOf(caseOf('check-result', 'availability-hours-left-out')).usualHours, 'leftOut');
  assert.equal(page.dayReasonText({ kind: 'unreadable', place: '/resources/usualHours/start', problem: { code: 'time_does_not_exist', sentence: 'x', parameters: [{ name: 'setting', value: 'start' }, { name: 'time', value: '02:30' }, { name: 'date', value: '2027-03-28' }] }, sentence: 'x' }, 'en-GB', w), 'The clocks skip 02:30 on 28 Mar 2027');
  assert.equal(page.dayReasonText({ kind: 'unreadable', problem: { code: 'value_empty', sentence: 'Ends is empty.' }, sentence: 'Calendar entries: Ends is empty.' }, 'en-GB', w), 'Calendar entries: Ends is empty.', 'a reason with no place shows the server’s sentence');
  assert.equal(page.dayReasonText(five[3].reasons[0], 'de-DE', page.WORDS.de), 'Calendar entries: Eine Zeile hat kein Ende');
});

test('Availability: the break is Fixed or Flexible: what the choice writes, what each field takes, and what is wrong at once', () => {
  const pauseOf = (config) => config.resources.break;
  const started = changed(PLANNED, (config) => page.startHours(config));
  const fixed = changed(started, (config) => page.setBreakOn(config, true));
  same(pauseOf(fixed), { kind: 'fixed', start: '12:00', minutes: 30 });
  assert.equal(page.breakFlexible(pauseOf(fixed)), false);

  // Picking Flexible starts the break at 30 minutes between 3 and 5 hours into each shift over 6 hours (Matt 2026-11-23:
  // "a 30 min break, between 3 and 5 hours into the shift"; the 6 hours are the lead's call); the kind it has changes nothing.
  const flexible = changed(fixed, (config) => page.setBreakKind(config, 'floating'));
  same(pauseOf(flexible), { kind: 'floating', earliestHours: 3, latestEndHours: 5, minShiftHours: 6, minutes: 30 });
  assert.equal(page.breakFlexible(pauseOf(flexible)), true);
  same(changed(flexible, (config) => page.setBreakKind(config, 'floating')), flexible);
  same(changed(flexible, (config) => page.setBreakKind(config, 'sometimes')), flexible, 'a kind the setup has not is not written');
  same(changed(started, (config) => page.setBreakKind(config, 'floating')), started, 'a draft with no break gets none from the choice');
  // The starting values are the page's own constants, never written into by a change.
  page.setBreakKind(plain(fixed), 'floating');
  same(page.FLEXIBLE_BREAK_START, { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 5, minShiftHours: 6 });
  same(page.FIXED_BREAK_START, { kind: 'fixed', start: '12:00', minutes: 30 });
  same(page.BREAK_HOURS, ['earliestHours', 'latestEndHours', 'minShiftHours']);

  // A fixed break is a start and a length; its end is worked out, on any minute (Matt 2026-11-23: "say I enter 30 mins
  // fixed starting 11:30 the end is automatically calculated").
  const lunch = changed(fixed, (config) => { page.setBreakTime(config, '11:30'); page.setBreakMinutes(config, '45'); });
  same(pauseOf(lunch), { kind: 'fixed', start: '11:30', minutes: 45 });
  assert.equal(page.fixedBreakEnd(pauseOf(lunch)), '12:15');
  assert.equal(page.fixedBreakEnd(pauseOf(fixed)), '12:30');
  assert.equal(page.fixedBreakEnd({ kind: 'fixed', start: '23:30', minutes: 30 }), '24:00');
  assert.equal(page.fixedBreakEnd({ kind: 'fixed', start: '23:30', minutes: 31 }), null, 'past the day: no end');
  assert.equal(page.fixedBreakEnd({ kind: 'fixed', start: '12:00' }), null, 'no length: no end');
  assert.equal(page.fixedBreakEnd({ kind: 'fixed', start: '12:00', minutes: 0 }), null);
  assert.equal(page.fixedBreakEnd({ kind: 'fixed', minutes: 30 }), null, 'no start: no end');
  assert.equal(page.fixedBreakEnd(pauseOf(flexible)), null, 'a floating break has no worked-out end');
  assert.equal(page.fixedBreakEndText(pauseOf(lunch), w), 'Ends 12:15');
  assert.equal(page.fixedBreakEndText(pauseOf(fixed), page.WORDS.de), 'Ende: 12:30');
  assert.equal(page.fixedBreakEndText({ kind: 'fixed', start: '12:00' }, w), '');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const said = page.fixedBreakEndText(pauseOf(lunch), words);
    assert.ok(said.includes('12:15') && !/\{\w+\}/.test(said) && (lang === 'en' || said !== 'Ends 12:15'), lang + ': ' + said);
  }

  // A floating break's hours: each its own value; a fixed break has none, and a floating break no clock time.
  const moved = changed(flexible, (config) => { page.setBreakMinutes(config, '45'); page.setBreakHours(config, 'earliestHours', 2.5); page.setBreakHours(config, 'latestEndHours', 4.5); });
  same(pauseOf(moved), { kind: 'floating', earliestHours: 2.5, latestEndHours: 4.5, minShiftHours: 6, minutes: 45 });
  same(changed(flexible, (config) => page.setBreakTime(config, '11:00')), flexible, 'a floating break has no start time');
  same(changed(flexible, (config) => page.setBreakHours(config, 'start', 3)), flexible, 'only the three hours values are hours');
  // A pick that conflicts with another value moves that value to the nearest one that holds (goal seeking), and says what moved.
  const seek = (part, hours, from) => plain(page.seekBreakHours(from || pauseOf(flexible), part, hours));
  same(seek('latestEndHours', 7.5), { held: { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 7.5, minShiftHours: 7.5 }, moved: [{ part: 'minShiftHours', hours: 7.5 }] });
  same(seek('latestEndHours', 6).moved, [], 'a latest end at the shortest shift leaves it');
  same(seek('minShiftHours', 9), { held: { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 5, minShiftHours: 9 }, moved: [] });
  // A later earliest start moves the latest end forward to hold the break, and the shortest shift with it.
  same(seek('earliestHours', 12), { held: { kind: 'floating', minutes: 30, earliestHours: 12, latestEndHours: 12.5, minShiftHours: 12.5 }, moved: [{ part: 'latestEndHours', hours: 12.5 }, { part: 'minShiftHours', hours: 12.5 }] });
  same(seek('earliestHours', 4.5).moved, [], 'room for the break is left: nothing moves');
  same(seek('earliestHours', 5).held, { kind: 'floating', minutes: 30, earliestHours: 5, latestEndHours: 5.5, minShiftHours: 6 });
  // An earlier latest end moves the earliest start back; one shorter than the break itself goes to the break's length.
  same(seek('latestEndHours', 2), { held: { kind: 'floating', minutes: 30, earliestHours: 1.5, latestEndHours: 2, minShiftHours: 6 }, moved: [{ part: 'earliestHours', hours: 1.5 }] });
  same(seek('latestEndHours', 0), { held: { kind: 'floating', minutes: 30, earliestHours: 0, latestEndHours: 0.5, minShiftHours: 6 }, moved: [{ part: 'earliestHours', hours: 0 }, { part: 'latestEndHours', hours: 0.5 }] });
  // A shorter shortest shift moves the latest end back, and the earliest start with it.
  same(seek('minShiftHours', 4), { held: { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 4, minShiftHours: 4 }, moved: [{ part: 'latestEndHours', hours: 4 }] });
  same(seek('minShiftHours', 2).held, { kind: 'floating', minutes: 30, earliestHours: 1.5, latestEndHours: 2, minShiftHours: 2 });
  same(seek('minShiftHours', 0), { held: { kind: 'floating', minutes: 30, earliestHours: 0, latestEndHours: 0.5, minShiftHours: 0.5 }, moved: [{ part: 'earliestHours', hours: 0 }, { part: 'latestEndHours', hours: 0.5 }, { part: 'minShiftHours', hours: 0.5 }] });
  // The room is the length rounded up to the half-hour; a value not set is left not set.
  same([page.breakRoom(30), page.breakRoom(45), page.breakRoom(undefined), page.breakRoom(120)], [0.5, 1, 0.5, 2]);
  same(seek('earliestHours', 5, { kind: 'floating', minutes: 45, earliestHours: 3, latestEndHours: 5, minShiftHours: 6 }).held, { kind: 'floating', minutes: 45, earliestHours: 5, latestEndHours: 6, minShiftHours: 6 });
  same(seek('earliestHours', 5, { kind: 'floating', minutes: 30 }), { held: { kind: 'floating', minutes: 30, earliestHours: 5 }, moved: [] });
  // Every pick of every list, from every state a pick can leave, ends in a break the page's own rule finds nothing wrong with: nothing invalid can be saved.
  const lists = { earliestHours: page.breakEarliestHours(), latestEndHours: page.breakLatestEndHours(), minShiftHours: page.breakMinShiftHours() };
  for (const minutes of [15, 30, 45, 90]) {
    let state = Object.assign({}, pauseOf(flexible), { minutes: minutes });
    for (const part of ['earliestHours', 'latestEndHours', 'minShiftHours', 'latestEndHours', 'earliestHours']) {
      for (const option of lists[part]) {
        const sought = page.seekBreakHours(state, part, option.value);
        const config = changed(flexible, (draft) => { draft.resources.break = sought.held; });
        same(plain(page.breakProblems(config)), [], minutes + ' min, ' + part + ' ' + option.value + ': ' + JSON.stringify(sought.held));
        if (option.value % 3 === 0) state = sought.held;
      }
    }
  }
  // setBreakHours writes what the pick and its moves give, and answers what moved.
  let answered = null;
  same(pauseOf(changed(flexible, (config) => { answered = page.setBreakHours(config, 'latestEndHours', 7.5); })), { kind: 'floating', earliestHours: 3, latestEndHours: 7.5, minShiftHours: 7.5, minutes: 30 });
  same(plain(answered), [{ part: 'minShiftHours', hours: 7.5 }]);
  // The line right after a move, in every language: which fields Chrona moved and to what.
  same(page.breakMovedText([{ part: 'latestEndHours', hours: 12.5 }, { part: 'minShiftHours', hours: 12.5 }], w), 'Chrona changed Latest end (12.5 h) and Only on shifts over (12.5 h) to fit.');
  same(page.breakMovedText([{ part: 'earliestHours', hours: 1.5 }], w), 'Chrona changed Earliest start (1.5 h) to fit.');
  same(page.breakMovedText([], w), '');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const said = page.breakMovedText([{ part: 'earliestHours', hours: 0 }, { part: 'latestEndHours', hours: 0.5 }, { part: 'minShiftHours', hours: 0.5 }], words);
    assert.ok(said.includes(words.avBreakEarliest) && said.includes(words.avBreakMinShift) && !/\{\w+\}/.test(said) && (lang === 'en' || words.avBreakMoved !== w.avBreakMoved), lang + ': ' + said);
    // One form for a moved field in every language: the field, then its value in brackets (Matt 2026-11-25).
    same(words.avBreakMovedItem, '{field} ({hours})');
  }

  // Switching keeps the length, and nothing else goes across: a clock time and hours into a shift are other values. The
  // kind picked takes back its values as the builder last left them on this visit, else its starting values; the stored
  // break holds only the picked kind's members.
  same(pauseOf(changed(lunch, (config) => page.setBreakKind(config, 'floating'))), { kind: 'floating', earliestHours: 3, latestEndHours: 5, minShiftHours: 6, minutes: 45 });
  same(pauseOf(changed(moved, (config) => page.setBreakKind(config, 'fixed'))), { kind: 'fixed', start: '12:00', minutes: 45 });
  same(pauseOf(changed(moved, (config) => page.setBreakKind(config, 'fixed', pauseOf(lunch)))), { kind: 'fixed', start: '11:30', minutes: 45 });
  same(pauseOf(changed(lunch, (config) => page.setBreakKind(config, 'floating', pauseOf(moved)))), { kind: 'floating', earliestHours: 2.5, latestEndHours: 4.5, minShiftHours: 6, minutes: 45 });
  // A kept break of the other kind is not used, and a kept break that somehow holds the other kind's members loses them.
  same(pauseOf(changed(lunch, (config) => page.setBreakKind(config, 'floating', pauseOf(fixed)))), { kind: 'floating', earliestHours: 3, latestEndHours: 5, minShiftHours: 6, minutes: 45 });
  same(pauseOf(changed(moved, (config) => page.setBreakKind(config, 'fixed', { kind: 'fixed', start: '13:00', earliestHours: 1, minutes: 20 }))), { kind: 'fixed', start: '13:00', minutes: 45 });
  // A break left with its length cleared keeps none in the other kind: nothing is filled in.
  const cleared = changed(flexible, (config) => page.setBreakMinutes(config, ''));
  same(pauseOf(cleared), { kind: 'floating', earliestHours: 3, latestEndHours: 5, minShiftHours: 6 });
  same(pauseOf(changed(cleared, (config) => page.setBreakKind(config, 'fixed'))), { kind: 'fixed', start: '12:00' });
  const fixedCleared = changed(fixed, (config) => page.setBreakMinutes(config, ''));
  same(pauseOf(fixedCleared), { kind: 'fixed', start: '12:00' });
  same(pauseOf(changed(fixedCleared, (config) => page.setBreakKind(config, 'floating'))), { kind: 'floating', earliestHours: 3, latestEndHours: 5, minShiftHours: 6 });
  // The break's switch: off, the draft holds no break; on again, a fixed break of 30 minutes from 12:00.
  assert.equal(pauseOf(changed(moved, (config) => page.setBreakOn(config, false))), undefined);
  same(pauseOf(changed(changed(moved, (config) => page.setBreakOn(config, false)), (config) => page.setBreakOn(config, true))), { kind: 'fixed', start: '12:00', minutes: 30 });
  // Changing the hours never changes the break.
  same(pauseOf(changed(flexible, (config) => page.setHoursTime(config, 'start', '13:00'))), pauseOf(flexible));
  same(pauseOf(changed(lunch, (config) => page.setHoursTime(config, 'end', '12:00'))), pauseOf(lunch));

  // Break length: digits only, at most four; anything else is refused as it is typed, and a fifth digit leaves the box as it was.
  assert.equal(page.BREAK_DIGITS, 4);
  same(page.typedBreakLength('45', '4'), { digits: '45', refused: false });
  same(page.typedBreakLength('4a', '4'), { digits: '4', refused: true });
  same(page.typedBreakLength('1.5', '1'), { digits: '15', refused: true });
  same(page.typedBreakLength('-3', ''), { digits: '3', refused: true });
  same(page.typedBreakLength('14400', '1440'), { digits: '1440', refused: true });
  same(page.typedBreakLength('', '3'), { digits: '', refused: false });
  assert.equal(page.breakLengthText(pauseOf(flexible)), '30');
  assert.equal(page.breakLengthText(pauseOf(cleared)), '');
  assert.equal(page.breakLengthText(pauseOf(fixed)), '30');
  same(pauseOf(changed(flexible, (config) => page.setBreakMinutes(config, '007'))).minutes, 7);
  same(pauseOf(changed(fixed, (config) => page.setBreakMinutes(config, '20'))), { kind: 'fixed', start: '12:00', minutes: 20 }, 'a fixed break takes its length in the same box');
  same(changed(started, (config) => page.setBreakMinutes(config, '20')), started, 'no break: no length');

  // A flexible break's three lists offer their whole range, whatever the other fields hold: nothing is left out.
  const listed = (options) => plain(page.listedTimes(options).map((one) => one.value));
  const steps = (from, to) => plain(page.halfHourSteps(from, to));
  same(page.halfHourSteps(0, 2), [0, 0.5, 1, 1.5, 2]);
  same(page.halfHourSteps(0.5, 24).length, 48);
  same(listed(page.breakEarliestHours()), steps(0, 12));
  same(listed(page.breakEarliestHours(3)), steps(0, 12));
  same(listed(page.breakEarliestHours(15.5)), steps(0, 12).concat([15.5]), 'a stored value past 12 is listed with them');
  same(listed(page.breakLatestEndHours()), steps(0, 24));
  same(listed(page.breakMinShiftHours()), steps(0, 24));
  for (const list of [page.breakEarliestHours(), page.breakLatestEndHours(), page.breakMinShiftHours()]) assert.equal(page.timesLeftOut(list), false);
  // A value as its list and its box show it, with the language's decimal mark.
  same([page.breakHoursText(3, w), page.breakHoursText(1.5, w), page.breakHoursText(1.5, page.WORDS.de), page.hoursNumber(undefined, w)], ['3 h', '1.5 h', '1,5 Std.', '?']);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const said = page.breakHoursText(4.5, words);
    assert.ok(said.includes('4' + words.avDecimalMark + '5') && !/\{\w+\}/.test(said), lang + ': ' + said);
    assert.ok(words.avDecimalMark === '.' || words.avDecimalMark === ',', lang);
  }
  // Break starts for a fixed break: inside the hours; a time whose break would end after the hours is left out.
  const starts = plain(page.breakStartTimes('08:00', '17:00').map((one) => one.value));
  same(listed(page.fixedBreakStartTimes('08:00', '17:00', 45)), starts.filter((time) => time !== '16:30'));
  same(listed(page.fixedBreakStartTimes('08:00', '17:00', 30)), starts, 'a break that ends with the hours fits');
  same(listed(page.fixedBreakStartTimes('08:00', '17:00', 90)), starts.filter((time) => time < '16:00'));
  same(listed(page.fixedBreakStartTimes('08:00', '17:00', undefined)), starts, 'with no length every time is listed');
  same(listed(page.fixedBreakStartTimes('08:00', '17:00', 0)), starts, 'a length below 1 is no length');
  // The line under a shortened list, in every language: only a fixed break's start has one; the per-time notes are gone.
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const key of ['avBreakLeftOut']) assert.ok(words[key] && !/\{\w+\}/.test(words[key]) && (lang === 'en' || words[key] !== w[key]), lang + ' ' + key);
    for (const key of ['avBreakTooLate', 'avBreakTooEarly', 'avBreakAfterLatest', 'avBeforeStart', 'avBreakHoursLeftOut', 'avEndLeftOut']) assert.equal(words[key], undefined, lang + ' ' + key);
  }
  same(w.avBreakLeftOut, 'Times that leave no room for the break aren’t listed.');
  // Each choice's own words, in every language: the fields' labels and what each ⓘ says.
  for (const key of ['avBreakStartInfo', 'avBreakFixedLengthInfo', 'avBreakEnds', 'avPreviewFixedBreak', 'avBreakEarliest', 'avBreakEarliestInfo', 'avBreakLatest', 'avBreakLatestInfo', 'avBreakMinShift', 'avBreakMinShiftInfo', 'avBreakTypeInfo', 'avBreakInfo', 'avBreakLengthInfo']) {
    for (const [lang, words] of Object.entries(page.WORDS)) assert.ok(words[key] && (lang === 'en' || words[key] !== w[key]), lang + ' ' + key);
  }
  same([w.avBreakEarliest, w.avBreakLatest, w.avBreakMinShift], ['Earliest start', 'Latest end', 'Only on shifts over']);
  // The ⓘ texts say what each does: hours into each shift, the shortest shift, and that shifts from the tables get it too.
  assert.match(w.avBreakEarliestInfo, /hours into each shift/);
  assert.match(w.avBreakLatestInfo, /hours into each shift/);
  assert.match(w.avBreakMinShiftInfo, /^Shifts this long or shorter get no break\..*your tables.*latest end/);
  assert.match(w.avBreakTypeInfo, /Shifts from your tables get it too, and short shifts get none/);
  // The Fixed choice has no end to pick, and Flexible no clock times: their pickers' words are gone.
  for (const key of ['avBreakEnd', 'avBreakEndInfo', 'avBreakAfterEnd', 'avpBreakEndNotSet', 'avpBreakEndsBefore']) {
    for (const [lang, words] of Object.entries(page.WORDS)) assert.equal(words[key], undefined, lang + ' ' + key);
  }

  // What is wrong, at once: the server's codes, places, kinds and order (AdapterAvailability.Hours).
  const floating = (minutes, earliestHours, latestEndHours, minShiftHours) => Object.fromEntries(Object.entries({ kind: 'floating', minutes, earliestHours, latestEndHours, minShiftHours }).filter(([, value]) => value !== undefined));
  const wrong = (held, more = {}) => page.breakProblems({ resources: { usualHours: { on: true, days: ['monday'], start: '08:00', end: '17:00', ...more }, break: held } }).map((one) => [one.code, one.place, one.kind, (one.parameters || []).map((parameter) => parameter.name + '=' + parameter.value).join(' ')]);
  const at = (part) => '/resources/break' + part;
  same(wrong(floating(30, 3, 5, 6)), []);
  same(wrong(floating(30, 0, 0.5, 0.5)), [], 'the window from the shift’s start, as short as the break');
  same(wrong(floating(120, 3, 5, 5)), [], 'a break as long as its window, a shortest shift as long as the latest end');
  same(wrong(floating(30, 10, 12, 12)), [], 'the working hours do not hold a floating break: it is set from each shift’s start');
  same(wrong({ kind: 'fixed', start: '12:00', minutes: 30 }), []);
  same(wrong({ kind: 'fixed', start: '11:30', minutes: 45 }), [], 'an end off the half-hour is fine');
  same(wrong({ kind: 'fixed', start: '16:30', minutes: 30 }), [], 'a break that ends with the hours fits');
  same(wrong(floating()), [
    ['break_length_not_set', at('/minutes'), 'toSet', ''],
    ['break_earliest_not_set', at('/earliestHours'), 'toSet', ''],
    ['break_latest_end_not_set', at('/latestEndHours'), 'toSet', ''],
    ['break_min_shift_not_set', at('/minShiftHours'), 'toSet', ''],
  ]);
  same(wrong(floating(undefined, 3, 5, 6)), [['break_length_not_set', at('/minutes'), 'toSet', '']]);
  same(wrong(floating(0, 3, 5, 6)), [['break_length_not_whole', at('/minutes'), 'toFix', 'minutes=0']]);
  same(wrong(floating(7.5, 3, 5, 6)), [['break_length_not_whole', at('/minutes'), 'toFix', 'minutes=7.5']]);
  same(wrong(floating(30, 3.25, 5, 6)), [['break_hours_not_half_hour', at('/earliestHours'), 'toFix', 'hours=3.25']]);
  same(wrong(floating(30, -0.5, 5, 6)), [['break_hours_not_half_hour', at('/earliestHours'), 'toFix', 'hours=-0.5']]);
  same(wrong(floating(30, 3, 5, 24.5)), [['break_hours_not_half_hour', at('/minShiftHours'), 'toFix', 'hours=24.5']]);
  same(wrong(floating(30, 5, 5, 6)), [['break_ends_before_start', at('/latestEndHours'), 'toFix', '']]);
  same(wrong(floating(30, 5, 3, 6)), [['break_ends_before_start', at('/latestEndHours'), 'toFix', '']]);
  same(wrong(floating(150, 3, 5, 6)), [['break_longer_than_window', at('/minutes'), 'toFix', 'minutes=150 most=120']]);
  same(wrong(floating(30, 3, 5.5, 5)), [['break_min_shift_before_latest_end', at('/minShiftHours'), 'toFix', 'latest=5.5']]);
  same(wrong({ kind: 'fixed', minutes: 30 }), [['break_start_not_set', at('/start'), 'toSet', '']]);
  same(wrong({ kind: 'fixed' }), [['break_length_not_set', at('/minutes'), 'toSet', ''], ['break_start_not_set', at('/start'), 'toSet', '']]);
  same(wrong({ kind: 'fixed', start: '12:00' }), [['break_length_not_set', at('/minutes'), 'toSet', '']]);
  same(wrong({ kind: 'fixed', start: '12:00', minutes: 0 }), [['break_length_not_whole', at('/minutes'), 'toFix', 'minutes=0']]);
  same(wrong({ kind: 'fixed', start: '16:30', minutes: 45 }), [['break_outside_hours', at(''), 'toFix', 'most=30']], 'its end past the hours: the most that fits');
  same(wrong({ kind: 'fixed', start: '17:00', minutes: 30 }), [['break_outside_hours', at(''), 'toFix', '']], 'a start at the end of the hours');
  same(wrong({ kind: 'fixed', start: '12:00', minutes: 30 }, { start: '13:00' }), [['break_outside_hours', at(''), 'toFix', '']]);
  // The break is a block of its own (the lead's call, 2026-11-23): with usual hours off it is still read; a fixed break is
  // then a clock time of any shift, held only by the day's end.
  same(page.breakProblems({ resources: { usualHours: { on: false }, break: { kind: 'floating' } } }).map((one) => one.code), ['break_length_not_set', 'break_earliest_not_set', 'break_latest_end_not_set', 'break_min_shift_not_set']);
  same(page.breakProblems({ resources: { usualHours: { on: false }, break: { kind: 'fixed', start: '19:00', minutes: 30 } } }), []);
  same(page.breakProblems({ resources: { break: { kind: 'fixed', start: '23:30', minutes: 45 } } }).map((one) => one.code + ' ' + one.parameters.map((parameter) => parameter.name + '=' + parameter.value).join(' ')), ['break_outside_hours most=30']);
  same(page.breakProblems({ resources: { usualHours: { on: true, start: '08:00', end: '17:00' } } }), []);
  same(page.breakProblems({}), []);
  // The codes the page decides at once are the ones its rule gives: an older answer of the server cannot say them again,
  // and a code only the server gives (a time off the half-hour) is not among them.
  const given = new Set();
  for (const held of [floating(), floating(0, 3, 5, 6), floating(30, 3.25, 5, 6), floating(30, 5, 5, 6), floating(150, 3, 5, 6), floating(30, 3, 5.5, 5), { kind: 'fixed' }, { kind: 'fixed', start: '17:00', minutes: 30 }]) {
    for (const one of page.breakProblems({ resources: { usualHours: { on: true, days: ['monday'], start: '08:00', end: '17:00' }, break: held } })) given.add(one.code);
  }
  same([...given].sort(), [...page.BREAK_LIVE_CODES].sort());
  assert.ok(!page.BREAK_LIVE_CODES.includes('time_not_on_half_hour'));

  // Each problem's sentence, in every language, from its code and the server's parameters.
  const text = (one, words = w) => page.availabilityProblemText(one, '', 'technicians', words);
  const live = (held) => page.breakProblems({ resources: { usualHours: { on: true, days: ['monday'], start: '08:00', end: '17:00' }, break: held } });
  const sentences = [
    [live(floating(undefined, 3, 5, 6))[0], 'Enter how long the break lasts.'],
    [live(floating(0, 3, 5, 6))[0], 'Enter the break’s length in whole minutes, 1 or more.'],
    [live(floating(150, 3, 5, 6))[0], 'Shorten the break to 120 min or less, or widen its times.'],
    [live(floating(30))[0], 'Pick how many hours into the shift the break can start.'],
    [live(floating(30))[1], 'Pick how many hours into the shift the break must be over.'],
    [live(floating(30))[2], 'Pick the shortest shift that gets a break.'],
    [live(floating(30, 3.25, 5, 6))[0], 'Pick hours in half-hour steps, from 0 to 24.'],
    [live(floating(30, 5, 3, 6))[0], 'The latest end must be after the earliest start.'],
    [live(floating(30, 3, 5.5, 5))[0], 'Pick 5.5 h or more: a shorter shift ends before the break’s latest end.'],
    [live({ kind: 'fixed', minutes: 30 })[0], 'Pick when the break starts.'],
    [live({ kind: 'fixed', start: '12:00' })[0], 'Enter how long the break lasts.'],
    [live({ kind: 'fixed', start: '16:30', minutes: 45 })[0], 'Shorten the break to 30 min or less, or start it earlier.'],
    [live({ kind: 'fixed', start: '07:00', minutes: 30 })[0], 'The break must be inside the working hours.'],
    // The server's own problems read the same.
    [problemAt('break_earliest_not_set', at('/earliestHours')), 'Pick how many hours into the shift the break can start.'],
    [problemAt('break_min_shift_before_latest_end', at('/minShiftHours'), 'toFix', { latest: '7' }), 'Pick 7 h or more: a shorter shift ends before the break’s latest end.'],
    [problemAt('break_length_not_whole', at('/minutes'), 'toFix', { minutes: '0' }), 'Enter the break’s length in whole minutes, 1 or more.'],
    [problemAt('break_longer_than_window', at('/minutes'), 'toFix', { minutes: '150', most: '90' }), 'Shorten the break to 90 min or less, or widen its times.'],
  ];
  for (const [one, expected] of sentences) assert.equal(text(one), expected, one.code + ' at ' + one.place);
  // Without the value it names, the problem shows the server's own sentence; nothing is made up.
  assert.equal(text(problemAt('break_longer_than_window', at('/minutes'), 'toFix', { minutes: '150' })), 'The server’s English sentence.');
  assert.equal(text(problemAt('break_min_shift_before_latest_end', at('/minShiftHours'), 'toFix')), 'The server’s English sentence.');
  assert.equal(text(problemAt('break_min_shift_before_latest_end', at('/minShiftHours'), 'toFix', { latest: '5.5' }), page.WORDS.de), 'Wählen Sie 5,5 Std. oder mehr: Eine kürzere Schicht endet vor dem spätesten Ende der Pause.');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    if (lang === 'en') continue;
    const said = sentences.map(([one]) => text(one, words));
    for (const [index, [one, expected]] of sentences.entries()) {
      assert.ok(said[index] && said[index] !== 'The server’s English sentence.' && said[index] !== expected && !/\{\w+\}/.test(said[index]), lang + ' ' + one.code + ': ' + said[index]);
    }
    // A floating break's earliest start is another sentence than a fixed break's start.
    assert.notEqual(said[3], said[9], lang);
    assert.ok(said[8].includes('5' + words.avDecimalMark + '5'), lang + ': ' + said[8]);
  }
  for (const code of ['break_earliest_not_set', 'break_latest_end_not_set', 'break_min_shift_not_set', 'break_hours_not_half_hour', 'break_min_shift_before_latest_end']) assert.ok(page.availabilityCodeKnown(code), code);
  for (const code of ['break_end_not_set']) assert.equal(page.availabilityCodeKnown(code), false, code + ' is gone');

  // Save draft is off while a field of the break is empty or wrong, and the footer names the field and goes to it.
  const atWrong = (config) => page.breakWrong(config, w);
  assert.equal(atWrong(started), null);
  assert.equal(atWrong(fixed), null);
  assert.equal(atWrong(flexible), null);
  same(atWrong(cleared), { label: 'Break length', focus: 'av-break-minutes' });
  same(atWrong(changed(flexible, (config) => page.setBreakMinutes(config, '0'))), { label: 'Break length', focus: 'av-break-minutes' });
  same(atWrong(changed(flexible, (config) => page.setBreakMinutes(config, '150'))), { label: 'Break length', focus: 'av-break-minutes' });
  same(atWrong(changed(flexible, (config) => { config.resources.break.earliestHours = 5; })), { label: 'Latest end', focus: 'av-break-latestEndHours' });
  assert.equal(atWrong(changed(flexible, (config) => page.setBreakHours(config, 'earliestHours', 5))), null, 'a pick moves what it contradicts');
  same(atWrong(changed(flexible, (config) => { delete config.resources.break.earliestHours; })), { label: 'Earliest start', focus: 'av-break-earliestHours' });
  same(atWrong(changed(flexible, (config) => { config.resources.break.minShiftHours = 4; })), { label: 'Only on shifts over', focus: 'av-break-minShiftHours' });
  same(atWrong(changed(fixed, (config) => page.setBreakMinutes(config, ''))), { label: 'Break length', focus: 'av-break-minutes' });
  same(atWrong(changed(fixed, (config) => { page.setBreakTime(config, '16:30'); page.setBreakMinutes(config, '45'); })), { label: 'Break length', focus: 'av-break-minutes' }, 'an end past the hours is the length’s to fix');
  same(atWrong(changed(fixed, (config) => page.setBreakTime(config, '07:00'))), { label: 'Break starts', focus: 'av-break-start' });
  same(atWrong(changed(fixed, (config) => { delete config.resources.break.start; })), { label: 'Break starts', focus: 'av-break-start' });
  same(atWrong(changed(fixed, (config) => page.setHoursTime(config, 'start', '13:00'))), { label: 'Break starts', focus: 'av-break-start' });
  assert.equal(atWrong(changed(flexible, (config) => page.setHoursTime(config, 'start', '13:00'))), null, 'the hours do not hold a floating break');
  same(atWrong(changed(cleared, (config) => page.setHoursOn(config, false))), { label: 'Break length', focus: 'av-break-minutes' }, 'with usual hours off the break is still read');
  const withHours = (from) => page.edited(firstDraft(), (config) => { config.mode = from.mode; config.resources = plain(from.resources); });
  const dirty = withHours(cleared);
  const stopped = footer('resources', dirty, DONE, { wrong: { label: atWrong(cleared).label } });
  same([stopped.save.enabled, stopped.status.text, stopped.status.tone, stopped.link, stopped.save.describedBy], [false, 'Fix Break length to save.', 'bad', 'goToIt', 'save-why']);
  assert.equal(footer('resources', withHours(flexible), DONE).save.enabled, true);
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const named = page.breakWrong(cleared, words).label;
    assert.equal(named, words.avBreakLength, lang);
    assert.ok(plain(page.footerOf('resources', dirty, DONE, true, { label: named }, false, labels, words, null, false, false)).status.text.includes(named), lang);
    assert.equal(page.breakFieldLabel(problemAt('break_min_shift_not_set', at('/minShiftHours')), words), words.avBreakMinShift, lang);
  }

  // The line under the fields says what the choice means for the plan, with the values in the boxes.
  assert.equal(page.breakLine(pauseOf(fixed), w), 'Auto Schedule keeps 12:00 to 12:30 free of work in every shift.');
  // Fixed: the line follows the start and the length as they are typed, to the worked-out end.
  assert.equal(page.breakLine(pauseOf(lunch), w), 'Auto Schedule keeps 11:30 to 12:15 free of work in every shift.');
  assert.equal(page.breakLine({ kind: 'fixed', start: '11:30', minutes: 4 }, w), 'Auto Schedule keeps 11:30 to 11:34 free of work in every shift.');
  assert.equal(page.breakLine({ kind: 'fixed', start: '11:30', minutes: 45 }, page.WORDS.de), 'Die automatische Planung hält in jeder Schicht 11:30 bis 12:15 arbeitsfrei.');
  assert.equal(page.breakLine(pauseOf(fixedCleared), w), '', 'no line while the length is missing');
  // Flexible: as the ruling says it (Matt 2026-11-23: "a 30 min break, between 3 and 5 hours into the shift").
  assert.equal(page.breakLine(pauseOf(flexible), w), 'Auto Schedule fits a 30 min break between 3 and 5 hours into each shift over 6 hours.');
  assert.equal(page.breakLine(pauseOf(moved), w), 'Auto Schedule fits a 45 min break between 2.5 and 4.5 hours into each shift over 6 hours.');
  assert.equal(page.breakLine(pauseOf(cleared), w), '', 'no line while the length is missing');
  assert.equal(page.breakLine(floating(30, 3, undefined, 6), w), '', 'no line while an hours value is missing');
  assert.equal(page.breakLine(null, w), '');
  assert.equal(page.breakLine(pauseOf(flexible), page.WORDS.de), 'Die automatische Planung legt eine Pause von 30 min zwischen 3 und 5 Stunden nach Beginn jeder Schicht über 6 Stunden.');
  assert.equal(page.breakLine(pauseOf(moved), page.WORDS.fr), 'La planification automatique place une pause de 45 min entre 2,5 et 4,5 heures après le début de chaque poste de plus de 6 heures.');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const held of [pauseOf(fixed), pauseOf(lunch)]) {
      const line = page.breakLine(held, words);
      assert.ok(line && !/\{\w+\}/.test(line) && line.includes(held.start) && line.includes(page.fixedBreakEnd(held)), lang + ': ' + line);
    }
    const line = page.breakLine(pauseOf(moved), words);
    assert.ok(line && !/\{\w+\}/.test(line) && line.includes('45 min') && line.includes('2' + words.avDecimalMark + '5') && line.includes('4' + words.avDecimalMark + '5') && line.includes(' 6 '), lang + ': ' + line);
    assert.ok(lang === 'en' || line !== page.breakLine(pauseOf(moved), w), lang);
  }

  // The rail and Review's changed setting: the usual hours in one line, with the break as it is.
  const sum = (config, words = w, locale = 'en-GB') => page.availabilitySummary(config, locale, words);
  same(sum(flexible), ['Mon–Fri 08:00-17:00', 'break 30 min, 3-5 h in, shifts over 6 h']);
  same(sum(cleared), ['Mon–Fri 08:00-17:00', 'break ?, 3-5 h in, shifts over 6 h']);
  same(sum(moved, page.WORDS.de, 'de-DE'), ['Mo–Fr 08:00-17:00', 'Pause 45 min, nach 2,5-4,5 Std., Schichten über 6 Std.']);
  assert.equal(page.saidText({ kind: 'break', break: pauseOf(fixed) }, true, 'en-GB', w), 'break 12:00-12:30');
  same(sum(lunch), ['Mon–Fri 08:00-17:00', 'break 11:30-12:15']);
  same(sum(fixedCleared), ['Mon–Fri 08:00-17:00', 'break 12:00-?']);
  assert.equal(page.saidText({ kind: 'break', break: pauseOf(flexible) }, true, 'en-GB', w), 'break 30 min, 3-5 h in, shifts over 6 h');
  for (const [lang, words] of Object.entries(page.WORDS)) assert.ok(!/\{\w+\}/.test(page.breakText(pauseOf(moved), words)) && page.breakText(pauseOf(moved), words).includes('45 min'), lang);

  // The preview: a stretch's floating break is a line of its own on the day its window starts, absolute, from that
  // day's stretch; a short stretch says nothing of a break, and no day says it has no room.
  const fits = { kind: 'break', start: '11:00', end: '13:00', minutes: 30, sentence: 'Break: 30 min between 11:00 and 13:00' };
  same(page.BREAK_REASONS, ['break', 'noBreakRoom', 'noBreakShort', 'fixedBreak']);
  for (const kind of page.BREAK_REASONS) assert.ok(page.DAY_REASONS.includes(kind), kind);
  // A shift whose Not available time leaves the window no room, and a shift too short for a break (the lead's calls, 2026-11-23).
  const noRoom = { kind: 'noBreakRoom', start: '11:00', end: '13:00', minutes: 30, sentence: 'No break: Not available time fills its window' };
  const short = { kind: 'noBreakShort', hours: 6, sentence: 'No break: shift of 6 h or shorter' };
  assert.equal(page.dayReasonText(noRoom, 'en-GB', w), 'No break: Not available time fills its window');
  assert.equal(page.dayReasonText(short, 'en-GB', w), 'No break: shift of 6 h or shorter');
  assert.equal(page.dayReasonText({ ...short, hours: 7.5 }, 'de-DE', page.WORDS.de), 'Keine Pause: Schicht von 7,5 Std. oder kürzer');
  assert.equal(page.dayReasonText({ kind: 'noBreakShort', sentence: 'The server’s sentence.' }, 'en-GB', w), 'The server’s sentence.');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const one of [noRoom, short]) {
      const said = page.dayReasonText(one, 'en-GB', words);
      assert.ok(said && !/\{\w+\}/.test(said) && (lang === 'en' || said !== one.sentence), lang + ': ' + said);
    }
  }
  assert.equal(page.dayReasonText(fits, 'en-GB', w), 'Break: 30 min between 11:00 and 13:00');
  assert.equal(page.dayReasonText(fits, 'de-DE', page.WORDS.de), 'Pause: 30 min zwischen 11:00 und 13:00');
  assert.equal(page.dayReasonText({ kind: 'break', start: '23:00', end: '01:00', minutes: 30, sentence: 'x' }, 'en-GB', w), 'Break: 30 min between 23:00 and 01:00', 'a night’s window over midnight');
  assert.equal(page.dayReasonText({ kind: 'break', sentence: 'The server’s sentence.' }, 'en-GB', w), 'The server’s sentence.', 'a break reason without its values shows the server’s sentence');
  // A fixed break's day: from its start to its worked-out end, in the page's clock (the server's AdapterAvailabilityCheck.OfFixedBreak).
  const fixedDay = { kind: 'fixedBreak', start: '11:30', end: '12:15', sentence: 'Break: 11:30 to 12:15' };
  assert.equal(page.dayReasonText(fixedDay, 'en-GB', w), 'Break: 11:30 to 12:15');
  assert.equal(page.dayReasonText(fixedDay, 'de-DE', page.WORDS.de), 'Pause: 11:30 bis 12:15');
  assert.equal(page.dayReasonText({ kind: 'fixedBreak', sentence: 'The server’s sentence.' }, 'en-GB', w), 'The server’s sentence.');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const said = page.dayReasonText(fixedDay, 'en-GB', words);
    assert.ok(said.includes('11:30') && said.includes('12:15') && !/\{\w+\}/.test(said) && (lang === 'en' || said !== fixedDay.sentence), lang + ': ' + said);
    const floatingSaid = page.dayReasonText(fits, 'en-GB', words);
    assert.ok(floatingSaid.includes('11:00') && floatingSaid.includes('13:00') && !/\{\w+\}/.test(floatingSaid) && (lang === 'en' || floatingSaid !== fits.sentence), lang + ': ' + floatingSaid);
  }
  // The check's answer with two floating breaks on a day (a split shift) is read; a reason kind the page does not know is a failed check.
  const day = (reasons) => ({ date: '2026-11-16', result: 'available', available: [{ start: '08:00', end: '17:00' }], reasons });
  const answerWith = (reasons) => page.availabilityAnswerOf({
    sequence: 1, scope: { section: 'resources.availability' }, status: { canActivate: false, toSet: 0, toFix: 0 }, setupProblems: [], recordProblems: [], defaultsUsed: [], warnings: [],
    availability: { from: '2026-11-16', days: 5, usualHours: 'used', sources: [] },
    samples: { availability: { record: { id: 'a', name: 'Ana' }, found: [{ id: 'a', name: 'Ana' }], values: [], availability: [day(reasons), day([]), day([]), day([]), day([])], timeZone: 'Europe/Berlin' } },
  });
  same(answerWith([{ kind: 'usualHours', sentence: 'Usual hours' }, fits, { ...fits, start: '16:00', end: '18:00' }]).days[0].reasons.map((one) => one.kind), ['usualHours', 'break', 'break']);
  same(answerWith([{ kind: 'usualHours', sentence: 'Usual hours' }, fixedDay]).days[0].reasons.map((one) => one.kind), ['usualHours', 'fixedBreak']);
  same(answerWith([{ kind: 'usualHours', sentence: 'Usual hours' }, { kind: 'noBreakRoom', start: '11:00', end: '13:00', minutes: 30, sentence: 'x' }, { kind: 'noBreakShort', hours: 6, sentence: 'x' }]).days[0].reasons.map((one) => one.kind), ['usualHours', 'noBreakRoom', 'noBreakShort']);

  // The 12-hour clock writes the break's times as every other time of the page; hours into a shift stay hours.
  page.PAGE_CLOCK.now = { format: '12', text: (h, m) => String(h % 12 === 0 ? 12 : h % 12) + (m ? ':' + String(m).padStart(2, '0') : '') + (h < 12 ? 'am' : 'pm') };
  try {
    assert.equal(page.breakLine(pauseOf(moved), w), 'Auto Schedule fits a 45 min break between 2.5 and 4.5 hours into each shift over 6 hours.');
    assert.equal(page.dayReasonText(fits, 'en-GB', w), 'Break: 30 min between 11am and 1pm');
    assert.equal(page.fixedBreakEndText(pauseOf(lunch), w), 'Ends 12:15pm');
    assert.equal(page.breakLine(pauseOf(lunch), w), 'Auto Schedule keeps 11:30am to 12:15pm free of work in every shift.');
  } finally {
    page.PAGE_CLOCK.now = twentyFour;
  }
});

test('Availability: every code its check gives is worded from its code and parameters, in every language', () => {
  // The codes the Availability sources give: a setup problem, a refused table, a record's problem.
  const codes = new Set();
  for (const file of ['AdapterAvailability.cs', 'AdapterAvailabilityCheck.cs', 'AdapterAvailabilityDays.cs', 'AdapterAvailabilityRows.cs']) {
    const source = readFileSync(new URL('../../../plugins/ChronaCore.Plugins/' + file, import.meta.url), 'utf8');
    for (const found of source.matchAll(/(?:Problem|Fail|Refuse|Time)\((?:check, [^"]*)?"([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
    for (const found of source.matchAll(/(?:Code|refusedCode) = "([a-z]+(?:_[a-z]+)+)"/g)) codes.add(found[1]);
    for (const found of source.matchAll(/Code = "([a-z]+(?:_[a-z]+)+)"|"(usual_hours_\w+|break_\w+|source_\w+|decider_\w+|no_available_source|time_not_on_half_hour)"/g)) codes.add(found[1] || found[2]);
  }
  for (const expected of ['usual_hours_not_stated', 'usual_hours_no_day', 'usual_hours_start_not_set', 'usual_hours_end_not_set', 'time_not_on_half_hour', 'usual_hours_end_before_start', 'break_start_not_set', 'break_ends_before_start', 'break_outside_hours', 'break_earliest_not_set', 'break_latest_end_not_set', 'break_min_shift_not_set', 'break_hours_not_half_hour', 'break_min_shift_before_latest_end', 'no_available_source', 'source_table_not_set', 'source_table_is_work_table', 'source_table_no_dates', 'source_meaning_not_set', 'decider_not_set', 'decider_wrong_type', 'same_column_twice', 'rows_not_one_value', 'related_table_not_found', 'fixed_wrong_type']) assert.ok(codes.has(expected), expected);
  const unknown = [...codes].filter((code) => !page.availabilityCodeKnown(code) && !page.RECORD_WORDS[code] && !page.AVAILABILITY_RECORD_WORDS[code]);
  same(unknown, [], 'every code has the page’s words');
  for (const map of [page.AVAILABILITY_WORDS, page.SOURCE_TABLE_WORDS, page.AVAILABILITY_RECORD_WORDS]) for (const key of Object.values(map)) assert.ok(w[key], key);
  // The record problems of a row, by the codes the brief names.
  for (const code of ['value_empty', 'time_does_not_exist', 'time_occurs_twice', 'no_match', 'time_zone_not_read']) assert.ok(page.RECORD_WORDS[code], code);
  assert.ok(page.AVAILABILITY_RECORD_WORDS.ends_before_start);

  const text = (one, words = w, label = 'Starts') => page.availabilityProblemText(one, label, 'technicians', words);
  const cases = [
    [problemAt('usual_hours_not_stated', '/resources/usualHours/on'), 'Say whether technicians have usual working hours.'],
    [problemAt('usual_hours_no_day', '/resources/usualHours/days', 'toFix'), 'Pick at least one day.'],
    [problemAt('usual_hours_start_not_set', '/resources/usualHours/start'), 'Pick when the working day starts.'],
    [problemAt('usual_hours_end_not_set', '/resources/usualHours/end'), 'Pick when the working day ends.'],
    [problemAt('time_not_on_half_hour', '/resources/usualHours/start', 'toFix', { time: '08:15' }), 'Pick a time on the half-hour.'],
    [problemAt('usual_hours_end_before_start', '/resources/usualHours/end', 'toFix'), 'The end must be after the start.'],
    [problemAt('break_start_not_set', '/resources/break/start'), 'Pick when the break starts.'],
    [problemAt('break_latest_end_not_set', '/resources/break/latestEndHours'), 'Pick how many hours into the shift the break must be over.'],
    [problemAt('break_ends_before_start', '/resources/break/latestEndHours', 'toFix'), 'The latest end must be after the earliest start.'],
    [problemAt('break_min_shift_not_set', '/resources/break/minShiftHours'), 'Pick the shortest shift that gets a break.'],
    [problemAt('break_hours_not_half_hour', '/resources/break/earliestHours', 'toFix', { hours: '3.25' }), 'Pick hours in half-hour steps, from 0 to 24.'],
    [problemAt('break_outside_hours', '/resources/break', 'toFix'), 'The break must be inside the working hours.'],
    [problemAt('no_available_source', '/resources/availability'), 'Add a source whose rows can be Available.'],
    [problemAt('source_table_not_set', '/resources/availability/0/rows', 'toSet', { source: '0' }), 'Pick the related table.'],
    [problemAt('source_table_is_work_table', '/resources/availability/0/rows', 'toFix', { table: 'fsdemo_workorder', tableName: 'Work order', source: '0' }), 'Assigned work already counts as busy time. Pick another table.'],
    [problemAt('source_table_no_dates', '/resources/availability/0/rows', 'toFix', { table: 'fsdemo_customerblock', tableName: 'Customer block', source: '0' }), 'Customer block has no start and end date columns. Pick another table.'],
    [problemAt('related_table_not_found', '/resources/availability/0/rows', 'toFix', { table: 'new_gone' }), 'The table new_gone no longer exists. Pick another table.'],
    [problemAt('related_table_not_linked', '/resources/availability/0/rows', 'toFix', { table: 'fsdemo_timeoff', tableName: 'Time off', lookup: 'new_x', owner: 'fsdemo_technician', ownerName: 'Technician' }), 'Time off is no longer linked to Technician. Pick another table.'],
    [problemAt('column_not_found', '/resources/availability/0/rows', 'toFix', { column: 'fsdemo_technician', table: 'fsdemo_timeoff', tableName: 'Time off' }), 'fsdemo_technician no longer exists on Time off. Pick another table.'],
    [problemAt('field_not_set', '/resources/availability/0/starts', 'toSet', { field: 'starts' }), 'Pick when each row starts.'],
    [problemAt('field_not_set', '/resources/availability/0/ends', 'toSet', { field: 'ends' }), 'Pick when each row ends.'],
    [problemAt('same_column_twice', '/resources/availability/0/ends/path', 'toFix', { column: 'fsdemo_from', other: 'starts' }), 'Starts and Ends can’t be the same column.'],
    [problemAt('end_date_not_stated', '/resources/availability/0/ends/endDateIncluded', 'toSet', { field: 'ends' }), 'Say whether the end date is included.'],
    [problemAt('column_not_found', '/resources/availability/0/starts/path', 'toFix', { column: 'new_gone', table: 'fsdemo_timeoff', tableName: 'Time off' }), 'new_gone no longer exists on Time off. Pick another column.'],
    [problemAt('modifier_setting_missing', '/resources/availability/0/starts/modifiers/1', 'toSet', { modifier: 'shift', setting: 'amount' }), 'Finish step 2 in Modifiers.'],
    [problemAt('wrong_type', '/resources/availability/0/starts', 'toFix', { field: 'starts', gives: 'text', needs: 'dateTime,date' }), 'This gives text. Starts needs a date and time or a date.'],
    [problemAt('source_meaning_not_set', '/resources/availability/0/means'), 'Pick what a row means.'],
    [problemAt('decider_not_set', '/resources/availability/0/decides/column'), 'Pick the column that says whether a row is Available or Not available.'],
    [problemAt('decider_wrong_type', '/resources/availability/0/decides/column', 'toFix', { column: 'fsdemo_start', columnName: 'Start', gives: 'dateTime', needs: 'choice,text,boolean' }), 'Start is a date and time. Pick a choice, text or Yes/No column.'],
    [problemAt('rows_not_one_value', '/resources/availability/0/decides/column', 'toFix'), 'This field reads one value for each record, not the rows of a related table. Pick another column.'],
    [problemAt('match_none', '/resources/availability/0/decides/matches'), 'Add at least one match.'],
    [problemAt('match_to_not_set', '/resources/availability/0/decides/matches', 'toSet', { match: '0', value: '3 Training' }), 'Pick what 3 Training means.'],
    [problemAt('match_other_not_set', '/resources/availability/0/decides/matches'), 'Pick what any other value means.'],
    [problemAt('match_twice', '/resources/availability/0/decides/matches', 'toFix', { match: '1', value: '2 Booked' }), w.msTwice.replace('{value}', '2 Booked')],
  ];
  for (const [one, expected] of cases) assert.equal(text(one), expected, one.code + ' at ' + one.place);
  // A code the page does not know shows the server's sentence; a sentence that lacks a value it names does too.
  assert.equal(text(problemAt('something_new', '/resources/availability/0/means')), 'The server’s English sentence.');
  assert.equal(text(problemAt('source_table_no_dates', '/resources/availability/0/rows', 'toFix')), 'The server’s English sentence.');
  // Every language words each of them; none shows the English sentence.
  for (const [lang, words] of Object.entries(page.WORDS)) {
    if (lang === 'en') continue;
    for (const [one, expected] of cases) {
      const said = text(one, words, words.avStarts);
      assert.ok(said && said !== 'The server’s English sentence.', lang + ' ' + one.code);
      assert.ok(!/\{\w+\}/.test(said), lang + ' ' + one.code + ': ' + said);
      if (!/^[\w ]*$/.test(expected) && one.code !== 'match_twice') assert.notEqual(said, expected, lang + ' ' + one.code + ' is worded in its language');
    }
  }

  // A resource's problem with its availability, as a short phrase.
  const cause = (code, place, parameters) => page.availabilityRecordText({ code, place, sentence: 'The server’s English sentence.', ...(parameters ? { parameters: Object.entries(parameters).map(([name, value]) => ({ name, value })) } : {}) }, 'en-GB', w);
  assert.equal(cause('value_empty', '/resources/availability/1/starts'), 'A row has no start');
  assert.equal(cause('value_empty', '/resources/availability/1/ends'), 'A row has no end');
  assert.equal(cause('value_empty', '/resources/availability/1/decides/column', { column: 'fsdemo_type', columnName: 'Type', source: '1' }), 'Type is empty in a row');
  assert.equal(cause('ends_before_start', '/resources/availability/1/ends', { other: 'starts' }), 'A row ends at or before its start');
  assert.equal(cause('no_match', '/resources/availability/1/decides/matches', { value: '3 Training', source: '1' }), w.rpNoMatch.replace('{value}', '3 Training'));
  assert.equal(cause('no_match', '/resources/availability/1/decides/matches', { source: '1' }), w.rpNoMatchOther);
  assert.equal(cause('time_occurs_twice', '/resources/usualHours/end', { setting: 'end', time: '02:30', date: '2026-10-25' }), 'The clocks show 02:30 twice on 25 Oct 2026');
  assert.equal(cause('time_does_not_exist', '/resources/availability/0/starts'), w.rpTimeSkipped);
  assert.equal(cause('not_a_number', '/resources/availability/0/starts/modifiers/0'), w.rpNotNumber);
  // Review names a resource's availability by its section.
  assert.equal(page.causeText({ code: 'value_empty', field: 'availability', place: '/resources/availability/1/ends', sentence: 'x' }, REVIEW_NAMES, w, 'en-GB'), 'Availability: A row has no end');
  assert.equal(page.setupProblemText(problemAt('usual_hours_no_day', '/resources/usualHours/days', 'toFix'), REVIEW_NAMES, w), 'Pick at least one day.');
  assert.equal(page.setupProblemText(problemAt('field_not_set', '/resources/availability/0/ends'), REVIEW_NAMES, w), 'Pick when each row ends.');

  // "Add a match": a value with no match names its modifier by its place; a Time zone value that names no zone names it in `match`, when the field has Match values.
  same(page.matchFixOf({ place: '/work/fields/duration/modifiers/2', fixes: ['addMatch', 'fillAtRecord'], unmatched: { type: 'text', value: 'x' } }), { step: 2, from: { type: 'text', value: 'x' } });
  same(page.matchFixOf({ place: '/resources/fields/timeZone', fixes: ['addMatch', 'fillAtRecord'], unmatched: { type: 'text', value: 'Unknown' }, match: { place: '/resources/fields/timeZone/modifiers/1', from: { type: 'text', value: 'MARS' } } }), { step: 1, from: { type: 'text', value: 'MARS' } });
  assert.equal(page.matchFixOf({ place: '/resources/fields/timeZone', fixes: ['fillAtRecord'], unmatched: { type: 'text', value: 'Mars/Base' } }), null);
  assert.equal(page.matchFixOf({ place: '/resources/fields/timeZone', fixes: ['addMatch'], unmatched: { type: 'text', value: 'Mars/Base' } }), null, 'no modifier to add the match to');

  // No section is missing any more: the words that said a planning mode cannot be activated yet are gone in every language.
  for (const words of Object.values(page.WORDS)) for (const key of ['missPreferences', 'missTerritories', 'rvModeNotYet', 'rvModeMissing', 'sectionNotBuilt']) assert.equal(words[key], undefined, key);
});

// ------------------------------------------------------------ Skills and Required skills (slice S9b)
const QUALIFICATION = '~fsdemo_technicianqualification.fsdemo_technician';
const rowPath = (column) => ({ steps: [{ rows: { table: 'fsdemo_technicianqualification', lookup: 'fsdemo_technician' } }], column });
const ownPath = (column) => ({ steps: [], column });
const eq = (actual, expected, message) => assert.deepEqual(plain(actual), plain(expected), message);
const skilledConfig = (change) => {
  const config = plain(FIXED);
  change(config);
  return config;
};

test('Skills: a source, its parts, what a change resets, and the summaries', () => {
  const one = skilledConfig((config) => { assert.equal(page.addSkillSource(config, 'held'), 0); });
  eq(one.resources.skills, [{ parts: [{}] }]);
  eq(page.skillSourcesOf(one, 'required'), []);
  assert.equal(page.skillUnset(one.resources.skills[0], 'held'), 3, 'a part, Valid from and Valid to');
  assert.equal(page.skillUnset({ parts: [{}] }, 'required'), 1, 'required skills take no dates');
  // Parts on the record itself, with their dates; a list in one text.
  const own = skilledConfig((config) => {
    page.addSkillSource(config, 'held');
    page.pickSkillColumn(config, 'held', 0, 0, ownPath('fsdemo_licences'));
    page.setSkillModifiers(config, 'held', 0, 0, [{ split: { separator: ',' } }, { trim: {} }]);
    page.setSkillDate(config, 'held', 0, 'validFrom', { column: 'new_since' });
    page.setSkillDate(config, 'held', 0, 'validTo', { none: true });
    page.setSkillEmptyDate(config, 'held', 0, 'noLimit');
  });
  eq(own.resources.skills[0], { parts: [{ path: ownPath('fsdemo_licences'), modifiers: [{ split: { separator: ',' } }, { trim: {} }] }], validFrom: { column: 'new_since' }, validTo: { none: true }, emptyDate: 'noLimit' });
  assert.equal(page.skillUnset(own.resources.skills[0], 'held'), 0);
  assert.equal(page.skillRows(own.resources.skills[0]), null);
  // The same column again changes nothing; another column clears the part's modifiers (section 5.2).
  eq(skilledConfig((config) => { Object.assign(config, plain(own)); page.pickSkillColumn(config, 'held', 0, 0, ownPath('fsdemo_licences')); }).resources.skills, own.resources.skills);
  eq(skilledConfig((config) => { Object.assign(config, plain(own)); page.pickSkillColumn(config, 'held', 0, 0, ownPath('fsdemo_trade')); }).resources.skills[0].parts, [{ path: ownPath('fsdemo_trade') }]);
  // With no date column left the draft holds no empty-date choice.
  eq(skilledConfig((config) => { Object.assign(config, plain(own)); page.setSkillDate(config, 'held', 0, 'validFrom', { none: true }); }).resources.skills[0], { parts: own.resources.skills[0].parts, validFrom: { none: true }, validTo: { none: true } });
  // A part that reads the rows of a related table: Which rows count, the two dates and the empty-date choice belonged to the record, and go.
  const rows = skilledConfig((config) => { Object.assign(config, plain(own)); page.addSkillPart(config, 'held', 0); page.pickSkillColumn(config, 'held', 0, 1, rowPath('fsdemo_issuer')); });
  eq(rows.resources.skills[0], { parts: [own.resources.skills[0].parts[0], { path: rowPath('fsdemo_issuer') }] });
  eq(page.skillRows(rows.resources.skills[0]), [QUALIFICATION]);
  eq(page.skillRows(rows.resources.skills[0], 1), null, 'the rows the other parts read: none');
  assert.equal(page.rowsTable([QUALIFICATION]), 'fsdemo_technicianqualification');
  eq(page.partRows({ path: { steps: [{ lookup: 'new_depot' }, { rows: { table: 'new_badge', lookup: 'new_depot' } }, { lookup: 'fsdemo_issuer' }], column: 'fsdemo_name' } }), ['new_depot', '~new_badge.new_depot']);
  // A second part in the same rows keeps the filter and the dates; moving parts resets nothing.
  const dated = skilledConfig((config) => {
    Object.assign(config, plain(rows));
    page.setSkillFilter(config, 'held', 0, { use: 'matching', join: 'all', items: [{ condition: {} }] });
    page.setSkillDate(config, 'held', 0, 'validFrom', { column: 'fsdemo_validfrom' });
    page.setSkillDate(config, 'held', 0, 'validTo', { column: 'fsdemo_validto' });
    page.setSkillEmptyDate(config, 'held', 0, 'notKnown');
    page.addSkillPart(config, 'held', 0);
    page.pickSkillColumn(config, 'held', 0, 2, rowPath('fsdemo_activity'));
    page.moveSkillPart(config, 'held', 0, 2, -1);
  });
  const full = dated.resources.skills[0];
  eq([full.parts.map((part) => part.path.column), full.validFrom, full.validTo, full.emptyDate, full.filter.use], [['fsdemo_licences', 'fsdemo_activity', 'fsdemo_issuer'], { column: 'fsdemo_validfrom' }, { column: 'fsdemo_validto' }, 'notKnown', 'matching']);
  // Removing one of two row parts keeps the table; removing the last one resets, as no part reads rows any more. The last part of all stays.
  const oneRow = skilledConfig((config) => { Object.assign(config, plain(dated)); page.removeSkillPart(config, 'held', 0, 1); });
  assert.equal(oneRow.resources.skills[0].emptyDate, 'notKnown');
  const noRow = skilledConfig((config) => { Object.assign(config, plain(oneRow)); page.removeSkillPart(config, 'held', 0, 1); });
  eq(noRow.resources.skills[0], { parts: [full.parts[0]] });
  eq(skilledConfig((config) => { Object.assign(config, plain(noRow)); page.removeSkillPart(config, 'held', 0, 0); }).resources.skills[0], { parts: [full.parts[0]] });
  // A fixed text as a part; a fixed value on the only row part resets too.
  const fixed = skilledConfig((config) => { Object.assign(config, plain(dated)); page.removeSkillPart(config, 'held', 0, 0); page.removeSkillPart(config, 'held', 0, 0); page.pickSkillFixed(config, 'held', 0, 0); page.setSkillFixed(config, 'held', 0, 0, { type: 'text', value: 'First aid' }); });
  eq(fixed.resources.skills[0], { parts: [{ fixed: { type: 'text', value: 'First aid' } }] });
  // Remove, and Undo puts the source back where it was; the last one removed leaves no setting behind.
  const gone = skilledConfig((config) => { Object.assign(config, plain(own)); page.removeSkillSource(config, 'held', 0); });
  assert.equal(gone.resources, undefined);
  eq(skilledConfig((config) => { Object.assign(config, plain(gone)); page.restoreSkillSource(config, 'held', 0, own.resources.skills[0]); }).resources.skills, own.resources.skills);
  // Required skills live on the work side, with no dates.
  const required = skilledConfig((config) => { page.addSkillSource(config, 'required'); page.pickSkillColumn(config, 'required', 0, 0, ownPath('fsdemo_skill')); });
  eq(required.work.requiredSkills, [{ parts: [{ path: ownPath('fsdemo_skill') }] }]);
  assert.notEqual(page.skillsKey(required, 'required'), page.skillsKey(FIXED, 'required'));
  assert.equal(page.skillsKey(required, 'held'), page.skillsKey(FIXED, 'held'), 'the other side reads nothing of it');

  // Places, titles and the rail's summary.
  assert.equal(page.skillSourcePlace('held', 1), '/resources/skills/1');
  eq(page.skillAt('/work/requiredSkills/2/parts/1/modifiers/0'), { side: 'required', index: 2, part: 'parts/1/modifiers/0' });
  assert.equal(page.skillAt('/resources/availability/0'), null);
  eq([page.skillPartAt('/resources/skills/0/parts/3/path'), page.skillPartAt('/resources/skills/0/validTo')], [3, -1]);
  assert.equal(page.skillTitle(['Issuer', 'Activity', ''], 0, w), 'Issuer · Activity · ?');
  assert.equal(page.skillTitle(['', ''], 1, w), 'Source 2');
  const where = (source) => (page.skillRows(source) ? 'Technician qualifications' : 'On the technician');
  eq([page.skillsSummary([], where, w), page.skillsSummary(own.resources.skills, where, w), page.skillsSummary(rows.resources.skills.concat(own.resources.skills), where, w)], ['', 'On the technician', '2 sources']);
});

test('Skills: the check’s answer, the section’s state, the step’s state and the preview’s words', () => {
  const sample = { record: { id: 'a', name: 'Ana' }, found: [{ id: 'a', name: 'Ana' }], values: [{ place: '/resources/skills/0/parts/0', source: { type: 'text', text: 'B, C1' }, steps: [], final: { type: 'list', text: 'B, C1', items: ['B', 'C1'] }, usedDefault: false }], skills: { count: 2, first: [{ source: 0, skill: 'B', validity: { kind: 'always' }, usedDefault: false }, { source: 0, skill: 'C1', validity: { kind: 'dated', from: '2025-01-01', to: '2027-01-01' }, usedDefault: true }], unreadable: [], leftOut: [1] } };
  const base = { status: { toSet: 0, toFix: 0, canActivate: false }, setupProblems: [], warnings: [], recordProblems: [], defaultsUsed: [], samples: { resource: sample }, skills: { sources: [{ source: 0, finished: true, listPart: 0 }, { source: 1, finished: false }] } };
  const only = page.skillsAnswerOf({ ...base, sampleOnly: true }, 'held');
  eq([only.sampleOnly, only.sources.length, only.skills.count, only.skills.leftOut], [true, 2, 2, [1]]);
  const passed = page.skillsAnswerOf({ ...base, counts: { resources: { total: 4, ready: 3, notReady: 1 } }, recordsRead: { resources: 4 }, skills: { sources: [{ source: 0, finished: true, notReady: { count: 1, records: [{ id: 'a', name: 'Ana' }] }, usedDefault: { count: 0, records: [] } }, { source: 1, finished: false }] } }, 'held');
  eq([passed.counts.notReady, passed.sources[0].notReady.count], [1, 1]);
  // An answer that lacks what the section draws is a failed check, never a pass.
  assert.equal(page.skillsAnswerOf({ ...base, skills: undefined }, 'held'), null);
  // A list is shown by its items, which the server names: the page splits no text, so a list without them is not read.
  eq([{ type: 'list', text: 'B,  C1', items: ['B', ' C1'] }, { type: 'list', text: 'B, C1' }, { type: 'list', text: 'B', items: [1] }, { type: 'text', text: 'B, C1' }, { text: 'Empty' }, { type: 'text' }, null].map((value) => page.isShown(value)), [true, false, false, true, true, false, false]);
  const listed = (value) => page.skillsAnswerOf({ ...base, sampleOnly: true, samples: { resource: { ...sample, values: [{ ...sample.values[0], ...value }] } } }, 'held');
  assert.equal(listed({ final: { type: 'list', text: 'B, C1' } }), null);
  assert.equal(listed({ steps: [{ value: { type: 'list', text: 'B,  C1' } }] }), null);
  eq(listed({ steps: [{ value: { type: 'list', text: 'B,  C1', items: ['B', ' C1'] } }] }).sample.values[0].steps[0].value.items, ['B', ' C1']);
  assert.equal(page.skillsAnswerOf({ ...base, skills: { sources: [{ source: 1, finished: true }] } }, 'held'), null);
  assert.equal(page.skillsAnswerOf({ ...base, samples: { resource: { ...sample, skills: { count: 1, first: [{ source: 0, skill: 'B', validity: { kind: 'sometimes' }, usedDefault: false }], unreadable: [], leftOut: [] } } } }, 'held'), null);
  assert.equal(page.skillsAnswerOf({ ...base, samples: { resource: { ...sample, skills: { count: 1, first: [] } } } }, 'held'), null);
  // A Which filter that cannot be run stops the check before the section is read.
  const blockedBy = [{ code: 'filter_line_not_finished', place: '/resources/filter/items/0', kind: 'toSet', sentence: 'x' }];
  eq(page.skillsAnswerOf({ status: { toSet: 0, toFix: 0 }, setupProblems: [], warnings: [], recordProblems: [], defaultsUsed: [], blockedBy }, 'held').sources, []);

  // The rail: Optional with no source; then To fix, To set, Not checked, Needs attention or Done, for the draft as it stands.
  const check = (answer, more = {}) => ({ state: 'done', key: 'k', answer, failure: null, pass: 'done', passFailure: null, ...more });
  eq(page.skillsState(page.NO_SKILLS, 'k', 0), { kind: 'optional', toSet: 0, toFix: 0, notReady: 0 });
  assert.equal(page.skillsState(page.NO_SKILLS, 'k', 1).kind, '');
  assert.equal(page.skillsState(check(passed), 'k', 1).kind, 'attention');
  assert.equal(page.skillsState(check(passed), 'other', 1).kind, '', 'an answer for another draft says nothing');
  assert.equal(page.skillsState(check({ ...passed, counts: { total: 4, ready: 4, notReady: 0 } }), 'k', 1).kind, 'done');
  assert.equal(page.skillsState(check({ ...passed, toSet: 2 }), 'k', 1).kind, 'set');
  eq(page.skillsState(check({ ...passed, toSet: 1, toFix: 1 }), 'k', 1), { kind: 'fix', toSet: 1, toFix: 1, notReady: 0 });
  assert.equal(page.skillsState(check(passed, { pass: 'failed' }), 'k', 1).kind, 'unchecked');
  assert.equal(page.skillsState(check(only, { pass: 'loading' }), 'k', 1).kind, '', 'Done only once the pass has finished');
  const wrong = { ...passed, problems: [{ code: 'skill_part_not_set', place: '/resources/skills/0/parts/0', kind: 'toSet', sentence: 'x' }, { code: 'same_column_twice', place: '/resources/skills/1/validTo', kind: 'toFix', sentence: 'x' }] };
  assert.equal(page.skillsWrong(check(wrong), 'k'), '/resources/skills/1/validTo');
  eq(page.skillSourceProblems(wrong.problems, 'held', 1).map((problem) => problem.code), ['same_column_twice']);
  // The step: a side with no source stays out of it; with one, its state counts as Availability's does.
  const done = { state: 'done', answer: { toSet: 0, toFix: 0, counts: { total: 4, ready: 4, notReady: 0 }, blocked: [] }, failure: null, pass: 'done', passFailure: null };
  const mode = { mode: 'fixedDate', skills: true };
  eq(['optional', 'done', 'attention', 'set', 'fix', ''].map((kind) => page.tableStepState('work', mode, 'done', done, 'done', undefined, kind)), ['done', 'done', 'attention', 'set', 'fix', 'unchecked']);

  // When a skill is valid, in words; a day of it.
  eq(['always', 'notKnown'].map((kind) => page.validityText({ kind }, 'en-GB', w)), ['Always valid', 'Not known']);
  assert.equal(page.validityText({ kind: 'dated', from: '2025-01-01', to: '2027-01-01' }, 'en-GB', w), 'Valid from 1 Jan 2025 to 1 Jan 2027');
  assert.equal(page.validityText({ kind: 'noLimit', from: '2025-06-01' }, 'en-GB', w), 'Valid from 1 Jun 2025, no end date');
  assert.equal(page.validityText({ kind: 'dated', to: '2027-01-01' }, 'en-GB', w), 'Valid to 1 Jan 2027');
  assert.equal(page.validityText({ kind: 'noLimit' }, 'en-GB', w), 'No limit');
  assert.equal(page.validityText(undefined, 'en-GB', w), '');
  assert.equal(page.skillDay('2027-01-01', 'de-DE'), '1. Jan. 2027');
});

test('Skills: every code is worded from its code and parameters, in every language; a refused table and a refused modifier say why', () => {
  const problem = (code, place, parameters = [], kind = 'toSet') => ({ code, place, kind, sentence: 'The server’s sentence.', parameters });
  const says = (one) => page.skillProblemText(one, REVIEW_NAMES, w, 'en-GB');
  assert.equal(says(problem('skill_no_part', '/resources/skills/0/parts')), 'Add at least one part.');
  assert.equal(says(problem('skill_part_not_set', '/resources/skills/0/parts/1', [{ name: 'part', value: '1' }])), 'Pick the column for part 2.');
  assert.equal(says(problem('skill_second_list', '/resources/skills/0/parts/1/modifiers', [], 'toFix')), 'Another part of this skill is already a list, and only one part can be.');
  assert.equal(says(problem('valid_from_not_stated', '/resources/skills/0/validFrom')), 'Pick the date column the skills start on, or No start date.');
  assert.equal(says(problem('valid_to_not_stated', '/resources/skills/0/validTo')), 'Pick the date column the skills end on, or No end date.');
  assert.equal(says(problem('empty_date_not_stated', '/resources/skills/0/emptyDate')), 'Say what an empty date means.');
  assert.equal(says(problem('same_column_twice', '/resources/skills/0/validTo', [{ name: 'column', value: 'fsdemo_validfrom' }], 'toFix')), 'Valid from and Valid to use the same column. Pick another column for Valid to.');
  assert.equal(says(problem('skill_date_wrong_type', '/resources/skills/0/validTo', [{ name: 'columnName', value: 'Checked on' }], 'toFix')), 'Checked on holds no date without a time. Pick another column for Valid to.');
  assert.equal(says(problem('skill_table_is_work_table', '/resources/skills/0/parts/0/path', [], 'toFix')), 'Assigned work can’t say what a technician holds. Pick another table.');
  assert.equal(says(problem('skill_table_is_resource_table', '/work/requiredSkills/0/parts/0/path', [], 'toFix')), 'The resource table can’t say what a work order needs. Pick another table.');
  assert.equal(says(problem('skill_table_no_text', '/resources/skills/0/parts/0/path', [{ name: 'tableName', value: 'Counters' }], 'toFix')), 'The table Counters has no text or choice column. Pick another table.');
  assert.equal(says(problem('related_table_not_linked', '/resources/skills/0/parts/0/path', [{ name: 'tableName', value: 'Badges' }, { name: 'ownerName', value: 'Technician' }], 'toFix')), 'Badges is no longer linked to Technician. Pick another table.');
  assert.equal(says(problem('column_not_found', '/resources/skills/0/validFrom', [{ name: 'column', value: 'fsdemo_validfrom' }, { name: 'tableName', value: 'Badges' }], 'toFix')), 'fsdemo_validfrom no longer exists on Badges. Pick another column.');
  // A part's modifiers read as a field's do: the step to fix, in Modifiers.
  assert.equal(says(problem('modifier_setting_missing', '/resources/skills/0/parts/0/modifiers/1', [], 'toFix')), 'Fix step 2 in Modifiers.');
  // A code the page does not know shows the server's sentence.
  assert.equal(says(problem('something_new', '/resources/skills/0')), 'The server’s sentence.');
  for (const code of Object.keys(page.SKILL_WORDS)) assert.ok(page.skillCodeKnown(code), code);
  // A record's problem as a short phrase.
  const column = [{ name: 'columnName', value: 'State' }];
  assert.equal(page.skillRecordText({ code: 'skill_part_empty', sentence: 'x', parameters: column }, w), 'State is empty, so the skill can’t be read');
  assert.equal(page.skillRecordText({ code: 'skill_part_empty', sentence: 'x' }, w), 'A part is empty, so the skill can’t be read');
  assert.equal(page.skillRecordText({ code: 'skill_validity_unknown', sentence: 'x', parameters: [{ name: 'columnName', value: 'Valid to' }] }, w), 'Valid to is empty, so the validity isn’t known');
  assert.equal(page.skillRecordText({ code: 'no_separator', sentence: 'x' }, w), page.recordProblemText('no_separator', undefined, 'x', w));
  assert.equal(page.causeText({ code: 'skill_validity_unknown', field: 'skills', sentence: 'x', parameters: [{ name: 'columnName', value: 'Valid to' }] }, REVIEW_NAMES, w), 'Skills: Valid to is empty, so the validity isn’t known');
  assert.equal(page.causeText({ code: 'skill_part_empty', field: 'requiredSkills', sentence: 'x', parameters: column }, REVIEW_NAMES, w), 'Required skills: State is empty, so the skill can’t be read');
  // Every language has each sentence, with the same placeholders (the first test compares them all); none shows the server's English.
  for (const language of Object.keys(page.WORDS)) {
    const words = page.WORDS[language];
    for (const key of Object.values(page.SKILL_WORDS).concat(Object.values(page.SKILL_REFUSALS), ['skrPartEmpty', 'skrPartEmptyOther', 'skrUnknown', 'skrUnknownOther', 'skpSameDate', 'menuIfEmptyAbove'])) assert.ok(words[key], language + ' ' + key);
    assert.notEqual(page.skillProblemText(problem('skill_no_part', '/resources/skills/0/parts'), REVIEW_NAMES, words), 'The server’s sentence.');
  }

  // Where a place leads: the section, its source, the part and the modifier.
  eq(page.placeTarget('/resources/skills/1/parts/2/modifiers/0'), { kind: 'skills', side: 'held', source: 1, part: 2, step: 0 });
  eq(page.placeTarget('/work/requiredSkills/0/validFrom'), { kind: 'skills', side: 'required', source: 0, part: -1, step: -1 });
  eq([page.placeLabel('/resources/skills/0', REVIEW_NAMES, w), page.placeLabel('/work/requiredSkills/0/parts/0', REVIEW_NAMES, w)], ['Skills', 'Required skills']);
  assert.equal(page.setupProblemText(problem('skill_part_not_set', '/work/requiredSkills/0/parts/0'), REVIEW_NAMES, w), 'Pick the column for part 1.');

  // The picker: a refused table says why in the page's words; once another part reads a table's rows the other tables are left out, with one line.
  const names = { resource: 'technician', work: 'work order' };
  assert.equal(page.skillRefusal({ kind: 'rows', table: 'fsdemo_workorder', lookup: 'x', displayName: 'Work orders', refused: 'The server’s.', refusedCode: 'skill_table_is_work_table' }, 'technician', names, w), 'Assigned work can’t say what a technician holds.');
  assert.equal(page.skillRefusal({ kind: 'rows', table: 'x', lookup: 'x', displayName: 'X', refused: 'The server’s.', refusedCode: 'path_too_deep' }, 'technician', names, w), 'Its columns are more than 3 steps from the technician.');
  assert.equal(page.skillRefusal({ kind: 'rows', table: 'x', lookup: 'x', displayName: 'X', refused: 'The server’s.', refusedCode: 'new_code' }, 'technician', names, w), 'The server’s.');
  assert.equal(page.skillRefusal({ kind: 'rows', table: 'x', lookup: 'x', displayName: 'X' }, 'technician', names, w), '');
  const rel = (table, more = {}) => ({ kind: 'rows', table, lookup: 'fsdemo_technician', displayName: table, ...more });
  const TECH = { logicalName: 'fsdemo_technician', displayName: 'Technician', displayCollectionName: 'Technicians', columns: [col('fsdemo_name', 'Name', 'text'), col('fsdemo_licences', 'Licences', 'text')], relationships: [rel('new_qualification'), rel('new_badge', { refused: 'x', refusedCode: 'skill_one_table' }), rel('fsdemo_workorder', { refused: 'x', refusedCode: 'skill_table_is_work_table' }), rel('new_counter', { refused: 'x', refusedCode: 'skill_table_no_text' })] };
  const fit = (locked) => ({ field: 'part', accepts: ['text'], columnTypes: ['text'], written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', skill: { resource: 'technician', work: 'work order', locked, lockNote: 'This source reads the rows of Qualifications. For another table, add a skill source.' } });
  const of = { optional: false, noneSub: '', fixed: true, fieldLabel: 'Part 1', value: null, keepCase: false };
  const level = (locked) => plain(page.levelOf('fsdemo_technician', [], { fsdemo_technician: readDone(TECH) }, fit(locked), of, tableName, w));
  const rowsGroup = level(true).filter((group) => group.key === 'rows')[0];
  // Locked: only the table the other parts read.
  eq(rowsGroup.options.map((one) => [one.id, one.disabled, one.reason, one.rows]), [['s:~new_qualification.fsdemo_technician', false, '', true]]);
  // Not locked: every table, the usable ones first, each refused one with why. (The server marks none as the one table then.)
  const open = { ...TECH, relationships: TECH.relationships.filter((one) => one.refusedCode !== 'skill_one_table') };
  eq(plain(page.levelOf('fsdemo_technician', [], { fsdemo_technician: readDone(open) }, fit(false), of, tableName, w)).filter((group) => group.key === 'rows')[0].options.map((one) => [one.id, one.disabled, one.reason, one.rows]), [
    ['s:~new_qualification.fsdemo_technician', false, '', true],
    ['s:~fsdemo_workorder.fsdemo_technician', true, 'Assigned work can’t say what a technician holds.', true],
    ['s:~new_counter.fsdemo_technician', true, 'No text or choice column.', true],
  ]);
  assert.equal(rowsGroup.note, 'This source reads the rows of Qualifications. For another table, add a skill source.');
  assert.equal(level(false).filter((group) => group.key === 'rows')[0].note, '');
  eq(level(false).map((group) => group.key), ['top', 'on', 'rows']);
  // Inside a related table's rows no further related table is offered.
  const QUAL = { logicalName: 'new_qualification', displayName: 'Qualification', displayCollectionName: 'Qualifications', columns: [col('fsdemo_issuer', 'Issuer', 'text')], relationships: [rel('new_note')] };
  eq(plain(page.levelOf('fsdemo_technician', ['~new_qualification.fsdemo_technician'], { fsdemo_technician: readDone(TECH), new_qualification: readDone(QUAL) }, fit(false), of, tableName, w)).map((group) => group.key), ['on']);
  // A validity date reads a column of its own table alone, and names its choice of no date.
  const dateFit = { field: 'validFrom', accepts: ['date'], columnTypes: ['date'], written: false, resourceTable: '', taken: '', takenBy: '', exact: true, direct: true };
  const DATED = { ...TECH, columns: [col('new_since', 'Since', 'date'), col('fsdemo_name', 'Name', 'text')], relationships: [{ kind: 'lookup', table: 'fsdemo_region', lookup: 'fsdemo_region', displayName: 'Region' }] };
  const dates = plain(page.levelOf('fsdemo_technician', [], { fsdemo_technician: readDone(DATED) }, dateFit, { ...of, optional: true, fixed: false, noneLabel: 'No start date', nonePicked: true }, tableName, w));
  eq(dates.map((group) => [group.key, group.options.map((one) => [one.label, one.picked])]), [['top', [['No start date', true]]], ['on', [['Since', false]]]]);

  // The Add modifier menu: a modifier the value refuses says why itself, and so does If empty, use after Split into a list.
  const chain = { place: '/resources/skills/0/parts/1', places: [{ type: 'text', takes: ['trim', 'ifempty'] }], modifiers: [], refused: [{ modifier: 'split', code: 'skill_second_list', reason: 'The server’s.' }] };
  const option = (model, key) => model.flatMap((group) => group.options).filter((one) => one.key === key)[0];
  const menu = plain(page.modifierMenu(chain, 0, w, true));
  eq([option(menu, 'split').disabled, option(menu, 'split').note, option(menu, 'trim').disabled], [true, 'Another part of this skill is already a list, and only one part can be.', false]);
  const listed = plain(page.modifierMenu({ place: 'p', places: [{ type: 'text', takes: ['split'] }, { type: 'list', takes: ['trim'] }], modifiers: [{ modifier: 'ifempty', worksOn: ['text'] }] }, 1, w, true));
  eq([option(listed, 'ifempty').disabled, option(listed, 'ifempty').note], [true, 'Put it above Split into a list.']);
  assert.equal(option(plain(page.modifierMenu({ place: 'p', places: [{ type: 'text', takes: ['split', 'ifempty'] }], modifiers: [] }, 0, w, true)), 'ifempty').note, undefined);
  assert.equal(page.chainOf({ chains: [{ ...chain, refused: 'no' }] }, chain.place, 0), null);

  // What changes: one line for a skill source, by its position, worded from the server's data.
  const said = (name, steps = []) => ({ column: { path: { steps: steps.map(() => ({ lookup: 'x' })), column: 'x' }, stepNames: steps, displayName: name } });
  const heldSaid = { kind: 'skillSource', skill: { parts: [said('Issuer'), { fixed: { type: 'text', value: 'North' } }, {}], table: { logicalName: 'q', displayName: 'Technician qualifications' }, validFrom: { column: said('Valid from').column }, validTo: { none: true }, emptyDate: 'notKnown' } };
  assert.equal(page.saidText(heldSaid, true, 'en-GB', w, 'technician', 'work order', '/resources/skills/0'), 'Technician qualifications: Issuer + Fixed value: “North” + Not set · every row counts · Valid from: Valid from · Valid to: No end date · An empty date: Not known');
  assert.equal(page.saidText({ kind: 'skillSource', skill: { parts: [said('Skill')] } }, true, 'en-GB', w, 'technician', 'work order', '/work/requiredSkills/0'), 'On the work order: Skill');
  assert.equal(page.saidText(undefined, true, 'en-GB', w), 'Removed');
  assert.equal(page.changeLabel({ place: '/work/requiredSkills/1', step: 'work', setting: 'skillSource' }, REVIEW_NAMES, w), 'Required skills: Source 2');
  assert.equal(page.saidMissing({ kind: 'skillSource', skill: { parts: [], table: { logicalName: 'q', displayName: 'Q', missing: true } } }), true);

  // Review's list and record dialog read the record's skills, or refuse an answer that is not whole.
  const line = { id: 'a', name: 'Ana', status: 'ready', causes: [], skills: 4 };
  assert.equal(page.recordPageOf({ list: { on: 'resource', records: [line], named: 1, matching: 1 } }, 'resource', true).records[0].skills, 4);
  assert.equal(page.recordPageOf({ list: { on: 'resource', records: [{ ...line, skills: 'four' }], named: 1, matching: 1 } }, 'resource', true), null);
  const detail = { on: 'resource', record: { id: 'a', name: 'Ana' }, status: 'ready', causes: [], values: [], skills: [{ source: 0, skill: 'B', validity: { kind: 'always' }, usedDefault: false }] };
  assert.equal(page.recordDetailOf({ record: detail }, 'resource', 'a').skills.length, 1);
  assert.equal(page.recordDetailOf({ record: { ...detail, skills: [{ skill: 4 }] } }, 'resource', 'a'), null);
});

// ------------------------------------------------------------ The work's preferences (slice S10)
const BLOCKS = '~fsdemo_customerblock.fsdemo_customer';
const blockPath = (column) => ({ steps: [{ lookup: 'fsdemo_customer' }, { rows: { table: 'fsdemo_customerblock', lookup: 'fsdemo_customer' } }], column });
const relatedPath = (column, ...lookups) => ({ steps: lookups.map((lookup) => ({ lookup })), column });

test('Preferences: a preference, what a change resets, the titles and the summaries', () => {
  const one = skilledConfig((config) => { assert.equal(page.addPreference(config), 0); });
  eq(one.work.preferences, [{}]);
  eq(page.preferencesOf(FIXED), []);
  assert.equal(page.preferenceUnset({}), 2);
  assert.equal(page.preferenceUnset({ lookup: ownPath('x') }), 1);
  assert.equal(page.preferenceUnset({ lookup: ownPath('x'), meaning: 'excluded' }), 0);
  // The places, as the server names them.
  assert.equal(page.preferencePlace(2), '/work/preferences/2');
  eq(['/work/preferences/2/lookup', '/work/preferences/0/filter/items/1', '/work/preferences/1', '/work/requiredSkills/0', '/work/preferences'].map((place) => page.preferenceAt(place)), [{ index: 2, part: 'lookup' }, { index: 0, part: 'filter/items/1' }, { index: 1, part: '' }, null, null]);
  // A lookup on the record or on a related record sits on no rows; one on a related table's rows names the way to them.
  assert.equal(page.preferenceRows({ lookup: relatedPath('fsdemo_usualtechnician', 'fsdemo_equipment') }), null);
  eq(page.preferenceRows({ lookup: blockPath('fsdemo_technician') }), ['fsdemo_customer', BLOCKS]);
  // What it means and the lookup are set apart; the meaning stays when the lookup changes.
  page.setPreferenceMeaning(one, 0, 'preferred');
  page.pickPreferenceLookup(one, 0, blockPath('fsdemo_technician'));
  eq(one.work.preferences, [{ meaning: 'preferred', lookup: blockPath('fsdemo_technician') }]);
  // Which rows count: kept for another lookup on the same related table, reset for another table and for a lookup on no rows.
  const filter = { use: 'matching', join: 'all', items: [{ condition: {} }] };
  page.setPreferenceFilter(one, 0, filter);
  page.pickPreferenceLookup(one, 0, blockPath('new_other'));
  eq(one.work.preferences[0], { meaning: 'preferred', lookup: blockPath('new_other'), filter });
  page.pickPreferenceLookup(one, 0, { steps: [{ rows: { table: 'fsdemo_customerblock', lookup: 'fsdemo_workorder' } }], column: 'fsdemo_technician' });
  assert.equal(one.work.preferences[0].filter, undefined, 'another way to rows resets Which rows count');
  page.setPreferenceFilter(one, 0, filter);
  page.pickPreferenceLookup(one, 0, relatedPath('fsdemo_usualtechnician', 'fsdemo_equipment'));
  eq(one.work.preferences[0], { meaning: 'preferred', lookup: relatedPath('fsdemo_usualtechnician', 'fsdemo_equipment') });
  // No filter is held for a lookup that sits on no rows: the server refuses such a draft.
  page.setPreferenceFilter(one, 0, filter);
  assert.equal(one.work.preferences[0].filter, undefined);
  // Remove, and Undo puts it back where it was; the last one gone leaves no empty list.
  page.addPreference(one);
  page.setPreferenceMeaning(one, 1, 'excluded');
  const was = plain(one.work.preferences[0]);
  page.removePreference(one, 0);
  eq(one.work.preferences, [{ meaning: 'excluded' }]);
  page.restorePreference(one, 0, was);
  eq(one.work.preferences.map((each) => each.meaning), ['preferred', 'excluded']);
  page.removePreference(one, 1);
  page.removePreference(one, 0);
  assert.equal(one.work, undefined);
  // The titles: the meaning's word, or "Preference n"; an open card says both.
  eq([page.preferenceTitle({}, 1, w), page.preferenceTitle({ meaning: 'excluded' }, 1, w), page.preferenceHeading({}, 0, w), page.preferenceHeading({ meaning: 'preferred' }, 0, w)], ['Preference 2', 'Excluded', 'Preference 1', 'Preference 1: Preferred']);
  assert.equal(page.preferenceTitle({ meaning: 'required' }, 0, w), 'Preference 1', 'a meaning the page does not know has no word');
  // The rail: the count, in a form that reads right for one and for many.
  eq([0, 1, 3].map((count) => page.preferencesSummary(count, w)), ['', 'Preferences: 1', 'Preferences: 3']);
  // What the check reads: a change of a preference, of the work's filter, of the assignment, or of the resources' filter or Name field asks again.
  const key = (change) => page.preferencesKey(skilledConfig(change));
  const base = key(() => undefined);
  for (const change of [(c) => { c.work = { preferences: [{}] }; }, (c) => { c.work = { filter: { use: 'matching' } }; }, (c) => { c.work = { fields: { assignment: { path: ownPath('a') } } }; }, (c) => { c.resources = { filter: { use: 'matching' } }; }, (c) => { c.resources = { fields: { name: { path: ownPath('n') } } }; }]) assert.notEqual(key(change), base);
  assert.equal(key((c) => { c.resources = { fields: { group: { path: ownPath('g') } } }; }), base, 'a field the check does not read asks nothing');
  // The assignment's column, as the picker's request names it.
  assert.equal(page.assignmentColumn(skilledConfig((c) => { c.work = { fields: { assignment: { path: ownPath('fsdemo_assignedtechnician') } } }; })), 'fsdemo_assignedtechnician');
  assert.equal(page.assignmentColumn(FIXED), '');
});

test('Preferences: the check’s answer, the section’s state and the step’s state', () => {
  const result = { meanings: [{ meaning: 'preferred', preferences: [0, 1], state: 'named', count: 2, names: [{ id: 'a', name: 'Ana', preferences: [0] }, { id: 'c', name: 'Chloe', preferences: [1] }] }, { meaning: 'excluded', preferences: [2], state: 'nothingNamed', count: 0, names: [] }], leftOut: [3], outside: 1 };
  const sample = { record: { id: 'w', name: 'WO-1001' }, found: [{ id: 'w', name: 'WO-1001' }], values: [], preferences: [{ preference: 0, meaning: 'preferred', names: [{ id: 'a', name: 'Ana' }], more: 2, outside: 1 }, { preference: 3, names: [] }], preferenceResult: result };
  const base = { status: { toSet: 1, toFix: 0, canActivate: false }, setupProblems: [{ code: 'preference_meaning_not_set', place: '/work/preferences/3/meaning', kind: 'toSet', sentence: 'x' }], warnings: [], recordProblems: [], defaultsUsed: [], samples: { work: sample }, preferences: { preferences: [{ preference: 0, finished: true }, { preference: 1, finished: true }, { preference: 2, finished: true, table: 'fsdemo_customerblock', tableName: 'Customer blocked technicians' }, { preference: 3, finished: false }] } };
  const answer = page.preferencesAnswerOf(base);
  eq([answer.preferences.length, answer.each.length, answer.each[0].more, answer.result.meanings.map((one) => one.state), answer.result.outside, answer.result.leftOut], [4, 2, 2, ['named', 'nothingNamed'], 1, [3]]);
  // An answer that lacks what the section draws is a failed check, never a pass; the section reads the sample only.
  assert.equal(page.preferencesAnswerOf({ ...base, preferences: undefined }), null);
  assert.equal(page.preferencesAnswerOf({ ...base, preferences: { preferences: [{ preference: 1, finished: true }] } }), null);
  assert.equal(page.preferencesAnswerOf({ ...base, counts: { work: { total: 4, ready: 4, notReady: 0 } } }), null, 'a pass over every record is not this section’s answer');
  assert.equal(page.preferencesAnswerOf({ ...base, continuation: 'more' }), null);
  assert.equal(page.preferencesAnswerOf({ ...base, samples: { work: { ...sample, preferenceResult: { ...result, meanings: [{ ...result.meanings[0], state: 'mostlyNamed' }] } } } }), null);
  assert.equal(page.preferencesAnswerOf({ ...base, samples: { work: { ...sample, preferenceResult: { ...result, meanings: [{ ...result.meanings[0], meaning: 'required' }] } } } }), null, 'there is no Required');
  assert.equal(page.preferencesAnswerOf({ ...base, samples: { work: { ...sample, preferenceResult: undefined } } }), null, 'what each names and the result come together');
  assert.equal(page.preferencesAnswerOf({ ...base, samples: { work: { ...sample, preferences: [{ preference: 0, names: 'Ana' }] } } }), null);
  // What blocks the names (the resources' Which filter or Name field): the sample record stands, with no names.
  const noNames = page.preferencesAnswerOf({ ...base, samples: { work: { record: sample.record, found: sample.found, values: [] } }, blockedBy: [{ code: 'field_not_set', place: '/resources/fields/name', kind: 'toSet', sentence: 'x' }] });
  eq([noNames.each, noNames.result, noNames.blocked.length, noNames.sample.record.name], [null, null, 1, 'WO-1001']);
  // The work's Which filter that cannot be run stops the check before the section is read.
  eq(page.preferencesAnswerOf({ status: { toSet: 0, toFix: 0 }, setupProblems: [], warnings: [], recordProblems: [], defaultsUsed: [], blockedBy: [{ code: 'filter_line_not_finished', place: '/work/filter/items/0', kind: 'toSet', sentence: 'x' }] }).preferences, []);

  // The rail: Optional with no preference; then To fix, To set, Done or Not checked, for the draft as it stands. No record is ever not ready.
  const check = (held, more = {}) => ({ state: 'done', key: 'k', answer: held, failure: null, ...more });
  eq(page.preferencesState(page.NO_PREFERENCES, 'k', 0), { kind: 'optional', toSet: 0, toFix: 0 });
  assert.equal(page.preferencesState(page.NO_PREFERENCES, 'k', 1).kind, '');
  eq(page.preferencesState(check(answer), 'k', 4), { kind: 'set', toSet: 1, toFix: 0 });
  assert.equal(page.preferencesState(check(answer), 'other', 4).kind, '', 'an answer for another draft says nothing');
  eq(page.preferencesState(check({ ...answer, toSet: 1, toFix: 2 }), 'k', 4), { kind: 'fix', toSet: 1, toFix: 2 });
  assert.equal(page.preferencesState(check({ ...answer, toSet: 0 }), 'k', 4).kind, 'done');
  assert.equal(page.preferencesState(check(null, { state: 'failed' }), 'k', 4).kind, 'unchecked');
  assert.equal(page.preferencesState(check(answer, { state: 'loading' }), 'k', 4).kind, '', 'no state while the check runs');
  const wrong = { ...answer, problems: [{ code: 'preference_lookup_not_set', place: '/work/preferences/0/lookup', kind: 'toSet', sentence: 'x' }, { code: 'preference_is_assignment', place: '/work/preferences/1/lookup', kind: 'toFix', sentence: 'x' }] };
  assert.equal(page.preferencesWrong(check(wrong), 'k'), '/work/preferences/1/lookup');
  assert.equal(page.preferencesWrong(check(wrong), 'other'), '');
  eq(page.preferenceProblems(wrong.problems, 1).map((problem) => problem.code), ['preference_is_assignment']);
  // The work's step: with no preference the section stays out of it; with one, its state counts. The resources' step never reads it.
  const done = { state: 'done', answer: { toSet: 0, toFix: 0, counts: { total: 4, ready: 4, notReady: 0 }, blocked: [] }, failure: null, pass: 'done', passFailure: null };
  const mode = { mode: 'fixedDate', skills: true, preferences: true };
  eq(['optional', 'done', 'set', 'fix', 'unchecked', ''].map((kind) => page.tableStepState('work', mode, 'done', done, 'done', undefined, 'optional', kind)), ['done', 'done', 'set', 'fix', 'unchecked', 'unchecked']);
  assert.equal(page.tableStepState('resources', { ...mode, availability: false }, 'done', done, 'done', undefined, 'optional', 'fix'), 'done');
  // Where a preference's place leads, and the name of the section it is in.
  eq(page.placeTarget('/work/preferences/2/meaning'), { kind: 'preferences', index: 2, part: 'meaning' });
  eq(page.placeTarget('/work/preferences'), { kind: 'preferences', index: -1, part: '' });
  assert.equal(page.placeLabel('/work/preferences/0/lookup', REVIEW_NAMES, w), 'Technician preferences');
  assert.equal(page.fill(w.goTo, { label: page.placeLabel('/work/preferences/0', REVIEW_NAMES, w) }), 'Go to Technician preferences');
});

test('Preferences: every code is worded from its code and parameters, in every language; the picker’s refusals; What changes; Review’s records', () => {
  const problem = (code, place, parameters = [], kind = 'toSet') => ({ code, place, kind, sentence: 'The server’s sentence.', parameters });
  const says = (one, words = w) => page.preferenceProblemText(one, REVIEW_NAMES, words, 'en-GB');
  assert.equal(says(problem('preference_lookup_not_set', '/work/preferences/0/lookup', [{ name: 'preference', value: '0' }])), 'Pick the lookup that names the technician.');
  assert.equal(says(problem('preference_meaning_not_set', '/work/preferences/0/meaning', [{ name: 'preference', value: '0' }])), 'Pick what it means for the work order.');
  assert.equal(says(problem('preference_is_assignment', '/work/preferences/1/lookup', [{ name: 'column', value: 'fsdemo_assignedtechnician' }, { name: 'columnName', value: 'Assigned technician' }, { name: 'preference', value: '1' }], 'toFix')), 'The column Assigned technician is the assignment, so a preference can’t use it. Pick another lookup.');
  assert.equal(says(problem('lookup_wrong_table', '/work/preferences/0/lookup', [{ name: 'column', value: 'new_contact' }, { name: 'columnName', value: 'Contact' }, { name: 'resourceTable', value: 'fsdemo_technician' }], 'toFix')), 'Contact doesn’t point to the resource table. Pick a lookup to it.');
  assert.equal(says(problem('column_not_found', '/work/preferences/0/lookup', [{ name: 'column', value: 'fsdemo_usualtechnician' }, { name: 'tableName', value: 'Equipment' }], 'toFix')), 'fsdemo_usualtechnician no longer exists on Equipment. Pick another column.');
  assert.equal(says(problem('step_not_a_lookup', '/work/preferences/0/lookup', [{ name: 'columnName', value: 'Notes' }, { name: 'tableName', value: 'Equipment' }], 'toFix')), 'Notes on Equipment isn’t a lookup, so no record is reached through it. Pick another column.');
  assert.equal(says(problem('related_table_not_found', '/work/preferences/2/lookup', [{ name: 'table', value: 'fsdemo_customerblock' }], 'toFix')), 'The table fsdemo_customerblock no longer exists. Pick the lookup again.');
  assert.equal(says(problem('related_table_not_linked', '/work/preferences/2/lookup', [{ name: 'tableName', value: 'Customer blocked technicians' }, { name: 'ownerName', value: 'Customer' }], 'toFix')), 'Customer blocked technicians is no longer linked to Customer. Pick the lookup again.');
  assert.equal(says(problem('lookup_several_tables', '/work/preferences/0/lookup', [], 'toFix')), 'A lookup that can point to several tables can’t be used.');
  // Which rows count reads as a filter does.
  assert.equal(says(problem('filter_line_not_finished', '/work/preferences/2/filter/items/0')), page.filterProblemText(problem('filter_line_not_finished', '/work/preferences/2/filter/items/0'), w, 'en-GB'));
  // A draft made outside the page: Which rows count on a lookup that sits on no rows. The section's own sentence, in every language, never the server's.
  const onRecord = problem('filter_on_preference_record', '/work/preferences/0/filter', [{ name: 'preference', value: '0' }], 'toFix');
  assert.equal(says(onRecord), 'This lookup isn’t on the rows of a related table, so there are no rows to count. Remove Which rows count.');
  assert.ok(page.preferenceCodeKnown('filter_on_preference_record'));
  for (const [tag, words] of Object.entries(page.WORDS)) {
    assert.equal(says(onRecord, words), words.prpFilterOnRecord, tag);
    assert.notEqual(says(onRecord, words), onRecord.sentence, tag);
    if (tag !== 'en') assert.notEqual(words.prpFilterOnRecord, w.prpFilterOnRecord, tag + ' has its own words');
  }
  assert.equal(page.setupProblemText(onRecord, REVIEW_NAMES, w, 'en-GB'), w.prpFilterOnRecord, 'Review says it the same way');
  // A code the page does not know, or a sentence whose value the server did not name, shows the server's sentence.
  assert.equal(says(problem('something_new', '/work/preferences/0')), 'The server’s sentence.');
  assert.equal(says(problem('preference_is_assignment', '/work/preferences/1/lookup', [], 'toFix')), 'The server’s sentence.');
  for (const code of Object.keys(page.PREFERENCE_WORDS)) assert.ok(page.preferenceCodeKnown(code), code);
  // Every language words each of the section's own codes, with the values it names.
  const named = [{ name: 'column', value: 'c' }, { name: 'columnName', value: 'Spalte X' }, { name: 'table', value: 't' }, { name: 'tableName', value: 'Tabelle Y' }, { name: 'ownerName', value: 'Kunde' }];
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const code of Object.keys(page.PREFERENCE_WORDS)) {
      const text = says(problem(code, '/work/preferences/0/lookup', named, 'toFix'), words);
      assert.ok(text !== 'The server’s sentence.' && !/\{\w+\}/.test(text), lang + ' ' + code + ': ' + text);
    }
    for (const key of Object.values(page.PREFERENCE_REFUSALS).concat(Object.values(page.MEANING_WORDS))) assert.ok(words[key], lang + ' ' + key);
  }
  // Review's list of what is left names the section and words the problem the same way.
  assert.equal(page.setupProblemText(problem('preference_meaning_not_set', '/work/preferences/0/meaning'), REVIEW_NAMES, w, 'en-GB'), 'Pick what it means for the work order.');

  // The picker: the server lists only lookups to the resource table; the page words each refusal by its code.
  const WORK = { logicalName: 'fsdemo_workorder', displayName: 'Work order', displayCollectionName: 'Work orders', columns: [{ logicalName: 'fsdemo_assignedtechnician', displayName: 'Assigned technician', type: 'lookup', target: 'fsdemo_technician', refused: 'The server’s.', refusedCode: 'preference_is_assignment' }, { logicalName: 'ownerid', displayName: 'Owner', type: 'lookup', refused: 'The server’s.', refusedCode: 'lookup_several_tables' }, { logicalName: 'new_backup', displayName: 'Backup technician', type: 'lookup', target: 'fsdemo_technician' }], relationships: [{ kind: 'lookup', table: 'fsdemo_technician', lookup: 'fsdemo_assignedtechnician', displayName: 'Assigned technician', refused: 'The server’s.', refusedCode: 'preference_is_assignment' }, { kind: 'lookup', table: 'fsdemo_customer', lookup: 'fsdemo_customer', displayName: 'Customer' }, { kind: 'rows', table: 'fsdemo_woskill', lookup: 'fsdemo_workorder', displayName: 'Work order skills', refused: 'The server’s.', refusedCode: 'preference_table_no_lookup' }, { kind: 'rows', table: 'new_visit', lookup: 'fsdemo_workorder', displayName: 'Visits' }] };
  const CUSTOMER = { logicalName: 'fsdemo_customer', displayName: 'Customer', displayCollectionName: 'Customers', columns: [], relationships: [{ kind: 'lookup', table: 'fsdemo_account', lookup: 'fsdemo_account', displayName: 'Account' }, { kind: 'rows', table: 'fsdemo_customerblock', lookup: 'fsdemo_customer', displayName: 'Customer blocked technicians' }, { kind: 'rows', table: 'fsdemo_workorder', lookup: 'fsdemo_customer', displayName: 'Work orders' }, { kind: 'rows', table: 'new_deep', lookup: 'fsdemo_customer', displayName: 'Deep rows', refused: 'The server’s.', refusedCode: 'path_too_deep' }] };
  const BLOCK = { logicalName: 'fsdemo_customerblock', displayName: 'Customer blocked technician', displayCollectionName: 'Customer blocked technicians', columns: [{ logicalName: 'fsdemo_technician', displayName: 'Technician', type: 'lookup', target: 'fsdemo_technician' }], relationships: [{ kind: 'lookup', table: 'fsdemo_customer', lookup: 'fsdemo_customer', displayName: 'Customer' }, { kind: 'lookup', table: 'fsdemo_technician', lookup: 'fsdemo_technician', displayName: 'Technician' }, { kind: 'rows', table: 'new_note', lookup: 'new_block', displayName: 'Notes' }] };
  const tables = { fsdemo_workorder: readDone(WORK), fsdemo_customer: readDone(CUSTOMER), fsdemo_customerblock: readDone(BLOCK) };
  const fit = { field: 'lookup', accepts: ['record'], columnTypes: ['record'], written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', preference: true };
  const of = { optional: false, noneSub: '', fixed: false, fieldLabel: 'Technician lookup', value: { path: blockPath('fsdemo_technician') }, keepCase: false };
  const level = (trail) => plain(page.levelOf('fsdemo_workorder', trail, tables, fit, of, tableName, w)).map((group) => [group.key, group.options.map((one) => [one.label, one.kind, one.disabled, one.reason])]);
  // The work order: a lookup that can be picked; the related tables, the one with no lookup refused; the related records, the assignment refused; the refused lookups last. No "Not used", no fixed value.
  eq(level([]), [
    ['on', [['Backup technician', 'column', false, '']]],
    ['rows', [['Visits', 'step', false, ''], ['Work order skills', 'step', true, 'No lookup to the resource table.']]],
    ['related', [['Customer', 'step', false, ''], ['Assigned technician', 'step', true, 'It is the assignment, so a preference can’t use it.']]],
    ['cant', [['Assigned technician', 'column', true, 'It is the assignment, so a preference can’t use it.'], ['Owner', 'column', true, 'A lookup that can point to several tables can’t be used.']]],
  ]);
  // A related record: no way back to the work table's own rows; a table past the third step refused with the depth sentence.
  eq(level(['fsdemo_customer']), [['on', []], ['rows', [['Customer blocked technicians', 'step', false, ''], ['Deep rows', 'step', true, 'Its columns are more than 3 steps from the work order.']]], ['related', [['Account', 'step', false, '']]]]);
  // Inside a related table's rows: the lookups on each row, and no further related table; the customer, already on the way, is no step.
  eq(level(['fsdemo_customer', BLOCKS]), [['on', [['Technician', 'column', false, '']]], ['related', [['Technician', 'step', false, '']]]]);
  const inside = plain(page.levelOf('fsdemo_workorder', ['fsdemo_customer', BLOCKS], tables, fit, of, tableName, w));
  eq([inside[0].heading, inside[0].options[0].picked], ['On each ' + tableName('fsdemo_customerblock').toLowerCase() + ' row', true]);
  // A refusal the page has no words for shows the server's.
  assert.equal(page.preferenceRefusal('something_new', 'The server’s.', 'work order', w), 'The server’s.');

  // What changes: one line for a preference, by its position, worded from the server's data.
  const lookup = (name, steps = [], more = {}) => ({ path: { steps: steps.map(() => ({ lookup: 'x' })), column: 'x' }, stepNames: steps, displayName: name, ...more });
  const said = (preference) => page.saidText({ kind: 'preference', preference }, true, 'en-GB', w, 'technician', 'work order', '/work/preferences/0');
  assert.equal(said({ meaning: 'preferred', lookup: lookup('Usual technician', ['Equipment']) }), 'Preferred: Equipment › Usual technician');
  assert.equal(said({ meaning: 'excluded', lookup: lookup('Technician', ['Customer', 'Customer blocked technicians']), table: { logicalName: 'b', displayName: 'Customer blocked technicians' } }), 'Excluded: Customer › Customer blocked technicians › Technician · every row counts');
  assert.match(said({ meaning: 'excluded', lookup: lookup('Technician', ['Customer blocked technicians']), table: { logicalName: 'b', displayName: 'Customer blocked technicians' }, filter: { join: 'all', items: [{ condition: { column: lookup('Status'), operator: 'equals', values: [{ value: { type: 'choice', value: 1 }, label: 'Active' }] } }] } }), /^Excluded: Customer blocked technicians › Technician · only rows that match: Status .* Active$/);
  // A step into a related table's rows carries the one-row name from the server; the line says the table as the picker does, by its plural name.
  assert.equal(said({ meaning: 'excluded', lookup: { path: { steps: [{ lookup: 'x' }, { rows: { table: 'b', lookup: 'y' } }], column: 'x' }, stepNames: ['Customer', 'Customer blocked technician'], displayName: 'Technician' }, table: { logicalName: 'b', displayName: 'Customer blocked technicians' } }), 'Excluded: Customer › Customer blocked technicians › Technician · every row counts');
  assert.equal(said({}), 'Not set: Not set');
  assert.equal(said({ meaning: 'preferred', lookup: lookup('Usual technician', ['Equipment'], { missing: true }) }), 'Preferred: Equipment › Usual technician (no longer exists)');
  assert.equal(page.saidText(undefined, true, 'en-GB', w), 'Removed');
  assert.equal(page.saidText(undefined, false, 'en-GB', w), 'Not set');
  assert.equal(page.changeLabel({ place: '/work/preferences/1', step: 'work', setting: 'preference' }, REVIEW_NAMES, w), 'Technician preferences: Preference 2');
  eq([page.saidMissing({ kind: 'preference', preference: { lookup: lookup('X', [], { missing: true }) } }), page.saidMissing({ kind: 'preference', preference: { table: { logicalName: 'b', displayName: 'B', missing: true } } }), page.saidMissing({ kind: 'preference', preference: { lookup: lookup('X') } })], [true, true, false]);

  // Review's list and record dialog read the record's preferences, or refuse an answer that is not whole.
  const line = { id: 'w', name: 'WO-1001', status: 'ready', causes: [], preferences: { preferred: 2, excluded: 1 } };
  eq(page.recordPageOf({ list: { on: 'work', records: [line], named: 1, matching: 1 } }, 'work', true).records[0].preferences, { preferred: 2, excluded: 1 });
  assert.equal(page.recordPageOf({ list: { on: 'work', records: [{ ...line, preferences: { preferred: 'two', excluded: 1 } }], named: 1, matching: 1 } }, 'work', true), null);
  const result = { meanings: [{ meaning: 'preferred', preferences: [0], state: 'excludedWins', count: 0, names: [] }, { meaning: 'excluded', preferences: [1], state: 'named', count: 1, names: [{ id: 'a', name: 'Ana', preferences: [1] }] }], leftOut: [], outside: 0 };
  const detail = { on: 'work', record: { id: 'w', name: 'WO-1012' }, status: 'ready', causes: [], values: [], preferences: result };
  eq(page.recordDetailOf({ record: detail }, 'work', 'w').preferences.meanings.map((one) => one.state), ['excludedWins', 'named']);
  assert.equal(page.recordDetailOf({ record: { ...detail, preferences: { meanings: [] } } }, 'work', 'w'), null);
  assert.equal(page.recordDetailOf({ record: { ...detail, preferences: undefined } }, 'work', 'w').preferences, undefined);
});

// ------------------------------------------------------------ Territories on both table steps (slice S10b)
const TERRITORY_ROWS = { steps: [{ rows: { table: 'fsdemo_technicianterritory', lookup: 'fsdemo_technician' } }], column: 'fsdemo_territory' };
const TERRITORY_AREAS = { steps: [], column: 'fsdemo_areas' };
const TERRITORY_STATE = { steps: [{ lookup: 'fsdemo_servicelocation' }], column: 'fsdemo_state' };

test('territories: the cards, the two choices, and what a change resets', () => {
  const eq = (found, expected, message) => assert.deepEqual(plain(found), expected, message);
  const config = { ...FIXED };
  eq(page.territoryCardsOf(config), []);
  eq([page.territoriesSet(config, 'resources'), page.territoriesSet(config, 'work')], [false, false]);
  // A new card has everything still to set: where the territory is read from, and what it means.
  assert.equal(page.addTerritoryCard(config), 0);
  eq(config.resources.territories, [{}]);
  eq([page.territoryUnset({}), page.territoryUnset({ territory: { path: TERRITORY_AREAS } }), page.territoryUnset({ territory: { path: TERRITORY_AREAS }, meaning: 'prefers' })], [2, 1, 0]);
  // A text column with its modifiers; the same column again changes nothing; another column clears them, as on a skill part.
  page.pickTerritoryColumn(config, 0, TERRITORY_AREAS);
  page.setTerritoryModifiers(config, 0, [{ trim: {} }, { split: { separator: ',' } }]);
  eq(config.resources.territories[0], { territory: { path: TERRITORY_AREAS, modifiers: [{ trim: {} }, { split: { separator: ',' } }] } });
  page.pickTerritoryColumn(config, 0, TERRITORY_AREAS);
  assert.equal(config.resources.territories[0].territory.modifiers.length, 2);
  page.pickTerritoryColumn(config, 0, TERRITORY_ROWS);
  eq(config.resources.territories[0], { territory: { path: TERRITORY_ROWS } });
  page.setTerritoryModifiers(config, 0, []);
  eq(config.resources.territories[0], { territory: { path: TERRITORY_ROWS } }, 'no empty list of modifiers is held');
  // Which rows count: kept for a value on the same related table, reset for another table or a value on no rows, and never held for a value on no rows.
  eq(page.territoryRows(config.resources.territories[0]), ['~fsdemo_technicianterritory.fsdemo_technician']);
  page.setTerritoryFilter(config, 0, { use: 'matching', items: [] });
  page.pickTerritoryColumn(config, 0, { ...TERRITORY_ROWS, column: 'fsdemo_name' });
  eq(config.resources.territories[0].filter, { use: 'matching', items: [] });
  page.pickTerritoryColumn(config, 0, { steps: [{ rows: { table: 'new_other', lookup: 'fsdemo_technician' } }], column: 'fsdemo_name' });
  assert.equal(config.resources.territories[0].filter, undefined);
  page.setTerritoryFilter(config, 0, { use: 'matching', items: [] });
  page.pickTerritoryColumn(config, 0, TERRITORY_AREAS);
  assert.equal(config.resources.territories[0].filter, undefined);
  page.setTerritoryFilter(config, 0, { use: 'matching', items: [] });
  assert.equal(config.resources.territories[0].filter, undefined, 'a value on no rows holds no filter');
  assert.equal(page.territoryRows(config.resources.territories[0]), null);

  // The choice for a resource with no Works in territory is asked, and held, only while a card means Works in.
  assert.equal(page.noWorksInAsked(config), false);
  page.setNoWorksIn(config, 'anywhere');
  assert.equal(page.noWorksInOf(config), '', 'not held while it is not asked');
  page.setTerritoryMeaning(config, 0, 'worksIn');
  assert.equal(page.noWorksInAsked(config), true);
  page.setNoWorksIn(config, 'anywhere');
  assert.equal(page.noWorksInOf(config), 'anywhere');
  page.setTerritoryMeaning(config, 0, 'prefers');
  eq([page.noWorksInAsked(config), page.noWorksInOf(config), 'noWorksIn' in config.resources], [false, '', false], 'the choice leaves the draft with the last Works in card');
  // Removing the last Works in card takes the choice with it; Undo brings the card back with it.
  page.setTerritoryMeaning(config, 0, 'worksIn');
  page.setNoWorksIn(config, 'noWorkWithTerritory');
  page.addTerritoryCard(config);
  page.setTerritoryMeaning(config, 1, 'doesntWorkIn');
  const removed = config.resources.territories[0];
  const choice = page.noWorksInOf(config);
  page.removeTerritoryCard(config, 0);
  eq([config.resources.territories.length, page.noWorksInOf(config)], [1, '']);
  page.restoreTerritoryCard(config, 0, removed, choice);
  eq([config.resources.territories.map((one) => one.meaning), page.noWorksInOf(config)], [['worksIn', 'doesntWorkIn'], 'noWorkWithTerritory']);
  // A card restored where the choice was made again meanwhile keeps the newer answer.
  page.removeTerritoryCard(config, 1);
  page.setNoWorksIn(config, 'anywhere');
  page.restoreTerritoryCard(config, 1, { meaning: 'worksIn' }, 'noWorkWithTerritory');
  assert.equal(page.noWorksInOf(config), 'anywhere');
  page.removeTerritoryCard(config, 0);
  page.removeTerritoryCard(config, 0);
  page.removeTerritoryCard(config, 0);
  assert.equal(config.resources, undefined, 'nothing is left of the section');

  // The work item's one territory: its modifiers stay with it on another pick, as in Fields; "Not used" clears it with its choice.
  assert.equal(page.workTerritoryOf(config), null);
  page.setNoTerritory(config, 'notReady');
  assert.equal(page.noTerritoryOf(config), '', 'not held while no territory is picked');
  page.pickWorkTerritory(config, TERRITORY_STATE);
  page.setWorkTerritoryModifiers(config, [{ trim: {} }]);
  page.pickWorkTerritory(config, { steps: [], column: 'new_zone' });
  eq(config.work.territory, { path: { steps: [], column: 'new_zone' }, modifiers: [{ trim: {} }] });
  page.setWorkTerritoryModifiers(config, []);
  eq(config.work.territory, { path: { steps: [], column: 'new_zone' } });
  page.setNoTerritory(config, 'notReady');
  assert.equal(page.noTerritoryOf(config), 'notReady');
  page.pickWorkTerritoryNotUsed(config);
  assert.equal(config.work, undefined);

  // One side with a territory and the other with none: the section says so; with both, or with neither, it says nothing.
  page.pickWorkTerritory(config, TERRITORY_STATE);
  eq([page.territoryOtherNone(config, 'work'), page.territoryOtherNone(config, 'resources')], [true, false]);
  page.addTerritoryCard(config);
  eq([page.territoryOtherNone(config, 'work'), page.territoryOtherNone(config, 'resources')], [false, false]);
  page.pickWorkTerritoryNotUsed(config);
  eq([page.territoryOtherNone(config, 'work'), page.territoryOtherNone(config, 'resources')], [false, true]);

  // What a check reads: the resources' cards are held against the work item's territory, so their key carries it; the work's key does not carry the cards.
  const a = { ...FIXED, resources: { territories: [{ meaning: 'worksIn', territory: { path: TERRITORY_AREAS } }] }, work: { territory: { path: TERRITORY_STATE } } };
  const b = plain(a);
  b.work.territory = { path: { steps: [], column: 'fsdemo_territory' } };
  assert.notEqual(page.territoriesKey(a, 'resources'), page.territoriesKey(b, 'resources'));
  const c = plain(a);
  c.resources.territories.push({});
  assert.equal(page.territoriesKey(a, 'work'), page.territoriesKey(c, 'work'));
  assert.notEqual(page.territoriesKey(a, 'resources'), page.territoriesKey(c, 'resources'));
  const d = plain(a);
  d.work.noTerritory = 'notReady';
  assert.notEqual(page.territoriesKey(a, 'work'), page.territoriesKey(d, 'work'));
  assert.equal(page.territoriesKey(a, 'resources'), page.territoriesKey(d, 'resources'));
});

test('territories: the sections, their states, the titles and summaries, and the check’s answer read whole or not at all', () => {
  const eq = (found, expected, message) => assert.deepEqual(plain(found), expected, message);
  // The sections: last on each table step, in the modes that read territories.
  const mode = { mode: 'fixedDate', autoSchedule: true, availability: true, skills: true, preferences: true, territories: true };
  eq(page.sectionsOf('resources', mode), ['which', 'fields', 'availability', 'skills', 'territories']);
  eq(page.sectionsOf('work', mode), ['which', 'fields', 'preferences', 'requiredSkills', 'territory']);
  eq(page.sectionsOf('resources', { mode: 'none', territories: false }), ['which', 'fields']);
  eq([page.modePlans(mode), page.modePlans({ mode: 'none', autoSchedule: false }), page.modePlans(null)], [true, false, false]);
  const described = SETUP_MODES.filter((one) => one.mode === 'dateRange')[0];
  eq([described.territories, described.territory.meanings, described.territory.noWorksIn, described.territory.noTerritory], [true, ['worksIn', 'prefers', 'doesntWorkIn'], ['anywhere', 'noWorkWithTerritory'], ['anyResource', 'notReady']]);
  eq(SETUP_MODES.filter((one) => one.mode === 'none')[0].territories, false);

  // The titles and the rail's summary.
  eq([page.territoryTitle({}, 0, w), page.territoryTitle({ meaning: 'worksIn' }, 1, w), page.territoryTitle({ meaning: 'doesntWorkIn' }, 2, w)], ['Territory 1', 'Territory 2: Works in', 'Territory 3: Doesn’t work in']);
  eq([page.territoriesSummary(0, w), page.territoriesSummary(3, w)], ['', 'Territories: 3']);
  eq([page.territoryMeaningWord('prefers', w), page.territoryMeaningWord('other', w)], ['Prefers', '']);
  eq(['anywhere', 'noWorkWithTerritory', 'anyResource', 'notReady', 'other'].map((one) => page.territoryChoiceWord(one, 'technician', w)), ['Works anywhere', 'Takes no work that has a territory', 'It can go to any technician', 'Not ready', '']);

  // The check's answer, as the server gives it for each side (the contract's case files).
  const resources = page.territoriesAnswerOf(caseOf('check-result', 'territories-section'), 'resources');
  eq([resources.cards.map((one) => [one.card, one.finished, one.kind, one.tableName]), resources.work], [[[0, true, 'record', 'Technician territories'], [1, true, 'record', 'Technician territories'], [2, true, 'record', 'Technician territories']], null]);
  eq(resources.each.map((one) => [one.card, one.meaning, one.territories.map((name) => name.name)]), [[0, 'worksIn', ['North', 'South']], [1, 'prefers', ['North']], [2, 'doesntWorkIn', ['East']]]);
  eq(resources.result.meanings.map((one) => [one.meaning, one.state, one.count]), [['worksIn', 'named', 2], ['prefers', 'named', 1], ['doesntWorkIn', 'named', 1]]);
  eq(resources.counts, { total: 4, ready: 4, notReady: 0 });
  const work = page.territoriesAnswerOf(caseOf('check-result', 'territory-section'), 'work');
  eq([work.cards, work.work.kind, work.work.notReady.count, work.each, work.result, work.groups[0].code], [[], 'record', 2, null, null, 'territory_empty']);
  // Not an answer: a card out of place, a kind the page does not know, a result that is not whole, what each card gives without the result.
  const broken = (change) => { const copy = plain(caseOf('check-result', 'territories-section')); change(copy); return page.territoriesAnswerOf(copy, 'resources'); };
  assert.equal(broken((copy) => { copy.territories.cards[1].card = 5; }), null);
  assert.equal(broken((copy) => { copy.territories.cards[0].kind = 'number'; }), null);
  assert.equal(broken((copy) => { delete copy.territories.cards; }), null);
  assert.equal(broken((copy) => { delete copy.samples.resource.territoryResult; }), null);
  assert.equal(broken((copy) => { copy.samples.resource.territoryResult.meanings[0].state = 'other'; }), null);
  assert.equal(broken((copy) => { delete copy.samples.resource.territoryResult.notAppliedCount; }), null);
  assert.equal(broken((copy) => { copy.samples.resource.territoryResult.noWorksIn = 'sometimes'; }), null);
  assert.equal(broken((copy) => { delete copy.territories; }), null, 'a section with records read and no territories answer is not read');

  // The section's state: Optional while nothing is set; then the server's counts; Not checked after a failed check; no state while the check runs.
  const answer = (toSet, toFix, counts) => ({ toSet, toFix, problems: [], warnings: [], sample: {}, sampleOnly: false, counts, groups: [], defaults: [], read: null, continuation: '', blocked: [], cards: [], work: null, each: null, result: null });
  const check = (more) => ({ state: 'done', key: 'k', answer: answer(0, 0, { total: 4, ready: 4, notReady: 0 }), failure: null, pass: 'done', passFailure: null, ...more });
  const state = (held, some = true) => page.territoriesState(held, 'k', some).kind;
  eq([state(page.NO_TERRITORIES, false), state(check({})), state(check({ answer: answer(0, 0, { total: 4, ready: 3, notReady: 1 }) })), state(check({ answer: answer(1, 0, null) })), state(check({ answer: answer(1, 2, null) }))], ['optional', 'done', 'attention', 'set', 'fix']);
  eq([state(check({ state: 'failed', answer: null })), state(check({ pass: 'failed' })), state(check({ pass: 'loading' })), state(check({ key: 'other' })), state(check({ state: 'loading' }))], ['unchecked', 'unchecked', '', '', '']);
  assert.equal(page.territoriesState(check({ answer: answer(0, 0, { total: 4, ready: 2, notReady: 2 }) }), 'k', true).notReady, 2);
  assert.equal(page.territoriesWrong(check({ answer: { ...answer(0, 1, null), problems: [{ code: 'x', place: '/resources/territories/1/territory/path', kind: 'toFix', sentence: '' }] } }), 'k'), '/resources/territories/1/territory/path');
  assert.equal(page.territoriesWrong(check({ key: 'other' }), 'k'), '');
  // Its state counts with its table step once something is set: optional while nothing is.
  const fields = { state: 'done', answer: { toSet: 0, toFix: 0, problems: [], warnings: [], sample: null, sampleOnly: false, counts: { total: 43, ready: 43, notReady: 0 }, groups: [], defaults: [], read: null, continuation: '', blocked: [] }, failure: null, pass: 'done', passFailure: null };
  eq(['optional', 'done', 'attention', 'set', 'fix', '', 'unchecked'].map((kind) => page.tableStepState('work', mode, 'done', fields, 'done', undefined, 'optional', 'optional', kind)), ['done', 'done', 'attention', 'set', 'fix', 'unchecked', 'unchecked']);
  assert.equal(page.tableStepState('work', { ...mode, territories: false }, 'done', fields, 'done', undefined, 'optional', 'optional', 'fix'), 'done', 'a mode that reads no territories does not count them');
  // A card's problems: at its place or under it, never another card's.
  const at = (place) => ({ code: 'c', place, kind: 'toFix', sentence: '' });
  eq(page.territoryCardProblems([at('/resources/territories/1'), at('/resources/territories/1/territory/path'), at('/resources/territories/10/meaning'), at('/resources/noWorksIn')], 1).map((one) => one.place), ['/resources/territories/1', '/resources/territories/1/territory/path']);
});

test('territories: where a place leads, the words of each code in every language, the picker’s refusals, and Review', () => {
  const eq = (found, expected, message) => assert.deepEqual(plain(found), expected, message);
  const problem = (code, place, parameters, kind = 'toSet') => ({ code, place, kind, sentence: 'The server’s sentence.', parameters });
  const says = (one, words = w) => page.territoryProblemText(one, REVIEW_NAMES, words, 'en-GB');
  // Where a place leads: a card with the part and the modifier it names, the resources' choice, the work item's territory, the work's choice.
  eq(page.territoryAt('/resources/territories/2/territory/modifiers/1'), { side: 'resources', index: 2, part: 'territory/modifiers/1' });
  eq(page.territoryAt('/resources/territories'), { side: 'resources', index: -1, part: '' });
  eq(page.territoryAt('/work/territory/path'), { side: 'work', index: -1, part: 'territory/path' });
  eq([page.territoryAt('/work/territoryx'), page.territoryAt('/resources/skills/0'), page.territoryAt('/work/fields/label')], [null, null, null]);
  eq(page.placeTarget('/resources/territories/2/territory/modifiers/1'), { kind: 'territories', side: 'resources', index: 2, part: 'territory/modifiers/1', step: 1 });
  eq(page.placeTarget('/resources/noWorksIn'), { kind: 'territories', side: 'resources', index: -1, part: 'noWorksIn', step: -1 });
  eq(page.placeTarget('/work/noTerritory'), { kind: 'territories', side: 'work', index: -1, part: 'noTerritory', step: -1 });
  eq(['/resources/territories/0/meaning', '/resources/noWorksIn', '/work/territory', '/work/noTerritory'].map((place) => page.placeLabel(place, REVIEW_NAMES, w)), ['Territories', 'Territories', 'Territory', 'Territory']);

  // Drafts made outside the page: Which rows count on a value that sits on no rows, and a work territory in a related
  // table's rows. The sections' own sentences, in every language, never the server's.
  const cardFilter = problem('filter_on_territory_record', '/resources/territories/1/filter', [{ name: 'card', value: '1' }], 'toFix');
  const workRows = problem('rows_in_work_territory', '/work/territory/path/steps/1', [], 'toFix');
  assert.equal(says(cardFilter), 'This column isn’t on the rows of a related table, so there are no rows to count. Remove Which rows count.');
  assert.equal(says(workRows), 'A work order has one territory, so it can’t come from the rows of a related table. Pick another column.');
  eq([page.territoryCodeKnown('filter_on_territory_record'), page.territoryCodeKnown('rows_in_work_territory')], [true, true]);
  eq(page.placeTarget('/work/territory/path/steps/1'), { kind: 'territories', side: 'work', index: -1, part: 'territory/path/steps/1', step: -1 });
  for (const [tag, words] of Object.entries(page.WORDS)) {
    assert.equal(says(cardFilter, words), words.trpFilterOnRecord, tag);
    assert.equal(says(workRows, words), words.wtpRows.replace('{work}', REVIEW_NAMES.work), tag);
    for (const one of [cardFilter, workRows]) assert.notEqual(says(one, words), one.sentence, tag);
    if (tag !== 'en') assert.notEqual(words.trpFilterOnRecord + words.wtpRows, w.trpFilterOnRecord + w.wtpRows, tag + ' has its own words');
  }
  eq([page.setupProblemText(cardFilter, REVIEW_NAMES, w, 'en-GB'), page.setupProblemText(workRows, REVIEW_NAMES, w, 'en-GB')], [says(cardFilter), says(workRows)], 'Review says them the same way');
  // Dates on a required-skills source, at each of the three places: the Skills section's own sentence.
  for (const part of ['validFrom', 'validTo', 'emptyDate']) {
    const dates = problem('dates_on_required_skill', '/work/requiredSkills/0/' + part, [{ name: 'source', value: '0' }], 'toFix');
    for (const [tag, words] of Object.entries(page.WORDS)) assert.equal(page.setupProblemText(dates, REVIEW_NAMES, words, 'en-GB'), words.skpDatesOnRequired, tag + ' ' + part);
  }

  // The sections' own codes, in the page's words.
  assert.equal(says(problem('territory_not_set', '/resources/territories/0/territory')), 'Pick the column the territory is read from.');
  assert.equal(says(problem('territory_meaning_not_set', '/resources/territories/0/meaning')), 'Pick what the territory means.');
  assert.equal(says(problem('no_works_in_not_stated', '/resources/noWorksIn')), 'Pick what a technician with no Works in territory does.');
  assert.equal(says(problem('no_territory_not_stated', '/work/noTerritory')), 'Pick what happens to a work order with no territory.');
  const column = [{ name: 'column', value: 'fsdemo_territory' }, { name: 'columnName', value: 'Territory' }];
  assert.equal(says(problem('territory_lookup_modifiers', '/work/territory/modifiers', column, 'toFix')), 'The column Territory is a lookup, which is read as it is. Remove the modifiers.');
  assert.equal(says(problem('territory_lookup_is_owner', '/resources/territories/0/territory/path', column, 'toFix')), 'The column Territory ties each row to the record it belongs to, so it is no territory. Pick another column.');
  assert.equal(says(problem('territory_lookup_to_resource_table', '/work/territory/path', [], 'toFix')), 'The server’s sentence.', 'a sentence is not half filled');
  // One kind for the whole setup: the problem names the other value, by its card or by the work's section.
  const kind = (gives, other, more = []) => problem('territory_kind_differs', '/resources/territories/1/territory/path', [{ name: 'gives', value: gives }, { name: 'other', value: other }].concat(more), 'toFix');
  assert.equal(says(kind('text', '/work/territory')), 'Text can’t match the lookup at Work orders › Territory. Pick the same kind in both.');
  assert.equal(says(kind('record', '/resources/territories/0/territory', [{ name: 'otherCard', value: '0' }])), 'A lookup can’t match the text at Territory 1. Pick the same kind in both.');
  assert.equal(says(kind('number', '/work/territory')), 'The server’s sentence.');
  assert.equal(says(kind('text', '/somewhere/else')), 'The server’s sentence.');
  eq(page.territoryOther(kind('text', '/work/territory'), REVIEW_NAMES, w), { place: '/work/territory', label: 'Work orders › Territory' });
  const differs = problem('territory_table_differs', '/resources/territories/1/territory/path', [{ name: 'other', value: '/work/territory' }, { name: 'tableName', value: 'Zone' }, { name: 'otherTableName', value: 'Territory' }], 'toFix');
  assert.equal(says(differs), 'This lookup points to Zone, and the one at Work orders › Territory to Territory. Pick lookups to one table.');
  // A value's own code reads as under a field; which rows count as a filter; a related table that is gone ends with "Pick another table."
  assert.equal(says(problem('column_not_found', '/resources/territories/0/territory/path', [{ name: 'column', value: 'new_x' }, { name: 'tableName', value: 'Technician' }], 'toFix')), page.fieldProblemText(problem('column_not_found', '/resources/territories/0/territory/path', [{ name: 'column', value: 'new_x' }, { name: 'tableName', value: 'Technician' }], 'toFix'), w.trSource, w));
  const line = problem('line_not_finished', '/resources/territories/0/filter/items/0', [], 'toSet');
  assert.equal(says(line), page.filterProblemText(line, w, 'en-GB'));
  const gone = says(problem('related_table_not_linked', '/resources/territories/0/territory/path', [{ name: 'tableName', value: 'Technician territories' }, { name: 'ownerName', value: 'Technician' }, { name: 'column', value: 'fsdemo_technician' }], 'toFix'));
  assert.ok(gone !== 'The server’s sentence.' && !/\{\w+\}/.test(gone), gone);
  // Every code the sections give has words, in every language, with the values it names.
  for (const code of Object.keys(page.TERRITORY_WORDS)) assert.ok(page.territoryCodeKnown(code), code);
  const named = [{ name: 'column', value: 'c' }, { name: 'columnName', value: 'Spalte X' }, { name: 'table', value: 't' }, { name: 'tableName', value: 'Tabelle Y' }, { name: 'otherTableName', value: 'Tabelle Z' }, { name: 'gives', value: 'text' }, { name: 'other', value: '/work/territory' }];
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const code of Object.keys(page.TERRITORY_WORDS)) {
      const text = says(problem(code, '/resources/territories/0/territory/path', named, 'toFix'), words);
      assert.ok(text !== 'The server’s sentence.' && !/\{\w+\}/.test(text), lang + ' ' + code + ': ' + text);
    }
    assert.ok(!/\{\w+\}/.test(says(problem('territory_kind_differs', '/resources/territories/0/territory/path', [{ name: 'gives', value: 'record' }, { name: 'other', value: '/resources/territories/1/territory' }], 'toFix'), words)), lang);
    for (const key of Object.values(page.TERRITORY_REFUSALS).concat(Object.values(page.TERRITORY_MEANING_WORDS), Object.values(page.TERRITORY_CHOICE_WORDS), Object.values(page.TERRITORY_RECORD_WORDS))) assert.ok(words[key], lang + ' ' + key);
    // The word for a territory is not the word for a region (the glossary keeps the two ideas apart).
    assert.ok(!/\bregions?\b/i.test(page.WORDS.en.trInfo + page.WORDS.en.wtInfo + page.WORDS.en.trSourceInfo + page.WORDS.en.wtSourceInfo));
  }
  // Review's list of what is left names the section and words the problem the same way.
  assert.equal(page.setupProblemText(problem('no_territory_not_stated', '/work/noTerritory'), REVIEW_NAMES, w, 'en-GB'), 'Pick what happens to a work order with no territory.');
  // A record's problem: a work item with no territory where that leaves it not ready; a value a modifier cannot read reads as under a field.
  assert.equal(page.causeText({ code: 'territory_empty', field: 'territory', place: '/work/territory', sentence: 'x' }, REVIEW_NAMES, w), 'Territory: No territory');
  assert.equal(page.causeText({ code: 'no_match', field: 'territories', place: '/resources/territories/0/territory/modifiers/0', sentence: 'x', parameters: [{ name: 'value', value: 'Mars' }] }, REVIEW_NAMES, w), 'Territories: ' + page.recordProblemText('no_match', [{ name: 'value', value: 'Mars' }], 'x', w, { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders' }));

  // The picker: the server's own description of the resource table for a card (the contract's case file).
  const TECHNICIAN_TABLE = caseOf('describe-result', 'table-territory-picker').table;
  const tables = { fsdemo_technician: readDone(TECHNICIAN_TABLE) };
  const support = SETUP_MODES.filter((one) => one.mode === 'dateRange')[0].territory;
  const fit = (rows, info) => ({ field: 'territory', accepts: info.accepts, columnTypes: info.columnTypes, written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', territory: { rows } });
  const of = { optional: false, noneSub: '', fixed: false, fieldLabel: 'Territory is read from', value: null, keepCase: false };
  const level = (rows, info, picker = of) => plain(page.levelOf('fsdemo_technician', [], tables, fit(rows, info), picker, tableName, w));
  const card = level(true, support.card);
  // The technician has no lookup of its own, so its card offers no related step.
  eq(card.map((group) => group.key), ['on', 'rows']);
  const rowsGroup = card.filter((group) => group.key === 'rows')[0].options.map((one) => [one.label, one.disabled, one.reason]);
  assert.ok(rowsGroup.some((one) => one[0] === 'Technician territories' && one[1] === false), 'the rows of a related table are a step');
  eq(rowsGroup[rowsGroup.length - 1], ['Work orders', true, 'The work table holds work, not the territories of a resource.']);
  const columns = card.filter((group) => group.key === 'on')[0].options;
  // A lookup to a table outside the setup is a choice, a territory can be a record: the work order's Requested by, a contact.
  const WORK_ORDER_TABLE = caseOf('describe-result', 'table-territory-picker-work-order').table;
  const workOrderLevel = plain(page.levelOf('fsdemo_workorder', [], { fsdemo_workorder: readDone(WORK_ORDER_TABLE) }, fit(false, support.work), { ...of, optional: true, noneSub: 'No territory is read.' }, tableName, w));
  eq(workOrderLevel.map((group) => group.key), ['top', 'on', 'related', 'cant']);
  const workOrderColumns = workOrderLevel.filter((group) => group.key === 'on')[0].options;
  assert.ok(workOrderColumns.some((one) => one.column === 'fsdemo_requestedby' && one.kind === 'column' && !one.disabled), 'a lookup is a choice: a territory can be a record');
  assert.ok(columns.some((one) => one.column === 'fsdemo_areas'), 'a text column is a choice');
  // No "Not used" and no fixed value on a card; the work item's territory offers "Not used" and no rows.
  eq(card.filter((group) => group.key === 'top'), []);
  const workLevel = level(false, support.work, { ...of, optional: true, noneSub: 'No territory is read.' });
  eq(workLevel.map((group) => group.key), ['top', 'on']);
  eq(workLevel[0].options.map((one) => [one.kind, one.sub, one.picked]), [['notUsed', 'No territory is read.', true]]);
  // Each refusal by its code; a code the page has no words for shows the server's reason.
  const refusedColumn = (code) => page.columnFit({ logicalName: 'x', displayName: 'X', type: 'choices', refused: 'The server’s.', refusedCode: code }, fit(false, support.work), true, tableName, w);
  eq(refusedColumn('territory_one_value'), { disabled: true, reason: 'It holds several values, and the territory here is one value.' });
  eq(refusedColumn('territory_lookup_to_resource_table'), { disabled: true, reason: 'It points to the resource table: a resource, not a territory.' });
  eq(refusedColumn('something_new'), { disabled: true, reason: 'The server’s.' });
  eq(page.columnFit({ logicalName: 'd', displayName: 'D', type: 'dateTime' }, fit(true, support.card), true, tableName, w), null, 'a column of a type a territory cannot read is left out');
  eq(['territory_lookup_to_work_table', 'territory_lookup_is_owner', 'territory_table_no_column'].map((code) => page.territoryRefusal(code, 'x', 'technician', w)), ['It points to the work table: work, not a territory.', 'It ties each row to the record it belongs to.', 'No text, choice or lookup column that can hold a territory.']);
  assert.equal(page.territoryRefusal('path_too_deep', 'x', 'technician', w), 'Its columns are more than 3 steps from the technician.');
  // The modifiers dialog: the work item's territory is one value, so Split into a list says why it is not offered.
  assert.equal(page.refusedNote({ refused: [{ modifier: 'split', code: 'territory_one_value', reason: 'The server’s.' }] }, 'split', w), 'The territory here is one value, so it can’t be split into a list.');

  // What changes: one line for a card by its position, one for each choice, one for the work item's territory.
  const said = (territory) => page.saidText({ kind: 'territoryCard', territory }, true, 'en-GB', w, 'technician', 'work order', '/resources/territories/0');
  const columnSaid = (name, steps = [], more = {}) => ({ path: { steps: steps.map(() => ({ lookup: 'x' })), column: 'x' }, stepNames: steps, displayName: name, ...more });
  assert.equal(said({ meaning: 'worksIn', value: { column: columnSaid('Territory', ['Technician territories']) }, table: { logicalName: 't', displayName: 'Technician territories' } }), 'Works in: Technician territories › Territory · every row counts');
  assert.equal(said({ meaning: 'prefers', value: { column: columnSaid('Areas'), modifiers: [{ modifier: { trim: {} } }] } }), 'Prefers: ' + page.valueSaid({ column: columnSaid('Areas'), modifiers: [{ modifier: { trim: {} } }] }, 'en-GB', w));
  assert.equal(said({}), 'Not set: Not set');
  assert.equal(said({ meaning: 'doesntWorkIn', value: { column: columnSaid('Territory', ['Gone']) }, table: { logicalName: 't', displayName: 'Gone', missing: true } }), 'Doesn’t work in: Gone (no longer exists) · every row counts');
  eq(['anywhere', 'noWorkWithTerritory', 'anyResource', 'notReady', undefined].map((choice) => page.saidText({ kind: 'choice', choice }, true, 'en-GB', w, 'technician', 'work order', '/work/noTerritory')), ['Works anywhere', 'Takes no work that has a territory', 'It can go to any technician', 'Not ready', 'Not set']);
  eq([page.changeLabel({ place: '/resources/territories/1', step: 'resources', setting: 'territoryCard' }, REVIEW_NAMES, w), page.changeLabel({ place: '/resources/noWorksIn', step: 'resources', setting: 'noWorksIn' }, REVIEW_NAMES, w), page.changeLabel({ place: '/work/territory', step: 'work', setting: 'workTerritory' }, REVIEW_NAMES, w), page.changeLabel({ place: '/work/noTerritory', step: 'work', setting: 'noTerritory' }, REVIEW_NAMES, w)], ['Territories: Territory 2', 'A technician with no Works in territory', 'Territory', 'A work order with no territory']);
  eq([page.saidMissing({ kind: 'territoryCard', territory: { table: { logicalName: 't', displayName: 'T', missing: true } } }), page.saidMissing({ kind: 'territoryCard', territory: { value: { column: columnSaid('X', [], { missing: true }) } } }), page.saidMissing({ kind: 'territoryCard', territory: { value: { column: columnSaid('X') } } })], [true, true, false]);

  // Review's list and record dialog read a record's territories, or refuse an answer that is not whole.
  const resourceLine = { id: 'r', name: 'Ana', status: 'ready', causes: [], territories: { worksIn: 2, prefers: 1, doesntWorkIn: 1 } };
  eq(page.recordPageOf({ list: { on: 'resource', records: [resourceLine], named: 1, matching: 1 } }, 'resource', true).records[0].territories, { worksIn: 2, prefers: 1, doesntWorkIn: 1 });
  assert.equal(page.recordPageOf({ list: { on: 'resource', records: [{ ...resourceLine, territories: { worksIn: 2 } }], named: 1, matching: 1 } }, 'resource', true), null);
  const workLine = { id: 'w', name: 'WO-1001', status: 'ready', causes: [], territory: { key: 'k', name: 'North' } };
  eq(page.recordPageOf({ list: { on: 'work', records: [workLine], named: 1, matching: 1 } }, 'work', true).records[0].territory, { key: 'k', name: 'North' });
  assert.equal(page.recordPageOf({ list: { on: 'work', records: [{ ...workLine, territory: 'North' }], named: 1, matching: 1 } }, 'work', true), null);
  const result = caseOf('check-result', 'territories-section').samples.resource.territoryResult;
  const detail = { on: 'resource', record: { id: 'r', name: 'Ana' }, status: 'ready', causes: [], values: [], territories: result };
  eq(page.recordDetailOf({ record: detail }, 'resource', 'r').territories.meanings.map((one) => one.meaning), ['worksIn', 'prefers', 'doesntWorkIn']);
  assert.equal(page.recordDetailOf({ record: { ...detail, territories: { meanings: [] } } }, 'resource', 'r'), null);
  assert.equal(page.recordDetailOf({ record: { ...detail, territories: undefined } }, 'resource', 'r').territories, undefined);

  // Review's status line in a mode that plans: the records need attention before Auto Schedule can plan them. None keeps its sentence.
  const read = plain(page.reviewAnswerOf(CHANGES));
  const many = { ...read, counts: { resources: { total: 4, ready: 3, notReady: 1 }, work: { total: 43, ready: 41, notReady: 2 } } };
  eq(page.reviewLine(read, false, '', w, true), { tone: 'warn', text: 'You can activate. 1 record needs attention before Auto Schedule can plan it.', link: '' });
  eq(page.reviewLine(many, false, '', w, true), { tone: 'warn', text: 'You can activate. 3 records need attention before Auto Schedule can plan them.', link: '' });
  eq(page.reviewLine(many, false, '', w, false), { tone: 'warn', text: 'You can activate. 3 records need attention.', link: '' });
  eq(page.reviewLine(many, true, '', w, true).text, 'This setup is active. 3 records need attention.');
  // The heading in a mode that plans reads the whole check's counts: a record with two problems counts once there.
  eq(page.badgesOf(page.modelOf({ schedulerName: 'S', state: 'draft', draft: { config: FIXED }, draftRevision: 'r1' }), w, page.wholeHealth({ state: 'done', key: 'k', answer: many, failure: null })).map((one) => [one.key, one.text]), [['attention', '3 need attention']]);
  eq(page.badgesOf(page.modelOf({ schedulerName: 'S', state: 'draft', draft: { config: FIXED }, draftRevision: 'r1' }), w, page.wholeHealth(page.NO_WHOLE)).map((one) => one.key), ['draft'], 'with no whole check for the draft as it stands the heading says Draft');
});

test('Review: the columns of All records follow the mode and travel, and a cell says the value or what is wrong', () => {
  const eq = (found, expected, message) => assert.deepEqual(plain(found), expected, message);
  const col = (column) => ({ path: { steps: [], column } });
  const draft = (mode, travel, more = {}) => ({ schemaVersion: 1, resourceTable: 'fsdemo_technician', workTable: 'fsdemo_workorder', mode, travel: { on: travel }, ...more });
  const none = { skills: false, preferences: false, territories: false, territory: false };
  const all = { skills: true, preferences: true, territories: true, territory: true };
  // The three modes' fields as the server answers them (AdapterModes.Mode in AdapterDescribePlugin.cs): what uses each, and when it shows.
  const read = (field, when = 'always', required = true) => ({ field, required, use: 'read', usedBy: 'autoSchedule', accepts: [], columnTypes: [], fixedValue: true, modifiers: true, when });
  const written = (field, use, required = true) => ({ field, required, use, usedBy: 'boardAndAutoSchedule', accepts: [], columnTypes: [], fixedValue: false, modifiers: false, when: 'always' });
  const names = [read('name'), read('group', 'always', false), read('subgroup', 'always', false)];
  const planning = (mode) => {
    const ranged = mode === 'dateRange';
    return {
      mode, travel: true, autoSchedule: true,
      resourceFields: [...names, read('startLatitude', 'travelOn'), read('startLongitude', 'travelOn'), read('endLatitude', 'endLocationOther'), read('endLongitude', 'endLocationOther'), read('timeZone', 'always', false)],
      workFields: [read('label'), written('assignment', 'written'), ranged ? written('start', 'written') : read('start'), ranged ? written('end', 'written') : read('end'), written('pinned', 'readAndWritten', false), ...(ranged ? [read('duration'), read('windowStart'), read('windowEnd')] : []), read('latitude', 'travelOn'), read('longitude', 'travelOn'), ...(ranged ? [read('overhead', 'travelOn', false)] : []), read('priority', 'always', false), read('timeZone', 'always', false)],
    };
  };
  const MODES = [{ mode: 'none', travel: false, autoSchedule: false, resourceFields: names, workFields: [read('label'), written('assignment', 'written'), read('start'), read('end'), written('pinned', 'readAndWritten', false)] }, planning('fixedDate'), planning('dateRange')];
  const columns = (side, mode, travel, carried = none) => page.listColumns(side, draft(mode, travel), MODES, carried);

  // The column set per mode and travel setting (setup-pages.md section 11), from the fields the server says each mode shows.
  // None reads a work item's times as Fixed date does: When, Assigned now and Pinned, and never the coordinates.
  eq([columns('resources', 'none', true), columns('work', 'none', true)], [[], ['when', 'assignedNow', 'pinned']]);
  eq([columns('resources', 'fixedDate', true), columns('resources', 'fixedDate', false)], [['startLocation', 'endLocation'], []]);
  eq([columns('resources', 'dateRange', true), columns('resources', 'dateRange', false)], [['startLocation', 'endLocation'], []]);
  eq(columns('work', 'fixedDate', true), ['when', 'assignedNow', 'coordinates', 'pinned']);
  eq(columns('work', 'fixedDate', false), ['when', 'assignedNow', 'pinned']);
  eq(columns('work', 'dateRange', true), ['duration', 'timeWindow', 'coordinates', 'pinned']);
  eq(columns('work', 'dateRange', false), ['duration', 'timeWindow', 'pinned']);
  // The counts the list carries sit where they did: the skills after the values, Pinned last.
  eq(columns('resources', 'fixedDate', true, all), ['startLocation', 'endLocation', 'skills', 'territories']);
  eq(columns('work', 'fixedDate', true, all), ['when', 'assignedNow', 'coordinates', 'skills', 'preferences', 'territory', 'pinned']);
  eq(columns('work', 'none', false, { ...none, skills: true }), ['when', 'assignedNow', 'skills', 'pinned']);
  // Every value column has its fields and a heading in every language.
  for (const column of ['startLocation', 'endLocation', 'when', 'assignedNow', 'duration', 'timeWindow', 'coordinates', 'pinned']) {
    assert.ok(page.LIST_COLUMN_FIELDS[column].length > 0, column);
    for (const [lang, words] of Object.entries(page.WORDS)) assert.ok(words[page.LIST_COLUMN_WORDS[column]], lang + ' ' + column);
  }
  eq([w.rvStartLocation, w.endLocation, w.rvWhen, w.rvAssignedNow, w.f_duration, w.rvTimeWindow, w.rvCoordinates, w.f_pinned], ['Start location', 'End location', 'When', 'Assigned now', 'Duration', 'Time window', 'Coordinates', 'Pinned']);
  assert.equal(page.LIST_NARROW_WIDTH, 640);

  // A list's values are read whole or not at all.
  const listed = caseOf('check-result', 'whole-draft-list-values');
  const lines = plain(page.recordPageOf(listed, 'work', true)).records;
  eq(lines.map((line) => line.values.length), [6, 6]);
  const broken = (values) => page.recordPageOf({ ...listed, list: { ...listed.list, records: [{ ...listed.list.records[0], values }] } }, 'work', true);
  assert.equal(broken([{ place: '/work/fields/start' }]), null, 'a value with no final value');
  assert.equal(broken([{ place: '/work/fields/start', final: { text: 'Empty' }, problem: { code: 'value_empty' } }]), null, 'a problem with no sentence');
  assert.equal(broken('none'), null);
  assert.notEqual(broken([]), null);

  // Fixed date with travel: the cells of one work item, as the record dialog words each value.
  const fixedWork = { label: col('fsdemo_name'), assignment: col('fsdemo_assignedtechnician'), start: col('fsdemo_scheduledstart'), end: col('fsdemo_scheduledend'), latitude: col('fsdemo_latitude'), longitude: col('fsdemo_longitude') };
  const fixed = draft('fixedDate', true, { resources: { endLocation: 'sameAsStart', fields: { name: col('fsdemo_name'), startLatitude: col('fsdemo_homelatitude'), startLongitude: col('fsdemo_homelongitude') } }, work: { fields: fixedWork } });
  const cell = (column, record, config = fixed, side = 'work', words = w) => page.lineCell(column, side, record, config, MODES, 'en-GB', words, REVIEW_NAMES);
  // The sentence breaks at one place, before the end: each moment stays whole and the word between them stays with the start.
  eq(cell('when', lines[0]), { tone: 'value', text: '21 Oct 2026, 09:00 to 21 Oct 2026, 10:00' });
  for (const [lang, words] of Object.entries(page.WORDS)) assert.equal(cell('when', lines[0], fixed, 'work', words).text.split(' ').length, 2, lang);
  assert.equal(cell('when', lines[0], fixed, 'work', page.WORDS.fr).text.indexOf('Du 21'), 0);
  eq(cell('assignedNow', lines[0]), { tone: 'value', text: 'Ben' });
  eq(cell('coordinates', lines[0]), { tone: 'value', text: '52.487, 13.425' });
  // Pinned is optional and this draft does not set it: Not used. Once set: Yes or No in the page's words, Empty when the column is empty.
  eq(cell('pinned', lines[0]), { tone: 'soft', text: 'Not used' });
  const pinned = draft('fixedDate', true, { work: { fields: { ...fixedWork, pinned: col('fsdemo_pinned') } } });
  eq([cell('pinned', lines[0], pinned), cell('pinned', lines[1], pinned)], [{ tone: 'value', text: 'Yes' }, { tone: 'soft', text: 'Empty' }]);
  assert.equal(cell('pinned', lines[0], pinned, 'work', page.WORDS.de).text, page.WORDS.de.yes);
  // A start that is empty is the record's problem: When says so and shows no half of a time. No one assigned: Empty.
  eq(cell('when', lines[1]), { tone: 'problem', text: 'Empty' });
  eq(cell('assignedNow', lines[1]), { tone: 'soft', text: 'Empty' });
  // None: the server answers a work item with no Start and no End as ready, its two values empty with no problem (it is
  // unscheduled). When then says Empty softly, with no warning mark: the page holds no rule of its own, it words the answer.
  const noneWork = draft('none', false, { work: { fields: { label: col('fsdemo_name'), assignment: col('fsdemo_assignedtechnician'), start: col('fsdemo_scheduledstart'), end: col('fsdemo_scheduledend') } } });
  const emptyValue = (key) => ({ place: '/work/fields/' + key, final: { text: 'Empty' } });
  const noTime = { ...lines[1], status: 'ready', causes: [], values: [emptyValue('assignment'), emptyValue('start'), emptyValue('end')] };
  eq(cell('when', noTime, noneWork), { tone: 'soft', text: 'Empty' });
  // A start with no end is the record's problem in None too, as the server answers it.
  const startOnly = { ...noTime, status: 'notReady', values: [lines[0].values.filter((one) => one.place === '/work/fields/start')[0], { ...emptyValue('end'), problem: { code: 'value_empty', sentence: 'End is empty.' } }] };
  eq(cell('when', startOnly, noneWork), { tone: 'problem', text: 'Empty' });
  // The server names the field that has a value: the cell says so, apart from the unscheduled item's soft Empty.
  const startNamed = { ...startOnly, values: [startOnly.values[0], { ...emptyValue('end'), problem: { code: 'value_empty', sentence: 'End is empty, and Start isn’t.', parameters: [{ name: 'with', value: 'start' }] } }] };
  eq(cell('when', startNamed, noneWork), { tone: 'problem', text: 'Empty, but Start has a value' });
  // A value a modifier cannot read says its problem, never an empty cell; a code the page has no words for says the server's sentence.
  const unread = { ...lines[0], values: [{ place: '/work/fields/start', final: { text: 'Empty' }, problem: { code: 'a_code_of_later', sentence: 'The server’s sentence.' } }, lines[0].values[2]] };
  eq(cell('when', unread), { tone: 'problem', text: 'The server’s sentence.' });
  // While setup problems remain a line carries no values, and a field that is not set up has none: a dash.
  eq(cell('when', { ...lines[0], values: undefined }), { tone: 'soft', text: '–' });
  eq(cell('coordinates', lines[0], draft('fixedDate', true, { work: { fields: { ...fixedWork, longitude: undefined } } })), { tone: 'soft', text: '–' });

  // The resources: the start location, and the end location as the setup says it.
  const ana = { id: 'r', name: 'Ana', status: 'ready', causes: [], values: [{ place: '/resources/fields/startLatitude', final: { type: 'number', text: '52.52' } }, { place: '/resources/fields/startLongitude', final: { text: 'Empty' }, problem: { code: 'value_empty', sentence: 'Start longitude is empty.' } }] };
  eq(cell('startLocation', ana, fixed, 'resources'), { tone: 'problem', text: '52.52, Empty' });
  eq(cell('endLocation', ana, fixed, 'resources'), { tone: 'soft', text: 'Same as the start' });
  eq(cell('endLocation', ana, draft('fixedDate', true, { resources: { fields: fixed.resources.fields } }), 'resources'), { tone: 'soft', text: '–' }, 'the end location is not picked yet');
  const otherEnd = draft('fixedDate', true, { resources: { endLocation: 'otherColumns', fields: { ...fixed.resources.fields, endLatitude: col('a'), endLongitude: col('b') } } });
  const chloe = { id: 'c', name: 'Chloe', status: 'notReady', causes: [], values: ['startLatitude', 'startLongitude', 'endLatitude', 'endLongitude'].map((key) => ({ place: '/resources/fields/' + key, final: { text: 'Empty' }, problem: { code: 'value_empty', sentence: key + ' is empty.' } })) };
  eq([cell('startLocation', chloe, otherEnd, 'resources'), cell('endLocation', chloe, otherEnd, 'resources')], [{ tone: 'problem', text: 'Empty' }, { tone: 'problem', text: 'Empty' }], 'the same word for both coordinates is said once');

  // Date range: the length, and the time window's two ends as the record dialog words them, one to a line.
  const range = draft('dateRange', false, { work: { fields: { label: col('fsdemo_name'), duration: col('d'), windowStart: col('s'), windowEnd: { ...col('e'), endDateIncluded: true } } } });
  const job = { id: 'w', name: 'WO-1', status: 'ready', causes: [], values: [{ place: '/work/fields/duration', final: { type: 'duration', text: '1 h 30 min' } }, { place: '/work/fields/windowStart', final: { type: 'dateTime', text: '2026-11-18T09:00' } }, { place: '/work/fields/windowEnd', final: { type: 'date', text: '2026-11-20' } }] };
  eq(cell('duration', job, range), { tone: 'value', text: '1 h 30 min' });
  eq(cell('timeWindow', job, range), { tone: 'value', text: '18 Nov 2026, 09:00', second: '20 Nov 2026, whole day' });
  eq(cell('pinned', job, range), { tone: 'soft', text: 'Not used' });

  // The record dialog and the preview list a meaning's territories the same way: the names of one card together, then the card.
  const meaning = { meaning: 'worksIn', cards: [0, 1], state: 'named', count: 3, territories: [{ key: 'n', name: 'North', cards: [0] }, { key: 's', name: 'South', cards: [0] }, { key: 'e', name: '', cards: [0, 1] }] };
  eq(page.territoryGroups(meaning, w), ['North, South (Territory 1)', '(No name) (Territory 1, Territory 2)'.replace('(No name)', w.noName)]);

  // The removed toast names the card by its number and its meaning (the cards renumber after a removal), and the three problems of one kind keep their names, in every language.
  assert.equal(page.fill(w.trRemoved, { n: '2', meaning: w.trPrefers }), 'Territory 2 (Prefers) removed.');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    assert.ok(words.trRemoved.includes('{n}') && words.trRemoved.includes('{meaning}') && !words.trRemoved.includes('{name}'), lang);
    assert.ok(words.trpKindText.includes('{other}') && words.trpKindRecord.includes('{other}'), lang);
    for (const name of ['{tableName}', '{other}', '{otherTableName}']) assert.ok(words.trpTableDiffers.includes(name), lang + ' ' + name);
    assert.ok(words.rvFromTo.includes('{start}') && words.rvFromTo.includes('{end}'), lang);
    for (const key of ['wtSeenAny', 'wtSeenNotReady', 'wtSeenNotStated']) assert.ok(words[key].includes('{name}'), lang + ' ' + key);
    assert.ok(words.wtSeenAny.includes('{resource}'), lang);
  }
});

// Colour (slice S12d; setup-pages.md sections 7.2, 8.2, 11 and 12): a value that is no hex colour is a warning.
test('Colour: a value that is no hex colour is worded in every language, and a warning is no state of its row', () => {
  assert.equal(page.RECORD_WORDS.color_not_hex, 'rpColorNotHex');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    const said = page.recordProblemText('color_not_hex', [{ name: 'field', value: 'color' }, { name: 'value', value: 'red' }], 'the server sentence', words, {});
    assert.notEqual(said, 'the server sentence', lang);
    assert.ok(said.includes('#0078d4'), lang + ': the phrase shows what a hex colour looks like');
    for (const key of ['f_color', 'i_colorResource', 'i_colorWork', 'n_colorResource', 'n_colorWork', 'rvWarningsOf', 'rvWarningsNote', 'rvWarningsNoteRun']) assert.ok(words[key], lang + ' ' + key);
    // The customer's own words for the tables are put in, never written out.
    assert.ok(words.i_colorResource.includes('{resource}') && words.n_colorResource.includes('{resource}'), lang);
    assert.ok(words.i_colorWork.includes('{work}') && words.n_colorWork.includes('{work}'), lang);
    assert.ok(words.rvWarningsOf.includes('{records}'), lang);
  }
  // The group of a warning carries no value: the phrase needs none.
  assert.equal(page.recordProblemText('color_not_hex', undefined, 'the server sentence', page.ENGLISH, {}), 'Not a hex colour like #0078d4');
  // A row whose only groups are warnings counts none of them: its state is done, as a row with no record problem.
  assert.equal(page.rowState([], 0, true, true), 'done');
  assert.equal(page.rowState([], 1, true, true), 'attention');
  // Its mark is not the tick while a warning is said on it: the outline warning Review uses for records with a warning.
  assert.equal(page.rowMark('done', 1), 'warned');
  assert.equal(page.rowMark('done', 0), 'done');
  // A row to fix, to set or with records not ready keeps its own mark, with a warning too; a row with no state has none.
  assert.deepEqual(['fix', 'set', 'attention', 'unchecked', ''].map((kind) => page.rowMark(kind, 2)), ['fix', 'set', 'attention', 'unchecked', '']);
  for (const lang of Object.keys(page.WORDS)) assert.ok(page.WORDS[lang].rowWarned, lang + ' rowWarned');
  assert.equal(page.markWord('warned', page.ENGLISH), 'Warning');
  assert.equal(page.markWord('done', page.ENGLISH), 'Done');
});

test('Clock: every time on the page follows the scheduler’s Time format, compact, and none is written without one', () => {
  // A 12-hour clock as the board's formatClock writes it (Matt 2026-11-20: "compact is better").
  const twelve = { format: '12', text: (hours, minutes) => `${hours % 12 === 0 ? 12 : hours % 12}${minutes === 0 ? '' : ':' + String(minutes).padStart(2, '0')}${hours < 12 ? 'am' : 'pm'}` };
  try {
    page.PAGE_CLOCK.now = twelve;
    assert.equal(page.clockText('08:30', w), '8:30am');
    // The end of a day is Midnight on a 12-hour clock, 24:00 on a 24-hour one.
    assert.equal(page.clockText('24:00', w), 'Midnight');
    assert.equal(page.clockRange('13:00', '17:00', w), '1pm-5pm');
    assert.equal(page.dayResultText({ date: '2026-11-16', result: 'available', available: [{ start: '08:00', end: '12:00' }, { start: '13:00', end: '24:00' }] }, w), 'Available 8am-12pm, 1pm-Midnight');
    assert.equal(page.sinceText('2026-11-16T08:15:42Z', 'Europe/Berlin', 'en-GB', w), '16 Nov 2026, 9:15am');
    assert.equal(page.shownText({ type: 'dateTime', text: '2026-11-18T14:00' }, undefined, false, 'en-GB', w), '18 Nov 2026, 2pm');
    page.PAGE_CLOCK.now = twentyFour;
    assert.equal(page.clockText('24:00', w), '24:00');
    // No clock, no time: a time written before the mount set one is a defect, never a borrowed format.
    page.PAGE_CLOCK.now = undefined;
    assert.throws(() => page.clockText('08:00', w), /hour format/);
  } finally {
    page.PAGE_CLOCK.now = twentyFour;
  }
});

test('Fields: the travel field takes a direct writable multiline column of the length the server asks, used by no other field, and is required while travel is on', () => {
  // The field as the server lists it (AdapterModes, FieldSupport): written, required, shown while travel is on, multiline, at least 2,000 characters.
  const travel = { field: 'travel', required: true, use: 'written', usedBy: 'board', accepts: ['text'], columnTypes: ['text'], fixedValue: false, modifiers: false, when: 'travelOn', multiline: true, minLength: 2000 };
  const label = { field: 'label', required: true, use: 'read', usedBy: 'board', accepts: ['text'], columnTypes: ['text'], fixedValue: false, modifiers: true, when: 'always' };
  const modes = [{ mode: 'fixedDate', travel: true, autoSchedule: true, resourceFields: [], workFields: [label, travel] }];
  const config = (on, fields) => ({ mode: 'fixedDate', travel: { on }, work: { fields } });
  // Shown, and required, only while the setup plans travel.
  eq(page.fieldsShown('work', config(true, {}), modes).map((one) => one.field + (one.required ? '*' : '')), ['label*', 'travel*']);
  eq(page.fieldsShown('work', config(false, {}), modes).map((one) => one.field), ['label']);
  // The columns other fields of the table use directly, each with that field's label; a related column is no clash.
  const used = page.columnsUsed(config(true, { label: { path: { steps: [], column: 'fsdemo_notes' } }, latitude: { path: { steps: [{ lookup: 'fsdemo_servicelocation' }], column: 'fsdemo_travel' } }, travel: { path: { steps: [], column: 'fsdemo_travel' } } }), 'work', 'travel', (field) => w['f_' + field]);
  eq(used, { fsdemo_notes: w.f_label });
  const fit = { field: 'travel', accepts: ['text'], columnTypes: ['text'], written: true, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', multiline: true, minLength: { least: 2000, reason: page.tooShortText(2000, w, 'en-GB') }, usedBy: used };
  const column = (name, more) => ({ logicalName: name, displayName: name, type: 'text', validForUpdate: true, ...more });
  const fits = (one, direct = true) => plain(page.columnFit(one, fit, direct, tableName, w));
  // Offered: a direct, writable multiline column of 2,000 characters or more.
  eq(fits(column('fsdemo_travel', { multiline: true, maxLength: 2000 })), { disabled: false, reason: '' });
  eq(fits(column('new_log', { multiline: true, maxLength: 1048576 })), { disabled: false, reason: '' });
  // Not offered: a single-line text column, a related record's column, another type.
  assert.equal(page.columnFit(column('fsdemo_name', { maxLength: 4000 }), fit, true, tableName, w), null);
  assert.equal(page.columnFit(column('fsdemo_travel', { multiline: true, maxLength: 2000 }), fit, false, tableName, w), null);
  assert.equal(page.columnFit(column('new_count', { type: 'wholeNumber' }), fit, true, tableName, w), null);
  // Shown disabled with its reason: too short, read-only, used by another field.
  eq(fits(column('new_short', { multiline: true, maxLength: 1999 })), { disabled: true, reason: 'Pick a column that holds at least 2,000 characters.' });
  eq(fits(column('new_locked', { multiline: true, maxLength: 4000, validForUpdate: false })), { disabled: true, reason: w.readOnlyColumn });
  eq(fits(column('fsdemo_notes', { multiline: true, maxLength: 4000 })), { disabled: true, reason: 'Already used for ' + w.f_label + '.' });
  assert.equal(page.tooShortText(2000, page.WORDS.de, 'de-DE'), 'Wählen Sie eine Spalte mit mindestens 2.000 Zeichen.');
  // The server's codes for the field, in the page's words and every language: too short, not multiline, the same column as another field.
  const problem = (code, parameters) => ({ code, place: '/work/fields/travel/path', kind: 'toFix', sentence: 'The server’s English sentence.', parameters: Object.entries(parameters).map(([name, value]) => ({ name, value })) });
  assert.equal(page.fieldProblemText(problem('column_too_short', { field: 'travel', column: 'fsdemo_notes', columnName: 'Notes', maxLength: '1999', minLength: '2000' }), w.f_travel, w, 'en-GB'), 'Pick a column that holds at least 2,000 characters.');
  assert.equal(page.fieldProblemText(problem('column_not_multiline', { field: 'travel', column: 'fsdemo_estimatedtime', columnName: 'Estimated time' }), w.f_travel, w), 'Estimated time isn’t a multiline text column. Pick a multiline text column.');
  assert.equal(page.fieldProblemText(problem('same_column_twice', { column: 'fsdemo_name', other: 'label' }), w.f_travel, w), 'Already used for ' + w.f_label + '.');
  assert.equal(page.fieldProblemText(problem('same_column_twice', { column: 'new_x', other: 'start' }), 'End', w), w.sameColumnTwice);
  for (const [language, words] of Object.entries(page.WORDS)) {
    for (const key of ['f_travel', 'i_travel', 'p_travel', 'tooShort', 'columnNotMultiline', 'colMemo', 'emptyTravel']) assert.ok(words[key], `${language} ${key}`);
    // A multiline text column is worded as one, not as a single line of text.
    assert.equal(page.typeWord(column('fsdemo_notes', { multiline: true }), words), words.colMemo, language);
    assert.equal(page.typeWord(column('fsdemo_name'), words), words.colText, language);
    assert.notEqual(page.fieldProblemText(problem('column_not_multiline', { columnName: 'X' }), 'T', words), 'The server’s English sentence.', language);
  }
  // Not set while travel is on: the row's own sentence.
  assert.equal(w.p_travel, 'Pick the column Chrona saves travel in.');
});

test('A picker draws at most the first 50 choices of a group, keeps the picked one, and says that more are there', () => {
  const w = page.ENGLISH;
  const option = (n, picked = false) => ({ id: 'c' + n, kind: 'step', label: 'Table ' + n, sub: '', target: '', reason: '', disabled: false, picked, trail: ['~t' + n], column: '', rows: true });
  // A real environment's user has 3,368 related tables: the level lists them all, the picker draws 50.
  const many = { key: 'rows', heading: 'Rows', reason: '', note: 'Any row', options: Array.from({ length: 3368 }, (_, n) => option(n, n === 2000)) };
  const few = { key: 'on', heading: 'On', reason: '', note: '', options: [option(1), option(2)] };
  const [cut, kept] = page.shownGroups([many, few], w);
  assert.equal(page.GROUP_SHOWN, 50);
  same(cut.options.map((one) => one.id), Array.from({ length: 50 }, (_, n) => 'c' + n).concat(['c2000']));
  assert.equal(cut.more, 'The first 50 matches show. Type more to narrow the list.');
  assert.equal(cut.note, 'Any row');
  assert.equal(kept, few, 'a group of 50 or fewer is drawn whole');
  assert.deepEqual([...page.listedMore([{ table: 'a' }, { table: 'b' }, { table: 'a' }])], ['a']);
});

test('A level read in pages: its related tables drawn as they come, each saying twice; a step into one not yet paged', () => {
  const w = page.ENGLISH;
  const option = (n) => ({ id: 'c' + n, kind: 'step', label: 'Table ' + n, sub: '', target: '', reason: '', disabled: false, picked: false, trail: ['~t' + n], column: '', rows: true });
  const rows = { key: 'rows', heading: 'Rows', reason: '', note: '', options: Array.from({ length: 60 }, (_, n) => option(n)) };
  // A group read in pages is never cut: its end row asks for the next page.
  assert.equal(page.shownGroups([rows], w, 'rows')[0].options.length, 60);
  // A step into a related table the level has not paged to is named by the step itself.
  const head = { logicalName: 'systemuser', displayName: 'User', displayCollectionName: 'Users', columns: [], relationships: [{ kind: 'lookup', table: 'businessunit', lookup: 'businessunitid', displayName: 'Business Unit' }], rowsApart: true };
  same(page.relationOf(head, page.rowsEntry('new_bulk', 'createdby')), { kind: 'rows', table: 'new_bulk', lookup: 'createdby', displayName: '' });
  assert.equal(page.relationOf(Object.assign({}, head, { rowsApart: undefined }), page.rowsEntry('new_bulk', 'createdby')), null);
  // A filter line's level: the pages so far, each table's twice from the server, in the server's order; the group stays while its pages come.
  const fit = { field: 'filter', accepts: [], columnTypes: [], written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '', filter: true };
  const of = { optional: false, noneSub: '', fixed: false, fieldLabel: 'Column', value: null, keepCase: false };
  const paged = Object.assign({}, head, { relationships: head.relationships.concat([{ kind: 'rows', table: 'new_b', lookup: 'createdby', displayName: 'B rows', twice: true }, { kind: 'rows', table: 'new_a', lookup: 'createdby', displayName: 'A rows' }]) });
  const level = page.levelOf('systemuser', [], { systemuser: { state: 'done', table: paged, failure: null } }, fit, of, (table) => table, w);
  const kids = level.find((group) => group.key === 'rows');
  same(kids.options.map((one) => one.label + (one.sub ? ' (' + one.sub + ')' : '')), ['B rows (by createdby)', 'A rows']);
  const empty = page.levelOf('systemuser', [], { systemuser: { state: 'done', table: head, failure: null } }, fit, of, (table) => table, w);
  same(empty.find((group) => group.key === 'rows').options, []);
});

test('A skill part, a preference and a territory card read their related tables in pages: server order, refusals and twice as answered', () => {
  const w = page.ENGLISH;
  const of = { optional: false, noneSub: '', fixed: false, fieldLabel: 'Part', value: null, keepCase: false };
  const base = { field: 'part', accepts: [], columnTypes: [], written: false, resourceTable: 'fsdemo_technician', taken: '', takenBy: '' };
  const head = { logicalName: 'systemuser', displayName: 'User', displayCollectionName: 'Users', columns: [], relationships: [], rowsApart: true };
  const paged = Object.assign({}, head, { relationships: [{ kind: 'rows', table: 'new_b', lookup: 'createdby', displayName: 'B rows', twice: true, refused: 'B rows has no text or choice column.', refusedCode: 'skill_table_no_text' }, { kind: 'rows', table: 'new_a', lookup: 'createdby', displayName: 'A rows' }] });
  const rowsOf = (fit, table, trail) => page.levelOf('systemuser', trail || [], { systemuser: { state: 'done', table: table, failure: null } }, fit, of, (name) => name, w).find((group) => group.key === 'rows');
  const skill = Object.assign({}, base, { skill: { resource: 'Technician', work: 'Work order', locked: false, lockNote: '' } });
  // As the pages come, in their order: a refused table keeps its place, disabled with its reason; twice as the server says.
  const kids = rowsOf(skill, paged);
  same(kids.options.map((one) => one.label + (one.disabled ? ' off' : '') + (one.sub ? ' (' + one.sub + ')' : '')), ['B rows off (by createdby)', 'A rows']);
  // Before the first page the group stands with no choices: the picker draws its end row.
  same(rowsOf(skill, head).options, []);
  same(rowsOf(skill, head).note, '');
  // Once another part reads a table's rows, the note stands on every level read in pages.
  const locked = Object.assign({}, skill, { skill: Object.assign({}, skill.skill, { locked: true, lockNote: 'Another part reads Qualifications.' }) });
  same(rowsOf(locked, head).note, 'Another part reads Qualifications.');
  // A preference's and a territory card's level the same way.
  for (const fit of [Object.assign({}, base, { preference: true }), Object.assign({}, base, { territory: { rows: true } })]) {
    same(rowsOf(fit, paged).options.map((one) => one.label), ['B rows', 'A rows']);
    same(rowsOf(fit, head).options, []);
  }
});

test('A pick through a step into rows under a level read without them words the related table by its own plural name', () => {
  const head = { logicalName: 'systemuser', displayName: 'User', displayCollectionName: 'Users', columns: [], relationships: [], rowsApart: true };
  const bulk = { logicalName: 'new_bulk', displayName: 'Bulk', displayCollectionName: 'Bulks', columns: [{ logicalName: 'new_code', displayName: 'Code', type: 'text' }], relationships: [] };
  const path = { steps: [{ rows: { table: 'new_bulk', lookup: 'createdby' } }], column: 'new_code' };
  same(page.pathLabels('systemuser', path, { systemuser: { state: 'done', table: head, failure: null }, new_bulk: { state: 'done', table: bulk, failure: null } }), { known: true, deleted: false, steps: ['Bulks'], column: 'Code' });
});

test('A Describe read that gets no answer ends at its timeout as a failed read, never a silent wait', async () => {
  const w = page.ENGLISH;
  const held = page.ASK_TIMEOUT_MS[page.DESCRIBE];
  assert.equal(held, 30000);
  page.ASK_TIMEOUT_MS[page.DESCRIBE] = 20;
  try {
    const silent = () => ({ executeAction: () => new Promise(() => undefined) });
    const answer = await page.ask(silent, page.DESCRIBE, 'calendar', { part: 'sources', table: 'fsdemo_technician' });
    assert.equal(answer.ok, false);
    assert.equal(answer.result.error.code, 'timeout');
    assert.equal(page.failureOf(answer.result, 'tables', w).sentence, w.tablesUnread);
    // An answer within the time is read as it came.
    const quick = () => ({ executeAction: () => Promise.resolve({ ok: true, outputs: { ResultJson: '{"sources":{}}' } }) });
    same(await page.ask(quick, page.DESCRIBE, 'calendar', {}), { ok: true, value: { sources: {} } });
  } finally {
    page.ASK_TIMEOUT_MS[page.DESCRIBE] = held;
  }
});

test('a rows pick says by which lookup also when its parent table was read as a level without rows', () => {
  const rows = (lookup, twice) => ({ kind: 'rows', table: 'fsdemo_skill', lookup, displayName: 'Skills', ...(twice === undefined ? {} : { twice }) });
  const parent = (relationships, rowsApart) => ({ logicalName: 'fsdemo_technician', displayName: 'Technician', displayCollectionName: 'Technicians', columns: [], relationships, ...(rowsApart ? { rowsApart: true } : {}) });
  const child = (lookups) => ({ logicalName: 'fsdemo_skill', displayName: 'Skill', displayCollectionName: 'Skills', columns: [], relationships: lookups.map((lookup) => ({ kind: 'lookup', table: lookup === 'fsdemo_site' ? 'fsdemo_site' : 'fsdemo_technician', lookup, displayName: lookup })) });
  // A table read whole: one entry for each lookup back to it.
  assert.equal(page.rowsTwice(parent([rows('new_tech'), rows('new_backup')]), undefined, 'fsdemo_skill'), true);
  assert.equal(page.rowsTwice(parent([rows('new_tech')]), child(['new_tech', 'new_backup']), 'fsdemo_skill'), false, 'a whole read is the answer');
  // A level read without rows, its page with this table not read: the related table's own lookups answer.
  assert.equal(page.rowsTwice(parent([], true), child(['new_tech', 'new_backup', 'fsdemo_site']), 'fsdemo_skill'), true);
  assert.equal(page.rowsTwice(parent([], true), child(['new_tech', 'fsdemo_site']), 'fsdemo_skill'), false);
  assert.equal(page.rowsTwice(parent([], true), undefined, 'fsdemo_skill'), false, 'nothing read says nothing');
  // A level whose page with this table was read: the page's own word, or both entries.
  assert.equal(page.rowsTwice(parent([rows('new_tech', true)], true), undefined, 'fsdemo_skill'), true);
  assert.equal(page.rowsTwice(parent([rows('new_tech', false)], true), child(['new_tech']), 'fsdemo_skill'), false);
  assert.equal(page.rowsTwice(parent([rows('new_tech'), rows('new_backup')], true), undefined, 'fsdemo_skill'), true);
});

test('required messages after a touch: a missing field is quiet until it is touched or its page was tried', () => {
  // Matt 2026-11-25, on Connect opening with its required messages in red: "yes show them only after touch".
  const fresh = page.UNTOUCHED;
  assert.equal(page.revealShows(fresh, 'connect', 'resource-table'), false, 'a page that just opened shows no missing field');
  // A touch shows that field only, on its page only.
  const touched = page.touchedField(fresh, 'connect', 'resource-table');
  assert.equal(page.revealShows(touched, 'connect', 'resource-table'), true);
  assert.equal(page.revealShows(touched, 'connect', 'mode'), false, 'another field of the page stays quiet');
  assert.equal(page.revealShows(touched, 'resources', 'resource-table'), false, 'the same key on another page stays quiet');
  assert.equal(page.revealShows(fresh, 'connect', 'resource-table'), false, 'the state before is not changed');
  assert.equal(page.touchedField(touched, 'connect', 'resource-table'), touched, 'a second touch is the same state: nothing draws again');
  assert.equal(page.touchedField(touched, 'connect', ''), touched, 'no key is no field');
  // A try to go on shows every missing field of that page, and of no other.
  const tried = page.triedPages(touched, ['connect']);
  assert.equal(page.revealShows(tried, 'connect', 'mode'), true);
  assert.equal(page.revealShows(tried, 'connect', 'any-field'), true);
  assert.equal(page.revealShows(tried, 'work', 'start'), false);
  assert.equal(page.revealShows(tried, 'connect', 'resource-table'), true, 'what was touched stays');
  assert.equal(page.triedPages(tried, ['connect']), tried, 'a second try is the same state');
  // Activate that is off and pressed: every step.
  const all = page.triedPages(fresh, page.STEPS);
  for (const step of page.STEPS) assert.equal(page.revealShows(all, step, 'x'), true, step);
});

test('required messages after a touch: Connect\u2019s missing picks in the page\u2019s order, and only a missing value is held back', () => {
  // The work table is asked for once the resource table is picked: before that its box is off and says to pick that first.
  assert.deepEqual(plain(page.connectMissing({ schemaVersion: 1 })), ['resource-table', 'mode']);
  assert.deepEqual(plain(page.connectMissing({ schemaVersion: 1, resourceTable: 'fsdemo_technician' })), ['work-table', 'mode']);
  assert.deepEqual(plain(page.connectMissing({ schemaVersion: 1, resourceTable: 'fsdemo_technician', mode: 'none' })), ['work-table']);
  assert.deepEqual(plain(page.connectMissing(CONNECTED)), []);
  // A wrong value (toFix) shows at once, quiet or not (AGENTS.md section 0.2); a value still to set waits.
  const found = [{ kind: 'toSet', code: 'field_not_set' }, { kind: 'toFix', code: 'column_not_found' }];
  assert.deepEqual(plain(page.withoutMissing(found, true)), [{ kind: 'toFix', code: 'column_not_found' }]);
  assert.deepEqual(plain(page.withoutMissing(found, false)), found);
  // The footer's reason for Next stays as it was, tied to the button, whatever was touched.
  const first = footer('connect', none(), NOT_READ, { labels: page.stepLabels({ resources: '', work: '' }, w) });
  assert.equal(first.status.text, 'Pick both tables and a planning mode to go on.');
  assert.equal(first.primary.describedBy, 'next-why');
});

// A required skill no resource holds (Matt 2026-11-25, asked whether Review lists it under Needs attention: "ruling is
// yes"): a warning on the work item, counted with the records that need attention, worded in every language.
test('Review: a required skill no resource holds is a warning that counts as attention and is worded in every language', () => {
  const w = page.ENGLISH;
  const names = { resource: 'technician', resources: 'technicians', work: 'work order', works: 'work orders', resourceTable: 'Technician', workTable: 'Work order' };
  const cause = { code: 'skill_nobody_holds', field: 'requiredSkills', place: '/work/requiredSkills', sentence: 'Needs Meter exchange, which no resource holds.', parameters: [{ name: 'skill', value: 'Meter exchange' }], fixes: [], warning: true };
  assert.equal(page.NOBODY_HOLDS, 'skill_nobody_holds');
  // The sentence is whole: no field goes before it, and the resource table's own word is in it.
  assert.equal(page.causeText(cause, names, w), 'Needs Meter exchange, which no technician holds');
  assert.equal(page.causeText({ ...cause, parameters: undefined }, names, w), 'Needs other skills that no technician holds');
  // Every path that words a record's cause ends in recordProblemText: none shows the server's sentence for this cause, with or without the tables' names.
  assert.equal(page.recordProblemText(cause.code, cause.parameters, cause.sentence, w, { resource: 'technician' }), 'Needs Meter exchange, which no technician holds');
  assert.equal(page.skillRecordText(cause, w, { resource: 'technician' }), 'Needs Meter exchange, which no technician holds');
  assert.equal(page.recordProblemText(cause.code, cause.parameters, 'the server sentence', w), 'Needs Meter exchange, which no resource holds', 'the word of the page where it has no name of the table');
  // A skill that holds a placeholder's own signs is put in as it is.
  assert.equal(page.causeText({ ...cause, parameters: [{ name: 'skill', value: '$& {resource}' }] }, names, w), 'Needs $& {resource}, which no technician holds');
  for (const [lang, words] of Object.entries(page.WORDS)) {
    for (const key of ['skrNobodyHolds', 'skrNobodyHoldsOther']) {
      assert.ok(words[key], lang + ' ' + key);
      assert.ok(words[key].includes('{resource}'), lang + ' ' + key + ' names the resource table');
      assert.ok(!/[.!]$/.test(words[key]), lang + ' ' + key + ' ends with no full stop, as the other causes');
    }
    assert.ok(words.skrNobodyHolds.includes('{skill}') && !words.skrNobodyHoldsOther.includes('{skill}'), lang);
    const said = page.causeText(cause, names, words);
    assert.ok(said.includes('Meter exchange') && said.includes('technician') && !said.includes('{'), lang + ': ' + said);
  }

  // The count: the ready work items with such a skill are attention beside the records not ready, never "not ready".
  const answer = (work) => page.reviewAnswerOf({ sequence: 1, scope: { draft: true }, status: { canActivate: true, toSet: 0, toFix: 0 }, setupProblems: [], recordProblems: [{ ...cause, on: 'work', count: 1, records: [{ id: 'a', name: 'WO-3124' }] }], defaultsUsed: [], warnings: [], counts: { resources: { total: 5, ready: 5, notReady: 0 }, work } });
  const one = answer({ total: 121, ready: 120, notReady: 1, nobodyHolds: 1 });
  assert.ok(one, 'the answer is read');
  assert.equal(page.attentionOf(one), 2);
  assert.equal(one.counts.work.notReady, 1);
  assert.equal(page.attentionOf(answer({ total: 121, ready: 121, notReady: 0 })), 0);
  // With nothing else wrong the setup is not all ready: the line and the badge say one needs attention.
  const alone = answer({ total: 121, ready: 121, notReady: 0, nobodyHolds: 1 });
  assert.equal(page.attentionOf(alone), 1);
  assert.deepEqual({ ...page.reviewLine(alone, true, '', w, true) }, { tone: 'warn', text: w.rvActiveNoDate + ' ' + w.rvNeedOne, link: '' });
  // A count that is no number is an answer the page can't read.
  assert.equal(answer({ total: 121, ready: 121, notReady: 0, nobodyHolds: 'one' }), null);

  // All records of the cause: the list asks for the work items that require the skill; the cause with no skill names none.
  const filter = { text: '', status: '', cause };
  assert.deepEqual(JSON.parse(JSON.stringify(page.listRequest('work', filter, false, ''))), { on: 'work', count: page.LIST_COUNT, cause: { code: 'skill_nobody_holds', place: '/work/requiredSkills', skill: 'Meter exchange' } });
  assert.deepEqual(JSON.parse(JSON.stringify(page.listRequest('work', { ...filter, cause: { ...cause, parameters: undefined } }, false, ''))), { on: 'work', count: page.LIST_COUNT, cause: { code: 'skill_nobody_holds', place: '/work/requiredSkills' } });
});

test('a closed skill source names its columns in words once their table is read', () => {
  // A skill read from rows of a related table: the part's column and the two dates live on that table, which the page reads for the closed card.
  const QUALIFICATION = { logicalName: 'new_qualification', displayName: 'Technician qualification', displayCollectionName: 'Technician qualifications', columns: [col('fsdemo_activity', 'Activity', 'text'), col('fsdemo_validfrom', 'Valid from', 'date'), col('fsdemo_technician', 'Technician', 'lookup', { target: 'fsdemo_technician' })], relationships: [lookupTo('fsdemo_technician', 'fsdemo_technician', 'Technician')] };
  const TECHNICIAN = { logicalName: 'fsdemo_technician', displayName: 'Technician', displayCollectionName: 'Technicians', columns: [col('fsdemo_name', 'Name', 'text'), col('fsdemo_trade', 'Trade', 'text')], relationships: [{ kind: 'rows', table: 'new_qualification', lookup: 'fsdemo_technician', displayName: 'Technician qualifications' }] };
  const inRows = { path: page.pathOf(['~new_qualification.fsdemo_technician'], 'fsdemo_activity') };
  const onRecord = { path: page.pathOf([], 'fsdemo_trade') };
  const sources = [{ parts: [inRows] }, { parts: [onRecord, { fixed: { type: 'text', value: 'x' } }, {}] }];
  const before = { fsdemo_technician: readDone(TECHNICIAN) };
  const after = { ...before, new_qualification: readDone(QUALIFICATION) };
  // The related table is asked for once, and no table once every one is read.
  assert.deepEqual(plain(page.skillTablesWanted(sources, 'fsdemo_technician', before)), ['new_qualification']);
  assert.deepEqual(plain(page.skillTablesWanted(sources.concat([{ parts: [inRows] }]), 'fsdemo_technician', before)), ['new_qualification']);
  assert.deepEqual(plain(page.skillTablesWanted(sources, 'fsdemo_technician', after)), []);
  assert.deepEqual(plain(page.skillTablesWanted(sources, 'fsdemo_technician', { ...before, new_qualification: { state: 'loading', table: null, failure: null } })), []);
  // Until it is read the part has no name to show (null), never its logical name; then it reads by its display name.
  assert.equal(page.skillPartName(inRows, 'fsdemo_technician', before), null);
  assert.equal(page.skillPartName(inRows, 'fsdemo_technician', after), 'Activity');
  assert.equal(page.skillPartName(onRecord, 'fsdemo_technician', before), 'Trade');
  assert.equal(page.skillPartName({ fixed: { type: 'text', value: 'First aid' } }, 'fsdemo_technician', before), 'First aid');
  assert.equal(page.skillPartName({}, 'fsdemo_technician', before), '');
  // A column that is gone keeps its logical name, as the picker shows it deleted.
  assert.equal(page.skillPartName({ path: page.pathOf(['~new_qualification.fsdemo_technician'], 'new_gone') }, 'fsdemo_technician', after), 'new_gone');
});

test('the Travel field shows the saved trip in words, never the stored document', () => {
  const saved = (more) => JSON.stringify({ previousStandstill: 'd718fa4f', previousStandstillLocation: [-43.41232, 172.69444], location: [-43.40293, 172.62312], travelTimeFromPreviousStandstill: 'PT16M10S', travelDistanceMetersFromPreviousStandstill: 10924, provider: 'chronaosrm', profile: 'car', multiplier: 1, method: 'plan', calculatedAt: '2026-12-06T12:21:41Z', ...more });
  assert.equal(page.travelSaid(saved({}), w), '16 min · 10.9 km');
  assert.equal(page.travelSaid(saved({ travelTimeFromPreviousStandstill: 'PT1H4M40S', travelDistanceMetersFromPreviousStandstill: 62000 }), w), '1 h 5 min · 62 km');
  assert.equal(page.travelSaid(saved({ travelTimeFromPreviousStandstill: 'PT2H', travelDistanceMetersFromPreviousStandstill: 0 }), w), '2 h · 0 km');
  assert.equal(page.travelSaid(saved({ travelTimeFromPreviousStandstill: 'PT0S', travelDistanceMetersFromPreviousStandstill: undefined }), w), '0 min');
  // The language's decimal mark.
  assert.equal(page.travelSaid(saved({}), { ...w, avDecimalMark: ',' }), '16 min · 10,9 km');
  // Text that is no travel document, a trip time that is no length of time, and a distance that is no whole number of metres from 0 are not read: null, and the cell says so.
  for (const text of ['Call before arrival', '[1,2]', 'null', '{}', saved({ travelTimeFromPreviousStandstill: 'P1M' }), saved({ travelTimeFromPreviousStandstill: 16 }), saved({ travelDistanceMetersFromPreviousStandstill: -1 }), saved({ travelDistanceMetersFromPreviousStandstill: 10.5 }), saved({ travelDistanceMetersFromPreviousStandstill: '10924' })]) assert.equal(page.travelSaid(text, w), null, text);
});
