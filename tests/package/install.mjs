import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { Worker } from "node:worker_threads";
import manifest from "../../package/package.json" with { type: "json" };

const root = mkdtempSync(join(tmpdir(), "AI Adventure Kit install "));
assert.equal(manifest.name, "ai-adventure-kit");
const pkg = join(root, "node_modules", manifest.name);
assert.deepEqual(manifest.bin, {aak: "./cli/main.mjs"});
const bin = join(pkg, manifest.bin.aak);
const archive = fileURLToPath(new URL("../../dist/ai-adventure-kit-" + manifest.version + ".tgz", import.meta.url));
const options = { env: { ...process.env, AI_ADVENTURE_CATALOG: join(root,"not-present") }, cwd: root, windowsHide: true, encoding: "utf8", timeout: 60_000 };
const run = (cwd, ...args) => execFileSync(process.execPath, [bin, ...args], { ...options, cwd });

function terminal(cwd, ...flags) {
  return exerciseTerminal(cwd,[bin,"play",...flags],[bin,"gm"],options.env);
}

async function exerciseTerminal(cwd, play, gm, env) {
  const assistant = (args,input) => JSON.parse(execFileSync(process.execPath,[...gm,...args],
    {...options,cwd,env,input,stdio:"pipe"}));
  const child = spawn(process.execPath,play,
    {cwd,env,windowsHide:true,stdio:["pipe","pipe","pipe"]});
  // npm may still be starting the installed command when the assistant begins waiting.
  const done = once(child,"exit",{signal:AbortSignal.timeout(120000)});
  let output = "", warnings = "";
  child.stdout.setEncoding("utf8").on("data",data=>output+=data);
  child.stderr.setEncoding("utf8").on("data",data=>warnings+=data);
  child.stdin.end("look\n:save\n:scene\n:restore\n:quit\n");
  try {
    for (const phase of ["start","move"]) {
      const next = assistant(["next","--wait"]);
      assert.equal(JSON.parse(next.input[2].content).phase,phase);
      const start=phase==="start";
      const json={reply:start ? "A ferry sails." : "You spot a gull.",edits:[],outcome:"playing",
        scene:start ? {location:"Pier",description:"A light flickers.",objective:"Catch the ferry.",
          exits:[],inventory:[],optionalObjectives:[]} : null};
      if (play.includes("--playtest")) json.playtest={issues:[],entertainment:[],challenge:[]};
      const input=JSON.stringify({id:next.id,json});
      assert.ok(assistant(["reply"],input).accepted);
    }
    assert.equal((await done)[0],0,warnings);
    assert.match(output,/The Last Ferry[^]*A ferry sails\.[^]*You spot a gull\.[^]*Checkpoint restored/);
    assert.doesNotMatch(output+warnings,/http:|\x1b|ffmpeg|ffplay/i);
    assert.equal(assistant(["next"]),null);
    return warnings;
  } finally { child.kill(); }
}

