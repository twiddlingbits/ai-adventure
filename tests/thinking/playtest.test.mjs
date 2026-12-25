import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
import { playtestImages, readPlaytest } from "../../game-server/thinking/playtest.mjs";
import { thinkingHandler } from "../../game-server/thinking/hosted.mjs";
import { memoryStore } from "../../game-server/storage/index.ts";

const story = { id:"trail", hash:"one", module:"A trail leads to a pass." };
const opening = {reply:"A cold wind blows.", edits:[], outcome:"playing", scene:{
  location:"Trail", description:"A steep ascent.", exits:["Up"], inventory:[],
  objective:"Reach the pass.", optionalObjectives:[],
}};
const blank = {issues:[], entertainment:[], challenge:[]};
const note = {...blank,issues:["Private observation"]};
const response = data => Response.json({status:"completed",output:[{type:"message",role:"assistant",
  content:[{type:"output_text",text:JSON.stringify(data)}]}]});

test("private observations are optional and bounded independently of a valid move", () => {
  assert.deepEqual(readPlaytest(blank),blank);
  assert.deepEqual(readPlaytest({...note, raw:"private"}),note);
  for (const challenge of [["a".repeat(241)], ["a\u2028b"], ["a\u202eb"], ["a\u0085b"], ["a\u2029b"]])
    assert.deepEqual(readPlaytest({...note,challenge}),{...note,challenge:null});
  for (const value of [undefined, null, {}, {issues:[]}, ...[0, [""], ["a","b"], ["x".repeat(241)], [123], ["\n"]]
    .map(issues=>({...blank,issues}))]) assert.equal(readPlaytest(value),null);
});

test("illustrated reports point only to current public art, without names, text or past handouts", () => {
  const game={theme:"storybook",scene:{image:"dock.webp",visibleObjects:[{name:"A lamp",image:"lamp.webp"},{image:null}],
    inventory:[{name:"Ring",image:"ring.webp"}]},reverse:{image:"bank.webp"},history:[],
    imageText:{"hidden.webp":"Unseen solution"}};
  const expected={scene:"dock.webp",reverse:"bank.webp",nearby:["lamp.webp",null],inventory:["ring.webp"],handout:null};
  assert.deepEqual(playtestImages(game),{images:expected});
  assert.deepEqual(playtestImages({...game,history:[{handout:"map.webp"}]}),{images:{...expected,handout:"map.webp"}});
  const examined={name:"Lantern",image:"lamp.webp"};
  assert.deepEqual(playtestImages({...game,history:[{examined}]}),{images:{...expected,examined:"lamp.webp"}});
  assert.deepEqual(playtestImages({...game,reverse:null,history:[{handout:"map.webp"},{}]}),{images:{...expected,reverse:null}});
  assert.deepEqual(playtestImages({scene:opening.scene}),{});
});

test("playtest prompt has a separate cache key and no notes leak into a repair or save", async () => {
  const requests=[], observed=[];
  const answers=[opening,{...opening,scene:null,playtest:note},{...opening,playtest:blank}];
  const send=async body=>{requests.push(JSON.parse(body));return response(answers.shift());};
  const ordinary=gameMaster(story.module,"test",send);
  const playtest=gameMaster(story.module,"test",send,{playtest:n=>observed.push(n)});
  const frame={phase:"start",memory:"",recent:[]};
  assert.deepEqual(await ordinary(frame),await playtest(frame));
  assert.deepEqual(observed,[blank]);
  assert.equal(requests.length,3);
  assert.notEqual(requests[0].prompt_cache_key,requests[1].prompt_cache_key);
  assert.doesNotMatch(JSON.stringify(requests[0]),/playtest/);
  assert.doesNotMatch(JSON.stringify(requests[2]),/Private observation/);
  const prompt=requests[1].input[0].content;
  assert.match(prompt,/Private playtest notes/);
  assert.match(prompt,/opening and every ending.*entertainment idea AND one challenge idea/);
  assert.match(prompt,/resolved the conflict smoothly/);
  assert.match(prompt,/missing fact forced a consequential guess/);
  assert.match(prompt,/name the competing consequences/);
  assert.match(prompt,/module ambiguity from your own choice/);
  assert.match(prompt,/objective.*after play stops/);
  assert.match(prompt,/cannot see the artwork, controls or screen/);
  assert.match(prompt,/Use \[\] without evidence/);
});

