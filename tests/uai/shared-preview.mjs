import assert from "node:assert/strict";
import { execFile,spawn } from "node:child_process";
import { once } from "node:events";
import { copyFileSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { testGM } from "../electron/test-gm.mjs";
import { readThinkingFolder } from "../../adventure/read-folder.mjs";
import { configuredGame } from "../../session/configured.mjs";
import { hasCatalog } from "../../scripts/dev/catalog.mjs";
import { openDragon } from "./dragon-preview.mjs";
import { startPreviewServer } from "../../cli/shared-preview.mjs";
import { assistantBridge } from "../../cli/assistant.mjs";

const cli = process.env.AAK_TEST_CLI ?? fileURLToPath(new URL("../../cli/main.mjs",import.meta.url));
const transport = new URL("./offline-transport.mjs",import.meta.url).href;
const line = text => ({kind:"line",text});
function draft() {
  const dir = mkdtempSync(join(tmpdir(),"aa shared "));
  copyFileSync(new URL("../../templates/the-last-ferry/module.aak.md",import.meta.url),join(dir,"module.aak.md"));
  return dir;
}

async function launch(t,dir,...args) {
  const child = spawn(process.execPath,["--import",transport,cli,"serve","--uai",...args],
    {cwd:dir,windowsHide:true,env:{...process.env,ELEVENLABS_API_KEY:"offline-test-only"},stdio:["ignore","pipe","pipe"]});
  t.after(async()=>{
    if (child.exitCode===null && child.signalCode===null) {
      const closed = once(child,"exit");
      child.kill();
      await closed;
    }
    rmSync(dir,{recursive:true,force:true,maxRetries:3});
  });
  let error = "";
  child.stderr.on("data",chunk=>error+=chunk);
  const output = createInterface({input:child.stdout});
  for await (const text of output) if (text.startsWith("http://127.0.0.1:")) return text.split(" ")[0];
  throw Error("No preview URL. "+error.slice(0,400));
}

async function gmCommand(dir,args,answer) {
  const command = promisify(execFile)(process.execPath,[cli,"gm",...args],{cwd:dir,windowsHide:true,timeout:15000});
  command.child.stdin.end(answer && JSON.stringify(answer));
  return JSON.parse((await command).stdout);
}

function browser(origin) {
  let cookie = "", revision = 0;
  const endpoint = origin+"/api/game";
  async function accept(response,ok=true) {
    const token = response.headers.get("set-cookie");
    if (token) cookie = token.split(";")[0];
    const body = await response.text();
    assert.doesNotMatch(body,/private-note|hidden-count|private-secret|offline-test-only|\.ai-adventure|prompt_cache_key|\.mp3|\.webm|\.webp/);
    assert.equal(response.ok,ok,body.slice(0,110));
    const frame = JSON.parse(body);
    if (response.ok) revision = frame.revision;
    return frame;
  }
  return {
    async get() {return accept(await fetch(endpoint,{headers:{cookie}}));},
    async act(action,fields={},ok=true) {
      return accept(await fetch(endpoint,{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
        body:JSON.stringify({action,requestId:crypto.randomUUID(),revision,...fields})}),ok);
    },
    async media(media,headers={},method="GET") {
      assert.match(media.ref,/^\/api\/media\//);
      return fetch(origin+media.ref,{method,headers:{cookie,...headers}});
    },
  };
}

test("aak serve --uai retains the private assistant loop, tools, repair, receipts and opt-in notes", {timeout:90000},async t=>{
  const dir = draft();
  const origin = await launch(t,dir,"--playtest","--voice");
  const visit = browser(origin);
  const gm = (args,answer) => gmCommand(dir,args,answer);
  const next = () => gm(["next","--wait"]);
  const reply = answer => gm(["reply"],answer);
  const menu = await visit.get();
  assert.match(menu.label,/assistant/);
  assert.match(menu.disclosure,/private notebook/);
  assert.match(menu.disclosure,/ElevenLabs/);
  assert.equal(menu.revision,0);
  assert.deepEqual(await gm(["next"]),null);
  const pending = visit.act("start");
  const first = await next();
  const notes = {issues:[],entertainment:["private-note"],challenge:[]};
  const scene = {location:"Pier",description:"Fog.",inventory:[],exits:[],objective:"Board.",optionalObjectives:[]};
  const base = {reply:"A bell.",scene,outcome:"playing",edits:[],playtest:notes};
  await reply({id:first.id,json:base});
  assert.equal((await pending).view.turn,0);
  const cmd = {input:line("ring"),revision:1,requestId:"same-turn"};
  const move = visit.act("submit",cmd);
  const a = await next();
  const tool = {id:a.id,tool:"preview_edits",args:{edits:[{write:"hidden-count"}]}};
  await reply(tool);
  const b = await next();
  await assert.rejects(reply(tool),/no longer pending/);
  assert.equal(JSON.parse(b.input.at(-1).output).notebook,"hidden-count");
  await reply({id:b.id,json:{...base,scene:null,edits:[{find:"absent",replace:"bad"}]}});
  const c = await next();
  assert.deepEqual(c.tools,[]);
  assert.ok(JSON.parse(c.input.at(-1).content).correction);
  assert.doesNotMatch(JSON.stringify(c.input),/private-note/);
  await reply({id:c.id,json:{...base,scene:null,reply:"Ding!"}});
  const accepted = await move;
  assert.equal(accepted.result.parts[0].text,"Ding!");
  assert.deepEqual(await visit.act("submit",cmd),accepted);
  assert.equal((await visit.get()).view.turn,1);
  await visit.act("save",{name:"pier"});
  assert.equal((await visit.act("undo")).view.turn,0);
  assert.equal((await visit.act("redo")).view.turn,1);
  assert.equal((await visit.act("load",{name:"pier"})).view.turn,1);
  assert.equal((await browser(origin).get()).revision,0);
  assert.deepEqual(await gm(["next"]),null);
  const folder = join(dir,".ai-adventure","playtests");
  const logs = readdirSync(folder).filter(name=>name.endsWith(".jsonl"))
    .flatMap(name=>readFileSync(join(folder,name),"utf8").trim().split("\n").map(JSON.parse));
  assert.equal(logs.filter(row=>row.phase==="start").length,1);
  assert.equal(logs.filter(row=>row.phase==="move").length,1);
  assert.equal(logs.filter(row=>row.phase==="undo").length,1);
  assert.deepEqual(logs.find(row=>row.phase==="move").playtest,notes);
  assert.doesNotMatch(JSON.stringify(logs),/hidden-count|Ding!|A bell\./);
});

test("paid preview counts tool and correction calls across restarts, never sends a 101st request", {timeout:90000},async t=>{
  const dir = draft();
  writeFileSync(join(dir,".env"),"OPENAI_API_KEY=offline-test-only\n");
  const visit = browser(await launch(t,dir,"--openai"));
  const menu = await visit.get();
  assert.match(menu.label,/paid/);
  assert.match(menu.disclosure,/restarting/);
  const calls = () => readFileSync(join(dir,"calls.log"),"utf8").length;
  const first = await visit.act("start");
  assert.equal(calls(),3);
  assert.equal(first.view.turn,0);
  for(let i=0;i<97;i++) await visit.act("restart");
  assert.equal(calls(),100);
  const prior = await visit.get();
  await visit.act("restart",{},false);
  assert.deepEqual(await visit.get(),prior);
  assert.equal(calls(),100);
  assert.ok(!readdirSync(dir).includes(".ai-adventure"));
});

test("closing a pending assistant preview invalidates its private request",async t=>{
  const dir = draft(), bridge = assistantBridge(dir);
  t.after(()=>{bridge.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
  const preview = await startPreviewServer(dir,{send:bridge.send});
  t.after(preview.close);
  const visit = browser(preview.url);
  await visit.get();
  const pending = visit.act("start").catch(()=>undefined);
  const hasRequest = () => readdirSync(join(dir,".ai-adventure")).some(name=>name.startsWith("gm-"));
  const waitFor = async check => {
    for(let i=0;i<200 && !check();i++)await new Promise(resolve=>setTimeout(resolve,25));
    assert.ok(check());
  };
  await waitFor(hasRequest);
  await preview.close();
  await pending;
  await waitFor(()=>!hasRequest());
});

test("Dragon video seeks and audio survive cold workers, with isolation after undo",{skip:!hasCatalog()},async t=>{
  const preview = await openDragon();
  t.after(preview.close);
  const visit = browser(preview.url), other = browser(preview.url);
  await visit.get();
  await other.get();
  const first = await visit.act("start");
  const {illustration,ambience,exitMarkers,visibleObjects} = first.view;
  assert.equal(illustration.loopStart,0);
  assert.ok(illustration.key);
  assert.deepEqual(visibleObjects[0].transfer,{label:"Take",command:'Pick up "Sword"'});
  assert.equal(visibleObjects[0].command,"Examine Sword");
  assert.equal(visibleObjects[0].useOn,undefined);
  assert.doesNotMatch(JSON.stringify(first),/\.(webp|webm|mp3)/);
  assert.equal(exitMarkers[0].exitIndex,0);
  const range = await visit.media(illustration,{Range:"bytes=3-9"});
  assert.equal(range.status,206);
  assert.equal((await range.arrayBuffer()).byteLength,7);
  const headers = {"If-None-Match":range.headers.get("etag")};
  assert.equal((await visit.media(illustration,headers)).status,304);
  assert.equal((await other.media(illustration,headers)).status,404);
  assert.equal((await visit.media(illustration,{Range:"bytes=999999999-"})).status,416);
  assert.equal((await visit.media(visibleObjects[0].illustration)).headers.get("content-type"),"image/webp");
  const part = first.result.parts[0];
  for(const media of [part.narration,part.soundEffect,ambience]) {
    const clip=await visit.media(media);
    assert.equal(clip.headers.get("content-type"),"audio/mpeg");
    assert.ok((await clip.arrayBuffer()).byteLength>100);
  }
  const second = await visit.act("submit",{input:line(first.view.exits[0].command)});
  assert.equal(second.view.illustration.loopStart,8);
  assert.notEqual(second.view.illustration.key,illustration.key);
  assert.equal(second.view.visibleObjects[0].illustration.key,visibleObjects[0].illustration.key);
  const prior = second.transcript[0].parts[0].narration;
  assert.equal((await visit.media(prior)).status,200);
  assert.equal((await other.media(prior)).status,404);
  assert.equal(second.view.ambience.key,ambience.key);
  assert.equal((await visit.media(illustration,headers)).status,404);
  assert.equal((await visit.act("undo")).view.turn,0);
  assert.equal((await visit.media(second.view.illustration)).status,404);
});

test("a listener records private playback once against the committed opening",async t=>{
  const dir = draft();
  const speech = {async speak(scope,parts,mark) {
    mark("live");
    return new Response("audio",{headers:{"Content-Type":"audio/mpeg"}});
  }};
  const preview = await startPreviewServer(dir,{send:testGM,speech,playtest:true});
  t.after(async()=>{await preview.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
  const visit = browser(preview.url);
  await visit.get();
  const frame = await visit.act("start");
  assert.equal(await (await visit.media(frame.result.parts[0].narration)).text(),"audio");
  const folder = preview.playtestDirectory;
  const files = readdirSync(folder).filter(name=>name.endsWith(".jsonl"));
  assert.equal(files.length,1);
  const rows = readFileSync(join(folder,files[0]),"utf8").trim().split("\n").map(JSON.parse);
  assert.deepEqual(rows.map(row=>[row.phase,row.parent]),[["start",null],["listen",1]]);
  assert.equal(rows[1].voices.source,"live");
  assert.doesNotMatch(JSON.stringify(rows),/the last ferry pulls away/i);
});

test("speech cancels before synthesis and damaged tracks never replace the live position",async t=>{
  let calls = 0;
  const story = readThinkingFolder("templates/the-last-ferry");
  const {createSession} = configuredGame(story,{provider:{send:testGM},
    speech:{async speak(){calls++;throw Error("Unexpected speech request.");}}});
  const session = createSession();
  t.after(session.close);
  const first = await session.start();
  const abort = new AbortController();
  const request = session.openMedia(first.parts[0].narration.ref,abort.signal);
  abort.abort();
  await assert.rejects(request,{name:"AbortError"});
  assert.equal(calls,0);
  for (let i=1;i<=5;i++) {
    await session.submit(line("look"));
    const saved = session.snapshot();
    assert.equal(saved.state.game.performance.frames.length,Math.min(i+1,3));
    session.restore(saved);
    assert.equal(session.getPlayerView().turn,i);
  }
  const before = session.snapshot();
  for (const damage of [
    game=>game.performance.frames.pop(),
    game=>game.performance.frames[1].roles.push(null),
    game=>game.performance.frames[2].reply.push({offset:-1}),
    game=>game.performance.slots=9,
    game=>game.soundtrack=game.performance,
  ]) {
    const broken = structuredClone(before);
    damage(broken.state.game);
    assert.throws(()=>session.restore(broken),/Incompatible/);
    assert.deepEqual(session.snapshot(),before);
  }
  assert.equal(calls,0);
});

test("one assistant request survives repeated polls and a competing start near its 15-minute deadline",
  {timeout:30000},async t=>{
    const dir=draft(), bridge=assistantBridge(dir);
    const preview=await startPreviewServer(dir,{send:bridge.send});
    t.after(async()=>{
      bridge.close();
      await preview.close();
      rmSync(dir,{recursive:true,force:true,maxRetries:3});
    });
    const visit=browser(preview.url);
    await visit.get();
    const start=Date.now();
    let elapsed=0;
    // Advance the server's lease clock. The real assistant processes poll the
    // same pending request. No wall-clock delay or shortened provider timer.
    t.mock.method(Date,"now",()=>start+elapsed);
    const opening=visit.act("start");
    const poll=()=>gmCommand(dir,["next","--wait"]);
    const {id,input}=await poll();
    for (elapsed of [60_000,120_000,899_000]) assert.equal((await poll()).id,id);
    const blocked=await visit.act("start",{},false);
    assert.match(blocked.error,/busy/i);
    const row=await (await testGM(JSON.stringify({input}))).json();
    await gmCommand(dir,["reply"],{id,json:JSON.parse(row.output[0].content[0].text)});
    assert.equal((await opening).revision,1);
    assert.equal(await gmCommand(dir,["next"]),null);
  });

test("voice quotas reach the shared player without exposing the provider or repeating a request",async t=>{
  const dir = draft();
  let calls = 0;
  const speech = {async speak() {
    calls++;
    throw Object.assign(Error("private-secret"),{status:429});
  }};
  const preview = await startPreviewServer(dir,{send:testGM,speech});
  t.after(async()=>{await preview.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
  const visit = browser(preview.url);
  await visit.get();
  const opening = await visit.act("start");
  const refused = await visit.media(opening.result.parts[0].narration);
  assert.equal(refused.status,429);
  assert.doesNotMatch(await refused.text(),/private-secret/);
  assert.equal((await visit.get()).revision,opening.revision);
  assert.equal(calls,1);
});

test("a later quota failure is scoped to one narration attempt without synthesizing again",{timeout:15000},async t=>{
  const dir = draft();
  let calls=0;
  const interrupted = Promise.withResolvers();
  const speech = {async speak() {
    calls++;
    return new Response(new ReadableStream({
      start(out) {
        out.enqueue(new Uint8Array([1,2,3]));
        interrupted.promise.then(()=>out.error(Object.assign(Error("private-secret"),{status:429})));
      },
    }),{headers:{"Content-Type":"audio/mpeg"}});
  }};
  const preview = await startPreviewServer(dir,{send:testGM,speech});
  t.after(async()=>{interrupted.resolve();await preview.close();rmSync(dir,{recursive:true,force:true,maxRetries:3});});
  const visit = browser(preview.url);
  await visit.get();
  const opening = await visit.act("start");
  const voice = opening.result.parts[0].narration;
  const stream = await visit.media(voice);
  const id = stream.headers.get("X-UAI-Media-Attempt");
  assert.ok(id);
  const reader = stream.body.getReader();
  assert.deepEqual((await reader.read()).value,new Uint8Array([1,2,3]));
  interrupted.resolve();
  await assert.rejects(reader.read());
  const check = attempt=>visit.media(voice,{"X-UAI-Media-Attempt":attempt},"HEAD");
  assert.equal((await check(id)).status,429);
  assert.equal((await check("wrong")).status,404);
  assert.equal(calls,1);
});
