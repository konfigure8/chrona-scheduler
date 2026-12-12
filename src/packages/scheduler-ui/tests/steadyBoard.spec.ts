import * as assert from "node:assert/strict";

import { keepSame, LatestHandler, SlotAnswer } from "../src/steadyBoard";

/*
 * The board keeps its state, its words and each slot's answer the same objects while they hold the same
 * (SchedulerSurface, steadyBoard.ts), so the memoised Roster grid skips a render that changed nothing it draws.
 */
const events = [{ id: "a" }, { id: "b" }];
const window = { end: new Date(2026, 10, 9), start: new Date(2026, 10, 2) };
const expand = (): void => undefined;
const board = { events, reviewing: false, sidePanel: { collapsed: false, expand }, solveProgress: undefined, window };

// Nothing changed: the same object, though every render builds a new one.
assert.equal(keepSame(board, { ...board, sidePanel: { collapsed: false, expand } }), board, "a board state that holds the same is the one before");
assert.equal(keepSame(board, { ...board, events: [...events] }), board, "a list of the same shifts is the list before");
assert.equal(keepSame(undefined, board), board, "the first render's is its own");

// A drawn input changed: the new one, with the new answer.
const moved = [{ id: "a" }, events[1] as { id: string }];
const savedDrag = keepSame(board, { ...board, events: moved });
assert.notEqual(savedDrag, board, "a saved drag's shifts make a new board state");
assert.equal(savedDrag.events, moved, "it carries the saved shifts");
assert.notEqual(keepSame(board, { ...board, reviewing: true }), board, "a proposal under review makes a new board state");
assert.notEqual(keepSame(board, { ...board, sidePanel: { collapsed: true, expand } }), board, "a folded side list makes a new one");
const month = { end: new Date(2026, 11, 1), start: new Date(2026, 10, 1) };
assert.notEqual(keepSame(board, { ...board, window: month }), board, "the Month view's window makes a new one");
assert.deepEqual(keepSame<Record<string, number>>({ a: 1 }, { a: 1, b: 2 }), { a: 1, b: 2 }, "a member added is a change");
assert.deepEqual(keepSame<Record<string, number>>({ a: 1, b: 2 }, { a: 1 }), { a: 1 }, "a member gone is a change");
const words = { close: "Close", next: "Next" };
assert.equal(keepSame(words, { ...words }), words, "the board's words, merged again with the same, are the ones before");
assert.notEqual(keepSame(words, { ...words, next: "Weiter" }), words, "another word is a change");

// A slot's answer: asked again only for another slot or another board state.
let asked = 0;
const roster = (state: typeof board): { readonly events: number } => {
  asked += 1;
  return { events: state.events.length };
};
const answers = new SlotAnswer<typeof board, { readonly events: number }>();
const first = answers.of(roster, board);
assert.deepEqual(first, { events: 2 }, "the slot's own answer");
assert.equal(answers.of(roster, board), first, "the same slot and board: the answer before");
assert.equal(asked, 1, "and the slot is not asked again");
const afterDrag = answers.of(roster, savedDrag);
assert.equal(asked, 2, "a new board state asks the slot again");
assert.notEqual(afterDrag, first);
const otherSlot = (state: typeof board): { readonly events: number } => ({ events: state.events.length + 1 });
assert.deepEqual(answers.of(otherSlot, savedDrag), { events: 3 }, "a new slot (the extension made again) is asked");
assert.equal(answers.of(undefined, savedDrag), undefined, "no slot, no answer");
assert.deepEqual(answers.of(roster, savedDrag), { events: 2 }, "a slot back after none is asked again");
assert.equal(asked, 3);

// A handler: one function over the renders, calling the newest.
const said: string[] = [];
const handler = new LatestHandler((id: string) => said.push(`first ${id}`));
const call = handler.call;
call("a");
handler.set((id: string) => said.push(`second ${id}`));
assert.equal(handler.call, call, "the same function after a render");
call("b");
assert.deepEqual(said, ["first a", "second b"], "it calls the newest handler");

console.log("steady board tests passed");
