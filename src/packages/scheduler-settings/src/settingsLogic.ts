import type { PageClock } from '@chrona/data-wrangler';
import type { SettingsWords } from './settingsWords';

/*
 * Scheduler settings' rules, with no screen code: what a scheduler's row holds, what each setting accepts, what a
 * save writes and what the planning window's dates are. tests/settings-logic.test.mjs runs this module as it is.
 *
 * The settings are columns of the scheduler's row (chr_chronaschedulercalendar). A value the row does not hold stays
 * unset here: the surface shows it as not set and asks for it; no value is put in its place (AGENTS.md 0.1, 0.2).
 * Dataverse refuses a number outside its column's range and a choice that is none of the column's; a plug-in step
 * refuses working hours that contradict each other (ChronaCalendarSettingsPlugin). The checks here are the same
 * rules, shown as the value is typed or picked.
 */

// ------------------------------------------------------------ sections and layout

export type SectionKey = 'general' | 'data' | 'board' | 'planning' | 'rules' | 'plan';
/** The sections in the list's order; the Auto Schedule plan last, in a section of its own (brief S18). */
export const SECTIONS: readonly SectionKey[] = ['general', 'data', 'board', 'planning', 'rules', 'plan'];

/** Below this width of the control's own box the section list is a dropdown and the fields are one column. */
export const NARROW_WIDTH = 640;
/** The layout at a width of the control's own box. Before it is measured (0) the wide layout draws. */
export const layoutAt = (width: number): 'wide' | 'narrow' => (width > 0 && width < NARROW_WIDTH ? 'narrow' : 'wide');

export function sectionLabel(section: SectionKey, words: SettingsWords): string {
    if (section === 'general') return words.secGeneral;
    if (section === 'data') return words.secData;
    if (section === 'board') return words.secBoard;
    if (section === 'plan') return words.secAutoConfig;
    return section === 'planning' ? words.secPlanning : words.secRules;
}

// ------------------------------------------------------------ the row

/** A setting's column on the scheduler's row. */
export const COLUMNS = {
    name: 'chr_name',
    timeZone: 'chr_timezone',
    layout: 'chr_boardlayout',
    colorBy: 'chr_boardcolorby',
    workingStart: 'chr_boardworkingstart',
    workingEnd: 'chr_boardworkingend',
    showWeekends: 'chr_boardshowweekends',
    slotMinutes: 'chr_boardslotminutes',
    timeFormat: 'chr_timeformat',
    anchor: 'chr_planningwindowanchor',
    offsetDays: 'chr_planningwindowoffsetdays',
    days: 'chr_planningwindowdays',
    skill: 'chr_skillmismatchpolicy',
    hours: 'chr_workinghourspolicy',
    availability: 'chr_availabilitypolicy',
    overtime: 'chr_overtimelimitminutes',
    overtimeUse: 'chr_autoscheduleovertime',
    travelFit: 'chr_travelfitpolicy',
    shortens: 'chr_autoscheduleshortens',
    waiting: 'chr_minimizewaitingtime',
    canWait: 'chr_autoschedulecanwait',
} as const;

export type FieldKey = keyof typeof COLUMNS;
export const FIELDS = Object.keys(COLUMNS) as FieldKey[];
/** The columns one read of the row asks for. */
export const SELECT: readonly string[] = FIELDS.map((field) => COLUMNS[field]);

export const FIELD_SECTION: Readonly<Record<FieldKey, SectionKey>> = {
    name: 'general',
    timeZone: 'general',
    layout: 'board',
    colorBy: 'board',
    workingStart: 'board',
    workingEnd: 'board',
    showWeekends: 'board',
    slotMinutes: 'board',
    timeFormat: 'board',
    anchor: 'planning',
    offsetDays: 'planning',
    days: 'planning',
    skill: 'rules',
    hours: 'rules',
    availability: 'rules',
    overtime: 'rules',
    overtimeUse: 'rules',
    travelFit: 'rules',
    shortens: 'planning',
    waiting: 'planning',
    canWait: 'planning',
};

/** The choices' stored values. */
export const LAYOUTS = { timeline: 1, roster: 2, topDown: 3 } as const;
export const COLOR_BY = { none: 1, work: 2, resource: 3 } as const;
export const ANCHORS = { today: 1, now: 2 } as const;
export const POLICIES = { off: 1, warn: 2, deny: 3 } as const;
/**
 * The Time format's stored values (chr_timeformat; Matt 2026-11-20: "by default use power apps format but allow
 * override"): each user's Power Apps format, 12-hour, 24-hour. Empty is the column's default, each user's format.
 */
export const TIME_FORMATS = { user: 1, twelve: 2, twentyFour: 3 } as const;
/**
 * Travel doesn't fit (chr_travelfitpolicy; brief S17, "S17c", Matt 2026-11-20: "A board setting : should the board warn or
 * refuse"): Warn or Don't allow, as the rules number them. Off is no choice: the travel a drop needs is always checked.
 */
export const TRAVEL_FIT = { warn: 2, deny: 3 } as const;
/**
 * Auto Schedule shortens (chr_autoscheduleshortens): Timefold's Minimize travel time or Minimize travel distance
 * (https://docs.timefold.ai/field-service-routing/latest/vehicle-resource-constraints/route-optimization).
 */
export const SHORTENS = { time: 1, distance: 2 } as const;
/**
 * Auto Schedule uses overtime (chr_autoscheduleovertime): at Outside working hours: Warn, when a run may plan overtime
 * (Matt 2026-12-10: "implement fix as recommended"; the default is "Only when work would otherwise stay unassigned").
 * Chrona's own setting: Timefold has no such switch.
 */
export const OVERTIME_USE = { lastResort: 1, trades: 2 } as const;
/**
 * Work that can wait (chr_autoschedulecanwait; Matt 2026-12-10: "Named choices (Recommended)"): what a run does with
 * work whose time window ends after the dates it plans. Timefold's defaultAssignmentType, AUTO or MANDATORY
 * (https://docs.timefold.ai/field-service-routing/latest/visit-service-constraints/priority-visits-and-optional-visits).
 * Which choice is the default is agent design, not ruled: the first, Timefold's default.
 */
