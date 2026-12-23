import { updateConditions } from "./archived-bees.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { replay, recordedMaster } from "../../scripts/classic/replay.mjs";
import { briefing, play, scene } from "../../engine/classic/index.ts";
import { view } from "../../backend/classic/playthrough.ts";
import { replay as evaluationSetup } from "../../scripts/classic/eval-replay.mjs";
import kite from "../../authoring/classic/templates/starter.json" with { type: "json" };
import win from "../../authoring/classic/templates/tests/win.case.json" with { type: "json" };
import bees from "../../adventures/classic/test/telling-the-bees/adventure.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
import paper from "../../adventures/classic/test/paper-moon/adventure.json" with { type: "json" };

for (const name of ["win", "alternative", "away", "star", "switch", "blocked", "discovery", "recovery"]) {
  test("Paper Moon · " + name, async () => {
    const sample = JSON.parse(readFileSync("adventures/classic/test/paper-moon/tests/" + name + ".case.json", "utf8"));
    const { run } = await replay(paper, sample);
    assert.equal(run.state.won, !["blocked", "discovery"].includes(name));
  });
}

const story = name => JSON.parse(readFileSync("adventures/classic/test/telling-the-bees/tests/" + name + ".case.json", "utf8"));
const call = (verb, targetId, item) => ({
  call: { name: "attempt_action", arguments: { verb, targetId, ...(item && { parameters: { item } }) } },
});
const say = text => ({ text });
const control = (control, slot) => ({ control, slot });
const file = (...turns) => ({ version: 1, turns });
const submit = (text, ...replies) => ({ text, replies });

test("the author runner explains stale quotations without disclosing them in a blind rehearsal", async () => {
  const usage = execFileSync(process.execPath, ["scripts/classic/try-adventure.mjs", "--help"], { encoding: "utf8" });
  assert.match(usage, /--references/);
  const read = submit("read the almanac", call("examine", "almanac"), say("An old instruction."));
  const quote = bees.objects.find(o => o.id === "almanac").discovery[0].text;
  await assert.rejects(replay(bees, file(read)), error =>
    /step 1.*verbatim discovery/.test(error.message) && error.message.includes(JSON.stringify(quote)));
  await assert.rejects(replay(bees, file(read), { rehearse: true }), error =>
    /Rehearsal stopped/.test(error.message) && !error.message.includes(quote));
  read.replies[1] = say(quote);
  await replay(bees, file(read));
});

test("a public placement remains visible independently of another item at the same target", async () => {
  const draft = structuredClone(bees);
  const note = "On the straw hive: black crepe.";
  draft.objects.push({ id: "crepe", name: "Black crepe", aliases: ["cloth"], startingLocation: "yard",
    portable: true, examination: "A strip of mourning cloth." });
  draft.objects.find(o => o.id === "straw-hive").container = {
    access: "depositOnly", capacity: 2, accepts: ["swarm", "crepe"],
  };
  draft.interactions.push({
    verb: "untie", targetId: "straw-hive", gmActionMeaning: "Remove the cloth.",
    effect: { type: "moveObject", objectId: "crepe", from: { inside: "straw-hive" }, to: { system: "inventory" } },
    onSuccess: "The cloth comes free.",
  });
  draft.locations.find(l => l.id === "yard").details.push({
    about: "straw-hive", if: { item: "crepe", inside: "straw-hive" }, text: note,
  });
  const path = [...story("wrong-hive").turns.slice(0, 11),
    submit("house swarm", call("put", "straw-hive", "swarm"), say("Home.")),
    submit("take cloth", call("take", "crepe"), say("Taken."))];
  const drape = target => submit("hang cloth", call("put", target, "crepe"), say("You try the cloth."));
  const untie = submit("remove cloth", call("untie", "straw-hive"), say("It comes free."));
  const check = async (visible, ...steps) => {
    const { run } = await replay(draft, file(...path, ...steps));
    const state = run.state;
    assert.equal(state.positions.swarm.container, "straw-hive");
    assert.equal(state.positions.crepe.kind, visible ? "inside" : "held");
    assert.equal(scene(draft, state).description.includes(note), visible);
    assert.equal(briefing(draft, state).scene.description.includes(note), visible);
    const inspect = target => evaluationSetup(draft, [["Inspect", { kind: "action", verb: "examine", target }]], state);
    const reply = (await inspect("straw-hive")).history[0].reply;
    assert.equal(reply.split(note).length, visible ? 2 : 1);
    assert.match(reply, /Bees cling/);
    assert.ok(!(await inspect("painted-hive")).history[0].reply.includes(note));
  };
  const back = [{ text: "north" }, { text: "south" }];
  await check(false, drape("painted-hive"));
  await check(true, drape("straw-hive"), ...back);
  await check(false, drape("straw-hive"), control("undo"));
  await check(true, drape("straw-hive"), untie, control("undo"));
  await check(false, drape("straw-hive"), untie, ...back);
});

