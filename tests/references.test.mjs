import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { references } from "../scripts/references.mjs";

const tramFile = "adventures/test/the-last-tram/adventure.json";
const read = file => JSON.parse(readFileSync(file, "utf8"));
const bees = read("adventures/test/telling-the-bees/adventure.json");
const cave = read("adventures/catalog/the-hollow-that-answers/adventure.json");
const lookup = (story, id) => references(story, id).matches[0];

test("a location detail can refer to a fixture independently of its condition", () => {
  const tram = read(tramFile);
  const index = tram.locations[1].details.push({ about: "box", if: [{ "bell-rings.complete": true }], text: "The dial stops." }) - 1;
  const path = "locations[1].details[" + index + "]";
  assert.ok(lookup(tram, "box").references.includes(path + ".about"));
  assert.ok(lookup(tram, "bell-rings").references.includes(path + ".if[0][\"bell-rings.complete\"]"));
});
const run = (file, ...args) => spawnSync(process.execPath,
  ["scripts/try-adventure.mjs", file, "--references", ...args], { encoding: "utf8" });

test("an exact property report separates the lid from a second property and links action and exit", () => {
  const file = "authoring/templates/starter.json";
  const starter = read(file);
  const gate = starter.objects.find(o => o.id === "gate");
  gate.properties.locked = false;
  const links = lookup(starter, "gate.open");
  assert.equal(links.definition, "objects[1].properties.open");
  assert.ok(links.references.includes("interactions[0].effect.property"));
  assert.ok(links.references.includes("locations[0].routes[0].visibleIf[\"gate.open\"]"));
  assert.ok(lookup(starter, "gate").references.includes("interactions[0].blockers[0].if[\"gate.open\"]"));
  assert.deepEqual(lookup(starter, "gate.locked").references, []);
  assert.ok(lookup(starter, "kite").references.includes("endings[0].if[1].carrying"));
  assert.ok(lookup(starter, "dunes").references.includes("objects[0].descriptions[0].if.at"));
  assert.ok(lookup(starter, "garden").references.includes("endings[0].if[0].at"));
  assert.ok(lookup(read(tramFile), "board").references.includes("endings[0].after"));
  assert.ok(lookup(cave, "flask.spent").references.some(p => p.endsWith(".effect.once")));
  assert.deepEqual(JSON.parse(run(file, "gate.open").stdout).matches[0].references, links.references);
});

test("the published local command separates exact counter links from clues and hints to reread", () => {
  const result = run(tramFile, "bell-rings");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, run(tramFile, "bell-rings").stdout);
  const { id, matches: [counter], note } = JSON.parse(result.stdout);
  assert.equal(id, "bell-rings");
  assert.equal(counter.kind, "counter");
  assert.equal(counter.definition, "counters[0]");
  assert.deepEqual(counter.references, [
    "objects[4].cue.if[0][\"bell-rings.partial\"]", "objects[5].status[0].if[\"bell-rings.complete\"]", "objects[5].status[1].if[\"bell-rings.complete\"]",
    "interactions[1].effect.counter", "interactions[1].onSuccess[0].if[\"bell-rings.partial\"]",
    "interactions[1].onSuccess[1].if.justCompleted", "interactions[2].blockers[1].if[\"bell-rings.complete\"]",
    "hints[0].if[\"bell-rings.complete\"]", "hints[1].if[0][\"bell-rings.partial\"]",
    "locations[0].details[0].if[\"bell-rings.complete\"]", "locations[0].details[1].if[\"bell-rings.complete\"]",
    "locations[1].details[0].if[\"bell-rings.complete\"]", "locations[1].details[1].if[\"bell-rings.complete\"]",
    "locations[1].details[3].if[1][\"bell-rings.complete\"]", "objectives.when[0].if[\"bell-rings.complete\"]",
  ]);
  assert.ok(counter.review.includes("objects[3].discovery"));
  assert.equal(counter.excerpts["objects[3].discovery"][1].text, "One fare. Two rings.");
  for (const i of [1, 2, 3]) {
    assert.ok(counter.review.includes("hints[" + i + "]"));
    assert.equal(counter.excerpts["hints[" + i + "]"].solution, read(tramFile).hints[i].solution);
  }
  assert.match(note, /unlinked prose.*test inputs.*assertions/);
});

test("follow a prerequisite through its transfer target even without another clue link or matching prose", () => {
  const story = read(tramFile);
  delete story.objects[4].cue;
  story.interactions[1].onSuccess[1].text = "bell-rings"; // legal prose, even though it matches an ID
  story.objects[3].discovery[1].text = "A different inscription.";
  story.counters[0].limit = 3;
  const before = structuredClone(story);
  const counter = lookup(story, "bell-rings");
  assert.ok(!counter.references.includes("interactions[1].onSuccess[1].text"));
  assert.equal(counter.excerpts["objects[3].discovery"][1].text, "A different inscription.");
  assert.ok(!counter.review.includes("objects[0]")); // the bench is only connected via the map
  assert.deepEqual(story, before);
});

