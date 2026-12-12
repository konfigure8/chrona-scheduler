import { type ActionCall, API_TIMEOUT_MS, type ApiFetch, notConnected, openSession, type RunSession } from "./boardRun";

/*
 * The map file and the map pass (Matt 2026-11-23: "let's go with our own hosted file"; "can we limit what can get to
 * the map - I don't want to serve the world"). The map file has no public address and the board holds none: it asks
 * Chrona's API for a pass with its solve session, and the answer carries the pass and the file's address. Every read
 * of the file sends the pass in a header, never in the address. The contract, with its saved exchanges:
 * packages/chrona-contracts/src/map-pass.ts, cases/map; the design: brief S17, "The gate and the map pass".
 *
 * - The pass is asked when the panel opens, asked again `renewAfterSeconds` after its answer arrived (by the board's
 *   own clock) while the panel is open, and dropped when it closes.
 * - The file answers 206 with the bytes. 401: one new pass and one more read; a second 401 is a failure. 429: the read
 *   waits what `Retry-After` says, reads once more, and a second refusal is a failure. Every other status is a failure.
 *   A failure is the panel's "The map can't be reached": never an open file and never another source (AGENTS.md 0.1).
 *
 * No React, no PCF types and no map library: the reader below has the shape the map file's library asks of a source
 * (pmtiles, `Source`), and unit/mapFile.spec.ts holds it with a clock and a fetch of its own.
 */

/** The path of the ask on Chrona's API, and the header that carries the pass on every read of the file. */
export const MAP_PASS_PATH = "/solve/field-service-routing/v1/map/pass";
export const MAP_PASS_HEADER = "x-chrona-map-pass";

/** A read of the file that is told to wait longer than this is a failure: the panel says so and offers Try again. */
export const MAP_READ_WAITS_MS = 120_000;

/** What the board does with time: read it, and run something later. `after` answers the way to call it off. */
export interface Clock {
  now(): number;
  after(ms: number, run: () => void): () => void;
}

export const browserClock: Clock = {
  after: (ms, run) => {
    const timer = setTimeout(run, ms);
    return () => clearTimeout(timer);
  },
  now: () => Date.now(),
};

/** The fetch the board calls Chrona's API with from the browser: no cookie goes with it. */
export const browserApi: ApiFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

/** A pass as the board holds it: the pass, the file's address, and how long after the answer the next one is asked. */
export interface MapPass {
  readonly pass: string;
  readonly address: string;
  readonly renewAfterMs: number;
}

