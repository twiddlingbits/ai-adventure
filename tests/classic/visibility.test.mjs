import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal as resolve, scene } from "../../engine/classic/index.ts";
import { advance, fresh, rewind, save, view } from "../../game-server/classic/playthrough.ts";
import { action, operations } from "./engine/operations.ts";

const set = (property, value) => ({ type: "set", property, value });
const counter = { initial: 0, max: 10 };
const increment = property => ({ type: "increment", property, amount: 1 });
const take = item => action("take", item);
const south = action("move", "south"), north = action("move", "north"), wait = action("wait");
const allowed = { result: "allowed" };
const denied = { result: "blocked", text: "The tide is too high." };
const hidden = /canSeeInDarkIf|player\.potion|onMoveAttempt|destinationDark|canSeeDestination|hasLight|onStepResolved|system\.traveled/;

function night(potion = 0) {
  const a = structuredClone(starter);
  a.objects[1].properties.open = true;
  a.locations[0].dark = "You hear the surf.";
  a.locations[1].dark = "You smell the mint.";
  a.locations[1].gmNarrationGuidance = "Emphasize the green leaves.";
  a.player = {
    properties: { potion },
    canSeeInDarkIf: { anyOf: [{ "player.potion": { ">": 0 } }, { carrying: "glasses" }] },
    onTurnStepEnd: [{ if: { "player.potion": { ">": 0 } }, effect: { type: "decrement", property: "potion" } }],
  };
  a.objects.push(
    { id: "glasses", name: "Glasses", aliases: [], startingLocation: "dunes", portable: true,
      touch: "You feel the frames.", examination: "There are green lenses." },
    { id: "lamp", name: "Lamp", aliases: [], startingLocation: "dunes", portable: true,
      touch: "You feel the wick.", examination: "The wick is short.",
      properties: { lit: false }, givesLightIf: { "lamp.lit": true } },
  );
  a.interactions.push({ verb: "light", targetId: "lamp", gmActionMeaning: "Light the lamp.",
    effect: set("lit", true), onSuccess: "The wick catches." });
  return a;
}

test("glasses outlast the potion, dropping them stops the order, and touch, undo and restore recover sight", async () => {
  const a = night(1);
  const start = fresh(a, "Sam");
  assert.equal(scene(a, start.state).canSee, true);
  assert.equal(start.state.paths.dunes.south, "seen");
  const get = await play(a, start.state, "take the glasses and inspect the gate",
    operations(take("glasses"), action("examine", "gate")));
  assert.match(get.reply, /bolt slides sideways/i);
  assert.equal(get.state.properties["player.potion"], 0);
  const clear = save(a, advance(a, start, { text: "get glasses" }, get), { action: "save", saveName: "Clear" });
  const drop = action("drop", "glasses", { method: "drop", destination: "here" });
  const lost = await play(a, clear.state, "drop the glasses and take the lamp", operations(drop, take("lamp")));
  assert.equal(lost.state.positions.lamp.kind, "initial");
  assert.match(lost.reply, /hear the surf/);
  const dark = advance(a, clear, { text: "drop glasses" }, lost);
  const b = briefing(a, dark.state);
  assert.equal(view(a, dark).scene.canSee, false);
  assert.deepEqual(view(a, dark).scene.locationItems, []);
  assert.equal(b.dark, true);
  assert.deepEqual(b.objects.map(o => o.id), ["glasses", "lamp"]);
  assert.equal(b.routes[0].id, "south");
  assert.doesNotMatch(JSON.stringify([b, lost.reply]), /red kite|bolt|gate stands|green lenses/i);
  assert.doesNotMatch(JSON.stringify(view(a, dark)), hidden);
  const recovered = await play(a, dark.state, "find my glasses, then get the kite", operations(take("glasses"), take("kite")));
  assert.equal(recovered.state.positions.kite.kind, "held");
  for (const command of [{ action: "undo" }, { action: "restore", saveName: "Clear" }]) {
    const resumed = rewind(a, JSON.parse(JSON.stringify(dark)), command);
    assert.equal(view(a, resumed).scene.canSee, true);
    assert.ok(view(a, resumed).scene.locationItems.includes("Lamp"));
    assert.ok(!view(a, resumed).scene.locationItems.includes("Glasses"));
    const brief = briefing(a, resumed.state);
    assert.ok(!brief.dark);
    assert.match(brief.scene.description, /red kite/);
    assert.ok(brief.objects.some(o => o.id === "gate"));
    assert.doesNotMatch(JSON.stringify(brief), hidden);
  }
});

