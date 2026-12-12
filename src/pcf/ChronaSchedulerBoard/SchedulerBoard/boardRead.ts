import type { ActionAnswer, ActionRequest } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { type Allowances, isAllowance } from "./boardCommute";
import { detailsOf, DetailsUnread, type MapPoint, pointOf, resourceListsOf, type WorkDetails } from "./boardDetails";
import { type PlacementResource, type PlacementRules, PlacementUnread, resourceDetailsOf, rulesOf } from "./boardPlacement";
import { isTravelMultiplier } from "./boardTravelDocument";

/*
 * The board's read: chr_AdapterRead, the one source of the board's rows and bars (design.md section 10, The board's
 * read). One part and one page for each call; the parts of a load start together and each follows its continuation
 * to the last page. Every answer carries the active setup's revision: a read whose answers do not agree on it, or
 * that is refused as stale, starts again once and then fails visibly. An answer that arrives after the board moved on
 * is dropped. Nothing is retried beyond that, nothing is answered in part, and no rule of the server is copied here.
 * Each work item carries `details`, what the setup reads of it beyond its bar (boardDetails.ts): a page whose details
 * are not their shape is an answer that cannot be read, never a work item with none.
 * Every answer also carries the scheduler's time zone, the two tables' own names and the scheduler's board settings
 * (Scheduler settings, Board), so the board reads no row and no definition of its own: a load is the three parts and
 * no other call.
 * The board saves manual changes, so every part is asked with `saves`: each resource then carries what a drop is
 * checked against (`details`), each work item its row's version and what is unread of it, and the board settings the
 * scheduler's four rules. A whole read also asks the resources' first page for the scheduler's latest run
 * (`latestRun`), so a run in flight is picked up with no request of its own.
 *
 * The dates are asked as local dates of the scheduler, never as instants: the server turns them into instants on the
 * scheduler's clock and holds the overlap rule, so every read is exact and the board needs no time zone to ask. A
 * board that does not know the scheduler's today yet sends its own moment and the dates it would show for each date
 * that moment could be (`datesByToday`); the server takes the entry of the date the moment is on the scheduler's clock,
 * and the answer says which dates it answered.
 *
 * The types mirror AdapterReadRequest and AdapterReadResult of packages/chrona-contracts (src/adapter.ts), which the
 * free scheduler's public source does not carry; unit/boardRead.spec.ts holds them to that package's case files.
 * No React and no PCF types: tested as it is.
 */

export const READ_ACTION = "chr_AdapterRead";

export type PlanningMode = "none" | "fixedDate" | "dateRange";
export type ReadPart = "resources" | "work" | "unscheduled";
/** The parts in the order a refusal is reported in. */
export const ALL_PARTS: readonly ReadPart[] = ["resources", "work", "unscheduled"];

/** Local dates of the scheduler, each `YYYY-MM-DD`: from the first moment of `first`, before the first moment of `endBefore`. */
export interface ReadDates {
  readonly first: string;
  readonly endBefore: string;
}

/** The dates the board shows when the scheduler's today is `today`. */
export interface ReadDatesOnDay extends ReadDates {
  readonly today: string;
}

/** The board's own moment (`at`, an instant in UTC to the second) and the dates it shows for each date that moment could be. */
export interface ReadDatesByToday {
  readonly at: string;
  readonly days: readonly ReadDatesOnDay[];
}

/** What a read asks for: dates the board knows, or the dates for each date that could be the scheduler's today. */
export type AskedDates = { readonly dates: ReadDates } | { readonly datesByToday: ReadDatesByToday };

/** An instant as the read takes it: UTC, to the second. */
export function instantText(instant: Date): string {
  return `${instant.toISOString().slice(0, 19)}Z`;
}

/** What a saving board asks beside the rows: `saves` with every part, `latestRun` with the resources' first page of a whole read. */
export interface ReadAsks {
  readonly saves?: true;
  readonly latestRun?: true;
}

export type ReadRequest = ReadAsks &
  (
    | { readonly part: "resources" | "work"; readonly dates: ReadDates; readonly continuation?: string }
    | { readonly part: "resources" | "work"; readonly datesByToday: ReadDatesByToday; readonly continuation?: undefined }
    | { readonly part: "unscheduled"; readonly continuation?: string }
  );

export const sameDates = (one: ReadDates, other: ReadDates): boolean => one.first === other.first && one.endBefore === other.endBefore;

/**
 * How the scheduler's board draws, the same for every planner: columns of the scheduler's row that Scheduler settings
 * writes, as every answer carries them (BoardSettings of packages/chrona-contracts). Times of day are minutes from
 * midnight; the working end can lie on the next day (above 1440).
 */
export interface BoardSettings {
  readonly layout: "timeline" | "roster" | "topDown";
  readonly colorBy: "none" | "work" | "resource";
  readonly workingStart: number;
  readonly workingEnd: number;
  readonly showWeekends: boolean;
  readonly slotMinutes: number;
  /**
   * The Time format as the row holds it (chr_timeformat), absent when empty: the board resolves it with the user's
   * Power Apps pattern (boardStates boardHourOf), and a code it does not know is the 24-hour clock.
   */
  readonly timeFormat?: number;
  /** With `saves`: the scheduler's four rules, which a drop is checked against. Absent when the answer carries none. */
  readonly rules?: PlacementRules;
}

/** The scheduler's Travel doesn't fit rule, as the read answers it beside `travel` (S17c). */
export type TravelDoesNotFit = "warn" | "block";

const LAYOUTS: readonly string[] = ["timeline", "roster", "topDown"];
const COLOR_BYS: readonly string[] = ["none", "work", "resource"];
/** The time scales the board package draws. */
const SLOTS: readonly number[] = [5, 6, 10, 15, 30, 60];

