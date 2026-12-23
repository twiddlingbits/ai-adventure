import assert from "node:assert/strict";
import test from "node:test";
import shed from "../../examples/classic/the-customs-shed/adventure.json" with { type: "json" };
import { callable } from "../../game-server/classic/ai/callable.ts";
import { testAdventure as tram } from "../../game-server/classic/tram.ts";
import { initialState, play } from "../../engine/classic/index.ts";

const model = "gpt-6.1-terra";
const order = "Open the chest and take what's inside.";
const completed = (...output) => Response.json({ status: "completed", output });
const call = (call_id, args) => ({
  type: "function_call",
  call_id,
  name: "attempt_action",
  arguments: typeof args === "string" ? args : JSON.stringify(args),
});
const message = (...content) => ({ type: "message", role: "assistant", content });
const text = (line) => message({ type: "output_text", text: line });
const open = call("c1", { verb: "open", targetId: "chest" });
const take = call("c2", { verb: "take", targetId: "ruby" });
const malformed = call("c2", '{"verb":"take","targetId":"ruby"');

function fixture(...responses) {
  const requests = [];
  let reserved = 0;
  let fallbacks = 0;
  const gm = callable({
    model,
    history: [],
    reserve: async () => { reserved++; },
    onFallback: () => fallbacks++,
    direct: async (body, signal) => {
      assert.ok(signal instanceof AbortSignal);
      requests.push(JSON.parse(body));
      assert.ok(responses.length, "unexpected provider request");
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return completed(response);
    },
  });
  return { gm, requests, counts: () => [reserved, fallbacks] };
}

function targets(request) {
  const tool = request.tools.find(({ name }) => name === "attempt_action");
  assert.equal(tool.type, "function");
  const targetId = tool.parameters.properties.targetId;
  return targetId.enum ?? targetId.anyOf?.find((option) => option.enum)?.enum;
}

function toolResult(request, callId) {
  const result = request.input.find((item) =>
    item.type === "function_call_output" && item.call_id === callId,
  );
  assert.ok(result, `missing output for ${callId}`);
  return JSON.parse(result.output);
}

test("Responses tools keep a sealed jewel private and refresh targets after opening", async () => {
  const final = "You lift the lid and take the ruby.";
  const { gm, requests, counts } = fixture(open, take, text(final));
  const turn = await play(shed, initialState(shed), order, gm);
  assert.equal(turn.reply, final);
  assert.equal(turn.state.properties["chest.open"], true);
  assert.equal(turn.state.positions.ruby.kind, "held");
  assert.deepEqual(counts(), [3, 0]);
  assert.equal(requests.length, 3);

  for (const request of requests) {
    assert.equal(request.model, model);
    assert.equal(request.store, false);
    assert.equal(request.parallel_tool_calls, false);
  }
  assert.ok(targets(requests[0]).includes("chest"));
  assert.ok(!targets(requests[0]).includes("ruby"));
  assert.doesNotMatch(JSON.stringify(requests[0]), /ruby|facets/i);
  assert.ok(targets(requests[1]).includes("ruby"));
  assert.equal(toolResult(requests[1], "c1").outcome, "succeeded");
  assert.match(toolResult(requests[1], "c1").briefing.currentLocationFacts, /ruby/i);
  assert.equal(toolResult(requests[2], "c2").briefing.carrying, "Ruby");
});

test("invalid Responses arguments and refusal fail closed before any ruling", async () => {
  const refusal = message({ type: "refusal", refusal: "provider refusal details" });
  for (const [response, category] of [[malformed, "invalid_reply"], [refusal, "provider_refusal"]]) {
    const start = initialState(shed);
    const { gm, counts } = fixture(response);
    await assert.rejects(play(shed, start, order, gm), { category, message: category });
    assert.deepEqual(start, initialState(shed));
    assert.deepEqual(counts(), [1, 0]);
  }
});

test("a failed Responses follow-up preserves the confirmed opening only", async () => {
  for (const failure of [malformed, new DOMException("synthetic timeout", "TimeoutError")]) {
    const start = initialState(shed);
    const { gm, requests, counts } = fixture(open, failure);
    const turn = await play(shed, start, order, gm);
    assert.equal(turn.state.properties["chest.open"], true);
    assert.deepEqual(turn.state.positions.ruby, { kind: "inside", container: "chest" });
    assert.match(turn.reply, /lid swings open/i);
    assert.doesNotMatch(turn.reply, /take the ruby|added to inventory/i);
    assert.equal(start.properties["chest.open"], false);
    assert.equal(toolResult(requests[1], "c1").outcome, "succeeded");
    assert.deepEqual(counts(), [2, 1]);
  }
});

