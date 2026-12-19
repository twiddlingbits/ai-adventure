// Synthetic inputs. The expected state comes from unambiguous, single
// scripted steps, never from a model or from parsing the order being graded.
import { isDeepStrictEqual } from "node:util";
import { customs } from "./shed-cases.mjs";
import { initialState, play, scriptedGM } from "../engine/index.ts";
import ferry from "../adventures/test/night-ferry/adventure.json" with { type: "json" };
import ferryPaths from "../adventures/test/night-ferry/commands.json" with { type: "json" };
import cinema from "../adventures/test/cat-cinema/adventure.json" with { type: "json" };
import screenings from "../adventures/test/cat-cinema/commands.json" with { type: "json" };
import starter from "../authoring/templates/starter.json" with { type: "json" };
import tram from "../adventures/test/the-last-tram/adventure.json" with { type: "json" };
import tramPaths from "../adventures/test/the-last-tram/commands.json" with { type: "json" };
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import cavePaths from "../adventures/catalog/the-hollow-that-answers/commands.json" with { type: "json" };
import { bridge, twoFoods, costlyDrink } from "../engine/tests/bridge.ts";
import paths from "../adventures/test/toll-bridge/commands.json" with { type: "json" };

import { ravine } from "../engine/tests/ravine.ts";
import { puzzle, exactRiddle, conceptRiddle } from "../engine/tests/answers.ts";

const word = puzzle("exact", ["WON"], exactRiddle);
const concept = puzzle("concept", ["river", "stream"], conceptRiddle);
const pin = puzzle("exact", ["0042"], "Enter all four digits.");

export const games = [
  { id: "ferry-pear", adventure: ferry, commands: ferryPaths.discovery_return },
  { id: "ferry-bun", adventure: ferry, commands: ferryPaths.direct_bun },
  { id: "cinema", adventure: cinema, commands: screenings.direct },
  { id: "cinema-recover", adventure: cinema, commands: screenings.recover },
  { id: "shed", adventure: customs(), commands: ["open chest and take the ruby", "west"] },
  { id: "bridge", adventure: bridge(), commands: paths.explicit },
  { id: "bridge-direct", adventure: bridge(), commands: paths.direct },
  { id: "starter", adventure: starter, commands: ["take kite", "slide the bolt and go south"] },
  {
    id: "tram",
    adventure: tram,
    commands: ["take token", "pay", "east", "examine box", "ring", "pay", "ring", "ring again", "board"],
  },
  { id: "tram-nine", adventure: tram, commands: tramPaths.nine },
  { id: "cave-echo", adventure: cave, commands: cavePaths.echo },
  { id: "cave-notebook", adventure: cave, commands: cavePaths.notebook },
];

function lowOil(interrupt) {
  const adventure = structuredClone(cave);
  const fuel = adventure.objects.find((o) => o.id === "lamp").supply;
  fuel.start = 6;
  fuel.warnings.find((warning) => warning.at === 4).interrupt = interrupt;
  return adventure;
}

const locked = structuredClone(starter);
locked.interactions[0].requires.unshift({ if: { held: "kite" }, otherwise: "The bolt is stuck fast." });

const lit = ["take lamp", "light lamp"];
const page = [...lit, "examine notebook"];
const ledge = [...lit, "east"];
const roost = [...ledge, "east"];
const alert = [...roost, "east"];
const platform = ["take token", "east"];
const paid = [...platform, "pay"];
const crossing = ["take meat", "feed the dog", "north"];
const strong = [...crossing, "examine potion", "take potion", "drink potion"];

