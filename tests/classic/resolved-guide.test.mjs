import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal as resolve } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";

const guide = readFileSync(new URL("../../authoring/classic/FORMAT.md", import.meta.url), "utf8");
const move = room => ({ type: "moveObject", objectId: "gate", to: { location: room } });
const open = value => ({ type: "set", property: "gate.open", value });
const stage = effect => ({ firstMatch: [{ effect }] });

test("the guide's arrival condition governs the whole rule in either field order", () => {
  const section = guide.split("### A consequence on arrival")[1];
  const { onEnter: [rule] } = JSON.parse(section.match(/\x60{3}json\s+([^\x60]+)/)[1]);
  function arrive(on, entry) {
    const a = structuredClone(starter);
    a.objects.find(o => o.id === "gate").properties.open = true;
    a.objects.push({ id: "lamp", name: "Lamp", aliases: [], startingLocation: "garden",
      examination: "A brass lamp.", properties: { on } });
    a.locations[1].onEnter = [entry];
    return resolve(a, initialState(a), action("move", "south"));
  }
  for (const on of [true, false]) {
    const result = arrive(on, rule);
    assert.deepEqual(arrive(on, Object.fromEntries(Object.entries(rule).reverse())), result);
    assert.equal(result.state.location, "garden");
    assert.equal(result.state.properties["lamp.on"], false);
    assert.equal(result.reply.includes(rule.text), on);
  }
});

test("firstMatch uses array order when both alternatives match", () => {
  const a = structuredClone(starter);
  const first = { if: { at: "dunes" }, text: "A gull calls." };
  const second = { text: "The wind drops." };
  for (const [winner, skipped] of [[first, second], [second, first]]) {
    a.world = { onStepResolved: [{ firstMatch: [winner, skipped] }] };
    const result = resolve(a, initialState(a), action("wait"));
    assert.ok(result.reply.includes(winner.text));
    assert.ok(!result.reply.includes(skipped.text));
  }
});

test("the guide's guard arrives, blocks a retreat, rolls once and eventually leaves", () => {
  const section = guide.split("### World rules after movement")[1];
  const [guard, world] = [...section.matchAll(/\x60{3}json\s+([^\x60]+)/g)].slice(0, 2).map(match => JSON.parse(match[1]));
  const a = { ...starter, ...world, objects: [...starter.objects, guard] };
  const start = initialState(a);
  assert.doesNotMatch(JSON.stringify(briefing(a, start)), /guard|watchman|rounds/i);
  const first = resolve(a, start, action("open", "gate"));
  const arrival = resolve(a, first.state, action("wait"));
  assert.match(arrival.reply, /A guard walks in/);
  const garden = resolve(a, arrival.state, action("move", "south"));
  assert.match(garden.reply, /A guard walks in/);
  assert.equal(garden.state.previousLocations.guard, "dunes");
  const saved = structuredClone(garden.state);
  const back = action("move", "north");
  const blocked = resolve(a, garden.state, back);
  assert.equal(blocked.outcome, "blocked");
  assert.match(blocked.reply, /bars the way back.*peers at you/s);
  assert.notEqual(blocked.state.random, start.random);
  assert.deepEqual(saved, garden.state);
  assert.deepEqual(resolve(a, saved, back), blocked);
  const alone = resolve(a, blocked.state, action("wait"));
  assert.equal(alone.state.positions.guard.kind, "initial");
  assert.equal(alone.state.random, blocked.state.random);
  assert.equal(resolve(a, alone.state, back).state.location, "dunes");
});

test("previous room includes the action before the world moves the same fixture again", () => {
  const a = structuredClone(starter);
  a.interactions.push({ verb: "push", gmActionMeaning: "Push the gate.", effect: move("garden"), onSuccess: "It shifts." });
  a.world = { onStepResolved: [{ firstMatch: [
    { if: { "gate.previousLocation": { system: "here" } }, effect: move("dunes"), text: "It springs back." },
  ] }] };
  const before = initialState(a);
  const t = resolve(a, before, action("push"));
  assert.match(t.reply, /springs back/);
  assert.equal(t.state.previousLocations.gate, "dunes");
  assert.equal(t.state.positions.gate.location, "dunes");
  assert.equal(before.previousLocations, undefined);
});

test("a travel restriction applies to loops, sublocations and the availability of a travel spell", () => {
  const a = structuredClone(starter);
  a.locations.push({ id: "crest", name: "Crest", parentLocation: "dunes", description: "High sand.", routes: [] });
  for (const to of ["dunes", "crest"]) a.locations[0].routes.push({ id: to, to, label: to, aliases: [] });
  a.interactions.push({ verb: "fly", gmActionMeaning: "Fly to the garden.", effect: { type: "movePlayer", to: "garden" }, onSuccess: "Whoosh." });
  a.world = { onMoveAttempt: [{ if: { "gate.open": false }, result: "blocked", text: "A storm pins you down." }] };
  const s = initialState(a);
  assert.equal(briefing(a, s).actions.find(x => x.verb === "fly").available, false);
  for (const request of [action("move", "dunes"), action("move", "crest"), action("fly")]) {
    const t = resolve(a, s, request);
    assert.equal(t.outcome, "blocked");
    assert.match(t.reply, /storm/);
    assert.deepEqual(t.state.paths, s.paths);
  }
});

test("examination never describes the new status of a fixture that left the room", () => {
  const a = structuredClone(starter);
  a.objects.find(o => o.id === "gate").status = [
    { if: { "gate.open": true }, text: "Secret on the other side." }, { text: "Still locked." },
  ];
  a.world = { onStepResolved: [{ firstMatch: [{ effects: [move("garden"), open(true)] }] }] };
  const t = resolve(a, initialState(a), action("examine", "gate"));
  assert.equal(t.state.properties["gate.open"], true);
  assert.match(t.reply, /Still locked/);
  assert.doesNotMatch(t.reply, /Secret/);
});

test("an unchanged hidden fixture and cancelling writes do not consume Undo", async () => {
  const a = structuredClone(starter);
  a.objects.find(o => o.id === "gate").initiallyHidden = true;
  a.world = { onStepResolved: [
    stage({ type: "moveObject", objectId: "gate", to: { system: "offstage" } }),
    stage(open(true)), stage(open(false)),
  ] };
  const s = initialState(a);
  const t = await play(a, s, "look around", operations(action("look")));
  assert.deepEqual(t.state, s);
  assert.equal(t.event.meaningful, false);
});