test("a numbered choice uses one Responses JSON narration request without tools", async () => {
  const state = initialState(tram);
  state.pending = [
    { kind: "action", verb: "move", target: "east" },
    { kind: "action", verb: "take", target: "token" },
  ];
  const line = "You step into the wind on the platform.";
  const { gm, requests, counts } = fixture(text(JSON.stringify({ outcome: "succeeded", line })));
  const turn = await play(tram, state, "1", gm);
  assert.equal(turn.state.location, "platform");
  assert.equal(turn.reply, line);
  assert.deepEqual(counts(), [1, 0]);
  const [request] = requests;
  assert.equal(request.model, model);
  assert.equal(request.store, false);
  assert.ok(!request.tools?.length);
  assert.match(request.text.format.type, /^json_(object|schema)$/);
  assert.match(JSON.stringify(request.input), /Platform/);
  assert.match(JSON.stringify(request.input), /JSON/);
});

test("an explicit OpenAI selection cannot fall through to Vertex or accept another model", async () => {
  const { localModel } = await import("../../game-server/providers/local-model.mjs");
  for (const choice of ["", "other", "constructor"]) {
    assert.throws(() => localModel({}, choice), /Unsupported/);
  }
  assert.throws(() => localModel({}, model), /credential/);
});

test("Responses requests use a fixed host, reject redirects and share a metered allowance", async t => {
  const { localModel } = await import("../../game-server/providers/local-model.mjs");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(join(tmpdir(), "test-responses-"));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const request = t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(init.redirect, "error");
    assert.equal(init.headers.Authorization, "Bearer test");
    return Response.json({ model, service_tier: "default", usage: {
      input_tokens: 1000, input_tokens_details: { cached_tokens: 600, cache_write_tokens: 100 },
      output_tokens: 10,
    } });
  });
  const env = { OPENAI_API_KEY: "test" };
  const body = JSON.stringify({ model, store: false, service_tier: "default", max_output_tokens: 128 });
  const meter = localModel(env, model, dir);
  let expectedTotal;
  try {
    assert.equal(meter.limit, 7);
    await assert.rejects(meter.transport()(body.replace(model, "another")), /invalid_reply/);
    await meter.transport()(body);
    assert.equal(meter.total(), 505 / 1e6);
    request.mock.mockImplementation(async () => { throw new Error("network"); });
    await assert.rejects(meter.transport()(body), /network/);
    expectedTotal = meter.total();
  } finally {
    meter.close();
  }
  const maximum = localModel(env, model, dir, 100);
  try {
    assert.equal(maximum.limit, 100);
    assert.equal(maximum.total(), expectedTotal);
  } finally {
    maximum.close();
  }
  for (const limit of [-1, 0, NaN, Infinity, 100.01]) {
    assert.throws(() => localModel(env, model, dir, limit), /meter limit/);
  }
  const capped = localModel(env, model, dir, 0.000505);
  try {
    const prior = capped.total();
    assert.ok(prior > capped.limit);
    await assert.rejects(capped.transport()(body), /gateway/);
    assert.equal(capped.total(), prior);
    assert.equal(request.mock.callCount(), 2);
  } finally {
    capped.close();
  }
  const restarted = localModel(env, "gpt-6-luna", dir, 9.9);
  try {
    assert.ok(restarted.total() > 505 / 1e6);
    assert.equal(request.mock.callCount(), 2);
  } finally {
    restarted.close();
  }
});

test("a Game Master name is optional, bounded and stays out of the tool vocabulary", async () => {
  const book = structuredClone(shed);
  for (const name of [null, {}, "", " Kit", "Kit\nWest", "a".repeat(65)]) {
    book.gameMasterName = name;
    assert.throws(() => initialState(book), /gameMasterName/);
  }
  for (const name of ["Kit", "M. L'Écuyer", undefined]) {
    if (name) book.gameMasterName = name;
    else delete book.gameMasterName;
    const { gm, requests } = fixture(text("Hello there."));
    const start = initialState(book);
    const turn = await play(book, start, "Who are you?", gm);
    assert.deepEqual(turn.state, start);
    const request = requests[0];
    const { briefing } = JSON.parse(request.input[0].content);
    assert.equal(briefing.gameMasterName, name);
    assert.equal(briefing.voice, book.gmVoice);
    assert.equal(Object.hasOwn(briefing, "gameMasterName"), !!name);
    if (name) assert.ok(!JSON.stringify(request.tools).includes(name));
    assert.doesNotMatch(JSON.stringify(briefing), /ruby|facets/i);
  }
});

