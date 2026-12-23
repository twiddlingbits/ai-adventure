import assert from "node:assert/strict";
import test from "node:test";
import { readCondition, validateAdventure } from "../../engine/classic/format/adventure.ts";
import { playInteractions } from "../../engine/classic/format/containers.ts";
import { references } from "../../scripts/classic/references.mjs";

const system = name => ({ system: name });
const move = (from, to, objectId = "ticket") => ({ type: "moveObject", objectId, from, to });
const sweep = from => ({ type: "moveObjects", objectIds: ["ticket"], from, to: system("offstage") });

function draft() {
  return {
    formatVersion: 27, id: "platform", contentVersion: 1, mode: "Classic",
    title: "Platform", premise: "Find a ticket.", gmVoice: "Plain.", startingLocation: "hall",
    locations: ["hall", "here", "offstage", "inventory"].map(id => ({ id, name: id, description: id, routes: [] })),
    objects: [
      { id: "ticket", name: "Ticket", aliases: [], portable: true, examination: "Valid today." },
      { id: "slot", name: "Slot", aliases: [], startingLocation: "hall", examination: "A ticket machine." },
      { id: "bag", name: "Bag", aliases: [], portable: true, startingLocation: "hall",
        container: { access: "always" }, examination: "Open." },
    ],
    objectives: [{ id: "find", text: "Find a ticket." }],
    interactions: [{
      verb: "press", targetId: "slot", gmActionMeaning: "Request a ticket.",
      blockers: [{ if: { notOffstage: "ticket" }, text: "Already issued." }],
      effect: move(system("offstage"), system("inventory")), onSuccess: "A fresh ticket.",
    }],
    endings: [{ outcome: "win", if: { notOffstage: "ticket" }, text: "Ready to travel." }],
  };
}

function rejects(edit, reason) {
  const a = draft();
  edit(a, a.interactions[0], a.objects[0]);
  assert.throws(() => validateAdventure(a), reason);
}

test("an explicit offstage source can supply a new item or replace one that began in play", () => {
  for (const placement of [{}, { startingLocation: "hall" }, { inside: "bag" }]) {
    const a = draft();
    Object.assign(a.objects[0], placement);
    const action = a.interactions[0];
    action.effects = [action.effect, move(system("inventory"), system("offstage"), "bag")];
    delete action.effect;
    const before = structuredClone(a);
    assert.deepEqual(validateAdventure(a), { usesRandom: false });
    assert.deepEqual(a, before);
  }
  rejects((a, action) => delete action.effect.from, /objects\.ticket: expected one initial placement/);
  rejects((a, action) => action.effect = move(system("inventory"), system("offstage")), /objects\.ticket:/);
  rejects((a, action) => action.effect.objectId = "bag", /objects\.ticket:/);
  rejects((a, action, ticket) => Object.assign(ticket, { startingLocation: "hall", inside: "bag" }), /objects\.ticket:/);
});

test("an offstage container starts empty and existing storage and pickup restrictions still apply", () => {
  const a = draft();
  delete a.objects[2].startingLocation;
  a.interactions[0].effect.objectId = "bag";
  a.objects[0].startingLocation = "hall";
  validateAdventure(a);
  const put = playInteractions(a).find(i => i.automaticPut);
  assert.deepEqual(put.effect, { type: "moveObject", objectId: "parameters.item", to: { inside: "bag" } });
  delete a.objects[0].startingLocation;
  a.objects[0].inside = "bag";
  assert.throws(() => validateAdventure(a), /objects\.ticket\.inside: expected a container at a location/);
  rejects((a, action, ticket) => ticket.take = { into: "bag" }, /required carrier/);
  rejects((a, action) => action.effect = move(system("offstage"), { inside: "bag" }, "bag"), /cannot be nested/);
});

