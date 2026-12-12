/*
 * The English of the words a record's cause is said with on the board: the text of the 1033 resx
 * (unit/strings.spec.ts holds the two together). Two sets:
 * - `sbc_`: the names of the setup's fields. Each key is the setup page's key of the same name after the prefix, and
 *   each language's text is the setup page's for that key (packages/data-wrangler: src/setupWords.tsx and
 *   languages/), so a field has one name on the setup page and on the board; unit/boardCauses.spec.ts holds every
 *   language to it.
 * - `sbs_`: the board's own short form of each cause: the thing that is missing, with no sentence around it
 *   (Matt 2026-11-17). A resource's reasons have the same shape: what it is about, a colon, what is missing
 *   ("Availability: no end", "Skill: can't be read"), with no "row" and no sentence. The setup page keeps its own,
 *   longer wording. No text has a word that must agree with a
 *   customer's table name or with a field's name: where a language needs it, the name stands before a colon.
 *   {field} is a field's name inside the text, {Field} the name as it is written at the start.
 */
export const englishCauseWords = {
  sbc_availability: "Availability",
  sbc_endLocation: "End location",
  sbc_f_assignment: "Assignment",
  sbc_f_color: "Colour",
  sbc_f_duration: "Duration",
  sbc_f_end: "End",
  sbc_f_endLatitude: "End latitude",
  sbc_f_endLongitude: "End longitude",
  sbc_f_group: "Group",
  sbc_f_label: "Label",
  sbc_f_latitude: "Latitude",
  sbc_f_longitude: "Longitude",
  sbc_f_name: "Name",
  sbc_f_overhead: "Overhead on arrival",
  sbc_f_pinned: "Pinned",
  sbc_f_priority: "Priority",
  sbc_f_start: "Start",
  sbc_f_startLatitude: "Start latitude",
  sbc_f_startLongitude: "Start longitude",
  sbc_f_subgroup: "Subgroup",
  sbc_f_timeZone: "Time zone",
  sbc_f_windowEnd: "Time window ends",
  sbc_f_windowStart: "Time window starts",
  sbc_requiredSkills: "Required skills",
  sbc_skills: "Skills",
  sbc_territories: "Territories",
  sbc_territory: "Territory",
  sbs_availabilityColumnEmpty: "Availability: {columnName} is empty",
  sbs_availabilityEndsBeforeStart: "Availability: ends before it starts",
  sbs_availabilityNoEnd: "Availability: no end",
  sbs_availabilityNoStart: "Availability: no start",
  sbs_belowZero: "{Field} below zero",
  sbs_cantRead: "{Field} can’t be read",
  sbs_endsBeforeStart: "Ends before it starts",
  sbs_hoursSkipped: "Clock change: no {time} on {date}",
  sbs_hoursTwice: "Clock change: {time} twice on {date}",
  sbs_longerThanWindow: "Longer than its time window",
  sbs_no: "No {field}",
  sbs_noMatch: "{Field} has no match",
  sbs_notHex: "{Field} isn’t a hex colour",
  sbs_noTerritory: "No territory",
  sbs_noWindowEnd: "No time window end",
  sbs_noWindowStart: "No time window start",
  sbs_outOfRange: "{Field} out of range",
  sbs_outsideRegions: "Outside the regions Chrona covers",
  sbs_pinnedLeftOut: "Pinned, but its {resource} isn’t on this board",
  sbs_pinnedLeftOutNoName: "Pinned, but its resource isn’t on this board",
  sbs_requiredSkillCantRead: "Required skill: can’t be read",
  sbs_skillCantRead: "Skill: can’t be read",
  sbs_skillValidity: "Skill: validity not known",
  sbs_timeSkipped: "{Field} is a time the clocks skip",
  sbs_timeTwice: "{Field} is a time the clocks show twice",
  sbs_tooLong: "{Field} too long",
  sbs_windowEndsBeforeStart: "Time window ends before it starts",
  sbs_zoneCantRead: "Time zone can’t be read",
  sbs_zoneUnknown: "Unknown time zone",
} as const;

export type CauseWordKey = keyof typeof englishCauseWords;
/** The cause words of one language, by key. */
export type CauseWords = Readonly<Record<CauseWordKey, string>>;
