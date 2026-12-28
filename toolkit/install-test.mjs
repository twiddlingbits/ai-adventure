import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import manifest from "./package.json" with { type: "json" };

const root = mkdtempSync(join(tmpdir(), "AI Adventure install "));
assert.equal(manifest.name, "ai-adventure");
const pkg = join(root, "node_modules", manifest.name);
const bin = join(pkg, manifest.bin["ai-adventure"]);
const archive = fileURLToPath(new URL("../dist/ai-adventure-" + manifest.version + ".tgz", import.meta.url));
const options = { env: { ...process.env, AI_ADVENTURE_CATALOG: join(root,"not-present") }, cwd: root, windowsHide: true, encoding: "utf8", timeout: 60_000 };
const run = (cwd, ...args) => execFileSync(process.execPath, [bin, ...args], { ...options, cwd });

async function preview(cwd, engine, paid, playtest = false) {
  const child = spawn(process.execPath, [bin, "play", ...(paid ? ["--openai"] : []), ...(playtest ? ["--playtest"] : [])],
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
      if (engine === "thinking") assert.match(html, /Starting or restarting a story/);
      return; // Preview server only. No calls to a model provider.
    }
    let cookie = "";
    const classic = engine === "classic";
    async function request(body) {
      const response = await fetch(origin + (classic ? "/api/classic" : "/api/thinking"), {
        method: body ? "POST" : "GET", body: JSON.stringify(body),
        headers: { origin, cookie, "content-type": "application/json" }, signal: AbortSignal.timeout(18000),
      });
      const set = response.headers.get("set-cookie");
      if (set) cookie = set.split(";")[0];
      if (response.status !== 200) throw Error(body.action + " failed " + await response.text());
      return response.json();
    }
    const starting = request(classic ? { action: "start", storyId: engine } :
      { id: randomUUID(), action: "start", revision: (await request()).revision, story: engine });
    starting.catch(() => {});
    if (!classic) await answer({ json: { reply: "A light shines across the river.", edits: [], outcome: "playing",
      scene: { location: "Landing", description: "A brass bell hangs above a fallen branch.",
        objective: "Cross the river.", exits: [], inventory: ["Sunflower seeds"], optionalObjectives: [] } } }, "start");
    const start = await starting;
    if (!classic) {
      assert.equal(start.game.opening, "A light shines across the river.");
      assert.deepEqual(start.game.history, []);
    }
    const result = request(classic ? { action: "submit", text: "take kite", requestId: randomUUID(),
      revision: start.revision, runId: start.runId } :
      { id: randomUUID(), action: "move", revision: start.revision, text: "look" });
    result.catch(() => {});
    async function answer(response, phase) {
      for (let i = 0; i < 30; i++) {
        await delay(100);
        const pending = JSON.parse(run(cwd, "gm", "next"));
        if (!pending) continue;
        if (phase) assert.equal(JSON.parse(pending.input[2].content).phase, phase);
        if (!classic) {
          assert.equal(pending.input[0].content.includes("Private playtest notes"), playtest);
          assert.doesNotMatch(JSON.stringify(pending), /private test suggestion/);
          if (playtest) response.json.playtest = {issues:[], entertainment:["private test suggestion"], challenge:[]};
        }
        const input = JSON.stringify({ id: pending.id, ...response });
        assert.ok(JSON.parse(execFileSync(process.execPath, [bin, "gm", "reply"], { ...options, cwd, input })).accepted);
        return;
      }
      throw Error("Missing assistant request");
    }
    if (classic) {
      await answer({ tool: "attempt_action", args: { verb: "take", targetId: "kite" } });
      await answer({ text: "You have the kite." });
      assert.deepEqual((await result).scene.inventory, ["Kite"]);
    } else {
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
        assert.doesNotMatch(raw, /river glints|Sunflower seeds/);
        const rows = raw.trim().split("\n").map(line=>JSON.parse(line));
        assert.deepEqual(rows.map(r=>[r.phase,r.turn,r.playtest.entertainment[0]]),
          [["start",0,"private test suggestion"],["move",1,"private test suggestion"]]);
        assert.deepEqual(rows.map(r=>r.state.objectiveChanged),[null,false]);
        assert.equal(rows[0].run.model,"assistant");
        assert.match(rows[0].run.storyHash,/^[a-f0-9]{64}$/);
        assert.equal((await fetch(origin + "/.ai-adventure/playtests/" + reports[0])).status,404);
      }
    }
  } finally {
    child.kill();
    await done;
  }
}

