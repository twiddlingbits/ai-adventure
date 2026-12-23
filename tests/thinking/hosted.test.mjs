import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { memoryStore, SESSION_TTL_MS } from "../../backend/classic/storage/index.ts";
import { createThinkingHandler } from "../../backend/thinking/hosted.mjs";
import { fixtureStory } from "../../backend/thinking/story-modules.mjs";

const bees = fixtureStory("bees");
const classicCovers = {cave:"cave.webp"};
const page = "last-entry.webp";
const proposal = {reply:"You read the page.", outcome:"playing", edits:[{write:"PRIVATE NOTE"}], scene:null, handout:page};
const request = (view, action, extra = {}) => ({action, revision:view.revision, id:randomUUID(), ...extra});
const path = "https://example.test/api/thinking";
const key = "fake-offline-test-key";

function setup(t, {store = memoryStore(), reserve = async () => true, answer = () => proposal} = {}) {
  const calls = [];
  t.mock.method(globalThis,"fetch",async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({url,options,body});
    const text = JSON.stringify(await answer(body));
    return Response.json({status:"completed",output:[
      {type:"message",role:"assistant",content:[{type:"output_text",text}]},
    ]});
  });
  const handler = (stories = [bees]) => createThinkingHandler({stories,classicCovers,store,reserve,apiKey:key});
  const handle = handler();
  async function open(cookie = "") {
    const response = await handle(new Request(path,{headers:{cookie}}));
    const set = response.headers.get("set-cookie");
    assert.match(set,/^__Secure-thinking=[a-f0-9-]+; Path=\/api\/thinking; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/);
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
  const {handler,start,get,post,calls} = setup(t);
  const {cookie,first,begin} = await start();
  const other = await start();
  assert.notEqual(other.cookie,cookie);
  assert.deepEqual(first,await post(cookie,begin));
  assert.deepEqual(first.stories.map(s=>s.id),["bees"]);
  assert.equal(first.game.scene.image,"kitchen.webp");
  const file = "?story=bees&file=";
  const kitchen = await get(cookie,file+"kitchen.webp");
  assert.equal(kitchen.headers.get("content-type"),"image/webp");
  assert.match(kitchen.headers.get("cache-control"),/no-store/);
  assert.deepEqual(Buffer.from(await kitchen.arrayBuffer()),bees.art.assets.get("kitchen.webp").bytes);
  for (const query of [file+page,file+"../module.md",file+"kitchen.webp&story=bees","?story=other&file=kitchen.webp"])
    assert.equal((await get(cookie,query)).status,404);
  assert.equal(calls.length,0);
  const move = request(first,"move",{text:"Read the book"});
  const read = await post(cookie,move);
  assert.equal(read.game.history[0].handout,page);
  assert.doesNotMatch(JSON.stringify(read),/PRIVATE NOTE|Private directions|assets|fake-offline-test-key/);
  const resumed = await (await get(cookie,"",handler())).json();
  assert.deepEqual(resumed.classicCovers,classicCovers);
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
  assert.equal(calls.length,1);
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
    request(first,"start",{story:"bell"}),{...begin,playerName:"other"}])
    assert.equal((await post(cookie,data)).error,"invalid");
  assert.equal((await post(cookie,{...move,revision:begin.revision})).error,"stale");
  assert.equal((await post("",move)).error,"expired");
  now += SESSION_TTL_MS+1;
  assert.equal((await post(cookie,move)).error,"expired");
  assert.equal((await get(cookie,"?story=bees&file=kitchen.webp")).status,404);
  const fresh = await open(cookie);
  assert.notEqual(fresh.cookie,cookie);
  assert.equal(fresh.view.game,null);
  assert.equal(calls.length,0);
  assert.equal(reservations,0);
});

test("each paid attempt and repair needs a reservation, denied repairs leave the move retryable",async t => {
  let reservations = 0;
  const {start,open,post,calls} = setup(t,{
    reserve:()=>![1,3].includes(++reservations),
    answer:body=>body.input.length === 3 ? {...proposal,edits:[{find:"absent",replace:"fixed"}]} : proposal,
  });
  const {cookie,first} = await start();
  const move = request(first,"move",{model:"terra-high",fast:false,text:"read"});
  assert.deepEqual(await post(cookie,move),{error:"budget"});
  assert.equal(calls.length,0);
  assert.deepEqual(await post(cookie,move),{error:"budget"});
  assert.equal(calls.length,1);
  assert.equal((await open(cookie)).view.revision,first.revision);
  const read = await post(cookie,move);
  assert.deepEqual(await post(cookie,move),read);
  assert.equal((await post(cookie,{...move,fast:true})).error,"invalid");
  assert.equal(read.game.history.length,1);
  assert.equal(reservations,5);
  assert.equal(calls.length,3);
  for (const {body} of calls) {
    assert.equal(body.model,"gpt-6.1-terra");
    assert.equal(body.reasoning.effort,"high");
    assert.equal(body.service_tier,"default");
  }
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
  assert.equal(calls.length,2);
});

test("a lost acknowledgement after a commit recovers the receipt without paying again",async t => {
  const db = memoryStore();
  let disconnect = false;
  const store = {
    async update(key,change) {
      const result = await db.update(key,change);
      if (disconnect && result?.game?.history?.length) {
        disconnect = false;
        throw Error("Connection lost after commit");
      }
      return result;
    },
  };
  const {start,post,calls} = setup(t,{store});
  const {cookie,first} = await start();
  const move = request(first,"move",{text:"Read the book"});
  disconnect = true;
  const read = await post(cookie,move);
  assert.equal(disconnect,false);
  assert.equal(read.game.history.length,1);
  assert.deepEqual(await post(cookie,move),read);
  assert.equal(calls.length,1);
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
  now += 151000;
  const restart = await post(cookie,request(first,"start",{story:"bees"}),handler());
  assert.notEqual(restart.revision,first.revision);
  finish.resolve();
  assert.deepEqual(await pending,{error:"stale"});
  assert.deepEqual((await open(cookie)).view.game,restart.game);
});
