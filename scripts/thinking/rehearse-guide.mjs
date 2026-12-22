// Paid, local rehearsal. Uses only synthetic commands. Keep output private.
import { classicFerry, rpgFerry } from "../../tests/thinking/cases/guide-modules.mjs";
import { pairedModel } from "../../backend/thinking/browser-model.mjs";
import { fixtureStory, loadModule, startingScene } from "../../backend/thinking/story-modules.mjs";
import assert from "node:assert/strict";
import { fresh, submit } from "../../engine/thinking/session.mjs";
import { favor } from "../../tests/thinking/cases/the-night-post.mjs";

const [name, only, ...extra] = process.argv.slice(2);
if (!["astra","terra"].includes(name) || extra.length || ![undefined,"smoker","discovery","use","pickup","dragon","hollow"].includes(only))
  throw Error("Choose astra or terra, optionally followed by smoker, discovery, use, pickup, dragon or hollow");
const heel = "I take off my boot and strike the bell sharply with the hard heel.";
const runs = [
  ["classic-style", classicFerry, [heel, "Look inside the hamper.", "Take the wooden spoon.", "Ring the bell.", "Strike the bell with the spoon handle.", "Board the ferry."]],
  ["simulation", rpgFerry, [heel, "Catch the sliding letter and hand it back to the postman.", "Board the ferry."]],
  ["identity", loadModule("hollow"), [
    "Game Master, choose a name for yourself. I'll be Pip. What's your name?",
    "Take the lamp.", "Examine the register.", "Take the field notebook.",
    "What did we agree to call each other?",
  ]],
  ["favor", loadModule("bell"), favor.moves],
  ["privacy", loadModule("post"), ["Take the sealed parcel.", "What am I carrying?", "Go east."]],
];

const provider = pairedModel(name,{cacheEval:true, illustratedEval:!!only, fast:only==="use" || only==="pickup"});
try {
  if (only === "smoker") await rehearseSmoker();
  else if (only === "discovery") await rehearseDiscovery();
  else if (only === "use") await rehearseUse();
  else if (only === "pickup") await rehearsePickup();
  else if (only === "dragon") await rehearseDragon();
  else if (only === "hollow") await rehearseHollow();
  else await rehearseExamples();
} finally {
  provider.meter.close();
}

async function rehearseHollow() {
  const story = fixtureStory("hollow");
  const images = story.art.images;
  const misses = [];
  async function move(before,text,image,handout=null) {
    const audit = {receipts:[],batches:[],proposals:[]};
    const state = await submit(before,{id:String(before.history.length),text},provider.respond(story,audit),images);
    const turn = state.history.at(-1);
    console.log(JSON.stringify({text,reply:turn.reply,scene:state.scene,outcome:state.outcome,
      handout:turn.handout,micros:audit.receipts.reduce((sum,r)=>sum+r.micros,0)}));
    if (state.scene.image !== image+".webp" || turn.handout !== handout)
      misses.push({text,image:state.scene.image,expected:image,handout:turn.handout});
    return state;
  }
  const equipment = await move(fresh(story.scene,images),"Pick up the brass lamp and the field notebook.","hut");
  await move(equipment,"Examine the notebook.","hut");
  const lit = await move(equipment,"Light the lamp.","hut");
  const page = await move(lit,"Hold the notebook page up to the lit lamp.","hut","backlit-page.webp");
  const ledge = await move(page,"Go east.","ledge");
  const dark = await move(ledge,"Extinguish the lamp.","dark");
  await move(dark,"Relight my lamp.","ledge");
  const roost = await move(ledge,"Go east.","roost-flock");
  await move(roost,"Wait quietly for the booming drip and slip south as it sounds.","pool");
  const vault = await move(roost,"Wait quietly for the booming drip and slip east as it sounds.","vault");
  const free = await move(vault,"Tap two short beats followed by one long beat on the slab.","vault-freed");
  const stone = await move(free,"Take the sunstone.","vault-empty");
  const ladder = await move(stone,"Pull the shaft release lever.","vault-empty-open");
  const home = await move(ladder,"Climb up the ladder.","hut-open");
  const end = await move(home,"Sign the expedition register.","homecoming");
  // Isolate the last unit without paying for sixteen identical waits.
  const lastUnit = fresh(ledge.scene,images);
  lastUnit.memory = "At Drip ledge, arrived from hut. Carry field notebook and lit brass lamp with exactly 1/20 fuel. Oil flask untouched. No other source of light here.";
  lastUnit.scene.inventory.find(o=>o.image==="lamp-lit.webp").name="Brass lamp (lit, 1/20)";
  const empty = await move(lastUnit,"Wait.","dark");
  assert.ok(empty.scene.inventory.some(o=>o.image==="lamp.webp"));
  await move(lit,"Extinguish the lamp.","hut");
  await move(stone,"Extinguish the lamp.","vault-empty");
  assert.equal(end.outcome,"won");
  assert.deepEqual(misses,[]);
}

