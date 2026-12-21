import * as React from "react";

import {
  type ChangeTo,
  type ManualChange,
  type ManualSaved,
  type ManualTravel,
  type ShownChange,
  MOST_CHANGES,
  changeOf,
  changes as setsAnything,
  movesItem,
  noAnswer,
  readManualReceipt,
  rereadAfter,
  saveManual,
  shownAfter,
  shownChange,
  shownSettled,
  warnedAfter,
  warnedWithout,
} from "./boardManual";
import type { PlacementCheck } from "./boardPlacement";
import type { ReadWork } from "./boardRead";
import { type ActionCall, type RunRefusal, newOperationId } from "./boardRun";
import { RECEIPT_TRIES, RECEIPT_WAIT_MS } from "./boardSaveState";
import { timedOutRefusal, useBusyAction } from "./busyAction";

/*
 * The saves of manual changes on the board (Chrona Data Wrangler, brief S14, part S14.8; apply.md section 3, "A
 * manual change"). One call to chr_AdapterApply for a change: one drag, or the few work items of one action on a
 * selection, together or not at all. The hook owns every call and what the board shows of a save:
 * - while the call is in flight the card is drawn at its new place, marked as saving, and takes no other edit;
 * - a saved answer keeps it there, with the server's warnings on the card, and the board reads its work again (the
 *   rows' versions moved);
 * - a refusal puts the card back where the record holds it and says the record, the rule and what to do;
 * - a call with no answer is never sent again: the receipt is read (at most RECEIPT_TRIES times), and what it says
 *   is shown. A result that stays unknown says so, with a way to read the receipt again.
 * Nothing is shown as saved before the server says so, and nothing is saved again by itself.
 */

/** One change the board asks to save: the work item as its record holds it, and what the change sets. */
export interface ManualAsk {
  readonly item: ReadWork;
  readonly to: ChangeTo;
}

/** What the board says of a save that was not made, or whose result is not known. */
export type ManualNotice =
  /** The server refused the changes, or the receipt says nothing was written. */
  | { readonly kind: "refused"; readonly refusal: RunRefusal; readonly sent: readonly string[] }
  /** No answer, and the receipt could not be read either: the result is not known. */
  | { readonly kind: "unknown"; readonly refusal: RunRefusal; readonly sent: readonly string[]; readonly operationId: string; readonly changes: readonly ManualChange[] }
  /** A change of a work item whose save is in flight: it waits. */
  | { readonly kind: "wait"; readonly sent: readonly string[] }
  /** More work items than one call holds. */
  | { readonly kind: "tooMany"; readonly count: number }
  /** A drop whose looked-up travel doesn't fit under the scheduler's Don't allow: refused on the board, nothing saved. */
  | { readonly kind: "travelNoFit"; readonly sent: readonly string[]; readonly sentence: string }
  /** The read answered no row version for a work item: the board can't say which row it changes. */
  | { readonly kind: "noVersion"; readonly sent: readonly string[] };

/**
 * The travel a save writes (brief S17, slice 1, "A drop by hand"), worked out after the drop and before the save: the
 * documents, or a refusal when a looked-up trip doesn't fit under Don't allow; `saved` hears the save's answer.
 */
export interface TravelPrepared {
  readonly travel: readonly ManualTravel[];
  readonly refused?: { readonly sentence: string };
  readonly saved?: (saved: ManualSaved) => void;
}

/** A save's travel: the rows a lookup works on while it runs (none when the table holds every leg), and the work. */
export interface TravelAsk {
  readonly lookupRows: readonly string[];
  readonly run: () => Promise<TravelPrepared>;
}