test("the same swarm leads to both hive transfers, distinct conditions and the removal", () => {
  const swarm = lookup(bees, "swarm");
  assert.deepEqual(swarm.references.filter(path => path.endsWith(".effect.item")),
    ["interactions[4].effect.item", "interactions[5].effect.item", "interactions[6].effect.item"]);
  for (const path of ["objects[4]", "objects[5]", "interactions[7]", "interactions[8]", "hints[2]"])
    assert.ok(swarm.review.includes(path), path);
  assert.deepEqual(lookup(bees, "house").references, [
    "objects[4].status[0].if.stored", "objects[9].status[1].if[2].notStored",
    "interactions[7].blockers[0].if.notStored", "interactions[8].blockers[1].if.notStored",
    "hints[1].if[0].stored", "hints[2].if.stored",
    "locations[1].details[0].if.stored", "locations[1].details[2].if[0].notStored",
    "objectives.when[0].if[0].stored", "objectives.when[1].if.stored",
  ]);
  assert.deepEqual(lookup(bees, "house-box").references, [
    "objects[5].status[0].if.stored", "objects[9].status[1].if[3].notStored",
    "interactions[6].blockers[0].if.notStored", "locations[1].details[1].if.stored",
    "locations[1].details[2].if[1].notStored", "objectives.when[2].if.stored",
  ]);
});

test("repeated route IDs stay local and a hint ID cannot absorb an object's references", () => {
  const [out, back] = references(bees, "gap").matches;
  assert.deepEqual([out.kind, out.scope, out.definition], ["route", "yard", "locations[1].routes[2]"]);
  assert.deepEqual([back.kind, back.scope, back.definition], ["route", "orchard", "locations[2].routes[1]"]);
  assert.ok(out.review.includes("objects[4].discovery"));
  assert.ok(!back.review.includes("objects[4].discovery"));
  const [lamp, hint] = references(cave, "lamp").matches;
  assert.equal(lamp.kind, "object");
  assert.ok(lamp.references.includes("interactions[6].effect.device"));
  assert.ok(lamp.references.includes("objects[0].inventoryDescription[0].if[\"lamp.on\"]"));
  assert.equal(hint.kind, "hint");
  assert.deepEqual(hint.references, []);
});

test("distinguish action discoveries, hint attempts, list items and specific placements", () => {
  assert.deepEqual(lookup(cave, "call").references,
    ["hints[1].if[3].notKnown", "hints[2].if[0].notKnown", "hints[4].if[3].notKnown"]);
  assert.deepEqual(lookup(cave, "perform").references, ["hints[4].attempt", "hints[5].attempt", "encounter.returnsOn"]);
  const ferry = read("adventures/test/night-ferry/adventure.json");
  assert.deepEqual(lookup(ferry, "bun").references, [
    "objects[2].descriptions[0].if.unmoved", "interactions[0].effect.item[1]",
  ]);
  const bridge = read("adventures/test/toll-bridge/adventure.json");
  assert.ok(lookup(bridge, "dog").references.includes("locations[0].routes[0].visibleIf.inside"));
  assert.ok(lookup(bridge, "meat").references.includes("locations[0].routes[0].visibleIf.item"));
});

test("validate before lookup, reject unknown IDs and keep reports separate from play and writes", () => {
  const broken = read(tramFile);
  broken.interactions[0].target = "missing";
  assert.throws(() => references(broken, "unknown"), /unknown object ID "missing"/);
  for (const [args, error] of [
    [[], /--references <id>/], [["unknown"], /Unknown ID "unknown"/],
    [["bell-rings", "--trace"], /Usage/], [["bell-rings", "--case", "missing.json"], /Usage/],
    [["bell-rings", "--append", "reply.json", "--out", "next.json"], /Usage/],
  ]) {
    const result = run(tramFile, ...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, error);
  }
});

test("the payment report follows grouped writes and consumable IDs", () => {
  const story = read(tramFile);
  assert.ok(lookup(story, "token").references.includes("interactions[0].effects[0].item"));
  const paid = lookup(story, "box.paid");
  assert.ok(paid.references.includes("interactions[0].effects[1].property"));
  assert.ok(paid.references.includes('interactions[1].blockers[1].if["box.paid"]'));
});

test("dotted object and counter reads link to distinct declarations", () => {
  const story = read(tramFile);
  story.objects.find(o => o.id === "bell").properties = { value: true, partial: false, complete: false };
  const i = story.locations[0].details.push({ if: [
    { "bell-rings.value": 1 }, { "bell.value": true }, { "bell.partial": false }, { "bell.complete": false },
  ], text: "A faint echo." }) - 1;
  const path = "locations[0].details[" + i + "].if";
  const counter = lookup(story, "bell-rings");
  assert.ok(counter.references.includes(path + '[0]["bell-rings.value"]'));
  for (const [n, field] of ["value", "partial", "complete"].entries()) {
    const key = "bell." + field;
    const ref = path + "[" + (n + 1) + "][" + JSON.stringify(key) + "]";
    assert.deepEqual(lookup(story, key).references, [ref]);
    assert.ok(!counter.references.includes(ref));
  }
});
