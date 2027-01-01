import { createLocalGame } from "../../game-server/local.mjs";
import { pgliteStore } from "../../game-server/storage/pglite.ts";
import { testGM } from "../electron/test-gm.mjs";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { buildPlayer } from "../../scripts/build-web-player.mjs";
import { startPreviewServer } from "../../game-server/preview-server.mjs";

const directory = mkdtempSync(join(tmpdir(), "adventure preview "));
const playerDir = join(directory, "player");
const cover = readFileSync(new URL("../fixtures/cover.webp", import.meta.url));
const secret = "private-canary";
before(() => buildPlayer(playerDir));
after(() => rmSync(directory, { recursive: true, force: true }));

test("reusing the preview bundle for a catalog preserves the responsive grid and heading", () => {
  const css = JSON.parse(readFileSync(join(playerDir, "assets.json"), "utf8"))
    .filter(file => file.endsWith(".css"))
    .map(file => readFileSync(join(playerDir, file), "utf8")).join("\n");
  assert.match(css, /\.catalog \.story-grid\s*\{[^}]*grid-template-columns:\s*repeat\(auto-fill/);
  const restrictions = [...css.matchAll(/([^{}]*#catalog(?: \.(?:story-grid|shelf-heading))?)\s*\{([^{}]*)\}/g)]
    .filter(([, , body]) => /max-width:|grid-template-columns:|display:\s*none/.test(body));
  assert.ok(restrictions.length > 0, "the single-game preview still has its own layout");
  for (const [, selector] of restrictions) assert.match(selector, /\.preview-header\s*~\s*main/);
});

function project(files) {
  const folder = mkdtempSync(join(directory, "draft "));
  for (const part of [".ai-adventure", "images", "tests"]) {
    if (part !== "images" || files["images/images.json"]) mkdirSync(join(folder, part));
  }
  for (const [name, data] of Object.entries({
    ".env": secret, ".ai-adventure/request.json": secret, "tests/rehearsal.md": secret, ...files,
  })) writeFileSync(join(folder, name), data);
  return folder;
}

function browser(url) {
  let cookie = "";
  return async (path, data, status = 200) => {
    const result = await fetch(url + path, {
      method: data ? "POST" : "GET", body: JSON.stringify(data),
      headers: { origin: url, cookie, "content-type": "application/json" },
    });
    assert.equal(result.status, status, path);
    const token = result.headers.get("set-cookie");
    if (token) {
      assert.match(token, /HttpOnly; SameSite=Strict/);
      cookie = token.split(";")[0];
    }
    assert.equal(result.headers.get("cache-control"), "no-store");
    if (result.headers.get("content-type") === "image/webp") return Buffer.from(await result.arrayBuffer());
    const text = await result.text();
    assert.ok(!text.includes(secret), path);
    return result.headers.get("content-type").includes("application/json") ? JSON.parse(text) : text;
  };
}

const output = item => Response.json({ status: "completed", output: [item] });
const reply = text => output({ type: "message", role: "assistant", content: [{ type: "output_text", text }] });

test("Thinking callback receives only the observation and disk history is opt-in", async t => {
  const folder = project({"module.aak.md":'---\nid: snow\ntitle: "Snow"\n---\nStart in a snowy field.'});
  for (const playtest of [false,true]) {
    const events = [];
    const send = async () => reply(JSON.stringify({
      reply:"Winter comes early.", edits:[], outcome:"playing", playtest:{issues:[],entertainment:[secret],challenge:[]},
      scene:{location:"Field",description:"Snow.",inventory:[],exits:["North"],objective:"Find shelter.",optionalObjectives:[]},
    }));
    const server = await startPreviewServer(folder,{playerDir,send,playtest,onPlaytest:(...args)=>events.push(args)});
    t.after(server.close);
    const visit = browser(server.url);
    const route = "/api/thinking";
    const {revision} = await visit(route);
    await visit(route,{action:"start",id:randomUUID(),story:"snow",revision,playerName:"Identity"});
    assert.deepEqual(events,[[{phase:"start",turn:0,outcome:"playing",
      state:{objectiveChanged:null,optionalObjectives:0,exits:1,inventory:0},
      playtest:{issues:[],entertainment:[secret],challenge:[]}}]]);
    assert.equal(readdirSync(join(folder,".ai-adventure")).includes("playtests"),playtest);
    if (playtest) {
      const name = readdirSync(server.playtestDirectory).find(f=>f.endsWith(".jsonl"));
      const raw = readFileSync(join(server.playtestDirectory,name),"utf8");
      assert.doesNotMatch(raw,/Identity|Winter comes|snowy field/);
      assert.match(raw,/private-canary/);
    }
  }
});

test("private state distinguishes two endings across Undo without copying player words or judging missing art", async t => {
  const canary = "echo-" + randomUUID().slice(0,8);
  const folder = project({
    "module.aak.md":'---\nid: boat\ntitle: "On the pier"\n---\nSignal the boat. The buoy is scenery. ' + secret,
    "images/images.json":JSON.stringify({theme:"journal",images:[
      {kind:"object",file:"bell.webp",caption:"A bell",description:secret},
    ]}),
    "images/bell.webp":cover,
  });
  const bell = {name:"Bell",image:"bell.webp"};
  const scene = {location:"Pier",description:canary,objective:"Signal the boat for " + canary,
    exits:[],inventory:[{name:canary,image:null}],optionalObjectives:[canary],image:null,visibleObjects:[bell]};
  const answers = [
    {outcome:"playing",scene,newlySolved:[]},
    {outcome:"won",scene:{...scene,visibleObjects:[bell,{name:canary + " buoy",image:null}]},newlySolved:[canary,canary]},
    {outcome:"won",scene:{...scene,objective:"Boat signalled.",optionalObjectives:[]},newlySolved:[canary]},
  ];
  const send = async body => {
    assert.doesNotMatch(body,/objectiveChanged|unpictured/);
    return reply(JSON.stringify({...answers.shift(),reply:canary,edits:[{append:secret}],handout:null,
      playtest:{issues:[],entertainment:[],challenge:[]}}));
  };
  const server = await startPreviewServer(folder,{playerDir,send,playtest:true});
  t.after(server.close);
  const visit = browser(server.url);
  const route = "/api/thinking";
  const act = ({revision}, command) => visit(route,{id:randomUUID(),revision,...command});
  const start = await act(await visit(route),{action:"start",story:"boat",playerName:canary});
  const first = await act(start,{action:"move",text:canary});
  const restored = await act(first,{action:"undo"});
  const second = await act(restored,{action:"move",text:canary});
  await act(second,{action:"undo"});
  assert.equal(answers.length,0);

  const path = readdirSync(server.playtestDirectory).find(file=>file.endsWith(".jsonl"));
  const raw = readFileSync(join(server.playtestDirectory,path),"utf8");
  assert.ok(!raw.includes(canary));
  assert.ok(!raw.includes(secret));
  assert.doesNotMatch(raw,/Signal the boat|Boat signalled|buoy/);
  const rows = raw.trim().split("\n").map(line=>JSON.parse(line));
  assert.deepEqual(rows.map(row=>[row.phase,row.parent,row.restored,row.state.objectiveChanged]),[
    ["start",null,undefined,null],["move",1,undefined,false],["undo",2,1,false],
    ["move",1,undefined,true],["undo",4,1,true],
  ]);
  assert.deepEqual(rows[1].state,{objectiveChanged:false,optionalObjectives:1,exits:0,inventory:1,
    nearby:2,puzzlesSolved:1,unpictured:{nearby:[2],inventory:[1]}});
  assert.deepEqual(rows[1].images.nearby,["bell.webp",null]);
  assert.deepEqual(rows[3].state,{objectiveChanged:true,optionalObjectives:0,exits:0,inventory:1,
    nearby:1,puzzlesSolved:1,unpictured:{nearby:[],inventory:[1]}});
  for (const row of [rows[2],rows[4]]) {
    assert.deepEqual(row.state,{...rows[0].state,objectiveChanged:row.state.objectiveChanged});
    assert.equal(row.playtest,null);
  }
  assert.deepEqual(rows[1].playtest.issues,[]);
  assert.deepEqual(rows[3].playtest.issues,[]);
});

test("paid preview serves only public assets and retries never repeat a model call", async t => {
  const folder = project({ "module.aak.md": '---\nid: private-draft\ntitle: "Draft"\n---\n' + secret, "cover.webp": cover });
  const calls = [];
  const send = async body => {
    calls.push(JSON.parse(JSON.parse(body).input[2].content).phase);
    return testGM(body);
  };
  const { url, close } = await startPreviewServer(folder, { playerDir, send, assistant: false });
  t.after(close);
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  const visit = browser(url);
  for (const path of ["/", "/index.html?story=private-draft"]) {
    const html = await visit(path);
    assert.match(html, /OpenAI · paid API/);
    assert.doesNotMatch(html, /Take a Lantern|analytics|about\.html|history\.html|canonical|turnzero|__GM/);
    const scripts = [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)];
    assert.ok(scripts.length);
    for (const [, asset] of scripts) {
      const code = await visit(asset);
      assert.doesNotMatch(code, /Take a Lantern|take-a-lantern|adventure\.webp|catalog\.json|private-draft/);
    }
  }
  for (const path of ["/.env", "/.ai-adventure/request.json", "/tests/rehearsal.md", "/module.aak.md",
    "/assets.json", "/assets/%2e%2e/.env", "/%2e%2e%2f.env", "/player/index.html", "/catalog.json"])
    await visit(path, undefined, 404);
  await visit("/api/game", { action: "catalog" }, 404);
  await visit("/api/classic", { action: "catalog" }, 404);
  await visit("/classic.html", undefined, 404);
  const sendGame = data => visit("/api/thinking", data);
  const { stories, revision } = await sendGame();
  assert.deepEqual(stories.map(s => s.id), ["private-draft"]);
  assert.deepEqual(await visit("/covers/" + stories[0].cover), cover);
  const start = { action: "start", id: randomUUID(), revision, story: "private-draft" };
  const opening = await sendGame(start);
  assert.deepEqual(await sendGame(start), opening);
  const move = { action: "move", id: randomUUID(), revision: opening.revision, text: "look" };
  const result = await sendGame(move);
  assert.equal(result.game.history[0].reply, "The river glints.");
  assert.deepEqual(await sendGame(move), result);
  assert.deepEqual(calls, ["start", "move"]);
  assert.equal((await browser(url)("/api/thinking")).game, null);
});

test("web play continues beyond the retry window without replaying old requests", async t => {
  const folder = project({"module.aak.md":'---\nid: boat\ntitle: "Boat"\n---\nStart at the pier.'});
  let calls = 0;
  const server = await startPreviewServer(folder,{playerDir,send:body=>{ calls++; return testGM(body); }});
  t.after(server.close);
  const visit = browser(server.url);
  const route = "/api/thinking";
  const {revision} = await visit(route);
  let view = await visit(route,{action:"start",id:randomUUID(),story:"boat",revision});
  let first, last;
  for (let i=0; i<130; i++) {
    last = {action:"move",id:randomUUID(),revision:view.revision,text:"look"};
    first ??= last;
    view = await visit(route,last);
  }
  assert.equal(view.game.history.length,130);
  assert.deepEqual(await visit(route,first,409),{error:"stale"});
  assert.deepEqual(await visit(route,last),view);
  assert.deepEqual(await visit(route),view);
  assert.equal(calls,131);
});

test("Thinking preview protects the module, notebook and discoveries across sessions, failures and undo", async t => {
  const scene = { location: "Pier", description: "Fog rolls in.", objective: "Find the boat.",
    exits: [], inventory: [], optionalObjectives: [] };
  const module = "Start at a foggy pier. A horn sounds. " + secret;
  const art = { theme: "journal",
    images: [{ kind: "handout", file: "map.webp", caption: "A chart", description: secret }] };
  const folder = project({ "module.aak.md": '---\nid: boat\ntitle: "Cast Off"\n---\n' + module,
    "images/images.json": JSON.stringify(art), "images/map.webp": cover });
  const requests = [];
  const send = async raw => {
    requests.push(JSON.parse(raw));
    if (requests.length === 1) return reply(JSON.stringify({ reply: "A horn sounds.",
      edits: [{ append: secret }], outcome: "playing", scene: {...scene, image:null, visibleObjects:[]},
      handout:null, newlySolved:[] }));
    if (requests.length === 2) throw Error(secret);
    return reply(JSON.stringify({ reply: "A chart!", edits: [{ append: secret }], outcome: "playing",
      scene: null, handout: "map.webp", newlySolved: [] }));
  };
  const { url, close } = await startPreviewServer(folder, { playerDir, send, assistant: true });
  t.after(close);
  const visit = browser(url), other = browser(url);
  const api = "/api/thinking", map = api + "?story=boat&file=map.webp";
  assert.match(await visit("/"), /Your coding assistant · no API key/);
  await visit("/module.aak.md", undefined, 404);
  await visit("/images/map.webp", undefined, 404);
  const menu = await visit(api);
  assert.equal(menu.stories.find(story => story.id === "boat").title, "Cast Off");
  const start = { id: randomUUID(), action: "start", revision: menu.revision, story: "boat" };
  const first = await visit(api, start);
  assert.equal(first.game.opening, "A horn sounds.");
  await visit(map, undefined, 404);
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(requests[0].input[2].content), {phase:"start", notebook:"", scene:null, puzzlesSolved:[], recent:[]});
  assert.equal(JSON.stringify(first).includes(secret),false);
  assert.deepEqual(await visit(api, start), first);
  const move = { id: randomUUID(), action: "move", revision: first.revision, text: "read" };
  assert.deepEqual(await visit(api, move, 409), { error: "failed" });
  assert.deepEqual(await visit(api), first);
  const success = await visit(api, move);
  assert.equal(success.game.history[0].reply, "A chart!");
  assert.deepEqual(await visit(api, move), success);
  assert.equal(requests.length, 3);
  assert.equal(requests[0].service_tier, "default");
  assert.ok(requests[0].input[1].content[0].text.includes(secret));
  assert.deepEqual(await visit(map), cover);
  assert.equal((await other(api)).game, null);
  await other(map, undefined, 404);
  await visit(api, { id: randomUUID(), action: "undo", revision: success.revision });
  await visit(map, undefined, 404);
  assert.deepEqual(readdirSync(join(folder, ".ai-adventure")), ["request.json"]);
  for (const origin of ["", "http://example.invalid"]) {
    const response = await fetch(url + api, { method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify(move) });
    assert.equal(response.status, 403);
  }
  assert.equal(requests.length, 3);
});

test("desktop play uses the private protocol, keeps saves separate and survives restart", async () => {
  const db = join(directory, "desktop saves");
  const template = readFileSync(new URL("../../templates/the-last-ferry/module.aak.md", import.meta.url), "utf8");
  const games = [project({ "module.aak.md": template }),
    project({ "module.aak.md": template.replace("id: the-last-ferry", "id: second-boat") })];
  const origin = "adventure://game";
  const handles = store => games.map(folder => {
    const handle = createLocalGame(folder, { playerDir, send: testGM, assistant: false, store });
    return async (body, path = "/api/thinking", status = 200) => {
      const res = await handle(new Request(origin + path, body && {
        method: "POST", body: JSON.stringify(body), headers: { origin, "content-type": "application/json" },
      }));
      assert.equal(res.status, status, path);
      assert.equal(res.headers.has("set-cookie"), false);
      return path === "/" ? res.text() : res.json();
    };
  });
  const store = await pgliteStore(db);
  try {
    // A durable desktop profile must not inherit the CLI's 100-call lifetime.
    for (let n = 0; n < 100; n++) assert.equal(await store.reserveCall(100), true);
    const [thinking, second] = handles(store);
    const html = await thinking(undefined, "/");
    assert.match(html, /Local game/);
    assert.doesNotMatch(html, /Progress lasts|Local preview|__GM/);
    await thinking(undefined, "/module.aak.md", 404);
    const handle = createLocalGame(games[0], { playerDir, send: testGM });
    for (const req of [new Request("https://game/"), new Request(origin + "/", {headers: {origin: "https://elsewhere.test"}})])
      assert.equal((await handle(req)).status, 403);
    const start = await thinking({ id: randomUUID(), action: "start", revision: (await thinking()).revision, story: "the-last-ferry" });
    assert.equal(start.game.opening, "The last ferry pulls away just as you reach the end of the pier.");
    assert.deepEqual(start.game.history, []);
    const turn = { id: randomUUID(), action: "move", text: "look", revision: start.revision };
    const response = await thinking(turn);
    assert.equal(response.game.history[0].reply, "The river glints.");
    assert.deepEqual(await thinking(turn), response);
    const other = await second();
    assert.equal(other.game, null);
    await second({ id: randomUUID(), action: "start", revision: other.revision, story: "second-boat" });
  } finally {
    await store.close();
  }
  const reopened = await pgliteStore(db);
  try {
    const [thinking, second] = handles(reopened);
    const { game } = await second();
    assert.equal(game.story, "second-boat");
    assert.deepEqual(game.history, []);
    assert.equal((await thinking()).game.history[0].reply, "The river glints.");
  } finally {
    await reopened.close();
  }
});

test("embedded media policy enables audio blobs only for games with audio", async () => {
  const folder = project({"module.aak.md":'---\nid: lights\ntitle: "Lights"\n---\nStart on the pier.'});
  for (const speech of [undefined, {}]) {
    const handle = createLocalGame(folder, { playerDir, send:testGM, speech });
    const response = await handle(new Request("adventure://game/"));
    assert.equal(response.status, 200);
    const policy = response.headers.get("content-security-policy");
    assert.ok(policy.endsWith("form-action 'self'" + (speech ? "; media-src 'self' blob:" : "")), policy);
  }
});
