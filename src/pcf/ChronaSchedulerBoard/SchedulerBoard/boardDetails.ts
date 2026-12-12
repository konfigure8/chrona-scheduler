import type { HoverCardEntry } from "@chrona/scheduler-ui";

import { type BoardWords, fill } from "./boardStrings";

/*
 * What the board knows of a work item beyond its bar (Matt 2026-11-18: "but that will be needed for on-board
 * validation and later submission to the solver?"; "Could a card item have a json payload with all the required info
 * so js can easily access"): each work item of the read carries one `details` object, what the active setup reads of
 * it: its required skills, its territory, its priority, the resources it prefers and excludes, and where it is. The
 * work card words it here, and a later check of a drop reads the same object through `detailsById`.
 *
 * The server holds every rule: which skills count, what a work item with no territory means, that Excluded wins.
 * This file reads the answer strictly, keeps it and words it; it decides nothing. A member is absent when the setup
 * has none of it, and when the record's value can't be read (its causes say why): nothing is filled in here. An
 * answer that is not the shape below is not read as "no details": the read fails, visibly (boardRead.ts).
 *
 * A location is never written as coordinates (Matt 2026-11-18: "it's just coordinates that human cannot interpret -
 * unless you kmake it a location pin and open google mapps to show the location"): it is a row with a pin and a link
 * that opens Google Maps at the point. Nothing is asked of Google before the click.
 *
 * The types mirror WorkDetails and ReadLocation of packages/chrona-contracts (src/adapter.ts), which the free
 * scheduler's public source does not carry; unit/boardDetails.spec.ts holds them to that package's case files. No
 * React and no PCF types.
 */

/** A point on the map, in decimal degrees. */
export interface MapPoint {
  readonly latitude: number;
  readonly longitude: number;
}

/** A work item's territory: what it is matched by and its name; or, with none, what the setup's choice says of it. */
export type DetailTerritory = { readonly key: string; readonly name: string } | { readonly none: "anyResource" | "notReady" };

/** A resource a work item prefers or excludes: its record id and its name, as the setup reads it. */
export interface DetailResource {
  readonly id: string;
  readonly name: string;
}

export interface WorkDetails {
  /** The skills the work item requires; empty when it requires none. */
  readonly requiredSkills?: readonly { readonly skill: string }[];
  readonly territory?: DetailTerritory;
  readonly priority?: number;
  /** The resources it prefers, less every excluded one. */
  readonly preferred?: readonly DetailResource[];
  readonly excluded?: readonly DetailResource[];
  readonly location?: MapPoint;
}

/** Details, or a location, that are not the shape the read answers: why, for the failure the board shows and logs. */
export class DetailsUnread extends Error {
  public constructor(message: string) {
    super(message);
    this.name = "DetailsUnread";
  }
}

const isText = (value: unknown): value is string => typeof value === "string";
const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

/** A point as the answer carries it. Throws when it is no point on the earth: a coordinate is never guessed. */
export function pointOf(value: unknown, what: string): MapPoint {
  if (!isObject(value) || !isNumber(value.latitude) || !isNumber(value.longitude) || Math.abs(value.latitude) > 90 || Math.abs(value.longitude) > 180) {
    throw new DetailsUnread(`${what} is not a latitude and a longitude.`);
  }
  return { latitude: value.latitude, longitude: value.longitude };
}

function resourcesOf(value: unknown, what: string): readonly DetailResource[] {
  if (!Array.isArray(value) || value.some((one) => !isObject(one) || !isText(one.id) || !isText(one.name))) {
    throw new DetailsUnread(`${what} are not a list of resources, each with its id and name.`);
  }
  return (value as DetailResource[]).map((one) => ({ id: one.id, name: one.name }));
}

function territoryOf(value: unknown): DetailTerritory {
  if (isObject(value)) {
    if (value.none === undefined && isText(value.key) && isText(value.name)) {
      return { key: value.key, name: value.name };
    }
    // A choice the control does not know is not shown as another one.
    if ((value.none === "anyResource" || value.none === "notReady") && value.key === undefined && value.name === undefined) {
      return { none: value.none };
    }
  }
  throw new DetailsUnread("The territory is neither a territory nor what the setup says of a work item with none.");
}

/**
 * An answer's lists of resources (`resourceLists`): each different list of preferred or excluded resources once, read
 * strictly. Absent in the answer = no list. Throws DetailsUnread when a list is not its shape.
 */
