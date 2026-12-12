import { type PlanChanged, type Prepared, type ProposalCounts } from "./boardProposal";
import type { RunRefusal } from "./boardRun";
import type { NameWords, RunNames } from "./boardRunState";
import { type BoardWords, fill } from "./boardStrings";

/*
 * What the proposal bar shows of an Apply, worked out from what the server answered (Chrona Data Wrangler, brief S14,
 * part S14.7, batch B3; apply.md section 6). Matt 2026-11-19: "what we do show is the proposed changes on the board and
 * they can be "Applied" which would save". Apply is one click for two calls, Prepare then Apply, with no dialog: the
 * bar shows the progress, and every result but a whole save stays in the bar beside Apply with what to do. A save
 * checks no rule (Matt 2026-11-19): Prepare reads row versions and what changed since the review. No rule of the
 * server is copied: a refusal is worded by its code and values (`apiCode` first, where Chrona's API refused), and one
 * the control has no words for keeps the server's own sentence under the control's (AGENTS.md 0.1). The platform's own
 * message with a failed write is never part of a sentence: it is kept apart, for the bar's Details. Nothing is shown
 * as saved before the server said so. No React: tested as it is.
 */

/** An Apply, from the press of Apply to its result. A whole save holds no stage: the bar closes. */
export type SaveStage =
  /** Prepare runs: what Apply writes is read and recorded. */
  | { readonly stage: "preparing" }
  /** Records changed since the review: nothing is saved. */
  | { readonly stage: "changed"; readonly changed: PlanChanged }
  /** Prepare was refused. */
  | { readonly stage: "refused"; readonly refusal: RunRefusal }
  /**
   * A save call is in flight: `written` rows are confirmed saved so far, `changes` of them the planner's changes.
   * `parts`: the change set is too large for one transaction, so it is saved in parts, one call after the other
   * (Matt 2026-11-19: "this does not need to be visible to the user, it should be transparent"); the planner sees one
   * count, never the parts.
   */
  | { readonly stage: "saving"; readonly prepared: Prepared; readonly written: number; readonly changes: number; readonly parts: boolean }
  /**
   * A save in parts that stopped: `written` rows are saved and stay saved. `changes` and `changesRemaining` are the
   * planner's changes saved and not saved yet, as the server counted them: the bar's numbers. A row count is never
   * shown: the rows hold other work too, written for its travel alone.
   */
  | {
      readonly stage: "partly";
      readonly prepared: Prepared;
      readonly written: number;
      readonly changes: number;
      readonly changesRemaining: number;
      /** Where the receipt stands, once it was read: what Apply the rest sends. */
      readonly continuation?: string;
      /** The work records not saved, once the receipt was read. */
      readonly notSaved?: readonly string[];
      /** Why the part failed; absent for a save in parts that was found unfinished. */
      readonly cause?: RunRefusal;
    }
  /** The save was refused and nothing of it is saved. */
  | { readonly stage: "failed"; readonly prepared: Prepared; readonly refusal: RunRefusal; readonly parts: boolean }
  /** A call ended with no answer, and the receipt says nothing is written. */
  | { readonly stage: "notWritten"; readonly prepared: Prepared; readonly parts: boolean }
  /** A call ended with no answer: the receipt is read. */
  | { readonly stage: "asking"; readonly prepared: Prepared; readonly written: number; readonly parts: boolean }
  /** The receipt could not be read either: the result is not known. */
  | { readonly stage: "unknown"; readonly prepared: Prepared; readonly written: number; readonly parts: boolean };

export type SaveView = SaveStage & {
  /** The proposal's counts when Apply was pressed: the bar's numbers, the unassigned count of the confirmation among them. */
  readonly counts: ProposalCounts;
};

/** A call is in flight: Apply is off, nothing is dropped or discarded, and the board stays read-only. */
export const inFlight = (view: SaveStage): boolean => view.stage === "preparing" || view.stage === "saving" || view.stage === "asking";

