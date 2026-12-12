import type { HourFormat } from "./timeAxis";

/**
 * A time of day in the board's hour format (the user's, from the host):
 * "07:30" and "18:00", or "7:30am" and "6pm", as the time axis writes its
 * hours.
 */
export function formatClock(date: Date, format: HourFormat): string {
  const hours = date.getHours();
  const minutes = date.getMinutes().toString().padStart(2, "0");
  if (format === "24") {
    return `${hours.toString().padStart(2, "0")}:${minutes}`;
  }
  const twelveHour = hours % 12 === 0 ? 12 : hours % 12;
  return `${twelveHour}${minutes === "00" ? "" : `:${minutes}`}${hours < 12 ? "am" : "pm"}`;
}

/**
 * A shift's times in the board's hour format, compact (Matt 2026-11-20, "compact is better"): "18:00-23:00", or
 * "6pm-11:30pm". The separator is a hyphen; a line that must not break between the times passes the no-break hyphen.
 */
export function formatClockRange(start: Date, end: Date, format: HourFormat, separator: "-" | "‑" = "-"): string {
  return `${formatClock(start, format)}${separator}${formatClock(end, format)}`;
}

/**
 * A work item's day and times as a narrow list writes them (ui-gate 2026-11-20, finding 1): the day keeps its own
 * spaces as no-break spaces and the times take the no-break hyphen, so the one place a line can break is between the
 * day and the times. The caller joins the two with a normal space.
 */
export function dayAndClockRange(day: string, start: Date, end: Date, format: HourFormat): { readonly day: string; readonly range: string } {
  return { day: day.replace(/ /g, " "), range: formatClockRange(start, end, format, "‑") };
}
