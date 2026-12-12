import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Badge, Button, Dropdown, Field, FluentProvider, InfoLabel, Input, Link, MessageBar, MessageBarActions, MessageBarBody, Option, Radio, RadioGroup, Spinner, Switch, Tab, TabList, makeStyles, mergeClasses, tokens, useId } from '@fluentui/react-components';
import { ArrowLeft16Regular, ErrorCircle16Filled, Settings20Regular, Warning12Filled, Warning16Filled } from '@fluentui/react-icons';
import { DataWrangler, UNTOUCHED, focusQuietly, revealHandlers, revealShows, touchedField, triedPages, useBarInView, warmSetup, type PageClock, type RevealState } from '@chrona/data-wrangler';
import type { PlanAnswer, PlanHost, SettingsFrame, SettingsHost, ZoneList } from './host';
import { CreateScheduler } from './CreateScheduler';
import { ZonePicker } from './zonePicker';
import { QUIET, labelOf } from './labels';
import { PLAN_WAIT_MS, planSaid, planTableOf } from './planLogic';
import type { PlanTable } from './planLogic';
import {
    ANCHORS, CAN_WAIT, COLOR_BY, DAYS_MAX, LAYOUTS, NAME_MAX, OFFSET_MAX, OVERTIME_MAX, OVERTIME_USE, POLICIES, SECTIONS, SELECT, SHORTENS, SLOT_MINUTES, START_TIMES, TIME_FORMATS, TRAVEL_FIT,
    afterSave, firstToFix, flagControl, showsWhere, travelOn, barOf, dayAndTime, changesOf, colorFieldsOf, countsOf, endTimes, movedWorkingEnd, isDirty, layoutAt, listText, problemsOf, ruleInfo, ruleRows, runsAutoSchedule, sectionLabel, showsOvertime, showsOvertimeUse, sectionsToFix, sectionsToName, settingsOf, setupOf, tilesOf, timeLabel, typedDigits, windowLine, withHours,
    FIELD_SECTION, missingOf, shownProblems,
} from './settingsLogic';
import type { FieldKey, FrameState, Problems, ReadyCounts, SaveState, SectionKey, Settings, SetupAnswer } from './settingsLogic';
import { fill } from './settingsWords';
import type { SettingsWords } from './settingsWords';

/*
 * Scheduler settings: one surface for every setting of a scheduler (Matt 2026-11-17: "so the single gear knob toolbar
 * icon is hte key to all scheduler settings"), with Chrona Data Wrangler inside it. A list of sections on the left, the
 * section's settings on the right, one bar at the bottom for the whole surface. When the control's own box is narrow
 * the list is a dropdown and the settings are one column: the layout reads the box's width, never the window's.
 *
 * Every setting is a column of the scheduler's row. The surface reads the row once, checks each value as it is typed
 * or picked, and saves the changed columns in one update. A read that fails, a list that can't be read and a save
 * that is refused each show where they happen; nothing is given a value it does not have (AGENTS.md 0.1, 0.2).
 * Chrona Data Wrangler keeps its own Save draft and Activate: the bar does not cover it and is not shown beside it.
 */

const DESCRIBE = 'chr_AdapterDescribe';
const CHECK_DRAFT = 'chr_AdapterCheckDraft';
const SAVED_MS = 4000;

