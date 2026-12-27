// Synthetic games only. No paths, live saves or player input accepted.
import { stress, cargoIntact } from "../../tests/thinking/cases/notebook-stress.mjs";
import cases from "../../examples/thinking/bell-in-the-fog/tests/normal.json" with { type: "json" };
import followup from "../../examples/thinking/bell-in-the-fog/tests/followup.json" with { type: "json" };
import favor from "../../examples/thinking/bell-in-the-fog/tests/favor.json" with { type: "json" };
import delivery from "../../examples/thinking/the-night-post/tests/delivery.json" with { type: "json" };
import { start, submit } from "../../engine/thinking/session.mjs";
import { loadModule } from "../../game-server/thinking/story-modules.mjs";
import { terminalModel } from "../../game-server/thinking/terminal-model.mjs";
import { stagePosition } from "./rehearsal.mjs";

const [name, group, ...selection] = process.argv.slice(2);
const pattern = { ...stress, memory: stress.memory.replace("Coil on ground.", "\nCoil: on ground\n") };
const groups = { normal: cases, followup, stress: { stress }, post: {delivery}, favor: {favor}, pattern: {pattern} };
const scripts = Object.hasOwn(groups, group) && groups[group];
if (!scripts || selection.some(key => !Object.hasOwn(scripts, key))) throw Error("Unknown trial");
const receipts = [], batches = [];
let module = loadModule(group === "post" ? "post" : "bell");
if (group === "pattern") module += "\n\nPrivate editing exercise: For each change to the Coil line, use a pattern anchored to that line. Capture the line label and reuse it with $1 in the replacement. Keep all claim lines intact.";
const { meter, respond } = terminalModel(name, module, entry => receipts.push(entry), event => batches.push(event));
const print = row => console.log(JSON.stringify(row));
try {
  print({name, group, start: meter.total()});
  for (const key of selection.length ? selection : Object.keys(scripts)) {
    const { moves, memory, scene, expectedOutcome } = scripts[key];
    let state;
    if (scene) state = await stagePosition({scene, memory});
    else {
      receipts.length = 0;
      batches.length = 0;
      const row = {key, phase:"start", receipts, batches};
      try {
        state = await start(respond);
        print({...row, reply:state.opening, scene:state.scene, outcome:state.outcome, memory:state.memory});
      } catch (error) {
        print({...row, category:error.category ?? "failed"});
        process.exitCode = 1;
        break;
      }
    }
    for (const [index, text] of moves.entries()) {
      if (state.outcome !== "playing") break;
      receipts.length = 0;
      batches.length = 0;
      const row = {key, index, text, receipts, batches};
      try {
        state = await submit(state, {id: String(index), text}, respond);
        const { memory, outcome, history } = state;
        print({ ...row, reply: history.at(-1).reply, scene:state.scene, outcome,
          memory, ...(key === "stress" || key === "pattern" ? {intact: cargoIntact(memory)} : {}) });
      } catch (error) {
        const category = error.category ?? "failed";
        print({...row, category});
        process.exitCode = 1;
        break;
      }
    }
    if (process.exitCode) break;
    if (expectedOutcome && (state.history.length !== moves.length || state.outcome !== expectedOutcome)) {
      print({key, expectedOutcome, expectedMoves:moves.length, outcome:state.outcome, moves:state.history.length});
      process.exitCode = 1;
      break;
    }
  }
} finally {
  print({total: meter.total()});
  meter.close();
}
