import test from "node:test";
import assert from "node:assert/strict";
import dragon from "../../adventures/classic/test/one-heartbeat/adventure.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";
import { fresh, advance, rewind } from "../../backend/classic/playthrough.ts";

const climb = action("move", "climb");
const up = action("move", "up");
const jump = action("move", "jump");
const take = action("take", "sword");
const coins = action("take", "gold");
const drop = action("drop", "sword", { method: "drop", destination: "here" });
const look = action("look");
const stab = action("strike", "sword", { parameters: { aim: "eye" } });
const wait = action("wait");
const run = (state, ...steps) => play(dragon, state, "play", operations(...steps));
const start = () => initialState(dragon);
const airborne = async () => (await run(start(), take, climb, up, jump)).state;

test("the jump pauses an order, then one eye strike wins, including after undo", async () => {
  const game = fresh(dragon, "Explorer");
  const leap = await run(game.state, take, climb, up, jump, stab);
  assert.equal(leap.state.location, "air");
  assert.equal(leap.state.won, false);
  assert.equal(leap.state.properties["ledge.timeLeft"], 1);
  assert.doesNotMatch(leap.reply, /scent/);
  assert.match(leap.reply, /one action/);
  const position = advance(dragon, game, { action: "submit", revision: 0, text: "Climb and jump" }, leap);
  const victory = await run(position.state, stab);
  assert.equal(victory.state.won, true);
  assert.equal(victory.state.location, "lair");
  const finished = advance(dragon, position, { action: "submit", revision: 1, text: "Strike the eye" }, victory);
  assert.deepEqual(rewind(dragon, finished, { action: "undo" }).state, leap.state);
});

test("a wrong strike or dawdling is fatal, jumping after one warning works", async () => {
  for (const steps of [[take, stab], [take, climb, up, wait, look], [take, climb, up, action("strike", "sword")]])
    assert.equal((await run(start(), ...steps)).state.lost, true);
  const warning = await run(start(), take, climb, up, look);
  assert.match(warning.reply, /heartbeat/);
  const leap = await run(warning.state, jump);
  assert.equal(leap.state.location, "air");
  assert.equal(leap.state.properties["ledge.timeLeft"], 0);
  assert.equal(leap.state.lost, undefined);
  assert.equal((await run(leap.state, action("strike", "sword"))).state.lost, true);
});

test("an airborne refusal spends the chance and lands once before the dragon responds", async () => {
  const s = await airborne();
  const view = briefing(dragon, s);
  assert.ok(view.objects.find(o => o.id === "gold").outOfReach);
  assert.ok(!view.objects.find(o => o.id === "eye").outOfReach);
  assert.ok(!view.objects.find(o => o.id === "sword").outOfReach);
  const miss = await run(s, coins, stab);
  assert.equal(miss.event.outcome, "blocked");
  assert.equal(miss.event.meaningful, true);
  assert.equal(miss.state.location, "lair");
  assert.equal(miss.state.lost, true);
  assert.equal(miss.state.won, false);
  assert.deepEqual(miss.state.positions.gold, s.positions.gold);
  assert.match(miss.reply, /cannot reach.*hit the coins/i);
  assert.equal(miss.reply.match(/hit the coins/gi).length, 1);
  assert.match(miss.reply, /coins, roll.*claw pins.*eats you/i);
  const empty = await run(start(), climb, up, jump);
  assert.equal((await run(empty.state, take)).state.positions.sword.kind, "initial");
});

test("a lookup preserves the leap, a look lands before a second action, a drop reaches the parent floor", async () => {
  const s = await airborne();
  const read = await play(dragon, s, "what is here?", { converse: async (_, perform) => {
    perform({ kind: "inspect", subject: "scene" });
    return "The gold is far below.";
  }});
  assert.deepEqual(read.state, s);
  const seen = await run(s, look, coins);
  assert.equal(seen.state.location, "lair");
  assert.equal(seen.state.positions.gold.kind, "initial");
  assert.equal(seen.state.lost, true);
  assert.match(seen.reply, /enormous yellow eye.*hit the coins/i);
  const dropped = await run(s, drop);
  assert.deepEqual(dropped.state.positions.sword, { kind: "floor", location: "lair" });
  assert.equal(dropped.event.drops[0].location, "The dragon’s lair");
  assert.equal(dropped.state.lost, true);
});

