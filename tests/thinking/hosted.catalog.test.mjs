import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { memoryStore, SESSION_TTL_MS } from "../../game-server/storage/index.ts";
import { createThinkingHandler } from "../../game-server/thinking/hosted.mjs";
import { fixtureStory } from "../../game-server/thinking/story-modules.mjs";

const bees = fixtureStory("bees");
const page = "last-entry.webp";
const opening = {reply:"Steam curls from the kettle.", outcome:"playing", edits:[{write:"PRIVATE START"}],
  scene:{location:"Kitchen",description:"The kettle whistles.",image:"kitchen.webp",exits:[],inventory:[],
    objective:"Make tea",optionalObjectives:[],visibleObjects:[]}, handout:null,newlySolved:[]};
const proposal = {reply:"You read the page.", outcome:"playing", edits:[{write:"PRIVATE NOTE"}], scene:null, handout:page};
const request = (view, action, extra = {}) => ({action, revision:view.revision, id:randomUUID(), ...extra});
const path = "https://example.test/api/thinking";
const key = "fake-offline-test-key";

const frame = body => JSON.parse(body.input[2].content);

function setup(t, {store = memoryStore(), reserve = async () => true, answer = () => proposal,
  onPlaytest, introduce = () => opening} = {}) {
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({url,options,body});
    const text = JSON.stringify(await (frame(body).phase === "start" ? introduce(body) : answer(body)));
    return Response.json({status:"completed",output:[
      {type:"message",role:"assistant",content:[{type:"output_text",text}]},
    ]});
  });
  const handler = (stories = [bees]) => createThinkingHandler({stories,store,reserve,apiKey:key,onPlaytest});
  const handle = handler();
  async function open(cookie = "") {
    const response = await handle(new Request(path,{headers:{cookie}}));
    const set = response.headers.get("set-cookie");
    assert.match(set,/^__Host-thinking=[a-f0-9-]+; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
    assert.match(response.headers.get("cache-control"),/no-store/);
    return {cookie:set.split(";")[0], view:await response.json()};
  }
  const get = (cookie, query = "", run = handle) => run(new Request(path+query,{headers:{cookie}}));
  const post = async (cookie, value, run = handle) => {
    const response = await run(new Request(path,{method:"POST",headers:{cookie,origin:"https://example.test",
      "content-type":"application/json"},body:JSON.stringify(value)}));
    return response.json();
  };
  const start = async () => {
    const {cookie,view} = await open();
    const begin = request(view,"start",{story:"bees",playerName:" Pat "});
    return {cookie,begin,first:await post(cookie,begin)};
  };
  return {handler,open,start,get,post,calls};
}

