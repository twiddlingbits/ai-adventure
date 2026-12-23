import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, resolveProposal as resolve } from "../../engine/classic/index.ts";
import { advance, fresh, rewind, save } from "../../game-server/classic/playthrough.ts";
import { action } from "./engine/operations.ts";

const absent = { system: "offstage" }, inventory = { system: "inventory" }, here = { system: "here" };
const move = (objectId, from, to) => ({ type: "moveObject", objectId, from, to });
const set = (property, value) => ({ type: "set", property, value });
const supply = move("ticket", absent, inventory);
const issue = action("issue", "gate"), pay = action("pay", "gate"), stamp = action("stamp", "ticket");
const wait = action("wait");

function draft() {
  const a = structuredClone(starter);
  a.world = { properties: { paid: false, coin: false } };
  a.objects.push({
    id: "ticket", name: "Ticket", aliases: [], portable: true, examination: "A paper ticket.",
    discovery: [{ text: "The midnight departure is marked in gold." }],
    properties: { marked: false, rides: { initial: 5, max: 5, label: "rides left" } },
    onPropertyChange: [{ if: { "ticket.marked": { becomes: false } }, text: "The stamp fades." }],
  }, {
    id: "bag", name: "Bag", aliases: [], startingLocation: "dunes", portable: true,
    properties: { open: true }, container: {}, examination: "A leather bag.",
  });
  a.interactions.push(
    { verb: "issue", targetId: "gate", gmActionMeaning: "Issue a ticket.", effect: supply, onSuccess: "Issued." },
    { verb: "pay", targetId: "gate", gmActionMeaning: "Pay the fare.",
      effects: [move("ticket", inventory, absent), set("world.paid", true)], onSuccess: "Paid." },
    { verb: "stamp", targetId: "ticket", gmActionMeaning: "Stamp the ticket.",
      effect: { ...set("marked", true), firstUse: { text: "The first stamp." } }, onSuccess: "Stamped." },
  );
  return a;
}

test("new copies reset only their own properties, with no fake change, duplicate, or forgotten clue", () => {
  const a = draft();
  const start = initialState(a);
  const ticket = resolve(a, start, issue).state;
  const marked = resolve(a, resolve(a, ticket, action("examine", "ticket")).state, stamp);
  assert.match(marked.reply, /first stamp/);
  const old = structuredClone(marked.state);
  const paid = resolve(a, marked.state, pay);
  assert.deepEqual(marked.state, old);
  assert.equal(paid.state.positions.ticket.kind, "offstage");
  assert.ok(!paid.state.lost);
  assert.doesNotMatch(paid.reply, /stamp fades/);
  const next = resolve(a, paid.state, issue);
  assert.doesNotMatch(next.reply, /stamp fades/);
  assert.equal(next.state.properties["ticket.marked"], false);
  assert.equal(next.state.properties["world.paid"], true);
  assert.deepEqual(next.state.clues, ["ticket"]);
  assert.doesNotMatch(resolve(a, next.state, stamp).reply, /first stamp/);
  for (const placement of [{ kind: "held" }, { kind: "floor", location: "garden" }, { kind: "inside", container: "bag" }]) {
    const s = structuredClone(next.state);
    s.positions.ticket = placement;
    s.properties["bag.open"] = false;
    assert.equal(briefing(a, s).actions.find(row => row.verb === "issue").available, false);
    const blocked = resolve(a, s, issue);
    assert.equal(blocked.outcome, "blocked");
    assert.deepEqual(blocked.state.positions, s.positions);
  }
});

