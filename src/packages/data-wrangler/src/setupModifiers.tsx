import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { Badge, Button, Dialog, DialogSurface, Dropdown, Field, Input, Link, MenuDivider, MenuGroup, MenuGroupHeader, MenuItem, MenuList, Option, OptionGroup, Popover, PopoverSurface, PopoverTrigger, Spinner, mergeClasses, useId } from '@fluentui/react-components';
import { Add16Regular, ArrowDown16Regular, ArrowUp16Regular, CheckmarkCircle16Filled, Delete16Regular, ErrorCircle12Filled, Warning12Filled, Warning16Filled } from '@fluentui/react-icons';
import { KEEP_CASE, L, LANG, fill } from './setupWords';
import { DATE_LOCALES, IFEMPTY_COLUMN_TYPES, SEPARATORS, SEP_WORDS, SIDE_KEY, canonical, chainBlocks, chainOf, changeModifier, columnOf, copyOf, deniedText, doneNote, dotted, failureOf, fieldCodeKnown, fieldProblemText, fieldsAnswerOf, finalTypeText, fixedOf, fixedText, kindsOf, matchFrom, matchText, modKey, modName, modSettings, modSummary, modifierMenu, modifierProblemText, modifierStep, modifiersForDraft, newModifier, pathLabels, placeOf, problemSetting, recordProblemText, sampleSteps, sampleValue, searchMenu, separatorChoice, setModifiers, shownText, tablesOnTrail, trailOf, typedSetting, wholeOf, withMatch, withSetting } from './setupLogic';
import type { Config, ChainDoc, ColumnInfo, DraftDoc, Failure, FieldInfo, FieldsAnswer, Fit, FixedDoc, MatchDoc, MenuGroupModel, ModDoc, Names, PathDoc, PickerOf, Problem, ReadState, RecordRef, SampleProblemDoc, ShownValue, Side, SummaryOf, Tables, ValueDoc } from './setupLogic';
import { BELOW, CHECK_DRAFT, LIST, ReadFail, RecordNames, SearchInput, UNREADABLE, Under, useReveal, afterRelease, ask, logFailure } from './setupShell';
import type { Actions, Answer, Styles } from './setupShell';
import { ColumnPicker, DateBox, SamplePicker } from './setupPicker';
import type { SampleFound } from './setupPicker';

// The modifiers dialog (setup-pages.md section 9, The dialog), in the Dialog pattern: the field, its table and column
// and the Sample record picker on top; left the column's value, each step with the value after it, the final value and
// how every record reads; right the picked step with its settings; Cancel and Done. It edits a copy: Done writes the
// modifiers to the draft, Cancel leaves the draft as it was.
//
// The dialog computes no step and no type (decision D1). Each change sends the draft with the copy's modifiers to
// chr_AdapterCheckDraft with the value's place as scope, and the dialog draws the answer: the sample's value after
// each modifier, the type of the value at each place and the modifiers each place takes (`chains`), and each step's
// problems. Calls: one for the sample when the dialog opens and after each change (a typed setting once the typing
// rests), then one for the pass over every record (and one more for each continuation) when no step is wrong or
// unfinished; another sample record asks for the sample only.
export type ModsOpen = { field: string; step: number; match: FixedDoc | null };
/** `kinds` are the kinds of the chain the answer was given for: while a new answer is waited for, a step of the same kind keeps its last value. */
export type ModsCheck = { key: string; kinds: string; state: ReadState; answer: FieldsAnswer | null; hasChain: boolean; failure: Failure | null; pass: ReadState; passFailure: Failure | null };
export type PickChoice = { value: string; label: string; disabled?: boolean; note?: string };
export const NO_MODS_CHECK: ModsCheck = { key: '', kinds: '', state: 'idle', answer: null, hasChain: false, failure: null, pass: 'idle', passFailure: null };

/** A value in the dialog: text in quotes with a dot for each space, a list with each item in quotes and its dots, a date written out, Yes or No, or Empty. */
export function StepValue(props: { value: ShownValue | undefined; used: boolean; endIncluded?: boolean; isEnd?: boolean; styles: Styles }) {
    const s = props.styles;
    const value = props.value;
    const tag = props.used ? <Badge className={s.defaultTag} appearance="tint" color="subtle" size="small" data-default="">{L.defaultTag}</Badge> : null;
    if (!value || !value.type) return <span className={s.soft}>{L.empty}</span>;
    const quote = L.quoted.split('{text}');
    /** One text in its quotes, a dot for each of its spaces. */
    const quoted = (text: string, key?: number): JSX.Element => (
        <span key={key} className={s.stepMono} data-shown={dotted(text)}>
            {quote[0]}
            {text.split(' ').map((part, index) => [index > 0 ? <span key={'d' + index} className={s.stepDot}>·</span> : null, part])}
            {quote[1]}
        </span>
    );
    if (value.type === 'text') {
        return (
            <span>
                {quoted(value.text)}
                {tag}
            </span>
        );
    }
    // A list: the server's own items (`items`), each in its quotes, a plain comma between them. The page splits no text.
    if (value.type === 'list') {
        return (
            <span data-list="">
                {(value.items as string[]).map((item, index) => [index > 0 ? ', ' : null, quoted(item, index)])}
                {tag}
            </span>
        );
    }
    const text = value.type === 'boolean' ? (value.text === 'Yes' ? L.yes : value.text === 'No' ? L.no : value.text) : shownText(value, props.endIncluded, !!props.isEnd, DATE_LOCALES[LANG] || 'en-GB', L);
    return (
        <span>
            {text}
            {tag}
        </span>
    );
}

/**
 * A setting typed as text: it refuses what is not its kind as it is typed, and says why until the next key it takes, or
 * until the box loses the focus. A refused key alone shows its sentence and leaves a valid value without the red border.
 */
export function SettingText(props: { label: string; value: string; kind: string; error: string; soft?: boolean; invalid?: boolean; placeholder?: string; marker: string; hideLabel?: boolean; onChange: (text: string) => void; styles: Styles }) {
    const s = props.styles;
    const [text, setText] = useState(props.value);
    const [refused, setRefused] = useState('');
    // A text that is no number yet ("-", "5.") stays as typed while the draft holds no value for it.
    const same = props.kind === 'number' ? (props.value === '' ? !/^-?\d+(\.\d+)?$/.test(text) : text !== '' && Number(text) === Number(props.value)) : props.kind === 'whole' ? text === props.value || (text !== '' && props.value !== '' && Number(text) === Number(props.value)) : text === props.value;
    useEffect(() => {
        if (!same) setText(props.value);
    }, [props.value]);
    const change = (typed: string): void => {
        const taken = typedSetting(props.kind, typed, text);
        setRefused(taken.refused);
        if (taken.text === text) return;
        setText(taken.text);
        props.onChange(taken.text);
    };
    // An empty box whose only fault is that it is empty waits for a touch (setupShell, useReveal; the key is the marker).
    const hush = props.value === '' && useReveal().quiet(props.marker);
    const said = hush && props.soft ? '' : props.error;
    const invalid = props.invalid && !hush;
    const error = refused ? L[refused] : said;
    const bad = !!props.error && !props.soft;
    /** Only a refused key shows: the value itself is not wrong. */
    const only = !!refused && !bad;
    return (
        <Field className={s.setField} label={props.hideLabel ? undefined : props.label} validationState={bad ? 'error' : 'none'} validationMessage={error ? (only ? ({ children: error, className: s.underBad } as never) : error) : undefined} validationMessageIcon={bad ? <ErrorCircle12Filled /> : only ? <span className={s.bad}><ErrorCircle12Filled /></span> : undefined} data-setting={props.marker} data-reveal={props.marker} data-refused-only={only ? '' : undefined}>
            <Input className={mergeClasses(s.setInput, (bad || invalid) && s.inputInvalid)} value={text} inputMode={props.kind === 'whole' ? 'numeric' : props.kind === 'number' ? 'decimal' : undefined} autoComplete="off" placeholder={props.placeholder} aria-label={props.hideLabel ? props.label : undefined} aria-invalid={bad || invalid || undefined} onChange={(event, data) => change(data.value)} onBlur={() => afterRelease(() => setRefused(''))} />
        </Field>
    );
}

