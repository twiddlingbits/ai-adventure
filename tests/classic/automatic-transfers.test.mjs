import assert from "node:assert/strict";
import test from "node:test";
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, initialState, play, resolveProposal as resolve, scene } from "../../engine/classic/index.ts";
import { advance, fresh, rewind } from "../../backend/classic/playthrough.ts";
import { action, operations } from "./engine/operations.ts";
import { replay } from "../../scripts/classic/replay.mjs";

const set = (property, value) => ({ type: "set", property, value });
const move = (objectId, from, to) => ({ type: "moveObject", objectId, from, to });
const inventory = { system: "inventory" }, here = { system: "here" }, offstage = { system: "offstage" };
const sweep = (objectIds, to) => ({ type: "moveObjects", objectIds, from: [inventory, here], to });
const held = { kind: "held" }, inside = { inside: "bag" }, cache = { location: "cellar" };
const wait = action("wait"), south = action("move", "south");
const run = (a, s, ...steps) => play(a, s, "try", operations(...steps));

function draft(...rules) {
  const a = structuredClone(starter);
  a.objects[1].properties.open = true;
  a.locations.push({ id: "cellar", name: "Hidden cellar", description: "A stair.", routes: [] });
  a.world = { properties: { roll: 0, seen: false, entered: false }, onTurnStepEnd: rules.length ? rules : undefined };
  for (const id of ["coin", "bag", "ring"]) a.objects.push({
    id, name: id, aliases: [], startingLocation: "dunes", examination: id, portable: true,
    ...(id === "bag" && { properties: { open: true }, container: { capacity: 1 } }),
  });
  return a;
}

function patrol(a, actor, rules, itinerary = ["garden"]) {
  a.objects.push({ id: actor, name: actor, aliases: [], examination: actor, properties: { die: 0 } });
  const group = { id: actor + "s", members: [{objectId: actor}], advanceOn: ["move","wait","look"], itinerary, onContact: rules };
  (a.world.roaming ??= []).push(group);
  return group;
}

test("a required move with the wrong source, a full container or an empty list cancels its whole group, including draws", () => {
  for (const bad of [move("coin",inventory,cache), move("coin",here,inside), sweep(["coin"],cache)]) {
    const a = draft({ effects: [set("roll", { rnd: [1, 6] }), move("kite",here,cache), bad],
      text: "Looted.", interrupt: true }, { effect: set("seen",true) });
    const s = initialState(a, [], 31);
    s.positions.ring = { kind:"inside", container:"bag" };
    if (bad.type === "moveObjects") s.positions.coin = { kind:"offstage" };
    const t = resolve(a,s,wait);
    assert.deepEqual(t.state.positions,s.positions);
    assert.equal(t.state.random,"31");
    assert.equal(t.state.properties["world.roll"],0);
    assert.equal(t.state.properties["world.seen"],true);
    assert.doesNotMatch(t.reply,/Looted/);
    assert.equal(t.interrupted,false);
  }
});

test("batch selects only direct sources, excludes guarded candidates and leaves nested items in their bag", () => {
  const batch = { ...sweep(["coin","kite","bag","ring"],cache), except:[{objectId:"kite",if:{at:"dunes"}}] };
  const a = draft({effect:batch, text:"A hand darts out."},
    {if:{"player.carriedCount":2},effect:set("seen",true)});
  const s = initialState(a);
  s.positions.coin = held;
  s.positions.bag = held;
  s.positions.ring = { kind:"inside", container:"bag" };
  const t = resolve(a,s,wait);
  assert.equal(t.state.properties["world.seen"],true);
  for (const id of ["bag","coin"]) assert.deepEqual(t.state.positions[id],{kind:"floor",location:"cellar"});
  assert.deepEqual(t.state.positions.ring,s.positions.ring);
  assert.equal(t.state.positions.kite.kind,"initial");
  assert.doesNotMatch(JSON.stringify(briefing(a,t.state)) + t.reply,/cellar|carriedCount|\bring\b|coin/i);
  assert.match(t.reply,/A hand darts out/);
  assert.doesNotMatch(resolve(a,t.state,wait).reply,/A hand darts out/);
});

