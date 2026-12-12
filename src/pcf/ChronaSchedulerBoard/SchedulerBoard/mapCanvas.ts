import Point from "@mapbox/point-geometry";
import * as L from "leaflet/dist/leaflet-src.esm.js";
import type { PMTiles } from "pmtiles";
import { Labelers, paint, type PreparedTile, sourcesToViews } from "protomaps-leaflet";

import type { MapPoint } from "./boardDetails";
import { FIT_MS, wheelDoes } from "./boardMapPanel";
import { beforeLineLook, LINE_PX, lineLook } from "./boardRoadLines";
import type { MapStyle } from "./mapStyle";

/*
 * The map itself (Matt 2026-11-23: "let's go with our own hosted file"): Leaflet 1.9.4 drawing Chrona's own Protomaps
 * file with the add-on's painter and labeller (protomaps-leaflet 5.1.0). One MapCanvas is one board's map: it lives in
 * the container it is given, every listener is on that container or on its own Leaflet map, and `destroy` removes
 * them all (AGENTS.md 12 (b): several boards can share a page). It keeps no global: Leaflet is imported as a module
 * (leaflet-esm.d.ts), and the add-on's own layer, which reads `window.L`, is not used: the layer below is Leaflet's
 * GridLayer with the add-on's exported painter, and it reports a tile it could not read (the add-on's logs it and
 * draws on).
 *
 * MapPanel.tsx owns what is drawn and when the map moves (boardMapPanel.ts); this file only does it.
 */

/** The add-on draws at double resolution, so text is sharp at 100% to 150% screen scaling ("The map", Sharpness). */
const PIXEL_RATIO = 2;
const TILE_PX = 256;
/** Labels reach this far into the neighbouring tiles. */
const LABEL_REACH_PX = 16;
const LABELLED_TILES = 16;
/** A fit keeps the marks this far from the map's edge, and goes no closer than street level. */
const FIT_PADDING_PX = 36;
const FIT_MAX_ZOOM = 15;
/** A fit keeps room for a card or tags only while this much of the map is left for what it fits. */
const FIT_KEEPS_PX = 160;
const STREET_ZOOM = 16;
/** After a fit's own time, this long more before the next fit: Leaflet's zoom has ended by then. */
const FIT_SETTLES_MS = 150;
/** Marks at one place stand side by side, each this far from the one before: every one drawn can be seen, and its middle takes the click. */
const SAME_PLACE_STEP_PX = 16;
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
/** A finger held still on a mark this long asks for its menu; it may move this far meanwhile. */
const LONG_PRESS_MS = 550;
const LONG_PRESS_SLACK_PX = 10;
/** After a long press, the click and the browser's own menu event that follow it are not a second ask. */
const LONG_PRESS_SETTLES_MS = 900;

interface TileCanvas extends HTMLCanvasElement {
  key?: string;
}

/** The parts of Leaflet's GridLayer the layer reads to draw a tile again, as the add-on's own layer does. */
interface GridInternals {
  _map?: L.Map;
  _tiles: Record<string, { el: TileCanvas }>;
  _wrapCoords(coords: L.Coords): L.Coords;
  _keyToTileCoords(key: string): L.Coords;
  _tileCoordsToKey(coords: L.Coords): string;
}

type Grid = L.GridLayer & GridInternals;

const aborted = (cause: unknown): boolean => typeof cause === "object" && cause !== null && (cause as { name?: unknown }).name === "AbortError";

