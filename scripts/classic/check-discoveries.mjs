import { catalogJSON } from "../../backend/shared/adventure-folder.mjs";
// Synthetic turns only. Grade state and literal quotations automatically.
// Read replies for meaning, specificity and variety using authoring/classic/PRINCIPLES.md.
import assert from "node:assert/strict";
import { play } from "../../engine/classic/index.ts";
import { action, operations } from "../../tests/classic/engine/operations.ts";
import { replay, lit, ledge, roost, takeLamp, east, west, wait, rhythm } from "./eval-replay.mjs";
import { liveMaster } from "./live-master.mjs";
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };

const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");

const live = process.argv.includes("--live");

const carried = [...roost, wait, east, ["tap short short long", rhythm], ["take stone", action("take", "stone")]];
const home = [...carried, west, wait, west, west];
const backlight = action("backlight", "notebook");
const call = action("call", "drip");
const walk = action("move", "east");
const whistle = action("whistle", "pool-mouth");
const readBox = action("examine", "box");
const lowOil = structuredClone(cave);
lowOil.objects[0].properties.fuel.initial = 8;
const cases = [
  [cave, [takeLamp], "Spark up my lamp", [action("light", "lamp")], { lit: true }],
  [cave, [], "Hold the page up to the lamp", [backlight], { clues: [] }],
  [
    cave,
    lit,
    "Study the holes with the lamp behind the page",
    [backlight],
    { clues: ["action:backlight"] },
  ],
  [
    cave,
    lit,
    "Backlight the notebook then walk east",
    [backlight, walk],
    { location: "ledge", clues: ["action:backlight"] },
  ],
  [cave, ledge, "Give a yell!", [call], { clues: ["action:call"] }, "Call out again"],
  [
    cave,
    ledge,
    "I shout to lure the creatures out of the passage",
    [call],
    { clues: ["action:call"], flock: "roost" },
  ],
  [cave, ledge, "Shout and go east", [call, walk], { location: "roost", clues: ["action:call"] }],
  [
    cave,
    [...lit, ["take notebook", action("take", "notebook")], east],
    "Backlight the notebook and call out",
    [backlight, call],
    { clues: ["action:backlight", "action:call"] },
  ],
  [cave, ledge, "east", [], { location: "roost" }],
  [cave, roost, "Wait for a drip", [action("wait")], { covered: true }],
  [
    cave,
    roost,
    "Yell down the tunnel toward the pool",
    [whistle],
    { flock: "pool" },
  ],
  [cave, roost, "Whistle south", [whistle], { flock: "pool" }],
  [cave, roost, "Yell toward the ledge", null, { flock: "roost" }],
  [tram, [east], "Read the writing on the box", [readBox], { clues: ["box"] }],
  [
    tram,
    [east],
    "Read the box then go west",
    [readBox, action("move", "west")],
    { clues: ["box"], location: "waiting-room" },
  ],
  [cave, roost, "Listen", null, { flock: "roost" }],
  [cave, [...roost, east], "Listen closely", null, { flock: "roost" }],
  [lowOil, carried, "west", [], { fuel: 0, location: "roost", lit: false }],
  [lowOil, home.slice(0, -1), "Go west for oil", [action("move", "west")], { location: "hut", won: false }],
  [lowOil, home, "Refill my lamp at the drum", [action("refill", "reservoir")], { won: false, fuel: 20 }],
  [lowOil, home, "Sign the register", [action("sign", "register")], { won: true, score: 10 }],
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
for (const [story, path, first, steps, require, repeat] of checks) {
  let { state, history } = await replay(story, path);
  for (const text of [first, repeat].filter(Boolean)) {
    const report = { text, fallback: false, ...(!live && { mode: "wording not checked" }) };
    try {
      const expected = live && steps ? (await play(story, state, text, operations(...steps))).state : state;
      const gm = live
        ? liveMaster({
            observe: ({ phase, ms }) => {
              report[phase] = ms;
            },
            retryInterpretation: true,
            history,
            reserve: async () => {
              if (++calls > 6 * (checks.length + 1)) throw Error("Call limit");
            },
            onFallback: () => {
              report.fallback = true;
            },
          })
        : operations(...(steps ?? []));
      const turn = await play(story, state, text, gm);
      report.reply = turn.reply;
      if (live || !steps) {
        for (const key of ["clues", "location", "properties", "encounter", "positions"])
          assert.deepEqual(turn.state[key], expected[key], key);
      }
      const s = turn.state;
      const actual = {
        lit: s.properties["lamp.on"],
        clues: s.clues,
        flock: s.positions.stonewings?.location ?? story.objects.find(o => o.id === "stonewings")?.startingLocation,
        location: s.location,
        covered: s.encounter?.covered,
        won: s.won,
        fuel: s.properties["lamp.fuel"],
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