export const CAN_WAIT = { whereRoom: 1, likeMustDo: 2 } as const;
/** The time scales the board package draws (packages/scheduler-ui, timeScaleMinutesOptions), shortest first. */
export const SLOT_MINUTES: readonly number[] = [5, 6, 10, 15, 30, 60];

export const OFFSET_MIN = 0;
export const OFFSET_MAX = 14;
export const DAYS_MIN = 1;
export const DAYS_MAX = 14;
/**
 * Overtime up to, in minutes: at Outside working hours: Warn, how far work may run past the working day (Matt 2026-11-19:
 * "what about a scheduler settnig for this with default 240 minutes?"). The range is agent design, not ruled; the server
 * takes the same (AdapterPlacement.OvertimeMinutesMin and Max).
 */
export const OVERTIME_MIN = 15;
export const OVERTIME_MAX = 720;
export const OVERTIME_DEFAULT = 240;
export const NAME_MAX = 200;
const DAY_MINUTES = 1440;
/** The working start's choices: every quarter of an hour of the day (the choice chr_timeofday). */
export const START_TIMES: readonly number[] = Array.from({ length: 96 }, (_, index) => index * 15);
/** The working end's last choice: 23:45 the next day (the choice chr_timeofdayend). */
const END_LAST = 2865;

/**
 * The settings as the surface holds them. A choice the row does not hold is null. A number is the text typed, so what
 * is typed stays as typed; "" is not set.
 */
export interface Settings {
    readonly name: string;
    readonly timeZone: string;
    readonly layout: number | null;
    readonly colorBy: number | null;
    readonly workingStart: number | null;
    readonly workingEnd: number | null;
    readonly showWeekends: boolean | null;
    readonly slotMinutes: number | null;
    /** Null: the column is empty, its default, each user's Power Apps format. */
    readonly timeFormat: number | null;
    readonly anchor: number | null;
    readonly offsetDays: string;
    readonly days: string;
    readonly skill: number | null;
    readonly hours: number | null;
    readonly availability: number | null;
    readonly overtime: string;
    /** Auto Schedule uses overtime (chr_autoscheduleovertime); null when the row holds none. */
    readonly overtimeUse: number | null;
    readonly travelFit: number | null;
    readonly shortens: number | null;
    /** Minimize waiting time (chr_minimizewaitingtime), Timefold's soft constraint; null when the row holds none. */
    readonly waiting: boolean | null;
    /** Work that can wait (chr_autoschedulecanwait); null when the row holds none. */
    readonly canWait: number | null;
}

const NUMBERS: readonly FieldKey[] = ['layout', 'colorBy', 'workingStart', 'workingEnd', 'slotMinutes', 'timeFormat', 'anchor', 'skill', 'hours', 'availability', 'travelFit', 'shortens', 'overtimeUse', 'canWait'];
const FLAGS: readonly FieldKey[] = ['showWeekends', 'waiting'];
const TYPED: readonly FieldKey[] = ['offsetDays', 'days', 'overtime'];

/**
 * The settings a row holds, as Dataverse answered them. A column the answer lacks, or one that holds a value of
 * another type, stops the read with the column's name: it is never read as not set, and nothing stands in for it.
 */
export function settingsOf(row: Record<string, unknown>): Settings {
    const out: Record<string, unknown> = {};
    for (const field of FIELDS) {
        const column = COLUMNS[field];
        if (!(column in row)) throw new Error('The scheduler’s row was read without ' + column + '.');
        const value = row[column];
        const wrong = (): Error => new Error('The scheduler’s row holds a value Chrona can’t read in ' + column + '.');
        if (field === 'name' || field === 'timeZone') {
            if (value !== null && typeof value !== 'string') throw wrong();
            out[field] = value === null ? '' : value;
        } else if (FLAGS.indexOf(field) >= 0) {
            if (value !== null && typeof value !== 'boolean') throw wrong();
            out[field] = value;
        } else if (NUMBERS.indexOf(field) >= 0) {
            if (value !== null && !(typeof value === 'number' && Number.isInteger(value))) throw wrong();
            out[field] = value;
        } else {
            if (value !== null && !(typeof value === 'number' && Number.isInteger(value))) throw wrong();
            out[field] = value === null ? '' : String(value);
        }
    }
    return out as unknown as Settings;
}

/** What a typed number box holds after a keystroke: digits only, `length` at most. Anything else is refused as it is typed. */
export function typedDigits(before: string, typed: string, length: number): string {
    return /^\d*$/.test(typed) && typed.length <= length ? typed : before;
}

const whole = (text: string): number | null => (/^\d+$/.test(text) ? Number(text) : null);
const within = (text: string, min: number, max: number): boolean => {
    const value = whole(text);
    return value !== null && value >= min && value <= max;
};

// ------------------------------------------------------------ what each setting accepts

/** The key of the sentence that says what is wrong with a setting. */
export type ProblemKey = 'nameRequired' | 'timeZoneRequired' | 'timeZoneUnknown' | 'layoutPick' | 'colorByPick' | 'workStartPick' | 'workEndPick' | 'slotPick' | 'timeFormatCodeUnread' | 'anchorPick' | 'polPick' | 'travelFitPick' | 'shortensPick' | 'colorStale' | 'workEndAfter' | 'workEndTooLate' | 'weekendsPick' | 'offsetRange' | 'daysRange' | 'overtimeRange' | 'overtimeUsePick' | 'canWaitPick';
export type Problems = Partial<Record<FieldKey, ProblemKey>>;

/** What the checks know besides the settings. */
export interface CheckFacts {
    /** The time zone names Chrona accepts; null when the list couldn't be read: the zone is then not judged against it. */
    readonly zones: readonly string[] | null;
    /** The tables whose Colour field the active setup sets; null when the setup couldn't be read: Colour by is then not judged against it. */
    readonly colorFields: readonly string[] | null;
    /**
     * Whether the active setup plans travel (travelOn), and whether the scheduler runs Auto Schedule (runsAutoSchedule);
     * null or absent while the setup is not read, or could not be: a setting they ask for is then not asked for, and one
     * the row holds is still judged by its own column.
     */
    readonly travel?: boolean | null;
    readonly runs?: boolean | null;
}

const oneOf = (value: number | null, values: Readonly<Record<string, number>>): boolean => value !== null && Object.keys(values).some((key) => values[key] === value);

