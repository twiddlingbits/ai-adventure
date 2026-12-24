#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { closeSync, cpSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs, parseEnv } from "node:util";
import { buildAdventure, prepare } from "../scripts/shared/build-adventure.mjs";
import { openAITransport } from "../game-server/providers/openai.ts";
import { sourceFile } from "../game-server/shared/adventure-folder.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const help = `AI Adventure
  ai-adventure create <folder> [--classic | --thinking]
  ai-adventure guide [--classic | --thinking]
  ai-adventure check [folder]
  ai-adventure describe-images [folder] [--apply]   Blind review, then apply JSON on stdin
  ai-adventure test [folder]
  ai-adventure build [folder] [--out <output-root>]
  ai-adventure play [folder] [--assistant | --openai] [--playtest] [--port <number>]
  ai-adventure gm next [--wait]       Run in the adventure folder
  ai-adventure gm reply [file]        Or pipe a JSON answer on stdin

Play defaults to your coding assistant as GM. It must run the gm commands.
For private Thinking feedback, add --playtest. Reports stay in .ai-adventure/.
For paid play, put OPENAI_API_KEY in the adventure's .env and use --openai.
Use a new lowercase folder name for create. The default engine is Classic.`;

function create(dir, engine) {
  const id = basename(dir);
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || /^(constructor|con|prn|aux|nul|com\d|lpt\d)$/.test(id))
    throw Error("Choose a short lowercase folder name such as lost-city.");
  const template = engine === "classic" ? join(root, "authoring/classic/templates") :
    join(root, "toolkit/templates/thinking");
  const file = engine === "classic" ? "adventure.json" : "listing.json";
  const data = JSON.parse(sourceFile(template, engine === "classic" ? "starter.json" : file));
  data.id = id;
  mkdirSync(dir);
  writeFileSync(join(dir, file), JSON.stringify(data, null, 2) + "\n");
  cpSync(join(template, "tests"), join(dir, "tests"), { recursive: true });
  const extra = engine === "classic" ? "cover.webp" : "module.md";
  cpSync(join(template, extra), join(dir, extra));
  writeFileSync(join(dir, ".gitignore"), ".env*\n.ai-adventure/\nnode_modules/\ndist/\n");
  cpSync(join(root, "toolkit/AUTHOR.md"), join(dir, "AGENTS.md"));
  console.log("Created " + engine + " draft in " + dir + "\n" +
    "Run these commands in that folder.\n  ai-adventure check\n  ai-adventure test\n" +
    "  ai-adventure play --assistant   Your coding assistant runs gm next and gm reply. No key needed.\n" +
    "  ai-adventure play --openai      Paid calls using OPENAI_API_KEY in a private .env file.\n" +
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
  let server, report;
  try {
    let onPlaytest;
    if (options.playtest) {
      const { privateDirectory } = await import("./assistant.mjs");
      const path = join(privateDirectory(dir), "playtest-" + randomUUID() + ".jsonl");
      // Hold a new file open so another path can never redirect later writes.
      report = openSync(path, "wx", 0o600);
      onPlaytest = row => writeFileSync(report, JSON.stringify(row) + "\n");
      console.error("Private playtest notes:", path);
    }
    server = await startPreviewServer(dir, { send, port, assistant: !options.openai, onPlaytest });
  } catch (error) {
    bridge?.close();
    if (report !== undefined) closeSync(report);
    throw error;
  }
  console.log(server.url, options.openai ? "OpenAI · paid · limit 100 API requests per session" :
    "Assistant GM · no API key. Ask your assistant to follow AGENTS.md and run ai-adventure gm next --wait here.");
  const stop = async () => {
    bridge?.close();
    await server.close();
    if (report !== undefined) closeSync(report);
  };
  for (const name of ["SIGINT", "SIGTERM"]) process.once(name, stop);
}

async function main([command, ...args]) {
  if (!command || command === "--help" || command === "help") return console.log(help);
  if (command === "--version") return console.log(JSON.parse(readFileSync(join(root, "package.json"))).version);
  if (command === "gm") {
    const { assistantCommand } = await import("./assistant.mjs");
    return assistantCommand(process.cwd(), args);
  }
  const boolean = {type:"boolean"}, string = {type:"string"};
  const engines = { classic:boolean, thinking:boolean };
  const flags = { create:engines, guide:engines, check:{}, test:{}, build:{out:string},
    "describe-images":{apply:boolean},
    play:{assistant:boolean, openai:boolean, playtest:boolean, port:string} };
  if (!Object.hasOwn(flags,command)) throw Error(help);
  const {values,positionals} = parseArgs({ args, options:flags[command], allowPositionals:true });
  if (positionals.length > 1 || (values.assistant && values.openai) || (values.thinking && values.classic))
    throw Error(help);
  const engine = values.thinking ? "thinking" : "classic";
  if (command === "guide") return console.log(join(root,"authoring",engine,"README.md"));
  if (command === "create") {
    if (!positionals[0]) throw Error(help);
    return create(resolve(positionals[0]), engine);
  }
  const dir = realpathSync(positionals[0] ?? ".");
  if (command === "describe-images") {
    const { describeImages } = await import("./describe-images.mjs");
    return console.log(JSON.stringify(await describeImages(dir, values.apply), null, 2));
  }
  if (command === "build") return console.log(buildAdventure(dir, resolve(values.out ?? join(dir,"..","dist"))));
  const entry = prepare(dir);
  if (values.playtest && entry.engine !== "thinking") throw Error("--playtest is for Thinking adventures only.");
  if (command === "play") return preview(dir, values);
  console.log("Valid " + entry.engine + " adventure " + entry.id);
  if (command === "check") return;
  if (entry.engine === "thinking") {
    console.log("Module size, listing and picture references checked. Rehearse the opening and scenarios in tests/ with your GM to test the story.");
    return;
  }
  const result = spawnSync(process.execPath, [join(root,"scripts/classic/try-adventure.mjs"), "--tests", dir],
    { stdio:"inherit", windowsHide:true });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
