import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { stripVTControlCharacters } from "node:util";
import { fresh, submit, undo } from "../../engine/thinking/session.mjs";
import { loadModule, openingForPlayer, startingScene } from "../../game-server/thinking/story-modules.mjs";
import { terminalModel } from "../../game-server/thinking/terminal-model.mjs";

const [name, story = "bell", ...extra] = process.argv.slice(2);
if (!["terra", "astra"].includes(name) || !["bell","post"].includes(story) || extra.length) {
  console.log("Local, paid rehearsal. Choose terra or astra, optionally followed by bell or post.");
  process.exitCode = 1;
} else {
  let provider;
  const terminal = createInterface({input: stdin, output: stdout});
  const module = loadModule(story);
  const opening = openingForPlayer(module);
  const show = line => console.log("\n" + stripVTControlCharacters(line) + "\n");
  const start = startingScene(module);
  let session = fresh(start), id = 0;
  console.log(module.split(/\r?\n/)[0].slice(2) + " · " + name);
  console.log("Paid OpenAI play. Your moves and private story notes go to the model. No disk saves.");
  console.log(":scene   :undo    :restart    :quit");
  show(opening);
  try {
    for await (const line of terminal) {
      const text = line.trim();
      if (text === ":quit") break;
      if (!text) continue;
      if (text === ":scene") {
        const { location, description, exits, inventory, objective, optionalObjectives } = session.scene;
        show([location, description, "Exits: " + (exits.join(" · ") || "None known"),
          "Carrying: " + (inventory.join(" · ") || "Nothing"), objective, ...optionalObjectives].join("\n"));
        continue;
      }
      if (text === ":restart" || text === ":undo") {
        const next = text === ":restart" ? fresh(start) : undo(session);
        if (next === session) show("Nothing to undo.");
        else show(next.history.at(-1)?.reply ?? opening);
        session = next;
        continue;
      }
      if (session.outcome !== "playing") {
        show("This story has ended. Choose :undo, :restart or :quit.");
        continue;
      }
      if (text.length > 1000 || session.history.length >= 100) {
        show("Limit of 1,000 characters per command and 100 moves per game.");
        continue;
      }
      try {
        provider ??= terminalModel(name, module, () => {});
        session = await submit(session, { id: String(++id), text }, provider.respond);
        show(session.history.at(-1).reply);
        if (session.outcome !== "playing") console.log(session.outcome === "won" ? "Victory" : "Defeat");
      } catch {
        show("No move saved. Check the shared spending limit, connection and model access before retrying.");
      }
    }
  } finally {
    terminal.close();
    if (provider) {
      const {meter} = provider;
      console.log("Shared local OpenAI meter $" + meter.total().toFixed(6) + " of $" + meter.limit);
      meter.close();
    }
  }
}
