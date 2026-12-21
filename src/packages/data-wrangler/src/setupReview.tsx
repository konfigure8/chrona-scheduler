import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Dialog, DialogSurface, Dropdown, Link, Option, Spinner, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, mergeClasses, useId } from '@fluentui/react-components';
import { CheckmarkCircle16Filled, CheckmarkCircle20Filled, ChevronDown16Regular, ChevronRight16Regular, Circle16Regular, Circle20Regular, Dismiss12Regular, ErrorCircle12Filled, ErrorCircle16Filled, ErrorCircle20Filled, Open12Regular, Warning12Filled, Warning16Filled, Warning16Regular, Warning20Filled } from '@fluentui/react-icons';
import { L, LANG, fill } from './setupWords';
import { NOBODY_HOLDS, SKILL_PLACE, parameterOf, LIST_COLUMN_WORDS, LIST_NARROW_WIDTH, MEANING_WORDS, PLACE_WORK_TERRITORY, TERRITORY_MEANING_WORDS, lineCell, listColumns, territoryGroups, territoryRecordText, workTerritoryOf, validityText, DATE_LOCALES, NO_FILTER, NO_WHOLE, RECORD_WORDS, SIDE_KEY, canonical, causeText, changeLabel, failureOf, fieldCodeKnown, fieldGroups, filterCodeKnown, listRequest, matchFixOf, placeLabel, placeOf, placeStillWrong, placeTarget, recordDetailOf, recordPageOf, recordProblemText, reviewAnswerOf, reviewLine, saidMissing, saidText, setupProblemText, shownText, travelSaid, valueOf } from './setupLogic';
import type { CauseDoc, ChangesDoc, Config, DraftDoc, Failure, FieldInfo, FieldRow, FixedDoc, ListFilter, ModeInfo, Names, ProblemGroup, ReadState, RecordDetailDoc, RecordLineDoc, RecordPage, SaidDoc, Side, StepKey, WholeCheck } from './setupLogic';
import { BELOW, CHECK_DRAFT, Info, LIST, NeedConnect, ReadFail, ReadWait, SearchInput, UNREADABLE, Under, ask, logFailure } from './setupShell';
import type { Actions, Styles } from './setupShell';
import { openRecord } from './setupConnect';
import { useSetupHost } from './host';

// Step 4, Review (setup-pages.md section 11): what the server's check of the whole draft found. The step draws the
// check's answer and works nothing out itself (decision D1): the status line, the two tiles, what the draft changes
// against the active setup, what is left before activating, the records that need attention by cause, every record of
// both tables in pages of five, and one record in its dialog.
//
// Calls: opening Review checks the whole draft once (chr_AdapterCheckDraft, scope `draft`), and once more for each
// continuation while the passes over the records go on. "Show all records" reads the first page of each table (one call
// each, and one more for each continuation while its numbers are counted); a search once the typing rests, a status, a
// cause or "Show more" reads one page of one table. A record's name reads that record (one call). Nothing is read twice
// for the same draft and the same filters.

/**
 * The check of the whole draft (chr_AdapterCheckDraft, scope `draft`) for one configuration, kept by the page: Review's
 * own check, asked each time Review opens (`key` holds the visit), and the active setup's check beside a draft, asked
 * once for each active revision. While it is off it asks nothing and keeps what it last answered. An answer older than
 * the last request is dropped; a failure is a failed check, never "ready" (AGENTS.md section 0.1). Every planning mode
 * is checked whole, as None is.
 */
export function useWholeCheck(on: boolean, key: string, draft: () => DraftDoc, calendarId: string, current: () => Actions): { check: WholeCheck; again: () => void } {
    const [check, setCheck] = useState<WholeCheck>(NO_WHOLE);
    const [tick, setTick] = useState(0);
    const asked = useRef(0);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    useEffect(() => {
        if (!on) return;
        const mine = ++asked.current;
        const forKey = key;
        const body = draft();
        setCheck({ state: 'loading', key: forKey, answer: null, failure: null });
        const round = (continuation: string): void => {
            const request: Record<string, unknown> = { draft: body, scope: { draft: true }, sequence: mine };
            if (continuation) request.continuation = continuation;
            void ask(current, CHECK_DRAFT, calendarId, request).then((answer) => {
                if (!alive.current || mine !== asked.current) return;
                const next = answer.ok ? reviewAnswerOf(answer.value) : null;
                // A continuation that stands still would be asked without end.
                if (!answer.ok || !next || (next.continuation && next.continuation === continuation)) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                    logFailure(CHECK_DRAFT, failed);
                    setCheck({ state: 'failed', key: forKey, answer: null, failure: failed });
                    return;
                }
                next.problems.forEach((problem) => {
                    if (!fieldCodeKnown(problem.code) && !filterCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
                });
                next.groups.forEach((group) => {
                    if (!RECORD_WORDS[group.code]) console.warn('[Chrona] Setup: no words for the record problem ' + group.code + ' at ' + group.place);
                });
                setCheck({ state: next.continuation ? 'loading' : 'done', key: forKey, answer: next, failure: null });
                if (next.continuation) round(next.continuation);
            });
        };
        round('');
    }, [on, key, tick]);
    return { check: check, again: () => setTick((count) => count + 1) };
}

/** A failed check or read of records, where Review shows it: missing access and no answer in the page's own words. */
export function reviewFailText(failure: Failure, table: string): string {
    if (failure.kind === 'denied') return table ? fill(L.recordsDenied, { table: table }) : L.tablesDenied;
    if (failure.kind === 'down') return table ? fill(L.recordsUnread, { table: table }) : L.rvUnchecked;
    return failure.sentence;
}
/** A record's status in the tiles' words: Ready, Not ready, or Waiting on setup while setup problems remain. */
export function StatusBadge(props: { status: string; className?: string }) {
    if (props.status === 'ready') return <Badge className={props.className} appearance="tint" color="success" data-record-status="ready">{L.rvReadyWord}</Badge>;
    if (props.status === 'notReady') return <Badge className={props.className} appearance="tint" color="warning" icon={<Warning12Filled />} data-record-status="notReady">{L.rvNotReady}</Badge>;
    return <Badge className={props.className} appearance="tint" color="informative" data-record-status="waiting">{L.rvWaiting}</Badge>;
}
/** A spinner over the part that waits: what was there stays under it, and the frame does not move. */
export function Veil(props: { text: string; marker: string; styles: Styles }) {
    return (
        <div className={props.styles.veil} role="status" aria-busy="true" data-veil={props.marker}>
            <Spinner size="tiny" label={props.text} labelPosition="after" />
        </div>
    );
}

export type RecordOpen = { side: Side; id: string; name: string };
export type RecordsRead = { state: ReadState; page: RecordPage | null; records: RecordLineDoc[]; more: ReadState; failure: Failure | null };
export const NO_RECORDS: RecordsRead = { state: 'idle', page: null, records: [], more: 'idle', failure: null };

/**
 * One table's records in All records: a search by the start of the name, a status filter, the cause as a chip that
 * removes it, how many show, and five records to a page. Every record, its status, its causes and its values are the
 * server's. Every column is kept at every width (setup-pages.md section 11): the table is as wide as its columns need
 * and scrolls sideways inside its own wrapper, the name column stays in view, and when the list's own width is narrow
 * the status badge moves under the name. Nothing else on the page scrolls sideways.
 */
