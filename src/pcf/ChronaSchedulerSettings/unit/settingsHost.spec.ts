import * as assert from "node:assert/strict";

import { MAIN_FORM_ID, SCHEDULER_TABLE, SETTINGS_PREFIX, createActionsOf, SHIPPED_LANGUAGES, actionCaller, clientUrlOf, clockOf, dateLocaleFor, hourFormatOf, navigateOf, reasonOf, recordIdOf, rowReader, rowSaver, planHostOf, wordsFor, wordsOf, zoneLabel, zoneList } from "../SchedulerSettings/settingsHost";
import { formRefresherOf, savingWithFormRefresh } from "../SchedulerSettings/formHost";

/*
 * The control's side of the setup page's host seam, with fetch stubbed: the
 * wire shape of a setup action's call, and how an answer, a refusal and a
 * call with no answer reach the page. The actions themselves are proven by
 * the plug-in tests and by the bench's setup specs.
 */

interface Call {
  readonly init: RequestInit | undefined;
  readonly url: string;
}

function fakeFetch(status: number, body: string, statusText = ""): { calls: Call[]; fetchImpl: typeof fetch } {
  const calls: Call[] = [];
  const fetchImpl = ((input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    calls.push({ init, url: String(input) });
    return Promise.resolve(new Response(body, { headers: { "content-type": "application/json" }, status, statusText }));
  }) as typeof fetch;
  return { calls, fetchImpl };
}

const CALENDAR = "0b9d8f3e-6a51-4c1e-9a55-2f1f6f0f6c11";
const REQUEST = { name: "chr_AdapterDescribe", parameters: { CalendarId: CALENDAR, RequestJson: JSON.stringify({ part: "setup" }) } };