export function resourceListsOf(value: unknown): readonly (readonly DetailResource[])[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new DetailsUnread("The answer's lists of resources are not a list.");
  }
  return value.map((one) => resourcesOf(one, "The resources of a list"));
}

/** The list a work item's details name by its place in the answer's lists. A place the answer has no list at is not read as "none". */
function listAt(place: unknown, lists: readonly (readonly DetailResource[])[], what: string): readonly DetailResource[] {
  const list = typeof place === "number" && Number.isInteger(place) ? lists[place] : undefined;
  if (list === undefined) {
    throw new DetailsUnread(`${what} name a list the answer does not hold.`);
  }
  return list;
}

/**
 * One work item's details as the answer carries them: its preferred and excluded resources are the answer's lists it
 * names by their place (`preferredList`, `excludedList`), so work items that name one list share it. Throws
 * DetailsUnread when a member is not its shape.
 */
export function detailsOf(value: unknown, lists: readonly (readonly DetailResource[])[]): WorkDetails {
  if (!isObject(value)) {
    throw new DetailsUnread("The details are not an object.");
  }
  if (value.preferred !== undefined || value.excluded !== undefined) {
    // The resources come by their list's place: a list on the row itself is another shape, and is not read.
    throw new DetailsUnread("The preferred and excluded resources are not named by their list.");
  }
  const skills = value.requiredSkills;
  if (skills !== undefined && (!Array.isArray(skills) || skills.some((one) => !isObject(one) || !isText(one.skill)))) {
    throw new DetailsUnread("The required skills are not a list of skills.");
  }
  if (value.priority !== undefined && !isNumber(value.priority)) {
    throw new DetailsUnread("The priority is not a number.");
  }
  return {
    ...(skills !== undefined ? { requiredSkills: (skills as { skill: string }[]).map((one) => ({ skill: one.skill })) } : {}),
    ...(value.territory !== undefined ? { territory: territoryOf(value.territory) } : {}),
    ...(value.priority !== undefined ? { priority: value.priority } : {}),
    ...(value.preferredList !== undefined ? { preferred: listAt(value.preferredList, lists, "The preferred resources") } : {}),
    ...(value.excludedList !== undefined ? { excluded: listAt(value.excludedList, lists, "The excluded resources") } : {}),
    ...(value.location !== undefined ? { location: pointOf(value.location, "The location") } : {}),
  };
}

/**
 * The accessor a check of a drop reads (the saves slice): a work item's details by its record id, as the board's
 * bars carry it. Undefined for a work item the board does not hold, and for one whose setup reads no details.
 */
export function detailsById(work: readonly { readonly id: string; readonly details?: WorkDetails }[]): (id: string) => WorkDetails | undefined {
  const byId = new Map(work.map((item) => [normalId(item.id), item.details]));
  return (id) => byId.get(normalId(id));
}

/** A record's id as the board's rows and bars carry it (boardMap.ts, idOf). */
const normalId = (id: string): string => id.replace(/[{}]/g, "").toLowerCase();

/** A coordinate as a URL carries it: plain digits, at most seven decimals (a centimetre), never an exponent. */
const coordinate = (value: number): string => {
  const text = value.toFixed(7).replace(/\.?0+$/, "");
  return text === "-0" ? "0" : text;
};

/** Google Maps at a point: its search address with the point as the query. Opened on the click, in a new tab. */
export function mapsUrl(point: MapPoint): string {
  return `https://www.google.com/maps/search/?api=1&query=${coordinate(point.latitude)},${coordinate(point.longitude)}`;
}

export type DetailWords = Pick<
  BoardWords,
  "sbCardExcluded" | "sbCardLinkName" | "sbCardLocation" | "sbCardNoRequired" | "sbCardOpenMap" | "sbCardPreferred" | "sbCardTimeWindow" | "sbc_f_priority" | "sbc_requiredSkills" | "sbc_territory" | "sbs_noTerritory"
>;

/** How the card writes the answer's values: the board's own formats, from the host. */
export interface DetailFormats {
  /** An instant as a day and a time on the scheduler's clock: "Mon 16 Nov, 08:00". */
  readonly moment: (instant: string) => string | undefined;
  /** A number in the user's locale. */
  readonly number: (value: number) => string;
}

