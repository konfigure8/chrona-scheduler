/*
 * What a field control on a model-driven form takes from its host, read from the PCF context: the form's record, the
 * environment's address, the call of an unbound Custom API and the app's navigateTo. One home for the controls that sit
 * on the scheduler's form: Chrona Data Wrangler (setupHost.ts re-exports these) and the scheduling board
 * (pcf/ChronaSchedulerBoard). No React and no package import, so each control tests it as it is.
 */

/** One call of an unbound Custom API: its name and its parameters. */
export interface ActionRequest {
  readonly name: string;
  readonly parameters: Record<string, unknown>;
}

/** The answer of a call: done with its outputs, or not, with the HTTP status (0 when nothing answered) and the reason. */
export interface ActionAnswer {
  readonly ok: boolean;
  readonly status: number;
  readonly outputs: Record<string, unknown>;
  readonly error?: { readonly code: string; readonly message: string };
}

/** Opens a page over the form (Xrm.Navigation.navigateTo); undefined where the host has none. */
export type NavigateTo = ((input: Record<string, unknown>, options?: Record<string, unknown>) => unknown) | undefined;

/** The form's record, as the platform describes it to a field control. */
interface FormContextInfo {
  readonly entityId?: string;
  readonly entityTypeName?: string;
}

const HEADERS = {
  Accept: "application/json",
  "Content-Type": "application/json; charset=utf-8",
  "OData-MaxVersion": "4.0",
  "OData-Version": "4.0",
};

/** The environment's address, without a trailing slash; undefined when the host does not answer it. */
export function clientUrlOf(context: unknown): string | undefined {
  const page = (context as { page?: { getClientUrl?: () => string } }).page;
  try {
    const url = page?.getClientUrl?.();
    return typeof url === "string" && url.trim() ? url.trim().replace(/\/+$/, "") : undefined;
  } catch {
    return undefined;
  }
}

/** The id of the record the form shows; undefined on a record that is not saved yet. */
export function recordIdOf(context: unknown): string | undefined {
  const info = (context as { mode?: { contextInfo?: FormContextInfo } }).mode?.contextInfo;
  const id = info?.entityId;
  return typeof id === "string" && id.trim() ? id.trim() : undefined;
}

interface XrmLike {
  readonly Navigation?: {
    readonly navigateTo?: (input: Record<string, unknown>, options?: Record<string, unknown>) => unknown;
  };
}

/**
 * Xrm.Navigation.navigateTo of the model-driven app, for Open record; undefined
 * outside one. The call keeps Xrm.Navigation as its object: called detached,
 * the platform method can fail before any dialog opens.
 */
export function navigateOf(scope: unknown): NavigateTo {
  const navigation = (scope as { Xrm?: XrmLike }).Xrm?.Navigation;
  if (!navigation?.navigateTo) {
    return undefined;
  }
  return (input, options) => navigation.navigateTo?.(input, options);
}

interface XrmPageLike {
  readonly Page?: { readonly data?: { readonly refresh?: (save: boolean) => PromiseLike<unknown> } };
}

/**
 * The form's own data read again without a save (Xrm.Page.data.refresh(false)), so the form's header shows what the
 * control saved through the Web API, such as a new name (round 3, item 8). Undefined outside a model-driven form.
 * Assumption to prove in the release pass: on a form opened as a dialog (the board's gear), Xrm.Page is that dialog's form.
 */
export function formRefresherOf(scope: unknown): (() => Promise<void>) | undefined {
  const data = (scope as { Xrm?: XrmPageLike }).Xrm?.Page?.data;
  if (!data?.refresh) {
    return undefined;
  }
  return async () => {
    await data.refresh?.(false);
  };
}

/**
 * A save of the form's row that reads the form's data again when the save changes a column the form's header shows
 * (`headerColumns`, the row's name). The save's own answer is unchanged: the settings are saved whatever the refresh
 * answers. A refresh that fails is logged with its cause, and the header keeps the old name until the form is opened
 * again.
 */
export function savingWithFormRefresh(
  save: (changes: Record<string, unknown>) => Promise<void>,
  refresher: () => (() => Promise<void>) | undefined,
  headerColumns: readonly string[],
): (changes: Record<string, unknown>) => Promise<void> {
  return async (changes) => {
    await save(changes);
    const refresh = headerColumns.some((column) => column in changes) ? refresher() : undefined;
    if (!refresh) {
      return;
    }
    try {
      await refresh();
    } catch (cause) {
      console.error("[Chrona] Scheduler settings: the settings were saved, but the form could not show the new name.", cause);
    }
  };
}

/**
 * Calls of the adapter's actions: one unbound Custom API call is a POST to
 * <client URL>/api/data/v9.2/<name> with the user's Dataverse session, as the
 * board calls its Custom APIs (context.webAPI has no execute). The answer has
 * the shape the page reads:
 * - done: ok true, the HTTP status, and the action's outputs (ResultJson);
 * - refused or failed by Dataverse: ok false, the HTTP status as the code, and
 *   Dataverse's message, which for an action's refusal is its fault as JSON;
 * - no answer (the network, or no client URL): ok false, status 0, code
 *   "network" or "no_client_url".
 * Nothing is retried and nothing is replaced: the page shows each failure.
 */
export function actionCaller(
  clientUrl: () => string | undefined,
  fetchImpl: typeof fetch = fetch,
): (request: ActionRequest) => Promise<ActionAnswer> {
  return async (request) => {
    const base = clientUrl();
    if (!base) {
      return {
        error: { code: "no_client_url", message: "The host did not give the environment's address (context.page.getClientUrl)." },
        ok: false,
        outputs: {},
        status: 0,
      };
    }
    try {
      const response = await fetchImpl(`${base}/api/data/v9.2/${encodeURIComponent(request.name)}`, {
        body: JSON.stringify(request.parameters),
        credentials: "same-origin",
        headers: HEADERS,
        method: "POST",
      });
      const text = await response.text();
      if (!response.ok) {
        return { error: { code: String(response.status), message: messageOf(text) || response.statusText }, ok: false, outputs: {}, status: response.status };
      }
      const outputs: Record<string, unknown> = {};
      const body = text ? (JSON.parse(text) as Record<string, unknown>) : {};
      for (const [key, value] of Object.entries(body)) {
        if (!key.startsWith("@odata")) {
          outputs[key] = value;
        }
      }
      return { ok: true, outputs, status: response.status };
    } catch (problem) {
      return { error: { code: "network", message: problem instanceof Error ? problem.message : String(problem) }, ok: false, outputs: {}, status: 0 };
    }
  };
}

/** Dataverse's error message from a failed call's body; the body as it came when it is not Dataverse's error JSON. */
function messageOf(text: string): string {
  try {
    const message = (JSON.parse(text) as { error?: { message?: unknown } } | null)?.error?.message;
    return typeof message === "string" && message ? message : text;
  } catch {
    return text;
  }
}
