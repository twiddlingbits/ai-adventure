import test from "node:test";
import assert from "node:assert/strict";
import { briefing, initialState, play, resolveProposal } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";
import { fresh, advance, rewind } from "../../backend/classic/playthrough.ts";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };

const set = (property, value) => ({ type: "set", property, value });
const command = (verb, targetId, fields) => ({
  verb, targetId, gmActionMeaning: verb, onSuccess: "Done.", ...fields,
});
const step = (a, s, verb, id, args) => resolveProposal(a, s, action(verb, id, args));

function gateStory() {
  const a = structuredClone(starter);
  const gate = a.objects[1];
  gate.properties.alarm = false;
  gate.onPropertyChange = [
    { if: { "gate.open": { becomes: true } }, effect: set("alarm", true), text: "The bell rings." },
    { if: { "gate.alarm": { becomes: true } }, text: "The watchman arrives." },
  ];
  Object.assign(a.interactions[0], {
    onSuccess: [
      { if: [{ "gate.open": { becomes: true } }, { "gate.alarm": true }], text: "The alarm is on." },
      { text: "No alarm." },
    ],
  });
  a.interactions.push(command("close", "gate", { effect: set("open", false) }));
  return a;
}

test("opening rings once, settled results see the alarm, reactions never cascade", () => {
  const a = gateStory();
  const start = initialState(a);
  const opened = step(a, start, "open", "gate");
  assert.match(opened.reply, /The alarm is on/);
  assert.deepEqual(opened.notices, ["The bell rings."]);
  assert.deepEqual(start.properties, { "gate.open": false, "gate.alarm": false });
  const wait = step(a, opened.state, "wait");
  const repeat = step(a, wait.state, "open", "gate");
  assert.doesNotMatch(wait.reply + repeat.reply, /rings|watchman/);
  const closed = step(a, repeat.state, "close", "gate");
  assert.deepEqual(step(a, closed.state, "open", "gate").notices, ["The bell rings."]);
  a.interactions.push(command("raise", "gate", { effects: [set("open", true), set("alarm", true)] }));
  assert.deepEqual(step(a, initialState(a), "raise", "gate").notices, ["The bell rings.", "The watchman arrives."]);
});

function timer() {
  const a = structuredClone(starter);
  a.objects.push({
    id: "bomb", name: "Bomb", startingLocation: "dunes", aliases: [], examination: "A timer.",
    properties: { ticks: { initial: 1, max: 3 }, armed: true, exploded: false },
    onTurnStepEnd: [{ if: { "bomb.armed": true }, effect: { type: "decrement", property: "ticks" } }],
    onPropertyChange: [
      { if: [{ "bomb.ticks": { becomes: 0 } }, { "bomb.armed": true }], effect: set("exploded", true), text: "Boom!" },
      { if: [{ "bomb.ticks": { becomes: 0 } }, { "bomb.armed": { becomes: false } }], text: "Just in time." },
    ],
  });
  a.interactions.push(command("disarm", "bomb", { effect: set("armed", false) }),
    command("arm", "bomb", { effect: set("armed", true) }));
  a.endings.push({ outcome: "lose", if: { "bomb.exploded": true }, text: "Time ran out." });
  return a;
}

test("disarming before step end stops the countdown immediately", () => {
  const a = timer();
  const safe = step(a, initialState(a), "disarm", "bomb");
  assert.equal(safe.state.properties["bomb.ticks"], 1);
  assert.equal(safe.state.lost, undefined);
  assert.doesNotMatch(safe.reply, /Just in time|Boom/);
  const later = step(a, safe.state, "arm", "bomb");
  assert.equal(later.state.lost, true);
  a.objects.at(-1).properties.ticks.initial = 2;
  const early = step(a, initialState(a), "disarm", "bomb");
  assert.equal(early.state.properties["bomb.ticks"], 2);
  assert.doesNotMatch(early.reply, /Just in time/);
});

test("a costly refusal can trigger a loss and undo restores the entire step", async () => {
  const a = timer();
  a.interactions[1].blockers = [{ if: { notCarrying: "kite" }, text: "No tool.", failureEvent: "A wire snaps." }];
  const start = fresh(a, "Traveler");
  const text = "Disarm";
  const turn = await play(a, start.state, text, operations(action("disarm", "bomb")));
  assert.equal(turn.state.lost, true);
  assert.match(turn.reply, /Boom!/);
  assert.match(turn.reply, /Time ran out/);
  const saved = advance(a, start, { text }, turn);
  assert.deepEqual(rewind(a, saved, { action: "undo" }).state, start.state);
});

