// The same synthetic player commands, each with a fresh state. No test key in the model input.
import { pairedCases } from "../../tests/shared/cases/paired-stories.mjs";
import { pairedModel } from "../../game-server/thinking/browser-model.mjs";
import { pairedStories } from "../../game-server/thinking/story-modules.mjs";
import { submit } from "../../engine/thinking/session.mjs";
import { rehearseOpening } from "../thinking/rehearsal.mjs";
const [name, ...keys] = process.argv.slice(2);
const cacheEval = keys[0] === "--cache-eval";
if (cacheEval) keys.shift();
if (keys.some(key => !Object.hasOwn(pairedCases,key))) throw Error("Unknown comparison case");
const stories = pairedStories();
const provider = pairedModel(name, {cacheEval});
const log = value => console.log(JSON.stringify(value));
try {
  log({name, start: provider.meter.total()});
  for (const key of keys.length ? keys : Object.keys(pairedCases)) {
    const scenario = pairedCases[key], story = stories.find(s => s.id === scenario.story);
    let state;
    try { state = await rehearseOpening(key, story, provider, log); }
    catch { process.exitCode = 1; break; }
    for (const [i,text] of scenario.moves.entries()) {
      const audit = {key, index:i+1, text, receipts:[]};
      const start = performance.now();
      try {
        Object.assign(audit,{hash:story.hash,proposals:[],batches:[]});
        state = await submit(state, {id:String(i),text}, provider.respond(story,audit));
        log({...audit, elapsedMs:Math.round(performance.now()-start), memory:state.memory, scene:state.scene, outcome:state.outcome, reply:state.history.at(-1).reply});
        if (state.outcome !== "playing") break;
      } catch (error) {
        log({...audit,elapsedMs:Math.round(performance.now()-start),category:error.category ?? "failed"});
        process.exitCode = 1;
        break;
      }
    }
    if (process.exitCode) break;
  }
} finally {
  log({total:provider.meter.total()});
  provider.meter.close();
}
