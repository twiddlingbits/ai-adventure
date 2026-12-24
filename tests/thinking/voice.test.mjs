import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {startPreviewServer} from "../../toolkit/preview.mjs";
import {prepareVoice} from "../../toolkit/voice.mjs";
import {createSpeech} from "../../game-server/providers/elevenlabs.mjs";
import {readThinkingFolder} from "../../game-server/thinking/folder.mjs";
import {localGames} from "../../game-server/thinking/session-store.mjs";
import {preparedReading,savedPerformance,speechResponse} from "../../game-server/thinking/voice.mjs";
import {voiceCommand,localCasting,liveDesigner} from "../../toolkit/casting.mjs";
import {buildAdventure,prepare} from "../../scripts/shared/build-adventure.mjs";
import {castBrief,createCasting,performer} from "../../game-server/thinking/casting.mjs";

const secret = "private-canary";
const scene = {location:"Dock",description:"It's cold.",exits:[],objective:"Cross.",optionalObjectives:[],
  image:"dock.webp",inventory:[{name:"Key",image:null}],visibleObjects:[{name:"Rope",image:"rope.webp"}]};
const opening = {
  reply:"A bell rings. Wait! The rope is wet.",edits:[],outcome:"playing",scene,handout:null,newlySolved:[],
  performance:{reply:[{voice:"Maisie",cue:"curious"},{from:"Wait!",speaker:"Keeper",voice:"Eldrin",cue:"whispers"}],
    images:[{file:"rope.webp",quote:"The rope is wet.",cue:"softly"},{file:"dock.webp",quote:secret,cue:secret}]}
};
const move = {reply:"It reads [six].",edits:[{write:secret}],outcome:"playing",scene:null,handout:"card.webp",newlySolved:[],
  performance:{reply:[{voice:secret,cue:secret},null],images:[{file:"rope.webp",cue:"shouts"},{file:"card.webp",quote:"It reads"}]}};
const sound = (revision,target) => ({action:"speak",revision,target});
const jsonReply = value => Response.json({status:"completed",output:[
  {type:"message",role:"assistant",content:[{type:"output_text",text:JSON.stringify(value)}]}]});