/** The answer's board settings; undefined when it carries none the board can read. Nothing is filled in. */
export function boardSettingsOf(value: unknown): BoardSettings | undefined {
  const board = value as Partial<Record<keyof BoardSettings, unknown>> | null | undefined;
  const minutes = (one: unknown): one is number => typeof one === "number" && Number.isInteger(one) && one >= 0;
  if (
    !board ||
    typeof board.layout !== "string" ||
    !LAYOUTS.includes(board.layout) ||
    typeof board.colorBy !== "string" ||
    !COLOR_BYS.includes(board.colorBy) ||
    !minutes(board.workingStart) ||
    !minutes(board.workingEnd) ||
    board.workingEnd <= board.workingStart ||
    board.workingEnd - board.workingStart > 1440 ||
    typeof board.showWeekends !== "boolean" ||
    typeof board.slotMinutes !== "number" ||
    !SLOTS.includes(board.slotMinutes) ||
    (board.timeFormat !== undefined && !(typeof board.timeFormat === "number" && Number.isInteger(board.timeFormat)))
  ) {
    return undefined;
  }
  // The four rules, where the answer carries them: rules that are not their shape are not read as no rules.
  const given = (board as { rules?: unknown }).rules;
  const rules = given === undefined ? undefined : rulesOf(given);
  if (given !== undefined && !rules) {
    return undefined;
  }
  return {
    colorBy: board.colorBy as BoardSettings["colorBy"],
    layout: board.layout as BoardSettings["layout"],
    ...(rules ? { rules } : {}),
    showWeekends: board.showWeekends,
    slotMinutes: board.slotMinutes,
    ...(board.timeFormat !== undefined ? { timeFormat: board.timeFormat } : {}),
    workingEnd: board.workingEnd,
    workingStart: board.workingStart,
  };
}

export const sameSettings = (one: BoardSettings, other: BoardSettings): boolean =>
  one.layout === other.layout &&
  one.colorBy === other.colorBy &&
  one.workingStart === other.workingStart &&
  one.workingEnd === other.workingEnd &&
  one.showWeekends === other.showWeekends &&
  one.slotMinutes === other.slotMinutes &&
  one.timeFormat === other.timeFormat &&
  one.rules?.skillMismatch === other.rules?.skillMismatch &&
  one.rules?.workingHours === other.rules?.workingHours &&
  one.rules?.availability === other.rules?.availability &&
  one.rules?.overtimeMinutes === other.rules?.overtimeMinutes;

/** Why a record is not ready, as the server words it; the marks (S12.3) read it. */
export interface ReadCause {
  readonly code: string;
  readonly sentence?: string;
  readonly field?: string;
  readonly parameters?: readonly { readonly name: string; readonly value: string }[];
  /** True for a cause that leaves the record ready (a colour that is no hex colour): it is said, and it is no mark. */
  readonly warning?: boolean;
  readonly [key: string]: unknown;
}

export interface ReadResource {
  readonly id: string;
  readonly name?: string;
  readonly group?: string;
  readonly subgroup?: string;
  /** The record's colour, "#rrggbb" in lower case; absent when the setup reads none, the record has none, or its value is no hex colour (a warning among its causes says so). */
  readonly color?: string;
  readonly status: "ready" | "notReady";
  /** What stops the record, and its warnings (`warning: true`): a record whose causes are all warnings is ready. */
  readonly causes: readonly ReadCause[];
  /**
   * With `saves`: what a drop on the resource is checked against (boardPlacement.ts). Absent when the record's own
   * time zone can't be read (its causes say why): no placement on it can be checked, so none is offered.
   */
  readonly details?: PlacementResource;
  /**
   * With travel on: where the resource starts its day, and where it ends it when the setup has end columns of its own
   * (absent: the day ends where it starts). Read strictly; absent with travel off (brief S17, part S17.2).
   */
  readonly startLocation?: MapPoint;
  readonly endLocation?: MapPoint;
}

/** What the setup reads of a work item for a check and could not for a record. */
export const WORK_UNREAD = ["requiredSkills", "territory", "excluded"] as const;
export type WorkUnread = (typeof WORK_UNREAD)[number];

export interface ReadWork {
  readonly id: string;
  readonly label?: string;
  /** As `ReadResource.color`. */
  readonly color?: string;
  readonly start?: string;
  readonly end?: string;
  readonly resource?: string;
  readonly resourceLeftOut?: true;
  readonly pinned?: boolean;
  readonly status: "ready" | "notReady";
  readonly causes: readonly ReadCause[];
  readonly durationMinutes?: number;
  readonly windowStart?: string;
  readonly windowEnd?: string;
  /** With `saves`: the row's version as the read found it, in digits. A manual change sends it back. */
  readonly version?: string;
  /** With `saves`: what the setup reads of the work item for a check and could not for this record. A drop of it is not offered. */
  readonly unread?: readonly WorkUnread[];
  /**
   * The board's own mark, never the answer's: this work item's details are read (`withDetails`), or its mode reads none
   * (Manual, whose lines are whole). Absent = `details`, `travel` and the causes' sentences are not read yet: nothing
   * is shown or checked from their absence.
   */
  readonly detailed?: true;
  /** From the details' read (`workDetails`): what the active setup reads of the work item beyond this line, read strictly (boardDetails.ts); absent when the setup reads none of it, and until the details are read. */
  readonly details?: WorkDetails;
  /** From the details' read, with the travel field mapped: the saved travel document as the column holds it; absent when the column is empty or unreadable, and until the details are read. */
  readonly travel?: string;
  /** From the details' read: the column holds a document of a wrong shape (the plug-in logged why): drawn as "Saved travel can't be read", never a trip. */
  readonly travelUnreadable?: true;
}

/** What `workDetails` answers of one work item: its details, its saved travel and its causes in full. */
export interface ReadDetails {
  readonly id: string;
  readonly details?: WorkDetails;
  readonly travel?: string;
  readonly travelUnreadable?: true;
  readonly causes: readonly ReadCause[];
}

/** The details the board asks for: the work of these resources (the rows in view), these work items, or every work item of the dates. */
export type DetailsAsk = { readonly resources: readonly string[] } | { readonly ids: readonly string[] } | { readonly all: true };

/** The most ids one `workDetails` request names (AdapterRead.MostIds): a longer list goes in more requests. */
export const DETAIL_IDS = 500;

/** The longest a read of details waits for its answer: past it the rows say the details could not be read (agent design, not ruled). */
export const DETAILS_TIMEOUT_MS = 30_000;

/**
 * The request of one call: the part, the dates the board shows (not for `unscheduled`, which takes none) and the page.
 * A next page is always asked by `dates`: the ones the first page said it answered.
 */
