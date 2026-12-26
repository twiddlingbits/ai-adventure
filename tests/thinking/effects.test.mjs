import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync,unlinkSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {prepareEffect} from "../../toolkit/effects.mjs";
import {key} from "../../toolkit/casting.mjs";
import {buildAdventure,prepare} from "../../scripts/shared/build-adventure.mjs";
import {startPreviewServer} from "../../toolkit/preview.mjs";
import {readThinkingFolder} from "../../game-server/thinking/folder.mjs";
import {localGames} from "../../game-server/thinking/session-store.mjs";

const manifest={effects:[
  {file:"breeze.mp3",kind:"ambience",description:"A private test of an airy wind."},
  {file:"clatter.mp3",kind:"event",description:"Coin drops on stone."},
  {file:"secret.mp3",kind:"event",description:"The distant alarm."},
]};
const scene={location:"Square",description:"A fountain.",objective:"Explore.",exits:[],inventory:[],optionalObjectives:[]};
const step=(reply,effects,place=null)=>({reply,edits:[],outcome:"playing",scene:place,effects});
const body = value=>Response.json({status:"completed",output:[{type:"message",role:"assistant",
  content:[{type:"output_text",text:JSON.stringify({...value,playtest:{issues:[],entertainment:[],challenge:[]}})}]}]});
const scoped=(revision,effect)=>({action:"speak",revision,target:{effect}});
function project(t) {
  const base=mkdtempSync(join(tmpdir(),"thinking-effects-"));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const dir=join(base,"source"),folder=join(dir,"effects");
  mkdirSync(folder,{recursive:true});
  writeFileSync(join(dir,"module.md"),'---\nid: square\ntitle: "Square"\n---\nKeep answers private.');
  writeFileSync(join(dir,"index.html"),"Test __DISCLOSURE__");
  writeFileSync(join(dir,"assets.json"),"[]");
  writeFileSync(join(folder,"effects.json"),JSON.stringify(manifest));
  for (const {file} of manifest.effects) writeFileSync(join(folder,file),"ID3:"+file);
  return {dir,folder,out:join(base,"out")};
}

function visitor(url) {
  let cookie="";
  return async (payload,status=200)=>{
    const result=await fetch(url+"/api/thinking",{method:payload?"POST":"GET",body:JSON.stringify(payload),
      headers:{origin:url,cookie,"Content-Type":"application/json"}});
    if (result.headers.has("set-cookie")) cookie=result.headers.get("set-cookie").split(";")[0];
    assert.equal(result.status,status);
    if (result.headers.get("content-type")==="audio/mpeg") return result.text();
    const data=await result.json();
    assert.doesNotMatch(JSON.stringify(data),/breeze|clatter|secret|mp3|private test|soundtrack/);
    return data;
  };
}

