import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { stripVTControlCharacters } from "node:util";
import { start, submit, undo } from "../../engine/thinking/session.mjs";
import { fixtureStory } from "../../game-server/thinking/story-modules.mjs";
import { terminalModel } from "../../game-server/thinking/terminal-model.mjs";

export async function playTerminal(respond, input = stdin, output = stdout) {
  const show = line => output.write("\n" + stripVTControlCharacters(line) + "\n\n");
  let session = await start(respond);
  let id = 0;
  show(session.opening);
  const terminal = createInterface({input, output});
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
      if (text === ":undo") {
        const next = undo(session);
        if (next === session) show("Nothing to undo.");
        else show(next.history.at(-1)?.reply ?? next.opening);
        session = next;
        continue;
      }
      if (text === ":restart") {
        try {
          session = await start(respond);
          show(session.opening);
        } catch {
          show("Could not start a new story. Your current game is unchanged.");
        }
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
        session = await submit(session, { id: String(++id), text }, respond);
        show(session.history.at(-1).reply);
        if (session.outcome !== "playing") show(session.outcome === "won" ? "Victory" : "Defeat");
      } catch {
        show("No move saved. Check the shared spending limit, connection and model access before retrying.");
      }
    }
  } finally {
    terminal.close();
  }
}

if (import.meta.main) {
  const [name, story = "bell", ...extra] = process.argv.slice(2);
  if (!["terra", "astra"].includes(name) || !["bell","post"].includes(story) || extra.length) {
    console.log("Local, paid rehearsal. Choose terra or astra, optionally followed by bell or post.");
    process.exitCode = 1;
  } else {
    const {title, module} = fixtureStory(story, false);
    console.log(stripVTControlCharacters(title) + " · " + name);
    console.log("Paid OpenAI play. Starting, restarting and making moves send the story and private notes to the model. No disk saves.");
    console.log(":scene   :undo    :restart    :quit");
    let provider;
    try {
      provider = terminalModel(name, module, () => {});
      await playTerminal(provider.respond);
    } catch {
      console.error("Could not start play. Check the shared spending limit, connection and model access.");
      process.exitCode = 1;
    } finally {
      if (provider) {
        const {meter} = provider;
        console.log("Shared local OpenAI meter $" + meter.total().toFixed(6) + " of $" + meter.limit);
        meter.close();
      }
    }
  }
}
