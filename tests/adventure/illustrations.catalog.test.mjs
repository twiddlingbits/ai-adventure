import { catalogFolders, catalogJSON } from "../../scripts/dev/catalog.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { thinkingServer } from "../../scripts/dev/dev-server.mjs";
import { browserStories, pairedStories, readThinkingFolder } from "../../scripts/dev/stories.mjs";
import { illustrate, pictureExitMarkers, pictureObjectTargets, reverseView } from "../../adventure/illustrations.mjs";
import { gameMaster } from "../../game-master/game-master.mjs";
import { start as openGame, submit, validScene } from "../../engine/turns.mjs";
import { localGames } from "../../scripts/dev/session-store.mjs";

const stories = browserStories();
const bees = stories.find(s=>s.id==="bees");
const text = pairedStories().find(s=>s.id==="bees");
const sample = Object.create(null);
const page = "last-entry.webp";
const packet = {reply:"You read the page.",outcome:"playing",edits:[],scene:null,handout:page};
const request = (s,action,fields={}) => ({revision:s.revision,id:randomUUID(),action,...fields});

// Every published game supplies a sample scene, including games without artwork.
for (const folder of catalogFolders("thinking")) {
  const {id} = readThinkingFolder(folder, false);
  const scene = JSON.parse(readFileSync(join(folder,"tests/opening.json"),"utf8"));
  sample[id] = scene;
  test(id + " loads its listing, opens and accepts a move with a simulated GM", async () => {
    const story = stories.find(s=>s.id===id);
    assert.ok(story.description && story.coverBytes?.length && story.module);
    const images = story.art?.images;
    const reply = {reply:"Morning.",memory:null,outcome:"playing",
      ...(images && {handout:null,newlySolved:[]})};
    const initial = await openGame(frame => {
      assert.deepEqual(frame,{phase:"start",memory:"",scene:null,recent:[],...(images && {puzzlesSolved:[]})});
      return {...reply,scene};
    },images);
    assert.deepEqual(initial.scene,scene);
    assert.deepEqual(initial.history,[]);
    assert.equal(story.opening,undefined);
    const next = await submit(initial, {id:randomUUID(),text:"Look around."}, frame => {
      assert.deepEqual(frame.scene,scene);
      return {...reply,scene:null};
    },images);
    assert.equal(next.history.length,1);
    assert.deepEqual(next.scene,scene);
  });
}

test("an illustrated start can repair a rejected handout or puzzle without making a discovery",async()=>{
  const images=bees.art.images;
  const good = {...packet,handout:null,newlySolved:[],scene:sample.bees};
  for (const bad of [{handout:page},{newlySolved:["Found a secret"]},{scene:null},{scene:{...sample.bees,image:page}}]) {
    const calls=[];
    const respond=gameMaster(bees.module,"fake",async raw=>{
      calls.push(JSON.parse(raw));
      const draft = calls.length===1 ? {...good,...bad} : good;
      return Response.json({status:"completed",output:[{type:"message",role:"assistant",
        content:[{type:"output_text",text:JSON.stringify(draft)}]}]});
    },{images});
    const opened=await openGame(respond,images);
    assert.equal(calls.length,2);
    assert.deepEqual(calls[1].input.slice(0,3),calls[0].input);
    assert.deepEqual(opened.scene,sample.bees);
    assert.deepEqual(opened.history,[]);
  }
});
function folder(t,close) {
  const dir = mkdtempSync(join(tmpdir(),"thinking-art-"));
  t.after(async()=>{await close?.(); rmSync(dir,{recursive:true,force:true});});
  return dir;
}

