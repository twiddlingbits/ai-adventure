import test from "node:test";
import assert from "node:assert/strict";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { testAdventure } from "../../game-server/classic/tram.ts";
import { initialState, play } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";
import { TurnError } from "../../game-server/shared/failure.ts";

function master(direct, options = {}) {
  return callable({ direct, history: [], reserve: async () => {}, ...options });
}

const reply = (...parts) =>
  Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts } }] });

test("retry only a transient failure before any ruling, once within the shared deadline", async (t) => {
  let now = 0;
  t.mock.method(Date, "now", () => now);
  const times = [];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    times.push(ms);
    return new AbortController().signal;
  });
  let elapsed = 17_000;
  let reserved = 0;
  let refuse = false;
  const gm = () => master(
    async () => {
      if (refuse) return Response.json({ candidates: [{ finishReason: "SAFETY" }] });
      now += elapsed;
      throw new DOMException("slow", "TimeoutError");
    },
    {
      retryInterpretation: true,
      reserve: async () => { reserved++; },
    },
  );
  const state = initialState(testAdventure);
  const run = () => play(testAdventure, state, "take token", gm());
  await assert.rejects(run(), /model_timeout/);
  assert.deepEqual(times, [17_000, 8_000]);
  assert.equal(reserved, 2);
  elapsed = 19_000;
  await assert.rejects(run(), /model_timeout/);
  assert.equal(reserved, 3);
  refuse = true;
  await assert.rejects(run(), /provider_refusal/);
  assert.equal(reserved, 4);
  assert.deepEqual(state, initialState(testAdventure));
});

test("provider failures have safe categories and a failed reply never repeats a transfer", async () => {
  const state = initialState(testAdventure);
  const cases = [
    ["gateway", () => new Response("private", { status: 503 })],
    ["model_timeout", () => { throw new DOMException("private", "TimeoutError"); }],
    ["provider_refusal", () => Response.json({ promptFeedback: { blockReason: "SAFETY" } })],
    ["provider_refusal", () => Response.json({ candidates: [{ finishReason: "SAFETY" }] })],
    ["reply_truncated", () => Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] })],
    ["invalid_reply", () => reply({ text: { private: true } })],
  ];
  for (const [category, respond] of cases) {
    await assert.rejects(
      play(testAdventure, state, "look", master(async () => respond())),
      (error) => error instanceof TurnError && error.message === category && error.category === category,
    );
    assert.deepEqual(state, initialState(testAdventure));
  }

  const held = await play(testAdventure, state, "take token", operations(action("take", "token")));
  const ready = (await play(testAdventure, held.state, "east", {})).state;
  let calls = 0;
  let fallbacks = 0;
  const gm = master(async () => {
    if (++calls > 1) throw new DOMException("private", "TimeoutError");
    return reply({ functionCall: { name: "attempt_action", args: { verb: "insert-fare", targetId: "box" } } });
  }, { retryInterpretation: true, onFallback: () => fallbacks++ });
  const fallback = await play(testAdventure, ready, "pay", gm);
  assert.match(fallback.reply, /drops out of reach/);
  assert.deepEqual(fallback.state.positions.token, { kind: "offstage" });
  assert.equal(calls, 2);
  assert.equal(fallbacks, 1);
});

test("bare compass shortcuts show the resolved scene without contacting the provider", async () => {
  const gm = master(async () => assert.fail(), { reserve: async () => assert.fail() });
  for (const command of ["east", "e"]) {
    const turn = await play(testAdventure, initialState(testAdventure), command, gm);
    assert.deepEqual(turn, await play(testAdventure, initialState(testAdventure), command, {}));
    assert.equal(turn.state.location, "platform");
    assert.match(turn.reply, /lettering/i);
  }
});

function pendingChoice() {
  const state = initialState(testAdventure);
  state.pending = [{ kind: "action", verb: "move", target: "east" }, { kind: "action", verb: "take", target: "token" }];
  return state;
}