const useStyles = makeStyles({
    // At least as tall as its container, where the container has a height (the provider passes it on): the bar then
    // sits at the bottom edge. In a container as tall as its content the percentage counts for nothing.
    panel: { boxSizing: 'border-box', width: '100%', minWidth: 0, minHeight: '100%', display: 'flex', flexDirection: 'column', backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1, borderRadius: tokens.borderRadiusMedium, boxShadow: tokens.shadow2, fontFamily: tokens.fontFamilyBase, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    heading: { padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalL}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    titleRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXXS },
    titleIcon: { display: 'inline-flex', flexShrink: 0, color: tokens.colorBrandForeground1 },
    title: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold },
    meta: { display: 'block', marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    sections: { display: 'flex', flexDirection: 'column', flexGrow: 1, minWidth: 0 },
    body: { display: 'grid', gridTemplateColumns: '208px minmax(0, 1fr)', flexGrow: 1, minWidth: 0, minHeight: '420px' },
    bodyNarrow: { display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 },
    rail: { padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalL} ${tokens.spacingHorizontalM}`, borderRight: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, minWidth: 0 },
    // A label that wraps (German) keeps every line at the start, as the one-line items are.
    railTab: { justifyContent: 'flex-start', textAlign: 'start', '& .fui-Tab__content': { textAlign: 'start' } },
    railLabel: { display: 'inline-flex', alignItems: 'center', columnGap: tokens.spacingHorizontalXS, textAlign: 'start' },
    toFix: { display: 'inline-flex', color: tokens.colorStatusDangerForeground1 },
    pickSection: { padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalL} 0` },
    pickSectionBox: { width: '100%', minWidth: 0 },
    pane: { display: 'flex', flexDirection: 'column', flexGrow: 1, rowGap: tokens.spacingVerticalL, padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalXXL}`, minWidth: 0 },
    paneNarrow: { padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalL} ${tokens.spacingVerticalXL}` },
    paneTitle: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
    grid: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', columnGap: tokens.spacingHorizontalXXL, rowGap: tokens.spacingVerticalL, alignItems: 'start', maxWidth: '920px' },
    gridNarrow: { gridTemplateColumns: 'minmax(0, 1fr)' },
    // Rules and Planning window: one row per setting, its label on the left and its control on the right, a hairline
    // between rows. The controls share one column and one width, kept clear of the row's end by the inset of the group
    // under a rule.
    rows: { display: 'flex', flexDirection: 'column', maxWidth: '720px' },
    row: { paddingTop: tokens.spacingVerticalM, paddingBottom: tokens.spacingVerticalM, paddingRight: tokens.spacingHorizontalM, ':not(:first-child)': { borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` } },
    rowFlush: { paddingRight: 0 },
    rowSide: { gridTemplateColumns: 'minmax(0, 1fr) 280px' },
    // A row whose choices are whole phrases (Auto Schedule uses overtime): its column is wide enough to show one on a
    // line in every language, and ends where the others end.
    rowSideWide: { gridTemplateColumns: 'minmax(0, 1fr) 440px' },
    // The settings that belong to one rule (Outside working hours at Warn): rows of their own right under it, set in
    // and on a quiet tint, so they read as part of that rule.
    rowGroup: { display: 'flex', flexDirection: 'column', marginLeft: tokens.spacingHorizontalXXL, marginBottom: tokens.spacingVerticalM, paddingLeft: tokens.spacingHorizontalM, paddingRight: tokens.spacingHorizontalM, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3 },
    rowGroupStacked: { marginLeft: tokens.spacingHorizontalM },
    // A choice under its label fills the row up to the widest a choice gets beside one.
    rowChoice: { width: '100%', minWidth: 0, maxWidth: '440px' },
    // Under its label in the group, it ends where the rules' choices end: the group's inset comes off its width.
    rowChoiceInset: { maxWidth: `calc(440px - ${tokens.spacingHorizontalM} - ${tokens.spacingHorizontalM})` },
    control: { width: '100%', minWidth: 0 },
    short: { width: '120px', maxWidth: '100%' },
    optionLine: { display: 'flex', flexDirection: 'column', minWidth: 0 },
    optionWhy: { color: tokens.colorNeutralForeground3, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, whiteSpace: 'normal' },
    soft: { color: tokens.colorNeutralForeground2 },
    // A sub-group one step below the pane's heading (the plan; Auto Schedule goals in the Planning window pane, 24px
    // after the window note: the pane's 16px row gap and 8px more).
    goals: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, marginTop: tokens.spacingVerticalS },
    // Auto Schedule goals: its heading sits 16px above its first row's control (4px and the row's own 12px).
    goalRows: { rowGap: tokens.spacingVerticalXS },
    // A switch or a pair of radios in a row starts where the row's other controls start: Fluent's own 8px inset comes
    // off. A switch is 36px high: 2px come off above and below, so its row is as high as a dropdown's and it sits level
    // with its label.
    rowFlag: { marginLeft: `calc(0px - ${tokens.spacingHorizontalS})`, '&.fui-Switch': { marginTop: `calc(0px - ${tokens.spacingVerticalXXS})`, marginBottom: `calc(0px - ${tokens.spacingVerticalXXS})` } },
    subTitle: { margin: 0, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, fontWeight: tokens.fontWeightSemibold },
    note: { margin: 0, maxWidth: '720px', color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    windowLine: { margin: 0, maxWidth: '720px', padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    wait: { display: 'flex', alignItems: 'center', padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL}`, color: tokens.colorNeutralForeground2 },
    // The message and its Try again on one line (the button right after the text), the row capped at the fields' width.
    fail: { display: 'flex', alignItems: 'flex-start', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXS, maxWidth: '920px' },
    failText: { flexGrow: 0, flexShrink: 1, flexBasis: 'auto', minWidth: 0, paddingTop: tokens.spacingVerticalXXS },
    failBlock: { padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL}` },
    failIcon: { display: 'inline-flex', flexShrink: 0, paddingTop: tokens.spacingVerticalXXS, color: tokens.colorStatusDangerForeground1 },
    dataHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalM, maxWidth: '920px' },
    tiles: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', columnGap: tokens.spacingHorizontalM, rowGap: tokens.spacingVerticalM, maxWidth: '920px' },
    tile: { boxSizing: 'border-box', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, minWidth: 0, padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}`, border: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, borderRadius: tokens.borderRadiusMedium },
    tileLabel: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    tileValue: { fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, fontWeight: tokens.fontWeightSemibold, overflowWrap: 'anywhere' },
    tileLine: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, minWidth: 0 },
    tileShort: { display: 'inline-flex', flexShrink: 0, paddingTop: tokens.spacingVerticalXXS, color: tokens.colorStatusWarningForeground1 },
    // The badge says the state on one line; the date has its own line under it.
    badge: { whiteSpace: 'nowrap', maxWidth: '100%' },
    tileNote: { color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    footer: { position: 'sticky', bottom: 0, zIndex: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXXL}`, borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, backgroundColor: tokens.colorNeutralBackground1, borderRadius: `0 0 ${tokens.borderRadiusMedium} ${tokens.borderRadiusMedium}` },
    footerNarrow: { padding: `${tokens.spacingVerticalM} ${tokens.spacingHorizontalL}` },
    footerDirty: { boxShadow: tokens.shadow8 },
    // While content is under the bar (useBarInView): the bar's own edge, from the elevation ladder.
    footerOver: { boxShadow: tokens.shadow8 },
    // A line of the bar keeps to two lines; its title holds the whole.
    statusText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', minWidth: 0 },
    status: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalXXS, minWidth: 0, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    statusStrong: { color: tokens.colorNeutralForeground1, fontWeight: tokens.fontWeightSemibold },
    statusFailed: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, minWidth: 0, color: tokens.colorStatusDangerForeground1 },
    actions: { display: 'flex', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalS, rowGap: tokens.spacingVerticalS, marginLeft: 'auto' },
    setupBar: { display: 'flex', alignItems: 'center', padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    // The Auto Schedule plan: one line of where the account stands and what to do, at the fields' width; while it is
    // read or connected, a spinner over it says what runs and the frame stays put.
    plan: { position: 'relative', display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, maxWidth: '720px', minHeight: '64px' },
    planWait: { position: 'absolute', inset: 0, zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'flex-start', paddingLeft: tokens.spacingHorizontalM, backgroundColor: tokens.colorNeutralBackgroundAlpha, borderRadius: tokens.borderRadiusMedium },
    planDetail: { display: 'block', marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2 },
    gone: { display: 'none' },
    // In the board's dialog (`frame`): three parts in a column that fills the dialog. The heading stays at the top, the
    // bar at the bottom outside the part that scrolls, and between them the section list stays in view while the
    // section's own content scrolls with its own scrollbar.
    framePanel: { position: 'relative', height: '100%', minHeight: 0, overflow: 'hidden', borderRadius: tokens.borderRadiusXLarge, boxShadow: 'none' },
    frameHeading: { flexShrink: 0, paddingRight: `calc(${tokens.spacingHorizontalXXL} + 40px)` },
    frameSections: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
    frameBody: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
    frameRail: { overflowY: 'auto' },
    frameBodyNarrow: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
    // The dropdown and the fields under it keep one right edge, with or without the section's scrollbar.
    framePickSection: { flexShrink: 0, overflowY: 'hidden', scrollbarGutter: 'stable' },
    framePane: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable' },
    frameFooter: { position: 'static', flexShrink: 0 },
    // With unsaved changes the bar's edge is cast upward, onto the part that scrolls: below it is the dialog's own edge.
    frameFooterDirty: { boxShadow: `0 -4px 8px ${tokens.colorNeutralShadowKey}, 0 0 2px ${tokens.colorNeutralShadowAmbient}` },
    // One semibold level in the dialog, its title: the bar's line is as Chrona Data Wrangler's bar writes it.
    frameStatus: { color: tokens.colorNeutralForeground2, fontWeight: tokens.fontWeightRegular },
    // While the settings are read, and after a read that failed: the dialog keeps its heading and its bar, and the middle part waits or says what failed.
    frameWait: { display: 'flex', alignItems: 'center', justifyContent: 'center', flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, color: tokens.colorNeutralForeground2 },
    frameFailed: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflowY: 'auto' },
    // Chrona Data Wrangler in the dialog, three parts as the settings' own (Matt 2026-11-25: "the button bar must be
    // outside the collapsibles container"; "the inner scrollable panel ... must have a scrollbar"): Back, the page's
    // heading and its step tabs stay at the top, the step's content scrolls with its own scrollbar, and the page's bar
    // is a part of its own under it, outside the part that scrolls.
    frameSetup: { display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
    frameSetupBar: { flexShrink: 0, paddingRight: `calc(${tokens.spacingHorizontalM} + 40px)` },
    // The dialog is the page's frame, so the page draws no card edge of its own. A state of the page with no steps
    // (reading, a read that failed) scrolls as a whole.
    frameSetupPage: {
        display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflow: 'hidden',
        '& > .fui-FluentProvider': { display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
        '& [data-setup-page]': { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, boxShadow: 'none', borderRadius: 0 },
        '& [data-setup-page]:not([data-setup-state="ready"])': { overflowY: 'auto' },
        '& [data-setup-page] > *': { flexShrink: 0 },
        '& [data-setup-page] > [data-setup-body]': { display: 'flex', flexDirection: 'column', flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 },
        '& [data-setup-body] > [role="tabpanel"]': { flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable' },
        // The bar is in the flow under the part that scrolls: nothing sticks, nothing is measured or moved.
        '& [data-setup-page] > [data-footer]': { position: 'static' },
    },
    // While the settings are saved: the busy overlay over the whole dialog (AGENTS.md 0.2).
    frameBusy: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: tokens.colorNeutralBackgroundAlpha2 },
    fixLink: { fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200, textAlign: 'start' },
});
type Styles = ReturnType<typeof useStyles>;

const bareId = (value: string | undefined): string => (value || '').replace(/[{}]/g, '').toLowerCase();

/** One call of a setup action: its answer as JSON. It throws with the action's own sentence, or what the caller said, when it fails. */
async function act(host: SettingsHost, name: string, request: unknown): Promise<unknown> {
    const result = await host.setup.executeAction({ name, parameters: { CalendarId: bareId(host.recordId), RequestJson: JSON.stringify(request) } });
    if (!result.ok) throw new Error((result.error && (result.error.message || result.error.code)) || 'The call of ' + name + ' failed.');
    const json = result.outputs ? result.outputs.ResultJson : undefined;
    if (typeof json !== 'string') throw new Error(name + ' answered no ResultJson.');
    return JSON.parse(json) as unknown;
}

/** A yes/no setting: a switch, or, while the row holds no value, a choice of both values with neither picked (flagControl). */
function Flag(props: { field: 'showWeekends' | 'waiting'; saved: boolean | null; value: boolean | null; on: string; off: string; onPick: (value: boolean) => void; className?: string }): JSX.Element {
    if (flagControl(props.saved) === 'choice') {
        return (
            <RadioGroup className={props.className} layout="horizontal" data-setting={props.field} data-flag="choice" value={props.value === null ? '' : props.value ? 'on' : 'off'} onChange={(_event, data) => props.onPick(data.value === 'on')}>
                <Radio value="on" label={props.on} data-choice="on" />
                <Radio value="off" label={props.off} data-choice="off" />
            </RadioGroup>
        );
    }
    // The field's label carries the required mark; the switch's own On or Off does not repeat it.
    return <Switch className={props.className} data-setting={props.field} data-flag="switch" checked={props.value === true} label={{ children: props.value ? props.on : props.off, required: false }} onChange={(_event, data) => props.onPick(data.checked)} />;
}

function Failed(props: { text: string; onAgain?: () => void; words: SettingsWords; marker: string; styles: Styles; block?: boolean }): JSX.Element {
    const s = props.styles;
    return (
        <div className={mergeClasses(s.fail, props.block && s.failBlock)} role="alert" data-settings-failed={props.marker}>
            <span className={s.failIcon} aria-hidden="true"><ErrorCircle16Filled /></span>
            <span className={s.failText}>{props.text}</span>
            {props.onAgain ? <Button size="small" onClick={props.onAgain} data-action={'retry-' + props.marker}>{props.words.tryAgain}</Button> : null}
        </div>
    );
}

/** A dropdown over stored numbers. A value that is none of the choices shows as not picked. */
function Pick(props: {
    field: FieldKey;
    value: number | null;
    choices: readonly { value: number; text: string; off?: string }[];
    onPick: (value: number) => void;
    className: string;
    styles: Styles;
    disabled?: boolean;
}): JSX.Element {
    const s = props.styles;
    const picked = props.choices.filter((one) => one.value === props.value)[0];
    return (
        <Dropdown
            className={props.className}
            data-setting={props.field}
            disabled={props.disabled}
            selectedOptions={picked ? [String(picked.value)] : []}
            value={picked ? picked.text : ''}
            onOptionSelect={(_event, data) => {
                const next = Number(data.optionValue);
                // A pick of the value shown changes nothing: the form stays as it is (an empty Time format shows its meaning).
                if (data.optionValue !== undefined && Number.isFinite(next) && next !== props.value) props.onPick(next);
            }}
        >
            {props.choices.map((one) => (
                <Option key={one.value} value={String(one.value)} text={one.text} disabled={one.off !== undefined && one.value !== props.value}>
                    <span className={s.optionLine}>
                        <span>{one.text}</span>
                        {one.off !== undefined ? <span className={s.optionWhy}>{one.off}</span> : null}
                    </span>
                </Option>
            ))}
        </Dropdown>
    );
}

/** A promise that rejects past `ms`: no wait is endless (AGENTS.md 0.2). */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('No answer within ' + Math.round(ms / 1000) + ' s.')), ms);
        promise.then(
            (value) => {
                clearTimeout(timer);
                resolve(value);
            },
            (cause: unknown) => {
                clearTimeout(timer);
                reject(cause);
            },
        );
    });
}

type PlanRead = { state: 'reading' | 'failed' } | { state: 'read'; answer: PlanAnswer };
type Portal = { state: 'idle' | 'reading' | 'failed' } | { state: 'read'; address: string; links: { readonly billing: string; readonly trial: string } };

/**
 * The section "Auto Schedule plan" (brief S18, the states table; Matt 2026-11-21, "all other states are great"): one
 * read of chr_ChronaAutoSchedulePlan when the section opens, a busy overlay while it reads or connects, each with its
 * timeout, and every state of the table with its buttons. Connect is offered only to a user who may connect. Start
 * free trial, Subscribe and Plan and billing open the Chrona Portal in a new tab. Chrona decides the plan: the section
 * words its answer and allows nothing (AGENTS.md 0.1).
 */
function PlanSection(props: { plan: PlanHost; words: SettingsWords; locale: string; zone: string; table: PlanTable | undefined; styles: Styles; uid: string }): JSX.Element {
    const { plan, styles: s, words } = props;
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    const [read, setRead] = useState<PlanRead>({ state: 'reading' });
    const [attempt, setAttempt] = useState(0);
    const [connecting, setConnecting] = useState(false);
    const [connectFailed, setConnectFailed] = useState<string | null>(null);
    const [portal, setPortal] = useState<Portal>({ state: 'idle' });
    const [notOpened, setNotOpened] = useState(false);
    const [portalNotOpened, setPortalNotOpened] = useState(false);

    // The one read, when the section opens, and again on Try again or after Connect.
    useEffect(() => {
        let mine = true;
        setRead({ state: 'reading' });
        within(plan.read(), PLAN_WAIT_MS)
            .then((answer) => {
                if (mine && alive.current) setRead({ answer, state: 'read' });
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: the Auto Schedule plan was not read.', cause);
                if (mine && alive.current) setRead({ state: 'failed' });
            });
        return () => {
            mine = false;
        };
    }, [plan, attempt]);

    // The section words its read once the setup has named the resources (`table`; undefined while the setup is read).
    const answer = read.state === 'read' && props.table ? read.answer : undefined;
    const said = answer && props.table ? planSaid(answer, Date.now(), words, (instant) => {
        // The day as the board writes it, "Sat 5 Dec", on the scheduler's clock; no day without the scheduler's zone.
        const at = new Date(instant);
        if (Number.isNaN(at.getTime()) || !props.zone) return undefined;
        try {
            return new Intl.DateTimeFormat(props.locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: props.zone }).format(at).replace(/,/g, '');
        } catch {
            return undefined;
        }
    }, (value) => new Intl.NumberFormat(props.locale).format(value), props.table) : undefined;
    if (answer && !said) console.error('[Chrona] Scheduler settings: the Auto Schedule plan holds nothing the section can word.', answer);

    // The portal's addresses: the plan's own, or, for a refusal (a payment that didn't go through), the environment's, read then.
    const allowance = answer && answer.kind === 'plan' ? answer.allowance : undefined;
    const fromPlan = allowance ? plan.links(allowance.portalUrl) : undefined;
    // Connect refused: the refusal asks the admin to act in the Chrona Portal, so the section offers it too.
    const wantsPortal = !fromPlan && ((said !== undefined && (said.actions.billing === true || said.actions.subscribe === true || said.actions.trial === true)) || connectFailed !== null);
    // Read once: its own state change does not end it (the section's alive ref drops an answer after it closes).
    useEffect(() => {
        if (!wantsPortal || portal.state !== 'idle') return;
        setPortal({ state: 'reading' });
        within(plan.portalUrl(), PLAN_WAIT_MS)
            .then((address) => {
                const links = plan.links(address);
                if (!links) throw new Error('The Chrona Portal’s address is no web address: ' + address);
                if (alive.current) setPortal({ address, links, state: 'read' });
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: the Chrona Portal’s address was not read, so Plan and billing is not offered.', cause);
                if (alive.current) setPortal({ state: 'failed' });
            });
    }, [wantsPortal, portal.state, plan]);
    const links = fromPlan ?? (portal.state === 'read' ? portal.links : undefined);
    const linksFailed = !fromPlan && portal.state === 'failed';

    const open = (url: string, what: 'billing' | 'portal' = 'billing'): void => {
        const failed = what === 'portal' ? setPortalNotOpened : setNotOpened;
        failed(false);
        try {
            plan.openUrl(url);
        } catch (cause) {
            console.error(what === 'portal' ? '[Chrona] Scheduler settings: the Chrona Portal did not open.' : '[Chrona] Scheduler settings: Plan and billing did not open.', cause);
            failed(true);
        }
    };
    const connect = (): void => {
        setConnecting(true);
        setConnectFailed(null);
        setPortalNotOpened(false);
        within(plan.connect(), PLAN_WAIT_MS)
            .then(() => {
                if (!alive.current) return null;
                setConnecting(false);
                // Connected: the plan is read again, now from Chrona.
                setAttempt((count) => count + 1);
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: Chrona was not connected.', cause);
                if (!alive.current) return;
                setConnecting(false);
                setConnectFailed(cause instanceof Error ? cause.message.trim() : '');
            });
    };

    const busy = read.state === 'reading' || connecting || !props.table;
    // The Chrona Portal itself, beside a refused Connect: the address the environment holds (read above), once it is a web address.
    const portalHome = portal.state === 'read' ? portal.address : undefined;
    const titleId = props.uid + '-plan';
    const actions = said ? said.actions : {};
    const offers = actions.trial === true || actions.subscribe === true || actions.billing === true;
    return (
        <section className={s.goals} aria-labelledby={titleId} data-settings-plan={read.state === 'read' ? (said ? said.kind : 'unread') : read.state}>
            <h3 className={s.paneTitle} id={titleId}>
                <InfoLabel info={{ children: <span data-setting-info="plan" style={{ whiteSpace: 'pre-line' }}>{words.planInfo}</span>, ref: focusQuietly }} infoButton={{ 'aria-label': words.moreInfo, popover: QUIET } as never}>
                    {words.secPlan}
                </InfoLabel>
            </h3>
            <div className={s.plan} aria-busy={busy}>
                {busy ? (
                    <div className={s.planWait} role="status" data-plan-busy={connecting ? 'connect' : 'read'}>
                        <Spinner size="tiny" label={connecting ? words.planConnecting : words.planReading} labelPosition="after" />
                    </div>
                ) : null}
                {read.state === 'failed' || (answer && !said) ? <Failed text={words.planFailed} onAgain={() => setAttempt((count) => count + 1)} words={words} marker="plan" styles={s} /> : null}
                {said ? (
                    <MessageBar intent={said.kind === 'overFree' || said.kind === 'payment' ? 'warning' : 'info'} data-plan-state={said.kind}>
                        <MessageBarBody>
                            {said.text}
                            {said.note ? <span className={s.planDetail}>{said.note}</span> : null}
                            {offers && linksFailed ? <span className={s.planDetail} data-plan-no-portal="">{words.planNoPortal}</span> : null}
                            {notOpened ? <span className={s.planDetail} role="alert">{words.planNotOpened}</span> : null}
                        </MessageBarBody>
                        {actions.connect || (offers && !linksFailed) ? (
                            <MessageBarActions>
                                {actions.connect ? <Button appearance="primary" size="small" disabled={busy} onClick={connect} data-action="plan-connect">{words.planConnect}</Button> : null}
                                {actions.trial && !linksFailed ? <Button appearance="primary" size="small" disabled={!links} onClick={() => links && open(links.trial)} data-action="plan-trial">{words.planStartTrial}</Button> : null}
                                {actions.subscribe && !linksFailed ? <Button appearance={actions.trial ? 'secondary' : 'primary'} size="small" disabled={!links} onClick={() => links && open(links.billing)} data-action="plan-subscribe">{words.planSubscribe}</Button> : null}
                                {actions.billing && !linksFailed ? <Button size="small" disabled={!links} onClick={() => links && open(links.billing)} data-action="plan-billing">{words.planBilling}</Button> : null}
                            </MessageBarActions>
                        ) : null}
                    </MessageBar>
                ) : null}
                {connectFailed !== null ? (
                    // Connect refused: what failed, and Chrona's own sentence of why under it.
                    <MessageBar intent="error" layout="multiline" role="alert" data-settings-failed="plan-connect">
                        <MessageBarBody>
                            {words.planConnectFailed}
                            {connectFailed ? <span className={s.planDetail}>{connectFailed}</span> : null}
                            {portal.state === 'failed' ? <span className={s.planDetail} data-plan-no-portal="">{words.planPortalNoAddress}</span> : null}
                            {portalNotOpened ? <span className={s.planDetail} role="alert">{words.planPortalNotOpened}</span> : null}
                        </MessageBarBody>
                        {portal.state === 'failed' ? null : (
                            <MessageBarActions>
                                <Button size="small" disabled={!portalHome} onClick={() => portalHome && open(portalHome, 'portal')} data-action="plan-portal">{words.planOpenPortal}</Button>
                            </MessageBarActions>
                        )}
                    </MessageBar>
                ) : null}
            </div>
        </section>
    );
}

type SetupRead = { state: 'loading' | 'failed' } | { state: 'ready'; setup: SetupAnswer };
type Counts = { state: 'idle' | 'loading' | 'failed' } | ({ state: 'done' } & ReadyCounts);

function Surface(props: { host: SettingsHost; frame?: SettingsFrame }): JSX.Element {
    const s = useStyles();
    const words = props.host.words;
    // The host as the mount last gave it: a call that starts later goes through the newest one.
    const host = useRef(props.host);
    host.current = props.host;
    const recordId = bareId(props.host.recordId);
    const uid = useId('settings');
    const frame = props.frame;
    const framed = frame !== undefined;
    const root = useRef<HTMLDivElement | null>(null);
    // Chrona Data Wrangler's own unsaved draft and running save, as it tells them (its host's `watch`).
    const [setupState, setSetupState] = useState<FrameState>({ busy: false, unsaved: false });
    /** The field the bar's fix-to-save line goes to, until it is drawn. */
    const fixField = useRef<FieldKey | ''>('');
    // Required messages after a touch: the one state of the fields touched and the sections tried (data-wrangler, RevealState).
    const [revealed, setRevealed] = useState<RevealState>(UNTOUCHED);
    const inView = useBarInView();
    // The working end Chrona moved to fit a picked start, until either time changes again: the line under End says so.
    const [endMoved, setEndMoved] = useState<{ start: number; end: number } | null>(null);
    const alive = useRef(true);
    const [width, setWidth] = useState(0);
    const narrow = layoutAt(width) === 'narrow';
    // The width of the rows of Rules or Planning window, as drawn: whether a control sits beside its label or under it (ruleRows).
    const [rowsBox, setRowsBox] = useState<HTMLDivElement | null>(null);
    const [rowsWidth, setRowsWidth] = useState(0);
    useEffect(() => {
        if (!rowsBox) return undefined;
        const measure = (): void => setRowsWidth(rowsBox.clientWidth);
        measure();
        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }
        const watch = new ResizeObserver(measure);
        watch.observe(rowsBox);
        return () => watch.disconnect();
    }, [rowsBox]);

    const [read, setRead] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [saved, setSaved] = useState<Settings | null>(null);
    const [form, setForm] = useState<Settings | null>(null);
    const [attempt, setAttempt] = useState(0);
    const [setup, setSetup] = useState<SetupRead>({ state: 'loading' });
    const [setupAttempt, setSetupAttempt] = useState(0);
    const [counts, setCounts] = useState<Counts>({ state: 'idle' });
    const [countAttempt, setCountAttempt] = useState(0);
    // The section shown: picked by the planner, or, until then, the one the settings open on (`opening`, below).
    const [picked, setSection] = useState<SectionKey | undefined>(undefined);
    const [save, setSave] = useState<SaveState>('idle');
    const [saveError, setSaveError] = useState('');
    /** Chrona Data Wrangler: mounted on its first opening and kept while the surface lives, so a draft it holds is not lost by going back. */
    const [setupMounted, setSetupMounted] = useState(false);
    const [inSetup, setInSetup] = useState(false);

    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);

    // The section the settings open on: Data for a scheduler with no setup, where Start setup opens Chrona Data Wrangler
    // (Matt 2026-11-24: "yes" to "after Create, lead with Start setup and open Scheduler settings on Data"), General
    // otherwise and when the setup can't be read. Decided once, when the setup's first read answers, and kept.
    const opening: SectionKey | undefined = setup.state === 'loading' ? undefined : setup.state === 'ready' && setup.setup.state === 'none' ? 'data' : 'general';
    // Opened on Data for a scheduler with no setup, keyboard focus goes to Start setup once (Matt 2026-11-24, "yes apply
    // all three"); a section the planner picks clears it, so moving between sections never moves it.
    const focusStart = useRef(false);
    const startButton = useRef<HTMLButtonElement | null>(null);
    useEffect(() => {
        if (picked !== undefined || opening === undefined) return;
        focusStart.current = opening === 'data';
        setSection(opening);
    }, [picked, opening]);
    const pick = (next: SectionKey): void => {
        focusStart.current = false;
        setSection(next);
    };
    const section: SectionKey = picked ?? opening ?? 'general';
    useEffect(() => {
        if (!focusStart.current || section !== 'data' || !startButton.current) return;
        focusStart.current = false;
        startButton.current.focus();
    });

    // The control's own width: the layout follows it, never the window.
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
    }, [read]);

    // The row: one read. A row that can't be read, or holds a value that can't be read, is a failed read.
    useEffect(() => {
        if (!recordId) return undefined;
        let mine = true;
        setRead('loading');
        host.current
            .readRow(SELECT)
            .then((row) => {
                if (!mine || !alive.current) return null;
                const settings = settingsOf(row);
                setSaved(settings);
                // The form opens as the row was read: opening is no change.
                setForm(settings);
                setSave('idle');
                setRead('ready');
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: the scheduler’s row was not read.', cause);
                if (mine && alive.current) setRead('failed');
            });
        return () => {
            mine = false;
        };
    }, [recordId, attempt]);

    // The setup: one call of chr_AdapterDescribe, started with the row's read, and again after the setup was open.
    useEffect(() => {
        if (!recordId) return undefined;
        let mine = true;
        setSetup({ state: 'loading' });
        setCounts({ state: 'idle' });
        act(host.current, DESCRIBE, { part: 'setup' })
            .then((answer) => {
                if (!mine || !alive.current) return null;
                const found = setupOf(answer);
                if (!found) throw new Error('The answer is not a setup.');
                setSetup({ setup: found, state: 'ready' });
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: the setup was not read.', cause);
                if (mine && alive.current) setSetup({ state: 'failed' });
            });
        return () => {
            mine = false;
        };
    }, [recordId, setupAttempt]);

    // Records ready: the whole check of the active setup, asked when the Data section first shows, in as many calls as
    // the check needs (each answer carries the next call's continuation). Nothing is counted for a setup that is not active.
    const activeSetup = setup.state === 'ready' && setup.setup.state === 'active' ? setup.setup : undefined;
    const wantsCounts = section === 'data' && !inSetup && activeSetup !== undefined;
    useEffect(() => {
        if (!wantsCounts || !activeSetup || counts.state === 'done' || counts.state === 'loading') return undefined;
        let mine = true;
        setCounts({ state: 'loading' });
        const draft = { config: activeSetup.active, ...(activeSetup.revision ? { baseRevision: activeSetup.revision } : {}) };
        const round = (continuation: string): Promise<null> =>
            act(host.current, CHECK_DRAFT, { draft, scope: { draft: true }, sequence: 1, ...(continuation ? { continuation } : {}) }).then((answer) => {
                if (!mine || !alive.current) return null;
                const found = countsOf(answer);
                // An answer without counts, or a continuation that stands still, is not read as a count.
                if (!found || (found.continuation && found.continuation === continuation)) throw new Error('The check answered no counts.');
                if (found.continuation) return round(found.continuation);
                setCounts({ complete: found.complete, resources: found.resources, state: 'done', work: found.work });
                return null;
            });
        round('').catch((cause: unknown) => {
            console.error('[Chrona] Scheduler settings: the records were not counted.', cause);
            if (mine && alive.current) setCounts({ state: 'failed' });
        });
        return () => {
            mine = false;
        };
        // The count starts once for a setup and an attempt; its own state does not start it again.
    }, [wantsCounts, activeSetup, countAttempt]);

    // The Data section opened and the setup is read: the reads Chrona Data Wrangler's pickers are likely to make start
    // in the background and are kept for the session (data-wrangler, warmSetup). Nothing here waits for them.
    const setupRead = setup.state === 'ready' ? setup.setup : undefined;
    useEffect(() => {
        if (section !== 'data' || !setupRead || !recordId) return;
        const tables = (setupRead.draft && setupRead.draft.config) || setupRead.active || {};
        warmSetup(host.current.setup, { resource: tables.resourceTable, work: tables.workTable });
    }, [section, setupRead, recordId]);

    // "Saved." leaves after a moment.
    useEffect(() => {
        if (save !== 'saved') return undefined;
        const timer = setTimeout(() => setSave((now) => (now === 'saved' ? 'idle' : now)), SAVED_MS);
        return () => clearTimeout(timer);
    }, [save]);

    // The time zone list, with the stored zone kept in it. A list that can't be read is null: the picker says so.
    const storedZone = saved ? saved.timeZone : '';
    const zones = useMemo<ZoneList | null>(() => {
        try {
            const list = props.host.zones(storedZone);
            if (!list || !Array.isArray(list.names) || !Array.isArray(list.choices) || list.choices.length === 0) throw new Error('The time zone list is empty.');
            return list;
        } catch (cause) {
            console.error('[Chrona] Scheduler settings: the time zone list was not read.', cause);
            return null;
        }
    }, [storedZone, props.host.zones]);

    // The list couldn't be made: the stored zone's own line, where it can be made without the list. A zone with no
    // line shows as it is stored.
    const zoneNow = form ? form.timeZone : '';
    const zoneLine = useMemo<string>(() => {
        if (zones || zoneNow.trim() === '') return zoneNow;
        try {
            return props.host.zoneLabel(zoneNow);
        } catch (cause) {
            console.error('[Chrona] Scheduler settings: the time zone’s line was not made.', cause);
            return zoneNow;
        }
    }, [zones, zoneNow, props.host.zoneLabel]);

    // The dialog hears what closing would drop and whether a save runs (settingsLogic closeOf).
    const unsavedNow = (saved !== null && form !== null && isDirty(saved, form)) || setupState.unsaved;
    const busyNow = save === 'saving' || setupState.busy;
    const tellFrame = frame ? frame.onState : undefined;
    useEffect(() => {
        if (tellFrame) tellFrame({ busy: busyNow, setup: inSetup, unsaved: unsavedNow });
    }, [tellFrame, busyNow, unsavedNow, inSetup]);
    // In the dialog, once the settings show: keyboard focus on the section list, unless a control of the settings has it
    // already (Start setup, on a scheduler with no setup).
    const shown = read === 'ready' && saved !== null && form !== null && (picked !== undefined || opening !== undefined);
    useEffect(() => {
        const node = root.current;
        if (!framed || !shown || !node) return;
        const pane = node.querySelector('[data-settings-pane]');
        if (pane && pane.contains(node.ownerDocument.activeElement)) return;
        const first = node.querySelector<HTMLElement>('[data-settings-sections] [role="tab"][aria-selected="true"], button[data-settings-sections], [data-settings-sections] button');
        if (first) first.focus({ preventScroll: true });
    }, [framed, shown]);
    // The bar's fix-to-save line opened a section: its field takes the focus once it is drawn.
    useEffect(() => {
        const node = root.current;
        const key = fixField.current;
        if (!key || !node) return;
        // The setting's own control (a box, a dropdown's button, a switch), or the first choice of a set of them.
        const control = node.querySelector<HTMLElement>('[data-setting="' + key + '"]');
        const target = control && control.matches('input, button') ? control : control ? control.querySelector<HTMLElement>('input, button') : null;
        if (!target) return;
        fixField.current = '';
        target.focus();
    });

    const panelClass = mergeClasses(s.panel, framed && s.framePanel);
    const heading = (
        <div className={mergeClasses(s.heading, framed && s.frameHeading)}>
            <div className={s.titleRow}>
                <span className={s.titleIcon} aria-hidden="true"><Settings20Regular /></span>
                <h2 className={s.title}>{words.title}</h2>
            </div>
            <span className={s.meta}>{words.everyone}</span>
        </div>
    );
    // In the dialog the frame stays put while the settings are read and after a read that failed: the heading, the
    // waiting or failed middle part, and the bar with nothing to save yet.
    const inFrame = (state: 'loading' | 'failed', middle: JSX.Element): JSX.Element => (
        <div className={panelClass} data-scheduler-settings="" data-settings-state={state} data-settings-frame="" ref={root} aria-busy={state === 'loading' ? true : undefined}>
            <div className={mergeClasses(s.sections, s.frameSections)}>
                {heading}
                {middle}
                <div className={mergeClasses(s.footer, s.frameFooter)}>
                    <div className={s.status} />
                    <div className={s.actions}>
                        <Button disabled>{words.discard}</Button>
                        <Button appearance="primary" disabled>{words.save}</Button>
                    </div>
                </div>
            </div>
        </div>
    );
    if (framed && read === 'failed') {
        return inFrame('failed', <div className={s.frameFailed}><Failed block text={words.readFailed} onAgain={() => setAttempt((count) => count + 1)} words={words} marker="settings" styles={s} /></div>);
    }
    if (framed && (read !== 'ready' || !saved || !form || (picked === undefined && opening === undefined))) {
        return inFrame('loading', <div className={s.frameWait} role="status"><Spinner size="small" label={words.reading} labelPosition="after" /></div>);
    }
    if (read === 'failed') {
        return (
            <div className={panelClass} data-scheduler-settings="" data-settings-state="failed" ref={root}>
                <Failed block text={words.readFailed} onAgain={() => setAttempt((count) => count + 1)} words={words} marker="settings" styles={s} />
            </div>
        );
    }
    // The panel waits for the setup's first read too, so it opens on its section and does not jump to another.
    if (read !== 'ready' || !saved || !form || (picked === undefined && opening === undefined)) {
        return (
            <div className={panelClass} data-scheduler-settings="" data-settings-state="loading" ref={root} aria-busy="true">
                <div className={s.wait} role="status"><Spinner size="tiny" label={words.reading} labelPosition="after" /></div>
            </div>
        );
    }

    const colorFields = setup.state === 'ready' ? colorFieldsOf(setup.setup) : null;
    // Travel doesn't fit and Auto Schedule shortens apply while the setup plans travel; Minimize waiting time where the
    // scheduler runs Auto Schedule (brief S17, "S17c"). Unknown while the setup is not read: then they are not asked for.
    const readSetup = setup.state === 'ready' ? setup.setup : undefined;
    const travel = travelOn(readSetup);
    const runs = runsAutoSchedule(readSetup);
    const problems: Problems = problemsOf(form, { colorFields, runs: runs === undefined ? null : runs, travel: travel === undefined ? null : travel, zones: zones ? zones.names : null });
    // Every time the page shows follows the Time format the form holds, so a pick shows at once (Matt 2026-11-20: the
    // setting applies in all of the scheduler's UI). The host answers 24-hour when the user's pattern can't be read or
    // the form holds a code Chrona does not know (Matt 2026-12-11, "24-hour, keep working"), so the page always has a clock.
    const hourFormat = props.host.hourFormat(form.timeFormat);
    const clock: PageClock = { format: hourFormat, text: (hours, minutes) => props.host.clock(hours, minutes, hourFormat) };
    const setupWords = props.host.setup.words;
    // In the dialog Chrona Data Wrangler tells its unsaved draft and its running save, for the dialog's close.
    const setupHost = framed ? { ...props.host.setup, watch: setSetupState } : props.host.setup;
    const dirty = isDirty(saved, form);
    const bar = barOf(dirty, problems, save);
    const toFix = sectionsToFix(problems);
    // What each field shows: a wrong value at once, a missing one after a touch of its field or a try to save. A
    // setting the saved row itself lacks is no blank form: the board sent the planner here to give it, and the bar
    // says to fix what is marked, so its field is marked from the start (agent call on the 2026-11-25 ruling).
    const facts = { colorFields, runs: runs === undefined ? null : runs, travel: travel === undefined ? null : travel, zones: zones ? zones.names : null };
    const rowLacks = missingOf(saved, problemsOf(saved, facts));
    const fieldProblems: Problems = shownProblems(problems, missingOf(form, problems), (key) => rowLacks.indexOf(key) >= 0 || revealShows(revealed, FIELD_SECTION[key], key));
    const fieldEvents = revealHandlers((key) => setRevealed((now) => (FIELD_SECTION[key as FieldKey] ? touchedField(now, FIELD_SECTION[key as FieldKey], key) : now)), 'data-field');
    const goToFix = (): void => {
        // The planner asked what is to fix: every missing setting says so from now on.
        setRevealed((now) => triedPages(now, SECTIONS));
        const first = firstToFix(problems);
        if (!first) return;
        fixField.current = first.field;
        pick(first.section);
    };
    const set = <K extends FieldKey>(field: K, value: Settings[K]): void => {
        setForm({ ...form, [field]: value });
        if (save !== 'saving') setSave('idle');
    };
    const message = (field: FieldKey): { validationState?: 'error'; validationMessage?: string } => {
        const problem = fieldProblems[field];
        if (!problem) return {};
        return { validationMessage: problem === 'timeZoneUnknown' ? fill(words.timeZoneUnknown, { zone: form.timeZone }) : words[problem], validationState: 'error' };
    };
    const onSave = (): void => {
        if (!bar.canSave) {
            // Save is off for a setting to fix and was pressed: every missing setting says so, and the first takes the focus.
            if (bar.note) goToFix();
            return;
        }
        const changes = changesOf(saved, form);
        const sent = form;
        setSave('saving');
        setSaveError('');
        host.current
            .saveRow(changes)
            .then(() => {
                if (!alive.current) return null;
                const now = afterSave(sent);
                setSaved(now);
                // What was typed while the save ran stays; the rest is what was saved.
                setForm((current) => (current === sent ? now : current));
                setSave('saved');
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] Scheduler settings: the settings were not saved.', cause);
                if (!alive.current) return;
                const reason = cause instanceof Error ? cause.message.trim() : '';
                setSaveError(reason ? fill(words.saveFailed, { reason }) : words.saveFailedPlain);
                setSave('failed');
            });
    };
    const onDiscard = (): void => {
        setForm(saved);
        setSave('idle');
        setSaveError('');
        setRevealed(UNTOUCHED);
    };
    const openSetup = (): void => {
        setSetupMounted(true);
        setInSetup(true);
    };
    const closeSetup = (): void => {
        setInSetup(false);
        // The setup may have been saved or activated meanwhile: its status is read again.
        setSetupAttempt((count) => count + 1);
    };

    const grid = mergeClasses(s.grid, narrow && s.gridNarrow);
    const field = (key: FieldKey, label: string, info: string, control: JSX.Element, more: { required?: boolean; hint?: string | { children: string; role: 'status' }; row?: string; side?: boolean } = {}): JSX.Element => (
        <Field key={key} label={labelOf(label, info, words, key)} required={more.required} hint={fieldProblems[key] ? undefined : more.hint} {...message(key)} data-field={key} className={more.row} orientation={more.side ? 'horizontal' : undefined}>
            {control}
        </Field>
    );
    // One row per setting in Rules and Planning window (Matt 2026-12-10): its label on the left, its control on the
    // right. Where the rows are too narrow for both, the control goes under its label.
    const side = !narrow && ruleRows(rowsWidth) === 'side';
    const row = { required: true, row: mergeClasses(s.row, side ? s.rowSide : s.rowFlush), side };
    const policies = [
        { text: words.polOff, value: POLICIES.off },
        { text: words.polWarn, value: POLICIES.warn },
        { text: words.polDeny, value: POLICIES.deny },
    ];

    let pane: JSX.Element;
    if (section === 'general') {
        pane = (
            <div className={grid}>
                {field('name', words.name, words.nameInfo, <Input className={s.control} data-setting="name" maxLength={NAME_MAX} value={form.name} onChange={(_event, data) => set('name', data.value)} />, { required: true })}
                <Field label={labelOf(words.timeZone, words.timeZoneInfo, words, 'timeZone')} required {...(zones ? message('timeZone') : {})} data-field="timeZone">
                    {zones ? (
                        <ZonePicker className={s.control} value={form.timeZone} list={zones} onPick={(zone) => set('timeZone', zone)} words={words} clearLabel={setupWords.clearSearch} />
                    ) : (
                        // The list couldn't be read: the stored zone shows, and no zone is offered.
                        <>
                            <Input className={s.control} data-setting="timeZone" readOnly value={zoneLine} />
                            <Failed text={words.timeZonesFailed} words={words} marker="zones" styles={s} />
                        </>
                    )}
                </Field>
            </div>
        );
    } else if (section === 'data') {
        // When the setup was activated, on the scheduler's clock: the date, and its time in the page's clock.
        const when = (instant: string): string => {
            const at = new Date(instant);
            const zone = saved.timeZone || undefined;
            const day = new Intl.DateTimeFormat(props.host.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone }).format(at);
            const parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }).formatToParts(at);
            const part = (type: string): number => Number((parts.filter((one) => one.type === type)[0] || { value: 'NaN' }).value);
            return dayAndTime(day, clock.text(part('hour'), part('minute')));
        };
        const tiles = setup.state === 'ready' ? tilesOf(setup.setup, words, when, counts.state === 'done' ? counts : null, props.host.setup.words) : undefined;
        // One table's line: how many of the records its filter keeps are ready, marked when some are not.
        const ready = (side: 'resources' | 'work', count: { ready: number; total: number; notReady: number }, table: string): JSX.Element => (
            <span className={s.tileLine} data-ready={side} data-ready-short={count.notReady > 0 ? '' : undefined}>
                {count.notReady > 0 ? <span className={s.tileShort} aria-hidden="true"><Warning16Filled /></span> : null}
                <span className={s.tileValue}>{fill(words.readyOf, { ready: String(count.ready), total: String(count.total) }) + ' ' + table}</span>
            </span>
        );
        pane = (
            <>
                <div className={s.dataHead}>
                    <div>
                        <h3 className={s.paneTitle}>{words.dataTitle}</h3>
                        <span className={s.meta}>{words.dataLine}</span>
                    </div>
                    <Button appearance="secondary" onClick={openSetup} data-action="edit-setup" ref={startButton}>{tiles && setup.state === 'ready' && setup.setup.state === 'none' ? words.startSetup : words.editSetup}</Button>
                </div>
                {setup.state === 'loading' ? <div role="status"><Spinner size="tiny" label={words.setupReading} labelPosition="after" /></div> : null}
                {setup.state === 'failed' ? <Failed text={words.setupFailed} onAgain={() => setSetupAttempt((count) => count + 1)} words={words} marker="setup" styles={s} /> : null}
                {tiles ? (
                    <div className={s.tiles} data-setup-tiles={setup.state === 'ready' ? setup.setup.state : ''}>
                        <div className={s.tile} data-tile="status">
                            <span className={s.tileLabel}>{words.tileStatus}</span>
                            <span>
                                <Badge className={s.badge} appearance="tint" color={tiles.tone === 'active' ? 'success' : tiles.tone === 'attention' ? 'warning' : tiles.tone === 'repair' ? 'danger' : 'informative'} icon={tiles.tone === 'attention' ? <Warning12Filled /> : undefined} data-status={tiles.tone}>
                                    {tiles.status}
                                </Badge>
                            </span>
                            {tiles.since ? <span className={s.tileNote} data-status-since="">{tiles.since}</span> : null}
                            {tiles.statusNote ? <span className={s.tileNote}>{tiles.statusNote}</span> : null}
                        </div>
                        <div className={s.tile} data-tile="mode"><span className={s.tileLabel}>{words.tileMode}</span><span className={s.tileValue}>{tiles.mode}</span></div>
                        <div className={s.tile} data-tile="resources"><span className={s.tileLabel}>{words.tileResources}</span><span className={s.tileValue}>{tiles.resources}</span></div>
                        <div className={s.tile} data-tile="work"><span className={s.tileLabel}>{words.tileWork}</span><span className={s.tileValue}>{tiles.work}</span></div>
                        <div className={s.tile} data-tile="ready" aria-busy={counts.state === 'loading'}>
                            <span className={s.tileLabel}>{words.tileReady}</span>
                            {tiles.counts !== 'count' ? <span className={s.tileNote}>{tiles.counts === 'repair' ? words.readyRepair : words.readyWaits}</span> : null}
                            {tiles.counts === 'count' && (counts.state === 'loading' || counts.state === 'idle') ? <span role="status"><Spinner size="tiny" label={words.readyCounting} labelPosition="after" /></span> : null}
                            {tiles.counts === 'count' && counts.state === 'failed' ? <Failed text={words.readyFailed} onAgain={() => setCountAttempt((count) => count + 1)} words={words} marker="counts" styles={s} /> : null}
                            {tiles.counts === 'count' && counts.state === 'done' ? (
                                <>
                                    {ready('resources', counts.resources, tiles.resources)}
                                    {ready('work', counts.work, tiles.work)}
                                    {tiles.notReady > 0 ? <span className={s.tileNote} data-ready-note="">{fill(tiles.notReady === 1 ? words.readyShortOne : words.readyShort, { count: String(tiles.notReady) })}</span> : null}
                                </>
                            ) : null}
                        </div>
                    </div>
                ) : null}
            </>
        );
    } else if (section === 'board') {
        const names = setup.state === 'ready' ? setup.setup : undefined;
        const has = (table: string): boolean => colorFields !== null && colorFields.indexOf(table) >= 0;
        const why = colorFields === null ? words.colorUnread : words.colorOff;
        const colorChoices = [
            { text: words.colorNone, value: COLOR_BY.none },
            { text: (names && names.workRecordName) || words.colorWork, value: COLOR_BY.work, ...(has('work') ? {} : { off: why }) },
            { text: (names && names.resourceRecordName) || words.colorResource, value: COLOR_BY.resource, ...(has('resource') ? {} : { off: why }) },
        ];
        // The working hours' choices in the page's clock.
        const time = (minutes: number): { text: string; value: number } => ({ text: timeLabel(minutes, { midnight: setupWords.midnight, nextDay: words.nextDay }, clock), value: minutes });
        const ends = endTimes(form.workingStart);
        // An end the row holds that the start no longer allows still shows, so its sentence has something to point at.
        const endChoices = (form.workingEnd !== null && ends.indexOf(form.workingEnd) < 0 ? [form.workingEnd, ...ends] : ends).map(time);
        const startChoices = START_TIMES.map(time);
        // A start picked past the end moves the end to the nearest time that holds, and the line under End says so.
        const pickStart = (value: number | null): void => {
            const moved = value === null ? null : movedWorkingEnd(value, form.workingEnd);
            setEndMoved(value !== null && moved !== null ? { end: moved, start: value } : null);
            setForm({ ...form, workingStart: value, ...(moved !== null ? { workingEnd: moved } : {}) });
            if (save !== 'saving') setSave('idle');
        };
        const movedLine = endMoved && endMoved.start === form.workingStart && endMoved.end === form.workingEnd ? fill(setupWords.avBreakMoved, { list: fill(setupWords.avBreakMovedItem, { field: words.workEnd, hours: time(endMoved.end).text }) }) : '';
        const timeFormats = [
            { text: words.timeFormatUser, value: TIME_FORMATS.user },
            { text: words.timeFormat12, value: TIME_FORMATS.twelve },
            { text: words.timeFormat24, value: TIME_FORMATS.twentyFour },
        ];
        // The field's error: a code Chrona does not know (a problem: it blocks Save until a format is picked). The page's
        // times are on the 24-hour clock meanwhile. A user's pattern that can't be read says nothing here: the host logs it.
        const formatError = problems.timeFormat ? words[problems.timeFormat] : undefined;
        pane = (
            <div className={grid}>
                {field('layout', words.layout, words.layoutInfo, <Pick className={s.control} styles={s} field="layout" value={form.layout} onPick={(value) => set('layout', value)} choices={[{ text: words.layoutTimeline, value: LAYOUTS.timeline }, { text: words.layoutRoster, value: LAYOUTS.roster }, { text: words.layoutTopDown, value: LAYOUTS.topDown }]} />, { required: true })}
                <Field label={labelOf(words.colorBy, words.colorByInfo, words, 'colorBy')} required {...message('colorBy')} data-field="colorBy">
                    <Pick className={s.control} styles={s} field="colorBy" value={form.colorBy} onPick={(value) => set('colorBy', value)} choices={colorChoices} />
                    {setup.state === 'failed' ? <Failed text={words.colorUnread} onAgain={() => setSetupAttempt((count) => count + 1)} words={words} marker="colour" styles={s} /> : null}
                </Field>
                <Field label={labelOf(words.timeFormat, words.timeFormatInfo, words, 'timeFormat')} validationState={formatError ? 'error' : 'none'} validationMessage={formatError} data-field="timeFormat">
                    <Pick className={s.control} styles={s} field="timeFormat" value={form.timeFormat ?? TIME_FORMATS.user} onPick={(value) => set('timeFormat', value)} choices={timeFormats} />
                </Field>
                {field('workingStart', words.workStart, words.workStartInfo, <Pick className={s.control} styles={s} field="workingStart" value={form.workingStart} onPick={pickStart} choices={startChoices} />, { required: true })}
                {field('workingEnd', words.workEnd, words.workEndInfo, <Pick className={s.control} styles={s} field="workingEnd" value={form.workingEnd} onPick={(value) => set('workingEnd', value)} choices={endChoices} />, { required: true, hint: movedLine ? { children: movedLine, role: 'status' } : undefined })}
                {field('slotMinutes', words.slot, words.slotInfo, <Pick className={s.control} styles={s} field="slotMinutes" value={form.slotMinutes} onPick={(value) => set('slotMinutes', value)} choices={SLOT_MINUTES.map((minutes) => ({ text: fill(words.slotMinutes, { count: String(minutes) }), value: minutes }))} />, { required: true })}
                {field('showWeekends', words.weekends, words.weekendsInfo, <Flag field="showWeekends" saved={saved.showWeekends} value={form.showWeekends} on={words.weekendsOn} off={words.weekendsOff} onPick={(value) => set('showWeekends', value)} />, { required: true })}
            </div>
        );
    } else if (section === 'planning') {
        const goals = showsWhere(travel, problems.shortens) || showsWhere(runs, problems.waiting) || showsWhere(runs, problems.canWait);
        const line = windowLine(form, problems, props.host.now ? props.host.now() : new Date(), props.host.locale, words, clock);
        pane = (
            <>
                <div className={s.rows} data-planning-rows={side ? 'side' : 'stacked'} ref={setRowsBox}>
                    {field('anchor', words.anchor, words.anchorInfo, <Pick className={s.rowChoice} styles={s} field="anchor" value={form.anchor} onPick={(value) => set('anchor', value)} choices={[{ text: words.anchorToday, value: ANCHORS.today }, { text: words.anchorNow, value: ANCHORS.now }]} />, row)}
                    {field('offsetDays', words.offset, words.offsetInfo, <Input className={s.short} data-setting="offsetDays" inputMode="numeric" value={form.offsetDays} onChange={(_event, data) => set('offsetDays', typedDigits(form.offsetDays, data.value, String(OFFSET_MAX).length))} />, { ...row, hint: words.offsetHint })}
                    {field('days', words.days, words.daysInfo, <Input className={s.short} data-setting="days" inputMode="numeric" value={form.days} onChange={(_event, data) => set('days', typedDigits(form.days, data.value, String(DAYS_MAX).length))} />, { ...row, hint: words.daysHint })}
                </div>
                <p className={mergeClasses(s.windowLine, !line.known && s.soft)} aria-live="polite" data-window-line={line.known ? 'known' : 'unknown'}>{line.text}</p>
                <p className={s.note}>{words.windowNote}</p>
                {goals || setup.state === 'failed' ? (
                    <section className={mergeClasses(s.goals, s.goalRows)} aria-labelledby={uid + '-goals'} data-settings-goals-group="">
                        <h4 className={s.subTitle} id={uid + '-goals'}>{words.goalsHeading}</h4>
                        {goals ? (
                            <div className={s.rows} data-settings-goals="">
                                {showsWhere(travel, problems.shortens) ? field('shortens', words.shortens, words.shortensInfo, <Pick className={s.rowChoice} styles={s} field="shortens" value={form.shortens} onPick={(value) => set('shortens', value)} choices={[{ text: words.shortensTime, value: SHORTENS.time }, { text: words.shortensDistance, value: SHORTENS.distance }]} />, row) : null}
                                {showsWhere(runs, problems.waiting) ? field('waiting', words.waiting, words.waitingInfo, <Flag className={s.rowFlag} field="waiting" saved={saved.waiting} value={form.waiting} on={words.switchOn} off={words.polOff} onPick={(value) => set('waiting', value)} />, row) : null}
                                {showsWhere(runs, problems.canWait) ? field('canWait', words.canWait, travel === true ? words.canWaitInfo : words.canWaitInfoNoTravel, <Pick className={s.rowChoice} styles={s} field="canWait" value={form.canWait} onPick={(value) => set('canWait', value)} choices={[{ text: words.canWaitLeave, value: CAN_WAIT.whereRoom }, { text: words.canWaitPlan, value: CAN_WAIT.likeMustDo }]} />, row) : null}
                            </div>
                        ) : null}
                        {setup.state === 'failed' ? <Failed text={words.goalsUnread} onAgain={() => setSetupAttempt((count) => count + 1)} words={words} marker="goals" styles={s} /> : null}
                    </section>
                ) : null}
            </>
        );
    } else if (section === 'plan') {
        // The resources named as the board names them: the active setup's resource table; the plain word without one (planTableOf).
        const planTable = setup.state === 'loading' ? undefined : planTableOf(setup.state === 'ready' && (setup.setup.state === 'active' || setup.setup.state === 'needsRepair') ? setup.setup.resourceTableName : undefined, props.host.languageId, props.host.locale, words);
        pane = <PlanSection plan={props.host.plan} words={words} locale={props.host.locale} zone={saved.timeZone} table={planTable} styles={s} uid={uid} />;
    } else {
        // The rules' tooltips add what Auto Schedule does only where this scheduler runs it, as the setup read on open says.
        // Overtime up to and, where the scheduler runs Auto Schedule, Auto Schedule uses overtime are rows of a group
        // right under Outside working hours, the rule they belong to.
        const rule = row;
        // A row of the group ends at the group's own inset, where the rules' choices end.
        const grouped = { ...rule, row: mergeClasses(s.row, s.rowFlush, side && s.rowSide) };
        const overtimeShown = showsOvertime(form, problems.overtime);
        const overtimeUseShown = showsOvertimeUse(form, runs, problems.overtimeUse);
        // Travel doesn't fit offers Warn and Don't allow: the travel a drop needs is always checked.
        const travelFits = [
            { text: words.polWarn, value: TRAVEL_FIT.warn },
            { text: words.polDeny, value: TRAVEL_FIT.deny },
        ];
        pane = (
            <>
            <div className={s.rows} data-rules-rows={side ? 'side' : 'stacked'} ref={setRowsBox}>
                {field('skill', words.polSkill, ruleInfo(words.polSkillInfo, words.polSkillAuto, runs), <Pick className={s.rowChoice} styles={s} field="skill" value={form.skill} onPick={(value) => set('skill', value)} choices={policies} />, rule)}
                {field('hours', words.polHours, ruleInfo(words.polHoursInfo, words.polHoursAuto, runs), <Pick className={s.rowChoice} styles={s} field="hours" value={form.hours} onPick={(value) => { setForm(withHours(form, value, runs)); if (save !== 'saving') setSave('idle'); }} choices={policies} />, rule)}
                {overtimeShown || overtimeUseShown ? (
                <div className={mergeClasses(s.rowGroup, !side && s.rowGroupStacked)} role="group" aria-label={words.polHours} data-rule-group="hours">
                {overtimeShown ? field('overtime', words.overtime, ruleInfo(words.overtimeInfo, words.overtimeAuto, runs), <Input className={s.short} contentAfter={words.overtimeUnit} data-setting="overtime" inputMode="numeric" value={form.overtime} onChange={(_event, data) => set('overtime', typedDigits(form.overtime, data.value, String(OVERTIME_MAX).length))} />, { ...grouped, hint: words.overtimeHint }) : null}
                {overtimeUseShown ? field('overtimeUse', words.overtimeUse, travel === true ? words.overtimeUseInfo : words.overtimeUseInfoNoTravel, <Pick className={mergeClasses(s.rowChoice, !side && s.rowChoiceInset)} styles={s} field="overtimeUse" value={form.overtimeUse} onPick={(value) => set('overtimeUse', value)} choices={[{ text: words.overtimeUseLastResort, value: OVERTIME_USE.lastResort }, { text: words.overtimeUseTrades, value: OVERTIME_USE.trades }]} />, { ...grouped, row: mergeClasses(s.row, s.rowFlush, side && s.rowSideWide) }) : null}
                </div>
                ) : null}
                {field('availability', words.polAvailability, ruleInfo(words.polAvailabilityInfo, words.polAvailabilityAuto, runs), <Pick className={s.rowChoice} styles={s} field="availability" value={form.availability} onPick={(value) => set('availability', value)} choices={policies} />, rule)}
                {showsWhere(travel, problems.travelFit) ? field('travelFit', words.travelFit, ruleInfo(words.travelFitInfo, words.travelFitAuto, runs), <Pick className={s.rowChoice} styles={s} field="travelFit" value={form.travelFit} onPick={(value) => set('travelFit', value)} choices={travelFits} />, rule) : null}
            </div>
            {setup.state === 'failed' ? <Failed text={words.goalsUnread} onAgain={() => setSetupAttempt((count) => count + 1)} words={words} marker="travel-rule" styles={s} /> : null}
            </>
        );
    }

    const sectionText = (key: SectionKey): string => sectionLabel(key, words);
    const noteId = uid + '-note';
    // Narrow: a setting to fix in a section that is not shown is named by its section.
    const named = sectionsToName(toFix, section, narrow ? 'narrow' : 'wide');
    const note = named.length > 0 ? fill(words.fixSections, { sections: listText(named.map(sectionText), props.host.locale) }) : words.fixToSave;
    return (
        <div className={panelClass} data-scheduler-settings="" data-settings-state="ready" data-settings-layout={narrow ? 'narrow' : 'wide'} data-settings-view={inSetup ? 'setup' : 'sections'} data-settings-frame={framed ? '' : undefined} ref={root} aria-busy={framed && save === 'saving' ? true : undefined}>
            {setupMounted ? (
                <div className={inSetup ? (framed ? s.frameSetup : undefined) : s.gone} data-settings-setup="">
                    <div className={mergeClasses(s.setupBar, framed && s.frameSetupBar)}>
                        <Button appearance="subtle" icon={<ArrowLeft16Regular />} onClick={closeSetup} data-action="back-to-settings">{words.backToSettings}</Button>
                    </div>
                    {/* Its times in the page's clock too. */}
                    <div className={framed ? s.frameSetupPage : undefined} data-settings-setup-page="">
                        <DataWrangler host={setupHost} clock={clock} />
                    </div>
                </div>
            ) : null}
            <div className={inSetup ? s.gone : mergeClasses(s.sections, framed && s.frameSections)}>
                {heading}
                <div className={narrow ? mergeClasses(s.bodyNarrow, framed && s.frameBodyNarrow) : mergeClasses(s.body, framed && s.frameBody)} data-settings-body="">
                    {narrow ? (
                        <div className={mergeClasses(s.pickSection, framed && s.framePickSection)}>
                            <Dropdown
                                className={s.pickSectionBox}
                                aria-label={words.sections}
                                data-settings-sections="dropdown"
                                selectedOptions={[section]}
                                value={sectionText(section)}
                                onOptionSelect={(_event, data) => {
                                    const next = SECTIONS.filter((one) => one === data.optionValue)[0];
                                    if (next) pick(next);
                                }}
                            >
                                {SECTIONS.map((one) => (
                                    <Option key={one} value={one} text={toFix.indexOf(one) >= 0 ? fill(words.secToFix, { section: sectionText(one) }) : sectionText(one)}>
                                        <span className={s.railLabel}>
                                            {sectionText(one)}
                                            {toFix.indexOf(one) >= 0 ? <span className={s.toFix} aria-hidden="true"><ErrorCircle16Filled /></span> : null}
                                        </span>
                                    </Option>
                                ))}
                            </Dropdown>
                        </div>
                    ) : (
                        <div className={mergeClasses(s.rail, framed && s.frameRail)}>
                            <TabList vertical aria-label={words.sections} data-settings-sections="list" selectedValue={section} onTabSelect={(_event, data) => pick(data.value as SectionKey)}>
                                {SECTIONS.map((one) => (
                                    <Tab key={one} value={one} className={s.railTab} data-section={one} aria-label={toFix.indexOf(one) >= 0 ? fill(words.secToFix, { section: sectionText(one) }) : undefined}>
                                        <span className={s.railLabel}>
                                            {sectionText(one)}
                                            {toFix.indexOf(one) >= 0 ? <span className={s.toFix} aria-hidden="true" data-section-to-fix={one}><ErrorCircle16Filled /></span> : null}
                                        </span>
                                    </Tab>
                                ))}
                            </TabList>
                        </div>
                    )}
                    <div className={mergeClasses(s.pane, narrow && s.paneNarrow, framed && s.framePane)} data-settings-pane={section} {...fieldEvents}>
                        {section === 'data' || section === 'plan' ? null : <h3 className={s.paneTitle}>{sectionText(section)}</h3>}
                        {pane}
                    </div>
                </div>
                {/* In the dialog the bar is a part of its own under the scrolling one: nothing is measured or moved. */}
                <div ref={framed ? undefined : inView.bar} className={mergeClasses(s.footer, narrow && s.footerNarrow, dirty && s.footerDirty, !framed && inView.over && s.footerOver, framed && s.frameFooter, framed && dirty && s.frameFooterDirty)} data-settings-bar={bar.status}>
                    <div className={s.status} role="status" aria-live="polite">
                        {bar.status === 'saving' && !framed ? <Spinner size="tiny" label={words.saving} labelPosition="after" /> : null}
                        {bar.status === 'unsaved' ? <span className={mergeClasses(s.statusStrong, framed && s.frameStatus)}>{words.unsaved}</span> : null}
                        {/* Chrona Data Wrangler holds a draft that is not saved, and nothing here is: the bar says so, with the way back to it. */}
                        {framed && setupState.unsaved && bar.status !== 'unsaved' && bar.status !== 'saving' ? (
                            <span data-setup-unsaved="">
                                {words.unsaved}: <Link as="button" className={s.fixLink} onClick={openSetup} data-action="back-to-setup">{words.editSetup}</Link>
                            </span>
                        ) : null}
                        {bar.status === 'saved' ? <span>{words.saved}</span> : null}
                        {bar.status === 'failed' ? <span className={s.statusFailed} role="alert" data-save-failed=""><span className={s.failIcon} aria-hidden="true"><ErrorCircle16Filled /></span> <span className={s.statusText} title={saveError}>{saveError}</span></span> : null}
                        {bar.note ? <Link as="button" id={noteId} className={mergeClasses(s.statusText, s.fixLink)} title={note} onClick={goToFix} data-save-note={named.length > 0 ? 'sections' : 'marked'}>{note}</Link> : null}
                    </div>
                    {/* A button that is off and still takes the focus passes no click on (Fluent's disabledFocusable): its press is heard here, on the way down. */}
                    <div className={s.actions} onClickCapture={(event) => { if ((event.target as Element).closest('button[data-action="save-settings"][aria-disabled="true"]')) onSave(); }}>
                        <Button disabled={!bar.canDiscard} onClick={onDiscard} data-action="discard-settings">{words.discard}</Button>
                        {/* Off for a setting to fix, it still takes the focus, so its reason can be read. */}
                        <Button appearance="primary" disabled={!bar.canSave && !bar.note} disabledFocusable={!bar.canSave && !!bar.note} onClick={onSave} aria-describedby={bar.note ? noteId : undefined} data-action="save-settings">{words.save}</Button>
                    </div>
                </div>
                <div ref={framed ? undefined : inView.end} aria-hidden="true" />
            </div>
            {framed && save === 'saving' ? (
                <div className={s.frameBusy} role="status" data-settings-busy="saving">
                    <Spinner size="small" label={words.saving} labelPosition="after" />
                </div>
            ) : null}
        </div>
    );
}

/**
 * Scheduler settings for one scheduler record, given its host (host.ts); on a record that is not saved yet, the create
 * state (CreateScheduler.tsx). It sizes to its container: it fills the
 * width it is given, and the height where the container has one, with its bar at the bottom edge; in a container with
 * no height of its own it is as tall as its content. With `frame` it is the content of the board's dialog: it fills the
 * dialog, its heading and its bar stay put and the section's content scrolls between them, and it tells the dialog what
 * closing would drop.
 */
export function SchedulerSettings(props: { host: SettingsHost; frame?: SettingsFrame }): React.ReactElement {
    const host = props.host;
    // A record that is not saved yet: the create state, which makes the scheduler with every setting.
    if (!bareId(host.recordId)) {
        return <CreateScheduler host={{ ...host.create, clock: host.clock, hourFormat: host.hourFormat, locale: host.locale, theme: host.theme, words: host.words, zones: host.zones, clearSearch: host.setup.words.clearSearch }} />;
    }
    return (
        <FluentProvider theme={host.theme} style={{ background: 'transparent', height: '100%', width: '100%' }}>
            <Surface host={host} frame={props.frame} />
        </FluentProvider>
    );
}

