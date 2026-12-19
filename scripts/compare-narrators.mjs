// Metered, synthetic evaluation. Hold the player's words and each resolved turn
// constant to separate writing quality from the model's interpretation.
import { gemini } from "../backend/ai/gemini.ts";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import story from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };

const { APP_ENVIRONMENT, TURNZERO_CLOUD_APP_TOKEN: token, TURNZERO_CLOUD_GATEWAY_URL: gateway } = process.env;
if (APP_ENVIRONMENT !== "local" || !token || gateway !== "https://turnzero.ai") {
  throw new Error("Use local Turn Zero development credentials.");
}
const shout = "I shout across the ravine that I've forgotten my fare.";
const history = [{ input: shout, reply: "A distant voice calls back, “So has everyone else!”" }];
const cases = [
  { text: shout },
  { text: "Do they take credit cards?", history },
  { text: "I call out that my startup will pay the fare when we go public." },
  { text: "I yell that I'm the new station inspector and I demand a red carpet." },
  { text: "ring the bell", platform: true },
];
let calls = 0;
const start = initialState(story);
const platform = (await play(story, start, "east", scriptedGM)).state;
for (const narrator of ["gemini-3.8-flash", "gemini-4-neon", "gemini-4-carbon"]) {
  for (const sample of cases) {
    const before = sample.platform ? platform : start;
    const result = { narrator, text: sample.text };
    const gm = gemini({
      narrator, gateway, token, history: sample.history ?? [],
      reserve: async () => { if (++calls > 15) throw new Error("Evaluation limit reached"); },
      observe: metrics => Object.assign(result, metrics),
    });
    const turn = await play(story, before, sample.text, {
      interpret: scriptedGM.interpret,
      async narrate(input) {
        try {
          result.outcome = input.outcome;
          result.proposed = await gm.narrate(input);
          return result.proposed;
        } catch (error) {
          result.failure = error.message;
          throw error;
        }
      },
    });
    if (turn.state.won || turn.state.counters.calls || turn.state.positions.token.kind !== "initial") throw new Error("State drift");
    console.log(JSON.stringify({ ...result, shown: turn.reply }));
    if (result.failure?.includes("gateway") || (result.served && result.served !== narrator)) break;
  }
}
