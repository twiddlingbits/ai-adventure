import assert from "node:assert/strict";
import test from "node:test";
import march from "../../adventures/classic/catalog/colossal-cave-original/adventure.json" with { type: "json" };
import marchTrip from "../../adventures/classic/catalog/colossal-cave-original/expedition.case.json" with { type: "json" };
import woods from "../../adventures/classic/catalog/colossal-cave-350/adventure.json" with { type: "json" };
import woodsTrip from "../../adventures/classic/catalog/colossal-cave-350/expedition.case.json" with { type: "json" };
import grandmaster from "../../adventures/classic/catalog/colossal-cave-350/grandmaster.case.json" with { type: "json" };
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { briefing, initialState, resolveProposal, scene } from "../../engine/classic/index.ts";
import { replay } from "../../scripts/classic/replay.mjs";

// Branch only from positions obtained by playing. Use the same checked actions as the GM.
function act(game, state, verb, target, parameters, text = "") {
  const proposal = { kind: "action", verb };
  if (target) proposal.target = target;
  if (parameters) proposal.parameters = parameters;
  if (verb === "drop") Object.assign(proposal, { method: "drop", destination: "here" });
  return resolveProposal(game, state, proposal, text);
}

function follow(game, state, ...orders) {
  for (const order of orders) {
    const result = act(game, state, ...order);
    assert.ok(["succeeded", "observed"].includes(result.outcome), order.join(" ") + " · " + result.reply);
    state = result.state;
  }
  return state;
}

function deposited(state, ...items) {
  for (const item of items) assert.deepEqual(state.positions[item], { kind: "floor", location: "r3" }, item);
}

function spoken(verb, word) {
  return [verb, undefined, {word}, word];
}

function checkScore(state, score, rank) {
  assert.equal(state.score, score);
  assert.equal(state.properties["player.score"], score);
  const view = scene(woods, state);
  assert.equal(view.score, score);
  assert.equal(view.maxScore, 350);
  assert.equal(view.rank, rank);
}

function inquire(state) {
  const before = structuredClone(state);
  const result = resolveProposal(woods, state, {kind: "score"}, "score");
  assert.ok(!result.tookStep);
  assert.deepEqual(result.state, before);
  assert.match(result.reply, new RegExp(state.score + " out of 350", "i"));
}

