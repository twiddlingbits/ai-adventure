import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { thinkingServer } from "../../backend/thinking/http.mjs";
import { localGames } from "../../backend/thinking/session-store.mjs";
import { pairedStories } from "../../backend/thinking/story-modules.mjs";
import { gameMaster } from "../../backend/thinking/game-master.mjs";
import { pairedCases } from "../shared/cases/paired-stories.mjs";
import { metered } from "../../backend/shared/meter.mjs";

function folder(t) {
  const dir=mkdtempSync(join(tmpdir(),"adventure-web-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const stories = pairedStories();
const request = (s,action,fields={}) => ({revision:s.revision,id:randomUUID(),action,...fields});
const fake = fn => ({name:"terra",respond: (story,audit) => frame=>fn(frame,audit,story)});
const events = dir => readdirSync(dir).filter(n=>n.endsWith(".jsonl"))
  .flatMap(n=>readFileSync(join(dir,n),"utf8").trim().split("\n").map(l=>JSON.parse(l)));

test("browser sessions commit one paid move, recover across restart and do not resurrect undone actions",async t=>{
  const dir=folder(t);
  let release, calls=0;
  const responder=fake(async ({text},a)=>{
    calls++; a.receipts.push({micros:900});
    await new Promise(resolve=>{release=resolve;});
    return {reply:"Heard "+text,memory:"Private change",outcome:"won"};
  });
  let games=localGames(dir,stories,responder);
  const {token,data}=games.open();
  const start=request(data,"start",{story:"bees"});
  const ready=await games.act(token,start);
  assert.equal(await games.act(games.open().token,request(ready,"move",{text:"test"})).then(v=>v.error),"stale");
  assert.equal((await games.act("bogus",start)).error,"expired");
  const action=request(ready,"move",{text:"Tell them"});
  const waiting=games.act(token,action);
  assert.deepEqual(await games.act(token,action),{error:"busy"});
  assert.deepEqual(await games.act(token,request(ready,"start",{story:"hollow"})),{error:"busy"});
  release();
  const win=await waiting;
  assert.equal(win.game.outcome,"won");
  assert.doesNotMatch(JSON.stringify(win),/Private change|micros|Private directions/);
  games.close();
  games=localGames(dir,stories,responder);
  assert.deepEqual(games.open(token).data,win);
  assert.deepEqual(await games.act(token,action),win);
  assert.equal((await games.act(token,{...action,text:"Other"})).error,"invalid");
  const undo=request(win,"undo");
  const restored=await games.act(token,undo);
  assert.deepEqual(restored.game,ready.game);
  assert.deepEqual(await games.act(token,action),restored);
  assert.deepEqual(await games.act(token,undo),restored);
  assert.equal((await games.act(token,request(ready,"move",{text:"Stale"}))).error,"stale");
  const other=await games.act(token,request(restored,"start",{story:"hollow"}));
  assert.equal(other.game.story,"hollow");
  assert.deepEqual(await games.act(token,start),other);
  assert.equal(calls,1);
  games.close();
  const changed=localGames(dir,stories.map(s=>({...s,hash:"new"})),responder);
  assert.equal(changed.open(token).data.game,null);
  assert.equal((await changed.act(token,request(other,"move",{text:"Resume"}))).error,"expired");
  changed.close();
  const log=events(dir);
  assert.equal(log.length,4);
  assert.equal(log.find(e=>e.action==="move").memory,"Private change");
  assert.equal(log.find(e=>e.action==="undo").memory,"");
  assert.ok(!JSON.stringify(log).includes(token));
});

test("failed turns and their repairs are private, retryable and do not invent history",async t=>{
  const dir=folder(t);
  const games=localGames(dir,stories,fake((frame,a)=>{
    a.proposals.push({reply:"Draft",edits:[{append:"Private"}]});
    if(!pass) throw Error("internal message");
    return {reply:"Done",memory:"Note",outcome:"playing"};
  }));
  let pass=false;
  const {token,data}=games.open();
  const start=await games.act(token,request(data,"start",{story:"bees"}));
  const order=request(start,"move",{text:"Explore"});
  assert.deepEqual(await games.act(token,order),{error:"failed"});
  assert.deepEqual(games.open(token).data,start);
  pass=true;
  assert.equal((await games.act(token,order)).game.history.length,1);
  games.close();
  const audit=events(dir);
  assert.deepEqual(audit.map(e=>e.accepted),[true,false,true]);
  assert.equal(audit[1].proposals[0].reply,"Draft");
  assert.doesNotMatch(JSON.stringify(audit),/internal message/);
});

test("an uncertain charge pauses that game, including after reopening and undo",async t=>{
  const dir=folder(t);
  let calls=0;
  const provider=fake((frame,a)=>{
    calls++;
    if (calls===1) return {reply:"OK",memory:"Moved.",outcome:"playing"};
    a.receipts.push({reserved:true,micros:3000});
    throw Error("Unverified receipt");
  });
  let games=localGames(dir,stories,provider);
  const {token,data}=games.open();
  const first=await games.act(token,request(data,"start",{story:"bees"}));
  const second=await games.act(token,request(first,"move",{text:"take key"}));
  const bad=request(second,"move",{text:"look"});
  assert.equal((await games.act(token,bad)).error,"unverified");
  games.close();
  games=localGames(dir,stories,provider);
  assert.equal((await games.act(token,bad)).error,"unverified");
  const back=await games.act(token,request(second,"undo"));
  assert.equal(back.game.paused,true);
  assert.equal((await games.act(token,request(back,"move",{text:"try again"}))).error,"unverified");
  assert.equal(calls,2);
  const restart=await games.act(token,request(back,"start",{story:"hollow"}));
  assert.equal(restart.game.paused,false);
  games.close();
});

test("web manifest, cookie and same-origin boundary protect the notebook",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"thinking-http-"));
  const server=thinkingServer(dir,fake(()=>({memory:"SUPERSECRET",reply:"By the stove.",outcome:"playing"})));
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(async()=>{await new Promise(resolve=>server.close(resolve)); rmSync(dir,{recursive:true,force:true});});
  const origin="http://127.0.0.1:"+server.address().port, path=origin+"/api/thinking";
  const initial=await fetch(path);
  const cookie=initial.headers.get("set-cookie");
  assert.match(cookie,/HttpOnly; SameSite=Strict/);
  const data=await initial.json();
  assert.deepEqual(data.stories.map(s=>s.id),["hollow","bees"]);
  assert.equal(data.game,null);
  const post=(p,site=origin)=>fetch(path,{method:"POST",body:JSON.stringify(p),
    headers:{cookie:cookie.split(";")[0],origin:site,"content-type":"application/json"}}).then(r=>r.json());
  const start=request(data,"start",{story:"hollow"});
  assert.equal((await post(start,"https://example.net")).error,"invalid");
  assert.equal((await post({...start,story:"bell"})).error,"invalid");
  const first=await post(start);
  assert.equal(first.game.opening,stories[0].opening);
  assert.equal((await post(request(first,"move",{text:"a".repeat(1001)}))).error,"invalid");
  const after=await post(request(first,"move",{text:"look"}));
  assert.equal(after.game.history[0].reply,"By the stove.");
  assert.doesNotMatch(JSON.stringify(after),/SUPERSECRET|edits|Private directions/);
  assert.equal((await (await fetch(path)).json()).game,null);
  for(const file of ["/","/shared/style.css","/style.css","/main.mjs","/shared/lantern.svg","/bees.svg"])
    assert.equal((await fetch(origin+file)).status,200);
  for(const file of ["/backend/.env","/session-store.mjs","/backend/thinking/game-master.md","/game-master.md","/shared/../backend/thinking/game-master.md","/api/game","/play.sqlite","/adventures/thinking/test/telling-the-bees.md"])
    assert.equal((await fetch(origin+file)).status,404);
});

test("all paired moves use the same prose and ordered edits with the theatre example last",async()=>{
  const expected=readFileSync("backend/thinking/game-master.md","utf8").replaceAll("\r\n","\n").trim();
  for(const {story,moves} of Object.values(pairedCases)){
    const module=stories.find(s=>s.id===story).module;
    const respond=gameMaster(module,"fake",json=>{
        const {tools,input}=JSON.parse(json);
        const instructions=input[0].content;
        assert.equal(tools,undefined);
        assert.ok(instructions.includes("each container"));
        assert.ok(instructions.indexOf("## Example notebook") > instructions.indexOf("## Return one response"));
        assert.ok(instructions.includes("Violin case"));
        assert.equal(instructions,expected);
        const f=JSON.parse(input[2].content);
        assert.deepEqual(JSON.parse(input[1].content[0].text),{module});
        assert.ok(moves.includes(f.command));
        const text=JSON.stringify({reply:"Agreed.",edits:[{append:"Agreed."}],outcome:"playing"});
        return Response.json({status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}]});
      });
      for(const text of moves)assert.equal((await respond({memory:"",text,recent:[]})).memory,"Agreed.");
  }
  assert.throws(()=>metered({trial:"unknown"}),/Unknown trial/);
});
