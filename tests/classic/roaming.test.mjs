import assert from "node:assert/strict";
import test from "node:test";
import { advanceRoaming, blockedRetreat, depart, initializeRoaming } from "../../engine/classic/core/roaming.ts";
import { draw } from "../../engine/classic/core/random.ts";

const guard = { objectId: "guard" };
const watch = {
  id: "watch", members: [guard], advanceOn: ["move", "look"], itinerary: ["gate", "hall"],
  pursueIn: ["gate", "hall", "stairs"], blockRetreat: true, blockText: "A spear bars the way.",
  onContact: [{ text: "Halt!" }],
};

function patrol(groups, starts = {}) {
  const locations = ["gate", "hall", "stairs", "vault", "yard"].map(id => ({ id }));
  locations.push({ id: "bench", parentLocation: "hall" });
  const objects = groups.flatMap(group => group.members.map(({ objectId: id }) =>
    ({ id, startingLocation: starts[id] })));
  const a = { locations, objects, world: { roaming: groups } };
  const s = {
    location: "yard", properties: {}, random: "0",
    positions: Object.fromEntries(objects.map(({ id }) => [id, { kind: "initial" }])),
  };
  initializeRoaming(a, s);
  return { a, s };
}

test("games without roaming keep their original state and make no draws", () => {
  const a = {};
  const s = { random: "0" };
  initializeRoaming(a, s);
  assert.equal(blockedRetreat(a, s, "hall"), undefined);
  assert.deepEqual(advanceRoaming(a, s, "move"), []);
  assert.deepEqual(s, { random: "0" });
});

test("delays count only eligible advances and the same finite itinerary ends separately for each guard", () => {
  const { a, s } = patrol([{ ...watch, if: { "world.awake": true },
    members: [guard, { objectId: "deputy", delay: 2 }] }]);
  const step = (verb, first, second) => {
    assert.deepEqual(advanceRoaming(a, s, verb), []);
    assert.deepEqual([s.positions.guard.location, s.positions.deputy.location], [first, second]);
  };
  step("move");
  s.properties["world.awake"] = true;
  step("look", "gate");
  step("take", "gate");
  s.properties["world.awake"] = false;
  step("move", "gate");
  s.properties["world.awake"] = true;
  step("move", "hall");
  step("look", undefined, "gate");
  step("move", undefined, "hall");
  step("move");
  assert.deepEqual(s.positions, { guard: { kind: "initial" }, deputy: { kind: "initial" } });
  assert.equal(s.random, "0");
});

test("a wanderer avoids an immediate return unless forced and stays at a dead end without drawing", () => {
  const { a, s } = patrol([{ id: "scout", members: [guard], advanceOn: ["move"],
    neighbors: { gate: ["hall"], hall: ["gate", "stairs"], stairs: ["hall"] } },
  { id: "sentry", members: [{ objectId: "deputy" }], advanceOn: ["move"], neighbors: { vault: [] } }],
  { guard: "gate", deputy: "vault" });
  assert.deepEqual(s.positions, { guard: { kind: "initial" }, deputy: { kind: "initial" } });
  for (const location of ["hall", "stairs", "hall", "gate"]) {
    assert.deepEqual(advanceRoaming(a, s, "move"), []);
    assert.deepEqual(s.positions.guard, { kind: "placed", location });
    assert.deepEqual(s.positions.deputy, { kind: "placed", location: "vault" });
    assert.equal(s.random, "0");
  }
});

test("an activated wanderer can meet the player at its starting room before leaving", () => {
  const { a, s } = patrol([{ id: "scout", members: [guard], advanceOn: ["move"],
    neighbors: { gate: ["stairs", "hall"] }, onContact: watch.onContact }], { guard: "gate" });
  s.location = "gate";
  assert.deepEqual(advanceRoaming(a, s, "wait"), []);
  assert.equal(s.positions.guard.kind, "initial");
  assert.equal(s.random, "0");
  assert.deepEqual(advanceRoaming(a, s, "move"), [
    { rule: watch.onContact[0], present: ["guard"], stationary: ["guard"] },
  ]);
  assert.equal(s.positions.guard.location, "gate");
  assert.notEqual(s.random, "0");
});

