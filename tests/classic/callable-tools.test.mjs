import { catalogJSON, hasCatalog } from "../../game-server/shared/adventure-folder.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { initialState, play } from "../../engine/classic/index.ts";
import { action as step, operations } from "./engine/operations.ts";
import { fresh, advance, rewind, save } from "../../game-server/classic/playthrough.ts";
import { testAdventure as tram } from "../../game-server/classic/tram.ts";
import dragon from "../../examples/classic/one-heartbeat/adventure.json" with { type: "json" };
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { cases, twoOpenings } from "./cases/tool.mjs";
import { customs } from "./cases/shed.mjs";
import shedPaths from "../../examples/classic/the-customs-shed/tests/commands.json" with { type: "json" };
import { TurnError } from "../../game-server/shared/failure.ts";
import { bridge, twoFoods } from "./engine/bridge.ts";
import { vertex, rates } from "../../game-server/providers/vertex.mjs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const action = (verb, targetId, extra = {}, id) => ({
  functionCall: { name: "attempt_action", args: { verb, targetId, ...extra }, id },
});
const read = (subject = "inventory", targetId) => ({
  functionCall: { name: "inspect", args: { subject, targetId } },
});
const control = (kind, options) => ({ functionCall: { name: "game_control", args: { kind, options } } });
const open = action("open", "gate");
const south = action("move", "south");
const take = action("take", "kite");
const answer = "The bolt slides. Mint brushes your knees in the garden.";

test("shared open verb keeps targets separate across refusal, choice, undo and restore", async () => {
  const story = twoOpenings();
  const run = fresh(story, "Traveler");
  const wrong = fixture(action("open", "kite"), "The kite has no lid.");
  const refused = await wrong.run(story, run.state, "Open the kite");
  assert.equal(result(wrong.requests[1]).stop, "blocked");
  assert.deepEqual(refused.state, run.state);
  const options = ["gate", "chest"].map(targetId => ({ verb: "open", targetId }));
  const text = "Open it";
  const choice = await fixture(control("clarify", options)).run(story, run.state, text);
  assert.match(choice.reply, /1\. Gate.*2\. Sea chest/i);
  assert.deepEqual({ ...choice.state, pending: [] }, run.state);
  const asked = advance(story, run, { text }, choice);
  const first = await play(story, asked.state, "1", {});
  assert.deepEqual(first.state.properties, { "chest.open": false, "gate.open": true });
  for (const input of ["2", "sea chest", "trunk"]) {
    const opened = advance(story, asked, { text: input }, await play(story, asked.state, input, {}));
    assert.deepEqual(opened.state.properties, { "chest.open": true, "gate.open": false });
    assert.deepEqual(rewind(story, opened, { action: "undo" }).state, run.state);
    const saved = save(story, opened, { action: "save", saveName: "Lid up" });
    const gate = fixture(action("open", "gate"), "The gate swings open.");
    const both = advance(story, saved, { text: "Open gate" }, await gate.run(story, saved.state, "Open gate"));
    assert.deepEqual(both.state.properties, { "chest.open": true, "gate.open": true });
    assert.deepEqual(rewind(story, both, { action: "restore", saveName: "Lid up" }).state, opened.state);
    assert.doesNotMatch(JSON.stringify(gate.requests), /chest\.open|gate\.open/);
  }
});
test("complete evidence, a read and a free remote refusal preserve identical state without exposing hidden objects", async () => {
  const a = bridge();
  const other = bridge();
  other.objects.push({
    id: "sealed-bottle-99",
    name: "Hidden bottle",
    aliases: ["flask"],
    startingLocation: "bank",
    examination: "A potion.",
  });
  const response = "Your hands are empty.";
  for (const prefix of [[], [read()], [action("drink", undefined, { description: "potion" })]]) {
    const attempts = [];
    for (const story of [a, other]) {
      const state = initialState(story);
      const f = fixture(...prefix, response);
      const result = await f.run(story, state, "drink potion");
      assert.deepEqual(result.state, state);
      assert.equal(result.reply, response);
      assert.doesNotMatch(JSON.stringify(f.requests), /Hidden bottle|sealed-bottle-99|One dose/);
      attempts.push(f.requests);
    }
    assert.deepEqual(...attempts);
  }
});

