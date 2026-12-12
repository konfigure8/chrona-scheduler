import * as assert from "node:assert/strict";

import { hourFormatOfPattern, hourFormatUnreadText, resolveHourFormat, TIME_FORMAT_CHOICE, timeFormatFromChoice } from "../src/hourFormat";
import { defaultSchedulerStrings } from "../src/stringResources";

// The setting's pinned choice values; empty is the column's default, each user's format.
assert.equal(timeFormatFromChoice(TIME_FORMAT_CHOICE.user), "user");
assert.equal(timeFormatFromChoice(2), "12");
assert.equal(timeFormatFromChoice(3), "24");
assert.equal(timeFormatFromChoice("2"), "12", "a dataset hands a choice back as text");
assert.equal(timeFormatFromChoice(null), "user", "no value: the column's default");
assert.equal(timeFormatFromChoice(undefined), "user");
assert.equal(timeFormatFromChoice(7), "unknown", "a code the board does not know is never a format");
assert.equal(timeFormatFromChoice("12-hour"), "unknown");

// The user's Power Apps short time pattern.
assert.equal(hourFormatOfPattern("h:mm tt"), "12", "en-US");
assert.equal(hourFormatOfPattern("HH:mm"), "24", "de-DE");
assert.equal(hourFormatOfPattern("H:mm"), "24", "es-ES");
assert.equal(hourFormatOfPattern("HH 'h' mm"), "24", "a quoted h is text");
assert.equal(hourFormatOfPattern(""), undefined, "no pattern: unread");
assert.equal(hourFormatOfPattern("mm:ss"), undefined, "a pattern with no hour: unread");
assert.equal(hourFormatOfPattern(undefined), undefined);

// The setting wins; each user's format reads the pattern in either spelling the platform hands.
const us = { shortTimePattern: "h:mm tt" };
const german = { ShortTimePattern: "HH:mm" };
assert.deepEqual(resolveHourFormat("user", us), { format: "12" });
assert.deepEqual(resolveHourFormat("user", german), { format: "24" });
assert.deepEqual(resolveHourFormat("12", german), { format: "12" }, "12-hour for everyone");
assert.deepEqual(resolveHourFormat("24", us), { format: "24" }, "24-hour for everyone");
assert.deepEqual(resolveHourFormat("12", undefined), { format: "12" }, "a picked format needs no pattern");

// A failure is named and gives no format at all, never a borrowed one (AGENTS.md 0.1).
assert.deepEqual(resolveHourFormat("user", undefined), { unread: "pattern" });
assert.deepEqual(resolveHourFormat("user", { shortTimePattern: "" }), { unread: "pattern" });
assert.deepEqual(resolveHourFormat("user", { shortTimePattern: "mm:ss" }), { unread: "pattern" });
assert.deepEqual(resolveHourFormat("unknown", us), { unread: "setting" }, "an unknown code fails even with a readable pattern");
assert.equal(resolveHourFormat("unknown", us).format, undefined);

// The failure the board shows in its place says what could not be read and what to do.
// By case and by whether the viewer can open Scheduler settings: never an action the viewer cannot take.
const s = defaultSchedulerStrings;
assert.equal(hourFormatUnreadText("setting", true, s), s.timeFormatSettingUnread);
assert.equal(hourFormatUnreadText("setting", false, s), s.timeFormatSettingUnreadAskAdmin);
assert.equal(hourFormatUnreadText("pattern", true, s), s.timeFormatPatternUnread);
assert.equal(hourFormatUnreadText("pattern", false, s), s.timeFormatPatternUnreadAskAdmin);
for (const text of [s.timeFormatPatternUnread, s.timeFormatPatternUnreadAskAdmin, s.timeFormatSettingUnread, s.timeFormatSettingUnreadAskAdmin]) {
  assert.match(text, /^Can't show times: /, "one lead for every case");
  assert.match(text, /Scheduler settings/, "says where a format is picked");
  assert.doesNotMatch(text, /show in 24|24-hour times/, "never says times fall back to 24-hour");
}
assert.match(s.timeFormatSettingUnreadAskAdmin, /Ask your admin/, "a viewer who cannot open settings is told whom to ask");
assert.match(s.timeFormatPatternUnreadAskAdmin, /ask your admin/);
assert.doesNotMatch(s.timeFormatSettingUnreadAskAdmin, /^.*\. Pick /, "never tells a read-only viewer to pick");
for (const text of [s.timeFormatPatternUnread, s.timeFormatPatternUnreadAskAdmin]) {
  assert.match(text, /Set it in Power Apps/, "the pattern case says what every user can do");
}

console.log("hourFormat.spec: ok");