test("water rises over time, bailing stops at the floor and a net zero change stays silent", () => {
  const a = structuredClone(starter);
  a.objects.push({
    id: "boat", name: "Boat", aliases: [], startingLocation: "dunes", examination: "Leaking.",
    properties: { water: { initial: 2, min: 1, max: 4 }, spent: false },
    onTurnStepEnd: [{ effect: { type: "increment", amount: 1, property: "water" } }],
    onPropertyChange: [{ if: { "boat.water": { becomes: 2 } }, text: "Water at your ankles." }],
  });
  a.interactions.push(command("bail", "boat", { effects: [
    set("spent", true), { type: "decrement", property: "water", amount: 2 },
  ] }));
  const first = step(a, initialState(a), "bail", "boat");
  assert.equal(first.state.properties["boat.water"], 2);
  assert.doesNotMatch(first.reply, /ankles/);
  const full = [1, 2, 3].reduce(s => step(a, s, "wait").state, first.state);
  assert.equal(full.properties["boat.water"], 4);
  a.objects.at(-1).properties.water.initial = 1;
  const dry = initialState(a);
  const blocked = step(a, dry, "bail", "boat");
  assert.equal(blocked.outcome, "blocked");
  assert.deepEqual(blocked.state, { ...dry, properties: { ...dry.properties, "boat.water": 2 } });
  assert.deepEqual(blocked.notices, ["Water at your ankles."]);
});

test("two lights going out share visibility regardless of object order", () => {
  const a = structuredClone(starter);
  a.locations[0].dark = "Darkness falls.";
  for (const obj of a.objects) {
    Object.assign(obj.properties ??= {}, { on: true, power: { initial: 1, max: 2 } });
    obj.givesLightIf = { [obj.id + ".on"]: true };
    obj.onTurnStepEnd = [{ effect: { type: "decrement", property: "power" } }];
    obj.onPropertyChange = [{ if: { [obj.id + ".power"]: { becomes: 0 } }, text: obj.name + " fades.", effect: set("on", false) }];
  }
  for (let i = 0; i < 2; i++) {
    const turn = step(a, initialState(a), "wait");
    assert.deepEqual([...turn.notices].sort(), ["Gate fades.", "Kite fades."]);
    assert.equal(turn.state.properties["gate.on"], false);
    assert.equal(turn.state.properties["kite.on"], false);
    a.objects.reverse();
  }
});

test("a consume effect cannot expose a hidden adjustment in either order", () => {
  const a = structuredClone(shed);
  a.objects.find(o => o.id === "ruby").properties = { glow: { initial: 0, max: 2 } };
  a.objects.push({ id: "coin", name: "Coin", aliases: [], portable: true, startingLocation: "shed", examination: "Brass." });
  const effects = [{ type: "moveObject", objectId: "coin", to: { system: "offstage" } }, { type: "increment", property: "ruby.glow", amount: 1 }];
  a.interactions.push(command("charge", "chest", { effects }));
  for (let i = 0; i < 2; i++) {
    const s = step(a, initialState(a), "take", "coin").state;
    assert.ok(!briefing(a, s).actions.some(x => x.verb === "charge"));
    const refused = step(a, s, "charge", "chest");
    assert.deepEqual(refused.state, s);
    const opened = step(a, s, "open", "chest").state;
    assert.ok(briefing(a, opened).actions.some(x => x.verb === "charge"));
    effects.reverse();
  }
});

test("invalid transitions, guards, automatic writes and effects identify the author field", () => {
  for (const rule of [
    { if: { "gate.open": { becomes: 0 } } },
    { if: { "gate.open": true } },
    { if: { "gate.open": { becomes: false } }, effect: set("open", true) },
    { if: { "kite.flying": { becomes: true } } },
    { if: { "gate.latch": { becomes: true } }, effect: set("alarm", false) },
    { if: [{ "gate.open": { becomes: false } }, { "gate.latch": { becomes: true } }], effect: set("latch", false) },
  ]) {
    const a = gateStory();
    a.objects[0].properties = { flying: false };
    a.objects[1].properties.latch = false;
    a.objects[1].onPropertyChange.push({ text: "Invalid.", ...rule });
    assert.throws(() => initialState(a), /gate\.onPropertyChange\[2\]/);
  }
  for (const effect of [set("armed", true), { type: "decrement", property: "armed" },
    { type: "increment", property: "bomb.ticks", amount: 1 }, { type: "increment", property: "ticks" }]) {
    const a = timer();
    a.objects.at(-1).onTurnStepEnd = [{ effect }];
    assert.throws(() => initialState(a), /bomb\.onTurnStepEnd/);
  }
});

test("duplicate rules are rejected even when tests and placement fields are reordered", () => {
  const a = structuredClone(shed);
  const opened = { "chest.open": { becomes: true } };
  a.objects.find(o => o.id === "chest").onPropertyChange = [
    { if: [opened, { item: "ruby", inside: "chest" }], text: "A red flash." },
    { if: [{ inside: "chest", item: "ruby" }, opened], text: "The ruby glows." },
  ];
  assert.throws(() => initialState(a), /duplicate change trigger/);
});