test("an abbreviated pack is flagged and a focused read cannot stand for the whole inventory", async () => {
  const a = bridge();
  for (let n = 0; n < 24; n++)
    a.objects.push({
      id: "parcel" + n,
      name: "Parcel " + n,
      startingLocation: "approach",
      portable: true,
      examination: "Sealed.",
      aliases: Array.from({ length: 4 }, (_, i) => "x".repeat(68) + i + n),
    });
  const state = initialState(a);
  for (let n = 0; n < 24; n++) state.positions["parcel" + n] = { kind: "held" };
  const f = fixture(read(), "You have twenty-four parcels.");
  assert.deepEqual((await f.run(a, state, "What am I carrying?")).state, state);
  const opening = JSON.parse(f.requests[0].contents[0].parts[0].text).briefing;
  assert.equal(opening.inventoryComplete, false);
  assert.equal(result(f.requests[1]).read.items.length, 24);
  assert.equal(result(f.requests[1]).read.complete, true);
});
test("a visible but incompatible target stops before costly guards, hidden IDs still fail", async () => {
  const c = (await cases()).find((x) => x.id === "costly");
  const wrong = fixture(action("drink", "troll"), "That won't work.");
  const refusal = await wrong.run(c.adventure, c.state, "Sip the troll");
  assert.deepEqual(refusal.state, c.state);
  assert.equal(refusal.event, undefined);
  assert.equal(refusal.reply, "That won't work.");
  assert.equal(result(wrong.requests[1]).stop, "blocked");
  assert.equal(result(wrong.requests[1]).remaining.actions, 0);
  assert.equal(wrong.requests[1].tools, undefined);
  await assert.rejects(fixture(action("drink", "dog")).run(c.adventure, c.state), /Invalid operation/);
  await assert.rejects(
    fixture(
      control("clarify", [
        { verb: "drink", targetId: "troll" },
        { verb: "take", targetId: "boulder" },
      ]),
    ).run(c.adventure, c.state),
    /Invalid operation/,
  );
});
test("an unsupported use keeps the item, even after a pickup or a failed narration", async () => {
  const c = (await cases()).find((x) => x.id === "unsupported-use");
  const wrong = action("drink", "meat", { description: "chew" });
  for (const f of [
    fixture("The ration remains untouched."),
    fixture(wrong, "The ration remains untouched."),
    fixture(wrong, new TurnError("model_timeout")),
    fixture(wrong, action("feed", "dog", { parameters: { item: "meat" } })),
  ]) {
    const turn = await f.run(c.adventure, c.state, c.text);
    assert.ok(c.correct(turn));
    assert.ok(turn.reply.trim());
    if (f.requests.length > 1) {
      const receipt = result(f.requests[1]);
      assert.equal(receipt.outcome, "no_action");
      assert.deepEqual(receipt.facts.changed, []);
      assert.doesNotMatch(JSON.stringify(receipt.observations), /potion|bottle/i);
    }
  }
  const chain = fixture(action("take", "meat"), wrong, "You have the ration, still in one piece.");
  const after = await chain.run(c.adventure, initialState(c.adventure), "Take the ration and chew it");
  assert.deepEqual(after.state, c.state);
  assert.equal(after.event.meaningful, true);
  assert.equal(result(chain.requests[2]).stop, "blocked");
});
test("an implied pickup uses ordinary costs, stops and one undo for the whole request", async () => {
  const samples = await cases();
  for (const id of ["shelf", "costly", "feed-counter"]) {
    const c = samples.find((x) => x.id === id);
    const eat = id === "feed-counter";
    const pickup = action("take", eat ? "meat" : "potion");
    const use = eat ? action("feed", "dog", { parameters: { item: "meat" } }) : action("drink", "potion");
    const f = fixture(pickup, use, "Done.");
    const start = { ...fresh(c.adventure, "Traveler"), state: c.state };
    const turn = await f.run(c.adventure, start.state, c.text);
    assert.ok(c.correct(turn), id);
    assert.ok(
      result(f.requests[1]).briefing.objects.some((o) => o.id === pickup.functionCall.args.targetId && o.held),
    );
    if (id === "costly") assert.equal(turn.state.properties["clock.ticks"], c.state.properties["clock.ticks"] - 2);
    const saved = advance(c.adventure, start, { text: c.text }, turn);
    assert.deepEqual(rewind(c.adventure, saved, { action: "undo" }).state, c.state);
  }
  const c = samples.find((x) => x.id === "shelf");
  const guarded = structuredClone(c.adventure);
  guarded.objects.find((o) => o.id === "potion").take = {
    blockers: [{ if: { notCarrying: "boulder" }, text: "The shelf is out of reach." }],
  };
  const attempt = fixture(action("take", "potion"), action("drink", "potion"));
  const blocked = await attempt.run(guarded, c.state, c.text);
  assert.equal(result(attempt.requests[1]).stop, "blocked");
  assert.deepEqual(blocked.state, c.state);
});

test("a conversational paragraph break needs no tool or retry, and cannot change state", async () => {
  const c = (await cases()).find((x) => x.id === "bargain");
  const gm = fixture("The sentry snorts.\r\n\n  He stays put.");
  const result = await gm.run(c.adventure, c.state, c.text);
  assert.equal(result.reply, "The sentry snorts. He stays put.");
  assert.deepEqual(result.state, c.state);
  assert.deepEqual(gm.stats(), [1, 0]);
});
test("malformed replies cannot become narration", async () => {
  await assert.rejects(fixture({ text: { foo: 1 } }).run(), /invalid_reply/);
  const later = fixture(take, { text: { foo: 1 } });
  assert.match((await later.run()).reply, /take the kite/i);
  assert.deepEqual(later.stats(), [2, 1]);
});

test("choice answers share undo with earlier steps, a replacement order gets its own undo", async () => {
  const a = twoFoods();
  a.objects.find((o) => o.id === "meat").aliases.push("cancel");
  const start = fresh(a, "Traveler");
  start.state = (await play(a, start.state, "take ration", operations(step("take", "ration")))).state;
  const items = ["meat", "ration"].map((item) => ({ verb: "feed", targetId: "dog", parameters: { item } }));
  const f = fixture(action("take", "meat"), control("clarify", items));
  const text = "Take meat and feed the dog";
  const asked = advance(a, start, { text }, await f.run(a, start.state, text));
  const implicit = await fixture(action("feed", "dog")).run(a, asked.state, "feed the dog");
  assert.equal(implicit.state.pending.length, 2);
  const stale = structuredClone(asked.state);
  stale.positions.meat = { kind: "offstage" };
  const rejected = await play(a, stale, "1", {});
  assert.deepEqual(rejected.state.pending, []);
  assert.deepEqual(rejected.state.positions, stale.positions);
  assert.match(asked.history[0].reply, /dried meat.*healing ration/i);
  const no = fixture(action("drink", "meat"), "The ration is still in your hand.");
  const declined = advance(a, asked, { text: "chew" }, await no.run(a, asked.state, "chew"));
  const second = advance(a, declined, { text: "2" }, await play(a, declined.state, "2", {}));
  assert.equal(second.state.positions.ration.kind, "offstage");
  assert.deepEqual(rewind(a, second, { action: "undo" }).state, start.state);
  for (const choice of ["ration", "2"]) {
    const chosen = advance(a, asked, { text: choice }, await play(a, asked.state, choice, {}));
    assert.equal(chosen.state.positions.ration.kind, "offstage");
    assert.equal(chosen.state.properties["dog.fed"], true);
    assert.deepEqual(rewind(a, chosen, { action: "undo" }).state, start.state);
  }
  const cancel = await fixture(control("cancel")).run(a, asked.state, "cancel");
  assert.deepEqual(cancel.state.pending, []);
  const replace = fixture(action("drop", "meat", { dropMethod: "drop", destination: "here" }), "Dropped.");
  const swapped = advance(a, asked, { text: "drop meat" }, await replace.run(a, asked.state, "drop meat"));
  assert.deepEqual(swapped.state.positions.meat, { kind: "floor", location: asked.state.location });
  assert.match(JSON.stringify(replace.requests[0].systemInstruction), /dropMethod.*destination/);
  assert.deepEqual(rewind(a, swapped, { action: "undo" }).state, asked.state);
});

test("a malformed assistant or fabricated success cannot move an item without a ruling", async () => {
  const bad = fixture("You have the kite.");
  assert.deepEqual((await bad.run()).state, initialState(starter));
  const partial = fixture(take, open, { functionCall: { name: "edit_save", args: {} } });
  const result = await partial.run();
  assert.equal(result.state.location, "dunes");
  assert.equal(result.state.properties["gate.open"], true);
  assert.match(result.reply, /take the kite/i);
});

