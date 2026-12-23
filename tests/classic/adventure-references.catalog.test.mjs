import { catalogJSON } from "../../backend/shared/adventure-folder.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { references } from "../../scripts/classic/references.mjs";

const tramFile = "adventures/classic/test/the-last-tram/adventure.json";
const read = file => JSON.parse(readFileSync(file, "utf8"));
const bees = read("adventures/classic/test/telling-the-bees/adventure.json");
const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");
const lookup = (story, id) => references(story, id).matches[0];

test("a location detail can refer to a fixture independently of its condition", () => {
  const tram = read(tramFile);
  const index = tram.locations[1].details.push({ about: "box", if: [{ "bell.ringCount": {">=": 2} }], text: "The dial stops." }) - 1;
  const path = "locations[1].details[" + index + "]";
  assert.ok(lookup(tram, "box").references.includes(path + ".about"));
  assert.ok(lookup(tram, "bell.ringCount").references.includes(path + ".if[0][\"bell.ringCount\"]"));
});
const run = (file, ...args) => spawnSync(process.execPath,
  ["scripts/classic/try-adventure.mjs", file, "--references", ...args], { encoding: "utf8" });

test("an exact property report separates the lid from a second property and links action and exit", () => {
  const file = "authoring/classic/templates/starter.json";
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
  assert.ok(lookup(cave, "flask.spent").references.some(p => p.endsWith(".effects[1].property")));
  assert.deepEqual(JSON.parse(run(file, "gate.open").stdout).matches[0].references, links.references);
});

test("the local command separates exact counter links from clues and solution steps to reread", () => {
  const result = run(tramFile, "bell.ringCount");
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, run(tramFile, "bell.ringCount").stdout);
  const { id, matches: [counter], note } = JSON.parse(result.stdout);
  assert.equal(id, "bell.ringCount");
  assert.equal(counter.kind, "property");
  assert.equal(counter.definition, "objects[4].properties.ringCount");
  assert.deepEqual(counter.references, [
    'objects[4].cue.if[0]["bell.ringCount"]', 'objects[4].cue.if[1]["bell.ringCount"]',
    'objects[5].status[0].if["bell.ringCount"]',
    'interactions[1].onSuccess[0].if["bell.ringCount"]', 'interactions[1].onSuccess[1].if["bell.ringCount"]',
    'interactions[1].effect.property', 'interactions[2].blockers[1].if["bell.ringCount"]',
    'locations[0].details[0].if["bell.ringCount"]', 'locations[0].details[1].if["bell.ringCount"]',
    'locations[1].details[0].if["bell.ringCount"]', 'locations[1].details[1].if["bell.ringCount"]',
    'locations[1].details[2].if[1]["bell.ringCount"]',
  ]);
  assert.ok(counter.review.includes("objects[3].discovery"));
  assert.equal(counter.excerpts["objects[3].discovery"][1].text, "One fare. Two rings.");
  const path = "objectives[0].gmSolution";
  assert.ok(counter.review.includes(path));
  assert.deepEqual(counter.excerpts[path], read(tramFile).objectives[0].gmSolution);
  assert.match(note, /unlinked prose.*test inputs.*assertions/);
});

test("follow a prerequisite through its transfer target even without another clue link or matching prose", () => {
  const story = read(tramFile);
  delete story.objects[4].cue;
  story.interactions[1].onSuccess[1].text = "bell.ringCount"; // legal prose, even though it matches an ID
  story.objects[3].discovery[1].text = "A different inscription.";
  story.objects[4].properties.ringCount.threshold = 3;
  const before = structuredClone(story);
  const counter = lookup(story, "bell.ringCount");
  assert.ok(!counter.references.includes("interactions[1].onSuccess[1].text"));
  assert.equal(counter.excerpts["objects[3].discovery"][1].text, "A different inscription.");
  assert.ok(!counter.review.includes("objects[0]")); // the bench is only connected via the map
  assert.deepEqual(story, before);
});