test("neighbor choices draw in group and member order and repeat from a JSON save", () => {
  const neighbors = { hall: ["gate", "stairs", "vault"], gate: ["hall"], stairs: ["hall"], vault: ["hall"] };
  const { a, s } = patrol([
    { id: "pair", members: [guard, { objectId: "deputy" }], neighbors, advanceOn: ["move"] },
    { id: "solo", members: [{ objectId: "scout" }], neighbors, advanceOn: ["move"] },
  ], { guard: "hall", deputy: "hall", scout: "hall" });
  const saved = JSON.stringify(s);
  advanceRoaming(a, s, "move");
  assert.deepEqual(Object.values(s.positions).map(p => p.location), ["stairs", "gate", "stairs"]);
  const expected = { random: "0" };
  for (let i = 0; i < 3; i++) draw(expected, { rnd: [0, 2] });
  assert.equal(s.random, expected.random);
  const restored = JSON.parse(saved);
  advanceRoaming(a, restored, "move");
  assert.deepEqual(restored, s);
});

test("movement guards see no partial arrivals and first-match contact guards see them all", () => {
  const pair = { if: { reachable: "deputy" }, text: "Together!" };
  const response = { if: { reachable: "guard" }, text: "Here!" };
  const { a, s } = patrol([
    { ...watch, onContact: [pair, { text: "Alone." }] },
    { ...watch, id: "reserve", members: [{ objectId: "deputy" }], if: { notReachable: "guard" },
      onContact: [response] },
  ]);
  s.location = "gate";
  assert.deepEqual(advanceRoaming(a, s, "move"), [
    { rule: pair, present: ["guard"], stationary: [] },
    { rule: response, present: ["deputy"], stationary: [] },
  ]);
});

test("entering a guard's room stops a crossing, and following into a new room counts as arriving", () => {
  const waiting = { minStationary: 1, text: "Still here!" };
  const { a, s } = patrol([{ ...watch, onContact: [waiting, ...watch.onContact] }]);
  advanceRoaming(a, s, "move");
  s.location = "gate";
  assert.deepEqual(advanceRoaming(a, s, "move"), [
    { rule: waiting, present: ["guard"], stationary: ["guard"] },
  ]);
  assert.equal(s.positions.guard.location, "gate");
  s.location = "bench";
  assert.deepEqual(advanceRoaming(a, s, "move"), [
    { rule: watch.onContact[0], present: ["guard"], stationary: [] },
  ]);
  assert.equal(s.positions.guard.location, "hall");
  assert.equal(blockedRetreat(a, s, "gate"), watch.blockText);
  assert.equal(blockedRetreat(a, s, "stairs"), undefined);
  const save = structuredClone(s);
  assert.deepEqual(advanceRoaming(a, s, "take"), []);
  assert.equal(blockedRetreat(a, s, "gate"), watch.blockText);
  assert.deepEqual(s, save);
  assert.equal(advanceRoaming(a, s, "move")[0].rule, waiting);
  assert.equal(blockedRetreat(a, s, "gate"), undefined);
  s.location = "yard";
  assert.deepEqual(advanceRoaming(a, s, "move"), []);
  assert.equal(s.positions.guard.kind, "initial");
});

test("leaving pursuit territory clears the block on a skipped step, even while a group is suspended", () => {
  const { a, s } = patrol([{ ...watch, if: { "world.awake": true } }]);
  s.properties["world.awake"] = true;
  advanceRoaming(a, s, "move");
  s.location = "hall";
  advanceRoaming(a, s, "move");
  assert.equal(blockedRetreat(a, s, "gate"), watch.blockText);
  s.properties["world.awake"] = false;
  assert.equal(blockedRetreat(a, s, "gate"), undefined);
  s.location = "yard";
  advanceRoaming(a, s, "take");
  s.location = "hall";
  s.properties["world.awake"] = true;
  assert.equal(blockedRetreat(a, s, "gate"), undefined);
  s.location = "stairs";
  assert.deepEqual(advanceRoaming(a, s, "move"), []);
  assert.equal(s.positions.guard.kind, "initial");
});

