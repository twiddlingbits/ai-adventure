import assert from "node:assert/strict";
import test from "node:test";
import { briefing, initialState, play, resolveProposal } from "../../engine/classic/index.ts";
import { callableBriefing } from "../../game-server/classic/ai/briefing.ts";
import { recordedMaster, replay } from "../../scripts/classic/replay.mjs";
import { references } from "../../scripts/classic/references.mjs";
import { action, operations } from "./engine/operations.ts";

function echoes() {
  return {
    id: "echoes", title: "Echoes", contentVersion: 1, formatVersion: 27, mode: "Classic",
    premise: "Find your way out.", gmVoice: "Keep it brief.", startingLocation: "well",
    locations: [
      { id: "well", name: "Well", description: "A deep shaft.", dark: "The shaft is dark.", routes: [] },
      { id: "lawn", name: "Lawn", description: "Bright grass.", routes: [], properties: { quiet: false } },
    ],
    objects: [
      { id: "bell", name: "Bell", aliases: [], startingLocation: "lawn", portable: true, examination: "A brass bell." },
    ],
    player: {
      properties: { steps: { initial: 0, max: 30 }, turns: { initial: 0, max: 30 }, marked: false, mistakes: 0 },
      onTurnStepEnd: [{ effect: { type: "increment", property: "steps", amount: 1 } }],
      onTurnEnd: [{ effect: { type: "increment", property: "turns", amount: 1 } }],
    },
    objectives: [{ id: "return", text: "Leave the well.", gmSolution: ["Private solution."] }],
    interactions: [
      {
        verb: "chant", gmActionMeaning: "Speak a spell.",
        parameters: { word: { type: "string", source: "player", required: true, missing: "Which word?",
          gmInputGuidance: "The word spoken." } },
        blockers: [
          { if: { notAt: "well" }, text: "Your voice fades." },
          { if: { "parameters.word": { "!=": "thistledown" } }, text: "The spell fails.", failureEvent: "A dull thud.",
            effect: { type: "set", property: "player.mistakes", value: 1 } },
        ],
        effects: [{ type: "set", property: "player.marked", value: true }, { type: "movePlayer", to: "lawn" }],
        onSuccess: "A gust lifts you out.",
      },
      { verb: "ring", targetId: "bell", gmActionMeaning: "Sound the brass bell.",
        blockers: [{ if: { notReachable: "bell" }, text: "No bell within reach." }],
        effect: { type: "movePlayer", to: "well" }, onSuccess: "You tumble back down." },
      { verb: "listen", gmActionMeaning: "Listen for an echo.",
        effect: { type: "discover", text: "Three echoes return.", verbatim: true } },
      { verb: "leave", gmActionMeaning: "Leave for home.",
        blockers: [{ if: { notKnown: "action:listen" }, text: "You hesitate." }] },
    ],
    endings: [{ after: "leave", outcome: "win", text: "Home awaits." }],
  };
}

const chant = word => ({ verb: "chant", parameters: { word } });
const spell = chant("thistledown");
const call = args => ({ call: { name: "attempt_action", arguments: args } });
const file = (...turns) => ({ version: 1, turns });
const step = (verb, targetId) => ({ steps: [{ verb, targetId }] });

test("a spell without an object checks the player's word, charges real attempts and stops a blocked order", async () => {
  const story = echoes();
  const start = initialState(story);
  const proposed = action("chant", undefined, { parameters: spell.parameters });
  for (const [request, text] of [[action("chant"), "chant"], [proposed, "say something"], [proposed, "thistledowns"]]) {
    const result = resolveProposal(story, start, request, text);
    assert.equal(result.outcome, "clarify");
    assert.equal(result.reply, "Which word?");
    assert.deepEqual(result.state, start);
  }
  const { run } = await replay(story, file({
    text: "say thistle then listen", steps: [chant("thistle"), { verb: "listen" }],
    expect: { outcome: "blocked", stop: "blocked", actions: ["chant"], visible: ["A dull thud.", "The spell fails."],
      state: { location: "well", clues: [], attempts: { id: "chant", count: 1 },
        properties: { "player.steps": 1, "player.turns": 1, "player.marked": false, "player.mistakes": 1 } } },
  }));
  assert.equal(run.history.at(-1).event.interaction, "chant");
});