test("simultaneous withdrawals free space, but a cancelled withdrawal invalidates a dependent deposit", () => {
  for (const cancel of [false,true]) {
    const a = draft({ effect:move("coin",here,inside), text:"Inserted." },
      { effects:[move("ring",inside,here), move("kite",cancel ? inventory : here,cache)] });
    const s = initialState(a);
    s.positions.ring = {kind:"inside",container:"bag"};
    const t = resolve(a,s,wait);
    if (cancel) assert.deepEqual(t.state.positions,s.positions);
    else {
      assert.deepEqual(t.state.positions.coin,s.positions.ring);
      assert.deepEqual(t.state.positions.ring,{kind:"floor",location:"dunes"});
      assert.match(t.reply,/Inserted/);
    }
  }
});

test("a fresh object and an empty confiscation do not cancel independent automatic travel", () => {
  const a = draft({effect:move("ring",offstage,here)},
    {effect:{...sweep(["ring"],offstage),from:[inventory]},text:"Lost.", interrupt:true},
    {effect:{type:"movePlayer",to:"cellar",overrideRequestedMove:true},text:"Below."});
  delete a.objects.at(-1).startingLocation;
  const s = initialState(a);
  assert.doesNotMatch(JSON.stringify(briefing(a,s)),/"ring"/);
  const t = resolve(a,s,south);
  assert.deepEqual(t.state.positions.ring,{kind:"floor",location:"dunes"});
  assert.equal(t.state.location,"cellar");
  assert.doesNotMatch(t.reply,/Lost/);
});

test("check contact after entry, interrupt the command, then undo and retry the same theft", async () => {
  const a = draft();
  a.locations[1].onEnter = [{effect:set("world.entered",true), text:"Mint."}];
  a.objects[2].startingLocation = "garden";
  patrol(a,"thief",[{if:[{"world.entered":true},{"player.carriedCount":1}],
    effects:[sweep(["ring","coin"],cache), set("roll",{rnd:[1,20]})],
    text:"You feel a tug.", interrupt:true, depart:cache}]);
  patrol(a,"guard",[{if:{carrying:"ring"},effect:set("seen",true), text:"A whistle."}]);
  const original = fresh(a,"Sam",123);
  const s = advance(a,original,{text:"take"},await run(a,original.state, action("take","ring")));
  const copy = structuredClone(s);
  const turn = await run(a,s.state,south,action("move","north"));
  assert.deepEqual(s,copy);
  assert.equal(turn.state.location,"garden");
  assert.equal(turn.state.properties["world.seen"],true);
  assert.equal(turn.state.positions.thief.location,"cellar");
  assert.equal(turn.state.positions.coin.location,"cellar");
  assert.equal(turn.state.positions.ring.location,"cellar");
  assert.match(turn.reply,/Mint.*tug.*whistle/s);
  assert.doesNotMatch(JSON.stringify(briefing(a,turn.state)) + turn.reply,/cellar|previous|retired|pursuing/);
  const restored = rewind(a,advance(a,s,{text:"south"},turn),{action:"undo"});
  assert.deepEqual(restored.state,s.state);
  assert.deepEqual((await run(a,restored.state,south)).state,turn.state);
  assert.deepEqual(fresh(a,"Sam",123).state,original.state);
});

test("unsuccessful contact cannot withdraw a guard, interrupt or roll a die", () => {
  const a = draft();
  patrol(a,"guard",[{effect:move("ring",inventory,cache),eachStationary:{property:"die",value:{rnd:[1,20]}},
    depart:"offstage",text:"Gone.",interrupt:true}],["dunes","dunes"]);
  const t = resolve(a,resolve(a,initialState(a),wait).state,wait);
  assert.equal(t.state.random,"0");
  assert.equal(t.interrupted,false);
  assert.doesNotMatch(t.reply,/Gone/);
  assert.equal(t.state.positions.guard.location,"dunes");
});