/** The ask's answer, read strictly: any other shape is no pass. */
export function mapPassOf(body: unknown): MapPass | undefined {
  const read = body as { pass?: unknown; expiresAt?: unknown; renewAfterSeconds?: unknown; address?: unknown } | null;
  if (!read || typeof read !== "object" || typeof read.pass !== "string" || read.pass === "" || typeof read.expiresAt !== "string" || Number.isNaN(Date.parse(read.expiresAt))) {
    return undefined;
  }
  if (typeof read.renewAfterSeconds !== "number" || !Number.isFinite(read.renewAfterSeconds) || read.renewAfterSeconds <= 0 || typeof read.address !== "string" || !/^https:\/\/[^/\s?#]+\/[^\s?#]+$/.test(read.address)) {
    return undefined;
  }
  return { address: read.address, pass: read.pass, renewAfterMs: read.renewAfterSeconds * 1000 };
}

/**
 * Why there is no pass: the environment has no Chrona connection (Try again can't help), or the ask failed. `host` is
 * the host the ask went to when it got no answer at all (a blocked or lost connection), for blockedHost.
 */
export type PassAnswer = { readonly ok: true; readonly value: MapPass } | { readonly ok: false; readonly cause: "unconnected" | "failed"; readonly detail: string; readonly host?: string };

/** The host of an address, or undefined when it is not one. */
export function hostOf(address: string): string | undefined {
  try {
    return new URL(address).host || undefined;
  } catch {
    return undefined;
  }
}

/**
 * The host to name when the ask for a pass got no answer and the page's content security policy blocked that host
 * (`blocked`: the hosts of the violations the browser reported while the map loaded). Undefined: say "can't be reached".
 */
export function blockedHost(answer: PassAnswer, blocked: ReadonlySet<string>): string | undefined {
  return !answer.ok && answer.host !== undefined && blocked.has(answer.host) ? answer.host : undefined;
}
export type PassAsk = () => Promise<PassAnswer>;

/** Asks Chrona's API for a pass with a solve session: no body. */
export async function askMapPass(api: ApiFetch, session: RunSession): Promise<PassAnswer> {
  const stop = typeof AbortController === "undefined" ? undefined : new AbortController();
  const timer = stop ? setTimeout(() => stop.abort(), API_TIMEOUT_MS) : undefined;
  try {
    const response = await api(`${session.apiBaseUrl}${MAP_PASS_PATH}`, { headers: { Accept: "application/json", Authorization: `Bearer ${session.token}` }, method: "POST", ...(stop ? { signal: stop.signal } : {}) });
    const raw = await response.text();
    let body: unknown;
    try {
      body = raw ? (JSON.parse(raw) as unknown) : undefined;
    } catch {
      body = undefined;
    }
    if (response.status !== 200) {
      const code = (body as { code?: unknown } | undefined)?.code;
      // No active account, or the environment is not connected to it: the environment is not connected to Chrona.
      const unconnected = response.status === 403 && (code === "consent_required" || code === "environment_claim_required");
      return { cause: unconnected ? "unconnected" : "failed", detail: `the ask was refused (${response.status}${typeof code === "string" ? ` ${code}` : ""})`, ok: false };
    }
    const pass = mapPassOf(body);
    return pass ? { ok: true, value: pass } : { cause: "failed", detail: "the answer is not a map pass", ok: false };
  } catch (problem) {
    const host = hostOf(session.apiBaseUrl);
    return { cause: "failed", detail: problem instanceof Error ? problem.message : String(problem), ok: false, ...(host !== undefined ? { host } : {}) };
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

/** The board's ask: a solve session, then the pass. A session refused because the environment has no Chrona connection is "unconnected". */
export function passAsker(call: ActionCall, recordId: string, api: ApiFetch): PassAsk {
  return async () => {
    const session = await openSession(call, recordId);
    if (!session.ok) {
      return { cause: notConnected(session.refusal) ? "unconnected" : "failed", detail: `the solve session was refused (${session.refusal.code})`, ok: false };
    }
    return askMapPass(api, session.value);
  };
}

/**
 * The pass while the panel is open. `start` asks the first; each answer sets the next ask `renewAfterMs` later; `stop`
 * drops the pass and asks no more. A renewal that fails keeps the pass it has (it is good a while longer) and is
 * logged; the file's own 401 then asks once more, and that failure shows. `moved` is told when a renewal names
 * another address: the map file was refreshed, and the panel opens the new one.
 */
export class MapPassKeeper {
  private held: MapPass | undefined;
  private asking: Promise<PassAnswer> | undefined;
  private cancel: (() => void) | undefined;
  private stopped = false;

  public constructor(
    private readonly ask: PassAsk,
    private readonly clock: Clock,
    private readonly moved: (pass: MapPass) => void,
    private readonly log: (message: string) => void = (message) => console.error(message),
  ) {}

  public get pass(): MapPass | undefined {
    return this.held;
  }

  public start(): Promise<PassAnswer> {
    return this.renew();
  }

  /** One ask at a time: a second caller waits for the one under way. */
  private renew(): Promise<PassAnswer> {
    if (this.asking) {
      return this.asking;
    }
    this.cancel?.();
    this.cancel = undefined;
    const asking = this.ask()
      .catch((problem: unknown): PassAnswer => ({ cause: "failed", detail: problem instanceof Error ? problem.message : String(problem), ok: false }))
      .then((answer) => {
        this.asking = undefined;
        if (this.stopped) {
          return answer;
        }
        if (answer.ok) {
          const before = this.held;
          this.held = answer.value;
          this.cancel = this.clock.after(answer.value.renewAfterMs, () => this.renewed());
          if (before && before.address !== answer.value.address) {
            this.moved(answer.value);
          }
        }
        return answer;
      });
    this.asking = asking;
    return asking;
  }

  /** The renewal's time came: one ask; a failure is logged, and the pass held is kept while it is good. */
  private renewed(): void {
    this.cancel = undefined;
    void this.renew().then((next) => {
      if (!next.ok && !this.stopped) {
        this.log(`Chrona Scheduler board: the map pass was not renewed; ${next.detail}.`);
      }
      return undefined;
    });
  }

  /**
   * The file refused the pass `used` (401): the pass to read with next, or undefined when none can be had. A pass
   * renewed meanwhile is that pass; else one ask, shared by every read refused at the same time.
   */
  public async refused(used: string): Promise<MapPass | undefined> {
    if (this.stopped) {
      return undefined;
    }
    if (this.held && this.held.pass !== used) {
      return this.held;
    }
    const answer = await this.renew();
    return answer.ok && !this.stopped ? answer.value : undefined;
  }

  public stop(): void {
    this.stopped = true;
    this.held = undefined;
    this.cancel?.();
    this.cancel = undefined;
  }
}

/** The fetch the board reads the map file with; a test feeds the gate's answers through it. */
export type FileFetch = (
  url: string,
  init: { readonly headers: Record<string, string>; readonly signal?: AbortSignal; readonly cache?: "no-store" },
) => Promise<{ readonly status: number; readonly headers: { get(name: string): string | null }; arrayBuffer(): Promise<ArrayBuffer> }>;

export const browserFileFetch: FileFetch = (url, init) => fetch(url, { ...init, credentials: "omit" });

/**
 * Whether this browser reads the file's ranges past its HTTP cache (`cache: "no-store"`). A Chromium-based browser on
 * Windows fails some range reads of a file whose ranges it keeps in its cache (net::ERR_CACHE_OPERATION_NOT_SUPPORTED,
 * a failed fetch; seen on the form 2026-12-07), and the one failed read ends the map. The map file's library reads
 * past the cache on exactly these browsers for this fault (pmtiles 3.2.1, `FetchSource`, `chromeWindowsNoCache`), and
 * the rule here is the library's own. Every other browser keeps the ranges as the gate allows it to
 * (`cache-control: private, max-age=31536000, immutable`; infra/cloudflare/map/gate/src/index.ts), so a second visit
 * there costs the gate's read limits nothing. Not a retry: a read that fails is still the map's failure.
 */
export function rangeReadsSkipCache(userAgent: string): boolean {
  return userAgent.includes("Windows") && /Chrome|Chromium|Edg|OPR|Brave/.test(userAgent);
}

/** A read of the map file that failed, with the file's status (0: nothing answered, or no pass could be had). */
export class MapFileError extends Error {
  public constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "MapFileError";
  }
}

const abortError = (): Error => {
  const error = new Error("The read was given up.");
  error.name = "AbortError";
  return error;
};

/**
 * The map file as the map library reads it: one byte range a read, each with the pass in its header. The file is one
 * version at one address and never changes under it, so no tag is compared between reads.
 */
export class PassedSource {
  public constructor(
    private readonly address: string,
    private readonly keeper: MapPassKeeper,
    private readonly read: FileFetch,
    private readonly clock: Clock,
    /** Each read goes past the browser's HTTP cache (`rangeReadsSkipCache`). */
    private readonly skipsCache: boolean,
  ) {}

  public getKey(): string {
    return this.address;
  }

  public async getBytes(offset: number, length: number, signal?: AbortSignal): Promise<{ data: ArrayBuffer }> {
    let pass = this.keeper.pass;
    if (!pass || pass.address !== this.address) {
      throw new MapFileError(0, "The board holds no map pass for this file.");
    }
    let renewed = false;
    let waited = false;
    for (;;) {
      if (signal?.aborted) {
        throw abortError();
      }
      const response = await this.read(this.address, { headers: { [MAP_PASS_HEADER]: pass.pass, Range: `bytes=${offset}-${offset + length - 1}` }, ...(signal ? { signal } : {}), ...(this.skipsCache ? { cache: "no-store" as const } : {}) });
      if (response.status === 206) {
        return { data: await response.arrayBuffer() };
      }
      if (response.status === 401 && !renewed) {
        // The pass is expired, changed or for another version: one new pass, one more read.
        renewed = true;
        const next = await this.keeper.refused(pass.pass);
        if (!next || next.address !== this.address) {
          throw new MapFileError(401, next ? "The map file has a new address." : "The map file refused the pass, and no new pass could be had.");
        }
        pass = next;
        continue;
      }
      if (response.status === 429 && !waited) {
        // Over the read limit: wait what the gate says, then read once more.
        waited = true;
        const seconds = Number(response.headers.get("Retry-After"));
        if (!Number.isFinite(seconds) || seconds <= 0 || seconds * 1000 > MAP_READ_WAITS_MS) {
          throw new MapFileError(429, "The map file is over its read limit and names no wait the board can keep.");
        }
        await new Promise<void>((resolve, reject) => {
          const given = (): void => {
            cancel();
            reject(abortError());
          };
          const cancel = this.clock.after(seconds * 1000, () => {
            signal?.removeEventListener("abort", given);
            resolve();
          });
          signal?.addEventListener("abort", given, { once: true });
        });
        const held = this.keeper.pass;
        if (!held || held.address !== this.address) {
          throw new MapFileError(0, "The board holds no map pass for this file.");
        }
        pass = held;
        continue;
      }
      throw new MapFileError(response.status, `The map file answered ${response.status}.`);
    }
  }
}
