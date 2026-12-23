import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal, scene } from "../../engine/classic/index.ts";
import { advance, fresh, rewind, view } from "../../game-server/classic/playthrough.ts";
import { references } from "../../scripts/classic/references.mjs";
import { action, operations } from "./engine/operations.ts";

const set = (property, value) => ({ type: "set", property, value });
const tick = property => ({ effect: { type: "decrement", property, amount: 1 } });
const move = (to, text, overrideRequestedMove = false) =>
  ({ effect: { type: "movePlayer", to, overrideRequestedMove }, text });
const wait = action("wait");
const south = action("move", "south");
const run = (a, s, ...steps) => play(a, s, "try", operations(...steps));

function coast() {
  const a = structuredClone(starter);
  a.objects[1].properties.open = true;
  a.locations[0].routes[0].gmNarrationGuidance = "Cross the garden threshold.";
  a.locations[1].onEnter = [{ effect: set("world.mint", true), text: "Mint brushes your legs." }];
  a.locations.push({ id: "tower", name: "Tower", description: "A beacon.", routes: [],
    onEnter: [{ effect: set("world.safe", true), text: "You climb the tower." }] });
  a.world = { properties: { mint: false, safe: false } };
  return a;
}

test("world clocks tick once per applicable phase, including blocked steps, and undo restores them", async () => {
  const a = coast();
  Object.assign(a.world.properties, { morning: 7, afternoon: 7, secretSteps: 7, tide: { initial: 7, max: 7, label: "tide" } });
  a.world.onTurnStart = [tick("morning")];
  a.world.onTurnStepEnd = [tick("secretSteps"), tick("tide")];
  a.world.onTurnEnd = [tick("afternoon")];
  const start = fresh(a, "Sam");
  const turn = await run(a, start.state, wait, action("look"), action("open", "gate"));
  assert.deepEqual(turn.state.properties, { ...start.state.properties,
    "world.morning": 5, "world.afternoon": 6, "world.secretSteps": 4, "world.tide": 4 });
  assert.match(scene(a, turn.state).description, /4\/7 tide/);
  assert.doesNotMatch(JSON.stringify(briefing(a, turn.state)), /secretSteps|world\./);
  assert.deepEqual(rewind(a, advance(a, start, { text: "try" }, turn), { action: "undo" }).state, start.state);
});

test("one snapshot across owners, then world reactions before object, player and room reactions", () => {
  const a = coast();
  a.locations[0].properties = { bell: 1 };
  a.locations[0].onTurnStepEnd = [tick("bell")];
  a.objects[1].properties.bell = 1;
  a.objects[1].onTurnStepEnd = [tick("bell")];
  a.world.properties.bell = 1;
  a.world.onTurnStepEnd = [tick("bell"), { if: { "world.bell": 0 }, effect: set("mint", true) }];
  a.locations[1].properties = { count: 2 };
  a.locations[1].onTurnStepEnd = [{ ...tick("count"), if: { "world.bell": 1 }, text: "Remote tick." }];
  a.player = { properties: { count: 3 }, onTurnStepEnd: [{ ...tick("count"), if: { "world.bell": 1 } }] };
  const watched = ["world.bell", "gate.bell", "player.count", "dunes.bell"];
  for (const [i, owner] of [a.world, a.objects[1], a.player, a.locations[0]].entries())
    owner.onPropertyChange = [{ if: { [watched[i]]: { becomes: i === 2 ? 2 : 0 } }, text: "Chime " + i + "." }];
  const turn = resolveProposal(a, initialState(a), wait);
  assert.equal(turn.state.properties["world.mint"], false);
  assert.equal(turn.state.properties["garden.count"], 1);
  assert.equal(turn.state.properties["player.count"], 2);
  assert.match(turn.reply, /Chime 0. Chime 1. Chime 2. Chime 3\./);
  assert.doesNotMatch(turn.reply, /Remote tick/);
  assert.equal(resolveProposal(a, turn.state, wait).state.properties["world.mint"], true);
});

