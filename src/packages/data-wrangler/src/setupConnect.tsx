import * as React from 'react';
import { useState } from 'react';
import { Dropdown, Field, Input, Link, Option, Radio, RadioGroup, Switch, Table, TableBody, TableCell, TableHeader, TableHeaderCell, TableRow, mergeClasses, useId } from '@fluentui/react-components';
import { ErrorCircle12Filled, Open12Regular } from '@fluentui/react-icons';
import { L, LANG, fill } from './setupWords';
import { COMMUTE_PARTS, PLACE_COMMUTE_END, PLACE_COMMUTE_START, commuteError, commuteHintText, commuteText, typedCommute, DATE_LOCALES, PLACE_ADJUSTMENT, PLACE_MODE, PLACE_RESOURCE, PLACE_TRIP, PLACE_WORK, adjustmentError, adjustmentHintText, adjustmentOf, adjustmentText, adjustmentValue, adjustmentWrong, decimalMark, failureShows, filterOptions, modesOffered, notReadText, plansTravel, problemText, problemsAt, recordsFailText, recordsLine, resourceOptions, tableOf, travelOn, tripText, tripUnit, tripWrong, typedAdjustment, typedTrip, workOptions } from './setupLogic';
import type { CheckRead, Config, ListRead, ModeInfo, Names, TableInfo, TableOption } from './setupLogic';
import { BELOW, Explain, Info, LIST, ReadFail, ReadWait, SearchCombobox, afterRelease, explained, useReveal } from './setupShell';
import type { Styles } from './setupShell';
import { useSetupHost } from './host';
import type { SetupHost } from './host';

// Step 1, Connect (setup-pages.md section 6): the two tables with their records, the scheduler's time zone and the
// planning mode. The lists come from chr_AdapterDescribe and what is set, wrong or read from chr_AdapterCheckDraft; the
// step holds no rule of its own beyond what a field takes as it is typed (decision D1).
/** Opens a record over the page, so the draft on the page stays. */
export function openRecord(host: SetupHost, table: string, id: string): void {
    if (!host.navigateTo) {
        console.warn('[Chrona] Setup: the record was not opened: Xrm.Navigation.navigateTo is not there.');
        return;
    }
    const opened = host.navigateTo({ pageType: 'entityrecord', entityName: table, entityId: id }, { target: 2, width: { value: 80, unit: '%' }, height: { value: 80, unit: '%' } }) as { then?: (done: undefined, failed: (error: unknown) => void) => void } | undefined;
    if (opened && opened.then) opened.then(undefined, (error) => console.warn('[Chrona] Setup: the record was not opened: ' + (error instanceof Error ? error.message : String(error))));
}

/**
 * One table's picker: a list that filters as it is typed in. A table that cannot be picked is listed disabled with its
 * reason. While the list is read, and when its read failed, the box stays, disabled, and that shows under it, where the
 * hint and the error sentence go: the field keeps its place.
 */
