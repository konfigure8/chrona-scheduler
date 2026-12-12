import type { RunRefusal } from "./boardRun";
import { type BoardWords, fill } from "./boardStrings";

/*
 * Where Chrona has no travel (travel sources design, "The provider seam" and "Failure states"): a place in no region
 * Chrona covers (`travel_outside_coverage`), or places in more than one region (`travel_regions_mixed`). A run's start,
 * a move's lookup and the board's own read of the stored travel times are each refused with one of the two, before any
 * source is asked. This file reads what the refusal names and says it in the planner's words: the work items and
 * resources at the places outside, by the names the board holds, and the regions by name. Pure: no React and no call
 * (unit/boardRunState.spec.ts).
 */

/** What is at a place in no region, in ids the board holds (adapter.ts, TravelOutsidePlace): a work record, or a resource. */
export type OutsidePlace = { readonly work: string } | { readonly resource: string };

/** The regions' codes, in the map's order (services/solver-api, travel-regions.ts). A code not listed here is one the board has no name for. */
export const TRAVEL_REGIONS = ["na", "eu", "au", "nz"] as const;
export type TravelRegion = (typeof TRAVEL_REGIONS)[number];

export type Coverage =
  /** `count` places lie in no region; `places` is what is at them, each record once. */
  | { readonly kind: "outside"; readonly count: number; readonly places: readonly OutsidePlace[] }
  | { readonly kind: "regions"; readonly regions: readonly TravelRegion[] };

const idOf = (value: string): string => value.replace(/[{}]/g, "").toLowerCase();

/** A list of TravelOutsidePlace, read strictly: each entry names one work record or one resource. Undefined for any other shape. */
export function outsidePlacesOf(value: unknown): OutsidePlace[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const places: OutsidePlace[] = [];
  for (const one of value as unknown[]) {
    const read = one as { work?: unknown; resource?: unknown } | null;
    if (!read || typeof read !== "object" || Object.keys(read).length !== 1) {
      return undefined;
    }
    if (typeof read.work === "string" && read.work !== "") {
      places.push({ work: idOf(read.work) });
    } else if (typeof read.resource === "string" && read.resource !== "") {
      places.push({ resource: idOf(read.resource) });
    } else {
      return undefined;
    }
  }
  return places;
}

/** A list of region codes the board has names for, at least one. Undefined for any other shape or code. */
export function regionsOf(value: unknown): TravelRegion[] | undefined {
  if (!Array.isArray(value) || value.length === 0 || value.some((one) => !(TRAVEL_REGIONS as readonly unknown[]).includes(one))) {
    return undefined;
  }
  return value as TravelRegion[];
}