export function RecordList(props: {
    side: Side;
    heading: string;
    nameHeader: string;
    table: string;
    names: Names;
    /** The draft the list is read for: a new check reads the list again. */
    readKey: string;
    /** Setup problems remain: every record waits, and no status or cause is asked for. */
    waiting: boolean;
    leftOut: number;
    /** The setup reads a territory for this table's records (the work item's one territory). */
    territory: boolean;
    /** The draft's configuration and the modes: which value columns the list has, and what an unset field says. */
    config: Config;
    modes: ModeInfo[];
    filter: ListFilter;
    onFilter: (filter: ListFilter) => void;
    draft: () => DraftDoc;
    calendarId: string;
    current: () => Actions;
    onOpen: (record: RecordOpen) => void;
    styles: Styles;
}) {
    const s = props.styles;
    const side = props.side;
    const on = SIDE_KEY[side];
    const uid = useId('records');
    const [read, setRead] = useState<RecordsRead>(NO_RECORDS);
    /** The list carries a count of skills: the table has a skill source and no setup problem is left. */
    const skilled = read.records.filter((record) => typeof record.skills === 'number').length > 0;
    /** The list carries each work item's preferences: a preference is finished and no setup problem is left. */
    const preferred = read.records.filter((record) => !!record.preferences).length > 0;
    /** The list carries each resource's territories: a card is finished and no setup problem is left. */
    const placed = read.records.filter((record) => !!record.territories).length > 0;
    /** The work item's territory shows once the setup reads one and no setup problem is left; a work item with none shows a dash. */
    const located = props.territory && !props.waiting && read.state === 'done';
    /** The columns after Name and Status: the mode's value columns, and the counts the list carries. */
    const columns = listColumns(side, props.config, props.modes, { skills: skilled, preferences: preferred, territories: placed, territory: located });
    const words = { resource: props.names.resource, resources: props.names.resources, work: props.names.work, works: props.names.works };
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    /** The list's own width, measured: the control sizes to the place a form gives it, so no layout reads the window. */
    const frame = useRef<HTMLDivElement | null>(null);
    const [narrow, setNarrow] = useState(false);
    useEffect(() => {
        const node = frame.current;
        if (!node) return undefined;
        const measure = (): void => setNarrow(node.clientWidth > 0 && node.clientWidth < LIST_NARROW_WIDTH);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(node);
        return () => watch.disconnect();
    }, []);
    /** The box's own text: the list is asked once the typing rests. */
    const [typed, setTyped] = useState(props.filter.text);
    /** Every record in scope, as the last list with no search counted them. */
    const [total, setTotal] = useState<number | null>(null);
    const asked = useRef(0);
    const alive = useRef(true);
    const filter = props.filter;
    const filterKey = canonical({ text: filter.text, status: props.waiting ? '' : filter.status, cause: props.waiting || !filter.cause ? null : { code: filter.cause.code, place: filter.cause.place, unmatched: filter.cause.unmatched, parameters: filter.cause.parameters } });
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    useEffect(() => setTyped(filter.text), [filter.text]);
    useEffect(() => {
        if (typed === filter.text) return undefined;
        const timer = setTimeout(() => props.onFilter(Object.assign({}, filter, { text: typed })), 400);
        return () => clearTimeout(timer);
    }, [typed]);

    /** One page: the first of the list as it is filtered, or the page after the last one read. */
    const readPage = (after: string): void => {
        const mine = ++asked.current;
        const first = !after;
        const body = props.draft();
        setRead((before) => (first ? Object.assign({}, before, { state: 'loading', more: 'idle', failure: null }) : Object.assign({}, before, { more: 'loading', failure: null })));
        const round = (continuation: string): void => {
            const request: Record<string, unknown> = { draft: body, scope: { draft: true }, sequence: mine, list: listRequest(on, filter, props.waiting, after) };
            if (continuation) request.continuation = continuation;
            void ask(props.current, CHECK_DRAFT, props.calendarId, request).then((answer) => {
                if (!alive.current || mine !== asked.current) return;
                const page = answer.ok ? recordPageOf(answer.value, on, first) : null;
                if (!answer.ok || !page || (page.continuation && page.continuation === continuation)) {
                    const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                    logFailure(CHECK_DRAFT, failed);
                    setRead((before) => (first ? { state: 'failed', page: null, records: [], more: 'idle', failure: failed } : Object.assign({}, before, { more: 'failed', failure: failed })));
                    return;
                }
                if (first) {
                    setRead({ state: 'done', page: page, records: page.records, more: 'idle', failure: null });
                    if (!filter.text && page.named !== null) setTotal(page.named);
                    if (page.continuation) round(page.continuation);
                } else setRead((before) => ({ state: 'done', page: Object.assign({}, before.page as RecordPage, { next: page.next }), records: before.records.concat(page.records), more: 'idle', failure: null }));
            });
        };
        round('');
    };
    useEffect(() => readPage(''), [props.readKey, filterKey]);

    const page = read.page;
    const counting = !!page && !!page.continuation;
    const narrowed = !!filter.text || (!props.waiting && (!!filter.status || !!filter.cause));
    const shown = read.records.length;
    const box = useRef<HTMLInputElement | null>(null);
    const waits = read.state === 'loading' || read.state === 'idle';
    let empty = '';
    if (read.state === 'done' && page && shown === 0 && !counting) {
        if (page.blocked) empty = L.rvListBlocked;
        else if (total === 0) empty = props.leftOut > 0 ? L.rvNoneInScope : L.recordsNone;
        else if (filter.text && page.named === 0) empty = fill(L.sampleNone, { text: filter.text });
        else empty = L.rvNoneMatch;
    }
    return (
        <div ref={frame} className={s.paneBody} data-all={side} data-all-layout={narrow ? 'narrow' : 'wide'} data-list={read.state} data-list-count={shown} data-list-matching={page && page.matching !== null ? page.matching : ''}>
            <h4 className={s.subtitle} data-all-heading="">
                {total === null ? props.heading : fill(L.rvCountOf, { records: props.heading, count: String(total) })}
                {props.leftOut > 0 ? <span className={mergeClasses(s.caption, s.subtitleNote)} data-left-out={props.leftOut}> · {fill(L.rvLeftOut, { count: String(props.leftOut) })}</span> : null}
            </h4>
            <div className={s.allBar}>
                <SearchInput ref={box} className={s.searchBox} value={typed} onValue={setTyped} clearLabel={L.clearSearch} placeholder={L.rvNameStarts} aria-label={fill(L.rvSearchOf, { records: props.heading })} data-all-search={side} />
                {props.waiting ? null : (
                    <div className={s.statusPick}>
                        <span id={uid + '-status'} className={s.caption}>{L.statusColumn}</span>
                        <Info label={L.statusColumn} text={L.rvStatusInfo} marker={'all-status-' + side} styles={s} />
                        <Dropdown className={s.statusDrop} aria-labelledby={uid + '-status'} value={filter.status === 'notReady' ? L.rvNotReady : L.rvAll} selectedOptions={[filter.status || 'all']} positioning={BELOW} listbox={LIST} onOptionSelect={(event, data) => props.onFilter(Object.assign({}, filter, { status: data.optionValue === 'notReady' ? 'notReady' : '' }))} data-all-status={side}>
                            <Option value="all">{L.rvAll}</Option>
                            <Option value="notReady">{L.rvNotReady}</Option>
                        </Dropdown>
                    </div>
                )}
                {filter.cause && !props.waiting ? (
                    <Button className={s.chip} size="small" icon={<Dismiss12Regular />} iconPosition="after" title={causeText(filter.cause, props.names, L)} aria-label={fill(L.rvRemoveFilter, { label: causeText(filter.cause, props.names, L) })} onClick={() => props.onFilter(Object.assign({}, filter, { cause: null }))} data-all-cause={filter.cause.code}>
                        <span className={s.chipText}>{causeText(filter.cause, props.names, L)}</span>
                    </Button>
                ) : null}
            </div>
            {read.state === 'failed' && read.failure ? (
                <ReadFail text={reviewFailText(read.failure, props.table)} onAgain={() => readPage('')} styles={s} />
            ) : (
                <div className={mergeClasses(s.listWrap, props.config.mode && props.config.mode !== 'none' ? s.listWide : undefined)} aria-busy={waits ? true : undefined}>
                    {counting ? (
                        <span className={s.caption} role="status" aria-busy="true" data-all-showing="counting"><Spinner className={s.spinLeft} size="extra-tiny" label={L.countingRecords} labelPosition="after" /></span>
                    ) : page && page.matching !== null && (narrowed || page.matching > shown) && shown > 0 ? (
                        <span className={s.caption} aria-live="polite" data-all-showing="">{fill(L.rvShowing, { count: String(shown), total: String(page.matching) })}</span>
                    ) : null}
                    <div className={s.tableWrap} data-all-scroll="">
                        {/* The skills column shows once the list carries a count: its table has a skill source, and no setup problem is left. */}
                        <Table className={s.allTable} size="small" aria-label={props.heading} data-skilled={skilled ? 'true' : undefined} data-columns={columns.join(' ')}>
                            <TableHeader>
                                <TableRow>
                                    <TableHeaderCell className={mergeClasses(s.allHead, s.allName)}>{props.nameHeader}</TableHeaderCell>
                                    <TableHeaderCell className={mergeClasses(s.allHead, s.allStatus)}>{L.statusColumn}</TableHeaderCell>
                                    {columns.map((column) =>
                                        column === 'skills' ? (
                                            <TableHeaderCell key={column} className={s.allHead} data-column={column} data-skills-column="">{side === 'resources' ? L.rvSkillsHeld : L.requiredSkills}</TableHeaderCell>
                                        ) : column === 'preferences' ? (
                                            // The resources a work item prefers and excludes: the two counts, after Excluded wins, as the server counts them.
                                            <TableHeaderCell key={column} className={s.allHead} data-column={column} data-preferences-column="">{props.names.resourcesTab}</TableHeaderCell>
                                        ) : column === 'territories' ? (
                                            // A resource's territories by meaning, as three counts after the rules between the cards.
                                            <TableHeaderCell key={column} className={s.allHead} data-column={column} data-territories-column="">{L.territories}</TableHeaderCell>
                                        ) : column === 'territory' ? (
                                            <TableHeaderCell key={column} className={s.allHead} data-column={column} data-territory-column="">{L.territory}</TableHeaderCell>
                                        ) : (
                                            <TableHeaderCell key={column} className={s.allHead} data-column={column}>{L[LIST_COLUMN_WORDS[column]]}</TableHeaderCell>
                                        )
                                    )}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {read.records.map((record) => (
                                    <TableRow key={record.id} data-record={record.id}>
                                        <TableCell className={mergeClasses(s.cellTop, s.allName)} data-cell="name">
                                            <Link as="button" onClick={() => props.onOpen({ side: side, id: record.id, name: record.name || L.noName })} data-action="open-in-dialog">{record.name || L.noName}</Link>
                                            {/* At narrow widths the status badge sits under the name, in the column that stays in view. */}
                                            {narrow ? <span className={s.allNameStatus} data-name-status=""><StatusBadge status={record.status} className={s.allBadge} /></span> : null}
                                        </TableCell>
                                        <TableCell className={mergeClasses(s.cellTop, s.allStatus)} data-cell="status">
                                            <div className={s.recStatus}>
                                                {narrow ? null : <StatusBadge status={record.status} className={s.allBadge} />}
                                                {record.causes.map((cause, index) => (
                                                    <span key={index} className={s.caption} data-record-cause={cause.code}>{causeText(cause, props.names, L)}</span>
                                                ))}
                                            </div>
                                        </TableCell>
                                        {columns.map((column) => {
                                            if (column === 'skills') {
                                                // A skill that can't be read is not counted: the count carries the warning mark, so it never reads as the whole answer.
                                                const unread = record.causes.filter((cause) => cause.field === 'skills' || cause.field === 'requiredSkills').length > 0;
                                                return (
                                                    <TableCell key={column} className={s.cellTop} data-cell={column} data-record-skills="" data-skills-unread={unread ? '' : undefined}>
                                                        {typeof record.skills !== 'number' ? <span className={s.soft}>–</span> : unread ? (
                                                            <span className={mergeClasses(s.valueProblem, s.allProblem)} data-value-problem="">
                                                                <span className={s.warn}><Warning12Filled /></span>
                                                                <span>{String(record.skills)}</span>
                                                            </span>
                                                        ) : String(record.skills)}
                                                    </TableCell>
                                                );
                                            }
                                            if (column === 'preferences') {
                                                return (
                                                    <TableCell key={column} className={s.cellTop} data-cell={column} data-record-preferences="">
                                                        {record.preferences ? (
                                                            <span className={s.allCounts}>
                                                                <span className={s.noWrap} data-preferred={record.preferences.preferred}>{fill(L.rvCause, { field: L.prPreferred, what: String(record.preferences.preferred) })}</span>
                                                                <span className={s.noWrap} data-excluded={record.preferences.excluded}>{fill(L.rvCause, { field: L.prExcluded, what: String(record.preferences.excluded) })}</span>
                                                            </span>
                                                        ) : (
                                                            <span className={s.soft}>–</span>
                                                        )}
                                                    </TableCell>
                                                );
                                            }
                                            if (column === 'territories') {
                                                return (
                                                    <TableCell key={column} className={s.cellTop} data-cell={column} data-record-territories="">
                                                        {record.territories ? (
                                                            // Each count is one unbroken piece and the three keep one line: the table scrolls sideways before a count wraps.
                                                            <span className={s.allCounts}>
                                                                <span className={s.noWrap} data-works-in={record.territories.worksIn}>{fill(L.rvCause, { field: L.trWorksIn, what: String(record.territories.worksIn) })}</span>
                                                                <span className={s.noWrap} data-prefers={record.territories.prefers}>{fill(L.rvCause, { field: L.trPrefers, what: String(record.territories.prefers) })}</span>
                                                                <span className={s.noWrap} data-doesnt-work-in={record.territories.doesntWorkIn}>{fill(L.rvCause, { field: L.trDoesntWorkIn, what: String(record.territories.doesntWorkIn) })}</span>
                                                            </span>
                                                        ) : (
                                                            <span className={s.soft}>–</span>
                                                        )}
                                                    </TableCell>
                                                );
                                            }
                                            if (column === 'territory') {
                                                // The column shows only while the setup reads a territory, so a record with none has an empty one: it says Empty, as
                                                // the record dialog does, with the warning mark when that keeps the record from being ready. A dash means "not set up".
                                                const wrong = record.causes.filter((cause) => cause.place === PLACE_WORK_TERRITORY || cause.place.indexOf(PLACE_WORK_TERRITORY + '/') === 0)[0];
                                                return (
                                                    <TableCell key={column} className={mergeClasses(s.cellTop, s.noWrap)} data-cell={column} data-record-territory="" data-cell-tone={record.territory ? 'value' : wrong ? 'problem' : 'soft'}>
                                                        {record.territory ? record.territory.name || L.noName : wrong ? (
                                                            <span className={mergeClasses(s.valueProblem, s.allProblem)} data-value-problem="">
                                                                <span className={s.warn}><Warning12Filled /></span>
                                                                <span>{wrong.code === 'territory_empty' ? L.empty : recordProblemText(wrong.code, wrong.parameters, wrong.sentence, L, words)}</span>
                                                            </span>
                                                        ) : <span className={s.soft}>{L.empty}</span>}
                                                    </TableCell>
                                                );
                                            }
                                            // A value column: the final value the server lists for the record, or what keeps it from being read.
                                            const cell = lineCell(column, side, record, props.config, props.modes, locale, L, words);
                                            return (
                                                <TableCell key={column} className={mergeClasses(s.cellTop, column !== 'when' && cell.tone !== 'problem' && s.noWrap)} data-cell={column} data-cell-tone={cell.tone}>
                                                    {cell.tone === 'problem' ? (
                                                        <span className={mergeClasses(s.valueProblem, s.allProblem)} data-value-problem="">
                                                            <span className={s.warn}><Warning12Filled /></span>
                                                            <span>{cell.text}{cell.second && cell.second !== cell.text ? <><br />{cell.second}</> : null}</span>
                                                        </span>
                                                    ) : (
                                                        <span className={mergeClasses(cell.tone === 'soft' && s.soft, column === 'when' && s.allWhen)}>{cell.text}{cell.second ? <><br />{cell.second}</> : null}</span>
                                                    )}
                                                </TableCell>
                                            );
                                        })}
                                    </TableRow>
                                ))}
                                {shown === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={2 + columns.length} className={s.cellTop}>
                                            <span className={s.soft} data-all-empty="">{empty || ' '}</span>
                                        </TableCell>
                                    </TableRow>
                                ) : null}
                            </TableBody>
                        </Table>
                    </div>
                    {waits ? <Veil text={fill(L.readingRecords, { table: props.table })} marker="list" styles={s} /> : null}
                    {read.more === 'failed' && read.failure ? (
                        <ReadFail text={reviewFailText(read.failure, props.table)} onAgain={() => page && readPage(page.next)} styles={s} />
                    ) : page && page.next ? (
                        <div className={s.moreRow}>
                            <Button size="small" disabled={read.more === 'loading' || waits} onClick={() => readPage(page.next)} data-action="show-more">{L.rvShowMore}</Button>
                            {read.more === 'loading' ? <Spinner size="extra-tiny" label={fill(L.readingRecords, { table: props.table })} labelPosition="after" /> : null}
                        </div>
                    ) : null}
                </div>
            )}
        </div>
    );
}

