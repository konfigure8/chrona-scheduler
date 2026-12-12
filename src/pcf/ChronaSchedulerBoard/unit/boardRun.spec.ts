/**
 * The board's calls for an Auto Schedule run (SchedulerBoard/boardRun.ts), held to the saved exchanges of
 * packages/chrona-contracts: the requests of a count and a start (cases/adapter/run-request), their answers and
 * refusals (run-count, run-result, run-fault), the solve session (run-exchange/session.json) and the answers of
 * Chrona's API for a run (cases/route-plans/api-answer). An answer that is not its shape is a failure, never a count
 * of nothing or a run that looks finished.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  type ActionCall,
  type ApiFetch,
  type RunSession,
  RUN_PATH,
  countRun,
  durationSeconds,
  hardOf,
  isWorking,
  newOperationId,
  notConnected,
  openSession,
  readConflictCount,
  readPlan,
  readStatus,
  runRequest,
  spanSeconds,
  refusedTimes,
  startRun,
  stopRun,
} from "../SchedulerBoard/boardRun";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases");
const saved = (...path: string[]): string => readFileSync(join(CASES, ...path), "utf8");
const json = <T>(...path: string[]): T => JSON.parse(saved(...path)) as T;

const SCHEDULER = "{0F1E2D3C-0000-4000-8000-0000000000AA}";
const OPERATION = "5b2f6c1e-9d0a-4c3b-8e47-0a1b2c3d4e5f";

interface Asked { name: string; parameters: Record<string, unknown> }
/** The action's caller, answering as Dataverse does: a result, or a refusal whose message is the fault as JSON. */
function caller(answer: { result?: string; fault?: string; status?: number; outputs?: Record<string, unknown> }): { call: ActionCall; asked: Asked[] } {
  const asked: Asked[] = [];
  const call: ActionCall = (request) => {
    asked.push({ name: request.name, parameters: request.parameters });
    if (answer.fault !== undefined || answer.status !== undefined) {
      const status = answer.status ?? 400;
      return Promise.resolve({ error: { code: status === 0 ? "network" : String(status), message: answer.fault ?? "" }, ok: false, outputs: {}, status });
    }
    return Promise.resolve({ ok: true, outputs: answer.outputs ?? { ResultJson: answer.result }, status: 200 });
  };
  return { asked, call };
}