export function readRequest(part: ReadPart, asked: AskedDates, continuation?: string, asks: ReadAsks = {}): ReadRequest {
  const page = continuation === undefined ? {} : { continuation };
  // `latestRun` is the resources' alone, and its first page's: the server refuses it with another part.
  const more: ReadAsks = { ...(asks.saves ? { saves: true as const } : {}), ...(asks.latestRun && part === "resources" && continuation === undefined ? { latestRun: true as const } : {}) };
  if (part === "unscheduled") {
    return { part, ...page, ...more };
  }
  if ("datesByToday" in asked) {
    if (continuation !== undefined) {
      throw new Error("A next page is asked by the dates the first page answered.");
    }
    return { datesByToday: { at: asked.datesByToday.at, days: asked.datesByToday.days.map((one) => ({ endBefore: one.endBefore, first: one.first, today: one.today })) }, part, ...more };
  }
  return { dates: { endBefore: asked.dates.endBefore, first: asked.dates.first }, part, ...page, ...more };
}

export type ActionCall = (request: ActionRequest) => Promise<ActionAnswer>;

/** A read that was refused or failed: the fault's code (or why there was no answer), its sentence and its values. */
export interface Refusal {
  /**
   * The adapter fault's code (`prerequisite_missing`, `invalid_config`, `forbidden`, `stale_revision`, ...); for an
   * answer that is no adapter fault the caller's own code (the HTTP status, `network`, `no_client_url`); `bad_answer`
   * for an answer that cannot be read.
   */
  readonly code: string;
  /** True when the server's adapter worded the refusal: `message` is then its own sentence. */
  readonly adapter: boolean;
  readonly message: string;
  readonly parameters: Readonly<Record<string, string>>;
  readonly part: ReadPart;
  readonly status: number;
  /**
   * Every part the read was refused for, this one included: the state names what failed from it (the resources, the
   * work, or with both the scheduler's setup and records). Absent on a single call's own refusal.
   */
  readonly parts?: readonly ReadPart[];
  /** The two tables' own names, when another part of the same read answered them. */
  readonly names?: TableNames;
}

/**
 * The two tables' names in the user's language, as an answer carries them: the plural names, and the names for one
 * record ("Technician", "Work order"). Absent for a table that has none.
 */
export interface TableNames {
  readonly resources?: string;
  readonly work?: string;
  readonly resource?: string;
  readonly workItem?: string;
}

function refusalOf(answer: ActionAnswer, part: ReadPart): Refusal {
  const raw = answer.error?.message ?? "";
  try {
    const fault = JSON.parse(raw) as { code?: unknown; message?: unknown; parameters?: unknown } | null;
    if (fault && typeof fault.code === "string" && typeof fault.message === "string") {
      const parameters: Record<string, string> = {};
      if (Array.isArray(fault.parameters)) {
        for (const one of fault.parameters as { name?: unknown; value?: unknown }[]) {
          if (typeof one?.name === "string" && typeof one.value === "string") {
            parameters[one.name] = one.value;
          }
        }
      }
      return { adapter: true, code: fault.code, message: fault.message, parameters, part, status: answer.status };
    }
  } catch {
    // Not the adapter's fault JSON: Dataverse's own message, or none.
  }
  return { adapter: false, code: answer.error?.code ?? String(answer.status), message: raw, parameters: {}, part, status: answer.status };
}

const unreadable = (part: ReadPart, why: string): Refusal => ({ adapter: false, code: "bad_answer", message: why, parameters: {}, part, status: 200 });

interface Page {
  readonly revision: string;
  readonly mode: PlanningMode;
  readonly resourceTable: string;
  readonly workTable: string;
  readonly timeZone: string;
  readonly names: TableNames;
  /** The tables whose Colour field the setup sets, as the answer names them; empty when it names none. */
  readonly colorFields: readonly string[];
  /** With `saves`: whether the active setup maps a Pinned column a save can write, as every answer says it. */
  readonly pins: boolean;
  /** Whether the active setup plans travel between locations, as every answer says it; false when the answer says none. */
  readonly travel: boolean;
  /** With travel: the scheduler's Travel doesn't fit rule. */
  readonly travelDoesNotFit?: TravelDoesNotFit;
  /** With travel: the setup's travel time adjustment's multiplier. */
  readonly travelMultiplier?: number;
  /** With travel: the setup's commute allowances, 0 where absent (the trip inside the working day). */
  readonly commute?: Allowances;
  /** The scheduler's board settings. */
  readonly board: BoardSettings;
  /** Whether the user can change the scheduler's settings, as every answer says it. */
  readonly canChangeSettings: boolean;
  /** The dates answered; absent for `unscheduled`, which has none. */
  readonly dates?: ReadDates;
  readonly records: readonly unknown[];
  readonly continuation?: string;
  /** With `saves`, a page of resources: whether a finished territory card of the setup means Works in. */
  readonly worksInUsed?: boolean;
  /** With `latestRun`, the resources' first page: the scheduler's latest run as Dataverse holds it; `run` is absent when it holds none. */
  readonly latestRun?: { readonly run?: LatestRun };
}

/** A run as Dataverse holds it (ReadRun of packages/chrona-contracts): whether it still solves is Chrona's to answer. */
export interface LatestRun {
  readonly runId: string;
  readonly state: "started" | "checked" | "partlySaved" | "saved";
}

const RUN_STATES: readonly string[] = ["started", "checked", "partlySaved", "saved"];