test("illustrated web adventures leave the paired text comparisons unchanged",()=>{
  assert.equal(text.art,undefined);
  assert.equal(text.scene,undefined);
  assert.equal(bees.scene,undefined);
  assert.equal(bees.module,text.module);
  assert.notEqual(bees.hash,text.hash);
  assert.equal(sample.bees.image,"kitchen.webp");
  const cave = stories.find(s=>s.id==="the-hollow-that-answers");
  const plainCave = pairedStories().find(s=>s.id==="the-hollow-that-answers");
  assert.equal(plainCave.art,undefined);
  assert.equal(cave.module,plainCave.module);
  assert.notEqual(cave.hash,plainCave.hash);
  assert.equal(sample["the-hollow-that-answers"].image,"hut.webp");
  assert.deepEqual(pictureExitMarkers(cave,sample["the-hollow-that-answers"]).map(m=>m.exit),sample["the-hollow-that-answers"].exits.map(e=>e.label));
  assert.equal(pictureObjectTargets(cave,sample["the-hollow-that-answers"]).length,3);
  assert.ok(bees.module.includes(bees.art.assets.get(page).caption.match(/“.*”/u)[0]));
  for (const file of ["orchard.webp","orchard-swarm.webp"]) {
    assert.ok(bees.art.images.some(i=>i.file===file && i.kind==="location"));
  }
});

const artGuide = "authoring/ILLUSTRATIONS.md";
function example(path, heading) {
  const section = readFileSync(path, "utf8").replaceAll("\r\n", "\n").split(heading + "\n")[1];
  assert.ok(section, "Missing example heading " + heading + " in " + path);
  return JSON.parse(section.split("```json\n")[1].split("\n```")[0]);
}

test("the The Last Ferry picture tutorial supports the opening and the discovered spoon", t => {
  const scene = {location:"Pier", description:"The last ferry pulls away.", objective:"Catch the ferry.",
    exits:[], optionalObjectives:[], image:"pier.webp", inventory:[], visibleObjects:[]};
  const catalog = example(artGuide, "## Illustrate your first location");
  const dir = folder(t);
  writeFileSync(join(dir, "images.json"), JSON.stringify(catalog));
  for (const image of catalog.images) writeFileSync(join(dir,image.file), bees.art.assets.get("key.webp").bytes);
  const story = illustrate({hash:"pier"},dir);
  assert.ok(validScene(scene, story.art.images));
  assert.equal(reverseView(story,scene)?.image, "bank.webp");
  const spoon = {name:"Wooden spoon",image:"spoon.webp"};
  assert.ok(validScene({...scene,visibleObjects:[spoon]}, story.art.images));
  assert.ok(validScene({...scene,inventory:[spoon]}, story.art.images));
});

test("the two orchard examples cover both gate states with and without the swarm", () => {
  const views = example(artGuide, "## Give the player a second view");
  assert.deepEqual(views, bees.art.reverseViews);
  const exits = ["badger-gap","orchard-gate"].map(marker=>({label:marker,marker}));
  for (const image of ["orchard.webp","orchard-swarm.webp"]) {
    for (const [gate,expected] of [["gate.webp","orchard-return.webp"],["gate-open.webp","orchard-return-open.webp"]]) {
      const scene = {...sample.bees,image,exits,visibleObjects:[{name:"Gate",image:gate}]};
      assert.equal(reverseView(bees,scene)?.image,expected);
      assert.equal(reverseView(bees,{...scene,exits:[]}),null);
      assert.equal(reverseView(bees,{...scene,visibleObjects:[]}),null);
    }
  }
});

test("the returning ferry has an object target and a gangplank exit",t=>{
  const view = {location:"Pier",description:"The ferry is alongside.",objective:"Board the boat.",
    exits:[{label:"Gangplank to the ferry",marker:"gangplank"}],
    optionalObjectives:[],image:"pier-return.webp",
    visibleObjects:[{name:"Ferry",image:"boat.webp"}],
    inventory:[{name:"Wooden spoon",image:null}]};
  const catalog = example(artGuide, "## Prepare the files");
  const dir=folder(t);
  writeFileSync(join(dir,"images.json"),JSON.stringify(catalog));
  // Stand in for the author's drawings. This test checks the references and scene layout.
  for(const image of catalog.images) writeFileSync(join(dir,image.file),bees.art.assets.get("key.webp").bytes);
  const story=illustrate({hash:"pier-return"},dir);
  assert.ok(validScene(view,story.art.images));
  assert.equal(view.image,"pier-return.webp");
  assert.deepEqual(pictureExitMarkers(story,view),
    [{exit:"Gangplank to the ferry",x:67,y:56}]);
  assert.equal(view.visibleObjects[0].image,"boat.webp");
  assert.equal(pictureObjectTargets(story,view)[0].index,0);
});

