import assert from "node:assert/strict";
import test from "node:test";
import march from "../../adventures/classic/test/colossal-cave-original/adventure.json" with { type: "json" };
import marchTrip from "../../adventures/classic/test/colossal-cave-original/expedition.case.json" with { type: "json" };
import woods from "../../adventures/classic/test/colossal-cave-350/adventure.json" with { type: "json" };
import woodsTrip from "../../adventures/classic/test/colossal-cave-350/expedition.case.json" with { type: "json" };
import grandmaster from "../../adventures/classic/test/colossal-cave-350/grandmaster.case.json" with { type: "json" };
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

for (const [game, trip] of [[march, marchTrip], [woods, woodsTrip]]) {
  test(game.id + " keeps the well house secrets and requires the player to supply a word", () => {
    validateAdventure(game);
    const house = follow(game, initialState(game), ["move", "east"]);
    assert.doesNotMatch(JSON.stringify(briefing(game, house)), /xyzzy|plugh|plover|fee fie/i);
    const wrong = act(game, house, "say", "echo3", { word: "ABRACADABRA" }, "ABRACADABRA");
    assert.equal(wrong.outcome, "blocked");
    assert.equal(wrong.state.location, "r3");
    const cave = follow(game, house, ["take", "lamp"], ["light", "lamp"], ["say", "echo3", {word: "XYZZY"}, "XYZZY"]);
    assert.equal(cave.location, "r11");
    assert.match(scene(game, cave).description, /XYZZY/);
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
      ["say", "echo33", {word:"PLUGH"}, "PLUGH"], ["say", "echo3", {word:"XYZZY"}, "XYZZY"], ["move", "pit"]);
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
      assert.equal(run.state.properties["player.score"], 81);
      assert.match(act(game, run.state, "score", "lamp").reply, /81 OUT OF A POSSIBLE 350/);
      const again = follow(game, run.state, ["take", "diamonds"]);
      assert.equal(again.properties["player.score"], 71);
      assert.equal(follow(game, again, ["drop", "diamonds"]).properties["player.score"], 81);
      const removed = follow(game, after(39), ["wave-again", "fissure"]);
      assert.equal(removed.properties["player.bridge"], false);
      assert.equal(act(game, removed, "move", "west").outcome, "blocked");
    }
  });
}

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
  const help = follow(woods, start, ["instructions", "voice"]);
  assert.equal(help.properties["player.fuel"], 1000);
  assert.equal(help.properties["player.score"], 27);
  const plover = follow(woods, start, ["move", "east"], ["take", "lamp"], ["light", "lamp"],
    ["say", "echo3b", {word: "plugh"}, "plugh"], ["say", "echo33c", {word: "PLOVER"}, "PLOVER"],
    ["take", "emerald"]);
  assert.equal(act(woods, plover, "move", "west").outcome, "blocked");
  const y2 = follow(woods, plover, ["utter", "echo100c", {word: "PLOVER"}, "PLOVER"]);
  assert.equal(y2.location, "r33");
  assert.deepEqual(y2.positions.emerald, {kind: "floor", location: "r100"});
});

test("all fifteen treasures, the magazine, both closing clocks and the repository endings", async () => {
  let repository, closing, beforeEggs, fragile;
  const {run} = await replay(woods, grandmaster, {
    before({state}) {
      if (state.location === "r115") repository ??= state;
      if (state.properties["player.closing"]) closing ??= state;
      if (state.location === "r92" && state.properties["player.eggsGone"]) beforeEggs ??= state;
      if (state.location === "r3" && state.positions.vase.kind === "held") fragile ??= state;
    },
  });
  deposited(run.state, "gold", "diamonds", "silver", "jewelry", "coins", "chest", "eggs", "trident",
    "vase", "emerald", "pyramid", "pearl", "rug", "spices", "chain");
  assert.equal(run.state.positions.magazine.location, "r108");
  assert.equal(run.state.score, 350);
  assert.equal(run.state.won, true);
  assert.equal(closing.properties["player.clock"], 30);
  assert.equal(repository.properties["player.final"], 50);
  assert.equal(repository.properties["player.score"], 301);
  const shards = follow(woods, fragile, ["drop","vase"]);
  assert.equal(shards.properties["player.broken"], true);
  assert.equal(act(woods, shards, "take", "vase").outcome, "blocked");

  const word = (n, w) => ["recite-" + n, "inscription", {word:w}, w];
  const verse = follow(woods, beforeEggs, word(1,"fee"), word(2,"fie"), word(3,"foe"));
  const gap = follow(woods, verse, ["wait"]);
  assert.equal(act(woods, gap, ...word(4,"foo")).outcome, "blocked");
  assert.equal(follow(woods, verse, word(4,"foo")).properties["player.eggsGone"], false);
  const armed = follow(woods, repository, ["move", "southwest"], ["take", "marked"]);
  assert.equal(follow(woods, armed, ["blast", "mirror116"]).score, 330);
  assert.equal(follow(woods, armed, ["drop", "marked"], ["move", "northeast"], ["blast", "mirror115"]).score, 335);
  assert.equal(follow(woods, repository, ["quit", "mirror115"]).score, 311);
  for (const order of [["break", "mirror115"], ["wake", "sleepers"]]) {
    const state = act(woods, repository, ...order).state;
    assert.equal(state.lost, true);
    assert.equal(state.properties["player.score"], 315);
  }
});
