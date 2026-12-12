import { type HourFormat, type HourFormatUnread, resolveHourFormat, type SchedulerStrings, timeFormatFromChoice } from "@chrona/scheduler-ui";

import type { Refusal, TableNames } from "./boardRead";
import { fill, type BoardWords } from "./boardStrings";

/*
 * What the board shows in place of rows and bars when it has none to show: each state says what failed and what to do,
 * in one or two short sentences, and offers Try again where reading again can help. A refused or failed read is never
 * an empty board and never an older answer (AGENTS.md 0.1). The cause of a failure is logged by the caller with the
 * refusal as the server sent it.
 *
 * Try again, state by state (agent call, delegated 2026-11-16):
 * - not saved: none. Saving the record gives it an id, and the board reads then.
 * - not set up, a draft, needs repair, board settings not set: none. The planner fixes these in Scheduler settings,
 *   which the state offers to open, and the board reads again when that dialog closes.
 * - no time zone: Try again, and Scheduler settings, where the time zone is set.
 * - no access, a failed read, no connection: Try again. Someone else, or a moment, fixes these.
 * - a time zone the browser does not know: none. Reading again answers the same zone; Scheduler settings sets another.
 */

/** The board's hour format, and what could not be read when it is the 24-hour clock the board carries on with. */
export interface BoardHour {
  readonly format: HourFormat;
  readonly unread?: HourFormatUnread;
}

/**
 * The board's hour format for every time it writes (Matt 2026-11-20): the scheduler's Time format as the read answers
 * it (chr_timeformat, absent when empty), or each user's Power Apps format, through the shared resolver. A code the
 * board does not know, or a pattern it cannot read, is the 24-hour clock (13:00), with `unread` naming the cause for
 * the log: the fallback Matt ruled for this case (2026-12-11, "24-hour, keep working": "stopping work just so the time
 * format is shown correctly is not right"; AGENTS.md 0.1 allows a fallback only with his ruling).
 */
export function boardHourOf(timeFormat: unknown, dateFormattingInfo: unknown): BoardHour {
  const hour = resolveHourFormat(timeFormatFromChoice(timeFormat), dateFormattingInfo);
  return hour.format ? { format: hour.format } : { format: "24", unread: hour.unread };
}

export type BoardStateKind = "notSaved" | "noSetup" | "draft" | "repair" | "noSettings" | "noAccess" | "noZone" | "failed";

/** A table's own name as a sentence takes it: `Table` as the customer wrote it, `table` as it reads inside a sentence. */
export interface NameInSentence {
  readonly Table: string;
  readonly table: string;
}

/** The two tables' names the board knows (from an earlier answer), each ready for a sentence; undefined for one it does not know. */
export type KnownNames = (which: "resources" | "work", fromRead?: TableNames) => NameInSentence | undefined;

const noNames: KnownNames = () => undefined;

export interface BoardState {
  readonly kind: BoardStateKind;
  readonly sentence: string;
  /** The adapter's own sentence for a failure this control has no words for: shown under the control's, never dropped. */
  readonly detail?: string;
  /** Reading again can help: the state offers Try again. */
  readonly retry: boolean;
  /** The planner fixes it elsewhere (the setup, the time zone): the board reads again when it shows again. */
  readonly rereadOnShow: boolean;
  /** The planner fixes it in Scheduler settings: the state offers to open them. */
  readonly settings?: true;
}

/** A record that is not saved yet has no id: nothing can be read for it, and saving gives it one. */
export function notSavedState(words: BoardWords): BoardState {
  return { kind: "notSaved", rereadOnShow: false, retry: false, sentence: words.sbStateNotSaved };
}

/** The scheduler's row holds no time zone: no zone is borrowed, the board says so. */
export function noZoneState(words: BoardWords): BoardState {
  return { kind: "noZone", rereadOnShow: true, retry: true, sentence: words.sbStateNoZone, settings: true };
}

/** A time zone the server reads dates in and this browser does not know: no other zone stands in, and reading again answers the same. */
export function zoneUnknownState(words: BoardWords, zone: string): BoardState {
  return { kind: "noZone", rereadOnShow: true, retry: false, sentence: fill(words.sbStateZoneUnknown, { zone }), settings: true };
}

