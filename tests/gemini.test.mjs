import test from "node:test";
import assert from "node:assert/strict";
import { gemini } from "../backend/ai/gemini.ts";
import { testAdventure } from "../backend/test-adventure.ts";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import { TurnError } from "../backend/failure.ts";

function master(options = {}) {
  return gemini({
    presentation: "baseline",
    gateway: "https://example.invalid",
    token: "fake",
    history: [],
    reserve: async () => {},
    ...options,
  });
}

test("retry only a transient interpretation failure, once within the shared deadline", async (t) => {
  let now = 0;
  t.mock.method(Date, "now", () => now);
  const times = [];
  t.mock.method(AbortSignal, "timeout", (ms) => {
    times.push(ms);
    return new AbortController().signal;
  });
  let elapsed = 12_000;
  let reserved = 0;
  const send = t.mock.method(globalThis, "fetch", async () => {
    now += elapsed;
    throw new DOMException("slow", "TimeoutError");
  });
  const state = initialState(testAdventure);
  const run = () =>
    play(
      testAdventure,
      state,
      "take token",
      master({
        retryInterpretation: true,
        reserve: async () => {
          reserved++;
        },
      }),
    );
  await assert.rejects(run(), /model_timeout/);
  assert.deepEqual(times, [12_000, 10_000]);
  assert.equal(reserved, 2);
  elapsed = 19_000;
  await assert.rejects(run(), /model_timeout/);
  assert.equal(reserved, 3);
  send.mock.mockImplementation(async () => Response.json({ candidates: [{ finishReason: "SAFETY" }] }));
  await assert.rejects(run(), /provider_refusal/);
  assert.equal(reserved, 4);
  const fallback = await play(testAdventure, state, "take token", {
    ...master({ retryInterpretation: true }),
    interpret: scriptedGM.interpret,
  });
  assert.equal(fallback.state.positions.token.kind, "held");
  assert.equal(send.mock.callCount(), 5);
  assert.deepEqual(state, initialState(testAdventure));
});

test("gateway failures have safe categories and a failed reaction never repeats a transfer", async (t) => {
  const send = t.mock.method(globalThis, "fetch", async () => {
    throw new Error("private");
  });
  const state = initialState(testAdventure);
  const cases = [
    ["gateway", () => new Response("private", { status: 503 })],
    [
      "model_timeout",
      () => {
        throw new DOMException("private", "TimeoutError");
      },
    ],
    ["provider_refusal", () => Response.json({ promptFeedback: { blockReason: "SAFETY" } })],
    ["provider_refusal", () => Response.json({ candidates: [{ finishReason: "SAFETY" }] })],
    ["reply_truncated", () => Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] })],
    ["invalid_reply", () => new Response("private")],
  ];
  for (const [category, respond] of cases) {
    send.mock.mockImplementation(async () => respond());
    await assert.rejects(
      play(testAdventure, state, "look", master()),
      (error) => error instanceof TurnError && error.message === category && error.category === category,
    );
    assert.deepEqual(state, initialState(testAdventure));
  }

  let ready = state;
  for (const input of ["take token", "east"])
    ready = (await play(testAdventure, ready, input, scriptedGM)).state;
  const fallback = await play(testAdventure, ready, "pay", { ...master(), interpret: scriptedGM.interpret });
  assert.match(fallback.reply, /drops out of reach/);
  assert.deepEqual(fallback.state.positions.token, { kind: "inside", container: "box" });
  assert.equal(send.mock.callCount(), cases.length + 1);
});

test("live prompts use the current briefing and keep private puzzle rules out of both phases", async (t) => {
  let n = 0;
  t.mock.method(globalThis, "fetch", async (_url, request) => {
    const { systemInstruction, contents, generationConfig } = JSON.parse(request.body);
    assert.equal(generationConfig.thinkingConfig.thinkingLevel, "LOW");
    assert.doesNotMatch(systemInstruction.parts[0].text, /tram|token|bell|fare|ravine/i);
    const prompt = JSON.parse(contents[0].parts[0].text);
    assert.doesNotMatch(JSON.stringify(prompt), /One fare\. Two rings\.|"requires"|"effect"|"limit"/);
    if (n === 0) {
      const variants = generationConfig.responseJsonSchema.anyOf;
      const schema = variants.find((v) => v.properties.verb?.enum.includes("insert"));
      const question = variants.find((v) => v.properties.topic);
      const clarification = variants.find((v) => v.properties.options);
      assert.equal(clarification.properties.verb, undefined);
      assert.equal(question.properties.verb, undefined);
      assert.equal(schema.additionalProperties, false);
      assert.equal(schema.properties.argument, undefined);
      assert.ok(schema.properties.verb.enum.includes("insert"));
      assert.ok(schema.properties.target.enum.includes("east"));
      assert.ok(!schema.properties.target.enum.includes("box"));
      assert.ok(clarification.properties.options.items.anyOf.every((v) => v.additionalProperties === false));
      assert.ok(generationConfig.maxOutputTokens >= 1024);
    } else {
      assert.equal(generationConfig.responseJsonSchema, undefined);
      assert.equal(prompt.briefing.visit, 1);
    }
    const answer =
      n++ === 0 ? { kind: "action", verb: "move", target: "east" } : { outcome: "succeeded", line: "" };
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(answer) }] } }],
    });
  });
  const turn = await play(testAdventure, initialState(testAdventure), "go east", master());
  assert.match(turn.reply, /lettering/);
  assert.equal(n, 2);
});
