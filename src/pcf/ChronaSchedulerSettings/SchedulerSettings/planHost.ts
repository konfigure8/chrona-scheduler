import type { ActionAnswer, ActionRequest } from "./formHost";

/*
 * Chrona Scheduler's Auto Schedule plan as the two controls on the scheduler's form read it (brief S18, part S18.4):
 * the scheduling board (pcf/ChronaSchedulerBoard: the run's count answers it) and Scheduler settings (its section
 * "Auto Schedule plan" reads chr_ChronaAutoSchedulePlan). Chrona's server decides the plan and counts the resources;
 * these readers only check that an answer is its shape. An answer that is not is a failure the control shows, never a
 * plan taken as free or allowed (AGENTS.md 0.1). The shapes mirror RunAllowance and AutoSchedulePlan of
 * packages/chrona-contracts (src/adapter.ts); the board's unit/boardAllowance.spec.ts holds them to that package's case
 * files. No React and no package import, so each control tests it as it is.
 */

export const PLAN_ACTION = "chr_ChronaAutoSchedulePlan";
export const CONNECT_ACTION = "chr_ChronaConnect";
/** Chrona Scheduler's product key in the Chrona Portal and Chrona's API: the board's runs, and the portal's trial link. */
export const PLAN_PRODUCT = "scheduler";
/** The environment variable that holds the Chrona Portal's address. */
export const PORTAL_VARIABLE = "chr_ChronaPortalUrl";

export type PlanState = "free" | "over_free" | "trial" | "paid";
const STATES: readonly PlanState[] = ["free", "over_free", "trial", "paid"];

/** Where the account stands on Chrona Scheduler's Auto Schedule, as Chrona's allowance route answered it. */
export interface RunAllowance {
  readonly state: PlanState;
  /** The account's distinct resources this month, as Chrona counts them. */
  readonly resourcesThisMonth: number;
  /** The same with the run's resources (a plan's read: the same as `resourcesThisMonth`). */
  readonly resourcesWithRequest: number;
  /** The resources a month that are free. */
  readonly free: number;
  /** When the free trial ends, an instant; absent when no trial was started. */
  readonly trialEndsAt?: string;
  readonly trialUsed: boolean;
  /** The Chrona Portal's address. */
  readonly portalUrl: string;
}

/** The Auto Schedule plan section's read: whether Chrona is connected, whether the caller may connect it, and the month. */
export interface AutoSchedulePlan {
  readonly connected: boolean;
  readonly canConnect: boolean;
  readonly allowance?: RunAllowance;
}

/** Why a call of the plan's actions gave no plan: the adapter's fault with its named parameters, or no fault at all. */
export interface PlanFault {
  /** The adapter fault's code; for an answer that is no adapter fault the HTTP status, `network` or `bad_answer`. */
  readonly code: string;
  readonly adapter: boolean;
  readonly message: string;
  readonly parameters: Readonly<Record<string, string>>;
  readonly status: number;
}

export type PlanAsked<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly fault: PlanFault };

const whole = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 0;
const instant = (value: unknown): value is string => typeof value === "string" && value.trim() !== "" && !Number.isNaN(Date.parse(value));