/** Each setting that can't be saved as it is, with the sentence that says what to enter. */
export function problemsOf(settings: Settings, facts: CheckFacts): Problems {
    const problems: Problems = {};
    if (settings.name.trim() === '') problems.name = 'nameRequired';
    if (settings.timeZone.trim() === '') problems.timeZone = 'timeZoneRequired';
    else if (facts.zones && facts.zones.indexOf(settings.timeZone) < 0) problems.timeZone = 'timeZoneUnknown';
    if (!oneOf(settings.layout, LAYOUTS)) problems.layout = 'layoutPick';
    if (!oneOf(settings.colorBy, COLOR_BY)) problems.colorBy = 'colorByPick';
    else if (facts.colorFields && ((settings.colorBy === COLOR_BY.work && facts.colorFields.indexOf('work') < 0) || (settings.colorBy === COLOR_BY.resource && facts.colorFields.indexOf('resource') < 0))) problems.colorBy = 'colorStale';
    if (settings.workingStart === null || START_TIMES.indexOf(settings.workingStart) < 0) problems.workingStart = 'workStartPick';
    if (settings.workingEnd === null) problems.workingEnd = 'workEndPick';
    else if (settings.workingStart !== null && settings.workingEnd <= settings.workingStart) problems.workingEnd = 'workEndAfter';
    else if (settings.workingStart !== null && settings.workingEnd - settings.workingStart > DAY_MINUTES) problems.workingEnd = 'workEndTooLate';
    if (settings.showWeekends === null) problems.showWeekends = 'weekendsPick';
    if (settings.slotMinutes === null || SLOT_MINUTES.indexOf(settings.slotMinutes) < 0) problems.slotMinutes = 'slotPick';
    // Empty is each user's format, the column's default; a code Chrona has no name for is never read as another.
    if (settings.timeFormat !== null && !oneOf(settings.timeFormat, TIME_FORMATS)) problems.timeFormat = 'timeFormatCodeUnread';
    if (!oneOf(settings.anchor, ANCHORS)) problems.anchor = 'anchorPick';
    if (!within(settings.offsetDays, OFFSET_MIN, OFFSET_MAX)) problems.offsetDays = 'offsetRange';
    if (!within(settings.days, DAYS_MIN, DAYS_MAX)) problems.days = 'daysRange';
    // Each rule takes Off, Warn or Don't allow (Not available since Matt 2026-12-10: "Not available should have a warn").
    for (const field of ['skill', 'hours', 'availability'] as const) {
        if (!oneOf(settings[field], POLICIES)) problems[field] = 'polPick';
    }
    // Overtime up to is asked for at Warn only, where the board and a run read it; the other two take none.
    if (settings.hours === POLICIES.warn && !within(settings.overtime, OVERTIME_MIN, OVERTIME_MAX)) problems.overtime = 'overtimeRange';
    // Travel doesn't fit and Auto Schedule shortens are asked for while the setup plans travel, where the board and a run
    // read them; Minimize waiting time where the scheduler runs Auto Schedule. A value the row holds that is none of the
    // column's choices is always to fix: it is never read as another (AGENTS.md 0.1).
    if (settings.travelFit !== null ? !oneOf(settings.travelFit, TRAVEL_FIT) : facts.travel === true) problems.travelFit = 'travelFitPick';
    if (settings.shortens !== null ? !oneOf(settings.shortens, SHORTENS) : facts.travel === true) problems.shortens = 'shortensPick';
    if (settings.waiting === null && facts.runs === true) problems.waiting = 'weekendsPick';
    // The two choices only a run reads. Work that can wait is asked for where the scheduler runs Auto Schedule; Auto
    // Schedule uses overtime where it does and Outside working hours is Warn, the one setting a run reads it at.
    if (settings.canWait !== null ? !oneOf(settings.canWait, CAN_WAIT) : facts.runs === true) problems.canWait = 'canWaitPick';
    if (settings.overtimeUse !== null ? !oneOf(settings.overtimeUse, OVERTIME_USE) : facts.runs === true && settings.hours === POLICIES.warn) problems.overtimeUse = 'overtimeUsePick';
    return problems;
}

/**
 * The settings that are to fix only because they are still empty: a required setting with no value yet. A value that
 * is wrong (a zone Chrona does not know, an end before its start, a code with no name) is never one of them.
 */
export function missingOf(settings: Settings, problems: Problems): FieldKey[] {
    return FIELDS.filter((field) => {
        if (problems[field] === undefined) return false;
        const value: unknown = settings[field];
        return value === null || value === undefined || (typeof value === 'string' && value.trim() === '');
    });
}

/**
 * The problems a field shows (Matt 2026-11-25: "yes show them only after touch"): every wrong value at once, and a
 * missing one only once `shows` says its field was touched or the planner tried to go on. What can be saved, the bar's
 * note and the sections' marks read the whole list, never this one.
 */
export function shownProblems(problems: Problems, missing: readonly FieldKey[], shows: (field: FieldKey) => boolean): Problems {
    const out: Problems = {};
    FIELDS.forEach((field) => {
        const problem = problems[field];
        if (problem !== undefined && (missing.indexOf(field) < 0 || shows(field))) out[field] = problem;
    });
    return out;
}

/** Overtime up to shows while Outside working hours is Warn, and wherever its value needs fixing. */
export function showsOvertime(settings: Settings, problem: ProblemKey | undefined): boolean {
    return settings.hours === POLICIES.warn || problem !== undefined;
}

/**
 * Auto Schedule uses overtime shows where the scheduler runs Auto Schedule and Outside working hours is Warn, and
 * wherever its stored value needs fixing. A scheduler planned by hand has no use for it.
 */
export function showsOvertimeUse(settings: Settings, runs: boolean | undefined, problem: ProblemKey | undefined): boolean {
    return (runs === true && settings.hours === POLICIES.warn) || problem !== undefined;
}

/**
 * Whether the active setup plans travel, as the board's read and a run say it (AdapterFields.TravelOn): a mode that runs
 * Auto Schedule, with Plan travel on. The switch alone turns travel on. Undefined while the setup is not read, or could
 * not be.
 */
export function travelOn(setup: SetupAnswer | undefined): boolean | undefined {
    if (!setup) return undefined;
    const travel = setup.active ? (setup.active as { travel?: { on?: unknown } }).travel : undefined;
    return runsAutoSchedule(setup) === true && !!travel && travel.on === true;
}

