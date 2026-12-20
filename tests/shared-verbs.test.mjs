import test from "node:test";
import assert from "node:assert/strict";
import { briefing, initialState, play, resolveProposal } from "../engine/index.ts";
import { action, operations } from "../engine/tests/operations.ts";
import { fresh, advance, rewind } from "../backend/run.ts";
import { references } from "../scripts/references.mjs";
import { twoOpenings } from "../scripts/tool-cases.mjs";
import bees from "../adventures/test/telling-the-bees/adventure.json" with { type: "json" };

function withLid() {
  const a = twoOpenings();
  a.interactions.pop();
  a.objects.at(-1).container = {};
  return a;
}

test("generated lids cannot trigger authored gate endings or hint attempts", () => {
  const a = withLid();
  a.endings = [{ outcome: "win", after: "open", text: "Through the gate!" }];
  a.hints = [{ id: "lock", topic: "lock", attempt: "open", nudge: "Look.", clue: "Bolt.", solution: "Slide it." }];
  const start = initialState(a);
  const opened = resolveProposal(a, start, action("open", "chest"));
  assert.equal(opened.state.won, false);
  const again = resolveProposal(a, opened.state, action("open", "chest"));
  assert.equal(again.outcome, "blocked");
  assert.equal(again.state.attempts, undefined);
  assert.ok(resolveProposal(a, again.state, action("open", "gate")).state.won);
});

test("a blocked sibling remains a choice, a distant one does not, and stale choices cannot rebind", async () => {
  const a = twoOpenings();
  a.endings = [{ outcome: "win", after: "open@chest", text: "Treasure!" }];
  for (const reverse of [false, true]) {
    if (reverse) a.interactions.reverse();
    const start = initialState(a);
    const gate = resolveProposal(a, start, action("open", "gate"));
    assert.equal(gate.state.won, false);
    const ask = resolveProposal(a, gate.state, action("open"));
    assert.deepEqual(ask.state.pending.map(x => x.target).sort(), ["chest", "gate"]);
    const moved = resolveProposal(a, gate.state, action("move", "south")).state;
    const stale = await play(a, { ...moved, pending: ask.state.pending }, "1", {});
    assert.deepEqual(stale.state, moved);
    assert.match(stale.reply, /choices have changed/);
    assert.ok(resolveProposal(a, start, action("open", "chest")).state.won);
  }
  a.objects.at(-1).startingLocation = "garden";
  const start = initialState(a);
  assert.deepEqual(briefing(a, start).actions.map(x => x.targetId), ["gate"]);
  const opened = resolveProposal(a, start, action("open"));
  assert.equal(opened.state.properties["gate.open"], true);
  assert.equal(opened.state.won, false);
  a.endings[0].after = "open";
  assert.throws(() => initialState(a), /unknown interaction/);
});

test("only the intended discovery and placement are referenced", () => {
  const a = twoOpenings();
  for (const rule of a.interactions) {
    rule.verb = "listen";
    rule.effect = { type: "discover", text: "A tiny bell sounds." };
    delete rule.onSuccess;
  }
  a.endings = [{ outcome: "win", if: { known: "action:listen@chest" }, text: "Found!" }];
  const start = initialState(a);
  const gate = resolveProposal(a, start, action("listen", "gate"));
  assert.equal(gate.state.won, false);
  assert.deepEqual(gate.state.clues, ["action:listen@gate"]);
  assert.ok(resolveProposal(a, gate.state, action("listen", "chest")).state.won);
  const story = structuredClone(bees);
  story.endings.unshift({ outcome: "win", if: { item: "swarm", inside: "straw-hive" }, text: "Home." });
  assert.throws(() => references(story, "put"), /Unknown ID/);
  for (const hive of ["straw-hive", "painted-hive"]) {
    const state = initialState(story);
    state.location = "yard";
    state.positions.swarm = { kind: "held" };
    const placed = resolveProposal(story, state, action("put", hive, { parameters: { item: "swarm" } }));
    assert.deepEqual(placed.state.positions.swarm, { kind: "inside", container: hive });
    assert.equal(placed.state.won, hive === "straw-hive");
    const [ref] = references(story, hive).matches;
    assert.equal(ref.references.includes("endings[0].if.inside"), hive === "straw-hive");
  }
});

test("overriding the automatic deposit removes that placement from validation", () => {
  const a = withLid();
  a.interactions.push({ verb: "put", targetId: "chest", gmActionMeaning: "Touch the lid.",
    effect: { type: "discover", text: "The lid vibrates." } });
  a.endings = [{ outcome: "win", if: { item: "kite", inside: "chest" }, text: "Packed." }];
  assert.throws(() => initialState(a), /missing matching storage/);
});

test("a wrong target cannot spend a step or count as a puzzle attempt", () => {
  const a = twoOpenings();
  a.interactions.pop();
  a.hints = [{ id: "lock", topic: "lock", attempt: "open", nudge: "Look.", clue: "Bolt.", solution: "Slide it." }];
  const start = initialState(a);
  const wrong = resolveProposal(a, start, action("open", "chest"));
  assert.deepEqual(wrong.state, start);
  assert.ok(!wrong.tookStep);
});

test("only an answer about the same object shares the previous undo boundary", async () => {
  for (const a of [twoOpenings(), withLid()]) {
    a.interactions[0].parameters = { key: { type: "boolean", required: true, missing: "Use a key?" } };
    const run = fresh(a, "Tester");
    const text = "Take the kite and open the gate";
    const question = await play(a, run.state, text, operations(action("take", "kite"), action("open", "gate")));
    assert.equal(question.event.awaiting, "open@gate");
    const asked = advance(a, run, { text }, question);
    for (const target of ["chest", "gate"]) {
      const request = action("open", target, target === "gate" ? { parameters: { key: true } } : {});
      const response = await play(a, asked.state, "Open it now", operations(request));
      assert.equal(response.state.properties[target + ".open"], true);
      const done = advance(a, asked, { text: "Open it now" }, response);
      const undone = rewind(a, done, { action: "undo" });
      assert.deepEqual(undone.state, target === "gate" ? run.state : asked.state);
    }
  }
});

test("a private rule and an unsupported pairing give the same public refusal", async () => {
  const a = withLid();
  a.objects.push({ id: "gem", name: "Gem", aliases: [], portable: true, inside: "chest", examination: "Red." });
  const attempt = () => play(a, initialState(a), "Post it at the gate", operations(action("post", "gate")));
  a.interactions.push({ verb: "post", targetId: "chest", gmActionMeaning: "Post a note.",
    effect: { type: "discover", text: "Posted." } });
  const absent = await attempt();
  a.interactions.push({ verb: "post", targetId: "gate", gmActionMeaning: "Post the gem.",
    effect: { type: "moveObject", objectId: "gem", to: "consumed" }, onSuccess: "Done." });
  assert.deepEqual(await attempt(), absent);
});
