/**
 * The notice control keeps the identity and the interface of the control
 * Chrona Scheduler 0.1.41 shipped (unit/released-0.1.41.json, read from
 * that release's managed solution): a 0.1 view's saved configuration names
 * the control, its input property, its data set and the data set's
 * property-sets. A property that is missing, renamed, retyped or newly
 * required fails here, not in a customer's update.
 */
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import released from "./released-0.1.41.json";

// Compiled into out-unit/unit; the control folder stays in the source tree.
const CONTROL = join(__dirname, "..", "..", "SchedulerControl");

interface Property {
  name: string;
  ofType?: string;
  ofTypeGroup?: string;
  required: boolean;
  usage: string;
}

function attributes(tag: string): Record<string, string> {
  return Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((match) => [match[1] as string, match[2] as string]));
}

function property(tag: string): Property {
  const found = attributes(tag);
  return {
    name: found.name ?? "",
    ...(found["of-type"] ? { ofType: found["of-type"] } : {}),
    ...(found["of-type-group"] ? { ofTypeGroup: found["of-type-group"] } : {}),
    required: found.required === "true",
    usage: found.usage ?? "",
  };
}

const xml = readFileSync(join(CONTROL, "ControlManifest.Input.xml"), "utf8").replace(/<!--[\s\S]*?-->/g, "");
const control = attributes((/<control\b[^>]*>/.exec(xml) ?? [""])[0]);

// The identity: the solution component chr_Chrona.SchedulerControl, of the same kind.
assert.equal(control.namespace, released.namespace);
assert.equal(control.constructor, released.constructor);
assert.equal(control["control-type"], released.controlType);

// The type groups the property-sets name.
const typeGroups = [...xml.matchAll(/<type-group\b([^>]*)>([\s\S]*?)<\/type-group>/g)].map((match) => ({
  name: attributes(match[1] as string).name,
  types: [...(match[2] as string).matchAll(/<type>([^<]+)<\/type>/g)].map((type) => type[1]),
}));
assert.deepEqual(typeGroups, released.typeGroups, "the type groups are the released ones");

// The input properties, outside the data set.
const outside = xml.replace(/<data-set\b[\s\S]*?<\/data-set>/g, "");
const properties = [...outside.matchAll(/<property\b[^>]*>/g)].map((tag) => property(tag[0]));
const byName = (list: readonly Property[]): Record<string, Property> => Object.fromEntries(list.map((one) => [one.name, one]));
for (const was of released.properties as Property[]) {
  assert.deepEqual(byName(properties)[was.name], was, `property ${was.name} is the released one`);
}
assert.equal(properties.length, released.properties.length, "no new property: the notice takes no setting");

// The data set and each of its property-sets.
const dataSets = [...xml.matchAll(/<data-set\b([^>]*)>([\s\S]*?)<\/data-set>/g)].map((match) => ({
  name: attributes(match[1] as string).name,
  propertySets: [...(match[2] as string).matchAll(/<property-set\b[^>]*>/g)].map((tag) => property(tag[0])),
}));
assert.deepEqual(dataSets.map((set) => set.name), released.dataSets.map((set) => set.name), "the data sets are the released ones");
for (const was of released.dataSets) {
  const now = dataSets.find((set) => set.name === was.name);
  assert.ok(now);
  assert.ok(was.propertySets.length > 0);
  for (const set of was.propertySets as Property[]) {
    assert.deepEqual(byName(now.propertySets)[set.name], set, `property-set ${was.name}.${set.name} is the released one`);
  }
  assert.equal(now.propertySets.length, was.propertySets.length, `no new property-set on ${was.name}`);
}

// The notice reads nothing and calls nothing: the manifest asks for no feature and no outside service,
// and the code names no Web API, no navigation and no network call.
assert.match(xml, /<external-service-usage enabled="false">/);
assert.doesNotMatch(xml, /<uses-feature\b/);
assert.doesNotMatch(xml, /<domain\b/);
const code = readdirSync(CONTROL).filter((name) => /\.tsx?$/.test(name)).map((name) => readFileSync(join(CONTROL, name), "utf8")).join("\n");
assert.doesNotMatch(code, /webAPI|\.navigation\b|\bXrm\b|\bfetch\(|XMLHttpRequest|parameters\.|@chrona\//);

console.log("SchedulerControl manifest tests passed");
