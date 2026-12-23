import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import march from "../../adventures/classic/catalog/colossal-cave-original/adventure.json" with { type: "json" };
import marchTrip from "../../adventures/classic/catalog/colossal-cave-original/tests/expedition.case.json" with { type: "json" };
import birdTrip from "../../adventures/classic/catalog/colossal-cave-original/tests/bird.case.json" with { type: "json" };
import detoursTrip from "../../adventures/classic/catalog/colossal-cave-original/tests/detours.case.json" with { type: "json" };
import locksTrip from "../../adventures/classic/catalog/colossal-cave-original/tests/locks.case.json" with { type: "json" };
import suppliesTrip from "../../adventures/classic/catalog/colossal-cave-original/tests/supplies.case.json" with { type: "json" };
import marchMoves from "../../adventures/classic/catalog/colossal-cave-original/tests/movement.json" with { type: "json" };
import woods from "../../adventures/classic/catalog/colossal-cave-350/adventure.json" with { type: "json" };
import woodsMoves from "../../adventures/classic/catalog/colossal-cave-350/tests/movement.json" with { type: "json" };
import woodsTrip from "../../adventures/classic/catalog/colossal-cave-350/tests/expedition.case.json" with { type: "json" };
import grandmaster from "../../adventures/classic/catalog/colossal-cave-350/tests/grandmaster.case.json" with { type: "json" };
import raid from "../../adventures/classic/catalog/colossal-cave-350/tests/raid.case.json" with { type: "json" };
import { validateAdventure } from "../../engine/classic/format/adventure.ts";
import { briefing, initialState, play, resolveProposal, scene } from "../../engine/classic/index.ts";
import { replay } from "../../scripts/classic/replay.mjs";
import { advance, fresh, rewind, view } from "../../backend/classic/playthrough.ts";
import { action, playTurn, turn } from "./engine/operations.ts";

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

function roadStart(game, seed = 0) {
  const start = initialState(game, undefined, seed);
  return follow(game, start, ["decline"]);
}

test("Crowther asks first, then gives instructions only for YES before describing the road", async () => {
  const run = fresh(march, "Traveler", 17);
  const start = view(march, run);
  assert.equal(start.opening.replace(/\s+/g, " "), "WELCOME TO ADVENTURE!! WOULD YOU LIKE INSTRUCTIONS?");
  assert.deepEqual(start.scene.exits, []);
  const road = march.locations.find(room => room.id === "r1").description;
  const yes = act(march, run.state, "instructions", undefined, undefined, "YES");
  const no = act(march, run.state, "decline", undefined, undefined, "NO");
  const firstVisit = road.replace("BRICK BUILDING", "BRICK\nBUILDING");
  assert.equal(no.reply, firstVisit);
  assert.ok(yes.reply.startsWith("SOMEWHERE NEARBY IS COLOSSAL CAVE,"));
  assert.ok(yes.reply.endsWith("(ERRORS, SUGGESTIONS, COMPLAINTS TO CROWTHER)\n(IF STUCK TYPE HELP FOR SOME HINTS)\n\n" + firstVisit));
  for (const [word, verb, result] of [["YES", "instructions", yes], ["NO", "decline", no]]) {
    // The narrator can try to append exits. Keep the original first-visit text intact.
    const narrated = await play(march, run.state, word, {
      async converse(_input, perform) {
        perform(action(verb));
        return result.reply.replace(/\s+/g, " ") + " EXITS EAST AND WEST.";
      }
    });
    assert.equal(narrated.reply, result.reply);
    assert.equal(result.state.location, "r1");
    assert.equal(result.state.random, run.state.random);
    assert.equal(scene(march, result.state).description, road);
    assert.equal(act(march, result.state, "instructions").outcome, "blocked");
    assert.equal(follow(march, result.state, ["move", "east"]).location, "r3");
  }
});

test("Crowther's magic words require the player to supply the selected word in this move", () => {
  const house = follow(march, roadStart(march), ["move", "east"]);
  const actions = briefing(march, house).actions;
  for (const [verb, destination] of [["plugh", "r33"], ["xyzzy", "r11"]]) {
    assert.ok(actions.some(a => a.verb === verb && a.targetless && a.parameters.word.source === "player"));
    const other = verb === "plugh" ? "xyzzy" : "plugh";
    const mismatch = act(march, house, ...spoken(verb, other));
    assert.equal(mismatch.outcome, "blocked");
    assert.equal(mismatch.state.location, "r3");
    // Even if the model guesses a valid tool call, the player must supply the word.
    for (const input of ["say the magic word", "say " + verb + "x"]) {
      const guess = act(march, house, verb, undefined, {word: verb}, input);
      assert.equal(guess.outcome, "clarify");
      assert.ok(!guess.tookStep);
      assert.equal(guess.state.location, "r3");
    }
    for (const word of [verb, verb.toUpperCase()]) {
      const away = follow(march, house, spoken(verb, word));
      assert.equal(away.location, destination);
      const back = act(march, away, verb, undefined, {word}, "say " + word);
      assert.equal(back.state.location, "r3");
    }
  }
});