export function TablePicker(props: { field: string; label: string; info: string; read: ListRead; options: TableOption[]; value: string; shown: string; disabled: boolean; hint: string; error: string; missing: boolean; onPick: (value: string) => void; onAgain: () => void; styles: Styles }) {
    const s = props.styles;
    // No table picked yet: the sentence that asks for one waits for a touch (the key is the field).
    const reveal = useReveal();
    const error = props.missing && reveal.quiet(props.field) ? '' : props.error;
    const [query, setQuery] = useState<string | null>(null);
    const [open, setOpen] = useState(false);
    const typed = (query || '').trim();
    const options = filterOptions(props.options, typed);
    const read = props.read;
    const inPlace = props.disabled ? '' : read.state === 'failed' ? 'failed' : read.state !== 'done' ? 'waiting' : '';
    return (
        <div data-field={props.field} data-reveal={props.field}>
        <Field label={explained(props.label, props.info, props.field, s) as never} required validationState={error && !inPlace ? 'error' : 'none'} validationMessage={error && !inPlace ? error : undefined} hint={inPlace ? undefined : props.hint || undefined}>
            {(control) => (
                    <SearchCombobox query={query} onClear={() => setQuery('')} clearLabel={L.clearSearch}
                        {...control}
                        className={s.picker}
                        positioning={BELOW}
                        listbox={LIST}
                        disabled={props.disabled || !!inPlace}
                        placeholder={open ? L.typeToFilter : L.pickTable}
                        value={query === null ? props.shown : query}
                        selectedOptions={props.value ? [props.value] : []}
                        open={open}
                        onOpenChange={(event, data) => {
                            setOpen(data.open);
                            // Opened and closed with no pick: the field was touched.
                            if (!data.open) reveal.touch(props.field);
                            // The box empties to type in while the list is open, and shows the picked table again when it closes.
                            setQuery(data.open ? '' : null);
                        }}
                        onChange={(event) => setQuery((event.target as HTMLInputElement).value)}
                        onOptionSelect={(event, data) => {
                            // Typing over a picked table clears Fluent's selection, with no option: that is no pick, and the typed text stays.
                            if (!data.optionValue) return;
                            setQuery(null);
                            if (data.optionValue !== props.value) props.onPick(data.optionValue);
                        }}
                        data-focus={props.field}
                    >
                        {options.length > 0 ? (
                            options.map((option) => (
                                <Option key={option.value} value={option.value} text={option.label} disabled={option.disabled} data-option={option.value}>
                                    <span className={s.option}>
                                        <span>{option.label}</span>
                                        {option.sub ? <span className={s.optionNote}>{option.sub}</span> : null}
                                        {option.reason ? <span className={s.optionNote} data-option-reason="">{option.reason}</span> : null}
                                    </span>
                                </Option>
                            ))
                        ) : (
                            // No option, so it cannot be picked; it reads in the list's note colour, not as a disabled option.
                            <div className={s.listNote} role="note" data-option-none="">
                                {typed ? fill(L.nothingMatches, { text: typed }) : L.nothingToPick}
                            </div>
                        )}
                    </SearchCombobox>
            )}
        </Field>
            {inPlace === 'failed' && read.failure ? (
                <div className={s.under}><ReadFail text={read.failure.sentence} onAgain={props.onAgain} styles={s} /></div>
            ) : inPlace === 'waiting' ? (
                <div className={s.under}><ReadWait text={L.readingTableList} styles={s} /></div>
            ) : null}
        </div>
    );
}

