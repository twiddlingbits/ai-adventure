import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { assistantBridge, assistantCommand } from "../cli/assistant.mjs";
import { runTerminal } from "../player/terminal/host.mjs";
import { terminalTools } from "../player/terminal/media.mjs";

/** Launch the module beside the game package's bin and package.json. */
export async function play(launcher) {
  try {
    const dir = dirname(fileURLToPath(launcher));
    const {name} = JSON.parse(readFileSync(join(dir,"package.json"),"utf8"));
    if (typeof name !== "string" || !/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(name))
      throw Error("Use a lowercase npm package name in package.json.");
    const playerDir = join(homedir(),".ai-adventure-kit","games",name);
    const args = process.argv.slice(2);
    if (args[0] === "gm") return await assistantCommand(playerDir,args.slice(1));
    const flag = {type:"boolean"};
    const {values} = parseArgs({args,options:{
      plain:flag,ansi:flag,playtest:flag,help:flag,images:flag,ansiart:flag,
      recorded:flag,sfx:flag,ambience:flag,audio:flag
    }});
    if (values.help) return console.log(
      `npx ${name} [--ansi | --plain] [--playtest] [--images | --ansiart] [--audio | --recorded | --sfx | --ambience]\n` +
      `Requires an active coding assistant. Use npx ${name} gm next --wait and npx ${name} gm reply.`);
    if (values.plain && values.ansi) throw Error("Choose either --plain or --ansi.");
    if (values.images && values.ansiart) throw Error("Choose either --images or --ansiart.");
    const tools = process.stdout.isTTY ? terminalTools(values,dir) : undefined;
    const gmHint = `Assistant GM required. Ask your coding assistant to run npx ${name} gm next --wait and answer with npx ${name} gm reply.`;
    const bridge = assistantBridge(playerDir);
    await runTerminal(dir,{...values,ansi:!values.plain,tools,playerDir,gmHint},bridge.send,bridge);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