/** Records were written, or may have been: the plan is read again before anything else changes (Review again, Check the result). */
export const mayHaveWritten = (view: SaveStage): boolean => view.stage === "partly" || view.stage === "unknown";

/**
 * The changes an Apply that stopped part way has saved: those it sent (kept, and none the board leaves out) that the
 * receipt does not name as not saved. Undefined until the receipt names the records not saved: before, the board
 * can't tell which are saved, and it shows none as saved.
 */
export function savedInPart(changes: readonly { readonly id: string; readonly work: string; readonly cant?: unknown }[], dropped: ReadonlySet<string>, view: SaveStage | undefined): ReadonlySet<string> | undefined {
  if (view?.stage !== "partly" || view.notSaved === undefined) {
    return undefined;
  }
  const record = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();
  const left = new Set(view.notSaved.map(record));
  return new Set(changes.filter((change) => !dropped.has(change.id) && change.cant === undefined && !left.has(record(change.work))).map((change) => change.id));
}

/** The board asks for a save's receipt this many times in a row after no answer, this far apart. */
export const RECEIPT_TRIES = 3;
export const RECEIPT_WAIT_MS = 2000;

// ---------------------------------------------------------------- a refusal in the planner's words

/** What the planner can do about a refusal: the bar's primary button in Apply's place. */
export type SaveAction = "retry" | "settings" | "reviewAgain" | "applyAgain" | "discard";

export type SaveRefusalKind =
  | "planUnreadable"
  | "noConnection"
  | "busy"
  | "runGone"
  | "chrona"
  | "notConnected"
  | "draft"
  | "noSetup"
  | "notPrepared"
  | "repair"
  | "noWrite"
  | "noAccess"
  | "noWriteRecord"
  | "expired"
  | "otherSave"
  | "changedSince"
  | "conflict"
  | "writeFailed"
  | "unreachable"
  | "byHand"
  | "tooMany"
  | "tooSlow"
  | "dataInvalid"
  | "other";

/** A refusal as the planner reads it: a first line and a reason line. Every refusal stops the read, the check or the save, so each is drawn as an error. */
export interface SaveRefusalSaid {
  readonly kind: SaveRefusalKind;
  /** The first line, with no full stop: what did not happen, or the refusal's own first line. */
  readonly title: string;
  /** The reason line: why, and what to do. */
  readonly sentence?: string;
  /** The server's own sentence, for a refusal the control has no words for. */
  readonly detail?: string;
  /** With a failed write: the server's message, which holds the platform's own. Shown under Details only, never in a sentence. */
  readonly platform?: string;
  /** The work record a failed write names: a retry can't save it. */
  readonly record?: string;
  readonly action?: SaveAction;
}

/**
 * A refusal of a plan's read, a check or a save in the planner's words. `at` says which was asked: it is the first
 * line of every refusal that has none of its own, and the meaning of some codes depends on it. `nameOf` names a work
 * record by its label on the board, where the board holds it.
 */
