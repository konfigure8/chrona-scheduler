import * as React from "react";

import {
  type ActionCall,
  type ApiFetch,
  type PlanCounts,
  type RunCount,
  type RunRefusal,
  type RunSession,
  countRun,
  isWorking,
  newOperationId,
  openSession,
  readConflictCount,
  readPlan,
  readStatus,
  startRun,
  stopRun,
} from "./boardRun";
import { readAutoSchedulePlan } from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import { type PlanMemory, rememberCount, rememberRefusal } from "./boardAllowance";
import { MAX_MISSES, POLL_MS, type RunView, daysTyped, ended, finished, limitMissing, overdue, picksUp, withSetupTravel, withStatus, working } from "./boardRunState";
import { timedOutRefusal, useBusyAction } from "./busyAction";

/*
 * One Auto Schedule run on the board, from the start dialog to the result (Chrona Data Wrangler, brief S13, part
 * S13.5). The hook owns every call: the count while the start dialog is open, the start, the board's own session, the
 * status it asks for while the run works, the stop and the plan's counts. What it holds outlives a new mount of the
 * React tree (the control keeps it, BoardKept.run), so a run sent to the background is still followed, and a start
 * that was under way is asked again with the same id, which starts no second run.
 *
 * Nothing is retried without end: a status call with no answer is asked again at most MAX_MISSES times in a row, and
 * the board stops following a run that outlives the longest a run may take plus a margin; each says so. The cause of
 * every failure is logged as it came.
 */

/** The start dialog while it is open. */
export interface StartState {
  /** The planner's id for the counts of this dialog. */
  readonly operationId: string;
  /** What the days field shows; empty until a count or a refusal has said the days it was asked for, or the planner types them. */
  readonly daysText: string;
  /** The most days a run plans, once the server has said it. */
  readonly mostDays?: number;
  /** The days the count below was asked for; undefined for the setting's. */
  readonly asked?: number;
  readonly count: { readonly kind: "loading" } | { readonly kind: "ready"; readonly count: RunCount } | { readonly kind: "refused"; readonly refusal: RunRefusal };
  /**
   * For a count refused because Chrona isn't connected: whether the user may connect it, as chr_ChronaAutoSchedulePlan
   * answers (asked then, and only then). Undefined when that read failed: the dialog then offers Try again.
   */
  readonly canConnect?: boolean;
}

/** What the control keeps of a run while the form is open. */
export interface KeptRun {
  view?: RunView;
  /** The board's own session for the run. */
  session?: RunSession;
  /** When the board began to follow the run, on its own clock. */
  followedSince?: number;
  /** Whether the progress dialog is open; closed, the board shows its indicator. */
  open: boolean;
  /** A run the board's read found for this scheduler and this board does not follow yet (BoardRun.found). */
  found?: string;
  /** The runs whose proposal the planner discarded on this board: a read that finds one again does not offer it (boardRunState.ts, picksUp). */
  discarded?: string[];
  /** What this session's counts and refusals said of the Auto Schedule plan: the line over the board shows it (boardAllowance.ts). */
  plan?: PlanMemory;
}

/**
 * The progress dialog's clock: the time of its last tick, and a way to hear each tick (`hear` answers how to stop
 * hearing). It ticks each second while a run works with its dialog open. It is no state of the board: a tick draws the
 * dialog that hears it and nothing else, so the board under the dialog is not drawn again every second (measured
 * 2026-12-07, boardRunWaitIdle.solve.spec.ts).
 */
export interface RunClock {
  readonly read: () => number;
  readonly hear: (heard: () => void) => () => void;
}