test("hosted Thinking exposes only public facts and each guest's own current discoveries",async t => {
  let visits = 0;
  const {handler,start,get,post,calls} = setup(t,{introduce:()=>++visits === 1 ? opening :
    {...opening,reply:"You wait outside.",scene:{...opening.scene,image:null,location:"Outside"}}});
  const {cookie,first,begin} = await start();
  const other = await start();
  assert.notEqual(other.cookie,cookie);
  assert.deepEqual(first,await post(cookie,begin));
  assert.deepEqual(first.stories.map(s=>s.id),["bees"]);
  assert.equal(first.game.opening,opening.reply);
  assert.deepEqual(first.game.history,[]);
  assert.equal(first.game.canUndo,false);
  assert.doesNotMatch(JSON.stringify(first),/PRIVATE START|last-entry|assets|module|notebook/);
  assert.equal(other.first.game.opening,"You wait outside.");
  assert.equal(first.game.scene.image,"kitchen.webp");
  const file = "?story=bees&file=";
  const kitchen = await get(cookie,file+"kitchen.webp");
  assert.equal(kitchen.headers.get("content-type"),"image/webp");
  assert.match(kitchen.headers.get("cache-control"),/no-store/);
  assert.deepEqual(Buffer.from(await kitchen.arrayBuffer()),bees.art.assets.get("kitchen.webp").bytes);
  assert.equal((await get(other.cookie,file+"kitchen.webp")).status,404);
  for (const query of [file+page,file+"../module.md",file+"kitchen.webp&story=bees","?story=other&file=kitchen.webp"])
    assert.equal((await get(cookie,query)).status,404);
  assert.equal(calls.length,2);
  assert.deepEqual(frame(calls[0].body),{phase:"start",playerName:"Pat",scene:null,notebook:"",puzzlesSolved:[],recent:[],ambience:null});
  const move = request(first,"move",{text:"Read the book"});
  const read = await post(cookie,move);
  assert.equal(frame(calls[2].body).opening,opening.reply);
  assert.equal(frame(calls[2].body).notebook,"PRIVATE START");
  assert.equal(read.game.history[0].handout,page);
  assert.doesNotMatch(JSON.stringify(read),/PRIVATE NOTE|Private directions|assets|fake-offline-test-key/);
  const resumed = await (await get(cookie,"",handler())).json();
  assert.deepEqual(resumed.stories,first.stories);
  assert.equal(resumed.stories[0].cover, bees.cover);
  assert.equal(resumed.stories[0].description, bees.description);
  assert.equal(resumed.stories[0].illustrated, true);
  assert.deepEqual(resumed.game,read.game);
  assert.equal((await get(cookie,file+page)).status,200);
  assert.equal((await get(other.cookie,file+page)).status,404);
  assert.equal((await get("",file+page)).status,404);
  const changed = handler([{...bees,hash:"different"}]);
  assert.equal((await get(cookie,file+page,changed)).status,404);
  assert.equal((await post(cookie,request(read,"move",{text:"read"}),changed)).error,"expired");
  const undo = await post(cookie,request(read,"undo"));
  assert.deepEqual(undo.game,first.game);
  assert.deepEqual(await post(cookie,move),undo);
  assert.equal((await get(cookie,file+page)).status,404);
  assert.equal(calls.length,3);
  assert.equal(calls[0].body.model,"gpt-6.3-astra");
  assert.equal(calls[0].body.service_tier,"fast");
  assert.equal(calls[0].body.store,false);
  assert.equal(calls[0].options.headers.Authorization,"Bearer "+key);
  assert.equal(JSON.parse(calls[0].body.input[2].content).playerName,"Pat");
});

test("only validated commands from a current guest can reserve model calls",async t => {
  let now = 0, reservations = 0;
  const {start,get,open,post,calls} = setup(t,{store:memoryStore(()=>now),reserve:()=>++reservations > 0});
  const {cookie,begin,first} = await start();
  const move = request(first,"move",{text:"look"});
  for (const data of [{...move,text:"\0"},{...move,text:"x".repeat(1001)},{...move,fast:"true"},
    {...move,model:"custom"},{...move,extra:1},{...move,text:" ".repeat(9000)},
    request(first,"start",{story:"bell"}),request(first,"start",{story:"bees",model:"custom"}),
    request(first,"start",{story:"bees",text:"start here"}),request(first,"start",{story:"bees",fast:"true"}),
    {...begin,playerName:"other"}])
    assert.equal((await post(cookie,data)).error,"invalid");
  assert.equal((await post(cookie,{...move,revision:begin.revision})).error,"stale");
  assert.equal((await post("",move)).error,"expired");
  now += SESSION_TTL_MS+1;
  assert.equal((await post(cookie,move)).error,"expired");
  assert.equal((await get(cookie,"?story=bees&file=kitchen.webp")).status,404);
  const fresh = await open(cookie);
  assert.notEqual(fresh.cookie,cookie);
  assert.equal(fresh.view.game,null);
  assert.equal(calls.length,1);
  assert.equal(reservations,1);
});

