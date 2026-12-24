import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {startPreviewServer} from "../../toolkit/preview.mjs";
import {prepareVoice} from "../../toolkit/voice.mjs";
import {createSpeech} from "../../game-server/providers/elevenlabs.mjs";
import {readThinkingFolder} from "../../game-server/thinking/folder.mjs";
import {localGames} from "../../game-server/thinking/session-store.mjs";
import {preparedReading} from "../../game-server/thinking/voice.mjs";

const secret = "private-canary";
const scene = {location:"Dock",description:"It's cold.",exits:[],objective:"Cross.",optionalObjectives:[],
  image:"dock.webp",inventory:[{name:"Key",image:null}],visibleObjects:[{name:"Rope",image:"rope.webp"}]};
const opening = {
  reply:"A bell rings. Wait! The rope is wet.",edits:[],outcome:"playing",scene,handout:null,newlySolved:[],
  performance:{reply:[{voice:"Maisie",cue:"curious"},{from:"Wait!",voice:"Eldrin",cue:"whispers"}],
    pictures:[{file:"rope.webp",quote:"The rope is wet.",cue:"softly"},{file:"dock.webp",quote:secret,cue:secret}]}
};
const move = {reply:"It reads [six].",edits:[{write:secret}],outcome:"playing",scene:null,handout:"card.webp",newlySolved:[],
  performance:{reply:[{voice:secret,cue:secret},null],pictures:[{file:"rope.webp",cue:"shouts"},{file:"card.webp",quote:"It reads"}]}};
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
  assert.deepEqual(await play(a,{image:"dock.webp"}),["Salt spray."]);
  assert.deepEqual(await play(a,{section:"inventory",index:0}),["Key"]);
  assert.deepEqual(await play(a,{image:"back.webp"}),["Gulls."]);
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
  assert.deepEqual(calls,["Salt spray.","Undiscovered.","A coil.","VI. Six bells.","Gulls."]);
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
    assert.equal(await (await games.speak(token,sound(a.revision,{image:"dock.webp"}))).text(),"saved");
    assert.equal(calls.length,5);
    assert.equal(speech.has(...preparedReading(story,"back.webp")),true);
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
