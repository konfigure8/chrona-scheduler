import { ENGLISH_WORDS as SETUP_ENGLISH, WORD_KEYS as SETUP_KEYS, type SetupWords } from "@chrona/data-wrangler";
import type { CreateActions, PlanHost, SettingsHost, ZoneList } from "@chrona/scheduler-settings";
import { formatClock, type HourFormatUnread, logHourFormatUnread, resolveHourFormat, timeFormatFromChoice } from "@chrona/scheduler-ui";

import { ZONE_NAMES, localeFor, zoneOption, zoneOptions } from "../../ChronaTimeZonePicker/TimeZonePicker/zones";

import type { ActionAnswer, ActionRequest, NavigateTo } from "./formHost";
import { connectChrona, environmentHostOf, planLinks, portalUrlReader, readAutoSchedulePlan } from "./planHost";

// The form's record, the environment's address, the action caller and navigateTo: formHost.ts, shared with the board control.
export { actionCaller, clientUrlOf, navigateOf, recordIdOf } from "./formHost";

/*
 * The control's side of the two host seams (@chrona/scheduler-settings, host.ts; @chrona/data-wrangler, host.ts):
 * what Scheduler settings and Chrona Data Wrangler take from a model-driven form, read from the PCF context. Kept
 * apart from index.ts so it is tested without React.
 */

/** A word's name in the control's resx (strings/SchedulerSettings.<language id>.resx): its package's prefix plus the word's key. */
export const WORD_PREFIX = "DW_";
/** The prefix of Scheduler settings' own words. */
export const SETTINGS_PREFIX = "SS_";

/**
 * The page's words in the user's language, read from the control's resx
 * through context.resources.getString: the platform loads the file of the
 * user's language. Every key must have a text. A key the resources do not
 * hold (no answer, an empty one, or the name echoed back) is never replaced
 * by English or by its key: the control throws, naming the keys, so the
 * platform shows its own control error and the cause is in the console.
 * scripts/strings.mjs makes every resx at build time and refuses a language
 * that lacks a text, and unit/strings.spec.ts reads what it made, so this is
 * a broken install, not a missing translation.
 */
export function wordsOf<W = SetupWords>(context: unknown, keys: readonly string[], prefix: string = WORD_PREFIX): W {
  const resources = (context as { resources?: { getString?: (id: string) => string } }).resources;
  if (typeof resources?.getString !== "function") {
    throw new Error("Scheduler settings: the host gave no string resources (context.resources.getString), so the page has no words.");
  }
  const words: Record<string, string> = {};
  const missing: string[] = [];
  for (const key of keys) {
    const name = `${prefix}${key}`;
    const value = resources.getString(name);
    if (typeof value === "string" && value.trim() && value !== name) {
      words[key] = value;
    } else {
      missing.push(name);
    }
  }
  if (missing.length > 0) {
    throw new Error(`Scheduler settings: the control's string resources hold no text for ${missing.length} of ${keys.length} keys: ${missing.slice(0, 20).join(", ")}${missing.length > 20 ? ", ..." : ""}.`);
  }
  return words as unknown as W;
}

/** The languages the control ships a resx for (strings/SchedulerSettings.<id>.resx); unit/strings.spec.ts holds this list to the files. */
export const SHIPPED_LANGUAGES: readonly number[] = [1031, 1033, 1036, 1040, 1043, 1046, 2070, 3082];

/**
 * The page's words for a user. A language Chrona ships is read from its resx
 * (wordsOf: a missing text stops the control). A language Chrona does not
 * ship reads English, the product's language for it on every surface: that
 * is the stated rule for such a user, not a stand-in for a missing text, and
 * it does not depend on which file the platform picks for that user.
 */
export function wordsFor<W = SetupWords>(context: unknown, languageId: number, keys: readonly string[], english: W, prefix: string = WORD_PREFIX): W {
  if (!SHIPPED_LANGUAGES.includes(languageId)) return english;
  return wordsOf<W>(context, keys, prefix);
}


/**
 * Every word of the setup page for a user, read as wordsFor reads them: for the board control, whose settings dialog
 * shows Chrona Data Wrangler and whose New scheduler panel says one of its words (the clear button of its time zone
 * search). Its resx holds them as DW_<key> (pcf/ChronaSchedulerBoard/scripts/prepare.mjs).
 */
export function setupWordsFor(context: unknown, languageId: number): SetupWords {
  return wordsFor<SetupWords>(context, languageId, SETUP_KEYS, SETUP_ENGLISH);
}

/**
 * The page's hour format for a Time format value (chr_timeformat, null when empty): the board's own resolver with the
 * user's Power Apps formats (context.userSettings.dateFormattingInfo), so the settings page writes times as the board
 * does (Matt 2026-11-20: "a shared funciton obviously?"). `formats` is read at each call: the platform hands the
 * current user settings with every update.
 *
 * A pattern that cannot be read, or a code Chrona does not know, answers the 24-hour clock and logs the cause, once per
 * cause for each control: the fallback Matt ruled for this case (2026-12-11, "24-hour, keep working": "stopping work
 * just so the time format is shown correctly is not right"; AGENTS.md 0.1 allows a fallback only with his ruling).
 */
