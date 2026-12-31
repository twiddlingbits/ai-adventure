#!/usr/bin/env node
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { buildAdventure, prepare, sourceEngine } from "../scripts/shared/build-adventure.mjs";
import { openAITransport } from "../game-server/providers/openai.ts";
import { sourceFile } from "../game-server/shared/adventure-folder.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
import { aboutEngine } from "../game-server/thinking/session-api.mjs";
const {version} = aboutEngine();
const help = `AI Adventure Kit
  aak create <folder>
  aak guide
  aak check [folder]
  aak describe-images [folder] [--apply]   Blind review, then apply JSON on stdin
  aak video --help   Generate, extend, resume or prepare video illustrations
  aak test [folder]
  aak build [folder] [--out <output-root>]
  aak play [folder] [--plain | --ansi] [--images | --ansiart] [--recorded] [--voice] [--sfx] [--ambience] [--audio] [--assistant | --openai] [--playtest]
  aak serve [folder] [--port <number>] [--assistant | --openai] [--playtest] [--voice]
  aak prepare-voice [folder] [--file file.mp3] [--generate] [--export]
  aak prepare-effect [folder] --file <file.mp3> --kind <ambience|event> --text <prompt> --duration <seconds> [--music] [--generate]
  aak voices [folder] --search <words> [--shared] [--page <token>]
  aak voices [folder] --sync
  aak voices [folder] --name <name> --bind <id> [--owner <id> --add]
  aak voices [folder] --name <name> --audition --text <prompt> [--sample <text>] [--seed <number>] [--generate]
  aak voices [folder] --name <name> --select <1|2|3> --save
  aak gm next [--wait]       Run in the adventure folder
  aak gm reply [file]        Or pipe a JSON answer on stdin

Use play in the terminal or serve in a browser. Both default to your coding assistant as GM. It must run the gm commands.
For private Thinking feedback, add --playtest. One file per run in .ai-adventure/playtests/.
For paid play, put OPENAI_API_KEY in the adventure's .env and use --openai.
For play, --audio combines --recorded, --sfx and --ambience.
For optional paid Thinking speech, supply ELEVENLABS_API_KEY and use --voice.
Use the same private key for authoring. Add --allow-voice-design with --voice only to authorize up to two paid designs and saves.
Use a new lowercase folder name for create. Write your Thinking adventure in module.md.`;

function create(dir) {
  const id = basename(dir);
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || /^(constructor|con|prn|aux|nul|com\d|lpt\d)$/.test(id))
    throw Error("Choose a short lowercase folder name such as lost-city.");
  const template = join(root, "toolkit/templates/thinking");
  const module = sourceFile(template, "module.md").toString("utf8");
  try {
    mkdirSync(dir);
  } catch (error) {
    if (error.code === "EEXIST") throw Error("Choose a new folder. " + dir + " already exists.");
    throw error;
  }
  writeFileSync(join(dir, "module.md"), module.replace(/^id: .+$/m, "id: " + id));
  cpSync(join(template, "tests"), join(dir, "tests"), { recursive: true });
  writeFileSync(join(dir, ".gitignore"), ".env*\n.ai-adventure/\n*.operation.json\nnode_modules/\ndist/\n");
  cpSync(join(root, "toolkit/AUTHOR.md"), join(dir, "AGENTS.md"));
  const project = {
    name: id, private: true, type: "module",
    scripts: { start: "aak play", serve: "aak serve", check: "aak check", test: "aak test" },
    dependencies: { "ai-adventure-kit": version }
  };
  writeFileSync(join(dir, "package.json"), JSON.stringify(project, null, 2) + "\n");
  try {
    execSync("npm install --prefix . --no-global --workspaces=false --ignore-scripts --no-audit --no-fund --package-lock --bin-links",
      { cwd: dir, stdio: "inherit", windowsHide: true });
    // A lockfile-only install also exits successfully, but leaves no local command.
    const installed = join(dir, "node_modules/ai-adventure-kit/package.json");
    if (!existsSync(join(dir, "package-lock.json")) || !existsSync(join(dir, "node_modules/.bin/aak")) ||
        JSON.parse(readFileSync(installed, "utf8")).version !== version)
      throw Error("Missing local installation.");
  } catch {
    throw Error("The game files are in " + dir + ". Local installation failed. Run npm install there with dry-run and package-lock-only off.");
  }
  console.log("Created The Last Ferry in " + dir + "\nRun these commands in that folder.\n" +
    "  npx aak check\n  npx aak test\n  npx aak play\n  npx aak serve   (browser preview)\n" +
    "Your coding assistant must stay connected as Game Master. Follow AGENTS.md in the new folder.");
}

