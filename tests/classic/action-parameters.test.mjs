import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { briefing, initialState, play, resolveProposal } from "../../engine/classic/index.ts";
import { action } from "./engine/operations.ts";
import { advance, fresh, rewind } from "../../backend/classic/playthrough.ts";
import { recordedMaster, requestCharacterLimit } from "../../scripts/classic/replay.mjs";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };

const call = (verb, targetId, parameters, extra = {}) =>
  ({ call: { name: "attempt_action", arguments: { verb, targetId, parameters, ...extra } } });
const done = { text: "The hands settle into position." };

function clock() {
  const story = structuredClone(starter);
  story.objects.push({
    id: "clock", name: "Clock", aliases: [], startingLocation: "dunes", examination: "Two hands.",
    properties: { hour: { initial: 9, max: 23 }, minute: { initial: 5, max: 59 } },
  });
  const examples = readFileSync("authoring/classic/FORMAT.md", "utf8").matchAll(/```json\r?\n([\s\S]+?)```/g);
  const example = Array.from(examples, m => JSON.parse(m[1])).find(i => i.verb === "set-clock" && i.parameters);
  assert.ok(example, "the guide should include a clock");
  story.interactions.push(example);
  return story;
}

function guardedChest(multiple = false) {
  const story = structuredClone(shed);
  const tickets = multiple ? ["gold", "silver"] : ["gold"];
  for (const id of ["gold", "silver"]) story.objects.push({
    id, name: id, aliases: [], startingLocation: "shed", portable: true, examination: "A ticket.",
  });
  if (multiple) {
    delete story.objects[0].container;
    story.objects.splice(1, 1);
    delete story.endings;
  }
  story.interactions = [{
    verb: "admit", targetId: "chest", gmActionMeaning: "Offer a ticket and password.",
    parameters: {
      item: { type: "object", required: true, gmInputGuidance: "Which ticket?", inferFromInventory: tickets },
      password: { type: "string", source: "player", required: true, gmInputGuidance: "Copy their password.", missing: "Say the password." },
      unlock: { type: "boolean", default: true },
    },
    blockers: [
      { if: { "parameters.item": { notIn: tickets } }, text: "The ticket doesn't fit." },
      { if: [{ "chest.open": false }, { "parameters.password": { notIn: ["marigold"] } }], text: "The slot snaps shut." },
    ],
    effects: [
      { type: "set", property: "open", valueFrom: "parameters.unlock" },
      { type: "moveObject", objectId: "parameters.item", to: { system: "offstage" } },
    ],
    onSuccess: "The ticket vanishes.",
  }];
  return story;
}

for (const provider of ["gemini", "openai"]) {
  test(provider + " receives the clock guidance only in the schema and commits only corrected values", async () => {
    const story = clock();
    const start = fresh(story, "Traveler");
    const report = {};
    const text = "Take the kite and set the clock to 3:15 pm";
    const turn = await play(story, start.state, text, recordedMaster([
      call("take", "kite"), call("set-clock", "clock", { hour: 15, minute: 60 }),
      call("set-clock", "clock", { hour: 15, minute: 15 }), done,
    ], { provider, report }));
    assert.equal(report.requests.length, 4);
    assert.ok(report.sizes.every(size => size <= requestCharacterLimit));
    const request = report.requests[0];
    const tools = request.tools[0].functionDeclarations ?? request.tools;
    const schema = tools.find(t => t.name === "attempt_action").parameters.properties.parameters;
    assert.equal(schema.properties.hour.description, "Hour in 24-hour time. Required.");
    if (provider === "openai") {
      const excerpts = readFileSync("authoring/classic/FORMAT.md", "utf8").matchAll(/```json\r?\n([\s\S]+?)```/g);
      const field = Array.from(excerpts, m => JSON.parse(m[1])).find(part => part.hour?.description);
      assert.partialDeepStrictEqual(schema.properties, field);
    }
    assert.equal(schema.properties.hour.maximum, 23);
    assert.equal(schema.properties.minute.minimum, 0);
    const context = JSON.stringify(request.input ?? request.contents).replaceAll('\\"', '"');
    assert.match(context, /"parameterNames":\["hour","minute"\]/);
    assert.doesNotMatch(context, /24-hour/);
    assert.equal(turn.state.properties["clock.hour"], 15);
    assert.equal(turn.state.properties["clock.minute"], 15);
    assert.equal(turn.state.positions.kite.kind, "held");
    assert.ok(!Object.hasOwn(turn.state, "parameters"));
    const saved = advance(story, start, { text }, turn);
    assert.deepEqual(rewind(story, saved, { action: "undo" }).state, start.state);
    const next = resolveProposal(story, turn.state, action("set-clock", "clock", { parameters: { hour: 0 } }));
    assert.equal(next.state.properties["clock.hour"], 0);
    assert.equal(next.state.properties["clock.minute"], 0);
  });

  test(provider + " can send a ticket and a literal password together without receiving the solution", async () => {
    const story = guardedChest();
    const held = resolveProposal(story, initialState(story), action("take", "gold")).state;
    const report = {};
    const bad = await play(story, held, "Use gold and say tulip", recordedMaster([
      call("admit", "chest", { password: "tulip", item: "gold" }), { text: "The slot stays shut." },
    ], { provider, report }));
    assert.doesNotMatch(JSON.stringify(report.requests), /marigold|Say the password|inferFromInventory|moveObject/);
    assert.equal(bad.state.positions.gold.kind, "held");
    assert.equal(bad.state.properties["chest.open"], false);
    const won = await play(story, held, "Use gold and say marigold", recordedMaster([
      call("admit", "chest", { password: "marigold" }, { item: "gold" }),
      call("admit", "chest", { password: "marigold", item: "gold" }), { text: "It opens." },
    ], { provider, report }));
    const [before, retry, after] = report.requests;
    const schema = request => (request.tools[0].functionDeclarations ?? request.tools)
      .find(tool => tool.name === "attempt_action").parameters.properties;
    assert.ok(!Object.hasOwn(schema(before), "item"));
    assert.match(before.instructions ?? before.systemInstruction.parts[0].text, /parameters\.item/);
    const item = schema(before).parameters.properties.item;
    assert.equal(item.type.toLowerCase(), "string");
    assert.match(item.description, /Which ticket/);
    assert.deepEqual(item.enum.toSorted(), ["chest", "gold", "silver"]);
    assert.deepEqual(schema(after).parameters.properties.item.enum.toSorted(), ["chest", "ruby", "silver"]);
    const correction = retry.input ? JSON.parse(retry.input.at(-1).output)
      : retry.contents.at(-1).parts[0].functionResponse.response;
    assert.equal(correction.actionPerformed, false);
    assert.match(correction.reason, /parameters\.item/);
    assert.doesNotMatch(correction.reason, /gold|silver|marigold|ruby/);
    assert.deepEqual(report.actions, ["admit"]);
    assert.equal(won.state.positions.gold.kind, "offstage");
    assert.equal(won.state.properties["chest.open"], true);
  });
}