const listOf = (text: string | undefined): unknown => {
  if (text === undefined) {
    return undefined;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
};

/**
 * What a refusal of the plug-in's says of coverage (a run's start, a count, a move's lookup): by Chrona's code, with
 * its count and its list read strictly (a list rides as its JSON text). Undefined for any other refusal, and for one
 * of the two codes whose numbers or list can't be read: that refusal is then said as Chrona's own, never as coverage
 * with a made-up count.
 */
export function coverageOfRefusal(refusal: RunRefusal): Coverage | undefined {
  if (!refusal.adapter) {
    return undefined;
  }
  const { parameters } = refusal;
  if (parameters.apiCode === "travel_outside_coverage") {
    const count = Number(parameters.locations);
    const places = outsidePlacesOf(listOf(parameters.outside));
    return /^\d+$/.test(parameters.locations ?? "") && count >= 1 && places ? { count, kind: "outside", places } : undefined;
  }
  if (parameters.apiCode === "travel_regions_mixed") {
    const regions = regionsOf(listOf(parameters.regions));
    return regions ? { kind: "regions", regions } : undefined;
  }
  return undefined;
}

type RegionWords = Pick<BoardWords, "sbRegionNa" | "sbRegionEu" | "sbRegionAu" | "sbRegionNz">;

/** The regions by name, in the order given: "Europe, Australia". */
export function sayRegions(regions: readonly TravelRegion[], words: RegionWords): string {
  const name: Record<TravelRegion, string> = { au: words.sbRegionAu, eu: words.sbRegionEu, na: words.sbRegionNa, nz: words.sbRegionNz };
  return regions.map((one) => name[one]).join(", ");
}

/** A run refused or failed for `count` places in no region: the sentence for one place, or for more. */
export function sayOutsideRun(count: number, words: Pick<BoardWords, "sbRunTravelOutside" | "sbRunTravelOutsideOne">, format: (value: number) => string = String): string {
  return count === 1 ? words.sbRunTravelOutsideOne : fill(words.sbRunTravelOutside, { count: format(count) });
}

/** How many names the line under a coverage sentence writes out; the rest are counted. */
export const OUTSIDE_NAMES_MOST = 5;

/**
 * The line under a coverage sentence: the work items and resources at the places outside the regions, by the names
 * the board holds, the first five written out and the rest counted ("Outside the regions: WO-1042, Ana Weber +3 more").
 * A record the board holds no name for (it is not in the dates drawn) is counted, never named by its id. Undefined
 * when the board holds no name at all: the sentence's count then stands alone.
 */
export function sayOutsideNames(
  places: readonly OutsidePlace[],
  nameOf: (place: OutsidePlace) => string | undefined,
  words: Pick<BoardWords, "sbTravelOutsideNames" | "sbMarkMore">,
  format: (value: number) => string = String,
): string | undefined {
  const known = places.map(nameOf).filter((name): name is string => name !== undefined && name.trim() !== "");
  if (known.length === 0) {
    return undefined;
  }
  const shown = known.slice(0, OUTSIDE_NAMES_MOST);
  const rest = places.length - shown.length;
  return fill(words.sbTravelOutsideNames, { names: rest > 0 ? `${shown.join(", ")} ${fill(words.sbMarkMore, { count: format(rest) })}` : shown.join(", ") });
}

/** The cause of a work item whose place is in no region Chrona works out travel for (the plug-in's AdapterTravelRegions.OutsideCode). */
export const OUTSIDE_REGIONS_CAUSE = "outside_travel_regions";

interface Judged {
  readonly id: string;
  readonly status: "ready" | "notReady";
  readonly causes: readonly { readonly code: string }[];
}

/**
 * A work item a run leaves out: the read answers it not ready (no location, a place outside the regions, any other
 * cause), or the last run found no road to it. Its place is not asked for travel, not drawn on the map and not in
 * Fit (Matt 2026-11-25: "yes leave it out and list as not ready"); the rest of the board's places are.
 */
export function leftOutOfTravel(item: Pick<Judged, "status"> | undefined, noRoad = false): boolean {
  return noRoad || item?.status === "notReady";
}

/** The work items that are not ready because their place is outside the regions, in the order given. */
export function outsideWork<T extends Judged>(work: Iterable<T>): T[] {
  return [...work].filter((one) => one.status === "notReady" && one.causes.some((cause) => cause.code === OUTSIDE_REGIONS_CAUSE));
}

/**
 * The notice for work left out because its place is outside the regions: how many, why, and which by the names the
 * board holds (the first five, the rest counted). It says nothing of travel that can't be worked out and gives no
 * advice on Plan travel: the rest of the board has its travel. Undefined when there is none.
 */
export function sayLeftOutOutside(
  work: readonly { readonly id: string }[],
  nameOf: (id: string) => string | undefined,
  words: Pick<BoardWords, "sbLeftOutOutsideMany" | "sbLeftOutOutsideOne" | "sbTravelOutsideNames" | "sbMarkMore">,
  names: { readonly work: { readonly table: string }; readonly workItem: { readonly table: string } },
  format: (value: number) => string = String,
): { readonly sentence: string; readonly detail?: string } | undefined {
  if (work.length === 0) {
    return undefined;
  }
  const sentence = work.length === 1 ? fill(words.sbLeftOutOutsideOne, { record: names.workItem.table }) : fill(words.sbLeftOutOutsideMany, { count: format(work.length), table: names.work.table });
  const detail = sayOutsideNames(work.map((one) => ({ work: one.id })), (place) => ("work" in place ? nameOf(place.work) : undefined), words, format);
  return { sentence, ...(detail ? { detail } : {}) };
}

/** Which travel bars show over the board. */
export interface TravelBars {
  /** A move's or Update travel's outcome. */
  readonly outcome: boolean;
  /** Some trips are out of date or not worked out, with Update travel. */
  readonly stale: boolean;
}

/**
 * One bar for one cause. While the board's own read is refused for places Chrona has no travel for (`read`: the bar
 * that names those places, or the regions, stands over the board), it takes the place of a move's or Update travel's
 * line of the same cause, and of the out-of-date bar, whose Update travel would be refused for the same places. A line
 * of another cause still shows, and takes the out-of-date bar's place while it does. The out-of-date bar shows only
 * where the board draws travel; with travel off in the setup none of the three shows (Matt 2026-11-22).
 */
export function travelBars(input: {
  /** The board draws travel: the setup plans it, in the Timeline layout. */
  readonly drawn: boolean;
  /** The state of the board's read of the stored travel times, where it is a coverage refusal. */
  readonly read: "outside" | "regions" | undefined;
  /** The kind of the move's or Update travel's outcome in sight, if any. */
  readonly outcome: string | undefined;
  /** The view has trips to update. */
  readonly stale: boolean;
}): TravelBars {
  const covered = input.drawn ? input.read : undefined;
  const outcome = input.outcome !== undefined && input.outcome !== covered;
  return { outcome, stale: input.drawn && input.stale && !outcome && covered === undefined };
}
