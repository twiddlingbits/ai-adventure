import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { references } from "../../scripts/classic/references.mjs";

const set = (property, value) => ({ type: "set", property, value });
const move = (objectId, from, to) => ({ type: "moveObject", objectId, from, to });
const inventory = { system: "inventory" }, here = { system: "here" }, offstage = { system: "offstage" };
const sweep = () => ({
  type: "moveObjects", objectIds: ["kite", "coin"], from: [inventory, here], to: { location: "garden" },
  except: [{ objectId: "coin", if: { at: "dunes" } }],
});

function draft() {
  const a = structuredClone(starter);
  const actor = id => ({ id, name: id, aliases: [], examination: "In uniform.", properties: { step: { initial: 0, max: 3 }, roll: { initial: 0, max: 6 } } });
  a.objects.push(actor("guard"), actor("deputy"), { ...actor("scout"), startingLocation: "garden", initiallyHidden: true },
    { id: "coin", name: "Coin", aliases: [], portable: true, examination: "Bronze." },
    { id: "bag", name: "Bag", aliases: [], portable: true, examination: "Woven.", startingLocation: "garden",
      container: { access: "always", accepts: ["coin"] } });
  a.world = {
    properties: { alert: false },
    onTurnStepEnd: [
      { if: { "player.carriedCount": { ">=": 1 } }, effects: [move("coin", offstage, here), set("alert", true)] },
      { effect: sweep() },
    ],
    lists: { march: ["dunes", "garden", "dunes"], town: ["dunes", "garden"] },
    onStepResolved: [
      { forEach: ["guard", "deputy"], if: [{ "world.alert": true }, { "system.action": { in: ["move", "open"] } }],
        firstMatch: [
          { if: { "self.step": { "<": "max" } }, effects: [
            { type: "moveObject", objectId: "self", to: { sequence: "march", index: "self.step" } },
            { type: "increment", property: "self.step", amount: 1 },
          ] },
          { effect: { type: "moveObject", objectId: "self", to: offstage } },
        ] },
      { forEach: ["scout"], if: { "system.action": { notIn: ["wait"] } }, firstMatch: [
        { effect: { type: "moveObject", objectId: "self",
          to: { neighbor: "town", avoid: "self.previousLocation", routes: { garden: ["dunes"], dunes: [] } } } },
      ] },
      { forEach: ["guard", "deputy"], if: { "system.here": { in: "town" } }, firstMatch: [
        { if: [{ "self.location": here }, { "self.previousLocation": here }], effect: set("self.roll", { rnd: [1, 6] }) },
      ] },
      { firstMatch: [
        { if: { count: { objects: ["guard", "deputy"], if: [{ "self.location": here }, { "self.roll": 6 }], atLeast: 2 } },
          effects: [sweep(), set("alert", false), { type: "moveObject", objectId: "guard", to: { location: "garden" } }],
          text: "A whistle!", interrupt: true },
        { if: { carrying: "kite" }, effect: move("kite", inventory, offstage) },
        { text: "A guard nods." },
      ] },
    ],
    onMoveAttempt: [{ forEach: ["guard", "deputy"], if: [
      { "self.location": here },
      { anyOf: [{ "self.previousLocation": { system: "destination" } }, { "scout.location": { system: "destination" } }] },
    ], result: "blocked", text: "No escape." }],
  };
  return a;
}

function rejects(cases) {
  for (const [path, edit] of cases) {
    const a = draft();
    const [watch, search, roll, messages] = a.world.onStepResolved;
    edit(a, watch, search.firstMatch[0].effect.to, messages.firstMatch[0], a.world.onTurnStepEnd[1].effect, roll.firstMatch[0]);
    assert.throws(() => validateAdventure(a), error =>
      error.message.startsWith("Invalid adventure at ") && error.message.includes(path), path);
  }
}

test("routes and assignments independently enable seeded play without changing the draft", () => {
  const a = draft();
  const before = structuredClone(a);
  assert.equal(validateAdventure(a).usesRandom, true);
  assert.deepEqual(a, before);
  const [, search, roll] = a.world.onStepResolved;
  roll.firstMatch[0].effect.value = 3;
  assert.equal(validateAdventure(a).usesRandom, false);
  const to = search.firstMatch[0].effect.to;
  to.routes.garden.push("garden", "dunes");
  assert.equal(validateAdventure(a).usesRandom, false);
  a.locations.push({ id: "field", name: "Field", description: "Open.", routes: [] });
  a.locations[1].routes.push({ id: "west", to: "field", aliases: [], label: "To field" });
  a.world.lists.town.push("field");
  assert.equal(validateAdventure(a).usesRandom, false, "the garden override replaces its authored exits");
  delete to.routes.garden;
  assert.equal(validateAdventure(a).usesRandom, true);
  a.world.lists.town.pop();
  assert.equal(validateAdventure(a).usesRandom, false, "out-of-area exits cannot require a draw");
});