test("closed containers disclose the same public facts whether empty or occupied", async () => {
  const draft = structuredClone(shed);
  draft.locations[0].details = [{ about: "chest", if: [{ "chest.open": true }, { item: "ruby", inside: "chest" }],
    text: "A red glint shows under the lid." }];
  const { run } = await replay(draft, file());
  const empty = structuredClone(run.state);
  empty.positions.ruby = { kind: "offstage" };
  assert.deepEqual(scene(draft, empty), scene(draft, run.state));
  assert.deepEqual(briefing(draft, empty), briefing(draft, run.state));
  const inspect = async state => (await evaluationSetup(draft, [["Inspect", { kind: "action", verb: "examine", target: "chest" }]], state)).history[0].reply;
  assert.equal(await inspect(empty), await inspect(run.state));
  assert.doesNotMatch(await inspect(run.state), /red glint/);
  for (const state of [run.state, empty]) state.properties["chest.open"] = true;
  assert.match(await inspect(run.state), /red glint/);
  assert.doesNotMatch(await inspect(empty), /red glint/);
  assert.match(scene(draft, run.state).description, /red glint/);
  assert.doesNotMatch(scene(draft, empty).description, /red glint/);
});

test("the independent print shop draft needs both ink and a straight paper guide", async () => {
  const folder = "adventures/classic/test/last-proof/";
  const adventure = JSON.parse(readFileSync(folder + "adventure.json", "utf8"));
  const print = JSON.parse(readFileSync(folder + "tests/print.case.json", "utf8"));
  const old = structuredClone(print.turns.slice(0, 7));
  old[6].expect = { outcome: "succeeded", state: { won: true } };
  await assert.rejects(replay(adventure, file(...old)), /step 7 failed/);
  for (const provider of ["openai", "gemini"]) {
    const { run } = await replay(adventure, { ...print, provider });
    assert.equal(run.state.won, true);
  }
});

test("smoker status identifies the object without prescribing a solution", async () => {
  const { run } = await replay(bees, file());
  const describe = state => scene(bees, state).description;
  assert.match(describe(run.state), /smoker[^.]*cold/i);
  assert.doesNotMatch(describe(run.state), /lighting from a fire/i);
  const { state: held } = await evaluationSetup(bees, [["take smoker", {kind:"action", verb:"take", target:"smoker"}]]);
  assert.doesNotMatch(describe(held), /smoker/i);
  assert.deepEqual(scene(bees, held).inventory, ["Bee smoker (cold)"]);
  const { state: lit } = await evaluationSetup(bees, [["light smoker", {kind:"action", verb:"light", target:"smoker"}]]);
  assert.match(describe(lit), /white smoke/i);
  assert.doesNotMatch(describe(lit), /cold/i);
});

