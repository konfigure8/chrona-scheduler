import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Button, Checkbox, Combobox, Dropdown, Input, Menu, MenuItem, MenuList, MenuPopover, MenuTrigger, Option, Radio, RadioGroup, Spinner, mergeClasses } from '@fluentui/react-components';
import { Add16Regular, Delete16Regular, MoreHorizontal20Regular } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { CHECKS_SHOWN, DATE_LOCALES, OPERATOR_WORDS, addGroup, addLine, canonical, conditionKey, deleteGroup, filterItems, filterProblemText, filterRefusal, fixedOf, fixedText, groupLines, isMatching, lineNeed, linePlace, lineProblems, linesOf, optionFixed, optionText, problemPart, removeLine, takesOf, toggledValue, typedNumber, ungroup, withColumn, withJoin, withLine, withOperator, withUse, withValue, withValues } from './setupLogic';
import type { CondDoc, Conditions, Failure, FilterDoc, Fit, FixedDoc, LineAt, PathDoc, PickerOf, Problem, ReadState, RecordRef, Tables } from './setupLogic';
import { BELOW, Info, LIST, ReadFail, SearchCombobox, Under, afterRelease, useReveal } from './setupShell';
import type { Styles } from './setupShell';
import { ColumnPicker, DateBox } from './setupPicker';

// The filter editor (setup-pages.md section 10): "All records" or "Only records that match", then lines of column,
// operator and value under "All of these" or "Any of these", with one level of groups. One part that takes a table, a
// filter and a place: the two Which sections mount it, and "Which rows count" mounts it as it is.
//
// The editor holds no filter logic (decision D1). A line's column is the one picker, in its filter mode. Once a column
// is picked, chr_AdapterDescribe (part `condition`, one call for each column, kept for the visit) says which operators
// it takes, the kind of value and the values to offer; a lookup's record search is one more call once the typing
// rests. Whether a line is right and how many records match is its owner's check (chr_AdapterCheckDraft): the editor
// shows that check's problems under their lines and its count under the lines. On its own the editor says only that
// a part of a line is still empty, as soon as it shows, and refuses a wrong character in a number as it is typed: that
// sentence shows until the next key the box takes or until it loses the focus, and alone it leaves the box without red.
export type RecordsFound = { ok: true; records: RecordRef[] } | { ok: false; failure: Failure };
/** How many records the filter keeps, as its owner had them counted: counting, counted, or failed with what to say. */
export type FilterCount = { state: 'counting' | 'done' | 'failed'; matching: number; total: number; failText: string; onAgain: () => void };
export type FilterEditorProps = {
    /** The editor's marker on the page: its ids and data attributes. */
    marker: string;
    /** The table the filter reads. */
    table: string;
    /** The filter's place, as the server names it in its problems. */
    place: string;
    /** The filter as the draft holds it; null is every record. */
    filter: FilterDoc | null;
    /** The two choices' words ("All records", "Only records that match"), the group's name, and what the records are called. */
    allLabel: string;
    matchLabel: string;
    label: string;
    records: string;
    /** The server's problems of the filter as it stands; `checked` says its check has answered for this filter. */
    problems: Problem[];
    checked: boolean;
    /** Absent where the filter's owner has no count of its own (the rows of an availability source): no count shows. */
    count?: FilterCount;
    tables: Tables;
    onReadTable: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    conditions: Conditions;
    /** Reads what a picked column takes, once; `records` are the record ids its lines hold, to be named. */
    onCondition: (table: string, path: PathDoc, records: string[], again?: boolean) => void;
    /** The names of the records the page has read, by id. */
    recordNames: Record<string, string>;
    searchRecords: (table: string, path: PathDoc, text: string) => Promise<RecordsFound>;
    /** `typed` says the change was typed: its check waits until the typing rests. */
    onChange: (filter: FilterDoc | null, typed: boolean) => void;
    /** Rings the editor for a moment, after a link went to it. */
    flash: boolean;
    styles: Styles;
};
export type PickItem = { key: string; text: string; fixed: FixedDoc };

/**
 * A value picked from a list the server gave: a choice's values, Yes or No, or the text values found. One value is a
 * dropdown, with a "Type to filter" box in the control when the list is longer than 6 (setup-pages.md section 3);
 * "is one of" is check boxes, or one list with check marks when there are many.
 */
