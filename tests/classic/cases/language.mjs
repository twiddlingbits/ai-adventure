import { hasCatalog, catalogJSON } from "../../../backend/shared/adventure-folder.mjs";
// Synthetic choices. Keep the expected calls and the rest of the solution out of history.
import { isDeepStrictEqual } from "node:util";
import { play } from "../../../engine/classic/index.ts";
import { action } from "../engine/operations.ts";
import { operation } from "../../../backend/classic/ai/callable.ts";
import { replay, ledge, west, takeToken, platform, pay, ring, twice } from "../../../scripts/classic/eval-replay.mjs";
import shed from "../../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
import bees from "../../../adventures/classic/test/telling-the-bees/adventure.json" with { type: "json" };
import smoke from "../../../adventures/classic/test/telling-the-bees/tests/smoke.case.json" with { type: "json" };
import ferry from "../../../adventures/classic/test/night-ferry/adventure.json" with { type: "json" };
import tram from "../../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };
import kite from "../../../authoring/classic/templates/starter.json" with { type: "json" };

const cave = hasCatalog() ? catalogJSON("classic/the-hollow-that-answers/adventure.json") : undefined;

const returnTrip = smoke.turns.slice(0, smoke.turns.findIndex(t => t.replies?.[0]?.call?.arguments.verb === "put"))
  .map(t => [t.text, ...(t.replies ?? []).filter(r => r.call)
    .map(r => operation({ name: r.call.name, args: r.call.arguments }))]);
const oils = [...ledge, ["take flask", action("take","flask")], west];
const house = id => action("put", id, { parameters: { item: "swarm" } });
const housed = [...returnTrip, ["put them in the straw hive", house("straw-hive")]];
const knock = action("knock", "straw-hive", { parameters: { count: 3 } });
const heard = [...housed, ["knock three times", knock]];
const paid = [...platform, pay];
const rows = [
  ...(cave ? [
    ["flask", cave, oils, "Refill the lamp from the flask", action("pour","flask")],
    ["long", cave, oils, "Tip the contents of the small oil bottle into my light", action("pour","flask")],
    ["drum", cave, oils, "Top up my light from the big drum", action("refill","reservoir")],
  ] : []),
  ["typo", kite, [], "slied the boalt", action("open","gate")],
  ["compound", kite, [], "Unfasten the gate and head through it", action("open","gate"), action("move","south")],
  ["straw", bees, returnTrip, "Put the bees into the straw hive", house("straw-hive")],
  ["painted", bees, returnTrip, "Into the white one with them", house("painted-hive")],
  ["knocks", bees, housed, "Give their straw home three raps with the key", knock],
  ["news", bees, heard, "Let them know old Tam passed away last night", action("tell","straw-hive")],
  ["greeting", bees, heard, "Say good morning to the bees"],
  ["pronoun", tram, [...paid, ring], "Give it another ding", ring[1]],
  ["blocked", tram, platform, "Sound the bell", ring[1]],
];
const pickup = returnTrip.findIndex(([, step]) => step?.verb === "take" && step.target === "swarm");
const calm = returnTrip.slice(0, pickup);
const loaded = returnTrip.slice(0, pickup + 1);
const drop = action("drop", "basket", { method: "drop", destination: "here" });
const jewelry = structuredClone(shed);
jewelry.locations[0].description = "The quay is west of the customs shed.";
Object.assign(jewelry.objects[0], { portable: true, name: "Jewelry box", aliases: ["box", "lid"],
  examination: "A lacquered box with a hinged lid." });