test("an authored lock excludes generated verbs and never saves literal guesses as choices", () => {
  const chest = guardedChest();
  assert.ok(!briefing(chest, initialState(chest)).actions.some(x => x.verb === "open" || x.verb === "close"));
  const a = guardedChest(true);
  let s = initialState(a);
  for (const id of ["gold", "silver"]) s = resolveProposal(a, s, action("take", id)).state;
  const visible = briefing(a, s).actions;
  assert.ok(!visible.some(x => x.verb === "open" || x.verb === "close"));
  assert.equal(visible.find(x => x.verb === "admit").available, true);
  const proposal = action("admit", "chest", { parameters: { password: "marigold" } });
  const ambiguous = resolveProposal(a, s, proposal, "say marigold");
  assert.equal(ambiguous.outcome, "clarify");
  assert.deepEqual(ambiguous.state.pending, []);
  assert.throws(() => resolveProposal(a, s, { kind: "clarify", options: [proposal, action("look")] }), { name: "InvalidProposal" });
  const fabricated = resolveProposal(a, s, { ...proposal, parameters: { ...proposal.parameters, item: "gold" } }, "guess");
  assert.equal(fabricated.outcome, "clarify");
  assert.deepEqual(fabricated.state, s);
});

test("a force input selects a refusal or result and never becomes a property", () => {
  const a = structuredClone(starter);
  const gate = a.interactions[0];
  gate.parameters = { force: { type: "string", enum: ["gentle", "normal", "hard"], default: "normal" } };
  gate.blockers.push({ if: { "parameters.force": "gentle" }, text: "It barely moves." });
  gate.onSuccess = [{ if: { "parameters.force": { in: ["hard"] } }, text: "A loud bang." }, { text: "A click." }];
  const s = initialState(a);
  const attempt = force => resolveProposal(a, s, action("open", "gate", force ? { parameters: { force } } : {}));
  assert.equal(attempt("gentle").state.properties["gate.open"], false);
  assert.match(attempt("hard").reply, /bang/);
  assert.match(attempt().reply, /click/);
  assert.throws(() => attempt("violent"), { name: "InvalidProposal" });
});

test("reject incompatible bounds, missing declarations and action-local values outside their scope", () => {
  for (const [mutate, error] of [
    [(a, verb) => verb.parameters.hour.max = 24, /valueFrom/],
    [(a, verb) => verb.effects[0].value = 1, /valueFrom/],
    [(a, verb) => verb.effects[0].valueFrom = "parameters.second", /valueFrom/],
    [(a, verb) => verb.parameters.hour.type = "boolean", /parameters.hour/],
    [(a, verb) => verb.parameters.minute.default = 60, /parameters.minute/],
    [(a, verb) => verb.parameters.hour.description = "wrong key", /description/],
    [(a, verb) => verb.parameters.hour.enum = [1], /enum/],
    [(a, verb) => verb.parameters.minute.default = false, /default/],
    [a => a.endings[0].if = { "parameters.hour": 3 }, /parameters.hour/],
    [a => a.locations[0].routes[0].visibleIf = { "parameters.hour": 3 }, /parameters.hour/],
  ]) {
    const a = clock();
    mutate(a, a.interactions.at(-1));
    assert.throws(() => initialState(a), error);
  }
});

