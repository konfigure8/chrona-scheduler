import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Dropdown, Link, MessageBar, MessageBarActions, MessageBarBody, Option, Radio, RadioGroup, Spinner, Tab, TabList, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, mergeClasses } from '@fluentui/react-components';
import { Add16Regular, Board20Regular, CheckmarkCircle16Filled, Circle16Regular, Clock20Regular, ErrorCircle12Filled, ErrorCircle16Filled, Filter20Regular, Info16Regular, Location20Regular, People20Regular, Ribbon20Regular, Warning12Filled, Warning16Filled, Warning16Regular } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { DATE_LOCALES, NO_FIELDS, columnsUsed, tooShortText, fieldInfoKey, tablesOfPath, territoriesKey, territoriesSet, territoriesState, territoriesSummary, territoryCardsOf, workTerritoryOf, placeTarget, preferencesKey, preferencesOf, preferencesState, preferencesSummary, rowsTable, skillRows, skillSourcesOf, skillsKey, skillsState, skillsSummary, trailStep, availabilityKey, availabilityState, availabilitySummary, NO_WHICH, PLACE_END_LOCATION, RECORD_WORDS, SIDE_KEY, canonical, causeText, codeKnown, countsText, deniedText, endLocationOf, failureOf, fieldCodeKnown, fieldGroups, fieldProblemText, fieldProblems, fieldsAnswerOf, fieldsKey, fieldsShown, fieldsState, fieldsSummary, filterCodeKnown, filterOf, filterPlace, fixedText, fixedType, isCoordinate, isMatching, isRecordList, matchFixOf, modeOf, pathLabels, pickColumn, pickFixed, pickNotUsed, placeOf, putFilter, recordProblemText, rowState, sampleValue, sectionsOf, setEndIncluded, setEndLocation, setFixed, setModifiers, shownText, travelSaid, markWord, rowMark, valueOf, warningText, whichAnswerOf, whichKey, whichState, whichSummary } from './setupLogic';
import type { CauseDoc, RowMark, Conditions, Config, DraftDoc, Failure, FieldRow, FieldsAnswer, FieldsCheck, Fit, FixedDoc, ModeInfo, Names, PathDoc, PickerOf, RecordRef, SampleDoc, SectionKey, Side, SkillSide, SkillSourceDoc, StateKind, Tables, WhichCheck } from './setupLogic';
import { BELOW, CHECK_DRAFT, Explain, Info, LIST, NeedConnect, ReadFail, RecordNames, UNREADABLE, Under, ask, logFailure, useReveal } from './setupShell';
import type { Actions, Answer, Styles } from './setupShell';
import { ColumnPicker, FixedInput, SamplePicker } from './setupPicker';
import type { SampleFound } from './setupPicker';
import { FilterEditor } from './setupFilter';
import type { RecordsFound } from './setupFilter';
import { ModifiersDialog } from './setupModifiers';
import type { ModsOpen } from './setupModifiers';
import { AvailabilitySection } from './setupAvailability';
import type { AvailabilityHold } from './setupAvailability';
import { SkillsSection } from './setupSkills';
import type { SkillsHold } from './setupSkills';
import { PreferencesSection } from './setupPreferences';
import type { PreferencesHold } from './setupPreferences';
import { TerritoriesSection } from './setupTerritories';
import type { TerritoriesHold } from './setupTerritories';

// Steps 2 and 3, one table each: a rail of sections and one pane (setup-pages.md sections 3, 7 and 8). Built so far:
// the frame, Which with the filter editor (setupFilter), the Fields table and its modifiers dialog (setupModifiers), the
// resources' Availability (setupAvailability), Skills and Required skills (setupSkills), and the work's preferences
// (setupPreferences). Which fields show comes from the setup's modes; what is set,
// wrong or ready, every value and every count from chr_AdapterCheckDraft; the step holds no mapping rule (decision D1).
//
// Calls: each table's fields are checked by the page, for both tables, as soon as Connect's picks are made and again
// when that table's fields change (useFieldsCheck), so the tabs and the heading carry their states on every step. The
// table on screen is checked twice, first for the sample only, so the values show at once, then for the pass over every
// record, which is asked again only while it goes on (its continuation); the other table is asked for the pass alone.
// One pick does the same two calls for its own table and none for the other; opening a step makes no check; switching
// the sample record asks for the sample only; a search in the sample picker or in the column picker is one call once
// the typing rests. The tables' descriptions are the page's (one chr_AdapterDescribe for each table, kept for the visit).
//
// Which: each table's filter is checked by the page (useWhichCheck, the scope `resources.which` or `work.which`) when
// it is "Only records that match", and again when it changes: one call, and one more for each continuation while the
// two counts go on. "All records" asks nothing. The fields are read inside the filters, so a change of a filter also
// checks that table's fields again (and the work table's after a change of the resources' filter, for pinned work).
// Opening a Which section makes no check; it reads what each of its lines' columns takes, once for each column.
export type TableStepProps = {
    step: Side;
    config: Config;
    names: Names;
    modes: ModeInfo[];
    /** Both tables and the mode are picked. */
    picked: boolean;
    tables: Tables;
    onReadTable: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    calendarId: string;
    current: () => Actions;
    /** The draft as the actions take it, as it stands on the page. */
    draft: () => DraftDoc;
    edit: (change: (config: Config) => void) => void;
    onConnect: () => void;
    /** This table's check and sample record, held by the page. */
    fields: FieldsHold;
    /** This table's Which check, held by the page. */
    which: WhichHold;
    /** The resources' Availability check, held by the page. */
    availability: AvailabilityHold;
    /** This table's skills check, held by the page: Skills for the resources, Required skills for the work. */
    skills: SkillsHold;
    /** The work's preferences check, held by the page. */
    preferences: PreferencesHold;
    /** This step's territories check, held by the page: the resources' Territories, or the work's Territory. */
    territories: TerritoriesHold;
    /** Goes to a territory setting of the other step, by its place. */
    onTerritory: (place: string) => void;
    /** A toast; with `undo` it stays until it is dismissed or the next change. */
    onToast: (title: string, undo: (() => void) | null) => void;
    /** What each picked column of a filter line takes, read once by the page; the names of the records it has read. */
    conditions: Conditions;
    onCondition: (table: string, path: PathDoc, records: string[], again?: boolean) => void;
    recordNames: Record<string, string>;
    searchRecords: (table: string, path: PathDoc, text: string) => Promise<RecordsFound>;
    /** A filter's value was typed: the checks that read the filter wait until the typing rests. */
    onTyping: () => void;
    /** Goes to the Which section of a table step. */
    onWhich: (side: Side) => void;
    /** Goes to a row of this step's Fields table and focuses it. */
    onField: (side: Side, field: string) => void;
    /** "and n more" under a value: opens Review's All records on that cause. */
    onMore: (side: Side, cause: CauseDoc) => void;
    /** The field a link goes to, until the step has opened on it. */
    target: FieldTarget | null;
    onTarget: () => void;
    /** The field to ring for a moment (`f-` and its key). */
    flash: string;
    styles: Styles;
};
/** A table's Fields check as the page holds it: the check, the sample record picked, and what the step may ask of it. */
export type FieldsHold = { check: FieldsCheck; last: RecordRef | null; choice: string; setChoice: (id: string) => void; again: () => void; typing: () => void; searchSample: (text: string) => Promise<SampleFound> };
/** A field a link goes to: its table, its row, and the modifier to open the dialog on (-1 for none), with the value to add a match for ("Add a match"); or a section of that table's step, and in Availability the source to open (-1 for usual hours); in a skills section the source, with the part whose modifiers `step` names; in the preferences the preference (`source`), with the part of it the place names (`preference`). */
export type FieldTarget = { side: Side; field: string; step: number; section?: SectionKey; match?: FixedDoc; source?: number; part?: number; preference?: string; territory?: string; focus?: string };
/** A table's Which check as the page holds it. */
export type WhichHold = { check: WhichCheck; again: () => void; typing: () => void };

/**
 * The check of one table's Which filter for the draft on the page (chr_AdapterCheckDraft, section `resources.which` or
 * `work.which`), kept by the page for both tables so the rail, the tabs and the footer read it on every step. It is
 * asked only with "Only records that match": one call for the filter's problems and the counts, and one more for each
 * continuation while a count goes on. An answer older than the last request is dropped; the check names the filter it
 * was asked for, so no count of another filter shows (AGENTS.md section 0.1).
 */
