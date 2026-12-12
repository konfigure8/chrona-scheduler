import * as React from "react";
import { Button, MessageBar, MessageBarActions, MessageBarBody, ProgressBar, Spinner, makeStyles, mergeClasses, tokens } from "@fluentui/react-components";
import { ArrowUndo20Regular, CalendarSparkle24Regular, ChevronDown16Regular, ChevronRight16Regular, Dismiss16Regular, ErrorCircle16Regular, Warning16Regular } from "@fluentui/react-icons";

import type { SchedulerStrings } from "@chrona/scheduler-ui";

import type { RunNames } from "./boardRunState";
import { type ApplyNext, type ApplySaid, mayHaveWritten, sayApply, saySaveRefusal, sayUnassignedParts, unassignedParts } from "./boardSaveState";
import { type BoardWords, fill } from "./boardStrings";
import type { BoardProposal } from "./useBoardProposal";

/*
 * A run's plan under review, and its Apply (Chrona Data Wrangler, brief S14, part S14.7, batch B3). Matt 2026-11-19:
 * "the save changes dialog is still there - not sure why - we agreed the solver never returns invalid data so we don't
 * need this - what we do show is the proposed changes on the board and they can be "Applied" which would save?". So
 * there is no dialog:
 * - the proposal bar, in the board's notice slot: how many changes the plan makes, how many it takes off their
 *   resource, how many work items have no resource once the changes kept are applied, how many changes can't be saved,
 *   Drop for the change picked on the board, Discard and the primary Apply. Every result of an Apply but a whole save
 *   stays in the bar under its counts, with what to do as the primary button in Apply's place;
 * - the busy overlay over the board while Apply runs (Matt 2026-11-19: "Apply and any other background processing
 *   should show a overlay/spinner action with timeout"): a spinner, what it is doing and one count over every part;
 * - the confirmation in the notice slot once the save is whole: how many changes are applied and how many work items
 *   stay unassigned (the bar's count).
 * Whatever stops an Apply is an error (the error glyph in the danger colour, the bar in Fluent's error colours). The
 * platform's own message is never in a sentence: it is under a closed Details.
 */