test("each paid attempt and repair needs a reservation, denied repairs leave the move retryable",async t => {
  let reservations = 0;
  const {start,open,post,calls} = setup(t,{
    reserve:()=>![2,4].includes(++reservations),
    answer:body=>body.input.length === 3 ? {...proposal,edits:[{find:"absent",replace:"fixed"}]} : proposal,
  });
  const {cookie,first} = await start();
  const move = request(first,"move",{model:"terra-high",fast:false,text:"read"});
  assert.deepEqual(await post(cookie,move),{error:"budget"});
  assert.equal(calls.length,1);
  assert.deepEqual(await post(cookie,move),{error:"budget"});
  assert.equal(calls.length,2);
  assert.equal((await open(cookie)).view.revision,first.revision);
  const read = await post(cookie,move);
  assert.deepEqual(await post(cookie,move),read);
  assert.equal((await post(cookie,{...move,fast:true})).error,"invalid");
  assert.equal(read.game.history.length,1);
  assert.equal(reservations,6);
  assert.equal(calls.length,4);
  for (const {body} of calls.slice(1)) {
    assert.equal(body.model,"gpt-6.1-terra");
    assert.equal(body.reasoning.effort,"high");
    assert.equal(body.service_tier,"default");
  }
});

test("opening reservations cover repairs and preserve the selected model on retry",async t => {
  let reservations = 0;
  const {open,post,calls} = setup(t,{
    reserve:()=>![1,3].includes(++reservations),
    introduce:body=>body.input.length === 3 ? {...opening,reply:"Rejected draft",scene:null} : opening,
  });
  const {cookie,view} = await open();
  assert.equal(reservations,0);
  const begin = request(view,"start",{story:"bees",model:"terra-high",fast:false});
  assert.deepEqual(await post(cookie,begin),{error:"budget"});
  assert.equal(calls.length,0);
  assert.deepEqual(await post(cookie,begin),{error:"budget"});
  assert.equal(calls.length,1);
  assert.deepEqual((await open(cookie)).view,view);
  const accepted = await post(cookie,begin);
  assert.equal(accepted.game.opening,opening.reply);
  assert.equal(accepted.game.canUndo,false);
  assert.doesNotMatch(JSON.stringify(accepted),/Rejected draft|PRIVATE START/);
  assert.deepEqual(await post(cookie,begin),accepted);
  assert.deepEqual(await post(cookie,{...begin,fast:true}),{error:"invalid"});
  assert.deepEqual(await post(cookie,{...begin,model:"astra"}),{error:"invalid"});
  assert.equal(reservations,5);
  assert.equal(calls.length,3);
  for (const {body} of calls) {
    assert.equal(body.model,"gpt-6.1-terra");
    assert.equal(body.reasoning.effort,"high");
    assert.equal(body.service_tier,"default");
    assert.deepEqual(frame(body),{phase:"start",scene:null,notebook:"",puzzlesSolved:[],recent:[],ambience:null});
  }
});

test("a replacement opening locks the save across workers and only commits after success",async t => {
  const started = Promise.withResolvers(), finish = Promise.withResolvers();
  let attempts = 0;
  const {handler,start,open,get,post,calls} = setup(t,{introduce:async () => {
    if (++attempts === 1) return opening;
    if (attempts === 2) {
      started.resolve();
      await finish.promise;
      throw Error("Private provider details");
    }
    return {...opening,reply:"Another day."};
  }});
  const {cookie,first} = await start();
  const old = await post(cookie,request(first,"move",{text:"Read the book"}));
  const begin = request(old,"start",{story:"bees"});
  const pending = post(cookie,begin);
  await started.promise;
  const pendingSince = Date.now();
  t.mock.method(Date,"now",()=>pendingSince+156_000);
  assert.deepEqual(await post(cookie,begin,handler()),{error:"busy"});
  assert.deepEqual(await post(cookie,request(old,"undo"),handler()),{error:"busy"});
  assert.deepEqual((await open(cookie)).view.game,old.game);
  finish.resolve();
  assert.deepEqual(await pending,{error:"failed"});
  const resumed = await open(cookie);
  assert.equal(resumed.view.revision,old.revision);
  assert.deepEqual(resumed.view.game,old.game);
  assert.equal((await get(cookie,"?story=bees&file="+page)).status,200);
  const after = await post(cookie,begin,handler());
  assert.equal(after.game.opening,"Another day.");
  assert.deepEqual(after.game.history,[]);
  assert.equal(after.game.canUndo,false);
  assert.equal((await get(cookie,"?story=bees&file="+page)).status,404);
  assert.deepEqual(await post(cookie,begin),after);
  assert.equal(calls.length,4);
  assert.deepEqual(frame(calls[3].body),{phase:"start",scene:null,notebook:"",puzzlesSolved:[],recent:[],ambience:null});
});