test("the same swarm leads to both hive transfers, distinct conditions and the removal", () => {
  const swarm = lookup(bees, "swarm");
  assert.ok(lookup(bees, "basket").references.includes("objects[9].take.into"));
  assert.deepEqual(swarm.references.filter(path => /container\.accepts|effect\.objectId/.test(path)),
    ["objects[4].container.accepts[0]", "objects[5].container.accepts[0]", "objects[7].container.accepts[0]", "interactions[4].effect.objectId"]);
  for (const path of ["objects[4]", "objects[5]", "interactions[5]", "interactions[6]", "objectives[0].gmSolution"])
    assert.ok(swarm.review.includes(path), path);
  assert.deepEqual(lookup(bees, "straw-hive").references.filter(path => /\.(inside|notInside)$/.test(path)), [
    "objects[4].status[0].if.inside",
    "interactions[5].blockers[0].if.notInside", "interactions[6].blockers[1].if.notInside",
    "locations[1].details[0].if.inside", "locations[1].details[2].if[0].notInside",
    "locations[1].details[6].if[0].inside",
  ]);
  assert.deepEqual(lookup(bees, "painted-hive").references.filter(path => /\.(inside|notInside)$/.test(path)), [
    "objects[5].status[0].if.inside",
    "interactions[4].blockers[0].if.notInside", "interactions[4].effect.from.inside", "locations[1].details[1].if.inside",
    "locations[1].details[2].if[1].notInside",
  ]);
});

test("repeated route IDs stay local and an objective ID cannot absorb an object's references", () => {
  const [out, back] = references(bees, "gap").matches;
  assert.deepEqual([out.kind, out.scope, out.definition], ["route", "yard", "locations[1].routes[2]"]);
  assert.deepEqual([back.kind, back.scope, back.definition], ["route", "orchard", "locations[2].routes[1]"]);
  assert.ok(out.review.includes("objects[4].discovery"));
  assert.ok(!back.review.includes("objects[4].discovery"));
  const draft = structuredClone(cave);
  draft.objectives[0].id = "lamp";
  const [lamp, goal] = references(draft, "lamp").matches;
  assert.equal(lamp.kind, "object");
  assert.ok(lamp.references.includes("interactions[6].effect.property"));
  const fuel = lookup(cave, "lamp.fuel").references;
  for (const path of ["objects[0].onTurnStepEnd[0].effect.property", 'objects[0].onPropertyChange[2].if["lamp.fuel"]',
    "interactions[6].effect.property", "interactions[7].effects[0].property"]) assert.ok(fuel.includes(path), path);
  assert.ok(lookup(cave, "lamp.on").references.includes("objects[0].onPropertyChange[2].effect.property"));
  assert.ok(lamp.references.includes("objects[0].inventoryDescription[0].if[\"lamp.on\"]"));
  assert.equal(goal.kind, "objective");
  assert.deepEqual(goal.references, []);
  assert.deepEqual(goal.excerpts["objectives[0].gmSolution"], draft.objectives[0].gmSolution);
});

test("link an outline by its objective conditions only, even when its prose matches an ID", () => {
  const draft = structuredClone(cave);
  const [main, bonus] = draft.objectives;
  delete main.gmSolution;
  bonus.revealIf = { notKnown: "action:call" };
  bonus.gmSolution = ["perform", "Check the pool."];
  const call = lookup(draft, "call");
  assert.deepEqual(call.references, ["objectives[1].revealIf.notKnown"]);
  const path = "objectives[1].gmSolution";
  assert.ok(call.review.includes(path));
  assert.deepEqual(call.excerpts[path], bonus.gmSolution);
  assert.ok(!lookup(draft, main.id).review.includes("objectives[0].gmSolution"));
  const perform = lookup(draft, "perform");
  assert.deepEqual(perform.references, []);
  assert.ok(!perform.review.includes(path));
});

test("distinguish list items and specific placements", () => {
  assert.ok(lookup(cave, "stonewings").references.includes("encounter.objectId"));
  const press = read("adventures/classic/test/last-proof/adventure.json");
  assert.ok(lookup(press, "press.spoiled").references.includes("interactions[2].blockers[1].effect.property"));
  const ferry = read("adventures/classic/test/night-ferry/adventure.json");
  assert.deepEqual(lookup(ferry, "bun").references, [
    "objects[2].descriptions[0].if.unmoved", "interactions[0].parameters.item.inferFromInventory[1]",
    'interactions[0].blockers[1].if["parameters.item"].notIn[1]',
  ]);
  const bridge = read("adventures/classic/test/toll-bridge/adventure.json");
  assert.ok(lookup(bridge, "dog.fed").references.includes('locations[0].routes[0].visibleIf["dog.fed"]'));
  assert.ok(lookup(bridge, "meat").references.includes("interactions[0].parameters.item.inferFromInventory[0]"));
});

