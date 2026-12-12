/**
 * Solve/proposal lifecycle, copied from the real exchange (the
 * solver-api product endpoints and the POC client that consumes
 * it): submit returns a run id and a poll hint; polling returns
 * queued | running | succeeded | failed; a succeeded result carries
 * the COMPLETE solved schedule. The solver never sends a change
 * list - the diff against current state is computed here.
 * scripts/smoke-sql-backed-solve.ps1 is the level-0 proof of the
 * local path.
 */
import { isPinned } from "./locks";
import { boardRules, extensionMustRow, type ExtensionMustRows } from "./ruleRegistry";
import type { RulePolicy } from "./scheduleRules";
import {
  extensionRowCount,
  isMustRule,
  mustBreachTotal,
  type MustBreachCounts,
  type MustRuleName,
  type ScheduleRuleMatch,
  type ScheduleSolveAnalysis,
  type SolveSearch,
} from "./schedulingContract";
import { clockMinutesBetween } from "./timeZone";
import type { SchedulerUiEvent, TimeWindow } from "./types";

export type SolveRunStatus = "failed" | "queued" | "running" | "succeeded";

/** What the surface renders about an in-flight or failed solve. */
export interface SolveState {
  readonly message?: string;
  /** "quota" = the server refused with 402 quota_exceeded (F19: the
   * daily free solve limit). The surface renders the calm quota
   * notice for this instead of the red failure line. "read" = the host
   * could not read what the solve needs, so nothing was sent (design
   * R14, D22): the surface renders `message` as a warning notice with
   * Try again, which asks for the solve again. */
  readonly reason?: "quota" | "read";
  /** "stopping": Stop was pressed; the run ends and hands back its best roster. */
  readonly status: "failed" | "idle" | "queued" | "running" | "stopping";
  /** F41 Live solve: where the running run is, and its best roster so far. */
  readonly live?: SolveLive;
}

/**
 * F41 Live solve: the run's stage, as the server says it in the contract's terms
 * (ScheduleProgress): reading the rules and workers, the first roster, improving it,
 * and the final polish.
 */
export type SolveStage = "finalPolish" | "firstRoster" | "improving" | "reading";

/** The stages in order, as the progress panel shows them. */
export const SOLVE_STAGES: readonly SolveStage[] = ["reading", "firstRoster", "improving", "finalPolish"];

/** F41 Live solve: a running run as the board follows it. */
export interface SolveLive {
  /** Rises with every better roster; 0 before the first. */
  readonly bestVersion: number;
  /** The best roster so far, mapped as an answer is; absent before the first. */
  readonly proposal?: ScheduleProposal;
  readonly stage: SolveStage;
}

/** The ruling's pace (F41): redraw after this much quiet... */
export const LIVE_QUIET_MS = 500;
/** ...and at least this often while the roster keeps changing. */
export const LIVE_MAX_WAIT_MS = 2000;

/**
 * When the board redraws a roster that changed at `changedAt` and has waited since
 * `pendingSince` (both ms): after half a second of quiet, but never more than two
 * seconds after the first change it has not drawn. The delay from `now`, at least 0.
 */
export function liveRedrawDelayMs(pendingSince: number, changedAt: number, now: number): number {
  return Math.max(0, Math.min(changedAt + LIVE_QUIET_MS, pendingSince + LIVE_MAX_WAIT_MS) - now);
}

/**
 * A live tile's figure during the replay (F41): it counts evenly from `from` at `startedAt` to `to`
 * at `endsAt`, so every tile, however late it shows or its figure changes, lands with the last chip.
 */
export function replayCount(from: number, to: number, startedAt: number, endsAt: number, now: number): number {
  if (now >= endsAt || endsAt <= startedAt) {
    return to;
  }
  const k = Math.max(0, (now - startedAt) / (endsAt - startedAt));
  return from + (to - from) * k;
}

/** One roster's facts, as the progress panel's chart reads them. */
export interface LiveFacts {
  /** Must rules broken: a count, or 1 when the run only says that some are. */
  readonly mustBroken: number;
  /** Required shifts left open. */
  readonly open: number;
}

/**
 * Where a roster sits on the chart, 0 worse to 1 better, with no numbers shown
 * (F41: the axis reads only Worse and Better). A roster that breaks a Must rule
 * sits in the lowest band, one with open shifts in the middle, a clean one at
 * the top, rising with each further improvement; within a band, against the
 * run's first roster. As the approved prototype's chart draws it.
 */
export function liveQuality(facts: LiveFacts, first: LiveFacts, cleanImprovements: number): number {
  if (facts.mustBroken > 0) {
    return 0.06 + 0.24 * (1 - Math.min(1, facts.mustBroken / Math.max(first.mustBroken, 1)));
  }
  if (facts.open > 0) {
    return 0.32 + 0.3 * (1 - Math.min(1, facts.open / Math.max(first.open, 1)));
  }
  return 0.64 + 0.32 * (1 - 0.8 ** Math.max(0, cleanImprovements));
}

/** Server-reported free-tier solve allowance (F19: the client only
 * displays these numbers - it never computes quota itself). */
export interface SolveQuotaDisplay {
  readonly dailySolveLimit: number;
  readonly onUpgrade?: () => void;
  /** F26: "Open Chrona account" deep link from the session; absent = no link. */
  readonly portalUrl?: string;
  readonly remainingSolves: number;
}

