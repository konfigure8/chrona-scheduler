/*
 * A work item's saved travel: one JSON document in the customer's own multiline column (brief S17, "Travel and routing,
 * version 1", slice 1, "The document"; agent design, not ruled, on Matt's W4). Chrona's own shape with Timefold's names
 * for the ideas Timefold names: the trip from the stop before, on the day's last stop the trip home, what each was
 * measured from, and who worked it out, how and when. The board reads it by the plug-in's rules
 * (plugins/ChronaCore.Plugins/AdapterTravelDocument.cs) and writes it in the same fixed member order, so two equal
 * documents are equal strings. Pure: no React, no call, no clock (unit/boardTravelDocument.spec.ts).
 *
 * A wrong shape: no JSON object, a required member missing, a known member of the wrong type, the home members on part,
 * a negative or fractional distance, a duration with years or months, a code the board doesn't know, a `multiplier`
 * that is no number from 1 to 3 with at most two decimals, a `calculatedAt` that is no UTC instant in whole seconds.
 * Members the board doesn't know are ignored. Nothing is guessed. The two times are adjusted times: road times
 * lengthened by the setup's travel time adjustment (travel sources design, "The factor", The saved document), and
 * `multiplier` is the factor they include.
 */

/** `[latitude, longitude]`, Timefold's shape of a location. */
export type Place = readonly [number, number];

export const START_LOCATION = "startLocation";
/** The codes the board knows (Chrona's routing sources: Simple Routing, and Chrona's own OSRM); a new code is added here in the change that first writes it. */
export const TRAVEL_PROVIDERS: readonly string[] = ["simplerouting", "chronaosrm"];
export const TRAVEL_PROFILES: readonly string[] = ["car"];
export const TRAVEL_METHODS = ["plan", "move"] as const;
export type TravelMethod = (typeof TRAVEL_METHODS)[number];
/** The fewest characters the mapped column holds, and so the longest document written. */
export const TRAVEL_DOCUMENT_MOST = 2000;

export interface TravelDocument {
  readonly previousStandstill: string;
  readonly previousStandstillLocation: Place;
  readonly location: Place;
  readonly travelTimeFromPreviousStandstill: string;
  readonly travelDistanceMetersFromPreviousStandstill?: number;
  readonly endLocation?: Place;
  readonly travelTimeFromLastVisitToEndLocation?: string;
  readonly travelDistanceFromLastVisitToEndLocationMeters?: number;
  readonly provider: string;
  readonly profile: string;
  /** The travel time adjustment's multiplier the two times include: 1 to 3, at most two decimals. */
  readonly multiplier: number;
  readonly method: TravelMethod;
  readonly calculatedAt: string;
}

/**
 * A work item's saved travel as the board holds it: the document, an empty column, or a document it can't read.
 * `otherFactor`: the document's times include a multiplier that is not the setup's, so its trips are out of date.
 */
export type SavedTravel = { readonly kind: "document"; readonly document: TravelDocument; readonly otherFactor?: true } | { readonly kind: "empty" } | { readonly kind: "unreadable" };

/** The setup's range of a travel time adjustment's multiplier (the plug-in's AdapterConnect.TravelMultiplierMin and Max). */
export const TRAVEL_MULTIPLIER_MIN = 1;
export const TRAVEL_MULTIPLIER_MAX = 3;

/** Whether a number is a multiplier a setup can hold: 1 to 3, with at most two decimals. */
export const isTravelMultiplier = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value >= TRAVEL_MULTIPLIER_MIN && value <= TRAVEL_MULTIPLIER_MAX && /^\d(\.\d{1,2})?$/.test(String(value));

const ISO = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** A duration's length in seconds, as the reader takes it; undefined when it is no duration of days, hours, minutes and seconds. */
export function travelSeconds(duration: string): number | undefined {
  const match = ISO.exec(duration);
  if (!match || duration === "P" || duration.endsWith("T")) {
    return undefined;
  }
  const part = (index: number): number => (match[index] === undefined ? 0 : Number(match[index]));
  return part(1) * 86_400 + part(2) * 3600 + part(3) * 60 + part(4);
}

