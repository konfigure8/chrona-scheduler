import * as React from 'react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Badge, Button, Link, MessageBar, MessageBarActions, MessageBarBody, MessageBarTitle, Spinner, Tab, TabList, Toast, ToastBody, ToastTitle, ToastTrigger, Toaster, Tooltip, mergeClasses, useId, useToastController } from '@fluentui/react-components';
import { ArrowClockwise16Regular, CheckmarkCircle12Filled, Dismiss12Regular, ErrorCircle12Filled, ErrorCircle16Filled, PlugConnected20Regular, Warning12Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { UNTOUCHED, connectMissing, revealShows, touchedField, triedPages } from './setupLogic';
import type { RevealState } from './setupLogic';
import { RevealContext, revealHandlers } from './setupShell';
import type { Reveal } from './setupShell';
import { COMMUTE_PARTS, commuteWrong, setCommute, adjustmentWrong, breakWrong, setAdjustment, modePlans, territoriesKey, territoriesSet, territoriesState, territoriesWrong, preferencesKey, preferencesOf, preferencesState, preferencesWrong, skillSourcesOf, skillsKey, skillsState, skillsWrong, BLANK, DATE_LOCALES, END_LOCATION, NO_CHECK, NO_LIST, NO_WHOLE, STEPS, layoutAt, activatedModel, activatedOf, activationRefusal, attentionOf, availabilityKey, availabilityState, availabilityWrong, badgesOf, canonical, checkOf, checkFailed, checkRuns, clearWork, codeKnown, conditionKey, conditionOf, configNow, connectFailure, connectOf, connectPicked, copyOf, deniedText, draftDoc, draftStarted, edited, failureOf, fieldsState, filterCodeKnown, filterOf, firstWrong, footerOf, healthOf, isDirty, isMatching, isRefusal, modeOf, modelOf, modesReadable, namesOf, pickResource, pickWork, placeLabel, placeStillWrong, placeTarget, repairBar, repairMoreText, setMode, setTravel, setTrip, setTripUnit, sinceText, stateWord, stepLabels, stepState, tabSizeAt, tableLabel, tableOf, tableStepState, toastTimeout, tripShown, tripWrong, whichKey, whichState, whichWrong, wholeHealth, withoutChanges, withoutDraft, workFits } from './setupLogic';
import type { SkillSide, ActionResult, CauseDoc, CheckRead, ConditionRead, Conditions, Config, DraftDoc, Failure, FixedDoc, ListRead, ModeInfo, Model, PathDoc, Problem, ReadState, RecordRef, Refusal, ReviewFoot, Setup, Side, StateKind, StepKey, TableDetail, TableInfo, TableRead, Tables } from './setupLogic';
import { ACTIVATE, CHECK_DRAFT, DESCRIBE, ReadFail, ReadWait, SAVE_DRAFT, StateMark, UNREADABLE, ask, describedEpoch, readDescribed, dropDescribed, logFailure, notePointerDown, stylesAt, useBarInView, useStyles, warmDescribed } from './setupShell';
import type { Actions } from './setupShell';
import type { SetupHost } from './host';
import { ConnectStep } from './setupConnect';
import { LevelReadsContext } from './setupPicker';
import type { LevelReads } from './setupPicker';
import type { RecordsFound } from './setupFilter';
import { TableStep, useFieldsCheck, useWhichCheck } from './setupTableStep';
import { useAvailabilityCheck } from './setupAvailability';
import { useSkillsCheck } from './setupSkills';
import { usePreferencesCheck } from './setupPreferences';
import { useTerritoriesCheck } from './setupTerritories';
import type { SkillsHold } from './setupSkills';
import type { FieldTarget, FieldsHold, WhichHold } from './setupTableStep';
import { ReviewStep, useWholeCheck } from './setupReview';

// The page: one scheduler's setup under its name and badges, in four tabs with one footer, on one draft. It reads the
// setup and the table lists with chr_AdapterDescribe, saves and discards the draft with chr_AdapterSaveDraft, has
// every step checked by chr_AdapterCheckDraft and makes the draft the active setup with chr_AdapterActivate. A failed call shows its sentence where
// it happened and its code in the console; it never shows an empty or an older state (AGENTS.md section 0.1).
//
// Calls: opening the page reads the setup and the table list (one call for each 100 tables), and with a resource
// table picked the work list and one check. Picking the resource table reads the work list for it and checks once;
// any other change on Connect checks once. A check is asked again only while a count goes on (its continuation).
// A table's columns and relationships are read once, when a table step or the picker first needs them (one call for
// each 200 columns and relationships), and kept while the page is open. Each table's fields are checked for the tabs,
// the heading and the footer (setupTableStep, useFieldsCheck). A search in the column picker reads nothing:
// it narrows the level the picker is on (setupPicker); only a level's related tables read in pages are searched by the server.
// With a mode that plans, the resources' Availability is checked the same way (setupAvailability, useAvailabilityCheck).
// Each table's Which filter is checked while it holds conditions (setupTableStep, useWhichCheck). What a filter line's
// column takes is read once for each column picked (part `condition`) and kept while the page is open; a lookup's
// record search is one call once the typing rests.
// Review checks the whole draft each time it opens (setupReview, useWholeCheck); beside a draft the active setup is
// checked whole once for each active revision, for its badge. Activate saves unsaved changes (one call), then calls
// chr_AdapterActivate, again while it answers a continuation; the server checks everything itself and writes once.
/** The first field whose typed value its control refuses: its name, and how to go to it. */
export type Wrong = { label: string; go: () => void };
export const bareId = (value: string | undefined): string => (value || '').replace(/[{}]/g, '').toLowerCase();

/** The setup page of one scheduler. `host` is everything it takes from its mount (host.ts). */
export const SetupPage = (props: { host: SetupHost }) => {
    // The control's own width, measured on its root once the setup shows: the layout follows it, never the window.
    const [width, setWidth] = useState(0);
    const styles = stylesAt(useStyles(), layoutAt(width));
    const inView = useBarInView();
    const uid = useId('setup');
    const toasterId = uid + '-toasts';
    // The host as the mount last gave it: a call that starts later goes through the newest one.
    const host = useRef(props.host);
    host.current = props.host;
    const current = (): Actions => host.current;
    const calendarId = bareId(props.host.recordId);

    const [reading, setReading] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [failure, setFailure] = useState<Failure | null>(null);
    const [name, setName] = useState('');
    const [model, setModelState] = useState<Model | null>(null);
    const modelRef = useRef<Model | null>(null);
    const setModel = (next: Model): void => {
        modelRef.current = next;
        setModelState(next);
    };
    const [step, setStep] = useState<StepKey>('connect');
    const [visit, setVisit] = useState(0);
    const [zone, setZone] = useState('');
    const [modes, setModes] = useState<ModeInfo[]>([]);
    /** The last change was typed: its check waits until the typing rests. */
    const typed = useRef(false);
    const [resourceList, setResourceList] = useState<ListRead>(NO_LIST);
    const [workList, setWorkList] = useState<ListRead>(NO_LIST);
    const [check, setCheck] = useState<CheckRead>(NO_CHECK);
    const [cleared, setCleared] = useState('');
    /** Each table's columns and relationships, read once and kept for the visit. */
    const [tables, setTablesState] = useState<Tables>({});
    const tablesRef = useRef<Tables>({});
    /** What each picked column of a filter line takes, read once and kept for the visit; and the names of the records read with them. */
    const [conditions, setConditionsState] = useState<Conditions>({});
    const conditionsRef = useRef<Conditions>({});
    const [recordNames, setRecordNamesState] = useState<Record<string, string>>({});
    const recordNamesRef = useRef<Record<string, string>>({});
    const [flash, setFlash] = useState('');
    /** The field of a table step a link goes to, until that step has opened on it. */
    const [target, setTarget] = useState<FieldTarget | null>(null);
    // Required messages after a touch: the one state of what was touched and where the builder tried to go on
    // (setupLogic, RevealState). It lives as long as the page: a draft or a setup opened again starts untouched.
    const [revealed, setRevealed] = useState<RevealState>(UNTOUCHED);
    const [tick, setTick] = useState(0);
    const [busy, setBusy] = useState<'' | 'save' | 'discard' | 'activate'>('');
    /** A refused activation: one error bar says why, until its problem is fixed. */
    const [refused, setRefused] = useState<Refusal | null>(null);
    /** The changes made since the activation was refused. */
    const editsSince = useRef(0);
    /** How often Review has opened, and whether it is open. */
    const reviewOpens = useRef(0);
    const wasOnReview = useRef(false);
    /** Why the save that an activation starts with failed. */
    const saveFailed = useRef<ActionResult | null>(null);
    /** The cause a step's "and n more" opens Review's All records on, until Review has taken it. */
    const [allCause, setAllCause] = useState<{ side: Side; cause: CauseDoc } | null>(null);
    const [alert, setAlert] = useState<Failure | null>(null);
    /** The field a link goes to (`data-focus`), until it is drawn. */
    const focusField = useRef('');
    const alive = useRef(true);
    /** The last request of each read: an answer older than it is dropped. */
    const asked = useRef({ resources: 0, work: 0, check: 0 });
    /** The resource table the builder has just picked while a work table was picked: its work list decides whether that work table stays. */
    const fitFor = useRef('');
    const undoToast = useRef('');
    const toastCount = useRef(0);
    /** The toast whose Undo was taken: when it has left, the focus goes back to the footer. */
    const undone = useRef('');
    const panel = useRef<HTMLDivElement | null>(null);
    /** The controls to take the focus once they are drawn, the first that is there: `data-action` or `data-step-tab` values. */
    const focusNext = useRef<string[]>([]);
    const { dispatchToast, dismissToast } = useToastController(toasterId);

    // ------------------------------------------------------------ reads
    const load = (): void => {
        if (!calendarId) return;
        setReading('loading');
        setFailure(null);
        ask(current, DESCRIBE, calendarId, { part: 'setup' }).then((answer) => {
            if (!alive.current) return;
            const setup = answer.ok ? (answer.value.setup as Setup | undefined) : undefined;
            // A setup without its name, its time zone or its modes is not read as a setup: no zone is borrowed and no
            // mode is offered unasked.
            if (!answer.ok || !setup || typeof setup.schedulerName !== 'string' || typeof setup.timeZone !== 'string' || !setup.timeZone || !Array.isArray(setup.modes) || !modesReadable(setup.modes)) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'setup', L);
                logFailure(DESCRIBE, failed);
                setFailure(failed);
                setReading('failed');
                return;
            }
            setName(setup.schedulerName);
            setZone(setup.timeZone);
            setModes(setup.modes);
            setModel(modelOf(setup));
            setReading('ready');
        });
    };
    useEffect(() => {
        alive.current = true;
        load();
        return () => {
            alive.current = false;
        };
    }, [calendarId]);

    /** The table list as chr_AdapterDescribe answers it, every page of it; with a resource table, each table says whether it has a lookup to it. */
    const readTables = async (resource: string): Promise<ListRead> => {
        const tables: TableInfo[] = [];
        let continuation = '';
        for (;;) {
            const request: Record<string, unknown> = { part: 'tables' };
            if (resource) request.resourceTable = resource;
            if (continuation) request.continuation = continuation;
            const answer = await readDescribed(current, calendarId, request);
            const page = answer.ok ? answer.value.tables : undefined;
            const next = answer.ok ? answer.value.continuation : undefined;
            // An answer without its tables, or one that goes on from where it stood, is not read as a list.
            if (!answer.ok || !Array.isArray(page) || (next !== undefined && (typeof next !== 'string' || !next || next === continuation))) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                logFailure(DESCRIBE, failed);
                return { state: 'failed', tables: [], failure: failed, asked: resource };
            }
            for (let i = 0; i < page.length; i++) {
                const table = page[i] as TableInfo;
                if (table.refused && !codeKnown(table.refusedCode)) console.warn('[Chrona] Setup: no words for the refusal ' + String(table.refusedCode) + ' of ' + table.logicalName);
                tables.push(table);
            }
            if (!next) return { state: 'done', tables: tables, failure: null, asked: resource };
            continuation = next as string;
        }
    };
    /**
     * One table's columns and relationships as chr_AdapterDescribe answers them (part `table`), every page of it. A table
     * is read once: a second ask does nothing, unless it asks again after a failed read. A failed read is kept as failed
     * and shown where the table is used; it is never an empty table.
     */
    const readTable = (table: string, again?: boolean): void => {
        const held = tablesRef.current[table];
        if (!table || (held && !(again && held.state === 'failed'))) return;
        const put = (read: TableRead): void => {
            const next: Tables = Object.assign({}, tablesRef.current);
            next[table] = read;
            tablesRef.current = next;
            if (alive.current) setTablesState(next);
        };
        put({ state: 'loading', table: null, failure: null });
        const detail: TableDetail = { logicalName: table, displayName: '', displayCollectionName: '', columns: [], relationships: [] };
        const round = (continuation: string): void => {
            const request: Record<string, unknown> = { part: 'table', table: table };
            if (continuation) request.continuation = continuation;
            void readDescribed(current, calendarId, request).then((answer) => {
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
                page.columns.forEach((column) => {
                    if (column.refused && !codeKnown(column.refusedCode)) console.warn('[Chrona] Setup: no words for the refusal ' + String(column.refusedCode) + ' of ' + table + '.' + column.logicalName);
                    detail.columns.push(column);
                });
                page.relationships.forEach((one) => detail.relationships.push(one));
                if (next) round(next as string);
                else put({ state: 'done', table: detail, failure: null });
            });
        };
        round('');
    };
    /**
     * A picker's own level (LevelReads, the pickers' tuning loop A): a table's columns and lookups without the tables whose
     * rows belong to it, every page of that (a table's columns are bounded by Dataverse, its related tables are not); and
     * a page of those related tables, by name, narrowed by a text, going on from a continuation, with what a skill part's,
     * a preference's or a territory's picker adds (loop C). Nothing is kept here: the
     * picker holds what it read. A failed read is a failure, never an empty level.
     */
    const levelReads: LevelReads = {
        epoch: describedEpoch(calendarId),
        head: async (table) => {
            const detail: TableDetail = { logicalName: table, displayName: '', displayCollectionName: '', columns: [], relationships: [], rowsApart: true };
            let continuation = '';
            for (;;) {
                const request: Record<string, unknown> = { part: 'table', table: table, rows: false };
                if (continuation) request.continuation = continuation;
                const answer = await readDescribed(current, calendarId, request);
                const page = answer.ok ? (answer.value.table as TableDetail | undefined) : undefined;
                const next = answer.ok ? answer.value.continuation : undefined;
                if (!answer.ok || !page || !Array.isArray(page.columns) || !Array.isArray(page.relationships) || (next !== undefined && (typeof next !== 'string' || !next || next === continuation))) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                    logFailure(DESCRIBE, failed);
                    return { ok: false, failure: failed };
                }
                detail.displayName = page.displayName || '';
                detail.displayCollectionName = page.displayCollectionName || '';
                page.columns.forEach((column) => {
                    if (column.refused && !codeKnown(column.refusedCode)) console.warn('[Chrona] Setup: no words for the refusal ' + String(column.refusedCode) + ' of ' + table + '.' + column.logicalName);
                    detail.columns.push(column);
                });
                page.relationships.forEach((one) => detail.relationships.push(one));
                if (!next) {
                    // The page keeps the level as its own description of the table, so a pick there is worded from it and the
                    // table is not read again whole (a step into the user read it twice, the second time with every related
                    // table). Its related tables stay apart (`rowsApart`): every reader of the page's tables pages them or
                    // names a step into them by the step itself (relationOf).
                    if (!tablesRef.current[table]) {
                        const next2: Tables = Object.assign({}, tablesRef.current);
                        next2[table] = { state: 'done', table: detail, failure: null };
                        tablesRef.current = next2;
                        if (alive.current) setTablesState(next2);
                    }
                    return { ok: true, table: detail };
                }
                continuation = next as string;
            }
        },
        rows: (table, text, continuation, picker) => {
            const request: Record<string, unknown> = Object.assign({ part: 'table', table: table, rows: true }, picker || {});
            if (text) request.search = text;
            if (continuation) request.continuation = continuation;
            return readDescribed(current, calendarId, request).then((answer) => {
                const page = answer.ok ? (answer.value.table as TableDetail | undefined) : undefined;
                const next = answer.ok ? answer.value.continuation : undefined;
                const rows = page && Array.isArray(page.relationships) ? page.relationships : null;
                if (!answer.ok || !rows || rows.filter((one) => !one || one.kind !== 'rows' || typeof one.table !== 'string' || !one.table || typeof one.lookup !== 'string' || !one.lookup || typeof one.displayName !== 'string' || (one.twice !== undefined && typeof one.twice !== 'boolean')).length > 0 || (next !== undefined && (typeof next !== 'string' || !next || next === continuation))) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                    logFailure(DESCRIBE, failed);
                    return { ok: false as const, failure: failed };
                }
                return { ok: true as const, rows: rows, next: next as string | undefined };
            });
        },
    };
    /** Keeps the names of records the server listed, by id: a line that holds a record shows its name. */
    const keepNames = (records: RecordRef[]): void => {
        if (records.length === 0) return;
        const next: Record<string, string> = Object.assign({}, recordNamesRef.current);
        records.forEach((record) => {
            next[record.id] = record.name || L.noName;
        });
        recordNamesRef.current = next;
        if (alive.current) setRecordNamesState(next);
    };
    /**
     * What a filter line's column takes, as chr_AdapterDescribe answers it (part `condition`): the operators, the kind of
     * value and the values to offer, with the names of the records the line already holds. One call for each column,
     * kept for the visit; a second ask does nothing unless it asks again after a failed read. A failed read is kept as
     * failed and shown on the line; it is never a column with nothing to pick.
     */
    const readCondition = (table: string, path: PathDoc, records: string[], again?: boolean): void => {
        const key = conditionKey(table, path);
        const held = conditionsRef.current[key];
        if (held && !(again && held.state === 'failed')) return;
        const put = (read: ConditionRead): void => {
            const next: Conditions = Object.assign({}, conditionsRef.current);
            next[key] = read;
            conditionsRef.current = next;
            if (alive.current) setConditionsState(next);
        };
        put({ state: 'loading', support: null, failure: null });
        const request: Record<string, unknown> = { part: 'condition', table: table, path: path };
        if (records.length > 0) request.records = records;
        void readDescribed(current, calendarId, request).then((answer) => {
            const support = answer.ok ? conditionOf(answer.value) : null;
            if (!answer.ok || !support) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'tables', L);
                logFailure(DESCRIBE, failed);
                put({ state: 'failed', support: null, failure: failed });
                return;
            }
            if (support.refused && !filterCodeKnown(support.refusedCode)) console.warn('[Chrona] Setup: no words for the refusal ' + String(support.refusedCode) + ' of ' + table + '.' + path.column);
            keepNames((support.records || []).concat(support.picked || []));
            put({ state: 'done', support: support, failure: null });
        });
    };
    /** A lookup's record search: the first five records whose names start with the text, found by the server. */
    const searchRecords = (table: string, path: PathDoc, text: string): Promise<RecordsFound> =>
        ask(current, DESCRIBE, calendarId, { part: 'condition', table: table, path: path, search: text }).then((answer): RecordsFound => {
            const support = answer.ok ? conditionOf(answer.value) : null;
            if (!answer.ok || !support || support.value !== 'record') {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                logFailure(DESCRIBE, failed);
                return { ok: false, failure: failed };
            }
            keepNames(support.records || []);
            return { ok: true, records: support.records || [] };
        });
    const loadResources = (): void => {
        const mine = ++asked.current.resources;
        setResourceList({ state: 'loading', tables: [], failure: null, asked: '' });
        void readTables('').then((read) => {
            if (alive.current && mine === asked.current.resources) setResourceList(read);
        });
    };
    /**
     * Refresh, for a maker who has just added a table or a column: drops what the session kept of the tables and
     * columns, and reads again the two lists and every table the page holds, each as it was read. The steps' own
     * holders and the pickers follow the session's epoch.
     */
    const [, setEpoch] = useState(0);
    const refresh = (): void => {
        const held = tablesRef.current;
        dropDescribed(calendarId);
        tablesRef.current = {};
        setTablesState({});
        setEpoch(describedEpoch(calendarId));
        loadResources();
        loadWork();
        Object.keys(held).forEach((table) => {
            const before = held[table];
            if (before && before.table && before.table.rowsApart) void levelReads.head(table);
            else readTable(table);
        });
    };
    /** The work list, asked with the picked resource table. After the builder changed that table, a work table that no longer fits is cleared, and the page says so. */
    const loadWork = (): void => {
        const held = modelRef.current;
        const resource = (held && configNow(held).resourceTable) || '';
        const mine = ++asked.current.work;
        if (fitFor.current && fitFor.current !== resource) fitFor.current = '';
        if (!resource) {
            setWorkList(NO_LIST);
            return;
        }
        setWorkList({ state: 'loading', tables: [], failure: null, asked: resource });
        void readTables(resource).then((read) => {
            if (!alive.current || mine !== asked.current.work) return;
            setWorkList(read);
            if (read.state !== 'done' || fitFor.current !== resource) return;
            fitFor.current = '';
            const now = modelRef.current ? configNow(modelRef.current) : BLANK;
            const work = now.workTable;
            if (work && !workFits(read.tables, work, resource)) {
                setCleared(fill(L.workCleared, { work: tableLabel(tableOf(read.tables, work), work), resource: tableLabel(tableOf(read.tables, resource), resource) }));
                edit((config) => clearWork(config));
            }
            // The check waited for this answer.
            else setTick((count) => count + 1);
        });
    };
    /**
     * The server's check of Connect for the draft on the page, with the records of each picked table: one call, and
     * one more for each continuation while a count goes on. The records already read stay while their table is checked
     * again; a failed check takes them away. An answer older than the last request is dropped.
     */
    const runCheck = (): void => {
        const held = modelRef.current;
        const now = held ? configNow(held) : BLANK;
        const mine = ++asked.current.check;
        if (!held || (!now.resourceTable && !now.workTable)) {
            setCheck(NO_CHECK);
            return;
        }
        const resource = now.resourceTable || '';
        const work = now.workTable || '';
        const draft = draftDoc(held);
        setCheck((before) => ({ state: 'loading', toSet: 0, toFix: 0, problems: [], resource: before.resourceOf === resource ? before.resource : null, work: before.workOf === work ? before.work : null, resourceOf: resource, workOf: work, failure: null }));
        const round = (continuation: string): void => {
            const request: Record<string, unknown> = { draft: draft, scope: { section: 'connect' }, sequence: mine };
            if (continuation) request.continuation = continuation;
            void ask(current, CHECK_DRAFT, calendarId, request).then((answer) => {
                if (!alive.current || mine !== asked.current.check) return;
                const read = answer.ok ? checkOf(answer.value, resource, work) : null;
                // A continuation that stands still would be asked without end.
                if (!answer.ok || !read || (read.continuation && read.continuation === continuation)) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                    logFailure(CHECK_DRAFT, failed);
                    setCheck(Object.assign({}, NO_CHECK, { state: 'failed', resourceOf: resource, workOf: work, failure: failed }));
                    return;
                }
                // A problem the page has no words for shows the server's sentence; its code goes to the console.
                read.check.problems.forEach((problem) => {
                    if (!codeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
                });
                setCheck(read.check);
                if (read.continuation) round(read.continuation);
            });
        };
        round('');
    };
    const config = model ? configNow(model) : BLANK;
    const picked = connectPicked(config);
    // Each table's fields, checked as soon as both tables and the mode are picked: the tabs, the heading and the footer read them on every step.
    const draftNow = (): DraftDoc => draftDoc(modelRef.current as Model);
    const resourceFields = useFieldsCheck('resources', reading === 'ready' && picked, step === 'resources', config, draftNow, calendarId, current);
    const workFields = useFieldsCheck('work', reading === 'ready' && picked, step === 'work', config, draftNow, calendarId, current);
    // Each table's Which filter, checked while it holds conditions: the rail, the tabs and the footer read it on every step.
    const resourceWhich = useWhichCheck('resources', reading === 'ready' && picked, config, draftNow, calendarId, current);
    const workWhich = useWhichCheck('work', reading === 'ready' && picked, config, draftNow, calendarId, current);
    // The resources' Availability, checked with a mode that plans: required there, so the tabs and the heading read it on every step.
    const modePicked = modeOf(modes, config.mode);
    const availability = useAvailabilityCheck(reading === 'ready' && picked && !!modePicked && modePicked.availability === true, step === 'resources', config, draftNow, calendarId, current);
    // Skills and Required skills, each checked once it has a source: optional sections whose state then counts with their step.
    const skilled = reading === 'ready' && picked && !!modePicked && modePicked.skills === true;
    const heldSkills = useSkillsCheck('held', skilled, step === 'resources', config, draftNow, calendarId, current, resourceFields.choice);
    const requiredSkills = useSkillsCheck('required', skilled, step === 'work', config, draftNow, calendarId, current, workFields.choice);
    // The work's preferences, checked once there is one: an optional section whose state then counts with the work's step.
    const preferences = usePreferencesCheck(reading === 'ready' && picked && !!modePicked && modePicked.preferences === true, config, draftNow, calendarId, current, workFields.choice);
    // Territories, each side checked once it has something set: optional sections whose state then counts with their step.
    const placed = reading === 'ready' && picked && !!modePicked && modePicked.territories === true;
    const resourceTerritories = useTerritoriesCheck('resources', placed, step === 'resources', config, draftNow, calendarId, current, resourceFields.choice);
    const workTerritories = useTerritoriesCheck('work', placed, step === 'work', config, draftNow, calendarId, current, workFields.choice);
    // Review's check of the whole draft, asked each time Review opens; and, beside a draft, the active setup's own check, for its badge.
    const onReview = reading === 'ready' && picked && step === 'review';
    // Each opening of Review is a check of its own: what an earlier opening found is not shown while the new check runs.
    if (onReview && !wasOnReview.current) reviewOpens.current++;
    wasOnReview.current = onReview;
    const reviewKey = (model ? canonical(draftDoc(model)) : '') + ':' + reviewOpens.current;
    const review = useWholeCheck(onReview, reviewKey, draftNow, calendarId, current);
    const activeDoc = (): DraftDoc => ({ config: ((modelRef.current as Model).active || BLANK) as Config });
    const beside = useWholeCheck(reading === 'ready' && !!model && !!model.active && !!model.draft && model.repair.length === 0, model ? model.activeRevision : '', activeDoc, calendarId, current);
    // What the page's checks last said is wrong, for the bar of a refused activation: it goes when its problem is fixed.
    const problemsNow: Problem[] = check.problems.concat(resourceFields.check.answer ? resourceFields.check.answer.problems : [], availability.check.answer ? availability.check.answer.problems : [], heldSkills.check.answer ? heldSkills.check.answer.problems : [], requiredSkills.check.answer ? requiredSkills.check.answer.problems : [], preferences.check.answer ? preferences.check.answer.problems : [], resourceTerritories.check.answer ? resourceTerritories.check.answer.problems : [], workTerritories.check.answer ? workTerritories.check.answer.problems : [], workFields.check.answer ? workFields.check.answer.problems : [], resourceWhich.check.answer ? resourceWhich.check.answer.problems : [], workWhich.check.answer ? workWhich.check.answer.problems : [], step === 'review' && review.check.state === 'done' && review.check.answer ? review.check.answer.problems : []);
    const checksRest = check.state !== 'loading' && availability.check.state !== 'loading' && heldSkills.check.state !== 'loading' && requiredSkills.check.state !== 'loading' && preferences.check.state !== 'loading' && resourceTerritories.check.state !== 'loading' && workTerritories.check.state !== 'loading' && resourceFields.check.state !== 'loading' && workFields.check.state !== 'loading' && resourceWhich.check.state !== 'loading' && workWhich.check.state !== 'loading' && review.check.state !== 'loading';
    const barOpen = !!refused && !!refused.place && placeStillWrong(refused.place, problemsNow);
    useEffect(() => {
        // The named problem is fixed: the builder changed something since, every check has answered, and none finds it.
        if (refused && refused.place && editsSince.current > 0 && checksRest && !barOpen) setRefused(null);
    }, [refused, checksRest, barOpen]);
    const resourceNow = config.resourceTable || '';
    const checkKey = canonical({ resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, travel: config.travel });
    useEffect(() => {
        if (reading === 'ready') loadResources();
    }, [reading]);
    useEffect(() => {
        if (reading === 'ready') loadWork();
    }, [reading, resourceNow]);
    // The tables are known (read from the setup, or just picked): their first levels and their maker's are read in the
    // background, kept for the session (setupShell, warmDescribed). Nothing waits for them.
    const workNow = config.workTable || '';
    useEffect(() => {
        if (reading === 'ready') warmDescribed(current, calendarId, { resource: resourceNow, work: workNow });
    }, [reading, resourceNow, workNow]);
    useEffect(() => {
        // While the work list decides whether the work table stays, the check waits for it.
        if (reading !== 'ready' || fitFor.current) return undefined;
        if (!typed.current) {
            runCheck();
            return undefined;
        }
        // A typed value is checked once the typing rests.
        typed.current = false;
        const timer = setTimeout(runCheck, 400);
        return () => clearTimeout(timer);
    }, [reading, checkKey, tick]);

    // Focus follows the work: Go to Connect lands on the Connect tab, and Undo in a toast lands back on the footer, so
    // the focus does not stay in a toast that then waits for it to leave.
    const focusFirst = (wanted: string[]): void => {
        if (!panel.current) return;
        for (let i = 0; i < wanted.length; i++) {
            const found = panel.current.querySelector('[data-action="' + wanted[i] + '"]:not([disabled]), [data-step-tab="' + wanted[i] + '"]') as HTMLElement | null;
            if (found) {
                found.focus();
                return;
            }
        }
    };
    useEffect(() => {
        const wanted = focusNext.current;
        if (wanted.length > 0) {
            focusNext.current = [];
            focusFirst(wanted);
        }
        // A link that goes to a field: once the field is drawn it scrolls into view and takes the focus.
        const target = focusField.current && panel.current ? (panel.current.querySelector('[data-focus="' + focusField.current + '"]') as HTMLElement | null) : null;
        if (target) {
            focusField.current = '';
            target.scrollIntoView({ block: 'center' });
            target.focus();
        }
    });
    /** The ring around a field a link went to, for a moment; the field takes the focus once it is drawn. */
    const ring = (field: string): void => {
        focusField.current = field;
        setFlash(field);
        setTimeout(() => {
            if (!alive.current) return;
            if (focusField.current === field) focusField.current = '';
            setFlash((now) => (now === field ? '' : now));
        }, 1500);
    };
    /** Goes to a field of Connect: opens the step, scrolls to the field, focuses it and shows a ring around it for a moment. */
    const goField = (field: string): void => {
        ring(field);
        setStep('connect');
    };
    /**
     * Goes to a field of a table step: opens the step on Fields, scrolls to the field, focuses it and rings it. When the
     * problem is in the field's modifiers (`at` is the first wrong step), the modifiers dialog opens on that step.
     */
    const goTableField = (side: Side, field: string, at: number): void => {
        ring('f-' + field);
        setTarget({ side: side, field: field, step: at });
        if (step !== side) {
            setStep(side);
            setVisit((count) => count + 1);
        }
    };

    /** Goes to the resources' Availability: opens the step on it, and the source the place names (-1 for usual hours); with `match`, that value is added to the source's matches. */
    const goAvailability = (source: number, match?: FixedDoc, focus?: string): void => {
        ring(source < 0 ? 'av-hours' : 'av-source-' + source);
        setTarget({ side: 'resources', field: '', step: -1, section: 'availability', source: source, match: match, focus: focus });
        if (step !== 'resources') {
            setStep('resources');
            setVisit((count) => count + 1);
        }
    };

    /** Goes to a skills section: opens its step on it, and the source the place names; with a modifier (`at`), that part's modifiers dialog opens on it. */
    const goSkills = (skillSide: SkillSide, source: number, part: number, at: number): void => {
        const side: Side = skillSide === 'held' ? 'resources' : 'work';
        if (source >= 0) ring('sk-' + skillSide + '-' + source);
        setTarget({ side: side, field: '', step: at, section: skillSide === 'held' ? 'skills' : 'requiredSkills', source: source, part: part });
        if (step !== side) {
            setStep(side);
            setVisit((count) => count + 1);
        }
    };

    /** Goes to the work's preferences: opens the step on them and the preference the place names, and rings the control its part names (the lookup, what it means, or the card for its rows). */
    const goPreferences = (index: number, part: string): void => {
        if (index >= 0) ring(part === 'meaning' ? 'pr-' + index + '-meaning' : part.indexOf('filter') === 0 ? 'pr-' + index : 'f-pr-' + index + '-lookup');
        setTarget({ side: 'work', field: '', step: -1, section: 'preferences', source: index, preference: part });
        if (step !== 'work') {
            setStep('work');
            setVisit((count) => count + 1);
        }
    };

    /**
     * Goes to a territories section: opens its step on it and, for the resources, the card the place names; rings the
     * control its part names (where the territory is read from, what it means, the card for its rows, or the choice). With
     * a modifier (`at`), that value's modifiers dialog opens on it.
     */
    const goTerritories = (side: Side, index: number, part: string, at: number): void => {
        const choice = part === 'noWorksIn' || part === 'noTerritory';
        if (side === 'work') ring(choice ? 'wt-noterritory' : 'f-wt-source');
        else if (choice) ring('tr-noworksin');
        else if (index >= 0) ring(part === 'meaning' ? 'tr-' + index + '-meaning' : part.indexOf('filter') === 0 ? 'tr-' + index : 'f-tr-' + index + '-source');
        setTarget({ side: side, field: '', step: at, section: side === 'resources' ? 'territories' : 'territory', source: index, territory: part });
        if (step !== side) {
            setStep(side);
            setVisit((count) => count + 1);
        }
    };

    /** Goes to the Which section of a table step: opens the step on it, scrolls to the filter, focuses it and rings it. */
    const goWhich = (side: Side): void => {
        ring('which-' + side);
        setTarget({ side: side, field: '', step: -1, section: 'which' });
        if (step !== side) {
            setStep(side);
            setVisit((count) => count + 1);
        }
    };

    // ------------------------------------------------------------ toasts
    /** A toast with Undo stays until it is dismissed or the next change. */
    const closeUndo = (): void => {
        if (!undoToast.current) return;
        dismissToast(undoToast.current);
        undoToast.current = '';
    };
    /** A toast. Its intent is `info`; the toast of an activation with no record needing attention is `success`. */
    const toast = (title: string, body: string, undo: (() => void) | null, intent?: 'success'): void => {
        closeUndo();
        const id = uid + '-toast-' + ++toastCount.current;
        if (undo) undoToast.current = id;
        const action = undo ? (
            <span className={styles.toastActs}>
                <ToastTrigger>
                    <Link
                        onClick={(event) => {
                            // The focus leaves the toast before it closes. Fluent hands the focus of a closed toast that held it to the
                            // newest toast, a moment later: that pulled it out of a control the builder had gone to meanwhile, and
                            // closed a picker opened there. From nowhere, the focus goes back to the footer once the toast is gone.
                            (event.currentTarget as HTMLElement).blur();
                            undoToast.current = '';
                            undone.current = id;
                            undo();
                        }}
                        data-action="undo"
                    >
                        {L.undo}
                    </Link>
                </ToastTrigger>
                <ToastTrigger>
                    <Button appearance="subtle" size="small" icon={<Dismiss12Regular />} aria-label={L.dismiss} data-action="dismiss-toast" />
                </ToastTrigger>
            </span>
        ) : undefined;
        dispatchToast(
            <Toast data-toast-intent={intent || 'info'}>
                <ToastTitle action={action}>{title}</ToastTitle>
                {body ? <ToastBody>{body}</ToastBody> : null}
            </Toast>,
            {
                toastId: id,
                intent: intent || 'info',
                timeout: toastTimeout(!!undo),
                onStatusChange: (event, data) => {
                    if (data.status !== 'unmounted' || undone.current !== id) return;
                    undone.current = '';
                    setTimeout(() => {
                        // Only a focus left nowhere, or in a toast, goes back to the footer: a control the builder has gone to since Undo keeps it (a picker opened meanwhile would close).
                        const active = panel.current ? panel.current.ownerDocument.activeElement : null;
                        if (active && active !== panel.current!.ownerDocument.body && !active.closest('[data-setup-toasts]')) return;
                        focusFirst(['discard-changes', 'discard-draft', 'save']);
                    }, 0);
                },
            },
        );
    };

    // ------------------------------------------------------------ the draft
    /** A step's change to the draft: every control on a step goes through it. */
    const edit = (change: (config: Config) => void): void => {
        const held = modelRef.current;
        if (!held) return;
        closeUndo();
        setAlert(null);
        editsSince.current++;
        // A refusal that names no setting is said once: the next change takes its bar away.
        setRefused((before) => (before && !before.place ? null : before));
        setModel(edited(held, change));
    };
    /** Picking the resource table. With a work table picked, the new table's work list decides whether it stays; until then no check is asked or shown. */
    const onResource = (table: TableInfo): void => {
        const held = modelRef.current;
        const now = held ? configNow(held) : BLANK;
        if (now.resourceTable === table.logicalName) return;
        setCleared('');
        if (now.workTable) {
            fitFor.current = table.logicalName;
            asked.current.check++;
            setCheck(NO_CHECK);
        }
        edit((config) => pickResource(config, table));
    };
    const onWork = (table: TableInfo): void => {
        setCleared('');
        edit((config) => pickWork(config, table));
    };
    const onMode = (mode: string): void => edit((config) => setMode(config, mode, modes));
    const onTravel = (on: boolean): void => edit((config) => setTravel(config, on));
    const onAdjustment = (value: number | null): void => {
        typed.current = true;
        edit((config) => setAdjustment(config, value));
    };
    const onTrip = (digits: string): void => {
        typed.current = true;
        edit((config) => setTrip(config, digits));
    };
    const onTripUnit = (unit: string): void => edit((config) => setTripUnit(config, unit));
    const onCommute = (part: string, digits: string): void => {
        typed.current = true;
        edit((config) => setCommute(config, part, digits));
    };
    /** Saves the draft with the revision last read; a save over a newer draft is refused by the server, and says so. */
    const save = async (quiet: boolean, restored: boolean, activating?: boolean): Promise<boolean> => {
        const held = modelRef.current;
        if (!held || !held.draft) return false;
        closeUndo();
        setAlert(null);
        if (!activating) setBusy('save');
        const request: Record<string, unknown> = { draft: draftDoc(held) };
        if (held.savedRevision) request.expectedDraftRevision = held.savedRevision;
        const answer = await ask(current, SAVE_DRAFT, calendarId, request);
        if (!alive.current) return false;
        if (!activating) setBusy('');
        const revision = answer.ok ? answer.value.draftRevision : undefined;
        if (!answer.ok || typeof revision !== 'string' || !revision) {
            const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'save', L);
            logFailure(SAVE_DRAFT, failed);
            if (restored) focusNext.current = ['discard-changes', 'save'];
            // A save that an activation starts with: the activation says why it stopped, in its one bar.
            saveFailed.current = answer.ok ? UNREADABLE : answer.result;
            if (!activating) setAlert(failed);
            return false;
        }
        // What was sent is what is saved; a change made while the save ran stays on the page as unsaved.
        setModel(Object.assign({}, modelRef.current || held, { saved: copyOf(held.draft), savedRevision: revision, justSaved: !restored }));
        if (restored) {
            focusNext.current = ['discard-draft', 'save'];
            toast(L.draftRestored, '', null);
        }
        else if (!quiet) toast(L.draftSaved, held.active ? L.activeUnchanged : L.unusedYet, null);
        return true;
    };
    const discardChanges = (): void => {
        const before = modelRef.current;
        if (!before) return;
        setAlert(null);
        setModel(withoutChanges(before));
        toast(L.changesDiscarded, '', () => {
            const held = modelRef.current;
            if (!held) return;
            setModel(Object.assign({}, held, { draft: before.draft ? copyOf(before.draft) : null, base: before.base, justSaved: false }));
            focusNext.current = ['discard-changes', 'save'];
            toast(L.changesRestored, '', null);
        });
    };
    /** Discard draft, beside an active setup: the saved draft goes. Undo saves it again; if that save fails, the draft stays on the page as unsaved changes, with the reason. */
    const discardDraft = async (): Promise<void> => {
        const before = modelRef.current;
        if (!before) return;
        closeUndo();
        setAlert(null);
        setBusy('discard');
        const request: Record<string, unknown> = { discard: true };
        if (before.savedRevision) request.expectedDraftRevision = before.savedRevision;
        const answer = await ask(current, SAVE_DRAFT, calendarId, request);
        if (!alive.current) return;
        setBusy('');
        if (!answer.ok) {
            const failed = failureOf(answer.result, 'discard', L);
            logFailure(SAVE_DRAFT, failed);
            setAlert(failed);
            return;
        }
        setModel(withoutDraft(before));
        toast(L.draftDiscarded, L.activeUnchanged, () => {
            const held = modelRef.current;
            if (!held || !before.draft) return;
            setModel(Object.assign({}, held, { draft: copyOf(before.draft), base: before.base, justSaved: false }));
            void save(true, true);
        });
    };

    // The control's root is there once the setup is read: its width is measured then, before the first paint, and again
    // whenever the place the form gives it changes size.
    const shown = !!calendarId && reading === 'ready' && !!model;
    useLayoutEffect(() => {
        const node = panel.current;
        if (!node) return undefined;
        const measure = (): void => setWidth(node.clientWidth);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(node);
        return () => watch.disconnect();
    }, [shown]);

    // The host hears of unsaved changes and of a running save, discard or activation (host.ts, `watch`).
    const unsavedNow = model ? isDirty(model) : false;
    const watch = props.host.watch;
    useEffect(() => {
        if (watch) watch({ busy: busy !== '', unsaved: unsavedNow });
    }, [watch, busy, unsavedNow]);

    // ------------------------------------------------------------ the screen
    if (!calendarId) {
        return (
            <div className={styles.panel} data-setup-page="" data-setup-state="unsaved">
                <div className={styles.block}>{L.saveFirst}</div>
            </div>
        );
    }
    if (reading !== 'ready' || !model) {
        return (
            <div className={styles.panel} data-setup-page="" data-setup-state={reading === 'failed' && failure && isRefusal(failure) ? 'refused' : reading}>
                <div className={styles.block}>
                    {reading === 'failed' && failure ? (
                        isRefusal(failure) ? (
                            <MessageBar intent={failure.code === 'prerequisite_missing' ? 'warning' : 'info'} data-read="refused">
                                <MessageBarBody>{failure.sentence}</MessageBarBody>
                            </MessageBar>
                        ) : (
                            <ReadFail text={failure.sentence} onAgain={load} styles={styles} />
                        )
                    ) : (
                        <ReadWait text={L.readingSetup} styles={styles} />
                    )}
                </div>
            </div>
        );
    }

    // Both lists hold every table the builder can read; the words and the tabs take the picked tables' own names from them.
    const known = resourceList.state === 'done' ? resourceList.tables : workList.tables;
    const names = namesOf(tableOf(known, config.resourceTable), tableOf(known, config.workTable), KEEP_CASE, L);
    const connect = connectOf(picked, !!config.resourceTable, resourceList, workList, check, L, deniedText(connectFailure(!!config.resourceTable, resourceList, workList, check), config.resourceTable || '', config.workTable || '', names, L));
    const labels = stepLabels({ resources: names.resourcesTab, work: names.workTab }, L);
    /** A table's name where the page names it: from the table list, else from its own description, else its logical name. */
    const tableName = (table: string): string => {
        const listed = tableOf(known, table);
        const read = tables[table];
        return (listed && listed.displayName) || (read && read.table && read.table.displayName) || table;
    };
    // The first value that is wrong: nothing is saved until it is fixed, and the footer goes to it. On Connect, Longest
    // trip, by the field's own typed rule; in the two Fields tables, the first To fix of the server's check, in the rows' order.
    const wrongIn = (side: Side, hold: FieldsHold): Wrong | null => {
        const found = picked ? firstWrong(side, config, modes, hold.check) : null;
        return found ? { label: found.field === END_LOCATION ? L.endLocation : L['f_' + found.field] || found.field, go: () => goTableField(side, found.field, found.step) } : null;
    };
    // A Which filter's wrong line comes before its table's fields: the fields are read inside the filter.
    const wrongWhich = (side: Side, hold: WhichHold): Wrong | null => (picked && whichWrong(filterOf(config, side), hold.check, whichKey(side, config)) ? { label: fill(L.whichOf, { records: side === 'resources' ? names.resources : names.works }), go: () => goWhich(side) } : null);
    // A wrong setting of Availability: the first To fix of its check, by its place.
    const availabilityPlace = picked ? availabilityWrong(availability.check, availabilityKey(config)) : '';
    const availabilityTo = availabilityPlace ? placeTarget(availabilityPlace) : null;
    // A field of the break that is empty or wrong, by the page's own rule for it (breakProblems), named by its label: it
    // comes before the server's answer, so Save draft is off as soon as the field is.
    const breakTo = picked && modePlans(modeOf(modes, config.mode)) ? breakWrong(config, L) : null;
    const wrongAvailability: Wrong | null = breakTo ? { label: breakTo.label, go: () => goAvailability(-1, undefined, breakTo.focus) } : availabilityTo && availabilityTo.kind === 'availability' ? { label: L.availability, go: () => goAvailability(availabilityTo.source) } : null;
    // A wrong setting of a skills section: the first To fix of its check, by its place.
    const wrongSkills = (skillSide: SkillSide, hold: SkillsHold): Wrong | null => {
        const to = picked ? placeTarget(skillsWrong(hold.check, skillsKey(config, skillSide))) : null;
        return to && to.kind === 'skills' ? { label: skillSide === 'held' ? L.skills : L.requiredSkills, go: () => goSkills(to.side, to.source, to.part, to.step) } : null;
    };
    // A wrong setting of the preferences: the first To fix of their check, by its place.
    const preferencesTo = picked ? placeTarget(preferencesWrong(preferences.check, preferencesKey(config))) : null;
    const wrongPreferences: Wrong | null = preferencesTo && preferencesTo.kind === 'preferences' ? { label: fill(L.preferencesOf, { Resource: names.resourceTable }), go: () => goPreferences(preferencesTo.index, preferencesTo.part) } : null;
    // A wrong setting of a territories section: the first To fix of its check, by its place.
    const wrongTerritories = (side: Side, hold: { check: typeof resourceTerritories.check }): Wrong | null => {
        const to = picked ? placeTarget(territoriesWrong(hold.check, territoriesKey(config, side))) : null;
        return to && to.kind === 'territories' ? { label: side === 'resources' ? L.territories : L.territory, go: () => goTerritories(to.side, to.index, to.part, to.step) } : null;
    };
    const wrong: Wrong | null = tripShown(config, modes) && adjustmentWrong(config) ? { label: L.travelTimeAdjustment, go: () => goField('adjustment') } : tripShown(config, modes) && tripWrong(config) ? { label: fill(L.longestTrip, { work: names.work }), go: () => goField('trip') } : tripShown(config, modes) && commuteWrong(config, COMMUTE_PARTS[0]) ? { label: L.commuteStart, go: () => goField(COMMUTE_PARTS[0]) } : tripShown(config, modes) && commuteWrong(config, COMMUTE_PARTS[1]) ? { label: L.commuteEnd, go: () => goField(COMMUTE_PARTS[1]) } : wrongWhich('resources', resourceWhich) || wrongIn('resources', resourceFields) || wrongAvailability || wrongSkills('held', heldSkills) || wrongTerritories('resources', resourceTerritories) || wrongWhich('work', workWhich) || wrongIn('work', workFields) || wrongPreferences || wrongSkills('required', requiredSkills) || wrongTerritories('work', workTerritories);
    // The tabs' states and the heading's badges, from Connect's check and the two tables' checks.
    const modeNow = modeOf(modes, config.mode);
    const whichKinds: Record<Side, StateKind | ''> = { resources: whichState(filterOf(config, 'resources'), resourceWhich.check, whichKey('resources', config)).kind, work: whichState(filterOf(config, 'work'), workWhich.check, whichKey('work', config)).kind };
    const tableStates: Record<Side, StateKind> = { resources: tableStepState('resources', modeNow, connect.kind, resourceFields.check, whichKinds.resources, availabilityState(availability.check, availabilityKey(config)).kind, skillsState(heldSkills.check, skillsKey(config, 'held'), skillSourcesOf(config, 'held').length).kind, undefined, territoriesState(resourceTerritories.check, territoriesKey(config, 'resources'), territoriesSet(config, 'resources')).kind), work: tableStepState('work', modeNow, connect.kind, workFields.check, whichKinds.work, undefined, skillsState(requiredSkills.check, skillsKey(config, 'required'), skillSourcesOf(config, 'required').length).kind, preferencesState(preferences.check, preferencesKey(config), preferencesOf(config).length).kind, territoriesState(workTerritories.check, territoriesKey(config, 'work'), territoriesSet(config, 'work')).kind) };
    // Review's check as the footer reads it: Activate is on only when the server says the draft on the page can be activated.
    const reviewNow = review.check.key === reviewKey ? review.check : NO_WHOLE;
    // The heading's health. With None the two Fields checks say it. In a mode that plans a record can be not ready through
    // Availability, Skills or a territory, and a record with two problems counts once: only the whole check counts so,
    // and the heading reads its counts while the page holds its answer for the draft as it stands; otherwise it says
    // nothing of the records (a first draft reads Draft). No sum over the sections (agent call, delegated 2026-11-16).
    const health = modePlans(modeNow) ? wholeHealth(reviewNow) : healthOf(connect.kind, tableStates.resources, tableStates.work, fieldsState(resourceFields.check).notReady + fieldsState(workFields.check).notReady);
    const firstFix = reviewNow.answer ? reviewNow.answer.problems.filter((problem) => problem.kind === 'toFix')[0] : undefined;
    const reviewFoot: ReviewFoot | null = !picked
        ? null
        : {
              state: reviewNow.state === 'failed' ? 'failed' : reviewNow.state !== 'done' ? 'checking' : 'done',
              toSet: reviewNow.answer ? reviewNow.answer.toSet : 0,
              toFix: reviewNow.answer ? reviewNow.answer.toFix : 0,
              label: firstFix ? placeLabel(firstFix.place, names, L) : '',
              canActivate: !!reviewNow.answer && reviewNow.answer.canActivate,
              refused: barOpen && refused ? placeLabel(refused.place, names, L) : '',
              repair: '',
          };
    // The heading while Review's check of the setup on the page runs, and after it failed: no state of an older check
    // shows (setup-pages.md sections 3 and 4). A first draft reads Draft, an active setup Active with no tick.
    const reviewUnsure = review.check.state === 'failed' || (step === 'review' && picked && reviewNow.state !== 'done');
    // Needs repair: one error bar that names the first setting the active setup can no longer read, with a link to it.
    const repair = model.active ? repairBar(model.repair, names, L, DATE_LOCALES[LANG]) : null;
    if (reviewFoot && repair && repair.label && !model.draft) reviewFoot.repair = repair.label;
    const dirty = isDirty(model);
    // A section's check of the draft as it stands is running: its last answer is of an older draft, so the footer waits for the new one.
    const checking = picked && (checkRuns(availability.check, availabilityKey(config)) || checkRuns(heldSkills.check, skillsKey(config, 'held')) || checkRuns(requiredSkills.check, skillsKey(config, 'required')) || checkRuns(preferences.check, preferencesKey(config)) || checkRuns(resourceTerritories.check, territoriesKey(config, 'resources')) || checkRuns(workTerritories.check, territoriesKey(config, 'work')));
    // A section's check of the draft as it stands failed: the footer says so, and never names an older answer's setting.
    const unchecked = picked && (checkFailed(availability.check, availabilityKey(config)) || checkFailed(heldSkills.check, skillsKey(config, 'held')) || checkFailed(requiredSkills.check, skillsKey(config, 'required')) || checkFailed(preferences.check, preferencesKey(config)) || checkFailed(resourceTerritories.check, territoriesKey(config, 'resources')) || checkFailed(workTerritories.check, territoriesKey(config, 'work')));
    const foot = footerOf(step, model, connect, picked, wrong, busy !== '', labels, L, reviewFoot, checking, unchecked);
    const idOf = (short: string): string | undefined => (short ? uid + '-' + short : undefined);
    /** A tab opens on its first section, every time: its body is drawn anew on each visit. */
    const go = (to: StepKey): void => {
        setStep(to);
        setVisit((count) => count + 1);
    };
    // What the steps' parts read: a missing field of the step shown is quiet until it was touched or the step tried.
    const reveal: Reveal = { quiet: (key) => !revealShows(revealed, step, key), touch: (key) => setRevealed((now) => touchedField(now, step, key)) };
    const fieldEvents = revealHandlers(reveal.touch);
    const tried = (pages: readonly StepKey[]): void => setRevealed((now) => triedPages(now, pages));
    /** A step tab: one that needs Connect's picks, opened before they are made, counts as a try to go on from Connect. */
    const goTab = (to: StepKey): void => {
        if (to !== 'connect' && !picked) tried(['connect']);
        go(to);
    };
    const toConnect = (): void => {
        focusNext.current = ['connect'];
        tried(['connect']);
        go('connect');
    };
    /** Goes to the control a problem's place names: a field of Connect, a Which section, or a field of a table step. */
    const goPlace = (place: string): void => {
        const to = placeTarget(place);
        if (!to) return;
        if (to.kind === 'connect') goField(to.field);
        else if (to.kind === 'which') goWhich(to.side);
        else if (to.kind === 'availability') goAvailability(to.source);
        else if (to.kind === 'skills') goSkills(to.side, to.source, to.part, to.step);
        else if (to.kind === 'preferences') goPreferences(to.index, to.part);
        else if (to.kind === 'territories') goTerritories(to.side, to.index, to.part, to.step);
        else goTableField(to.side, to.field, to.step);
    };
    /** The link of the Needs repair bar: it starts a draft of the active setup and goes to the setting to change. */
    const goRepair = (place: string): void => {
        const held = modelRef.current;
        if (held && !held.draft) {
            closeUndo();
            setAlert(null);
            setModel(draftStarted(held));
        }
        goPlace(place);
    };
    /** "Add a match" on Review: the field's modifiers open on a match for the value that has none. */
    const goMatch = (side: Side, field: string, at: number, unmatched: FixedDoc): void => {
        ring('f-' + field);
        setTarget({ side: side, field: field, step: at, match: unmatched });
        setStep(side);
        setVisit((count) => count + 1);
    };
    /** "and n more" under a value: Review opens on All records, on that cause. */
    const goCause = (side: Side, cause: CauseDoc): void => {
        setAllCause({ side: side, cause: cause });
        go('review');
    };
    /** Every check of the page, asked again: after a refused activation they say what the server found. */
    const recheck = (): void => {
        setTick((count) => count + 1);
        resourceFields.again();
        workFields.again();
        resourceWhich.again();
        workWhich.again();
        availability.again();
        heldSkills.again();
        requiredSkills.again();
        preferences.again();
        resourceTerritories.again();
        workTerritories.again();
        review.again();
    };
    /**
     * Activate: one deliberate action. Unsaved changes are saved first; then chr_AdapterActivate checks everything again
     * on the server and writes the active setup, called again while it answers a continuation (nothing is written until
     * the end). A refusal shows one error bar that says why, names the field and goes to it; the earlier setup stays active.
     */
    const activate = async (): Promise<void> => {
        const held = modelRef.current;
        if (!held || !held.draft || busy) return;
        closeUndo();
        setAlert(null);
        setRefused(null);
        setBusy('activate');
        if (isDirty(held) && !(await save(true, false, true))) {
            if (!alive.current) return;
            // The changes could not be saved, so nothing was activated: the bar says why.
            editsSince.current = 0;
            setRefused(activationRefusal(saveFailed.current, names, L, DATE_LOCALES[LANG]));
            setBusy('');
            return;
        }
        const now = modelRef.current as Model;
        const sent = copyOf(now.draft as Config);
        // What Review's check of this draft said of its records: with none needing attention the toast is a success.
        const clean = !!reviewNow.answer && reviewNow.answer.canActivate && attentionOf(reviewNow.answer) === 0;
        const request: Record<string, unknown> = { draft: draftDoc(now) };
        if (now.savedRevision) request.expectedDraftRevision = now.savedRevision;
        let continuation = '';
        for (;;) {
            const answer = await ask(current, ACTIVATE, calendarId, continuation ? Object.assign({}, request, { continuation: continuation }) : request);
            if (!alive.current) return;
            const done = answer.ok ? activatedOf(answer.value) : null;
            // A continuation that stands still would be asked without end.
            if (!answer.ok || !done || (done.continuation && done.continuation === continuation)) {
                const refusal = activationRefusal(answer.ok ? UNREADABLE : answer.result, names, L, DATE_LOCALES[LANG]);
                console.warn('[Chrona] Setup: ' + ACTIVATE + ' failed: ' + refusal.code);
                editsSince.current = 0;
                setRefused(refusal);
                setBusy('');
                recheck();
                return;
            }
            if (!done.continuation) {
                setModel(activatedModel(sent, done.revision, done.activatedOn));
                setBusy('');
                // In a mode that plans the toast says what the setup now does (the prototype's second line).
                toast(fill(L.rvIsActive, { name: name }), modePlans(modeOf(modes, sent.mode)) ? L.rvRunsUse : '', null, clean ? 'success' : undefined);
                return;
            }
            continuation = done.continuation;
        }
    };
    /** How many records a table's Which filter leaves out, as its own check counted them; 0 with no filter, and while it is not counted. */
    const leftOut = (side: Side, hold: WhichHold): number => {
        const counted = hold.check.answer;
        return isMatching(filterOf(config, side)) && hold.check.state === 'done' && hold.check.key === whichKey(side, config) && counted && counted.matching !== null && counted.total !== null ? counted.total - counted.matching : 0;
    };
    /** Next saves the draft when there are changes, then goes on; a save that fails stays on the step and says why. On Review the primary is Activate. */
    const onPrimary = async (): Promise<void> => {
        if (foot.primary.kind === 'activate') {
            if (foot.primary.enabled) {
                await activate();
                return;
            }
            // Activate is off and was pressed: every step shows what is missing, and the first missing field takes the focus.
            if (busy) return;
            tried(STEPS);
            const firstSet = reviewNow.answer && reviewNow.answer.toFix === 0 ? reviewNow.answer.problems.filter((problem) => problem.kind === 'toSet')[0] : undefined;
            if (!picked) goField(connectMissing(config)[0] || 'resource-table');
            else if (firstSet && reviewNow.state === 'done') goPlace(firstSet.place);
            return;
        }
        if (foot.primary.kind !== 'next' || !foot.primary.to || busy) return;
        // Next was pressed: the step shows every field still missing from now on.
        tried([step]);
        if (!foot.primary.enabled) {
            // Next is off on Connect: the first pick still missing takes the focus.
            const first = connectMissing(config)[0];
            if (first) goField(first);
            return;
        }
        const to = foot.primary.to;
        if (isDirty(model) && !wrong && !(await save(true, false))) return;
        go(to);
    };

    return (
        <div className={styles.panel} ref={panel} onPointerDownCapture={notePointerDown} data-setup-page="" data-setup-state="ready">
            <div className={styles.heading}>
                <div>
                    <div className={styles.titleRow}>
                        <span className={styles.titleIcon} aria-hidden="true"><PlugConnected20Regular /></span>
                        <h2 className={styles.title} data-setup-title="">{L.product}</h2>
                    </div>
                    <span className={styles.meta}>{L.meta}</span>
                </div>
                <div className={styles.headTools}>
                <div className={styles.badges} aria-live="polite" data-setup-badges="">
                    {badgesOf(model, L, reviewUnsure ? null : health, wholeHealth(beside.check)).map((badge) => (
                        <Badge key={badge.key} appearance="tint" color={badge.color} icon={badge.icon === 'fix' ? <ErrorCircle12Filled /> : badge.icon === 'attention' ? <Warning12Filled /> : badge.icon === 'done' ? <CheckmarkCircle12Filled /> : undefined} data-badge={badge.key}>
                            {badge.text}
                        </Badge>
                    ))}
                </div>
                {/* Refresh: while the lists are read again the button says so and stays where the focus is. Its tooltip, which is its accessible description too, says what is read again. */}
                <Tooltip content={L.refreshTables} relationship="description" withArrow><Button appearance="subtle" size="small" icon={resourceList.state === 'loading' ? <Spinner size="extra-tiny" /> : <ArrowClockwise16Regular />} disabled={busy !== ''} disabledFocusable={resourceList.state === 'loading'} onClick={() => { if (resourceList.state !== 'loading') refresh(); }} data-action="refresh-tables">{L.refresh}</Button></Tooltip>
                </div>
            </div>
            {/* The draft's notice sits over the step tabs, under the title row, on every step (Matt 2026-11-25: "the editing draft note should be above the tabs not in the settings area"). A refusal or a repair shows in its place, under the tabs. */}
            {!refused && !repair && model.active && model.draft ? (
                <MessageBar className={mergeClasses(styles.bar, styles.barOverTabs)} intent="info" data-bar="draft">
                    <MessageBarBody>
                        <MessageBarTitle>{L.editingDraft}</MessageBarTitle>
                        {L.activeKeeps}
                    </MessageBarBody>
                    {step !== 'review' ? (
                        <MessageBarActions>
                            <Button size="small" onClick={() => go('review')} data-action="review-changes">{L.reviewChanges}</Button>
                        </MessageBarActions>
                    ) : null}
                </MessageBar>
            ) : null}
            {/* Left, Right, Home and End move between the tabs: Fluent's TabList moves the focus, and the tab that takes it opens. */}
            <TabList className={styles.tabs} size={tabSizeAt(width)} selectedValue={step} selectTabOnFocus disabled={busy === 'activate'} onTabSelect={(event, data) => goTab(data.value as StepKey)} aria-label={L.steps}>
                {STEPS.map((key, index) => {
                    const checked = stepState(key, model, connect.kind, tableStates);
                    // After a failed check of the whole setup no state from an older check shows: Not checked where it would read Needs attention or Done.
                    const kind: StateKind = review.check.state === 'failed' && key !== 'review' && (checked === 'done' || checked === 'attention') ? 'unchecked' : checked;
                    return (
                        <Tab key={key} value={key} id={uid + '-tab-' + key} aria-controls={uid + '-panel'} icon={<StateMark kind={kind} number={index + 1} styles={styles} />} data-step-tab={key} data-step-state={kind}>
                            {labels[key]}
                            <span className={styles.hidden}> ({stateWord(kind, L)})</span>
                        </Tab>
                    );
                })}
            </TabList>
            {refused ? (
                <MessageBar className={styles.bar} intent="error" data-bar="refused" data-refused={refused.code}>
                    <MessageBarBody>
                        <MessageBarTitle>{L.rvNotActivated}</MessageBarTitle>
                        {refused.text}
                    </MessageBarBody>
                    {refused.place ? (
                        <MessageBarActions>
                            <Button size="small" onClick={() => goPlace(refused.place)} data-action="go-refused">{fill(L.goTo, { label: placeLabel(refused.place, names, L) })}</Button>
                        </MessageBarActions>
                    ) : null}
                </MessageBar>
            ) : repair ? (
                <MessageBar className={styles.bar} intent="error" data-bar="repair" data-repair-count={model.repair.length}>
                    <MessageBarBody>
                        <MessageBarTitle>{L.repairTitle}</MessageBarTitle>
                        {repair.text}
                        {/* The others are listed on Review, each with its own link. */}
                        {repair.more > 0 ? <>{' '}{step === 'review' ? <span data-repair-more="">{repairMoreText(repair.more, L)}</span> : <Link as="button" onClick={() => go('review')} data-action="repair-more" data-repair-more="">{repairMoreText(repair.more, L)}</Link>}</> : null}
                    </MessageBarBody>
                    {repair.place ? (
                        <MessageBarActions>
                            <Button size="small" onClick={() => goRepair(repair.place)} data-action="go-repair">{fill(L.goTo, { label: repair.label })}</Button>
                        </MessageBarActions>
                    ) : null}
                </MessageBar>
            ) : null}
            {/* `data-setup-body` names the step's part for a host that frames the page (Scheduler settings in the board's dialog scrolls it alone). */}
            <div className={styles.bodyWrap} aria-busy={busy === 'activate' ? true : undefined} data-setup-body="" {...fieldEvents}>
            <div role="tabpanel" id={uid + '-panel'} aria-labelledby={uid + '-tab-' + step} key={step + ':' + visit}>
                <RevealContext.Provider value={reveal}><LevelReadsContext.Provider value={levelReads}>{step === 'connect' ? <ConnectStep config={config} names={names} zone={zone} resourceList={resourceList} workList={workList} check={check} cleared={cleared} flash={flash} onResource={onResource} onWork={onWork} onResourceList={loadResources} onWorkList={loadWork} onCheck={runCheck} modes={modes} onMode={onMode} onTravel={onTravel} onAdjustment={onAdjustment} onTrip={onTrip} onTripUnit={onTripUnit} onCommute={onCommute} styles={styles} /> : step === 'review' ? <ReviewStep picked={picked} plans={modePlans(modeNow)} onConnect={toConnect} config={config} names={names} labels={labels} modes={modes} live={!!model.active && !model.draft} editing={!!model.active && !!model.draft} since={sinceText(model.activatedOn, zone, DATE_LOCALES[LANG] || 'en-GB', L)} check={reviewNow.state === 'idle' && picked ? Object.assign({}, NO_WHOLE, { state: 'loading' as ReadState }) : reviewNow} onAgain={review.again} calendarId={calendarId} current={current} draft={draftNow} leftOut={{ resources: leftOut('resources', resourceWhich), work: leftOut('work', workWhich) }} barPlace={refused ? (barOpen ? refused.place : '') : repair ? repair.place : ''} onPlace={goPlace} onMatch={goMatch} onSourceMatch={goAvailability} opened={allCause} onOpened={() => setAllCause(null)} tableName={tableName} styles={styles} /> : <TableStep onMore={goCause} step={step} config={config} names={names} modes={modes} picked={picked} tables={tables} onReadTable={readTable} tableName={tableName} calendarId={calendarId} current={current} draft={draftNow} edit={edit} onConnect={toConnect} fields={step === 'resources' ? resourceFields : workFields} which={step === 'resources' ? resourceWhich : workWhich} availability={availability} skills={step === 'resources' ? heldSkills : requiredSkills} preferences={preferences} territories={step === 'resources' ? resourceTerritories : workTerritories} onTerritory={goPlace} onToast={(title, undo) => toast(title, '', undo)} conditions={conditions} onCondition={readCondition} recordNames={recordNames} searchRecords={searchRecords} onTyping={() => { if (step === 'resources') { resourceWhich.typing(); resourceFields.typing(); workFields.typing(); availability.typing(); preferences.typing(); resourceTerritories.typing(); } else { workWhich.typing(); workFields.typing(); preferences.typing(); workTerritories.typing(); } }} onWhich={goWhich} onField={(side, field) => goTableField(side, field, -1)} target={target} onTarget={() => setTarget(null)} flash={flash} styles={styles} />}</LevelReadsContext.Provider></RevealContext.Provider>
            </div>
            {busy === 'activate' ? (
                <div className={mergeClasses(styles.veil, styles.bodyVeil)} role="status" data-veil="activating">
                    <Spinner size="small" label={L.rvActivating} labelPosition="after" />
                </div>
            ) : null}
            </div>
            <div ref={inView.bar} className={mergeClasses(styles.footer, dirty && styles.footerDirty, inView.over && styles.footerOver)} data-footer="">
                {busy === 'activate' ? null : busy ? (
                    <div className={styles.status} role="status" aria-busy="true" data-footer-busy="">
                        <Spinner size="extra-tiny" label={busy === 'save' ? L.savingDraft : L.discardingDraft} labelPosition="after" />
                    </div>
                ) : alert ? (
                    <div className={styles.status} role="alert" data-footer-alert="">
                        <span className={styles.bad}><ErrorCircle16Filled /></span>
                        <span className={styles.statusText} title={alert.sentence}>{alert.sentence}</span>
                    </div>
                ) : null}
                <div className={styles.footerRow}>
                    <span className={styles.status} aria-live="polite" data-footer-status="">
                        {foot.status && foot.status.tone === 'bad' ? <span className={styles.bad}><ErrorCircle16Filled /></span> : null}
                        {foot.status && foot.status.wait ? <span id={idOf(foot.status.id)} aria-busy="true" data-footer-checking=""><Spinner size="extra-tiny" label={foot.status.text} labelPosition="after" /></span> : foot.status ? <span id={idOf(foot.status.id)} className={styles.statusText} title={foot.status.text}>{foot.status.text}</span> : null}
                        {foot.link === 'discardChanges' ? <Link className={styles.statusLink} onClick={discardChanges} data-action="discard-changes">{L.discardChanges}</Link> : null}
                        {foot.link === 'goToIt' && wrong ? <Link className={styles.statusLink} onClick={wrong.go} aria-label={fill(L.goTo, { label: wrong.label })} data-action="go-to-it">{L.goToIt}</Link> : null}
                        {foot.link === 'discardDraft' ? <Link className={styles.statusLink} disabled={busy !== ''} onClick={() => void discardDraft()} data-action="discard-draft">{L.discardDraft}</Link> : null}
                    </span>
                    {/* A button that is off and still takes the focus passes no click on (Fluent's disabledFocusable): its press is heard here, on the way down. */}
                    <div className={styles.actions} onClickCapture={(event) => { const hit = (event.target as Element).closest('button[aria-disabled="true"]'); if (hit && (hit.getAttribute('data-action') === 'next' || hit.getAttribute('data-action') === 'activate')) void onPrimary(); }}>
                        {foot.back ? <Button disabled={busy === 'activate'} onClick={() => foot.back && go(foot.back)} data-action="back">{L.back}</Button> : null}
                        <Button disabled={!foot.save.enabled && !foot.save.describedBy} disabledFocusable={!foot.save.enabled && !!foot.save.describedBy} aria-describedby={idOf(foot.save.describedBy)} onClick={() => { if (foot.save.enabled) { tried([step]); void save(false, false); } }} data-action="save">{L.saveDraft}</Button>
                        <Button appearance="primary" disabledFocusable={!foot.primary.enabled} aria-describedby={idOf(foot.primary.describedBy)} onClick={() => void onPrimary()} data-action={foot.primary.kind}>{foot.primary.text}</Button>
                    </div>
                </div>
            </div>
            <div ref={inView.end} aria-hidden="true" data-footer-end="" />
            <Toaster toasterId={toasterId} data-setup-toasts="" position="bottom-end" offset={{ horizontal: 24, vertical: 88 }} />
        </div>
    );
};