test("a reaction can require two transitions in the same step", () => {
  const a = timer();
  delete a.objects.at(-1).onTurnStepEnd[0].if;
  const start = initialState(a);
  const both = step(a, start, "disarm", "bomb");
  assert.deepEqual(both.notices, ["Just in time."]);
  assert.equal(both.state.lost, undefined);
  const alreadySafe = initialState(a);
  alreadySafe.properties["bomb.armed"] = false;
  const onlyTicks = step(a, alreadySafe, "wait");
  assert.equal(onlyTicks.state.properties["bomb.ticks"], 0);
  assert.doesNotMatch(onlyTicks.reply, /Just in time/);
});

test("discovery, landing, entry, reaction, next-turn consequence and ending stay in order", async () => {
  const a = structuredClone(starter);
  a.player = { properties: { fell: false, caught: false },
    onPropertyChange: [{ if: { "player.fell": { becomes: true } }, text: "Bruised.", interrupt: true }] };
  a.objects[0].discovery = [{ text: "A clue.", verbatim: true }];
  a.locations[0].onTurnStepEnd = [{ effect: {type:"movePlayer",to:"garden"}, text:"You land.", interrupt:true }];
  a.locations[1].onEnter = [{ effect: set("player.fell",true), text: "Coins scatter." }];
  a.locations[1].onTurnStart = [{if:{at:"garden"},effect:set("player.caught",true), text:"A claw."}];
  a.endings = [{ outcome:"lose", if:{"player.caught":true}, text:"Defeat." }];
  const s = initialState(a);
  const read = resolveProposal(a, s, { kind:"question", topic:"inspect", target:"kite" });
  assert.deepEqual(read.state, s);
  assert.doesNotMatch(read.reply, /clue/);
  const examine = action("examine","kite");
  const turn = await play(a,s,"read it",operations(examine));
  assert.equal(turn.reply, "One ribbon has come loose. A clue. You land. Coins scatter. Bruised. A claw. Defeat.");
  assert.equal(resolveProposal(a,s,examine).reply, turn.reply);
});

test("an unchanged step checks state endings and a compound fallback ends with the ending", async () => {
  const a = structuredClone(starter);
  const s = initialState(a);
  // Isolate the step check with a nonterminal save that already meets the condition.
  a.endings = [{outcome:"win", if:{at:"dunes"}, text:"Here."}];
  assert.equal(step(a,s,"look").state.won,true);
  assert.equal(step(a,s,"take","gate").state.won,true);
  a.player = {properties:{power:{initial:2,max:2,label:"units"}},
    onTurnStepEnd:[{ effect:{type:"decrement",property:"power"} }],
    onPropertyChange:[{if:{"player.power":{becomes:0}},text:"Out of power.",interrupt:true}]};
  a.endings = [{outcome:"lose", if:{"player.power":0},text:"You lose."}];
  const lost = await play(a, initialState(a),"look, wait",operations(action("look"), action("wait")));
  assert.match(lost.reply,/Out of power.*0\/2 units.*You lose\.$/);
});

test("inactive local step rules allow a continuous transfer, active rules require the pickup", () => {
  const a = structuredClone(starter);
  a.player = {properties:{time:2}};
  a.locations[0].onTurnStepEnd = [{if:{"gate.open":true},effect:{type:"decrement",property:"player.time",amount:1}}];
  a.interactions.push(command("toss","gate",{parameters:{item:{type:"object",required:true}},
    effect:{type:"moveObject",from: { system: "reachable" },objectId:"parameters.item",to: { system: "offstage" }}}));
  const s = initialState(a);
  assert.equal(step(a,s,"toss","gate",{parameters:{item:"kite"}}).state.positions.kite.kind,"offstage");
  a.locations[0].onTurnStepEnd[0].if = {carrying:"kite"};
  const blocked = step(a,s,"toss","gate",{parameters:{item:"kite"}});
  assert.equal(blocked.outcome,"blocked");
  assert.match(blocked.reply,/separately/);
});

test("a remote tree grows on every action, silently until the player can see it", async () => {
  const a = structuredClone(starter);
  a.objects.push({ id:"tree", name:"Tree", aliases:[], startingLocation:"garden", examination:"A young tree.",
    properties:{height:{initial:1,max:10,label:"feet"}},
    onTurnStepEnd:[{effect:{type:"increment",property:"height",amount:1}}],
    onPropertyChange:[{if:{"tree.height":{becomes:2}},text:"A leaf unfurls.",interrupt:true}]
  });
  const s = initialState(a);
  assert.equal(s.properties["tree.height"], 1);
  const order = await play(a,s,"look then open the gate",operations(action("look"), action("open","gate")));
  assert.equal(order.state.properties["tree.height"], 3);
  assert.doesNotMatch(order.reply, /leaf|feet|tree/i);
  const garden = await play(a,order.state,"south",operations());
  assert.equal(garden.state.properties["tree.height"],4);
  const examined = step(a, garden.state, "examine", "tree");
  assert.match(examined.reply, /5\/10 feet/);
});