export function hourFormatOf(formats: () => unknown): SettingsHost["hourFormat"] {
  const logged = new Set<HourFormatUnread>();
  return (timeFormat) => {
    const hour = resolveHourFormat(timeFormatFromChoice(timeFormat), formats());
    if (hour.format) {
      return hour.format;
    }
    if (!logged.has(hour.unread)) {
      logged.add(hour.unread);
      logHourFormatUnread(hour.unread, formats());
    }
    return "24";
  };
}

/** A time of day in an hour format, as the board writes it (formatClock): "8:30am", "08:30". */
export const clockOf: SettingsHost["clock"] = (hours, minutes, format) => formatClock(new Date(2000, 0, 1, hours, minutes), format);

/** The scheduler's table: the form the control sits on. */
export const SCHEDULER_TABLE = "chr_chronaschedulercalendar";

/** The Web API of a control's context, as far as Scheduler settings uses it. */
interface RowApi {
  readonly retrieveRecord: (table: string, id: string, options?: string) => Promise<Record<string, unknown>>;
  readonly updateRecord: (table: string, id: string, data: Record<string, unknown>) => Promise<unknown>;
}

const bare = (id: string): string => id.replace(/[{}]/g, "");

/**
 * One read of the scheduler's row: the named columns, through the control's own Web API. It rejects, as the
 * platform does, when the row can't be read; nothing is answered in its place.
 */
export function rowReader(api: () => RowApi | undefined, recordId: () => string | undefined): (columns: readonly string[]) => Promise<Record<string, unknown>> {
  return (columns) => {
    const webApi = api();
    const id = recordId();
    if (!webApi || !id) {
      return Promise.reject(new Error("The host gave no Web API or no record to read."));
    }
    return webApi.retrieveRecord(SCHEDULER_TABLE, bare(id), `?$select=${columns.join(",")}`);
  };
}

/** Dataverse's own sentence from a refused or failed write, as the platform rejects with it; "" when it gave none. */
export function reasonOf(problem: unknown): string {
  const message = (problem as { message?: unknown } | null)?.message;
  return typeof message === "string" ? message.trim() : "";
}

/**
 * One update of the scheduler's row with the columns given, and no other. A refused or failed write rejects with
 * Dataverse's own sentence (a plug-in's refusal is in the user's language); nothing is retried.
 */
export function rowSaver(api: () => RowApi | undefined, recordId: () => string | undefined): (changes: Record<string, unknown>) => Promise<void> {
  return async (changes) => {
    const webApi = api();
    const id = recordId();
    if (!webApi || !id) {
      throw new Error("");
    }
    try {
      await webApi.updateRecord(SCHEDULER_TABLE, bare(id), changes);
    } catch (problem) {
      throw new Error(reasonOf(problem));
    }
  };
}

/** The scheduler's main form, "Chrona Scheduler", whose Board tab holds the board: a new scheduler opens there. */
export const MAIN_FORM_ID = "b24295e1-ea08-4f3f-92a8-f8ec1494b310";
/** PCF's privilege type Create and depth Basic (context.utils.hasEntityPrivilege). */
const PRIVILEGE_CREATE = 1;
const DEPTH_BASIC = 0;
/** Dataverse's error code for a missing privilege (0x80040220), as the platform rejects with it: signed, or as the hex reads. */
const PRIVILEGE_DENIED = [-2147220960, 0x80040220];

/** The Web API's create, as far as the create state uses it. */
interface CreateApi {
  readonly createRecord: (table: string, data: Record<string, unknown>) => Promise<{ readonly id?: unknown }>;
}

/** context.utils, as far as the create state uses it. */
interface PrivilegeUtils {
  readonly hasEntityPrivilege?: (table: string, privilege: number, depth: number) => boolean;
}

/**
 * The create of a new scheduler, through the control's own context (both controls that sit on the scheduler's form
 * use it): whether the user's roles hold Create on the table, one createRecord with every column, and the new
 * record opened on its main form in place of the unsaved one (navigateTo, inline). A refused or failed create resolves
 * with Dataverse's own sentence ("" when it gave none), `denied` for a missing privilege. Nothing is retried.
 */