test("the manifest identifies each picture once and invalid references fail before play",t=>{
  const dir = folder(t);
  const catalog = catalogJSON("telling-the-bees-thinking/images/images.json");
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
  assert.throws(()=>read(c=>c.images[0].caption=" "), /caption/);
  assert.throws(()=>read(c=>c.images[0].alt="legacy"),/obsolete/);
  assert.throws(()=>read(()=>{}),/kitchen.webp/);
  writeFileSync(join(dir,"kitchen.webp"),"wrong file");
  assert.throws(()=>read(()=>{}), /WebP/);
  for (const [file,{bytes}] of bees.art.assets) writeFileSync(join(dir,file),bytes);
  assert.throws(()=>read(c=>c.images.push(c.images[0])), /unique/);
  assert.throws(()=>read(c=>c.opening={}),/theme/);
  const back = c=>c.images.find(image=>image.kind==="reverse");
  assert.throws(()=>read(c=>back(c).from=["gate.webp"]),/\.from/);
  assert.throws(()=>read(c=>back(c).whenVisible=page),/whenVisible/);
  assert.throws(()=>read(c=>back(c).exitMarkers.push(back(c).exitMarkers[0])),/repeats/);
  const saved = read(()=>{}).hash;
  writeFileSync(join(dir,"kitchen.webp"),bees.art.assets.get("yard.webp").bytes);
  assert.notEqual(read(()=>{}).hash,saved);
});

test("the reverse view follows known routes and the visible gate, including through undo",async t=>{
  const shut = "orchard-return.webp", open = "orchard-return-open.webp";
  assert.doesNotMatch(JSON.stringify(bees.art.images),/orchard-return|whenVisible|exitMarkers|objectTargets/);
  const exits = [{label:"Back on hands and knees",marker:"badger-gap"},
    {label:"Through the iron bars",marker:"orchard-gate"}];
  const orchard = {...sample.bees,location:"Old orchard",image:"orchard-swarm.webp",exits,
    visibleObjects:[{name:"Shut gate",image:"gate.webp"}]};
  const opened = {...orchard,visibleObjects:[{name:"Open gate",image:"gate-open.webp"}]};
  const bare = {...opened,image:"orchard.webp"};
  assert.equal(reverseView(bees,{...orchard,visibleObjects:[]}),null);
  assert.equal(reverseView(bees,{...orchard,exits:exits.map(e=>({...e,label:"West"}))}),null);
  assert.equal(reverseView(bees,{...orchard,visibleObjects:[...orchard.visibleObjects,...opened.visibleObjects]}),null);
  const steps = [{...orchard,exits:exits.slice(1)},orchard,opened,bare,sample.bees];
  const games=localGames(folder(t,()=>games.close()),[bees],mock(()=>async()=>({...response,scene:steps.shift()})));
  const {token,data}=games.open(), other=games.open();
  const step = (state,action="move")=>games.act(token,request(state,action,action==="move"?{text:"look"}:{}));
  const check = (view,expected)=>{
    assert.equal(view.game.reverse?.image,expected);
    for(const file of [open,shut]){
      assert.equal(!!games.picture(token,"bees",file),expected===file);
      assert.equal(!!view.game.imageText[file],expected===file);
      assert.equal(games.picture(other.token,"bees",file),undefined);
    }
    assert.deepEqual(view.game.objectTargets.map(t=>view.game.scene.visibleObjects[t.index].image),
      view.game.scene.image==="kitchen.webp"?["stove.webp"]:[]);
    if(expected) {
      assert.deepEqual(view.game.reverse.exitMarkers.map(m=>m.exit),exits.map(e=>e.label));
      assert.deepEqual(view.game.reverse.objectTargets.map(t=>view.game.scene.visibleObjects[t.index].image),
        [expected===open?"gate-open.webp":"gate.webp"]);
    }
  };
  let view=await games.act(token,request(data,"start",{story:"bees"}));
  check(view);
  for(const image of [undefined,shut,open,open,undefined]) check(view=await step(view),image);
  for(const image of [open,open,shut,undefined]) check(view=await step(view,"undo"),image);
});