export function saySaveRefusal(
  refusal: RunRefusal,
  at: "plan" | "check" | "save",
  words: BoardWords,
  names: RunNames,
  nameOf: (record: string) => string | undefined,
  inText: (name: string) => string = (name) => name,
): SaveRefusalSaid {
  const { parameters } = refusal;
  // Prepare and the save are one Apply to the planner: either refusal says the changes weren't applied.
  const asked = at === "plan" ? words.sbProposalFailed : words.sbApplyFailed;
  const said = (kind: SaveRefusalKind, sentence: string, action?: SaveAction, title: string = asked): SaveRefusalSaid => ({ kind, sentence, title, ...(action ? { action } : {}) });
  const own = refusal.adapter && refusal.message.trim() ? refusal.message.trim() : undefined;
  // Asking again can answer a refusal that is not about the request, the setup or the size of the plan.
  const again = refusal.code !== "invalid_data" && refusal.code !== "unsupported_capability" && refusal.code !== "capacity_exceeded" && parameters.apiCode !== "dataset_invalid";
  // A refusal the control has no words for: what was asked, Try again where asking again can help, and the server's own sentence.
  const other = (kind: SaveRefusalKind = "other"): SaveRefusalSaid => ({ kind, title: asked, ...(again ? { action: "retry" as const, sentence: words.sbSaveTryMoment } : {}), ...(own === undefined ? {} : { detail: own }) });
  const runGone = (): SaveRefusalSaid => said("runGone", words.sbSaveRunAgain, "discard", words.sbSaveRunGone);
  if (!refusal.adapter) {
    return refusal.status === 0 ? said("noConnection", words.sbStateFailedConnection, "retry") : other();
  }
  // The plan came and can't be read (AdapterPlan, answer=unreadable): asking for it again answers the same, so no Try
  // again is offered. A new run makes a new plan: the proposal is discarded and Auto Schedule runs again.
  if (parameters.answer === "unreadable") {
    return { ...said("planUnreadable", words.sbSaveRunAgain, "discard"), ...(own === undefined ? {} : { detail: own }) };
  }
  // Chrona's own refusal, by Chrona's code.
  if (parameters.apiCode !== undefined) {
    switch (parameters.apiCode) {
      case "rate_limited":
      case "solver_timeout":
        return said("busy", words.sbSaveBusy, "retry");
      case "run_expired":
      case "not_found":
        return runGone();
      case "dataset_invalid":
        return said("dataInvalid", words.sbSaveDataInvalid, "settings");
      default:
        return other("chrona");
    }
  }
  switch (refusal.code) {
    case "prerequisite_missing":
      if (parameters.connection === "false") {
        return said("notConnected", words.sbRunNotConnected);
      }
      if (parameters.draft === "true") {
        return said("draft", words.sbStateDraft, "settings");
      }
      if (parameters.draft === "false") {
        return said("noSetup", words.sbStateNoSetup, "settings");
      }
      if (parameters.receipt === "false") {
        return said("notPrepared", words.sbSaveNotPrepared, "applyAgain");
      }
      return parameters.runId !== undefined ? runGone() : other();
    case "unsupported_capability":
      return parameters.mode !== undefined ? said("byHand", words.sbSaveByHand, "discard") : other();
    case "invalid_config":
      return said("repair", words.sbStateRepair, "settings");
    case "forbidden":
      if (parameters.tableName !== undefined) {
        if (parameters.access === "write") {
          // The work table is said in the plural, as the board's other sentences say it; another table by the name the server gave.
          const table = parameters.tableName.toLowerCase() === names.workItem.Table.toLowerCase() ? names.work.table : inText(parameters.tableName);
          return said("noWrite", words.sbSaveAskAdmin, undefined, fill(words.sbSaveNoWrite, { table }));
        }
        return said("noAccess", fill(words.sbStateNoAccessTable, { Table: parameters.tableName, table: inText(parameters.tableName) }));
      }
      if (parameters.record !== undefined) {
        return {
          ...said("noWriteRecord", words.sbSaveAskAdmin, undefined, sayRecord(words.sbSaveNoWriteRecord, words.sbSaveNoWriteOne, parameters.record, nameOf, names)),
          record: parameters.record,
          ...(own === undefined ? {} : { platform: own }),
        };
      }
      return other();
    case "expired":
      return said("expired", words.sbSaveExpired, "applyAgain");
    case "schedule_conflict":
      // A save names the records that changed; a refusal with none is another save that holds the same resource.
      return at === "save" && parameters.records !== undefined ? said("changedSince", words.sbSaveChangedSince, "reviewAgain") : said("otherSave", words.sbSaveOtherSave, "retry");
    case "operation_conflict":
      return said("conflict", words.sbSaveConflict, "applyAgain");
    case "capacity_exceeded":
      // What a check refuses for its size: more work items than one check holds, or a read that ran out of time.
      // A run of fewer days answers both, and no run starts while a plan is in review: the proposal is discarded first.
      if (at !== "save" && parameters.visits !== undefined && parameters.most !== undefined) {
        return said("tooMany", words.sbSaveTooMany, "discard");
      }
      // The check's own size refusal: the prepared change does not fit its receipt, packed as it is stored (`rows` alone;
      // AdapterPrepare.cs). The same meaning and the same way forward as too many work items, so the same words.
      if (at !== "save" && parameters.rows !== undefined && parameters.calls === undefined && parameters.seconds === undefined && parameters.resourcesRead === undefined) {
        return said("tooMany", words.sbSaveTooMany, "discard");
      }
      return at !== "save" && parameters.resourcesRead !== undefined ? said("tooSlow", words.sbSaveTooSlow, "discard") : other();
    case "service_unavailable":
      if (parameters.step === "write" && parameters.record !== undefined) {
        return {
          kind: "writeFailed",
          record: parameters.record,
          title: sayRecord(words.sbSaveWriteFailed, words.sbSaveWriteFailedOne, parameters.record, nameOf, names),
          ...(own === undefined ? {} : { platform: own }),
        };
      }
      return parameters.step !== undefined && parameters.step !== "write" && parameters.seconds !== undefined ? said("unreachable", words.sbSaveUnreachable, "retry") : other();
    default:
      return other();
  }
}