test("a direct start explains the stakes once and the almanac travels with its reader", async () => {
  const first = view(bees, (await replay(bees, file())).run);
  assert.equal(first.opening, bees.premise + "\n\n" + first.scene.description);
  assert.match(first.opening, /Tam Wray died.*tell the bees/i);
  assert.match(first.scene.description, /almanac lies open/i);
  const words = bees.objects.find(o => o.id === "almanac").discovery[0].text;
  const read = submit("Pick up the book and read it", call("take", "almanac"), call("examine", "almanac"), say(words));
  const { run } = await replay(bees, file(read, { text: "south" }, { text: "north" }));
  const back = view(bees, run);
  assert.equal(back.opening, first.opening);
  assert.doesNotMatch(back.scene.description, /almanac|Tam Wray died/i);
  assert.deepEqual(back.scene.inventory, ["Almanac"]);
  assert.deepEqual(run.state.clues, ["almanac"]);
  assert.match(back.transcript[0].reply, /When I die/);
});

test("the final goal names the news and a failed second transfer keeps the bees home", async () => {
  const { turns } = story("wrong-hive");
  const path = [...turns.slice(0, 5), submit("Gather balm", call("take", "balm"), say("A fresh sprig.")),
    ...turns.slice(5, 11)];
  const { run } = await replay(bees, file(...path));
  assert.doesNotMatch(scene(bees, run.state).description, /stragglers/);
  const both = submit("Put the swarm and the sprig in the old hive",
    call("put", "straw-hive", "swarm"), call("put", "straw-hive", "balm"), say("The bees go in. You keep the sprig."));
  both.expect = { outcome: "blocked", state: { positions: { swarm: { container: "straw-hive" }, balm: { kind: "held" } } } };
  const knock = count => submit("Knock " + count, { call: { name: "attempt_action",
    arguments: { verb: "knock", targetId: "straw-hive", parameters: { count } } } }, say("Iron raps on straw."));
  const ready = await replay(bees, file(...path, both, knock(1), knock(2)));
  assert.equal(ready.run.state.properties["straw-hive.knockCount"], 3);
  assert.equal(view(bees, ready.run).scene.objective, bees.objectives[0].text);
  assert.match(view(bees, ready.run).scene.description, /waiting/i);
  const help = await evaluationSetup(bees, [["hint"]], ready.run.state);
  assert.match(help.history[0].reply, /no hint is available/i);
  assert.deepEqual(help.state, ready.run.state);
  const end = await evaluationSetup(bees, [["Speak to them", { kind: "action", verb: "tell", target: "straw-hive" }]], ready.run.state);
  assert.ok(end.state.won);
  assert.match(end.history[0].reply, /Tam Wray has died.*They stayed/);
  assert.match(scene(bees, end.state).objective, /home to stay/i);
});

test("examining each hive follows the swarm through a mistaken placement and recovery", async () => {
  const { turns } = story("wrong-hive");
  for (const [length, occupied] of [[4, null], [12, "painted-hive"], [16, null], [17, "straw-hive"]]) {
    const { run } = await replay(bees, file(...turns.slice(0, length)));
    for (const target of ["straw-hive", "painted-hive"]) {
      const result = await evaluationSetup(bees, [["Inspect", { kind: "action", verb: "examine", target }]], run.state);
      const reply = result.history[0].reply;
      if (target === occupied) {
        assert.match(reply, /bees (cling|mill)/i);
        assert.doesNotMatch(reply, /no bees|empty/i);
      } else {
        assert.match(reply, /no bees|empty/i);
      }
    }
  }
});

