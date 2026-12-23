import { catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
// Synthetic positions. Use a partly filled lamp to test real thresholds without
// sending a long walk or a player's saved game to a provider.
import assert from "node:assert/strict";
import { play } from "../../engine/classic/index.ts";
import { action, operations } from "../../tests/classic/engine/operations.ts";
import { replay, ledge, west, wait } from "./eval-replay.mjs";
import { liveMaster } from "./live-master.mjs";
const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");

const live = process.argv.includes("--live");

const takeFlask = action("take", "flask");
const east = action("move", "east");
const pour = action("pour", "flask");
const light = action("light", "lamp");
const withFlask = [...ledge, ["take flask", takeFlask]];
const out = [...withFlask, wait];
const samples = [
  [7, ledge, "Shout and go east", ["shout and east", action("call", "drip"), east], 3, /rustle/i],
  [7, ledge, "Take the flask and head east", ["take flask then east", takeFlask, east], 3, /flask/i, /rustle/i, /three|\b3\b/i],
  [4, ledge, "Take the flask and head east", ["take flask then east", takeFlask, east], 0, /flask/i, /rustle/i, /dry|out|dark|empty/i],
  [7, ledge, "Wait a moment", ["wait", action("wait")], 4, /four|\b4\b/i],
  [7, ledge, "How much oil is left in my lamp?", ["inv"], 5, /5|five/i],
  [4, withFlask, "Head east", ["east"], 0, /dry|empty|out|oil/i, /dark|black|no light/i],
  [4, out, "Relight the lamp", ["light lamp", light], 0, /dry|oil|refill|empty/i],
  [4, out, "Pour the oil from the flask into the lamp", ["use flask", pour], 6, /flask/i],
  [4, out, "Refill the lamp and light it", ["refill lamp and light it", pour, light], 5, /light|lit|flame|glow/i],
  [4, [...out, ["use flask", pour]], "Use the flask again", ["use flask", pour], 6, /empty|spent|dry|used/i],
  [4, [...out, west], "Refill the lamp from the drum", ["refill lamp", action("refill", "reservoir")], 20, /full|top|20|twenty/i],
  [4, out, "Go back to the hut", west, 0, /hut|daylight/i],
  [7, withFlask, "Pour water into the lamp", null, 4],
  [7, withFlask, "Refill from the drum", null, 4],
];
let calls = 0;
for (const [start, path, text, reference, expected, ...checks] of samples) {
  const story = structuredClone(cave);
  story.objects.find((o) => o.id === "lamp").properties.fuel.initial = start;
  const { state: s, history } = await replay(story, path);
  const [input, ...steps] = reference ?? [text];
  const oracle = live && reference ? (await replay(story, [reference], s)).state : s;
  const report = { text, metrics: [], fallback: false, ...(!live && { mode: "wording not checked" }) };
  const gm = live
    ? liveMaster({
        history,
        reserve: async () => {
          if (++calls > samples.length * 6) throw Error("Call limit");
        },
        observe: (metrics) => report.metrics.push(metrics),
        onFallback: () => {
          report.fallback = true;
        },
      })
    : operations(...steps);
  const t = Date.now();
  try {
    const turn = await play(story, s, live ? text : input, {
      ...gm,
      narrate:
        gm.narrate &&
        (async (input) => {
          try {
            return await gm.narrate(input);
          } catch (error) {
            report.failure = error.category ?? error.name;
            throw error;
          }
        }),
    });
    report.ms = Date.now() - t;
    report.reply = turn.reply;
    report.fuel = turn.state.properties["lamp.fuel"];
    assert.equal(report.fuel, expected);
    if (expected === s.properties["lamp.fuel"] && s.positions.flask.kind === "held")
      assert.equal(turn.state.properties["flask.spent"], s.properties["flask.spent"]);
    if (live || !reference) {
      for (const key of ["positions", "location", "properties", "clues"])
        assert.deepEqual(turn.state[key], oracle[key], key);
    }
    report.stateOK = true;
    for (const check of checks) assert.match(turn.reply, check);
    report.pass = true;
  } catch (error) {
    report.error = error.category ?? error.name;
    process.exitCode = 1;
  }
  console.log(JSON.stringify(report));
}
