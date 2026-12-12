import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, Link, MessageBar, MessageBarActions, MessageBarBody, Radio, RadioGroup, Spinner, mergeClasses, useId } from '@fluentui/react-components';
import { Add16Regular, CheckmarkCircle16Filled, ChevronUp16Regular, Circle16Regular, Delete16Regular, ErrorCircle16Filled, Warning12Filled, Warning16Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { DATE_LOCALES, NO_TERRITORIES, PLACE_NO_TERRITORY, PLACE_TERRITORIES, PLACE_NO_WORKS_IN, PLACE_WORK_TERRITORY, SIDE_KEY, TERRITORY_CHOICE_WORDS, TERRITORY_MEANING_WORDS, TERRITORY_SCOPE, addTerritoryCard, canonical, deniedText, failureOf, filterOf, noTerritoryOf, noWorksInAsked, noWorksInOf, pathLabels, pickTerritoryColumn, pickWorkTerritory, pickWorkTerritoryNotUsed, recordProblemText, relationOf, rowsTwice, removeTerritoryCard, restoreTerritoryCard, rowsTable, setNoTerritory, setNoWorksIn, setTerritoryFilter, setTerritoryMeaning, setTerritoryModifiers, setWorkTerritoryModifiers, sourceState, tablesOfPath, territoriesAnswerOf, territoriesKey, territoriesSet, territoriesState, territoryCardProblems, territoryCardsOf, territoryCodeKnown, territoryGroups, territoryOther, territoryOtherNone, territoryPlace, territoryProblemText, territoryRecordText, territoryRows, territoryTitle, territoryUnset, inRows, trailStep, workTerritoryOf } from './setupLogic';
import type { CauseDoc, Conditions, Config, DraftDoc, Failure, Fit, ModDoc, Names, PathDoc, PickerOf, Problem, ProblemGroup, RecordRef, SampleValueDoc, Side, TableDetail, TableRead, Tables, TerritoriesAnswer, TerritoriesCheck, TerritoryCardDoc, TerritoryMeaningDoc, TerritorySupport, ValueDoc } from './setupLogic';
import { CHECK_DRAFT, DESCRIBE, Explain, Info, ReadFail, ReadWait, RecordNames, UNREADABLE, Under, ask, describedEpoch, readDescribed, logFailure } from './setupShell';
import type { Actions, Answer, Styles } from './setupShell';
import { useReveal } from './setupShell';
import { ColumnPicker, SamplePicker } from './setupPicker';
import type { RowsSeam } from './setupPicker';
import { FilterEditor } from './setupFilter';
import type { RecordsFound } from './setupFilter';
import { ModifiersDialog } from './setupModifiers';
import type { FieldsHold } from './setupTableStep';

// The Territories section of the resources' step and the Territory section of the work's step (setup-pages.md sections
// 7.5 and 8.5). The resources have any number of cards, one open at a time, each one place territories are read from
// with one meaning, then the choice for a resource with no Works in territory and a preview of the sample resource's
// territories by meaning. The work item has one territory and the choice for a work item with none. One module serves
// both sides. The sections hold no rule of their own (decision D1): which columns and tables can be picked, what kind a
// value gives, whether a setting is right, what each card gives, the result by meaning, what does not apply and every
// count come from the server. The page's own are what a change resets, when a choice shows, the titles and summaries,
// and the words. Nothing here compares the resources' territories with the work items'.
//
// Calls: a side is checked by the page (useTerritoriesCheck, chr_AdapterCheckDraft with the scope
// `resources.territories` or `work.territory`) once it has a card or a territory, as soon as Connect's picks are made in
// a mode that reads territories, and again when its settings, its table's Which filter or Time zone field, or the
// table's sample record change (the resources' also when the work item's territory changes: one kind for the whole
// setup), so the rail, the tabs and the footer carry its state on every step. A side with nothing set asks nothing.
// With the section on screen one change is two calls: the sample only, so the values and the preview show at once,
// then the pass over every record, asked again only while it goes on (its continuation); off screen the pass alone.
// Another sample record asks for the sample only. A value's picker describes each level it opens, once for the way
// that leads there (chr_AdapterDescribe, part `table` with `territory`), kept for the visit; its search is one call
// once the typing rests. The modifiers dialog of a value asks for that one value (the sample only) on each change.
export type TerritoriesHold = {
    check: TerritoriesCheck;
    again: () => void;
    typing: () => void;
    /** The tables a value's picker has described, each for the way that leads to it. */
    described: Tables;
    describe: (table: string, way: string[], again?: boolean) => void;
    /** What a page of a level's related tables asks with (`territory`), for a card's level described without them; null for the work item's territory and inside a related table's rows. */
    rowsOf: (way: string[]) => Record<string, unknown> | null;
};
/** A territory setting a link goes to: the card (-1 for none), the part of it the place names, and the modifier to open the dialog on (-1 for none). */
export type TerritoriesTarget = { index: number; part: string; step: number };

const describedKey = (table: string, way: string[]): string => table + '|' + way.join('>');

/**
 * The check of one territories section for the draft on the page, kept by the page so the rail, the tabs and the footer
 * read it on every step. `choice` is the table's sample record, the one choice its Fields table also reads. On screen
 * (`shown`) the sample is asked first, then the pass over every record with its continuation; off screen the pass
 * alone, whose answer carries the sample too. An answer older than the last request is dropped; a failed check shows no
 * older state (AGENTS.md section 0.1).
 */
export function useTerritoriesCheck(side: Side, on: boolean, shown: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions, choice: string): TerritoriesHold {
    const [check, setCheck] = useState<TerritoriesCheck>(NO_TERRITORIES);
    const [tick, setTick] = useState(0);
    const [described, setDescribed] = useState<Tables>({});
    const describedRef = useRef<Tables>({});
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    /** The draft the pass over every record last finished for: a new sample record alone does not ask for it again. */
    const passed = useRef<{ key: string; answer: TerritoriesAnswer } | null>(null);
    const key = territoriesKey(config, side);
    const some = territoriesSet(config, side);
    const table = (side === 'resources' ? config.resourceTable : config.workTable) || '';
    const resourceTable = config.resourceTable || '';
    const workTable = config.workTable || '';
    /** The table's Which filter the sample was picked inside: after a change the Fields check picks the first record again. */
    const filterNow = canonical(filterOf(config, side));
    const filterSeen = useRef(filterNow);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // Other tables are offered and refused differently: what the pickers described is for the two tables it was asked with.
    // Refresh drops the levels too (setupShell, describedEpoch).
    const pickerFor = resourceTable + '|' + workTable + '|' + describedEpoch(calendarId);
    const pickerNow = useRef(pickerFor);
    pickerNow.current = pickerFor;
    useEffect(() => {
        describedRef.current = {};
        setDescribed({});
    }, [pickerFor]);

    const request = (more: Record<string, unknown>, sample: string): Record<string, unknown> => {
        const body: Record<string, unknown> = Object.assign({ draft: draft(), scope: { section: TERRITORY_SCOPE[side] }, sequence: asked.current }, more);
        if (sample) {
            const samples: Record<string, unknown> = {};
            samples[SIDE_KEY[side]] = { id: sample };
            body.samples = samples;
        }
        return body;
    };
    const warnUnknown = (answer: TerritoriesAnswer): void => {
        answer.problems.concat(answer.blocked).forEach((problem) => {
            if (!territoryCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
        });
    };
    const runCheck = (sample: string): void => {
        const mine = ++asked.current;
        const forKey = key;
        const fail = (answer: Answer, part: 'sample' | 'pass'): void => {
            const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
            logFailure(CHECK_DRAFT, failed);
            if (part === 'sample') setCheck({ state: 'failed', key: forKey, answer: null, failure: failed, pass: 'idle', passFailure: null });
            else setCheck((before) => Object.assign({}, before, { pass: 'failed', passFailure: failed }));
        };
        /** The pass over every record, asked again while it goes on. `sampled` says the sample's own answer is on the page already. */
        const round = (continuation: string, sampled: boolean): void => {
            void ask(current, CHECK_DRAFT, calendarId, request(continuation ? { continuation: continuation } : {}, sample)).then((more) => {
                if (!alive.current || mine !== asked.current) return;
                const next = more.ok ? territoriesAnswerOf(more.value, side) : null;
                // A continuation that stands still would be asked without end.
                if (!more.ok || !next || next.sampleOnly || (next.continuation && next.continuation === continuation)) {
                    fail(more, sampled ? 'pass' : 'sample');
                    return;
                }
                warnUnknown(next);
                // Connect's own problem, or a Which filter that cannot be run, stopped the check before any record: there was no pass.
                if (!next.sample || next.blocked.length > 0) {
                    setCheck({ state: 'done', key: forKey, answer: next, failure: null, pass: 'idle', passFailure: null });
                    return;
                }
                if (!next.continuation) passed.current = { key: forKey, answer: next };
                setCheck({ state: 'done', key: forKey, answer: next, failure: null, pass: next.continuation ? 'loading' : 'done', passFailure: null });
                if (next.continuation) round(next.continuation, true);
            });
        };
        // The last answer stays drawn, veiled, while the new one is waited for; an answer for another draft is marked by its key.
        setCheck((before) => Object.assign({}, before, { state: 'loading', key: forKey, failure: null, passFailure: null }));
        const done = passed.current && passed.current.key === forKey ? passed.current.answer : null;
        // Not on screen, and no pass for this draft yet: the pass alone, which answers the sample too.
        if (!shown && !done) {
            round('', false);
            return;
        }
        void ask(current, CHECK_DRAFT, calendarId, request({ sampleOnly: true }, sample)).then((answer) => {
            if (!alive.current || mine !== asked.current) return;
            const first = answer.ok ? territoriesAnswerOf(answer.value, side) : null;
            if (!answer.ok || !first || !first.sampleOnly) {
                fail(answer, 'sample');
                return;
            }
            warnUnknown(first);
            // The same draft with another sample record: the pass over every record stands.
            if (done) {
                const merged = Object.assign({}, first, {
                    sampleOnly: false,
                    counts: done.counts,
                    groups: done.groups,
                    defaults: done.defaults,
                    read: done.read,
                    cards: first.cards.map((one, index) => Object.assign({}, one, done.cards[index] ? { notReady: done.cards[index].notReady } : {})),
                    work: first.work && done.work ? Object.assign({}, first.work, { notReady: done.work.notReady }) : first.work,
                });
                setCheck({ state: 'done', key: forKey, answer: merged, failure: null, pass: 'done', passFailure: null });
                return;
            }
            // Connect's own problem, or a Which filter that cannot be run: there is no pass to ask for.
            if (!first.sample || first.blocked.length > 0) {
                setCheck({ state: 'done', key: forKey, answer: first, failure: null, pass: 'idle', passFailure: null });
                return;
            }
            setCheck({ state: 'done', key: forKey, answer: first, failure: null, pass: 'loading', passFailure: null });
            round('', true);
        });
    };
    useEffect(() => {
        if (!on || !some) {
            // Nothing to check before Connect's picks in a mode that reads territories, or while the side has nothing set: no state of an earlier draft stays.
            asked.current++;
            passed.current = null;
            typed.current = false;
            setCheck(NO_TERRITORIES);
            return undefined;
        }
        // The table's filter changed: the sample picked before may be one the filter leaves out, which the server refuses.
        // The Fields check picks the first record again; this check asks for the first record that matches meanwhile.
        const stale = filterSeen.current !== filterNow && !!choice;
        if (!choice) filterSeen.current = filterNow;
        if (!typed.current) {
            runCheck(stale ? '' : choice);
            return undefined;
        }
        typed.current = false;
        const timer = setTimeout(() => runCheck(stale ? '' : choice), 400);
        return () => clearTimeout(timer);
    }, [on, some, key, choice, tick, shown && !passed.current]);

    /**
     * One table as a territory value's picker sees it (chr_AdapterDescribe, part `table` with `territory`): its
     * columns and its related records, each refused one with its reason and code, without the tables whose rows belong
     * to it (`rows` false): for a card the picker reads those in pages (loop C). It is read once for the way that leads
     * to it; `again` reads it once more after a failed read.
     */
    const territoryOf = (way: string[]): Record<string, unknown> => {
        const territory: Record<string, unknown> = { side: SIDE_KEY[side], resourceTable: resourceTable };
        if (workTable) territory.workTable = workTable;
        if (way.length > 0) territory.at = way.map(trailStep);
        return territory;
    };
    // The work item has one territory and its picker reads no rows; a card's level reads them, but not inside rows.
    const rowsApart = (way: string[]): boolean => SIDE_KEY[side] === 'resource' && !inRows(way);
    const describe = (name: string, way: string[], again?: boolean): void => {
        const at = describedKey(name, way);
        const held = describedRef.current[at];
        if (!name || !resourceTable || (held && !(again && held.state === 'failed'))) return;
        const forPicker = pickerFor;
        const put = (read: TableRead): void => {
            const next: Tables = Object.assign({}, describedRef.current);
            next[at] = read;
            describedRef.current = next;
            if (alive.current) setDescribed(next);
        };
        put({ state: 'loading', table: null, failure: null });
        const detail: TableDetail = { logicalName: name, displayName: '', displayCollectionName: '', columns: [], relationships: [], rowsApart: rowsApart(way) };
        const territory = territoryOf(way);
        const round = (continuation: string): void => {
            const body: Record<string, unknown> = { part: 'table', table: name, rows: false, territory: territory };
            if (continuation) body.continuation = continuation;
            void readDescribed(current, calendarId, body).then((answer) => {
                // Other tables were picked meanwhile: this answer is for the ones before.
                if (forPicker !== pickerNow.current) return;
                const page = answer.ok ? (answer.value.table as TableDetail | undefined) : undefined;
                const next = answer.ok ? answer.value.continuation : undefined;
                if (!answer.ok || !page || !Array.isArray(page.columns) || !Array.isArray(page.relationships) || (next !== undefined && (typeof next !== 'string' || !next || next === continuation))) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                    logFailure(DESCRIBE, failed);
                    put({ state: 'failed', table: null, failure: failed });
                    return;
                }
                detail.displayName = page.displayName || '';
                detail.displayCollectionName = page.displayCollectionName || '';
                page.columns.forEach((column) => detail.columns.push(column));
                page.relationships.forEach((one) => detail.relationships.push(one));
                if (next) round(next as string);
                else put({ state: 'done', table: detail, failure: null });
            });
        };
        round('');
    };
    return {
        check: check,
        again: () => setTick((before) => before + 1),
        typing: () => {
            typed.current = true;
        },
        described: described,
        describe: describe,
        rowsOf: (way) => (rowsApart(way) ? { territory: territoryOf(way) } : null),
    };
}

export type TerritoriesProps = {
    side: Side;
    config: Config;
    names: Names;
    /** What a territory takes, as the mode says it. */
    support: TerritorySupport | null;
    hold: TerritoriesHold;
    /** The table's Fields check: its sample record is the one choice this section reads too. */
    fields: FieldsHold;
    edit: (change: (config: Config) => void) => void;
    draft: () => DraftDoc;
    calendarId: string;
    current: () => Actions;
    tables: Tables;
    onReadTable: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    conditions: Conditions;
    onCondition: (table: string, path: PathDoc, records: string[], again?: boolean) => void;
    recordNames: Record<string, string>;
    searchRecords: (table: string, path: PathDoc, text: string) => Promise<RecordsFound>;
    /** A toast; with `undo` it stays until it is dismissed or the next change. */
    onToast: (title: string, undo: (() => void) | null) => void;
    /** "and n more" beside the records not ready: opens Review's All records on that cause. */
    onMore: (cause: CauseDoc) => void;
    /** Goes to the Which section of the table's step, whose filter blocks the check. */
    onWhich: () => void;
    /** Goes to a territory setting of the other step, by its place: the other side's section, or the value a kind problem names. */
    onOther: (place: string) => void;
    /** The setting a link goes to, until the section has opened on it. */
    target: TerritoriesTarget | null;
    onTarget: () => void;
    flash: string;
    styles: Styles;
};

/** A way through related records wraps between its steps: each mark stays with the step before it. */
const glued = (text: string): string => text.replace(/ › /g, ' › ');

export function TerritoriesSection(props: TerritoriesProps) {
    const s = props.styles;
    // A required value that is simply still empty keeps its sentence and its error state back until it is touched, or the builder tries to go on (setupShell, useReveal).
    const reveal = useReveal();
    const side = props.side;
    const onResources = side === 'resources';
    const config = props.config;
    const names = props.names;
    const hold = props.hold;
    const check = hold.check;
    const uid = useId('tr');
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    const key = territoriesKey(config, side);
    const table = (onResources ? config.resourceTable : config.workTable) || '';
    const resourceTable = config.resourceTable || '';
    const workTable = config.workTable || '';
    const record = onResources ? names.resource : names.work;
    const records = onResources ? names.resources : names.works;
    const all = onResources ? territoryCardsOf(config) : [];
    const workValue = onResources ? null : workTerritoryOf(config);
    const support = props.support;
    const mark = onResources ? 'tr' : 'wt';
    // The answer for the draft as it stands; while a change waits for its answer the last one stays drawn, veiled.
    const some = territoriesSet(config, side);
    const fresh = check.key === key && check.state === 'done';
    const waiting = some && (check.state === 'loading' || (check.state === 'idle' && !check.answer) || check.key !== key);
    const failed = check.key === key && check.state === 'failed';
    const answer = fresh ? check.answer : null;
    const drawn = failed ? null : check.answer;
    const passDone = fresh && check.pass === 'done';
    const busy = waiting || (fresh && check.pass === 'loading');
    const problems = answer ? answer.problems : [];
    const state = territoriesState(check, key, some);
    const sample = drawn ? drawn.sample : null;
    const sampleName = sample && sample.record ? sample.record.name || L.noName : '';
    const words = { resource: names.resource, resources: names.resources, work: names.work, works: names.works };
    const inSentence = (text: string): string => (KEEP_CASE ? text : text.toLowerCase());
    const [open, setOpen] = useState<number>(() => (props.target ? props.target.index : all.map((one) => territoryUnset(one) > 0).indexOf(true)));
    /** The value whose modifiers dialog is open: a card's (its index), or the work item's (-1), and the step it opens on (-1 for none). */
    const [dialog, setDialog] = useState<{ card: number; step: number } | null>(null);
    const focusNext = useRef('');
    const root = useRef<HTMLDivElement | null>(null);
    // A link that goes to a setting: its card opens; when the problem is in a value's modifiers the dialog opens on that step.
    const target = props.target;
    useEffect(() => {
        if (!target) return;
        const value = onResources ? (all[target.index] ? all[target.index].territory : undefined) : workValue;
        if (onResources && target.index >= 0 && target.index < all.length) setOpen(target.index);
        if (target.step >= 0 && value && value.path && (onResources ? target.index >= 0 : true)) setDialog({ card: onResources ? target.index : -1, step: target.step });
        props.onTarget();
    }, [target]);
    // The control a change leaves the focus on, once it is drawn.
    useEffect(() => {
        if (!focusNext.current || !root.current) return;
        const found = (root.current.querySelector('[data-focus="' + focusNext.current + '"] input, [data-focus="' + focusNext.current + '"] button') || root.current.querySelector('[data-focus="' + focusNext.current + '"]')) as HTMLElement | null;
        if (!found) return;
        focusNext.current = '';
        setTimeout(() => {
            if (found.scrollIntoView) found.scrollIntoView({ block: 'nearest' });
            found.focus();
        }, 0);
    });
    // The tables on each picked value's way, so a closed card and the rail say where it reads in words.
    const paths = onResources ? all.map((one) => (one.territory ? one.territory.path : undefined)) : [workValue ? workValue.path : undefined];
    const wanted = paths.map((path) => (path ? tablesOfPath(table, path, props.tables).filter((name) => !props.tables[name]) : [])).reduce((out, list) => out.concat(list), [] as string[]);
    const wantedKey = wanted.join(' ');
    useEffect(() => {
        wanted.forEach((name) => props.onReadTable(name));
    }, [wantedKey]);

    const says = (problem: Problem): string => territoryProblemText(problem, names, L, locale);
    const failText = (failure: Failure, down: string): string => (failure.kind === 'denied' ? deniedText(failure, resourceTable, workTable, names, L) : failure.kind === 'down' ? down : failure.sentence);
    /** A note that says something is left out: the 12 px warning icon, then the sentence. */
    const note = (text: string, marker: string) => (
        <span className={s.avNote} data-note={marker}>
            <span className={s.warn}><Warning12Filled /></span>
            <span>{text}</span>
        </span>
    );

    // ------------------------------------------------------------ where a value reads
    /** A value's way in words: each step, then the column; empty while a table on the way is not read. */
    const whereOf = (value: ValueDoc | undefined): string => {
        if (!value || !value.path) return '';
        const labels = pathLabels(table, value.path, props.tables);
        if (!labels.known) return '';
        return labels.deleted ? fill(L.columnDeleted, { column: labels.column }) : labels.steps.concat(labels.column).join(' › ');
    };
    /** The related table whose rows hold a card's value, in words; null when the value sits on no rows. */
    const rowsWords = (card: TerritoryCardDoc, index: number): { table: string; name: string; lookups: string[]; twice: boolean; lookup: string } | null => {
        const rows = territoryRows(card);
        if (!rows) return null;
        const logical = rowsTable(rows);
        const labels = pathLabels(table, { steps: rows.map(trailStep), column: '' }, props.tables);
        const of = drawn && drawn.cards[index] ? drawn.cards[index] : null;
        const known = labels.steps.length === rows.length;
        const name = known ? labels.steps[labels.steps.length - 1] : of && of.tableName ? of.tableName : props.tableName(logical);
        // The table before the rows: whether the related table points back at it through more than one lookup.
        let twice = false;
        let lookup = '';
        let at = table;
        for (let i = 0; i < rows.length - 1 && at; i++) {
            const read = props.tables[at];
            const found = read && read.table ? relationOf(read.table, rows[i]) : null;
            at = found ? found.table : '';
        }
        const parent = at ? props.tables[at] : undefined;
        const last = trailStep(rows[rows.length - 1]).rows;
        if (parent && parent.table && last) {
            const child = props.tables[logical];
            twice = rowsTwice(parent.table, child && child.table ? child.table : undefined, logical);
            const column = child && child.table ? child.table.columns.filter((one) => one.logicalName === last.lookup)[0] : undefined;
            lookup = column ? column.displayName || last.lookup : last.lookup;
        }
        return { table: logical, name: name, lookups: known ? labels.steps.slice(0, -1) : [], twice: twice, lookup: lookup };
    };

    // ------------------------------------------------------------ the picker of a value, with its Modifiers button
    /** What the picked column gives, as the server says it for the draft as it stands; while a change waits, as it last said. */
    const kindOf = (index: number): string => {
        const from = answer || drawn;
        const one = from ? (index < 0 ? from.work : from.cards[index]) : null;
        return one && one.kind ? one.kind : '';
    };
    const seamOf = (): RowsSeam => ({
        tablesFor: (trail) => {
            // Each table on the way reads from the page's own description while it is there; the level itself is described for its way.
            const out: Tables = {};
            let name = table;
            for (let i = 0; i <= trail.length && name; i++) {
                const own = hold.described[describedKey(name, trail.slice(0, i))];
                const read = i === trail.length ? own : own && own.table ? own : props.tables[name];
                out[name] = read;
                if (i === trail.length || !read || !read.table) break;
                const found = relationOf(read.table, trail[i]);
                name = found ? found.table : '';
            }
            return out;
        },
        onRead: (name, way, again) => hold.describe(name, way, again),
        rowsOf: (way) => hold.rowsOf(way),
    });
    /** The picker of a value and, for a text or a choice column, its Modifiers button. `index` is the card, or -1 for the work item's territory. */
    const pickerOf = (value: ValueDoc | undefined, index: number, marker: string, wrong: boolean, modsWrong: boolean) => {
        const info = support ? (onResources ? support.card : support.work) : null;
        const fit: Fit = { field: 'territory', accepts: info ? info.accepts : [], columnTypes: info ? info.columnTypes : [], written: false, resourceTable: resourceTable, taken: '', takenBy: '', territory: { rows: onResources } };
        const picker: PickerOf = { optional: !onResources, noneSub: onResources ? '' : L.wtNoneSub, fixed: false, fieldLabel: L.trSource, value: value && value.path ? value : null, keepCase: KEEP_CASE };
        const labels = value && value.path ? pathLabels(table, value.path, props.tables) : null;
        const deleted = !!labels && labels.known && labels.deleted;
        const modifiers = value && value.modifiers ? value.modifiers.length : 0;
        // Modifiers are for text and choices: whether the picked column gives text is the server's answer.
        const hasMods = !!info && info.modifiers && !!value && !!value.path && !deleted && kindOf(index) === 'text';
        const modsText = modifiers === 0 ? L.modsAdd : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) });
        return (
            <div className={mergeClasses(s.trPick, props.flash === 'f-' + marker && s.flash)}>
                <div className={s.trPickBox}>
                    <ColumnPicker
                        marker={marker}
                        start={table}
                        fit={fit}
                        of={picker}
                        tables={props.tables}
                        onRead={props.onReadTable}
                        tableName={props.tableName}
                        invalid={wrong || deleted}
                        missing={!value || !value.path}
                        onPick={(picked) =>
                            props.edit((draft) => {
                                if (picked.kind === 'column') {
                                    if (onResources) pickTerritoryColumn(draft, index, picked.path);
                                    else pickWorkTerritory(draft, picked.path);
                                } else if (picked.kind === 'notUsed' && !onResources) pickWorkTerritoryNotUsed(draft);
                            })
                        }
                        rows={seamOf()}
                        styles={s}
                    />
                </div>
                {hasMods ? (
                    <Button size="small" appearance="outline" className={mergeClasses(s.avMods, modsWrong && s.pickInvalid)} icon={modifiers === 0 ? <Add16Regular /> : undefined} disabled={!answer} onClick={() => setDialog({ card: index, step: -1 })} aria-haspopup="dialog" aria-label={fill(L.modsOf, { field: L.trSource }) + ': ' + modsText} data-mods={marker} data-mods-count={modifiers}>
                        {modsText}
                    </Button>
                ) : null}
            </div>
        );
    };
    /** Under a wrong value: what the server says, and for a kind problem the link to the value it names. */
    const wrongLine = (problem: Problem, marker: string) => {
        const other = problem.code === 'territory_kind_differs' || problem.code === 'territory_table_differs' ? territoryOther(problem, names, L) : null;
        return (
            <>
                <Under tone="bad" text={says(problem)} marker={marker} styles={s} />
                {other ? (
                    <Link
                        as="button"
                        className={s.recLink}
                        onClick={() => {
                            const at = /^\/resources\/territories\/(\d+)\//.exec(other.place);
                            if (at) {
                                setOpen(Number(at[1]));
                                focusNext.current = 'f-tr-' + at[1] + '-source';
                            } else props.onOther(other.place);
                        }}
                        data-action="go-other"
                    >
                        {fill(L.goTo, { label: other.label })}
                    </Link>
                ) : null}
            </>
        );
    };
    /** The records a finished value leaves not ready, by name, with "Show it": on a closed card, and under the work item's choice. */
    const notReadyLine = (place: string, failing: { count: number; records: RecordRef[] } | undefined, pickable?: boolean) => {
        const count = failing ? failing.count : 0;
        if (!answer || !passDone || !failing || count === 0) return null;
        const groups: ProblemGroup[] = answer.groups.filter((group) => group.place === place || group.place.indexOf(place + '/') === 0);
        const noun = count === 1 ? record : records;
        return (
            <>
                <span className={mergeClasses(s.caption, s.railAttention)} data-bit="not-ready">
                    {fill(L.avSumNotReady, { count: String(count), records: noun }) + ' '}
                    <RecordNames records={failing.records} count={count} onMore={groups.length === 1 ? () => props.onMore({ code: groups[0].code, sentence: groups[0].sentence, field: groups[0].field, place: groups[0].place, parameters: groups[0].parameters, unmatched: groups[0].unmatched, fixes: groups[0].fixes }) : undefined} moreLabel={fill(L.rvShowAllOf, { count: String(count), label: onResources ? L.territories : L.territory })} onShow={pickable ? (one) => props.fields.setChoice(one.id) : undefined} shown={sample && sample.record ? sample.record.id : ''} styles={s} />
                </span>
                {failing.records.length > 0 && (!sample || !sample.record || sample.record.id !== failing.records[0].id) ? (
                    <Link as="button" className={s.recLink} onClick={() => props.fields.setChoice(failing.records[0].id)} data-action="show-it">{count === 1 ? L.showIt : fill(L.showName, { name: failing.records[0].name || L.noName })}</Link>
                ) : null}
            </>
        );
    };
    /** One option of a choice or of a meaning: the radio with its word and its own info button, then its one-line description, which picks it too. */
    const option = (value: string, label: string, sub: string, info: string, marker: string, focus: string | undefined) => (
        <div key={value} className={s.trOption} data-option={value}>
            <div className={s.trOptionHead}>
                <Radio id={uid + '-o-' + marker} value={value} label={<span className={s.radioLabel}>{label}</span>} data-focus={focus} />
                <span className={s.trOptionInfo}><Info label={label} text={info} marker={marker} styles={s} /></span>
            </div>
            {sub ? <label htmlFor={uid + '-o-' + marker} className={mergeClasses(s.caption, s.trOptionSub)} data-option-sub="">{sub}</label> : null}
        </div>
    );
    /** The one plain line that says the other side has no territory yet, with a link to its section. */
    const otherNone = territoryOtherNone(config, side) ? (
        <span className={s.caption} data-other-none="">
            {fill(onResources ? L.trOtherNone : L.trOtherNoneWork, { table: onResources ? names.workTable : names.resourceTable }) + ' '}
            <Link as="button" className={s.recLink} onClick={() => props.onOther(onResources ? PLACE_WORK_TERRITORY : PLACE_TERRITORIES)} data-action="go-other-side">{fill(L.goTo, { label: onResources ? L.territory : L.territories })}</Link>
        </span>
    ) : null;

    // ------------------------------------------------------------ one card of the resources
    const removeAt = (index: number, finished: boolean): void => {
        const was = all[index];
        const choice = noWorksInOf(config);
        props.edit((draft) => removeTerritoryCard(draft, index));
        setOpen(-1);
        focusNext.current = 'tr-add';
        // Removing a finished card can be undone from its toast: it comes back with the choice its removal took away.
        if (finished) {
            props.onToast(fill(L.trRemoved, { n: String(index + 1), meaning: L[TERRITORY_MEANING_WORDS[was.meaning || '']] || '' }), () => {
                props.edit((draft) => restoreTerritoryCard(draft, index, was, choice));
                props.onToast(L.trRestored, null);
            });
        }
    };
    const card = (one: TerritoryCardDoc, index: number) => {
        const place = territoryPlace(index);
        const mine = territoryCardProblems(problems, index);
        const of = answer && answer.cards[index] ? answer.cards[index] : null;
        const value = one.territory;
        const where = whereOf(value);
        const rowsOf = rowsWords(one, index);
        const title = territoryTitle(one, index, L);
        // The page says at once what is still to pick; the server says the rest.
        const unset = territoryUnset(one);
        const toFix = mine.filter((problem) => problem.kind === 'toFix').length;
        const toSet = answer ? mine.length - toFix : unset;
        const finished = !!of && of.finished;
        const failing = of && passDone ? of.notReady : undefined;
        // Without an answer (the check waits, or failed) the card says only what the page itself knows is still to pick: no state of an older check.
        const kind = answer ? sourceState(mine, failing ? failing.count : 0, finished, passDone) : unset > 0 ? 'set' : '';
        const remove = <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.trRemoveN, { n: String(index + 1) })} onClick={() => removeAt(index, finished)} data-action="remove-territory" />;
        if (open !== index) {
            const bits: JSX.Element[] = [];
            const push = (text: string, className?: string, marker?: string): void => {
                if (text) bits.push(<span key={bits.length} className={mergeClasses(s.caption, className)} data-bit={marker}>{text}</span>);
            };
            push(glued(where), undefined, 'where');
            push(rowsOf ? (one.filter && one.filter.use === 'matching' ? L.avSumFiltered : L.avSumAll) : '', undefined, 'rows');
            if (toFix > 0) push(fill(L.countToFix, { count: String(toFix) }), s.railFix, 'fix');
            if (toSet > 0) push(fill(L.countToSet, { count: String(toSet) }), undefined, 'set');
            return (
                <div key={index} className={mergeClasses(s.avCard, !kind && !busy && s.avCardUnchecked)} data-territory={index} data-territory-open="false" data-territory-state={kind}>
                    {/* No state and no check running (the check failed, or its pass did not run): the card says Not checked, as the rail does, never a mark on a guess. */}
                    <span className={s.avCardMark}>{!kind && busy ? <Spinner size="extra-tiny" aria-label={waiting ? L.trChecking : L.countingRecords} /> : kind ? <CardGlyph kind={kind} styles={s} /> : <span className={s.avCardWords} data-state="unchecked">{L.notChecked}</span>}</span>
                    <span className={s.avCardLine}>
                        <span data-territory-title="">{title}</span>
                        {bits}
                        {notReadyLine(place, failing)}
                    </span>
                    <span className={s.avCardActs}>
                        <Button size="small" onClick={() => { setOpen(index); focusNext.current = 'tr-' + index; }} aria-label={fill(L.trEditN, { n: String(index + 1) })} data-action="edit-territory">{L.avEdit}</Button>
                        {remove}
                    </span>
                </div>
            );
        }

        // ---- where the territory is read from: the one picker, Modifiers for text, and what the sample resource gets from the card
        const marker = 'tr-' + index;
        const atValue = mine.filter((problem) => problem.place.indexOf(place + '/territory') === 0 && problem.code !== 'territory_not_set');
        const atMeaning = mine.filter((problem) => problem.place === place + '/meaning' && problem.code !== 'territory_meaning_not_set');
        const filterProblems = mine.filter((problem) => problem.place.indexOf(place + '/filter') === 0);
        const picked = !!value && !!value.path;
        const modsWrong = atValue.filter((problem) => problem.place.indexOf(place + '/territory/modifiers') === 0 || problem.code === 'wrong_type').length > 0;
        const given = drawn && drawn.each ? drawn.each.filter((entry) => entry.card === index)[0] : undefined;
        const seen = !picked || atValue.length > 0 ? null : waiting && !given ? (
            <span className={s.spinStart}><Spinner size="extra-tiny" label={{ children: L.trChecking, className: s.caption }} aria-label={L.trChecking} labelPosition="after" /></span>
        ) : given && sampleName ? (
            <span className={mergeClasses(s.caption, s.avSeen, waiting && s.stale)} data-seen={given.problem ? 'problem' : given.territories.length > 0 ? 'territories' : 'none'}>
                {given.problem ? (
                    <>
                        {fill(L.avSeenOne, { name: sampleName })}
                        <span className={s.valueProblem} data-value-problem={given.problem.code}>
                            <span className={s.warn}><Warning12Filled /></span>
                            <span>{recordProblemText(given.problem.code, given.problem.parameters, given.problem.sentence, L, words)}</span>
                        </span>
                    </>
                ) : given.territories.length === 0 ? (
                    fill(L.trSeenNone, { name: sampleName })
                ) : (
                    <>
                        {fill(L.avSeenOne, { name: sampleName })}
                        {given.territories.map((entry, at) => (
                            <span key={entry.key} className={s.noWrap} data-seen-name="">{(entry.name || L.noName) + (at < given.territories.length - 1 ? ',' : '')}</span>
                        ))}
                        {given.more ? <span className={s.noWrap} data-seen-more="">{fill(L.andMore, { count: String(given.more) })}</span> : null}
                    </>
                )}
            </span>
        ) : null;
        const rowsUsable = !!rowsOf && atValue.filter((problem) => problem.code === 'related_table_not_found' || problem.code === 'table_not_found' || problem.code === 'related_table_not_linked' || problem.code === 'territory_table_is_work_table').length === 0;
        // The line under the table names one row: the table's own singular name once its description is read.
        const single = rowsOf && props.tableName(rowsOf.table) !== rowsOf.table ? props.tableName(rowsOf.table) : rowsOf ? rowsOf.name : '';
        const lineWords = rowsOf ? { table: single, resource: inSentence(names.resource), lookup: rowsOf.lookup, path: rowsOf.lookups.join(' › ') } : null;
        const meanings = (support ? support.meanings : []).filter((entry) => !!TERRITORY_MEANING_WORDS[entry]);
        const subs: Record<string, string> = { worksIn: L.trWorksInSub, prefers: L.trPrefersSub, doesntWorkIn: L.trDoesntWorkInSub };
        const infos: Record<string, string> = { worksIn: L.trWorksInInfo, prefers: L.trPrefersInfo, doesntWorkIn: L.trDoesntWorkInInfo };
        return (
            <div key={index} className={mergeClasses(s.avBox, s.avOpen, props.flash === marker && s.flash)} tabIndex={-1} data-focus={marker} data-territory={index} data-territory-open="true" data-territory-state={kind}>
                <div className={s.avOpenHead}>
                    <span className={s.setTitle} data-territory-title="">{title}</span>
                    <span className={s.avCardActs}>
                        <Button appearance="subtle" icon={<ChevronUp16Regular />} aria-label={fill(L.trCollapseN, { n: String(index + 1) })} onClick={() => setOpen(-1)} data-action="collapse-territory" />
                        {remove}
                    </span>
                </div>
                <div className={s.avField} data-territory-source="" data-territory-kind={kindOf(index)}>
                    <Explain text={fill(L.trSourceInfo, { resource: names.resource })} marker={marker + '-source'} label={{ id: uid + '-s-' + index }} required styles={s}>{L.trSource}</Explain>
                    {pickerOf(value, index, marker + '-source', !picked || atValue.filter((problem) => problem.place.indexOf('/modifiers') < 0).length > 0, modsWrong)}
                    {!picked ? (reveal.quiet(marker + '-source') ? null : <Under tone="bad" text={L.trpSource} marker={marker + '-source'} styles={s} />) : atValue.length > 0 ? wrongLine(atValue[0], marker + '-source') : seen}
                </div>
                {rowsOf && rowsUsable && lineWords ? (
                    <div className={s.avField} data-territory-rows="">
                        <Explain text={L.prWhichInfo} marker={marker + '-rows'} styles={s}>{fill(L.skWhich, { table: rowsOf.name })}</Explain>
                        <span className={s.caption} data-table-line="">{rowsOf.lookups.length > 0 ? fill(L.avLineSame, lineWords) : rowsOf.twice && rowsOf.lookup ? fill(L.avLineThrough, lineWords) : fill(L.avLineOne, lineWords)}</span>
                        <FilterEditor
                            marker={marker}
                            table={rowsOf.table}
                            place={place + '/filter'}
                            filter={one.filter && typeof one.filter.use === 'string' ? one.filter : null}
                            allLabel={L.avAllRows}
                            matchLabel={L.avOnlyRows}
                            label={fill(L.skWhich, { table: rowsOf.name })}
                            records=""
                            problems={filterProblems}
                            checked={!!answer}
                            tables={props.tables}
                            onReadTable={props.onReadTable}
                            tableName={props.tableName}
                            conditions={props.conditions}
                            onCondition={props.onCondition}
                            recordNames={props.recordNames}
                            searchRecords={props.searchRecords}
                            onChange={(next, typedNow) => {
                                if (typedNow) hold.typing();
                                props.edit((draft) => setTerritoryFilter(draft, index, next));
                            }}
                            flash={false}
                            styles={s}
                        />
                    </div>
                ) : null}
                <div className={mergeClasses(s.avField, props.flash === marker + '-meaning' && s.flash)} data-territory-meaning={one.meaning || ''} data-reveal={marker + '-meaning'}>
                    <Explain text={fill(L.trMeansInfo, { resource: names.resource })} marker={marker + '-meaning'} label={{ id: uid + '-m-' + index }} required styles={s}>{L.prMeans}</Explain>
                    <RadioGroup className={one.meaning || reveal.quiet(marker + '-meaning') ? undefined : s.modeUnset} aria-labelledby={uid + '-m-' + index} required value={one.meaning || ''} onChange={(event, data) => props.edit((draft) => setTerritoryMeaning(draft, index, data.value))}>
                        {meanings.map((entry, at) => option(entry, L[TERRITORY_MEANING_WORDS[entry]], subs[entry], fill(infos[entry], { resource: names.resource, work: names.work }), marker + '-' + entry, at === 0 ? marker + '-meaning' : undefined))}
                    </RadioGroup>
                    {!one.meaning ? (reveal.quiet(marker + '-meaning') ? null : <Under tone="bad" text={L.trpMeaning} marker={marker + '-meaning'} styles={s} />) : atMeaning.length > 0 ? <Under tone="bad" text={says(atMeaning[0])} marker={marker + '-meaning'} styles={s} /> : null}
                </div>
            </div>
        );
    };

    // ------------------------------------------------------------ a choice: a resource with no Works in territory, a work item with no territory
    const choiceOf = (shown: boolean, place: string, held: string, options: string[], label: string, info: string, need: string, infos: Record<string, string>, focus: string, pick: (draft: Config, value: string) => void) => {
        if (!shown) return null;
        const own = problems.filter((problem) => problem.place === place && problem.code !== 'no_works_in_not_stated' && problem.code !== 'no_territory_not_stated');
        return (
            <div className={mergeClasses(s.avField, props.flash === focus && s.flash)} data-territory-choice={held} data-reveal={focus}>
                <Explain text={info} marker={focus} label={{ id: uid + '-c' }} required styles={s}>{label}</Explain>
                <RadioGroup className={held || reveal.quiet(focus) ? undefined : s.modeUnset} aria-labelledby={uid + '-c'} required value={held} onChange={(event, data) => props.edit((draft) => pick(draft, data.value))}>
                    {options.filter((entry) => !!TERRITORY_CHOICE_WORDS[entry]).map((entry, at) => option(entry, fill(L[TERRITORY_CHOICE_WORDS[entry]], { resource: names.resource }), '', fill(infos[entry] || '', { resource: names.resource, work: names.work }), focus + '-' + entry, at === 0 ? focus : undefined))}
                </RadioGroup>
                {!held ? (reveal.quiet(focus) ? null : <Under tone="bad" text={need} marker={focus} styles={s} />) : own.length > 0 ? <Under tone="bad" text={says(own[0])} marker={focus} styles={s} /> : null}
            </div>
        );
    };

    // ------------------------------------------------------------ the work item's one territory
    const workPlace = PLACE_WORK_TERRITORY;
    const atWork = onResources ? [] : problems.filter((problem) => problem.place.indexOf(workPlace) === 0 && problem.code !== 'territory_not_set');
    const workShown: SampleValueDoc | undefined = !onResources && drawn && drawn.sample ? drawn.sample.values.filter((one) => one.place === workPlace)[0] : undefined;
    const lookupMods = atWork.filter((problem) => problem.code === 'territory_lookup_modifiers').length > 0;
    const workSeen = !workValue || atWork.length > 0 ? null : waiting && !workShown ? (
        <span className={s.spinStart}><Spinner size="extra-tiny" label={{ children: L.trChecking, className: s.caption }} aria-label={L.trChecking} labelPosition="after" /></span>
    ) : workShown && sampleName ? (
        <span className={mergeClasses(s.caption, s.avSeen, waiting && s.stale)} data-seen={workShown.problem ? 'problem' : workShown.final.type ? 'value' : 'none'}>
            {fill(L.avSeenOne, { name: sampleName }) + ' '}
            {workShown.problem ? (
                <span className={s.valueProblem} data-value-problem={workShown.problem.code}>
                    <span className={s.warn}><Warning12Filled /></span>
                    <span>{territoryRecordText(workShown.problem, L, words)}</span>
                </span>
            ) : workShown.final.type ? (
                <span data-seen-value="">{workShown.final.text}</span>
            ) : (
                <span className={s.soft} data-seen-value="">{L.empty}</span>
            )}
        </span>
    ) : null;
    const workPane = onResources ? null : (
        <div className={s.trFields} data-work-territory={workValue ? 'set' : ''} data-territory-state={state.kind}>
            {!workValue ? <span className={s.caption} data-territories-hint="">{fill(L.wtHint, { resource: inSentence(names.resource), work: inSentence(names.work) })}</span> : null}
            <div className={s.avField} data-territory-source="" data-territory-kind={kindOf(-1)}>
                <Explain text={fill(L.wtSourceInfo, { work: names.work })} marker="wt-source" label={{ id: uid + '-s' }} styles={s}>{L.trSource}</Explain>
                {pickerOf(workValue || undefined, -1, 'wt-source', atWork.filter((problem) => problem.place.indexOf('/modifiers') < 0).length > 0, atWork.filter((problem) => problem.place.indexOf(workPlace + '/modifiers') === 0 || problem.code === 'wrong_type').length > 0)}
                {atWork.length > 0 ? wrongLine(atWork[0], 'wt-source') : workSeen}
                {/* A lookup takes no modifiers, and its Modifiers button does not show: the ones a text column left behind go here. */}
                {lookupMods ? (
                    <div>
                        <Button size="small" onClick={() => props.edit((draft) => setWorkTerritoryModifiers(draft, []))} data-action="remove-modifiers">{L.trRemoveMods}</Button>
                    </div>
                ) : null}
            </div>
            {choiceOf(!!workValue, PLACE_NO_TERRITORY, noTerritoryOf(config), support ? support.noTerritory : [], fill(L.wtNoTerritory, { work: names.work }), fill(L.wtNoTerritoryInfo, { work: names.work }), fill(L.wtpNoTerritory, { work: names.work }), { anyResource: L.wtAnyResourceInfo, notReady: L.wtNotReadyInfo }, 'wt-noterritory', (draft, value) => setNoTerritory(draft, value))}
            {/* Drawn only once the pass is done and something is not ready: an empty line would leave a blank gap above the next one. */}
            {workValue && answer && answer.work && passDone && answer.work.notReady && answer.work.notReady.count > 0 ? <span className={s.avCardLine} data-work-not-ready="">{notReadyLine(workPlace, answer.work.notReady, true)}</span> : null}
            {otherNone}
        </div>
    );

    // ------------------------------------------------------------ the preview
    const blocked = answer ? answer.blocked : [];
    const blockedTitle = blocked.length === 0 ? '' : fill(L.whichOf, { records: records });
    const result = onResources && drawn ? drawn.result : null;
    const cardNames = (cards: number[]): string => cards.map((index) => fill(L.trN, { n: String(index + 1) })).join(', ');
    const line = (meaning: TerritoryMeaningDoc) => (
        <li key={meaning.meaning} className={s.prLine} data-meaning={meaning.meaning} data-meaning-state={meaning.state} data-meaning-count={meaning.count}>
            <span className={mergeClasses(s.soft, s.noWrap)}>{fill(L.avSeenOne, { name: L[TERRITORY_MEANING_WORDS[meaning.meaning]] })}</span>
            {meaning.state === 'named' ? (
                <span className={s.prNames}>
                    {territoryGroups(meaning, L).map((group, at) => (
                        <span key={at} data-names="">{group}</span>
                    ))}
                    {meaning.count > meaning.territories.length ? <span className={mergeClasses(s.caption, s.noWrap)} data-names-more="">{fill(L.andMore, { count: String(meaning.count - meaning.territories.length) })}</span> : null}
                </span>
            ) : (
                <span className={s.soft} data-names-none="">{fill(meaning.state === 'doesntWorkInWins' ? L.trDoesntWins : meaning.state === 'notApplied' ? L.trNoneApplies : L.trNone, { name: sampleName })}</span>
            )}
        </li>
    );
    const notAppliedNames = result ? result.notApplied.map((one) => one.name || L.noName).join(', ') + (result.notAppliedCount > result.notApplied.length ? ' ' + fill(L.andMore, { count: String(result.notAppliedCount - result.notApplied.length) }) : '') : '';
    const noRecord = fresh && !!answer && blocked.length === 0 && (!answer.sample || !answer.sample.record);
    const preview = !some ? null : (
        <div className={mergeClasses(s.avBlock, s.skPreview)} data-preview={failed ? 'failed' : waiting ? 'loading' : onResources ? (result ? 'done' : 'none') : workShown ? 'done' : 'none'}>
            <h4 className={s.subtitle}>{L.avPreview}</h4>
            <div className={s.sampleRow}>
                <SamplePicker side={side} sample={sample} last={props.fields.last} disabled={failed || !sample} onPick={props.fields.setChoice} search={props.fields.searchSample} info={fill(onResources ? L.trSample : L.wtSample, { record: record })} marker={mark + '-sample'} styles={s} />
                {fresh && check.pass === 'loading' ? (
                    <span className={s.caption} role="status" aria-busy="true" data-pass="counting">
                        <Spinner size="extra-tiny" label={answer && answer.read ? fill(L.readySoFar, { read: String(answer.read) }) : L.countingRecords} labelPosition="after" />
                    </span>
                ) : null}
            </div>
            {blocked.length > 0 ? (
                <MessageBar className={s.blockedBar} intent="warning" data-territories-blocked="which">
                    <MessageBarBody>{fill(L.fieldsBlocked, { section: blockedTitle })}</MessageBarBody>
                    <MessageBarActions>
                        <Button size="small" onClick={props.onWhich} data-action="go-blocking">{fill(L.goTo, { label: blockedTitle })}</Button>
                    </MessageBarActions>
                </MessageBar>
            ) : null}
            {failed && check.failure ? <ReadFail text={failText(check.failure, L.trUnchecked)} onAgain={hold.again} styles={s} /> : null}
            {fresh && check.pass === 'failed' && check.passFailure ? <ReadFail text={failText(check.passFailure, L.countsUnread)} onAgain={hold.again} styles={s} /> : null}
            {!failed && !drawn && waiting ? <ReadWait text={L.trReading} styles={s} /> : null}
            {noRecord ? <span className={s.caption} data-preview-none="sample">{fill(L.skNoSample, { record: record })}</span> : null}
            {/* The work item's result: its territory after the modifiers, or what the choice gives a work item with none. */}
            {!onResources && workShown && sampleName && atWork.length === 0 ? (
                <div className={s.avStripWrap} aria-busy={waiting || undefined}>
                    <div className={mergeClasses(s.skPreviewBody, waiting && s.stale)} data-work-result={workShown.problem ? 'problem' : workShown.final.type ? 'value' : noTerritoryOf(config) || 'notStated'}>
                        {workShown.problem ? (
                            note(fill(L.rvCause, { field: sampleName, what: territoryRecordText(workShown.problem, L, words) }), 'work-problem')
                        ) : workShown.final.type ? (
                            <ul className={s.prList} aria-label={L.avPreview} data-territory-lines="">
                                <li className={s.prLine}>
                                    <span className={mergeClasses(s.soft, s.noWrap)}>{fill(L.avSeenOne, { name: L.territory })}</span>
                                    <span className={s.prNames} data-names="">{workShown.final.text}</span>
                                </li>
                            </ul>
                        ) : noTerritoryOf(config) === 'notReady' ? (
                            // The sample has no territory and the builder answered "not ready": the check counts it under the choice.
                            note(fill(L.wtSeenNotReady, { name: sampleName }), 'work-not-ready')
                        ) : (
                            <span className={s.caption} data-no-territory={noTerritoryOf(config)}>{fill(noTerritoryOf(config) === 'anyResource' ? L.wtSeenAny : L.wtSeenNotStated, { name: sampleName, resource: inSentence(names.resource) })}</span>
                        )}
                    </div>
                    {waiting ? (
                        <div className={mergeClasses(s.veil, s.avVeil)} role="status" data-veil="preview">
                            <span className={s.veilNote}><Spinner size="tiny" label={L.trReading} labelPosition="after" /></span>
                        </div>
                    ) : null}
                </div>
            ) : null}
            {result && sampleName ? (
                <div className={s.avStripWrap} aria-busy={waiting || undefined}>
                    <div className={mergeClasses(s.skPreviewBody, waiting && s.stale)}>
                        {result.meanings.length === 0 ? (
                            <span className={s.soft} data-preview-unfinished="">{L.trPickMeaning}</span>
                        ) : (
                            <ul className={s.prList} aria-label={L.avPreview} data-territory-lines="">
                                {result.meanings.map(line)}
                            </ul>
                        )}
                        {result.noWorksIn ? <span className={s.caption} data-no-works-in={result.noWorksIn}>{fill(result.noWorksIn === 'anywhere' ? L.trResAnywhere : result.noWorksIn === 'noWorkWithTerritory' ? L.trResNoWork : L.trResNotStated, { name: sampleName })}</span> : null}
                        {result.notAppliedCount > 0 ? note(fill(result.noWorksIn === 'noWorkWithTerritory' ? L.trNotAppliedNoWork : L.trNotAppliedOutside, { name: sampleName, names: notAppliedNames }), 'not-applied') : null}
                        {result.unreadable.length > 0 ? note(fill(L.trCantRead, { name: sampleName, cards: cardNames(result.unreadable) }), 'unreadable') : null}
                        {result.meanings.length > 0 && result.leftOut.length > 0 ? note(L.trLeftOut, 'left-out') : null}
                    </div>
                    {waiting ? (
                        <div className={mergeClasses(s.veil, s.avVeil)} role="status" data-veil="preview">
                            <span className={s.veilNote}><Spinner size="tiny" label={L.trReading} labelPosition="after" /></span>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );

    const dialogValue = dialog ? (dialog.card < 0 ? workValue : all[dialog.card] ? all[dialog.card].territory : undefined) : undefined;
    const dialogInfo = support ? (onResources ? support.card : support.work) : null;
    const closeDialog = (): void => {
        const marker = dialog ? (dialog.card < 0 ? 'wt-source' : 'tr-' + dialog.card + '-source') : '';
        setDialog(null);
        setTimeout(() => {
            const opener = root.current ? (root.current.querySelector('[data-mods="' + marker + '"]') as HTMLElement | null) : null;
            if (opener) opener.focus();
        }, 0);
    };
    return (
        <div className={s.avSection} ref={root} data-territories={side} data-territories-check={!some ? 'none' : failed ? 'failed' : waiting ? 'loading' : 'done'} data-territories-pass={check.key === key ? check.pass : 'idle'} data-territories-state={state.kind} data-ready={passDone && answer && answer.counts ? answer.counts.ready + '/' + answer.counts.total : ''}>
            {onResources ? (
                <div className={s.avBlock} data-territories-count={all.length}>
                    {!some ? <span className={s.caption} data-territories-hint="">{fill(L.trHint, { resource: inSentence(names.resource), work: inSentence(names.work) })}</span> : null}
                    {all.map(card)}
                    <div>
                        <Button size="small" icon={<Add16Regular />} onClick={() => { const next = all.length; props.edit((draft) => { addTerritoryCard(draft); }); setOpen(next); focusNext.current = 'f-tr-' + next + '-source'; }} data-focus="tr-add" data-action="add-territory">{L.trAdd}</Button>
                    </div>
                    {choiceOf(noWorksInAsked(config), PLACE_NO_WORKS_IN, noWorksInOf(config), support ? support.noWorksIn : [], fill(L.trNoWorksIn, { resource: names.resource }), fill(L.trNoWorksInInfo, { resource: names.resource }), fill(L.trpNoWorksIn, { resource: names.resource }), { anywhere: L.trAnywhereInfo, noWorkWithTerritory: L.trNoWorkWithInfo }, 'tr-noworksin', (draft, value) => setNoWorksIn(draft, value))}
                    {otherNone}
                </div>
            ) : (
                workPane
            )}
            {preview}
            {dialog && dialogInfo && dialogValue && dialogValue.path ? (
                <ModifiersDialog
                    key={String(dialog.card)}
                    side={side}
                    info={dialogInfo}
                    label={L.trSource}
                    table={table}
                    value={dialogValue}
                    open={{ field: 'territory', step: dialog.step, match: null }}
                    names={names}
                    tables={props.tables}
                    onReadTable={props.onReadTable}
                    tableName={props.tableName}
                    calendarId={props.calendarId}
                    current={props.current}
                    draft={props.draft}
                    choice={props.fields.choice}
                    onChoice={props.fields.setChoice}
                    search={props.fields.searchSample}
                    at={{ place: dialog.card < 0 ? PLACE_WORK_TERRITORY : territoryPlace(dialog.card) + '/territory', sampleKey: SIDE_KEY[side], apply: (draft: Config, mods: ModDoc[]) => (dialog.card < 0 ? setWorkTerritoryModifiers(draft, mods) : setTerritoryModifiers(draft, dialog.card, mods)), isEnd: false }}
                    onDone={(mods) => {
                        const at = dialog.card;
                        props.edit((draft) => (at < 0 ? setWorkTerritoryModifiers(draft, mods) : setTerritoryModifiers(draft, at, mods)));
                        closeDialog();
                    }}
                    onCancel={closeDialog}
                    styles={s}
                />
            ) : null}
        </div>
    );
}

/** A card's state as its mark, in the one state language. */
function CardGlyph(props: { kind: string; styles: Styles }) {
    const s = props.styles;
    const kind = props.kind;
    if (!kind) return null;
    const word = kind === 'fix' ? L.toFix : kind === 'attention' ? L.attention : kind === 'done' ? L.done : L.toSet;
    return (
        <span className={kind === 'done' ? s.good : kind === 'fix' ? s.bad : kind === 'attention' ? s.warn : s.soft} title={word} data-state={kind}>
            {kind === 'done' ? <CheckmarkCircle16Filled /> : kind === 'fix' ? <ErrorCircle16Filled /> : kind === 'attention' ? <Warning16Filled /> : <Circle16Regular />}
            <span className={s.hidden}>{word}</span>
        </span>
    );
}
