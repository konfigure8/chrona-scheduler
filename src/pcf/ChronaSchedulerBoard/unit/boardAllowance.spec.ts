/**
 * Chrona Scheduler's Auto Schedule plan on the board and in Scheduler settings (brief S18, part S18.4): the strict
 * readers of the plan (ChronaSchedulerSettings/SchedulerSettings/planHost.ts) held to the saved cases of
 * packages/chrona-contracts (cases/adapter/run-count/allowance-*.json, plan-result/*.json) and their broken variants;
 * the links Start free trial, Subscribe and Plan and billing open; the portal's address read from the environment; the
 * start dialog's line under the counts in each state; and the line over the board's rules (SchedulerBoard/boardAllowance.ts).
 * The server decides the plan: nothing here counts a resource or allows a run.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type RunAllowance,
  allowanceOf,
  autoSchedulePlanOf,
  connectChrona,
  environmentHostOf,
  planFaultOf,
  planLinks,
  portalUrlReader,
  readAutoSchedulePlan,
} from "../../ChronaSchedulerSettings/SchedulerSettings/planHost";
import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { englishDateNames, formatDayLabel } from "@chrona/scheduler-ui";

import { lineKey, lineOf, rememberCount, rememberRefusal, sayCountPlan, sayLine, trialEndDay, trialEnded } from "../SchedulerBoard/boardAllowance";
import type { RunRefusal } from "../SchedulerBoard/boardRun";
import { englishBoardWords as words } from "../SchedulerBoard/boardStrings";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const json = <T>(...path: string[]): T => JSON.parse(readFileSync(join(CASES, ...path), "utf8")) as T;

const table = { Table: "Technicians", table: "technicians" };
const number = (value: number): string => new Intl.NumberFormat("en-US").format(value);
const sayDate = (instant: string): string => `<${instant.slice(0, 10)}>`;
const NOW = Date.parse("2026-11-21T10:00:00Z");
const DAY = 86_400_000;
const days = (fromMs: number, toMs: number): number => Math.round((Math.floor(toMs / DAY) - Math.floor(fromMs / DAY)));

void (async () => {
  // ---------------------------------------------------------------- the readers, against the saved cases
  const free = json<{ allowance: unknown }>("run-count", "allowance-free.json").allowance;
  assert.deepEqual(allowanceOf(free), { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 0, resourcesWithRequest: 2, state: "free", trialUsed: false });
  const over = allowanceOf(json<{ allowance: unknown }>("run-count", "allowance-over-free.json").allowance);
  assert.deepEqual([over?.state, over?.resourcesThisMonth, over?.resourcesWithRequest], ["over_free", 3, 6]);
  // Not its shape: no allowance, never one taken as free.
  for (const broken of [
    undefined,
    null,
    [],
    { ...(free as object), state: "unlimited" },
    { ...(free as object), resourcesThisMonth: -1 },
    { ...(free as object), resourcesWithRequest: 2.5 },
    { ...(free as object), free: 0 },
    { ...(free as object), free: undefined },
    { ...(free as object), trialUsed: undefined },
    { ...(free as object), trialEndsAt: "next week" },
    { ...(free as object), state: "trial" },
    { ...(free as object), portalUrl: "" },
    { ...(free as object), portalUrl: "ftp://portal" },
  ]) {
    assert.equal(allowanceOf(broken), undefined, JSON.stringify(broken));
  }
  // The plan section's read: connected with its month, or not connected with none.
  assert.deepEqual(autoSchedulePlanOf(json("plan-result", "free.json")), {
    allowance: { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 0, resourcesWithRequest: 0, state: "free", trialUsed: false },
    canConnect: true,
    connected: true,
  });
  assert.deepEqual(autoSchedulePlanOf(json("plan-result", "not-connected.json")), { canConnect: false, connected: false });
  for (const broken of [{ canConnect: true, connected: true }, { canConnect: true, connected: false, allowance: free }, { connected: true, allowance: free }, { canConnect: "yes", connected: false }]) {
    assert.equal(autoSchedulePlanOf(broken), undefined, JSON.stringify(broken));
  }

  // The read and Connect, through the action caller as Dataverse answers.
  const asked: ActionRequest[] = [];
  const answering = (answer: ActionAnswer) => (request: ActionRequest): Promise<ActionAnswer> => {
    asked.push(request);
    return Promise.resolve(answer);
  };
  const read = await readAutoSchedulePlan(answering({ ok: true, outputs: { ResultJson: readFileSync(join(CASES, "plan-result", "free.json"), "utf8") }, status: 200 }), "{0F1E2D3C-0000-4000-8000-0000000000AA}");
  assert.ok(read.ok && read.value.connected && read.value.allowance?.state === "free");
  assert.deepEqual(asked[0], { name: "chr_ChronaAutoSchedulePlan", parameters: { CalendarId: "0F1E2D3C-0000-4000-8000-0000000000AA" } });
  const unreadable = await readAutoSchedulePlan(answering({ ok: true, outputs: { ResultJson: "{\"connected\":true,\"canConnect\":true}" }, status: 200 }), "x");
  assert.ok(!unreadable.ok && unreadable.fault.code === "bad_answer");
  // A refusal of the read keeps the adapter's fault with its named parameters (a payment, a timeout).
  const refusedRead = await readAutoSchedulePlan(
    answering({ error: { code: "400", message: JSON.stringify({ code: "forbidden", message: "Chrona couldn’t check your Auto Schedule plan.", parameters: [{ name: "step", value: "session" }, { name: "apiCode", value: "payment_required" }] }) }, ok: false, outputs: {}, status: 400 }),
    "x",
  );
  assert.ok(!refusedRead.ok && refusedRead.fault.adapter && refusedRead.fault.parameters.apiCode === "payment_required");
  assert.deepEqual(planFaultOf({ error: { code: "500", message: "Object reference not set." }, ok: false, outputs: {}, status: 500 }), { adapter: false, code: "500", message: "Object reference not set.", parameters: {}, status: 500 });
  const connected = await connectChrona(answering({ ok: true, outputs: { AccountKey: "k", EnvironmentId: "env-1", Rotated: false }, status: 200 }));
  assert.ok(connected.ok);
  assert.deepEqual(asked[asked.length - 1], { name: "chr_ChronaConnect", parameters: {} });
  const noId = await connectChrona(answering({ ok: true, outputs: {}, status: 200 }));
  assert.ok(!noId.ok && noId.fault.code === "bad_answer");

  // ---------------------------------------------------------------- the links
  // Plan and billing for this environment; Start free trial names Chrona Scheduler's product, as the portal reads it.
  assert.deepEqual(planLinks("https://portal.chrona365.com/", "org.crm6.dynamics.com"), {
    billing: "https://portal.chrona365.com/plan?environment=org.crm6.dynamics.com",
    trial: "https://portal.chrona365.com/plan?environment=org.crm6.dynamics.com&start=trial&product=scheduler",
  });
  assert.deepEqual(planLinks("https://portal.example.test/some/where?x=1#y", undefined), { billing: "https://portal.example.test/plan", trial: "https://portal.example.test/plan?start=trial&product=scheduler" });
  assert.equal(planLinks("portal.chrona365.com", "org"), undefined);
  assert.equal(environmentHostOf("https://ORG.crm6.dynamics.com/"), "org.crm6.dynamics.com");
  assert.equal(environmentHostOf(undefined), undefined);

  // ---------------------------------------------------------------- the portal's address, as the environment holds it
  const DEFINITION = "6f0a0b0c-0000-4000-8000-000000000001";
  const gets: string[] = [];
  const fetchOf = (definitions: unknown, values: unknown, status = 200): typeof fetch =>
    ((url: string) => {
      gets.push(url);
      const body = url.includes("environmentvariabledefinitions") ? definitions : values;
      return Promise.resolve({ ok: status >= 200 && status < 300, status, text: () => Promise.resolve(JSON.stringify(body)) } as Response);
    }) as unknown as typeof fetch;
  const base = (): string => "https://org.crm6.dynamics.com";
  const definitionRow = { defaultvalue: "https://portal.chrona365.com/", environmentvariabledefinitionid: DEFINITION };
  // The value overrides the default; with no value the default stands.
  assert.equal(await portalUrlReader(base, fetchOf({ value: [definitionRow] }, { value: [{ value: "https://portal.example.test" }] }))(), "https://portal.example.test/");
  assert.equal(gets[0], "https://org.crm6.dynamics.com/api/data/v9.2/environmentvariabledefinitions?$select=environmentvariabledefinitionid,defaultvalue&$filter=schemaname eq 'chr_ChronaPortalUrl'");
  assert.equal(gets[1], `https://org.crm6.dynamics.com/api/data/v9.2/environmentvariablevalues?$select=value&$filter=_environmentvariabledefinitionid_value eq ${DEFINITION}`);
  assert.equal(await portalUrlReader(base, fetchOf({ value: [definitionRow] }, { value: [] }))(), "https://portal.chrona365.com/");
  // Not there, not an address, refused, or no environment address: a failure with its cause, never a borrowed address.
  for (const [why, reader] of [
    ["no definition", portalUrlReader(base, fetchOf({ value: [] }, { value: [] }))],
    ["no address", portalUrlReader(base, fetchOf({ value: [{ ...definitionRow, defaultvalue: null }] }, { value: [] }))],
    ["not a web address", portalUrlReader(base, fetchOf({ value: [{ ...definitionRow, defaultvalue: "portal" }] }, { value: [] }))],
    ["refused", portalUrlReader(base, fetchOf({ error: {} }, {}, 403))],
    ["no environment", portalUrlReader(() => undefined, fetchOf({ value: [definitionRow] }, { value: [] }))],
  ] as const) {
    await assert.rejects(reader(), Error, why);
  }

  // ---------------------------------------------------------------- the start dialog's line under the counts
  const allowance = (more: Partial<RunAllowance>): RunAllowance => ({ free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 2, resourcesWithRequest: 4, state: "free", trialUsed: false, ...more });
  const line = (more: Partial<RunAllowance>) => sayCountPlan(allowance(more), NOW, words, table, number, sayDate);
  assert.deepEqual(line({}), { kind: "free", offer: {}, sentence: "Free plan: this run brings Auto Schedule to 4 of 5 technicians this month.", tone: "info" });
  assert.deepEqual(line({ resourcesWithRequest: 8, state: "over_free" }), {
    kind: "overFree",
    offer: { subscribe: true, trial: true },
    sentence: "This run would bring Auto Schedule to 8 technicians this month, and 5 are free. Start a free trial or subscribe, or plan fewer technicians with Which technicians.",
    tone: "warning",
  });
  assert.deepEqual(line({ state: "trial", trialEndsAt: "2026-12-05T00:00:00Z", trialUsed: true }), { kind: "trial", offer: {}, sentence: "Free trial: no limit on technicians until <2026-12-05>.", tone: "info" });
  // The trial's end is one calendar date for every viewer (Matt 2026-12-06: "the trial end show as one calendar date
  // everywhere"): the UTC date of its last instant, on no clock, written as the board writes a day (BoardApp's
  // sayDate). The portal writes the same day for the same instants (apps/portal/test/account.spec.ts).
  const boardSaysDate = (instant: string): string | undefined => {
    const day = trialEndDay(instant);
    return day ? formatDayLabel(day, englishDateNames) : undefined;
  };
  const previousZone = process.env.TZ;
  try {
    // West of UTC, UTC and east of UTC: an instant that is 10 December in Los Angeles and 11 December in Sydney.
    for (const zone of ["America/Los_Angeles", "UTC", "Australia/Sydney", "Pacific/Kiritimati"]) {
      process.env.TZ = zone;
      // The zone took: the same instant is another local day west and east of UTC.
      assert.equal(new Date("2026-12-10T23:30:00.000Z").getDate(), zone === "America/Los_Angeles" || zone === "UTC" ? 10 : 11, zone);
      assert.equal(boardSaysDate("2026-12-10T23:30:00.000Z"), "Thu 10 Dec", zone);
      assert.equal(boardSaysDate("2026-12-11T03:00:00.000Z"), "Fri 11 Dec", zone);
      // The end is exclusive: a trial that ends as 11 December starts ran last on 10 December.
      assert.equal(boardSaysDate("2026-12-11T00:00:00.000Z"), "Thu 10 Dec", zone);
      assert.equal(boardSaysDate("2026-12-11T00:00:00.001Z"), "Fri 11 Dec", zone);
      assert.equal(
        sayCountPlan(allowance({ state: "trial", trialEndsAt: "2026-12-10T23:30:00.000Z", trialUsed: true }), NOW, words, table, number, boardSaysDate)?.sentence,
        "Free trial: no limit on technicians until Thu 10 Dec.",
        zone,
      );
    }
  } finally {
    if (previousZone === undefined) {
      delete process.env.TZ;
    } else {
      process.env.TZ = previousZone;
    }
  }
  assert.equal(trialEndDay("next week"), undefined, "an end that is no instant has no day");
  // A trial whose end can't be written is not said without it.
  assert.equal(sayCountPlan(allowance({ state: "trial", trialEndsAt: "2026-12-05T00:00:00Z", trialUsed: true }), NOW, words, table, number, () => undefined), undefined);
  assert.deepEqual(line({ resourcesWithRequest: 12, state: "paid" }), { kind: "paid", offer: {}, sentence: "Subscribed. Technicians scheduled this month with this run: 12.", tone: "info" });
  // A count of one reads right: the count follows its label.
  assert.equal(line({ resourcesWithRequest: 1, state: "paid" })?.sentence, "Subscribed. Technicians scheduled this month with this run: 1.");
  // The trial has ended: said first, and Subscribe alone (within the free resources too).
  const after = { trialEndsAt: "2026-11-10T00:00:00Z", trialUsed: true };
  assert.equal(trialEnded(allowance(after), NOW), true);
  assert.equal(trialEnded(allowance({ ...after, state: "paid" }), NOW), false);
  assert.equal(trialEnded(allowance({ trialUsed: true }), NOW), false, "a trial used with no end known is not said to have ended");
  assert.deepEqual(line(after), { kind: "free", offer: { subscribe: true }, sentence: "Your free trial has ended. Free plan: this run brings Auto Schedule to 4 of 5 technicians this month.", tone: "info" });
  assert.deepEqual(line({ ...after, resourcesWithRequest: 7, state: "over_free" })?.offer, { subscribe: true });
  // The numbers are Chrona's, written in the user's locale.
  assert.equal(sayCountPlan(allowance({ resourcesWithRequest: 1200, state: "paid" }), NOW, words, table, (value) => new Intl.NumberFormat("de-DE").format(value), sayDate)?.sentence, "Subscribed. Technicians scheduled this month with this run: 1.200.");

  // ---------------------------------------------------------------- the line over the board
  // Nothing said yet this session: no line, so the board's load asks nothing.
  assert.equal(lineOf({}, NOW, days), undefined);
  // Within the free resources, a subscription, or a trial with days left: no line.
  assert.equal(lineOf(rememberCount({}, allowance({})), NOW, days), undefined);
  assert.equal(lineOf(rememberCount({}, allowance({ state: "paid" })), NOW, days), undefined);
  assert.equal(lineOf(rememberCount({}, allowance({ state: "trial", trialEndsAt: new Date(NOW + 5 * DAY).toISOString(), trialUsed: true })), NOW, days), undefined);
  // The count refused only because this run would go over: the dialog says it, the line does not.
  assert.equal(lineOf(rememberCount({}, allowance({ resourcesThisMonth: 5, resourcesWithRequest: 8, state: "over_free" })), NOW, days), undefined);
  // The month already above the free resources: paused, with the month's own count.
  const paused = lineOf(rememberCount({}, allowance({ resourcesThisMonth: 8, resourcesWithRequest: 9, state: "over_free" })), NOW, days);
  assert.deepEqual(paused, { count: 8, free: 5, kind: "paused", trialEnded: false, trialUsed: false });
  assert.deepEqual(paused && sayLine(paused, words, table, number, sayDate), {
    offer: { subscribe: true, trial: true },
    sentence: "Auto Schedule is paused: it has scheduled 8 technicians this month, and 5 are free. Start a free trial or subscribe to plan more.",
    tone: "warning",
  });
  // A start refused above the free resources: Chrona's numbers, until a count says otherwise.
  const fault = (parameters: Record<string, string>): RunRefusal => ({ adapter: true, code: "forbidden", message: "", parameters, status: 400 });
  const refusedStart = rememberRefusal(rememberCount({}, allowance({})), fault({ apiCode: "free_people_exceeded", free: "5", resources: "7", status: "402", step: "submit", trialUsed: "true" }), "start");
  const pausedAtStart = lineOf(refusedStart, NOW, days);
  assert.deepEqual(pausedAtStart, { count: 7, free: 5, kind: "paused", trialEnded: false, trialUsed: true });
  assert.equal(pausedAtStart && sayLine(pausedAtStart, words, table, number, sayDate)?.sentence, "Auto Schedule is paused: it has scheduled 7 technicians this month, and 5 are free. Subscribe to plan more.");
  assert.equal(lineOf(rememberCount(refusedStart, allowance({})), NOW, days), undefined, "a count within the free resources ends it");
  // A count still above them keeps the line, with the count's own numbers.
  assert.deepEqual(lineOf(rememberCount(refusedStart, allowance({ resourcesThisMonth: 1, resourcesWithRequest: 6, state: "over_free", trialUsed: true })), NOW, days), { count: 6, free: 5, kind: "paused", trialEnded: false, trialUsed: true });
  // The same refusal at the count puts no line: the dialog says it.
  assert.deepEqual(rememberRefusal({}, fault({ apiCode: "free_people_exceeded", free: "5", resources: "7", trialUsed: "false" }), "count"), {});
  // A payment that didn't go through, at the count or the start: Plan and billing.
  const payment = lineOf(rememberRefusal({}, fault({ apiCode: "payment_required", status: "402", step: "session" }), "count"), NOW, days);
  assert.deepEqual(payment, { kind: "payment" });
  assert.deepEqual(payment && sayLine(payment, words, table, number, sayDate), { offer: { billing: true }, sentence: "Auto Schedule is paused because Chrona’s last payment didn’t go through.", tone: "warning" });
  // The trial's last three days, counted in calendar days; never before them, never after the end.
  const trialEnding = (endsAt: number) => lineOf(rememberCount({}, allowance({ state: "trial", trialEndsAt: new Date(endsAt).toISOString(), trialUsed: true })), NOW, days);
  const three = trialEnding(Date.parse("2026-11-24T08:00:00Z"));
  assert.deepEqual(three, { daysLeft: 3, endsAt: "2026-11-24T08:00:00.000Z", free: 5, kind: "trialEnding" });
  assert.equal(three && sayLine(three, words, table, number, sayDate)?.sentence, "Your free trial ends in 3 days, on <2026-11-24>. Subscribe to keep Auto Schedule for more than 5 technicians.");
  const tomorrow = trialEnding(Date.parse("2026-11-22T09:00:00Z"));
  assert.equal(tomorrow && sayLine(tomorrow, words, table, number, sayDate)?.sentence, "Your free trial ends tomorrow. Subscribe to keep Auto Schedule for more than 5 technicians.");
  const today = trialEnding(Date.parse("2026-11-21T20:00:00Z"));
  assert.equal(today && sayLine(today, words, table, number, sayDate)?.sentence, "Your free trial ends today. Subscribe to keep Auto Schedule for more than 5 technicians.");
  assert.deepEqual(today && sayLine(today, words, table, number, sayDate)?.offer, { subscribe: true });
  assert.equal(trialEnding(Date.parse("2026-11-25T11:00:00Z")), undefined, "more than three days left");
  assert.equal(trialEnding(NOW - 1000), undefined, "the trial is over: the plan's state says what comes next");
  // A day that can't be placed on the scheduler's clock shows no line.
  assert.equal(lineOf(rememberCount({}, allowance({ state: "trial", trialEndsAt: "2026-11-23T08:00:00Z", trialUsed: true })), NOW, () => undefined), undefined);
  // Once the trial has ended, the paused line says so first.
  const endedPaused = lineOf(rememberCount({}, allowance({ resourcesThisMonth: 9, state: "over_free", trialEndsAt: "2026-11-10T00:00:00Z", trialUsed: true })), NOW, days);
  assert.equal(endedPaused && sayLine(endedPaused, words, table, number, sayDate)?.sentence, "Your free trial has ended. Auto Schedule is paused: it has scheduled 9 technicians this month, and 5 are free. Subscribe to plan more.");
  // Closed for the session: the same line keeps its key; one that says something else has another.
  assert.equal(paused && lineKey(paused), "paused:8:5:false:false");
  assert.notEqual(paused && lineKey(paused), pausedAtStart && lineKey(pausedAtStart));
  const dismissed = { ...rememberCount({}, allowance({ resourcesThisMonth: 8, state: "over_free" })), dismissed: "paused:8:5:false:false" };
  assert.equal(rememberCount(dismissed, allowance({})).dismissed, "paused:8:5:false:false", "a later count keeps what the planner closed");

  console.log("boardAllowance.spec: ok");
})();
