import * as assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { COLOR_FIELD, colorByFor, colorsOf, warnedOf } from "../SchedulerBoard/boardColor";
import { resourceMark, workMark } from "../SchedulerBoard/boardCauses";
import { boardSettingsOf, type ReadResource, type ReadWork } from "../SchedulerBoard/boardRead";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";

/*
 * Colour by (Matt 2026-11-17: colour comes from a column): the scheduler's setting counts while the setup sets that
 * table's Colour field, a bar takes the colour the read answered for its work item or for its resource, and a colour
 * that is no hex colour is said and never drawn.
 */

// ---------------------------------------------------------------- the setting
// The scheduler's setting counts while the setup sets that table's Colour field; with the field gone there is no
// colour to draw, and the board draws none.
assert.equal(colorByFor("none", ["work", "resource"]), "none");
assert.equal(colorByFor("work", ["work"]), "work");
assert.equal(colorByFor("resource", ["work", "resource"]), "resource");
assert.equal(colorByFor("resource", ["work"]), "none", "the setup no longer has that field");
assert.equal(colorByFor("work", []), "none");

const words = englishBoardWords;

// ---------------------------------------------------------------- the colours
const warning = { code: "color_not_hex", field: COLOR_FIELD, fixes: ["fillAtRecord"], place: "/x", sentence: "Colour isn’t a hex colour like #0078d4.", warning: true };
const resources: ReadResource[] = [
  { causes: [], color: "#0078d4", id: "R-ANA", status: "ready" },
  { causes: [warning], id: "r-ben", status: "ready" },
  { causes: [], id: "r-chloe", status: "ready" },
];
const work: ReadWork[] = [
  { causes: [], color: "#107c10", id: "W-1", resource: "r-ana", status: "ready" },
  { causes: [warning], id: "w-2", resource: "r-ben", status: "ready" },
  { causes: [], id: "w-3", resource: "r-chloe", status: "ready" },
  { causes: [], color: "#ffb900", id: "w-4", status: "ready" },
  // Assigned to a resource that is no row of the board: its colour is not known here.
  { causes: [], color: "#8764b8", id: "w-5", resource: "r-gone", resourceLeftOut: true, status: "ready" },
];
assert.deepEqual([...colorsOf("none", work, resources).colors], []);
assert.deepEqual([...colorsOf("work", work, resources).colors], [["w-1", "#107c10"], ["w-4", "#ffb900"], ["w-5", "#8764b8"]]);
assert.deepEqual([...colorsOf("resource", work, resources).colors], [["w-1", "#0078d4"]]);
assert.deepEqual(colorsOf("work", work, resources).refused, []);

// A colour that is not "#rrggbb" in lower case is not what the read answers: it is not drawn, and the board is told.
const odd: ReadWork[] = [{ causes: [], color: "red", id: "w-9", status: "ready" }, { causes: [], color: "#ABCDEF", id: "w-10", status: "ready" }];
const refused = colorsOf("work", odd, resources);
assert.deepEqual([...refused.colors], []);
assert.deepEqual(refused.refused, ["w-9", "w-10"]);
assert.deepEqual(colorsOf("resource", [{ causes: [], id: "w-11", resource: "r-odd", status: "ready" }], [{ causes: [], color: "blue", id: "r-odd", status: "ready" }]).refused, ["r-odd"]);

// Who carries the warning, while the board colours by that field: the work item, or the resource whose colour its work takes.
assert.deepEqual([...warnedOf("work", work, resources).work], ["w-2"]);
assert.deepEqual([...warnedOf("work", work, resources).resources], []);
assert.deepEqual([...warnedOf("resource", work, resources).resources], ["r-ben"]);
assert.deepEqual([...warnedOf("resource", work, resources).work], []);
assert.deepEqual([...warnedOf("none", work, resources).work, ...warnedOf("none", work, resources).resources], []);
// A colour the board refused is said the same way.
assert.deepEqual([...warnedOf("work", odd, resources).work], ["w-9", "w-10"]);

// ---------------------------------------------------------------- a warning is no mark
const inText = (name: string): string => name.toLowerCase();
// A ready record with a warning carries no mark, in any mode.
assert.equal(workMark({ causes: [warning], end: "2026-11-16T09:00:00Z", id: "w", start: "2026-11-16T08:00:00Z", status: "ready" }, "fixedDate", words, {}, inText, "en-GB"), undefined);
assert.equal(resourceMark({ causes: [warning], id: "r", status: "ready" }, "fixedDate", words, {}, inText, "en-GB"), undefined);
// A record that is not ready for another cause lists that cause alone: the warning is no reason Auto Schedule skips it.
const empty = { code: "value_empty", field: "latitude", fixes: [], place: "/work/fields/latitude", sentence: "Latitude is empty." };
const marked = workMark({ causes: [empty, warning], end: "2026-11-16T09:00:00Z", id: "w", start: "2026-11-16T08:00:00Z", status: "notReady" }, "fixedDate", words, {}, inText, "en-GB");
assert.deepEqual(marked?.lines, ["No latitude"]);
assert.deepEqual(marked?.notWorded, []);
assert.deepEqual(resourceMark({ causes: [{ ...empty, field: "startLatitude" }, warning], id: "r", status: "notReady" }, "fixedDate", words, {}, inText, "en-GB")?.lines, ["No start latitude"]);

// ---------------------------------------------------------------- the saved exchange
// The contract's case files carry what this file reads: the colour, the warning and the setup's Colour fields.
const cases = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter", "read-result");
const caseOf = (name: string): { board?: unknown; colorFields?: string[]; resources?: ReadResource[]; work?: ReadWork[] } => JSON.parse(readFileSync(join(cases, name), "utf8")) as { board?: unknown; colorFields?: string[]; resources?: ReadResource[]; work?: ReadWork[] };
const savedResources = caseOf("resources-colour.json");
const savedWork = caseOf("work-colour.json");
// The saved answer colours by the work item, and its setup sets both Colour fields.
const savedBoard = boardSettingsOf(savedWork.board);
assert.equal(savedBoard?.colorBy, "work");
assert.equal(colorByFor(savedBoard?.colorBy ?? "none", savedWork.colorFields ?? []), "work");
assert.deepEqual([...colorsOf("work", savedWork.work ?? [], savedResources.resources ?? []).colors.values()], ["#107c10"]);
assert.deepEqual([...colorsOf("resource", savedWork.work ?? [], savedResources.resources ?? []).colors.values()], ["#0078d4"]);
assert.equal(warnedOf("work", savedWork.work ?? [], savedResources.resources ?? []).work.size, 1);
assert.equal(warnedOf("resource", savedWork.work ?? [], savedResources.resources ?? []).resources.size, 1);

console.log("boardColor.spec: ok");
