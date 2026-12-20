import test from "node:test";
import assert from "node:assert/strict";
import { briefing, initialState, play, resolveProposal, scene } from "../engine/index.ts";
import { action, operations } from "../engine/tests/operations.ts";
import { fresh, advance, rewind, view } from "../backend/run.ts";
import { references } from "../scripts/references.mjs";
import starter from "../authoring/templates/starter.json" with { type: "json" };

const wait = action("wait");
const look = action("look");
const open = action("open", "gate");
const set = (property, value) => ({type:"set", property, value});
const tick = property => ({effect:{type:"decrement",property,amount:1}});
const order = (a,s,...actions) => play(a,s,"try this",operations(...actions));

function story(air = 6) {
  const a = structuredClone(starter);
  a.player = {properties:{breathless:false, remaining:10},onTurnStart:[tick("remaining")]};
  a.locations[1].id = "cabin";
  a.locations[0].routes[0].to = "cabin";
  a.endings[0].if[0].at = "cabin";
  Object.assign(a.locations[1], {
    properties:{air:{initial:air,max:10,label:"oxygen"},leaking:true,empty:false},
    onTurnStepEnd:[{...tick("air"),if:{"cabin.leaking":true},text:"Air hisses.",guidance:"A quiet hiss."}],
    onPropertyChange:[{if:{"cabin.air":{becomes:0}},effect:set("empty",true),text:"Empty tank!",interrupt:true}],
    onTurnStart:[{if:[{at:"cabin"},{"cabin.air":0}],effect:set("player.breathless",true),text:"You gasp."}]
  });
  a.locations.push({id:"stream",name:"Stream",description:"A pool.",routes:[],
    properties:{fish:{initial:0,max:3,label:"trout"}},
    onTurnEnd:[{effect:{type:"increment",property:"fish",amount:1},text:"A fish returns."}]});
  a.interactions.push({verb:"seal",aliases:["seal"],targetId:"gate",choiceText:"seal the leak",
    actionDescription:"Seal the cabin remotely.",effect:set("cabin.leaking",false),onSuccess:"You close the valve."});
  return a;
}

test("three steps cost three air and one turn, then undo restores every clock", async () => {
  const a = story();
  const start = fresh(a,"Explorer");
  const s = start.state;
  assert.equal(s.properties["player.remaining"],9);
  assert.equal(s.properties["stream.fish"],0);
  const turn = await order(a,s,look,open,wait);
  const props = turn.state.properties;
  assert.equal(props["cabin.air"],3);
  assert.equal(props["stream.fish"],1);
  assert.equal(props["player.remaining"],8);
  assert.doesNotMatch(JSON.stringify([turn.reply,turn.event,briefing(a,turn.state)]),/hiss|oxygen|trout|fish returns/i);
  const saved = advance(a,start,{text:"look, open, wait"},turn);
  assert.equal(saved.state.properties["stream.fish"],1);
  assert.deepEqual(rewind(a,saved,{action:"undo"}).state,s);
  const repaired = await order(a,turn.state,action("seal","gate"),wait);
  assert.equal(repaired.state.properties["cabin.air"],3);
  assert.equal(repaired.state.properties["cabin.leaking"],false);
  const remote = await order(a,repaired.state,wait);
  const arrived = await play(a,remote.state,"south",operations());
  assert.equal(arrived.state.properties["stream.fish"],3);
  assert.match(scene(a,arrived.state).description,/3\/10 oxygen/);
});

test("zero air while away is silent and does not interrupt, but still matters on arrival", async () => {
  const a = story(1);
  const cabin = a.locations[1];
  cabin.onTurnStepEnd[0].interrupt = true;
  const outside = await order(a,initialState(a),wait,open);
  assert.equal(outside.state.properties["gate.open"],true);
  assert.equal(outside.state.properties["cabin.empty"],true);
  assert.equal(outside.state.properties["player.breathless"],false);
  assert.doesNotMatch(outside.reply,/tank|hiss|gasp/i);
  const enter = await play(a,outside.state,"south",operations());
  assert.match(enter.reply,/You gasp/);
  assert.doesNotMatch(enter.reply,/Empty tank/);
  const b = story(2);
  const atZero = await order(b,initialState(b),open,action("move","south"));
  assert.match(atZero.reply,/Empty tank!.*You gasp/);
  assert.doesNotMatch(atZero.reply,/hiss/);
  const c = story(3);
  const inside = await order(c,initialState(c),open,action("move","south"));
  const leave = await play(c,inside.state,"north",operations());
  assert.match(leave.reply,/Air hisses/);
  assert.doesNotMatch(leave.reply,/Empty tank|You gasp/);
});

