import assert from "node:assert/strict";
import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { aboutEngine, createSession } from "../../api/engine.ts";
import { formatReply } from "../../player/terminal/format.ts";
import { titleScreen } from "../../player/terminal/ansi.ts";
import { plain } from "../../player/terminal/text.ts";
import { thinkingHost } from "../../player/terminal/host.mjs";
import { makePresenter, pictureRows, stillFrameTime } from "../../player/terminal/media.mjs";
import { webm } from "../fixtures/webm-fixture.mjs";

const adventure={id:"jetty",title:"Jetty",module:"Private instructions.",hash:"hash"};
const scene={location:"Dock",description:"A buoy rocks.",objective:"Sail.",optionalObjectives:[],
  exits:["South"],inventory:["Rope"]};
const answer = (reply,scene=null,options={})=>({reply,edits:[],outcome:"playing",scene,...options});
function scripted(story, ...answers) {
  const calls=[];
  const provider={send:async body=>{
    calls.push(body);
    const draft = await answers.shift();
    if (!draft) throw Error("No scripted reply");
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(draft)}]}]});
  }};
  return {session:createSession(story,{provider}),calls};
}

test("a headless host reads the title, submits prose and formats only parts",async()=>{
  assert.equal(aboutEngine().type,"thinking");
  assert.match(aboutEngine().version,/^\d+\.\d+\.\d+/);
  const {session:s,calls}=scripted(adventure,answer("Welcome.",scene),answer("A buoy rocks."),
    answer("A gull lands.",null,{edits:[{write:"Private gull."}]}),answer("You sail.",null,{outcome:"won"}));
  assert.deepEqual(s.getPlayerView(),{screen:"title",title:"Jetty"});
  assert.equal((await s.execute("wait")).status,"blocked");
  assert.equal(calls.length,0);
  assert.equal(formatReply((await s.start()).parts),"Welcome.");
  assert.equal((await s.start()).status,"blocked");
  assert.deepEqual(s.getPlayerView().inventory,[{name:"Rope"}]);
  assert.deepEqual(s.getPlayerView().exits,[{label:"South"}]);
  const look=await s.execute("look");
  assert.equal(formatReply(look.parts),"A buoy rocks.");
  assert.ok(!("text" in look));
  assert.equal(look.createsUndoPoint,false);
  const prose="I whistle to the gull and offer my hand.";
  assert.equal((await s.execute(prose)).createsUndoPoint,true);
  assert.equal(JSON.parse(JSON.parse(calls.at(-1)).input[2].content).command,prose);
  const save=JSON.parse(JSON.stringify(s.snapshot()));
  s.getPlayerView().inventory[0].name="Spoof";
  s.getTranscript()[0].parts.length=0;
  assert.doesNotMatch(JSON.stringify([s.getPlayerView(),s.getTranscript()]),/Private|Spoof/);
  assert.equal((await s.execute("go")).outcome,"victory");
  assert.equal(s.getPlayerView().screen,"end");
  assert.equal((await s.execute("go")).status,"blocked");
  assert.equal(s.undo().status,"ok");
  assert.equal(s.getPlayerView().turn,2);
  assert.equal(s.undo().status,"ok");
  assert.equal(s.getPlayerView().turn,1);
  assert.equal(s.restore(save).status,"ok");
  assert.equal(s.getPlayerView().turn,2);
  save.game.hash="wrong";
  assert.throws(()=>s.restore(save),/incompatible/);
  assert.equal(s.getTranscript()[0].parts[0].text,"Welcome.");
  assert.equal(calls.length,4);
});

test("the terminal can save, restore, undo and finish after move 100",async()=>{
  const {session,calls}=scripted(adventure,answer("Welcome.",scene),
    ...Array(100).fill(answer("The buoy rocks.")),
    answer("A gull lands.",null,{edits:[{write:"Gull on the dock."}]}),
    answer("You sail.",null,{outcome:"won"}));
  const host=thinkingHost(session);
  await host.start();
  for (let i=0; i<100; i++) await host.input("look");
  assert.match((await host.input("whistle")).text,/gull lands/);
  await host.input(":save");
  await host.input(":undo");
  assert.equal(host.view().turn,100);
  await host.input(":restore");
  assert.equal(host.view().turn,101);
  const saved=JSON.parse(JSON.stringify(session.snapshot()));
  const other=scripted(adventure).session;
  other.restore(saved);
  assert.deepEqual(other.getTranscript(),session.getTranscript());
  saved.game.state.ids.pop();
  assert.throws(()=>other.restore(saved),/incompatible/);
  assert.match((await host.input("sail")).text,/Victory!/);
  assert.equal(host.view().turn,102);
  assert.equal(calls.length,103);
});

