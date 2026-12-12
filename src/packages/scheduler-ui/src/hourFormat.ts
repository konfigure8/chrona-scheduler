import type { SchedulerStrings } from "./stringResources";
import type { HourFormat } from "./timeAxis";

/**
 * The scheduler's Time format setting (chr_chronaschedulercalendar.chr_timeformat): each user's Power Apps format
 * (the default, Matt 2026-11-20: "by default use power apps format but allow override"), or 12-hour or 24-hour for
 * everyone who opens the board.
 */
export type TimeFormatSetting = "user" | HourFormat;

/** chr_timeformat's choice values (pinned): 1 each user's Power Apps format, 2 12-hour, 3 24-hour. */
export const TIME_FORMAT_CHOICE: Readonly<Record<TimeFormatSetting, number>> = { "12": 2, "24": 3, user: 1 };

/**
 * The setting from the column's raw value. Empty is the column's default, each user's format; a dataset hands a
 * choice back as text ("2"), the Web API as a number. Any other value is a code the board does not know: "unknown",
 * never one of the formats (AGENTS.md 0.1).
 */
export function timeFormatFromChoice(raw: unknown): TimeFormatSetting | "unknown" {
  if (raw === null || raw === undefined || raw === "") {
    return "user";
  }
  const value = typeof raw === "number" ? raw : typeof raw === "string" && /^\d+$/.test(raw.trim()) ? Number(raw.trim()) : Number.NaN;
  const found = (Object.keys(TIME_FORMAT_CHOICE) as TimeFormatSetting[]).find((setting) => TIME_FORMAT_CHOICE[setting] === value);
  return found ?? "unknown";
}

/**
 * The hour format of a Power Apps short time pattern (userSettings.dateFormattingInfo.shortTimePattern): a pattern
 * with h is the 12-hour clock, as "h:mm tt" is; one with H the 24-hour clock. Quoted literals do not count. A pattern
 * that is not there, or names neither, is undefined: the user's format could not be read.
 */
export function hourFormatOfPattern(shortTimePattern: unknown): HourFormat | undefined {
  if (typeof shortTimePattern !== "string" || shortTimePattern.trim() === "") {
    return undefined;
  }
  const pattern = shortTimePattern.replace(/'[^']*'/g, "");
  return pattern.includes("h") ? "12" : pattern.includes("H") ? "24" : undefined;
}

/** The short time pattern of the platform's dateFormattingInfo, which hands it in either spelling. */
export function shortTimePatternOf(dateFormattingInfo: unknown): unknown {
  if (typeof dateFormattingInfo !== "object" || dateFormattingInfo === null) {
    return undefined;
  }
  const info = dateFormattingInfo as { readonly ShortTimePattern?: unknown; readonly shortTimePattern?: unknown };
  return info.shortTimePattern ?? info.ShortTimePattern;
}

/** What could not be read to resolve the board's hour format: the setting's code, or the user's Power Apps pattern. */
export type HourFormatUnread = "pattern" | "setting";

/**
 * The board's hour format: the format the setting names, or, for each user's format, the one the user's Power Apps
 * short time pattern names. When the setting is a code the board does not know ("setting"), or the user's pattern
 * cannot be read ("pattern"), there is no format: `unread` names the failure, and the host shows BoardFailure in the
 * board's place, never times in a format nobody picked (AGENTS.md 0.1).
 */
export type BoardHourFormat =
  | { readonly format: HourFormat; readonly unread?: undefined }
  | { readonly format?: undefined; readonly unread: HourFormatUnread };

export function resolveHourFormat(setting: TimeFormatSetting | "unknown", dateFormattingInfo: unknown): BoardHourFormat {
  if (setting === "unknown") {
    return { unread: "setting" };
  }
  if (setting !== "user") {
    return { format: setting };
  }
  const format = hourFormatOfPattern(shortTimePatternOf(dateFormattingInfo));
  return format ? { format } : { unread: "pattern" };
}

/**
 * The failure's sentence: what could not be read and what to do (BoardFailure shows it). A viewer who can open
 * Scheduler settings is told to pick a format there; one who cannot is told whom to ask, never an action they cannot
 * take. The pattern case also says what every user can do: set their own format in Power Apps.
 */
export function hourFormatUnreadText(
  unread: HourFormatUnread,
  canOpenSettings: boolean,
  strings: Pick<
    SchedulerStrings,
    | "timeFormatPatternUnread"
    | "timeFormatPatternUnreadAskAdmin"
    | "timeFormatSettingUnread"
    | "timeFormatSettingUnreadAskAdmin"
  >,
): string {
  if (unread === "setting") {
    return canOpenSettings ? strings.timeFormatSettingUnread : strings.timeFormatSettingUnreadAskAdmin;
  }
  return canOpenSettings ? strings.timeFormatPatternUnread : strings.timeFormatPatternUnreadAskAdmin;
}

/** The cause in the browser console, beside the failure the board shows. */
export function logHourFormatUnread(unread: HourFormatUnread, dateFormattingInfo: unknown): void {
  if (unread === "setting") {
    console.error("[chrona] the scheduler's Time format (chr_timeformat) holds a value the board does not know");
  } else {
    console.error("[chrona] the user's Power Apps short time pattern could not be read", dateFormattingInfo);
  }
}
