// Offline parity, not an evaluation of a live Game Master's decisions.
// The model substitute gets exactly the production request. All assertions,
// fixture filenames and host operations stay on this side of the boundary.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { basename, join } from "node:path";
import { test } from "node:test";
import { runWalkthrough } from "universal-adventure-interface/walk";
import { readThinkingFolder } from "../../adventure/read-folder.mjs";
import { localFolders } from "../../scripts/dev/catalog.mjs";
import { configuredGame } from "../../session/configured.mjs";
import { createSession as nativeSession } from "../../session/create-session.mjs";
import { callLanguageModel, route } from "../../templates/the-last-ferry/tests/language-fixture.mjs";
import { createSession as portable } from "./ferry.mjs";

const frame = raw => JSON.parse(raw).input[2].content;
const response = text => Response.json({status:"completed",output:[
  {type:"message",role:"assistant",content:[{type:"output_text",text}]},
]});
const ferry = configuredGame(readThinkingFolder("templates/the-last-ferry"),{
  provider:{assistant:true,async send(raw,signal) {
    return response(await callLanguageModel({input:frame(raw),signal}));
  }},
});
for (const [mode,create] of [["portable",portable],["configured",ferry.createSession]]) {
  test(mode+" follows the same Ferry walkthrough through both endings",async()=>{
    const victory = {status:"ended",outcome:"victory",screen:"end",input:"none",location:"Ferry"};
    await runWalkthrough(create,{name:"Ferry",opening:{location:"Pier",turn:0,input:"line"},steps:[
      {command:route[0],expect:{textContains:"spoon",createsUndoPoint:false}},
      {command:route[1],expect:{inventory:["Wooden spoon"]}},
      {command:route[2],expect:{textContains:"signal her?"}},
      {command:route[3],expect:{exits:["Gangplank"]}},
      {control:"save",name:"pier"},
      {command:route[4]},
      {command:route[5],expect:{...victory,textContains:"grins",turn:6}},
      {control:"undo",expect:{turn:5,screen:"play"}},
      {control:"redo",expect:victory},
      {control:"restore",name:"pier",expect:{turn:4}},
      {command:route[5],expect:{...victory,textContains:"ink run",turn:5}},
      {control:"restart",expect:{turn:0,inventory:[]}},
    ]});
  });
}

function* scenarios(folder) {
  const tests = join(folder,"tests");
  const read = file => JSON.parse(readFileSync(join(tests,file),"utf8"));
  const files = readdirSync(tests).filter(file=>file.endsWith(".json"));
  const initial = files.includes("opening.json") ? read("opening.json") :
    {location:"Start",description:"Offline fixture.",exits:[],inventory:[],objective:"Explore.",optionalObjectives:[]};
  for (const file of files) {
    if (file === "opening.json") continue;
    const data = read(file);
    if (file === "illustrations.json" || file === "use.json") {
      // A manually staged scene starts its own route, never a fictitious player command.
      yield {name:file,scene:initial,steps:data.filter(step=>!step.setup)};
      for (const step of data.filter(step=>step.setup)) {
        const source = data.find(row=>row.save===step.from);
        const {memory,item,name} = step.setup;
        const scene = {...initial,image:source.image,exits:[],visibleObjects:[],inventory:[{image:item,name}]};
        yield {name:file+" staged",scene,memory,steps:[{...step,from:undefined}]};
      }
      continue;
    }
    const groups = file === "smoker.json" ? data.map(pairs=>({moves:pairs.map(([text])=>text)})) :
      file === "discovery.json" ? [{moves:data.map(([text])=>text)}] : data.moves ? [data] : data;
    for (const [key,{scene=initial,memory,moves}] of Object.entries(groups)) {
      assert.ok(moves?.length,"Unknown fixture "+file);
      yield {name:file+" "+key,scene,memory,steps:moves.map(text=>({text}))};
    }
  }
}