/**
 * A read that failed, named by what was not read:
 * - nothing answered (the network, no address): the connection;
 * - the resources alone: the resources' own table; the work alone (with Manual also the work with no time): the work's;
 * - both, or a table whose name the board does not know: the scheduler's setup or records, since nothing says which.
 */
export function failedState(words: BoardWords, refusal?: Pick<Refusal, "adapter" | "names" | "part" | "parts" | "status">, names: KnownNames = noNames): BoardState {
  const state = (sentence: string): BoardState => ({ kind: "failed", rereadOnShow: false, retry: true, sentence });
  if (!refusal) {
    return state(words.sbStateFailedScheduler);
  }
  if (!refusal.adapter && refusal.status === 0) {
    return state(words.sbStateFailedConnection);
  }
  const parts = refusal.parts ?? [refusal.part];
  const resources = parts.includes("resources");
  const work = parts.some((part) => part !== "resources");
  const name = resources === work ? undefined : names(resources ? "resources" : "work", refusal.names);
  return state(name ? fill(words.sbStateFailedTable, { Table: name.Table, table: name.table }) : words.sbStateFailedScheduler);
}

/**
 * The state of a refused read, by the fault's code and its values. `names` are the tables' names the board knows;
 * `inText` writes a table's name inside a sentence, as every other sentence of the board has it.
 */
export function stateOf(refusal: Refusal, words: BoardWords, names: KnownNames = noNames, inText: (name: string) => string = (name) => name): BoardState {
  // No setup yet, or a draft that was never activated: reading again cannot help until the planner has set it up
  // elsewhere on the form, so there is no Try again; the board reads again when it shows again.
  if (refusal.adapter && refusal.code === "prerequisite_missing" && refusal.parameters.draft === "true") {
    return { kind: "draft", rereadOnShow: true, retry: false, sentence: words.sbStateDraft, settings: true };
  }
  if (refusal.adapter && refusal.code === "prerequisite_missing" && refusal.parameters.draft === "false") {
    // The board shows this state with Start setup, so its sentence names that button; the run, save and manual-change
    // notices keep sbStateNoSetup beside their Scheduler settings button.
    return { kind: "noSetup", rereadOnShow: true, retry: false, sentence: words.sbStateNoSetupStart, settings: true };
  }
  if (refusal.adapter && refusal.code === "prerequisite_missing" && refusal.parameters.settings !== undefined) {
    // The scheduler's row lacks a board setting (a scheduler made before the settings existed): the read gives none a
    // value, and the planner sets them in Scheduler settings.
    return { kind: "noSettings", rereadOnShow: true, retry: false, sentence: words.sbStateNoSettings, settings: true };
  }
  if (refusal.adapter && refusal.code === "prerequisite_missing" && (Object.keys(refusal.parameters).length === 0 || refusal.parameters.timeZone !== undefined)) {
    // The read's other missing prerequisite is the scheduler's time zone: none set (the refusal names no value), or one
    // Chrona cannot read dates in (it names the zone, and the server's own sentence says which). A prerequisite with
    // any other value is one this control has no words for: the failed read below, with the server's sentence.
    return { ...noZoneState(words), ...(refusal.parameters.timeZone !== undefined && refusal.message.trim() ? { detail: refusal.message.trim() } : {}) };
  }
  if (refusal.adapter && refusal.code === "invalid_config") {
    return { kind: "repair", rereadOnShow: true, retry: false, sentence: words.sbStateRepair, settings: true };
  }
  if (refusal.adapter && refusal.code === "forbidden") {
    const table = refusal.parameters.tableName;
    return {
      kind: "noAccess",
      rereadOnShow: false,
      retry: true,
      sentence: table ? fill(words.sbStateNoAccessTable, { Table: table, table: inText(table) }) : words.sbStateNoAccess,
    };
  }
  // Everything else, a setup that changed twice while the board read included: the read failed. The adapter's own
  // sentence, when it gave one, says what; a platform or network message stays in the log.
  return {
    ...failedState(words, refusal, names),
    ...(refusal.adapter && refusal.code !== "stale_revision" && refusal.message.trim() ? { detail: refusal.message.trim() } : {}),
  };
}
