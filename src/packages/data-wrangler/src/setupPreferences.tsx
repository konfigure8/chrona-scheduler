import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, MessageBar, MessageBarActions, MessageBarBody, Radio, RadioGroup, Spinner, mergeClasses, useId } from '@fluentui/react-components';
import { Add16Regular, CheckmarkCircle16Filled, ChevronUp16Regular, Circle16Regular, Delete16Regular, ErrorCircle16Filled, Warning12Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { DATE_LOCALES, MEANING_WORDS, NO_PREFERENCES, addPreference, assignmentColumn, canonical, deniedText, failureOf, filterOf, pathLabels, pickPreferenceLookup, placeLabel, preferenceCodeKnown, preferenceHeading, preferencePlace, preferenceProblemText, preferenceProblems, preferenceRows, preferenceTitle, preferenceUnset, preferencesAnswerOf, preferencesKey, preferencesOf, relationOf, rowsTwice, removePreference, restorePreference, rowsTable, setPreferenceFilter, setPreferenceMeaning, tablesOfPath, inRows, trailStep } from './setupLogic';
import type { Conditions, Config, DraftDoc, Failure, FieldInfo, Fit, Names, PathDoc, PickerOf, PreferenceDoc, PreferenceMeaningDoc, PreferencesAnswer, PreferencesCheck, Problem, TableDetail, TableRead, Tables } from './setupLogic';
import { CHECK_DRAFT, DESCRIBE, Explain, ReadFail, ReadWait, UNREADABLE, Under, ask, describedEpoch, readDescribed, logFailure } from './setupShell';
import type { Actions, Styles } from './setupShell';
import { useReveal } from './setupShell';
import { ColumnPicker, SamplePicker } from './setupPicker';
import type { RowsSeam } from './setupPicker';
import { FilterEditor } from './setupFilter';
import type { RecordsFound } from './setupFilter';
import type { FieldsHold } from './setupTableStep';

// The preferences section of the work step (setup-pages.md section 8.3): any number of preferences as cards, one open
// at a time, and a preview of what they name for the work table's sample record. Each preference is one lookup to the
// resource table, reached from the work item, with one meaning: Preferred or Excluded. The section holds no rule of
// its own (decision D1): which lookups can be picked and which are refused, whether a setting is right, which resources
// a preference names, how many are left out and what Excluded takes away all come from the server. The page's own are
// what a change resets, the titles and summaries, and the words.
//
// Calls: the section is checked by the page (usePreferencesCheck, chr_AdapterCheckDraft with the scope
// `work.preferences`) once it has a preference, as soon as Connect's picks are made in a mode that plans, and again when
// the preferences, the work's Which filter, the Assignment field, the resources' Which filter or Name field, or the
// work table's sample record change, so the rail, the tabs and the footer carry its state on every step. With no
// preference it asks nothing. One change is one call: the section reads the sample record only, so there is no pass
// over every record and no continuation. The lookup's picker describes each level it opens, once for the way that
// leads there (chr_AdapterDescribe, part `table` with `preference`), kept for the visit; its search is one call once
// the typing rests.
export type PreferencesHold = {
    check: PreferencesCheck;
    again: () => void;
    typing: () => void;
    /** The tables the lookup's picker has described, each for the way that leads to it. */
    described: Tables;
    describe: (table: string, way: string[], again?: boolean) => void;
    /** What a page of a level's related tables asks with (`preference`), for a level described without them; null for a level inside a related table's rows. */
    rowsOf: (way: string[]) => Record<string, unknown> | null;
};
/** A preference a link goes to, with the part of it the place names ("lookup", "meaning", "filter…"; empty for none). */
export type PreferenceTarget = { index: number; part: string };

const describedKey = (table: string, way: string[]): string => table + '|' + way.join('>');

/**
 * The check of the preferences for the draft on the page, kept by the page so the rail, the tabs and the footer read it
 * on every step. `choice` is the work table's sample record, the one choice its Fields table also reads. An answer older
 * than the last request is dropped; a failed check shows no older state (AGENTS.md section 0.1).
 */
export function usePreferencesCheck(on: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions, choice: string): PreferencesHold {
    const [check, setCheck] = useState<PreferencesCheck>(NO_PREFERENCES);
    const [tick, setTick] = useState(0);
    const [described, setDescribed] = useState<Tables>({});
    const describedRef = useRef<Tables>({});
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    const key = preferencesKey(config);
    const count = preferencesOf(config).length;
    const table = config.workTable || '';
    const resourceTable = config.resourceTable || '';
    const assignment = assignmentColumn(config);
    /** The work's Which filter the sample was picked inside: after a change the Fields check picks the first record again. */
    const filterNow = canonical(filterOf(config, 'work'));
    const filterSeen = useRef(filterNow);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // Other tables, or another assignment, are offered and refused differently: what the picker described is for the three it was asked with.
    // Refresh drops the levels too (setupShell, describedEpoch).
    const pickerFor = table + '|' + resourceTable + '|' + assignment + '|' + describedEpoch(calendarId);
    const pickerNow = useRef(pickerFor);
    pickerNow.current = pickerFor;
    useEffect(() => {
        describedRef.current = {};
        setDescribed({});
    }, [pickerFor]);

    const runCheck = (sample: string): void => {
        const mine = ++asked.current;
        const forKey = key;
        // The last answer stays drawn, veiled, while the new one is waited for; an answer for another draft is marked by its key.
        setCheck((before) => Object.assign({}, before, { state: 'loading', key: forKey, failure: null }));
        const body: Record<string, unknown> = { draft: draft(), scope: { section: 'work.preferences' }, sequence: mine };
        if (sample) body.samples = { work: { id: sample } };
        void ask(current, CHECK_DRAFT, calendarId, body).then((answer) => {
            if (!alive.current || mine !== asked.current) return;
            const next: PreferencesAnswer | null = answer.ok ? preferencesAnswerOf(answer.value) : null;
            if (!answer.ok || !next) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                logFailure(CHECK_DRAFT, failed);
                setCheck({ state: 'failed', key: forKey, answer: null, failure: failed });
                return;
            }
            next.problems.concat(next.blocked).forEach((problem) => {
                if (!preferenceCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
            });
            setCheck({ state: 'done', key: forKey, answer: next, failure: null });
        });
    };
    useEffect(() => {
        if (!on || count === 0) {
            // Nothing to check before Connect's picks in a mode that plans, or while there is no preference: no state of an earlier draft stays.
            asked.current++;
            typed.current = false;
            setCheck(NO_PREFERENCES);
            return undefined;
        }
        // The work's filter changed: the sample picked before may be one the filter leaves out, which the server refuses.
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
    }, [on, count === 0, key, choice, tick]);

    /**
     * One table as the picker of a preference's lookup sees it (chr_AdapterDescribe, part `table` with `preference`):
     * its lookups to the resource table and its related records, each refused one with its reason and code, without the
     * tables whose rows belong to it (`rows` false): the picker reads those in pages (loop C). It is read once for the way
     * that leads to it; `again` reads it once more after a failed read.
     */
    const preferenceOf = (way: string[]): Record<string, unknown> => {
        const preference: Record<string, unknown> = { resourceTable: resourceTable };
        if (assignment) preference.assignment = assignment;
        if (way.length > 0) preference.at = way.map(trailStep);
        return preference;
    };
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
        const detail: TableDetail = { logicalName: name, displayName: '', displayCollectionName: '', columns: [], relationships: [], rowsApart: !inRows(way) };
        const preference = preferenceOf(way);
        const round = (continuation: string): void => {
            const body: Record<string, unknown> = { part: 'table', table: name, rows: false, preference: preference };
            if (continuation) body.continuation = continuation;
            void readDescribed(current, calendarId, body).then((answer) => {
                // Other tables or another assignment were picked meanwhile: this answer is for the ones before.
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
        rowsOf: (way) => (inRows(way) ? null : { preference: preferenceOf(way) }),
    };
}

export type PreferencesProps = {
    config: Config;
    names: Names;
    /** What a preference takes, as the mode says it: its lookup, and what it can mean in the order of the options. */
    support: { lookup: FieldInfo; meanings: string[] } | null;
    hold: PreferencesHold;
    /** The work table's Fields check: its sample record is the one choice this section reads too. */
    fields: FieldsHold;
    edit: (change: (config: Config) => void) => void;
    tables: Tables;
    onReadTable: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    conditions: Conditions;
    onCondition: (table: string, path: PathDoc, records: string[], again?: boolean) => void;
    recordNames: Record<string, string>;
    searchRecords: (table: string, path: PathDoc, text: string) => Promise<RecordsFound>;
    /** A toast; with `undo` it stays until it is dismissed or the next change. */
    onToast: (title: string, undo: (() => void) | null) => void;
    /** Goes to the setting whose problem blocks the check: a Which section, or the resources' Name field. */
    onBlocked: (place: string) => void;
    /** The preference a link goes to, until the section has opened on it. */
    target: PreferenceTarget | null;
    onTarget: () => void;
    flash: string;
    styles: Styles;
};

/** A way through related records wraps between its steps: each mark stays with the step before it. */
const glued = (text: string): string => text.replace(/ › /g, ' › ');

export function PreferencesSection(props: PreferencesProps) {
    const s = props.styles;
    // A required value that is simply still empty keeps its sentence and its error state back until it is touched, or the builder tries to go on (setupShell, useReveal).
    const reveal = useReveal();
    const config = props.config;
    const names = props.names;
    const hold = props.hold;
    const check = hold.check;
    const uid = useId('pr');
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    const key = preferencesKey(config);
    const table = config.workTable || '';
    const resourceTable = config.resourceTable || '';
    const assignment = assignmentColumn(config);
    const all = preferencesOf(config);
    const support = props.support;
    // The answer for the draft as it stands; while a change waits for its answer the last one stays drawn, veiled.
    const some = all.length > 0;
    const fresh = check.key === key && check.state === 'done';
    const waiting = some && (check.state === 'loading' || (check.state === 'idle' && !check.answer) || check.key !== key);
    const failed = check.key === key && check.state === 'failed';
    const answer = fresh ? check.answer : null;
    const drawn = failed ? null : check.answer;
    const problems = answer ? answer.problems : [];
    const sample = drawn ? drawn.sample : null;
    const sampleName = sample && sample.record ? sample.record.name || L.noName : '';
    const inSentence = (text: string): string => (KEEP_CASE ? text : text.toLowerCase());
    const lookupLabel = fill(L.prLookup, { Resource: names.resourceTable });
    const which = fill(L.whichOf, { records: names.resources });
    const [open, setOpen] = useState<number>(() => (props.target ? props.target.index : all.map((one) => preferenceUnset(one) > 0).indexOf(true)));
    const focusNext = useRef('');
    const root = useRef<HTMLDivElement | null>(null);
    // A link that goes to a preference: its card opens, and the control the place names takes the focus.
    const target = props.target;
    useEffect(() => {
        if (!target) return;
        if (target.index >= 0 && target.index < all.length) setOpen(target.index);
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
    // The tables on each picked lookup's way, so a closed card says where it reads in words.
    const wanted = all.map((one) => (one.lookup ? tablesOfPath(table, one.lookup, props.tables).filter((name) => !props.tables[name]) : [])).reduce((out, list) => out.concat(list), [] as string[]);
    const wantedKey = wanted.join(' ');
    useEffect(() => {
        wanted.forEach((name) => props.onReadTable(name));
    }, [wantedKey]);

    const says = (problem: Problem): string => preferenceProblemText(problem, names, L, locale);
    const failText = (failure: Failure, down: string): string => (failure.kind === 'denied' ? deniedText(failure, resourceTable, table, names, L) : failure.kind === 'down' ? down : failure.sentence);

    // ------------------------------------------------------------ where a preference reads
    /** The lookup's way in words: each step, then the lookup; empty while a table on the way is not read. */
    const whereOf = (preference: PreferenceDoc): string => {
        if (!preference.lookup) return '';
        const labels = pathLabels(table, preference.lookup, props.tables);
        if (!labels.known) return '';
        return labels.deleted ? fill(L.columnDeleted, { column: labels.column }) : labels.steps.concat(labels.column).join(' › ');
    };
    /** The related table whose rows hold a preference's lookup, in words; null when the lookup sits on no rows. */
    const rowsWords = (preference: PreferenceDoc, index: number): { table: string; name: string; lookups: string[]; twice: boolean; lookup: string } | null => {
        const rows = preferenceRows(preference);
        if (!rows) return null;
        const logical = rowsTable(rows);
        const labels = pathLabels(table, { steps: rows.map(trailStep), column: '' }, props.tables);
        const of = drawn && drawn.preferences[index] ? drawn.preferences[index] : null;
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

    const removeAt = (index: number, finished: boolean, where: string): void => {
        const was = all[index];
        props.edit((draft) => removePreference(draft, index));
        setOpen(-1);
        focusNext.current = 'pr-add';
        // Removing a finished preference can be undone from its toast.
        if (finished) {
            props.onToast(fill(L.prRemoved, { name: where }), () => {
                props.edit((draft) => restorePreference(draft, index, was));
                props.onToast(L.prRestored, null);
            });
        }
    };
    /** A note that says something is left out: the 12 px warning icon, then the sentence. */
    const note = (text: string, marker: string) => (
        <span className={s.avNote} data-note={marker}>
            <span className={s.warn}><Warning12Filled /></span>
            <span>{text}</span>
        </span>
    );
    const outsideText = (count: number): string => fill(L.prOutside, { count: String(count), which: which });

    // ------------------------------------------------------------ one preference
    const card = (preference: PreferenceDoc, index: number) => {
        const place = preferencePlace(index);
        const mine = preferenceProblems(problems, index);
        const where = whereOf(preference);
        const rowsOf = rowsWords(preference, index);
        // The page says at once what is still to pick; the server says the rest.
        const unset = preferenceUnset(preference);
        const toFix = mine.filter((problem) => problem.kind === 'toFix').length;
        const toSet = answer ? mine.length - toFix : unset;
        const finished = !!answer && !!answer.preferences[index] && answer.preferences[index].finished;
        // Without an answer (the check waits, or failed) the card says only what the page itself knows is still to pick: no state of an older check.
        const kind = answer ? (toFix > 0 ? 'fix' : toSet > 0 ? 'set' : finished ? 'done' : '') : unset > 0 ? 'set' : '';
        const remove = <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.prRemoveN, { n: String(index + 1) })} onClick={() => removeAt(index, finished, where)} data-action="remove-preference" />;
        if (open !== index) {
            const bits: JSX.Element[] = [];
            const push = (text: string, className?: string, marker?: string): void => {
                if (text) bits.push(<span key={bits.length} className={mergeClasses(s.caption, className)} data-bit={marker}>{text}</span>);
            };
            push(glued(where), undefined, 'where');
            push(rowsOf ? (preference.filter && preference.filter.use === 'matching' ? L.avSumFiltered : L.avSumAll) : '', undefined, 'rows');
            if (toFix > 0) push(fill(L.countToFix, { count: String(toFix) }), s.railFix, 'fix');
            if (toSet > 0) push(fill(L.countToSet, { count: String(toSet) }), undefined, 'set');
            return (
                <div key={index} className={mergeClasses(s.avCard, !kind && !waiting && s.avCardUnchecked)} data-preference={index} data-preference-open="false" data-preference-state={kind}>
                    {/* No state and no check running (the check failed, or what blocks it stands): the card says Not checked, as the rail does, never a mark on a guess. */}
                    <span className={s.avCardMark}>{!kind && waiting ? <Spinner size="extra-tiny" aria-label={L.prChecking} /> : kind ? <CardGlyph kind={kind} styles={s} /> : <span className={s.avCardWords} data-state="unchecked">{L.notChecked}</span>}</span>
                    <span className={s.avCardLine}>
                        <span data-preference-title="">{preferenceTitle(preference, index, L)}</span>
                        {bits}
                    </span>
                    <span className={s.avCardActs}>
                        <Button size="small" onClick={() => { setOpen(index); focusNext.current = 'pr-' + index; }} aria-label={fill(L.prEditN, { n: String(index + 1) })} data-action="edit-preference">{L.avEdit}</Button>
                        {remove}
                    </span>
                </div>
            );
        }

        // ---- the lookup: the one picker, over every lookup to the resource table reached from the work item
        const marker = 'pr-' + index;
        const atLookup = mine.filter((problem) => problem.place === place + '/lookup' && problem.code !== 'preference_lookup_not_set');
        const atMeaning = mine.filter((problem) => problem.place === place + '/meaning' && problem.code !== 'preference_meaning_not_set');
        const filterProblems = mine.filter((problem) => problem.place.indexOf(place + '/filter') === 0);
        const fit: Fit = { field: 'lookup', accepts: support ? support.lookup.accepts : [], columnTypes: support ? support.lookup.columnTypes : [], written: false, resourceTable: resourceTable, taken: '', takenBy: '', preference: true };
        const picker: PickerOf = { optional: false, noneSub: '', fixed: false, fieldLabel: lookupLabel, value: preference.lookup ? { path: preference.lookup } : null, keepCase: KEEP_CASE };
        const seam: RowsSeam = {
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
        };
        const labels = preference.lookup ? pathLabels(table, preference.lookup, props.tables) : null;
        const deleted = !!labels && labels.known && labels.deleted;
        const need = !preference.lookup ? (reveal.quiet(marker + '-lookup') ? '' : fill(L.prpLookup, { resource: names.resource })) : atLookup.length > 0 ? says(atLookup[0]) : '';
        // What it names for the sample record, so the pick is never made blind: as soon as the lookup and its rows can be read.
        const named = drawn && drawn.each ? drawn.each.filter((one) => one.preference === index)[0] : undefined;
        const seen = need ? null : waiting && !named ? (
            <span className={s.spinStart}><Spinner size="extra-tiny" label={{ children: L.prChecking, className: s.caption }} aria-label={L.prChecking} labelPosition="after" /></span>
        ) : named && sampleName ? (
            <>
                <span className={mergeClasses(s.caption, s.avSeen, waiting && s.stale)} data-seen={named.names.length > 0 ? 'names' : 'none'}>
                    {named.names.length === 0 ? (
                        fill(L.prSeenNone, { name: sampleName })
                    ) : (
                        <>
                            {fill(L.avSeenOne, { name: sampleName })}
                            {named.names.map((one, at) => (
                                <span key={one.id} className={s.noWrap} data-seen-name="">{(one.name || L.noName) + (at < named.names.length - 1 ? ',' : '')}</span>
                            ))}
                            {named.more ? <span className={s.noWrap} data-seen-more="">{fill(L.andMore, { count: String(named.more) })}</span> : null}
                        </>
                    )}
                </span>
                {named.outside ? note(outsideText(named.outside), 'outside') : null}
            </>
        ) : null;
        const rowsUsable = !!rowsOf && atLookup.length === 0;
        // The line under the table names one row: the table's own singular name once its description is read.
        const single = rowsOf && props.tableName(rowsOf.table) !== rowsOf.table ? props.tableName(rowsOf.table) : rowsOf ? rowsOf.name : '';
        const lineWords = rowsOf ? { table: single, resource: inSentence(names.work), lookup: rowsOf.lookup, path: rowsOf.lookups.join(' › ') } : null;
        const meanings = (support ? support.meanings : []).filter((one) => !!MEANING_WORDS[one]);
        const subs: Record<string, string> = { preferred: L.prPreferredSub, excluded: L.prExcludedSub };
        return (
            <div key={index} className={mergeClasses(s.avBox, s.avOpen, props.flash === marker && s.flash)} tabIndex={-1} data-focus={marker} data-preference={index} data-preference-open="true" data-preference-state={kind}>
                <div className={s.avOpenHead}>
                    <span className={s.setTitle} data-preference-title="">{preferenceHeading(preference, index, L)}</span>
                    <span className={s.avCardActs}>
                        <Button appearance="subtle" icon={<ChevronUp16Regular />} aria-label={fill(L.prCollapseN, { n: String(index + 1) })} onClick={() => setOpen(-1)} data-action="collapse-preference" />
                        {remove}
                    </span>
                </div>
                <div className={s.avField} data-preference-lookup="">
                    <Explain text={fill(L.prLookupInfo, { resource: names.resource, work: names.work })} marker={marker + '-lookup'} label={{ id: uid + '-l-' + index }} required styles={s}>{lookupLabel}</Explain>
                    <div className={mergeClasses(s.prPick, props.flash === 'f-' + marker + '-lookup' && s.flash)}>
                        <ColumnPicker
                            marker={marker + '-lookup'}
                            start={table}
                            fit={fit}
                            of={picker}
                            tables={props.tables}
                            onRead={props.onReadTable}
                            tableName={props.tableName}
                            invalid={!preference.lookup || deleted || atLookup.length > 0}
                            missing={!preference.lookup}
                            holder={fill(L.prPickLookup, { resource: names.resource })}
                            onPick={(picked) => {
                                if (picked.kind === 'column') props.edit((draft) => pickPreferenceLookup(draft, index, picked.path));
                            }}
                            rows={seam}
                            styles={s}
                        />
                    </div>
                    {need ? <Under tone="bad" text={need} marker={marker + '-lookup'} styles={s} /> : seen}
                </div>
                {rowsOf && rowsUsable && lineWords ? (
                    <div className={s.avField} data-preference-rows="">
                        <Explain text={L.prWhichInfo} marker={marker + '-rows'} styles={s}>{fill(L.skWhich, { table: rowsOf.name })}</Explain>
                        <span className={s.caption} data-table-line="">{rowsOf.lookups.length > 0 ? fill(L.avLineSame, lineWords) : rowsOf.twice && rowsOf.lookup ? fill(L.avLineThrough, lineWords) : fill(L.avLineOne, lineWords)}</span>
                        <FilterEditor
                            marker={marker}
                            table={rowsOf.table}
                            place={place + '/filter'}
                            filter={preference.filter && typeof preference.filter.use === 'string' ? preference.filter : null}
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
                                props.edit((draft) => setPreferenceFilter(draft, index, next));
                            }}
                            flash={false}
                            styles={s}
                        />
                    </div>
                ) : null}
                <div className={mergeClasses(s.avField, props.flash === marker + '-meaning' && s.flash)} data-preference-meaning={preference.meaning || ''} data-reveal={marker + '-meaning'}>
                    <Explain text={fill(L.prMeansInfo, { resources: names.resources, work: names.work })} marker={marker + '-meaning'} label={{ id: uid + '-m-' + index }} required styles={s}>{L.prMeans}</Explain>
                    <RadioGroup className={preference.meaning || reveal.quiet(marker + '-meaning') ? undefined : s.modeUnset} aria-labelledby={uid + '-m-' + index} required value={preference.meaning || ''} onChange={(event, data) => props.edit((draft) => setPreferenceMeaning(draft, index, data.value))}>
                        {meanings.map((one, at) => (
                            <Radio
                                key={one}
                                value={one}
                                label={{
                                    children: (
                                        <span className={s.option}>
                                            <span className={s.radioLabel}>{L[MEANING_WORDS[one]]}</span>
                                            <span className={s.caption}>{subs[one]}</span>
                                        </span>
                                    ),
                                }}
                                data-focus={at === 0 ? marker + '-meaning' : undefined}
                            />
                        ))}
                    </RadioGroup>
                    {!preference.meaning ? (reveal.quiet(marker + '-meaning') ? null : <Under tone="bad" text={fill(L.prpMeaning, { work: names.work })} marker={marker + '-meaning'} styles={s} />) : atMeaning.length > 0 ? <Under tone="bad" text={says(atMeaning[0])} marker={marker + '-meaning'} styles={s} /> : null}
                </div>
            </div>
        );
    };

    // ------------------------------------------------------------ the preview
    const blocked = answer ? answer.blocked : [];
    const blockedTitle = blocked.length === 0 ? '' : placeLabel(blocked[0].place, names, L);
    const result = drawn ? drawn.result : null;
    /** The names of one meaning, each group with the lookups it came from: names that the same preferences give share a group. */
    const groupsOf = (meaning: PreferenceMeaningDoc): { names: string[]; where: string }[] => {
        const out: { key: string; names: string[]; where: string }[] = [];
        meaning.names.forEach((one) => {
            const from = canonical(one.preferences);
            let group = out.filter((held) => held.key === from)[0];
            if (!group) {
                group = { key: from, names: [], where: one.preferences.map((index) => (all[index] ? whereOf(all[index]) : '')).filter((text) => !!text).join(', ') };
                out.push(group);
            }
            group.names.push(one.name || L.noName);
        });
        return out;
    };
    const line = (meaning: PreferenceMeaningDoc) => (
        <li key={meaning.meaning} className={s.prLine} data-meaning={meaning.meaning} data-meaning-state={meaning.state} data-meaning-count={meaning.count}>
            <span className={mergeClasses(s.soft, s.noWrap)}>{fill(L.avSeenOne, { name: L[MEANING_WORDS[meaning.meaning]] })}</span>
            {meaning.state === 'named' ? (
                <span className={s.prNames}>
                    {groupsOf(meaning).map((group, at) => (
                        <span key={at} data-names="">{group.where ? glued(fill(L.prFrom, { names: group.names.join(', '), where: group.where })) : group.names.join(', ')}</span>
                    ))}
                    {meaning.count > meaning.names.length ? <span className={mergeClasses(s.caption, s.noWrap)} data-names-more="">{fill(L.andMore, { count: String(meaning.count - meaning.names.length) })}</span> : null}
                </span>
            ) : (
                <span className={s.soft} data-names-none="">{fill(meaning.state === 'excludedWins' ? L.prExcludedWins : L.prNothingNamed, { name: sampleName })}</span>
            )}
        </li>
    );
    // No preview while there is no preference, and none once the check says the work table has no record in scope.
    const noRecord = fresh && !!answer && blocked.length === 0 && (!answer.sample || !answer.sample.record);
    const preview = !some || noRecord ? null : (
        <div className={mergeClasses(s.avBlock, s.skPreview)} data-preview={failed ? 'failed' : waiting ? 'loading' : result ? 'done' : 'none'}>
            <h4 className={s.subtitle}>{L.avPreview}</h4>
            <div className={s.sampleRow}>
                <SamplePicker side="work" sample={sample} last={props.fields.last} disabled={failed || !sample} onPick={props.fields.setChoice} search={props.fields.searchSample} info={fill(L.prSample, { record: names.work })} marker="pr-sample" styles={s} />
            </div>
            {blocked.length > 0 ? (
                <MessageBar className={s.blockedBar} intent="warning" data-preferences-blocked={blocked[0].place}>
                    <MessageBarBody>{fill(L.fieldsBlocked, { section: blockedTitle })}</MessageBarBody>
                    <MessageBarActions>
                        <Button size="small" onClick={() => props.onBlocked(blocked[0].place)} data-action="go-blocking">{fill(L.goTo, { label: blockedTitle })}</Button>
                    </MessageBarActions>
                </MessageBar>
            ) : null}
            {failed && check.failure ? <ReadFail text={failText(check.failure, L.prUnchecked)} onAgain={hold.again} styles={s} /> : null}
            {!failed && !result && waiting ? <ReadWait text={L.prReading} styles={s} /> : null}
            {result && sampleName ? (
                <div className={s.avStripWrap} aria-busy={waiting || undefined}>
                    <div className={mergeClasses(s.skPreviewBody, waiting && s.stale)}>
                        {result.meanings.length === 0 ? (
                            <span className={s.soft} data-preview-unfinished="">{L.prPickMeaning}</span>
                        ) : (
                            <ul className={s.prList} aria-label={L.avPreview} data-preference-lines="">
                                {result.meanings.map(line)}
                            </ul>
                        )}
                        {result.outside > 0 ? note(outsideText(result.outside), 'outside-result') : null}
                        {result.meanings.length > 0 && result.leftOut.length > 0 ? note(L.prLeftOut, 'left-out') : null}
                    </div>
                    {waiting ? (
                        <div className={mergeClasses(s.veil, s.avVeil)} role="status" data-veil="preview">
                            <span className={s.veilNote}><Spinner size="tiny" label={L.prReading} labelPosition="after" /></span>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );

    return (
        <div className={s.avSection} ref={root} data-preferences="" data-preferences-check={!some ? 'none' : failed ? 'failed' : waiting ? 'loading' : 'done'}>
            <div className={s.avBlock} data-preferences-count={all.length}>
                {!some ? <span className={s.caption} data-preferences-hint="">{fill(L.prHint, { resource: names.resource, work: names.work })}</span> : null}
                {all.map(card)}
                <div>
                    <Button size="small" icon={<Add16Regular />} onClick={() => { const next = all.length; props.edit((draft) => { addPreference(draft); }); setOpen(next); focusNext.current = 'f-pr-' + next + '-lookup'; }} data-focus="pr-add" data-action="add-preference">{L.prAdd}</Button>
                </div>
            </div>
            {preview}
        </div>
    );
}

/** A card's state as its mark, in the one state language. A preference leaves no record not ready: it is to fix, to set or done. */
function CardGlyph(props: { kind: string; styles: Styles }) {
    const s = props.styles;
    const kind = props.kind;
    if (!kind) return null;
    const word = kind === 'fix' ? L.toFix : kind === 'done' ? L.done : L.toSet;
    return (
        <span className={kind === 'done' ? s.good : kind === 'fix' ? s.bad : s.soft} title={word} data-state={kind}>
            {kind === 'done' ? <CheckmarkCircle16Filled /> : kind === 'fix' ? <ErrorCircle16Filled /> : <Circle16Regular />}
            <span className={s.hidden}>{word}</span>
        </span>
    );
}
