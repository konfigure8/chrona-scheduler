import type { MapPoint } from "./boardDetails";
import { byStop, dayTravel, type DayOf, type RouteEnds, type RouteStop, type StopTravel } from "./boardTravel";

/*
 * The map panel's rules (brief S17, "The map: design"; Matt 2026-11-23: "Yes, build the map"), with no React, no PCF
 * types and no map library: which day the map shows, each row's stops of that day in the board's order, the colour a
 * route takes, what the foot line counts, when the map fits what it shows and when it stays, what a turn of the wheel
 * does, and the panel's size. MapPanel.tsx draws them; unit/boardMapPanel.spec.ts holds them.
 */

// ---------------------------------------------------------------- the map's day

/**
 * The day the map shows, of the days the board shows (keys such as "2026-11-23", in order). A board that shows one day
 * shows that day. A board that shows more keeps the day the planner is on (`held`: the day picked on the map or in the
 * header, or scrolled to) while its dates still hold it. With none held, as after a move to other dates: today when
 * today is among them and has work, else the first day that has work (`withWork`), never an empty day while another
 * day in view has work (Matt 2026-11-25: "The scheduler board and the map MUST agree at all times"); with no work on
 * any day, today when it is among them, else the first day. Undefined while the board shows no day.
 */
export function mapDayOf(days: readonly string[], today: string, held: string | undefined, withWork: ReadonlySet<string> = new Set()): string | undefined {
  if (days.length <= 1) {
    return days[0];
  }
  if (held !== undefined && days.includes(held)) {
    return held;
  }
  if (days.includes(today) && withWork.has(today)) {
    return today;
  }
  return days.find((day) => withWork.has(day)) ?? (days.includes(today) ? today : days[0]);
}

/** The day before (-1) or after (+1) the map's day among the board's days; undefined at the board's first or last day. */
export function dayStep(days: readonly string[], day: string, by: -1 | 1): string | undefined {
  const at = days.indexOf(day);
  return at < 0 ? undefined : days[at + by];
}

// ---------------------------------------------------------------- colour

/**
 * The colours a route takes when its resource has no Colour of its own (Matt 2026-11-23: "always by resource and if
 * the resource has no color, assign a random strong primari-ish color"): eight strong hues, each at least 4.5:1 under
 * white numbers on the light map, and their lighter forms for the dark map, under dark numbers. The first five differ
 * in lightness as well as hue. The design's set held a brown and a slate; they are a violet and a teal here: neither
 * was strong, the slate read as a quiet route, and in the dark set the brown stood beside the amber (UI review). With the map style's colours (mapStyle.ts) these are the board's only hex values.
 */
export const ROUTE_COLORS_LIGHT: readonly string[] = ["#0072b2", "#c2410c", "#007a59", "#a8457f", "#5b5fc7", "#9a6700", "#7a3fb0", "#007c89"];
export const ROUTE_COLORS_DARK: readonly string[] = ["#56b4e9", "#f0894a", "#3fc59d", "#e39ac4", "#9ea2ff", "#e3b341", "#c39bf0", "#4dd0e1"];

/** The colours of the set that differ in lightness as well as hue: picked before the others. */
export const COLORS_APART = 5;

const HEX = /^#[0-9a-f]{6}$/;

/**
 * The pick of each row with no Colour of its own: a place in the set, random, made once and held while the board is
 * open ("random pick assigned on load is fine"). `held` is what was picked before: a row keeps its pick, a new row
 * takes a random one of the places no other row holds (of the first five while one is free), and of all eight once each is held. Nothing is written to a
 * record. `random` answers a number from 0 up to, not including, 1.
 */
