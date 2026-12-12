import * as React from "react";
import {
  Button,
  Field,
  Input,
  MessageBar,
  MessageBarActions,
  MessageBarBody,
  MessageBarTitle,
  ProgressBar,
  Skeleton,
  SkeletonItem,
  Spinner,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from "@fluentui/react-components";
import {
  CalendarSparkle24Regular,
  DrinkCoffee16Regular,
  DrinkCoffee20Regular,
  CheckmarkCircle20Filled,
  CheckmarkCircle20Regular,
  Circle20Regular,
  ClipboardTaskListLtr20Regular,
  Dismiss20Regular,
  ErrorCircle16Regular,
  ErrorCircle20Filled,
  History20Regular,
  LocationOff16Regular,
  Open20Regular,
  People20Regular,
  PersonQuestionMark20Regular,
  RecordStop20Regular,
  SubtractCircle20Regular,
  ErrorCircle20Regular,
  VehicleCar20Regular,
  Warning20Filled,
} from "@fluentui/react-icons";

import { DialogLayer, type SchedulerStrings } from "@chrona/scheduler-ui";

import type { PlanLinks } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import { type PlanLine, type PlanOffer, lineKey, sayCountPlan, sayLine } from "./boardAllowance";
import type { RunRefusal, RunWindow } from "./boardRun";
import { boardScrollbar } from "./boardScrollbar";
import {
  type RefusalSaid,
  type RunNames,
  type RunView,
  type StepState,
  daysTyped,
  digitsTyped,
  fewerDaysHelp,
  noRoadOf,
  progressOf,
  sayLeftOut,
  sayRefusal,
  sayStepTime,
  sayTimeLimit,
  sayTravel,
  sayTravelFailure,
  startTimesOf,
  stepList,
  stepSeconds,
  workLeftOut,
  working,
} from "./boardRunState";
import { type BoardWords, fill } from "./boardStrings";
import type { OutsidePlace } from "./boardTravelCoverage";
import { TravelCredit } from "./TravelCredit";
import type { BoardRun, StartState } from "./useBoardRun";

/*
 * The run's two dialogs and the board's indicator (Chrona Data Wrangler, brief S13, part S13.5; Matt 2026-11-18 on the
 * design study: "implement the concepts in fluent2 - adjusted for our exact scenarios"):
 * - the start dialog: what a run of these dates will schedule, counted by the server, and what it leaves out and why;
 * - the progress dialog: the four steps as the server reports them; while the run works the scenarios the solver has
 *   evaluated as a counter, and the time used of the run's own limit as a bar (Matt 2026-11-19: "the scenarios as a
 *   counter, time as a progress bar"), Stop and Run in background; at the end the final count and the result's counts.
 *   Each step says the time it took at the end of its line, counting up while it works (Matt 2026-11-23).
 * Both follow the Dialog pattern (the fluent2-design skill): the board's DialogLayer, a single column 560 px wide with
 * a body of fixed height, a header, and a footer whose primary is disabled while it can't run. Every wait, failure and
 * empty state is drawn in the part it belongs to. All colours are Fluent's tokens, as the host's theme resolves them.
 */

/** The styles of the run's dialogs: one summary dialog and one progress dialog, drawn alike. */
export const useRunStyles = makeStyles({
  // Scoped to the board's dialog class, so the frame's own width and layout win over the package's default dialog.
  dialog: {
    "&.chrona-sched__dialog": {
      display: "flex",
      flexDirection: "column",
      overflow: "hidden",
      position: "relative",
      width: "560px",
    },
  },
  // A wait of the busy helper over the part that waits (the Summary while it is counted, the whole dialog while the run
  // starts or stops): a small spinner and what runs, on a soft veil; the frame stays put.
  wait: {
    alignItems: "center",
    backgroundColor: tokens.colorNeutralBackgroundAlpha,
    borderRadius: "inherit",
    display: "flex",
    inset: 0,
    justifyContent: "center",
    position: "absolute",
    zIndex: 1,
  },
  waitParent: {
    position: "relative",
  },
  header: {
    "&.chrona-sched__dialog-header": {
      alignItems: "center",
      columnGap: tokens.spacingHorizontalM,
      flexShrink: 0,
      justifyContent: "flex-start",
    },
  },
  // The soft tinted square that names the dialog's subject.
  badge: {
    alignItems: "center",
    backgroundColor: tokens.colorBrandBackground2,
    borderRadius: tokens.borderRadiusMedium,
    color: tokens.colorBrandForeground2,
    display: "flex",
    flexShrink: 0,
    height: "40px",
    justifyContent: "center",
    width: "40px",
  },
  heading: {
    display: "flex",
    flexDirection: "column",
    flexGrow: 1,
    minWidth: 0,
    rowGap: tokens.spacingVerticalXXS,
  },
  title: {
    fontSize: tokens.fontSizeBase400,
    fontWeight: tokens.fontWeightSemibold,
    lineHeight: tokens.lineHeightBase400,
  },
  subtitle: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
  },
  body: {
    boxSizing: "border-box",
    display: "flex",
    flexDirection: "column",
    flexShrink: 1,
    height: "440px",
    maxHeight: "calc(100vh - 160px)",
    minHeight: "240px",
    overflowY: "auto",
    // A body taller than the window scrolls between the header and the footer, with the board's scrollbar, always drawn:
    // a window's overlay scrollbar hides until hovered, and the planner then sees the content cut off (Matt 2026-11-22:
    // "need a scrollbar - content clipped").
    ...boardScrollbar("self"),
    paddingBottom: tokens.spacingVerticalL,
    paddingLeft: tokens.spacingHorizontalL,
    paddingRight: tokens.spacingHorizontalL,
    paddingTop: tokens.spacingVerticalL,
    rowGap: tokens.spacingVerticalL,
  },
  // The dates of the run beside the days control.
  // Both columns are Fluent's Field: a label, then the value at the height of an input. The row keeps its height
  // while the count is read, so nothing under it moves when the numbers arrive.
  dates: {
    alignItems: "flex-start",
    columnGap: tokens.spacingHorizontalL,
    display: "flex",
    flexShrink: 0,
    justifyContent: "space-between",
    minHeight: "80px",
  },
  datesText: {
    flexGrow: 1,
    minWidth: 0,
  },
  datesValue: {
    alignItems: "center",
    display: "flex",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    minHeight: "32px",
  },
  label: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
  },
  days: {
    flexShrink: 0,
    width: "220px",
  },
  daysInput: {
    width: "96px",
  },
  card: {
    borderBottomColor: tokens.colorNeutralStroke2,
    borderBottomStyle: "solid",
    borderBottomWidth: tokens.strokeWidthThin,
    borderLeftColor: tokens.colorNeutralStroke2,
    borderLeftStyle: "solid",
    borderLeftWidth: tokens.strokeWidthThin,
    borderRadius: tokens.borderRadiusMedium,
    borderRightColor: tokens.colorNeutralStroke2,
    borderRightStyle: "solid",
    borderRightWidth: tokens.strokeWidthThin,
    borderTopColor: tokens.colorNeutralStroke2,
    borderTopStyle: "solid",
    borderTopWidth: tokens.strokeWidthThin,
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    paddingLeft: tokens.spacingHorizontalM,
    paddingRight: tokens.spacingHorizontalM,
  },
  cardTitle: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    fontWeight: tokens.fontWeightRegular,
    lineHeight: tokens.lineHeightBase200,
    margin: 0,
    paddingBottom: tokens.spacingVerticalXS,
    paddingTop: tokens.spacingVerticalM,
  },
  rows: {
    display: "flex",
    flexDirection: "column",
    listStyleType: "none",
    margin: 0,
    paddingLeft: 0,
    // The card ends on its own border: no hairline under its last row, also when a tooltip's element follows it.
    "& > li:last-of-type": { borderBottomStyle: "none" },
  },
  row: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalM,
    display: "flex",
    minHeight: "40px",
    "&:not(:last-child)": {
      borderBottomColor: tokens.colorNeutralStroke2,
      borderBottomStyle: "solid",
      borderBottomWidth: tokens.strokeWidthThin,
    },
  },
  // A row whose sub-row follows: no hairline between them, so the two read as one.
  rowJoined: {
    "&:not(:last-child)": { borderBottomStyle: "none" },
  },
  // A part of the row above: indented to its label, smaller, its number in soft text.
  subRow: {
    minHeight: "32px",
    paddingLeft: `calc(20px + ${tokens.spacingHorizontalM})`,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
  },
  subRowNumber: {
    color: tokens.colorNeutralForeground2,
  },
  // The credit of the travel times' source under the summary card: Fluent's smallest text, soft, as the legend's note.
  attribution: {
    color: tokens.colorNeutralForeground3,
    flexShrink: 0,
    fontSize: tokens.fontSizeBase100,
    lineHeight: tokens.lineHeightBase100,
    margin: 0,
    marginTop: `calc(-1 * ${tokens.spacingVerticalS})`,
  },
  // The progress dialog keeps its frame while a run works and grows to show the whole result, up to the window's height.
  // Its least height is the start dialog's frame, so at a short window it scrolls between the header and the footer
  // instead of pushing the footer out of the dialog.
  bodyGrows: {
    height: "auto",
    minHeight: "max(240px, min(440px, calc(100vh - 160px)))",
  },
  rowIcon: {
    color: tokens.colorNeutralForeground3,
    display: "flex",
    flexShrink: 0,
  },
  rowLabel: {
    flexGrow: 1,
    minWidth: 0,
  },
  rowNumber: {
    flexShrink: 0,
    fontVariantNumeric: "tabular-nums",
    textAlign: "right",
  },
  skeletonNumber: {
    width: "32px",
  },
  skeletonLabel: {
    width: "180px",
  },
  notice: {
    flexShrink: 0,
  },
  detail: {
    color: tokens.colorNeutralForeground2,
    display: "block",
    marginTop: tokens.spacingVerticalXS,
  },
  // The four steps, one to a line, split by hairlines.
  steps: {
    display: "flex",
    flexDirection: "column",
    flexShrink: 0,
    listStyleType: "none",
    margin: 0,
    paddingLeft: 0,
  },
  step: {
    display: "flex",
    flexDirection: "column",
    "&:not(:last-child)": {
      borderBottomColor: tokens.colorNeutralStroke2,
      borderBottomStyle: "solid",
      borderBottomWidth: tokens.strokeWidthThin,
    },
  },
  stepLine: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalM,
    display: "flex",
    minHeight: "40px",
  },
  stepMark: {
    alignItems: "center",
    display: "flex",
    flexShrink: 0,
    height: "20px",
    justifyContent: "center",
    width: "20px",
  },
  stepDone: { color: tokens.colorStatusSuccessForeground1 },
  stepFailed: { color: tokens.colorStatusDangerForeground1 },
  stepWaiting: { color: tokens.colorNeutralForeground4 },
  stepStopped: { color: tokens.colorNeutralForeground3 },
  // A step that ended without finishing for a reason that only warns: the warning mark, never the danger one.
  stepPaused: { color: tokens.colorStatusWarningForeground1 },
  stepWaitingLabel: { color: tokens.colorNeutralForeground3 },
  stepNote: {
    color: tokens.colorNeutralForeground3,
    flexShrink: 0,
    fontSize: tokens.fontSizeBase200,
  },
  // The time a step took, at the end of its line: the line's own size in the second neutral, so it reads at a glance
  // and the label still leads (Matt 2026-11-23: "the times need a bit more weight"); its figures of one width, so the
  // times stand in a column and a time that counts up moves nothing.
  stepTime: {
    color: tokens.colorNeutralForeground2,
    flexShrink: 0,
    fontSize: tokens.fontSizeBase300,
    fontVariantNumeric: "tabular-nums",
    lineHeight: tokens.lineHeightBase300,
    textAlign: "right",
    whiteSpace: "nowrap",
  },
  // Under a step, in line with its label: the live figure, or what failed and what to do.
  stepBody: {
    display: "flex",
    flexDirection: "column",
    paddingBottom: tokens.spacingVerticalM,
    paddingLeft: `calc(20px + ${tokens.spacingHorizontalM})`,
    rowGap: tokens.spacingVerticalS,
  },
  figure: {
    fontSize: tokens.fontSizeBase600,
    fontVariantNumeric: "tabular-nums",
    lineHeight: tokens.lineHeightBase600,
  },
  // The counter before the solver has counted a step: the figure's height, in soft text, so nothing moves when the number comes.
  figureNone: {
    alignItems: "center",
    color: tokens.colorNeutralForeground3,
    display: "flex",
    fontSize: tokens.fontSizeBase300,
    lineHeight: tokens.lineHeightBase300,
    minHeight: tokens.lineHeightBase600,
  },
  // The bar's label: the run's own time limit, under the bar's line.
  timeLine: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    fontVariantNumeric: "tabular-nums",
    lineHeight: tokens.lineHeightBase200,
  },
  failure: {
    display: "flex",
    flexDirection: "column",
    rowGap: tokens.spacingVerticalS,
  },
  failureActions: {
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
    flexWrap: "wrap",
    rowGap: tokens.spacingVerticalXS,
  },
  // What failed, in the part that failed: the error glyph in the danger colour, then one plain sentence.
  failed: {
    alignItems: "flex-start",
    columnGap: tokens.spacingHorizontalS,
    display: "flex",
  },
  failedGlyph: {
    color: tokens.colorStatusDangerForeground1,
    display: "flex",
    flexShrink: 0,
    paddingTop: tokens.spacingVerticalXXS,
  },
  muted: {
    color: tokens.colorNeutralForeground3,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    margin: 0,
  },
  footer: {
    "&.chrona-sched__dialog-actions": {
      alignItems: "center",
      flexShrink: 0,
    },
  },
  // Why the footer's button is off, at the left of the footer: it wraps, the buttons keep one line.
  note: {
    color: tokens.colorNeutralForeground3,
    flexBasis: "auto",
    flexGrow: 1,
    flexShrink: 1,
    fontSize: tokens.fontSizeBase200,
    lineHeight: tokens.lineHeightBase200,
    marginRight: "auto",
    minWidth: 0,
  },
  footerButton: {
    flexShrink: 0,
    whiteSpace: "nowrap",
  },
  // A footer button with an icon before its words.
  iconButton: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalXS,
    display: "inline-flex",
    flexShrink: 0,
    whiteSpace: "nowrap",
  },
  // The board's indicator of a run: the toolbar's own button, with the run's state before its words.
  indicator: {
    alignItems: "center",
    columnGap: tokens.spacingHorizontalXS,
    display: "inline-flex",
  },
  indicatorDone: { color: tokens.colorStatusSuccessForeground1, display: "flex" },
  indicatorFailed: { color: tokens.colorStatusDangerForeground1, display: "flex" },
  // A run the read found: neither working nor ended as far as the board knows, so it takes no status colour.
  indicatorFound: { color: tokens.colorNeutralForeground2, display: "flex" },
});