/** A trip's whole seconds as a duration (PT23M14S; PT0S for none), as the plug-in writes it. */
export function durationOf(seconds: number): string {
  if (!Number.isInteger(seconds) || seconds < 0) {
    throw new Error("A trip takes whole seconds from zero up.");
  }
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = seconds % 60;
  let text = "P";
  if (days > 0) text += `${days}D`;
  if (hours > 0 || minutes > 0 || rest > 0 || days === 0) text += "T";
  if (hours > 0) text += `${hours}H`;
  if (minutes > 0) text += `${minutes}M`;
  if (rest > 0 || (days === 0 && hours === 0 && minutes === 0)) text += `${rest}S`;
  return text;
}

/** An instant in UTC, whole seconds, `Z`; undefined when it is no instant. */
export function instantOf(text: string): string | undefined {
  if (!INSTANT.test(text)) {
    return undefined;
  }
  const at = Date.parse(text);
  return Number.isNaN(at) || `${new Date(at).toISOString().slice(0, 19)}Z` !== text ? undefined : text;
}

class WrongShape extends Error {}

const place = (value: unknown, name: string): Place => {
  if (!Array.isArray(value) || value.length !== 2 || value.some((one) => typeof one !== "number" || !Number.isFinite(one))) {
    throw new WrongShape(`${name} is no [latitude, longitude]`);
  }
  return [value[0] as number, value[1] as number];
};
const duration = (value: unknown, name: string): string => {
  if (typeof value !== "string" || travelSeconds(value) === undefined) {
    throw new WrongShape(`${name} is no ISO 8601 duration of days, hours, minutes and seconds`);
  }
  return value;
};
const meters = (value: unknown, name: string): number | undefined => {
  if (value === undefined) {
    return undefined;
  }
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw new WrongShape(`${name} is no whole number of metres from 0 up`);
  }
  return value;
};
const code = (value: unknown, name: string, known: readonly string[]): string => {
  if (typeof value !== "string" || !known.includes(value)) {
    throw new WrongShape(`${name} is a code Chrona doesn't know`);
  }
  return value;
};

/** The document a column holds, or the cause of its wrong shape. An empty column is no document and is not read here. */
export function readTravelDocument(text: string): { readonly ok: true; readonly document: TravelDocument } | { readonly ok: false; readonly cause: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { cause: "it is no JSON", ok: false };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { cause: "it is no JSON object", ok: false };
  }
  const read = parsed as Record<string, unknown>;
  const required = (name: string): unknown => {
    if (!(name in read)) {
      throw new WrongShape(`${name} is missing`);
    }
    return read[name];
  };
  try {
    const standstill = required("previousStandstill");
    if (typeof standstill !== "string" || (standstill !== START_LOCATION && !GUID.test(standstill))) {
      throw new WrongShape("previousStandstill is no record id and not startLocation");
    }
    const previousStandstillLocation = place(required("previousStandstillLocation"), "previousStandstillLocation");
    const location = place(required("location"), "location");
    const travelTimeFromPreviousStandstill = duration(required("travelTimeFromPreviousStandstill"), "travelTimeFromPreviousStandstill");
    const distance = meters(read.travelDistanceMetersFromPreviousStandstill, "travelDistanceMetersFromPreviousStandstill");
    const end = read.endLocation;
    const home = read.travelTimeFromLastVisitToEndLocation;
    const homeMeters = read.travelDistanceFromLastVisitToEndLocationMeters;
    if ((end === undefined) !== (home === undefined) || (homeMeters !== undefined && home === undefined)) {
      throw new WrongShape("it holds the trip home on part");
    }
    const homeMembers =
      end === undefined
        ? {}
        : {
            endLocation: place(end, "endLocation"),
            travelTimeFromLastVisitToEndLocation: duration(home, "travelTimeFromLastVisitToEndLocation"),
            ...(homeMeters === undefined ? {} : { travelDistanceFromLastVisitToEndLocationMeters: meters(homeMeters, "travelDistanceFromLastVisitToEndLocationMeters")! }),
          };
    const provider = code(required("provider"), "provider", TRAVEL_PROVIDERS);
    const profile = code(required("profile"), "profile", TRAVEL_PROFILES);
    const multiplier = required("multiplier");
    if (!isTravelMultiplier(multiplier)) {
      throw new WrongShape("multiplier is no number from 1 to 3 with at most two decimals");
    }
    const method = code(required("method"), "method", TRAVEL_METHODS) as TravelMethod;
    const calculated = required("calculatedAt");
    const calculatedAt = typeof calculated === "string" ? instantOf(calculated) : undefined;
    if (calculatedAt === undefined) {
      throw new WrongShape("calculatedAt is no UTC instant in whole seconds");
    }
    return {
      document: {
        previousStandstill: standstill === START_LOCATION ? standstill : standstill.toLowerCase(),
        previousStandstillLocation,
        location,
        travelTimeFromPreviousStandstill,
        ...(distance === undefined ? {} : { travelDistanceMetersFromPreviousStandstill: distance }),
        ...homeMembers,
        calculatedAt,
        method,
        multiplier,
        profile,
        provider,
      },
      ok: true,
    };
  } catch (cause) {
    if (cause instanceof WrongShape) {
      return { cause: cause.message, ok: false };
    }
    throw cause;
  }
}