test("a pending guest move excludes another worker and survives a failed provider request",async t => {
  const started = Promise.withResolvers(), finish = Promise.withResolvers();
  let fail = true;
  const {handler,start,post,calls} = setup(t,{answer:async () => {
    if (!fail) return proposal;
    started.resolve();
    await finish.promise;
    fail = false;
    throw Error("Private upstream response");
  }});
  const {cookie,first} = await start();
  const move = request(first,"move",{text:"read"});
  const pending = post(cookie,move);
  await started.promise;
  assert.deepEqual(await post(cookie,move,handler()),{error:"busy"});
  assert.deepEqual(await post(cookie,request(first,"start",{story:"bees"})),{error:"busy"});
  finish.resolve();
  assert.deepEqual(await pending,{error:"failed"});
  const after = await post(cookie,move,handler());
  assert.equal(after.game.history.length,1);
  assert.deepEqual(await post(cookie,move),after);
  assert.equal(calls.length,3);
});

test("a lost acknowledgement after a commit recovers the receipt without paying again",async t => {
  const db = memoryStore();
  let disconnect = true;
  const store = {
    async update(key,change) {
      const result = await db.update(key,change);
      if (disconnect && result?.game) {
        disconnect = false;
        throw Error("Connection lost after commit");
      }
      return result;
    },
  };
  const {start,post,calls} = setup(t,{store});
  const {cookie,first,begin} = await start();
  assert.equal(disconnect,false);
  assert.equal(first.game.opening,opening.reply);
  assert.deepEqual(await post(cookie,begin),first);
  assert.equal(calls.length,1);
  const move = request(first,"move",{text:"Read the book"});
  disconnect = true;
  const read = await post(cookie,move);
  assert.equal(disconnect,false);
  assert.equal(read.game.history.length,1);
  assert.deepEqual(await post(cookie,move),read);
  assert.equal(calls.length,2);
});

test("an expired claim cannot overwrite a restart from another worker",async t => {
  const started = Promise.withResolvers(), finish = Promise.withResolvers();
  let now = Date.now();
  t.mock.method(Date,"now",()=>now);
  const {handler,start,open,post} = setup(t,{answer:async () => {
    started.resolve();
    await finish.promise;
    return proposal;
  }});
  const {cookie,first} = await start();
  const pending = post(cookie,request(first,"move",{text:"read"}));
  await started.promise;
  now += 286000;
  const restart = await post(cookie,request(first,"start",{story:"bees"}),handler());
  assert.notEqual(restart.revision,first.revision);
  finish.resolve();
  assert.deepEqual(await pending,{error:"stale"});
  assert.deepEqual((await open(cookie)).view.game,restart.game);
});

test("a private host can record GM feedback once without returning it to the player", async t => {
  const events = [];
  const feedback = {issues:["PRIVATE FEEDBACK"], entertainment:[], challenge:[]};
  const {start,post} = setup(t, {onPlaytest:event => events.push(event),
    introduce:() => ({...opening,playtest:feedback})});
  const {cookie,begin,first} = await start();
  assert.ok(first.game);
  assert.doesNotMatch(JSON.stringify(first), /PRIVATE FEEDBACK|PRIVATE START/);
  await post(cookie,begin);
  assert.equal(events.length,1);
  assert.deepEqual(events[0].playtest,feedback);
});
