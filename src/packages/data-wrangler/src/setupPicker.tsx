import * as React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Breadcrumb, BreadcrumbButton, BreadcrumbDivider, BreadcrumbItem, Button, Dropdown, Field, Input, MenuDivider, MenuGroup, MenuGroupHeader, MenuItem, MenuList, Option, Popover, PopoverSurface, PopoverTrigger, Spinner, mergeClasses } from '@fluentui/react-components';
import { Checkmark16Regular, ChevronDown16Regular, ChevronRight16Regular, Link16Regular, Table16Regular, TextField16Regular } from '@fluentui/react-icons';
import { L, fill } from './setupWords';
import { firstUsable, fixedOf, fixedText, levelFound, levelOf, noneFound, pathLabels, pathOf, schemeOf, searchOf, shownGroups, tableFailText, tablesOfPath, tablesOnTrail, trailOf, typedFixed } from './setupLogic';
import type { Failure, Fit, FixedDoc, PathDoc, PickOption, PickerOf, ReadState, RecordRef, RelationInfo, SampleDoc, Side, TableDetail, TableRead, Tables } from './setupLogic';
import { BELOW, LIST, PageEnd, ReadFail, ReadWait, SearchCombobox, SearchInput, afterRelease, useReveal, explained } from './setupShell';
import type { Paging, Styles } from './setupShell';

// The one picker, a fixed value and the sample record picker (setup-pages.md sections 5.1, 5.2 and 5.3). The picker
// draws a level from a table's description (levelOf); each table is read once, when its level opens, and never for an
// option. A search reads no table (Matt 2026-11-25: "only search the columns on the current path"): it narrows the level
// the picker is on, in the browser (levelFound): that table's columns, its related records and its related tables, by
// their names. A column inside a related record or table is found by stepping into it, which reads that table alone.
// Only a level's related tables that are read in pages are searched by the server, over that whole level, in pages
// (chr_AdapterDescribe, part `table` with `rows` true and `search`). The picker holds no rule of
// its own: which column types a field can read is the server's answer too (a field's columnTypes). For a filter line
// (`fit.filter`) it also offers the lookups themselves, and the rows of the tables that belong to a record ("any row
// matches"); which columns a condition can compare is the server's answer in each column's description. For a part of a
// skill source (`rows`) it offers the rows of the tables that belong to a record as steps; which of them a source can
// read is the server's answer for the level the picker stands on, so each level is described for its own way there.
export type Pick = { kind: 'notUsed' } | { kind: 'fixed' } | { kind: 'column'; path: PathDoc };
/**
 * A skill part's picker (setup-pages.md sections 5.1 and 7.4): the tables are described for the way that leads to them
 * (chr_AdapterDescribe with `skills`), so the answer says which related tables the source can read from there.
 * `tablesFor` gives the descriptions along one trail, by table; `onRead` asks for the table a trail ends on. The picker
 * of a preference's lookup (section 8.3) and of a territory value (sections 7.5 and 8.5) use the same seam, their
 * tables described with `preference` or `territory`.
 */
/**
 * How a picker reads a level of its own (the pickers' tuning, loop A): `head` a table's columns and lookups in one call,
 * without the tables whose rows belong to it (chr_AdapterDescribe, part `table` with `rows` false); `rows` a page of those
 * tables, narrowed by a text over all of them, going on from a continuation (`rows` true). The page gives both. `picker`
 * is what a skill part's, a preference's or a territory's picker adds to the request (`skills`, `preference` or
 * `territory`), so each page's tables come with that picker's refusals (loop C).
 */
export type LevelReads = {
    /** How often the session's reads were dropped (Refresh): a picker drops the levels it holds when this changes. */
    epoch: number;
    head: (table: string) => Promise<{ ok: true; table: TableDetail } | { ok: false; failure: Failure }>;
    rows: (table: string, text: string, continuation?: string, picker?: Record<string, unknown>) => Promise<{ ok: true; rows: RelationInfo[]; next?: string } | { ok: false; failure: Failure }>;
};
export const LevelReadsContext = React.createContext<LevelReads | null>(null);
/** A level's related tables as a picker holds them: the pages read so far, where the list goes on, and the page on its way. */
type RowsLevel = { state: ReadState; rows: RelationInfo[]; next?: string; failure: Failure | null; paging: Paging | null };