test("world and local draws run in order, skip false guards and repeat after undo", async () => {
  const a = coast();
  const roll = property => ({ effect: set(property, { rnd: [1, 6] }) });
  Object.assign(a.world.properties, { first: 2, skipped: 0, second: 0, flag: false });
  a.world.onTurnStepEnd = [{ ...roll("skipped"), if: { at: "garden" } }, roll("first"), roll("second")];
  a.locations[0].properties = { third: 0 };
  a.locations[0].onTurnStepEnd = [roll("third")];
  a.world.onPropertyChange = [{ if: { "world.second": { becomes: 1 } }, effect: set("flag", { brnd: 100 }) }];
  const start = fresh(a, "Sam", 0);
  const turn = await run(a, start.state, wait);
  assert.deepEqual(turn.state.properties, { ...start.state.properties, "world.second": 1, "dunes.third": 2, "world.flag": true });
  const restored = rewind(a, advance(a, start, { text: "try" }, turn), { action: "undo" });
  assert.deepEqual((await run(a, restored.state, wait)).state, turn.state);
  assert.doesNotMatch(JSON.stringify(briefing(a, turn.state)), /rnd|random|world\./);
});

test("only the selected world move can override travel, with no route or entry leak", async () => {
  for (const override of [true, false]) {
    const a = coast();
    a.world.onTurnStepEnd = [move("dunes", "Still here.", true), move("tower", "Swept away.", override),
      move("tower", "Second wave.", true), { effect: set("gate.open", false) }];
    a.locations[0].onTurnStepEnd = [move("tower", "Local wave.", true)];
    const s = initialState(a);
    for (const turn of [resolveProposal(a, s, south), await play(a, s, "south", operations()), await run(a, s, south)]) {
      assert.equal(turn.state.location, override ? "tower" : "garden");
      assert.equal(turn.state.properties["world.mint"], !override);
      assert.equal(turn.state.properties["world.safe"], override);
      assert.equal(turn.state.properties["gate.open"], false);
      assert.equal(turn.state.visits[turn.state.location], 1);
      assert.equal(turn.state.visits[override ? "garden" : "tower"], undefined);
      assert.equal(turn.state.paths?.dunes?.south === "traveled", !override);
      assert.doesNotMatch(turn.reply, /Still here|Second wave|Local wave/);
      if (override) {
        assert.match(turn.reply, /Swept away/);
        assert.doesNotMatch(JSON.stringify([turn.reply, turn.guidance]), /Mint brushes|garden threshold|Wild mint/);
      } else assert.doesNotMatch(turn.reply, /Swept away/);
    }
  }
});

test("a world deadline respects a safe room, a loop, an undo and a saved response", async () => {
  const a = coast();
  a.locations[0].routes.push({ id: "circle", to: "dunes", label: "Circle the dunes", aliases: ["circle"] });
  a.world.onTurnStepEnd = [{ ...move("tower", "Swept away."), if: { at: "dunes" } }];
  const start = fresh(a, "Sam");
  const loop = resolveProposal(a, start.state, action("move", "circle"));
  assert.equal(loop.state.location, "dunes");
  assert.equal(loop.state.paths.dunes.circle, "traveled");
  const escape = await run(a, start.state, south, wait);
  assert.equal(escape.state.location, "garden");
  assert.doesNotMatch(escape.reply, /Swept away/);
  a.world.onTurnStepEnd[0].effect.overrideRequestedMove = true;
  const crossing = await run(a, start.state, action("move", "circle"));
  assert.equal(crossing.state.location, "tower");
  assert.notEqual(crossing.state.paths?.dunes?.circle, "traveled");
  const recorded = advance(a, start, { text: "circle" }, crossing);
  assert.deepEqual(view(a, recorded, recorded.receipts[0]), view(a, recorded));
  const undone = rewind(a, recorded, { action: "undo" });
  assert.deepEqual(undone.state, start.state);
  assert.deepEqual(await run(a, undone.state, action("move", "circle")), crossing);
});

test("a blocked departure permits an automatic move and its interruption stops later actions", async () => {
  const a = coast();
  a.locations[0].routes[0].blockers = [{ if: { "gate.open": true }, text: "Too windy." }];
  a.world.onTurnStepEnd = [{ ...move("tower", "A wave lifts you."), interrupt: true }];
  a.world.properties.left = 3;
  a.world.onTurnStepEnd.push(tick("left"));
  const turn = await run(a, initialState(a), south, wait);
  assert.equal(turn.state.location, "tower");
  assert.equal(turn.state.properties["world.left"], 2);
  assert.match(turn.reply, /Too windy/);
  assert.match(turn.reply, /A wave lifts you/);
});