test("the painted hive keeps the swarm until the basket is back in hand", async () => {
  const { turns } = story("wrong-hive");
  const drop = { steps: [{ verb: "drop", targetId: "basket", dropMethod: "drop", destination: "here" }] };
  const empty = { verb: "empty-box", targetId: "painted-hive" };
  const blocked = {
    steps: [empty],
    expect: {
      outcome: "blocked", visible: ["You have nothing to catch them in."],
      state: { positions: { swarm: { kind: "inside", container: "painted-hive" } } },
    },
  };
  const take = { steps: [{ verb: "take", targetId: "basket" }] };
  const recover = {
    steps: [empty],
    expect: { outcome: "succeeded", state: { positions: { swarm: { kind: "inside", container: "basket" } } } },
  };
  const { run } = await replay(bees, file(...turns.slice(0, 12), drop, blocked, take, recover, control("undo")));
  assert.deepEqual(run.state.positions.swarm, { kind: "inside", container: "painted-hive" });
  assert.equal(run.state.positions.basket.kind, "held");
});

test("the two solutions and emptying the wrong hive reach home on both adapters", async () => {
  for (const provider of ["openai", "gemini"]) {
    for (const route of ["smoke", "balm", "wrong-hive"]) {
      const { run } = await replay(bees, { ...story(route), provider });
      assert.equal(run.state.won, true);
    }
  }
});

test("a second fare can be accepted without changing the ring or boarding rules", async () => {
  const tram = JSON.parse(readFileSync("adventures/classic/test/the-last-tram/adventure.json", "utf8"));
  tram.objects.push({ id: "pass", name: "Pass", portable: true, aliases: [],
    examination: "A round pass.", startingLocation: tram.startingLocation });
  const insert = tram.interactions.find(i => i.verb === "insert-fare");
  const fares = ["token", "pass"];
  insert.parameters.item.inferFromInventory = fares;
  insert.blockers = insert.blockers.filter(rule => !("notCarrying" in rule.if));
  insert.blockers.find(rule => "parameters.item" in rule.if).if = { "parameters.item": { notIn: fares } };
  insert.onSuccess = "The fare drops out of reach. The bell mechanism clicks free.";
  for (const [first, second] of [["pass", "token"], ["token", "pass"]]) {
    const check = (verb, target, item) => submit(verb + " " + target, call(verb, target, item), say("Checked."));
    const duplicate = check("insert-fare", "box", second);
    duplicate.expect = { outcome: "blocked", state: { positions: { [second]: { kind: "held" } } } };
    const { run } = await replay(tram, file(check("take", first), check("take", second), { text: "east" },
      check("insert-fare", "box", first), duplicate, check("ring", "bell"), check("ring", "bell"), check("board", "tram")));
    assert.equal(run.state.positions[first].kind, "offstage");
    assert.ok(run.state.won);
  }
});

test("dropping the basket keeps the swarm inside through undo, save and restore", async () => {
  const ready = story("wrong-hive").turns.slice(0, 11);
  const drop = { steps: [{ verb: "drop", targetId: "basket", dropMethod: "drop", destination: "here" }] };
  const show = { steps: [{ verb: "examine", targetId: "basket" }], expect: { visible: ["Swarm"] } };
  const give = { steps: [{ verb: "put", targetId: "straw-hive", parameters: { item: "swarm" } }] };
  const slot = control("save", "loaded");
  const held = { kind: "inside", container: "basket" };
  for (const tail of [[control("undo")], [control("restore", "loaded")]]) {
    const { run } = await replay(bees, file(...ready, show, slot, drop, ...tail));
    assert.equal(run.state.positions.basket.kind, "held");
    assert.deepEqual(run.state.positions.swarm, held);
    assert.match(scene(bees, run.state).inventory.join(" "), /basket.*swarm/i);
  }
  const { run } = await replay(bees, file(...ready, drop, show, { ...give, expect: { outcome: "blocked" } }));
  assert.equal(run.state.positions.basket.kind, "floor");
  assert.deepEqual(run.state.positions.swarm, held);
  assert.deepEqual(scene(bees, run.state).inventory, ["Door key", "Bee smoker (lit)"]);
  const take = { steps: [{ verb: "take", targetId: "basket" }] };
  const recovered = await replay(bees, file(...ready, drop, take, give));
  assert.deepEqual(recovered.run.state.positions.swarm, { kind: "inside", container: "straw-hive" });
});

