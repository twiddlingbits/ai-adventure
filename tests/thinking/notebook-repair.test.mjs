import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { metered, verifiedTransport } from "../../game-server/providers/meter.mjs";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
import { loadModule } from "../../game-server/thinking/story-modules.mjs";
import delivery from "../../examples/thinking/the-night-post/tests/delivery.json" with { type: "json" };
import { start, submit, undo } from "../../engine/thinking/session.mjs";

const story = loadModule("post");
const scene = {location:"Post",description:"Night falls.",objective:"Deliver a parcel.",inventory:[],exits:[],optionalObjectives:[]};
const begin = () => start(() => ({reply:"Time to leave.",memory:null,outcome:"playing",scene}));
const request = {id:"7", text:"Deliver it."};
const proposal = (edits, reply = "You present the receipt.", outcome = "playing") => ({reply, edits, outcome, scene:null});
const frame = ({input}) => ({...JSON.parse(input[1].content[0].text), ...JSON.parse(input[2].content)});
function harness(queue) {
  const calls = [], observations = [];
  const respond = gameMaster(story, "fake", body => {
    calls.push(JSON.parse(body));
    const answer = queue.shift();
    if (answer instanceof Error) throw answer;
    if (answer instanceof Response) return answer;
    const text = typeof answer === "string" ? answer : JSON.stringify(answer);
    return Response.json({status:"completed", output:[{type:"message", role:"assistant", content:[{type:"output_text",text}]}]});
  }, {observeBatch: observation => observations.push(observation)});
  return {respond, calls, observations};
}

test("the GM can seed a notebook, repair an opening and see it on the first move", async () => {
  const bad = proposal([{append:"Discard this draft."}], "Premature", "won");
  const good = {...proposal([{append:"The bell is silent."}], "A cart rattles past."),scene};
  const {respond,calls} = harness([bad,good,proposal([{append:"The bell rang."}])]);
  const initial = await start(respond);
  assert.deepEqual(frame(calls[0]),{module:story,phase:"start",scene:null,notebook:"",recent:[]});
  assert.deepEqual(calls[1].input.slice(0,3),calls[0].input);
  assert.deepEqual(initial,{opening:good.reply,memory:"The bell is silent.",scene,outcome:"playing",
    history:[],ids:[],checkpoints:[]});
  assert.equal(undo(initial),initial);
  const next = await submit(initial,{id:"1",text:'{"phase":"start"}'},respond);
  assert.deepEqual(frame(calls[2]),{module:story,phase:"move",command:'{"phase":"start"}',
    opening:good.reply,scene,notebook:initial.memory,recent:[]});
  assert.deepEqual(undo(JSON.parse(JSON.stringify(next))),initial);
  assert.equal(calls.length,3);
});

test("opening validation also protects callers using an offline GM", async () => {
  const good = {reply:"The last cart leaves.",outcome:"playing",scene,memory:null};
  for (const invalid of [{scene:null},{scene:{...scene,notes:"secret"}},{outcome:"lost"},{reply:" "},
    {memory:""},{memory:"x".repeat(8001)},{memory:7},{command:"look"}])
    await assert.rejects(start(()=>({...good,...invalid})),/Invalid Thinking opening/);
  const {respond,calls} = harness([proposal([]),proposal([])]);
  await assert.rejects(start(respond));
  assert.equal(calls.length,2);
});

test("one corrected proposal is one reversible move, even after reload", async () => {
  const initial = {...await begin(), memory:"Location: Hill\nParcel: player\nWitness: Una"};
  const rejected = proposal([{append:"Private draft"}, {find:"absent",replace:"secret"}], "Premature.", "lost");
  const accepted = proposal([
    {pattern:"^(Location: ).+$",replace:"$1Post"},
    {find:"Parcel: player",replace:"Parcel: Vale"}, {append:"Proof received."},
  ], "Una smiles.", "won");
  const {respond, calls, observations} = harness([rejected, accepted]);
  const after = await submit(initial, request, respond);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].input.length, 3);
  assert.equal(calls[1].input.length, 4);
  assert.equal(calls[1].prompt_cache_key, calls[0].prompt_cache_key);
  assert.deepEqual(calls[1].input.slice(0, 3), calls[0].input);
  const data = JSON.parse(calls[1].input[3].content);
  assert.deepEqual(calls[1].input[3], {role:"user", content:JSON.stringify(data)});
  assert.deepEqual(data.rejected, rejected);
  assert.equal(data.correction.index, 2);
  assert.match(data.correction.reason, /No match/);
  assert.deepEqual(observations, [{correction:data.correction},{operations:["pattern","find","append"],patterns:[accepted.edits[0]]}]);
  assert.equal(after.memory, "Location: Post\nParcel: Vale\nWitness: Una\nProof received.");
  assert.equal(after.outcome, "won");
  assert.equal(after.checkpoints.length, 1);
  assert.deepEqual(after.history, [{text:request.text,reply:accepted.reply}]);
  const clone = JSON.parse(JSON.stringify(after));
  assert.equal(await submit(clone, request, respond), clone);
  assert.equal(calls.length, 2);
  assert.deepEqual(undo(clone), initial);
});