/** F26 stage 3: a run the session reported for this calendar that the
 * planner has not dealt with - finished unreviewed, still running, or
 * finished against a schedule that has changed since. */
export interface ResumeRunDisplay {
  readonly kind: "changed" | "finished" | "running";
  readonly onDiscard: () => void;
  /** Review a finished run, or follow a running one. Absent for "changed". */
  readonly onReview?: () => void;
  readonly runId: string;
}

export const idleSolveState: SolveState = { status: "idle" };

/** Open shifts a solve leaves out of the solver's problem, by reason. */
export interface OpenShiftsLeftOut {
  /** Pinned open shifts that had not ended: the solver leaves a pin alone. */
  readonly pinned: number;
  /** Open shifts that had ended: history nobody worked. */
  readonly ended: number;
}

/** A solver answer mapped into UI events (complete schedule slice). */
export interface ScheduleProposal {
  /**
   * The run's rule checks, on the real ids: counts and matches for the
   * roster before and after. Absent when the run was not analysed.
   */
  readonly analysis?: ScheduleSolveAnalysis;
  readonly events: readonly SchedulerUiEvent[];
  /** F40 Three-level score: the whole proposal breaks no Must rule. Absent when the answer does not say. */
  readonly feasible?: boolean;
  /**
   * Open shifts in the period that the run left out, so they stay open:
   * ones that had ended when it ran, and pinned ones. The review
   * counts them as unfilled and says why. Absent = the host does not say.
   */
  readonly leftOpen?: OpenShiftsLeftOut;
  readonly runId: string;
  /** What the search did to find it; absent when the answer does not say. */
  readonly search?: SolveSearch;
  /** The run was stopped: this is the best roster it found so far. */
  readonly stopped?: boolean;
  /**
   * The period the run solved. The scorecard counts the shifts that
   * start in it, so its figures match the change list and Apply.
   * Absent when the host does not say; the board's window stands in.
   */
  readonly window?: TimeWindow;
}

/** One difference between the current schedule and the proposal. */
export interface ProposalChange {
  /** The current event, matched by id. */
  readonly current: SchedulerUiEvent;
  /**
   * "assign" fills an uncovered item; "unassign" takes the person off
   * and leaves it open (F40); "move" changes person/times.
   */
  readonly kind: "assign" | "move" | "unassign";
  readonly proposed: SchedulerUiEvent;
}

/**
 * Compare the proposal against current state by event id. Items the
 * solver returned unchanged produce no entry; items it does not know
 * stay untouched.
 */
export function diffProposal(
  current: readonly SchedulerUiEvent[],
  proposal: ScheduleProposal,
): readonly ProposalChange[] {
  const byId = new Map(current.map((event) => [event.id, event]));
  const changes: ProposalChange[] = [];
  for (const proposed of proposal.events) {
    const existing = byId.get(proposed.id);
    if (!existing) {
      continue;
    }
    const moved =
      existing.resourceId !== proposed.resourceId ||
      existing.start.getTime() !== proposed.start.getTime() ||
      existing.end.getTime() !== proposed.end.getTime();
    const assigned =
      existing.status === "needsCover" && proposed.status !== "needsCover";
    const unassigned =
      existing.status !== "needsCover" && proposed.status === "needsCover";
    if (!moved && !assigned && !unassigned) {
      continue;
    }
    changes.push({
      current: existing,
      kind: assigned ? "assign" : unassigned ? "unassign" : "move",
      proposed,
    });
  }
  return changes;
}

/** Pure apply for hosts and tests: current state plus the changes. */
export function applyProposalChanges(
  current: readonly SchedulerUiEvent[],
  changes: readonly ProposalChange[],
): readonly SchedulerUiEvent[] {
  const byId = new Map(changes.map((change) => [change.current.id, change]));
  return current.map((event) => {
    const change = byId.get(event.id);
    return change ? change.proposed : event;
  });
}

/** A ghost's id carries a prefix, so it never collides with a host's ids. */
export function ghostIdOf(id: string): string {
  return `ghost:${id}`;
}

export function isGhostEvent(event: SchedulerUiEvent): boolean {
  return event.review === "ghost";
}

export interface ProposalPreviewOptions {
  /** Changes the planner dropped, by the current event's id. */
  readonly dropped?: ReadonlySet<string>;
  /**
   * Changes Apply leaves out for another reason, by the current
   * event's id: out of date, or a double booking the maker blocks.
   */
  readonly withheld?: ReadonlySet<string>;
  /** The extension's kinds of open shift (BoardExtension.openShift): not required work. */
  readonly openKind?: OpenShiftKindOf;
  /** The shifts the proposal adds to the roster or takes off it (BoardExtension.proposalShift). */
  readonly proposalShift?: ProposalShiftOf;
}

/**
 * A change that adds a shift to the roster or takes one off it, beyond
 * the solver's moves (BoardExtension.proposalShift): "added", the open
 * item stands for a shift the proposal adds; "removed", Apply takes the
 * shift off the roster.
 */
export type ProposalShift = "added" | "removed";

