import { catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
// The same synthetic player commands, each with a fresh state. No test key in the model input.
import { pairedCases } from "../../tests/shared/cases/paired-stories.mjs";
import { pairedModel } from "../../game-server/thinking/browser-model.mjs";
import { pairedStories } from "../../game-server/thinking/story-modules.mjs";
import { submit } from "../../engine/thinking/session.mjs";
import { rehearseOpening } from "../thinking/rehearsal.mjs";
import { verifiedTransport } from "../../game-server/providers/meter.mjs";
import { initialState, play } from "../../engine/classic/index.ts";
import { callable } from "../../game-server/classic/ai/callable.ts";
import bees from "../../examples/classic/telling-the-bees/adventure.json" with {type:"json"};
const hollow = catalogJSON("classic/the-hollow-that-answers/adventure.json");

const [name, mode, ...keys] = process.argv.slice(2);
const cacheEval = mode === "thinking" && keys[0] === "--cache-eval";
if (cacheEval) keys.shift();
if (!["thinking","classic"].includes(mode) || keys.some(key => !Object.hasOwn(pairedCases,key)) ||
    (mode === "classic" && name !== "terra")) throw Error("Use terra classic, terra thinking or astra thinking");
const stories = pairedStories();
const provider = pairedModel(name, {cacheEval});
const log = value => console.log(JSON.stringify(value));
try {
  log({name, mode, start: provider.meter.total()});
  for (const key of keys.length ? keys : Object.keys(pairedCases)) {
    const scenario = pairedCases[key], story = stories.find(s => s.id === scenario.story);
    const book = {hollow,bees}[story.id];
    const history = [];
    let state;
    if (mode === "classic") state = initialState(book);
    else {
      try { state = await rehearseOpening(key, story, provider, log); }
      catch { process.exitCode = 1; break; }
    }
    for (const [i,text] of scenario.moves.entries()) {
      const audit = {key, index:i+1, text, receipts:[]};
      const start = performance.now();
      try {
        if (mode === "classic") {
          let calls = 0;
          audit.actions = [];
          const gm = callable({
            history, model:provider.meter.model, retryInterpretation:true,
            direct:verifiedTransport(provider.meter, entry=>audit.receipts.push(entry)),
            trace:(verb,targetId)=>audit.actions.push({verb,targetId}),
            reserve:async()=>{
              if (audit.receipts.some(r=>r.reserved)) throw Error("Unverified receipt");
              if (++calls>6) throw Error("call limit");
            },
            onFallback:()=>{audit.fallback=true;},
          });
          const result = await play(book,state,text,gm);
          state=result.state;
          history.push({input:text,reply:result.reply,drops:result.event?.drops});
          log({...audit, elapsedMs:Math.round(performance.now()-start), reply:result.reply, state, outcome:state.won?"won":state.lost?"lost":"playing"});
          if (audit.receipts.some(r=>r.reserved)) { process.exitCode=1; break; }
          if (state.won || state.lost) break;
        } else {
          Object.assign(audit,{hash:story.hash,proposals:[],batches:[]});
          state = await submit(state, {id:String(i),text}, provider.respond(story,audit));
          log({...audit, elapsedMs:Math.round(performance.now()-start), memory:state.memory, scene:state.scene, outcome:state.outcome, reply:state.history.at(-1).reply});
          if (state.outcome !== "playing") break;
        }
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