/** The answer's `latestRun`; "unread" when it is not its shape. */
function latestRunOf(value: unknown): { readonly run?: LatestRun } | "unread" {
  const latest = value as { run?: { runId?: unknown; state?: unknown } } | null;
  if (!latest || typeof latest !== "object") {
    return "unread";
  }
  if (latest.run === undefined) {
    return {};
  }
  const run = latest.run;
  if (!run || typeof run.runId !== "string" || run.runId.trim() === "" || typeof run.state !== "string" || !RUN_STATES.includes(run.state)) {
    return "unread";
  }
  return { run: { runId: run.runId, state: run.state as LatestRun["state"] } };
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The answer's own `dates`; undefined when it carries none that can be read. */
function datesOf(value: unknown): ReadDates | undefined {
  const dates = value as { first?: unknown; endBefore?: unknown } | null | undefined;
  return dates && typeof dates.first === "string" && DATE.test(dates.first) && typeof dates.endBefore === "string" && DATE.test(dates.endBefore)
    ? { endBefore: dates.endBefore, first: dates.first }
    : undefined;
}

/** A table's name as the answer carries it; absent when the table has none in the user's language. */
const nameOf = (value: unknown): string | undefined => (typeof value === "string" && value.trim() !== "" ? value : undefined);

const MODES: readonly string[] = ["none", "fixedDate", "dateRange"];

/** One page as the action answered it; a refusal when it is not the answer of the part asked. Nothing is filled in. */
function pageOf(answer: ActionAnswer, part: ReadPart, byWindow = false): Page | Refusal {
  const json = answer.outputs.ResultJson;
  if (typeof json !== "string") {
    return unreadable(part, "The read answered no ResultJson.");
  }
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(json) as Record<string, unknown> | null;
  } catch {
    return unreadable(part, "The read's ResultJson is not JSON.");
  }
  const records = body?.[part];
  if (
    !body ||
    typeof body.revision !== "string" ||
    typeof body.mode !== "string" ||
    !MODES.includes(body.mode) ||
    typeof body.resourceTable !== "string" ||
    typeof body.workTable !== "string" ||
    // The scheduler's time zone comes with every answer; an answer without one is not read, and no zone stands in.
    typeof body.timeZone !== "string" ||
    body.timeZone.trim() === "" ||
    !Array.isArray(records) ||
    records.some((one) => typeof (one as { id?: unknown } | null)?.id !== "string") ||
    (body.continuation !== undefined && typeof body.continuation !== "string") ||
    (body.resourceTableName !== undefined && typeof body.resourceTableName !== "string") ||
    (body.workTableName !== undefined && typeof body.workTableName !== "string") ||
    (body.resourceRecordName !== undefined && typeof body.resourceRecordName !== "string") ||
    (body.workRecordName !== undefined && typeof body.workRecordName !== "string") ||
    // Which Colour fields the setup sets: a list of table names, or absent. Any other shape is not read as "none".
    (body.colorFields !== undefined && (!Array.isArray(body.colorFields) || body.colorFields.some((one) => one !== "resource" && one !== "work"))) ||
    // Whether the setup plans travel: true or false, or absent (travel off). Any other value is not read as off.
    (body.travel !== undefined && typeof body.travel !== "boolean") ||
    // Whether a save can pin: true, or absent (the setup maps no Pinned column a save writes). Any other value is not read as "no".
    (body.pins !== undefined && body.pins !== true) ||
    // With travel: the scheduler's Travel doesn't fit rule, warn or block, always (S17c: a travel scheduler whose row
    // lacks it is refused by the read). Without travel it is absent. Any other value or place is not read.
    (body.travel === true ? body.travelDoesNotFit !== "warn" && body.travelDoesNotFit !== "block" : body.travelDoesNotFit !== undefined) ||
    // With travel: the setup's travel time adjustment, always (a setup that plans travel and holds none needs repair,
    // and the read is refused). Its multiplier is a number a setup can hold. Without travel it is absent. No value is
    // taken in its place: 1 would draw road times as the plan's.
    (body.travel === true
      ? !isTravelMultiplier((body.travelTimeAdjustment as { multiplier?: unknown } | null | undefined)?.multiplier)
      : body.travelTimeAdjustment !== undefined) ||
    // With travel: the setup's commute allowances, each absent at 0 or whole minutes from 1 to 240 (boardCommute.ts).
    // Without travel both are absent. Any other value is not read as no allowance.
    (body.travel === true
      ? !isAllowance(body.commuteStartMinutes) || !isAllowance(body.commuteEndMinutes)
      : body.commuteStartMinutes !== undefined || body.commuteEndMinutes !== undefined) ||
    // Whether the user can change Scheduler settings comes with every answer: an answer without it is not read as yes or no.
    typeof body.canChangeSettings !== "boolean"
  ) {
    return unreadable(part, `The read's answer is not a page of ${part}.`);
  }
  // The scheduler's board settings come with every answer; an answer without them, or with one the board cannot draw,
  // is not read, and no setting is given a value here.
  const board = boardSettingsOf(body.board);
  if (!board) {
    return unreadable(part, "The read's answer carries no board settings the board can read.");
  }
  // What the setup reads of each work item, read strictly: details that are not their shape fail the read, and are
  // never shown as a work item with no skills, no territory or no location.
  let read = records as unknown[];
  if (part !== "resources") {
    // A line carries no details and no saved travel: they come with the details' read (`workDetails`). A line that
    // holds one is another shape, and is not read. Manual reads none of them, so its lines are whole from the start.
    if (read.some((one) => "details" in (one as object) || "travel" in (one as object) || "travelUnreadable" in (one as object) || "detailed" in (one as object))) {
      return unreadable(part, "A work item's line carries details or saved travel: they come with the details' read.");
    }
    if (body.mode === "none") {
      read = read.map((one) => ({ ...(one as object), detailed: true as const }));
    }
    // What a save sends back and what a drop's check may not pass: read strictly, never dropped.
    for (const one of read as { version?: unknown; unread?: unknown }[]) {
      if (one.version !== undefined && (typeof one.version !== "string" || !/^\d+$/.test(one.version))) {
        return unreadable(part, "A work item's version is not a row version.");
      }
      if (one.unread !== undefined && (!Array.isArray(one.unread) || one.unread.some((what) => !(WORK_UNREAD as readonly unknown[]).includes(what)))) {
        return unreadable(part, "A work item's unread parts are not ones the board knows.");
      }
    }
  } else {
    // What a drop on each resource is checked against, read strictly: details that are not their shape fail the
    // read, and are never read as a resource with no skills, no territories or no working hours.
    try {
      read = read.map((one) => {
        const details = (one as { details?: unknown }).details;
        return details === undefined ? one : { ...(one as object), details: resourceDetailsOf(details) };
      });
    } catch (cause) {
      if (cause instanceof PlacementUnread) {
        return unreadable(part, `A resource's details cannot be read. ${cause.message}`);
      }
      throw cause;
    }
    // Where each resource starts and ends its day, with travel on: a point, or absent; never read as no place.
    try {
      read = read.map((one) => {
        const { endLocation, startLocation } = one as { startLocation?: unknown; endLocation?: unknown };
        return {
          ...(one as object),
          ...(startLocation === undefined ? {} : { startLocation: pointOf(startLocation, "A resource's start location") }),
          ...(endLocation === undefined ? {} : { endLocation: pointOf(endLocation, "A resource's end location") }),
        };
      });
    } catch (cause) {
      if (cause instanceof DetailsUnread) {
        return unreadable(part, cause.message);
      }
      throw cause;
    }
  }
  if (body.worksInUsed !== undefined && typeof body.worksInUsed !== "boolean") {
    return unreadable(part, "The read's worksInUsed is not true or false.");
  }
  const latestRun = body.latestRun === undefined ? undefined : latestRunOf(body.latestRun);
  if (latestRun === "unread") {
    return unreadable(part, "The read's latest run cannot be read.");
  }
  const dates = datesOf(body.dates);
  // The board asks by local dates, and the answer says which it answered: one that does not is not read.
  if (byWindow) {
    // Asked by two instants: the answer names no local dates.
    if (dates !== undefined) {
      return unreadable(part, "The read answered local dates for a read by instants.");
    }
  } else if ((part === "unscheduled") !== (dates === undefined)) {
    return unreadable(part, part === "unscheduled" ? "The read answered dates for the work that has none." : `The read's answer of ${part} does not say the dates it answered.`);
  }
  const resources = nameOf(body.resourceTableName);
  const work = nameOf(body.workTableName);
  const resource = nameOf(body.resourceRecordName);
  const workItem = nameOf(body.workRecordName);
  return {
    board,
    canChangeSettings: body.canChangeSettings,
    colorFields: (body.colorFields as string[] | undefined) ?? [],
    pins: body.pins === true,
    travel: body.travel === true,
    ...(body.travel === true
      ? {
          commute: { after: (body.commuteEndMinutes as number | undefined) ?? 0, before: (body.commuteStartMinutes as number | undefined) ?? 0 },
          travelDoesNotFit: body.travelDoesNotFit as TravelDoesNotFit,
          travelMultiplier: (body.travelTimeAdjustment as { multiplier: number }).multiplier,
        }
      : {}),
    continuation: typeof body.continuation === "string" ? body.continuation : undefined,
    ...(dates ? { dates } : {}),
    ...(latestRun ? { latestRun } : {}),
    ...(typeof body.worksInUsed === "boolean" ? { worksInUsed: body.worksInUsed } : {}),
    names: {
      ...(resources !== undefined ? { resources } : {}),
      ...(work !== undefined ? { work } : {}),
      ...(resource !== undefined ? { resource } : {}),
      ...(workItem !== undefined ? { workItem } : {}),
    },
    mode: body.mode as PlanningMode,
    records: read,
    resourceTable: body.resourceTable,
    revision: body.revision,
    timeZone: body.timeZone.trim(),
    workTable: body.workTable,
  };
}

