/**
 * What the board knows of a work item (SchedulerBoard/boardDetails.ts), against the saved answers of chr_AdapterRead
 * in packages/chrona-contracts/cases/adapter: the details read strictly from a page of work, kept with each work
 * item and found by its id, the work card's rows for them, a location as a pin with a link and never as coordinates,
 * and details that are not their shape as a read that fails, never as a work item with none.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { type DetailFormats, detailRows, detailsById, detailsOf, DetailsUnread, mapsUrl, type MapPoint, pointOf, type WorkDetails } from "../SchedulerBoard/boardDetails";
import { DETAIL_IDS, type DetailsOutcome, readWorkDetails, withDetails } from "../SchedulerBoard/boardRead";
import { type ActionCall, type BoardOutcome, readBoard, type ReadRequest, type ReadWork } from "../SchedulerBoard/boardRead";
import { englishBoardWords } from "../SchedulerBoard/boardStrings";

// Compiled into out-unit/ChronaSchedulerBoard/unit; the case files stay in the source tree.
const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(file: string): T => JSON.parse(readFileSync(join(CASES, file), "utf8")) as T;
type Page = Record<string, unknown> & { work?: (Record<string, unknown> & { id: string })[]; workDetails?: (Record<string, unknown> & { id: string; details?: Record<string, unknown> })[] };

const SCHEDULER = "5c1e7c1e-0003-4a00-8000-000000000001";
// The lines every work item is read with up front, and the answer of the part `workDetails` for the same three.
const lines = saved<Page>("read-result/work-lines.json");
const detailed = saved<Page>("read-result/work-details.json");
const resources = saved<Page>("read-result/resources.json");
const ranged = saved<Page>("read-result/work-date-range.json");
const manual = saved<Page>("read-result/work-none-half-dated.json");
const notManual = saved<Record<string, unknown>>("read-fault/unscheduled-in-fixed-date.json");

const done = (page: unknown): ActionAnswer => ({ ok: true, outputs: { ResultJson: JSON.stringify(page) }, status: 200 });
const refused = (fault: unknown): ActionAnswer => ({ error: { code: "400", message: JSON.stringify(fault) }, ok: false, outputs: {}, status: 400 });
/** A server that answers the three parts of a load (the saved resources, this page of work, and "not Manual") and the details asked for. */
function server(work: unknown, details: unknown = detailed): { call: ActionCall; sent: (ReadRequest & Record<string, unknown>)[] } {
  const sent: (ReadRequest & Record<string, unknown>)[] = [];
  const call: ActionCall = async (action: ActionRequest) => {
    const request = JSON.parse(action.parameters.RequestJson as string) as ReadRequest & Record<string, unknown>;
    sent.push(request);
    if ((request.part as string) === "workDetails") {
      return done(details);
    }
    // A load asks the resources for the scheduler’s latest run: Dataverse holds none here.
    return request.part === "resources" ? done(request.latestRun ? { ...(resources as object), latestRun: {} } : resources) : request.part === "work" ? done(work) : refused(notManual);
  };
  return { call, sent };
}
const DATES = { dates: detailed.dates as { first: string; endBefore: string } };
const load = (work: unknown): Promise<BoardOutcome> => readBoard(server(work).call, SCHEDULER, DATES, () => true);
const HELD = { mode: "fixedDate" as const, revision: detailed.revision as string };
/** The details of the rows in view, as the board asks them: for two resources. */
const ROWS = ["5a1e7c1e-0001-4a00-8000-0000000000a1", "5a1e7c1e-0001-4a00-8000-0000000000b2"];
const readDetails = (details: unknown = detailed): Promise<DetailsOutcome> => readWorkDetails(server(lines, details).call, SCHEDULER, DATES.dates, { resources: ROWS }, HELD, () => true);

const words = englishBoardWords;
const formats: DetailFormats = { moment: (instant) => `at ${instant}`, number: (value) => `#${value}` };
const opened: MapPoint[] = [];
const open = (point: MapPoint): void => {
  opened.push(point);
};
const rows = (item: { windowStart?: string; windowEnd?: string; details?: WorkDetails }): ReturnType<typeof detailRows> => detailRows(item, words, formats, open);
const shown = (item: { windowStart?: string; windowEnd?: string; details?: WorkDetails }): string[] =>
  rows(item).map((row) => `${row.icon}${row.rule ? " rule" : ""}${row.wide ? " wide" : ""} ${row.label}: ${row.link ? `<${row.link.label}>` : row.tags ? row.tags.map((tag) => `[${tag.label}]`).join("") : row.value}`);

