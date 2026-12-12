/**
 * The map pass and the map file's reads (SchedulerBoard/mapFile.ts; brief S17, "The gate and the map pass"; Matt
 * 2026-11-23: "can we limit what can get to the map - I don't want to serve the world"): the ask as the contract's
 * saved exchange writes it, the pass's renewal on the board's own clock, and what the board does with each answer of
 * the file's address. The clock and the two fetches are this spec's own; the refusals are authored (a boundary's
 * failure states), the read that succeeds is proven on the real gate by the bench.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import type { ActionCall, ApiFetch } from "../SchedulerBoard/boardRun";
import { askMapPass, blockedHost, type Clock, type FileFetch, MAP_PASS_HEADER, MAP_PASS_PATH, MAP_READ_WAITS_MS, MapFileError, type MapPass, MapPassKeeper, mapPassOf, type PassAnswer, passAsker, PassedSource, rangeReadsSkipCache } from "../SchedulerBoard/mapFile";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases");
const saved = (...path: string[]): string => readFileSync(join(CASES, ...path), "utf8");
const json = <T>(...path: string[]): T => JSON.parse(saved(...path)) as T;

/** A clock the spec moves by hand. */
function clockOf(): Clock & { advance(ms: number): void; readonly waiting: number } {
  let now = 1_000_000;
  let timers: { at: number; run: () => void }[] = [];
  return {
    advance(ms) {
      now += ms;
      const due = timers.filter((timer) => timer.at <= now).sort((one, other) => one.at - other.at);
      timers = timers.filter((timer) => timer.at > now);
      for (const timer of due) timer.run();
    },
    after(ms, run) {
      const timer = { at: now + ms, run };
      timers.push(timer);
      return () => {
        timers = timers.filter((one) => one !== timer);
      };
    },
    now: () => now,
    get waiting() {
      return timers.length;
    },
  };
}
/** The pass a keeper holds now, read afresh each time. */
const held = (keeper: MapPassKeeper): string | undefined => keeper.pass?.pass;
/** Everything already resolved has run. */
const settled = async (): Promise<void> => {
  for (let turn = 0; turn < 20; turn += 1) await new Promise<void>((resolve) => setImmediate(resolve));
};

interface Issue {
  request: { method: string; path: string; headers: Record<string, string> };
  response: { status: number; body: { pass: string; expiresAt: string; renewAfterSeconds: number; address: string } };
  refusals: { name: string; status: number; body?: { code: string } }[];
}

