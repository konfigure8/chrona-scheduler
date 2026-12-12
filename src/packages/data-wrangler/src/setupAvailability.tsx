import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Breadcrumb, BreadcrumbButton, BreadcrumbDivider, BreadcrumbItem, Button, Checkbox, Combobox, Dropdown, Input, Link, MenuDivider, MenuGroup, MenuGroupHeader, MenuItem, MenuList, MessageBar, MessageBarActions, MessageBarBody, Option, Popover, PopoverSurface, PopoverTrigger, Radio, RadioGroup, Spinner, Switch, mergeClasses, useId } from '@fluentui/react-components';
import { Add16Regular, Checkmark16Regular, CheckmarkCircle16Filled, ChevronDown16Regular, ChevronRight16Regular, Link16Regular, Circle16Regular, ErrorCircle16Filled, Warning16Filled, ChevronUp16Regular, Delete16Regular, Info12Filled, Table16Regular, Warning12Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { BREAK_FIXED, BREAK_FLOATING, BREAK_LIVE_CODES, parameterOf, BREAK_REASONS, breakEarliestHours, breakLatestEndHours, breakMinShiftHours, breakHoursText, breakMovedText, hoursMovedText, seekBreakHours, seekHoursTime, setBreakHours, breakOf, fixedBreakEndText, fixedBreakStartTimes, listedTimes, timesLeftOut, DATE_LOCALES, MEANINGS, NARROW_WIDTH, NO_AVAILABILITY, NO_SOURCES, PLACE_BREAK, PLACE_HOURS, PLACE_SOURCES, WEEKDAYS, addSource, breakFlexible, breakLength, breakLengthText, breakLine, breakPart, breakProblems, setBreakKind, setBreakMinutes, typedBreakLength, availabilityAnswerOf, clockText, availabilityCodeKnown, availabilityKey, availabilityProblemText, availabilityRecordText, availabilityState, breakStartTimes, canonical, conditionKey, dayNames, dayReasonText, dayResultText, dayText, daysRange, deniedText, endTimes, failureOf, fieldProblemText, fieldProblems, filterOf, fixedText, hoursOf, hoursStated, isRecordList, matchFrom, matchText, meansText, modifierStep, pathLabels, pickSourceColumn, pickSourceFixed, removeSource, restoreSource, setBreakOn, setBreakTime, setDecider, setDeciderMatches, setHoursDay, setHoursOn, setHoursTime, setSourceEndIncluded, setSourceFilter, setSourceFixed, setSourceMeans, setSourceModifiers, setSourceRows, shownText, sourceAt, sourcePlace, sourceProblems, sourceRefusal, sourceSampleText, sourceState, sourceTableOf, sourceTableText, sourceTablesOf, sourceValue, sourcesOf, startHours, startTimes, warningText, withDeciderMatch, withPicked, withSourcesPage } from './setupLogic';
import type { AvailabilityAnswer, AvailabilityCheck, BreakDoc, CauseDoc, ColumnInfo, Conditions, Config, DraftDoc, Failure, FieldInfo, Fit, FixedDoc, HoursOption, MatchDoc, ModDoc, Names, PathDoc, PickerOf, Problem, ProblemGroup, ReadState, RecordRef, RowsDoc, SampleDoc, SourceDoc, SourceStepDoc, SourceTableDoc, SourceTablesDoc, SourcesRead, Tables, TimeOption } from './setupLogic';
import { BELOW, CHECK_DRAFT, DESCRIBE, Explain, Info, LIST, PageEnd, ReadFail, ReadWait, RecordNames, SearchInput, UNREADABLE, Under, afterRelease, ask, describedEpoch, readDescribed, logFailure } from './setupShell';
import type { Actions, Answer, Styles } from './setupShell';
import { useReveal } from './setupShell';
import { withoutMissing } from './setupLogic';
import { ColumnPicker, FixedInput, SamplePicker } from './setupPicker';
import type { SampleFound } from './setupPicker';
import { FilterEditor } from './setupFilter';
import type { RecordsFound } from './setupFilter';
import { ModifiersDialog, SettingPick, SettingText } from './setupModifiers';
import type { PickChoice } from './setupModifiers';

// The Availability section of the resources' step (setup-pages.md section 7.3): usual working hours with an optional
// break, any number of sources in the builder's own tables (cards, one open at a time), and a preview of five days for
// a sample resource. The section holds no rule of its own (decision D1): whether a setting is right, which tables a
// source can read, what Starts, Ends and the column that decides take, every available minute and every count come
// from the server. The page's own are the starting usual hours, the times its lists offer, what a change resets, the
// summaries and the words.
//
// Calls: the section is checked by the page (useAvailabilityCheck, chr_AdapterCheckDraft with the scope
// `resources.availability`) as soon as Connect's picks are made in a mode that plans, and again when the usual hours, a
// source, the resources' Which filter or their Time zone field change, so the rail, the tabs and the heading carry its
// state on every step. With the section on screen one change is two calls: the sample only, so the five days show at
// once, then the pass over every resource, asked again only while it goes on (its continuation); off screen the pass
// alone. Opening the section makes no check, unless the draft states no usual hours yet: the page then writes the
// starting hours (Monday to Friday, 08:00 to 17:00, no break) into the draft, which is one change. Another sample
// resource asks for the sample only; a search in the sample picker is one call once the typing rests. The tables a
// source can read are one chr_AdapterDescribe (part `sources`), asked when the section first shows a source and kept
// for the visit; a source's table is described once, when its card first needs its columns; the values of the column
// that decides are one call for each column (part `condition`), kept for the visit. The modifiers dialog of Starts or
// Ends asks for that one value (the sample only) on each change.
export type AvailabilityHold = {
    check: AvailabilityCheck;
    /** The sample resource of the last answer that had one: its name stays in the Sample record box after a failed check. */
    last: RecordRef | null;
    choice: string;
    setChoice: (id: string) => void;
    again: () => void;
    typing: () => void;
    searchSample: (text: string) => Promise<SampleFound>;
    /** The tables a source can read, read once for the two picked tables: the first of each group, and the tables the sources read. */
    sources: SourcesRead;
    readSources: (again?: boolean) => void;
    /** The search of the Related table picker, on the server, when the first answer does not hold every table. */
    readLevel: (at: string[], text: string, continuation?: string) => Promise<SourcesFound>;
    /** Keeps a table picked from a search, so its card names it. */
    keepSource: (table: SourceTableDoc) => void;
};
export type SourcesFound = { ok: true; tables: SourceTablesDoc } | { ok: false; failure: Failure };
/** A source a link goes to (-1 for usual hours), with the value to add a match for ("Add a match"), or the control of the usual hours the focus goes to (`focus`: a field of the break). */
export type AvailabilityTarget = { source: number; match?: FixedDoc; focus?: string };

/**
 * The check of the Availability section for the draft on the page, kept by the page so the rail, the tabs and the
 * heading read it on every step. On screen (`shown`) the sample is asked first, then the pass over every resource with
 * its continuation; off screen the pass alone, whose answer carries the sample too. An answer older than the last
 * request is dropped; a failed check shows no older state (AGENTS.md section 0.1).
 */
export function useAvailabilityCheck(on: boolean, shown: boolean, config: Config, draft: () => DraftDoc, calendarId: string, current: () => Actions): AvailabilityHold {
    const [check, setCheck] = useState<AvailabilityCheck>(NO_AVAILABILITY);
    const [choice, setChoice] = useState('');
    const [tick, setTick] = useState(0);
    const [sources, setSources] = useState<SourcesRead>(NO_SOURCES);
    const sourcesRef = useRef<SourcesRead>(NO_SOURCES);
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    /** The draft the pass over every resource last finished for: a new sample resource alone does not ask for it again. */
    const passed = useRef<{ key: string; answer: AvailabilityAnswer } | null>(null);
    const last = useRef<RecordRef | null>(null);
    if (check.answer && check.answer.sample && check.answer.sample.record) last.current = check.answer.sample.record;
    const key = availabilityKey(config);
    const table = config.resourceTable || '';
    // Refresh reads the sources again too (setupShell, describedEpoch).
    const tablesKey = table + '|' + (config.workTable || '') + '|' + describedEpoch(calendarId);
    /** The resources' Which filter the sample was picked inside. */
    const filterNow = canonical(filterOf(config, 'resources'));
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
        const body: Record<string, unknown> = Object.assign({ draft: draft(), scope: { section: 'resources.availability' }, sequence: asked.current }, more);
        if (sample) body.samples = { availability: { id: sample } };
        return body;
    };
    const warnUnknown = (answer: AvailabilityAnswer): void => {
        answer.problems.concat(answer.blocked).forEach((problem) => {
            if (!availabilityCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
        });
    };
    const runCheck = (): void => {
        const mine = ++asked.current;
        const sample = choice;
        const forKey = key;
        const fail = (answer: Answer, part: 'sample' | 'pass'): void => {
            const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
            logFailure(CHECK_DRAFT, failed);
            if (part === 'sample') setCheck({ state: 'failed', key: forKey, answer: null, failure: failed, pass: 'idle', passFailure: null });
            else setCheck((before) => Object.assign({}, before, { pass: 'failed', passFailure: failed }));
        };
        /** The pass over every resource, asked again while it goes on. `sampled` says the sample's own answer is on the page already. */
        const round = (continuation: string, sampled: boolean): void => {
            void ask(current, CHECK_DRAFT, calendarId, request(continuation ? { continuation: continuation } : {}, sample)).then((more) => {
                if (!alive.current || mine !== asked.current) return;
                const next = more.ok ? availabilityAnswerOf(more.value) : null;
                // A continuation that stands still would be asked without end.
                if (!more.ok || !next || next.sampleOnly || (next.continuation && next.continuation === continuation)) {
                    fail(more, sampled ? 'pass' : 'sample');
                    return;
                }
                warnUnknown(next);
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
            const first = answer.ok ? availabilityAnswerOf(answer.value) : null;
            if (!answer.ok || !first || !first.sampleOnly) {
                fail(answer, 'sample');
                return;
            }
            warnUnknown(first);
            // The same draft with another sample resource: the pass over every resource stands.
            if (done) {
                const merged = Object.assign({}, first, { sampleOnly: false, counts: done.counts, groups: done.groups, defaults: done.defaults, read: done.read, sources: first.sources.map((one, index) => Object.assign({}, one, { rowsWithDefault: done.sources[index] ? done.sources[index].rowsWithDefault : undefined })) });
                setCheck({ state: 'done', key: forKey, answer: merged, failure: null, pass: 'done', passFailure: null });
                return;
            }
            // Connect's own problem, a filter that cannot be run or a Time zone field that cannot be read: there is no pass to ask for.
            if (!first.from || first.blocked.length > 0) {
                setCheck({ state: 'done', key: forKey, answer: first, failure: null, pass: 'idle', passFailure: null });
                return;
            }
            setCheck({ state: 'done', key: forKey, answer: first, failure: null, pass: 'loading', passFailure: null });
            round('', true);
        });
    };
    useEffect(() => {
        if (!on) {
            // Nothing to check until both tables and a mode that plans are picked: no state of an earlier pick stays.
            asked.current++;
            passed.current = null;
            setCheck(NO_AVAILABILITY);
            return undefined;
        }
        // The resources' filter changed: the sample picked before may be one the filter leaves out, which the server refuses.
        if (filterSeen.current !== filterNow) {
            filterSeen.current = filterNow;
            last.current = null;
            if (choice) {
                asked.current++;
                setCheck({ state: 'loading', key: key, answer: null, failure: null, pass: 'idle', passFailure: null });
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
    }, [on, key, choice, tick, shown && !passed.current]);

    /** The sample picker's search: the first five resources whose names start with the text, found by the server. */
    const searchSample = (text: string): Promise<SampleFound> =>
        ask(current, CHECK_DRAFT, calendarId, { draft: draft(), scope: { section: 'resources.availability' }, samples: { availability: { nameStartsWith: text } }, sequence: 0, sampleOnly: true }).then((answer): SampleFound => {
            const found = answer.ok ? (((answer.value.samples || {}) as Record<string, SampleDoc | undefined>).availability || { found: undefined }).found : undefined;
            if (!answer.ok || !isRecordList(found)) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                logFailure(CHECK_DRAFT, failed);
                return { ok: false, failure: failed };
            }
            return { ok: true, found: found as RecordRef[] };
        });
    /** The tables a source can read (part `sources`): one call for the two picked tables, kept for the visit; `again` after a failed read. */
    const readSources = (again?: boolean): void => {
        const held = sourcesRef.current;
        if (!table || (held.key === tablesKey && held.state !== 'idle' && !(again && held.state === 'failed'))) return;
        const put = (read: SourcesRead): void => {
            sourcesRef.current = read;
            if (alive.current) setSources(read);
        };
        put({ state: 'loading', key: tablesKey, tables: null, failure: null });
        const body: Record<string, unknown> = { part: 'sources', table: table, at: [], picked: sourcesOf(config).filter((one) => !!one.rows && !!one.rows.table).map((one) => one.rows) };
        if (config.workTable) body.workTable = config.workTable;
        void readDescribed(current, calendarId, body).then((answer) => {
            if (sourcesRef.current.key !== tablesKey) return;
            const tables = answer.ok ? sourceTablesOf(answer.value) : null;
            if (!answer.ok || !tables) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                logFailure(DESCRIBE, failed);
                put({ state: 'failed', key: tablesKey, tables: null, failure: failed });
                return;
            }
            put({ state: 'done', key: tablesKey, tables: tables, failure: null });
        });
    };
    /**
     * One page of a level of the tables a source can read, on the server: the level the lookups `at` reach, narrowed by
     * the text when there is one, and with a continuation the next page of that one list.
     */
    const readLevel = (at: string[], text: string, continuation?: string): Promise<SourcesFound> => {
        const body: Record<string, unknown> = { part: 'sources', table: table, at: at };
        if (text) body.search = text;
        if (continuation) body.continuation = continuation;
        if (config.workTable) body.workTable = config.workTable;
        return readDescribed(current, calendarId, body).then((answer): SourcesFound => {
            const tables = answer.ok ? sourceTablesOf(answer.value) : null;
            if (!answer.ok || !tables) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                logFailure(DESCRIBE, failed);
                return { ok: false, failure: failed };
            }
            return { ok: true, tables: tables };
        });
    };
    /** A table picked from a search: the list keeps it, so its card names it. */
    const keepSource = (one: SourceTableDoc): void => {
        const held = sourcesRef.current;
        if (held.key !== tablesKey || !held.tables) return;
        const read: SourcesRead = Object.assign({}, held, { tables: withPicked(held.tables, one) });
        sourcesRef.current = read;
        if (alive.current) setSources(read);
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
        sources: sources.key === tablesKey ? sources : NO_SOURCES,
        readSources: readSources,
        readLevel: readLevel,
        keepSource: keepSource,
    };
}

/**
 * One time of the usual hours or the break: a plain Dropdown of half-hours (Matt 2026-11-23: "are we overbuilding this
 * simple drop down a bit hey?"). Only valid times are listed (AGENTS.md section 0.2); when the list leaves some out, one
 * quiet line under its row says why, which the list names as its description (`noteId`). Its keyboard is Fluent's own: the arrows, and typing the first
 * characters of a time to go to it.
 */
function TimePick(props: { label: string; info: string; marker: string; value: string; options: TimeOption[]; noteId?: string; invalid: boolean; onPick: (time: string) => void; styles: Styles }) {
    const s = props.styles;
    const uid = useId('time');
    // Each time in the page's clock (clockText).
    const shown = (value: string): string => (value ? clockText(value, L) : '');
    const listed = listedTimes(props.options);
    const described = timesLeftOut(props.options) && props.noteId ? props.noteId : undefined;
    return (
        <div className={s.avTime} data-time={props.marker}>
            <Explain text={props.info} marker={'av-' + props.marker} label={{ id: uid }} styles={s}>{props.label}</Explain>
            <Dropdown
                className={s.avTimeBox}
                aria-labelledby={uid}
                aria-describedby={described}
                aria-invalid={props.invalid || undefined}
                positioning={BELOW}
                listbox={LIST}
                value={shown(props.value)}
                selectedOptions={props.value ? [props.value] : []}
                onOptionSelect={(event, data) => {
                    if (data.optionValue && data.optionValue !== props.value) props.onPick(data.optionValue);
                }}
                data-focus={'av-' + props.marker}
            >
                {listed.map((option) => (
                    <Option key={option.value} value={option.value} text={shown(option.value)} data-time-option={option.value}>
                        {shown(option.value)}
                    </Option>
                ))}
            </Dropdown>
        </div>
    );
}

/**
 * One hours value of a floating break: a plain Dropdown of half-hour steps, "3 h", as TimePick is for times. Only valid
 * values are listed (AGENTS.md section 0.2); when the list leaves some out, the line under the break's fields says why,
 * which the list names as its description (`noteId`).
 */
function HoursPick(props: { label: string; info: string; marker: string; value: number | undefined; options: HoursOption[]; noteId?: string; invalid: boolean; onPick: (hours: number) => void; styles: Styles }) {
    const s = props.styles;
    const uid = useId('hours');
    const listed = listedTimes(props.options);
    const described = timesLeftOut(props.options) && props.noteId ? props.noteId : undefined;
    const picked = typeof props.value === 'number' ? String(props.value) : '';
    return (
        <div className={s.avTime} data-hours-pick={props.marker}>
            <Explain text={props.info} marker={'av-' + props.marker} label={{ id: uid }} styles={s}>{props.label}</Explain>
            <Dropdown
                className={s.avTimeBox}
                aria-labelledby={uid}
                aria-describedby={described}
                aria-invalid={props.invalid || undefined}
                aria-required
                positioning={BELOW}
                listbox={LIST}
                value={typeof props.value === 'number' ? breakHoursText(props.value, L) : ''}
                selectedOptions={picked ? [picked] : []}
                onOptionSelect={(event, data) => {
                    if (data.optionValue && data.optionValue !== picked) props.onPick(Number(data.optionValue));
                }}
                data-focus={'av-' + props.marker}
            >
                {listed.map((option) => (
                    <Option key={option.value} value={String(option.value)} text={breakHoursText(option.value, L)} data-hours-option={String(option.value)}>
                        {breakHoursText(option.value, L)}
                    </Option>
                ))}
            </Dropdown>
        </div>
    );
}

/** A level of the related table picker as the picker holds it: its read, the pages of its lists so far, and the page on its way. */
type LevelRead = { state: ReadState; tables: SourceTablesDoc | null; failure: Failure | null; paging: { group: 'owned' | 'every'; state: 'loading' | 'failed'; failure: Failure | null } | null };

/**
 * The related table of a source, picked in the one picker's look (setup-pages.md section 5.1): a box that shows the pick,
 * and a popup with a search, the path so far, and one level at a time: the tables whose rows belong to the level's
 * record, its related records to step into (two lookups from the resource at most), and on the resource's own level the
 * tables linked to no resource. A table that cannot be a source is listed disabled with the server's reason; the lists are
 * the server's. Each level is read when it opens, and nothing deeper (a real environment's user has thousands of related
 * tables: chronasplitproof 2026-11-24, 3,368): its lists come a page at a time, the next page asked for as the end comes
 * near, and a search goes to the server once the typing rests, over all of the level.
 */
function SourceTablePicker(props: { marker: string; label: string; rows: RowsDoc | undefined; read: SourcesRead; onRead: (again?: boolean) => void; readLevel: (at: string[], text: string, continuation?: string) => Promise<SourcesFound>; onKeep: (table: SourceTableDoc) => void; invalid: boolean; missing?: boolean; names: Names; onPick: (rows: RowsDoc) => void; styles: Styles }) {
    const s = props.styles;
    const reveal = useReveal();
    const invalid = props.invalid && !(props.missing && reveal.quiet(props.marker));
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [trail, setTrail] = useState<SourceStepDoc[]>([]);
    const [levels, setLevels] = useState<Record<string, LevelRead>>({});
    const [list, setList] = useState<HTMLDivElement | null>(null);
    const search = useRef<HTMLInputElement | null>(null);
    const box = useRef<HTMLButtonElement | null>(null);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    const read = props.read;
    const tables = read.tables;
    useEffect(() => {
        if (open) props.onRead();
        if (open && search.current) search.current.focus();
    }, [open, trail.length]);
    // The resource's own level is the page's read, with the picked tables: a new read starts its pages again.
    useEffect(() => setLevels({}), [tables]);
    const typed = query.trim();
    const at = trail.map((step) => step.lookup);
    const key = at.join('>') + '|' + typed;
    const first: LevelRead = { state: read.state, tables: tables, failure: read.failure, paging: null };
    const level: LevelRead | undefined = levels[key] || (key === '|' ? first : undefined);
    const put = (at: string, change: (before: LevelRead | undefined) => LevelRead): void => {
        if (!alive.current) return;
        setLevels((before) => {
            const next = Object.assign({}, before);
            next[at] = change(before[at] || (at === '|' ? first : undefined));
            return next;
        });
    };
    const load = (at: string, way: string[], text: string): void => {
        put(at, () => ({ state: 'loading', tables: null, failure: null, paging: null }));
        void props.readLevel(way, text).then((answer) => put(at, () => (answer.ok ? { state: 'done', tables: answer.tables, failure: null, paging: null } : { state: 'failed', tables: null, failure: answer.failure, paging: null })));
    };
    useEffect(() => {
        if (!open || key === '|' || levels[key]) return undefined;
        // A step reads its level at once; a search once the typing rests.
        const timer = setTimeout(() => load(key, at, typed), typed ? 300 : 0);
        return () => clearTimeout(timer);
    }, [open, key]);
    /** The next page of one list of the level shown; one page at a time. */
    const more = (group: 'owned' | 'every'): void => {
        const held = level;
        const next = held && held.tables ? (group === 'owned' ? held.tables.ownedNext : held.tables.everyResourceNext) : undefined;
        if (!held || !next || (held.paging && held.paging.state === 'loading')) return;
        const mine = key;
        put(mine, (before) => Object.assign({}, before || held, { paging: { group: group, state: 'loading', failure: null } }));
        void props.readLevel(at, typed, next).then((answer) =>
            put(mine, (before) => {
                const was = before || held;
                return answer.ok && was.tables ? Object.assign({}, was, { tables: withSourcesPage(was.tables, group, answer.tables), paging: null }) : Object.assign({}, was, { paging: { group: group, state: 'failed', failure: answer.ok ? null : answer.failure } });
            }),
        );
    };
    const picked = sourceTableOf(tables, props.rows);
    const close = (): void => {
        setOpen(false);
        setQuery('');
        if (box.current) box.current.focus();
    };
    const step = (to: SourceStepDoc[]): void => {
        setTrail(to);
        setQuery('');
        if (search.current) search.current.focus();
    };
    const inSentence = (text: string): string => (KEEP_CASE ? text : text.toLowerCase());
    const here = trail.length > 0 ? inSentence(trail[trail.length - 1].tableName) : props.names.resource;
    const words = { resource: props.names.resource, table: here };
    const shownTables = level && level.state === 'done' ? level.tables : null;
    const paging = level ? level.paging : null;
    const option = (key: string, one: SourceTableDoc, index: number, sub: string) => {
        const reason = sourceRefusal(one, L);
        const isPicked = !!props.rows && canonical(props.rows) === canonical(one.rows);
        return (
            <MenuItem
                key={key + index}
                className={s.pickItem}
                icon={{
                    className: s.pickLead,
                    children: [<span key="check" className={s.pickCheck} data-pick-check="">{isPicked ? <Checkmark16Regular /> : null}</span>, <span key="type" className={s.pickType}><Table16Regular /></span>],
                }}
                disabled={!!reason}
                onClick={() => {
                    if (reason) return;
                    close();
                    props.onKeep(one);
                    props.onPick(one.rows);
                }}
                aria-current={isPicked || undefined}
                data-pick={(one.rows.everyResource ? '*' : (one.rows.lookups || []).join('>')) + '|' + one.rows.table + (one.rows.lookup ? '.' + one.rows.lookup : '')}
                data-picked={isPicked ? 'true' : undefined}
            >
                <span className={s.option}>
                    <span>{trail.length > 0 && !typed ? sourceTableText(Object.assign({}, one, { lookupNames: [] }), L) : sourceTableText(one, L)}</span>
                    {sub && !reason ? <span className={s.optionNote}>{sub}</span> : null}
                    {reason ? <span className={s.optionNote} data-option-reason="">{reason}</span> : null}
                </span>
            </MenuItem>
        );
    };
    const group = (key: 'rows' | 'every', heading: string, rows: SourceTableDoc[], next: string | undefined, none: string, sub: string) => (
        <MenuGroup key={key} data-pick-group={key}>
            <MenuGroupHeader className={s.pickHeading}>{heading}</MenuGroupHeader>
            {rows.length === 0 && !next ? <div className={s.listNote} role="note" data-group-reason="">{none}</div> : null}
            {rows.map((one, index) => option(key, one, index, sub))}
            {next ? <PageEnd list={list} rows={rows.length} paging={paging && paging.group === (key === 'rows' ? 'owned' : 'every') ? paging : null} onNear={() => more(key === 'rows' ? 'owned' : 'every')} styles={s} /> : null}
        </MenuGroup>
    );
    const owned = shownTables ? shownTables.owned : [];
    const every = shownTables ? shownTables.everyResource : [];
    const steps = shownTables ? shownTables.steps || [] : [];
    // On the resource's level the tables linked to no resource are read apart, once that list comes into view: until then it is unread, not empty.
    const everyNext = trail.length === 0 && shownTables ? shownTables.everyResourceNext : undefined;
    const title = picked ? sourceTableText(picked, L) : '';
    const shown = title ? (
        <span className={s.pathText}><span className={s.pathColumn}>{title}</span></span>
    ) : props.rows && props.rows.table ? (
        // A picked table the list does not name: while the list is read the box waits; then its own name shows, and the check says what is wrong with it.
        read.state === 'failed' || read.state === 'done' ? <span className={s.pathText}>{props.rows.table}</span> : <Spinner size="extra-tiny" label={L.readingTableList} labelPosition="after" />
    ) : (
        <span className={s.holder}>{L.avPickTable}</span>
    );
    const failText = (failure: Failure): string => (failure.kind === 'fault' ? failure.sentence : failure.kind === 'denied' ? L.tablesDenied : L.tablesUnread);
    const crumbs = [props.names.resource].concat(trail.map((one) => one.displayName));
    // Every list of the level, in its order: the rows that belong to its record, its related records, and on the resource's level the tables linked to no resource.
    const drawn: React.ReactNode[] = [];
    if (!typed || owned.length > 0) drawn.push(group('rows', fill(L.rowsOf, words), owned, shownTables ? shownTables.ownedNext : undefined, L.avOwnedNone, ''));
    if (steps.length > 0) {
        drawn.push(
            <MenuGroup key="related" data-pick-group="related">
                <MenuGroupHeader className={s.pickHeading}>{L.relatedRecords}</MenuGroupHeader>
                {steps.map((one) => (
                    <MenuItem key={one.lookup} className={s.pickItem} icon={{ className: s.pickLead, children: [<span key="check" className={s.pickCheck} data-pick-check="" />, <span key="type" className={s.pickType}><Link16Regular /></span>] }} secondaryContent={<ChevronRight16Regular aria-hidden="true" />} onClick={() => step(trail.concat([one]))} data-pick={'s:' + at.concat(one.lookup).join('>')} data-pick-kind="step">
                        <span className={s.option}>
                            <span>
                                {one.displayName}
                                {one.tableName && one.tableName !== one.displayName ? <span className={s.pickSoft}>{' ' + one.tableName}</span> : null}
                            </span>
                        </span>
                    </MenuItem>
                ))}
            </MenuGroup>,
        );
    }
    if (trail.length === 0 && (!typed || every.length > 0 || !!everyNext)) drawn.push(group('every', fill(L.avEveryGroup, words), every, shownTables ? shownTables.everyResourceNext : undefined, fill(L.avEveryNone, words), fill(L.avEverySub, words)));
    return (
        <div className={s.pickWrap} data-picker={props.marker} data-reveal={props.marker}>
            <Popover
                open={open}
                trapFocus
                positioning={{ position: 'below', align: 'start', fallbackPositions: ['above-start'] }}
                onOpenChange={(event, data) => {
                    setOpen(data.open);
                    setQuery('');
                    // Opened and closed with no pick: the field was touched.
                    if (!data.open) reveal.touch(props.marker);
                    // It opens on the level of its current pick when that is the resource's own; deeper levels are read when stepped into.
                    if (data.open) setTrail([]);
                }}
            >
                <PopoverTrigger disableButtonEnhancement>
                    <Button ref={box} className={mergeClasses(s.pickBox, invalid && s.pickInvalid)} appearance="outline" icon={<ChevronDown16Regular />} iconPosition="after" aria-haspopup="dialog" aria-label={props.label + (title ? ': ' + title : '')} aria-invalid={invalid || undefined} title={title || undefined} data-focus={'f-' + props.marker} data-pick-box="">
                        <span className={s.pickShown}>{shown}</span>
                    </Button>
                </PopoverTrigger>
                <PopoverSurface className={s.pickSurface} aria-label={props.label} data-pick-popup={props.marker} onKeyDown={(event) => {
                    // Backspace in an empty search steps back, as in the column picker.
                    if (event.key === 'Backspace' && event.target === search.current && !query && trail.length > 0) {
                        event.preventDefault();
                        step(trail.slice(0, -1));
                    }
                }}>
                    <SearchInput ref={search} className={s.pickSearch} value={query} onValue={setQuery} clearLabel={L.clearSearch} placeholder={L.avSearchTables} aria-label={L.avSearchTables} autoComplete="off" data-pick-search="" />
                    {trail.length > 0 ? (
                        <Breadcrumb className={s.crumbs} size="small" aria-label={L.whereYouAre} data-pick-crumbs="">
                            {crumbs.map((crumb, index) => [
                                index > 0 ? <BreadcrumbDivider key={'d' + index} /> : null,
                                <BreadcrumbItem key={'c' + index}>
                                    {index === crumbs.length - 1 ? (
                                        <BreadcrumbButton current data-crumb={index}>{crumb}</BreadcrumbButton>
                                    ) : (
                                        <BreadcrumbButton onClick={() => step(trail.slice(0, index))} aria-label={fill(L.backTo, { label: crumb })} data-crumb={index}>{crumb}</BreadcrumbButton>
                                    )}
                                </BreadcrumbItem>,
                            ])}
                        </Breadcrumb>
                    ) : null}
                    <div className={s.pickList} ref={setList}>
                        {level && level.state === 'failed' && level.failure ? (
                            <ReadFail text={failText(level.failure)} onAgain={() => (key === '|' ? props.onRead(true) : load(key, at, typed))} styles={s} />
                        ) : !shownTables ? (
                            <ReadWait text={typed ? L.sampleSearching : L.readingTableList} styles={s} />
                        ) : typed && owned.length + every.length + steps.length === 0 && !everyNext ? (
                            <div className={s.listNote} role="note" data-pick-none="">{fill(L.nothingMatches, { text: typed })}</div>
                        ) : (
                            <MenuList>{drawn.map((one, index) => (index > 0 ? [<MenuDivider key={'line' + index} />, one] : one))}</MenuList>
                        )}
                    </div>
                </PopoverSurface>
            </Popover>
        </div>
    );
}

/** One line under a picked related table: whose rows they are (setup-pages.md section 5.1). */
function tableLine(table: SourceTableDoc, resource: string): string {
    const words = { table: table.displayName, resource: resource, lookup: table.lookupName || '', path: table.lookupNames.join(' › ') };
    if (table.rows.everyResource) return fill(L.avLineEvery, words);
    if (table.lookupNames.length > 0) return fill(L.avLineSame, words);
    return table.twice && table.lookupName ? fill(L.avLineThrough, words) : fill(L.avLineOne, words);
}

export type AvailabilityProps = {
    config: Config;
    names: Names;
    /** What Starts, Ends and the column that decides take, as the mode says it. */
    support: { starts: FieldInfo; ends: FieldInfo; deciderColumnTypes: string[] } | null;
    hold: AvailabilityHold;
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
    /** Goes to a section of the resources' step (the Which filter or the Fields that block the check). */
    onSection: (section: 'which' | 'fields') => void;
    /** Goes to a row of the resources' Fields table and focuses it. */
    onField: (field: string) => void;
    /** The source a link goes to, until the section has opened on it. */
    target: AvailabilityTarget | null;
    onTarget: () => void;
    flash: string;
    styles: Styles;
};

export function AvailabilitySection(props: AvailabilityProps) {
    const s = props.styles;
    // A required value that is simply still empty keeps its sentence and its error state back until it is touched, or the builder tries to go on (setupShell, useReveal).
    const reveal = useReveal();
    const config = props.config;
    const names = props.names;
    const hold = props.hold;
    const check = hold.check;
    const uid = useId('av');
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    const key = availabilityKey(config);
    const table = config.resourceTable || '';
    const hours = hoursOf(config);
    const sources = sourcesOf(config);
    // The answer for the draft as it stands; while a change waits for its answer the last one stays drawn, veiled.
    const fresh = check.key === key && check.state === 'done';
    const waiting = check.state === 'loading' || (check.state === 'idle' && !check.answer) || check.key !== key;
    const failed = check.key === key && check.state === 'failed';
    const answer = fresh ? check.answer : null;
    const drawn = failed ? null : check.answer;
    const passDone = fresh && check.pass === 'done';
    const problems = answer ? answer.problems : [];
    const state = availabilityState(check, key);
    const sample = drawn ? drawn.sample : null;
    const sampleName = sample && sample.record ? sample.record.name || L.noName : '';
    const words = { resource: names.resource, resources: names.resources, Resources: names.resourcesTab || names.resources };
    const [open, setOpen] = useState<number>(() => (props.target ? props.target.source : sources.map((one) => !one.rows || !one.starts || !one.ends || !one.means).indexOf(true)));
    const [dialog, setDialog] = useState<{ index: number; key: string } | null>(null);
    const [refusedAt, setRefusedAt] = useState<{ field: string; key: string }>({ field: '', key: '' });
    const focusNext = useRef('');
    const root = useRef<HTMLDivElement | null>(null);
    // The section's own width: at 520 pixels or less the break's switch takes its own line.
    const [narrow, setNarrow] = useState(false);
    // The break of the kind not picked, as the builder last left it on this visit: the choice hands it back (setBreakKind).
    const keptBreak = useRef<Record<string, BreakDoc>>({});
    const [lengthRefused, setLengthRefused] = useState(false);
    // Right after a pick that moved another field: which field Chrona moved and to what, until the next change there.
    const [breakMoved, setBreakMoved] = useState('');
    const [hoursMoved, setHoursMoved] = useState('');
    useEffect(() => {
        const node = root.current;
        if (!node) return undefined;
        const measure = (): void => setNarrow(node.clientWidth <= NARROW_WIDTH);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(node);
        return () => watch.disconnect();
    }, []);

    // The section's first opening on a draft that states no usual hours: the starting hours go into the draft, so it says what the switch shows.
    const stated = hoursStated(config);
    useEffect(() => {
        if (!stated) props.edit((draft) => startHours(draft));
    }, [stated]);
    // The tables a source can read name each card's table: read once the section shows a source.
    useEffect(() => {
        if (sources.length > 0) hold.readSources();
    }, [sources.length > 0, table, config.workTable]);
    // A link that goes to a source: its card opens; "Add a match" adds the value to its matches, with its meaning still to pick.
    const target = props.target;
    useEffect(() => {
        if (!target) return;
        if (target.source >= 0 && target.source < sources.length) {
            setOpen(target.source);
            if (target.match) addMatch(target.source, target.match);
            else focusNext.current = 'av-source-' + target.source;
        } else if (target.focus) focusNext.current = target.focus;
        props.onTarget();
    }, [target]);
    /** "Add a match": the source opens with one more match for the value that has none, its meaning still to pick, and the focus goes to it. */
    const addMatch = (index: number, unmatched: FixedDoc): void => {
        const next = withDeciderMatch(sources[index], unmatched);
        props.edit((draft) => setDeciderMatches(draft, index, next.matches, (sourcesOf(draft)[index].decides || {}).anyOther));
        setOpen(index);
        focusNext.current = 'av-' + index + '-to-' + next.row;
    };
    // The control a change leaves the focus on, once it is drawn.
    useEffect(() => {
        if (!focusNext.current || !root.current) return;
        const found = (root.current.querySelector('[data-focus="' + focusNext.current + '"] input, [data-focus="' + focusNext.current + '"] button') || root.current.querySelector('[data-focus="' + focusNext.current + '"]')) as HTMLElement | null;
        if (!found) return;
        focusNext.current = '';
        setTimeout(() => {
            if (found.scrollIntoView) found.scrollIntoView({ block: 'center' });
            found.focus();
        }, 0);
    });

    const at = (place: string): Problem[] => problems.filter((problem) => problem.place === place);
    const says = (problem: Problem, label?: string): string => availabilityProblemText(problem, label || '', words.resources, L);
    const deniedSays = (failure: Failure): string => deniedText(failure, config.resourceTable || '', config.workTable || '', names, L);
    const failText = (failure: Failure, down: string): string => (failure.kind === 'denied' ? deniedSays(failure) : failure.kind === 'down' ? down : failure.sentence);

    // ------------------------------------------------------------ usual working hours
    const hoursOn = !!hours && hours.on === true;
    /** Start or End as picked: the other time moves when it contradicts the pick, and the line under them says so. */
    const pickHoursTime = (part: string, time: string): void => {
        setHoursMoved(hoursMovedText(seekHoursTime(hours, part, time).moved, L));
        props.edit((draft) => { setHoursTime(draft, part, time); });
    };
    const held = breakOf(config);
    const days = (hours && hours.days) || [];
    const shortDays = dayNames(locale);
    const hoursProblems = problems.filter((problem) => problem.place === PLACE_HOURS || problem.place.indexOf(PLACE_HOURS + '/') === 0);
    const wrongAt = (part: string): boolean => hoursProblems.filter((problem) => problem.place === PLACE_HOURS + '/' + part).length > 0;
    // The break (brief S21, "Defining a break"): a choice Fixed or Flexible under its switch, and the fields of the choice.
    // What is wrong shows at once, by the page's own rules for these fields (breakProblems), and the server's check says
    // the same of every draft; a problem only the server finds (a time off the half-hour) shows once it answers.
    const flexible = breakFlexible(held);
    const atBreak = (problem: Problem): boolean => problem.place === PLACE_BREAK || problem.place.indexOf(PLACE_BREAK + '/') === 0;
    const breakLive = breakProblems(config);
    // The page's own rule decides the codes it holds, so an answer from before the last edit cannot say them again;
    // the server's other problems of the break (a time off the half-hour) show as it answers.
    const breakSays = breakLive.concat(problems.filter((problem) => atBreak(problem) && BREAK_LIVE_CODES.indexOf(problem.code) < 0));
    // A break outside the hours is wrong at its times; a fixed break that only ends after them (the problem says the most
    // that fits) is wrong at its length, since its start was right when it was picked.
    const outsideAt = (problem: Problem, part: string): boolean => (parameterOf(problem.parameters, 'most') ? part === 'minutes' : part !== 'minutes');
    const breakWrongAt = (part: string): boolean => breakSays.filter((problem) => breakPart(problem.place) === part || (problem.place === PLACE_BREAK && outsideAt(problem, part))).length > 0;
    const lengthText = breakLengthText(held);
    const lengthSaid = breakSays.filter((problem) => breakPart(problem.place) === 'minutes').length > 0;
    // Fixed: Break starts never puts the end, its start plus its length, after the hours: such a time is disabled, with why.
    // With usual hours off, a fixed break is a clock time of any shift: any start whose break ends by midnight.
    const fixedStarts = fixedBreakStartTimes(hoursOn && hours ? hours.start : undefined, hoursOn && hours ? hours.end : undefined, held ? held.minutes : undefined);
    const lineText = breakSays.length === 0 ? breakLine(held, L) : '';
    // Flexible: hours into each shift. Each list offers its whole range; a pick that conflicts with another field moves
    // that field to the nearest value that holds, and the line under the fields says what moved (seekBreakHours).
    const earliest = breakEarliestHours(held ? held.earliestHours : undefined);
    const latest = breakLatestEndHours();
    const shortest = breakMinShiftHours();
    const pickHours = (part: string, value: number): void => {
        if (!held) return;
        setBreakMoved(breakMovedText(seekBreakHours(held, part, value).moved, L));
        props.edit((draft) => { setBreakHours(draft, part, value); });
    };
    // Whether a list of the break leaves values out: one line under the break's fields says why. Only a fixed break's start does.
    const breakShort = !!held && !breakFlexible(held) && timesLeftOut(fixedStarts);
    /** The choice: the kind left keeps its values for this visit of the section, and gets them back when it is picked again. */
    const pickKind = (kind: string): void => {
        if (!held || held.kind === kind) return;
        if (held.kind) keptBreak.current[held.kind] = held;
        const kept = keptBreak.current[kind] || null;
        setLengthRefused(false);
        setBreakMoved('');
        props.edit((draft) => setBreakKind(draft, kind, kept));
    };
    // Break length: the same box for both kinds; its info says what bounds it in each.
    const lengthField = held ? (
        <div className={s.avTime} data-break-length="">
            <Explain text={flexible ? L.avBreakLengthInfo : L.avBreakFixedLengthInfo} marker="av-break-length" label={{ id: uid + '-length' }} styles={s}>{L.avBreakLength}</Explain>
            <Input
                className={s.avTimeBox}
                input={{ className: s.avTimeInput }}
                inputMode="numeric"
                autoComplete="off"
                aria-labelledby={uid + '-length'}
                aria-describedby={flexible ? undefined : uid + '-ends'}
                aria-required
                aria-invalid={lengthSaid || lengthRefused || breakWrongAt('minutes') || undefined}
                contentAfter={<span className={s.avBreakUnit}>{L.avBreakLengthUnit}</span>}
                value={lengthText}
                onChange={(event, data) => {
                    const typed = typedBreakLength(data.value, lengthText);
                    setLengthRefused(typed.refused);
                    if (typed.digits === lengthText) return;
                    hold.typing();
                    setBreakMoved('');
                    props.edit((draft) => setBreakMinutes(draft, typed.digits));
                }}
                onBlur={() => afterRelease(() => setLengthRefused(false))}
                data-focus="av-break-minutes"
            />
        </div>
    ) : null;
    const breakPane = held ? (
        <div className={s.avBreakSet} data-break={flexible ? BREAK_FLOATING : held.kind === BREAK_FIXED ? BREAK_FIXED : ''}>
            <div className={s.avBreakKind}>
                <Explain text={L.avBreakTypeInfo} marker="av-break-type" label={{ id: uid + '-kind' }} styles={s}>{L.avBreakType}</Explain>
                <RadioGroup className={mergeClasses(s.avBreakRadios, held.kind === BREAK_FIXED || flexible ? undefined : s.modeUnset)} layout="horizontal" aria-labelledby={uid + '-kind'} value={flexible ? BREAK_FLOATING : held.kind === BREAK_FIXED ? BREAK_FIXED : ''} onChange={(event, data) => pickKind(data.value)} data-break-kind="">
                    <Radio value={BREAK_FIXED} label={<span className={s.radioLabel}>{L.avBreakFixed}</span>} />
                    <Radio value={BREAK_FLOATING} label={<span className={s.radioLabel}>{L.avBreakFlexible}</span>} />
                </RadioGroup>
            </div>
            {flexible ? (
                <div className={s.avBreakPair} data-break-pair="">
                    {lengthField}
                    <HoursPick label={L.avBreakEarliest} info={L.avBreakEarliestInfo} marker="break-earliestHours" value={held.earliestHours} options={earliest} invalid={breakWrongAt('earliestHours')} onPick={(value) => pickHours('earliestHours', value)} styles={s} />
                    <HoursPick label={L.avBreakLatest} info={L.avBreakLatestInfo} marker="break-latestEndHours" value={held.latestEndHours} options={latest} invalid={breakWrongAt('latestEndHours')} onPick={(value) => pickHours('latestEndHours', value)} styles={s} />
                    <HoursPick label={L.avBreakMinShift} info={L.avBreakMinShiftInfo} marker="break-minShiftHours" value={held.minShiftHours} options={shortest} invalid={breakWrongAt('minShiftHours')} onPick={(value) => pickHours('minShiftHours', value)} styles={s} />
                </div>
            ) : (
                <div className={s.avBreakPair} data-break-pair="">
                    <TimePick label={L.avBreakStart} info={L.avBreakStartInfo} marker="break-start" value={held.start || ''} options={fixedStarts} noteId={uid + '-break-note'} invalid={breakWrongAt('start')} onPick={(time) => props.edit((draft) => setBreakTime(draft, time))} styles={s} />
                    {lengthField}
                    {/* The end is worked out, never picked: the start plus the length, in the page's clock. */}
                    <span className={s.avBreakEnds} id={uid + '-ends'} aria-live="polite" data-break-ends="">{fixedBreakEndText(held, L)}</span>
                </div>
            )}
            {breakShort ? <span className={s.avTimeNote} id={uid + '-break-note'} data-time-note="break">{L.avBreakLeftOut}</span> : null}
            {breakSays.length > 0 || lengthRefused ? (
                <div className={s.avBreakSays}>
                    {breakSays.map((problem) => (
                        <Under key={problem.code + problem.place} tone="bad" text={says(problem)} marker={'hours-' + problem.code} styles={s} />
                    ))}
                    {/* A key the box refuses says what the box takes, until the next key it takes or until it loses the focus. */}
                    {lengthRefused && !lengthSaid ? <Under tone="bad" text={L.avpBreakLengthNotWhole} marker="break-length-refused" styles={s} /> : null}
                </div>
            ) : lineText ? (
                <span className={s.caption} data-break-line="">{lineText}</span>
            ) : null}
            {/* Right after a pick that moved another field: which one and to what, said once to a screen reader. */}
            {flexible && breakMoved ? <span className={s.caption} role="status" data-break-moved="">{breakMoved}</span> : null}
        </div>
    ) : null;
    const hoursPane = (
        <div className={s.avBlock} data-hours={!hours || typeof hours.on !== 'boolean' ? 'unstated' : hoursOn ? 'on' : 'off'} data-reveal="av-hours">
            <h4 className={s.subtitle}>{L.avHoursTitle}</h4>
            <div className={mergeClasses(s.switchRow, props.flash === 'av-hours' && s.flash)}>
                <Switch checked={hoursOn} label={<span className={s.radioLabel}>{fill(L.avHoursSwitch, words)}</span>} onChange={(event, data) => props.edit((draft) => setHoursOn(draft, data.checked))} data-focus="av-hours" data-hours-switch="" />
                <span className={s.switchInfo}><Info label={L.avHoursTitle} text={fill(L.avHoursInfo, words)} marker="av-hours" styles={s} /></span>
            </div>
            {hoursOn ? (
                <div className={s.avBox} data-hours-box="">
                    <div className={s.avDaysRow}>
                        <span className={s.avDaysLabel}><Explain text={fill(L.avDaysInfo, words)} marker="av-days" label={{ id: uid + '-days' }} styles={s}>{L.avDays}</Explain></span>
                        <div className={mergeClasses(s.avDays, wrongAt('days') && s.avDaysWrong)} role="group" aria-labelledby={uid + '-days'} data-days="">
                            {WEEKDAYS.map((day, index) => (
                                <Checkbox key={day} label={<span className={s.radioLabel}>{shortDays[index]}</span>} checked={days.indexOf(day) >= 0} onChange={(event, data) => props.edit((draft) => setHoursDay(draft, day, data.checked === true))} data-day={day} />
                            ))}
                        </div>
                    </div>
                    <div className={s.avHours}>
                        <TimePick label={L.avStart} info={L.avStartInfo} marker="start" value={(hours && hours.start) || ''} options={startTimes()} invalid={((!hours || !hours.start) && !reveal.quiet('av-hours')) || wrongAt('start')} onPick={(time) => pickHoursTime('start', time)} styles={s} />
                        <TimePick label={L.avEnd} info={L.avEndInfo} marker="end" value={(hours && hours.end) || ''} options={endTimes()} invalid={!hours || !hours.end || wrongAt('end') || (!!hours.start && hours.end <= hours.start)} onPick={(time) => pickHoursTime('end', time)} styles={s} />
                        {hoursMoved ? <span className={s.avTimeNote} role="status" data-hours-moved="">{hoursMoved}</span> : null}
                    </div>
                    {withoutMissing(hoursProblems, reveal.quiet('av-hours')).map((problem) => (
                        <Under key={problem.code + problem.place} tone="bad" text={says(problem)} marker={'hours-' + problem.code} styles={s} />
                    ))}
                </div>
            ) : hours && hours.on === false ? (
                <span className={s.caption} data-hours-off="">{fill(L.avHoursOff, words)}</span>
            ) : null}
            {!hoursOn ? withoutMissing(hoursProblems.concat(at(PLACE_SOURCES)), reveal.quiet('av-hours')).map((problem) => <Under key={problem.code} tone="bad" text={says(problem)} marker={'hours-' + problem.code} styles={s} />) : null}
        </div>
    );
    // The break: a block of its own that applies to every shift, from usual hours or from the tables, with usual hours on
    // or off (the lead's call, 2026-11-23).
    const breaksPane = (
        <div className={s.avBlock} data-breaks={held ? 'on' : 'off'}>
            <h4 className={s.subtitle}>{L.avBreaksTitle}</h4>
            <div className={s.switchRow}>
                <Switch
                    checked={!!held}
                    label={<span className={s.radioLabel}>{fill(L.avBreakSwitch, words)}</span>}
                    onChange={(event, data) => {
                        // A break turned off is not kept: turned on again it is a fixed break of 30 minutes from 12:00.
                        keptBreak.current = {};
                        setLengthRefused(false);
                        props.edit((draft) => setBreakOn(draft, data.checked));
                    }}
                    data-break-switch=""
                />
                <span className={s.switchInfo}><Info label={L.avBreakLabel} text={L.avBreakInfo} marker="av-break" styles={s} /></span>
            </div>
            {held ? <div className={s.avBox} data-break-box="">{breakPane}</div> : null}
        </div>
    );

    // ------------------------------------------------------------ one source
    const support = props.support;
    const listed = hold.sources.tables;
    const removeAt = (index: number, finished: boolean, name: string): void => {
        const was = sources[index];
        props.edit((draft) => removeSource(draft, index));
        setOpen(-1);
        focusNext.current = 'av-add';
        // Removing a finished source can be undone from its toast.
        if (finished) {
            props.onToast(fill(L.avRemoved, { name: name }), () => {
                props.edit((draft) => restoreSource(draft, index, was));
                props.onToast(fill(L.avRestored, { name: name }), null);
            });
        }
    };
    /** Starts or Ends of an open source: a value with the picker, a fixed date and time, the Modifiers button and the value shown. */
    const valueUnit = (index: number, source: SourceDoc, which: 'starts' | 'ends', sourceTable: string, mine: Problem[]) => {
        if (!support) return null;
        const info = which === 'starts' ? support.starts : support.ends;
        const label = which === 'starts' ? L.avStarts : L.avEnds;
        const otherLabel = which === 'starts' ? L.avEnds : L.avStarts;
        const place = sourcePlace(index) + '/' + which;
        const marker = 'av-' + index + '-' + which;
        const value = sourceValue(source, which);
        const other = sourceValue(source, which === 'starts' ? 'ends' : 'starts');
        const own = fieldProblems(mine, place);
        const atFixed = own.filter((problem) => problem.place.indexOf(place + '/fixed') === 0);
        const atEnd = own.filter((problem) => problem.code === 'end_date_not_stated');
        const rest = own.filter((problem) => atFixed.indexOf(problem) < 0 && atEnd.indexOf(problem) < 0 && problem.code !== 'field_not_set');
        const fit: Fit = { field: which, accepts: info.accepts, columnTypes: info.columnTypes, written: false, resourceTable: table, taken: '', takenBy: '' };
        if (other && other.path) fit.not = { path: other.path, reason: fill(L.avUsedFor, { field: otherLabel }) };
        const of: PickerOf = { optional: false, noneSub: '', fixed: info.fixedValue, fieldLabel: label, value: value, keepCase: KEEP_CASE };
        const unset = !value;
        const labels = value && value.path ? pathLabels(sourceTable, value.path, props.tables) : null;
        const deleted = !!labels && labels.known && labels.deleted;
        const modifiers = value && value.modifiers ? value.modifiers.length : 0;
        const modsWrong = rest.filter((problem) => problem.place.indexOf(place + '/modifiers') === 0 || problem.code === 'wrong_type').length > 0;
        const hasMods = info.modifiers && !!value && !!value.path && !deleted;
        const fixedNow = value && value.fixed ? value.fixed : null;
        const fixedSays = !fixedNow ? '' : refusedAt.field === marker && refusedAt.key ? L[refusedAt.key] : fixedText(fixedNow) === '' ? (reveal.quiet(marker + '-fixed') ? '' : L.enterFixed) : fresh && atFixed.length > 0 ? fieldProblemText(atFixed[0], label, L) : '';
        const fixedWrong = !!fixedNow && (fixedText(fixedNow) === '' || (fresh && atFixed.length > 0));
        const need = unset ? (reveal.quiet(marker) ? '' : which === 'starts' ? L.avpStartsNotSet : L.avpEndsNotSet) : rest.length > 0 ? says(rest[0], label) : '';
        // "Is the end date included?": asked where Ends gives a date with no time, as the server says.
        const ends = drawn && drawn.sources[index] ? drawn.sources[index].endsType : undefined;
        const asksEnd = which === 'ends' && !!value && !!value.path && (atEnd.length > 0 || typeof value.endDateIncluded === 'boolean' || ends === 'date');
        const shown = drawn && drawn.sample ? drawn.sample.values.filter((one) => one.place === place)[0] : undefined;
        const warnings = fresh && answer && value && value.path && own.length === 0 ? answer.warnings.filter((warning) => warning.place === place) : [];
        let seen: JSX.Element | null = null;
        if (value && !need && !fixedSays && atEnd.length === 0) {
            if (waiting && !shown) seen = <span className={s.spinStart}><Spinner size="extra-tiny" label={{ children: L.avChecking, className: s.caption }} labelPosition="after" /></span>;
            else if (shown && sampleName) {
                const row = shown.row;
                const lead = row && row.index === 0 ? fill(L.avSeenNone, { name: sampleName }) : row && row.of > 1 ? fill(L.avSeenRow, { name: sampleName, index: String(row.index), count: String(row.of) }) : fill(L.avSeenOne, { name: sampleName });
                seen = (
                    <span className={mergeClasses(s.caption, s.avSeen, waiting && s.stale)} data-seen={which}>
                        {lead + ' '}
                        {row && row.index === 0 ? null : shown.problem ? (
                            <span className={s.valueProblem} data-value-problem={shown.problem.code}>
                                <span className={s.warn}><Warning12Filled /></span>
                                <span>{availabilityRecordText({ code: shown.problem.code, place: place, sentence: shown.problem.sentence, parameters: shown.problem.parameters }, locale, L)}</span>
                            </span>
                        ) : (
                            <span data-seen-value="">
                                {shown.final.type ? shownText(shown.final, value.endDateIncluded, which === 'ends', locale, L) : L.empty}
                                {shown.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
                            </span>
                        )}
                    </span>
                );
            }
        }
        return (
            <div className={s.avField} data-source-value={which}>
                <Explain text={which === 'starts' ? L.avStartsInfo : L.avEndsInfo} marker={marker} label={{ id: uid + '-' + marker }} required styles={s}>{label}</Explain>
                <div className={mergeClasses(s.valueUnit, props.flash === 'f-' + marker && s.flash)}>
                    <ColumnPicker
                        marker={marker}
                        start={sourceTable}
                        fit={fit}
                        of={of}
                        tables={props.tables}
                        onRead={props.onReadTable}
                        tableName={props.tableName}
                        invalid={unset || deleted || rest.filter((problem) => problem.place === place + '/path').length > 0}
                        missing={unset}
                        onPick={(pick) =>
                            props.edit((draft) => {
                                if (pick.kind === 'fixed') pickSourceFixed(draft, index, which);
                                else if (pick.kind === 'column') pickSourceColumn(draft, index, which, pick.path);
                            })
                        }
                        styles={s}
                    />
                    {hasMods ? (
                        <Button appearance="outline" className={mergeClasses(s.avMods, modsWrong && s.pickInvalid)} icon={modifiers === 0 ? <Add16Regular /> : undefined} onClick={() => setDialog({ index: index, key: which })} aria-haspopup="dialog" aria-label={fill(L.modsOf, { field: label }) + ": " + (modifiers === 0 ? L.addModifier : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) }))} data-mods={marker} data-mods-count={modifiers}>
                            {modifiers === 0 ? L.addModifier : modifiers === 1 ? L.modsOne : fill(L.modsCount, { count: String(modifiers) })}
                        </Button>
                    ) : null}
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
                                props.edit((draft) => setSourceFixed(draft, index, which, fixed));
                            }}
                            styles={s}
                        />
                    ) : null}
                </div>
                {fixedSays ? <Under tone="bad" text={fixedSays} marker={marker + '-fixed'} styles={s} /> : null}
                {asksEnd && value ? (
                    <div className={s.endQuestion} data-end-included={marker} data-reveal={marker + '-end'}>
                        <span id={uid + '-q-' + marker} className={s.endLabel}>
                            {L.endIncludedQ}
                            <Info label={L.endIncludedQ} text={L.avEndIncludedInfo} marker={'end-' + marker} styles={s} />
                        </span>
                        <RadioGroup className={typeof value.endDateIncluded === 'boolean' || reveal.quiet(marker + '-end') ? undefined : s.modeUnset} layout="horizontal" aria-labelledby={uid + '-q-' + marker} required value={value.endDateIncluded === true ? 'yes' : value.endDateIncluded === false ? 'no' : ''} onChange={(event, data) => props.edit((draft) => setSourceEndIncluded(draft, index, data.value === 'yes'))}>
                            <Radio value="yes" label={<span className={s.radioLabel}>{L.yes}</span>} />
                            <Radio value="no" label={<span className={s.radioLabel}>{L.no}</span>} />
                        </RadioGroup>
                    </div>
                ) : null}
                {(atEnd.length > 0 || (asksEnd && value && typeof value.endDateIncluded !== 'boolean')) && !reveal.quiet(marker + '-end') ? <Under tone="bad" text={L.sayEndIncluded} marker={marker + '-end'} styles={s} /> : null}
                {need ? <Under tone="bad" text={need} marker={marker} styles={s} /> : null}
                {seen}
                {warnings.map((warning) => (
                    <Under key={warning.code} tone="warning" text={warningText(warning, L)} marker={marker + '-warning'} styles={s} />
                ))}
            </div>
        );
    };
    /** The matches of the column that decides: the Match values editor with Available and Not available as results. */
    const matches = (index: number, source: SourceDoc, sourceTable: string, mine: Problem[]) => {
        const decides = source.decides || {};
        const column = decides.column as PathDoc;
        const read = props.conditions[conditionKey(sourceTable, column)];
        const detail = props.tables[sourceTable];
        const info: ColumnInfo | null = detail && detail.table && column.steps.length === 0 ? detail.table.columns.filter((one) => one.logicalName === column.column)[0] || null : null;
        const rows = decides.matches || [];
        const anyOther = decides.anyOther;
        // The values the column can have, as the server lists them for a condition on it: a choice's options, Yes and No, the text values found.
        const supportOf = read && read.support ? read.support : null;
        const kind = supportOf ? supportOf.value || '' : info ? (info.type === 'choice' ? 'choice' : info.type === 'boolean' ? 'boolean' : 'text') : '';
        const fromType = kind === 'choice' || kind === 'boolean' ? kind : 'text';
        const options: PickChoice[] | null = !supportOf ? null : kind === 'choice' ? (supportOf.options || []).map((option) => ({ value: String(option.value), label: option.value + ' ' + option.label })) : kind === 'boolean' ? (supportOf.options || []).map((option) => ({ value: String(option.value), label: option.label })) : null;
        const meanings: PickChoice[] = MEANINGS.map((one) => ({ value: one, label: one === 'available' ? L.avAvailable : L.avNotAvailable }));
        const place = sourcePlace(index) + '/decides/matches';
        const own = mine.filter((problem) => problem.place === place);
        const put = (next: MatchDoc[], other: { to?: string } | undefined, typedNow?: boolean): void => {
            if (typedNow) hold.typing();
            props.edit((draft) => setDeciderMatches(draft, index, next, other));
        };
        const usedBy = (row: number): string[] => rows.filter((match, at2) => at2 !== row).map((match) => matchText(match.from));
        const unmatched = options ? options.filter((option) => rows.filter((match) => matchText(match.from) === option.value).length === 0) : [];
        const rowProblem = (row: number): Problem | null => own.filter((problem) => (problem.parameters || []).filter((one) => one.name === 'match' && one.value === String(row)).length > 0)[0] || null;
        const none = own.filter((problem) => problem.code === 'match_none')[0];
        const otherProblem = own.filter((problem) => problem.code === 'match_other_not_set')[0];
        const values = unmatched.map((option) => option.label);
        if (read && read.state === 'failed' && read.failure) return <ReadFail text={read.failure.kind === 'fault' ? read.failure.sentence : read.failure.kind === 'denied' ? L.tablesDenied : L.conditionUnread} onAgain={() => props.onCondition(sourceTable, column, [], true)} styles={s} />;
        if (!supportOf) return <ReadWait text={L.readingColumn} styles={s} />;
        return (
            <div className={mergeClasses(s.matchList, s.avMatches)} data-setting="matches" data-av-matches={index}>
                {rows.length === 0 ? <Under tone="bad" text={none ? says(none) : L.msMatchNone} marker="av-match-none" styles={s} /> : null}
                {rows.map((match, row) => {
                    const problem = rowProblem(row);
                    const said = problem ? says(problem) : '';
                    const fromEmpty = matchText(match.from) === '';
                    const soft = !!problem && problem.kind === 'toSet';
                    const fromError = said && (fromEmpty || !soft) ? said : '';
                    const toError = said && !fromError ? said : !fromEmpty && !match.to && !problem ? fill(L.avpMeans, { value: (options ? (options.filter((option) => option.value === matchText(match.from))[0] || { label: matchText(match.from) }).label : matchText(match.from)) }) : '';
                    const change = (from: FixedDoc, typedNow?: boolean): void => put(rows.map((one, at2) => (at2 === row ? Object.assign({}, one, { from: from }) : one)), anyOther, typedNow);
                    return (
                        <div key={row} className={s.avMatchRow} data-match={row}>
                            {options ? (
                                <SettingPick label={fill(L.mapSource, { n: String(row + 1) })} hideLabel value={matchText(match.from)} options={options.map((option) => Object.assign({}, option, usedBy(row).indexOf(option.value) >= 0 ? { disabled: true, note: L.alreadyMatched } : {}))} error={fromError} soft={soft} invalid={fromEmpty} placeholder={fromType === 'choice' ? L.pickACode : L.pickOne} marker={'from-' + row} onPick={(value) => change(matchFrom(fromType, value))} styles={s} />
                            ) : (
                                <SettingText label={fill(L.mapSource, { n: String(row + 1) })} hideLabel value={matchText(match.from)} kind="text" error={fromError} soft={soft} invalid={fromEmpty} placeholder={L.holderSource} marker={'from-' + row} onChange={(text) => change(matchFrom('text', text), true)} styles={s} />
                            )}
                            <span className={mergeClasses(s.soft, s.avMeansWord)}>{L.means}</span>
                            <div data-focus={'av-' + index + '-to-' + row}>
                                <SettingPick label={fill(L.avMatchMeaning, { n: String(row + 1) })} hideLabel value={match.to || ''} options={meanings} error={toError} soft invalid={!fromEmpty && !match.to} marker={'to-' + row} onPick={(value) => put(rows.map((one, at2) => (at2 === row ? Object.assign({}, one, { to: value }) : one)), anyOther)} styles={s} />
                            </div>
                            <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.removeMatch, { n: String(row + 1) })} onClick={() => put(rows.filter((one, at2) => at2 !== row), anyOther)} data-action="remove-match" />
                        </div>
                    );
                })}
                {anyOther ? (
                    <div className={s.avMatchRow} data-match="other">
                        <span className={s.matchOther}>{L.anyOther}</span>
                        <span className={mergeClasses(s.soft, s.avMeansWord)}>{L.means}</span>
                        <SettingPick label={L.avOtherMeaning} hideLabel value={anyOther.to || ''} options={meanings} error={otherProblem ? says(otherProblem) : !anyOther.to ? L.avpOtherMeans : ''} soft invalid={!anyOther.to} marker="other-to" onPick={(value) => put(rows, { to: value })} styles={s} />
                        <Button appearance="subtle" icon={<Delete16Regular />} aria-label={L.removeAnyOther} onClick={() => put(rows, undefined)} data-action="remove-other" />
                    </div>
                ) : null}
                <div className={s.matchActs}>
                    <Button size="small" icon={<Add16Regular />} disabled={!!options && unmatched.length === 0} onClick={() => put(rows.concat([{ from: { type: fromType } }]), anyOther)} data-action="add-match">{L.addMatch}</Button>
                    {anyOther ? null : <Button size="small" icon={<Add16Regular />} onClick={() => put(rows, {})} data-action="add-other">{L.addAnyOther}</Button>}
                </div>
                {kind === 'choice' && unmatched.length > 0 && rows.length > 0 && !anyOther ? <Under tone="warning" text={fill(unmatched.length > 1 ? L.avMatchWarnMany : L.avMatchWarnOne, { values: values.length > 1 ? values.slice(0, -1).join(', ') + ' ' + L.and + ' ' + values[values.length - 1] : values[0], resource: names.resource })} marker="match-unmatched" styles={s} /> : null}
            </div>
        );
    };
    const card = (source: SourceDoc, index: number) => {
        const mine = sourceProblems(problems, index);
        const picked = sourceTableOf(listed, source.rows);
        const sourceTable = source.rows && source.rows.table ? source.rows.table : '';
        const of = drawn && drawn.sources[index] ? drawn.sources[index] : null;
        const title = picked ? sourceTableText(picked, L) : of && of.tableName ? of.tableName : sourceTable ? props.tableName(sourceTable) : fill(L.avSourceN, { n: String(index + 1) });
        const place = sourcePlace(index);
        // The page says at once what is still to pick; the server says the rest.
        const unset = (!source.rows ? 1 : 0) + (source.rows && !source.starts ? 1 : 0) + (source.rows && !source.ends ? 1 : 0) + (source.rows && !source.means ? 1 : 0);
        const toFix = mine.filter((problem) => problem.kind === 'toFix').length;
        const toSet = answer ? mine.length - toFix : unset;
        const finished = !!answer && !!of && of.finished;
        const groups: ProblemGroup[] = answer && passDone ? answer.groups.filter((group) => group.place === place || group.place.indexOf(place + '/') === 0) : [];
        const notReady: RecordRef[] = [];
        groups.forEach((group) => group.records.forEach((record) => {
            if (notReady.filter((one) => one.id === record.id).length === 0) notReady.push(record);
        }));
        // Several causes name their own records: together they read in the order of their names.
        notReady.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
        const notReadyCount = groups.length === 1 ? groups[0].count : notReady.length;
        // Without an answer (the check waits, or failed) the card says only what the page itself knows is still to pick: no state of an older check, and no To set on a guess.
        const kind = answer ? sourceState(mine, notReady.length, finished, passDone) : unset > 0 ? 'set' : '';
        // No state and no check running (the check failed, or its pass did not run): the card says Not checked, as the rail does.
        const busy = waiting || (fresh && check.pass === 'loading');
        const column = source.decides && source.decides.column && sourceTable ? pathLabels(sourceTable, source.decides.column, props.tables) : null;
        const remove = <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.avRemoveN, { n: String(index + 1) })} onClick={() => removeAt(index, finished, title)} data-action="remove-source" />;
        if (open !== index) {
            const bits: JSX.Element[] = [];
            const push = (text: string, className?: string, marker?: string): void => {
                if (text) bits.push(<span key={bits.length} className={mergeClasses(s.caption, className)} data-bit={marker}>{text}</span>);
            };
            push(meansText(source, column && column.known && !column.deleted ? column.column : '', L), undefined, 'means');
            push(sourceTable ? (source.filter && source.filter.use === 'matching' ? L.avSumFiltered : L.avSumAll) : '', undefined, 'rows');
            push(source.rows && source.rows.everyResource ? fill(L.avSumEvery, words) : '', undefined, 'every');
            if (toFix > 0) push(fill(L.countToFix, { count: String(toFix) }), s.railFix, 'fix');
            if (toSet > 0) push(fill(L.countToSet, { count: String(toSet) }), undefined, 'set');
            const defaults = finished && passDone && of && of.rowsWithDefault ? of.rowsWithDefault : 0;
            return (
                <div key={index} className={mergeClasses(s.avCard, !kind && !busy && s.avCardUnchecked)} data-source={index} data-source-open="false" data-source-state={kind}>
                    <span className={s.avCardMark}>{!kind && busy ? <Spinner size="extra-tiny" aria-label={waiting ? L.avChecking : L.countingRecords} /> : kind ? <CardGlyph kind={kind} styles={s} /> : <span className={s.avCardWords} data-state="unchecked">{L.notChecked}</span>}</span>
                    <span className={s.avCardLine}>
                        <span data-source-title="">{title}</span>
                        {bits}
                        {notReady.length > 0 ? (
                            <span className={mergeClasses(s.caption, s.railAttention)} data-bit="not-ready">
                                {fill(L.avSumNotReady, { count: String(notReadyCount), records: notReadyCount === 1 ? names.resource : names.resources }) + ' '}
                                <RecordNames records={notReady} count={notReadyCount} onMore={groups.length === 1 ? () => props.onMore({ code: groups[0].code, sentence: groups[0].sentence, field: groups[0].field, place: groups[0].place, parameters: groups[0].parameters, unmatched: groups[0].unmatched, fixes: groups[0].fixes }) : undefined} moreLabel={fill(L.rvShowAllOf, { count: String(notReadyCount), label: L.availability })} styles={s} />
                            </span>
                        ) : null}
                        {notReady.length > 0 && (!sample || !sample.record || sample.record.id !== notReady[0].id) ? (
                            <Link as="button" className={s.recLink} onClick={() => hold.setChoice(notReady[0].id)} data-action="show-it">{notReadyCount === 1 ? L.showIt : fill(L.showName, { name: notReady[0].name || L.noName })}</Link>
                        ) : null}
                        {groups.filter((group) => group.fixes.indexOf('addMatch') >= 0 && !!group.unmatched).slice(0, 1).map((group) => (
                            <Link key="match" as="button" className={s.recLink} onClick={() => addMatch(index, group.unmatched as FixedDoc)} data-action="add-a-match">{L.addAMatch}</Link>
                        ))}
                        {defaults > 0 ? <span className={s.caption} data-bit="defaults">{defaults === 1 ? L.avSumDefaultOne : fill(L.avSumDefaultMany, { count: String(defaults) })}</span> : null}
                    </span>
                    <span className={s.avCardActs}>
                        <Button size="small" onClick={() => { setOpen(index); focusNext.current = 'av-source-' + index; }} aria-label={fill(L.avEditN, { n: String(index + 1) })} data-action="edit-source">{L.avEdit}</Button>
                        {remove}
                    </span>
                </div>
            );
        }
        const rowsProblems = mine.filter((problem) => problem.place === place + '/rows');
        const meansProblems = mine.filter((problem) => problem.place === place + '/means');
        const deciderProblems = mine.filter((problem) => problem.place === place + '/decides/column');
        const filterProblems = mine.filter((problem) => problem.place.indexOf(place + '/filter') === 0);
        const tableUsable = !!sourceTable && rowsProblems.length === 0;
        const deciderFit: Fit = { field: 'decides', accepts: support ? support.deciderColumnTypes : [], columnTypes: support ? support.deciderColumnTypes : [], written: false, resourceTable: table, taken: '', takenBy: '', exact: true };
        const decides = source.decides || {};
        const deciderOf: PickerOf = { optional: false, noneSub: '', fixed: false, fieldLabel: L.avDecider, value: decides.column ? { path: decides.column } : null, keepCase: KEEP_CASE };
        return (
            <div key={index} className={mergeClasses(s.avBox, s.avOpen, props.flash === 'av-source-' + index && s.flash)} tabIndex={-1} data-focus={'av-source-' + index} data-source={index} data-source-open="true" data-source-state={kind}>
                <div className={s.avOpenHead}>
                    <span className={s.setTitle} data-source-title="">{sourceTable ? fill(L.avSourceOf, { n: String(index + 1), table: title }) : fill(L.avSourceN, { n: String(index + 1) })}</span>
                    <span className={s.avCardActs}>
                        <Button appearance="subtle" icon={<ChevronUp16Regular />} aria-label={fill(L.avCollapseN, { n: String(index + 1) })} onClick={() => setOpen(-1)} data-action="collapse-source" />
                        {remove}
                    </span>
                </div>
                <div className={s.avField} data-source-table="">
                    <Explain text={fill(L.avRelatedInfo, words)} marker={'av-' + index + '-table'} label={{ id: uid + '-t-' + index }} required styles={s}>{L.avRelated}</Explain>
                    <div className={s.avTablePick}>
                        <SourceTablePicker marker={'av-' + index + '-table'} label={L.avRelated} rows={source.rows} read={hold.sources} onRead={hold.readSources} readLevel={hold.readLevel} onKeep={hold.keepSource} invalid={!source.rows || rowsProblems.length > 0} missing={!source.rows} names={names} onPick={(rows) => props.edit((draft) => setSourceRows(draft, index, rows))} styles={s} />
                    </div>
                    {!source.rows ? (reveal.quiet('av-' + index + '-table') ? null : <Under tone="bad" text={L.avpTableNotSet} marker={'av-' + index + '-table'} styles={s} />) : rowsProblems.length > 0 ? <Under tone="bad" text={says(rowsProblems[0])} marker={'av-' + index + '-table'} styles={s} /> : picked ? <span className={s.caption} data-table-line="">{tableLine(picked, names.resource)}</span> : null}
                </div>
                {tableUsable ? (
                    <div className={s.avField} data-source-rows="">
                        <Explain text={L.avWhichInfo} marker={'av-' + index + '-rows'} styles={s}>{L.avWhich}</Explain>
                        <FilterEditor
                            marker={'av-' + index}
                            table={sourceTable}
                            place={place + '/filter'}
                            filter={source.filter && typeof source.filter.use === 'string' ? source.filter : null}
                            allLabel={L.avAllRows}
                            matchLabel={L.avOnlyRows}
                            label={L.avWhich}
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
                                props.edit((draft) => setSourceFilter(draft, index, next));
                            }}
                            flash={false}
                            styles={s}
                        />
                    </div>
                ) : null}
                {tableUsable ? (
                    <div className={s.avTwo}>
                        {valueUnit(index, source, 'starts', sourceTable, mine)}
                        {valueUnit(index, source, 'ends', sourceTable, mine)}
                    </div>
                ) : null}
                {tableUsable ? (
                    <div className={s.avField} data-source-means={source.means || ''} data-reveal={'av-' + index + '-means'}>
                        <Explain text={L.avMeansInfo} marker={'av-' + index + '-means'} label={{ id: uid + '-m-' + index }} required styles={s}>{L.avMeans}</Explain>
                        <RadioGroup className={source.means || reveal.quiet('av-' + index + '-means') ? undefined : s.modeUnset} layout="horizontal" aria-labelledby={uid + '-m-' + index} required value={source.means || ''} onChange={(event, data) => props.edit((draft) => setSourceMeans(draft, index, data.value))}>
                            <Radio value="available" label={<span className={s.radioLabel}>{L.avAvailable}</span>} />
                            <Radio value="notAvailable" label={<span className={s.radioLabel}>{L.avNotAvailable}</span>} />
                            <Radio value="byColumn" label={<span className={s.radioLabel}>{L.avDepends}</span>} />
                        </RadioGroup>
                        {!source.means ? (reveal.quiet('av-' + index + '-means') ? null : <Under tone="bad" text={L.avpMeaningNotSet} marker={'av-' + index + '-means'} styles={s} />) : meansProblems.length > 0 ? <Under tone="bad" text={says(meansProblems[0])} marker={'av-' + index + '-means'} styles={s} /> : null}
                    </div>
                ) : null}
                {tableUsable && source.means === 'byColumn' ? (
                    <div className={s.avField} data-source-decider="">
                        <Explain text={L.avDeciderInfo} marker={'av-' + index + '-decider'} label={{ id: uid + '-c-' + index }} required styles={s}>{L.avDecider}</Explain>
                        <div className={s.avTablePick}>
                            <ColumnPicker marker={'av-' + index + '-decider'} start={sourceTable} fit={deciderFit} of={deciderOf} tables={props.tables} onRead={props.onReadTable} tableName={props.tableName} invalid={!decides.column || deciderProblems.length > 0} missing={!decides.column} onPick={(pick) => pick.kind === 'column' && props.edit((draft) => setDecider(draft, index, pick.path))} styles={s} />
                        </div>
                        {!decides.column ? (reveal.quiet('av-' + index + '-decider') ? null : <Under tone="bad" text={L.avpDeciderNotSet} marker={'av-' + index + '-decider'} styles={s} />) : deciderProblems.length > 0 ? <Under tone="bad" text={says(deciderProblems[0])} marker={'av-' + index + '-decider'} styles={s} /> : null}
                        {decides.column && deciderProblems.length === 0 ? <DeciderValues table={sourceTable} path={decides.column} conditions={props.conditions} onCondition={props.onCondition} /> : null}
                        {decides.column && deciderProblems.length === 0 ? matches(index, source, sourceTable, mine) : null}
                    </div>
                ) : null}
                {of && of.finished && of.sample && sampleName ? (
                    <div className={mergeClasses(s.avResult, waiting && s.stale)} data-source-sample={of.sample.rows + '/' + of.sample.cannotRead + '/' + of.sample.defaults}>
                        <span className={of.sample.cannotRead > 0 ? s.warn : s.soft}>{of.sample.cannotRead > 0 ? <Warning12Filled /> : <Info12Filled />}</span>
                        <span>{sourceSampleText(sampleName, of.sample, L)}</span>
                    </div>
                ) : null}
            </div>
        );
    };

    // ------------------------------------------------------------ the preview
    const blocked = answer ? answer.blocked : [];
    const blockedWhich = blocked.filter((problem) => problem.place.indexOf('/resources/filter') === 0).length > 0;
    const blockedTitle = blocked.length === 0 ? '' : blockedWhich ? fill(L.whichOf, { records: names.resources }) : L.fieldsTitle;
    const daysShown = drawn && drawn.days ? drawn.days : null;
    const unfinished = drawn ? drawn.sources.filter((one) => !one.finished).length > 0 : false;
    const preview = (
        <div className={s.avBlock} data-preview={failed ? 'failed' : waiting ? 'loading' : daysShown ? 'done' : 'none'}>
            <h4 className={s.subtitle}>{L.avPreview}</h4>
            <div className={s.sampleRow}>
                <SamplePicker side="resources" sample={sample} last={hold.last} disabled={failed || !sample} onPick={hold.setChoice} search={hold.searchSample} info={fill(L.avSampleInfo, words)} marker="av-sample" styles={s} />
                {daysShown ? <span className={s.caption} data-preview-range="">{daysRange(daysShown, locale)}</span> : null}
                {drawn && drawn.zone ? <span className={s.caption} data-preview-zone="">{fill(L.avZone, { zone: drawn.zone })}</span> : null}
                {fresh && check.pass === 'loading' ? (
                    <span className={s.caption} role="status" aria-busy="true" data-pass="counting">
                        <Spinner size="extra-tiny" label={answer && answer.read ? fill(L.readySoFar, { read: String(answer.read) }) : L.countingRecords} labelPosition="after" />
                    </span>
                ) : null}
            </div>
            {blocked.length > 0 ? (
                <MessageBar className={s.blockedBar} intent="warning" data-av-blocked={blockedWhich ? 'which' : 'fields'}>
                    <MessageBarBody>{fill(L.fieldsBlocked, { section: blockedTitle })}</MessageBarBody>
                    <MessageBarActions>
                        <Button size="small" onClick={() => props.onSection(blockedWhich ? 'which' : 'fields')} data-action="go-blocking">{fill(L.goTo, { label: blockedTitle })}</Button>
                    </MessageBarActions>
                </MessageBar>
            ) : null}
            {failed && check.failure ? <ReadFail text={failText(check.failure, L.avUnchecked)} onAgain={hold.again} styles={s} /> : null}
            {fresh && check.pass === 'failed' && check.passFailure ? <ReadFail text={failText(check.passFailure, L.countsUnread)} onAgain={hold.again} styles={s} /> : null}
            {!failed && !daysShown && waiting ? <ReadWait text={L.avReadingDays} styles={s} /> : null}
            {fresh && !daysShown && blocked.length === 0 && answer && answer.from ? (
                sample && sample.record ? (
                    // The sample's own time zone can't be read: the Time zone field is where to look.
                    <span className={s.avNote} data-preview-none="zone">
                        <span className={s.warn}><Warning12Filled /></span>
                        <span>{fill(L.avZoneUnread, { name: sampleName })}</span>
                        <Link as="button" className={s.recLink} onClick={() => props.onField('timeZone')} data-action="go-time-zone">{fill(L.goTo, { label: L.f_timeZone })}</Link>
                    </span>
                ) : (
                    <span className={s.caption} data-preview-none="sample">{fill(L.avNoSample, words)}</span>
                )
            ) : null}
            {daysShown ? (
                <div className={mergeClasses(s.avStripWrap, s.avVeiled)} aria-busy={waiting || undefined}>
                    <ul className={mergeClasses(s.avStrip, waiting && s.stale)} aria-label={daysRange(daysShown, locale)} data-days-list="">
                        {daysShown.map((day) => (
                            <li key={day.date} className={s.avDay} data-day={day.date} data-day-result={day.result}>
                                <span className={s.avDayDate}>{dayText(day.date, locale)}</span>
                                <span>
                                    {day.result === 'cannotRead' ? (
                                        <span className={s.valueProblem}>
                                            <span className={s.warn}><Warning12Filled /></span>
                                            <span data-day-text="">{dayResultText(day, L)}</span>
                                        </span>
                                    ) : (
                                        <span data-day-text="">{dayResultText(day, L)}</span>
                                    )}
                                    {day.reasons.filter((reason) => BREAK_REASONS.indexOf(reason.kind) < 0).length > 0 ? <span className={s.avWhy} data-day-why={day.reasons.filter((reason) => BREAK_REASONS.indexOf(reason.kind) < 0).map((reason) => reason.kind).join(' ')}>{' · ' + day.reasons.filter((reason) => BREAK_REASONS.indexOf(reason.kind) < 0).map((reason) => dayReasonText(reason, locale, L)).join(', ')}</span> : null}
                                    {/* The day's break: a fixed break's times; each floating break whose window starts this day, or that it has no room; a shift too short for one. */}
                                    {day.reasons.filter((reason) => BREAK_REASONS.indexOf(reason.kind) >= 0).map((reason, index) => (
                                        <span key={reason.kind + index} className={mergeClasses(s.avWhy, s.avDayBreak)} data-day-break={reason.kind}>
                                            {reason.kind === 'noBreakRoom' ? <span className={s.warn}><Warning12Filled /></span> : null}
                                            <span>{dayReasonText(reason, locale, L)}</span>
                                        </span>
                                    ))}
                                </span>
                            </li>
                        ))}
                    </ul>
                    {/* The notes on the days sit under the same veil: while the days are read again they dim with them. */}
                    {unfinished ? <span className={mergeClasses(s.avNote, waiting && s.stale)} data-left-out="sources"><span className={s.warn}><Warning12Filled /></span><span>{L.avLeftOut}</span></span> : null}
                    {drawn && drawn.usualHours === 'leftOut' ? (
                        <span className={mergeClasses(s.avNote, waiting && s.stale)} data-left-out="hours">
                            <span className={s.warn}><Warning12Filled /></span>
                            <span>{L.avHoursLeftOut}</span>
                        </span>
                    ) : null}
                    {/* Usual hours never said on or off (the server's notStated): the problem's own ask. */}
                    {drawn && drawn.usualHours === 'notStated' ? (
                        <span className={mergeClasses(s.avNote, waiting && s.stale)} data-left-out="hours-not-stated">
                            <span className={s.warn}><Warning12Filled /></span>
                            <span>{fill(L.avpNotStated, words)}</span>
                        </span>
                    ) : null}
                    {waiting ? (
                        <div className={mergeClasses(s.veil, s.avVeil)} role="status" data-veil="preview">
                            <span className={s.veilNote}><Spinner size="tiny" label={L.avReadingDays} labelPosition="after" /></span>
                        </div>
                    ) : null}
                </div>
            ) : null}
        </div>
    );

    const dialogSource = dialog ? sources[dialog.index] : undefined;
    const dialogValue = dialog && dialogSource ? sourceValue(dialogSource, dialog.key) : null;
    const dialogInfo = dialog && support ? (dialog.key === 'starts' ? support.starts : support.ends) : null;
    const closeDialog = (): void => {
        const marker = dialog ? 'av-' + dialog.index + '-' + dialog.key : '';
        setDialog(null);
        setTimeout(() => {
            const opener = root.current ? (root.current.querySelector('[data-mods="' + marker + '"]') as HTMLElement | null) : null;
            if (opener) opener.focus();
        }, 0);
    };
    return (
        <div className={s.avSection} ref={root} data-availability={failed ? 'failed' : waiting ? 'loading' : 'done'} data-availability-pass={check.key === key ? check.pass : 'idle'} data-availability-state={state.kind} data-ready={passDone && answer && answer.counts ? answer.counts.ready + '/' + answer.counts.total : ''}>
            {hoursPane}
            {breaksPane}
            <div className={s.avBlock} data-sources={sources.length}>
                <div className={s.avTitleRow}>
                    <h4 className={s.subtitle}>{L.avSourcesTitle}</h4>
                    <Info label={L.avRangeLabel} text={L.avRangeInfo} marker="av-range" styles={s} />
                </div>
                <span className={s.caption} data-range-line="">{L.avRangeLine}</span>
                {sources.length === 0 ? <span className={s.caption} data-sources-hint="">{fill(hoursOn ? L.avHintOptional : L.avHint, words)}</span> : null}
                {sources.map(card)}
                <div>
                    <Button size="small" icon={<Add16Regular />} onClick={() => { const next = sources.length; props.edit((draft) => { addSource(draft); }); setOpen(next); focusNext.current = 'f-av-' + next + '-table'; }} data-focus="av-add" data-action="add-source">{L.avAddSource}</Button>
                </div>
            </div>
            {preview}
            {dialog && dialogInfo && dialogSource && dialogValue && dialogValue.path && dialogSource.rows && dialogSource.rows.table ? (
                <ModifiersDialog
                    key={dialog.index + dialog.key}
                    side="resources"
                    info={dialogInfo}
                    label={dialog.key === 'starts' ? L.avStarts : L.avEnds}
                    table={dialogSource.rows.table}
                    value={dialogValue}
                    open={{ field: dialog.key, step: -1, match: null }}
                    names={names}
                    tables={props.tables}
                    onReadTable={props.onReadTable}
                    tableName={props.tableName}
                    calendarId={props.calendarId}
                    current={props.current}
                    draft={props.draft}
                    choice={hold.choice}
                    onChoice={hold.setChoice}
                    search={hold.searchSample}
                    at={{ place: sourcePlace(dialog.index) + '/' + dialog.key, sampleKey: 'availability', apply: (draft: Config, mods: ModDoc[]) => setSourceModifiers(draft, dialog.index, dialog.key, mods), isEnd: dialog.key === 'ends' }}
                    onDone={(mods) => {
                        const index = dialog.index;
                        const which = dialog.key;
                        props.edit((draft) => setSourceModifiers(draft, index, which, mods));
                        closeDialog();
                    }}
                    onCancel={closeDialog}
                    styles={s}
                />
            ) : null}
        </div>
    );
}