type PartOutcome =
  | { readonly kind: "read"; readonly part: ReadPart; readonly page: Page }
  | { readonly kind: "refused"; readonly refusal: Refusal }
  | { readonly kind: "dropped" };

/**
 * One part to its last page. Each call waits for the one before (a continuation comes from the answer), so the calls
 * of a part are as many as its pages and no more. Stops without an answer once `isCurrent` says the board moved on.
 */
async function readPart(call: ActionCall, schedulerId: string, part: ReadPart, asked: AskedDates, isCurrent: () => boolean, asks: ReadAsks): Promise<PartOutcome> {
  const records: unknown[] = [];
  const seen = new Set<string>();
  let first: Page | undefined;
  let continuation: string | undefined;
  for (;;) {
    const answer = await call({
      name: READ_ACTION,
      // A next page is asked by the dates the first page answered, so every page of a part is of the same dates.
      parameters: { CalendarId: schedulerId, RequestJson: JSON.stringify(readRequest(part, first?.dates ? { dates: first.dates } : asked, continuation, asks)) },
    });
    if (!isCurrent()) {
      return { kind: "dropped" };
    }
    if (!answer.ok) {
      return { kind: "refused", refusal: refusalOf(answer, part) };
    }
    const page = pageOf(answer, part);
    if ("code" in page) {
      return { kind: "refused", refusal: page };
    }
    if (asks.latestRun && part === "resources" && continuation === undefined && page.latestRun === undefined) {
      // Asked for the latest run and answered none: an answer that cannot be read, never "no run".
      return { kind: "refused", refusal: unreadable(part, "The read answered no latest run.") };
    }
    const mine = "dates" in asked ? asked.dates : first?.dates;
    if (page.dates && mine && !sameDates(page.dates, mine)) {
      // Other dates than the ones asked: an answer that cannot be read, never shown as the dates asked.
      return { kind: "refused", refusal: unreadable(part, "The read answered other dates than the ones asked.") };
    }
    const answered = page.dates;
    if (answered && "datesByToday" in asked && !asked.datesByToday.days.some((one) => sameDates(one, answered))) {
      return { kind: "refused", refusal: unreadable(part, "The read answered dates the board did not ask for.") };
    }
    first ??= page;
    if (page.revision !== first.revision) {
      // A page of another revision: the setup changed between two pages.
      return { kind: "refused", refusal: { adapter: false, code: "stale_revision", message: "A page of another revision of the setup.", parameters: {}, part, status: 200 } };
    }
    records.push(...page.records);
    if (page.continuation === undefined) {
      return { kind: "read", page: { ...first, continuation: undefined, records }, part };
    }
    if (seen.has(page.continuation)) {
      // The same continuation twice would never end: an answer that cannot be read, not a loop.
      return { kind: "refused", refusal: unreadable(part, "The read answered the same continuation twice.") };
    }
    seen.add(page.continuation);
    continuation = page.continuation;
  }
}

/** What the board holds of a read: the setup's revision and its mode. */
export interface Held {
  readonly revision: string;
  readonly mode: PlanningMode;
}

/** The parts a read answered. A part that was not asked is absent; `unscheduled` is also absent outside Manual. */
export interface BoardAnswer extends Held {
  readonly resourceTable: string;
  readonly workTable: string;
  /** The scheduler's time zone, an IANA name, as the answers carry it. */
  readonly timeZone: string;
  /** The two tables' own names, as the answers carry them. */
  readonly names: TableNames;
  /** The tables whose Colour field the setup sets ("resource", "work"): the board can colour by each. */
  readonly colorFields: readonly string[];
  /**
   * Whether the active setup plans travel between locations (its mode has travel and Plan travel is on), from the setup
   * alone: a run's Travel times step, its follow limit and the plan's travel rows go by it (brief S17, part S17.3).
   */
  readonly travel: boolean;
  /** Whether a save can pin a work item: the active setup maps a Pinned column a save writes. Assign anyway pins there. */
  readonly pins: boolean;
  /**
   * With travel: what a manual drop does when the travel before or after it does not fit (Matt 2026-11-20: "A board
   * setting : should the board warn or refuse"; the scheduler's Travel doesn't fit rule, S17c): warn, or block.
   */
  readonly travelDoesNotFit?: TravelDoesNotFit;
  /**
   * With travel: the setup's travel time adjustment's multiplier (travel sources design, "The factor", On the board).
   * The board lengthens the stored road times and a lookup's answer by it, writes it into the documents it saves, and
   * draws a saved trip that includes another as out of date.
   */
  readonly travelMultiplier?: number;
  /** With travel: the setup's commute allowances, one pair for every resource (boardCommute.ts). */
  readonly commute?: Allowances;
  /** The scheduler's board settings, as the answers carry them. */
  readonly board: BoardSettings;
  /**
   * Whether the user holds the Write privilege on the scheduler table, as the answers carry it: a board that cannot show
   * times sends the user to Scheduler settings only when true, else to their admin.
   */
  readonly canChangeSettings: boolean;
  /** The dates the work was answered for; absent when only the work with no time was read. */
  readonly dates?: ReadDates;
  /** The dates the resources were judged for: the dates the layout draws. Absent when the resources were not read. */
  readonly resourceDates?: ReadDates;
  readonly resources?: readonly ReadResource[];
  readonly work?: readonly ReadWork[];
  readonly unscheduled?: readonly ReadWork[];
  /** True when every part was read, as on a first load and after a restart: what the board held before is replaced whole. */
  readonly whole: boolean;
  /** With the resources: whether a finished territory card of the setup means Works in. */
  readonly worksInUsed?: boolean;
  /** With a whole read: the scheduler's latest run as Dataverse holds it; absent when it holds none, and when the resources were not read whole. */
  readonly latestRun?: LatestRun;
}