function project(t) {
  const root = mkdtempSync(join(tmpdir(),"voice-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  writeFileSync(join(root,"listing.json"), JSON.stringify({id:"dock",title:"Dock",description:"Cross."}));
  writeFileSync(join(root,"module.md"), secret);
  // A minimal local shell, not a second connection to an active preview.
  writeFileSync(join(root,"assets.json"),"[]");
  writeFileSync(join(root,"index.html"),"Test __DISCLOSURE__");
  mkdirSync(join(root,"images"));
  const images = [
    {file:"dock.webp",kind:"location",alt:"Salt spray."},
    {file:"other.webp",kind:"location",alt:"Undiscovered."},
    {file:"rope.webp",kind:"object",alt:"A coil."},
    {file:"card.webp",kind:"handout",alt:"VI. Six bells."},
  ].map(row=>({...row,description:secret}));
  images.push({file:"back.webp",kind:"reverse",alt:"Gulls.",from:["dock.webp"]});
  writeFileSync(join(root,"images/images.json"), JSON.stringify({theme:"journal",images}));
  const bytes = readFileSync(new URL("../../authoring/classic/templates/cover.webp",import.meta.url));
  for (const {file} of images) writeFileSync(join(root,"images",file),bytes);
  return root;
}

function visitor(url) {
  let cookie="";
  return async (body,status=200,origin=url) => {
    const reply = await fetch(url+"/api/thinking", {method:body?"POST":"GET",body:JSON.stringify(body),
      headers:{cookie,origin,"content-type":"application/json"}});
    assert.equal(reply.status,status);
    if (reply.headers.has("set-cookie")) cookie=reply.headers.get("set-cookie").split(";")[0];
    if (reply.headers.get("content-type")==="audio/mpeg") return reply;
    const text = await reply.text();
    assert.doesNotMatch(text,/private-canary|performance|whispers|Maisie|Undiscovered/);
    return JSON.parse(text);
  };
}

test("voice follows accepted replies, visible artwork and Undo without a move or new GM call", async t=>{
  const root=project(t);
  const performed=[], observations=[];
  const speech={has:()=>false, async speak(scope,segments) {
    assert.ok(!JSON.stringify(segments).includes(secret));
    performed.push({scope,segments});
    return new Response("audio",{headers:{"Content-Type":"audio/mpeg"}});
  }};
  let turns=0;
  const send=async body=>{
    assert.match(JSON.parse(body).input[0].content,/Spoken performance/);
    return jsonReply({...([opening,move,opening][turns++]),playtest:{issues:[],entertainment:[],challenge:[]}});
  };
  const server=await startPreviewServer(root,{playerDir:root,speech,send,onPlaytest:v=>observations.push(v)});
  t.after(server.close);
  const visit=visitor(server.url);
  const start={revision:(await visit()).revision,id:randomUUID(),action:"start",story:"dock"};
  const a=await visit(start);
  assert.equal(a.game.voice,true);
  assert.deepEqual(a.game.spokenWithReply,["rope.webp"]);
  assert.deepEqual(await visit(start),a);
  const play=async (view,target)=> {
    assert.equal(await (await visit(sound(view.revision,target))).text(),"audio");
    return performed.at(-1).segments.map(s=>s.text);
  };
  assert.deepEqual(await play(a,{reply:0}),["[curious] A bell rings.","[whispers] Wait! The rope is wet."]);
  assert.notEqual(performed[0].segments[0].voice,performed[0].segments[1].voice);
  await visit(sound(a.revision,{image:"dock.webp"}),404);
  assert.deepEqual(await play(a,{section:"inventory",index:0}),["Key"]);
  await visit(sound(a.revision,{image:"back.webp"}),404);
  assert.deepEqual(await play(a,{section:"room",index:0}),["[softly] The rope is wet."]);
  const first=performed.length;
  for (const target of [{image:"other.webp"},{image:"card.webp"},{reply:-1},{reply:"0"},{reply:1},{text:secret},
    {reply:0,text:"injection"},{image:"../.env"},{image:"constructor"},{section:"room",index:2},null])
    await visit(sound(a.revision,target),404);
  await visit({...sound(a.revision,{reply:0}),voice:"other"},404);
  await visit(sound(a.revision,{reply:0}),403,"https://example.org");
  const other=visitor(server.url);
  await other();
  await other(sound(a.revision,{reply:0}),404);
  assert.equal(performed.length,first);
  assert.deepEqual(await visit(),a);
  assert.equal(turns,1);
  const b=await visit({revision:a.revision,action:"move",text:"Read",id:randomUUID()});
  await visit(sound(a.revision,{reply:0}),409);
  assert.deepEqual(await play(b,{reply:1}),["It reads (six)."]);
  assert.deepEqual(await play(b,{image:"card.webp"}),["VI. Six bells."]);
  assert.deepEqual(await play(b,{image:"rope.webp"}),["[softly] The rope is wet."]);
  const c=await visit({revision:b.revision,action:"undo",id:randomUUID()});
  await visit(sound(c.revision,{image:"card.webp"}),404);
  await visit(sound(c.revision,{reply:1}),404);
  await play(c,{reply:0});
  assert.deepEqual(performed.at(-1),performed[0]);
  assert.deepEqual(observations.map(o=>o.phase),["start","move","undo"]);
  const d=await visit({...start,id:randomUUID(),revision:c.revision});
  await play(d,{reply:0});
  assert.notEqual(performed.at(-1).scope,performed[0].scope);
  assert.equal(turns,3);
});

test("preparation shares only public captions and remains gated on each request",async t=>{
  const dir=project(t);
  const calls=[];
  const speech=createSpeech({directory:join(dir,"speech"),apiKey:"mock",fetch:async (_,options)=>{
    calls.push(JSON.parse(options.body).text);
    return new Response("saved",{headers:{"Content-Type":"audio/mpeg"}});
  }});
  await prepareVoice(dir,{},speech);
  assert.deepEqual(calls,[]);
  await assert.rejects(prepareVoice(dir,{image:"../private",generate:true},speech));
  await prepareVoice(dir,{generate:true},speech);
  await prepareVoice(dir,{generate:true},speech);
  assert.deepEqual(calls,["A coil.","VI. Six bells."]);
  const story=readThinkingFolder(dir);
  const {edits,performance,...rest}=opening;
  const provider={name:"test",models:[],speech,respond:()=>()=>({...rest,memory:null})};
  let games=localGames(dir,[story],provider);
  const {token,data}=games.open();
  const a=await games.act(token,{action:"start",story:"dock",id:randomUUID(),revision:data.revision});
  games.close();
  games=localGames(dir,[story],provider);
  try {
    assert.equal((await games.speak(token,sound(a.revision,{image:"other.webp"}))).status,404);
    assert.equal(await (await games.speak(token,sound(a.revision,{image:"rope.webp"}))).text(),"saved");
    assert.equal(calls.length,2);
    assert.equal(speech.has(...preparedReading(story,"rope.webp")),true);
    assert.deepEqual(games.open(token).data,a);
  } finally { games.close(); }
});

test("a provider failure or budget denial leaves the visible game intact, and disabling speech makes no request",async t=>{
  const root=project(t);
  let n=0;
  for (const enabled of [false,true]) {
    const speech = enabled ? {has:()=>false,speak:()=>{throw Object.assign(Error(secret),{status:++n===1?429:500});}} : undefined;
    const send=async body=>{
      assert.equal(body.includes("Spoken performance"),enabled);
      const {performance,...plain}=opening;
      return jsonReply(plain);
    };
    const server=await startPreviewServer(root,{playerDir:root,send,speech});
    t.after(server.close);
    const home=await (await fetch(server.url)).text();
    assert.equal(home.includes("ElevenLabs"),enabled);
    const visit=visitor(server.url);
    const a=await visit({revision:(await visit()).revision,id:randomUUID(),action:"start",story:"dock"});
    assert.equal(!!a.game.voice,enabled);
    await visit(sound(a.revision,{reply:0}),enabled?429:400);
    if(enabled) await visit(sound(a.revision,{reply:0}),503);
    assert.deepEqual(await visit(),a);
  }
  assert.equal(n,2);
});

test("loopback playback starts before completion and reuses an identical performance without another charge", {timeout:15000}, async t=>{
  const root=project(t);
  let source;
  const requests=[];
  const speech=createSpeech({directory:join(root,"private-audio"),apiKey:secret,fetch:async (_,request)=>{
    requests.push(JSON.parse(request.body).text);
    return new Response(new ReadableStream({start(controller) {
      source=controller;
      controller.enqueue(Buffer.from("first"));
    }}),{headers:{"Content-Type":"audio/mpeg"}});
  }});
  const send=async ()=>jsonReply(opening);
  const server=await startPreviewServer(root,{playerDir:root,speech,send});
  t.after(server.close);
  const visit=visitor(server.url);
  const view=await visit({revision:(await visit()).revision,id:randomUUID(),action:"start",story:"dock"});
  const request=sound(view.revision,{image:"rope.webp"});
  const first=await visit(request);
  const reader=first.body.getReader();
  assert.equal(new TextDecoder().decode((await reader.read()).value),"first");
  source.enqueue(Buffer.from("second"));
  source.close();
  assert.equal(new TextDecoder().decode((await reader.read()).value),"second");
  assert.ok((await reader.read()).done);
  assert.equal(await (await visit(request)).text(),"firstsecond");
  assert.deepEqual(requests,["[softly] The rope is wet."]);
  assert.equal((await fetch(server.url+"/private-audio/")).status,404);
});

const cast = {narrator:"Guide",voices:[
  {name:"Guide",description:"Crisp alto, easy unhurried pace.",fallback:"Talia"},
  {name:"Dragon",description:"A low, dry rasp with a touch of mirth.",fallback:"Eldrin"},
],readings:[{image:"rope.webp",cue:"warmly"},{text:opening.reply,voice:"Dragon",cue:"serious"}]};
function castProject(t) {
  const dir=project(t);
  mkdirSync(join(dir,"voices"));
  writeFileSync(join(dir,"voices","voices.json"),JSON.stringify(cast));
  return dir;
}
const records = path=>readFileSync(join(path,readdirSync(path).find(f=>f.endsWith(".jsonl"))),"utf8")
  .trim().split("\n").map(line=>JSON.parse(line));
const fakeMp3 = word=>new Response("ID3:"+word,{headers:{"Content-Type":"audio/mpeg"}});
const quiet = {issues:[],entertainment:[],challenge:[]};

test("narrator surrounds a character and private listens join the same picture history without altering Undo",async t=>{
  const dir=castProject(t);
  writeFileSync(join(dir,"voices","voices.json"),JSON.stringify({...cast,readings:[]}));
  const bindings={dock:{Guide:"privateGuide",Dragon:"privateDragon"}};
  const calls=[];
  const speech={casting:createCasting({bindings}),...createSpeech({apiKey:secret,directory:join(dir,"cache"),fetch:async (url,request)=>{
    const text=JSON.parse(request.body).text;
    calls.push([url.split("/").at(-2),text]);
    return fakeMp3(text);
  }})};
  let count=0;
  const send=async body=>{
    const request=JSON.parse(body);
    const current=JSON.parse(request.input.at(-1).content);
    assert.equal(current.cast.narrator,"Guide");
    assert.ok(!body.includes("privateDragon"));
    assert.equal(current.cast.voices,undefined);
    assert.deepEqual(JSON.parse(request.input[1].content[0].text).voices,cast.voices.map(({name,description})=>({name,description})));
    if (count++) {
      assert.equal(current.cast.characters[0].name,"Dragon");
      return jsonReply({...move,playtest:quiet,performance:{reply:[{voice:"Callum",cue:"sad"}]}});
    }
    return jsonReply({...opening,playtest:quiet,performance:{reply:[
      {voice:"Maisie"},{from:"Wait!",speaker:"Dragon",cue:"shouts"},{from:"The rope",speaker:"narrator",voice:"Callum"}]}});
  };
  const server=await startPreviewServer(dir,{playerDir:dir,speech,send,playtest:true});
  t.after(server.close);
  const visit=visitor(server.url);
  const a=await visit({revision:(await visit()).revision,id:randomUUID(),action:"start",story:"dock"});
  for(let i=0;i<2;i++) await (await visit(sound(a.revision,{reply:0}))).text();
  const b=await visit({revision:a.revision,action:"move",text:"Read",id:randomUUID()});
  await (await visit(sound(b.revision,{reply:1}))).text();
  await visit({revision:b.revision,action:"undo",id:randomUUID()});
  assert.deepEqual(calls,[["privateGuide","A bell rings."],["privateDragon","[shouts] Wait!"],
    ["privateGuide","The rope is wet."],["privateGuide","[sad] It reads (six)."]]);
  const rows=records(server.playtestDirectory);
  assert.deepEqual(rows.map(row=>[row.phase,row.parent]),[["start",null],["listen",1],["listen",1],["move",1],["listen",4],["undo",4]]);
  assert.equal(rows.at(-1).restored,1);
  assert.equal(rows[0].images.scene,"dock.webp");
  assert.equal(rows[0].voices.narrator,"Guide");
  assert.deepEqual(rows[0].voices.reply.map(p=>p.speaker),["narrator","Dragon","narrator"]);
  assert.equal(rows[1].voices.source,"live");
  assert.equal(rows[2].voices.source,"cached");
  const [guide,dragon,again]=rows[1].voices.parts;
  assert.equal(guide.performer,again.performer);
  assert.notEqual(guide.performer,dragon.performer);
  assert.equal(dragon.cue,"shouts");
  assert.doesNotMatch(JSON.stringify(rows),/privateGuide|privateDragon|private-canary|A bell|The rope|Wait!|Read|six bells/i);
});

test("portable narration works without a speech key, follows discoveries and rejects stale or unrelated clips",async t=>{
  const dir=castProject(t);
  const calls=[];
  const speech=createSpeech({apiKey:secret,directory:join(dir,"cache"),fetch:async (_,request)=>{
    const text=JSON.parse(request.body).text;
    calls.push(text);
    return fakeMp3(text);
  }});
  await assert.rejects(prepareVoice(dir,{export:true},speech),/Generate/);
  assert.deepEqual(calls,[]);
  await prepareVoice(dir,{generate:true,export:true},speech);
  await prepareVoice(dir,{generate:true,export:true},speech);
  assert.deepEqual(calls,["[warmly] A coil.","VI. Six bells.","[serious] "+opening.reply]);
  writeFileSync(join(dir,"narration","unrelated.mp3"),"ID3:private");
  const out=mkdtempSync(join(tmpdir(),"voice-build-"));
  t.after(()=>rmSync(out,{recursive:true,force:true}));
  const built=buildAdventure(dir,out);
  buildAdventure(dir,out);
  assert.equal(readdirSync(join(built,"narration")).length,3);
  assert.ok(!readdirSync(built).includes(".ai-adventure"));
  for (const file of ["index.html","assets.json"]) writeFileSync(join(built,file),readFileSync(join(dir,file)));
  let turn=0;
  const send=async body=>{
    assert.equal(body.includes("Spoken performance"),false);
    const {performance,...value}=turn++ ? move : opening;
    return jsonReply({...value,playtest:quiet});
  };
  const server=await startPreviewServer(built,{playerDir:built,send,playtest:true});
  t.after(server.close);
  const visit=visitor(server.url);
  const a=await visit({revision:(await visit()).revision,id:randomUUID(),action:"start",story:"dock"});
  assert.deepEqual(a.game.recordings,{live:false,images:["rope.webp"],replies:[0]});
  assert.equal(await (await visit(sound(a.revision,{reply:0}))).text(),"ID3:[serious] "+opening.reply);
  assert.equal(await (await visit(sound(a.revision,{section:"room",index:0}))).text(),"ID3:[warmly] A coil.");
  await visit(sound(a.revision,{image:"card.webp"}),404);
  const b=await visit({revision:a.revision,action:"move",text:"Read",id:randomUUID()});
  await visit(sound(b.revision,{reply:1}),404);
  assert.equal(await (await visit(sound(b.revision,{image:"card.webp"}))).text(),"ID3:VI. Six bells.");
  const c=await visit({revision:b.revision,action:"undo",id:randomUUID()});
  await visit(sound(c.revision,{image:"card.webp"}),404);
  const rows=records(server.playtestDirectory);
  assert.equal(rows[1].voices.source,"pre-recorded");
  assert.equal(rows[1].voices.parts[0].speaker,"Dragon");
  const images=join(dir,"images","images.json");
  writeFileSync(images,readFileSync(images,"utf8").replace("A coil.","Two coils."));
  assert.equal(readThinkingFolder(dir).recordings.size,2);
  assert.equal([...prepare(dir).files.keys()].filter(f=>f.startsWith("narration/")).length,2);
});

test("author searches, auditions and selects one private voice, then syncs the full paged workspace",async t=>{
  const dir=castProject(t);
  const prompt="A cavernous growl with a slow, measured delivery.";
  const calls=[];
  const api={
    search:async ({page,shared})=>page ? {voices:[{id:"voice2",name:"two",description:"smoky rasp"}]} :
      {voices:[{id:"voice1",name:"one",description:"singsong"}],nextPage:"cursor"},
    design:async ({description,text,confirm})=>{
      assert.equal(confirm,true);
      assert.equal(description,prompt);
      assert.ok(text.length>=100);
      calls.push("design");
      return {model:"test",seed:1,previews:[1,2,3].map(i=>({id:"voice"+i,audio:Buffer.from("ID3:sample"+i)}))};
    },
    save:async ({id,confirm,description})=>{
      assert.equal(description,prompt);
      assert.equal(confirm,true);
      calls.push(id);
      return {id:"privateDragonId"};
    },
  };
  const role="Dragon";
  const invoke=options=>voiceCommand(dir,options,api);
  for (const text of [undefined,"too short","x".repeat(1001),"A rich low voice.\nAnother line."])
    await assert.rejects(invoke({name:role,audition:true,text,generate:true}),/--text/);
  await invoke({name:role,audition:true,text:prompt});
  await assert.rejects(invoke({name:role,select:"1"}));
  assert.deepEqual(calls,[]);
  assert.equal((await invoke({search:"low"})).nextPage,"cursor");
  assert.equal((await invoke({sync:true})).available,2);
  const {files}=await invoke({name:role,audition:true,text:prompt,generate:true});
  assert.equal(files.length,3);
  assert.equal(readFileSync(files[1],"utf8"),"ID3:sample2");
  for(let i=0;i<2;i++) await invoke({name:role,select:"2",save:true});
  assert.deepEqual(calls,["design","voice2"]);
  const story=readThinkingFolder(dir);
  const casting=localCasting(dir);
  assert.equal(casting.resolve(story,role),"privateDragonId");
  assert.equal(casting.find("rasp"),"voice2");
  assert.doesNotMatch([...prepare(dir).files.values()].join(""),/privateDragonId|ID3:sample|cavernous growl/);
  await assert.rejects(invoke({name:role,bind:"voice3",owner:"account"}));
  await invoke({name:role,bind:"voice3"});
  assert.equal(localCasting(dir).resolve(story,role),"voice3");
});

test("new characters search the library or request bounded, deduplicated Voice Design only on listening",async t=>{
  const dir=castProject(t);
  const story=readThinkingFolder(dir);
  const requests=[];
  const api={
    async design({text,description}) {
      assert.doesNotMatch(text,/private-canary/);
      requests.push(description);
      return {previews:[{id:"newVoice"}]};
    },
    async save(){return {id:"savedVoice"};},
  };
  const library=[{name:"Captain",id:"A",description:"curt stern alto"},{name:"Other",id:"B",description:"kind tenor"}];
  const root=join(dir,".ai-adventure","voices");
  mkdirSync(root,{recursive:true});
  const casting=createCasting({library,design:liveDesigner(root,api)});
  const description="An elderly, rumbling, friendly baritone.";
  const command={starting:true,story,casting,performance:{reply:[
    {speaker:"Sailor",find:"stern alto"},{speaker:"Giant",design:description,from:"Two"},
    {speaker:"Bird",design:description,from:"Three"},{speaker:"Wolf",design:description,from:"Four"}]}};
  const state={opening:"One Two Three Four",history:[],scene};
  const {performance}=savedPerformance(null,command,state,true);
  const {reply,roles}=performance.frames[0];
  assert.equal(roles[0].id,"A");
  assert.equal(roles[3].slot,undefined);
  assert.equal(castBrief(story,performance,casting).designs,0);
  assert.deepEqual(requests,[]);
  const play=()=>performer(story,performance,reply[1],casting);
  assert.deepEqual(await Promise.all([play(),play()]),["savedVoice","savedVoice"]);
  assert.equal(await performer(story,performance,reply[1],localCasting(dir,false)),"savedVoice");
  let hostCalls=0;
  const host=createCasting({design:async ()=>"id"+(++hostCalls)});
  const listen=()=>performer(story,performance,reply[1],host);
  assert.deepEqual(await Promise.all([listen(),listen(),listen()]),["id1","id1","id1"]);
  assert.deepEqual(requests,[description]);
  const more=savedPerformance({performance},{story,casting,state,performance:{reply:[{speaker:"Giant",voice:"Callum"}]}},
    {...state,history:[{reply:"Again."}]},true);
  assert.equal(await performer(story,more.performance,more.performance.frames[1].reply[0],casting),"savedVoice");
  const undo=savedPerformance(more,{story,casting,state:{history:[{}]}},state,true);
  assert.equal(undo.performance.slots,2);
  assert.equal(undo.performance.frames.length,1);
});

test("cast validation rejects undeclared IDs, hidden or ambiguous scripts and malformed audio",async t=>{
  const dir=castProject(t);
  const file=join(dir,"voices","voices.json");
  for(const value of [{...cast,apiKey:secret},{...cast,voices:[...cast.voices,cast.voices[0]]},
    {...cast,readings:[{image:"dock.webp"}]},{...cast,readings:[{text:"a",image:"rope.webp"}]},
    {...cast,narrator:"other"},{...cast,readings:[{text:"foo",cue:"injection"}]}]) {
    writeFileSync(file,JSON.stringify(value));
    assert.throws(()=>readThinkingFolder(dir));
  }
  writeFileSync(file,JSON.stringify(cast));
  const speech={has:()=>true,speak:async ()=>new Response("not an MP3")};
  await assert.rejects(prepareVoice(dir,{image:"rope.webp",export:true},speech),/MP3/);
});

test("private exact reply preparation prevents a second charge and late stream failures reach the playtest",async t=>{
  const dir=castProject(t);
  const story=readThinkingFolder(dir);
  let paid=0;
  const speech=createSpeech({apiKey:secret,directory:join(dir,"cache"),fetch:async (_,request)=>{
    paid++;
    return fakeMp3(JSON.parse(request.body).text);
  }});
  await prepareVoice(dir,{line:"1",generate:true},speech);
  const rows=[];
  const provider={speech,onListen:r=>rows.push(r)};
  const row={revision:"a",game:{hash:story.hash,id:story.id,state:{opening:opening.reply,history:[],scene}}};
  const play=()=>speechResponse(provider,[story],"owner",row,sound("a",{reply:0}));
  assert.equal(await (await play()).text(),"ID3:[serious] "+opening.reply);
  assert.equal(paid,1);
  assert.equal(rows[0].voices.source,"cached");
  assert.equal(rows[0].voices.parts[0].speaker,"Dragon");
  let stream;
  provider.speech={has:()=>false,speak:()=>new Response(new ReadableStream({
    start(controller){ stream=controller;controller.enqueue(Buffer.from("ID3")); },
  }))};
  const reader=(await play()).body.getReader();
  await reader.read();
  stream.error(Error("private failure"));
  await assert.rejects(reader.read());
  assert.equal(rows.at(-1).voices.status,"failed");
  assert.doesNotMatch(JSON.stringify(rows),/private failure/);
  provider.speech={has:()=>false,speak:()=>{ throw Object.assign(Error(secret),{status:429}); }};
  assert.equal((await play()).status,429);
  assert.equal(rows.at(-1).voices.status,"budget");
  assert.doesNotMatch(JSON.stringify(rows),/private-canary/);
});