export function routePicks(rows: readonly { readonly id: string; readonly color?: string }[], held: ReadonlyMap<string, number>, random: () => number, size: number = ROUTE_COLORS_LIGHT.length): Map<string, number> {
  const picks = new Map<string, number>();
  for (const row of rows) {
    const kept = held.get(row.id);
    if (kept !== undefined && kept >= 0 && kept < size) {
      picks.set(row.id, kept);
    }
  }
  for (const row of rows) {
    if (picks.has(row.id) || (row.color !== undefined && HEX.test(row.color))) {
      continue;
    }
    const taken = new Set(picks.values());
    const all = Array.from({ length: size }, (_, index) => index);
    const free = all.filter((index) => !taken.has(index));
    // The first five are the furthest apart: a pick is one of them while one is free, then one of the rest, then any.
    const apart = free.filter((index) => index < COLORS_APART);
    const from = apart.length > 0 ? apart : free.length > 0 ? free : all;
    const pick = from[Math.min(from.length - 1, Math.floor(random() * from.length))];
    if (pick === undefined) {
      throw new Error("The map's set of route colours is empty.");
    }
    picks.set(row.id, pick);
  }
  return picks;
}

/** A route's colour: the resource's own Colour as the read answers it ("#rrggbb"), else its pick of the set for the theme. */
export function routeColor(row: { readonly id: string; readonly color?: string }, picks: ReadonlyMap<string, number>, dark: boolean): string {
  if (row.color !== undefined && HEX.test(row.color)) {
    return row.color;
  }
  const pick = picks.get(row.id);
  const color = pick === undefined ? undefined : (dark ? ROUTE_COLORS_DARK : ROUTE_COLORS_LIGHT)[pick];
  if (color === undefined) {
    // Every row drawn has a pick (routePicks is asked for the board's rows): none stands in for a missing one.
    throw new Error(`The map has no colour picked for the row ${row.id}.`);
  }
  return color;
}

