import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { thinkingServer } from "../../backend/thinking/http.mjs";
import { browserStories, pairedStories } from "../../backend/thinking/story-modules.mjs";
import { illustrate, pictureExitMarkers } from "../../backend/thinking/illustrations.mjs";
import { gameMaster } from "../../backend/thinking/game-master.mjs";
import { localGames } from "../../backend/thinking/session-store.mjs";

const stories = browserStories();
const bees = stories.find(s=>s.id==="bees");
const text = pairedStories().find(s=>s.id==="bees");
const page = "last-entry.webp";
const packet = {reply:"You read the page.",outcome:"playing",edits:[],scene:null,handout:page};
const request = (s,action,fields={}) => ({revision:s.revision,id:randomUUID(),action,...fields});
function folder(t,close) {
  const dir = mkdtempSync(join(tmpdir(),"thinking-art-"));
  t.after(async()=>{await close?.(); rmSync(dir,{recursive:true,force:true});});
  return dir;
}

test("explicit web opt-in leaves text comparisons and the unrelated story alone",()=>{
  assert.equal(text.art,undefined);
  assert.equal(text.scene.image,undefined);
  assert.equal(bees.module,text.module);
  assert.notEqual(bees.hash,text.hash);
  assert.equal(bees.scene.image,"kitchen.webp");
  assert.deepEqual(stories.find(s=>s.id==="hollow"),pairedStories().find(s=>s.id==="hollow"));
  assert.ok(bees.module.includes(bees.art.assets.get(page).alt.match(/“.*”/u)[0]));
  for (const file of ["orchard.webp","orchard-swarm.webp"]) {
    assert.ok(bees.art.images.some(i=>i.file===file && i.kind==="location"));
  }
});

test("the picture guide pairs the quay's two inventory names with its opening pictures",t=>{
  const guide=readFileSync("authoring/thinking/README.md","utf8").replaceAll("\r\n","\n");
  const [scene,catalog]=[...guide.matchAll(/```json\n([\s\S]*?)\n```/g)].map(match=>JSON.parse(match[1]));
  const dir=folder(t);
  writeFileSync(join(dir,"images.json"),JSON.stringify(catalog));
  // Stand in for the author's drawings. This test checks the references and scene layout.
  for(const image of catalog.images) writeFileSync(join(dir,image.file),bees.art.assets.get("key.webp").bytes);
  const story=illustrate({scene,hash:"quay"},dir);
  const view=story.scene;
  assert.equal(view.image,"quay.webp");
  assert.deepEqual(pictureExitMarkers(story,view),
    [{exit:"Gangplank to the mail boat",x:67,y:56}]);
  assert.equal(view.visibleObjects[0].image,"boat.webp");
  assert.equal(view.inventory.length,2);
  assert.deepEqual(view.inventory,scene.inventory.map(name=>({name,image:null})));
});

test("the manifest identifies each picture once and invalid references fail before play",t=>{
  const dir = folder(t);
  const catalog = JSON.parse(readFileSync("adventures/thinking/test/telling-the-bees/images.json","utf8"));
  function read(change) {
    const copy = structuredClone(catalog);
    change(copy);
    writeFileSync(join(dir,"images.json"),JSON.stringify(copy));
    return illustrate(text,dir);
  }
  assert.throws(()=>read(c=>c.theme="other"), /theme/);
  assert.throws(()=>read(c=>c.images[0].file="../secret.webp"), /file/);
  assert.throws(()=>read(c=>c.images[0].id="redundant"), /needs/);
  assert.throws(()=>read(c=>c.images[0].kind="other"), /kind/);
  assert.throws(()=>read(c=>c.images[0].alt=" "), /alt/);
  assert.throws(()=>read(()=>{}),/kitchen.webp/);
  writeFileSync(join(dir,"kitchen.webp"),"wrong file");
  assert.throws(()=>read(()=>{}), /WebP/);
  for (const [file,{bytes}] of bees.art.assets) writeFileSync(join(dir,file),bytes);
  assert.throws(()=>read(c=>c.images.push(c.images[0])), /unique/);
  assert.throws(()=>read(c=>c.opening.image=page),/opening/);
  assert.throws(()=>read(c=>c.opening.inventory=["key.webp"]),/inventory/);
  const saved = read(()=>{}).hash;
  writeFileSync(join(dir,"kitchen.webp"),bees.art.assets.get("yard.webp").bytes);
  assert.notEqual(read(()=>{}).hash,saved);
});