test("overriding a spell preserves its cost and selects the result and ending at the actual destination", () => {
  const a = coast();
  a.world.properties.power = 1;
  a.interactions.push({ verb: "chant", gmActionMeaning: "Say the spell.",
    effects: [tick("world.power").effect, { type: "movePlayer", to: "garden" }],
    onSuccess: [{ if: { at: "garden" }, text: "You land in the garden." }, { text: "Your power fades." }] });
  a.endings = [{ after: "chant", if: { at: "garden" }, outcome: "win", text: "Home." }];
  a.locations[0].onTurnStepEnd = [move("tower", "The tide carries you.", true)];
  const turn = resolveProposal(a, initialState(a), action("chant"));
  assert.equal(turn.state.location, "tower");
  assert.equal(turn.state.properties["world.power"], 0);
  assert.equal(turn.state.won, false);
  assert.match(turn.reply, /Your power fades/);
  assert.doesNotMatch(turn.reply, /garden|Home/);
});

test("legacy room names and targeted verbs stay local even when the world can move the player there", () => {
  const a = coast();
  a.interactions[0].verb = "help";
  a.locations.push({ id: "world", name: "Beach", description: "A beach.", routes: [],
    onTurnStepEnd: [{ effect: set("gate.open", false), text: "Remote secret.", interrupt: true,
      gmNarrationGuidance: "Hide this." }, { effect: set("gate.open", true) }] });
  const turn = resolveProposal(a, initialState(a), wait);
  assert.equal(turn.interrupted, false);
  assert.doesNotMatch(JSON.stringify(turn), /Remote secret|Hide this/);
  a.world.onTurnStepEnd = [move("world", "Out to sea.")];
  assert.equal(resolveProposal(a, initialState(a), wait).state.location, "world");
  const b = structuredClone(starter);
  b.objects.push({ id: "world", name: "Globe", aliases: [], startingLocation: "garden", examination: "Round.",
    properties: { age: 2 }, onTurnStepEnd: [tick("age")],
    onPropertyChange: [{ if: { "world.age": { becomes: 1 } }, text: "Remote secret." }] });
  const other = resolveProposal(b, initialState(b), wait);
  assert.equal(other.state.properties["world.age"], 1);
  assert.doesNotMatch(other.reply, /Remote secret/);
});

test("references connect scoring, world properties and actions without targets", () => {
  const a = coast();
  a.world.properties.points = { initial: 4, max: 6 };
  a.scoring = { property: "world.points" };
  a.interactions.push({ verb: "salute", gmActionMeaning: "Salute.", onSuccess: "You salute.", effect: tick("world.points").effect });
  const report = references(a, "world.points").matches[0];
  assert.deepEqual(report.references.sort(), ["interactions[1].effect.property", "scoring.property"]);
  assert.ok(references(a, "salute").matches[0].review.includes("world"));
});

test("reject ambiguous property writers, invalid owners, movement switches outside automatic steps and bad rolls", () => {
  for (const [edit, pattern] of [
    [a => a.world.onTurnStart = [move("tower", "Go.")], /movement requires/],
    [a => a.world.onTurnStepEnd = [move("tower", "Go.", "yes")], /expected a boolean/],
    [a => a.interactions[0].effect = move("tower", "Go.", true).effect, /overrideRequestedMove/],
    [a => a.world.onTurnEnd = [tick("unknown")], /unknown/],
    [a => a.world.onTurnStart = [tick("remaining"), tick("remaining")], /duplicate/],
    [a => a.locations[1].onTurnStepEnd = [tick("world.remaining")], /duplicate/],
    [a => a.world.onTurnEnd = [{ effect: set("remaining", { rnd: [0, 20] }) }], /range|maximum|bounds/],
    [a => a.world.onEnter = [], /onEnter/],
    [a => a.locations.push({ id: "world", name: "Sea", description: "Waves.", routes: [], properties: { age: 0 } }), /reserved/],
  ]) {
    const a = coast();
    a.world.properties.remaining = { initial: 8, max: 10 };
    a.world.onTurnStepEnd = [tick("remaining")];
    edit(a);
    assert.throws(() => initialState(a), pattern);
  }
});