test("an effects-only adventure uses no speech key and only the current guest and revision can hear a choice", async t=>{
  const {dir}=project(t);
  const replies=[step("Hello.",{ambience:"breeze.mp3"},scene),step("It falls.",{event:"clatter.mp3"}),
    step("Outside.",{event:"breeze.mp3"},{...scene,location:"Street"}),step("No effect.",{event:"../secret",ambience:"clatter.mp3"}),
    step("Hello again.",{ambience:"breeze.mp3"},scene)];
  let requests=0;
  const send=async raw=>{
    const {input}=JSON.parse(raw);
    assert.match(input[0].content,/Sound effects/);
    assert.doesNotMatch(input[0].content,/Spoken performance/);
    assert.deepEqual(JSON.parse(input[1].content[0].text).effects,manifest.effects);
    if (requests===1) assert.equal(JSON.parse(input[2].content).ambience,"breeze.mp3");
    return body(replies[requests++]);
  };
  const server=await startPreviewServer(dir,{playerDir:dir,send,playtest:true});
  t.after(server.close);
  const visit=visitor(server.url);
  const start={action:"start",id:randomUUID(),story:"square",revision:(await visit()).revision};
  const first=await visit(start);
  const token=first.game.effects.ambience;
  assert.ok(token);
  assert.equal(first.game.voice,undefined);
  assert.equal(first.game.recordings,undefined);
  assert.equal(await visit(scoped(first.revision,"ambience")),"ID3:breeze.mp3");
  const other=visitor(server.url);
  await other();
  await other(scoped(first.revision,"ambience"),404);
  for(const target of [{effect:"event"},{effect:"secret"},{effect:"../secret"},{effect:"ambience",file:"secret"},{reply:0}])
    await visit({action:"speak",target,revision:first.revision},404);
  const move=revision=>({action:"move",id:randomUUID(),revision,text:"Look"});
  const drop=move(first.revision);
  const second=await visit(drop);
  assert.deepEqual(second.game.effects,{hasEvents:true,hasBackground:true,ambience:token,event:true});
  assert.deepEqual(await visit(drop),second);
  assert.equal(await visit(scoped(second.revision,"event")),"ID3:clatter.mp3");
  await visit(scoped(first.revision,"ambience"),409);
  const outside=await visit(move(second.revision));
  assert.deepEqual(outside.game.effects,{hasEvents:true,hasBackground:true,ambience:null,event:false});
  const back=await visit({action:"undo",id:randomUUID(),revision:outside.revision});
  assert.equal(back.game.effects.ambience,token);
  assert.equal(back.game.effects.event,false);
  await visit(scoped(back.revision,"event"),404);
  const invalid=await visit(move(back.revision));
  assert.deepEqual(invalid.game.effects,{hasEvents:true,hasBackground:true,ambience:null,event:false});
  const again=await visit({...start,id:randomUUID(),revision:invalid.revision});
  assert.notEqual(again.game.effects.ambience,token);
  assert.equal(requests,5);
  assert.equal((await fetch(server.url+"/effects/secret.mp3")).status,404);
  const logs=server.playtestDirectory;
  const history=readdirSync(logs).filter(file=>file.endsWith(".jsonl")).map(file=>readFileSync(join(logs,file),"utf8"))
    .find(log=>log.includes('"phase":"undo"'));
  const rows=history.trim().split("\n").map(line=>JSON.parse(line));
  assert.deepEqual(rows.map(r=>r.phase),["start","listen","move","listen","move","undo","move"]);
  assert.equal(rows[2].effects.event,"clatter.mp3");
  assert.equal(rows[3].effects.event,"clatter.mp3");
  assert.equal(rows[5].restored,3);
  assert.deepEqual(rows[5].effects,{ambience:"breeze.mp3",event:null});
  assert.doesNotMatch(history,/secret|Coin drops|private test/);
});

test("one soundtrack crosses locations by file, stops outside the group and restores on undo",async t=>{
  const {dir,folder}=project(t);
  writeFileSync(join(folder,"theme.mp3"),"ID3:music");
  writeFileSync(join(folder,"effects.json"),JSON.stringify({effects:[
    ...manifest.effects,{file:"theme.mp3",kind:"ambience",description:"Music in the market and town hall."},
  ]}));
  const choices=["theme.mp3","theme.mp3",undefined,"breeze.mp3",null];
  let index=0;
  const send=async raw=>{
    assert.match(JSON.parse(raw).input[0].content,/same file again/);
    const location=["Market","Town Hall","Street","Road","Road"][index];
    const turn=step("Look around.",{ambience:choices[index++]},{...scene,location});
    // A sound change alone does not create an Undo checkpoint.
    if (index===choices.length) turn.edits=[{write:"The wind has died down."}];
    return body(turn);
  };
  const server=await startPreviewServer(dir,{playerDir:dir,send,playtest:true});
  t.after(server.close);
  const visit=visitor(server.url);
  let state=await visit();
  async function act(action="move") {
    state=await visit({revision:state.revision,id:randomUUID(),action,
      ...action==="start" ? {story:"square"} : action==="move" ? {text:"Go"} : {}});
    return state.game.effects.ambience;
  }
  const theme=await act("start");
  assert.ok(theme);
  assert.equal(await act(),theme);
  assert.equal(await act(),null);
  const wind=await act();
  assert.ok(wind && wind!==theme);
  assert.equal(await act(),null);
  assert.equal(await act("undo"),wind);
  assert.equal(await act("undo"),null);
  assert.equal(await act("undo"),theme);
});

test("effects and speech share a turn without routing effects to TTS, and persist in local saves",async t=>{
  const {dir}=project(t);
  let calls=0;
  const story=readThinkingFolder(dir);
  const provider={name:"test",models:[],speech:{has:()=>false,speak:()=>{calls++;return new Response("voice");}},
    respond:(_s,_a,_m,_f,_n,capture)=>()=>{
      assert.equal(capture.live,true);
      capture({reply:[{cue:"warmly"}]},{event:"clatter.mp3"});
      return {reply:"Hello.",memory:null,scene,outcome:"playing"};
    }};
  let games=localGames(dir,[story],provider);
  const {token,data}=games.open();
  const a=await games.act(token,{action:"start",id:randomUUID(),revision:data.revision,story:"square"});
  games.close();
  games=localGames(dir,[story],provider);
  try {
    assert.equal(await (await games.speak(token,scoped(a.revision,"event"))).text(),"ID3:clatter.mp3");
    assert.equal(calls,0);
    assert.equal(await (await games.speak(token,{action:"speak",revision:a.revision,target:{reply:0}})).text(),"voice");
    assert.equal(calls,1);
  } finally { games.close(); }
});

