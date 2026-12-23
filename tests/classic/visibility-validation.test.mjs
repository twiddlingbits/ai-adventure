import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { stageRules } from "../../engine/classic/format/steps.ts";
import { references } from "../../scripts/classic/references.mjs";

const set = property => ({ type: "set", property, value: true });

function rejects(path, edit) {
  const a = structuredClone(starter);
  a.world = {};
  edit(a);
  assert.throws(() => validateAdventure(a), error => error.message.startsWith("Invalid adventure at " + path), path);
}

test("personal sight uses ordinary conditions without depending on reach or sight itself", () => {
  const a = structuredClone(starter);
  a.player = { canSeeInDarkIf: [] };
  validateAdventure(a);
  a.player.properties = { sight: 2 };
  a.player.canSeeInDarkIf = [
    { anyOf: [{ "player.sight": { ">": 0 } }, { carrying: "kite" }] }, { "gate.open": true },
  ];
  const refs = id => references(a, id).matches[0].references;
  assert.deepEqual(refs("player.sight"), ['player.canSeeInDarkIf[0].anyOf[0]["player.sight"]']);
  assert.ok(refs("kite").includes("player.canSeeInDarkIf[0].anyOf[1].carrying"));
  assert.ok(refs("gate.open").includes('player.canSeeInDarkIf[1]["gate.open"]'));
  for (const guard of [
    { reachable: "gate" }, { anyOf: [{ carrying: "kite" }, { notReachable: "gate" }] },
    { "system.canSee": true }, { "system.hasLight": false }, { "gate.open": 1 },
    { "player.missing": 1 }, { carrying: "unknown" }, { "parameters.item": "kite" },
  ]) rejects("player.canSeeInDarkIf", draft => draft.player = { canSeeInDarkIf: guard });
});

test("move checks are read-only and require exactly one result with a reason only for refusals", () => {
  const allowed = { result: "allowed" }, blocked = { result: "blocked", text: "No view ahead." };
  for (const rule of [allowed, blocked, { ...allowed, forEach: ["gate"] }])
    validateAdventure({ ...starter, world: { onMoveAttempt: [rule] } });
  rejects("world.travelBlockers", a => a.world.travelBlockers = [{ if: { carrying: "kite" }, text: "Stop." }]);
  for (const rule of [
    null, {}, { result: "pass" }, { result: "blocked" }, { ...blocked, text: " " }, { ...allowed, text: "Clear." },
    { ...allowed, effect: set("gate.open") }, { ...blocked, effects: [set("gate.open")] }, { ...blocked, interrupt: true },
    { ...allowed, if: { "self.open": false } }, { ...allowed, forEach: ["gate", "gate"] },
  ]) rejects("world.onMoveAttempt[0]", a => a.world.onMoveAttempt = [rule]);
});

test("derived facts are Boolean and scoped to the right hook, including alternatives and counts", () => {
  const attempt = guard => a => a.world.onMoveAttempt = [{ if: guard, result: "allowed" }];
  const resolved = guard => a => a.world.onStepResolved = [{ firstMatch: [{ if: guard, text: "Wind." }] }];
  const count = guard => ({ count: { objects: ["gate"], atLeast: 1, if: guard } });
  const current = ["system.hasLight", "system.canSee"];
  const destination = ["system.destinationDark", "system.canSeeDestination"];
  for (const field of [...current, ...destination, "system.traveled"]) {
    const inAttempt = field !== "system.traveled";
    const inResolved = !destination.includes(field);
    for (const value of [true, false, 0, "true", { becomes: true }]) {
      const guard = { [field]: value };
      for (const [hook, edit, available] of [
        ["onMoveAttempt", attempt(count(guard)), inAttempt],
        ["onStepResolved", resolved({ anyOf: [guard, { at: "dunes" }] }), inResolved],
      ]) {
        if (available && typeof value === "boolean") {
          const a = structuredClone(starter);
          a.world = {};
          edit(a);
          validateAdventure(a);
        } else rejects("world." + hook + "[0]", edit);
      }
    }
    rejects("world.onTurnStepEnd[0].if", a => a.world.onTurnStepEnd = [{ if: { [field]: true }, effect: set("gate.open") }]);
    rejects("world.onStepResolved[0].effect.property", a => a.world.onStepResolved = [{ effect: set(field) }]);
    rejects("objects.system.properties.", a => a.objects.push({
      id: "system", name: "Panel", examination: "Blank.", startingLocation: "dunes", aliases: [],
      properties: { [field.split(".")[1]]: false },
    }));
  }
});

test("a single rule keeps the stage filter separate and preserves exact author reference paths", () => {
  const a = structuredClone(starter);
  const rule = { effects: [set("self.open")], text: "The latch clicks.", interrupt: true };
  const stage = { forEach: ["gate"], if: [{ "system.traveled": true }, { "self.open": false }], ...rule };
  a.world = {
    properties: { warned: false },
    onMoveAttempt: [{ forEach: ["gate"], if: [
      { "self.open": true }, { "system.hasLight": false }, { "system.destinationDark": true },
      { anyOf: [{ "system.canSeeDestination": true }, { carrying: "kite" }] },
    ], result: "allowed" }],
    onStepResolved: [stage, { if: { "system.canSee": false }, effect: set("warned") }, { text: "The wind rises." }],
  };
  const original = structuredClone(a);
  assert.deepEqual(stageRules(stage), [rule]);
  assert.deepEqual(stageRules({ firstMatch: [rule] }), [rule]);
  const refs = id => references(a, id).matches[0].references;
  assert.ok(refs("gate.open").includes('world.onMoveAttempt[0].if[0]["self.open"]'));
  assert.ok(refs("kite").includes("world.onMoveAttempt[0].if[3].anyOf[1].carrying"));
  assert.ok(refs("gate.open").includes('world.onStepResolved[0].if[1]["self.open"]'));
  assert.ok(refs("gate.open").includes("world.onStepResolved[0].effects[0].property"));
  assert.deepEqual(refs("world.warned"), ["world.onStepResolved[1].effect.property"]);
  assert.deepEqual(a, original);
});

test("shorthand rejects mixed forms and uses the same effect and subject checks as a rule list", () => {
  const effect = set("gate.open");
  for (const stage of [
    null, {}, { if: { at: "garden" } }, { firstMatch: null }, { interrupt: true }, { text: "" }, { effects: [] },
    { effect, effects: [effect] }, { effects: [effect, effect] }, { forEach: ["gate"], effect },
    { effect: set("self.open") }, { effect: { type: "movePlayer", to: "garden" } },
    ...[{ effect }, { effects: [effect] }, { text: "Mixed." }, { interrupt: false }].map(fields => ({ ...fields, firstMatch: [{ effect }] })),
  ]) rejects("world.onStepResolved[0]", a => a.world.onStepResolved = [stage]);
});
