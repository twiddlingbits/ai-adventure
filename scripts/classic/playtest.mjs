// Explicit opt-in. Synthetic play only, never replay player transcripts.
import { liveMaster } from "./live-master.mjs";
import assert from "node:assert/strict";
import { initialState, play, scene } from "../../engine/classic/index.ts";
import { replay, cavePaths } from "./eval-replay.mjs";
import cave from "../../adventures/classic/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import caveRoutes from "../../adventures/classic/catalog/the-hollow-that-answers/tests/commands.json" with { type: "json" };
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };
import commands from "../../adventures/classic/test/the-last-tram/tests/commands.json" with { type: "json" };

const { echo, notebook, treasures, scenery } = caveRoutes;
const { variety, nine, continuity, clue, direct, live_detour: detour, blocked, talk, agency } = commands;
const routes = { echo, notebook, treasures, scenery, variety, nine, continuity, clue, direct, detour, blocked, talk, agency };
const route = process.argv[2];
const story = Object.hasOwn(caveRoutes, route) ? cave : tram;
if (!Object.hasOwn(routes, route) || process.argv[3])
  throw Error("Choose one route: " + Object.keys(routes).join(", "));
if (cavePaths[route]) assert.equal(cavePaths[route].length, routes[route].length);
const history = [];
let state = initialState(story);
let reference = state;
let calls = 0;
for (const text of routes[route]) {
  const gm = liveMaster({
    history,
    reserve: async () => {
      if (++calls > 6 * routes[route].length) throw new Error("Call limit");
    },
    onFallback: () => console.log("fallback", history.length + 1),
    observe: (measurement) => console.log(JSON.stringify(measurement)),
  });
  const before = performance.now();
  const turn = await play(story, state, text, gm);
  console.log("turn-ms", Math.round(performance.now() - before));
  state = turn.state;
  history.push({ input: text, reply: turn.reply });
  console.log(text, "→", turn.reply);
  if (route === "scenery") {
    const n = history.length;
    if ([1, 2, 3, 13, 16].includes(n)) assert.notEqual(turn.event?.outcome, "clarify", text);
    if ([1, 13, 16].includes(n)) assert.equal(state.focus, n === 1 ? "shaft-mouth" : "shaft-foot", text);
    if (n === 7) assert.ok(state.clues.includes("action:call"));
    if (n < 7) assert.deepEqual(state.clues, []);
    assert.equal(state.properties["lamp.on"], n >= 5, text);
    assert.equal(state.properties["slab.open"], n >= 12, text);
    assert.equal(state.properties["lever.pulled"], n >= 15, text);
    assert.equal(state.won, n === routes[route].length, text);
  } else if (story === cave) {
    const n = history.length;
    // Compare physical outcomes with a separate recorded path by turn number.
    // Model wording and conversational focus can legitimately vary.
    reference = (await replay(story, [cavePaths[route][n - 1]], reference)).state;
    for (const key of ["location", "properties", "positions", "encounter", "revealedObjectives", "won", "lost", "clues"])
      assert.deepEqual(state[key], reference[key], text + " · " + key);
    const echo = route === "echo";
    const clueTurn = route === "notebook" ? 3 : 4;
    const clue = echo ? "action:call" : "action:backlight";
    assert.equal(state.won, n === routes[route].length, text);
    if (n < clueTurn) assert.doesNotMatch(turn.reply, /two short|two quick|one long/i);
    if (n === clueTurn) {
      assert.ok(state.clues.includes(clue), "Missing discovery");
      console.log("Review the evidence for two short then one long, with no unsolicited solution.");
    }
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
      (state.location === "bench-seat") !== (n <= 3) ||
      state.positions.token.kind !== (n < 3 ? "initial" : n < 6 ? "held" : "offstage") ||
      state.properties["bell.ringCount"] !== (n < 7 ? 0 : n < 9 ? 1 : 2) ||
      state.clues.includes("box")
    )
      throw Error("Unexpected continuity state at turn " + n);
  }
  if (route === "nine" || route === "clue") {
    const n = history.length;
    const read = route === "clue" && n >= 8;
    const expected = n < 6 ? 0 : n < routes[route].length - 1 ? 1 : 2;
    if (
      state.properties["bell.ringCount"] !== expected ||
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
    (state.positions.token.kind !== "held" || state.won || state.properties["bell.ringCount"])
  ) {
    throw new Error("Failed action changed state.");
  }
  if (
    route === "talk" &&
    (state.won || state.location !== story.startingLocation || state.positions.token.kind !== "initial")
  ) {
    throw new Error("Conversation changed the game.");
  }
}
if (route !== "talk" && !scene(story, state).won) throw new Error("The route did not reach victory.");