export function useWhichCheck(side: Side, on: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions): WhichHold {
    const [check, setCheck] = useState<WhichCheck>(NO_WHICH);
    const [tick, setTick] = useState(0);
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    const key = whichKey(side, config);
    const matching = isMatching(filterOf(config, side));
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    const runCheck = (): void => {
        const mine = ++asked.current;
        const forKey = key;
        setCheck({ state: 'loading', key: forKey, answer: null, failure: null });
        const round = (continuation: string): void => {
            const request: Record<string, unknown> = { draft: draft(), scope: { section: side + '.which' }, sequence: mine };
            if (continuation) request.continuation = continuation;
            void ask(current, CHECK_DRAFT, calendarId, request).then((answer) => {
                if (!alive.current || mine !== asked.current) return;
                const next = answer.ok ? whichAnswerOf(answer.value, side) : null;
                // A continuation that stands still would be asked without end.
                if (!answer.ok || !next || (next.continuation && next.continuation === continuation)) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                    logFailure(CHECK_DRAFT, failed);
                    setCheck({ state: 'failed', key: forKey, answer: null, failure: failed });
                    return;
                }
                next.problems.forEach((problem) => {
                    if (!filterCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
                });
                setCheck({ state: next.continuation ? 'loading' : 'done', key: forKey, answer: next, failure: null });
                if (next.continuation) round(next.continuation);
            });
        };
        round('');
    };
    useEffect(() => {
        if (!on || !matching) {
            // "All records" is not counted here, and nothing is checked before Connect's picks: no state of another filter stays.
            asked.current++;
            typed.current = false;
            setCheck(NO_WHICH);
            return undefined;
        }
        if (!typed.current) {
            runCheck();
            return undefined;
        }
        typed.current = false;
        // Until the typing rests the count of the filter before it does not show.
        asked.current++;
        setCheck({ state: 'loading', key: key, answer: null, failure: null });
        const timer = setTimeout(runCheck, 400);
        return () => clearTimeout(timer);
    }, [on, matching, key, tick]);
    return {
        check: check,
        again: () => setTick((count) => count + 1),
        typing: () => {
            typed.current = true;
        },
    };
}

/**
 * The check of one table's fields for the draft on the page (chr_AdapterCheckDraft, section `resources.fields` or
 * `work.fields`), kept by the page for both tables so the tabs, the heading and the footer read it on every step.
 * With the table on screen (`shown`) the sample is asked first, then the pass over every record with its continuation;
 * for the table that is not on screen the pass alone, whose answer carries the sample too. An answer older than the last
 * request is dropped; a failed check shows no older state (AGENTS.md section 0.1).
 */