test("a compound order can travel out of darkness and use a new target, then undo as one command", async () => {
  const story = echoes();
  const start = initialState(story);
  const { run } = await replay(story, file(
    { text: "say thistledown and take the bell", steps: [spell, { verb: "take", targetId: "bell" }],
      expect: { state: { location: "lawn", positions: { bell: { kind: "held" } },
        properties: { "player.steps": 2, "player.turns": 1, "player.marked": true } } } },
    { steps: [{ verb: "drop", targetId: "bell", dropMethod: "drop", destination: "here" }, { verb: "listen" }],
      expect: { state: { focus: null, clues: ["action:listen"], positions: { bell: { kind: "floor" } },
        properties: { "player.steps": 4, "player.turns": 2 } } } },
    { control: "undo", expect: { state: { clues: [], focus: "bell", positions: { bell: { kind: "held" } } } } },
    { control: "undo" },
  ));
  assert.deepEqual(run.state, start);
});

test("discoveries remain private until earned, use bare verb references and count towards endings", async () => {
  const story = echoes();
  const start = initialState(story);
  assert.doesNotMatch(JSON.stringify(briefing(story, start)), /Three echoes|thistledown|Private solution|player\.marked/);
  assert.deepEqual(references(story, "listen").matches[0].references, ["interactions[3].blockers[0].if.notKnown"]);
  assert.deepEqual(references(story, "leave").matches[0].references, ["endings[0].after"]);
  const { run } = await replay(story, file(
    { ...step("leave"), expect: { stop: "blocked", state: { won: false } } },
    step("listen"), step("listen"), { text: "journal", expect: { visible: ["Three echoes return."] } },
    { steps: [{ verb: "leave" }, { verb: "wait" }], expect: { stop: "finished", visible: ["Home awaits."],
      state: { won: true, clues: ["action:listen"], properties: { "player.steps": 4, "player.turns": 3 } } } },
  ));
  assert.equal(run.state.focus, null);
  story.endings[0].after = "listen";
  assert.equal(resolveProposal(story, start, action("listen")).state.won, true);
});

test("a targetless action can use qualified properties, repeat and count without inventing a focus", () => {
  const story = echoes();
  story.interactions.push(
    { verb: "hush", gmActionMeaning: "Hush.", effect: { type: "set", property: "lawn.quiet", value: true },
      onSuccess: "All is still." },
    { verb: "hum", gmActionMeaning: "Hum.", effect: { type: "increment", property: "player.mistakes" },
      onSuccess: "A low sound." },
  );
  const first = resolveProposal(story, initialState(story), action("hush"));
  const again = resolveProposal(story, first.state, action("hush"));
  assert.equal(again.outcome, "observed");
  assert.equal(again.state.properties["lawn.quiet"], true);
  const repeated = resolveProposal(story, again.state, action("hum", undefined, { parameters: { count: 2 } }));
  assert.equal(repeated.state.properties["player.mistakes"], 2);
  assert.equal(repeated.state.properties["player.steps"], 3);
  assert.equal(repeated.state.focus, null);
});

test("a supplied target cannot be ignored and a physical move still requires its target", async () => {
  const story = echoes();
  story.startingLocation = "lawn";
  const start = initialState(story);
  const spoof = action("listen", "bell");
  for (const request of [spoof, { kind: "clarify", options: [spoof, action("wait")] }])
    assert.throws(() => resolveProposal(story, start, request), { name: "InvalidProposal" });
  await assert.rejects(replay(story, file(step("listen", "bell"))), /Mechanics step 1/);
  const omitted = resolveProposal(story, start, action("ring"));
  assert.equal(omitted.outcome, "clarify");
  assert.deepEqual(omitted.state, start);
  const returned = resolveProposal(story, start, action("ring", "bell")).state;
  assert.equal(returned.location, "well");
  const remote = callableBriefing(briefing(story, returned)).storyActions.find(i => i.verb === "ring");
  assert.match(remote.meaning, /No target here/);
  assert.equal(remote.targetless, undefined);
});