async function main(): Promise<void> {
  // ---- the load reads every work item's line, and no details: none is shown as read
  const outcome = await load(lines);
  assert.equal(outcome.kind, "read", JSON.stringify(outcome));
  const held = (outcome as Extract<BoardOutcome, { kind: "read" }>).answer.work as readonly ReadWork[];
  assert.equal(held.length, 3);
  assert.ok(held.every((item) => item.detailed === undefined && item.details === undefined && item.travel === undefined), "a line is not detailed until its details are read");
  // A line that carries details or saved travel is another shape: it fails the read, and is never taken as read.
  for (const extra of [{ details: {} }, { travel: "{}" }, { travelUnreadable: true }, { detailed: true }]) {
    const odd = await load({ ...lines, work: (lines.work ?? []).map((item, index) => (index === 0 ? { ...item, ...extra } : item)) });
    assert.match((odd as Extract<BoardOutcome, { kind: "refused" }>).refusal.message, /line carries details or saved travel/);
  }

  // ---- the details of the rows in view: one request, read strictly, joined to the lines by id
  const asked = server(lines);
  const read = await readWorkDetails(asked.call, SCHEDULER, DATES.dates, { resources: ROWS }, HELD, () => true);
  assert.equal(read.kind, "read", JSON.stringify(read));
  assert.deepEqual(asked.sent, [{ dates: DATES.dates, part: "workDetails", resources: ROWS }]);
  const answered = (read as Extract<DetailsOutcome, { kind: "read" }>).details;
  const work = withDetails(held, answered);
  assert.ok(work.every((item) => item.detailed === true));
  const [first, second, third] = work as [ReadWork, ReadWork, ReadWork];
  // A work item the answer does not name keeps its line and stays not detailed; the causes come in full with the details.
  const partly = withDetails(held, answered.slice(0, 1));
  assert.deepEqual(partly.map((item) => item.detailed), [true, undefined, undefined]);
  assert.equal(partly[1], held[1]);
  assert.ok((held[2]?.causes ?? []).length > 0 && (held[2]?.causes ?? []).every((cause) => cause.sentence === undefined), "a line's cause has no sentence");
  assert.ok((third.causes ?? []).length > 0 && third.causes.every((cause) => typeof cause.sentence === "string"), "the details bring each cause's sentence");
  // By id, and every work item of the dates: the request says which, and a list longer than 500 goes in more requests.
  const byId = server(lines);
  await readWorkDetails(byId.call, SCHEDULER, DATES.dates, { ids: [first.id] }, HELD, () => true);
  await readWorkDetails(byId.call, SCHEDULER, { end: "2026-11-17T00:00:00Z", start: "2026-11-16T00:00:00Z" }, { all: true }, HELD, () => true);
  assert.deepEqual(byId.sent, [{ dates: DATES.dates, ids: [first.id], part: "workDetails" }, { part: "workDetails", window: { end: "2026-11-17T00:00:00Z", start: "2026-11-16T00:00:00Z" } }]);
  const many = server(lines);
  const ids = Array.from({ length: DETAIL_IDS + 3 }, (_, index) => `row-${index}`);
  assert.equal((await readWorkDetails(many.call, SCHEDULER, DATES.dates, { resources: ids }, HELD, () => true)).kind, "read");
  assert.deepEqual(many.sent.map((request) => (request.resources as string[]).length), [DETAIL_IDS, 3]);
  // Pages are followed to the last; the same continuation twice, another revision and a refused call end the read.
  let turn = 0;
  const paged: ActionCall = async () => done({ ...detailed, ...((turn += 1) === 1 ? { continuation: "next" } : {}) });
  assert.equal(((await readWorkDetails(paged, SCHEDULER, DATES.dates, { all: true }, HELD, () => true)) as Extract<DetailsOutcome, { kind: "read" }>).details.length, 6);
  const looping = await readWorkDetails(async () => done({ ...detailed, continuation: "next" }), SCHEDULER, DATES.dates, { all: true }, HELD, () => true);
  assert.match((looping as Extract<DetailsOutcome, { kind: "refused" }>).refusal.message, /same continuation twice/);
  const stale = await readWorkDetails(server(lines).call, SCHEDULER, DATES.dates, { all: true }, { ...HELD, revision: "another" }, () => true);
  assert.equal((stale as Extract<DetailsOutcome, { kind: "refused" }>).refusal.code, "stale_revision");
  const down = await readWorkDetails(async () => refused({ code: "service_unavailable", message: "Dataverse didn’t answer." }), SCHEDULER, DATES.dates, { all: true }, HELD, () => true);
  assert.equal(down.kind, "refused");
  assert.equal((await readWorkDetails(server(lines).call, SCHEDULER, DATES.dates, { all: true }, HELD, () => false)).kind, "dropped");

  assert.deepEqual(first.details, {
    excluded: [
      { id: "5a1e7c1e-0001-4a00-8000-0000000000b2", name: "Ben Okafor" },
      { id: "5a1e7c1e-0001-4a00-8000-0000000000c3", name: "Chloe Tan" },
    ],
    location: { latitude: -33.8688, longitude: 151.2093 },
    preferred: [{ id: "5a1e7c1e-0001-4a00-8000-0000000000a1", name: "Ana Ruiz" }],
    priority: 2,
    requiredSkills: [{ skill: "Gas safety" }, { skill: "Boiler service · NSW" }],
    territory: { key: "7e11e7c1-0003-4a00-8000-000000000001", name: "North" },
  });
  // Empty lists are answers ("requires no skill", "prefers no one"), and stay apart from a member the setup has none of.
  assert.deepEqual(second.details, { excluded: [], location: { latitude: -33.8151, longitude: 151.0011 }, preferred: [], requiredSkills: [], territory: { none: "anyResource" } });
  assert.ok(!("priority" in (second.details as WorkDetails)), "no priority is filled in for a record that holds none");
  // The answer holds each different list once, and work items that name one list share it: nothing is copied for a row.
  assert.equal((detailed.resourceLists as unknown[]).length, 3);
  assert.equal(second.details?.preferred, second.details?.excluded, "the one empty list of the answer");
  assert.deepEqual(third.details?.territory, { none: "notReady" });
  assert.ok(!("location" in (third.details as WorkDetails)), "no location for a record whose coordinates can't be read: its causes say why");
  // A load is still the three parts, and nothing else is asked for the details.
  const counted = server(lines);
  await readBoard(counted.call, SCHEDULER, DATES, () => true);
  assert.deepEqual(counted.sent.map((request) => request.part).sort(), ["resources", "unscheduled", "work"]);
  // A mode that maps none: no details, and nothing made up.
  const plain = await load({ ...saved<Page>("read-result/work-fixed-date.json"), continuation: undefined });
  assert.equal(plain.kind, "read", JSON.stringify(plain));
  assert.ok(((plain as Extract<BoardOutcome, { kind: "read" }>).answer.work as readonly ReadWork[]).every((item) => item.details === undefined));
  // Manual reads none of them, so its lines are whole from the start: each is detailed, and no details are asked.
  assert.ok((manual.work ?? []).every((item) => !("details" in item)), "the saved Manual page carries none");
  const manualCall: ActionCall = async (action: ActionRequest) => {
    const request = JSON.parse(action.parameters.RequestJson as string) as ReadRequest;
    return request.part === "resources" ? done({ ...(resources as object), mode: "none", ...(request.latestRun ? { latestRun: {} } : {}) }) : request.part === "work" ? done({ ...manual, continuation: undefined }) : done({ ...saved<Page>("read-result/unscheduled-none.json"), continuation: undefined });
  };
  const byHand = await readBoard(manualCall, SCHEDULER, { dates: manual.dates as { first: string; endBefore: string } }, () => true);
  if (byHand.kind === "read") {
    assert.ok([...(byHand.answer.work ?? []), ...(byHand.answer.unscheduled ?? [])].every((item) => item.detailed === true), "Manual's lines are whole");
  } else {
    assert.equal(byHand.kind, "read", JSON.stringify(byHand));
  }

  // ---- the accessor a check of a drop reads: by the record's id, as the board's bars carry it
  const find = detailsById(work);
  assert.equal(find(first.id), first.details);
  assert.equal(find(`{${first.id.toUpperCase()}}`), first.details, "an id is found whatever its case and braces");
  assert.equal(find("0a1e7c1e-0002-4a00-8000-00000000ffff"), undefined, "a work item the board does not hold has none");
  assert.equal(detailsById([{ id: "a" }])("a"), undefined, "a work item whose setup reads no details has none");

  // ---- details that are not their shape fail the read: never a work item with no details
  const broken = (change: (details: Record<string, unknown>) => Record<string, unknown>): unknown => ({
    ...detailed,
    workDetails: (detailed.workDetails ?? []).map((item, index) => (index === 0 ? { ...item, details: change(item.details ?? {}) } : item)),
  });
  const failure = async (change: (details: Record<string, unknown>) => Record<string, unknown>): Promise<string> => {
    const refusedRead = await readDetails(broken(change));
    assert.equal(refusedRead.kind, "refused", JSON.stringify(refusedRead));
    const refusal = (refusedRead as Extract<DetailsOutcome, { kind: "refused" }>).refusal;
    assert.deepEqual([refusal.code, refusal.part, refusal.adapter], ["bad_answer", "work", false]);
    return refusal.message;
  };
  // An entry with no id, saved travel that is no text, a document beside its unreadable mark, and causes that are no list.
  const entry = (change: Record<string, unknown>): unknown => ({ ...detailed, workDetails: (detailed.workDetails ?? []).map((item, index) => (index === 0 ? { ...item, ...change } : item)) });
  for (const [change, why] of [[{ id: 7 }, /has no id/], [{ travel: 7 }, /saved travel is not text/], [{ travel: "{}", travelUnreadable: true }, /saved travel is not text/], [{ causes: "none" }, /causes are not a list/]] as const) {
    assert.match((((await readDetails(entry(change))) as Extract<DetailsOutcome, { kind: "refused" }>).refusal ?? { message: "" }).message, why);
  }
  assert.equal((await readDetails({ ...detailed, workDetails: undefined })).kind, "refused");
  assert.match(await failure((details) => ({ ...details, requiredSkills: "Gas safety" })), /details cannot be read\. The required skills are not a list/);
  assert.match(await failure((details) => ({ ...details, requiredSkills: [{ source: 0 }] })), /required skills are not a list of skills/);
  assert.match(await failure((details) => ({ ...details, priority: "high" })), /priority is not a number/);
  assert.match(await failure((details) => ({ ...details, territory: { none: "elsewhere" } })), /territory is neither/);
  assert.match(await failure((details) => ({ ...details, territory: { name: "North" } })), /territory is neither/);
  assert.match(await failure((details) => ({ ...details, territory: "North" })), /territory is neither/);
  // The resources come by their list's place: a list on the row, a place the answer holds no list at and a list that is
  // not resources all fail the read, and none is read as "prefers no one".
  assert.match(await failure((details) => ({ ...details, preferred: [{ id: "a", name: "Ana Ruiz" }] })), /not named by their list/);
  assert.match(await failure((details) => ({ ...details, excluded: [] })), /not named by their list/);
  assert.match(await failure((details) => ({ ...details, preferredList: 9 })), /preferred resources name a list the answer does not hold/);
  assert.match(await failure((details) => ({ ...details, excludedList: "0" })), /excluded resources name a list the answer does not hold/);
  const badLists = await readDetails({ ...detailed, resourceLists: [[{ name: "Ana Ruiz" }]] });
  assert.match((badLists as Extract<DetailsOutcome, { kind: "refused" }>).refusal.message, /resources of a list are not a list of resources/);
  assert.equal((await readDetails({ ...detailed, resourceLists: {} })).kind, "refused");
  assert.match(await failure((details) => ({ ...details, location: { latitude: -33.8688 } })), /location is not a latitude and a longitude/);
  assert.match(await failure((details) => ({ ...details, location: { latitude: 91, longitude: 0 } })), /location is not a latitude and a longitude/);
  assert.match(await failure((details) => ({ ...details, location: { latitude: 0, longitude: "151.2" } })), /location is not a latitude and a longitude/);
  assert.match(await failure(() => [] as unknown as Record<string, unknown>), /details are not an object/);
  assert.throws(() => detailsOf(null, []), DetailsUnread);
  assert.throws(() => pointOf({ latitude: Number.NaN, longitude: 0 }, "The location"), DetailsUnread);
  // A member the board does not know yet is left alone: the contract only adds.
  assert.deepEqual(detailsOf({ later: true, priority: 1 }, []), { priority: 1 });
  assert.deepEqual(detailsOf({}, []), {});

  // ---- the work card's rows: each only when the setup has it, in the card's order
  assert.deepEqual(shown(first), [
    "priority rule Priority: #2",
    "territory Territory: [North]",
    "skills wide Required skills: [Gas safety][Boiler service · NSW]",
    "prefers Preferred: [Ana Ruiz]",
    "prohibited Excluded: [Ben Okafor][Chloe Tan]",
    "pin wide Location: <Open in Google Maps>",
  ]);
  // No required skill says so; no territory says so; no one preferred or excluded has no row; the rule is on the first row.
  assert.deepEqual(shown(second), ["territory rule wide Territory: No territory", "skills wide Required skills: None", "pin wide Location: <Open in Google Maps>"]);
  // One of a pair with no partner takes the line, so what follows starts a line of its own: a territory with no priority, one preference with no other.
  assert.deepEqual(shown({ details: { excluded: [{ id: "b", name: "Ben" }], preferred: [{ id: "a", name: "Ana" }], territory: { key: "n", name: "North" } } }), ["territory rule wide Territory: [North]", "prefers Preferred: [Ana]", "prohibited Excluded: [Ben]"]);
  assert.deepEqual(shown({ details: { excluded: [{ id: "b", name: "Ben" }], preferred: [], priority: 1, territory: { key: "n", name: "North" } } }), ["priority rule Priority: #1", "territory Territory: [North]", "prohibited wide Excluded: [Ben]"]);
  assert.deepEqual(shown(third), ["priority rule Priority: #0.5", "territory Territory: No territory", "skills wide Required skills: [Gas safety]"]);
  // The same skill from two sources is one skill to the planner.
  assert.deepEqual(shown({ details: { requiredSkills: [{ skill: "Gas" }, { skill: "Gas" }] } }), ["skills rule wide Required skills: [Gas]"]);
  // The time window (Date range) on the scheduler's clock, whole or not at all: an end that can't be read is among the reasons.
  const window = (ranged.work ?? []).find((item) => typeof item.windowStart === "string" && typeof item.windowEnd === "string") as unknown as { windowStart: string; windowEnd: string };
  assert.ok(window, "the saved Date range page has a work item with a time window");
  assert.deepEqual(shown({ windowEnd: window.windowEnd, windowStart: window.windowStart }), [`window rule wide Time window: at ${window.windowStart}-at ${window.windowEnd}`]);
  assert.deepEqual(shown({ windowStart: window.windowStart }), []);
  assert.deepEqual(detailRows({ windowEnd: "x", windowStart: window.windowStart }, words, { ...formats, moment: (instant) => (instant === "x" ? undefined : instant) }, open), []);
  assert.deepEqual(shown({ details: { priority: 3 }, windowEnd: window.windowEnd, windowStart: window.windowStart }).map((row) => row.split(":")[0]), ["window rule wide Time window", "priority wide Priority"]);
  // Manual reads none of it, and a setup that maps none: no row, so the card is as it was.
  assert.deepEqual(shown({}), []);
  assert.deepEqual(shown({ details: {} }), []);
  assert.deepEqual(shown({ details: { excluded: [], preferred: [] } }), []);

  // ---- a location is a pin and a link, never coordinates
  const place = rows(first).find((row) => row.icon === "pin");
  assert.ok(place?.link);
  assert.equal(place.value, "Open in Google Maps", "for a reader that draws no link: the link's words, not the point");
  // The link says it leaves the app, and its name for a screen reader starts with its section's heading and holds its own words.
  assert.deepEqual([place.link.label, place.link.name, place.link.external], ["Open in Google Maps", "Location: Open in Google Maps, opens in a new tab", true]);
  // The territory's icon is the map; the pin is the location's alone.
  assert.deepEqual(rows(first).filter((row) => row.icon === "pin" || row.icon === "territory").map((row) => [row.icon, row.label]), [["territory", "Territory"], ["pin", "Location"]]);
  for (const row of [...rows(first), ...rows(second), ...rows(third)]) {
    assert.doesNotMatch(JSON.stringify(row), /33\.8|151\.|latitude|longitude/i, `${row.label}: no coordinate is written on the card`);
  }
  // Nothing is opened until the click; the click hands the host the point.
  assert.deepEqual(opened, []);
  place.link.onOpen();
  assert.deepEqual(opened, [{ latitude: -33.8688, longitude: 151.2093 }]);
  // Google Maps at the point: its search address, the point as the query.
  assert.equal(mapsUrl({ latitude: -33.8688, longitude: 151.2093 }), "https://www.google.com/maps/search/?api=1&query=-33.8688,151.2093");
  assert.equal(mapsUrl({ latitude: 52.52, longitude: 13.405 }), "https://www.google.com/maps/search/?api=1&query=52.52,13.405");
  // Plain digits whatever the number: no exponent, no more decimals than a centimetre, no trailing zero.
  assert.equal(mapsUrl({ latitude: 0.0000001, longitude: -0.00000004 }), "https://www.google.com/maps/search/?api=1&query=0.0000001,0");
  assert.equal(mapsUrl({ latitude: 10, longitude: 100 }), "https://www.google.com/maps/search/?api=1&query=10,100");
  assert.equal(mapsUrl({ latitude: 51.123456789, longitude: 0 }), "https://www.google.com/maps/search/?api=1&query=51.1234568,0");

  console.log("board details tests passed");
}

main().catch((problem) => {
  console.error(problem);
  process.exitCode = 1;
});
