/**
 * The live rule marks of a proposed placement (SchedulerBoard/boardProposal.ts, proposalChecks; batch B3): each kept
 * placement of a run's plan is held to the board's own check of a drop, and so to the shared cases of
 * packages/chrona-contracts/cases/adapter/placement, the same files the server's AdapterPlacement is held to. Every
 * case becomes a one-change proposal: its work item placed by the plan on its resource at its time, the resource's other
 * work as work items of the run's window. A case that warns marks the card (a record that is not ready only, no: its own
 * mark says it); one that blocks marks it as a defect; one that allows marks nothing. Then what the marks leave out,
 * and the dates a change is checked on: the ones the board holds the resources' facts for.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { type Proposal, proposalChecks } from "../SchedulerBoard/boardProposal";
import type { PlacementFacts, PlacementFinding } from "../SchedulerBoard/boardPlacement";
import type { ReadResource, ReadWork } from "../SchedulerBoard/boardRead";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
interface Case extends PlacementFacts {
  readonly name: string;
  readonly expect: { readonly verdict: "allow" | "warn" | "block"; readonly findings: readonly PlacementFinding[] };
}

const WORK = "w-proposed";
/** Facts held for every date a shared case names: each case's placement is on a date the board shows. */
const EVERY_DATE = { dates: { endBefore: "2200-01-01", first: "1900-01-01" }, timeZone: "UTC" } as const;
const plan = (facts: { readonly start: string; readonly end: string }, resource: string): Proposal["plan"] => ({
  placements: [{ end: facts.end, resource, start: facts.start, work: WORK }],
  revision: "r",
  runId: "run-1",
  score: "0hard/0medium/0skill/0overtime/0soft",
  unassigned: [],
  unassignments: [],
  window: { end: "2030-01-01T00:00:00Z", start: "2020-01-01T00:00:00Z" },
});

/** A shared case as the board holds it after Review changes: the work of the run's window, the board's rows and the plan's one change. */
function asProposal(one: Case): { proposal: Proposal; work: Map<string, ReadWork>; resources: Map<string, ReadResource> } {
  const resourceId = one.resource.id.toLowerCase();
  const { otherWork, notReady, ...details } = one.resource;
  const resource: ReadResource = { causes: [], details, id: resourceId, status: notReady === true ? "notReady" : "ready" };
  const item: ReadWork = {
    causes: [],
    id: WORK,
    status: one.work.notReady === true ? "notReady" : "ready",
    ...(one.work.pinned === true ? { pinned: true } : {}),
    ...(one.work.windowStart === undefined ? {} : { windowStart: one.work.windowStart }),
    ...(one.work.windowEnd === undefined ? {} : { windowEnd: one.work.windowEnd }),
    details: {
      excluded: (one.work.excluded ?? []).map((id) => ({ id, name: id })),
      requiredSkills: (one.work.requiredSkills ?? []).map((skill) => ({ skill })),
      ...(one.work.territory === undefined ? {} : { territory: { key: one.work.territory, name: one.work.territory } }),
    },
  };
  const others: ReadWork[] = (otherWork ?? []).map((span, index) => ({ causes: [], end: span.end, id: `w-other-${index}`, resource: resourceId, start: span.start, status: "ready" }));
  const work = new Map([item, ...others].map((record) => [record.id, record]));
  const proposal: Proposal = { changes: [{ end: one.end, id: WORK, kind: "assign", start: one.start, to: resourceId, work: WORK }], leftUnassigned: 0, plan: plan(one, resourceId) };
  return { proposal, resources: new Map([[resourceId, resource]]), work };
}

let count = 0;
for (const file of readdirSync(join(CASES, "placement")).sort()) {
  const held = JSON.parse(readFileSync(join(CASES, "placement", file), "utf8")) as { cases: Case[] };
  for (const one of held.cases) {
    const { proposal, resources, work } = asProposal(one);
    const marked = proposalChecks(proposal, work, new Set(), resources, one.rules, one.worksInUsed, EVERY_DATE).get(WORK);
    const findings = one.expect.verdict === "warn" ? one.expect.findings.filter((finding) => finding.check !== "not_ready") : one.expect.findings.filter((finding) => finding.outcome === "block" || finding.check === "not_available");
    if (one.expect.verdict === "allow" || (one.expect.verdict === "warn" && findings.length === 0)) {
      assert.equal(marked, undefined, `${file}: ${one.name} marks nothing`);
    } else {
      assert.deepEqual([marked?.kind, marked?.findings], [one.expect.verdict, findings], `${file}: ${one.name}`);
    }
    count += 1;
  }
}
assert.ok(count >= 20, `every shared case is a proposal (${count})`);

