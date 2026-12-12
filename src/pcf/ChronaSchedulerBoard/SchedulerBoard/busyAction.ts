import * as React from "react";

import type { ActionAnswer } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import type { ActionCall } from "./boardRun";

/*
 * Every wait of the Data Wrangler board through one helper (Matt 2026-11-19: "double click guards in the right spots to
 * go along with the busy overlay with timeout? could be a common function with params?"; AGENTS.md 0.2: every action
 * that waits shows a busy overlay with a spinner and has a timeout). Two parts:
 * - `busyGuard`, pure: one action at a time (a second call while one waits is ignored: the double-click guard), an
 *   AbortController that ends the wait at its timeout, and an outcome that says done, ignored, timed out or failed, so
 *   the caller shows the failure with what to do (AGENTS.md 0.1). It never retries by itself;
 * - `useBusyAction`, the hook a surface holds: `busy` for the trigger (disabled while busy) and the overlay's label;
 * - `withDeadline`, the same timeout for every server call the board makes (index.ts): a call with no answer by then
 *   is answered as no answer (status 0), which each caller already shows: a save reads its receipt and is never sent
 *   again, a read says the server wasn't reached, with Try again.
 * The board's waits that go through it (Matt 2026-11-19, the B2/B3 fix brief): the run's count and start, Stop, Review
 * changes, Apply, a save by hand (a drop, Reassign, Unschedule, a pin or an unpin) and the board's read (Try again
 * among them). The settings page and the setup pages take it from here in a later batch (agent design, not ruled).
 * No PCF types: tested as it is (unit/busyAction.spec.ts).
 */

/**
 * The longest the board waits on one server call: past the 2 minutes Dataverse gives one message with its plug-ins
 * (AGENTS.md 6.2), so a call the server answers is never cut short; then the wait ends as no answer.
 */
export const CALL_TIMEOUT_MS = 130_000;

/**
 * The guard's own timeout for one wait: a little past CALL_TIMEOUT_MS, so the call's own deadline (withDeadline)
 * answers first and its caller shows it as no answer; the guard's ends only a wait that hangs outside a call.
 */
export const WAIT_TIMEOUT_MS = CALL_TIMEOUT_MS + 5_000;

export type BusyOutcome<T> =
  | { readonly kind: "done"; readonly value: T }
  /** A call while another waited: nothing ran. */
  | { readonly kind: "ignored" }
  /** A newer run took this one's place (a guard that keeps the latest): its answer is dropped. */
  | { readonly kind: "replaced" }
  /** No answer within the timeout: the wait ended, and an answer that comes later is dropped. */
  | { readonly kind: "timedOut"; readonly ms: number }
  | { readonly kind: "failed"; readonly error: unknown };

export interface Timers {
  readonly set: (run: () => void, ms: number) => unknown;
  readonly clear: (handle: unknown) => void;
}
const realTimers: Timers = { clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>), set: (run, ms) => setTimeout(run, ms) };

/**
 * What a run gets: the signal that aborts at the timeout, and `lap`, which starts the timeout again. An action of
 * several calls one after the other (Apply's Prepare, its parts and its receipt; a save and its receipt) calls `lap`
 * before each, so each wait has its own timeout and the action as a whole is bounded by its calls.
 */
export type BusyRun<T> = (signal: AbortSignal | undefined, lap: () => void) => Promise<T>;

export interface BusyGuard {
  readonly busy: () => boolean;
  /** Runs `fn` unless another run waits (or, keeping the latest, in its place). */
  readonly run: <T>(fn: BusyRun<T>) => Promise<BusyOutcome<T>>;
}

/**
 * One action at a time, each with its timeout. `onChange` hears when it starts and stops waiting. `latest`: a new run
 * while one waits takes its place (the board's read, where other dates are asked while a read runs); otherwise the
 * new run is ignored (a second click).
 */