test("the painted hive can have residents and the straw hive can fall silent", async () => {
  const { turns } = story("wrong-hive");
  const { run } = await replay(bees, file(...turns.slice(0, 12)));
  const report = {};
  await play(bees, run.state, "Examine the painted hive",
    recordedMaster([call("examine", "painted-hive"), say("White paint.")], { report }));
  assert.doesNotMatch(JSON.stringify(report.results), /nothing has ever lived/i);
  const quiet = await replay(bees, file(...turns.slice(0, 20)));
  assert.equal(quiet.run.state.properties["straw-hive.knockCount"], 3);
  assert.doesNotMatch(scene(bees, quiet.run.state).description, /hums|humming/i);
  const drop = submit("Drop the key", { call: { name: "attempt_action", arguments: {
    verb: "drop", targetId: "key", dropMethod: "drop", destination: "here",
  } } }, say("You drop the key."));
  const noKey = await replay(bees, file(...turns.slice(0, 20), drop));
  const refusal = {};
  await play(bees, noKey.run.state, "Knock again",
    recordedMaster([call("knock", "straw-hive"), say("A faint rap.")], { report: refusal }));
  assert.equal(refusal.results[0].result.outcome, "blocked");
  assert.doesNotMatch(JSON.stringify(refusal.results[0].result), /hum carries on/i);
});

test("a missed route gets a nudge without discovering the gap or opening it", async () => {
  const { turns } = story("wrong-hive");
  const { run } = await replay(bees, file(...turns.slice(0, 5)));
  const text = "Where are the stragglers flying?";
  const nudge = await play(bees, run.state, "hint", {
    writeHint: async () => ({ kind: "nudge", text }),
  });
  assert.match(nudge.reply, /stragglers/);
  assert.doesNotMatch(nudge.reply, /gap/);
  assert.deepEqual(nudge.state.advice, [{ level: "nudge", text }]);
  assert.deepEqual(nudge.state.clues, run.state.clues);
  const offersGap = state => briefing(bees, state).routes.some(route => route.id === "gap");
  assert.equal(offersGap(nudge.state), false);
  const inspect = turns[5];
  const seen = await play(bees, nudge.state, inspect.text, recordedMaster(inspect.replies));
  assert.equal(offersGap(seen.state), true);
});

test("the badger gap is hidden, discovered and forgotten on undo", async () => {
  const { turns } = story("wrong-hive");
  const ask = hidden => ({ ...submit("Which way?", say("Look around.")), expect: hidden ? { hidden: ["gap"] } : { offered: ["gap"] } });
  const examine = turns[5];
  const journal = hidden => ({ text: "journal", expect: hidden ? { absent: ["badger gap"] } : { visible: ["badger gap"] } });
  const path = file(...turns.slice(0, 5), ask(true), journal(true), examine, ask(false), journal(false),
    control("undo"), ask(true), journal(true));
  await replay(bees, path, { after({ run, turn, result, report }) {
    if (turn.text !== "Which way?") return;
    const area = scene(bees, run.state);
    const player = JSON.stringify([area.description, area.exits, result.reply]);
    const model = JSON.stringify(report.requests);
    for (const view of [player, model]) {
      if (turn.expect.offered) assert.match(view, /badger gap|gap under the hedge/i);
      else assert.doesNotMatch(view, /badger gap|gap under the hedge/i);
    }
  } });
});

test("an invalid later call cannot silently become an evaluation's expected state", async () => {
  await assert.rejects(evaluationSetup(shed, [["open and take",
    { kind: "action", verb: "open", target: "chest" },
    { kind: "action", verb: "take", target: "ghost" },
  ]]), /invalid/i);
});

