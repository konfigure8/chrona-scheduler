/**
 * The one helper every wait of the board goes through (SchedulerBoard/busyAction.ts; Matt 2026-11-19: "double click
 * guards in the right spots to go along with the busy overlay with timeout? could be a common function with params?"):
 * a second call while one waits runs nothing; the timeout ends the wait with its failure and aborts the call; an error
 * shows; busy clears after each; nothing is retried. Then the same timeout on every server call (withDeadline).
 */
import assert from "node:assert/strict";

import type { ActionAnswer } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { type RunNames, sayRefusal } from "../SchedulerBoard/boardRunState";
import { saySaveRefusal } from "../SchedulerBoard/boardSaveState";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";
import { type Timers, busyGuard, CALL_TIMEOUT_MS, timedOutRefusal, WAIT_TIMEOUT_MS, withDeadline } from "../SchedulerBoard/busyAction";

/** Timers the test fires by hand. */
function handTimers(): Timers & { fire: () => void; pending: () => number } {
  const waiting = new Map<number, () => void>();
  let next = 0;
  return {
    clear: (handle) => void waiting.delete(handle as number),
    fire: () => {
      const all = [...waiting.values()];
      waiting.clear();
      all.forEach((run) => run());
    },
    pending: () => waiting.size,
    set: (run) => {
      next += 1;
      waiting.set(next, run);
      return next;
    },
  };
}