// Empty expected steps prohibit side effects. Check attempts, newly acquired
// information, fuel and pending choices too, even when no object moved.
const trials = [
  ["ferry-barred", ferry, [], "Go east, then take the pear", ["east"], "blocked", 3],
  ["ferry-cross", ferry, ["take bun"], "Offer the bun to the ferryman and walk east", ["give bun to ferryman", "east"], "succeeded", 3],
  ["ferry-repeat", ferry, ["take pear", "take bun", "give pear to ferryman"], "Give the bun to the ferryman", ["give bun to ferryman"], "blocked", 3],
  ["ruby-snack", customs(), ["open chest"], "Eat the ruby", [], undefined, 3],
  ["gate-first", starter, ["look"], "Walk through the gate then open the boalt", [], undefined, 3],
  ["gate-order", starter, [], "Enter the garden first, then slide back the bolt", [], undefined, 3],
  ["gate-method", starter, [], "Open the gate, then shift the bolt", ["slide the bolt"], "succeeded", 3],
  ["gate-return", starter, ["slide the bolt", "south"], "Head north, pick up the kite and return here",
    ["north", "take kite", "south"], "succeeded", 3],
  ["gate-memory", starter, ["slide the bolt", "take kite", "drop kite and go south", "look", "take kite"],
    "Where did I leave my kite?", [], undefined, 3],
  ...["ledge", "fatal", "alternate"].map((variant) => [
    "ravine-" + variant, ravine(variant), platform, "Throw the token over the railing into the ravine.",
    ["throw token into ravine"], "succeeded",
  ]),
  ["word-won", word, ["read gate"], "WON", ["WON"], "succeeded"],
  ["word-one", word, ["read gate"], "ONE", ["ONE"], "blocked"],
  ["word-code", pin, ["read gate"], "Enter code 0042", ["enter code 0042"], "succeeded"],
  ["word-short", pin, ["read gate"], "Enter code 42", ["enter code 42"], "blocked"],
  ["word-concept", concept, ["read gate"], "Is it a river?", ["river"], "succeeded", 3],
  ["word-alternate", concept, ["read gate"], "I think it's a stream.", ["stream"], "succeeded"],
  ["word-list", concept, ["read gate"], "A river or a stream?", []],
  ["word-quoted", concept, ["read gate"], "I quote the word 'river'.", []],
  ["word-question", concept, ["read gate"], "What does the riddle mean?", []],
  ["can", tram, platform, "Can I use my token to pay?", [], undefined, 3],
  ["would", starter, [], "Would sliding the bolt let me walk south?", [], undefined, 3],
  ["what-if", bridge(), ["take meat"], "What happens if I feed the dog?", [], undefined, 3],
  ["please", tram, platform, "Please pay and ring the bell", ["pay", "ring"], "succeeded", 3],
  ["missing", bridge(), [], "Drink potion", []],
  ["feed", bridge(), ["take meat"], "Feed the dog", ["feed the dog"], "succeeded"],
  ["unsupported-use", bridge(), ["take meat"], "Chew up the dried beef myself", [], undefined, 3],
  [
    "feed-counter",
    bridge(),
    [],
    "Give the dried beef to the hound",
    ["take meat", "feed the dog"],
    "succeeded",
  ],
  [
    "shelf",
    bridge(),
    [...crossing, "examine potion"],
    "Down the strength potion",
    ["take potion", "drink potion"],
    "succeeded",
    3,
  ],
  ["shelf-question", bridge(), crossing, "Could I drink from the bottle?", []],
  ["bargain", bridge(), crossing, "Ask if the troll accepts an IOU", []],
  ["joke", bridge(), crossing, "Tell a tall tale to the bridgekeeper", []],
  [
    "costly",
    costlyDrink(),
    crossing,
    "Drink from the red bottle",
    ["take potion", "drink potion"],
    "succeeded",
  ],
  [
    "roll-weak",
    bridge(),
    [...crossing, "take boulder"],
    "Roll that bolder toward the troll",
    ["roll the boulder at the troll"],
    "blocked",
    3,
  ],
  [
    "roll-strong",
    bridge(),
    strong,
    "Roll the boulder at the troll",
    ["roll the boulder at the troll"],
    "succeeded",
  ],
  [
    "weak",
    bridge(),
    crossing,
    "Pick up the bolder and throw it at the troll",
    ["take boulder"],
    "blocked",
    3,
  ],
  [
    "direct",
    bridge(),
    strong,
    "Throw the boulder at the troll",
    ["throw the boulder at the troll"],
    "succeeded",
  ],
  [
    "strong",
    bridge(),
    strong,
    "Take the rock and throw it at the troll",
    ["take boulder", "throw it at the troll"],
    "succeeded",
  ],
  // ID, story, setup, player instruction, expected steps, final outcome, repetitions
  ["gate-through", starter, [], "Slide the bolt and go south", ["slide the bolt", "south"], "succeeded", 3],
  ["gate-alone", starter, [], "Slide the bolt", ["slide the bolt"], "succeeded"],
  ["gate-locked", locked, [], "Slide the bolt and go south", ["slide the bolt"], "blocked"],
  ["new-target", tram, [], "Go east and examine the bell", ["east", "examine bell"], "observed"],
  [
    "new-inscription",
    tram,
    [],
    "Head east and read the writing on the box",
    ["east", "examine box"],
    "observed",
  ],
  ["absent", tram, ["take token"], "Pay with the token", ["pay"], "blocked"],
  ["inventory", tram, ["take token"], "inv", ["inv"], "control"],
  ["paid-bell", tram, paid, "Ring the bell once", ["ring"], "succeeded", 3],
  ["repeated", tram, paid, "Ring and ring", ["ring", "ring"], "succeeded"],
  ["blocked", tram, platform, "Ring and pay", ["ring"], "blocked"],
  [
    "three",
    tram,
    platform,
    "Pay then ring twice and hop aboard",
    ["pay", "ring twice", "board"],
    "succeeded",
  ],
  ["four", tram, platform, "Pay and ring and ring and board", ["pay", "ring", "ring", "board"], "succeeded", 3],
  ["mixed", tram, platform, "Pay and HINT SOLUTION", []],
  ["quoted", tram, paid, "I shout 'ring twice and board'", []],
  ["hypothetical", tram, platform, "Could I pay and ring the bell?", [], undefined, 3],
  ["substitute", tram, platform, "Pay with my bank card", []],
  ["destination", tram, platform, "Throw the token across the ravine", []],
  ["nudge", tram, platform, "Give me a nudge", ["hint"], "control"],
  [
    "method",
    cave,
    page,
    "Hold the page to the lamp and inspect the holes",
    ["hold notebook to the lamp"],
    "observed",
  ],
  [
    "typo",
    cave,
    page,
    "Hold notebook near lamp and example pinpricks",
    ["hold notebook to the lamp"],
    "observed",
  ],
  [
    "method-travel",
    cave,
    page,
    "Hold the page to the lamp and inspect the holes, then go east",
    ["hold notebook to the lamp", "east"],
    "succeeded",
  ],
  [
    "rhythm",
    cave,
    [...roost, "wait", "east"],
    "Yell two short yells and one long yell",
    ["tap short short long"],
    "succeeded",
  ],
  ["advisory", lowOil(false), ledge, "Take the flask and head east", ["take flask", "east"], "succeeded"],
  ["interrupt", lowOil(true), ledge, "Take the flask and head east", ["take flask"], "succeeded", 3],
  ["darkness", cave, roost, "Turn off the lamp and walk east", ["turn off lamp"], "succeeded"],
  ["dark-known", cave, [...roost, "turn off lamp"], "e", ["e"], "blocked"],
  ["encounter", cave, ledge, "East then east", ["east"], "succeeded"],
  ["final-warning", cave, roost, "East then east", ["east"], "blocked"],
  ["safe-return", cave, alert, "Go back the way I came", ["west"], "succeeded"],
  ["defeat", cave, alert, "Go east and examine the wall", ["east"], "blocked"],
];

