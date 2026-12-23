import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal as resolve, scene } from "../../engine/classic/index.ts";
import { action } from "./engine/operations.ts";

const here = { system: "here" }, offstage = { system: "offstage" };
const present = { "self.location": here }, stationary = { "self.previousLocation": here };
const set = (property, value) => ({ type: "set", property, value });
const place = (to, objectId = "self") => ({ type: "moveObject", objectId, to });
const count = (objects, atLeast, ...conditions) => ({ count: { objects, atLeast, if: conditions } });
const look = action("look"), wait = action("wait"), go = to => action("move", to);
const instruction = (verb, effect) => ({ verb, gmActionMeaning: verb, effect, onSuccess: "Done." });

function room(id, ...exits) {
  return { id, name: id, description: "The " + id + ".", routes: exits.map(to => ({ id: to, to, aliases: [], label: to })) };
}

function guard(id, delay = 0) {
  return { id, name: id, aliases: [], examination: "A uniformed watchman.",
    properties: { ready: true, following: false, delay, step: 0, roll: 0 } };
}

function museum(...guards) {
  return {
    formatVersion: 27, id: "museum", contentVersion: 1, title: "After hours", mode: "Classic",
    premise: "Visit the museum after hours.", gmVoice: "Quiet.", startingLocation: "yard",
    objectives: [{ id: "main", text: "Explore the museum." }],
    locations: [room("yard", "foyer", "hall"), room("foyer", "hall", "bench", "yard"),
      room("hall", "foyer", "stairs", "vault", "hall", "yard"), room("stairs", "hall", "yard"),
      room("vault"), { ...room("bench"), parentLocation: "hall" }],
    objects: [...guards, { id: "ticket", name: "ticket", aliases: [], examination: "A stub.",
      startingLocation: "yard", portable: true }],
    interactions: [],
    world: { properties: { awake: true }, lists: { galleries: ["foyer", "hall", "stairs"] }, onStepResolved: [] },
  };
}

function follow(game, start, ...actions) {
  let state = start;
  for (const next of actions) {
    const result = resolve(game, state, next);
    assert.ok(["succeeded", "observed"].includes(result.outcome), result.reply);
    state = result.state;
  }
  return state;
}

function watch(stops, ...guards) {
  const a = museum(...guards);
  const forEach = guards.map(g => g.id);
  for (const g of guards) g.properties.step = { initial: 0, max: stops.length };
  a.world.properties.dismissed = false;
  a.interactions.push(
    instruction("suspend", set("world.awake", false)), instruction("resume", set("world.awake", true)),
    instruction("dismiss", set("world.dismissed", true)), instruction("recall", set("world.dismissed", false)),
  );
  a.world.lists.stops = stops;
  const active = [{ "world.awake": true }, { "self.ready": true }, { "system.action": { in: ["move", "look"] } }];
  a.world.onStepResolved.push(
    { if: { "system.action": { in: ["dismiss", "recall"] } }, firstMatch: [
      { if: { "world.dismissed": true }, effect: set("guard.ready", false) },
      { effect: set("guard.ready", true) },
    ] },
    { forEach, firstMatch: [
      { if: { "self.ready": false }, effects: [place(offstage), set("self.following", false)] },
      { if: { "system.here": { notIn: "galleries" } }, effect: set("self.following", false) },
    ] },
    { forEach, if: active, firstMatch: [
      { if: { "self.delay": { ">": 0 } }, effect: { type: "decrement", property: "self.delay", amount: 1 } },
      { effects: [place({ sequence: "stops", index: "self.step" }), { type: "increment", property: "self.step", amount: 1 }] },
    ] },
    { forEach, if: [...active, { "system.here": { in: "galleries" } }], firstMatch: [
      { if: { anyOf: [{ "self.following": true }, present, stationary] },
        effects: [place(here), set("self.following", true)] },
    ] },
  );
  a.world.onMoveAttempt = [{ forEach,
    if: [{ "world.awake": true }, { "self.following": true }, present, { "self.previousLocation": { system: "destination" } }],
    result: "blocked", text: "A spear bars the way." }];
  return a;
}

test("a story without resolved rules needs no movement memory or random draws", () => {
  const s = initialState(starter);
  const garden = follow(starter, s, action("open", "gate"), go("south"));
  assert.equal(garden.location, "garden");
  assert.equal(garden.previousLocations, undefined);
  assert.equal(garden.random, undefined);
});