/** The file's tiles as a Leaflet layer in a style. A tile whose data can't be read is reported once to `failed`: nothing is drawn in its place. */
function tileLayer(file: PMTiles, style: MapStyle, failed: (cause: unknown) => void): L.GridLayer {
  const views = sourcesToViews({ url: file });
  const scratch = document.createElement("canvas").getContext("2d");
  if (!scratch) {
    throw new Error("The browser gives no 2D canvas to draw the map on.");
  }
  let lastZoom: number | undefined;
  // The layer, once made: the painter below reads it, and is called only by it.
  const made: { layer?: Grid } = {};
  const draw = async (coords: L.Coords, canvas: TileCanvas, key: string): Promise<void> => {
    lastZoom = coords.z;
    const prepared = new Map<string, PreparedTile[]>();
    for (const [name, view] of views) {
      prepared.set(name, [await view.getDisplayTile(coords)]);
    }
    const current = (): boolean => canvas.key === key && lastZoom === coords.z;
    if (!current()) {
      return;
    }
    labelers.add(coords.z, prepared);
    if (!current() || !made.layer?._map) {
      return;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("The browser gives no 2D canvas to draw the map on.");
    }
    canvas.width = TILE_PX * PIXEL_RATIO;
    canvas.height = TILE_PX * PIXEL_RATIO;
    context.setTransform(PIXEL_RATIO, 0, 0, PIXEL_RATIO, 0, 0);
    context.fillStyle = style.ground;
    context.fillRect(0, 0, TILE_PX, TILE_PX);
    const box = { maxX: TILE_PX * (coords.x + 1) + LABEL_REACH_PX, maxY: TILE_PX * (coords.y + 1) + LABEL_REACH_PX, minX: TILE_PX * coords.x - LABEL_REACH_PX, minY: TILE_PX * coords.y - LABEL_REACH_PX };
    paint(context, coords.z, prepared, labelers.getIndex(coords.z) ?? null, style.paintRules, box, new Point(TILE_PX * coords.x, TILE_PX * coords.y), false);
  };
  const drawOrReport = (coords: L.Coords, canvas: TileCanvas, key: string): Promise<boolean> =>
    draw(coords, canvas, key).then(
      () => true,
      (cause: unknown) => {
        // A read the layer itself gave up (the tile left the view) is no failure.
        if (!aborted(cause)) {
          failed(cause);
        }
        return false;
      },
    );
  // A label that reaches into a tile already drawn: that tile is drawn again with it.
  const labelers = new Labelers(scratch, style.labelRules, LABELLED_TILES, (keys) => {
    const layer = made.layer;
    if (!layer) {
      return;
    }
    for (const held of Object.keys(layer._tiles)) {
      const coords = layer._wrapCoords(layer._keyToTileCoords(held));
      const key = layer._tileCoordsToKey(coords);
      const tile = layer._tiles[held];
      if (tile && keys.has(key)) {
        void drawOrReport(coords, tile.el, key);
      }
    }
  });
  const Layer = L.GridLayer.extend({
    createTile(this: Grid, coords: L.Coords, drawn: L.DoneCallback): HTMLElement {
      const canvas: TileCanvas = L.DomUtil.create("canvas", "leaflet-tile");
      const key = this._tileCoordsToKey(coords);
      canvas.key = key;
      void drawOrReport(coords, canvas, key).then((ok) => drawn(ok ? undefined : new Error("The map tile was not drawn."), canvas));
      return canvas;
    },
  }) as new (options: L.GridLayerOptions) => Grid;
  const layer = new Layer({ maxZoom: MAX_ZOOM, minZoom: MIN_ZOOM });
  made.layer = layer;
  // A tile that leaves the map gives its canvas memory back at once.
  layer.on("tileunload", (event: L.TileEvent) => {
    const canvas = event.tile as unknown as TileCanvas;
    canvas.key = undefined;
    canvas.width = 0;
    canvas.height = 0;
  });
  return layer;
}

/** One mark on the map: the panel builds its element and says where it goes. */
export interface CanvasMark {
  /** Stable for the same thing drawn the same way: a mark whose key and look are unchanged keeps its element. */
  readonly key: string;
  /** What decides its look: the element is made again only when this changes. */
  readonly look: string;
  readonly point: MapPoint;
  readonly sizePx: number;
  /** Which marks it is drawn over (MARK_ORDER): a higher one is over a lower one, wherever the two stand. */
  readonly order: number;
  readonly element: () => HTMLElement;
}