export function createActionsOf(api: () => CreateApi | undefined, utils: () => unknown, navigate: () => NavigateTo): CreateActions {
  return {
    canCreate: () => {
      // PCF types the privilege and depth as its own enums; their values are these numbers.
      // Called on the host's own object: Power Apps' utils reads its state through `this`, so a detached call throws.
      const host = utils() as PrivilegeUtils | undefined;
      if (!host || typeof host.hasEntityPrivilege !== "function") throw new Error("The host has no utils.hasEntityPrivilege.");
      return host.hasEntityPrivilege(SCHEDULER_TABLE, PRIVILEGE_CREATE, DEPTH_BASIC) === true;
    },
    createRow: async (row) => {
      const webApi = api();
      if (!webApi) throw new Error("The host gave no Web API.");
      let made: { readonly id?: unknown };
      try {
        made = await webApi.createRecord(SCHEDULER_TABLE, row);
      } catch (problem) {
        const code = (problem as { errorCode?: unknown } | null)?.errorCode;
        const status = (problem as { status?: unknown } | null)?.status;
        // Only Dataverse's own refusal (it carries a code or a status) is worded with its sentence; a browser's text,
        // such as a network failure's, is logged and the create state says it plainly.
        const fromDataverse = typeof code === "number" || typeof status === "number";
        if (!fromDataverse) console.error("[Chrona] New scheduler: the create got no answer from Dataverse.", problem);
        return { denied: (typeof code === "number" && PRIVILEGE_DENIED.includes(code)) || status === 403, ok: false, reason: fromDataverse ? reasonOf(problem) : "" };
      }
      const id = typeof made?.id === "string" ? bare(made.id) : "";
      if (!id) throw new Error("The create answered no id.");
      return { id, ok: true };
    },
    openRecord: async (id) => {
      const to = navigate();
      if (!to) throw new Error("The host has no Xrm.Navigation.navigateTo.");
      await to({ entityId: bare(id), entityName: SCHEDULER_TABLE, formId: MAIN_FORM_ID, pageType: "entityrecord" }, { target: 1 });
    },
  };
}

/** The locale dates are written in for each language Chrona ships; English writes "19 Nov 2026". */
const DATE_LOCALES: Readonly<Record<number, string>> = { 1031: "de-DE", 1033: "en-GB", 1036: "fr-FR", 1040: "it-IT", 1043: "nl-NL", 1046: "pt-BR", 2070: "pt-PT", 3082: "es-ES" };

export function dateLocaleFor(languageId: number): string {
  return DATE_LOCALES[languageId] ?? "en-GB";
}

/**
 * The time zone list of the time zone picker (pcf/ChronaTimeZonePicker): the names Chrona accepts, and the zones the
 * list offers in the user's language, with the stored zone kept in it. It throws when the list can't be made (a
 * browser without the names it needs): the surface then shows that failure and offers no zone.
 */
export function zoneList(languageId: number, current: string): ZoneList {
  const choices = zoneOptions(localeFor(languageId), current.trim() === "" ? undefined : current).map((zone) => ({ id: zone.id, label: zone.label, search: zone.search }));
  if (choices.length === 0 || ZONE_NAMES.length === 0) {
    throw new Error("The time zone list is empty.");
  }
  return { choices, names: ZONE_NAMES };
}

/**
 * One zone's line in the user's language, as the list writes it, made without the list: what Scheduler settings
 * shows for the stored zone when the list can't be made. A name Chrona does not accept has no line: it throws, and
 * the surface shows the name as it is stored.
 */
export function zoneLabel(languageId: number, zone: string): string {
  if (!ZONE_NAMES.includes(zone)) {
    throw new Error(`Chrona does not know the time zone ${zone}.`);
  }
  return zoneOption(zone, localeFor(languageId)).label;
}

/**
 * The section "Auto Schedule plan"'s side of the host seam (brief S18): its one read (chr_ChronaAutoSchedulePlan, read
 * strictly by planHost.ts), Connect (chr_ChronaConnect, as the Scheduler control's explainer connects), Plan and
 * billing's addresses for this environment, the portal's address the environment holds, and the platform's way to open
 * an address in a new tab. An answer that is not its shape rejects, so the section shows the failure (AGENTS.md 0.1).
 */
export function planHostOf(
  call: (request: ActionRequest) => Promise<ActionAnswer>,
  recordId: () => string | undefined,
  clientUrl: () => string | undefined,
  openUrl: (url: string) => void,
  readPortal: () => Promise<string> = portalUrlReader(clientUrl),
): PlanHost {
  return {
    connect: async () => {
      const done = await connectChrona(call);
      if (!done.ok) throw new Error(done.fault.message || done.fault.code);
    },
    links: (portalUrl) => planLinks(portalUrl, environmentHostOf(clientUrl())),
    openUrl,
    portalUrl: readPortal,
    read: async () => {
      const id = recordId();
      if (!id) throw new Error("The scheduler is not saved yet.");
      const read = await readAutoSchedulePlan(call, id);
      if (read.ok) return { kind: "plan", ...read.value };
      // Chrona's refusal is said as it is (a payment that didn't go through); no answer, or one that can't be read, is a failure.
      if (!read.fault.adapter || read.fault.code === "bad_answer") throw new Error(`${read.fault.code}: ${read.fault.message}`);
      return { kind: "refused", message: read.fault.message, payment: read.fault.parameters.apiCode === "payment_required" };
    },
  };
}