test("keep the examined copy's reading when it leaves play, even if a later stage replaces it", () => {
  for (const replace of [false, true]) {
    const a = draft();
    a.world.onTurnStepEnd = [{ effect: move("ticket", inventory, absent), text: "Ticket collected." }];
    if (replace) {
      a.objects.push({ id: "usher", name: "Usher", aliases: [], examination: "A railway cap." });
      a.world.onStepResolved = [
        { if: { "system.action": { in: ["examine"] } }, firstMatch: [
          { effect: { type: "moveObject", objectId: "usher", to: here } },
        ] },
        { firstMatch: [{ if: { reachable: "usher" }, effects: [supply, set("ticket.marked", true)] }] },
      ];
    }
    const s = initialState(a);
    s.positions.ticket = { kind: "held" };
    s.properties["ticket.rides"] = 2;
    s.properties["ticket.marked"] = true;
    const t = resolve(a, s, action("examine", "ticket"));
    assert.match(t.reply, /2\/5 rides left/);
    assert.doesNotMatch(t.reply, /5\/5|stamp fades/);
    assert.equal(t.state.positions.ticket.kind, replace ? "held" : "offstage");
    assert.equal(t.state.properties["ticket.marked"], false);
  }
});

test("a freshly issued object can tick and react later in the same step", () => {
  const a = draft();
  const ticket = a.objects.at(-2);
  ticket.onTurnStepEnd = [{ effect: { type: "decrement", property: "rides", amount: 1 } }];
  ticket.onPropertyChange.push({ if: { "ticket.rides": { becomes: 4 } }, text: "First ride." });
  const s = resolve(a, initialState(a), wait).state;
  assert.equal(s.properties["ticket.rides"], 5);
  const issued = resolve(a, s, issue);
  assert.equal(issued.state.properties["ticket.rides"], 4);
  assert.match(issued.reply, /First ride/);
  const spent = resolve(a, issued.state, pay);
  assert.doesNotMatch(spent.reply, /First ride/);
  assert.match(resolve(a, spent.state, issue).reply, /First ride/);
});

test("only remaining contents disappear, and undo and named restore recover the loaded bag", () => {
  for (const reverse of [false, true]) {
    const a = draft();
    const moves = [move("bag", inventory, absent), move("ticket", { inside: "bag" }, here)];
    a.world.onTurnStepEnd = [{ effects: reverse ? moves.reverse() : moves }];
    const run = fresh(a, "Sam");
    const s = run.state;
    s.positions.bag = { kind: "held" };
    s.positions.ticket = s.positions.kite = { kind: "inside", container: "bag" };
    s.properties["ticket.marked"] = true;
    const before = structuredClone(s);
    const saved = save(a, run, { action: "save", saveName: "Loaded" });
    const t = resolve(a, s, wait);
    assert.deepEqual(t.state.positions.ticket, { kind: "floor", location: "dunes" });
    assert.equal(t.state.properties["ticket.marked"], true);
    for (const id of ["kite", "bag"]) assert.equal(t.state.positions[id].kind, "offstage");
    const moved = advance(a, saved, { text: "wait" }, { ...t, event: { meaningful: true } });
    for (const cmd of [{ action: "undo" }, { action: "restore", saveName: "Loaded" }]) {
      const prior = rewind(a, JSON.parse(JSON.stringify(moved)), cmd);
      assert.deepEqual(prior.state, before);
      assert.deepEqual(resolve(a, prior.state, wait).state, t.state);
    }
  }
});

test("a deposit into a disappearing container fails atomically in either order", () => {
  for (const reverse of [false, true]) {
    const a = draft();
    const moves = [move("bag", inventory, absent), move("ticket", inventory, { inside: "bag" })];
    a.interactions.at(-2).effects = [set("world.coin", { brnd: 50 }), ...(reverse ? moves.reverse() : moves)];
    const s = initialState(a, [], 73);
    s.positions.bag = s.positions.ticket = { kind: "held" };
    const t = resolve(a, s, pay);
    assert.equal(t.outcome, "blocked");
    assert.equal(t.state.random, s.random);
    assert.deepEqual(t.state.positions, s.positions);
    assert.deepEqual(t.state.properties, s.properties);
  }
});