/** A setting picked from a short list. */
export function SettingPick(props: { label: string; value: string; options: PickChoice[]; error: string; soft?: boolean; invalid?: boolean; placeholder?: string; marker: string; hideLabel?: boolean; narrow?: boolean; onPick: (value: string) => void; styles: Styles }) {
    const s = props.styles;
    const picked = props.options.filter((option) => option.value === props.value);
    const reveal = useReveal();
    const hush = picked.length === 0 && reveal.quiet(props.marker);
    const said = hush && props.soft ? '' : props.error;
    const invalid = props.invalid && !hush;
    const bad = !!props.error && !props.soft;
    return (
        <Field className={props.narrow ? s.setUnit : s.setField} label={props.hideLabel ? undefined : props.label} validationState={bad ? 'error' : 'none'} validationMessage={said || undefined} validationMessageIcon={bad ? <ErrorCircle12Filled /> : undefined} data-setting={props.marker} data-reveal={props.marker}>
            <Dropdown className={s.setDrop} positioning={BELOW} listbox={LIST} placeholder={props.placeholder || L.pickOne} aria-label={props.hideLabel ? props.label : undefined} aria-invalid={bad || invalid || undefined} value={picked.length > 0 ? picked[0].label : ''} selectedOptions={picked.length > 0 ? [props.value] : []} onOpenChange={(event, data) => { if (!data.open) reveal.touch(props.marker); }} onOptionSelect={(event, data) => data.optionValue !== undefined && data.optionValue !== props.value && props.onPick(data.optionValue)}>
                {props.options.map((option) => (
                    <Option key={option.value} value={option.value} text={option.label} disabled={option.disabled}>
                        <span className={s.option}>
                            <span>{option.label}</span>
                            {option.note ? <span className={s.optionNote}>{option.note}</span> : null}
                        </span>
                    </Option>
                ))}
            </Dropdown>
        </Field>
    );
}

/** The Add modifier menu: a search, where the modifier goes, and every modifier in its group; one the place does not take is greyed, and its group says why once. */
export function AddModifier(props: { groups: MenuGroupModel[] | null; header: string; onAdd: (key: string) => void; styles: Styles }) {
    const s = props.styles;
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const search = useRef<HTMLInputElement | null>(null);
    useEffect(() => {
        if (open && search.current) search.current.focus();
    }, [open]);
    const groups = props.groups ? searchMenu(props.groups, query) : [];
    return (
        <Popover
            open={open}
            trapFocus
            positioning={{ position: 'below', align: 'start', fallbackPositions: ['above-start'] }}
            onOpenChange={(event, data) => {
                setOpen(data.open);
                setQuery('');
            }}
        >
            <PopoverTrigger disableButtonEnhancement>
                <Button size="small" icon={<Add16Regular />} aria-haspopup="dialog" disabled={!props.groups} data-focus="add-modifier" data-action="add-modifier">{L.addModifier}</Button>
            </PopoverTrigger>
            <PopoverSurface className={s.pickSurface} aria-label={L.addModifier} data-add-menu="">
                <div className={s.menuWhere} data-add-where="">{props.header}</div>
                <SearchInput ref={search} className={s.pickSearch} value={query} onValue={setQuery} clearLabel={L.clearSearch} placeholder={L.typeToFilter} aria-label={L.searchMods} autoComplete="off" />
                <div className={s.pickList}>
                    {groups.length === 0 ? (
                        <div className={s.listNote} role="note">{fill(L.nothingMatches, { text: query.trim() })}</div>
                    ) : (
                        <MenuList>
                            {groups.map((group, index) => [
                                index > 0 ? <MenuDivider key={group.heading + '-line'} /> : null,
                                <MenuGroup key={group.heading} data-add-group={group.heading}>
                                    <MenuGroupHeader className={s.pickHeading}>{group.heading}</MenuGroupHeader>
                                    {group.reason ? <div className={s.menuReason} role="note" data-group-reason="">{group.reason}</div> : null}
                                    {group.options.map((option) => (
                                        <MenuItem
                                            key={option.key}
                                            disabled={option.disabled}
                                            onClick={() => {
                                                if (option.disabled) return;
                                                setOpen(false);
                                                setQuery('');
                                                props.onAdd(option.key);
                                            }}
                                            data-add={option.key}
                                        >
                                            {option.note ? (
                                                <span className={s.option}>
                                                    <span>{option.label}</span>
                                                    <span className={s.optionNote} data-option-reason="">{option.note}</span>
                                                </span>
                                            ) : (
                                                option.label
                                            )}
                                        </MenuItem>
                                    ))}
                                </MenuGroup>,
                            ])}
                        </MenuList>
                    )}
                </div>
            </PopoverSurface>
        </Popover>
    );
}

export type ModsProps = {
    side: Side;
    info: FieldInfo;
    label: string;
    /** The table the value's path starts from. */
    table: string;
    value: ValueDoc;
    open: ModsOpen;
    names: Names;
    tables: Tables;
    onReadTable: (table: string, again?: boolean) => void;
    tableName: (table: string) => string;
    calendarId: string;
    current: () => Actions;
    draft: () => DraftDoc;
    /** The table's sample record: one choice serves the Fields table and this dialog. */
    choice: string;
    onChoice: (id: string) => void;
    search: (text: string) => Promise<SampleFound>;
    onDone: (mods: ModDoc[]) => void;
    onCancel: () => void;
    /** A value outside the Fields tables (Starts or Ends of an availability source, a part of a skill source). */
    at?: ModsAt;
    styles: Styles;
};
/**
 * A value outside the Fields tables: its place as the server names it, the sample record its check reads
 * (`samples.<sampleKey>`), and how the draft takes its modifiers. Its check answers the sample only: the records are
 * counted by its own section.
 */
export type ModsAt = { place: string; sampleKey: string; apply: (config: Config, mods: ModDoc[]) => void; isEnd: boolean };

