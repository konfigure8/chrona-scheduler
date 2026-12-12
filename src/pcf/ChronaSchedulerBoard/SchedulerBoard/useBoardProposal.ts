import * as React from "react";

import {
  type Prepared,
  type Proposal,
  type ProposalCounts,
  type RunPlanRead,
  applySave,
  countsOf,
  noAnswer,
  prepareRequest,
  prepareSave,
  proposalOf,
  readReceipt,
  readRunPlan,
} from "./boardProposal";
import { type PlanningMode, type ReadWork, readWorkOfWindow } from "./boardRead";
import { type ActionCall, type Asked, type RunRefusal, newOperationId } from "./boardRun";
import { RECEIPT_TRIES, RECEIPT_WAIT_MS, type SaveStage, type SaveView, mayHaveWritten, partFailed, partsOffered, savedInPart } from "./boardSaveState";
import { timedOutRefusal, useBusyAction } from "./busyAction";

/*
 * A run's plan under review on the board, and its Apply (Chrona Data Wrangler, brief S14, part S14.7, batch B3). The
 * hook owns every call: the plan's read and the work of the run's dates, then Apply: Prepare of the changes kept and,
 * when it answers prepared, the save (whole, or in parts when the planner chose that), and the receipt's read after a
 * call that gave no answer. What it holds outlives a new mount of the React tree (the control keeps it,
 * BoardKept.proposal).
 *
 * Matt 2026-11-19: "what we do show is the proposed changes on the board and they can be "Applied" which would save".
 * One click of Apply is Prepare then the save, with no dialog. Nothing else is saved, prepared again or saved again by
 * itself: each is the planner's click. Two things run on without one, and both are bounded: the parts of a save in
 * parts, one after the other while each call saves more than the one before; and the receipt's read after no answer,
 * RECEIPT_TRIES times. One click stands for three steps: "Drop {name} and apply the rest", after a part failed on a
 * record a retry can't save, drops that record's change, reads the plan again and applies the rest; a Prepare that does
 * not pass stops there and shows. A change shows as saved only when the server said so. The cause of every failure is
 * logged as it came.
 */

/** The proposal on the board. */
export interface ProposalState {
  readonly runId: string;
  /** `reading`: the plan and the work of its dates are read. `failed`: they could not be. `open`: under review. */
  readonly phase: "reading" | "failed" | "open";
  readonly refusal?: RunRefusal;
  readonly plan?: RunPlanRead;
  /** The work the board read for the run's dates, by the board's id: what `seen` sends. */
  readonly work?: ReadonlyMap<string, ReadWork>;
  /** The changes the planner dropped, by the board's id. */
  readonly dropped: ReadonlySet<string>;
}

/** What the control keeps of a proposal while the form is open. */
export interface KeptProposal {
  state?: ProposalState;
  save?: SaveView;
}

export interface BoardProposal {
  readonly state: ProposalState | undefined;
  /** The plan as changes of the records, once it is read. */
  readonly proposal: Proposal | undefined;
  readonly counts: ProposalCounts | undefined;
  readonly save: SaveView | undefined;
  /** Reads the run's plan and shows it on the board. */
  readonly open: (runId: string) => void;
  /** Reads the plan and the work again; the planner's drops stay. */
  readonly again: () => void;
  readonly discard: () => void;
  /**
   * Drops the changes among these work items; when every one of them is dropped already, keeps them again. A result of
   * an Apply that wrote nothing is cleared, as it no longer holds for the changes kept. Not while a call is in flight,
   * nor after records were or may have been written (the plan is read again first).
   */
  readonly toggle: (ids: readonly string[]) => void;
  /** Drops every change the board leaves out of a save, as `toggle` does. */
  readonly dropCant: () => void;
  /** Apply: Prepare of the changes kept, then the save when Prepare answers prepared. Also Apply again after a refusal. */
  readonly apply: () => void;
  /** Goes on with a save in parts from where its receipt stands. */
  readonly applyRest: () => void;
  /** After a part failed on a record a retry can't save: drops that record's change, reads the plan again and applies the rest. */
  readonly dropAndApplyRest: () => void;
  /** Saves again what a call with no answer, or a refused call, did not write: the same prepared change. */
  readonly saveAgain: () => void;
  /** Reads the save's receipt. */
  readonly checkResult: () => void;
  /** Clears the result and reads the plan again; the planner's drops stay. */
  readonly reviewAgain: () => void;
  /** The waits of the proposal, each through the board's busy helper (busyAction.ts): the plan's read (Review changes) and Apply. */
  readonly waiting: { readonly read: boolean; readonly apply: boolean };
}