test("only eligible steps count toward a delayed start and each guard finishes the sequence separately", async () => {
  const a = watch(["foyer", "hall"], guard("guard"), guard("deputy", 2));
  let s = initialState(a);
  const read = await play(a, s, "What can I see?", {
    async converse(_request, perform) {
      perform({ kind: "inspect", subject: "scene" });
      return "The yard.";
    },
  });
  assert.deepEqual(read.state, s);
  function step(next, first, second) {
    s = follow(a, s, next);
    assert.deepEqual([s.positions.guard.location, s.positions.deputy.location], [first, second]);
  }
  step(look, "foyer");
  step(action("take", "ticket"), "foyer");
  step(action("suspend"), "foyer");
  step(look, "foyer");
  step(action("resume"), "foyer");
  assert.equal(s.properties["deputy.delay"], 1);
  step(look, "hall");
  step(look, undefined, "foyer");
  step(look, undefined, "hall");
  step(look);
  for (const id of ["guard", "deputy"]) assert.equal(s.positions[id].kind, "initial");
  assert.equal(s.random, undefined);
});

function wander(...guards) {
  const a = museum(...guards.map(([id, startingLocation]) => ({ ...guard(id), startingLocation, initiallyHidden: true })));
  // A second door to the same room must not give that room a second chance.
  a.locations.find(l => l.id === "hall").routes.unshift({ id: "arch", to: "foyer", label: "Archway", aliases: [] });
  a.world.onStepResolved.push({
    forEach: guards.map(([id]) => id), if: { "system.action": { notIn: ["wait"] } },
    firstMatch: [{ effect: place({ neighbor: "galleries", avoid: "self.previousLocation" }) }],
  });
  return a;
}

test("neighbors skip a return when possible, allow a forced return and stay at a dead end without drawing", () => {
  const a = wander(["guard", "foyer"], ["deputy", "vault"]);
  a.world.onStepResolved[0].firstMatch[0].effect.to.routes = { vault: [] };
  let s = initialState(a);
  assert.equal(s.positions.guard.kind, "initial");
  assert.equal(s.positions.deputy.kind, "initial");
  const seed = s.random;
  let from = "foyer";
  for (const location of ["hall", "stairs", "hall", "foyer"]) {
    s = follow(a, s, look);
    assert.deepEqual(s.positions.guard, { kind: "placed", location });
    assert.equal(s.previousLocations.guard, from);
    assert.deepEqual(s.positions.deputy, { kind: "placed", location: "vault" });
    assert.equal(s.random, seed);
    from = location;
  }
});

test("a route override replaces just that room's exits before the area filter", () => {
  const a = wander(["guard", "hall"]);
  a.world.onStepResolved[0].firstMatch[0].effect.to.routes = { hall: ["vault", "foyer"], foyer: [] };
  const s = initialState(a);
  const arrived = follow(a, s, look);
  assert.equal(arrived.positions.guard.location, "foyer");
  const stopped = follow(a, arrived, look);
  assert.equal(stopped.positions.guard.location, "foyer");
  assert.equal(stopped.random, s.random);
  assert.equal(stopped.previousLocations.guard, "hall");
});

test("a hidden guard can meet the player in its starting room after a random move and a second move back", () => {
  const a = wander(["guard", "hall"]);
  a.startingLocation = "hall";
  a.world.onStepResolved.push({ forEach: ["guard"], if: { "system.action": { in: ["look"] } }, firstMatch: [
    { if: stationary, effect: place(here), text: "Halt!" },
  ] });
  const start = initialState(a);
  const before = follow(a, start, wait);
  assert.equal(before.positions.guard.kind, "initial");
  assert.doesNotMatch(JSON.stringify([scene(a, before), briefing(a, before)]), /guard|watchman|previousLocations/i);
  assert.equal(before.random, start.random);
  const t = resolve(a, before, look);
  assert.match(t.reply, /Halt!/);
  assert.equal(t.state.positions.guard.location, "hall");
  assert.equal(t.state.previousLocations.guard, "hall");
  assert.notEqual(t.state.random, start.random);
  assert.ok(briefing(a, t.state).objects.some(o => o.id === "guard"));
});