export type RunStyles = ReturnType<typeof useRunStyles>;
type Styles = RunStyles;

/** What the dialogs take from the board. */
export interface RunDialogsProps {
  readonly run: BoardRun;
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  readonly names: RunNames;
  /** A number as the user's locale writes it. */
  readonly number: (value: number) => string;
  /** A planning window in the planner's words, on the scheduler's clock: "Fri 20 Nov – Thu 26 Nov". */
  readonly sayWindow: (window: RunWindow) => string;
  /** An instant in the planner's words, on the scheduler's clock ("Fri 20 Nov, 14:00"); undefined when it can't be written. */
  readonly sayMoment: (instant: string) => string | undefined;
  /** A table's name inside a sentence. */
  readonly inText: (name: string) => string;
  readonly openSettings: () => void;
  /** The name the board holds of a work item or a resource a coverage refusal names (boardTravelCoverage.ts); undefined for a record it holds no name for. */
  readonly placeName: (place: OutsidePlace) => string | undefined;
  /** Shows the plan of a run that ended with one as a proposal on the board. */
  readonly onReview: (runId: string) => void;
  /** Where Start free trial, Subscribe and Plan and billing go, and the day an instant falls on, on the scheduler's clock. */
  readonly plan: PlanView;
  /** A calendar day ("YYYY-MM-DD") in the planner's words ("Thu 19 Nov"). */
  readonly sayDay: (date: string) => string;
}