/** A setting shown only where it applies (travelOn, runsAutoSchedule) shows there, and wherever its value needs fixing. */
export const showsWhere = (applies: boolean | undefined, problem: ProblemKey | undefined): boolean => applies === true || problem !== undefined;

/**
 * How a yes/no setting is drawn (Show weekends, Minimize waiting time). A switch once the row holds a value. While the
 * row holds none, a choice of the two values with neither picked: one click sets either, where a switch drawn Off reads
 * as Off and takes two clicks to set Off. It stays a choice until the value is saved, so it does not change under the
 * pointer.
 */
export const flagControl = (saved: boolean | null): 'switch' | 'choice' => (saved === null ? 'choice' : 'switch');

/** The narrowest the rows of Rules and Planning window get, in px, with a setting's control beside its label. */
export const RULE_SIDE_MIN = 640;

/**
 * How a setting's row is laid out in rows `width` px wide: its control beside its label, or under it where both do not
 * fit on a line (a narrow pane; 0 until the rows are measured).
 */
export function ruleRows(width: number): 'side' | 'stacked' {
    return width >= RULE_SIDE_MIN ? 'side' : 'stacked';
}

/**
 * The form after the planner picks Outside working hours: Warn on a row with no Overtime up to gets the default, 240
 * minutes (Matt 2026-11-19: "default 240 minutes"), as part of that pick. Opening the settings changes nothing: the form
 * first shows the row as read, and a row that holds Warn with no Overtime up to shows that field as to fix. The default
 * is never read as the row's value: the board and a run read only what the row holds, and refuse Warn without it.
 * The same pick sets Auto Schedule uses overtime to its default, Only when work would otherwise stay unassigned (Matt
 * 2026-12-10: "implement fix as recommended"), on a row with no choice, and only where the field shows (`runs`): no
 * value is saved that the planner did not see.
 */
export function withHours(form: Settings, hours: Settings['hours'], runs: boolean | undefined): Settings {
    if (hours !== POLICIES.warn) return { ...form, hours };
    return {
        ...form,
        hours,
        overtime: form.overtime === '' ? String(OVERTIME_DEFAULT) : form.overtime,
        overtimeUse: form.overtimeUse === null && runs === true ? OVERTIME_USE.lastResort : form.overtimeUse,
    };
}

/** The sections that hold a setting to fix. */
export function sectionsToFix(problems: Problems): SectionKey[] {
    return SECTIONS.filter((section) => FIELDS.some((field) => problems[field] !== undefined && FIELD_SECTION[field] === section));
}

/**
 * The sections the bar names beside Save. The narrow layout shows one section and no list with marks, so a setting to
 * fix in a section that is not shown would be out of sight: the bar then names every section to fix. None when the
 * list shows its marks (wide), or when the section shown holds all there is to fix: the bar then says to fix what is marked.
 */
export function sectionsToName(toFix: readonly SectionKey[], shown: SectionKey, layout: 'wide' | 'narrow'): SectionKey[] {
    return layout === 'narrow' && toFix.some((section) => section !== shown) ? [...toFix] : [];
}

/** Names as one list in the user's language: "Board and Planning window", "Board, Planning window and Rules". */
export function listText(names: readonly string[], locale: string): string {
    // Intl.ListFormat is ES2021; the packages compile against ES2020's library.
    const ListFormat = (Intl as unknown as { ListFormat: new (locale: string, options: { style: 'long'; type: 'conjunction' }) => { format: (items: string[]) => string } }).ListFormat;
    return new ListFormat(locale, { style: 'long', type: 'conjunction' }).format([...names]);
}

// ------------------------------------------------------------ what a save writes

/** A setting as its column takes it. */
function stored(settings: Settings, field: FieldKey): unknown {
    if (field === 'name') return settings.name.trim();
    if (field === 'timeZone') return settings.timeZone.trim();
    if (TYPED.indexOf(field) >= 0) return settings[field] === '' ? null : whole(settings[field] as string);
    return settings[field];
}

/** The columns a save writes: each setting that differs from the row as last read or saved, and no other. */
export function changesOf(saved: Settings, now: Settings): Record<string, unknown> {
    const changes: Record<string, unknown> = {};
    for (const field of FIELDS) {
        const next = stored(now, field);
        if (next !== stored(saved, field)) changes[COLUMNS[field]] = next;
    }
    return changes;
}

export const isDirty = (saved: Settings, now: Settings): boolean => Object.keys(changesOf(saved, now)).length > 0;

// ------------------------------------------------------------ a new scheduler

/**
 * A new scheduler's starting values: the one home of them. The create state shows them and writes them with the name
 * and the time zone in one create (brief "A scheduler is created in the settings control"); the Chrona MCP server's
 * setup recipe sends the same (services/chrona-mcp, scripts/bundle-recipes.mjs). Nothing reads them in place of a
 * value a row lacks: a scheduler made without them opens Scheduler settings with those fields to set (AGENTS.md 0.1).
 * The planning window is Matt's: it starts at the start of today with no days added (2026-11-24: "start today I change
 * my ruling") and is 7 days long (2026-11-17: "Longest window: 14 days, default 7"); Overtime up to his 240 minutes (2026-11-19); Travel doesn't fit, Auto Schedule
 * shortens and Minimize waiting time Timefold's defaults (brief S17, "S17c"); Auto Schedule uses overtime his default
 * (2026-12-10: "implement fix as recommended"), stored with Overtime up to as a pair though the rule starts at Don't
 * allow; Work that can wait Timefold's default (agent design, not ruled); the rest is agent design, not ruled.
 */
export const STARTING = {
    layout: LAYOUTS.timeline,
    colorBy: COLOR_BY.none,
    workingStart: 480,
    workingEnd: 1020,
    showWeekends: true,
    slotMinutes: 30,
    timeFormat: TIME_FORMATS.user,
    anchor: ANCHORS.today,
    offsetDays: 0,
    days: 7,
    skill: POLICIES.deny,
    hours: POLICIES.deny,
    availability: POLICIES.deny,
    overtime: OVERTIME_DEFAULT,
    overtimeUse: OVERTIME_USE.lastResort,
    travelFit: TRAVEL_FIT.warn,
    shortens: SHORTENS.time,
    waiting: false,
    canWait: CAN_WAIT.whereRoom,
} as const;

