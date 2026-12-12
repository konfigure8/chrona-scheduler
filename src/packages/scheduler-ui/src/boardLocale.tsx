import * as React from "react";

import type { HourFormat } from "./timeAxis";

/**
 * The user's locale for numbers on the board (hours, counts, money):
 * the culture of the user's Power Apps language, which the host reads
 * from `context.userSettings.languageId` at the boundary, as it reads the
 * strings for that language. Absent = the browser's own.
 */
const LANGUAGE_LOCALES: Readonly<Record<number, string>> = {
  1031: "de-DE",
  1033: "en-US",
  1036: "fr-FR",
  1040: "it-IT",
  1043: "nl-NL",
  1046: "pt-BR",
  2070: "pt-PT",
  3082: "es-ES",
};

/** The locale of a Power Apps language id the board ships; undefined for any other. */
export function localeForLanguage(languageId: number | undefined): string | undefined {
  return languageId === undefined ? undefined : LANGUAGE_LOCALES[languageId];
}

const BoardLocaleContext = React.createContext<string | undefined>(undefined);
// No default: a time written outside the provider would be a format nobody picked (AGENTS.md 0.1).
const BoardHourFormatContext = React.createContext<HourFormat | undefined>(undefined);

export function BoardLocaleProvider(props: {
  readonly children?: React.ReactNode;
  /** The board's hour format, as the host resolves it (resolveHourFormat): the scheduler's Time format setting. */
  readonly hourFormat: HourFormat;
  readonly locale?: string;
}): JSX.Element {
  return (
    <BoardLocaleContext.Provider value={props.locale}>
      <BoardHourFormatContext.Provider value={props.hourFormat}>
        {props.children}
      </BoardHourFormatContext.Provider>
    </BoardLocaleContext.Provider>
  );
}

/** The board's number locale; undefined formats in the browser's. */
export function useBoardLocale(): string | undefined {
  return React.useContext(BoardLocaleContext);
}

/**
 * The board's hour format for every time it writes. A component that writes a time outside BoardLocaleProvider is a
 * defect: it throws, never a borrowed format.
 */
export function useBoardHourFormat(): HourFormat {
  const format = React.useContext(BoardHourFormatContext);
  if (format === undefined) {
    throw new Error("useBoardHourFormat needs BoardLocaleProvider above it");
  }
  return format;
}