const placeText = (value: Place): string => `[${JSON.stringify(value[0])},${JSON.stringify(value[1])}]`;

/**
 * The document as the column will hold it: every member in the fixed order, a distance only where known, the home
 * members only on the day's last stop. A document that breaks the reader's rules, or is longer than the column holds,
 * is never written.
 */
export function writeTravelDocument(document: TravelDocument): string {
  const parts = [
    `"previousStandstill":${JSON.stringify(document.previousStandstill)}`,
    `"previousStandstillLocation":${placeText(document.previousStandstillLocation)}`,
    `"location":${placeText(document.location)}`,
    `"travelTimeFromPreviousStandstill":${JSON.stringify(document.travelTimeFromPreviousStandstill)}`,
    ...(document.travelDistanceMetersFromPreviousStandstill === undefined ? [] : [`"travelDistanceMetersFromPreviousStandstill":${document.travelDistanceMetersFromPreviousStandstill}`]),
    ...(document.endLocation === undefined && document.travelTimeFromLastVisitToEndLocation === undefined
      ? []
      : [`"endLocation":${placeText(document.endLocation ?? ([Number.NaN, Number.NaN] as const))}`, `"travelTimeFromLastVisitToEndLocation":${JSON.stringify(document.travelTimeFromLastVisitToEndLocation ?? "")}`]),
    ...(document.travelDistanceFromLastVisitToEndLocationMeters === undefined ? [] : [`"travelDistanceFromLastVisitToEndLocationMeters":${document.travelDistanceFromLastVisitToEndLocationMeters}`]),
    `"provider":${JSON.stringify(document.provider)}`,
    `"profile":${JSON.stringify(document.profile)}`,
    `"multiplier":${JSON.stringify(document.multiplier)}`,
    `"method":${JSON.stringify(document.method)}`,
    `"calculatedAt":${JSON.stringify(document.calculatedAt)}`,
  ];
  const written = `{${parts.join(",")}}`;
  const read = readTravelDocument(written);
  if (!read.ok) {
    throw new Error(`A travel document that breaks its own rules is never written: ${read.cause}.`);
  }
  if (written.length > TRAVEL_DOCUMENT_MOST) {
    throw new Error(`A travel document holds at most ${TRAVEL_DOCUMENT_MOST} characters.`);
  }
  return written;
}

/**
 * What the column holds, as the board reads it: the read's `travel` or `travelUnreadable`. A document the board can't
 * read is unreadable, never a trip. `multiplier` is the setup's: a document that includes another is marked
 * (`otherFactor`), so its trips draw as out of date and Update travel works them out again.
 */
export function savedTravelOf(work: { readonly id: string; readonly travel?: string; readonly travelUnreadable?: true }, multiplier: number): SavedTravel {
  if (work.travelUnreadable === true) {
    return { kind: "unreadable" };
  }
  if (work.travel === undefined || work.travel.trim() === "") {
    return { kind: "empty" };
  }
  const read = readTravelDocument(work.travel);
  if (!read.ok) {
    console.error(`Chrona Scheduler board: the saved travel of ${work.id} can't be read: ${read.cause}.`);
    return { kind: "unreadable" };
  }
  return { document: read.document, kind: "document", ...(read.document.multiplier === multiplier ? {} : { otherFactor: true as const }) };
}

/** Whether two places are the same numbers, exactly (the Staleness table: places compare as the numbers read). */
export const samePlace = (one: Place | undefined, other: Place | undefined): boolean =>
  one !== undefined && other !== undefined && one[0] === other[0] && one[1] === other[1];

/** Whether a document holds the trip home. */
export const holdsHome = (document: TravelDocument): boolean => document.travelTimeFromLastVisitToEndLocation !== undefined;