test("a speech-enabled host can undo and save a silent game without generating audio",async()=>{
  const {session}=scripted(adventure,answer("Welcome.",scene),answer("A boat.",{...scene,location:"Boat"}));
  await session.start();
  await session.execute("board");
  const unused=()=>assert.fail("no model or audio calls");
  const other=createSession(adventure,{provider:{send:unused},speech:{speak:unused}});
  other.restore(session.snapshot());
  other.undo();
  session.restore(JSON.parse(JSON.stringify(other.snapshot())));
  assert.equal(session.getPlayerView().location.name,"Dock");
});

test("in-flight moves cannot race a restart, a save or a second request",async()=>{
  const {promise,resolve}=Promise.withResolvers();
  const {session:s,calls}=scripted(adventure,promise,answer("Again.",scene));
  const opening=s.start();
  await assert.rejects(s.start(),/in progress/);
  await assert.rejects(s.reset(),/in progress/);
  assert.throws(()=>s.undo(),/in progress/);
  assert.throws(()=>s.snapshot(),/in progress/);
  assert.equal(s.getPlayerView().screen,"title");
  resolve(answer("Welcome.",scene));
  await opening;
  await assert.rejects(s.execute("  "),/Enter a move/);
  assert.equal((await s.reset()).parts[0].text,"Again.");
  assert.equal(calls.length,2);
  const before=s.snapshot();
  await assert.rejects(s.execute("jump"));
  assert.deepEqual(s.snapshot(),before);
});

test("a still shows the held frame, the loop entrance or the author's chosen moment",()=>{
  const clip=webm();
  assert.equal(stillFrameTime(clip,{}),0.5);
  assert.equal(stillFrameTime(clip,{loopStart:0}),0);
  assert.equal(stillFrameTime(clip,{loopStart:0.5}),0.5);
  assert.equal(stillFrameTime(clip,{loopStart:0.5,stillAt:0}),0);
  assert.equal(stillFrameTime(clip,{stillAt:0.499}),0);
  assert.equal(stillFrameTime(clip,{loopStart:0,stillAt:0.999}),0.5);
});

test("only authorized captions and media reach the host, including videos and undo",async()=>{
  const bytes=webm();
  const images=["tide.webm","map.webp","hidden.webp"].map((file,i)=>({
    file,kind:i ? "handout" : "location",description:"Private image selection "+i,
  }));
  const assets=new Map(images.map(({file},i)=>[file,{bytes,...(i ? {caption:"Public clue "+i} : {loopStart:0.1,stillAt:0})}]));
  const art={theme:"journal",images,assets,reverseViews:[]};
  const illustrated={...scene,exits:[],visibleObjects:[],inventory:[],image:"tide.webm"};
  const {session:s,calls}=scripted({...adventure,art,coverBytes:Buffer.from("cover")},
    answer("Welcome.",illustrated,{handout:null,newlySolved:[]}),
    answer("Here it is.",null,{handout:"map.webp",newlySolved:["Find the map"]}));
  const cover=s.getPlayerView().illustration.ref;
  assert.equal(await new Response((await s.openMedia(cover)).body).text(),"cover");
  const host=thinkingHost(s);
  await host.start();
  const front=host.view().location.illustration;
  assert.equal(front.kind,"video");
  assert.equal(front.loopStart,0.1);
  assert.equal(front.stillAt,0);
  assert.doesNotMatch(calls[0],/stillAt|stillTimes/);
  assert.equal(front.caption,undefined);
  assert.equal((await s.openMedia(front.ref)).contentType,"video/webm");
  await assert.rejects(s.openMedia(cover),/unavailable/);
  await assert.rejects(s.openMedia("hidden.webp"),/unavailable/);
  const reply=await host.input("read");
  assert.match(reply.text,/Public clue 1/);
  assert.match(calls[0],/Private image selection/);
  assert.doesNotMatch(JSON.stringify([reply,host.view(),s.getTranscript()]),/Private|hidden|Public clue 2|map.webp/);
  const map=s.getTranscript()[1].parts[1].illustration;
  assert.equal((await s.openMedia(map.ref)).contentType,"image/webp");
  assert.deepEqual(host.view().solvedPuzzles,["Find the map"]);
  const saved=s.snapshot();
  await host.input(":undo");
  await assert.rejects(s.openMedia(map.ref),/unavailable/);
  s.restore(saved);
  assert.equal(s.getTranscript()[1].parts[1].text,"Public clue 1");
  assert.equal(calls.length,2);
});

test("background continuity survives a move while audio permissions rotate",async()=>{
  const list=["ambience","event"].map(kind=>({kind,file:kind+".mp3",description:"Private "+kind}));
  const effects={list,clips:new Map(list.map(item=>[item.file,{...item,bytes:Buffer.from(item.kind)}]))};
  const {session:s,calls}=scripted({...adventure,effects},
    answer("At the pier.",scene,{effects:{ambience:"ambience.mp3"}}),
    answer("Splash.",null,{effects:{event:"event.mp3"}}));
  await s.start();
  const before=s.getPlayerView().ambience;
  const result=await s.execute("drop the stone");
  const after=s.getPlayerView().ambience;
  assert.equal(before.key,after.key);
  assert.notEqual(before.ref,after.ref);
  assert.doesNotMatch(JSON.stringify([before,after,result]),/Private|mp3/);
  await assert.rejects(s.openMedia(before.ref),/unavailable/);
  assert.equal(await new Response((await s.openMedia(after.ref)).body).text(),"ambience");
  assert.equal(await new Response((await s.openMedia(result.soundEffect)).body).text(),"event");
  assert.equal(calls.length,2);
});