test("local Vertex reserves before network, shares the cap after restart and cannot forward a credential", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "vertex-test-"));
  const config = {
    GOOGLE_CLOUD_PROJECT: "my-project",
    GEMINI_API_KEY: "fake",
    GOOGLE_CLOUD_LOCATION: "global",
    GEMINI_MODEL: "gemini-3.8-flash",
    VERTEX_AI_LLM_REQUEST_TYPE: "shared",
    VERTEX_AI_LLM_SHARED_REQUEST_TYPE: "priority",
  };
  const fetch = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(new URL(url).host, "aiplatform.googleapis.com");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers["X-Vertex-AI-LLM-Shared-Request-Type"], "priority");
    throw new Error("interrupted");
  });
  const payload = JSON.stringify({ generationConfig: { maxOutputTokens: 1024 } });
  for (const expected of [/interrupted/, /gateway/]) {
    const meter = vertex(config, dir, (rates.output * 1024 + rates.input * 2500) / 1e6);
    try {
      await assert.rejects(meter.transport()(payload), expected);
    } finally {
      meter.close();
    }
  }
  assert.equal(fetch.mock.callCount(), 1);
  await rm(dir, { force: true, recursive: true });
});
function fixture(...responses) {
  const requests = [];
  let reserved = 0,
    fallbacks = 0;
  const gm = callable({
    reserve: async () => {
      reserved++;
    },
    history: [],
    onFallback: () => {
      fallbacks++;
    },
    retryInterpretation: true,
    direct: async (body) => {
      requests.push(JSON.parse(body));
      const next = responses.shift();
      if (!next) throw Error("unexpected model call");
      if (next instanceof Error) throw next;
      const parts = typeof next === "string" ? [{ text: next }] : [next].flat();
      return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts } }] });
    },
  });
  return {
    gm,
    requests,
    stats: () => [reserved, fallbacks],
    run: (a = starter, s = initialState(a), text = "Slide the bolt and go south") => play(a, s, text, gm),
  };
}
const result = (request) => request.contents.at(-1).parts[0].functionResponse.response;
test("transport refreshes reach before the next step and preserves the first step on refusal", async () => {
  const a = structuredClone(starter);
  a.interactions.push({
    verb: "press", targetId: "gate", gmActionMeaning: "Press the transport button.",
    effect: { type: "movePlayer", to: "garden" }, onSuccess: "You arrive in the garden.",
  });
  a.player = { properties: { steps: 3 },
    onTurnStepEnd: [{ effect: { type: "decrement", property: "steps" } }] };
  const start = initialState(a);
  const press = action("press", "gate");
  const order = "Press the transport button and grab the kite in this room";
  const reply = "You're in the garden. The kite is back on the dunes.";
  const f = fixture(press, take, reply);
  const turn = await f.run(a, start, order);
  assert.equal(turn.state.location, "garden");
  assert.equal(turn.state.properties["player.steps"], 2);
  assert.equal(turn.state.won, false);
  assert.deepEqual(turn.state.positions.kite, start.positions.kite);
  assert.equal(result(f.requests[2]).stop, "blocked");
  assert.equal(turn.reply, reply);
  const fallback = await fixture(press, take, new Error("offline")).run(a, start, order);
  assert.deepEqual(fallback.state, turn.state);
  assert.match(fallback.reply, /arrive in the garden.*no longer available/i);
  assert.doesNotMatch(fallback.reply, /interrupted/i);
  // With the item at the destination instead, the same order works.
  a.objects.find(o => o.id === "kite").startingLocation = "garden";
  const arrival = initialState(a);
  const won = await fixture(press, take, "You take the kite in the garden.").run(a, arrival, order);
  assert.equal(won.state.won, true);
  assert.equal(won.state.positions.kite.kind, "held");
  assert.equal(won.state.properties["player.steps"], 1);
});

const lift = action("open", "chest");
const ruby = action("take", "ruby");
const joined = "Open the chest and take the ruby";
const enter = (a, run, text, turn) => advance(a, run, { text, action: "submit", revision: run.revision }, turn);
const undo = (a, run) => rewind(a, run, { action: "undo" });

test("an opaque chest cannot be probed via the schema, hints, read or guessed action", async () => {
  const observed = [];
  for (const variant of ["ruby", "empty"]) {
    const a = customs(variant);
    if (variant === "ruby") a.objectives[0].gmSolution = ["Take the ruby."];
    const state = initialState(a);
    const f = fixture(read("scene", "chest"), "The lid is shut.");
    const turn = await f.run(a, state, "What's inside?");
    const inspect = f.requests[0].tools[0].functionDeclarations.find(tool => tool.name === "inspect");
    assert.ok(inspect.parameters.properties.targetId.enum.includes("chest"));
    assert.equal(inspect.parameters.properties.target, undefined);
    assert.doesNotMatch(JSON.stringify(f.requests), /ruby|facets/i);
    const h = fixture();
    const hint = await play(a, state, "hint", {});
    const guess = fixture(ruby);
    await assert.rejects(guess.run(a, state, "Take the ruby"), { name: "InvalidProposal" });
    observed.push([f.requests, turn.reply, h.requests, hint.reply, guess.requests]);
  }
  assert.deepEqual(...observed);
});