/**
 * `rowsOf` gives, for a level described without its related tables' rows (`rowsApart`), what the request of a page of
 * them adds (loop C: the skills, preferences and territories pickers read a level's related tables in pages too).
 */
export type RowsSeam = { tablesFor: (trail: string[]) => Tables; onRead: (table: string, trail: string[], again?: boolean) => void; rowsOf?: (trail: string[]) => Record<string, unknown> | null };

/** A choice's icon: a column, a related record to step into, or a related table's rows. Fluent System Icons only. */
export function PickIcon(props: { kind: PickOption['kind']; rows?: boolean }) {
    return props.kind === 'step' ? props.rows ? <Table16Regular /> : <Link16Regular /> : props.kind === 'column' ? <TextField16Regular /> : null;
}

/** A picked path in words: the lookups on the way, soft, then the column. */
export function PathText(props: { steps: string[]; column: string; styles: Styles }) {
    const s = props.styles;
    return (
        <span className={s.pathText}>
            {props.steps.length > 0 ? <span className={s.pathVia}>{props.steps.join(' › ')}</span> : null}
            {props.steps.length > 0 ? <span className={s.pathSep}>{' › '}</span> : null}
            <span className={s.pathColumn}>{props.column}</span>
        </span>
    );
}

export type PickerProps = {
    /** The field's key: the picker's marker on the page. */
    marker: string;
    /** The table the path starts from. */
    start: string;
    fit: Fit;
    of: PickerOf;
    tables: Tables;
    /** Reads a table's description once; `again` reads it once more after a failed read. */
    onRead: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    invalid: boolean;
    /** The field is required and simply still empty: its error state waits for a touch (setupShell, useReveal; the key is the marker). */
    missing?: boolean;
    onPick: (pick: Pick) => void;
    /** A part of a skill source: its tables are described for the way to them. */
    rows?: RowsSeam;
    /** The box's placeholder while nothing is picked, where it is not the field's own. */
    holder?: string;
    styles: Styles;
};

/**
 * The picker: a box that shows the pick, and a popup with a search, the path so far, and the level's groups. Right
 * steps into a related record, Left steps back, and so does Backspace in an empty search; typing goes to the search,
 * which narrows the open level;
 * Enter in the search picks the first usable choice. It opens on the level of its current pick.
 */
