import assert from "node:assert/strict";
import test from "node:test";
import { randomUUID } from "node:crypto";
import { memoryStore } from "../../game-server/storage/index.ts";
import { thinkingHandler } from "../../game-server/thinking/hosted.mjs";
import { browserActions } from "../../game-server/thinking/session-actions.mjs";
import { pictureResponse } from "../../game-server/thinking/picture-response.mjs";
import { webm } from "./webm-fixture.mjs";

const bytes = webm();
const file = "tide.webm";

test("single ranges support open ends, suffixes, stale validators and empty intervals",async()=>{
  const get = fields=>pictureResponse(bytes,file,new Headers(fields));
  const full = get({});
  assert.equal(full.headers.get("content-type"),"video/webm");
  assert.equal(full.headers.get("content-length"),String(bytes.length));
  assert.deepEqual(Buffer.from(await full.arrayBuffer()),bytes);
  const tag = full.headers.get("etag");
  for (const [range,start,end] of [["bytes=0-1",0,2],["bytes=2-",2,bytes.length],
    ["bytes=-5",bytes.length-5,bytes.length],["bytes=10-99999",10,bytes.length]]) {
    const res = get({range,"if-range":tag});
    assert.equal(res.status,206);
    assert.equal(res.headers.get("content-range"),"bytes "+start+"-"+(end-1)+"/"+bytes.length);
    assert.equal(res.headers.get("content-length"),String(end-start));
    assert.deepEqual(Buffer.from(await res.arrayBuffer()),bytes.subarray(start,end));
  }
  for (const range of ["bytes=99-1","bytes=-0","bytes="+bytes.length+"-"]) {
    const res = get({range});
    assert.equal(res.status,416);
    assert.equal(res.headers.get("content-range"),"bytes */"+bytes.length);
    assert.equal(res.body,null);
  }
  assert.equal(get({range:"bytes=0-3","if-range":'"stale"'}).status,200);
  assert.equal(get({range:"bytes=1-2,5-6"}).status,200);
  assert.equal(get({"if-none-match":"W/"+tag}).status,304);
  assert.notEqual(pictureResponse(webm({title:"changed"}),file,new Headers()).headers.get("etag"),tag);
});

test("loop times follow picture authorization across views and surviving history",()=>{
  const assets = new Map(Object.entries({
    [file]:0,"back.webm":0.1,"boat.webm":0.2,"key.webm":0.3,"chart.webm":0.4,
    "compass.webm":0.5,"secret.webm":0.6,"once.webm":undefined,
  }).map(([name,loopStart])=>[name,{bytes,loopStart}]));
  const art = {theme:"journal",assets,reverseViews:[{file:"back.webm",from:[file],whenVisible:"boat.webm"}]};
  const story = {id:"tide",title:"Tide",hash:"abc",art};
  const {view,picture} = browserActions([story],{name:"test"});
  const scene = {image:file,exits:[],visibleObjects:[{image:"boat.webm"}],
    inventory:[{image:"key.webm"},{image:"once.webm"}]};
  const state = {scene,history:[{handout:"chart.webm"},{examined:{image:"compass.webm"}}],checkpoints:[]};
  const saved = {id:story.id,hash:story.hash,state};
  const game = ()=>view("revision",saved).game;
  assert.deepEqual(game().loopStarts,{[file]:0,"back.webm":0.1,"boat.webm":0.2,"key.webm":0.3,
    "chart.webm":0.4,"compass.webm":0.5});
  assert.doesNotMatch(JSON.stringify(game()),/secret|locationLoop/);
  assert.equal(picture(saved,story.id,"once.webm"),bytes);
  scene.visibleObjects = [];
  state.history = [];
  assert.deepEqual(game().loopStarts,{[file]:0,"key.webm":0.3});
  for (const hidden of ["secret.webm","back.webm","boat.webm","chart.webm","compass.webm"])
    assert.equal(picture(saved,story.id,hidden),undefined);
});

test("an ETag or range never bypasses the current saved view",async()=>{
  const scene = {location:"Dock",description:"Rising water.",objective:"Cross",optionalObjectives:[],
    image:file,exits:[],visibleObjects:[],inventory:[]};
  const images = [{file,kind:"location",description:"Private tide"}];
  const art = {theme:"journal",images,reverseViews:[],assets:new Map([[file,{bytes,loopStart:0.5,exitMarkers:[],objectTargets:[]}]])};
  const story = {id:"tide",title:"Tide",hash:"abc",module:"A river.",art};
  const provider = {name:"test",respond:()=>async frame=>({
    reply:"High water.",memory:null,outcome:"playing",scene:frame.phase==="start" ? scene : {...scene,image:null},
    handout:null,newlySolved:[],
  })};
  const handle = thinkingHandler({stories:[story],provider,store:memoryStore()});
  const url = "https://example.test/api/thinking";
  const visit = await handle(new Request(url));
  const cookie = visit.headers.get("set-cookie").split(";")[0];
  const get = headers=>handle(new Request(url+"?story=tide&file="+file,{headers:{cookie,...headers}}));
  async function act({revision},fields) {
    const res = await handle(new Request(url,{method:"POST",headers:{cookie,origin:"https://example.test",
      "content-type":"application/json"},body:JSON.stringify({revision,id:randomUUID(),...fields})}));
    return res.json();
  }
  assert.equal((await get({range:"bytes=0-1"})).status,404);
  const first = await act(await visit.json(),{action:"start",story:"tide"});
  assert.equal(first.game.scene.image,file);
  assert.deepEqual(first.game.loopStarts,{[file]:0.5});
  assert.doesNotMatch(JSON.stringify(first),/Private tide/);
  const response = await get({range:"bytes=0-3"});
  assert.equal(response.status,206);
  assert.match(response.headers.get("cache-control"),/private, no-cache/);
  assert.equal(response.headers.get("vary"),"Cookie");
  const match = {"if-none-match":response.headers.get("etag")};
  assert.equal((await get(match)).status,304);
  assert.equal((await get({...match,cookie:""})).status,404);
  const second = await act(first,{action:"move",text:"Leave"});
  assert.equal(second.game.scene.image,null);
  assert.ok(!Object.hasOwn(second.game,"loopStarts"));
  const gone = await get({...match,range:"bytes=0-1"});
  assert.equal(gone.status,404);
  assert.equal(gone.headers.has("etag"),false);
  assert.deepEqual((await act(second,{action:"undo"})).game.loopStarts,{[file]:0.5});
  assert.equal((await get(match)).status,304);
});
