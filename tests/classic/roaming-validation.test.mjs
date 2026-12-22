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
  const actor = id => ({ id, name: id, aliases: [], examination: "In uniform.", properties: { roll: { initial: 0, max: 6 } } });
  a.objects.push(actor("guard"), actor("deputy"), { ...actor("scout"), startingLocation: "garden" },
    { id: "coin", name: "Coin", aliases: [], portable: true, examination: "Bronze." },
    { id: "bag", name: "Bag", aliases: [], portable: true, examination: "Woven.", startingLocation: "garden",
      container: { access: "always", accepts: ["coin"] } });
  a.world = {
    properties: { alert: false },
    onTurnStepEnd: [
      { if: { "player.carriedCount": { ">=": 1 } }, effects: [move("coin", offstage, here), set("alert", true)] },
      { effect: sweep() },
    ],
    roaming: [
      { id: "watch", if: { "world.alert": true }, advanceOn: ["move", "open"],
        members: [{ objectId: "guard" }, { objectId: "deputy", delay: 2, if: { "gate.open": true } }],
        itinerary: ["dunes", "garden", "dunes"], pursueIn: ["dunes", "garden"], blockRetreat: true, blockText: "No escape.",
        onContact: [
          { minPresent: 2, minStationary: 1, eachStationary: { property: "roll", value: { rnd: [1, 6] } },
            effects: [sweep(), set("alert", false)], depart: { location: "garden" }, text: "A whistle!", interrupt: true },
          { if: { carrying: "kite" }, effect: move("kite", inventory, offstage), depart: "offstage" },
          { text: "A guard nods." },
        ] },
      { id: "search", members: [{ objectId: "scout" }], advanceOn: ["look"],
        neighbors: { garden: ["dunes"], dunes: [] } },
    ],
  };
  return a;
}

function rejects(cases) {
  for (const [path, edit] of cases) {
    const a = draft();
    const [watch, search] = a.world.roaming;
    edit(a, watch, search, watch.onContact[0], a.world.onTurnStepEnd[1].effect);
    assert.throws(() => validateAdventure(a), error =>
      error.message.startsWith("Invalid adventure at ") && error.message.includes(path), path);
  }
}

test("routes and assignments independently enable seeded play without changing the draft", () => {
  const a = draft();
  const before = structuredClone(a);
  assert.equal(validateAdventure(a).usesRandom, true);
  assert.deepEqual(a, before);
  const [watch, search] = a.world.roaming;
  watch.onContact[0].eachStationary.value = 3;
  assert.equal(validateAdventure(a).usesRandom, false);
  search.neighbors.garden.push("garden");
  assert.equal(validateAdventure(a).usesRandom, true);
});

test("group identity, membership, guards, pursuit and room maps are checked before play", () => {
  rejects([
    ["world.roaming", a => a.world.roaming = {}],
    ["roaming[0].id", (_, g) => g.id = "constructor"],
    ["duplicate roaming", (_, g, s) => s.id = g.id],
    ["advanceOn", (_, g) => g.advanceOn = []],
    ["advanceOn", (_, g) => g.advanceOn = ["score"]],
    ["advanceOn", (_, g) => g.advanceOn = ["move", "move"]],
    ["members", (_, g) => g.members = []],
    ["members[1].objectId", (_, g) => g.members[1].objectId = "guard"],
    ["members[0].objectId", (_, g, s) => s.members[0].objectId = "guard"],
    ["members[0].objectId", (_, g) => g.members[0].objectId = "kite"],
    ["members[0].delay", (_, g) => g.members[0].delay = -1],
    ["members[0].if", (_, g) => g.members[0].if = { "parameters.item": "kite" }],
    ["members[0].extra", (_, g) => g.members[0].extra = true],
    ["members[0].objectId", a => a.interactions[0].effect = { type: "moveObject", objectId: "scout", to: { location: "dunes" } }],
    ["details[0].about", a => a.locations[1].details = [{ about: "scout", text: "A fixed sign." }]],
    ["objects.guard.startingLocation", a => a.objects[2].startingLocation = "garden"],
    ["objects.scout.startingLocation", a => delete a.objects[4].startingLocation],
    ["objects.scout.startingLocation", (_, g, s) => delete s.neighbors.garden],
    ["itinerary", (_, g) => delete g.itinerary],
    ["itinerary", (_, g) => g.neighbors = {}],
    ["itinerary", (_, g) => g.itinerary = []],
    ["itinerary", (a, g) => { a.locations[1].parentLocation = "dunes"; g.itinerary = ["garden"]; a.world.onTurnStepEnd.pop(); }],
    ["neighbors", (_, g, s) => s.neighbors = Object.create({ garden: [] })],
    ["neighbors", (_, g, s) => s.neighbors = JSON.parse('{"__proto__":[],"garden":[]}')],
    ["neighbors.dunes", (_, g, s) => s.neighbors.dunes = null],
    ["neighbors.dunes", (_, g, s) => s.neighbors.dunes = ["garden", "garden"]],
    ["neighbors.garden", (_, g, s) => s.neighbors.garden.push("missing")],
    ["pursueIn", (_, g) => delete g.pursueIn],
    ["pursueIn", (_, g) => g.pursueIn.push("missing")],
    ["blockText", (_, g) => delete g.blockText],
    ["blockRetreat", (_, g) => g.blockRetreat = "yes"],
  ]);
});