export function ColumnPicker(props: PickerProps) {
    const s = props.styles;
    const reveal = useReveal();
    const invalid = props.invalid && !(props.missing && reveal.quiet(props.marker));
    const of = props.of;
    const seam = props.rows;
    const picked = of.value && of.value.path ? of.value.path : undefined;
    const [open, setOpen] = useState(false);
    const [trail, setTrail] = useState<string[]>([]);
    // A picker of no seam reads a level past the starting table on its own, the related tables' rows apart and in pages
    // (the pickers' tuning, loop A); a table the page has read whole already is used as it is.
    const reads = React.useContext(LevelReadsContext);
    const paged = !seam && !!reads;
    const [heads, setHeads] = useState<Record<string, TableRead>>({});
    const headsRef = useRef<Record<string, TableRead>>({});
    const [rowsAt, setRowsAt] = useState<Record<string, RowsLevel>>({});
    const rowsRef = useRef<Record<string, RowsLevel>>({});
    const whole = (table: string): boolean => !!props.tables[table] && !!(props.tables[table] as TableRead).table;
    const overlay: Tables = Object.assign({}, props.tables);
    if (paged) {
        Object.keys(heads).forEach((table) => {
            if (!whole(table)) overlay[table] = heads[table];
        });
    }
    // The open level's tables: a skill part's are described for the way to each. The picked path reads in words from the page's own descriptions.
    const tables = seam ? seam.tablesFor(trail) : overlay;
    const pickedTables = paged ? overlay : props.tables;
    const readHead = (table: string, again?: boolean): void => {
        const held = headsRef.current[table];
        if (!reads || (held && !(again && held.state === 'failed'))) return;
        const put = (read: TableRead): void => {
            headsRef.current = Object.assign({}, headsRef.current, { [table]: read });
            if (alive.current) setHeads(headsRef.current);
        };
        put({ state: 'loading', table: null, failure: null });
        void reads.head(table).then((answer) => put(answer.ok ? { state: 'done', table: answer.table, failure: null } : { state: 'failed', table: null, failure: answer.failure }));
    };
    const readAt = (table: string, way: string[], again?: boolean): void => (seam ? seam.onRead(table, way, again) : paged && way.length > 0 && !whole(table) ? readHead(table, again) : props.onRead(table, again));
    const [query, setQuery] = useState('');
    const search = useRef<HTMLInputElement | null>(null);
    const box = useRef<HTMLButtonElement | null>(null);
    const list = useRef<HTMLDivElement | null>(null);
    // The list as mounted: the popup mounts after the render that opens it, so the pick is looked for once the list is there.
    const [listAt, setListAt] = useState<HTMLDivElement | null>(null);
    const listRef = useCallback((node: HTMLDivElement | null): void => {
        list.current = node;
        setListAt(node);
    }, []);
    const typed = query.trim();
    const on = tablesOnTrail(props.start, trail, tables);
    const here = on ? on[on.length - 1] : '';
    const read = here ? tables[here] : undefined;
    const levelRead = !!(read && read.table);
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // A field Chrona writes reaches its own table only, which the page has read.
    const own = props.fit.written || !!props.fit.direct;
    const local = open && typed && own ? searchOf(props.start, tables, props.fit, of, typed, props.tableName, L) : null;
    /** A search of the open level: its choices are narrowed here, and its related tables read in pages are searched by the server. */
    const searching = open && !!typed && !local;
    // A level read without its related tables' rows (a filter line's, a skill part's, a preference's, a territory's): they
    // come a page at a time as the list's end comes near, and a search of them is the server's, over the whole level, once
    // the typing rests. A picker's page carries what its seam adds, and is kept by it.
    const inRowsTrail = trail.filter((entry) => entry.charAt(0) === '~').length > 0;
    const seamRows = (seam && seam.rowsOf ? seam.rowsOf(trail) : null) || undefined;
    const wantRows = open && !!reads && !!read && !!read.table && !!read.table.rowsApart && !inRowsTrail && (seam ? !!seamRows : paged && !!props.fit.filter);
    const rowsKey = (seamRows ? here + '|' + JSON.stringify(seamRows) : here) + (typed ? '\n' + typed.toLowerCase() : '');
    const levelRows = wantRows ? rowsAt[rowsKey] : undefined;
    const putRows = (key: string, change: (before: RowsLevel | undefined) => RowsLevel): void => {
        rowsRef.current = Object.assign({}, rowsRef.current, { [key]: change(rowsRef.current[key]) });
        if (alive.current) setRowsAt(rowsRef.current);
    };
    const loadRows = (key: string, table: string, text: string): void => {
        if (!reads) return;
        putRows(key, () => ({ state: 'loading', rows: [], failure: null, paging: null }));
        void reads.rows(table, text, undefined, seamRows).then((answer) => putRows(key, () => (answer.ok ? { state: 'done', rows: answer.rows, next: answer.next, failure: null, paging: null } : { state: 'failed', rows: [], failure: answer.failure, paging: null })));
    };
    const moreRows = (): void => {
        const key = rowsKey;
        const held = rowsRef.current[key];
        if (!reads || !held || !held.next || (held.paging && held.paging.state === 'loading')) return;
        const table = here;
        const text = typed;
        const picker = seamRows;
        putRows(key, (before) => Object.assign({}, before || held, { paging: { state: 'loading', failure: null } }));
        void reads.rows(table, text, held.next, picker).then((answer) =>
            putRows(key, (before) => {
                const was = before || held;
                return answer.ok ? Object.assign({}, was, { rows: was.rows.concat(answer.rows), next: answer.next, paging: null }) : Object.assign({}, was, { paging: { state: 'failed', failure: answer.failure } });
            }),
        );
    };
    useEffect(() => {
        if (!wantRows || rowsRef.current[rowsKey]) return undefined;
        // The first page at once; a search once the typing rests.
        const table = here;
        const text = typed;
        const key = rowsKey;
        const timer = setTimeout(() => loadRows(key, table, text), text ? 300 : 0);
        return () => clearTimeout(timer);
    }, [wantRows, rowsKey]);
    const levelTables: Tables = wantRows && read && read.table ? Object.assign({}, tables, { [here]: { state: 'done', table: Object.assign({}, read.table, { relationships: read.table.relationships.concat(levelRows ? levelRows.rows : []) }), failure: null } }) : tables;
    const level = open ? levelOf(props.start, trail, levelTables, props.fit, of, props.tableName, L) : [];
    const raw = local ? [local] : searching ? levelFound(level, typed, wantRows ? 'rows' : undefined) : level;
    // A group draws its first choices only (shownGroups): a level of a large table holds thousands. A level's related tables read in pages are drawn as they come.
    // A level with no related tables: a filter line drops the group; a picker's first level says so, as its whole level did.
    const rowsNone = !!levelRows && levelRows.state === 'done' && levelRows.rows.length === 0 && !levelRows.next;
    // A search that found no related table drops the group: with nothing else found the list says that nothing matches.
    const narrowed = shownGroups(raw, L, wantRows ? 'rows' : undefined)
        .filter((group) => !(wantRows && group.key === 'rows' && rowsNone && (searching || !seam || (trail.length > 0 && !group.note))))
        .map((group) => (wantRows && group.key === 'rows' && rowsNone && !group.note ? Object.assign({}, group, { note: L.avOwnedNone }) : group));
    const groups = searching && levelRead && narrowed.length === 0 ? [noneFound(level, typed, L)] : narrowed;
    // Refresh: the levels this picker read itself are dropped with the session's.
    const epoch = reads ? reads.epoch : 0;
    const epochSeen = useRef(epoch);
    useEffect(() => {
        if (epochSeen.current === epoch) return;
        epochSeen.current = epoch;
        headsRef.current = {};
        setHeads({});
        rowsRef.current = {};
        setRowsAt({});
    }, [epoch]);
    // The tables to read: those on the picked path, so the pick shows in words, and the level that is open.
    // The page reads the tables of the pick whole for every place that names it; the picker itself words it from its own levels.
    const wanted = (picked ? tablesOfPath(props.start, picked, pickedTables) : [props.start]).filter((table) => !props.tables[table]);
    const wantedKey = wanted.join(' ') + (open && here && !tables[here] ? ' >' + here + '|' + trail.join('>') : '');
    // A level that will be read without its related tables asks for their first page with its own read, not after it
    // (loop D): the page is drawn once the level is.
    const rowsWith = open && !typed && !!reads && !inRowsTrail && (seam ? !!seamRows : paged && !!props.fit.filter && trail.length > 0 && !whole(here));
    useEffect(() => {
        wanted.forEach((table) => props.onRead(table));
        if (open && here && !tables[here]) {
            readAt(here, trail);
            if (rowsWith && !rowsRef.current[rowsKey]) loadRows(rowsKey, here, '');
        }
    }, [wantedKey]);
    useEffect(() => {
        if (!open) return;
        if (search.current) search.current.focus();
    }, [open, trail.join('>')]);
    // The pick in view (setup-pages.md section 5.1, Opening), also a pick that is refused: once the list is mounted and its level is read.
    useEffect(() => {
        if (!open || !listAt || !levelRead) return;
        const at = listAt.querySelector('[data-picked="true"]') as HTMLElement | null;
        if (at && at.scrollIntoView) at.scrollIntoView({ block: 'nearest' });
    }, [open, trail.join('>'), listAt, levelRead]);

    const close = (): void => {
        setOpen(false);
        setQuery('');
        if (box.current) box.current.focus();
    };
    const step = (to: string[]): void => {
        setTrail(to);
        setQuery('');
        if (search.current) search.current.focus();
    };
    const choose = (option: PickOption): void => {
        if (option.disabled) return;
        if (option.kind === 'step') {
            step(option.trail);
            return;
        }
        close();
        props.onPick(option.kind === 'column' ? { kind: 'column', path: pathOf(option.trail, option.column) } : { kind: option.kind });
    };
    const onKey = (event: { key: string; target: unknown; ctrlKey: boolean; metaKey: boolean; altKey: boolean; preventDefault: () => void; stopPropagation: () => void }): void => {
        const target = event.target as HTMLElement;
        const inSearch = target === search.current;
        const item = target.closest ? (target.closest('[data-pick]') as HTMLElement | null) : null;
        const back = (): void => {
            if (trail.length === 0 || typed) return;
            event.preventDefault();
            step(trail.slice(0, -1));
        };
        if (event.key === 'Backspace' && (inSearch ? !query : true)) back();
        else if (event.key === 'ArrowLeft' && (inSearch ? !query : true)) back();
        else if (event.key === 'ArrowRight' && item && item.getAttribute('data-pick-kind') === 'step' && item.getAttribute('aria-disabled') !== 'true') {
            event.preventDefault();
            step((item.getAttribute('data-pick-trail') || '').split('>'));
        } else if (event.key === 'Enter' && inSearch) {
            const first = firstUsable(groups);
            if (first) {
                event.preventDefault();
                choose(first);
            }
        } else if (event.key === 'ArrowDown' && inSearch) {
            const first = list.current ? (list.current.querySelector('[data-pick]') as HTMLElement | null) : null;
            if (first) {
                event.preventDefault();
                first.focus();
            }
        } else if (!inSearch && event.key.length === 1 && event.key !== ' ' && !event.ctrlKey && !event.metaKey && !event.altKey && search.current) {
            // Typing goes to the search.
            event.preventDefault();
            setQuery(query + event.key);
            search.current.focus();
        }
    };

    // A picked column in a related table's rows reads "Any {table} row › column".
    // In a filter line a column in a related table's rows reads "Any {table} row"; a skill part names the related table itself.
    const labels = picked ? pathLabels(props.start, picked, pickedTables, seam ? undefined : (table) => fill(L.anyRow, { table: props.tableName(table) })) : null;
    const pickedRead = picked ? tablesOfPath(props.start, picked, pickedTables).map((table) => pickedTables[table]).filter((one) => !!one && one.state === 'failed') : [];
    const pickedFailed = pickedRead.length > 0 ? (pickedRead[0] as TableRead) : null;
    const crumbs = [props.tableName(props.start)].concat(pathLabels(props.start, pathOf(trail, ''), tables).steps);
    const shown = of.value && of.value.fixed ? (
        <span>{L.aFixedValue}</span>
    ) : !picked || !labels ? (
        of.optional && of.nonePicked ? <span>{of.noneLabel || L.notUsed}</span> : <span className={s.holder}>{of.optional && of.nonePicked === undefined ? L.notUsed : props.holder || L.pickColumn}</span>
    ) : !labels.known ? (
        pickedFailed ? <span className={s.pathText}>{picked.column}</span> : <Spinner size="extra-tiny" label={fill(L.readingColumns, { table: props.tableName(props.start) })} labelPosition="after" />
    ) : labels.deleted ? (
        <span>{fill(L.columnDeleted, { column: labels.column })}</span>
    ) : (
        <PathText steps={labels.steps} column={labels.column} styles={s} />
    );
    const title = picked && labels && labels.known && !labels.deleted ? labels.steps.concat(labels.column).join(' › ') : undefined;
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
                    // It opens on the level of its current pick.
                    if (data.open) setTrail(picked && tablesOnTrail(props.start, trailOf(picked), pickedTables) ? trailOf(picked) : []);
                }}
            >
                <PopoverTrigger disableButtonEnhancement>
                    <Button ref={box} className={mergeClasses(s.pickBox, invalid && s.pickInvalid)} appearance="outline" icon={<ChevronDown16Regular />} iconPosition="after" aria-haspopup="dialog" aria-label={fill(L.columnOf, { field: of.fieldLabel }) + (title ? ': ' + title : '')} aria-invalid={invalid || undefined} title={title} data-focus={'f-' + props.marker} data-pick-box="">
                        <span className={s.pickShown}>{shown}</span>
                    </Button>
                </PopoverTrigger>
                <PopoverSurface className={s.pickSurface} aria-label={fill(L.columnOf, { field: of.fieldLabel })} data-pick-popup={props.marker} onKeyDown={onKey as never}>
                    <SearchInput ref={search} className={s.pickSearch} value={query} onValue={setQuery} clearLabel={L.clearSearch} placeholder={own ? L.searchColumns : L.searchHere} aria-label={fill(L.searchOf, { field: of.fieldLabel })} autoComplete="off" data-pick-search="" />
                    {/* The path stays while a search is typed: it names the table the search is on. */}
                    {(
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
                    )}
                    <div className={s.pickList} ref={listRef}>
                        {!local && read && read.state === 'failed' && read.failure ? (
                            <ReadFail text={tableFailText(read.failure, props.tableName(here), L)} onAgain={() => readAt(here, trail, true)} styles={s} />
                        ) : !local && (!read || !read.table) ? (
                            <ReadWait text={fill(L.readingColumns, { table: props.tableName(here || props.start) })} styles={s} />
                        ) : (
                            <MenuList>
                                {groups.map((group, index) => [
                                    index > 0 ? <MenuDivider key={group.key + '-line'} /> : null,
                                    <MenuGroup key={group.key} data-pick-group={group.key}>
                                        {group.heading ? <MenuGroupHeader className={s.pickHeading}>{group.heading}</MenuGroupHeader> : null}
                                        {group.reason ? <div className={s.listNote} role="note" data-group-reason="">{group.reason}</div> : null}
                                        {group.note ? <div className={s.listNote} role="note" data-group-note="">{group.note}</div> : null}
                                        {group.more ? <div className={s.listNote} role="note" data-group-more="">{group.more}</div> : null}
                                        {group.options.map((option) => (
                                            <MenuItem
                                                key={option.id}
                                                className={s.pickItem}
                                                icon={{
                                                    className: s.pickLead,
                                                    children: [
                                                        <span key="check" className={s.pickCheck} data-pick-check="">{option.picked ? <Checkmark16Regular /> : null}</span>,
                                                        <span key="type" className={s.pickType}><PickIcon kind={option.kind} rows={option.rows} /></span>,
                                                    ],
                                                }}
                                                disabled={option.disabled}
                                                secondaryContent={option.kind === 'step' && !option.disabled ? <ChevronRight16Regular aria-hidden="true" /> : undefined}
                                                onClick={() => choose(option)}
                                                aria-current={option.picked || undefined}
                                                data-pick={option.id}
                                                data-pick-kind={option.kind}
                                                data-pick-trail={option.trail.join('>')}
                                                data-picked={option.picked ? 'true' : undefined}
                                            >
                                                <span className={s.option}>
                                                    <span>
                                                        {option.label}
                                                        {option.target ? <span className={mergeClasses(s.pickSoft, option.disabled && s.pickSoftOff)}>{' ' + option.target}</span> : null}
                                                    </span>
                                                    {option.sub ? <span className={s.optionNote}>{option.sub}</span> : null}
                                                    {option.reason ? <span className={s.optionNote} data-option-reason="">{option.reason}</span> : null}
                                                </span>
                                            </MenuItem>
                                        ))}
                                        {wantRows && group.key === 'rows' ? (
                                            !levelRows || levelRows.state === 'loading' ? (
                                                <ReadWait text={typed ? L.sampleSearching : L.readingTableList} styles={s} />
                                            ) : levelRows.state === 'failed' && levelRows.failure ? (
                                                <ReadFail text={tableFailText(levelRows.failure, props.tableName(here), L)} onAgain={() => loadRows(rowsKey, here, typed)} styles={s} />
                                            ) : levelRows.next ? (
                                                <PageEnd list={listAt} rows={levelRows.rows.length} paging={levelRows.paging} onNear={moreRows} styles={s} />
                                            ) : null
                                        ) : null}
                                    </MenuGroup>,
                                ])}
                            </MenuList>
                        )}
                    </div>
                </PopoverSurface>
            </Popover>
            {pickedFailed && pickedFailed.failure ? (
                <ReadFail text={tableFailText(pickedFailed.failure, props.tableName(props.start), L)} onAgain={() => tablesOfPath(props.start, picked as PathDoc, pickedTables).forEach((table) => props.onRead(table, true))} styles={s} />
            ) : null}
        </div>
    );
}

