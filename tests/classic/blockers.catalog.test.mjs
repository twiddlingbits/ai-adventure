import { catalogJSON } from "../../backend/shared/adventure-folder.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { briefing, initialState } from "../../engine/classic/index.ts";
import { holds, resolve } from "../../engine/classic/core/game.ts";
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");

const attempt = (a, s, verb, target, extra) => resolve(a, s, { kind: "action", verb, target, ...extra });

test("the remote refusal exposes no local obstacle and permits no effect", () => {
  const a = structuredClone(tram);
  const insert = a.interactions.find(i => i.verb === "insert-fare");
  const [remote, local] = insert.blockers;
  remote.if = [remote.if];
  local.if = { "box.paid": false };
  local.text = "Private local refusal.";
  const s = initialState(a);
  const view = briefing(a, s);
  const action = view.actions.find(i => i.verb === "insert-fare");
  assert.equal(action.available, false);
  assert.equal(action.targetId, undefined);
  assert.equal("label" in action, false);
  assert.equal(view.freeRefusals["insert-fare"], remote.text);
  assert.ok(!JSON.stringify(view).includes(local.text));
  const refusal = attempt(a, s, "insert-fare");
  assert.equal(refusal.reason, remote.text);
  assert.deepEqual(refusal.state, s);

  // Neither a compound test nor a different object's reach publishes a verb.
  for (const check of [[...remote.if, { "box.paid": false }], { notReachable: "bell" }]) {
    insert.blockers = [{ if: check, text: "Local only." }];
    assert.ok(!briefing(a, initialState(a)).actions.some(i => i.verb === "insert-fare"));
    assert.equal(attempt(a, s, "insert-fare").outcome, "blocked");
    assert.doesNotMatch(attempt(a, s, "insert-fare").reply, /Local only/);
  }
});

test("a remote refusal must be first and cannot trigger a failure event", () => {
  const a = structuredClone(tram);
  const { blockers } = a.interactions[0];
  [blockers[0], blockers[1]] = [blockers[1], blockers[0]];
  assert.throws(() => initialState(a), /insert-fare\.blockers\[1\].*first/);
  [blockers[0], blockers[1]] = [blockers[1], blockers[0]];
  blockers[0].failureEvent = "A click.";
  assert.throws(() => initialState(a), /insert-fare\.blockers\[0\]\.failureEvent/);
});

test("ask for a direction only when a distraction is within reach", () => {
  const a = structuredClone(cave);
  const whistle = a.interactions.find(i => i.verb === "whistle");
  const text = "No place to whistle here.";
  whistle.blockers = [{ if: [{ notReachable: whistle.targetId }], text }];
  const s = initialState(a);
  assert.equal(briefing(a, s).freeRefusals, undefined);
  const remote = attempt(a, s, "whistle");
  assert.equal(remote.outcome, "blocked");
  assert.equal(remote.reason, text);
  assert.equal(attempt(a, { ...s, location: "roost" }, "whistle").outcome, "clarify");
});

test("the tram tests payment and refuses a second fare", () => {
  const start = initialState(tram);
  const carrying = attempt(tram, start, "take", "token").state;
  const platform = attempt(tram, carrying, "move", "east").state;
  const paid = attempt(tram, platform, "insert-fare", "box", { parameters: { item: "token" } }).state;
  for (const [state, expected] of [[platform, false], [paid, true]]) {
    assert.equal(holds(tram, state, { "box.paid": true }), expected);
    assert.equal(state.positions.token.kind, expected ? "offstage" : "held");
    assert.equal(holds(tram, state, { offstage: "token" }), expected);
    assert.equal(holds(tram, state, { "box.paid": false }), !expected);
  }
  assert.match(attempt(tram, paid, "insert-fare", "box").reply, /already holds/);
  assert.equal(holds(tram, paid, { reachable: "token" }), false);
});

test("a closed chest, an open chest and sealed glass have distinct reach and visibility", () => {
  const a = structuredClone(shed);
  const chest = a.objects.find(o => o.id === "chest");
  a.interactions.push({
    verb: "polish", targetId: "ruby", gmActionMeaning: "Polish the jewel.",
    blockers: [{ if: { notReachable: "ruby" }, text: "The ruby is behind glass." }],
    effect: { type: "discover", text: "A gleam." },
  });
  const closed = initialState(a);
  const open = attempt(a, closed, "open", "chest").state;
  const reclosed = attempt(a, open, "close", "chest").state;
  for (const s of [closed, open, reclosed]) {
    assert.equal(holds(a, s, { item: "ruby", inside: "chest" }), true);
    assert.equal(holds(a, s, { reachable: "ruby" }), s === open);
    assert.equal(holds(a, s, { notReachable: "ruby" }), s !== open);
    if (s !== open) {
      assert.doesNotMatch(JSON.stringify(briefing(a, s)), /ruby|polish/i);
      const guess = attempt(a, s, "polish", undefined, { description: "with cloth" });
      assert.equal(guess.outcome, "blocked");
      assert.doesNotMatch(guess.reply, /ruby|glass/i);
    }
  }
  chest.container = { reveal: "always", access: "never" };
  const sealed = initialState(a);
  assert.ok(briefing(a, sealed).objects.some(o => o.id === "ruby"));
  assert.equal(holds(a, sealed, { reachable: "ruby" }), false);
  assert.equal(attempt(a, sealed, "take", "ruby").outcome, "blocked");
});