test("one snapshot per phase, including remote rules, activation and silent limits", async () => {
  const a = story();
  a.locations[0].properties = {sampled:false, started:false};
  a.locations[0].onTurnEnd = [{if:{"stream.fish":1},effect:set("sampled",true)}];
  a.locations[0].onTurnStart = [{if:{"stream.fish":1},effect:set("started",true)}];
  a.objects[1].properties.time = 5;
  a.objects[1].onTurnEnd = [tick("time")];
  a.objects[1].onTurnStart = [tick("time")];
  const s = initialState(a);
  assert.equal(s.properties["gate.time"],4);
  for (const text of ["help","inv","hint","hello"]) {
    const t = await play(a,s,text,operations());
    assert.deepEqual(t.state.properties,s.properties);
  }
  const blocked = resolveProposal(a,s,action("take","gate"));
  assert.equal(blocked.outcome,"blocked");
  assert.equal(blocked.state.properties["dunes.sampled"],false);
  assert.equal(blocked.state.properties["dunes.started"],true);
  assert.equal(blocked.state.properties["gate.time"],2);
  const next = await order(a,blocked.state,wait,look);
  assert.equal(next.state.properties["dunes.sampled"],true);
  assert.equal(next.state.properties["gate.time"],0);
});

test("turn-end loss cancels start in stopped and model-completed orders", async () => {
  const a = story();
  a.endings.unshift({if:{"stream.fish":1},outcome:"lose",text:"Time ran out."});
  for (const op of [wait,action("take","gate")]) {
    const s = initialState(a);
    const t = await play(a,s,"try", {async converse(_,perform) {
      const result = perform(op);
      if (op !== wait) assert.equal(result.stop,"loss");
      return op === wait ? "You wait." : "";
    }});
    assert.equal(t.state.lost,true);
    assert.equal(t.state.properties["player.remaining"],9);
    assert.match(t.reply,/Time ran out\.$/);
    assert.deepEqual((await order(a,t.state,wait)).state,t.state);
  }
  const won = await order(a,initialState(a),open,action("take","kite"),action("move","south"));
  assert.equal(won.state.won,true);
  assert.equal(won.state.properties["stream.fish"],0);
});

test("remote movement is ineligible, location property references include timings and interaction writes", () => {
  const a = story();
  a.locations[1].onTurnStepEnd.unshift({effect:{type:"movePlayer",to:"dunes"},text:"You fall."});
  const turn = resolveProposal(a,initialState(a),wait);
  assert.equal(turn.state.properties["cabin.air"],5);
  assert.doesNotMatch(turn.reply,/fall/);
  const paths = id => references(a,id).matches[0].references;
  assert.ok(paths("cabin.air").includes("locations[1].onTurnStepEnd[1].effect.property"));
  assert.ok(paths("cabin.leaking").includes("interactions[1].effect.property"));
  assert.ok(paths("stream.fish").includes("locations[2].onTurnEnd[0].effect.property"));
  assert.ok(paths("player.remaining").includes("player.onTurnStart[0].effect.property"));
});

test("a stopped tool cannot lose a critical reaction at either command boundary", async () => {
  for (const phase of ["onTurnEnd", "onTurnStart"]) {
    const a = story();
    a.locations[0].properties = { pressure:{initial:phase === "onTurnStart" ? 2 : 1,max:3,label:"kPa"} };
    a.locations[0][phase] = [tick("pressure")];
    a.locations[0].onPropertyChange = [{
      if:{"dunes.pressure":{becomes:0}},text:"Emergency pressure warning!",interrupt:true
    }];
    const run = fresh(a,"Explorer");
    assert.equal(view(a,run).opening.split("kPa").length,2);
    for (const op of [action("take","gate"),wait]) {
      const turn = await play(a,run.state,"try", {async converse(_,perform) {
        const evidence = perform(op);
        if (op !== wait) assert.deepEqual(evidence.result.warnings,["Emergency pressure warning!"]);
        return "Nothing useful.";
      }});
      assert.equal(turn.reply.split("Emergency pressure warning!").length,2);
    }
  }
});