export interface BoardManual {
  /** By the work item's id on the board: the change being saved, or just saved. */
  readonly shown: ReadonlyMap<string, ShownChange>;
  /** By the work item's id on the board: what its last saved change breaks that only warns. */
  readonly warned: ReadonlyMap<string, readonly PlacementCheck[]>;
  readonly notice: ManualNotice | undefined;
  /** The receipt of a save with no answer is being read. */
  readonly asking: boolean;
  /** A save, or its receipt's read, waits: through the board's busy helper (busyAction.ts), one at a time. */
  readonly waiting: boolean;
  /** While a drop's travel is looked up: the rows it touches. Undefined otherwise. */
  readonly lookupRows: readonly string[] | undefined;
  /** Saves the changes in one call. Returns false when nothing was sent (a notice says why, where there is one). */
  readonly save: (asks: readonly ManualAsk[]) => boolean;
  /** Reads the receipt of the save whose result is not known, again. It sends no save. */
  readonly checkResult: () => void;
  readonly dismiss: () => void;
  /** The board read its work again: the cards of saved changes are the records' own now. */
  readonly settle: () => void;
  /** The board read everything anew: no warning of an earlier save is kept. */
  readonly forget: () => void;
  /** The records' own check judges these work items now: the warnings their saves answered are no longer kept. */
  readonly forgetWork: (ids: readonly string[]) => void;
}

const idOf = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

const wait = (milliseconds: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, milliseconds));