test("opening refreshes targets. A failed second operation preserves only the opening", async () => {
  const a = customs();
  const start = fresh(a, "Traveler");
  const f = fixture(lift, ruby, "You lift the lid and slip the jewel into your pocket.");
  const turn = await f.run(a, start.state, joined);
  const choices = f.requests.slice(0, 2).map((r) => r.tools[0].functionDeclarations[0].parameters.properties.targetId.enum);
  assert.deepEqual(choices, [["chest", "west"], ["chest", "ruby", "west"]]);
  assert.match(result(f.requests[1]).briefing.currentLocationFacts, /ruby/i);
  assert.equal(result(f.requests[2]).briefing.carrying, "Ruby");
  assert.doesNotMatch(result(f.requests[2]).briefing.currentLocationFacts, /ruby/i);
  const run = enter(a, start, joined, turn);
  const win = await play(a, run.state, "west", {});
  assert.ok(win.state.won);
  assert.equal(win.state.positions.ruby.kind, "held");
  const back = undo(a, enter(a, run, "west", win));
  assert.deepEqual(back.state, run.state);
  assert.deepEqual(undo(a, back).state, start.state);
  for (const failure of [new TurnError("model_timeout"), action("take", "unknown")]) {
    const failed = fixture(lift, failure);
    const partial = await failed.run(a, start.state, joined);
    assert.match(partial.reply, /ruby/i);
    assert.equal(partial.state.positions.ruby.kind, "inside");
    assert.equal(partial.state.properties["chest.open"], true);
    assert.deepEqual(failed.stats(), [2, 1]);
    assert.deepEqual(undo(a, enter(a, start, joined, partial)).state, start.state);
  }
  const takeRuby = operations(step("take", "ruby"));
  const openChest = operations(step("open", "chest"));
  const closeChest = operations(step("close", "chest"));
  const direct = [openChest, takeRuby, {}];
  for (const [path, replies] of Object.entries({
    direct,
    empty_visit: [{}, {}, ...direct],
    closed_guess: [fixture("No ruby is visible here.").gm, ...direct],
    close_and_reopen: [openChest, closeChest, ...direct],
  })) {
    let state = initialState(a);
    assert.equal(replies.length, shedPaths[path].length);
    for (const [i, command] of shedPaths[path].entries()) {
      state = (await play(a, state, command, replies[i])).state;
      if (path === "closed_guess" && i === 0) assert.deepEqual(state, initialState(a));
    }
    assert.deepEqual(state.positions, win.state.positions);
    assert.ok(state.won, path);
  }
});

test("a choice after opening survives a bookmark, cancellation and undo", async () => {
  const a = customs("two");
  const start = fresh(a, "Traveler");
  const f = fixture(lift, control("clarify", ["ruby", "square"].map((targetId) => ({ verb: "take", targetId }))));
  const turn = await f.run(a, start.state, joined);
  assert.match(turn.reply, /oval ruby/i);
  assert.match(turn.reply, /square ruby/i);
  const ask = enter(a, start, joined, turn);
  const bookmark = { saveName: "Which one?" };
  const saved = save(a, ask, { action: "save", ...bookmark });
  const cancelled = await play(a, ask.state, "cancel", {});
  assert.ok(cancelled.state.properties["chest.open"]);
  assert.deepEqual(cancelled.state.positions, start.state.positions);
  const resumed = rewind(a, enter(a, saved, "cancel", cancelled), { action: "restore", ...bookmark });
  assert.deepEqual(resumed.state, ask.state);
  const picked = await play(a, resumed.state, "2", {});
  assert.equal(picked.state.positions.square.kind, "held");
  assert.equal(picked.state.positions.ruby.kind, "inside");
  assert.deepEqual(undo(a, enter(a, resumed, "2", picked)).state, start.state);
});

test("first-use warning stops the pickup, survives replay and re-arms on undo", async () => {
  const a = customs("alarm");
  const start = fresh(a, "Traveler");
  const f = fixture(lift, ruby);
  const turn = await f.run(a, start.state, joined);
  assert.equal(result(f.requests[1]).stop, "interrupted");
  assert.equal(turn.state.positions.ruby.kind, "inside");
  assert.equal(turn.reply.match(/alarm bell/gi)?.length, 1);
  const open = enter(a, start, joined, turn);
  const take = await play(a, open.state, "take ruby", operations(step("take", "ruby")));
  const back = undo(a, enter(a, open, "take ruby", take));
  assert.deepEqual(back.state, open.state);
  assert.deepEqual(undo(a, back).state, start.state);
  const shut = await play(a, back.state, "close chest", operations(step("close", "chest")));
  assert.doesNotMatch((await play(a, shut.state, "open chest", operations(step("open", "chest")))).reply, /alarm/i);
});
test("a visible obstacle without a route blocks the first step, including a forced follow-up", async () => {
  for (const first of [action("move", "gate"), action("move")]) {
    for (const second of [open, "The rusty bolt holds the gate shut."]) {
      const f = fixture(first, second);
      const state = initialState(starter);
      const turn = await f.run(starter, state, "Walk through the gate then open the boalt");
      assert.deepEqual(turn.state, initialState(starter));
      assert.equal(turn.event.outcome, "blocked");
      assert.equal(turn.event.meaningful, false);
      assert.match(turn.reply, /bolt/i);
      assert.equal(f.requests.length, 2);
      assert.equal(f.requests[1].tools, undefined);
      const receipt = result(f.requests[1]);
      assert.equal(receipt.stop, "blocked");
      assert.equal(receipt.remaining.actions, 0);
      assert.match(receipt.briefing.currentLocationFacts, /rusty bolt/);
    }
  }
  await assert.rejects(fixture(action("move", "gate", { extra: "secret" })).run());
});

test("an unreached choice cannot duplicate a blocked result", async () => {
  const choose = control("clarify", [
    { verb: "take", targetId: "kite" },
    { verb: "open", targetId: "gate" },
  ]);
  const f = fixture(action("move"), choose);
  const turn = await f.run(starter, initialState(starter), "Go then take it");
  assert.equal(result(f.requests[1]).stop, "blocked");
  assert.equal(f.requests[1].tools, undefined);
  assert.equal(turn.reply.match(/There is no visible exit that way\./g)?.length, 1);
  assert.deepEqual(turn.state.pending, []);
});