export function useFieldsCheck(side: Side, on: boolean, shown: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions): FieldsHold {
    const [check, setCheck] = useState<FieldsCheck>(NO_FIELDS);
    const [choice, setChoice] = useState('');
    const [tick, setTick] = useState(0);
    const asked = useRef(0);
    const alive = useRef(true);
    /** The last change was typed into a fixed value: its check waits until the typing rests. */
    const typed = useRef(false);
    /** The draft the pass over every record last finished for: a new sample record alone does not ask for it again. */
    const passed = useRef<{ key: string; answer: FieldsAnswer } | null>(null);
    /** The sample record of the last answer that had one: its name stays in the Sample record box after a failed check. */
    const last = useRef<RecordRef | null>(null);
    if (check.answer && check.answer.sample && check.answer.sample.record) last.current = check.answer.sample.record;
    const table = (side === 'resources' ? config.resourceTable : config.workTable) || '';
    const key = fieldsKey(side, config);
    const sampleKey = SIDE_KEY[side];
    /** The table's own Which filter the sample record was picked inside. */
    const filterNow = canonical(filterOf(config, side));
    const filterSeen = useRef(filterNow);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // Another table has other records: its sample starts on the first again.
    useEffect(() => {
        setChoice('');
        last.current = null;
    }, [table]);

    const request = (more: Record<string, unknown>, sample: string): Record<string, unknown> => {
        const body: Record<string, unknown> = Object.assign({ draft: draft(), scope: { section: side + '.fields' }, sequence: asked.current }, more);
        if (sample) {
            const samples: Record<string, unknown> = {};
            samples[sampleKey] = { id: sample };
            body.samples = samples;
        }
        return body;
    };
    const warnUnknown = (answer: FieldsAnswer): void => {
        answer.problems.forEach((problem) => {
            if (!fieldCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
        });
        answer.blocked.forEach((problem) => {
            if (!filterCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
        });
        answer.warnings.forEach((warning) => {
            if (!codeKnown(warning.code)) console.warn('[Chrona] Setup: no words for the warning ' + warning.code + ' at ' + warning.place);
        });
        answer.groups.forEach((group) => {
            if (!RECORD_WORDS[group.code]) console.warn('[Chrona] Setup: no words for the record problem ' + group.code + ' at ' + group.place);
        });
    };
    const runCheck = (): void => {
        const mine = ++asked.current;
        const sample = choice;
        const forKey = key;
        const fail = (answer: Answer, part: 'sample' | 'pass'): void => {
            const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
            logFailure(CHECK_DRAFT, failed);
            if (part === 'sample') setCheck({ state: 'failed', answer: null, failure: failed, pass: 'idle', passFailure: null });
            else setCheck((before) => Object.assign({}, before, { pass: 'failed', passFailure: failed }));
        };
        /** The pass over every record, asked again while it goes on. `sampled` says the sample's own answer is on the page already. */
        const round = (continuation: string, sampled: boolean): void => {
            void ask(current, CHECK_DRAFT, calendarId, request(continuation ? { continuation: continuation } : {}, sample)).then((more) => {
                if (!alive.current || mine !== asked.current) return;
                const next = more.ok ? fieldsAnswerOf(more.value, side) : null;
                // A continuation that stands still would be asked without end.
                if (!more.ok || !next || next.sampleOnly || (next.continuation && next.continuation === continuation)) {
                    fail(more, sampled ? 'pass' : 'sample');
                    return;
                }
                warnUnknown(next);
                // Connect's own problem, or a Which filter that cannot be run, stopped the check before any record: there was no pass.
                if (!next.sample || next.blocked.length > 0) {
                    setCheck({ state: 'done', answer: next, failure: null, pass: 'idle', passFailure: null });
                    return;
                }
                if (!next.continuation) passed.current = { key: forKey, answer: next };
                setCheck({ state: 'done', answer: next, failure: null, pass: next.continuation ? 'loading' : 'done', passFailure: null });
                if (next.continuation) round(next.continuation, true);
            });
        };
        setCheck((before) => Object.assign({}, before, { state: 'loading', failure: null, passFailure: null }));
        const done = passed.current && passed.current.key === forKey ? passed.current.answer : null;
        // Not on screen, and no pass for this draft yet: the pass alone, which answers the sample too.
        if (!shown && !done) {
            round('', false);
            return;
        }
        void ask(current, CHECK_DRAFT, calendarId, request({ sampleOnly: true }, sample)).then((answer) => {
            if (!alive.current || mine !== asked.current) return;
            const first = answer.ok ? fieldsAnswerOf(answer.value, side) : null;
            if (!answer.ok || !first || !first.sampleOnly) {
                fail(answer, 'sample');
                return;
            }
            warnUnknown(first);
            // The same draft with another sample record: the pass over every record stands.
            if (done) {
                setCheck({ state: 'done', answer: Object.assign({}, first, { sampleOnly: false, counts: done.counts, groups: done.groups, defaults: done.defaults, read: done.read }), failure: null, pass: 'done', passFailure: null });
                return;
            }
            // Connect's own problem, or a Which filter that cannot be run, stopped the check before any record: there is no pass to ask for.
            if (!first.sample || first.blocked.length > 0) {
                setCheck({ state: 'done', answer: first, failure: null, pass: 'idle', passFailure: null });
                return;
            }
            setCheck({ state: 'done', answer: first, failure: null, pass: 'loading', passFailure: null });
            round('', true);
        });
    };
    useEffect(() => {
        if (!on) {
            // Nothing to check until both tables and the mode are picked: no state of an earlier pick stays.
            asked.current++;
            passed.current = null;
            setCheck(NO_FIELDS);
            return undefined;
        }
        // The table's filter changed: the sample record picked before may be one the filter leaves out, which the server
        // refuses. The check asks for the first record that matches instead, and shows nothing of the old sample meanwhile.
        if (filterSeen.current !== filterNow) {
            filterSeen.current = filterNow;
            last.current = null;
            if (choice) {
                asked.current++;
                setCheck((before) => Object.assign({}, before, { state: 'loading', answer: null, failure: null, pass: 'idle', passFailure: null }));
                setChoice('');
                return undefined;
            }
        }
        if (!typed.current) {
            runCheck();
            return undefined;
        }
        typed.current = false;
        const timer = setTimeout(runCheck, 400);
        return () => clearTimeout(timer);
    }, [on, key, choice, tick]);

    /** The sample picker's search: the first five records whose names start with the text, found by the server. */
    const searchSample = (text: string): Promise<SampleFound> => {
        const samples: Record<string, unknown> = {};
        samples[sampleKey] = { nameStartsWith: text };
        return ask(current, CHECK_DRAFT, calendarId, { draft: draft(), scope: { value: placeOf(side, side === 'resources' ? 'name' : 'label') }, samples: samples, sequence: 0, sampleOnly: true }).then((answer): SampleFound => {
            const found = answer.ok ? (((answer.value.samples || {}) as Record<string, SampleDoc | undefined>)[sampleKey] || { found: undefined }).found : undefined;
            if (!answer.ok || !isRecordList(found)) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                logFailure(CHECK_DRAFT, failed);
                return { ok: false, failure: failed };
            }
            return { ok: true, found: found as RecordRef[] };
        });
    };
    return {
        check: check,
        last: last.current,
        choice: choice,
        setChoice: setChoice,
        again: () => setTick((count) => count + 1),
        typing: () => {
            typed.current = true;
        },
        searchSample: searchSample,
    };
}

/** A section's icon in the rail. Fluent System Icons only. */
export function SectionIcon(props: { section: SectionKey }) {
    const one = props.section;
    return one === 'which' ? <Filter20Regular /> : one === 'fields' ? <Board20Regular /> : one === 'availability' ? <Clock20Regular /> : one === 'preferences' ? <People20Regular /> : one === 'territories' || one === 'territory' ? <Location20Regular /> : <Ribbon20Regular />;
}

/** A row's or a rail item's state as its mark, with the state in words for a screen reader. To set is a ring. */
export function StateGlyph(props: { kind: RowMark; styles: Styles }) {
    const s = props.styles;
    const kind = props.kind;
    if (!kind || kind === 'unchecked') return null;
    const word = markWord(kind, L);
    return (
        <span className={kind === 'done' ? s.good : kind === 'fix' ? s.bad : kind === 'attention' ? s.warn : s.soft} title={word} data-state={kind}>
            {kind === 'done' ? <CheckmarkCircle16Filled /> : kind === 'fix' ? <ErrorCircle16Filled /> : kind === 'attention' ? <Warning16Filled /> : kind === 'warned' ? <Warning16Regular /> : <Circle16Regular />}
            <span className={s.hidden}>{word}</span>
        </span>
    );
}

export function TableStep(props: TableStepProps) {
    const s = props.styles;
    // A required field that is simply still empty keeps its sentence and its red border back until it is touched, or the builder tries to go on.
    const reveal = useReveal();
    const side = props.step;
    const config = props.config;
    const names = props.names;
    const mode = modeOf(props.modes, config.mode);
    const sections = sectionsOf(side, mode);
    // A tab opens on its first section, every time: the step is drawn anew on each visit. A link to a field opens Fields.
    const [section, setSection] = useState<SectionKey>(props.target && props.target.side === side ? props.target.section || 'fields' : 'which');
    /** The field whose modifiers dialog is open, the step it opens on (-1 for none) and, from "Add a match", the value to match. */
    const [dialog, setDialog] = useState<ModsOpen | null>(null);
    const pane = useRef<HTMLDivElement | null>(null);
    /** The pane is under 720 pixels wide: the Fields table stacks each row, so no column leaves the screen. */
    const [narrow, setNarrow] = useState(false);
    /** The fixed value whose box last refused a key, and the sentence that says what it takes. */
    const [refusedAt, setRefusedAt] = useState<{ field: string; key: string }>({ field: '', key: '' });
    const check = props.fields.check;
    const choice = props.fields.choice;
    const setChoice = props.fields.setChoice;
    const searchSample = props.fields.searchSample;
    const table = (side === 'resources' ? config.resourceTable : config.workTable) || '';
    const record = side === 'resources' ? names.resource : names.work;
    const records = side === 'resources' ? names.resources : names.works;

    // The starting table's description: the picked columns' names, and the picker's first level.
    useEffect(() => {
        if (props.picked && table) props.onReadTable(table);
    }, [props.picked, table]);
    // The tables on the way to the work item's territory, so its rail item says where it reads in words.
    const territoryValue = side === 'work' ? workTerritoryOf(config) : null;
    const territoryTables = props.picked && territoryValue && territoryValue.path ? tablesOfPath(table, territoryValue.path, props.tables).filter((name) => !props.tables[name]) : [];
    const territoryTablesKey = territoryTables.join(' ');
    useEffect(() => {
        territoryTables.forEach((name) => props.onReadTable(name));
    }, [territoryTablesKey]);
    // A link that goes to a field of this table: its section opens, and when the problem is in the field's modifiers the
    // dialog opens on the first wrong step. The page scrolls to the field, focuses it and rings it.
    const target = props.target && props.target.side === side ? props.target : null;
    useEffect(() => {
        if (!target) return;
        setSection(target.section || 'fields');
        // A link into Availability, a skills section or the preferences is taken by the section itself, once it is drawn: it opens the source or the preference.
        if (target.section === 'availability' || target.section === 'skills' || target.section === 'requiredSkills' || target.section === 'preferences' || target.section === 'territories' || target.section === 'territory') return;
        if (!target.section && target.step >= 0) setDialog({ field: target.field, step: target.step, match: target.match || null });
        props.onTarget();
    }, [target]);

    useEffect(() => {
        const node = pane.current;
        if (!node) return undefined;
        const measure = (): void => setNarrow(node.clientWidth < 720);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(node);
        return () => watch.disconnect();
    }, [props.picked]);

    if (!props.picked) {
        return (
            <div data-step={side}>
                <NeedConnect onConnect={props.onConnect} styles={s} />
            </div>
        );
    }

    /** Closes the modifiers dialog; the focus goes back to the field's Modifiers button. */
    const closeDialog = (): void => {
        const field = dialog ? dialog.field : '';
        setDialog(null);
        setTimeout(() => {
            const opener = pane.current ? (pane.current.querySelector('[data-mods="' + field + '"]') as HTMLElement | null) : null;
            if (opener) opener.focus();
        }, 0);
    };
    const answer = check.answer;
    const state = fieldsState(check);
    const passDone = check.state === 'done' && check.pass === 'done';
    const sample = answer ? answer.sample : null;
    const sampleName = sample && sample.record ? sample.record.name || L.noName : '';
    const fieldLabel = (field: string): string => L['f_' + field] || field;
    const words = { resource: names.resource, resources: names.resources, work: names.work, works: names.works, Resource: names.resourceTable };
    const titles: Record<SectionKey, string> = {
        which: fill(L.whichOf, { records: records }),
        fields: L.fieldsTitle,
        availability: L.availability,
        skills: L.skills,
        preferences: fill(L.preferencesOf, { Resource: names.resourceTable }),
        requiredSkills: L.requiredSkills,
        territories: L.territories,
        territory: L.territory,
    };
    const at = sections.indexOf(section) >= 0 ? section : sections[0];
    const uid = 'rail-' + side;
    // Which: the filter, its check as the page holds it, and whether that check is of the filter as it stands.
    const filter = filterOf(config, side);
    const whichAt = whichKey(side, config);
    const whichCheck = props.which.check;
    const whichValid = whichCheck.key === whichAt;
    const whichIs = whichState(filter, whichCheck, whichAt);
    const whichCounting = isMatching(filter) && (!whichValid || whichCheck.state === 'loading' || whichCheck.state === 'idle');
    const deniedSays = (failure: Failure): string => deniedText(failure, config.resourceTable || '', config.workTable || '', names, L);

    // This step's skills section: Skills for the resources, Required skills for the work.
    const skillSide: SkillSide = side === 'resources' ? 'held' : 'required';
    const skillSources = skillSourcesOf(config, skillSide);
    /** Where a skill source reads, for the rail: the related table with the lookups on the way, or the record itself. */
    const whereSkill = (source: SkillSourceDoc): string => {
        const rows = skillRows(source);
        if (!rows) return fill(L.onTheRecord, { table: KEEP_CASE ? record : record.toLowerCase() });
        const labels = pathLabels(table, { steps: rows.map(trailStep), column: '' }, props.tables);
        return labels.steps.length === rows.length ? labels.steps.join(' › ') : props.tableName(rowsTable(rows));
    };
    /** A rail item: its summary line, its count of records not ready, and its state. */
    const rail = (one: SectionKey) => {
        let summary = '';
        /** Availability's summary, in parts the line wraps between. */
        let parts: string[] = [];
        /** A skills section's summary: one text that wraps at its spaces. */
        let wrapped = '';
        let attention = '';
        let mark: JSX.Element | null = null;
        let kind = '';
        if (one === 'which') {
            // All records is a complete required section: Done. With conditions the state and the counts are the server's.
            // While the matches are counted the line says so: the rail keeps its height.
            summary = whichSummary(filter, whichCheck, whichAt, records, L) || (whichCounting ? L.countingMatches : '');
            kind = whichIs.kind;
            if (whichCounting) mark = <Spinner size="extra-tiny" aria-label={L.countingMatches} />;
            else if (whichIs.toFix > 0 || whichIs.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {whichIs.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={whichIs.toFix > 0 ? s.railFix : undefined}>{countsText(whichIs.toSet, whichIs.toFix, L)}</span>
                    </span>
                );
            } else if (whichIs.kind === 'unchecked') mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={whichIs.kind} styles={s} />;
        } else if (one === 'fields') {
            summary = fieldsSummary(side, config, props.modes, L);
            kind = state.kind;
            // While the records are counted the line of the last count does not show.
            if (state.notReady > 0 && check.state !== 'loading' && check.pass !== 'loading') attention = fill(L.notReadyCount, { count: String(state.notReady) });
            if (check.state === 'loading' || check.pass === 'loading') mark = <Spinner size="extra-tiny" aria-label={check.state === 'loading' ? L.checkingFields : L.countingRecords} />;
            else if (state.toFix > 0 || state.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {state.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={state.toFix > 0 ? s.railFix : undefined}>{countsText(state.toSet, state.toFix, L)}</span>
                    </span>
                );
            } else if (state.kind === 'unchecked') mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={state.kind} styles={s} />;
        } else if (one === 'availability') {
            // Required with a mode that plans: its state and counts are the server's, for the draft as it stands.
            const hold = props.availability.check;
            const here = availabilityState(hold, availabilityKey(config));
            const busy = hold.state === 'loading' || hold.pass === 'loading' || hold.key !== availabilityKey(config);
            parts = availabilitySummary(config, DATE_LOCALES[LANG] || 'en-GB', L);
            kind = here.kind;
            if (here.notReady > 0 && !busy) attention = fill(L.notReadyCount, { count: String(here.notReady) });
            if (busy) mark = <Spinner size="extra-tiny" aria-label={hold.pass === 'loading' ? L.countingRecords : L.avChecking} />;
            else if (here.toFix > 0 || here.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {here.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={here.toFix > 0 ? s.railFix : undefined}>{countsText(here.toSet, here.toFix, L)}</span>
                    </span>
                );
            } else if (here.kind === 'unchecked' || !here.kind) mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={here.kind} styles={s} />;
        } else if (one === 'skills' || one === 'requiredSkills') {
            // Optional until the side has a source; then its state and counts are the server's, for the draft as it stands.
            const hold = props.skills.check;
            const at2 = skillsKey(config, skillSide);
            const here = skillsState(hold, at2, skillSources.length);
            const busy = skillSources.length > 0 && (hold.state === 'loading' || hold.pass === 'loading' || hold.key !== at2);
// A way through related records wraps between its steps: each mark stays with the step before it.
            wrapped = skillsSummary(skillSources, whereSkill, L).replace(/ › /g, ' › ');
            kind = here.kind;
            if (here.notReady > 0 && !busy) attention = fill(L.notReadyCount, { count: String(here.notReady) });
            if (here.kind === 'optional') mark = <span className={mergeClasses(s.railCount, s.railOptional)}>{L.optional}</span>;
            else if (busy) mark = <Spinner size="extra-tiny" aria-label={hold.pass === 'loading' ? L.countingRecords : L.skChecking} />;
            else if (here.toFix > 0 || here.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {here.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={here.toFix > 0 ? s.railFix : undefined}>{countsText(here.toSet, here.toFix, L)}</span>
                    </span>
                );
            } else if (here.kind === 'unchecked' || !here.kind) mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={here.kind} styles={s} />;
        } else if (one === 'territories' || one === 'territory') {
            // Optional until a card or the work item's territory is set; then the state and the counts are the server's, for the draft as it stands.
            const hold = props.territories.check;
            const at2 = territoriesKey(config, side);
            const some = territoriesSet(config, side);
            const here = territoriesState(hold, at2, some);
            const busy = some && (hold.state === 'loading' || hold.pass === 'loading' || hold.key !== at2);
            // The resources' item counts its cards; the work's says where its territory reads from, each step with the mark before the next.
            const workPath = side === 'work' ? workTerritoryOf(config) : null;
            const workLabels = workPath && workPath.path ? pathLabels(table, workPath.path, props.tables) : null;
            if (side === 'resources') summary = territoriesSummary(territoryCardsOf(config).length, L);
            else wrapped = workLabels && workLabels.known ? (workLabels.deleted ? fill(L.columnDeleted, { column: workLabels.column }) : workLabels.steps.concat(workLabels.column).join(' › ')).replace(/ › /g, ' › ') : '';
            kind = here.kind;
            if (here.notReady > 0 && !busy) attention = fill(L.notReadyCount, { count: String(here.notReady) });
            if (here.kind === 'optional') mark = <span className={mergeClasses(s.railCount, s.railOptional)}>{L.optional}</span>;
            else if (busy) mark = <Spinner size="extra-tiny" aria-label={hold.pass === 'loading' ? L.countingRecords : L.trChecking} />;
            else if (here.toFix > 0 || here.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {here.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={here.toFix > 0 ? s.railFix : undefined}>{countsText(here.toSet, here.toFix, L)}</span>
                    </span>
                );
            } else if (here.kind === 'unchecked' || !here.kind) mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={here.kind} styles={s} />;
        } else {
            // Optional until there is a preference; then the state and the counts are the server's, for the draft as it stands.
            // A preference leaves no record not ready, so the item has no count of records.
            const hold = props.preferences.check;
            const at2 = preferencesKey(config);
            const count = preferencesOf(config).length;
            const here = preferencesState(hold, at2, count);
            const busy = count > 0 && (hold.state === 'loading' || hold.state === 'idle' || hold.key !== at2);
            summary = preferencesSummary(count, L);
            kind = here.kind;
            if (here.kind === 'optional') mark = <span className={mergeClasses(s.railCount, s.railOptional)}>{L.optional}</span>;
            else if (busy) mark = <Spinner size="extra-tiny" aria-label={L.prChecking} />;
            else if (here.toFix > 0 || here.toSet > 0) {
                mark = (
                    <span className={s.railCount}>
                        {here.toFix > 0 ? <span className={s.bad}><ErrorCircle12Filled /></span> : null}
                        <span className={here.toFix > 0 ? s.railFix : undefined}>{countsText(here.toSet, here.toFix, L)}</span>
                    </span>
                );
            } else if (here.kind === 'unchecked' || !here.kind) mark = <span className={s.railCount}>{L.notChecked}</span>;
            else mark = <StateGlyph kind={here.kind} styles={s} />;
        }
        return (
            <Tab key={one} value={one} className={mergeClasses(s.railItem, one === at && s.railPicked)} id={uid + '-' + one} aria-controls={uid + '-pane'} icon={<span className={s.railIcon}><SectionIcon section={one} /></span>} content={{ className: s.railContent }} data-rail={one} data-rail-state={kind}>
                <span className={s.railText}>
                    <span className={s.railTitle}>{titles[one]}</span>
                    {summary ? <span className={s.railSum} data-rail-summary="">{summary.split(' · ').map((part, index, parts) => [index > 0 ? ' ' : '', part.split(', ').map((piece, at, pieces) => [<span key={index + '-' + at} className={s.noWrap}>{piece + (at < pieces.length - 1 ? ',' : '') + (at === pieces.length - 1 && index < parts.length - 1 ? ' ·' : '')}</span>, at < pieces.length - 1 ? ' ' : ''])])}</span> : null}
                    {wrapped ? <span className={s.railSum} data-rail-summary="">{wrapped}</span> : null}
                    {parts.length > 0 ? (
                        <span className={mergeClasses(s.railSum, s.railParts)} data-rail-summary="">
                            {parts.map((part, index) => (
                                <span key={index} data-rail-part={index}>{part.split(', ').map((piece, at, pieces) => [<span key={at} className={s.noWrap}>{piece + (at < pieces.length - 1 ? ',' : '')}</span>, at < pieces.length - 1 ? ' ' : ''])}</span>
                            ))}
                        </span>
                    ) : null}
                    {attention ? <span className={mergeClasses(s.railSum, s.railAttention)} data-rail-attention="">{attention}</span> : null}
                </span>
                {mark ? <span className={s.railMark} data-rail-mark="">{mark}</span> : null}
            </Tab>
        );
    };

    /** One row of the Fields table. */
    const row = (one: FieldRow) => {
        const problems = answer ? answer.problems : [];
        if (!one.info) {
            const value = endLocationOf(config);
            const wrong = fieldProblems(problems, PLACE_END_LOCATION);
            const endQuiet = !value && reveal.quiet('f-' + one.key);
            const need = !value ? (endQuiet ? '' : fill(L.needEndLocation, words)) : wrong.length > 0 ? fieldProblemText(wrong[0], L.endLocation, L) : '';
            return (
                <TableRow key={one.key} className={narrow ? s.stackRow : undefined} data-field-row={one.key}>
                    <TableCell className={mergeClasses(s.cellTop, narrow && s.stackCell, narrow && s.stackLabel)}>
                        <Explain text={fill(L.endLocationInfo, words)} marker={'f-' + one.key} label={{ id: uid + '-l-' + one.key }} required styles={s}>{L.endLocation}</Explain>
                    </TableCell>
                    <TableCell className={mergeClasses(s.cellTop, narrow && s.stackCell, narrow && s.stackPickWide)} data-reveal={'f-' + one.key}>
                        <Dropdown className={mergeClasses(s.pickDrop, !value && !endQuiet && s.dropInvalid, props.flash === 'f-' + one.key && s.flash)} aria-labelledby={uid + '-l-' + one.key} aria-invalid={(!value && !endQuiet) || undefined} onOpenChange={(event, data) => { if (!data.open) reveal.touch('f-' + one.key); }} positioning={BELOW} listbox={LIST} placeholder={L.pickOne} value={value === 'sameAsStart' ? L.sameAsStart : value === 'otherColumns' ? L.otherColumns : ''} selectedOptions={value ? [value] : []} onOptionSelect={(event, data) => data.optionValue && data.optionValue !== value && props.edit((draft) => setEndLocation(draft, data.optionValue as string))} data-focus={'f-' + one.key} data-end-location="">
                            <Option value="sameAsStart">{L.sameAsStart}</Option>
                            <Option value="otherColumns">{L.otherColumns}</Option>
                        </Dropdown>
                        {need ? <Under tone="bad" text={need} marker={one.key} styles={s} /> : null}
                    </TableCell>
                    <TableCell className={mergeClasses(s.cellTop, narrow && s.none)} />
                    <TableCell className={mergeClasses(s.cellTop, s.valueCell, narrow && s.stackCell, narrow && s.stackValue, narrow && !value && s.none)} data-value={one.key}>
                        {value === 'sameAsStart' ? <span className={s.soft}>{L.sameAsStart}</span> : value === 'otherColumns' ? <span className={s.soft}>{L.fromColumnsBelow}</span> : <span className={s.soft}>–</span>}
                    </TableCell>
                    <TableCell className={mergeClasses(s.cellTop, s.stateCell, narrow && s.stackCell, narrow && s.stackState)}><StateGlyph kind={!value || wrong.length > 0 ? 'set' : passDone ? 'done' : ''} styles={s} /></TableCell>
                </TableRow>
            );
        }
        const info = one.info;
        const field = info.field;
        const label = fieldLabel(field);
        const place = placeOf(side, field);
        const value = valueOf(config, side, field);
        const written = info.use !== 'read';
        const other = field === 'start' ? 'end' : field === 'end' ? 'start' : '';
        const otherValue = written && other ? valueOf(config, side, other) : null;
        const fit: Fit = { field: field, accepts: info.accepts, columnTypes: info.columnTypes, written: written, resourceTable: config.resourceTable || '', taken: otherValue && otherValue.path && otherValue.path.steps.length === 0 ? otherValue.path.column : '', takenBy: other ? fieldLabel(other) : '' };
        // The travel field (FieldSupport.multiline, minLength): only multiline text columns, long enough, that no other field of the table uses.
        if (info.multiline === true) {
            fit.multiline = true;
            fit.usedBy = columnsUsed(config, side, field, fieldLabel);
        }
        if (typeof info.minLength === 'number') fit.minLength = { least: info.minLength, reason: tooShortText(info.minLength, L, DATE_LOCALES[LANG] || 'en-GB') };
        // The Time zone row reads for the table it is on: a resource's hours and dates, or a work item's dates. The
        // Colour row too: the colour of a resource's work, or of a work item.
        const zoned = field === 'timeZone' || field === 'color' ? field + (side === 'resources' ? 'Resource' : 'Work') : '';
        const noneSub = zoned ? fill(L['n_' + zoned], words) : L['n_' + field] || '';
        const of: PickerOf = { optional: !info.required, noneSub: noneSub, fixed: info.fixedValue, fieldLabel: label, value: value, keepCase: KEEP_CASE };
        // What the server says of the row. The page itself says, at once, that a required value is not set.
        const mine = fieldProblems(problems, place);
        const atFixed = mine.filter((problem) => problem.place.indexOf(place + '/fixed') === 0);
        const atEnd = mine.filter((problem) => problem.code === 'end_date_not_stated');
        const rest = mine.filter((problem) => atFixed.indexOf(problem) < 0 && atEnd.indexOf(problem) < 0 && problem.code !== 'field_not_set');
        const unset = !value && info.required;
        const variant = (field === 'start' || field === 'end') ? field + (written ? 'Written' : 'Read') : zoned || field;
        const need = unset ? (reveal.quiet(field) ? '' : fill(L['p_' + variant] || L.pickAColumn, words)) : rest.length > 0 ? fieldProblemText(rest[0], label, L, DATE_LOCALES[LANG] || 'en-GB') : '';
        const infoKey = fieldInfoKey(field, variant, info.usedBy, L);
        const warnings = answer && check.state === 'done' && value && value.path && mine.length === 0 ? answer.warnings.filter((warning) => warning.place === place) : [];
        const labels = value && value.path ? pathLabels(table, value.path, props.tables) : null;
        const deleted = !!labels && labels.known && labels.deleted;
        const modifiers = value && value.modifiers ? value.modifiers.length : 0;
        // A match not filled in yet, or a step to fix: the Modifiers button has the red border.
        const modsWrong = rest.filter((problem) => problem.place.indexOf(place + '/modifiers') === 0 || problem.code === 'wrong_type').length > 0;
        const shown = sampleValue(answer, place);
        const groups = answer && passDone ? answer.groups.filter((group) => group.field === field) : [];
        // A warning (a colour that is no hex colour) is said under the value and leaves the row's state as it is: its records
        // are ready. The row's mark is then the outline warning, never the tick (rowMark).
        const stopping = groups.filter((group) => !group.warning).length;
        const defaults = answer && passDone ? answer.defaults.filter((used) => used.place === place || used.place.indexOf(place + '/') === 0) : [];
        const isEnd = field === 'windowEnd';
        const asksEnd = isEnd && !!value && !!value.path && (atEnd.length > 0 || typeof value.endDateIncluded === 'boolean');
        const noun = (count: number): string => (count === 1 ? record : records);
        const showLink = (first: RecordRef | undefined, count: number, marker: string) =>
            first && (!sample || !sample.record || sample.record.id !== first.id) ? (
                <Link as="button" className={s.recLink} onClick={() => setChoice(first.id)} data-action="show-it" data-show={marker}>{count === 1 ? L.showIt : fill(L.showName, { name: first.name || L.noName })}</Link>
            ) : null;
        // A fixed value: the sentence under the whole value unit. What the box refused comes first; a value not entered
        // yet says so as soon as it shows; then what the server says of the value.
        const fixedNow = value && value.fixed ? value.fixed : null;
        const fixedSays = !fixedNow ? '' : refusedAt.field === field && refusedAt.key ? L[refusedAt.key] : fixedText(fixedNow) === '' ? (reveal.quiet(field + '-fixed') ? '' : L.enterFixed) : check.state === 'done' && atFixed.length > 0 ? fieldProblemText(atFixed[0], label, L) : '';
        // The box is red for a value not entered or one the server refuses; a refused key alone shows its sentence only.
        const fixedWrong = !!fixedNow && (fixedText(fixedNow) === '' || (check.state === 'done' && atFixed.length > 0));
        let valueView: JSX.Element;
        /** There is a value to show, or one is waited for: a stacked row has its value line only then. */
        let hasValue = true;
        // The Travel column holds text that is no travel Chrona saved: the row's mark is the warning's, not the tick.
        let travelUnread = false;
        // A field that is not used reads so at once: there is nothing to wait for.
        if (!value) {
            valueView = <span className={s.soft}>{info.required ? '–' : L.notUsed}</span>;
            hasValue = false;
        } else if (check.state === 'loading' || (check.state === 'idle' && !answer)) valueView = <span className={s.spinStart}><Spinner size="extra-tiny" aria-label={L.checkingFields} /></span>;
        // A value that is to fix shows none: what is wrong reads under its picker.
        else if (!shown || mine.filter((problem) => problem.kind === 'toFix').length > 0) {
            valueView = <span className={s.soft}>–</span>;
            hasValue = false;
        }
        else if (shown.problem) {
            valueView = (
                <span className={s.valueProblem} data-value-problem={shown.problem.code}>
                    <span className={s.warn}><Warning12Filled /></span>
                    <span>{recordProblemText(shown.problem.code, shown.problem.parameters, shown.problem.sentence, L, words)}</span>
                </span>
            );
        } else if (!shown.final.type) valueView = <span className={s.soft}>{written ? (field === 'pinned' ? L.emptyPin : field === 'travel' ? L.emptyTravel : L.emptyFills) : L.empty}</span>;
        // The Travel column holds Chrona's own document: the cell says its trip in words, or that the text is none.
        else if (field === 'travel' && travelSaid(shown.final.text, L) === null) {
            travelUnread = true;
            valueView = (
                <span className={s.valueProblem} data-value-problem="travel_unread">
                    <span className={s.warn}><Warning12Filled /></span>
                    <span>{L.travelUnread}</span>
                </span>
            );
        } else if (field === 'travel') valueView = <span data-travel-trip="">{travelSaid(shown.final.text, L)}</span>;
        else {
            valueView = (
                <span>
                    {shown.final.type === 'boolean' && shown.final.text === 'Yes' ? L.yes : shown.final.type === 'boolean' && shown.final.text === 'No' ? L.no : shownText(shown.final, value.endDateIncluded, isEnd, DATE_LOCALES[LANG] || 'en-GB', L)}
                    {shown.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
                </span>
            );
        }
        const notEntered = !!fixedNow && fixedText(fixedNow) === '';
        const hasMods = info.modifiers && !!value && !!value.path && !deleted;
        const kind = rowState(mine.concat((unset || notEntered) && mine.length === 0 ? [{ code: unset ? 'field_not_set' : 'fixed_value_not_set', place: place, kind: 'toSet', sentence: '' }] : []), stopping, !!value, passDone);
        return (
            <TableRow key={field} className={narrow ? s.stackRow : undefined} data-field-row={field} data-row-state={kind}>
                <TableCell className={mergeClasses(s.cellTop, narrow && s.stackCell, narrow && s.stackLabel)}>
                    <Explain text={fill(L[infoKey] || '', words)} marker={'f-' + field} label={{ id: uid + '-l-' + field }} required={info.required} styles={s}>{label}</Explain>
                </TableCell>
                <TableCell className={mergeClasses(s.cellTop, narrow && s.stackCell, narrow && (hasMods ? s.stackPick : s.stackPickWide))}>
                    <div className={mergeClasses(s.valueUnit, props.flash === 'f-' + field && s.flash)} data-flash={props.flash === 'f-' + field ? props.flash : undefined}>
                        <ColumnPicker
                            marker={field}
                            start={table}
                            fit={fit}
                            of={of}
                            tables={props.tables}
                            onRead={props.onReadTable}
                            tableName={props.tableName}
                            invalid={unset || deleted || rest.filter((problem) => problem.place === place + '/path').length > 0}
                            missing={unset}
                            onPick={(pick) =>
                                props.edit((draft) => {
                                    if (pick.kind === 'notUsed') pickNotUsed(draft, side, field);
                                    else if (pick.kind === 'fixed') pickFixed(draft, side, field, fixedType(info));
                                    else pickColumn(draft, side, field, pick.path);
                                })
                            }
                            styles={s}
                        />
                        {value && value.fixed ? (
                            <FixedInput
                                marker={field}
                                label={label}
                                coordinate={isCoordinate(field)}
                                fixed={value.fixed}
                                wrong={fixedWrong}
                                onRefused={(key) => setRefusedAt((before) => (before.field === field && before.key === key ? before : key || before.field === field ? { field: field, key: key } : before))}
                                onChange={(fixed) => {
                                    props.fields.typing();
                                    props.edit((draft) => setFixed(draft, side, field, fixed));
                                }}
                                styles={s}
                            />
                        ) : null}
                    </div>
                    {fixedSays ? <Under tone="bad" text={fixedSays} marker={field + '-fixed'} styles={s} /> : null}
                    {asksEnd ? (
                        <div className={s.endQuestion} data-end-included={field} data-reveal={field + '-end'}>
                            <span id={uid + '-q-' + field} className={s.endLabel}>
                                {L.endIncludedQ}
                                <Info label={L.endIncludedQ} text={L.endIncludedInfo} marker={'end-' + field} styles={s} />
                            </span>
                            <RadioGroup className={typeof value.endDateIncluded === 'boolean' || reveal.quiet(field + '-end') ? undefined : s.modeUnset} layout="horizontal" aria-labelledby={uid + '-q-' + field} required value={value.endDateIncluded === true ? 'yes' : value.endDateIncluded === false ? 'no' : ''} onChange={(event, data) => props.edit((draft) => setEndIncluded(draft, side, field, data.value === 'yes'))}>
                                <Radio value="yes" label={L.yes} />
                                <Radio value="no" label={L.no} />
                            </RadioGroup>
                        </div>
                    ) : null}
                    {atEnd.length > 0 && !reveal.quiet(field + '-end') ? <Under tone="bad" text={L.sayEndIncluded} marker={field + '-end'} styles={s} /> : null}
                    {need ? <Under tone="bad" text={need} marker={field} styles={s} /> : null}
                    {warnings.map((warning) => (
                        <Under key={warning.code} tone="warning" text={warningText(warning, L)} marker={field + '-warning'} styles={s} />
                    ))}
                </TableCell>
                <TableCell className={mergeClasses(s.cellTop, narrow && s.stackCell, narrow && (hasMods ? s.stackMods : s.none))}>
                    {hasMods ? (
                        <Button size="small" appearance="outline" className={modsWrong ? s.pickInvalid : undefined} icon={modifiers === 0 ? <Add16Regular /> : undefined} onClick={() => setDialog({ field: field, step: -1, match: null })} aria-haspopup="dialog" aria-label={fill(L.modsOf, { field: label }) + ': ' + (modifiers === 0 ? L.modsAdd : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) }))} data-mods={field} data-mods-count={modifiers}>
                            {modifiers === 0 ? L.modsAdd : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) })}
                        </Button>
                    ) : null}
                </TableCell>
                <TableCell className={mergeClasses(s.cellTop, s.valueCell, narrow && s.stackCell, narrow && s.stackValue, narrow && !hasValue && groups.length === 0 && defaults.length === 0 && s.none)} data-value={field}>
                    {narrow ? (
                        // The table head is hidden here: the line says whose value it is, then the value.
                        hasValue ? (
                            <div className={s.stackValueLine}>
                                {sampleName ? <span className={s.stackCaption} data-value-caption="">{fill(L.valueForLine, { name: sampleName })}</span> : null}
                                <span data-value-text="">{valueView}</span>
                            </div>
                        ) : null
                    ) : (
                        <div data-value-text="">{valueView}</div>
                    )}
                    {groups.map((group, index) => (
                        <div key={group.code + index} className={s.recLine} data-fails={group.code} data-warning={group.warning ? '' : undefined}>
                            <span>
                                {fill(L.failsFor, { what: recordProblemText(group.code, group.parameters, group.sentence, L, words), count: String(group.count), records: noun(group.count) }) + ' '}
                                <RecordNames records={group.records} count={group.count} onMore={() => props.onMore(side, { code: group.code, sentence: group.sentence, field: group.field, place: group.place, parameters: group.parameters, unmatched: group.unmatched, fixes: group.fixes, match: group.match, warning: group.warning })} moreLabel={fill(L.rvShowAllOf, { count: String(group.count), label: causeText(group, names, L) })} styles={s} />
                            </span>
                            {showLink(group.records[0], group.count, field + '-' + index)}
                            {matchFixOf(group) ? (
                                <Link as="button" className={s.recLink} onClick={() => { const fix = matchFixOf(group); if (fix) setDialog({ field: field, step: fix.step, match: fix.from }); }} data-action="add-a-match" data-match-for={field}>{L.addAMatch}</Link>
                            ) : null}
                        </div>
                    ))}
                    {defaults.map((used, index) => (
                        <div key={'d' + index} className={s.recLine} data-defaults="">
                            <span>
                                {fill(L.defaultFor, { count: String(used.ifEmpty + used.anyOther), records: noun(used.ifEmpty + used.anyOther) }) + ' '}
                                <RecordNames records={used.records} count={used.ifEmpty + used.anyOther} styles={s} />
                            </span>
                            {showLink(used.records[0], used.ifEmpty + used.anyOther, field + '-d' + index)}
                        </div>
                    ))}
                </TableCell>
                <TableCell className={mergeClasses(s.cellTop, s.stateCell, narrow && s.stackCell, narrow && s.stackState)}><StateGlyph kind={rowMark(kind, warnings.length + groups.length - stopping + (travelUnread ? 1 : 0))} styles={s} /></TableCell>
            </TableRow>
        );
    };

    // A Which filter that cannot be run keeps the fields from being read: the pane says which, with a link to it, and shows no count.
    const blocked = answer && check.state === 'done' ? answer.blocked : [];
    const blockedSide: Side | '' = blocked.length === 0 ? '' : blocked.filter((problem) => problem.place.indexOf(filterPlace(side)) === 0).length > 0 ? side : side === 'work' ? 'resources' : 'work';
    const blockedTitle = blockedSide ? fill(L.whichOf, { records: blockedSide === 'resources' ? names.resources : names.works }) : '';
    const groupWords: Record<string, string> = { board: L.usedBoard, boardAndAutoSchedule: L.usedBoth, autoSchedule: L.usedAuto };
    const failText = check.failure ? (check.failure.kind === 'denied' ? deniedText(check.failure, config.resourceTable || '', config.workTable || '', names, L) : check.failure.kind === 'down' ? L.fieldsUnchecked : check.failure.sentence) : '';
    const fieldsPane = (
        <div className={s.paneBody} data-ready={passDone && answer && answer.counts ? answer.counts.ready + '/' + answer.counts.total : ''} data-fields-check={check.state} data-fields-pass={check.pass}>
            {config.mode === 'none' ? (
                <div className={s.note} data-note="none">
                    <span className={s.soft}><Info16Regular /></span>
                    <span>{L.noneNote}</span>
                </div>
            ) : null}
            <div className={s.sampleRow}>
                <SamplePicker side={side} sample={sample} last={props.fields.last} disabled={check.state === 'failed' || !sample} onPick={setChoice} search={searchSample} styles={s} />
                {check.pass === 'loading' ? (
                    <span className={s.caption} role="status" aria-busy="true" data-pass="counting">
                        <Spinner size="extra-tiny" label={answer && answer.read ? fill(L.readySoFar, { read: String(answer.read) }) : L.countingRecords} labelPosition="after" />
                    </span>
                ) : null}
            </div>
            {blockedSide ? (
                <MessageBar className={s.blockedBar} intent="warning" data-fields-blocked={blockedSide}>
                    <MessageBarBody>{fill(L.fieldsBlocked, { section: blockedTitle })}</MessageBarBody>
                    <MessageBarActions>
                        <Button size="small" onClick={() => (blockedSide === side ? setSection('which') : props.onWhich(blockedSide))} data-action="go-which">{fill(L.goTo, { label: blockedTitle })}</Button>
                    </MessageBarActions>
                </MessageBar>
            ) : null}
            {check.state === 'failed' && check.failure ? <ReadFail text={failText} onAgain={props.fields.again} styles={s} /> : null}
            {check.pass === 'failed' && check.passFailure ? <ReadFail text={check.passFailure.kind === 'fault' ? check.passFailure.sentence : check.passFailure.kind === 'denied' ? deniedText(check.passFailure, config.resourceTable || '', config.workTable || '', names, L) : L.countsUnread} onAgain={props.fields.again} styles={s} /> : null}
            <div className={s.tableWrap}>
                <Table className={narrow ? s.stackTable : s.fieldsTable} aria-label={titles.fields} data-fields-table={side} data-fields-layout={narrow ? 'stacked' : 'table'}>
                    <TableHeader className={narrow ? s.none : undefined}>
                        <TableRow>
                            <TableHeaderCell className={s.colNeed}>{L.chronaNeeds}</TableHeaderCell>
                            <TableHeaderCell className={s.colColumn}>{L.yourColumn}</TableHeaderCell>
                            <TableHeaderCell className={s.colMods}>{L.modifiers}</TableHeaderCell>
                            <TableHeaderCell data-value-header="">{sampleName ? fill(L.valueFor, { name: sampleName }) : L.valueHeader}</TableHeaderCell>
                            <TableHeaderCell className={s.colState}><span className={s.hidden}>{L.statusColumn}</span></TableHeaderCell>
                        </TableRow>
                    </TableHeader>
                    <TableBody className={narrow ? s.stackBody : undefined}>
                        {fieldGroups(side, config, props.modes).map((group) => [
                            <TableRow key={'g-' + group.usedBy} className={mergeClasses(s.groupRow, narrow && s.stackGroup)} data-field-group={group.usedBy}>
                                <TableCell colSpan={5} className={mergeClasses(s.groupCell, narrow && s.stackGroupCell)}>{groupWords[group.usedBy] || group.usedBy}</TableCell>
                            </TableRow>,
                            group.rows.map(row),
                        ])}
                    </TableBody>
                </Table>
            </div>
        </div>
    );
    const whichFailure = whichValid && whichCheck.state === 'failed' ? whichCheck.failure : null;
    const whichAnswer = whichValid ? whichCheck.answer : null;
    const whichPane = (
        <div className={s.paneBody} data-which={isMatching(filter) ? 'matching' : 'all'} data-which-check={!isMatching(filter) ? 'none' : whichCounting ? 'loading' : whichCheck.state} data-which-state={whichIs.kind}>
            <FilterEditor
                marker={side}
                table={table}
                place={filterPlace(side)}
                filter={filter}
                allLabel={L.allRecords}
                matchLabel={L.onlyMatching}
                label={titles.which}
                records={records}
                problems={whichAnswer ? whichAnswer.problems : []}
                checked={!!whichAnswer}
                count={{
                    state: whichFailure ? 'failed' : !whichCounting && whichAnswer && whichAnswer.matching !== null && whichAnswer.total !== null ? 'done' : 'counting',
                    matching: whichAnswer && whichAnswer.matching !== null ? whichAnswer.matching : 0,
                    total: whichAnswer && whichAnswer.total !== null ? whichAnswer.total : 0,
                    failText: whichFailure ? (whichFailure.kind === 'fault' ? whichFailure.sentence : whichFailure.kind === 'denied' ? deniedSays(whichFailure) : L.matchesUnread) : '',
                    onAgain: props.which.again,
                }}
                tables={props.tables}
                onReadTable={props.onReadTable}
                tableName={props.tableName}
                conditions={props.conditions}
                onCondition={props.onCondition}
                recordNames={props.recordNames}
                searchRecords={props.searchRecords}
                onChange={(next, typed) => {
                    if (typed) props.onTyping();
                    props.edit((draft) => putFilter(draft, side, next));
                }}
                flash={props.flash === 'which-' + side}
                styles={s}
            />
        </div>
    );
    const dialogInfo = dialog ? fieldsShown(side, config, props.modes).filter((one) => one.field === dialog.field)[0] : undefined;
    const dialogValue = dialog ? valueOf(config, side, dialog.field) : null;
    const lower = (text: string): string => (KEEP_CASE ? text : text.toLowerCase());
    const paneInfo = at === 'which' ? L.whichInfo : at === 'fields' ? fill(side === 'resources' ? L.fieldsInfoResources : L.fieldsInfoWork, words) : at === 'skills' ? fill(L.skInfoHeld, { resource: lower(names.resource), work: lower(names.work) }) : at === 'requiredSkills' ? fill(L.skInfoRequired, { resource: lower(names.resource), work: lower(names.work) }) : at === 'preferences' ? fill(L.prInfo, { resources: names.resources, work: names.work }) : at === 'territories' ? fill(L.trInfo, { resource: names.resource }) : at === 'territory' ? fill(L.wtInfo, { resource: names.resource, work: names.work }) : '';
    return (
        <div className={s.split} data-step={side} data-table={record}>
            <TabList className={s.rail} vertical appearance="subtle" selectedValue={at} selectTabOnFocus onTabSelect={(event, data) => setSection(data.value as SectionKey)} aria-label={L.sections} data-rail-list="">
                {sections.map(rail)}
            </TabList>
            <div className={s.pane} ref={pane} role="tabpanel" id={uid + '-pane'} aria-labelledby={uid + '-' + at} data-pane={at}>
                <h3 className={s.paneTitle}>
                    {paneInfo ? (
                        <Explain text={paneInfo} marker={'section-' + at} required={at === 'which'} heading large styles={s}>{titles[at]}</Explain>
                    ) : (
                        titles[at]
                    )}
                </h3>
                {at === 'which' ? whichPane : at === 'fields' ? fieldsPane : at === 'availability' ? (
                    <AvailabilitySection
                        config={config}
                        names={names}
                        support={mode && mode.availabilitySource ? mode.availabilitySource : null}
                        hold={props.availability}
                        edit={props.edit}
                        draft={props.draft}
                        calendarId={props.calendarId}
                        current={props.current}
                        tables={props.tables}
                        onReadTable={props.onReadTable}
                        tableName={props.tableName}
                        conditions={props.conditions}
                        onCondition={props.onCondition}
                        recordNames={props.recordNames}
                        searchRecords={props.searchRecords}
                        onToast={props.onToast}
                        onMore={(cause) => props.onMore(side, cause)}
                        onSection={(to) => setSection(to)}
                        onField={(field) => props.onField(side, field)}
                        target={target && target.section === 'availability' ? { source: target.source === undefined ? -1 : target.source, match: target.match, focus: target.focus } : null}
                        onTarget={props.onTarget}
                        flash={props.flash}
                        styles={s}
                    />
                ) : at === 'skills' || at === 'requiredSkills' ? (
                    <SkillsSection
                        side={skillSide}
                        config={config}
                        names={names}
                        support={mode && mode.skillSource ? mode.skillSource : null}
                        hold={props.skills}
                        fields={props.fields}
                        edit={props.edit}
                        draft={props.draft}
                        calendarId={props.calendarId}
                        current={props.current}
                        tables={props.tables}
                        onReadTable={props.onReadTable}
                        tableName={props.tableName}
                        conditions={props.conditions}
                        onCondition={props.onCondition}
                        recordNames={props.recordNames}
                        searchRecords={props.searchRecords}
                        onToast={props.onToast}
                        onMore={(cause) => props.onMore(side, cause)}
                        onWhich={() => setSection('which')}
                        target={target && (target.section === 'skills' || target.section === 'requiredSkills') ? { source: target.source === undefined ? -1 : target.source, part: target.part === undefined ? -1 : target.part, step: target.step } : null}
                        onTarget={props.onTarget}
                        flash={props.flash}
                        styles={s}
                    />
                ) : at === 'territories' || at === 'territory' ? (
                    <TerritoriesSection
                        side={side}
                        config={config}
                        names={names}
                        support={mode && mode.territory ? mode.territory : null}
                        hold={props.territories}
                        fields={props.fields}
                        edit={props.edit}
                        draft={props.draft}
                        calendarId={props.calendarId}
                        current={props.current}
                        tables={props.tables}
                        onReadTable={props.onReadTable}
                        tableName={props.tableName}
                        conditions={props.conditions}
                        onCondition={props.onCondition}
                        recordNames={props.recordNames}
                        searchRecords={props.searchRecords}
                        onToast={props.onToast}
                        onMore={(cause) => props.onMore(side, cause)}
                        onWhich={() => setSection('which')}
                        onOther={props.onTerritory}
                        target={target && (target.section === 'territories' || target.section === 'territory') ? { index: target.source === undefined ? -1 : target.source, part: target.territory || '', step: target.step } : null}
                        onTarget={props.onTarget}
                        flash={props.flash}
                        styles={s}
                    />
                ) : (
                    <PreferencesSection
                        config={config}
                        names={names}
                        support={mode && mode.preference ? mode.preference : null}
                        hold={props.preferences}
                        fields={props.fields}
                        edit={props.edit}
                        tables={props.tables}
                        onReadTable={props.onReadTable}
                        tableName={props.tableName}
                        conditions={props.conditions}
                        onCondition={props.onCondition}
                        recordNames={props.recordNames}
                        searchRecords={props.searchRecords}
                        onToast={props.onToast}
                        onBlocked={(place) => {
                            // What blocks the check: a Which section of either table, or a field of the resources (their Name).
                            const to = placeTarget(place);
                            if (to && to.kind === 'which') {
                                if (to.side === side) setSection('which');
                                else props.onWhich(to.side);
                            } else if (to && to.kind === 'field') props.onField(to.side, to.field);
                        }}
                        target={target && target.section === 'preferences' ? { index: target.source === undefined ? -1 : target.source, part: target.preference || '' } : null}
                        onTarget={props.onTarget}
                        flash={props.flash}
                        styles={s}
                    />
                )}
                {dialog && dialogInfo && dialogValue && dialogValue.path ? (
                    <ModifiersDialog
                        key={dialog.field}
                        side={side}
                        info={dialogInfo}
                        label={fieldLabel(dialog.field)}
                        table={table}
                        value={dialogValue}
                        open={dialog}
                        names={names}
                        tables={props.tables}
                        onReadTable={props.onReadTable}
                        tableName={props.tableName}
                        calendarId={props.calendarId}
                        current={props.current}
                        draft={props.draft}
                        choice={choice}
                        onChoice={setChoice}
                        search={searchSample}
                        onDone={(mods) => {
                            const field = dialog.field;
                            props.edit((draft) => setModifiers(draft, side, field, mods));
                            closeDialog();
                        }}
                        onCancel={closeDialog}
                        styles={s}
                    />
                ) : null}
            </div>
        </div>
    );
}