test("a patrol advancing out of sight makes a look undoable without exposing its next position", async () => {
  const a = draft();
  patrol(a,"guard",[{text:"Halt!"}],["cellar","dunes"]);
  const original = fresh(a,"Sam");
  const t = await run(a,original.state,action("look"));
  assert.doesNotMatch(t.reply + JSON.stringify(scene(a,t.state)),/cellar|guard|Halt/i);
  assert.equal(t.state.positions.guard.location,"cellar");
  assert.deepEqual(rewind(a,advance(a,original,{text:"look"},t),{action:"undo"}).state, original.state);
});

test("a thrown object lands here and gives the next step an unambiguous source", () => {
  const a = draft();
  a.interactions.push({verb:"throw",targetId:"coin",gmActionMeaning:"Throw the coin.",
    effect:move("coin",inventory,here),onSuccess:"Clink!"});
  const s = initialState(a);
  s.positions.coin = held;
  const t = resolve(a,s,action("throw","coin"));
  assert.deepEqual(t.state.positions.coin,{kind:"floor", location:"dunes"});
  assert.match(t.reply,/Clink/);
});

test("offline cases accept a repeatable seed, default to zero and reject invalid seeds", async () => {
  const a = draft({effect:set("roll",{rnd:[1,20]})});
  const file = {version:1,turns:[]};
  assert.equal((await replay(a,file)).run.state.random,"0");
  assert.equal((await replay(a,{...file,seed:23})).run.state.random,"23");
  for (const seed of [-1,1.5,null,"23"]) await assert.rejects(replay(a,{...file,seed}),/seed/);
});


test("a pursuing guard can block a route or spell without spending a charge, while automatic travel still works", () => {
  const a = draft();
  const group = patrol(a, "guard", [{text:"Boots."}], ["garden","dunes","garden"]);
  Object.assign(group, {pursueIn:["dunes","garden"], blockRetreat:true, blockText:"The guard bars your retreat."});
  a.interactions.push({verb:"chant",gmActionMeaning:"Say the spell.",
    effects:[set("world.roll",{rnd:[1,6]}),{type:"movePlayer",to:"garden"}],onSuccess:"Gone."});
  const start = initialState(a);
  const s = resolve(a,resolve(a,start,wait).state,wait).state;
  assert.equal(s.roaming.guard.previous,"garden");
  for (const attempt of [south,action("chant")]) {
    const t = resolve(a,s,attempt);
    assert.equal(t.outcome,"blocked");
    assert.match(t.reply,/bars your retreat/);
    assert.equal(t.state.location,"dunes");
    assert.equal(t.state.random,start.random);
    assert.equal(t.state.properties["world.roll"],0);
    assert.equal(t.state.visits.garden,undefined);
  }
  a.world.onTurnStepEnd = [{effect:{type:"movePlayer",to:"garden"},text:"A wave sweeps you away."}];
  const carried = resolve(a,s,south);
  assert.equal(carried.state.location,"garden");
  assert.match(carried.reply,/wave sweeps/);
  a.world.onTurnStepEnd = undefined;
  a.locations[0].dark = true;
  const dark = resolve(a,{...s,paths:{dunes:{south:"traveled"}}},south);
  assert.equal(dark.outcome,"blocked");
  assert.doesNotMatch(dark.reply,/guard|retreat/);
});

test("a thrown die belongs only to a surviving stationary member, and undo and replay preserve it", async () => {
  const a = draft();
  patrol(a, "guard", [{ minStationary:1, eachStationary:{property:"die",value:{rnd:[1,200]}},
    text:"A knife flashes." }, {text:"Footsteps."}], ["dunes","dunes"]);
  const original = fresh(a,"Sam",31);
  const first = await run(a,original.state,wait);
  assert.match(first.reply,/Footsteps/);
  assert.equal(first.state.random,"31");
  const saved = advance(a,original,{text:"wait"},first);
  const next = await run(a,saved.state,wait);
  assert.match(next.reply,/knife flashes/);
  assert.ok(next.state.properties["guard.die"] > 0);
  assert.notEqual(next.state.random,"31");
  const undo = rewind(a,advance(a,saved,{text:"wait"},next),{action:"undo"});
  assert.deepEqual((await run(a,undo.state,wait)).state,next.state);
});