test("committed actions include Undo without GM feedback and exclude duplicates and failures",async () => {
  const rows=[], requests=[];
  const answers=[{...opening,playtest:note},
    {...opening,reply:"Snow starts.",scene:null,edits:[{append:"Snow."}],playtest:{issues:42}},
    {playtest:note}];
  const store=memoryStore();
  const send=async body=>{requests.push(JSON.parse(body));return response(answers.shift());};
  const handle=thinkingHandler({stories:[story],store,provider:{
    name:"test",models:[{id:"test"}],
    respond(s,audit){return gameMaster(s.module,"test",send,{playtest:n=>{audit.notes=n;}});},
    onPlaytest(row){rows.push(row);},
  }});
  let cookie="";
  async function request(data) {
    const res=await handle(new Request("http://localhost/api/thinking",{
      method:data?"POST":"GET", headers:{cookie,"content-type":"application/json"}, body:JSON.stringify(data),
    }));
    cookie=res.headers.get("set-cookie")?.split(";")[0]??cookie;
    const value=await res.json();
    assert.doesNotMatch(JSON.stringify(value),/Private observation|playtest|objectiveChanged/);
    return value;
  }
  const start={action:"start",revision:(await request()).revision,story:story.id,id:randomUUID()};
  const first=await request(start);
  assert.deepEqual(await request(start),first);
  const move={action:"move",revision:first.revision,id:randomUUID(),text:"Look."};
  const next=await request(move);
  assert.equal(next.game.history.length,1);
  assert.deepEqual(await request(move),next);
  const undo={action:"undo",revision:next.revision,id:randomUUID()};
  const undone=await request(undo);
  assert.deepEqual(await request(undo),undone);
  assert.equal(undone.game.history.length,0);
  assert.equal((await request({...move,id:randomUUID(),revision:undone.revision})).error,"failed");
  const state={objectiveChanged:false,optionalObjectives:0,exits:1,inventory:0};
  assert.deepEqual(rows,[{phase:"start",turn:0,outcome:"playing",playtest:note,state:{...state,objectiveChanged:null}},
    {phase:"move",turn:1,outcome:"playing",playtest:null,state},
    {phase:"undo",turn:0,outcome:"playing",playtest:null,state}]);
  assert.equal(requests.length,3);
  assert.doesNotMatch(JSON.stringify(requests),/Private observation|objectiveChanged/);
});

test("a failed asynchronous report does not fail the accepted game or log private content", async t => {
  const warn=t.mock.method(console,"warn",()=>{});
  const handle=thinkingHandler({stories:[story],store:memoryStore(),provider:{
    name:"test",models:[{id:"test"}],
    respond(){return gameMaster(story.module,"test",async()=>response(opening));},
    async onPlaytest(){throw Error("Private observation");},
  }});
  const url="http://localhost/api/thinking";
  const menu=await handle(new Request(url));
  const cookie=menu.headers.get("set-cookie").split(";")[0];
  const res=await handle(new Request(url,{method:"POST",headers:{cookie,"content-type":"application/json"},
    body:JSON.stringify({action:"start",story:story.id,revision:(await menu.json()).revision,id:randomUUID()})}));
  assert.equal((await res.json()).game.opening,opening.reply);
  assert.equal(warn.mock.callCount(),1);
  assert.doesNotMatch(JSON.stringify(warn.mock.calls[0].arguments),/Private observation/);
});
