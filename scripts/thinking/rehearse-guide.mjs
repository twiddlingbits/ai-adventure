// Paid, local rehearsal. Uses only synthetic commands. Keep output private.
import { classicFerry, rpgFerry } from "../../tests/thinking/cases/guide-modules.mjs";
import { pairedModel } from "../../backend/thinking/browser-model.mjs";
import { browserStories, loadModule, startingScene } from "../../backend/thinking/story-modules.mjs";
import assert from "node:assert/strict";
import { fresh, submit } from "../../engine/thinking/session.mjs";
import { favor } from "../../tests/thinking/cases/the-night-post.mjs";

const [name, only, ...extra] = process.argv.slice(2);
if (!["astra","terra"].includes(name) || extra.length || (only !== undefined && only !== "smoker"))
  throw Error("Choose astra or terra, optionally followed by smoker");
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

const provider = pairedModel(name,{cacheEval:true});
try {
  if (only === "smoker") await rehearseSmoker();
  else await rehearseExamples();
} finally {
  provider.meter.close();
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
  const story = browserStories().find(s => s.id === "bees");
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