export function useBoardManual(args: {
  readonly call: ActionCall;
  readonly recordId: string | undefined;
  /** The records changed, or may have: the board reads its work again ("work"), or its resources too ("dates"). */
  readonly onRead: (what: "work" | "dates") => void;
  /** A save the server confirmed (by its answer, or by its receipt): the changes sent and what the server answered. */
  readonly onSaved?: (changes: readonly ManualChange[], saved: ManualSaved) => void;
  /** Waits between two reads of a receipt; the tests pass their own. */
  readonly pause?: (milliseconds: number) => Promise<void>;
  /** With travel: the documents a save of these changes writes. Undefined: the save writes no travel. */
  readonly travel?: (changes: readonly ManualChange[]) => TravelAsk | undefined;
  /**
   * A saved answer with travel: the board takes the records' new versions and documents from it (true), so the next drag
   * sends current versions with no read; false reads the work again.
   */
  readonly applySaved?: (changes: readonly ManualChange[], travel: readonly ManualTravel[], saved: ManualSaved) => boolean;
}): BoardManual {
  const { call, recordId } = args;
  const pause = args.pause ?? wait;
  const mounted = React.useRef(true);
  React.useEffect(
    () => () => {
      mounted.current = false;
    },
    [],
  );
  const onRead = React.useRef(args.onRead);
  onRead.current = args.onRead;
  const onSaved = React.useRef(args.onSaved);
  onSaved.current = args.onSaved;
  const travelOf = React.useRef(args.travel);
  travelOf.current = args.travel;
  const applySaved = React.useRef(args.applySaved);
  applySaved.current = args.applySaved;
  const [lookupRows, setLookupRows] = React.useState<readonly string[] | undefined>();

  const [shown, setShown] = React.useState<ReadonlyMap<string, ShownChange>>(() => new Map());
  const [warned, setWarned] = React.useState<ReadonlyMap<string, readonly PlacementCheck[]>>(() => new Map());
  const [notice, setNotice] = React.useState<ManualNotice | undefined>();
  const [asking, setAsking] = React.useState(false);
  // Every save and every receipt's read through the board's busy helper: a second drop, click or key press while one
  // waits runs nothing, and each call has its timeout.
  const saveBusy = useBusyAction({ label: "save" as const });
  const runSaveCall = saveBusy.run;
  const saveWaiting = saveBusy.waiting;
  // What a handler called twice in one turn sees: the latest map, before React has drawn it.
  const held = React.useRef(shown);
  const show = React.useCallback((next: ReadonlyMap<string, ShownChange>): void => {
    held.current = next;
    setShown(next);
  }, []);

  /** The cards of a call leave the saving state: put back (`saved` undefined), or kept where the server saved them. */
  const finish = React.useCallback(
    (sent: readonly ManualChange[], saved: ManualSaved | undefined): void => {
      const ids = sent.map((one) => idOf(one.work));
      show(shownAfter(held.current, ids, saved !== undefined));
      if (saved) {
        // The server's warnings, by work item: a move that breaks nothing clears what an earlier save left; a pin,
        // which the server does not check again, keeps it.
        const moved = sent.filter(movesItem).map((one) => idOf(one.work));
        setWarned((before) => warnedAfter(before, moved, saved));
        onSaved.current?.(sent, saved);
      }
    },
    [show],
  );

  /**
   * After a call with no answer: the receipt, at most RECEIPT_TRIES times. Saved: shown as saved. No receipt: nothing
   * was written, and the notice says the call got no answer. Still not known: the notice says so. The board reads its
   * work again either way: what it shows is what the records hold.
   */
  const askReceipt = React.useCallback(
    async (operationId: string, changes: readonly ManualChange[], cause: RunRefusal, alive: () => boolean, lap: () => void): Promise<void> => {
      if (!recordId) {
        return;
      }
      const ids = changes.map((one) => idOf(one.work));
      setAsking(true);
      let last: RunRefusal = cause;
      for (let attempt = 0; attempt < RECEIPT_TRIES; attempt += 1) {
        if (attempt > 0) {
          await pause(RECEIPT_WAIT_MS);
        }
        if (!alive()) {
          return;
        }
        lap();
        const said = await readManualReceipt(call, recordId, operationId);
        if (!alive()) {
          return;
        }
        if (said.kind === "saved") {
          setAsking(false);
          setNotice(undefined);
          finish(changes, said.saved);
          onRead.current("work");
          return;
        }
        if (said.kind === "notSaved") {
          setAsking(false);
          finish(changes, undefined);
          setNotice({ kind: "refused", refusal: cause, sent: ids });
          return;
        }
        last = said.refusal;
        // A refusal the server worded is its answer: asking again would get the same.
        if (!noAnswer(said.refusal)) {
          break;
        }
      }
      console.error(`Chrona Scheduler board: the result of the manual save ${operationId} is not known.`, last);
      setAsking(false);
      finish(changes, undefined);
      setNotice({ changes, kind: "unknown", operationId, refusal: last, sent: ids });
      onRead.current("work");
    },
    [call, finish, pause, recordId],
  );

  /**
   * Runs a save or a receipt's read through the busy helper. A wait that ends at its timeout, or a step that threw,
   * leaves the result not known: the cards go back to what the records hold, the notice says so with Check the
   * result, and the board reads its work again. A late answer is dropped.
   */
  const busySave = React.useCallback(
    (operationId: string, changes: readonly ManualChange[], step: (alive: () => boolean, lap: () => void) => Promise<void>): void => {
      let over = false;
      const alive = (): boolean => mounted.current && !over;
      runSaveCall((_signal, lap) => step(alive, lap))
        .then((outcome) => {
          if (!mounted.current || (outcome.kind !== "timedOut" && outcome.kind !== "failed")) {
            return null;
          }
          over = true;
          const refusal: RunRefusal = outcome.kind === "timedOut" ? timedOutRefusal(outcome.ms) : { adapter: false, code: "network", message: String(outcome.error), parameters: {}, status: 0 };
          console.error(`Chrona Scheduler board: the manual save ${operationId} gave no answer within its timeout, or failed.`, refusal);
          setAsking(false);
          finish(changes, undefined);
          setNotice({ changes, kind: "unknown", operationId, refusal, sent: changes.map((one) => idOf(one.work)) });
          onRead.current("work");
          return null;
        })
        .catch((problem: unknown) => console.error("Chrona Scheduler board: the manual save's result was not shown.", problem));
    },
    [finish, runSaveCall],
  );

  const save = React.useCallback(
    (asks: readonly ManualAsk[]): boolean => {
      if (!recordId || asks.length === 0 || saveWaiting()) {
        // A save waits: this one is a second drop or click, and runs nothing.
        return false;
      }
      const ids = asks.map((one) => idOf(one.item.id));
      // A work item whose saved row the board has not read yet takes no other change.
      const busy = ids.filter((id) => held.current.has(id));
      if (busy.length > 0) {
        setNotice({ kind: "wait", sent: busy });
        return false;
      }
      const built: { readonly id: string; readonly change: ManualChange; readonly to: ChangeTo }[] = [];
      const versionless: string[] = [];
      for (const ask of asks) {
        const change = changeOf(ask.item, ask.to);
        if (!change) {
          versionless.push(idOf(ask.item.id));
        } else if (setsAnything(change)) {
          built.push({ change, id: idOf(ask.item.id), to: ask.to });
        }
      }
      if (versionless.length > 0) {
        // The read answered no version for it: nothing is sent, and the board reads its work again.
        setNotice({ kind: "noVersion", sent: versionless });
        onRead.current("work");
        return false;
      }
      if (built.length === 0) {
        return false;
      }
      if (built.length > MOST_CHANGES) {
        setNotice({ count: built.length, kind: "tooMany" });
        return false;
      }
      let operationId: string;
      try {
        operationId = newOperationId();
      } catch (problem) {
        console.error("Chrona Scheduler board: no id for a manual save.", problem);
        setNotice({ kind: "refused", refusal: { adapter: false, code: "no_operation_id", message: String(problem), parameters: {}, status: 200 }, sent: built.map((one) => one.id) });
        return false;
      }
      const sent = built.map((one) => one.id);
      const changes = built.map((one) => one.change);
      const next = new Map(held.current);
      for (const one of built) {
        next.set(one.id, shownChange(one.change));
      }
      busySave(operationId, changes, async (alive, lap) => {
        show(next);
        setNotice(undefined);
        // With travel: the documents, from the table or a lookup, before the one save that writes them with the move.
        let prepared: TravelPrepared | undefined;
        const asked = travelOf.current?.(changes);
        if (asked) {
          if (asked.lookupRows.length > 0) {
            setLookupRows(asked.lookupRows);
          }
          try {
            prepared = await asked.run();
          } finally {
            setLookupRows(undefined);
          }
          if (!alive()) {
            return;
          }
          // The save's own wait starts when the lookup's ends.
          lap();
          if (prepared.refused) {
            finish(changes, undefined);
            setNotice({ kind: "travelNoFit", sent, sentence: prepared.refused.sentence });
            return;
          }
        }
        const travel = prepared?.travel ?? [];
        let answer: Awaited<ReturnType<typeof saveManual>>;
        try {
          answer = await saveManual(call, recordId, operationId, changes, travel);
        } catch (problem) {
          console.error(`Chrona Scheduler board: the manual save ${operationId} failed.`, problem);
          if (alive()) {
            await askReceipt(operationId, changes, { adapter: false, code: "network", message: String(problem), parameters: {}, status: 0 }, alive, lap);
          }
          return;
        }
        if (!alive()) {
          return;
        }
        if (answer.ok) {
          finish(changes, answer.value);
          prepared?.saved?.(answer.value);
          // The rows' versions moved: with travel the answer's versions are the board's (no read); else the board reads its work again before it takes another change of them.
          if (!(prepared && applySaved.current?.(changes, travel, answer.value) === true)) {
            onRead.current("work");
          }
          return;
        }
        console.error(`Chrona Scheduler board: the manual save ${operationId} was refused.`, answer.refusal);
        if (noAnswer(answer.refusal)) {
          await askReceipt(operationId, changes, answer.refusal, alive, lap);
          return;
        }
        finish(changes, undefined);
        setNotice({ kind: "refused", refusal: answer.refusal, sent });
        // A record that changed since the board read it, or a resource that is no longer read: the board reads again.
        const again = rereadAfter(answer.refusal);
        if (again) {
          onRead.current(again);
        }
      });
      return true;
    },
    [askReceipt, busySave, call, finish, recordId, saveWaiting, show],
  );

  const checkResult = React.useCallback((): void => {
    if (notice?.kind === "unknown") {
      const { changes, operationId, refusal } = notice;
      busySave(operationId, changes, (alive, lap) => askReceipt(operationId, changes, refusal, alive, lap));
    }
  }, [askReceipt, busySave, notice]);

  const dismiss = React.useCallback((): void => setNotice(undefined), []);

  const settle = React.useCallback((): void => {
    const next = shownSettled(held.current);
    if (next !== held.current) {
      show(next);
    }
  }, [show]);

  const forget = React.useCallback((): void => setWarned((before) => (before.size === 0 ? before : new Map())), []);

  const forgetWork = React.useCallback((ids: readonly string[]): void => setWarned((before) => warnedWithout(before, ids)), []);

  return { asking, checkResult, dismiss, forget, forgetWork, lookupRows, notice, save, settle, shown, waiting: saveBusy.busy, warned };
}