test("unique route destinations draw in stage and subject order and repeat from a JSON save", () => {
  const a = wander(["guard", "hall"], ["deputy", "hall"], ["scout", "hall"]);
  a.world.lists.galleries.push("vault");
  const first = a.world.onStepResolved[0];
  first.forEach = ["deputy", "guard"];
  a.world.onStepResolved.push({ ...first, forEach: ["scout"] });
  const s = initialState(a);
  const saved = JSON.stringify(s);
  const result = follow(a, s, look);
  assert.equal(JSON.stringify(s), saved);
  // Seed zero selects 1, 0, 1 from [foyer, stairs, vault].
  assert.deepEqual(["deputy", "guard", "scout"].map(id => result.positions[id].location), ["stairs", "foyer", "stairs"]);
  assert.equal(result.random, "15755400384260043839");
  assert.deepEqual(follow(a, JSON.parse(saved), look), result);
});

test("one stage sees no partial arrivals and the next sees all of them, taking only the first match", () => {
  const a = museum(guard("guard"), guard("deputy"));
  a.world.onStepResolved.push(
    { forEach: ["guard", "deputy"], firstMatch: [
      { if: { notReachable: "guard" }, effects: [place(here), set("self.ready", false)] },
      { text: "Already there." },
    ] },
    { firstMatch: [
      { if: count(["guard", "deputy"], 2, present, { "self.ready": false }, { reachable: "self" }), text: "Together!" },
      { text: "Alone." },
    ] },
    { firstMatch: [{ if: { reachable: "guard" }, text: "Here!" }] },
  );
  const t = resolve(a, initialState(a), look);
  assert.match(t.reply, /Together!.*Here!/s);
  assert.doesNotMatch(t.reply, /Already there|Alone/);
  for (const id of ["guard", "deputy"]) assert.equal(t.state.positions[id].location, "yard");
});

test("a crossing, a move to a bench and a blocked retreat all use the settled top-level room", () => {
  const a = watch(["foyer", "hall"], guard("guard"));
  a.world.onStepResolved.push({ forEach: ["guard"], if: [present, { "system.action": { in: ["move"] } }], firstMatch: [
    { if: stationary, text: "Still here!" }, { text: "Halt!" },
  ] });
  const start = follow(a, initialState(a), look);
  const meeting = resolve(a, start, go("foyer"));
  assert.match(meeting.reply, /Still here!/);
  assert.equal(meeting.state.positions.guard.location, "foyer");
  const bench = resolve(a, meeting.state, go("bench"));
  assert.match(bench.reply, /Halt!/);
  assert.doesNotMatch(bench.reply, /Still here!/);
  assert.equal(bench.state.location, "bench");
  assert.equal(bench.state.positions.guard.location, "hall");
  assert.equal(bench.state.previousLocations.guard, "foyer");
  assert.equal(follow(a, bench.state, go("stairs")).location, "stairs");
  const paused = follow(a, bench.state, wait);
  assert.deepEqual(paused.previousLocations, bench.state.previousLocations);
  const refused = resolve(a, paused, go("foyer"));
  assert.equal(refused.outcome, "blocked");
  assert.match(refused.reply, /spear bars.*Still here!/s);
  assert.equal(refused.state.previousLocations.guard, "hall");
  assert.equal(follow(a, refused.state, go("foyer")).location, "foyer");
  assert.equal(follow(a, paused, go("yard")).positions.guard.kind, "initial");
});

test("leaving the area can clear pursuit even on a skipped verb during a suspension", () => {
  const a = watch(["foyer", "hall"], guard("guard"));
  a.interactions.push(instruction("leave", { type: "movePlayer", to: "yard" }),
    instruction("return", { type: "movePlayer", to: "hall" }));
  const encounter = follow(a, initialState(a), look, go("hall"));
  assert.equal(resolve(a, encounter, go("foyer")).outcome, "blocked");
  const suspended = follow(a, encounter, action("suspend"));
  assert.equal(follow(a, suspended, go("foyer")).location, "foyer");
  const back = follow(a, suspended, action("leave"), action("return"), action("resume"));
  assert.equal(back.properties["guard.following"], false);
  assert.equal(follow(a, back, go("foyer")).location, "foyer");
  assert.equal(follow(a, back, go("stairs")).positions.guard.kind, "initial");
});

