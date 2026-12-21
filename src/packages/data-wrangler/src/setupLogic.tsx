// The setup page's own rules, with no screen code: the one draft, the four steps, the footer and what a failed call is.
// The page holds no mapping logic (decision D1): what is set, wrong or ready comes from chr_AdapterDescribe,
// chr_AdapterSaveDraft and chr_AdapterCheckDraft. Tested in tests/setup-page.test.mjs.
export type StepKey = 'connect' | 'resources' | 'work' | 'review';
/** One state language for steps (setup-pages.md section 4); `unchecked` is a state no check has answered. */
export type StateKind = 'set' | 'fix' | 'attention' | 'done' | 'unchecked';
export type ReadState = 'idle' | 'loading' | 'done' | 'failed';
export type Config = { schemaVersion: number; resourceTable?: string; workTable?: string; mode?: string; [key: string]: unknown };
export type DraftDoc = { config: Config; baseRevision?: string };
export type ProblemParameter = { name: string; value: string };
export type Problem = { code: string; place: string; kind: string; sentence: string; parameters?: ProblemParameter[] };
/** What a planning mode supports, as chr_AdapterDescribe lists it. */
export type ModeInfo = { mode: string; travel?: boolean; availability?: boolean; skills?: boolean; preferences?: boolean; territories?: boolean; autoSchedule?: boolean; resourceFields?: FieldInfo[]; workFields?: FieldInfo[]; availabilitySource?: { starts: FieldInfo; ends: FieldInfo; deciderColumnTypes: string[] }; skillSource?: { part: FieldInfo; dateColumnTypes: string[] }; preference?: { lookup: FieldInfo; meanings: string[] }; territory?: TerritorySupport };
export type Setup = { schedulerName: string; timeZone?: string; state: string; active?: Config; revision?: string; activatedOn?: string; repair?: Problem[]; draft?: DraftDoc; draftRevision?: string; modes?: ModeInfo[] };
/** A table as chr_AdapterDescribe lists it (part `tables`). */
export type TableInfo = { logicalName: string; displayName: string; displayCollectionName: string; primaryNameColumn?: string; refused?: string; refusedCode?: string; hasLookupToResource?: boolean };
/** One line of a table list: a table that cannot be picked is disabled with its reason. */
export type TableOption = { value: string; label: string; sub: string; disabled: boolean; reason: string };
export type RecordRef = { id: string; name: string };
/** A table's records for Connect: the count, absent while it goes on, and the first five by name. */
export type TableRecords = { count?: number; first: RecordRef[] };
/** One read of a table list: every page of it, or the failure. `asked` is the resource table the work list was asked with. */
export type ListRead = { state: ReadState; tables: TableInfo[]; failure: Failure | null; asked: string };
/** The server's check of Connect: its problems, and the records of each picked table with the table they were read from. */
export type CheckRead = { state: ReadState; toSet: number; toFix: number; problems: Problem[]; resource: TableRecords | null; work: TableRecords | null; resourceOf: string; workOf: string; failure: Failure | null };
/** The words that name the resources and the work: the picked tables' own names, or "resource" and "work item" before they are picked. */
export type Names = { resource: string; resources: string; work: string; works: string; resourceTable: string; workTable: string; resourcesTab: string; workTab: string };
export type ActionResult = { ok: boolean; status?: number; outputs?: Record<string, unknown>; error?: { code?: string; message?: string } };
/** A failed call: the action's own fault with its sentence, missing access, or no answer. `table` is the table a fault names, by its logical name. */
export type Failure = { kind: 'fault' | 'denied' | 'down'; code: string; sentence: string; table?: string };
/** The page's draft beside what is saved and what is active. `draft` is null when an active setup has no draft. */
export type Model = { active: Config | null; activeRevision: string; activatedOn: string; repair: Problem[]; saved: Config | null; savedRevision: string; base: string; draft: Config | null; justSaved: boolean };
/** Connect as the server last answered it. */
export type ConnectState = { read: ReadState; kind: StateKind; sentence: string; failure: Failure | null };
export type BadgeModel = { key: string; text: string; color: 'informative' | 'danger' | 'warning' | 'success'; icon: '' | 'fix' | 'attention' | 'done' };
/** What the checks say of the setup on the page: whether nothing is left to set or fix, and the records not ready. Null while a check runs, after one failed, and before Connect is done. */
export type Health = { complete: boolean; attention: number };
/** `wait`: the status waits for an answer, and shows with the spinner. */
export type FooterStatus = { tone: 'plain' | 'bad'; text: string; id: string; wait?: boolean };
export type FooterModel = {
    status: FooterStatus | null;
    link: '' | 'discardChanges' | 'discardDraft' | 'goToIt';
    back: StepKey | null;
    save: { enabled: boolean; describedBy: string };
    primary: { kind: 'next' | 'activate'; text: string; enabled: boolean; describedBy: string; to: StepKey | null };
};
/**
 * Review's check as the footer reads it: where it stands, what it left to set and to fix with the first field to fix,
 * whether the server says the draft can be activated, the field a refused activation named while its problem is still there, and the setting the Needs repair bar names
 * while the active setup has no draft.
 */
export type ReviewFoot = { state: 'checking' | 'failed' | 'done'; toSet: number; toFix: number; label: string; canActivate: boolean; refused: string; repair?: string };

export const STEPS: StepKey[] = ['connect', 'resources', 'work', 'review'];
/** A plain toast leaves after 4 seconds; one with Undo stays until it is dismissed or the next change (setup-pages.md section 3). */
export const TOAST_MS = 4000;
/** The control's own width, in pixels, at or under which a table step's rail goes above its pane. */
export const STACK_WIDTH = 800;
/** The Availability section's own width at or under which the break's switch takes its own line above Break starts and Break ends. */
export const NARROW_WIDTH = 520;
/** The control's own width at or under which Review's lists go to one column. */
export const ONE_COLUMN_WIDTH = 640;
/** The layout for the control's own width; a width not measured yet (0) is the wide layout. */
export function layoutAt(width: number): { stacked: boolean; tight: boolean } {
    return { stacked: width > 0 && width <= STACK_WIDTH, tight: width > 0 && width <= ONE_COLUMN_WIDTH };
}
/** The control's own width under which the step tabs take Fluent's small size, so the four steps keep inside a narrow control. */
export const SMALL_TABS_WIDTH = 520;
/** The step tabs' size for the control's own width; a width not measured yet (0) is the medium size. */
export function tabSizeAt(width: number): 'small' | 'medium' {
    return width > 0 && width < SMALL_TABS_WIDTH ? 'small' : 'medium';
}
export const BLANK: Config = { schemaVersion: 1 };

/** A value as text with its keys in order, so two configurations compare by what they hold. */
export function canonical(value: unknown): string {
    if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
    if (value && typeof value === 'object') {
        const held = value as Record<string, unknown>;
        return '{' + Object.keys(held).filter((key) => held[key] !== undefined).sort().map((key) => JSON.stringify(key) + ':' + canonical(held[key])).join(',') + '}';
    }
    return JSON.stringify(value === undefined ? null : value);
}
export function sameConfig(a: Config | null, b: Config | null): boolean {
    return canonical(a) === canonical(b);
}
export function copyOf(config: Config): Config {
    return JSON.parse(JSON.stringify(config)) as Config;
}

/** The model the page starts from: the setup as chr_AdapterDescribe answers it. Nothing saved and nothing active is a first, blank draft. */
export function modelOf(setup: Setup): Model {
    const active = setup.active || null;
    const saved = setup.draft ? setup.draft.config : null;
    return {
        active: active,
        activeRevision: setup.revision || '',
        activatedOn: setup.activatedOn || '',
        repair: setup.repair || [],
        saved: saved,
        savedRevision: setup.draftRevision || '',
        base: (setup.draft && setup.draft.baseRevision) || '',
        draft: saved ? copyOf(saved) : active ? null : copyOf(BLANK),
        justSaved: false,
    };
}
/** What the page shows: the draft, or the active setup when there is no draft. */
export function configNow(model: Model): Config {
    return model.draft || model.active || BLANK;
}
/** Whether the draft differs from what is saved. */
export function isDirty(model: Model): boolean {
    return !sameConfig(model.draft, model.saved ? model.saved : model.active ? null : BLANK);
}
/** A change to the draft. The first edit of an active setup starts a draft; an unsaved draft that becomes the same as the active setup goes away. */
export function edited(model: Model, change: (config: Config) => void): Model {
    const starting = !model.draft && !!model.active;
    let draft: Config | null = copyOf(model.draft || model.active || BLANK);
    change(draft);
    if (model.active && !model.saved && sameConfig(draft, model.active)) draft = null;
    return Object.assign({}, model, { draft: draft, justSaved: false, base: starting ? model.activeRevision : model.base });
}
/** Discard changes: back to the saved draft, or to no draft beside an active setup, or to a blank first draft. */
export function withoutChanges(model: Model): Model {
    return Object.assign({}, model, { draft: model.saved ? copyOf(model.saved) : model.active ? null : copyOf(BLANK), justSaved: false });
}
/** Discard draft, offered only beside an active setup: no draft is left. */
export function withoutDraft(model: Model): Model {
    return Object.assign({}, model, { draft: model.active ? null : copyOf(BLANK), saved: null, savedRevision: '', justSaved: false });
}
/** The draft as the actions take it. */
export function draftDoc(model: Model): DraftDoc {
    const doc: DraftDoc = { config: configNow(model) };
    if (model.base) doc.baseRevision = model.base;
    return doc;
}

/** Both tables and the mode are picked: only then is there something to read (setup-pages.md section 3, Next). */
export function connectPicked(config: Config): boolean {
    return !!(config.resourceTable && config.workTable && config.mode);
}
// ------------------------------------------------------------ required messages after a touch

/**
 * What the builder has done on the page, in one place (Matt 2026-11-25: "yes show them only after touch"): the fields
 * they have touched, by page and field, and the pages on which they tried to go on. A required field that is simply
 * still empty shows no message and no error state until one of the two holds for it. A value that is wrong is never
 * held back by this (AGENTS.md section 0.2).
 */
export interface RevealState {
    readonly touched: Readonly<Record<string, true>>;
    readonly tried: Readonly<Record<string, true>>;
}
export const UNTOUCHED: RevealState = { touched: {}, tried: {} };
/** A field was touched: focused and left, its picker opened and closed, or emptied. The same state when it was already. */
export function touchedField(state: RevealState, page: string, key: string): RevealState {
    const name = page + '/' + key;
    if (!key || state.touched[name]) return state;
    return { touched: Object.assign({}, state.touched, { [name]: true as const }), tried: state.tried };
}
/** The builder tried to go on from these pages: every missing field on them shows its message from then on. */
export function triedPages(state: RevealState, pages: readonly string[]): RevealState {
    const fresh = pages.filter((page) => !state.tried[page]);
    if (fresh.length === 0) return state;
    const tried: Record<string, true> = Object.assign({}, state.tried);
    fresh.forEach((page) => (tried[page] = true));
    return { touched: state.touched, tried: tried };
}
/** Whether a missing field of a page shows its message: the page was tried, or the field touched. */
export function revealShows(state: RevealState, page: string, key: string): boolean {
    return state.tried[page] === true || state.touched[page + '/' + key] === true;
}
/** Connect's required picks that are still empty, in the order the page shows them. The work table is asked for once the resource table is picked. */
export function connectMissing(config: Config): string[] {
    const out: string[] = [];
    if (!config.resourceTable) out.push('resource-table');
    else if (!config.workTable) out.push('work-table');
    if (!config.mode) out.push('mode');
    return out;
}
/** Problems without the ones that only say a required value is missing (`toSet`), while their field is quiet. */
export function withoutMissing<T extends { kind: string }>(problems: T[], quiet: boolean): T[] {
    return quiet ? problems.filter((problem) => problem.kind !== 'toSet') : problems;
}

/** Connect is Done only after both sample reads succeed, and To fix after a failed read (setup-pages.md section 4). */
export function connectKind(picked: boolean, read: ReadState, toSet: number, toFix: number): StateKind {
    if (read === 'failed' || toFix > 0) return 'fix';
    return picked && read === 'done' && toSet === 0 ? 'done' : 'set';
}
export function stepState(step: StepKey, model: Model, connect: StateKind, tables: Record<Side, StateKind>): StateKind {
    if (step === 'connect') return connect;
    if (step === 'review') {
        if (!model.active || model.draft) return 'set';
        if (model.repair.length > 0) return 'fix';
        // The active setup with no draft is what the checks read: Done only when every step is, Needs attention when records have problems and nothing else is open.
        const all = [connect, tables.resources, tables.work];
        if (all.filter((kind) => kind !== 'done' && kind !== 'attention').length > 0) return 'unchecked';
        return all.indexOf('attention') >= 0 ? 'attention' : 'done';
    }
    return tables[step];
}
/**
 * A table step's state from its sections (setup-pages.md section 4): To fix when a setting is wrong, To set when a
 * required value is missing, then Needs attention or Done by its records. A state no check has answered is Not checked,
 * never Done. Before Connect is complete the step is To set. `which` is the state of the step's Which section (whichState).
 */
export function tableStepState(side: Side, mode: ModeInfo | null, connect: StateKind, check: FieldsCheck, which?: StateKind | '', availability?: StateKind | '', skills?: StateKind | '' | 'optional', preferences?: StateKind | '' | 'optional', territories?: StateKind | '' | 'optional'): StateKind {
    if (connect !== 'done') return 'set';
    const fields = fieldsState(check);
    // Availability is required with a mode that plans (setup-pages.md section 7.3): its state counts with the resources' step.
    const needs = side === 'resources' && !!mode && mode.availability === true;
    // A skills section is optional until it has a source (`optional`); then its state counts with the step.
    const skilled = !!mode && mode.skills === true && skills !== undefined && skills !== 'optional';
    // The preferences are optional until there is one (`optional`); then their state counts with the work's step. A preference leaves no record not ready.
    const preferred = side === 'work' && !!mode && mode.preferences === true && preferences !== undefined && preferences !== 'optional';
    // A territories section is optional until something is set in it (`optional`); then its state counts with the step.
    const placed = !!mode && mode.territories === true && territories !== undefined && territories !== 'optional';
    if (fields.kind === 'fix' || which === 'fix' || (needs && availability === 'fix') || (skilled && skills === 'fix') || (preferred && preferences === 'fix') || (placed && territories === 'fix')) return 'fix';
    if (fields.kind === 'set' || which === 'set' || (needs && availability === 'set') || (skilled && skills === 'set') || (preferred && preferences === 'set') || (placed && territories === 'set')) return 'set';
    // A Which section that is not Done yet, or was not checked, keeps the step from Done; so does Availability.
    if (which !== undefined && which !== 'done') return 'unchecked';
    if (needs && availability !== 'done' && availability !== 'attention') return 'unchecked';
    if (skilled && skills !== 'done' && skills !== 'attention') return 'unchecked';
    if (preferred && preferences !== 'done') return 'unchecked';
    if (placed && territories !== 'done' && territories !== 'attention') return 'unchecked';
    if (!fields.kind || fields.kind === 'unchecked') return 'unchecked';
    return fields.kind === 'attention' || (needs && availability === 'attention') || (skilled && skills === 'attention') || (placed && territories === 'attention') ? 'attention' : 'done';
}
/** What the two table steps' checks say of the setup on the page; null while it is not known. */
export function healthOf(connect: StateKind, resources: StateKind, work: StateKind, notReady: number): Health | null {
    const all = [connect, resources, work];
    if (all.indexOf('unchecked') >= 0) return null;
    return { complete: all.filter((kind) => kind !== 'done' && kind !== 'attention').length === 0, attention: notReady };
}
export function stateWord(kind: StateKind, w: Record<string, string>): string {
    return kind === 'fix' ? w.toFix : kind === 'attention' ? w.attention : kind === 'done' ? w.done : kind === 'unchecked' ? w.notChecked : w.toSet;
}
/** The four tabs' names: the picked tables' own plural names, once they are read. */
export function stepLabels(names: { resources: string; work: string }, w: Record<string, string>): Record<StepKey, string> {
    return { connect: w.connect, resources: names.resources || w.resources, work: names.work || w.work, review: w.review };
}

/** The heading's badges. A first draft reads Draft; an active setup Active or Needs repair, with Draft beside it while it is edited. */
export function badgesOf(model: Model, w: Record<string, string>, health: Health | null, beside?: Health | null): BadgeModel[] {
    const out: BadgeModel[] = [];
    const known = health && health.complete ? health : null;
    // One record has a form of its own ("1 needs attention"); the count stays the text's own.
    const count = (many: string, one: string, records: number): string => (records === 1 ? one : many).replace('{count}', String(records));
    if (model.active) {
        if (model.repair.length > 0) out.push({ key: 'repair', text: w.needsRepair, color: 'danger', icon: 'fix' });
        // The checks read what is on the page: the active setup only while it has no draft. Green shows only with no
        // exceptions, so an active setup that is not checked, or not complete, carries no tick.
        // Beside a draft the active setup has its own check (`beside`): the page's checks read the draft.
        else {
            const own = model.draft ? (beside && beside.complete ? beside : null) : known;
            if (!own) out.push({ key: 'active', text: w.active, color: 'informative', icon: '' });
            else if (own.attention > 0) out.push({ key: 'active-attention', text: count(w.activeAttention, w.activeAttentionOne, own.attention), color: 'warning', icon: 'attention' });
            else out.push({ key: 'active', text: w.active, color: 'success', icon: 'done' });
        }
    }
    if (model.draft) {
        // A first draft: Draft while it is unfinished or being checked, then what its records say. Beside an active setup it is a plain Draft.
        if (model.active || !known) out.push({ key: 'draft', text: w.draft, color: 'informative', icon: '' });
        else if (known.attention > 0) out.push({ key: 'attention', text: count(w.needAttention, w.needAttentionOne, known.attention), color: 'warning', icon: 'attention' });
        else out.push({ key: 'ready', text: w.readyToActivate, color: 'success', icon: 'done' });
    }
    return out;
}

/**
 * The footer: the status text on the left, then Back, Save draft and the primary action. Next on Connect is off until
 * Connect is Done, with the reason beside it. Save draft takes changes with no wrong value. `wrong` is the first field
 * whose typed value its control refuses, named by the step that holds it. On Review the primary is Activate: off with
 * its reason tied to it while the check runs, after a failed check, with no draft, and until nothing is left to set or
 * fix (setup-pages.md section 3); whether the draft can be activated is the server's answer (`review`). While a
 * section's check of the draft as it stands runs (`checking`), no answer says yet whether a value is wrong: the status
 * says it is checking, with the spinner, and Save draft is off until the answer comes. An older answer is never shown
 * as the current one (AGENTS.md section 0.1).
 */
export function footerOf(step: StepKey, model: Model, connect: ConnectState, picked: boolean, wrong: { label: string } | null, busy: boolean, labels: Record<StepKey, string>, w: Record<string, string>, review?: ReviewFoot | null, checking?: boolean, unchecked?: boolean): FooterModel {
    const fillIn = (text: string, key: string, value: string): string => text.replace('{' + key + '}', value);
    const dirty = isDirty(model);
    const at = STEPS.indexOf(step);
    const back = at > 0 ? STEPS[at - 1] : null;
    const next = at < STEPS.length - 1 ? STEPS[at + 1] : null;
    const onActivate = step === 'review';
    const notConnected = step === 'connect' && connect.kind !== 'done';
    let why = '';
    let whyBad = false;
    if (onActivate) {
        if (!picked) why = w.pickBoth;
        else if (!review || review.state === 'checking') why = w.rvChecking;
        else if (review.state === 'failed') why = w.rvCheckFailed;
        else if (review.refused) {
            why = fillIn(w.rvFixFirst, 'label', review.refused);
            whyBad = true;
        } else if (review.repair) {
            // Needs repair comes before "nothing to activate": the setting to fix is what the builder does next.
            why = fillIn(w.rvFixFirst, 'label', review.repair);
            whyBad = true;
        } else if (!model.draft) why = w.rvNothingToActivate;
        else if (review.toFix > 0) {
            why = review.label ? fillIn(w.rvFixFirst, 'label', review.label) : w.rvSetFirst;
            whyBad = !!review.label;
        } else if (review.toSet > 0) why = w.rvSetFirst;
        // Every record is read before the server says yes: until then the check goes on.
        else if (!review.canActivate) why = w.rvChecking;
    }
    let status: FooterStatus | null = null;
    let link: FooterModel['link'] = '';
    let saveWhy = '';
    // A value its control refuses comes first: nothing is saved until it is fixed, and on Connect it also holds Next.
    const fixFirst = dirty && !!wrong && !why;
    if (fixFirst && wrong) {
        status = { tone: 'bad', text: fillIn(w.fixToSave, 'label', wrong.label), id: 'save-why' };
        link = 'goToIt';
        saveWhy = 'save-why';
    } else if (dirty && checking && !why && !notConnected) {
        status = { tone: 'plain', text: w.rvChecking, id: 'save-why', wait: true };
        saveWhy = 'save-why';
    } else if (dirty && unchecked && !why && !notConnected) {
        // A section's check failed: whether a value is wrong is not known, so nothing is saved until it is checked again (its section has Try again).
        status = { tone: 'plain', text: w.rvCheckFailed, id: 'save-why' };
        saveWhy = 'save-why';
    } else if (notConnected) {
        // A read that failed comes first: until it is read again, nothing more can be picked or checked.
        const text = connect.read === 'failed' ? connect.sentence || w.tableUnread : !picked ? w.pickBoth : connect.read === 'done' ? connect.sentence : w.readingTables;
        status = { tone: 'plain', text: text, id: 'next-why' };
    } else if (why) {
        status = { tone: whyBad ? 'bad' : 'plain', text: why, id: 'act-why' };
        if (dirty && !wrong) link = 'discardChanges';
        if (dirty && wrong) saveWhy = 'act-why';
    } else if (dirty) {
        status = { tone: 'plain', text: onActivate ? w.rvIncludesUnsaved : w.unsaved, id: '' };
        link = 'discardChanges';
    } else if (model.justSaved && model.draft) {
        status = { tone: 'plain', text: w.draftSaved, id: '' };
        link = model.active ? 'discardDraft' : '';
    } else if (model.saved && model.draft) {
        status = { tone: 'plain', text: w.draftSavedUnused, id: '' };
        link = model.active ? 'discardDraft' : '';
    } else if (onActivate) status = { tone: 'plain', text: w.rvChecksAgain, id: '' };
    // Save draft waits for the check too where another status holds the line: that status says why.
    if (dirty && (checking || unchecked) && !saveWhy && status && status.id) saveWhy = status.id;
    return {
        status: status,
        link: link,
        back: back,
        save: { enabled: dirty && !wrong && !busy && !checking && !unchecked, describedBy: saveWhy },
        primary: onActivate
            ? { kind: 'activate', text: w.activate, enabled: !why && !busy, describedBy: why ? 'act-why' : '', to: null }
            : { kind: 'next', text: fillIn(w.next, 'step', next ? labels[next] : ''), enabled: !notConnected && !busy, describedBy: !notConnected ? '' : fixFirst ? 'save-why' : 'next-why', to: next },
    };
}

/**
 * What a failed call is. An action that refuses answers its fault as JSON in the error's message, and its code goes to
 * the console. The page words the faults it knows in the user's language: missing access (forbidden), which names the
 * table when the fault does; a read Dataverse failed (service_unavailable) on Connect; and the two schedulers the setup
 * refuses outright. Any other fault shows the server's own sentence. Anything that is no fault is missing access (the
 * runtime's not_permitted, or 403) or no answer, in the page's own words for what was asked. A failure is never read
 * as an empty answer (AGENTS.md section 0.1).
 */
export function failureOf(result: ActionResult | null, what: 'setup' | 'tables' | 'records' | 'save' | 'discard', w: Record<string, string>): Failure {
    const error = (result && result.error) || {};
    const code = error.code || (result && result.status ? String(result.status) : 'no_answer');
    try {
        const fault = JSON.parse(error.message || '') as { code?: unknown; message?: unknown; parameters?: ProblemParameter[] };
        if (fault && typeof fault.code === 'string' && typeof fault.message === 'string' && fault.message) {
            const onConnect = what === 'tables' || what === 'records';
            if (fault.code === 'forbidden') {
                const table = parameterOf(Array.isArray(fault.parameters) ? fault.parameters : undefined, 'table');
                const denied: Failure = { kind: 'denied', code: fault.code, sentence: what === 'setup' ? w.setupDenied : onConnect ? w.tablesDenied : w.writeDenied };
                if (table) denied.table = table;
                return denied;
            }
            if (fault.code === 'service_unavailable' && onConnect) return { kind: 'down', code: fault.code, sentence: w.tablesUnread };
            if (fault.code === 'unsupported_capability' && what === 'setup') return { kind: 'fault', code: fault.code, sentence: w.otherProduct };
            if (fault.code === 'prerequisite_missing' && what === 'setup') return { kind: 'fault', code: fault.code, sentence: w.noTimeZone };
            return { kind: 'fault', code: fault.code, sentence: fault.message };
        }
    } catch (e) {
        // Not an action's fault: the page's own sentence, below.
    }
    const denied = code === 'not_permitted' || code === '403';
    const sentence = denied
        ? what === 'setup' ? w.setupDenied : what === 'tables' || what === 'records' ? w.tablesDenied : w.writeDenied
        : what === 'setup' ? w.setupUnread : what === 'tables' || what === 'records' ? w.tablesUnread : what === 'save' ? w.draftUnsaved : w.draftUndiscarded;
    return { kind: denied ? 'denied' : 'down', code: code, sentence: sentence };
}
// ------------------------------------------------------------ Connect (setup-pages.md section 6)
export const PLACE_RESOURCE = '/resourceTable';
export const PLACE_WORK = '/workTable';
export const NO_LIST: ListRead = { state: 'idle', tables: [], failure: null, asked: '' };
/** Whether a section's check of the draft as it stands (`key`) is running: its last answer, if it holds one, is of an older draft. */
export function checkRuns(check: { state: ReadState; key: string }, key: string): boolean {
    return check.state === 'loading' && check.key === key;
}
/** Whether a section's check holds the answer for the draft as it stands: not one for another draft, and not the last answer kept on screen while the new one is waited for. */
export function checkAnswered(check: { state: ReadState; key: string }, key: string): boolean {
    return check.key === key && check.state === 'done';
}
/** Whether a section's check of the draft as it stands failed: no answer says whether a value is wrong, and its last answer is not one for this draft. */
export function checkFailed(check: { state: ReadState; key: string }, key: string): boolean {
    return check.state === 'failed' && check.key === key;
}
export const NO_CHECK: CheckRead = { state: 'idle', toSet: 0, toFix: 0, problems: [], resource: null, work: null, resourceOf: '', workOf: '', failure: null };

export function tableOf(tables: TableInfo[], name: string | undefined): TableInfo | null {
    const found = name ? tables.filter((table) => table.logicalName === name) : [];
    return found.length > 0 ? found[0] : null;
}
/** A table's name on the page: its display name, or its logical name when it has none in the user's language or is not in the list. */
export function tableLabel(table: TableInfo | null, name: string | undefined): string {
    return (table && table.displayName) || name || '';
}
/**
 * The words for the resources and the work (setup-pages.md section 2): the picked tables' display names, singular and
 * plural, in lower case inside a sentence except where the language keeps its nouns' capitals.
 */
export function namesOf(resource: TableInfo | null, work: TableInfo | null, keepCase: boolean, w: Record<string, string>): Names {
    const inSentence = (text: string): string => (keepCase ? text : text.toLowerCase());
    return {
        resource: resource && resource.displayName ? inSentence(resource.displayName) : w.resourceWord,
        resources: resource && resource.displayCollectionName ? inSentence(resource.displayCollectionName) : w.resourcesWord,
        work: work && work.displayName ? inSentence(work.displayName) : w.workWord,
        works: work && work.displayCollectionName ? inSentence(work.displayCollectionName) : w.worksWord,
        resourceTable: resource ? tableLabel(resource, resource.logicalName) : '',
        workTable: work ? tableLabel(work, work.logicalName) : '',
        resourcesTab: (resource && resource.displayCollectionName) || '',
        workTab: (work && work.displayCollectionName) || '',
    };
}
/** The value a problem or a fault names. */
export function parameterOf(parameters: ProblemParameter[] | undefined, name: string): string {
    const found = (parameters || []).filter((one) => one && one.name === name);
    return found.length > 0 && typeof found[0].value === 'string' ? found[0].value : '';
}
/**
 * The page's words for each code the server gives a Connect problem or a table refusal (AdapterSupport.cs): the key of
 * the sentence in the dictionary. Its placeholders take the problem's parameters of the same name.
 */
export const PROBLEM_WORDS: Record<string, string> = {
    resource_table_not_set: 'needResourceTable',
    work_table_not_set: 'needWorkTable',
    mode_not_set: 'needMode',
    longest_trip_unit_not_set: 'pickTripUnit',
    longest_trip_out_of_range: 'tripError',
    travel_time_adjustment_not_set: 'adjustmentError',
    travel_time_adjustment_out_of_range: 'adjustmentError',
    travel_time_adjustment_too_many_decimals: 'adjustmentDecimals',
    commute_start_not_set: 'commuteEmpty',
    commute_end_not_set: 'commuteEmpty',
    commute_minutes_out_of_range: 'commuteError',
    work_table_is_resource_table: 'workIsResource',
    work_table_no_lookup: 'noLookup',
    table_not_found: 'tableGone',
    table_not_supported: 'tableNotSupported',
    table_kind_unknown: 'tableKindUnknown',
};
/** Whether the page has its own words for a code. A code it does not know shows the server's sentence, and the page logs the code. */
export function codeKnown(code: string | undefined): boolean {
    return !!wordKey(code);
}
/** The key of a code's sentence in the dictionary: Connect's codes, then the fields' (FIELD_WORDS); empty for a code the page has no words for. */
export function wordKey(code: string | undefined): string {
    if (!code) return '';
    if (Object.prototype.hasOwnProperty.call(PROBLEM_WORDS, code)) return PROBLEM_WORDS[code];
    return Object.prototype.hasOwnProperty.call(FIELD_WORDS, code) ? FIELD_WORDS[code] : '';
}
/** A code's sentence in the user's language, with the values it names; empty when the page has no words for the code, or a value it names is missing. */
export function wordsFor(code: string | undefined, parameters: ProblemParameter[] | undefined, w: Record<string, string>): string {
    if (!code || !codeKnown(code)) return '';
    let missing = false;
    const text = w[wordKey(code)].replace(/\{(\w+)\}/g, (all, name: string) => {
        const value = parameterOf(parameters, name);
        if (!value) missing = true;
        return value;
    });
    return missing ? '' : text;
}
/** Why a table cannot be picked, in the user's language; empty when it can. */
export function refusalOf(table: TableInfo, w: Record<string, string>): string {
    if (!table.refused && !table.refusedCode) return '';
    return wordsFor(table.refusedCode, undefined, w) || table.refused || '';
}
/** The resource table's list, in the server's order: a refused table is disabled with its reason. */
export function resourceOptions(tables: TableInfo[], w: Record<string, string>): TableOption[] {
    return tables.map((table) => {
        const reason = refusalOf(table, w);
        return { value: table.logicalName, label: tableLabel(table, table.logicalName), sub: table.logicalName, disabled: !!reason, reason: reason };
    });
}
/**
 * The work table's list: tables with a lookup to the resource table first, each saying so; the others disabled with
 * the reason (no lookup, the resource table itself, a refused table). Whether a table has the lookup is the server's answer.
 */
export function workOptions(tables: TableInfo[], resourceTable: string, resourceLabel: string, w: Record<string, string>): TableOption[] {
    const options = tables.map((table) => {
        const label = tableLabel(table, table.logicalName);
        const refused = refusalOf(table, w);
        if (refused) return { value: table.logicalName, label: label, sub: table.logicalName, disabled: true, reason: refused };
        if (table.logicalName === resourceTable) return { value: table.logicalName, label: label, sub: table.logicalName, disabled: true, reason: w.isResourceTable };
        if (table.hasLookupToResource === true) return { value: table.logicalName, label: label, sub: w.hasLookup.replace('{resource}', resourceLabel), disabled: false, reason: '' };
        return { value: table.logicalName, label: label, sub: table.logicalName, disabled: true, reason: w.noLookup.replace('{resource}', resourceLabel) };
    });
    return options.filter((option) => !option.disabled).concat(options.filter((option) => option.disabled));
}
/** Whether the work table can stay beside a resource table: it is in the list read for that table, can be picked and has the lookup. */
export function workFits(tables: TableInfo[], workTable: string, resourceTable: string): boolean {
    const table = tableOf(tables, workTable);
    return !!table && !table.refused && table.logicalName !== resourceTable && table.hasLookupToResource === true;
}
/** The options a typed filter leaves: those whose name or second line holds the text. */
export function filterOptions(options: TableOption[], typed: string): TableOption[] {
    const needle = typed.trim().toLowerCase();
    return needle ? options.filter((option) => (option.label + ' ' + option.sub).toLowerCase().indexOf(needle) >= 0) : options;
}
export function setField(config: Config, side: 'resources' | 'work', key: string, column: string | undefined): void {
    const holder = (config[side] || {}) as Record<string, unknown>;
    const fields = (holder.fields || {}) as Record<string, unknown>;
    if (column) fields[key] = { path: { steps: [], column: column } };
    else delete fields[key];
    if (Object.keys(fields).length > 0) holder.fields = fields;
    else delete holder.fields;
    if (Object.keys(holder).length > 0) config[side] = holder;
    else delete config[side];
}
/** Picking the resource table sets Name to the table's primary name column. */
export function pickResource(config: Config, table: TableInfo): void {
    if (config.resourceTable === table.logicalName) return;
    config.resourceTable = table.logicalName;
    setField(config, 'resources', 'name', table.primaryNameColumn);
}
/** Picking the work table sets Label to the table's primary name column. */
export function pickWork(config: Config, table: TableInfo): void {
    if (config.workTable === table.logicalName) return;
    config.workTable = table.logicalName;
    setField(config, 'work', 'label', table.primaryNameColumn);
}
/** A work table that no longer fits the resource table is cleared, with the Label it set. */
export function clearWork(config: Config): void {
    delete config.workTable;
    setField(config, 'work', 'label', undefined);
}
// The planning mode and travel. Connect has two typed fields, both under Plan travel. Travel time adjustment takes
// digits and the language's decimal mark, a number from 1.00 to 3.00 with at most two decimals, and is required while
// travel is on; switching travel on starts it at 1.00 (ADJUSTMENT_START). Longest trip takes digits only, a whole number from 5 minutes to 10 hours. The server checks the same
// ranges (AdapterConnect.SettingProblems).
export type Travel = { on?: boolean; longestTrip?: { amount?: number; unit?: string }; travelTimeAdjustment?: { multiplier?: number }; commuteStartMinutes?: number; commuteEndMinutes?: number };
export const MODES = ['none', 'fixedDate', 'dateRange'];
export const PLACE_MODE = '/mode';
export const PLACE_TRIP = '/travel/longestTrip';
export const PLACE_ADJUSTMENT = '/travel/travelTimeAdjustment/multiplier';
export const ADJUSTMENT_MIN = 1;
export const ADJUSTMENT_MAX = 3;
/** The most decimals the field takes, and the server stores. */
export const ADJUSTMENT_DECIMALS = 2;
/**
 * The number the field starts with when the builder switches Plan travel on and the setup holds none: trips as the
 * roads allow (Matt 2026-11-23: "can we default to 1"; the ruling AGENTS.md section 0.1 asks for, for this field). The
 * page alone writes it, into the draft, where the builder sees it and can change or clear it. The server fills nothing in.
 */
export const ADJUSTMENT_START = 1;
export const TRIP_MIN_MINUTES = 5;
export const TRIP_MAX_MINUTES = 600;
/** The most digits the field takes: enough for 600 minutes, and a number the draft can always hold. */
export const TRIP_DIGITS = 4;
/**
 * The two commute allowances, one each for every resource of the scheduler (Matt 2026-11-23: "We need 2 settings"; "I
 * think on resource level requires to much data entry and can be a source of confusion"): whole minutes from 0 to 240 of
 * the day's first drive and of the drive home that are no working time; 0 counts that drive in full. Shown and required
 * while Plan travel is on; switching Plan travel on starts each at 30 when the setup holds none (COMMUTE_START; Matt
 * 2026-11-23: "an aallowance of 30 mins in place of commute"). The server checks the same (AdapterConnect.SettingProblems).
 */
export const COMMUTE_PARTS = ['commuteStartMinutes', 'commuteEndMinutes'];
export const PLACE_COMMUTE_START = '/travel/commuteStartMinutes';
export const PLACE_COMMUTE_END = '/travel/commuteEndMinutes';
export const COMMUTE_MAX_MINUTES = 240;
export const COMMUTE_START = 30;
/** The most digits a commute field takes: enough for 240 minutes. */
export const COMMUTE_DIGITS = 3;

/** The modes offered, in the page's order: only those the setup lists. */
export function modesOffered(modes: ModeInfo[]): string[] {
    return MODES.filter((mode) => modes.filter((one) => one.mode === mode).length > 0);
}
/** Whether a mode plans travel, as the setup says. */
export function plansTravel(modes: ModeInfo[], mode: string | undefined): boolean {
    return modes.filter((one) => one.mode === mode && one.travel === true).length > 0;
}
export function travelOf(config: Config): Travel {
    return JSON.parse(JSON.stringify(config.travel || {})) as Travel;
}
export function putTravel(config: Config, travel: Travel): void {
    if (travel.longestTrip && Object.keys(travel.longestTrip).length === 0) delete travel.longestTrip;
    if (travel.travelTimeAdjustment && Object.keys(travel.travelTimeAdjustment).length === 0) delete travel.travelTimeAdjustment;
    for (const part of COMMUTE_PARTS) if ((travel as Record<string, unknown>)[part] === undefined) delete (travel as Record<string, unknown>)[part];
    if (Object.keys(travel).length > 0) config.travel = travel;
    else delete config.travel;
}
/** Travel is on when the setup says on: the switch alone. Chrona works travel out with its own sources. */
export function travelOn(config: Config): boolean {
    return ((config.travel || {}) as Travel).on === true;
}
/** Travel time adjustment and Longest trip show under a mode that plans travel, while travel is on. */
export function tripShown(config: Config, modes: ModeInfo[]): boolean {
    return plansTravel(modes, config.mode) && travelOn(config);
}
/** The decimal mark numbers are written with in a locale: the one mark the Travel time adjustment field takes. */
export function decimalMark(locale: string): string {
    const part = new Intl.NumberFormat(locale).formatToParts(1.5).filter((one) => one.type === 'decimal')[0];
    return part ? part.value : '.';
}
/** The stored factor; null when the setup holds none. A value that is no number is the server's to refuse. */
export function adjustmentOf(config: Config): number | null {
    const held = ((config.travel || {}) as Travel).travelTimeAdjustment;
    return held && typeof held.multiplier === 'number' ? held.multiplier : null;
}
/** A factor as the field and a changed setting write it: two decimals with the locale's mark (1.5 is "1.50"); a number with more decimals as it is, so what is wrong shows. */
export function adjustmentText(value: number | null, mark: string): string {
    if (value === null) return '';
    return (Number(value.toFixed(ADJUSTMENT_DECIMALS)) === value ? value.toFixed(ADJUSTMENT_DECIMALS) : String(value)).replace('.', mark);
}
/**
 * What the field takes of a typed or pasted text: one digit, then the locale's decimal mark and up to two digits.
 * Any other character is refused. A second digit before the mark, a second mark or a third decimal leaves the field as
 * it was: no number from 1.00 to 3.00 is written that way. `refused` is the key of the sentence that says what the box
 * takes; empty when all of the text was taken.
 */
export function typedAdjustment(text: string, before: string, mark: string): { text: string; refused: '' | 'adjustmentError' | 'adjustmentDecimals' } {
    const kept = text.split('').filter((one) => /\d/.test(one) || one === mark).join('');
    const digits = kept.split(mark);
    const fits = digits.length <= 2 && digits[0].length <= 1 && (digits.length === 1 || (digits[0].length === 1 && digits[1].length <= ADJUSTMENT_DECIMALS));
    if (!fits) return { text: before, refused: digits.length === 2 && digits[0].length === 1 && digits[1].length > ADJUSTMENT_DECIMALS ? 'adjustmentDecimals' : 'adjustmentError' };
    return { text: kept, refused: kept !== text ? 'adjustmentError' : '' };
}
/** The number a typed text says; null while nothing is typed. "1," is 1. */
export function adjustmentValue(text: string, mark: string): number | null {
    return text ? Number(text.replace(mark, '.')) : null;
}
/**
 * What is wrong with the factor while travel is on: 'empty' with none set, 'range' outside 1.00 to 3.00, 'decimals'
 * with more than two; '' when it can be saved. Nothing is read in place of a missing number: the field starts at 1.00
 * only when the builder switches Plan travel on (setTravel), and cleared it is empty and required.
 */
export function adjustmentWrong(config: Config): '' | 'empty' | 'range' | 'decimals' {
    const value = adjustmentOf(config);
    if (value === null) return 'empty';
    if (value < ADJUSTMENT_MIN || value > ADJUSTMENT_MAX) return 'range';
    return Number(value.toFixed(ADJUSTMENT_DECIMALS)) === value ? '' : 'decimals';
}
/** The sentence of what is wrong, next to the field; empty when nothing is. */
export function adjustmentError(config: Config, w: Record<string, string>): string {
    const wrong = adjustmentWrong(config);
    return wrong === 'decimals' ? w.adjustmentDecimals : wrong ? w.adjustmentError : '';
}
/** The trip the field's worked example lengthens, in minutes. */
export const EXAMPLE_TRIP_MINUTES = 20;
/**
 * A whole time lengthened by a factor, rounded half up to a whole: the rule the solver and the board lengthen a road
 * time by (packages/chrona-contracts, cases/travel/adjustment/adjusted-seconds.json), worked out in exact decimals,
 * never in binary floating point. The factor's decimal is the shortest that reads back as the number (`String`): 1.13
 * times 50 is 56.5 and goes up to 57. A time that is no whole number from zero up, or a factor that is no plain decimal
 * above zero, is refused.
 */
export function adjustedWhole(time: number, factor: number): number {
    const text = String(factor);
    if (!Number.isInteger(time) || time < 0 || !isFinite(factor) || factor <= 0 || !/^\d+(\.\d+)?$/.test(text)) throw new Error('A time is a whole number from zero up, and its factor a plain decimal above zero.');
    const parts = text.split('.');
    const fraction = parts[1] || '';
    const scale = Math.pow(10, fraction.length);
    const product = time * Number(parts[0] + fraction);
    if (!Number.isSafeInteger(product)) throw new Error('A time this long is not worked out.');
    const down = Math.floor(product / scale);
    return down + ((product - down * scale) * 2 >= scale ? 1 : 0);
}
/** The worked example under the field: a 20 minute trip with the factor in it. Only for a factor that can be saved; empty otherwise. */
export function adjustmentExample(config: Config, w: Record<string, string>): string {
    const value = adjustmentOf(config);
    if (value === null || adjustmentWrong(config)) return '';
    return w.adjustmentExample.replace('{trip}', String(EXAMPLE_TRIP_MINUTES)).replace('{planned}', String(adjustedWhole(EXAMPLE_TRIP_MINUTES, value)));
}
/** The field's hint: the range, then the example for the number in the box while it can be saved. One line, always there. */
export function adjustmentHintText(config: Config, w: Record<string, string>): string {
    const example = adjustmentExample(config, w);
    return example ? w.adjustmentHint + ' ' + example : w.adjustmentHint;
}
export function setAdjustment(config: Config, value: number | null): void {
    const travel = travelOf(config);
    if (value === null) delete travel.travelTimeAdjustment;
    else travel.travelTimeAdjustment = { multiplier: value };
    putTravel(config, travel);
}
/** A number the field refuses does not stay in the draft once the field is gone. */
export function dropWrongAdjustment(config: Config): void {
    const wrong = adjustmentWrong(config);
    if (wrong === 'range' || wrong === 'decimals') setAdjustment(config, null);
}
/** The typed number as the field shows it; empty for no limit. */
export function tripText(config: Config): string {
    const trip = ((config.travel || {}) as Travel).longestTrip;
    return trip && typeof trip.amount === 'number' ? String(trip.amount) : '';
}
/** The unit: Minutes at first. A trip saved elsewhere with a number and no unit has none, and the server says to pick one. */
export function tripUnit(config: Config): string {
    const trip = ((config.travel || {}) as Travel).longestTrip;
    if (trip && trip.unit) return trip.unit;
    return trip && typeof trip.amount === 'number' ? '' : 'minutes';
}
/** What the field takes of a typed or pasted text: its digits. Anything else is refused, and so is a fifth digit, which leaves the field as it was. */
export function typedTrip(text: string, before: string): { digits: string; refused: boolean } {
    const digits = text.replace(/\D/g, '');
    if (digits.length > TRIP_DIGITS) return { digits: before, refused: true };
    return { digits: digits, refused: digits !== text };
}
/** Whether the typed number is outside 5 minutes to 10 hours: the field refuses it, and the draft is not saved with it. */
export function tripWrong(config: Config): boolean {
    const trip = ((config.travel || {}) as Travel).longestTrip;
    if (!trip || typeof trip.amount !== 'number') return false;
    const minutes = trip.amount * (trip.unit === 'hours' ? 60 : 1);
    return minutes < TRIP_MIN_MINUTES || minutes > TRIP_MAX_MINUTES;
}
export function setTrip(config: Config, digits: string): void {
    const travel = travelOf(config);
    const unit = (travel.longestTrip && travel.longestTrip.unit) || 'minutes';
    if (digits) travel.longestTrip = { amount: Number(digits), unit: unit };
    // Empty is no limit. Hours stays picked; Minutes is where the field starts, so nothing is kept for it.
    else if (unit === 'hours') travel.longestTrip = { unit: unit };
    else delete travel.longestTrip;
    putTravel(config, travel);
}
export function setTripUnit(config: Config, unit: string): void {
    const travel = travelOf(config);
    const amount = travel.longestTrip ? travel.longestTrip.amount : undefined;
    if (typeof amount === 'number') travel.longestTrip = { amount: amount, unit: unit };
    else if (unit === 'hours') travel.longestTrip = { unit: unit };
    else delete travel.longestTrip;
    putTravel(config, travel);
}
/** A number the field refuses does not stay in the draft once the field is gone. */
export function dropWrongTrip(config: Config): void {
    if (tripWrong(config)) setTrip(config, '');
}
/** A commute allowance as the setup stores it; null with none. */
export function commuteOf(config: Config, part: string): number | null {
    const held = ((config.travel || {}) as Record<string, unknown>)[part];
    return typeof held === 'number' ? held : null;
}
/** A commute allowance as its box shows it; empty with none. */
export function commuteText(config: Config, part: string): string {
    const held = commuteOf(config, part);
    return held === null ? '' : String(held);
}
/** What a commute box takes of a typed or pasted text: its digits. Anything else is refused, and so is a fourth digit, which leaves the box as it was. */
export function typedCommute(text: string, before: string): { digits: string; refused: boolean } {
    const digits = text.replace(/\D/g, '');
    if (digits.length > COMMUTE_DIGITS) return { digits: before, refused: true };
    return { digits: digits, refused: digits !== text };
}
/** What is wrong with a commute allowance while travel is on: 'empty' with none, 'range' outside whole minutes 0 to 240; '' when it can be saved. Nothing is read in place of a missing number. */
export function commuteWrong(config: Config, part: string): '' | 'empty' | 'range' {
    const held = commuteOf(config, part);
    if (held === null) return 'empty';
    return held < 0 || held > COMMUTE_MAX_MINUTES || Math.floor(held) !== held ? 'range' : '';
}
/** The sentence of what is wrong, next to the field; empty when nothing is. */
export function commuteError(config: Config, part: string, w: Record<string, string>): string {
    const wrong = commuteWrong(config, part);
    return wrong === 'empty' ? w.commuteEmpty : wrong ? w.commuteError : '';
}
/**
 * The hint under a commute box: its range, and what the number held does, as Travel time adjustment's hint works its
 * example out: at 0 the whole trip is working time; above it, a trip 15 minutes longer than the allowance uses 15 minutes
 * of working time. The range alone while the number can't be saved (its error shows instead).
 */
export function commuteHintText(config: Config, part: string, w: Record<string, string>): string {
    const held = commuteOf(config, part);
    if (held === null || commuteWrong(config, part)) return w.commuteHint;
    const example = held === 0 ? w.commuteZeroExample : (part === COMMUTE_PARTS[1] ? w.commuteEndExample : w.commuteStartExample).replace('{minutes}', String(held)).replace('{trip}', String(held + 15));
    return w.commuteHint + ' ' + example;
}
/** A commute allowance from its box: whole minutes; cleared, the setup holds none and the box says one is needed. */
export function setCommute(config: Config, part: string, digits: string): void {
    if (COMMUTE_PARTS.indexOf(part) < 0) return;
    const travel = travelOf(config) as Record<string, unknown>;
    if (digits) travel[part] = Number(digits);
    else delete travel[part];
    putTravel(config, travel as Travel);
}
/** A number a commute box refuses does not stay in the draft once the field is gone. */
export function dropWrongCommute(config: Config): void {
    for (const part of COMMUTE_PARTS) if (commuteWrong(config, part) === 'range') setCommute(config, part, '');
}
/**
 * Overhead on arrival as a new setup suggests it: A fixed value, 5 minutes (Matt 2026-11-25: "suggest 5 min overhead").
 * The builder changes it or sets it to Not used like any other value. The MCP recipe names the same (services/chrona-mcp,
 * recipes/dataWranglerSetup.ts, OVERHEAD_SUGGESTED_MINUTES).
 */
export const OVERHEAD_START_MINUTES = 5;
/**
 * The switch. Turning it on starts Travel time adjustment at 1.00 (ADJUSTMENT_START) and each commute allowance at 30
 * minutes (COMMUTE_START) when the setup holds none; a number the setup holds is kept. Turning it off hides them and Longest trip.
 * The first time it is turned on in a setup (the setup has never said travel on or off) in Date range, the mode that
 * has the field, Overhead on arrival starts at its suggestion when the setup holds none. A setup or draft that has
 * stated travel before keeps what it has: Not used is no value, so only a new setup can be told from one set to Not used.
 */
export function setTravel(config: Config, on: boolean): void {
    const travel = travelOf(config);
    const first = travel.on === undefined;
    if (on && first && config.mode === 'dateRange' && !valueOf(config, 'work', 'overhead')) {
        setFixed(config, 'work', 'overhead', { type: 'duration', unit: 'minutes', value: OVERHEAD_START_MINUTES } as FixedDoc);
    }
    travel.on = on;
    if (on && (!travel.travelTimeAdjustment || travel.travelTimeAdjustment.multiplier === undefined)) travel.travelTimeAdjustment = { multiplier: ADJUSTMENT_START };
    if (on) for (const part of COMMUTE_PARTS) if (typeof (travel as Record<string, unknown>)[part] !== 'number') (travel as Record<string, unknown>)[part] = COMMUTE_START;
    putTravel(config, travel);
    if (!on) {
        dropWrongAdjustment(config);
        dropWrongTrip(config);
        dropWrongCommute(config);
    }
}
/**
 * Picking the mode. A mode that plans travel starts with Plan travel off: the switch is the builder's choice, and a new
 * setup is not invalid before the builder acts. A mode change keeps the builder's choice.
 * Overhead on arrival shows in Date range with travel on. A setup that turned travel on in another mode and now becomes
 * Date range meets the field for the first time: it starts at its suggestion when the setup holds none (setTravel,
 * above, covers the switch in Date range). A setup that was Date range before, left it with Not used and comes back
 * is suggested the value again: Not used is no value, so the two can't be told apart.
 */
export function setMode(config: Config, mode: string, modes: ModeInfo[]): void {
    const appears = mode === 'dateRange' && config.mode !== 'dateRange' && travelOn(config);
    config.mode = mode;
    if (appears && !valueOf(config, 'work', 'overhead')) {
        setFixed(config, 'work', 'overhead', { type: 'duration', unit: 'minutes', value: OVERHEAD_START_MINUTES } as FixedDoc);
    }
    if (!plansTravel(modes, mode)) {
        dropWrongAdjustment(config);
        dropWrongTrip(config);
        dropWrongCommute(config);
    }
}

/** The problems the check found at one setting, or under it. */
export function problemsAt(problems: Problem[], place: string): Problem[] {
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** A problem in the user's language, worded from its code and parameters; the server's sentence only for a code the page does not know. */
export function problemText(problem: Problem, w: Record<string, string>): string {
    return wordsFor(problem.code, problem.parameters, w) || problem.sentence;
}
/**
 * The check's answer as the page reads it, for the two tables it was asked about; null when the answer lacks what the
 * page draws. An answer without its counts, its problems, or the records of a picked table that nothing is wrong with
 * is not read as a pass (AGENTS.md section 0.1). `continuation` is set while a count goes on.
 */
export function checkOf(value: Record<string, unknown>, resource: string, work: string): { check: CheckRead; continuation: string } | null {
    const status = (value.status || {}) as { toSet?: unknown; toFix?: unknown };
    const found = value.setupProblems;
    const records = (value.records || {}) as { resource?: TableRecords; work?: TableRecords };
    const next = value.continuation;
    if (typeof status.toSet !== 'number' || typeof status.toFix !== 'number' || !Array.isArray(found)) return null;
    if (next !== undefined && (typeof next !== 'string' || !next)) return null;
    const problems = found as Problem[];
    for (let i = 0; i < problems.length; i++) {
        const one = problems[i];
        if (!one || typeof one.code !== 'string' || typeof one.place !== 'string' || typeof one.sentence !== 'string') return null;
    }
    if (status.toSet + status.toFix !== problems.length) return null;
    const readable = (one: TableRecords | undefined): boolean => {
        if (!one || !Array.isArray(one.first)) return false;
        // A count is there, or it goes on with the continuation.
        return typeof one.count === 'number' || (one.count === undefined && !!next);
    };
    if ((records.resource !== undefined && !readable(records.resource)) || (records.work !== undefined && !readable(records.work))) return null;
    if (resource && !records.resource && problemsAt(problems, PLACE_RESOURCE).length === 0) return null;
    if (work && !records.work && problemsAt(problems, PLACE_WORK).length === 0) return null;
    return {
        check: { state: 'done', toSet: status.toSet, toFix: status.toFix, problems: problems, resource: (resource && records.resource) || null, work: (work && records.work) || null, resourceOf: resource, workOf: work, failure: null },
        continuation: typeof next === 'string' ? next : '',
    };
}
/** The line over a table's records: the count when the server has it, and that the first five show. */
export function recordsLine(records: TableRecords, w: Record<string, string>): string {
    const shown = records.first.length;
    const first = w.showingFirst.replace('{count}', String(shown));
    if (typeof records.count !== 'number') return w.countingRecords + (shown > 0 ? ' ' + first : '');
    if (records.count === 0) return w.recordsNone;
    const count = records.count === 1 ? w.recordsOne : w.recordsCount.replace('{count}', String(records.count));
    return records.count > shown ? count + ' ' + first : count;
}
/** A failed read of a table's records, where it shows: missing access and no answer name the table. */
export function recordsFailText(failure: Failure, table: string, w: Record<string, string>): string {
    if (failure.kind === 'denied') return w.recordsDenied.replace('{table}', table);
    if (failure.kind === 'down') return w.recordsUnread.replace('{table}', table);
    return failure.sentence;
}
/**
 * The access sentence of a failed read that was refused, for the footer: it names the table the fault names, by the
 * table's own name; a refused list read has the list's sentence. Empty when the read was not refused.
 */
export function deniedText(failure: Failure | null, resourceTable: string, workTable: string, names: Names, w: Record<string, string>): string {
    if (!failure || failure.kind !== 'denied') return '';
    if (!failure.table) return failure.sentence;
    const label = failure.table === workTable ? names.workTable : failure.table === resourceTable ? names.resourceTable : '';
    return w.recordsDenied.replace('{table}', label || failure.table);
}
/** Under the other table, when the check stopped at one table: its records were not read, and the line says where the check stopped. */
export function notReadText(stoppedAt: string, w: Record<string, string>): string {
    return w.recordsNotRead.replace('{table}', stoppedAt);
}
/** Whether a failed check shows under a table: a fault that names a table shows under that table only. */
export function failureShows(failure: Failure, table: string): boolean {
    return !failure.table || failure.table === table;
}
/**
 * Connect as the tab and the footer read it: To fix after a failed read, Done only when both tables and the mode are
 * picked and the server's check, with both tables' records, found nothing to set or fix.
 */
export function connectFailure(resourcePicked: boolean, resourceList: ListRead, workList: ListRead, check: CheckRead): Failure | null {
    return resourceList.failure || (resourcePicked ? workList.failure : null) || check.failure;
}
/** `denied` is the access sentence when the failed read was refused (deniedText): the footer says it in place of its general sentence. */
export function connectOf(picked: boolean, resourcePicked: boolean, resourceList: ListRead, workList: ListRead, check: CheckRead, w: Record<string, string>, denied?: string): ConnectState {
    const failed = connectFailure(resourcePicked, resourceList, workList, check);
    if (failed) return { read: 'failed', kind: 'fix', sentence: denied || '', failure: failed };
    if (!picked) return { read: 'idle', kind: connectKind(false, 'idle', 0, check.state === 'done' ? check.toFix : 0), sentence: '', failure: null };
    if (check.state !== 'done' || resourceList.state !== 'done' || workList.state !== 'done') return { read: 'loading', kind: 'set', sentence: '', failure: null };
    return { read: 'done', kind: connectKind(true, 'done', check.toSet, check.toFix), sentence: check.problems.length > 0 ? problemText(check.problems[0], w) : '', failure: null };
}

/** A scheduler the setup refuses outright: one of another product, or one with no time zone. That sentence, in the user's language, is the page's whole body. */
export function isRefusal(failure: Failure): boolean {
    return failure.kind === 'fault' && (failure.code === 'unsupported_capability' || failure.code === 'prerequisite_missing');
}
/** How long a toast stays: one with Undo until it is dismissed (-1), a plain one 4 seconds. */
export function toastTimeout(undo: boolean): number {
    return undo ? -1 : TOAST_MS;
}

// ------------------------------------------------------------ the two table steps (setup-pages.md sections 3, 5, 7.2 and 8.2)
// Which fields show and what each needs come from the setup's modes; what is set, wrong or ready, every value, count and
// list from chr_AdapterCheckDraft; tables, columns and relationships from chr_AdapterDescribe (decision D1). The rules
// here are the page's own: which rows a mode's list shows, the picker's levels from a table's description, what a fixed
// value takes as it is typed, and the words for each code.
export type Side = 'resources' | 'work';
export type SectionKey = 'which' | 'fields' | 'availability' | 'skills' | 'preferences' | 'requiredSkills' | 'territories' | 'territory';
/** A field as a mode lists it (FieldSupport). */
export type FieldInfo = { field: string; required: boolean; use: string; usedBy: string; accepts: string[]; columnTypes: string[]; fixedValue: boolean; modifiers: boolean; when: string; multiline?: boolean; minLength?: number };
/** One row of a Fields table: a field, or End location's choice (`info` null). */
export type FieldRow = { key: string; info: FieldInfo | null };
export type FieldGroup = { usedBy: string; rows: FieldRow[] };
export type PathStepDoc = { lookup?: string; rows?: { table: string; lookup: string } };
export type PathDoc = { steps: PathStepDoc[]; column: string };
export type FixedDoc = { type: string; value?: unknown; unit?: string };
export type ValueDoc = { path?: PathDoc; fixed?: FixedDoc; modifiers?: unknown[]; endDateIncluded?: boolean };
export type ColumnInfo = { logicalName: string; displayName: string; type: string; maxLength?: number; multiline?: boolean; dateBehavior?: string; requiredLevel?: string; validForUpdate?: boolean; target?: string; options?: { value: number; label: string }[]; refused?: string; refusedCode?: string; filterRefused?: string; filterRefusedCode?: string };
export type RelationInfo = { kind: string; table: string; lookup: string; displayName: string; refused?: string; refusedCode?: string; twice?: boolean };
/** One table as chr_AdapterDescribe answers it (part `table`), every page of it. */
/**
 * A table's description. `rowsApart`: a picker's level read without the tables whose rows belong to it (chr_AdapterDescribe
 * with `rows` false); its `relationships` hold the lookups and the pages of those tables read so far, each saying `twice`.
 */
export type TableDetail = { logicalName: string; displayName: string; displayCollectionName: string; columns: ColumnInfo[]; relationships: RelationInfo[]; rowsApart?: boolean };
export type TableRead = { state: ReadState; table: TableDetail | null; failure: Failure | null };
export type Tables = Record<string, TableRead | undefined>;
/**
 * What a field takes, for its picker. `columnTypes` are the types a column may give, as the server says (a field's
 * columnTypes: the types it accepts and those a chain of modifiers turns into one); with `exact` the value takes no
 * modifiers and they are the accepted types themselves (the other column of If empty, use). `taken` is the column the
 * other written time uses, and `takenBy` that field's name; `not` is a column shown disabled with its reason. `filter` is
 * a filter line's column: every column the server lets a condition compare, a lookup included, and the rows of related tables.
 * `skill` is a part of a skill source. `direct` reads a column of the starting table alone: no related record is offered.
 * `preference` is a preference's lookup: the server lists only the lookups to the resource table and says which column,
 * related record and related table it refuses; the page words each refusal by its code. `territory` is a territory
 * value: the server lists the columns a territory can read, a lookup included, and says which column and which related
 * table it refuses; with `rows` (a card of the resources) the rows of related tables are offered as steps.
 * `multiline` and `minLength` are the server's for the travel field (FieldSupport): only multiline text columns are
 * offered, and one shorter than `minLength.least` is shown disabled with its reason; `usedBy` names, by column, the field of the setup that
 * already reads or writes it directly, so that column is shown disabled with that field's name.
 */
export type Fit = { field: string; accepts: string[]; columnTypes: string[]; written: boolean; resourceTable: string; taken: string; takenBy: string; multiline?: boolean; minLength?: { least: number; reason: string }; usedBy?: Record<string, string>; exact?: boolean; not?: { path: PathDoc; reason: string }; filter?: boolean; skill?: SkillFit; direct?: boolean; preference?: boolean; territory?: { rows: boolean } };
/** A skill part's picker: it also offers the rows of the tables that belong to a record, each refused one with the server's reason; `locked` says another part already reads a table's rows, and `lockNote` is the one line that says why the other tables are not offered. */
export type SkillFit = { resource: string; work: string; locked: boolean; lockNote: string };
export type PickOption = { id: string; kind: 'notUsed' | 'fixed' | 'column' | 'step'; label: string; sub: string; target: string; reason: string; disabled: boolean; picked: boolean; trail: string[]; column: string; rows?: boolean };
export type PickGroup = { key: 'top' | 'on' | 'rows' | 'related' | 'cant' | 'matches'; heading: string; reason: string; note: string; options: PickOption[]; more?: string };
/**
 * The most choices one group of a picker draws. A level of a large table lists thousands (a real environment's user has
 * 3,368 related tables, and drawing them blocked the page for seconds): the group draws the first ones, keeps the picked
 * one, and says that the first ones show; the search finds the rest in the level.
 */
export const GROUP_SHOWN = 50;
/** The tables listed more than once among the rows of related tables: once for each lookup that points back. One pass, whatever the number of tables. */
function listedMore(kids: { table: string }[]): Set<string> {
    const seen = new Set<string>();
    const more = new Set<string>();
    kids.forEach((kid) => (seen.has(kid.table) ? more.add(kid.table) : seen.add(kid.table)));
    return more;
}
/** The groups as a picker draws them: each cut to its first GROUP_SHOWN choices, with the picked one kept and a line that says so; `paged` names a group that comes in pages, which is never cut. */
export function shownGroups(groups: PickGroup[], w: Record<string, string>, paged?: string): PickGroup[] {
    return groups.map((group) => {
        if (group.options.length <= GROUP_SHOWN || group.key === paged) return group;
        const kept = group.options.slice(GROUP_SHOWN).filter((option) => option.picked);
        return Object.assign({}, group, { options: group.options.slice(0, GROUP_SHOWN).concat(kept), more: w.searchMore.replace('{count}', String(GROUP_SHOWN)) });
    });
}
/** A field's picker: what it offers beside columns, and how it words. `keepCase` keeps a table's capitals inside a sentence, as German does. `noneLabel` names the choice of no column where it is not "Not used" (a validity date's "No start date"), and `nonePicked` says whether that choice is made: such a value is not set until it is. */
export type PickerOf = { optional: boolean; noneSub: string; fixed: boolean; fieldLabel: string; value: ValueDoc | null; keepCase: boolean; noneLabel?: string; nonePicked?: boolean };
/** `items` are a list's items, as the server holds them: every list has them, no other value does. */
export type ShownValue = { type?: string; text: string; items?: string[] };
/** A shown value is whole: a text, and for a list its items. An answer with a list that names no items is not read. */
export function isShown(value: unknown): boolean {
    const shown = value as ShownValue | null | undefined;
    if (!shown || typeof shown.text !== 'string') return false;
    return shown.type !== 'list' || (Array.isArray(shown.items) && shown.items.filter((item) => typeof item !== 'string').length === 0);
}
export type SampleProblemDoc = { code: string; sentence: string; parameters?: ProblemParameter[] };
export type SampleValueDoc = { place: string; source: ShownValue; final: ShownValue; usedDefault: boolean; problem?: SampleProblemDoc; row?: { index: number; of: number } };
export type SampleDoc = { record?: RecordRef; found: RecordRef[]; values: SampleValueDoc[] };
export type ProblemGroup = { code: string; sentence: string; on: string; field: string; place: string; parameters?: ProblemParameter[]; count: number; records: RecordRef[]; fixes: string[]; unmatched?: FixedDoc; match?: { place: string; from: FixedDoc }; warning?: boolean };
export type DefaultsDoc = { place: string; on: string; ifEmpty: number; anyOther: number; records: RecordRef[] };
export type WarningDoc = { code: string; place: string; sentence: string; parameters?: ProblemParameter[] };
export type ReadyDoc = { total: number; ready: number; notReady: number; nobodyHolds?: number };
/** One answer of the check for a table's fields, as the page reads it. `blocked` holds the problems of a Which filter that keep the records from being read (`blockedBy`): then there are no counts, and with the table's own filter no sample. */
export type FieldsAnswer = { toSet: number; toFix: number; problems: Problem[]; warnings: WarningDoc[]; sample: SampleDoc | null; sampleOnly: boolean; counts: ReadyDoc | null; groups: ProblemGroup[]; defaults: DefaultsDoc[]; read: number | null; continuation: string; blocked: Problem[] };
/** A table's Fields check on the page: the sample's answer first, then the pass over every record, each with its own failure. */
export type FieldsCheck = { state: ReadState; answer: FieldsAnswer | null; failure: Failure | null; pass: ReadState; passFailure: Failure | null };
export type SampleChoice = { id?: string; nameStartsWith?: string };

export const NO_FIELDS: FieldsCheck = { state: 'idle', answer: null, failure: null, pass: 'idle', passFailure: null };
/** One path reaches at most 3 tables from the starting table (Matt 2026-11-15). */
export const MAX_STEPS = 3;
export const SIDE_KEY: Record<Side, 'resource' | 'work'> = { resources: 'resource', work: 'work' };
export const USED_BY = ['board', 'boardAndAutoSchedule', 'autoSchedule'];
/** The locale a date is written in for each language of the page: the day first in English, as the prototype writes it. */
export const DATE_LOCALES: Record<string, string> = { en: 'en-GB', de: 'de-DE', fr: 'fr-FR', es: 'es-ES', pt: 'pt-PT', nl: 'nl-NL', it: 'it-IT', 'pt-br': 'pt-BR' };
export const END_LOCATION = 'endLocation';
export const PLACE_END_LOCATION = '/resources/endLocation';

/** Whether a mode plans: Auto Schedule runs with it, as the server says (ModeSupport.autoSchedule). None, the manual board, does not. */
export function modePlans(mode: ModeInfo | null): boolean {
    return !!mode && mode.autoSchedule === true;
}
export function modeOf(modes: ModeInfo[], mode: string | undefined): ModeInfo | null {
    const found = modes.filter((one) => one.mode === mode);
    return found.length > 0 ? found[0] : null;
}
/**
 * A table step's sections, as the mode has them: Which and Fields always; with a mode that plans, Availability and
 * Skills for the resources, and the preferences and Required skills for the work; where the mode reads territories,
 * Territories is the last section of the resources' step and Territory the last of the work's (setup-pages.md sections 7.5 and 8.5).
 */
export function sectionsOf(side: Side, mode: ModeInfo | null): SectionKey[] {
    const out: SectionKey[] = ['which', 'fields'];
    if (!mode) return out;
    if (side === 'resources') {
        if (mode.availability) out.push('availability');
        if (mode.skills) out.push('skills');
        if (mode.territories) out.push('territories');
    } else {
        if (mode.preferences) out.push('preferences');
        if (mode.skills) out.push('requiredSkills');
        if (mode.territories) out.push('territory');
    }
    return out;
}
/** Up and Down move between the rail's items, Home and End to its ends; the item that takes the focus opens. */
export function railMove(sections: SectionKey[], at: SectionKey, key: string): SectionKey {
    const index = sections.indexOf(at);
    if (key === 'ArrowDown') return sections[Math.min(sections.length - 1, index + 1)];
    if (key === 'ArrowUp') return sections[Math.max(0, index - 1)];
    if (key === 'Home') return sections[0];
    if (key === 'End') return sections[sections.length - 1];
    return at;
}
export function endLocationOf(config: Config): string {
    return String(((config.resources || {}) as Record<string, unknown>).endLocation || '');
}
/** The fields a mode shows for one table, in the mode's order: those travel needs only while travel is on, the end's only with other columns. */
export function fieldsShown(side: Side, config: Config, modes: ModeInfo[]): FieldInfo[] {
    const mode = modeOf(modes, config.mode);
    if (!mode) return [];
    const travel = mode.travel === true && travelOn(config);
    const otherEnd = travel && endLocationOf(config) === 'otherColumns';
    return ((side === 'resources' ? mode.resourceFields : mode.workFields) || []).filter((field) => field.when === 'always' || (field.when === 'travelOn' && travel) || (field.when === 'endLocationOther' && otherEnd));
}
/** The rows grouped by what uses the field: Board, Board and Auto Schedule, Auto Schedule. End location's choice sits after the start's coordinates. */
export function fieldGroups(side: Side, config: Config, modes: ModeInfo[]): FieldGroup[] {
    const mode = modeOf(modes, config.mode);
    const travel = !!mode && mode.travel === true && travelOn(config);
    const shown = fieldsShown(side, config, modes);
    const groups: FieldGroup[] = [];
    USED_BY.forEach((usedBy) => {
        const rows: FieldRow[] = [];
        const ends = side === 'resources' && travel && usedBy === 'autoSchedule';
        shown.filter((field) => field.usedBy === usedBy).forEach((field) => {
            rows.push({ key: field.field, info: field });
            // The End location follows the start location's two rows, so the rows after it (End latitude and longitude, then Time zone) keep the mode's order.
            if (ends && field.field === 'startLongitude') rows.push({ key: END_LOCATION, info: null });
        });
        if (rows.length > 0) groups.push({ usedBy: usedBy, rows: rows });
    });
    return groups;
}
/**
 * The key of a Fields row's info text. `variant` is the field, or Start and End by whether Chrona reads or writes them.
 * A field only the board uses (None) has words of its own where the planning modes' speak of Auto Schedule or of
 * applying a plan; where it has none, the field's words say the same in every mode.
 */
export function fieldInfoKey(field: string, variant: string, usedBy: string, w: Record<string, string>): string {
    if (field === 'startLatitude' || field === 'startLongitude') return 'i_startPlace';
    if (field === 'endLatitude' || field === 'endLongitude') return 'endLocationInfo';
    if (field === 'latitude' || field === 'longitude') return 'i_location';
    return 'i_' + variant + (usedBy === 'board' && w['i_' + variant + 'Board'] ? 'Board' : '');
}
export function placeOf(side: Side, key: string): string {
    return '/' + side + '/fields/' + key;
}
export function valueOf(config: Config, side: Side, key: string): ValueDoc | null {
    const fields = ((config[side] || {}) as Record<string, unknown>).fields as Record<string, ValueDoc> | undefined;
    return (fields && fields[key]) || null;
}
export function putValue(config: Config, side: Side, key: string, value: ValueDoc | null): void {
    const holder = (config[side] || {}) as Record<string, unknown>;
    const fields = (holder.fields || {}) as Record<string, unknown>;
    if (value) fields[key] = value;
    else delete fields[key];
    if (Object.keys(fields).length > 0) holder.fields = fields;
    else delete holder.fields;
    if (Object.keys(holder).length > 0) config[side] = holder;
    else delete config[side];
}
/** Picking a column. In Fields the modifiers stay with the field (setup-pages.md section 5.2), and so does the end date's answer. */
export function pickColumn(config: Config, side: Side, key: string, path: PathDoc): void {
    const before = valueOf(config, side, key);
    const value: ValueDoc = { path: path };
    if (before && before.path && before.modifiers && before.modifiers.length > 0) value.modifiers = before.modifiers;
    if (before && typeof before.endDateIncluded === 'boolean') value.endDateIncluded = before.endDateIncluded;
    putValue(config, side, key, value);
}
/** "Not used" clears the value with its modifiers. */
export function pickNotUsed(config: Config, side: Side, key: string): void {
    putValue(config, side, key, null);
}
/** The type a field's fixed value has: the first the field accepts. */
export function fixedType(info: FieldInfo): string {
    return info.accepts[0] || 'text';
}
/** "A fixed value": an empty one of the field's type, a length in minutes at first. A fixed value takes no modifiers. */
export function pickFixed(config: Config, side: Side, key: string, type: string): void {
    const before = valueOf(config, side, key);
    if (before && before.fixed && before.fixed.type === type) return;
    putValue(config, side, key, { fixed: type === 'duration' ? { type: type, unit: 'minutes' } : { type: type } });
}
export function setFixed(config: Config, side: Side, key: string, fixed: FixedDoc): void {
    putValue(config, side, key, { fixed: fixed });
}
export function setEndIncluded(config: Config, side: Side, key: string, included: boolean): void {
    const before = valueOf(config, side, key);
    if (before) putValue(config, side, key, Object.assign({}, before, { endDateIncluded: included }));
}
export function setEndLocation(config: Config, value: string): void {
    const holder = (config.resources || {}) as Record<string, unknown>;
    holder.endLocation = value;
    config.resources = holder;
}
/** What the rail says of Fields: each column counted once, fixed values apart ("9 columns · 1 fixed value"). */
export function fieldsSummary(side: Side, config: Config, modes: ModeInfo[], w: Record<string, string>): string {
    const columns: Record<string, boolean> = {};
    let fixed = 0;
    fieldsShown(side, config, modes).forEach((field) => {
        const value = valueOf(config, side, field.field);
        if (value && value.fixed) fixed++;
        else if (value && value.path) columns[canonical(value.path)] = true;
    });
    const count = Object.keys(columns).length;
    const parts: string[] = [];
    if (count > 0) parts.push(count === 1 ? w.oneColumn : w.columnsCount.replace('{count}', String(count)));
    if (fixed > 0) parts.push(fixed === 1 ? w.oneFixed : w.fixedCount.replace('{count}', String(fixed)));
    return parts.join(' · ');
}
/** What the check reads for one table's fields: the tables, the mode, whether travel is planned, that table's own fields, and the Which filters it reads inside. */
export function fieldsKey(side: Side, config: Config): string {
    const own = (config[side] || {}) as Record<string, unknown>;
    // The fields are read inside the table's Which filter; whether pinned work is ready reads the resources' filter too.
    return canonical({ resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, travel: travelOn(config), fields: own.fields, endLocation: own.endLocation, filter: own.filter, resources: side === 'work' ? filterOf(config, 'resources') : undefined });
}
/** Whether the setup's modes say, for every field, which column types it can read: a setup without that is not read as a setup. */
export function modesReadable(modes: ModeInfo[]): boolean {
    const whole = (fields: FieldInfo[] | undefined): boolean => Array.isArray(fields) && fields.filter((field) => !field || typeof field.field !== 'string' || !Array.isArray(field.accepts) || !Array.isArray(field.columnTypes)).length === 0;
    return modes.filter((mode) => !mode || typeof mode.mode !== 'string' || !whole(mode.resourceFields) || !whole(mode.workFields)).length === 0;
}

// ---- a fixed value, as it is typed (setup-pages.md section 5.2)
export const FIXED_DIGITS = 9;
export const LENGTH_DIGITS = 4;
export function isCoordinate(key: string): boolean {
    return /(atitude|ongitude)$/.test(key);
}
/**
 * What a fixed value's box takes of a typed or pasted text. A number is whole unless it is a coordinate, which takes a
 * minus sign and one decimal mark, a point or a comma. A length is whole minutes or hours. `refused` is the key of the
 * sentence for what was refused; the box then stays as it was.
 */
export function typedFixed(type: string, coordinate: boolean, text: string, before: string): { text: string; refused: string } {
    if (type === 'number' && coordinate) {
        const clean = text.replace(/\s/g, '').replace(',', '.');
        if (!/^-?\d{0,3}(\.\d{0,8})?$/.test(clean)) return { text: before, refused: 'fixedNumber' };
        return { text: clean, refused: '' };
    }
    if (type === 'number' || type === 'duration') {
        const refused = type === 'duration' ? 'fixedLength' : 'fixedWhole';
        const clean = text.replace(/\s/g, '');
        if (!/^\d*$/.test(clean) || clean.length > (type === 'duration' ? LENGTH_DIGITS : FIXED_DIGITS)) return { text: before, refused: refused };
        return { text: clean, refused: '' };
    }
    return { text: text, refused: '' };
}
/** The fixed value the draft holds for a typed text; no value while the text is not one yet ("-", "52."). */
export function fixedOf(type: string, text: string, unit: string): FixedDoc {
    const fixed: FixedDoc = { type: type };
    if (type === 'duration') fixed.unit = unit || 'minutes';
    if (type === 'number' || type === 'duration') {
        if (/^-?\d+(\.\d+)?$/.test(text)) fixed.value = Number(text);
    } else if (type === 'date') {
        if (/^\d{4}-\d{2}-\d{2}$/.test(text)) fixed.value = text;
    } else if (type === 'dateTime') {
        if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) fixed.value = text;
    } else if (text) fixed.value = text;
    return fixed;
}
export function fixedText(fixed: FixedDoc | undefined): string {
    return fixed && fixed.value !== undefined && fixed.value !== null ? String(fixed.value) : '';
}

// ---- the picker (setup-pages.md section 5.1): its levels, order and reasons from a table's description
/** The value type a column gives; a lookup gives a record, which is a step and never a value Chrona reads. */
export function columnValueType(column: ColumnInfo): string {
    if (column.type === 'wholeNumber' || column.type === 'decimal') return 'number';
    if (column.type === 'choices') return 'list';
    if (column.type === 'lookup') return 'record';
    return column.type;
}
/** A refused column's reason in the user's language; the server's sentence for a code the page does not know. */
export function columnRefusal(column: ColumnInfo, w: Record<string, string>): string {
    return wordsFor(column.refusedCode, undefined, w) || column.refused || '';
}
/**
 * Whether a column fits a field: null leaves it out, `disabled` keeps it with the reason. A column Chrona writes is on
 * the record itself and writable; the assignment is a lookup to the resource table. `direct` is false on a related record.
 * A value Chrona reads takes a column whose type is one of the field's column types: which types a chain of modifiers
 * can turn into the type needed is the server's answer (decision D1), and the page holds no copy of that rule.
 */
export function columnFit(column: ColumnInfo, fit: Fit, direct: boolean, tableName: (table: string) => string, w: Record<string, string>): { disabled: boolean; reason: string } | null {
    const type = columnValueType(column);
    const refused = column.refused || column.refusedCode ? columnRefusal(column, w) : '';
    if (fit.filter) {
        // A filter line: which columns a condition can compare is the server's answer, column by column.
        if (refused) return { disabled: true, reason: refused };
        if (column.filterRefused || column.filterRefusedCode) return { disabled: true, reason: filterRefusal(column.filterRefusedCode, column.filterRefused, w) };
        return { disabled: false, reason: '' };
    }
    // A preference's lookup: the server lists only lookups to the resource table, each refused one with its code.
    if (fit.preference) return column.refused || column.refusedCode ? { disabled: true, reason: preferenceRefusal(column.refusedCode, column.refused, '', w) } : { disabled: false, reason: '' };
    // A territory value: a lookup is a choice here, read as it is; the server says which columns it refuses, each with its code.
    if (fit.territory) {
        if (column.refused || column.refusedCode) return { disabled: true, reason: territoryRefusal(column.refusedCode, column.refused, '', w) };
        return fit.columnTypes.indexOf(type) < 0 ? null : { disabled: false, reason: '' };
    }
    if (fit.written) {
        const wants = fit.accepts[0];
        if (wants === 'record') {
            if (column.type !== 'lookup' || !direct) return null;
            if (refused) return { disabled: true, reason: refused };
            if (column.target !== fit.resourceTable) return { disabled: true, reason: w.pointsElsewhere.replace('{target}', tableName(column.target || '')).replace('{table}', tableName(fit.resourceTable)) };
        } else if (type !== wants || !direct || (fit.multiline === true && column.multiline !== true)) return null;
        else if (refused) return { disabled: true, reason: refused };
        if (column.validForUpdate !== true) return { disabled: true, reason: w.readOnlyColumn };
        if (fit.minLength && (column.maxLength === undefined || column.maxLength < fit.minLength.least)) return { disabled: true, reason: fit.minLength.reason };
        if (fit.taken && fit.taken === column.logicalName) return { disabled: true, reason: w.alreadyUsed.replace('{field}', fit.takenBy) };
        const user = fit.usedBy ? fit.usedBy[column.logicalName] : undefined;
        if (user) return { disabled: true, reason: w.alreadyUsed.replace('{field}', user) };
        return { disabled: false, reason: '' };
    }
    if (column.type === 'lookup') return null;
    // A file or an image column is listed as text: it shows where text would, disabled with its reason.
    if (fit.columnTypes.indexOf(type) < 0) return null;
    return refused ? { disabled: true, reason: refused } : { disabled: false, reason: '' };
}
/** The sentence for a column that holds too few characters, the length written in the page's language. */
export function tooShortText(minLength: number, w: Record<string, string>, locale?: string): string {
    return w.tooShort.replace('{minLength}', groupedNumber(String(minLength), locale));
}
/**
 * The columns the other fields of one table's Fields read or write directly, each with that field's label: a column
 * the travel field can't share (AdapterFieldsCheck's same_column_twice). `except` is the field the picker is for.
 */
export function columnsUsed(config: Config, side: Side, except: string, label: (field: string) => string): Record<string, string> {
    const fields = ((config[side] || {}) as Record<string, unknown>).fields as Record<string, ValueDoc> | undefined;
    const used: Record<string, string> = {};
    Object.keys(fields || {}).forEach((key) => {
        const value = (fields as Record<string, ValueDoc>)[key];
        if (key !== except && value && value.path && value.path.steps.length === 0 && !used[value.path.column]) used[value.path.column] = label(key);
    });
    return used;
}
/** A step into the rows of a related table, as the trail holds it beside the lookups' names: `~table.lookup`. */
export function rowsEntry(table: string, lookup: string): string {
    return '~' + table + '.' + lookup;
}
export function trailStep(entry: string): PathStepDoc {
    if (entry.charAt(0) !== '~') return { lookup: entry };
    const dot = entry.indexOf('.');
    return { rows: { table: entry.slice(1, dot), lookup: entry.slice(dot + 1) } };
}
/** Whether a trail steps into a related table's rows: inside them no further related table is offered. */
export function inRows(trail: string[]): boolean {
    return trail.filter((entry) => entry.charAt(0) === '~').length > 0;
}
/** The relationship a trail's step takes from a table: a lookup on it, or a table whose rows belong to it. */
export function relationOf(table: TableDetail, entry: string): RelationInfo | null {
    const step = trailStep(entry);
    const rows = step.rows;
    const found = table.relationships.filter((one) => (rows ? one.kind === 'rows' && one.table === rows.table && one.lookup === rows.lookup : one.kind === 'lookup' && one.lookup === step.lookup));
    // A level read without its related tables' rows names a step into them by the step itself: the page of it may not be read.
    if (found.length === 0 && rows && table.rowsApart) return { kind: 'rows', table: rows.table, lookup: rows.lookup, displayName: '' };
    return found.length > 0 ? found[0] : null;
}
/**
 * Whether a related table points back at the table its rows belong to through more than one lookup: its line then says
 * by which ("by {lookup}"). A table read whole lists every table whose rows belong to it, once for each lookup. A
 * level read without those rows (`rowsApart`) lists only the pages a picker has asked for, each entry saying `twice`
 * itself; where the page with this table was never read, the related table's own lookups to the parent answer.
 */
export function rowsTwice(parent: TableDetail, child: TableDetail | undefined, logical: string): boolean {
    const kids = parent.relationships.filter((one) => one.kind === 'rows' && one.table === logical);
    if (!parent.rowsApart) return kids.length > 1;
    if (kids.length > 1 || kids.some((one) => one.twice === true)) return true;
    return !!child && child.relationships.filter((one) => one.kind === 'lookup' && one.table === parent.logicalName).length > 1;
}
/** Every table on a trail from the starting table, that table first; null when a table on the way is not read or a step is not there. */
export function tablesOnTrail(start: string, trail: string[], tables: Tables): string[] | null {
    const out = [start];
    let at = start;
    for (let i = 0; i < trail.length; i++) {
        const read = tables[at];
        if (!read || !read.table) return null;
        const found = relationOf(read.table, trail[i]);
        if (!found) return null;
        at = found.table;
        out.push(at);
    }
    return out;
}
/** The lookups a level can step into: never back to a table already on the way (setup-pages.md section 5.1, No way back). Two lookups to one table are listed once each. */
export function stepsOf(table: TableDetail, onTrail: string[]): RelationInfo[] {
    return table.relationships.filter((one) => one.kind === 'lookup' && onTrail.indexOf(one.table) < 0);
}
/** The tables whose rows belong to a level's table, once for each lookup back; never a table already on the way. */
export function rowsOf(table: TableDetail, onTrail: string[]): RelationInfo[] {
    return table.relationships.filter((one) => one.kind === 'rows' && onTrail.indexOf(one.table) < 0);
}
export function columnOf(table: TableDetail, name: string): ColumnInfo | null {
    const found = table.columns.filter((column) => column.logicalName === name);
    return found.length > 0 ? found[0] : null;
}
/** A path's steps as the trail the picker walks: each lookup by its name, a step into rows as `~table.lookup`. A Fields value reads no rows. */
export function trailOf(path: PathDoc | undefined): string[] {
    return path ? path.steps.map((step) => (step.rows ? rowsEntry(step.rows.table, step.rows.lookup) : step.lookup || '')).filter((entry) => !!entry) : [];
}
export function pathOf(trail: string[], column: string): PathDoc {
    return { steps: trail.map(trailStep), column: column };
}
/**
 * A picked path in words: each step's name, then the column's. `known` is false while a table on the way is not read;
 * `deleted` when the tables are read and the column, or a step on the way, is not there. A step into rows reads as the
 * related table's name, or as `rows` words it ("Any Skill row").
 */
export function pathLabels(start: string, path: PathDoc, tables: Tables, rows?: (table: string) => string): { known: boolean; deleted: boolean; steps: string[]; column: string } {
    const steps: string[] = [];
    let at = start;
    const trail = trailOf(path);
    for (let i = 0; i < trail.length; i++) {
        const read = tables[at];
        if (!read || !read.table) return { known: false, deleted: false, steps: steps, column: path.column };
        const found = relationOf(read.table, trail[i]);
        if (!found) return { known: true, deleted: true, steps: steps, column: path.column };
        // A step into rows under a level read without them is named by the related table's own plural name, once it is read.
        const own = found.kind === 'rows' && !found.displayName ? tables[found.table] : undefined;
        steps.push(found.kind === 'rows' && rows ? rows(found.table) : found.displayName || (found.kind === 'rows' ? (own && own.table && own.table.displayCollectionName) || found.table : trail[i]));
        at = found.table;
    }
    const last = tables[at];
    if (!last || !last.table) return { known: false, deleted: false, steps: steps, column: path.column };
    const column = columnOf(last.table, path.column);
    return column ? { known: true, deleted: false, steps: steps, column: column.displayName || path.column } : { known: true, deleted: true, steps: steps, column: path.column };
}
/** The tables a picked path names that can be told so far, the starting table first: what the page reads to show the pick in words. */
export function tablesOfPath(start: string, path: PathDoc, tables: Tables): string[] {
    const out = [start];
    let at = start;
    const trail = trailOf(path);
    for (let i = 0; i < trail.length; i++) {
        const read = tables[at];
        if (!read || !read.table) break;
        const found = relationOf(read.table, trail[i]);
        if (!found) break;
        at = found.table;
        out.push(at);
    }
    return out;
}
export function samePath(a: PathDoc | undefined, trail: string[], column: string): boolean {
    return !!a && a.column === column && canonical(trailOf(a)) === canonical(trail);
}
export function typeWord(column: ColumnInfo, w: Record<string, string>): string {
    const words: Record<string, string> = { text: w.colText, wholeNumber: w.colWhole, decimal: w.colDecimal, date: w.colDate, dateTime: w.colDateTime, choice: w.colChoice, choices: w.colChoices, boolean: w.colBoolean, lookup: w.colLookup };
    if (column.type === 'text' && column.multiline === true) return w.colMemo;
    return words[column.type] || column.type;
}
export function columnOption(column: ColumnInfo, trail: string[], found: { disabled: boolean; reason: string }, picked: PathDoc | undefined, w: Record<string, string>): PickOption {
    return { id: 'c:' + trail.concat(column.logicalName).join('>'), kind: 'column', label: column.displayName || column.logicalName, sub: column.logicalName + ' · ' + typeWord(column, w), target: '', reason: found.reason, disabled: found.disabled, picked: samePath(picked, trail, column.logicalName), trail: trail, column: column.logicalName };
}
/**
 * One level of the picker, from the description of the table the trail ends on: on the first level "Not used" and "A fixed
 * value" where the field takes them; the table's own columns that fit; its related records, each a step; then the columns
 * that can't be used here, each with its reason. Usable choices come before disabled ones. A step deeper than 3 tables
 * shows disabled with the reason, and so does every step of a field Chrona writes. An empty group says why.
 */
export function levelOf(start: string, trail: string[], tables: Tables, fit: Fit, of: PickerOf, tableName: (table: string) => string, w: Record<string, string>): PickGroup[] {
    const on = tablesOnTrail(start, trail, tables);
    const at = on ? tables[on[on.length - 1]] : undefined;
    if (!on || !at || !at.table) return [];
    const table = at.table;
    const inSentence = (text: string): string => (of.keepCase ? text : text.toLowerCase());
    const here = inSentence(tableName(table.logicalName));
    const first = inSentence(tableName(start));
    const picked = of.value && of.value.path ? of.value.path : undefined;
    const groups: PickGroup[] = [];
    if (trail.length === 0 && (of.optional || of.fixed)) {
        const top: PickOption[] = [];
        if (of.optional) top.push({ id: 'notUsed', kind: 'notUsed', label: of.noneLabel || w.notUsed, sub: of.noneSub, target: '', reason: '', disabled: false, picked: of.nonePicked === undefined ? !of.value : of.nonePicked, trail: [], column: '' });
        if (of.fixed) top.push({ id: 'fixed', kind: 'fixed', label: w.aFixedValue, sub: w.aFixedValueSub, target: '', reason: '', disabled: false, picked: !!(of.value && of.value.fixed), trail: [], column: '' });
        groups.push({ key: 'top', heading: '', reason: '', note: '', options: top });
    }
    const ok: PickOption[] = [];
    const bad: PickOption[] = [];
    table.columns.forEach((column) => {
        let found = columnFit(column, fit, trail.length === 0, tableName, w);
        if (found && !found.disabled && fit.not && samePath(fit.not.path, trail, column.logicalName)) found = { disabled: true, reason: fit.not.reason };
        if (found) (found.disabled ? bad : ok).push(columnOption(column, trail, found, picked, w));
    });
    // Inside a related table's rows the first group reads "On each {table} row".
    const inRows = trail.filter((entry) => entry.charAt(0) === '~').length > 0;
    const onRows = trail.length > 0 && trail[trail.length - 1].charAt(0) === '~';
    groups.push({ key: 'on', heading: (onRows ? w.onEachRow : w.onTheRecord).replace('{table}', here), reason: '', note: ok.length > 0 ? '' : fit.filter ? w.nothingToCompare.replace('{table}', here) : w.nothingFits.replace('{table}', here).replace('{field}', of.fieldLabel), options: ok });
    const tooDeep = w.tooDeep.replace('{table}', first);
    const writesHere = w.writesOnlyHere.replace('{table}', first);
    // A filter line also reads the rows of a related table ("any row matches"): one such step on a path, none inside rows.
    if (fit.filter && !inRows) {
        const kids = rowsOf(table, on);
        let shared: Set<string> | null = null;
        const rowSteps = kids.map((kid): PickOption => {
            // A level read in pages says it of each table; a whole one is counted here.
            const twice = table.rowsApart ? kid.twice === true : (shared || (shared = listedMore(kids))).has(kid.table);
            const reason = trail.length >= MAX_STEPS ? tooDeep : '';
            const entry = rowsEntry(kid.table, kid.lookup);
            return { id: 's:' + trail.concat(entry).join('>'), kind: 'step', label: kid.displayName || tableName(kid.table), sub: twice ? w.byLookup.replace('{lookup}', kid.lookup) : '', target: '', reason: reason, disabled: !!reason, picked: false, trail: trail.concat(entry), column: '', rows: true };
        });
        // A level read in pages keeps the group while its pages come, in their order: the picker draws its end.
        if (rowSteps.length > 0 || table.rowsApart) groups.push({ key: 'rows', heading: w.rowsOf.replace('{table}', here), reason: '', note: w.anyRowSub, options: table.rowsApart ? rowSteps : rowSteps.filter((step) => !step.disabled).concat(rowSteps.filter((step) => step.disabled)) });
    }
    const steps = (fit.direct ? [] : stepsOf(table, on)).map((step): PickOption => {
        const reason = fit.written ? writesHere : trail.length >= MAX_STEPS ? tooDeep : '';
        const label = step.displayName || step.lookup;
        const target = tableName(step.table);
        // A preference is not reached through the assignment: the server refuses that related record, with its code.
        const refused = fit.preference && (step.refused || step.refusedCode) ? preferenceRefusal(step.refusedCode, step.refused, first, w) : '';
        return { id: 's:' + trail.concat(step.lookup).join('>'), kind: 'step', label: label, sub: '', target: target !== label ? target : '', reason: refused || reason, disabled: !!(refused || reason), picked: false, trail: trail.concat(step.lookup), column: '' };
    });
    // A preference's lookup can sit on the rows of a related table: each table is a step, a refused one disabled with
    // the server's reason (no lookup to the resource table, past the third step); none inside a related table's rows.
    if ((fit.preference || (fit.territory && fit.territory.rows)) && !inRows) {
        const refusal = fit.territory ? territoryRefusal : preferenceRefusal;
        const kids = rowsOf(table, on);
        let shared: Set<string> | null = null;
        const rowSteps = kids.map((kid): PickOption => {
            // A level read in pages says it of each table; a whole one is counted here.
            const twice = table.rowsApart ? kid.twice === true : (shared || (shared = listedMore(kids))).has(kid.table);
            const reason = kid.refused || kid.refusedCode ? refusal(kid.refusedCode, kid.refused, first, w) : '';
            const entry = rowsEntry(kid.table, kid.lookup);
            return { id: 's:' + trail.concat(entry).join('>'), kind: 'step', label: kid.displayName || tableName(kid.table), sub: twice ? w.byLookup.replace('{lookup}', kid.lookup) : '', target: '', reason: reason, disabled: !!reason, picked: false, trail: trail.concat(entry), column: '', rows: true };
        });
        // A level read in pages keeps the group while its pages come, in their order (by name): the picker draws its end.
        if (table.rowsApart) groups.push({ key: 'rows', heading: w.rowsOf.replace('{table}', here), reason: '', note: '', options: rowSteps });
        else if (rowSteps.length > 0 || trail.length === 0) groups.push({ key: 'rows', heading: w.rowsOf.replace('{table}', here), reason: '', note: rowSteps.length === 0 ? w.avOwnedNone : '', options: rowSteps.filter((step) => !step.disabled).concat(rowSteps.filter((step) => step.disabled)) });
    }
    // A skill part reads the rows of one related table: each table is a step, a refused one disabled with the server's
    // reason; once another part reads a table's rows the other tables are left out, with one line that says why.
    if (fit.skill && !inRows) {
        const skill = fit.skill;
        const kids = rowsOf(table, on);
        let shared: Set<string> | null = null;
        // Once another part reads a table's rows, only that table is offered: every other one is left out, whatever refuses it.
        const offered = skill.locked ? kids.filter((kid) => !kid.refused && !kid.refusedCode) : kids;
        const rowSteps = offered.map((kid): PickOption => {
            const twice = table.rowsApart ? kid.twice === true : (shared || (shared = listedMore(kids))).has(kid.table);
            const reason = skillRefusal(kid, first, skill, w);
            const entry = rowsEntry(kid.table, kid.lookup);
            return { id: 's:' + trail.concat(entry).join('>'), kind: 'step', label: kid.displayName || tableName(kid.table), sub: twice ? w.byLookup.replace('{lookup}', kid.lookup) : '', target: '', reason: reason, disabled: !!reason, picked: false, trail: trail.concat(entry), column: '', rows: true };
        });
        // A level read in pages is answered with the one table alone once another part reads it: the note stands.
        const lockNote = skill.locked && (table.rowsApart || offered.length < kids.length || trail.length === 0) ? skill.lockNote : '';
        if (table.rowsApart) groups.push({ key: 'rows', heading: w.rowsOf.replace('{table}', here), reason: '', note: lockNote, options: rowSteps });
        else if (rowSteps.length > 0 || lockNote || trail.length === 0) groups.push({ key: 'rows', heading: w.rowsOf.replace('{table}', here), reason: '', note: lockNote || (rowSteps.length === 0 ? w.avOwnedNone : ''), options: rowSteps.filter((step) => !step.disabled).concat(rowSteps.filter((step) => step.disabled)) });
    }
    if (steps.length > 0) {
        // One reason for every step is said once, in the group's heading.
        const shared = steps[0].reason && steps.filter((step) => step.reason !== steps[0].reason).length === 0 ? steps[0].reason : '';
        groups.push({ key: 'related', heading: w.relatedRecords, reason: shared, note: '', options: shared ? steps.map((step) => Object.assign({}, step, { reason: '' })) : steps.filter((step) => !step.disabled).concat(steps.filter((step) => step.disabled)) });
    }
    if (bad.length > 0) groups.push({ key: 'cant', heading: w.cantBeUsed, reason: '', note: '', options: bad });
    return groups;
}
/**
 * The search of a field Chrona writes: its own table, the only one it reaches, which the page has read. Only choices
 * that can be picked, under one heading.
 */
export function searchOf(start: string, tables: Tables, fit: Fit, of: PickerOf, query: string, tableName: (table: string) => string, w: Record<string, string>): PickGroup {
    const needle = query.trim().toLowerCase();
    const read = tables[start];
    const picked = of.value && of.value.path ? of.value.path : undefined;
    const options: PickOption[] = [];
    if (read && read.table) {
        read.table.columns.forEach((column) => {
            const found = columnFit(column, fit, true, tableName, w);
            if (!found || found.disabled || (fit.not && samePath(fit.not.path, [], column.logicalName))) return;
            const option = columnOption(column, [], found, picked, w);
            if (option.label.toLowerCase().indexOf(needle) >= 0) options.push(Object.assign(option, { sub: typeWord(column, w) }));
        });
    }
    // With no match the list says only that: a heading over nothing would name matches that are not there.
    return { key: 'matches', heading: options.length > 0 ? w.matches : '', reason: '', note: options.length > 0 ? '' : w.nothingMatches.replace('{text}', query.trim()), options: options };
}
/**
 * A picker's search (Matt 2026-11-25: "only search the columns on the current path"): the open level's own choices whose
 * name holds the text, in the level's groups. It reads nothing: the level is what the picker already shows, so a column
 * inside a related record or table is found by stepping into it. A column matches by its display or logical name, a
 * related record by its name, its lookup or its table's name, a related table by its name or its lookup. "Not used" and
 * "A fixed value" are no part of a search. `served` names a group whose choices the server searched over the whole
 * level (a level's related tables read in pages): it is kept as it is, and the picker draws its end. A group with no
 * match is left out; with none left the picker says that nothing on this table matches (noneFound).
 */
export function levelFound(groups: PickGroup[], query: string, served?: string): PickGroup[] {
    const needle = query.trim().toLowerCase();
    const holds = (text: string): boolean => !!text && text.toLowerCase().indexOf(needle) >= 0;
    return groups
        .filter((group) => group.key !== 'top')
        .map((group) => (group.key === served ? group : Object.assign({}, group, { options: group.options.filter((option) => holds(option.label) || holds(option.target) || holds(option.kind === 'column' ? option.column : option.trail[option.trail.length - 1])) })))
        .filter((group) => group.key === served || group.options.length > 0);
}
/** What a search that found nothing on the open level says: that, and, where the level has a related record or table to open, that a search inside it starts there. */
export function noneFound(level: PickGroup[], query: string, w: Record<string, string>): PickGroup {
    const steps = level.filter((group) => group.key === 'rows' || (group.key === 'related' && group.options.filter((option) => !option.disabled).length > 0)).length > 0;
    return { key: 'matches', heading: '', reason: '', note: w.nothingMatchesHere.replace('{text}', query.trim()) + (steps ? ' ' + w.searchInside : ''), options: [] };
}
/** The choice Enter picks: the first usable column, in the list's order. */
export function firstUsable(groups: PickGroup[]): PickOption | null {
    for (let g = 0; g < groups.length; g++) {
        const usable = groups[g].options.filter((option) => !option.disabled && option.kind === 'column');
        if (usable.length > 0) return usable[0];
    }
    return null;
}

// ---- the check's answer for a table's fields
export function isRecordList(value: unknown): boolean {
    return Array.isArray(value) && (value as RecordRef[]).filter((one) => !one || typeof one.id !== 'string' || typeof one.name !== 'string').length === 0;
}
/**
 * The check's answer for one table's fields as the page reads it; null when it lacks what the page draws, which is a
 * failed check and never a pass (AGENTS.md section 0.1). The sample is there unless Connect's own problem stopped the
 * check; an answer of the sample only carries no counts, and one of the pass says how many records it read.
 */
export function fieldsAnswerOf(value: Record<string, unknown>, side: Side, sampleKey?: string): FieldsAnswer | null {
    const status = (value.status || {}) as { toSet?: unknown; toFix?: unknown };
    const problems = value.setupProblems as Problem[];
    const next = value.continuation;
    if (typeof status.toSet !== 'number' || typeof status.toFix !== 'number' || !Array.isArray(problems)) return null;
    if (next !== undefined && (typeof next !== 'string' || !next)) return null;
    if (problems.filter((one) => !one || typeof one.code !== 'string' || typeof one.place !== 'string' || typeof one.sentence !== 'string' || (one.kind !== 'toSet' && one.kind !== 'toFix')).length > 0) return null;
    if (status.toSet + status.toFix !== problems.length) return null;
    const warnings = value.warnings as WarningDoc[];
    const groups = value.recordProblems as ProblemGroup[];
    const defaults = value.defaultsUsed as DefaultsDoc[];
    if (!Array.isArray(warnings) || !Array.isArray(groups) || !Array.isArray(defaults)) return null;
    if (warnings.filter((one) => !one || typeof one.code !== 'string' || typeof one.place !== 'string').length > 0) return null;
    if (groups.filter((one) => !one || typeof one.code !== 'string' || typeof one.field !== 'string' || typeof one.place !== 'string' || typeof one.count !== 'number' || !isRecordList(one.records)).length > 0) return null;
    if (defaults.filter((one) => !one || typeof one.place !== 'string' || typeof one.ifEmpty !== 'number' || typeof one.anyOther !== 'number' || !isRecordList(one.records)).length > 0) return null;
    const stopped = problems.filter((one) => one.place === PLACE_MODE || one.place === PLACE_RESOURCE || one.place === PLACE_WORK).length > 0;
    // Availability has a sample resource of its own (`sampleKey`); what blocks it leaves the answer without one.
    const sample = ((value.samples || {}) as Record<string, SampleDoc | undefined>)[sampleKey || SIDE_KEY[side]];
    // A Which filter that cannot be run: the answer names its problems, at their places in the Which section, and counts nothing.
    const blocked = value.blockedBy === undefined ? [] : (value.blockedBy as Problem[]);
    if (!Array.isArray(blocked) || blocked.filter((one) => !one || typeof one.code !== 'string' || typeof one.place !== 'string' || typeof one.sentence !== 'string' || (one.kind !== 'toSet' && one.kind !== 'toFix')).length > 0) return null;
    if (value.blockedBy !== undefined && blocked.length === 0) return null;
    const ownBlocked = sampleKey ? blocked.length > 0 : blocked.filter((one) => one.place.indexOf(filterPlace(side)) === 0).length > 0;
    if (sample) {
        if (!isRecordList(sample.found) || !Array.isArray(sample.values)) return null;
        if (sample.record !== undefined && !isRecordList([sample.record])) return null;
        if (sample.values.filter((one) => !one || typeof one.place !== 'string' || !isShown(one.final)).length > 0) return null;
        const stepsOf = (one: SampleValueDoc): SampleStepDoc[] => (one as SampleValueDoc & { steps?: SampleStepDoc[] }).steps || [];
        if (sample.values.filter((one) => (one.source !== undefined && !isShown(one.source)) || stepsOf(one).filter((step) => !!step && step.value !== undefined && !isShown(step.value)).length > 0).length > 0) return null;
    } else if (!stopped && !ownBlocked) return null;
    const only = value.sampleOnly === true;
    const count = ((value.counts || {}) as Record<string, ReadyDoc | undefined>)[side];
    const read = ((value.recordsRead || {}) as Record<string, unknown>)[side];
    if (count && (typeof count.total !== 'number' || typeof count.ready !== 'number' || typeof count.notReady !== 'number')) return null;
    if (read !== undefined && typeof read !== 'number') return null;
    if (only && (count || read !== undefined || next !== undefined)) return null;
    if (blocked.length > 0 && (count || next !== undefined)) return null;
    return { toSet: status.toSet, toFix: status.toFix, problems: problems, warnings: warnings, sample: sample || null, sampleOnly: only, counts: count || null, groups: groups, defaults: defaults, read: typeof read === 'number' ? read : null, continuation: typeof next === 'string' ? next : '', blocked: blocked };
}
/** The problems at one field, its path, its fixed value or its modifiers. */
export function fieldProblems(problems: Problem[], place: string): Problem[] {
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** The modifier a problem's place names, from 1 as the builder counts; 0 when the place is not one modifier's. */
export function modifierStep(place: string): number {
    const found = /\/modifiers\/(\d+)$/.exec(place);
    return found ? Number(found[1]) + 1 : 0;
}
/**
 * Where "Add a match" goes for a cause the server offers it on: the Match values modifier (its step, from 0) and the value
 * to match. A value with no match names both by its own place and value; a Time zone value that names no zone names them
 * in `match`, when the field has Match values. Null when the cause offers no match.
 */
export function matchFixOf(cause: { place: string; fixes: string[]; unmatched?: FixedDoc; match?: { place: string; from: FixedDoc } }): { step: number; from: FixedDoc } | null {
    if (cause.fixes.indexOf('addMatch') < 0) return null;
    if (cause.match && modifierStep(cause.match.place) > 0 && cause.match.from) return { step: modifierStep(cause.match.place) - 1, from: cause.match.from };
    return cause.unmatched && modifierStep(cause.place) > 0 ? { step: modifierStep(cause.place) - 1, from: cause.unmatched } : null;
}
export function sampleValue(answer: FieldsAnswer | null, place: string): SampleValueDoc | null {
    const found = answer && answer.sample ? answer.sample.values.filter((one) => one.place === place) : [];
    return found.length > 0 ? found[0] : null;
}
/**
 * A row's state in the one state language: To fix, To set, Needs attention when a record fails on it, Done. Done shows
 * only once the pass over every record has finished (green shows only with no exceptions); until then, and for an
 * optional field that is not used, the row carries no state.
 */
export function rowState(problems: Problem[], failing: number, set: boolean, passDone: boolean): StateKind | '' {
    if (problems.filter((problem) => problem.kind === 'toFix').length > 0) return 'fix';
    if (problems.length > 0) return 'set';
    if (!set || !passDone) return '';
    return failing > 0 ? 'attention' : 'done';
}
/**
 * A row's mark. A row that is done while a warning is said on it does not show the tick: it shows the outline warning
 * Review uses for its records with a warning. Its state stays Done (a warning stops nothing); every other state keeps
 * its own mark, so the filled triangle stays for records not ready and the tick shows only with nothing to say.
 */
export type RowMark = StateKind | 'warned' | '';
export function rowMark(state: StateKind | '', warnings: number): RowMark {
    return state === 'done' && warnings > 0 ? 'warned' : state;
}
/** A mark in words, for a screen reader and the mark's title. */
export function markWord(mark: StateKind | 'warned', w: Record<string, string>): string {
    return mark === 'warned' ? w.rowWarned : stateWord(mark, w);
}
/** Fields in the rail: its state and its counts. Not checked after a failed check; To set and To fix stay (setup-pages.md section 4). */
export function fieldsState(check: FieldsCheck): { kind: StateKind | ''; toSet: number; toFix: number; notReady: number } {
    const answer = check.answer;
    const toSet = answer ? answer.toSet : 0;
    const toFix = answer ? answer.toFix : 0;
    if (toFix > 0) return { kind: 'fix', toSet: toSet, toFix: toFix, notReady: 0 };
    if (toSet > 0) return { kind: 'set', toSet: toSet, toFix: 0, notReady: 0 };
    if (check.state === 'failed' || check.pass === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0, notReady: 0 };
    // A Which filter that cannot be run: nothing was read, so the fields carry no state of their records.
    if (!answer || answer.blocked.length > 0 || check.pass !== 'done' || !answer.counts) return { kind: '', toSet: 0, toFix: 0, notReady: 0 };
    return { kind: answer.counts.notReady > 0 ? 'attention' : 'done', toSet: 0, toFix: 0, notReady: answer.counts.notReady };
}
/**
 * The first value of a table's fields that is wrong, in the rows' order: a To fix problem of the check's last answer.
 * Nothing is saved until it is fixed, and the footer goes to it (setup-pages.md section 3). `field` is the row's key;
 * `step` is the first wrong modifier, from 0, when the problem is in the value's modifiers, else -1.
 */
export function firstWrong(side: Side, config: Config, modes: ModeInfo[], check: FieldsCheck): { field: string; step: number } | null {
    const problems = check.answer ? check.answer.problems.filter((problem) => problem.kind === 'toFix') : [];
    if (problems.length === 0) return null;
    const rows: FieldRow[] = [];
    fieldGroups(side, config, modes).forEach((group) => group.rows.forEach((row) => rows.push(row)));
    for (let i = 0; i < rows.length; i++) {
        const place = rows[i].info ? placeOf(side, rows[i].key) : PLACE_END_LOCATION;
        if (!rows[i].info && side !== 'resources') continue;
        const mine = fieldProblems(problems, place);
        if (mine.length === 0) continue;
        const inChain = chainBlocks(mine, place).filter((problem) => modifierStep(problem.place) > 0);
        return { field: rows[i].key, step: inChain.length > 0 ? modifierStep(inChain[0].place) - 1 : -1 };
    }
    return null;
}
/** A rail item's counts in words: "1 to fix · 2 to set". */
export function countsText(toSet: number, toFix: number, w: Record<string, string>): string {
    const parts: string[] = [];
    if (toFix > 0) parts.push(w.countToFix.replace('{count}', String(toFix)));
    if (toSet > 0) parts.push(w.countToSet.replace('{count}', String(toSet)));
    return parts.join(' · ');
}
/** Up to three names, then "and n more" (setup-pages.md section 5.3): of the names the server lists, and the count beyond them. */
export function namesLine(records: RecordRef[], count: number, w: Record<string, string>): string {
    const shown = records.slice(0, 3).map((record) => record.name || w.noName);
    if (shown.length >= count) return shown.length < 2 ? shown.join('') : shown.slice(0, -1).join(', ') + ' ' + w.and + ' ' + shown[shown.length - 1];
    return shown.join(', ') + ' ' + w.andMore.replace('{count}', String(count - shown.length));
}
/**
 * A sample value as the page shows it. A date and a date and time arrive as the scheduler's clock reads them
 * (2026-11-18T09:00) and are written out in the user's language; an end date says the whole day, or up to its start, by
 * the builder's answer. Every other value is the server's own text.
 */
export function shownText(final: ShownValue, endIncluded: boolean | undefined, isEnd: boolean, locale: string, w: Record<string, string>): string {
    const found = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/.exec(final.text);
    if ((final.type !== 'date' && final.type !== 'dateTime') || !found) return final.text;
    const at = new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]), Number(found[4] || 0), Number(found[5] || 0)));
    const day = at.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
    if (final.type === 'dateTime') return day + ', ' + clockText((found[4] || '00') + ':' + (found[5] || '00'), w);
    if (isEnd && endIncluded === true) return w.wholeDay.replace('{date}', day);
    if (isEnd && endIncluded === false) return w.upToDay.replace('{date}', day);
    return day;
}
/**
 * The Travel field's value in words: the trip a saved travel document holds, "16 min · 10.9 km" (agent design, not
 * ruled). The column holds Chrona's own JSON document (chrona-contracts, TravelDocument); the cell says the trip from
 * the stop before, in whole minutes and in kilometres with one decimal, and never the stored text. Null when the text
 * is no document whose trip the page can read: the cell then says so. The page reads the two members it shows and
 * judges no other; the board and the plug-in judge the whole document.
 */
export function travelSaid(text: string, w: Record<string, string>): string | null {
    let held: unknown;
    try {
        held = JSON.parse(text);
    } catch (error) {
        return null;
    }
    if (!held || typeof held !== 'object' || Array.isArray(held)) return null;
    const time = (held as Record<string, unknown>).travelTimeFromPreviousStandstill;
    const metres = (held as Record<string, unknown>).travelDistanceMetersFromPreviousStandstill;
    // A length of time as Timefold writes it, with no years or months (the board's rule, boardTravelDocument.ts).
    const found = typeof time === 'string' && time !== 'P' && time.charAt(time.length - 1) !== 'T' ? /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(time) : null;
    if (!found) return null;
    if (metres !== undefined && (typeof metres !== 'number' || !isFinite(metres) || metres < 0 || Math.floor(metres) !== metres)) return null;
    const seconds = Number(found[1] || 0) * 86400 + Number(found[2] || 0) * 3600 + Number(found[3] || 0) * 60 + Number(found[4] || 0);
    const minutes = Math.floor(seconds / 60 + 0.5);
    const hours = Math.floor(minutes / 60);
    const rest = minutes - hours * 60;
    const parts: string[] = [];
    if (hours > 0) parts.push(w.avBreakHours.replace('{hours}', String(hours)));
    if (rest > 0 || hours === 0) parts.push(w.avBreakMinutes.replace('{minutes}', String(rest)));
    const said = parts.join(' ');
    if (typeof metres !== 'number') return said;
    const tenths = Math.floor(metres / 100 + 0.5);
    const km = tenths % 10 === 0 ? String(tenths / 10) : String(Math.floor(tenths / 10)) + w.avDecimalMark + String(tenths % 10);
    return said + ' · ' + w.travelKm.replace('{km}', km);
}

// ---- words for each code the engine gives for fields (AdapterFields.cs, AdapterFieldsCheck.cs, AdapterRecordPass.cs,
// AdapterModifiers.cs, AdapterValues.cs, and a refused column of AdapterDescribePlugin.cs)
export const FIELD_WORDS: Record<string, string> = {
    field_not_set: 'pickAColumn',
    end_location_not_set: 'needEndLocation',
    modifiers_not_allowed: 'modsNotAllowed',
    fixed_takes_no_modifiers: 'fixedNoMods',
    rows_not_one_value: 'rowsNotOneValue',
    column_not_on_record: 'columnNotOnRecord',
    fixed_not_allowed: 'fixedNotAllowed',
    fixed_wrong_type: 'fixedWrongType',
    fixed_value_not_set: 'enterFixed',
    fixed_unit_not_set: 'pickUnit',
    fixed_length_below_one: 'lengthBelowOne',
    fixed_length_too_long: 'lengthTooLong',
    fixed_coordinate_out_of_range: 'coordinateRange',
    fixed_not_whole: 'fixedWhole',
    time_does_not_exist: 'timeSkipped',
    time_occurs_twice: 'timeTwice',
    related_table_not_found: 'tableGone',
    related_table_not_linked: 'tableNotLinked',
    column_not_found: 'columnGone',
    step_not_a_lookup: 'stepNotLookup',
    lookup_several_tables: 'lookupSeveral',
    lookup_no_target: 'lookupNoTarget',
    column_date_behavior_unknown: 'dateBehaviorUnknown',
    column_is_file: 'columnIsFile',
    column_is_image: 'columnIsImage',
    column_type_not_supported: 'columnTypeUnsupported',
    same_column_twice: 'sameColumnTwice',
    column_read_only: 'columnReadOnly',
    column_not_multiline: 'columnNotMultiline',
    column_too_short: 'tooShort',
    lookup_wrong_table: 'lookupWrongTable',
    lookup_not_a_value: 'lookupNotValue',
    end_date_not_stated: 'sayEndIncluded',
    column_can_be_empty: 'canBeEmpty',
};
/**
 * The codes of a modifier's own problems (AdapterModifiers.cs). Under a field they are worded by where they are: the
 * step to fix, or to finish, in Modifiers. Each one's own sentence belongs to the modifiers dialog.
 */
export const MODIFIER_CODES = ['modifier_wrong_place', 'modifier_setting_missing', 'modifier_setting_wrong', 'length_column_not_whole', 'ifempty_wrong_type', 'ifempty_unknown_choice', 'ifempty_fixed_only', 'ifempty_same_column', 'ifempty_column_wrong_type', 'match_none', 'match_from_not_set', 'match_wrong_type', 'match_twice', 'match_to_not_set', 'match_other_not_set'];
/** A record's problem by its code, as a short phrase: under a value ("Empty for 2 work orders: …") and as the sample's own value. */
export const RECORD_WORDS: Record<string, string> = {
    value_empty: 'rpEmpty',
    no_word: 'rpNoWord',
    no_separator: 'rpNoSeparator',
    no_start_mark: 'rpNoMark',
    no_end_mark: 'rpNoEndMark',
    not_a_number: 'rpNotNumber',
    not_a_length: 'rpNotLength',
    negative_length: 'rpNegative',
    length_too_long: 'rpTooLong',
    date_out_of_range: 'rpOutsideCalendar',
    length_empty: 'rpLengthEmpty',
    no_match: 'rpNoMatch',
    coordinate_out_of_range: 'rpCoordinate',
    outside_travel_regions: 'rpOutsideRegions',
    priority_out_of_range: 'rpPriority',
    window_ends_before_start: 'rpWindowEnds',
    duration_longer_than_window: 'rpLongerThanWindow',
    ends_before_start: 'rpEndsBeforeStart',
    time_does_not_exist: 'rpTimeSkipped',
    time_occurs_twice: 'rpTimeTwice',
    time_zone_unknown: 'rpZoneUnknown',
    time_zone_not_read: 'rpZoneNotRead',
    pinned_resource_left_out: 'rpPinnedLeftOut',
    color_not_hex: 'rpColorNotHex',
};
export const TYPE_WORDS: Record<string, string> = { text: 'typeText', number: 'typeNumber', duration: 'typeDuration', date: 'typeDate', dateTime: 'typeDateTime', boolean: 'typeBoolean', choice: 'typeChoice', record: 'typeRecord', list: 'typeList' };
export const HINT_WORDS: Record<string, string> = { duration: 'modDuration', number: 'modNumber', map: 'modMap', contains: 'modContains', split: 'modSplit' };
/** Whether the page has words for a code a field's check gives: a setup problem, a warning, a modifier's problem or the final type. */
export function fieldCodeKnown(code: string): boolean {
    return codeKnown(code) || code === 'wrong_type' || MODIFIER_CODES.indexOf(code) >= 0;
}
/**
 * A field's setup problem in the user's language, as it reads under the field's picker: a problem at a modifier names
 * the step to fix or to finish in Modifiers; the final value's type says what the value gives, what the field needs and
 * the modifier to add or remove; any other code has its own sentence. A code the page does not know shows the server's.
 */
export function fieldProblemText(problem: Problem, fieldLabel: string, w: Record<string, string>, locale?: string): string {
    const step = modifierStep(problem.place);
    if (step > 0 && fieldCodeKnown(problem.code)) return (problem.kind === 'toSet' ? w.finishStep : w.fixStep).replace('{step}', String(step));
    if (problem.code === 'wrong_type') {
        const gives = TYPE_WORDS[parameterOf(problem.parameters, 'gives')];
        const needs = parameterOf(problem.parameters, 'needs').split(',').map((type) => TYPE_WORDS[type]);
        if (!gives || needs.filter((type) => !type).length > 0) return problem.sentence;
        const add = HINT_WORDS[parameterOf(problem.parameters, 'add')];
        const remove = HINT_WORDS[parameterOf(problem.parameters, 'remove')];
        const base = w.wrongType.replace('{gives}', w[gives]).replace('{field}', fieldLabel).replace('{needs}', needs.map((type) => w[type]).join(' ' + w.or + ' '));
        return base + (add ? ' ' + w.hintAdd.replace('{modifier}', w[add]) : remove ? ' ' + w.hintRemove.replace('{modifier}', w[remove]) : '');
    }
    if (MODIFIER_CODES.indexOf(problem.code) >= 0) return problem.kind === 'toSet' ? w.finishModifiers : w.fixModifiers;
    // The length a column must hold, written in the page's language.
    if (problem.code === 'column_too_short') {
        const least = Number(parameterOf(problem.parameters, 'minLength'));
        return least > 0 ? tooShortText(least, w, locale) : problem.sentence;
    }
    // The same column as a field other than Start and End (the travel field): the other field by its label.
    const other = problem.code === 'same_column_twice' ? parameterOf(problem.parameters, 'other') : '';
    if (other && other !== 'start' && other !== 'end') return w['f_' + other] ? w.alreadyUsed.replace('{field}', w['f_' + other]) : problem.sentence;
    return wordsFor(problem.code, problem.parameters, w) || problem.sentence;
}
/**
 * A record's problem as a short phrase in the user's language; the server's sentence for a code the page does not know.
 * `names` are the tables' own words (resource, resources, work, works), which a phrase may name beside its parameters.
 */
export function recordProblemText(code: string, parameters: ProblemParameter[] | undefined, sentence: string, w: Record<string, string>, names?: Record<string, string>): string {
    // A required skill no resource holds is worded here, in the one function every path of a record's cause ends in, so no
    // path shows the server's English sentence ("… which no resource holds") in place of the page's words and the table's own name.
    if (code === NOBODY_HOLDS) {
        const skill = parameterOf(parameters, 'skill');
        // The table's word first: a skill's own text is put in last, as it is. With no name of the table, the page's own word for a resource.
        const said = (skill ? w.skrNobodyHolds : w.skrNobodyHoldsOther).replace('{resource}', () => (names && names.resource) || w.resourceWord);
        return said.replace('{skill}', () => skill);
    }
    const key = RECORD_WORDS[code];
    if (!key) return sentence;
    // A group of the values with no match beyond the first twenty names no value.
    if (code === 'no_match' && !parameterOf(parameters, 'value')) return w.rpNoMatchOther;
    if (code === 'time_zone_unknown' && !parameterOf(parameters, 'value')) return w.rpZoneUnknownOther;
    // Empty while the field it may be empty together with has a value (None's Start and End): the cause names that
    // field by its label, so it reads apart from None's ordinary Empty. A field the page has no label for: the server's sentence.
    const other = code === 'value_empty' ? parameterOf(parameters, 'with') : '';
    if (other) return w['f_' + other] ? w.rpEmptyWith.replace('{field}', () => w['f_' + other]) : sentence;
    let missing = false;
    const text = w[key].replace(/\{(\w+)\}/g, (all, name: string) => {
        const value = parameterOf(parameters, name) || (names && names[name]) || '';
        if (!value) missing = true;
        return value;
    });
    return missing ? sentence : text;
}
/** The can-be-empty warning under a picker, worded from its parameters. */
export function warningText(warning: WarningDoc, w: Record<string, string>): string {
    return wordsFor(warning.code, warning.parameters, w) || warning.sentence;
}
/** A failed read of a table's columns, where it shows. */
export function tableFailText(failure: Failure, table: string, w: Record<string, string>): string {
    if (failure.kind === 'denied') return w.recordsDenied.replace('{table}', table);
    if (failure.kind === 'down') return w.recordsUnread.replace('{table}', table);
    return failure.sentence;
}

// ------------------------------------------------------------ the modifiers dialog (setup-pages.md section 9)
// The dialog draws what chr_AdapterCheckDraft answers for one value: the value after each modifier, the type of the
// value at each place and the modifiers each place takes (the answer's `chains`), and each step's problems. The rules
// here are the page's own: the menu's groups, a new modifier's starting values, what a typed setting takes, how a step
// reads in the list, and the words for each code.
/** One modifier as the draft holds it: its stored key over its settings. */
export type ModDoc = Record<string, Record<string, unknown>>;
export type MatchDoc = { from?: FixedDoc; to?: string };
export type ChainPlaceDoc = { type?: string; takes?: string[] };
/** A value's modifiers as the check reads them: one place for each modifier, then the end. */
export type ChainDoc = { place: string; places: ChainPlaceDoc[]; modifiers: { modifier: string; worksOn: string[] }[]; refused?: { modifier: string; code: string; reason: string }[] };
export type SampleStepDoc = { value?: ShownValue; usedDefault?: boolean; problem?: SampleProblemDoc; skipped?: boolean };
export type MenuOption = { key: string; label: string; disabled: boolean; note?: string };
export type MenuGroupModel = { heading: string; reason: string; options: MenuOption[] };
/** What a step's summary names beside its settings: the type that reaches it, a column's name, the choice's values, the date locale. */
export type SummaryOf = { type: string; columnName: (path: PathDoc) => string; options: { value: number; label: string }[]; locale: string };

/** The Add modifier menu: its groups, in order (setup-pages.md section 9). */
export const MOD_GROUPS: { heading: string; keys: string[] }[] = [
    { heading: 'groupClean', keys: ['trim', 'nospace', 'upper', 'lower', 'replace', 'remove', 'padleft'] },
    { heading: 'groupCut', keys: ['firstword', 'lastword', 'firstchars', 'lastchars', 'substring', 'before', 'after', 'between', 'split'] },
    { heading: 'groupTurn', keys: ['number', 'duration', 'map', 'contains'] },
    { heading: 'groupDates', keys: ['shift', 'end'] },
    { heading: 'groupEmpty', keys: ['ifempty'] },
];
export const MOD_NAMES: Record<string, string> = { trim: 'm_trim', nospace: 'm_nospace', upper: 'm_upper', lower: 'm_lower', replace: 'm_replace', remove: 'm_remove', padleft: 'm_padleft', firstword: 'm_firstword', lastword: 'm_lastword', firstchars: 'm_firstchars', lastchars: 'm_lastchars', substring: 'm_substring', before: 'm_before', after: 'm_after', between: 'm_between', split: 'modSplit', number: 'modNumber', duration: 'modDuration', map: 'modMap', contains: 'm_contains', shift: 'm_shift', end: 'm_end', ifempty: 'm_ifempty' };
/** Each modifier's settings, by their stored names. */
export const MOD_SETTINGS: Record<string, string[]> = { replace: ['find', 'with'], remove: ['text'], padleft: ['length', 'character'], firstchars: ['characters'], lastchars: ['characters'], substring: ['from', 'length'], before: ['separator'], after: ['separator'], between: ['startsAfter', 'endsBefore'], split: ['separator'], duration: ['unit'], map: ['matches', 'anyOther'], contains: ['lookFor'], shift: ['direction', 'amount', 'unit'], end: ['lengthColumn', 'unit'], ifempty: ['fixed', 'column', 'add'] };
export const SEPARATORS = [' ', '-', '/', ',', ';'];
export const SEP_WORDS: Record<string, string> = { ' ': 'sepSpace', '-': 'sepHyphen', '/': 'sepSlash', ',': 'sepComma', ';': 'sepSemicolon' };
export const SEP_SHORT: Record<string, string> = { ' ': 'sumSpace', '-': 'sumHyphen', '/': 'sumSlash', ',': 'sumComma', ';': 'sumSemicolon' };
/** The most digits a whole-number setting takes: a number the draft can always hold. */
export const SETTING_DIGITS = 6;
/** The types whose empty value another column of the same record can stand in for; the others take a fixed value only (setup-pages.md section 9). */
export const IFEMPTY_COLUMN_TYPES = ['text', 'number', 'date', 'dateTime'];

/** A modifier's stored key: the one member it has. */
export function modKey(mod: ModDoc): string {
    return Object.keys(mod)[0] || '';
}
export function modSettings(mod: ModDoc): Record<string, unknown> {
    return mod[modKey(mod)] || {};
}
/** A modifier's name; in a menu Contains also says what it gives. */
export function modName(key: string, w: Record<string, string>, menu?: boolean): string {
    return w[menu && key === 'contains' ? 'modContains' : MOD_NAMES[key]] || key;
}
/**
 * A new modifier with the settings it starts with (setup-pages.md section 9): "0" for Fill's character, 1 for From
 * position, Space for Text before and Text after, Comma for Split, brackets for Text between, Minutes for the two
 * lengths, Subtract and Days for a date, and a fixed value of the type the value has there for If empty, use.
 */
export function newModifier(key: string, type: string): ModDoc {
    const start: Record<string, Record<string, unknown>> = {
        padleft: { character: '0' },
        substring: { from: 1 },
        before: { separator: ' ' },
        after: { separator: ' ' },
        between: { startsAfter: '(', endsBefore: ')' },
        split: { separator: ',' },
        duration: { unit: 'minutes' },
        map: { matches: [] },
        shift: { direction: 'subtract', unit: 'days' },
        end: { unit: 'minutes' },
        ifempty: type && type !== 'list' ? { fixed: type === 'duration' ? { type: type, unit: 'minutes' } : { type: type } } : {},
    };
    const mod: ModDoc = {};
    mod[key] = JSON.parse(JSON.stringify(start[key] || {})) as Record<string, unknown>;
    return mod;
}
/** Another modifier in the same place: its starting values, with the settings of the same name kept. Matches are not carried over, and Days stays with a date. */
export function changeModifier(before: ModDoc, key: string, type: string): ModDoc {
    if (modKey(before) === key) return before;
    const next = newModifier(key, type);
    const held = modSettings(before);
    const settings = next[key];
    (MOD_SETTINGS[key] || []).forEach((name) => {
        if (held[name] === undefined || name === 'matches' || name === 'anyOther' || name === 'fixed') return;
        if (name === 'unit' && held[name] === 'days' && key !== 'shift') return;
        settings[name] = held[name];
    });
    return next;
}
/** A modifier with one setting changed; a setting with nothing in it is left out. */
export function withSetting(mod: ModDoc, name: string, value: unknown): ModDoc {
    const key = modKey(mod);
    const settings = Object.assign({}, mod[key]);
    if (value === undefined || value === null) delete settings[name];
    else settings[name] = value;
    const next: ModDoc = {};
    next[key] = settings;
    return next;
}
/**
 * What a setting's box takes of a typed or pasted text. A whole number takes digits only, a character one character, a
 * number digits with one decimal mark and a minus sign. `refused` is the key of the sentence that says what the box
 * takes (not the sentence of an empty value: the value in the box is still valid); the box stays as it was.
 */
export function typedSetting(kind: string, text: string, before: string): { text: string; refused: string } {
    if (kind === 'whole') {
        const clean = text.replace(/\s/g, '');
        return /^\d*$/.test(clean) && clean.length <= SETTING_DIGITS ? { text: clean, refused: '' } : { text: before, refused: 'keyDigits' };
    }
    if (kind === 'character') return text.length <= 1 ? { text: text, refused: '' } : { text: before, refused: 'msCharacter' };
    if (kind === 'number') {
        const clean = text.replace(/\s/g, '').replace(',', '.');
        return /^-?\d{0,15}(\.\d{0,10})?$/.test(clean) ? { text: clean, refused: '' } : { text: before, refused: 'keyNumber' };
    }
    return { text: text, refused: '' };
}
/** A typed whole number as the draft holds it; nothing while the box is empty. */
export function wholeOf(text: string): number | undefined {
    return /^\d+$/.test(text) ? Number(text) : undefined;
}
/** The separator's choice in its list: one of the five, or Other text (also while its text is not entered yet). */
export function separatorChoice(separator: unknown): string {
    return typeof separator === 'string' && SEPARATORS.indexOf(separator) >= 0 ? separator : 'other';
}
/** The modifiers as the check and the draft take them: a column of If empty, use that is not picked yet is held with no name on the page only, and left out here. */
export function modifiersForDraft(mods: ModDoc[]): ModDoc[] {
    return mods.map((mod) => {
        const column = modSettings(mod).column as PathDoc | undefined;
        if (modKey(mod) !== 'ifempty' || !column || column.column) return mod;
        return { ifempty: {} };
    });
}
export function setModifiers(config: Config, side: Side, key: string, mods: ModDoc[]): void {
    const before = valueOf(config, side, key);
    if (!before || !before.path) return;
    const value: ValueDoc = Object.assign({}, before);
    if (mods.length > 0) value.modifiers = mods;
    else delete value.modifiers;
    putValue(config, side, key, value);
}
/** The kinds of a chain, in order: the types at its places depend on these alone. */
export function kindsOf(mods: ModDoc[]): string {
    return mods.map(modKey).join(' ');
}
/** A value's chain in a check's answer; null when the answer has none for the place, or it is not whole. */
export function chainOf(value: Record<string, unknown>, place: string, modifiers: number): ChainDoc | null {
    const chains = value.chains as ChainDoc[] | undefined;
    if (!Array.isArray(chains)) return null;
    const found = chains.filter((one) => one && one.place === place);
    if (found.length !== 1) return null;
    const chain = found[0];
    if (!Array.isArray(chain.places) || chain.places.length !== modifiers + 1 || !Array.isArray(chain.modifiers)) return null;
    if (chain.places.filter((one) => !one || (one.takes !== undefined && !Array.isArray(one.takes)) || (one.type !== undefined && typeof one.type !== 'string')).length > 0) return null;
    if (chain.modifiers.filter((one) => !one || typeof one.modifier !== 'string' || !Array.isArray(one.worksOn)).length > 0) return null;
    if (chain.refused !== undefined && (!Array.isArray(chain.refused) || chain.refused.filter((one) => !one || typeof one.modifier !== 'string' || typeof one.code !== 'string').length > 0)) return null;
    return chain;
}
/** The steps of a value's sample, one for each modifier; null when the sample has no value for the place. */
export function sampleSteps(answer: FieldsAnswer | null, place: string): SampleStepDoc[] | null {
    const value = sampleValue(answer, place) as (SampleValueDoc & { steps?: SampleStepDoc[] }) | null;
    return value && Array.isArray(value.steps) ? value.steps : null;
}
/** A list of type words: "text or a number". */
export function typeWords(types: string[], w: Record<string, string>): string {
    return types.map((type) => (TYPE_WORDS[type] ? w[TYPE_WORDS[type]] : type)).join(' ' + w.or + ' ');
}
/**
 * The menu of modifiers for one place of a chain (Add modifier, and changing a modifier in place): every modifier in
 * its group; one the place does not take is greyed, and its group says why once. Which modifiers a place takes is the
 * server's answer. After a step in a wrong place the type is not known: nothing is offered, and the first group says
 * which step to fix (AGENTS.md section 0.1).
 */
export function modifierMenu(chain: ChainDoc, at: number, w: Record<string, string>, menu: boolean): MenuGroupModel[] {
    const place = chain.places[at];
    const takes = place && place.takes && place.type ? place.takes : null;
    let broken = 0;
    for (let i = 0; i < chain.places.length && !broken; i++) if (!chain.places[i].type) broken = i;
    return MOD_GROUPS.map((group, index) => {
        const options = group.keys.map((key): MenuOption => {
            const option: MenuOption = { key: key, label: modName(key, w, menu), disabled: !takes || takes.indexOf(key) < 0 };
            // A modifier with a reason of its own: one the value refuses whatever the type (Split into a list while another
            // part of the skill is a list), and If empty, use on a list, which goes above Split into a list.
            const note = refusedNote(chain, key, w) || (takes && option.disabled && key === 'ifempty' && place.type === 'list' ? w.menuIfEmptyAbove : '');
            if (note) {
                option.disabled = true;
                option.note = note;
            }
            return option;
        });
        if (!takes) return { heading: w[group.heading], reason: index === 0 ? w.menuNotKnown.replace('{step}', String(broken)) : '', options: options };
        const off = options.filter((option) => option.disabled && !option.note);
        const types: string[] = [];
        off.forEach((option) => {
            chain.modifiers.filter((one) => one.modifier === option.key).forEach((one) =>
                one.worksOn.forEach((type) => {
                    if (types.indexOf(type) < 0) types.push(type);
                }),
            );
        });
        const reason = off.length === 0 ? '' : (off.length === options.length ? w.menuAllWork : w.menuSomeWork).replace('{types}', typeWords(types, w)).replace('{here}', typeWords([place.type as string], w));
        return { heading: w[group.heading], reason: reason, options: options };
    });
}
/** Why a value refuses a modifier whatever the type at a place, in the user's language; empty when it does not. A code the page does not know shows the server's reason. */
export function refusedNote(chain: ChainDoc, key: string, w: Record<string, string>): string {
    const found = (chain.refused || []).filter((one) => one.modifier === key);
    if (found.length === 0) return '';
    return found[0].code === 'skill_second_list' ? w.skpSecondList : found[0].code === 'territory_one_value' ? w.trRefOneSplit : found[0].reason || '';
}
/** The menu with a search: the options whose name holds the text, in their groups; a group with none is left out. */
export function searchMenu(groups: MenuGroupModel[], typed: string): MenuGroupModel[] {
    const needle = typed.trim().toLowerCase();
    if (!needle) return groups;
    return groups.map((group) => Object.assign({}, group, { options: group.options.filter((option) => option.label.toLowerCase().indexOf(needle) >= 0) })).filter((group) => group.options.length > 0);
}
/** A unit inside a phrase: "1 day", "14 days". */
export function unitWord(unit: string, amount: number, w: Record<string, string>): string {
    const one = amount === 1;
    return unit === 'hours' ? (one ? w.unitHour : w.unitHours) : unit === 'days' ? (one ? w.unitDay : w.unitDays) : one ? w.unitMinute : w.unitMinutes;
}
/** A fixed value as a step's summary shows it: text in quotes, a length with its unit, a date written out, a choice with its label. */
export function fixedShown(fixed: FixedDoc | undefined, of: SummaryOf, w: Record<string, string>): string {
    if (!fixed || fixed.value === undefined || fixed.value === null || fixed.value === '') return '?';
    if (fixed.type === 'text') return w.quoted.replace('{text}', String(fixed.value));
    if (fixed.type === 'boolean') return fixed.value === true ? w.yes : w.no;
    if (fixed.type === 'duration') return String(fixed.value) + ' ' + unitWord(fixed.unit || 'minutes', Number(fixed.value), w);
    if (fixed.type === 'date' || fixed.type === 'dateTime') return shownText({ type: fixed.type, text: String(fixed.value) }, undefined, false, of.locale, w);
    if (fixed.type === 'choice') {
        const found = of.options.filter((option) => option.value === fixed.value);
        return String(fixed.value) + (found.length > 0 && found[0].label ? ' ' + found[0].label : '');
    }
    return String(fixed.value);
}
/** A step in the list: the modifier's name, with its settings in brackets ("Text before (space)", "Add or subtract time (14 days earlier)"). */
export function modSummary(mod: ModDoc, of: SummaryOf, w: Record<string, string>): string {
    const key = modKey(mod);
    const held = modSettings(mod);
    const text = (name: string): string => (held[name] === undefined || held[name] === null || held[name] === '' ? '?' : String(held[name]));
    const quote = (name: string): string => (text(name) === '?' ? '?' : w.quoted.replace('{text}', text(name)));
    const separator = (): string => (typeof held.separator === 'string' && SEP_SHORT[held.separator] ? w[SEP_SHORT[held.separator]] : quote('separator'));
    let more = '';
    if (key === 'replace') more = w.sumReplace.replace('{find}', quote('find')).replace('{with}', w.quoted.replace('{text}', typeof held.with === 'string' ? held.with : ''));
    else if (key === 'remove') more = quote('text');
    else if (key === 'contains') more = quote('lookFor');
    else if (key === 'padleft') more = w.sumFill.replace('{length}', text('length')).replace('{character}', quote('character'));
    else if (key === 'firstchars' || key === 'lastchars') more = text('characters');
    else if (key === 'substring') more = w.sumPart.replace('{from}', text('from')).replace('{length}', text('length'));
    else if (key === 'before' || key === 'after') more = separator();
    else if (key === 'split') more = w.sumAt.replace('{separator}', separator());
    else if (key === 'between') more = w.sumBetween.replace('{a}', quote('startsAfter')).replace('{b}', quote('endsBefore'));
    else if (key === 'duration') more = held.unit === 'hours' ? w.unitHours : w.unitMinutes;
    else if (key === 'map') {
        const count = Array.isArray(held.matches) ? held.matches.length : 0;
        more = (count === 1 ? w.sumMatchOne : w.sumMatches.replace('{count}', String(count))) + (held.anyOther ? ', ' + w.sumAnyOther : '');
    } else if (key === 'shift') more = (held.direction === 'add' ? w.sumLater : w.sumEarlier).replace('{amount}', text('amount')).replace('{unit}', unitWord(String(held.unit || 'days'), Number(held.amount), w));
    else if (key === 'end') more = (held.lengthColumn ? of.columnName({ steps: [], column: String(held.lengthColumn) }) : '?') + ', ' + (held.unit === 'hours' ? w.unitHours : w.unitMinutes);
    else if (key === 'ifempty') {
        const column = held.column as PathDoc | undefined;
        const add = held.add as { amount?: number; unit?: string } | undefined;
        if (column) {
            const name = column.column ? of.columnName(column) : '?';
            more = add && typeof add.amount === 'number' && add.amount > 0 ? w.sumPlus.replace('{column}', name).replace('{amount}', String(add.amount)).replace('{unit}', unitWord(of.type === 'date' ? 'days' : add.unit || 'hours', add.amount, w)) : name;
        } else more = fixedShown(held.fixed as FixedDoc | undefined, of, w);
    }
    return modName(key, w) + (more ? ' (' + more + ')' : '');
}

/** The page's sentence for a setting a modifier's problem names: the modifier's key, a point, the setting. */
export const SETTING_WORDS: Record<string, string> = {
    'replace.find': 'msFind', 'remove.text': 'msRemove', 'padleft.length': 'msLength', 'padleft.character': 'msCharacter', 'firstchars.characters': 'msCount', 'lastchars.characters': 'msCount',
    'substring.from': 'msFrom', 'substring.length': 'msLength', 'before.separator': 'msSeparator', 'after.separator': 'msSeparator', 'split.separator': 'msSeparator', 'between.startsAfter': 'msMarks', 'between.endsBefore': 'msMarks',
    'duration.unit': 'pickUnit', 'contains.lookFor': 'msLookFor', 'shift.direction': 'msDirection', 'shift.amount': 'msAmount', 'shift.unit': 'msShiftUnit', 'end.lengthColumn': 'msLengthColumn', 'end.unit': 'pickUnit',
    'ifempty.fixed': 'msUse', 'ifempty.unit': 'pickUnit', 'ifempty.add': 'msAddWhole',
};
/** The sentences of a modifier's own problems that name no setting, by code; their placeholders take the problem's parameters. */
export const MODIFIER_WORDS: Record<string, string> = { length_column_not_whole: 'msNotWhole', ifempty_unknown_choice: 'msIfUnknownChoice', ifempty_same_column: 'msIfSame', match_none: 'msMatchNone', match_to_not_set: 'msBecomes', match_other_not_set: 'msOtherBecomes', match_twice: 'msTwice' };
/**
 * A modifier's own problem in the user's language, as it reads at its setting in the dialog (AdapterModifiers.cs):
 * worded from its code and parameters; `type` is the type the value has at that step. A problem of the other column's
 * path has the fields' words; a code the page does not know, or one without a value it names, shows the server's sentence.
 */
export function modifierProblemText(problem: { code: string; kind?: string; sentence: string; parameters?: ProblemParameter[] }, type: string, w: Record<string, string>): string {
    const of = (name: string): string => parameterOf(problem.parameters, name);
    const typed = (name: string): string => (TYPE_WORDS[of(name)] ? w[TYPE_WORDS[of(name)]] : '');
    const filled = (key: string, values: Record<string, string>): string => {
        let missing = false;
        const text = w[key].replace(/\{(\w+)\}/g, (all, name: string) => {
            if (!values[name]) missing = true;
            return values[name] || '';
        });
        return missing ? problem.sentence : text;
    };
    const code = problem.code;
    if (code === 'modifier_wrong_place') {
        const works = of('worksOn').split(',');
        if (!MOD_NAMES[of('modifier')] || works.filter((one) => !TYPE_WORDS[one]).length > 0) return problem.sentence;
        const values = { modifier: modName(of('modifier'), w), worksOn: typeWords(works, w), step: of('moveAboveStep'), here: typed('here') };
        return of('moveAboveStep') ? filled('msWrongPlaceMove', values) : filled('msWrongPlace', values);
    }
    if (code === 'modifier_setting_missing' || code === 'modifier_setting_wrong') {
        const setting = of('modifier') + '.' + of('setting');
        const wrong = code === 'modifier_setting_wrong';
        if (setting === 'shift.unit' || (setting === 'ifempty.add' && !wrong)) return wrong || type === 'date' ? w.msDaysOnly : w.msShiftUnit;
        if (setting === 'ifempty.fixed' && wrong) return w.lengthBelowOne;
        if (setting === 'padleft.length' && wrong) return w.msFillLength;
        return SETTING_WORDS[setting] ? w[SETTING_WORDS[setting]] : problem.sentence;
    }
    if (code === 'ifempty_wrong_type') return filled('msIfWrongType', { gives: typed('gives'), needs: typed('needs') });
    if (code === 'ifempty_column_wrong_type') return filled('msIfColumnType', { gives: typed('gives'), needs: typed('needs') });
    if (code === 'match_wrong_type') return filled('msMatchType', { gives: typed('gives'), needs: typed('needs') });
    if (code === 'ifempty_fixed_only') return filled('msIfFixedOnly', { here: typed('here') });
    if (code === 'match_from_not_set') return type === 'choice' ? w.msPickCode : w.msEnterValue;
    if (MODIFIER_WORDS[code]) return filled(MODIFIER_WORDS[code], { columnName: of('columnName'), value: of('value') });
    return wordsFor(code, problem.parameters, w) || problem.sentence;
}
/** Where a modifier's problem shows in its settings: the setting it names, a match by its index ("match:1"), the matches, Any other value; empty for the modifier itself. */
export function problemSetting(problem: { code: string; parameters?: ProblemParameter[] }): string {
    if (problem.code === 'modifier_wrong_place') return '';
    const setting = parameterOf(problem.parameters, 'setting');
    if (setting) return setting;
    const match = parameterOf(problem.parameters, 'match');
    if (match) return 'match:' + match;
    return problem.code === 'match_none' ? 'matches' : problem.code === 'match_other_not_set' ? 'anyOther' : '';
}
/** What holds Done back: a problem at one of the value's modifiers, or the final value's type; the first step first. */
export function chainBlocks(problems: Problem[], place: string): Problem[] {
    const found = problems.filter((problem) => problem.place.indexOf(place + '/modifiers') === 0 || (problem.place === place && problem.code === 'wrong_type'));
    const order = (problem: Problem): number => modifierStep(problem.place) || 100000;
    return found.slice().sort((a, b) => order(a) - order(b));
}
/** The footer's note beside Done: the first thing to do. Move a step, remove a step, fix or finish a step, or make the final value the type needed. */
export function doneNote(blocking: Problem[], w: Record<string, string>): string {
    if (blocking.length === 0) return '';
    const first = blocking[0];
    const step = modifierStep(first.place);
    if (step > 0) {
        const above = parameterOf(first.parameters, 'moveAboveStep');
        if (first.code === 'modifier_wrong_place') return above ? w.noteMove.replace('{step}', String(step)).replace('{above}', above) : w.noteRemove.replace('{step}', String(step));
        return (first.kind === 'toSet' ? w.noteFinish : w.noteFix).replace('{step}', String(step));
    }
    const add = parameterOf(first.parameters, 'add');
    const remove = parameterOf(first.parameters, 'remove');
    if (MOD_NAMES[add]) return w.noteAdd.replace('{modifier}', modName(add, w));
    if (MOD_NAMES[remove]) return w.noteRemoveMod.replace('{modifier}', modName(remove, w));
    const needs = parameterOf(first.parameters, 'needs').split(',')[0];
    return TYPE_WORDS[needs] ? w.noteMake.replace('{needs}', w[TYPE_WORDS[needs]]) : first.sentence;
}
/** The final value's type problem as the dialog's Final value row says it: what the value gives and what the field needs. */
export function finalTypeText(problem: Problem, fieldLabel: string, w: Record<string, string>): string {
    const gives = TYPE_WORDS[parameterOf(problem.parameters, 'gives')];
    const needs = parameterOf(problem.parameters, 'needs').split(',');
    if (!gives || needs.filter((type) => !TYPE_WORDS[type]).length > 0) return problem.sentence;
    return w.wrongType.replace('{gives}', w[gives]).replace('{field}', fieldLabel).replace('{needs}', typeWords(needs, w));
}
/** A match's source value as its box shows it. */
export function matchText(from: FixedDoc | undefined): string {
    return from && from.value !== undefined && from.value !== null ? String(from.value) : '';
}
/** A typed or picked source value as the draft holds it, of the type the value has at the step; no value while the text is not one yet. */
export function matchFrom(type: string, text: string): FixedDoc {
    const from: FixedDoc = { type: type };
    if (type === 'number') {
        if (/^-?\d+(\.\d+)?$/.test(text)) from.value = Number(text);
    } else if (type === 'choice') {
        if (/^-?\d+$/.test(text)) from.value = Number(text);
    } else if (type === 'boolean') {
        if (text === 'true' || text === 'false') from.value = text === 'true';
    } else if (text) from.value = text;
    return from;
}
/** Match values with one more match for a value that has none ("Add a match"): the value, with what it becomes still to enter. `row` is that match. */
export function withMatch(mods: ModDoc[], step: number, unmatched: FixedDoc): { mods: ModDoc[]; row: number } {
    const mod = mods[step];
    if (!mod || modKey(mod) !== 'map') return { mods: mods, row: -1 };
    const matches = ((modSettings(mod).matches as MatchDoc[] | undefined) || []).slice();
    let row = -1;
    matches.forEach((match, index) => {
        if (row < 0 && match.from && match.from.type === unmatched.type && match.from.value === unmatched.value) row = index;
    });
    if (row < 0) {
        matches.push({ from: { type: unmatched.type, value: unmatched.value }, to: '' });
        row = matches.length - 1;
    }
    const next = mods.slice();
    next[step] = withSetting(mod, 'matches', matches);
    return { mods: next, row: row };
}
/** A value as the dialog shows it, each space marked with a dot (·), so a space at either end can be seen. */
export function dotted(text: string): string {
    return text.replace(/ /g, '·');
}

// ------------------------------------------------------------ filters (setup-pages.md sections 7.1, 8.1 and 10)
// The page holds no filter logic (decision D1). Which columns a condition can compare, the operators a column takes,
// the kind of value and the values offered come from chr_AdapterDescribe (part `condition`, one call for each column
// picked); whether a line is right and how many records match
// come from chr_AdapterCheckDraft (the scopes `resources.which` and `work.which`). The rules here are the page's own:
// the shape of the draft, the order of entry (what a pick clears), that a part still empty says so at once, what a
// number's box takes as it is typed, the summary lines, and the words for each code.
export type CondDoc = { column?: PathDoc; operator?: string; value?: FixedDoc; values?: FixedDoc[] };
export type GroupDoc = { join?: string; conditions?: CondDoc[] };
export type ItemDoc = { condition?: CondDoc; group?: GroupDoc };
export type FilterDoc = { use: string; join?: string; items?: ItemDoc[] };
export type OperatorDoc = { operator: string; takes: string };
export type OptionDoc = { value: number | boolean; label: string };
/** What a filter line needs once its column is picked, as chr_AdapterDescribe answers it (ConditionSupport). */
export type ConditionDoc = { displayName: string; refused?: string; refusedCode?: string; value?: string; whole?: boolean; operators?: OperatorDoc[]; options?: OptionDoc[]; target?: string; records?: RecordRef[]; picked?: RecordRef[]; found?: string[]; foundMore?: boolean };
export type ConditionRead = { state: ReadState; support: ConditionDoc | null; failure: Failure | null };
/** Each column's condition support, read once and kept for the visit, by its table and path (conditionKey). */
export type Conditions = Record<string, ConditionRead | undefined>;
/** One answer of the check of a Which section. `matching` and `total` are each null until their count has ended. */
export type WhichAnswer = { toSet: number; toFix: number; problems: Problem[]; matching: number | null; total: number | null; first: RecordRef[]; continuation: string };
/** A Which section's check on the page. `key` is the filter it was asked for (whichKey): an answer for another filter is never shown. */
export type WhichCheck = { state: ReadState; key: string; answer: WhichAnswer | null; failure: Failure | null };
/** A line's place in a filter: its item, and inside a group its condition (`inner` is -1 for a line of the filter itself). */
export type LineAt = { item: number; inner: number };
export type LineNeed = { part: 'column' | 'operator' | 'value'; key: string };

export const NO_WHICH: WhichCheck = { state: 'idle', key: '', answer: null, failure: null };
export const OPERATOR_WORDS: Record<string, string> = { equals: 'opEquals', notEquals: 'opNotEquals', in: 'opIn', startsWith: 'opStartsWith', lessThan: 'opLessThan', atMost: 'opAtMost', greaterThan: 'opGreaterThan', atLeast: 'opAtLeast', empty: 'opEmpty', notEmpty: 'opNotEmpty' };
export const VALUE_KINDS = ['text', 'number', 'date', 'boolean', 'choice', 'record'];
export const TAKES = ['none', 'one', 'list'];
/** A number's box takes this many digits before the decimal mark, and after it. */
export const NUMBER_DIGITS = 15;
export const NUMBER_DECIMALS = 10;
/** "is one of" shows its values as check boxes up to this many; beyond it, as one list with check marks. */
export const CHECKS_SHOWN = 8;

export function filterPlace(side: Side): string {
    return '/' + side + '/filter';
}
/** A table's Which filter as the draft holds it; null is "All records" (a draft with no filter). */
export function filterOf(config: Config, side: Side): FilterDoc | null {
    const held = ((config[side] || {}) as Record<string, unknown>).filter as FilterDoc | undefined;
    return held && typeof held.use === 'string' ? held : null;
}
export function putFilter(config: Config, side: Side, filter: FilterDoc | null): void {
    const holder = (config[side] || {}) as Record<string, unknown>;
    if (filter) holder.filter = filter;
    else delete holder.filter;
    if (Object.keys(holder).length > 0) config[side] = holder;
    else delete config[side];
}
export function isMatching(filter: FilterDoc | null): boolean {
    return !!filter && filter.use === 'matching';
}
export function filterItems(filter: FilterDoc | null): ItemDoc[] {
    return filter && Array.isArray(filter.items) ? filter.items : [];
}
export function groupLines(item: ItemDoc): CondDoc[] {
    return item.group && Array.isArray(item.group.conditions) ? item.group.conditions : [];
}
/**
 * "All records" or "Only records that match" (setup-pages.md section 10, Start). Only … that match adds one empty line,
 * under "All of these". All records keeps the lines for a change of mind; with nothing entered in them the draft holds
 * no filter, as before the builder looked.
 */
export function withUse(filter: FilterDoc | null, use: string): FilterDoc | null {
    const items = filterItems(filter);
    const join = (filter && filter.join) || 'all';
    if (use === 'matching') return { use: 'matching', join: join, items: items.length > 0 ? items : [{ condition: {} }] };
    const entered = items.filter((item) => (item.group ? groupLines(item).filter((line) => !!line.column).length > 0 : !!(item.condition && item.condition.column))).length > 0;
    return entered ? { use: 'all', join: join, items: items } : null;
}
/** "All of these" or "Any of these": of the filter (`group` is -1), or of one group. */
export function withJoin(filter: FilterDoc, group: number, join: string): FilterDoc {
    if (group < 0) return Object.assign({}, filter, { join: join });
    return Object.assign({}, filter, { items: filterItems(filter).map((item, index) => (index === group && item.group ? { group: Object.assign({}, item.group, { join: join }) } : item)) });
}
/** A new empty line: at the end of the filter (`group` is -1), or of one group. */
export function addLine(filter: FilterDoc, group: number): FilterDoc {
    const items = filterItems(filter);
    if (group < 0) return Object.assign({}, filter, { items: items.concat([{ condition: {} }]) });
    return Object.assign({}, filter, { items: items.map((item, index) => (index === group && item.group ? { group: Object.assign({}, item.group, { conditions: groupLines(item).concat([{}]) }) } : item)) });
}
/** A new group starts as "Any of these" with one empty line. */
export function addGroup(filter: FilterDoc): FilterDoc {
    return Object.assign({}, filter, { items: filterItems(filter).concat([{ group: { join: 'any', conditions: [{}] } }]) });
}
export function removeLine(filter: FilterDoc, at: LineAt): FilterDoc {
    const items = filterItems(filter);
    if (at.inner < 0) return Object.assign({}, filter, { items: items.filter((item, index) => index !== at.item) });
    return Object.assign({}, filter, { items: items.map((item, index) => (index === at.item && item.group ? { group: Object.assign({}, item.group, { conditions: groupLines(item).filter((line, inner) => inner !== at.inner) }) } : item)) });
}
export function deleteGroup(filter: FilterDoc, group: number): FilterDoc {
    return Object.assign({}, filter, { items: filterItems(filter).filter((item, index) => index !== group) });
}
/** Ungroup: the group's lines take its place, as lines of the filter. */
export function ungroup(filter: FilterDoc, group: number): FilterDoc {
    const out: ItemDoc[] = [];
    filterItems(filter).forEach((item, index) => {
        if (index === group && item.group) groupLines(item).forEach((line) => out.push({ condition: line }));
        else out.push(item);
    });
    return Object.assign({}, filter, { items: out });
}
export function lineOf(filter: FilterDoc | null, at: LineAt): CondDoc | null {
    const item = filterItems(filter)[at.item];
    if (!item) return null;
    return at.inner < 0 ? item.condition || null : groupLines(item)[at.inner] || null;
}
export function withLine(filter: FilterDoc, at: LineAt, line: CondDoc): FilterDoc {
    return Object.assign({}, filter, {
        items: filterItems(filter).map((item, index) => {
            if (index !== at.item) return item;
            if (at.inner < 0) return { condition: line };
            return { group: Object.assign({}, item.group, { conditions: groupLines(item).map((one, inner) => (inner === at.inner ? line : one)) }) };
        }),
    });
}
/** Every line of a filter, in the order it shows. */
export function linesOf(filter: FilterDoc | null): { at: LineAt; line: CondDoc }[] {
    const out: { at: LineAt; line: CondDoc }[] = [];
    filterItems(filter).forEach((item, index) => {
        if (item.group) groupLines(item).forEach((line, inner) => out.push({ at: { item: index, inner: inner }, line: line }));
        else out.push({ at: { item: index, inner: -1 }, line: item.condition || {} });
    });
    return out;
}
/** A line's place as the server names it, under the filter's place. */
export function linePlace(place: string, at: LineAt): string {
    return place + '/items/' + at.item + (at.inner < 0 ? '/condition' : '/group/conditions/' + at.inner);
}
export function conditionKey(table: string, path: PathDoc): string {
    return table + '|' + canonical(path);
}
// ---- the order of entry (setup-pages.md section 10)
/** Changing the column clears the operator and the value. */
export function withColumn(line: CondDoc, path: PathDoc): CondDoc {
    return line.column && canonical(line.column) === canonical(path) ? line : { column: path };
}
/** What an operator compares with, as the server says for the column: none, one or list; '' while that is not read. */
export function takesOf(support: ConditionDoc | null, operator: string | undefined): string {
    const found = support && support.operators ? support.operators.filter((one) => one.operator === operator) : [];
    return found.length > 0 ? found[0].takes : '';
}
/** Picking an operator. Switching to or from "is one of" clears the value, and an operator that takes no value holds none. */
export function withOperator(line: CondDoc, operator: string, takes: string, before: string): CondDoc {
    const next: CondDoc = { column: line.column, operator: operator };
    if (takes === 'one' && before === 'one' && line.value) next.value = line.value;
    if (takes === 'list' && before === 'list' && line.values) next.values = line.values;
    return next;
}
/** One value; a value not entered yet (no `value`) leaves the line without one. */
export function withValue(line: CondDoc, fixed: FixedDoc | null): CondDoc {
    const next: CondDoc = { column: line.column, operator: line.operator };
    if (fixed && fixedText(fixed) !== '') next.value = fixed;
    return next;
}
export function withValues(line: CondDoc, values: FixedDoc[]): CondDoc {
    const next: CondDoc = { column: line.column, operator: line.operator };
    if (values.length > 0) next.values = values;
    return next;
}
/** A list of values with one added at its end, or taken out. */
export function toggledValue(values: FixedDoc[] | undefined, fixed: FixedDoc, on: boolean): FixedDoc[] {
    const rest = (values || []).filter((one) => canonical(one) !== canonical(fixed));
    return on ? rest.concat([fixed]) : rest;
}
export function picksValue(kind: string | undefined): boolean {
    return kind === 'choice' || kind === 'boolean' || kind === 'record';
}
/**
 * The part of a line that is still empty, in the order of entry, and the key of the sentence that says what to pick:
 * the line shows it at once, before the server's check answers. Whether the operator takes a value is the server's
 * answer for the column; while that is not read, a value is not asked for.
 */
export function lineNeed(line: CondDoc, support: ConditionDoc | null): LineNeed | null {
    if (!line.column) return { part: 'column', key: 'pickAColumn' };
    if (support && support.refused) return null;
    if (!line.operator) return { part: 'operator', key: 'needOperator' };
    const takes = takesOf(support, line.operator);
    if (takes === 'one' && (!line.value || fixedText(line.value) === '')) return { part: 'value', key: picksValue(support ? support.value : '') ? 'needPickValue' : 'needEnterValue' };
    if (takes === 'list' && (!line.values || line.values.length === 0)) return { part: 'value', key: 'needValues' };
    return null;
}
/** The problems at one line: its column, its operator or its value. */
export function lineProblems(problems: Problem[], place: string): Problem[] {
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** The part of a line a problem is at. */
export function problemPart(problem: Problem, place: string): 'column' | 'operator' | 'value' | '' {
    const rest = problem.place.slice(place.length);
    return rest.indexOf('/column') === 0 ? 'column' : rest.indexOf('/operator') === 0 ? 'operator' : rest.indexOf('/value') === 0 ? 'value' : '';
}
/** What a number's box takes of a typed or pasted text: digits, a minus sign first, and one decimal mark unless the column holds whole numbers. */
export function typedNumber(text: string, before: string, whole: boolean): { text: string; refused: string } {
    const clean = text.replace(/\s/g, '').replace(',', '.');
    const fits = whole ? new RegExp('^-?\\d{0,' + NUMBER_DIGITS + '}$') : new RegExp('^-?\\d{0,' + NUMBER_DIGITS + '}(\\.\\d{0,' + NUMBER_DECIMALS + '})?$');
    return fits.test(clean) ? { text: clean, refused: '' } : { text: before, refused: whole ? 'fixedWhole' : 'keyNumber' };
}
/** A whole number written with the user's group separator (2,147,483,647); any other text as it is. */
export function groupedNumber(text: string, locale: string | undefined): string {
    return locale && /^-?\d+$/.test(text) ? new Intl.NumberFormat(locale).format(Number(text)) : text;
}
/**
 * Dark or light, from a background colour as the browser resolves it (#rrggbb, #rgb or rgb()), by its lightness; ''
 * when the colour cannot be read. The page is not told its host's theme: a date input takes its colour scheme from this.
 */
export function schemeOf(color: string): string {
    const text = color.trim();
    let parts: number[] | null = null;
    const hex = /^#([0-9a-f]{6}|[0-9a-f]{3})$/i.exec(text);
    if (hex) {
        const six = hex[1].length === 3 ? hex[1].replace(/(.)/g, '$1$1') : hex[1];
        parts = [0, 2, 4].map((at) => parseInt(six.slice(at, at + 2), 16));
    }
    const rgb = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)/i.exec(text);
    if (rgb) parts = [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
    if (!parts) return '';
    // The sRGB weights on the stored values: enough to tell a dark surface from a light one.
    return (0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2]) / 255 < 0.5 ? 'dark' : 'light';
}
/** A choice's or a Yes/No value as its list shows it: a choice with its code before its label, as the prototype does. */
export function optionText(option: OptionDoc): string {
    return typeof option.value === 'number' ? option.value + ' ' + option.label : option.label;
}
/** The value a picked option stores: a choice's code, or Yes or No. */
export function optionFixed(option: OptionDoc): FixedDoc {
    return { type: typeof option.value === 'number' ? 'choice' : 'boolean', value: option.value };
}

// ---- the server's answers
/**
 * What chr_AdapterDescribe says of a picked column (part `condition`) as the page reads it; null when it lacks what the
 * line draws, which is a failed read and never a column with no operators (AGENTS.md section 0.1).
 */
export function conditionOf(value: Record<string, unknown>): ConditionDoc | null {
    const held = value.condition as ConditionDoc | undefined;
    if (!held || typeof held.displayName !== 'string') return null;
    if (held.refused !== undefined || held.refusedCode !== undefined) return typeof held.refused === 'string' && !!held.refused ? { displayName: held.displayName, refused: held.refused, refusedCode: held.refusedCode } : null;
    if (VALUE_KINDS.indexOf(held.value || '') < 0 || !Array.isArray(held.operators) || held.operators.length === 0) return null;
    if (held.operators.filter((one) => !one || typeof one.operator !== 'string' || TAKES.indexOf(one.takes) < 0).length > 0) return null;
    if (held.whole !== undefined && typeof held.whole !== 'boolean') return null;
    if (held.value === 'choice' || held.value === 'boolean') {
        if (!Array.isArray(held.options) || held.options.filter((one) => !one || typeof one.label !== 'string' || typeof one.value !== (held.value === 'choice' ? 'number' : 'boolean')).length > 0) return null;
    }
    if (held.value === 'record' && (!isRecordList(held.records) || (held.picked !== undefined && !isRecordList(held.picked)))) return null;
    if (held.value === 'text') {
        if (!Array.isArray(held.found) || held.found.filter((one) => typeof one !== 'string').length > 0) return null;
        if (held.foundMore !== undefined && typeof held.foundMore !== 'boolean') return null;
    }
    return held;
}
/**
 * The check's answer for a Which section as the page reads it; null when it lacks what the page draws, which is a failed
 * check and never a count (AGENTS.md section 0.1). With a problem there is no count; with none the answer counts, and
 * holds both numbers once it has no continuation.
 */
export function whichAnswerOf(value: Record<string, unknown>, side: Side): WhichAnswer | null {
    const status = (value.status || {}) as { toSet?: unknown; toFix?: unknown };
    const problems = value.setupProblems as Problem[];
    const next = value.continuation;
    if (typeof status.toSet !== 'number' || typeof status.toFix !== 'number' || !Array.isArray(problems)) return null;
    if (next !== undefined && (typeof next !== 'string' || !next)) return null;
    if (problems.filter((one) => !one || typeof one.code !== 'string' || typeof one.place !== 'string' || typeof one.sentence !== 'string' || (one.kind !== 'toSet' && one.kind !== 'toFix')).length > 0) return null;
    if (status.toSet + status.toFix !== problems.length) return null;
    const matches = ((value.matches || {}) as Record<string, { matching?: unknown; total?: unknown; first?: unknown } | undefined>)[side];
    if (problems.length > 0) return matches || next !== undefined ? null : { toSet: status.toSet, toFix: status.toFix, problems: problems, matching: null, total: null, first: [], continuation: '' };
    if (!matches) return null;
    if (matches.matching !== undefined && typeof matches.matching !== 'number') return null;
    if (matches.total !== undefined && typeof matches.total !== 'number') return null;
    if (matches.first !== undefined && !isRecordList(matches.first)) return null;
    if (next === undefined && (typeof matches.matching !== 'number' || typeof matches.total !== 'number')) return null;
    return { toSet: 0, toFix: 0, problems: [], matching: typeof matches.matching === 'number' ? matches.matching : null, total: typeof matches.total === 'number' ? matches.total : null, first: (matches.first as RecordRef[]) || [], continuation: typeof next === 'string' ? next : '' };
}
/** What a Which section's check reads: the two tables and the table's filter. */
export function whichKey(side: Side, config: Config): string {
    return canonical({ resourceTable: config.resourceTable, workTable: config.workTable, filter: filterOf(config, side) });
}
/**
 * A Which section's state and counts. "All records" is a stated choice and complete: Done. With conditions, To fix and
 * To set are the server's; Done once the count has ended; Not checked after a failed check; no state while the check
 * of the filter as it stands has not answered.
 */
export function whichState(filter: FilterDoc | null, check: WhichCheck, key: string): { kind: StateKind | ''; toSet: number; toFix: number } {
    if (!isMatching(filter)) return { kind: 'done', toSet: 0, toFix: 0 };
    if (check.key !== key) return { kind: '', toSet: 0, toFix: 0 };
    if (check.state === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0 };
    const answer = check.answer;
    if (!answer) return { kind: '', toSet: 0, toFix: 0 };
    if (answer.toFix > 0) return { kind: 'fix', toSet: answer.toSet, toFix: answer.toFix };
    if (answer.toSet > 0) return { kind: 'set', toSet: answer.toSet, toFix: 0 };
    return { kind: check.state === 'done' && answer.matching !== null && answer.total !== null ? 'done' : '', toSet: 0, toFix: 0 };
}
/** What the rail says of Which: "All records", "n of m {records}", that the conditions are not finished, that the matches were not counted after a failed check, or nothing while it is counted. */
export function whichSummary(filter: FilterDoc | null, check: WhichCheck, key: string, records: string, w: Record<string, string>): string {
    if (!isMatching(filter)) return w.allRecords;
    const state = whichState(filter, check, key);
    if (state.kind === 'fix' || state.kind === 'set') return w.conditionsNotFinished;
    if (state.kind === 'unchecked') return w.matchesNotCounted;
    const answer = check.answer;
    if (state.kind !== 'done' || !answer) return '';
    return w.whichCount.replace('{matching}', String(answer.matching)).replace('{total}', String(answer.total)).replace('{records}', records);
}
/** The first wrong line of a Which filter: a To fix problem of the check of the filter as it stands. Nothing is saved until it is fixed. */
export function whichWrong(filter: FilterDoc | null, check: WhichCheck, key: string): Problem | null {
    if (!isMatching(filter) || check.key !== key || !check.answer) return null;
    const wrong = check.answer.problems.filter((problem) => problem.kind === 'toFix');
    return wrong.length > 0 ? wrong[0] : null;
}

// ---- words for each code the filter's check gives (AdapterFilters.cs), and the path codes it shares with a field's column
export const FILTER_WORDS: Record<string, string> = {
    filter_no_line: 'fNoLine',
    filter_join_not_set: 'fJoinNotSet',
    filter_group_empty: 'fGroupEmpty',
    condition_column_not_set: 'pickAColumn',
    condition_operator_not_set: 'needOperator',
    condition_value_not_set: 'needEnterValue',
    column_calculated: 'cfCalculated',
    column_text_too_long: 'cfTooLong',
    column_holds_several_values: 'cfSeveral',
    condition_operator_not_taken: 'cOperatorNotTaken',
    condition_value_not_taken: 'cValueNotTaken',
    condition_value_wrong_type: 'cValueWrongType',
    condition_value_not_whole: 'cValueNotWhole',
    condition_value_out_of_range: 'cvTooLarge',
    condition_choice_not_found: 'cChoiceGone',
    filter_too_many_joins: 'fTooManyJoins',
    filter_too_large: 'fTooLarge',
};
export const FILTER_REFUSALS = ['column_calculated', 'column_text_too_long', 'column_holds_several_values'];
export function filterCodeKnown(code: string | undefined): boolean {
    return !!code && (!!FILTER_WORDS[code] || codeKnown(code));
}
/** Why a filter cannot compare a column, as the picker says it under the column; the server's sentence for a code the page does not know. */
export function filterRefusal(code: string | undefined, sentence: string | undefined, w: Record<string, string>): string {
    return code && FILTER_REFUSALS.indexOf(code) >= 0 ? w[FILTER_WORDS[code]] : wordsFor(code, undefined, w) || sentence || '';
}
/**
 * A filter's problem in the user's language, from its code and parameters, as it reads under its line. A value not set
 * says to pick or to enter by the column's kind; a code the page does not know, or a known one without a value it
 * names, shows the server's sentence. `locale` writes a range's whole numbers with the user's group separator.
 */
export function filterProblemText(problem: Problem, w: Record<string, string>, locale?: string): string {
    const code = problem.code;
    const held = problem.parameters;
    const filled = (key: string): string => {
        let missing = false;
        const text = w[key].replace(/\{(\w+)\}/g, (all, name: string) => {
            const value = parameterOf(held, name);
            if (!value) missing = true;
            return value;
        });
        return missing ? '' : text;
    };
    if (code === 'condition_value_not_set') return /\/values$/.test(problem.place) ? w.needValues : picksValue(parameterOf(held, 'kind')) ? w.needPickValue : w.needEnterValue;
    if (FILTER_REFUSALS.indexOf(code) >= 0) {
        const max = parameterOf(held, 'max');
        return (code === 'column_text_too_long' && max ? w.cfTooLongMax.replace('{max}', max) : w[FILTER_WORDS[code]]) + ' ' + w.pickAnother;
    }
    if (code === 'condition_operator_not_taken') {
        const operator = OPERATOR_WORDS[parameterOf(held, 'operator')];
        const name = parameterOf(held, 'columnName');
        return operator && name ? w.cOperatorNotTaken.replace('{columnName}', name).replace('{operator}', w[operator]) : problem.sentence;
    }
    if (code === 'condition_value_out_of_range') {
        const min = parameterOf(held, 'min');
        const max = parameterOf(held, 'max');
        const day = /^(\d{4})-\d{2}-\d{2}$/;
        const first = day.exec(min);
        const last = day.exec(max);
        // A date's range reads by its years.
        if (first && last) return w.cvDateRange.replace('{min}', first[1]).replace('{max}', last[1]);
        if (min && max) return w.coordinateRange.replace('{min}', groupedNumber(min, locale)).replace('{max}', groupedNumber(max, locale));
    }
    const key = FILTER_WORDS[code];
    if (key) return filled(key) || problem.sentence;
    return wordsFor(code, held, w) || problem.sentence;
}

// ------------------------------------------------------------ Review and Activate (setup-pages.md sections 3 and 11)
// Review draws what chr_AdapterCheckDraft answers for the whole draft (scope `draft`) and works nothing out itself
// (decision D1): what is left to set or fix, the ready counts, the record problems by cause, what the draft changes
// against the active setup, a page of a table's records and one record. Whether the draft can be activated is the
// server's answer, and chr_AdapterActivate checks everything again. The rules here are the page's own: that an answer
// is read whole or not at all, where a problem's place leads, and the words for each line, in the user's language.
export type SaidTable = { logicalName: string; displayName: string; missing?: boolean };
export type PathSaidDoc = { path: PathDoc; stepNames: string[]; displayName: string; missing?: boolean };
export type ModSaidDoc = { modifier: ModDoc; column?: PathSaidDoc; fromLabels?: string[] };
export type ValueSaidDoc = { column?: PathSaidDoc; fixed?: FixedDoc; written?: boolean; modifiers?: ModSaidDoc[]; endDateIncluded?: boolean };
export type LabelledDoc = { value: FixedDoc; label?: string; missing?: boolean };
export type CondSaidDoc = { column?: PathSaidDoc; operator?: string; values?: LabelledDoc[] };
export type FilterSaidDoc = { join?: string; items: { condition?: CondSaidDoc; group?: { join?: string; conditions: CondSaidDoc[] } }[] };
/** One setting as the server says it, as data (SettingSaid): the page words it. */
/** An availability source as the server says it (SourceSaid): its table and the lookups to it, which rows count, Starts, Ends and what a row means. */
export type SourceSaidDoc = { table?: SaidTable; lookupNames?: string[]; lookupName?: string; everyResource?: boolean; filter?: FilterSaidDoc; starts?: ValueSaidDoc; ends?: ValueSaidDoc; means?: string; decides?: { column?: PathSaidDoc; matches?: MatchDoc[]; fromLabels?: string[]; anyOther?: { to?: string } } };
export type SaidDoc = { kind: string; mode?: string; table?: SaidTable; on?: boolean; multiplier?: number; minutes?: number; endLocation?: string; value?: ValueSaidDoc; filter?: FilterSaidDoc; usualHours?: HoursDoc; break?: BreakDoc; source?: SourceSaidDoc; skill?: SkillSaidDoc; preference?: PreferenceSaidDoc; territory?: TerritorySaidDoc; choice?: string };
export type ChangeDoc = { place: string; step: string; setting: string; field?: string; was?: SaidDoc; now?: SaidDoc };
export type ChangesDoc = { modeChanged: boolean; settings: ChangeDoc[] };
/** Why one record is not ready (RecordCause): the cause of a record problem group. */
export type CauseDoc = { code: string; sentence: string; field: string; place: string; parameters?: ProblemParameter[]; unmatched?: FixedDoc; fixes: string[]; match?: { place: string; from: FixedDoc }; warning?: boolean };
/** One value of a list line (RecordLineValue): the final value of a field a column shows, or why it is not read. */
export type LineValueDoc = { place: string; final: ShownValue; problem?: SampleProblemDoc };
export type RecordLineDoc = { id: string; name: string; status: string; causes: CauseDoc[]; skills?: number; preferences?: { preferred: number; excluded: number }; territories?: { worksIn: number; prefers: number; doesntWorkIn: number }; territory?: TerritoryDoc; values?: LineValueDoc[] };
/** A page of a table's records. `named` and `matching` are null on a page after the first, and while they are counted (`continuation`). */
export type RecordPage = { records: RecordLineDoc[]; next: string; named: number | null; matching: number | null; waiting: boolean; blocked: boolean; continuation: string };
export type RecordDetailDoc = { record: RecordRef; status: string; causes: CauseDoc[]; values: SampleValueDoc[]; skills?: SkillLineDoc[]; preferences?: PreferenceResultDoc; territories?: TerritoryResultDoc };
/** The whole draft's check as the page reads it. A table's count is null while a setup problem remains: whether a record is ready is then not known. */
export type ReviewAnswer = { canActivate: boolean; toSet: number; toFix: number; problems: Problem[]; counts: Record<Side, ReadyDoc | null>; groups: ProblemGroup[]; changes: ChangesDoc | null; continuation: string };
/** The whole draft's check on the page. `key` is the draft it was asked for. */
export type WholeCheck = { state: ReadState; key: string; answer: ReviewAnswer | null; failure: Failure | null };
/** Where a problem's place leads: a field of Connect, a table step's Which section, or a field of a table step with the modifier to open (-1 for none). */
export type PlaceTarget = { kind: 'connect'; field: string } | { kind: 'which'; side: Side } | { kind: 'field'; side: Side; field: string; step: number } | { kind: 'availability'; source: number } | { kind: 'skills'; side: SkillSide; source: number; part: number; step: number } | { kind: 'preferences'; index: number; part: string } | { kind: 'territories'; side: Side; index: number; part: string; step: number };
/** Review's status line: its tone, its sentence, and whether a link goes to the one thing left or to the first of several. */
export type ReviewLine = { tone: 'bad' | 'neutral' | 'warn' | 'good'; text: string; link: '' | 'only' | 'first' };
/** A refused activation as the page says it: the sentence, and the place of the first problem when the server named one. */
export type Refusal = { code: string; text: string; place: string };
/** The filters over one table's list of All records: the start of the name, the status, and the cause a link opened it on. */
export type ListFilter = { text: string; status: string; cause: CauseDoc | null };

export const NO_WHOLE: WholeCheck = { state: 'idle', key: '', answer: null, failure: null };
export const NO_FILTER: ListFilter = { text: '', status: '', cause: null };
export const MODE_WORDS: Record<string, string> = { none: 'modeNone', fixedDate: 'modeFixed', dateRange: 'modeRange' };
export const RECORD_STATUSES = ['ready', 'notReady', 'waiting'];
/** A list of All records holds five records for each page (setup-pages.md section 11). */
export const LIST_COUNT = 5;

export function setupProblemsReadable(problems: unknown): boolean {
    return Array.isArray(problems) && (problems as Problem[]).filter((one) => !one || typeof one.code !== 'string' || typeof one.place !== 'string' || typeof one.sentence !== 'string' || (one.kind !== 'toSet' && one.kind !== 'toFix')).length === 0;
}
/**
 * The check's answer for the whole draft as the page reads it; null when it lacks what Review draws, which is a failed
 * check and never "ready" (AGENTS.md section 0.1). With nothing left to set or fix and no continuation it counts both
 * tables; "can activate" with a problem left, or while the records are still read, is not an answer.
 */
export function reviewAnswerOf(value: Record<string, unknown>): ReviewAnswer | null {
    const status = (value.status || {}) as { canActivate?: unknown; toSet?: unknown; toFix?: unknown };
    const problems = value.setupProblems as Problem[];
    const next = value.continuation;
    if (typeof status.canActivate !== 'boolean' || typeof status.toSet !== 'number' || typeof status.toFix !== 'number' || !setupProblemsReadable(problems)) return null;
    if (next !== undefined && (typeof next !== 'string' || !next)) return null;
    if (status.toSet + status.toFix !== problems.length) return null;
    const groups = value.recordProblems as ProblemGroup[];
    if (!Array.isArray(groups) || groups.filter((one) => !one || typeof one.code !== 'string' || typeof one.field !== 'string' || typeof one.place !== 'string' || typeof one.count !== 'number' || (one.on !== 'resource' && one.on !== 'work') || !Array.isArray(one.fixes) || !isRecordList(one.records)).length > 0) return null;
    const held = (value.counts || {}) as Record<string, ReadyDoc | undefined>;
    const count = (side: Side): ReadyDoc | null | undefined => {
        const one = held[side];
        if (one === undefined) return null;
        return one && typeof one.total === 'number' && typeof one.ready === 'number' && typeof one.notReady === 'number' && (one.nobodyHolds === undefined || typeof one.nobodyHolds === 'number') ? one : undefined;
    };
    const resources = count('resources');
    const work = count('work');
    if (resources === undefined || work === undefined) return null;
    const clean = problems.length === 0;
    if (clean && next === undefined && (!resources || !work)) return null;
    if (status.canActivate && (!clean || next !== undefined)) return null;
    let changes: ChangesDoc | null = null;
    if (value.changes !== undefined) {
        const said = value.changes as ChangesDoc;
        if (!said || typeof said.modeChanged !== 'boolean' || !Array.isArray(said.settings) || said.settings.filter((one) => !one || typeof one.place !== 'string' || typeof one.setting !== 'string').length > 0) return null;
        changes = said;
    }
    return { canActivate: status.canActivate, toSet: status.toSet, toFix: status.toFix, problems: problems, counts: { resources: clean ? resources : null, work: clean ? work : null }, groups: clean ? groups : [], changes: changes, continuation: typeof next === 'string' ? next : '' };
}
export function causesReadable(causes: unknown): boolean {
    return Array.isArray(causes) && (causes as CauseDoc[]).filter((one) => !one || typeof one.code !== 'string' || typeof one.field !== 'string' || typeof one.place !== 'string' || !Array.isArray(one.fixes)).length === 0;
}
/** A page of a table's records as the page reads it; null when it is not the list asked for, or lacks what the list draws. */
export function recordPageOf(value: Record<string, unknown>, on: string, first: boolean): RecordPage | null {
    const list = value.list as { on?: unknown; records?: unknown; next?: unknown; named?: unknown; matching?: unknown; waiting?: unknown; blocked?: unknown } | undefined;
    const more = value.continuation;
    if (!list || list.on !== on || !Array.isArray(list.records)) return null;
    if (more !== undefined && (typeof more !== 'string' || !more)) return null;
    const records = list.records as RecordLineDoc[];
    if (records.filter((one) => !one || typeof one.id !== 'string' || typeof one.name !== 'string' || RECORD_STATUSES.indexOf(one.status) < 0 || !causesReadable(one.causes) || (one.skills !== undefined && typeof one.skills !== 'number') || (one.preferences !== undefined && (!one.preferences || typeof one.preferences.preferred !== 'number' || typeof one.preferences.excluded !== 'number')) || (one.territories !== undefined && (!one.territories || typeof one.territories.worksIn !== 'number' || typeof one.territories.prefers !== 'number' || typeof one.territories.doesntWorkIn !== 'number')) || (one.territory !== undefined && (!one.territory || typeof one.territory.key !== 'string' || typeof one.territory.name !== 'string')) || (one.values !== undefined && !lineValuesReadable(one.values))).length > 0) return null;
    if (list.next !== undefined && (typeof list.next !== 'string' || !list.next)) return null;
    if ((list.named !== undefined && typeof list.named !== 'number') || (list.matching !== undefined && typeof list.matching !== 'number')) return null;
    if ((list.waiting !== undefined && typeof list.waiting !== 'boolean') || (list.blocked !== undefined && typeof list.blocked !== 'boolean')) return null;
    const blocked = list.blocked === true;
    // The first page counts: both numbers are there once nothing goes on, unless the records cannot be listed at all.
    if (first && !blocked && more === undefined && (typeof list.named !== 'number' || typeof list.matching !== 'number')) return null;
    if (blocked && records.length > 0) return null;
    return { records: records, next: typeof list.next === 'string' ? list.next : '', named: typeof list.named === 'number' && more === undefined ? list.named : null, matching: typeof list.matching === 'number' && more === undefined ? list.matching : null, waiting: list.waiting === true, blocked: blocked, continuation: typeof more === 'string' ? more : '' };
}
/** One record as the page reads it for the record dialog; null when it is not the record asked for, or lacks what the dialog draws. */
export function recordDetailOf(value: Record<string, unknown>, on: string, id: string): RecordDetailDoc | null {
    const held = value.record as { on?: unknown; record?: RecordRef; status?: string; causes?: unknown; values?: SampleValueDoc[]; skills?: SkillLineDoc[]; preferences?: PreferenceResultDoc; territories?: TerritoryResultDoc } | undefined;
    if (!held || held.on !== on || !held.record || !isRecordList([held.record]) || held.record.id.toLowerCase() !== id.toLowerCase()) return null;
    if (RECORD_STATUSES.indexOf(held.status || '') < 0 || !causesReadable(held.causes) || !Array.isArray(held.values)) return null;
    if (held.values.filter((one) => !one || typeof one.place !== 'string' || !one.final || typeof one.final.text !== 'string').length > 0) return null;
    if (held.skills !== undefined && (!Array.isArray(held.skills) || held.skills.filter((line) => !line || typeof line.skill !== 'string' || typeof line.source !== 'number').length > 0)) return null;
    if (held.preferences !== undefined && !preferenceResultReadable(held.preferences)) return null;
    if (held.territories !== undefined && !territoryResultReadable(held.territories)) return null;
    return { record: held.record, status: held.status as string, causes: held.causes as CauseDoc[], values: held.values, skills: held.skills, preferences: held.preferences, territories: held.territories };
}
/** A line's values are whole: each names its place and its final value, and a problem names its code and its sentence. A list that is not is not read. */
export function lineValuesReadable(values: unknown): boolean {
    return Array.isArray(values) && (values as LineValueDoc[]).filter((one) => !one || typeof one.place !== 'string' || !isShown(one.final) || (one.problem !== undefined && (!one.problem || typeof one.problem.code !== 'string' || typeof one.problem.sentence !== 'string'))).length === 0;
}
// ---- All records: the columns that show a record's values (setup-pages.md section 11). Which fields a mode reads, and
// whether travel shows them, is the server's (ModeSupport, through fieldsShown); the values are the server's (RecordLine.values).
/** A list's own width under which the status badge moves under the name, into the column that stays in view. */
export const LIST_NARROW_WIDTH = 640;
/** The fields each value column reads. */
export const LIST_COLUMN_FIELDS: Record<string, string[]> = { startLocation: ['startLatitude', 'startLongitude'], endLocation: ['endLatitude', 'endLongitude'], when: ['start', 'end'], assignedNow: ['assignment'], duration: ['duration'], timeWindow: ['windowStart', 'windowEnd'], coordinates: ['latitude', 'longitude'], pinned: ['pinned'] };
/** Each column's heading, as a key of the page's words. The skills column is headed by its table's own words, and the work items' `preferences` column by the resource table's name. */
export const LIST_COLUMN_WORDS: Record<string, string> = { startLocation: 'rvStartLocation', endLocation: 'endLocation', when: 'rvWhen', assignedNow: 'rvAssignedNow', duration: 'f_duration', timeWindow: 'rvTimeWindow', coordinates: 'rvCoordinates', territories: 'territories', territory: 'territory', pinned: 'f_pinned' };
/**
 * The columns of one table's list after Name and Status, in order. A value column shows while the mode shows its
 * fields: the start and end locations and the coordinates with travel on; When and Assigned now where the mode reads a
 * work item's times (a mode that writes them shows the length and the time window it plans inside); Pinned in a mode
 * that plans. `has` says which counts the list carries: skills, preferences and territories, and the work item's territory.
 */
export function listColumns(side: Side, config: Config, modes: ModeInfo[], has: { skills: boolean; preferences: boolean; territories: boolean; territory: boolean }): string[] {
    const shown = fieldsShown(side, config, modes);
    const field = (key: string): FieldInfo | undefined => shown.filter((one) => one.field === key)[0];
    const out: string[] = [];
    if (side === 'resources') {
        if (field('startLatitude')) out.push('startLocation', 'endLocation');
        if (has.skills) out.push('skills');
        if (has.territories) out.push('territories');
        return out;
    }
    const start = field('start');
    if (start && start.use === 'read') {
        out.push('when');
        if (field('assignment')) out.push('assignedNow');
    }
    if (field('duration')) out.push('duration');
    if (field('windowStart')) out.push('timeWindow');
    if (field('latitude')) out.push('coordinates');
    if (has.skills) out.push('skills');
    if (has.preferences) out.push('preferences');
    if (has.territory) out.push('territory');
    if (field('pinned')) out.push('pinned');
    return out;
}
/** What a value cell says: a value, a soft word (a dash, Empty, Not used, Same as the start), or the problem that keeps the value from being read. `second` is a second line. */
export type LineCell = { tone: 'value' | 'soft' | 'problem'; text: string; second?: string };
const LINE_DASH: LineCell = { tone: 'soft', text: '–' };
/**
 * One value column's cell for one record, from the values the server lists for it. A dash while a field of the column
 * is not set up or the record waits on setup; "Not used" for an optional field that is not set; a value that cannot be
 * read says its problem, as the record dialog does, and an empty one says Empty: nothing stands in for a value.
 */
export function lineCell(column: string, side: Side, record: RecordLineDoc, config: Config, modes: ModeInfo[], locale: string, w: Record<string, string>, names?: Record<string, string>): LineCell {
    if (column === 'endLocation') {
        const end = endLocationOf(config);
        if (end === 'sameAsStart') return { tone: 'soft', text: w.sameAsStart };
        if (end !== 'otherColumns') return LINE_DASH;
    }
    const fields = LIST_COLUMN_FIELDS[column] || [];
    const parts: LineCell[] = [];
    for (let index = 0; index < fields.length; index++) {
        const key = fields[index];
        const set = valueOf(config, side, key);
        if (!set) {
            const info = fieldsShown(side, config, modes).filter((one) => one.field === key)[0];
            return fields.length === 1 && !!info && !info.required ? { tone: 'soft', text: w.notUsed } : LINE_DASH;
        }
        const held = (record.values || []).filter((one) => one.place === placeOf(side, key))[0];
        if (!held) return LINE_DASH;
        if (held.problem) parts.push({ tone: 'problem', text: recordProblemText(held.problem.code, held.problem.parameters, held.problem.sentence, w, names) });
        else if (!held.final.type) parts.push({ tone: 'soft', text: w.empty });
        else if (held.final.type === 'boolean' && (held.final.text === 'Yes' || held.final.text === 'No')) parts.push({ tone: 'value', text: held.final.text === 'Yes' ? w.yes : w.no });
        else parts.push({ tone: 'value', text: shownText(held.final, set.endDateIncluded, key === 'windowEnd', locale, w) });
    }
    if (parts.length === 0) return LINE_DASH;
    if (parts.length === 1) return parts[0];
    const wrong = parts.filter((part) => part.tone !== 'value');
    // Both parts say the same word (Empty, Empty): it is said once.
    if (wrong.length === 2 && parts[0].tone === parts[1].tone && parts[0].text === parts[1].text) return parts[0];
    if (column === 'when') {
        // A start with no end is no time: the cell says what is wrong, the problem first.
        if (wrong.length > 0) return wrong.filter((part) => part.tone === 'problem')[0] || wrong[0];
        // The sentence breaks at one place only, before the end: each moment stays whole, and the word between them stays with the start.
        const whole = (text: string): string => text.replace(/ /g, ' ');
        const sides = w.rvFromTo.replace('{start}', parts[0].text).split('{end}');
        const before = sides[0].replace(/ $/, '');
        return { tone: 'value', text: whole(before) + (before === sides[0] ? '' : ' ') + whole(parts[1].text + (sides[1] || '')) };
    }
    const tone = parts.filter((part) => part.tone === 'problem').length > 0 ? 'problem' : wrong.length === 2 ? 'soft' : 'value';
    // The time window's two ends as the record dialog words each, one to a line; a pair of coordinates on one line.
    if (column === 'timeWindow') return { tone: tone, text: parts[0].text, second: parts[1].text };
    return { tone: tone, text: parts[0].text + ', ' + parts[1].text };
}
/** What one page of All records asks for (RecordListRequest). */
export function listRequest(on: string, filter: ListFilter, waiting: boolean, after: string): Record<string, unknown> {
    const list: Record<string, unknown> = { on: on, count: LIST_COUNT };
    if (filter.text) list.nameStartsWith = filter.text;
    // While setup problems remain the server applies no status and no cause: the page asks for neither.
    if (!waiting && filter.status) list.status = filter.status;
    if (!waiting && filter.cause) {
        const cause: Record<string, unknown> = { code: filter.cause.code, place: filter.cause.place };
        if (filter.cause.unmatched) cause.unmatched = filter.cause.unmatched;
        // An empty value that names the field that has a value is a cause of its own (RecordCauseChoice.with).
        const other = filter.cause.code === 'value_empty' ? parameterOf(filter.cause.parameters, 'with') : '';
        if (other) cause.with = other;
        // The work items of one skill nobody holds are the ones that require it (RecordCauseChoice.skill).
        const skill = filter.cause.code === NOBODY_HOLDS ? parameterOf(filter.cause.parameters, 'skill') : '';
        if (skill) cause.skill = skill;
        list.cause = cause;
    }
    if (after) list.after = after;
    return list;
}
/** The cause of a work item with a required skill that no resource holds: a warning, the work item stays ready. */
export const NOBODY_HOLDS = 'skill_nobody_holds';
/**
 * How many records need attention, as the check counts them; 0 while it does not count: the records of both tables that
 * are not ready, and the ready work items with a required skill no resource holds (Matt 2026-11-25: "ruling is yes"),
 * which a run leaves unassigned.
 */
export function attentionOf(answer: ReviewAnswer | null): number {
    if (!answer) return 0;
    return (answer.counts.resources ? answer.counts.resources.notReady : 0) + (answer.counts.work ? answer.counts.work.notReady + (answer.counts.work.nobodyHolds || 0) : 0);
}
/** What a finished whole check says of a setup: complete with nothing left to set or fix, and the records not ready; null while it is not known. */
export function wholeHealth(check: WholeCheck): Health | null {
    if (check.state !== 'done' || !check.answer || check.answer.continuation) return null;
    return { complete: check.answer.problems.length === 0, attention: attentionOf(check.answer) };
}
/** Where a problem's place leads (PlaceTarget); null for a place the page has no control for. */
export function placeTarget(place: string): PlaceTarget | null {
    if (place === PLACE_RESOURCE) return { kind: 'connect', field: 'resource-table' };
    if (place === PLACE_WORK) return { kind: 'connect', field: 'work-table' };
    if (place === PLACE_MODE) return { kind: 'connect', field: 'mode' };
    if (place.indexOf(PLACE_TRIP) === 0) return { kind: 'connect', field: 'trip' };
    if (place.indexOf('/travel/travelTimeAdjustment') === 0) return { kind: 'connect', field: 'adjustment' };
    if (place === PLACE_COMMUTE_START) return { kind: 'connect', field: COMMUTE_PARTS[0] };
    if (place === PLACE_COMMUTE_END) return { kind: 'connect', field: COMMUTE_PARTS[1] };
    if (place.indexOf('/travel') === 0) return { kind: 'connect', field: 'travel' };
    // The Availability section: usual hours (no source), or one of its sources.
    if (place === PLACE_HOURS || place.indexOf(PLACE_HOURS + '/') === 0 || place === PLACE_BREAK || place.indexOf(PLACE_BREAK + '/') === 0 || place === PLACE_SOURCES) return { kind: 'availability', source: -1 };
    const source = sourceAt(place);
    if (source) return { kind: 'availability', source: source.index };
    // A skills section: one of its sources, with the part and the modifier a place names (-1 for none); the section itself has no source.
    if (place === SKILL_PLACE.held || place === SKILL_PLACE.required) return { kind: 'skills', side: place === SKILL_PLACE.held ? 'held' : 'required', source: -1, part: -1, step: -1 };
    const skill = skillAt(place);
    if (skill) {
        const mod = /\/modifiers\/(\d+)/.exec(place);
        return { kind: 'skills', side: skill.side, source: skill.index, part: skillPartAt(place), step: mod ? Number(mod[1]) : -1 };
    }
    // The preferences: one of them, with the part of it the place names; the section itself has none (-1).
    if (place === PLACE_PREFERENCES) return { kind: 'preferences', index: -1, part: '' };
    const preference = preferenceAt(place);
    if (preference) return { kind: 'preferences', index: preference.index, part: preference.part };
    // A territories section: a card of the resources with the part of it the place names, the resources' choice, the work's territory or the work's choice; with a modifier, its step.
    const territory = territoryAt(place);
    if (territory) {
        const mod = /\/modifiers\/(\d+)/.exec(place);
        return { kind: 'territories', side: territory.side, index: territory.index, part: territory.part, step: mod ? Number(mod[1]) : -1 };
    }
    const found = /^\/(resources|work)\/(filter|endLocation|fields\/(\w+))(\/|$)/.exec(place);
    if (!found) return null;
    const side = found[1] as Side;
    if (found[2] === 'filter') return { kind: 'which', side: side };
    if (found[2] === 'endLocation') return { kind: 'field', side: side, field: END_LOCATION, step: -1 };
    const at = /\/modifiers\/(\d+)/.exec(place);
    return { kind: 'field', side: side, field: found[3], step: at ? Number(at[1]) : -1 };
}
/** The name of the setting a place leads to, as its own control names it; empty for a place the page has no control for. */
export function placeLabel(place: string, names: Names, w: Record<string, string>): string {
    const target = placeTarget(place);
    if (!target) return '';
    if (target.kind === 'connect') return target.field === 'resource-table' ? w.resourceTable : target.field === 'work-table' ? w.workTable : target.field === 'mode' ? w.planningMode : target.field === 'trip' ? w.longestTrip.replace('{work}', names.work) : target.field === 'adjustment' ? w.travelTimeAdjustment : target.field === COMMUTE_PARTS[0] ? w.commuteStart : target.field === COMMUTE_PARTS[1] ? w.commuteEnd : w.planTravel;
    if (target.kind === 'which') return w.whichOf.replace('{records}', target.side === 'resources' ? names.resources : names.works);
    if (target.kind === 'availability') return w.availability;
    if (target.kind === 'skills') return target.side === 'held' ? w.skills : w.requiredSkills;
    if (target.kind === 'preferences') return w.preferencesOf.replace('{Resource}', names.resourceTable);
    if (target.kind === 'territories') return target.side === 'resources' ? w.territories : w.territory;
    return target.field === END_LOCATION ? w.endLocation : w['f_' + target.field] || target.field;
}
/** A setup problem as Review's list says it: in the words its own step uses, from its code and parameters. */
export function setupProblemText(problem: Problem, names: Names, w: Record<string, string>, locale?: string): string {
    const target = placeTarget(problem.place);
    if (target && target.kind === 'which') return filterProblemText(problem, w, locale);
    if (target && target.kind === 'availability') {
        const at = sourceAt(problem.place);
        return availabilityProblemText(problem, at && at.part.indexOf('ends') === 0 ? w.avEnds : w.avStarts, names.resources, w);
    }
    if (target && target.kind === 'skills') return skillProblemText(problem, names, w, locale);
    if (target && target.kind === 'preferences') return preferenceProblemText(problem, names, w, locale);
    if (target && target.kind === 'territories') return territoryProblemText(problem, names, w, locale);
    if (problem.code === 'end_location_not_set') return w.needEndLocation.replace('{resources}', names.resources);
    if (target && target.kind === 'field') return fieldProblemText(problem, placeLabel(problem.place, names, w), w);
    return problemText(problem, w);
}
/** A record's cause as Review says it: the field, then what is wrong with its value ("Label: Empty"). */
export function causeText(cause: { code: string; field: string; sentence: string; parameters?: ProblemParameter[]; place?: string }, names: Names, w: Record<string, string>, locale?: string): string {
    // A resource's availability: the section's own words for a row or a usual hour that can't be read.
    if (cause.field === 'availability') {
        const said = availabilityRecordText({ code: cause.code, place: cause.place || '', sentence: cause.sentence, parameters: cause.parameters }, locale || 'en-GB', w);
        return w.rvCause.replace('{field}', w.availability).replace('{what}', () => said);
    }
    const tables = { resource: names.resource, resources: names.resources, work: names.work, works: names.works };
    // A required skill no resource holds: the sentence is whole as it is, with the skill and the resource table's own word.
    if (cause.code === NOBODY_HOLDS) {
        return recordProblemText(cause.code, cause.parameters, cause.sentence, w, tables);
    }
    // A record's skills: the section's own words for an empty part and a validity that is not known.
    if (cause.field === 'skills' || cause.field === 'requiredSkills') return w.rvCause.replace('{field}', cause.field === 'skills' ? w.skills : w.requiredSkills).replace('{what}', () => skillRecordText(cause, w, tables));
    // A record's territories: a work item with none where that leaves it not ready, or a value a modifier cannot read.
    if (cause.field === 'territories' || cause.field === 'territory') return w.rvCause.replace('{field}', cause.field === 'territories' ? w.territories : w.territory).replace('{what}', () => territoryRecordText(cause, w, tables));
    const field = cause.field === END_LOCATION ? w.endLocation : w['f_' + cause.field] || cause.field;
    const what = recordProblemText(cause.code, cause.parameters, cause.sentence, w, { resource: names.resource, resources: names.resources, work: names.work, works: names.works });
    return w.rvCause.replace('{field}', field).replace('{what}', () => what);
}
/**
 * The page's hour format and the board's own way to write a time of day in it (scheduler-ui formatClock): the
 * scheduler's Time format, or the user's own Power Apps format (Matt 2026-11-20: "the future scheduler time format
 * setting must apply in all of the schduler ui"). The mount sets it before the page first draws (DataWrangler, clock).
 */
export interface PageClock {
    readonly format: '12' | '24';
    readonly text: (hours: number, minutes: number) => string;
}
/** The page's clock, set by the mount; a time written before it is set is a defect: it throws, never a borrowed format (AGENTS.md 0.1). */
export const PAGE_CLOCK: { now: PageClock | undefined } = { now: undefined };
/**
 * A time of day ("08:30", as the setup and the server write it) as the page shows it, in the page's clock: 8:30am or
 * 08:30. The end of a day, 24:00, is 24:00 on a 24-hour clock and Midnight on a 12-hour one. A text that is no time of
 * day is shown as it came.
 */
export function clockText(time: string, w: Record<string, string>): string {
    const clock = PAGE_CLOCK.now;
    if (!clock) throw new Error('The setup page wrote a time before it had its hour format (DataWrangler, clock).');
    const found = /^(\d{2}):(\d{2})$/.exec(time);
    if (!found) return time;
    const hours = Number(found[1]);
    const minutes = Number(found[2]);
    if (hours === 24 && minutes === 0) return clock.format === '24' ? '24:00' : w.midnight;
    return clock.text(hours, minutes);
}
/** Two times of day as a range, compact as every time range of the scheduler (Matt 2026-11-20, "compact is better"): "8am-5pm", "08:00-17:00". */
export function clockRange(start: string, end: string, w: Record<string, string>): string {
    return clockText(start, w) + '-' + clockText(end, w);
}
/** When the active setup was activated, in the scheduler's time zone, the user's language and the page's clock; empty when the time cannot be read. */
export function sinceText(activatedOn: string, zone: string, locale: string, w: Record<string, string>): string {
    const at = new Date(activatedOn);
    if (!activatedOn || isNaN(at.getTime())) return '';
    let day: string;
    let parts: Intl.DateTimeFormatPart[];
    try {
        day = at.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: zone });
        // The hour and minute on the scheduler's clock, as numbers: the page's clock writes them.
        parts = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone }).formatToParts(at);
    } catch (e) {
        // A time zone the browser does not know: the time is not shown in another zone.
        return '';
    }
    const part = (type: string): string => (parts.filter((one) => one.type === type)[0] || { value: '' }).value;
    return day + ', ' + clockText(part('hour') + ':' + part('minute'), w);
}
/**
 * Review's status line (setup-pages.md section 11), from the check's answer: what is left before activating, with a link
 * to the first; that the draft can be activated, and how many records need attention; or, for an active setup with no
 * draft (`live`), since when it is active (`since`, empty when no activation wrote the time) and how its records stand.
 * With a mode that plans (`plans`) a draft's records need attention "before Auto Schedule can plan them".
 */
export function reviewLine(answer: ReviewAnswer, live: boolean, since: string, w: Record<string, string>, plans?: boolean): ReviewLine {
    const count = (text: string, n: number): string => text.replace('{count}', String(n));
    if (answer.problems.length > 0) {
        const fix = answer.toFix;
        const set = answer.toSet;
        const text = fix > 0 && set > 0 ? w.rvFixAndSet.replace('{fix}', String(fix)).replace('{set}', String(set)) : fix > 0 ? (fix === 1 ? w.rvFixOne : count(w.rvFixMany, fix)) : set === 1 ? w.rvSetOne : count(w.rvSetMany, set);
        return { tone: fix > 0 ? 'bad' : 'neutral', text: text, link: answer.problems.length === 1 ? 'only' : 'first' };
    }
    const attention = attentionOf(answer);
    const need = attention === 1 ? w.rvNeedOne : count(w.rvNeedMany, attention);
    if (live) return { tone: attention > 0 ? 'warn' : 'good', text: (since ? w.rvActiveSince.replace('{when}', since) : w.rvActiveNoDate) + ' ' + (attention > 0 ? need : w.rvAllReady), link: '' };
    if (attention > 0) return { tone: 'warn', text: w.rvCanActivate + ' ' + (plans ? (attention === 1 ? w.rvNeedOnePlan : count(w.rvNeedManyPlan, attention)) : need), link: '' };
    return { tone: 'good', text: w.rvReady, link: '' };
}

// ---- what changes: each setting as the server says it, in the page's words
/** A column by its path: the steps on the way, then the column; a step into a related table's rows says "Any … row". */
export function pathSaid(said: PathSaidDoc | undefined, w: Record<string, string>): string {
    if (!said || !said.path || !Array.isArray(said.stepNames)) return '?';
    const steps = said.stepNames.map((name, index) => (said.path.steps[index] && said.path.steps[index].rows ? w.anyRow.replace('{table}', name) : name));
    const text = steps.concat(said.displayName).join(' › ');
    return said.missing ? w.rvGone.replace('{name}', () => text) : text;
}
/** One modifier with its settings, as a step reads in the modifiers dialog; Match values names each match and what it becomes. */
export function modSaid(said: ModSaidDoc, locale: string, w: Record<string, string>): string {
    const mod = said.modifier;
    if (modKey(mod) !== 'map') return modSummary(mod, { type: '', columnName: () => (said.column ? pathSaid(said.column, w) : '?'), options: [], locale: locale }, w);
    const held = modSettings(mod);
    const becomes = (to: unknown): string => w.quoted.replace('{text}', () => (typeof to === 'string' ? to : ''));
    const lines = ((held.matches as MatchDoc[] | undefined) || []).map((match, index) => ((said.fromLabels && said.fromLabels[index]) || matchText(match.from) || '?') + ' → ' + becomes(match.to));
    const other = held.anyOther as { to?: string } | undefined;
    if (other) lines.push(w.sumAnyOther + ' → ' + becomes(other.to));
    return modName('map', w) + ' (' + lines.join(', ') + ')';
}
/** A field's value: a fixed value, a column Chrona writes to, or a column with each modifier in order, and the end date's answer. */
export function valueSaid(value: ValueSaidDoc, locale: string, w: Record<string, string>): string {
    if (value.fixed) return w.rvFixed.replace('{value}', () => fixedShown(value.fixed, { type: '', columnName: () => '?', options: [], locale: locale }, w));
    if (!value.column) return w.rvNotSet;
    const name = pathSaid(value.column, w);
    if (value.column.missing) return name;
    if (value.written) return w.rvWrites.replace('{column}', () => name);
    let text = name;
    (value.modifiers || []).forEach((one) => {
        const before = text;
        const after = modSaid(one, locale, w);
        text = w.rvThen.replace('{before}', () => before).replace('{after}', () => after);
    });
    if (typeof value.endDateIncluded === 'boolean') {
        const before = text;
        text = (value.endDateIncluded ? w.rvWholeDay : w.rvUpToDay).replace('{value}', () => before);
    }
    return text;
}
/** A Which filter in one line: each condition as column, operator and values, joined by "and" or "or", a group in brackets. */
export function filterSaid(filter: FilterSaidDoc, locale: string, w: Record<string, string>): string {
    const one = (line: CondSaidDoc): string => {
        if (!line.column && !line.operator) return '?';
        const column = pathSaid(line.column, w);
        const operator = line.operator && OPERATOR_WORDS[line.operator] ? w[OPERATOR_WORDS[line.operator]] : '?';
        if (line.operator === 'empty' || line.operator === 'notEmpty') return column + ' ' + operator;
        const values = (line.values || []).map((held) => held.label || (held.value && held.value.type === 'record' ? w.recordUnknown : fixedShown(held.value, { type: '', columnName: () => '?', options: [], locale: locale }, w)));
        return column + ' ' + operator + ' ' + (values.length > 0 ? values.join(', ') : '?');
    };
    const joined = (parts: string[], join: string | undefined): string => parts.join(' ' + (join === 'any' ? w.or : w.and) + ' ');
    const items = (filter.items || []).map((item) => (item.group ? '(' + joined((item.group.conditions || []).map(one), item.group.join) + ')' : item.condition ? one(item.condition) : '?'));
    return items.length > 0 ? joined(items, filter.join) : '?';
}
/**
 * An availability source in one line: the related table with the lookups on the way and the lookup that points back, or
 * that it is linked to no resource; Starts; Ends; what a row means, with each match of the column that decides; and
 * which rows count. `resource` is the resource table's own name.
 */
export function sourceSaid(source: SourceSaidDoc, resource: string, locale: string, w: Record<string, string>): string {
    const parts: string[] = [];
    const label = (field: string, what: string): string => w.rvCause.replace('{field}', field).replace('{what}', () => what);
    if (source.table) {
        const table = source.table;
        const path = (source.lookupNames || []).concat([table.displayName]).join(' › ');
        const named = table.missing ? w.rvGone.replace('{name}', () => path) : path;
        if (source.everyResource) parts.push(named, w.avEveryGroup.replace('{resource}', resource));
        else parts.push(source.lookupName && !table.missing ? w.avByLookup.replace('{table}', () => named).replace('{lookup}', () => source.lookupName as string) : named);
    }
    parts.push(label(w.avStarts, source.starts ? valueSaid(source.starts, locale, w) : w.rvNotSet));
    parts.push(label(w.avEnds, source.ends ? valueSaid(source.ends, locale, w) : w.rvNotSet));
    const meaning = (to: string | undefined): string => (to === 'available' ? w.avAvailable : to === 'notAvailable' ? w.avNotAvailable : '?');
    if (source.means === 'byColumn') {
        const decides = source.decides || {};
        const lines = (decides.matches || []).map((match, index) => ((decides.fromLabels && decides.fromLabels[index]) || matchText(match.from) || '?') + ' → ' + meaning(match.to));
        if (decides.anyOther) lines.push(w.sumAnyOther + ' → ' + meaning(decides.anyOther.to));
        parts.push((decides.column ? w.avSumDepends.replace('{column}', () => pathSaid(decides.column, w)) : w.avSumDependsNone) + (lines.length > 0 ? ' (' + lines.join(', ') + ')' : ''));
    } else parts.push(source.means === 'available' ? w.avSumAvailable : source.means === 'notAvailable' ? w.avSumNot : label(w.avMeans, w.rvNotSet));
    parts.push(source.filter ? label(w.avSumFiltered, filterSaid(source.filter, locale, w)) : w.avSumAll);
    return parts.join(' · ');
}
/** One side of a changed setting. Nothing said is "Not set" for what was, and "Removed" for what is now. `resource` is the resource table's own name, for an availability source linked to none. */
export function saidText(said: SaidDoc | undefined, now: boolean, locale: string, w: Record<string, string>, resource?: string, work?: string, place?: string): string {
    if (!said) return now ? w.rvRemoved : w.rvNotSet;
    if (said.kind === 'mode') return said.mode && MODE_WORDS[said.mode] ? w[MODE_WORDS[said.mode]] : said.mode || '?';
    if (said.kind === 'table' && said.table) return said.table.missing ? w.rvGone.replace('{name}', () => (said.table as SaidTable).displayName) : said.table.displayName;
    if (said.kind === 'switch') return said.on ? w.rvOn : w.rvOff;
    if (said.kind === 'multiplier' && typeof said.multiplier === 'number') return adjustmentText(said.multiplier, decimalMark(locale));
    if (said.kind === 'length' && typeof said.minutes === 'number') return said.minutes % 60 === 0 ? said.minutes / 60 + ' ' + unitWord('hours', said.minutes / 60, w) : said.minutes + ' ' + unitWord('minutes', said.minutes, w);
    if (said.kind === 'minutes' && typeof said.minutes === 'number') return said.minutes + ' ' + unitWord('minutes', said.minutes, w);
    if (said.kind === 'noLimit') return w.noLimit;
    if (said.kind === 'endLocation') return said.endLocation === 'otherColumns' ? w.otherColumns : w.sameAsStart;
    if (said.kind === 'value' && said.value) return valueSaid(said.value, locale, w);
    if (said.kind === 'allRecords') return w.allRecords;
    if (said.kind === 'filter' && said.filter) return filterSaid(said.filter, locale, w);
    if (said.kind === 'usualHours' && said.usualHours) return said.usualHours.on ? hoursText(said.usualHours, locale, w) : w.avNoHours;
    if (said.kind === 'break' && said.break) return breakText(said.break, w);
    if (said.kind === 'availabilitySource' && said.source) return sourceSaid(said.source, resource || '', locale, w);
    if (said.kind === 'skillSource' && said.skill) {
        const held = (place || '').indexOf(SKILL_PLACE.required) !== 0;
        return skillSaid(said.skill, held, (held ? resource : work) || '', locale, w);
    }
    if (said.kind === 'preference' && said.preference) return preferenceSaid(said.preference, locale, w);
    if (said.kind === 'territoryCard' && said.territory) return territorySaid(said.territory, locale, w);
    if (said.kind === 'choice') return territoryChoiceWord(said.choice, resource || '', w) || w.rvNotSet;
    return w.rvNotSet;
}
/** Whether a side of a change names something that no longer exists: it reads with the error mark. */
export function saidMissing(said: SaidDoc | undefined): boolean {
    if (!said) return false;
    if (said.kind === 'table') return !!said.table && said.table.missing === true;
    if (said.kind === 'availabilitySource') return !!said.source && !!said.source.table && said.source.table.missing === true;
    if (said.kind === 'skillSource') return !!said.skill && ((!!said.skill.table && said.skill.table.missing === true) || (said.skill.parts || []).filter((part) => !!part.column && part.column.missing === true).length > 0);
    if (said.kind === 'preference') return !!said.preference && ((!!said.preference.table && said.preference.table.missing === true) || (!!said.preference.lookup && said.preference.lookup.missing === true));
    if (said.kind === 'territoryCard') return !!said.territory && ((!!said.territory.table && said.territory.table.missing === true) || (!!said.territory.value && !!said.territory.value.column && said.territory.value.column.missing === true));
    return said.kind === 'value' && !!said.value && !!said.value.column && said.value.column.missing === true;
}
/** The name of a changed setting, as its own control names it. */
export function changeLabel(change: ChangeDoc, names: Names, w: Record<string, string>): string {
    if (change.setting === 'field') return w['f_' + String(change.field)] || String(change.field || '');
    if (change.setting === 'filter') return w.whichOf.replace('{records}', change.step === 'work' ? names.works : names.resources);
    if (change.setting === 'endLocation') return w.endLocation;
    if (change.setting === 'longestTrip') return w.longestTrip.replace('{work}', names.work);
    if (change.setting === 'commuteStart') return w.commuteStart;
    if (change.setting === 'commuteEnd') return w.commuteEnd;
    if (change.setting === 'travelTimeAdjustment') return w.travelTimeAdjustment;
    if (change.setting === 'usualHours') return w.avHoursTitle;
    if (change.setting === 'break') return w.avBreaksTitle;
    if (change.setting === 'availabilitySource') {
        const at = sourceAt(change.place);
        return at ? w.avSourceN.replace('{n}', String(at.index + 1)) : w.availability;
    }
    if (change.setting === 'skillSource') {
        const at = skillAt(change.place);
        const section = at && at.side === 'required' ? w.requiredSkills : w.skills;
        return at ? w.rvCause.replace('{field}', section).replace('{what}', w.avSourceN.replace('{n}', String(at.index + 1))) : section;
    }
    if (change.setting === 'preference') {
        const at = preferenceAt(change.place);
        const section = w.preferencesOf.replace('{Resource}', names.resourceTable);
        return at ? w.rvCause.replace('{field}', section).replace('{what}', w.prN.replace('{n}', String(at.index + 1))) : section;
    }
    if (change.setting === 'territoryCard') {
        const at = territoryAt(change.place);
        return at && at.index >= 0 ? w.rvCause.replace('{field}', w.territories).replace('{what}', w.trN.replace('{n}', String(at.index + 1))) : w.territories;
    }
    if (change.setting === 'noWorksIn') return w.trNoWorksIn.replace('{resource}', names.resource);
    if (change.setting === 'workTerritory') return w.territory;
    if (change.setting === 'noTerritory') return w.wtNoTerritory.replace('{work}', names.work);
    return change.setting === 'mode' ? w.planningMode : change.setting === 'resourceTable' ? w.resourceTable : change.setting === 'workTable' ? w.workTable : change.setting === 'travel' ? w.planTravel : change.setting;
}

// ---- Activate
/** An action's fault as it arrives: JSON in the error's message; null for a failure that is no fault. */
export function faultOf(result: ActionResult | null): { code: string; message: string; parameters: ProblemParameter[]; problems: Problem[] } | null {
    try {
        const fault = JSON.parse((result && result.error && result.error.message) || '') as { code?: unknown; message?: unknown; parameters?: unknown; problems?: unknown };
        if (!fault || typeof fault.code !== 'string' || typeof fault.message !== 'string' || !fault.message) return null;
        return { code: fault.code, message: fault.message, parameters: Array.isArray(fault.parameters) ? (fault.parameters as ProblemParameter[]) : [], problems: setupProblemsReadable(fault.problems) ? (fault.problems as Problem[]) : [] };
    } catch (e) {
        return null;
    }
}
/**
 * A refused or failed activation in the user's language, from its code and parameters (AdapterActivatePlugin.cs): a
 * setup problem names its field and what to do, with the place the link goes to; the others say what happened and what
 * to do. The earlier setup stays active in each case. A code the page does not know shows the server's sentence.
 */
export function activationRefusal(result: ActionResult | null, names: Names, w: Record<string, string>, locale?: string): Refusal {
    const fault = faultOf(result);
    if (!fault) {
        const code = (result && result.error && result.error.code) || (result && result.status ? String(result.status) : 'no_answer');
        return { code: code, text: code === 'not_permitted' || code === '403' ? w.writeDenied : w.rvActivateDown, place: '' };
    }
    if (fault.code === 'invalid_config' && fault.problems.length > 0) {
        const first = fault.problems[0];
        const label = placeLabel(first.place, names, w);
        const what = setupProblemText(first, names, w, locale);
        return { code: fault.code, text: label ? w.rvCause.replace('{field}', label).replace('{what}', () => what) : what, place: label ? first.place : '' };
    }
    if (fault.code === 'stale_revision') return { code: fault.code, text: w.rvStale, place: '' };
    if (fault.code === 'operation_conflict') return { code: fault.code, text: w.rvConflict, place: '' };
    if (fault.code === 'forbidden') return { code: fault.code, text: w.writeDenied, place: '' };
    if (fault.code === 'service_unavailable') return { code: fault.code, text: w.rvActivateDown, place: '' };
    return { code: fault.code, text: fault.message, place: '' };
}
/** chr_AdapterActivate's answer: activated with its revision and time, or to be called again with its continuation; null for anything else. */
export function activatedOf(value: Record<string, unknown>): { revision: string; activatedOn: string; continuation: string } | null {
    const next = value.continuation;
    if (typeof value.revision === 'string' && value.revision && typeof value.activatedOn === 'string' && value.activatedOn && next === undefined) return { revision: value.revision, activatedOn: value.activatedOn, continuation: '' };
    if (typeof next === 'string' && next && value.revision === undefined) return { revision: '', activatedOn: '', continuation: next };
    return null;
}
/** The page after an activation: the configuration sent is the active setup, and no draft is left. */
export function activatedModel(config: Config, revision: string, activatedOn: string): Model {
    return { active: copyOf(config), activeRevision: revision, activatedOn: activatedOn, repair: [], saved: null, savedRevision: '', base: '', draft: null, justSaved: false };
}
/** Whether a problem is still at the place a refused activation named, in what the page's checks last answered. */
export function placeStillWrong(place: string, problems: Problem[]): boolean {
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0 || place.indexOf(problem.place + '/') === 0).length > 0;
}

// ------------------------------------------------------------ Needs repair (setup-pages.md section 11)
/** The one error bar of Needs repair: what the first problem says, the place its link goes to with the setting's name, and how many more there are. */
export type RepairBar = { text: string; place: string; label: string; more: number };
/**
 * Needs repair as the page says it, from what chr_AdapterDescribe answers (`repair`): the first problem in the words
 * its own step uses, with the setting it is at, then that Auto Schedule does not run until it is fixed and the setup
 * is activated. `place` is empty for a place the page has no control for: the bar then has no link.
 */
export function repairBar(repair: Problem[], names: Names, w: Record<string, string>, locale?: string): RepairBar | null {
    if (repair.length === 0) return null;
    const first = repair[0];
    const label = placeLabel(first.place, names, w);
    const what = setupProblemText(first, names, w, locale);
    return { text: (label ? w.rvCause.replace('{field}', label).replace('{what}', () => what) : what) + ' ' + w.repairStops, place: label ? first.place : '', label: label, more: repair.length - 1 };
}
/** How many more problems Needs repair has beside the one its bar names. */
export function repairMoreText(more: number, w: Record<string, string>): string {
    return more === 1 ? w.repairMoreOne : w.repairMoreMany.replace('{count}', String(more));
}
/** The link of the Needs repair bar starts a draft: the active setup as it stands, to be changed at the setting it goes to. A draft that is there stays. */
export function draftStarted(model: Model): Model {
    if (model.draft || !model.active) return model;
    return Object.assign({}, model, { draft: copyOf(model.active), base: model.activeRevision, justSaved: false });
}

// ------------------------------------------------------------ availability (setup-pages.md section 7.3)
// The section draws what chr_AdapterCheckDraft answers for `resources.availability`: its setup problems, the sample
// resource's five days with why, each source's rows, and the resources that are not ready. The rules here are the
// page's own: the starting usual hours, the times a list offers, what a change resets, the summaries and the words for
// each code. Whether a setting is right, what a table can be, what Starts, Ends and the column that decides take, and
// every available minute are the server's (decision D1).
/**
 * The break of the usual hours as the setup stores it (brief S21, "Stored shape"). `kind` says which; both kinds last
 * `minutes`. A fixed break starts at `start` every working day and ends `minutes` later (Matt 2026-11-23: "say I enter
 * 30 mins fixed starting 11:30 the end is automatically calculated"): it stores no `end`, which the server's reader
 * refuses on it, and fixedBreakEnd works the end out. A floating break (the choice reads Flexible; Matt 2026-11-23: "let
 * a Flexible break be set relative to the shift’s start, the way shift rules are written: “a 30 min break, between 3 and
 * 5 hours into the shift”"): Auto Schedule picks its moment in each shift longer than `minShiftHours`, between
 * `earliestHours` and `latestEndHours` after the shift starts. A shift is each stretch of available time, from usual
 * hours or from the builder's tables. Hours take half-hour steps. Each kind holds only its own members.
 */
export type BreakDoc = { kind?: string; start?: string; minutes?: number; earliestHours?: number; latestEndHours?: number; minShiftHours?: number };
/** One value a list of hours offers, as a TimeOption is for times. */
export type HoursOption = { value: number; disabled: boolean };
export type HoursDoc = { on?: boolean; days?: string[]; start?: string; end?: string };
export type RowsDoc = { lookups?: string[]; table?: string; lookup?: string; everyResource?: boolean };
export type DeciderDoc = { column?: PathDoc; matches?: MatchDoc[]; anyOther?: { to?: string } };
export type SourceDoc = { rows?: RowsDoc; filter?: FilterDoc; starts?: ValueDoc; ends?: ValueDoc; means?: string; decides?: DeciderDoc };
/** A table an availability source can read, as chr_AdapterDescribe lists it (part `sources`). */
export type SourceTableDoc = { rows: RowsDoc; lookupNames: string[]; displayName: string; lookupName?: string; refused?: string; refusedCode?: string; twice?: boolean };
/**
 * The server's answer for part `sources`: in each group the first 50 tables that match the search (all with none),
 * usable ones first, with `ownedMore` or `everyResourceMore` when others match; `picked` describes the tables the
 * draft's sources read, and the page adds each table picked from a search, so a card names its table.
 */
export type SourceTablesDoc = { owned: SourceTableDoc[]; everyResource: SourceTableDoc[]; ownedMore?: boolean; everyResourceMore?: boolean; picked?: SourceTableDoc[]; ownedNext?: string; everyResourceNext?: string; steps?: SourceStepDoc[] };
/** A lookup a level of the related table picker steps through, as the server answers it. */
export type SourceStepDoc = { lookup: string; displayName: string; table: string; tableName: string };
export type SourcesRead = { state: ReadState; key: string; tables: SourceTablesDoc | null; failure: Failure | null };
export type TimeOption = { value: string; disabled: boolean };
export type DayReasonDoc = { kind: string; place?: string; source?: number; tableName?: string; label?: string; meaning?: string; start?: string; end?: string; minutes?: number; hours?: number; problem?: SampleProblemDoc; sentence: string };
export type SampleDayDoc = { date: string; result: string; available: { start: string; end: string }[]; reasons: DayReasonDoc[] };
export type SourceAnswerDoc = { source: number; finished: boolean; table?: string; tableName?: string; endsType?: string; range?: { starts: boolean; ends: boolean }; sample?: { rows: number; cannotRead: number; defaults: number }; rowsWithDefault?: number };
/** One answer of the Availability check: a Fields answer (problems, sample, counts, causes) with the days read, each source, and the sample's five days. `days` is null when the sample's time zone cannot be read. */
export type AvailabilityAnswer = FieldsAnswer & { from: string; usualHours: string; sources: SourceAnswerDoc[]; days: SampleDayDoc[] | null; zone: string };
/** The Availability check on the page: the sample's answer first, then the pass over every resource. `key` is the draft it was asked for. */
export type AvailabilityCheck = { state: ReadState; key: string; answer: AvailabilityAnswer | null; failure: Failure | null; pass: ReadState; passFailure: Failure | null };

export const NO_AVAILABILITY: AvailabilityCheck = { state: 'idle', key: '', answer: null, failure: null, pass: 'idle', passFailure: null };
export const NO_SOURCES: SourcesRead = { state: 'idle', key: '', tables: null, failure: null };
export const WEEKDAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
export const PLACE_HOURS = '/resources/usualHours';
export const PLACE_SOURCES = '/resources/availability';
export const MEANINGS = ['available', 'notAvailable'];
export const DAY_RESULTS = ['available', 'notAvailable', 'cannotRead'];
export const DAY_REASONS = ['usualHours', 'notWorkingDay', 'usualHoursNotStated', 'usualHoursLeftOut', 'noAvailableRow', 'source', 'unreadable', 'break', 'noBreakRoom', 'noBreakShort', 'fixedBreak'];
/** The reasons of a day that say its break, floating or fixed: they read as a line of their own under the day. */
export const BREAK_REASONS = ['break', 'noBreakRoom', 'noBreakShort', 'fixedBreak'];
/** The resources' break: a block of its own in Availability, beside the usual hours (the lead's call, 2026-11-23). */
export const PLACE_BREAK = '/resources/break';
export const BREAK_FIXED = 'fixed';
export const BREAK_FLOATING = 'floating';
/** The fixed break as the switch and the choice start it: 30 minutes from 12:00, so 12:00 to 12:30. */
export const FIXED_BREAK_START: BreakDoc = { kind: 'fixed', start: '12:00', minutes: 30 };
/**
 * The floating break as the choice starts it when the builder picks Flexible: 30 minutes between 3 and 5 hours into
 * each shift (Matt 2026-11-23, quoting the lead: "a 30 min break, between 3 and 5 hours into the shift"), on shifts over
 * 6 hours (the lead's call: the EU, UK and German threshold; agent design, not ruled). The page alone writes them, into
 * the draft, where the builder sees them and can change them. The server fills nothing in and refuses a missing value.
 */
export const FLEXIBLE_BREAK_START: BreakDoc = { kind: 'floating', minutes: 30, earliestHours: 3, latestEndHours: 5, minShiftHours: 6 };
/** The codes of the break the page's own rule (breakProblems) gives at once; the server's check gives the same of every draft. */
export const BREAK_LIVE_CODES = ['break_length_not_set', 'break_length_not_whole', 'break_start_not_set', 'break_outside_hours', 'break_earliest_not_set', 'break_latest_end_not_set', 'break_min_shift_not_set', 'break_hours_not_half_hour', 'break_ends_before_start', 'break_longer_than_window', 'break_min_shift_before_latest_end'];
/** A floating break's three hours values, as the setup stores them. */
export const BREAK_HOURS = ['earliestHours', 'latestEndHours', 'minShiftHours'];
/** The most hours a floating break's value takes: a whole day. */
export const BREAK_HOURS_MOST = 24;
/** The most digits Break length takes: enough for a whole day's 1440 minutes. */
export const BREAK_DIGITS = 4;

export function hoursOf(config: Config): HoursDoc | null {
    const held = ((config.resources || {}) as Record<string, unknown>).usualHours as HoursDoc | undefined;
    return held && typeof held === 'object' ? held : null;
}
export function sourcesOf(config: Config): SourceDoc[] {
    const held = ((config.resources || {}) as Record<string, unknown>).availability;
    return Array.isArray(held) ? (held as SourceDoc[]) : [];
}
export function putHours(config: Config, hours: HoursDoc): void {
    const holder = (config.resources || {}) as Record<string, unknown>;
    holder.usualHours = hours;
    config.resources = holder;
}
/** The resources' break as the draft holds it; null for none. */
export function breakOf(config: Config): BreakDoc | null {
    const held = ((config.resources || {}) as Record<string, unknown>).break as BreakDoc | undefined;
    return held && typeof held === 'object' ? held : null;
}
/** Writes the resources' break; null takes it out of the draft. */
export function putBreak(config: Config, held: BreakDoc | null): void {
    const holder = (config.resources || {}) as Record<string, unknown>;
    if (held) holder.break = held;
    else delete holder.break;
    config.resources = holder;
}
export function putSources(config: Config, sources: SourceDoc[]): void {
    const holder = (config.resources || {}) as Record<string, unknown>;
    if (sources.length > 0) holder.availability = sources;
    else delete holder.availability;
    if (Object.keys(holder).length > 0) config.resources = holder;
    else delete config.resources;
}
/** Usual hours as a new section has them: on, Monday to Friday, 08:00 to 17:00, no break (setup-pages.md section 7.3). */
export function startingHours(): HoursDoc {
    return { on: true, days: WEEKDAYS.slice(0, 5), start: '08:00', end: '17:00' };
}
/** Whether the draft says usual hours are on or off. The server takes neither for a draft that does not say. */
export function hoursStated(config: Config): boolean {
    const hours = hoursOf(config);
    return !!hours && typeof hours.on === 'boolean';
}
/** The section's first opening on a draft that states no usual hours: the starting hours, so the draft says what the switch shows. A draft that states them is left as it is. */
export function startHours(config: Config): void {
    if (!hoursStated(config)) putHours(config, Object.assign(startingHours(), hoursOf(config) || {}, { on: true }));
}
/** The switch. Off keeps the days and times for a change of mind; on fills what is missing with the starting hours. */
export function setHoursOn(config: Config, on: boolean): void {
    const before = hoursOf(config) || {};
    putHours(config, on ? Object.assign(startingHours(), before, { on: true }) : Object.assign({}, before, { on: false }));
}
export function setHoursDay(config: Config, day: string, on: boolean): void {
    const before = hoursOf(config) || {};
    const days = before.days || [];
    putHours(config, Object.assign({}, before, { days: WEEKDAYS.filter((one) => (one === day ? on : days.indexOf(one) >= 0)) }));
}
/** A clock time of the hours that the page moved to fit a pick (setHoursTime). */
export type HoursMove = { part: 'start' | 'end'; time: string };
/**
 * Start or End of the hours, as picked. Both lists offer every time; a pick the other time contradicts moves that time
 * to the nearest one that holds (Matt 2026-11-24: "consider goal seeking to help the user"): a start at or after the
 * end moves the end to half an hour after it, an end at or before the start moves the start to half an hour before it.
 * The answer is the time that moved, for the line under the fields, or null. The break is not moved: one that no longer
 * fits shows as wrong, at its own box.
 */
export function seekHoursTime(before: HoursDoc | null, part: string, time: string): { hours: HoursDoc; moved: HoursMove | null } {
    const next: HoursDoc = Object.assign({}, before || {});
    const two = (value: number): string => (value < 10 ? '0' : '') + String(value);
    const clock = (minutes: number): string => two(Math.floor(minutes / 60)) + ':' + two(minutes % 60);
    const picked = clockMinutes(time);
    let moved: HoursMove | null = null;
    if (part === 'end') {
        next.end = time;
        const start = clockMinutes(next.start);
        if (picked !== null && start !== null && start >= picked && picked >= 30) {
            next.start = clock(picked - 30);
            moved = { part: 'start', time: next.start };
        }
    } else {
        next.start = time;
        const end = clockMinutes(next.end);
        if (picked !== null && end !== null && end <= picked && picked <= 1410) {
            next.end = clock(picked + 30);
            moved = { part: 'end', time: next.end };
        }
    }
    return { hours: next, moved: moved };
}
export function setHoursTime(config: Config, part: string, time: string): HoursMove | null {
    const sought = seekHoursTime(hoursOf(config), part, time);
    putHours(config, sought.hours);
    return sought.moved;
}
/** The line right after a pick of the hours that moved the other time: "Chrona changed End (17:30) to fit." */
export function hoursMovedText(moved: HoursMove | null, w: Record<string, string>): string {
    if (!moved) return '';
    return w.avBreakMoved.replace('{list}', w.avBreakMovedItem.replace('{field}', moved.part === 'end' ? w.avEnd : w.avStart).replace('{hours}', clockText(moved.time, w)));
}
/** The break's switch: a fixed break of 30 minutes from 12:00 when it is turned on (a stored break says its kind); off, the draft holds no break. */
export function setBreakOn(config: Config, on: boolean): void {
    putBreak(config, on ? Object.assign({}, FIXED_BREAK_START) : null);
}
/** A fixed break's start. A floating break has no clock time: its values are hours from each shift's start (setBreakHours). */
export function setBreakTime(config: Config, time: string): void {
    const held = breakOf(config);
    if (!held || breakFlexible(held)) return;
    putBreak(config, Object.assign({}, held, { start: time }));
}
/** The most hours Earliest start lists: half a day into the shift (Matt 2026-11-24: "add all the way up to 12"). The stored range stays 0 to 24. */
export const BREAK_EARLIEST_MOST = 12;
/** A floating break's value that the page moved to fit a pick (seekBreakHours). */
export type BreakMove = { part: string; hours: number };
/** The room a floating break's window needs, in hours on the half-hour: its length rounded up, and half an hour with no whole length (the latest end is after the earliest start). */
export function breakRoom(minutes: number | undefined): number {
    const length = typeof minutes === 'number' && minutes >= 1 && Math.floor(minutes) === minutes ? minutes : 0;
    return Math.max(0.5, Math.ceil(length / 30) / 2);
}
/**
 * A pick of one of a floating break's hours values, with the other two moved to the nearest values that hold (Matt
 * 2026-11-24: "consider goal seeking to help the user"): every list offers its whole range, no pick is refused, and
 * none leaves the three contradicting each other (AGENTS.md section 0.2). The rules are the server's: the latest end
 * is the earliest start plus the break's length or later, and the shortest shift is the latest end or longer.
 * A later earliest start moves the latest end forward, and the shortest shift with it; an earlier latest end moves the
 * earliest start back and a later one moves the shortest shift forward; a shorter shortest shift moves the latest end
 * back, and the earliest start with it. A pick no arrangement can hold (a latest end shorter than the break itself) goes
 * to the nearest value that one can. `moved` lists each value that is not what it was or what was picked, in the
 * fields' order. A value not set is left not set.
 */
export function seekBreakHours(before: BreakDoc, part: string, hours: number): { held: BreakDoc; moved: BreakMove[] } {
    const held: BreakDoc = Object.assign({}, before);
    const room = Math.min(breakRoom(held.minutes), BREAK_HOURS_MOST);
    let earliest = typeof held.earliestHours === 'number' ? held.earliestHours : null;
    let latest = typeof held.latestEndHours === 'number' ? held.latestEndHours : null;
    let shortest = typeof held.minShiftHours === 'number' ? held.minShiftHours : null;
    if (part === 'earliestHours') {
        earliest = Math.min(hours, BREAK_HOURS_MOST - room);
        if (latest !== null && latest < earliest + room) latest = earliest + room;
        if (latest !== null && shortest !== null && shortest < latest) shortest = latest;
    } else if (part === 'latestEndHours') {
        latest = Math.max(hours, room);
        if (earliest !== null && earliest > latest - room) earliest = latest - room;
        if (shortest !== null && shortest < latest) shortest = latest;
    } else {
        shortest = Math.max(hours, room);
        if (latest !== null && latest > shortest) latest = shortest;
        if (latest !== null && earliest !== null && earliest > latest - room) earliest = latest - room;
    }
    const now: Record<string, number | null> = { earliestHours: earliest, latestEndHours: latest, minShiftHours: shortest };
    const moved: BreakMove[] = [];
    for (const one of BREAK_HOURS) {
        const value = now[one];
        if (value === null) continue;
        const was = one === part ? hours : (before as Record<string, unknown>)[one];
        (held as Record<string, unknown>)[one] = value;
        if (was !== value) moved.push({ part: one, hours: value });
    }
    return { held: held, moved: moved };
}
/**
 * One of a floating break's hours values, as picked: the other two move to fit it (seekBreakHours), and the answer
 * lists what moved, for the line under the fields. A fixed break has no hours.
 */
export function setBreakHours(config: Config, part: string, hours: number): BreakMove[] {
    const before = breakOf(config);
    if (!before || !breakFlexible(before) || BREAK_HOURS.indexOf(part) < 0) return [];
    const sought = seekBreakHours(before, part, hours);
    putBreak(config, sought.held);
    return sought.moved;
}
/** The line right after a pick that moved other values: which fields Chrona moved and to what ("Chrona changed Latest end (12.5 h) and Only on shifts over (12.5 h) to fit."). Empty when nothing moved. */
export function breakMovedText(moved: BreakMove[], w: Record<string, string>): string {
    if (moved.length === 0) return '';
    const labels: Record<string, string> = { earliestHours: w.avBreakEarliest, latestEndHours: w.avBreakLatest, minShiftHours: w.avBreakMinShift };
    const items = moved.map((one) => w.avBreakMovedItem.replace('{field}', labels[one.part]).replace('{hours}', breakHoursText(one.hours, w)));
    const list = items.length === 1 ? items[0] : items.slice(0, -1).join(', ') + ' ' + w.and + ' ' + items[items.length - 1];
    return w.avBreakMoved.replace('{list}', list);
}
/** Whether a break is a floating one: the choice reads Flexible. */
export function breakFlexible(held: BreakDoc | null | undefined): boolean {
    return !!held && held.kind === BREAK_FLOATING;
}
/**
 * The choice Fixed or Flexible. The length goes with the break: the kind picked keeps the length the break has, or none
 * when it has none (nothing is filled in). The kind's other values are a clock time (Fixed) or hours from each shift's
 * start (Flexible), so none goes across: `kept` gives them, that kind's break as the builder last left it on this visit
 * of the section, which the page keeps and hands back; with none, the kind's starting values (FIXED_BREAK_START,
 * FLEXIBLE_BREAK_START). The stored break holds only the picked kind's members. The kind the break already has changes
 * nothing, and neither does a draft with no break.
 */
export function setBreakKind(config: Config, kind: string, kept?: BreakDoc | null): void {
    const held = breakOf(config);
    if (!held || held.kind === kind || (kind !== BREAK_FIXED && kind !== BREAK_FLOATING)) return;
    const from: BreakDoc = kept && kept.kind === kind ? kept : kind === BREAK_FLOATING ? FLEXIBLE_BREAK_START : FIXED_BREAK_START;
    const start: BreakDoc = kind === BREAK_FLOATING ? FLEXIBLE_BREAK_START : FIXED_BREAK_START;
    const next: BreakDoc = { kind: kind };
    if (kind === BREAK_FIXED) next.start = from.start || start.start;
    else for (const part of BREAK_HOURS) (next as Record<string, unknown>)[part] = typeof (from as Record<string, unknown>)[part] === 'number' ? (from as Record<string, unknown>)[part] : (start as Record<string, unknown>)[part];
    if (typeof held.minutes === 'number') next.minutes = held.minutes;
    putBreak(config, next);
}
/** Break length as its box shows it: the stored whole minutes; empty with none. */
export function breakLengthText(held: BreakDoc | null | undefined): string {
    return held && typeof held.minutes === 'number' ? String(held.minutes) : '';
}
/** What Break length takes of a typed or pasted text: its digits. Anything else is refused, and so is a fifth digit, which leaves the box as it was. */
export function typedBreakLength(text: string, before: string): { digits: string; refused: boolean } {
    const digits = text.replace(/\D/g, '');
    if (digits.length > BREAK_DIGITS) return { digits: before, refused: true };
    return { digits: digits, refused: digits !== text };
}
/** Break length from its box, for either kind: whole minutes; cleared, the break holds no length and the box says one is needed. */
export function setBreakMinutes(config: Config, digits: string): void {
    const before = breakOf(config);
    if (!before) return;
    const held: BreakDoc = Object.assign({}, before);
    if (digits) held.minutes = Number(digits);
    else delete held.minutes;
    putBreak(config, held);
}
/** A clock time as minutes of the day; null for a text that is no HH:mm. */
export function clockMinutes(time: string | undefined): number | null {
    const found = /^(\d{2}):(\d{2})$/.exec(time || '');
    return found ? Number(found[1]) * 60 + Number(found[2]) : null;
}
/**
 * A fixed break's end as HH:mm: its start plus its length, on the clock of the usual hours (the one place the page works
 * it out, as AdapterAvailability.FixedBreakEnd is the server's). It may fall on any minute: 11:30 and 45 minutes is
 * 12:15. Null while the start or a whole length of 1 or more is missing, for a floating break, and past 24:00.
 */
export function fixedBreakEnd(held: BreakDoc | null | undefined): string | null {
    if (!held || breakFlexible(held)) return null;
    const from = clockMinutes(held.start);
    const length = held.minutes;
    if (from === null || typeof length !== 'number' || length < 1 || Math.floor(length) !== length) return null;
    const to = from + length;
    if (to > 1440) return null;
    const two = (value: number): string => (value < 10 ? '0' : '') + String(value);
    return two(Math.floor(to / 60)) + ':' + two(to % 60);
}
/**
 * What is wrong with the break as the draft holds it, at once, before the server answers: the same rules, codes, places
 * and order as the server's check of the hours (AdapterAvailability.Hours), which still checks every draft. Both kinds:
 * a length not set, or below 1 or not whole. A fixed break: a start not set; a break outside the hours (its start
 * before them, or its start plus its length after them). A floating break: each hours value not set, or not a half-hour
 * step from 0 to 24; a latest end at or before the earliest start; a length longer than the time between them; a
 * shortest shift below the latest end. Empty with no break, or with usual hours off.
 */
export function breakProblems(config: Config): Problem[] {
    const held = breakOf(config);
    const hours = hoursOf(config);
    if (!held) return [];
    const flexible = breakFlexible(held);
    const out: Problem[] = [];
    const add = (code: string, part: string, kind: string, parameters?: ProblemParameter[]): void => {
        out.push(parameters ? { code: code, place: PLACE_BREAK + part, kind: kind, sentence: '', parameters: parameters } : { code: code, place: PLACE_BREAK + part, kind: kind, sentence: '' });
    };
    let length: number | null = null;
    if (typeof held.minutes !== 'number') add('break_length_not_set', '/minutes', 'toSet');
    else if (held.minutes < 1 || Math.floor(held.minutes) !== held.minutes) add('break_length_not_whole', '/minutes', 'toFix', [{ name: 'minutes', value: String(held.minutes) }]);
    else length = held.minutes;
    // A fixed break lies inside the usual hours while they are on; with them off it is a clock time of any shift.
    const on = !!hours && hours.on === true;
    const start = on ? clockMinutes(hours ? hours.start : undefined) : null;
    const end = on ? clockMinutes(hours ? hours.end : undefined) : null;
    const ordered = start !== null && end !== null && end > start;
    if (!flexible) {
        // A fixed break: its start, and its end worked out from the length, inside the hours. It has no end of its own.
        const at = clockMinutes(held.start);
        if (at === null) add('break_start_not_set', '/start', 'toSet');
        if (at === null || length === null) return out;
        if (at + length > 1440) {
            add('break_outside_hours', '', 'toFix', [{ name: 'most', value: String(1440 - at) }]);
            return out;
        }
        if (!ordered || (at >= (start as number) && at + length <= (end as number))) return out;
        // A start inside the hours whose end falls after them: the problem says the longest length that fits, as the server's does.
        if (at >= (start as number) && at < (end as number)) add('break_outside_hours', '', 'toFix', [{ name: 'most', value: String((end as number) - at) }]);
        else add('break_outside_hours', '', 'toFix');
        return out;
    }
    // A floating break: each hours value as elapsed minutes from a shift's start, then how they stand to each other.
    const value = (part: string, code: string): number | null => {
        const given = (held as Record<string, unknown>)[part];
        if (typeof given !== 'number') {
            add(code, '/' + part, 'toSet');
            return null;
        }
        if (Math.floor(given * 2) !== given * 2 || given < 0 || given > BREAK_HOURS_MOST) {
            add('break_hours_not_half_hour', '/' + part, 'toFix', [{ name: 'hours', value: String(given) }]);
            return null;
        }
        return given * 60;
    };
    const earliest = value('earliestHours', 'break_earliest_not_set');
    const latest = value('latestEndHours', 'break_latest_end_not_set');
    const shortest = value('minShiftHours', 'break_min_shift_not_set');
    if (earliest !== null && latest !== null && latest <= earliest) {
        add('break_ends_before_start', '/latestEndHours', 'toFix');
        return out;
    }
    if (earliest !== null && latest !== null && length !== null && length > latest - earliest) add('break_longer_than_window', '/minutes', 'toFix', [{ name: 'minutes', value: String(length) }, { name: 'most', value: String(latest - earliest) }]);
    if (latest !== null && shortest !== null && shortest < latest) add('break_min_shift_before_latest_end', '/minShiftHours', 'toFix', [{ name: 'latest', value: String(latest / 60) }]);
    return out;
}
/** The break's field a problem is at: 'minutes', 'start', 'earliestHours', 'latestEndHours' or 'minShiftHours'; '' for the break as a whole, or for a place that is not the break's. */
export function breakPart(place: string): string {
    return place.indexOf(PLACE_BREAK + '/') === 0 ? place.slice(PLACE_BREAK.length + 1) : '';
}
/** The label of the break's field a problem is at, as the footer names it: Break length, Break starts, Earliest start, Latest end, Only on shifts over, or Break for the break as a whole. */
export function breakFieldLabel(problem: Problem, w: Record<string, string>): string {
    const part = breakPart(problem.place);
    if (part === 'minutes') return w.avBreakLength;
    if (part === 'start') return w.avBreakStart;
    if (part === 'earliestHours') return w.avBreakEarliest;
    if (part === 'latestEndHours') return w.avBreakLatest;
    if (part === 'minShiftHours') return w.avBreakMinShift;
    return w.avBreakLabel;
}
/**
 * The first field of the break that is empty or wrong: its label, as the footer names it, and the control the footer's
 * link goes to. Nothing is saved until it is entered or fixed. Null when the break can be saved, or when there is none.
 */
export function breakWrong(config: Config, w: Record<string, string>): { label: string; focus: string } | null {
    const found = breakProblems(config);
    if (found.length === 0) return null;
    const part = breakPart(found[0].place);
    // A fixed break outside the hours: one that only ends after them is wrong at its length, another at its start. The
    // footer names the field, where the focus goes.
    if (!part && parameterOf(found[0].parameters, 'most')) return { label: w.avBreakLength, focus: 'av-break-minutes' };
    if (!part) return { label: w.avBreakStart, focus: 'av-break-start' };
    return { label: breakFieldLabel(found[0], w), focus: 'av-break-' + part };
}
/** A length as the page writes it: "30 min"; "?" for a length not set. */
export function breakLength(minutes: number | undefined, w: Record<string, string>): string {
    return typeof minutes === 'number' ? w.avBreakMinutes.replace('{minutes}', String(minutes)) : '?';
}
/** A number of hours as the page writes it, with the language's decimal mark: "3", "1.5", "1,5"; "?" for none. */
export function hoursNumber(hours: number | undefined, w: Record<string, string>): string {
    return typeof hours === 'number' ? String(hours).replace('.', w.avDecimalMark) : '?';
}
/** A value of a list of hours, as its option and its box show it: "3 h", "1.5 h". */
export function breakHoursText(hours: number, w: Record<string, string>): string {
    return w.avBreakHours.replace('{hours}', hoursNumber(hours, w));
}
/**
 * The line under the break's fields: what the choice means for the plan, with the values in the boxes. Fixed: the time
 * Auto Schedule keeps free, to the end worked out from the length. Flexible: the length it fits, how many hours into
 * each shift, and which shifts get it: "Auto Schedule fits a 30 min break between 3 and 5 hours into each shift over 6
 * hours." Empty while a value is missing.
 */
export function breakLine(held: BreakDoc | null | undefined, w: Record<string, string>): string {
    if (!held) return '';
    if (!breakFlexible(held)) {
        const end = held.start ? fixedBreakEnd(held) : null;
        return end && held.start ? w.avBreakFixedLine.replace('{start}', clockText(held.start, w)).replace('{end}', clockText(end, w)) : '';
    }
    if (typeof held.minutes !== 'number' || BREAK_HOURS.some((part) => typeof (held as Record<string, unknown>)[part] !== 'number')) return '';
    return w.avBreakFlexibleLine.replace('{length}', breakLength(held.minutes, w)).replace('{earliest}', hoursNumber(held.earliestHours, w))
        .replace('{latest}', hoursNumber(held.latestEndHours, w)).replace('{shift}', hoursNumber(held.minShiftHours, w));
}
/** Every half-hour of a day, 00:00 to 23:30. */
export function halfHours(): string[] {
    const out: string[] = [];
    for (let hour = 0; hour < 24; hour++) {
        const two = (hour < 10 ? '0' : '') + String(hour);
        out.push(two + ':00', two + ':30');
    }
    return out;
}
/** The times Start offers: every half-hour. */
export function startTimes(): TimeOption[] {
    return halfHours().map((time) => ({ value: time, disabled: false }));
}
/** The times End offers: every half-hour up to 24:00, whatever Start holds; an end at or before the start moves the start (setHoursTime). */
export function endTimes(): TimeOption[] {
    return halfHours().slice(1).concat(['24:00']).map((time) => ({ value: time, disabled: false }));
}
/** The times a fixed break's start offers: only inside the hours. */
export function breakStartTimes(start: string | undefined, end: string | undefined): TimeOption[] {
    return halfHours().filter((time) => time >= (start || '00:00') && time < (end || '24:00')).map((time) => ({ value: time, disabled: false }));
}
/**
 * The times a time picker lists: the valid ones. A time that is not a valid choice is left out (AGENTS.md section 0.2;
 * Matt 2026-11-23 on the break's list: "are we overbuilding this simple drop down a bit hey?"), and the picker says in
 * one quiet line under it why the list is short.
 */
export function listedTimes<T extends { disabled: boolean }>(options: T[]): T[] {
    return options.filter((option) => !option.disabled);
}
/** Whether a picker's list is shorter than its values: it then says why under the field. */
export function timesLeftOut(options: { disabled: boolean }[]): boolean {
    return options.some((option) => option.disabled);
}
/** Half-hour steps of hours, from `from` to `to`, both included. */
export function halfHourSteps(from: number, to: number): number[] {
    const out: number[] = [];
    for (let halves = Math.ceil(from * 2); halves <= to * 2; halves++) out.push(halves / 2);
    return out;
}
/**
 * The hours a floating break's three fields offer: every half hour of the field's whole range, whatever the other two
 * hold (Matt 2026-11-24: "not complex rules hidden away to make the user guess"). Earliest start: 0 to 12 hours into the
 * shift, and a stored value past 12 with them. Latest end and Only on shifts over: 0 to 24. A pick that conflicts with
 * another field moves that field (seekBreakHours); none is left out or disabled.
 */
export function breakEarliestHours(held?: number): HoursOption[] {
    const steps = halfHourSteps(0, BREAK_EARLIEST_MOST);
    if (typeof held === 'number' && steps.indexOf(held) < 0) steps.push(held);
    return steps.map((hours) => ({ value: hours, disabled: false }));
}
export function breakLatestEndHours(): HoursOption[] {
    return halfHourSteps(0, BREAK_HOURS_MOST).map((hours) => ({ value: hours, disabled: false }));
}
export function breakMinShiftHours(): HoursOption[] {
    return halfHourSteps(0, BREAK_HOURS_MOST).map((hours) => ({ value: hours, disabled: false }));
}
/**
 * The times Break starts offers for a fixed break: inside the hours; a time that would put the break's end, its start
 * plus its length, after the end of the hours is not valid (`disabled`), so no pick is outside them (AGENTS.md section
 * 0.2): the picker leaves it out (listedTimes). With no whole length of 1 or more, or no end of the hours, every one is valid.
 */
export function fixedBreakStartTimes(start: string | undefined, end: string | undefined, minutes: number | undefined): TimeOption[] {
    // With no end of the hours (usual hours off), the day's end bounds the break.
    const to = clockMinutes(end || '24:00');
    const length = typeof minutes === 'number' && minutes >= 1 && Math.floor(minutes) === minutes ? minutes : 0;
    return breakStartTimes(start, end).map((option) => {
        const from = clockMinutes(option.value);
        return { value: option.value, disabled: length > 0 && to !== null && from !== null && from + length > to };
    });
}
/** Beside a fixed break's start and length: where it ends, worked out, in the page's clock ("Ends 12:15"); empty while it can't be worked out. */
export function fixedBreakEndText(held: BreakDoc | null | undefined, w: Record<string, string>): string {
    const end = fixedBreakEnd(held);
    return end ? w.avBreakEnds.replace('{end}', clockText(end, w)) : '';
}
/** The seven days' short names in a language, Monday first. */
export function dayNames(locale: string): string[] {
    const format = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
    // 1 January 2024 is a Monday.
    return WEEKDAYS.map((day, index) => format.format(new Date(Date.UTC(2024, 0, 1 + index))));
}
/** The days of the hours in short: a run of three or more as its ends ("Mon–Fri"), the others one by one. */
export function daysText(days: string[] | undefined, locale: string, w: Record<string, string>): string {
    const names = dayNames(locale);
    const on = WEEKDAYS.map((day) => (days || []).indexOf(day) >= 0);
    const parts: string[] = [];
    for (let index = 0; index < 7; index++) {
        if (!on[index]) continue;
        let last = index;
        while (last + 1 < 7 && on[last + 1]) last++;
        if (last - index >= 2) parts.push(names[index] + '–' + names[last]);
        else for (let one = index; one <= last; one++) parts.push(names[one]);
        index = last;
    }
    return parts.length > 0 ? parts.join(', ') : w.avNoDays;
}
/** Usual hours in one line, in the page's clock: "Mon–Fri 08:00-17:00, break 12:00-12:30" (a fixed break to its worked-out end); with a floating break, "Mon–Fri 08:00-17:00, break 30 min, 3-5 h in, shifts over 6 h", each piece short enough for the rail. */
export function hoursText(hours: HoursDoc, locale: string, w: Record<string, string>): string {
    const time = (value: string | null | undefined): string => (value ? clockText(value, w) : '?');
    return daysText(hours.days, locale, w) + ' ' + time(hours.start) + '-' + time(hours.end);
}
/** The break in one line, in the page's clock: "break 12:00-12:30" (a fixed break to its worked-out end); "break 30 min, 3-5 h in, shifts over 6 h". */
export function breakText(held: BreakDoc, w: Record<string, string>): string {
    const time = (value: string | null | undefined): string => (value ? clockText(value, w) : '?');
    return breakFlexible(held)
        ? w.avSumBreakFlexible.replace('{length}', breakLength(held.minutes, w)).replace('{earliest}', hoursNumber(held.earliestHours, w)).replace('{latest}', hoursNumber(held.latestEndHours, w)).replace('{shift}', hoursNumber(held.minShiftHours, w))
        : w.avSumBreak.replace('{start}', time(held.start)).replace('{end}', time(fixedBreakEnd(held)));
}
/** What the rail says of Availability, as its parts: the usual hours or "No usual hours", the break, and the count of tables (setup-pages.md section 3). */
export function availabilitySummary(config: Config, locale: string, w: Record<string, string>): string[] {
    const hours = hoursOf(config);
    const tables: Record<string, boolean> = {};
    sourcesOf(config).forEach((source) => {
        if (source.rows && source.rows.table) tables[source.rows.table] = true;
    });
    const count = Object.keys(tables).length;
    const parts: string[] = [];
    if (hours && typeof hours.on === 'boolean') parts.push(hours.on ? hoursText(hours, locale, w) : w.avNoHours);
    const held = breakOf(config);
    if (held) parts.push(breakText(held, w));
    if (count > 0) parts.push(count === 1 ? w.avOneTable : w.avTables.replace('{count}', String(count)));
    return parts;
}

/** A source's place, as the server names it in its problems. */
export function sourcePlace(index: number): string {
    return PLACE_SOURCES + '/' + index;
}
/** The source a place is in and the part of it ("rows", "starts", "ends/modifiers/0", "decides/matches"); null for a place that is no source's. */
export function sourceAt(place: string): { index: number; part: string } | null {
    const found = /^\/resources\/availability\/(\d+)(?:\/(.*))?$/.exec(place);
    return found ? { index: Number(found[1]), part: found[2] || '' } : null;
}
function changeSource(config: Config, index: number, change: (source: SourceDoc) => SourceDoc): void {
    const sources = sourcesOf(config);
    if (index < 0 || index >= sources.length) return;
    putSources(config, sources.map((source, at) => (at === index ? change(source) : source)));
}
/** A new source, with everything still to set; its index. */
export function addSource(config: Config): number {
    const sources = sourcesOf(config);
    putSources(config, sources.concat([{}]));
    return sources.length;
}
export function removeSource(config: Config, index: number): void {
    putSources(config, sourcesOf(config).filter((source, at) => at !== index));
}
/** Undo of Remove: the source goes back where it was. */
export function restoreSource(config: Config, index: number, source: SourceDoc): void {
    const sources = sourcesOf(config).slice();
    sources.splice(Math.min(index, sources.length), 0, source);
    putSources(config, sources);
}
/** Changing the related table resets the source: its filter, Starts, Ends and meaning belong to the table before. The same table again changes nothing. */
export function setSourceRows(config: Config, index: number, rows: RowsDoc): void {
    changeSource(config, index, (source) => (canonical(source.rows) === canonical(rows) ? source : { rows: rows }));
}
export function setSourceFilter(config: Config, index: number, filter: FilterDoc | null): void {
    changeSource(config, index, (source) => {
        const next: SourceDoc = Object.assign({}, source);
        if (filter) next.filter = filter;
        else delete next.filter;
        return next;
    });
}
function withSourceValue(source: SourceDoc, key: string, value: ValueDoc): SourceDoc {
    const next: SourceDoc = Object.assign({}, source);
    if (key === 'ends') next.ends = value;
    else next.starts = value;
    return next;
}
export function sourceValue(source: SourceDoc, key: string): ValueDoc | null {
    return (key === 'ends' ? source.ends : source.starts) || null;
}
/** Picking a column for Starts or Ends: another column clears the modifiers and the end date's answer (setup-pages.md section 5.2). */
export function pickSourceColumn(config: Config, index: number, key: string, path: PathDoc): void {
    changeSource(config, index, (source) => {
        const before = sourceValue(source, key);
        return before && before.path && canonical(before.path) === canonical(path) ? source : withSourceValue(source, key, { path: path });
    });
}
/** "A fixed value" for Starts or Ends: a date and time, still to enter. */
export function pickSourceFixed(config: Config, index: number, key: string): void {
    changeSource(config, index, (source) => {
        const before = sourceValue(source, key);
        return before && before.fixed ? source : withSourceValue(source, key, { fixed: { type: 'dateTime' } });
    });
}
export function setSourceFixed(config: Config, index: number, key: string, fixed: FixedDoc): void {
    changeSource(config, index, (source) => withSourceValue(source, key, { fixed: fixed }));
}
export function setSourceModifiers(config: Config, index: number, key: string, mods: ModDoc[]): void {
    changeSource(config, index, (source) => {
        const before = sourceValue(source, key);
        if (!before || !before.path) return source;
        const value: ValueDoc = Object.assign({}, before);
        if (mods.length > 0) value.modifiers = mods;
        else delete value.modifiers;
        return withSourceValue(source, key, value);
    });
}
export function setSourceEndIncluded(config: Config, index: number, included: boolean): void {
    changeSource(config, index, (source) => (source.ends ? withSourceValue(source, 'ends', Object.assign({}, source.ends, { endDateIncluded: included })) : source));
}
/** What a row means. Only "It depends on a column" holds a column that decides: the others drop it with its matches. */
export function setSourceMeans(config: Config, index: number, means: string): void {
    changeSource(config, index, (source) => {
        const next: SourceDoc = Object.assign({}, source, { means: means });
        if (means !== 'byColumn') delete next.decides;
        return next;
    });
}
/** The column that decides. Another column clears its matches (setup-pages.md section 7.3). */
export function setDecider(config: Config, index: number, path: PathDoc): void {
    changeSource(config, index, (source) => (source.decides && source.decides.column && canonical(source.decides.column) === canonical(path) ? source : Object.assign({}, source, { decides: { column: path } })));
}
export function setDeciderMatches(config: Config, index: number, matches: MatchDoc[], anyOther: { to?: string } | undefined): void {
    changeSource(config, index, (source) => {
        const decides: DeciderDoc = { column: source.decides ? source.decides.column : undefined };
        if (matches.length > 0) decides.matches = matches;
        if (anyOther) decides.anyOther = anyOther;
        return Object.assign({}, source, { decides: decides });
    });
}
/** "Add a match" for a value with none: the source's matches with one more for the value, its meaning still to pick. `row` is that match. */
export function withDeciderMatch(source: SourceDoc, unmatched: FixedDoc): { matches: MatchDoc[]; row: number } {
    const matches = ((source.decides && source.decides.matches) || []).slice();
    let row = -1;
    matches.forEach((match, index) => {
        if (row < 0 && match.from && match.from.type === unmatched.type && match.from.value === unmatched.value) row = index;
    });
    if (row < 0) {
        matches.push({ from: { type: unmatched.type, value: unmatched.value } });
        row = matches.length - 1;
    }
    return { matches: matches, row: row };
}
/** A related table as its box and a card name it: the lookups on the way, the table, and the lookup that points back when the server says the table is listed once for each ("Customer › Blocks by Technician"). */
export function sourceTableText(table: SourceTableDoc, w: Record<string, string>): string {
    const path = table.lookupNames.concat([table.displayName]).join(' › ');
    return table.twice && table.lookupName ? w.avByLookup.replace('{table}', path).replace('{lookup}', table.lookupName) : path;
}
/** The table a source's rows name, from the answer and the tables picked since; null while the list is not read, or when the server does not list it. */
export function sourceTableOf(tables: SourceTablesDoc | null, rows: RowsDoc | undefined): SourceTableDoc | null {
    if (!tables || !rows) return null;
    const key = canonical(rows);
    const lists = [tables.picked || [], tables.owned, tables.everyResource];
    for (let i = 0; i < lists.length; i++) {
        for (let j = 0; j < lists[i].length; j++) if (canonical(lists[i][j].rows) === key) return lists[i][j];
    }
    return null;
}
/** The answer with a table picked from a search added to its picked tables, so its card names it. */
export function withPicked(tables: SourceTablesDoc, table: SourceTableDoc): SourceTablesDoc {
    if (sourceTableOf({ owned: [], everyResource: [], picked: tables.picked }, table.rows)) return tables;
    return Object.assign({}, tables, { picked: (tables.picked || []).concat([table]) });
}
/**
 * A level of the related table picker with its next page of one list added (part `sources` with a continuation): the
 * rows already drawn stay, the page's rows follow, and the list goes on from the page's own continuation. A page names
 * one list; the other keeps what it holds.
 */
export function withSourcesPage(level: SourceTablesDoc, group: 'owned' | 'every', page: SourceTablesDoc): SourceTablesDoc {
    const next: SourceTablesDoc = Object.assign({}, level);
    if (group === 'owned') {
        next.owned = level.owned.concat(page.owned);
        next.ownedNext = page.ownedNext;
        next.ownedMore = page.ownedMore;
    } else {
        next.everyResource = level.everyResource.concat(page.everyResource);
        next.everyResourceNext = page.everyResourceNext;
        next.everyResourceMore = page.everyResourceMore;
    }
    return next;
}
/** Why a listed table cannot be a source, in the user's language; the server's sentence for a code the page does not know. */
export function sourceRefusal(table: SourceTableDoc, w: Record<string, string>): string {
    if (!table.refused && !table.refusedCode) return '';
    if (table.refusedCode === 'source_table_is_work_table') return w.avRefWork;
    if (table.refusedCode === 'source_table_no_dates') return w.avRefNoDates;
    return (table.refusedCode && codeKnown(table.refusedCode) ? w[wordKey(table.refusedCode)] : '') || table.refused || '';
}
/** chr_AdapterDescribe's answer for the part `sources`; null when it lacks what the picker draws. */
export function sourceTablesOf(value: Record<string, unknown>): SourceTablesDoc | null {
    const held = value.sources as SourceTablesDoc | undefined;
    const whole = (list: unknown): boolean => Array.isArray(list) && (list as SourceTableDoc[]).filter((one) => !one || !one.rows || typeof one.rows.table !== 'string' || !one.rows.table || !Array.isArray(one.lookupNames) || typeof one.displayName !== 'string' || (!!one.refused && typeof one.refusedCode !== 'string') || (one.twice !== undefined && typeof one.twice !== 'boolean')).length === 0;
    const flag = (value: unknown): boolean => value === undefined || typeof value === 'boolean';
    const next = (value: unknown): boolean => value === undefined || (typeof value === 'string' && value.length > 0);
    const steps = (list: unknown): boolean => list === undefined || (Array.isArray(list) && (list as SourceStepDoc[]).filter((one) => !one || typeof one.lookup !== 'string' || !one.lookup || typeof one.displayName !== 'string' || typeof one.table !== 'string' || !one.table || typeof one.tableName !== 'string').length === 0);
    if (!held || !whole(held.owned) || !whole(held.everyResource) || (held.picked !== undefined && !whole(held.picked)) || !flag(held.ownedMore) || !flag(held.everyResourceMore) || !next(held.ownedNext) || !next(held.everyResourceNext) || !steps(held.steps)) return null;
    if (held.owned.filter((one) => one.rows.everyResource === true || typeof one.rows.lookup !== 'string').length > 0 || held.everyResource.filter((one) => one.rows.everyResource !== true).length > 0) return null;
    return held;
}

/** What the Availability check reads: the tables, the mode, the usual hours, the sources, and the resources' Which filter and Time zone field its days are read inside. */
export function availabilityKey(config: Config): string {
    const own = (config.resources || {}) as Record<string, unknown>;
    const fields = (own.fields || {}) as Record<string, unknown>;
    return canonical({ resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, usualHours: own.usualHours, break: own.break, availability: own.availability, filter: own.filter, timeZone: fields.timeZone });
}
/**
 * The check's answer for the Availability section, or for Starts or Ends of one source; null when it lacks what the
 * section draws, which is a failed check and never a pass (AGENTS.md section 0.1).
 */
export function availabilityAnswerOf(value: Record<string, unknown>): AvailabilityAnswer | null {
    const base = fieldsAnswerOf(value, 'resources', 'availability');
    const held = value.availability as { from?: unknown; days?: unknown; usualHours?: unknown; sources?: unknown } | undefined;
    if (!base) return null;
    // Connect's own problem stops the check before the section is read: the answer then says nothing of it.
    if (!held) return base.sample || base.counts ? null : Object.assign({}, base, { from: '', usualHours: '', sources: [], days: null, zone: '' });
    if (typeof held.from !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(held.from) || held.days !== 5 || ['used', 'off', 'notStated', 'leftOut'].indexOf(String(held.usualHours)) < 0 || !Array.isArray(held.sources)) return null;
    const sources = held.sources as SourceAnswerDoc[];
    if (sources.filter((one, index) => !one || one.source !== index || typeof one.finished !== 'boolean' || (one.sample !== undefined && (typeof one.sample.rows !== 'number' || typeof one.sample.cannotRead !== 'number' || typeof one.sample.defaults !== 'number'))).length > 0) return null;
    const sample = (((value.samples || {}) as Record<string, unknown>).availability || {}) as { availability?: unknown; timeZone?: unknown };
    let days: SampleDayDoc[] | null = null;
    if (sample.availability !== undefined) {
        days = sample.availability as SampleDayDoc[];
        if (!Array.isArray(days) || days.length !== 5) return null;
        const wrong = days.filter((day) => !day || typeof day.date !== 'string' || DAY_RESULTS.indexOf(day.result) < 0 || !Array.isArray(day.available) || !Array.isArray(day.reasons) || day.reasons.filter((reason) => !reason || DAY_REASONS.indexOf(reason.kind) < 0 || typeof reason.sentence !== 'string').length > 0 || day.available.filter((span) => !span || typeof span.start !== 'string' || typeof span.end !== 'string').length > 0);
        if (wrong.length > 0) return null;
    }
    if (sample.timeZone !== undefined && typeof sample.timeZone !== 'string') return null;
    return Object.assign({}, base, { from: held.from, usualHours: String(held.usualHours), sources: sources, days: days, zone: typeof sample.timeZone === 'string' ? sample.timeZone : '' });
}
/** Availability in the rail: its state and counts, for the draft as it stands. Not checked after a failed check; To set and To fix stay (setup-pages.md section 4). */
export function availabilityState(check: AvailabilityCheck, key: string): { kind: StateKind | ''; toSet: number; toFix: number; notReady: number } {
    const none = { kind: '' as StateKind | '', toSet: 0, toFix: 0, notReady: 0 };
    if (check.key !== key) return none;
    const answer = check.answer;
    const toSet = answer ? answer.toSet : 0;
    const toFix = answer ? answer.toFix : 0;
    if (toFix > 0) return { kind: 'fix', toSet: toSet, toFix: toFix, notReady: 0 };
    if (toSet > 0) return { kind: 'set', toSet: toSet, toFix: 0, notReady: 0 };
    if (check.state === 'failed' || check.pass === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0, notReady: 0 };
    if (!answer || answer.blocked.length > 0 || check.state !== 'done' || check.pass !== 'done' || !answer.counts) return none;
    return { kind: answer.counts.notReady > 0 ? 'attention' : 'done', toSet: 0, toFix: 0, notReady: answer.counts.notReady };
}
/** The first setting of the section that is wrong (a To fix problem), as a place; empty when none is. Nothing is saved until it is fixed. */
export function availabilityWrong(check: AvailabilityCheck, key: string): string {
    if (!checkAnswered(check, key) || !check.answer) return '';
    const wrong = check.answer.problems.filter((problem) => problem.kind === 'toFix');
    return wrong.length > 0 ? wrong[0].place : '';
}
/** A source card's state in the one state language, from its own problems and the resources that fail on it. Done shows only once the pass over every resource has finished. */
export function sourceState(problems: Problem[], failing: number, finished: boolean, passDone: boolean): StateKind | '' {
    if (problems.filter((problem) => problem.kind === 'toFix').length > 0) return 'fix';
    if (problems.length > 0 || !finished) return 'set';
    if (!passDone) return '';
    return failing > 0 ? 'attention' : 'done';
}
/** The problems of one source: at its place or under it. */
export function sourceProblems(problems: Problem[], index: number): Problem[] {
    const place = sourcePlace(index);
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}

// ---- words for each code the Availability check gives (AdapterAvailability.cs, AdapterAvailabilityCheck.cs,
// AdapterAvailabilityDays.cs, AdapterAvailabilityRows.cs). Starts and Ends are values of the value engine: their codes
// have the fields' words (FIELD_WORDS, MODIFIER_CODES); a filter's codes have the filters' (FILTER_WORDS).
export const AVAILABILITY_WORDS: Record<string, string> = {
    usual_hours_not_stated: 'avpNotStated',
    usual_hours_no_day: 'avpNoDay',
    usual_hours_start_not_set: 'avpStartNotSet',
    usual_hours_end_not_set: 'avpEndNotSet',
    time_not_on_half_hour: 'avpHalfHour',
    usual_hours_end_before_start: 'avpEndBeforeStart',
    break_start_not_set: 'avpBreakStartNotSet',
    break_outside_hours: 'avpBreakOutside',
    break_length_not_set: 'avpBreakLengthNotSet',
    break_length_not_whole: 'avpBreakLengthNotWhole',
    break_longer_than_window: 'avpBreakLongerThanWindow',
    break_earliest_not_set: 'avpBreakEarliestNotSet',
    break_latest_end_not_set: 'avpBreakLatestNotSet',
    break_min_shift_not_set: 'avpBreakMinShiftNotSet',
    break_hours_not_half_hour: 'avpBreakHoursNotHalfHour',
    break_ends_before_start: 'avpBreakLatestBeforeEarliest',
    break_min_shift_before_latest_end: 'avpBreakMinShiftBeforeLatest',
    no_available_source: 'avpNoAvailable',
    source_table_not_set: 'avpTableNotSet',
    source_table_is_work_table: 'avpTableIsWork',
    source_table_no_dates: 'avpTableNoDates',
    source_meaning_not_set: 'avpMeaningNotSet',
    decider_not_set: 'avpDeciderNotSet',
    decider_wrong_type: 'avpDeciderType',
};
/** A source's table that can no longer be reached, by code: the engine's path codes at the table's own place, which end with "Pick another table." */
export const SOURCE_TABLE_WORDS: Record<string, string> = { related_table_not_found: 'avpTableGone', table_not_found: 'avpTableGone', related_table_not_linked: 'avpNotLinked', column_not_found: 'avpLookupGone' };
/** A record's problem in an availability row or a usual hour, by code, where the fields' short phrase does not say it. */
export const AVAILABILITY_RECORD_WORDS: Record<string, string> = { ends_before_start: 'avrEndsBefore' };
/** Whether the page has words for a code the Availability check gives as a setup problem. */
export function availabilityCodeKnown(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(AVAILABILITY_WORDS, code) || Object.prototype.hasOwnProperty.call(SOURCE_TABLE_WORDS, code) || fieldCodeKnown(code) || filterCodeKnown(code);
}
/**
 * A setup problem of the section in the user's language, from its code, its place and its parameters. `resources` is
 * the resource table's own plural. Starts and Ends read as a field does (`label` is the value's name); a match reads as
 * in Match values, with "means" for "becomes". A code the page does not know shows the server's sentence.
 */
export function availabilityProblemText(problem: Problem, label: string, resources: string, w: Record<string, string>): string {
    const at = sourceAt(problem.place);
    const part = at ? at.part : '';
    const of = (name: string): string => parameterOf(problem.parameters, name);
    if (part === 'rows' && SOURCE_TABLE_WORDS[problem.code]) {
        const text = w[SOURCE_TABLE_WORDS[problem.code]].replace(/\{(\w+)\}/g, (all, name: string) => of(name) || (name === 'tableName' ? of('table') : name === 'columnName' ? of('column') : ''));
        return text;
    }
    if (part === 'rows' && (problem.code === 'table_not_supported' || problem.code === 'table_kind_unknown')) return wordsFor(problem.code, problem.parameters, w) || problem.sentence;
    if (problem.code === 'usual_hours_not_stated') return w.avpNotStated.replace('{resources}', resources);
    // A fixed break that ends after the hours: the longest length that fits, from its start to their end.
    if (problem.code === 'break_outside_hours' && /^\d+$/.test(of('most'))) return w.avpBreakFixedPastEnd.replace('{most}', of('most'));
    // The longest the break can be is the time between its earliest start and latest end, in whole minutes.
    if (problem.code === 'break_longer_than_window') return /^\d+$/.test(of('most')) ? w.avpBreakLongerThanWindow.replace('{most}', of('most')) : problem.sentence;
    if (problem.code === 'source_table_no_dates') return of('tableName') ? w.avpTableNoDates.replace('{tableName}', of('tableName')) : problem.sentence;
    if (problem.code === 'decider_wrong_type') {
        const gives = TYPE_WORDS[of('gives')];
        return gives && of('columnName') ? w.avpDeciderType.replace('{columnName}', of('columnName')).replace('{gives}', w[gives]) : problem.sentence;
    }
    // A shortest shift below the latest end: the hours it must reach, the latest end's.
    if (problem.code === 'break_min_shift_before_latest_end') return /^\d+(\.5)?$/.test(of('latest')) ? w.avpBreakMinShiftBeforeLatest.replace('{latest}', hoursNumber(Number(of('latest')), w)) : problem.sentence;
    if (Object.prototype.hasOwnProperty.call(AVAILABILITY_WORDS, problem.code)) return w[AVAILABILITY_WORDS[problem.code]];
    if (part === 'decides/matches') {
        if (problem.code === 'match_to_not_set') return of('value') ? w.avpMeans.replace('{value}', of('value')) : problem.sentence;
        if (problem.code === 'match_other_not_set') return w.avpOtherMeans;
        return modifierProblemText(problem, of('here') || '', w);
    }
    if (part.indexOf('filter') === 0) return filterProblemText(problem, w);
    if (part === 'starts' || part === 'ends' || part.indexOf('starts/') === 0 || part.indexOf('ends/') === 0) {
        if (problem.code === 'field_not_set') return part.indexOf('ends') === 0 ? w.avpEndsNotSet : w.avpStartsNotSet;
        if (problem.code === 'same_column_twice') return w.avpSameColumn;
        return fieldProblemText(problem, label, w);
    }
    return wordsFor(problem.code, problem.parameters, w) || problem.sentence;
}
/**
 * A resource's problem with its availability as a short phrase: a row with no start or end, one that ends at or before
 * its start, a value with no match, a usual hour a clock change breaks on a day. Any other code reads as under a field.
 */
export function availabilityRecordText(cause: { code: string; place: string; sentence: string; parameters?: ProblemParameter[] }, locale: string, w: Record<string, string>): string {
    const at = sourceAt(cause.place);
    const part = at ? at.part : '';
    const of = (name: string): string => parameterOf(cause.parameters, name);
    if (cause.place.indexOf(PLACE_HOURS) === 0 && (cause.code === 'time_does_not_exist' || cause.code === 'time_occurs_twice')) {
        const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(of('date'));
        if (!found || !of('time')) return cause.sentence;
        const day = new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]))).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
        return (cause.code === 'time_does_not_exist' ? w.avrHoursSkipped : w.avrHoursTwice).replace('{time}', clockText(of('time'), w)).replace('{date}', day);
    }
    if (cause.code === 'value_empty' && part === 'starts') return w.avrNoStart;
    if (cause.code === 'value_empty' && part === 'ends') return w.avrNoEnd;
    if (cause.code === 'value_empty' && part === 'decides/column') return of('columnName') ? w.avrNoMeaning.replace('{columnName}', of('columnName')) : cause.sentence;
    if (AVAILABILITY_RECORD_WORDS[cause.code]) return w[AVAILABILITY_RECORD_WORDS[cause.code]];
    return recordProblemText(cause.code, cause.parameters, cause.sentence, w);
}
/** A date of the preview as its line names it: "Mon 16 Nov". */
export function dayText(date: string, locale: string): string {
    const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
    if (!found) return date;
    return new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]))).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
}
/** The five days the preview reads, as its caption names them: "Mon 16 Nov – Fri 20 Nov". */
export function daysRange(days: SampleDayDoc[], locale: string): string {
    return days.length === 0 ? '' : dayText(days[0].date, locale) + ' – ' + dayText(days[days.length - 1].date, locale);
}
/** A day's result in words, in the page's clock: "Available 08:00-12:00, 13:00-17:00", "Not available", "Can’t be read". */
export function dayResultText(day: SampleDayDoc, w: Record<string, string>): string {
    if (day.result === 'available') return w.avDayAvailable.replace('{times}', day.available.map((span) => clockRange(span.start, span.end, w)).join(', '));
    return day.result === 'notAvailable' ? w.avDayNot : w.avDayUnread;
}
/** One reason of a day in words, from its data: usual hours; not a usual working day; usual hours not set; usual hours left out; no Available row; the source, its value and its time; or what can't be read. */
export function dayReasonText(reason: DayReasonDoc, locale: string, w: Record<string, string>): string {
    if (reason.kind === 'usualHours') return w.avWhyHours;
    if (reason.kind === 'notWorkingDay') return w.avWhyNotWorking;
    if (reason.kind === 'usualHoursNotStated') return w.avWhyHoursNotStated;
    if (reason.kind === 'usualHoursLeftOut') return w.avWhyHoursLeftOut;
    if (reason.kind === 'noAvailableRow') return w.avWhyNoRow;
    // A floating break of a shift whose window starts this day: its length and its window on the record's clock; that the
    // shift's Not available time leaves it no room; or that a shift that starts this day is too short for one.
    if (reason.kind === 'noBreakRoom') return w.avPreviewNoBreakRoom;
    if (reason.kind === 'noBreakShort') return typeof reason.hours === 'number' ? w.avPreviewNoBreakShort.replace('{hours}', breakHoursText(reason.hours, w)) : reason.sentence;
    if (reason.kind === 'break') {
        if (typeof reason.minutes !== 'number' || !reason.start || !reason.end) return reason.sentence;
        return w.avPreviewBreak.replace('{length}', breakLength(reason.minutes, w)).replace('{start}', clockText(reason.start, w)).replace('{end}', clockText(reason.end, w));
    }
    // A fixed break on a usual working day: from its start to its end, the start plus the length, on the record's clock.
    if (reason.kind === 'fixedBreak') return reason.start && reason.end ? w.avPreviewFixedBreak.replace('{start}', clockText(reason.start, w)).replace('{end}', clockText(reason.end, w)) : reason.sentence;
    const table = reason.tableName || '';
    if (reason.kind === 'source') {
        if (!table) return reason.sentence;
        return table + (reason.label ? ': ' + reason.label : '') + (reason.start && reason.end ? ' ' + clockRange(reason.start, reason.end, w) : '');
    }
    const problem = reason.problem;
    if (!problem) return reason.sentence;
    // The setting the problem comes from says how it reads: a usual hour a clock change breaks, or a row's start, end or meaning.
    if (!reason.place) return reason.sentence;
    const what = availabilityRecordText({ code: problem.code, place: reason.place, sentence: problem.sentence, parameters: problem.parameters }, locale, w);
    return !table ? what : w.rvCause.replace('{field}', table).replace('{what}', () => what);
}
/** What an open source says of the sample resource's rows: how many on the five days, how many can't be read, how many took a default. */
export function sourceSampleText(name: string, sample: { rows: number; cannotRead: number; defaults: number }, w: Record<string, string>): string {
    const parts = [(sample.rows === 0 ? w.avRowsNone : sample.rows === 1 ? w.avRowsOne : w.avRowsMany.replace('{count}', String(sample.rows))).replace('{name}', name)];
    if (sample.cannotRead > 0) parts.push(w.avRowsUnread.replace('{count}', String(sample.cannotRead)));
    if (sample.defaults > 0) parts.push(sample.defaults === 1 ? w.avRowsDefaultOne : w.avRowsDefaultMany.replace('{count}', String(sample.defaults)));
    return parts.join(' ');
}
/** What a row means, as a closed card says it. */
export function meansText(source: SourceDoc, column: string, w: Record<string, string>): string {
    if (source.means === 'available') return w.avSumAvailable;
    if (source.means === 'notAvailable') return w.avSumNot;
    if (source.means === 'byColumn') return column ? w.avSumDepends.replace('{column}', column) : w.avSumDependsNone;
    return '';
}
// ------------------------------------------------------------ skills (setup-pages.md sections 7.4 and 8.4)
// The Skills section of the resources' step and the Required skills section of the work step draw what
// chr_AdapterCheckDraft answers for `resources.skills` and `work.requiredSkills`: the setup problems, each part's and each
// date's value for the table's sample record, the sample's skills, and the records not ready. The rules here are the
// page's own: what a change resets, the titles and summaries, and the words for each code. Which columns a part and a
// date can read, which tables are refused, what a chain takes and every value are the server's (decision D1).
export type SkillSide = 'held' | 'required';
/** A validity date as the draft holds it: a date-only column on the same place as the skill, or the stated choice of none. */
export type SkillDateDoc = { column?: string; none?: boolean };
export type SkillSourceDoc = { parts?: ValueDoc[]; filter?: FilterDoc; validFrom?: SkillDateDoc; validTo?: SkillDateDoc; emptyDate?: string };
export type ValidityDoc = { kind: string; from?: string; to?: string };
export type SkillLineDoc = { source: number; skill: string; validity?: ValidityDoc; usedDefault: boolean };
export type UnreadableSkillDoc = { source: number; place: string; problem: SampleProblemDoc };
export type SampleSkillsDoc = { count: number; first: SkillLineDoc[]; unreadable: UnreadableSkillDoc[]; leftOut: number[] };
export type SourceRecordsDoc = { count: number; records: RecordRef[] };
export type SkillSourceAnswerDoc = { source: number; finished: boolean; table?: string; tableName?: string; listPart?: number; notReady?: SourceRecordsDoc; usedDefault?: SourceRecordsDoc };
/** One answer of a skills check: a Fields answer (problems, sample, counts, causes) with each source and the sample's skills. */
export type SkillsAnswer = FieldsAnswer & { sources: SkillSourceAnswerDoc[]; skills: SampleSkillsDoc | null };
/** A skills check on the page: the sample's answer first, then the pass over every record. `key` is the draft it was asked for. */
export type SkillsCheck = { state: ReadState; key: string; answer: SkillsAnswer | null; failure: Failure | null; pass: ReadState; passFailure: Failure | null };
/** A skill source as "What changes" says it (SkillSourceSaid). */
export type SkillDateSaidDoc = { none?: boolean; column?: PathSaidDoc };
export type SkillSaidDoc = { parts: ValueSaidDoc[]; table?: SaidTable; filter?: FilterSaidDoc; validFrom?: SkillDateSaidDoc; validTo?: SkillDateSaidDoc; emptyDate?: string };

export const NO_SKILLS: SkillsCheck = { state: 'idle', key: '', answer: null, failure: null, pass: 'idle', passFailure: null };
export const SKILL_STEP: Record<SkillSide, Side> = { held: 'resources', required: 'work' };
export const SKILL_SECTION: Record<SkillSide, 'skills' | 'requiredSkills'> = { held: 'skills', required: 'requiredSkills' };
export const SKILL_PLACE: Record<SkillSide, string> = { held: '/resources/skills', required: '/work/requiredSkills' };
export const SKILL_SCOPE: Record<SkillSide, string> = { held: 'resources.skills', required: 'work.requiredSkills' };
export const VALIDITY_KINDS = ['always', 'dated', 'noLimit', 'notKnown'];

export function skillSourcesOf(config: Config, side: SkillSide): SkillSourceDoc[] {
    const held = ((config[SKILL_STEP[side]] || {}) as Record<string, unknown>)[SKILL_SECTION[side]];
    return Array.isArray(held) ? (held as SkillSourceDoc[]) : [];
}
export function putSkillSources(config: Config, side: SkillSide, sources: SkillSourceDoc[]): void {
    const step = SKILL_STEP[side];
    const holder = (config[step] || {}) as Record<string, unknown>;
    if (sources.length > 0) holder[SKILL_SECTION[side]] = sources;
    else delete holder[SKILL_SECTION[side]];
    if (Object.keys(holder).length > 0) config[step] = holder;
    else delete config[step];
}
/** A source's place, as the server names it in its problems. */
export function skillSourcePlace(side: SkillSide, index: number): string {
    return SKILL_PLACE[side] + '/' + index;
}
/** The source a place is in, with the part of it ("parts/1", "parts/1/modifiers/0", "validFrom", "emptyDate", "filter/items/0"); null for a place that is no skill source's. */
export function skillAt(place: string): { side: SkillSide; index: number; part: string } | null {
    const found = /^\/(resources\/skills|work\/requiredSkills)\/(\d+)(?:\/(.*))?$/.exec(place);
    return found ? { side: found[1] === 'resources/skills' ? 'held' : 'required', index: Number(found[2]), part: found[3] || '' } : null;
}
/** The part a place names inside its source, from 0; -1 when it names none. */
export function skillPartAt(place: string): number {
    const at = skillAt(place);
    const found = at ? /^parts\/(\d+)(\/|$)/.exec(at.part) : null;
    return found ? Number(found[1]) : -1;
}
/** The steps of a part's path up to and with its step into a related table's rows, as the picker's trail; null when the part reads no rows. */
export function partRows(part: ValueDoc | undefined): string[] | null {
    if (!part || !part.path) return null;
    const trail = trailOf(part.path);
    for (let i = 0; i < trail.length; i++) if (trail[i].charAt(0) === '~') return trail.slice(0, i + 1);
    return null;
}
/** The related table a source reads, as the trail to its rows: that of its first part that reads rows; null when none does. */
export function skillRows(source: SkillSourceDoc, but?: number): string[] | null {
    const parts = source.parts || [];
    for (let i = 0; i < parts.length; i++) {
        const rows = i === but ? null : partRows(parts[i]);
        if (rows) return rows;
    }
    return null;
}
/** The logical name of the related table a trail to rows ends on. */
export function rowsTable(rows: string[] | null): string {
    const last = rows && rows.length > 0 ? trailStep(rows[rows.length - 1]) : null;
    return last && last.rows ? last.rows.table : '';
}
function changeSkillSource(config: Config, side: SkillSide, index: number, change: (source: SkillSourceDoc) => SkillSourceDoc): void {
    const sources = skillSourcesOf(config, side);
    if (index < 0 || index >= sources.length) return;
    putSkillSources(config, side, sources.map((source, at) => (at === index ? change(source) : source)));
}
/**
 * A source after a change of its parts (setup-pages.md section 7.4, Resets): when it reads another related table than
 * before, or no longer reads one, or now reads one, Which rows count, the two dates and the empty-date choice belong to
 * the place before and go.
 */
function withParts(before: SkillSourceDoc, parts: ValueDoc[]): SkillSourceDoc {
    const next: SkillSourceDoc = Object.assign({}, before, { parts: parts });
    if (canonical(skillRows(before)) !== canonical(skillRows(next))) {
        delete next.filter;
        delete next.validFrom;
        delete next.validTo;
        delete next.emptyDate;
    }
    return next;
}
/** A new source: one part, with everything still to set; its index. */
export function addSkillSource(config: Config, side: SkillSide): number {
    const sources = skillSourcesOf(config, side);
    putSkillSources(config, side, sources.concat([{ parts: [{}] }]));
    return sources.length;
}
export function removeSkillSource(config: Config, side: SkillSide, index: number): void {
    putSkillSources(config, side, skillSourcesOf(config, side).filter((source, at) => at !== index));
}
/** Undo of Remove: the source goes back where it was. */
export function restoreSkillSource(config: Config, side: SkillSide, index: number, source: SkillSourceDoc): void {
    const sources = skillSourcesOf(config, side).slice();
    sources.splice(Math.min(index, sources.length), 0, source);
    putSkillSources(config, side, sources);
}
/** Picking a column for a part: another column clears the part's modifiers (setup-pages.md section 5.2); the same column again changes nothing. */
export function pickSkillColumn(config: Config, side: SkillSide, index: number, part: number, path: PathDoc): void {
    changeSkillSource(config, side, index, (source) => {
        const parts = source.parts || [];
        const before = parts[part];
        if (before && before.path && canonical(before.path) === canonical(path)) return source;
        return withParts(source, parts.map((one, at) => (at === part ? { path: path } : one)));
    });
}
/** "A fixed value" for a part: a text, still to enter. */
export function pickSkillFixed(config: Config, side: SkillSide, index: number, part: number): void {
    changeSkillSource(config, side, index, (source) => {
        const parts = source.parts || [];
        if (parts[part] && parts[part].fixed) return source;
        return withParts(source, parts.map((one, at) => (at === part ? { fixed: { type: 'text' } } : one)));
    });
}
export function setSkillFixed(config: Config, side: SkillSide, index: number, part: number, fixed: FixedDoc): void {
    changeSkillSource(config, side, index, (source) => Object.assign({}, source, { parts: (source.parts || []).map((one, at) => (at === part ? { fixed: fixed } : one)) }));
}
export function setSkillModifiers(config: Config, side: SkillSide, index: number, part: number, mods: ModDoc[]): void {
    changeSkillSource(config, side, index, (source) =>
        Object.assign({}, source, {
            parts: (source.parts || []).map((one, at) => {
                if (at !== part || !one.path) return one;
                const value: ValueDoc = Object.assign({}, one);
                if (mods.length > 0) value.modifiers = mods;
                else delete value.modifiers;
                return value;
            }),
        }),
    );
}
export function addSkillPart(config: Config, side: SkillSide, index: number): void {
    changeSkillSource(config, side, index, (source) => Object.assign({}, source, { parts: (source.parts || []).concat([{}]) }));
}
/** Removes a part; the last part stays (setup-pages.md section 7.4, Parts). */
export function removeSkillPart(config: Config, side: SkillSide, index: number, part: number): void {
    changeSkillSource(config, side, index, (source) => ((source.parts || []).length < 2 ? source : withParts(source, (source.parts || []).filter((one, at) => at !== part))));
}
/** Moves a part one place up (-1) or down (1). The parts read the same table as before, so nothing is reset. */
export function moveSkillPart(config: Config, side: SkillSide, index: number, part: number, by: number): void {
    changeSkillSource(config, side, index, (source) => {
        const parts = (source.parts || []).slice();
        const to = part + by;
        if (part < 0 || to < 0 || part >= parts.length || to >= parts.length) return source;
        const held = parts[part];
        parts[part] = parts[to];
        parts[to] = held;
        return Object.assign({}, source, { parts: parts });
    });
}
export function setSkillFilter(config: Config, side: SkillSide, index: number, filter: FilterDoc | null): void {
    changeSkillSource(config, side, index, (source) => {
        const next: SkillSourceDoc = Object.assign({}, source);
        if (filter) next.filter = filter;
        else delete next.filter;
        return next;
    });
}
/** Whether a source's dates read a column: the empty-date choice is asked only then. */
export function skillDated(source: SkillSourceDoc): boolean {
    return !!(source.validFrom && source.validFrom.column) || !!(source.validTo && source.validTo.column);
}
/** Valid from or Valid to: a column, or the stated choice of no date. With no date column left the draft holds no empty-date choice. */
export function setSkillDate(config: Config, side: SkillSide, index: number, which: 'validFrom' | 'validTo', date: SkillDateDoc): void {
    changeSkillSource(config, side, index, (source) => {
        const next: SkillSourceDoc = Object.assign({}, source);
        next[which] = date.column ? { column: date.column } : { none: true };
        if (!skillDated(next)) delete next.emptyDate;
        return next;
    });
}
export function setSkillEmptyDate(config: Config, side: SkillSide, index: number, meaning: string): void {
    changeSkillSource(config, side, index, (source) => Object.assign({}, source, { emptyDate: meaning }));
}
/** What a skills check reads: the tables, the mode, the side's sources, and its table's Which filter and Time zone field the records and dates are read inside. */
export function skillsKey(config: Config, side: SkillSide): string {
    const own = (config[SKILL_STEP[side]] || {}) as Record<string, unknown>;
    const fields = (own.fields || {}) as Record<string, unknown>;
    return canonical({ side: side, resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, sources: own[SKILL_SECTION[side]], filter: own.filter, timeZone: fields.timeZone });
}
/**
 * The check's answer for a skills section, or for one part of a source; null when it lacks what the section draws,
 * which is a failed check and never a pass (AGENTS.md section 0.1).
 */
export function skillsAnswerOf(value: Record<string, unknown>, side: SkillSide): SkillsAnswer | null {
    const step = SKILL_STEP[side];
    const base = fieldsAnswerOf(value, step);
    if (!base) return null;
    const held = value.skills as { sources?: unknown } | undefined;
    // Connect's own problem, or a Which filter that cannot be run, stops the check before the section is read.
    if (!held) return base.counts || (base.sample && base.blocked.length === 0) ? null : Object.assign({}, base, { sources: [], skills: null });
    if (!Array.isArray(held.sources)) return null;
    const sources = held.sources as SkillSourceAnswerDoc[];
    const counted = (one: SourceRecordsDoc | undefined): boolean => one === undefined || (!!one && typeof one.count === 'number' && isRecordList(one.records));
    if (sources.filter((one, index) => !one || one.source !== index || typeof one.finished !== 'boolean' || !counted(one.notReady) || !counted(one.usedDefault) || (one.listPart !== undefined && typeof one.listPart !== 'number')).length > 0) return null;
    const sample = ((value.samples || {}) as Record<string, { skills?: SampleSkillsDoc } | undefined>)[SIDE_KEY[step]];
    let skills: SampleSkillsDoc | null = null;
    if (sample && sample.skills !== undefined) {
        skills = sample.skills;
        if (!skills || typeof skills.count !== 'number' || !Array.isArray(skills.first) || !Array.isArray(skills.unreadable) || !Array.isArray(skills.leftOut)) return null;
        if (skills.first.filter((line) => !line || typeof line.source !== 'number' || typeof line.skill !== 'string' || (line.validity !== undefined && (!line.validity || VALIDITY_KINDS.indexOf(line.validity.kind) < 0))).length > 0) return null;
        if (skills.unreadable.filter((line) => !line || typeof line.source !== 'number' || typeof line.place !== 'string' || !line.problem || typeof line.problem.code !== 'string').length > 0) return null;
        if (skills.leftOut.filter((index) => typeof index !== 'number').length > 0) return null;
    }
    return Object.assign({}, base, { sources: sources, skills: skills });
}
/**
 * A skills section in the rail: Optional while the side has no source; else its state and counts for the draft as it
 * stands. Not checked after a failed check; To set and To fix stay (setup-pages.md section 4).
 */
export function skillsState(check: SkillsCheck, key: string, sources: number): { kind: StateKind | '' | 'optional'; toSet: number; toFix: number; notReady: number } {
    if (sources === 0) return { kind: 'optional', toSet: 0, toFix: 0, notReady: 0 };
    const none = { kind: '' as StateKind | '', toSet: 0, toFix: 0, notReady: 0 };
    if (check.key !== key) return none;
    const answer = check.answer;
    const toSet = answer ? answer.toSet : 0;
    const toFix = answer ? answer.toFix : 0;
    if (toFix > 0) return { kind: 'fix', toSet: toSet, toFix: toFix, notReady: 0 };
    if (toSet > 0) return { kind: 'set', toSet: toSet, toFix: 0, notReady: 0 };
    if (check.state === 'failed' || check.pass === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0, notReady: 0 };
    if (!answer || answer.blocked.length > 0 || check.state !== 'done' || check.pass !== 'done' || !answer.counts) return none;
    return { kind: answer.counts.notReady > 0 ? 'attention' : 'done', toSet: 0, toFix: 0, notReady: answer.counts.notReady };
}
/** The first setting of the section that is wrong (a To fix problem), as a place; empty when none is. Nothing is saved until it is fixed. */
export function skillsWrong(check: SkillsCheck, key: string): string {
    if (!checkAnswered(check, key) || !check.answer) return '';
    const wrong = check.answer.problems.filter((problem) => problem.kind === 'toFix');
    return wrong.length > 0 ? wrong[0].place : '';
}
/** The problems of one source: at its place or under it. */
export function skillSourceProblems(problems: Problem[], side: SkillSide, index: number): Problem[] {
    const place = skillSourcePlace(side, index);
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** What the page itself knows is still to set in a source, before the server answers: a part with nothing picked, a date not stated, an empty-date choice not made. */
export function skillUnset(source: SkillSourceDoc, side: SkillSide): number {
    const parts = source.parts || [];
    let count = parts.length === 0 ? 1 : parts.filter((part) => !part.path && !part.fixed).length;
    if (side === 'held') {
        if (!source.validFrom) count++;
        if (!source.validTo) count++;
        if (skillDated(source) && !source.emptyDate) count++;
    }
    return count;
}
/** What the rail says of a skills section: where the one source reads from, or the count of sources (setup-pages.md section 3). */
export function skillsSummary(sources: SkillSourceDoc[], where: (source: SkillSourceDoc) => string, w: Record<string, string>): string {
    if (sources.length === 0) return '';
    return sources.length === 1 ? where(sources[0]) : w.skSources.replace('{count}', String(sources.length));
}
/** A source's title: its parts' names joined as a skill is (" · "), or "Source n" while no part is picked. `names` holds a name for each part, empty for one not picked. */
export function skillTitle(names: string[], index: number, w: Record<string, string>): string {
    return names.filter((name) => !!name).length > 0 ? names.map((name) => name || '?').join(' · ') : w.avSourceN.replace('{n}', String(index + 1));
}
/**
 * A part's name for a closed card: its column's own name, or its fixed text; empty for a part not picked. Null while a
 * table on its way is not read: the card then shows no name for it, never the column's logical name.
 */
export function skillPartName(part: ValueDoc, table: string, tables: Tables): string | null {
    if (part.fixed) return fixedText(part.fixed);
    if (!part.path) return '';
    const labels = pathLabels(table, part.path, tables);
    return labels.known ? labels.column : null;
}
/**
 * The tables on the ways of a side's picked parts that the page has not asked for yet, each once: a closed card names
 * its parts and its dates by them. A source's dates are columns of the table its rows are, which is on a part's way.
 */
export function skillTablesWanted(sources: SkillSourceDoc[], table: string, tables: Tables): string[] {
    const out: string[] = [];
    sources.forEach((source) =>
        (source.parts || []).forEach((part) => {
            if (!part.path) return;
            tablesOfPath(table, part.path, tables).forEach((name) => {
                if (!tables[name] && out.indexOf(name) < 0) out.push(name);
            });
        })
    );
    return out;
}
/** A day of a validity as the preview writes it: "1 Jan 2027". */
export function skillDay(date: string | undefined, locale: string): string {
    const found = /^(\d{4})-(\d{2})-(\d{2})/.exec(date || '');
    if (!found) return date || '';
    return new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]))).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
/** When a skill is valid, in words: always, from a day to a day, with no end date, with no limit, or not known. */
export function validityText(validity: ValidityDoc | undefined, locale: string, w: Record<string, string>): string {
    if (!validity) return '';
    if (validity.kind === 'always') return w.skAlways;
    if (validity.kind === 'notKnown') return w.skNotKnown;
    const from = validity.from ? skillDay(validity.from, locale) : '';
    const to = validity.to ? skillDay(validity.to, locale) : '';
    if (from && to) return w.skFromTo.replace('{from}', from).replace('{to}', to);
    if (from) return w.skFromOnly.replace('{from}', from);
    return to ? w.skToOnly.replace('{to}', to) : w.noLimit;
}

// ---- words for each code the skills checks give (AdapterSkills.cs, AdapterSkillsCheck.cs). A part is a value of the
// value engine: its codes have the fields' words (FIELD_WORDS, MODIFIER_CODES); a filter's codes have the filters'.
export const SKILL_WORDS: Record<string, string> = {
    skill_no_part: 'skpNoPart',
    skill_part_not_set: 'skpPart',
    skill_second_list: 'skpSecondList',
    skill_table_is_work_table: 'skpTableIsWork',
    skill_table_is_resource_table: 'skpTableIsResource',
    skill_table_no_text: 'skpTableNoText',
    skill_one_table: 'skpOneTable',
    valid_from_not_stated: 'skpFrom',
    valid_to_not_stated: 'skpTo',
    skill_date_wrong_type: 'skpDateType',
    empty_date_not_stated: 'skpEmptyDate',
    dates_on_required_skill: 'skpDatesOnRequired',
};
/** A record's problem with its skills, by code. */
export const SKILL_RECORD_WORDS: Record<string, string> = { skill_part_empty: 'skrPartEmpty', skill_validity_unknown: 'skrUnknown' };
/** Why a skill source cannot read a table's rows, by code, as the picker says it under the table. */
export const SKILL_REFUSALS: Record<string, string> = { skill_table_is_work_table: 'skRefWork', skill_table_is_resource_table: 'skRefResource', skill_table_no_text: 'skRefNoText', skill_one_table: 'skRefOneTable', path_too_deep: 'tooDeep' };
/** Whether the page has words for a code a skills check gives as a setup problem. */
export function skillCodeKnown(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(SKILL_WORDS, code) || Object.prototype.hasOwnProperty.call(SOURCE_TABLE_WORDS, code) || fieldCodeKnown(code) || filterCodeKnown(code);
}
/**
 * A setup problem of a skills section in the user's language, from its code, its place and its parameters. A part reads
 * as a field does (its label is "Part n"); a date by its own name; which rows count as a filter. A code the page does
 * not know shows the server's sentence.
 */
export function skillProblemText(problem: Problem, names: Names, w: Record<string, string>, locale?: string): string {
    const at = skillAt(problem.place);
    const part = at ? at.part : '';
    const of = (name: string): string => parameterOf(problem.parameters, name);
    const filled = (key: string): string => w[key].replace('{resource}', names.resource).replace('{work}', names.work);
    const partIndex = skillPartAt(problem.place);
    const partLabel = w.skPartN.replace('{n}', String(partIndex + 1));
    if (problem.code === 'skill_part_not_set') return partIndex >= 0 ? w.skpPart.replace('{n}', String(partIndex + 1)) : problem.sentence;
    if (part.indexOf('filter') === 0) return filterProblemText(problem, w, locale);
    if (part.indexOf('validFrom') === 0 || part.indexOf('validTo') === 0) {
        const label = part.indexOf('validFrom') === 0 ? w.skValidFrom : w.skValidTo;
        if (problem.code === 'same_column_twice') return w.skpSameDate;
        if (problem.code === 'skill_date_wrong_type') return of('columnName') ? w.skpDateType.replace('{columnName}', of('columnName')).replace('{field}', label) : problem.sentence;
        if (Object.prototype.hasOwnProperty.call(SKILL_WORDS, problem.code)) return filled(SKILL_WORDS[problem.code]);
        return fieldProblemText(problem, label, w);
    }
    // The related table itself can no longer be reached: the words end with "Pick another table."
    if (partIndex >= 0 && (problem.code === 'related_table_not_found' || problem.code === 'table_not_found' || problem.code === 'related_table_not_linked')) {
        return w[SOURCE_TABLE_WORDS[problem.code]].replace(/\{(\w+)\}/g, (all, name: string) => of(name) || (name === 'tableName' ? of('table') : name === 'columnName' ? of('column') : ''));
    }
    if (problem.code === 'skill_table_no_text') return of('tableName') ? w.skpTableNoText.replace('{tableName}', of('tableName')) : problem.sentence;
    if (Object.prototype.hasOwnProperty.call(SKILL_WORDS, problem.code)) return filled(SKILL_WORDS[problem.code]);
    if (partIndex >= 0) return fieldProblemText(problem, partLabel, w);
    return wordsFor(problem.code, problem.parameters, w) || problem.sentence;
}
/** A record's problem with a skill as a short phrase: an empty part, a validity that is not known; any other code reads as under a field. */
export function skillRecordText(cause: { code: string; sentence: string; parameters?: ProblemParameter[] }, w: Record<string, string>, names?: Record<string, string>): string {
    const key = SKILL_RECORD_WORDS[cause.code];
    if (!key) return recordProblemText(cause.code, cause.parameters, cause.sentence, w, names);
    const column = parameterOf(cause.parameters, 'columnName');
    return column ? w[key].replace('{columnName}', column) : w[key + 'Other'];
}
/** Why the rows of a table cannot be read by a skill source, as the picker says it; the server's sentence for a code the page does not know. `first` is the starting table's name, for the depth sentence. */
export function skillRefusal(relation: RelationInfo, first: string, names: { resource: string; work: string }, w: Record<string, string>): string {
    if (!relation.refused && !relation.refusedCode) return '';
    const key = relation.refusedCode ? SKILL_REFUSALS[relation.refusedCode] : '';
    if (key) return w[key].replace('{table}', first).replace('{resource}', names.resource).replace('{work}', names.work);
    return (relation.refusedCode && codeKnown(relation.refusedCode) ? wordsFor(relation.refusedCode, undefined, w) : '') || relation.refused || '';
}
/**
 * A skill source in one line, for "What changes": where it reads, its parts with their modifiers joined as a skill
 * is, which rows count, and for skills held the two dates and what an empty date means. `record` is the table's own name.
 */
export function skillSaid(said: SkillSaidDoc, held: boolean, record: string, locale: string, w: Record<string, string>): string {
    const out: string[] = [];
    const label = (field: string, what: string): string => w.rvCause.replace('{field}', field).replace('{what}', () => what);
    const where = said.table ? (said.table.missing ? w.rvGone.replace('{name}', () => (said.table as SaidTable).displayName) : said.table.displayName) : w.onTheRecord.replace('{table}', record);
    const parts = (said.parts || []).map((part) => (part.column || part.fixed ? valueSaid(part, locale, w) : w.rvNotSet));
    out.push(label(where, parts.length > 0 ? parts.join(' + ') : w.rvNotSet));
    if (said.table) out.push(said.filter ? label(w.avSumFiltered, filterSaid(said.filter, locale, w)) : w.avSumAll);
    if (held) {
        const date = (one: SkillDateSaidDoc | undefined, none: string): string => (!one ? w.rvNotSet : one.none ? none : pathSaid(one.column, w));
        out.push(label(w.skValidFrom, date(said.validFrom, w.skNoStart)));
        out.push(label(w.skValidTo, date(said.validTo, w.skNoEnd)));
        if ((said.validFrom && said.validFrom.column) || (said.validTo && said.validTo.column)) out.push(label(w.skEmptyShort, said.emptyDate === 'noLimit' ? w.noLimit : said.emptyDate === 'notKnown' ? w.skNotKnown : w.rvNotSet));
    }
    return out.join(' · ');
}

// ---- preferences (setup-pages.md section 8.3; S10.2)
// The preferences section of the work step draws what chr_AdapterCheckDraft answers for `work.preferences`: the setup
// problems, what each preference names for the work table's sample record, and the result by meaning. The rules here are
// the page's own: what a change resets, the titles and summaries, and the words for each code. Which lookups can be
// picked, which tables are refused, which resources a preference names and which of them Excluded takes away are the
// server's (decision D1): the page never works out "Excluded wins".
export type PreferenceDoc = { meaning?: string; lookup?: PathDoc; filter?: FilterDoc };
export type PreferenceAnswerDoc = { preference: number; finished: boolean; table?: string; tableName?: string };
/** What one preference names for the sample record, on its own: the first five names, how many more, and how many are left out. */
export type SamplePreferenceDoc = { preference: number; meaning?: string; names: RecordRef[]; more?: number; outside?: number };
export type PreferenceNameDoc = { id: string; name: string; preferences: number[] };
export type PreferenceMeaningDoc = { meaning: string; preferences: number[]; state: string; count: number; names: PreferenceNameDoc[] };
/** What a record's finished preferences name, by meaning, after Excluded wins: the server's answer. */
export type PreferenceResultDoc = { meanings: PreferenceMeaningDoc[]; leftOut: number[]; outside: number };
/** One answer of the preferences check: a Fields answer (problems, the sample record, what blocks it) with each preference, what each names and the result. */
export type PreferencesAnswer = FieldsAnswer & { preferences: PreferenceAnswerDoc[]; each: SamplePreferenceDoc[] | null; result: PreferenceResultDoc | null };
/** The preferences check on the page. `key` is the draft it was asked for. It reads the sample only: there is no pass over every record. */
export type PreferencesCheck = { state: ReadState; key: string; answer: PreferencesAnswer | null; failure: Failure | null };
/** A preference as "What changes" says it (PreferenceSaid). */
export type PreferenceSaidDoc = { meaning?: string; lookup?: PathSaidDoc; table?: SaidTable; filter?: FilterSaidDoc };

export const NO_PREFERENCES: PreferencesCheck = { state: 'idle', key: '', answer: null, failure: null };
export const PLACE_PREFERENCES = '/work/preferences';
export const PREFERENCE_MEANINGS = ['preferred', 'excluded'];
export const PREFERENCE_STATES = ['named', 'nothingNamed', 'excludedWins'];
export const MEANING_WORDS: Record<string, string> = { preferred: 'prPreferred', excluded: 'prExcluded' };

export function preferencesOf(config: Config): PreferenceDoc[] {
    const held = ((config.work || {}) as Record<string, unknown>).preferences;
    return Array.isArray(held) ? (held as PreferenceDoc[]) : [];
}
export function putPreferences(config: Config, preferences: PreferenceDoc[]): void {
    const holder = (config.work || {}) as Record<string, unknown>;
    if (preferences.length > 0) holder.preferences = preferences;
    else delete holder.preferences;
    if (Object.keys(holder).length > 0) config.work = holder;
    else delete config.work;
}
/** A preference's place, as the server names it in its problems. */
export function preferencePlace(index: number): string {
    return PLACE_PREFERENCES + '/' + index;
}
/** The preference a place is in, with the part of it ("lookup", "meaning", "filter/items/0"); null for a place that is no preference's. */
export function preferenceAt(place: string): { index: number; part: string } | null {
    const found = /^\/work\/preferences\/(\d+)(?:\/(.*))?$/.exec(place);
    return found ? { index: Number(found[1]), part: found[2] || '' } : null;
}
/** The steps of a preference's lookup up to and with its step into a related table's rows, as the picker's trail; null when the lookup sits on no rows. */
export function preferenceRows(preference: PreferenceDoc): string[] | null {
    return partRows({ path: preference.lookup });
}
function changePreference(config: Config, index: number, change: (preference: PreferenceDoc) => PreferenceDoc): void {
    const all = preferencesOf(config);
    if (index < 0 || index >= all.length) return;
    putPreferences(config, all.map((one, at) => (at === index ? change(one) : one)));
}
/** A new preference, with everything still to set; its index. */
export function addPreference(config: Config): number {
    const all = preferencesOf(config);
    putPreferences(config, all.concat([{}]));
    return all.length;
}
export function removePreference(config: Config, index: number): void {
    putPreferences(config, preferencesOf(config).filter((one, at) => at !== index));
}
/** Undo of Remove: the preference goes back where it was. */
export function restorePreference(config: Config, index: number, preference: PreferenceDoc): void {
    const all = preferencesOf(config).slice();
    all.splice(Math.min(index, all.length), 0, preference);
    putPreferences(config, all);
}
/**
 * Picking a preference's lookup (setup-pages.md section 8.3): a lookup on a different related table, or one that sits
 * on no rows, resets Which rows count; a lookup on the same related table keeps it. The draft holds no filter for a
 * lookup that is not on rows: the server refuses such a draft.
 */
export function pickPreferenceLookup(config: Config, index: number, path: PathDoc): void {
    changePreference(config, index, (before) => {
        const next: PreferenceDoc = Object.assign({}, before, { lookup: path });
        const rows = preferenceRows(next);
        if (!rows || canonical(preferenceRows(before)) !== canonical(rows)) delete next.filter;
        return next;
    });
}
export function setPreferenceMeaning(config: Config, index: number, meaning: string): void {
    changePreference(config, index, (before) => Object.assign({}, before, { meaning: meaning }));
}
/** Which rows count, for a lookup on a related table's rows; no filter is held for any other lookup. */
export function setPreferenceFilter(config: Config, index: number, filter: FilterDoc | null): void {
    changePreference(config, index, (before) => {
        const next: PreferenceDoc = Object.assign({}, before);
        if (filter && preferenceRows(before)) next.filter = filter;
        else delete next.filter;
        return next;
    });
}
/**
 * What the preferences check reads: the tables, the mode, the preferences, the work's Which filter the sample is picked
 * inside, the Assignment field a preference may not use, and the resources' Which filter and Name field the names are read with.
 */
export function preferencesKey(config: Config): string {
    const work = (config.work || {}) as Record<string, unknown>;
    const resources = (config.resources || {}) as Record<string, unknown>;
    const workFields = (work.fields || {}) as Record<string, unknown>;
    const resourceFields = (resources.fields || {}) as Record<string, unknown>;
    return canonical({ resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, preferences: work.preferences, filter: work.filter, assignment: workFields.assignment, timeZone: workFields.timeZone, resourcesFilter: resources.filter, name: resourceFields.name });
}
/** The column of the work table the Assignment field holds, as the picker's request names it; empty while it is not picked. */
export function assignmentColumn(config: Config): string {
    const value = valueOf(config, 'work', 'assignment');
    return value && value.path && value.path.steps.length === 0 ? value.path.column : '';
}
export function preferenceResultReadable(value: unknown): boolean {
    const result = value as PreferenceResultDoc | null | undefined;
    if (!result || !Array.isArray(result.meanings) || !Array.isArray(result.leftOut) || typeof result.outside !== 'number') return false;
    if (result.leftOut.filter((index) => typeof index !== 'number').length > 0) return false;
    return result.meanings.filter((one) => !one || PREFERENCE_MEANINGS.indexOf(one.meaning) < 0 || PREFERENCE_STATES.indexOf(one.state) < 0 || typeof one.count !== 'number' || !Array.isArray(one.preferences) || !Array.isArray(one.names) || one.names.filter((name) => !name || typeof name.id !== 'string' || typeof name.name !== 'string' || !Array.isArray(name.preferences)).length > 0).length === 0;
}
/**
 * The check's answer for the preferences section; null when it lacks what the section draws, which is a failed check
 * and never a pass (AGENTS.md section 0.1). The section reads the sample only: an answer with counts or a continuation
 * is not this section's.
 */
export function preferencesAnswerOf(value: Record<string, unknown>): PreferencesAnswer | null {
    const base = fieldsAnswerOf(value, 'work');
    if (!base || base.counts || base.continuation) return null;
    const held = value.preferences as { preferences?: unknown } | undefined;
    // Connect's own problem, or the work's Which filter that cannot be run, stops the check before the section is read.
    if (!held) return base.sample && base.blocked.length === 0 ? null : Object.assign({}, base, { preferences: [], each: null, result: null });
    if (!Array.isArray(held.preferences)) return null;
    const preferences = held.preferences as PreferenceAnswerDoc[];
    if (preferences.filter((one, index) => !one || one.preference !== index || typeof one.finished !== 'boolean' || (one.table !== undefined && typeof one.table !== 'string') || (one.tableName !== undefined && typeof one.tableName !== 'string')).length > 0) return null;
    const sample = ((value.samples || {}) as Record<string, { preferences?: SamplePreferenceDoc[]; preferenceResult?: PreferenceResultDoc } | undefined>).work;
    let each: SamplePreferenceDoc[] | null = null;
    let result: PreferenceResultDoc | null = null;
    if (sample && sample.preferences !== undefined) {
        each = sample.preferences;
        if (!Array.isArray(each) || each.filter((one) => !one || typeof one.preference !== 'number' || !isRecordList(one.names) || (one.more !== undefined && typeof one.more !== 'number') || (one.outside !== undefined && typeof one.outside !== 'number') || (one.meaning !== undefined && PREFERENCE_MEANINGS.indexOf(one.meaning) < 0)).length > 0) return null;
    }
    if (sample && sample.preferenceResult !== undefined) {
        if (!preferenceResultReadable(sample.preferenceResult)) return null;
        result = sample.preferenceResult;
    }
    // What each preference names and the result come together, or not at all.
    if ((each === null) !== (result === null)) return null;
    return Object.assign({}, base, { preferences: preferences, each: each, result: result });
}
/**
 * The preferences in the rail and in the step's state: Optional while there is none; else To fix or To set by the
 * server's count for the draft as it stands, Done when nothing is left, Not checked after a failed check, and no state
 * while the check runs or what blocks it stands. A preference leaves no record not ready (setup-pages.md section 12).
 */
export function preferencesState(check: PreferencesCheck, key: string, count: number): { kind: StateKind | '' | 'optional'; toSet: number; toFix: number } {
    if (count === 0) return { kind: 'optional', toSet: 0, toFix: 0 };
    const none = { kind: '' as StateKind | '', toSet: 0, toFix: 0 };
    if (check.key !== key) return none;
    if (check.state === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0 };
    const answer = check.answer;
    if (check.state !== 'done' || !answer) return none;
    if (answer.toFix > 0) return { kind: 'fix', toSet: answer.toSet, toFix: answer.toFix };
    if (answer.toSet > 0) return { kind: 'set', toSet: answer.toSet, toFix: 0 };
    return { kind: 'done', toSet: 0, toFix: 0 };
}
/** The first setting of the section that is wrong (a To fix problem), as a place; empty when none is. Nothing is saved until it is fixed. */
export function preferencesWrong(check: PreferencesCheck, key: string): string {
    if (!checkAnswered(check, key) || !check.answer) return '';
    const wrong = check.answer.problems.filter((problem) => problem.kind === 'toFix');
    return wrong.length > 0 ? wrong[0].place : '';
}
/** The problems of one preference: at its place or under it. */
export function preferenceProblems(problems: Problem[], index: number): Problem[] {
    const place = preferencePlace(index);
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** What the page itself knows is still to set in a preference, before the server answers: the lookup, and what it means. */
export function preferenceUnset(preference: PreferenceDoc): number {
    return (preference.lookup ? 0 : 1) + (preference.meaning ? 0 : 1);
}
/** What the rail says of the preferences: their count (setup-pages.md section 3); nothing while there is none. */
export function preferencesSummary(count: number, w: Record<string, string>): string {
    return count > 0 ? w.prCount.replace('{count}', String(count)) : '';
}
/** A meaning's word; empty for a meaning the page does not know. */
export function meaningWord(meaning: string | undefined, w: Record<string, string>): string {
    return meaning && MEANING_WORDS[meaning] ? w[MEANING_WORDS[meaning]] : '';
}
/** A closed card's title: the meaning's word, or "Preference n" while none is picked. */
export function preferenceTitle(preference: PreferenceDoc, index: number, w: Record<string, string>): string {
    return meaningWord(preference.meaning, w) || w.prN.replace('{n}', String(index + 1));
}
/** An open card's heading: "Preference n", with its meaning once picked. */
export function preferenceHeading(preference: PreferenceDoc, index: number, w: Record<string, string>): string {
    const meaning = meaningWord(preference.meaning, w);
    return meaning ? w.prNOf.replace('{n}', String(index + 1)).replace('{meaning}', meaning) : w.prN.replace('{n}', String(index + 1));
}

// ---- words for each code the preferences check and the lookup's picker give (AdapterPreferences.cs, AdapterDescribePlugin.cs).
// A path's codes have the fields' words; a related table that is gone or no longer linked ends with "Pick the lookup again."
export const PREFERENCE_WORDS: Record<string, string> = { preference_lookup_not_set: 'prpLookup', preference_meaning_not_set: 'prpMeaning', preference_is_assignment: 'prpAssignment', filter_on_preference_record: 'prpFilterOnRecord', related_table_not_found: 'prpTableGone', table_not_found: 'prpTableGone', related_table_not_linked: 'prpNotLinked' };
/** Why the picker of a preference's lookup refuses a choice, by code. */
export const PREFERENCE_REFUSALS: Record<string, string> = { preference_is_assignment: 'prRefAssignment', preference_table_no_lookup: 'prRefNoLookup', path_too_deep: 'tooDeep' };
/** Whether the page has words for a code the preferences check gives as a setup problem. */
export function preferenceCodeKnown(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(PREFERENCE_WORDS, code) || fieldCodeKnown(code) || filterCodeKnown(code);
}
/**
 * A setup problem of the preferences in the user's language, from its code, its place and its parameters: which rows
 * count reads as a filter; the section's own codes have their sentences; a path's code reads as under a field. A code
 * the page does not know shows the server's sentence.
 */
export function preferenceProblemText(problem: Problem, names: Names, w: Record<string, string>, locale?: string): string {
    const at = preferenceAt(problem.place);
    // Which rows count on a lookup that sits on no rows (a draft made outside the page): the section's own sentence, not a filter line's.
    if (problem.code === 'filter_on_preference_record') return w.prpFilterOnRecord;
    if (at && at.part.indexOf('filter') === 0) return filterProblemText(problem, w, locale);
    const key = PREFERENCE_WORDS[problem.code];
    if (key) {
        let missing = false;
        const text = w[key].replace(/\{(\w+)\}/g, (all, name: string) => {
            const value = name === 'resource' ? names.resource : name === 'work' ? names.work : parameterOf(problem.parameters, name) || (name === 'tableName' ? parameterOf(problem.parameters, 'table') : name === 'columnName' ? parameterOf(problem.parameters, 'column') : '');
            if (!value) missing = true;
            return value;
        });
        return missing ? problem.sentence : text;
    }
    return fieldProblemText(problem, w.prLookup.replace('{Resource}', names.resourceTable), w);
}
/**
 * Why the picker refuses a column, a related record or a related table for a preference's lookup; the server's sentence
 * for a code the page does not know. `first` is the starting table's name, for the depth sentence.
 */
export function preferenceRefusal(code: string | undefined, sentence: string | undefined, first: string, w: Record<string, string>): string {
    const key = code ? PREFERENCE_REFUSALS[code] : '';
    if (key) return w[key].replace('{table}', first);
    return (code && codeKnown(code) ? wordsFor(code, undefined, w) : '') || sentence || '';
}
/**
 * A preference in one line, for "What changes": what it means and the lookup with its steps; for a lookup on rows,
 * which rows count. A step into a related table's rows reads as the table's name.
 */
export function preferenceSaid(said: PreferenceSaidDoc, locale: string, w: Record<string, string>): string {
    const label = (field: string, what: string): string => w.rvCause.replace('{field}', field).replace('{what}', () => what);
    const lookup = said.lookup;
    // A step into a related table's rows reads as the picker names it: the table's plural name (said.table), not the one-row name.
    const rowsName = said.table && !said.table.missing ? said.table.displayName : '';
    const steps = !lookup || !lookup.path || !Array.isArray(lookup.stepNames) ? [] : lookup.stepNames.map((name, index) => (rowsName && lookup.path.steps[index] && lookup.path.steps[index].rows ? rowsName : name));
    const path = !lookup || !lookup.path || !Array.isArray(lookup.stepNames) ? w.rvNotSet : steps.concat(lookup.displayName).join(' › ');
    const where = lookup && lookup.missing ? w.rvGone.replace('{name}', () => path) : said.table && said.table.missing ? w.rvGone.replace('{name}', () => (said.table as SaidTable).displayName) : path;
    const out = [label(meaningWord(said.meaning, w) || w.rvNotSet, where)];
    if (said.table) out.push(said.filter ? label(w.avSumFiltered, filterSaid(said.filter, locale, w)) : w.avSumAll);
    return out.join(' · ');
}

// ---- territories (setup-pages.md sections 7.5 and 8.5; S10b.2)
// The Territories section of the resources' step and the Territory section of the work's step draw what
// chr_AdapterCheckDraft answers for `resources.territories` and `work.territory`: the setup problems, what each card
// gives the sample resource and the result by meaning, the sample work item's territory, and the records not ready.
// The rules here are the page's own: what a change resets, when a choice is shown and kept, the titles and summaries,
// and the words for each code. Which columns and tables can be picked, what kind a value gives, the result by meaning,
// "Doesn't work in wins" and that a preferred territory outside the Works in set does not apply are the server's
// (decision D1). Nothing here compares the resources' territories with the work items'.
/** What a territory takes, as the mode says it (TerritorySupport): a card's value, the work item's value, and the options of the meaning and of the two choices, in their order. */
export type TerritorySupport = { card: FieldInfo; work: FieldInfo; meanings: string[]; noWorksIn: string[]; noTerritory: string[] };
export type TerritoryCardDoc = { meaning?: string; territory?: ValueDoc; filter?: FilterDoc };
export type TerritoryDoc = { key: string; name: string };
/** One value of a territories check: a card (`card` is its index) or the work item's territory. `kind` is what the picked column gives: `text` or `record`. */
export type TerritoryAnswerDoc = { card?: number; finished: boolean; kind?: string; target?: string; targetName?: string; table?: string; tableName?: string; notReady?: SourceRecordsDoc };
/** What one card gives the sample resource, on its own: the first five territories, how many more, and the first problem of a value a modifier cannot read. */
export type SampleTerritoryDoc = { card: number; meaning?: string; territories: TerritoryDoc[]; more?: number; problem?: SampleProblemDoc };
export type TerritoryNameDoc = { key: string; name: string; cards: number[] };
export type TerritoryMeaningDoc = { meaning: string; cards: number[]; state: string; count: number; territories: TerritoryNameDoc[] };
/** A record's territories from its finished cards, by meaning, after the rules between the cards: the server's answer. */
export type TerritoryResultDoc = { meanings: TerritoryMeaningDoc[]; leftOut: number[]; unreadable: number[]; notApplied: TerritoryNameDoc[]; notAppliedCount: number; noWorksIn?: string };
/** One answer of a territories check: a Fields answer (problems, sample, counts, causes) with each card or the work item's value, what each card gives and the result. */
export type TerritoriesAnswer = FieldsAnswer & { cards: TerritoryAnswerDoc[]; work: TerritoryAnswerDoc | null; each: SampleTerritoryDoc[] | null; result: TerritoryResultDoc | null };
/** A territories check on the page: the sample's answer first, then the pass over every record. `key` is the draft it was asked for. */
export type TerritoriesCheck = { state: ReadState; key: string; answer: TerritoriesAnswer | null; failure: Failure | null; pass: ReadState; passFailure: Failure | null };
/** A territory card as "What changes" says it (TerritoryCardSaid). */
export type TerritorySaidDoc = { meaning?: string; value?: ValueSaidDoc; table?: SaidTable; filter?: FilterSaidDoc };

export const NO_TERRITORIES: TerritoriesCheck = { state: 'idle', key: '', answer: null, failure: null, pass: 'idle', passFailure: null };
export const PLACE_TERRITORIES = '/resources/territories';
export const PLACE_NO_WORKS_IN = '/resources/noWorksIn';
export const PLACE_WORK_TERRITORY = '/work/territory';
export const PLACE_NO_TERRITORY = '/work/noTerritory';
export const TERRITORY_SCOPE: Record<Side, string> = { resources: 'resources.territories', work: 'work.territory' };
export const TERRITORY_SECTION: Record<Side, 'territories' | 'territory'> = { resources: 'territories', work: 'territory' };
export const TERRITORY_MEANINGS = ['worksIn', 'prefers', 'doesntWorkIn'];
export const TERRITORY_STATES = ['named', 'nothing', 'doesntWorkInWins', 'notApplied'];
export const TERRITORY_MEANING_WORDS: Record<string, string> = { worksIn: 'trWorksIn', prefers: 'trPrefers', doesntWorkIn: 'trDoesntWorkIn' };
/** The answers of the two choices, as their options read: the resources' (a resource with no Works in territory) and the work's (a work item with no territory). */
export const TERRITORY_CHOICE_WORDS: Record<string, string> = { anywhere: 'trAnywhere', noWorkWithTerritory: 'trNoWorkWith', anyResource: 'wtAnyResource', notReady: 'rvNotReady' };

export function territoryCardsOf(config: Config): TerritoryCardDoc[] {
    const held = ((config.resources || {}) as Record<string, unknown>).territories;
    return Array.isArray(held) ? (held as TerritoryCardDoc[]) : [];
}
/** The choice for a resource with no Works in territory, as the draft holds it; empty while it is not made. */
export function noWorksInOf(config: Config): string {
    const held = ((config.resources || {}) as Record<string, unknown>).noWorksIn;
    return typeof held === 'string' ? held : '';
}
/** The resources' choice is asked once a card means Works in, finished or not (setup-pages.md section 7.5). */
export function noWorksInAsked(config: Config): boolean {
    return territoryCardsOf(config).filter((card) => card.meaning === 'worksIn').length > 0;
}
/**
 * The cards as the draft holds them. The choice for a resource with no Works in territory stays only while a card means
 * Works in: no setting is kept that the page does not show.
 */
export function putTerritoryCards(config: Config, cards: TerritoryCardDoc[]): void {
    const holder = (config.resources || {}) as Record<string, unknown>;
    if (cards.length > 0) holder.territories = cards;
    else delete holder.territories;
    if (cards.filter((card) => card.meaning === 'worksIn').length === 0) delete holder.noWorksIn;
    if (Object.keys(holder).length > 0) config.resources = holder;
    else delete config.resources;
}
/** A card's place, as the server names it in its problems. */
export function territoryPlace(index: number): string {
    return PLACE_TERRITORIES + '/' + index;
}
/**
 * The territory setting a place is in: a card of the resources (`index`) with the part of it ("territory",
 * "territory/path", "territory/modifiers/0", "meaning", "filter/items/0"), the resources' choice ("noWorksIn"), the work
 * item's territory ("territory…") or the work's choice ("noTerritory"); null for any other place.
 */
export function territoryAt(place: string): { side: Side; index: number; part: string } | null {
    const card = /^\/resources\/territories(?:\/(\d+)(?:\/(.*))?)?$/.exec(place);
    if (card) return { side: 'resources', index: card[1] === undefined ? -1 : Number(card[1]), part: card[2] || '' };
    if (place === PLACE_NO_WORKS_IN) return { side: 'resources', index: -1, part: 'noWorksIn' };
    if (place === PLACE_WORK_TERRITORY || place.indexOf(PLACE_WORK_TERRITORY + '/') === 0) return { side: 'work', index: -1, part: place.slice('/work/'.length) };
    if (place === PLACE_NO_TERRITORY) return { side: 'work', index: -1, part: 'noTerritory' };
    return null;
}
/** The steps of a card's value up to and with its step into a related table's rows, as the picker's trail; null when the value sits on no rows. */
export function territoryRows(card: TerritoryCardDoc): string[] | null {
    return partRows(card.territory);
}
function changeTerritoryCard(config: Config, index: number, change: (card: TerritoryCardDoc) => TerritoryCardDoc): void {
    const all = territoryCardsOf(config);
    if (index < 0 || index >= all.length) return;
    putTerritoryCards(config, all.map((one, at) => (at === index ? change(one) : one)));
}
/** A new card, with everything still to set; its index. */
export function addTerritoryCard(config: Config): number {
    const all = territoryCardsOf(config);
    putTerritoryCards(config, all.concat([{}]));
    return all.length;
}
/** Removes a card. With the last card that means Works in, the resources' choice goes too. */
export function removeTerritoryCard(config: Config, index: number): void {
    putTerritoryCards(config, territoryCardsOf(config).filter((one, at) => at !== index));
}
/** Undo of Remove: the card goes back where it was, and with it the choice its removal took away (`choice`, empty for none). */
export function restoreTerritoryCard(config: Config, index: number, card: TerritoryCardDoc, choice: string): void {
    const all = territoryCardsOf(config).slice();
    all.splice(Math.min(index, all.length), 0, card);
    putTerritoryCards(config, all);
    if (choice && noWorksInAsked(config) && !noWorksInOf(config)) setNoWorksIn(config, choice);
}
/**
 * Picking a card's column (setup-pages.md sections 5.2 and 7.5): another column clears the modifiers, as on a skill
 * part; the same column again changes nothing. A value on a different related table, or one that sits on no rows,
 * resets Which rows count; a value on the same related table keeps it.
 */
export function pickTerritoryColumn(config: Config, index: number, path: PathDoc): void {
    changeTerritoryCard(config, index, (before) => {
        if (before.territory && before.territory.path && canonical(before.territory.path) === canonical(path)) return before;
        const next: TerritoryCardDoc = Object.assign({}, before, { territory: { path: path } });
        const rows = territoryRows(next);
        if (!rows || canonical(territoryRows(before)) !== canonical(rows)) delete next.filter;
        return next;
    });
}
export function setTerritoryModifiers(config: Config, index: number, mods: ModDoc[]): void {
    changeTerritoryCard(config, index, (before) => {
        if (!before.territory || !before.territory.path) return before;
        const value: ValueDoc = Object.assign({}, before.territory);
        if (mods.length > 0) value.modifiers = mods;
        else delete value.modifiers;
        return Object.assign({}, before, { territory: value });
    });
}
/** What a card means. When no card means Works in any more, the resources' choice leaves the draft. */
export function setTerritoryMeaning(config: Config, index: number, meaning: string): void {
    changeTerritoryCard(config, index, (before) => Object.assign({}, before, { meaning: meaning }));
}
/** Which rows count, for a value on a related table's rows; no filter is held for any other value. */
export function setTerritoryFilter(config: Config, index: number, filter: FilterDoc | null): void {
    changeTerritoryCard(config, index, (before) => {
        const next: TerritoryCardDoc = Object.assign({}, before);
        if (filter && territoryRows(before)) next.filter = filter;
        else delete next.filter;
        return next;
    });
}
/** The choice for a resource with no Works in territory: held only while a card means Works in. */
export function setNoWorksIn(config: Config, answer: string): void {
    if (!noWorksInAsked(config)) return;
    const holder = (config.resources || {}) as Record<string, unknown>;
    holder.noWorksIn = answer;
    config.resources = holder;
}
/** The work item's territory as the draft holds it; null while none is picked. */
export function workTerritoryOf(config: Config): ValueDoc | null {
    const held = ((config.work || {}) as Record<string, unknown>).territory as ValueDoc | undefined;
    return held && held.path ? held : null;
}
/** The choice for a work item with no territory; empty while it is not made. */
export function noTerritoryOf(config: Config): string {
    const held = ((config.work || {}) as Record<string, unknown>).noTerritory;
    return typeof held === 'string' ? held : '';
}
function putWorkTerritory(config: Config, value: ValueDoc | null): void {
    const holder = (config.work || {}) as Record<string, unknown>;
    if (value) holder.territory = value;
    else {
        // The choice is asked once a territory is picked: with "Not used" it leaves the draft with the territory.
        delete holder.territory;
        delete holder.noTerritory;
    }
    if (Object.keys(holder).length > 0) config.work = holder;
    else delete config.work;
}
/** Picking the work item's territory: the modifiers stay with it, as in Fields (setup-pages.md section 5.2). */
export function pickWorkTerritory(config: Config, path: PathDoc): void {
    const before = workTerritoryOf(config);
    const value: ValueDoc = { path: path };
    if (before && before.modifiers && before.modifiers.length > 0) value.modifiers = before.modifiers;
    putWorkTerritory(config, value);
}
/** "Not used" clears the territory with its modifiers, and the choice that was asked with it. */
export function pickWorkTerritoryNotUsed(config: Config): void {
    putWorkTerritory(config, null);
}
export function setWorkTerritoryModifiers(config: Config, mods: ModDoc[]): void {
    const before = workTerritoryOf(config);
    if (!before) return;
    const value: ValueDoc = Object.assign({}, before);
    if (mods.length > 0) value.modifiers = mods;
    else delete value.modifiers;
    putWorkTerritory(config, value);
}
/** The choice for a work item with no territory: held only while a territory is picked. */
export function setNoTerritory(config: Config, answer: string): void {
    if (!workTerritoryOf(config)) return;
    const holder = (config.work || {}) as Record<string, unknown>;
    holder.noTerritory = answer;
    config.work = holder;
}
/** Whether a side has something for its territories check to read: a card, or the work item's territory. */
export function territoriesSet(config: Config, side: Side): boolean {
    return side === 'resources' ? territoryCardsOf(config).length > 0 : !!workTerritoryOf(config);
}
/**
 * This side has a territory and the other side has none (setup-pages.md section 7.5, agent call): the section then says
 * so in one plain line with a link. It reads the setup alone and no record.
 */
export function territoryOtherNone(config: Config, side: Side): boolean {
    return territoriesSet(config, side) && !territoriesSet(config, side === 'resources' ? 'work' : 'resources');
}
/**
 * What a territories check reads: the tables, the mode, the side's own settings, and its table's Which filter and Time
 * zone field the records are read inside. The resources' cards are held against the work item's territory (one kind for
 * the whole setup), so their key carries it too.
 */
export function territoriesKey(config: Config, side: Side): string {
    const resources = (config.resources || {}) as Record<string, unknown>;
    const work = (config.work || {}) as Record<string, unknown>;
    const fields = (((side === 'resources' ? resources : work).fields || {}) as Record<string, unknown>).timeZone;
    if (side === 'resources') return canonical({ side: side, resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, cards: resources.territories, noWorksIn: resources.noWorksIn, filter: resources.filter, timeZone: fields, work: work.territory });
    return canonical({ side: side, resourceTable: config.resourceTable, workTable: config.workTable, mode: config.mode, territory: work.territory, noTerritory: work.noTerritory, filter: work.filter, timeZone: fields });
}
const territoryNamesReadable = (list: unknown): boolean => Array.isArray(list) && (list as TerritoryNameDoc[]).filter((one) => !one || typeof one.key !== 'string' || typeof one.name !== 'string' || !Array.isArray(one.cards) || one.cards.filter((card) => typeof card !== 'number').length > 0).length === 0;
/** A record's territories by meaning as the page reads them; false when the result lacks what the page draws. */
export function territoryResultReadable(value: unknown): boolean {
    const result = value as TerritoryResultDoc | null | undefined;
    if (!result || !Array.isArray(result.meanings) || !Array.isArray(result.leftOut) || !Array.isArray(result.unreadable) || typeof result.notAppliedCount !== 'number' || !territoryNamesReadable(result.notApplied)) return false;
    if (result.leftOut.concat(result.unreadable).filter((index) => typeof index !== 'number').length > 0) return false;
    if (result.noWorksIn !== undefined && ['anywhere', 'noWorkWithTerritory', 'notStated'].indexOf(result.noWorksIn) < 0) return false;
    return result.meanings.filter((one) => !one || TERRITORY_MEANINGS.indexOf(one.meaning) < 0 || TERRITORY_STATES.indexOf(one.state) < 0 || typeof one.count !== 'number' || !Array.isArray(one.cards) || !territoryNamesReadable(one.territories)).length === 0;
}
/**
 * The check's answer for a territories section, or for one territory value; null when it lacks what the section draws,
 * which is a failed check and never a pass (AGENTS.md section 0.1).
 */
export function territoriesAnswerOf(value: Record<string, unknown>, side: Side): TerritoriesAnswer | null {
    const base = fieldsAnswerOf(value, side);
    if (!base) return null;
    const held = value.territories as { cards?: unknown; work?: unknown } | undefined;
    // Connect's own problem, or a Which filter that cannot be run, stops the check before the section is read.
    if (!held) return base.counts || (base.sample && base.blocked.length === 0) ? null : Object.assign({}, base, { cards: [], work: null, each: null, result: null });
    const whole = (one: TerritoryAnswerDoc | undefined): boolean => !!one && typeof one.finished === 'boolean' && (one.kind === undefined || one.kind === 'text' || one.kind === 'record') && (one.notReady === undefined || (!!one.notReady && typeof one.notReady.count === 'number' && isRecordList(one.notReady.records)));
    let cards: TerritoryAnswerDoc[] = [];
    let work: TerritoryAnswerDoc | null = null;
    if (side === 'resources') {
        if (!Array.isArray(held.cards)) return null;
        cards = held.cards as TerritoryAnswerDoc[];
        if (cards.filter((one, index) => !whole(one) || one.card !== index).length > 0) return null;
    } else if (held.work !== undefined && held.work !== null) {
        work = held.work as TerritoryAnswerDoc;
        if (!whole(work)) return null;
    }
    const sample = ((value.samples || {}) as Record<string, { territories?: SampleTerritoryDoc[]; territoryResult?: TerritoryResultDoc } | undefined>)[SIDE_KEY[side]];
    let each: SampleTerritoryDoc[] | null = null;
    let result: TerritoryResultDoc | null = null;
    if (sample && sample.territories !== undefined) {
        each = sample.territories;
        const names = (list: unknown): boolean => Array.isArray(list) && (list as TerritoryDoc[]).filter((one) => !one || typeof one.key !== 'string' || typeof one.name !== 'string').length === 0;
        if (!Array.isArray(each) || each.filter((one) => !one || typeof one.card !== 'number' || !names(one.territories) || (one.more !== undefined && typeof one.more !== 'number') || (one.meaning !== undefined && TERRITORY_MEANINGS.indexOf(one.meaning) < 0) || (one.problem !== undefined && (!one.problem || typeof one.problem.code !== 'string'))).length > 0) return null;
    }
    if (sample && sample.territoryResult !== undefined) {
        if (!territoryResultReadable(sample.territoryResult)) return null;
        result = sample.territoryResult;
    }
    // What each card gives and the result come together, or not at all.
    if ((each === null) !== (result === null)) return null;
    return Object.assign({}, base, { cards: cards, work: work, each: each, result: result });
}
/**
 * A territories section in the rail and in its step's state: Optional while nothing is set; else its state and counts
 * for the draft as it stands. Not checked after a failed check; To set and To fix stay (setup-pages.md section 4).
 */
export function territoriesState(check: TerritoriesCheck, key: string, some: boolean): { kind: StateKind | '' | 'optional'; toSet: number; toFix: number; notReady: number } {
    if (!some) return { kind: 'optional', toSet: 0, toFix: 0, notReady: 0 };
    const none = { kind: '' as StateKind | '', toSet: 0, toFix: 0, notReady: 0 };
    if (check.key !== key) return none;
    const answer = check.answer;
    const toSet = answer ? answer.toSet : 0;
    const toFix = answer ? answer.toFix : 0;
    if (toFix > 0) return { kind: 'fix', toSet: toSet, toFix: toFix, notReady: 0 };
    if (toSet > 0) return { kind: 'set', toSet: toSet, toFix: 0, notReady: 0 };
    if (check.state === 'failed' || check.pass === 'failed') return { kind: 'unchecked', toSet: 0, toFix: 0, notReady: 0 };
    if (!answer || answer.blocked.length > 0 || check.state !== 'done' || check.pass !== 'done' || !answer.counts) return none;
    return { kind: answer.counts.notReady > 0 ? 'attention' : 'done', toSet: 0, toFix: 0, notReady: answer.counts.notReady };
}
/** The first setting of the section that is wrong (a To fix problem), as a place; empty when none is. Nothing is saved until it is fixed. */
export function territoriesWrong(check: TerritoriesCheck, key: string): string {
    if (!checkAnswered(check, key) || !check.answer) return '';
    const wrong = check.answer.problems.filter((problem) => problem.kind === 'toFix');
    return wrong.length > 0 ? wrong[0].place : '';
}
/** The problems of one card: at its place or under it. */
export function territoryCardProblems(problems: Problem[], index: number): Problem[] {
    const place = territoryPlace(index);
    return problems.filter((problem) => problem.place === place || problem.place.indexOf(place + '/') === 0);
}
/** What the page itself knows is still to set in a card, before the server answers: where the territory is read from, and what it means. */
export function territoryUnset(card: TerritoryCardDoc): number {
    return (card.territory && card.territory.path ? 0 : 1) + (card.meaning ? 0 : 1);
}
/** What the rail says of the resources' Territories: the count of cards (setup-pages.md section 3); nothing while there is none. */
export function territoriesSummary(count: number, w: Record<string, string>): string {
    return count > 0 ? w.trCount.replace('{count}', String(count)) : '';
}
/** A meaning's word; empty for a meaning the page does not know. */
export function territoryMeaningWord(meaning: string | undefined, w: Record<string, string>): string {
    return meaning && TERRITORY_MEANING_WORDS[meaning] ? w[TERRITORY_MEANING_WORDS[meaning]] : '';
}
/** A card's title, closed and open: "Territory n", with its meaning once picked. */
export function territoryTitle(card: TerritoryCardDoc, index: number, w: Record<string, string>): string {
    const meaning = territoryMeaningWord(card.meaning, w);
    return meaning ? w.trNOf.replace('{n}', String(index + 1)).replace('{meaning}', meaning) : w.trN.replace('{n}', String(index + 1));
}
/** The answer of one of the two choices in words; empty for an answer the page does not know. `resource` is the resource table's own name. */
export function territoryChoiceWord(choice: string | undefined, resource: string, w: Record<string, string>): string {
    const key = choice ? TERRITORY_CHOICE_WORDS[choice] : '';
    return key ? w[key].replace('{resource}', resource) : '';
}

// ---- words for each code the territories checks and the pickers give (AdapterTerritories.cs, AdapterDescribePlugin.cs).
// A value is a value of the value engine: its codes have the fields' words; a filter's codes have the filters'.
export const TERRITORY_WORDS: Record<string, string> = {
    territory_not_set: 'trpSource',
    territory_meaning_not_set: 'trpMeaning',
    no_works_in_not_stated: 'trpNoWorksIn',
    no_territory_not_stated: 'wtpNoTerritory',
    territory_lookup_modifiers: 'trpLookupMods',
    territory_lookup_to_resource_table: 'trpToResource',
    territory_lookup_to_work_table: 'trpToWork',
    territory_lookup_is_owner: 'trpOwner',
    territory_table_is_work_table: 'trpTableIsWork',
    territory_kind_differs: 'trpKindText',
    territory_table_differs: 'trpTableDiffers',
    filter_on_territory_record: 'trpFilterOnRecord',
    rows_in_work_territory: 'wtpRows',
};
/** A record's problem with its territory, by code. */
export const TERRITORY_RECORD_WORDS: Record<string, string> = { territory_empty: 'trrEmpty' };
/** Why the picker of a territory value refuses a column or a related table, by code. */
export const TERRITORY_REFUSALS: Record<string, string> = { territory_lookup_to_resource_table: 'trRefToResource', territory_lookup_to_work_table: 'trRefToWork', territory_lookup_is_owner: 'trRefOwner', territory_one_value: 'trRefOneValue', territory_table_is_work_table: 'trRefWorkTable', territory_table_no_column: 'trRefNoColumn', path_too_deep: 'tooDeep' };
/** Whether the page has words for a code a territories check gives as a setup problem. */
export function territoryCodeKnown(code: string): boolean {
    return Object.prototype.hasOwnProperty.call(TERRITORY_WORDS, code) || Object.prototype.hasOwnProperty.call(SOURCE_TABLE_WORDS, code) || fieldCodeKnown(code) || filterCodeKnown(code);
}
/**
 * The other value a kind problem names (`other` is its place, `otherCard` its card), as the page names it: the card by
 * its number, or the work item's territory by its step and section. Null when the problem names none the page knows.
 */
export function territoryOther(problem: Problem, names: Names, w: Record<string, string>): { place: string; label: string } | null {
    const place = parameterOf(problem.parameters, 'other');
    const at = place ? territoryAt(place) : null;
    if (!at) return null;
    if (at.side === 'work') return { place: place, label: names.workTab + ' › ' + w.territory };
    return at.index >= 0 ? { place: place, label: w.trN.replace('{n}', String(at.index + 1)) } : null;
}
/**
 * A setup problem of a territories section in the user's language, from its code, its place and its parameters: which
 * rows count reads as a filter; the sections' own codes have their sentences; a related table that is gone or no longer
 * linked ends with "Pick another table."; a value's own code reads as under a field. A code the page does not know, or
 * one whose parameters are not whole, shows the server's sentence.
 */
export function territoryProblemText(problem: Problem, names: Names, w: Record<string, string>, locale?: string): string {
    const at = territoryAt(problem.place);
    const part = at ? at.part : '';
    const of = (name: string): string => parameterOf(problem.parameters, name);
    // Which rows count on a value that sits on no rows (a draft made outside the page): the section's own sentence, not a filter line's.
    if (problem.code === 'filter_on_territory_record') return w.trpFilterOnRecord;
    if (part.indexOf('filter') === 0) return filterProblemText(problem, w, locale);
    if (problem.code === 'territory_kind_differs' || problem.code === 'territory_table_differs') {
        const other = territoryOther(problem, names, w);
        if (!other) return problem.sentence;
        if (problem.code === 'territory_table_differs') return of('tableName') && of('otherTableName') ? w.trpTableDiffers.replace('{tableName}', of('tableName')).replace('{otherTableName}', of('otherTableName')).replace('{other}', other.label) : problem.sentence;
        return of('gives') === 'text' ? w.trpKindText.replace('{other}', other.label) : of('gives') === 'record' ? w.trpKindRecord.replace('{other}', other.label) : problem.sentence;
    }
    if (problem.code === 'related_table_not_found' || problem.code === 'table_not_found' || problem.code === 'related_table_not_linked') {
        return w[SOURCE_TABLE_WORDS[problem.code]].replace(/\{(\w+)\}/g, (all, name: string) => of(name) || (name === 'tableName' ? of('table') : name === 'columnName' ? of('column') : ''));
    }
    const key = TERRITORY_WORDS[problem.code];
    if (key) {
        let missing = false;
        const text = w[key].replace(/\{(\w+)\}/g, (all, name: string) => {
            const value = name === 'resource' ? names.resource : name === 'work' ? names.work : of(name) || (name === 'columnName' ? of('column') : '');
            if (!value) missing = true;
            return value;
        });
        return missing ? problem.sentence : text;
    }
    return fieldProblemText(problem, w.trSource, w);
}
/** A record's problem with its territory as a short phrase: a work item with none; any other code reads as under a field. */
export function territoryRecordText(cause: { code: string; sentence: string; parameters?: ProblemParameter[] }, w: Record<string, string>, names?: Record<string, string>): string {
    const key = TERRITORY_RECORD_WORDS[cause.code];
    return key ? w[key] : recordProblemText(cause.code, cause.parameters, cause.sentence, w, names);
}
/**
 * The territories of one meaning as the preview and the record dialog list them: those the same cards give share a
 * group, each group its names joined by commas and then its cards, "North, South (Territory 1)".
 */
export function territoryGroups(meaning: TerritoryMeaningDoc, w: Record<string, string>): string[] {
    const out: { key: string; names: string[]; where: string }[] = [];
    meaning.territories.forEach((one) => {
        const from = canonical(one.cards);
        let group = out.filter((held) => held.key === from)[0];
        if (!group) {
            group = { key: from, names: [], where: one.cards.map((card) => w.trN.replace('{n}', String(card + 1))).join(', ') };
            out.push(group);
        }
        group.names.push(one.name || w.noName);
    });
    return out.map((group) => (group.where ? w.prFrom.replace('{names}', group.names.join(', ')).replace('{where}', group.where) : group.names.join(', ')));
}
/**
 * Why the picker refuses a column or a related table for a territory value; the server's sentence for a code the page
 * does not know. `first` is the starting table's name, for the depth sentence.
 */
export function territoryRefusal(code: string | undefined, sentence: string | undefined, first: string, w: Record<string, string>): string {
    const key = code ? TERRITORY_REFUSALS[code] : '';
    if (key) return w[key].replace('{table}', first);
    return (code && codeKnown(code) ? wordsFor(code, undefined, w) : '') || sentence || '';
}
/**
 * A territory card in one line, for "What changes": what it means and where it reads, with its step names and
 * modifiers; for a value on rows, which rows count.
 */
export function territorySaid(said: TerritorySaidDoc, locale: string, w: Record<string, string>): string {
    const label = (field: string, what: string): string => w.rvCause.replace('{field}', field).replace('{what}', () => what);
    const value = said.value;
    const read = value && value.column ? valueSaid(value, locale, w) : w.rvNotSet;
    const where = said.table && said.table.missing ? w.rvGone.replace('{name}', () => (said.table as SaidTable).displayName) : read;
    const out = [label(territoryMeaningWord(said.meaning, w) || w.rvNotSet, where)];
    if (said.table) out.push(said.filter ? label(w.avSumFiltered, filterSaid(said.filter, locale, w)) : w.avSumAll);
    return out.join(' · ');
}