/**
 * A location's row: a pin, and the link that opens the map at the point. No coordinate is written. The link says it
 * leaves the app (Fluent's Open icon after its words), and its name for a screen reader starts with the row's
 * heading, so two links of one card are told apart ("Start location: Open in Google Maps, opens in a new tab").
 */
export function locationRow(label: string, point: MapPoint, words: Pick<BoardWords, "sbCardLinkName" | "sbCardOpenMap">, open: (point: MapPoint) => void): HoverCardEntry {
  const link = words.sbCardOpenMap;
  return { icon: "pin", label, link: { external: true, label: link, name: fill(words.sbCardLinkName, { link, section: label }), onOpen: () => open(point) }, value: link, wide: true };
}

/**
 * The work card's rows for what the setup reads of a work item, after its times and who it is assigned to, each only
 * when the setup has it: its time window (Date range, when both ends read), its priority and its territory side by
 * side, its required skills as tags, the resources it prefers and the ones it excludes side by side as tags of
 * their names, and its location as a pin with the link to the map. One of a pair with no partner takes the line. A work item with no required skill says so; one
 * with no territory says "No territory" (what that means for Auto Schedule is the mark's to say); Preferred and
 * Excluded have a row only when they name a resource. Manual reads none of these: no row.
 */
export function detailRows(
  item: { readonly windowStart?: string; readonly windowEnd?: string; readonly details?: WorkDetails },
  words: DetailWords,
  formats: DetailFormats,
  openMap: (point: MapPoint) => void,
): HoverCardEntry[] {
  const rows: HoverCardEntry[] = [];
  const details = item.details;
  // The time window whole or not at all: an end that can't be read is among the item's reasons.
  const from = item.windowStart === undefined ? undefined : formats.moment(item.windowStart);
  const to = item.windowEnd === undefined ? undefined : formats.moment(item.windowEnd);
  if (from !== undefined && to !== undefined) {
    rows.push({ icon: "window", label: words.sbCardTimeWindow, // Two moments, compact as the hover card writes a shift past midnight (Matt 2026-11-20, "compact is better").
    value: `${from}-${to}`, wide: true });
  }
  // Two short facts stand side by side; one with no partner takes the line, so the next pair starts a line of its own.
  const beside = (pair: HoverCardEntry[]): HoverCardEntry[] => (pair.length === 1 ? pair.map((row) => ({ ...row, wide: true })) : pair);
  const facts: HoverCardEntry[] = [];
  if (details?.priority !== undefined) {
    facts.push({ icon: "priority", label: words.sbc_f_priority, value: formats.number(details.priority) });
  }
  if (details?.territory !== undefined) {
    const territory = details.territory;
    // The territory's icon is the map; the pin is a location's alone.
    facts.push("none" in territory ? { icon: "territory", label: words.sbc_territory, value: words.sbs_noTerritory } : { icon: "territory", label: words.sbc_territory, tags: [{ label: territory.name }], value: territory.name });
  }
  rows.push(...beside(facts));
  if (details?.requiredSkills !== undefined) {
    // Each skill once: the same skill from two sources is one skill to the planner.
    const skills = [...new Set(details.requiredSkills.map((one) => one.skill))];
    rows.push(
      skills.length > 0
        ? { icon: "skills", label: words.sbc_requiredSkills, tags: skills.map((label) => ({ label })), value: skills.join("; "), wide: true }
        : { icon: "skills", label: words.sbc_requiredSkills, value: words.sbCardNoRequired, wide: true },
    );
  }
  const preferences: HoverCardEntry[] = [];
  for (const [named, icon, label] of [
    [details?.preferred, "prefers", words.sbCardPreferred],
    [details?.excluded, "prohibited", words.sbCardExcluded],
  ] as const) {
    if (named !== undefined && named.length > 0) {
      const names = named.map((one) => one.name);
      preferences.push({ icon, label, tags: names.map((name) => ({ label: name })), value: names.join(", ") });
    }
  }
  rows.push(...beside(preferences));
  if (details?.location !== undefined) {
    rows.push(locationRow(words.sbCardLocation, details.location, words, openMap));
  }
  // What the setup reads of the work is a section of its own: a rule parts it from the times and the resource above.
  const [first, ...rest] = rows;
  return first === undefined ? [] : [{ ...first, rule: true }, ...rest];
}