/**
 * The record dialog, in the Dialog pattern (a single column of 560 pixels, a body of fixed height): one record's status
 * and problems, and every value Chrona reads for it, as the server reads them for the draft on the page. A field that is
 * not used or not set up says so. Open record is in its footer.
 */
export function RecordDialog(props: { open: RecordOpen; table: string; tableLabel: string; config: Config; modes: ModeInfo[]; names: Names; draft: () => DraftDoc; calendarId: string; current: () => Actions; onClose: () => void; styles: Styles }) {
    const host = useSetupHost();
    const s = props.styles;
    const uid = useId('record');
    const side = props.open.side;
    const on = SIDE_KEY[side];
    const [read, setRead] = useState<{ state: ReadState; detail: RecordDetailDoc | null; failure: Failure | null }>({ state: 'loading', detail: null, failure: null });
    const [tick, setTick] = useState(0);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    useEffect(() => {
        let mine = true;
        setRead({ state: 'loading', detail: null, failure: null });
        void ask(props.current, CHECK_DRAFT, props.calendarId, { draft: props.draft(), scope: { draft: true }, sequence: tick, record: { on: on, id: props.open.id } }).then((answer) => {
            if (!alive.current || !mine) return;
            const detail = answer.ok ? recordDetailOf(answer.value, on, props.open.id) : null;
            if (!answer.ok || !detail) {
                const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
                logFailure(CHECK_DRAFT, failed);
                setRead({ state: 'failed', detail: null, failure: failed });
                return;
            }
            setRead({ state: 'done', detail: detail, failure: null });
        });
        return () => {
            mine = false;
        };
    }, [props.open.id, tick]);

    const detail = read.detail;
    const words = { resource: props.names.resource, resources: props.names.resources, work: props.names.work, works: props.names.works };
    const rows: FieldRow[] = [];
    fieldGroups(side, props.config, props.modes).forEach((group) => group.rows.forEach((row) => (row.info ? rows.push(row) : undefined)));
    const territoryShown = side === 'work' && detail ? detail.values.filter((one) => one.place === PLACE_WORK_TERRITORY)[0] : undefined;
    const valueView = (row: FieldRow): JSX.Element => {
        const info = row.info as FieldInfo;
        const set = valueOf(props.config, side, row.key);
        const held = detail ? detail.values.filter((one) => one.place === placeOf(side, row.key)) : [];
        const shown = held.length > 0 ? held[0] : null;
        // A field that is not used, or not set up, says so: nothing is read for it.
        if (!set || !shown) return <span className={s.soft}>{!set && !info.required ? L.notUsed : L.rvNotSetUp}</span>;
        if (shown.problem)
            return (
                <span className={s.valueProblem} data-value-problem={shown.problem.code}>
                    <span className={s.warn}><Warning12Filled /></span>
                    <span>{recordProblemText(shown.problem.code, shown.problem.parameters, shown.problem.sentence, L, words)}</span>
                </span>
            );
        if (!shown.final.type) return <span className={s.soft}>{info.use !== 'read' ? (row.key === 'pinned' ? L.emptyPin : row.key === 'travel' ? L.emptyTravel : L.emptyFills) : L.empty}</span>;
        // The Travel column holds Chrona's own document: the cell says its trip in words, or that the text is none.
        if (row.key === 'travel') {
            const trip = travelSaid(shown.final.text, L);
            if (trip !== null) return <span data-travel-trip="">{trip}</span>;
            return (
                <span className={s.valueProblem} data-value-problem="travel_unread">
                    <span className={s.warn}><Warning12Filled /></span>
                    <span>{L.travelUnread}</span>
                </span>
            );
        }
        return (
            <span>
                {shown.final.type === 'boolean' && shown.final.text === 'Yes' ? L.yes : shown.final.type === 'boolean' && shown.final.text === 'No' ? L.no : shownText(shown.final, set ? set.endDateIncluded : undefined, row.key === 'windowEnd', DATE_LOCALES[LANG] || 'en-GB', L)}
                {shown.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
            </span>
        );
    };
    return (
        <Dialog
            open
            modalType="modal"
            onOpenChange={(event, data) => {
                if (!data.open) props.onClose();
            }}
        >
            <DialogSurface className={s.recDlg} aria-labelledby={uid + '-title ' + uid + '-ctx'} data-record-dialog={props.open.id}>
                <div className={s.dlgHead}>
                    <div className={s.dlgTitleRow}>
                        <h2 className={s.dlgTitle} id={uid + '-title'}>{(detail && detail.record.name) || props.open.name}</h2>
                        <span className={s.dlgCtx} id={uid + '-ctx'}>{props.tableLabel}</span>
                    </div>
                </div>
                <div className={s.recBody} aria-busy={read.state === 'loading' ? true : undefined} data-record-read={read.state}>
                    {read.state === 'failed' && read.failure ? (
                        <ReadFail text={read.failure.kind === 'down' ? L.rvRecordUnread : reviewFailText(read.failure, props.tableLabel)} onAgain={() => setTick((count) => count + 1)} styles={s} />
                    ) : detail ? (
                        <>
                            <div className={s.recStatus} data-record-state={detail.status}>
                                <StatusBadge status={detail.status} />
                                {detail.causes.map((cause, index) => (
                                    <span key={index} className={s.caption} data-record-cause={cause.code}>{causeText(cause, props.names, L)}</span>
                                ))}
                            </div>
                            <div className={s.tableWrap}>
                                <Table size="small" aria-label={(detail && detail.record.name) || props.open.name}>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHeaderCell>{L.chronaNeeds}</TableHeaderCell>
                                            <TableHeaderCell>{L.valueHeader}</TableHeaderCell>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {rows.map((row) => (
                                            <TableRow key={row.key} data-record-field={row.key}>
                                                <TableCell className={s.cellTop}>{L['f_' + row.key] || row.key}</TableCell>
                                                <TableCell className={mergeClasses(s.cellTop, s.nameCell)} data-record-value="">{valueView(row)}</TableCell>
                                            </TableRow>
                                        ))}
                                        {/* The work item's territory, as any value: what is read for this record, or that it has none. */}
                                        {territoryShown ? (
                                            <TableRow data-record-field="territory">
                                                <TableCell className={s.cellTop}>{L.territory}</TableCell>
                                                <TableCell className={mergeClasses(s.cellTop, s.nameCell)} data-record-value="">
                                                    {territoryShown.problem ? (
                                                        <span className={s.valueProblem} data-value-problem={territoryShown.problem.code}>
                                                            <span className={s.warn}><Warning12Filled /></span>
                                                            <span>{territoryRecordText(territoryShown.problem, L, words)}</span>
                                                        </span>
                                                    ) : territoryShown.final.type ? (
                                                        territoryShown.final.text
                                                    ) : (
                                                        <span className={s.soft}>{L.empty}</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ) : null}
                                    </TableBody>
                                </Table>
                            </div>
                            {detail.skills ? (
                                <div className={s.recStatus} data-record-skills={detail.skills.length}>
                                    <span className={s.setTitle}>{side === 'resources' ? L.rvSkillsHeld : L.requiredSkills}</span>
                                    {detail.skills.length === 0 ? <span className={s.soft}>{L.skNone}</span> : null}
                                    {detail.skills.length > 0 ? (
                                        <div className={s.tableWrap}>
                                            <Table size="small" aria-label={side === 'resources' ? L.rvSkillsHeld : L.requiredSkills}>
                                                <TableHeader>
                                                    <TableRow>
                                                        <TableHeaderCell>{L.skSkill}</TableHeaderCell>
                                                        <TableHeaderCell>{L.skReadFrom}</TableHeaderCell>
                                                        {side === 'resources' ? <TableHeaderCell>{L.skValid}</TableHeaderCell> : null}
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {detail.skills.map((line, index) => (
                                                        <TableRow key={index} data-record-skill={line.source}>
                                                            <TableCell className={s.cellTop}>
                                                                {line.skill}
                                                                {line.usedDefault ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null}
                                                            </TableCell>
                                                            <TableCell className={s.cellTop}><span className={s.soft}>{fill(L.avSourceN, { n: String(line.source + 1) })}</span></TableCell>
                                                            {side === 'resources' ? <TableCell className={s.cellTop}>{validityText(line.validity, DATE_LOCALES[LANG] || 'en-GB', L)}</TableCell> : null}
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    ) : null}
                                </div>
                            ) : null}
                            {/* A work item's preferences: the resources its finished preferences name, by meaning, after Excluded wins (the server's result). */}
                            {detail.preferences ? (
                                <div className={s.recStatus} data-record-preferences={detail.preferences.meanings.length}>
                                    <span className={s.setTitle}>{fill(L.preferencesOf, { Resource: props.names.resourceTable })}</span>
                                    <ul className={s.prList} aria-label={fill(L.preferencesOf, { Resource: props.names.resourceTable })}>
                                        {detail.preferences.meanings.map((meaning) => (
                                            <li key={meaning.meaning} className={s.prLine} data-meaning={meaning.meaning} data-meaning-state={meaning.state}>
                                                <span className={mergeClasses(s.soft, s.noWrap)}>{fill(L.avSeenOne, { name: L[MEANING_WORDS[meaning.meaning]] })}</span>
                                                {meaning.state === 'named' ? (
                                                    <span className={s.prNames} data-names="">{meaning.names.map((one) => one.name || L.noName).join(', ')}</span>
                                                ) : (
                                                    <span className={s.soft} data-names-none="">{fill(meaning.state === 'excludedWins' ? L.prExcludedWins : L.prNothingNamed, { name: detail.record.name || L.noName })}</span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                    {detail.preferences.outside > 0 ? (
                                        <span className={s.avNote} data-note="outside-result">
                                            <span className={s.warn}><Warning12Filled /></span>
                                            <span>{fill(L.prOutside, { count: String(detail.preferences.outside), which: fill(L.whichOf, { records: props.names.resources }) })}</span>
                                        </span>
                                    ) : null}
                                    {detail.preferences.leftOut.length > 0 ? (
                                        <span className={s.avNote} data-note="left-out">
                                            <span className={s.warn}><Warning12Filled /></span>
                                            <span>{L.prLeftOut}</span>
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                            {/* A resource's territories: what its finished cards give it, by meaning, after the rules between the cards (the server's result). */}
                            {detail.territories ? (
                                <div className={s.recStatus} data-record-territories={detail.territories.meanings.length}>
                                    <span className={s.setTitle}>{L.territories}</span>
                                    <ul className={s.prList} aria-label={L.territories}>
                                        {detail.territories.meanings.map((meaning) => (
                                            <li key={meaning.meaning} className={s.prLine} data-meaning={meaning.meaning} data-meaning-state={meaning.state}>
                                                <span className={mergeClasses(s.soft, s.noWrap)}>{fill(L.avSeenOne, { name: L[TERRITORY_MEANING_WORDS[meaning.meaning]] })}</span>
                                                {meaning.state === 'named' ? (
                                                    <span className={s.prNames} data-names="">
                                                        {territoryGroups(meaning, L).map((group, at) => (
                                                            <span key={at}>{group}</span>
                                                        ))}
                                                    </span>
                                                ) : (
                                                    <span className={s.soft} data-names-none="">{fill(meaning.state === 'doesntWorkInWins' ? L.trDoesntWins : meaning.state === 'notApplied' ? L.trNoneApplies : L.trNone, { name: detail.record.name || L.noName })}</span>
                                                )}
                                            </li>
                                        ))}
                                    </ul>
                                    {detail.territories.noWorksIn ? <span className={s.caption} data-no-works-in={detail.territories.noWorksIn}>{fill(detail.territories.noWorksIn === 'anywhere' ? L.trResAnywhere : detail.territories.noWorksIn === 'noWorkWithTerritory' ? L.trResNoWork : L.trResNotStated, { name: detail.record.name || L.noName })}</span> : null}
                                    {detail.territories.notAppliedCount > 0 ? (
                                        <span className={s.avNote} data-note="not-applied">
                                            <span className={s.warn}><Warning12Filled /></span>
                                            <span>{fill(detail.territories.noWorksIn === 'noWorkWithTerritory' ? L.trNotAppliedNoWork : L.trNotAppliedOutside, { name: detail.record.name || L.noName, names: detail.territories.notApplied.map((one) => one.name || L.noName).join(', ') })}</span>
                                        </span>
                                    ) : null}
                                    {detail.territories.leftOut.length > 0 ? (
                                        <span className={s.avNote} data-note="left-out">
                                            <span className={s.warn}><Warning12Filled /></span>
                                            <span>{L.trLeftOut}</span>
                                        </span>
                                    ) : null}
                                </div>
                            ) : null}
                        </>
                    ) : null}
                    {read.state === 'loading' ? <Veil text={L.rvRecordReading} marker="record" styles={s} /> : null}
                </div>
                <div className={s.dlgFoot}>
                    <span className={s.dlgNote}>
                        <Link as="button" className={s.openLink} onClick={() => openRecord(host, props.table, props.open.id)} aria-label={fill(L.openRecordNamed, { name: props.open.name })} data-action="open-record">
                            {L.openRecord}
                            <Open12Regular />
                        </Link>
                    </span>
                    <Button appearance="primary" onClick={props.onClose} data-action="record-close">{L.rvClose}</Button>
                </div>
            </DialogSurface>
        </Dialog>
    );
}

export type ReviewProps = {
    /** Both tables and the mode are picked. */
    picked: boolean;
    /** The mode plans (Auto Schedule runs with it): the status line and the note under the tiles say so. */
    plans: boolean;
    onConnect: () => void;
    config: Config;
    names: Names;
    /** The two table steps' names, as their tabs read. */
    labels: Record<StepKey, string>;
    modes: ModeInfo[];
    /** An active setup with no draft: the check reads the active setup. */
    live: boolean;
    /** A draft beside an active setup: What changes shows. */
    editing: boolean;
    /** When the active setup was activated, written out; empty when no activation wrote the time. */
    since: string;
    check: WholeCheck;
    onAgain: () => void;
    calendarId: string;
    current: () => Actions;
    draft: () => DraftDoc;
    /** The records each table's Which filter leaves out, as its own check counts them; 0 with no filter. */
    leftOut: Record<Side, number>;
    /** The place the error bar above names (a refused activation): the list leaves that problem out. */
    barPlace: string;
    /** Goes to the control a problem's place names. */
    onPlace: (place: string) => void;
    /** Opens a field's modifiers on a match for a value that has none. */
    onMatch: (side: Side, field: string, step: number, unmatched: FixedDoc) => void;
    /** "Add a match" for an availability source: the section opens on the source with one more match for the value. */
    onSourceMatch: (source: number, unmatched: FixedDoc) => void;
    /** A cause another step's "and n more" opened All records on, until Review has taken it. */
    opened: { side: Side; cause: CauseDoc } | null;
    onOpened: () => void;
    tableName: (table: string) => string;
    styles: Styles;
};

export function ReviewStep(props: ReviewProps) {
    const s = props.styles;
    const names = props.names;
    const check = props.check;
    const answer = check.answer;
    const locale = DATE_LOCALES[LANG] || 'en-GB';
    const [showAll, setShowAll] = useState(!!props.opened);
    const [openGroup, setOpenGroup] = useState<Record<Side, boolean>>({ resources: false, work: false });
    const [filters, setFilters] = useState<Record<Side, ListFilter>>(() => {
        const start: Record<Side, ListFilter> = { resources: NO_FILTER, work: NO_FILTER };
        if (props.opened) start[props.opened.side] = { text: '', status: props.opened.cause.warning ? '' : 'notReady', cause: props.opened.cause };
        return start;
    });
    const [record, setRecord] = useState<RecordOpen | null>(null);
    /** The part to bring into view once it is drawn: a group, or a table of All records. */
    const [scrollTo, setScrollTo] = useState(props.opened ? 'all-' + props.opened.side : '');
    const root = useRef<HTMLDivElement | null>(null);
    /** How many setup problems the list last showed: when a new one appears the list returns to problems. */
    const lastTodo = useRef(0);
    useEffect(() => {
        if (props.opened) props.onOpened();
    }, []);
    useEffect(() => {
        const node = scrollTo && root.current ? (root.current.querySelector('[data-scroll="' + scrollTo + '"]') as HTMLElement | null) : null;
        if (!node) return;
        node.scrollIntoView({ block: 'start' });
        setScrollTo('');
    });
    const todo = answer ? answer.problems.filter((problem) => !props.barPlace || !placeStillWrong(props.barPlace, [problem])) : [];
    useEffect(() => {
        if (check.state !== 'done' || !answer) return;
        if (todo.length > lastTodo.current) setShowAll(false);
        lastTodo.current = todo.length;
    }, [check.state, todo.length]);

    if (!props.picked) {
        return (
            <div data-step="review" data-review="need-connect">
                <NeedConnect onConnect={props.onConnect} styles={s} />
            </div>
        );
    }
    if (check.state === 'failed' && check.failure) {
        return (
            <div className={s.block} data-step="review" data-review="failed">
                <ReadFail text={reviewFailText(check.failure, check.failure.table ? props.tableName(check.failure.table) : '')} onAgain={props.onAgain} styles={s} />
            </div>
        );
    }
    if (check.state !== 'done' || !answer) {
        return (
            <div className={s.block} data-step="review" data-review="checking">
                <ReadWait text={L.rvChecking} styles={s} />
            </div>
        );
    }

    const blocked = answer.problems.length > 0;
    const line = reviewLine(answer, props.live, props.since, L, props.plans);
    const first = todo.length > 0 ? todo[0] : null;
    const tables: Record<Side, string> = { resources: props.config.resourceTable || '', work: props.config.workTable || '' };
    const noun = (side: Side, count: number): string => (side === 'resources' ? (count === 1 ? names.resource : names.resources) : count === 1 ? names.work : names.works);
    // What stops a record, and apart from it the warnings: a record with a warning alone is ready.
    const groupsOf = (side: Side): ProblemGroup[] => answer.groups.filter((group) => group.on === SIDE_KEY[side] && !group.warning);
    const warningsOf = (side: Side): ProblemGroup[] => answer.groups.filter((group) => group.on === SIDE_KEY[side] && !!group.warning);
    const allFor = (side: Side, cause: CauseDoc): void => {
        // A warning's records are ready: the list shows them under All, with the cause.
        const status = cause.warning ? '' : 'notReady';
        setFilters((before) => Object.assign({}, before, side === 'resources' ? { resources: { text: '', status: status, cause: cause } } : { work: { text: '', status: status, cause: cause } }));
        setShowAll(true);
        setScrollTo('all-' + side);
    };
    const tile = (side: Side) => {
        const count = answer.counts[side];
        const label = fill(L.rvTileReady, { records: props.labels[side] });
        const inner = (
            <span className={s.tileInner}>
                <span className={s.tileLabel}>{label}</span>
                <span className={s.tileValue} data-tile-value="">
                    {count ? count.ready : <span className={s.soft}>–</span>}
                    {count ? <span className={s.tileOf}> {fill(L.rvOfTotal, { total: String(count.total) })}</span> : null}
                </span>
            </span>
        );
        if (!count || count.notReady === 0) return <div key={side} className={s.tile} data-tile={side} data-nobody-holds={count && count.nobodyHolds ? count.nobodyHolds : undefined} data-ready={count ? count.ready + '/' + count.total : ''}>{inner}</div>;
        return (
            <Button key={side} className={mergeClasses(s.tile, s.tileButton)} appearance="outline" onClick={() => { setShowAll(false); setOpenGroup((before) => Object.assign({}, before, side === 'resources' ? { resources: true } : { work: true })); setScrollTo('group-' + side); }} data-tile={side} data-nobody-holds={count && count.nobodyHolds ? count.nobodyHolds : undefined} data-ready={count.ready + '/' + count.total}>
                {inner}
            </Button>
        );
    };
    const setupItems = todo.map((problem, index) => {
        const label = placeLabel(problem.place, names, L);
        return (
            <li key={'p' + index} className={s.naItem} data-todo={problem.place} data-todo-kind={problem.kind}>
                <div className={s.naLine}>
                    <span className={problem.kind === 'toFix' ? s.bad : s.soft}>{problem.kind === 'toFix' ? <ErrorCircle16Filled /> : <Circle16Regular />}</span>
                    <span>
                        {label ? <span className={s.strong}>{label}: </span> : null}
                        {setupProblemText(problem, names, L, LANG)}{' '}
                        {label ? <Link as="button" className={s.recLink} onClick={() => props.onPlace(problem.place)} aria-label={fill(L.goTo, { label: label })} data-action="todo-go">{L.goToIt}</Link> : null}
                    </span>
                </div>
            </li>
        );
    });
    const causeLine = (side: Side, group: ProblemGroup, index: number) => {
        const cause: CauseDoc = { code: group.code, sentence: group.sentence, field: group.field, place: group.place, parameters: group.parameters, unmatched: group.unmatched, fixes: group.fixes, warning: group.warning };
        const text = causeText(group, names, L);
        // A required skill nobody holds is set right where the skills held are read: its way leads to the resources' Skills.
        const place = group.code === NOBODY_HOLDS ? SKILL_PLACE.held : group.place;
        // The work items of the cause that names no skill can't be listed by it: the first five are shown, and the count.
        const listed = group.code !== NOBODY_HOLDS || !!parameterOf(group.parameters, 'skill');
        const target = placeTarget(place);
        const fieldLabel = placeLabel(place, names, L);
        const fix = target && target.kind === 'field' ? matchFixOf(group) : null;
        const match = !!fix && !!target && target.kind === 'field';
        // A value of the column that decides with no match: the source's own matches take it, as its closed card offers.
        const sourceMatch = target && target.kind === 'availability' && target.source >= 0 && group.fixes.indexOf('addMatch') >= 0 && group.unmatched ? { source: target.source, from: group.unmatched } : null;
        return (
            <li key={index} data-cause={group.code} data-cause-count={group.count} data-cause-warning={group.warning ? '' : undefined}>
                <div>
                    {text} <span className={mergeClasses(s.soft, s.noWrap)}>· {group.count} {noun(side, group.count)}</span>
                    {match && target && target.kind === 'field' ? (
                        <> <span className={s.soft}>·</span> <Link as="button" className={s.recLink} onClick={() => fix && props.onMatch(side, target.field, fix.step, fix.from)} aria-label={L.addAMatch + ': ' + text} data-action="add-a-match">{L.addAMatch}</Link></>
                    ) : sourceMatch ? (
                        <> <span className={s.soft}>·</span> <Link as="button" className={s.recLink} onClick={() => props.onSourceMatch(sourceMatch.source, sourceMatch.from)} aria-label={L.addAMatch + ': ' + text} data-action="add-a-match">{L.addAMatch}</Link></>
                    ) : fieldLabel ? (
                        <> <span className={s.soft}>·</span> <Link as="button" className={s.recLink} onClick={() => props.onPlace(place)} aria-label={fill(L.goTo, { label: fieldLabel }) + ': ' + text} data-action="cause-go">{fill(L.goTo, { label: fieldLabel })}</Link></>
                    ) : null}
                </div>
                <div className={s.causeRecs}>
                    {group.records.slice(0, 5).map((one) => (
                        <Link key={one.id} as="button" className={mergeClasses(s.recLink, s.noWrap)} onClick={() => setRecord({ side: side, id: one.id, name: one.name || L.noName })} data-action="open-in-dialog">{one.name || L.noName}</Link>
                    ))}
                    {listed && group.count > Math.min(5, group.records.length) ? (
                        <Link as="button" className={mergeClasses(s.recLink, s.noWrap)} onClick={() => allFor(side, cause)} aria-label={fill(L.rvShowAllOf, { count: String(group.count), label: text })} data-action="and-more">{fill(L.andMore, { count: String(group.count - Math.min(5, group.records.length)) })}</Link>
                    ) : null}
                </div>
            </li>
        );
    };
    const groupItems = (['resources', 'work'] as Side[]).map((side) => {
        const count = answer.counts[side];
        const groups = groupsOf(side);
        if (blocked || !count || count.notReady === 0) return null;
        const open = openGroup[side];
        const sum = groups.reduce((all, group) => all + group.count, 0);
        return (
            <li key={side} className={s.naItem} data-scroll={'group-' + side} data-group={side} data-group-count={count.notReady}>
                <Button className={s.naToggle} appearance="transparent" aria-expanded={open} icon={open ? <ChevronDown16Regular /> : <ChevronRight16Regular />} onClick={() => setOpenGroup((before) => Object.assign({}, before, side === 'resources' ? { resources: !open } : { work: !open }))} data-action="toggle-group">
                    <span className={s.naToggleText}>
                        <span className={s.warn}><Warning16Filled /></span>
                        <span>{fill(L.rvNotReadyOf, { records: props.labels[side] })} <span className={s.soft}>· {count.notReady}</span></span>
                    </span>
                </Button>
                {open ? (
                    <ul className={s.causeList}>
                        {groups.map((group, index) => causeLine(side, group, index))}
                        {sum > count.notReady ? <li className={s.caption}>{L.rvCountsOnce}</li> : null}
                    </ul>
                ) : null}
            </li>
        );
    });
    // Warnings: said under the records not ready, open, with the line that says they stop nothing.
    // Where a required skill nobody holds is among them, the line says a run may leave these unassigned (Matt 2026-11-25: "A warning doesn't stop a run, but Auto Schedule may leave these unassigned."); a colour warning alone stops nothing.
    const warningItems = (['resources', 'work'] as Side[]).map((side) => {
        const warnings = warningsOf(side);
        if (blocked || warnings.length === 0) return null;
        return (
            <li key={'w-' + side} className={s.naItem} data-warnings={side} data-warnings-count={warnings.reduce((all, group) => all + group.count, 0)}>
                <div className={s.naLine}>
                    <span className={s.soft}><Warning16Regular /></span>
                    <span>
                        {fill(L.rvWarningsOf, { records: props.labels[side] })} <span className={s.soft}>· {warnings.reduce((all, group) => all + group.count, 0)}</span>
                        <span className={s.caption} data-warnings-note={warnings.some((group) => group.code === NOBODY_HOLDS) ? 'run' : ''}> {warnings.some((group) => group.code === NOBODY_HOLDS) ? L.rvWarningsNoteRun : L.rvWarningsNote}</span>
                    </span>
                </div>
                <ul className={s.causeList}>{warnings.map((group, index) => causeLine(side, group, index))}</ul>
            </li>
        );
    });
    const anyGroup = groupItems.concat(warningItems).filter((one) => !!one).length > 0;
    const title = showAll ? L.allRecords : blocked ? L.rvBefore : L.attention;
    const barOnly = blocked && todo.length === 0 && !showAll;
    return (
        <div ref={root} data-step="review" data-review="done" data-review-can={answer.canActivate ? 'yes' : 'no'}>
            <div className={mergeClasses(s.block, s.blockLine)}>
                <div className={s.naLine} data-review-line={line.tone}>
                    <span className={line.tone === 'bad' ? s.bad : line.tone === 'warn' ? s.warn : line.tone === 'good' ? s.good : s.soft}>
                        {line.tone === 'bad' ? <ErrorCircle20Filled /> : line.tone === 'warn' ? <Warning20Filled /> : line.tone === 'good' ? <CheckmarkCircle20Filled /> : <Circle20Regular />}
                    </span>
                    <span className={s.reviewStatus}>
                        <span data-review-status="">{line.text}</span>{' '}
                        {line.link && first && placeLabel(first.place, names, L) ? (
                            <Link as="button" className={s.reviewLink} onClick={() => props.onPlace(first.place)} aria-label={fill(L.goTo, { label: placeLabel(first.place, names, L) })} data-action="review-go">
                                {line.link === 'only' ? fill(L.goTo, { label: placeLabel(first.place, names, L) }) : L.rvGoFirst}
                            </Link>
                        ) : null}
                    </span>
                </div>
                <div className={s.tiles}>
                    {tile('resources')}
                    {tile('work')}
                </div>
                {/* Not in None: who takes what is Auto Schedule's result, not Review's (setup-pages.md section 11). */}
                {props.plans ? <span className={s.caption} data-place-note="">{fill(L.rvPlaceNote, { resource: names.resource, work: names.work })}</span> : null}
                {props.editing ? (
                    <div className={s.paneBody} data-changes={answer.changes ? answer.changes.settings.length : ''}>
                        <h3 className={s.blockTitle}>{L.rvWhatChanges}</h3>
                        {answer.changes && answer.changes.settings.length > 0 ? (
                            <div className={s.changes}>
                                {answer.changes.settings.map((change, index) => (
                                    <div key={index} className={s.change} data-change={change.place}>
                                        <span>{changeLabel(change, names, L)}</span>
                                        <span className={s.changeSides}>
                                            <span data-was="">
                                                <span className={s.soft}>{L.rvWas} </span>
                                                {saidMissing(change.was) ? (
                                                    <span className={s.valueProblem}><span className={s.bad}><ErrorCircle12Filled /></span><span className={s.underBad}>{saidText(change.was, false, locale, L, names.resource, names.work, change.place)}</span></span>
                                                ) : saidText(change.was, false, locale, L, names.resource, names.work, change.place)}
                                            </span>
                                            <span data-now="">
                                                <span className={s.soft}>{L.rvNow} </span>
                                                {saidText(change.now, true, locale, L, names.resource, names.work, change.place)}
                                            </span>
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <span className={s.soft} data-changes-none="">{L.rvNothingDiffers}</span>
                        )}
                        {answer.changes && answer.changes.modeChanged && props.config.mode ? <Under tone="warning" text={fill(L.rvModeWarn, { mode: saidText({ kind: 'mode', mode: activeModeOf(answer.changes) }, false, locale, L) })} marker="mode-changed" styles={s} /> : null}
                    </div>
                ) : null}
            </div>
            {/* A Needs repair bar or a refused activation's bar that names the only setup problem: no second block under the tiles. */}
            {barOnly ? null : (
            <div className={s.block}>
                <div className={mergeClasses(s.naHead, showAll && props.config.mode && props.config.mode !== 'none' ? s.listWide : undefined)}>
                    <h3 className={s.blockTitle} data-review-title={showAll ? 'all' : blocked ? 'before' : 'attention'}>
                        {title}
                        {!showAll && !blocked ? <Info label={L.attention} text={L.rvAttentionInfo} marker="needs-attention" styles={s} /> : null}
                    </h3>
                    <Link as="button" onClick={() => setShowAll(!showAll)} data-action={showAll ? 'show-problems' : 'show-all'}>{showAll ? L.rvShowProblems : L.rvShowAll}</Link>
                </div>
                {showAll ? (
                    <>
                        {setupItems.length > 0 ? <ul className={s.naList}>{setupItems}</ul> : null}
                        {(['resources', 'work'] as Side[]).map((side) => (
                            <div key={side} data-scroll={'all-' + side}>
                                <RecordList side={side} heading={props.labels[side]} nameHeader={side === 'resources' ? L.nameColumn : names.workTable || L.nameColumn} table={props.tableName(tables[side])} names={names} readKey={check.key} waiting={blocked} leftOut={props.leftOut[side]} territory={side === 'work' && !!workTerritoryOf(props.config)} config={props.config} modes={props.modes} filter={filters[side]} onFilter={(next) => setFilters((before) => Object.assign({}, before, side === 'resources' ? { resources: next } : { work: next }))} draft={props.draft} calendarId={props.calendarId} current={props.current} onOpen={setRecord} styles={s} />
                            </div>
                        ))}
                    </>
                ) : setupItems.length > 0 || anyGroup ? (
                    <>
                        <ul className={s.naList}>
                            {setupItems}
                            {groupItems}
                            {warningItems}
                        </ul>
                        {blocked ? <span className={s.caption}>{L.rvRecordsLater}</span> : null}
                    </>
                ) : blocked ? (
                    <span className={s.caption}>{L.rvRecordsLater}</span>
                ) : (
                    <div className={s.naLine} data-nothing="">
                        <span className={s.good}><CheckmarkCircle16Filled /></span>
                        <span>{L.rvNothing}</span>
                    </div>
                )}
            </div>
            )}
            {record ? <RecordDialog open={record} table={tables[record.side]} tableLabel={props.tableName(tables[record.side])} config={props.config} modes={props.modes} names={names} draft={props.draft} calendarId={props.calendarId} current={props.current} onClose={() => setRecord(null)} styles={s} /> : null}
        </div>
    );
}
/** The planning mode of the active setup, from the change that says what the mode was. */
export function activeModeOf(changes: ChangesDoc): string {
    const found = changes.settings.filter((change) => change.setting === 'mode' && !!change.was && !!change.was.mode);
    return found.length > 0 ? String((found[0].was as SaidDoc).mode) : '';
}
