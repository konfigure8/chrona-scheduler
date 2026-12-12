import type { CauseWords } from "./boardCauseWords";
import type { PlanningMode, ReadCause, ReadResource, ReadWork } from "./boardRead";

/*
 * What the board says of a record the read answers as not ready, in the user's language. The server finds every
 * cause and answers it with the record (chr_AdapterRead): its code, the field it is about, its place in the setup and
 * its parameters. This file words what it answered and says where the board puts it. It decides nothing about what
 * is ready.
 *
 * The words are the planner's (Matt 2026-11-17): each reason is the thing that is missing, short, with no sentence
 * around it ("No end", "No longitude", "Longitude out of range"), and the board never says "Not ready". The setup
 * page's Review keeps its own wording of the same causes; unit/boardCauses.spec.ts holds every code Review words to a
 * short form here.
 *
 * A code the control has no short form for, or a form that names a value the cause does not carry, shows the server's
 * own sentence (in the server's language) and is reported as not worded, so the board logs it; it is never dropped.
 *
 * `words` are the cause words by their keys in boardCauseWords.ts. No React and no PCF types.
 */

/** A record's problem by its code: the short form's key (boardCauseWords.ts). Every code the setup page's RECORD_WORDS holds is here. */
export const SHORT_FORMS: Readonly<Record<string, string>> = {
  color_not_hex: "sbs_notHex",
  coordinate_out_of_range: "sbs_outOfRange",
  date_out_of_range: "sbs_outOfRange",
  duration_longer_than_window: "sbs_longerThanWindow",
  ends_before_start: "sbs_endsBeforeStart",
  length_empty: "sbs_no",
  length_too_long: "sbs_tooLong",
  negative_length: "sbs_belowZero",
  outside_travel_regions: "sbs_outsideRegions",
  no_end_mark: "sbs_cantRead",
  no_match: "sbs_noMatch",
  no_separator: "sbs_cantRead",
  no_start_mark: "sbs_cantRead",
  no_word: "sbs_cantRead",
  not_a_length: "sbs_cantRead",
  not_a_number: "sbs_cantRead",
  pinned_resource_left_out: "sbs_pinnedLeftOut",
  priority_out_of_range: "sbs_outOfRange",
  time_does_not_exist: "sbs_timeSkipped",
  time_occurs_twice: "sbs_timeTwice",
  time_zone_not_read: "sbs_zoneCantRead",
  time_zone_unknown: "sbs_zoneUnknown",
  value_empty: "sbs_no",
  window_ends_before_start: "sbs_windowEndsBeforeStart",
};
/** A record's problem with a skill, by the field it is about (the setup page's SKILL_RECORD_WORDS). */
export const SKILL_SHORT_FORMS: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  skill_part_empty: { requiredSkills: "sbs_requiredSkillCantRead", skills: "sbs_skillCantRead" },
  skill_validity_unknown: { requiredSkills: "sbs_skillValidity", skills: "sbs_skillValidity" },
};
/** A record's problem with its territory (the setup page's TERRITORY_RECORD_WORDS). */
export const TERRITORY_SHORT_FORMS: Readonly<Record<string, string>> = { territory_empty: "sbs_noTerritory" };
/** A resource's problem with a row of its availability (the setup page's AVAILABILITY_RECORD_WORDS). */
export const AVAILABILITY_SHORT_FORMS: Readonly<Record<string, string>> = { ends_before_start: "sbs_availabilityEndsBeforeStart" };
/** A field whose name does not read after "No": its own text. */
const NO_FIELD: Readonly<Record<string, string>> = { windowEnd: "sbs_noWindowEnd", windowStart: "sbs_noWindowStart" };

const END_LOCATION = "endLocation";
const PLACE_HOURS = "/resources/usualHours";

/** The tables' names for one record, as the read answers them, each as it reads inside a text and at its start. */
export interface CauseNames {
  readonly resource?: string;
  readonly Resource?: string;
}

/** How the control writes a field's name inside a text: in lower case, except where the language keeps its nouns' capitals. */
export type InText = (name: string) => string;

/** A cause in words, and whether the control worded it itself (false: the server's sentence, or the code, stands in). */
export interface WordedCause {
  readonly text: string;
  readonly worded: boolean;
}

/** The cause words of the user's language (boardCauseWords.ts). */
type Words = CauseWords;

/** A text of the cause words by its key; undefined for a key the words do not hold. */
function textOf(words: Words, key: string | undefined): string | undefined {
  return key !== undefined && Object.prototype.hasOwnProperty.call(words, key) ? (words as Readonly<Record<string, string>>)[key] : undefined;
}

/** A code's key in a map of the control's own; undefined for a code the map does not hold. */
const keyIn = <T>(map: Readonly<Record<string, T>>, code: string): T | undefined => (Object.prototype.hasOwnProperty.call(map, code) ? map[code] : undefined);

