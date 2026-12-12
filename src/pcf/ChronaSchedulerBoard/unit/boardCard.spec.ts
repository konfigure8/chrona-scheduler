/**
 * A resource's hover card (SchedulerBoard/boardCard.ts), against the saved exchange of chr_AdapterRead's part
 * `resource` in packages/chrona-contracts/cases/adapter: the request built, the card's rows from the saved answer,
 * what the facts are kept for, one call however often the card opens, and a failed call as a failure the card shows,
 * never as a resource with no skills, no territories or no hours.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { CARD_DAYS, type CardFormats, CardFailure, type CardReason, cardScope, FactsCache, factsBlocks, factsOf, readFacts, reasonText, resourceRequest, type ResourceFacts, type SayCause } from "../SchedulerBoard/boardCard";
import { causeText } from "../SchedulerBoard/boardCauses";
import type { MapPoint } from "../SchedulerBoard/boardDetails";
import { READ_ACTION, type ActionCall, type ReadDates } from "../SchedulerBoard/boardRead";
import { type BoardWords, boardWordsFor, englishBoardWords } from "../SchedulerBoard/boardStrings";

// Compiled into out-unit/ChronaSchedulerBoard/unit; the case files stay in the source tree.
const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(file: string): T => JSON.parse(readFileSync(join(CASES, file), "utf8")) as T;

const SCHEDULER = "5c1e7c1e-0003-4a00-8000-000000000001";
const request = saved<{ part: string; id: string; dates: ReadDates }>("read-request/resource.json");
const answer = saved<{ revision: string; timeZone: string; dates: ReadDates; resource: Record<string, unknown> & { id: string; days: unknown[] } }>("read-result/resource.json");
const DATES = request.dates;
const ID = request.id;

const done = (page: unknown): ActionAnswer => ({ ok: true, outputs: { ResultJson: JSON.stringify(page) }, status: 200 });
const refused = (status: number, message: string): ActionAnswer => ({ error: { code: String(status), message }, ok: false, outputs: {}, status });

/** The board's formats, as the control gives them: an English board on a 24-hour clock in the scheduler's time zone. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (value: number): string => String(value).padStart(2, "0");
const formats: CardFormats = {
  clock: (hours, minutes) => `${two(hours)}:${two(minutes)}`,
  date: (year, month, day) => `${day} ${MONTHS[month - 1]} ${year}`,
  day: (year, month, day) => `${DAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]} ${day} ${MONTHS[month - 1]}`,
  schedulerZone: answer.timeZone,
  zone: (name) => `zone ${name}`,
};
const words = englishBoardWords;
/** A cause in the board's short form, as the control says it (BoardApp): the words a resource's mark uses. */
const sayCauseIn = (language: BoardWords, locale: string): SayCause => (cause) => causeText(cause, language, {}, (name) => name.toLowerCase(), locale);
const sayCause = sayCauseIn(words, "en-GB");
/** The control's German words, read from its resx as the control reads them. */
const germanWords = ((): BoardWords => {
  const xml = readFileSync(join(__dirname, "..", "..", "..", "strings", "SchedulerBoard.1031.resx"), "utf8");
  const texts = new Map([...xml.matchAll(/<data name="([^"]+)"[^>]*>\s*<value>([\s\S]*?)<\/value>/g)].map((found) => [found[1] as string, (found[2] as string).replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&amp;/g, "&")]));
  return boardWordsFor({ resources: { getString: (key: string) => texts.get(key) ?? key } }, 1031);
})();
const opened: MapPoint[] = [];
const openMap = (point: MapPoint): void => {
  opened.push(point);
};
const rowsOf = (facts: ResourceFacts, with_: CardFormats = formats): ReturnType<typeof factsBlocks>["facts"] => {
  const blocks = factsBlocks(facts, words, with_, openMap, sayCause);
  return [...blocks.facts, ...blocks.hours, ...blocks.places];
};
const shown = (facts: ResourceFacts, with_: CardFormats = formats): string[] => rowsOf(facts, with_).map((row) => `${row.label}: ${row.pairs ? row.pairs.map((pair) => (pair.label ? `${pair.label} · ${pair.value}` : pair.value)).join(" | ") : row.tags ? row.tags.map((tag) => tag.label).join(" | ") : row.value}`);
/** A date as the card writes it: its parts joined by no-break spaces, so a line never breaks inside it. */
const whole = (date: string): string => date.replace(/ /g, "\u00a0");

function thrown(run: () => unknown): CardFailure {
  try {
    run();
  } catch (problem) {
    assert.ok(problem instanceof CardFailure, String(problem));
    return problem;
  }
  throw new Error("nothing was thrown");
}

async function main(): Promise<void> {
  // ---- the request: the part, the resource and the dates the board draws, as the saved request.
  assert.deepEqual(resourceRequest(ID, DATES), request);

  // ---- the card's rows from the saved answer: the skills a line each, the territories by meaning, a line a day.
  const facts = factsOf(done(answer), ID, DATES);
  assert.equal(facts.revision, answer.revision);
  assert.deepEqual(shown(facts), [
    `Skills: Gas Safety Board · Boiler service · NORTH (${whole("1 Jan 2025")} – ${whole("1 Jan 2027")}) | Electrical Council · Wiring check · NORTH (from ${whole("1 Jun 2025")}) | B | C1`,
    "Works in: North | South",
    "Prefers: North",
    "Doesn’t work in: East",
    "Availability: Sun 15 Nov · Not available | Mon 16 Nov · 08:00-17:00 | Tue 17 Nov · 08:00-13:00 | Wed 18 Nov · 08:00-17:00 | Thu 19 Nov · 08:00-17:00 | Fri 20 Nov · 08:00-17:00 | Sat 21 Nov · 09:00-13:00",
  ]);
  // The lists are as wide as the card; the territories sit side by side, half the card each, as a shift's short facts do.
  assert.deepEqual(rowsOf(facts).map((row) => row.wide === true), [true, false, false, false, true]);
  // Skills and territories are tags, as a shift's card shows skills; the working hours are a small table, a day to a line.
  assert.deepEqual(rowsOf(facts).map((row) => (row.tags ? "tags" : row.pairs ? "pairs" : "value")), ["tags", "tags", "tags", "tags", "pairs"]);
  // Each section has its icon, and the territories start under a rule that parts them from the skills.
  assert.deepEqual(rowsOf(facts).map((row) => row.icon), ["skills", "territory", "prefers", "prohibited", "calendar"], "Works in takes the map; the pin is a location's alone");
  assert.deepEqual(rowsOf(facts).map((row) => row.rule === true), [false, true, false, false, false]);
  assert.deepEqual(rowsOf({ id: ID, revision: "r", territories: facts.territories }).map((row) => row.rule === true), [false, false, false], "with no skills above, no rule");
  assert.deepEqual(rowsOf(facts)[4]?.pairs?.[0], { label: "Sun 15 Nov", note: "Not a usual working day", tone: "muted", value: "Not available" });
  // A day says why it differs, in the control's own words; a day of usual hours alone has no note.
  assert.equal(rowsOf(facts)[4]?.pairs?.[1]?.note, undefined);
  // A day a source shortens names the source by the customer's own table name and value, with the row's times in the board's format.
  assert.deepEqual(rowsOf(facts)[4]?.pairs?.[2], { label: "Tue 17 Nov", note: "Calendar entries: Leave 13:00-17:00", value: "08:00-13:00" });
  assert.deepEqual(factsBlocks(facts, words, formats, openMap, sayCause).notWorded, [], "every reason of the saved answer is worded here");

  // ---- a day's reason, by its kind, in the user's language: the server's sentence is English and is not shown
  const serverSaid = "The server’s English sentence";
  const reason = (kind: string, more: Partial<CardReason> = {}): CardReason => ({ kind, sentence: serverSaid, ...more });
  const said = (one: CardReason, language: BoardWords = words, with_: CardFormats = formats, locale = "en-GB"): [string, boolean] => {
    const worded = reasonText(one, language, with_, sayCauseIn(language, locale));
    return [worded.text, worded.worded];
  };
  assert.deepEqual(said(reason("notWorkingDay")), ["Not a usual working day", true]);
  assert.deepEqual(said(reason("usualHoursLeftOut")), ["Usual hours left out", true]);
  assert.deepEqual(said(reason("noAvailableRow")), ["No Available row", true]);
  // A source: its table and its deciding value in the customer's own words; a row that takes the whole day has no times.
  assert.deepEqual(said(reason("source", { tableName: "Calendar entries" })), ["Calendar entries", true]);
  assert.deepEqual(said(reason("source", { label: "Shift", tableName: "Calendar entries" })), ["Calendar entries: Shift", true]);
  assert.deepEqual(said(reason("source", { end: "17:00", label: "Leave", start: "13:00", tableName: "Calendar entries" })), ["Calendar entries: Leave 13:00-17:00", true]);
  // The times are in the board's own hour format, not the server's 24-hour clock.
  const twelve: CardFormats = { ...formats, clock: (hours, minutes) => `${hours % 12 === 0 ? 12 : hours % 12}:${two(minutes)} ${hours < 12 ? "AM" : "PM"}` };
  assert.deepEqual(said(reason("source", { end: "17:00", start: "13:00", tableName: "Leave" }), words, twelve), ["Leave 1:00 PM-5:00 PM", true]);
  // A row that can't be read: the board's short form of the cause, as the resource's mark says it.
  assert.deepEqual(said(reason("unreadable", { place: "/resources/availability/1/ends", problem: { code: "value_empty" }, tableName: "Calendar entries" })), ["Availability: no end", true]);
  assert.deepEqual(said(reason("unreadable", { place: "/resources/availability/0", problem: { code: "ends_before_start" } })), ["Availability: ends before it starts", true]);
  assert.deepEqual(
    said(reason("unreadable", { place: "/resources/usualHours/start", problem: { code: "time_does_not_exist", parameters: [{ name: "time", value: "02:30" }, { name: "date", value: "2026-03-29" }] } })),
    ["Clock change: no 02:30 on 29 Mar 2026", true],
  );
  // German, from the control's own resx: every kind in German, and never the server's sentence.
  const germanFormats: CardFormats = { ...formats };
  assert.deepEqual(said(reason("notWorkingDay"), germanWords, germanFormats, "de-DE"), ["Kein üblicher Arbeitstag", true]);
  assert.deepEqual(said(reason("usualHoursLeftOut"), germanWords, germanFormats, "de-DE"), ["Übliche Arbeitszeiten ausgelassen", true]);
  assert.deepEqual(said(reason("noAvailableRow"), germanWords, germanFormats, "de-DE"), ["Keine Zeile mit „Verfügbar“", true]);
  assert.deepEqual(said(reason("source", { end: "17:00", label: "Urlaub", start: "13:00", tableName: "Kalendereinträge" }), germanWords, germanFormats, "de-DE"), ["Kalendereinträge: Urlaub 13:00-17:00", true]);
  const germanUnread = said(reason("unreadable", { place: "/resources/availability/1/ends", problem: { code: "value_empty" } }), germanWords, germanFormats, "de-DE");
  assert.deepEqual(germanUnread, [germanWords.sbs_availabilityNoEnd, true]);
  assert.notEqual(germanWords.sbs_availabilityNoEnd, words.sbs_availabilityNoEnd);
  // A reason the control cannot word is shown with the server's sentence and reported, never dropped: a kind it does not
  // know, a source with no table name, a row that can't be read with no problem or no place, a problem with no short form.
  for (const unknown of [
    reason("somethingNew"),
    reason("source", { label: "Leave" }),
    reason("unreadable", { tableName: "Calendar entries" }),
    reason("unreadable", { problem: { code: "value_empty" } }),
    reason("unreadable", { place: "/resources/availability/0/starts", problem: { code: "a_code_of_tomorrow" } }),
  ]) {
    assert.deepEqual(said(unknown), [serverSaid, false], JSON.stringify(unknown));
  }
  const unworded = factsBlocks(
    { days: [{ available: [], date: "2026-11-16", reasons: [reason("somethingNew"), reason("notWorkingDay"), reason("unreadable", { place: "/resources/availability/0/starts", problem: { code: "a_code_of_tomorrow" } })], result: "cannotRead" }], id: ID, revision: "r" },
    words,
    formats,
    openMap,
    sayCause,
  );
  assert.equal(unworded.hours[0]?.pairs?.[0]?.note, `${serverSaid} · Not a usual working day`, "the server's sentence stands in, once, beside the reasons the control words");
  assert.deepEqual(unworded.notWorded, ["somethingNew", "unreadable (a_code_of_tomorrow)"], "and the board is told, to log it");
  // A German board's card of the saved answer holds no sentence of the server's.
  const germanCard = JSON.stringify(factsBlocks(facts, germanWords, formats, openMap, sayCauseIn(germanWords, "de-DE")).hours);
  assert.match(germanCard, /Kein üblicher Arbeitstag/);
  assert.doesNotMatch(germanCard, /Not a usual working day|Usual hours/);
  // A reason that is not its shape fails the read; it is not shown as a day with no reason.
  assert.match(thrown(() => factsOf(done({ ...answer, resource: { ...answer.resource, days: [{ available: [], date: "2026-11-15", reasons: [{ kind: "source", sentence: "x", start: "noon" }], result: "notAvailable" }] } }), ID, DATES)).message, /A day of the answer/);
  assert.match(thrown(() => factsOf(done({ ...answer, resource: { ...answer.resource, days: [{ available: [], date: "2026-11-15", reasons: [{ kind: "source", sentence: "x", tableName: 7 }], result: "notAvailable" }] } }), ID, DATES)).message, /A day of the answer/);
  assert.deepEqual(rowsOf(facts)[4]?.pairs?.[1], { label: "Mon 16 Nov", value: "08:00-17:00" });
  // Two blocks, each under its own rule as the work card parts its blocks: what the resource is, then its working hours.
  const blocks = factsBlocks(facts, words, formats, openMap, sayCause);
  assert.deepEqual(blocks.facts.map((row) => row.label), ["Skills", "Works in", "Prefers", "Doesn’t work in"]);
  assert.deepEqual(blocks.hours.map((row) => row.label), ["Availability"]);
  assert.deepEqual(factsBlocks({ ...facts, daysTimeZone: "Europe/London" }, words, formats, openMap, sayCause).hours.map((row) => row.label), ["Time zone", "Availability"]);

  // ---- where the day starts and ends: a pin with a link, never coordinates (Matt 2026-11-18)
  // The saved answer of a setup with no coordinates has no location, and the card no such row.
  assert.deepEqual([facts.startLocation, facts.endLocation, blocks.places.length], [undefined, undefined, 0]);
  const located = saved<typeof answer>("read-result/resource-locations.json");
  const both = factsOf(done(located), ID, DATES);
  assert.deepEqual([both.startLocation, both.endLocation], [{ latitude: -33.8688, longitude: 151.2093 }, { latitude: -33.9173, longitude: 151.2313 }]);
  const places = factsBlocks(both, words, formats, openMap, sayCause).places;
  // With an end location of its own: two rows, each named. The rows are the last block of the card.
  assert.deepEqual(places.map((row) => [row.icon, row.label, row.link?.label, row.value, row.wide]), [
    ["pin", "Start location", "Open in Google Maps", "Open in Google Maps", true],
    ["pin", "End location", "Open in Google Maps", "Open in Google Maps", true],
  ]);
  // Two links with the same words on one card: each is named by its section's heading first, and says it opens in a
  // new tab; the name holds the link's own words, and the link carries the Open icon.
  assert.deepEqual(places.map((row) => [row.link?.name, row.link?.external]), [
    ["Start location: Open in Google Maps, opens in a new tab", true],
    ["End location: Open in Google Maps, opens in a new tab", true],
  ]);
  assert.deepEqual(factsBlocks(both, germanWords, formats, openMap, sayCause).places.map((row) => row.link?.name), [
    "Startort: In Google Maps öffnen, wird in neuem Tab geöffnet",
    `${germanWords.sbc_endLocation}: In Google Maps öffnen, wird in neuem Tab geöffnet`,
  ]);
  // With a start alone (the day ends where it starts): one row, "Location".
  const { endLocation: _end, ...startOnly } = both;
  assert.deepEqual(factsBlocks(startOnly, words, formats, openMap, sayCause).places.map((row) => [row.label, row.link?.name]), [["Location", "Location: Open in Google Maps, opens in a new tab"]]);
  // No coordinate is written anywhere on the card; the click hands the host the point, and nothing is opened before it.
  assert.doesNotMatch(JSON.stringify(factsBlocks(both, words, formats, openMap, sayCause)), /33\.|151\.|latitude|longitude/i);
  assert.deepEqual(opened, []);
  places[1]?.link?.onOpen();
  assert.deepEqual(opened, [{ latitude: -33.9173, longitude: 151.2313 }]);
  // A location that is no point is a failure the card shows, never a resource with no location.
  assert.match(thrown(() => factsOf(done({ ...located, resource: { ...located.resource, startLocation: { latitude: "south" } } }), ID, DATES)).message, /start location is not a latitude and a longitude/);
  assert.match(thrown(() => factsOf(done({ ...located, resource: { ...located.resource, endLocation: { latitude: 0, longitude: 181 } } }), ID, DATES)).message, /end location is not a latitude and a longitude/);
  // A date never breaks: its parts are joined by no-break spaces, in the board's own format, whatever the language's
  // date looks like; around a range's dash the line may still break.
  const dated = (blocks.facts[0]?.tags ?? []).map((tag) => tag.label).filter((line) => /\d{4}/.test(line));
  assert.equal(dated.length, 2);
  for (const line of dated) assert.doesNotMatch(line, /\d \S+ \d{4}|\d \S+\u00a0\d{4}|\d\u00a0\S+ \d{4}/, line);
  assert.match(dated[0] as string, /\d{4} – \d/, "the range's dash keeps its spaces");
  const german: CardFormats = { ...formats, date: (year, month, day) => `${day}. ${MONTHS[month - 1]}. ${year}` };
  assert.deepEqual(shown({ id: ID, revision: "r", skills: [{ skill: "Kran", validity: { from: "2026-01-05", kind: "dated", to: "2026-11-30" } }] }, german), ["Skills: Kran (5.\u00a0Jan.\u00a02026 – 30.\u00a0Nov.\u00a02026)"]);
  // The days are on the scheduler's clock here, so no time zone row; on a resource's own clock, the zone is named.
  assert.deepEqual(shown({ ...facts, daysTimeZone: "Europe/London" }).slice(-2, -1), ["Time zone: zone Europe/London"]);

  // ---- only the parts the scheduler's setup has: a part the answer does not carry has no row.
  assert.deepEqual(shown({ id: ID, revision: "r" }), []);
  assert.deepEqual(shown({ id: ID, revision: "r", skills: facts.skills }).map((row) => row.split(":")[0]), ["Skills"]);
  // A part the setup has and the resource has none of says so; it is not left out.
  assert.deepEqual(shown({ id: ID, revision: "r", skills: [] }), ["Skills: No skills"]);
  assert.deepEqual(
    shown({ id: ID, revision: "r", territories: { meanings: [{ meaning: "worksIn", state: "nothing", territories: [] }, { meaning: "prefers", state: "nothing", territories: [] }], noWorksIn: "anywhere" } }),
    ["Works in: Anywhere"],
    "a meaning the resource has no territory of at all has no row: only Works in says what none means",
  );
  assert.deepEqual(
    shown({ id: ID, revision: "r", territories: { meanings: [{ meaning: "worksIn", state: "named", territories: [{ name: "North" }] }, { meaning: "prefers", state: "nothing", territories: [] }, { meaning: "doesntWorkIn", state: "nothing", territories: [] }] } }),
    ["Works in: North"],
  );
  // Preferred territories that are there and do not apply are not "none at all": the row says none is left.
  assert.deepEqual(
    shown({ id: ID, revision: "r", territories: { meanings: [{ meaning: "worksIn", state: "named", territories: [{ name: "North" }] }, { meaning: "prefers", state: "notApplied", territories: [] }] } }),
    ["Works in: North", "Prefers: No territory"],
  );
  assert.deepEqual(shown({ id: ID, revision: "r", territories: { meanings: [{ meaning: "worksIn", state: "nothing", territories: [] }], noWorksIn: "noWorkWithTerritory" } }), ["Works in: No work with a territory"]);
  assert.deepEqual(shown({ id: ID, revision: "r", territories: { meanings: [{ meaning: "worksIn", state: "doesntWorkInWins", territories: [] }] } }), ["Works in: No territory"]);
  // The same skill from two sources is one skill; a skill held to a date says the date.
  assert.deepEqual(
    shown({ id: ID, revision: "r", skills: [{ skill: "B" }, { skill: "B" }, { skill: "Crane", validity: { kind: "dated", to: "2026-11-30" } }, { skill: "Lift", validity: { kind: "always" } }] }),
    [`Skills: B | Crane (to ${whole("30 Nov 2026")}) | Lift`],
  );

  // ---- the working hours: at most seven days, then how many more; a day that can't be read says so; a 12-hour clock.
  type Day = NonNullable<ResourceFacts["days"]>[number];
  const day = (date: string, result: Day["result"], ...times: [string, string][]): Day[] => [{ available: times.map(([start, end]) => ({ end, start })), date, reasons: [], result }];
  const month = Array.from({ length: 30 }, (_, index) => day(`2026-11-${two(index + 1)}`, "available", ["08:00", "12:00"], ["13:00", "24:00"])).flat();
  const long = shown({ days: month, id: ID, revision: "r" })[0] as string;
  assert.equal(long.split(" | ").length, CARD_DAYS + 1);
  assert.ok(long.startsWith("Availability: Sun 1 Nov · 08:00-12:00, 13:00-24:00 | "), long);
  assert.ok(long.endsWith(" | and 23 more days"), long);
  assert.ok((shown({ days: month.slice(0, 8), id: ID, revision: "r" })[0] as string).endsWith(" | and 1 more day"));
  assert.ok(!(shown({ days: month.slice(0, 7), id: ID, revision: "r" })[0] as string).includes("more"));
  assert.deepEqual(shown({ days: day("2026-11-19", "cannotRead"), id: ID, revision: "r" }), ["Availability: Thu 19 Nov · Can’t be read"]);
  assert.deepEqual(shown({ days: day("2026-11-21", "notAvailable"), id: ID, revision: "r" }), ["Availability: Sat 21 Nov · Not available"]);

  // ---- what the facts are kept for: the setup's revision, the dates, and the resources the board holds.
  assert.equal(cardScope("rev", DATES, 1), `rev|${DATES.first}|${DATES.endBefore}|1`);
  assert.notEqual(cardScope("rev", DATES, 1), cardScope("other", DATES, 1));
  assert.notEqual(cardScope("rev", DATES, 1), cardScope("rev", { ...DATES, endBefore: "2026-12-01" }, 1));
  assert.notEqual(cardScope("rev", DATES, 1), cardScope("rev", DATES, 2));

  // ---- one call for a resource, however often its card opens; another scope asks again.
  const sent: ActionRequest[] = [];
  const call: ActionCall = async (action) => {
    sent.push(action);
    return done(answer);
  };
  const cache = new FactsCache();
  const scope = cardScope(answer.revision, DATES, 1);
  const load = (): Promise<ResourceFacts> => readFacts(call, SCHEDULER, ID, DATES, answer.revision);
  assert.equal(cache.known(scope, ID), undefined);
  const [first, second] = await Promise.all([cache.ask(scope, ID, load), cache.ask(scope, ID, load)]);
  assert.equal(first, second);
  assert.equal(sent.length, 1, "two cards that open together wait for one call");
  assert.deepEqual({ name: sent[0]?.name, scheduler: sent[0]?.parameters.CalendarId, request: JSON.parse(String(sent[0]?.parameters.RequestJson)) as unknown }, { name: READ_ACTION, request, scheduler: SCHEDULER });
  assert.equal(cache.known(scope, ID), first);
  await cache.ask(scope, ID, load);
  assert.equal(sent.length, 1, "a card that opens again makes no call");
  // The board read its resources again (a record was open): the facts are asked for again.
  const next = cardScope(answer.revision, DATES, 2);
  assert.equal(cache.known(next, ID), undefined);
  await cache.ask(next, ID, load);
  assert.equal(sent.length, 2);
  // The earlier scope's facts are gone with it: nothing of other dates or another revision is shown.
  assert.equal(cache.known(scope, ID), undefined);

  // ---- a failed call: a failure, never facts; it is not kept, so the next ask calls again.
  let fail = true;
  let calls = 0;
  const flaky: ActionCall = async () => {
    calls += 1;
    return fail ? refused(503, "The server is busy.") : done(answer);
  };
  const again = new FactsCache();
  const flakyLoad = (): Promise<ResourceFacts> => readFacts(flaky, SCHEDULER, ID, DATES, answer.revision);
  await assert.rejects(again.ask(scope, ID, flakyLoad), (problem: unknown) => problem instanceof CardFailure && /refused \(503\): The server is busy\./.test(problem.message) && !problem.stale);
  assert.equal(again.known(scope, ID), undefined, "a failed call leaves no facts");
  fail = false;
  assert.deepEqual(shown(await again.ask(scope, ID, flakyLoad)), shown(facts));
  assert.equal(calls, 2, "Try again makes the call again");

  // ---- an answer that is not the one asked for, or that cannot be read, is a failure: nothing is filled in.
  assert.match(thrown(() => factsOf(refused(0, "Failed to fetch"), ID, DATES)).message, /refused \(0\): Failed to fetch/);
  assert.match(thrown(() => factsOf({ ok: true, outputs: {}, status: 200 }, ID, DATES)).message, /no ResultJson/);
  assert.match(thrown(() => factsOf({ ok: true, outputs: { ResultJson: "{" }, status: 200 }, ID, DATES)).message, /not JSON/);
  assert.match(thrown(() => factsOf(done({ ...answer, resource: undefined }), ID, DATES)).message, /not the resource asked for/);
  assert.match(thrown(() => factsOf(done(answer), "another-id", DATES)).message, /not the resource asked for/);
  assert.match(thrown(() => factsOf(done(answer), ID, { ...DATES, first: "2026-11-01" })).message, /other dates/);
  assert.match(thrown(() => factsOf(done({ ...answer, resource: { ...answer.resource, skills: "none" } }), ID, DATES)).message, /skills are not a list/);
  assert.match(thrown(() => factsOf(done({ ...answer, resource: { ...answer.resource, days: [{ available: [], date: "2026-11-15", result: "maybe" }] } }), ID, DATES)).message, /A day of the answer/);
  // A meaning the control does not know is not shown under another meaning's name.
  assert.match(
    thrown(() => factsOf(done({ ...answer, resource: { ...answer.resource, territories: { meanings: [{ meaning: "visits", state: "named", territories: [] }] } } }), ID, DATES)).message,
    /territory meaning/,
  );
  // An answer of another revision than the board holds is stale: the board reads again.
  await assert.rejects(readFacts(call, SCHEDULER, ID, DATES, "an-older-revision"), (problem: unknown) => problem instanceof CardFailure && problem.stale);

  console.log("board card tests passed");
}

main().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
