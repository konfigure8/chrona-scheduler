/**
 * A run's plan as a proposal and its save (SchedulerBoard/boardProposal.ts, and the read of the run's dates in
 * boardRead.ts), held to the saved exchanges of packages/chrona-contracts: the requests of a plan, a check, a save
 * and a receipt's read (cases/adapter/prepare-request, apply-request, read-request), and their answers
 * (prepare-result, apply-result). The plan is compared with the records the board read; what the check is sent is what
 * the board showed; an answer that is not its shape is a failure, never an empty plan or a save that looks done.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  APPLY_ACTION,
  PREPARE_ACTION,
  type RunPlanRead,
  applyRequest,
  applySave,
  countsOf,
  prepareRequest,
  prepareSave,
  proposalOf,
  proposedWork,
  readReceipt,
  readRunPlan,
} from "../SchedulerBoard/boardProposal";
import { type ReadWork, readWorkOfWindow } from "../SchedulerBoard/boardRead";
import { type ActionCall, spanSeconds } from "../SchedulerBoard/boardRun";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = (...path: string[]): string => readFileSync(join(CASES, ...path), "utf8");
const json = <T>(...path: string[]): T => JSON.parse(saved(...path)) as T;

const SCHEDULER = "{0F1E2D3C-0000-4000-8000-0000000000AA}";
const RUN = "7d3f1c7e-5b0a-4f6e-9a54-2f0c6f6f1a01";
const OPERATION = "5b2f6c1e-9d0a-4c3b-8e47-0a1b2c3d4e60";
const W = (n: number): string => `b0000000-0000-4000-8000-0000000000${String(n).padStart(2, "0")}`;
const R = (n: number): string => `a0000000-0000-4000-8000-00000000000${n}`;

interface Asked { name: string; parameters: Record<string, unknown> }
/** The action's caller, answering as Dataverse does: a result, or a refusal whose message is the fault as JSON. */
function caller(...answers: { result?: string; fault?: string; status?: number }[]): { call: ActionCall; asked: Asked[] } {
  const asked: Asked[] = [];
  const call: ActionCall = (request) => {
    const answer = answers[Math.min(asked.length, answers.length - 1)] ?? {};
    asked.push({ name: request.name, parameters: request.parameters });
    if (answer.fault !== undefined || answer.status !== undefined) {
      const status = answer.status ?? 400;
      return Promise.resolve({ error: { code: status === 0 ? "network" : String(status), message: answer.fault ?? "" }, ok: false, outputs: {}, status });
    }
    return Promise.resolve({ ok: true, outputs: { ResultJson: answer.result }, status: 200 });
  };
  return { asked, call };
}
const requestOf = (asked: Asked | undefined): unknown => JSON.parse(String(asked?.parameters.RequestJson));

/** The work the board read for the run's dates: what the contract's check requests say the board showed. */
const line = (n: number, more: Partial<ReadWork>): ReadWork => ({ causes: [], id: W(n), label: `WO-10${String(n).padStart(2, "0")}`, status: "ready", ...more });
const work = new Map<string, ReadWork>(
  [
    line(1, { end: "2026-11-19T09:00:00Z", start: "2026-11-19T08:00:00Z" }),
    line(2, { end: "2026-11-19T13:30:00Z", resource: R(1), start: "2026-11-19T12:00:00Z" }),
    line(8, { end: "2026-11-20T10:00:00Z", resource: R(2), start: "2026-11-20T09:00:00Z" }),
    line(4, { end: "2026-11-20T01:00:00Z", resource: R(3), start: "2026-11-20T00:00:00Z" }),
    line(11, { end: "2026-11-20T15:00:00Z", start: "2026-11-20T14:00:00Z" }),
  ].map((one) => [one.id, one]),
);
const rows = new Set([R(1), R(2), R(3)]);