function parameterOf(cause: ReadCause, name: string): string {
  const found = (cause.parameters ?? []).find((one) => one && one.name === name);
  return found && typeof found.value === "string" ? found.value : "";
}

/** The server's own sentence for a cause the control cannot word; its code where the server sent no sentence. */
const said = (cause: ReadCause): WordedCause => ({ text: typeof cause.sentence === "string" && cause.sentence.trim() !== "" ? cause.sentence : cause.code, worded: false });

/** A text of the dictionary with the cause's values put in; the server's sentence when the text or a value is missing. */
function phrase(cause: ReadCause, key: string | undefined, words: Words, values: Readonly<Record<string, string | undefined>> = {}): WordedCause {
  const template = textOf(words, key);
  if (template === undefined) {
    return said(cause);
  }
  let missing = false;
  const text = template.replace(/\{(\w+)\}/g, (_all, name: string) => {
    const value = values[name] ?? parameterOf(cause, name);
    if (!value) {
      missing = true;
    }
    return value;
  });
  return missing ? said(cause) : { text, worded: true };
}

/** The name of the field a cause is about, as the setup names it; undefined for a field the control has no name for. */
function fieldLabel(field: string, words: Words): string | undefined {
  if (field === "availability" || field === "skills" || field === "requiredSkills" || field === "territories" || field === "territory") {
    return textOf(words, `sbc_${field}`);
  }
  return field === END_LOCATION ? words.sbc_endLocation : textOf(words, `sbc_f_${field}`);
}

/** A record's problem by its code and its field. */
function recordText(cause: ReadCause, field: string, words: Words, names: CauseNames, inText: InText): WordedCause {
  const key = keyIn(SHORT_FORMS, cause.code);
  if (key === undefined) {
    return said(cause);
  }
  if (cause.code === "pinned_resource_left_out") {
    // The resource's table is named for one record where the read answered that name; else the text that names none.
    return names.resource === undefined ? phrase(cause, "sbs_pinnedLeftOutNoName", words) : phrase(cause, key, words, { ...names });
  }
  if (key === "sbs_no" && keyIn(NO_FIELD, field) !== undefined) {
    return phrase(cause, keyIn(NO_FIELD, field), words);
  }
  const label = fieldLabel(field, words);
  // A field the control has no name for: the server's sentence, whole; no raw field name is shown.
  return label === undefined ? said(cause) : phrase(cause, key, words, { Field: label, field: inText(label) });
}

/** A resource's problem with its availability. */
function availabilityText(cause: ReadCause, words: Words, names: CauseNames, inText: InText, locale: string | undefined): WordedCause {
  const place = typeof cause.place === "string" ? cause.place : "";
  const part = /^\/resources\/availability\/\d+(?:\/(.*))?$/.exec(place)?.[1] ?? "";
  if (place.startsWith(PLACE_HOURS) && (cause.code === "time_does_not_exist" || cause.code === "time_occurs_twice")) {
    const found = /^(\d{4})-(\d{2})-(\d{2})$/.exec(parameterOf(cause, "date"));
    if (!found || !parameterOf(cause, "time")) {
      return said(cause);
    }
    let date: string;
    try {
      date = new Date(Date.UTC(Number(found[1]), Number(found[2]) - 1, Number(found[3]))).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC", year: "numeric" });
    } catch {
      // A locale this browser does not know: the date is not written in another one.
      return said(cause);
    }
    return phrase(cause, cause.code === "time_does_not_exist" ? "sbs_hoursSkipped" : "sbs_hoursTwice", words, { date });
  }
  if (cause.code === "value_empty" && part === "starts") {
    return phrase(cause, "sbs_availabilityNoStart", words);
  }
  if (cause.code === "value_empty" && part === "ends") {
    return phrase(cause, "sbs_availabilityNoEnd", words);
  }
  if (cause.code === "value_empty" && part === "decides/column") {
    return phrase(cause, "sbs_availabilityColumnEmpty", words);
  }
  const key = keyIn(AVAILABILITY_SHORT_FORMS, cause.code);
  return key === undefined ? recordText(cause, "availability", words, names, inText) : phrase(cause, key, words);
}

/**
 * One cause in the board's short form. `inText` writes a field's name inside a text; `locale` writes a date a cause
 * names.
 */
export function causeText(cause: ReadCause, words: Words, names: CauseNames, inText: InText, locale: string | undefined): WordedCause {
  const field = typeof cause.field === "string" ? cause.field : "";
  if (field === "availability") {
    return availabilityText(cause, words, names, inText, locale);
  }
  if (field === "skills" || field === "requiredSkills") {
    const key = keyIn(SKILL_SHORT_FORMS, cause.code)?.[field];
    return key === undefined ? recordText(cause, field, words, names, inText) : phrase(cause, key, words);
  }
  if (field === "territories" || field === "territory") {
    const key = keyIn(TERRITORY_SHORT_FORMS, cause.code);
    return key === undefined ? recordText(cause, field, words, names, inText) : phrase(cause, key, words);
  }
  return recordText(cause, field, words, names, inText);
}