test("a targetless transfer still checks the supplied object against the current scene and inventory", async () => {
  const story = echoes();
  story.interactions.push({
    verb: "sacrifice", gmActionMeaning: "Offer an item.",
    parameters: { item: { type: "object", required: true } },
    effect: { type: "moveObject", objectId: "parameters.item", to: { system: "offstage" } }, onSuccess: "The offering vanishes.",
  });
  const offer = { verb: "sacrifice", parameters: { item: "bell" } };
  await assert.rejects(replay(story, file({ steps: [offer] })), /Mechanics step 1/);
  const report = {};
  await assert.rejects(play(story, initialState(story), "Offer something.", recordedMaster([call(offer)], { report })),
    { name: "InvalidProposal" });
  assert.equal(report.diagnostics[0].reason, "not_offered");
  assert.doesNotMatch(JSON.stringify(report.requests[0]), /"enum":\[\]|brass bell/);
  story.startingLocation = "lawn";
  await replay(story, file(
    { steps: [offer], expect: { stop: "blocked", state: { positions: { bell: { kind: "initial" } } } } },
    { steps: [{ verb: "take", targetId: "bell" }, offer],
      expect: { state: { positions: { bell: { kind: "offstage" } }, properties: { "player.steps": 3 } } } },
  ));
});

test("an authored quit is an ordinary attempt in the dark even without any objects", async () => {
  const story = echoes();
  story.objects = [];
  story.interactions = [{ verb: "quit", gmActionMeaning: "Resign from the contest.",
    effect: { type: "set", property: "player.marked", value: true }, onSuccess: "You resign." }];
  delete story.endings;
  const result = await play(story, initialState(story), "quit", operations(action("quit")));
  assert.equal(result.event.interaction, "quit");
  assert.equal(result.state.properties["player.steps"], 1);
  assert.equal(result.state.properties["player.marked"], true);
});

test("a targetless verb must be unique, distinct from controls and use qualified writes", () => {
  for (const [patch, pattern] of [
    [{ verb: "listen" }, /duplicate verb/], [{ verb: "ring" }, /with and without a target/],
    [{ targetId: null }, /targetId: invalid ID/], [{ targetId: "missing" }, /targetId: unknown object/],
    [{ effect: { type: "set", property: "marked", value: true } }, /targetId: required object ID/],
    [{ effect: { type: "increment", property: "mistakes" } }, /property reference/],
    ...["help", "score", "save", "undo", "hint", "inventory", "journal", "restart", "wait"].map(verb => [{ verb }, /reserved verb/]),
  ]) {
    const story = echoes();
    story.interactions.push({ verb: "call", gmActionMeaning: "Call.", effect: { type: "discover", text: "A voice." },
      ...(patch.effect && { onSuccess: "A voice." }), ...patch });
    assert.throws(() => initialState(story), pattern);
  }
  const box = echoes();
  box.objects[0].container = { access: "always" };
  box.interactions.push({ verb: "put", gmActionMeaning: "Put.", effect: { type: "discover", text: "A sound." } });
  assert.throws(() => initialState(box), /with and without a target/);
});

for (const provider of ["gemini", "openai"]) {
  test(provider + " keeps the word private and offers a targetless spell alongside a remote action", async () => {
    const story = echoes();
    const report = {};
    const result = await play(story, initialState(story), "Chant thistle.", recordedMaster([
      call(chant("thistle")), { text: "A dull thud. The spell fails." },
    ], { provider, report }));
    const first = report.requests[0];
    const opening = JSON.parse(first.input?.[0].content ?? first.contents[0].parts[0].text).briefing;
    const entry = opening.storyActions.find(i => i.verb === "chant");
    assert.deepEqual(entry, { verb: "chant", meaning: "Speak a spell.", targetless: true,
      parameterNames: ["word"], preconditionsMet: true });
    assert.equal(opening.dark, true);
    const tools = first.tools[0].functionDeclarations ?? first.tools;
    const fields = tools.find(t => t.name === "attempt_action").parameters.properties;
    assert.equal(fields.targetId, undefined);
    assert.ok(fields.verb.enum.includes("chant"));
    assert.match(fields.parameters.properties.word.description, /Copy from player verbatim/);
    assert.doesNotMatch(JSON.stringify(first), /thistledown|Which word|dull thud|brass bell|player\.mistakes|Private solution/);
    assert.equal(result.state.properties["player.steps"], 1);
    assert.equal(report.stop, "blocked");
  });

  test(provider + " rejects a visible target on a targetless call before any action or timing", async () => {
    const story = echoes();
    story.startingLocation = "lawn";
    const report = {};
    const result = await play(story, initialState(story), "Listen.", recordedMaster([
      call({ verb: "listen", targetId: "bell" }), call({ verb: "listen" }), { text: "Three echoes return." },
    ], { provider, report }));
    assert.deepEqual(report.diagnostics.map(d => d.reason), ["unexpected_target"]);
    assert.deepEqual(report.actions, ["listen"]);
    assert.equal(result.state.properties["player.steps"], 1);
  });
}
