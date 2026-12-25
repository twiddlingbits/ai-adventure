import test from "node:test";
import assert from "node:assert/strict";
import { start, submit, undo } from "../../engine/thinking/session.mjs";
import { gameMaster } from "../../game-server/thinking/game-master.mjs";
import { runTool } from "../../game-server/thinking/tools.mjs";

const scene = {location:"Quay",description:"A ferry waits.",objective:"Go home.",inventory:[],exits:[],optionalObjectives:[]};
const call = (call_id,name,args) => ({type:"function_call",name,call_id,arguments:JSON.stringify(args)});
const edit = (id,...edits) => call(id,"preview_edits",{edits});
const final = (edits,initial=false) => ({type:"message",role:"assistant",content:[{type:"output_text",
  text:JSON.stringify({edits,reply:"A ripple.",outcome:"playing",scene:initial?scene:null})}]});
const action = {id:"one",text:"Pay for the crossing."};
const begin = () => start(()=>({reply:"Fog.",memory:"Fare: 3",outcome:"playing",scene}));
function sequence(...steps) {
  const requests=[];
  const respond=gameMaster("Take the ferry.","test",async raw=>{
    requests.push(JSON.parse(raw));
    const step=steps.shift();
    assert.ok(step);
    return Response.json({status:"completed",output:[step].flat()});
  });
  return {respond,requests};
}
const output = body => JSON.parse(body.input.at(-1).output);
const math = expressions => runTool({name:"calculate",args:{expressions}},"");

test("two previews and arithmetic share one turn, then repair once from the draft", async()=>{
  const before=await begin();
  const {respond,requests}=sequence(edit("a",{append:"Cash: 20"}),
    call("b","calculate",{expressions:[{name:"change",rpn:[20,3,"sub"]}]}),
    edit("c",{find:"Cash: 20",replace:"Cash: 17"}),final([{find:"20",replace:"17"}]),final([{append:"Boarded"}]));
  const after=await submit(before,action,respond);
  assert.deepEqual(requests.map(b=>!!b.tools),[true,true,true,false,false]);
  assert.ok(requests.slice(0,3).every(b=>b.parallel_tool_calls===false));
  assert.deepEqual(requests.slice(1,4).map(b=>b.input.at(-1).call_id),["a","b","c"]);
  assert.equal(output(requests[1]).notebook,"Fare: 3\nCash: 20");
  assert.deepEqual(output(requests[2]).results,[{name:"change",value:17}]);
  assert.equal(output(requests[3]).notebook,"Fare: 3\nCash: 17");
  assert.equal(after.memory,"Fare: 3\nCash: 17\nBoarded");
  assert.equal(after.history.length,1);
  assert.deepEqual(undo(after),before);
  assert.deepEqual(await submit(after,action,respond),after);
  assert.equal(requests.length,5);
});

test("opening can accept a draft with empty final edits, failed batches are atomic",async()=>{
  const {respond,requests}=sequence(edit("1",{write:"Fare: 3"}),
    edit("2",{append:"invalid"},{find:"absent",replace:"x"}),edit("3",{append:"Coins: 6"}),final([],true));
  const game=await start(respond);
  assert.equal(game.memory,"Fare: 3\nCoins: 6");
  assert.equal(output(requests[2]).index,2);
  assert.equal(game.history.length,0);
});

test("no parallel calls, repeated IDs, fourth tool, tool during repair or leaking a failed draft",async()=>{
  const a=edit("a",{append:"Hidden"});
  for(const steps of [[[a,a]],[a,a],[a,edit("b"),edit("c"),edit("d")],[a,final([{append:""}]),edit("b")]]){
    const before=await begin(), {respond,requests}=sequence(...steps,final([]));
    await assert.rejects(submit(before,action,respond));
    const retry=await submit(before,action,respond);
    assert.equal(retry.memory,"Fare: 3");
    assert.doesNotMatch(JSON.stringify(requests.at(-1)),/Hidden/);
  }
});

test("RPN order, truncation, decimal division and bounded failure",()=>{
  const expressions=[[20,3,"sub",2,"mult",1,"add"],[-7,2,"intdiv"],[7,2,"floatdiv"]].map((rpn,i)=>({name:String(i),rpn}));
  assert.deepEqual(math(expressions).results.map(r=>r.value),[35,-3,3.5]);
  for(const rpn of [[],[1,2],[1,"add"],[2,0,"intdiv"],[1,0,"floatdiv"],[1,2,"constructor"],
    [1,2,"toString"],[1,2,["add"]],[1,"2","mult"],[1e30],[Number.MAX_SAFE_INTEGER,2,"mult"],Array(65).fill(1)])
    assert.ok(math([{name:"x",rpn}]).error);
  for(const items of [null,[],[null],[expressions[0],expressions[0]],Array(9).fill(expressions[0])])
    assert.ok(math(items).error);
});

test("a full Unicode notebook survives three previews and is accounted for in the private audit",async()=>{
  const edits=[{find:"0",replace:"1"}];
  const steps=[edit("a",...edits),edit("b"),edit("c"),final([])];
  const sizes=[],proposals=[],batches=[];
  const gm=gameMaster("A ferry.","test",async raw=>{
    sizes.push(Buffer.byteLength(raw));
    return Response.json({status:"completed",output:[steps.shift()]});
  },{proposal:p=>proposals.push(p),observeBatch:b=>batches.push(b)});
  const before="界".repeat(7999);
  const answer=await gm({phase:"move",memory:before+"0",recent:[],text:"Cross."});
  assert.equal(answer.memory,before+"1");
  assert.equal(proposals[0].preview,true);
  assert.deepEqual(proposals[0].edits,edits);
  assert.deepEqual(batches[0].operations,["find"]);
  assert.ok(sizes.at(-1)>80000 && sizes.at(-1)<256*1024);
  assert.equal(sizes.length,4);
});