/** The product column and Chrona Scheduler's value in it: a scheduler made here is Chrona Scheduler's. */
export const PRODUCT_COLUMN = 'chr_product';
export const PRODUCT_SCHEDULER = 1;

/** How long the create may wait for Dataverse before the wait ends with a visible failure (AGENTS.md 0.2). */
export const CREATE_WAIT_MS = 30000;

/** A new scheduler's settings: the name and the time zone as typed and picked, every other setting its starting value. */
export function startingSettings(name: string, timeZone: string): Settings {
    return {
        ...STARTING,
        name,
        timeZone,
        offsetDays: String(STARTING.offsetDays),
        days: String(STARTING.days),
        overtime: String(STARTING.overtime),
    };
}

/** What the create checks: only the name and the time zone can be wrong; the starting values are valid by themselves. */
export function createProblems(name: string, timeZone: string, zones: readonly string[] | null): Problems {
    return problemsOf(startingSettings(name, timeZone), { colorFields: null, zones });
}

/** The one create of a new scheduler: every column of Scheduler settings, as a save stores it, and the product. */
export function createRow(name: string, timeZone: string): Record<string, unknown> {
    const settings = startingSettings(name, timeZone);
    const row: Record<string, unknown> = { [PRODUCT_COLUMN]: PRODUCT_SCHEDULER };
    for (const field of FIELDS) row[COLUMNS[field]] = stored(settings, field);
    return row;
}

export interface StartingRow {
    readonly key: string;
    /** The settings the row shows: every column a create writes is in one row (tests/settings-logic.test.mjs). */
    readonly fields: readonly FieldKey[];
    readonly term: string;
    readonly value: string;
}

export interface StartingGroup {
    readonly key: 'board' | 'planning' | 'rules' | 'plan';
    readonly title: string;
    readonly rows: readonly StartingRow[];
}

/** A starting value's words, by the same choices Scheduler settings offers; a value with no words is a defect, never shown blank. */
function wordOf<V>(value: V, choices: ReadonlyArray<readonly [V, string]>, field: string): string {
    for (const [one, text] of choices) if (one === value) return text;
    throw new Error('No words for the starting value of ' + field + '.');
}

/**
 * What the create state lists under Starting settings: every value the create writes but the name and the time zone,
 * in Scheduler settings' own terms and words, in four groups: Board, Planning window, Rules and Auto Schedule plan
 * (Matt 2026-11-24: "yes add the fourth group"). `hours` is the working hours as the page's clock writes them.
 */
export function startingSummary(words: SettingsWords, hours: string): StartingGroup[] {
    const policy = (value: number, field: string): string => wordOf<number>(value, [[POLICIES.off, words.polOff], [POLICIES.warn, words.polWarn], [POLICIES.deny, words.polDeny]], field);
    const minutes = (count: number): string => words.slotMinutes.replace('{count}', String(count));
    return [
        {
            key: 'board',
            rows: [
                { fields: ['layout'], key: 'layout', term: words.layout, value: wordOf<number>(STARTING.layout, [[LAYOUTS.timeline, words.layoutTimeline], [LAYOUTS.roster, words.layoutRoster], [LAYOUTS.topDown, words.layoutTopDown]], 'layout') },
                { fields: ['colorBy'], key: 'colorBy', term: words.colorBy, value: wordOf<number>(STARTING.colorBy, [[COLOR_BY.none, words.colorNone], [COLOR_BY.work, words.colorWork], [COLOR_BY.resource, words.colorResource]], 'colorBy') },
                { fields: ['workingStart', 'workingEnd'], key: 'workingHours', term: words.createHours, value: hours },
                { fields: ['slotMinutes'], key: 'slotMinutes', term: words.slot, value: minutes(STARTING.slotMinutes) },
                { fields: ['showWeekends'], key: 'showWeekends', term: words.weekends, value: wordOf<boolean>(STARTING.showWeekends, [[true, words.weekendsOn], [false, words.weekendsOff]], 'showWeekends') },
                { fields: ['timeFormat'], key: 'timeFormat', term: words.timeFormat, value: wordOf<number>(STARTING.timeFormat, [[TIME_FORMATS.user, words.timeFormatUser], [TIME_FORMATS.twelve, words.timeFormat12], [TIME_FORMATS.twentyFour, words.timeFormat24]], 'timeFormat') },
            ],
            title: words.secBoard,
        },
        {
            key: 'planning',
            rows: [
                { fields: ['anchor'], key: 'anchor', term: words.anchor, value: wordOf<number>(STARTING.anchor, [[ANCHORS.today, words.anchorToday], [ANCHORS.now, words.anchorNow]], 'anchor') },
                { fields: ['offsetDays'], key: 'offsetDays', term: words.offset, value: String(STARTING.offsetDays) },
                { fields: ['days'], key: 'days', term: words.days, value: String(STARTING.days) },
            ],
            title: words.secPlanning,
        },
        {
            key: 'rules',
            rows: [
                { fields: ['skill'], key: 'skill', term: words.polSkill, value: policy(STARTING.skill, 'skill') },
                { fields: ['hours'], key: 'hours', term: words.polHours, value: policy(STARTING.hours, 'hours') },
                { fields: ['availability'], key: 'availability', term: words.polAvailability, value: policy(STARTING.availability, 'availability') },
            ],
            title: words.secRules,
        },
        {
            key: 'plan',
            rows: [
                { fields: ['overtime'], key: 'overtime', term: words.overtime, value: minutes(STARTING.overtime) },
                { fields: ['overtimeUse'], key: 'overtimeUse', term: words.overtimeUse, value: wordOf<number>(STARTING.overtimeUse, [[OVERTIME_USE.lastResort, words.overtimeUseLastResort], [OVERTIME_USE.trades, words.overtimeUseTrades]], 'overtimeUse') },
                { fields: ['travelFit'], key: 'travelFit', term: words.travelFit, value: wordOf<number>(STARTING.travelFit, [[TRAVEL_FIT.warn, words.polWarn], [TRAVEL_FIT.deny, words.polDeny]], 'travelFit') },
                { fields: ['shortens'], key: 'shortens', term: words.shortens, value: wordOf<number>(STARTING.shortens, [[SHORTENS.time, words.shortensTime], [SHORTENS.distance, words.shortensDistance]], 'shortens') },
                { fields: ['waiting'], key: 'waiting', term: words.waiting, value: wordOf<boolean>(STARTING.waiting, [[true, words.switchOn], [false, words.polOff]], 'waiting') },
                { fields: ['canWait'], key: 'canWait', term: words.canWait, value: wordOf<number>(STARTING.canWait, [[CAN_WAIT.whereRoom, words.canWaitLeave], [CAN_WAIT.likeMustDo, words.canWaitPlan]], 'canWait') },
            ],
            title: words.secAutoConfig,
        },
    ];
}

