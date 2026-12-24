import assert from "node:assert/strict";
import childProcess from "node:child_process";
import {randomUUID} from "node:crypto";
import {mkdirSync, mkdtempSync, rmSync} from "node:fs";
import {syncBuiltinESMExports} from "node:module";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {DatabaseSync} from "node:sqlite";
import test from "node:test";
import {localModel, thinkingModel} from "../../game-server/providers/local-model.mjs";
import {verifiedTransport} from "../../game-server/providers/meter.mjs";
import {browserModels} from "../../game-server/thinking/browser-model.mjs";
import {localGames} from "../../game-server/thinking/session-store.mjs";

const terra = "gpt-6.1-terra", astra = "gpt-6.3-astra";
const env = {OPENAI_API_KEY:"test"};
const body = (model,tier,extra={}) => JSON.stringify({
  model, service_tier:tier, store:false, max_output_tokens:128,
  prompt_cache_options:{mode:"explicit",ttl:"30m"}, ...extra,
});
const usage = {
  input_tokens:3010, output_tokens:100,
  input_tokens_details:{
    cached_tokens:501, cache_write_tokens:1500,
    cache_write_tokens_details:{ttl_30m_tokens:1000,ttl_12h_tokens:500},
  },
};
const reply = (model,tier,counts=usage) => Response.json({model,service_tier:tier,usage:counts});
const hold = (request,input,output,multiplier=1) =>
  Math.ceil(((Buffer.byteLength(request)+2048)*input + JSON.parse(request).max_output_tokens*output)*multiplier);

function ledger(t) {
  const root = mkdtempSync(join(tmpdir(),"thinking-fast-meter-"));
  const directory = join(root,".local-saves");
  mkdirSync(directory);
  // Redirect Git discovery so thinkingModel cannot open the project's ledger.
  const git = t.mock.method(childProcess,"execFileSync",(program,args)=>{
    assert.equal(program,"git");
    assert.deepEqual(args,["rev-parse","--path-format=absolute","--git-common-dir"]);
    return join(root,".git")+"\n";
  });
  syncBuiltinESMExports();
  const handles = [];
  t.after(()=>{
    git.mock.restore();
    syncBuiltinESMExports();
    for (const handle of handles) handle.close();
    rmSync(root,{recursive:true});
  });
  const db = new DatabaseSync(join(directory,"openai.sqlite"));
  handles.push(db);
  db.exec("CREATE TABLE meter(id INTEGER PRIMARY KEY, spent INTEGER); INSERT INTO meter VALUES(1,9184259),(5,10000000)");
  return {
    db,
    open(model,trial) {
      const meter = thinkingModel(env,model,trial);
      handles.push(meter);
      return meter;
    },
    classic() {
      const meter = localModel(env,terra,directory);
      handles.push(meter);
      return meter;
    },
  };
}

test("Thinking reserves Fast rates only for Fast requests and settles the reported tier",async t=>{
  const {open} = ledger(t);
  let receiptTier, meter, expectedHold;
  t.mock.method(globalThis,"fetch",async (_url,{body:sent})=>{
    assert.equal(Math.round(meter.total()*1e6),expectedHold);
    return reply(JSON.parse(sent).model,receiptTier);
  });
  for (const [model,input,output,standard,fast] of [
    [terra,2.5,5,4035,8069],
    [astra,20,40,32273,64545],
  ]) {
    meter = open(model,"04C-play");
    assert.equal(meter.limit,5);
    for (const [wanted,served,cost] of [
      ["default","default",standard], ["fast","fast",fast], ["fast","default",standard],
    ]) {
      receiptTier = served;
      const request = body(model,wanted);
      const before = Math.round(meter.total()*1e6);
      expectedHold = before + hold(request,input,output,wanted === "fast" ? 2 : 1);
      const entries = [];
      await verifiedTransport(meter,entry=>entries.push(entry))(request);
      assert.equal(entries.length,1);
      assert.equal(entries[0].tier,served);
      assert.equal(entries[0].micros,cost);
      assert.equal(meter.total(),(before+cost)/1e6);
    }
  }
});