async function packagedTerminal(source) {
  const guide=readFileSync(join(pkg,"authoring/PUBLISH.md"),"utf8").replaceAll("\r","");
  const lesson=guide.split("## Publish a terminal game on npm\n")[1].split("\n## ")[0];
  const game=JSON.parse(lesson.split("```json\n")[1].split("```")[0]);
  const launch=lesson.split("```js\n")[1].split("```")[0];
  const edition=join(root,"terminal game"), player=join(root,"game player"), home=join(root,"private home");
  for (const dir of [edition,player,home]) mkdirSync(dir);
  const npm=(cwd,...args)=>execFileSync(process.execPath,[process.env.npm_execpath,...args],{...options,cwd});
  writeFileSync(join(edition,"package.json"),JSON.stringify(game));
  writeFileSync(join(edition,"play.mjs"),launch);
  copyFileSync(join(source,"module.aak.md"),join(edition,"module.aak.md"));
  writeFileSync(join(edition,".env"),"NOT_FOR_PUBLICATION=1");
  writeFileSync(join(edition,"private.log"),"private");
  npm(edition,"install","--save-exact","--no-audit","--no-fund",manifest.name);
  const [packed]=JSON.parse(npm(edition,"pack","--json","--ignore-scripts"));
  assert.deepEqual(packed.files.map(f=>f.path).sort(),["module.aak.md","package.json","play.mjs"]);
  writeFileSync(join(player,"package.json"),'{"private":true}');
  npm(player,"install","--ignore-scripts","--no-audit","--no-fund",join(edition,packed.filename));
  const before=readdirSync(player,{recursive:true});
  const env={...options.env,HOME:home,USERPROFILE:home};
  const command=[process.env.npm_execpath,"exec","--offline","--","the-last-ferry"];
  const attempt=(...args)=>execFileSync(process.execPath,[...command,...args],
    {...options,cwd:player,env,stdio:"pipe"});
  assert.throws(()=>attempt("--openai"),/Unknown option/);
  assert.throws(()=>attempt("--plain","--ansi"),/Choose either/);
  // Check the public GM command, then use its installed bin directly for the per-turn
  // exchanges. Avoid starting a fresh npm process for every request and reply.
  assert.equal(JSON.parse(attempt("gm","next")),null);
  const gm=[join(player,"node_modules",game.name,game.bin["the-last-ferry"]),"gm"];
  const warnings=await exerciseTerminal(player,command,gm,env);
  assert.match(warnings,/npx @your-name\/the-last-ferry gm next --wait/);
  assert.doesNotMatch(warnings,/aak gm|AGENTS\.md/);
  const scratch=join(home,".ai-adventure-kit","games",game.name,".ai-adventure");
  assert.deepEqual(readdirSync(scratch),[".gitignore"]);
  await exerciseTerminal(player,[...command,"--plain","--playtest"],gm,env);
  const logs=join(scratch,"playtests");
  const files=readdirSync(logs).filter(f=>f.endsWith(".jsonl"));
  // A restore begins a new history without claiming the previous run's moves.
  assert.equal(files.length,2);
  const histories=files.map(f=>readFileSync(join(logs,f),"utf8").trim().split("\n").map(row=>JSON.parse(row)));
  assert.deepEqual(histories.map(rows=>rows.map(r=>r.phase).join(",")).sort(),["restore","start,move"]);
  for (const rows of histories) assert.deepEqual(rows[0].run.git,{commit:null,dirty:null});
  assert.deepEqual(readdirSync(player,{recursive:true}),before);
}

async function preview(cwd, story, paid, playtest = false) {
  const child = spawn(process.execPath, [bin, "serve", ...(paid ? ["--openai"] : []), ...(playtest ? ["--playtest"] : [])],
    { cwd, windowsHide: true, stdio: ["ignore", "pipe", "inherit"] });
  const done = once(child, "exit");
  try {
    const lines = createInterface({ input: child.stdout });
    const [line] = await Promise.race([once(lines, "line", { signal: AbortSignal.timeout(10000) }),
      done.then(() => { throw Error("Preview exited before listening"); })]);
    const origin = line.split(" ")[0];
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    const html = await (await fetch(origin)).text();
    assert.match(html, paid ? /OpenAI · paid API/ : /Your coding assistant · no API key/);
    assert.equal((await fetch(origin + "/.env")).status, 404);
    const retired = await fetch(origin + "/api/game", {method: "POST", headers: {origin, "content-type": "application/json"}, body: '{"action":"catalog"}'});
    assert.equal(retired.status, 404);
    if (paid) {
      assert.match(html, /Starting or restarting a story/);
      return; // Preview server only. No calls to a model provider.
    }
    let cookie = "";
    async function request(body) {
      const response = await fetch(origin + "/api/thinking", {
        method: body ? "POST" : "GET", body: JSON.stringify(body),
        headers: { origin, cookie, "content-type": "application/json" }, signal: AbortSignal.timeout(18000),
      });
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      if (response.status !== 200) throw Error((body?.action ?? "catalog") + " failed " + await response.text());
      return response.json();
    }
    const starting = request({ id: randomUUID(), action: "start", revision: (await request()).revision, story });
    starting.catch(() => {});
    await answer({ json: { reply: "The last ferry pulls away just as you reach the end of the pier.", edits: [], outcome: "playing",
      scene: { location: "Pier", description: "Kit pins a letter to the planks with his shoe.",
        objective: "Catch the last ferry.", exits: [], inventory: [], optionalObjectives: [] } } }, "start");
    const start = await starting;
    assert.equal(start.game.opening, "The last ferry pulls away just as you reach the end of the pier.");
    assert.deepEqual(start.game.history, []);
    const result = request({ id: randomUUID(), action: "move", revision: start.revision, text: "look" });
    result.catch(() => {});
    async function answer(response, phase) {
      for (let i = 0; i < 30; i++) {
        await delay(100);
        const pending = JSON.parse(run(cwd, "gm", "next"));
        if (!pending) continue;
        assert.equal(JSON.parse(pending.input[2].content).phase, phase);
        assert.equal(pending.input[0].content.includes("Private playtest notes"), playtest);
        assert.doesNotMatch(JSON.stringify(pending), /private test suggestion/);
        if (playtest) response.json.playtest = {issues:[], entertainment:["private test suggestion"], challenge:[]};
        const input = JSON.stringify({ id: pending.id, ...response });
        assert.ok(JSON.parse(execFileSync(process.execPath, [bin, "gm", "reply"], { ...options, cwd, input })).accepted);
        return;
      }
      throw Error("Missing assistant request");
    }
    await answer({ json: { reply: "The river glints.", edits: [], outcome: "playing",
      scene: null } }, "move");
    const view = await result;
    assert.equal(view.game.history[0].reply, "The river glints.");
    assert.doesNotMatch(JSON.stringify([start,view]), /private test suggestion|playtest/);
    const directory = join(cwd,".ai-adventure","playtests");
    const reports = existsSync(directory) ? readdirSync(directory).filter(f=>f.endsWith(".jsonl")) : [];
    assert.equal(reports.length, playtest ? 1 : 0);
    if (playtest) {
      const raw = readFileSync(join(directory,reports[0]),"utf8");
      assert.doesNotMatch(raw, /river glints|Kit pins a letter/);
      const rows = raw.trim().split("\n").map(line=>JSON.parse(line));
      assert.deepEqual(rows.map(r=>[r.phase,r.turn,r.playtest.entertainment[0]]),
        [["start",0,"private test suggestion"],["move",1,"private test suggestion"]]);
      assert.deepEqual(rows.map(r=>r.state.objectiveChanged),[null,false]);
      assert.equal(rows[0].run.model,"assistant");
      assert.match(rows[0].run.storyHash,/^[a-f0-9]{64}$/);
      assert.equal((await fetch(origin + "/.ai-adventure/playtests/" + reports[0])).status,404);
    }
  } finally {
    child.kill();
    await done;
  }
}