/** A change's shift as it stands now, to its ProposalShift; undefined = an ordinary change. */
export type ProposalShiftOf = (event: SchedulerUiEvent) => ProposalShift | undefined;

/** A shift of the roster Apply would leave, as it stands now and as Apply leaves it. */
interface AppliedShift {
  /** The proposal's own item for the shift. */
  readonly event: SchedulerUiEvent;
  /** The shift as it stands now: an added shift's open item. */
  readonly now: SchedulerUiEvent;
  /** The shift as Apply would leave it: a kept change counts as proposed, a dropped or withheld one as it is now. */
  readonly shown: SchedulerUiEvent;
  readonly shift?: ProposalShift;
}

/**
 * The shifts on the roster Apply would leave: an added shift only while
 * its change is kept, a removed one only once its change is dropped or
 * withheld. With a period, only the shifts that start in it; a removed
 * shift by its time now.
 */
function appliedShifts(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions,
  period?: { readonly end: Date; readonly start: Date },
): readonly AppliedShift[] {
  const inPeriod = (event: SchedulerUiEvent): boolean =>
    !period || (event.start >= period.start && event.start < period.end);
  const changeById = new Map(changes.filter((change) => inPeriod(change.current)).map((change) => [change.current.id, change]));
  const shifts: AppliedShift[] = [];
  for (const event of proposal.events) {
    const change = changeById.get(event.id);
    const kept = change !== undefined && !options.dropped?.has(event.id) && !options.withheld?.has(event.id);
    const shift = change ? options.proposalShift?.(change.current) : undefined;
    if ((shift === "added" && !kept) || (shift === "removed" && kept)) {
      continue;
    }
    const now = change ? change.current : event;
    if (!inPeriod(shift === "removed" ? now : event)) {
      continue;
    }
    shifts.push({ event, now, shown: change && kept ? change.proposed : now, ...(shift ? { shift } : {}) });
  }
  return shifts;
}

/**
 * Whether a shift is required work. A removed shift whose change is
 * dropped is the shift it is today: the extension's kind of it was the
 * removal's, so only on call leaves it out.
 */
function requiredWork(applied: AppliedShift, event: SchedulerUiEvent, kindOf?: OpenShiftKindOf): boolean {
  return applied.shift === "removed" ? event.onCall !== true : event.onCall !== true && !isOwnKind(event, kindOf);
}

export interface ProposalPreview {
  /** Placed items in the proposed state, then the ghosts of moved items. */
  readonly scheduled: readonly SchedulerUiEvent[];
  /** Items still uncovered in the proposed state. */
  readonly unscheduled: readonly SchedulerUiEvent[];
}

/**
 * The board as it would be after Apply (F31): every kept change shows
 * at its proposed place marked "proposed", a moved or unassigned item
 * also leaves a "ghost" at its current place, and a dropped or withheld
 * change shows the current item unchanged. A shift the proposal adds
 * (BoardExtension.proposalShift) shows only while its change is kept, so
 * a dropped one is neither placed nor unscheduled. Pure, so hosts and
 * tests can read it.
 */
export function previewProposal(
  current: readonly SchedulerUiEvent[],
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions = {},
): ProposalPreview {
  const active = new Map<string, ProposalChange>();
  const notAdded = new Set<string>();
  for (const change of changes) {
    const id = change.current.id;
    if (options.dropped?.has(id) || options.withheld?.has(id)) {
      if (options.proposalShift?.(change.current) === "added") {
        notAdded.add(id);
      }
      continue;
    }
    active.set(id, change);
  }
  const scheduled: SchedulerUiEvent[] = [];
  const unscheduled: SchedulerUiEvent[] = [];
  const ghosts: SchedulerUiEvent[] = [];
  for (const event of current) {
    if (notAdded.has(event.id)) {
      continue;
    }
    const change = active.get(event.id);
    const shown: SchedulerUiEvent = change
      ? { ...change.proposed, review: "proposed" }
      : event;
    if (shown.status === "needsCover") {
      unscheduled.push(shown);
    } else {
      scheduled.push(shown);
    }
    if (
      change &&
      (change.kind === "move" || change.kind === "unassign") &&
      event.status !== "needsCover"
    ) {
      ghosts.push({ ...event, id: ghostIdOf(event.id), review: "ghost" });
    }
  }
  return { scheduled: scheduled.concat(ghosts), unscheduled };
}

/**
 * An open shift that is required work. An open on-call shift is not
 * (domain model 6.6, F24 Repair mode): it weighs as a Should rule, and
 * the solver's analysis leaves it out of its open shifts too. Nor is an
 * open shift of an extension's own kind (`kindOf`, BoardExtension.openShift).
 */
export function isOpenRequired(event: SchedulerUiEvent, kindOf?: OpenShiftKindOf): boolean {
  return event.status === "needsCover" && event.onCall !== true && kindOf?.(event) === undefined;
}

/** An on-call shift left open: backup cover, drawn neutral, not as needing cover. */
export function isOpenOnCall(event: SchedulerUiEvent): boolean {
  return event.status === "needsCover" && event.onCall === true;
}

/**
 * A shift of an extension's own kind (BoardExtension.openShift). Like an
 * open on-call shift it is not required work: the board neither counts it
 * as needing cover nor names it so.
 */