export type BoardOutcome =
  | { readonly kind: "read"; readonly answer: BoardAnswer }
  | { readonly kind: "refused"; readonly refusal: Refusal }
  | { readonly kind: "dropped" };

type Attempt = BoardOutcome | { readonly kind: "stale"; readonly refusal: Refusal };

/** The parts of a re-read of the work: `work`, and with Manual the work that has no time yet. */
export function workParts(mode: PlanningMode): readonly ReadPart[] {
  return mode === "none" ? ["work", "unscheduled"] : ["work"];
}

/**
 * The parts of a read for other dates: the work, and the resources with it. The server judges a resource for the days
 * the board shows (its availability on them), so whether a resource is ready, and why not, is an answer about dates:
 * the board asks again and keeps no cause of other dates. Which causes follow the dates is the server's rule, so the
 * board asks in every mode.
 */
export function dateParts(mode: PlanningMode): readonly ReadPart[] {
  return ["resources", ...workParts(mode)];
}

/**
 * Whether the resources and the work answered the same today: the dates each answered are the entries of one date
 * that could be today. Asked by dates the board knows, each part answered the dates asked (readPart holds that).
 */
function sameToday(asked: AskedDates, drawn: AskedDates, workDates: ReadDates, resourceDates: ReadDates): boolean {
  if (!("datesByToday" in asked) || !("datesByToday" in drawn)) {
    return true;
  }
  const shown = drawn.datesByToday.days;
  return asked.datesByToday.days.some((one) => sameDates(one, workDates) && shown.some((other) => other.today === one.today && sameDates(other, resourceDates)));
}

async function attempt(
  call: ActionCall,
  schedulerId: string,
  asked: AskedDates,
  parts: readonly ReadPart[],
  held: Held | undefined,
  isCurrent: () => boolean,
  drawn: AskedDates | undefined,
): Promise<Attempt> {
  // The parts start together. The resources are judged for the dates the layout draws, when those are given.
  // Every part with `saves`; the latest run with the resources of a whole read.
  const whole = ALL_PARTS.every((part) => parts.includes(part));
  const outcomes = await Promise.all(
    parts.map((part) => readPart(call, schedulerId, part, part === "resources" && drawn ? drawn : asked, isCurrent, { saves: true, ...(whole && part === "resources" ? { latestRun: true as const } : {}) })),
  );
  if (outcomes.some((one) => one.kind === "dropped")) {
    return { kind: "dropped" };
  }
  const pages = new Map<ReadPart, Page>();
  const refusals: Refusal[] = [];
  /** The mode the server named when it refused `unscheduled`: the part exists with Manual alone. */
  let otherMode: string | undefined;
  for (const outcome of outcomes) {
    if (outcome.kind === "read") {
      pages.set(outcome.part, outcome.page);
    } else if (outcome.kind === "refused") {
      const { refusal } = outcome;
      if (refusal.part === "unscheduled" && refusal.code === "unsupported_capability" && refusal.parameters.mode !== undefined) {
        otherMode = refusal.parameters.mode;
      } else {
        refusals.push(refusal);
      }
    }
  }
  const stale = refusals.find((one) => one.code === "stale_revision");
  if (stale) {
    return { kind: "stale", refusal: stale };
  }
  const refused = ALL_PARTS.map((part) => refusals.find((one) => one.part === part)).find((one) => one !== undefined);
  const any = [...pages.values()][0];
  if (refused) {
    // What failed, for the state's sentence: every part refused, and the tables' names where another part answered.
    return { kind: "refused", refusal: { ...refused, ...(any ? { names: any.names } : {}), parts: ALL_PARTS.filter((part) => refusals.some((one) => one.part === part)) } };
  }
  const changed = (why: string): Attempt => ({ kind: "stale", refusal: { adapter: false, code: "stale_revision", message: why, parameters: {}, part: parts[0] ?? "work", status: 200 } });
  if (!any) {
    // Only `unscheduled` was asked and the mode has none: the mode the board holds is not the setup's any more.
    return changed("The setup's mode changed.");
  }
  const revision = held?.revision ?? any.revision;
  const mode = held?.mode ?? any.mode;
  if ([...pages.values()].some((page) => page.revision !== revision || page.mode !== mode)) {
    return changed("The parts are of different revisions of the setup.");
  }
  if ([...pages.values()].some((page) => page.timeZone !== any.timeZone)) {
    // The scheduler's time zone was changed between two parts: one clock for the whole board, so the read starts again.
    return changed("The parts are of different time zones of the scheduler.");
  }
  if ([...pages.values()].some((page) => !sameSettings(page.board, any.board))) {
    // The scheduler's settings were saved between two parts: one set for the whole board, so the read starts again.
    return changed("The parts are of different board settings of the scheduler.");
  }
  if ([...pages.values()].some((page) => page.canChangeSettings !== any.canChangeSettings)) {
    // The user's right changed between two parts: one answer for the whole board, so the read starts again.
    return changed("The parts are of different rights to change the scheduler's settings.");
  }
  if ([...pages.values()].some((page) => page.travel !== any.travel || page.travelDoesNotFit !== any.travelDoesNotFit || page.travelMultiplier !== any.travelMultiplier || page.commute?.before !== any.commute?.before || page.commute?.after !== any.commute?.after)) {
    // Travel turned on or off between two parts: one setup for the whole board, so the read starts again.
    return changed("The parts are of different travel settings of the setup.");
  }
  const resourceDates = pages.get("resources")?.dates;
  const workDates = pages.get("work")?.dates;
  const firstDates = workDates ?? resourceDates;
  if (workDates && resourceDates && (drawn ? !sameToday(asked, drawn, workDates, resourceDates) : !sameDates(workDates, resourceDates))) {
    // The scheduler's day turned between two parts: one today for the whole board, so the read starts again.
    return changed("The parts are of different dates.");
  }
  if (otherMode !== undefined && (held !== undefined || otherMode !== mode || mode === "none")) {
    // The board asked for Manual's part knowing the mode, or the refusal names another mode than the pages do.
    return changed("The setup's mode changed.");
  }
  if (mode === "none" && parts.includes("unscheduled") && !pages.has("unscheduled")) {
    return changed("The setup's mode changed.");
  }
  return {
    answer: {
      ...(firstDates ? { dates: firstDates } : {}),
      ...(resourceDates ? { resourceDates } : {}),
      board: any.board,
      canChangeSettings: any.canChangeSettings,
      // The setup's Colour fields: every part of one revision says the same, so any part's answer serves.
      colorFields: any.colorFields,
      mode,
      pins: any.pins,
      travel: any.travel,
      ...(any.travelDoesNotFit ? { travelDoesNotFit: any.travelDoesNotFit } : {}),
      ...(any.travelMultiplier === undefined ? {} : { travelMultiplier: any.travelMultiplier }),
      ...(any.commute === undefined ? {} : { commute: any.commute }),
      names: any.names,
      resourceTable: any.resourceTable,
      revision,
      timeZone: any.timeZone,
      whole,
      workTable: any.workTable,
      ...(pages.get("resources")?.worksInUsed !== undefined ? { worksInUsed: pages.get("resources")?.worksInUsed } : {}),
      ...(pages.get("resources")?.latestRun?.run ? { latestRun: pages.get("resources")?.latestRun?.run } : {}),
      ...(pages.has("resources") ? { resources: pages.get("resources")?.records as ReadResource[] } : {}),
      ...(pages.has("work") ? { work: pages.get("work")?.records as ReadWork[] } : {}),
      ...(pages.has("unscheduled") ? { unscheduled: pages.get("unscheduled")?.records as ReadWork[] } : {}),
    },
    kind: "read",
  };
}

