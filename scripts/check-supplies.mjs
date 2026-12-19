// Synthetic positions. Use a partly filled lamp to test real thresholds without
// sending a long walk or a player's saved game to a provider.
import assert from "node:assert/strict";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };

const live = process.argv.includes("--live");
const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
if (live && (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai"))
  throw Error("Live checks require a local test environment.");

const lit = ["take lamp", "light lamp"];
const ledge = [...lit, "east"];
const withFlask = [...ledge, "take flask"];
const out = [...withFlask, "wait"];
const samples = [
  [6, ledge, "Shout and go east", "shout and east", 3, /rustle/i, /two short notes/],
  [6, ledge, "Take the flask and head east", "take flask then east", 3, /flask/i, /rustle/i, /three|\b3\b/i],
  [3, ledge, "Take the flask and head east", "take flask then east", 0, /flask/i, /rustle/i, /dry|out|dark|empty/i],
  [6, ledge, "Wait a moment", "wait", 4, /four|\b4\b/i],
  [6, ledge, "How much oil is left in my lamp?", "inv", 5, /5|five/i],
  [3, withFlask, "Head east", "east", 0, /dry|empty|out|oil/i, /dark|black|no light/i],
  [3, out, "Relight the lamp", "light lamp", 0, /dry|oil|refill|empty/i],
  [3, out, "Pour the oil from the flask into the lamp", "use flask", 6, /flask/i],
  [3, out, "Refill the lamp and light it", "refill lamp and light it", 6, /light|lit|flame|glow/i],
  [3, [...out, "use flask"], "Use the flask again", "use flask", 6, /empty|spent|dry|used/i],
  [3, [...out, "west"], "Refill the lamp from the drum", "refill lamp", 16, /full|top|16|sixteen/i],
  [3, out, "Go back to the hut", "west", 0, /hut|daylight/i],
  [6, withFlask, "Pour water into the lamp", "pour water into the lamp", 4],
  [6, withFlask, "Refill from the drum", "refill from the drum", 4],
];
let calls = 0;
for (const [start, path, text, offline, expected, ...checks] of samples) {
  const story = structuredClone(cave);
  story.objects.find((o) => o.id === "lamp").supply.start = start;
  let s = initialState(story);
  const history = [];
  for (const input of path) {
    const { state, reply } = await play(story, s, input, scriptedGM);
    history.push({ input, reply });
    s = state;
  }
  const oracle = await play(story, s, offline, scriptedGM);
  const report = { text, metrics: [], fallback: false };
  const gm = live
    ? gemini({
        history,
        token,
        gateway,
        reserve: async () => {
          if (++calls > samples.length * 2) throw Error("Call limit");
        },
        observe: (metrics) => report.metrics.push(metrics),
        onFallback: () => {
          report.fallback = true;
        },
      })
    : scriptedGM;
  const t = Date.now();
  try {
    const turn = await play(story, s, live ? text : offline, {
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
    report.fuel = turn.state.supplies.lamp;
    assert.equal(report.fuel, expected);
    if (expected === s.supplies.lamp && s.positions.flask.kind === "held")
      assert.equal(turn.state.switches.flask, s.switches.flask);
    for (const key of ["positions", "room", "switches", "clues", "supplies"])
      assert.deepEqual(turn.state[key], oracle.state[key], key);
    report.stateOK = true;
    for (const check of checks) assert.match(turn.reply, check);
    report.pass = true;
  } catch (error) {
    report.error = error.category ?? error.name;
    process.exitCode = 1;
  }
  console.log(JSON.stringify(report));
}