test("a lost lamp stops the order only when sight also goes away", async () => {
  const a = night();
  a.world = {
    onTurnStepEnd: [{ if: { carrying: "lamp" }, text: "A wave takes the lamp.",
      effect: { type: "moveObject", objectId: "lamp", from: { system: "inventory" }, to: { system: "offstage" } } }],
    onStepResolved: [{ firstMatch: [
      { if: [{ "system.hasLight": true }, { "system.canSee": true }], text: "The flame shines." },
      { if: [{ "system.hasLight": false }, { "system.canSee": true }], text: "The lenses work." },
      { if: { "system.canSee": false }, text: "You cannot see." },
    ] }],
  };
  const start = initialState(a);
  assert.deepEqual(briefing(a, start).routes, []);
  const light = resolve(a, start, action("light", "lamp"));
  assert.match(light.reply, /flame shines/);
  for (const glasses of [true, false]) {
    const before = glasses ? resolve(a, light.state, take("glasses")).state : light.state;
    const t = await play(a, before, "take the lamp, then the kite", operations(take("lamp"), take("kite")));
    assert.equal(t.state.positions.lamp.kind, "offstage");
    assert.equal(t.state.positions.kite.kind, glasses ? "held" : "initial");
    assert.equal(scene(a, t.state).canSee, glasses);
    assert.match(t.reply, glasses ? /lenses work/ : /cannot see/);
    assert.doesNotMatch(t.reply, /flame shines|Light still comes/);
  }
});

test("without a hook a new path needs sight at both ends and a traveled path survives darkness", () => {
  const a = night();
  const start = initialState(a);
  const light = resolve(a, start, action("light", "lamp")).state;
  assert.equal(resolve(a, light, south).outcome, "blocked");
  const glasses = resolve(a, start, take("glasses")).state;
  const trip = resolve(a, glasses, south);
  assert.equal(trip.state.location, "garden");
  assert.match(trip.reply, /Wild mint/);
  assert.equal(trip.state.paths.garden.north, "traveled");
  const dark = resolve(a, trip.state, action("drop", "glasses", { method: "drop", destination: "here" })).state;
  assert.equal(resolve(a, dark, north).state.location, "dunes");

  const briefSight = night(1);
  delete briefSight.locations[1].dark;
  const faded = resolve(briefSight, initialState(briefSight), wait).state;
  assert.equal(faded.paths.dunes.south, "seen");
  assert.equal(resolve(briefSight, faded, south).outcome, "blocked");
  briefSight.world = { onMoveAttempt: [
    { if: [{ "system.canSee": false }, { "system.destinationDark": false }, { "system.canSeeDestination": true }], ...allowed },
    denied,
  ] };
  const remembered = resolve(briefSight, initialState(briefSight), wait).state;
  assert.equal(resolve(briefSight, remembered, south).state.location, "garden");
});