test("disabling a member withdraws it on a skipped verb and the patrol resumes at its next stop", () => {
  const { a, s } = patrol([{ ...watch, itinerary: ["gate", "hall", "stairs"],
    members: [{ ...guard, if: { "guard.ready": true } }] }]);
  s.properties["guard.ready"] = true;
  advanceRoaming(a, s, "move");
  s.location = "hall";
  advanceRoaming(a, s, "move");
  assert.equal(blockedRetreat(a, s, "gate"), watch.blockText);
  s.properties["guard.ready"] = false;
  assert.equal(blockedRetreat(a, s, "gate"), undefined);
  assert.deepEqual(advanceRoaming(a, s, "wait"), []);
  assert.equal(s.positions.guard.kind, "initial");
  s.properties["guard.ready"] = true;
  assert.deepEqual(advanceRoaming(a, s, "look"), []);
  assert.equal(s.positions.guard.location, "stairs");
});

test("only surviving members count toward a stationary attack, and a withdrawn member can return", () => {
  const attack = { minPresent: 2, minStationary: 1, eachStationary: { property: "roll", value: { rnd: [1, 6] } } };
  const { a, s } = patrol([{ ...watch, members: [
    { ...guard, if: { "guard.ready": true } }, { objectId: "deputy" }, { objectId: "scout", delay: 1 },
  ], itinerary: ["gate", "hall", "stairs", "vault"],
    onContact: [{ minStationary: 2, text: "Two strikes." }, attack, ...watch.onContact] }]);
  s.properties["guard.ready"] = true;
  advanceRoaming(a, s, "move");
  s.location = "hall";
  assert.deepEqual(advanceRoaming(a, s, "look"), [
    { rule: watch.onContact[0], present: ["guard", "deputy"], stationary: [] },
  ]);
  s.properties["guard.ready"] = false;
  assert.deepEqual(advanceRoaming(a, s, "move"), [
    { rule: attack, present: ["deputy", "scout"], stationary: ["deputy"] },
  ]);
  assert.equal(s.positions.guard.kind, "initial");
  assert.equal(s.random, "0");
  s.properties["guard.ready"] = true;
  s.location = "yard";
  advanceRoaming(a, s, "move");
  assert.equal(s.positions.guard.location, "stairs");
});

test("a selected departure waits for success, clears pursuit and moves or retires only those present", () => {
  for (const destination of ["offstage", { location: "vault" }]) {
    const { a, s } = patrol([{ ...watch, members: [guard, { objectId: "deputy" }, { objectId: "scout", delay: 1 }],
      itinerary: ["gate", "hall", "stairs"], onContact: [{ depart: destination }] }]);
    advanceRoaming(a, s, "look");
    s.location = "hall";
    const [contact] = advanceRoaming(a, s, "move");
    assert.equal(blockedRetreat(a, s, "gate"), watch.blockText);
    assert.deepEqual(contact.present, ["guard", "deputy"]);
    depart(a, s, contact);
    assert.equal(blockedRetreat(a, s, "gate"), undefined);
    const expected = destination === "offstage" ? { kind: "initial" } : { kind: "placed", location: "vault" };
    assert.deepEqual(s.positions, { guard: expected, deputy: expected, scout: { kind: "placed", location: "gate" } });
    s.location = "yard";
    advanceRoaming(a, s, "look");
    assert.equal(s.positions.guard.location, destination === "offstage" ? undefined : "stairs");
    assert.equal(s.positions.scout.location, "hall");
  }
});
