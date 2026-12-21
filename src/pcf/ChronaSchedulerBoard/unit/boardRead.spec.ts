/**
 * The board's read (SchedulerBoard/boardRead.ts), with the scheduler's time zone its answers carry, against the
 * saved exchanges of chr_AdapterRead in packages/chrona-contracts/cases/adapter: the request built for each part, the
 * pages followed to the end, the parts started together, one restart on a new revision and then a visible failure,
 * each refusal as it came, and a late answer dropped.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import {
  ALL_PARTS,
  type ActionCall,
  type BoardOutcome,
  READ_ACTION,
  type ReadPart,
  type ReadAsks,
  type ReadRequest,
  type AskedDates,
  type ReadDates,
  type ReadDatesByToday,
  type ReadDatesOnDay,
  boardSettingsOf,
  instantText,
  readBoard,
  readRequest,
  dateParts,
  workParts,
} from "../SchedulerBoard/boardRead";

// Compiled into out-unit/ChronaSchedulerBoard/unit; the case files stay in the source tree.
const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases", "adapter");
const saved = <T>(file: string): T => JSON.parse(readFileSync(join(CASES, file), "utf8")) as T;
type Page = Record<string, unknown> & { revision: string; mode: string; continuation?: string };

const SCHEDULER = "5c1e7c1e-0003-4a00-8000-000000000001";
/** The week the saved answers are of, as local dates of the scheduler: the server makes the instants. */
const DATES: ReadDates = { endBefore: "2026-11-23", first: "2026-11-16" };
const WINDOW: AskedDates = { dates: DATES };
/** A load that does not know the scheduler's today yet: the dates for each date that could be today. */
const BY_TODAY: ReadDatesByToday = { at: "2026-11-18T09:00:00Z", days: [{ ...DATES, today: "2026-11-17" }, { ...DATES, today: "2026-11-18" }] };
const always = (): boolean => true;

const done = (page: unknown): ActionAnswer => ({ ok: true, outputs: { ResultJson: JSON.stringify(page) }, status: 200 });
const refused = (fault: unknown, status = 400): ActionAnswer => ({ error: { code: String(status), message: JSON.stringify(fault) }, ok: false, outputs: {}, status });

interface Sent {
  /** The request without what a saving board asks beside the rows (`asks`): the part, the dates and the page. */
  readonly request: ReadRequest;
  readonly asks: ReadAsks;
  readonly scheduler: unknown;
  readonly name: string;
}

/**
 * A server that answers each request from a script and keeps what it was sent. The scripts are of the rows; what the
 * board asks beside them is kept apart (`Sent.asks`), and a page of resources asked for the latest run answers that
 * Dataverse holds none, unless the script says otherwise.
 */
function server(answer: (request: ReadRequest, sent: readonly Sent[]) => ActionAnswer | Promise<ActionAnswer>): { call: ActionCall; sent: Sent[] } {
  const sent: Sent[] = [];
  const call: ActionCall = async (action: ActionRequest) => {
    const { latestRun, saves, ...rest } = JSON.parse(action.parameters.RequestJson as string) as ReadRequest;
    const request = rest as ReadRequest;
    sent.push({ asks: { ...(latestRun ? { latestRun } : {}), ...(saves ? { saves } : {}) }, name: action.name, request, scheduler: action.parameters.CalendarId });
    const answered = await answer(request, sent);
    if (latestRun && answered.ok && typeof answered.outputs.ResultJson === "string") {
      // An answer a script made unreadable stays as it is.
      let body: Record<string, unknown> | null = null;
      try {
        body = JSON.parse(answered.outputs.ResultJson) as Record<string, unknown> | null;
      } catch {
        return answered;
      }
      if (body && typeof body === "object" && body.latestRun === undefined) {
        return done({ ...body, latestRun: {} });
      }
    }
    return answered;
  };
  return { call, sent };
}

const read = (outcome: BoardOutcome): Extract<BoardOutcome, { kind: "read" }>["answer"] => {
  assert.equal(outcome.kind, "read", JSON.stringify(outcome));
  return outcome.answer;
};
const refusal = (outcome: BoardOutcome): Extract<BoardOutcome, { kind: "refused" }>["refusal"] => {
  assert.equal(outcome.kind, "refused", JSON.stringify(outcome));
  return outcome.refusal;
};

const resources = saved<Page>("read-result/resources.json");
const fixedWork = saved<Page>("read-result/work-fixed-date.json");
const noneWork = saved<Page>("read-result/work-none-half-dated.json");
const noneUnscheduled = saved<Page>("read-result/unscheduled-none.json");
const notManual = saved<Record<string, unknown>>("read-fault/unscheduled-in-fixed-date.json");
const noSetup = saved<Record<string, unknown>>("read-fault/no-active-setup.json");