export interface OpenShiftKind {
  /**
   * One class word: the board gives the open shift its kind's classes in
   * place of the needs-cover ones ("chrona-sched__bar--{kind}-open",
   * "chrona-sched__chip--{kind}-open", "chrona-sched__lane-bar--{kind}-open",
   * "chrona-sched__unscheduled-item--{kind}", "chrona-sched__open-note--{kind}",
   * "chrona-sched__agenda-{kind}"), and the extension styles them.
   */
  readonly kind: string;
  /** Its words: in the legend, the agenda, the open shifts and the shift's accessible name. */
  readonly label: string;
}

/** An extension's kind of a shift (BoardExtension.openShift). */
export type OpenShiftKindOf = (event: SchedulerUiEvent) => OpenShiftKind | undefined;

/** A shift of an extension's own kind, open or not: not required work. */
function isOwnKind(event: SchedulerUiEvent, kindOf?: OpenShiftKindOf): boolean {
  return kindOf !== undefined && event.onCall !== true && kindOf(event) !== undefined;
}

/** The extension's kind of an open shift that is not on call; undefined for any other shift. */
export function openKindOf(event: SchedulerUiEvent, kindOf?: OpenShiftKindOf): OpenShiftKind | undefined {
  return kindOf && event.status === "needsCover" && event.onCall !== true ? kindOf(event) : undefined;
}

/**
 * The order of shifts that start together: a shift that needs cover first,
 * then another open one, then a covered one; then by title.
 */
export function compareSameStart(first: SchedulerUiEvent, second: SchedulerUiEvent, kindOf?: OpenShiftKindOf): number {
  const rank = (event: SchedulerUiEvent): number =>
    isOpenRequired(event, kindOf) ? 0 : event.status === "needsCover" ? 1 : 2;
  return rank(first) - rank(second) || first.title.localeCompare(second.title);
}

/** What an open shift's accessible name adds: on call, its kind's words or needs cover; nothing for a covered shift. */
export function openShiftNote(
  event: SchedulerUiEvent,
  strings: { readonly legendNeedsCover: string; readonly legendOnCall: string },
  kindOf?: OpenShiftKindOf,
): string | undefined {
  return isOpenOnCall(event)
    ? strings.legendOnCall
    : (openKindOf(event, kindOf)?.label ?? (isOpenRequired(event) ? strings.legendNeedsCover : undefined));
}

/** The open look of a shift's chip or bar: needing cover, an open on-call shift, an extension's kind, or none. */
export function openShiftClass(event: SchedulerUiEvent, kind: "bar" | "chip", kindOf?: OpenShiftKindOf): string {
  const own = openKindOf(event, kindOf);
  return isOpenOnCall(event)
    ? `chrona-sched__${kind}--on-call-open`
    : own
      ? `chrona-sched__${kind}--${own.kind}-open`
      : event.status === "needsCover"
        ? `chrona-sched__${kind}--needs-cover`
        : "";
}

/**
 * The required shifts left open if the planner applies the proposal as
 * it stands now (F40 Three-level score): a kept change counts as
 * proposed, a dropped or withheld one as it is today, so the list
 * follows Drop and Keep. Only the shifts on the roster Apply would
 * leave (appliedShifts), and with a period those that start in it.
 * Earliest first.
 */
export function openShiftsAfter(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions = {},
  period?: { readonly end: Date; readonly start: Date },
): readonly SchedulerUiEvent[] {
  return shiftsAfter(
    proposal,
    changes,
    options,
    (applied) => applied.shown.status === "needsCover" && requiredWork(applied, applied.shown, options.openKind),
    period,
  );
}

/** The on-call shifts left open if the planner applies the proposal as it stands now; not counted as open. */
export function openOnCallAfter(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions = {},
  period?: { readonly end: Date; readonly start: Date },
): readonly SchedulerUiEvent[] {
  return shiftsAfter(proposal, changes, options, (applied) => isOpenOnCall(applied.shown), period);
}

function shiftsAfter(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions,
  wanted: (applied: AppliedShift) => boolean,
  period?: { readonly end: Date; readonly start: Date },
): readonly SchedulerUiEvent[] {
  return appliedShifts(proposal, changes, options, period)
    .filter(wanted)
    .map((applied) => applied.shown)
    .sort((first, second) => first.start.getTime() - second.start.getTime());
}

/** How many shifts openShiftsAfter leaves open. */
export function openShiftCount(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions = {},
): number {
  return openShiftsAfter(proposal, changes, options).length;
}

/**
 * What the review says about Must rules (F40 Three-level score). The
 * solver checked the whole proposal, so once a change is dropped or
 * withheld it says nothing rather than something it cannot vouch for.
 */
export function proposalMustRules(
  proposal: ScheduleProposal,
  options: ProposalPreviewOptions = {},
): "broken" | "kept" | undefined {
  if (proposal.feasible === undefined) {
    return undefined;
  }
  if ((options.dropped?.size ?? 0) > 0 || (options.withheld?.size ?? 0) > 0) {
    return undefined;
  }
  return proposal.feasible ? "kept" : "broken";
}

/** The Must report's rows, top to bottom (design DR2 call 6). */
export type MustRow =
  | "averageHours"
  | "daysInARow"
  | "daysOff"
  | "maximumHours"
  | "nights"
  | "onLeaveOrUnavailable"
  | "other"
  | "restBetweenShifts"
  | "site"
  | "skills"
  | "weeklyRest"
  | keyof ExtensionMustRows;