for (const [name, trip] of Object.entries({ bird: birdTrip, detours: detoursTrip, locks: locksTrip, supplies: suppliesTrip })) {
  test("Crowther alternate route · " + name, async () => {
    await replay(march, trip);
  });
}

test("March movement table matches 320 fixed destinations from 68 reachable rooms", () => {
  // Five-letter vocabulary from the reference run. Only the setup actions need a
  // translation. Resolve movement through the currently offered route aliases.
  const orders = {
    NO: ["decline"], ON: ["light", "lamp"], "TAKE LAMP": ["take", "lamp"],
    "TAKE KEYS": ["take", "keys"], "OPEN GRATE": ["unlock", "grate"],
    "TAKE CAGE": ["take", "cage"], "TAKE BIRD": ["take", "bird"],
    "DROP BIRD": ["drop", "bird"], "STRIKE FISSURE": ["strike", "fissure"],
    PLUGH: spoken("plugh", "PLUGH"), XYZZY: spoken("xyzzy", "XYZZY")
  };
  function step(state, word) {
    if (orders[word]) return follow(march, state, orders[word]);
    const matches = briefing(march, state).routes.filter(r => r.aliases.includes(word.toLowerCase()));
    assert.equal(matches.length, 1, state.location + " " + word);
    return act(march, state, "move", matches[0].id).state;
  }

  let checked = 0;
  for (const {from, seed, via, exits} of marchMoves) {
    const start = via.reduce(step, initialState(march, undefined, seed));
    assert.equal(start.location, from, via.join(" "));
    assert.ok(!start.lost);
    for (const [word, expected] of Object.entries(exits)) {
      const result = step(start, word);
      assert.equal(result.lost ? "death" : result.location, expected, from + " " + word);
      checked++;
    }
  }
  assert.equal(new Set(marchMoves.map(m => m.from)).size, 68);
  assert.equal(checked, 320);
});

const woodsCases = new URL("../../adventures/classic/catalog/colossal-cave-350/tests/", import.meta.url);
for (const name of readdirSync(woodsCases)) {
  if (!name.endsWith(".case.json") || ["grandmaster.case.json", "expedition.case.json", "raid.case.json"].includes(name)) continue;
  test("Woods alternate route · " + name, async () => {
    await replay(woods, JSON.parse(readFileSync(new URL(name, woodsCases), "utf8")));
  });
}

test("Woods travel table covers every playable room and all 694 motion entries", () => {
  // Some routes need an open door, a grown plant or a closed cave. Replay the
  // recorded expedition once so each probe can branch from a real position.
  const recorded = [initialState(woods, undefined, grandmaster.seed)];
  for (const turn of grandmaster.turns) {
    for (const step of turn.steps) {
      const result = act(woods, recorded.at(-1), step.verb, step.targetId, step.parameters, turn.text);
      assert.ok(result.tookStep, step.verb);
      recorded.push(result.state);
    }
  }

  function attempt(state, word) {
    const order = woodsMoves.orders[word];
    if (order) return act(woods, state, ...order).state;
    // PLOVE is a destination in the dark room and a spoken word elsewhere.
    const routes = briefing(woods, state).routes.filter(r => r.aliases.includes(word.toLowerCase()));
    if (!routes.length && woodsMoves.words[word]) return act(woods, state, ...spoken(woodsMoves.words[word], word)).state;
    assert.equal(routes.length, 1, state.location + " " + word);
    return act(woods, state, "move", routes[0].id).state;
  }

  let fixed = 0, retries = 0;
  for (const { from, seed, step, via, exits } of woodsMoves.paths) {
    const base = step ? recorded[step] : initialState(woods, undefined, seed);
    const state = via.reduce(attempt, base);
    assert.equal(state.location, from, via.join(" "));
    assert.ok(!state.lost);
    for (const [word, expected] of Object.entries(exits)) {
      // A pursuing dwarf blocks the first attempt at some exits. Check the
      // refusal and then try the same direction to verify the actual route.
      let result = attempt(state, word);
      if (Array.isArray(expected)) {
        assert.equal(result.location, expected[0], from + " " + word);
        assert.ok(!result.lost);
        result = attempt(result, word);
        retries++;
      }
      assert.equal(result.lost ? "death" : result.location, Array.isArray(expected) ? expected[1] : expected, from + " " + word);
      fixed++;
    }
  }
  assert.equal(new Set(woodsMoves.paths.map(p => p.from)).size, 128);
  assert.equal(fixed, 672);
  assert.equal(retries, 19);

  // Check every possible landing for each chance entry. Do not require the
  // two generators to draw the same route on any particular turn.
  let variable = 0;
  for (const { from, aliases, destinations, seeds, prefix } of woodsMoves.chance) {
    const via = prefix ?? woodsMoves.paths.find(p => p.from === from).via;
    for (const word of aliases) {
      const seen = new Set();
      for (const seed of seeds) {
        const state = via.reduce(attempt, initialState(woods, undefined, seed));
        assert.equal(state.location, from);
        const result = attempt(state, word);
        assert.ok(!result.lost);
        seen.add(result.location);
      }
      assert.deepEqual(seen, new Set(destinations), from + " " + word);
      variable++;
    }
  }
  assert.equal(variable, 22);
});

