/**
 * The hard rules a plan breaks, in the planner's words (SchedulerBoard/boardRuleWords.ts; brief S17b, round 2): every
 * hard rule the saved score analysis of the routing model names has words in every language the board ships; an
 * unknown rule shows as the solver names it and is logged once; several rules are said once each.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { englishBoardWords, namedWords, type BoardWords } from "../SchedulerBoard/boardStrings";
import { RULE_WORDS, sayRule, sayRules } from "../SchedulerBoard/boardRuleWords";

const CASES = join(__dirname, "..", "..", "..", "..", "..", "packages", "chrona-contracts", "cases");
const RESX = join(__dirname, "..", "..", "..", "strings");

// Every hard rule of the saved analysis (the model's whole list) has its words.
const analysis = JSON.parse(readFileSync(join(CASES, "adapter", "run-exchange", "analysis-under-way-conflict.json"), "utf8")) as { constraints: { name: string; type: string }[] };
const hard = analysis.constraints.filter((one) => one.type === "hard").map((one) => one.name);
assert.ok(hard.length >= 14, "the saved analysis lists the model's hard rules");
for (const name of hard) {
  assert.ok(Object.prototype.hasOwnProperty.call(RULE_WORDS, name), `words for "${name}"`);
}
// The words reuse the board's own where one says the same thing.
assert.equal(sayRule("Require skills", englishBoardWords), englishBoardWords.sbRuleMissingSkill);
assert.equal(sayRule("Require service max end time", englishBoardWords), "Outside its time window");
assert.equal(sayRule("Require visit vehicle not match prohibited vehicles", namedWords(englishBoardWords, { resource: "Technician" }, (name) => name.toLowerCase())), "On an excluded technician");
assert.equal(sayRule("Fixed break not delayed (hard)", englishBoardWords), "Delays a break");
assert.equal(sayRule("Require tags", englishBoardWords), "Missing a required tag");

// In every shipped language: each word the map names is in that language's resx, with a value.
for (const language of ["1031", "1033", "1036", "1040", "1043", "1046", "2070", "3082"]) {
  const resx = readFileSync(join(RESX, `SchedulerBoard.${language}.resx`), "utf8");
  for (const key of new Set(Object.values(RULE_WORDS))) {
    assert.match(resx, new RegExp(`<data name="${key}" xml:space="preserve">\\s*<value>[^<]+</value>`), `${key} in ${language}`);
  }
}

// An unknown rule: as the solver names it, logged once.
const logs: string[] = [];
const log = (message: string): void => {
  logs.push(message);
};
assert.equal(sayRule("A rule from a newer solver", englishBoardWords, log), "A rule from a newer solver");
assert.equal(sayRule("A rule from a newer solver", englishBoardWords, log), "A rule from a newer solver");
assert.equal(logs.length, 1);
assert.match(logs[0] ?? "", /A rule from a newer solver/);
// A name the map does not hold as its own key, such as an object's built-in, is unknown too.
assert.equal(sayRule("toString", englishBoardWords, log), "toString");

// Several rules: each said once, in the order first met (two time-window rules are one sentence).
const words: BoardWords = englishBoardWords;
assert.equal(sayRules(["Require service max start time", "Require service max end time", "Require skills"], words, log), "Outside its time window, Missing a required skill");

console.log("boardRuleWords.spec: passed");