/**
 * The rows in order. The site row (F63 Person sites) and the agreement
 * rows (R2.18 Decision 6) show only when a roster breaks them or, for
 * the agreement rows, when the roster's agreements have that rule
 * (OPTIONAL_MUST_ROWS): a board with neither never shows them.
 */
export const MUST_ROWS: readonly MustRow[] = [
  "restBetweenShifts",
  "daysInARow",
  "maximumHours",
  "daysOff",
  "weeklyRest",
  "averageHours",
  "nights",
  "skills",
  "site",
  "onLeaveOrUnavailable",
  "other",
];

/** The rows hidden while nothing breaks them, unless the roster's rules name them. */
export const OPTIONAL_MUST_ROWS: ReadonlySet<MustRow> = new Set<MustRow>([
  "averageHours",
  "daysOff",
  "maximumHours",
  "nights",
  "site",
  "weeklyRest",
]);

/** The board's rows with a package's own (ruleRegistry.ts), each after the row it names. */
export function mustRows(): readonly MustRow[] {
  const own = boardRules().mustRows ?? [];
  return MUST_ROWS.flatMap((row) => [row, ...own.filter((entry) => entry.after === row).map((entry) => entry.row as MustRow)]);
}

/** Whether a row hides while nothing breaks it, unless the roster's rules name it. */
export function isOptionalMustRow(row: MustRow): boolean {
  return OPTIONAL_MUST_ROWS.has(row) || extensionMustRow(row)?.optional === true;
}

/** The row a Must rule's matches count in: the named rows, else "Other Must rules". */
export function mustRowOf(rule: MustRuleName): MustRow {
  return rule === "overlap" || rule === "unlisted" ? "other" : rule;
}

/** A row's count in one roster's counts. */
export function mustRowCount(counts: MustBreachCounts, row: MustRow): number {
  if (row === "other") {
    const { other } = counts;
    return other.overlap + other.unlisted;
  }
  if (row === "nights") {
    return counts.nights ?? 0;
  }
  if (extensionMustRow(row)) {
    return extensionRowCount(counts, row);
  }
  return counts[row as Exclude<MustRow, "nights" | "other" | keyof ExtensionMustRows>];
}

/**
 * The Must tile and its breakdown (design Pass 1 calls 2 and 6, A11,
 * DR2-Q1, RR3-D1): the counts for the roster as it stands and as Apply
 * would leave it, with the rule matches behind them. Right after an
 * Optimize they are the solver's; once the planner drops or holds back
 * a change, the board's own count of the roster as it would be applied
 * replaces the proposed side, at once and with no call.
 */
export interface MustReport {
  /** The run was too large to explain: counts only, no matches to open. */
  readonly countsOnly: boolean;
  /** The roster as it stands; absent when the run was not analysed. */
  readonly now?: MustBreachCounts;
  readonly nowMatches?: readonly ScheduleRuleMatch[];
  /** The roster as Apply would leave it; absent = not counted. */
  readonly proposed?: MustBreachCounts;
  readonly proposedMatches?: readonly ScheduleRuleMatch[];
  /** "board": counted on the board after a hold-back. */
  readonly source: "board" | "solver";
  /**
   * The solver calls the proposal broken, yet the counts name no broken rule: a counting gap. The review then says
   * broken and that the rule is not listed, never 0 or kept (AGENTS.md 0.1). Read from the counts before an approved
   * match leaves them. Absent once a change is dropped or held back: the solver's verdict no longer stands.
   */
  readonly uncounted?: true;
}

/**
 * The review's Must word: from the counts when there are counts, else the solver's verdict. Counts that total 0 under
 * a broken verdict (MustReport.uncounted) say broken.
 */
export function reviewMustWord(report: MustReport | undefined, solver: "broken" | "kept" | undefined): "broken" | "kept" | undefined {
  if (!report?.proposed) {
    return solver;
  }
  return report.uncounted || mustBreachTotal(report.proposed) > 0 ? "broken" : "kept";
}

/**
 * Logs the cause of MustReport.uncounted once per proposal (AGENTS.md 0.1), with the run when the board has it.
 * `logged` holds the runs already logged; the caller keeps it for the board's life.
 */
export function logUncountedMustBreak(
  proposal: ScheduleProposal,
  report: MustReport | undefined,
  logged: Set<string>,
  log: (line: string) => void = (line) => console.error(line),
): void {
  if (!report?.uncounted || logged.has(proposal.runId)) {
    return;
  }
  logged.add(proposal.runId);
  log(
    `[chrona] Auto Schedule${proposal.runId ? ` run ${proposal.runId}` : ""}: the solver scored the proposal infeasible, but the Must counts (${report.source}) total 0. A broken Must rule is not counted; the review shows Must rules as broken.`,
  );
}

/**
 * What Apply leaves in the period the run solved, as the review counts
 * it, handed to the host with the changes so it can keep the period's
 * outcome. The Must counts, the preferences and the unchecked people
 * are there when an extension counts them.
 */