test("system names have a specific role and never substitute for fixed item IDs", () => {
  const a = draft();
  a.interactions.push({
    verb: "shred", targetId: "slot", gmActionMeaning: "Shred the ticket.",
    parameters: { item: { type: "object", required: true } },
    effect: move(system("reachable"), system("offstage"), "parameters.item"), onSuccess: "Shredded.",
  });
  validateAdventure(a);
  a.interactions[1].effect = move(system("offstage"), system("here"), "parameters.item");
  assert.throws(() => validateAdventure(a), /objectId: .*fixed portable object ID/);
  rejects((a, action) => action.effect.from = system("reachable"), /explicit object parameter/);
  rejects((a, action) => action.effect.from = system("here"), /from\.system/);
  rejects((a, action) => action.effect.to = system("reachable"), /to\.system/);
  rejects((a, action) => action.effect.to = system("offstage"), /to\.system: .*enter play/);
  rejects((a, action) => action.effect.objectId = "slot", /fixed fixture/);
  rejects((a, action) => {
    action.effects = [action.effect, structuredClone(action.effect)];
    delete action.effect;
  }, /duplicate move subject/);
});

test("format 27 rejects obsolete syntax and malformed or ambiguous endpoints", () => {
  rejects(a => a.formatVersion = 26, /formatVersion: expected format 27/);
  for (const field of ["lost", "notLost"])
    rejects(a => a.endings[0].if = { [field]: "ticket" }, /endings\[0\]\.if\..*offstage/);
  for (const side of ["from", "to"]) {
    for (const value of ["inventory", "offstage", "here", "reachable", "lost", "consumed",
      {}, null, [], system("consumed"), system("lost"), system(true), { system: "inventory", extra: true },
      { location: "hall", system: "inventory" }, { inside: "bag", system: "offstage" }]) {
      rejects((a, action) => action.effect[side] = value, new RegExp("press[.]effect[.]" + side));
      rejects(a => a.world = { onTurnStepEnd: [{ effect: { ...move(system("inventory"), system("here")), [side]: value } }] },
        new RegExp("onTurnStepEnd.*effect[.]" + side));
    }
  }
});

test("automatic moves distinguish simultaneous sources by value, including batch selections", () => {
  const a = draft();
  a.objects[0].startingLocation = "hall";
  a.interactions[0].effect = { type: "moveObject", objectId: "ticket", to: system("offstage") };
  const issue = move(system("offstage"), { location: "here" });
  const collect = sweep([system("inventory"), system("here")]);
  a.world = { onTurnStepEnd: [{ effect: issue }, { effect: collect }] };
  validateAdventure(a);
  for (const source of [system("offstage"), system("inventory"), system("here"), { location: "offstage" }]) {
    a.world.onTurnStepEnd[2] = { effect: move(source, { location: "hall" }) };
    assert.throws(() => validateAdventure(a), /duplicate step move for ticket/);
  }
  for (const source of [undefined, system("reachable")])
    rejects(a => a.world = { onTurnStepEnd: [{ effect: move(source, system("here")) }] }, /effect\.from/);
  for (const sources of [[], ["inventory"], ["here"], [system("reachable")], [system("offstage")],
    [system("here"), system("here")], [{ system: "inventory", location: "hall" }]])
    rejects(a => a.world = { onTurnStepEnd: [{ effect: sweep(sources) }] }, /effect\.from/);
  for (const to of ["here", system("reachable")])
    rejects(a => a.world = { onTurnStepEnd: [{ effect: { ...sweep([system("inventory")]), to } }] }, /effect\.to/);
});