export interface BoardRun {
  readonly start: StartState | undefined;
  readonly view: RunView | undefined;
  readonly progressOpen: boolean;
  /** The progress dialog's clock, ticking each second while a run works with its dialog open. */
  readonly clock: RunClock;
  readonly openStart: () => void;
  readonly closeStart: () => void;
  readonly setDays: (text: string) => void;
  readonly countAgain: () => void;
  /** Starts the run the start dialog counted. */
  readonly go: () => void;
  readonly openProgress: () => void;
  /** Closes the progress dialog; a run goes on and the board shows its indicator. A refused start leaves nothing behind. */
  readonly closeProgress: () => void;
  readonly stop: () => void;
  /** Asks again what failed: the start with the same id, or the run's status and plan. */
  readonly again: () => void;
  /** Follows a run that is already going for this scheduler. */
  readonly follow: (runId: string) => void;
  /** Forgets the run: its plan was saved, so nothing of it is left to show. */
  readonly dismiss: () => void;
  /**
   * The id of a run the board's read answered as the scheduler's latest, not saved, while this board follows none: the
   * board shows the run's indicator, and asks Chrona nothing until the planner opens it (`follow`). Dataverse does not
   * hold whether the run still works or has ended; the progress dialog asks when it opens.
   */
  readonly found: string | undefined;
  /** Takes the scheduler's latest run from a read: kept only while the board follows no run of its own. */
  readonly pickUp: (runId: string) => void;
  /** The planner discarded this run's proposal: the run leaves the board, and a later read that finds it does not bring it back. */
  readonly discarded: (runId: string) => void;
  /** The waits of the run, each through the board's busy helper (busyAction.ts): the count, the start and Stop. */
  readonly waiting: { readonly count: boolean; readonly start: boolean; readonly stop: boolean };
  /** What this session's answers said of the Auto Schedule plan; nothing is asked of Chrona for it. */
  readonly plan: PlanMemory;
  /** Closes the line over the board for the session (its key, boardAllowance.ts lineKey). */
  readonly dismissPlanLine: (key: string) => void;
}

const COUNT_WAIT_MS = 400;

/** A call that threw: said as no answer, with Try again where it shows. */
const noAnswer = (problem: unknown): RunRefusal => ({ adapter: false, code: "network", message: String(problem), parameters: {}, status: 0 });

const browserFetch: ApiFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

/**
 * A plan below 0hard with how many times it breaks a hard rule, from the run's score analysis (one call), for the
 * result card's Breaks a rule row. An analysis that can't be read says so on the row ("unread"), and is logged.
 */
async function withConflictCount(api: ApiFetch, session: RunSession, runId: string, plan: PlanCounts | undefined): Promise<PlanCounts | undefined> {
  if (!plan?.breaksRules) {
    return plan;
  }
  const counted = await readConflictCount(api, session, runId);
  if (!counted.ok) {
    console.error(`Chrona Scheduler board: the score analysis of the run ${runId} can't be read; its rules broken aren't counted.`, counted.failure);
  }
  return { ...plan, conflicts: counted.ok ? counted.value : "unread" };
}