// ---------------------------------------------------------------- what the marks leave out
{
  const facts = { end: "2026-11-19T11:00:00Z", start: "2026-11-19T09:00:00Z" };
  const resource: ReadResource = { causes: [], details: { id: "r1", timeZone: "Europe/Berlin" }, id: "r1", status: "ready" };
  const item: ReadWork = { causes: [], details: {}, id: WORK, status: "ready" };
  const other: ReadWork = { causes: [], end: "2026-11-19T10:00:00Z", id: "w-other", resource: "r1", start: "2026-11-19T08:00:00Z", status: "ready" };
  const rules = { availability: "off", skillMismatch: "off", workingHours: "off" } as const;
  const base: Proposal = { changes: [{ ...facts, id: WORK, kind: "assign", to: "r1", work: WORK }], leftUnassigned: 0, plan: plan(facts, "r1") };
  const run = (proposal: Proposal, dropped: ReadonlySet<string> = new Set(), held: readonly ReadWork[] = [item, other]) =>
    proposalChecks(proposal, new Map(held.map((one) => [one.id, one])), dropped, new Map([["r1", resource]]), rules, false, EVERY_DATE);
  // The other work on the resource overlaps: never allowed, so the card is marked as not allowed, naming that work.
  assert.deepEqual(run(base).get(WORK), { clash: { end: "2026-11-19T10:00:00Z", id: "w-other", start: "2026-11-19T08:00:00Z" }, findings: [{ check: "overlap", outcome: "block" }], kind: "block" });
  // The other work is taken off by the same plan: once applied, nothing overlaps.
  const off: Proposal = { ...base, changes: [...base.changes, { from: "r1", id: "w-other", kind: "takeOff", work: "w-other" }] };
  assert.equal(run(off).get(WORK), undefined, "work the plan takes off frees its time");
  // A dropped change, a change the board can't save and a resource the board has no row of carry no live mark.
  assert.equal(run(base, new Set([WORK])).size, 0);
  assert.equal(run({ ...base, changes: [{ ...facts, cant: "timeChanged", id: WORK, kind: "assign", to: "r1", work: WORK }] }).size, 0);
  assert.equal(run({ ...base, changes: [{ ...facts, id: WORK, kind: "assign", to: "r-gone", work: WORK }] }).size, 0);
  // What the check reads that can't be read is never passed: the card is marked as not allowed, with the reason.
  const unread = proposalChecks(base, new Map([[WORK, item]]), new Set(), new Map([["r1", { ...resource, details: undefined } as ReadResource]]), rules, false, EVERY_DATE).get(WORK);
  assert.deepEqual([unread?.kind, unread?.stop], ["block", "resourceUnread"]);
}