/** The settings after a save: what was written is what the row holds (a name without the spaces around it). */
export function afterSave(now: Settings): Settings {
    return { ...now, name: now.name.trim(), timeZone: now.timeZone.trim() };
}

// ------------------------------------------------------------ the bar

export type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

export interface BarView {
    /** The status on the left: "", unsaved, saving, saved or the failure. */
    readonly status: 'none' | 'unsaved' | 'saving' | 'saved' | 'failed';
    /** Why Save is off, tied to it: a setting is to fix, with or without a change to save; "" otherwise. */
    readonly note: '' | 'fixToSave';
    readonly canSave: boolean;
    readonly canDiscard: boolean;
}

/** What the one bar shows: Save is on only with a change, no setting to fix and no save running; a setting to fix always says so. */
export function barOf(dirty: boolean, problems: Problems, save: SaveState): BarView {
    const toFix = Object.keys(problems).length > 0;
    if (save === 'saving') return { canDiscard: false, canSave: false, note: '', status: 'saving' };
    const status = save === 'failed' ? 'failed' : dirty ? 'unsaved' : save === 'saved' ? 'saved' : 'none';
    return { canDiscard: dirty, canSave: dirty && !toFix, note: toFix ? 'fixToSave' : '', status };
}

// ------------------------------------------------------------ the dialog's close

/** What the surface tells the dialog it is in: something is unsaved (the settings, or Chrona Data Wrangler's draft), and a save or an activation runs. */
export interface FrameState {
    readonly unsaved: boolean;
    readonly busy: boolean;
    /** Chrona Data Wrangler shows in place of the sections: the dialog's X then sits on its Back row. */
    readonly setup?: boolean;
}

/**
 * What the dialog's X and Escape do: nothing while a save or an activation runs (`wait`), the question before unsaved
 * changes are dropped (`ask`), and close otherwise.
 */
export function closeOf(state: FrameState): 'close' | 'ask' | 'wait' {
    if (state.busy) return 'wait';
    return state.unsaved ? 'ask' : 'close';
}

/** The first setting to fix, in the sections' and the fields' own order: where the bar's "fix to save" line goes. */
export function firstToFix(problems: Problems): { readonly field: FieldKey; readonly section: SectionKey } | undefined {
    for (const section of SECTIONS) {
        for (const field of FIELDS) {
            if (problems[field] !== undefined && FIELD_SECTION[field] === section) return { field, section };
        }
    }
    return undefined;
}

// ------------------------------------------------------------ working hours

/**
 * A time of day in the page's clock (the Time format the form holds, or the user's own): "08:00" or "8am"; the end of
 * the day "24:00" on a 24-hour clock and Midnight on a 12-hour one; past midnight "02:00 next day" in the language's own words.
 */
export function timeLabel(minutes: number, words: { readonly nextDay: string; readonly midnight: string }, clock: PageClock): string {
    if (minutes > DAY_MINUTES) {
        const rest = minutes - DAY_MINUTES;
        return words.nextDay.replace('{time}', clock.text(Math.floor(rest / 60), rest % 60));
    }
    if (minutes === DAY_MINUTES) return clock.format === '24' ? '24:00' : words.midnight;
    return clock.text(Math.floor(minutes / 60), minutes % 60);
}

/**
 * The working end's choices for a start: every quarter of an hour after it, up to 24 hours later. With no start
 * picked, every end the column takes. A choice that would contradict the start is left out.
 */
export function endTimes(start: number | null): number[] {
    const out: number[] = [];
    const first = start === null ? 15 : start + 15;
    const last = start === null ? END_LAST : Math.min(END_LAST, start + DAY_MINUTES);
    for (let minutes = first; minutes <= last; minutes += 15) out.push(minutes);
    return out;
}

/**
 * The working end a newly picked start moves, or null when the end still holds (Matt 2026-11-24: "consider goal
 * seeking to help the user"): an end at or before the new start goes to a quarter of an hour after it, and an end more
 * than 24 hours after it to 24 hours after it. The start's list offers every time whatever the end holds; the end's
 * list is every time after the start, each clock time once, the same day or the next. An end not picked is left so.
 */
export function movedWorkingEnd(start: number, end: number | null): number | null {
    if (end === null) return null;
    if (end <= start) return start + 15;
    if (end - start > DAY_MINUTES) return start + DAY_MINUTES;
    return null;
}

// ------------------------------------------------------------ the planning window

export interface LocalDay {
    readonly year: number;
    readonly month: number;
    readonly day: number;
}

export interface WindowDates {
    /** The first day planned. */
    readonly first: LocalDay;
    /** With Start of today: the last whole day planned. With Now: the day the window ends on. */
    readonly last: LocalDay;
    /** With Now: the clock time, in the scheduler's time zone, the window starts and ends at. */
    readonly time?: { readonly hour: number; readonly minute: number };
}

/** A moment's date and clock time in a time zone; undefined when this browser does not know the zone. */
export function localMoment(at: Date, zone: string): { day: LocalDay; hour: number; minute: number } | undefined {
    let parts: Intl.DateTimeFormatPart[];
    try {
        parts = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at);
    } catch {
        return undefined;
    }
    const part = (type: string): number => Number((parts.filter((one) => one.type === type)[0] || { value: 'NaN' }).value);
    const moment = { day: { year: part('year'), month: part('month'), day: part('day') }, hour: part('hour'), minute: part('minute') };
    return [moment.day.year, moment.day.month, moment.day.day, moment.hour, moment.minute].some((value) => !Number.isFinite(value)) ? undefined : moment;
}

