import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Link, MessageBar, MessageBarActions, MessageBarBody, Radio, RadioGroup, Spinner, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, mergeClasses, useId } from '@fluentui/react-components';
import { Add16Regular, ArrowDown16Regular, ArrowUp16Regular, CheckmarkCircle16Filled, ChevronUp16Regular, Circle16Regular, Delete16Regular, ErrorCircle16Filled, Warning12Filled, Warning16Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { DATE_LOCALES, NO_SKILLS, SIDE_KEY, SKILL_SCOPE, SKILL_STEP, addSkillPart, addSkillSource, canonical, deniedText, failureOf, fieldProblems, filterOf, fixedText, modKey, moveSkillPart, partRows, pathLabels, pickSkillColumn, pickSkillFixed, relationOf, rowsTwice, removeSkillPart, removeSkillSource, restoreSkillSource, rowsTable, setSkillDate, setSkillEmptyDate, setSkillFilter, setSkillFixed, setSkillModifiers, skillCodeKnown, skillDated, skillDay, skillProblemText, skillRecordText, skillRows, skillSourcePlace, skillSourceProblems, skillSourcesOf, skillTitle, skillPartName, skillTablesWanted, skillUnset, skillsAnswerOf, skillsKey, skillsState, sourceState, inRows, trailStep, validityText, warningText } from './setupLogic';
import type { CauseDoc, Conditions, Config, DraftDoc, Failure, FieldInfo, Fit, ModDoc, Names, PathDoc, PickerOf, Problem, ProblemGroup, RecordRef, SampleValueDoc, SkillDateDoc, SkillSide, SkillSourceDoc, SkillsAnswer, SkillsCheck, TableDetail, TableRead, Tables, ValueDoc } from './setupLogic';
import { CHECK_DRAFT, DESCRIBE, Explain, ReadFail, ReadWait, RecordNames, UNREADABLE, Under, ask, describedEpoch, readDescribed, logFailure } from './setupShell';
import type { Actions, Answer, Styles } from './setupShell';
import { useReveal } from './setupShell';
import { ColumnPicker, FixedInput, SamplePicker } from './setupPicker';
import type { RowsSeam } from './setupPicker';
import { FilterEditor } from './setupFilter';
import type { RecordsFound } from './setupFilter';
import { ModifiersDialog } from './setupModifiers';
import type { FieldsHold } from './setupTableStep';

// The Skills section of the resources' step and the Required skills section of the work step (setup-pages.md sections
// 7.4 and 8.4): any number of sources as cards, one open at a time, and a preview of the sample record's skills. One
// module serves both sides: `held` reads the resource table and has validity dates, `required` reads the work table and
// has none. The sections hold no rule of their own (decision D1): whether a setting is right, which columns a part and a
// date can read, which related tables a source can read, what a part's modifiers take, every value and every count come
// from the server. The page's own are what a change resets, the titles and summaries, and the words.
//
// Calls: a side is checked by the page (useSkillsCheck, chr_AdapterCheckDraft with the scope `resources.skills` or
// `work.requiredSkills`) once it has a source, as soon as Connect's picks are made in a mode that plans, and again when
// its sources, its table's Which filter or Time zone field, or the table's sample record change, so the rail, the tabs
// and the footer carry its state on every step. A side with no source asks nothing. With the section on screen one
// change is two calls: the sample only, so the values and the preview show at once, then the pass over every record,
// asked again only while it goes on (its continuation); off screen the pass alone. Another sample record asks for the
// sample only. A part's picker describes each level it opens, once for the way that leads there (chr_AdapterDescribe,
// part `table` with `skills`), kept for the visit; its search is one call once the typing rests. The modifiers dialog
// of a part asks for that one part (the sample only) on each change.
export type SkillsHold = {
    check: SkillsCheck;
    again: () => void;
    typing: () => void;
    /** The tables a part's picker has described, each for the way that leads to it and the table the source's other parts read. */
    described: Tables;
    describe: (table: string, way: string[], lock: string[] | null, again?: boolean) => void;
    /** What a page of a level's related tables asks with (`skills`), for a level described without them; null for a level inside a related table's rows. */
    rowsOf: (way: string[], lock: string[] | null) => Record<string, unknown> | null;
};
/** A source a link goes to, with the part and the modifier of it the place names (-1 for none). */
export type SkillsTarget = { source: number; part: number; step: number };

const describedKey = (table: string, way: string[], lock: string[] | null): string => table + '|' + way.join('>') + '|' + (lock ? lock.join('>') : '');

/**
 * The check of one skills section for the draft on the page, kept by the page so the rail, the tabs and the footer read
 * it on every step. `choice` is the table's sample record, the one choice its Fields table also reads. On screen
 * (`shown`) the sample is asked first, then the pass over every record with its continuation; off screen the pass
 * alone, whose answer carries the sample too. An answer older than the last request is dropped; a failed check shows no
 * older state (AGENTS.md section 0.1).
 */
export function useSkillsCheck(side: SkillSide, on: boolean, shown: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions, choice: string): SkillsHold {
    const [check, setCheck] = useState<SkillsCheck>(NO_SKILLS);
    const [tick, setTick] = useState(0);
    const [described, setDescribed] = useState<Tables>({});
    const describedRef = useRef<Tables>({});
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    /** The draft the pass over every record last finished for: a new sample record alone does not ask for it again. */
    const passed = useRef<{ key: string; answer: SkillsAnswer } | null>(null);
    const step = SKILL_STEP[side];
    const key = skillsKey(config, side);
    const count = skillSourcesOf(config, side).length;
    const table = (side === 'held' ? config.resourceTable : config.workTable) || '';
    const other = (side === 'held' ? config.workTable : config.resourceTable) || '';
    /** The table's Which filter the sample was picked inside: after a change the Fields check picks the first record again. */
    const filterNow = canonical(filterOf(config, step));
    const filterSeen = useRef(filterNow);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // Other tables have other relationships: what the pickers described is for the two tables it was asked with.
    // Refresh drops them too (setupShell, describedEpoch).
    const epoch = describedEpoch(calendarId);
    useEffect(() => {
        describedRef.current = {};
        setDescribed({});
    }, [table, other, epoch]);

    const request = (more: Record<string, unknown>, sample: string): Record<string, unknown> => {
        const body: Record<string, unknown> = Object.assign({ draft: draft(), scope: { section: SKILL_SCOPE[side] }, sequence: asked.current }, more);
        if (sample) {
            const samples: Record<string, unknown> = {};
            samples[SIDE_KEY[step]] = { id: sample };
            body.samples = samples;
        }
        return body;
    };
    const warnUnknown = (answer: SkillsAnswer): void => {
        answer.problems.concat(answer.blocked).forEach((problem) => {
            if (!skillCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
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
                const next = more.ok ? skillsAnswerOf(more.value, side) : null;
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
            const first = answer.ok ? skillsAnswerOf(answer.value, side) : null;
            if (!answer.ok || !first || !first.sampleOnly) {
                fail(answer, 'sample');
                return;
            }
            warnUnknown(first);
            // The same draft with another sample record: the pass over every record stands.
            if (done) {
                const merged = Object.assign({}, first, { sampleOnly: false, counts: done.counts, groups: done.groups, defaults: done.defaults, read: done.read, sources: first.sources.map((one, index) => Object.assign({}, one, done.sources[index] ? { notReady: done.sources[index].notReady, usedDefault: done.sources[index].usedDefault } : {})) });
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
        if (!on || count === 0) {
            // Nothing to check before Connect's picks in a mode that plans, or while the side has no source: no state of an earlier draft stays.
            asked.current++;
            passed.current = null;
            typed.current = false;
            setCheck(NO_SKILLS);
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
    }, [on, count === 0, key, choice, tick, shown && !passed.current]);

    const skillsOf = (way: string[], lock: string[] | null): Record<string, unknown> => {
        const skills: Record<string, unknown> = { side: side };
        if (other) skills.otherTable = other;
        if (way.length > 0) skills.at = way.map(trailStep);
        if (lock) skills.rows = lock.map(trailStep);
        return skills;
    };
    /**
     * One table as a skill part's picker sees it (chr_AdapterDescribe, part `table` with `skills`): its columns and its
     * lookups, without the tables whose rows belong to it (`rows` false): the picker reads those in pages, each refused
     * one with its reason (loop C). It is read once for the way that leads to it and the table the source's other parts
     * already read; `again` reads it once more after a failed read.
     */
    const describe = (name: string, way: string[], lock: string[] | null, again?: boolean): void => {
        const at = describedKey(name, way, lock);
        const held = describedRef.current[at];
        if (!name || (held && !(again && held.state === 'failed'))) return;
        const forTables = table + '|' + other;
        const put = (read: TableRead): void => {
            const next: Tables = Object.assign({}, describedRef.current);
            next[at] = read;
            describedRef.current = next;
            if (alive.current) setDescribed(next);
        };
        put({ state: 'loading', table: null, failure: null });
        const detail: TableDetail = { logicalName: name, displayName: '', displayCollectionName: '', columns: [], relationships: [], rowsApart: !inRows(way) };
        const skills = skillsOf(way, lock);
        const round = (continuation: string): void => {
            const body: Record<string, unknown> = { part: 'table', table: name, rows: false, skills: skills };
            if (continuation) body.continuation = continuation;
            void readDescribed(current, calendarId, body).then((answer) => {
                // Another pair of tables was picked meanwhile: this answer is for the pair before.
                if (forTables !== tablesNow.current) return;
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
    const tablesNow = useRef(table + '|' + other);
    tablesNow.current = table + '|' + other;
    return {
        check: check,
        again: () => setTick((before) => before + 1),
        typing: () => {
            typed.current = true;
        },
        described: described,
        describe: describe,
        rowsOf: (way, lock) => (inRows(way) ? null : { skills: skillsOf(way, lock) }),
    };
}

export type SkillsProps = {
    side: SkillSide;
    config: Config;
    names: Names;
    /** What a part and a validity date take, as the mode says it. */
    support: { part: FieldInfo; dateColumnTypes: string[] } | null;
    hold: SkillsHold;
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
    /** "and n more" on a closed card: opens Review's All records on that cause. */
    onMore: (cause: CauseDoc) => void;
    /** Goes to the Which section of the table's step, whose filter blocks the check. */
    onWhich: () => void;
    /** The source a link goes to, until the section has opened on it. */
    target: SkillsTarget | null;
    onTarget: () => void;
    flash: string;
    styles: Styles;
};

/** The section's own width at or under which a part's row stacks: the picker with Modifiers, then the value. */
const STACK_PARTS = 640;
/** A skill, or a title made as one: its parts wrap inside themselves, never at the mark that joins them, which stays between its two parts. */
const glued = (text: string): string => text.replace(/ · /g, ' · ');

export function SkillsSection(props: SkillsProps) {
    const s = props.styles;
    // A required value that is simply still empty keeps its sentence and its error state back until it is touched, or the builder tries to go on (setupShell, useReveal).
    const reveal = useReveal();
    const side = props.side;
    const held = side === 'held';
    const step = SKILL_STEP[side];
    const config = props.config;
    const names = props.names;
    const hold = props.hold;
    const check = hold.check;
    const uid = useId('sk');
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    const key = skillsKey(config, side);
    const table = (held ? config.resourceTable : config.workTable) || '';
    const record = held ? names.resource : names.work;
    const records = held ? names.resources : names.works;
    const sources = skillSourcesOf(config, side);
    const mark = 'sk-' + side;
    // The answer for the draft as it stands; while a change waits for its answer the last one stays drawn, veiled.
    const some = sources.length > 0;
    const fresh = check.key === key && check.state === 'done';
    const waiting = some && (check.state === 'loading' || (check.state === 'idle' && !check.answer) || check.key !== key);
    const failed = check.key === key && check.state === 'failed';
    const answer = fresh ? check.answer : null;
    const drawn = failed ? null : check.answer;
    const passDone = fresh && check.pass === 'done';
    const problems = answer ? answer.problems : [];
    const state = skillsState(check, key, sources.length);
    const sample = drawn ? drawn.sample : null;
    const sampleName = sample && sample.record ? sample.record.name || L.noName : '';
    const words = { resource: names.resource, resources: names.resources, work: names.work, works: names.works, record: record };
    const inSentence = (text: string): string => (KEEP_CASE ? text : text.toLowerCase());
    const [open, setOpen] = useState<number>(() => (props.target ? props.target.source : sources.map((one) => skillUnset(one, side) > 0).indexOf(true)));
    const [dialog, setDialog] = useState<{ source: number; part: number; step: number } | null>(null);
    const [refusedAt, setRefusedAt] = useState<{ field: string; key: string }>({ field: '', key: '' });
    const focusNext = useRef('');
    const root = useRef<HTMLDivElement | null>(null);
    const [narrow, setNarrow] = useState(false);
    useEffect(() => {
        const node = root.current;
        if (!node) return undefined;
        const measure = (): void => setNarrow(node.clientWidth <= STACK_PARTS);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(node);
        return () => watch.disconnect();
    }, []);
    // A link that goes to a source: its card opens, and when the problem is in a part's modifiers the dialog opens on that step.
    const target = props.target;
    useEffect(() => {
        if (!target) return;
        if (target.source >= 0 && target.source < sources.length) {
            setOpen(target.source);
            const part = (sources[target.source].parts || [])[target.part];
            if (target.part >= 0 && target.step >= 0 && part && part.path) setDialog({ source: target.source, part: target.part, step: target.step });
            else focusNext.current = mark + '-' + target.source;
        }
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

    // The tables on each picked part's way, so a closed card names its columns and its dates in words.
    const wanted = skillTablesWanted(sources, table, props.tables);
    const wantedKey = wanted.join(' ');
    useEffect(() => {
        wanted.forEach((name) => props.onReadTable(name));
    }, [wantedKey]);

    const says = (problem: Problem): string => skillProblemText(problem, names, L, locale);
    const failText = (failure: Failure, down: string): string => (failure.kind === 'denied' ? deniedText(failure, config.resourceTable || '', config.workTable || '', names, L) : failure.kind === 'down' ? down : failure.sentence);

    // ------------------------------------------------------------ where a source reads
    /** The related table a source reads, in words: the lookups on the way, then the table; empty when it reads the record itself. */
    const rowsWords = (rows: string[] | null, index: number): { table: string; name: string; path: string; lookups: string[]; twice: boolean; lookup: string } | null => {
        if (!rows) return null;
        const logical = rowsTable(rows);
        const labels = pathLabels(table, { steps: rows.map(trailStep), column: '' }, props.tables);
        const of = drawn && drawn.sources[index] ? drawn.sources[index] : null;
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
        return { table: logical, name: name, path: known ? labels.steps.join(' › ') : name, lookups: known ? labels.steps.slice(0, -1) : [], twice: twice, lookup: lookup };
    };
    const whereOf = (source: SkillSourceDoc, index: number): string => {
        const found = rowsWords(skillRows(source), index);
        return found ? (found.twice && found.lookup ? fill(L.avByLookup, { table: found.path, lookup: found.lookup }) : found.path) : fill(L.onTheRecord, { table: inSentence(record) });
    };
    /** A source's title: its parts' names; "Source n" while no part is picked, or while a part's table is still being read. */
    const titleOf = (source: SkillSourceDoc, index: number): string => {
        const partNames = (source.parts || []).map((part) => skillPartName(part, table, props.tables));
        return skillTitle(partNames.indexOf(null) < 0 ? (partNames as string[]) : [], index, L);
    };

    const removeAt = (index: number, finished: boolean, title: string): void => {
        const was = sources[index];
        props.edit((draft) => removeSkillSource(draft, side, index));
        setOpen(-1);
        focusNext.current = mark + '-add';
        // Removing a finished source can be undone from its toast.
        if (finished) {
            props.onToast(fill(L.skRemoved, { name: title }), () => {
                props.edit((draft) => restoreSkillSource(draft, side, index, was));
                props.onToast(fill(L.skRestored, { name: title }), null);
            });
        }
    };
    const support = props.support;

    /** The value a part or a date reads for the sample record: the value, its row, a problem, or that the sample has no rows. */
    const seenOf = (shown: SampleValueDoc | undefined, tableWords: string, isDate: boolean, caption: boolean): JSX.Element | null => {
        if (waiting && !shown) return <span className={s.spinStart}><Spinner size="extra-tiny" label={caption ? { children: L.skChecking, className: s.caption } : undefined} aria-label={L.skChecking} labelPosition="after" /></span>;
        // No answer to show (a failed check): a date says nothing under its picker; a part's cell keeps its dash.
        if (!shown || !sampleName) return caption ? null : <span className={s.soft}>–</span>;
        const row = shown.row;
        if (row && row.index === 0) return <span className={mergeClasses(s.soft, waiting && s.stale)} data-seen="none">{fill(L.skNoRows, { name: sampleName, table: tableWords })}</span>;
        const value = shown.problem ? (
            <span className={s.valueProblem} data-value-problem={shown.problem.code}>
                <span className={s.warn}><Warning12Filled /></span>
                <span>{skillRecordText(shown.problem, L, words)}</span>
            </span>
        ) : (
            <span data-seen-value="">
                {!shown.final.type ? <span className={s.soft}>{L.empty}</span> : isDate ? skillDay(shown.final.text, locale) : shown.final.text}
                {shown.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
            </span>
        );
        const which = row && row.of > 1 ? <span className={mergeClasses(s.caption, s.noWrap)} data-seen-row="">{fill(L.skRowOf, { index: String(row.index), count: String(row.of) })}</span> : null;
        if (!caption) return <span className={mergeClasses(s.skSeen, waiting && s.stale)} data-seen="value">{value}{which}</span>;
        return (
            <span className={mergeClasses(s.caption, s.avSeen, waiting && s.stale)} data-seen="value">
                {(row && row.of > 1 ? fill(L.avSeenRow, { name: sampleName, index: String(row.index), count: String(row.of) }) : fill(L.avSeenOne, { name: sampleName })) + ' '}
                {value}
            </span>
        );
    };

    // ------------------------------------------------------------ one source
    const card = (source: SkillSourceDoc, index: number) => {
        const place = skillSourcePlace(side, index);
        const mine = skillSourceProblems(problems, side, index);
        const of = drawn && drawn.sources[index] ? drawn.sources[index] : null;
        const parts = source.parts || [];
        const rows = skillRows(source);
        const rowsOf = rowsWords(rows, index);
        const title = titleOf(source, index);
        // The page says at once what is still to pick; the server says the rest.
        const unset = skillUnset(source, side);
        const toFix = mine.filter((problem) => problem.kind === 'toFix').length;
        const toSet = answer ? mine.length - toFix : unset;
        const finished = !!answer && !!answer.sources[index] && answer.sources[index].finished;
        const failing = answer && passDone && answer.sources[index] ? answer.sources[index].notReady : undefined;
        const groups: ProblemGroup[] = answer && passDone ? answer.groups.filter((group) => group.place === place || group.place.indexOf(place + '/') === 0) : [];
        const notReady: RecordRef[] = failing ? failing.records : [];
        const notReadyCount = failing ? failing.count : 0;
        const defaults = answer && passDone && answer.sources[index] ? answer.sources[index].usedDefault : undefined;
        // Without an answer (the check waits, or failed) the card says only what the page itself knows is still to pick: no state of an older check, and no To set on a guess.
        const kind = answer ? sourceState(mine, notReadyCount, finished, passDone) : unset > 0 ? 'set' : '';
        // No state and no check running (the check failed, or its pass did not run): the card says Not checked, as the rail does, never a mark on a guess.
        const busy = waiting || (fresh && check.pass === 'loading');
        const remove = <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.skRemoveN, { n: String(index + 1) })} onClick={() => removeAt(index, finished, title)} data-action="remove-source" />;
        const noun = (count: number): string => (count === 1 ? record : records);
        if (open !== index) {
            const bits: JSX.Element[] = [];
            const push = (text: string, className?: string, marker?: string): void => {
                if (text) bits.push(<span key={bits.length} className={mergeClasses(s.caption, className)} data-bit={marker}>{text}</span>);
            };
            push(whereOf(source, index), undefined, 'where');
            push(rows ? (source.filter && source.filter.use === 'matching' ? L.avSumFiltered : L.avSumAll) : '', undefined, 'rows');
            if (held && source.validFrom && source.validTo) {
                // A date's column by its own name; null while its table is still being read, and the card then says no dates yet.
                const dateName = (date: SkillDateDoc, none: string): string | null => {
                    if (!date.column) return none;
                    const labels = pathLabels(rowsOf ? rowsOf.table : table, { steps: [], column: date.column }, props.tables);
                    return labels.known ? labels.column : null;
                };
                const from = dateName(source.validFrom, L.skSumNoStart);
                const to = dateName(source.validTo, L.skSumNoEnd);
                if (!skillDated(source)) push(L.skSumAlways, undefined, 'valid');
                else if (from !== null && to !== null) push(fill(L.skSumDates, { from: from, to: to }), undefined, 'valid');
            }
            if (toFix > 0) push(fill(L.countToFix, { count: String(toFix) }), s.railFix, 'fix');
            if (toSet > 0) push(fill(L.countToSet, { count: String(toSet) }), undefined, 'set');
            return (
                <div key={index} className={mergeClasses(s.avCard, !kind && !busy && s.avCardUnchecked)} data-source={index} data-source-open="false" data-source-state={kind}>
                    <span className={s.avCardMark}>{!kind && busy ? <Spinner size="extra-tiny" aria-label={waiting ? L.skChecking : L.countingRecords} /> : kind ? <CardGlyph kind={kind} styles={s} /> : <span className={s.avCardWords} data-state="unchecked">{L.notChecked}</span>}</span>
                    <span className={s.avCardLine}>
                        <span data-source-title="">{glued(title)}</span>
                        {bits}
                        {notReadyCount > 0 ? (
                            <span className={mergeClasses(s.caption, s.railAttention)} data-bit="not-ready">
                                {fill(L.avSumNotReady, { count: String(notReadyCount), records: noun(notReadyCount) }) + ' '}
                                <RecordNames records={notReady} count={notReadyCount} onMore={groups.length === 1 ? () => props.onMore({ code: groups[0].code, sentence: groups[0].sentence, field: groups[0].field, place: groups[0].place, parameters: groups[0].parameters, unmatched: groups[0].unmatched, fixes: groups[0].fixes }) : undefined} moreLabel={fill(L.rvShowAllOf, { count: String(notReadyCount), label: held ? L.skills : L.requiredSkills })} styles={s} />
                            </span>
                        ) : null}
                        {notReadyCount > 0 && notReady.length > 0 && (!sample || !sample.record || sample.record.id !== notReady[0].id) ? (
                            <Link as="button" className={s.recLink} onClick={() => props.fields.setChoice(notReady[0].id)} data-action="show-it">{notReadyCount === 1 ? L.showIt : fill(L.showName, { name: notReady[0].name || L.noName })}</Link>
                        ) : null}
                        {defaults && defaults.count > 0 ? (
                            <span className={s.caption} data-bit="defaults">
                                {fill(L.skSumDefault, { count: String(defaults.count), records: noun(defaults.count) }) + ' '}
                                <RecordNames records={defaults.records} count={defaults.count} styles={s} />
                            </span>
                        ) : null}
                    </span>
                    <span className={s.avCardActs}>
                        <Button size="small" onClick={() => { setOpen(index); focusNext.current = mark + '-' + index; }} aria-label={fill(L.skEditN, { n: String(index + 1) })} data-action="edit-source">{L.avEdit}</Button>
                        {remove}
                    </span>
                </div>
            );
        }

        // ---- the parts: one picker each, the Modifiers button, and the value read for the sample
        const listed = of && typeof of.listPart === 'number';
        const anySplit = parts.filter((part) => (part.modifiers || []).filter((mod) => modKey(mod as ModDoc) === 'split').length > 0).length > 0;
        const partRow = (part: ValueDoc, at: number) => {
            const partPlace = place + '/parts/' + at;
            const marker = mark + '-' + index + '-p' + at;
            const label = fill(L.skPartN, { n: String(at + 1) });
            const own = fieldProblems(mine, partPlace);
            const atFixed = own.filter((problem) => problem.place.indexOf(partPlace + '/fixed') === 0);
            const rest = own.filter((problem) => atFixed.indexOf(problem) < 0 && problem.code !== 'skill_part_not_set' && problem.code !== 'field_not_set');
            const unsetPart = !part.path && !part.fixed;
            const lock = skillRows(source, at);
            const lockWords = lock ? rowsWords(lock, index) : null;
            const fit: Fit = { field: 'part', accepts: support ? support.part.accepts : [], columnTypes: support ? support.part.columnTypes : [], written: false, resourceTable: config.resourceTable || '', taken: '', takenBy: '', skill: { resource: names.resource, work: names.work, locked: !!lock, lockNote: lockWords ? fill(L.skLockNote, { table: lockWords.name }) : '' } };
            const picker: PickerOf = { optional: false, noneSub: '', fixed: !!support && support.part.fixedValue, fieldLabel: label, value: unsetPart ? null : part, keepCase: KEEP_CASE };
            const seam: RowsSeam = {
                tablesFor: (trail) => {
                    // Each table on the way reads from the page's own description while it is there; the level itself is described for its way.
                    const out: Tables = {};
                    let name = table;
                    for (let i = 0; i <= trail.length && name; i++) {
                        const own2 = hold.described[describedKey(name, trail.slice(0, i), lock)];
                        const read = i === trail.length ? own2 : own2 && own2.table ? own2 : props.tables[name];
                        out[name] = read;
                        if (i === trail.length || !read || !read.table) break;
                        const found = relationOf(read.table, trail[i]);
                        name = found ? found.table : '';
                    }
                    return out;
                },
                onRead: (name, way, again) => hold.describe(name, way, lock, again),
                rowsOf: (way) => hold.rowsOf(way, lock),
            };
            const labels = part.path ? pathLabels(table, part.path, props.tables) : null;
            const deleted = !!labels && labels.known && labels.deleted;
            const modifiers = part.modifiers ? part.modifiers.length : 0;
            const modsWrong = rest.filter((problem) => problem.place.indexOf(partPlace + '/modifiers') === 0 || problem.code === 'wrong_type').length > 0;
            const hasMods = !!support && support.part.modifiers && !!part.path && !deleted;
            const fixedNow = part.fixed || null;
            const fixedSays = !fixedNow ? '' : refusedAt.field === marker && refusedAt.key ? L[refusedAt.key] : fixedText(fixedNow) === '' ? (reveal.quiet(marker + '-fixed') ? '' : L.enterFixed) : fresh && atFixed.length > 0 ? says(atFixed[0]) : '';
            const fixedWrong = !!fixedNow && (fixedText(fixedNow) === '' || (fresh && atFixed.length > 0));
            const need = unsetPart ? (reveal.quiet(marker) ? '' : fill(L.skpPart, { n: String(at + 1) })) : rest.length > 0 ? says(rest[0]) : '';
            const shown = drawn && drawn.sample ? drawn.sample.values.filter((one) => one.place === partPlace)[0] : undefined;
            const warnings = fresh && answer && part.path && own.length === 0 ? answer.warnings.filter((warning) => warning.place === partPlace) : [];
            const partRowsOf = partRows(part) ? rowsOf : null;
            const value = unsetPart || need || fixedSays ? <span className={s.soft}>–</span> : seenOf(shown, partRowsOf ? partRowsOf.name : '', false, false);
            const modsText = modifiers === 0 ? L.modsAdd : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) });
            const pick = (
                <div className={mergeClasses(s.valueUnit, props.flash === 'f-' + marker && s.flash)}>
                    <ColumnPicker
                        marker={marker}
                        start={table}
                        fit={fit}
                        of={picker}
                        tables={props.tables}
                        onRead={props.onReadTable}
                        tableName={props.tableName}
                        invalid={unsetPart || deleted || rest.filter((problem) => problem.place === partPlace + '/path').length > 0}
                        missing={unsetPart}
                        onPick={(picked) =>
                            props.edit((draft) => {
                                if (picked.kind === 'fixed') pickSkillFixed(draft, side, index, at);
                                else if (picked.kind === 'column') pickSkillColumn(draft, side, index, at, picked.path);
                            })
                        }
                        rows={seam}
                        styles={s}
                    />
                    {fixedNow ? (
                        <FixedInput
                            marker={marker}
                            label={label}
                            coordinate={false}
                            fixed={fixedNow}
                            wrong={fixedWrong}
                            onRefused={(refused) => setRefusedAt((before) => (before.field === marker && before.key === refused ? before : refused || before.field === marker ? { field: marker, key: refused } : before))}
                            onChange={(fixed) => {
                                hold.typing();
                                props.edit((draft) => setSkillFixed(draft, side, index, at, fixed));
                            }}
                            styles={s}
                        />
                    ) : null}
                </div>
            );
            const mods = hasMods ? (
                <Button size="small" appearance="outline" className={mergeClasses(s.avMods, modsWrong && s.pickInvalid)} icon={modifiers === 0 ? <Add16Regular /> : undefined} onClick={() => setDialog({ source: index, part: at, step: -1 })} aria-haspopup="dialog" aria-label={fill(L.modsOf, { field: label }) + ': ' + modsText} data-mods={marker} data-mods-count={modifiers}>
                    {modsText}
                </Button>
            ) : null;
            const move = (by: number): void => {
                props.edit((draft) => moveSkillPart(draft, side, index, at, by));
                focusNext.current = mark + '-' + index + '-p' + (at + by) + (by < 0 ? '-up' : '-down');
            };
            const acts =
                parts.length > 1 ? (
                    <span className={s.skActs}>
                        <span data-focus={marker + '-up'}><Button appearance="subtle" size="small" icon={<ArrowUp16Regular />} disabled={at === 0} aria-label={fill(L.skMoveUp, { n: String(at + 1) })} onClick={() => move(-1)} data-action="part-up" /></span>
                        <span data-focus={marker + '-down'}><Button appearance="subtle" size="small" icon={<ArrowDown16Regular />} disabled={at === parts.length - 1} aria-label={fill(L.skMoveDown, { n: String(at + 1) })} onClick={() => move(1)} data-action="part-down" /></span>
                        <Button appearance="subtle" size="small" icon={<Delete16Regular />} aria-label={fill(L.skRemovePart, { n: String(at + 1) })} onClick={() => { props.edit((draft) => removeSkillPart(draft, side, index, at)); focusNext.current = mark + '-' + index + '-addpart'; }} data-action="remove-part" />
                    </span>
                ) : null;
            const under = (
                <>
                    {fixedSays ? <Under tone="bad" text={fixedSays} marker={marker + '-fixed'} styles={s} /> : null}
                    {need ? <Under tone="bad" text={need} marker={marker} styles={s} /> : null}
                    {warnings.map((warning) => (
                        <Under key={warning.code} tone="warning" text={warningText(warning, L)} marker={marker + '-warning'} styles={s} />
                    ))}
                </>
            );
            if (narrow) {
                return (
                    <div key={at} className={s.skStack} role="group" aria-label={label} data-part={at} data-part-layout="stacked">
                        <span className={s.skStackHead}>
                            <span className={s.skNum}>{label}</span>
                            {acts}
                        </span>
                        <span className={s.skStackPick}>
                            {pick}
                            {mods}
                        </span>
                        {under}
                        {!unsetPart && !need && !fixedSays ? (
                            <span className={s.skStackValue} data-part-value="">
                                {sampleName ? <span className={s.caption}>{fill(L.valueForLine, { name: sampleName })}</span> : null}
                                {value}
                            </span>
                        ) : null}
                    </div>
                );
            }
            return (
                <div key={at} className={s.skRow} role="group" aria-label={label} data-part={at} data-part-layout="row">
                    <span className={s.skNum}>{at + 1}</span>
                    <div className={s.skPick}>
                        {pick}
                        {under}
                    </div>
                    <span>{mods}</span>
                    <span className={s.skValue} data-part-value="">{value}</span>
                    {acts || <span />}
                </div>
            );
        };

        // ---- the validity dates: read from the same place as the skill
        const dateTable = rowsOf ? rowsOf.table : table;
        const dateField = (which: 'validFrom' | 'validTo') => {
            const from = which === 'validFrom';
            const label = from ? L.skValidFrom : L.skValidTo;
            const marker = mark + '-' + index + (from ? '-from' : '-to');
            const date = source[which];
            const datePlace = place + '/' + which;
            const own = mine.filter((problem) => problem.place === datePlace || problem.place.indexOf(datePlace + '/') === 0).filter((problem) => problem.code !== 'valid_from_not_stated' && problem.code !== 'valid_to_not_stated');
            const types = support ? support.dateColumnTypes : [];
            const fit: Fit = { field: which, accepts: types, columnTypes: types, written: false, resourceTable: config.resourceTable || '', taken: '', takenBy: '', exact: true, direct: true };
            if (!from && source.validFrom && source.validFrom.column) fit.not = { path: { steps: [], column: source.validFrom.column }, reason: L.skUsedAsFrom };
            const picker: PickerOf = { optional: true, noneSub: from ? L.skNoStartSub : L.skNoEndSub, noneLabel: from ? L.skNoStart : L.skNoEnd, nonePicked: !!date && !date.column, fixed: false, fieldLabel: label, value: date && date.column ? { path: { steps: [], column: date.column } } : null, keepCase: KEEP_CASE };
            const shown = drawn && drawn.sample ? drawn.sample.values.filter((one) => one.place === datePlace)[0] : undefined;
            const info = from ? fill(rowsOf ? L.skFromInfoRow : L.skFromInfoRecord, { table: rowsOf ? rowsOf.name : '', record: inSentence(record), work: inSentence(names.work) }) : fill(rowsOf ? L.skToInfoRow : L.skToInfoRecord, { table: rowsOf ? rowsOf.name : '', record: inSentence(record) });
            return (
                <div className={s.avField} data-skill-date={which}>
                    <Explain text={info} marker={marker} label={{ id: uid + '-' + marker }} required styles={s}>{label}</Explain>
                    <div className={mergeClasses(s.avTablePick, props.flash === 'f-' + marker && s.flash)}>
                        <ColumnPicker
                            marker={marker}
                            start={dateTable}
                            fit={fit}
                            of={picker}
                            tables={props.tables}
                            onRead={props.onReadTable}
                            tableName={props.tableName}
                            invalid={!date || own.length > 0}
                            missing={!date}
                            holder={L.skPickDate}
                            onPick={(picked) => props.edit((draft) => setSkillDate(draft, side, index, which, picked.kind === 'column' ? { column: picked.path.column } : { none: true }))}
                            styles={s}
                        />
                    </div>
                    {!date ? (reveal.quiet(marker) ? null : <Under tone="bad" text={from ? L.skpFrom : L.skpTo} marker={marker} styles={s} />) : own.length > 0 ? <Under tone="bad" text={says(own[0])} marker={marker} styles={s} /> : date.column ? seenOf(shown, rowsOf ? rowsOf.name : '', true, true) : null}
                </div>
            );
        };
        const emptyProblem = mine.filter((problem) => problem.place === place + '/emptyDate');
        const filterProblems = mine.filter((problem) => problem.place.indexOf(place + '/filter') === 0);
        const rowsUsable = !!rowsOf && mine.filter((problem) => problem.place.indexOf(place + '/parts/') === 0 && (problem.code === 'related_table_not_found' || problem.code === 'table_not_found' || problem.code === 'related_table_not_linked')).length === 0;
        // The line under the table names one row: the table's own singular name once its description is read.
        const single = rowsOf && props.tableName(rowsOf.table) !== rowsOf.table ? props.tableName(rowsOf.table) : rowsOf ? rowsOf.name : '';
        const lineWords = rowsOf ? { table: single, resource: inSentence(record), lookup: rowsOf.lookup, path: rowsOf.lookups.join(' › ') } : null;
        return (
            <div key={index} className={mergeClasses(s.avBox, s.avOpen, props.flash === mark + '-' + index && s.flash)} tabIndex={-1} data-focus={mark + '-' + index} data-source={index} data-source-open="true" data-source-state={kind}>
                <div className={s.avOpenHead}>
                    <span className={s.setTitle} data-source-title="">{parts.filter((part) => !!part.path || !!part.fixed).length > 0 ? fill(L.skSourceOf, { n: String(index + 1), name: glued(title) }) : fill(L.skSourceN, { n: String(index + 1) })}</span>
                    <span className={s.avCardActs}>
                        <Button appearance="subtle" icon={<ChevronUp16Regular />} aria-label={fill(L.skCollapseN, { n: String(index + 1) })} onClick={() => setOpen(-1)} data-action="collapse-source" />
                        {remove}
                    </span>
                </div>
                <div className={s.avField} data-skill-parts={parts.length}>
                    <Explain text={fill(L.skPartsInfo, { record: inSentence(record) })} marker={mark + '-' + index + '-parts'} required styles={s}>{L.skMadeOf}</Explain>
                    <div className={mergeClasses(s.avBox, s.skParts)}>
                        {narrow ? null : (
                            <div className={mergeClasses(s.skRow, s.skHead)} aria-hidden="true">
                                <span>{L.skPart}</span>
                                <span>{L.skColumn}</span>
                                <span>{L.modifiers}</span>
                                <span data-value-header="">{sampleName ? fill(L.valueFor, { name: sampleName }) : L.valueHeader}</span>
                                <span />
                            </div>
                        )}
                        {parts.map(partRow)}
                        {mine.filter((problem) => problem.code === 'skill_no_part').map((problem) => (
                            <Under key={problem.code} tone="bad" text={says(problem)} marker={mark + '-' + index + '-noparts'} styles={s} />
                        ))}
                        <div data-focus={mark + '-' + index + '-addpart'}>
                            <Button size="small" icon={<Add16Regular />} onClick={() => props.edit((draft) => addSkillPart(draft, side, index))} data-action="add-part">{L.skAddPart}</Button>
                        </div>
                    </div>
                    {parts.filter((part) => !!part.path).length > 0 && !listed && !anySplit ? <span className={s.caption} data-split-hint="">{L.skSplitHint}</span> : null}
                </div>
                {rowsOf && rowsUsable && lineWords ? (
                    <div className={s.avField} data-source-rows="">
                        <Explain text={L.avWhichInfo} marker={mark + '-' + index + '-rows'} styles={s}>{fill(L.skWhich, { table: rowsOf.name })}</Explain>
                        <span className={s.caption} data-table-line="">{rowsOf.lookups.length > 0 ? fill(L.avLineSame, lineWords) : rowsOf.twice && rowsOf.lookup ? fill(L.avLineThrough, lineWords) : fill(L.avLineOne, lineWords)}</span>
                        <FilterEditor
                            marker={mark + '-' + index}
                            table={rowsOf.table}
                            place={place + '/filter'}
                            filter={source.filter && typeof source.filter.use === 'string' ? source.filter : null}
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
                                props.edit((draft) => setSkillFilter(draft, side, index, next));
                            }}
                            flash={false}
                            styles={s}
                        />
                    </div>
                ) : null}
                {held && (!rows || rowsUsable) ? (
                    <div className={s.avBlock} data-skill-dates="">
                        <h4 className={s.subtitle}>{L.skWhenValid}</h4>
                        <div className={s.avTwo}>
                            {dateField('validFrom')}
                            {dateField('validTo')}
                        </div>
                        {skillDated(source) ? (
                            <div className={s.avField} data-skill-empty={source.emptyDate || ''} data-reveal={mark + '-' + index + '-empty'}>
                                <Explain text={fill(L.skEmptyInfo, { resource: inSentence(names.resource) })} marker={mark + '-' + index + '-empty'} label={{ id: uid + '-e-' + index }} required styles={s}>{L.skEmptyLabel}</Explain>
                                <RadioGroup className={source.emptyDate || reveal.quiet(mark + '-' + index + '-empty') ? undefined : s.modeUnset} layout={narrow ? 'vertical' : 'horizontal'} aria-labelledby={uid + '-e-' + index} required value={source.emptyDate || ''} onChange={(event, data) => props.edit((draft) => setSkillEmptyDate(draft, side, index, data.value))}>
                                    <Radio value="noLimit" label={<span className={s.radioLabel}>{L.noLimit}</span>} />
                                    <Radio value="notKnown" label={<span className={s.radioLabel}>{L.skNotKnownChoice}</span>} />
                                </RadioGroup>
                                {!source.emptyDate ? (reveal.quiet(mark + '-' + index + '-empty') ? null : <Under tone="bad" text={L.skpEmptyDate} marker={mark + '-' + index + '-empty'} styles={s} />) : emptyProblem.length > 0 ? <Under tone="bad" text={says(emptyProblem[0])} marker={mark + '-' + index + '-empty'} styles={s} /> : null}
                            </div>
                        ) : null}
                    </div>
                ) : null}
            </div>
        );
    };

    // ------------------------------------------------------------ the preview
    const blocked = answer ? answer.blocked : [];
    const blockedTitle = blocked.length === 0 ? '' : fill(L.whichOf, { records: records });
    const skills = drawn ? drawn.skills : null;
    const finishedAny = drawn ? drawn.sources.filter((one) => one.finished).length > 0 : false;
    const unreadable = skills ? skills.unreadable.filter((line) => line.problem.code !== 'skill_validity_unknown') : [];
    const lines = skills ? skills.first.slice(0, 5) : [];
    const preview = !some ? null : (
        <div className={mergeClasses(s.avBlock, s.skPreview)} data-preview={failed ? 'failed' : waiting ? 'loading' : skills ? 'done' : 'none'}>
            <h4 className={s.subtitle}>{L.avPreview}</h4>
            <div className={s.sampleRow}>
                <SamplePicker side={step} sample={sample} last={props.fields.last} disabled={failed || !sample} onPick={props.fields.setChoice} search={props.fields.searchSample} info={fill(held ? L.skSampleHeld : L.skSampleRequired, { record: record })} marker={mark + '-sample'} styles={s} />
                {fresh && check.pass === 'loading' ? (
                    <span className={s.caption} role="status" aria-busy="true" data-pass="counting">
                        <Spinner size="extra-tiny" label={answer && answer.read ? fill(L.readySoFar, { read: String(answer.read) }) : L.countingRecords} labelPosition="after" />
                    </span>
                ) : null}
            </div>
            {blocked.length > 0 ? (
                <MessageBar className={s.blockedBar} intent="warning" data-skills-blocked="which">
                    <MessageBarBody>{fill(L.fieldsBlocked, { section: blockedTitle })}</MessageBarBody>
                    <MessageBarActions>
                        <Button size="small" onClick={props.onWhich} data-action="go-blocking">{fill(L.goTo, { label: blockedTitle })}</Button>
                    </MessageBarActions>
                </MessageBar>
            ) : null}
            {failed && check.failure ? <ReadFail text={failText(check.failure, L.skUnchecked)} onAgain={hold.again} styles={s} /> : null}
            {fresh && check.pass === 'failed' && check.passFailure ? <ReadFail text={failText(check.passFailure, L.countsUnread)} onAgain={hold.again} styles={s} /> : null}
            {!failed && !skills && waiting ? <ReadWait text={L.skReading} styles={s} /> : null}
            {fresh && !skills && blocked.length === 0 && answer && !answer.sample ? <span className={s.caption} data-preview-none="sample">{fill(L.skNoSample, { record: record })}</span> : null}
            {skills && sampleName ? (
                <div className={s.avStripWrap} aria-busy={waiting || undefined}>
                    <div className={mergeClasses(s.skPreviewBody, waiting && s.stale)}>
                        {!finishedAny ? (
                            <span className={s.soft} data-preview-unfinished="">{fill(L.skFinishOne, { name: sampleName })}</span>
                        ) : (
                            <>
                                {lines.length + unreadable.length > 0 ? (
                                    <div className={s.tableWrap}>
                                        <Table size="small" className={s.skTable} aria-label={L.avPreview} data-skills-table="">
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHeaderCell>{L.skReadFrom}</TableHeaderCell>
                                                    <TableHeaderCell>{L.skSkill}</TableHeaderCell>
                                                    {held ? <TableHeaderCell>{L.skValid}</TableHeaderCell> : null}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {lines.map((line, at) => (
                                                    <TableRow key={'l' + at} data-skill-line={line.source}>
                                                        <TableCell className={s.cellTop}><span className={s.soft}>{sources[line.source] ? whereOf(sources[line.source], line.source) : ''}</span></TableCell>
                                                        <TableCell className={s.cellTop}>
                                                            <span data-skill="">{glued(line.skill)}</span>
                                                            {line.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
                                                        </TableCell>
                                                        {held ? (
                                                            <TableCell className={s.cellTop} data-validity={line.validity ? line.validity.kind : ''}>
                                                                {line.validity && line.validity.kind === 'notKnown' ? (
                                                                    <span className={s.valueProblem}>
                                                                        <span className={s.warn}><Warning12Filled /></span>
                                                                        <span>{L.skNotKnown}</span>
                                                                    </span>
                                                                ) : (
                                                                    validityText(line.validity, locale, L)
                                                                )}
                                                            </TableCell>
                                                        ) : null}
                                                    </TableRow>
                                                ))}
                                                {unreadable.slice(0, 5).map((line, at) => (
                                                    <TableRow key={'u' + at} data-skill-unreadable={line.problem.code}>
                                                        <TableCell className={s.cellTop}><span className={s.soft}>{sources[line.source] ? whereOf(sources[line.source], line.source) : ''}</span></TableCell>
                                                        <TableCell className={s.cellTop} colSpan={held ? 2 : 1}>
                                                            <span className={s.valueProblem}>
                                                                <span className={s.warn}><Warning12Filled /></span>
                                                                <span>{skillRecordText(line.problem, L, words)}</span>
                                                            </span>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                ) : null}
                                <span data-skills-count={skills.count}>
                                    {fill(held ? L.skCountHeld : L.skCountRequired, { name: sampleName, count: String(skills.count) })}
                                    {skills.count > lines.length ? ' ' + L.skFirstFive : ''}
                                    {unreadable.length > 5 ? ' ' + fill(L.skUnreadMore, { count: String(unreadable.length - 5) }) : ''}
                                </span>
                            </>
                        )}
                    </div>
                    {waiting ? (
                        <div className={mergeClasses(s.veil, s.avVeil)} role="status" data-veil="preview">
                            <span className={s.veilNote}><Spinner size="tiny" label={L.skReading} labelPosition="after" /></span>
                        </div>
                    ) : null}
                </div>
            ) : null}
            {skills && finishedAny && skills.leftOut.length > 0 ? <span className={s.avNote} data-left-out="sources"><span className={s.warn}><Warning12Filled /></span><span>{L.avLeftOut}</span></span> : null}
        </div>
    );

    const dialogSource = dialog ? sources[dialog.source] : undefined;
    const dialogPart = dialog && dialogSource ? (dialogSource.parts || [])[dialog.part] : undefined;
    const closeDialog = (): void => {
        const marker = dialog ? mark + '-' + dialog.source + '-p' + dialog.part : '';
        setDialog(null);
        setTimeout(() => {
            const opener = root.current ? (root.current.querySelector('[data-mods="' + marker + '"]') as HTMLElement | null) : null;
            if (opener) opener.focus();
        }, 0);
    };
    return (
        <div className={s.avSection} ref={root} data-skills={side} data-skills-check={!some ? 'none' : failed ? 'failed' : waiting ? 'loading' : 'done'} data-skills-pass={check.key === key ? check.pass : 'idle'} data-skills-state={state.kind} data-ready={passDone && answer && answer.counts ? answer.counts.ready + '/' + answer.counts.total : ''}>
            <div className={s.avBlock} data-sources={sources.length}>
                {!some ? <span className={s.caption} data-sources-hint="">{fill(held ? L.skHintHeld : L.skHintRequired, { resource: inSentence(names.resource), work: inSentence(names.work) })}</span> : null}
                {sources.map(card)}
                <div>
                    <Button size="small" icon={<Add16Regular />} onClick={() => { const next = sources.length; props.edit((draft) => { addSkillSource(draft, side); }); setOpen(next); focusNext.current = 'f-' + mark + '-' + next + '-p0'; }} data-focus={mark + '-add'} data-action="add-source">{L.skAddSource}</Button>
                </div>
            </div>
            {preview}
            {dialog && support && dialogSource && dialogPart && dialogPart.path ? (
                <ModifiersDialog
                    key={dialog.source + '-' + dialog.part}
                    side={step}
                    info={support.part}
                    label={fill(L.skPartN, { n: String(dialog.part + 1) })}
                    table={table}
                    value={dialogPart}
                    open={{ field: 'part', step: dialog.step, match: null }}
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
                    at={{ place: skillSourcePlace(side, dialog.source) + '/parts/' + dialog.part, sampleKey: SIDE_KEY[step], apply: (draft: Config, mods: ModDoc[]) => setSkillModifiers(draft, side, dialog.source, dialog.part, mods), isEnd: false }}
                    onDone={(mods) => {
                        const source = dialog.source;
                        const part = dialog.part;
                        props.edit((draft) => setSkillModifiers(draft, side, source, part, mods));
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
