import * as React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Field, FluentProvider, Input, Spinner, makeStyles, mergeClasses, tokens, useId } from '@fluentui/react-components';
import { CalendarAdd20Regular, ErrorCircle16Regular } from '@fluentui/react-icons';
import type { CreateAnswer, CreateHost, ZoneList } from './host';
import { CREATE_WAIT_MS, NAME_MAX, STARTING, createProblems, createRow, startingSettings, startingSummary, windowLine } from './settingsLogic';
import { fill } from './settingsWords';
import { UNTOUCHED, revealShows, touchedField, triedPages, useBarInView, type RevealState } from '@chrona/data-wrangler';
import { ZonePicker } from './zonePicker';
import { labelOf } from './labels';

/*
 * A new scheduler, on a record that is not saved yet (brief "A scheduler is created in the settings control"; Matt
 * 2026-11-24: "yes I expect the scheduler to be created from inside the new control"). It asks the name and the time
 * zone, each checked as it is typed or picked, and shows every other setting with its starting value (STARTING, the
 * one home of them). One primary button, Create scheduler: one create of the row with every value, a busy overlay with
 * its timeout, then the new record opens on its board. A refused create says why in the bar, with what to do; nothing
 * is retried by itself (AGENTS.md 0.1, 0.2). Layout and copy: agent design, not ruled.
 */

const useStyles = makeStyles({
    panel: { position: 'relative', boxSizing: 'border-box', width: '100%', minWidth: 0, display: 'flex', flexDirection: 'column', backgroundColor: tokens.colorNeutralBackground1, color: tokens.colorNeutralForeground1, borderRadius: tokens.borderRadiusMedium, boxShadow: tokens.shadow2, fontFamily: tokens.fontFamilyBase, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300 },
    heading: { padding: `${tokens.spacingVerticalXXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalL}`, borderBottom: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}` },
    titleRow: { display: 'flex', alignItems: 'center', columnGap: tokens.spacingHorizontalS },
    titleIcon: { display: 'inline-flex', flexShrink: 0, color: tokens.colorBrandForeground1 },
    title: { margin: 0, fontSize: tokens.fontSizeBase500, lineHeight: tokens.lineHeightBase500, fontWeight: tokens.fontWeightSemibold },
    meta: { display: 'block', maxWidth: '720px', marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    body: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXXL, padding: `${tokens.spacingVerticalXL} ${tokens.spacingHorizontalXXL} ${tokens.spacingVerticalXXL}`, minWidth: 0 },
    fields: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', columnGap: tokens.spacingHorizontalXXL, rowGap: tokens.spacingVerticalL, alignItems: 'start', maxWidth: '920px' },
    control: { width: '100%', minWidth: 0 },
    starting: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalM, maxWidth: '920px' },
    startingNote: { margin: 0, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    // The headings follow Scheduler settings' own hierarchy: the panel's title, a section's title (its paneTitle), then
    // a group inside a section (its subTitle, as Auto Schedule goals is).
    subTitle: { margin: 0, fontSize: tokens.fontSizeBase400, lineHeight: tokens.lineHeightBase400, fontWeight: tokens.fontWeightSemibold },
    // Two groups to a row where two fit (Board and Planning window, Rules and Auto Schedule plan), one below that.
    groups: { display: 'grid', gridTemplateColumns: `repeat(auto-fill, minmax(max(240px, calc((100% - ${tokens.spacingHorizontalXXL}) / 2)), 1fr))`, columnGap: tokens.spacingHorizontalXXL, rowGap: tokens.spacingVerticalXXL },
    group: { display: 'flex', flexDirection: 'column', rowGap: tokens.spacingVerticalXS, minWidth: 0, margin: 0 },
    groupTitle: { margin: `0 0 ${tokens.spacingVerticalXS}`, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase300, lineHeight: tokens.lineHeightBase300, fontWeight: tokens.fontWeightSemibold },
    // A row reads as one line of text, so a long value wraps by word after its term.
    row: { display: 'block', margin: 0 },
    term: { display: 'inline', color: tokens.colorNeutralForeground2 },
    value: { display: 'inline', margin: 0, color: tokens.colorNeutralForeground1 },
    footer: { position: 'sticky', bottom: 0, zIndex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', columnGap: tokens.spacingHorizontalL, rowGap: tokens.spacingVerticalS, padding: `${tokens.spacingVerticalL} ${tokens.spacingHorizontalXXL}`, borderTop: `${tokens.strokeWidthThin} solid ${tokens.colorNeutralStroke2}`, backgroundColor: tokens.colorNeutralBackground1, borderRadius: `0 0 ${tokens.borderRadiusMedium} ${tokens.borderRadiusMedium}` },
    // While content is under the bar (useBarInView): the bar's own edge, from the elevation ladder.
    footerOver: { boxShadow: tokens.shadow8 },
    // The note keeps to two lines; its title holds the whole.
    noteText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
    status: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, minWidth: 0, flexBasis: '0', flexGrow: 1, color: tokens.colorNeutralForeground2, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    failIcon: { display: 'inline-flex', flexShrink: 0, paddingTop: tokens.spacingVerticalXXS, color: tokens.colorStatusDangerForeground1 },
    actions: { display: 'flex', marginLeft: 'auto', flexShrink: 0 },
    primary: { whiteSpace: 'nowrap' },
    failLine: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalXS, minWidth: 0, color: tokens.colorNeutralForeground1 },
    // The glyph carries the status; the sentence keeps the text colour and at most two lines (its title holds the whole).
    failText: { display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' },
    // The house overlay (the Candidates dialog's): a near-opaque wash of the surface and the spinner with its label below.
    busy: { position: 'absolute', inset: 0, zIndex: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: `color-mix(in srgb, ${tokens.colorNeutralBackground1} 92%, transparent)`, borderRadius: tokens.borderRadiusMedium },
    // The planning window's dates, as Scheduler settings shows them under the window (its windowLine), in the group's size.
    windowLine: { margin: `${tokens.spacingVerticalXS} 0 0`, padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`, borderRadius: tokens.borderRadiusMedium, backgroundColor: tokens.colorNeutralBackground3, color: tokens.colorNeutralForeground1, fontSize: tokens.fontSizeBase200, lineHeight: tokens.lineHeightBase200 },
    soft: { color: tokens.colorNeutralForeground2 },
    zoneFail: { display: 'flex', alignItems: 'flex-start', columnGap: tokens.spacingHorizontalS, marginTop: tokens.spacingVerticalXS, color: tokens.colorNeutralForeground1 },
});