test("builds include approved effects only, bind saves to bytes and reject unknown build files",t=>{
  const {dir,folder,out}=project(t);
  const source=readThinkingFolder(dir);
  writeFileSync(join(folder,"effects.json"),JSON.stringify(manifest).replace('"description":','"description":"discarded","description":'));
  assert.doesNotMatch(prepare(dir).files.get("effects/effects.json"),/discarded/);
  writeFileSync(join(folder,"unknown.mp3"),"ID3:unknown");
  const dest=buildAdventure(dir,out);
  assert.equal(readThinkingFolder(dest).hash,source.hash);
  assert.ok(!prepare(dir).files.has("effects/unknown.mp3"));
  writeFileSync(join(folder,"breeze.mp3"),"ID3:changed");
  assert.notEqual(readThinkingFolder(dir).hash,source.hash);
  buildAdventure(dir,out);
  const surprise=join(dest,"effects","draft.txt");
  writeFileSync(surprise,"keep");
  assert.throws(()=>buildAdventure(dir,out),/Unexpected/);
  assert.equal(readFileSync(surprise,"utf8"),"keep");
  unlinkSync(surprise);
  const [first] = manifest.effects;
  for(const bad of [[first,first],[{...first,file:"../bad.mp3"}],[{...first,kind:"other"}],
    [{...first,private:true}],[{...first,loop:false}],[],Array(33).fill(first)]) {
    writeFileSync(join(folder,"effects.json"),JSON.stringify({effects:bad}));
    assert.throws(()=>prepare(dir));
  }
  writeFileSync(join(folder,"effects.json"),JSON.stringify(manifest));
  writeFileSync(join(folder,"breeze.mp3"),"broken");
  assert.throws(()=>prepare(dir),/MP3/);
  unlinkSync(join(folder,"effects.json"));
  buildAdventure(dir,out);
  assert.ok(!readdirSync(dest).includes("effects"));
});

test("music uses the same collection and preparation, with room for a longer loop",async t=>{
  const {dir,folder}=project(t);
  const calls=[];
  const api={generate:async opts=>{calls.push(opts);return Buffer.concat([Buffer.from("ID3!"),Buffer.alloc(1024*1024)]);}};
  const options={file:"theme.mp3",kind:"ambience",text:"Spare strings",music:true,duration:"90"};
  await prepareEffect(dir,options,api);
  for (const bad of [{kind:"event"},{duration:"2"},{duration:"601"},{music:"true"}])
    await assert.rejects(prepareEffect(dir,{...options,...bad,generate:true},api));
  assert.deepEqual(calls,[]);
  await prepareEffect(dir,{...options,generate:true},api);
  assert.deepEqual(calls,[{text:options.text,music:true,duration:90,loop:true,confirm:true}]);
  assert.ok(!prepare(dir).files.has("effects/theme.mp3"));
  const write=kind=>writeFileSync(join(folder,"effects.json"),JSON.stringify({effects:[
    {file:options.file,kind,description:"Music in the orchard."}]}));
  write("ambience");
  assert.ok(prepare(dir).files.has("effects/theme.mp3"));
  write("event");
  assert.throws(()=>prepare(dir),/1 MiB/);
});

test("author effects preview is free and generation can never overwrite an approved clip",async t=>{
  const {dir,folder}=project(t);
  const calls=[];
  const api={generate:async opts=>{calls.push(opts);return Buffer.from("ID3:new");}};
  const options={file:"waves.mp3",kind:"ambience",text:"Beach waves",duration:"2"};
  await prepareEffect(dir,options,api);
  for (const bad of [{file:"../file.mp3"},{file:"clatter.mp3"},{kind:"unknown"},{duration:"31"},{text:""}])
    await assert.rejects(prepareEffect(dir,{...options,...bad,generate:true},api));
  assert.deepEqual(calls,[]);
  await prepareEffect(dir,{...options,generate:true},api);
  assert.deepEqual(calls,[{text:"Beach waves",duration:2,loop:true,confirm:true}]);
  assert.equal(readFileSync(join(folder,"waves.mp3"),"utf8"),"ID3:new");
  assert.ok(!prepare(dir).files.has("effects/waves.mp3"));
  await assert.rejects(prepareEffect(dir,{...options,generate:true},api));
  assert.equal(calls.length,1);
  writeFileSync(join(dir,".env"),"ELEVENLABS_API_KEY=example-only");
  if (!process.env.ELEVENLABS_API_KEY?.trim()) assert.equal(key(dir),"example-only");
  assert.ok(!prepare(dir).files.has(".env"));
});
