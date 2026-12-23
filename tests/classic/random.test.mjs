import test from "node:test";
import assert from "node:assert/strict";
import { briefing, initialState, play, resolveProposal, scene } from "../../engine/classic/index.ts";
import { advance, fresh, restart, rewind, save, view } from "../../game-server/classic/playthrough.ts";
import { replay } from "../../scripts/classic/replay.mjs";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { action, operations } from "./engine/operations.ts";

const set = (property, value) => ({ type: "set", property, value });
const die = () => ({ rnd: [1, 6] });
const roll = action("roll", "gate");
const wait = action("wait");
const snapshot = run => JSON.parse(JSON.stringify(run));
const turn = (story, state, ...actions) => play(story, state, "Try it", operations(...actions));

function dice() {
  const story = structuredClone(starter);
  story.objects[1].properties.face = { initial: 1, min: 1, max: 6 };
  story.interactions.push({
    verb: "roll", targetId: "gate", gmActionMeaning: "Roll the dial on the gate.",
    effect: set("face", die()), onSuccess: "The dial spins.",
  });
  return story;
}

test("integer draws reach both endpoints, support the entire safe range and reproduce from a seed", () => {
  const story = dice();
  const sample = seed => {
    let s = initialState(story, [], seed);
    return Array.from({ length: 8 }, () => {
      s = resolveProposal(story, s, roll).state;
      return s.properties["gate.face"];
    });
  };
  // SplitMix64 starting at zero, reduced to a six-sided die.
  assert.deepEqual(sample(), [2, 1, 2, 5, 2, 1, 6, 3]);
  assert.deepEqual(sample(0), sample());
  assert.notDeepEqual(sample(1), sample());
  story.objects[1].properties.face = 0;
  story.interactions[1].effect.value = { rnd: [0, Number.MAX_SAFE_INTEGER] };
  assert.equal(sample()[0], 184964832153007);
  story.interactions[1].effect.value = { rnd: [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER] };
  assert.equal(sample()[0], Number.MAX_SAFE_INTEGER);
  for (const bad of [-1, 0.5, Number.MAX_SAFE_INTEGER + 1, "seed"])
    assert.throws(() => initialState(story, [], bad), /seed/);
});

test("Boolean chance uses percentages, including both guaranteed results, without granting a free lid action", () => {
  for (const [brnd, expected] of [[0, false], [35, false], [36, true], [100, true]]) {
    const story = dice();
    story.objects[1].container = {};
    story.interactions = [{ ...story.interactions[1], effect: set("open", { brnd }) }];
    const start = initialState(story);
    const available = briefing(story, start).actions.map(i => i.verb);
    if (brnd > 0) assert.ok(!available.includes("open"));
    if (brnd < 100) assert.ok(!available.includes("close"));
    const result = resolveProposal(story, start, roll);
    assert.equal(result.outcome, "succeeded");
    assert.equal(result.state.properties["gate.open"], expected);
    assert.notEqual(result.state.random, start.random);
  }
});

test("invalid random values fail at the declared effect before play", () => {
  for (const value of [
    {}, { rnd: [] }, { rnd: [1] }, { rnd: [1, 2, 3] }, { rnd: "1,6" }, { rnd: [2, 1] },
    { rnd: [0, 1] }, { rnd: [1, 7] }, { rnd: [1.5, 2] }, { rnd: [-1, 2] }, { rnd: ["1", 6] },
    { rnd: [1, Number.MAX_SAFE_INTEGER + 1] }, { rnd: [1, 2], brnd: 10 }, { rnd: [1, 2], extra: true },
    { brnd: 20 },
  ]) {
    const story = dice();
    story.interactions[1].effect.value = value;
    assert.throws(() => initialState(story), /interactions\.roll\.effect\.value/);
  }
  for (const value of [{ rnd: [1, 6] }, { brnd: -1 }, { brnd: 101 }, { brnd: 2.5 }, { brnd: "25" }]) {
    const story = dice();
    story.interactions[0].effect.value = value;
    assert.throws(() => initialState(story), /interactions\.open\.effect\.value/);
  }
  const story = dice();
  story.objects[1].onPropertyChange = [{ if: { "gate.face": { becomes: 2 } }, effect: set("open", die()) }];
  assert.throws(() => initialState(story), /onPropertyChange.*\.value/);
  delete story.objects[1].onPropertyChange;
  story.interactions[1].effect.valueFrom = "parameters.number";
  assert.throws(() => initialState(story), /valueFrom/);
});

