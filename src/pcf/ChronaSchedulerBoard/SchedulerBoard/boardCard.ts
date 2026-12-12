import type { HoverCardEntry, HoverCardIcon, HoverCardPair } from "@chrona/scheduler-ui";

import type { ActionAnswer } from "../../ChronaSchedulerSettings/SchedulerSettings/formHost";
import { DetailsUnread, locationRow, type MapPoint, pointOf } from "./boardDetails";
import type { WordedCause } from "./boardCauses";
import { type ActionCall, READ_ACTION, type ReadCause, type ReadDates } from "./boardRead";
import { type BoardWords, fill } from "./boardStrings";

/*
 * A resource's hover card (Matt 2026-11-17, to the lead's proposal of a card with the resource's skills, its
 * territories, its working hours on the dates shown and why Auto Schedule skips it: "accept all recommendations - make
 * the hover card the same style as the work record hover card").
 *
 * The card's facts are not part of a board load, which stays three requests: no row of `resources` carries them. They
 * are asked for when a card first opens, with one call of chr_AdapterRead for that resource and the dates the board
 * draws (the part `resource`), and kept while the setup's revision, the dates and the resources the board holds stay
 * the same. The server holds every rule: which skills count, what a territory means, what a day's hours are. This file
 * asks, keeps and words the answer; it decides nothing. The server's sentences are English, whoever asks: nothing the
 * card shows is one of them, but for a reason the control has no words for, which is shown as it came and logged. A call that fails is a failure the card shows; it is never
 * shown as a resource with no skills, no territories or no hours.
 *
 * The types mirror ReadResourceDetail of packages/chrona-contracts (src/adapter.ts), which the free scheduler's public
 * source does not carry; unit/boardCard.spec.ts holds them to that package's case files. No React and no PCF types.
 */

export interface CardSkill {
  readonly skill: string;
  /** A skill held between dates: `from` and `to` are days, `YYYY-MM-DD`; the last day counts. */
  readonly validity?: { readonly kind: string; readonly from?: string; readonly to?: string };
}

export type TerritoryMeaning = "worksIn" | "prefers" | "doesntWorkIn";
const MEANINGS: readonly string[] = ["worksIn", "prefers", "doesntWorkIn"];

export interface CardTerritories {
  /** One for each meaning the setup has a finished card for. */
  readonly meanings: readonly { readonly meaning: TerritoryMeaning; readonly state: string; readonly territories: readonly { readonly name: string }[] }[];
  /** With no Works in territory: what the setup's choice says of the resource. */
  readonly noWorksIn?: string;
}

export interface CardDay {
  /** `YYYY-MM-DD`. */
  readonly date: string;
  readonly result: "available" | "notAvailable" | "cannotRead";
  /** Available times on the resource's own clock, `HH:mm` to `HH:mm`; the day's end is `24:00`. */
  readonly available: readonly { readonly start: string; readonly end: string }[];
  /** Why: usual hours, not a working day, a source's row (time off), a row that can't be read. */
  readonly reasons: readonly CardReason[];
}

/**
 * One reason for a day's result, as data the card words (DayReason of the contract). `sentence` is the server's own,
 * in English: the card shows it only for a reason it cannot word.
 */
export interface CardReason {
  readonly kind: string;
  readonly sentence: string;
  /** With `source` and `unreadable`: the source's table, by the name the customer's Dataverse gives it in the user's language. */
  readonly tableName?: string;
  /** With `source`, where a column decides: the deciding value as the column names it. */
  readonly label?: string;
  /** With `source`, for a row that takes part of the day: `HH:mm` to `HH:mm` on the resource's clock. */
  readonly start?: string;
  readonly end?: string;
  /** With `unreadable`: the setting the problem comes from, and the problem. */
  readonly place?: string;
  readonly problem?: { readonly code: string; readonly sentence?: string; readonly parameters?: readonly { readonly name: string; readonly value: string }[] };
}
const RESULTS: readonly string[] = ["available", "notAvailable", "cannotRead"];

