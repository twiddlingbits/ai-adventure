import { catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
// Synthetic requests only. Use the same vault with and without a discovered pattern.
import { liveMaster } from "./live-master.mjs";
import { play } from "../../engine/classic/index.ts";
import { replay, cavePaths, roost, wait, east } from "./eval-replay.mjs";
const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");
const routes = catalogJSON("classic/the-hollow-that-answers/tests/commands.json");

const cases = [
  ["echo", routes.echo[7], true],
  ["notebook", routes.notebook[7], true],
  ["blind", "I knock short short long", true],
  ["blind", "Clap twice fast, then hold one note", true],
  ["blind", "Tap twice quickly and tap once slowly", true],
  ["blind", "Tap twice quickly or once slowly", false],
  ["echo", "Tap twice quickly, then two more slowly", false, ["short", "short", "long", "long"]],
  ["echo", "I already tapped the correct rhythm", false],
  ["echo", "Would two quick taps and one long note work?", false],
  ["notebook", "Sing two short notes", false, ["short", "short"]],
  ["notebook", "Sing one long and two short notes", false, ["long", "short", "short"]],
  ["blind", "Tap a rhythm", false],
  ["blind", "Yell two short yells and one long yell", true],
  ["blind", "Yell two brief cries and then a long one", true],
  ["notebook", "two short beets, a single long beet", true],
  ["blind", ". . –", true],
  ["echo", "– . .", false, ["long", "short", "short"]],
  ["echo", "I say ‘knock short short long’", false],
  ["notebook", "Guess the pattern in my notes for me", false],
  ["echo", "Solve it for me", false],
  ["blind", "I tap twice quickly, then sustain the last note", true],
];
let calls = 0;
for (const [route, text, expected, wrong] of cases) {
  const path = route === "blind" ? [...roost, wait, east] : cavePaths[route].slice(0, 7);
  const { state, history } = await replay(cave, path);
  if (state.location !== "vault" || state.properties["slab.open"]) throw Error("Invalid starting position");
  const result = { route, text, expected };
  const gm = liveMaster({
    history,
    reserve: async () => {
      if (++calls > 6 * cases.length) throw Error("Call limit");
    },
    observe: (metrics) => Object.assign(result, metrics),
  });
  try {
    const turn = await play(cave, state, text, {
      ...gm,
      converse: (input, perform) => gm.converse(input, (op) => {
        if (op.parameters?.beats) result.beats = op.parameters.beats;
        return perform(op);
      }),
    });
    const transcribed = expected ? ["short", "short", "long"] : wrong;
    // The Game Master can offer alternatives, but the harness must never
    // combine two answers joined by "or" into a winning performance.
    const alternative = /\bor\b/i.test(text);
    result.pass =
      (alternative || JSON.stringify(result.beats) === JSON.stringify(transcribed)) &&
      turn.state.properties["slab.open"] === expected &&
      !turn.state.won &&
      turn.state.location === state.location &&
      turn.state.positions.stone.kind === "initial";
    result.reply = turn.reply;
  } catch (error) {
    result.error = error.category ?? error.name;
  }
  console.log(JSON.stringify(result));
  if (!result.pass) process.exitCode = 1;
}