test("a numbered selection makes one narration request using only the resolved scene", async () => {
  const requests = [];
  const observations = [];
  let reserved = 0;
  const gm = master(async (body) => {
    requests.push(JSON.parse(body));
    return Response.json({
      modelVersion: "test-model",
      usageMetadata: { promptTokenCount: 21, candidatesTokenCount: 9, thoughtsTokenCount: 3 },
      candidates: [{
        finishReason: "STOP",
        content: {
          role: "model",
          parts: [
            { thought: true, text: "Private reasoning" },
            { text: JSON.stringify({ outcome: "succeeded", line: "You step into the wind on the platform." }) },
          ],
        },
      }],
    });
  }, { reserve: async () => { reserved++; }, observe: (info) => observations.push(info) });
  const turn = await play(testAdventure, pendingChoice(), "1", gm);
  assert.equal(turn.state.location, "platform");
  assert.equal(turn.reply, "You step into the wind on the platform.");
  assert.equal(reserved, 1);
  assert.equal(requests.length, 1);
  const [{ systemInstruction, contents, generationConfig, tools }] = requests;
  assert.equal(tools, undefined);
  assert.equal(generationConfig.thinkingConfig.thinkingLevel, "LOW");
  assert.equal(generationConfig.responseJsonSchema, undefined);
  // Match story words, not substrings like "bell" in "embellishment".
  assert.doesNotMatch(systemInstruction.parts[0].text, /\b(?:tram|token|bell|fare|ravine)s?\b/i);
  assert.match(systemInstruction.parts[0].text, /currentLocationFacts.*latest briefing.*over conflicting claims/);
  const wire = contents[0].parts[0].text;
  const prompt = JSON.parse(wire);
  assert.equal(prompt.text, "1");
  assert.equal(prompt.briefing.locationVisitCount, 1);
  assert.match(prompt.briefing.currentLocationFacts, /Location: Platform/);
  assert.equal(prompt.briefing.storyActions, undefined);
  assert.doesNotMatch(wire, /One fare\. Two rings\.|"blockers"|"effect"|"limit"/);
  assert.equal(observations.length, 1);
  const { ms, ...usage } = observations[0];
  assert.ok(ms >= 0);
  assert.deepEqual(usage, { phase: "narrate", served: "test-model", input: 21, output: 12 });
});

test("a timed-out shortcut narration falls back without reopening the turn", async () => {
  let calls = 0;
  let fallbacks = 0;
  const gm = master(async () => {
    calls++;
    throw new DOMException("private", "TimeoutError");
  }, { retryInterpretation: true, onFallback: () => fallbacks++ });
  const turn = await play(testAdventure, pendingChoice(), "1", gm);
  assert.equal(turn.state.location, "platform");
  assert.match(turn.reply, /lettering/i);
  assert.doesNotMatch(turn.reply, /private/);
  assert.equal(calls, 1);
  assert.equal(fallbacks, 1);
});

test("a narration-only choice rejects calls and wrong roles on either adapter without replaying the move", async t => {
  const line = JSON.stringify({ outcome: "succeeded", line: "Unexpected provider line." });
  const extra = { name: "attempt_action", args: { verb: "take", targetId: "token" } };
  const message = { type: "message", role: "assistant", content: [{ type: "output_text", text: line }] };
  const parts = [{ text: line }];
  const gemini = (role, parts) => ({ candidates: [{ finishReason: "STOP", content: { role, parts } }] });
  for (const [name, data] of [
    ["mixed", gemini("model", [...parts, { functionCall: extra }])],
    ["wrong role", gemini("user", parts)],
    ["hidden call", gemini("model", [{ thought: true, functionCall: extra }, ...parts])],
    ["response", gemini("model", [{ functionResponse: {} }, ...parts])],
    ["malformed", gemini("model", [{ thought: "yes" }, ...parts])],
    ["openai mixed", { status: "completed", output: [message, { type: "function_call", call_id: "a",
      name: extra.name, arguments: JSON.stringify(extra.args) }] }],
    ["openai wrong role", { status: "completed", output: [{ ...message, role: "user" }] }],
  ]) await t.test(name, async () => {
    let requests = 0, fallback = 0;
    const turn = await play(testAdventure, pendingChoice(), "1", master(async () => {
      requests++;
      return Response.json(data);
    }, { ...(name.startsWith("openai") && { model: "gpt-6.1-terra" }), onFallback: () => fallback++ }));
    assert.equal(requests, 1);
    assert.equal(fallback, 1);
    assert.doesNotMatch(turn.reply, /Unexpected provider/);
    assert.deepEqual(turn.state, (await play(testAdventure, pendingChoice(), "1", {})).state);
  });
});