/** A calendar day that many days later: by the calendar, never by 24-hour steps, so a day a daylight saving change makes 23 or 25 hours long counts as one. */
export function addDays(day: LocalDay, count: number): LocalDay {
    const moved = new Date(Date.UTC(day.year, day.month - 1, day.day + count));
    return { year: moved.getUTCFullYear(), month: moved.getUTCMonth() + 1, day: moved.getUTCDate() };
}

/**
 * The dates a run started at `at` plans, on the scheduler's clock (models.md section 7): from the start of today, or
 * from now, plus the offset, for the days ahead. The rule is the scheduler's; the run turns it into instants when it
 * starts. Undefined when the browser does not know the zone, or a setting is not one the rule takes: nothing is
 * worked out from another zone or another number.
 */
export function windowDates(anchor: number | null, offsetDays: string, days: string, at: Date, zone: string): WindowDates | undefined {
    if (!oneOf(anchor, ANCHORS) || !within(offsetDays, OFFSET_MIN, OFFSET_MAX) || !within(days, DAYS_MIN, DAYS_MAX) || zone.trim() === '') return undefined;
    const now = localMoment(at, zone);
    if (!now) return undefined;
    const first = addDays(now.day, Number(offsetDays));
    if (anchor === ANCHORS.today) return { first, last: addDays(first, Number(days) - 1) };
    return { first, last: addDays(first, Number(days)), time: { hour: now.hour, minute: now.minute } };
}

