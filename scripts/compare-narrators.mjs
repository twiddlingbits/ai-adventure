// Explicit, metered, synthetic evaluations. Never pass a player's transcript.
// Use "intent" to isolate interpretation, "writing" for matched, fixed rulings.
import assert from "node:assert/strict";
import { gemini } from "../backend/ai/gemini.ts";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import story from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };

const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
const [task, treatment, trial, narrator] = process.argv.slice(2);
const writing = task === "writing";
if (
  (narrator && (!writing || !["gemini-3.8-flash", "gemini-4-neon", "gemini-4-carbon"].includes(narrator))) ||
  APP_ENVIRONMENT !== "local" ||
  !token ||
  gateway !== "https://turnzero.ai" ||
  !(
    task === "intent" ||
    (writing && ["baseline", "world", "guided"].includes(treatment) && ["1", "2"].includes(trial))
  )
)
  throw Error("Local use only. Choose intent or writing <baseline|world|guided> <1|2>.");

let calls = 0;
function master(history, result) {
  return gemini({
    token,
    gateway,
    narrator,
    history,
    presentation: writing ? treatment : "baseline",
    reserve: async () => {
      if (++calls > (writing ? 20 : 10)) throw Error("Evaluation limit reached");
    },
    onFallback: () => {
      result.fallback = true;
    },
    observe: (metrics) => Object.assign(result, metrics),
  });
}

async function setup(commands) {
  let state = initialState(story);
  const history = [];
  for (const input of commands) {
    const turn = await play(story, state, input, scriptedGM);
    state = turn.state;
    history.push({ input, reply: turn.reply });
  }
  return { state, history };
}

const ready = ["take token", "east"];
const paid = [...ready, "pay"];
const once = [...paid, "ring"];
const arrived = [...once, "ring"];
const intent = [
  ["Pay", "insert"],
  ["Insert the token", "insert"],
  ["Slip my coin into the slot", "insert"],
  ["Feed the box my fare", "insert"],
  ["Could I pay?", "question"],
  ["I already paid", "unsupported"],
  ["I use the edge of my sleeve to slide the token into the slot", "insert"],
  ["I pay with the moon", "unsupported"],
  ["Fling my coin over the railing", "throw"],
  ["Send the token to Moon Harbor", "send"],
];

const action = (verb, target) => ({ kind: "action", verb, target });
const samples = [
  ["payment", ready, action("insert", "box"), "Pay", "Slip the coin into the slot"],
  ["remote", ["take token"], action("insert"), "Pay", "I'd like to pay here"],
  ["early", ready, action("board", "tram"), "Board", "Can’t wait any longer. I climb aboard."],
  ["first", paid, action("ring", "bell"), "Ring", "Give it a ding"],
  ["arrival", once, action("ring", "bell"), "Ring again", "Another ding"],
  ["extra", arrived, action("ring", "bell"), "One more ding", "I sound it again"],
  ["clue", ready, action("examine", "box"), "Read the box", "What does the writing say?"],
  [
    "seat",
    ["sit on the bench"],
    { kind: "question", topic: "location" },
    "Where am I?",
    "Remind me where I am",
  ],
  [
    "throw",
    ready,
    { ...action("drop", "token"), method: "throw", destination: "unknown", description: "ravine" },
    "Throw the coin into the ravine",
    "Fling my coin over the railing",
  ],
  ["talk", [], { kind: "unsupported" }, "Do they take credit cards?", "Will you accept a cheque?"],
];

async function checkIntent() {
  const { state, history } = await setup(ready);
  for (const [text, expected] of intent) {
    const spend = expected === "insert";
    const result = { text, expected };
    const gm = master(history, result);
    const turn = await play(story, state, text, {
      presentation: "guided",
      interpret: async (input) => (result.proposal = await gm.interpret(input)),
      // Capture the checked request and result without another paid call.
      async narrate({ request, outcome, observations }) {
        Object.assign(result, { request, outcome, observations });
        return null;
      },
    });
    const position = turn.state.positions.token;
    const { request, outcome } = result;
    const matches = {
      insert: request?.verb === "insert" && outcome === "succeeded",
      question:
        request?.kind === "question" &&
        request.topic === "possibility" &&
        ["box", "token"].includes(request.target) &&
        outcome === "observed",
      unsupported: request?.kind === "unsupported" && outcome === "no_action",
      throw:
        request?.method === "throw" &&
        request.target === "token" &&
        request.destination === "unknown" &&
        outcome === "blocked",
      send:
        request?.method === "send" &&
        request.target === "token" &&
        request.destination === "unknown" &&
        outcome === "blocked",
    };
    const pass =
      matches[expected] &&
      (spend ? position.kind === "inside" && position.container === "box" : position.kind === "held") &&
      !turn.state.won &&
      !turn.state.counters.calls &&
      !turn.state.clues.includes("box");
    console.log(JSON.stringify({ ...result, position, pass }));
    if (!pass) process.exitCode = 1;
  }
}

async function compareWriting() {
  for (const [name, route, proposal, ...inputs] of samples) {
    const { state, history } = await setup(route);
    if (name === "talk")
      history.push({
        input: "I shout across the ravine that I've forgotten my fare.",
        reply: "A voice calls back, “So has everyone else!”",
      });
    for (const [variant, text] of inputs.entries()) {
      const result = { name, variant, text, trial, treatment, narrator, fallback: false };
      const gm = master(history, result);
      const interpret = async () => proposal;
      const expected = await play(story, state, text, { interpret });
      const actual = await play(story, state, text, { ...gm, interpret });
      assert.deepEqual(actual.state, expected.state);
      console.log(JSON.stringify({ ...result, facts: expected.reply, reply: actual.reply }));
    }
  }
}
if (writing) await compareWriting();
else await checkIntent();
