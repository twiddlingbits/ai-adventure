// Local disposable play. Read JSON as data. No model, server or saved sessions.
import { readFile } from "node:fs/promises";
import { scene, play, scriptedGM } from "../engine/index.ts";
import { advance, fresh, restart, rewind } from "../backend/run.ts";

const [file, ...moves] = process.argv.slice(2);
const trace = moves[0] === "--trace";
if (trace) moves.shift();
try {
  if (!file)
    throw Error('Usage: node scripts/try-adventure.mjs adventure.json "take kite" "slide bolt" south');
  const story = JSON.parse((await readFile(file, "utf8")).replace(/^\uFEFF/, ""));
  let run = fresh(story, "Tester");
  console.log(story.title, "·", scene(story, run.state).description);
  for (const text of moves) {
    const key = text.trim().toLowerCase();
    const action = ["undo", "restore", "restart"].includes(key) ? key : "submit";
    const command = {
      action,
      text,
      revision: run.revision,
      runId: run.runId,
      requestId: crypto.randomUUID(),
    };
    console.log("›", text);
    if (action !== "submit") {
      const next = action === "restart" ? restart(story, run, command) : rewind(story, run, command);
      if (!next) throw Error("No point available for " + key);
      run = next;
      console.log(scene(story, run.state).description);
      continue;
    }
    if (run.state.won || run.state.lost) throw Error("The game already ended before " + text);
    const turn = await play(story, run.state, text, scriptedGM);
    run = advance(story, run, command, turn);
    console.log(turn.reply);
    if (trace && turn.event) console.log(JSON.stringify(turn.event));
  }
  console.log(JSON.stringify(scene(story, run.state), null, 2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
