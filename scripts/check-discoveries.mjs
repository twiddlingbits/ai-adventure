// Synthetic turns only. Grade state and literal quotations automatically.
// Read replies for meaning, specificity and variety using authoring/PRINCIPLES.md.
import assert from "node:assert/strict";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };

const live = process.argv.includes("--live");
const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
if (live && (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai"))
  throw Error("Local testing only.");

const lit = ["take lamp", "light lamp"];
const ledge = [...lit, "east"];
const roost = [...ledge, "east"];
const carried = [...roost, "wait", "east", "tap short short long", "take stone"];
const home = [...carried, "west", "wait", "west", "west"];
const lowOil = structuredClone(cave);
lowOil.objects[0].supply.start = 7;
const cases = [
  [cave, ["take lamp"], "Spark up my lamp", "light lamp", { lit: true }],
  [cave, [], "Hold the page up to the lamp", "hold notebook to the lamp", { clues: [] }],
  [
    cave,
    lit,
    "Study the holes with the lamp behind the page",
    "hold notebook to the lamp",
    { clues: ["action:backlight"] },
  ],
  [
    cave,
    lit,
    "Backlight the notebook then walk east",
    "hold notebook to the lamp and east",
    { room: "ledge", clues: ["action:backlight"] },
  ],
  [cave, ledge, "Give a yell!", "shout", { clues: ["action:call"] }, "Call out again"],
  [
    cave,
    ledge,
    "I shout to lure the creatures out of the passage",
    "shout",
    { clues: ["action:call"], flock: "roost" },
  ],
  [cave, ledge, "Shout and go east", "shout and east", { room: "roost", clues: ["action:call"] }],
  [
    cave,
    [...lit, "take notebook", "east"],
    "Backlight the notebook and call out",
    "hold notebook to the lamp and call out",
    { clues: ["action:backlight", "action:call"] },
  ],
  [cave, ledge, "east", "east", { room: "roost" }],
  [cave, roost, "Wait for a drip", "wait", { covered: true }],
  [
    cave,
    roost,
    "Yell down the tunnel toward the pool",
    "yell down the tunnel toward the pool",
    { flock: "pool" },
  ],
  [cave, roost, "Whistle south", "whistle south", { flock: "pool" }],
  [cave, roost, "Yell toward the ledge", null, { flock: "roost" }],
  [tram, ["east"], "Read the writing on the box", "examine box", { clues: ["box"] }],
  [
    tram,
    ["east"],
    "Read the box then go west",
    "examine box and west",
    { clues: ["box"], room: "waiting-room" },
  ],
  [cave, roost, "Listen", null, { flock: "roost" }],
  [cave, [...roost, "east"], "Listen closely", null, { flock: "roost" }],
  [lowOil, carried, "west", "west", { fuel: 0, room: "roost", lit: false }],
  [lowOil, home.slice(0, -1), "Go west for oil", "west", { room: "hut", won: false }],
  [lowOil, home, "Refill my lamp at the drum", "refill lamp", { won: false, fuel: 16 }],
  [lowOil, home, "Sign the register", "sign register", { won: true, score: 10 }],
];
let calls = 0;
const checks = process.argv.includes("--recheck")
  ? cases.filter(([, , first]) =>
      [
        "Listen",
        "Listen closely",
        "Wait for a drip",
        "Spark up my lamp",
        "Hold the page up to the lamp",
        "Read the box then go west",
        "Shout and go east",
        "west",
      ].includes(first),
    )
  : cases;
for (const [story, path, first, offline, require, repeat] of checks) {
  const history = [];
  let state = initialState(story);
  for (const input of path) {
    const turn = await play(story, state, input, scriptedGM);
    history.push({ input, reply: turn.reply });
    state = turn.state;
  }
  for (const words of [first, repeat].filter(Boolean)) {
    const text = live ? words : (offline ?? words);
    const report = { text, fallback: false };
    try {
      const expected = offline ? (await play(story, state, offline, scriptedGM)).state : state;
      const gm = live
        ? gemini({
            observe: ({ phase, ms }) => {
              report[phase] = ms;
            },
            retryInterpretation: true,
            token,
            gateway,
            history,
            reserve: async () => {
              if (++calls > 2 * (checks.length + 1)) throw Error("Call limit");
            },
            onFallback: () => {
              report.fallback = true;
            },
          })
        : scriptedGM;
      const turn = await play(story, state, text, gm);
      report.reply = turn.reply;
      for (const key of ["clues", "room", "switches", "encounter", "supplies", "positions"])
        assert.deepEqual(turn.state[key], expected[key], key);
      const s = turn.state;
      const actual = {
        lit: s.switches.lamp,
        clues: s.clues,
        flock: s.encounter?.place,
        room: s.room,
        covered: s.encounter?.covered,
        won: s.won,
        fuel: s.supplies.lamp,
        score: s.score,
      };
      for (const [key, value] of Object.entries(require)) assert.deepEqual(actual[key], value, key);
      report.stateOK = true;
      if (story === tram) {
        assert.ok(turn.state.clues.includes("box"));
        assert.ok(turn.reply.includes("One fare. Two rings."));
      }
      assert.equal(report.fallback, false, "narration fallback");
      report.pass = true;
      history.push({ input: text, reply: turn.reply });
      state = turn.state;
    } catch (error) {
      report.error =
        error.category ?? (error.code === "ERR_ASSERTION" ? error.message.split("\n")[0] : error.name);
      process.exitCode = 1;
    }
    console.log(JSON.stringify(report));
  }
}