/** A day in the user's language, without the commas a locale puts in: "Thu 19 Nov 2026". */
export function dayText(day: LocalDay, locale: string): string {
    return new Intl.DateTimeFormat(locale, { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(Date.UTC(day.year, day.month - 1, day.day))).replace(/,/g, '');
}

/**
 * The line under the planning window's settings. With Now its time is in the page's clock.
 */
export function windowLine(settings: Settings, problems: Problems, at: Date, locale: string, words: SettingsWords, clock: PageClock): { text: string; known: boolean } {
    if (settings.timeZone.trim() === '') return { known: false, text: words.windowNoZone };
    if (problems.anchor || problems.offsetDays || problems.days) return { known: false, text: words.windowToFix };
    const dates = windowDates(settings.anchor, settings.offsetDays, settings.days, at, settings.timeZone);
    if (!dates) return { known: false, text: words.windowZoneUnknown.replace('{zone}', settings.timeZone) };
    const first = dayText(dates.first, locale);
    const last = dayText(dates.last, locale);
    if (!dates.time) return { known: true, text: words.windowToday.replace('{first}', first).replace('{last}', last) };
    const time = clock.text(dates.time.hour, dates.time.minute);
    return { known: true, text: words.windowNow.replace('{first}', first).replace('{last}', last).replace(/\{time\}/g, time) };
}

// ------------------------------------------------------------ the setup, for the Data section and Colour by

/** What chr_AdapterDescribe answers of a setup (part `setup`), as far as this surface reads it. */
export interface SetupAnswer {
    readonly state: 'none' | 'draft' | 'active' | 'needsRepair';
    readonly active?: { readonly mode?: string; readonly resourceTable?: string; readonly workTable?: string; readonly resources?: { readonly fields?: Record<string, unknown> }; readonly work?: { readonly fields?: Record<string, unknown> } } & Record<string, unknown>;
    readonly revision?: string;
    readonly activatedOn?: string;
    readonly draft?: { readonly config?: { readonly mode?: string; readonly resourceTable?: string; readonly workTable?: string } };
    readonly resourceTableName?: string;
    readonly workTableName?: string;
    readonly resourceRecordName?: string;
    readonly workRecordName?: string;
}

const STATES = ['none', 'draft', 'active', 'needsRepair'];

/** The answer as a setup; undefined when it is not one: an answer that can't be read is a failed read, not a scheduler with no setup. */
export function setupOf(value: unknown): SetupAnswer | undefined {
    const setup = (value as { setup?: unknown } | null | undefined)?.setup as SetupAnswer | undefined;
    if (!setup || typeof setup !== 'object' || STATES.indexOf(setup.state) < 0) return undefined;
    if ((setup.state === 'active' || setup.state === 'needsRepair') && (!setup.active || typeof setup.active !== 'object')) return undefined;
    return setup;
}

/** The tables whose Colour field the active setup sets: what the board can colour by. None with no active setup. */
export function colorFieldsOf(setup: SetupAnswer): string[] {
    const set = (side: { readonly fields?: Record<string, unknown> } | undefined): boolean => !!side && !!side.fields && side.fields.color !== undefined && side.fields.color !== null;
    const out: string[] = [];
    if (setup.active && set(setup.active.work)) out.push('work');
    if (setup.active && set(setup.active.resources)) out.push('resource');
    return out;
}

export function modeWord(mode: string | undefined, words: SettingsWords): string {
    if (mode === 'none') return words.modeNone;
    if (mode === 'fixedDate') return words.modeFixed;
    return mode === 'dateRange' ? words.modeRange : words.notPicked;
}

/** What the whole check counted of the active setup's records. */
export interface ReadyCounts {
    readonly resources: { readonly ready: number; readonly total: number; readonly notReady: number };
    /** `nobodyHolds`: the ready work items with a required skill no resource holds, as the whole check counts them (ReadyCount.nobodyHolds); absent when none. */
    readonly work: { readonly ready: number; readonly total: number; readonly notReady: number; readonly nobodyHolds?: number };
    /** Nothing of the setup is left to set or fix: the setup page's own condition for saying what the records say (wholeHealth). */
    readonly complete: boolean;
}

/** The records of both tables that are not ready, as the check counted them. */
export const notReadyOf = (counts: ReadyCounts): number => counts.resources.notReady + counts.work.notReady;
/**
 * The records that need attention, as the check counted them: the setup page's own count (attentionOf). The records not
 * ready, and the ready work items with a required skill no resource holds (Matt 2026-11-25: "ruling is yes").
 */
export const attentionOf = (counts: ReadyCounts): number => notReadyOf(counts) + (counts.work.nobodyHolds ?? 0);

export interface SetupTiles {
    /** The state alone, on the badge: it never names a date. */
    readonly status: string;
    /** Under the badge: since when the setup is active; "" when it is not, or the answer names no time. */
    readonly since: string;
    /** A further line under the status: a draft beside an active setup. */
    readonly statusNote: string;
    /** `attention`: active with records that are not ready. `active`: active, and the check found every record ready. `checking`: active, the records not counted (yet). */
    readonly tone: 'neutral' | 'checking' | 'active' | 'attention' | 'repair';
    /** The records that need attention, for the status; 0 when none, or not counted. */
    readonly attention: number;
    /** The records not ready, for the sentence under the counts; 0 when none, or not counted. */
    readonly notReady: number;
    readonly mode: string;
    readonly resources: string;
    readonly work: string;
    /** Whether the records can be counted: only an active setup with nothing to repair is read. */
    readonly counts: 'count' | 'waits' | 'repair';
}

/**
 * The Data section's tiles, from the setup alone. The mode and the tables are the active setup's; before one is
 * active, the draft's. A table is named with its own plural name where the answer carries it, else as the setup
 * stores it. `when` words the activation time.
 *
 * An active setup's status follows the whole check, as the setup page's own badge does (data-wrangler, badgesOf): with
 * records that are not ready it reads the setup page's "Active · 1 needs attention" (`attentionWords`, the setup
 * page's two texts) in the warning tone; it is green only when the check found every record ready; while the records
 * are not counted, or the count failed, it is a plain Active. `counts` is null until the check has answered.
 */
export function tilesOf(setup: SetupAnswer, words: SettingsWords, when: (instant: string) => string, counts: ReadyCounts | null = null, attentionWords: { readonly activeAttention: string; readonly activeAttentionOne: string } | null = null): SetupTiles {
    const live = setup.state === 'active' || setup.state === 'needsRepair';
    const config = live ? setup.active : setup.draft ? setup.draft.config : undefined;
    const checked = setup.state === 'active' && counts !== null && counts.complete ? counts : null;
    const attention = checked ? attentionOf(checked) : 0;
    if (attention > 0 && !attentionWords) throw new Error('The status of a setup with records that are not ready needs the setup page’s words.');
    const status =
        setup.state === 'none' ? words.stNone
        : setup.state === 'draft' ? words.stDraft
        : setup.state === 'needsRepair' ? words.stRepair
        : attention > 0 && attentionWords ? (attention === 1 ? attentionWords.activeAttentionOne : attentionWords.activeAttention).replace('{count}', String(attention))
        : words.stActive;
    return {
        attention,
        notReady: checked ? notReadyOf(checked) : 0,
        counts: setup.state === 'active' ? 'count' : setup.state === 'needsRepair' ? 'repair' : 'waits',
        mode: config && config.mode ? modeWord(config.mode, words) : words.notPicked,
        resources: (live && setup.resourceTableName) || (config && config.resourceTable) || words.notPicked,
        since: setup.state === 'active' && setup.activatedOn ? words.stSince.replace('{when}', when(setup.activatedOn)) : '',
        status,
        statusNote: live && setup.draft ? words.stDraftBeside : '',
        tone: setup.state === 'needsRepair' ? 'repair' : setup.state !== 'active' ? 'neutral' : !checked ? 'checking' : attention > 0 ? 'attention' : 'active',
        work: (live && setup.workTableName) || (config && config.workTable) || words.notPicked,
    };
}

/**
 * The whole check's counts of ready records, as chr_AdapterCheckDraft answers them; undefined for an answer that carries
 * none it can read. The counts are the records the setup's Which filters keep: the check reads and counts no other
 * (plugins/ChronaCore.Plugins/AdapterRecordPass.cs). `notReady` is the check's own count, never worked out here.
 */
export function countsOf(value: unknown): (ReadyCounts & { continuation: string }) | undefined {
    type Side = { ready?: unknown; total?: unknown; notReady?: unknown; nobodyHolds?: unknown };
    const answer = value as { counts?: { resources?: Side; work?: Side }; setupProblems?: unknown; continuation?: unknown } | null | undefined;
    // A count of work with a skill nobody holds that is no number is an answer the page can't read: undefined, never 0.
    const side = (count: Side | undefined): { ready: number; total: number; notReady: number; nobodyHolds?: number } | undefined =>
        count && typeof count.ready === 'number' && typeof count.total === 'number' && typeof count.notReady === 'number' && (count.nobodyHolds === undefined || typeof count.nobodyHolds === 'number')
            ? { notReady: count.notReady, ready: count.ready, total: count.total, ...(typeof count.nobodyHolds === 'number' ? { nobodyHolds: count.nobodyHolds } : {}) }
            : undefined;
    const resources = side(answer?.counts?.resources);
    const work = side(answer?.counts?.work);
    if (!answer || !resources || !work || !Array.isArray(answer.setupProblems) || (answer.continuation !== undefined && typeof answer.continuation !== 'string')) return undefined;
    return { complete: answer.setupProblems.length === 0, continuation: typeof answer.continuation === 'string' ? answer.continuation : '', resources, work };
}

/**
 * Whether this scheduler runs Auto Schedule, as the setup the page read on open says: an active setup in a mode that
 * plans with runs (Fixed date or Date range). A scheduler planned by hand, a draft, no setup and a setup that needs
 * repair run none: a run is refused for each (design.md, The run's start). Undefined while the setup is not read, or
 * could not be: then the rules' tooltips say only what a setting does for a drop by hand.
 */
export function runsAutoSchedule(setup: SetupAnswer | undefined): boolean | undefined {
    if (!setup) return undefined;
    return setup.state === 'active' && (setup.active?.mode === 'fixedDate' || setup.active?.mode === 'dateRange');
}

/**
 * A rule's tooltip (Matt 2026-11-19, "Yes, say it plainly"): what the setting does for a drop by hand, always; then what
 * Auto Schedule does under it, only for a scheduler that runs Auto Schedule. Each option is a line of its own in the
 * words; Auto Schedule's part is a paragraph of its own (ui-gate 2026-11-19, traced to AGENTS.md 12: copy short and
 * scannable). The tooltip keeps the line breaks (SchedulerSettings.tsx, labelOf).
 */
export function ruleInfo(manual: string, auto: string, runs: boolean | undefined): string {
    return runs === true ? manual + '\n\n' + auto : manual;
}

/** A day and a time of day in one line, the board's day-time form: the two with a space, no comma, in every language. */
export function dayAndTime(day: string, time: string): string {
    return day + ' ' + time;
}