/** What the plan's buttons need from the board (brief S18). */
export interface PlanView {
  /** The Chrona Portal's two addresses; undefined while they are not known. */
  readonly links?: PlanLinks;
  /** The portal's address couldn't be read: the buttons are not offered, and the notice says why. */
  readonly linksFailed: boolean;
  /** Opens an address in a new tab. */
  readonly open: (url: string) => void;
  /** The trial's end as its one calendar day, the same for every viewer ("Fri 5 Dec", boardAllowance.trialEndDay); undefined when it can't be written. */
  readonly sayDate: (instant: string) => string | undefined;
  /** An instant’s time on the scheduler’s clock, with its day when that is not today ("10:00", "10:00, Fri 27 Nov"); undefined when it can’t be written. */
  readonly sayInstant: (instant: string) => string | undefined;
}

/** The plan's buttons beside its words: Start free trial, Subscribe, Plan and billing, each opening the Chrona Portal in a new tab. */
export function PlanOfferButtons(props: { readonly offer: PlanOffer | undefined; readonly plan: PlanView; readonly words: BoardWords }): JSX.Element | null {
  const { offer, plan, words } = props;
  const links = plan.links;
  if (!offer || (!offer.trial && !offer.subscribe && !offer.billing) || plan.linksFailed) {
    return null;
  }
  // While the portal's address is read, the buttons stand disabled: nothing opens an address that isn't known.
  return (
    <React.Fragment>
      {offer.trial ? (
        <Button appearance="primary" data-testid="scheduler-board-plan-trial" disabled={!links} onClick={() => links && plan.open(links.trial)} size="small">
          {words.sbPlanStartTrial}
        </Button>
      ) : null}
      {offer.subscribe ? (
        <Button appearance={offer.trial ? "secondary" : "primary"} data-testid="scheduler-board-plan-subscribe" disabled={!links} onClick={() => links && plan.open(links.billing)} size="small">
          {words.sbPlanSubscribe}
        </Button>
      ) : null}
      {offer.billing ? (
        <Button data-testid="scheduler-board-plan-billing" disabled={!links} onClick={() => links && plan.open(links.billing)} size="small">
          {words.sbPlanBilling}
        </Button>
      ) : null}
    </React.Fragment>
  );
}

/** A dialog's header: the tinted square that names its subject (Auto Schedule's, unless `icon` gives another), the title, the line under it and Close (hidden while the dialog can't be closed). */
export function DialogHeader(props: {
  readonly ids: string;
  readonly title: string;
  readonly subtitle: string;
  /** The line under the title whole, as its tooltip, for a dialog that cuts a long one. */
  readonly subtitleTitle?: string;
  readonly close: string;
  readonly onClose: () => void;
  readonly styles: Styles;
  readonly icon?: JSX.Element;
  readonly noClose?: boolean;
}): JSX.Element {
  const { ids, styles } = props;
  return (
    <div className={mergeClasses("chrona-sched__dialog-header", styles.header)}>
      <span aria-hidden="true" className={styles.badge}>
        {props.icon ?? <CalendarSparkle24Regular />}
      </span>
      <div className={styles.heading}>
        <span className={styles.title} id={`${ids}-title`}>
          {props.title}
        </span>
        <span className={styles.subtitle} data-testid="scheduler-board-run-subtitle" id={`${ids}-subtitle`} title={props.subtitleTitle}>
          {props.subtitle}
        </span>
      </div>
      {props.noClose ? null : <Button appearance="subtle" aria-label={props.close} data-testid="scheduler-board-run-close" icon={<Dismiss20Regular />} onClick={props.onClose} />}
    </div>
  );
}

const Header = DialogHeader;

/** One row of a summary card: an icon, a label and a number at the right; a skeleton stands for the number while it is counted. */
export function CardRow(props: { readonly icon: JSX.Element; readonly label: string; readonly value: string | undefined; readonly testId: string; readonly styles: Styles; readonly joined?: boolean }): JSX.Element {
  const { styles } = props;
  return (
    <li className={props.joined === true ? mergeClasses(styles.row, styles.rowJoined) : styles.row} data-testid={props.testId}>
      <span aria-hidden="true" className={styles.rowIcon}>
        {props.icon}
      </span>
      <span className={styles.rowLabel}>{props.label}</span>
      {props.value === undefined ? <SkeletonItem className={styles.skeletonNumber} size={16} /> : <span className={styles.rowNumber}>{props.value}</span>}
    </li>
  );
}

/** A refusal as a notice: the sentence, the server's own under it where the control has no words, and what the planner can do. */
function RefusalNotice(props: {
  readonly said: RefusalSaid;
  readonly plan: PlanView;
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  readonly onRetry: () => void;
  readonly onSettings: () => void;
  readonly onFollow: (runId: string) => void;
  readonly styles: Styles;
}): JSX.Element {
  const { said, styles } = props;
  const { runId } = said;
  return (
    <MessageBar className={styles.notice} data-refusal={said.kind} data-testid="scheduler-board-run-refusal" intent={said.tone} layout="multiline" role={said.tone === "error" ? "alert" : "status"}>
      <MessageBarBody>
        {said.sentence}
        {said.detail ? <span className={styles.detail}>{said.detail}</span> : null}
        {said.offer && props.plan.linksFailed ? (
          <span className={styles.detail} data-testid="scheduler-board-plan-no-portal">
            {props.words.sbPlanNoPortal}
          </span>
        ) : null}
      </MessageBarBody>
      {said.action || said.offer ? (
        <MessageBarActions>
          {said.action === "retry" ? (
            <Button data-testid="scheduler-board-run-retry" onClick={props.onRetry} size="small">
              {props.strings.tryAgain}
            </Button>
          ) : null}
          {said.action === "settings" ? (
            <Button data-testid="scheduler-board-run-settings" onClick={props.onSettings} size="small">
              {said.kind === "noAccount" ? props.words.sbPlanOpenSettings : props.strings.schedulerSettings}
            </Button>
          ) : null}
          {said.action === "follow" && runId ? (
            <Button data-testid="scheduler-board-run-follow" onClick={() => props.onFollow(runId)} size="small">
              {props.words.sbRunFollow}
            </Button>
          ) : null}
          {/* The plan's buttons after what the refusal asks first (Try again). */}
          <PlanOfferButtons offer={said.offer} plan={props.plan} words={props.words} />
        </MessageBarActions>
      ) : null}
    </MessageBar>
  );
}

// ---------------------------------------------------------------- the start dialog