/**
 * The typed input of a fixed value (setup-pages.md section 5.2): a number, a length with Minutes or Hours, a date, a date
 * and time, or text. It refuses a wrong character as it is typed and tells its row which sentence says why (`onRefused`,
 * until the next key it takes, or until the box loses the focus): the row shows that sentence, or what the server says of
 * the value, on one line under the whole value unit. A refused key alone leaves a valid value without the red border. The draft holds a value only once the text is one; until then the box has the red border.
 */
export function FixedInput(props: { marker: string; label: string; coordinate: boolean; fixed: FixedDoc; wrong: boolean; onRefused: (key: string) => void; onChange: (fixed: FixedDoc) => void; styles: Styles }) {
    const s = props.styles;
    const type = props.fixed.type;
    const held = fixedText(props.fixed);
    const [text, setText] = useState(held);
    const unit = props.fixed.unit || 'minutes';
    // A value put back from outside (Discard changes, Undo) shows in the box; a text that is no value yet stays as typed.
    useEffect(() => {
        if (fixedText(fixedOf(type, text, unit)) !== held) setText(held);
    }, [held]);
    const change = (value: string): void => {
        const taken = typedFixed(type, props.coordinate, value, text);
        props.onRefused(taken.refused);
        if (taken.text === text) return;
        setText(taken.text);
        const next = fixedOf(type, taken.text, unit);
        if (fixedText(next) !== held) props.onChange(next);
    };
    // A value not entered yet is simply missing: its error state waits for a touch (key: the marker and "-fixed").
    const quiet = useReveal().quiet(props.marker + '-fixed');
    const invalid = held === '' ? !quiet : props.wrong;
    const aria = fill(L.fixedOf, { field: props.label });
    return (
        <div className={mergeClasses(s.fixedField, type === 'duration' && s.fixedLine)} onBlur={() => afterRelease(() => props.onRefused(''))} data-fixed={props.marker} data-reveal={props.marker + '-fixed'}>
            {type === 'duration' ? (
                <div className={s.len}>
                    <Input className={mergeClasses(s.tripInput, invalid && s.inputInvalid)} inputMode="numeric" autoComplete="off" placeholder={L.holderLength} aria-label={aria} aria-invalid={invalid || undefined} value={text} onChange={(event, data) => change(data.value)} data-fixed-input="" />
                    <Dropdown className={s.tripUnit} aria-label={fill(L.unitOf, { field: props.label })} positioning={BELOW} listbox={LIST} value={unit === 'hours' ? L.hours : L.minutes} selectedOptions={[unit]} onOptionSelect={(event, data) => data.optionValue && data.optionValue !== unit && props.onChange(fixedOf(type, text, data.optionValue))} data-fixed-unit="">
                        <Option value="minutes">{L.minutes}</Option>
                        <Option value="hours">{L.hours}</Option>
                    </Dropdown>
                </div>
            ) : type === 'date' || type === 'dateTime' ? (
                <DateBox time={type === 'dateTime'} className={mergeClasses(s.fixedDate, invalid && s.inputInvalid)} invalid={invalid} value={text} label={aria} marker="data-fixed-input" onChange={change} />
            ) : type === 'number' ? (
                <Input className={mergeClasses(s.tripInput, invalid && s.inputInvalid)} inputMode={props.coordinate ? 'decimal' : 'numeric'} autoComplete="off" placeholder={L.holderNumber} aria-label={aria} aria-invalid={invalid || undefined} value={text} onChange={(event, data) => change(data.value)} data-fixed-input="" />
            ) : (
                <Input className={mergeClasses(s.fixedText, invalid && s.inputInvalid)} autoComplete="off" placeholder={L.holderText} aria-label={aria} aria-invalid={invalid || undefined} value={text} onChange={(event, data) => change(data.value)} data-fixed-input="" />
            )}
        </div>
    );
}