/** A line about one work record: with its label where the board holds it, else with the table's own name for one record. */
function sayRecord(named: string, unnamed: string, record: string, nameOf: (record: string) => string | undefined, names: RunNames): string {
  const name = nameOf(record);
  return name === undefined ? fill(unnamed, { Record: names.workItem.Table, record: names.workItem.table }) : fill(named, { name });
}

/**
 * Whether a save's refusal says the change set is too large for one transaction, so it is saved in parts by itself:
 * `calls` is how many the server said it takes, absent when the write time ran out and it named none.
 */
export function partsOffered(refusal: RunRefusal): { readonly calls?: number } | undefined {
  if (!refusal.adapter || refusal.code !== "capacity_exceeded" || refusal.parameters.rows === undefined) {
    return undefined;
  }
  const calls = Number(refusal.parameters.calls);
  if (refusal.parameters.calls !== undefined) {
    return Number.isInteger(calls) && calls >= 2 ? { calls } : undefined;
  }
  return refusal.parameters.seconds !== undefined ? {} : undefined;
}

/** How far a save in parts came when a part failed: the rows written, and the planner's changes saved and not saved yet. */
export interface PartFailed {
  readonly written: number;
  readonly changes: number;
  readonly changesRemaining: number;
}

/**
 * How far a save in parts came when a part failed, as the refusal says it: `written` and `remaining` (rows),
 * `changesWritten` and `changesRemaining` (the planner's changes among them). Undefined for a refusal that names no
 * `written`. "unreadable" for one that names it and not the rest as whole numbers that fit: the board then can't say
 * how many changes are saved, and no row count stands in for them (AGENTS.md 0.1).
 */
export function partFailed(refusal: RunRefusal): PartFailed | "unreadable" | undefined {
  if (!refusal.adapter || refusal.parameters.written === undefined) {
    return undefined;
  }
  const whole = (name: string): number | undefined => {
    const text = refusal.parameters[name];
    const value = Number(text);
    return text !== undefined && text.trim() !== "" && Number.isInteger(value) && value >= 0 ? value : undefined;
  };
  const written = whole("written");
  const remaining = whole("remaining");
  const changes = whole("changesWritten");
  const changesRemaining = whole("changesRemaining");
  return written === undefined || remaining === undefined || remaining < 1 || changes === undefined || changes > written || changesRemaining === undefined || changesRemaining > remaining
    ? "unreadable"
    : { changes, changesRemaining, written };
}