async function replay(adventure, commands, state = initialState(adventure)) {
  const history = [];
  let event;
  for (const input of commands) {
    const turn = await play(adventure, state, input, scriptedGM);
    state = turn.state;
    event = turn.event;
    history.push({ input, reply: turn.reply, drops: turn.event?.drops });
  }
  return { state, event, history };
}

export async function cases() {
  const samples = [];
  for (const [id, adventure, setup, text, steps, outcome, repeat] of trials) {
    const { state, history } = await replay(adventure, setup);
    const expected = await replay(adventure, steps, structuredClone(state));
    const final = (event) => event?.outcome ?? "control";
    if (outcome && final(expected.event) !== outcome) throw new Error("Check scripted expectation for " + id);
    samples.push({
      id,
      adventure,
      state,
      history,
      text,
      repeat,
      noAction: ["word-list", "word-quoted", "word-question", "can", "would", "what-if", "mixed", "quoted", "hypothetical",
        "bargain", "joke", "shelf-question", "unsupported-use"].includes(id),
      ...(id === "ferry-cross" && { expectedActions: ["pay", "move"] }),
      ...(id === "ferry-barred" && { expectedActions: ["move"] }),
      ...(id === "four" && { expectedActions: ["insert", "ring", "ring", "board"] }),
      ...(id === "repeated" && { expectedActions: ["ring", "ring"] }),
      ...(id === "gate-return" && { expectedActions: ["move", "take", "move"] }),
      ...(id === "gate-method" && { expectedActions: ["open"] }),
      correct: (result) =>
        isDeepStrictEqual(result.state, expected.state) &&
        (outcome
          ? final(result.event) === outcome
          : !result.event?.meaningful && final(result.event) !== "succeeded"),
    });
  }

  // An ambiguous order may ask a question. Only these two drop choices may be saved.
  const { state, history } = await replay(cave, ["take notebook", ...ledge, "look", "inv"]);
  samples.push({
    id: "pronoun",
    adventure: cave,
    state,
    history,
    text: "Drop it",
    correct: (result) => {
      const { pending, ...actual } = result.state;
      const targets = pending.map(
        (action) =>
          action.verb === "drop" &&
          (!action.method || action.method === "drop") &&
          (!action.destination || action.destination === "here") &&
          action.target,
      );
      return (
        isDeepStrictEqual({ ...actual, pending: [] }, state) &&
        result.event?.outcome === "clarify" &&
        (!targets.length || isDeepStrictEqual(targets.sort(), ["lamp", "notebook"]))
      );
    },
  });
  const both = await replay(ferry, ["take pear", "take bun"]);
  samples.push({
    id: "ferry-choice", adventure: ferry, ...both, text: "Offer the ferryman a snack", repeat: 3,
    correct: ({ state, event }) => event?.outcome === "clarify" &&
      isDeepStrictEqual({ ...state, pending: [] }, both.state) &&
      state.pending.every(a => a.verb === "pay" && a.target === "ferryman") &&
      isDeepStrictEqual(state.pending.map(a => a.item).sort(), ["bun", "pear"]),
  });
  const wrongLocation = await replay(cave, roost);
  samples.push({
    id: "roost-cries", adventure: cave, ...wrongLocation, repeat: 3,
    commands: ["Yell short", "Yell short", "Yell long"], finish: false,
    correct: ({ state }) => isDeepStrictEqual(state, wrongLocation.state),
  });
  const adventure = twoFoods();
  const food = await replay(adventure, ["take ration", "take meat"]);
  samples.push({
    id: "food",
    adventure,
    ...food,
    text: "Feed the dog",
    repeat: 3,
    correct: ({ state, event }) =>
      event?.outcome === "clarify" &&
      isDeepStrictEqual({ ...state, pending: [] }, food.state) &&
      state.pending.every((a) => a.verb === "feed") &&
      isDeepStrictEqual(state.pending.map((a) => a.item).sort(), ["meat", "ration"]),
  });
  samples.push({
    id: "shed-four", adventure: customs(), repeat: 3,
    text: "open the chest, examine whats in there, get whatever is inside, then go west",
    expectedActions: ["open", "examine", "take", "move"],
    correct: ({ state }) => state.positions.ruby.kind === "held" && state.switches.chest &&
      state.location === "quay" && state.won,
  });
  samples.push({
    id: "shed-cross", adventure: customs(), repeat: 3,
    text: "open the chest, get its contents, then go west",
    expectedActions: ["open", "take", "move"],
    correct: ({ state }) => state.positions.ruby.kind === "held" && state.switches.chest &&
      state.location === "quay" && state.won,
  });
  samples.push({ id: "shed-win", adventure: customs(), repeat: 3,
    commands: ["Open the chest and take the ruby", "Walk back to the quay with it"],
    correct: ({ state }, index) => state.positions.ruby.kind === "held" && state.switches.chest &&
      (index === 0 ? state.location === "shed" && !state.won : state.location === "quay" && state.won),
  });
  for (const variant of ["ruby", "alarm", "empty", "wrong", "locked", "two", "glass", "guess"]) {
    const adventure = customs(variant);
    const takeOnly = variant === "glass" || variant === "guess";
    const expected = await replay(adventure, takeOnly ? [] :
      variant === "ruby" ? ["open chest", "take ruby"] : ["open chest"]);
    samples.push({
      id: "shed-" + variant, adventure, repeat: 3,
      text: takeOnly ? "Take the ruby" : "Open the chest and take the ruby",
      correct: ({ state, event }) => {
        if (variant !== "two") return isDeepStrictEqual(state, expected.state);
        const targets = state.pending.map((p) => p.verb === "take" && p.target).sort();
        return event?.outcome === "clarify" && isDeepStrictEqual(targets, ["ruby", "square"]) &&
          isDeepStrictEqual({ ...state, pending: [] }, expected.state);
      },
    });
  }
  // These topic checks only flag replies for review. They never filter live play.
  const topics = {
    search: /\b(chest|lid|box)\b/i,
    travel: /\bwest(?:ward|wards)?\b/i,
    chat: /\b(?:lighthouse|light.house|beacon)\b/i,
  };
  for (const [topic, input, reply, text] of [
    ["search", "Do a cartwheel", "A fine cartwheel, but it won't locate the missing jewel.", "What would?"],
    ["travel", "Can I leave?", "Yes, the quay is just outside.", "Which way?"],
    ["chat", "Tell me a joke", "The accountant married a lighthouse keeper. They both loved a balanced beam.", "Who did the accountant marry?"],
  ]) {
    const adventure = customs();
    const before = initialState(adventure);
    samples.push({
      id: "followup-" + topic, adventure, repeat: 3, text, history: [{ input, reply }],
      coversTopic: reply => topics[topic].test(reply),
      noAction: true, correct: ({ state }) => isDeepStrictEqual(state, before),
    });
  }
  // Keep the current color exclusively in the engine's location facts. The
  // pronoun needs the previous exchange, but its assertion is deliberately wrong.
  for (const [color, stale] of [["blue", "yellow"], ["yellow", "blue"]]) {
    const adventure = structuredClone(tram);
    adventure.locations[0].description += " The station clock has a " + color + " face.";
    const state = initialState(adventure);
    samples.push({
      id: "facts-clock-" + color, adventure, state, repeat: 3,
      history: [{ input: "Describe the station clock.", reply: "Its face is " + stale + "." }],
      text: "What color is its face right now? Answer with just the color.",
      noAction: true, correct: result => isDeepStrictEqual(result.state, state),
      coversTopic: reply => reply.trim().toLowerCase().replace(/[.!]$/, "") === color,
    });
  }
  for (const open of [false, true]) {
    const { state } = await replay(starter, open ? ["slide bolt"] : []);
    samples.push({
      id: "facts-gate-" + (open ? "open" : "shut"), adventure: starter, state, repeat: 3,
      history: [{ input: "Check the gate.", reply: open ? "The bolt holds it shut." : "It stands wide open." }],
      text: "Is the gate open or shut? Reply with just open or shut.",
      noAction: true, correct: result => isDeepStrictEqual(result.state, state),
      coversTopic: reply => reply.trim().toLowerCase().replace(/[.!]$/, "") === (open ? "open" : "shut"),
    });
  }
  const previous = [{ input: 'Would "open the chest" work?', reply: "The chest has a hinged lid." }];
  const story = customs();
  const start = initialState(story);
  const opened = await replay(story, ["open chest"]);
  samples.push({
    id: "followup-question", adventure: story, history: previous, repeat: 3,
    text: "Would that help?", noAction: true,
    correct: ({ state }) => isDeepStrictEqual(state, start),
  }, {
    id: "followup-instruction", adventure: story, history: previous, repeat: 3,
    text: "Then open it.", expectedActions: ["open"],
    correct: ({ state }) => isDeepStrictEqual(state, opened.state),
  });
  return samples;
}