/** Why a record carries the mark: Auto Schedule leaves it out, or the board has no place to draw it. */
export type MarkWhy = "skipped" | "notShown";

/** What the board says of a record it marks. */
export interface MarkWords {
  readonly why: MarkWhy;
  /** Every reason, in the server's order. */
  readonly lines: readonly string[];
  /** The causes the control had no words for, each `code` or `code at field`: the board logs them. */
  readonly notWorded: readonly string[];
}

function wordsOf(why: MarkWhy, causes: readonly ReadCause[], words: Words, names: CauseNames, inText: InText, locale: string | undefined): MarkWords {
  const worded = causes.map((cause) => ({ cause, said: causeText(cause, words, names, inText, locale) }));
  const notWorded = worded.filter((one) => !one.said.worded).map((one) => (typeof one.cause.field === "string" && one.cause.field ? `${one.cause.code} at ${one.cause.field}` : one.cause.code));
  // A record that is not ready and carries no cause is still marked, and the board logs that no cause came with it.
  return { lines: worded.map((one) => one.said.text), notWorded: causes.length === 0 ? ["no cause"] : notWorded, why };
}

/** The causes that stop a record: every cause but a warning, which leaves it ready. */
const stopping = (causes: readonly ReadCause[] | undefined): readonly ReadCause[] => (causes ?? []).filter((cause) => cause.warning !== true);

const TIME_FIELDS: readonly string[] = ["start", "end", "timeZone"];
const fieldOf = (cause: ReadCause): string => (typeof cause.field === "string" ? cause.field : "");
const instantOf = (value: string | undefined): number | undefined => {
  const time = value === undefined ? Number.NaN : new Date(value).getTime();
  return Number.isNaN(time) ? undefined : time;
};

/**
 * Where a work item's time puts it: a bar (a start and a later end), the side list's "Not scheduled" (no Start and no End),
 * or nowhere on the dates (one of the two, or an end that is not after its start): such an item can't be drawn.
 */
export function timeOf(item: Pick<ReadWork, "start" | "end">): "bar" | "noDate" | "notDrawn" {
  const start = instantOf(item.start);
  const end = instantOf(item.end);
  if (start !== undefined && end !== undefined && end > start) {
    return "bar";
  }
  return item.start === undefined && item.end === undefined ? "noDate" : "notDrawn";
}

/**
 * The mark of a work item, or undefined for one the board does not mark. The read says which records are not ready
 * and why; this places and words that answer:
 * - a work item with no Start and no End sits under "Not scheduled", and that says it: its empty Start and End are not
 *   listed, and with no other cause it carries no mark;
 * - a work item the board cannot draw (one of Start and End, an end that is not after its start, a time that can't be
 *   read) says so, in every mode;
 * - in a mode that plans, every other not-ready work item says Auto Schedule skips it;
 * - with Manual there is no Auto Schedule: nothing else is marked, and only the causes about its time are listed.
 */
export function workMark(item: ReadWork, mode: PlanningMode, words: Words, names: CauseNames, inText: InText, locale: string | undefined): MarkWords | undefined {
  if (item.status !== "notReady") {
    return undefined;
  }
  const time = timeOf(item);
  // A warning (a colour that is no hex colour) is no reason a work item is skipped or not shown: the record's card says it.
  const all = stopping(item.causes);
  const causes = time === "noDate" ? all.filter((cause) => !(cause.code === "value_empty" && (fieldOf(cause) === "start" || fieldOf(cause) === "end"))) : all;
  const aboutTime = causes.filter((cause) => TIME_FIELDS.includes(fieldOf(cause)));
  const notDrawn = time === "notDrawn" || (time === "noDate" && aboutTime.length > 0);
  if (mode === "none") {
    return notDrawn ? wordsOf("notShown", aboutTime.length > 0 ? aboutTime : causes, words, names, inText, locale) : undefined;
  }
  if (causes.length === 0 && all.length > 0) {
    return undefined;
  }
  return wordsOf(notDrawn ? "notShown" : "skipped", causes, words, names, inText, locale);
}

/** The mark of a resource: in a mode that plans, a resource the read answers as not ready; with Manual, none. */
export function resourceMark(resource: ReadResource, mode: PlanningMode, words: Words, names: CauseNames, inText: InText, locale: string | undefined): MarkWords | undefined {
  return resource.status === "notReady" && mode !== "none" ? wordsOf("skipped", stopping(resource.causes), words, names, inText, locale) : undefined;
}
