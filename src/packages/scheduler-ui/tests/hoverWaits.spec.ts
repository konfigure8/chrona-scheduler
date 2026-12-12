/**
 * The hover cards' two waits (src/hoverWaits.ts), on a clock of the test's own: a card that holds something to click
 * stays a moment after the pointer leaves its item, and the end of that moment closes that card alone. It never
 * cancels the card of the item the pointer went on to (the race fixed in S12h, which every host whose cards hold an
 * action runs into: a mark's action, a pencil, a link).
 */
import * as assert from "node:assert/strict";

import { HoverWaits, type HoverClock } from "../src/hoverWaits";

/** A clock that runs when the test says so. */
function testClock(): HoverClock & { readonly advance: (ms: number) => void; readonly pending: () => number } {
  let now = 0;
  let next = 1;
  const waits = new Map<number, { readonly at: number; readonly run: () => void }>();
  return {
    advance: (ms) => {
      const until = now + ms;
      for (;;) {
        const due = [...waits.entries()].filter(([, wait]) => wait.at <= until).sort((first, second) => first[1].at - second[1].at)[0];
        if (!due) {
          break;
        }
        waits.delete(due[0]);
        now = due[1].at;
        due[1].run();
      }
      now = until;
    },
    clear: (handle) => {
      waits.delete(handle as number);
    },
    pending: () => waits.size,
    set: (run, ms) => {
      const id = next++;
      waits.set(id, { at: now + ms, run });
      return id;
    },
  };
}

const OPEN_MS = 250;
const GRACE_MS = 300;
let checks = 0;
const check = (run: () => void): void => {
  run();
  checks += 1;
};

// ---- from a card with something to click to the next item: the first card closes, and the next one opens
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  // The pointer leaves the item of the open card A (it holds a link) and comes onto the item B within the moment.
  waits.leave(() => log.push("close A"), GRACE_MS);
  clock.advance(100);
  waits.open(() => {
    // As the surface opens a card: the card that was about to close does not take this one with it.
    waits.keep();
    log.push("open B");
  }, OPEN_MS);
  // B's card opens at 350 ms; A's wait ends at 300 ms, and closes A alone.
  clock.advance(200);
  assert.deepEqual(log, ["close A"], "the wait's end closes the open card");
  assert.equal(clock.pending(), 1, "and leaves the next item's card waiting to open");
  clock.advance(50);
  assert.deepEqual(log, ["close A", "open B"], "the next item's card opens");
  assert.equal(clock.pending(), 0);
});

// ---- the next item's card opens before the wait ends: it takes the open card's place, and the wait closes nothing
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.leave(() => log.push("close"), GRACE_MS);
  waits.open(() => {
    waits.keep();
    log.push("open B");
  }, OPEN_MS);
  clock.advance(1000);
  assert.deepEqual(log, ["open B"], "a card that opened in the open card's place is not closed by the old card's wait");
});

// ---- the pointer reaches the card: it stays
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.leave(() => log.push("close"), GRACE_MS);
  clock.advance(200);
  waits.keep();
  clock.advance(1000);
  assert.equal(log.join(), "");
  // It leaves the card again: the wait starts anew, whole.
  waits.leave(() => log.push("close"), GRACE_MS);
  clock.advance(299);
  assert.equal(log.join(), "");
  clock.advance(1);
  assert.equal(log.join(), "close");
});

// ---- a card that was about to open for the item the pointer just left does not open
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.open(() => log.push("open"), OPEN_MS);
  waits.leave(() => log.push("close"), GRACE_MS);
  clock.advance(1000);
  assert.deepEqual(log, ["close"]);
});

// ---- one wait to close at a time: a second leave does not start it again, so the card never outstays the moment
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.leave(() => log.push("first"), GRACE_MS);
  clock.advance(200);
  waits.leave(() => log.push("second"), GRACE_MS);
  clock.advance(100);
  assert.deepEqual(log, ["first"]);
  clock.advance(1000);
  assert.deepEqual(log, ["first"]);
});

// ---- one card waits to open at a time: the pointer went on to another item
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.open(() => log.push("A"), OPEN_MS);
  clock.advance(100);
  waits.open(() => log.push("B"), OPEN_MS);
  clock.advance(1000);
  assert.deepEqual(log, ["B"]);
});

// ---- clear: a menu, a drag or a dialog takes over, and neither wait does anything after it
check(() => {
  const clock = testClock();
  const waits = new HoverWaits(clock);
  const log: string[] = [];
  waits.leave(() => log.push("close"), GRACE_MS);
  waits.open(() => log.push("open"), OPEN_MS);
  waits.clear();
  assert.equal(clock.pending(), 0);
  clock.advance(1000);
  assert.deepEqual(log, []);
  // Cleared twice, kept with nothing to keep: nothing to do.
  waits.clear();
  waits.keep();
  waits.cancelOpen();
});

console.log(`hoverWaits.spec: ${checks} checks passed`);