for (const [game, trip] of [[march, marchTrip], [woods, woodsTrip]]) {
  test(game.id + " keeps the well house secrets and requires the player to supply a word", () => {
    validateAdventure(game);
    const house = follow(game, initialState(game), ["move", "east"]);
    assert.doesNotMatch(JSON.stringify(briefing(game, house)), /xyzzy|plugh|plover|fee fie/i);
    const invented = act(game, house, "say", undefined, {word: "XYZZY"}, "say a word");
    assert.ok(!invented.tookStep);
    assert.equal(invented.state.location, "r3");
    const wrong = act(game, house, ...spoken("say", "XYZZX"));
    assert.equal(wrong.outcome, "blocked");
    assert.equal(wrong.tookStep, true);
    assert.equal(wrong.state.location, "r3");
    const cave = follow(game, house, ["take", "lamp"], ["light", "lamp"], spoken("say", "XYZZY"));
    assert.equal(cave.location, "r11");
    assert.match(scene(game, cave).description, /XYZZY/);
    assert.equal(follow(game, cave, spoken("say", "XYZZY")).location, "r3");
    assert.equal(act(game, initialState(game), ...spoken("say", "XYZZY")).outcome, "blocked");
  });

  test(game.id + " keeps the forest roll fixed through inspections and replay", () => {
    const destinations = new Set();
    for (const seed of [0, 1]) {
      const road = initialState(game, undefined, seed);
      const forest = follow(game, road, ["move", "north"]);
      const roll = forest.properties["world.passage"];
      assert.ok(Number.isInteger(roll) && roll >= 0 && roll <= 19);
      const north = roll < 10 ? "north" : "north2";
      const routes = () => briefing(game, forest).routes.filter(r => r.label === "North").map(r => r.id);
      assert.deepEqual(routes(), [north]);
      assert.deepEqual(routes(), [north]);
      assert.deepEqual(follow(game, road, ["move", "north"]), forest);
      destinations.add(follow(game, forest, ["move", north]).location);
    }
    assert.deepEqual(destinations, new Set(["r5", "r6"]));
  });

  test(game.id + " matches the grate, rod, bird, snake and bridge expedition", async () => {
    const states = [];
    const { run } = await replay(game, trip, { after: ({run}) => states.push(run.state) });
    const after = n => states[n - 1];
    assert.equal(after(8).properties["player.grate"], false);
    assert.equal(after(9).properties["player.grate"], true);
    const locked = follow(game, after(10), ["lock", "grate-below"]);
    const back = game === march ? "out" : "up";
    assert.equal(act(game, locked, "move", back).outcome, "blocked");
    const above = follow(game, locked, ["unlock", "grate-below"], ["move", back]);
    assert.match(scene(game, above).description, /THE GRATE IS OPEN/);
    assert.equal(after(18).positions.bird.kind, "initial");
    assert.equal(after(24).properties["player.snake"], true);
    assert.equal(after(25).properties["player.snake"], false);
    assert.equal(run.state.location, "r3");
    assert.equal(run.state.won, false);
    assert.ok(!run.state.lost);
    deposited(run.state, "silver", "diamonds");

    // With the cage on the floor, March allows capture. Woods needs it in hand.
    const floor = follow(game, after(19), ["drop", "cage"]);
    const caught = act(game, floor, "take", "bird");
    const laden = follow(game, after(22), ["move", "south"], ["take", "gold"], ["move", "north"]);
    assert.match(act(game, laden, "move", "up").reply, /UNCLIMBABLE/);
    const pit = follow(game, laden, ["move", "y2"], ["move", "down"],
      spoken("invoke", "PLUGH"), spoken("say", "XYZZY"), ["move", "pit"]);
    assert.equal(act(game, pit, "move", "down").state.lost, true);
    if (game === march) {
      assert.equal(caught.state.positions.bird.kind, "held");
      assert.match(scene(game, after(13)).description, /PITCH BLACK.*BLACK ROD/);
      assert.equal(after(36).properties["player.bridge"], true);
      assert.equal(after(36).positions.rod.location, "r13");
      deposited(run.state, "gold", "jewelry", "coins");
      assert.equal(run.state.score, undefined);
    } else {
      assert.equal(caught.outcome, "blocked");
      assert.deepEqual(after(20).positions.bird, { kind: "inside", container: "cage" });
      checkScore(run.state, 81, "Novice Class Adventurer");
      inquire(run.state);
      const again = follow(game, run.state, ["take", "diamonds"]);
      checkScore(again, 71, "Novice Class Adventurer");
      checkScore(follow(game, again, ["drop", "diamonds"]), 81, "Novice Class Adventurer");
      const removed = follow(game, after(39), ["wave-again", "fissure"]);
      assert.equal(removed.properties["player.bridge"], false);
      assert.equal(act(game, removed, "move", "west").outcome, "blocked");
    }
  });
}

test("the March darkness risk can cause a fall and replaying the same move preserves the result", () => {
  for (const [seed, fell] of [[0, false], [5, true]]) {
    const debris = follow(march, initialState(march, undefined, seed), ["move", "east"], spoken("say", "XYZZY"));
    const step = () => act(march, debris, "move", "up").state;
    const result = step();
    assert.equal(result.properties["player.risk"], fell);
    assert.equal(!!result.lost, fell);
    assert.deepEqual(step(), result);
  }
});

test("a caged bird can still attack with the rod present, including from a dropped cage", async () => {
  const {run} = await replay(woods, { version: 1, turns: woodsTrip.turns.slice(0,20) });
  const hall = follow(woods, run.state, ["take", "rod"], ["move", "west"], ["move", "down2"], ["move", "down"]);
  for (const state of [hall, follow(woods, hall, ["drop", "cage"])]) {
    const freed = follow(woods, state, ["release", "cage"], ["move", "north"]);
    assert.equal(freed.location, "r28");
    assert.equal(freed.properties["player.load"], scene(woods, freed).inventory.length);
    assert.deepEqual(freed.positions.bird, {kind: "floor", location: "r19"});
  }
});