/**
 * A read of the board. With no `held`, every part: the mode is not known yet, so `unscheduled` is asked with the
 * others, and a mode that has no such part answers so (that refusal is the answer "not Manual", not a failure). With
 * `held`, only `parts`, which must answer the revision and mode the board holds.
 *
 * `drawn` are the dates the layout draws, when they are not the dates read (the Top-down layout draws one day of a
 * week): the resources are asked for them, since a resource's status is an answer about the dates it is judged for,
 * and the board marks a resource for the dates it shows. Absent = the resources are asked for the dates read.
 *
 * A read that is stale (a refused continuation, parts of different revisions, a mode that changed) starts again once,
 * whole. A second stale read is refused as `stale_revision`: the board shows the failure.
 */
export async function readBoard(
  call: ActionCall,
  schedulerId: string,
  asked: AskedDates,
  isCurrent: () => boolean,
  partial?: { readonly parts: readonly ReadPart[]; readonly held: Held },
  drawn?: AskedDates,
): Promise<BoardOutcome> {
  const first = await attempt(call, schedulerId, asked, partial?.parts ?? ALL_PARTS, partial?.held, isCurrent, drawn);
  if (first.kind !== "stale") {
    return first;
  }
  const second = await attempt(call, schedulerId, asked, ALL_PARTS, undefined, isCurrent, drawn);
  return second.kind === "stale" ? { kind: "refused", refusal: second.refusal } : second;
}

const normalId = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

/**
 * The work with the details read for it: each work item the answer names takes its details, its saved travel and its
 * causes in full, and is marked `detailed`. A work item the answer does not name is left as it is, not detailed.
 */
export function withDetails(work: readonly ReadWork[], read: readonly ReadDetails[]): ReadWork[] {
  const byId = new Map(read.map((one) => [normalId(one.id), one]));
  return work.map((item) => {
    const mine = byId.get(normalId(item.id));
    if (!mine) {
      return item;
    }
    const { details: _details, travel: _travel, travelUnreadable: _unreadable, ...line } = item;
    return {
      ...line,
      causes: mine.causes,
      detailed: true as const,
      ...(mine.details === undefined ? {} : { details: mine.details }),
      ...(mine.travel === undefined ? {} : { travel: mine.travel }),
      ...(mine.travelUnreadable ? { travelUnreadable: true as const } : {}),
    };
  });
}

interface DetailsPage {
  readonly revision: string;
  readonly mode: string;
  readonly continuation?: string;
  readonly details: readonly ReadDetails[];
}

/** One page of `workDetails`, read strictly: an entry that is not its shape fails the read, and is never read as "no details". */
function detailsPageOf(answer: ActionAnswer): DetailsPage | Refusal {
  const json = answer.outputs.ResultJson;
  if (typeof json !== "string") {
    return unreadable("work", "The details' read answered no ResultJson.");
  }
  let body: Record<string, unknown> | null;
  try {
    body = JSON.parse(json) as Record<string, unknown> | null;
  } catch {
    return unreadable("work", "The details' ResultJson is not JSON.");
  }
  const entries = body?.workDetails;
  if (!body || typeof body.revision !== "string" || typeof body.mode !== "string" || !Array.isArray(entries) || (body.continuation !== undefined && typeof body.continuation !== "string")) {
    return unreadable("work", "The read's answer is not a page of work details.");
  }
  try {
    const lists = resourceListsOf(body.resourceLists);
    const details = (entries as unknown[]).map((one): ReadDetails => {
      const entry = one as { id?: unknown; details?: unknown; travel?: unknown; travelUnreadable?: unknown; causes?: unknown } | null;
      if (!entry || typeof entry.id !== "string") {
        throw new DetailsUnread("An entry has no id.");
      }
      // Saved travel: a document as text, or the mark of one that can't be read, never both.
      if ((entry.travel !== undefined && typeof entry.travel !== "string") || (entry.travelUnreadable !== undefined && entry.travelUnreadable !== true) || (entry.travel !== undefined && entry.travelUnreadable !== undefined)) {
        throw new DetailsUnread("A work item's saved travel is not text the board can take.");
      }
      if (!Array.isArray(entry.causes) || entry.causes.some((cause) => typeof (cause as { code?: unknown } | null)?.code !== "string")) {
        throw new DetailsUnread("A work item's causes are not a list of causes.");
      }
      return {
        causes: entry.causes as ReadCause[],
        id: entry.id,
        ...(entry.details === undefined ? {} : { details: detailsOf(entry.details, lists) }),
        ...(entry.travel === undefined ? {} : { travel: entry.travel }),
        ...(entry.travelUnreadable === true ? { travelUnreadable: true as const } : {}),
      };
    });
    return { details, mode: body.mode, revision: body.revision, ...(typeof body.continuation === "string" ? { continuation: body.continuation } : {}) };
  } catch (cause) {
    if (cause instanceof DetailsUnread) {
      return unreadable("work", `A work item's details cannot be read. ${cause.message}`);
    }
    throw cause;
  }
}