async function run(): Promise<void> {
  // The client URL: the host's answer without a trailing slash; none when the host has none or cannot answer.
  assert.equal(clientUrlOf({ page: { getClientUrl: () => "https://env.crm6.dynamics.com/" } }), "https://env.crm6.dynamics.com");
  assert.equal(clientUrlOf({ page: { getClientUrl: () => "  " } }), undefined);
  assert.equal(clientUrlOf({ page: { getClientUrl: (): string => { throw new TypeError("xrmProxy.Page.getClientUrl is not a function"); } } }), undefined);
  assert.equal(clientUrlOf({}), undefined);

  // The form's record: its id as the platform gives it; none on a record that is not saved yet.
  assert.equal(recordIdOf({ mode: { contextInfo: { entityId: CALENDAR, entityTypeName: "chr_chronaschedulercalendar" } } }), CALENDAR);
  assert.equal(recordIdOf({ mode: { contextInfo: { entityId: `{${CALENDAR.toUpperCase()}}` } } }), `{${CALENDAR.toUpperCase()}}`, "braces and case are the page's to read");
  assert.equal(recordIdOf({ mode: { contextInfo: { entityTypeName: "chr_chronaschedulercalendar" } } }), undefined);
  assert.equal(recordIdOf({ mode: { contextInfo: { entityId: "" } } }), undefined);
  assert.equal(recordIdOf({ mode: {} }), undefined);

  // The page's words: each key read as DW_<key> from the host's resources; a key without a text stops the control, and nothing stands in for it.
  const held: Record<string, string> = { DW_back: "Zurück", DW_undo: "Rückgängig" };
  const reader = (strings: Record<string, string>): unknown => ({ resources: { getString: (id: string) => strings[id] ?? id } });
  assert.deepEqual(wordsOf(reader(held), ["back", "undo"]), { back: "Zurück", undo: "Rückgängig" });
  assert.throws(() => wordsOf(reader(held), ["back", "undo", "next"]), /no text for 1 of 3 keys: DW_next\./, "a key the resx does not hold, echoed back as the platform does");
  assert.throws(() => wordsOf(reader({ ...held, DW_next: "  " }), ["back", "next"]), /DW_next/, "an empty text is no text");
  assert.throws(() => wordsOf({ resources: { getString: () => undefined as unknown as string } }, ["back"]), /DW_back/);
  assert.throws(() => wordsOf({}, ["back"]), /no string resources/);
  // A language Chrona does not ship reads English whatever the resources answer; a shipped one is read from its resx and stops on a missing text.
  const english = { back: "Back" } as unknown as Parameters<typeof wordsFor>[3];
  assert.equal(wordsFor(reader({}), 1041, ["back"], english), english);
  assert.deepEqual(wordsFor(reader({ DW_back: "Zurück" }), 1031, ["back"], english), { back: "Zurück" });
  assert.throws(() => wordsFor(reader({}), 1031, ["back"], english), /DW_back/);
  assert.throws(() => wordsFor(reader({}), 1033, ["back"], english), /DW_back/);
  assert.equal(SHIPPED_LANGUAGES.length, 8);
  // Scheduler settings' own words are read by their own prefix, with the same refusal.
  assert.deepEqual(wordsOf(reader({ SS_save: "Speichern" }), ["save"], SETTINGS_PREFIX), { save: "Speichern" });
  assert.throws(() => wordsOf(reader({ DW_save: "Speichern" }), ["save"], SETTINGS_PREFIX), /SS_save/);
  assert.deepEqual(wordsFor(reader({ SS_save: "Speichern" }), 1031, ["save"], { save: "Save" }, SETTINGS_PREFIX), { save: "Speichern" });
  // A text that is the same as its key is a text: only the resx name echoed back means missing.
  assert.deepEqual(wordsOf(reader({ DW_ok: "ok" }), ["ok"]), { ok: "ok" });

  // A call: one POST of the parameters to the unbound Custom API on the environment's own Web API, with the user's session.
  const done = fakeFetch(200, JSON.stringify({ "@odata.context": "https://env.crm6.dynamics.com/api/data/v9.2/$metadata#Microsoft.Dynamics.CRM.chr_AdapterDescribeResponse", ResultJson: "{\"setup\":{}}" }));
  const answer = await actionCaller(() => "https://env.crm6.dynamics.com", done.fetchImpl)(REQUEST);
  assert.deepEqual(answer, { ok: true, outputs: { ResultJson: "{\"setup\":{}}" }, status: 200 });
  assert.equal(done.calls.length, 1, "one call, never a second");
  const call = done.calls[0] as Call;
  assert.equal(call.url, "https://env.crm6.dynamics.com/api/data/v9.2/chr_AdapterDescribe");
  assert.equal(call.init?.method, "POST");
  assert.equal(call.init?.credentials, "same-origin");
  assert.deepEqual(call.init?.headers, {
    Accept: "application/json",
    "Content-Type": "application/json; charset=utf-8",
    "OData-MaxVersion": "4.0",
    "OData-Version": "4.0",
  });
  assert.deepEqual(JSON.parse(String(call.init?.body)), { CalendarId: CALENDAR, RequestJson: "{\"part\":\"setup\"}" });

  // An action with no body answers no outputs.
  assert.deepEqual(await actionCaller(() => "https://env.crm6.dynamics.com", fakeFetch(200, "").fetchImpl)(REQUEST), { ok: true, outputs: {}, status: 200 });

  // A refusal: the action's fault is Dataverse's error message, as JSON; it reaches the page whole.
  const fault = JSON.stringify({ code: "stale_draft", message: "The draft changed since you opened it.", parameters: [{ name: "table", value: "fsdemo_workorder" }] });
  const refused = fakeFetch(400, JSON.stringify({ error: { code: "0x80040265", message: fault } }));
  const refusal = await actionCaller(() => "https://env.crm6.dynamics.com", refused.fetchImpl)({ ...REQUEST, name: "chr_AdapterSaveDraft" });
  assert.deepEqual(refusal, { error: { code: "400", message: fault }, ok: false, outputs: {}, status: 400 });
  assert.equal(refused.calls.length, 1, "a refused call is not asked again");
  assert.deepEqual(JSON.parse(refusal.error?.message ?? ""), JSON.parse(fault));

  // Missing access: the status is the code the page reads as denied.
  const denied = await actionCaller(() => "https://env.crm6.dynamics.com", fakeFetch(403, JSON.stringify({ error: { code: "0x80040220", message: "Principal user is missing prvReadchr_ChronaSchedulerCalendar privilege." } })).fetchImpl)(REQUEST);
  assert.equal(denied.ok, false);
  assert.equal(denied.status, 403);
  assert.equal(denied.error?.code, "403");

  // A failure that is not Dataverse's error JSON: the body as it came, or the status text when there is none.
  assert.deepEqual(await actionCaller(() => "https://env.crm6.dynamics.com", fakeFetch(502, "<html>Bad Gateway</html>").fetchImpl)(REQUEST), {
    error: { code: "502", message: "<html>Bad Gateway</html>" },
    ok: false,
    outputs: {},
    status: 502,
  });
  assert.deepEqual(await actionCaller(() => "https://env.crm6.dynamics.com", fakeFetch(503, "", "Service Unavailable").fetchImpl)(REQUEST), {
    error: { code: "503", message: "Service Unavailable" },
    ok: false,
    outputs: {},
    status: 503,
  });

  // No answer: the network's own message, as a failed call; never an empty result.
  const offline = (() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch;
  assert.deepEqual(await actionCaller(() => "https://env.crm6.dynamics.com", offline)(REQUEST), { error: { code: "network", message: "Failed to fetch" }, ok: false, outputs: {}, status: 0 });

  // An answer that is not JSON is a failed call too.
  const garbled = await actionCaller(() => "https://env.crm6.dynamics.com", fakeFetch(200, "not json").fetchImpl)(REQUEST);
  assert.equal(garbled.ok, false);
  assert.equal(garbled.error?.code, "network");

  // No client URL: nothing is sent, and no address is borrowed.
  const unsent = fakeFetch(200, "{}");
  const noUrl = await actionCaller(() => undefined, unsent.fetchImpl)(REQUEST);
  assert.equal(noUrl.ok, false);
  assert.equal(noUrl.error?.code, "no_client_url");
  assert.equal(unsent.calls.length, 0);

  // Open record: Xrm.Navigation.navigateTo, called on Xrm.Navigation; none outside a model-driven app.
  assert.equal(navigateOf({}), undefined);
  assert.equal(navigateOf({ Xrm: {} }), undefined);
  const seen: unknown[] = [];
  const navigation = {
    navigateTo(this: unknown, input: Record<string, unknown>, options?: Record<string, unknown>): string {
      seen.push(this, input, options);
      return "opened";
    },
  };
  const navigate = navigateOf({ Xrm: { Navigation: navigation } });
  assert.ok(navigate);
  const input = { entityId: CALENDAR, entityName: "fsdemo_workorder", pageType: "entityrecord" };
  const options = { target: 2 };
  assert.equal(navigate(input, options), "opened");
  assert.deepEqual(seen, [navigation, input, options]);

  // The scheduler's row: one read of the named columns, and one update of the columns given and no other.
  const apiCalls: unknown[][] = [];
  const api = {
    retrieveRecord: (table: string, id: string, options?: string): Promise<Record<string, unknown>> => {
      apiCalls.push(["retrieveRecord", table, id, options]);
      return Promise.resolve({ chr_name: "Service visits" });
    },
    updateRecord: (table: string, id: string, data: Record<string, unknown>): Promise<unknown> => {
      apiCalls.push(["updateRecord", table, id, data]);
      return Promise.resolve({});
    },
  };
  const braced = `{${CALENDAR.toUpperCase()}}`;
  assert.deepEqual(await rowReader(() => api, () => braced)(["chr_name", "chr_boardlayout"]), { chr_name: "Service visits" });
  await rowSaver(() => api, () => braced)({ chr_boardlayout: 2 });
  assert.equal(SCHEDULER_TABLE, "chr_chronaschedulercalendar");
  assert.deepEqual(apiCalls, [
    ["retrieveRecord", SCHEDULER_TABLE, CALENDAR.toUpperCase(), "?$select=chr_name,chr_boardlayout"],
    ["updateRecord", SCHEDULER_TABLE, CALENDAR.toUpperCase(), { chr_boardlayout: 2 }],
  ]);
  // A read that fails rejects as the platform rejected it: nothing is answered in its place.
  const refusing = {
    retrieveRecord: (): Promise<Record<string, unknown>> => Promise.reject({ errorCode: 2147746336, message: "Principal user is missing prvReadchr_ChronaSchedulerCalendar privilege." }),
    updateRecord: (): Promise<unknown> => Promise.reject({ errorCode: 2147746581, message: " Pick a working hours end after the working hours start. " }),
  };
  await assert.rejects(rowReader(() => refusing, () => CALENDAR)(["chr_name"]), (problem: { message?: string }) => /missing prvRead/.test(problem.message ?? ""));
  await assert.rejects(rowReader(() => undefined, () => CALENDAR)(["chr_name"]), /no Web API/);
  await assert.rejects(rowReader(() => api, () => undefined)(["chr_name"]), /no record/);
  // A refused save rejects with Dataverse's own sentence, which the surface shows; one with no sentence rejects with none.
  await assert.rejects(rowSaver(() => refusing, () => CALENDAR)({ chr_boardworkingend: 480 }), (problem: Error) => problem.message === "Pick a working hours end after the working hours start.");
  await assert.rejects(rowSaver(() => ({ ...api, updateRecord: () => Promise.reject(new TypeError("Failed to fetch")) }), () => CALENDAR)({}), /Failed to fetch/);
  await assert.rejects(rowSaver(() => ({ ...api, updateRecord: () => Promise.reject({}) }), () => CALENDAR)({}), (problem: Error) => problem.message === "");
  assert.equal(reasonOf(null), "");
  assert.equal(apiCalls.length, 2, "a refused call is not asked again");

  // The time zone list: the picker's own, in the user's language, with the names Chrona accepts.
  const zones = zoneList(1033, "Europe/Berlin");
  assert.ok(zones.names.includes("Europe/Berlin") && zones.names.includes("Australia/Lord_Howe"));
  const berlin = zones.choices.find((one) => one.id === "Europe/Berlin");
  assert.equal(berlin?.label, "(UTC+01:00) Berlin, Germany");
  assert.ok(berlin?.search.includes("germany"));
  assert.match(zoneList(1031, "Europe/Berlin").choices.find((one) => one.id === "Europe/Berlin")?.label ?? "", /Berlin, Deutschland/);
  // A stored zone the list does not offer (an old alias) stays in it; no stored zone adds none.
  assert.ok(zoneList(1033, "Asia/Calcutta").choices.some((one) => one.id === "Asia/Calcutta"));
  assert.ok(!zones.choices.some((one) => one.id === "Asia/Calcutta"));
  assert.equal(zoneList(1033, "").choices.length, zones.choices.length);
  // A browser that cannot make the list: the call throws, so the surface shows the failure and offers no zone.
  const collator = Intl.Collator;
  (Intl as { Collator: unknown }).Collator = function Broken(): never {
    throw new RangeError("no collation");
  };
  try {
    assert.throws(() => zoneList(1033, "Europe/Berlin"), /no collation/);
    // The stored zone's own line is still made, without the list: the surface shows it, not the bare name.
    assert.equal(zoneLabel(1033, "Europe/Berlin"), "(UTC+01:00) Berlin, Germany");
    assert.match(zoneLabel(1031, "Europe/Berlin"), /Berlin, Deutschland/);
    // A name Chrona does not accept has no line: nothing is made up for it.
    assert.throws(() => zoneLabel(1033, "Mars/Olympus"), /does not know the time zone Mars\/Olympus/);
  } finally {
    (Intl as { Collator: unknown }).Collator = collator;
  }
  // Dates are written in the language's own way; English reads "19 Nov 2026".
  assert.deepEqual([dateLocaleFor(1033), dateLocaleFor(1031), dateLocaleFor(1046), dateLocaleFor(1041)], ["en-GB", "de-DE", "pt-BR", "en-GB"]);

  // A saved rename reads the form's data again (Xrm.Page.data.refresh(false)), so its header shows the new name (round 3,
  // item 8); a save of other columns does not; outside a form there is nothing to refresh.
  const refreshed: boolean[] = [];
  const formScope = { Xrm: { Page: { data: { refresh: (save: boolean) => Promise.resolve(void refreshed.push(save)) } } } };
  const saved: Record<string, unknown>[] = [];
  const save = savingWithFormRefresh(async (changes) => void saved.push(changes), () => formRefresherOf(formScope), ["chr_name"]);
  await save({ chr_name: "Field visits" });
  await save({ chr_layout: 1 });
  assert.deepEqual(saved, [{ chr_name: "Field visits" }, { chr_layout: 1 }]);
  assert.deepEqual(refreshed, [false]);
  assert.equal(formRefresherOf({}), undefined);
  await savingWithFormRefresh(async () => undefined, () => formRefresherOf({}), ["chr_name"])({ chr_name: "x" });
  // A save that fails is not refreshed and keeps its refusal; a refresh that fails leaves the save done.
  await assert.rejects(savingWithFormRefresh(() => Promise.reject(new Error("Refused")), () => formRefresherOf(formScope), ["chr_name"])({ chr_name: "y" }), /Refused/);
  assert.deepEqual(refreshed, [false]);
  const failing = { Xrm: { Page: { data: { refresh: () => Promise.reject(new Error("No form")) } } } };
  const logged = console.error;
  console.error = () => undefined;
  try {
    await savingWithFormRefresh(async () => undefined, () => formRefresherOf(failing), ["chr_name"])({ chr_name: "z" });
  } finally {
    console.error = logged;
  }

  // The page's hour format through the board's resolver: the scheduler's Time format, else the user's Power Apps pattern.
  // A pattern that can't be read or a code Chrona doesn't know is the 24-hour clock, with the cause logged once per
  // cause (Matt 2026-12-11: "24-hour, keep working").
  let formats: unknown = { shortTimePattern: "h:mm tt" };
  const causes: string[] = [];
  console.error = (...said: unknown[]) => {
    causes.push(String(said[0]));
  };
  try {
    const hourFormat = hourFormatOf(() => formats);
    assert.equal(hourFormat(null), "12");
    assert.equal(hourFormat(1), "12");
    assert.equal(hourFormat(3), "24");
    formats = { shortTimePattern: "HH:mm" };
    assert.equal(hourFormat(null), "24", "the user's settings are read at each call");
    assert.equal(hourFormat(2), "12");
    assert.deepEqual(causes, [], "a format that is read logs nothing");
    // A code Chrona does not know, with a pattern that reads 12-hour: 24-hour, never the user's own format.
    formats = { shortTimePattern: "h:mm tt" };
    assert.equal(hourFormat(9), "24");
    assert.equal(causes.length, 1);
    assert.match(causes[0] ?? "", /Time format \(chr_timeformat\) holds a value the board does not know/);
    // A pattern that cannot be read: 24-hour for each user's format, and a fixed format still stands.
    formats = {};
    assert.equal(hourFormat(null), "24");
    assert.equal(hourFormat(1), "24");
    assert.equal(hourFormat(2), "12");
    assert.equal(causes.length, 2);
    assert.match(causes[1] ?? "", /short time pattern could not be read/);
    // Each cause is logged once for the control, however often the page asks.
    hourFormat(null);
    hourFormat(9);
    assert.equal(causes.length, 2);
  } finally {
    console.error = logged;
  }
  assert.equal(clockOf(8, 30, "12"), "8:30am");
  assert.equal(clockOf(13, 0, "24"), "13:00");

  // The Auto Schedule plan section's host (brief S18): the read as the section words it, Connect, the links.
  const answers: Record<string, { ok: boolean; status: number; outputs: Record<string, unknown>; error?: { code: string; message: string } }> = {};
  const asked: string[] = [];
  const planCall = (request: { name: string; parameters: Record<string, unknown> }) => {
    asked.push(request.name);
    return Promise.resolve(answers[request.name] ?? { error: { code: "network", message: "Failed to fetch" }, ok: false, outputs: {}, status: 0 });
  };
  const opened: string[] = [];
  const planHost = planHostOf(planCall, () => "{0F1E2D3C-0000-4000-8000-0000000000AA}", () => "https://org.crm6.dynamics.com", (url) => opened.push(url), () => Promise.resolve("https://portal.chrona365.com"));
  answers.chr_ChronaAutoSchedulePlan = { ok: true, outputs: { ResultJson: JSON.stringify({ allowance: { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 3, resourcesWithRequest: 3, state: "free", trialUsed: false }, canConnect: true, connected: true }) }, status: 200 };
  assert.deepEqual(await planHost.read(), { allowance: { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 3, resourcesWithRequest: 3, state: "free", trialUsed: false }, canConnect: true, connected: true, kind: "plan" });
  // Chrona's refusal for a payment is said; one that is not its shape, or no answer, rejects: the section shows the failure.
  answers.chr_ChronaAutoSchedulePlan = { error: { code: "400", message: JSON.stringify({ code: "forbidden", message: "Chrona couldn’t check your Auto Schedule plan, so your plan wasn’t read: payment required.", parameters: [{ name: "step", value: "allowance" }, { name: "apiCode", value: "payment_required" }] }) }, ok: false, outputs: {}, status: 400 };
  assert.deepEqual(await planHost.read(), { kind: "refused", message: "Chrona couldn’t check your Auto Schedule plan, so your plan wasn’t read: payment required.", payment: true });
  answers.chr_ChronaAutoSchedulePlan = { ok: true, outputs: { ResultJson: JSON.stringify({ canConnect: true, connected: true }) }, status: 200 };
  await assert.rejects(planHost.read(), /bad_answer/);
  delete answers.chr_ChronaAutoSchedulePlan;
  await assert.rejects(planHost.read(), /network/);
  // Connect: chr_ChronaConnect, refused with the action's own sentence.
  answers.chr_ChronaConnect = { ok: true, outputs: { EnvironmentId: "env-1" }, status: 200 };
  await planHost.connect();
  answers.chr_ChronaConnect = { error: { code: "403", message: JSON.stringify({ code: "forbidden", message: "Only an administrator can connect Chrona.", parameters: [] }) }, ok: false, outputs: {}, status: 403 };
  await assert.rejects(planHost.connect(), /Only an administrator can connect Chrona\./);
  assert.deepEqual(planHost.links("https://portal.chrona365.com/"), { billing: "https://portal.chrona365.com/plan?environment=org.crm6.dynamics.com", trial: "https://portal.chrona365.com/plan?environment=org.crm6.dynamics.com&start=trial&product=scheduler" });
  assert.equal(await planHost.portalUrl(), "https://portal.chrona365.com");
  planHost.openUrl("https://portal.chrona365.com/plan");
  assert.deepEqual(opened, ["https://portal.chrona365.com/plan"]);
  // A scheduler not saved yet has no plan to read.
  await assert.rejects(planHostOf(planCall, () => undefined, () => undefined, () => undefined).read(), /not saved/);

  // A new scheduler: the Create privilege as the user's roles hold it, one createRecord with every column given, and the
  // new record opened on the main form, inline, in place of the unsaved one.
  {
    const created: Array<{ table: string; data: Record<string, unknown> }> = [];
    const opened: Array<[Record<string, unknown>, Record<string, unknown> | undefined]> = [];
    const asked: Array<[string, number, number]> = [];
    const actions = createActionsOf(
      () => ({ createRecord: async (table: string, data: Record<string, unknown>) => { created.push({ data, table }); return { entityType: table, id: `{${CALENDAR.toUpperCase()}}` }; } }),
      () => ({ hasEntityPrivilege: (table: string, privilege: number, depth: number) => { asked.push([table, privilege, depth]); return true; } }),
      () => async (input, options) => { opened.push([input, options]); },
    );
    assert.equal(actions.canCreate(), true);
    assert.deepEqual(asked, [[SCHEDULER_TABLE, 1, 0]], "Create, at least the user's own depth");
    const row = { chr_name: "Field service", chr_timezone: "Europe/Berlin" };
    assert.deepEqual(await actions.createRow(row), { id: CALENDAR.toUpperCase(), ok: true });
    assert.deepEqual(created, [{ data: row, table: SCHEDULER_TABLE }], "one create, the row as given");
    await actions.openRecord(`{${CALENDAR}}`);
    assert.deepEqual(opened, [[{ entityId: CALENDAR, entityName: SCHEDULER_TABLE, formId: MAIN_FORM_ID, pageType: "entityrecord" }, { target: 1 }]]);
    assert.equal(MAIN_FORM_ID, "b24295e1-ea08-4f3f-92a8-f8ec1494b310");

    // A refusal says Dataverse's own sentence; a missing privilege is named as such, by its code or its status.
    const refusing = (problem: unknown) => createActionsOf(() => ({ createRecord: () => Promise.reject(problem) }), () => ({ hasEntityPrivilege: () => false }), () => undefined);
    assert.deepEqual(await refusing(Object.assign(new Error("Pick a working hours end after the working hours start."), { errorCode: -2147220891 })).createRow(row), { denied: false, ok: false, reason: "Pick a working hours end after the working hours start." });
    assert.deepEqual(await refusing({ errorCode: -2147220960, message: "Principal user is missing prvCreatechr_chronaschedulercalendar privilege." }).createRow(row), { denied: true, ok: false, reason: "Principal user is missing prvCreatechr_chronaschedulercalendar privilege." });
    assert.deepEqual(await refusing(Object.assign(new Error("Forbidden"), { errorCode: 0x80040220, status: 403 })).createRow(row), { denied: true, ok: false, reason: "Forbidden" });
    // A browser's own text (no code, no status) is not shown as Dataverse's reason: the create state says it plainly.
    assert.deepEqual(await refusing(new TypeError("Failed to fetch")).createRow(row), { denied: false, ok: false, reason: "" });
    assert.equal(refusing(new Error("x")).canCreate(), false);
    // Power Apps' utils reads its own state through `this`: the check is called on the host's object, never detached.
    const platformUtils = { held: true, hasEntityPrivilege(this: { held: boolean }): boolean { return this.held; } };
    assert.equal(createActionsOf(() => undefined, () => platformUtils, () => undefined).canCreate(), true);
    // No Web API, no id in the answer, no privilege check and no navigateTo each fail: nothing is assumed.
    await assert.rejects(createActionsOf(() => undefined, () => undefined, () => undefined).createRow(row), /no Web API/);
    await assert.rejects(createActionsOf(() => ({ createRecord: async () => ({}) }), () => undefined, () => undefined).createRow(row), /no id/);
    assert.throws(() => createActionsOf(() => undefined, () => ({}), () => undefined).canCreate(), /hasEntityPrivilege/);
    await assert.rejects(createActionsOf(() => undefined, () => undefined, () => undefined).openRecord(CALENDAR), /navigateTo/);
  }

  console.log("settingsHost tests passed");
}

run().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