/**
 * A date, or a date and time: the browser's own date input inside Fluent's Input (the platform's Fluent has no date and
 * time picker). The browser draws that input's calendar mark by the colour scheme, and the page is not told its host's
 * theme: the box reads the theme's resolved background (--colorNeutralBackground1) where it stands, once when it shows,
 * and sets `color-scheme` to dark or light by that colour's lightness (schemeOf).
 */
export function DateBox(props: { time: boolean; className: string; invalid: boolean; value: string; label?: string; marker: string; onChange: (value: string) => void }) {
    const box = useRef<HTMLInputElement | null>(null);
    const [scheme, setScheme] = useState('');
    useEffect(() => {
        if (box.current) setScheme(schemeOf(getComputedStyle(box.current).getPropertyValue('--colorNeutralBackground1')));
    }, []);
    const mark: Record<string, string> = {};
    if (props.marker) mark[props.marker] = '';
    return <Input ref={box} className={props.className} input={{ style: scheme ? ({ colorScheme: scheme } as never) : undefined }} type={props.time ? 'datetime-local' : 'date'} aria-label={props.label} aria-invalid={props.invalid || undefined} value={props.value} onChange={(event, data) => props.onChange(data.value)} data-scheme={scheme} {...mark} />;
}

export type SampleFound = { ok: true; found: RecordRef[] } | { ok: false; failure: Failure };