export function useBoardRun(args: {
  readonly call: ActionCall;
  readonly recordId: string | undefined;
  readonly kept: KeptRun;
  readonly api?: ApiFetch;
  /** Whether the active setup plans travel, as the board's read answered it: a run of it works out travel times from the start. */
  readonly travel?: boolean;
}): BoardRun {
  const { call, kept, recordId } = args;
  const setupTravel = args.travel === true;
  const api = args.api ?? browserFetch;
  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );

  const [start, setStart] = React.useState<StartState | undefined>();
  const [view, setViewState] = React.useState<RunView | undefined>(kept.view);
  const [progressOpen, setProgressOpenState] = React.useState(kept.open);
  const [found, setFoundState] = React.useState<string | undefined>(kept.found);
  const [plan, setPlanState] = React.useState<PlanMemory>(kept.plan ?? {});
  const setPlan = React.useCallback(
    (next: (held: PlanMemory) => PlanMemory): void => {
      const value = next(kept.plan ?? {});
      kept.plan = value;
      setPlanState(value);
    },
    [kept],
  );
  const setFound = React.useCallback(
    (runId: string | undefined): void => {
      kept.found = runId;
      setFoundState(runId);
    },
    [kept],
  );
  /** Asks again what an effect below asks: a new number runs the effect once more. */
  const [attempt, setAttempt] = React.useState(0);
  const ticks = React.useRef<{ now: number; readonly heard: Set<() => void> }>();
  ticks.current ??= { heard: new Set(), now: Date.now() };
  const clock = React.useMemo<RunClock>(
    () => ({
      hear: (heard) => {
        ticks.current?.heard.add(heard);
        return () => void ticks.current?.heard.delete(heard);
      },
      read: () => ticks.current?.now ?? Date.now(),
    }),
    [],
  );

  const setView = React.useCallback(
    (next: RunView | undefined): void => {
      kept.view = next;
      setViewState(next);
    },
    [kept],
  );
  const setProgressOpen = React.useCallback(
    (open: boolean): void => {
      kept.open = open;
      setProgressOpenState(open);
    },
    [kept],
  );
  // What an answer that arrives later sees: the render's latest values.
  const latest = React.useRef({ start, view });
  latest.current = { start, view };

  // Every wait of the run through the board's busy helper: one at a time, each with its timeout. The count keeps the
  // latest (other days typed ask again); the start and Stop ignore a second click while one waits.
  const countBusy = useBusyAction({ label: "count" as const, latest: true });
  const startBusy = useBusyAction({ label: "start" as const });
  const stopBusy = useBusyAction({ label: "stop" as const });
  const runCount = countBusy.run;
  const runStartCall = startBusy.run;
  const runStopCall = stopBusy.run;

  // ---------------------------------------------------------------- the start dialog's count
  /** Each count takes a number; an answer whose number is no longer the latest is dropped. */
  const countTicket = React.useRef(0);
  const count = React.useCallback(
    (operationId: string, days: number | undefined): void => {
      if (!recordId) {
        return;
      }
      const mine = (countTicket.current += 1);
      // A count refused because Chrona isn't connected asks the plan's read whether the user may connect it: the
      // dialog then says who connects (brief S18, the states table). The same wait, the same timeout.
      runCount(async () => {
        const counted = await countRun(call, recordId, operationId, days);
        if (counted.ok || counted.refusal.code !== "prerequisite_missing" || counted.refusal.parameters.connection !== "false") {
          return { counted };
        }
        const read = await readAutoSchedulePlan(call, recordId);
        if (!read.ok) {
          console.error("Chrona Scheduler board: whether the user may connect Chrona wasn't read.", read.fault);
        }
        return { canConnect: read.ok ? read.value.canConnect : undefined, counted };
      })
        .then((outcome) => {
          if (!mounted.current || countTicket.current !== mine || !latest.current.start || outcome.kind === "ignored" || outcome.kind === "replaced") {
            return null;
          }
          if (outcome.kind !== "done") {
            const refusal: RunRefusal = outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : noAnswer(outcome.error);
            console.error("Chrona Scheduler board: the run's count gave no answer.", refusal);
            setStart({ ...latest.current.start, count: { kind: "refused", refusal } });
            return null;
          }
          const answer = outcome.value.counted;
          const held = latest.current.start;
          if (answer.ok) {
            setPlan((memory) => rememberCount(memory, answer.value.allowance));
            const typed = daysTyped(held.daysText, held.mostDays);
            setStart({
              ...held,
              asked: answer.value.days,
              count: { count: answer.value, kind: "ready" },
              // The field shows the days counted, unless the planner has typed other days meanwhile.
              daysText: typed === undefined || typed === days ? String(answer.value.days) : held.daysText,
              mostDays: answer.value.mostDays,
            });
            return null;
          }
          console.error("Chrona Scheduler board: the run's count was refused.", answer.refusal);
          setPlan((memory) => rememberRefusal(memory, answer.refusal, "count"));
          // A refusal that names the days asked and the most the window holds lets the planner pick fewer.
          const most = Number(answer.refusal.parameters.mostDays);
          const asked = Number(answer.refusal.parameters.days);
          const known = held.mostDays ?? (Number.isInteger(most) && most >= 1 ? most : undefined);
          const { canConnect } = outcome.value;
          setStart({
            ...held,
            ...(canConnect === undefined ? {} : { canConnect }),
            count: { kind: "refused", refusal: answer.refusal },
            ...(known === undefined ? {} : { mostDays: known }),
            // The days the refusal names are the days that were asked: the field shows them, and they are not counted again.
            ...(held.daysText === "" && Number.isInteger(asked) && asked >= 1 ? { asked, daysText: String(asked) } : {}),
          });
          return null;
        })
        .catch((problem: unknown) => console.error("Chrona Scheduler board: the run's count was not shown.", problem));
    },
    [call, recordId, runCount, setPlan],
  );

  const openStart = React.useCallback((): void => {
    let operationId: string;
    try {
      operationId = newOperationId();
    } catch (problem) {
      console.error("Chrona Scheduler board: no id for a run's start.", problem);
      setStart({ count: { kind: "refused", refusal: { adapter: false, code: "no_operation_id", message: String(problem), parameters: {}, status: 200 } }, daysText: "", operationId: "" });
      return;
    }
    setStart({ count: { kind: "loading" }, daysText: "", operationId });
    count(operationId, undefined);
  }, [count]);

  const closeStart = React.useCallback((): void => {
    countTicket.current += 1;
    setStart(undefined);
  }, []);

  // Other days typed: counted again once the planner has paused.
  const daysText = start?.daysText;
  const mostDays = start?.mostDays;
  React.useEffect(() => {
    const held = latest.current.start;
    // With no most yet (a count refused with no days), the days typed are counted too: the server checks them.
    if (!held || daysText === undefined) {
      return undefined;
    }
    const typed = daysTyped(daysText, mostDays);
    if (typed === undefined || typed === held.asked) {
      return undefined;
    }
    // The count on screen is of other days: it waits, and Run with it.
    countTicket.current += 1;
    setStart({ ...held, asked: typed, count: { kind: "loading" } });
    const timer = setTimeout(() => count(held.operationId, typed), COUNT_WAIT_MS);
    return () => clearTimeout(timer);
  }, [count, daysText, mostDays]);

  const setDays = React.useCallback((text: string): void => {
    const held = latest.current.start;
    if (held) {
      setStart({ ...held, daysText: text });
    }
  }, []);

  const countAgain = React.useCallback((): void => {
    const held = latest.current.start;
    if (!held || held.operationId === "") {
      openStart();
      return;
    }
    const typed = daysTyped(held.daysText, held.mostDays);
    const { canConnect: _asked, ...rest } = held;
    setStart({ ...rest, count: { kind: "loading" }, ...(typed === undefined ? {} : { asked: typed }) });
    count(held.operationId, typed);
  }, [count, openStart]);

  // ---------------------------------------------------------------- the run
  /** The start: one call through the busy helper, asked again only when the planner says so (or the tree was mounted anew while it ran). */
  const runStart = React.useCallback(
    (held: RunView): void => {
      if (!recordId || held.days === undefined) {
        return;
      }
      const days = held.days;
      runStartCall(() => startRun(call, recordId, held.operationId, days))
        .then((outcome) => {
          const now = latest.current.view;
          if (!mounted.current || outcome.kind === "ignored" || outcome.kind === "replaced" || !now || now.operationId !== held.operationId || now.phase !== "starting") {
            return null;
          }
          if (outcome.kind === "done" && outcome.value.ok) {
            setView({ ...now, phase: "scheduling", runId: outcome.value.value.runId, started: outcome.value.value });
            return null;
          }
          const refusal = outcome.kind === "done" ? (outcome.value.ok ? undefined : outcome.value.refusal) : outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : noAnswer(outcome.error);
          if (refusal) {
            console.error("Chrona Scheduler board: the run's start was refused or gave no answer.", refusal);
            // A start Chrona refused above the free resources, or for a payment, puts the line over the board.
            setPlan((memory) => rememberRefusal(memory, refusal, "start"));
            setView({ ...now, failure: { at: "start", refusal }, phase: "failed" });
          }
          return null;
        })
        .catch((problem: unknown) => console.error("Chrona Scheduler board: the run's start was not shown.", problem));
    },
    [call, recordId, runStartCall, setPlan, setView],
  );

  const go = React.useCallback((): void => {
    const held = latest.current.start;
    if (!held || held.count.kind !== "ready" || held.count.count.refused || held.mostDays === undefined) {
      return;
    }
    const typed = daysTyped(held.daysText, held.mostDays);
    if (typed === undefined || typed !== held.count.count.days) {
      return;
    }
    countTicket.current += 1;
    setStart(undefined);
    kept.session = undefined;
    kept.followedSince = undefined;
    // A new run is the latest one: the run the read found is no longer shown.
    setFound(undefined);
    // The start's own id: the same id asked again starts no second run.
    const starting: RunView = withSetupTravel({ days: typed, operationId: newOperationId(), phase: "starting" }, setupTravel);
    setView(starting);
    setProgressOpen(true);
    runStart(starting);
  }, [kept, runStart, setFound, setProgressOpen, setView, setupTravel]);

  // A new mount while a start was under way: it is asked again with the same id, which starts no second run.
  React.useEffect(() => {
    const held = latest.current.view;
    if (held?.phase === "starting") {
      runStart(held);
    }
    // Once, for what the control kept of the mount before.
  }, []);

  const phase = view?.phase;
  const runId = view?.runId;
  const following = phase === "scheduling" || phase === "stopping";
  // Following the run: the board's own session, then the status every POLL_MS until the run ends, is lost or is overdue.
  React.useEffect(() => {
    if (!following || !runId || !recordId) {
      return undefined;
    }
    let live = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let misses = 0;
    const alive = (): boolean => live && mounted.current;
    const fail = (why: "failed" | "dataInvalid" | "overdue" | "lost" | "noPlan" | "unreadable", cause: unknown): void => {
      console.error(`Chrona Scheduler board: the run ${runId} is no longer followed (${why}).`, cause);
      const held = latest.current.view;
      if (alive() && held) {
        const { stopFailed: _dropped, ...rest } = held;
        setView({ ...rest, failure: { at: "scheduling", why }, phase: "failed" });
      }
    };
    const finish = async (session: RunSession): Promise<void> => {
      const read = await readPlan(api, session, runId);
      if (!alive()) {
        return;
      }
      const held = latest.current.view;
      if (!read.ok || !held) {
        fail(read.ok ? "lost" : read.failure.kind === "unreadable" ? "noPlan" : "lost", read.ok ? "no run" : read.failure);
        return;
      }
      if (isWorking(read.value.status.status)) {
        // The status said ended and the read says working: asked again on the next turn.
        timer = setTimeout(() => void turn(), POLL_MS);
        return;
      }
      const plan = await withConflictCount(api, session, runId, read.value.plan);
      if (!alive()) {
        return;
      }
      setView(finished(latest.current.view ?? held, read.value.status, plan));
    };
    const turn = async (): Promise<void> => {
      if (!alive()) {
        return;
      }
      let session = kept.session;
      if (!session) {
        const opened = await openSession(call, recordId);
        if (!alive()) {
          return;
        }
        if (!opened.ok) {
          fail("lost", opened.refusal);
          return;
        }
        session = opened.value;
        kept.session = session;
        kept.followedSince ??= Date.now();
      }
      const status = await readStatus(api, session, runId);
      if (!alive()) {
        return;
      }
      if (!status.ok) {
        misses += 1;
        // An answer that is no status is said as that; a refusal of Chrona's (the session ended, the run is gone) is not
        // asked again; no answer is, a few times.
        if (status.failure.kind === "unreadable") {
          fail("unreadable", status.failure);
          return;
        }
        if (status.failure.kind !== "network" || misses >= MAX_MISSES) {
          fail("lost", status.failure);
          return;
        }
      } else if (limitMissing(status.value)) {
        // The bar measures the run's own limit: a started run whose status reports none is not drawn against another.
        fail("unreadable", "The run's status reports no time limit (spentLimit).");
        return;
      } else {
        misses = 0;
        const held = latest.current.view;
        if (held) {
          // The status read is what a failure said next shows (its failureCode): held as the latest at once.
          const next = withStatus(held, status.value);
          // The same status as the last read (a run in the queue, say): nothing is set, so nothing is drawn.
          if (next !== held) {
            latest.current = { ...latest.current, view: next };
            setView(next);
          }
        }
        const end = ended(status.value);
        if (end === "plan") {
          await finish(session);
          return;
        }
        if (end !== "working") {
          // The cause for the log: Chrona's code where the run failed for its travel times, and the server's sentence.
          fail(end, { failureCode: status.value.failureCode, failureMessage: status.value.failureMessage, failureParameters: status.value.failureParameters });
          return;
        }
      }
      // A run that works out travel times may take the session's fill budget before it solves (brief S17, answer 3).
      const travel = latest.current.view?.travel === true;
      if (travel && session.fillSeconds === undefined) {
        fail("unreadable", "The solve session answers no travel fill budget (travelFillSeconds) for a run that works out travel times.");
        return;
      }
      const fillSeconds = travel ? (session.fillSeconds ?? 0) : 0;
      if (overdue(kept.followedSince ?? Date.now(), Date.now(), session.limitSeconds, fillSeconds)) {
        fail("overdue", `The run was followed for longer than ${session.limitSeconds + fillSeconds} seconds and the margin.`);
        return;
      }
      timer = setTimeout(() => void turn(), POLL_MS);
    };
    void turn();
    return () => {
      live = false;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
    };
  }, [api, attempt, call, following, kept, recordId, runId, setView]);

  /**
   * Stop: one call through the busy helper (a second click while it waits runs nothing), on the board's own session,
   * opened first when the loop has not opened it yet. The loop goes on reading the status meanwhile: a run that has
   * ended by the stop's answer shows its end; one still working shows Stopping until it ends. A stop that failed or
   * gave no answer by its timeout says so, and the run is followed on.
   */
  const stop = React.useCallback((): void => {
    const held = latest.current.view;
    const id = held?.runId;
    if (!held || held.phase !== "scheduling" || id === undefined || !recordId) {
      return;
    }
    const stopFailed = (cause: unknown): void => {
      console.error(`Chrona Scheduler board: the run ${id} was not stopped.`, cause);
      const now = latest.current.view;
      if (mounted.current && now?.runId === id && now.phase === "stopping") {
        setView({ ...now, phase: "scheduling", stopFailed: true });
      }
    };
    runStopCall(async (_signal, lap) => {
      const { stopFailed: _dropped, ...rest } = held;
      setView({ ...rest, phase: "stopping" });
      let session = kept.session;
      if (!session) {
        const opened = await openSession(call, recordId);
        if (!opened.ok) {
          return { failure: opened.refusal as unknown, stopped: undefined };
        }
        session = opened.value;
        kept.session = session;
        kept.followedSince ??= Date.now();
        lap();
      }
      const stopped = await stopRun(api, session, id);
      return { failure: undefined, stopped: stopped.ok && stopped.value.plan ? { ...stopped, value: { ...stopped.value, plan: await withConflictCount(api, session, id, stopped.value.plan) } } : stopped };
    })
      .then((outcome) => {
        if (outcome.kind === "ignored" || outcome.kind === "replaced") {
          return null;
        }
        if (outcome.kind !== "done") {
          stopFailed(outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : outcome.error);
          return null;
        }
        const { stopped } = outcome.value;
        if (!stopped?.ok) {
          stopFailed(stopped ? stopped.failure : outcome.value.failure);
          return null;
        }
        const now = latest.current.view;
        if (!mounted.current || !now || now.runId !== id || isWorking(stopped.value.status.status)) {
          return null;
        }
        const end = ended(stopped.value.status);
        if (end === "plan") {
          setView(finished(now, stopped.value.status, stopped.value.plan));
        } else {
          console.error(`Chrona Scheduler board: the run ${id} ended without a plan when stopped.`, { failureCode: stopped.value.status.failureCode, failureMessage: stopped.value.status.failureMessage });
          const { stopFailed: _dropped, ...rest } = withStatus(now, stopped.value.status);
          setView({ ...rest, failure: { at: "scheduling", why: end === "dataInvalid" ? "dataInvalid" : "failed" }, phase: "failed" });
        }
        return null;
      })
      .catch((problem: unknown) => console.error("Chrona Scheduler board: the stop's answer was not shown.", problem));
  }, [api, call, kept, recordId, runStopCall, setView]);

  const again = React.useCallback((): void => {
    const held = latest.current.view;
    if (!held || held.phase !== "failed" || !held.failure) {
      return;
    }
    const { failure, ...rest } = held;
    if (failure.at === "start") {
      const starting: RunView = { ...rest, phase: "starting" };
      setView(starting);
      runStart(starting);
      return;
    }
    // The session is opened anew: the one the board held may be what ended.
    kept.session = undefined;
    kept.followedSince = undefined;
    setView({ ...rest, phase: "scheduling" });
    setAttempt((value) => value + 1);
  }, [kept, runStart, setView]);

  const follow = React.useCallback(
    (id: string): void => {
      countTicket.current += 1;
      setStart(undefined);
      kept.session = undefined;
      kept.followedSince = undefined;
      setFound(undefined);
      setView(withSetupTravel({ operationId: latest.current.view?.operationId ?? "", phase: "scheduling", runId: id }, setupTravel));
      setProgressOpen(true);
      setAttempt((value) => value + 1);
    },
    [kept, setFound, setProgressOpen, setView, setupTravel],
  );

  const dismiss = React.useCallback((): void => {
    setProgressOpen(false);
    setFound(undefined);
    setView(undefined);
  }, [setFound, setProgressOpen, setView]);

  const pickUp = React.useCallback(
    (runId: string): void => {
      // A run this board started or follows stands before one a read found.
      if (picksUp({ discarded: kept.discarded, following: latest.current.view !== undefined, found: kept.found }, runId)) {
        setFound(runId);
      }
    },
    [kept, setFound],
  );

  const discarded = React.useCallback(
    (runId: string): void => {
      kept.discarded = [...(kept.discarded ?? []).filter((one) => one !== runId), runId];
      if (kept.found === runId) {
        setFound(undefined);
      }
      if (latest.current.view?.runId === runId) {
        setProgressOpen(false);
        setView(undefined);
      }
    },
    [kept, setFound, setProgressOpen, setView],
  );

  // The dialog's clock: each second while a run works with its dialog open.
  const ticking = progressOpen && working(view);
  React.useEffect(() => {
    if (!ticking) {
      return undefined;
    }
    const tick = (): void => {
      const held = ticks.current;
      if (held) {
        held.now = Date.now();
        held.heard.forEach((heard) => heard());
      }
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [ticking]);

  const openProgress = React.useCallback((): void => setProgressOpen(true), [setProgressOpen]);
  const closeProgress = React.useCallback((): void => {
    setProgressOpen(false);
    // A start that was refused left no run behind: nothing stays on the board for it.
    const held = latest.current.view;
    if (held?.phase === "failed" && held.failure?.at === "start") {
      setView(undefined);
    }
  }, [setProgressOpen, setView]);

  const dismissPlanLine = React.useCallback((key: string): void => setPlan((memory) => ({ ...memory, dismissed: key })), [setPlan]);
  const waiting = React.useMemo(() => ({ count: countBusy.busy, start: startBusy.busy, stop: stopBusy.busy }), [countBusy.busy, startBusy.busy, stopBusy.busy]);
  return { again, closeProgress, closeStart, countAgain, discarded, dismiss, dismissPlanLine, follow, found: view ? undefined : found, go, clock, openProgress, openStart, pickUp, plan, progressOpen, setDays, start, stop, view, waiting };
}