test("Crowther lets you eat carried food", () => {
  const house = follow(march, roadStart(march), ["move", "east"], ["take", "food"]);
  const fed = follow(march, house, ["eat", "food"]);
  assert.equal(fed.positions.food.kind, "offstage");
});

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

test("the original Well House separates what is in sight from what the player carries", () => {
  const house = follow(march, roadStart(march), ["move", "east"]);
  assert.deepEqual(scene(march, house).locationItems, ["Set of keys", "Brass lamp", "Food", "Bottle"]);
  const packed = follow(march, house, ["take", "food"], ["take", "bottle"]);
  assert.deepEqual(scene(march, packed).locationItems, ["Set of keys", "Brass lamp"]);
  assert.deepEqual(scene(march, packed).inventory, ["Food", "Bottle (WATER)"]);
  const dropped = follow(march, packed, ["drop", "food"]);
  assert.deepEqual(scene(march, dropped).locationItems, ["Set of keys", "Brass lamp", "Food"]);
  assert.deepEqual(scene(march, dropped).inventory, ["Bottle (WATER)"]);
});

for (const [game, trip] of [[march, marchTrip], [woods, woodsTrip]]) {
  test(game.id + " checks attempts and reveals the inscription in the lit debris room", () => {
    validateAdventure(game);
    const house = follow(game, roadStart(game), ["move", "east"]);
    assert.doesNotMatch(JSON.stringify(scene(game, house)), /xyzzy|plugh|plover|fee fie/i);
    const verb = "xyzzy";
    const invented = act(game, house, verb, undefined, {word: "XYZZY"}, "say a word");
    assert.ok(!invented.tookStep);
    assert.equal(invented.state.location, "r3");
    const wrong = act(game, house, ...spoken(verb, "XYZZX"));
    assert.equal(wrong.outcome, "blocked");
    assert.equal(wrong.tookStep, true);
    assert.equal(wrong.state.location, "r3");
    const spell = spoken(verb, "XYZZY");
    const cave = follow(game, house, ["take", "lamp"], ["light", "lamp"], spell);
    assert.equal(cave.location, "r11");
    assert.match(scene(game, cave).description, /XYZZY/);
    assert.equal(follow(game, cave, spell).location, "r3");
    assert.equal(act(game, roadStart(game), ...spell).outcome, "blocked");
  });

  test(game.id + " keeps the forest roll fixed through inspections and replay", () => {
    const destinations = new Set();
    for (const seed of [0, 1]) {
      const road = roadStart(game, seed);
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
    // Both editions ask the opening question before the reference moves.
    const after = n => states[n];
    assert.equal(after(8).properties["player.grate"], false);
    assert.equal(after(9).properties["player.grate"], true);
    const locked = follow(game, after(10), ["lock", "grate-below"]);
    const back = game === march ? "out" : "up";
    assert.equal(act(game, locked, "move", back).outcome, "blocked");
    const above = follow(game, locked, ["unlock", "grate-below"], ["move", back]);
    assert.match(scene(game, above).description, /THE GRATE IS OPEN/);
    assert.equal(after(18).positions.bird.kind, "initial");
    if (game === march) {
      assert.ok(scene(game, after(24)).locationItems.includes("Green snake"));
      const killed = follow(game, after(24), ["attack", "bird"]);
      assert.equal(killed.positions.bird.kind, "offstage");
      assert.equal(killed.properties["player.snake"], true);
      assert.equal(act(game, killed, "move", "north").outcome, "blocked");
    }
    assert.equal(after(24).properties["player.snake"], true);
    assert.equal(after(25).properties["player.snake"], false);
    if (game === march) assert.ok(!scene(game, after(25)).locationItems.includes("Green snake"));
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
      spoken("plugh", "PLUGH"),
      spoken("xyzzy", "XYZZY"), ["move", "pit"]);
    assert.equal(act(game, pit, "move", "down").state.lost, true);
    if (game === march) {
      assert.equal(caught.state.positions.bird.kind, "held");
      assert.match(scene(game, after(13)).description, /PITCH BLACK.*BLACK ROD/);
      assert.equal(after(36).properties["player.bridge"], true);
      assert.equal(after(36).positions.rod.location, "r13");
      deposited(run.state, "gold", "jewelry", "coins");
      assert.equal(run.state.score, undefined);
    } else {
      const dark = briefing(woods, after(13));
      assert.equal(scene(woods, after(13)).canSee, false);
      assert.deepEqual(dark.routes.map(route => route.id), ["east"]);
      assert.doesNotMatch(JSON.stringify(dark), /black rod|wasDark/i);
      assert.doesNotMatch(JSON.stringify(scene(woods, after(13))), /XYZZY/i);
      assert.equal(scene(woods, after(14)).canSee, true);
      const lampFirst = follow(woods, after(12), ["light", "lamp"], ["move", "west"]);
      assert.equal(after(14).random, lampFirst.random);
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
    const debris = follow(march, roadStart(march, seed), ["move", "east"], spoken("xyzzy", "XYZZY"));
    const step = () => act(march, debris, "move", "up").state;
    const result = step();
    assert.equal(result.properties["player.risk"], fell);
    assert.equal(!!result.lost, fell);
    assert.deepEqual(step(), result);
  }
});

function litDebrisRoom(seed) {
  return follow(woods, roadStart(woods, seed), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("xyzzy", "XYZZY"));
}

test("Woods rolls for a fall only when traveling from darkness into darkness", () => {
  // The next fall draws straddle the 35% threshold.
  for (const [seed, fell] of [[75, true], [66, false]]) {
    const lit = litDebrisRoom(seed);
    const dark = follow(woods, lit, ["extinguish", "lamp"]);
    const litTrip = follow(woods, lit, ["wait"], ["move", "up"]);
    for (const order of [["look"], ["light", "lamp"], ["move", "east"]]) {
      const safe = follow(woods, dark, order);
      assert.ok(!safe.lost);
      assert.equal(safe.random, litTrip.random);
    }
    const crossing = act(woods, dark, "move", "up");
    assert.equal(crossing.state.location, "r12");
    assert.equal(!!crossing.state.lost, fell);
    assert.notEqual(crossing.state.random, litTrip.random);
    if (fell) assert.match(crossing.reply, /FELL INTO A PIT/);
    assert.deepEqual(act(woods, dark, "move", "up").state, crossing.state);
  }
});

test("Undo recovers a traveler without a lamp when a cave shortcut has no clear reverse", async () => {
  const start = fresh(woods, "Traveler", 0);
  const grate = follow(woods, start.state, ["decline"], ["move", "east"], ["take", "keys"], ["move", "west"],
    ["move", "south"], ["move", "south"], ["move", "south"], ["unlock", "grate"], ["move", "down"]);
  const passage = follow(woods, grate, ["move", "west"]);
  for (const [state, target] of [[grate, "pit"], [grate, "debris"], [passage, "pit"]]) {
    const step = await playTurn(woods, state, turn(target, action("move", target)));
    assert.equal(step.event.outcome, "succeeded");
    assert.equal(scene(woods, step.state).canSee, false);
    assert.deepEqual(briefing(woods, step.state).routes, []);
    const run = advance(woods, { ...start, state }, { text: target }, step);
    const back = rewind(woods, run, { action: "undo" });
    assert.deepEqual(back.state, state);
    assert.equal(scene(woods, back.state).canSee, true);
  }
  const dark = follow(woods, passage, ["move", "west"]);
  assert.equal(follow(woods, dark, ["move", "east"]).location, "r10");
});

test("the first move after Woods's lamp runs out already starts in darkness", () => {
  const lit = litDebrisRoom(1);
  const empty = follow(woods, lit, ...Array(lit.properties["player.fuel"]).fill(["wait"]));
  assert.equal(scene(woods, empty).canSee, false);
  assert.ok(!empty.lost);
  assert.match(act(woods, empty, "move", "up").reply, /FELL INTO A PIT/);
});

test("a caged bird can still attack with the rod present, including from a dropped cage", async () => {
  const {run} = await replay(woods, { version: 1, turns: woodsTrip.turns.slice(0,21) });
  const hall = follow(woods, run.state, ["take", "rod"], ["move", "west"], ["move", "down2"], ["move", "down"]);
  for (const state of [hall, follow(woods, hall, ["drop", "cage"])]) {
    const freed = follow(woods, state, ["release", "cage"], ["move", "north"]);
    assert.equal(freed.location, "r28");
    assert.equal(Object.values(freed.positions).filter(p => p.kind === "held").length, scene(woods, freed).inventory.length);
    assert.deepEqual(freed.positions.bird, {kind: "floor", location: "r19"});
  }
});

test("the all-different maze leads to one battery purchase with the treasure coins", async () => {
  const {run} = await replay(woods, { version:1, turns:woodsTrip.turns.slice(0,26) });
  const machine = follow(woods, run.state, ["move","west"], ["take","coins"], ["move","west"],
    ["move","south"], ["move","south"], ["move","south"], ["move","east"], ["move","south"]);
  assert.equal(machine.location, "r140");
  assert.equal(briefing(woods, machine).objects.some(o => o.id === "batteries"), false);
  for (const order of [["drop","coins"], ["insert","machine"]]) {
    const bought = follow(woods, machine, order, ["take","batteries"]);
    assert.equal(bought.positions.coins.kind, "offstage");
    assert.equal(bought.positions.batteries.kind, "held");
    assert.equal(act(woods, bought, "take", "coins").outcome, "blocked");
    const dim = follow(woods, bought, ...Array(bought.properties["player.fuel"] - 31).fill(["wait"]));
    assert.equal(dim.positions.batteries.kind, "held");
    const charged = follow(woods, dim, ["wait"]);
    assert.equal(charged.properties["player.fuel"], 2530);
    assert.deepEqual(charged.positions.batteries, {kind:"floor", location:"r140"});
    const spent = follow(woods, charged, ["take","batteries"]);
    assert.equal(spent.positions.batteries.kind, "held");
    assert.equal(spent.properties["player.fuel"], 2529);
  }
});

test("Woods instructions, magic transport and the emerald left behind", () => {
  const start = initialState(woods);
  assert.equal(start.properties["player.fuel"], 330);
  checkScore(start, 32, "Rank Amateur");
  inquire(start);
  assert.equal(view(woods, fresh(woods, "Traveler", 0)).opening.replace(/\s+/g, " "), "WELCOME TO ADVENTURE!! WOULD YOU LIKE INSTRUCTIONS?");
  const yes = act(woods, start, "instructions");
  const help = yes.state;
  assert.match(yes.reply, /FIRST FIVE LETTERS[^]*WILLIE CROWTHER[^]*DON WOODS[^]*YOU ARE STANDING/);
  const no = act(woods, start, "decline");
  assert.match(no.reply, /^YOU ARE STANDING/);
  assert.equal(no.state.random, start.random);
  assert.equal(act(woods, no.state, "instructions").outcome, "blocked");
  const lamp = follow(woods, no.state, ["move", "east"], ["take", "lamp"], ["light", "lamp"]);
  assert.equal(lamp.properties["player.fuel"], 330);
  const off = follow(woods, lamp, ["extinguish", "lamp"], ["wait"]);
  assert.equal(off.properties["player.fuel"], 329);
  assert.equal(help.properties["player.fuel"], 1000);
  checkScore(help, 27, "Rank Amateur");
  const stopped = follow(woods, help, ["quit"]);
  assert.equal(stopped.quit, true);
  assert.ok(!stopped.won && !stopped.lost);
  checkScore(stopped, 27, "Rank Amateur");
  const dark = follow(woods, start, ["decline"], ["move", "east"], spoken("xyzzy", "XYZZY"));
  assert.equal(briefing(woods, dark).dark, true);
  inquire(dark);
  assert.equal(follow(woods, dark, ["quit"]).quit, true);
  const plover = follow(woods, start, ["decline"], ["move", "east"], ["take", "lamp"], ["light", "lamp"],
    spoken("plugh", "plugh"), spoken("plover", "PLOVER"),
    ["take", "emerald"]);
  assert.equal(act(woods, plover, "move", "west").outcome, "blocked");
  const y2 = follow(woods, plover, spoken("plover", "PLOVER"));
  assert.equal(y2.location, "r33");
  assert.deepEqual(y2.positions.emerald, {kind: "floor", location: "r100"});
});


function looks(game, state, count) {
  return follow(game, state, ...Array(count).fill(["look"]));
}

function hall(seed) {
  return follow(march, roadStart(march, seed), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("xyzzy", "XYZZY"), ["move", "pit"], ["move", "down2"]);
}

test("March staggers the patrol, blocks a retreat and lets the player attack bare-handed", () => {
  const start = hall(15);
  assert.equal(start.positions.axe.kind, "offstage");
  assert.doesNotMatch(JSON.stringify(briefing(march, start)), /dwarf1|dwarves|previousLocations|following/i);
  const axe = act(march, looks(march, start, 2), "look");
  assert.match(axe.reply, /THREW A LITTLE AXE/);
  assert.deepEqual(axe.state.positions.axe, { kind: "floor", location: "r15" });
  assert.equal(axe.state.positions.dwarf1.kind, "initial");
  const first = looks(march, axe.state, 1);
  assert.equal(first.positions.dwarf1.location, "r36");
  assert.equal(first.positions.dwarf2.kind, "initial");
  const patrol = looks(march, first, 4);
  assert.deepEqual(["dwarf1", "dwarf2", "dwarf3"].map(id => patrol.positions[id].location), ["r62", "r19", "r36"]);
  const contact = looks(march, patrol, 5);
  assert.equal(contact.positions.dwarf1.location, "r15");
  assert.equal(contact.previousLocations.dwarf1, "r17");
  assert.equal(contact.properties["dwarf1.following"], true);
  const blocked = act(march, contact, "move", "west");
  assert.equal(blocked.outcome, "blocked");
  assert.equal(blocked.state.location, "r15");
  assert.match(blocked.reply, /KNIFE BLOCKS YOUR WAY.*THREATENING LITTLE DWARF.*KNIFE IS THROWN AT YOU! IT MISSES!/);
  const attack = act(march, contact, "attack", "dwarf1");
  assert.match(attack.reply, /KILLED A LITTLE DWARF/);
  assert.doesNotMatch(attack.reply, /KNIFE IS THROWN/);
  assert.equal(attack.state.positions.dwarf1.kind, "initial");
  assert.equal(attack.state.properties["dwarf1.following"], false);
  // Clearing pursuit for this slot does not erase the rest of its route.
  assert.equal(looks(march, attack.state, 1).positions.dwarf1.location, "r19");
  const miss = act(march, looks(march, hall(19), 13), "attack", "dwarf1");
  assert.match(miss.reply, /DODGES.*KNIFE IS THROWN/);
});

test("March rolls only for dwarves already here, including separate rolls for two attackers", () => {
  const state = looks(march, hall(0), 19);
  assert.equal(state.positions.dwarf1.location, "r15");
  assert.equal(state.positions.dwarf2.location, "r15");
  assert.ok(state.properties["dwarf1.throw"] <= 200);
  assert.equal(state.properties["dwarf2.throw"], 201);
  const volley = act(march, state, "look");
  assert.match(volley.reply, /2 THREATENING LITTLE DWARVES.*2 OF THEM THROW KNIVES AT YOU! HE GETS YOU!/);
  const rolls = ["dwarf1.throw", "dwarf2.throw"].map(key => volley.state.properties[key]);
  assert.ok(rolls.every(n => n >= 1 && n <= 200));
  assert.ok(rolls.some(n => n <= 20));
  assert.equal(volley.state.lost, true);
  assert.deepEqual(act(march, state, "look").state, volley.state);
});

test("March distinguishes a missed volley from two and three simultaneous hits", async () => {
  for (const [seed, steps, hits] of [[529, 20, 2], [2099, 76, 3]]) {
    const miss = act(march, looks(march, hall(seed), steps - 1), "look");
    assert.match(miss.reply, /3 OF THEM THROW KNIVES AT YOU! NONE OF THEM HIT YOU!/);
    assert.ok(!miss.state.lost);
    const hit = act(march, miss.state, "look");
    const struck = ["dwarf1", "dwarf2", "dwarf3"].filter(id => hit.state.properties[id + ".throw"] <= 20);
    assert.equal(struck.length, hits);
    assert.ok(hit.reply.endsWith("3 OF THEM THROW KNIVES AT YOU! " + hits + " OF THEM GET YOU."));
    assert.equal(hit.state.lost, true);
    // An interrupt warning is appended after narration. A fatal throw should
    // arrive with its ending so the player never hears the throw after death.
    const lastLine = "THREE KNIVES FLY. " + hits + " STRIKE YOU. YOU ARE DEAD.";
    const narrated = await play(march, miss.state, "LOOK", {
      async converse(_input, perform) {
        perform(action("look"));
        return lastLine;
      }
    });
    assert.equal(narrated.reply, lastLine);
    assert.equal(narrated.state.lost, true);
  }
});

const woodsActors = ["dwarf1", "dwarf2", "dwarf3", "dwarf4", "dwarf5", "shadow"];

test("Woods counts separate knife hits and ends the narration with the defeat", async () => {
  for (const [seed, count, hits, ending] of [[2, 65, 1, "ONE OF THEM GETS YOU!"], [61, 64, 2, "2 OF THEM GET YOU!"]]) {
    const y2 = follow(woods, roadStart(woods, seed), ["move","east"], ["take","lamp"], ["light","lamp"], spoken("plugh","PLUGH"));
    const before = looks(woods, y2, count - 1);
    const result = act(woods, before, "look");
    assert.equal(result.state.properties["world.hits"], hits);
    assert.equal(result.state.lost, true);
    assert.ok(result.reply.endsWith("2 OF THEM THROW KNIVES AT YOU! " + ending));
    const lastLine = "THE KNIVES STRIKE. YOU ARE DEAD.";
    const narrated = await play(woods, before, "LOOK", {
      async converse(_input, perform) {
        perform(action("look"));
        return lastLine;
      }
    });
    assert.equal(narrated.reply, lastLine);
  }
});

test("Woods arms the encounter on entry, then places the axe and separates an overlapping dwarf after travel", () => {
  const hall = follow(woods, roadStart(woods, 52), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("xyzzy", "XYZZY"), ["move", "pit"], ["move", "down2"]);
  assert.equal(hall.location, "r15");
  assert.equal(hall.properties["world.enteredDeep"], true);
  assert.equal(hall.positions.axe.kind, "offstage");
  const arrival = act(woods, hall, "move", "down");
  assert.deepEqual(act(woods, structuredClone(hall), "move", "down"), arrival);
  assert.equal(arrival.state.location, "r19");
  assert.deepEqual(arrival.state.positions.axe, { kind: "floor", location: "r19" });
  assert.equal(arrival.state.positions.dwarf1.location, "r18");
  assert.match(arrival.reply, /AXE LANDS AT YOUR FEET/);
  const still = follow(woods, arrival.state, ["take", "axe"], ["drop", "axe"]);
  for (const id of woodsActors) assert.deepEqual(still.positions[id], arrival.state.positions[id]);
});

test("a Woods refuge pauses pursuit without clearing it", () => {
  const chase = follow(woods, roadStart(woods, 6), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("xyzzy", "XYZZY"), ["take", "rod"], spoken("xyzzy", "XYZZY"),
    spoken("plugh", "PLUGH"), ["move", "east"], ["move", "up"], ["move", "west"],
    ["wave", "fissure"], ["move", "forward"], ["move", "north"], ["move", "south"],
    ["move", "east"], ["move", "south"]);
  assert.equal(chase.location, "r44");
  assert.equal(chase.properties["dwarf4.following"], true);
  const safe = follow(woods, chase, ["move", "down"], ["look"]);
  assert.equal(safe.location, "r48");
  assert.equal(safe.properties["dwarf4.following"], true);
  for (const id of woodsActors) assert.deepEqual(safe.positions[id], chase.positions[id]);
  assert.equal(act(woods, safe, "move", "up").state.location, "r44");
});

test("a dwarf already in the maze can throw but cannot mistake a loop for a retreat", () => {
  const maze = follow(woods, roadStart(woods, 10), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("xyzzy", "XYZZY"), ["take", "rod"], spoken("xyzzy", "XYZZY"),
    spoken("plugh", "PLUGH"), ["move", "east"], ["move", "up"], ["move", "west"],
    ["wave", "fissure"], ["move", "forward"], ["move", "north"], ["move", "south"]);
  const before = looks(woods, maze, 5);
  assert.equal(before.location, "r42");
  assert.equal(before.positions.dwarf4.location, "r42");
  assert.equal(before.previousLocations.dwarf4, "r42");
  assert.equal(before.properties["dwarf4.following"], true);
  const loop = act(woods, before, "move", "north");
  assert.equal(loop.outcome, "succeeded");
  assert.equal(loop.state.location, "r42");
  assert.match(loop.reply, /KNIFE IS THROWN/);
});

function armedAtY2(seed, food = false) {
  const state = follow(woods, roadStart(woods, seed), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], ...(food ? [["take", "food"]] : []), spoken("plugh", "PLUGH"), ["look"]);
  assert.equal(state.positions.axe.location, "r33");
  assert.equal(state.positions.dwarf3.location, "r18");
  const armed = follow(woods, state, ["take", "axe"]);
  assert.deepEqual(armed.previousLocations, state.previousLocations);
  for (const id of woodsActors) {
    assert.deepEqual(armed.positions[id], state.positions[id]);
    assert.equal(armed.properties[id + ".following"], false);
  }
  const approach = looks(woods, armed, 3);
  assert.equal(approach.positions.dwarf3.location, "r33");
  assert.equal(approach.properties["world.anger"], 0);
  const first = act(woods, approach, "look");
  assert.match(first.reply, /KNIFE IS THROWN AT YOU! IT MISSES/);
  assert.equal(first.state.properties["world.anger"], 1);
  assert.equal(first.state.positions.dwarf3.location, "r33");
  assert.equal(first.state.previousLocations.dwarf3, "r33");
  assert.equal(first.state.properties["dwarf3.following"], true);
  return first.state;
}

