#!/usr/bin/env node
import { cpSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { buildAdventure, prepare, sourceEngine } from "../scripts/shared/build-adventure.mjs";
import { openAITransport } from "../game-server/providers/openai.ts";
import { sourceFile } from "../game-server/shared/adventure-folder.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const help = `AI Adventure
  ai-adventure create <folder> [--thinking]
  ai-adventure guide [--thinking]
  ai-adventure check [folder]
  ai-adventure describe-images [folder] [--apply]   Blind review, then apply JSON on stdin
  ai-adventure video --help   Generate, extend, resume or prepare video illustrations
  ai-adventure test [folder]
  ai-adventure build [folder] [--out <output-root>]
  ai-adventure play [folder] [--assistant | --openai] [--playtest] [--voice] [--port <number>]
  ai-adventure prepare-voice [folder] [--file file.mp3] [--generate] [--export]
  ai-adventure prepare-effect [folder] --file <file.mp3> --kind <ambience|event> --text <prompt> --duration <seconds> [--music] [--generate]
  ai-adventure voices [folder] --search <words> [--shared] [--page <token>]
  ai-adventure voices [folder] --sync
  ai-adventure voices [folder] --name <name> --bind <id> [--owner <id> --add]
  ai-adventure voices [folder] --name <name> --audition --text <prompt> [--sample <text>] [--seed <number>] [--generate]
  ai-adventure voices [folder] --name <name> --select <1|2|3> --save
  ai-adventure gm next [--wait]       Run in the adventure folder
  ai-adventure gm reply [file]        Or pipe a JSON answer on stdin

Play defaults to your coding assistant as GM. It must run the gm commands.
For private Thinking feedback, add --playtest. One file per run in .ai-adventure/playtests/.
For paid play, put OPENAI_API_KEY in the adventure's .env and use --openai.
For optional paid Thinking speech, supply ELEVENLABS_API_KEY and use --voice.
Use the same private key for authoring. Add --allow-voice-design to play --voice only to authorize up to two paid designs and saves.
Use a new lowercase folder name for create. Write your Thinking adventure in module.md.`;

function create(dir) {
  const id = basename(dir);
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || /^(constructor|con|prn|aux|nul|com\d|lpt\d)$/.test(id))
    throw Error("Choose a short lowercase folder name such as lost-city.");
  const template = join(root, "toolkit/templates/thinking");
  const module = sourceFile(template, "module.md").toString("utf8");
  mkdirSync(dir);
  writeFileSync(join(dir, "module.md"), module.replace(/^id: .+$/m, "id: " + id));
  cpSync(join(template, "tests"), join(dir, "tests"), { recursive: true });
  writeFileSync(join(dir, ".gitignore"), ".env*\n.ai-adventure/\n*.operation.json\nnode_modules/\ndist/\n");
  // A one-shot npx install does not put ai-adventure on the next shell's PATH.
  const viaNpm = process.env.npm_command === "exec";
  const oneShot = viaNpm && /[\\/]_npx[\\/]/.test(root);
  const cli = oneShot ? "npx -y ai-adventure@" + JSON.parse(readFileSync(join(root, "package.json"))).version
    : viaNpm ? "npm exec --offline -- ai-adventure" : "ai-adventure";
  const guide = readFileSync(join(root, "toolkit/AUTHOR.md"), "utf8");
  const prefix = "This draft was created with npx. Use `" + cli + "` in place of `ai-adventure` " +
    "for all commands below, including gm next and gm reply.";
  writeFileSync(join(dir, "AGENTS.md"), oneShot ? guide.replace(/\r?\n\r?\n/, "\n\n" + prefix + "\n\n") : guide);
  console.log("Created thinking draft in " + dir + "\n" +
    "Run these commands in that folder.\n  " + cli + " check\n  " + cli + " test\n" +
    "  " + cli + " play --assistant   Your coding assistant runs gm next and gm reply. No key needed.\n" +
    "  " + cli + " play --openai      Paid calls using OPENAI_API_KEY in a private .env file.\n" +
    "Read AGENTS.md for the two play options.");
}

async function preview(dir, options) {
  const port = Number(options.port ?? 0);
  if (!Number.isInteger(port) || (port !== 0 && (port < 1024 || port > 65535))) throw Error("Invalid port.");
  const { startPreviewServer } = await import("./preview.mjs");
  let send, bridge;
  if (options.openai) {
    let key;
    try { key = parseEnv(sourceFile(dir, ".env").toString("utf8")).OPENAI_API_KEY; }
    catch { throw Error("Create a private .env file with OPENAI_API_KEY in this adventure folder or use play --assistant."); }
    if (!key?.trim()) throw Error("Put OPENAI_API_KEY in the adventure's .env file.");
    const paid = openAITransport(key);
    let remaining = 100;
    send = (...args) => {
      if (remaining-- <= 0) throw Error("Paid preview request limit reached. Restart play to continue.");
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
    server = await startPreviewServer(dir, { send, port, assistant: !options.openai, playtest:options.playtest, speech });
    if (server.playtestDirectory) console.error("Private playtest history (one file per game):", server.playtestDirectory);
  } catch (error) {
    bridge?.close();
    throw error;
  }
  console.log(server.url, options.openai ? "OpenAI · paid · limit 100 API requests per session" :
    "Assistant GM. Ask your assistant to follow AGENTS.md and run ai-adventure gm next --wait here.");
  const stop = async () => {
    bridge?.close();
    await server.close();
  };
  for (const name of ["SIGINT", "SIGTERM"]) process.once(name, stop);
}

async function main([command, ...args]) {
  if (!command || command === "--help" || command === "help") return console.log(help);
  if (command === "--version") return console.log(JSON.parse(readFileSync(join(root, "package.json"))).version);
  if (command === "video") {
    const { videoCommand } = await import("./video.mjs");
    return console.log(await videoCommand(args));
  }
  if (command === "gm") {
    const { assistantCommand } = await import("./assistant.mjs");
    return assistantCommand(process.cwd(), args);
  }
  const boolean = {type:"boolean"}, string = {type:"string"};
  const flags = { create:{thinking:boolean}, guide:{thinking:boolean}, check:{}, test:{}, build:{out:string},
    "describe-images":{apply:boolean},
    voices:{search:string,shared:boolean,page:string,sync:boolean,name:string,bind:string,owner:string,add:boolean,
      audition:boolean,text:string,sample:string,seed:string,generate:boolean,select:string,save:boolean},
    "prepare-voice":{generate:boolean,file:string,export:boolean},
    "prepare-effect":{music:boolean,file:string,kind:string,text:string,duration:string,generate:boolean},
    play:{assistant:boolean, openai:boolean, playtest:boolean, voice:boolean, "allow-voice-design":boolean,port:string} };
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
  const entry = prepare(dir);
  if (values["allow-voice-design"] && !values.voice) throw Error("Voice Design during play requires --voice.");
  if (command === "play") return preview(dir, values);
  console.log("Valid " + entry.engine + " adventure " + entry.id);
  if (command === "check") return;
  console.log("Module size, identity and picture references checked. Rehearse the opening and scenarios in tests/ with your GM to test the story.");
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