test("the all-different maze leads to one battery purchase with the treasure coins", async () => {
  const {run} = await replay(woods, { version:1, turns:woodsTrip.turns.slice(0,25) });
  const machine = follow(woods, run.state, ["move","west"], ["take","coins"], ["move","west"],
    ["move","south"], ["move","south"], ["move","south"], ["move","east"], ["move","south"]);
  assert.equal(machine.location, "r140");
  assert.equal(briefing(woods, machine).objects.some(o => o.id === "batteries"), false);
  for (const order of [["drop","coins"], ["insert","machine"]]) {
    const bought = follow(woods, machine, order, ["take","batteries"]);
    assert.equal(bought.positions.batteries.kind, "held");
    assert.equal(act(woods, bought, "take", "coins").outcome, "blocked");
  }
});

test("Woods instructions, magic transport and the emerald left behind", () => {
  const start = initialState(woods);
  assert.equal(start.properties["player.fuel"], 330);
  checkScore(start, 32, "Rank Amateur");
  inquire(start);
  const help = follow(woods, start, ["instructions"]);
  assert.equal(help.properties["player.fuel"], 1000);
  checkScore(help, 27, "Rank Amateur");
  const stopped = follow(woods, help, ["quit"]);
  assert.equal(stopped.quit, true);
  assert.ok(!stopped.won && !stopped.lost);
  checkScore(stopped, 27, "Rank Amateur");
  const dark = follow(woods, start, ["move", "east"], spoken("say", "XYZZY"));
  assert.equal(briefing(woods, dark).dark, true);
  inquire(dark);
  assert.equal(follow(woods, dark, ["quit"]).quit, true);
  const plover = follow(woods, start, ["move", "east"], ["take", "lamp"], ["light", "lamp"],
    spoken("invoke", "plugh"), spoken("say", "PLOVER"),
    ["take", "emerald"]);
  assert.equal(act(woods, plover, "move", "west").outcome, "blocked");
  assert.equal(act(woods, plover, ...spoken("say", "PLOVER")).outcome, "blocked");
  const y2 = follow(woods, plover, spoken("intone", "PLOVER"));
  assert.equal(y2.location, "r33");
  assert.deepEqual(y2.positions.emerald, {kind: "floor", location: "r100"});
});