type Stage =
    | { readonly kind: 'idle' }
    | { readonly kind: 'creating' }
    | { readonly kind: 'opening'; readonly id: string }
    | { readonly kind: 'failed'; readonly text: string; readonly again: boolean }
    | { readonly kind: 'notOpened'; readonly id: string };

/** A promise that rejects past `ms` with `timedOut`: no wait is endless (AGENTS.md 0.2). */
function within<T>(promise: Promise<T>, ms: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
        const timer = setTimeout(() => reject(Object.assign(new Error('No answer within ' + Math.round(ms / 1000) + ' s.'), { timedOut: true })), ms);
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

function Body(props: { host: CreateHost }): JSX.Element {
    const s = useStyles();
    const { host } = props;
    const words = host.words;
    const uid = useId('create');
    const inView = useBarInView();
    const alive = useRef(true);
    useEffect(() => {
        alive.current = true;
        return () => {
            alive.current = false;
        };
    }, []);
    const [name, setName] = useState('');
    const [zone, setZone] = useState('');
    // Required messages after a touch: the fields touched, and whether Create was tried (data-wrangler, RevealState).
    const [revealed, setRevealed] = useState<RevealState>(UNTOUCHED);
    const touch = (field: 'name' | 'timeZone'): void => setRevealed((now) => touchedField(now, 'create', field));
    const panel = useRef<HTMLElement | null>(null);
    const [stage, setStage] = useState<Stage>({ kind: 'idle' });
    // Dataverse refused the create for a missing privilege: Create stays off, as when the roles say so up front.
    const [refusedRights, setRefusedRights] = useState(false);
    const nameBox = useRef<HTMLInputElement | null>(null);
    // The first field takes the focus when the panel opens.
    useEffect(() => {
        nameBox.current?.focus({ preventScroll: true });
    }, []);

    // The time zone list; a list that can't be read offers no zone and says so (AGENTS.md 0.1).
    const zones = useMemo<ZoneList | null>(() => {
        try {
            const list = host.zones('');
            if (!list || !Array.isArray(list.names) || !Array.isArray(list.choices) || list.choices.length === 0) throw new Error('The time zone list is empty.');
            return list;
        } catch (cause) {
            console.error('[Chrona] New scheduler: the time zone list was not read.', cause);
            return null;
        }
    }, [host.zones]);
    // Read once: the user's roles do not change while the form is open. A check that can't answer offers no Create.
    const rights = useMemo<'allowed' | 'denied' | 'unread'>(() => {
        try {
            return host.canCreate() ? 'allowed' : 'denied';
        } catch (cause) {
            console.error('[Chrona] New scheduler: the create privilege could not be read.', cause);
            return 'unread';
        }
    }, [host.canCreate]);
    const allowed = rights === 'allowed' && !refusedRights;

    const problems = createProblems(name, zone, zones ? zones.names : null);
    const busy = stage.kind === 'creating' || stage.kind === 'opening';
    const created = stage.kind === 'opening' || stage.kind === 'notOpened';
    const valid = problems.name === undefined && problems.timeZone === undefined && zones !== null;
    const canCreate = allowed && valid && !busy && !created;
    const noteId = uid + '-note';

    const message = (field: 'name' | 'timeZone'): { validationState?: 'error'; validationMessage?: string } => {
        const problem = problems[field];
        // A value that is wrong shows at once; one that is simply missing after a touch or a try to create.
        const missing = problem === 'nameRequired' || problem === 'timeZoneRequired';
        if (!problem || (missing && !revealShows(revealed, 'create', field))) return {};
        return { validationMessage: problem === 'timeZoneUnknown' ? fill(words.timeZoneUnknown, { zone }) : words[problem], validationState: 'error' };
    };

    const open = (id: string): void => {
        setStage({ id, kind: 'opening' });
        within(host.openRecord(id), CREATE_WAIT_MS)
            .then(() => null)
            .catch((cause: unknown) => {
                console.error('[Chrona] New scheduler: the scheduler was created, but its board did not open.', cause);
                if (alive.current) setStage({ id, kind: 'notOpened' });
            });
    };

    const create = (): void => {
        if (stage.kind === 'notOpened') {
            open(stage.id);
            return;
        }
        if (!canCreate) {
            // Create is off for a missing field and was pressed: both fields say what is missing, and the first takes the focus.
            if (allowed && zones !== null && !valid && !busy && !created) {
                setRevealed((now) => triedPages(now, ['create']));
                const first = problems.name !== undefined ? nameBox.current : panel.current ? panel.current.querySelector<HTMLElement>('[data-field="timeZone"] input') : null;
                if (first) first.focus();
            }
            return;
        }
        setStage({ kind: 'creating' });
        within<CreateAnswer>(host.createRow(createRow(name, zone)), CREATE_WAIT_MS)
            .then((answer) => {
                if (!alive.current) return null;
                if (answer.ok) {
                    open(answer.id);
                    return null;
                }
                console.error('[Chrona] New scheduler: Dataverse refused the create.', answer.reason);
                if (answer.denied) {
                    setRefusedRights(true);
                    setStage({ kind: 'idle' });
                    return null;
                }
                // A refusal with its own sentence (a plug-in's, a platform fault's) says what to change: the primary stays
                // Create scheduler. Try again only where nothing said why.
                setStage({ again: !answer.reason, kind: 'failed', text: answer.reason ? fill(words.createFailed, { reason: answer.reason }) : words.createFailedPlain });
                return null;
            })
            .catch((cause: unknown) => {
                console.error('[Chrona] New scheduler: the create got no answer.', cause);
                if (!alive.current) return;
                const timedOut = (cause as { timedOut?: boolean } | null)?.timedOut === true;
                setStage({ again: true, kind: 'failed', text: timedOut ? words.createTimedOut : words.createFailedPlain });
            });
    };

    // The starting values, as Scheduler settings words each one.
    // The host answers 24-hour when the user's pattern can't be read (Matt 2026-12-11, "24-hour, keep working").
    const clockFormat = host.hourFormat(STARTING.timeFormat);
    const clock = { format: clockFormat, text: (hours: number, minutes: number) => host.clock(hours, minutes, clockFormat) };
    // Both starting times fall inside one day, so each is a plain time of the clock.
    const at = (minutes: number): string => clock.text(Math.floor(minutes / 60), minutes % 60);
    const hours = fill(words.createHoursValue, { end: at(STARTING.workingEnd), start: at(STARTING.workingStart) });
    const groups = startingSummary(words, hours);
    // The planning window's dates on the scheduler's clock, once its time zone is picked (Matt 2026-11-24: "yes" to
    // showing them); until then the line says to pick a time zone. No other zone stands in (AGENTS.md 0.1).
    const planned = windowLine(startingSettings(name, zone), {}, host.now ? host.now() : new Date(), host.locale, words, clock);

    // What the bar says: why Create is off, or what failed, or what runs.
    // A privilege Dataverse refused after the click is a failure, shown as one; the roles known before any click are a note.
    const note = refusedRights ? '' : rights === 'unread' ? words.createRightsUnread : !allowed ? words.createNoPrivilege : zones === null ? words.createZonesFailed : !valid ? words.createToFix : '';
    // After the row is made and its board didn't open, the primary opens it again: nothing is created twice.
    const canAct = canCreate || stage.kind === 'notOpened';
    const locked = busy || created || !allowed;
    const failedText = refusedRights ? words.createNoPrivilege : stage.kind === 'failed' ? stage.text : stage.kind === 'notOpened' ? words.createdNotOpened : '';
    const failedKind = refusedRights ? 'denied' : stage.kind;
    const titleId = uid + '-title';
    return (
        <section ref={panel} className={s.panel} aria-labelledby={titleId} aria-busy={busy} data-scheduler-create="" data-create-stage={stage.kind}>
            <div className={s.heading}>
                <div className={s.titleRow}>
                    <span className={s.titleIcon} aria-hidden="true"><CalendarAdd20Regular /></span>
                    <h2 className={s.title} id={titleId}>{words.createTitle}</h2>
                </div>
                <span className={s.meta}>{words.createLine}</span>
            </div>
            <div className={s.body}>
                <div className={s.fields}>
                    <Field label={labelOf(words.name, words.nameInfo, words, 'name')} required {...message('name')} data-field="name">
                        <Input
                            className={s.control}
                            data-setting="name"
                            input={{ ref: nameBox }}
                            maxLength={NAME_MAX}
                            value={name}
                            disabled={locked}
                            onKeyDown={(event) => {
                                // Enter in the name creates, as a two-field form does; with a field missing it says so, as Create does.
                                if (event.key === 'Enter') create();
                            }}
                            onChange={(_event, data) => {
                                setName(data.value);
                                // A name typed and taken away again is to fix at once.
                                if (data.value === '' && name !== '') touch('name');
                                if (stage.kind === 'failed') setStage({ kind: 'idle' });
                            }}
                            onBlur={() => touch('name')}
                        />
                    </Field>
                    <Field label={labelOf(words.timeZone, words.timeZoneInfo, words, 'timeZone')} required {...(zones ? message('timeZone') : {})} data-field="timeZone">
                        {zones ? (
                            <ZonePicker
                                className={s.control}
                                value={zone}
                                list={zones}
                                words={words}
                                clearLabel={host.clearSearch}
                                disabled={locked}
                                onPick={(next) => {
                                    setZone(next);
                                    touch('timeZone');
                                    if (stage.kind === 'failed') setStage({ kind: 'idle' });
                                }}
                                onBlur={() => touch('timeZone')}
                            />
                        ) : (
                            <span className={s.zoneFail} role="alert" data-settings-failed="zones">
                                <span className={s.failIcon} aria-hidden="true"><ErrorCircle16Regular /></span>
                                <span>{words.createZonesFailed}</span>
                            </span>
                        )}
                    </Field>
                </div>
                <section className={s.starting} aria-labelledby={uid + '-starting'} data-create-starting="">
                    <div>
                        <h3 className={s.subTitle} id={uid + '-starting'}>{words.createStarting}</h3>
                        <p className={s.startingNote}>{words.createStartingNote}</p>
                    </div>
                    <div className={s.groups}>
                        {groups.map((group) => (
                            <div className={s.group} key={group.key} data-starting-group={group.key}>
                                <h4 className={s.groupTitle} id={uid + '-' + group.key}>{group.title}</h4>
                                <dl className={s.group} aria-labelledby={uid + '-' + group.key}>
                                    {group.rows.map((row) => (
                                        <div className={s.row} key={row.key} data-starting={row.key}>
                                            <dt className={s.term}>{fill(words.createStartingRow, { term: row.term, value: '' })}</dt>
                                            <dd className={s.value}>{row.value}</dd>
                                        </div>
                                    ))}
                                </dl>
                                {group.key === 'planning' ? (
                                    <p className={mergeClasses(s.windowLine, !planned.known && s.soft)} aria-live="polite" data-window-line={planned.known ? 'known' : 'unknown'}>{planned.text}</p>
                                ) : null}
                            </div>
                        ))}
                    </div>
                </section>
            </div>
            <div ref={inView.bar} className={mergeClasses(s.footer, inView.over && s.footerOver)} data-create-bar="">
                {/* No live region here: a failure is announced once, by its alert; the note is read with the button it describes. */}
                <div className={s.status}>
                    {failedText !== '' ? (
                        <span className={s.failLine} id={noteId} role="alert" data-create-failed={failedKind}>
                            <span className={s.failIcon} aria-hidden="true"><ErrorCircle16Regular /></span>
                            <span className={s.failText} title={failedText}>{failedText}</span>
                        </span>
                    ) : note ? (
                        <span id={noteId} className={s.noteText} title={note} data-create-note="">{note}</span>
                    ) : null}
                </div>
                {/* A button that is off and still takes the focus passes no click on (Fluent's disabledFocusable): its press is heard here, on the way down. */}
                <div className={s.actions} onClickCapture={(event) => { if ((event.target as Element).closest('button[data-action="create-scheduler"][aria-disabled="true"]')) create(); }}>
                    <Button className={s.primary} appearance="primary" disabledFocusable={!canAct} onClick={create} aria-describedby={note || failedText ? noteId : undefined} data-action="create-scheduler">
                        {(stage.kind === 'failed' && stage.again) || stage.kind === 'notOpened' ? words.tryAgain : words.createAction}
                    </Button>
                </div>
            </div>
            <div ref={inView.end} aria-hidden="true" />
            {busy ? (
                <div className={s.busy} role="status" data-create-busy={stage.kind}>
                    <Spinner size="small" label={stage.kind === 'opening' ? words.createOpening : words.creating} labelPosition="below" />
                </div>
            ) : null}
        </section>
    );
}

/** The create state of a new scheduler, given its host (host.ts, CreateHost). It fills the width it is given and is as tall as its content. */
export function CreateScheduler(props: { host: CreateHost }): React.ReactElement {
    return (
        <FluentProvider theme={props.host.theme} style={{ background: 'transparent', width: '100%' }}>
            <Body host={props.host} />
        </FluentProvider>
    );
}
