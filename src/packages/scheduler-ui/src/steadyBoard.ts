import * as React from "react";

/*
 * The board's own values kept the same objects from one render to the next while what they hold is the same, so a view
 * that is memoised on them (the Roster grid) skips a render that changed nothing it draws. Nothing is held back: a
 * value is kept only when every part of it is the same, and an answer only while what it was made from is the same.
 */

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value) as unknown;
  // A React element is a plain object that is drawn as it was made.
  return (proto === Object.prototype || proto === null) && !("$$typeof" in value);
}

/** Whether two values hold the same: the same value, arrays of the same items, or plain objects whose members hold the same. */
function holdsSame(before: unknown, next: unknown): boolean {
  if (Object.is(before, next)) return true;
  if (Array.isArray(before) && Array.isArray(next)) {
    return before.length === next.length && next.every((item, index) => Object.is(item, before[index]));
  }
  if (isPlainObject(before) && isPlainObject(next)) {
    const keys = Object.keys(next);
    return keys.length === Object.keys(before).length && keys.every((key) => key in before && holdsSame(before[key], next[key]));
  }
  return false;
}

/** The value shown before when the new one holds the same, else the new one. */
export function keepSame<T>(before: T | undefined, next: T): T {
  return before !== undefined && holdsSame(before, next) ? before : next;
}

/** keepSame over a component's renders. */
export function useKeptSame<T>(next: T): T {
  const kept = React.useRef<T | undefined>(undefined);
  kept.current = keepSame(kept.current, next);
  return kept.current;
}

/** One slot's answer for one input: asked again only when the slot or the input is another. */
export class SlotAnswer<I, A> {
  private asked: { readonly slot: (input: I) => A; readonly input: I; readonly answer: A } | undefined;

  of(slot: ((input: I) => A) | undefined, input: I): A | undefined {
    if (!slot) {
      this.asked = undefined;
      return undefined;
    }
    if (this.asked && this.asked.slot === slot && this.asked.input === input) return this.asked.answer;
    const answer = slot(input);
    this.asked = { answer, input, slot };
    return answer;
  }
}

/** SlotAnswer over a component's renders. */
export function useSlotAnswer<I, A>(slot: ((input: I) => A) | undefined, input: I): A | undefined {
  const answers = React.useRef<SlotAnswer<I, A> | undefined>(undefined);
  answers.current ??= new SlotAnswer();
  return answers.current.of(slot, input);
}

/** One function that calls the newest one given: for a handler called on a click or a key, never while drawing. */
export class LatestHandler<A extends unknown[], R> {
  private newest: (...args: A) => R;
  readonly call = (...args: A): R => this.newest(...args);

  constructor(first: (...args: A) => R) {
    this.newest = first;
  }

  set(newest: (...args: A) => R): void {
    this.newest = newest;
  }
}

/** LatestHandler over a component's renders: the same function on every render, calling that render's. */
export function useLatestHandler<A extends unknown[], R>(handler: (...args: A) => R): (...args: A) => R {
  const kept = React.useRef<LatestHandler<A, R> | undefined>(undefined);
  kept.current ??= new LatestHandler(handler);
  kept.current.set(handler);
  return kept.current.call;
}