test("a landing never triggers the next location's hook or teaches a route", async () => {
  const a = structuredClone(dragon);
  const s = await airborne();
  a.locations.push({ id: "pool", name: "Pool", description: "Blue.", routes: [],
    onTurnStepEnd: [{ effect: { type: "movePlayer", to: "lair" }, text: "Out." }] });
  a.locations.at(-2).onTurnStepEnd[0].effect.to = "pool";
  const landed = await play(a, s, "drop sword", operations(drop));
  assert.equal(landed.state.location, "pool");
  assert.deepEqual(landed.state.paths, s.paths);
  assert.equal(landed.event.drops[0].location, "The dragon’s lair");
  assert.equal(landed.state.positions.sword.location, "lair");
  assert.equal(resolveProposal(a, landed.state, wait).state.location, "lair");
});

test("reject obsolete timing, invalid reach, landing and movement declarations", () => {
  for (const [patch, error] of [
    [a => a.player.onStep = [], /player.onStep/],
    [a => a.interactions[0].cost = 0, /strike.cost/],
    [a => a.player.onTurnStepEnd = [{onlyInLocations:["air"]}], /onlyInLocations/],
    [a => a.locations[0].parentObjects = "visibleOnly", /parentObjects/],
    [a => a.locations[1].dropsTo = "ledge", /dropsTo/],
    [a => a.locations[3].onTurnStepEnd[0].effect.to = "path", /top-level/],
    [a => a.locations[3].onTurnStepEnd[0].gmNarrationGuidance = 1, /gmNarrationGuidance/],
    [a => a.locations[3].onTurnStepEnd[0].effect.type = "move", /increment or decrement/],
  ]) {
    const a = structuredClone(dragon);
    patch(a);
    assert.throws(() => initialState(a), error);
  }
});

test("turn start runs once at setup and once per command, independently of step count", async () => {
  const a = structuredClone(dragon);
  a.player.properties.clock = 8;
  a.locations[0].onTurnStart = [{effect:{type:"decrement",property:"player.clock",amount:1},text:"A chime."}];
  const events = [];
  const s = initialState(a, events);
  assert.deepEqual(events, ["A chime."]);
  assert.equal(s.properties["player.clock"], 7);
  for (const control of ["help", "inv", "hint"])
    assert.equal((await play(a, s, control, operations())).state.properties["player.clock"], 7);
  const ask = {kind:"clarify",options:[take, coins]};
  assert.equal((await play(a, s, "take it", operations(ask))).state.properties["player.clock"], 7);
  const partial = await play(a, s, "look, take it", operations(look, ask));
  assert.equal(partial.state.properties["player.clock"], 6);
  const turn = await play(a, s, "look twice and wait", {
    async converse(_, perform) {
      for (const op of [look, look, wait]) perform(op);
      return "The dragon sleeps.";
    }
  });
  assert.equal(turn.state.properties["player.clock"], 6);
  assert.equal(turn.reply, "The dragon sleeps. A chime.");
});

test("an ending before the next prompt withdraws a clarification after an action", async () => {
  const a = structuredClone(dragon);
  a.locations[0].onTurnStart[0].if = {carrying:"sword"};
  const game = fresh(a, "Explorer");
  let stop;
  const turn = await play(a, game.state, "take the sword, then examine it", {
    async converse(_, perform) {
      perform(take);
      const result = perform({kind:"clarify", options:[action("examine","sword"), action("examine","gold")]});
      stop = result.stop;
      return "";
    }
  });
  assert.equal(stop, "loss");
  assert.equal(turn.state.lost, true);
  assert.deepEqual(turn.state.pending, []);
  assert.equal(turn.event.awaiting, undefined);
  assert.doesNotMatch(turn.reply, /which|what do you|\?/i);
  assert.match(turn.reply, /A claw pins.*dragon eats/);
});

test("the floor's turn-start rule stays dormant on an occupied ledge even when the dragon is awake", async () => {
  const s = (await run(start(), climb, up)).state;
  assert.equal(s.location, "ledge");
  assert.equal(s.properties["ledge.timeLeft"], 2);
  s.properties["dragon.awake"] = true;
  const onLedge = await run(s, look);
  assert.equal(onLedge.state.properties["player.caught"], false);
  assert.doesNotMatch(onLedge.reply, /pins you/);
  const inAir = await run(onLedge.state, jump);
  assert.equal(inAir.state.location, "air");
  assert.equal(inAir.state.properties["player.caught"], false);
  const landing = await run(inAir.state, coins);
  assert.equal(landing.state.location, "lair");
  assert.equal(landing.state.properties["player.caught"], true);
  assert.equal(landing.state.lost, true);
});

test("the view down from the ledge occurs once, only on the ledge", async () => {
  let state = start();
  for (const step of [null, climb, up, jump]) {
    if (step) state = (await run(state, step)).state;
    const text = briefing(dragon, state).scene.description;
    assert.equal(text.split("searches the floor below you").length - 1, state.location === "ledge" ? 1 : 0);
  }
});