export function ModifiersDialog(props: ModsProps) {
    const s = props.styles;
    const side = props.side;
    const field = props.info.field;
    const place = props.at ? props.at.place : placeOf(side, field);
    const sampleKey = props.at ? props.at.sampleKey : SIDE_KEY[side];
    const answerOf = (value: Record<string, unknown>): FieldsAnswer | null => fieldsAnswerOf(value, side, props.at ? props.at.sampleKey : undefined);
    const path = props.value.path as PathDoc;
    const started = useRef<{ mods: ModDoc[]; row: number } | null>(null);
    if (!started.current) {
        const copy = JSON.parse(JSON.stringify(props.value.modifiers || [])) as ModDoc[];
        started.current = props.open.match && props.open.step >= 0 ? withMatch(copy, props.open.step, props.open.match) : { mods: copy, row: -1 };
    }
    const [mods, setMods] = useState<ModDoc[]>(started.current.mods);
    const [sel, setSel] = useState<number | null>(props.open.step >= 0 && props.open.step < started.current.mods.length ? props.open.step : null);
    const [check, setCheck] = useState<ModsCheck>(NO_MODS_CHECK);
    /** The chain as the server last described it, with the kinds it was described for: the types depend on the kinds alone. */
    const [chain, setChain] = useState<{ kinds: string; chain: ChainDoc } | null>(null);
    const [tick, setTick] = useState(0);
    const asked = useRef(0);
    const alive = useRef(true);
    const typed = useRef(false);
    const passed = useRef<{ key: string; answer: FieldsAnswer } | null>(null);
    const surface = useRef<HTMLDivElement | null>(null);
    const focusNext = useRef(started.current.row >= 0 ? 'match-to-' + started.current.row : '');
    /** A step was picked by a click or by Add: in the narrow layout, where the settings sit under the steps, they are brought into view. */
    const reveal = useRef(false);
    const uid = useId('mods');
    const key = canonical(modifiersForDraft(mods));
    const kinds = kindsOf(mods);
    const record = side === 'resources' ? props.names.resource : props.names.work;
    const records = side === 'resources' ? props.names.resources : props.names.works;

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    // The control a change leaves the focus on, once it is drawn.
    useEffect(() => {
        if (!focusNext.current || !surface.current) return;
        const target = (surface.current.querySelector('[data-focus="' + focusNext.current + '"] input') || surface.current.querySelector('[data-focus="' + focusNext.current + '"]')) as HTMLElement | null;
        if (!target) return;
        focusNext.current = '';
        setTimeout(() => target.focus(), 0);
    });

    useEffect(() => {
        if (!reveal.current || !surface.current) return;
        reveal.current = false;
        const node = surface.current;
        // Only where the dialog is narrow enough to stack its two sides: the right side then starts under the left one.
        const side = node.querySelector('[data-mods-right]') as HTMLElement | null;
        const before = side ? (side.previousElementSibling as HTMLElement | null) : null;
        if (!side || !before || side.offsetTop <= before.offsetTop) return;
        // After the focus has settled on the step, which scrolls on its own.
        setTimeout(() => {
            const right = node.querySelector('[data-mods-right]') as HTMLElement | null;
            if (right && right.scrollIntoView) right.scrollIntoView({ block: 'nearest' });
        }, 50);
    });

    const runCheck = (): void => {
        const mine = ++asked.current;
        const forKey = key;
        const count = mods.length;
        const forKinds = kinds;
        const doc = props.draft();
        const config = copyOf(doc.config);
        if (props.at) props.at.apply(config, modifiersForDraft(mods));
        else setModifiers(config, side, field, modifiersForDraft(mods));
        const request = (more: Record<string, unknown>): Record<string, unknown> => {
            const body: Record<string, unknown> = Object.assign({ draft: Object.assign({}, doc, { config: config }), scope: { value: place }, sequence: mine }, more);
            if (props.choice) {
                const samples: Record<string, unknown> = {};
                samples[sampleKey] = { id: props.choice };
                body.samples = samples;
            }
            return body;
        };
        const fail = (answer: Answer, part: 'sample' | 'pass'): void => {
            const failed = failureOf(answer.ok ? UNREADABLE : answer.result, 'records', L);
            logFailure(CHECK_DRAFT, failed);
            if (part === 'sample') setCheck((before) => ({ key: forKey, kinds: before.kinds, state: 'failed', answer: before.answer, hasChain: false, failure: failed, pass: 'idle', passFailure: null }));
            else setCheck((before) => Object.assign({}, before, { pass: 'failed', passFailure: failed }));
        };
        setCheck((before) => Object.assign({}, before, { key: forKey, state: 'loading', failure: null, passFailure: null }));
        void ask(props.current, CHECK_DRAFT, props.calendarId, request({ sampleOnly: true })).then((answer) => {
            if (!alive.current || mine !== asked.current) return;
            const first = answer.ok ? answerOf(answer.value) : null;
            if (!answer.ok || !first || !first.sampleOnly) {
                fail(answer, 'sample');
                return;
            }
            first.problems.forEach((problem) => {
                if (!fieldCodeKnown(problem.code)) console.warn('[Chrona] Setup: no words for the problem ' + problem.code + ' at ' + problem.place);
            });
            const described = chainOf(answer.value, place, count);
            if (described) setChain({ kinds: forKinds, chain: described });
            const done = passed.current && passed.current.key === forKey ? passed.current.answer : null;
            if (done) {
                setCheck({ key: forKey, kinds: forKinds, state: 'done', answer: Object.assign({}, first, { sampleOnly: false, counts: done.counts, groups: done.groups, defaults: done.defaults, read: done.read }), hasChain: !!described, failure: null, pass: 'done', passFailure: null });
                return;
            }
            // A step that is wrong or unfinished, or a value that cannot be read: no record is counted until it is fixed.
            if (props.at || !described || !first.sample || first.problems.length > 0) {
                setCheck({ key: forKey, kinds: forKinds, state: 'done', answer: first, hasChain: !!described, failure: null, pass: 'idle', passFailure: null });
                return;
            }
            setCheck({ key: forKey, kinds: forKinds, state: 'done', answer: first, hasChain: true, failure: null, pass: 'loading', passFailure: null });
            const round = (continuation: string): void => {
                void ask(props.current, CHECK_DRAFT, props.calendarId, request(continuation ? { continuation: continuation } : {})).then((more) => {
                    if (!alive.current || mine !== asked.current) return;
                    const next = more.ok ? answerOf(more.value) : null;
                    if (!more.ok || !next || next.sampleOnly || (next.continuation && next.continuation === continuation)) {
                        fail(more, 'pass');
                        return;
                    }
                    if (!next.continuation) passed.current = { key: forKey, answer: next };
                    setCheck({ key: forKey, kinds: forKinds, state: 'done', answer: next, hasChain: true, failure: null, pass: next.continuation ? 'loading' : 'done', passFailure: null });
                    if (next.continuation) round(next.continuation);
                });
            };
            round('');
        });
    };
    useEffect(() => {
        if (!typed.current) {
            runCheck();
            return undefined;
        }
        typed.current = false;
        const timer = setTimeout(runCheck, 400);
        return () => clearTimeout(timer);
    }, [key, props.choice, tick]);

    // ------------------------------------------------------------ what the answer says
    const fresh = check.state === 'done' && check.key === key;
    const failed = check.state === 'failed' && check.key === key;
    const answer = fresh ? check.answer : null;
    // While a change waits for its answer (the typing's rest and the call), the dialog is not blanked: the last answer
    // stays drawn, greyed, until the new one replaces it. A step whose modifier is of another kind than the answer's has
    // no last value. After a failed check nothing of an older answer shows (AGENTS.md section 0.1).
    const stale = !fresh && !failed && !!check.answer;
    const drawn = fresh || stale ? check.answer : null;
    const wasKinds = check.kinds ? check.kinds.split(' ') : [];
    const nowKinds = kinds ? kinds.split(' ') : [];
    const kept = (index: number): boolean => fresh || (stale && wasKinds[index] === nowKinds[index]);
    const keptAll = fresh || (stale && check.kinds === kinds);
    const problems = answer ? answer.problems : [];
    const drawnProblems = drawn
        ? drawn.problems.filter((problem) => {
              const at = modifierStep(problem.place);
              return at > 0 ? kept(at - 1) : keptAll;
          })
        : [];
    // What holds Done back and what the footer says come from the answer for the chain as it stands, never from an older one.
    const blocking = chainBlocks(problems, place);
    const drawnBlocking = chainBlocks(drawnProblems, place);
    const chainNow = chain && chain.kinds === kinds ? chain.chain : null;
    const typeAt = (index: number): string => (chainNow && chainNow.places[index] && chainNow.places[index].type) || '';
    const shown = sampleValue(drawn, place);
    const steps = sampleSteps(drawn, place);
    const stepProblem = (index: number): Problem | null => {
        const found = drawnProblems.filter((problem) => problem.place === place + '/modifiers/' + index);
        return found.length > 0 ? found[0] : null;
    };
    const finalProblem = drawnBlocking.filter((problem) => problem.code === 'wrong_type')[0] || null;
    const grey = (node: JSX.Element): JSX.Element => (stale ? <span className={s.stale} data-stale="">{node}</span> : node);
    // A problem of the value itself that is not the chain's: its column is gone, or cannot be read.
    const other = fresh && !check.hasChain ? problems.filter((problem) => blocking.indexOf(problem) < 0 && (problem.place === place || problem.place.indexOf(place + '/') === 0))[0] || null : null;
    const note = failed ? L.noteAgain : !fresh ? L.checkingMods : blocking.length > 0 ? doneNote(blocking, L) : !check.hasChain ? (other ? fieldProblemText(other, props.label, L) : L.noteAgain) : '';
    const sample = check.answer ? check.answer.sample : null;
    const labels = pathLabels(props.table, path, props.tables);
    const columnName = (one: PathDoc): string => {
        const read = pathLabels(props.table, one, props.tables);
        return read.steps.concat(read.column).join(' › ');
    };
    /** The column the value reads: its choices are what Match values and If empty, use offer for a choice. */
    const sourceColumn = (): ColumnInfo | null => {
        const on = tablesOnTrail(props.table, trailOf(path), props.tables);
        const read = on ? props.tables[on[on.length - 1]] : undefined;
        return read && read.table ? columnOf(read.table, path.column) : null;
    };
    const source = sourceColumn();
    const choices = (source && source.options) || [];
    const summaryOf = (index: number): SummaryOf => ({ type: typeAt(index), columnName: columnName, options: choices, locale: DATE_LOCALES[LANG] || 'en-GB' });

    // ------------------------------------------------------------ changes to the copy
    const setMod = (index: number, next: ModDoc, typedNow?: boolean): void => {
        if (typedNow) typed.current = true;
        setMods((before) => before.map((one, at) => (at === index ? next : one)));
    };
    const addAt = sel !== null ? sel + 1 : mods.length;
    const add = (kind: string): void => {
        const next = mods.slice();
        next.splice(addAt, 0, newModifier(kind, typeAt(addAt)));
        setMods(next);
        setSel(addAt);
        reveal.current = true;
        focusNext.current = 'step-' + addAt;
    };
    const move = (index: number, by: number): void => {
        const next = mods.slice();
        const held = next[index];
        next[index] = next[index + by];
        next[index + by] = held;
        setMods(next);
        setSel(index + by);
        focusNext.current = by < 0 ? 'move-up' : 'move-down';
    };
    const remove = (index: number): void => {
        setMods(mods.filter((one, at) => at !== index));
        setSel(null);
        focusNext.current = 'add-modifier';
    };

    // ------------------------------------------------------------ the left pane
    const dash = (bad: boolean) =>
        bad ? (
            <span className={s.bad} data-step-wrong="">
                <ErrorCircle12Filled />
                <span className={s.stepDash}>–</span>
            </span>
        ) : (
            <span className={s.soft}>–</span>
        );
    const recordProblem = (problem: SampleProblemDoc) => (
        <span className={s.valueProblem} data-value-problem={problem.code}>
            <span className={s.warn}><Warning12Filled /></span>
            <span>{recordProblemText(problem.code, problem.parameters, problem.sentence, L)}</span>
        </span>
    );
    const cell = (index: number) => {
        const problem = index >= 0 ? stepProblem(index) : null;
        if (problem) return dash(problem.kind === 'toFix');
        if (!shown || (index >= 0 && !kept(index))) return dash(false);
        if (index < 0) return grey(<StepValue value={shown.source} used={false} styles={s} />);
        const step = steps ? steps[index] : null;
        if (!step || step.skipped) return dash(false);
        if (step.problem) return grey(recordProblem(step.problem));
        return grey(<StepValue value={step.value} used={step.usedDefault === true} styles={s} />);
    };
    let final: JSX.Element;
    const stepBlocks = drawnBlocking.filter((problem) => modifierStep(problem.place) > 0);
    if (stepBlocks.length > 0) final = dash(stepBlocks.filter((problem) => problem.kind === 'toFix').length > 0);
    else if (finalProblem) {
        final = (
            <span className={s.stepWrong} role="alert" data-final-wrong="">
                <span className={s.bad}><ErrorCircle12Filled /></span>
                <span>{finalTypeText(finalProblem, props.label, L)}</span>
            </span>
        );
    } else if (!shown || !keptAll) final = dash(false);
    else if (shown.problem) final = grey(recordProblem(shown.problem));
    else final = grey(<StepValue value={shown.final} used={shown.usedDefault} endIncluded={props.value.endDateIncluded} isEnd={props.at ? props.at.isEnd : field === 'windowEnd'} styles={s} />);
    const spaced = (value: ShownValue | undefined): boolean => !!value && ((value.type === 'text' && value.text.indexOf(' ') >= 0) || (value.type === 'list' && (value.items as string[]).some((item) => item.indexOf(' ') >= 0)));
    const hasSpace = !!shown && (spaced(shown.source) || spaced(shown.final) || (steps || []).filter((step) => spaced(step.value)).length > 0);
    const noun = (count: number): string => (count === 1 ? record : records);
    const showLink = (first: RecordRef | undefined, count: number, marker: string) =>
        first && (!sample || !sample.record || sample.record.id !== first.id) ? (
            <Link as="button" className={s.recLink} onClick={() => props.onChoice(first.id)} data-action="show-it" data-show={marker}>{count === 1 ? L.showIt : fill(L.showName, { name: first.name || L.noName })}</Link>
        ) : null;
    const counts = drawn && keptAll && check.pass === 'done' ? drawn.counts : null;
    const reads = counts ? (
        <div className={mergeClasses(s.stepReads, stale && s.stale)} data-reads={counts.ready + '/' + counts.total}>
            {counts.total === 0 ? (
                <div className={s.recLine}>{L.recordsNone}</div>
            ) : counts.notReady === 0 ? (
                <div className={s.readsLine} data-reads-line="all">
                    <span className={s.good}><CheckmarkCircle16Filled /></span>
                    <span>{counts.total === 1 ? L.worksOnly : fill(L.worksAll, { count: String(counts.total), records: records })}</span>
                </div>
            ) : counts.ready === 0 ? (
                <div className={s.readsLine} data-reads-line="none">
                    <span className={s.warn}><Warning16Filled /></span>
                    <span>{fill(L.worksNone, { count: String(counts.total), records: records })}</span>
                </div>
            ) : null}
            {(drawn ? drawn.groups : []).map((group, index) => (
                <div key={group.code + index} className={mergeClasses(s.recLine, s.readsGroup)} data-fails={group.code}>
                    <span className={s.readsWarn}><Warning12Filled /></span>
                    <span>
                        {fill(L.failsFor, { what: recordProblemText(group.code, group.parameters, group.sentence, L), count: String(group.count), records: noun(group.count) }) + ' '}
                        <RecordNames records={group.records} count={group.count} styles={s} /> {showLink(group.records[0], group.count, 'g' + index)}
                    </span>
                </div>
            ))}
            {(drawn ? drawn.defaults : []).map((used, index) => (
                <div key={'d' + index} className={mergeClasses(s.recLine, s.readsGroup)} data-defaults="">
                    <span>
                        {fill(L.defaultFor, { count: String(used.ifEmpty + used.anyOther), records: noun(used.ifEmpty + used.anyOther) }) + ' '}
                        <RecordNames records={used.records} count={used.ifEmpty + used.anyOther} styles={s} /> {showLink(used.records[0], used.ifEmpty + used.anyOther, 'd' + index)}
                    </span>
                </div>
            ))}
        </div>
    ) : null;
    const onListKey = (event: { key: string; preventDefault: () => void }): void => {
        if (mods.length === 0) return;
        const at = sel === null ? -1 : sel;
        const to = event.key === 'ArrowDown' ? Math.min(mods.length - 1, at + 1) : event.key === 'ArrowUp' ? Math.max(0, at - 1) : event.key === 'Home' ? 0 : event.key === 'End' ? mods.length - 1 : -1;
        if (to < 0) return;
        event.preventDefault();
        setSel(to);
        focusNext.current = 'step-' + to;
    };
    const left = (
        <div className={s.dlgLeft} aria-busy={!fresh && !failed ? true : undefined} data-mods-check={failed ? 'failed' : fresh ? 'done' : 'loading'} data-mods-pass={check.pass}>
            {failed && check.failure ? <ReadFail text={check.failure.kind === 'fault' ? check.failure.sentence : check.failure.kind === 'denied' ? deniedText(check.failure, '', '', props.names, L) || L.tablesDenied : L.modsUnchecked} onAgain={() => setTick((count) => count + 1)} styles={s} /> : null}
            {other ? <Under tone="bad" text={fieldProblemText(other, props.label, L)} marker="mods-value" styles={s} /> : null}
            <div className={mergeClasses(s.stepRow, mods.length > 0 && s.stepSource)} data-step="source">
                <span />
                <span className={s.stepName}>
                    <span className={s.soft}>{L.sColumn + ' · '}</span>
                    {labels.known && !labels.deleted ? labels.steps.concat(labels.column).join(' › ') : path.column}
                </span>
                <span className={s.stepShown} data-step-value="">{cell(-1)}</span>
            </div>
            {mods.length > 0 ? (
                <div className={s.stepList} role="listbox" aria-label={L.stepsLabel} onKeyDown={onListKey as never} data-step-list="">
                    {mods.map((mod, index) => (
                        <Button key={index} className={mergeClasses(s.stepRow, s.stepPick, sel === index && s.stepPicked)} appearance="subtle" role="option" aria-selected={sel === index} tabIndex={sel === index || (sel === null && index === 0) ? 0 : -1} onClick={() => { reveal.current = true; setSel(index); }} data-focus={'step-' + index} data-step={index} data-step-kind={modKey(mod)}>
                            <span className={s.stepNumber}>{index + 1}</span>
                            <span className={s.stepName} data-step-name="">{modSummary(mod, summaryOf(index), L)}</span>
                            <span className={s.stepShown} data-step-value="">{cell(index)}</span>
                        </Button>
                    ))}
                </div>
            ) : null}
            <div className={mergeClasses(s.stepRow, s.stepFinal)} data-step="final">
                <span />
                <span className={mergeClasses(s.stepName, s.stepFinalName)}>{L.finalValue}</span>
                <span className={s.stepShown} data-step-value="">{final}</span>
            </div>
            {hasSpace ? <span className={mergeClasses(s.caption, s.stepNote)} data-space-note="">{L.spaceNote}</span> : null}
            {reads}
            {check.pass === 'loading' && fresh ? (
                <span className={s.caption} role="status" aria-busy="true" data-pass="counting">
                    <Spinner size="extra-tiny" label={L.countingRecords} labelPosition="after" />
                </span>
            ) : null}
            {check.pass === 'failed' && check.passFailure && fresh ? <ReadFail text={check.passFailure.kind === 'fault' ? check.passFailure.sentence : L.countsUnread} onAgain={() => setTick((count) => count + 1)} styles={s} /> : null}
            <div>
                <AddModifier groups={chainNow ? modifierMenu(chainNow, addAt, L, true) : null} header={sel !== null ? fill(L.addAfter, { step: String(sel + 1) }) : L.addAtEnd} onAdd={add} styles={s} />
            </div>
        </div>
    );

    // ------------------------------------------------------------ the right pane: the picked step
    const settings = (index: number) => {
        const mod = mods[index];
        const kind = modKey(mod);
        const held = modSettings(mod);
        const type = typeAt(index);
        const problem = stepProblem(index);
        const at = problem ? problemSetting(problem) : '';
        const said = problem ? modifierProblemText(problem, type, L) : '';
        const soft = !!problem && problem.kind === 'toSet';
        const err = (name: string): string => (problem && at === name ? said : '');
        const put = (name: string, value: unknown, typedNow?: boolean): void => setMod(index, withSetting(mod, name, value), typedNow);
        const str = (name: string): string => (typeof held[name] === 'string' ? (held[name] as string) : '');
        const num = (name: string): string => (typeof held[name] === 'number' ? String(held[name]) : '');
        const textField = (name: string, label: string, required: boolean, placeholder?: string) => (
            <SettingText key={name} label={label} value={str(name)} kind="text" error={err(name)} invalid={required && !str(name)} placeholder={placeholder} marker={name} onChange={(text) => put(name, text === '' && required ? undefined : text, true)} styles={s} />
        );
        const wholeField = (name: string, label: string) => <SettingText key={name} label={label} value={num(name)} kind="whole" error={err(name)} invalid={!num(name)} marker={name} onChange={(text) => put(name, wholeOf(text), true)} styles={s} />;
        const unitPick = (name: string, label: string, hide?: boolean) => (
            <SettingPick key={name} label={label} value={str(name)} options={[{ value: 'minutes', label: L.minutes }, { value: 'hours', label: L.hours }]} error={err(name)} marker={name} hideLabel={hide} narrow={hide} onPick={(value) => put(name, value)} styles={s} />
        );
        let body: (JSX.Element | null)[] = [];
        if (kind === 'replace') body = [textField('find', L.sFind, true), textField('with', L.sWith, false, L.sNothing)];
        else if (kind === 'remove') body = [textField('text', L.sTextToRemove, true)];
        else if (kind === 'contains') body = [textField('lookFor', L.sLookFor, true)];
        else if (kind === 'padleft') body = [wholeField('length', L.sLength), <SettingText key="character" label={L.sCharacter} value={str('character')} kind="character" error={err('character')} invalid={!str('character')} marker="character" onChange={(text) => put('character', text === '' ? undefined : text, true)} styles={s} />];
        else if (kind === 'firstchars' || kind === 'lastchars') body = [wholeField('characters', L.sCharacters)];
        else if (kind === 'substring') body = [wholeField('from', L.sFrom), wholeField('length', L.sLength)];
        else if (kind === 'between') body = [textField('startsAfter', L.sStartsAfter, true), textField('endsBefore', L.sEndsBefore, true)];
        else if (kind === 'before' || kind === 'after' || kind === 'split') {
            const picked = separatorChoice(held.separator);
            body = [
                <SettingPick key="separator" label={L.sSeparator} value={picked} options={SEPARATORS.map((one) => ({ value: one, label: L[SEP_WORDS[one]] })).concat([{ value: 'other', label: L.sepOther }])} error={picked === 'other' ? '' : err('separator')} marker="separator" onPick={(value) => put('separator', value === 'other' ? '' : value)} styles={s} />,
                picked === 'other' ? <SettingText key="separator-text" label={L.sSeparatorText} value={str('separator')} kind="text" error={err('separator')} invalid={!str('separator')} marker="separator-text" onChange={(text) => put('separator', text, true)} styles={s} /> : null,
            ];
        } else if (kind === 'duration') body = [unitPick('unit', L.sNumberIn)];
        else if (kind === 'shift') {
            const units = type === 'date' ? [{ value: 'days', label: L.days }] : [{ value: 'minutes', label: L.minutes }, { value: 'hours', label: L.hours }, { value: 'days', label: L.days }];
            body = [
                <SettingPick key="direction" label={L.sDirection} value={str('direction')} options={[{ value: 'subtract', label: L.sSubtract }, { value: 'add', label: L.sAdd }]} error={err('direction')} marker="direction" onPick={(value) => put('direction', value)} styles={s} />,
                <div key="amount" className={s.setRow}>
                    <SettingText label={L.sAmount} value={num('amount')} kind="whole" error={err('amount')} invalid={!num('amount')} marker="amount" onChange={(text) => put('amount', wholeOf(text), true)} styles={s} />
                    <SettingPick label={L.sUnit} value={str('unit')} options={units} error={err('unit')} marker="unit" narrow onPick={(value) => put('unit', value)} styles={s} />
                </div>,
            ];
        } else if (kind === 'end') {
            const read = props.tables[props.table];
            const columns = read && read.table ? read.table.columns.filter((column) => column.type === 'wholeNumber' && !column.refused) : [];
            body = [
                <SettingPick key="lengthColumn" label={L.sLengthFrom} value={str('lengthColumn')} options={columns.map((column) => ({ value: column.logicalName, label: column.displayName || column.logicalName }))} error={err('lengthColumn') || (problem && !at ? said : '')} invalid={!str('lengthColumn')} placeholder={L.pickColumn} marker="lengthColumn" onPick={(value) => put('lengthColumn', value)} styles={s} />,
                unitPick('unit', L.sIn),
            ];
        } else if (kind === 'ifempty') {
            const column = held.column as PathDoc | undefined;
            const fixed = held.fixed as FixedDoc | undefined;
            const draw = type && type !== 'list' ? type : (fixed && fixed.type) || '';
            const canColumn = IFEMPTY_COLUMN_TYPES.indexOf(draw) >= 0;
            const dates = draw === 'date' || draw === 'dateTime';
            const addNow = (held.add || {}) as { amount?: number; unit?: string };
            const putFixed = (next: FixedDoc, typedNow?: boolean): void => put('fixed', next, typedNow);
            const sourcePick =
                canColumn || column ? (
                    <SettingPick
                        key="source"
                        label={L.sUse}
                        value={column ? 'column' : 'fixed'}
                        options={[{ value: 'fixed', label: L.aFixedValue }, { value: 'column', label: L.sAnotherColumn }]}
                        error=""
                        marker="source"
                        onPick={(value) => setMod(index, value === 'column' ? { ifempty: { column: { steps: [], column: '' } } } : newModifier('ifempty', type))}
                        styles={s}
                    />
                ) : null;
            const valueLabel = canColumn ? L.sValue : L.sUse;
            const fixedError = err('fixed') || err('unit');
            if (column) {
                const fit: Fit = { field: 'ifempty', accepts: dates ? ['date', 'dateTime'] : [draw], columnTypes: dates ? ['date', 'dateTime'] : [draw], written: false, resourceTable: '', taken: '', takenBy: '', exact: true, not: { path: path, reason: L.msIsEmptyColumn } };
                const of: PickerOf = { optional: false, noneSub: '', fixed: false, fieldLabel: L.sValueToUse, value: column.column ? { path: column } : null, keepCase: KEEP_CASE };
                const under = !column.column ? L.msUseColumn : err('column') || (problem && !at ? said : '');
                body = [
                    sourcePick,
                    <div key="column" className={s.setField} data-setting="column">
                        <span className={s.setLabel}>{L.sColumn}</span>
                        <div className={s.setPick}>
                            <ColumnPicker marker="ifempty" start={props.table} fit={fit} of={of} tables={props.tables} onRead={props.onReadTable} tableName={props.tableName} invalid={!!under} onPick={(pick) => pick.kind === 'column' && put('column', pick.path)} styles={s} />
                        </div>
                        {under ? <Under tone="bad" text={under} marker="ifempty-column" styles={s} /> : null}
                    </div>,
                    dates ? (
                        <div key="add" className={s.setRow}>
                            <SettingText label={L.sThenAdd} value={typeof addNow.amount === 'number' ? String(addNow.amount) : ''} kind="whole" error={err('add')} placeholder={L.sNothing} marker="add" onChange={(text) => put('add', wholeOf(text) === undefined ? undefined : { amount: wholeOf(text), unit: draw === 'date' ? 'days' : addNow.unit || 'hours' }, true)} styles={s} />
                            <SettingPick label={L.sUnit} value={draw === 'date' ? 'days' : addNow.unit || 'hours'} options={draw === 'date' ? [{ value: 'days', label: L.days }] : [{ value: 'minutes', label: L.minutes }, { value: 'hours', label: L.hours }, { value: 'days', label: L.days }]} error="" marker="add-unit" narrow onPick={(value) => put('add', typeof addNow.amount === 'number' ? { amount: addNow.amount, unit: value } : { unit: value })} styles={s} />
                        </div>
                    ) : null,
                ];
            } else if (draw === 'boolean') {
                body = [<SettingPick key="fixed" label={L.sUse} value={fixed && typeof fixed.value === 'boolean' ? String(fixed.value) : ''} options={[{ value: 'true', label: L.yes }, { value: 'false', label: L.no }]} error={fixedError} soft={soft} invalid marker="fixed" onPick={(value) => putFixed({ type: 'boolean', value: value === 'true' })} styles={s} />];
            } else if (draw === 'choice') {
                body = [<SettingPick key="fixed" label={L.sUse} value={fixed && typeof fixed.value === 'number' ? String(fixed.value) : ''} options={choices.map((option) => ({ value: String(option.value), label: option.value + ' ' + option.label }))} error={fixedError} invalid marker="fixed" onPick={(value) => putFixed({ type: 'choice', value: Number(value) })} styles={s} />];
            } else if (draw === 'duration') {
                const unit = (fixed && fixed.unit) || 'minutes';
                body = [
                    <div key="fixed" className={s.setRow}>
                        <SettingText label={L.sUse} value={fixed && typeof fixed.value === 'number' ? String(fixed.value) : ''} kind="whole" error={fixedError} invalid={!fixed || fixed.value === undefined} marker="fixed" onChange={(text) => putFixed(wholeOf(text) === undefined ? { type: 'duration', unit: unit } : { type: 'duration', value: wholeOf(text), unit: unit }, true)} styles={s} />
                        <SettingPick label={L.sUnit} value={unit} options={[{ value: 'minutes', label: L.minutes }, { value: 'hours', label: L.hours }]} error="" marker="fixed-unit" narrow onPick={(value) => putFixed(Object.assign({}, fixed || { type: 'duration' }, { unit: value }))} styles={s} />
                    </div>,
                ];
            } else if (draw === 'number') {
                body = [sourcePick, <SettingText key="fixed" label={valueLabel} value={fixed && typeof fixed.value === 'number' ? String(fixed.value) : ''} kind="number" error={fixedError} invalid={!fixed || fixed.value === undefined} placeholder={L.holderNumber} marker="fixed" onChange={(text) => putFixed(matchFrom('number', text), true)} styles={s} />];
            } else if (dates) {
                const text = fixedText(fixed);
                body = [
                    sourcePick,
                    <Field key="fixed" className={s.setField} label={valueLabel} validationState={fixedError ? 'error' : 'none'} validationMessage={fixedError || undefined} validationMessageIcon={fixedError ? <ErrorCircle12Filled /> : undefined} data-setting="fixed">
                        <DateBox time={draw !== 'date'} className={mergeClasses(s.setInput, !text && s.inputInvalid)} invalid={!text} value={text} marker="" onChange={(value) => putFixed(fixedOf(draw, value, ''), true)} />
                    </Field>,
                ];
            } else if (draw === 'text') {
                body = [sourcePick, <SettingText key="fixed" label={valueLabel} value={fixed && typeof fixed.value === 'string' ? fixed.value : ''} kind="text" error={fixedError} invalid={!fixed || !fixed.value} placeholder={L.holderText} marker="fixed" onChange={(text) => putFixed(text ? { type: 'text', value: text } : { type: 'text' }, true)} styles={s} />];
            }
        } else if (kind === 'map') {
            const matches = (held.matches as MatchDoc[] | undefined) || [];
            const anyOther = held.anyOther as { to?: string } | undefined;
            const fromType = type === 'list' ? 'text' : type || (matches.length > 0 && matches[0].from ? matches[0].from.type : '');
            const listed: PickChoice[] | null = fromType === 'choice' ? choices.map((option) => ({ value: String(option.value), label: option.value + ' ' + option.label })) : fromType === 'boolean' ? [{ value: 'true', label: L.yes }, { value: 'false', label: L.no }] : null;
            const setMatches = (next: MatchDoc[], typedNow?: boolean): void => put('matches', next, typedNow);
            const usedBy = (row: number): string[] => matches.filter((match, at2) => at2 !== row).map((match) => matchText(match.from));
            const unmatched = listed ? listed.filter((option) => matches.filter((match) => matchText(match.from) === option.value).length === 0) : [];
            const rows = matches.map((match, row) => {
                const rowError = problem && at === 'match:' + row ? said : '';
                const fromEmpty = matchText(match.from) === '';
                const fromError = rowError && (fromEmpty || !soft) ? rowError : '';
                const toError = rowError && !fromError ? rowError : '';
                const change = (from: FixedDoc, typedNow?: boolean): void => setMatches(matches.map((one, at2) => (at2 === row ? Object.assign({}, one, { from: from }) : one)), typedNow);
                return (
                    <div key={row} className={s.matchRow} data-match={row}>
                        {listed ? (
                            <SettingPick label={fill(L.mapSource, { n: String(row + 1) })} hideLabel value={matchText(match.from)} options={listed.map((option) => Object.assign({}, option, usedBy(row).indexOf(option.value) >= 0 ? { disabled: true, note: L.alreadyMatched } : {}))} error={fromError} soft={soft} invalid={fromEmpty} placeholder={fromType === 'choice' ? L.pickACode : L.pickOne} marker={'from-' + row} onPick={(value) => change(matchFrom(fromType, value))} styles={s} />
                        ) : (
                            <SettingText label={fill(L.mapSource, { n: String(row + 1) })} hideLabel value={matchText(match.from)} kind={fromType === 'number' ? 'number' : 'text'} error={fromError} soft={soft} invalid={fromEmpty} placeholder={L.holderSource} marker={'from-' + row} onChange={(text) => change(matchFrom(fromType || 'text', text), true)} styles={s} />
                        )}
                        <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.removeMatch, { n: String(row + 1) })} onClick={() => setMatches(matches.filter((one, at2) => at2 !== row))} data-action="remove-match" />
                        <div className={s.matchMeans} data-focus={'match-to-' + row}>
                            <span className={s.soft}>{L.means}</span>
                            <SettingText label={fill(L.mapBecomes, { n: String(row + 1) })} hideLabel value={match.to || ''} kind="text" error={toError} soft={soft} invalid={!fromEmpty && !match.to} placeholder={L.holderBecomes} marker={'to-' + row} onChange={(text) => setMatches(matches.map((one, at2) => (at2 === row ? Object.assign({}, one, { to: text }) : one)), true)} styles={s} />
                        </div>
                    </div>
                );
            });
            const values = unmatched.map((option) => option.label);
            body = [
                <div key="matches" className={s.matchList} data-setting="matches">
                    {matches.length === 0 ? <span className={s.caption} data-match-none="">{L.msMatchNone}</span> : rows}
                    {anyOther ? (
                        <div className={s.matchRow} data-match="other">
                            <span className={s.matchOther}>{L.anyOther}</span>
                            <Button appearance="subtle" icon={<Delete16Regular />} aria-label={L.removeAnyOther} onClick={() => put('anyOther', undefined)} data-action="remove-other" />
                            <div className={s.matchMeans}>
                                <span className={s.soft}>{L.means}</span>
                                <SettingText label={L.anyOtherBecomes} hideLabel value={anyOther.to || ''} kind="text" error={err('anyOther')} soft={soft} invalid={!anyOther.to} placeholder={L.holderBecomes} marker="other-to" onChange={(text) => put('anyOther', { to: text }, true)} styles={s} />
                            </div>
                        </div>
                    ) : null}
                    <div className={s.matchActs}>
                        <Button size="small" icon={<Add16Regular />} disabled={!!listed && unmatched.length === 0} onClick={() => setMatches(matches.concat([{ from: fromType ? { type: fromType } : undefined, to: '' }]))} data-action="add-match">{L.addMatch}</Button>
                        {anyOther ? null : <Button size="small" icon={<Add16Regular />} onClick={() => put('anyOther', { to: '' })} data-action="add-other">{L.addAnyOther}</Button>}
                    </div>
                    {fromType === 'choice' && unmatched.length > 0 && matches.length > 0 && !anyOther ? <Under tone="warning" text={fill(unmatched.length > 1 ? L.matchWarnMany : L.matchWarnOne, { values: values.length > 1 ? values.slice(0, -1).join(', ') + ' ' + L.and + ' ' + values[values.length - 1] : values[0] })} marker="match-unmatched" styles={s} /> : null}
                </div>,
            ];
        }
        const name = modName(kind, L);
        const menu = chainNow ? modifierMenu(chainNow, index, L, false) : null;
        const wrongPlace = problem && problem.code === 'modifier_wrong_place' ? said : '';
        return (
            <div className={s.setPane} key={index + ':' + kind} data-settings={index} data-settings-kind={kind}>
                <div className={s.setHead}>
                    <span className={s.setTitle} id={uid + '-step'}>{index + 1 + ' · ' + name}</span>
                    <span className={s.setActs}>
                        <Button appearance="subtle" icon={<ArrowUp16Regular />} aria-label={fill(L.moveUp, { modifier: name })} disabled={index === 0} onClick={() => move(index, -1)} data-focus="move-up" data-action="move-up" />
                        <Button appearance="subtle" icon={<ArrowDown16Regular />} aria-label={fill(L.moveDown, { modifier: name })} disabled={index === mods.length - 1} onClick={() => move(index, 1)} data-focus="move-down" data-action="move-down" />
                        <Button appearance="subtle" icon={<Delete16Regular />} aria-label={fill(L.removeMod, { modifier: name })} onClick={() => remove(index)} data-action="remove-modifier" />
                    </span>
                </div>
                <Field className={s.setField} label={L.modifierLabel} validationState={wrongPlace ? 'error' : 'none'} validationMessage={wrongPlace || undefined} validationMessageIcon={wrongPlace ? <ErrorCircle12Filled /> : undefined} data-setting="modifier">
                    <Dropdown className={s.setDrop} positioning={BELOW} listbox={LIST} aria-invalid={!!wrongPlace || undefined} value={name} selectedOptions={[kind]} disabled={!menu} onOptionSelect={(event, data) => data.optionValue && data.optionValue !== kind && setMod(index, changeModifier(mod, data.optionValue, type))}>
                        {(menu || []).map((group) => (
                            <OptionGroup key={group.heading} label={group.heading}>
                                {group.reason ? <div className={s.menuReason} role="note" data-group-reason="">{group.reason}</div> : null}
                                {group.options.map((option) => (
                                    <Option key={option.key} value={option.key} text={option.label} disabled={option.disabled && option.key !== kind}>{option.label}</Option>
                                ))}
                            </OptionGroup>
                        ))}
                    </Dropdown>
                </Field>
                {body}
                {problem && !at && !wrongPlace && kind !== 'end' && !(kind === 'ifempty' && held.column) ? <Under tone="bad" text={said} marker="step-problem" styles={s} /> : null}
                <span className={s.caption} data-mod-info="">{kind === 'map' ? L.d_map : L['d_' + kind]}</span>
            </div>
        );
    };

    const enabled = fresh && check.hasChain && blocking.length === 0;
    const context = (props.tableName(props.table) || props.table) + (labels.known && !labels.deleted ? ' · ' + labels.steps.concat(labels.column).join(' › ') : '');
    return (
        <Dialog
            open
            modalType="modal"
            onOpenChange={(event, data) => {
                // A click outside the dialog does not throw the changes away; Escape cancels.
                if (!data.open && data.type !== 'backdropClick') props.onCancel();
            }}
        >
            <DialogSurface className={s.dlg} ref={surface} aria-labelledby={uid + '-title ' + uid + '-ctx'} data-mods-dialog={field}>
                <div className={s.dlgHead}>
                    <div className={s.dlgTitleRow}>
                        <h2 className={s.dlgTitle} id={uid + '-title'}>{fill(L.dlgTitle, { field: props.label })}</h2>
                        <span className={s.dlgCtx} id={uid + '-ctx'} data-mods-context="">{context}</span>
                    </div>
                    <SamplePicker side={side} sample={sample} disabled={!sample} onPick={props.onChoice} search={props.search} info={L.sampleInfoMods} marker={'mods-sample-' + (props.at ? props.at.sampleKey : side)} styles={s} />
                </div>
                <div className={s.dlgBody}>
                    {left}
                    <div className={s.dlgRight} aria-live="polite" data-mods-right="">
                        {sel !== null && mods[sel] ? settings(sel) : <span className={s.soft} data-mods-hint="">{L.pickStep}</span>}
                    </div>
                </div>
                <div className={s.dlgFoot}>
                    <span className={s.dlgNote} id={uid + '-why'} role={!fresh && !failed ? 'status' : undefined} data-mods-note="">
                        {!fresh && !failed ? <Spinner className={s.spinLeft} size="extra-tiny" label={note} labelPosition="after" /> : note}
                    </span>
                    <Button onClick={props.onCancel} data-action="mods-cancel">{L.cancel}</Button>
                    <Button appearance="primary" disabledFocusable={!enabled} aria-describedby={note ? uid + '-why' : undefined} onClick={() => enabled && props.onDone(modifiersForDraft(mods))} data-action="mods-done">{L.doneBtn}</Button>
                </div>
            </DialogSurface>
        </Dialog>
    );
}