test("a clarification ends with an engine question and 2 uses the separate narration request", async () => {
  const turns = story("wrong-hive").turns.slice(0, 11);
  const options = [call("put", "straw-hive", "swarm"), call("put", "painted-hive", "swarm")].map(r => r.call.arguments);
  const question = submit("Put the bees in the hive", {
    call: { name: "game_control", arguments: { kind: "clarify", options } },
  });
  question.expect = { stop: "control", visible: ["1.", "2."] };
  const answer = submit("2", { narration: { outcome: "succeeded", line: "They settle in the painted box." } });
  answer.expect = { state: { positions: { swarm: { kind: "inside", container: "painted-hive" } } }, visible: ["painted box"] };
  for (const provider of ["openai", "gemini"]) {
    await replay(bees, { ...file(...turns, question, answer), provider });
    await assert.rejects(replay(bees, { ...file(...turns, question, submit("2", say("Done"))), provider }), /structured narration/);
  }
});

test("no skipped or malformed reply can be masked by a recovered first action", async () => {
  const partial = submit("Open it and take whatever is inside", call("open", "chest"));
  await assert.rejects(replay(shed, file(partial)), /Missing reply 2/);
  const next = await replay(shed, file(partial), { rehearse: true });
  assert.deepEqual(next, await replay(shed, file(partial), { rehearse: true }));
  assert.equal(next.number, 2);
  assert.ok(next.pending.tools[0].parameters.properties.targetId.enum.includes("ruby"));
  assert.equal(next.run, undefined);
  const invalid = submit(partial.text, ...partial.replies, call("take", "diamond"));
  await assert.rejects(replay(shed, file(invalid)), /Unexpected.*Offered targets:.*ruby/);
  const good = submit(partial.text, ...partial.replies, call("take", "ruby"), say("You take the ruby."));
  good.expect = { hidden: ["ruby"], actions: ["open", "take"], state: { positions: { ruby: { kind: "held" } } } };
  const { run } = await replay(shed, file(good, control("undo")));
  assert.deepEqual(run.state, (await replay(shed, file())).run.state);
  await assert.rejects(replay(shed, file(submit("look", say("Yes"), say("Again")))), /Unused reply/);
  await assert.rejects(replay(shed, file({ ...good, expect: { outcome: "blocked" } })), /expected "blocked"/);
});

test("replay recovers a win with undo, a named save or an explicit return to the start", async () => {
  const won = (await replay(kite, win)).run;
  assert.equal(Object.hasOwn(won, "checkpoint"), false);
  assert.equal(Object.hasOwn(view(kite, won), "safePoint"), false);
  await assert.rejects(replay(kite, file(...win.turns, control("restore"))), /slot/i);
  const undone = (await replay(kite, file(...win.turns, control("undo")))).run;
  assert.equal(undone.state.won, false);
  assert.equal(undone.state.location, "dunes");
  assert.equal(undone.state.positions.kite.kind, "held");
  for (const reset of ["restart", "restoreStart"]) {
    const turns = [win.turns[0], control("save", "first"), ...win.turns.slice(1), control(reset)];
    const { run } = await replay(kite, file(...turns));
    assert.equal(run.state.positions.kite.kind, "initial");
    assert.equal(run.history.length, 0);
    const restored = await replay(kite, file(...turns, control("restore", "first")));
    assert.equal(restored.run.state.positions.kite.kind, "held");
    assert.equal(restored.run.history.length, 1);
  }
});

test("two hive knocks outlast conversation history without giving away the threshold", async () => {
  const { run } = await replay(bees, file(...story("wrong-hive").turns.slice(0, 19)));
  const check = async adventure => {
    const report = {};
    await play(adventure, run.state, "How many times did I knock?",
      recordedMaster([say("Twice.")], { history: [], report }));
    return JSON.parse(report.requests[0].input[0].content).briefing.storyActions.find(a => a.verb === "knock");
  };
  const known = await check(bees);
  assert.equal(known.observedCount, 2);
  const more = structuredClone(bees);
  more.objects.find(o => o.id === "straw-hive").properties.knockCount.threshold = 7;
  assert.deepEqual(await check(more), known);
  const shared = structuredClone(bees);
  shared.interactions.push({ ...shared.interactions.find(i => i.verb === "knock"), verb: "tap" });
  assert.equal((await check(shared)).observedCount, undefined);
});