// Illustrations use markers and object IDs. Give mock views predictable labels
// in place of model-written names, then select commands from the current scene.
function mockScene(story,previous,step,steps,index) {
  if (!story.art) return null;
  const image = step.image ?? previous.image;
  const markers = story.art.images.find(entry=>entry.file===image)?.markers ?? [];
  const scene = {...previous,image,exits:markers.map(marker=>({marker,label:marker}))};
  const next = step.save ? steps.find(row=>row.from===step.save && row.use) : steps[index+1];
  if (next?.use) {
    const item = name=>({name,image:name+".webp"});
    scene.inventory = [item(next.use[0])];
    scene.visibleObjects = [item(next.use[1])];
  }
  return scene;
}

function commandFor(step,scene) {
  if (step.exit) return "Go via "+JSON.stringify(scene.exits.find(e=>e.marker===step.exit).label);
  if (step.use) {
    const item = (list,id)=>list.find(o=>o.image===id+".webp").name;
    return "Use "+item(scene.inventory,step.use[0])+" on "+item(scene.visibleObjects,step.use[1]);
  }
  assert.equal(typeof step.text,"string");
  return step.text;
}

function expected(view,result) {
  return {screen:view.screen,turn:view.turn,status:result.status,location:view.location.name,
    description:view.location.description,objective:view.objective,textContains:result.parts[0].text,
    exits:view.exits.map(e=>e.label).sort(),inventory:view.inventory.map(i=>i.name).sort(),
    ...(view.visibleObjects && {objects:view.visibleObjects.map(i=>i.name).sort()}),
    ...(result.createsUndoPoint!==undefined && {createsUndoPoint:result.createsUndoPoint})};
}

async function compare(story,{name,scene,memory,steps}) {
  const transcript = [];
  let answer;
  const native = nativeSession(story,{provider:{assistant:true,async send(raw) {
    transcript.push({input:frame(raw),answer});
    return response(answer);
  }}});
  function reply(index,scene,step={}) {
    return JSON.stringify({reply:"Rehearsal "+index+".",scene,outcome:step.outcome ?? "playing",
      edits:index ? [{append:"Move "+index+"."}] : memory ? [{write:memory}] : [],
      ...(story.art && {handout:step.handout ?? null,newlySolved:index ? ["Step "+index] : []})});
  }
  answer = reply(0,scene);
  const opening = await native.start();
  const walk = {name,opening:expected(native.getPlayerView(),opening),steps:[]};
  const saved = new Map();
  function save(key) {
    saved.set(key,native.snapshot());
    walk.steps.push({control:"save",name:key});
  }
  if (steps.some(s=>s.from==="start")) save("start");
  for (const [index,step] of steps.entries()) {
    if (step.from) {
      native.restore(saved.get(step.from));
      walk.steps.push({control:"restore",name:step.from});
    }
    const prior = native.snapshot().game.state.scene;
    const command = commandFor(step,prior);
    answer = reply(index+1,mockScene(story,prior,step,steps,index),step);
    const result = await native.execute(command);
    walk.steps.push({command,expect:expected(native.getPlayerView(),result)});
    if (step.save) save(step.save);
  }
  assert.equal(transcript.length,steps.length+1);
  const observed = [];
  const shared = configuredGame(story,{provider:{assistant:true,async send(raw) {
    observed.push(frame(raw));
    return response(transcript[observed.length-1].answer);
  }}});
  const result = await runWalkthrough(shared.createSession,walk);
  assert.equal(result.steps,walk.steps.length);
  assert.equal(observed.length,transcript.length);
  for (const [i,input] of observed.entries()) {
    // Keep private model input out of test diagnostics.
    assert.ok(input===transcript[i].input,name+" differs at model request "+i);
  }
  return result.steps-steps.length;
}

for (const folder of localFolders("thinking")) {
  test("native and shared Thinking commands agree for "+basename(folder),async t=>{
    const story = readThinkingFolder(folder);
    let routes=0,commands=0,controls=0;
    for (const fixture of scenarios(folder)) {
      controls += await compare(story,fixture);
      commands += fixture.steps.length;
      routes++;
    }
    assert.ok(routes>0 && commands>0);
    t.diagnostic([routes+" routes",commands+" commands",controls+" controls"].join(", "));
  });
}