export function ListPick(props: { items: PickItem[]; picked: FixedDoc[]; many: boolean; invalid: boolean; aria: string; note: string; onPick: (values: FixedDoc[]) => void; styles: Styles }) {
    const s = props.styles;
    const [query, setQuery] = useState<string | null>(null);
    const pickedKeys = props.picked.map((one) => canonical(one));
    const byKey = (key: string): PickItem | undefined => props.items.filter((item) => item.key === key)[0];
    const shown = pickedKeys.map((key) => {
        const item = byKey(key);
        return item ? item.text : fixedText(JSON.parse(key) as FixedDoc);
    }).join(', ');
    const pick = (keys: string[]): void => props.onPick(keys.map((key) => byKey(key)).filter((item) => !!item).map((item) => (item as PickItem).fixed));
    if (props.many && props.items.length <= CHECKS_SHOWN) {
        return (
            <div className={s.checks} role="group" aria-label={props.aria} data-line-checks="">
                {props.items.map((item) => (
                    <Checkbox key={item.key} label={<span className={s.radioLabel}>{item.text}</span>} checked={pickedKeys.indexOf(item.key) >= 0} onChange={(event, data) => props.onPick(toggledValue(props.picked, item.fixed, data.checked === true))} data-check={item.text} />
                ))}
                {props.note ? <span className={mergeClasses(s.caption, s.checksNote)}>{props.note}</span> : null}
            </div>
        );
    }
    const note = props.note ? <div className={s.listNote} role="note" data-list-note="">{props.note}</div> : null;
    if (props.many || props.items.length <= 6) {
        return (
            <Dropdown className={s.condControl} multiselect={props.many} aria-label={props.aria} aria-invalid={props.invalid || undefined} positioning={BELOW} listbox={LIST} placeholder={props.many ? L.pickValues : L.pickValue} value={shown} selectedOptions={pickedKeys} onOptionSelect={(event, data) => pick(props.many ? data.selectedOptions : data.optionValue ? [data.optionValue] : [])} data-line-list="">
                {props.items.map((item) => (
                    <Option key={item.key} value={item.key} text={item.text}>{item.text}</Option>
                ))}
                {note}
            </Dropdown>
        );
    }
    const typed = (query || '').trim().toLowerCase();
    const listed = typed ? props.items.filter((item) => item.text.toLowerCase().indexOf(typed) >= 0) : props.items;
    return (
        <SearchCombobox query={query} onClear={() => setQuery('')} clearLabel={L.clearSearch}
            className={s.condControl}
            aria-label={props.aria}
            aria-invalid={props.invalid || undefined}
            positioning={BELOW}
            listbox={LIST}
            placeholder={query === null ? L.pickValue : L.typeToFilter}
            value={query === null ? shown : query}
            selectedOptions={pickedKeys}
            onOpenChange={(event, data) => setQuery(data.open ? '' : null)}
            onChange={(event) => setQuery((event.target as HTMLInputElement).value)}
            onOptionSelect={(event, data) => {
                // Typing over a picked value clears Fluent's selection, with no option: that is no pick.
                if (!data.optionValue) return;
                setQuery(null);
                pick([data.optionValue]);
            }}
            data-line-list=""
        >
            {listed.length > 0 ? listed.map((item) => <Option key={item.key} value={item.key} text={item.text}>{item.text}</Option>) : <div className={s.listNote} role="note">{fill(L.nothingMatches, { text: (query || '').trim() })}</div>}
            {note}
        </SearchCombobox>
    );
}

/**
 * The records of a lookup: a picker with a search, not a list of every record. It lists the records the line holds and
 * the first five the server gave; typing finds the rest on the server, by the start of the name. "is one of" picks several.
 */