const useStyles = makeStyles({
  bar: {
    alignItems: "center",
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
    boxSizing: "border-box",
    columnGap: tokens.spacingHorizontalL,
    display: "flex",
    flexShrink: 0,
    flexWrap: "wrap",
    minHeight: "48px",
    paddingBottom: tokens.spacingVerticalS,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
    paddingTop: tokens.spacingVerticalS,
    rowGap: tokens.spacingVerticalS,
  },
  // Something stopped the plan's read or an Apply: the bar is Fluent's error message bar, in its colours.
  barFailed: {
    backgroundColor: tokens.colorStatusDangerBackground1,
    borderBottomColor: tokens.colorStatusDangerBorder1,
    borderBottomStyle: "solid",
    borderBottomWidth: tokens.strokeWidthThin,
    borderLeftColor: tokens.colorStatusDangerBorder1,
    borderLeftStyle: "solid",
    borderLeftWidth: tokens.strokeWidthThin,
    borderRightColor: tokens.colorStatusDangerBorder1,
    borderRightStyle: "solid",
    borderRightWidth: tokens.strokeWidthThin,
    borderTopColor: tokens.colorStatusDangerBorder1,
    borderTopStyle: "solid",
    borderTopWidth: tokens.strokeWidthThin,
  },
  lead: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexShrink: 0,
  },
  leadIcon: {
    color: tokens.colorBrandForeground2,
    display: "flex",
  },
  title: {
    fontSize: tokens.fontSizeBase300,
    fontWeight: tokens.fontWeightSemibold,
    lineHeight: tokens.lineHeightBase300,
  },
  counts: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalL,
    display: "flex",
    flexWrap: "wrap",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    listStyleType: "none",
    margin: 0,
    paddingLeft: 0,
    rowGap: tokens.spacingVerticalXXS,
  },
  count: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalXS,
    display: "inline-flex",
    whiteSpace: "nowrap",
  },
  countSoft: { color: tokens.colorNeutralForeground2 },
  // Why no work moves by hand while the plan is reviewed: soft, after the counts, cut short where the bar is narrow.
  handsOff: {
    color: tokens.colorNeutralForeground2,
    flexBasis: "160px",
    flexGrow: 1,
    flexShrink: 1,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    minWidth: 0,
    overflow: "hidden",
    textOverflow: "ellipsis",
    whiteSpace: "nowrap",
  },
  countWarn: { color: tokens.colorStatusWarningForeground1 },
  sentence: {
    alignItems: "flex-start",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexBasis: "240px",
    flexGrow: 1,
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    minWidth: 0,
  },
  // An Apply's result: a row of its own under the counts and the buttons, the whole width of the bar.
  result: {
    flexBasis: "100%",
  },
  sentenceGlyph: {
    color: tokens.colorStatusDangerForeground1,
    display: "flex",
    flexShrink: 0,
    paddingTop: tokens.spacingVerticalXXS,
  },
  // A result's lines: what did not happen, then why, which work items and what to do.
  said: {
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
  },
  saidTitle: {
    fontWeight: tokens.fontWeightSemibold,
  },
  saidReason: {
    color: tokens.colorNeutralForeground2,
  },
  actions: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexWrap: "wrap",
    marginLeft: "auto",
    rowGap: tokens.spacingVerticalXS,
  },
  action: {
    whiteSpace: "nowrap",
  },
  // The disclosure of the platform's own message: closed until asked for.
  details: {
    alignItems: "flex-start",
    display: "flex",
    flexDirection: "column",
    marginTop: tokens.spacingVerticalXS,
  },
  detailsButton: {
    minWidth: 0,
    paddingLeft: 0,
  },
  detailsText: {
    color: tokens.colorNeutralForeground2,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    overflowWrap: "anywhere",
  },
  // The busy overlay: over the whole board, taking the pointer, so nothing is edited while Apply runs.
  overlay: {
    alignItems: "center",
    backgroundColor: tokens.colorNeutralBackgroundAlpha,
    display: "flex",
    inset: 0,
    justifyContent: "center",
    position: "absolute",
    zIndex: 3,
  },
  overlayCard: {
    backgroundColor: tokens.colorNeutralBackground1,
    borderRadius: tokens.borderRadiusMedium,
    boxShadow: tokens.shadow16,
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    maxWidth: "calc(100% - 32px)",
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalXL,
    paddingRight: tokens.spacingHorizontalXL,
    paddingTop: tokens.spacingVerticalL,
    rowGap: tokens.spacingVerticalM,
    width: "320px",
  },
  notice: {
    flexShrink: 0,
  },
});

/** What the proposal's bar takes from the board. */
export interface ProposalUiProps {
  readonly proposal: BoardProposal;
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  readonly names: RunNames;
  /** A number as the user's locale writes it. */
  readonly number: (value: number) => string;
  /** A table's name inside a sentence. */
  readonly inText: (name: string) => string;
  /** A work record's label on the board, by its record id; undefined when the board holds none. */
  readonly nameOf: (record: string) => string | undefined;
  readonly openSettings: () => void;
}

/** The bar's words for the Apply in flight or its result; undefined when there is none. */
export function applySaid(props: ProposalUiProps): ApplySaid | undefined {
  const { names, number, proposal, strings, words } = props;
  const view = proposal.save;
  if (!view) {
    return undefined;
  }
  const isChange = (record: string): boolean => {
    const id = record.replace(/[{}]/g, "").toLowerCase();
    return proposal.proposal?.changes.some((change) => change.id === id) === true;
  };
  return sayApply(view, words, names, props.nameOf, props.inText, number, { settings: strings.schedulerSettings, tryAgain: strings.tryAgain }, isChange);
}

/** The platform's own message with a failed write: a diagnostics area, closed until the planner opens it. */
function PlatformDetails(props: { readonly label: string; readonly text: string }): JSX.Element {
  const own = useStyles();
  const [open, setOpen] = React.useState(false);
  const id = React.useMemo(() => `sb-details-${Math.random().toString(36).slice(2)}`, []);
  return (
    <span className={own.details}>
      <Button
        appearance="transparent"
        aria-controls={id}
        aria-expanded={open}
        className={own.detailsButton}
        data-testid="scheduler-board-apply-details"
        icon={open ? <ChevronDown16Regular /> : <ChevronRight16Regular />}
        onClick={() => setOpen((shown) => !shown)}
        size="small"
      >
        {props.label}
      </Button>
      <span className={own.detailsText} data-testid="scheduler-board-apply-details-text" hidden={!open} id={id}>
        {props.text}
      </span>
    </span>
  );
}

