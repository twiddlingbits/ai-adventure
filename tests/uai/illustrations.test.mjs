import assert from "node:assert/strict";
import { test } from "node:test";
import { engine } from "../../api/engine.ts";
import { webm } from "../fixtures/webm-fixture.mjs";

const scene = {location:"Harbor", description:"The tide is coming in.", image:"harbor.webm",
  inventory:[], visibleObjects:[{name:"Bell", image:"bell.webp"}], objective:"Sail.",
  exits:[{label:"North", marker:null}], optionalObjectives:[]};
const manifest = {theme:"journal", images:[
  {kind:"location",file:"harbor.webm",description:"Private. Choose this for high tide."},
  {kind:"object",file:"bell.webp",description:"Private brass bell.",caption:"An old bell."},
  {kind:"handout",file:"chart.webp",description:"Private chart.",caption:"Follow the red line."},
]};
const webp = Buffer.from("RIFF....WEBP........","latin1");
webp.writeUInt32LE(webp.length-8,4);

function source(overrides = {}) {
  const resources = {"draft/module.aak.md":"---\nid: harbor\ntitle: Harbor\n---\nPrivate directions.",
    "draft/images/images.json":JSON.stringify(manifest),"draft/images/harbor.webm":webm(),
    "draft/images/chart.webp":webp,"draft/images/bell.webp":webp,...overrides};
  return {entry:"draft/module.aak.md", async read(path) {
    const bytes = resources[path];
    if (bytes instanceof Error) throw bytes;
    if (bytes == null) throw Object.assign(Error("Missing "+path),{code:"ENOENT"});
    return new Uint8Array(Buffer.from(bytes));
  }};
}
function services(requests) {
  return {async callLanguageModel({instructions,input}) {
    assert.match(instructions,/visibleObjects/);
    assert.doesNotMatch(instructions,/preview_edits/);
    const frame = JSON.parse(input);
    requests.push(frame);
    assert.equal(frame.images.length,3);
    assert.match(frame.images[0].description,/Private/);
    return JSON.stringify({reply:"You hear the surf.", edits:[], outcome:"playing",
      scene:frame.phase==="start"?scene:null,
      handout:frame.command==="read chart"?"chart.webp":null,
      examined:frame.command==="Examine Bell"?"bell.webp":null,
      newlySolved:frame.command==="read chart"?["Read the chart"]:[]});
  }};
}
const line = text => ({kind:"line",text});
const signal = () => new AbortController().signal;

test("scene video, examined detail and handout are scoped to a position",async () => {
  const calls = [];
  const create = () => engine.createSession(source(),services(calls));
  const session = await create();
  const opening = await session.start();
  const view = session.getPlayerView();
  const {ref,kind} = view.illustration;
  assert.equal(kind,"video");
  assert.equal(view.exits[0].command,'Go via "North"');
  assert.deepEqual(session.getPlayerView(),view);
  const video = await session.openMedia(ref,signal());
  assert.equal(video.contentType,"video/webm");
  const bytes = Buffer.from(await new Response(video.body).arrayBuffer());
  assert.ok(bytes.length);
  assert.doesNotMatch(bytes.toString("latin1"),/Private title/);
  await assert.rejects(session.openMedia("chart.webp",signal()),/unavailable/);
  await assert.rejects(session.openMedia(ref,AbortSignal.abort()),{name:"AbortError"});
  const stop = new AbortController();
  const cancelled = await session.openMedia(ref,stop.signal);
  stop.abort();
  await assert.rejects(cancelled.body.getReader().read(),{name:"AbortError"});
  const stale = await session.openMedia(ref,signal());
  const detail = await session.submit(line(view.visibleObjects[0].command));
  assert.equal(detail.parts[1].text,"An old bell.");
  assert.equal(detail.parts[1].illustration.kind,"image");
  await assert.rejects(stale.body.getReader().read(),{name:"AbortError"});
  await assert.rejects(session.openMedia(ref,signal()),/unavailable/);
  const result = await session.submit(line("read chart"));
  assert.equal(result.parts[1].role,"handout");
  assert.equal(result.parts[1].text,"Follow the red line.");
  assert.doesNotMatch(JSON.stringify([view,opening,detail,result]),/Private|\.webp|\.webm|newlySolved/);
  const save = JSON.parse(JSON.stringify(session.snapshot()));
  assert.ok(!JSON.stringify(save).includes(result.parts[1].illustration.ref));
  const next = await create();
  const restored = next.restore(save);
  assert.equal(calls.length,3);
  await assert.rejects(next.openMedia(result.parts[1].illustration.ref,signal()),/unavailable/);
  const chart = await next.openMedia(restored.parts[1].illustration.ref,signal());
  assert.equal(chart.contentType,"image/webp");
  assert.deepEqual(Buffer.from(await new Response(chart.body).arrayBuffer()),webp);
  await next.submit(line("look"));
  assert.deepEqual(calls.at(-1).puzzlesSolved,["Read the chart"]);
  // A host reviewing an old handout can reattach its original checkpoint
  // separately, without changing the live position or asking the model.
  const review = await create();
  const handout = review.restore(save).parts[1];
  const reviewed = await review.openMedia(handout.illustration.ref,signal());
  assert.deepEqual(Buffer.from(await new Response(reviewed.body).arrayBuffer()),webp);
  assert.equal(next.getPlayerView().turn,3);
  assert.equal(calls.length,4);
  review.close();
  const pending = await next.openMedia(next.getPlayerView().illustration.ref,signal());
  next.close();
  await assert.rejects(pending.body.getReader().read(),{name:"AbortError"});
  const changed = await engine.createSession(source({"draft/images/chart.webp":Buffer.from(webp).fill(1,17)}),services(calls));
  assert.throws(()=>changed.restore(save),/checkpoint/);
  session.close();
});