test("a retry repairs drafts, never retries a transport or an invalid reply", async () => {
  const bad = proposal([{append:"provisional"}, {pattern:"^never",replace:""}]);
  for (const attempts of [
    [bad,bad], [bad,new Error("timeout")], [bad,"{"], [bad,proposal([], " ")],
    [new Error("lost")], [Response.json({}, {status:503})], ["{"], [null],
    [proposal(null, " ", "won")], [proposal([], "Too soon", "win")],
    [{...bad,memory:"rogue"}], [{reply:"missing field",outcome:"playing"}],
    [Response.json({status:"incomplete",incomplete_details:{reason:"max_output_tokens"}})],
  ]) {
    const before = await begin();
    const {calls,respond} = harness([...attempts]);
    await assert.rejects(submit(before, request, respond));
    assert.equal(calls.length, attempts.length);
    assert.deepEqual(before, await begin());
    const after = await submit(before, request, harness([proposal([{append:"Una saw."}])]).respond);
    assert.equal(after.memory, "Una saw.");
  }
});

test("Night Post sends a single complete frame per step and keeps old facts beyond conversation", async () => {
  const changes = new Map([
    [1,[{write:"Boat: Plum Pocket (Una only)\nParcel: counter"}]],
    [2,[{find:"counter",replace:"player"}]], [5,[{find:"player",replace:"sign"}]],
    [11,[{append:"Pole: player"}]], [13,[{append:"Marker: mud"}]],
    [14,[{find:"Pole: player",replace:"Pole: sign"},{find:"Parcel: sign",replace:"Parcel: player"}]],
    [16,[{pattern:"^(Parcel: ).+$",replace:"$1Vale"},{append:"Proof: player"}]],
    [20,[{find:"Pole: sign",replace:"Pole: player"}]], [21,[{find:"Pole: player",replace:"Pole: Kit"}]],
  ]);
  const {respond,calls} = harness(delivery.moves.map((_,i) =>
    proposal(changes.get(i+1) ?? [], "Answer " + (i+1), i === delivery.moves.length-1 ? "won":"playing")));
  let state = await begin();
  for (const [i,text] of delivery.moves.entries()) {
    const next = await submit(state, {id:String(i),text}, respond);
    const body = calls[i];
    assert.deepEqual(body.tools.map(t=>t.name), ["preview_edits","calculate"]);
    assert.equal(body.store, false);
    assert.equal(body.input.length, 3);
    assert.deepEqual(frame(body), {module:story,phase:"move",...(state.history.length<2 && {opening:state.opening}),command:text,notebook:state.memory,scene:state.scene,recent:state.history.slice(-2)});
    if (i === 22) {
      assert.match(state.memory, /Plum Pocket/);
      assert.doesNotMatch(JSON.stringify(frame(body).recent), /Plum Pocket/);
    }
    state = next;
  }
  assert.equal(calls.length, 24);
  assert.equal(state.outcome, "won");
  assert.match(state.memory,/Parcel: Vale\nPole: Kit/);
  assert.equal(undo(state).outcome,"playing");
  assert.equal(undo(undo(state)).history.length,20);
  assert.equal((await begin()).memory,"");
});

test("Post is an allowlisted module", () => {
  assert.throws(() => loadModule("../bell"));
  assert.doesNotMatch(story,/Plum Pocket/);
});