test("the cached artist brief and one private correction cover the whole illustrated turn",async()=>{
  const images=bees.art.images;
  const initial={memory:"At the table",recent:[],text:"Read the almanac",scene:sample.bees};
  const valid={...packet,scene:{...sample.bees,visibleObjects:images.filter(i=>i.kind==="object")
    .slice(0,16).map(i=>({name:i.description.slice(0,145),image:i.file}))}};
  for(const bad of [{...packet,handout:"kitchen.webp"}, {...packet,handout:"../page.webp"},
    {...packet,handout:undefined}, {...packet,newlySolved:[" "]}, {...packet,scene:{...sample.bees,image:"key.webp"}}]) {
    const calls=[];
    const run=gameMaster(bees.module,"fake",async raw=>{
      assert.ok(Buffer.byteLength(raw)<80000);
      const body=JSON.parse(raw);
      assert.equal(body.max_output_tokens,1024);
      assert.equal(!!body.tools,calls.length===0);
      calls.push(body);
      const answer=calls.length===1?bad:valid;
      return Response.json({status:"completed",output:[{type:"message",role:"assistant",
        content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
    },{images});
    const corrected=await run({...initial,puzzlesSolved:["Unlatched the door"]});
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
    assert.deepEqual(JSON.parse(frame.content).puzzlesSolved,["Unlatched the door"]);
    assert.ok(!Object.hasOwn(images[0],"caption"));
  }
});

// Simulate an accepted GM opening with test data kept outside the story files.
const mock = (respond, opening = story=>sample[story.id])=>({
  name:"astra", models:[{id:"astra",label:"Astra"}],
  respond(story, ...args) {
    const move = respond(story,...args);
    return input => {
      if (input.phase !== "start") return move(input);
      const scene = opening(story);
      return {reply:"A new day.",memory:null,outcome:"playing",scene,
        ...(story.art && {handout:null,newlySolved:[]})};
    };
  },
});
test("the GM can illustrate an examination but cannot use it to unlock a hidden handout", async t=>{
  const queued = [
    {examined:"key.webp"},
    {examined:page},
    {examined:"key.webp",handout:page},
  ];
  const provider = mock(story=>gameMaster(story.module,"fake",async raw=>{
    const {input} = JSON.parse(raw);
    assert.match(input[0].content, /"examined"/);
    const draft = {...packet,handout:null,...queued.shift()};
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(draft)}]}]});
  },{images:story.art.images}));
  const games=localGames(folder(t,()=>games.close()),[bees],provider);
  const {token,data}=games.open();
  const start=await games.act(token,request(data,"start",{story:"bees"}));
  const action=request(start,"move",{text:"Look closely at the key."});
  const inspected=await games.act(token,action);
  assert.equal(inspected.game.history[0].examined.image,"key.webp");
  assert.deepEqual(await games.act(token,action),inspected);
  const blocked=await games.act(token,request(inspected,"move",{text:"What else can I see?"}));
  assert.equal(blocked.game.history.at(-1).examined,undefined);
  assert.equal(games.picture(token,"bees",page),undefined);
  const read=await games.act(token,request(blocked,"move",{text:"Examine the almanac."}));
  assert.equal(read.game.history.at(-1).handout,page);
  assert.equal(read.game.history.at(-1).examined,undefined);
  assert.equal(queued.length,0);
});

test("an object's image survives departure with its examination and is withdrawn on Undo", async t=>{
  const scene={...sample.bees, visibleObjects:[], inventory:[]};
  const key=sample.bees.visibleObjects.find(o=>o.image==="key.webp");
  const responses=[{...response,scene:{...scene,visibleObjects:[key]},examined:key.image},
    {...response,scene}];
  const provider=mock(()=>async()=>responses.shift(),()=>scene);
  const games=localGames(folder(t,()=>games.close()),[bees],provider);
  const {token,data}=games.open(), other=games.open();
  const start=await games.act(token,request(data,"start",{story:"bees"}));
  assert.equal(games.picture(token,"bees",key.image),undefined);
  const found=await games.act(token,request(start,"move",{text:"Find and examine the key."}));
  const gone=await games.act(token,request(found,"move",{text:"Give it back."}));
  assert.deepEqual(gone.game.scene.visibleObjects,[]);
  assert.deepEqual(gone.game.history[0].examined,key);
  assert.ok(gone.game.imageText[key.image]);
  assert.ok(games.picture(token,"bees",key.image));
  assert.equal(games.picture(other.token,"bees",key.image),undefined);
  const again=await games.act(token,request(gone,"undo"));
  const back=await games.act(token,request(again,"undo"));
  assert.equal(back.game.imageText[key.image],undefined);
  assert.equal(games.picture(token,"bees",key.image),undefined);
});