test("after moving, a three-part request can fetch a previously absent item and return here", async () => {
  const c = (await cases()).find((s) => s.id === "gate-return");
  const f = fixture(action("move", "north"), take, south, "You're back with the kite.");
  const turn = await f.run(c.adventure, c.state, c.text);
  assert.ok(c.correct(turn));
  const targets = (r) => r.tools[0].functionDeclarations[0].parameters.properties.targetId.enum;
  assert.ok(!targets(f.requests[0]).includes("kite"));
  assert.ok(targets(f.requests[1]).includes("kite"));
  assert.equal(result(f.requests[2]).briefing.carrying, "Kite");
  assert.equal(result(f.requests[3]).stop, "finished");
  const start = { ...fresh(c.adventure, "Traveler"), state: c.state };
  const run = advance(c.adventure, start, { text: c.text }, turn);
  assert.deepEqual(rewind(c.adventure, run, { action: "undo" }).state, c.state);
});
test("a slow first response can finish, and retries and follow-ups share the 25s deadline", async (t) => {
  let now = 0;
  const limits = [];
  t.mock.method(Date, "now", () => now);
  const delays = [14_725, 1_749, 17_000, 8_000];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    const elapsed = delays.shift();
    limits.push(ms);
    assert.ok(elapsed <= ms);
    now += elapsed;
    return new AbortController().signal;
  });
  const slow = fixture(open, "The gate opens.");
  const turn = await slow.run(starter, initialState(starter), "open gate");
  assert.equal(turn.reply, "The gate opens.");
  assert.deepEqual(slow.stats(), [2, 0]);
  assert.deepEqual(limits, [17_000, 10_275]);
  const stalled = fixture(new TurnError("model_timeout"), new TurnError("model_timeout"));
  await assert.rejects(stalled.run(), /model_timeout/);
  assert.deepEqual(stalled.stats(), [2, 0]);
  assert.deepEqual(limits.slice(2), [17_000, 8_000]);
});
test("a fresh scene reveals the gate's exit. Exact provider parts survive and one undo rewinds both actions", async () => {
  const parts = [
    { thought: true, text: "opaque", thoughtSignature: "A" },
    { ...action("open", "gate", {}, "first"), thoughtSignature: "B" },
  ];
  const f = fixture(parts, south, answer);
  const start = fresh(starter, "Traveler");
  const turn = await f.run(starter, start.state);
  assert.equal(turn.state.location, "garden");
  assert.equal(turn.state.positions.kite.kind, "initial");
  assert.equal(turn.reply, answer);
  assert.equal(f.requests.length, 3);
  const [a, b, c] = f.requests;
  assert.doesNotMatch(JSON.stringify(a.tools), /south/);
  assert.match(JSON.stringify(b.tools), /south/);
  assert.doesNotMatch(JSON.stringify(c.tools), /gate|kite/);
  assert.deepEqual(b.contents[1].parts, JSON.parse(JSON.stringify(parts)));
  assert.equal(b.contents[2].parts[0].functionResponse.id, "first");
  assert.equal(result(b).briefing.routes[0].id, "south");
  assert.equal(result(c).briefing.routes[0].id, "north");
  const updated = advance(starter, start, { text: "Slide the bolt and go south" }, turn);
  assert.equal(updated.history.length, 1);
  assert.deepEqual(rewind(starter, updated, { action: "undo" }).state, start.state);
});
test("reads have no effect on focus, evidence, costs or undo. Examination needs a ruling and exact inscription", async () => {
  const s = (await play(tram, initialState(tram), "east", {})).state;
  const f = fixture(read("scene", "box"), "A brass slot.");
  assert.deepEqual((await f.run(tram, s, "What can I see?")).state, s);
  assert.doesNotMatch(JSON.stringify(f.requests), /One fare\. Two rings/);
  assert.equal(result(f.requests[1]).read.complete, false);
  const examine = fixture(action("examine", "box"), "A brass slot.");
  const turn = await examine.run(tram, s, "examine box");
  assert.match(turn.reply, /One fare\. Two rings/);
  assert.deepEqual(turn.state.clues, ["box"]);
  assert.deepEqual(examine.stats(), [2, 1]);
});
test("invalid or parallel calls fail before any mutation. A later failure keeps confirmed effects only", async () => {
  for (const response of [
    [open, south],
    south,
    read("scene", "absent"),
    action("take", "kite", { other: true }),
    control("clarify", [
      { verb: "move", targetId: "south" },
      { verb: "take", targetId: "kite" },
    ]),
  ]) {
    const state = initialState(starter);
    await assert.rejects(fixture(response).run(starter, state));
    assert.deepEqual(state, initialState(starter));
  }
  for (const failure of [
    new TurnError("model_timeout"),
    [open, south],
    action("take", "missing"),
    { text: "x".repeat(901) },
  ]) {
    const f = fixture(take, failure);
    const turn = await f.run();
    assert.equal(turn.state.positions.kite.kind, "held");
    assert.equal(turn.state.properties["gate.open"], false);
    assert.match(turn.reply, /take the kite/i);
    assert.deepEqual(f.stats(), [2, 1]);
  }
});
test("the plural evaluation requires two distinct hives even when the straw stand is wooden", async () => {
  const plural = (await cases()).find(c => c.id === "bees-plural");
  assert.equal(plural.coversTopic("The straw hive rests on its wooden stand."), false);
  for (const second of ["straw-hive", "painted-hive"]) {
    const seen = [];
    const targets = [];
    const gm = callable({ history: [], reserve: async () => {},
      trace: (name, target) => { seen.push(name); targets.push(target); },
      direct: async () => {
        const part = [action("examine", "straw-hive"), action("examine", second), { text: "You look closer." }][seen.length];
        return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }] });
      } });
    await play(plural.adventure, plural.state, plural.text, gm);
    assert.deepEqual(seen, plural.expectedActions);
    assert.equal(plural.checkTargets(targets), second === "painted-hive");
    assert.equal(plural.checkTargets(targets.reverse()), second === "painted-hive");
  }
});

test("two argument corrections are shared across the turn, including after a successful step", async () => {
  const bad = action("take", "kite", { parameters: { count: 1 } });
  const fail = fixture(bad, bad, bad, take);
  await assert.rejects(fail.run(), { name: "InvalidProposal" });
  assert.deepEqual(fail.stats(), [3, 0]);
  assert.deepEqual(fail.requests.slice(1).map(r => result(r).remaining.actions), [4, 3]);

  const noTarget = action("wait", "gate");
  const partial = fixture(bad, take, noTarget, noTarget, open);
  const turn = await partial.run();
  assert.deepEqual(partial.stats(), [4, 1]);
  assert.equal(turn.state.positions.kite.kind, "held");
  assert.equal(turn.state.properties["gate.open"], false);
  assert.equal(result(partial.requests[3]).briefing.carrying, "Kite");
  assert.equal(result(partial.requests[3]).outcome, undefined);
  assert.doesNotMatch(turn.reply, /invalid_arguments|args\./);
});

test("a correctable mistake never hides an unlisted ID, even in a later option", async () => {
  for (const invalid of [
    action("move", "north", {count: 1}),
    action("take", "kite", {item: "hidden"}),
    action("take", "kite", { parameters: { item: "hidden" } }),
    control("clarify", [{verb: "take", targetId: "kite", count: 2}, {verb: "move", targetId: "north"}]),
  ]) {
    const f = fixture(invalid, take);
    await assert.rejects(f.run(), { name: "InvalidProposal" });
    assert.deepEqual(f.stats(), [1, 0]);
  }
  for (const extra of [{dropMethod: "drop"}, {destination: "here"}]) {
    const f = fixture(action("take", "kite", extra), take, "You have the kite.");
    assert.equal((await f.run()).state.positions.kite.kind, "held");
    assert.match(result(f.requests[1]).reason, /Omit args\.(dropMethod|destination)/);
  }
});

