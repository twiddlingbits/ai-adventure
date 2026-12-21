import assert from "node:assert/strict";
import test from "node:test";
import { play, scene } from "../engine/index.ts";
import { action, operations } from "../engine/tests/operations.ts";
import { languageCases, languageTurn } from "../scripts/language-cases.mjs";

async function perform({ adventure, state, text, calls }) {
  const steps = calls.map(([verb, target, parameters]) =>
    action(verb, target, parameters ? { parameters } : {}));
  return play(adventure, structuredClone(state), text, operations(...steps));
}

test("live language fixtures still exercise their intended actions, refusals and non-actions", async () => {
  const blocked = new Set(["blocked", "remote", "slot-away", "again", "empty", "locked"]);
  const conversation = new Set(["greeting", "fare-question", "fit", "seat", "joke", "inventory", "question", "follow"]);
  for (const group of ["wording", "conversation", "readiness"]) {
    for (const sample of await languageCases(group)) {
      const result = await perform(sample);
      const { id, calls } = sample;
      assert.equal(result.event?.outcome, id === "ambiguous" ? "clarify" : conversation.has(id) ? undefined :
        blocked.has(id) ? "blocked" : "succeeded", id);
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
