import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, resolveProposal as resolve } from "../../engine/classic/index.ts";
import { action } from "./engine/operations.ts";

const role = { type: "object", required: true };
const move = (objectId, to, from) => ({ type: "moveObject", objectId, to, ...(from && { from }) });
const inside = { inside: "box" };
const call = (item, tool) => action("trade", "gate", { parameters: { item, tool } });
const put = (target, item) => action("put", target, { parameters: { item } });
function draft(effects, container = { capacity: 1 }) {
  const story = structuredClone(starter);
  for (const id of ["box", "jar", "coin"]) story.objects.push({
    id, name: id, aliases: [], startingLocation: "dunes", examination: id,
    ...(id === "coin" ? { portable: true } : { properties: { open: true }, container: { ...container } }),
  });
  if (effects) story.interactions.push({
    verb: "trade", targetId: "gate", gmActionMeaning: "Exchange the two objects.",
    parameters: { item: role, tool: role }, effects, onSuccess: "Exchanged.",
  });
  return story;
}
function held(story) {
  return ["coin", "kite"].reduce((s, id) => resolve(story, s, action("take", id)).state, initialState(story));
}

test("capacity uses final positions in either order, sources use the original positions", () => {
  const deposit = move("parameters.item", inside);
  for (const source of [inside, { system: "reachable" }]) {
    const withdraw = move("parameters.tool", { system: "inventory" }, source);
    for (const effects of [[deposit, withdraw], [withdraw, deposit]]) {
      const a = draft(effects);
      const s = held(a);
      s.positions.coin = { kind: "inside", container: "box" };
      assert.ok(briefing(a, s).actions.find(i => i.verb === "trade").available);
      const turn = resolve(a, s, call("kite", "coin"));
      assert.equal(turn.outcome, "succeeded");
      assert.deepEqual(turn.state.positions.kite, s.positions.coin);
      assert.equal(turn.state.positions.coin.kind, "held");
      assert.equal(s.positions.kite.kind, "held");
      assert.equal(resolve(a, s, call("kite", "kite")).outcome, "blocked");
    }
  }
});

test("two deposits into one slot or a duplicate subject cancel the whole group", () => {
  const a = draft([{ type: "set", property: "open", value: true },
    move("parameters.item", inside), move("parameters.tool", inside)]);
  const s = held(a);
  for (const second of ["coin", "kite"]) {
    const turn = resolve(a, s, call("kite", second));
    assert.equal(turn.outcome, "blocked");
    assert.match(turn.reply, second === "kite" ? /different objects/ : /no more room/);
    assert.deepEqual(turn.state.positions, s.positions);
    assert.equal(turn.state.properties["gate.open"], false);
  }
});

test("unrestricted containers accept both objects, private restrictions stay out of previews", () => {
  const a = draft(null, {});
  const start = held(a);
  const first = resolve(a, start, put("box", "coin"));
  const second = resolve(a, first.state, put("box", "kite"));
  assert.equal(second.state.positions.coin.container, "box");
  assert.equal(second.state.positions.kite.container, "box");
  const offers = ["kite", "coin"].map(id => {
    const story = draft(null, { accepts: [id] });
    const s = resolve(story, initialState(story), action("take", "kite")).state;
    const offer = briefing(story, s).actions.find(row => row.verb === "put" && row.targetId === "box");
    assert.equal(resolve(story, s, put("box", "kite")).outcome, id === "kite" ? "succeeded" : "blocked");
    return offer;
  });
  assert.deepEqual(offers[0], offers[1]);
});

test("choices show distinct objects, preserve role order and hide stale items", () => {
  const a = draft([move("parameters.item", { system: "offstage" }), move("parameters.tool", inside)]);
  const s = held(a);
  const options = [call("coin", "kite"), action("trade", "gate", { parameters: { tool: "coin", item: "kite" } })];
  const choice = resolve(a, s, { kind: "clarify", options });
  assert.equal(choice.state.pending.length, 2);
  assert.match(choice.reply, /item coin.*tool kite.*item kite.*tool coin/i);
  const stores = [put("box", "kite"), put("jar", "coin")];
  const deposits = resolve(a, s, { kind: "clarify", options: stores });
  assert.match(deposits.reply, /box.*kite.*jar.*coin/i);
  const closed = resolve(a, resolve(a, s, stores[0]).state, action("close", "box")).state;
  assert.deepEqual(briefing(a, { ...closed, pending: stores }).pending, []);
  const moved = resolve(a, s, options[0]);
  assert.equal(moved.state.positions.coin.kind, "offstage");
  assert.deepEqual(moved.state.positions.kite, { kind: "inside", container: "box" });
  assert.deepEqual(resolve(a, moved.state, options[0]).state, moved.state);
});

test("only declared object arguments can move loose objects and destinations are authored", () => {
  for (const effect of [move("coin", { system: "offstage" }, { system: "reachable" }), move("parameters.item", "parameters.tool")]) {
    const story = draft([effect]);
    assert.throws(() => initialState(story), /object parameter|\.to/);
  }
  const a = draft([{ type: "set", property: "open", value: true }]);
  const state = held(a);
  assert.throws(() => resolve(a, state, { ...call("coin", "kite"), destination: "jar" }), { name: "InvalidProposal" });
});

test("a fixed withdrawal cannot hide two simultaneous deposits from the capacity check", () => {
  const a = draft([move("stamp", { system: "inventory" }, inside), move("coin", inside), move("kite", inside)]);
  delete a.interactions.at(-1).parameters;
  a.objects.push({ id: "stamp", name: "Stamp", portable: true, aliases: [], inside: "box", examination: "Rare." });
  const s = held(a);
  const result = resolve(a, s, action("trade", "gate"));
  assert.equal(result.outcome, "blocked");
  assert.deepEqual(result.state.positions, s.positions);
});

test("a fixed location source cannot substitute inventory or a container at the same location", () => {
  const a = draft([move("coin", { location: "garden" }, { location: "dunes" })], {});
  delete a.interactions.at(-1).parameters;
  const send = action("trade", "gate");
  const carried = held(a);
  const stored = resolve(a, carried, put("box", "coin")).state;
  for (const s of [carried, stored]) {
    const result = resolve(a, s, send);
    assert.equal(result.outcome, "blocked");
    assert.deepEqual(result.state.positions, s.positions);
  }
  const moved = resolve(a, initialState(a), send);
  assert.deepEqual(moved.state.positions.coin, { kind: "floor", location: "garden" });
  assert.equal(resolve(a, moved.state, send).outcome, "blocked");
});