test("move checks project the carried light and sight before costs, then the settled scene uses the actual facts", () => {
  for (const [item, hasLight, destinationDark, canSeeDestination, finalSight] of [
    ["floor", true, true, false, false],
    ["lamp", true, false, true, true],
    ["glasses", false, true, true, true],
    ["potion", false, true, true, false],
  ]) {
    const a = night(item === "potion" ? 1 : 0);
    a.world = { onMoveAttempt: [
      { if: [{ "system.hasLight": hasLight }, { "system.canSee": true }, { "system.destinationDark": destinationDark },
        { "system.canSeeDestination": canSeeDestination }], ...allowed },
      denied,
    ] };
    let s = initialState(a);
    if (hasLight) s = resolve(a, s, action("light", "lamp")).state;
    if (item === "glasses" || item === "lamp") s = resolve(a, s, take(item)).state;
    const preview = briefing(a, s);
    assert.equal(preview.routes[0].blocked, undefined, item);
    const t = resolve(a, s, south);
    assert.equal(t.state.location, "garden", item);
    assert.equal(scene(a, t.state).canSee, finalSight, item);
    assert.equal(t.interrupted, !finalSight, item);
    const facts = JSON.stringify([briefing(a, t.state), t.reply, t.observations, t.guidance]);
    assert.doesNotMatch(facts + JSON.stringify(preview), hidden);
    if (finalSight) assert.match(t.reply, /Wild mint/);
    else {
      assert.match(t.reply, /smell the mint/);
      assert.doesNotMatch(facts, /Wild mint|green leaves/i);
    }
  }
});

test("an unmatched hook admits a dark crossing but never reveals a hidden or unseen exit", async () => {
  const a = night();
  delete a.locations[0].dark;
  a.locations[1].routes.push({ id: "east", aliases: ["east"], label: "Secret stair", to: "garden" });
  a.world = { onMoveAttempt: [{ if: { "system.hasLight": false }, ...denied }] };
  const crossing = await play(a, initialState(a), "south", operations());
  assert.equal(crossing.state.location, "garden");
  const dark = briefing(a, crossing.state);
  assert.deepEqual(dark.routes.map(r => r.id), ["north"]);
  const guess = await play(a, crossing.state, "east", operations());
  assert.equal(guess.state.location, "garden");
  assert.doesNotMatch(JSON.stringify([dark, guess.reply]), /secret stair|tide/i);
  assert.equal(resolve(a, crossing.state, north).outcome, "blocked");

  a.world.onMoveAttempt = [allowed, denied];
  a.objects[1].properties.open = false;
  const hiddenGate = initialState(a);
  assert.deepEqual(briefing(a, hiddenGate).routes, []);
  assert.equal(resolve(a, hiddenGate, south).outcome, "blocked");
  a.objects[1].properties.open = true;
  a.locations[0].routes[0].blockers = [{ if: { at: "dunes" }, text: "A chain holds." }];
  const chained = resolve(a, initialState(a), south);
  assert.equal(chained.outcome, "blocked");
  assert.match(chained.reply, /chain holds/);
  assert.doesNotMatch(chained.reply, /tide/);
});

test("a travel spell cannot grant itself sight to pass the check, and previews do not spend a step or a draw", () => {
  const a = night();
  delete a.locations[0].dark;
  a.world = {
    properties: { refusals: counter },
    onMoveAttempt: [{ if: { "system.canSeeDestination": false }, ...denied }, allowed],
    onStepResolved: [{ if: [{ "system.traveled": false }, { "system.action": { in: ["blink"] } }],
      effect: increment("world.refusals") }],
  };
  a.interactions.push({ verb: "blink", gmActionMeaning: "Blink to the garden.",
    effects: [set("player.potion", { rnd: [2, 5] }), { type: "movePlayer", to: "garden" }], onSuccess: "Away." });
  const start = initialState(a);
  const original = structuredClone(start);
  const b = briefing(a, start);
  assert.equal(b.actions.find(row => row.verb === "blink").available, false);
  assert.equal(b.routes[0].blocked, denied.text);
  assert.deepEqual(start, original);
  const t = resolve(a, start, action("blink"));
  assert.equal(t.outcome, "blocked");
  assert.match(t.reply, /tide/);
  assert.equal(t.state.location, "dunes");
  assert.equal(t.state.properties["world.refusals"], 1);
  assert.equal(t.state.properties["player.potion"], 0);
  assert.equal(t.state.random, original.random);
  assert.deepEqual(t.state.paths, original.paths);
  const wearing = resolve(a, start, take("glasses")).state;
  const trip = resolve(a, wearing, action("blink"));
  assert.equal(trip.state.location, "garden");
  assert.notEqual(trip.state.random, original.random);
  assert.equal(trip.state.properties["world.refusals"], 0);
  assert.equal(trip.state.paths?.dunes?.south, undefined);
});