test("all fifteen treasures, the magazine, both closing clocks and the repository endings", async t => {
  let repository, closing, lastStep, beforeEggs, fragile, beforeDeposit;
  const {run} = await replay(woods, grandmaster, {
    before({state}) {
      if (state.location === "r115") repository ??= state;
      if (state.properties["world.closing"]) closing ??= state;
      if (state.properties["world.final"] === 49) lastStep ??= state;
      if (state.location === "r92" && state.properties["player.eggsGone"]) beforeEggs ??= state;
      if (state.location === "r3" && state.positions.vase.kind === "held") fragile ??= state;
      if (state.location === "r3" && state.positions.chest.kind === "held") beforeDeposit ??= state;
    },
  });
  deposited(run.state, "gold", "diamonds", "silver", "jewelry", "coins", "chest", "eggs", "trident",
    "vase", "emerald", "pyramid", "pearl", "rug", "spices", "chain");
  assert.equal(run.state.positions.magazine.location, "r108");
  checkScore(run.state, 350, "Adventurer Grandmaster");
  assert.equal(run.state.won, true);
  assert.equal(closing.properties["world.clock"], 30);
  assert.equal(repository.properties["world.final"], 50);
  checkScore(closing, 301, "Master Adventurer Class B");
  checkScore(repository, 311, "Master Adventurer Class B");
  inquire(repository);
  const shards = follow(woods, fragile, ["drop","vase"]);
  assert.equal(shards.properties["player.broken"], true);
  assert.equal(act(woods, shards, "take", "vase").outcome, "blocked");

  await t.test("a score inquiry preserves a chant while a wait or a wrong word breaks it", () => {
    const word = w => spoken("recite", w);
    const verse = follow(woods, beforeEggs, word("fee"), word("fie"), word("foe"));
    inquire(verse);
    const gap = follow(woods, verse, ["wait"]);
    assert.equal(act(woods, gap, ...word("foo")).outcome, "blocked");
    const wrong = act(woods, verse, ...word("fum"));
    assert.equal(wrong.outcome, "blocked");
    assert.equal(act(woods, wrong.state, ...word("foo")).outcome, "blocked");
    assert.equal(follow(woods, verse, word("foo")).properties["player.eggsGone"], false);
    assert.equal(follow(woods, beforeEggs, spoken("chant", "fee fie foe foo")).properties["player.eggsGone"], false);
    const elsewhere = follow(woods, beforeEggs, ["move", "north"]);
    const remote = act(woods, elsewhere, ...spoken("chant", "fee fie foe foo"));
    assert.equal(remote.state.properties["player.eggsGone"], false);
    assert.doesNotMatch(remote.reply, /NEST HERE/);
  });

  await t.test("an otherwise open exit yields to closure on the final step", () => {
    assert.equal(lastStep.location, "r28");
    inquire(lastStep);
    const crossing = act(woods, lastStep, "move", "north");
    assert.equal(crossing.outcome, "succeeded");
    assert.equal(crossing.interrupted, true);
    assert.match(crossing.reply, /THE CAVE IS NOW CLOSED/);
    assert.equal(crossing.state.location, "r115");
    assert.equal(crossing.state.visits.r33, lastStep.visits.r33);
    assert.equal(crossing.state.visits.r115, 1);
    checkScore(crossing.state, 311, "Master Adventurer Class B");
  });

  await t.test("attempting to escape speeds up closure and a second spell cannot outrun it", () => {
    const y2 = follow(woods, closing, ["move", "north"]);
    const refusal = act(woods, y2, ...spoken("invoke", "PLUGH"));
    assert.equal(refusal.outcome, "blocked");
    assert.equal(refusal.state.properties["world.final"], 35);
    const deadline = follow(woods, refusal.state, ...Array(14).fill(["wait"]));
    const magic = act(woods, deadline, ...spoken("say", "PLOVER"));
    assert.equal(magic.state.location, "r115");
    assert.equal(magic.state.visits.r100, deadline.visits.r100);
    assert.doesNotMatch(magic.reply, /YOUR VOICE ECHOES BACK/);
    checkScore(magic.state, 311, "Master Adventurer Class B");
  });

  await t.test("the score reflects the repository ending, including fatal blasts and voluntary quit", () => {
    const armed = follow(woods, repository, ["move", "southwest"], ["take", "marked"]);
    const buried = follow(woods, armed, ["blast"]);
    const lava = follow(woods, armed, ["drop", "marked"], ["move", "northeast"], ["blast"]);
    assert.equal(buried.lost, true);
    assert.equal(lava.lost, true);
    checkScore(buried, 330, "Master Adventurer Class B");
    checkScore(lava, 335, "Master Adventurer Class A");
    const quit = follow(woods, repository, ["quit"]);
    assert.equal(quit.quit, true);
    assert.ok(!quit.won && !quit.lost);
    checkScore(quit, 311, "Master Adventurer Class B");
    for (const order of [["break", "mirror115"], ["wake", "sleepers"]]) {
      const state = act(woods, repository, ...order).state;
      assert.equal(state.lost, true);
      checkScore(state, 315, "Master Adventurer Class B");
    }
  });

  await t.test("leaving the chest undeposited still allows escape below maximum points", () => {
    const deep = follow(woods, beforeDeposit, spoken("invoke", "PLUGH"), ["move", "south"]);
    const remaining = 30 - deep.properties["world.clock"] + 50;
    const closed = follow(woods, deep, ...Array(remaining).fill(["wait"]));
    assert.equal(closed.location, "r115");
    const escaped = follow(woods, closed, ["move", "southwest"], ["take", "marked"],
      ["move", "northeast"], ["drop", "marked"], ["move", "southwest"], ["blast"]);
    assert.equal(escaped.won, true);
    checkScore(escaped, 338, "Master Adventurer Class A");
  });
});
