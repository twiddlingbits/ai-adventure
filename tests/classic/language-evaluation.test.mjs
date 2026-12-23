import assert from "node:assert/strict";
import test from "node:test";
import { briefing, play, scene } from "../../engine/classic/index.ts";
import { callableBriefing } from "../../game-server/classic/ai/briefing.ts";
import { action, operations } from "./engine/operations.ts";
import { languageCases, languageTurn } from "./cases/language.mjs";

async function perform({ adventure, state, text, calls }) {
  const steps = calls.map(([verb, target, parameters]) =>
    action(verb, target, verb === "drop" ? { method: "drop", destination: "here" } : parameters ? { parameters } : {}));
  return play(adventure, structuredClone(state), text, operations(...steps));
}

test("live language fixtures still exercise their intended actions, refusals and non-actions", async () => {
  const blocked = new Set(["blocked", "remote", "slot-away", "again", "empty", "locked", "early"]);
  const conversation = new Set(["greeting", "fare-question", "fit", "seat", "joke", "inventory", "question", "follow", "pack"]);
  for (const group of ["wording", "conversation", "readiness", "containers"]) {
    for (const sample of await languageCases(group)) {
      const result = await perform(sample);
      const { id, calls } = sample;
      assert.equal(result.event?.outcome, id === "ambiguous" ? "clarify" : conversation.has(id) ? undefined :
        blocked.has(id) ? "blocked" : calls[0]?.[0] === "examine" ? "observed" : "succeeded", id);
      assert.ok(sample.correct(result, calls), id);
      if (id === "blocked") {
        // Same refusal and state, wrong number of strikes.
        assert.ok(!sample.correct(result, [["ring", "bell", { count: 2 }]]));
      }
      if (id === "order") {
        assert.ok(sample.correct(result, [["insert-fare", "box", { item: "token" }], calls[1]]));
        assert.ok(!sample.correct(result, [["insert-fare", "box", { item: "pear" }], calls[1]]));
      }
    }
  }
});

test("a valid bell refusal followed by a narrator timeout fails the language evaluation", async () => {
  const sample = (await languageCases("wording")).find(c => c.id === "blocked");
  const result = await languageTurn(sample, {
    async converse(_, perform) {
      perform(action("ring", "bell"));
      throw new Error("timeout");
    },
  });
  assert.equal(result.turn.event.outcome, "blocked");
  assert.equal(result.fallback, true);
  assert.equal(result.correct, false);
});

test("a single hive observation survives resume and closer examination at the correct stage", async () => {
  const cases = await languageCases("wording");
  const { adventure, state } = cases.find(c => c.id === "news");
  const { state: before } = cases.find(c => c.id === "knocks");
  const { state: other } = await perform(cases.find(c => c.id === "painted"));
  const silence = /hum from the straw hive has stopped/i;
  for (const [saved, waiting] of [[before, false], [other, false], [state, true]]) {
    const resumed = JSON.parse(JSON.stringify(saved));
    const look = await play(adventure, resumed, "look", operations(action("look")));
    const close = await play(adventure, resumed, "study the straw hive", operations(action("examine", "straw-hive")));
    for (const text of [scene(adventure, resumed).description, look.reply, close.reply])
      assert.equal(silence.test(text), waiting, text);
  }
});

test("the paid landing remains legible on return without conversation history", async () => {
  const pear = (await languageCases("conversation")).find(c => c.id === "pear");
  const { state } = await perform(pear);
  const { reply } = await play(pear.adventure, state, "look", operations(action("look")));
  assert.match(reply, /chain hangs loose/);
  assert.doesNotMatch(reply, /chain bars/);
});

test("a basket description alone cannot pass the loaded-basket evaluation", async () => {
  const sample = (await languageCases("containers")).find(c => c.id === "loaded");
  assert.match(sample.history.at(-1).reply, /gap.*swarm/i);
  const tryReply = reply => languageTurn(sample, {
    async converse(_, perform) {
      perform(action("examine", "basket"));
      return reply;
    },
  });
  assert.equal((await tryReply("An open straw basket with a loop of cord.")).correct, false);
  assert.equal((await tryReply("The bees are inside, humming softly.")).correct, true);
});

test("a shortened inventory removes carried contents along with their parent", async () => {
  const cases = await languageCases("containers");
  for (const id of ["loaded", "ground", "opaque"]) {
    const { adventure, state } = cases.find(c => c.id === id);
    const view = briefing(adventure, state);
    const full = callableBriefing(view);
    const short = callableBriefing(view, true);
    if (id === "opaque") {
      for (const b of [full, short]) assert.doesNotMatch(JSON.stringify(b), /ruby/i);
      continue;
    }
    assert.equal(full.objects.find(o => o.id === "swarm").inside, "basket");
    assert.ok(!full.objects.find(o => o.id === "swarm").held);
    for (const key of ["basket", "swarm"])
      assert.equal(short.objects.some(o => o.id === key), id === "ground");
  }
});

test("only a carried loaded basket blocks the gap in either direction", async () => {
  const cases = await languageCases("containers");
  const step = async (a, s, op) => play(a, s, "Try it.", operations(op));
  const crawl = action("move", "gap");
  for (const id of ["loaded", "transfer"]) {
    const { adventure: a, state } = cases.find(c => c.id === id);
    assert.equal((await step(a, state, crawl)).event.outcome, "blocked");
    const left = await step(a, state, action("drop", "basket", { method: "drop", destination: "here" }));
    const across = await step(a, left.state, crawl);
    assert.notEqual(across.state.location, state.location);
    assert.ok(!briefing(a, across.state).objects.some(o => ["swarm", "basket"].includes(o.id)));
    const back = await step(a, across.state, crawl);
    const picked = await step(a, back.state, action("take", "basket"));
    assert.deepEqual(picked.state.positions, state.positions);
    assert.equal((await step(a, picked.state, crawl)).event.outcome, "blocked");
  }
});
