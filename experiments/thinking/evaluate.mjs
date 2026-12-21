// Synthetic games only. No paths, live saves or player input accepted.
import { cases, followup, stress, cargoIntact } from "./cases.mjs";
import { fresh, submit } from "./session.mjs";
import { live } from "./live.mjs";

const [name, group, mode = "rewrite", ...selection] = process.argv.slice(2);
const groups = { normal: cases, followup, stress: { stress } };
const scripts = Object.hasOwn(groups, group) && groups[group];
if (!scripts || selection.some(key => !Object.hasOwn(scripts, key))) throw Error("Unknown trial");
const receipts = [];
const { meter, respond } = live(name, entry => receipts.push(entry), mode);
const print = row => console.log(JSON.stringify(row));
try {
  print({name, group, mode, start: meter.total()});
  for (const key of selection.length ? selection : Object.keys(scripts)) {
    const { moves, memory = "" } = scripts[key];
    let state = { ...fresh(), memory };
    for (const [index, text] of moves.entries()) {
      if (state.outcome !== "playing") break;
      receipts.length = 0;
      const row = {key, index, text, receipts};
      try {
        state = await submit(state, {id: String(index), text}, respond);
        const { memory, outcome, history } = state;
        print({ ...row, reply: history.at(-1).reply, outcome,
          memory, ...(key === "stress" ? {intact: cargoIntact(memory)} : {}) });
      } catch (error) {
        const category = error.category ?? "failed";
        print({...row, category});
        if (category === "reply_truncated" || category === "invalid_reply") break;
        process.exitCode = 1;
        break;
      }
    }
    if (process.exitCode) break;
  }
} finally {
  print({total: meter.total()});
  meter.close();
}
