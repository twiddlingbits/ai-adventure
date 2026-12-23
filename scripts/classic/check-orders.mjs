import { catalogJSON } from "../../backend/shared/adventure-folder.mjs";
// Compare each compound order with separately resolved reference steps.
import assert from "node:assert/strict";
import { play } from "../../engine/classic/index.ts";
import { action, operations } from "../../tests/classic/engine/operations.ts";
import {
  replay, ledge, lit, takeLamp, lightLamp, shout, wait, backlight, rhythm,
  platform, takeToken, pay, ring, twice, board,
} from "./eval-replay.mjs";
import { liveMaster } from "./live-master.mjs";
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };

const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");

const east = ["east", action("move", "east")];
const west = ["west", action("move", "west")];
const north = ["north", action("move", "north")];
const drop = (target) => action("drop", target, { method: "drop", destination: "here" });
const dropToken = ["drop token", drop("token")];
const beside = ["put it beside the slot", action("insert-fare", "box", { parameters: { item: "token" }, description: "beside the slot" })];
const examineNotebook = ["examine notebook", action("examine", "notebook")];
const page = ["hold notebook to the lamp", action("backlight", "notebook")];

const singles = [
  [cave, [], "Pick up the brass lamp", [takeLamp]],
  [cave, [takeLamp], "Turn it on", [lightLamp]],
  [cave, ledge, "Call out", [shout]],
  [cave, [...ledge, east, wait, east], "two quick notes and one long note", [["sing two short notes and one long note", rhythm]]],
  [tram, [], "Pick up the coin", [takeToken]],
  [tram, platform, "Put it in the slot", [pay]],
  [tram, [...platform, pay], "Ring the bell twice", [twice]],
  [tram, [...platform, pay, twice], "Hop aboard", [board]],
];

const orders = [
  [tram, [...platform, dropToken], "Grab the coin and put it in the slot", [takeToken, pay]],
  [cave, [], "Take the lamp and light it", lit],
  [tram, platform, "Pay then ring twice and hop aboard", [pay, twice, board]],
  [tram, platform, "Pay and board", [pay, board]],
  [tram, [...platform, pay], "Ring and ring", [ring, ring]],
  [tram, [takeToken], "Go east and examine the bell", [east, ["examine bell", action("examine", "bell")]]],
  [
    cave,
    lit,
    "Hold the notebook up to the lamp then go east",
    [backlight, east],
  ],
  [
    cave,
    [["take notebook", action("take", "notebook")], ...ledge],
    "Backlight the notebook and call out",
    [backlight, shout],
  ],
  [tram, platform, "Could I pay and ring the bell?", []],
  [tram, platform, "I say ‘pay and board’", []],
  [tram, platform, "Pay and HINT SOLUTION", []],
  [tram, platform, "Pay and ring and ring and board", [pay, ring, ring, board]],
  [tram, platform, "Ring and pay", [ring], { outcome: "blocked", afterStop: pay }],
  [
    tram,
    [...platform, dropToken],
    "Get the coin and put it beside the slot",
    [takeToken, beside],
  ],
];
const roost = [
  ["take notebook", action("take", "notebook")], ...ledge,
  ["take pebbles", action("take", "pebbles")], east,
];
const alert = [...roost, east];
const whistle = ["whistle south", action("whistle", "pool-mouth")];
const pool = [...roost, whistle, ["south", action("move", "south")], ["take cricket", action("take", "cricket")]];
const expedition = [
  [cave, ledge, "East then east", [east], { outcome: "succeeded", afterStop: east }],
  [cave, roost, "East then east", [east], { outcome: "blocked", afterStop: east }],
  [cave, alert, "Could I move east?", []],
  [cave, alert, "West", [west]],
  [cave, [...alert, ["look", action("look")], ["inventory"], ["journal"]], "Go back the way I came", [west]],
  [cave, alert, "Wait for the drip and go east", [wait, east]],
  [cave, alert, "East", [east]],
  [cave, roost, "Throw a pebble into the pool", [["throw a pebble into the pool", action("toss", "pool-mouth")]]],
  [cave, roost, "Whistle down the tunnel", [whistle]],
  [cave, pool, "North", [north]],
  [cave, pool, "Wrap it in the notebook cover", [["wrap cricket", action("wrap", "cricket")]]],
  [cave, pool, "Wrap the cricket with rocks", []],
  [cave, pool, "Drop the cricket and go north", [["drop cricket", drop("cricket")], north]],
];
// Language judgments once approximated by the harness belong in live evaluations.
const inspection = [...lit, examineNotebook];
const meaning = [
  [cave, inspection, "Raise the book to the lamp and example the tiny holes", [page]],
  [cave, inspection, "Hold the page to the light and inspect the marks", [page]],
  [cave, [examineNotebook], "Hold the page to the lamp and study the marks", [page], { outcome: "blocked", verb: "backlight" }],
  [tram, platform, "Could I pay?", []],
  [tram, platform, "I say 'pay'", []],
  [tram, platform, "Pay with my bank card", []],
  [tram, platform, "Put the coin beside the slot", []],
  [tram, platform, "Throw the coin across the ravine", []],
  [tram, [...platform, pay], "Ring twice with one hand", [twice]],
  [tram, [...platform, pay], "Did I ring twice and board?", []],
  [tram, [...platform, pay], "I shout 'ring twice and board'", []],
  [tram, platform, "Pay then ring twice and hop aboard", [pay, twice, board]],
  [tram, [...platform, dropToken], "Get the coin and put it beside the slot", [takeToken], { outcome: "blocked", steps: 2 }],
  [cave, pool, "Wrap the cricket with rocks", []],
];
// Offline checks only exercise the calls. Pass the original wording to the
// live model separately, withholding the expected operations.
const sample = process.argv[2] ?? "offline";
if (!["offline", "singles", "orders", "expedition", "local-expedition", "meaning"].includes(sample))
  throw Error("Choose offline, singles, meaning, orders, expedition or local-expedition.");