test("contacts validate counts and each stationary assignment for every member", () => {
  rejects([
    ["onContact", (_, g) => g.onContact = [{}]],
    ["minStationary", (_, g, s, c) => c.minStationary = 3],
    ["minPresent", (_, g, s, c) => c.minPresent = 1.5],
    ["depart.location", (_, g, s, c) => c.depart = { location: "missing" }],
    ["eachStationary.property", a => delete a.objects[3].properties.roll],
    ["eachStationary.property", (_, g, s, c) => c.eachStationary.property = "guard.roll"],
    ["eachStationary.value", a => a.objects[3].properties.roll.max = 5],
    ["eachStationary.value", (_, g, s, c) => c.eachStationary.value = { brnd: 80 }],
    ["onContact[0].text", (_, g, s, c) => delete c.text],
    ["onContact[0].interrupt", (_, g, s, c) => c.interrupt = 1],
    ["onContact[0]", (_, g, s, c) => c.effects = []],
    ["onContact[0]", (_, g, s, c) => c.effect = set("alert", true)],
    ["onContact[0]", (_, g) => g.onContact = [{ effect: { type: "movePlayer", to: "dunes" } }]],
  ]);
});

test("competing placements and property writers fail within a rule and across simultaneous rules", () => {
  rejects([
    ["duplicate step move", a => a.world.onTurnStepEnd.push({ effect: move("kite", { location: "dunes" }, offstage) })],
    ["duplicate step move", a => a.world.onTurnStepEnd.push({ effect: move("coin", inventory, offstage) })],
    ["duplicate step writer", a => a.locations[0].onTurnStepEnd = [{ effect: set("world.alert", true) }]],
    ["duplicate write", a => a.world.onTurnStepEnd[0].effects.push(move("coin", here, offstage))],
    ["duplicate write", (_, g, s, c) => c.effects.push(set("guard.roll", 0))],
    ["duplicate write", (_, g, s, c) => c.effects.push(set("world.alert", true))],
    ["duplicate write", (_, g, s, c) => c.effects.push(move("kite", inventory, offstage))],
    ["duplicate contact writer", (_, g, s) => s.onContact = [{ effect: sweep() }]],
    ["duplicate contact writer", (_, g, s) => s.onContact = [{ effect: set("guard.roll", 0) }]],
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

test("author reports walk group rooms, verbs, members, automatic writes, deposits and the derived count", () => {
  const a = draft();
  a.locations.push({ id: "if", name: "Gallery", description: "A gallery.", routes: [] });
  a.world.roaming[1].neighbors.if = ["dunes"];
  a.world.onTurnStepEnd[1].effect.to = offstage;
  a.world.onTurnStepEnd[0].effects[0].to = { inside: "bag" };
  a.world.onTurnStepEnd.push({ effect: move("coin", { inside: "bag" }, here) });
  a.interactions.push({ verb: "toss", gmActionMeaning: "Toss a coin.", effect: move("coin", inventory, here), onSuccess: "Clink!" });
  const has = (id, path) => assert.ok(references(a, id).matches[0].references.includes(path), id + " at " + path);
  has("player.carriedCount", 'world.onTurnStepEnd[0].if["player.carriedCount"]');
  has("bag", "world.onTurnStepEnd[0].effects[0].to.inside");
  has("bag", "world.onTurnStepEnd[2].effect.from.inside");
  has("world.alert", "world.onTurnStepEnd[0].effects[1].property");
  has("open", "world.roaming[0].advanceOn[1]");
  has("guard", "world.roaming[0].members[0].objectId");
  has("dunes", "world.roaming[0].itinerary[2]");
  has("garden", "world.roaming[0].pursueIn[1]");
  has("if", 'world.roaming[1].neighbors["if"]');
  has("dunes", 'world.roaming[1].neighbors["if"][0]');
  const contact = "world.roaming[0].onContact[0].";
  has("deputy.roll", contact + "eachStationary.property");
  has("world.alert", contact + "effects[1].property");
  has("kite", contact + "effects[0].objectIds[0]");
  has("coin", contact + "effects[0].except[0].objectId");
  has("dunes", contact + "effects[0].except[0].if.at");
  has("garden", contact + "depart.location");
  assert.equal(references(a, "watch").matches[0].definition, "world.roaming[0]");
});