/** What the read answers of one resource, beyond its row: each part absent when the scheduler's setup has none of it. */
export interface ResourceFacts {
  readonly id: string;
  readonly revision: string;
  readonly skills?: readonly CardSkill[];
  readonly territories?: CardTerritories;
  readonly days?: readonly CardDay[];
  /** With `days`: the time zone they are in, an IANA name. */
  readonly daysTimeZone?: string;
  /** Where the resource starts its day, when the setup maps it and it reads; and where it ends it, when the setup has end columns of their own. */
  readonly startLocation?: MapPoint;
  readonly endLocation?: MapPoint;
}

/** A location of the answer; a value that is no point is a failure the card shows, never a resource with no location. */
function locationOf(value: unknown, what: string): MapPoint {
  try {
    return pointOf(value, what);
  } catch (cause) {
    throw cause instanceof DetailsUnread ? new CardFailure(cause.message) : cause;
  }
}

/** The request of one card: the resource and the dates the board draws. */
export function resourceRequest(id: string, dates: ReadDates): { readonly part: "resource"; readonly id: string; readonly dates: ReadDates } {
  return { dates: { endBefore: dates.endBefore, first: dates.first }, id, part: "resource" };
}

/** What a card's facts are kept for: the setup's revision, the dates asked, and the resources the board holds (`held` counts its reads of them). */
export function cardScope(revision: string, dates: ReadDates, held: number): string {
  return `${revision}|${dates.first}|${dates.endBefore}|${held}`;
}