/** A leg of a route's road line: the points of the road between two places, in the route's colour. */
export interface CanvasLine {
  /** Stable for the same leg of the same route and stops. */
  readonly key: string;
  readonly row: string;
  /** Latitude, then longitude: two points or more (a leg between two stops at one place has one, and is not drawn). */
  readonly points: readonly (readonly [number, number])[];
  readonly color: string;
  /** At full strength, or quiet beside the rows in focus. */
  readonly strength: "strong" | "quiet";
  /** The trip home after the day's last stop: dashed, at the same width and colour (boardRoadLines.ts, lineLook). */
  readonly home: boolean;
  /** In review, a leg of the route before the run: dotted and neutral, under every other line (boardRoadLines.ts, beforeLineLook). */
  readonly before?: boolean;
}

/* A line's widths, opacities and the trip home's dash: lineLook in boardRoadLines.ts. */

/**
 * Unscheduled work under the start and end places, those under a stop before the run (review), those under the stops,
 * the selected mark over all; a quiet row's
 * marks under every mark at full strength. Each step is more than a map is tall, which is what Leaflet orders marks
 * by otherwise.
 */
export const MARK_ORDER = { end: -4000, quietEnd: -7000, quietStop: -6000, selected: 4000, stop: 0, unscheduled: -8000, was: -2000 } as const;

export interface CanvasEvents {
  /** The pointer, or the keyboard's focus, is on a mark, and has left it. */
  readonly markEnter: (key: string, element: HTMLElement) => void;
  readonly markLeave: (key: string) => void;
  /** The pointer moves on a mark. */
  readonly markOver: (key: string, element: HTMLElement) => void;
  /** A click or a tap on a mark. `several`: Ctrl was held (Cmd on a Mac). */
  readonly markClick: (key: string, element: HTMLElement, several: boolean) => void;
  /** The mark's menu is asked for: a right-click, the menu key or Shift+F10 on it, a long press. `at` is where it opens, on the page. */
  readonly markMenu: (key: string, element: HTMLElement, at: { readonly clientX: number; readonly clientY: number }) => void;
  /** A key pressed on the map (`mark` undefined) or on a mark. True: the panel took it, and the map does nothing with it. */
  readonly key: (event: KeyboardEvent, mark: string | undefined) => boolean;
  readonly markDoubleClick: (key: string) => void;
  /** The pointer is on a line, moves on it, and has left it. `at` is where, on the page. */
  readonly lineEnter: (key: string, at: { readonly clientX: number; readonly clientY: number }) => void;
  readonly lineOver: (key: string, at: { readonly clientX: number; readonly clientY: number }) => void;
  readonly lineLeave: (key: string) => void;
  /** A click or a tap on a line. `several`: Ctrl was held (Cmd on a Mac). */
  readonly lineClick: (key: string, at: { readonly clientX: number; readonly clientY: number }, several: boolean) => void;
  /** A line's menu is asked for: a right-click on it. */
  readonly lineMenu: (key: string, at: { readonly clientX: number; readonly clientY: number }) => void;
  /** A click on the map where no mark is. */
  readonly groundClick: () => void;
  /** The map's view changed, by the planner or by the map itself: what is anchored to a mark follows. */
  readonly viewChanged: () => void;
  /** The planner moved the map: a drag, a zoom, the wheel, a double-click, the keyboard. */
  readonly moved: () => void;
  /** The wheel turned over a map not yet clicked: the page scrolls, and the panel shows its hint. */
  readonly wheelPassed: () => void;
  /** A tile of the map file could not be read. */
  readonly tileFailed: (cause: unknown) => void;
}

export class MapCanvas {
  private readonly map: L.Map;
  private layer: L.GridLayer;
  private readonly marks = new Map<string, { readonly marker: L.Marker; look: string; element: HTMLElement }>();
  private lines: L.Polyline[] = [];
  /** What the lines drawn now were made from: the same again draws nothing. */
  private linesDrawn = "";
  /** The planner has clicked or dragged in the map and the pointer has not left it: the wheel zooms. */
  private engaged = false;
  private readonly stops: (() => void)[] = [];
  private failed = false;
  /** Leaflet is in a zoom animation, which ends at its own target whatever is asked meanwhile: a fit asked for then waits for its end. */
  private zooming = false;
  private waiting: { readonly places: readonly MapPoint[]; readonly instant: boolean } | undefined;
  /** An animated fit of the map's own is under way until this timer ends (Leaflet starts its zoom a frame after it is asked). */
  private fitting: ReturnType<typeof setTimeout> | undefined;
  /** A finger is down on a mark: the timer that makes it a long press. */
  private pressing: ReturnType<typeof setTimeout> | undefined;
  /** When the last long press asked for a menu. */
  private pressedAt = 0;