async function main(): Promise<void> {
  // The request of each part is the saved one: the dates as local dates of the scheduler (never instants: the board
  // sends no window), none for `unscheduled`, and the page.
  assert.deepEqual(readRequest("resources", WINDOW), saved("read-request/resources-dates.json"));
  assert.deepEqual(readRequest("work", WINDOW), saved("read-request/work-dates.json"));
  assert.deepEqual(readRequest("unscheduled", WINDOW), saved("read-request/unscheduled.json"));
  const continued = saved<{ continuation: string }>("read-request/work-dates-continued.json");
  assert.deepEqual(readRequest("work", WINDOW, continued.continuation), continued);
  // Before the board knows the scheduler's today: the dates for each date that could be today; `unscheduled` takes none.
  assert.deepEqual(readRequest("work", { datesByToday: BY_TODAY }), saved("read-request/work-dates-by-today.json"));
  assert.deepEqual(readRequest("resources", { datesByToday: BY_TODAY }), saved("read-request/resources-dates-by-today.json"));
  assert.deepEqual(readRequest("unscheduled", { datesByToday: BY_TODAY }), saved("read-request/unscheduled.json"));
  assert.throws(() => readRequest("work", { datesByToday: BY_TODAY }, "read:next"), "a next page is asked by dates");
  // An instant is UTC, to the second.
  assert.equal(instantText(new Date("2026-11-15T23:00:00.000Z")), "2026-11-15T23:00:00Z");
  assert.equal(instantText(new Date("2026-03-29T01:00:00.999+02:00")), "2026-03-28T23:00:00Z");
  assert.deepEqual(workParts("none"), ["work", "unscheduled"]);
  assert.deepEqual(workParts("fixedDate"), ["work"]);
  assert.deepEqual(workParts("dateRange"), ["work"]);
  // Other dates: the resources are read with the work in every mode, since the server judges a resource for the days shown.
  assert.deepEqual(dateParts("none"), ["resources", "work", "unscheduled"]);
  assert.deepEqual(dateParts("fixedDate"), ["resources", "work"]);
  assert.deepEqual(dateParts("dateRange"), ["resources", "work"]);

  // Whether the user can change Scheduler settings (AdapterReadResult.canChangeSettings): every answer says it and the
  // board holds it; an answer without it, or with another value, is not read as yes or no.
  {
    const parts = (change: Record<string, unknown>): ReturnType<typeof server> =>
      server((request) => (request.part === "resources" ? done({ ...resources, ...change }) : request.part === "unscheduled" ? refused(notManual) : done({ ...fixedWork, ...change, continuation: undefined })));
    assert.equal(read(await readBoard(parts({}).call, SCHEDULER, WINDOW, always)).canChangeSettings, true, "the saved answers say the user can");
    assert.equal(read(await readBoard(parts({ canChangeSettings: false }).call, SCHEDULER, WINDOW, always)).canChangeSettings, false, "false is held as false");
    assert.equal(refusal(await readBoard(parts({ canChangeSettings: undefined }).call, SCHEDULER, WINDOW, always)).code, "bad_answer", "absent is not read as no");
    assert.equal(refusal(await readBoard(parts({ canChangeSettings: "yes" }).call, SCHEDULER, WINDOW, always)).code, "bad_answer");
  }

  // The setup's travel (AdapterReadResult.travel, S17.2's saved resources-travel.json): every answer says it, and the
  // board holds it; an answer without it is a setup without travel; any other value, or parts that disagree, is not read.
  {
    const travelResources = saved<Page>("read-result/resources-travel.json");
    const travelWork = { ...fixedWork, board: travelResources.board, continuation: undefined, revision: travelResources.revision, timeZone: travelResources.timeZone, travel: true, travelDoesNotFit: "warn", travelTimeAdjustment: (travelResources as unknown as { travelTimeAdjustment: { multiplier: number } }).travelTimeAdjustment };
    const answer = read(await readBoard(server((request) => (request.part === "resources" ? done(travelResources) : request.part === "unscheduled" ? refused(notManual) : done(travelWork))).call, SCHEDULER, WINDOW, always));
    assert.equal(answer.travel, true);
    // The Travel doesn't fit rule beside it (S17c's saved answer): warn or block, held as the read answers it.
    assert.equal(answer.travelDoesNotFit, "warn");
    // The setup's travel time adjustment (travel sources design, "The factor", On the board): with travel it is always
    // there, a multiplier a setup can hold, and the board holds it; without travel it is absent. No value stands in
    // for one that is missing or wrong, and parts that disagree start the read again.
    assert.equal(answer.travelMultiplier, 1.25);
    {
      const withFactor = (factor: unknown, work: unknown = travelWork) =>
        readBoard(server((request) => (request.part === "resources" ? done({ ...travelResources, travelTimeAdjustment: factor } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done(work as Page))).call, SCHEDULER, WINDOW, always);
      for (const broken of [undefined, {}, { multiplier: "1.25" }, { multiplier: 0.5 }, { multiplier: 3.5 }, { multiplier: 1.255 }, 1.25]) {
        assert.equal(refusal(await withFactor(broken)).code, "bad_answer", `not a travel time adjustment: ${JSON.stringify(broken)}`);
      }
      const offWithFactor = refusal(await readBoard(server((request) => (request.part === "resources" ? done({ ...resources, travelTimeAdjustment: { multiplier: 1.25 } } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done({ ...fixedWork, continuation: undefined }))).call, SCHEDULER, WINDOW, always));
      assert.equal(offWithFactor.code, "bad_answer", "the factor without travel");
      // The factor changed between two parts: the read starts again, and takes the answer both parts then give.
      let asked = 0;
      const moved = read(await readBoard(server((request) => {
        if (request.part === "unscheduled") {
          return refused(notManual);
        }
        if (request.part === "resources") {
          asked += 1;
          return done({ ...travelResources, travelTimeAdjustment: { multiplier: asked === 1 ? 1.5 : 1.25 } } as unknown as Page);
        }
        return done(travelWork);
      }).call, SCHEDULER, WINDOW, always));
      assert.deepEqual([moved.travelMultiplier, asked], [1.25, 2]);
    }
    // The setup's commute allowances (Matt 2026-11-23: "We need 2 settings"): beside travel, one pair for every
    // resource; absent at 0, so the saved answer holds none. Any other shape, or one without travel, is not read.
    {
      assert.deepEqual(answer.commute, { after: 0, before: 0 });
      const withCommute = (commute: Record<string, unknown>, part: Record<string, unknown> = travelResources as unknown as Record<string, unknown>, work: unknown = { ...travelWork, ...commute }) =>
        readBoard(server((request) => (request.part === "resources" ? done({ ...part, ...commute } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done(work as Page))).call, SCHEDULER, WINDOW, always);
      assert.deepEqual(read(await withCommute({ commuteEndMinutes: 45, commuteStartMinutes: 30 })).commute, { after: 45, before: 30 });
      for (const broken of [{ commuteStartMinutes: 0 }, { commuteStartMinutes: 241 }, { commuteEndMinutes: 12.5 }, { commuteEndMinutes: "30" }, { commuteStartMinutes: null }]) {
        assert.equal(refusal(await withCommute(broken)).code, "bad_answer", `not a commute allowance: ${JSON.stringify(broken)}`);
      }
      const offWithCommute = refusal(await readBoard(server((request) => (request.part === "resources" ? done({ ...resources, commuteStartMinutes: 30 } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done({ ...fixedWork, continuation: undefined }))).call, SCHEDULER, WINDOW, always));
      assert.equal(offWithCommute.code, "bad_answer", "a commute allowance without travel");
    }
    {
      const block = read(await readBoard(server((request) => (request.part === "resources" ? done({ ...travelResources, travelDoesNotFit: "block" } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done({ ...travelWork, travelDoesNotFit: "block" }))).call, SCHEDULER, WINDOW, always));
      assert.equal(block.travelDoesNotFit, "block");
      // With travel it is always there and one of the two; without travel it is absent. Anything else is not read.
      for (const broken of [{ travelDoesNotFit: undefined }, { travelDoesNotFit: "refuse" }, { travelDoesNotFit: 1 }]) {
        const bad = refusal(await readBoard(server((request) => (request.part === "resources" ? done({ ...travelResources, ...broken } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done(travelWork))).call, SCHEDULER, WINDOW, always));
        assert.equal(bad.code, "bad_answer", JSON.stringify(broken));
      }
      const offWithRule = refusal(await readBoard(server((request) => (request.part === "resources" ? done({ ...resources, travelDoesNotFit: "warn" } as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done({ ...fixedWork, continuation: undefined }))).call, SCHEDULER, WINDOW, always));
      assert.equal(offWithRule.code, "bad_answer", "the rule without travel");
    }
    assert.equal(answer.resources?.length, (travelResources as unknown as { resources: unknown[] }).resources.length);
    // Each resource's start and end of the day, as the answer carries them (brief S17b: the trips from and to them).
    const savedResources = (travelResources as unknown as { resources: { startLocation?: unknown; endLocation?: unknown }[] }).resources;
    assert.deepEqual(
      answer.resources?.map((one) => [one.startLocation, one.endLocation]),
      savedResources.map((one) => [one.startLocation, one.endLocation]),
    );
    assert.ok(answer.resources?.some((one) => one.startLocation !== undefined), "the saved answer holds a start location");
    for (const broken of [{ latitude: 91, longitude: 13 }, { latitude: "52.5", longitude: 13 }, null]) {
      const withBroken = { ...travelResources, resources: savedResources.map((one, index) => (index === 0 ? { ...one, startLocation: broken } : one)) };
      const bad = refusal(await readBoard(server((request) => (request.part === "resources" ? done(withBroken as unknown as Page) : request.part === "unscheduled" ? refused(notManual) : done(travelWork))).call, SCHEDULER, WINDOW, always));
      assert.equal(bad.code, "bad_answer", `a start location that is no point: ${JSON.stringify(broken)}`);
    }
    const off = read(await readBoard(server((request) => (request.part === "resources" ? done(resources) : request.part === "unscheduled" ? refused(notManual) : done({ ...fixedWork, continuation: undefined }))).call, SCHEDULER, WINDOW, always));
    assert.equal(off.travel, false);
    const notBoolean = refusal(await readBoard(server((request) => (request.part === "resources" ? done({ ...travelResources, travel: "yes" }) : request.part === "unscheduled" ? refused(notManual) : done(travelWork))).call, SCHEDULER, WINDOW, always));
    assert.equal(notBoolean.code, "bad_answer");
    // One part says travel and another does not: the setup changed between them, and the read starts again (never one of the two).
    let asked = 0;
    const disagree = await readBoard(
      server((request) => {
        asked += 1;
        return request.part === "resources" ? done(travelResources) : request.part === "unscheduled" ? refused(notManual) : done({ ...travelWork, travel: false, travelDoesNotFit: undefined, travelTimeAdjustment: undefined });
      }).call,
      SCHEDULER,
      WINDOW,
      always,
    );
    assert.notEqual(disagree.kind, "read");
    assert.ok(asked > 3, "the read is asked again");
  }

  // A first read in Fixed date: the three parts start together, before any answers; the work's continuation is
  // followed to the last page; `unscheduled` answers "not in this mode", which is no failure.
  {
    const waiting: (() => void)[] = [];
    const lastPage = { ...fixedWork, continuation: undefined, work: [{ causes: [], id: "0a1e7c1e-0002-4a00-8000-000000000099", label: "WO-1099", status: "ready" }] };
    const { call, sent } = server(
      (request) =>
        new Promise<ActionAnswer>((resolve) => {
          waiting.push(() =>
            resolve(
              request.part === "resources"
                ? done(resources)
                : request.part === "unscheduled"
                  ? refused(notManual)
                  : request.continuation === undefined
                    ? done(fixedWork)
                    : done(lastPage),
            ),
          );
        }),
    );
    const reading = readBoard(call, SCHEDULER, WINDOW, always);
    await Promise.resolve();
    assert.deepEqual(sent.map((one) => one.request.part), ALL_PARTS, "the three parts are sent before any answer");
    assert.ok(sent.every((one) => one.name === READ_ACTION && one.scheduler === SCHEDULER));
    assert.deepEqual(sent[0]?.request, saved("read-request/resources-dates.json"));
    assert.deepEqual(sent[1]?.request, saved("read-request/work-dates.json"));
    assert.deepEqual(sent[2]?.request, saved("read-request/unscheduled.json"));
    while (waiting.length > 0) {
      waiting.shift()?.();
      await new Promise((resolve) => setImmediate(resolve));
    }
    const answer = read(await reading);
    assert.equal(sent.length, 4, "one more call: the work's next page, and no other");
    assert.deepEqual(sent[3]?.request, { continuation: fixedWork.continuation, dates: DATES, part: "work" });
    // The answer says the dates it is of and the two tables' own names: the board asks the platform for neither.
    assert.deepEqual(answer.dates, DATES);
    assert.deepEqual(answer.names, { resource: "Technician", resources: "Technicians", work: "Work orders", workItem: "Work order" });
    assert.equal(answer.mode, "fixedDate");
    assert.equal(answer.revision, resources.revision);
    assert.equal(answer.resourceTable, "fsdemo_technician");
    assert.equal(answer.workTable, "fsdemo_workorder");
    assert.equal(answer.whole, true);
    assert.equal(answer.resources?.length, 3);
    assert.equal(answer.work?.length, 6, "both pages of the work");
    assert.equal(answer.work?.[5]?.label, "WO-1099");
    assert.equal(answer.unscheduled, undefined, "Fixed date has no part unscheduled");
  }

  // Manual: `unscheduled` is a part of its own, followed to its last page too.
  {
    const noneResources = { ...resources, mode: "none" };
    const { call, sent } = server((request) =>
      request.part === "resources"
        ? done(noneResources)
        : request.part === "work"
          ? done(noneWork)
          : request.continuation === undefined
            ? done(noneUnscheduled)
            : done({ ...noneUnscheduled, continuation: undefined, unscheduled: [] }),
    );
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(sent.length, 4);
    assert.deepEqual(sent[3]?.request, { continuation: noneUnscheduled.continuation, part: "unscheduled" });
    assert.equal(answer.mode, "none");
    assert.equal(answer.work?.length, 3);
    assert.equal(answer.unscheduled?.length, 3, "an empty last page adds nothing");
  }

  // A re-read of the work over the rows the board holds: the work alone in Fixed date, with Manual also the work with
  // no time yet. The resources are not read again.
  {
    const { call, sent } = server((request) => (request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always, { held: { mode: "fixedDate", revision: fixedWork.revision }, parts: workParts("fixedDate") }));
    assert.deepEqual(sent.map((one) => one.request.part), ["work"]);
    assert.equal(answer.whole, false);
    assert.equal(answer.resources, undefined);
    assert.equal(answer.work?.length, 5);
  }
  {
    const { call, sent } = server((request) => (request.part === "work" ? done(noneWork) : done({ ...noneUnscheduled, continuation: undefined })));
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always, { held: { mode: "none", revision: noneWork.revision }, parts: workParts("none") }));
    assert.deepEqual(sent.map((one) => one.request.part).sort(), ["unscheduled", "work"]);
    assert.equal(answer.whole, false);
    assert.equal(answer.unscheduled?.length, 3);
  }

  // A new revision restarts the read once, whole: here the work answers another revision than the board holds.
  const NEXT = "9".repeat(64);
  {
    const { call, sent } = server((request) =>
      request.part === "resources" ? done({ ...resources, revision: NEXT }) : request.part === "work" ? done({ ...fixedWork, continuation: undefined, revision: NEXT }) : refused(notManual),
    );
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always, { held: { mode: "fixedDate", revision: fixedWork.revision }, parts: ["work"] }));
    assert.deepEqual(sent.map((one) => one.request.part), ["work", ...ALL_PARTS], "the work, then the whole read once");
    assert.equal(answer.revision, NEXT);
    assert.equal(answer.whole, true, "what the board held is replaced whole");
    assert.equal(answer.resources?.length, 3);
  }
  // A continuation the server refuses as stale restarts the read once too.
  {
    let stale = true;
    const { call, sent } = server((request) => {
      if (request.part === "resources") return done(resources);
      if (request.part === "unscheduled") return refused(notManual);
      if (request.continuation === undefined) return done(fixedWork);
      if (stale) {
        stale = false;
        return refused({ code: "stale_revision", message: "The setup changed. Read again." }, 412);
      }
      return done({ ...fixedWork, continuation: undefined, work: [] });
    });
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(sent.length, 8, "four calls, then the four of the restart");
    assert.equal(answer.work?.length, 5);
  }
  // A read that is stale twice is refused: the board shows the failure, and reads no third time.
  {
    let turn = 0;
    const { call, sent } = server((request) => {
      if (request.part === "resources") return done({ ...resources, revision: `${(turn += 1)}`.repeat(64) });
      return request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual);
    });
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(failure.code, "stale_revision");
    assert.equal(sent.length, 6, "two whole reads and no more");
  }
  // The parts of one read must be of one mode: Manual's part answering beside Fixed date pages is a setup that changed.
  {
    const { call } = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : done({ ...noneUnscheduled, continuation: undefined })));
    assert.equal(refusal(await readBoard(call, SCHEDULER, WINDOW, always)).code, "stale_revision");
  }
  // The board held Manual and the mode has no part unscheduled any more: the read restarts, whole.
  {
    const { call, sent } = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always, { held: { mode: "none", revision: fixedWork.revision }, parts: workParts("none") }));
    assert.equal(sent.length, 5);
    assert.equal(answer.mode, "fixedDate");
    assert.equal(answer.whole, true);
  }

  // Each refusal comes back as the server sent it, with its values; nothing is answered in part.
  {
    const { call, sent } = server(() => refused(noSetup));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(sent.length, 3, "the refused read, and no other");
    assert.deepEqual(
      { adapter: failure.adapter, code: failure.code, parameters: failure.parameters, part: failure.part, status: failure.status },
      { adapter: true, code: "prerequisite_missing", parameters: { draft: "false" }, part: "resources", status: 400 },
    );
    assert.equal(failure.message, noSetup.message);
  }
  {
    const withDraft = saved<Record<string, unknown>>("read-fault/no-active-setup-with-draft.json");
    const { call } = server(() => refused(withDraft));
    assert.deepEqual(refusal(await readBoard(call, SCHEDULER, WINDOW, always)).parameters, { draft: "true" });
  }
  // One part refused refuses the read, though the others answered.
  {
    const forbidden = { code: "forbidden", message: "You need Read access to the table Work Orders.", parameters: [{ name: "table", value: "fsdemo_workorder" }, { name: "tableName", value: "Work Orders" }] };
    const { call } = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? refused(forbidden, 403) : refused(notManual)));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(failure.code, "forbidden");
    assert.equal(failure.part, "work");
    assert.equal(failure.parameters.tableName, "Work Orders");
  }
  // No answer at all, and Dataverse's own error: not the adapter's fault, the caller's code and the message as it came.
  {
    const { call } = server(() => ({ error: { code: "network", message: "Failed to fetch" }, ok: false, outputs: {}, status: 0 }));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.deepEqual({ adapter: failure.adapter, code: failure.code, message: failure.message, status: failure.status }, { adapter: false, code: "network", message: "Failed to fetch", status: 0 });
  }
  {
    const { call } = server(() => ({ error: { code: "500", message: "An unexpected error occurred." }, ok: false, outputs: {}, status: 500 }));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.deepEqual({ adapter: failure.adapter, code: failure.code }, { adapter: false, code: "500" });
  }
  // An answer that cannot be read is a failure, never an empty board.
  for (const outputs of [{}, { ResultJson: "not json" }, { ResultJson: JSON.stringify({ ...resources, resources: undefined }) }, { ResultJson: JSON.stringify({ ...resources, mode: "weekly" }) }, { ResultJson: JSON.stringify({ ...resources, resources: [{ name: "No id" }] }) }]) {
    const { call } = server((request) => (request.part === "resources" ? { ok: true, outputs, status: 200 } : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.deepEqual({ code: failure.code, part: failure.part }, { code: "bad_answer", part: "resources" }, JSON.stringify(outputs));
  }
  // The same continuation twice would never end: the read stops and fails.
  {
    const { call, sent } = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? done(fixedWork) : refused(notManual)));
    const failure = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(failure.code, "bad_answer");
    assert.equal(sent.filter((one) => one.request.part === "work").length, 2, "the first page, and its continuation answering itself again");
  }

  // A late answer is dropped: once the board has moved on, the answer is not used and no further page is asked for.
  {
    let current = true;
    const { call, sent } = server((request) => {
      if (request.part === "work") current = false;
      return request.part === "resources" ? done(resources) : request.part === "work" ? done(fixedWork) : refused(notManual);
    });
    const outcome = await readBoard(call, SCHEDULER, WINDOW, () => current);
    assert.equal(outcome.kind, "dropped");
    assert.equal(sent.length, 3, "the work's next page is not asked for");
  }

  /** The last page of each part of a Manual board, from the saved answers. */
  const pageOfPart = (part: ReadPart): Page => ({ ...(part === "resources" ? resources : part === "work" ? noneWork : noneUnscheduled), continuation: undefined, mode: "none", revision: resources.revision });
  // The scheduler's time zone comes with every answer (the saved ones carry it), so the board reads no row for it:
  // the read's answer names it, and a whole load is the three calls above and no other.
  {
    for (const page of [resources, fixedWork, noneWork, noneUnscheduled]) {
      assert.equal(page.timeZone, "Europe/Amsterdam", "every saved answer carries the scheduler's time zone");
    }
    const { call, sent } = server((request) => done(pageOfPart(request.part)));
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.equal(answer.timeZone, "Europe/Amsterdam");
    assert.deepEqual(sent.map((one) => one.request.part), ALL_PARTS, "three calls, one for each part");
    // The work alone answers it too.
    const again = server((request) => done(pageOfPart(request.part)));
    assert.equal(read(await readBoard(again.call, SCHEDULER, WINDOW, always, { held: { mode: "none", revision: resources.revision }, parts: workParts("none") })).timeZone, "Europe/Amsterdam");
  }
  // An answer with no time zone is not read: no zone stands in for it, the read is refused as an answer that cannot be read.
  for (const zone of [undefined, "", "  ", 1]) {
    const { call } = server((request) => done(request.part === "work" ? { ...pageOfPart("work"), timeZone: zone } : pageOfPart(request.part)));
    const bad = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.deepEqual([bad.code, bad.part, bad.adapter], ["bad_answer", "work", false], `timeZone ${String(zone)}`);
  }
  // The scheduler's board settings come with every answer too (Scheduler settings, Board): the read's answer carries
  // them, and a load is still the three calls.
  {
    for (const page of [resources, fixedWork, noneWork, noneUnscheduled]) {
      assert.deepEqual((page as unknown as { board: unknown }).board, { colorBy: "none", layout: "timeline", showWeekends: true, slotMinutes: 30, workingEnd: 1020, workingStart: 480 }, "every saved answer carries the board settings");
    }
    const { call, sent } = server((request) => done(pageOfPart(request.part)));
    assert.deepEqual(read(await readBoard(call, SCHEDULER, WINDOW, always)).board, { colorBy: "none", layout: "timeline", showWeekends: true, slotMinutes: 30, workingEnd: 1020, workingStart: 480 });
    assert.equal(sent.length, 3, "three calls, and no call for the settings");
  }
  // An answer without them, or with one the board cannot draw, is not read: no setting is given a value.
  const SETTINGS = { colorBy: "work", layout: "topDown", showWeekends: false, slotMinutes: 15, workingEnd: 1500, workingStart: 360 };
  assert.deepEqual(boardSettingsOf(SETTINGS), SETTINGS);
  // The Time format comes as the row holds it, absent when empty: the board resolves it (resolveHourFormat), and keeps a
  // code it does not know as it came, for the board's failure; a value that is not a whole number is not read.
  assert.deepEqual(boardSettingsOf({ ...SETTINGS, timeFormat: 2 }), { ...SETTINGS, timeFormat: 2 });
  assert.deepEqual(boardSettingsOf({ ...SETTINGS, timeFormat: 9 }), { ...SETTINGS, timeFormat: 9 });
  assert.equal(boardSettingsOf({ ...SETTINGS, timeFormat: "2" }), undefined);
  for (const bad of [undefined, null, {}, { ...SETTINGS, layout: "agenda" }, { ...SETTINGS, colorBy: "status" }, { ...SETTINGS, showWeekends: 1 }, { ...SETTINGS, slotMinutes: 7 }, { ...SETTINGS, workingStart: "08:00" }, { ...SETTINGS, workingEnd: 360 }, { ...SETTINGS, workingEnd: 1815 }]) {
    assert.equal(boardSettingsOf(bad), undefined, JSON.stringify(bad));
    const { call } = server((request) => done(request.part === "work" ? { ...pageOfPart("work"), board: bad } : pageOfPart(request.part)));
    const refused = refusal(await readBoard(call, SCHEDULER, WINDOW, always));
    assert.deepEqual([refused.code, refused.part, refused.adapter], ["bad_answer", "work", false], JSON.stringify(bad));
  }
  // The settings were saved between two parts: one set for the whole board, so the read starts again, once.
  {
    let round = 0;
    const { call, sent } = server((request) => {
      if (request.part === "resources") {
        round += 1;
      }
      return done(round === 1 && request.part === "work" ? { ...pageOfPart("work"), board: SETTINGS } : pageOfPart(request.part));
    });
    assert.equal(read(await readBoard(call, SCHEDULER, WINDOW, always)).board.layout, "timeline");
    assert.equal(sent.length, 6, "read again once, whole");
  }
  // The scheduler's time zone was changed between two parts: one clock for the whole board, so the read starts again,
  // once, and a second disagreement is a visible failure.
  {
    let round = 0;
    const { call, sent } = server((request) => {
      if (request.part === "resources") {
        round += 1;
      }
      const zone = round === 1 && request.part === "work" ? "America/New_York" : "Europe/Amsterdam";
      return done({ ...(pageOfPart(request.part)), timeZone: zone });
    });
    assert.equal(read(await readBoard(call, SCHEDULER, WINDOW, always)).timeZone, "Europe/Amsterdam");
    assert.equal(sent.length, 6, "read again once, whole");
    const never = server((request) => done({ ...(pageOfPart(request.part)), timeZone: request.part === "work" ? "America/New_York" : "Europe/Amsterdam" }));
    assert.equal(refusal(await readBoard(never.call, SCHEDULER, WINDOW, always)).code, "stale_revision");
    assert.equal(never.sent.length, 6, "and no third time");
  }

  // A load that does not know the scheduler's today: each dated part sends the dates for each date that could be
  // today, the answer says which dates it answered, and a next page is asked by those dates, so every page is of them.
  {
    const lastPage = { ...fixedWork, continuation: undefined, work: [] };
    const { call, sent } = server((request) =>
      request.part === "resources" ? done(resources) : request.part === "unscheduled" ? refused(notManual) : request.continuation === undefined ? done(fixedWork) : done(lastPage),
    );
    const answer = read(await readBoard(call, SCHEDULER, { datesByToday: BY_TODAY }, always));
    assert.deepEqual(sent[0]?.request, saved("read-request/resources-dates-by-today.json"));
    assert.deepEqual(sent[1]?.request, saved("read-request/work-dates-by-today.json"));
    assert.deepEqual(sent[2]?.request, saved("read-request/unscheduled.json"));
    assert.deepEqual(sent[3]?.request, saved("read-request/work-dates-continued.json"));
    assert.equal(sent.length, 4);
    assert.deepEqual(answer.dates, DATES);
  }
  // An answer of other dates than the ones asked, or of none, is not read: it is never shown as the dates asked.
  for (const dates of [{ endBefore: "2026-11-30", first: "2026-11-23" }, undefined, { first: "2026-11-16" }, { endBefore: "2026-11-23T00:00:00Z", first: "2026-11-16" }]) {
    for (const asked of [WINDOW, { datesByToday: BY_TODAY }]) {
      const { call } = server((request) => (request.part === "work" ? done({ ...fixedWork, continuation: undefined, dates }) : request.part === "resources" ? done(resources) : refused(notManual)));
      const bad = refusal(await readBoard(call, SCHEDULER, asked, always));
      assert.deepEqual([bad.code, bad.part], ["bad_answer", "work"], JSON.stringify(dates));
    }
  }
  // The scheduler's day turned between two parts of a load: one set of dates for the whole board, so the read starts
  // again, once.
  {
    const next: ReadDates = { endBefore: "2026-11-30", first: "2026-11-23" };
    const days: readonly ReadDatesOnDay[] = [{ ...DATES, today: "2026-11-22" }, { ...next, today: "2026-11-23" }];
    const turning: ReadDatesByToday = { at: "2026-11-22T22:59:59Z", days };
    let round = 0;
    const { call, sent } = server((request) => {
      if (request.part === "resources") {
        round += 1;
        return done(resources);
      }
      return request.part === "work" ? done({ ...fixedWork, continuation: undefined, dates: round === 1 ? next : DATES }) : refused(notManual);
    });
    assert.deepEqual(read(await readBoard(call, SCHEDULER, { datesByToday: turning }, always)).dates, DATES);
    assert.equal(sent.length, 6, "read again once, whole");
  }
  // The resources are judged for the dates the layout draws. The Top-down layout draws one day of the week read: the
  // resources are asked for that day and the work for the week, and the answer says which dates each is of, so a
  // resource is marked for the day on screen and not for another day of its week.
  {
    const DAY: ReadDates = { endBefore: "2026-11-19", first: "2026-11-18" };
    const { call, sent } = server((request) =>
      request.part === "resources" ? done({ ...resources, dates: DAY }) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual),
    );
    const answer = read(await readBoard(call, SCHEDULER, WINDOW, always, undefined, { dates: DAY }));
    assert.deepEqual(sent.map((one) => [one.request.part, "dates" in one.request ? one.request.dates : undefined]), [["resources", DAY], ["work", DATES], ["unscheduled", undefined]]);
    assert.deepEqual([answer.dates, answer.resourceDates], [DATES, DAY]);
    // With no dates drawn of their own, the resources are asked for the dates read, as before.
    const same = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    const whole = read(await readBoard(same.call, SCHEDULER, WINDOW, always));
    assert.deepEqual([whole.dates, whole.resourceDates], [DATES, DATES]);
    // The resources answered for other dates than the ones drawn: not read, never shown as the day on screen.
    const other = server((request) => (request.part === "resources" ? done(resources) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    assert.deepEqual([refusal(await readBoard(other.call, SCHEDULER, WINDOW, always, undefined, { dates: DAY })).code], ["bad_answer"]);
    // A load that does not know today: each part answers its own dates for one today. The same today: read.
    const shown: ReadDatesByToday = { at: BY_TODAY.at, days: [{ endBefore: "2026-11-18", first: "2026-11-17", today: "2026-11-17" }, { ...DAY, today: "2026-11-18" }] };
    const loaded = server((request) => (request.part === "resources" ? done({ ...resources, dates: DAY }) : request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual)));
    const first = read(await readBoard(loaded.call, SCHEDULER, { datesByToday: BY_TODAY }, always, undefined, { datesByToday: shown }));
    assert.deepEqual([first.dates, first.resourceDates, loaded.sent.length], [DATES, DAY, 3]);
    // Another today for the resources than for the work (the day turned between the two): the read starts again, once.
    const next: ReadDates = { endBefore: "2026-11-30", first: "2026-11-23" };
    const turningRead: ReadDatesByToday = { at: "2026-11-22T22:59:59Z", days: [{ ...DATES, today: "2026-11-22" }, { ...next, today: "2026-11-23" }] };
    const turningShown: ReadDatesByToday = { at: turningRead.at, days: [{ endBefore: "2026-11-23", first: "2026-11-22", today: "2026-11-22" }, { endBefore: "2026-11-24", first: "2026-11-23", today: "2026-11-23" }] };
    let round = 0;
    const turned = server((request) => {
      if (request.part === "resources") {
        round += 1;
        return done({ ...resources, dates: round === 1 ? { endBefore: "2026-11-24", first: "2026-11-23" } : { endBefore: "2026-11-23", first: "2026-11-22" } });
      }
      return request.part === "work" ? done({ ...fixedWork, continuation: undefined }) : refused(notManual);
    });
    const settled = read(await readBoard(turned.call, SCHEDULER, { datesByToday: turningRead }, always, undefined, { datesByToday: turningShown }));
    assert.deepEqual([settled.dates, settled.resourceDates, turned.sent.length], [DATES, { endBefore: "2026-11-23", first: "2026-11-22" }, 6]);
  }
  // What failed, for the state's sentence: every part the read was refused for, and the tables' names where another
  // part answered. A table with no name in the user's language has none here either.
  {
    const down = { code: "service_unavailable", message: "The records of Work orders couldn’t be read." };
    const one = server((request) => (request.part === "resources" ? done({ ...resources, mode: "none" }) : refused(down, 503)));
    const work = refusal(await readBoard(one.call, SCHEDULER, WINDOW, always));
    assert.deepEqual([work.part, work.parts, work.names], ["work", ["work", "unscheduled"], { resource: "Technician", resources: "Technicians", work: "Work orders", workItem: "Work order" }]);
    const all = server(() => refused(down, 503));
    const every = refusal(await readBoard(all.call, SCHEDULER, WINDOW, always));
    assert.deepEqual([every.part, every.parts, every.names], ["resources", ["resources", "work", "unscheduled"], undefined]);
    const unnamed = server((request) => done({ ...pageOfPart(request.part), workTableName: undefined }));
    assert.deepEqual(read(await readBoard(unnamed.call, SCHEDULER, WINDOW, always)).names, { resource: "Technician", resources: "Technicians", workItem: "Work order" });
    // The names for one record are optional members: an answer without them is read, and names none.
    const plural = server((request) => done({ ...pageOfPart(request.part), resourceRecordName: undefined, workRecordName: undefined }));
    assert.deepEqual(read(await readBoard(plural.call, SCHEDULER, WINDOW, always)).names, { resources: "Technicians", work: "Work orders" });
    const wrongRecord = server((request) => done({ ...pageOfPart(request.part), workRecordName: 7 }));
    assert.equal(refusal(await readBoard(wrongRecord.call, SCHEDULER, WINDOW, always)).code, "bad_answer");
    const wrong = server((request) => done({ ...pageOfPart(request.part), workTableName: 7 }));
    assert.equal(refusal(await readBoard(wrong.call, SCHEDULER, WINDOW, always)).code, "bad_answer");
  }

  // ---------------------------------------------------------------- what a saving board asks beside the rows
  {
    // The requests with `saves` and `latestRun` are the saved ones.
    assert.deepEqual(readRequest("resources", WINDOW, undefined, { saves: true }), saved("read-request/resources-saves.json"));
    assert.deepEqual(readRequest("work", WINDOW, undefined, { saves: true }), saved("read-request/work-saves.json"));
    assert.deepEqual(readRequest("resources", WINDOW, undefined, { latestRun: true }), saved("read-request/resources-latest-run.json"));
    // The latest run is the resources' first page's alone.
    assert.deepEqual(readRequest("work", WINDOW, undefined, { latestRun: true, saves: true }), saved("read-request/work-saves.json"));
    assert.deepEqual(readRequest("resources", WINDOW, "next", { latestRun: true }), { continuation: "next", dates: DATES, part: "resources" });

    // A load: every part with `saves`, the resources with `latestRun`; a read of the work alone asks for no run.
    const withSaves = saved<Page>("read-result/resources-saves.json");
    const withRun = saved<Page & { latestRun: unknown }>("read-result/resources-latest-run.json");
    // A page of work of the same setup, time zone and settings as the resources with saves.
    const workPage: Page = { ...fixedWork, board: withSaves.board, continuation: undefined, revision: withSaves.revision, timeZone: withSaves.timeZone };
    const whole = server((request) => (request.part === "resources" ? done({ ...withSaves, latestRun: withRun.latestRun }) : request.part === "work" ? done(workPage) : refused(notManual)));
    const answer = read(await readBoard(whole.call, SCHEDULER, WINDOW, always));
    assert.deepEqual(whole.sent.map((one) => [one.request.part, one.asks]), [["resources", { latestRun: true, saves: true }], ["work", { saves: true }], ["unscheduled", { saves: true }]]);
    // The three rules, whether Works in is used, each resource's details and the latest run, as answered.
    assert.deepEqual(answer.board.rules, { availability: "off", overtimeMinutes: 240, skillMismatch: "warn", workingHours: "warn" });
    assert.equal(answer.worksInUsed, true);
    assert.deepEqual(answer.latestRun, { runId: "5b0f7c1e-6d1a-4d1c-9a57-2f1f0c7a9e11", state: "started" });
    const first = answer.resources?.[0];
    assert.deepEqual([first?.details?.timeZone, first?.details?.skills, first?.details?.workingHours?.[0]], ["Europe/Berlin", [{ skill: "B" }, { skill: "C1" }], { end: "2026-11-16T16:00:00Z", start: "2026-11-16T07:00:00Z" }]);
    // Dataverse holds no run: the answer names none.
    const none = server((request) => (request.part === "resources" ? done(withSaves) : request.part === "work" ? done(workPage) : refused(notManual)));
    assert.equal(read(await readBoard(none.call, SCHEDULER, WINDOW, always)).latestRun, undefined);
    const part = server(() => done(workPage));
    await readBoard(part.call, SCHEDULER, WINDOW, always, { held: { mode: "fixedDate", revision: withSaves.revision }, parts: ["work"] });
    assert.deepEqual(part.sent.map((one) => one.asks), [{ saves: true }]);

    // Read strictly: details, rules, a version, unread parts or a latest run that are not their shape fail the read.
    const broken = async (change: (page: Page, part: ReadPart) => Record<string, unknown>): Promise<string> => {
      const one = server((request) => (request.part === "unscheduled" ? refused(notManual) : done(change(request.part === "resources" ? { ...withSaves } : workPage, request.part))));
      return refusal(await readBoard(one.call, SCHEDULER, WINDOW, always)).code;
    };
    const firstOf = (page: Page, key: string, change: Record<string, unknown>): Record<string, unknown> => ({ ...page, [key]: (page[key] as Record<string, unknown>[]).map((row, index) => (index === 0 ? { ...row, ...change } : row)) });
    assert.equal(await broken((page, at) => (at === "resources" ? firstOf(page, "resources", { details: { id: "x" } }) : page)), "bad_answer", "details with no time zone");
    assert.equal(await broken((page, at) => (at === "resources" ? firstOf(page, "resources", { details: { id: "x", timeZone: "Europe/Berlin", unread: ["mood"] } }) : page)), "bad_answer", "an unread part the board does not know");
    assert.equal(await broken((page) => ({ ...page, board: { ...(page.board as object), rules: { overlap: "maybe" } } })), "bad_answer", "rules that are not rules");
    assert.equal(await broken((page, at) => (at === "work" ? firstOf(page, "work", { version: "W/12" }) : page)), "bad_answer", "a version that is no row version");
    assert.equal(await broken((page, at) => (at === "work" ? firstOf(page, "work", { unread: ["label"] }) : page)), "bad_answer", "an unread part of a work item the board does not know");
    assert.equal(await broken((page, at) => (at === "resources" ? { ...page, latestRun: { run: { runId: "r" } } } : page)), "bad_answer", "a latest run with no state");
    // A work item's version and its unread parts are kept as answered.
    const kept = server((request) => (request.part === "resources" ? done(withSaves) : request.part === "work" ? done(firstOf(workPage, "work", { unread: ["territory"], version: "4711" })) : refused(notManual)));
    const item = read(await readBoard(kept.call, SCHEDULER, WINDOW, always)).work?.[0];
    assert.deepEqual([item?.version, item?.unread], ["4711", ["territory"]]);
    // Asked for the latest run and answered none at all: not read as "no run".
    const silent: ActionCall = (action) => {
      const request = JSON.parse(action.parameters.RequestJson as string) as ReadRequest;
      return Promise.resolve(request.part === "resources" ? done(withSaves) : request.part === "work" ? done(workPage) : refused(notManual));
    };
    assert.equal(refusal(await readBoard(silent, SCHEDULER, WINDOW, always)).code, "bad_answer");
  }

  // The parts are the contract's: nothing else is asked for.
  const parts: readonly ReadPart[] = ALL_PARTS;
  assert.deepEqual(parts, ["resources", "work", "unscheduled"]);
  console.log("boardRead tests passed");
}

main().catch((problem: unknown) => {
  console.error(problem);
  process.exit(1);
});