test("world stages and move checks require well-formed lists, rules and fixtures", () => {
  rejects([
    ["world.roaming", a => a.world.roaming = []],
    ["world.onStepResolved", a => a.world.onStepResolved = {}],
    ["world.onStepResolved", a => a.world.onStepResolved = []],
    ["rename rules to firstMatch", (_, g) => { g.rules = g.firstMatch; delete g.firstMatch; }],
    ["onStepResolved[0].firstMatch", (_, g) => g.firstMatch = []],
    ["onStepResolved[0].firstMatch[0]", (_, g) => g.firstMatch = [{}]],
    ["onStepResolved[0].forEach", (_, g) => g.forEach = []],
    ["onStepResolved[0].forEach", (_, g) => g.forEach = ["guard", "guard"]],
    ["forEach[0]", (_, g) => g.forEach = ["kite"]],
    ["forEach[0]", (_, g) => g.forEach = ["unknown"]],
    ["forEach[0]", a => a.objects[2].container = { access: "always" }],
    ["details[0].about", a => a.locations[1].details = [{ about: "scout", text: "A fixed sign." }]],
    ["objects.scout.initiallyHidden", a => delete a.objects[4].startingLocation],
    ["objects.scout.initiallyHidden", a => a.objects[4].initiallyHidden = false],
    ["objects.kite.initiallyHidden", a => a.objects[0].initiallyHidden = true],
    ["objects.gate.initiallyHidden", a => a.objects[1].initiallyHidden = true],
    ["objects.deputy", (_, g) => g.forEach = ["guard"]],
    ["onMoveAttempt", a => a.world.onMoveAttempt = []],
    ["onMoveAttempt[0].forEach", a => a.world.onMoveAttempt[0].forEach = ["kite"]],
    ["onMoveAttempt[0].text", a => delete a.world.onMoveAttempt[0].text],
    ["onMoveAttempt[0].if", a => a.world.onMoveAttempt[0].if = []],
    ["onMoveAttempt[0].effect", a => a.world.onMoveAttempt[0].effect = set("alert", true)],
    ["onMoveAttempt[0].if", a => a.world.onMoveAttempt[0].if = { "system.action": { in: ["move"] } }],
    ["onStepResolved[0].if", (_, g) => g.if = { "self.location": { system: "destination" } }],
  ]);
});

test("sequences and neighbor choices resolve only authored lists and top-level rooms", () => {
  const dest = to => (_, g) => g.firstMatch[0].effects[0].to = to;
  rejects([
    ["world.lists", a => a.world.lists = Object.create({ march: [] })],
    ["world.lists", a => a.world.lists = JSON.parse('{"__proto__":["garden"]}')],
    ["world.lists.march", a => a.world.lists.march = []],
    ["world.lists.march", a => a.world.lists.march = ["missing"]],
    ["world.lists.march", a => {
      a.locations.push({ id: "gatepost", name: "Gatepost", description: "High.", routes: [], parentLocation: "garden" });
      a.world.lists.march.push("gatepost");
    }],
    [".to", dest({})],
    [".to.system", dest({ system: "inventory" })],
    [".to.location", dest({ location: "missing" })],
    [".to.sequence", dest({ sequence: "nope", index: "self.step" })],
    [".to.index", dest({ sequence: "march" })],
    [".to.index", dest({ sequence: "march", index: "step" })],
    [".to.index", dest({ sequence: "march", index: "gate.open" })],
    [".to.index", (a, g) => { delete g.firstMatch[0].if; delete a.objects[3].properties.step; }],
    [".to.neighbor", dest({ sequence: "march", index: "self.step", neighbor: "town" })],
    [".to.neighbor", (_, g, n) => n.neighbor = "unknown"],
    [".to.avoid", (_, g, n) => n.avoid = "self.location"],
    [".to.avoid", (_, g, n) => n.avoid = "unknown.previousLocation"],
    [".to.routes", (_, g, n) => n.routes = Object.create({ garden: [] })],
    [".to.routes", (_, g, n) => n.routes = JSON.parse('{"__proto__":[],"garden":[]}')],
    [".to.routes.dunes", (_, g, n) => n.routes.dunes = null],
    [".to.routes.garden", (_, g, n) => n.routes.garden.push("missing")],
  ]);
});