test("Hollow keeps the page private until discovered and removes the discovery on undo",async t=>{
  const cave = stories.find(s=>s.id==="the-hollow-that-answers");
  const clue = "backlit-page.webp";
  const provider = mock(()=>async()=>({reply:"Marks appear.",memory:"Read through the paper.",outcome:"playing",handout:clue,scene:null}));
  const games = localGames(folder(t,()=>games.close()),[cave],provider);
  const {token,data} = games.open();
  const start = await games.act(token,request(data,"start",{story:"the-hollow-that-answers"}));
  assert.ok(games.picture(token,"the-hollow-that-answers","hut.webp"));
  for (const file of [clue,"hut-open.webp","homecoming.webp"])
    assert.equal(games.picture(token,"the-hollow-that-answers",file),undefined);
  const reading = await games.act(token,request(start,"move",{text:"Hold the page to the light."}));
  assert.ok(games.picture(token,"the-hollow-that-answers",clue));
  const undone = await games.act(token,request(reading,"undo"));
  assert.deepEqual(undone.game,start.game);
  assert.equal(games.picture(token,"the-hollow-that-answers",clue),undefined);
});

test("the dragon's first climb changes the visible artwork and undo restores the sleeping view",async t=>{
  const dragon = stories.find(s=>s.id==="dragon");
  const pathImage = dragon.art.images.find(image=>/^path\.web[pm]$/.test(image.file)).file;
  const path = {...sample.dragon,location:"Rocky path",image:pathImage,
    visibleObjects:[{name:"Stirring dragon",image:"alert.webp"}],
    exits:[{label:"Up to the ledge",marker:"up-to-ledge"},{label:"Down to the coins",marker:"down-to-hoard"}]};
  const provider = mock(()=>async()=>({reply:"The dragon stirs.",memory:"On the rocky path.",outcome:"playing",handout:null,scene:path}));
  const games = localGames(folder(t,()=>games.close()),[dragon],provider);
  const {token,data} = games.open();
  const start = await games.act(token,request(data,"start",{story:"dragon"}));
  assert.match(start.game.scene.image,/^lair\.web[pm]$/);
  assert.ok(games.picture(token,"dragon",start.game.scene.image));
  assert.equal(start.game.exitMarkers.length,1);
  assert.ok(games.picture(token,"dragon","sleeping.webp"));
  const victory = dragon.art.images.find(image=>/^victory\.web[pm]$/.test(image.file)).file;
  assert.equal(games.picture(token,"dragon",victory),undefined);
  const next = await games.act(token,request(start,"move",{text:"Climb the path"}));
  assert.equal(next.game.scene.image,pathImage);
  assert.equal(games.picture(token,"dragon",start.game.scene.image),undefined);
  assert.equal(next.game.exitMarkers.length,2);
  assert.ok(games.picture(token,"dragon","alert.webp"));
  for (const item of ["sword.webp","gold.webp"]) {
    assert.equal(games.picture(token,"dragon",item),undefined);
    assert.equal(next.game.imageText[item],undefined);
  }
  const undone = await games.act(token,request(next,"undo"));
  assert.deepEqual(undone.game,start.game);
  assert.equal(games.picture(token,"dragon","alert.webp"),undefined);
  for (const item of ["sword.webp","gold.webp"]) assert.ok(games.picture(token,"dragon",item));
});
const response = {reply:"The letters are harder to read here.",memory:null,outcome:"playing",scene:null,handout:null};