export type DetailsOutcome = { readonly kind: "read"; readonly details: readonly ReadDetails[] } | { readonly kind: "refused"; readonly refusal: Refusal } | { readonly kind: "dropped" };

/**
 * The details of work the board holds the lines of (`part: "workDetails"`): for the resources asked (the rows in view),
 * for work items by id, or for every work item of the dates. The dates are the ones the lines were read for, as local
 * dates or as two instants. A list longer than DETAIL_IDS goes in more requests, each to its last page, one after the
 * other: the number of requests is the list's length over 500, never one for a row. Every page must be of the revision
 * and mode the board holds (else `stale_revision`); nothing is retried and nothing is answered in part.
 */
export async function readWorkDetails(
  call: ActionCall,
  schedulerId: string,
  dates: ReadDates | { readonly start: string; readonly end: string },
  ask: DetailsAsk,
  held: Held,
  isCurrent: () => boolean,
): Promise<DetailsOutcome> {
  const when = "first" in dates ? { dates: { endBefore: dates.endBefore, first: dates.first } } : { window: { end: dates.end, start: dates.start } };
  const list = "resources" in ask ? ask.resources : "ids" in ask ? ask.ids : undefined;
  const parts: (readonly string[] | undefined)[] = [];
  if (list === undefined) {
    parts.push(undefined);
  } else {
    for (let from = 0; from < list.length; from += DETAIL_IDS) {
      parts.push(list.slice(from, from + DETAIL_IDS));
    }
  }
  const details: ReadDetails[] = [];
  for (const part of parts) {
    const seen = new Set<string>();
    let continuation: string | undefined;
    for (;;) {
      const request = { ...when, part: "workDetails", ...(part === undefined ? {} : "resources" in ask ? { resources: part } : { ids: part }), ...(continuation === undefined ? {} : { continuation }) };
      const answer = await call({ name: READ_ACTION, parameters: { CalendarId: schedulerId, RequestJson: JSON.stringify(request) } });
      if (!isCurrent()) {
        return { kind: "dropped" };
      }
      if (!answer.ok) {
        return { kind: "refused", refusal: refusalOf(answer, "work") };
      }
      const page = detailsPageOf(answer);
      if ("code" in page) {
        return { kind: "refused", refusal: page };
      }
      if (page.revision !== held.revision || page.mode !== held.mode) {
        return { kind: "refused", refusal: { adapter: false, code: "stale_revision", message: "The details are of another revision of the setup.", parameters: {}, part: "work", status: 200 } };
      }
      details.push(...page.details);
      if (page.continuation === undefined) {
        break;
      }
      if (seen.has(page.continuation)) {
        return { kind: "refused", refusal: unreadable("work", "The details' read answered the same continuation twice.") };
      }
      seen.add(page.continuation);
      continuation = page.continuation;
    }
  }
  return { details, kind: "read" };
}

/** What a read of the work between two instants answered: the work, and the setup it was read through. */
export interface WindowWork extends Held {
  readonly work: readonly ReadWork[];
}

export type WindowOutcome = { readonly kind: "read"; readonly answer: WindowWork } | { readonly kind: "refused"; readonly refusal: Refusal } | { readonly kind: "dropped" };

/**
 * The work between two instants, to its last page (`part: "work"` by `window`): what a proposal's review reads for the
 * run's planning window, which need not be the dates the board shows. One call for each page, each waiting for the one
 * before. Every page must be of one revision; nothing is retried and nothing is answered in part.
 */
export async function readWorkOfWindow(call: ActionCall, schedulerId: string, window: { readonly start: string; readonly end: string }, isCurrent: () => boolean): Promise<WindowOutcome> {
  const work: ReadWork[] = [];
  const seen = new Set<string>();
  let first: Page | undefined;
  let continuation: string | undefined;
  for (;;) {
    const answer = await call({
      name: READ_ACTION,
      parameters: { CalendarId: schedulerId, RequestJson: JSON.stringify({ part: "work", window: { end: window.end, start: window.start }, ...(continuation === undefined ? {} : { continuation }) }) },
    });
    if (!isCurrent()) {
      return { kind: "dropped" };
    }
    if (!answer.ok) {
      return { kind: "refused", refusal: refusalOf(answer, "work") };
    }
    const page = pageOf(answer, "work", true);
    if ("code" in page) {
      return { kind: "refused", refusal: page };
    }
    first ??= page;
    if (page.revision !== first.revision) {
      return { kind: "refused", refusal: { adapter: false, code: "stale_revision", message: "A page of another revision of the setup.", parameters: {}, part: "work", status: 200 } };
    }
    work.push(...(page.records as ReadWork[]));
    if (page.continuation === undefined) {
      if (first.mode === "none") {
        return { answer: { mode: first.mode, revision: first.revision, work }, kind: "read" };
      }
      // A review draws every change of the plan with its place and its saved trip: the details of the window's work, whole.
      const detailed = await readWorkDetails(call, schedulerId, window, { all: true }, { mode: first.mode, revision: first.revision }, isCurrent);
      if (detailed.kind !== "read") {
        return detailed;
      }
      return { answer: { mode: first.mode, revision: first.revision, work: withDetails(work, detailed.details) }, kind: "read" };
    }
    if (seen.has(page.continuation)) {
      return { kind: "refused", refusal: unreadable("work", "The read answered the same continuation twice.") };
    }
    seen.add(page.continuation);
    continuation = page.continuation;
  }
}