  public constructor(
    private readonly container: HTMLElement,
    private readonly file: PMTiles,
    style: MapStyle,
    private readonly events: CanvasEvents,
    private readonly reducedMotion: () => boolean,
    label: string,
  ) {
    this.map = L.map(container, {
      attributionControl: false,
      fadeAnimation: false,
      maxZoom: MAX_ZOOM,
      minZoom: MIN_ZOOM,
      // The wheel scrolls the page until the planner has clicked in the map (the wheel rule, below).
      scrollWheelZoom: false,
      zoomControl: false,
      // A fit fills the room it has, also in a short stacked panel.
      zoomDelta: 0.5,
      zoomSnap: 0.25,
    });
    container.setAttribute("aria-label", label);
    container.style.background = style.ground;
    this.layer = this.newLayer(style);
    this.map.on("dragstart", events.moved);
    this.map.on("dblclick", events.moved);
    this.map.on("click", events.groundClick);
    this.map.on("move zoom", events.viewChanged);
    this.map.on("zoomanim", () => {
      this.zooming = true;
    });
    this.map.on("zoomend", () => {
      this.zooming = false;
      this.fitWaiting();
    });
    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void, options?: AddEventListenerOptions): void => {
      container.addEventListener(type, handler, options);
      this.stops.push(() => container.removeEventListener(type, handler, options));
    };
    listen("pointerdown", () => {
      this.engaged = true;
      this.map.scrollWheelZoom.enable();
    });
    listen("pointerleave", () => {
      this.engaged = false;
      this.map.scrollWheelZoom.disable();
    });
    listen(
      "wheel",
      (event) => {
        if (wheelDoes(this.engaged, event.ctrlKey) === "page") {
          events.wheelPassed();
          return;
        }
        events.moved();
        if (!this.engaged) {
          // Ctrl with the wheel (a trackpad pinch arrives so) on a map not yet clicked: the map zooms, not the page.
          event.preventDefault();
          const at = this.map.mouseEventToLatLng(event);
          this.map.setZoomAround(at, this.map.getZoom() + (event.deltaY < 0 ? 1 : -1) * (Math.abs(event.deltaY) < 50 ? 0.5 : 1));
        }
      },
      { passive: false },
    );
    const markOf = (target: EventTarget | null): HTMLElement | undefined => (target instanceof HTMLElement ? (target.closest<HTMLElement>("[data-map-key]") ?? undefined) : undefined);
    listen("keydown", (event) => {
      const mark = markOf(event.target);
      if (events.key(event, mark?.dataset.mapKey)) {
        // The panel took the key: Leaflet, which listens on the document while the map has the focus, does not move the map.
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.target === container && ["+", "-", "=", "_", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
        events.moved();
      }
    });
    // The keyboard's focus on a mark shows what the pointer over it shows.
    listen("focusin", (event) => {
      const mark = markOf(event.target);
      if (mark?.dataset.mapKey !== undefined) {
        events.markEnter(mark.dataset.mapKey, mark);
      }
    });
    listen("focusout", (event) => {
      const mark = markOf(event.target);
      if (mark?.dataset.mapKey !== undefined) {
        events.markLeave(mark.dataset.mapKey);
      }
    });
    // A mark's menu: a right-click, the menu key and Shift+F10 on the mark (the browser's own event for each), and a long
    // press. The browser's menu shows on the empty map as everywhere.
    listen("contextmenu", (event) => {
      const mark = markOf(event.target);
      if (mark?.dataset.mapKey === undefined) {
        return;
      }
      event.preventDefault();
      if (Date.now() - this.pressedAt < LONG_PRESS_SETTLES_MS) {
        return;
      }
      // From the keyboard the event carries no pointer: the menu opens at the mark.
      const pointer = event.button === 2 || event.pointerType === "touch" || event.pointerType === "pen";
      const box = mark.getBoundingClientRect();
      events.markMenu(mark.dataset.mapKey, mark, pointer ? { clientX: event.clientX, clientY: event.clientY } : { clientX: box.left, clientY: box.bottom });
    });
    const endPress = (): void => {
      clearTimeout(this.pressing);
      this.pressing = undefined;
    };
    listen("pointerdown", (event) => {
      endPress();
      const mark = markOf(event.target);
      if (event.pointerType !== "touch" || mark?.dataset.mapKey === undefined) {
        return;
      }
      const key = mark.dataset.mapKey;
      const from = { clientX: event.clientX, clientY: event.clientY };
      const moved = (move: PointerEvent): void => {
        if (Math.hypot(move.clientX - from.clientX, move.clientY - from.clientY) > LONG_PRESS_SLACK_PX) {
          done();
        }
      };
      const done = (): void => {
        endPress();
        container.removeEventListener("pointermove", moved);
        container.removeEventListener("pointerup", done);
        container.removeEventListener("pointercancel", done);
      };
      container.addEventListener("pointermove", moved);
      container.addEventListener("pointerup", done);
      container.addEventListener("pointercancel", done);
      this.stops.push(done);
      this.pressing = setTimeout(() => {
        done();
        this.pressedAt = Date.now();
        events.markMenu(key, this.marks.get(key)?.element ?? mark, from);
      }, LONG_PRESS_MS);
    });
  }