// Supply our own catalog so the real adventure's marker placement can evolve independently.
function markerManifest(t) {
  const dir = folder(t);
  const files = [["kitchen.webp","location"],["yard.webp","location"],["key.webp","object"],[page,"handout"]];
  const manifest = {
    theme:"storybook",
    images:files.map(([file,kind])=>({file,kind,description:file,caption:file})),
  };
  for (const [file] of files) writeFileSync(join(dir,file),bees.art.assets.get(file).bytes);
  return (change=()=>{})=>{
    const updated = structuredClone(manifest);
    change(updated.images);
    writeFileSync(join(dir,"images.json"),JSON.stringify(updated).replaceAll('"huge-number"',"1e400"));
    return illustrate(text,dir);
  };
}

test("painted areas must identify an object and fit the picture without overlapping each other",t=>{
  const load = markerManifest(t);
  const area = {image:"key.webp",x:0,y:50,width:20,height:50};
  assert.deepEqual(pictureObjectTargets(load(),sample.bees),[]);
  for (const index of [2,3]) {
    assert.throws(()=>load(images=>images[index].objectTargets=[area]),/objectTargets/);
  }
  for (const bad of [null,{},[null],[{...area,image:page}],[{...area,image:"absent.webp"}],
    [{...area,extra:true}],[{...area,x:-1}],[{...area,width:0}],[{...area,height:-1}],
    [{...area,y:50.1}],[{...area,width:"20"}],[{...area,x:"huge-number"}],
    [area,{...area,x:19.9}]]) {
    assert.throws(()=>load(images=>images[0].objectTargets=bad),/images\[0\]\.objectTargets/);
  }
  assert.doesNotThrow(()=>load(images=>images[0].objectTargets=[area,{...area,x:20}]));
});

test("painted objects follow the current view and list order without guessing from names or inventory",()=>{
  const swarm = {name:"Calm bees on the branch",image:"swarm.webp"};
  const other = {name:"Basket",image:"basket.webp"};
  const targets = (visibleObjects,inventory=[],image="orchard-swarm.webp")=>
    pictureObjectTargets(bees,{visibleObjects,inventory,image}).map(t=>t.index);
  assert.deepEqual(targets([other,swarm]),[1]);
  assert.deepEqual(targets([{...swarm,name:"Restless bees"},other]),[0]);
  assert.deepEqual(targets([other],[swarm]),[]);
  assert.deepEqual(targets([swarm,{...swarm,name:"Other bees"}]),[]);
  assert.deepEqual(targets([swarm],[{...other,name:swarm.name}]),[]);
  assert.deepEqual(targets([swarm],[],"orchard.webp"),[]);
  assert.deepEqual(targets([{...swarm,image:null}]),[]);
  for (const gate of ["gate","gate-open"]) {
    const images = [gate,"white-hive","straw-hive"].map(name=>({name,image:name+".webp"}));
    assert.deepEqual(targets(images,[],gate==="gate"?"yard.webp":"yard-open.webp"),[2,1,0]);
  }
});

test("exit marker lists are optional and only accept names with finite location percentages",t=>{
  const load = markerManifest(t);
  assert.deepEqual(load().art.assets.get("kitchen.webp").exitMarkers,[]);
  const marker = {marker:"south",x:0,y:100};
  assert.deepEqual(load(images=>images[0].exitMarkers=[marker]).art.assets.get("kitchen.webp").exitMarkers,[marker]);
  assert.throws(()=>load(images=>images[2].exitMarkers=[]), /images\[2\]\.exitMarkers/);
  for (const bad of [null,{},[null],[{...marker,marker:" "}],[{...marker,marker:"South\n"}],[{marker:"south",x:20}],
    [{...marker,x:"20"}],[{...marker,x:"huge-number"}],[{...marker,x:-0.1}],[{...marker,y:100.1}],
    [{...marker,object:"door"}]]) {
    assert.throws(()=>load(images=>images[0].exitMarkers=bad), /images\[0\]\.exitMarkers/);
  }
});