test("a rejected call ID cannot be reassigned and a correction never uses the narration slot", async () => {
  const bad = action("take", "kite", { parameters: { count: 1 } }, "bad");
  const reused = fixture(bad, action("take", "kite", {}, "bad"));
  await assert.rejects(reused.run(), /invalid_reply/);
  assert.deepEqual(reused.stats(), [2, 0]);
  const readOnly = [read("inventory"), read("scene")];
  const exhausted = fixture(...readOnly, take, open, action("move", "south", { item: "kite" }), south);
  const stopped = await exhausted.run();
  assert.deepEqual(exhausted.stats(), [5, 1]);
  assert.equal(stopped.state.properties["gate.open"], true);
  assert.notEqual(stopped.state.location, "garden");
  const fits = fixture(...readOnly, open, action("move", "south", { parameters: { count: 1 } }), south, answer);
  assert.equal((await fits.run()).state.location, "garden");
  assert.deepEqual(fits.stats(), [6, 0]);
  assert.equal(fits.requests[5].tools, undefined);
});

test("replaying an older receipt never rewinds the current model briefing", async () => {
  const pickup = action("take", "kite", {}, "first");
  const f = fixture(
    pickup,
    action("drop", "kite", { dropMethod: "drop", destination: "here" }, "second"),
    pickup,
    "Back in the grass.",
  );
  const turn = await f.run();
  assert.equal(turn.state.positions.kite.kind, "floor");
  const last = result(f.requests[3]);
  assert.equal(last.duplicate, true);
  assert.equal(last.briefing.carrying, "nothing");
  assert.equal(last.originalReceipt.briefing, undefined);
  assert.equal(last.originalReceipt.outcome, "succeeded");
  assert.equal(result(f.requests[1]).briefing.carrying, "Kite");
  assert.equal(last.remaining.actions, 2);
});
test("overflow preserves the previous step, reports no repetitions and allows undo", async () => {
  const story = structuredClone(starter);
  story.objects.find(o => o.id === "gate").properties.taps = Number.MAX_SAFE_INTEGER - 1;
  story.interactions.push({
    verb: "tap", targetId: "gate", gmActionMeaning: "Tap the gate.",
    effect: { type: "increment", property: "taps" }, onSuccess: "The gate rattles.",
  });
  const start = fresh(story, "Traveler");
  const f = fixture(action("tap", "gate", { parameters: { count: 1 } }, "a"), action("tap", "gate", { parameters: { count: 1 } }, "b"), "One tap.");
  const text = "Tap the gate once, then once again.";
  const turn = await f.run(story, start.state, text);
  assert.equal(result(f.requests[1]).performedCount, 1);
  assert.equal(result(f.requests[2]).stop, "blocked");
  assert.equal(result(f.requests[2]).performedCount, undefined);
  assert.equal(turn.state.properties["gate.taps"], Number.MAX_SAFE_INTEGER);
  const saved = advance(story, start, { text }, turn);
  assert.deepEqual(rewind(story, saved, { action: "undo" }).state, start.state);
});