test("Woods starts with a miss, drops the thrown axe locally and lets surviving pursuers retaliate", () => {
  const direct = armedAtY2(218);
  const hit = act(woods, direct, "throw-axe", "dwarf3");
  assert.match(hit.reply, /KILLED A LITTLE DWARF/);
  assert.doesNotMatch(hit.reply, /KNIFE IS THROWN/);
  assert.deepEqual(hit.state.positions.axe, { kind: "floor", location: "r33" });
  const later = follow(woods, hit.state, ["take", "axe"], ["look"], ["move", "south"]);
  assert.equal(later.positions.dwarf3.kind, "initial");
  const ready = armedAtY2(60);
  const miss = act(woods, ready, "throw-axe", "dwarf3");
  assert.match(miss.reply, /DODGES.*KNIFE IS THROWN/);
  assert.deepEqual(miss.state.positions.axe, hit.state.positions.axe);
  assert.deepEqual(act(woods, ready, "throw-axe", "dwarf3").state, miss.state);
  const followed = follow(woods, ready, ["move", "south"]);
  assert.equal(followed.positions.dwarf3.location, "r28");
  assert.equal(followed.previousLocations.dwarf3, "r33");
  assert.equal(followed.properties["dwarf3.throw"], 201);
  const blocked = act(woods, followed, "move", "north");
  assert.equal(blocked.outcome, "blocked");
  assert.match(blocked.reply, /KNIFE BLOCKS YOUR WAY.*KNIFE IS THROWN/);
  const home = follow(woods, blocked.state, ["move", "north"], spoken("plugh", "PLUGH"));
  assert.equal(home.location, "r3");
  assert.equal(home.properties["dwarf3.following"], false);
  const fed = follow(woods, armedAtY2(62, true), ["feed", "dwarf3"]);
  assert.equal(fed.positions.food.kind, "held");
  assert.equal(fed.properties["world.anger"], 2);
});