void (async () => {
  // ---------------------------------------------------------------- the requests, as the contract's cases write them
  assert.deepEqual(runRequest(OPERATION, undefined, true), json("adapter", "run-request", "start.json"));
  assert.deepEqual(runRequest("5b2f6c1e-9d0a-4c3b-8e47-0a1b2c3d4e60", 3, true), json("adapter", "run-request", "start-fewer-days.json"));
  assert.deepEqual(runRequest("5b2f6c1e-9d0a-4c3b-8e47-0a1b2c3d4e61", 3, false), json("adapter", "run-request", "count.json"));

  // ---------------------------------------------------------------- a count
  const counting = caller({ result: saved("adapter", "run-count", "some-left-out.json") });
  const counted = await countRun(counting.call, SCHEDULER, OPERATION, 3);
  assert.deepEqual([counting.asked.length, counting.asked[0]?.name, counting.asked[0]?.parameters.CalendarId], [1, "chr_AdapterStartRun", "0F1E2D3C-0000-4000-8000-0000000000AA"]);
  assert.deepEqual(JSON.parse(String(counting.asked[0]?.parameters.RequestJson)), { days: 3, operationId: OPERATION, submit: false });
  assert.deepEqual(counted, {
    ok: true,
    value: {
      allowance: { free: 5, portalUrl: "https://portal.chrona365.com/", resourcesThisMonth: 0, resourcesWithRequest: 3, state: "free", trialUsed: false },
      days: 3,
      leftOut: [
        { count: 2, what: "workNotReady" },
        { count: 1, what: "heldWork" },
      ],
      mostDays: 7,
      resources: 3,
      revision: "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08",
      visits: 5,
      window: { end: "2026-11-21T23:00:00Z", start: "2026-11-18T23:00:00Z" },
    },
  });
  // Nothing ready: the numbers, with the refusal the run would get, as the server worded it.
  const none = await countRun(caller({ result: saved("adapter", "run-count", "nothing-ready.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(none.ok);
  assert.equal(none.value.visits, 0);
  assert.deepEqual(none.value.refused, {
    adapter: true,
    code: "prerequisite_missing",
    message: "No work item is ready to plan in this planning window, so no run was started.",
    parameters: { heldWork: "1", heldWorkReasons: "pinned", resources: "3", visits: "0", workNotReady: "1", workNotReadyReasons: "value_empty" },
    status: 200,
  });
  // A count refused before the records are counted: the fault, with its values by name.
  const refused = await countRun(caller({ fault: saved("adapter", "run-fault", "not-connected.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.deepEqual(refused, {
    ok: false,
    refusal: {
      adapter: true,
      code: "prerequisite_missing",
      message: "Chrona isn’t connected in this environment, so no run was started. An administrator connects it in Chrona Scheduler’s settings first.",
      parameters: { connection: "false" },
      status: 400,
    },
  });
  // The solve session refused for want of a connection: known from its code, never from its sentence.
  const unconnected = await openSession(caller({ fault: saved("adapter", "session-fault", "not-connected.json") }).call, SCHEDULER);
  assert.ok(!unconnected.ok && notConnected(unconnected.refusal), "the session's not-connected fault is Not connected");
  const sentenceOnly = await openSession(caller({ fault: "Chrona is not connected in this environment. An administrator runs Connect first." }).call, SCHEDULER);
  assert.ok(!sentenceOnly.ok && !notConnected(sentenceOnly.refusal), "a sentence alone is not read as Not connected");
  const otherPrerequisite = await openSession(caller({ fault: JSON.stringify({ code: "prerequisite_missing", message: "x", parameters: [{ name: "draft", value: "false" }] }) }).call, SCHEDULER);
  assert.ok(!otherPrerequisite.ok && !notConnected(otherPrerequisite.refusal), "another missing prerequisite is not Not connected");
  // Dataverse's own failure, and no answer: not the adapter's words.
  const failed = await countRun(caller({ fault: "The plug-in timed out.", status: 500 }).call, SCHEDULER, OPERATION, undefined);
  assert.deepEqual(failed, { ok: false, refusal: { adapter: false, code: "500", message: "The plug-in timed out.", parameters: {}, status: 500 } });
  const silent = await countRun(caller({ status: 0 }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(!silent.ok && silent.refusal.status === 0 && !silent.refusal.adapter);
  // An answer that is no count is a failure: nothing is filled in.
  const good = json<Record<string, unknown>>("adapter", "run-count", "some-left-out.json");
  for (const broken of [
    undefined,
    "not json",
    JSON.stringify({ ...good, sent: { resources: 3 } }),
    JSON.stringify({ ...good, sent: { resources: 3, visits: -1 } }),
    JSON.stringify({ ...good, window: { end: "2026-11-18T23:00:00Z", start: "2026-11-18T23:00:00Z" } }),
    JSON.stringify({ ...good, days: 8 }),
    JSON.stringify({ ...good, mostDays: undefined }),
    // A kind of left-out record the board has no words for is not dropped from the count.
    JSON.stringify({ ...good, leftOut: [{ count: 1, first: [], what: "workSomethingNew" }] }),
    JSON.stringify({ ...good, refused: { code: 1 } }),
    // A count that answered reached Chrona: one without the plan, or with a plan not of its shape, is no count (brief S18).
    JSON.stringify({ ...good, allowance: undefined }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), state: "unlimited" } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), resourcesWithRequest: "3" } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), free: 0 } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), trialUsed: "no" } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), portalUrl: "portal" } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), state: "trial" } }),
    JSON.stringify({ ...good, allowance: { ...(good.allowance as object), trialEndsAt: "soon" } }),
  ]) {
    const answer = await countRun(caller(broken === undefined ? { outputs: {} } : { result: broken }).call, SCHEDULER, OPERATION, undefined);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a count: ${broken}`);
  }

  // ---------------------------------------------------------------- a start
  const starting = caller({ result: saved("adapter", "run-result", "fixed-date-travel-off.json") });
  const started = await startRun(starting.call, SCHEDULER, OPERATION, undefined);
  assert.deepEqual(JSON.parse(String(starting.asked[0]?.parameters.RequestJson)), { operationId: OPERATION });
  assert.ok(started.ok);
  assert.deepEqual([started.value.runId, started.value.visits, started.value.resources], ["7d3f1c7e-5b0a-4f6e-9a54-2f0c6f6f1a01", 5, 3]);
  // A start's answer with no time of its parts shows none; one that carries them is read as whole milliseconds.
  assert.equal(started.value.took, undefined);
  const timedStart = await startRun(caller({ result: saved("adapter", "run-result", "fixed-date-travel-off-timed.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(timedStart.ok);
  assert.deepEqual(timedStart.value.took, { check: 12, read: 1840, send: 2310 });
  // A time that is no whole number of milliseconds is an answer the board can't read, never a time shown.
  for (const stepMilliseconds of [null, "fast", { read: 1.5 }, { read: -1 }, { check: "12" }, { read: 1, send: null }]) {
    const answer = await startRun(caller({ result: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-result", "fixed-date-travel-off.json"), stepMilliseconds }) }).call, SCHEDULER, OPERATION, undefined);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not the steps' times: ${JSON.stringify(stepMilliseconds)}`);
  }
  // A refused start: the time of the parts that ran, from its own parameters.
  const refusedTimed = await startRun(caller({ fault: saved("adapter", "run-fault", "nothing-ready-timed.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(!refusedTimed.ok);
  assert.deepEqual(refusedTimes(refusedTimed.refusal), { check: 12, read: 1840 });
  assert.deepEqual(started.value.leftOut.map((one) => `${one.what} ${one.count}`), ["workNotReady 2", "workOutsideWindow 1", "heldWork 3", "resourcesNotReady 1", "resourcesNoAvailableTime 1"]);
  // A run already going: the refusal names it, so the board can follow it.
  const inFlight = await startRun(caller({ fault: saved("adapter", "run-fault", "run-in-flight.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(!inFlight.ok);
  assert.deepEqual([inFlight.refusal.code, inFlight.refusal.parameters.apiCode, inFlight.refusal.parameters.runId], ["operation_conflict", "run_in_flight", "dc4205c9-9390-41a7-85de-af6fca8194ff"]);
  // An answer that names no run is not a started run.
  const nameless = await startRun(caller({ result: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-result", "fixed-date-travel-off.json"), runId: "" }) }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(!nameless.ok && nameless.refusal.code === "bad_answer");
  // Each vehicle code with its resource: what places a warning about a vehicle shift on its resource's row.
  assert.deepEqual(started.value.vehicles[0], { id: "r-GVNbhcUboSkS2OjabF9f_w", resource: "a0000000-0000-4000-8000-000000000001" });
  for (const vehicles of [undefined, "none", [{ id: "r-1" }], [{ id: "", resource: "a" }]]) {
    const answer = await startRun(caller({ result: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-result", "fixed-date-travel-off.json"), vehicles }) }).call, SCHEDULER, OPERATION, undefined);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a vehicle list: ${JSON.stringify(vehicles)}`);
  }

  // Each fixed break at a work item's location with that work item: what places a warning about the break on its card.
  assert.deepEqual(started.value.heldBreaks, []);
  const withHeld = await startRun(caller({ result: saved("adapter", "run-result", "fixed-date-travel.json") }).call, SCHEDULER, OPERATION, undefined);
  assert.ok(withHeld.ok);
  assert.deepEqual(withHeld.value.heldBreaks, [
    { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-19-b3", work: "b0000000-0000-4000-8000-000000000003" },
    { id: "r-fOgkMnQn-FLTDEb_2QTmOw-2026-11-19-b1", work: "b0000000-0000-4000-8000-000000000005" },
  ]);
  for (const heldBreaks of ["none", [], [{ id: "r-1-2026-11-19-b1" }], [{ id: "", work: "w" }], [null]]) {
    const answer = await startRun(caller({ result: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-result", "fixed-date-travel-off.json"), heldBreaks }) }).call, SCHEDULER, OPERATION, undefined);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a list of held work's breaks: ${JSON.stringify(heldBreaks)}`);
  }

  // ---------------------------------------------------------------- the board's own session
  const sessions = caller({ outputs: { Session: saved("adapter", "run-exchange", "session.json") } });
  const session = await openSession(sessions.call, SCHEDULER);
  assert.deepEqual(sessions.asked, [{ name: "chr_ChronaSolveSession", parameters: { CalendarId: "0F1E2D3C-0000-4000-8000-0000000000AA", SolutionType: "scheduler" } }]);
  assert.ok(session.ok);
  // The plan's ceiling for one run is the session's solverSeconds.max; a route plan session answers its travel fill budget too (S17.2's saved session).
  assert.deepEqual(session.value, { apiBaseUrl: "https://api.chrona.example", fillSeconds: 600, limitSeconds: 60, token: "session-token-of-the-saved-exchange" });
  for (const broken of [{ ...json<Record<string, unknown>>("adapter", "run-exchange", "session.json"), token: "" }, { ...json<Record<string, unknown>>("adapter", "run-exchange", "session.json"), solverSeconds: {} }, { ...json<Record<string, unknown>>("adapter", "run-exchange", "session.json"), apiBaseUrl: "ftp://x" }]) {
    const answer = await openSession(caller({ outputs: { Session: JSON.stringify(broken) } }).call, SCHEDULER);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer");
  }
  // A route plan session answers the travel fill's budget (S17.1, travelFillSeconds): the board follows a run that works out travel times that much longer.
  const routeSession = await openSession(caller({ outputs: { Session: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-exchange", "session.json"), travelFillSeconds: 600, travelMaxLocations: 1000 }) } }).call, SCHEDULER);
  assert.ok(routeSession.ok && routeSession.value.fillSeconds === 600);
  for (const fill of [0, -1, 1.5, "600"]) {
    const answer = await openSession(caller({ outputs: { Session: JSON.stringify({ ...json<Record<string, unknown>>("adapter", "run-exchange", "session.json"), travelFillSeconds: fill }) } }).call, SCHEDULER);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a fill budget: ${String(fill)}`);
  }
  const noSession = await openSession(caller({ fault: "No Chrona connection.", status: 400 }).call, SCHEDULER);
  assert.ok(!noSession.ok && !noSession.refusal.adapter && noSession.refusal.message === "No Chrona connection.");

  // ---------------------------------------------------------------- the run on Chrona's API
  const held: RunSession = session.value;
  const RUN = "5b0f7c1e-6d1a-4d1c-9a57-2f1f0c7a9e11";
  interface Call { url: string; method: string; headers: Record<string, string> }
  const apiOf = (status: number, body: string): { api: ApiFetch; calls: Call[] } => {
    const calls: Call[] = [];
    return { api: (url, init) => (calls.push({ headers: init.headers, method: init.method, url }), Promise.resolve({ status, text: () => Promise.resolve(body) })), calls };
  };
  // The status: the metadata alone, asked with the session's token.
  const queued = apiOf(200, saved("route-plans", "api-answer", "accepted.json"));
  const status = await readStatus(queued.api, held, RUN);
  assert.deepEqual(queued.calls, [{ headers: { Accept: "application/json", Authorization: "Bearer session-token-of-the-saved-exchange" }, method: "GET", url: `https://api.chrona.example${RUN_PATH}/${RUN}/metadata` }]);
  // The run's own time limit is the metadata's spentLimit; a queued run has counted nothing, so it reports no count.
  assert.deepEqual(status, { ok: true, value: { id: RUN, limitSeconds: 30, status: "SOLVING_SCHEDULED", submitted: "2026-11-18T01:00:00.000Z" } });
  assert.ok(status.ok && isWorking(status.value.status));
  // A working run: the solver's live count of scenarios evaluated, as the metadata answers it (Matt 2026-11-19: "I
  // specifically asked for scenarios count evaluation").
  const accepted = json<Record<string, unknown>>("route-plans", "api-answer", "accepted.json");
  const solving = await readStatus(apiOf(200, JSON.stringify({ ...accepted, scenariosEvaluated: 1_234_567, solverStatus: "SOLVING_ACTIVE", spentLimit: "PT1M30S", startDateTime: "2026-11-18T01:00:01.000Z" })).api, held, RUN);
  assert.ok(solving.ok);
  assert.deepEqual([solving.value.scenarios, solving.value.limitSeconds, solving.value.started], [1_234_567, 90, "2026-11-18T01:00:01.000Z"]);
  assert.deepEqual([durationSeconds("PT30S"), durationSeconds("PT10M"), durationSeconds("PT1H"), durationSeconds("PT1M5S"), durationSeconds("PT0S"), durationSeconds("30"), durationSeconds("P1D"), durationSeconds(30)], [30, 600, 3600, 65, undefined, undefined, undefined, undefined]);
  // No limit in the answer: none is borrowed (useBoardRun says the status can't be read once the run has started).
  const { spentLimit: _limit, ...noLimit } = accepted;
  const unlimited = await readStatus(apiOf(200, JSON.stringify(noLimit)).api, held, RUN);
  assert.ok(unlimited.ok && unlimited.value.limitSeconds === undefined);
  // A count or a limit that is not its shape is no status: never read as 0 or as another limit.
  // A run working out its travel times (S16's SOLVING_STARTED): a working state the board reads, never an answer it can't.
  const fillingTravel = await readStatus(apiOf(200, JSON.stringify({ ...accepted, solverStatus: "SOLVING_STARTED", startDateTime: "2026-11-18T01:00:01.000Z" })).api, held, RUN);
  assert.ok(fillingTravel.ok && fillingTravel.value.status === "SOLVING_STARTED" && isWorking(fillingTravel.value.status) && fillingTravel.value.active === undefined);
  // Solving: Timefold's activeDateTime, the moment the solving phase began, which the bar measures from.
  const activeRun = await readStatus(apiOf(200, JSON.stringify({ ...accepted, activeDateTime: "2026-11-18T01:04:00.000Z", solverStatus: "SOLVING_ACTIVE", startDateTime: "2026-11-18T01:00:01.000Z" })).api, held, RUN);
  assert.ok(activeRun.ok && activeRun.value.active === "2026-11-18T01:04:00.000Z" && activeRun.value.started === "2026-11-18T01:00:01.000Z");
  // A run that failed for its travel times: its code and its numbers, as Chrona answers them.
  const failedTravel = await readStatus(
    apiOf(200, JSON.stringify({ ...accepted, failureCode: "travel_locations_over_limit", failureMessage: "1200 locations; the most is 1000.", failureParameters: { locations: 1200, most: 1000 }, solverStatus: "SOLVING_FAILED" })).api,
    held,
    RUN,
  );
  assert.ok(failedTravel.ok);
  assert.deepEqual([failedTravel.value.failureCode, failedTravel.value.failureParameters], ["travel_locations_over_limit", { locations: 1200, most: 1000 }]);
  const retry = await readStatus(apiOf(200, JSON.stringify({ ...accepted, failureCode: "travel_allowance_used", failureParameters: { retryAt: "2026-11-19T00:00:00.000Z" }, solverStatus: "SOLVING_FAILED" })).api, held, RUN);
  assert.ok(retry.ok && retry.value.failureParameters?.retryAt === "2026-11-19T00:00:00.000Z");
  // Places Chrona has no travel for (travel sources design, "Failure states"): the count of places in no region (its
  // lists of the request's own ids or positions are read for their shape and not held: a run's start names the records),
  // and the regions the places span.
  const outside = await readStatus(apiOf(200, JSON.stringify({ ...accepted, failureCode: "travel_outside_coverage", failureParameters: { locations: 2, outside: [{ type: "VISIT", visitId: "w1" }], places: [0, 3] }, solverStatus: "SOLVING_FAILED" })).api, held, RUN);
  assert.ok(outside.ok);
  assert.deepEqual([outside.value.failureCode, outside.value.failureParameters], ["travel_outside_coverage", { locations: 2 }]);
  const mixed = await readStatus(apiOf(200, JSON.stringify({ ...accepted, failureCode: "travel_regions_mixed", failureParameters: { regions: ["eu", "au"] }, solverStatus: "SOLVING_FAILED" })).api, held, RUN);
  assert.ok(mixed.ok);
  assert.deepEqual(mixed.value.failureParameters, { regions: ["eu", "au"] });
  // A code the control has no words for is read as it came, so it is logged with its code.
  const newCode = await readStatus(apiOf(200, JSON.stringify({ ...accepted, failureCode: "travel_something_new", solverStatus: "SOLVING_FAILED" })).api, held, RUN);
  assert.ok(newCode.ok && newCode.value.failureCode === "travel_something_new");
  // The locations no road reaches, from the validation warnings under Timefold's codes; the solver's other issues are not read here.
  const warned = await readStatus(
    apiOf(
      200,
      JSON.stringify({
        ...json<{ metadata: Record<string, unknown> }>("route-plans", "api-answer", "completed.json").metadata,
        validationResult: {
          issues: [
            { code: "LOCATION_REFERENCED_BY_VISIT_OUT_OF_MAP", detail: { type: "VISIT", visitId: "b0000000-0000-4000-8000-000000000007" }, severity: "WARNING" },
            { code: "LOCATION_REFERENCED_BY_VEHICLE_SHIFT_OUT_OF_MAP", detail: { type: "VEHICLE_SHIFT", vehicleShiftId: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18" }, severity: "WARNING" },
            { code: "LOCATION_REFERENCED_BY_BREAK_OUT_OF_MAP", detail: { breakId: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18-b1", type: "BREAK" }, severity: "WARNING" },
            { code: "SOMETHING_OF_THE_SOLVERS", detail: {}, severity: "WARNING" },
          ],
          status: "WARNINGS",
        },
      }),
    ).api,
    held,
    RUN,
  );
  assert.ok(warned.ok);
  assert.deepEqual(warned.value.outOfMap, [
    { id: "b0000000-0000-4000-8000-000000000007", kind: "visit" },
    { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18", kind: "vehicleShift" },
    { id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-18-b1", kind: "break" },
  ]);
  for (const bad of [
    { scenariosEvaluated: -1 },
    { scenariosEvaluated: 1.5 },
    { scenariosEvaluated: "12" },
    { spentLimit: "soon" },
    { spentLimit: 30 },
    { activeDateTime: "soon" },
    { failureCode: 12 },
    { failureCode: "" },
    { failureParameters: { locations: "1200" } },
    { failureParameters: { retryAt: "tomorrow" } },
    { failureParameters: { other: 1 } },
    { failureParameters: { regions: "eu" } },
    { failureParameters: { starting: "true" } },
    { failureParameters: { regions: [1] } },
    { failureParameters: { outside: ["w1"] } },
    { failureParameters: { places: ["0"] } },
    // The key's count of unanswered trips is gone with the key.
    { failureParameters: { pairs: 3 } },
    { failureParameters: [1] },
    { validationResult: { issues: "none" } },
    { validationResult: { issues: [{ code: "LOCATION_REFERENCED_BY_VISIT_OUT_OF_MAP", detail: {} }] } },
  ]) {
    const answer = await readStatus(apiOf(200, JSON.stringify({ ...accepted, solverStatus: "SOLVING_ACTIVE", startDateTime: "2026-11-18T01:00:01.000Z", ...bad })).api, held, RUN);
    assert.ok(!answer.ok && answer.failure.kind === "unreadable", `not a status: ${JSON.stringify(bad)}`);
  }
  // A completed run: its plan's two counts. A break in an itinerary is no work item.
  const completed = apiOf(200, saved("route-plans", "api-answer", "completed.json"));
  const plan = await readPlan(completed.api, held, RUN);
  assert.equal(completed.calls[0]?.url, `https://api.chrona.example${RUN_PATH}/${RUN}`);
  assert.ok(plan.ok);
  // With the plan's travel from Timefold's kpis beside it: totalTravelTime and totalTravelDistanceMeters, and their three
  // parts, from the start to the first stop, between stops and home, which add up to them.
  assert.deepEqual([plan.value.status.status, plan.value.status.started, plan.value.status.completed, plan.value.plan], [
    "SOLVING_COMPLETED",
    "2026-11-18T01:00:01.000Z",
    "2026-11-18T01:00:31.000Z",
    { placed: 5, travel: { meters: 26200, parts: { between: { meters: 6100, seconds: 660 }, first: { meters: 12600, seconds: 1320 }, home: { meters: 7500, seconds: 900 } }, seconds: 2880 }, unassigned: 0 },
  ]);
  // A validation result that names no location no road reaches: none listed.
  assert.equal(plan.value.status.outOfMap, undefined);
  // No kpis: no travel read, never zero. Kpis that are not their shape: no plan.
  const completedJson = json<Record<string, unknown>>("route-plans", "api-answer", "completed.json");
  const { kpis: _kpis, ...noKpis } = completedJson;
  const bare = await readPlan(apiOf(200, JSON.stringify(noKpis)).api, held, RUN);
  assert.ok(bare.ok && bare.value.plan !== undefined && bare.value.plan.travel === undefined);
  const zero = await readPlan(apiOf(200, JSON.stringify({ ...completedJson, kpis: { totalTravelTime: "PT0S", travelTimeBetweenVisits: "PT0S", travelTimeFromLastVisitToEndLocation: "PT0S", travelTimeFromStartLocationToFirstVisit: "PT0S" } })).api, held, RUN);
  assert.ok(zero.ok && zero.value.plan?.travel?.seconds === 0 && zero.value.plan.travel.meters === undefined);
  // A part missing, or parts that do not add up to the total, are not Timefold's split: no part is taken as zero.
  const parts = { travelTimeBetweenVisits: "PT11M", travelTimeFromLastVisitToEndLocation: "PT15M", travelTimeFromStartLocationToFirstVisit: "PT22M" };
  for (const kpis of [{}, { totalTravelTime: "PT48M" }, { ...parts, totalTravelTime: "PT50M" }, { ...parts, totalTravelTime: "PT48M", travelTimeBetweenVisits: "soon" }, { totalTravelTime: "soon" }, { totalTravelDistanceMeters: 5, totalTravelTime: 60 }, { totalTravelDistanceMeters: -1, totalTravelTime: "PT1M" }, "none"]) {
    const answer = await readPlan(apiOf(200, JSON.stringify({ ...completedJson, kpis })).api, held, RUN);
    assert.ok(!answer.ok && answer.failure.kind === "unreadable", `not kpis: ${JSON.stringify(kpis)}`);
  }
  assert.deepEqual([spanSeconds("PT0S"), spanSeconds("PT14H20M"), spanSeconds("P1D"), spanSeconds(0)], [0, 51_600, undefined, undefined]);
  // A stop: the run as a read answers it, with the best plan it had, or none.
  const stopping = apiOf(200, saved("route-plans", "api-answer", "stopped-with-plan.json"));
  const stopped = await stopRun(stopping.api, held, RUN);
  assert.deepEqual([stopping.calls[0]?.method, stopping.calls[0]?.url], ["DELETE", `https://api.chrona.example${RUN_PATH}/${RUN}`]);
  assert.ok(stopped.ok);
  assert.deepEqual([stopped.value.status.status, stopped.value.plan], ["SOLVING_INCOMPLETE", { placed: 2, unassigned: 3 }]);
  const early = await stopRun(apiOf(200, saved("route-plans", "api-answer", "stopped-without-plan.json")).api, held, RUN);
  assert.ok(early.ok && early.value.plan === undefined && early.value.status.status === "SOLVING_INCOMPLETE");
  // Not stopped in time (202): the run's metadata, still working; the board keeps following it.
  const slow = await stopRun(apiOf(202, JSON.stringify({ ...json<Record<string, unknown>>("route-plans", "api-answer", "accepted.json"), solverStatus: "SOLVING_ACTIVE", startDateTime: "2026-11-18T01:00:01.000Z" })).api, held, RUN);
  assert.ok(slow.ok && slow.value.plan === undefined && isWorking(slow.value.status.status));
  // A dataset the solver refused: its status, and no plan.
  const invalid = await readPlan(apiOf(200, saved("route-plans", "api-answer", "dataset-invalid.json")).api, held, RUN);
  assert.ok(invalid.ok && invalid.value.status.status === "DATASET_INVALID" && invalid.value.plan === undefined);
  // Chrona's refusal, no answer, and an answer that is no run's: each a failure of its kind.
  const gone = await readStatus(apiOf(404, JSON.stringify({ code: "not_found", message: "Run not found." })).api, held, RUN);
  assert.deepEqual(gone, { failure: { code: "not_found", kind: "http", message: "Run not found.", status: 404 }, ok: false });
  const offline = await readStatus(() => Promise.reject(new Error("Failed to fetch")), held, RUN);
  assert.deepEqual(offline, { failure: { kind: "network", message: "Failed to fetch", status: 0 }, ok: false });
  for (const body of ["", "{}", JSON.stringify({ ...json<Record<string, unknown>>("route-plans", "api-answer", "accepted.json"), solverStatus: "SOLVING_SOMETHING" }), JSON.stringify({ ...json<Record<string, unknown>>("route-plans", "api-answer", "accepted.json"), id: "another-run" })]) {
    const answer = await readStatus(apiOf(200, body).api, held, RUN);
    assert.ok(!answer.ok && answer.failure.kind === "unreadable", `not a status: ${body}`);
  }
  // A plan that is not its shape is not read as a plan with nothing placed.
  const whole = json<{ metadata: unknown; modelOutput: Record<string, unknown> }>("route-plans", "api-answer", "completed.json");
  for (const output of [{ unassignedVisits: [] }, { vehicles: [{ id: "r-1" }] }, { vehicles: [{ id: "r-1", shifts: [{ id: "s", itinerary: [{ id: "w-1" }] }] }] }, { ...whole.modelOutput, unassignedVisits: "none" }]) {
    const answer = await readPlan(apiOf(200, JSON.stringify({ metadata: whole.metadata, modelOutput: output })).api, held, RUN);
    assert.ok(!answer.ok && answer.failure.kind === "unreadable", `not a plan: ${JSON.stringify(output)}`);
  }
  const noOutput = await readPlan(apiOf(200, JSON.stringify({ metadata: whole.metadata })).api, held, RUN);
  assert.ok(!noOutput.ok);
  // A visit in an itinerary that no road leads to has no times (TEST, 2026-11-25, run d9b58f59): it counts as left
  // unassigned, never as placed, so In the plan and Left unassigned agree with what the plan's read saves.
  {
    const counted = await readPlan(apiOf(200, JSON.stringify({ metadata: whole.metadata, modelOutput: whole.modelOutput })).api, held, RUN);
    assert.ok(counted.ok && counted.value.plan);
    const vehicles = JSON.parse(JSON.stringify(whole.modelOutput.vehicles)) as { shifts: { itinerary?: Record<string, unknown>[] }[] }[];
    const first = vehicles.flatMap((vehicle) => vehicle.shifts).flatMap((shift) => shift.itinerary ?? []).find((item) => item.kind === "VISIT" && item.pinned !== true) as Record<string, unknown>;
    for (const member of ["arrivalTime", "startServiceTime", "departureTime", "effectiveServiceDuration", "travelTimeFromPreviousStandstill", "travelDistanceMetersFromPreviousStandstill"]) delete first[member];
    first.unreachable = true;
    const noRoad = await readPlan(apiOf(200, JSON.stringify({ metadata: whole.metadata, modelOutput: { ...whole.modelOutput, vehicles } })).api, held, RUN);
    assert.ok(noRoad.ok && noRoad.value.plan);
    assert.deepEqual([noRoad.value.plan.placed, noRoad.value.plan.unassigned], [counted.value.plan.placed - 1, counted.value.plan.unassigned + 1]);
  }

  // ---------------------------------------------------------------- a plan that breaks a rule, and how many times
  // The saved run of work under way that breaks a rule (run-exchange/plan-under-way-conflict.json, -1hard): the plan says
  // it breaks rules; its saved score analysis counts each match of a hard rule. A score that is no score is no plan.
  {
    const conflictPlan = json<{ metadata: { id: string; score: string } }>("adapter", "run-exchange", "plan-under-way-conflict.json");
    const conflictRun = conflictPlan.metadata.id;
    const broken = await readPlan(apiOf(200, JSON.stringify(conflictPlan)).api, held, conflictRun);
    assert.ok(broken.ok && broken.value.plan?.breaksRules === true, "a plan below 0hard breaks rules");
    assert.equal(hardOf("0hard/-5medium/-1skill/-600overtime/-7soft").ok && (hardOf("0hard/-5medium/-1skill/-600overtime/-7soft") as { below: boolean }).below, false);
    assert.deepEqual(hardOf("-2hard/0medium/0skill/0overtime/0soft"), { below: true, ok: true });
    assert.deepEqual(hardOf(undefined), { below: false, ok: true });
    // The three-part text is no score of a route plan: it is not read as one.
    for (const bad of ["-1hard", "hard/0medium/0skill/0overtime/0soft", "0hard/0medium/0soft", 7]) {
      assert.deepEqual(hardOf(bad), { ok: false }, String(bad));
    }
    const unscored = await readPlan(apiOf(200, JSON.stringify({ ...conflictPlan, metadata: { ...conflictPlan.metadata, score: "bad" } })).api, held, conflictRun);
    assert.ok(!unscored.ok);
    const analysis = saved("adapter", "run-exchange", "analysis-under-way-conflict.json");
    const counter = apiOf(200, analysis);
    const counted = await readConflictCount(counter.api, held, conflictRun);
    assert.deepEqual(counted, { ok: true, value: 1 });
    assert.equal(counter.calls[0]?.url, `${held.apiBaseUrl}${RUN_PATH}/${conflictRun}/score-analysis`);
    // An analysis that is not its shape, or a refusal: a failure, never 0.
    const parsed = JSON.parse(analysis) as { constraints: { matchCount: unknown }[] };
    for (const body of [JSON.stringify({ score: "x" }), JSON.stringify({ ...parsed, constraints: parsed.constraints.map((one, index) => (index === 0 ? { ...one, matchCount: -1 } : one)) })]) {
      const failed = await readConflictCount(apiOf(200, body).api, held, conflictRun);
      assert.ok(!failed.ok && failed.failure.kind === "unreadable");
    }
    assert.ok(!(await readConflictCount(apiOf(503, "{}").api, held, conflictRun)).ok);
  }

  // ---------------------------------------------------------------- the planner's id for a start
  assert.equal(newOperationId(() => OPERATION), OPERATION);
  assert.throws(() => newOperationId(() => ""), /no random id/);
  assert.throws(() => newOperationId(() => "short"), /no random id/);

  console.log("boardRun tests passed");
})().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