/** An http or https address; undefined for anything else. */
export function webAddress(value: unknown): string | undefined {
  if (typeof value !== "string" || value.trim() === "") return undefined;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The allowance as its shape holds it; undefined when it is not that shape: an unknown state, a count that is no whole
 * number, no free resources, a trial with no end, or no portal address.
 */
export function allowanceOf(value: unknown): RunAllowance | undefined {
  const read = value as Record<string, unknown> | null | undefined;
  if (!read || typeof read !== "object" || Array.isArray(read)) return undefined;
  const state = STATES.find((one) => one === read.state);
  const portalUrl = webAddress(read.portalUrl);
  if (
    !state ||
    !whole(read.resourcesThisMonth) ||
    !whole(read.resourcesWithRequest) ||
    !whole(read.free) ||
    read.free < 1 ||
    typeof read.trialUsed !== "boolean" ||
    (read.trialEndsAt !== undefined && read.trialEndsAt !== null && !instant(read.trialEndsAt)) ||
    // A trial says until when: a trial with no end is no answer the controls can word.
    (state === "trial" && !instant(read.trialEndsAt)) ||
    !portalUrl
  ) {
    return undefined;
  }
  return {
    free: read.free,
    portalUrl,
    resourcesThisMonth: read.resourcesThisMonth,
    resourcesWithRequest: read.resourcesWithRequest,
    state,
    trialUsed: read.trialUsed,
    ...(instant(read.trialEndsAt) ? { trialEndsAt: read.trialEndsAt } : {}),
  };
}

/** The plan read's answer as its shape holds it; undefined when it is not: connected with no allowance, or not connected with one. */
export function autoSchedulePlanOf(value: unknown): AutoSchedulePlan | undefined {
  const read = value as Record<string, unknown> | null | undefined;
  if (!read || typeof read !== "object" || typeof read.connected !== "boolean" || typeof read.canConnect !== "boolean") return undefined;
  if (!read.connected) {
    return read.allowance === undefined || read.allowance === null ? { canConnect: read.canConnect, connected: false } : undefined;
  }
  const allowance = allowanceOf(read.allowance);
  return allowance ? { allowance, canConnect: read.canConnect, connected: true } : undefined;
}

/** The adapter's fault (`code`, `message`, `parameters` as name and value pairs) from a refused call; the call's own account when it is none. */
export function planFaultOf(answer: ActionAnswer): PlanFault {
  const raw = answer.error?.message ?? "";
  try {
    const fault = JSON.parse(raw) as { code?: unknown; message?: unknown; parameters?: unknown } | null;
    if (fault && typeof fault === "object" && typeof fault.code === "string" && typeof fault.message === "string") {
      const parameters: Record<string, string> = {};
      if (Array.isArray(fault.parameters)) {
        for (const one of fault.parameters as { name?: unknown; value?: unknown }[]) {
          if (typeof one?.name === "string" && typeof one.value === "string") parameters[one.name] = one.value;
        }
      }
      return { adapter: true, code: fault.code, message: fault.message, parameters, status: answer.status };
    }
  } catch {
    // Not the adapter's fault JSON: Dataverse's own message, or none.
  }
  return { adapter: false, code: answer.error?.code ?? String(answer.status), message: raw, parameters: {}, status: answer.status };
}

const unreadablePlan = (why: string): PlanFault => ({ adapter: false, code: "bad_answer", message: why, parameters: {}, status: 200 });

/** The section's one read of the plan (chr_ChronaAutoSchedulePlan). */
export async function readAutoSchedulePlan(call: (request: ActionRequest) => Promise<ActionAnswer>, recordId: string): Promise<PlanAsked<AutoSchedulePlan>> {
  const answer = await call({ name: PLAN_ACTION, parameters: { CalendarId: recordId.replace(/[{}]/g, "") } });
  if (!answer.ok) return { fault: planFaultOf(answer), ok: false };
  let body: unknown;
  try {
    body = typeof answer.outputs.ResultJson === "string" ? (JSON.parse(answer.outputs.ResultJson) as unknown) : undefined;
  } catch {
    body = undefined;
  }
  const plan = autoSchedulePlanOf(body);
  return plan ? { ok: true, value: plan } : { fault: unreadablePlan("The Auto Schedule plan's answer is not a plan."), ok: false };
}

/**
 * Connect, as the Scheduler control's explainer connects (chr_ChronaConnect: it registers the environment with Chrona
 * and creates the account on the first one). Done when it answers the environment's id; refused with its fault.
 */
export async function connectChrona(call: (request: ActionRequest) => Promise<ActionAnswer>): Promise<PlanAsked<true>> {
  const answer = await call({ name: CONNECT_ACTION, parameters: {} });
  if (!answer.ok) return { fault: planFaultOf(answer), ok: false };
  const id = answer.outputs.EnvironmentId;
  return typeof id === "string" && id.trim() !== "" ? { ok: true, value: true } : { fault: unreadablePlan("Connect answered no environment id."), ok: false };
}

/** The two addresses Plan and billing opens: the plan page, and the plan page on Chrona Scheduler's free trial. */
export interface PlanLinks {
  readonly billing: string;
  readonly trial: string;
}

/**
 * The Chrona Portal's Plan and billing for this environment (`/plan?environment=<host>`), and the same with
 * `start=trial&product=scheduler` for Start free trial: the portal starts the trial of the product the link names.
 * Undefined for a portal address that is not one.
 */
export function planLinks(portalUrl: string, environmentHost: string | undefined): PlanLinks | undefined {
  const base = webAddress(portalUrl);
  if (!base) return undefined;
  const url = new URL(base);
  url.pathname = "/plan";
  url.search = "";
  url.hash = "";
  if (environmentHost) url.searchParams.set("environment", environmentHost);
  const billing = url.toString();
  url.searchParams.set("start", "trial");
  url.searchParams.set("product", PLAN_PRODUCT);
  return { billing, trial: url.toString() };
}

/** The environment's host name, as the portal names an environment ("org.crm6.dynamics.com"); undefined without an address. */
export function environmentHostOf(clientUrl: string | undefined): string | undefined {
  if (!clientUrl) return undefined;
  try {
    return new URL(clientUrl).host.toLowerCase();
  } catch {
    return undefined;
  }
}

/** Each read of the portal's address has this long to answer. */
export const PORTAL_READ_TIMEOUT_MS = 30_000;

const READ_HEADERS = { Accept: "application/json", "OData-MaxVersion": "4.0", "OData-Version": "4.0" };

/**
 * The Chrona Portal's address as this environment holds it (the environment variable chr_ChronaPortalUrl: its value,
 * else its default), for Plan and billing where no answer of Chrona's carried it (Chrona couldn't check the plan, a
 * payment that failed). Two reads of the Web API, each by its key. It rejects with the cause when the variable can't be
 * read, is not set, or holds no web address: Plan and billing is then not offered, and the control says why.
 */
export function portalUrlReader(clientUrl: () => string | undefined, fetchImpl: typeof fetch = fetch, timeoutMs: number = PORTAL_READ_TIMEOUT_MS): () => Promise<string> {
  return async () => {
    const base = clientUrl();
    if (!base) throw new Error("The host did not give the environment's address (context.page.getClientUrl).");
    const get = async (path: string): Promise<{ value?: unknown }> => {
      // Each read ends at its timeout: no wait is endless (AGENTS.md 0.2).
      const stop = typeof AbortController === "undefined" ? undefined : new AbortController();
      const timer = stop ? setTimeout(() => stop.abort(), timeoutMs) : undefined;
      try {
        const response = await fetchImpl(`${base}/api/data/v9.2/${path}`, { credentials: "same-origin", headers: READ_HEADERS, method: "GET", ...(stop ? { signal: stop.signal } : {}) });
        const text = await response.text();
        if (!response.ok) throw new Error(`Reading ${path.split("?")[0]} answered HTTP ${response.status}: ${text.slice(0, 300)}`);
        return JSON.parse(text) as { value?: unknown };
      } finally {
        if (timer !== undefined) clearTimeout(timer);
      }
    };
    const definitions = await get(`environmentvariabledefinitions?$select=environmentvariabledefinitionid,defaultvalue&$filter=schemaname eq '${PORTAL_VARIABLE}'`);
    const definition = Array.isArray(definitions.value) && definitions.value.length === 1 ? (definitions.value[0] as { environmentvariabledefinitionid?: unknown; defaultvalue?: unknown }) : undefined;
    if (!definition || typeof definition.environmentvariabledefinitionid !== "string") throw new Error(`The environment variable ${PORTAL_VARIABLE} isn't in this environment.`);
    const values = await get(`environmentvariablevalues?$select=value&$filter=_environmentvariabledefinitionid_value eq ${definition.environmentvariabledefinitionid}`);
    const value = Array.isArray(values.value) ? (values.value as { value?: unknown }[]).map((one) => one?.value).find((one) => typeof one === "string" && one.trim() !== "") : undefined;
    const address = webAddress(value ?? definition.defaultvalue);
    if (!address) throw new Error(`The environment variable ${PORTAL_VARIABLE} holds no web address.`);
    return address;
  };
}