test("the pirate takes held and loose treasure in darkness, but floor treasure alone is safe", async () => {
  const snapshots = [];
  const {run} = await replay(woods, raid, { after: ({run}) => snapshots.push(run.state) });
  const raids = snapshots.filter(s => s.properties["world.cacheReady"] && !s.properties["player.lamp"]);
  assert.equal(raids.length, 2);
  assert.deepEqual(raids[0], raids[1]);
  const stolen = raids[0];
  assert.equal(stolen.positions.shadow.location, "r114");
  assert.equal(stolen.properties["shadow.following"], false);
  assert.doesNotMatch(JSON.stringify(briefing(woods, stolen)), /r114|r140|cacheReady|shadow|scrawl|previousLocations|following/);
  for (const item of ["chest", "gold", "diamonds"]) {
    assert.deepEqual(stolen.positions[item], { kind: "floor", location: "r114" });
    assert.equal(run.state.positions[item].kind, "held");
  }
  assert.equal(run.state.positions.scrawl.location, "r140");
  assert.equal(run.state.properties["shadow.following"], false);
});

test("the pyramid is exempt in the Plover Room even when other loot is stolen", () => {
  const plover = follow(woods, roadStart(woods, 0), ["move", "east"], ["take", "lamp"],
    ["light", "lamp"], spoken("plugh", "PLUGH"), ["move", "south"], ["take", "silver"],
    ["move", "north"], spoken("plover", "PLOVER"), ["move", "northeast"], ["take", "pyramid"], ["move", "south"]);
  const before = looks(woods, plover, 34);
  assert.equal(before.positions.chest.kind, "offstage");
  const theft = act(woods, before, "look");
  assert.match(theft.reply, /SNATCHES YOUR TREASURE/);
  assert.equal(theft.state.positions.pyramid.kind, "held");
  assert.equal(theft.state.positions.silver.location, "r114");
  assert.equal(theft.state.positions.emerald.location, "r114");
});