export interface AppliedOutcome {
  /** An extension's own counts for the period as Apply leaves it, by name. Absent = none. */
  readonly figures?: Readonly<Record<string, number>>;
  readonly mustBreaches?: MustBreachCounts;
  /** The shifts Apply leaves open in the period. */
  readonly openShifts: number;
  readonly preferences?: { readonly met: number; readonly total: number };
  /** The people whose rules the period leaves unchecked. */
  readonly unchecked?: number;
  /** The period the run solved, in board dates. */
  readonly window: { readonly end: Date; readonly start: Date };
}

/**
 * A count with its approved matches left out (ReviewExtension.approved): each approved Must match takes one off its row.
 * Counts with no matches to read (a run too large to explain) stay as they are.
 */
export function withoutApproved(
  counts: MustBreachCounts,
  matches: readonly ScheduleRuleMatch[],
  approved: (match: ScheduleRuleMatch) => boolean,
): { readonly matches: readonly ScheduleRuleMatch[]; readonly mustBreaches: MustBreachCounts } {
  let left = counts;
  const kept: ScheduleRuleMatch[] = [];
  for (const match of matches) {
    if (!isMustRule(match.rule) || !approved(match)) {
      kept.push(match);
      continue;
    }
    if (match.rule === "overlap") {
      left = { ...left, other: { ...left.other, [match.rule]: Math.max(0, left.other[match.rule] - 1) } };
      continue;
    }
    const value = (left as unknown as Readonly<Record<string, number | undefined>>)[match.rule];
    if (typeof value === "number") {
      left = { ...left, [match.rule]: Math.max(0, value - 1) };
    }
  }
  return { matches: kept, mustBreaches: left };
}

/** The report with the approved matches left out of both rosters' counts and matches; unchanged without approved. */
export function proposalMustReport(
  proposal: ScheduleProposal,
  options: ProposalPreviewOptions = {},
  recount?: () => { readonly matches: readonly ScheduleRuleMatch[]; readonly mustBreaches: MustBreachCounts },
  recountNow?: () => { readonly matches: readonly ScheduleRuleMatch[]; readonly mustBreaches: MustBreachCounts },
  approved?: (match: ScheduleRuleMatch) => boolean,
): MustReport {
  const counted = countedMustReport(proposal, options, recount, recountNow);
  // The Must guard: read before an approved match leaves the counts, so an approved break is not taken for a gap.
  const report: MustReport =
    proposalMustRules(proposal, options) === "broken" && counted.proposed && mustBreachTotal(counted.proposed) === 0
      ? { ...counted, uncounted: true }
      : counted;
  if (!approved) {
    return report;
  }
  const now = report.now && report.nowMatches ? withoutApproved(report.now, report.nowMatches, approved) : undefined;
  const proposed = report.proposed && report.proposedMatches ? withoutApproved(report.proposed, report.proposedMatches, approved) : undefined;
  return {
    ...report,
    ...(now ? { now: now.mustBreaches, nowMatches: now.matches } : {}),
    ...(proposed ? { proposed: proposed.mustBreaches, proposedMatches: proposed.matches } : {}),
  };
}

function countedMustReport(
  proposal: ScheduleProposal,
  options: ProposalPreviewOptions,
  recount?: () => { readonly matches: readonly ScheduleRuleMatch[]; readonly mustBreaches: MustBreachCounts },
  recountNow?: () => { readonly matches: readonly ScheduleRuleMatch[]; readonly mustBreaches: MustBreachCounts },
): MustReport {
  const { analysis } = proposal;
  // A stopped run's roster comes without the solver's checks (F41 Stop and review): the board counts
  // both rosters itself, so the tile reads as after any run.
  if (!analysis && recount && recountNow) {
    const board = recount();
    const today = recountNow();
    return {
      countsOnly: false,
      now: today.mustBreaches,
      nowMatches: today.matches,
      proposed: board.mustBreaches,
      proposedMatches: board.matches,
      source: "board",
    };
  }
  const countsOnly = analysis?.countsOnly === true;
  const now = analysis?.current.mustBreaches;
  const nowMatches = countsOnly ? undefined : analysis?.current.matches;
  const heldBack = (options.dropped?.size ?? 0) > 0 || (options.withheld?.size ?? 0) > 0;
  if (!heldBack) {
    return {
      countsOnly,
      ...(now ? { now } : {}),
      ...(nowMatches ? { nowMatches } : {}),
      ...(analysis ? { proposed: analysis.proposed.mustBreaches } : {}),
      ...(!countsOnly && analysis?.proposed.matches ? { proposedMatches: analysis.proposed.matches } : {}),
      source: "solver",
    };
  }
  const board = recount?.();
  return {
    countsOnly,
    ...(now ? { now } : {}),
    ...(nowMatches ? { nowMatches } : {}),
    ...(board ? { proposed: board.mustBreaches } : {}),
    ...(board && !countsOnly ? { proposedMatches: board.matches } : {}),
    source: "board",
  };
}

/**
 * The matches a breakdown row opens to: what Apply would leave broken,
 * or, when the proposal leaves the row clean, what it fixes. Undefined
 * when the row has nothing to open (zero, counts only, or no matches).
 */