  private newLayer(style: MapStyle): L.GridLayer {
    const layer = tileLayer(this.file, style, (cause) => {
      // One report for a file that stopped answering, however many tiles were asked.
      if (!this.failed) {
        this.failed = true;
        this.events.tileFailed(cause);
      }
    });
    layer.addTo(this.map);
    return layer;
  }

  /** The light or the dark style: the tiles are drawn again; the marks stay. */
  public restyle(style: MapStyle): void {
    this.layer.remove();
    this.container.style.background = style.ground;
    this.layer = this.newLayer(style);
  }

  /** Whether the map has a view yet (it has none before its first fit). */
  public get placed(): boolean {
    try {
      this.map.getCenter();
      return true;
    } catch {
      return false;
    }
  }

  /** What the map draws. A mark whose key and look are unchanged keeps its element, so a tooltip or a card stays on it. */
  public draw(marks: readonly CanvasMark[]): void {
    const wanted = new Set(marks.map((mark) => mark.key));
    for (const [key, held] of this.marks) {
      if (!wanted.has(key)) {
        held.marker.remove();
        this.marks.delete(key);
      }
    }
    const atPlace = new Map<string, number>();
    for (const mark of marks) {
      const at: L.LatLngExpression = [mark.point.latitude, mark.point.longitude];
      // Its place among the marks at the same point: the first stands on the point, each next beside it.
      const place = `${mark.point.latitude},${mark.point.longitude}`;
      const nth = atPlace.get(place) ?? 0;
      atPlace.set(place, nth + 1);
      const look = `${mark.look}|${nth}`;
      const held = this.marks.get(mark.key);
      if (held && held.look === look) {
        held.marker.setLatLng(at);
        held.marker.setZIndexOffset(mark.order);
        continue;
      }
      const element = mark.element();
      element.dataset.mapKey = mark.key;
      // A mark drawn again while the keyboard is on it keeps the keyboard.
      const focused = held !== undefined && held.element === held.element.ownerDocument.activeElement;
      const icon = L.divIcon({ className: "", html: element, iconAnchor: [mark.sizePx / 2 - nth * SAME_PLACE_STEP_PX, mark.sizePx / 2], iconSize: [mark.sizePx, mark.sizePx] });
      if (held) {
        held.marker.setIcon(icon);
        held.marker.setLatLng(at);
        held.marker.setZIndexOffset(mark.order);
        held.look = look;
        held.element = element;
        if (focused) {
          element.focus({ preventScroll: true });
        }
        continue;
      }
      // The mark's own element takes the keyboard and names itself: Leaflet's wrapper stays out of the tab order.
      const marker = L.marker(at, { icon, keyboard: false, zIndexOffset: mark.order });
      const key = mark.key;
      const now = (): HTMLElement => this.marks.get(key)?.element ?? element;
      marker.on("mouseover", () => this.events.markEnter(key, now()));
      marker.on("mouseout", () => this.events.markLeave(key));
      // A mark drawn again under a resting pointer gets no "mouseover": the pointer's next move on it says it is there.
      marker.on("mousemove", () => this.events.markOver(key, now()));
      marker.on("click", (event: L.LeafletMouseEvent) => {
        // The click that ends a long press is the press's, not a tap.
        if (Date.now() - this.pressedAt >= LONG_PRESS_SETTLES_MS) {
          this.events.markClick(key, now(), event.originalEvent.ctrlKey || event.originalEvent.metaKey);
        }
      });
      marker.on("dblclick", () => this.events.markDoubleClick(key));
      marker.addTo(this.map);
      this.marks.set(key, { element, look, marker });
    }
  }

