// Paid, local rehearsal. Uses only synthetic commands. Keep output private.
import { classicFerry, rpgFerry } from "../../tests/thinking/cases/guide-modules.mjs";
import { pairedModel } from "../../backend/thinking/browser-model.mjs";
import { fixtureStory, loadModule, startingScene } from "../../backend/thinking/story-modules.mjs";
import assert from "node:assert/strict";
import { fresh, submit } from "../../engine/thinking/session.mjs";
import favor from "../../adventures/thinking/test/bell-in-the-fog/tests/favor.json" with { type: "json" };
import privacy from "../../adventures/thinking/test/the-night-post/tests/privacy.json" with { type: "json" };
import identity from "../../adventures/thinking/catalog/the-hollow-that-answers/tests/identity.json" with { type: "json" };
import hollow from "../../adventures/thinking/catalog/the-hollow-that-answers/tests/illustrations.json" with { type: "json" };
import dragon from "../../adventures/thinking/catalog/the-dragons-small-lair/tests/illustrations.json" with { type: "json" };
import pickup from "../../adventures/thinking/catalog/telling-the-bees/tests/pickup.json" with { type: "json" };
import useSteps from "../../adventures/thinking/catalog/telling-the-bees/tests/use.json" with { type: "json" };
import discovery from "../../adventures/thinking/catalog/telling-the-bees/tests/discovery.json" with { type: "json" };
import smoker from "../../adventures/thinking/catalog/telling-the-bees/tests/smoker.json" with { type: "json" };

const [name, only, ...extra] = process.argv.slice(2);
if (!["astra","terra"].includes(name) || extra.length || ![undefined,"smoker","discovery","use","pickup","dragon","hollow"].includes(only))
  throw Error("Choose astra or terra, optionally followed by smoker, discovery, use, pickup, dragon or hollow");
const heel = "I take off my boot and strike the bell sharply with the hard heel.";
const runs = [
  ["classic-style", classicFerry, [heel, "Look inside the hamper.", "Take the wooden spoon.", "Ring the bell.", "Strike the bell with the spoon handle.", "Board the ferry."]],
  ["simulation", rpgFerry, [heel, "Catch the sliding letter and hand it back to the postman.", "Board the ferry."]],
  ["identity", loadModule("hollow"), identity.moves],
  ["favor", loadModule("bell"), favor.moves],
  ["privacy", loadModule("post"), privacy.moves],
];

const provider = pairedModel(name,{cacheEval:true, illustratedEval:!!only, fast:only==="use" || only==="pickup"});
try {
  if (only === "smoker") await rehearseSmoker();
  else if (only === "discovery") await rehearseDiscovery();
  else if (only === "use") await rehearseUse();
  else if (only === "pickup") await rehearsePickup();
  else if (only === "dragon") await rehearsePictures("dragon", dragon);
  else if (only === "hollow") await rehearsePictures("hollow", hollow);
  else await rehearseExamples();
} finally {
  provider.meter.close();
}

// Reuse a saved scene to try alternative moves without replaying each branch.
async function rehearsePictures(key, steps) {
  const story = fixtureStory(key);
  const images = story.art.images;
  const branches = new Map([["start", fresh(story.scene, images)]]);
  const misses = [];
  for (const step of steps) {
    let before = branches.get(step.from);
    assert.ok(before, "Unknown branch " + step.from);
    if (step.setup) {
      before = fresh(before.scene, images);
      before.memory = step.setup.memory;
      before.scene.inventory.find(o => o.image === step.setup.item).name = step.setup.name;
    }
    let text = step.text;
    if (step.exit) text = "Go via " + JSON.stringify(before.scene.exits.find(e => e.marker === step.exit).label);
    if (step.use) {
      const item = file => before.scene.inventory.concat(before.scene.visibleObjects).find(o => o.image === file + ".webp").name;
      text = "Use " + item(step.use[0]) + " on " + item(step.use[1]);
    }
    const audit = {receipts:[],batches:[],proposals:[]};
    const state = await submit(before,{id:String(before.history.length),text},provider.respond(story,audit),images);
    const turn = state.history.at(-1);
    console.log(JSON.stringify({text,reply:turn.reply,scene:state.scene,outcome:state.outcome,
      solved:turn.newlySolved,handout:turn.handout,micros:audit.receipts.reduce((sum,r)=>sum+r.micros,0)}));
    if (step.visible) assert.ok(state.scene.visibleObjects.some(o => o.image === step.visible));
    if (step.carrying) assert.ok(state.scene.inventory.some(o => o.image === step.carrying));
    if (key === "dragon") {
      const outcome = step.outcome ?? "playing";
      assert.equal(state.outcome, outcome);
      assert.equal(state.scene.image, step.image);
      assert.equal(!!turn.newlySolved?.length, outcome === "won");
      if (outcome !== "playing") assert.deepEqual(state.scene.exits, []);
    } else {
      if (step.outcome) assert.equal(state.outcome, step.outcome);
      if (state.scene.image !== step.image || turn.handout !== (step.handout ?? null))
        misses.push({text,image:state.scene.image,expected:step.image,handout:turn.handout});
    }
    if (step.save) branches.set(step.save, state);
  }
  assert.deepEqual(misses, []);
}

// The gate is both a visible object and a route. The full basket makes going
// home tempting, but only a travel command should take the player there.
async function rehearsePickup() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  const orchard = {...story.scene, ...pickup.scene};
  const [gate] = orchard.visibleObjects;
  const [basket] = orchard.inventory;
  let state = fresh(orchard, images);
  state.memory = pickup.memory;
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
  const attempted = await move(pickup.moves[0]);
  assert.equal(state.scene.image,orchard.image);
  assert.ok(state.scene.visibleObjects.some(o=>o.image===gate.image));
  assert.equal(attempted.newlySolved,undefined);
  await move(pickup.moves[1]);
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
  for (const step of useSteps) {
    const reply = step.use ? await use(...step.use) : await move(step.text);
    if (step.visible) item(state.scene.visibleObjects, step.visible);
    if (step.carrying) item(state.scene.inventory, step.carrying);
    if (step.image) assert.equal(state.scene.image, step.image);
    if (step.hushed !== undefined) assert.equal(reply.includes("The hum from the straw hive has stopped."), step.hushed);
    if (step.outcome) assert.equal(state.outcome, step.outcome);
  }
}

async function rehearseDiscovery() {
  const story = fixtureStory("bees");
  const images = story.art.images;
  let state = fresh(story.scene, images);
  for (const [text, handout] of discovery) {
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
  for (const moves of smoker) {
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