export function mustRowMatches(
  report: MustReport,
  row: MustRow,
): { readonly matches: readonly ScheduleRuleMatch[]; readonly roster: "now" | "proposed" } | undefined {
  if (report.countsOnly) {
    return undefined;
  }
  const pick = (
    counts: MustBreachCounts | undefined,
    matches: readonly ScheduleRuleMatch[] | undefined,
    roster: "now" | "proposed",
  ) => {
    if (!counts || mustRowCount(counts, row) === 0 || !matches) {
      return undefined;
    }
    const own = matches.filter((match) => isMustRule(match.rule) && mustRowOf(match.rule) === row);
    return own.length > 0 ? { matches: own, roster } : undefined;
  };
  const proposed = report.proposed;
  if (proposed && mustRowCount(proposed, row) > 0) {
    return pick(proposed, report.proposedMatches, "proposed");
  }
  return pick(report.now, report.nowMatches, "now");
}

/** The proposal's figures against today's roster (F31 rework scorecard). */
export interface ProposalScore {
  /** Shifts with a person today, of `total`. */
  readonly filledNow: number;
  /** Shifts with a person if the planner applies now, of `total`. */
  readonly filledProposed: number;
  /** Changes Apply would write: the proposal less drops and withheld changes. */
  readonly kept: number;
  /** Open shifts in the period the run left out because they are pinned. */
  readonly leftPinned: number;
  /** Open shifts in the period the run left out because they had ended. */
  readonly leftEnded: number;
  /** People whose shifts the kept changes touch. */
  readonly peopleAffected: number;
  /** Shifts in the period: the ones the solver answered for and the open ones it left out. */
  readonly total: number;
  /**
   * Shifts filled on today's roster, of its shifts, when the run takes shifts off the roster
   * (BoardExtension.proposalShift, F158): `filled` and `total` then count the roster Apply would
   * leave, and this the one there is now. Absent when the run removes no shift.
   */
  readonly today?: { readonly filled: number; readonly total: number };
}

/**
 * The scorecard's figures, as Apply would leave the roster: a kept
 * change counts as proposed, a dropped or withheld one as it is today.
 * Only shifts that start in the period count; the solver also sees
 * pinned context on either side of it.
 */
export function proposalScore(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions = {},
  period?: { readonly end: Date; readonly start: Date },
): ProposalScore {
  const inPeriod = (event: SchedulerUiEvent): boolean =>
    !period || (event.start >= period.start && event.start < period.end);
  const scopedChanges = changes.filter((change) => inPeriod(change.current));
  const kept = scopedChanges.filter(
    (change) =>
      !options.dropped?.has(change.current.id) && !options.withheld?.has(change.current.id),
  );
  const people = new Set<string>();
  for (const change of kept) {
    // A removed shift's person loses it; its proposed side names no one, as the shift is gone.
    const sides = options.proposalShift?.(change.current) === "removed" ? [change.current] : [change.current, change.proposed];
    for (const side of sides) {
      if (side.status !== "needsCover") {
        people.add(side.resourceId);
      }
    }
  }
  /*
   * The shifts on the roster Apply would leave (appliedShifts), required
   * work only: an on-call shift, or one of an extension's own kind, is
   * not filled or open work. Now, a dropped change counts as it is today
   * (the extension's kinds aside, as before) and an added shift is open.
   */
  let answered = 0;
  let openNow = 0;
  let openProposed = 0;
  for (const applied of appliedShifts(proposal, changes, options, period)) {
    const required = requiredWork(applied, applied.shift === "removed" ? applied.now : applied.event, options.openKind);
    if (required) {
      answered += 1;
    }
    if (applied.shift === "added" ? required : isOpenRequired(applied.now)) {
      openNow += 1;
    }
    if (applied.shown.status === "needsCover" && requiredWork(applied, applied.shown, options.openKind)) {
      openProposed += 1;
    }
  }
  // The open shifts the run left out stay open, so they count as unfilled.
  const leftEnded = proposal.leftOpen?.ended ?? 0;
  const leftPinned = proposal.leftOpen?.pinned ?? 0;
  const today = removesShifts(scopedChanges, options) ? todayFilled(proposal, changes, options, period) : undefined;
  return {
    filledNow: answered - openNow,
    filledProposed: answered - openProposed,
    kept: kept.length,
    leftEnded,
    leftPinned,
    peopleAffected: people.size,
    total: answered + leftEnded + leftPinned,
    ...(today ? { today: { filled: today.filled, total: today.total + leftEnded + leftPinned } } : {}),
  };
}

/**
 * Whether the run takes a shift off the roster (BoardExtension.proposalShift), ticked or not: the
 * figure stays while the planner ticks, so the scorecard never jumps under the keep boxes.
 */
function removesShifts(changes: readonly ProposalChange[], options: ProposalPreviewOptions): boolean {
  return changes.some((change) => options.proposalShift?.(change.current) === "removed");
}

/**
 * Shifts filled on today's roster (F158), required work only: every change as it is now, so a
 * shift the run adds is not there yet and one it removes still is.
 */
