// Uses the local UAI draft. No service account, network or credentials.
import { readFile } from "node:fs/promises";
import { engine } from "../../api/engine.ts";
import { callLanguageModel, route } from "../../templates/the-last-ferry/tests/language-fixture.mjs";

export const game = {
  entry:"module.aak.md",
  listing:{id:"the-last-ferry", edition:"thinking", title:"The Last Ferry",
    engine:"ai-adventure-kit/engine", entry:"module.aak.md", requires:["ai"]},
  async read(path) {
    if (path !== "module.aak.md") throw Object.assign(Error("Unknown game resource."),{code:"ENOENT"});
    return readFile(new URL("../../templates/the-last-ferry/module.md",import.meta.url));
  },
};

export const services = {callLanguageModel};
export const createSession = () => engine.createSession(game, services);

if (import.meta.main) {
  const {runTerminal} = await import("universal-adventure-interface/terminal");
  const mode = process.argv[2] ?? "auto";
  if (!["auto","ansi","plain"].includes(mode)) throw Error("Choose auto, ansi or plain.");
  console.error("Offline Game Master rehearsal. Try " + route.join(" → "));
  await runTerminal(await createSession(), {services, createSession, mode});
}
