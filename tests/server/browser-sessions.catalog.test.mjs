import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { browserModels } from "../../scripts/dev/browser-model.mjs";
import { thinkingServer } from "../../scripts/dev/dev-server.mjs";
import { localGames } from "../../scripts/dev/session-store.mjs";
import { catalogFolders, localFolders } from "../../scripts/dev/catalog.mjs";
import { parseModule } from "../../adventure/read-folder.mjs";
import { pairedStories } from "../../scripts/dev/stories.mjs";
import { gameMaster } from "../../game-master/game-master.mjs";
import { pairedCases } from "../fixtures/paired-stories.mjs";
import { metered } from "../../game-server/providers/meter.mjs";

function folder(t) {
  const dir=mkdtempSync(join(tmpdir(),"adventure-web-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return dir;
}
const stories = pairedStories();
const request = (s,action,fields={}) => ({revision:s.revision,id:randomUUID(),action,...fields});
const scene = {location:"Landing",description:"A ferry approaches.",exits:[],inventory:[],objective:"Cross the river",optionalObjectives:[]};
const opening = {reply:"The ferry is here.",outcome:"playing",scene};
const fake = (move, start = story => ({...opening,memory:"Private opening note",...(story.art && {
  scene:{...scene,image:null,visibleObjects:[]},handout:null,newlySolved:[],
})})) => ({
  name:"terra-low",models:[{id:"terra-low",label:"Terra Low"}],
  respond: (story,audit) => frame=>frame.phase === "start" ? start(story,audit,frame) : move(frame,audit,story),
});
const events = dir => readdirSync(dir).filter(n=>n.endsWith(".jsonl"))
  .flatMap(n=>readFileSync(join(dir,n),"utf8").trim().split("\n").map(l=>JSON.parse(l)));

test("a chosen name belongs to one journey and stays outside the shared prompt", async t => {
  let games;
  const provider = browserModels("astra", model => ({
    model, close() {},
    transport: record => async json => {
      const body = JSON.parse(json);
      calls.push(body);
      record({reserved:false, model, micros:100});
      const frame = JSON.parse(body.input[2].content);
      const text = JSON.stringify(frame.phase === "start" ? {...opening,edits:[{write:"Private start"}]} :
        {edits:[{write:"Door opened"}], reply:"Open.", outcome:"playing", scene:null});
      return Response.json({status:"completed",output:[
        {type:"message",role:"assistant",content:[{type:"output_text",text}]},
      ]});
    },
  }));
  t.after(() => { games?.close(); provider.close(); });
  const dir = folder(t), calls = [];
  games = localGames(dir,stories,provider);
  const {token,data} = games.open();
  const start = request(data,"start",{story:"bees",playerName:"  Indigo Finch  "});
  for (const playerName of [false,null,["Pat"],"x".repeat(33),"one\ntwo","\ud800"]) {
    assert.deepEqual(await games.act(token,{...start,playerName}),{error:"invalid"});
  }
  const initial = await games.act(token,start);
  assert.deepEqual(await games.act(token,start),initial);
  assert.deepEqual(await games.act(token,{...start,playerName:"Other"}),{error:"invalid"});
  const move = request(initial,"move",{text:"Open the door"});
  assert.deepEqual(await games.act(token,{...move,playerName:"Other"}),{error:"invalid"});
  const first = await games.act(token,move);
  games.close();
  games = localGames(dir,stories,provider);
  const back = await games.act(token,request(first,"undo"));
  const next = await games.act(token,request(back,"move",{text:"Open the door"}));
  const other = games.open();
  const anonymous = await games.act(other.token,request(other.data,"start",{story:"bees"}));
  await games.act(other.token,request(anonymous,"move",{text:"Open the door"}));
  const fresh = await games.act(token,request(next,"start",{story:"bees",playerName:"Ash"}));
  await games.act(token,request(fresh,"move",{text:"Open the door"}));
  const frames = calls.map(c => JSON.parse(c.input[2].content));
  assert.deepEqual(frames.map(f => f.playerName),
    ["Indigo Finch","Indigo Finch","Indigo Finch",undefined,undefined,"Ash","Ash"]);
  assert.deepEqual(frames.map(f => f.phase),["start","move","move","start","move","start","move"]);
  for (const frame of frames) {
    if (frame.phase === "start") {
      assert.equal("command" in frame,false);
      assert.equal(frame.notebook,"");
      assert.equal(frame.scene,null);
    } else {
      assert.equal(frame.notebook,"Private start");
      assert.equal(frame.opening,opening.reply);
      assert.deepEqual(frame.scene,scene);
    }
    assert.deepEqual(frame.recent,[]);
  }
  assert.doesNotMatch(JSON.stringify(initial),/Private start/);
  for (const call of calls) {
    assert.equal(call.prompt_cache_key,calls[0].prompt_cache_key);
    assert.doesNotMatch(JSON.stringify(call.input.slice(0,2)),/Indigo Finch/);
  }
  assert.doesNotMatch(JSON.stringify(events(dir)),/Indigo Finch/);
});

test("a player can switch models without changing games, retries or the shared budget", async t => {
  let games;
  t.after(()=>games?.close());
  const dir = folder(t), opened = [], closed = [], calls = [], tiers = [];
  function open(model, trial) {
    opened.push([model,trial]);
    return {
      model, close:()=>closed.push(model),
      transport:record=>async json=>{
        const body = JSON.parse(json);
        const turn = JSON.parse(body.input[2].content);
        tiers.push(body.service_tier);
        calls.push([body.model,body.reasoning.effort,turn.notebook,turn.recent.length]);
        record({reserved:false,model,micros:100});
        // Force one repair on the first Terra High move.
        const edits = calls.length === 3 ? [{find:"missing",replace:"test"}] : [{write:turn.command}];
        const text = JSON.stringify(turn.phase === "start" ? {...opening,edits:[]} :
          {edits, reply:"Done", outcome:"playing",scene:{...turn.scene,location:turn.command}});
        return Response.json({status:"completed",output:[
          {type:"message",role:"assistant",content:[{type:"output_text",text}]},
        ]});
      },
    };
  }
  assert.throws(()=>browserModels("custom",open), /Unknown/);
  const provider = browserModels(undefined,open);
  games = localGames(dir,stories,provider);
  const {token,data} = games.open();
  assert.equal(data.model,"astra");
  assert.deepEqual(data.models,[
    {id:"astra",label:"Astra"}, {id:"terra-high",label:"Terra High"}, {id:"terra-low",label:"Terra Low"},
  ]);
  const begin = request(data,"start",{story:"bees",model:"terra-low",fast:false});
  for (const extra of [{model:"custom"},{fast:1},{text:"skip the opening"},{scene}])
    assert.deepEqual(await games.act(token,{...begin,...extra}),{error:"invalid"});
  assert.equal(calls.length,0);
  const start = await games.act(token,begin);
  assert.deepEqual(await games.act(token,begin),start);
  assert.deepEqual(await games.act(token,{...begin,fast:true}),{error:"invalid"});
  assert.deepEqual(await games.act(token,{...begin,model:"astra"}),{error:"invalid"});
  const {model,...withoutModel} = begin;
  assert.deepEqual(await games.act(token,{...withoutModel,playerName:model}),{error:"invalid"});
  for (const model of [null,1,["astra"],"constructor","gpt-6.3-astra","terra","max"]) {
    assert.deepEqual(await games.act(token,request(start,"move",{text:"a",model})),{error:"invalid"});
  }
  assert.deepEqual(await games.act(token,request(start,"move",{text:"a",effort:"high"})),{error:"invalid"});
  for (const fast of ["true",0,[],null]) {
    assert.deepEqual(await games.act(token,request(start,"move",{text:"a",fast})),{error:"invalid"});
  }
  assert.equal(calls.length,1);
  const first = await games.act(token,request(start,"move",{text:"a"}));
  const high = request(first,"move",{text:"b",model:"terra-high",fast:false});
  const second = await games.act(token,high);
  assert.equal(second.game.history.length,2);
  assert.equal(second.game.scene.location,"b");
  assert.deepEqual(await games.act(token,high),second);
  assert.deepEqual(await games.act(token,{...high,model:"terra-low"}),{error:"invalid"});
  assert.deepEqual(await games.act(token,{...high,fast:true}),{error:"invalid"});
  const third = await games.act(token,request(second,"move",{text:"c",model:"terra-low",fast:true}));
  const back = await games.act(token,request(third,"undo"));
  assert.deepEqual(back.game,second.game);
  await games.act(token,request(back,"move",{text:"d",model:"astra"}));
  assert.deepEqual(calls,[
    ["gpt-6.1-terra","low","",0],
    ["gpt-6.3-astra","low","",0],
    ["gpt-6.1-terra","high","a",1],
    ["gpt-6.1-terra","high","a",1],
    ["gpt-6.1-terra","low","b",2],
    ["gpt-6.3-astra","low","b",2],
  ]);
  assert.equal(games.open().data.model,"astra");
  assert.deepEqual(tiers,["default","fast","default","default","fast","fast"]);
  const [firstEvent] = events(dir);
  assert.equal(firstEvent.model,"terra-low");
  assert.equal(firstEvent.fast,false);
  assert.equal(firstEvent.turn,0);
  assert.equal(firstEvent.reply,opening.reply);
  assert.equal(firstEvent.receipts.length,1);
  assert.deepEqual(events(dir).filter(e=>e.action==="move").map(e=>e.fast),[true,false,true,true]);
  assert.deepEqual(events(dir).filter(e=>e.action==="move").map(e=>e.model),
    ["astra","terra-high","terra-low","astra"]);
  provider.close();
  assert.deepEqual(opened,[["gpt-6.3-astra","04C-play"],["gpt-6.1-terra","04C-play"]]);
  assert.deepEqual(closed,opened.map(([id])=>id));
});

test("a declined correction reservation after one settled call reports the budget and leaves the turn intact",async t=>{
  let games;
  t.after(()=>games?.close());
  const dir=folder(t);
  games=localGames(dir,stories,fake((frame,audit)=>{
    audit.receipts.push({reserved:false, tier:"fast", micros:3000});
    throw Object.assign(new Error("Reservation declined"), {category:"gateway"});
  }));
  const {token,data}=games.open();
  const start=await games.act(token,request(data,"start",{story:"bees"}));
  const move=request(start,"move",{text:"Try the gate",fast:true});
  assert.deepEqual(await games.act(token,move),{error:"budget"});
  assert.deepEqual(games.open(token).data,start);
});

test("browser sessions commit one paid move, recover across restart and do not resurrect undone actions",async t=>{
  const dir=folder(t);
  let release, calls=0;
  const responder=fake(async ({text,scene},a)=>{
    calls++; a.receipts.push({micros:900});
    await new Promise(resolve=>{release=resolve;});
    return {reply:"Heard "+text,memory:"Private change",outcome:"won",scene:{...scene,objective:"The swarm is home"}};
  });
  let games=localGames(dir,stories,responder);
  const {token,data}=games.open();
  const start=request(data,"start",{story:"bees"});
  const ready=await games.act(token,start);
  assert.deepEqual(ready.game.scene,scene);
  assert.deepEqual(ready.game.history,[]);
  assert.equal(ready.game.canUndo,false);
  assert.equal(ready.game.opening,opening.reply);
  assert.deepEqual(await games.act(token,request(ready,"undo")),{error:"invalid"});
  assert.doesNotMatch(JSON.stringify(ready),/badger|shakier|smoke test/);
  assert.equal(await games.act(games.open().token,request(ready,"move",{text:"test"})).then(v=>v.error),"stale");
  assert.equal((await games.act("bogus",start)).error,"expired");
  const action=request(ready,"move",{text:"Tell them"});
  const waiting=games.act(token,action);
  const pendingSince = Date.now();
  t.mock.method(Date,"now",()=>pendingSince+156_000);
  assert.deepEqual(await games.act(token,action),{error:"busy"});
  assert.deepEqual(await games.act(token,request(ready,"start",{story:"the-hollow-that-answers"})),{error:"busy"});
  release();
  const win=await waiting;
  assert.equal(win.game.outcome,"won");
  assert.equal(win.game.scene.objective,"The swarm is home");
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
  const other=await games.act(token,request(restored,"start",{story:"the-hollow-that-answers"}));
  assert.equal(other.game.story,"the-hollow-that-answers");
  assert.deepEqual(await games.act(token,start),other);
  assert.equal(calls,1);
  games.close();
  const changed=localGames(dir,stories.map(s=>({...s,hash:"new"})),responder);
  assert.equal(changed.open(token).data.game,null);
  assert.equal((await changed.act(token,request(other,"move",{text:"Resume"}))).error,"expired");
  changed.close();
  const log=events(dir);
  assert.equal(log.length,4);
  assert.deepEqual(log.find(e=>e.action==="move").scene,win.game.scene);
  assert.equal(log.find(e=>e.action==="move").memory,"Private change");
  assert.equal(log.find(e=>e.action==="undo").memory,"Private opening note");
  assert.ok(!JSON.stringify(log).includes(token));
});

test("a pending replacement holds the revision without exposing a draft or changing the previous save", async t => {
  let games;
  t.after(()=>games?.close());
  const dir = folder(t);
  const pending = Promise.withResolvers(), frames = [];
  const provider = fake(() => ({reply:"Done",memory:"Moved",outcome:"playing",scene:null}), (story,audit,frame) => {
    frames.push(frame);
    if (frames.length === 2) return pending.promise;
    return {...opening,reply:"Opening "+frames.length,memory:"Private "+story.id};
  });
  games = localGames(dir,stories,provider);
  const {token,data} = games.open();
  const first = await games.act(token,request(data,"start",{story:"bees"}));
  const old = await games.act(token,request(first,"move",{text:"Walk"}));
  const restart = request(old,"start",{story:"the-hollow-that-answers"});
  const waiting = games.act(token,restart);
  assert.deepEqual(games.open(token).data,old);
  assert.deepEqual(await games.act(token,restart),{error:"busy"});
  assert.deepEqual(await games.act(token,request(old,"undo")),{error:"busy"});
  assert.deepEqual(await games.act(token,request(old,"move",{text:"Again"})),{error:"busy"});
  pending.resolve({...opening,reply:"Rejected opening",memory:"Hidden",scene:null});
  assert.deepEqual(await waiting,{error:"failed"});
  assert.deepEqual(games.open(token).data,old);
  const game = await games.act(token,restart);
  assert.equal(game.game.opening,"Opening 3");
  assert.deepEqual(game.game.history,[]);
  assert.equal(game.game.canUndo,false);
  assert.doesNotMatch(JSON.stringify(game),/Private|Rejected opening|Hidden|Opening 1/);
  assert.deepEqual(await games.act(token,restart),game);
  assert.equal(frames.length,3);
  for (const frame of frames) assert.deepEqual(frame,{phase:"start",memory:"",scene:null,recent:[]});
});

test("failed turns and their repairs are private, retryable and do not invent history",async t=>{
  const dir=folder(t);
  const games=localGames(dir,stories,fake((frame,a)=>{
    a.proposals.push({reply:"Draft",edits:[{append:"Private"}]});
    if(!pass) throw Error("internal message");
    return {reply:"Done",memory:"Note",outcome:"playing",scene:null};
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
    if (calls===1) return {reply:"OK",memory:"Moved.",outcome:"playing",scene:null};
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
  const restart=await games.act(token,request(back,"start",{story:"the-hollow-that-answers"}));
  assert.equal(restart.game.paused,false);
  games.close();
});

test("web manifest, cookie and same-origin boundary protect the notebook",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"thinking-http-"));
  const server=thinkingServer(dir,fake(()=>({memory:"SUPERSECRET",reply:"By the stove.",outcome:"playing",scene:null,handout:null})));
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(async()=>{await new Promise(resolve=>server.close(resolve)); rmSync(dir,{recursive:true,force:true});});
  const origin="http://127.0.0.1:"+server.address().port, path=origin+"/api/thinking";
  const initial=await fetch(path);
  const cookie=initial.headers.get("set-cookie");
  assert.match(cookie,/HttpOnly; SameSite=Strict/);
  const data=await initial.json();
  const id = folder => parseModule(readFileSync(join(folder, "module.aak.md"), "utf8")).id;
  assert.deepEqual(data.stories.map(s => s.id), localFolders("thinking").map(id));
  assert.deepEqual(data.catalogIds, {thinking:catalogFolders("thinking").map(id)});
  const examples = ["dragon","bees","the-hollow-that-answers","bell","post"].map(id => data.stories.find(s => s.id === id));
  for (const folder of localFolders("thinking")) {
    const card = JSON.parse(readFileSync(join(folder,"listing.json"),"utf8"));
    assert.equal(data.stories.find(s=>s.id===card.id).updated,card.updated);
  }
  assert.deepEqual(examples.map(s=>[s.difficulty,s.duration,s.illustrated]),[
    ["Easy","5–10 min",true],["Moderate","10–20 min",true],["Hard","20–35 min",true],
    ["Easy","5–10 min",false],["Moderate","10–20 min",false],
  ]);
  assert.equal(data.game,null);
  const post=(p,site=origin)=>fetch(path,{method:"POST",body:JSON.stringify(p),
    headers:{cookie:cookie.split(";")[0],origin:site,"content-type":"application/json"}}).then(r=>r.json());
  const start=request(data,"start",{story:"the-hollow-that-answers"});
  assert.equal((await post(start,"https://example.net")).error,"invalid");
  assert.equal((await post({...start,story:"unlisted"})).error,"invalid");
  const first=await post(start);
  assert.equal(first.game.opening,opening.reply);
  assert.doesNotMatch(JSON.stringify(first),/Private opening note/);
  assert.equal((await post(request(first,"move",{text:"a".repeat(1001)}))).error,"invalid");
  const after=await post(request(first,"move",{text:"look"}));
  assert.equal(after.game.history[0].reply,"By the stove.");
  assert.doesNotMatch(JSON.stringify(after),/SUPERSECRET|edits|Private directions/);
  assert.equal((await (await fetch(path)).json()).game,null);
  for(const file of ["/","/base.css","/player.css","/main.mjs","/requests.mjs","/lantern.svg","/bees.svg"])
    assert.equal((await fetch(origin+file)).status,200);
  const menu=await (await fetch(origin+"/")).text();
  assert.match(menu,/AI Adventure Kit/);
  assert.match(menu,/id="thinking-shelf"/);
  assert.doesNotMatch(menu,/classic-shelf|data-engine/i);
  assert.doesNotMatch(await (await fetch(origin+"/main.mjs")).text(),/\/api\/classic|classic-replay/);
  assert.doesNotMatch(menu,/HOW TO PLAY|↗|history\.html|about\.html|analytics\.js/i);
  for(const file of ["/history.html","/about.html","/game-server/.env","/session/create-session.mjs","/module.aak.md","/scripts/dev/session-store.mjs","/game-master/game-master.md","/game-master.md","/shared/../game-master/game-master.md","/api/classic","/classic.html","/play.sqlite","/catalog/telling-the-bees-thinking/module.aak.md","/dist/adventures/thinking/dragon/module.aak.md"])
    assert.equal((await fetch(origin+file)).status,404);
});

test("all paired moves use the same prose and ordered edits with the theatre example last",async()=>{
  const expected=readFileSync("game-master/game-master.md","utf8").replaceAll("\r\n","\n").trim();
  for(const {story,moves} of Object.values(pairedCases)){
    const module=stories.find(s=>s.id===story).module;
    const respond=gameMaster(module,"fake",json=>{
        const {tools,input}=JSON.parse(json);
        const instructions=input[0].content;
        assert.deepEqual(tools.map(t=>t.name),["preview_edits","calculate"]);
        assert.ok(instructions.includes("each container"));
        assert.ok(instructions.indexOf("## Example notebook") > instructions.indexOf("## Return one response"));
        assert.ok(instructions.includes("Violin case"));
        assert.equal(instructions,expected);
        const f=JSON.parse(input[2].content);
        assert.deepEqual(JSON.parse(input[1].content[0].text),{module});
        assert.ok(moves.includes(f.command));
        const text=JSON.stringify({reply:"Agreed.",edits:[{append:"Agreed."}],outcome:"playing",scene:null});
        return Response.json({status:"completed",output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}]});
      });
      for(const text of moves)assert.equal((await respond({phase:"move",scene,memory:"",text,recent:[]})).memory,"Agreed.");
  }
  assert.throws(()=>metered({trial:"unknown"}),/Unknown trial/);
});