test("all fifteen treasures, the magazine, both closing clocks and the repository endings", async t => {
  let repository, closing, lastStep, beforeEggs, fragile, beforeDeposit, cache;
  const {run} = await replay(woods, grandmaster, {
    before({state}) {
      if (state.location === "r115") repository ??= state;
      if (state.properties["world.cacheReady"]) cache ??= state;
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
  assert.equal(cache.location, "r43");
  assert.equal(cache.properties["player.lamp"], true);
  assert.equal(cache.positions.chest.location, "r114");
  assert.equal(cache.positions.scrawl.location, "r140");
  assert.equal(closing.properties["world.clock"], 30);
  for (const id of woodsActors) {
    assert.equal(closing.positions[id].kind, "initial");
    assert.equal(closing.properties[id + ".following"], false);
  }
  assert.deepEqual(scene(woods, repository).inventory, []);
  assert.equal(repository.positions.lamp.kind, "offstage");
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
    const refusal = act(woods, y2, ...spoken("plugh", "PLUGH"));
    assert.equal(refusal.outcome, "blocked");
    assert.equal(refusal.state.properties["world.final"], 35);
    const deadline = follow(woods, refusal.state, ...Array(14).fill(["wait"]));
    const magic = act(woods, deadline, ...spoken("plover", "PLOVER"));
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
    const deep = follow(woods, beforeDeposit, spoken("plugh", "PLUGH"), ["move", "south"]);
    const remaining = 30 - deep.properties["world.clock"] + 50;
    const closed = follow(woods, deep, ...Array(remaining).fill(["wait"]));
    assert.equal(closed.location, "r115");
    assert.equal(closed.positions.chest.kind, "offstage");
    const escaped = follow(woods, closed, ["move", "southwest"], ["take", "marked"],
      ["move", "northeast"], ["drop", "marked"], ["move", "southwest"], ["blast"]);
    assert.equal(escaped.won, true);
    checkScore(escaped, 338, "Master Adventurer Class A");
  });
});

test("forty undos reach back past the troll payment after twenty more commands", async () => {
  const trip = structuredClone(grandmaster);
  const crossing = trip.turns.findIndex(t => t.steps.some(s => s.verb === "throw-eggs"));
  assert.ok(crossing > 0);
  trip.turns.length = crossing + 1;
  const supplies = trip.turns.findLast(t => t.steps[0].verb === "take" && t.steps[0].targetId === "food");
  supplies.steps[0].targetId = "gold";
  trip.turns.at(-1).steps.pop();
  const before = (await replay(woods, trip)).run;
  assert.equal(before.state.positions.gold.kind, "held");
  const wait = { steps: [{ verb: "wait" }] };
  const undo = { control: "undo" };
  trip.turns.push({ steps: [{ verb: "pay", targetId: "troll117", parameters: { item: "gold" } }],
    expect: { state: { positions: { gold: { kind: "offstage" } } } } });
  for (let i = 0; i < 20; i++) trip.turns.push(wait);
  for (let i = 0; i < 21; i++) trip.turns.push(undo);
  const after = (await replay(woods, trip)).run;
  assert.deepEqual(after.state, before.state);
  assert.deepEqual(after.history, before.history);
});