test("R4 preserves every ruling and only the latest scene in five-step narration", async () => {
  const padded = JSON.parse(readFileSync("docs/build-plans/03e1-classic-readiness/claude-review/limits/bees-padded.json", "utf8"));
  // Only the extra scenery from this archived adventure is under test.
  updateConditions(padded.locations);
  const { run } = await replay(bees, file(...story("wrong-hive").turns.slice(0, 7)));
  const replies = [call("smoke", "swarm"), call("take", "swarm"), call("unbolt", "gate"),
    call("move", "west"), call("put", "straw-hive", "swarm"), say("The bees go home into the straw.")];
  for (const provider of ["openai", "gemini"]) for (const locations of [bees.locations, padded.locations]) {
    const report = {};
    const result = await play({ ...bees, locations }, run.state,
      "Smoke the bees, shake them into the basket, unbolt the gate, carry them home through it and tip them into the old straw hive.",
      recordedMaster(replies, { report, provider }));
    assert.equal(report.sizes.length, 6);
    assert.deepEqual(report.actions, ["smoke", "take", "unbolt", "move", "put"]);
    assert.equal(result.state.positions.swarm.container, "straw-hive");
    assert.equal(report.requests.length, 6);
    assert.ok(report.sizes.every(size => size < 60000));
    assert.equal(result.reply, replies.at(-1).text);
    assert.equal(report.fallback, undefined);
    const rulings = request => request.input
      ? request.input.filter(p => p.type === "function_call_output").map(p => JSON.parse(p.output))
      : request.contents.slice(1).flatMap(p => p.parts.flatMap(part =>
        part.functionResponse ? [part.functionResponse.response] : []));
    const final = rulings(report.requests[5]);
    assert.equal(final.length, 5);
    for (const [i, receipt] of final.entries()) {
      const { briefing, ...facts } = rulings(report.requests[i + 1]).at(-1);
      assert.ok(briefing.currentLocationFacts);
      assert.deepEqual(receipt, i === 4 ? { ...facts, briefing } : facts);
      assert.ok(report.results[i].briefing.scene);
    }
  }
});

test("the provider budget stops a turn after two reads and three actions", async () => {
  const read = subject => ({ call: { name: "inspect", arguments: { subject } } });
  const turn = submit("Check the shed, collect and examine the jewel",
    read("scene"), read("inventory"), call("open", "chest"), call("take", "ruby"), call("examine", "ruby"),
    say("The jewel is a ruby."));
  await replay(shed, file({ ...turn, expect: { stop: "limit" } }));
});

test("an expected invalid ID has no turn of its own and a later error preserves one undo", async () => {
  const wrong = call("take", "ghost");
  const attempt = { ...submit("Try it", wrong), expect: { diagnostic: "not_offered", state: { won: false } } };
  const { run } = await replay(shed, file(attempt));
  assert.equal(run.history.length, 0);
  const read = { call: { name: "inspect", arguments: { subject: "inventory" } } };
  const afterRead = await replay(shed, file({ ...attempt, replies: [read, wrong] }));
  assert.deepEqual(afterRead.run.state, run.state);
  assert.equal(afterRead.run.history.length, 0);
  const late = { ...attempt, replies: [call("open", "chest"), wrong] };
  const recovered = await replay(shed, file(late, control("undo")));
  assert.deepEqual(recovered.run.state, run.state);
  await assert.rejects(replay(shed, file({ ...attempt, expect: {} })), /not_offered/);
});

