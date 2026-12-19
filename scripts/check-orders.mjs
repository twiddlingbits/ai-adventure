// Live regression check, synthetic text only. Use the scripted turn as a state oracle.
import assert from "node:assert/strict";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };
const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;

const ledge = ["take lamp", "light lamp", "east"];
const platform = ["take token", "east"];
const singles = [
  [cave, [], "Pick up the brass lamp", ["take lamp"]],
  [cave, ["take lamp"], "Turn it on", ["light lamp"]],
  [cave, ledge, "Call out", ["shout"]],
  [cave, [...ledge, "east", "wait", "east"], "two quick notes and one long note", ["sing two short notes and one long note"]],
  [tram, [], "Pick up the coin", ["take token"]],
  [tram, platform, "Put it in the slot", ["pay"]],
  [tram, [...platform, "pay"], "Ring the bell twice", ["ring twice"]],
  [tram, [...platform, "pay", "ring twice"], "Hop aboard", ["board"]],
];

const orders = [
  [tram, [...platform, "drop token"], "Grab the coin and put it in the slot", ["take token", "pay"]],
  [cave, [], "Take the lamp and light it", ["take lamp", "light lamp"]],
  [tram, platform, "Pay then ring twice and hop aboard", ["pay", "ring twice", "board"]],
  [tram, platform, "Pay and board", ["pay", "board"]],
  [tram, [...platform, "pay"], "Ring and ring", ["ring", "ring"]],
  [tram, ["take token"], "Go east and examine the bell", ["east"]],
  [
    cave,
    ["take lamp", "light lamp"],
    "Hold the notebook up to the lamp then go east",
    ["hold notebook up to the lamp", "east"],
  ],
  [
    cave,
    ["take notebook", ...ledge],
    "Backlight the notebook and call out",
    ["hold notebook up to the lamp", "shout"],
  ],
  [tram, platform, "Could I pay and ring the bell?", []],
  [tram, platform, "I say ‘pay and board’", []],
  [tram, platform, "Pay and HINT SOLUTION", []],
  [tram, platform, "Pay and ring and ring and board", []],
  [tram, platform, "Ring and pay", ["ring"]],
  [
    tram,
    [...platform, "drop token"],
    "Get the coin and put it beside the slot",
    ["take token", "put it beside the slot"],
  ],
];
const roost = ["take notebook", ...ledge, "take pebbles", "east"];
const alert = [...roost, "east"];
const pool = [...roost, "whistle south", "south", "take cricket"];
const expedition = [
  [cave, ledge, "East then east", ["east"]],
  [cave, roost, "East then east", ["east"]],
  [cave, alert, "Could I move east?", []],
  [cave, alert, "West", ["west"]],
  [cave, [...alert, "look", "inventory", "journal"], "Go back the way I came", ["west"]],
  [cave, alert, "Wait for the drip and go east", ["wait", "east"]],
  [cave, alert, "East", ["east"]],
  [cave, roost, "Throw a pebble into the pool", ["throw a pebble into the pool"]],
  [cave, roost, "Whistle down the tunnel", ["whistle south"]],
  [cave, pool, "North", ["north"]],
  [cave, pool, "Wrap it in the notebook cover", ["wrap cricket"]],
  [cave, pool, "Wrap the cricket with rocks", []],
  [cave, pool, "Drop the cricket and go north", ["drop cricket", "north"]],
];
// Language judgments once approximated by the harness belong in live evaluations.
const inspection = ["take lamp", "light lamp", "examine notebook"];
const meaning = [
  [cave, inspection, "Raise the book to the lamp and example the tiny holes", ["hold notebook to the lamp"]],
  [cave, inspection, "Hold the page to the light and inspect the marks", ["hold notebook to the lamp"]],
  [cave, ["examine notebook"], "Hold the page to the lamp and study the marks", ["hold notebook to the lamp"], { outcome:"blocked", verb:"backlight" }],
  [tram, platform, "Could I pay?", []],
  [tram, platform, "I say 'pay'", []],
  [tram, platform, "Pay with my bank card", []],
  [tram, platform, "Put the coin beside the slot", []],
  [tram, platform, "Throw the coin across the ravine", []],
  [tram, [...platform,"pay"], "Ring twice with one hand", ["ring twice"]],
  [tram, [...platform,"pay"], "Did I ring twice and board?", []],
  [tram, [...platform,"pay"], "I shout 'ring twice and board'", []],
  [tram, platform, "Pay then ring twice and hop aboard", ["pay","ring twice","board"]],
  [tram, [...platform,"drop token"], "Get the coin and put it beside the slot", ["take token"], {outcome:"blocked",steps:2}],
  [cave, pool, "Wrap the cricket with rocks", []],
];
// Run the same inputs against the offline adapter before spending any allowance.
// In the live run, compare game state separately from narration and fallback use.
const sample = process.argv[2] ?? "offline";
if (!["offline", "singles", "orders", "expedition", "local-expedition", "meaning"].includes(sample))
  throw Error("Choose offline, singles, meaning, orders, expedition or local-expedition.");
const live = !["offline", "local-expedition"].includes(sample);
if (live && (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai"))
  throw Error("Local testing only.");
const cases = sample === "meaning" ? meaning : sample === "singles" ? singles : sample.endsWith("expedition") ? expedition : orders;
let calls = 0;
for (const [story, path, text, expected, intent] of cases) {
  const history = [];
  let state = initialState(story);
  for (const input of path) {
    const turn = await play(story, state, input, scriptedGM);
    state = turn.state;
    history.push({ input, reply: turn.reply });
  }
  let oracle = state;
  for (const command of expected) {
    const turn = await play(story, oracle, command, scriptedGM);
    assert.ok(turn.event, command + " " + turn.reply);
    oracle = turn.state;
  }
  const result = { text, metrics: [], fallback: false };
  const gm = live
    ? gemini({
        history,
        token,
        gateway,
        reserve: async () => {
          if (++calls > (cases === meaning ? 1 : 2) * cases.length) throw Error("Call limit");
        },
        observe: (metrics) => result.metrics.push(metrics),
        onFallback: () => {
          result.fallback = true;
        },
      })
    : scriptedGM;
  const started = Date.now();
  try {
    const turn = await play(story, state, text, {
      ...gm,
      narrate: cases === meaning || sample === "singles" ? undefined : gm.narrate,
      interpret: async (input) => (result.proposal = await gm.interpret(input)),
    });
    result.reply = turn.reply;
    result.event = turn.event;
    // Questions can change the conversational focus without acting.
    const facts = ({ focus, ...other }) => other;
    assert.deepEqual(facts(turn.state), facts(oracle));
    if (cases === orders && expected.length > 0) assert.equal(turn.event?.action, "sequence");
    if (cases === orders && !expected.length) assert.notEqual(turn.event?.outcome, "succeeded");
    if (intent) {
      assert.equal(turn.event?.outcome,intent.outcome);
      if(intent.steps) assert.equal(result.proposal.steps.length,intent.steps);
      if(intent.verb) assert.equal(result.proposal.verb,intent.verb);
    }
    result.pass = true;
  } catch (error) {
    result.error = error.category ?? error.name;
    if (error.name === "AssertionError") result.difference = error.message.slice(0, 500);
    process.exitCode = 1;
  }
  result.elapsedMs = Date.now() - started;
  console.log(JSON.stringify(result));
}
