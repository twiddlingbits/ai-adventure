// Paid, local rehearsal. Uses only synthetic commands. Keep output private.
import { readFileSync } from "node:fs";
import { pairedModel } from "../../backend/thinking/browser-model.mjs";
import { loadModule, startingScene } from "../../backend/thinking/story-modules.mjs";
import { fresh, submit } from "../../engine/thinking/session.mjs";
import { favor } from "../../tests/thinking/cases/the-night-post.mjs";

const [name, ...extra] = process.argv.slice(2);
if (!["astra","terra"].includes(name) || extra.length) throw Error("Choose astra or terra");
const guide = readFileSync(new URL("../../authoring/thinking/README.md", import.meta.url),"utf8").replaceAll("\r\n","\n");
const ferry = guide.match(/````markdown\n([\s\S]*?)\n````/)[1];
const classic = guide.match(/> (Run this as a classic text adventure\..+)/)[1];
const fixed = ferry.replace("Run this as a natural RPG simulation.", "Run this as a classic text adventure.")
  .replace(/A tap with the wooden spoon works\.[\s\S]*?try again\./, () => classic);
const heel = "I take off my boot and strike the bell sharply with the hard heel.";
const runs = [
  ["classic-style", fixed, [heel, "Look inside the hamper.", "Take the wooden spoon, then strike the bell with its handle.", "Board the ferry."]],
  ["simulation", ferry, [heel, "Board the ferry."]],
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
} finally {
  provider.meter.close();
}