const kitchenScene = {...sample.bees,visibleObjects:[],exits:[]};
test("the model selects named exits independently of label wording and never sees coordinates",async t=>{
  const story = markerManifest(t)(images=>{
    images[0].exitMarkers = [{marker:"yard-door",x:82.5,y:48}];
    images[1].exitMarkers = [{marker:"kitchen-door",x:30,y:70}];
  });
  const prompts = [];
  const provider = mock(selected=>gameMaster(selected.module,"fake",async raw=>{
    prompts.push(raw);
    const scene = {...kitchenScene,location:"Bee yard",image:"yard.webp",exits:[{label:"Back to Tam",marker:"kitchen-door"},{label:"North",marker:null},{label:"Tunnel",marker:"yard-door"},{label:"Unmarked"}]};
    const answer = {...packet,reply:"You go out to the yard.",handout:null,scene};
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
  },{images:selected.art?.images}),selected => selected.art
    ? {...kitchenScene,exits:["sOuTh to the yard","Southbound","South-east to town","East","East to the lane","North-west to the sea"]
      .map((label,i)=>({label,marker:i===0?"yard-door":null}))}
    : {location:"Kitchen",description:"A door.",objective:"Find the bees.",exits:[],inventory:[],optionalObjectives:[]});
  const games = localGames(folder(t,()=>games.close()),[story,{...text,id:"text-bees"}],provider);
  const {token,data} = games.open();
  const start = await games.act(token,request(data,"start",{story:"bees"}));
  assert.deepEqual(start.game.exitMarkers,[{exit:"sOuTh to the yard",x:82.5,y:48}]);
  const moved = await games.act(token,request(start,"move",{text:start.game.exitMarkers[0].exit}));
  assert.deepEqual(moved.game.exitMarkers,[{exit:"Back to Tam",x:30,y:70}]);
  assert.deepEqual(moved.game.scene.exits,["Back to Tam","North","Tunnel","Unmarked"]);
  const undone = await games.act(token,request(moved,"undo"));
  assert.deepEqual(undone.game.exitMarkers,start.game.exitMarkers);
  const plain = await games.act(token,request(undone,"start",{story:"text-bees"}));
  assert.equal(Object.hasOwn(plain.game,"exitMarkers"),false);
  assert.equal(prompts.length,1);
  assert.match(prompts[0],/kitchen-door/);
  assert.doesNotMatch(prompts[0],/exitMarkers|82\.5|0–16 strings up to 160/);
});

test("a handout marker must name a location picture to travel from",t=>{
  const load = markerManifest(t);
  const marker = {from:"yard.webp",marker:"hedge",x:50,y:53};
  const story = load(images=>{
    images[3].exitMarkers = [marker];
    images.unshift(images.pop());
  });
  assert.deepEqual(story.art.assets.get(page).exitMarkers,[marker]);
  assert.throws(()=>load(images=>images[0].exitMarkers=[marker]), /images\[0\]\.exitMarkers\[0\]/);
  const {from,...withoutFrom} = marker;
  for (const bad of [withoutFrom,...[null,42,"absent.webp","key.webp",page].map(from=>({...marker,from}))]) {
    assert.throws(()=>load(images=>images[3].exitMarkers=[bad]), /images\[3\]\.exitMarkers\[0\].*from/);
  }
});