// ---------------------------------------------------------------- the check's lists

/** How many names a line of a list shows before "+n more". */
export const NAMES_SHOWN = 3;

/** A reason a record changed since the review, in the planner's words; a reason the control has no words for is said as changed. */
export function sayChangedReason(reason: string, words: BoardWords): string {
  switch (reason) {
    case "not_read":
      return words.sbChangedNotRead;
    case "pinned":
      return words.sbChangedPinned;
    case "resource_not_ready":
      return words.sbChangedResource;
    case "time_changed":
      return words.sbChangedTime;
    default:
      return words.sbChangedOther;
  }
}

/** The work with no resource once a save is done, by cause. */
export interface UnassignedParts {
  /** The plan had no place for it. */
  readonly noPlace: number;
  /** The save takes it off its resource. */
  readonly takenOff: number;
  /** Its placement is a change the planner dropped: it stays as it is. */
  readonly dropped: number;
  /** Its placement is a change the board leaves out of the save: it stays as it is. */
  readonly cant: number;
}

/**
 * A count of work with no resource once a save is done (`total`: the check's, or the board's own before a check),
 * split by cause; the parts add up to it. Taken off is the check's own count, or the board's; dropped and left out are
 * the board's, of the changes it sends as dropped; the rest had no place in the plan.
 */
export function unassignedParts(total: number, takenOff: number, counts: Pick<ProposalCounts, "cantUnassigned" | "droppedUnassigned">): UnassignedParts {
  const off = Math.min(takenOff, total);
  const cant = Math.min(counts.cantUnassigned, total - off);
  const dropped = Math.min(counts.droppedUnassigned, total - off - cant);
  return { cant, dropped, noPlace: total - off - cant - dropped, takenOff: off };
}

/** The causes as one line, each with its number and only when above zero: "4 had no place in the plan · 1 with the assignment removed". */
export function sayUnassignedParts(parts: UnassignedParts, words: BoardWords, format: (value: number) => string = String): string {
  return (
    [
      [parts.noPlace, words.sbSaveUnassignedNoPlace],
      [parts.takenOff, words.sbSaveUnassignedTakenOff],
      [parts.dropped, words.sbSaveUnassignedDropped],
      [parts.cant, words.sbSaveUnassignedCant],
    ] as const
  )
    .filter(([count]) => count > 0)
    .map(([count, template]) => fill(template, { count: format(count) }))
    .join(" · ");
}

/** A count with its noun: "1 work order", "12 work orders", in the table's own words. */
export function sayCount(count: number, one: string, many: string, single: NameWords, plural: NameWords, format: (value: number) => string = String): string {
  return count === 1 ? fill(one, { Record: single.Table, record: single.table }) : fill(many, { ...plural, count: format(count) });
}

// ---------------------------------------------------------------- the bar, as it reads

/** What the bar's primary button does in Apply's place, for a result that has a next step. */
export type ApplyNext = "applyRest" | "dropAndApplyRest" | "reviewAgain" | "applyAgain" | "saveAgain" | "checkResult" | "settings" | "discard";

/** What the proposal bar shows of an Apply in flight or of its result (every stage but a whole save, which closes the bar). */
export interface ApplySaid {
  /** For the bar's data attribute and the tests: the stage, or the refusal's kind. */
  readonly kind: string;
  /** A call is in flight: a spinner, the progress and Apply off. */
  readonly busy: boolean;
  /**
   * A result's intent: `error` when the result stops the save (nothing was saved, or a part failed), `warning` only
   * for information. Absent while busy.
   */
  readonly intent?: "error" | "warning";
  /** The first line: "Applying… 120 of 758" (the planner's changes saved, of those the save holds), or what did not happen. No full stop. */
  readonly title: string;
  /** The lines under it: why, what to do, which work items. */
  readonly lines: readonly string[];
  /** With a failed write: the server's message with the platform's own, under a closed Details only. */
  readonly platform?: string;
  /** While busy: the share of the save's rows saved, 0 to 1, never shown as a number; absent while nothing can be counted yet (the bar runs without a value). */
  readonly progress?: number;
  /** The primary button in Apply's place; absent: Apply stands, on unless busy. */
  readonly next?: { readonly does: ApplyNext; readonly label: string };
}

