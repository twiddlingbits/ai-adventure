// Explicit opt-in. Synthetic play only, never replay player transcripts.
import { gemini } from "../backend/ai/gemini.ts";
import { initialState, play, scene, scriptedGM } from "../engine/index.ts";
import story from "../adventures/the-last-tram/adventure.json" with { type: "json" };

const routes = {
  direct: [
    "Fish the coin out from under the bench.",
    "Head out to the platform.",
    "Inspect the box.",
    "Pay with the brass token.",
    "Ring the bell twice.",
    "Hop aboard.",
  ],
  detour: [
    "go east",
    "ring the bell",
    "try to board",
    "back inside",
    "take the token",
    "drop it",
    "pick up the coin",
    "walk outside",
    "drop the token",
    "recover it",
    "read the box",
    "insert my token",
    "ring once",
    "west",
    "east",
    "another ding",
    "get on the tram",
  ],
  blocked: ["take token", "pay now", "east", "board", "pay", "ring twice", "board"],
  talk: ["I shout across the ravine that I've forgotten my fare.", "Do they take credit cards?"],
  agency: [
    "take the coin",
    "go east",
    "Could I pay?",
    "If I paid, what would happen?",
    "I say ‘pay’",
    "Pay now",
    "Give it two dings",
    "hop aboard",
  ],
};
const route = process.argv[2];
const path = process.argv[3] ?? "full";
if (!["full", "hybrid", "selective"].includes(path)) throw new Error("Choose full, hybrid or selective.");
if (
  !Object.hasOwn(routes, route) ||
  process.env.APP_ENVIRONMENT !== "local" ||
  !process.env.TURNZERO_CLOUD_APP_TOKEN ||
  process.env.TURNZERO_CLOUD_GATEWAY_URL !== "https://turnzero.ai"
) {
  throw new Error("Use a provisioned local environment and choose direct, detour, blocked, talk or agency.");
}
const history = [];
let state = initialState(story);
let calls = 0;
for (const text of routes[route]) {
  const gm = gemini({
    gateway: process.env.TURNZERO_CLOUD_GATEWAY_URL,
    token: process.env.TURNZERO_CLOUD_APP_TOKEN,
    reserve: async () => {
      if (++calls > 2 * routes[route].length) throw new Error("Call limit");
    },
    history,
    observe: (measurement) => console.log(JSON.stringify(measurement)),
  });
  const selected =
    path === "full"
      ? gm
      : {
          interpret: (input) =>
            path === "selective" &&
            /^(east|west|go east|take token|drop the token|ring once|read the box)$/i.test(input.text)
              ? scriptedGM.interpret(input)
              : gm.interpret(input),
          narrate: (input) => (input.conversational ? gm.narrate(input) : Promise.resolve(null)),
        };
  const before = performance.now();
  const turn = await play(story, state, text, selected);
  console.log("turn-ms", Math.round(performance.now() - before));
  state = turn.state;
  history.push({ input: text, reply: turn.reply });
  console.log(text, "→", turn.reply);
  if (
    route === "agency" &&
    history.length >= 3 &&
    history.length <= 5 &&
    !scene(story, state).inventory.length
  ) {
    throw new Error("A question or quote spent the token.");
  }
  if (route === "blocked" && history.length <= 4 && (state.fare.kind !== "held" || state.won || state.rings)) {
    throw new Error("Failed action changed state.");
  }
  if (route === "talk" && (state.won || state.room !== story.startRoom || state.fare.kind !== "initial")) {
    throw new Error("Conversation changed the game.");
  }
}
if (route !== "talk" && !scene(story, state).won) throw new Error("The route did not reach victory.");