test("offline hints never expose a private writer request to reports, trace or --next", async t => {
  const draft = structuredClone(kite);
  draft.objectives[0].gmSolution = ["PRIVATE_KITE_ROUTE"];
  const direct = { text: "HINT" };
  const natural = submit("I'm stuck with the kite.", { call: { name: "game_control", arguments: { kind: "hint" } } });
  const check = submit("Where am I?", say("On the dunes."));
  const recording = file(direct, natural, check);
  assert.equal(recordedMaster([]).writeHint, undefined);
  for (const provider of ["openai", "gemini"]) {
    const reports = [];
    const { run } = await replay(draft, { ...recording, provider }, {
      after: ({ report }) => reports.push(report),
    });
    assert.deepEqual(reports.map(report => report.requests.length), [0, 1, 1]);
    assert.doesNotMatch(JSON.stringify([reports, run]), /PRIVATE_KITE_ROUTE/);
    for (const entry of run.history.slice(0, 2)) assert.match(entry.reply, /no hint is available/i);
    assert.deepEqual(run.state, (await replay(draft, file())).run.state);
  }

  const dir = mkdtempSync(join(tmpdir(), "hint-replay-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const adventure = join(dir, "draft.json"), path = join(dir, "case.json");
  writeFileSync(adventure, JSON.stringify(draft));
  const invoke = flag => execFileSync(process.execPath,
    ["scripts/classic/try-adventure.mjs", adventure, "--case", path, flag], { encoding: "utf8" });
  writeFileSync(path, JSON.stringify(recording));
  assert.doesNotMatch(invoke("--trace"), /PRIVATE_KITE_ROUTE/);
  writeFileSync(path, JSON.stringify(file(direct, natural, { text: check.text })));
  const next = invoke("--next");
  assert.doesNotMatch(next, /PRIVATE_KITE_ROUTE/);
  const { step, number, request } = JSON.parse(next);
  assert.deepEqual([step, number], [3, 1]);
  assert.equal(JSON.parse(request.input[0].content).text, check.text);
});

test("assistant output excludes expectations, replay rejects stale replies and never rewrites a case", t => {
  const dir = mkdtempSync(join(tmpdir(), "replay-"));
  t.after(() => rmSync(dir, {recursive:true,force:true}));
  const draft = join(dir,"case.json"), reply = join(dir,"reply.json"), next = join(dir,"next.json");
  const invoke = (path,...args) => execFileSync(process.execPath,
    ["scripts/classic/try-adventure.mjs", "authoring/classic/templates/starter.json", "--case", path, ...args],
    {encoding:"utf8",stdio:"pipe"});
  const source = file({text:"take the kite",expect:{absent:["PRIVATE_EXPECTATION"]}});
  writeFileSync(draft,JSON.stringify(source));
  const request = invoke(draft,"--next");
  assert.doesNotMatch(request,/PRIVATE_EXPECTATION/);
  const key = JSON.parse(request).key;
  writeFileSync(reply,JSON.stringify({key,reply:call("take","kite")}));
  const args = ["--append",reply,"--out",next];
  assert.equal(JSON.parse(invoke(draft,...args)).complete,false);
  assert.throws(() => invoke(next,...args),/Stale/);
  assert.throws(() => invoke(draft,...args),/EEXIST/);
  writeFileSync(draft,JSON.stringify({...source,revision:2}));
  assert.throws(() => invoke(draft,...args),/Stale/);
  writeFileSync(draft,JSON.stringify(file({ ...submit("Hello",say("Welcome.")), expect:{visible:["PRIVATE_EXPECTATION"]} })));
  assert.throws(() => invoke(draft,"--next"),error => !error.stderr.includes("PRIVATE_EXPECTATION") && error.stderr.includes("Rehearsal stopped"));
});

test("the English interpreter is absent from the engine and case runner", async () => {
  assert.equal("scriptedGM" in await import("../../engine/classic/index.ts"), false);
  assert.doesNotMatch(readFileSync("engine/classic/gm/contract.ts","utf8"),/\binterpret\??\s*\(/);
  await assert.rejects(play(shed, (await replay(shed,file())).run.state, "open chest", {}));
});