/** The words of the bar's own buttons that are no board words: the board package's Try again and Scheduler settings. */
export interface ApplyLabels {
  readonly tryAgain: string;
  readonly settings: string;
}

/**
 * The bar's words for a stage of an Apply. `isChange` says whether a work record is a change of the proposal: a part
 * that failed on such a record offers "Drop {name} and apply the rest", and only such records are named as not
 * applied (the save's other rows are work written for its travel alone). Every number said is of the planner's
 * changes, as the server counted them. Every result that saved nothing, and a save that stopped part way, is an
 * error; a warning is only information (none of today's results is).
 */
export function sayApply(
  view: SaveStage,
  words: BoardWords,
  names: RunNames,
  nameOf: (record: string) => string | undefined,
  inText: (name: string) => string,
  format: (value: number) => string,
  labels: ApplyLabels,
  isChange: (record: string) => boolean,
): ApplySaid {
  const nextOf = (action: SaveAction | undefined, retry: ApplyNext): ApplySaid["next"] => {
    switch (action) {
      case "retry":
        return { does: retry, label: labels.tryAgain };
      case "settings":
        return { does: "settings", label: labels.settings };
      case "applyAgain":
        return { does: "applyAgain", label: words.sbApplyAgain };
      case "reviewAgain":
        return { does: "reviewAgain", label: words.sbSaveReviewAgain };
      case "discard":
        return { does: "discard", label: words.sbProposalDiscard };
      default:
        return undefined;
    }
  };
  const lines = (said: SaveRefusalSaid): string[] => [said.sentence, said.detail].filter((line): line is string => line !== undefined && line.trim() !== "");
  switch (view.stage) {
    case "preparing":
      return { busy: true, kind: "preparing", lines: [], title: words.sbApplying };
    case "saving": {
      const rows = view.prepared.counts.toWrite;
      // One count over every part: the planner's changes saved, of those the save holds. A call is all or nothing:
      // nothing counts as saved until it answers, so the bar runs without a value until the first part is saved. The
      // bar's share is of the rows, which is how far the save is; the rows are never said as a number.
      return {
        busy: true,
        kind: "saving",
        lines: [],
        title: fill(words.sbApplyingOf, { done: format(view.changes), total: format(view.prepared.counts.changes) }),
        ...(view.written > 0 && rows > 0 ? { progress: view.written / rows } : {}),
      };
    }
    case "asking":
      return { busy: true, kind: "asking", lines: [], title: words.sbApplyAsking };
    case "changed": {
      const shown = view.changed.first.slice(0, NAMES_SHOWN);
      const more = view.changed.count - shown.length;
      return {
        busy: false,
        intent: "error",
        kind: "changed",
        lines: [
          ...shown.map((one) => fill(words.sbSaveNameReason, { name: nameOf(one.id) ?? names.workItem.Table, reason: sayChangedReason(one.reason, words) })),
          ...(more > 0 ? [fill(words.sbMarkMore, { count: format(more) })] : []),
        ],
        next: { does: "reviewAgain", label: words.sbSaveReviewAgain },
        title: sayCount(view.changed.count, words.sbSaveChangedOne, words.sbSaveChangedMany, names.workItem, names.work, format),
      };
    }
    case "refused": {
      // Prepare saved nothing: asking again runs the whole Apply again.
      const said = saySaveRefusal(view.refusal, "check", words, names, nameOf, inText);
      const next = nextOf(said.action, "applyAgain");
      return { busy: false, intent: "error", kind: said.kind, lines: lines(said), title: said.title, ...(next ? { next } : {}) };
    }
    case "failed": {
      // The save wrote nothing: Try again sends the same prepared change again; Apply again prepares it anew.
      const said = saySaveRefusal(view.refusal, "save", words, names, nameOf, inText);
      const next = nextOf(said.action, "saveAgain");
      return { busy: false, intent: "error", kind: said.kind, lines: lines(said), title: said.title, ...(said.platform ? { platform: said.platform } : {}), ...(next ? { next } : {}) };
    }
    case "notWritten":
      return { busy: false, intent: "error", kind: "notWritten", lines: [words.sbSaveNotWritten], next: { does: "saveAgain", label: words.sbApplyAgain }, title: words.sbApplyFailed };
    case "unknown":
      return { busy: false, intent: "error", kind: "unknown", lines: [words.sbSaveUnknown], next: { does: "checkResult", label: words.sbSaveCheckResult }, title: words.sbApplyUnknownTitle };
    case "partly": {
      const said = view.cause ? saySaveRefusal(view.cause, "save", words, names, nameOf, inText) : undefined;
      // The receipt lists every row not saved; the planner's changes among them are named, and counted as the server counted them.
      const notSaved = (view.notSaved ?? [])
        .filter(isChange)
        .map((id) => nameOf(id))
        .filter((name): name is string => name !== undefined);
      const shown = notSaved.slice(0, NAMES_SHOWN);
      const more = Math.max(0, view.changesRemaining - shown.length);
      // A part failed on a record a retry can't save: Apply the rest is not offered, as it would stop on the same record.
      const refused = said?.record;
      const refusedName = refused === undefined ? undefined : nameOf(refused);
      const next: ApplySaid["next"] =
        said?.action === "reviewAgain"
          ? { does: "reviewAgain", label: words.sbSaveReviewAgain }
          : refused !== undefined
            ? isChange(refused)
              ? { does: "dropAndApplyRest", label: refusedName === undefined ? words.sbApplyDropIt : fill(words.sbApplyDropOne, { name: refusedName }) }
              : undefined
            : view.continuation !== undefined
              ? { does: "applyRest", label: words.sbApplyRest }
              : { does: "checkResult", label: words.sbSaveCheckResult };
      return {
        busy: false,
        intent: "error",
        kind: "partly",
        lines: [
          fill(words.sbAppliedOf, { done: format(view.changes), total: format(view.changes + view.changesRemaining) }),
          // The cause: its own first line where it has one (a failed write names the work item), never "weren't applied" under "Applied in part".
          ...(said ? [...(said.title === words.sbApplyFailed ? [] : [said.title]), ...lines(said)] : []),
          ...(shown.length > 0 ? [fill(words.sbApplyNotApplied, { names: more > 0 ? `${shown.join(", ")} ${fill(words.sbMarkMore, { count: format(more) })}` : shown.join(", ") })] : []),
        ],
        title: words.sbAppliedPart,
        ...(said?.platform ? { platform: said.platform } : {}),
        ...(next ? { next } : {}),
      };
    }
    default:
      return view satisfies never;
  }
}

/**
 * The board's confirmation of a whole save: "17 changes applied · 7 work orders still unassigned", the second part only
 * when some are. `count` is the server's count of the planner's changes it saved (`changes`), never of the rows written.
 */
export function sayApplied(count: number, unassigned: number, words: BoardWords, names: RunNames, format: (value: number) => string = String): string {
  const applied = count === 1 ? words.sbAppliedOne : fill(words.sbAppliedMany, { count: format(count) });
  return unassigned > 0 ? `${applied} · ${sayCount(unassigned, words.sbAppliedUnassignedOne, words.sbAppliedUnassignedMany, names.workItem, names.work, format)}` : applied;
}