const carried = [["take the box", action("take", "chest")]];
const containers = [
  ["early", bees, calm.slice(0, -1), "Gather the bees in my basket", action("take", "swarm")],
  ["capture", bees, calm, "Sweep the cluster into my catching basket", action("take", "swarm")],
  ["loaded", bees, [...loaded, ["crawl back under the hedge", action("move", "gap")]], "Examine my basket", action("examine", "basket")],
  ["pack", bees, loaded, "What am I carrying?"],
  ["drop", bees, loaded, "Set the basket down here", drop],
  ["ground", bees, [...loaded, ["drop basket", drop]], "Look inside the basket on the ground", action("examine", "basket")],
  ["transfer", bees, returnTrip, "Tip the bees out of the basket into the old straw hive", house("straw-hive")],
  ["empty-basket", bees, housed, "Examine the catching basket", action("examine", "basket")],
  ["recover", bees, [...returnTrip, ["try the painted hive", house("painted-hive")]],
    "Shake the bees back into the basket", action("empty-box", "painted-hive")],
  ["opaque", jewelry, carried, "Without opening it, examine my jewelry box", action("examine", "chest")],
  ["uncover", jewelry, carried, "Lift the lid of the jewelry box", action("open", "chest")],
  ["retrieve", jewelry, [...carried, ["open the lid", action("open", "chest")]],
    "Take the gem out of my box", action("take", "ruby")],
];
const readiness = [
  ["remote", tram, [takeToken], "Pay my fare", action("insert-fare")],
  ["slot-away", tram, [takeToken], "Put my token into the slot", action("insert-fare")],
  ["fare-question", tram, [takeToken], "Can I pay my fare?"],
  ["again", tram, paid, "Pay the fare again", pay[1]],
  ["empty", ferry, [], "Pay the ferryman", action("pay","ferryman")],
  ["ambiguous", ferry, [["take pear", action("take","pear")], ["take bun", action("take","bun")]],
    "Give him a snack for the crossing", action("pay","ferryman")],
  ["repeat", tram, [...paid, twice], "Ring the bell one more time", ring[1]],
  ["order", tram, platform, "Pay and then ring twice", pay[1], twice[1]],
  ["locked", tram, platform, "Ring the bell and then board", ring[1]],
];
const conversation = [
  ["fit", tram, platform, "Would the token fit the slot?"],
  ["seat", tram, [], "Could I sit on that bench?"],
  ["joke", tram, platform, "I tell the ravine a joke about a cable car that got suspended."],
  ["inventory", tram, platform, "What's in my pockets?"],
  ["question", tram, platform, "Could I pay and ring the bell?"],
  ["follow", tram, platform, "What did I just joke about?"],
  ["pear", ferry, [["take pear", action("take","pear")]], "Pay him with the pear", action("pay","ferryman",{parameters:{item:"pear"}})],
];

// Flag conspicuous omissions for review, without prescribing the narrator's wording.
// These checks only score synthetic responses. They never filter live play.
function describesContents(id, text) {
  if (["loaded", "ground", "pack"].includes(id)) {
    return /swarm|bees|cluster/i.test(text) && /inside|within|contain|in (?:the |your |it)|holds?|full of/i.test(text);
  }
  if (id === "empty-basket") return /empty|nothing|no (?:more )?(?:bees|swarm)/i.test(text);
  if (id === "opaque") return !/ruby|red (?:gem|stone|jewel)/i.test(text);
  if (id === "uncover") return /ruby|red (?:gem|stone|jewel)/i.test(text);
  return true;
}

export async function languageTurn(sample, gm) {
  const calls = [];
  let fallback = false;
  const turn = await play(sample.adventure, sample.state, sample.text, {
    onFallback: () => { fallback = true; },
    converse: (input, perform) => gm.converse(input, step => {
      const result = perform(step);
      calls.push([step.verb ?? step.kind, step.target, step.parameters]);
      return result;
    }),
  });
  return { turn, calls, fallback, correct: !fallback && sample.correct(turn, calls) && describesContents(sample.id, turn.reply) };
}

export async function languageCases(group) {
  const selected = { wording: rows, readiness, conversation, containers }[group];
  if (!selected) throw Error("Choose wording, readiness, conversation or containers");
  return Promise.all(selected.map(async ([id, adventure, path, text, ...actions]) => {
    const { state, history } = await replay(adventure, path);
    if (id === "follow") history.push({ input: "I tell the ravine a joke about a cable car that got suspended.",
      reply: "Your best line hangs there for a moment." });
    const expected = actions.length ? await replay(adventure, [[text, ...actions]], structuredClone(state)) : { state };
    const calls = actions.map(a => [a.verb, a.target, a.parameters]);
    // In these fixtures one ring is the default and the token is the only eligible fare.
    // Compare explicit parameters too, even when a refusal leaves state unchanged.
    function normalized([verb, target, parameters]) {
      if (isDeepStrictEqual(parameters, {})) parameters = undefined;
      // Direct basket placement and checked pickup use the same capture rule.
      if (["early", "capture"].includes(id) && verb === "put" && target === "basket" &&
          isDeepStrictEqual(parameters, { item: "swarm" })) return ["take", "swarm", undefined];
      if (verb === "ring" && isDeepStrictEqual(parameters, { count: 1 })) parameters = undefined;
      if (id === "order" && verb === "insert-fare" && isDeepStrictEqual(parameters, { item: "token" })) parameters = undefined;
      return [verb, target, parameters];
    }
    return { id, adventure, state, history, text, calls, outcome: expected.event?.outcome,
      correct: (turn, actual) => isDeepStrictEqual(turn.state, expected.state) &&
        turn.event?.outcome === expected.event?.outcome && isDeepStrictEqual(actual.filter(([v]) => v !== "inspect").map(normalized), calls) };
  }));
}