test("only absence of the optional manifest allows text-only fallback",async () => {
  const load = overrides => engine.createSession(source(overrides),services([]));
  const path = "draft/images/images.json";
  assert.equal((await load({[path]:null})).openMedia,undefined);
  await assert.rejects(load({[path]:Error("Access denied")}),/Access denied/);
  await assert.rejects(load({[path]:"{}"}),/theme/);
  const damaged = Buffer.from(JSON.stringify(manifest));
  damaged[damaged.indexOf("Private")] = 0xff;
  await assert.rejects(load({[path]:damaged}),/utf-?8/i);
  await assert.rejects(load({"draft/images/harbor.webm":null}),/Missing/);
  await assert.rejects(load({[path]:JSON.stringify(manifest).replace("chart.webp","../secret.webp")}),/filename/);
  await assert.rejects(load({"draft/images/harbor.webm":webm({audio:true})}),/WebM/);
});

test("picture commands and earned handout routes survive cold restore without sharing authority",async t=>{
  const art = structuredClone(manifest);
  art.images[2].exitMarkers = [{from:"harbor.webm",marker:"north",x:55,y:70}];
  art.images.push({kind:"reverse",file:"back.webp",caption:"Behind you.",from:["harbor.webm"],
    exitMarkers:[{marker:"north",x:20,y:25}],objectTargets:[{image:"bell.webp",x:8,y:9,width:15,height:16}]});
  const pier = {...scene,exits:[{label:"North",marker:"north"}],inventory:[{name:"Key",image:null}]};
  async function create() {
    const gm = services([]);
    const session = await engine.createSession(source({"draft/images/images.json":JSON.stringify(art),
      "draft/images/back.webp":webp}),{async callLanguageModel(request) {
      const value = JSON.parse(await gm.callLanguageModel(request));
      const {phase,command} = JSON.parse(request.input);
      if (phase==="start") value.scene = pier;
      if (command==="sail") value.outcome = "won";
      return JSON.stringify(value);
    }});
    t.after(session.close);
    return session;
  }
  const session = await create();
  await session.start();
  const start = session.snapshot(), view = session.getPlayerView();
  assert.deepEqual(view.exitMarkers,[]);
  assert.deepEqual(view.reverseView.exitMarkers,[{exitIndex:0,x:20,y:25}]);
  assert.deepEqual(view.reverseView.objectTargets,[{visibleIndex:0,x:8,y:9,width:15,height:16}]);
  assert.equal((await session.openMedia(view.reverseView.ref,signal())).contentType,"image/webp");
  const [key] = view.inventory, [bell] = view.visibleObjects;
  assert.deepEqual(key.transfer,{label:"Drop",command:"Drop Key"});
  assert.deepEqual(key.useOn,[{section:"visibleObjects",index:0,command:"Use Key on Bell"}]);
  assert.deepEqual(bell.transfer,{label:"Take",command:'Pick up "Bell"'});
  assert.deepEqual(bell.useOn,[{section:"inventory",index:0,command:"Use Bell on Key"}]);
  const chart = (await session.submit(line("read chart"))).parts[1].illustration;
  assert.ok(chart.key);
  for (const command of ["look","wait","listen"]) await session.submit(line(command));
  const cold = await create(), save = session.snapshot();
  cold.restore(save);
  const restored = cold.getPlayerView();
  assert.deepEqual(restored.exitMarkers,[{exitIndex:0,x:55,y:70,handoutKey:chart.key}]);
  assert.deepEqual(restored.solvedPuzzles,["Read the chart"]);
  assert.equal(restored.illustration.key,view.illustration.key);
  assert.notEqual(restored.illustration.ref,view.illustration.ref);
  assert.doesNotMatch(JSON.stringify(restored),/Private|\.(webp|webm)/);
  for (const id of [chart.key,chart.ref,view.illustration.key,view.illustration.ref])
    await assert.rejects(cold.openMedia(id,signal()),/unavailable/);
  save.state.position.handouts = ["bell.webp"];
  assert.throws(()=>cold.restore(save),/checkpoint/);
  cold.restore(start);
  assert.deepEqual(cold.getPlayerView().exitMarkers,[]);
  await cold.submit(line("sail"));
  for (const item of [...cold.getPlayerView().inventory,...cold.getPlayerView().visibleObjects]) {
    assert.equal(item.command,undefined);
    assert.equal(item.transfer,undefined);
    assert.equal(item.useOn,undefined);
  }
});