  /**
   * The road lines: every leg a line in its route's colour over a casing in the map's ground colour, so a line parts
   * from the roads under it. The quiet rows' lines lie under the others; within each, every casing lies under every
   * line, so one route's casing never cuts another's line. Over them all, a band a leg that takes the pointer. The
   * lines are under every mark (Leaflet's own order of its layers).
   */
  public drawLines(lines: readonly CanvasLine[], casing: string): void {
    const drawn = lines.filter((line) => line.points.length >= 2);
    const made = `${casing}|${drawn.map((line) => `${line.key}|${line.color}|${line.strength}|${line.home}|${line.before === true}|${line.points.length}`).join(";")}`;
    if (made === this.linesDrawn) {
      return;
    }
    this.linesDrawn = made;
    for (const line of this.lines) {
      line.remove();
    }
    this.lines = [];
    const add = (line: CanvasLine, layer: "casing" | "line" | "hit", options: L.PolylineOptions): L.Polyline => {
      const path = L.polyline(line.points.map((point): L.LatLngTuple => [point[0], point[1]]), { bubblingMouseEvents: false, interactive: layer === "hit", lineCap: "round", lineJoin: "round", ...options });
      // A line given to a map that has no view yet is added once the map has one: its element is named then.
      path.once("add", () => {
        const element = path.getElement();
        if (element) {
          element.setAttribute("data-map-line", layer);
          element.setAttribute("data-row", line.row);
          element.setAttribute("data-strength", line.strength);
          if (line.home) element.setAttribute("data-home", "true");
          if (line.before) element.setAttribute("data-before", "true");
          if (layer === "hit") element.setAttribute("data-leg", line.key);
        }
      });
      path.addTo(this.map);
      this.lines.push(path);
      return path;
    };
    // The routes before the run under every other line, then the quiet rows', then the strong rows'.
    const tiers = [drawn.filter((line) => line.before === true), drawn.filter((line) => line.before !== true && line.strength === "quiet"), drawn.filter((line) => line.before !== true && line.strength === "strong")];
    const look = (line: CanvasLine): ReturnType<typeof lineLook> => (line.before === true ? beforeLineLook() : lineLook(line.strength, line.home));
    for (const tier of tiers) {
      for (const line of tier) {
        add(line, "casing", { color: casing, ...look(line).casing });
      }
      for (const line of tier) {
        add(line, "line", { color: line.color, ...look(line).line });
      }
    }
    for (const line of tiers.flat()) {
      const key = line.key;
      const at = (event: L.LeafletMouseEvent): { clientX: number; clientY: number } => ({ clientX: event.originalEvent.clientX, clientY: event.originalEvent.clientY });
      const band = add(line, "hit", { opacity: 0, weight: LINE_PX.hit });
      band.on("mouseover", (event: L.LeafletMouseEvent) => this.events.lineEnter(key, at(event)));
      band.on("mousemove", (event: L.LeafletMouseEvent) => this.events.lineOver(key, at(event)));
      band.on("mouseout", () => this.events.lineLeave(key));
      band.on("click", (event: L.LeafletMouseEvent) => this.events.lineClick(key, at(event), event.originalEvent.ctrlKey || event.originalEvent.metaKey));
      band.on("contextmenu", (event: L.LeafletMouseEvent) => {
        event.originalEvent.preventDefault();
        this.events.lineMenu(key, at(event));
      });
    }
  }