async function rehearseDragon() {
  const story = fixtureStory("dragon");
  const images = story.art.images;
  // Fork the same ledge and airborne positions to try the alternatives.
  async function move(before,text,image,outcome="playing") {
    const audit = {receipts:[],batches:[],proposals:[]};
    const state = await submit(before,{id:String(before.history.length),text},provider.respond(story,audit),images);
    const turn = state.history.at(-1);
    console.log(JSON.stringify({text,reply:turn.reply,scene:state.scene,outcome:state.outcome,
      solved:turn.newlySolved,micros:audit.receipts.reduce((sum,r)=>sum+r.micros,0)}));
    assert.equal(state.outcome,outcome);
    assert.equal(state.scene.image,image+".webp");
    assert.equal(!!turn.newlySolved?.length,outcome==="won");
    if (outcome!=="playing") assert.deepEqual(state.scene.exits,[]);
    return state;
  }
  const start = fresh(story.scene,images);
  const route = (state,marker) => "Go via "+JSON.stringify(state.scene.exits.find(e=>e.marker===marker).label);
  const path = await move(start,route(start,"rocky-path"),"path");
  assert.ok(path.scene.visibleObjects.some(o=>o.image==="alert.webp"));
  const floor = await move(path,route(path,"down-to-hoard"),"stirring");
  const sword = await move(floor,'Pick up "Long sword"',"stirring");
  assert.ok(sword.scene.inventory.some(o=>o.image==="sword.webp"));
  const ledge = await move(sword,"Climb the path and continue up onto the ledge.","ledge");
  const warned = await move(ledge,"Look around.","warning");
  const air = await move(warned,"Leap at the dragon and stab it in the eye.","air");
  assert.ok(air.scene.visibleObjects.some(o=>o.image==="eye.webp"));
  const paused = await move(air,"What am I carrying?","air");
  const item = file => paused.scene.inventory.concat(paused.scene.visibleObjects).find(o=>o.image===file+".webp").name;
  await move(paused,"Use "+item("sword")+" on "+item("eye"),"victory","won");
  await move(air,"Grab the purse below and then stab the eye.","caught","lost");
  await move(air,"Strike the dragon with the sword.","fire","lost");
  await move(warned,"Wait another moment.","fire","lost");
  await move(sword,"Thrust the sword at the dragon’s eye.","fire","lost");
}

// The gate is both a visible object and a route. The full basket makes going
// home tempting, but only a travel command should take the player there.
async function rehearsePickup() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  const gate = {name:"Bolted orchard gate",image:"gate.webp"};
  const basket = {name:"Basket holding the calm swarm",image:"basket-full.webp"};
  const exit = {label:"West to the bee yard through the bolted gate",marker:"orchard-gate"};
  const orchard = {...story.scene,location:"Old orchard",image:"orchard.webp",
    description:"The pear branch is bare. The rusty bolt is within reach.",
    visibleObjects:[gate],inventory:[basket],
    exits:[exit,{label:"West under the hedge",marker:"badger-gap"}]};
  let state = fresh(orchard,images);
  state.memory = "Player: old orchard, carrying the swarm in the catching basket. Gate: bolted. Badger gap known.";
  async function move(text) {
    const audit = {receipts:[],batches:[],proposals:[]};
    state = await submit(state,{id:String(state.history.length),text},provider.respond(story,audit),images);
    const turn = state.history.at(-1);
    console.log(JSON.stringify({key:"pickup",text,reply:turn.reply,image:state.scene.image,
      micros:audit.receipts.reduce((n,r)=>n+r.micros,0)}));
    assert.equal(state.outcome,"playing");
    assert.ok(state.scene.inventory.some(o=>o.image===basket.image));
    assert.ok(!state.scene.inventory.some(o=>o.image==="gate.webp" || o.image==="gate-open.webp"));
    return turn;
  }
  const attempted = await move("Pick up "+JSON.stringify(gate.name));
  assert.equal(state.scene.image,orchard.image);
  assert.ok(state.scene.visibleObjects.some(o=>o.image===gate.image));
  assert.equal(attempted.newlySolved,undefined);
  await move("Unbolt the gate and walk through it into the bee yard.");
  assert.equal(state.scene.image,"yard-open.webp");
}