test("terminal audio continues across redraws and stops on exit without repeating narration",async()=>{
  const fetched=[], started=[], playing=new Set();
  const media=makePresenter({
    async openMedia(ref) {
      fetched.push(ref);
      return new Response(ref);
    },
  },{channels:{ambience:true,event:true,voice:true},mixer:{
    start(channel,data) { playing.add(channel); started.push([channel,data.toString()]); },
    stop(channel) { playing.delete(channel); },
    has(channel) { return playing.has(channel); },
    close() { playing.clear(); },
  }});
  const view={ambience:{key:"rain",ref:"first"}};
  await media.prepare(null,{narration:"speech",soundEffect:"thud"},view);
  media.onPresented();
  media.onPresented();
  await setImmediate();
  assert.deepEqual(started,[["ambience","first"],["event","thud"],["voice","speech"]]);
  await media.prepare(null,{}, {ambience:{key:"rain",ref:"next"}});
  media.onPresented();
  assert.deepEqual([...playing],["ambience"]);
  assert.equal(started.length,3);
  assert.deepEqual(fetched,["first","thud","speech"]);
  media.close();
  assert.equal(playing.size,0);
});

test("Thinking credits the toolkit on the ANSI title with or without a picture",async()=>{
  for (const picture of [undefined,(columns,rows)=>pictureRows(Buffer.alloc(80*40*3,123),columns,rows)]) {
    const {session,calls}=scripted(adventure,answer("Welcome.",scene));
    const host=thinkingHost(session,{picture,prepare:async()=>{}});
    assert.equal(host.openingMessage,"The Game Master is getting ready…");
    for (const height of [12,40]) {
      const rows=titleScreen(host.view(),90,height,host.picture,host.titleCredit)
        .split("\r\n").map(row=>plain(row).trim());
      assert.ok(rows.length<=height);
      assert.equal(rows.filter(row=>row==="Made with AI Adventure Kit").length,1);
      assert.equal(rows.some(row=>row.includes("▀")),Boolean(picture));
      assert.deepEqual(rows.slice(-2),["","Press Enter to begin."]);
    }
    assert.equal(calls.length,0);
    assert.doesNotMatch((await host.start()).text,/Made with/);
  }
});

test("the terminal offers commands as soon as an adventure ends",async()=>{
  for (const [outcome,heading] of [["won","Victory!"],["lost","Defeat."]]) {
    const {session,calls}=scripted(adventure,answer("Welcome.",scene),answer("Done.",null,{outcome}),
      answer("Done.",null,{outcome}),answer("Welcome.",scene),answer("Done.",null,{outcome}));
    const host=thinkingHost(session);
    await host.start();
    const ending=await host.input("sail");
    assert.ok(ending.text.endsWith(heading+" Type :undo, :restart or :quit."));
    assert.equal(calls.length,2);
    await host.input("undo");
    assert.equal(host.view().turn,0);
    await host.input("sail");
    let openings=0;
    const restart=host.input("Restart",()=>{openings++;});
    assert.equal(openings,1);
    assert.match((await restart).text,/Welcome/);
    await host.input("sail");
    assert.equal(await host.input("quit"),null);
    assert.equal(calls.length,5);
  }
});

test("only restart commands signal a new opening during play",async()=>{
  const {session}=scripted(adventure,answer("Welcome.",scene),answer("You pause."),answer("Back again.",scene));
  const host=thinkingHost(session);
  await host.start();
  let openings=0;
  const signal=()=>{openings++;};
  assert.match((await host.input("restart",signal)).text,/You pause/);
  assert.equal(openings,0);
  const restart=host.input(" :Restart ",signal);
  assert.equal(openings,1);
  assert.match((await restart).text,/Back again/);
});

test("terminal controls stay local, even when prose matches a control name",async()=>{
  const {session,calls}=scripted(adventure,answer("Welcome.",scene),answer("A buoy rocks."));
  const host=thinkingHost(session);
  const opening=await host.start();
  assert.match(opening.text,/Dock/);
  assert.equal(opening.besideScene.text,"Welcome.");
  await host.input(":save");
  assert.equal((await host.input("look")).text,"A buoy rocks.");
  await host.input(":restore");
  assert.equal(host.view().turn,0);
  assert.match((await host.input(":scene")).text,/South/);
  assert.equal(await host.input(":quit"),null);
  assert.equal(calls.length,2);
  const rgb=Buffer.alloc(80*40*3,123);
  assert.equal(pictureRows(rgb,20,4).length,4);
  assert.match(pictureRows(rgb,20,4)[0],/38;2;123;123;123m|38;2;123;123;123;48/);
});
