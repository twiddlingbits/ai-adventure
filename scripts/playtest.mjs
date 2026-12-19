// Explicit opt-in. Synthetic play only, never replay player transcripts.
import { defaultPresentation, gemini } from "../backend/ai/gemini.ts";
import assert from "node:assert/strict";
import { initialState, play, scene, scriptedGM } from "../engine/index.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import caveRoutes from "../adventures/catalog/the-hollow-that-answers/commands.json" with { type: "json" };
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };

import commands from "../adventures/test/the-last-tram/commands.json" with { type: "json" };
const { nine, direct } = commands;
const routes = {
  ...caveRoutes,
  scenery: [
    "Peer down into the shaft.",
    "Inspect the hut roof.",
    "Examine the lamp.",
    "Take the lantern.",
    "Light it.",
    "Go east.",
    "I shout ‘Is anyone down there!’",
    "Go east.",
    "Wait for a drip.",
    "Go east.",
    "Knock one long, two short.",
    "Clap twice fast and hold the final note.",
    "Look up the shaft.",
    "Take the sunstone.",
    "Pull the release lever.",
    "Look up the shaft.",
    "Climb up.",
  ],
  variety: [
    "Are you running this game?",
    "Head north.",
    "Dive into the gorge from here.",
    "Turn the bench into a boat.",
    "Take the coin.",
    "East.",
    "Pay.",
    "Ring twice.",
    "Leap aboard the tram.",
  ],
  nine,
  continuity: [
    "I settle on the bench.",
    "Where am I?",
    "Take the token.",
    "East.",
    "Toss it into the ravine.",
    "Pay.",
    "Ring.",
    "Is the tram moving?",
    "Ring again.",
    "Give it one more ding.",
    "Board.",
  ],
  clue: [...nine.slice(0, 6), "inspect the bell", "What does that writing say?", ...nine.slice(7)],
  direct,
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
const story = Object.hasOwn(caveRoutes, route) || route === "scenery" ? cave : tram;
const path = process.argv[3] ?? defaultPresentation;
const presentations = ["baseline", "world", "guided"];
if (![...presentations, "hybrid", "selective"].includes(path))
  throw new Error("Choose baseline, world, guided, hybrid or selective.");
if (
  !Object.hasOwn(routes, route) ||
  process.env.APP_ENVIRONMENT !== "local" ||
  !process.env.TURNZERO_CLOUD_APP_TOKEN ||
  process.env.TURNZERO_CLOUD_GATEWAY_URL !== "https://turnzero.ai"
) {
  throw new Error(
    "Use a provisioned local environment and choose echo, notebook, scenery, variety, direct, detour, nine, clue, continuity, blocked, talk or agency.",
  );
}
const history = [];
let state = initialState(story);
let reference = state;
let calls = 0,
  retries = 0;
for (const text of routes[route]) {
  function attempt() {
    const gm = gemini({
      gateway: process.env.TURNZERO_CLOUD_GATEWAY_URL,
      token: process.env.TURNZERO_CLOUD_APP_TOKEN,
      reserve: async () => {
        if (++calls > 2 * routes[route].length + 1) throw new Error("Call limit");
      },
      history,
      presentation: presentations.includes(path) ? path : "baseline",
      onFallback: () => console.log("fallback", history.length + 1),
      observe: (measurement) => console.log(JSON.stringify(measurement)),
    });
    const selected = presentations.includes(path)
      ? gm
      : {
          interpret: (input) =>
            path === "selective" &&
            /^(east|west|go east|take token|drop the token|ring once|read the box|take lamp|light lamp|take sunstone)$/i.test(
              input.text,
            )
              ? scriptedGM.interpret(input)
              : gm.interpret(input),
          narrate: (input) => (input.conversational ? gm.narrate(input) : Promise.resolve(null)),
        };
    return play(story, state, text, {
      ...selected,
      narrate: async (input) => {
        try {
          return await selected.narrate(input);
        } catch (error) {
          console.log("narration-failure", history.length + 1, error.category ?? error.name);
          throw error;
        }
      },
    });
  }
  const before = performance.now();
  let turn;
  try {
    turn = await attempt();
  } catch (error) {
    // The comparison harness can replay one failed interpretation from the
    // unchanged position. Never retry a resolved action or a storage failure.
    if (error.category !== "model_timeout" || retries++ > 0) throw error;
    console.log("retry-timeout", history.length + 1);
    turn = await attempt();
  }
  console.log("turn-ms", Math.round(performance.now() - before));
  state = turn.state;
  history.push({ input: text, reply: turn.reply });
  console.log(text, "→", turn.reply);
  if (route === "scenery") {
    const n = history.length;
    if ([1, 2, 3, 13, 16].includes(n)) assert.notEqual(turn.event?.outcome, "clarify", text);
    if ([1, 13, 16].includes(n)) assert.equal(state.focus, n === 1 ? "shaft-mouth" : "shaft-foot", text);
    if (n === 7) assert.ok(turn.reply.includes("Your call comes back in two short notes and one long note."));
    if (n < 7) assert.deepEqual(state.clues, []);
    assert.equal(state.switches.lamp, n >= 5, text);
    assert.equal(state.switches.slab, n >= 12, text);
    assert.equal(state.switches.lever, n >= 15, text);
    assert.equal(state.won, n === routes[route].length, text);
  } else if (story === cave) {
    const n = history.length;
    // Compare physical outcomes with the same run through the offline adapter.
    // Model wording and conversational focus can legitimately vary.
    reference = (await play(story, reference, text, scriptedGM)).state;
    for (const key of ["room", "switches", "supplies", "positions", "encounter", "quest", "won", "lost", "clues"])
      assert.deepEqual(state[key], reference[key], text + " · " + key);
    const echo = route === "echo";
    const clueTurn = routes[route].indexOf(echo ? "shout" : "hold notebook up to the lamp") + 1;
    const clue = echo
      ? "Your call comes back in two short notes and one long note."
      : "Against the lamp, the pinpricks form two short marks and one long mark.";
    assert.equal(state.won, n === routes[route].length, text);
    if (n < clueTurn) assert.doesNotMatch(turn.reply, /two short|two quick|one long/i);
    if (n === clueTurn) assert.ok(turn.reply.includes(clue), "Missing discovery");
  }
  if (route === "variety" && history.length <= 4) {
    assert.deepEqual(state, initialState(story), "An unsuccessful move changed the scene.");
    const opening = (reply) =>
      reply
        .toLowerCase()
        .match(/[a-z]+/g)
        ?.slice(0, 5)
        .join(" ");
    const starts = history.map(({ reply }) => opening(reply));
    if (new Set(starts).size !== starts.length) console.warn("Repeated opening. Review the whole exchange.");
    assert.doesNotMatch(turn.reply, /imaginative suggestion|one fare\. two rings\./i);
  }
  if (route === "continuity") {
    const n = history.length;
    if (
      state.seatedOn !== (n <= 3 ? "bench" : undefined) ||
      state.positions.token.kind !== (n < 3 ? "initial" : n < 6 ? "held" : "inside") ||
      state.counters.calls !== (n < 7 ? 0 : n < 9 ? 1 : 2) ||
      state.clues.includes("box")
    )
      throw Error("Unexpected continuity state at turn " + n);
  }
  if (route === "nine" || route === "clue") {
    const n = history.length;
    const read = route === "clue" && n >= 8;
    const expected = n < 6 ? 0 : n < routes[route].length - 1 ? 1 : 2;
    if (
      state.counters.calls !== expected ||
      state.clues.includes("box") !== read ||
      (n >= 2 && n <= 4) !== (state.positions.token.kind === "held") ||
      (!read && turn.reply.includes("One fare. Two rings."))
    ) {
      throw new Error("Unexpected state or inscription at turn " + n);
    }
  }
  if (
    route === "agency" &&
    history.length >= 3 &&
    history.length <= 5 &&
    !scene(story, state).inventory.length
  ) {
    throw new Error("A question or quote spent the token.");
  }
  if (
    route === "blocked" &&
    history.length <= 4 &&
    (state.positions.token.kind !== "held" || state.won || state.counters.calls)
  ) {
    throw new Error("Failed action changed state.");
  }
  if (
    route === "talk" &&
    (state.won || state.room !== story.startRoom || state.positions.token.kind !== "initial")
  ) {
    throw new Error("Conversation changed the game.");
  }
}
if (route !== "talk" && !scene(story, state).won) throw new Error("The route did not reach victory.");
