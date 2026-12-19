import assert from "node:assert/strict";
import test from "node:test";
import shed from "../adventures/test/the-customs-shed/adventure.json" with { type: "json" };
import { callable } from "../backend/ai/callable.ts";
import { testAdventure as tram } from "../backend/test-adventure.ts";
import { initialState, play } from "../engine/index.ts";

const model = "gpt-5.4-mini";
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
const open = call("c1", { verb: "open", target: "chest" });
const take = call("c2", { verb: "take", target: "ruby" });
const malformed = call("c2", '{"verb":"take","target":"ruby"');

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
  const target = tool.parameters.properties.target;
  return target.enum ?? target.anyOf?.find((option) => option.enum)?.enum;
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
  assert.equal(turn.state.switches.chest, true);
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
  assert.match(toolResult(requests[1], "c1").briefing.here, /ruby/i);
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
    assert.equal(turn.state.switches.chest, true);
    assert.deepEqual(turn.state.positions.ruby, { kind: "inside", container: "chest" });
    assert.match(turn.reply, /lid swings open/i);
    assert.doesNotMatch(turn.reply, /take the ruby|added to inventory/i);
    assert.equal(start.switches.chest, false);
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
  assert.equal(turn.state.room, "platform");
  assert.equal(turn.reply, line);
  assert.deepEqual(counts(), [1, 0]);
  const [request] = requests;
  assert.equal(request.model, model);
  assert.equal(request.store, false);
  assert.ok(!request.tools?.length);
  assert.match(request.text.format.type, /^json_(object|schema)$/);
  assert.match(JSON.stringify(request.input), /Platform/);
});