/**
 * The proposal's bar, under the board's toolbar while a run's plan is reviewed. `selected` are the work items picked
 * on the board: Drop acts on the changes among them.
 */
export function ProposalBar(props: ProposalUiProps & { readonly selected: readonly string[] }): JSX.Element | null {
  const styles = useStyles();
  const { names, number, proposal, strings, words } = props;
  const state = proposal.state;
  if (!state) {
    return null;
  }
  const lead = (
    <span className={styles.lead}>
      <span aria-hidden="true" className={styles.leadIcon}>
        <CalendarSparkle24Regular />
      </span>
      <span className={styles.title}>{strings.proposalPanelTitle}</span>
    </span>
  );
  const view = proposal.save;
  // Apply waits through the board's busy helper: the bar is busy while it does (the overlay takes the pointer meanwhile).
  const busy = proposal.waiting.apply;
  // After an Apply that stopped part way, Discard leaves the changes saved and drops the others: it says how many.
  const discard = (
    <Button appearance="subtle" className={styles.action} data-testid="scheduler-board-proposal-discard" disabled={busy} onClick={proposal.discard}>
      {view?.stage === "partly" ? fill(words.sbProposalDiscardOther, { count: number(view.changesRemaining) }) : words.sbProposalDiscard}
    </Button>
  );
  const frame = (children: React.ReactNode, failed: boolean, said?: ApplySaid): JSX.Element => (
    <div
      aria-busy={busy}
      aria-label={strings.proposalPanelTitle}
      className={mergeClasses(styles.bar, failed ? styles.barFailed : undefined)}
      data-apply-stage={view?.stage ?? "none"}
      data-apply-kind={said?.kind}
      data-proposal-phase={state.phase}
      data-run-id={state.runId}
      data-testid="scheduler-board-proposal"
      role="region"
    >
      {lead}
      {children}
    </div>
  );
  if (state.phase === "reading") {
    return frame(
      <React.Fragment>
        <span role="status">
          <Spinner label={words.sbProposalReading} labelPosition="after" size="tiny" />
        </span>
        <span className={styles.actions}>{discard}</span>
      </React.Fragment>,
      false,
    );
  }
  const counts = proposal.counts;
  if (state.phase === "failed" || !proposal.proposal || !counts) {
    const said = saySaveRefusal(state.refusal ?? { adapter: false, code: "bad_answer", message: "", parameters: {}, status: 200 }, "plan", words, names, props.nameOf, props.inText);
    // What fixes it, at the bar's normal button size. Discard is the bar's own button: the fix, when the reason says to discard.
    const fix = said.action === "settings" ? { label: strings.schedulerSettings, run: props.openSettings, testId: "scheduler-board-apply-settings" } : said.action === "discard" || said.action === undefined ? undefined : { label: strings.tryAgain, run: proposal.again, testId: "scheduler-board-apply-retry" };
    return frame(
      <React.Fragment>
        <span className={styles.sentence} data-refusal={said.kind} data-testid="scheduler-board-proposal-failed" role="alert">
          <span aria-hidden="true" className={styles.sentenceGlyph}>
            <ErrorCircle16Regular />
          </span>
          <span className={styles.said}>
            <span className={styles.saidTitle}>{said.title}</span>
            {said.sentence ? <span className={styles.saidReason}>{said.sentence}</span> : null}
            {said.detail ? <span className={styles.saidReason}>{said.detail}</span> : null}
          </span>
        </span>
        <span className={styles.actions}>
          {fix ? (
            <Button appearance="primary" className={styles.action} data-testid={fix.testId} onClick={fix.run}>
              {fix.label}
            </Button>
          ) : null}
          <Button appearance={fix ? "subtle" : "primary"} className={styles.action} data-testid="scheduler-board-proposal-discard" onClick={proposal.discard}>
            {words.sbProposalDiscard}
          </Button>
        </span>
      </React.Fragment>,
      true,
    );
  }
  if (proposal.proposal.changes.length === 0) {
    // Nothing to change: the plan places every work item where its record holds it.
    return frame(
      <React.Fragment>
        <span className={styles.sentence} data-testid="scheduler-board-proposal-empty" role="status">
          {words.sbProposalEmpty}
        </span>
        <span className={styles.actions}>
          <Button appearance="primary" className={styles.action} data-testid="scheduler-board-proposal-discard" onClick={proposal.discard}>
            {strings.close}
          </Button>
        </span>
      </React.Fragment>,
      false,
    );
  }
  const said = applySaid(props);
  const result = said && !said.busy ? said : undefined;
  // While a call is in flight, and once records were or may have been written, the changes kept don't change.
  const locked = busy || (view !== undefined && mayHaveWritten(view));
  // The changes left to apply: after an Apply that stopped part way, the server's count of the planner's changes not
  // saved (never of the rows left, which hold other work written for its travel alone).
  const left = view?.stage === "partly" ? view.changesRemaining : counts.toSave;
  const picked = props.selected.filter((id) => proposal.proposal?.changes.some((change) => change.id === id));
  const keep = picked.length > 0 && picked.every((id) => state.dropped.has(id));
  // What Drop acts on, said beside it: the picked work item by its label, or how many are picked.
  const [only] = picked;
  const pickedSaid = only === undefined ? undefined : picked.length === 1 ? (props.nameOf(only) ?? strings.proposalSummaryChangeOne) : fill(strings.proposalSummaryChanges, { count: number(picked.length) });
  // The work with no resource once the changes kept are applied: one number, with its causes in the tooltip.
  const unassignedWhy = sayUnassignedParts(unassignedParts(counts.unassigned, counts.takenOff, counts), words, number);
  const does: Record<ApplyNext, () => void> = {
    applyAgain: proposal.apply,
    applyRest: proposal.applyRest,
    checkResult: proposal.checkResult,
    discard: proposal.discard,
    dropAndApplyRest: proposal.dropAndApplyRest,
    reviewAgain: proposal.reviewAgain,
    saveAgain: proposal.saveAgain,
    settings: props.openSettings,
  };
  const next = result?.next;
  return frame(
    <React.Fragment>
      <ul className={styles.counts} data-testid="scheduler-board-proposal-counts">
        <li className={styles.count} data-count={left} data-testid="scheduler-board-proposal-changes">
          {left === 1 ? strings.proposalSummaryChangeOne : fill(strings.proposalSummaryChanges, { count: number(left) })}
        </li>
        {counts.takenOff > 0 ? (
          <li className={mergeClasses(styles.count, styles.countSoft)} data-count={counts.takenOff} data-testid="scheduler-board-proposal-taken-off">
            {fill(words.sbProposalTakenOff, { count: number(counts.takenOff) })}
          </li>
        ) : null}
        {counts.unassigned > 0 ? (
          <li className={mergeClasses(styles.count, styles.countSoft)} data-count={counts.unassigned} data-testid="scheduler-board-proposal-unassigned" title={unassignedWhy}>
            {fill(words.sbProposalLeftUnassigned, { count: number(counts.unassigned) })}
          </li>
        ) : null}
        {counts.cantSave > 0 ? (
          <li className={mergeClasses(styles.count, styles.countWarn)} data-count={counts.cantSave} data-testid="scheduler-board-proposal-cant-save">
            <Warning16Regular aria-hidden="true" />
            {fill(words.sbProposalCantSave, { count: number(counts.cantSave) })}
          </li>
        ) : null}
        {counts.dropped > 0 ? (
          <li className={mergeClasses(styles.count, styles.countSoft)} data-count={counts.dropped} data-testid="scheduler-board-proposal-dropped">
            {fill(strings.proposalDropped, { count: number(counts.dropped) })}
          </li>
        ) : null}
      </ul>
      {result ? null : (
        <span className={styles.handsOff} data-testid="scheduler-board-proposal-hands-off" title={words.sbProposalHandsOff}>
          {words.sbProposalHandsOff}
        </span>
      )}
      <span className={styles.actions}>
        {pickedSaid ? (
          <span className={mergeClasses(styles.count, styles.countSoft)} data-testid="scheduler-board-proposal-picked">
            {pickedSaid}
          </span>
        ) : null}
        <Button
          className={styles.action}
          data-testid="scheduler-board-proposal-drop"
          disabled={picked.length === 0 || locked}
          icon={keep ? <ArrowUndo20Regular /> : undefined}
          onClick={() => proposal.toggle(picked)}
          // Why Drop is off: no change is picked on the board.
          title={picked.length === 0 ? words.sbProposalDropHint : undefined}
        >
          {keep ? words.sbProposalKeep : words.sbProposalDrop}
        </Button>
        {counts.cantSave > 0 ? (
          <Button className={styles.action} data-testid="scheduler-board-proposal-drop-cant" disabled={locked} onClick={proposal.dropCant}>
            {words.sbProposalDropCant}
          </Button>
        ) : null}
        {next && next.does !== "discard" ? discard : null}
        {next ? (
          // What fixes the result stands where Apply stands.
          <Button appearance="primary" className={styles.action} data-testid={`scheduler-board-apply-${next.does}`} onClick={does[next.does]}>
            {next.does === "discard" && view?.stage === "partly" ? fill(words.sbProposalDiscardOther, { count: number(view.changesRemaining) }) : next.label}
          </Button>
        ) : (
          <React.Fragment>
            {discard}
            <Button
              appearance="primary"
              className={styles.action}
              data-testid="scheduler-board-proposal-apply"
              disabled={counts.toSave === 0 || locked}
              onClick={proposal.apply}
              title={counts.toSave === 0 ? words.sbProposalNothingToSave : undefined}
            >
              {words.sbApply}
            </Button>
          </React.Fragment>
        )}
      </span>
      {result ? (
        <span className={mergeClasses(styles.sentence, styles.result)} data-refusal={result.kind} data-testid="scheduler-board-apply-result" role="alert">
          <span aria-hidden="true" className={styles.sentenceGlyph}>
            <ErrorCircle16Regular />
          </span>
          <span className={styles.said}>
            <span className={styles.saidTitle} data-testid="scheduler-board-apply-title">
              {result.title}
            </span>
            {result.lines.map((line, index) => (
              <span className={styles.saidReason} key={`${index}-${line}`}>
                {line}
              </span>
            ))}
            {result.platform ? <PlatformDetails label={words.sbSaveDetails} text={result.platform} /> : null}
          </span>
        </span>
      ) : null}
    </React.Fragment>,
    result?.intent === "error",
    said,
  );
}

