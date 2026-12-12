import { DARK, type Flavor, LIGHT } from "@protomaps/basemaps";
import { CenteredTextSymbolizer, type Feature, type LabelRule, labelRules, LineLabelSymbolizer, type PaintRule, paintRules, ShieldSymbolizer } from "protomaps-leaflet";

/*
 * The map's style (brief S17, "The map", Style): settings passed to the add-on, light and dark, as tuned and compared
 * on 2026-11-23 (Matt: "look real good and we can make it better"). The map file does not change with the style. With
 * the route colours (boardMapPanel.ts) these are the board's only hex values: a map's ground is not a Fluent token.
 */

const FONT = '"Segoe UI", system-ui, sans-serif';

const LIGHT_TUNE: Partial<Flavor> = {
  aerodrome: "#e9eaec",
  background: "#dfe5e8",
  beach: "#f1eedf",
  boundaries: "#b9b9b9",
  buildings: "#dcdcda",
  city_label: "#33383d",
  city_label_halo: "#f3f3f1",
  earth: "#f3f3f1",
  highway: "#ffffff",
  highway_casing_early: "#c8c8c8",
  highway_casing_late: "#c8c8c8",
  hospital: "#f0ecec",
  industrial: "#ebedee",
  link: "#ffffff",
  link_casing: "#d2d2d2",
  major: "#ffffff",
  major_casing_early: "#cfcfcf",
  major_casing_late: "#cfcfcf",
  military: "#ebebeb",
  minor_a: "#ffffff",
  minor_b: "#ffffff",
  minor_casing: "#d9d9d9",
  minor_service: "#fafafa",
  minor_service_casing: "#d9d9d9",
  ocean_label: "#7b8c99",
  other: "#fafafa",
  park_a: "#e6eee3",
  park_b: "#d5e5d1",
  pedestrian: "#efefec",
  pier: "#ececec",
  railway: "#c3c8cb",
  roads_label_major: "#4a4f55",
  roads_label_major_halo: "#ffffff",
  roads_label_minor: "#62676d",
  roads_label_minor_halo: "#ffffff",
  runway: "#f6f6f8",
  sand: "#f0eee6",
  school: "#f0eeea",
  scrub_a: "#e8eee6",
  scrub_b: "#d7e5d3",
  subplace_label: "#5d636a",
  subplace_label_halo: "#f3f3f1",
  water: "#c6d2d9",
  wood_a: "#e6eee3",
  wood_b: "#d0e2cc",
  zoo: "#e3ece6",
};

const DARK_TUNE: Partial<Flavor> = {
  city_label: "#d5d9dd",
  city_label_halo: "#1f1f1f",
  roads_label_major: "#b4bac0",
  roads_label_major_halo: "#1f1f1f",
  roads_label_minor: "#9aa0a6",
  roads_label_minor_halo: "#1f1f1f",
  subplace_label: "#aeb4ba",
  subplace_label_halo: "#1f1f1f",
};

const SHIELD = { dark: { background: "#4a4f55", fill: "#e6e6e6" }, light: { background: "#ffffff", fill: "#3c4043" } } as const;

export interface MapStyle {
  /** The ground under the tiles while they load. */
  readonly ground: string;
  /** What a stop's ring and a line's casing take, so both part from the roads: white on the light map, the land's colour on the dark one. */
  readonly ring: string;
  /** A route before the run, in review: a neutral dotted line, Fluent's neutral foreground 2 of the theme. */
  readonly before: string;
  readonly paintRules: PaintRule[];
  readonly labelRules: LabelRule[];
}

const kind = (feature: Feature): unknown => feature.props.kind;

/**
 * The style for a theme. `lang` is the language of the map's own labels where the file holds the name in it
 * ("name:de"); a place without one is written with its local name.
 */
export function mapStyle(dark: boolean, lang: string): MapStyle {
  const flavor: Flavor = { ...(dark ? DARK : LIGHT), ...(dark ? DARK_TUNE : LIGHT_TUNE) };
  const names = [`name:${lang}`, "name"];
  const shield = dark ? SHIELD.dark : SHIELD.light;
  // The add-on's own labels, less its road names: the three rules below draw those.
  const base = labelRules(flavor, lang).filter((rule) => rule.dataLayer !== "roads");
  const places: LabelRule[] = [
    {
      dataLayer: "places",
      filter: (_zoom, feature) => ["neighbourhood", "macrohood"].includes(kind(feature) as string),
      minzoom: 12,
      symbolizer: new CenteredTextSymbolizer({ fill: flavor.subplace_label, font: `500 13px ${FONT}`, labelProps: names, lineHeight: 1.4, stroke: flavor.subplace_label_halo, width: 3 }),
    },
  ];
  const shields: LabelRule[] = [
    {
      dataLayer: "roads",
      filter: (_zoom, feature) => ["highway", "major_road"].includes(kind(feature) as string) && typeof feature.props.ref === "string" && feature.props.ref.length > 0 && feature.props.ref.length <= 4,
      minzoom: 11,
      symbolizer: new ShieldSymbolizer({ background: shield.background, fill: shield.fill, font: `600 10px ${FONT}`, labelProps: ["ref"], padding: 3 }),
    },
  ];
  const roads: LabelRule[] = [
    {
      dataLayer: "roads",
      filter: (_zoom, feature) => ["minor_road", "other"].includes(kind(feature) as string),
      minzoom: 15,
      symbolizer: new LineLabelSymbolizer({ fill: flavor.roads_label_minor, font: `500 11px ${FONT}`, labelProps: names, repeatDistance: 300, stroke: flavor.roads_label_minor_halo, textTransform: "uppercase", width: 3 }),
    },
    {
      dataLayer: "roads",
      filter: (_zoom, feature) => ["highway", "major_road"].includes(kind(feature) as string),
      minzoom: 12,
      symbolizer: new LineLabelSymbolizer({ fill: flavor.roads_label_major, font: `600 12px ${FONT}`, labelProps: names, repeatDistance: 350, stroke: flavor.roads_label_major_halo, textTransform: "uppercase", width: 3 }),
    },
  ];
  return { before: dark ? "#d6d6d6" : "#424242", ground: flavor.background, ring: dark ? flavor.earth : "#ffffff", labelRules: [...base, ...places, ...shields, ...roads], paintRules: paintRules(flavor) };
}