/** Reads what the column that decides can hold (chr_AdapterDescribe, part `condition`), once for each column: its values are the matches' source values. */
function DeciderValues(props: { table: string; path: PathDoc; conditions: Conditions; onCondition: (table: string, path: PathDoc, records: string[], again?: boolean) => void }) {
    const key = canonical(props.path);
    useEffect(() => {
        props.onCondition(props.table, props.path, []);
    }, [props.table, key]);
    return null;
}
/** A card's state as its mark, in the one state language. */
function CardGlyph(props: { kind: string; styles: Styles }) {
    const s = props.styles;
    const kind = props.kind;
    if (!kind) return null;
    const word = kind === 'fix' ? L.toFix : kind === 'attention' ? L.attention : kind === 'done' ? L.done : L.toSet;
    return (
        <span className={kind === 'done' ? s.good : kind === 'fix' ? s.bad : kind === 'attention' ? s.warn : s.soft} title={word} data-state={kind}>
            <StateIcon kind={kind} />
            <span className={s.hidden}>{word}</span>
        </span>
    );
}
function StateIcon(props: { kind: string }) {
    return props.kind === 'done' ? <CheckmarkCircle16Filled /> : props.kind === 'fix' ? <ErrorCircle16Filled /> : props.kind === 'attention' ? <Warning16Filled /> : <Circle16Regular />;
}