function StartDialog(props: RunDialogsProps & { readonly start: StartState; readonly styles: Styles }): JSX.Element {
  const { names, number, run, start, strings, styles, words } = props;
  const ids = React.useMemo(() => `sb-run-${Math.random().toString(36).slice(2)}`, []);
  const counted = start.count.kind === "ready" ? start.count.count : undefined;
  const loading = start.count.kind === "loading";
  // What stops this run: the count's own refusal, or the refusal a run of these numbers would get.
  const refusal: RunRefusal | undefined = start.count.kind === "refused" ? start.count.refusal : counted?.refused;
  const nowMs = Date.now();
  const said = refusal ? sayRefusal(refusal, "count", words, names, number, props.inText, { allowance: counted?.allowance, canConnect: start.canConnect, nowMs, placeName: props.placeName, sayInstant: props.plan.sayInstant }) : undefined;
  // The plan under the counts, from the count's own allowance; above the free resources the refusal says it instead.
  const planSaid = counted && said?.kind !== "overFree" ? sayCountPlan(counted.allowance, nowMs, words, names.resources, number, props.plan.sayDate) : undefined;
  // A refusal that fewer days answer keeps the days field, so the planner can do what the sentence says.
  const fewerDays = fewerDaysHelp(said?.kind);
  const typed = daysTyped(start.daysText, start.mostDays);
  // With no most from the server, an empty field is not yet a wrong value: the count was asked with the settings' days.
  const daysInvalid = typed === undefined && (start.mostDays !== undefined || (fewerDays && start.daysText !== ""));
  const leftOut = counted ? sayLeftOut(counted.leftOut, words, names, number) : undefined;
  const canRun = counted !== undefined && !refusal && typed !== undefined && typed === counted.days;
  // Why Run is off, said at the footer's left: what the planner must change, where a change of theirs answers it.
  // While the plan is checked, the note says what the spinner over the Summary says (one wait, one wording).
  const checking = loading || run.waiting.count;
  const note = canRun
    ? undefined
    : checking
      ? words.sbPlanChecking
      : daysInvalid
        ? words.sbRunNoteDays
        : said
          ? said.kind === "noWork" || said.kind === "noResources"
            ? words.sbRunNoteNothing
            : fewerDays
              ? words.sbRunNoteFewerDays
              : said.action === "settings" && said.kind !== "noAccount"
                ? words.sbRunNoteSettings
                : words.sbRunNoteRefused
          : words.sbRunNoteCounting;
  const daysChange = (_event: unknown, data: { readonly value: string }): void => run.setDays(digitsTyped(start.daysText, data.value));
  const close = (): void => {
    run.closeStart();
  };
  const settings = (): void => {
    run.closeStart();
    props.openSettings();
  };
  return (
    <DialogLayer onEscape={close}>
      <div
        aria-busy={loading}
        aria-describedby={`${ids}-subtitle`}
        aria-labelledby={`${ids}-title`}
        aria-modal="true"
        className={mergeClasses("chrona-sched__dialog", styles.dialog)}
        data-run-count={start.count.kind}
        data-testid="scheduler-board-run-start"
        role="dialog"
      >
        <Header close={strings.close} ids={ids} onClose={close} styles={styles} subtitle={said && !loading ? words.sbRunCantRun : words.sbRunSubtitle} title={words.sbRunTitle} />
        <div className={styles.body}>
          {said && !counted && start.mostDays === undefined && !fewerDays ? null : (
            <div className={styles.dates}>
              {counted && !loading ? (
                <Field className={styles.datesText} label={words.sbRunDates}>
                  <span className={styles.datesValue} data-testid="scheduler-board-run-dates">
                    {props.sayWindow(counted.window)}
                  </span>
                </Field>
              ) : loading ? (
                <Field className={styles.datesText} label={words.sbRunDates}>
                  <Skeleton aria-hidden="true" className={styles.datesValue}>
                    <SkeletonItem className={styles.skeletonLabel} size={16} />
                  </Skeleton>
                </Field>
              ) : null /* A refusal with no count answered no dates: none is shown. */}
              {start.mostDays !== undefined ? (
                <Field
                  className={styles.days}
                  hint={daysInvalid ? undefined : fill(words.sbRunDaysHint, { most: number(start.mostDays) })}
                  label={words.sbRunDaysLabel}
                  validationMessage={daysInvalid ? fill(words.sbRunDaysInvalid, { most: number(start.mostDays) }) : undefined}
                  validationState={daysInvalid ? "error" : "none"}
                >
                  {/* Digits only, as they are typed; the range is checked as it is typed too. */}
                  <Input className={styles.daysInput} data-testid="scheduler-board-run-days" inputMode="numeric" onChange={daysChange} value={start.daysText} />
                </Field>
              ) : fewerDays && !loading ? (
                // The refusal named no most: the field takes a whole number, and the count of those days checks it.
                <Field
                  className={styles.days}
                  hint={daysInvalid ? undefined : words.sbRunDaysHintOpen}
                  label={words.sbRunDaysLabel}
                  validationMessage={daysInvalid ? words.sbRunDaysInvalidOpen : undefined}
                  validationState={daysInvalid ? "error" : "none"}
                >
                  <Input className={styles.daysInput} data-testid="scheduler-board-run-days" inputMode="numeric" onChange={daysChange} value={start.daysText} />
                </Field>
              ) : (
                <Field className={styles.days} label={words.sbRunDaysLabel}>
                  <Skeleton aria-hidden="true">
                    <SkeletonItem className={styles.daysInput} size={32} />
                  </Skeleton>
                </Field>
              )}
            </div>
          )}
          {said && !counted ? null : (
            <section aria-busy={loading} aria-label={words.sbRunSummary} className={mergeClasses(styles.card, styles.waitParent)}>
              <h3 className={styles.cardTitle}>{words.sbRunSummary}</h3>
              {loading || run.waiting.count ? (
                // The count waits through the busy helper: a spinner over the Summary says what runs.
                <div className={styles.wait} data-busy-kind="count" data-testid="scheduler-board-run-busy" role="status">
                  <Spinner label={words.sbPlanChecking} labelPosition="after" size="small" />
                </div>
              ) : null}
              {loading || !counted ? (
                <Skeleton aria-hidden="true" data-testid="scheduler-board-run-counting">
                  <ul className={styles.rows}>
                    <CardRow icon={<ClipboardTaskListLtr20Regular />} label={fill(words.sbSideTitle, { ...names.work })} styles={styles} testId="scheduler-board-run-work" value={undefined} />
                    <CardRow icon={<People20Regular />} label={names.resources.Table} styles={styles} testId="scheduler-board-run-resources" value={undefined} />
                    <CardRow icon={<SubtractCircle20Regular />} label={words.sbRunLeftOutRow} styles={styles} testId="scheduler-board-run-left-out" value={undefined} />
                  </ul>
                </Skeleton>
              ) : (
                <ul className={styles.rows}>
                  <CardRow icon={<ClipboardTaskListLtr20Regular />} label={fill(words.sbSideTitle, { ...names.work })} styles={styles} testId="scheduler-board-run-work" value={number(counted.visits)} />
                  <CardRow icon={<People20Regular />} label={names.resources.Table} styles={styles} testId="scheduler-board-run-resources" value={number(counted.resources)} />
                  <CardRow icon={<SubtractCircle20Regular />} label={words.sbRunLeftOutRow} styles={styles} testId="scheduler-board-run-left-out" value={number(workLeftOut(counted.leftOut))} />
                </ul>
              )}
            </section>
          )}
          {planSaid && !loading ? (
            // The plan, as the count's allowance says it: one line under the counts (brief S18, the states table).
            <MessageBar className={styles.notice} data-plan={planSaid.kind} data-testid="scheduler-board-run-plan" intent={planSaid.tone} layout="multiline" role="status">
              <MessageBarBody>
                {planSaid.sentence}
                {planSaid.offer.subscribe && props.plan.linksFailed ? <span className={styles.detail}>{words.sbPlanNoPortal}</span> : null}
              </MessageBarBody>
              {planSaid.offer.subscribe ? (
                <MessageBarActions>
                  <PlanOfferButtons offer={planSaid.offer} plan={props.plan} words={words} />
                </MessageBarActions>
              ) : null}
            </MessageBar>
          ) : null}
          {said && !loading ? (
            <RefusalNotice onFollow={run.follow} onRetry={run.countAgain} onSettings={settings} plan={props.plan} said={said} strings={strings} styles={styles} words={words} />
          ) : null}
          {leftOut && !loading && !said ? (
            <MessageBar className={styles.notice} data-testid="scheduler-board-run-warning" intent="warning" layout="multiline">
              <MessageBarBody>
                <MessageBarTitle>{leftOut.title}</MessageBarTitle>
                <span className={styles.detail}>{leftOut.reasons}</span>
              </MessageBarBody>
            </MessageBar>
          ) : null}
        </div>
        <div className={mergeClasses("chrona-sched__dialog-actions", styles.footer)}>
          <span className={styles.note} data-testid={note ? "scheduler-board-run-why-off" : undefined} id={`${ids}-why`}>
            {note}
          </span>
          <button className={styles.footerButton} data-testid="scheduler-board-run-cancel" onClick={close} type="button">
            {strings.cancel}
          </button>
          <button
            aria-describedby={note ? `${ids}-why` : undefined}
            className={mergeClasses("chrona-sched__dialog-primary", styles.footerButton)}
            data-testid="scheduler-board-run-go"
            disabled={!canRun}
            onClick={run.go}
            type="button"
          >
            {words.sbRunGo}
          </button>
        </div>
      </div>
    </DialogLayer>
  );
}

