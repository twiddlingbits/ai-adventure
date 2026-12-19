// Synthetic requests only. Use the same vault with and without a discovered pattern.
import { gemini } from "../backend/ai/gemini.ts";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import routes from "../adventures/catalog/the-hollow-that-answers/commands.json" with { type: "json" };

const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
if (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai")
  throw Error("Local testing only.");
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
  const history = [];
  let state = initialState(cave);
  for (const input of route === "blind"
    ? ["take lamp", "light lamp", "east", "east", "wait", "east"]
    : routes[route].slice(0, 7)) {
    const turn = await play(cave, state, input, scriptedGM);
    state = turn.state;
    history.push({ input, reply: turn.reply });
  }
  if (state.room !== "vault" || state.switches.slab) throw Error("Invalid starting position");
  const result = { route, text, expected };
  const gm = gemini({
    history,
    token,
    gateway,
    reserve: async () => {
      if (++calls > cases.length) throw Error("Call limit");
    },
    observe: (metrics) => Object.assign(result, metrics),
  });
  try {
    const turn = await play(cave, state, text, {
      interpret: async (input) => (result.proposal = await gm.interpret(input)),
    });
    const transcribed = expected ? ["short", "short", "long"] : wrong;
    // The interpreter can offer alternatives, but the harness must never
    // combine two answers joined by "or" into a winning performance.
    const alternative = /\bor\b/i.test(text);
    result.pass =
      (alternative || JSON.stringify(result.proposal.beats) === JSON.stringify(transcribed)) &&
      turn.state.switches.slab === expected &&
      !turn.state.won &&
      turn.state.room === state.room &&
      turn.state.positions.stone.kind === "initial";
    result.reply = turn.reply;
  } catch (error) {
    result.error = error.category ?? error.name;
  }
  console.log(JSON.stringify(result));
  if (!result.pass) process.exitCode = 1;
}