test("previews, controls, missing inputs, rejected groups and invalid operations leave the next draw intact", async () => {
  const story = dice();
  story.interactions.push(
    { verb: "guess", gmActionMeaning: "Try a number.", parameters: { number: { type: "integer", required: true } },
      effect: set("player.ready", { brnd: 50 }), onSuccess: "Done." },
    { verb: "spend", gmActionMeaning: "Spend the last coin.", effects: [
      set("player.ready", { brnd: 50 }), { type: "decrement", property: "player.coins", amount: 1 } ],
      onSuccess: "Done." },
  );
  story.player = { properties: { ready: false, coins: 0 } };
  const start = initialState(story);
  const original = structuredClone(start);
  assert.doesNotMatch(JSON.stringify([briefing(story, start), scene(story, start)]), /random|rnd|gate\.face|player\.ready/);
  const inspected = await play(story, start, "tell me", {
    async converse(_, perform) {
      perform({ kind: "inspect", subject: "scene" });
      return "A garden gate.";
    },
  });
  assert.deepEqual(inspected.state, start);
  assert.deepEqual((await play(story, start, "help", {})).state, start);
  assert.throws(() => resolveProposal(story, start, action("guess", "gate")), { name: "InvalidProposal" });
  const clarify = resolveProposal(story, start, action("guess"));
  assert.equal(clarify.outcome, "clarify");
  const refused = resolveProposal(story, clarify.state, action("spend"));
  assert.equal(refused.outcome, "blocked");
  assert.deepEqual(refused.state, original);
  assert.equal(resolveProposal(story, refused.state, roll).state.properties["gate.face"], 2);
  assert.deepEqual(start, original);
});

test("a repeated draw succeeds in single and grouped actions, counts for endings and undoes", async () => {
  for (const grouped of [false, true]) {
    const story = dice();
    const attempt = story.interactions[1];
    attempt.effect.value = { rnd: [1, 1] };
    if (grouped) {
      attempt.effects = [attempt.effect, set("open", { brnd: 0 })];
      delete attempt.effect;
    }
    story.endings = [{ after: "roll", outcome: "win", text: "You did it." }];
    const run = fresh(story, "Tester", 0);
    const result = await turn(story, run.state, roll);
    assert.equal(result.event.outcome, "succeeded");
    assert.equal(result.state.won, true);
    assert.match(result.reply, /The dial spins.*You did it/);
    assert.deepEqual(result.state.properties, run.state.properties);
    assert.notEqual(result.state.random, run.state.random);
    const saved = advance(story, run, { text: "Roll" }, result);
    const undone = rewind(story, saved, { action: "undo" });
    assert.deepEqual(undone.state, run.state);
    assert.deepEqual((await turn(story, undone.state, roll)).state, result.state);
  }
});

test("only the selected blocker draws, then an allowed group draws in file order", () => {
  const story = dice();
  const attempt = story.interactions[1];
  attempt.blockers = [
    { if: { at: "garden" }, effect: set("gate.face", die()), text: "Too far." },
    { if: { "gate.open": false }, effect: set("gate.face", die()), text: "Still shut." },
  ];
  story.objects[1].properties.second = 0;
  attempt.effects = [set("second", die()), set("face", die())];
  delete attempt.effect;
  const start = initialState(story);
  assert.equal(briefing(story, start).actions.find(a => a.verb === "roll").available, false);
  const blocked = resolveProposal(story, start, roll);
  assert.equal(blocked.state.properties["gate.face"], 2);
  assert.equal(blocked.state.properties["gate.second"], 0);
  const open = resolveProposal(story, blocked.state, action("open", "gate"));
  const result = resolveProposal(story, open.state, roll);
  assert.equal(result.state.properties["gate.second"], 1);
  assert.equal(result.state.properties["gate.face"], 2);
});