// ---------------------------------------------------------------- the progress dialog

export function StepMark(props: { readonly state: StepState; readonly words: BoardWords; readonly styles: Styles }): JSX.Element {
  const { state, styles, words } = props;
  if (state === "active") {
    return (
      <span className={styles.stepMark}>
        <Spinner aria-label={words.sbRunStepActive} size="tiny" />
      </span>
    );
  }
  const label = state === "done" ? words.sbRunStepDone : state === "failed" ? words.sbRunStepFailed : state === "paused" ? words.sbRunStepNotFinished : state === "stopped" ? words.sbRunStepStopped : words.sbRunStepWaiting;
  const tone = state === "done" ? styles.stepDone : state === "failed" ? styles.stepFailed : state === "paused" ? styles.stepPaused : state === "stopped" ? styles.stepStopped : styles.stepWaiting;
  return (
    <span aria-label={label} className={mergeClasses(styles.stepMark, tone)} role="img">
      {state === "done" ? <CheckmarkCircle20Filled /> : state === "failed" ? <ErrorCircle20Filled /> : state === "paused" ? <Warning20Filled /> : state === "stopped" ? <RecordStop20Regular /> : <Circle20Regular />}
    </span>
  );
}

/**
 * The progress dialog's frame and contents, without its layer: what RunDialogs shows in a DialogLayer (exported so a spec
 * renders it as it is; Fluent's portal draws nothing outside a browser).
 */