function todayFilled(
  proposal: ScheduleProposal,
  changes: readonly ProposalChange[],
  options: ProposalPreviewOptions,
  period?: { readonly end: Date; readonly start: Date },
): { readonly filled: number; readonly total: number } {
  const asNow: ProposalPreviewOptions = { ...options, dropped: new Set(changes.map((change) => change.current.id)) };
  let total = 0;
  let open = 0;
  for (const applied of appliedShifts(proposal, changes, asNow, period)) {
    if (requiredWork(applied, applied.shift === "removed" ? applied.now : applied.event, options.openKind)) {
      total += 1;
    }
    if (isOpenRequired(applied.now)) {
      open += 1;
    }
  }
  return { filled: total - open, total };
}

/**
 * The open shifts a solve of `window` leaves out of the solver's
 * problem, as problemFromSchedule does: ones that start in the window
 * and had ended at `now`, and pinned ones that had not. The review
 * says so, so "No changes proposed" never hides open work.
 */
export function openShiftsLeftOut(
  events: readonly SchedulerUiEvent[],
  window: TimeWindow,
  now: Date | undefined,
): OpenShiftsLeftOut {
  let ended = 0;
  let pinned = 0;
  for (const event of events) {
    if (event.status !== "needsCover" || event.start < window.start || event.start >= window.end) {
      continue;
    }
    if (now && event.end <= now) {
      ended += 1;
    } else if (isPinned(event)) {
      pinned += 1;
    }
  }
  return { ended, pinned };
}

/** The change list's line for one person in a long proposal. */
export interface ProposalPersonLine {
  readonly changes: number;
  /** The changed shifts' hours, on the site's clock (F20 Site time zone). */
  readonly minutes: number;
  readonly resourceId: string;
}

/**
 * A long proposal summarised per person (F31 rework: above 24 changes
 * the change list is one line per person, with their shifts and
 * hours). A change counts for the person it gives the shift to, or for
 * the person it takes the shift from when it leaves it open. Most
 * changes first, then by name.
 */
export function proposalPeople(
  changes: readonly ProposalChange[],
  nameOf: (resourceId: string) => string,
): readonly ProposalPersonLine[] {
  const byPerson = new Map<string, { changes: number; minutes: number }>();
  for (const change of changes) {
    const side = change.proposed.status === "needsCover" ? change.current : change.proposed;
    const line = byPerson.get(side.resourceId) ?? { changes: 0, minutes: 0 };
    line.changes += 1;
    line.minutes += clockMinutesBetween(side.start, side.end);
    byPerson.set(side.resourceId, line);
  }
  return [...byPerson.entries()]
    .map(([resourceId, line]) => ({ ...line, resourceId }))
    .sort(
      (a, b) => b.changes - a.changes || nameOf(a.resourceId).localeCompare(nameOf(b.resourceId)),
    );
}

/** A kept change that puts its person on two shifts at once. */
export interface ProposalDoubleBooking {
  /** "block": Apply leaves the change out; "warn": a note only. */
  readonly kind: "block" | "warn";
  /** The shift that stays where it is today. */
  readonly with: SchedulerUiEvent;
}

export interface ProposalDoubleBookingOptions {
  readonly dropped?: ReadonlySet<string>;
  /** Changes the host found out of date; their shifts stay too. */
  readonly outOfDate?: ReadonlySet<string>;
  /** The maker's overlap setting. */
  readonly policy: RulePolicy;
}

/**
 * The solver checked its plan as a whole (F31 rework), so a clean
 * plan has no double booking. A dropped or out-of-date change leaves
 * its shift where it is today, and a kept change that now puts the
 * same person on two shifts at once is a double booking, at the
 * maker's overlap setting: "block" leaves that change out too, so its
 * own shift stays and the check runs again; "warn" only notes it;
 * "off" says nothing. By the kept change's current event id.
 */
export function proposalDoubleBookings(
  changes: readonly ProposalChange[],
  options: ProposalDoubleBookingOptions,
): ReadonlyMap<string, ProposalDoubleBooking> {
  const found = new Map<string, ProposalDoubleBooking>();
  if (options.policy === "off") {
    return found;
  }
  const stays = new Set<string>([
    ...(options.dropped ?? []),
    ...(options.outOfDate ?? []),
  ]);
  const kind = options.policy;
  let grew = true;
  while (grew) {
    grew = false;
    const staying = changes.filter(
      (change) =>
        stays.has(change.current.id) && change.current.status !== "needsCover",
    );
    for (const change of changes) {
      const id = change.current.id;
      const target = change.proposed;
      if (stays.has(id) || found.has(id) || target.status === "needsCover") {
        continue;
      }
      const clash = staying.find(
        (other) =>
          other.current.id !== id &&
          other.current.resourceId === target.resourceId &&
          other.current.start < target.end &&
          other.current.end > target.start,
      );
      if (clash) {
        found.set(id, { kind, with: clash.current });
        if (kind === "block") {
          stays.add(id);
          grew = true;
        }
      }
    }
  }
  return found;
}

/** What the surface shows while a solve runs: label, elapsed time, Cancel. */
export interface SolveProgress {
  readonly label: string;
  /** Cancel (F41): ends the run and keeps nothing. */
  readonly onCancel?: () => void;
  /** Stop and review (F41): ends the run, and the board reviews the best roster found so far. */
  readonly onStop?: () => void;
  /** Every label the run can show: the label keeps the widest one's room, so the buttons never move. */
  readonly phases?: readonly string[];
  readonly seconds: number;
  /** Stop and review was pressed and the run is ending. */
  readonly stopping?: boolean;
}
