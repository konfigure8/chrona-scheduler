import * as assert from "node:assert/strict";

import { allowVerdict, createMisfitMemo, createRestingCheck, DRAG_CHECK_REST_MS, dragTargetKey, type ChangeVerdict, type RestTimers } from "../src/interactions";

/*
 * The check of a drag's target runs once the pointer has rested on it (Matt 2026-11-26: "don't evalate every cell
 * dragged across, use a debounce timeout so only eval rules after that debounce timeout"). The three layouts aim
 * through this one helper; the drop checks its own target and never asks here.
 */

/** A clock the spec moves by hand. */
function clock(): RestTimers & { advance: (ms: number) => void; waiting: () => number } {
  let now = 0;
  let next = 1;
  const timers = new Map<number, { at: number; run: () => void }>();
  return {
    advance: (ms) => {
      now += ms;
      for (const [id, timer] of [...timers]) {
        if (timer.at <= now) {
          timers.delete(id);
          timer.run();
        }
      }
    },
    clear: (id) => void timers.delete(id as number),
    set: (run, ms) => {
      timers.set(next, { at: now + ms, run });
      return next++;
    },
    waiting: () => timers.size,
  };
}

const block: ChangeVerdict = { kind: "block", reason: "Missing skill" };
const at = (resourceId: string, hour: number): string => dragTargetKey({ end: new Date(2026, 10, 30, hour + 1), resourceId, start: new Date(2026, 10, 30, hour) });

assert.equal(DRAG_CHECK_REST_MS, 150);
// The same resource and time are one target; another resource, or another time, is another.
assert.equal(at("ana", 9), at("ana", 9));
assert.notEqual(at("ana", 9), at("ben", 9));
assert.notEqual(at("ana", 9), at("ana", 10));

{
  // Crossing 30 targets without resting: no check runs, and no target has a verdict.
  const time = clock();
  const resting = createRestingCheck(DRAG_CHECK_REST_MS, time);
  const checked: string[] = [];
  const shown: ChangeVerdict[] = [];
  const aim = (key: string, verdict: ChangeVerdict = allowVerdict): ChangeVerdict | undefined =>
    resting.aim(key, () => (checked.push(key), verdict), (said) => shown.push(said));
  for (let cell = 0; cell < 30; cell += 1) {
    assert.equal(aim(at("ana", cell % 24) + cell), undefined, "a target not checked yet has no verdict, never allowed");
    time.advance(DRAG_CHECK_REST_MS - 1);
  }
  assert.deepEqual([checked.length, shown.length, time.waiting()], [0, 0, 1]);

  // Resting on the last one: one check, shown once, and the target then answers its verdict with no further check.
  time.advance(1);
  assert.deepEqual([checked.length, shown, time.waiting()], [1, [allowVerdict], 0]);
  assert.equal(aim(checked[0] as string), allowVerdict);
  assert.equal(aim(checked[0] as string), allowVerdict);
  assert.equal(checked.length, 1);

  // Moving on: the next target starts with no verdict, never the one before it.
  assert.equal(aim(at("ben", 9), block), undefined);
  // Small moves inside the same target do not start the rest again, and the latest move's check is the one that runs.
  time.advance(100);
  assert.equal(resting.aim(at("ben", 9), () => (checked.push("latest"), block), (said) => shown.push(said)), undefined);
  time.advance(50);
  assert.deepEqual([checked[checked.length - 1], shown[shown.length - 1]], ["latest", block]);
  assert.equal(aim(at("ben", 9)), block);

  // A changed target cancels the check that waits: it never runs, and never shows on the new target.
  const before = checked.length;
  assert.equal(aim(at("cal", 9), block), undefined);
  time.advance(100);
  assert.equal(aim(at("dee", 9)), undefined);
  time.advance(100);
  assert.equal(checked.length, before, "the cancelled target was never checked");
  time.advance(50);
  assert.deepEqual([checked.length, checked[checked.length - 1], shown[shown.length - 1]], [before + 1, at("dee", 9), allowVerdict]);

  // The drag ends or leaves every target: nothing waits, and nothing is remembered for a later drag.
  assert.equal(aim(at("eve", 9), block), undefined);
  resting.cancel();
  time.advance(1000);
  assert.deepEqual([checked.length, time.waiting()], [before + 1, 0]);
  assert.equal(aim(at("dee", 9)), undefined, "a target left and aimed at again is checked again");
}

{
  // The host hears the target at once, before any check (onDragAim): once per target, not per move, and once when
  // the drag leaves every target.
  const time = clock();
  const resting = createRestingCheck(DRAG_CHECK_REST_MS, time);
  const told: string[] = [];
  const checked: string[] = [];
  const aim = (key: string): ChangeVerdict | undefined =>
    resting.aim(key, () => (checked.push(key), block), () => undefined, () => told.push(key));
  aim(at("ana", 9));
  aim(at("ana", 9));
  assert.deepEqual([told, checked], [[at("ana", 9)], []], "told at once, with no check, and not again for the same target");
  aim(at("ben", 9));
  assert.deepEqual(told, [at("ana", 9), at("ben", 9)]);
  time.advance(DRAG_CHECK_REST_MS);
  assert.deepEqual(checked, [at("ben", 9)], "the check runs for the target rested on only");
  aim(at("ben", 9));
  assert.equal(told.length, 2, "a checked target aimed at again is not a new target");
  let left = 0;
  resting.cancel(() => (left += 1));
  resting.cancel(() => (left += 1));
  assert.equal(left, 1, "leaving is told once, and only when a target was aimed at");
  aim(at("ben", 9));
  assert.equal(told.length, 3, "aimed at again after leaving: told again");
}

{
  // Whether dragged work fits a resource is asked of the rule once for each resource of a drag, with the same answer;
  // other work, or another rule, asks again.
  const asked: string[] = [];
  const fit = { missing: (resource: { id: string; skills: string[] }, work: { needs: string }) => (asked.push(resource.id), resource.skills.includes(work.needs) ? [] : [work.needs]) };
  const ana = { id: "ana", skills: ["lift"] };
  const ben = { id: "ben", skills: [] as string[] };
  const lift = { needs: "lift" };
  const misfit = createMisfitMemo<typeof ana, typeof lift>();
  assert.deepEqual([misfit(fit, lift, ana), misfit(fit, lift, ben), misfit(fit, lift, ana), misfit(fit, lift, ben)], [false, true, false, true]);
  assert.deepEqual(asked, ["ana", "ben"]);
  assert.equal(misfit(fit, { needs: "gas" }, ana), true, "other work is asked again");
  assert.equal(misfit({ missing: () => [] }, lift, ben), false, "another rule is asked again");
  assert.equal(asked.length, 3);
}

console.log("dragRest tests passed");