test("action, position and count checks keep their scope and validate every subject", () => {
  const guard = value => (_, g) => g.if = value;
  const message = value => (_, g, n, c) => c.if = value;
  rejects([
    [".if", guard([])],
    [".if", guard({ anyOf: [{ "self.location": here }] })],
    [".if", guard({ "self.roll": 1, "guard.roll": 2 })],
    [".if", guard({ "parameters.item": "kite" })],
    [".if", guard({ "self.missing": true })],
    ["system.action", guard({ "system.action": { in: [] } })],
    ["system.action", guard({ "system.action": { in: ["score"] } })],
    ["system.action", guard({ "system.action": { in: ["move", "move"] } })],
    ["system.action", guard({ "system.action": { in: ["move"], notIn: ["wait"] } })],
    ["system.action", guard({ "system.action": "move" })],
    ["system.here", guard({ "system.here": { in: ["town"] } })],
    ["system.here", guard({ "system.here": { notIn: "missing" } })],
    ["self.location", guard({ "self.location": { system: "inventory" } })],
    ["guard.location", guard({ "guard.location": { system: "here", location: "garden" } })],
    ["missing.location", guard({ "missing.location": here })],
    ["self", message({ "self.location": here })],
    ["self", message({ reachable: "self" })],
    ["count", guard({ count: { objects: ["guard"], if: { "self.location": here }, atLeast: 1 } })],
    ["count.objects", (_, g, n, c) => c.if.count.objects[1] = "guard"],
    ["count.objects", (_, g, n, c) => c.if.count.objects[1] = "coin"],
    ["rename count.min to count.atLeast", (_, g, n, c) => { c.if.count.min = 1; delete c.if.count.atLeast; }],
    ["count.atLeast", (_, g, n, c) => c.if.count.atLeast = 3],
    ["count.atLeast", (_, g, n, c) => c.if.count.atLeast = 1.5],
    ["count.atLeast", (_, g, n, c) => c.if.count.atLeast = 0],
    ["count.if", (_, g, n, c) => c.if.count.if = []],
    ["count.if", (_, g, n, c) => c.if.count.if = { count: structuredClone(c.if.count) }],
    ["onTurnStepEnd[0].if", a => a.world.onTurnStepEnd[0].if = { "system.action": { in: ["move"] } }],
    ["endings[0].if", a => a.endings[0].if = { "guard.location": here }],
  ]);
});

test("one stage cannot move the player or write another subject's properties", () => {
  rejects([
    ["property", (_, g) => g.firstMatch[0].effects[1].property = "guard.step"],
    ["property", (_, g) => g.firstMatch[0].effects[1].property = "world.step"],
    ["objectId", (_, g) => g.firstMatch[0].effects[0].objectId = "deputy"],
    ["forEach", (_, g) => g.firstMatch[0].effects.push(sweep())],
    ["forEach", (_, g) => g.firstMatch[0].effects.push(move("kite", inventory, offstage))],
    [".property", a => delete a.objects[3].properties.roll],
    [".value", a => a.objects[3].properties.roll.max = 5],
    [".value", (_, g, n, c, b, r) => r.effect.value = { brnd: 80 }],
    [".text", (_, g, n, c) => delete c.text],
    [".interrupt", (_, g, n, c) => c.interrupt = 1],
    [".effects", (_, g, n, c) => c.effects = []],
    ["firstMatch[0]", (_, g, n, c) => c.effect = set("alert", true)],
    [".type", (_, g, n, c) => c.effects.push({ type: "movePlayer", to: "dunes" })],
    [".property", (_, g, n, c) => c.effects.push(set("self.roll", 1))],
    [".objectId", (_, g, n, c) => c.effects[2].objectId = "self"],
    ["separate stages", (_, g, n, c) => c.effects[2].to = { neighbor: "town" }],
  ]);
});