test("a local opening and its repair settle independently, with no second charge for a retry",async t=>{
  const {db,open} = ledger(t);
  const dir = mkdtempSync(join(tmpdir(),"thinking-start-meter-"));
  const story = {id:"ferry",hash:"first",title:"Ferry",module:"A ferry arrives. Keep the captain’s secret."};
  const provider = browserModels("terra-high",open);
  let games = localGames(dir,[story],provider);
  t.after(()=>{ games.close(); rmSync(dir,{recursive:true}); });
  const calls = [];
  t.mock.method(globalThis,"fetch",async (_url,{body})=>{
    calls.push({body,held:Math.round(provider.meter.total()*1e6)});
    const invalid = calls.length === 1;
    const text = JSON.stringify({reply:invalid ? "Rejected draft" : "A ferry arrives.",outcome:"playing",edits:[],
      scene:invalid ? null : {location:"Dock",description:"A boat.",exits:[],inventory:[],objective:"Cross",optionalObjectives:[]}});
    return Response.json({model:terra,service_tier:invalid ? "fast" : "default",status:"completed",
      usage:calls.length <= 2 ? usage : undefined,output:[{type:"message",role:"assistant",content:[{type:"output_text",text}]}]});
  });
  const {token,data} = games.open();
  const start = {id:randomUUID(),action:"start",revision:data.revision,story:story.id,fast:true};
  const accepted = await games.act(token,start);
  assert.equal(accepted.game.opening,"A ferry arrives.");
  assert.deepEqual(await games.act(token,start),accepted);
  assert.equal(calls.length,2);
  assert.equal(calls[0].held,hold(calls[0].body,2.5,5,2));
  assert.equal(calls[1].held,8069+hold(calls[1].body,2.5,5,2));
  assert.equal(provider.meter.total(),(8069+4035)/1e6);

  const uncertain = {...start,id:randomUUID(),revision:accepted.revision};
  assert.deepEqual(await games.act(token,uncertain),{error:"unverified"});
  assert.equal(provider.meter.total(),calls[2].held/1e6);
  games.close();
  games = localGames(dir,[story],provider);
  assert.deepEqual(await games.act(token,uncertain),{error:"unverified"});
  assert.deepEqual(games.open(token).data,accepted);
  db.prepare("UPDATE meter SET spent=? WHERE id=4").run(5_000_000);
  assert.deepEqual(await games.act(token,{...uncertain,id:randomUUID()}),{error:"budget"});
  assert.deepEqual(games.open(token).data,accepted);
  const other = games.open();
  assert.deepEqual(await games.act(other.token,{...start,revision:other.data.revision}),{error:"budget"});
  assert.deepEqual(games.open(other.token).data,other.data);
  assert.equal(calls.length,3);
});

test("04G has a separate shared $3 cap and rejects a Fast hold that will not fit",async t=>{
  const {db,open} = ledger(t);
  const a = open(terra,"04G"), b = open(astra,"04G");
  assert.equal(a.limit,3);
  assert.equal(b.limit,3);
  const send = t.mock.method(globalThis,"fetch",async (_url,{body:sent})=>{
    const request = JSON.parse(sent);
    const reserved = hold(sent,2.5,5,2);
    assert.equal(b.total(),reserved/1e6);
    return reply(request.model,request.service_tier);
  });
  await verifiedTransport(a,()=>{})(body(terra,"fast"));
  assert.equal(b.total(),0.008069);
  const standard = body(terra,"default");
  const room = hold(standard,2.5,5);
  db.prepare("UPDATE meter SET spent=? WHERE id=6").run(3_000_000-room);
  await assert.rejects(a.transport()(body(terra,"fast")), {category:"gateway"});
  assert.equal(send.mock.callCount(),1);
  assert.equal(b.total(),(3_000_000-room)/1e6);
  send.mock.mockImplementation(async ()=>{
    assert.equal(b.total(),3);
    return reply(terra,"default");
  });
  await verifiedTransport(a,()=>{})(standard);
  assert.deepEqual(db.prepare("SELECT id, spent FROM meter ORDER BY id").all().map(row=>[row.id,row.spent]),
    [[1,9184259],[5,10000000],[6,3_000_000-room+4035]]);
});

test("Fast is gated to the two Thinking trials and denied requests spend nothing",async t=>{
  const {open,classic} = ledger(t);
  const send = t.mock.method(globalThis,"fetch",async ()=>assert.fail("Disallowed request reached transport"));
  for (const meter of [classic(),open(terra,"04B"),open(terra,"04C"),open(terra,"04D")]) {
    const before = meter.total();
    await assert.rejects(meter.transport()(body(terra,"fast")), {category:"invalid_reply"});
    assert.equal(meter.total(),before);
  }
  const meter = open(terra,"04G");
  for (const request of [
    body(terra,"priority"),body(terra,"ultrafast"),body(astra,"fast"),
    body(terra,"fast",{store:true}),body(terra,"fast",{max_output_tokens:1025}),
  ]) await assert.rejects(meter.transport()(request), {category:"invalid_reply"});
  assert.equal(meter.total(),0);
  assert.equal(send.mock.callCount(),0);
});

test("invalid receipts keep the full tier reservation and cannot release a turn",async t=>{
  const {open} = ledger(t);
  const meter = open(terra,"04G");
  let result;
  t.mock.method(globalThis,"fetch",async ()=>result);
  for (const [wanted,response] of [
    ["default",reply(terra,"fast")], ["fast",reply(terra,undefined)], ["fast",reply(terra,"ultrafast")],
    ["fast",reply(astra,"fast")], ["fast",reply(terra,"fast",{...usage,output_tokens:129})],
    ["fast",reply(terra,"fast",{...usage,input_tokens_details:undefined})],
  ]) {
    result = response;
    const request = body(terra,wanted);
    const reserved = hold(request,2.5,5,wanted === "fast" ? 2 : 1);
    const before = Math.round(meter.total()*1e6);
    const entries = [];
    await assert.rejects(verifiedTransport(meter,entry=>entries.push(entry))(request), /Unverified receipt/);
    assert.equal(entries.length,1);
    assert.equal(entries[0].reserved,true);
    assert.equal(entries[0].micros,reserved);
    assert.equal(meter.total(),(before+reserved)/1e6);
  }
});