test("options own their input values, recheck bounds and ignore key order for duplicates", async () => {
  const story = clock();
  const option = hour => action("set-clock", "clock", { parameters: { hour, minute: 0 } });
  const options = [option(1), option(2)];
  const start = initialState(story);
  const choice = resolveProposal(story, start, { kind: "clarify", options }).state;
  options[0].parameters.hour = 77;
  briefing(story, choice).pending[0].parameters.hour = 78;
  assert.equal((await play(story, choice, "1", {})).state.properties["clock.hour"], 1);
  choice.pending[0].parameters.hour = 79;
  await assert.rejects(play(story, choice, "1", {}), { name: "InvalidProposal" });
  assert.throws(() => resolveProposal(story, start, { kind: "clarify", options: [
    option(1), action("set-clock", "clock", { parameters: { minute: 0, hour: 1 } }),
  ] }), { name: "InvalidProposal" });
});

test("no-op assignments have identical timing alone and in a group", () => {
  for (const grouped of [true, false]) {
    const a = structuredClone(starter);
    const gate = a.objects[1];
    gate.properties.time = 3;
    gate.onTurnStepEnd = [{ effect: { type: "decrement", property: "time" } }];
    const verb = a.interactions[0];
    verb.parameters = { open: { type: "boolean", required: true } };
    verb.effect = { type: "set", property: "open", valueFrom: "parameters.open" };
    if (grouped) {
      verb.effects = [verb.effect];
      delete verb.effect;
    }
    const s = initialState(a);
    const noChange = resolveProposal(a, s, action("open", "gate", { parameters: { open: false } }));
    assert.equal(noChange.state.properties["gate.time"], 2);
    const changed = resolveProposal(a, s, action("open", "gate", { parameters: { open: true } }));
    assert.equal(changed.state.properties["gate.time"], 2);
  }
});

test("a known obstacle takes precedence over a request for missing input", () => {
  const a = clock();
  a.interactions.at(-1).blockers = [{ if: { "gate.open": false }, text: "The cover is bolted." }];
  const result = resolveProposal(a, initialState(a), action("set-clock", "clock"));
  assert.equal(result.outcome, "blocked");
  assert.match(result.reply, /bolted/);
});

for (const provider of ["openai", "gemini"]) {
  test(provider + " hides remote parameter names and treats valid and invalid guesses identically", async () => {
    const a = clock();
    a.objects.at(-1).startingLocation = "garden";
    a.interactions.at(-1).blockers = [{ if: { notReachable: "clock" }, text: "No clock here." }];
    const s = initialState(a);
    for (const parameters of [{ hour: 18 }, { hour: 25 }, { nonexistent: 8 }]) {
      const report = {};
      const turn = await play(a, s, "Set it", recordedMaster([
        call("set-clock", undefined, parameters), { text: "There is no clock." },
      ], { provider, report }));
      assert.doesNotMatch(JSON.stringify(report.requests[0].tools), /24-hour|hour|minute/);
      assert.doesNotMatch(JSON.stringify(report.requests[0].input ?? report.requests[0].contents), /parameterNames/);
      assert.match(JSON.stringify(report.requests[1]), /invalid_arguments/);
      assert.deepEqual(turn.state, s);
    }
  });
}

for (const provider of ["openai", "gemini"]) {
  test(provider + " labels shared fields per verb but enforces the narrower range on each call", async () => {
    const a = clock();
    const second = structuredClone(a.interactions.at(-1));
    second.verb = "set-alarm";
    second.parameters.hour.max = 12;
    second.parameters.hour.gmInputGuidance = "Alarm hour in the morning.";
    a.interactions.push(second);
    const report = {};
    const turn = await play(a, initialState(a), "Set the alarm for ten", recordedMaster([
      call("set-alarm", "clock", { hour: 15 }), call("set-alarm", "clock", { hour: 10 }), done,
    ], { provider, report }));
    const tools = report.requests[0].tools;
    const parameters = (tools[0].functionDeclarations ?? tools).find(t => t.name === "attempt_action").parameters;
    const hour = parameters.properties.parameters.properties.hour;
    assert.equal(hour.maximum, 23);
    assert.match(hour.description, /set-clock: Hour in 24-hour time/);
    assert.match(hour.description, /set-alarm: Alarm hour in the morning/);
    assert.match(JSON.stringify(report.requests[1]), /invalid_arguments/);
    assert.equal(turn.state.properties["clock.hour"], 10);
  });
}