test("traveled counts loops, sublocations, spells and forced moves, once each, even after a refusal", () => {
  const a = structuredClone(starter);
  a.objects[1].properties.open = true;
  a.locations.push({ id: "crest", parentLocation: "dunes", name: "Crest", description: "High sand.", routes: [] });
  for (const to of ["dunes", "crest"]) a.locations[0].routes.push({ id: to, to, label: to, aliases: [] });
  const move = { type: "movePlayer", to: "garden" };
  a.interactions.push({ verb: "fly", gmActionMeaning: "Fly to the garden.", effect: move, onSuccess: "Whoosh." });
  a.world = {
    properties: { steps: counter, trips: counter, still: counter },
    onStepResolved: [
      { effect: increment("world.steps") },
      { if: { "system.traveled": true }, effect: increment("world.trips") },
      { if: { "system.traveled": false }, effect: increment("world.still") },
    ],
  };
  function check(request, location, traveled) {
    const t = resolve(a, initialState(a), request);
    assert.equal(t.state.location, location);
    assert.equal(t.state.properties["world.steps"], 1);
    assert.equal(t.state.properties["world.trips"], traveled ? 1 : 0);
    assert.equal(t.state.properties["world.still"], traveled ? 0 : 1);
    return t;
  }
  check(wait, "dunes", false);
  check(action("move", "dunes"), "dunes", true);
  check(action("move", "crest"), "crest", true);
  check(action("fly"), "garden", true);
  a.world.onMoveAttempt = [denied];
  assert.equal(check(south, "dunes", false).outcome, "blocked");
  a.world.onTurnStepEnd = [{ effect: move, text: "A wave carries you." }];
  const swept = check(south, "garden", true);
  assert.match(swept.reply, /tide.*wave carries/s);
  assert.equal(swept.state.paths?.dunes?.south, undefined);
});

test("a shorthand stage behaves like one rule for each eligible subject, including draws and interruptions", () => {
  const a = structuredClone(starter);
  const guards = ["first", "second", "third"];
  for (const id of guards) a.objects.push({ id, name: id, aliases: [], startingLocation: "garden", examination: "A guard.",
    properties: { ready: id !== "second", roll: 0 } });
  a.world = {
    properties: { total: counter },
    onStepResolved: [
      { forEach: guards, if: { "self.ready": true },
        effects: [set("self.ready", false), set("self.roll", { rnd: [1, 6] })] },
      { if: [{ "first.roll": { ">": 0 } }, { "third.roll": { ">": 0 } }], text: "Dice rattle.", interrupt: true },
      { if: { "second.roll": 0 }, effect: increment("world.total") },
    ],
  };
  const long = structuredClone(a);
  long.world.onStepResolved = long.world.onStepResolved.map(({ forEach, if: condition, ...rule }) =>
    ({ ...(forEach && { forEach }), if: condition, firstMatch: [rule] }));
  const run = game => resolve(game, initialState(game, [], 42), wait);
  const t = run(a);
  assert.deepEqual(t, run(long));
  assert.ok(t.state.properties["first.roll"] > 0);
  assert.equal(t.state.properties["second.roll"], 0);
  assert.ok(t.state.properties["third.roll"] > 0);
  assert.equal(t.state.properties["world.total"], 1);
  assert.equal(t.interrupted, true);
  assert.match(t.reply, /Dice rattle/);
});