async function play(dir, options, browser) {
  const port = Number(options.port ?? 0);
  if (!Number.isInteger(port) || (port !== 0 && (port < 1024 || port > 65535))) throw Error("Invalid port.");
  sourceEngine(dir);
  const tools=!browser && process.stdout.isTTY
    ? (await import("./terminal-media.mjs")).terminalTools(options,dir) : undefined;
  let send, bridge;
  if (options.openai) {
    let key;
    try { key = parseEnv(sourceFile(dir, ".env").toString("utf8")).OPENAI_API_KEY; }
    catch { throw Error("Create a private .env file with OPENAI_API_KEY in this adventure folder or use aak " +
      (browser ? "serve" : "play") + " --assistant."); }
    if (!key?.trim()) throw Error("Put OPENAI_API_KEY in the adventure's .env file.");
    const paid = openAITransport(key);
    let remaining = 100;
    send = (...args) => {
      if (remaining-- <= 0) throw Error("Paid request limit reached. Restart the player to continue.");
      return paid(...args);
    };
  } else {
    const { assistantBridge } = await import("./assistant.mjs");
    bridge = assistantBridge(dir);
    send = bridge.send;
  }
  let server;
  try {
    const speech = options.voice ? (await import("./voice.mjs")).openSpeech(dir,options["allow-voice-design"]) : undefined;
    if (!browser) {
      const { playTerminal } = await import("./terminal.mjs");
      const stop = new AbortController();
      const provider = {assistant:!options.openai,send:(body,signal) =>
        send(body,AbortSignal.any([signal,stop.signal]))};
      const close = () => { stop.abort(); bridge?.close(); };
      try {
        return await playTerminal(dir,{...options,tools,provider,speech,close});
      } finally { close(); }
    }
    const { startPreviewServer } = await import("./preview.mjs");
    server = await startPreviewServer(dir, { send, port, assistant: !options.openai, playtest:options.playtest, speech });
    if (server.playtestDirectory) console.error("Private playtest history (one file per game):", server.playtestDirectory);
  } catch (error) {
    bridge?.close();
    throw error;
  }
  console.log(server.url, options.openai ? "OpenAI · paid · limit 100 API requests per session" :
    "Assistant GM. Ask your assistant to follow AGENTS.md and run npx aak gm next --wait here.");
  const stop = async () => {
    bridge?.close();
    await server.close();
  };
  for (const name of ["SIGINT", "SIGTERM"]) process.once(name, stop);
}

async function main([command, ...args]) {
  if (!command || command === "--help" || command === "help") return console.log(help);
  if (command === "--version") return console.log(version);
  if (command === "video") {
    const { videoCommand } = await import("./video.mjs");
    return console.log(await videoCommand(args));
  }
  if (command === "gm") {
    const { assistantCommand } = await import("./assistant.mjs");
    return assistantCommand(process.cwd(), args);
  }
  const boolean = {type:"boolean"}, string = {type:"string"};
  const gm = {assistant:boolean,openai:boolean,playtest:boolean,voice:boolean,"allow-voice-design":boolean};
  const flags = { create:{}, guide:{}, check:{}, test:{}, build:{out:string},
    "describe-images":{apply:boolean},
    voices:{search:string,shared:boolean,page:string,sync:boolean,name:string,bind:string,owner:string,add:boolean,
      audition:boolean,text:string,sample:string,seed:string,generate:boolean,select:string,save:boolean},
    "prepare-voice":{generate:boolean,file:string,export:boolean},
    "prepare-effect":{music:boolean,file:string,kind:string,text:string,duration:string,generate:boolean},
    play:{...gm,plain:boolean,ansi:boolean,images:boolean,ansiart:boolean,
      recorded:boolean,sfx:boolean,ambience:boolean,audio:boolean}, serve:{...gm,port:string} };
  if (!Object.hasOwn(flags,command)) throw Error(help);
  const {values,positionals} = parseArgs({ args, options:flags[command], allowPositionals:command !== "guide" });
  if (positionals.length > 1 || (values.assistant && values.openai)) throw Error(help);
  if (command === "guide") return console.log(join(root,"authoring/thinking/README.md"));
  if (command === "create") {
    if (!positionals[0]) throw Error(help);
    return create(resolve(positionals[0]));
  }
  const dir = realpathSync(positionals[0] ?? ".");
  if (command === "describe-images") {
    sourceEngine(dir);
    const { describeImages } = await import("./describe-images.mjs");
    return console.log(JSON.stringify(await describeImages(dir, values.apply), null, 2));
  }
  if (command === "build") return console.log(buildAdventure(dir, resolve(values.out ?? join(dir,"..","dist"))));
  if (command==="prepare-effect") {
    const {prepareEffect} = await import("./effects.mjs");
    return prepareEffect(dir,values);
  }
  if (command==="voices" || command==="prepare-voice") sourceEngine(dir);
  if (command==="voices") {
    const {voiceCommand} = await import("./casting.mjs");
    return console.log(JSON.stringify(await voiceCommand(dir,values),null,2));
  }
  if (command==="prepare-voice") {
    const { prepareVoice } = await import("./voice.mjs");
    return prepareVoice(dir,values);
  }
  if (values["allow-voice-design"] && !values.voice) throw Error("Voice Design during play requires --voice.");
  if (values.plain && values.ansi) throw Error("Choose either --plain or --ansi.");
  if (values.images && values.ansiart) throw Error("Choose either --images or --ansiart.");
  if (command === "play" || command === "serve") return play(dir, values, command === "serve");
  const entry = prepare(dir);
  console.log("Valid " + entry.engine + " adventure " + entry.id);
  if (command === "check") return;
  console.log("Module size, identity and picture references checked. Rehearse the opening and scenarios in tests/ with your GM to test the story.");
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
