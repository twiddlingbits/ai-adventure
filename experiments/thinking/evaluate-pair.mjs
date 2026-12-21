// Opt-in, synthetic comparisons only. Keep the output private.
import { pairedCases } from "./paired-cases.mjs";
import { pairedModel } from "./paired.mjs";
import { pairedStories } from "./modules.mjs";
import { fresh, submit } from "./session.mjs";

const [name, variant, ...keys] = process.argv.slice(2);
if (!["plain","items","example"].includes(variant) || keys.some(key => !Object.hasOwn(pairedCases,key)))
  throw Error("Choose plain, items or example and optional case names");
const stories = pairedStories();
const provider = pairedModel(name, variant === "example" ? "example" : variant === "items");
const log = value => console.log(JSON.stringify(value));
try {
  log({name, variant, start: provider.meter.total()});
  for (const key of keys.length ? keys : Object.keys(pairedCases)) {
    const scenario = pairedCases[key], story = stories.find(s => s.id === scenario.story);
    let state = fresh();
    for (const [i,text] of scenario.moves.entries()) {
      if (state.outcome !== "playing") break;
      const audit = {key, index:i+1, text, hash:story.hash, receipts:[], proposals:[], batches:[]};
      try {
        state = await submit(state, {id:String(i),text}, provider.respond(story,audit));
        log({...audit, memory:state.memory, outcome:state.outcome, reply:state.history.at(-1).reply});
      } catch (error) {
        log({...audit,category:error.category ?? "failed"});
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
