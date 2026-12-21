import assert from "node:assert/strict";
import test from "node:test";
import { callable } from "../backend/ai/callable.ts";
import { initialState, play, briefing } from "../engine/index.ts";
import { operations, action } from "../engine/tests/operations.ts";
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };
import { TurnError } from "../backend/failure.ts";

const secret = "PRIVATE OUTLINE SENTINEL";
const story = structuredClone(tram);
story.objectives[0].gmSolution = [secret];
story.objectives[0].when = [{ if: { at: "waiting-room" }, text: "Find your fare" }];
const start = initialState(story);
const hint = { name: "game_control", args: { kind: "hint" } };
const nudge = JSON.stringify({ kind: "nudge", text: "Look under the bench." });

function mock(model, history, ...answers) {
  const bodies = [], metrics = [];
  let calls = 0;
  const gm = callable({
    model, history, reserve: async () => { calls++; }, observe: metric => metrics.push(metric),
    direct: async body => {
      bodies.push(JSON.parse(body));
      const answer = answers.shift();
      if (answer instanceof Error) throw answer;
      const parts = [answer].flat();
      if (model) return Response.json({ status: "completed", output: parts.map(part => typeof part === "string"
        ? { type: "message", role: "assistant", content: [{ type: "output_text", text: part }] }
        : { type: "function_call", name: part.name, arguments: JSON.stringify(part.args), call_id: "test" }) });
      return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model",
        parts: parts.map(part => typeof part === "string" ? { text: part } : { functionCall: part }) } }] });
    },
  });
  return { gm, bodies, metrics, count: () => calls };
}

for (const model of ["gpt-6.1-terra", undefined]) {
  test((model ?? "Gemini") + " isolates a natural hint, its history and its cost", async () => {
    const advice = Array.from({ length: 8 }, (_, i) => ({ level: "nudge", text: "prior number " + i }));
    const before = { ...start, advice };
    const journal = await play(story, before, "JOURNAL!", {});
    const past = [{ input: "open door", reply: "Bolted." }, { input: "JOURNAL!", reply: journal.reply }];
    const current = mock(model, past, hint, nudge);
    const request = "Could I have a hint?";
    const turn = await play(story, before, request, current.gm);
    assert.equal(current.count(), 2);
    assert.deepEqual(current.metrics.map(m => m.phase), ["conversation", "hint"]);
    const [normal, writer] = current.bodies;
    assert.ok(normal.tools.length);
    assert.equal(writer.tools, undefined);
    assert.equal(writer.previous_response_id, undefined);
    if (model) {
      assert.equal(writer.store, false);
      assert.equal(writer.input.length, 1);
      assert.match(writer.input[0].content, /json/i);
    } else assert.equal(writer.contents.length, 1);
    const raw = model ? writer.input[0].content : writer.contents[0].parts[0].text;
    const input = JSON.parse(raw.slice(raw.indexOf("{")));
    assert.deepEqual(input.solutions, [{ objective: "Find your fare", steps: [secret] }]);
    assert.deepEqual(input.previous, advice.slice(-4));
    assert.deepEqual(input.recent, past.slice(0, 1));
    assert.equal(input.question, request);
    assert.equal(turn.reply, "Look under the bench.");
    const next = mock(model, [...past, { input: request, reply: turn.reply }], "All right.");
    await play(story, turn.state, "thanks", next.gm);
    assert.ok(!JSON.stringify([normal, current.metrics, turn, next.bodies]).includes(secret));
  });

  test((model ?? "Gemini") + " refuses calls, malformed answers and unauthorized solutions without retry", async () => {
    for (const answer of [hint, [nudge, hint], "bad", '{"kind":"solution","text":"Answer"}',
      '{"kind":"nudge","text":"a","extra":"b"}', new TurnError("model_timeout")]) {
      const current = mock(model, [], answer);
      await assert.rejects(play(story, start, "HINT", current.gm), { name: "TurnError" });
      assert.equal(current.count(), 1);
      assert.deepEqual(start, initialState(story));
    }
  });
}

test("an oversized outline never starts an unbudgeted provider call", async () => {
  const a = structuredClone(story);
  a.objectives[0].gmSolution = Array(16).fill('"'.repeat(300));
  const current = mock(undefined, [], nudge);
  await assert.rejects(play(a, initialState(a), "HINT", current.gm), { name: "PromptBudgetError" });
  assert.equal(current.count(), 0);
  assert.deepEqual(current.bodies, []);
});

test("a previous solution cannot suppress the next puzzle's invitation", async () => {
  const writer = { writeHint: async ({level}) => ({kind: level, text: "Try the bench."}) };
  let state = start;
  for (const text of ["hint", "hint", "hint solution"]) state = (await play(story, state, text, writer)).state;
  assert.equal(state.advice.at(-1).level, "solution");
  const hidden = structuredClone(story);
  hidden.objectives.push({ id: "extra", text: "Hidden", optional: true, gmSolution: ["Secret"],
    revealIf: { at: "platform" }, completedIf: { "box.paid": true } });
  assert.deepEqual(briefing(hidden, initialState(hidden)), briefing(story, start));
  state = (await play(story, state, "east", {})).state;
  for (let i = 1; i <= 4; i++) {
    const result = await play(story, state, "ring", operations(action("ring", "bell")));
    assert.equal(result.reply.includes("Type HINT"), i === 3);
    state = result.state;
  }
});