// ---------------------------------------------------------------- only the changes on the dates the board holds facts for
{
  /*
   * The board holds a resource's working hours for the dates its resources were judged for, the dates shown (Matt
   * 2026-12-07, option "A": check only the changes on the dates shown). Here: Thursday 19 and Friday 20 November 2026
   * on a resource in Berlin (UTC+1) that works Thursday 08:00 to 16:00 and has Friday off, with Outside working hours
   * at Don't allow.
   */
  const held = { dates: { endBefore: "2026-11-21", first: "2026-11-19" }, timeZone: "Europe/Berlin" } as const;
  const rules = { availability: "off", skillMismatch: "off", workingHours: "block" } as const;
  const hours = [{ end: "2026-11-19T15:00:00Z", start: "2026-11-19T07:00:00Z" }];
  const berlin: ReadResource = { causes: [], details: { id: "r1", timeZone: "Europe/Berlin", workingHours: hours }, id: "r1", status: "ready" };
  // The same days and hours of a resource on its own clock, New York (UTC-5): Thursday 08:00 to 16:00 there.
  const newYork: ReadResource = { causes: [], details: { id: "r2", timeZone: "America/New_York", workingHours: [{ end: "2026-11-19T21:00:00Z", start: "2026-11-19T13:00:00Z" }] }, id: "r2", status: "ready" };
  const resources = new Map([["r1", berlin], ["r2", newYork]]);
  const outside = { findings: [{ check: "outside_working_hours", outcome: "block" }], kind: "block" };
  const at = (start: string, end: string, to = "r1") => {
    const item: ReadWork = { causes: [], details: {}, id: WORK, status: "ready" };
    const proposal: Proposal = { changes: [{ end, id: WORK, kind: "assign", start, to, work: WORK }], leftUnassigned: 0, plan: plan({ end, start }, to) };
    return proposalChecks(proposal, new Map([[WORK, item]]), new Set(), resources, rules, false, held).get(WORK);
  };
  // On a date shown, checked as before: inside the working hours marks nothing; outside them, and on the day off, is not allowed.
  assert.equal(at("2026-11-19T09:00:00Z", "2026-11-19T11:00:00Z"), undefined, "inside working hours on a date shown");
  assert.deepEqual(at("2026-11-19T16:00:00Z", "2026-11-19T17:00:00Z"), outside, "after working hours on a date shown");
  assert.deepEqual(at("2026-11-20T09:00:00Z", "2026-11-20T11:00:00Z"), outside, "a day off on a date shown is still judged");
  // On a date not shown the board holds no working hours: no verdict, before the dates and after them.
  assert.equal(at("2026-11-23T09:00:00Z", "2026-11-23T11:00:00Z"), undefined, "after the dates shown: no verdict");
  assert.equal(at("2026-11-18T09:00:00Z", "2026-11-18T11:00:00Z"), undefined, "before the dates shown: no verdict");
  // The dates are days on the resource's own clock, first day included, the day after the last not: Thursday 00:00 and
  // Friday up to midnight in Berlin are shown, Wednesday 23:30 and Saturday 00:00 are not.
  assert.deepEqual(at("2026-11-18T23:00:00Z", "2026-11-19T00:00:00Z"), outside, "the first hour of the first date shown");
  assert.deepEqual(at("2026-11-20T22:00:00Z", "2026-11-20T23:00:00Z"), outside, "the last hour of the last date shown, to midnight");
  assert.equal(at("2026-11-20T23:00:00Z", "2026-11-21T00:00:00Z"), undefined, "the first hour of the day after");
  // A placement that runs over the edge of the dates shown is partly on a date the board holds no facts for: no verdict.
  assert.equal(at("2026-11-20T22:30:00Z", "2026-11-20T23:30:00Z"), undefined, "over the end of the dates shown");
  assert.equal(at("2026-11-18T22:30:00Z", "2026-11-18T23:30:00Z"), undefined, "over the start of the dates shown");
  // A resource on its own clock: 02:00 UTC on Saturday is Friday 21:00 in New York, a date shown there, and judged;
  // 02:00 UTC on Thursday is Wednesday 21:00 there, a date not shown.
  assert.deepEqual(at("2026-11-21T02:00:00Z", "2026-11-21T03:00:00Z", "r2"), outside, "a date shown on the resource's own clock");
  assert.equal(at("2026-11-19T02:00:00Z", "2026-11-19T03:00:00Z", "r2"), undefined, "a date not shown on the resource's own clock");
  // A resource whose details the read could not answer has no clock of its own: its dates are the scheduler's.
  const unread = (start: string, end: string) => {
    const item: ReadWork = { causes: [], details: {}, id: WORK, status: "ready" };
    const proposal: Proposal = { changes: [{ end, id: WORK, kind: "assign", start, to: "r1", work: WORK }], leftUnassigned: 0, plan: plan({ end, start }, "r1") };
    return proposalChecks(proposal, new Map([[WORK, item]]), new Set(), new Map([["r1", { ...berlin, details: undefined } as ReadResource]]), rules, false, held).get(WORK);
  };
  assert.equal(unread("2026-11-19T09:00:00Z", "2026-11-19T11:00:00Z")?.stop, "resourceUnread", "on a date shown, what can't be read is said");
  assert.equal(unread("2026-11-23T09:00:00Z", "2026-11-23T11:00:00Z"), undefined, "on a date not shown: no verdict");
}

console.log("boardProposalMarks tests passed");