  /** A mark's element as drawn now; undefined when the map draws no such mark. */
  public elementOf(key: string): HTMLElement | undefined {
    return this.marks.get(key)?.element;
  }

  private get animate(): boolean {
    return !this.reducedMotion() && this.placed;
  }

  /**
   * Room a fit keeps clear beside its padding: at the map's foot, a card that stands over its lower corner (review's
   * comparison); at its trailing edge, the tags that stand after marks (review's "to {resource}").
   */
  private footRoom = 0;
  private endRoom = 0;
  public keepClear(room: { readonly foot: number; readonly end: number }): void {
    this.footRoom = Math.max(0, Math.round(room.foot));
    this.endRoom = Math.max(0, Math.round(room.end));
  }

  /** Fits the places: at once the first time, in FIT_MS after, and at once when the browser asks for reduced motion. */
  public fit(places: readonly MapPoint[], instant = false): void {
    if (places.length === 0) {
      return;
    }
    if (this.zooming || this.fitting !== undefined) {
      // The last fit asked for wins.
      this.waiting = { instant, places };
      return;
    }
    const animate = !instant && this.animate;
    if (animate) {
      this.fitting = setTimeout(() => {
        this.fitting = undefined;
        this.fitWaiting();
      }, FIT_MS + FIT_SETTLES_MS);
    }
    const bounds = L.latLngBounds(places.map((one): L.LatLngTuple => [one.latitude, one.longitude]));
    // The map keeps the room a card at its foot and tags at its edge take, while it is large enough to give it.
    const foot = this.container.clientHeight - this.footRoom >= FIT_KEEPS_PX ? this.footRoom : 0;
    const end = this.container.clientWidth - this.endRoom >= FIT_KEEPS_PX ? this.endRoom : 0;
    this.map.fitBounds(bounds, { animate, duration: FIT_MS / 1000, maxZoom: FIT_MAX_ZOOM, paddingBottomRight: [FIT_PADDING_PX + end, FIT_PADDING_PX + foot], paddingTopLeft: [FIT_PADDING_PX, FIT_PADDING_PX] });
  }

  /** The fit that waited for a move of the map's own to end, if one did. */
  private fitWaiting(): void {
    if (this.zooming || this.fitting !== undefined) {
      return;
    }
    const waiting = this.waiting;
    this.waiting = undefined;
    if (waiting) {
      this.fit(waiting.places, waiting.instant);
    }
  }

  /** Moves the least that brings a place into view; a place in view moves nothing. */
  public reveal(point: MapPoint): void {
    if (!this.placed) {
      return;
    }
    this.map.panInside([point.latitude, point.longitude], { animate: this.animate, duration: FIT_MS / 1000, padding: [FIT_PADDING_PX, FIT_PADDING_PX] });
  }

  /** A double-click on a stop: to it, at street level. */
  public toStreet(point: MapPoint): void {
    this.map.setView([point.latitude, point.longitude], Math.max(this.map.getZoom(), STREET_ZOOM), { animate: this.animate });
  }

  /** Moves the map by this many pixels, across and down: what it shows moves the other way. */
  public panBy(x: number, y: number): void {
    if (this.placed && (x !== 0 || y !== 0)) {
      this.map.panBy([x, y], { animate: this.animate, duration: FIT_MS / 1000 });
    }
  }

  /** The keyboard's focus on the map itself. */
  public focus(): void {
    this.container.focus({ preventScroll: true });
  }

  public zoomBy(steps: 1 | -1): void {
    if (this.placed) {
      this.map.setZoom(this.map.getZoom() + steps);
    }
  }

  /** The container changed size: the map keeps its centre and zoom in the new size. */
  public resized(): void {
    this.map.invalidateSize({ animate: false });
  }

  public destroy(): void {
    clearTimeout(this.fitting);
    clearTimeout(this.pressing);
    for (const stop of this.stops) {
      stop();
    }
    this.marks.clear();
    this.map.remove();
  }
}