/**
 * The busy overlay over the board while a wait of the busy helper runs (busyAction.ts): a spinner and what it is doing.
 * Apply adds the one count over every part, with a bar of the share saved (running without a value until a part is
 * saved). It takes the pointer, so nothing is edited meanwhile. Each wait has its timeout: past it the wait ends and
 * its failure shows where the action shows it (the bar, the notice), with what to do.
 */
export function BusyOverlay(props: { readonly label: string; readonly testId: string; readonly kind?: string; readonly bar?: boolean; readonly progress?: number }): JSX.Element {
  const styles = useStyles();
  const { label, progress } = props;
  return (
    <div className={styles.overlay} data-busy-kind={props.kind} data-testid={props.testId}>
      <div aria-busy="true" aria-live="polite" className={styles.overlayCard} role="status">
        <Spinner label={<span data-testid={`${props.testId}-text`}>{label}</span>} labelPosition="after" size="small" />
        {!props.bar ? null : progress === undefined ? <ProgressBar aria-label={label} thickness="large" /> : <ProgressBar aria-label={label} max={1} thickness="large" value={progress} />}
      </div>
    </div>
  );
}

/** The confirmation of a whole save, in the notice slot once the bar has closed. */
export function AppliedNotice(props: { readonly text: string; readonly close: string; readonly onClose: () => void }): JSX.Element {
  const styles = useStyles();
  return (
    <MessageBar className={styles.notice} data-testid="scheduler-board-applied" intent="success" role="status">
      <MessageBarBody>{props.text}</MessageBarBody>
      <MessageBarActions containerAction={<Button appearance="transparent" aria-label={props.close} data-testid="scheduler-board-applied-dismiss" icon={<Dismiss16Regular />} onClick={props.onClose} size="small" />} />
    </MessageBar>
  );
}