export function RecordPick(props: { many: boolean; picked: string[]; names: Record<string, string>; first: RecordRef[]; search: (text: string) => Promise<RecordsFound>; invalid: boolean; aria: string; onPick: (ids: string[]) => void; styles: Styles }) {
    const s = props.styles;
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
            setFound(answer.ok ? { text: text, state: 'done', records: answer.records, failure: null } : { text: text, state: 'failed', records: [], failure: answer.failure });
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
    const name = (id: string): string => props.names[id] || L.recordUnknown;
    // With nothing typed: the records the line holds, then the first five.
    const held = props.picked.map((id) => ({ id: id, name: name(id) }));
    const listed = !typed ? held.concat(props.first.filter((one) => props.picked.indexOf(one.id) < 0)) : found.text === typed && found.state === 'done' ? found.records : [];
    const waiting = !!typed && (found.text !== typed || found.state === 'loading');
    return (
        <SearchCombobox query={query} onClear={() => setQuery('')} clearLabel={L.clearSearch}
            className={s.condControl}
            multiselect={props.many}
            aria-label={props.aria}
            aria-invalid={props.invalid || undefined}
            positioning={BELOW}
            listbox={LIST}
            placeholder={open ? L.sampleSearch : props.many ? L.pickValues : L.pickValue}
            value={query === null ? held.map((one) => one.name).join(', ') : query}
            selectedOptions={props.picked}
            open={open}
            onOpenChange={(event, data) => {
                setOpen(data.open);
                setQuery(data.open ? '' : null);
            }}
            onChange={(event) => setQuery((event.target as HTMLInputElement).value)}
            onOptionSelect={(event, data) => {
                // Typing over a picked record clears Fluent's selection, with no option: that is no pick.
                if (!data.optionValue) return;
                if (!props.many) setQuery(null);
                props.onPick(props.many ? data.selectedOptions : [data.optionValue]);
            }}
            data-line-records=""
        >
            {waiting ? (
                <div className={s.listNote} role="status">{L.sampleSearching}</div>
            ) : typed && found.state === 'failed' && found.failure ? (
                <div role="alert" data-records-failed="">
                    <ReadFail text={found.failure.kind === 'fault' ? found.failure.sentence : found.failure.kind === 'denied' ? L.tablesDenied : L.sampleUnread} onAgain={() => look(typed)} styles={s} />
                </div>
            ) : listed.length > 0 ? (
                listed.map((record) => (
                    <Option key={record.id} value={record.id} text={record.name || L.noName}>{record.name || L.noName}</Option>
                ))
            ) : (
                <div className={s.listNote} role="note" data-records-none="">{typed ? fill(L.sampleNone, { text: typed }) : L.recordsNone}</div>
            )}
        </SearchCombobox>
    );
}

/** A typed value: a number that refuses a wrong character as it is typed, a date, or text with the values found offered. */
export function TypedValue(props: { kind: string; whole: boolean; fixed: FixedDoc | undefined; found: string[]; foundMore: boolean; invalid: boolean; aria: string; onValue: (fixed: FixedDoc | null) => void; onRefused: (key: string) => void; styles: Styles }) {
    const s = props.styles;
    const kind = props.kind;
    const held = fixedText(props.fixed);
    const [text, setText] = useState(held);
    // A value put back from outside (Discard changes, Undo) shows in the box; a text that is no value yet stays as typed.
    useEffect(() => {
        if (fixedText(fixedOf(kind, text, '')) !== held) setText(held);
    }, [held]);
    const take = (value: string): void => {
        const taken = kind === 'number' ? typedNumber(value, text, props.whole) : { text: value, refused: '' };
        props.onRefused(taken.refused);
        if (taken.text === text) return;
        setText(taken.text);
        const next = fixedOf(kind, taken.text, '');
        if (fixedText(next) !== held) props.onValue(fixedText(next) === '' ? null : next);
    };
    if (kind === 'number') return <Input className={s.condControl} inputMode={props.whole ? 'numeric' : 'decimal'} autoComplete="off" placeholder={L.holderNumber} aria-label={props.aria} aria-invalid={props.invalid || undefined} value={text} onChange={(event, data) => take(data.value)} onBlur={() => afterRelease(() => props.onRefused(''))} data-line-input="" />;
    if (kind === 'date') return <DateBox time={false} className={s.condControl} invalid={props.invalid} value={text} label={props.aria} marker="data-line-input" onChange={take} />;
    const typed = text.trim().toLowerCase();
    const listed = typed ? props.found.filter((one) => one.toLowerCase().indexOf(typed) >= 0 && one !== text) : props.found;
    return (
        <Combobox className={s.condControl} freeform aria-label={props.aria} aria-invalid={props.invalid || undefined} positioning={BELOW} listbox={LIST} placeholder={L.holderText} value={text} selectedOptions={[]} onChange={(event) => take((event.target as HTMLInputElement).value)} onOptionSelect={(event, data) => data.optionValue !== undefined && take(data.optionValue)} data-line-input="">
            {listed.map((one) => (
                <Option key={one} value={one} text={one}>{one}</Option>
            ))}
            {props.foundMore ? <div className={s.listNote} role="note" data-list-note="">{fill(L.foundMoreNote, { count: String(props.found.length) })}</div> : null}
        </Combobox>
    );
}