/** Under a picked table: its record count and its first five records by name, each with Open record, as the check read them. */
export function Records(props: { side: 'resource' | 'work'; table: string; label: string; stoppedAt: string; check: CheckRead; onAgain: () => void; styles: Styles }) {
    const host = useSetupHost();
    const s = props.styles;
    const check = props.check;
    const mine = props.side === 'resource' ? check.resourceOf === props.table : check.workOf === props.table;
    const records = !mine ? null : props.side === 'resource' ? check.resource : check.work;
    if (check.failure) {
        // The check stopped at the other table: this one's records were not read, and no older read shows.
        if (!failureShows(check.failure, props.table)) {
            return (
                <div className={s.records} data-records={props.side}>
                    <div className={s.notRead} role="status" data-read="not-read">{notReadText(props.stoppedAt, L)}</div>
                </div>
            );
        }
        return (
            <div className={s.records} data-records={props.side}>
                <ReadFail text={recordsFailText(check.failure, props.label, L)} onAgain={props.onAgain} styles={s} />
            </div>
        );
    }
    if (!records) {
        return check.state === 'loading' ? (
            <div className={s.records} data-records={props.side}>
                <ReadWait text={fill(L.readingRecords, { table: props.label })} styles={s} />
            </div>
        ) : null;
    }
    return (
        <div className={s.records} data-records={props.side}>
            <span className={s.caption} data-records-line="">{recordsLine(records, L)}</span>
            {records.first.length > 0 ? (
                <div className={s.tableWrap}>
                    <Table size="small" aria-label={props.label}>
                        <TableHeader>
                            <TableRow>
                                <TableHeaderCell>{L.nameColumn}</TableHeaderCell>
                                <TableHeaderCell className={s.openCell}><span className={s.hidden}>{L.recordColumn}</span></TableHeaderCell>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {records.first.map((record) => (
                                <TableRow key={record.id} data-record={record.id}>
                                    <TableCell className={s.nameCell}>{record.name || L.noName}</TableCell>
                                    <TableCell className={s.openCell}>
                                        <Link as="button" className={s.openLink} onClick={() => openRecord(host, props.table, record.id)} aria-label={fill(L.openRecordNamed, { name: record.name || L.noName })} data-action="open-record">
                                            {L.openRecord}
                                            <Open12Regular aria-hidden="true" />
                                        </Link>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            ) : null}
        </div>
    );
}

export type ConnectProps = {
    config: Config;
    names: Names;
    zone: string;
    resourceList: ListRead;
    workList: ListRead;
    check: CheckRead;
    /** The sentence after a work table was cleared, until a work table is picked. */
    cleared: string;
    /** The field a link has just gone to: it shows a ring for a moment. */
    flash: string;
    onResource: (table: TableInfo) => void;
    onWork: (table: TableInfo) => void;
    onResourceList: () => void;
    onWorkList: () => void;
    onCheck: () => void;
    /** What each planning mode supports, as the setup lists it. */
    modes: ModeInfo[];
    onMode: (mode: string) => void;
    onTravel: (on: boolean) => void;
    onAdjustment: (value: number | null) => void;
    onTrip: (digits: string) => void;
    onTripUnit: (unit: string) => void;
    onCommute: (part: string, digits: string) => void;
    styles: Styles;
};


/**
 * A commute allowance, one for every resource of the scheduler (Matt 2026-11-23: "We need 2 settings"): whole minutes
 * from 0 to 240, required while travel is on, started at 30 by the switch. The box takes digits only; a refused key
 * shows the sentence of what it takes until the next key it takes.
 */
function CommuteField(props: { part: string; label: string; info: string; config: Config; error: string; flash: string; onCommute: (part: string, digits: string) => void; styles: Styles }) {
    const s = props.styles;
    const [refused, setRefused] = useState(false);
    const text = commuteText(props.config, props.part);
    const wrong = commuteError(props.config, props.part, L) || props.error;
    const only = !wrong && refused;
    const error = wrong || (refused ? L.commuteError : '');
    return (
        <div className={mergeClasses(s.travelField, props.flash === props.part && s.flash)}>
            <Field label={explained(props.label, props.info, props.part, s) as never} required validationState={wrong ? 'error' : 'none'} validationMessage={error ? (only ? ({ children: error, className: s.underBad } as never) : error) : undefined} validationMessageIcon={only ? <span className={s.bad}><ErrorCircle12Filled /></span> : undefined} hint={error ? undefined : commuteHintText(props.config, props.part, L)} data-field={props.part} data-refused-only={only ? '' : undefined}>
                {(control) => (
                    <Input
                        {...control}
                        className={s.tripInput}
                        inputMode="numeric"
                        autoComplete="off"
                        value={text}
                        contentAfter={<span className={s.avBreakUnit}>{L.avBreakLengthUnit}</span>}
                        onChange={(event, data) => {
                            const typed = typedCommute(data.value, text);
                            setRefused(typed.refused);
                            if (typed.digits !== text) props.onCommute(props.part, typed.digits);
                        }}
                        onBlur={() => afterRelease(() => setRefused(false))}
                        data-focus={props.part}
                    />
                )}
            </Field>
        </div>
    );
}

/**
 * Under Fixed date and Date range: the switch Plan travel between locations and, while travel is on, Travel time
 * adjustment (required: a number from 1.00 to 3.00, started at 1.00 by the switch), Longest trip (a whole number
 * with Minutes or Hours) and the two commute allowances (CommuteField). The switch starts off. Each field takes only what it can hold as it is typed; what it refuses shows its sentence until the next
 * key it takes.
 */
export function TravelSettings(props: { config: Config; names: Names; error: string; adjustmentError: string; commuteErrors: Record<string, string>; flash: string; onTravel: (on: boolean) => void; onAdjustment: (value: number | null) => void; onTrip: (digits: string) => void; onTripUnit: (unit: string) => void; onCommute: (part: string, digits: string) => void; styles: Styles }) {
    const s = props.styles;
    const names = props.names;
    const uid = useId('travel');
    const [refused, setRefused] = useState(false);
    const on = travelOn(props.config);
    const text = tripText(props.config);
    const unit = tripUnit(props.config);
    // A value outside the range, or what the server says, is an error. A refused key alone shows the sentence that says
    // what the box takes, without the error state, until the next key it takes or until the box loses the focus.
    const wrong = tripWrong(props.config) ? L.tripError : props.error;
    const only = !wrong && refused;
    const error = wrong || (refused ? L.tripError : '');
    // Travel time adjustment. The box holds the text as it is typed ("1." on the way to "1.25"); the draft holds its
    // number. When the draft's number is no longer the typed one (the switch's 1.00, Undo, a discarded draft), the box
    // shows the draft's.
    const mark = decimalMark(DATE_LOCALES[LANG] || 'en-GB');
    const stored = adjustmentOf(props.config);
    const [typed, setTyped] = useState(() => adjustmentText(stored, mark));
    const [turned, setTurned] = useState('');
    const shown = adjustmentValue(typed, mark) === stored ? typed : adjustmentText(stored, mark);
    const factorWrong = adjustmentError(props.config, L) || props.adjustmentError;
    // Empty, the field says a number is needed and keeps its hint: the range. With a number that can be saved, the hint
    // adds the worked example for that number (a 20 minute trip); an error or a refused key takes the hint's place.
    const empty = adjustmentWrong(props.config) === 'empty';
    const factorOnly = !factorWrong && !!turned;
    const factorError = factorWrong || (turned ? L[turned as 'adjustmentError'] : '');
    return (
        <div className={s.after} data-travel="">
            <div className={s.switchRow}>
                <Switch checked={on} label={L.planTravel} aria-describedby={uid + '-line'} onChange={(event, data) => props.onTravel(data.checked)} data-focus="travel" />
                <span className={mergeClasses(s.switchInfo, s.switchInfoGap)}>
                    <Info label={L.planTravel} text={fill(L.planTravelInfo, { work: names.work, resource: names.resource })} marker="travel" styles={s} />
                </span>
            </div>
            <span className={mergeClasses(s.caption, s.switchNote)} id={uid + '-line'}>{fill(L.planTravelLine, { works: names.works, resource: names.resource })}</span>
            {on ? (
                <div className={s.travelSet}>
                    <div className={mergeClasses(s.travelField, props.flash === 'adjustment' && s.flash)}>
                        <Field label={explained(L.travelTimeAdjustment, fill(L.travelTimeAdjustmentInfo, { works: names.works }), 'adjustment', s) as never} required validationState={factorWrong ? 'error' : 'none'} validationMessage={factorError ? (factorOnly ? ({ children: factorError, className: s.underBad } as never) : factorError) : undefined} validationMessageIcon={factorOnly ? <span className={s.bad}><ErrorCircle12Filled /></span> : undefined} hint={factorError && !empty ? undefined : adjustmentHintText(props.config, L)} data-field="adjustment" data-refused-only={factorOnly ? '' : undefined}>
                            {(control) => (
                                <Input
                                    {...control}
                                    className={s.tripInput}
                                    inputMode="decimal"
                                    autoComplete="off"
                                    value={shown}
                                    onChange={(event, data) => {
                                        const next = typedAdjustment(data.value, shown, mark);
                                        setTurned(next.refused);
                                        if (next.text === shown) return;
                                        setTyped(next.text);
                                        const value = adjustmentValue(next.text, mark);
                                        if (value !== stored) props.onAdjustment(value);
                                    }}
                                    onBlur={() =>
                                        afterRelease(() => {
                                            setTurned('');
                                            // Left, the number reads as the hint writes it: 1.5 is 1.50.
                                            setTyped(adjustmentText(adjustmentOf(props.config), mark));
                                        })
                                    }
                                    data-focus="adjustment"
                                />
                            )}
                        </Field>
                    </div>
                    <div className={mergeClasses(s.travelField, props.flash === 'trip' && s.flash)}>
                        <Field label={explained(fill(L.longestTrip, { work: names.work }), fill(L.longestTripInfo, { resource: names.resource, work: names.work }), 'trip', s) as never} validationState={wrong ? 'error' : 'none'} validationMessage={error ? (only ? ({ children: error, className: s.underBad } as never) : error) : undefined} validationMessageIcon={only ? <span className={s.bad}><ErrorCircle12Filled /></span> : undefined} hint={error ? undefined : L.tripHint} data-field="trip" data-refused-only={only ? '' : undefined}>
                            {(control) => (
                                <div className={s.len}>
                                    <Input
                                        {...control}
                                        className={s.tripInput}
                                        inputMode="numeric"
                                        autoComplete="off"
                                        placeholder={L.noLimit}
                                        value={text}
                                        onChange={(event, data) => {
                                            const typed = typedTrip(data.value, text);
                                            setRefused(typed.refused);
                                            if (typed.digits !== text) props.onTrip(typed.digits);
                                        }}
                                        onBlur={() => afterRelease(() => setRefused(false))}
                                        data-focus="trip"
                                    />
                                    <Dropdown className={s.tripUnit} aria-label={L.longestTripUnit} aria-invalid={!unit} positioning={BELOW} listbox={LIST} value={unit === 'hours' ? L.hours : unit === 'minutes' ? L.minutes : ''} selectedOptions={unit ? [unit] : []} onOptionSelect={(event, data) => data.optionValue && props.onTripUnit(data.optionValue)} data-trip-unit="">
                                        <Option value="minutes">{L.minutes}</Option>
                                        <Option value="hours">{L.hours}</Option>
                                    </Dropdown>
                                </div>
                            )}
                        </Field>
                    </div>
                    <CommuteField part={COMMUTE_PARTS[0]} label={L.commuteStart} info={fill(L.commuteStartInfo, { resource: names.resource, work: names.work, works: names.works })} config={props.config} error={props.commuteErrors[COMMUTE_PARTS[0]] || ''} flash={props.flash} onCommute={props.onCommute} styles={s} />
                    <CommuteField part={COMMUTE_PARTS[1]} label={L.commuteEnd} info={fill(L.commuteEndInfo, { resource: names.resource, work: names.work, works: names.works })} config={props.config} error={props.commuteErrors[COMMUTE_PARTS[1]] || ''} flash={props.flash} onCommute={props.onCommute} styles={s} />
                </div>
            ) : null}
        </div>
    );
}

export function ConnectStep(props: ConnectProps) {
    const s = props.styles;
    const config = props.config;
    const names = props.names;
    const resource = config.resourceTable || '';
    const work = config.workTable || '';
    const problems = props.check.state === 'done' ? props.check.problems : [];
    const at = (place: string): string => {
        const found = problemsAt(problems, place);
        return found.length > 0 ? problemText(found[0], L) : '';
    };
    const tables = props.resourceList.tables;
    const modeLabel = useId('mode');
    // No mode picked yet: its sentence and the group's error state wait for a touch.
    const modeQuiet = !config.mode && useReveal().quiet('mode');
    const modeError = config.mode ? at(PLACE_MODE) : modeQuiet ? '' : L.needMode;
    const modeWords: Record<string, { label: string; note: string }> = {
        none: { label: L.modeNone, note: L.modeNoneDesc },
        fixedDate: { label: L.modeFixed, note: fill(L.modeFixedDesc, { work: names.work }) },
        dateRange: { label: L.modeRange, note: L.modeRangeDesc },
    };
    const pick = (list: TableInfo[], done: (table: TableInfo) => void) => (value: string): void => {
        const table = tableOf(list, value);
        if (table) done(table);
    };
    return (
        <div data-step="connect">
            <div className={s.block}>
                <h3 className={s.blockTitle}>{L.yourTables}</h3>
                <p className={s.blockIntro}>{L.tablesIntro}</p>
                <div className={s.grid}>
                    <div className={mergeClasses(s.cell, props.flash === 'resource-table' && s.flash)}>
                        <TablePicker
                            field="resource-table"
                            label={L.resourceTable}
                            info={L.resourceTableInfo}
                            read={props.resourceList}
                            options={resourceOptions(tables, L)}
                            value={resource}
                            shown={names.resourceTable || resource}
                            disabled={false}
                            hint=""
                            error={resource ? at(PLACE_RESOURCE) : L.needResourceTable}
                            missing={!resource}
                            onPick={pick(tables, props.onResource)}
                            onAgain={props.onResourceList}
                            styles={s}
                        />
                        {resource ? <Records side="resource" table={resource} label={names.resourceTable || resource} stoppedAt={names.workTable || work} check={props.check} onAgain={props.onCheck} styles={s} /> : null}
                    </div>
                    <div className={mergeClasses(s.cell, props.flash === 'work-table' && s.flash)}>
                        <TablePicker
                            field="work-table"
                            label={L.workTable}
                            info={L.workTableInfo}
                            read={props.workList}
                            options={workOptions(props.workList.tables, resource, names.resourceTable || resource, L)}
                            value={work}
                            shown={names.workTable || work}
                            disabled={!resource}
                            hint={resource ? '' : L.resourceFirst}
                            error={!resource ? '' : work ? at(PLACE_WORK) : props.cleared || L.needWorkTable}
                            missing={!!resource && !work && !props.cleared}
                            onPick={pick(props.workList.tables, props.onWork)}
                            onAgain={props.onWorkList}
                            styles={s}
                        />
                        {work ? <Records side="work" table={work} label={names.workTable || work} stoppedAt={names.resourceTable || resource} check={props.check} onAgain={props.onCheck} styles={s} /> : null}
                    </div>
                </div>
                <div className={s.zone} data-zone="">
                    {fill(L.timeZoneLine, { zone: props.zone })}
                    <span className={s.zoneInfo}>
                        <Info label={L.timeZone} text={fill(L.timeZoneInfo, { resource: names.resource })} marker="time-zone" styles={s} />
                    </span>
                </div>
            </div>
            <div className={mergeClasses(s.block, s.blockTop)}>
                <h3 className={s.blockTitle}>
                    <Explain text={L.planningModeInfo} marker="mode" label={{ id: modeLabel }} required heading styles={s}>
                        {L.planningMode}
                    </Explain>
                </h3>
                <Field className={mergeClasses(s.modeField, props.flash === 'mode' && s.flash)} validationState={modeError ? 'error' : 'none'} validationMessage={modeError || undefined} data-field="mode" data-reveal="mode">
                    {(control) => (
                        <RadioGroup {...control} className={config.mode || modeQuiet ? undefined : s.modeUnset} aria-labelledby={modeLabel} required value={config.mode || ''} onChange={(event, data) => props.onMode(data.value)}>
                            {modesOffered(props.modes).map((mode, index) => [
                                <Radio
                                    key={mode}
                                    value={mode}
                                    label={{
                                        children: (
                                            <span className={s.option}>
                                                <span className={s.radioLabel}>{modeWords[mode].label}</span>
                                                <span className={s.caption}>{modeWords[mode].note}</span>
                                            </span>
                                        ),
                                    }}
                                    data-focus={index === 0 ? 'mode' : undefined}
                                />,
                                config.mode === mode && plansTravel(props.modes, mode) ? (
                                    <TravelSettings key={mode + '-travel'} config={config} names={names} error={at(PLACE_TRIP)} adjustmentError={at(PLACE_ADJUSTMENT)} commuteErrors={{ [COMMUTE_PARTS[0]]: at(PLACE_COMMUTE_START), [COMMUTE_PARTS[1]]: at(PLACE_COMMUTE_END) }} flash={props.flash} onTravel={props.onTravel} onAdjustment={props.onAdjustment} onTrip={props.onTrip} onTripUnit={props.onTripUnit} onCommute={props.onCommute} styles={s} />
                                ) : null,
                            ])}
                        </RadioGroup>
                    )}
                </Field>
            </div>
        </div>
    );
}