const network = (problem: unknown): RunRefusal => ({ adapter: false, code: "network", message: String(problem), parameters: {}, status: 0 });

export function useBoardProposal(args: {
  readonly call: ActionCall;
  readonly recordId: string | undefined;
  readonly kept: KeptProposal;
  readonly mode: PlanningMode | undefined;
  /** The ids of the board's rows. */
  readonly rows: ReadonlySet<string>;
  /** Work records were written: the board reads again. `whole` when the save is done. */
  readonly onWritten: (whole: boolean) => void;
  /** The save is whole: the bar closes and the board confirms how many changes are applied (the server's count of the planner's changes, never of rows) and how many work items stay unassigned (the bar's count). */
  readonly onApplied: (count: number, unassigned: number) => void;
  /** The planner discarded the proposal of this run: the board no longer offers it, also after it reads again. */
  readonly onDiscarded: (runId: string) => void;
  /** Whether the active setup plans travel, as the board's read answered it: its plans carry their travel, others none. */
  readonly travel?: boolean;
}): BoardProposal {
  const { call, kept, mode, recordId, rows } = args;
  const travel = args.travel === true;
  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const [state, setStateOnly] = React.useState<ProposalState | undefined>(kept.state);
  const [save, setSaveOnly] = React.useState<SaveView | undefined>(kept.save);
  const setState = React.useCallback(
    (next: ProposalState | undefined): void => {
      kept.state = next;
      setStateOnly(next);
    },
    [kept],
  );
  const setSave = React.useCallback(
    (next: SaveView | undefined): void => {
      kept.save = next;
      setSaveOnly(next);
    },
    [kept],
  );
  // The two waits of the proposal through the board's busy helper: one at a time each, with its timeout.
  const readBusy = useBusyAction({ label: "read" as const });
  const applyBusy = useBusyAction({ label: "apply" as const });
  const runRead = readBusy.run;
  const runApplyCall = applyBusy.run;
  const applyWaiting = applyBusy.waiting;

  const whole = React.useMemo(
    () => (state?.phase === "open" && state.plan && state.work && mode !== undefined ? proposalOf(state.plan, state.work, mode, rows) : undefined),
    [mode, rows, state],
  );
  // After an Apply that stopped part way, the changes it saved are no proposal any more: the bar counts what is left,
  // and the board draws the saved work items as their records now hold them.
  const saved = React.useMemo(() => (whole && state ? savedInPart(whole.changes, state.dropped, save) : undefined), [save, state, whole]);
  const proposal = React.useMemo(() => (whole && saved && saved.size > 0 ? { ...whole, changes: whole.changes.filter((change) => !saved.has(change.id)) } : whole), [saved, whole]);
  const counts = React.useMemo(() => (proposal && state ? countsOf(proposal, state.dropped) : undefined), [proposal, state]);

  // What an answer that arrives later sees: the render's latest values.
  const latest = React.useRef({ args, counts, proposal, save, state });
  latest.current = { args, counts, proposal, save, state };
  /** Each call of the save takes a number; an answer whose number is no longer the latest is dropped. */
  const ticket = React.useRef(0);
  /** "Drop and apply the rest" was clicked: once the plan is read again, the rest is applied. */
  const applyRestPending = React.useRef(false);

  // ---------------------------------------------------------------- the plan and the work of its dates
  /**
   * Reads the plan and the work of the run's own dates, through the busy helper: `next` (phase reading) and `before`
   * take effect only when the read runs, so a second click while one waits changes nothing.
   */
  const readPlan = React.useCallback(
    (next: ProposalState, before?: () => void): void => {
      if (!recordId) {
        return;
      }
      const runId = next.runId;
      const schedulerId = recordId.replace(/[{}]/g, "");
      runRead(async (_signal, lap) => {
        before?.();
        setState(next);
        const plan = await readRunPlan(call, recordId, runId, travel);
        if (!plan.ok) {
          return { kind: "refused" as const, refusal: plan.refusal };
        }
        lap();
        // The work of the run's own dates, which need not be the dates the board shows.
        const read = await readWorkOfWindow(call, schedulerId, plan.value.window, () => mounted.current);
        if (read.kind === "dropped") {
          return undefined;
        }
        return read.kind === "refused" ? { kind: "refused" as const, refusal: read.refusal } : { kind: "read" as const, plan: plan.value, work: read.answer.work };
      })
        .then((outcome) => {
          const held = latest.current.state;
          if (!mounted.current || outcome.kind === "ignored" || outcome.kind === "replaced" || !held || held.runId !== runId || held.phase !== "reading") {
            return null;
          }
          const refusal = outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : outcome.kind === "failed" ? network(outcome.error) : outcome.value?.kind === "refused" ? outcome.value.refusal : undefined;
          if (refusal) {
            console.error(`Chrona Scheduler board: the plan of the run ${runId} was not read.`, refusal);
            applyRestPending.current = false;
            const { plan: _plan, work: _work, ...rest } = held;
            setState({ ...rest, phase: "failed", refusal });
            return null;
          }
          if (outcome.kind === "done" && outcome.value?.kind === "read") {
            const { refusal: _refusal, ...rest } = held;
            setState({ ...rest, phase: "open", plan: outcome.value.plan, work: new Map(outcome.value.work.map((one) => [one.id.replace(/[{}]/g, "").toLowerCase(), one])) });
          }
          return null;
        })
        .catch((problem: unknown) => console.error("Chrona Scheduler board: the plan's read was not shown.", problem));
    },
    [call, recordId, runRead, setState, travel],
  );

  const open = React.useCallback(
    (id: string): void => {
      readPlan({ dropped: new Set(), phase: "reading", runId: id }, () => {
        ticket.current += 1;
        applyRestPending.current = false;
        setSave(undefined);
      });
    },
    [readPlan, setSave],
  );
  const again = React.useCallback((): void => {
    const held = latest.current.state;
    if (held) {
      const { refusal: _refusal, ...rest } = held;
      readPlan({ ...rest, phase: "reading" });
    }
  }, [readPlan]);
  const discard = React.useCallback((): void => {
    if (applyWaiting()) {
      return;
    }
    ticket.current += 1;
    applyRestPending.current = false;
    const runId = latest.current.state?.runId;
    setSave(undefined);
    setState(undefined);
    if (runId !== undefined) {
      latest.current.args.onDiscarded(runId);
    }
  }, [applyWaiting, setSave, setState]);

  /** Whether the changes kept may change now; when they may, a result that no longer holds for them is cleared. */
  const mayDrop = React.useCallback((): boolean => {
    const view = latest.current.save;
    if (applyWaiting() || (view && mayHaveWritten(view))) {
      return false;
    }
    if (view) {
      ticket.current += 1;
      setSave(undefined);
    }
    return true;
  }, [applyWaiting, setSave]);
  const toggle = React.useCallback(
    (ids: readonly string[]): void => {
      const { proposal: held, state: now } = latest.current;
      if (!held || !now || !mayDrop()) {
        return;
      }
      const changes = ids.filter((id) => held.changes.some((change) => change.id === id));
      if (changes.length === 0) {
        return;
      }
      const dropped = new Set(now.dropped);
      if (changes.every((id) => dropped.has(id))) {
        changes.forEach((id) => dropped.delete(id));
      } else {
        changes.forEach((id) => dropped.add(id));
      }
      setState({ ...now, dropped });
    },
    [mayDrop, setState],
  );
  const dropCant = React.useCallback((): void => {
    const { proposal: held, state: now } = latest.current;
    if (held && now && mayDrop()) {
      setState({ ...now, dropped: new Set([...now.dropped, ...held.changes.filter((change) => change.cant !== undefined).map((change) => change.id)]) });
    }
  }, [mayDrop, setState]);

  // ---------------------------------------------------------------- Apply, through the busy helper
  const put = React.useCallback(
    (stage: SaveStage): void => {
      const held = latest.current.save;
      if (held) {
        const next: SaveView = { ...stage, counts: held.counts };
        latest.current.save = next;
        setSave(next);
      }
    },
    [setSave],
  );
  /**
   * Runs one step of Apply (Prepare and the save, the rest of a save, the same save again, the receipt's read) through
   * the busy helper: a second click while one waits runs nothing; each call has its timeout (`lap` before each). A
   * wait that ends at its timeout, or a step that threw, shows in the bar: Prepare wrote nothing, so Apply again; a
   * save may have written, so Check the result. A late answer is dropped.
   */
  const busyApply = React.useCallback(
    (step: (lap: () => void) => Promise<void>): void => {
      runApplyCall((_signal, lap) => step(lap))
        .then((outcome) => {
          if (!mounted.current || (outcome.kind !== "timedOut" && outcome.kind !== "failed")) {
            return null;
          }
          const refusal = outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : network(outcome.error);
          console.error("Chrona Scheduler board: Apply gave no answer within its timeout, or failed.", refusal);
          ticket.current += 1;
          const view = latest.current.save;
          if (view?.stage === "preparing") {
            put({ refusal, stage: "refused" });
          } else if (view && (view.stage === "saving" || view.stage === "asking")) {
            put({ parts: view.parts, prepared: view.prepared, stage: "unknown", written: view.written });
          }
          return null;
        })
        .catch((problem: unknown) => console.error("Chrona Scheduler board: Apply's result was not shown.", problem));
    },
    [put, runApplyCall],
  );

  // ---------------------------------------------------------------- the save
  const finish = React.useCallback(
    // `changes`: the planner's changes the server says it saved. The rows it wrote are no number for the planner.
    (changes: number): void => {
      const held = latest.current.save;
      // The bar's own count of the work left with no resource: the confirmation says the number the planner read.
      const unassigned = held?.counts.unassigned ?? 0;
      ticket.current += 1;
      setSave(undefined);
      // The server confirmed the save: the proposal is done, and the board reads the records as they are now.
      setState(undefined);
      latest.current.args.onWritten(true);
      latest.current.args.onApplied(changes, unassigned);
    },
    [setSave, setState],
  );
  const askReceipt = React.useCallback(
    async (prepared: Prepared, written: number, parts: boolean, current: () => boolean, lap: () => void): Promise<void> => {
      if (!recordId) {
        return;
      }
      put({ parts, prepared, stage: "asking", written });
      for (let attemptNo = 1; attemptNo <= RECEIPT_TRIES; attemptNo += 1) {
        lap();
        const answer = await readReceipt(call, recordId, prepared.operationId).catch((problem: unknown): Asked<never> => ({ ok: false, refusal: network(problem) }));
        if (!current()) {
          return;
        }
        if (answer.ok) {
          if (answer.value.status === "saved") {
            finish(answer.value.changes);
          } else if (answer.value.status === "partlySaved") {
            put({ changes: answer.value.changes, changesRemaining: answer.value.changesRemaining, continuation: answer.value.continuation, notSaved: answer.value.notSaved, prepared, stage: "partly", written: answer.value.count });
            latest.current.args.onWritten(false);
          } else {
            put({ parts, prepared, stage: "notWritten" });
          }
          return;
        }
        console.error(`Chrona Scheduler board: the receipt of the save ${prepared.operationId} was not read (${attemptNo} of ${RECEIPT_TRIES}).`, answer.refusal);
        if (!noAnswer(answer.refusal)) {
          put({ parts, prepared, refusal: answer.refusal, stage: "failed" });
          return;
        }
        if (attemptNo < RECEIPT_TRIES) {
          await new Promise((resolve) => setTimeout(resolve, RECEIPT_WAIT_MS));
          if (!current()) {
            return;
          }
        }
      }
      put({ parts, prepared, stage: "unknown", written });
    },
    [call, finish, put, recordId],
  );
  const runSave = React.useCallback(
    async (prepared: Prepared, inParts: boolean, continuation: string | undefined, written: number, changes: number, lap: () => void): Promise<void> => {
      if (!recordId) {
        return;
      }
      const mine = (ticket.current += 1);
      const current = (): boolean => mounted.current && ticket.current === mine;
      let parts = inParts;
      let at = continuation;
      // The rows saved so far, for the save's progress and its continuation; and the planner's changes among them, as
      // the server last counted them, for every number the bar says.
      let done = written;
      let saved = changes;
      for (;;) {
        put({ changes: saved, parts, prepared, stage: "saving", written: done });
        lap();
        const answer = await applySave(call, recordId, prepared, parts, at).catch((problem: unknown): Asked<never> => ({ ok: false, refusal: network(problem) }));
        if (!current()) {
          return;
        }
        if (answer.ok) {
          const value = answer.value;
          if (value.status === "saved") {
            finish(value.changes);
            return;
          }
          if (value.status === "partlySaved") {
            // The next part follows while each call saves more than the one before; a call that saved no more stops here.
            if (parts && value.count > done) {
              done = value.count;
              saved = value.changes;
              at = value.continuation;
              continue;
            }
            console.error(`Chrona Scheduler board: the save ${prepared.operationId} stopped at ${value.count} of ${value.count + value.remaining} rows.`);
            put({ changes: value.changes, changesRemaining: value.changesRemaining, continuation: value.continuation, notSaved: value.notSaved, prepared, stage: "partly", written: value.count });
            latest.current.args.onWritten(false);
          }
          return;
        }
        const { refusal } = answer;
        if (noAnswer(refusal)) {
          console.error(`Chrona Scheduler board: the save ${prepared.operationId} gave no answer; its receipt is read.`, refusal);
          // No answer: the receipt says what became of the save. No new save is started.
          await askReceipt(prepared, done, parts, current, lap);
          return;
        }
        // Too large for one transaction, refused before any write: the same prepared change is saved in parts, one call
        // after the other, under the one count the bar shows (Matt 2026-11-19: "this does not need to be visible to the
        // user, it should be transparent").
        if (!parts && done === 0 && partsOffered(refusal)) {
          console.info(`Chrona Scheduler board: the save ${prepared.operationId} is too large for one transaction (${prepared.counts.toWrite} rows); it is saved in parts.`);
          parts = true;
          continue;
        }
        console.error(`Chrona Scheduler board: the save ${prepared.operationId} was refused.`, refusal);
        const said = partFailed(refusal);
        if (said === "unreadable") {
          // The refusal says rows were written and not how many of the planner's changes are saved: the result is not
          // known, and the receipt's read (Check the result) says it. No row count is shown in their place.
          console.error(`Chrona Scheduler board: the refusal of the save ${prepared.operationId} doesn't say how many changes are saved.`, refusal);
          put({ parts, prepared, stage: "unknown", written: done });
          return;
        }
        // A refusal that names no count, after parts were saved: the server's last count of the changes saved, of those the check counted.
        const stopped = said ?? (done > 0 ? { changes: saved, changesRemaining: Math.max(0, prepared.counts.changes - saved), written: done } : undefined);
        if (!stopped || stopped.written === 0) {
          put({ parts, prepared, refusal, stage: "failed" });
          return;
        }
        put({ cause: refusal, changes: stopped.changes, changesRemaining: stopped.changesRemaining, prepared, stage: "partly", written: stopped.written });
        latest.current.args.onWritten(false);
        // Which records are saved and which are not, and where the save stands: the receipt's read. It writes nothing.
        lap();
        const receipt = await readReceipt(call, recordId, prepared.operationId).catch((problem: unknown): Asked<never> => ({ ok: false, refusal: network(problem) }));
        if (!current()) {
          return;
        }
        if (receipt.ok && receipt.value.status === "partlySaved") {
          put({ cause: refusal, changes: receipt.value.changes, changesRemaining: receipt.value.changesRemaining, continuation: receipt.value.continuation, notSaved: receipt.value.notSaved, prepared, stage: "partly", written: receipt.value.count });
        } else if (!receipt.ok) {
          console.error(`Chrona Scheduler board: the receipt of the save ${prepared.operationId} was not read.`, receipt.refusal);
        }
        return;
      }
    },
    [askReceipt, call, finish, put, recordId],
  );

  /** Apply: Prepare of the changes kept, then the save once Prepare answers prepared, as one wait of the busy helper. */
  const runApply = React.useCallback(
    (dropped: ReadonlySet<string>): void => {
      busyApply(async (lap) => {
        const { proposal: held, state: now } = latest.current;
        if (!held || !now?.work || !recordId) {
          return;
        }
        const mine = (ticket.current += 1);
        const current = (): boolean => mounted.current && ticket.current === mine;
        let operationId: string;
        try {
          operationId = newOperationId();
        } catch (problem) {
          console.error("Chrona Scheduler board: no id for a save.", problem);
          const view: SaveView = { counts: countsOf(held, dropped), refusal: { adapter: false, code: "no_operation_id", message: String(problem), parameters: {}, status: 200 }, stage: "refused" };
          latest.current.save = view;
          setSave(view);
          return;
        }
        const request = prepareRequest(operationId, held, now.work, dropped);
        const view: SaveView = { counts: countsOf(held, dropped), stage: "preparing" };
        latest.current.save = view;
        setSave(view);
        const answer = await prepareSave(call, recordId, request).catch((problem: unknown): Asked<never> => ({ ok: false, refusal: network(problem) }));
        if (!current()) {
          return;
        }
        if (!answer.ok) {
          console.error(`Chrona Scheduler board: Prepare of the run ${now.runId}'s changes was refused.`, answer.refusal);
          put({ refusal: answer.refusal, stage: "refused" });
        } else if (answer.value.status === "prepared") {
          // The planner pressed Apply: what Prepare recorded is saved now, with no step between.
          await runSave(answer.value, false, undefined, 0, 0, lap);
        } else {
          console.error(`Chrona Scheduler board: records of the run ${now.runId}'s changes changed since the review; nothing was saved.`, answer.value);
          put({ changed: answer.value, stage: "changed" });
        }
      });
    },
    [busyApply, call, put, recordId, runSave, setSave],
  );

  const apply = React.useCallback((): void => {
    const { counts: now, save: view, state: held } = latest.current;
    if (held?.phase === "open" && now && now.toSave > 0 && (!view || !mayHaveWritten(view))) {
      runApply(held.dropped);
    }
  }, [runApply]);

  const applyRest = React.useCallback((): void => {
    const view = latest.current.save;
    if (view?.stage === "partly" && view.continuation !== undefined) {
      const { changes, continuation, prepared, written } = view;
      busyApply((lap) => runSave(prepared, true, continuation, written, changes, lap));
    }
  }, [busyApply, runSave]);
  const dropAndApplyRest = React.useCallback((): void => {
    const { proposal: held, save: view, state: now } = latest.current;
    const record = view?.stage === "partly" ? view.cause?.parameters.record : undefined;
    const id = record?.replace(/[{}]/g, "").toLowerCase();
    if (!held || !now || id === undefined || !held.changes.some((change) => change.id === id)) {
      return;
    }
    // Records were written: the plan is read again against them, with the record's change dropped; then the rest is
    // applied (the effect below).
    const { refusal: _refusal, ...rest } = now;
    readPlan({ ...rest, dropped: new Set([...now.dropped, id]), phase: "reading" }, () => {
      ticket.current += 1;
      applyRestPending.current = true;
      setSave(undefined);
    });
  }, [readPlan, setSave]);
  // The plan was read again after "Drop and apply the rest": the changes still kept are applied.
  React.useEffect(() => {
    if (!applyRestPending.current || state?.phase !== "open" || !proposal || !counts) {
      return;
    }
    applyRestPending.current = false;
    if (counts.toSave > 0 && !latest.current.save) {
      runApply(state.dropped);
    }
  }, [counts, proposal, runApply, state]);
  const saveAgain = React.useCallback((): void => {
    const view = latest.current.save;
    if (view?.stage === "notWritten" || view?.stage === "failed") {
      const { parts, prepared } = view;
      busyApply((lap) => runSave(prepared, parts, undefined, 0, 0, lap));
    }
  }, [busyApply, runSave]);
  const checkResult = React.useCallback((): void => {
    const view = latest.current.save;
    if (view?.stage === "unknown" || view?.stage === "partly") {
      const { prepared, written } = view;
      const parts = view.stage === "unknown" ? view.parts : true;
      busyApply((lap) => {
        const mine = (ticket.current += 1);
        return askReceipt(prepared, written, parts, () => mounted.current && ticket.current === mine, lap);
      });
    }
  }, [askReceipt, busyApply]);

  // A new mount while a call was in flight: a save's answer is gone, so the receipt says what became of it; Prepare
  // wrote no work record, so the Apply the planner pressed is run again; a plan's read is read again.
  React.useEffect(() => {
    const view = latest.current.save;
    const held = latest.current.state;
    if (view?.stage === "saving" || view?.stage === "asking") {
      const { parts, prepared, written } = view;
      busyApply((lap) => {
        const mine = (ticket.current += 1);
        return askReceipt(prepared, written, parts, () => mounted.current && ticket.current === mine, lap);
      });
    } else if (view?.stage === "preparing" && held) {
      runApply(held.dropped);
    } else if (held?.phase === "reading") {
      readPlan(held);
    }
    // Once, for what the control kept of the mount before: the callbacks are read as they are at the mount.
  }, []);

  const reviewAgain = React.useCallback((): void => {
    const view = latest.current.save;
    if (view && !applyWaiting()) {
      ticket.current += 1;
      setSave(undefined);
      again();
    }
  }, [again, applyWaiting, setSave]);

  const waiting = React.useMemo(() => ({ apply: applyBusy.busy, read: readBusy.busy }), [applyBusy.busy, readBusy.busy]);
  return { again, apply, applyRest, checkResult, counts, discard, dropAndApplyRest, dropCant, open, proposal, reviewAgain, save, saveAgain, state, toggle, waiting };
}