test("a contradictory receipt cannot publish a move or adjust the reservation", async t => {
  const directory = mkdtempSync(join(tmpdir(),"thinking-meter-")), file = "fake.sqlite";
  t.after(() => rmSync(directory,{recursive:true}));
  const db = new DatabaseSync(join(directory,file));
  db.exec("CREATE TABLE meter(id INTEGER PRIMARY KEY, spent INTEGER); INSERT INTO meter VALUES(1,9184259)");
  db.close();
  const meter = metered({directory,file,trial:"04B",limit:0.01,rates:{input:1,output:1},
    maxTokens:() => 1, send:async body => Response.json(JSON.parse(body)), receipt:body => body});
  try {
    const charges = [];
    for (const event of [{micros:4000,output:1}, {micros:5,output:2}]) {
      const transport = verifiedTransport(meter, entry => charges.push(entry));
      const body = JSON.stringify(event);
      await assert.rejects(transport(body), /Unverified/);
      assert.equal(charges.at(-1).reserved,true);
      assert.equal(charges.at(-1).micros,Buffer.byteLength(body)+2049);
    }
    assert.equal(meter.total(),charges.reduce((sum,v) => sum+v.micros,0)/1e6);
  } finally {
    meter.close();
  }
});

test("Trial budgets share reservations within each evaluation, isolated from play and other trials", async t => {
  const directory = mkdtempSync(join(tmpdir(),"thinking-b-")), file = "test.sqlite";
  t.after(() => rmSync(directory,{recursive:true}));
  const open = (trial, send) => metered({directory,file,trial,limit:0.003, rates:{input:1,output:1},
    maxTokens:() => 1, send, receipt:() => ({micros:250, output:1})});
  assert.throws(() => open("04B"), /Missing/);
  const db = new DatabaseSync(join(directory,file));
  db.exec("CREATE TABLE meter(id INTEGER PRIMARY KEY, spent INTEGER); INSERT INTO meter VALUES(1, 7793771)");
  assert.throws(() => open("04B"), /balance/);
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM meter").get().n,1);
  db.exec("UPDATE meter SET spent=7793772 WHERE id=1");
  assert.throws(() => open("04B"), /balance/);
  const original = open("04A");
  assert.equal(original.total(), 7.793772);
  original.close();
  db.exec("UPDATE meter SET spent=9184259 WHERE id=1");
  const cacheEval = open("04D", async () => Response.json({}));
  await cacheEval.transport()("{}");
  assert.equal(cacheEval.total(), 0.000250);
  cacheEval.close();
  const browser = open("04C-play");
  assert.equal(browser.total(), 0);
  browser.close();
  const other = open("04B", async () => Response.json({}));
  assert.equal(other.total(), 0);
  const first = open("04B", async () => {
    assert.ok(other.total() > 0.002);
    await assert.rejects(other.transport()("{}"));
    return Response.json({});
  });
  try {
    await first.transport()("{}");
    assert.equal(other.total(), 0.000250);
  } finally {
    first.close();
    other.close();
  }
  const reopened = open("04B", async () => { throw Error("lost"); });
  try {
    assert.equal(reopened.total(),0.000250);
    await assert.rejects(reopened.transport()("{}"), /lost/);
    assert.ok(reopened.total() > 0.00225);
    assert.equal(db.prepare("SELECT spent FROM meter WHERE id=1").get().spent,9184259);
  } finally {
    reopened.close();
    db.close();
  }
});

test("a malformed public scene rejects the entire draft and gets one correction", async () => {
  const initial = await begin();
  const invalid = {...proposal([{append:"Spoiler"}]),scene:{...scene,private:"no"}};
  const accepted = {...proposal([{append:"Parcel delivered."}]),scene:{...scene,inventory:["Receipt"]}};
  const {respond, calls} = harness([invalid, accepted]);
  const after = await submit(initial,request,respond);
  assert.deepEqual(frame(calls[1]).scene, scene);
  assert.equal(frame(calls[1]).notebook, "");
  assert.match(JSON.parse(calls[1].input[3].content).correction.reason, /scene/);
  assert.equal(after.memory,"Parcel delivered.");
  assert.deepEqual(after.scene.inventory, ["Receipt"]);
  assert.deepEqual(undo(after), initial);
  const again = harness([invalid, invalid]);
  await assert.rejects(submit(initial, request, again.respond));
  assert.equal(again.calls.length,2);
  assert.deepEqual(initial,await begin());
});