test("a guard withdrawn on a skipped verb stays hidden and resumes at the next stop", () => {
  const a = watch(["foyer", "hall", "stairs"], guard("guard"));
  const encounter = follow(a, initialState(a), look, go("hall"));
  assert.equal(resolve(a, encounter, go("foyer")).outcome, "blocked");
  const gone = follow(a, encounter, action("dismiss"));
  assert.equal(gone.positions.guard.kind, "initial");
  assert.equal(gone.properties["guard.step"], 2);
  assert.equal(gone.properties["guard.ready"], false);
  assert.equal(follow(a, gone, go("foyer")).location, "foyer");
  const again = follow(a, gone, action("recall"), look);
  assert.equal(again.positions.guard.location, "stairs");
  assert.equal(again.previousLocations?.guard, undefined);
});

test("only guards still here roll and count toward a warning, and a withdrawn guard can return", () => {
  const a = watch(["foyer", "hall", "stairs", "vault"], guard("guard"), guard("deputy"), guard("scout", 1));
  const ids = ["guard", "deputy", "scout"];
  const advancing = { "system.action": { in: ["move", "look"] } };
  a.world.onStepResolved.push(
    { forEach: ids, if: advancing, firstMatch: [
      { if: [present, stationary], effect: set("self.roll", { rnd: [1, 6] }) },
    ] },
    { if: advancing, firstMatch: [
      { if: count(ids, 2, present, stationary), text: "Two strikes." },
      { if: [count(ids, 2, present), count(ids, 1, present, stationary)], text: "One strike." },
      { if: count(ids, 1, present), text: "Halt!" },
    ] },
  );
  const start = follow(a, initialState(a), look);
  const arrivals = resolve(a, start, go("hall"));
  assert.match(arrivals.reply, /Halt!/);
  assert.equal(arrivals.state.random, "0");
  const disabled = follow(a, arrivals.state, action("dismiss"));
  const t = resolve(a, disabled, look);
  assert.match(t.reply, /One strike/);
  assert.doesNotMatch(t.reply, /Two strikes|Halt!/);
  assert.equal(t.state.positions.guard.kind, "initial");
  assert.equal(t.state.properties["guard.roll"], 0);
  assert.equal(t.state.properties["scout.roll"], 0);
  assert.ok(t.state.properties["deputy.roll"] > 0);
  assert.match(resolve(a, t.state, look).reply, /Two strikes/);
  const back = follow(a, t.state, action("recall"), go("yard"));
  assert.equal(back.positions.guard.location, "stairs");
});

test("a successful handover sends only the guards present away and releases the blocked route", () => {
  for (const to of [offstage, { location: "vault" }]) {
    const a = watch(["foyer", "hall", "stairs"], guard("guard"), guard("deputy"), guard("scout", 1));
    a.world.properties.paid = false;
    a.world.onStepResolved.push(
      { if: { at: "hall" }, firstMatch: [{ effects: [
        { type: "moveObject", objectId: "ticket", from: { system: "inventory" }, to: offstage },
        set("paid", true),
      ] }] },
      { forEach: ["guard", "deputy", "scout"], if: { "world.paid": true }, firstMatch: [
        { if: present, effects: [place(to), set("self.following", false), set("self.ready", to !== offstage)] },
      ] },
    );
    const start = follow(a, initialState(a), look);
    const unpaid = follow(a, start, go("hall"));
    assert.equal(resolve(a, unpaid, go("foyer")).outcome, "blocked");
    const paid = follow(a, start, action("take", "ticket"), go("hall"));
    const expected = to === offstage ? { kind: "initial" } : { kind: "placed", location: "vault" };
    for (const id of ["guard", "deputy"]) {
      assert.deepEqual(paid.positions[id], expected);
      assert.equal(paid.previousLocations[id], "foyer");
      assert.equal(paid.properties[id + ".following"], false);
    }
    assert.equal(paid.positions.scout.location, "foyer");
    assert.equal(follow(a, paid, go("foyer")).location, "foyer");
    const away = follow(a, paid, go("yard"));
    assert.equal(away.positions.guard.location, to === offstage ? undefined : "stairs");
    assert.equal(away.positions.scout.location, "hall");
  }
});