test("the cached artist brief and one private correction cover the whole illustrated turn",async()=>{
  const images=bees.art.images;
  const initial={memory:"At the table",recent:[],text:"Read the almanac",scene:bees.scene};
  const valid={...packet,scene:{...bees.scene,visibleObjects:images.filter(i=>i.kind==="object")
    .slice(0,16).map(i=>({name:i.description.slice(0,145),image:i.file}))}};
  for(const bad of [{...packet,handout:"kitchen.webp"}, {...packet,handout:"../page.webp"},
    {...packet,handout:undefined}, {...packet,scene:{...bees.scene,image:"key.webp"}}]) {
    const calls=[];
    const run=gameMaster(bees.module,"fake",async raw=>{
      assert.ok(Buffer.byteLength(raw)<80000);
      const body=JSON.parse(raw);
      assert.equal(body.max_output_tokens,1024);
      assert.equal(body.tools,undefined);
      calls.push(body);
      const answer=calls.length===1?bad:valid;
      return Response.json({status:"completed",output:[{type:"message",role:"assistant",
        content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
    },{images});
    const corrected=await run(initial);
    assert.equal(corrected.handout,page);
    assert.deepEqual(corrected.scene,valid.scene);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[1].input.slice(0,3),calls[0].input);
    assert.ok(JSON.parse(calls[1].input[3].content).correction.reason);
    assert.equal(calls[0].prompt_cache_key,calls[1].prompt_cache_key);
    const [role,story,frame]=calls[0].input;
    assert.match(role.content,/visibleObjects/);
    assert.doesNotMatch(role.content,/four fields|inventory" lists/);
    assert.deepEqual(JSON.parse(story.content[0].text),{module:bees.module,images});
    assert.equal(story.content[0].prompt_cache_breakpoint.mode,"explicit");
    assert.equal(JSON.parse(frame.content).notebook,initial.memory);
    assert.ok(!Object.hasOwn(images[0],"alt"));
  }
});

const mock = (respond)=>({name:"astra",models:[{id:"astra",label:"Astra"}],respond});
const response = {reply:"The letters are harder to read here.",memory:null,outcome:"playing",scene:null,handout:null};

// Supply our own catalog so the real adventure's marker placement can evolve independently.
function markerManifest(t) {
  const dir = folder(t);
  const files = [["kitchen.webp","location"],["yard.webp","location"],["key.webp","object"]];
  const manifest = {
    theme:"storybook",
    opening:{image:"kitchen.webp",visibleObjects:[],inventory:[]},
    images:files.map(([file,kind])=>({file,kind,description:file,alt:file})),
  };
  for (const [file] of files) writeFileSync(join(dir,file),bees.art.assets.get(file).bytes);
  return (change=()=>{})=>{
    const updated = structuredClone(manifest);
    change(updated.images);
    writeFileSync(join(dir,"images.json"),JSON.stringify(updated).replaceAll('"huge-number"',"1e400"));
    return illustrate({...text,scene:{...text.scene,exits:["sOuTh to the yard","Southbound","South-east to town","East","East to the lane","North-west to the sea"]}},dir);
  };
}

test("exit marker lists are optional and only accept labels with finite location percentages",t=>{
  const load = markerManifest(t);
  assert.deepEqual(load().art.assets.get("kitchen.webp").exitMarkers,[]);
  const marker = {exit:"South",x:0,y:100};
  assert.deepEqual(load(images=>images[0].exitMarkers=[marker]).art.assets.get("kitchen.webp").exitMarkers,[marker]);
  assert.throws(()=>load(images=>images[2].exitMarkers=[]), /images\[2\]\.exitMarkers/);
  for (const bad of [null,{},[null],[{...marker,exit:" "}],[{...marker,exit:"South\n"}],[{exit:"South",x:20}],
    [{...marker,x:"20"}],[{...marker,x:"huge-number"}],[{...marker,x:-0.1}],[{...marker,y:100.1}],
    [{...marker,object:"door"}]]) {
    assert.throws(()=>load(images=>images[0].exitMarkers=bad), /images\[0\]\.exitMarkers/);
  }
});

test("exit markers resolve only for the current picture and never enter the model prompt",async t=>{
  const story = markerManifest(t)(images=>{
    images[0].exitMarkers = [{exit:"SOUTH",x:82.5,y:48},{exit:"East",x:50,y:50},{exit:"SecretTunnel",x:45,y:45},{exit:"North",x:9,y:50}];
    images[1].exitMarkers = [{exit:"north",x:30,y:70}];
  });
  const prompts = [];
  const provider = mock(selected=>gameMaster(selected.module,"fake",async raw=>{
    prompts.push(raw);
    const scene = {...story.scene,location:"Bee yard",image:"yard.webp",exits:["North"]};
    const answer = {...packet,reply:"You go out to the yard.",handout:null,scene};
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
  },{images:selected.art.images}));
  const games = localGames(folder(t,()=>games.close()),[story,{...text,id:"text-bees"}],provider);
  const {token,data} = games.open();
  const start = await games.act(token,request(data,"start",{story:"bees"}));
  assert.deepEqual(start.game.exitMarkers,[{exit:"sOuTh to the yard",x:82.5,y:48}]);
  const moved = await games.act(token,request(start,"move",{text:start.game.exitMarkers[0].exit}));
  assert.deepEqual(moved.game.exitMarkers,[{exit:"North",x:30,y:70}]);
  const undone = await games.act(token,request(moved,"undo"));
  assert.deepEqual(undone.game.exitMarkers,start.game.exitMarkers);
  const plain = await games.act(token,request(undone,"start",{story:"text-bees"}));
  assert.equal(Object.hasOwn(plain.game,"exitMarkers"),false);
  assert.equal(prompts.length,1);
  assert.doesNotMatch(prompts[0],/exitMarkers|SecretTunnel|82\.5/);
});

test("rejected drafts and unverified receipts never make a page available",async t=>{
  for (const paused of [false,true]) {
    const provider=mock((story,audit)=>async()=>{
      if(paused) audit.receipts.push({reserved:true});
      return {...response,handout:page,scene:paused?null:{...story.scene,image:page}};
    });
    const games=localGames(folder(t,()=>games.close()),stories,provider);
    const {token,data}=games.open();
    const first=await games.act(token,request(data,"start",{story:"bees"}));
    const attempt=await games.act(token,request(first,"move",{text:"read"}));
    assert.equal(attempt.error,paused?"unverified":"failed");
    assert.equal(games.picture(token,"bees",page),undefined);
    assert.equal(games.open(token).data.game.history.length,0);
  }
});

test("an old save cannot grant access after the advertised adventure changes", async t=>{
  const dir=folder(t,()=>games.close());
  const provider=mock(()=>async()=>({...response,handout:page}));
  let games=localGames(dir,stories,provider);
  const {token,data}=games.open();
  const start=await games.act(token,request(data,"start",{story:"bees"}));
  const read=request(start,"move",{text:"read"});
  await games.act(token,read);
  assert.ok(games.picture(token,"bees",page));
  games.close();
  games=localGames(dir,[{...bees,hash:"new-version"}],provider);
  const stale=games.open(token).data;
  assert.equal(stale.incompatible,true);
  assert.equal(stale.game,null);
  assert.equal(games.picture(token,"bees",page),undefined);
  assert.equal(games.picture(token,"bees","kitchen.webp"),undefined);
  assert.deepEqual(await games.act(token,read),stale);
});

for(const theme of ["journal","storybook"]) {
  test(theme+" uses the same cookie, moves, picture visibility and recovery",async t=>{
    const dir=folder(t,()=>stop());
    const story={...bees,art:{...bees.art,theme}};
    let calls=0;
    const provider=mock(()=>async ({text,scene})=>{
      calls++;
      if(text==="south")return {...response,scene:{...scene,location:"Bee yard",image:"yard.webp",exits:["North to the kitchen"],
        visibleObjects:[{name:"Straw hive",image:"straw-hive.webp"}]}};
      if(text==="Examine Straw hive")return {...response,handout:"low-view.webp",
        scene:{...scene,exits:[...scene.exits,"Gap under the hedge"]}};
      if(text==="read")return {...response,handout:page};
      if(text==="win")return {...response,outcome:"won"};
      if(text==="fail")throw Error("provider failed");
      const key=scene.visibleObjects.find(o=>o.image==="key.webp");
      return {...response,scene:{...scene,visibleObjects:scene.visibleObjects.filter(o=>o!==key),inventory:[key]}};
    });
    async function startServer(port=0) {
      const server=thinkingServer(dir,provider,[story]);
      server.listen(port,"127.0.0.1");
      await once(server,"listening");
      return server;
    }
    let server=await startServer();
    const stop=()=>new Promise(resolve=>server.close(resolve));
    const origin=()=>"http://127.0.0.1:"+server.address().port;
    const path=()=>origin()+"/api/thinking";
    // The test restarts the server on the same port. Don't reuse a connection to its predecessor.
    const get = (url,options={})=>fetch(url,{...options,headers:{...options.headers,Connection:"close"}});
    const first=await get(path());
    const cookie=first.headers.get("set-cookie").split(";")[0];
    assert.match(first.headers.get("set-cookie"),/Path=\/api\/thinking;/);
    const other=(await get(path())).headers.get("set-cookie").split(";")[0];
    const post=async p=>(await get(path(),{method:"POST",headers:{cookie,origin:origin(),"content-type":"application/json"},
      body:JSON.stringify(p)})).json();
    async function picture(file,status,who=cookie,id="bees"){
      const res=await get(path()+"/images/"+id+"/"+file,{headers:{cookie:who}});
      assert.equal(res.status,status,file);
      assert.equal(res.headers.get("cache-control"),"no-store");
      if(status===200){
        assert.equal(res.headers.get("content-type"),"image/webp");
        assert.ok(Buffer.from(await res.arrayBuffer()).equals(bees.art.assets.get(file).bytes));
      }else assert.deepEqual(await res.json(),{error:"invalid"});
    }
    const home=await first.json();
    assert.doesNotMatch(JSON.stringify(home),/webp/);
    await picture("kitchen.webp",404);
    const start=await post(request(home,"start",{story:"bees"}));
    assert.equal(start.game.theme,theme);
    assert.doesNotMatch(JSON.stringify(start),/last-entry|low-view|badger|orchard-swarm|knock three|catalog|never show/i);
    assert.equal(start.game.exitMarkers[0].exit,"South to the bee yard");
    await picture("kitchen.webp",200);
    await picture("kitchen.webp",404,other);
    await picture("kitchen.webp",404,cookie,"hollow");
    for (const file of [page,"images.json","%2e%2e%2flast-entry.webp","yard.webp","unknown.webp"]) await picture(file,404);
    const moved=await post(request(start,"move",{text:"take"}));
    assert.deepEqual(moved.game.scene.inventory.map(o=>o.image),["key.webp"]);
    assert.equal(moved.game.scene.visibleObjects.some(o=>o.image==="key.webp"),false);
    await picture("key.webp",200);
    const read=request(moved,"move",{text:"read"});
    const found=await post(read);
    assert.equal(found.game.history.at(-1).handout,page);
    assert.match(found.game.imageText[page], /knock three times/);
    assert.equal(calls,2);
    await picture(page,200);
    await picture(page,404,other);
    await picture(page,404,"");
    assert.deepEqual(await post(read),found);
    assert.deepEqual(await post(request(found,"move",{text:"fail"})),{error:"failed"});
    await picture(page,200);
    const port = server.address().port;
    await stop();
    server=await startServer(port);
    assert.deepEqual((await (await get(path(),{headers:{cookie}})).json()),found);
    await picture(page,200);
    const again=await post(request(found,"move",{text:"read"}));
    const onceOnly=await post(request(again,"undo"));
    await picture(page,200);
    const undone=await post(request(onceOnly,"undo"));
    assert.deepEqual(undone.game,moved.game);
    await picture(page,404);
    assert.deepEqual(await post(read),undone);
    await picture(page,404);
    const south=await post(request(undone,"move",{text:"south"}));
    assert.equal(south.game.exitMarkers[0].exit,"North to the kitchen");
    await picture("yard.webp",200);
    await picture("straw-hive.webp",200);
    await picture("kitchen.webp",404);
    await picture("smoker.webp",404);
    await picture("key.webp",200);
    await picture("low-view.webp",404);
    const examine=await post(request(south,"move",{text:"Examine Straw hive"}));
    await picture("low-view.webp",200);
    await picture("low-view.webp",404,other);
    assert.equal(examine.game.history.at(-1).handout,"low-view.webp");
    const beforeDiscovery=await post(request(examine,"undo"));
    await picture("low-view.webp",404);
    assert.deepEqual(beforeDiscovery.game,south.game);
    const back=await post(request(beforeDiscovery,"undo"));
    await picture("yard.webp",404);
    await picture("straw-hive.webp",404);
    await picture("smoker.webp",200);
    await picture("kitchen.webp",200);
    const newRead=await post(request(back,"move",{text:"read"}));
    const win=await post(request(newRead,"move",{text:"win"}));
    assert.equal(win.game.outcome,"won");
    await picture(page,200);
    await post(request(win,"start",{story:"bees"}));
    await picture(page,404);
    assert.equal(calls,8);
  });
}