/**
 * The sample record: a picker with a search, not a list of every record (setup-pages.md section 5.3). It lists five
 * records; typing finds the rest on the server, by the start of the name. One choice serves the table's Fields.
 */
export function SamplePicker(props: { side: Side; sample: SampleDoc | null; last?: RecordRef | null; disabled: boolean; onPick: (id: string) => void; search: (text: string) => Promise<SampleFound>; info?: string; marker?: string; styles: Styles }) {
    const s = props.styles;
    const sample = props.sample;
    const [query, setQuery] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const [found, setFound] = useState<{ text: string; state: ReadState; records: RecordRef[]; failure: Failure | null }>({ text: '', state: 'idle', records: [], failure: null });
    const asked = useRef(0);
    const typed = (query || '').trim();
    const look = (text: string): void => {
        const mine = ++asked.current;
        setFound({ text: text, state: 'loading', records: [], failure: null });
        void props.search(text).then((answer) => {
            if (mine !== asked.current) return;
            setFound(answer.ok ? { text: text, state: 'done', records: answer.found, failure: null } : { text: text, state: 'failed', records: [], failure: answer.failure });
        });
    };
    useEffect(() => {
        if (!open || !typed) {
            asked.current++;
            return undefined;
        }
        // A search is asked once the typing rests.
        const timer = setTimeout(() => look(typed), 300);
        return () => clearTimeout(timer);
    }, [open, typed]);
    const current = sample && sample.record ? sample.record : null;
    // With nothing typed: the first five, and the sample itself when it is not among them.
    const first = sample ? sample.found.slice(0, 5) : [];
    const listed = !typed ? (current && first.filter((one) => one.id === current.id).length === 0 ? first.slice(0, 4).concat([current]) : first) : found.text === typed && found.state === 'done' ? found.records : [];
    const waiting = !!typed && (found.text !== typed || found.state === 'loading');
    return (
        <Field className={s.sampleField} orientation="horizontal" label={explained(L.sampleRecord, props.info || L.sampleInfo, props.marker || 'sample-' + props.side, s) as never} data-sample={props.marker ? 'mods' : props.side}>
            {(control) => (
                <SearchCombobox query={query} onClear={() => setQuery('')} clearLabel={L.clearSearch}
                    {...control}
                    className={s.samplePicker}
                    positioning={BELOW}
                    listbox={LIST}
                    disabled={props.disabled}
                    // After a failed check the box is no empty box: it keeps the last sample's name, or says why it has none.
                    placeholder={open ? L.sampleSearch : props.disabled && !current && !props.last ? L.sampleWaits : ''}
                    value={query === null ? (current ? current.name || L.noName : props.disabled && props.last ? props.last.name || L.noName : '') : query}
                    selectedOptions={current ? [current.id] : []}
                    open={open}
                    onOpenChange={(event, data) => {
                        setOpen(data.open);
                        setQuery(data.open ? '' : null);
                    }}
                    onChange={(event) => setQuery((event.target as HTMLInputElement).value)}
                    onOptionSelect={(event, data) => {
                        // Typing over a picked record clears Fluent's selection, with no option: that is no pick.
                        if (!data.optionValue) return;
                        setQuery(null);
                        if (!current || data.optionValue !== current.id) props.onPick(data.optionValue);
                    }}
                    data-sample-box=""
                >
                    {waiting ? (
                        <div className={s.listNote} role="status" data-sample-wait="">{L.sampleSearching}</div>
                    ) : typed && found.state === 'failed' && found.failure ? (
                        <div role="alert" data-sample-failed="">
                            <ReadFail text={found.failure.kind === 'fault' ? found.failure.sentence : found.failure.kind === 'denied' ? L.tablesDenied : L.sampleUnread} onAgain={() => look(typed)} styles={s} />
                        </div>
                    ) : listed.length > 0 ? (
                        listed.map((record) => (
                            <Option key={record.id} value={record.id} text={record.name || L.noName} data-sample-option={record.id}>
                                {record.name || L.noName}
                            </Option>
                        ))
                    ) : (
                        <div className={s.listNote} role="note" data-sample-none="">{typed ? fill(L.sampleNone, { text: typed }) : L.recordsNone}</div>
                    )}
                </SearchCombobox>
            )}
        </Field>
    );
}