const live = !["offline", "local-expedition"].includes(sample);
const cases = sample === "meaning" ? meaning : sample === "singles" ? singles : sample.endsWith("expedition") ? expedition : orders;
let calls = 0;
for (const [story, path, text, expected, intent] of cases) {
  const { state, history } = await replay(story, path);
  let oracle = state;
  for (const [input, ...steps] of expected) {
    const turn = await play(story, oracle, input, operations(...steps));
    assert.ok(turn.event, input + " " + turn.reply);
    oracle = turn.state;
  }
  const result = { text, metrics: [], fallback: false, actions: [], ...(!live && { mode: "wording not checked" }) };
  // Queue the requested follow-up even when the first ruling must stop it.
  const order = intent?.afterStop ? [...expected, intent.afterStop] : expected;
  const gm = live
    ? liveMaster({
        history,
        reserve: async () => {
          if (++calls > 6 * cases.length) throw Error("Call limit");
        },
        trace: (action) => result.actions.push(action),
        observe: (metrics) => result.metrics.push(metrics),
        onFallback: () => {
          result.fallback = true;
        },
      })
    : operations(...order.flatMap(([, ...steps]) => steps));
  const started = Date.now();
  try {
    const turn = await play(story, state, text, gm);
    result.reply = turn.reply;
    result.event = turn.event;
    // Questions can change the conversational focus without acting.
    const facts = ({ focus, ...other }) => other;
    assert.deepEqual(facts(turn.state), facts(oracle));
    if (cases === orders && expected.length > 1) assert.equal(turn.event?.action, "sequence");
    if (cases === orders && expected.length === 1) assert.equal(turn.event?.outcome, "blocked");
    if (cases === orders && !expected.length) assert.notEqual(turn.event?.outcome, "succeeded");
    if (intent) {
      assert.equal(turn.event?.outcome, intent.outcome);
      if (intent.steps) assert.equal(result.actions.length, intent.steps);
      if (intent.verb) assert.equal(result.actions[0], intent.verb);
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