test("competing placements and property writers fail within a rule and across simultaneous rules", () => {
  rejects([
    ["duplicate step move", a => a.world.onTurnStepEnd.push({ effect: move("kite", { location: "dunes" }, offstage) })],
    ["duplicate step move", a => a.world.onTurnStepEnd.push({ effect: move("coin", inventory, offstage) })],
    ["duplicate step writer", a => a.locations[0].onTurnStepEnd = [{ effect: set("world.alert", true) }]],
    ["duplicate write", a => a.world.onTurnStepEnd[0].effects.push(move("coin", here, offstage))],
    ["duplicate write", (_, g) => g.firstMatch[0].effects.push(set("self.step", 1))],
    ["duplicate write", (_, g, n, c) => c.effects.push(set("world.alert", true))],
    ["duplicate write", (_, g, n, c) => c.effects.push(move("kite", inventory, offstage))],
    ["duplicate write", (_, g, n, c) => c.effects.push({ type: "moveObject", objectId: "guard", to: here })],
  ]);
});

test("a placed item can have an offstage source for a later replacement", () => {
  const a = draft();
  a.objects.find(o => o.id === "coin").startingLocation = "dunes";
  assert.doesNotThrow(() => validateAdventure(a));
});

test("automatic transfers require fixed portable subjects, checked sources, destinations and exclusions", () => {
  const change = effect => a => a.world.onTurnStepEnd.push({ effect });
  rejects([
    ["objects.coin", a => a.world.onTurnStepEnd.shift()],
    ["objectId", change(move("parameters.item", here, offstage))],
    ["portable", change(move("gate", inventory, offstage))],
    [".from", change(move("bag", undefined, here))],
    [".from", change(move("bag", { system: "reachable" }, here))],
    [".from", change(move("bag", { inside: "bag", location: "garden" }, here))],
    [".to", change(move("bag", inventory, "offstage"))],
    [".to.location", change(move("bag", inventory, { location: "missing" }))],
    [".to.inside", change(move("bag", here, { inside: "bag" }))],
    ["objectIds", (_, g, s, c, b) => b.objectIds = []],
    ["objectIds", (_, g, s, c, b) => b.objectIds.push("kite")],
    [".from", (_, g, s, c, b) => b.from = [here, { system: "here" }]],
    [".from", (_, g, s, c, b) => b.from = [offstage]],
    [".except", (_, g, s, c, b) => b.except.push(b.except[0])],
    [".except[0].objectId", (_, g, s, c, b) => b.except[0].objectId = "bag"],
    [".except[0].if", (_, g, s, c, b) => b.except[0].if = []],
    [".except[0].if", (_, g, s, c, b) => b.except[0].if = { carrying: "missing" }],
    ["item not accepted", (_, g, s, c, b) => b.to = { inside: "bag" }],
    ["required carrier", (a, g, s, c, b) => { a.objects[5].take = { into: "bag" }; b.to = inventory; }],
  ]);
});

test("world step groups and direct inventory comparisons do not expand other phases or create a writable property", () => {
  rejects([
    ["read-only", a => a.world.onTurnStepEnd[0].effects.push(set("player.carriedCount", 4))],
    ["carriedCount", a => a.player = { properties: { carriedCount: 1 } }],
    ["carriedCount", a => a.world.onTurnStepEnd[0].if = { "player.carriedCount": true }],
    ["carriedCount", a => a.world.onTurnStepEnd[0].if = { "player.carriedCount": { "<=": "max" } }],
    ["carriedCount", a => a.player = { onPropertyChange: [{ if: { "player.carriedCount": { becomes: 0 } }, text: "Empty." }] }],
    ["onTurnStart", a => a.world.onTurnStart = [{ effect: sweep() }]],
    ["onTurnEnd", a => a.world.onTurnEnd = [{ effects: [sweep()] }]],
    ["onTurnStepEnd", a => a.locations[0].onTurnStepEnd = [{ effect: sweep() }]],
    ["onTurnStepEnd", a => a.world.onTurnStepEnd[0].effects.push({ type: "movePlayer", to: "dunes" })],
    ["onTurnStepEnd", a => a.world.onTurnStepEnd[0].effect = { type: "movePlayer", to: "dunes" }],
    ["onTurnStepEnd[0].text", a => a.world.onTurnStepEnd[0].interrupt = true],
    ["locations.dunes.roaming", a => a.locations[0].roaming = []],
  ]);
});