test("a remote refusal cannot skip a patrol and a loose item cannot skip a consequential pickup", () => {
  const station = structuredClone(tram);
  station.world = {};
  patrol(station, "guard", [{ text:"Stop!" }], [station.startingLocation]).advanceOn = ["insert-fare"];
  const s = initialState(station);
  assert.equal(briefing(station,s).freeRefusals?.["insert-fare"],undefined);
  assert.match(resolve(station,s,action("insert-fare")).reply,/Stop!/);

  const a = draft();
  patrol(a,"guard",[{text:"Hands off!",interrupt:true}],["dunes"]).advanceOn = ["take"];
  a.interactions.push({verb:"sell",targetId:"gate",gmActionMeaning:"Sell a loose item.",
    parameters:{item:{type:"object",required:true}}, effect:move("parameters.item",{system:"reachable"},offstage),onSuccess:"Sold."});
  const sell = action("sell","gate",{parameters:{item:"kite"}});
  const state = initialState(a);
  const refused = resolve(a,state,sell);
  assert.match(refused.reply,/separately/);
  assert.equal(refused.state.positions.kite.kind,"initial");
  const taken = resolve(a,state,action("take","kite"));
  assert.equal(taken.interrupted,true);
  assert.match(taken.reply,/Hands off/);
  assert.equal(resolve(a,taken.state,sell).state.positions.kite.kind,"offstage");
});

test("generated container verbs can advance the same patrol as declared actions", () => {
  const a = draft();
  patrol(a,"guard",[{text:"That latch is loud."}],["dunes"]).advanceOn = ["put","close"];
  const t = resolve(a,initialState(a),action("close","bag"));
  assert.match(t.reply,/latch is loud/);
});

test("transfer keywords and author-defined rooms have separate syntax, even when the room is called here or offstage", () => {
  const a = draft({effect:move("ring",offstage,here)},
    {effect:move("coin",here,{location:"offstage"})}, {effect:move("kite",here,{location:"here"})});
  delete a.objects.at(-1).startingLocation;
  for (const id of ["here","offstage"]) a.locations.push({id,name:id,description:"A real room.",routes:[]});
  const t = resolve(a,initialState(a),wait);
  assert.deepEqual(t.state.positions.ring,{kind:"floor",location:"dunes"});
  assert.deepEqual(t.state.positions.coin,{kind:"floor",location:"offstage"});
  assert.deepEqual(t.state.positions.kite,{kind:"floor",location:"here"});
  a.world.onTurnStepEnd[0].effect.to = "offstage";
  assert.throws(() => initialState(a),/\.to/);
});

test("automatic transfers alternate between fresh copies and removal using one step snapshot", () => {
  const a = draft({effect:move("ring",offstage,here)}, {effect:move("ring",here,offstage)},
    {if:{offstage:"ring"},effect:set("seen",true)},
    {if:{notOffstage:"ring"},effect:set("entered",true)});
  const ring = a.objects.at(-1);
  delete ring.startingLocation;
  ring.properties = { charge: 3 };
  ring.onTurnStepEnd = [{ effect: { type: "decrement", property: "charge", amount: 1 } }];
  const start = initialState(a);
  assert.deepEqual(start.positions.ring, {kind:"offstage"});
  const introduced = resolve(a,start,wait).state;
  assert.deepEqual(introduced.positions.ring, {kind:"floor",location:"dunes"});
  assert.equal(introduced.properties["ring.charge"],3);
  assert.equal(introduced.properties["world.seen"],true);
  assert.equal(introduced.properties["world.entered"],false);
  const heldRing = resolve(a,introduced,action("take","ring")).state;
  assert.equal(heldRing.positions.ring.kind,"held");
  assert.equal(heldRing.properties["ring.charge"],2);
  assert.equal(heldRing.properties["world.entered"],true);
  const gone = resolve(a,heldRing,action("drop","ring",{method:"drop",destination:"here"})).state;
  assert.deepEqual(gone.positions.ring, {kind:"offstage"});
  assert.ok(!gone.lost);
  const freshRing = resolve(a,gone,wait).state;
  assert.deepEqual(freshRing.positions.ring, introduced.positions.ring);
  assert.equal(freshRing.properties["ring.charge"],3);
  assert.ok(!freshRing.lost);
});