const channel = (value: number): number => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
/** A colour's relative luminance (WCAG 2.1), 0 black to 1 white. */
export function luminance(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => channel(parseInt(hex.slice(at, at + 2), 16) / 255)) as [number, number, number];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}
export const contrast = (one: string, other: string): number => {
  const [light, dark] = [luminance(one), luminance(other)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
};
export const ON_ROUTE_LIGHT = "#ffffff";
export const ON_ROUTE_DARK = "#1b1b1b";
/** The number's colour on a stop of that colour: white or near black, whichever reads better. A customer's colour is drawn as given. */
export const onRoute = (color: string): string => (contrast(color, ON_ROUTE_LIGHT) >= contrast(color, ON_ROUTE_DARK) ? ON_ROUTE_LIGHT : ON_ROUTE_DARK);

/** The board's ground under a key mark and a start place, light and dark: what their colour must read on. */
export const KEY_GROUND_LIGHT = "#ffffff";
export const KEY_GROUND_DARK = "#292929";
/** A mark's border reads on its ground at this contrast or more (WCAG 2.1, 1.4.11). */
export const KEY_CONTRAST = 3;

/**
 * A route's colour as the border of its key mark and its start place: the colour as given where it reads on the
 * board's ground; else the same hue made lighter on the dark ground, darker on the light one, in small steps until it
 * does. A customer's colour is still theirs on the stops, which carry it as a fill under a number.
 */
export function keyColor(color: string, dark: boolean): string {
  const ground = dark ? KEY_GROUND_DARK : KEY_GROUND_LIGHT;
  const toward = dark ? 255 : 0;
  let made = color.toLowerCase();
  for (let step = 0; step < 20 && contrast(made, ground) < KEY_CONTRAST; step += 1) {
    made = `#${[1, 3, 5].map((at) => Math.round(parseInt(made.slice(at, at + 2), 16) * 0.85 + toward * 0.15).toString(16).padStart(2, "0")).join("")}`;
  }
  return made;
}

/** A resource's initials for its start place: the first letters of its first two words, or a one-word name's first two letters. */
export function initialsOf(name: string): string {
  const [first = "", second] = name.trim().split(/\s+/).filter(Boolean);
  const letters = second === undefined ? [...first].slice(0, 2) : [...first].slice(0, 1).concat([...second].slice(0, 1));
  return letters.join("").toLocaleUpperCase();
}

// ---------------------------------------------------------------- what is drawn

/**
 * What the map says of the trip to a stop: its saved travel (StopTravel); or, in review on a row's day the planner keeps
 * as planned, the plan's own trip to it and, after the day's last stop, the trip home (boardMapReview.ts, plannedRoute).
 */
export type MapTravel = StopTravel | { readonly kind: "planned"; readonly trip: { readonly seconds: number; readonly meters?: number }; readonly home?: { readonly seconds: number; readonly meters?: number } };

/** A stop of a route on the map's day: its number is its place among the row's work of that day, as the Timeline orders it. */
export interface MapStop {
  readonly id: string;
  readonly row: string;
  readonly number: number;
  /** How many stops the row has on the day, with and without a place. */
  readonly count: number;
  readonly start: number;
  readonly end: number;
  /** Absent: the work item has no location; it is counted and not drawn. */
  readonly place?: MapPoint;
  /** What its saved travel says of the trip to it (boardTravel.ts, dayTravel); in review, the plan's trip where the plan draws the day. */
  readonly travel: MapTravel;
  /** The map service can't put its place on a road: drawn hollow, in the warning colour. */
  readonly notOnMap: boolean;
}

export interface MapRoute {
  readonly row: string;
  readonly start?: MapPoint;
  /** The end place when the row has one that is not its start. */
  readonly end?: MapPoint;
  readonly stops: readonly MapStop[];
  /** The day's saved trips, where every one is known: their seconds and metres. Absent when one is missing, stale apart, or unreadable. */
  readonly travel?: { readonly seconds: number; readonly meters?: number };
}

const samePoint = (one: MapPoint, other: MapPoint): boolean => one.latitude === other.latitude && one.longitude === other.longitude;

/**
 * Each row's route on the map's day, in the board's order of rows: its ends and its stops in the Timeline's order
 * (byStop), each with its number. A row's day is on the row's own clock (`dayOf`), as the Timeline draws it.
 */
export function mapRoutes(input: {
  readonly rows: readonly string[];
  readonly ends: ReadonlyMap<string, RouteEnds>;
  readonly stops: ReadonlyMap<string, readonly RouteStop[]>;
  readonly dayOf: (row: string) => DayOf;
  readonly day: string;
}): MapRoute[] {
  return input.rows.map((row) => {
    const ends = input.ends.get(row) ?? { id: row };
    const dayOf = input.dayOf(row);
    const day = (input.stops.get(row) ?? []).filter((stop) => dayOf(stop.start) === input.day).sort(byStop);
    const states = dayTravel(ends, day);
    const stops = states.map(({ state, stop }, index): MapStop => ({
      count: day.length,
      end: stop.end,
      id: stop.id,
      notOnMap: stop.mark === "notOnMap",
      number: index + 1,
      row,
      start: stop.start,
      travel: state,
      ...(stop.place ? { place: stop.place } : {}),
    }));
    let seconds = 0;
    let meters: number | undefined = 0;
    let whole = stops.length > 0;
    for (const { state } of states) {
      if (state.kind !== "trip") {
        whole = false;
        break;
      }
      seconds += state.trip.seconds;
      meters = meters === undefined || state.trip.meters === undefined ? undefined : meters + state.trip.meters;
      if (state.home !== undefined) {
        if (state.home === "missing") {
          whole = false;
          break;
        }
        seconds += state.home.seconds;
        meters = meters === undefined || state.home.meters === undefined ? undefined : meters + state.home.meters;
      }
    }
    return {
      row,
      stops,
      ...(ends.start ? { start: ends.start } : {}),
      ...(ends.end && !(ends.start && samePoint(ends.start, ends.end)) ? { end: ends.end } : {}),
      ...(whole ? { travel: { seconds, ...(meters === undefined ? {} : { meters }) } } : {}),
    };
  });
}

/** Where a stop's trip comes from: the stop before it on the day, or the row's start place. */
export function tripFrom(stop: MapStop): { readonly kind: "start" } | { readonly kind: "stop"; readonly number: number } {
  return stop.number === 1 ? { kind: "start" } : { kind: "stop", number: stop.number - 1 };
}

/** The trips a place not on the map leaves undrawn: the one to it and the one from it. */
export const TRIPS_AT_A_PLACE = 2;

/** What the foot line counts: what is drawn, and what is not and why. */
export interface MapCounts {
  /** Rows with a stop drawn on the day. */
  readonly routes: number;
  /** Stops drawn. */
  readonly stops: number;
  /** Unscheduled work drawn. */
  readonly unscheduled: number;
  /** Work of the day, and unscheduled work, with no location: not drawn. */
  readonly noLocation: number;
  /** Stops whose place is not on the map, by the work item's id. */
  readonly notOnMap: readonly string[];
}

export function mapCounts(routes: readonly MapRoute[], unscheduled: readonly { readonly place?: MapPoint }[]): MapCounts {
  const stops = routes.flatMap((route) => route.stops);
  return {
    noLocation: stops.filter((stop) => !stop.place).length + unscheduled.filter((one) => !one.place).length,
    notOnMap: stops.filter((stop) => stop.place && stop.notOnMap).map((stop) => stop.id),
    routes: routes.filter((route) => route.stops.some((stop) => stop.place)).length,
    stops: stops.filter((stop) => stop.place).length,
    unscheduled: unscheduled.filter((one) => one.place).length,
  };
}

/** Every place the map draws for these routes and this unscheduled work: what a fit takes in. */
export function placesOf(routes: readonly MapRoute[], unscheduled: readonly { readonly place?: MapPoint }[]): MapPoint[] {
  return [
    ...routes.flatMap((route) => [...(route.start ? [route.start] : []), ...(route.end ? [route.end] : []), ...route.stops.flatMap((stop) => (stop.place ? [stop.place] : []))]),
    ...unscheduled.flatMap((one) => (one.place ? [one.place] : [])),
  ];
}

/** The corners of the smallest box that holds the places; undefined for none: the map borrows no place to show. */
export function boundsOf(places: readonly MapPoint[]): { readonly south: number; readonly west: number; readonly north: number; readonly east: number } | undefined {
  if (places.length === 0) {
    return undefined;
  }
  return {
    east: Math.max(...places.map((one) => one.longitude)),
    north: Math.max(...places.map((one) => one.latitude)),
    south: Math.min(...places.map((one) => one.latitude)),
    west: Math.min(...places.map((one) => one.longitude)),
  };
}

// ---------------------------------------------------------------- unscheduled work on the map's day

/**
 * The unscheduled work the map draws on its day (the lead's call 2026-11-23, agent design, not ruled): work dated to
 * the map's day and work with no date. Work dated to another day is not drawn on this day's map: the whole list
 * crowded every day. `otherDays` are the ones left out, for the foot line to count and say why.
 */
export function unscheduledOnDay<T extends { readonly day?: string }>(items: readonly T[], day: string): { readonly drawn: readonly T[]; readonly otherDays: readonly T[] } {
  return { drawn: items.filter((item) => item.day === undefined || item.day === day), otherDays: items.filter((item) => item.day !== undefined && item.day !== day) };
}

// ---------------------------------------------------------------- focus

/**
 * The rows in focus, in the order they came into it, and whether the others are hidden (Matt 2026-11-23: "quiet, with
 * the only this route switch"; "Hold several Ctrl+click a second route or name to keep two or more strong, with the
 * rest quiet -> great idea"). None in focus: every route is at full strength, and `only` is off.
 */
export interface MapFocus {
  readonly rows: readonly string[];
  readonly only: boolean;
}

export const NO_FOCUS: MapFocus = { only: false, rows: [] };

/** A plain click, a selected item, a pick in the routes picker: the focus moves to that one row. Only this route stays on as the focus moves. */
export const focusOne = (focus: MapFocus, row: string): MapFocus => (focus.rows.length === 1 && focus.rows[0] === row ? focus : { only: focus.only, rows: [row] });

/** Ctrl+click (Cmd on a Mac), or a name's checkbox: the row joins the focus, or leaves it. The last row out clears the focus, and Only this route with it. */
export function focusToggle(focus: MapFocus, row: string): MapFocus {
  const rows = focus.rows.includes(row) ? focus.rows.filter((one) => one !== row) : [...focus.rows, row];
  return rows.length === 0 ? NO_FOCUS : { only: focus.only, rows };
}

/** Several rows at once (the rows of the board's selected items): they are the focus, in that order. None, or the same rows, leaves the focus as it is. */
export function focusRows(focus: MapFocus, rows: readonly string[]): MapFocus {
  const distinct = [...new Set(rows)];
  if (distinct.length === 0 || (distinct.length === focus.rows.length && distinct.every((row) => focus.rows.includes(row)))) {
    return focus;
  }
  return { only: focus.only, rows: distinct };
}

/** The switch: on only with a row in focus (with none it is disabled, with its reason). */
export function focusOnly(focus: MapFocus, on: boolean): MapFocus {
  const only = on && focus.rows.length > 0;
  return focus.only === only ? focus : { only, rows: focus.rows };
}

/** The focus among the rows the board now has: a row filtered out leaves it; with none left, the focus is cleared. */
export function focusHeld(focus: MapFocus, rows: readonly string[]): MapFocus {
  const held = focus.rows.filter((row) => rows.includes(row));
  return held.length === focus.rows.length ? focus : held.length === 0 ? NO_FOCUS : { only: focus.only, rows: held };
}

/** How a row is drawn: at full strength; quiet beside the rows in focus; or not at all, with Only this route on. */
export type RouteStrength = "strong" | "quiet" | "hidden";

export function routeStrength(focus: MapFocus, row: string): RouteStrength {
  if (focus.rows.length === 0 || focus.rows.includes(row)) {
    return "strong";
  }
  return focus.only ? "hidden" : "quiet";
}

/** Unscheduled work is in no row: at full strength with nothing in focus, quiet beside a focus, hidden with Only this route. */
export const unscheduledStrength = (focus: MapFocus): RouteStrength => (focus.rows.length === 0 ? "strong" : focus.only ? "hidden" : "quiet");

/** Up to this many stops are drawn as numbered discs; above it only the rows in focus keep their numbers (an estimate, not measured). */
export const NUMBERED_STOPS = 150;

/**
 * How a stop is drawn: a numbered disc; a small dot with no number (a quiet row's, and every row not in focus once
 * the map draws more than NUMBERED_STOPS stops: focus does the thinning); or not at all. The selected item is always
 * drawn, numbered, also in a hidden row.
 */
export function stopLook(focus: MapFocus, row: string, selected: boolean, drawnStops: number): "numbered" | "dot" | "hidden" {
  if (selected) {
    return "numbered";
  }
  const strength = routeStrength(focus, row);
  if (strength !== "strong") {
    return strength === "hidden" ? "hidden" : "dot";
  }
  return drawnStops > NUMBERED_STOPS && !focus.rows.includes(row) ? "dot" : "numbered";
}

/** What the routes picker reads: "All routes", the one row's name, or how many rows. */
export type PickerReads = { readonly kind: "all" } | { readonly kind: "one"; readonly row: string } | { readonly kind: "several"; readonly count: number };

export function pickerReads(focus: MapFocus): PickerReads {
  const [first] = focus.rows;
  return first === undefined ? { kind: "all" } : focus.rows.length === 1 ? { kind: "one", row: first } : { count: focus.rows.length, kind: "several" };
}

/** The switch as the header shows it: which words ("Only this route", or "Only these routes" with several), on or off, and disabled with nothing in focus. */
export function onlySwitch(focus: MapFocus): { readonly words: "one" | "several"; readonly on: boolean; readonly disabled: boolean } {
  return { disabled: focus.rows.length === 0, on: focus.only, words: focus.rows.length > 1 ? "several" : "one" };
}

/** The routes the map draws no part of: with Only this route on, every row not in focus that has a stop with a place on the day. */
export function hiddenRoutes(routes: readonly MapRoute[], focus: MapFocus): number {
  return focus.only ? routes.filter((route) => routeStrength(focus, route.row) === "hidden" && route.stops.some((stop) => stop.place)).length : 0;
}

/**
 * What Fit, and every fit the map makes itself, takes in: the rows in focus (their ends and their stops); with none in
 * focus, every route and the unscheduled work drawn. Unscheduled work stays outside a focus's fit: the planner asked
 * for those routes.
 */
export function fitPlaces(routes: readonly MapRoute[], unscheduled: readonly { readonly place?: MapPoint }[], focus: MapFocus): MapPoint[] {
  return focus.rows.length === 0 ? placesOf(routes, unscheduled) : placesOf(routes.filter((route) => focus.rows.includes(route.row)), []);
}

/** What is open in the panel when Escape is pressed. */
export interface EscapeState {
  readonly menu: boolean;
  readonly card: boolean;
  /** The keyboard is walking the stops. */
  readonly stops: boolean;
  readonly focus: boolean;
}

/** Escape, in order: closes a menu, closes a card, leaves the stops, clears the focus. One key, one step. */
export function escapeDoes(state: EscapeState): "menu" | "card" | "stops" | "focus" | "nothing" {
  return state.menu ? "menu" : state.card ? "card" : state.stops ? "stops" : state.focus ? "focus" : "nothing";
}

/** The stops the keyboard walks, in route order: those of the rows in focus, in the board's order of rows; every row's with none in focus. Only stops the map draws. */
export function walkStops(routes: readonly MapRoute[], focus: MapFocus): MapStop[] {
  return routes.filter((route) => focus.rows.length === 0 || focus.rows.includes(route.row)).flatMap((route) => route.stops.filter((stop) => stop.place));
}

/** The stop the keyboard goes to from `at` (an index into walkStops; undefined before the first step): the next, the one before, the first, the last. It stops at both ends. */
export function walkStep(count: number, at: number | undefined, key: "next" | "previous" | "first" | "last"): number | undefined {
  if (count === 0) {
    return undefined;
  }
  if (key === "first" || (at === undefined && key === "next")) {
    return 0;
  }
  if (key === "last" || at === undefined) {
    return count - 1;
  }
  return Math.min(count - 1, Math.max(0, at + (key === "next" ? 1 : -1)));
}

/** The map's own small menu on a start or an end place, a route's line and a leg of it: what it offers. */
export type RouteMenuItem = "focus" | "showAll" | "only" | "fit" | "openRecord";

/**
 * Focus on this route while the row is not in focus, Show all routes while it is; Only this route always, ticked while
 * the switch is on and this row is in focus; Fit this route always; Open record on a start place when the board opens
 * the resource's record.
 */
export function routeMenu(focus: MapFocus, row: string, opensRecord: boolean): { readonly items: readonly RouteMenuItem[]; readonly onlyTicked: boolean } {
  const inFocus = focus.rows.includes(row);
  return { items: [inFocus ? "showAll" : "focus", "only", "fit", ...(opensRecord ? (["openRecord"] as const) : [])], onlyTicked: inFocus && focus.only };
}

/** The menu's Only this route: it puts the row in focus and turns the switch on; ticked, it turns the switch off. */
export function routeMenuOnly(focus: MapFocus, row: string): MapFocus {
  return focus.rows.includes(row) && focus.only ? focusOnly(focus, false) : focusOnly(focus.rows.includes(row) ? focus : focusOne(focus, row), true);
}

/** A box on the page, by its edges. */
export interface Edges {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** The room a card over its stop needs beside its own height: the stop under it, the gap between them, and a margin at both ends. */
export const CARD_KEEPS_PX = 54;
/** A card beside its stop keeps this margin at the map's top and bottom. */
export const CARD_BESIDE_KEEPS_PX = 16;
/** Under this map height a card has no room over its stop for its title, its lines and two of its rows: it stands beside the stop. */
export const CARD_BESIDE_UNDER_PX = 300;

/** Where a card stands: over its stop; beside it in a short map (the board stacked under 900 px), where it has the map's whole height. */
export const cardPlace = (mapHeight: number): "above" | "beside" => (mapHeight < CARD_BESIDE_UNDER_PX ? "beside" : "above");

/** The most a card is tall in a map this tall, so the card and its stop always fit: its rows scroll inside it. Never under a title, a line and a row. */
export const cardMaxHeight = (mapHeight: number): number => Math.max(120, Math.floor(mapHeight - (cardPlace(mapHeight) === "beside" ? CARD_BESIDE_KEEPS_PX : CARD_KEEPS_PX)));

/** How far the map moves so a card over a stop shows whole: the least, across and down; nothing when the card is inside the map. */
export function cardNudge(card: Edges, map: Edges, margin: number): { readonly x: number; readonly y: number } {
  const off = (low: number, high: number, from: number, to: number): number => (low < from + margin ? low - from - margin : high > to - margin ? high - to + margin : 0);
  return { x: Math.round(off(card.left, card.right, map.left, map.right)), y: Math.round(off(card.top, card.bottom, map.top, map.bottom)) };
}

// ---------------------------------------------------------------- when the map moves by itself

/** The map is fitted to what it shows, or the planner has moved it (a drag, a zoom, the wheel, a double-click). */
export type MapView = "fitted" | "moved";

/**
 * What happened: the panel opens; the day changes (any of the three ways, or the board's date); the Fit button; another
 * item is selected; what is drawn changes (the board saves, a drop lands, a run is applied, a row is filtered in or
 * out); the panel is resized, expanded or restored; the focus moves to other rows or is cleared; Only this route goes
 * on, and off.
 */
export type MapEvent = "open" | "day" | "fit" | "select" | "data" | "resize" | "focus" | "onlyOn" | "onlyOff";

/** What the map then does: fit what it shows; stay; move the least that brings the selected stop into view; or keep its centre and zoom in its new size. */
export type MapMove = "fit" | "stay" | "reveal" | "keep";

/** The design's table "When the map moves by itself", row by row: the map never moves under a planner who has placed it, unless they ask for another day or Fit. */
export function mapMove(event: MapEvent, view: MapView): MapMove {
  switch (event) {
    case "open":
    case "day":
    case "fit":
    case "focus":
    case "onlyOn":
      return "fit";
    case "onlyOff":
      return "stay";
    case "select":
      return "reveal";
    case "data":
      return view === "fitted" ? "fit" : "stay";
    default:
      return view === "fitted" ? "fit" : "keep";
  }
}

/** The view after a move the map made itself: a fit makes it fitted again; any other leaves it as it was. */
export const viewAfter = (move: MapMove, view: MapView): MapView => (move === "fit" ? "fitted" : view);

/** A fit takes this long, and no time when the browser asks for reduced motion. */
export const FIT_MS = 250;

// ---------------------------------------------------------------- the wheel

/**
 * A turn of the wheel over the map. The board sits in a page that scrolls, so the wheel scrolls the page until the
 * planner has clicked or dragged in the map (`engaged`, until the pointer leaves it); with Ctrl held, as a trackpad
 * pinch arrives, it zooms the map, clicked or not. "page" also shows the hint for WHEEL_HINT_MS.
 */
export function wheelDoes(engaged: boolean, ctrl: boolean): "zoom" | "page" {
  return engaged || ctrl ? "zoom" : "page";
}
export const WHEEL_HINT_MS = 1500;

// ---------------------------------------------------------------- the panel's size

/** Under this board width the panel opens under the view. */
export const STACK_UNDER_PX = 900;
export const PANEL_MIN_PX = 320;
/** The view keeps at least this much beside the panel. */
export const VIEW_KEEPS_PX = 480;
export const PANEL_SHARE = 0.4;
export const STACKED_SHARE = 0.45;
/** A stacked map keeps at least this height (the lead's call 2026-11-23, agent design, not ruled). */
export const STACKED_MIN_PX = 320;
/** The view keeps at least this much above a stacked panel. */
export const VIEW_KEEPS_STACKED_PX = 160;

export const isStacked = (boardWidth: number): boolean => boardWidth < STACK_UNDER_PX;

/**
 * The panel's widths beside the view: its least, its most and the one it opens at (40% of the board). The most is half
 * the board's width, so the view always keeps at least half (Matt 2026-11-25: "Square up to half the board's width,
 * then stop growing, so the timeline always keeps at least half"), and never more than the board less what the view keeps.
 */
export function panelWidths(boardWidth: number): { readonly min: number; readonly max: number; readonly opens: number } {
  const max = Math.max(PANEL_MIN_PX, Math.min(Math.round(boardWidth - VIEW_KEEPS_PX), Math.floor(boardWidth / 2)));
  return { max, min: PANEL_MIN_PX, opens: Math.min(max, Math.max(PANEL_MIN_PX, Math.round(boardWidth * PANEL_SHARE))) };
}

/** The panel's width: the kept one within the board's limits, else the one it opens at. */
export function panelWidth(boardWidth: number, kept: number | undefined): number {
  const { max, min, opens } = panelWidths(boardWidth);
  return kept === undefined ? opens : Math.min(max, Math.max(min, Math.round(kept)));
}

/**
 * The panel's width beside the view, with the map square (Matt 2026-11-25: "always be square"): the planner's own
 * width or the one it opens at, and never under the width at which the map is as wide as the board's fitted height
 * makes it tall (`square`; undefined until the panel is measured). The board's limits stand: the view keeps its
 * least width, so on a board too narrow for it the map stays taller than it is wide.
 */
export function panelWidthSquare(boardWidth: number, kept: number | undefined, square: number | undefined): number {
  const { max, min } = panelWidths(boardWidth);
  return Math.min(max, Math.max(min, panelWidth(boardWidth, kept), square === undefined ? 0 : Math.round(square)));
}

/**
 * The square map beside the view and the board's box. `fitted` is the box's height as the form fits it, `held` its
 * height now (taller while rows run past the view: boardSize.ts, grownHeight), `panel` the height of the panel's
 * column now and `needed` the panel's own height with the map as tall as it is wide (0 where the panel draws no
 * map: it then needs no height of its own, MapPanel, noMap). Answers the column's height at
 * the fitted height (`fits`), from which the panel finds its square width, and how much taller than that the panel
 * is (`over`: 0 where the column holds all of it). The box is not made taller for the map (Matt 2026-12-11: "Toolbar,
 * day header and map still stay in sight while you scroll"); how is agent design, not ruled: the panel slides in its
 * column by `over` at the end of the form's scroll (boardSize.ts, panelSlide).
 */
export function squareFit(sizes: { readonly fitted: number; readonly held: number; readonly panel: number; readonly needed: number }): { readonly over: number; readonly fits: number } {
  const fits = sizes.panel - (sizes.held - sizes.fitted);
  return { fits, over: Math.max(0, Math.round(sizes.needed - fits)) };
}

/**
 * How far the board has slid the panel's map up under its pinned rows, as a length on the box that slides (BoardApp
 * writes it with the slide; MapPanel reads it): what the map says of itself and its zoom buttons stand that far down
 * the square, so they stay in the part of the map that shows. Written only where the zoom buttons follow
 * (zoomFollows). Agent design, not ruled.
 */
export const MAP_SLID = "--chrona-map-slid";

/**
 * Whether the map's zoom buttons follow the part of the map that shows while the board slides the map up under the
 * panel's pinned rows, so they never show cut. The least of the map that shows is at the end of the slide: the
 * square's height (`square`) less how far it is then slid (`over`, squareFit). They follow where that strip holds the
 * whole group (`group`, its height) with its margin (`margin`) above and below it; where it does not, they do not
 * follow at all: they keep their place on the map and go under the pinned rows with it. Agent design, not ruled.
 */
export function zoomFollows(sizes: { readonly square: number; readonly over: number; readonly group: number; readonly margin: number }): boolean {
  return sizes.group > 0 && sizes.square - Math.max(0, sizes.over) >= sizes.group + 2 * Math.max(0, sizes.margin);
}

/** A stacked panel's heights: its least, its most and the one it opens at (45% of the board's body). */
export function panelHeights(bodyHeight: number): { readonly min: number; readonly max: number; readonly opens: number } {
  const max = Math.max(STACKED_MIN_PX, Math.round(bodyHeight - VIEW_KEEPS_STACKED_PX));
  return { max, min: STACKED_MIN_PX, opens: Math.min(max, Math.max(STACKED_MIN_PX, Math.round(bodyHeight * STACKED_SHARE))) };
}

// ---------------------------------------------------------------- waits

/** The map file's first read ends here with "The map can’t be reached". */
export const MAP_LOAD_TIMEOUT_MS = 20_000;