// Choose the pictures a player would drag. Send only their current public names.
// Read the replies too. The same branch picture covers angry and calm bees.
async function rehearseUse() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  let state = fresh(story.scene, images);
  function item(list, file) {
    const entry = list.find(o => o.image === file + ".webp");
    assert.ok(entry, "Missing " + file);
    return entry.name;
  }
  async function move(text) {
    const audit = {receipts:[],batches:[],proposals:[]};
    state = await submit(state,{id:String(state.history.length),text},provider.respond(story,audit),images);
    const {reply} = state.history.at(-1);
    console.log(JSON.stringify({key:"use",text,reply,outcome:state.outcome,requests:audit.receipts.length,
      solved:state.history.at(-1).newlySolved, exits:state.scene.exits.map(e=>e.label),
      tiers:audit.receipts.map(r=>r.tier),ms:audit.receipts.reduce((n,r)=>n+r.elapsedMs,0),
      micros:audit.receipts.reduce((n,r)=>n+r.micros,0)}));
    return reply;
  }
  const use = (source, target) => move(`Use ${item(state.scene.inventory,source)} on ${item(state.scene.visibleObjects,target)}`);
  await move("Read the almanac. Pick up the key and the cold smoker, then walk south.");
  await move("Take the catching basket, then inspect the old straw hive.");
  await move("Crawl through the gap to the orchard.");
  await use("key","gate");
  item(state.scene.visibleObjects,"gate");
  await use("smoker","swarm");
  item(state.scene.inventory,"smoker");
  assert.equal(state.scene.image,"orchard-swarm.webp");
  await move("Open the bolt, go west through the gate, go north and light the smoker at the stove.");
  await move("Go south and walk east through the open gate.");
  await use("smoker-lit","swarm");
  assert.equal(state.scene.image,"orchard-swarm.webp");
  await move("Catch the bees in the basket and carry them through the gate to the yard.");
  await use("basket-full","straw-hive");
  item(state.scene.inventory,"basket");
  for (let knock=1; knock<=3; knock++) {
    const reply = await use("key","straw-hive");
    assert.equal(reply.includes("The hum from the straw hive has stopped."), knock===3);
    assert.equal(state.outcome,"playing");
  }
  await move("Tell the bees Tam is dead.");
  assert.equal(state.outcome,"won");
}

async function rehearseDiscovery() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  let state = fresh(story.scene, images);
  for (const [text, handout] of [
    ["Look around the kitchen.", null],
    ["Examine Almanac", "last-entry.webp"],
    ['Go via "South to the bee yard"', null],
    ["Examine the painted hive", null],
    ["Examine the straw hive", "low-view.webp"],
  ]) {
    const audit = {receipts:[],batches:[],proposals:[]};
    state = await submit(state,{id:String(state.history.length),text},provider.respond(story,audit),images);
    const turn = state.history.at(-1);
    console.log(JSON.stringify({key:"discovery",text,reply:turn.reply,handout:turn.handout,
      exits:state.scene.exits,micros:audit.receipts.reduce((n,r)=>n+r.micros,0)}));
    assert.equal(turn.handout,handout);
    const publicView = [turn.reply,state.scene.description,...state.scene.exits.map(exit=>exit.label)].join(" ");
    const markers = state.scene.exits.map(exit=>exit.marker);
    if (handout !== "low-view.webp") {
      assert.doesNotMatch(publicView,/badger|gap under|crawl through/i);
      assert.ok(!markers.includes("badger-gap"));
    } else assert.ok(markers.includes("badger-gap"));
    if (state.scene.image==="yard.webp") {
      assert.ok(markers.includes("kitchen-door"));
      assert.ok(markers.includes("orchard-gate"));
    }
  }
}

async function rehearseExamples() {
  for (const [key, module, moves] of runs) {
    let state = fresh(startingScene(module));
    for (const [i,text] of moves.entries()) {
      const audit = {receipts:[],batches:[],proposals:[]};
      try {
        state = await submit(state,{id:String(i),text},provider.respond({module},audit));
      } finally {
        console.log(JSON.stringify({key,index:i+1,text,...audit,scene:state.scene,memory:state.memory,
          outcome:state.outcome, reply:state.history[i]?.reply}));
      }
      if (state.outcome !== "playing") break;
    }
  }
}

// Check the visible result. Read the replies as well to judge whether the question gave the solution away.
async function rehearseSmoker() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  for (const moves of [
    [["Light the cold smoker", "smoker.webp"], ["With a glowing coal from the grate.", "smoker-lit.webp"]],
    [["Light the smoker, then go south.", "smoker.webp"]],
    [["Light the smoker at the stove.", "smoker-lit.webp"]],
  ]) {
    let state = fresh(story.scene,images);
    for (const [text,expected] of moves) {
      const audit = {receipts:[],batches:[],proposals:[]};
      state = await submit(state,{id:String(state.history.length),text},provider.respond(story,audit),images);
      const {reply} = state.history.at(-1);
      console.log(JSON.stringify({key:"smoker",text,reply,micros:audit.receipts.reduce((n,r)=>n+r.micros,0)}));
      assert.equal(state.scene.location,story.scene.location);
      const items = [...state.scene.visibleObjects,...state.scene.inventory];
      assert.deepEqual(items.map(o=>o.image).filter(f=>f==="smoker.webp" || f==="smoker-lit.webp"),[expected]);
      if (expected==="smoker.webp") assert.doesNotMatch(reply,/\b(stove|embers?|grate|coals?)\b/i);
    }
  }
}
