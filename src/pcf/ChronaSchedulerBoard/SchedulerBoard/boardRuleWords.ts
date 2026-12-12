import type { BoardWords } from "./boardStrings";

/*
 * The hard rules a plan breaks, in the planner's words (brief S17b, round 2): the solver answers each conflict by the
 * name of the Timefold constraint it breaks ("Fixed break not delayed (hard)"); the board says it as a short plain
 * sentence, reusing the board's own rule words where one says the same thing. A name the board does not know shows as
 * the solver names it, and is logged: it is never hidden or replaced by a guess (AGENTS.md 0.1). No React and no PCF
 * types: tested as it is (unit/boardRuleWords.spec.ts).
 */

/** The hard constraints of the routing model the solver answers (RoutePlanConstraintProvider), and their words. */
export const RULE_WORDS: Readonly<Record<string, keyof BoardWords>> = {
  "Require service max end time": "sbDropOutsideWindow",
  "Require service max start time": "sbDropOutsideWindow",
  "Require skills": "sbRuleMissingSkill",
  "Require tags": "sbRuleMissingTag",
  "Require visit vehicle not match prohibited vehicles": "sbRuleExcluded",
  "Max shift end time (hard)": "sbDropOutsideHours",
  "Max last visit departure time (hard)": "sbDropOutsideHours",
  "Max travel time per visit (hard)": "sbRuleTravelTooLong",
  "No conflict with fixed break": "sbRuleBreakOverlap",
  "No conflict with fixed location break": "sbRuleBreakOverlap",
  "Fixed break not delayed (hard)": "sbRuleBreakDelayed",
  // Held work fills a floating break's window (brief S21, "The plan itself leaves no room").
  "Max floating break end time (hard)": "sbDropNoBreakRoom",
  "Require reachable visits": "sbRunNoRoad",
  "Require reachable itineraries": "sbRunNoRoad",
  "Keep a pinned visit's start service time": "sbRulePinnedTime",
  "Keep a pinned visit's vehicle shift": "sbRulePinnedResource",
};

/** The rule names the board did not know, each logged once a page. */
const logged = new Set<string>();

/** One rule in the planner's words; an unknown name as the solver names it, logged. */
export function sayRule(name: string, words: BoardWords, log: (message: string) => void = (message) => console.warn(message)): string {
  const key = Object.prototype.hasOwnProperty.call(RULE_WORDS, name) ? RULE_WORDS[name] : undefined;
  if (key !== undefined) {
    return words[key];
  }
  if (!logged.has(name)) {
    logged.add(name);
    log(`Chrona Scheduler board: the plan breaks a rule the board has no words for, shown as the solver names it: "${name}".`);
  }
  return name;
}

/** Several rules in the planner's words, each said once, in the order first met. */
export function sayRules(names: readonly string[], words: BoardWords, log?: (message: string) => void): string {
  return [...new Set(names.map((name) => sayRule(name, words, log)))].join(", ");
}
