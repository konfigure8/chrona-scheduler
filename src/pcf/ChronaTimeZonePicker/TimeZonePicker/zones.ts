import catalog from "./timeZones.json";

/**
 * The time zone names Chrona accepts (F46 Sites): the shared catalogue
 * of tz database names, each with the Windows zone a plug-in uses to
 * convert times in the sandbox. Workforce plug-ins refuse a name that is
 * not in it, so a site's zone always comes from this list.
 */
const CATALOG = catalog as {
  zones: Record<string, string>;
  offered: string[];
  countries: Record<string, string>;
};

export const ZONE_NAMES: readonly string[] = Object.keys(CATALOG.zones);

/**
 * The names the list offers: the current name of each country's zones
 * (the tz database's zone.tab), plus UTC. Old aliases such as
 * Asia/Calcutta or Europe/Kiev stay accepted but are not offered.
 */
export const OFFERED_ZONES: readonly string[] = CATALOG.offered;

export interface ZoneOption {
  /** The tz database name that is saved, such as Australia/Sydney. */
  readonly id: string;
  /** The city the zone is named after, such as Sydney. */
  readonly city: string;
  /** The zone's country in the user's language, such as Australia; empty for UTC. */
  readonly country: string;
  /** The standard offset from UTC in minutes, without daylight saving. */
  readonly offset: number;
  /** One line, as Microsoft's own time zone lists write it: (UTC+10:00) Sydney, Australia. */
  readonly label: string;
  /** What typing matches: what the line shows (city and country) and the tz name. */
  readonly search: string;
}

/** The catalogue's own spelling of a name, matched without regard to case; undefined when it is not listed. */
export function listedZone(name: string): string | undefined {
  const wanted = name.trim().toLowerCase();
  return ZONE_NAMES.find((zone) => zone.toLowerCase() === wanted);
}

/** The city a zone is named after: its last part, underscores as spaces (America/Argentina/Buenos_Aires is Buenos Aires). */
export function zoneCity(id: string): string {
  const last = id.split("/").pop() ?? id;
  return last.replace(/_/g, " ");
}

/** The zone's generic name in a language (Australian Eastern Time, Ostaustralische Zeit); the id when the browser has none. */
export function zoneName(id: string, locale: string): string {
  return part(id, locale, "longGeneric", new Date()) ?? id;
}

function part(id: string, locale: string, style: "long" | "longGeneric" | "longOffset", at: Date): string | undefined {
  try {
    return new Intl.DateTimeFormat(locale, { timeZone: id, timeZoneName: style })
      .formatToParts(at)
      .find((entry) => entry.type === "timeZoneName")?.value;
  } catch {
    return undefined;
  }
}

/** Minutes from UTC at a moment, read from Intl's long offset (GMT+10:00, GMT-03:30, GMT). */
function offsetAt(id: string, at: Date): number {
  const text = part(id, "en-US", "longOffset", at) ?? "GMT";
  const match = /GMT([+\-−])(\d{1,2})(?::?(\d{2}))?/.exec(text);
  if (!match) {
    return 0;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === "+" ? minutes : -minutes;
}

/** The standard offset: the smaller of a January and a July offset, so daylight saving never counts. */
export function standardOffset(id: string): number {
  const year = new Date().getUTCFullYear();
  return Math.min(offsetAt(id, new Date(Date.UTC(year, 0, 15))), offsetAt(id, new Date(Date.UTC(year, 6, 15))));
}

/** (UTC+10:00), (UTC-03:30), (UTC+00:00); UTC itself is (UTC). */
export function formatOffset(minutes: number, id?: string): string {
  if (id === "UTC") {
    return "(UTC)";
  }
  const sign = minutes < 0 ? "-" : "+";
  const absolute = Math.abs(minutes);
  const hours = String(Math.floor(absolute / 60)).padStart(2, "0");
  return `(UTC${sign}${hours}:${String(absolute % 60).padStart(2, "0")})`;
}

const regionNames = new Map<string, Intl.DisplayNames | undefined>();

function countryName(code: string | undefined, locale: string): string {
  if (!code) {
    return "";
  }
  if (!regionNames.has(locale)) {
    try {
      regionNames.set(locale, new Intl.DisplayNames([locale], { type: "region" }));
    } catch {
      regionNames.set(locale, undefined);
    }
  }
  return regionNames.get(locale)?.of(code) ?? code;
}

export function zoneOption(id: string, locale: string): ZoneOption {
  const city = zoneCity(id);
  const country = countryName(CATALOG.countries[id], locale);
  const offset = standardOffset(id);
  // UTC reads as its own name (Coordinated Universal Time, Koordinierte Weltzeit).
  const place = id === "UTC" ? part(id, locale, "long", new Date()) ?? id : country && country !== city ? `${city}, ${country}` : city;
  return {
    city,
    country,
    id,
    label: `${formatOffset(offset, id)} ${place}`,
    offset,
    search: fold(`${place} ${country} ${id}`),
  };
}

/**
 * The zones the list offers, by standard offset from UTC and then by
 * city, as Microsoft's own time zone lists order them. A saved value
 * outside that set still gets its own entry, so it stays shown. With a
 * country (the region's, F122 Site region and holiday calendar pickers),
 * only that country's zones are offered.
 */
export function zoneOptions(locale: string, current?: string, country?: string): ZoneOption[] {
  const ids = OFFERED_ZONES.filter((id) => !country || CATALOG.countries[id] === country);
  if (current && !ids.includes(current)) {
    ids.push(current);
  }
  const collator = new Intl.Collator(locale, { sensitivity: "base" });
  return ids
    .map((id) => zoneOption(id, locale))
    .sort((a, b) => a.offset - b.offset || collator.compare(a.city, b.city) || collator.compare(a.id, b.id));
}

/** The country of a zone (Europe/Berlin is DE); undefined for UTC and zones of no country. */
export function zoneCountry(id: string): string | undefined {
  return CATALOG.countries[id];
}

/** The country of a region code (DE-BY is DE); undefined when the text is not a region code. */
export function regionCountry(region: string | null | undefined): string | undefined {
  const match = /^([A-Z]{2})(?:-[A-Z0-9]{1,3})?$/.exec((region ?? "").trim().toUpperCase());
  return match ? match[1] : undefined;
}

/** The one zone a country offers (DE is Europe/Berlin); undefined when it offers none or several. */
export function onlyZone(country: string): string | undefined {
  const zones = OFFERED_ZONES.filter((id) => CATALOG.countries[id] === country);
  return zones.length === 1 ? zones[0] : undefined;
}

function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/_/g, " ").toLowerCase();
}

/** The options a typed text matches: by city, country or tz name, ignoring case, accents and underscores. */
export function filterZones(options: readonly ZoneOption[], query: string): ZoneOption[] {
  const words = fold(query).split(/[\s/,]+/).filter(Boolean);
  if (words.length === 0) {
    return [...options];
  }
  return options.filter((option) => words.every((word) => option.search.includes(word)));
}

/** The Dataverse language codes Chrona ships, as the locale tags Intl reads. */
const LOCALES: Record<number, string> = {
  1031: "de-DE",
  1033: "en-US",
  1036: "fr-FR",
  1040: "it-IT",
  1043: "nl-NL",
  1046: "pt-BR",
  2070: "pt-PT",
  3082: "es-ES",
};

export function localeFor(languageId: number | undefined): string {
  return (languageId !== undefined && LOCALES[languageId]) || "en-US";
}