test("validate before lookup, reject unknown IDs and keep reports separate from play and writes", () => {
  const broken = read(tramFile);
  broken.interactions[0].targetId = "missing";
  assert.throws(() => references(broken, "unknown"), /unknown object ID "missing"/);
  for (const [args, error] of [
    [[], /--references <id>/], [["unknown"], /Unknown ID "unknown"/],
    [["bell.ringCount", "--trace"], /Usage/], [["bell.ringCount", "--case", "missing.json"], /Usage/],
    [["bell.ringCount", "--append", "reply.json", "--out", "next.json"], /Usage/],
  ]) {
    const result = run(tramFile, ...args);
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, error);
  }
});

test("the payment report follows grouped writes and consumable IDs", () => {
  const story = read(tramFile);
  assert.ok(lookup(story, "token").references.includes("interactions[0].parameters.item.inferFromInventory[0]"));
  const paid = lookup(story, "box.paid");
  assert.ok(paid.references.includes("interactions[0].effects[1].property"));
  assert.ok(paid.references.includes('interactions[1].blockers[1].if["box.paid"]'));
});

test("integer declarations named if are data, and shared writers link to the same property", () => {
  const story = read(tramFile);
  const bell = story.objects.find(o => o.id === "bell");
  bell.properties.if = { initial: 0, threshold: 4 };
  const index = story.locations[0].details.push({ if: { "bell.if": { ">=": "threshold" } }, text: "Four." }) - 1;
  const remote = story.interactions.push({
    verb: "repeat", targetId: "box", gmActionMeaning: "Repeat the signal.",
    effect: { type: "increment", property: "bell.ringCount" }, onSuccess: "The signal repeats."
  }) - 1;
  assert.deepEqual(lookup(story, "bell.if").references, ['locations[0].details[' + index + '].if["bell.if"]']);
  const refs = lookup(story, "bell.ringCount").references;
  assert.ok(refs.includes("interactions[1].effect.property"));
  assert.ok(refs.includes("interactions[" + remote + "].effect.property"));
});

test("integer and Boolean reads link to distinct declarations", () => {
  const story = read(tramFile);
  Object.assign(story.objects.find(o => o.id === "bell").properties, { value: true, partial: false, complete: false });
  const i = story.locations[0].details.push({ if: [
    { "bell.ringCount": 1 }, { "bell.value": true }, { "bell.partial": false }, { "bell.complete": false },
  ], text: "A faint echo." }) - 1;
  const path = "locations[0].details[" + i + "].if";
  const counter = lookup(story, "bell.ringCount");
  assert.ok(counter.references.includes(path + '[0]["bell.ringCount"]'));
  for (const [n, field] of ["value", "partial", "complete"].entries()) {
    const key = "bell." + field;
    const ref = path + "[" + (n + 1) + "][" + JSON.stringify(key) + "]";
    assert.deepEqual(lookup(story, key).references, [ref]);
    assert.ok(!counter.references.includes(ref));
  }
});

test("a change report follows reveal, visibility and completion conditions", () => {
  const draft = structuredClone(cave);
  draft.objectives.push({ id: "light", text: "Signal", optional: true,
    visibleIf: { at: "pool" }, completedIf: { carrying: "lamp" } });
  const pool = lookup(draft, "pool").references;
  assert.ok(pool.includes("objectives[1].revealIf.at"));
  assert.ok(pool.includes("objectives[2].visibleIf.at"));
  const cricket = references(draft, "cricket").matches.find(match => match.kind === "object");
  assert.ok(cricket.references.includes("objectives[1].completedIf[1].carrying"));
});

test("property reports distinguish player effects from object writes and include position parents", () => {
  const bridge = read("adventures/classic/test/toll-bridge/adventure.json");
  const strength = lookup(bridge, "player.strength");
  assert.equal(strength.definition, "player.properties.strength");
  assert.ok(strength.references.some(ref => ref.includes(".take.blockers")));
  assert.ok(strength.references.some(ref => ref.includes(".effects[1].property")));
  assert.ok(strength.references.some(ref => ref.includes("player.status")));
  assert.ok(lookup(read(tramFile), "waiting-room").references.includes("locations[2].parentLocation"));
});