test("discovered handout markers follow the current picture and surviving history",async t=>{
  const exit = "East through the gap toward the lane";
  const story = markerManifest(t)(images=>{
    images[1].exitMarkers = [{marker:"door",x:25,y:25}];
    images[3].exitMarkers = [{from:"yard.webp",marker:"gap",x:97.25,y:53},
      {from:"yard.webp",marker:"tunnel",x:75,y:75}];
  });
  const yard = {...kitchenScene,location:"Bee yard",image:"yard.webp",exits:[{label:"North to the kitchen",marker:"door"},{label:exit,marker:"gap"}]};
  const kitchen = {...kitchenScene,exits:[{label:exit,marker:null}]};
  const replies = new Map([
    ["Enter yard",{scene:yard}],
    ["Search hedge",{handout:page}],
    ["Back to kitchen",{scene:kitchen}],
    ["Gap closes",{scene:{...yard,exits:[yard.exits[0]]}}],
    ["Two paths",{scene:{...yard,exits:[...yard.exits,{label:"Other path",marker:"gap"}]}}],
  ]);
  const prompts = [];
  const provider = mock(selected=>gameMaster(selected.module,"fake",async raw=>{
    prompts.push(raw);
    const {command} = JSON.parse(JSON.parse(raw).input[2].content);
    const answer = {...packet,scene:null,handout:null,...replies.get(command)};
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(answer)}]}]});
  },{images:selected.art.images}),()=>kitchenScene);
  const games = localGames(folder(t,()=>games.close()),[story],provider);
  const {token,data} = games.open();
  const step = (view,action,fields)=>games.act(token,request(view,action,fields));
  const move = (view,text)=>step(view,"move",{text});
  const markers = view=>view.game.exitMarkers;
  const north = {exit:"North to the kitchen",x:25,y:25};
  const gap = {exit, x:97.25,y:53,handout:page};
  const start = await step(data,"start",{story:"bees"});
  const arrived = await move(start,"Enter yard");
  assert.deepEqual(markers(arrived),[north]);
  assert.equal(games.picture(token,"bees",page),undefined);
  const search = request(arrived,"move",{text:"Search hedge"});
  const found = await games.act(token,search);
  assert.deepEqual(markers(found),[north,gap]);
  const away = await move(found,"Back to kitchen");
  assert.deepEqual(markers(away),[]);
  assert.ok(games.picture(token,"bees",page));
  const returned = await move(away,"Enter yard");
  assert.deepEqual(markers(returned),[north,gap]);
  const ambiguous = await move(returned,"Two paths");
  assert.deepEqual(markers(ambiguous),[north]);
  const closed = await move(ambiguous,"Gap closes");
  assert.deepEqual(markers(closed),[north]);
  let undone = closed;
  for (const previous of [ambiguous,returned,away,found,arrived]) {
    undone = await step(undone,"undo");
    assert.deepEqual(undone.game,previous.game);
  }
  assert.equal(games.picture(token,"bees",page),undefined);
  assert.deepEqual(await games.act(token,search),undone);
  assert.equal(prompts.length,6);
  assert.doesNotMatch(prompts.join("\n"),/exitMarkers|Unseen marker label|97\.25/);
});

test("rejected drafts and unverified receipts never make a page available",async t=>{
  for (const paused of [false,true]) {
    const provider=mock((story,audit)=>async()=>{
      if(paused) audit.receipts.push({reserved:true});
      return {...response,handout:page,scene:paused?null:{...kitchenScene,image:page}};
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
      if(text==="south")return {...response,scene:{...scene,location:"Bee yard",image:"yard.webp",exits:[{label:"North to the kitchen",marker:"kitchen-door"}],
        visibleObjects:[{name:"Straw hive",image:"straw-hive.webp"}]}};
      if(text==="Examine Straw hive")return {...response,handout:"low-view.webp",
        scene:{...scene,exits:[...scene.exits,{label:"Gap under the hedge",marker:"badger-gap"}]}};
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
    assert.equal(home.stories[0].cover,"thinking-bees.webp");
    assert.deepEqual(JSON.stringify(home).match(/[a-z-]+\.webp/g),["thinking-bees.webp"]);
    const cover = await get(origin()+"/covers/"+home.stories[0].cover);
    assert.equal(cover.status,200);
    assert.ok(Buffer.from(await cover.arrayBuffer()).equals(bees.coverBytes));
    assert.equal((await get(origin()+"/covers/last-entry.webp")).status,404);
    await picture("kitchen.webp",404);
    const start=await post(request(home,"start",{story:"bees"}));
    assert.equal(start.game.theme,theme);
    assert.doesNotMatch(JSON.stringify(start),/last-entry|low-view|badger|orchard-swarm|knock three|catalog|never show/i);
    assert.equal(start.game.exitMarkers[0].exit,"South to the bee yard");
    await picture("kitchen.webp",200);
    await picture("kitchen.webp",404,other);
    await picture("kitchen.webp",404,cookie,"the-hollow-that-answers");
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
    assert.deepEqual(examine.game.exitMarkers.filter(m=>m.handout),[{exit:"Gap under the hedge",x:50,y:51,handout:"low-view.webp"}]);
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