test("automatic room selection requires one selector, valid room sources and an ordinary destination", () => {
  const all = { type: "moveObjects", all: true, from: [{location:"hall"}], to: system("offstage") };
  const anyRoom = system("anyRoom");
  for (const [changes, reason] of [
    [{all: false}, /effect.all/],
    [{all: "true"}, /effect.all/],
    [{objectIds: ["bag"]}, /choose objectIds/],
    [{from: [{location:"missing"}]}, /from\[0\].location/],
    [{from: [{location:"hall"}, {location:"hall"}]}, /from.*distinct/],
    [{from: [anyRoom, anyRoom]}, /from.*distinct/],
    [{except: [{objectId:"slot", if:{at:"hall"}}]}, /except\[0\].objectId/],
    [{to: anyRoom}, /to.system/],
  ]) rejects(a => a.world = {onTurnStepEnd:[{effect:{...all,...changes}}]}, reason);
  const {all: unused, ...neither} = all;
  rejects(a => a.world = {onStepResolved:[{effect:neither}]}, /choose objectIds/);
  rejects(a => a.world = {onStepResolved:[{effect:move(anyRoom, anyRoom)}]}, /to.system/);
  rejects((a, action) => action.effect.from = anyRoom, /from.system/);

  const a = draft();
  a.world = {onTurnStepEnd:[{effect:{...all, from:[{location:"inventory"}, {location:"here"}, system("inventory")]}}]};
  const original = structuredClone(a);
  validateAdventure(a);
  assert.deepEqual(a, original);
  assert.ok(references(a, "inventory").matches[0].references.includes("world.onTurnStepEnd[0].effect.from[0].location"));
});

test("anyRoom conflicts with simultaneous loose sources, while other placements stay distinct", () => {
  const anywhere = system("anyRoom");
  const all = {type:"moveObjects", all:true, from:[{location:"hall"}], to:system("offstage")};
  for (const effect of [move(anywhere, system("here")), sweep([anywhere]), {...all, from:[anywhere]}]) {
    for (const overlapping of [all, move({location:"here"}, system("inventory")), sweep([system("here")])]) {
      rejects(a => a.world = {onTurnStepEnd:[{effect}, {effect:overlapping}]}, /duplicate step move for ticket/);
    }
    const a = draft();
    a.world = {onTurnStepEnd:[{effect}, {effect:move(system("offstage"), system("here"))},
      {effect:sweep([system("inventory")])}]};
    validateAdventure(a);
  }
});

test("a resolved rule can issue a fresh item and hide a fixture in one group", () => {
  const a = draft();
  a.interactions = [];
  a.objects.push({ id: "usher", name: "Usher", aliases: [], examination: "In uniform." });
  const hide = { type: "moveObject", objectId: "usher", to: system("offstage") };
  const rule = { if: { "usher.location": system("here") },
    effects: [move(system("offstage"), system("inventory")), hide] };
  a.world = { onStepResolved: [
    { if: { "system.action": { in: ["wait"] } }, firstMatch: [{ effect: { ...hide, to: system("here") } }] },
    { firstMatch: [rule] },
  ] };
  validateAdventure(a);
  assert.deepEqual(references(a, "here").matches[0].references, []);
  assert.deepEqual(references(a, "offstage").matches[0].references, []);
  hide.to = "offstage";
  assert.throws(() => validateAdventure(a), /effects\[1\]\.to/);
  hide.to = system("offstage");
  rule.if = { offstage: "usher" };
  assert.throws(() => validateAdventure(a), /objects\.usher\.portable/);
  rule.if = { "usher.location": system("offstage") };
  validateAdventure(a);
  rule.if = { "ticket.location": system("offstage") };
  assert.throws(() => validateAdventure(a), /ticket\.location.*nonportable fixture/);
});

test("offstage guards report the authored path and system values never link to rooms of the same name", () => {
  const a = draft();
  a.world = { onTurnStepEnd: [
    { if: { offstage: "ticket" }, effect: move(system("offstage"), { location: "offstage" }) },
    { effect: sweep([system("inventory"), system("here")]) },
  ] };
  for (const [field, expected] of [["offstage", true], ["notOffstage", false]])
    assert.deepEqual(readCondition({ [field]: "ticket" }), { kind: "offstage", field, id: "ticket", expected });
  const refs = id => references(a, id).matches[0].references;
  assert.ok(refs("ticket").includes("world.onTurnStepEnd[0].if.offstage"));
  assert.ok(refs("ticket").includes("interactions[0].blockers[0].if.notOffstage"));
  assert.deepEqual(refs("offstage"), ["world.onTurnStepEnd[0].effect.to.location"]);
  assert.deepEqual(refs("here"), []);
  assert.deepEqual(refs("inventory"), []);
});
