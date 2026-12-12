import { idOf } from "./boardMap";
import type { ReadCause, ReadResource, ReadWork } from "./boardRead";

/*
 * Colour by (Matt 2026-11-17: colour comes from a column of the customer's tables). The setup has an optional Colour
 * field on the work item and on the resource; the read answers each record's colour as "#rrggbb" in lower case and
 * says which of the two fields the setup sets (`colorFields`). What the bars take is a setting of the scheduler
 * (Scheduler settings, Board, Colour by): no colour, the work item's own, or the colour of the resource it is
 * assigned to. It comes with every answer of the read.
 *
 * The server decides what a colour is. A value that is no hex colour never arrives as a colour: the record carries a
 * warning (`color_not_hex`) and stays ready. The board draws no colour for it and says so in the record's card while
 * it colours by that field. No React and no PCF types.
 */
export type ColorBy = "none" | "work" | "resource";

/** The field of a cause that is about a record's colour, and its code. */
export const COLOR_FIELD = "color";
export const COLOR_NOT_HEX = "color_not_hex";

/** A colour as the read answers it. */
const HEX = /^#[0-9a-f]{6}$/;

/**
 * What the board colours by: the scheduler's setting, while the setup sets that table's Colour field. A setting whose
 * Colour field the setup does not set (the field was taken out of the setup after the setting was saved) has no
 * colour to draw: the board draws none, as the read's contract says, and Scheduler settings marks the setting to fix.
 */
export function colorByFor(setting: ColorBy, fields: readonly string[]): ColorBy {
  return setting !== "none" && fields.includes(setting) ? setting : "none";
}

export interface BoardColors {
  /** The colour of each work item that has one to draw, by its id on the board. */
  readonly colors: ReadonlyMap<string, string>;
  /** The ids of the records whose colour is not one the read answers ("#rrggbb" in lower case): none is drawn for them. */
  readonly refused: readonly string[];
}

/**
 * The colour each work item takes. By the work item: its own. By the resource: the colour of the resource it is
 * assigned to, when that resource is a row of the board. A work item with none has no entry.
 */
export function colorsOf(by: ColorBy, work: readonly ReadWork[], resources: readonly ReadResource[]): BoardColors {
  const colors = new Map<string, string>();
  const refused: string[] = [];
  if (by === "none") {
    return { colors, refused };
  }
  const usable = (id: string, color: string | undefined): string | undefined => {
    if (color === undefined) {
      return undefined;
    }
    if (typeof color === "string" && HEX.test(color)) {
      return color;
    }
    refused.push(idOf(id));
    return undefined;
  };
  if (by === "work") {
    for (const item of work) {
      const color = usable(item.id, item.color);
      if (color !== undefined) {
        colors.set(idOf(item.id), color);
      }
    }
    return { colors, refused };
  }
  const rows = new Map<string, string>();
  for (const resource of resources) {
    const color = usable(resource.id, resource.color);
    if (color !== undefined) {
      rows.set(idOf(resource.id), color);
    }
  }
  for (const item of work) {
    const color = item.resource !== undefined && item.resourceLeftOut !== true ? rows.get(idOf(item.resource)) : undefined;
    if (color !== undefined) {
      colors.set(idOf(item.id), color);
    }
  }
  return { colors, refused };
}

const warned = (causes: readonly ReadCause[] | undefined): boolean => (causes ?? []).some((cause) => cause.code === COLOR_NOT_HEX);

/**
 * The records whose colour could not be used, of the field the board colours by: the ones the read warns about, and
 * the ones whose colour the board refused. With None the colour is not used, so nothing is said.
 */
export function warnedOf(by: ColorBy, work: readonly ReadWork[], resources: readonly ReadResource[]): { readonly work: ReadonlySet<string>; readonly resources: ReadonlySet<string> } {
  const refused = new Set(colorsOf(by, work, resources).refused);
  const of = (records: readonly (ReadResource | ReadWork)[]): Set<string> =>
    new Set(records.filter((record) => warned(record.causes) || refused.has(idOf(record.id))).map((record) => idOf(record.id)));
  return { resources: by === "resource" ? of(resources) : new Set(), work: by === "work" ? of(work) : new Set() };
}