let registry;
try {
  writeFileSync(join(root, "package.json"), '{"private":true}');
  const instructions = join(root, "AGENTS.md");
  writeFileSync(instructions, "# Existing project instructions");
  execFileSync(process.execPath, [process.env.npm_execpath, "install", "--no-fund", "--no-audit",
    "--ignore-scripts", "--prefer-offline", archive], { ...options, timeout: 120000, stdio: "inherit" });
  assert.ok(existsSync(join(root, "node_modules/.bin/aak")));
  // A Linux release archive can be verified from a Windows checkout with CRLF.
  const readGuide = file => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  // Exercise the public create command without publishing a candidate or
  // letting an older package with the same version slip into the draft.
  const readJSON = file => JSON.parse(readFileSync(file, "utf8"));
  const dependency = join(root, "node_modules/re2js");
  const [re2] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath,
    "pack", "--ignore-scripts", "--offline", "--json", dependency], options));
  registry = new Worker(new URL("./starter-registry.mjs", import.meta.url), {workerData: [
    { manifest: readJSON(join(pkg, "package.json")), archive },
    { manifest: readJSON(join(dependency, "package.json")), archive: join(root, re2.filename) }
  ]});
  const [origin] = await once(registry, "message");
  Object.assign(options.env, {npm_config_registry: origin, npm_config_cache: join(root, "npm-cache"),
    npm_config_offline: "false", npm_config_fetch_retries: "0", npm_config_update_notifier: "false"});
  const template = "templates/the-last-ferry";
  const files = readdirSync(pkg, { recursive: true }).join("\n").replaceAll("\\","/");
  const storyFiles = files.split("\n").filter(file =>
    (file.startsWith("templates/") || /(^|\/)module\.aak\.md$/.test(file)) && statSync(join(pkg, file)).isFile());
  assert.deepEqual(storyFiles.sort(), [template + "/module.aak.md", template + "/tests/rehearsal.md"]);
  for (const file of storyFiles)
    assert.equal(readGuide(join(pkg, file)), readGuide(new URL("../../" + file, import.meta.url)));
  await packagedTerminal(join(pkg,template));
  function checkDraft(folder, id) {
    const project = readJSON(join(folder, "package.json"));
    assert.equal(project.private, true);
    assert.equal(project.name, id);
    assert.equal(project.dependencies[manifest.name], manifest.version);
    const installed = readJSON(join(folder, "package-lock.json")).packages["node_modules/" + manifest.name];
    assert.equal(installed.version, manifest.version);
    assert.equal(new URL(installed.resolved).origin, origin);
    assert.ok(existsSync(join(folder, "node_modules/.bin/aak")));
    assert.deepEqual(readFileSync(join(folder, "node_modules", manifest.name, manifest.bin.aak)), readFileSync(bin));
    assert.equal(readGuide(join(folder, "module.aak.md")),
      readGuide(join(pkg, template, "module.aak.md")).replace(/^id: .+$/m, "id: " + id));
    assert.equal(readGuide(join(folder, "tests/rehearsal.md")), readGuide(join(pkg, template, "tests/rehearsal.md")));
    const guide = readGuide(join(folder, "AGENTS.md"));
    assert.doesNotMatch(guide, /--thinking\b/);
    // A new project's instructions resolve chapters beside the file printed by aak guide.
    const files = [...guide.matchAll(/`((?:\.\.\/)?[A-Z-]+\.md)`/g)].map(match => match[1]);
    for (const file of ["PUZZLES.md", "PUBLISH.md", "PLAYTEST.md"]) assert.ok(files.includes(file));
    for (const file of files) {
      if (["AGENTS.md", "ART-PROMPTS.md"].includes(file)) continue;
      assert.ok(existsSync(join(pkg, "authoring", file)), "Missing chapter " + file);
    }
  }
  // Exercise a real npm exec cache install, outside the local project's tree.
  const empty = mkdtempSync(join(tmpdir(), "AI Adventure Kit one shot "));
  try {
    writeFileSync(join(empty, "package.json"), '{"private":true}');
    const created = execFileSync(process.execPath, [process.env.npm_execpath, "exec", "--yes",
      "--", manifest.name, "create", "sample"], {...options,cwd:empty});
    for (const command of ["check", "test", "play"])
      assert.ok(created.includes("npx aak " + command), created);
    checkDraft(join(empty, "sample"), "sample");
    for (const args of [["exec", "--", "aak", "check"], ["run", "check"], ["test"]])
      assert.match(execFileSync(process.execPath, [process.env.npm_execpath, "--offline", ...args],
        {...options, cwd:join(empty, "sample")}), /Valid thinking adventure sample/);
  } finally {
    rmSync(empty, {recursive:true, force:true, maxRetries:3});
  }
  assert.doesNotMatch(files, /\.env|\.ai-adventure|deploy\/|^(?:adventures|catalog|universal-adventure-catalog)\/|analytics\.js|\.test\.mjs|catalog\.json|\.map$/m);
  assert.doesNotMatch(files, /^(?:src|backend|web|examples|tests|scripts|toolkit)\/|(?<!\.d)\.m?ts$|analytics-us|manifest\.json/m);
  assert.doesNotMatch(files, /^authoring\/.*\.html?$/im);
  assert.ok(files.includes("authoring/README.md"));
  assert.ok(files.includes("authoring/PLAYTEST.md"));
  const playtestGuide = readFileSync(join(pkg, "authoring/PLAYTEST.md"), "utf8");
  assert.match(playtestGuide,/## Keep brief notes by turn/);
  assert.match(playtestGuide,/## Review the run independently/);
  assert.doesNotMatch(files, /(?:^|\/)classic(?:\/|\.html$|$)|(?:adventure|starter)\.json$/m);
  assert.ok(files.includes("authoring/PUZZLES.md"));
  const entry = readFileSync(join(pkg, "AGENTS.md"), "utf8");
  const description = "docs/project-description.md";
  assert.ok(entry.includes("](" + description + ")"));
  assert.equal(readGuide(join(pkg, description)), readGuide(new URL("../../" + description, import.meta.url)));
  assert.match(entry, /authoring\/README\.md/);
  assert.match(entry, /package\/AUTHOR\.md/);
  assert.match(entry, /package\/UPGRADING\.md/);
  assert.match(entry, /package\/APPS\.md/);
  assert.match(entry, /authoring\/MODULE\.md/);
  for (const guide of [entry,readFileSync(join(pkg,"authoring/ILLUSTRATIONS.md"),"utf8")]) {
    assert.match(guide,/ART-PROMPTS\.md/);
    assert.match(guide,/describe-images/);
    assert.match(guide,/aak video/);
  }
  for (const [, target] of entry.matchAll(/`((?:authoring\/|package\/)[\w./-]+\.md|README\.md|package\.json)`/g)) {
    assert.ok(existsSync(join(pkg, target)), "Missing installed guide " + target);
  }
  const overview = readFileSync(join(pkg, "README.md"), "utf8");
  assert.match(overview, /node_modules\/ai-adventure-kit\/AGENTS\.md/);
  const prompt = readGuide(join(pkg, "authoring/README.md")).match(/^Run npx -y ai-adventure-kit create .+$/m)?.[0];
  assert.ok(prompt && overview.includes("> " + prompt));
  assert.match(overview.replaceAll("\r\n", "\n"), /\nnpx -y ai-adventure-kit create the-last-ferry\ncd the-last-ferry\nnpx aak play\n/);
  assert.doesNotMatch(overview, /raw\.githubusercontent|\]\((?!https:\/\/|#)/);
  const tag = "https://github.com/twiddlingbits/ai-adventure-kit/blob/v" + manifest.version + "/";
  const shared = readGuide(new URL("../../README.md", import.meta.url));
  assert.equal(overview.replaceAll("\r\n", "\n").replaceAll("](" + tag, "]("), shared);
  assert.ok(overview.includes("[UAI Adventure Catalog](https://github.com/twiddlingbits/universal-adventure-catalog)"));
  assert.ok(overview.includes("[Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit)"));
  for (const doc of ["package/APPS.md", "package/UPGRADING.md", "authoring/FIRST-GAME.md"]) {
    assert.ok(overview.includes("](" + tag + doc + ")"), "Missing versioned link to " + doc);
  }
  for (const [, href] of overview.matchAll(/\]\((https:[^)]+)\)/g)) {
    if (!href.startsWith(tag)) continue;
    const file = href.slice(tag.length).split("#")[0];
    assert.ok(existsSync(new URL("../../" + file, import.meta.url)), href);
    if (!file.startsWith("docs/")) assert.ok(existsSync(join(pkg, file)), href);
  }
  assert.ok(existsSync(join(pkg, "authoring/MODULE.md")));
  for (const driver of ["pg", "@electric-sql/pglite"])
    assert.ok(!existsSync(join(root, "node_modules", driver)), "Optional database driver " + driver);
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { existsSync, readFileSync } from "node:fs";
    import { registerHooks } from "node:module";
    import * as fs from "node:fs";
    // The browser formatter must work on its own, before any server module loads.
    const standalone = registerHooks({
      resolve(name, context, next) {
        assert.ok(["ai-adventure-kit/helpers", "../player/terminal/format.js"].includes(name),
          "Unexpected formatter dependency: " + name);
        return next(name, context);
      }
    });
    const helpers = await import("ai-adventure-kit/helpers");
    standalone.deregister();
    assert.deepEqual(Object.keys(helpers), ["formatPart", "formatReply"]);
    assert.equal(helpers.formatReply([{type:"text",text:"A"}, {type:"text",text:"B"}]), "A\\n\\nB");
    // Serverless Node-compatible runtimes can lack the local speech cache API.
    const bindings = Object.keys(fs).filter(k => k !== "openAsBlob").join(",");
    const shim = "data:text/javascript," + encodeURIComponent("export {" + bindings + "} from 'node:fs'");
    const hook = registerHooks({
      resolve(name, context, next) {
        if (name === "node:fs" && context.parentURL !== shim) return {url: shim, shortCircuit: true};
        return next(name, context);
      }
    });
    const server = await import("ai-adventure-kit/game-server");
    assert.equal(typeof server.createThinkingHandler, "function");
    hook.deregister();
    const pkg = ${JSON.stringify(manifest.name)};
    for (const [suffix, api] of Object.entries({
      "": ["prepare", "readThinkingFolder", "buildAdventure", "startPreviewServer", "playtestHistory", "openSpeech"],
      "/engine": ["aboutEngine", "createSession", "configuredGame", "start", "submit", "undo", "validScene", "validEnvelope"],
      "/game-server": ["createLocalGame", "createThinkingHandler", "createThinkingGameMaster",
        "createThinkingCast","createElevenLabsSpeech","createElevenLabsVoiceLibrary","createElevenLabsEffects"],
      "/pglite": ["pgliteStore"]
    })) {
      const mod = await import(pkg + suffix);
      for (const name of api) assert.equal(typeof mod[name], "function", name);
      if (suffix === "/engine") assert.deepEqual(mod.aboutEngine(), {type: "thinking", version: ${JSON.stringify(manifest.version)}});
      if (suffix !== "/engine") {
        for (const name of ["createSession","configuredGame","aboutEngine","submit","undo","start"])
          assert.ok(!(name in mod), name + " belongs to /engine");
      }
      for (const name of Object.keys(helpers)) assert.ok(!(name in mod), name + " belongs to /helpers");
      assert.ok(!("startPreview" in mod));
      assert.ok(!("replay" in mod));
      assert.ok(!Object.keys(mod).some(name => /classic/i.test(name)));
    }
    for (const suffix of ["/thinking", "/classic", "/player/classic", "/player/classic.html"])
      assert.throws(() => import.meta.resolve(pkg + suffix), { code: "ERR_PACKAGE_PATH_NOT_EXPORTED" });
    for (const suffix of ["/postgres", "/player/web"])
      assert.ok(existsSync(new URL(import.meta.resolve(pkg + suffix))), suffix);
    // Both published names must resolve to the same entry point and body.
    assert.equal(import.meta.resolve(pkg + "/player/web"), import.meta.resolve(pkg + "/player/thinking"));
    const url = new URL(import.meta.resolve(pkg + "/player/web/body.html"));
    assert.equal(url.href, import.meta.resolve(pkg + "/player/thinking.html"));
    const body = readFileSync(url, "utf8");
    for (const slot of ["<!--header-->", "<!--footer-->"]) assert.equal(body.split(slot).length, 2);
    for (const id of ["command", "transcript", "catalog-list", "journey-open", "menu-controls",
      "notes-voice", "follow-narration", "image-dialog"])
      assert.equal(body.split('id="' + id + '"').length, 2, id);
    assert.doesNotMatch(body, /<script|library-filter|Local preview|__GM__|hosting-credit|classic-shelf/);
  `], options);
  // The preparation checkout has TypeScript. Public archive verification
  // deliberately has no development dependencies.
  const compiler = fileURLToPath(new URL("../../node_modules/typescript/bin/tsc", import.meta.url));
  if (existsSync(compiler)) {
    const fixture = new URL("./consumer.mts", import.meta.url);
    writeFileSync(join(root, "consumer.mts"), readFileSync(fixture));
    execFileSync(process.execPath, [compiler, "--strict", "--noEmit", "--module", "NodeNext",
      "--target", "ES2023", "--typeRoots", join(compiler, "../../../@types"), "--types", "node", "consumer.mts"],
      { ...options, stdio: "inherit" });
  }
  assert.equal(run(root, "--version").trim(), manifest.version);
  const videoHelp = run(root,"video","--help");
  assert.match(videoHelp,/--accept-cost/);
  assert.doesNotMatch(videoHelp,/final-frame|stitch/);
  assert.match(run(root,"video","generate","--project","test-project","--prompt","Rain on the river",
    "--output","rain.mp4"),/No upload or charge/);
  assert.ok(!existsSync(join(root,"rain.mp4")) && !existsSync(join(root,"rain.operation.json")));
  assert.ok(existsSync(join(pkg,"cli/video-media.mjs")));
  assert.ok(!existsSync(join(root,"node_modules/google-auth-library")));
  assert.doesNotMatch(run(root, "--help"), /--classic|--thinking|adventure\.json/);
  assert.equal(realpathSync(run(root, "guide").trim()), realpathSync(join(pkg, "authoring/FIRST-GAME.md")));
  for (const file of ["README.md", "AGENTS.md", "authoring/README.md", "authoring/RPG.md"])
    assert.doesNotMatch(readGuide(join(pkg, file)), /--thinking\b/, file);
  function rejected(cwd, args, expected) {
    const result = spawnSync(process.execPath, [bin, ...args], { ...options, cwd, timeout: 5000 });
    assert.equal(result.status, 1, args.join(" "));
    assert.match(result.stderr, expected);
  }
  for (const flag of ["--classic", "--thinking"]) {
    rejected(root, ["create", "unsupported", flag], new RegExp(flag));
    rejected(root, ["guide", flag], new RegExp(flag));
  }
  rejected(root, ["create", "Bad-Name"], /lowercase/);
  const failed = spawnSync(process.execPath, [bin, "create", "incomplete"], {
    ...options, env: { ...options.env, npm_config_package_lock_only: "true" }
  });
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /Run npm install/);
  assert.doesNotMatch(failed.stdout, /npx aak play/);
  assert.ok(existsSync(join(root, "incomplete", "module.aak.md")));
  assert.ok(!existsSync(join(root, "unsupported")));
  const legacy = join(root, "unsupported");
  mkdirSync(legacy);
  writeFileSync(join(legacy, "adventure.json"), "{}");
  rejected(legacy, ["check"], /module\.aak\.md/);
  rejected(legacy, ["play", "--assistant"], /module\.aak\.md/);
  assert.deepEqual(readdirSync(legacy), ["adventure.json"]);
  const older = join(root, "old-file");
  mkdirSync(older);
  copyFileSync(join(pkg,template,"module.aak.md"),join(older,"module.md"));
  for (const command of ["check","build","play"]) rejected(older,[command],/Rename module\.md to module\.aak\.md/);
  assert.deepEqual(readdirSync(older),["module.md"]);
  const local = execFileSync(process.execPath, [process.env.npm_execpath, "exec", "--",
    "aak", "create", "other-draft"], options);
  assert.ok(local.includes("npx aak play"));
  assert.ok(!local.includes("npx -y"));
  assert.match(run(root, "check", "other-draft"), /Valid thinking adventure other-draft/);
  const mixed = join(root, "other-draft");
  writeFileSync(join(mixed, "adventure.json"), "{}");
  for (const args of [["check"], ["test"], ["build"], ["play", "--assistant"], ["describe-images"],
    ["prepare-effect"], ["prepare-voice"], ["voices"]]) rejected(mixed, args, /module\.aak\.md/);
  assert.ok(!existsSync(join(mixed, ".ai-adventure")));
  assert.ok(!existsSync(join(root, "dist")));

  const story = "the-last-ferry";
  const cwd = join(root, story);
  assert.match(run(root, "create", story), /\n  npx aak check\b/);
  rejected(root, ["create", story], /already exists/);
  checkDraft(cwd, story);
  const starter = readGuide(join(cwd, "module.aak.md")).trimEnd();
  assert.match(starter, /^id: the-last-ferry$/m);
  assert.match(starter, /^title: "The Last Ferry"$/m);
  assert.match(readGuide(join(cwd, "tests/rehearsal.md")), /^# Playtest The Last Ferry\s/);
  const tutorial = readGuide(join(pkg, "authoring/RPG.md"));
  assert.ok(tutorial.includes("````markdown\n" + starter + "\n````"), "Ship the same adventure in the guide and CLI");
  const header = starter.split("\n\n", 1)[0];
  for (const file of files.split("\n").filter(f => f.endsWith(".md") && !f.startsWith(template + "/"))) {
    const guide = readGuide(join(pkg, file));
    for (const [, block] of guide.matchAll(/^`{3,}(?:markdown|md)?\n(---\n(?:id|title): [\s\S]*?)\n`{3,}$/gm))
      assert.equal(block, file === "authoring/RPG.md" ? starter : header, "Extra adventure in " + file);
  }
  assert.ok(!existsSync(join(cwd, "adventure.json")));
  const guide = readFileSync(join(cwd, "AGENTS.md"), "utf8");
  assert.match(guide,/aak video/);
  assert.match(readFileSync(join(cwd,".gitignore"),"utf8"),/\*\.operation\.json/);
  assert.equal(readFileSync(instructions, "utf8"), "# Existing project instructions");
  assert.match(guide, /aak guide/);
  assert.match(guide, /npx aak play`/);
  assert.match(guide, /npx aak gm next --wait/);
  assert.match(guide, /play --openai/);
  assert.match(guide,/ART-PROMPTS\.md/);
  assert.match(guide,/describe-images/);
  assert.match(guide,/PLAYTEST\.md/);
  assert.match(run(cwd, "check"), /Valid thinking adventure the-last-ferry/);
  assert.match(guide,/pre-recorded narration/i);
  assert.match(guide,/EFFECTS\.md/);
  assert.match(run(cwd,"prepare-effect","--file","coin.mp3","--kind","event","--text","One coin on stone","--duration","1"),/--generate/);
  assert.match(run(cwd,"prepare-effect","--music","--file","score.mp3","--kind","ambience","--text","Sparse strings","--duration","120"),/Eleven Music.*120 seconds/);
  mkdirSync(join(cwd,"voices"));
  writeFileSync(join(cwd,"voices","voices.json"),JSON.stringify({narrator:"Guide",
    voices:[{name:"Guide",description:"A warm, familiar storyteller.",fallback:"Talia"}]}));
  assert.match(guide,/NARRATION\.md/);
  mkdirSync(join(cwd,"narration"));
  writeFileSync(join(cwd,"narration","narration.json"),JSON.stringify({narration:[
    {file:"welcome.mp3",kind:"narration",description:"Greeting.",text:"Welcome."}]}));
  assert.match(run(cwd,"voices","--name","Guide","--audition","--text","Low and warm with a lively lilt."),/--generate/);
  assert.match(run(cwd,"prepare-voice","--file","welcome.mp3"),/1 new readings/);
  writeFileSync(join(cwd,"narration","welcome.mp3"),"ID3:welcome");
  assert.match(run(cwd, "test"), /Rehearse the opening/);
  rejected(cwd, ["play", "--openai"], /OPENAI_API_KEY.*aak play --assistant/);
  rejected(cwd, ["serve", "--openai"], /OPENAI_API_KEY.*aak serve --assistant/);
  rejected(cwd, ["play","--plain","--ansi"],/Choose either/);
  rejected(cwd, ["play","--images","--ansiart"],/Choose either/);
  rejected(cwd, ["play","--port","8080"],/port/);
  rejected(cwd, ["serve","--ansi"],/ansi/);
  await terminal(cwd);
  await terminal(cwd,"--ansi","--images","--audio");
  await terminal(cwd,"--ansi","--ansiart","--recorded","--sfx","--ambience");
  await preview(cwd, story, false);
  await preview(cwd, story, false, true);
  writeFileSync(join(cwd, ".env"), "OPENAI_API_KEY=sample-never-sent");
  // Two openings and 98 moves exhaust one run's allowance. The next move
  // must stop before the transport, even though neither journey is long.
  const fakeOpenAI = `
    import {testGM} from "${new URL("../electron/test-gm.mjs",import.meta.url).href}";
    let calls=0;
    globalThis.fetch=(_url,{body})=>{ calls++; return testGM(body); };
    process.on("exit",()=>console.log("Simulated requests:",calls));
  `;
  const paidRun = execFileSync(process.execPath, [
    "--import", "data:text/javascript," + encodeURIComponent(fakeOpenAI), bin, "play", "--plain", "--openai"
  ], {...options,cwd,stdio:"pipe",input:"look\n".repeat(49)+":restart\n"+"look\n".repeat(50)+":quit\n"});
  assert.equal(paidRun.match(/The river glints\./g)?.length,98);
  assert.match(paidRun,/Simulated requests: 100\b/);
  await preview(cwd, story, true);
  writeFileSync(join(cwd,"ART-PROMPTS.md"),"Private author history.");
  run(cwd, "build");
  const output = join(root, "dist", "thinking", story);
  assert.ok(existsSync(join(output, "module.aak.md")));
  assert.doesNotMatch(readdirSync(output).join(" "), /node_modules|package(-lock)?\.json|tests|AGENTS|ART-PROMPTS|\.env|\.ai-adventure/);
  const dir = join(cwd, "images");
  mkdirSync(dir);
  const file = "dock.webp";
  copyFileSync(new URL("../fixtures/cover.webp", import.meta.url), join(dir, file));
  const imagesFile = join(dir, "images.json");
  writeFileSync(imagesFile, JSON.stringify({theme:"journal", images:[
    {file,kind:"location",description:"At the dock.",caption:"A dock."}
  ]}));
  const {review,revision,key} = JSON.parse(run(cwd,"describe-images"));
  const [copy] = readdirSync(review.directory);
  assert.equal(key[copy],file);
  assert.deepEqual(readFileSync(join(review.directory,copy)), readFileSync(join(dir,file)));
  rmSync(review.directory, {recursive:true});
  const updated = "At the dock. Planks lead left.";
  const input = JSON.stringify({revision,images:[{file,description:updated}]});
  execFileSync(process.execPath,[bin,"describe-images","--apply"], {...options,cwd,input});
  assert.equal(JSON.parse(readFileSync(imagesFile)).images[0].description,updated);
  run(cwd,"check");
  console.log("Thinking installed authoring, build, assistant turn and paid preview startup passed.");
} finally {
  await registry?.terminate();
  rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