test("a receipt describes this successful count and only the matching branch, even on replay", async () => {
  const samples = await cases();
  const { adventure, state } = samples.find(c => c.id === "paid-bell");
  const ring = id => action("ring", "bell", { parameters: { count: 1 } }, id);
  const f = fixture(ring("a"), ring("b"), ring("a"), "The tram arrives.");
  const turn = await f.run(adventure, state, "Ring once, then once more.");
  assert.equal(turn.state.properties["bell.ringCount"], 2);
  const first = result(f.requests[1]);
  const second = result(f.requests[2]);
  const duplicate = result(f.requests[3]);
  assert.equal(first.performedCount, 1);
  assert.match(first.observations.join(" "), /hasn't moved/);
  assert.doesNotMatch(JSON.stringify(first), /glides up|doors stay open|ringCount|crosses|threshold|onSuccess/);
  assert.equal(second.performedCount, 1);
  assert.match(second.observations.join(" "), /glides up/);
  assert.equal(second.briefing.storyActions.find(a => a.verb === "ring").observedCount, 2);
  assert.equal(duplicate.duplicate, true);
  assert.deepEqual(duplicate.originalReceipt.observations, first.observations);
  assert.equal(duplicate.originalReceipt.performedCount, 1);
  assert.equal(duplicate.briefing.storyActions.find(a => a.verb === "ring").observedCount, 2);

  const shared = structuredClone(adventure);
  const bell = shared.interactions.find(a => a.verb === "ring");
  shared.interactions.push({ ...bell, verb: "chime" });
  const again = fixture(action("ring", "bell", { parameters: { count: 3 } }), "Three more rings.");
  const repeated = await again.run(shared, turn.state, "Ring three times.");
  assert.equal(repeated.state.properties["bell.ringCount"], 5);
  const receipt = result(again.requests[1]);
  assert.equal(receipt.performedCount, 3);
  assert.match(receipt.observations.join(" "), /doors stay open/);
  assert.doesNotMatch(JSON.stringify(receipt), /observedCount|glides up|ringCount|crosses|threshold/);

  const blocked = samples.find(c => c.id === "blocked");
  const unpaid = fixture(ring("c"), "A dry click.");
  await unpaid.run(adventure, blocked.state, "Ring once.");
  const click = result(unpaid.requests[1]);
  assert.equal(click.outcome, "blocked");
  assert.match(click.observations.join(" "), /dry click/);
  assert.equal("performedCount" in click, false);
});

test("same ID returns its receipt once, distinct calls repeat, changed arguments do not", async () => {
  const { adventure, state, text } = (await cases()).find((c) => c.id === "paid-bell");
  const ring = (id) => action("ring", "bell", { parameters: { count: 1 } }, id);
  for (const [second, expected] of [
    [ring("a"), 1],
    [ring("b"), 2],
    [ring(undefined), 2],
    [action("move", "west", {}, "a"), 1],
  ]) {
    const f = fixture(ring("a"), second, "The bell sounds.");
    const turn = await f.run(adventure, state, text);
    assert.equal(turn.state.properties["bell.ringCount"], expected);
    assert.equal(turn.state.location, "platform");
  }
});
test("blocked attempts, darkness, loss and interrupting warnings stop writes, advisory allows travel", {skip:!hasCatalog()}, async () => {
  const samples = await cases();
  for (const id of ["interrupt", "advisory", "blocked", "defeat", "darkness"]) {
    const c = samples.find((s) => s.id === id);
    const first =
      id === "blocked"
        ? action("ring", "bell", { parameters: { count: 1 } })
        : id === "defeat"
          ? action("move", "east")
          : id === "darkness"
            ? action("extinguish", "lamp")
            : action("take", "flask");
    const f = fixture(
      first,
      action("move", "east"),
      "On the ledge.",
    );
    const turn = await f.run(c.adventure, c.state, c.text);
    assert.ok(c.correct(turn), id);
    if (id === "defeat") {
      assert.deepEqual(f.stats(), [2, 1]);
      assert.equal(f.requests[1].tools, undefined);
      assert.equal(result(f.requests[1]).stop, "loss");
      assert.ok(turn.reply.includes(c.adventure.endings.find(e => e.after === "encounter:caught").text));
      continue;
    }
    if (id !== "advisory") assert.equal(f.requests[1].tools, undefined);
    for (const warning of result(f.requests[1]).warningsShownAfterReply ?? [])
      assert.equal(turn.reply.split(warning).length, 2);
  }
});
test("hints, cancellation, repeated reads, stops and retry policy are bounded", async () => {
  const state = initialState(tram);
  const answer = { kind: "nudge", text: "Try the bench." };
  const h = fixture(control("hint"), JSON.stringify(answer));
  assert.deepEqual(await h.run(tram, state, "nudge"), await play(tram, state, "hint", {writeHint: async () => answer}));
  assert.deepEqual(h.stats(), [2, 0]);
  await assert.rejects(fixture(read(), read()).run());
  const retry = fixture(new TurnError("model_timeout"), open, "The gate opens.");
  assert.equal((await retry.run()).state.properties["gate.open"], true);
  assert.deepEqual(retry.stats(), [3, 0]);
  const refusal = fixture(new TurnError("provider_refusal"), open);
  await assert.rejects(refusal.run(), /provider_refusal/);
  assert.deepEqual(refusal.stats(), [1, 0]);
  const f = fixture(read(), open, read(), take, south, "You arrive with the kite.");
  assert.equal((await f.run()).state.won, true);
  assert.deepEqual(f.stats(), [6, 0]);
  assert.equal(f.requests.at(-1).tools, undefined);
  const four = fixture(open, take, action("look"), south, "You return with the kite.");
  assert.equal((await four.run()).state.won, true);
  assert.deepEqual(four.stats(), [5, 0]);
  const five = fixture(open, take, action("look"), action("look"), action("look"), "The kite is yours.");
  assert.equal((await five.run()).state.won, false);
  assert.equal(result(five.requests.at(-1)).stop, "limit");
  assert.equal(five.requests.at(-1).tools, undefined);
  assert.deepEqual(five.stats(), [6, 0]);
});

test("the same three calls work with another destination, object and directions", async () => {
  const a = customs();
  const opened = await fixture(lift, action("move", "west"), "At the quay.").run(a, initialState(a), "Open and go west");
  assert.equal(opened.state.location, "quay");
  const query = await fixture("The way east is open.").run(a, opened.state, "Could I fetch the ruby?");
  assert.deepEqual(query.state, opened.state);
  const east = action("move", "east");
  const trip = "Go east, get the ruby and return here.";
  const turn = await fixture(east, ruby, action("move", "west"), "You bring it back.").run(a, opened.state, trip);
  assert.equal(turn.state.location, "quay");
  assert.ok(turn.state.won);
  const partial = await fixture(east, ruby, new TurnError("model_timeout")).run(a, opened.state, trip);
  assert.equal(partial.state.location, "shed");
  assert.equal(partial.state.positions.ruby.kind, "held");
  assert.ok(!partial.state.won);
});

test("a retry, lookup and duplicate spend slots without repeating an action or extending a move", async () => {
  const pickup = action("take", "kite", {}, "pickup");
  const f = fixture(new TurnError("model_timeout"), read(), pickup, pickup, open, south);
  const turn = await f.run(starter, initialState(starter), "get the kite, open up and go south");
  assert.deepEqual(f.stats(), [6, 1]);
  assert.equal(turn.state.properties["gate.open"], true);
  assert.equal(turn.state.positions.kite.kind, "held");
  assert.equal(turn.state.won, false);
  assert.equal(result(f.requests[4]).duplicate, true);
  const { briefing, ...receipt } = result(f.requests[3]);
  assert.deepEqual(result(f.requests[4]).originalReceipt, receipt);
  const earlier = f.requests[5].contents.at(-3).parts[0].functionResponse.response;
  assert.equal(earlier.briefing, undefined);
  assert.deepEqual(earlier.originalReceipt, receipt);
  assert.deepEqual(result(f.requests[5]).remaining, { actions: 0, reads: 0 });
  assert.equal(result(f.requests[5]).stop, "limit");
  assert.equal(f.requests[5].tools, undefined);
});

test("turn-end loss reaches narration when a lookup or duplicate uses an action slot", async () => {
  const story = structuredClone(starter);
  story.world = {
    properties: { time: { initial: 0, max: 2 } },
    onTurnEnd: [{effect: {type: "increment", property: "time", amount: 1}, text: "A bell tolls."}]
  };
  story.endings.unshift({if: {"world.time": 1}, outcome: "lose", text: "Time is up."});
  const wait = action("wait"), same = action("wait", undefined, {}, "last-wait");
  for (const calls of [[read(), wait, wait, wait, wait], [wait, wait, wait, wait, read()],
                       [wait, wait, wait, same, same]]) {
    const f = fixture(...calls, "A bell tolls. Time is up.");
    const turn = await f.run(story, initialState(story), "Wait until the bell sounds");
    const final = result(f.requests.at(-1));
    assert.equal(final.stop, "loss");
    const results = f.requests.at(-1).contents.flatMap(c => c.parts.flatMap(p => p.functionResponse?.response ?? []));
    const actions = results.filter(r => r.outcome);
    assert.equal(actions.length, 4);
    assert.deepEqual(actions.at(-1).observations.slice(-2), ["A bell tolls.", "Time is up."]);
    if (final.read || final.duplicate) assert.equal(final.outcome, undefined);
    assert.equal(f.requests.at(-1).tools, undefined);
    assert.equal(turn.state.lost, true);
    assert.equal(turn.state.properties["world.time"], 1);
    assert.equal(turn.reply.split("Time is up.").length, 2);
  }
});

test("an inspection in the last tool slot never reports a second pickup", async () => {
  const wait = action("wait");
  const f = fixture(wait, wait, wait, take, read(), "You put the kite in your bag.");
  await f.run();
  const last = f.requests.at(-1);
  assert.equal(result(last).stop, "limit");
  assert.ok(result(last).read);
  assert.equal(result(last).outcome, undefined);
  assert.equal(JSON.stringify(last.contents).split("Kite added to inventory.").length, 2);
});

test("an unmatched offer in a model call cannot spend the held token", async () => {
  const prepared = await play(tram, initialState(tram), "Take the token and head east",
    operations(step("take", "token"), step("move", "east")));
  const f = fixture(action("insert-fare", "box", { description: "credit card" }), "The card does not fit.");
  const turn = await f.run(tram, prepared.state, "Pay with my credit card");
  assert.equal(result(f.requests[1]).stop, "blocked");
  assert.equal(turn.state.positions.token.kind, "held");
  assert.equal(turn.state.properties["box.paid"], false);
  assert.doesNotMatch(JSON.stringify(f.requests), /box\.paid|"effects"|moveObject|inferFromInventory/);
});

test("a choice of two fares spends only the item selected and undo restores both", async () => {
  const a = structuredClone(tram);
  a.objects.push({ id: "pass", name: "Pass", startingLocation: a.startingLocation, portable: true,
    aliases: [], examination: "A spare pass." });
  const insert = a.interactions.find(action => action.verb === "insert-fare");
  insert.parameters.item.inferFromInventory = ["token", "pass"];
  insert.blockers = [{ if: { "parameters.item": { notIn: ["token", "pass"] } }, text: "That won't fit." }];
  const run = fresh(a, "Traveler");
  const prepare = await play(a, run.state, "take both and go east",
    operations(step("take", "token"), step("take", "pass"), step("move", "east")));
  const start = advance(a, run, { text: "take both and go east" }, prepare);
  const question = await fixture(action("insert-fare", "box")).run(a, start.state, "pay");
  assert.equal(question.state.pending.length, 2);
  assert.equal(question.state.properties["box.paid"], false);
  const asked = advance(a, start, { text: "pay" }, question);
  const selected = await play(a, asked.state, "2", {});
  assert.equal(selected.state.positions.pass.kind, "offstage");
  assert.equal(selected.state.positions.token.kind, "held");
  assert.equal(selected.state.properties["box.paid"], true);
  const paid = advance(a, asked, { text: "2" }, selected);
  assert.deepEqual(rewind(a, paid, { action: "undo" }).state, start.state);
});

test("reusing a tool receipt does not tick a property or repeat a message", async () => {
  const story = structuredClone(starter);
  const gate = story.objects.find(o => o.id === "gate");
  gate.properties.ticks = { initial: 2, max: 2 };
  gate.onTurnStepEnd = [{ effect: { type: "decrement", property: "ticks" } }];
  gate.onPropertyChange = [{ if: { "gate.ticks": { becomes: 1 } }, text: "One tick left." }];
  const call = action("open", "gate", {}, "same");
  const f = fixture(call, call, "The gate opens.");
  const turn = await f.run(story, initialState(story), "Open the gate");
  assert.equal(result(f.requests[2]).duplicate, true);
  assert.equal(turn.state.properties["gate.ticks"], 1);
  assert.deepEqual(result(f.requests[1]).notices, ["One tick left."]);
  assert.deepEqual(turn.event.changed.filter(entry => entry === "One tick left."), ["One tick left."]);
});

test("a failed grab, the landing and the dragon's response reach the model in order before the next prompt", async () => {
  const ascent = await play(dragon, initialState(dragon), "take sword, climb, go up and jump",
    operations(step("take", "sword"), step("move", "climb"), step("move", "up"), step("move", "jump")));
  const game = { ...fresh(dragon, "Traveler"), state: ascent.state };
  const story = "You snatch at thin air and tumble into the coins. You have time for one relieved breath before the dragon pins you down and swallows you.";
  const f = fixture(action("take", "gold"), story);
  const order = "Grab the gold and flee";
  const miss = await f.run(dragon, game.state, order);
  const wire = result(f.requests[1]);
  assert.equal(f.requests[1].tools, undefined);
  assert.equal(wire.stop, "loss");
  assert.equal(wire.outcome, "blocked");
  assert.equal(wire.observations.length, 4);
  assert.match(wire.observations.join(" "), /cannot reach.*hit the coins.*clatter.*claw pins.*bats you.*eats you/);
  assert.match(wire.facts.changed.join(" "), /midair.*→.*dragon’s lair/);
  assert.match(wire.facts.unchanged.join(" "), /Sword/);
  assert.match(wire.guidance.join(" "), /landing.*game of cat and mouse/);
  assert.doesNotMatch(JSON.stringify(f.requests[0]), /game of cat and mouse|player.caught|dragon.awake/);
  assert.equal(miss.reply, story);
  assert.equal(miss.state.lost, true);
  const saved = enter(dragon, game, order, miss);
  assert.deepEqual(undo(dragon, saved).state, game.state);
  const failed = await fixture(action("take", "gold"), new Error("no narration")).run(dragon, game.state, order);
  assert.deepEqual(failed.state, miss.state);
  assert.equal(failed.reply, wire.observations.join(" "));
});

test("a three-action order burns three measures, even with a repeated tool receipt", {skip:!hasCatalog()}, async () => {
  const { ledge, replay } = await import("../../scripts/classic/eval-replay.mjs");
  const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");
  const { state } = await replay(cave, ledge);
  const look = action("look", undefined, {}, "repeat");
  const f = fixture(look, look, action("take", "flask"), action("move", "west"), "You look, take the flask and return to the hut.");
  const turn = await f.run(cave, state, "Look, grab the flask and go west");
  assert.equal(turn.state.location, "hut");
  assert.equal(turn.state.properties["lamp.fuel"], state.properties["lamp.fuel"] - 3);
  for (const [index, fuel] of [[1,17],[2,17],[3,16],[4,15]])
    assert.match(result(f.requests[index]).briefing.carrying, new RegExp(fuel + "/20"));
});
