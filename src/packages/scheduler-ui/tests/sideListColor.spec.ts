import * as assert from "node:assert/strict";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BoardLocaleProvider } from "../src/boardLocale";
import { createPreferenceStore } from "../src/preferences";
import type { SchedulerUiEvent } from "../src/types";
import { UnscheduledPanel } from "../src/UnscheduledPanel";

/*
 * Two optional inputs for a host that colours work by a record's colour (the board on a scheduler's record):
 * - UnscheduledPanel.itemColors fills a side-list item with its event's colour, with text that reads on it;
 * - the preference store keeps what the planner colours by (colorBy).
 * A host that passes neither draws and keeps what it did before: the side list's markup with coloured events and no
 * itemColors is the markup of the same events with no colour, compared whole.
 */
// The server render has no layout effects to run: their warning is not this test's subject.
const warn = console.error;
console.error = (...args: unknown[]): void => {
  if (!String(args[0]).includes("useLayoutEffect does nothing on the server")) warn(...args);
};

const window = { end: new Date(2026, 10, 9), start: new Date(2026, 10, 2) };
const plain: SchedulerUiEvent[] = [
  { end: new Date(2026, 10, 3, 12), id: "open-1", resourceId: "nobody", start: new Date(2026, 10, 3, 9), status: "needsCover", title: "WO-1" },
  { end: new Date(2026, 10, 4, 12), id: "open-2", resourceId: "nobody", start: new Date(2026, 10, 4, 9), status: "needsCover", title: "WO-2" },
];
// A deep fill and a pale one; the second item has none.
const coloured: SchedulerUiEvent[] = [{ ...plain[0]!, color: "#0f6cbd" }, plain[1]!];
const pale: SchedulerUiEvent[] = [{ ...plain[0]!, color: "#ffe9a8" }, plain[1]!];
const render = (events: SchedulerUiEvent[], more: { itemColors?: boolean } = {}): string => renderToStaticMarkup(React.createElement(BoardLocaleProvider, { hourFormat: "24", children: React.createElement(UnscheduledPanel, { events, window, ...more }) }));

const before = render(plain);
// Absent: an event's colour changes nothing in the side list, as before this input existed.
assert.equal(render(coloured), before, "no itemColors: the side list as it was, whatever colour an event carries");
assert.ok(!before.includes("data-on-color") && !before.includes("background"));
// With the input and no colour on any event: the same markup too.
assert.equal(render(plain, { itemColors: true }), before, "itemColors with no coloured event draws nothing more");

const filled = render(coloured, { itemColors: true });
assert.equal((filled.match(/data-on-color/g) ?? []).length, 1, "the coloured item alone is filled");
assert.match(filled, /data-event-id="open-1"[^>]*style="background:#0f6cbd;color:var\(--csui-text-static-inverted\)"/, "a deep fill takes light text");
assert.match(render(pale, { itemColors: true }), /data-event-id="open-1"[^>]*style="background:#ffe9a8;color:var\(--csui-text-static\)"/, "a pale fill takes dark text");
assert.doesNotMatch(filled, /data-event-id="open-2"[^>]*style=/, "an item with no colour keeps the stylesheet's");

// ---------------------------------------------------------------- what the planner colours by is kept
const held = new Map<string, string>();
const storage = {
  getItem: (key: string): string | null => held.get(key) ?? null,
  removeItem: (key: string): void => void held.delete(key),
  setItem: (key: string, value: string): void => void held.set(key, value),
};
(globalThis as { localStorage?: unknown }).localStorage = storage;
const store = createPreferenceStore("chrona-sched:v1:user:scheduler-colour");
// A host that saves none loads none, as before.
store.save({ slotMinutes: 30 });
assert.equal("colorBy" in (store.load() ?? {}), false);
store.save({ colorBy: "resource" });
assert.equal(createPreferenceStore("chrona-sched:v1:user:scheduler-colour").load()?.colorBy, "resource");
assert.equal(store.load()?.slotMinutes, 30, "the other kept values stay");
// A value that is no text is no choice.
held.set("chrona-sched:v1:user:scheduler-colour", JSON.stringify({ colorBy: 3, v: 1 }));
assert.equal("colorBy" in (createPreferenceStore("chrona-sched:v1:user:scheduler-colour").load() ?? {}), false);

// ---------------------------------------------------------------- a work item's day and times break between the two only
{
  const at = (hours: number, minutes: number): Date => new Date(2026, 10, 18, hours, minutes);
  const item: SchedulerUiEvent[] = [{ end: at(10, 45), id: "open-3", resourceId: "nobody", start: at(10, 0), status: "needsCover", title: "WO-3" }];
  for (const hourFormat of ["12", "24"] as const) {
    const markup = renderToStaticMarkup(React.createElement(BoardLocaleProvider, { hourFormat, children: React.createElement(UnscheduledPanel, { events: item, window }) }));
    const time = /<span class="chrona-sched__unscheduled-time">(.*?)<\/span>\s*(?=<)/s.exec(markup.replace(/<span class="chrona-sched__unscheduled-date">(.*?)<\/span>/, "[$1]"));
    assert.ok(time, "the side list writes the item's day and times");
    const [, text] = time;
    const shown = /^\[(.*)\] (.*)$/.exec(text ?? "");
    assert.ok(shown, `the day, one normal space, then the times: ${text}`);
    const [, day, range] = shown;
    assert.doesNotMatch(day ?? "", / /, "the day keeps its own spaces as no-break spaces");
    assert.match(day ?? "", / /);
    assert.doesNotMatch(range ?? "", /[ -]/, "no space and no breakable hyphen inside the times");
    assert.equal(range, hourFormat === "12" ? "10am‑10:45am" : "10:00‑10:45", "the times take the no-break hyphen");
  }
}

console.log("side list colour tests passed");