test("local live play selects Terra by default and Vertex only by explicit ID", async t => {
  const { localModel } = await import("../../game-server/providers/local-model.mjs");
  const { mkdtemp, rm } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const dir = await mkdtemp(join(tmpdir(), "test-provider-"));
  t.after(() => rm(dir, { force: true, recursive: true }));
  const env = { OPENAI_API_KEY: "fake" };
  const selected = localModel(env, undefined, dir);
  try {
    assert.equal(selected.model, "gpt-6.1-terra");
    assert.throws(() => localModel(env, "gemini-3.8-flash", dir), /Vertex settings/);
    assert.throws(() => localModel({ OPENAI_MODEL: "gemini-3.8-flash" }, undefined, dir), /Unsupported/);
    assert.throws(() => localModel({}, undefined, dir), /credential/);
  } finally {
    selected.close();
  }
});

test("a short follow-up carries the latest exchange even when older history is too long", async () => {
  const last = { input: "May I leave?", reply: "The quay is just outside." };
  let prompt;
  const gm = callable({
    model,
    history: [{ input: "A tall tale", reply: "Once ".repeat(2000) }, last],
    reserve: async () => {},
    direct: async body => {
      prompt = JSON.parse(JSON.parse(body).input[0].content);
      return completed(text("West."));
    },
  });
  const state = initialState(shed);
  const turn = await play(shed, state, "Which way?", gm);
  assert.deepEqual(prompt.recent, [last]);
  assert.equal(prompt.text, "Which way?");
  assert.deepEqual(turn.state, state);
  assert.equal(turn.reply, "West.");
});

test("follow-up evals flag a generic reply even when no game state changes", async () => {
  const { cases } = await import("./cases/tool.mjs");
  const samples = (await cases()).filter(sample => sample.id.startsWith("followup-") && sample.coversTopic);
  assert.equal(samples.length, 3);
  for (const sample of samples) {
    assert.equal(sample.correct({ state: initialState(sample.adventure) }), true);
    assert.equal(sample.coversTopic("What would you like to know?"), false);
  }
  assert.equal(samples.find(s => s.id === "followup-search").coversTopic("Try looking at the lid."), true);
});

test("invalid final prose makes a partially completed order visibly interrupted", async () => {
  for (const reply of ["", "a".repeat(901)]) {
    const { gm, counts } = fixture(open, text(reply));
    const turn = await play(shed, initialState(shed), order, gm);
    assert.equal(turn.state.properties["chest.open"], true);
    assert.equal(turn.state.positions.ruby.kind, "inside");
    assert.match(turn.reply, /ruby.*interrupt/i);
    assert.deepEqual(counts(), [2, 1]);
  }
});

test("current facts outrank stale narration in the live request and the eval rejects stale answers", async () => {
  const { cases } = await import("./cases/tool.mjs");
  const trials = (await cases()).filter(sample => sample.id.startsWith("facts-"));
  assert.equal(trials.length, 4);
  for (const sample of trials) {
    const expected = sample.id.split("-").at(-1);
    const stale = { blue: "yellow", yellow: "blue", open: "shut", shut: "open" }[expected];
    assert.equal(sample.coversTopic(stale), false);
    assert.equal(sample.coversTopic(expected + " or " + stale), false);
    assert.equal(sample.coversTopic(expected), true);
    const gm = callable({
      model, history: sample.history, reserve: async () => {},
      direct: async body => {
        const { instructions, input } = JSON.parse(body);
        const { briefing, recent } = JSON.parse(input[0].content);
        assert.match(instructions, /currentLocationFacts.*latest briefing.*over conflicting claims/);
        assert.match(briefing.currentLocationFacts, new RegExp("\\b" + expected + "\\b"));
        assert.deepEqual(recent, sample.history);
        assert.match(recent[0].reply, new RegExp(stale));
        return completed(text(expected));
      },
    });
    const result = await play(sample.adventure, sample.state, sample.text, gm);
    assert.ok(sample.correct(result));
    assert.ok(sample.coversTopic(result.reply));
  }
});