test("draw order follows phase, location order, entry and matching Boolean reactions", () => {
  const story = dice();
  const [outside, inside] = story.locations;
  delete outside.routes[0].visibleIf;
  outside.properties = { dawn: 0, first: 0, last: 0 };
  inside.properties = { second: 0, entry: 0, noticed: false };
  outside.onTurnStart = [{ effect: set("dawn", die()) }];
  outside.onTurnStepEnd = [
    { if: { at: "garden" }, effect: set("last", die()) },
    { effect: set("first", die()) },
    { effect: set("dawn", die()) },
  ];
  inside.onTurnStepEnd = [{ effect: set("second", die()) }];
  inside.onEnter = [{ effect: set("garden.entry", die()), text: "A chime." }];
  inside.onPropertyChange = [{ if: { "garden.entry": { becomes: 5 } }, effect: set("noticed", { brnd: 50 }) }];
  outside.onTurnEnd = [{ effect: set("last", die()) }];
  const start = initialState(story);
  assert.equal(start.properties["dunes.dawn"], 2);
  const arrival = resolveProposal(story, start, action("move", "south"));
  assert.deepEqual(arrival.state.properties, {
    "gate.open": false, "gate.face": 1,
    "dunes.first": 1, "garden.second": 2, "garden.entry": 5, "garden.noticed": true,
    "dunes.last": 1, "dunes.dawn": 6,
  });
});

test("a repeated value in a timing rule stays silent but costs one draw and creates an undo point", async () => {
  for (const phase of ["onTurnStart", "onTurnStepEnd", "onTurnEnd"]) {
    const story = dice();
    story.locations[0][phase] = [{ effect: set("gate.face", { rnd: [1, 1] }), text: "Unchanged." }];
    const start = fresh(story, "Tester", 0);
    const waiting = await turn(story, start.state, wait);
    assert.doesNotMatch(waiting.reply, /Unchanged/);
    assert.deepEqual(waiting.state.properties, start.state.properties);
    assert.notEqual(waiting.state.random, start.state.random);
    const saved = advance(story, start, { text: "wait" }, waiting);
    assert.deepEqual(rewind(story, saved, { action: "undo" }).state, start.state);
  }
});

test("a random opening and the next draw survive receipt replay, restart, old bookmark restore and return to start", async () => {
  const story = dice();
  story.objects[1].properties.face.label = "marks";
  story.locations[0].onTurnStart = [{ if: { "gate.face": 1 }, effect: set("gate.face", die()), text: "Click." }];
  const first = fresh(story, "Visitor", 0);
  const opened = view(story, first);
  assert.match(opened.opening, /Click\..*2\/6 marks/s);
  const result = await turn(story, first.state, roll);
  const moved = advance(story, first, { text: "roll" }, result);
  const saved = snapshot(save(story, moved, { saveName: "Beginning" }));
  const old = structuredClone(saved);
  assert.deepEqual(view(story, saved, saved.receipts[0]), view(story, moved));
  assert.doesNotMatch(JSON.stringify(view(story, saved)), /random|origin|rnd|gate\.face/);
  assert.deepEqual(saved, old);
  const other = restart(story, saved, { playerName: "Other" }, 1);
  assert.notEqual(view(story, other).opening, opened.opening);
  const restored = rewind(story, snapshot(other), { action: "restore", saveName: "Beginning" });
  assert.equal(view(story, restored).opening, opened.opening);
  assert.deepEqual(restored.state, moved.state);
  assert.deepEqual(await turn(story, restored.state, roll), await turn(story, moved.state, roll));
  const start = rewind(story, restored, { action: "restoreStart" });
  assert.deepEqual(start.state, first.state);
  assert.deepEqual(await turn(story, start.state, roll), result);
});

test("backend games get independent seeds while offline cases and restarts replay deterministically", async t => {
  const story = dice();
  let seed = 0;
  t.mock.method(crypto, "getRandomValues", values => values.fill(seed++));
  const first = fresh(story, "One");
  const second = fresh(story, "Two");
  assert.equal((await turn(story, first.state, roll)).state.properties["gate.face"], 2);
  assert.equal((await turn(story, second.state, roll)).state.properties["gate.face"], 6);
  const entry = { steps: [{ verb: "roll", targetId: "gate" }], expect: { state: { properties: { "gate.face": 2 } } } };
  const { run } = await replay(story, { version: 1, turns: [entry, { control: "restart" }, entry] });
  assert.deepEqual(run.state, (await turn(story, first.state, roll)).state);
  assert.deepEqual(fresh(starter, "Three").state, initialState(starter));
  assert.equal("random" in initialState(starter), false);
});