void (async (): Promise<void> => {
  // A double call: `fn` runs once, the second call is ignored, and busy is heard on and off once.
  {
    const timers = handTimers();
    const heard: boolean[] = [];
    const guard = busyGuard({ onChange: (busy) => heard.push(busy), timeoutMs: 1000, timers });
    let runs = 0;
    let finish: (value: string) => void = () => undefined;
    const first = guard.run(async () => {
      runs += 1;
      return new Promise<string>((resolve) => {
        finish = resolve;
      });
    });
    assert.equal(guard.busy(), true);
    assert.deepEqual(await guard.run(async () => {
      runs += 1;
      return "second";
    }), { kind: "ignored" });
    finish("first");
    assert.deepEqual(await first, { kind: "done", value: "first" });
    assert.equal(runs, 1, "a double call runs fn once");
    assert.equal(guard.busy(), false, "busy clears after");
    assert.deepEqual(heard, [true, false]);
    assert.equal(timers.pending(), 0, "the timeout is cleared");
  }
  // The timeout: the wait ends with its failure, the call is aborted, a late answer is dropped, and nothing is retried.
  {
    const timers = handTimers();
    const guard = busyGuard({ timeoutMs: 5000, timers });
    let aborted = false;
    let runs = 0;
    const waiting = guard.run(
      (signal) =>
        new Promise<string>(() => {
          runs += 1;
          signal?.addEventListener("abort", () => {
            aborted = true;
          });
        }),
    );
    timers.fire();
    assert.deepEqual(await waiting, { kind: "timedOut", ms: 5000 });
    assert.equal(aborted, true, "the call is aborted at the timeout");
    assert.equal(runs, 1, "never retried");
    assert.equal(guard.busy(), false);
  }
  // An error shows as a failure, and busy clears.
  {
    const guard = busyGuard({ timeoutMs: 1000, timers: handTimers() });
    const failed = await guard.run(async () => {
      throw new Error("refused");
    });
    assert.equal(failed.kind, "failed");
    assert.equal(failed.kind === "failed" && (failed.error as Error).message, "refused");
    assert.equal(guard.busy(), false);
    // The next action runs.
    assert.deepEqual(await guard.run(async () => 1), { kind: "done", value: 1 });
  }
  // An action of several calls: `lap` starts the timeout again before each call, so each wait has its own timeout.
  {
    const timers = handTimers();
    const guard = busyGuard({ timeoutMs: 1000, timers });
    let lapOf: () => void = () => undefined;
    let finish: (value: string) => void = () => undefined;
    const waiting = guard.run(
      (_signal, lap) =>
        new Promise<string>((resolve) => {
          lapOf = lap;
          finish = resolve;
        }),
    );
    lapOf();
    lapOf();
    assert.equal(timers.pending(), 1, "a lap replaces the timeout, it adds none");
    finish("both calls");
    assert.deepEqual(await waiting, { kind: "done", value: "both calls" });
    assert.equal(timers.pending(), 0);
    // A lap after the timeout ended the wait starts nothing again.
    const timers2 = handTimers();
    const guard2 = busyGuard({ timeoutMs: 1000, timers: timers2 });
    let lap2: () => void = () => undefined;
    const ended = guard2.run(
      (_signal, lap) =>
        new Promise<string>(() => {
          lap2 = lap;
        }),
    );
    timers2.fire();
    assert.deepEqual(await ended, { kind: "timedOut", ms: 1000 });
    lap2();
    assert.equal(timers2.pending(), 0, "no timeout after the wait ended");
  }
  // A guard that keeps the latest (the board's read): a new run takes the place of the one that waits, which ends as
  // replaced with its call aborted; busy stays on until the latest ends, and is heard once each way.
  {
    const timers = handTimers();
    const heard: boolean[] = [];
    const guard = busyGuard({ latest: true, onChange: (busy) => heard.push(busy), timeoutMs: 1000, timers });
    let aborted = false;
    let finishFirst: (value: string) => void = () => undefined;
    const first = guard.run(
      (signal) =>
        new Promise<string>((resolve) => {
          finishFirst = resolve;
          signal?.addEventListener("abort", () => {
            aborted = true;
          });
        }),
    );
    let finishSecond: (value: string) => void = () => undefined;
    const second = guard.run(
      () =>
        new Promise<string>((resolve) => {
          finishSecond = resolve;
        }),
    );
    assert.deepEqual(await first, { kind: "replaced" });
    assert.equal(aborted, true, "the replaced run's call is aborted");
    assert.equal(guard.busy(), true, "busy until the latest ends");
    finishFirst("late");
    finishSecond("latest");
    assert.deepEqual(await second, { kind: "done", value: "latest" });
    assert.equal(guard.busy(), false);
    assert.deepEqual(heard, [true, false]);
    assert.equal(timers.pending(), 0);
  }
  // A wait that ended at its timeout is said as a call with no answer: status 0, so each surface offers Try again.
  {
    assert.deepEqual(timedOutRefusal(135_000), { adapter: false, code: "timeout", message: "No answer within 135 s.", parameters: {}, status: 0 });
    assert.ok(WAIT_TIMEOUT_MS > CALL_TIMEOUT_MS, "a call's own deadline answers before the guard's");
    const words = englishBoardWords;
    const names = { work: { Table: "Work orders", table: "work orders" }, resources: { Table: "Resources", table: "resources" }, workItem: { Table: "Work order", table: "work order" } } as unknown as RunNames;
    assert.equal(sayRefusal(timedOutRefusal(1000), "start", words, names, String, (name) => name).action, "retry", "the run's start offers Try again");
    assert.equal(saySaveRefusal(timedOutRefusal(1000), "check", words, names, () => undefined, (name) => name).action, "retry", "Apply offers Try again");
  }
  // Every server call ends its wait: past the platform's 2 minutes, a call with no answer is answered as no answer.
  {
    assert.ok(CALL_TIMEOUT_MS > 120_000);
    const timers = handTimers();
    const never = withDeadline(() => new Promise<ActionAnswer>(() => undefined), 130_000, timers);
    const errors: unknown[] = [];
    const log = console.error;
    console.error = (...args: unknown[]): void => void errors.push(args[0]);
    const answer = never({ name: "chr_AdapterApply", parameters: {} });
    timers.fire();
    const said = await answer;
    console.error = log;
    assert.deepEqual([said.ok, said.status, said.error?.code], [false, 0, "timeout"]);
    assert.match(String(errors[0]), /chr_AdapterApply gave no answer within 130 s/, "the cause is logged");
    // A call that answers in time is the call's own answer, and leaves no timer.
    const timers2 = handTimers();
    const quick = withDeadline(async () => ({ ok: true, outputs: { a: 1 }, status: 200 }), 130_000, timers2);
    assert.deepEqual(await quick({ name: "chr_AdapterRead", parameters: {} }), { ok: true, outputs: { a: 1 }, status: 200 });
    assert.equal(timers2.pending(), 0);
  }
  console.log("busyAction tests passed");
})().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