try {
  writeFileSync(join(root, "package.json"), '{"private":true}');
  const instructions = join(root, "AGENTS.md");
  writeFileSync(instructions, "# Existing project instructions");
  execFileSync(process.execPath, [process.env.npm_execpath, "install", "--no-fund", "--no-audit",
    "--ignore-scripts", "--prefer-offline", archive], { ...options, timeout: 120000, stdio: "inherit" });
  assert.ok(existsSync(join(root, "node_modules/.bin/ai-adventure")));
  const files = readdirSync(pkg, { recursive: true }).join("\n").replaceAll("\\","/");
  assert.doesNotMatch(files, /\.env|\.ai-adventure|deploy\/|^(?:adventures|catalog|ai-adventure-catalog)\/|analytics\.js|\.test\.mjs|catalog\.json|\.map$/m);
  assert.doesNotMatch(files, /^(?:src|backend|web|examples|tests|scripts\/toolkit)\/|(?<!\.d)\.m?ts$|analytics-us|manifest\.json/m);
  assert.doesNotMatch(files, /^authoring\/.*\.html?$/im);
  assert.ok(files.includes("authoring/README.md"));
  assert.ok(files.includes("authoring/PLAYTEST.md"));
  const playtestGuide = readFileSync(join(pkg, "authoring/PLAYTEST.md"), "utf8");
  assert.match(playtestGuide,/## Keep brief notes by turn/);
  assert.match(playtestGuide,/## Review the run independently/);
  const reference = readFileSync(join(pkg, "authoring/classic/LIFECYCLE.md"), "utf8");
  const spec = readFileSync(new URL("../docs/architecture/execution-lifecycle.md", import.meta.url), "utf8");
  assert.equal(reference.slice(reference.indexOf("# Game execution lifecycle")).replaceAll("\r\n","\n"), spec.replaceAll("\r\n","\n"));
  for (const chapter of ["ENGINE.md", "FORMAT.md"])
    assert.ok(readFileSync(join(pkg, "authoring/classic", chapter), "utf8").includes("](LIFECYCLE.md)"));
  const entry = readFileSync(join(pkg, "AGENTS.md"), "utf8");
  const description = "docs/project-description.md";
  assert.ok(entry.includes("](" + description + ")"));
  assert.equal(readFileSync(join(pkg, description), "utf8"),
    readFileSync(new URL("../" + description, import.meta.url), "utf8"));
  assert.match(entry, /authoring\/README\.md/);
  assert.match(entry, /toolkit\/AUTHOR\.md/);
  assert.match(entry, /toolkit\/UPGRADING\.md/);
  assert.match(entry, /toolkit\/APPS\.md/);
  assert.match(entry, /authoring\/thinking\/MODULE\.md/);
  for (const guide of [entry,readFileSync(join(pkg,"authoring/thinking/ILLUSTRATIONS.md"),"utf8")]) {
    assert.match(guide,/ART-PROMPTS\.md/);
    assert.match(guide,/describe-images/);
    assert.match(guide,/ai-adventure video/);
  }
  for (const [, target] of entry.matchAll(/`((?:authoring\/|toolkit\/)[\w./-]+\.md|README\.md|package\.json)`/g)) {
    assert.ok(existsSync(join(pkg, target)), "Missing installed guide " + target);
  }
  const overview = readFileSync(join(pkg, "README.md"), "utf8");
  assert.match(overview, /node_modules\/ai-adventure\/AGENTS\.md/);
  assert.doesNotMatch(overview, /raw\.githubusercontent|\]\((?!https:\/\/|#)/);
  const tag = "https://github.com/twiddlingbits/ai-adventure/blob/v" + manifest.version + "/";
  for (const doc of ["toolkit/APPS.md", "toolkit/UPGRADING.md", "authoring/thinking/README.md", "authoring/classic/README.md"]) {
    assert.ok(overview.includes("](" + tag + doc + ")"), "Missing versioned link to " + doc);
  }
  for (const [, href] of overview.matchAll(/\]\((https:[^)]+)\)/g)) {
    if (href.startsWith(tag)) assert.ok(existsSync(join(pkg, href.slice(tag.length).split("#")[0])), href);
  }
  assert.ok(existsSync(join(pkg, "authoring/thinking/MODULE.md")));
  for (const driver of ["pg", "@electric-sql/pglite"])
    assert.ok(!existsSync(join(root, "node_modules", driver)), "Optional database driver " + driver);
  execFileSync(process.execPath, ["--input-type=module", "-e", `
    import assert from "node:assert/strict";
    import { existsSync, readFileSync } from "node:fs";
    // Serverless Node-compatible runtimes can lack the local speech cache API.
    import { registerHooks } from "node:module";
    import * as fs from "node:fs";
    const bindings = Object.keys(fs).filter(k => k !== "openAsBlob").join(",");
    const shim = "data:text/javascript," + encodeURIComponent("export {" + bindings + "} from 'node:fs'");
    const hook = registerHooks({
      resolve(name, context, next) {
        if (name === "node:fs" && context.parentURL !== shim) return {url: shim, shortCircuit: true};
        return next(name, context);
      }
    });
    const server = await import("ai-adventure/game-server");
    assert.equal(typeof server.createThinkingHandler, "function");
    assert.equal(typeof server.createClassicHandler, "function");
    hook.deregister();
    const pkg = ${JSON.stringify(manifest.name)};
    for (const [suffix, api] of Object.entries({
      "": ["prepare", "buildAdventure", "startPreviewServer", "playtestHistory", "openSpeech"],
      "/classic": ["initialState", "resolveProposal"],
      "/thinking": ["start", "submit", "undo"],
      "/game-server": ["createLocalGame", "createClassicHandler", "createThinkingHandler",
        "createThinkingCast","createElevenLabsSpeech","createElevenLabsVoiceLibrary","createElevenLabsEffects"],
      "/pglite": ["pgliteStore"]
    })) {
      const mod = await import(pkg + suffix);
      for (const name of api) assert.equal(typeof mod[name], "function", name);
      assert.ok(!("startPreview" in mod));
    }
    for (const suffix of ["/postgres", "/player/classic", "/player/thinking"])
      assert.ok(existsSync(new URL(import.meta.resolve(pkg + suffix))), suffix);
    for (const mode of ["classic", "thinking"]) {
      const url = new URL(import.meta.resolve(pkg + "/player/" + mode + ".html"));
      const body = readFileSync(url, "utf8");
      for (const slot of ["<!--header-->", "<!--footer-->"]) assert.equal(body.split(slot).length, 2);
      for (const id of ["command", "transcript", "catalog-list", ...(mode === "classic"
        ? ["inventory", "save-dialog", "restore-choice-dialog"]
        : ["journey-open", "menu-controls", "notes-voice", "follow-narration", "image-dialog"])])
        assert.equal(body.split('id="' + id + '"').length, 2, mode + " " + id);
      assert.doesNotMatch(body, /<script|library-filter|Local preview|__GM__|hosting-credit/);
    }
  `], options);
  // The preparation checkout has TypeScript. Public archive verification
  // deliberately has no development dependencies.
  const compiler = fileURLToPath(new URL("../node_modules/typescript/bin/tsc", import.meta.url));
  if (existsSync(compiler)) {
    const fixture = new URL("../tests/shared/consumer.mts", import.meta.url);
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
  assert.ok(existsSync(join(pkg,"toolkit/video-media.mjs")));
  assert.ok(!existsSync(join(root,"node_modules/google-auth-library")));
  for (const engine of ["classic", "thinking"]) {
    const cwd = join(root, engine);
    assert.equal(realpathSync(run(root, "guide", "--" + engine).trim()), realpathSync(join(pkg, "authoring", engine, "README.md")));
    run(root, "create", engine, "--" + engine);
    const guide = readFileSync(join(cwd, "AGENTS.md"), "utf8");
    assert.match(guide,/ai-adventure video/);
    assert.match(readFileSync(join(cwd,".gitignore"),"utf8"),/\*\.operation\.json/);
    assert.equal(readFileSync(instructions, "utf8"), "# Existing project instructions");
    assert.match(guide, new RegExp("guide --" + engine));
    assert.match(guide, /play --assistant/);
    assert.match(guide, /play --openai/);
    assert.match(guide,/ART-PROMPTS\.md/);
    assert.match(guide,/describe-images/);
    assert.match(guide,/PLAYTEST\.md/);
    assert.match(run(cwd, "check"), new RegExp("Valid " + engine));
      if (engine==="thinking") {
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
      }
    run(cwd, "test");
    const missing = spawnSync(process.execPath, [bin, "play", "--openai"], { ...options, cwd, timeout: 5000 });
    assert.equal(missing.status, 1);
    assert.match(missing.stderr, /OPENAI_API_KEY/);
    await preview(cwd, engine, false);
    if (engine === "thinking") await preview(cwd, engine, false, true);
    else {
      const rejected = spawnSync(process.execPath, [bin,"play","--playtest"], {...options,cwd,timeout:5000});
      assert.equal(rejected.status,1);
      assert.match(rejected.stderr,/Thinking adventures only/);
    }
    writeFileSync(join(cwd, ".env"), "OPENAI_API_KEY=sample-never-sent");
    await preview(cwd, engine, true);
    writeFileSync(join(cwd,"ART-PROMPTS.md"),"Private author history.");
    run(cwd, "build");
    const output = join(root, "dist", engine, engine);
    assert.ok(existsSync(join(output, engine === "classic" ? "adventure.json" : "module.md")));
    assert.doesNotMatch(readdirSync(output).join(" "), /tests|AGENTS|ART-PROMPTS|\.env|\.ai-adventure/);
    if (engine === "thinking") {
      const dir = join(cwd, "images");
      mkdirSync(dir);
      const file = "dock.webp";
      copyFileSync(join(pkg, "authoring/classic/templates/cover.webp"), join(dir, file));
      const manifest = join(dir, "images.json");
      writeFileSync(manifest, JSON.stringify({theme:"journal", images:[
        {file,kind:"location",description:"At the dock.",caption:"A dock."}
      ]}));
      const {review,revision,key} = JSON.parse(run(cwd,"describe-images"));
      const [copy] = readdirSync(review.directory);
      assert.equal(key[copy],file);
      assert.deepEqual(readFileSync(join(review.directory,copy)), readFileSync(join(dir,file)));
      rmSync(review.directory, {recursive:true});
      const description = "At the dock. Planks lead left.";
      const input = JSON.stringify({revision,images:[{file,description}]});
      execFileSync(process.execPath,[bin,"describe-images","--apply"], {...options,cwd,input});
      assert.equal(JSON.parse(readFileSync(manifest)).images[0].description,description);
      run(cwd,"check");
    }
    console.log(engine + " installed authoring, build, assistant turn and paid preview startup passed.");
  }
} finally {
  rmSync(root, { recursive: true, force: true, maxRetries: 3 });
}