export function ProgressPanel(props: RunDialogsProps & { readonly view: RunView; readonly styles: Styles; readonly now: number }): JSX.Element {
  const { names, now, number, run, strings, styles, view, words } = props;
  const ids = React.useMemo(() => `sb-run-${Math.random().toString(36).slice(2)}`, []);
  const steps = stepList(view);
  const startTimes = startTimesOf(view);
  const labels = { checking: words.sbRunStepChecking, reading: words.sbRunStepReading, scheduling: words.sbRunStepScheduling, sending: words.sbRunStepSending, starting: words.sbRunStepStarting, travel: words.sbRunStepTravel };
  const startingActive = steps.some((step) => step.name === "starting" && step.state === "active");
  const schedulingActive = steps.some((step) => step.name === "scheduling" && step.state === "active");
  const busy = working(view);
  const progress = progressOf(view.status, now);
  const failure = view.failure;
  const startSaid = failure?.at === "start" ? sayRefusal(failure.refusal, "start", words, names, number, props.inText, { allowance: run.plan.allowance, nowMs: Date.now(), placeName: props.placeName, sayInstant: props.plan.sayInstant }) : undefined;
  const followId = startSaid?.action === "follow" ? startSaid.runId : undefined;
  const settings = (): void => {
    run.closeProgress();
    props.openSettings();
  };
  // A run that ended with a plan: the context line says it ended and that the board changes only when the plan is
  // applied (ui-gate 2026-11-19; reworded 2026-12-11, since "nothing has changed" read as "the run found nothing"
  // above a list of proposed changes); the time its solve took shows once, at the end of the Scheduling step's line.
  const subtitle =
    view.phase === "completed"
      ? `${words.sbRunFinished} ${words.sbRunBoardUnchanged}`
      : view.phase === "stopped"
        ? `${words.sbRunStopped} ${words.sbRunBoardUnchanged}`
        : view.phase === "stoppedNothing"
          ? words.sbRunStoppedNothing
          : view.phase === "failed"
            ? failure?.at === "start"
              ? words.sbRunNotStarted
              : failure?.why === "lost"
                ? words.sbRunLostSubtitle
                : words.sbRunFailedSubtitle
            : words.sbRunKeepWorking;
  // Why Stop is off, said at the footer's left: the run has not started, or it is stopping already.
  const stopNote = view.phase === "starting" ? words.sbRunNoteStarting : view.phase === "stopping" ? strings.solveStopping : undefined;
  // Why the run did not end with a plan, and what to do.
  const why = failure?.at === "scheduling" ? failure.why : undefined;
  // A run that failed for its travel times says what failed and what to do, by its code (brief S17); any other failed run, or a code with no words, is said as failed.
  const travelSaid = why === "failed" ? sayTravelFailure(view.status?.failureCode, view.status?.failureParameters, words, props.sayMoment, number) : undefined;
  const sentence =
    why === "failed"
      ? (travelSaid?.sentence ?? words.sbRunFailed)
      : why === "dataInvalid"
        ? words.sbRunDataInvalid
        : why === "overdue"
          ? words.sbRunOverdue
          : why === "lost"
            ? words.sbRunLost
            : why === "noPlan"
              ? words.sbRunNoPlan
              : why === "unreadable"
                ? words.sbRunStatusUnreadable
                : undefined;
  // A run that ended: the solver's final count of scenarios evaluated, as the run's status reports it.
  const ended = !busy && (view.phase === "completed" || view.phase === "stopped") ? view.status : undefined;
  const leftOut = view.started ? workLeftOut(view.started.leftOut) : undefined;
  // Locations no road reaches, from the run's warnings: the work items among the unassigned, and the held work among
  // what was left out, which keeps its time (brief S17, "The run on the board").
  const noRoad = noRoadOf(view.status?.outOfMap, view.started?.vehicles, view.started?.heldBreaks);
  // Where each of the held work items stands, one a line, for the sub-row's hover, as the days of Breaks' sub-row: its
  // resource and day (held work is on its resource's row, not in the side list). One the board can't place is counted.
  const heldPlaces = noRoad.heldAt.flatMap((one) => {
    const name = one.resource === undefined ? undefined : props.placeName({ resource: one.resource });
    return one.date === undefined ? [] : [name === undefined ? props.sayDay(one.date) : fill(words.sbRunBreaksNoRoomDay, { date: props.sayDay(one.date), name })];
  });
  const heldNoRoadLines = [...heldPlaces, ...(heldPlaces.length > 0 && noRoad.held.size > heldPlaces.length ? [fill(words.sbMarkMore, { count: number(noRoad.held.size - heldPlaces.length) })] : [])];
  // The plan's travel, only for a run that works out travel times: with travel off every trip is zero by the setup's rule, not travel.
  const travel = view.travel === true ? view.plan?.travel : undefined;
  // The floating breaks the plan takes, and the days whose break the start could not send (brief S21, "The run's Summary").
  const breaksLeftOut = view.started?.breaksLeftOut;
  const noRoomDays = breaksLeftOut
    ? [
        // A resource the board holds no name for (no row of it) is said by its day alone.
        ...breaksLeftOut.first.map((one) => {
          const name = props.placeName({ resource: one.resource });
          return name === undefined ? props.sayDay(one.date) : fill(words.sbRunBreaksNoRoomDay, { date: props.sayDay(one.date), name });
        }),
        ...(breaksLeftOut.count > breaksLeftOut.first.length ? [fill(words.sbMarkMore, { count: number(breaksLeftOut.count - breaksLeftOut.first.length) })] : []),
      ]
    : [];
  // Travel times in the board's own duration words, as its side list writes a length.
  const durationWords = { ...words, hoverHours: strings.hoverHours, hoverHoursMinutes: strings.hoverHoursMinutes };
  const newRun = (): void => {
    run.closeProgress();
    run.openStart();
  };
  // The run whose plan can be reviewed: one that ended with a plan.
  const planRun = view.plan && !busy ? view.runId : undefined;
  return (
    <div
      aria-busy={run.waiting.start || run.waiting.stop}
      aria-describedby={`${ids}-subtitle`}
      aria-labelledby={`${ids}-title`}
      aria-modal="true"
      className={mergeClasses("chrona-sched__dialog", styles.dialog)}
      data-run-phase={view.phase}
      data-run-status={view.status?.status ?? ""}
      data-testid="scheduler-board-run-progress"
      role="dialog"
    >
      <Header close={strings.close} ids={ids} onClose={run.closeProgress} styles={styles} subtitle={subtitle} title={strings.solve} />
      <div className={mergeClasses(styles.body, styles.bodyGrows)}>
        <ol className={styles.steps}>
          {steps.map(({ name, state }) => {
            // The time the step took, or has taken so far, as the start's answer and the run's status report it; none where they report none.
            const seconds = stepSeconds(name, state, view.status, now, startTimes);
            return (
              <li className={styles.step} data-step={name} data-step-state={state} key={name}>
                <div className={styles.stepLine}>
                  <StepMark state={state} styles={styles} words={words} />
                  <span className={mergeClasses(styles.rowLabel, state === "waiting" ? styles.stepWaitingLabel : undefined)}>{labels[name]}</span>
                  {/* Stopping is said on Starting the solver while the solver has not taken the run, else on Scheduling. */}
                  {view.phase === "stopping" && (name === "scheduling" ? !startingActive : name === "starting" && state === "active") ? (
                    <span className={styles.stepNote} role="status">
                      {strings.solveStopping}
                    </span>
                  ) : null}
                  {state === "active" && view.phase === "scheduling" && progress?.queued && view.status?.status !== "SOLVING_ACTIVE" ? (
                    // Queued: on Starting the solver, or on Travel times for a run with travel, which works them out first.
                    <span className={styles.stepNote} role="status">
                      {strings.solveQueued}
                    </span>
                  ) : null}
                  {seconds === undefined ? null : (
                    <span className={styles.stepTime} data-testid="scheduler-board-run-step-time">
                      {sayStepTime(seconds, state === "active", words, number)}
                    </span>
                  )}
                </div>
                {name === "travel" && state === "active" && view.status?.status === "SOLVING_STARTED" ? (
                  // The travel times are worked out before the run solves: the step's spinner says it works, and this line why it can take a while.
                  <div className={styles.stepBody} data-testid="scheduler-board-run-travel-note">
                    <span className={styles.label}>{words.sbRunTravelNote}</span>
                  </div>
                ) : null}
                {name === "starting" && state === "active" && view.stopFailed ? (
                  // Stop was asked while the solver starts and Chrona could not stop the run: said where the run is.
                  <div className={styles.stepBody}>
                    <span className={styles.failed} data-testid="scheduler-board-run-stop-failed" role="alert">
                      <span aria-hidden="true" className={styles.failedGlyph}>
                        <ErrorCircle16Regular />
                      </span>
                      <span>{words.sbRunStopFailed}</span>
                    </span>
                  </div>
                ) : null}
                {name === "scheduling" && busy && schedulingActive && view.phase !== "starting" ? (
                  <div className={styles.stepBody} data-testid="scheduler-board-run-figure">
                    {progress && !progress.queued ? (
                      <React.Fragment>
                        {progress.scenarios === undefined ? (
                          <span className={styles.figureNone} data-testid="scheduler-board-run-scenarios">
                            {words.sbRunScenariosNone}
                          </span>
                        ) : (
                          <span className={styles.figure} data-scenarios={progress.scenarios} data-testid="scheduler-board-run-scenarios">
                            {number(progress.scenarios)}
                          </span>
                        )}
                        {progress.scenarios === undefined ? null : <span className={styles.label}>{words.sbRunScenarios}</span>}
                        <ProgressBar aria-labelledby={`${ids}-time`} max={1} thickness="large" value={progress.fraction} />
                        <span className={styles.timeLine} data-testid="scheduler-board-run-time" id={`${ids}-time`}>
                          {sayTimeLimit(progress.limitSeconds, words, number)}
                        </span>
                      </React.Fragment>
                    ) : (
                      // Queued, or no status read yet: no time has been used, and no number is shown.
                      <ProgressBar aria-label={labels[name]} thickness="large" />
                    )}
                    {view.stopFailed ? (
                      <span className={styles.failed} data-testid="scheduler-board-run-stop-failed" role="alert">
                        <span aria-hidden="true" className={styles.failedGlyph}>
                          <ErrorCircle16Regular />
                        </span>
                        <span>{words.sbRunStopFailed}</span>
                      </span>
                    ) : null}
                  </div>
                ) : null}
                {name === "scheduling" && ended?.scenarios !== undefined ? (
                  // The final count; the time the solve took is at the end of the step's line. A run whose solver counted no step reports none, and none is shown.
                  <div className={styles.stepBody} data-testid="scheduler-board-run-figure">
                    <span className={styles.figure} data-scenarios={ended.scenarios} data-testid="scheduler-board-run-scenarios">
                      {number(ended.scenarios)}
                    </span>
                    <span className={styles.label}>{words.sbRunScenarios}</span>
                  </div>
                ) : null}
                {state === "failed" && startSaid ? (
                  <div className={mergeClasses(styles.stepBody, styles.failure)} data-refusal={startSaid.kind} data-testid="scheduler-board-run-failure" role="alert">
                    <span>
                      {startSaid.sentence}
                      {startSaid.detail ? <span className={styles.detail}>{startSaid.detail}</span> : null}
                      {startSaid.offer && props.plan.linksFailed ? <span className={styles.detail}>{words.sbPlanNoPortal}</span> : null}
                    </span>
                    {startSaid.action || startSaid.offer ? (
                      <div className={styles.failureActions}>
                        {startSaid.action === "retry" ? (
                          <Button data-testid="scheduler-board-run-retry" onClick={run.again} size="small">
                            {strings.tryAgain}
                          </Button>
                        ) : null}
                        {startSaid.action === "settings" ? (
                          <Button data-testid="scheduler-board-run-settings" onClick={settings} size="small">
                            {strings.schedulerSettings}
                          </Button>
                        ) : null}
                        {followId ? (
                          <Button data-testid="scheduler-board-run-follow" onClick={() => run.follow(followId)} size="small">
                            {words.sbRunFollow}
                          </Button>
                        ) : null}
                        <PlanOfferButtons offer={startSaid.offer} plan={props.plan} words={words} />
                      </div>
                    ) : null}
                  </div>
                ) : null}
                {(state === "failed" || state === "paused") && sentence ? (
                  <div
                    className={mergeClasses(styles.stepBody, styles.failure)}
                    data-failure={why}
                    data-failure-code={view.status?.failureCode}
                    data-testid="scheduler-board-run-failure"
                    data-tone={travelSaid?.tone ?? "error"}
                    // A warning is said politely, as the refusal's MessageBar says it; an error interrupts.
                    role={travelSaid?.tone === "warning" ? "status" : "alert"}
                  >
                    <span>{sentence}</span>
                    <div className={styles.failureActions}>
                      {why === "lost" || why === "noPlan" || why === "unreadable" ? (
                        <Button data-testid="scheduler-board-run-retry" onClick={run.again} size="small">
                          {strings.tryAgain}
                        </Button>
                      ) : null}
                      {travelSaid?.action === "runAgain" ? (
                        <Button data-testid="scheduler-board-run-again" onClick={newRun} size="small">
                          {words.sbRunAgain}
                        </Button>
                      ) : null}
                      {(why === "failed" && (travelSaid === undefined || travelSaid.action === "retry")) || why === "overdue" ? (
                        <Button data-testid="scheduler-board-run-retry" onClick={newRun} size="small">
                          {strings.tryAgain}
                        </Button>
                      ) : null}
                      {why === "dataInvalid" || travelSaid?.action === "setup" ? (
                        <Button data-testid="scheduler-board-run-settings" onClick={settings} size="small">
                          {strings.schedulerSettings}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
        {view.plan ? (
          <section aria-label={words.sbRunSummary} className={styles.card} data-testid="scheduler-board-run-result">
            <h3 className={styles.cardTitle}>{words.sbRunSummary}</h3>
            <ul className={styles.rows}>
              <CardRow icon={<CheckmarkCircle20Regular />} label={words.sbRunPlaced} styles={styles} testId="scheduler-board-run-placed" value={number(view.plan.placed)} />
              {/* The plan's travel describes the plan: right under what it placed (ui-gate S17.3, finding 1). */}
              {travel ? <CardRow icon={<VehicleCar20Regular />} joined label={words.sbRunTravelRow} styles={styles} testId="scheduler-board-run-travel" value={sayTravel(travel, durationWords, number)} /> : null}
              {/* The total's three parts, as Timefold splits them: indented under it, so they read as its parts (R2). */}
              {travel
                ? ([
                    ["first", words.sbRunTravelFromStart, travel.parts.first],
                    ["between", words.sbRunTravelBetween, travel.parts.between],
                    ["home", words.sbRunTravelHome, travel.parts.home],
                  ] as const).map(([part, label, value]) => (
                    <li className={mergeClasses(styles.row, styles.subRow, part !== "home" && styles.rowJoined)} data-part={part} data-testid="scheduler-board-run-travel-part" key={part}>
                      <span className={styles.rowLabel}>{label}</span>
                      <span className={mergeClasses(styles.rowNumber, styles.subRowNumber)}>{sayTravel(value, durationWords, number)}</span>
                    </li>
                  ))
                : null}
              <CardRow
                icon={<PersonQuestionMark20Regular />}
                joined={noRoad.workCount > 0}
                label={words.sbRunUnassigned}
                styles={styles}
                testId="scheduler-board-run-unassigned"
                value={number(view.plan.unassigned)}
              />
              {noRoad.workCount > 0 ? (
                // Part of Left unassigned, never a count beside it: an indented sub-row under it (finding 2).
                <li className={mergeClasses(styles.row, styles.subRow)} data-testid="scheduler-board-run-no-road">
                  <span aria-hidden="true" className={styles.rowIcon}>
                    <LocationOff16Regular />
                  </span>
                  <span className={styles.rowLabel}>{words.sbRunNoRoadOfThese}</span>
                  <span className={mergeClasses(styles.rowNumber, styles.subRowNumber)}>{number(noRoad.workCount)}</span>
                </li>
              ) : null}
              {leftOut === undefined ? null : (
                <CardRow icon={<SubtractCircle20Regular />} joined={noRoad.held.size > 0} label={words.sbRunLeftOutRow} styles={styles} testId="scheduler-board-run-left-out" value={number(leftOut)} />
              )}
              {leftOut !== undefined && noRoad.held.size > 0 ? (
                // Part of Left out: the held work that keeps its time at a location no road reaches, as the sub-row under Left unassigned.
                // Where that work is, on the row's hover, as the days of Breaks' sub-row.
                <Tooltip content={<span style={{ whiteSpace: "pre-line" }}>{heldNoRoadLines.join("\n")}</span>} positioning="below-start" relationship="description" visible={heldNoRoadLines.length === 0 ? false : undefined} withArrow>
                  <li className={mergeClasses(styles.row, styles.subRow)} data-testid="scheduler-board-run-held-no-road" tabIndex={0}>
                    <span aria-hidden="true" className={styles.rowIcon}>
                      <LocationOff16Regular />
                    </span>
                    <span className={styles.rowLabel}>{words.sbRunNoRoadOfThese}</span>
                    <span className={mergeClasses(styles.rowNumber, styles.subRowNumber)}>{number(noRoad.held.size)}</span>
                  </li>
                </Tooltip>
              ) : null}
              {view.plan.breaks !== undefined || breaksLeftOut ? (
                <CardRow icon={<DrinkCoffee20Regular />} joined={breaksLeftOut !== undefined} label={words.sbEffBreaks} styles={styles} testId="scheduler-board-run-breaks" value={number(view.plan.breaks ?? 0)} />
              ) : null}
              {breaksLeftOut ? (
                // Part of Breaks: the resource days the run's time left no room for one, each named on the row's hover.
                <Tooltip content={<span style={{ whiteSpace: "pre-line" }}>{noRoomDays.join("\n")}</span>} positioning="below-start" relationship="description" withArrow>
                  <li className={mergeClasses(styles.row, styles.subRow)} data-testid="scheduler-board-run-breaks-no-room" tabIndex={0}>
                    <span aria-hidden="true" className={styles.rowIcon}>
                      <DrinkCoffee16Regular />
                    </span>
                    <span className={styles.rowLabel}>{words.sbRunBreaksNoRoom}</span>
                    <span className={mergeClasses(styles.rowNumber, styles.subRowNumber)}>{number(breaksLeftOut.count)}</span>
                  </li>
                </Tooltip>
              ) : null}
              {/* A plan below 0hard: how many times it breaks a hard rule (work under way that itself breaks one). */}
              {view.plan.conflicts === undefined ? null : (
                <CardRow
                  icon={<ErrorCircle20Regular />}
                  label={words.sbMarkNotAllowed}
                  styles={styles}
                  testId="scheduler-board-run-conflicts"
                  value={view.plan.conflicts === "unread" ? words.sbRunConflictsUnread : number(view.plan.conflicts)}
                />
              )}
            </ul>
          </section>
        ) : null}
        {view.plan && travel ? (
          // The credit of the travel times' source, wherever travel times show (travel sources design, "Attribution").
          <p className={styles.attribution}>
            <TravelCredit testId="scheduler-board-run-attribution" words={words} />
          </p>
        ) : null}
      </div>
      {run.waiting.start || run.waiting.stop ? (
        // The start and Stop wait through the busy helper: a spinner over the dialog says what runs, and the frame stays put.
        <div aria-busy="true" className={styles.wait} data-busy-kind={run.waiting.start ? "start" : "stop"} data-testid="scheduler-board-run-busy" role="status">
          <Spinner label={run.waiting.start ? words.sbRunStarting : strings.solveStopping} labelPosition="after" size="small" />
        </div>
      ) : null}
      <div className={mergeClasses("chrona-sched__dialog-actions", styles.footer)}>
        {busy ? (
          <React.Fragment>
            <span className={styles.note} data-testid={stopNote ? "scheduler-board-run-why-off" : undefined} id={`${ids}-why`}>
              {stopNote}
            </span>
            <button
              aria-describedby={stopNote ? `${ids}-why` : undefined}
              className={styles.footerButton}
              data-testid="scheduler-board-run-stop"
              disabled={view.phase !== "scheduling"}
              onClick={run.stop}
              type="button"
            >
              {words.sbRunStop}
            </button>
            <button className={mergeClasses("chrona-sched__dialog-primary", styles.iconButton)} data-testid="scheduler-board-run-background" onClick={run.closeProgress} type="button">
              <Open20Regular aria-hidden="true" />
              {words.sbRunBackground}
            </button>
          </React.Fragment>
        ) : planRun !== undefined ? (
          // A run that ended with a plan: its changes are reviewed on the board, and saved from there.
          <React.Fragment>
            <span className={styles.note} />
            <button className={styles.footerButton} data-testid="scheduler-board-run-done" onClick={run.closeProgress} type="button">
              {strings.close}
            </button>
            <button className={mergeClasses("chrona-sched__dialog-primary", styles.footerButton)} data-testid="scheduler-board-run-review" onClick={() => props.onReview(planRun)} type="button">
              {words.sbRunReview}
            </button>
          </React.Fragment>
        ) : (
          <button className="chrona-sched__dialog-primary" data-testid="scheduler-board-run-done" onClick={run.closeProgress} type="button">
            {strings.close}
          </button>
        )}
      </div>
    </div>
  );
}

function ProgressDialog(props: RunDialogsProps & { readonly view: RunView; readonly styles: Styles }): JSX.Element {
  const { run } = props;
  // The dialog's clock is the dialog's own state: each tick draws the dialog again, never the board under it.
  const { clock } = run;
  const [now, setNow] = React.useState(clock.read);
  React.useEffect(() => {
    const heard = (): void => setNow(clock.read());
    // A tick between the dialog's first draw and this moment is read now.
    heard();
    return clock.hear(heard);
  }, [clock]);
  return (
    <DialogLayer onEscape={run.waiting.start || run.waiting.stop ? () => undefined : run.closeProgress}>
      <ProgressPanel {...props} now={now} />
    </DialogLayer>
  );
}

/**
 * The one line over the board about the Auto Schedule plan (brief S18, the states table): after a refusal at Start above
 * the free resources, when a count found the month already above them, for a payment that didn't go through, and in the
 * trial's last three days. It shows only what this session's answers said, and closes for the session.
 */
export function PlanLineBar(props: {
  readonly line: PlanLine;
  readonly plan: PlanView;
  readonly words: BoardWords;
  readonly strings: SchedulerStrings;
  readonly table: { readonly table: string; readonly Table: string };
  readonly number: (value: number) => string;
  readonly className: string;
  readonly detailClassName: string;
  readonly onDismiss: (key: string) => void;
}): JSX.Element | null {
  const { line, plan, words } = props;
  const said = sayLine(line, words, props.table, props.number, plan.sayDate);
  if (!said) {
    return null;
  }
  const key = lineKey(line);
  return (
    // Fluent's own layout: the buttons sit after the sentence, before the close, and the bar wraps only where it must.
    <MessageBar className={props.className} data-plan-line={line.kind} data-testid="scheduler-board-plan-line" intent={said.tone} role="status">
      <MessageBarBody>
        {said.sentence}
        {plan.linksFailed ? <span className={props.detailClassName}>{words.sbPlanNoPortal}</span> : null}
      </MessageBarBody>
      <MessageBarActions
        containerAction={<Button appearance="transparent" aria-label={props.strings.close} data-testid="scheduler-board-plan-line-dismiss" icon={<Dismiss20Regular />} onClick={() => props.onDismiss(key)} size="small" />}
      >
        <PlanOfferButtons offer={said.offer} plan={plan} words={words} />
      </MessageBarActions>
    </MessageBar>
  );
}

/** The run's dialogs: the start dialog while it is open, else the progress dialog of the run while it is open. */
export function RunDialogs(props: RunDialogsProps): JSX.Element | null {
  const styles = useRunStyles();
  const { run } = props;
  if (run.start) {
    return <StartDialog {...props} start={run.start} styles={styles} />;
  }
  if (run.view && run.progressOpen) {
    return <ProgressDialog {...props} styles={styles} view={run.view} />;
  }
  return null;
}

/**
 * The run's entry in the board's command area: Auto Schedule, and beside it the indicator of a run whose dialog is
 * closed (working, ended with a result, or failed), which opens the dialog again. While a run's plan is reviewed on
 * the board (`reviewing`), the proposal bar stands for the run: no indicator, and no new run until it is saved or discarded.
 */
export function RunEntry(props: { readonly run: BoardRun; readonly words: BoardWords; readonly strings: SchedulerStrings; readonly reviewing: boolean }): JSX.Element {
  const styles = useRunStyles();
  const { reviewing, run, strings, words } = props;
  const view = run.view;
  const busy = working(view);
  const lost = view?.failure?.at === "scheduling" && view.failure.why === "lost";
  const label = !view ? "" : busy ? (view.phase === "stopping" ? strings.solveStopping : strings.solveSolving) : view.phase === "failed" ? (lost ? words.sbRunLostTitle : words.sbRunIndicatorFailed) : words.sbRunIndicatorDone;
  const found = run.found;
  return (
    <React.Fragment>
      {!view && found !== undefined && !reviewing ? (
        // A run the board's read found for this scheduler: one click opens its progress or its result. Nothing is asked of Chrona before.
        <button className={mergeClasses("chrona-sched__toolbar-button", styles.indicator)} data-run-phase="found" data-testid="scheduler-board-run-indicator" onClick={() => run.follow(found)} type="button">
          <span aria-hidden="true" className={styles.indicatorFound}>
            <History20Regular />
          </span>
          {words.sbRunIndicatorFound}
        </button>
      ) : null}
      {view && !run.progressOpen && !reviewing ? (
        <button
          className={mergeClasses("chrona-sched__toolbar-button", styles.indicator)}
          data-run-phase={view.phase}
          data-testid="scheduler-board-run-indicator"
          onClick={run.openProgress}
          type="button"
        >
          {busy ? (
            <span aria-hidden="true" className="chrona-sched__spinner" />
          ) : view.phase === "failed" ? (
            <span aria-hidden="true" className={styles.indicatorFailed}>
              <ErrorCircle20Filled />
            </span>
          ) : (
            <span aria-hidden="true" className={styles.indicatorDone}>
              <CheckmarkCircle20Filled />
            </span>
          )}
          {label}
        </button>
      ) : null}
      <button className="chrona-sched__toolbar-primary chrona-sched__solve-button" data-testid="scheduler-board-run-open" disabled={busy || reviewing} onClick={run.openStart} type="button">
        {strings.solve}
      </button>
    </React.Fragment>
  );
}