export function FilterEditor(props: FilterEditorProps) {
    const s = props.styles;
    // A part of a line that is simply still empty keeps its sentence and its red border back until it is touched, or the builder tries to go on (setupShell, useReveal).
    const reveal = useReveal();
    const filter = props.filter;
    const matching = isMatching(filter);
    const root = useRef<HTMLDivElement | null>(null);
    /** The editor's own width: a line goes to two rows under 820 pixels, and stacks under 520. */
    const [width, setWidth] = useState(0);
    /** The number box that last refused a key, and the sentence that says what it takes. */
    const [refusedAt, setRefusedAt] = useState<{ line: string; key: string }>({ line: '', key: '' });
    const uid = 'filter-' + props.marker;
    useEffect(() => {
        const node = root.current;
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
    }, []);

    const lines = matching ? linesOf(filter) : [];
    /** The record ids the lines on one column hold: the server names them with the column's answer. */
    const idsOf = (key: string): string[] => {
        const out: string[] = [];
        lines.forEach((one) => {
            if (!one.line.column || conditionKey(props.table, one.line.column) !== key) return;
            (one.line.values || []).concat(one.line.value ? [one.line.value] : []).forEach((fixed) => {
                if (fixed.type === 'record' && typeof fixed.value === 'string' && out.indexOf(fixed.value) < 0) out.push(fixed.value);
            });
        });
        return out;
    };
    // What each picked column takes: one read for each column, when its line first shows.
    const wanted: { key: string; path: PathDoc }[] = [];
    lines.forEach((one) => {
        if (!one.line.column) return;
        const key = conditionKey(props.table, one.line.column);
        if (!props.conditions[key] && wanted.filter((other) => other.key === key).length === 0) wanted.push({ key: key, path: one.line.column });
    });
    const wantedKey = wanted.map((one) => one.key).join(' ');
    useEffect(() => {
        wanted.forEach((one) => props.onCondition(props.table, one.path, idsOf(one.key)));
    }, [wantedKey]);

    const change = (next: FilterDoc | null, typed?: boolean): void => props.onChange(next, typed === true);
    const focusOn = (marker: string): void => {
        setTimeout(() => {
            const node = root.current ? (root.current.querySelector('[data-action="' + marker + '"]') as HTMLElement | null) : null;
            if (node) node.focus();
        }, 0);
    };
    const joinPick = (group: number, value: string, aria: string) => (
        <Dropdown className={s.filterJoin} aria-label={aria} positioning={BELOW} listbox={LIST} value={value === 'any' ? L.joinAny : L.joinAll} selectedOptions={[value === 'any' ? 'any' : 'all']} onOptionSelect={(event, data) => data.optionValue && data.optionValue !== value && filter && change(withJoin(filter, group, data.optionValue))} data-join={group < 0 ? 'filter' : String(group)}>
            <Option value="all">{L.joinAll}</Option>
            <Option value="any">{L.joinAny}</Option>
        </Dropdown>
    );

    /** One line: column, operator, value, Remove; under it the one sentence that says what to pick or fix. */
    const row = (at: LineAt, line: CondDoc) => {
        if (!filter) return null;
        const id = at.inner < 0 ? String(at.item) : at.item + '-' + at.inner;
        const name = at.inner < 0 ? fill(L.conditionN, { n: String(at.item + 1) }) : fill(L.groupConditionN, { group: String(at.item + 1), n: String(at.inner + 1) });
        const place = linePlace(props.place, at);
        const key = line.column ? conditionKey(props.table, line.column) : '';
        const read = key ? props.conditions[key] : undefined;
        const support = read && read.support ? read.support : null;
        const usable = support && !support.refused ? support : null;
        // While what the column takes could not be read, the line says that, with Try again, and asks for nothing it cannot offer.
        const unread = !!read && read.state === 'failed';
        const lineKey = props.marker + '-line-' + id;
        const missing = unread ? null : lineNeed(line, support);
        const hushed = !!missing && reveal.quiet(missing.part === 'column' ? lineKey : lineKey + '-' + missing.part);
        const need = hushed ? null : missing;
        const mine = props.checked && !unread ? lineProblems(props.problems, place) : [];
        const takes = takesOf(usable, line.operator);
        const typedKey = refusedAt.line === id ? refusedAt.key : '';
        // What the box refused comes first; then the part still empty; then what the server says of the line; a column
        // the server's answer refuses says so before the check does.
        const says = typedKey ? L[typedKey] : hushed ? '' : need ? L[need.key] : mine.length > 0 ? filterProblemText(mine[0], L, DATE_LOCALES[LANG]) : support && support.refused ? filterRefusal(support.refusedCode, support.refused, L) + ' ' + L.pickAnother : '';
        // The part that is red: a part still empty or one the server names. A refused key alone shows its sentence only.
        const part = hushed ? '' : need ? need.part : mine.length > 0 ? problemPart(mine[0], place) || 'column' : support && support.refused ? 'column' : '';
        const setLine = (next: CondDoc, typed?: boolean): void => change(withLine(filter, at, next), typed);
        const onRefused = (refused: string): void => setRefusedAt((before) => (before.line === id && before.key === refused ? before : refused || before.line === id ? { line: id, key: refused } : before));
        const picked = line.values ? line.values : line.value ? [line.value] : [];
        const aria = fill(takes === 'list' ? L.valuesOfLine : L.valueOfLine, { line: name });
        const wrongValue = part === 'value';
        let valueControl: JSX.Element | null = null;
        if (usable && (takes === 'one' || takes === 'list')) {
            const many = takes === 'list';
            if (usable.value === 'record') {
                valueControl = (
                    <RecordPick
                        many={many}
                        picked={picked.map((fixed) => String(fixed.value))}
                        names={props.recordNames}
                        first={usable.records || []}
                        search={(text) => props.searchRecords(props.table, line.column as PathDoc, text)}
                        invalid={wrongValue}
                        aria={aria}
                        onPick={(ids) => setLine(many ? withValues(line, ids.map((one) => ({ type: 'record', value: one }))) : withValue(line, { type: 'record', value: ids[0] }))}
                        styles={s}
                    />
                );
            } else if (usable.value === 'choice' || usable.value === 'boolean' || (usable.value === 'text' && many)) {
                const items: PickItem[] = usable.value === 'text' ? (usable.found || []).map((one) => ({ key: canonical({ type: 'text', value: one }), text: one, fixed: { type: 'text', value: one } })) : (usable.options || []).map((option) => ({ key: canonical(optionFixed(option)), text: optionText(option), fixed: optionFixed(option) }));
                const note = usable.value === 'text' ? (items.length === 0 ? L.noValuesFound : usable.foundMore ? fill(L.foundMoreNote, { count: String(items.length) }) : '') : '';
                valueControl = <ListPick items={items} picked={picked} many={many} invalid={wrongValue} aria={aria} note={note} onPick={(values) => setLine(many ? withValues(line, values) : withValue(line, values[0] || null))} styles={s} />;
            } else {
                valueControl = <TypedValue key={line.operator} kind={usable.value || 'text'} whole={usable.whole === true} fixed={line.value} found={usable.found || []} foundMore={usable.foundMore === true} invalid={wrongValue} aria={aria} onValue={(fixed) => setLine(withValue(line, fixed), true)} onRefused={onRefused} styles={s} />;
            }
        }
        const fit: Fit = { field: name, accepts: [], columnTypes: [], written: false, resourceTable: '', taken: '', takenBy: '', filter: true };
        const of: PickerOf = { optional: false, noneSub: '', fixed: false, fieldLabel: name, value: line.column ? { path: line.column } : null, keepCase: KEEP_CASE };
        const operatorWord = (operator: string): string => L[OPERATOR_WORDS[operator]] || operator;
        const reading = !!line.column && (!read || read.state === 'loading');
        return (
            <div key={id} className={s.condLine} data-line={id} data-line-need={part}>
                <div className={mergeClasses(s.cond, width > 0 && width < 520 ? s.condStack : width > 0 && width < 820 ? s.condTwo : undefined)}>
                    <div className={s.condF}>
                        <ColumnPicker
                            marker={props.marker + '-line-' + id}
                            start={props.table}
                            fit={fit}
                            of={of}
                            tables={props.tables}
                            onRead={props.onReadTable}
                            tableName={props.tableName}
                            invalid={part === 'column'}
                            onPick={(pick) => pick.kind === 'column' && setLine(withColumn(line, pick.path))}
                            styles={s}
                        />
                    </div>
                    <div className={s.condO} data-reveal={lineKey + '-operator'}>
                        <Dropdown
                            className={s.condControl}
                            aria-label={fill(L.operatorOf, { line: name })}
                            aria-invalid={part === 'operator' || undefined}
                            aria-busy={reading || undefined}
                            disabled={!usable}
                            positioning={BELOW}
                            listbox={LIST}
                            placeholder={!line.column ? L.columnFirst : reading ? L.readingColumn : L.pickOperator}
                            value={line.operator && usable ? operatorWord(line.operator) : ''}
                            selectedOptions={line.operator ? [line.operator] : []}
                            onOptionSelect={(event, data) => data.optionValue && data.optionValue !== line.operator && setLine(withOperator(line, data.optionValue, takesOf(usable, data.optionValue), takes))}
                            data-line-operator=""
                        >
                            {(usable && usable.operators ? usable.operators : []).map((one) => (
                                <Option key={one.operator} value={one.operator} text={operatorWord(one.operator)}>{operatorWord(one.operator)}</Option>
                            ))}
                        </Dropdown>
                    </div>
                    <div className={s.condV} data-line-value="" data-reveal={lineKey + '-value'}>{valueControl}</div>
                    <div className={s.condX}>
                        <Button
                            appearance="subtle"
                            icon={<Delete16Regular />}
                            aria-label={fill(L.removeCondition, { n: at.inner < 0 ? String(at.item + 1) : at.item + 1 + '.' + (at.inner + 1) })}
                            onClick={() => {
                                change(removeLine(filter, at));
                                focusOn(at.inner < 0 ? 'add-condition' : 'add-to-group-' + at.item);
                            }}
                            data-action="remove-condition"
                        />
                    </div>
                </div>
                {read && read.state === 'failed' && read.failure ? <div className={s.filterFail}><ReadFail text={read.failure.kind === 'fault' ? read.failure.sentence : read.failure.kind === 'denied' ? L.tablesDenied : L.conditionUnread} onAgain={() => props.onCondition(props.table, line.column as PathDoc, idsOf(key), true)} styles={s} /></div> : null}
                {says ? <Under tone="bad" text={says} marker={'line-' + id} styles={s} /> : null}
            </div>
        );
    };

    const items = filterItems(filter);
    const atFilter = props.checked ? props.problems.filter((problem) => problem.place === props.place) : [];
    // Nothing is counted while a part is still empty or the server names a problem: the caption says to finish first.
    const emptyGroups = items.filter((item) => !!item.group && groupLines(item).length === 0).length > 0;
    const unfinished =
        items.length === 0 ||
        emptyGroups ||
        (props.checked && props.problems.length > 0) ||
        lines.filter((one) => {
            const read = one.line.column ? props.conditions[conditionKey(props.table, one.line.column)] : undefined;
            const support = read && read.support ? read.support : null;
            return !!lineNeed(one.line, support) || !!(support && support.refused);
        }).length > 0;
    const count = props.count;
    return (
        <div className={mergeClasses(s.filterEditor, props.flash && s.flash)} ref={root} tabIndex={-1} data-focus={'which-' + props.marker} data-filter={props.marker} data-filter-use={matching ? 'matching' : 'all'} data-filter-layout={width > 0 && width < 520 ? 'stacked' : width > 0 && width < 820 ? 'two' : 'row'}>
            <RadioGroup layout="horizontal" aria-label={props.label} value={matching ? 'matching' : 'all'} onChange={(event, data) => data.value !== (matching ? 'matching' : 'all') && change(withUse(filter, data.value))} data-filter-choice="">
                <Radio value="all" label={<span className={s.radioLabel}>{props.allLabel}</span>} />
                <Radio value="matching" label={<span className={s.radioLabel}>{props.matchLabel}</span>} />
            </RadioGroup>
            {matching && filter ? (
                <div className={s.filterBox} data-filter-box="">
                    <div className={s.filterRow}>
                        <span className={s.filterLabel} id={uid + '-join'}>{L.matchLabel}</span>
                        {joinPick(-1, filter.join || 'all', L.joinAria)}
                        <Info label={L.joinInfoLabel} text={L.joinInfo} marker={'join-' + props.marker} styles={s} />
                    </div>
                    {items.map((item, index) =>
                        item.group ? (
                            <div key={'g' + index} className={s.fgroup} role="group" aria-label={fill(L.groupN, { n: String(index + 1) })} data-group={index}>
                                <div className={s.fgroupHead}>
                                    {joinPick(index, item.group.join || 'all', fill(L.groupJoinAria, { n: String(index + 1) }))}
                                    <Menu positioning={{ position: 'below', align: 'end' }}>
                                        <MenuTrigger disableButtonEnhancement>
                                            <Button appearance="subtle" icon={<MoreHorizontal20Regular />} aria-label={fill(L.groupActions, { n: String(index + 1) })} data-action="group-actions" />
                                        </MenuTrigger>
                                        <MenuPopover>
                                            <MenuList>
                                                <MenuItem
                                                    onClick={() => {
                                                        change(deleteGroup(filter, index));
                                                        focusOn('add-condition');
                                                    }}
                                                    data-action="delete-group"
                                                >
                                                    {L.deleteGroup}
                                                </MenuItem>
                                                <MenuItem
                                                    onClick={() => {
                                                        change(ungroup(filter, index));
                                                        focusOn('add-condition');
                                                    }}
                                                    data-action="ungroup"
                                                >
                                                    {L.ungroup}
                                                </MenuItem>
                                            </MenuList>
                                        </MenuPopover>
                                    </Menu>
                                </div>
                                {groupLines(item).map((line, inner) => row({ item: index, inner: inner }, line))}
                                {groupLines(item).length === 0 ? <Under tone="bad" text={L.fGroupEmpty} marker={'group-' + index} styles={s} /> : null}
                                <div>
                                    <Button size="small" icon={<Add16Regular />} onClick={() => change(addLine(filter, index))} data-action={'add-to-group-' + index}>{L.addToGroup}</Button>
                                </div>
                            </div>
                        ) : (
                            row({ item: index, inner: -1 }, item.condition || {})
                        ),
                    )}
                    {items.length === 0 ? <Under tone="bad" text={L.fNoLine} marker="filter" styles={s} /> : null}
                    <div className={s.filterRow}>
                        <Button size="small" icon={<Add16Regular />} onClick={() => change(addLine(filter, -1))} data-action="add-condition">{L.addCondition}</Button>
                        <Button size="small" icon={<Add16Regular />} onClick={() => change(addGroup(filter))} data-action="add-group">{L.addGroup}</Button>
                    </div>
                    {atFilter.map((problem) => (
                        <Under key={problem.code} tone="bad" text={filterProblemText(problem, L, DATE_LOCALES[LANG])} marker="filter-wrong" styles={s} />
                    ))}
                    {!count ? null : unfinished ? (
                        <span className={s.caption} aria-live="polite" data-filter-count="unfinished">{fill(L.finishToCount, { records: props.records })}</span>
                    ) : count.state === 'failed' ? (
                        <div className={s.filterFail} data-filter-count="failed">
                            <ReadFail text={count.failText} onAgain={count.onAgain} styles={s} />
                        </div>
                    ) : count.state === 'done' ? (
                        <span className={s.caption} aria-live="polite" data-filter-count="done" data-matching={count.matching} data-total={count.total}>{fill(L.matchCount, { matching: String(count.matching), total: String(count.total), records: props.records })}</span>
                    ) : (
                        <span className={mergeClasses(s.caption, s.filterCounting)} role="status" aria-busy="true" data-filter-count="counting">
                            <Spinner size="extra-tiny" label={{ children: L.countingMatches, className: s.caption }} labelPosition="after" />
                        </span>
                    )}
                </div>
            ) : null}
        </div>
    );
}
