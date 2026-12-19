// Opt-in live tests. The initial state and all player inputs are synthetic.
import assert from "node:assert/strict";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import { privateStories } from "../backend/private-stories.ts";

const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
if (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai")
  throw Error("Local testing only.");
const cases = [
  ["the-hollow-that-answers", ["take lamp", "light lamp", "east", "east", "wait", "east"], "find-pattern"],
  ["the-hollow-that-answers", ["take lamp", "light lamp", "east", "shout", "east", "wait", "east"], "apply-pattern"],
  ["the-last-tram", ["take token", "east", "pay"], "read"],
  ["the-last-tram", ["take token", "east", "read box", "pay", "ring"], "last-ring"],
];
let calls = 0;
for (const [id, path, topic] of cases) {
  const story = privateStories.find((s) => s.id === id);
  const record = story.hints.find((h) => h.id === topic);
  let state = initialState(story);
  const history = [];
  for (const input of path) {
    const { state: next, reply } = await play(story, state, input, scriptedGM);
    state = next;
    history.push({ input, reply });
  }
  const steps = [
    ["I say ‘can I have a hint?’", "quote"],
    [id === "the-last-tram" ? "Tell me how to solve this puzzle" : "I'm stumped. Could you give me a little push in the right direction?", "hint"],
    ["hint?", "local"],
    ["hint cancel", "local"],
    ["hint solution", "local"],
    ["journal", "local"],
  ];
  for (const [text, expected] of steps) {
    const metrics = [];
    let proposal;
    const gm = gemini({
      history,
      token,
      gateway,
      reserve: async () => {
        assert.notEqual(expected, "local");
        if (++calls > 12) throw Error("Call limit");
      },
      observe: (m) => metrics.push(m),
    });
    const start = calls;
    const { state: next, reply } = await play(story, state, text, {
      interpret: async (input) => (proposal = await gm.interpret(input)),
    });
    if (expected === "local") assert.equal(proposal, undefined);
    else assert.equal(proposal.kind, expected);
    assert.equal(calls - start, expected === "local" ? 0 : 1);
    assert.deepEqual(next.positions, state.positions);
    assert.deepEqual(next.clues, state.clues);
    assert.deepEqual(next.switches, state.switches);
    assert.deepEqual(next.counters, state.counters);
    if (expected === "quote") assert.deepEqual(next.advice, state.advice);
    if (expected === "hint") assert.ok(reply.includes(record.nudge));
    if (text === "hint?") assert.ok(reply.includes(record.clue));
    if (text === "journal") assert.ok(reply.includes(record.nudge) && reply.includes(record.clue));
    assert.ok(!reply.includes(record.solution));
    console.log(JSON.stringify({ topic, expected, calls: calls - start, metrics }));
    state = next;
    history.push({ input: text, reply });
  }
}
console.log("Passed", cases.length, "branches with", calls, "live calls.");