export function busyGuard(options: { readonly timeoutMs: number; readonly onChange?: (busy: boolean) => void; readonly timers?: Timers; readonly latest?: boolean }): BusyGuard {
  const timers = options.timers ?? realTimers;
  interface Waiting {
    handle: unknown;
    readonly stop: AbortController | undefined;
    readonly end: (outcome: BusyOutcome<never>) => void;
  }
  let current: Waiting | undefined;
  return {
    busy: () => current !== undefined,
    run: <T>(fn: BusyRun<T>): Promise<BusyOutcome<T>> => {
      if (current && !options.latest) {
        return Promise.resolve({ kind: "ignored" });
      }
      const before = current;
      return new Promise<BusyOutcome<T>>((resolve) => {
        let settled = false;
        const me: Waiting = {
          end: (outcome) => finish(outcome),
          handle: undefined,
          stop: typeof AbortController === "undefined" ? undefined : new AbortController(),
        };
        function finish(outcome: BusyOutcome<T>): void {
          if (settled) {
            return;
          }
          settled = true;
          timers.clear(me.handle);
          if (current === me) {
            current = undefined;
            options.onChange?.(false);
          }
          resolve(outcome);
        }
        const arm = (): void => {
          timers.clear(me.handle);
          me.handle = timers.set(() => {
            me.stop?.abort();
            finish({ kind: "timedOut", ms: options.timeoutMs });
          }, options.timeoutMs);
        };
        current = me;
        if (before) {
          // The run it replaces ends here: its wait is aborted and its answer dropped.
          before.stop?.abort();
          before.end({ kind: "replaced" });
        } else {
          options.onChange?.(true);
        }
        arm();
        // `fn` starts at once (what it sets before its first wait shows with the click); a throw is its failure.
        const lap = (): void => {
          if (!settled) {
            arm();
          }
        };
        (async (): Promise<T> => fn(me.stop?.signal, lap))()
          .then((value) => finish({ kind: "done", value }))
          .catch((error: unknown) => finish({ error, kind: "failed" }));
      });
    },
  };
}

/** The hook a surface holds for one kind of action: `busy` disables its trigger and shows its overlay with `label`. */
export function useBusyAction<L>(options: { readonly label: L; readonly timeoutMs?: number; readonly latest?: boolean }): {
  readonly busy: boolean;
  readonly label: L;
  readonly run: BusyGuard["run"];
  /** Whether a run waits now, for a handler that runs before React has drawn `busy`. */
  readonly waiting: () => boolean;
} {
  const [busy, setBusy] = React.useState(false);
  const { latest, timeoutMs } = options;
  const guard = React.useMemo(() => busyGuard({ latest, onChange: setBusy, timeoutMs: timeoutMs ?? WAIT_TIMEOUT_MS }), [latest, timeoutMs]);
  return { busy, label: options.label, run: guard.run, waiting: guard.busy };
}

/** What a wait that ended at its timeout says, as a call with no answer says it (withDeadline): Try again where it shows. */
export function timedOutRefusal(ms: number): { readonly adapter: false; readonly code: "timeout"; readonly message: string; readonly parameters: Record<string, string>; readonly status: 0 } {
  return { adapter: false, code: "timeout", message: `No answer within ${Math.round(ms / 1000)} s.`, parameters: {}, status: 0 };
}

/**
 * Every server call with its timeout: a call with no answer by `timeoutMs` is answered as no answer (status 0, code
 * `timeout`), and its late answer is dropped. Calls are not guarded against each other here: reads run side by side;
 * the guard is the action's (busyGuard).
 */
export function withDeadline(call: ActionCall, timeoutMs: number = CALL_TIMEOUT_MS, timers: Timers = realTimers): ActionCall {
  return async (request) => {
    let handle: unknown;
    const late = new Promise<ActionAnswer>((resolve) => {
      handle = timers.set(() => {
        console.error(`Chrona Scheduler board: ${request.name} gave no answer within ${Math.round(timeoutMs / 1000)} s; the wait ended.`);
        resolve({ error: { code: "timeout", message: `No answer within ${Math.round(timeoutMs / 1000)} s.` }, ok: false, outputs: {}, status: 0 });
      }, timeoutMs);
    });
    try {
      return await Promise.race([call(request), late]);
    } finally {
      timers.clear(handle);
    }
  };
}
