// Opt-in live tests. The initial state and all player inputs are synthetic.
import assert from "node:assert/strict";
import { play } from "../engine/index.ts";
import { action } from "../engine/tests/operations.ts";
import { replay, ledge, east, roost, wait, shout, platform, pay, ring } from "./eval-replay.mjs";
import { liveMaster } from "./live-master.mjs";
import { privateStories } from "../backend/private-stories.ts";

const cases = [
  ["the-hollow-that-answers", [...roost, wait, east], "find-pattern"],
  ["the-hollow-that-answers", [...ledge, shout, east, wait, east], "apply-pattern"],
  ["the-last-tram", [...platform, pay], "read"],
  ["the-last-tram", [...platform, ["read box", action("examine", "box")], pay, ring], "last-ring"],
];
let calls = 0;
for (const [id, path, topic] of cases) {
  const story = privateStories.find((s) => s.id === id);
  const record = story.hints.find((h) => h.id === topic);
  let { state, history } = await replay(story, path);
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
    const actions = [];
    const gm = liveMaster({
      retryInterpretation: false,
      history,
      reserve: async () => {
        assert.notEqual(expected, "local");
        if (++calls > 12) throw Error("Call limit");
      },
      trace: (name) => actions.push(name),
      observe: (m) => metrics.push(m),
    });
    const start = calls;
    const { state: next, reply } = await play(story, state, text, gm);
    assert.deepEqual(actions, expected === "hint" ? ["game_control"] : []);
    assert.equal(calls - start, expected === "local" ? 0 : 1);
    assert.deepEqual(next.positions, state.positions);
    assert.deepEqual(next.clues, state.clues);
    assert.deepEqual(next.properties, state.properties);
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