test("author reports link stage guards, subjects, positions, lists, verbs and transfers at their exact paths", () => {
  const a = draft();
  a.locations.push({ id: "if", name: "Gallery", description: "A gallery.", routes: [] });
  a.world.onStepResolved[1].firstMatch[0].effect.to.routes.if = ["dunes"];
  a.world.onTurnStepEnd[1].effect.to = offstage;
  a.world.onTurnStepEnd[0].effects[0].to = { inside: "bag" };
  a.world.onTurnStepEnd.push({ effect: move("coin", { inside: "bag" }, here) });
  a.interactions.push({ verb: "toss", gmActionMeaning: "Toss a coin.", effect: move("coin", inventory, here), onSuccess: "Clink!" });
  const has = (id, path) => assert.ok(references(a, id).matches[0].references.includes(path), id + " at " + path);
  has("player.carriedCount", 'world.onTurnStepEnd[0].if["player.carriedCount"]');
  has("bag", "world.onTurnStepEnd[0].effects[0].to.inside");
  has("bag", "world.onTurnStepEnd[2].effect.from.inside");
  has("world.alert", "world.onTurnStepEnd[0].effects[1].property");
  has("open", 'world.onStepResolved[0].if[1]["system.action"].in[1]');
  has("guard", "world.onStepResolved[0].forEach[0]");
  has("dunes", "world.lists.march[2]");
  has("garden", "world.lists.town[1]");
  has("march", "world.onStepResolved[0].firstMatch[0].effects[0].to.sequence");
  has("deputy", "world.onStepResolved[0].firstMatch[0].effects[0].objectId");
  has("deputy.step", "world.onStepResolved[0].firstMatch[0].effects[0].to.index");
  has("guard.step", 'world.onStepResolved[0].firstMatch[0].if["self.step"]');
  has("guard.step", "world.onStepResolved[0].firstMatch[0].effects[1].property");
  const to = "world.onStepResolved[1].firstMatch[0].effect.to.";
  has("town", to + "neighbor");
  has("scout", to + "avoid");
  has("if", to + 'routes["if"]');
  has("dunes", to + 'routes["if"][0]');
  has("town", 'world.onStepResolved[2].if["system.here"].in');
  has("deputy.roll", "world.onStepResolved[2].firstMatch[0].effect.property");
  has("deputy", 'world.onMoveAttempt[0].if[1].anyOf[0]["self.previousLocation"]');
  has("scout", 'world.onMoveAttempt[0].if[1].anyOf[1]["scout.location"]');
  const message = "world.onStepResolved[3].firstMatch[0].";
  has("guard", message + "if.count.objects[0]");
  has("deputy.roll", message + 'if.count.if[1]["self.roll"]');
  has("world.alert", message + "effects[1].property");
  has("kite", message + "effects[0].objectIds[0]");
  has("coin", message + "effects[0].except[0].objectId");
  has("dunes", message + "effects[0].except[0].if.at");
  has("garden", message + "effects[2].to.location");
  assert.equal(references(a, "march").matches[0].definition, "world.lists.march");
});

test("ordinary properties named location, previousLocation and count keep their meaning in stage conditions", () => {
  const a = draft();
  Object.assign(a.objects[2].properties, { location: 2, previousLocation: 1, count: false });
  a.world.onStepResolved.push({
    forEach: ["guard"], if: [{ "self.location": 2 }, { "self.previousLocation": { "<": 2 } },
      { "self.count": false }, { reachable: "self" }], firstMatch: [{ text: "Nearby." }],
  });
  const refs = id => references(a, id).matches[0].references;
  assert.ok(refs("guard").includes("world.onStepResolved[4].if[3].reachable"));
  for (const [i, name] of ["location", "previousLocation", "count"].entries())
    assert.deepEqual(refs("guard." + name), ['world.onStepResolved[4].if[' + i + ']["self.' + name + '"]']);
});

test("self in a condition binds its subject while a room literally named self stays a fixed destination", () => {
  const a = draft();
  a.objects.push({ id: "garden", name: "Garden", aliases: [], examination: "Mint.", startingLocation: "garden" });
  a.locations.push({ id: "self", name: "Mirror", description: "A mirror.", routes: [] });
  a.world.onStepResolved.push({ forEach: ["garden"], if: { at: "self" },
    firstMatch: [{ effect: { type: "moveObject", objectId: "self", to: { location: "self" } } }] });
  const garden = references(a, "garden").matches.find(match => match.kind === "location");
  assert.ok(garden.references.includes("world.onStepResolved[4].if.at"));
  assert.deepEqual(references(a, "self").matches[0].references, ["world.onStepResolved[4].firstMatch[0].effect.to.location"]);
});