void (async () => {
  // ---------------------------------------------------------------- the plan, by record
  const planCall = caller({ result: saved("prepare-result", "plan.json") });
  const read = await readRunPlan(planCall.call, SCHEDULER, RUN);
  assert.deepEqual([planCall.asked.length, planCall.asked[0]?.name, planCall.asked[0]?.parameters.CalendarId], [1, PREPARE_ACTION, "0F1E2D3C-0000-4000-8000-0000000000AA"]);
  assert.deepEqual(requestOf(planCall.asked[0]), json("prepare-request", "plan.json"));
  assert.ok(read.ok);
  const plan: RunPlanRead = read.value;
  assert.deepEqual([plan.placements.length, plan.unassigned, plan.unassignments, plan.window], [3, [W(4), W(11)], [], { end: "2026-11-20T23:00:00Z", start: "2026-11-18T23:00:00Z" }]);
  const withOff = await readRunPlan(caller({ result: saved("prepare-result", "plan-unassignment.json") }).call, SCHEDULER, RUN);
  assert.ok(withOff.ok);
  assert.deepEqual(withOff.value.unassignments, [{ end: "2026-11-20T01:00:00Z", from: R(3), start: "2026-11-20T00:00:00Z", work: W(4) }]);
  // An answer that is not a plan is a failure, never a plan of nothing.
  const whole = json<Record<string, unknown>>("prepare-result", "plan.json");
  for (const broken of [
    { ...whole, runId: "another-run" },
    { ...whole, placements: undefined },
    { ...whole, placements: [{ work: W(1), start: "soon", end: "2026-11-19T09:00:00Z" }] },
    { ...whole, unassigned: [W(1)] },
    { ...whole, unassignments: [{ from: R(1), work: W(1) }] },
    { ...whole, window: { end: "2026-11-18T23:00:00Z", start: "2026-11-18T23:00:00Z" } },
    { status: "prepared" },
  ]) {
    const answer = await readRunPlan(caller({ result: JSON.stringify(broken) }).call, SCHEDULER, RUN);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", JSON.stringify(broken));
  }
  // With travel on, the plan answers each placement's trip, each vehicle shift's totals and the plan's kpis under
  // Timefold's names (brief S17, "The travel the solver answers"; S17.2's saved plan): read as seconds and meters.
  const travelCase = json<Record<string, unknown>>("prepare-result", "plan-travel.json");
  const travelled = await readRunPlan(caller({ result: saved("prepare-result", "plan-travel.json") }).call, SCHEDULER, travelCase.runId as string, true);
  assert.ok(travelled.ok);
  assert.deepEqual(
    travelled.value.placements.map((one) => one.travel),
    (travelCase.placements as { arrivalTime: string }[]).map((one, index) => ({ arrival: one.arrivalTime, ...[{ meters: 2256, seconds: 385 }, { meters: 3806, seconds: 608 }, { meters: 3181, seconds: 518 }][index] })),
  );
  assert.deepEqual(travelled.value.kpis, {
    meters: {
      averageTravelDistanceMetersPerVisit: 7848,
      totalTravelDistanceMeters: 23544,
      travelDistanceBetweenVisitsMeters: 3806,
      travelDistanceFromLastVisitToEndLocationMeters: 14301,
      travelDistanceFromStartLocationToFirstVisitMeters: 5437,
    },
    seconds: { averageTravelTimePerVisit: 1250, totalTravelTime: 3750, travelTimeBetweenVisits: 608, travelTimeFromLastVisitToEndLocation: 2239, travelTimeFromStartLocationToFirstVisit: 903 },
  });
  const shifts = travelled.value.shifts ?? [];
  assert.equal(shifts.length, (travelCase.shifts as unknown[]).length);
  assert.deepEqual([shifts[0]?.resource, shifts[0]?.startTime, shifts[0]?.seconds.travelTimeFromLastVisitToEndLocation, shifts[0]?.meters.travelDistanceFromLastVisitToEndLocationMeters, shifts[0]?.endLocationArrivalTime], [
    "a0000000-0000-4000-8000-000000000001",
    "2026-11-19T07:00:00Z",
    1731,
    11188,
    "2026-11-19T15:10:09Z",
  ]);
  // Each shift's itinerary in its order (S17.2 follow-ups): visits by work item, breaks with their times and, for a
  // break with a location (held work), the trip to it.
  const savedShifts = travelCase.shifts as { itinerary: Record<string, unknown>[] }[];
  assert.deepEqual(
    shifts.map((shift) => shift.itinerary.map((item) => (item.kind === "VISIT" ? `V:${item.id}` : "floating" in item ? `F:${item.id}` : `B:${item.startTime}-${item.endTime}${item.travel ? `:${item.travel.seconds}s/${item.travel.meters ?? "-"}m` : ""}`))),
    savedShifts.map((shift) =>
      shift.itinerary.map((item) => {
        const trip = item.travelTimeFromPreviousStandstill === undefined ? "" : `:${spanSeconds(item.travelTimeFromPreviousStandstill)}s/${(item.travelDistanceMetersFromPreviousStandstill as number | undefined) ?? "-"}m`;
        return item.kind === "VISIT" ? `V:${item.id as string}` : `B:${item.startTime as string}-${item.endTime as string}${trip}`;
      }),
    ),
  );
  const heldTrip = shifts.flatMap((shift) => shift.itinerary).find((item) => item.kind === "BREAK" && !("floating" in item) && item.travel !== undefined);
  assert.ok(heldTrip && heldTrip.kind === "BREAK" && !("floating" in heldTrip) && heldTrip.travel && heldTrip.travel.seconds > 0, "the saved plan holds a trip to held work");
  // A shift whose arrival home can't be determined answers none, and none is read.
  assert.equal(shifts[2]?.endLocationArrivalTime, undefined);
  // Each shift's travel parts add up to its total, as Timefold sums them.
  for (const shift of shifts) {
    assert.equal(shift.seconds.travelTimeFromStartLocationToFirstVisit + shift.seconds.travelTimeBetweenVisits + shift.seconds.travelTimeFromLastVisitToEndLocation, shift.seconds.totalTravelTime);
  }
  // The same plan read for a setup without travel is an answer that can't be read; so is a travel setup's plan that lacks any of its travel.
  const offRead = await readRunPlan(caller({ result: saved("prepare-result", "plan-travel.json") }).call, SCHEDULER, travelCase.runId as string);
  assert.ok(!offRead.ok && offRead.refusal.code === "bad_answer");
  const noTravel = await readRunPlan(caller({ result: saved("prepare-result", "plan.json") }).call, SCHEDULER, RUN, true);
  assert.ok(!noTravel.ok && noTravel.refusal.code === "bad_answer");
  const travelPlacements = travelCase.placements as Record<string, unknown>[];
  const [firstTrip, ...otherTrips] = travelPlacements;
  const { kpis: _kpis, ...withoutKpis } = travelCase;
  const { shifts: _shifts, ...withoutShifts } = travelCase;
  const { arrivalTime: _arrival, travelTimeFromPreviousStandstill: _time, travelDistanceMetersFromPreviousStandstill: _meters, ...untripped } = firstTrip ?? {};
  const firstItinerary = savedShifts[0]?.itinerary ?? [];
  /** The saved shifts with one shift's itinerary replaced (absent when `itinerary` is undefined). */
  const withItinerary = (at: number, itinerary: unknown[] | undefined): unknown[] =>
    (travelCase.shifts as Record<string, unknown>[]).map((shift, index) => {
      if (index !== at) return shift;
      const { itinerary: _old, ...rest } = shift;
      return itinerary === undefined ? rest : { ...rest, itinerary };
    });
  for (const broken of [
    withoutKpis,
    withoutShifts,
    { ...travelCase, placements: [untripped, ...otherTrips] },
    { ...travelCase, kpis: { ...(travelCase.kpis as object), totalTravelTime: "soon" } },
    { ...travelCase, kpis: { ...(travelCase.kpis as object), totalTravelDistanceMeters: -1 } },
    { ...travelCase, shifts: [{ startTime: "2026-11-19T07:00:00Z", metrics: {} }] },
    { ...travelCase, shifts: [{ ...(travelCase.shifts as Record<string, unknown>[])[0], startTime: "soon" }, ...(travelCase.shifts as unknown[]).slice(1)] },
    // The itinerary: required, each item its shape, and each placement one visit of one itinerary.
    { ...travelCase, shifts: withItinerary(0, undefined) },
    { ...travelCase, shifts: withItinerary(0, [{ id: "x", kind: "TRAVEL" }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "", kind: "BREAK", startTime: "2026-11-19T15:00:00Z", endTime: "2026-11-19T15:30:00Z" }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "b9", kind: "BREAK", startTime: "2026-11-19T16:00:00Z", endTime: "2026-11-19T15:30:00Z" }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "b9", kind: "BREAK", startTime: "2026-11-19T16:00:00Z", endTime: "2026-11-19T16:30:00Z", travelTimeFromPreviousStandstill: "soon" }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "b9", kind: "BREAK", startTime: "2026-11-19T16:00:00Z", endTime: "2026-11-19T16:30:00Z", travelDistanceMetersFromPreviousStandstill: 5 }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "b9", kind: "BREAK", startTime: "2026-11-19T16:00:00Z", endTime: "2026-11-19T16:30:00Z", unreachable: false }]) },
    { ...travelCase, shifts: withItinerary(0, firstItinerary.map((item) => (item.kind === "VISIT" ? { ...item, startServiceTime: "2026-11-19T08:00:00Z" } : item))) },
    // A placement in no itinerary, one in two, and a visit that is no placement.
    { ...travelCase, shifts: withItinerary(0, firstItinerary.filter((item) => item.kind !== "VISIT")) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: (firstTrip as { work: string }).work, kind: "VISIT" }]) },
    { ...travelCase, shifts: withItinerary(0, [...firstItinerary, { id: "b0000000-0000-4000-8000-000000000099", kind: "VISIT" }]) },
    { ...travelCase, placements: [{ ...firstTrip, travelTimeFromPreviousStandstill: "soon" }, ...otherTrips] },
    { ...travelCase, placements: [{ ...firstTrip, travelDistanceMetersFromPreviousStandstill: -1 }, ...otherTrips] },
    { ...travelCase, placements: [{ ...untripped, travelDistanceMetersFromPreviousStandstill: 5 }, ...otherTrips] },
    { ...travelCase, placements: [{ ...untripped, arrivalTime: "2026-11-19T07:48:00Z" }, ...otherTrips] },
  ]) {
    const answer = await readRunPlan(caller({ result: JSON.stringify(broken) }).call, SCHEDULER, travelCase.runId as string, true);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a plan with travel: ${JSON.stringify(broken).slice(0, 200)}`);
  }
  // A trip with no distance (the travel table gives none) has a time and no distance, never a zero one.
  const noDistance = await readRunPlan(
    caller({ result: JSON.stringify({ ...travelCase, placements: [{ ...untripped, arrivalTime: "2026-11-19T07:52:00Z", travelTimeFromPreviousStandstill: "PT0S" }, ...otherTrips] }) }).call,
    SCHEDULER,
    travelCase.runId as string,
    true,
  );
  assert.ok(noDistance.ok && noDistance.value.placements[0]?.travel?.seconds === 0 && noDistance.value.placements[0].travel.meters === undefined);
  // A trip that arrives after its service starts is no trip Timefold answers.
  const late = await readRunPlan(caller({ result: JSON.stringify({ ...travelCase, placements: [{ ...firstTrip, arrivalTime: (firstTrip as { end: string }).end }, ...otherTrips] }) }).call, SCHEDULER, travelCase.runId as string, true);
  assert.ok(!late.ok && late.refusal.code === "bad_answer");

  // Work under way (Matt 2026-11-20: "treat it as work under way, a visit pinned in the route with its real times"): the
  // plan answers it under `held`, pinned in its itinerary, never as a placement; a plan below 0hard names each rule it
  // breaks under `conflicts` ("a locked record that itself breaks a rule shows as a conflict").
  const underWayCase = json<Record<string, unknown>>("prepare-result", "plan-under-way.json");
  const underWay = await readRunPlan(caller({ result: saved("prepare-result", "plan-under-way.json") }).call, SCHEDULER, underWayCase.runId as string, true);
  assert.ok(underWay.ok, underWay.ok ? "" : underWay.refusal.message);
  assert.deepEqual(underWay.value.held, underWayCase.held);
  assert.equal(underWay.value.conflicts, undefined);
  assert.ok(underWay.value.shifts?.[0]?.itinerary.some((item) => item.kind === "VISIT" && item.pinned === true));
  const conflictCase = json<Record<string, unknown>>("prepare-result", "plan-under-way-conflict.json");
  const conflicted = await readRunPlan(caller({ result: saved("prepare-result", "plan-under-way-conflict.json") }).call, SCHEDULER, conflictCase.runId as string, true);
  assert.ok(conflicted.ok);
  assert.deepEqual(conflicted.value.conflicts, conflictCase.conflicts);
  const heldWork = (underWayCase.held as { work: string }[])[0]?.work ?? "";
  const underShifts = underWayCase.shifts as Record<string, unknown>[];
  const unpinned = underShifts.map((shift, index) =>
    index === 0 ? { ...shift, itinerary: (shift.itinerary as Record<string, unknown>[]).map((item) => (item.pinned === true ? { id: item.id, kind: "VISIT" } : item)) } : shift,
  );
  for (const broken of [
    { ...underWayCase, held: {} },
    { ...underWayCase, held: [{ work: heldWork, start: "2026-11-19T08:00:00Z", end: "2026-11-18T22:00:00Z" }] },
    { ...underWayCase, held: [{ work: heldWork, start: "soon", end: "2026-11-19T08:00:00Z" }] },
    { ...underWayCase, held: [...(underWayCase.held as unknown[]), ...(underWayCase.held as unknown[])] },
    // Held work that is also placed, or left unassigned; a pinned visit that is no held work, and held work not pinned.
    { ...underWayCase, unassigned: [...(underWayCase.unassigned as string[]), heldWork] },
    { ...underWayCase, held: undefined },
    { ...underWayCase, shifts: unpinned },
    { ...underWayCase, shifts: underShifts.map((shift, index) => (index === 0 ? { ...shift, itinerary: (shift.itinerary as Record<string, unknown>[]).map((item) => (item.pinned === true ? { ...item, pinned: false } : item)) } : shift)) },
    // Conflicts: a list of named rules, never an empty list or a rule with no name.
    { ...conflictCase, conflicts: [] },
    { ...conflictCase, conflicts: [{ work: heldWork }] },
    { ...conflictCase, conflicts: [{ rule: "Require skills", work: 7 }] },
    { ...conflictCase, conflicts: "Require skills" },
  ]) {
    const answer = await readRunPlan(caller({ result: JSON.stringify(broken) }).call, SCHEDULER, underWayCase.runId as string, true);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a plan with work under way: ${JSON.stringify(broken).slice(0, 160)}`);
  }
  // Held work outside a vehicle shift (a plan with no travel answers no shifts): not read.
  const { shifts: _noShifts, kpis: _noKpis, ...heldWithoutShifts } = underWayCase;
  const placementsOff = (underWayCase.placements as Record<string, unknown>[]).map(({ arrivalTime: _a, travelTimeFromPreviousStandstill: _t, travelDistanceMetersFromPreviousStandstill: _m, ...rest }) => rest);
  const heldOff = await readRunPlan(caller({ result: JSON.stringify({ ...heldWithoutShifts, placements: placementsOff }) }).call, SCHEDULER, underWayCase.runId as string);
  assert.ok(!heldOff.ok && heldOff.refusal.code === "bad_answer");

  // A plan with a floating break (brief S21): its itinerary names it by id, its moment is in `breaks`; neither is a stop.
  const floatingCase = json<Record<string, unknown>>("prepare-result", "plan-floating-break.json");
  const floating = await readRunPlan(caller({ result: saved("prepare-result", "plan-floating-break.json") }).call, SCHEDULER, floatingCase.runId as string, true);
  assert.ok(floating.ok, floating.ok ? "" : floating.refusal.message);
  assert.deepEqual(floating.value.breaks, floatingCase.breaks);
  assert.deepEqual(floating.value.shifts?.[0]?.itinerary[1], { floating: true, id: "r-GVNbhcUboSkS2OjabF9f_w-2026-11-16-f1", kind: "BREAK" });
  const floatingShifts = floatingCase.shifts as Record<string, unknown>[];
  const withItem = (item: Record<string, unknown>): Record<string, unknown> => ({ ...floatingCase, shifts: floatingShifts.map((shift) => ({ ...shift, itinerary: [...(shift.itinerary as unknown[]).slice(0, 1), item, ...(shift.itinerary as unknown[]).slice(2)] })) });
  for (const broken of [
    { ...floatingCase, breaks: [] },
    { ...floatingCase, breaks: [{ end: "2026-11-16T11:40:00Z", id: "x-f1", start: "2026-11-16T11:40:00Z" }] },
    { ...floatingCase, breaks: [{ end: "2026-11-16T11:40:00Z", id: "x-f1", late: false, start: "2026-11-16T11:10:00Z" }] },
    withItem({ floating: false, id: "x-f1", kind: "BREAK" }),
    withItem({ floating: true, id: "x-f1", kind: "BREAK", startTime: "2026-11-16T11:10:00Z" }),
  ]) {
    const answer = await readRunPlan(caller({ result: JSON.stringify(broken) }).call, SCHEDULER, floatingCase.runId as string, true);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", `not a plan with a floating break: ${JSON.stringify(broken).slice(0, 160)}`);
  }

  const gone = await readRunPlan(caller({ fault: saved("prepare-fault", "run-expired.json") }).call, SCHEDULER, RUN);
  assert.ok(!gone.ok);
  assert.deepEqual([gone.refusal.code, gone.refusal.adapter, gone.refusal.parameters.apiCode], ["expired", true, "run_expired"]);
  const silent = await readRunPlan(caller({ status: 0 }).call, SCHEDULER, RUN);
  assert.ok(!silent.ok && !silent.refusal.adapter && silent.refusal.status === 0);

  // ---------------------------------------------------------------- the plan against the records: the changes
  const proposal = proposalOf(plan, work, "fixedDate", rows);
  // WO-1001 had no resource, WO-1008 another one; WO-1002 is where the plan puts it and is no change.
  assert.deepEqual(proposal.changes, [
    { end: "2026-11-19T09:00:00Z", id: W(1), kind: "assign", start: "2026-11-19T08:00:00Z", to: R(1), work: W(1) },
    { end: "2026-11-20T10:00:00Z", from: R(2), id: W(8), kind: "move", start: "2026-11-20T09:00:00Z", to: R(1), work: W(8) },
  ]);
  // The plan places WO-1004 and WO-1011 nowhere and takes neither off. WO-1011 has no resource: nothing is written for
  // it, and it stays unassigned. The board read WO-1004 on Cai, and the plan does not take it off (pinned work is never
  // taken off, AdapterPlan.TakeOff): it keeps Cai after the save, so it is not counted.
  assert.equal(proposal.leftUnassigned, 1);
  assert.deepEqual(countsOf(proposal, new Set()), { cantSave: 0, cantUnassigned: 0, dropped: 0, droppedUnassigned: 0, leftUnassigned: 1, takenOff: 0, toSave: 2, unassigned: 1 });
  // A dropped move stays on its resource: no more work is unassigned. A dropped placement of work with no resource leaves it unassigned.
  assert.deepEqual(countsOf(proposal, new Set([W(8)])), { cantSave: 0, cantUnassigned: 0, dropped: 1, droppedUnassigned: 0, leftUnassigned: 1, takenOff: 0, toSave: 1, unassigned: 1 });
  assert.deepEqual(countsOf(proposal, new Set([W(1)])), { cantSave: 0, cantUnassigned: 0, dropped: 1, droppedUnassigned: 1, leftUnassigned: 1, takenOff: 0, toSave: 1, unassigned: 2 });
  // Work the board read with no resource, or did not read, that the plan places nowhere has none after the save.
  assert.equal(proposalOf({ ...plan, unassigned: [W(11), W(30)] }, work, "fixedDate", rows).leftUnassigned, 2);

  // Work the plan takes off its resource is a change like a placement.
  const off = proposalOf(withOff.value, work, "fixedDate", rows);
  assert.deepEqual(off.changes[2], { from: R(3), id: W(4), kind: "takeOff", work: W(4) });
  // One count of unassigned work, as the check counts it: what the plan had no place for, and what the save takes off.
  assert.deepEqual(countsOf(off, new Set()), { cantSave: 0, cantUnassigned: 0, dropped: 0, droppedUnassigned: 0, leftUnassigned: 1, takenOff: 1, toSave: 3, unassigned: 2 });
  // One count for one fact: the bar's count is the check's answer of the same exchange (prepared-unassignment.json,
  // the plug-in's AdapterPlan.LeftUnassigned): the work with no resource once the save is done, WO-1004 taken off among it.
  assert.equal(countsOf(off, new Set()).unassigned, json<{ unassigned: { count: number } }>("prepare-result", "prepared-unassignment.json").unassigned.count);
  // Work taken off whose change is dropped stays on its resource.
  assert.equal(countsOf(off, new Set([W(4)])).unassigned, 1);
  // Ids are compared as the board carries them: braces and case make no change.
  assert.equal(proposalOf({ ...plan, placements: [{ ...plan.placements[1]!, resource: `{${R(1).toUpperCase()}}`, work: `{${W(2).toUpperCase()}}` }], unassigned: [] }, work, "fixedDate", rows).changes.length, 0);

  // What the board leaves out of a save, before the server is asked.
  const moved = { ...plan, placements: [{ ...plan.placements[0]!, start: "2026-11-19T10:00:00Z", end: "2026-11-19T11:00:00Z" }, { end: "2026-11-19T13:30:00Z", start: "2026-11-19T12:00:00Z", work: W(2) }, { ...plan.placements[2]!, work: W(9) }], unassigned: [] };
  // Fixed date writes no time: a placement at another time than its record's can't be saved (the server's time_changed).
  assert.deepEqual(proposalOf(moved, work, "fixedDate", rows).changes.map((one) => [one.id, one.kind, one.cant]), [[W(1), "assign", "timeChanged"], [W(2), "move", "noResource"], [W(9), "assign", "notRead"]]);
  // Date range writes the time: the same placement is a change that can be saved.
  assert.deepEqual(proposalOf(moved, work, "dateRange", rows).changes.map((one) => [one.id, one.cant]), [[W(1), undefined], [W(2), "noResource"], [W(9), "notRead"]]);
  // A resource that is no row of the board can't be shown, so its placement can't be reviewed here.
  assert.equal(proposalOf(plan, work, "fixedDate", new Set([R(2)])).changes.every((one) => one.cant === "noResource"), true);
  // A placement the board leaves out, of work with no resource, leaves that work unassigned; one the board read no record for counts as none.
  assert.deepEqual(countsOf(proposalOf(moved, work, "fixedDate", rows), new Set([W(9)])), { cantSave: 2, cantUnassigned: 1, dropped: 1, droppedUnassigned: 0, leftUnassigned: 0, takenOff: 0, toSave: 0, unassigned: 1 });

  // ---------------------------------------------------------------- the check's request: what the board showed
  assert.deepEqual(prepareRequest(OPERATION, proposal, work, new Set([W(8)])), json("prepare-request", "prepare.json"));
  assert.deepEqual(prepareRequest(OPERATION, off, work, new Set()), json("prepare-request", "prepare-unassignment.json"));
  // A change the board leaves out is sent as dropped, and nothing is said to have been seen of it.
  const left = prepareRequest(OPERATION, proposalOf(moved, work, "fixedDate", rows), work, new Set());
  assert.deepEqual([left.dropped, left.seen], [[W(1), W(2), W(9)], []]);

  // ---------------------------------------------------------------- the board under review
  const shown = [work.get(W(2))!, work.get(W(8))!, line(20, { end: "2026-11-20T12:00:00Z", resource: R(2), start: "2026-11-20T11:00:00Z" })];
  const drawn = proposedWork(shown, off, work, new Set([W(8)]));
  const at = (id: string): (string | undefined)[] => {
    const one = drawn.find((item) => item.id === id);
    return [one?.resource, one?.start];
  };
  // Unchanged and dropped work stays where its record holds it; a kept placement is at the plan's resource; work taken
  // off has none; a change from outside the dates on screen is drawn too.
  assert.deepEqual(drawn.map((one) => one.id), [W(2), W(8), W(20), W(1), W(4)]);
  assert.deepEqual([at(W(2)), at(W(8)), at(W(20)), at(W(1)), at(W(4))], [[R(1), "2026-11-19T12:00:00Z"], [R(2), "2026-11-20T09:00:00Z"], [R(2), "2026-11-20T11:00:00Z"], [R(1), "2026-11-19T08:00:00Z"], [undefined, "2026-11-20T00:00:00Z"]]);
  // With no drop the moved work item is on the plan's resource.
  assert.deepEqual(proposedWork(shown, off, work, new Set()).find((one) => one.id === W(8))?.resource, R(1));

  // ---------------------------------------------------------------- the check's answers
  const request = prepareRequest(OPERATION, proposal, work, new Set([W(8)]));
  const checking = caller({ result: saved("prepare-result", "prepared.json") });
  const prepared = await prepareSave(checking.call, SCHEDULER, request);
  assert.deepEqual([checking.asked[0]?.name, requestOf(checking.asked[0])], [PREPARE_ACTION, json("prepare-request", "prepare.json")]);
  assert.ok(prepared.ok && prepared.value.status === "prepared");
  const savedPrepared = json<{ preparedChangeId: string; counts: Record<string, number>; unassigned: { count: number } }>("prepare-result", "prepared.json");
  assert.deepEqual([prepared.value.preparedChangeId, prepared.value.counts, prepared.value.unassigned], [savedPrepared.preparedChangeId, savedPrepared.counts, savedPrepared.unassigned.count]);
  const warned = await prepareSave(caller({ result: saved("prepare-result", "prepared-unassignment.json") }).call, SCHEDULER, request);
  assert.ok(warned.ok && warned.value.status === "prepared");
  // A save checks no rule (Matt 2026-11-19): a check that passed holds no conflict of any kind, only its counts.
  assert.deepEqual([warned.value.counts.unassignments, Object.keys(warned.value).sort()], [1, ["counts", "expiresAt", "operationId", "preparedChangeId", "status", "unassigned"]]);
  const changed = await prepareSave(caller({ result: saved("prepare-result", "changed.json") }).call, SCHEDULER, request);
  assert.deepEqual(changed, { ok: true, value: { count: 1, first: [{ id: W(1), reason: "pinned" }], status: "changed" } });
  // A check that is not its shape is a failure: another operation's answer, counts that are none, a status that is none.
  const one = json<Record<string, unknown>>("prepare-result", "prepared.json");
  const counted = one.counts as Record<string, number>;
  for (const bad of [{ ...one, operationId: "another" }, { ...one, counts: {} }, { ...one, counts: { ...counted, changes: undefined } }, { ...one, counts: { ...counted, changes: 3 } }, { ...one, unassigned: undefined }, { status: "changed", count: 0, first: [] }, { status: "saved" }, { issues: [{ rule: "missing_skill" }], status: "notSaved" }, {}]) {
    const answer = await prepareSave(caller({ result: JSON.stringify(bad) }).call, SCHEDULER, request);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", JSON.stringify(bad));
  }

  // ---------------------------------------------------------------- the save
  const change = { operationId: OPERATION, preparedChangeId: "0c7e4a52-3b1d-4f8a-9e60-7d2c5b8a1f34" };
  assert.deepEqual(applyRequest(change, false), json("apply-request", "save.json"));
  assert.deepEqual(applyRequest(change, true), json("apply-request", "save-in-parts.json"));
  assert.deepEqual(applyRequest(change, true, "after:1"), json("apply-request", "save-next-part.json"));
  const saving = caller({ result: saved("apply-result", "saved.json") });
  assert.deepEqual(await applySave(saving.call, SCHEDULER, change, false), { ok: true, value: { changes: 2, count: 2, status: "saved" } });
  assert.deepEqual([saving.asked[0]?.name, requestOf(saving.asked[0])], [APPLY_ACTION, json("apply-request", "save.json")]);
  assert.deepEqual(await applySave(caller({ result: saved("apply-result", "partly-saved.json") }).call, SCHEDULER, change, true), {
    ok: true,
    value: { changes: 1, changesRemaining: 1, continuation: "after:1", count: 1, notSaved: [W(8)], remaining: 1, status: "partlySaved" },
  });
  // A save whose rows hold work written for its travel alone: 87 rows and 13 changes. The board reads both, each as what it is.
  const withTravelRows = { ...json<Record<string, unknown>>("apply-result", "saved.json"), changes: 13, count: 87, records: Array.from({ length: 87 }, (_, at) => `record-${at}`) };
  assert.deepEqual(await applySave(caller({ result: JSON.stringify(withTravelRows) }).call, SCHEDULER, change, false), { ok: true, value: { changes: 13, count: 87, status: "saved" } });
  // The receipt's read, and its own answer: prepared, nothing written. A save never answers that.
  const receipt = caller({ result: saved("apply-result", "not-saved.json") });
  assert.deepEqual(await readReceipt(receipt.call, SCHEDULER, OPERATION), { ok: true, value: { status: "notSaved" } });
  assert.deepEqual(requestOf(receipt.asked[0]), json("apply-request", "read.json"));
  const notASave = await applySave(caller({ result: saved("apply-result", "not-saved.json") }).call, SCHEDULER, change, false);
  assert.ok(!notASave.ok && notASave.refusal.code === "bad_answer");
  const done = json<Record<string, unknown>>("apply-result", "saved.json");
  const part = json<Record<string, unknown>>("apply-result", "partly-saved.json");
  // An answer with no count of the changes, or one that doesn't fit its rows, is no save's result: the row count never stands in for it.
  const noChanges = [{ ...done, changes: undefined }, { ...done, changes: 3 }, { ...part, changes: undefined }, { ...part, changesRemaining: undefined }, { ...part, changes: 2 }, { ...part, changesRemaining: 2 }];
  for (const bad of [{ ...done, operationId: "another" }, { ...done, count: 3 }, { ...done, committedAt: undefined }, { status: "partlySaved", operationId: OPERATION, count: 1, records: [], remaining: 0, notSaved: [], continuation: "after:1" }, {}, ...noChanges]) {
    const answer = await applySave(caller({ result: JSON.stringify(bad) }).call, SCHEDULER, change, false);
    assert.ok(!answer.ok && answer.refusal.code === "bad_answer", JSON.stringify(bad));
  }
  const tooLarge = await applySave(caller({ fault: saved("apply-fault", "too-large-for-one-save.json") }).call, SCHEDULER, change, false);
  assert.ok(!tooLarge.ok);
  assert.deepEqual([tooLarge.refusal.code, tooLarge.refusal.parameters.calls], ["capacity_exceeded", "2"]);

  // ---------------------------------------------------------------- the work of the run's dates
  const page = json<Record<string, unknown>>("read-result", "work-fixed-date.json");
  // A read by two instants answers no local dates.
  const { dates: _dates, continuation: _continuation, ...first } = page;
  // The lines in two pages, then the details of the window's work: a review draws every change with its place and trip.
  const { work: _lines, ...head } = first;
  const reading = caller({ result: JSON.stringify({ ...first, continuation: "next" }) }, { result: JSON.stringify({ ...first, work: [] }) }, { result: JSON.stringify({ ...head, workDetails: [] }) });
  const window = json<{ window: { start: string; end: string } }>("read-request", "work.json").window;
  const answered = await readWorkOfWindow(reading.call, "0F1E2D3C-0000-4000-8000-0000000000AA", window, () => true);
  assert.equal(answered.kind, "read");
  assert.deepEqual(requestOf(reading.asked[0]), json("read-request", "work.json"));
  assert.deepEqual(requestOf(reading.asked[1]), { ...json<object>("read-request", "work.json"), continuation: "next" });
  assert.deepEqual(requestOf(reading.asked[2]), { part: "workDetails", window });
  assert.equal(reading.asked.length, 3);
  assert.ok(answered.kind === "read" && answered.answer.work.length === 5 && answered.answer.mode === "fixedDate");
  // An answer with local dates is not the answer of a read by instants; a page of another revision ends the read.
  const dated = await readWorkOfWindow(caller({ result: JSON.stringify(page) }).call, SCHEDULER, window, () => true);
  assert.ok(dated.kind === "refused" && dated.refusal.code === "bad_answer");
  const stale = await readWorkOfWindow(caller({ result: JSON.stringify({ ...first, continuation: "next" }) }, { result: JSON.stringify({ ...first, revision: "another" }) }).call, SCHEDULER, window, () => true);
  assert.ok(stale.kind === "refused" && stale.refusal.code === "stale_revision");
  assert.equal((await readWorkOfWindow(caller({ result: JSON.stringify(first) }).call, SCHEDULER, window, () => false)).kind, "dropped");

  console.log("boardProposal tests passed");
})().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