void (async () => {
  const issue = json<Issue>("map", "issue.json");
  const session = { apiBaseUrl: "https://api.chrona.example", limitSeconds: 60, token: "session-token" };

  // ---------------------------------------------------------------- the ask
  // The saved exchange: POST to the map pass's path with the session's token and no body; the answer is the pass, the
  // file's address and when to ask again.
  const asked: { url: string; method: string; headers: Record<string, string>; body?: string }[] = [];
  const api =
    (status: number, body: unknown): ApiFetch =>
    async (url, init) => {
      asked.push({ url, ...init });
      return { status, text: async () => (body === undefined ? "" : JSON.stringify(body)) };
    };
  const answer = await askMapPass(api(issue.response.status, issue.response.body), session);
  assert.equal(asked.length, 1);
  assert.equal(asked[0]?.url, `https://api.chrona.example${issue.request.path}`);
  assert.equal(asked[0]?.method, issue.request.method);
  assert.deepEqual(asked[0]?.headers, { Accept: "application/json", Authorization: "Bearer session-token" });
  assert.equal(issue.request.path, MAP_PASS_PATH);
  assert.equal(asked[0]?.body, undefined, "the ask has no body");
  assert.deepEqual(answer, { ok: true, value: { address: issue.response.body.address, pass: issue.response.body.pass, renewAfterMs: 600_000 } });
  // Read strictly: an answer without its pass, its address, its expiry or its renewal is no pass.
  for (const broken of [
    undefined,
    null,
    "pass",
    { ...issue.response.body, pass: "" },
    { ...issue.response.body, pass: 7 },
    { ...issue.response.body, expiresAt: "soon" },
    { ...issue.response.body, expiresAt: undefined },
    { ...issue.response.body, renewAfterSeconds: 0 },
    { ...issue.response.body, renewAfterSeconds: "600" },
    { ...issue.response.body, address: undefined },
    { ...issue.response.body, address: issue.response.body.address.replace("https:", "http:") },
    { ...issue.response.body, address: `${issue.response.body.address}?pass=x` },
    { ...issue.response.body, address: new URL(issue.response.body.address).origin },
  ]) {
    assert.equal(mapPassOf(broken), undefined, `not a pass: ${JSON.stringify(broken)}`);
  }
  assert.deepEqual(await askMapPass(api(200, { pass: "p" }), session), { cause: "failed", detail: "the answer is not a map pass", ok: false });
  // The door's refusals, as the saved exchange lists them: an environment that is not the account's is Not connected;
  // every other one is a failed ask.
  const causes = new Map<string, string>();
  for (const refusal of issue.refusals) {
    const refused = await askMapPass(api(refusal.status, refusal.body), session);
    assert.ok(!refused.ok, refusal.name);
    causes.set(refusal.name, refused.cause);
  }
  assert.deepEqual([...causes], [["no credential", "failed"], ["the environment is not the account's", "unconnected"], ["a body was sent", "failed"]]);
  const noAccount = await askMapPass(api(403, { code: "consent_required" }), session);
  assert.ok(!noAccount.ok && noAccount.cause === "unconnected");
  const silent = await askMapPass(async () => Promise.reject(new Error("offline")), session);
  assert.deepEqual(silent, { cause: "failed", detail: "offline", host: "api.chrona.example", ok: false });
  // An ask with no answer whose host the page's content security policy blocked names that host; any other failure doesn't.
  assert.equal(blockedHost(silent, new Set(["api.chrona.example"])), "api.chrona.example");
  assert.equal(blockedHost(silent, new Set(["maps.chrona.example"])), undefined);
  assert.equal(blockedHost(noAccount, new Set(["api.chrona.example"])), undefined);

  // The board's ask: a solve session first. One refused for want of a connection is Not connected; any other is a failed ask.
  const caller = (reply: { fault?: string; session?: string }): ActionCall => () =>
    Promise.resolve(reply.fault !== undefined ? { error: { code: "400", message: reply.fault }, ok: false, outputs: {}, status: 400 } : { ok: true, outputs: { Session: reply.session }, status: 200 });
  const SCHEDULER = "11111111-1111-4111-8111-111111111111";
  const unconnected = await passAsker(caller({ fault: saved("adapter", "session-fault", "not-connected.json") }), SCHEDULER, api(200, issue.response.body))();
  assert.ok(!unconnected.ok && unconnected.cause === "unconnected");
  const refusedSession = await passAsker(caller({ fault: "Something else went wrong." }), SCHEDULER, api(200, issue.response.body))();
  assert.ok(!refusedSession.ok && refusedSession.cause === "failed");
  const through = await passAsker(caller({ session: saved("adapter", "run-exchange", "session.json") }), SCHEDULER, api(200, issue.response.body))();
  assert.ok(through.ok && through.value.pass === issue.response.body.pass);
  assert.equal(asked[asked.length - 1]?.url, "https://api.chrona.example/solve/field-service-routing/v1/map/pass");

  // ---------------------------------------------------------------- the renewal
  // The file's address is the one the saved answer names: the board holds none of its own.
  const ADDRESS = issue.response.body.address;
  const passOf = (name: string, address = ADDRESS): MapPass => ({ address, pass: name, renewAfterMs: 600_000 });
  {
    const clock = clockOf();
    const answers: PassAnswer[] = [{ ok: true, value: passOf("first") }, { ok: true, value: passOf("second") }, { cause: "failed", detail: "the ask was refused (503)", ok: false }, { ok: true, value: passOf("fourth") }];
    let asks = 0;
    const logged: string[] = [];
    const moved: MapPass[] = [];
    const keeper = new MapPassKeeper(
      () => Promise.resolve(answers[asks++] as PassAnswer),
      clock,
      (pass) => moved.push(pass),
      (message) => logged.push(message),
    );
    assert.equal(keeper.pass, undefined, "no pass before the panel asks");
    assert.ok((await keeper.start()).ok);
    assert.equal(asks, 1, "asked once when the panel opens");
    assert.equal(held(keeper), "first");
    // Not before renewAfterSeconds have passed on the board's own clock; then once.
    clock.advance(599_999);
    await settled();
    assert.equal(asks, 1);
    clock.advance(1);
    await settled();
    assert.equal(asks, 2, "asked again 600 s after the answer arrived");
    assert.equal(held(keeper), "second");
    // A renewal that fails keeps the pass it has, says so in the log, and is not asked again and again.
    clock.advance(600_000);
    await settled();
    assert.equal(asks, 3);
    assert.equal(held(keeper), "second", "the pass held is good a while longer");
    assert.deepEqual(logged, ["Chrona Scheduler board: the map pass was not renewed; the ask was refused (503)."]);
    clock.advance(3_600_000);
    await settled();
    assert.equal(asks, 3, "no retry without end: the next ask is the file's own 401");
    // The file refuses the pass: one ask, shared by every read refused at the same time; the renewal runs again after it.
    const both = await Promise.all([keeper.refused("second"), keeper.refused("second")]);
    assert.equal(asks, 4, "one ask for two reads refused together");
    assert.deepEqual(both.map((pass) => pass?.pass), ["fourth", "fourth"]);
    // A read refused with a pass that was renewed meanwhile reads with the new one: no ask.
    assert.equal((await keeper.refused("second"))?.pass, "fourth");
    assert.equal(asks, 4);
    assert.equal(clock.waiting, 1, "the next renewal is set");
    assert.deepEqual(moved, [], "the same address: the same file");
    // The panel closes: the pass is dropped and nothing more is asked.
    keeper.stop();
    assert.equal(keeper.pass, undefined);
    assert.equal(clock.waiting, 0);
    clock.advance(3_600_000);
    await settled();
    assert.equal(asks, 4, "nothing asked with the panel closed");
    assert.equal(await keeper.refused("fourth"), undefined);
    assert.equal(asks, 4);
  }
  {
    // A renewal that names another address: the map file was refreshed, and the panel is told to open the new one.
    const clock = clockOf();
    const NEXT = ADDRESS.replace(/\d{8}\.pmtiles$/, "20261201.pmtiles");
    const answers: PassAnswer[] = [{ ok: true, value: passOf("old") }, { ok: true, value: passOf("new", NEXT) }];
    let asks = 0;
    const moved: MapPass[] = [];
    const keeper = new MapPassKeeper(() => Promise.resolve(answers[asks++] as PassAnswer), clock, (pass) => moved.push(pass));
    await keeper.start();
    clock.advance(600_000);
    await settled();
    assert.deepEqual(moved, [passOf("new", NEXT)]);
    // The old file's reader reads no more: its pass is gone, and the new pass reads only the new file.
    const stale = new PassedSource(ADDRESS, keeper, async () => Promise.reject(new Error("not asked")), clock, false);
    await assert.rejects(stale.getBytes(0, 16), (cause: unknown) => cause instanceof MapFileError && cause.status === 0);
    keeper.stop();
  }
  {
    // An ask that throws is a failed ask, not an unhandled one.
    const keeper = new MapPassKeeper(() => Promise.reject(new Error("no action")), clockOf(), () => undefined);
    assert.deepEqual(await keeper.start(), { cause: "failed", detail: "no action", ok: false });
  }

  // ---------------------------------------------------------------- the file's answers
  const bytes = new Uint8Array([1, 2, 3, 4]).buffer;
  type Reply = { status: number; retryAfter?: string };
  /** A keeper that holds "first" and answers each later ask from `next`; a file that answers each read from `replies`. */
  const reading = async (replies: Reply[], next: PassAnswer[] = [], skipsCache = false): Promise<{ source: PassedSource; reads: { url: string; headers: Record<string, string> }[]; inits: Parameters<FileFetch>[1][]; asks: () => number; clock: ReturnType<typeof clockOf>; keeper: MapPassKeeper }> => {
    const clock = clockOf();
    const answers: PassAnswer[] = [{ ok: true, value: passOf("first") }, ...next];
    let asks = 0;
    const keeper = new MapPassKeeper(
      () => Promise.resolve(answers[asks++] ?? { cause: "failed", detail: "no more passes", ok: false }),
      clock,
      () => undefined,
      () => undefined,
    );
    await keeper.start();
    const reads: { url: string; headers: Record<string, string> }[] = [];
    const inits: Parameters<FileFetch>[1][] = [];
    const file: FileFetch = async (url, init) => {
      inits.push(init);
      reads.push({ headers: init.headers, url });
      const reply = replies[reads.length - 1];
      assert.ok(reply, "a read the spec did not expect");
      return { arrayBuffer: async () => bytes, headers: { get: (name) => (name === "Retry-After" ? (reply.retryAfter ?? null) : null) }, status: reply.status };
    };
    return { asks: () => asks, clock, inits, keeper, reads, source: new PassedSource(ADDRESS, keeper, file, clock, skipsCache) };
  };
  const fails = (status: number) => (cause: unknown) => cause instanceof MapFileError && cause.status === status;
  {
    // A Chromium-based browser on Windows fails some range reads of a file it keeps ranges of in its HTTP cache
    // (net::ERR_CACHE_OPERATION_NOT_SUPPORTED), so there every read goes past the cache, the read after a 401 too;
    // the rule is the map library's own (pmtiles FetchSource). Every other browser's read names no cache mode.
    const windowsChrome = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
    const windowsEdge = `${windowsChrome} Edg/142.0.0.0`;
    const macChrome = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36";
    const windowsFirefox = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:144.0) Gecko/20100101 Firefox/144.0";
    const macSafari = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
    assert.deepEqual([windowsChrome, windowsEdge, macChrome, windowsFirefox, macSafari, ""].map(rangeReadsSkipCache), [true, true, false, false, false, false]);
    const past = await reading([{ status: 401 }, { status: 206 }], [{ ok: true, value: passOf("second") }], true);
    assert.deepEqual(await past.source.getBytes(0, 16), { data: bytes });
    assert.deepEqual(past.inits.map((init) => init.cache), ["no-store", "no-store"]);
    const kept = await reading([{ status: 206 }]);
    await kept.source.getBytes(0, 16);
    assert.equal("cache" in (kept.inits[0] as object), false, "no cache mode where the browser's cache works");
    // A read that fails past the cache is the failure: nothing reads again.
    const failed = await reading([{ status: 502 }], [], true);
    await assert.rejects(failed.source.getBytes(0, 16), fails(502));
    assert.equal(failed.reads.length, 1);
  }
  {
    // 206: the bytes. The pass rides in its header, the range in its own, and nothing in the address.
    const { asks, reads, source } = await reading([{ status: 206 }]);
    assert.equal(source.getKey(), ADDRESS);
    assert.deepEqual(await source.getBytes(100, 50), { data: bytes });
    assert.deepEqual(reads, [{ headers: { [MAP_PASS_HEADER]: "first", Range: "bytes=100-149" }, url: ADDRESS }]);
    assert.equal(MAP_PASS_HEADER, json<{ header: string }>("map", "passes.json").header);
    assert.equal(asks(), 1);
  }
  {
    // 401: a new pass is asked once and the read is made again with it.
    const { asks, reads, source } = await reading([{ status: 401 }, { status: 206 }], [{ ok: true, value: passOf("second") }]);
    assert.deepEqual(await source.getBytes(0, 16), { data: bytes });
    assert.deepEqual(reads.map((read) => read.headers[MAP_PASS_HEADER]), ["first", "second"]);
    assert.equal(asks(), 2);
  }
  {
    // A second 401 is the failure: no third read, no third pass.
    const { asks, reads, source } = await reading([{ status: 401 }, { status: 401 }], [{ ok: true, value: passOf("second") }, { ok: true, value: passOf("third") }]);
    await assert.rejects(source.getBytes(0, 16), fails(401));
    assert.equal(reads.length, 2);
    assert.equal(asks(), 2);
  }
  {
    // 401 and no new pass to be had: the failure, with no second read.
    const { reads, source } = await reading([{ status: 401 }]);
    await assert.rejects(source.getBytes(0, 16), fails(401));
    assert.equal(reads.length, 1);
  }
  {
    // 429: the read waits what Retry-After says, then reads again.
    const { clock, reads, source } = await reading([{ retryAfter: "60", status: 429 }, { status: 206 }]);
    let done: { data: ArrayBuffer } | undefined;
    const read = source.getBytes(0, 16).then((got) => {
      done = got;
      return got;
    });
    await settled();
    assert.equal(reads.length, 1);
    clock.advance(59_999);
    await settled();
    assert.equal(reads.length, 1, "not before the wait is over");
    clock.advance(1);
    assert.deepEqual(await read, { data: bytes });
    assert.ok(done);
    assert.equal(reads.length, 2);
  }
  {
    // Still over the limit after the wait: the failure.
    const { clock, reads, source } = await reading([{ retryAfter: "60", status: 429 }, { retryAfter: "60", status: 429 }]);
    const read = assert.rejects(source.getBytes(0, 16), fails(429));
    await settled();
    clock.advance(60_000);
    await read;
    assert.equal(reads.length, 2);
  }
  for (const retryAfter of [undefined, "soon", "0", String(MAP_READ_WAITS_MS / 1000 + 1)]) {
    // A 429 that names no wait the board can keep is the failure at once: no wait is borrowed.
    const { clock, reads, source } = await reading([{ status: 429, ...(retryAfter === undefined ? {} : { retryAfter }) }]);
    await assert.rejects(source.getBytes(0, 16), fails(429), `Retry-After ${retryAfter}`);
    assert.equal(reads.length, 1);
    assert.equal(clock.waiting, 1, "only the pass's renewal waits");
  }
  for (const status of [404, 400, 416, 502, 200, 500]) {
    // The version is not there, a read the gate does not take, the gate could not read the file; and the whole file (200) is never taken for a range.
    const { asks, reads, source } = await reading([{ status }]);
    await assert.rejects(source.getBytes(0, 16), fails(status), `status ${status}`);
    assert.equal(reads.length, 1);
    assert.equal(asks(), 1, "no new pass for a read no pass can help");
  }
  {
    // A read given up while it waits ends as given up, and the wait is called off.
    const { clock, source } = await reading([{ retryAfter: "60", status: 429 }]);
    const stop = new AbortController();
    const read = assert.rejects(source.getBytes(0, 16, stop.signal), (cause: unknown) => (cause as { name?: string }).name === "AbortError");
    await settled();
    stop.abort();
    await read;
    assert.equal(clock.waiting, 1, "only the pass's renewal waits");
  }
  {
    // The panel closed: no pass, so no read.
    const { keeper, reads, source } = await reading([]);
    keeper.stop();
    await assert.rejects(source.getBytes(0, 16), fails(0));
    assert.equal(reads.length, 0);
  }

  console.log("mapFile.spec: ok");
})().catch((cause: unknown) => {
  console.error(cause);
  process.exitCode = 1;
});