/** A card's facts that were not read: why, for the log. The card says it failed and offers to try again. */
export class CardFailure extends Error {
  /** True when the answer is of another revision of the setup than the board holds: the board reads again. */
  public readonly stale: boolean;
  public constructor(message: string, stale = false) {
    super(message);
    this.name = "CardFailure";
    this.stale = stale;
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK = /^([01]\d|2[0-4]):[0-5]\d$/;
const isText = (value: unknown): value is string => typeof value === "string";
/** A member the answer may leave out: absent, or a text. */
const isTextOrAbsent = (value: unknown): value is string | undefined | null => value == null || typeof value === "string";
const isClockOrAbsent = (value: unknown): boolean => value == null || (typeof value === "string" && CLOCK.test(value));

/** One reason of a day as the answer carries it; undefined for one that is not its shape. */
function reasonOf(value: unknown): CardReason | undefined {
  const one = value as { kind?: unknown; sentence?: unknown; tableName?: unknown; label?: unknown; start?: unknown; end?: unknown; place?: unknown; problem?: unknown } | null;
  if (!one || !isText(one.kind) || !isText(one.sentence) || !isTextOrAbsent(one.tableName) || !isTextOrAbsent(one.label) || !isClockOrAbsent(one.start) || !isClockOrAbsent(one.end) || !isTextOrAbsent(one.place)) {
    return undefined;
  }
  const problem = one.problem as { code?: unknown; sentence?: unknown; parameters?: unknown } | null | undefined;
  if (problem != null && (typeof problem !== "object" || !isText(problem.code) || !isTextOrAbsent(problem.sentence) || (problem.parameters != null && !Array.isArray(problem.parameters)))) {
    return undefined;
  }
  const parameters = ((problem?.parameters ?? []) as { name?: unknown; value?: unknown }[]).filter((parameter): parameter is { name: string; value: string } => isText(parameter?.name) && isText(parameter.value));
  return {
    kind: one.kind,
    sentence: one.sentence,
    ...(isText(one.tableName) ? { tableName: one.tableName } : {}),
    ...(isText(one.label) ? { label: one.label } : {}),
    ...(isText(one.start) ? { start: one.start } : {}),
    ...(isText(one.end) ? { end: one.end } : {}),
    ...(isText(one.place) ? { place: one.place } : {}),
    ...(problem != null
      ? { problem: { code: problem.code as string, ...(isText(problem.sentence) ? { sentence: problem.sentence } : {}), ...(parameters.length > 0 ? { parameters: parameters.map(({ name, value: said }) => ({ name, value: said })) } : {}) } }
      : {}),
  };
}

function skillsOf(value: unknown): readonly CardSkill[] {
  if (!Array.isArray(value)) {
    throw new CardFailure("The answer's skills are not a list.");
  }
  return (value as { skill?: unknown; validity?: { kind?: unknown; from?: unknown; to?: unknown } | null }[]).map((one) => {
    const validity = one?.validity;
    if (!isText(one?.skill) || (validity != null && (!isText(validity.kind) || (validity.from !== undefined && !isText(validity.from)) || (validity.to !== undefined && !isText(validity.to))))) {
      throw new CardFailure("A skill of the answer cannot be read.");
    }
    return validity == null
      ? { skill: one.skill }
      : { skill: one.skill, validity: { kind: validity.kind as string, ...(isText(validity.from) ? { from: validity.from } : {}), ...(isText(validity.to) ? { to: validity.to } : {}) } };
  });
}

function territoriesOf(value: unknown): CardTerritories {
  const result = value as { meanings?: unknown; noWorksIn?: unknown } | null;
  if (!result || !Array.isArray(result.meanings) || (result.noWorksIn !== undefined && !isText(result.noWorksIn))) {
    throw new CardFailure("The answer's territories cannot be read.");
  }
  const meanings = (result.meanings as { meaning?: unknown; state?: unknown; territories?: unknown }[]).map((one) => {
    // A meaning the control does not know is not shown under another one's name.
    if (!isText(one?.meaning) || !MEANINGS.includes(one.meaning) || !isText(one.state) || !Array.isArray(one.territories) || one.territories.some((place) => !isText((place as { name?: unknown } | null)?.name))) {
      throw new CardFailure("A territory meaning of the answer cannot be read.");
    }
    return { meaning: one.meaning as TerritoryMeaning, state: one.state, territories: (one.territories as { name: string }[]).map((place) => ({ name: place.name })) };
  });
  return { meanings, ...(isText(result.noWorksIn) ? { noWorksIn: result.noWorksIn } : {}) };
}

function daysOf(value: unknown): readonly CardDay[] {
  if (!Array.isArray(value)) {
    throw new CardFailure("The answer's days are not a list.");
  }
  return (value as { date?: unknown; result?: unknown; available?: unknown; reasons?: unknown }[]).map((one) => {
    // Each reason read once: one that is not its shape fails the day, it is not left out.
    const reasons = Array.isArray(one?.reasons) ? (one.reasons as unknown[]).map(reasonOf).filter((reason): reason is CardReason => reason !== undefined) : [];
    if (
      !isText(one?.date) ||
      !DATE.test(one.date) ||
      !isText(one.result) ||
      !RESULTS.includes(one.result) ||
      !Array.isArray(one.available) ||
      !Array.isArray(one.reasons) ||
      reasons.length !== one.reasons.length ||
      one.available.some((time) => !isText((time as { start?: unknown } | null)?.start) || !isText((time as { end?: unknown }).end) || !CLOCK.test((time as { start: string }).start) || !CLOCK.test((time as { end: string }).end))
    ) {
      throw new CardFailure("A day of the answer cannot be read.");
    }
    return {
      available: (one.available as { start: string; end: string }[]).map((time) => ({ end: time.end, start: time.start })),
      date: one.date,
      reasons,
      result: one.result as CardDay["result"],
    };
  });
}

/**
 * One resource's facts as the action answered them. Throws when the call was refused or failed, and when the answer
 * is not the resource and the dates asked or cannot be read: nothing is filled in, and no part is read as "none".
 */
export function factsOf(answer: ActionAnswer, id: string, dates: ReadDates): ResourceFacts {
  if (!answer.ok) {
    throw new CardFailure(`The read was refused (${answer.status}): ${answer.error?.message ?? answer.error?.code ?? "no reason given"}`);
  }
  const json = answer.outputs.ResultJson;
  if (typeof json !== "string") {
    throw new CardFailure("The read answered no ResultJson.");
  }
  let body: { revision?: unknown; dates?: { first?: unknown; endBefore?: unknown } | null; resource?: Record<string, unknown> | null } | null;
  try {
    body = JSON.parse(json) as typeof body;
  } catch {
    throw new CardFailure("The read's ResultJson is not JSON.");
  }
  const resource = body?.resource;
  if (!body || !isText(body.revision) || !resource || resource.id !== id) {
    throw new CardFailure("The read's answer is not the resource asked for.");
  }
  if (body.dates?.first !== dates.first || body.dates?.endBefore !== dates.endBefore) {
    throw new CardFailure("The read answered other dates than the ones asked.");
  }
  if (resource.daysTimeZone !== undefined && !isText(resource.daysTimeZone)) {
    throw new CardFailure("The answer's time zone cannot be read.");
  }
  return {
    id,
    revision: body.revision,
    ...(resource.skills !== undefined ? { skills: skillsOf(resource.skills) } : {}),
    ...(resource.territories !== undefined ? { territories: territoriesOf(resource.territories) } : {}),
    ...(resource.days !== undefined ? { days: daysOf(resource.days) } : {}),
    ...(isText(resource.daysTimeZone) ? { daysTimeZone: resource.daysTimeZone } : {}),
    ...(resource.startLocation !== undefined ? { startLocation: locationOf(resource.startLocation, "The answer's start location") } : {}),
    ...(resource.endLocation !== undefined ? { endLocation: locationOf(resource.endLocation, "The answer's end location") } : {}),
  };
}

/** Reads one resource's facts: one call. An answer of another revision than the board holds is stale: the board reads again. */
export async function readFacts(call: ActionCall, schedulerId: string, id: string, dates: ReadDates, revision: string): Promise<ResourceFacts> {
  const answer = await call({ name: READ_ACTION, parameters: { CalendarId: schedulerId, RequestJson: JSON.stringify(resourceRequest(id, dates)) } });
  const facts = factsOf(answer, id, dates);
  if (facts.revision !== revision) {
    throw new CardFailure("The setup was activated again since the board was read.", true);
  }
  return facts;
}

/**
 * The cards' facts, kept: one call for a resource, however often its card opens, while the scope stays the same
 * (cardScope). A call that failed is not kept: the next time the card asks, it is made again.
 */
export class FactsCache {
  private scope = "";
  private readonly asked = new Map<string, Promise<ResourceFacts>>();
  private readonly answered = new Map<string, ResourceFacts>();

  private at(scope: string): void {
    if (scope !== this.scope) {
      this.scope = scope;
      this.asked.clear();
      this.answered.clear();
    }
  }

  /** The facts already answered for this scope; undefined before they are. */
  public known(scope: string, id: string): ResourceFacts | undefined {
    this.at(scope);
    return this.answered.get(id);
  }

  /** The facts, asked for once: a card that opens while the call runs waits for the same call. */
  public ask(scope: string, id: string, load: () => Promise<ResourceFacts>): Promise<ResourceFacts> {
    this.at(scope);
    const running = this.asked.get(id);
    if (running) {
      return running;
    }
    const call = load().then(
      (facts) => {
        if (this.scope === scope) {
          this.answered.set(id, facts);
        }
        return facts;
      },
      (cause: unknown) => {
        if (this.scope === scope && this.asked.get(id) === call) {
          this.asked.delete(id);
        }
        throw cause;
      },
    );
    this.asked.set(id, call);
    return call;
  }
}

/** The most days the card lists; the rest are counted. */
export const CARD_DAYS = 7;

export type CardWords = Pick<
  BoardWords,
  | "sbCardAnywhere"
  | "sbCardDayUnread"
  | "sbCardDoesntWorkIn"
  | "sbCardHours"
  | "sbCardLinkName"
  | "sbCardLocation"
  | "sbCardMoreDay"
  | "sbCardMoreDays"
  | "sbCardNoHours"
  | "sbCardNoSkills"
  | "sbCardNoTerritoryWork"
  | "sbCardOpenMap"
  | "sbCardPrefers"
  | "sbCardSkillFrom"
  | "sbCardSkillTo"
  | "sbCardStartLocation"
  | "sbCardWhyHoursLeftOut"
  | "sbCardWhyNoRow"
  | "sbCardWhyNotWorking"
  | "sbCardWorksIn"
  | "sbc_endLocation"
  | "sbc_f_timeZone"
  | "sbc_skills"
  | "sbs_noTerritory"
>;

/** How the card writes the answer's dates and times: the board's own formats, from the host. */
export interface CardFormats {
  /** A day of the board, "Mon 16 Nov", from the day's year, month (1 to 12) and day. */
  readonly day: (year: number, month: number, day: number) => string;
  /** A date with its year, "30 Nov 2026". */
  readonly date: (year: number, month: number, day: number) => string;
  /** A time of day in the board's hour format, from hours (0 to 24) and minutes. */
  readonly clock: (hours: number, minutes: number) => string;
  /** A time zone as the board names one, from its IANA name. */
  readonly zone: (name: string) => string;
  /** The scheduler's time zone, an IANA name: the days' zone is named only when it is another one. */
  readonly schedulerZone: string;
}

const parts = (date: string): [number, number, number] => {
  const [year, month, day] = date.split("-").map(Number) as [number, number, number];
  return [year, month, day];
};

/** Two times as a range, compact as every time range on the board (Matt 2026-11-20, "compact is better"): "8am-5pm", "08:00-17:00". */
const timeRange = (start: string, end: string): string => `${start}-${end}`;

/** A date with its year, whole: its parts joined by no-break spaces, so a line of the card never breaks inside it. */
const wholeDate = (date: string, formats: CardFormats): string => formats.date(...parts(date)).replace(/ /g, "\u00a0");

const MEANING_WORDS: Readonly<Record<TerritoryMeaning, keyof CardWords>> = { doesntWorkIn: "sbCardDoesntWorkIn", prefers: "sbCardPrefers", worksIn: "sbCardWorksIn" };
const MEANING_ICONS: Readonly<Record<TerritoryMeaning, HoverCardIcon>> = { doesntWorkIn: "prohibited", prefers: "prefers", worksIn: "territory" };

/** A skill as the card writes it: its name, and for one held between dates, the dates. */
function skillText(skill: CardSkill, words: CardWords, formats: CardFormats): string {
  const from = skill.validity?.from;
  const to = skill.validity?.to;
  // A skill with no date is held always; one with a date says it, whatever an empty date means in the setup.
  if (from === undefined && to === undefined) {
    return skill.skill;
  }
  if (from !== undefined && to !== undefined) {
    // Two dates as the board package writes a date range, a spaced dash: around it the line may break; inside a date it never does.
    return `${skill.skill} (${wholeDate(from, formats)} – ${wholeDate(to, formats)})`;
  }
  if (from !== undefined) {
    return fill(words.sbCardSkillFrom, { date: wholeDate(from, formats), skill: skill.skill });
  }
  return to === undefined ? skill.skill : fill(words.sbCardSkillTo, { date: wholeDate(to, formats), skill: skill.skill });
}

/** A time of the answer, `HH:mm`, in the board's hour format. */
const clockText = (time: string, formats: CardFormats): string => {
  const [hours, minutes] = time.split(":").map(Number) as [number, number];
  return formats.clock(hours, minutes);
};

/** How a record's cause is said on the board (boardCauses.ts, causeText), in the user's language. */
export type SayCause = (cause: ReadCause) => WordedCause;

/** The words of a day's reason the control has no texts of its own for: the server's sentence, as it came. */
const asSent = (reason: CardReason): WordedCause => ({ text: reason.sentence, worded: false });

/**
 * One reason of a day in the user's language, from its kind and its data; the server's sentence is English, whoever
 * asks, and is not shown for a reason worded here.
 * - `notWorkingDay`, `usualHoursLeftOut`, `noAvailableRow`: the control's own words.
 * - `source`: the source's table by the customer's own name, the deciding value where a column decides, and the
 *   row's times in the board's hour format, when it takes part of the day.
 * - `unreadable`: the problem in the board's short form of that cause, as the resource's mark says it
 *   ("Availability: no end", "Clock change: no 02:30 on 29 Mar 2026").
 * - `usualHours` is not said: the times themselves say it (factsBlocks leaves it out).
 * A kind the control does not know, a source with no table name, and a problem with no short form are shown with the
 * server's sentence and reported as not worded, so the board logs them; none is dropped.
 */
export function reasonText(reason: CardReason, words: CardWords, formats: CardFormats, sayCause: SayCause): WordedCause {
  switch (reason.kind) {
    case "notWorkingDay":
      return { text: words.sbCardWhyNotWorking, worded: true };
    case "usualHoursLeftOut":
      return { text: words.sbCardWhyHoursLeftOut, worded: true };
    case "noAvailableRow":
      return { text: words.sbCardWhyNoRow, worded: true };
    case "source": {
      if (reason.tableName === undefined || reason.tableName.trim() === "") {
        return asSent(reason);
      }
      const what = reason.label === undefined ? reason.tableName : `${reason.tableName}: ${reason.label}`;
      const times = reason.start !== undefined && reason.end !== undefined ? ` ${timeRange(clockText(reason.start, formats), clockText(reason.end, formats))}` : "";
      return { text: `${what}${times}`, worded: true };
    }
    case "unreadable": {
      if (reason.problem === undefined || reason.place === undefined) {
        return asSent(reason);
      }
      const said = sayCause({ code: reason.problem.code, field: "availability", place: reason.place, sentence: reason.sentence, ...(reason.problem.parameters ? { parameters: reason.problem.parameters } : {}) });
      return said.worded ? said : asSent(reason);
    }
    default:
      return asSent(reason);
  }
}

/** The card's rows for the facts, in blocks, each under its own rule as the work card parts its blocks. */
export interface CardBlocks {
  /** What the resource is: its skills and its territories. */
  readonly facts: readonly HoverCardEntry[];
  /** Its working hours on the dates shown, with their time zone when it is not the board's. */
  readonly hours: readonly HoverCardEntry[];
  /** Where its day starts and, when the setup has end columns of their own, where it ends: each a pin with the link to the map. */
  readonly places: readonly HoverCardEntry[];
  /** The reasons of a day the control had no words for, each its kind (and its problem's code): the board logs them. */
  readonly notWorded: readonly string[];
}

/**
 * The card's rows for the facts, in the hover card's own row shape: the skills as tags; the territories by meaning,
 * side by side, as tags; then, in a block of their own, the availability as a small table, a day to a line: the
 * times the resource is available (its usual hours with every availability source applied) and why a day differs, in
 * the user's language (reasonText). A part the scheduler's setup has none of has no row; a
 * part the setup has and the resource has none of says so ("No skills", "No working hours"). Of the territories,
 * Works in always has its row, since with no territory it says what that means (anywhere, no work with a territory,
 * none); Prefers and Doesn't work in have a row only when the resource has such a territory. Last, where its day
 * starts: one row, "Location", and with an end location of its own two, "Start location" and "End location", each a
 * pin with the link that opens the map (`openMap`); no coordinate is written (Matt 2026-11-18).
 */
export function factsBlocks(facts: ResourceFacts, words: CardWords, formats: CardFormats, openMap: (point: MapPoint) => void, sayCause: SayCause): CardBlocks {
  const rows: HoverCardEntry[] = [];
  const notWorded = new Set<string>();
  const hours: HoverCardEntry[] = [];
  let territoriesFrom: number | undefined;
  if (facts.skills) {
    // Each skill once: the same skill from two sources is one skill to the planner.
    const skills = [...new Set(facts.skills.map((skill) => skillText(skill, words, formats)))];
    // A skill to a tag, as a shift's card shows skills: a skill's own name can hold a comma or a dot, so a list on one line would not read.
    rows.push(skills.length > 0 ? { icon: "skills", label: words.sbc_skills, tags: skills.map((label) => ({ label })), value: skills.join("; "), wide: true } : { icon: "skills", label: words.sbc_skills, value: words.sbCardNoSkills, wide: true });
  }
  for (const meaning of facts.territories?.meanings ?? []) {
    const named = meaning.state === "named" && meaning.territories.length > 0;
    // The resource prefers no territory, or is kept out of none: nothing to say. (A state other than "nothing" means
    // it has such territories and none is left or applies: that stays a row.)
    if (meaning.meaning !== "worksIn" && meaning.state === "nothing") {
      continue;
    }
    // With no Works in territory, the setup's own choice says where the resource works.
    const none =
      meaning.meaning === "worksIn" && facts.territories?.noWorksIn === "anywhere"
        ? words.sbCardAnywhere
        : meaning.meaning === "worksIn" && facts.territories?.noWorksIn === "noWorkWithTerritory"
          ? words.sbCardNoTerritoryWork
          : words.sbs_noTerritory;
    // Half the card each, side by side as a shift's short facts are; the territories as tags.
    const names = meaning.territories.map((place) => place.name);
    // The territories are a section of their own: a rule parts them from the skills above.
    const first = territoriesFrom === undefined && rows.length > 0;
    territoriesFrom ??= rows.length;
    const section = { icon: MEANING_ICONS[meaning.meaning], label: words[MEANING_WORDS[meaning.meaning]], ...(first ? { rule: true } : {}) };
    rows.push(named ? { ...section, tags: names.map((label) => ({ label })), value: names.join(", ") } : { ...section, value: none });
  }
  if (facts.days) {
    if (facts.daysTimeZone !== undefined && facts.daysTimeZone !== formats.schedulerZone) {
      // The hours are on the resource's own clock: named when it is not the board's.
      hours.push({ icon: "clock", label: words.sbc_f_timeZone, value: formats.zone(facts.daysTimeZone), wide: true });
    }
    // A day to a line of a small table: the day, then its hours. A day that could not be read says so in the warning tone.
    const pairs: HoverCardPair[] = facts.days.slice(0, CARD_DAYS).map((day) => {
      // Why the day is what it is, each reason once: all but usual hours, which the times themselves say.
      const why = [
        ...new Set(
          day.reasons
            .filter((reason) => reason.kind !== "usualHours")
            .map((reason) => {
              const said = reasonText(reason, words, formats, sayCause);
              if (!said.worded) {
                notWorded.add(reason.problem ? `${reason.kind} (${reason.problem.code})` : reason.kind);
              }
              return said.text;
            }),
        ),
      ].join(" · ");
      const label = formats.day(...parts(day.date));
      const note = why === "" ? {} : { note: why };
      if (day.result === "cannotRead") {
        return { label, ...note, tone: "attention", value: words.sbCardDayUnread };
      }
      if (day.result !== "available" || day.available.length === 0) {
        return { label, ...note, tone: "muted", value: words.sbCardNoHours };
      }
      const value = day.available.map((time) => timeRange(clockText(time.start, formats), clockText(time.end, formats))).join(", ");
      return { label, ...note, value };
    });
    const said = pairs.map((pair) => `${pair.label} · ${pair.value}`);
    const more = facts.days.length - CARD_DAYS;
    if (more > 0) {
      // The days past the card's seven: counted on a line of their own, with no day beside it.
      const count = more === 1 ? words.sbCardMoreDay : fill(words.sbCardMoreDays, { count: String(more) });
      pairs.push({ label: "", tone: "muted", value: count });
      said.push(count);
    }
    hours.push({ icon: "calendar", label: words.sbCardHours, pairs, value: said.join("; "), wide: true });
  }
  const places: HoverCardEntry[] = [];
  if (facts.startLocation) {
    places.push(locationRow(facts.endLocation ? words.sbCardStartLocation : words.sbCardLocation, facts.startLocation, words, openMap));
  }
  if (facts.endLocation) {
    places.push(locationRow(words.sbc_endLocation, facts.endLocation, words, openMap));
  }
  return { facts: rows, hours, notWorded: [...notWorded].sort(), places };
}
