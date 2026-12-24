import {test} from "node:test";
import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdirSync,mkdtempSync,readFileSync,rmSync,unlinkSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {buildAdventure, prepare} from "../../scripts/shared/build-adventure.mjs";
import {readThinkingFolder} from "../../game-server/thinking/folder.mjs";
import {startPreviewServer} from "../../toolkit/preview.mjs";

const guides = {images:"ILLUSTRATIONS", voices:"VOICES", effects:"EFFECTS"};
const path = kind => kind+"/"+kind+".json";
function fixture(t) {
  const root=mkdtempSync(join(tmpdir(),"thinking-media-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const dir=join(root,"draft"), out=join(root,"out");
  mkdirSync(dir);
  const write=(name,data)=>writeFileSync(join(dir,name),typeof data==="string" ? data : JSON.stringify(data));
  write("listing.json",{id:"landing",title:"The landing",description:"Cross."});
  write("module.md","Call the boat.");
  write("assets.json",[]);
  write("index.html","Test __DISCLOSURE__");
  const lists={};
  for (const [kind,guide] of Object.entries(guides)) {
    const markdown=readFileSync(new URL("../../authoring/thinking/"+guide+".md",import.meta.url),"utf8");
    const data=JSON.parse(markdown.match(/\x60{3}json\s+([\s\S]*?)\x60{3}/)[1]);
    lists[kind]=data;
    mkdirSync(join(dir,kind));
    write(path(kind),data);
    for(const {file} of data[kind]) if(file)
      writeFileSync(join(dir,kind,file),kind==="images" ?
        readFileSync(new URL("../../authoring/classic/templates/cover.webp",import.meta.url)) : "ID3:fixture");
  }
  return {dir,out,write,lists};
}

test("all three guide examples build together using only validated fields", t=>{
  const {dir,out,write,lists}=fixture(t);
  const source=readThinkingFolder(dir);
  for (const [kind,data] of Object.entries(lists)) {
    write(path(kind),JSON.stringify(data).replace('"description":','"description":"discarded","description":'));
    write(kind+"/unused.txt","unused");
  }
  const built=buildAdventure(dir,out);
  assert.deepEqual(readThinkingFolder(built),source);
  const {files}=prepare(dir);
  for(const kind of Object.keys(lists)) {
    const content=files.get(path(kind));
    assert.doesNotMatch(content,/discarded/);
    assert.deepEqual(JSON.parse(content)[kind],lists[kind][kind]);
    assert.equal(files.has(kind+"/unused.txt"),false);
  }
  assert.equal(buildAdventure(dir,out),built);
  writeFileSync(join(built,"voices","extra.json"),"private");
  assert.throws(()=>buildAdventure(dir,out),/Unexpected/);
  assert.equal(readFileSync(join(built,"voices","extra.json"),"utf8"),"private");
});

test("a full voices file without a narrator stays within the build limit", t=>{
  const {dir,out,write}=fixture(t);
  const readings=Array.from({length:88},(_,i)=>({text:i+"水".repeat(1980)}));
  readings.push({text:""});
  const data={voices:[],readings};
  const spare=512*1024-Buffer.byteLength(JSON.stringify(data));
  assert.ok(spare>0 && spare<=2000);
  readings.at(-1).text="x".repeat(spare);
  assert.equal(Buffer.byteLength(JSON.stringify(data)),512*1024);
  write(path("voices"),data);
  const built=buildAdventure(dir,out);
  assert.equal(readThinkingFolder(built).cast.narrator,"Darian");
  assert.equal(readThinkingFolder(built).hash,readThinkingFolder(dir).hash);
});

test("the serialized image list also fits the limit when coordinates expand", t=>{
  const {dir,write,lists}=fixture(t);
  const location=lists.images.images[0];
  const markers=Array.from({length:1550},(_,i)=>({marker:"m"+i,x:1e-6,y:1e-6}));
  const source=JSON.stringify({...lists.images,images:[{...location,exitMarkers:markers}]})
    .replaceAll("0.000001","1e-6");
  assert.ok(Buffer.byteLength(source)<=65536);
  assert.ok(Buffer.byteLength(JSON.stringify(JSON.parse(source)))>65536);
  write(path("images"),source);
  assert.throws(()=>prepare(dir),/64 KiB/);
});

test("the same description rule applies to every GM choice and old formats fail closed", t=>{
  const {dir,write,lists}=fixture(t);
  for(const [kind,data] of Object.entries(lists)) {
    const entry=data[kind][0];
    const change=description=>write(path(kind),{...data,[kind]:[{...entry,description},...data[kind].slice(1)]});
    change("x".repeat(320));
    assert.doesNotThrow(()=>prepare(dir));
    for(const value of ["x".repeat(321),1,null,["text"]," ","a\nb","a\u2028b","a\u2029b","a\u0085b","a\u202eb"]) {
      change(value);
      assert.throws(()=>prepare(dir),/description/);
    }
    write(path(kind),{...data,[kind]:{}});
    assert.throws(()=>prepare(dir));
    write(path(kind),data);
  }
  for(const kind of ["images","effects"]) {
    const data=lists[kind], sample=data[kind][0];
    for(const stem of ["../hidden","con","Mixed_case","x".repeat(60)]) {
      write(path(kind),{...data,[kind]:[{...sample,file:stem+(kind==="images"?".webp":".mp3")}]});
      assert.throws(()=>prepare(dir),/file/);
    }
    write(path(kind),data);
  }
  write("cast.json",lists.voices);
  assert.throws(()=>prepare(dir),/voices\/voices.json/);
  unlinkSync(join(dir,"cast.json"));
  for(const old of [[{name:"river",loop:true,description:"River."}],{effects:[{name:"river",loop:true,description:"River."}]}]){
    write(path("effects"),old);
    assert.throws(()=>prepare(dir));
  }
});

test("one GM request gets the three lists, one private observation records the choices",async t=>{
  const {dir,lists}=fixture(t);
  const observations=[];
  let calls=0;
  const send=async raw=>{
    calls++;
    const {input}=JSON.parse(raw);
    const stable=JSON.parse(input[1].content[0].text), dynamic=JSON.parse(input[2].content);
    assert.deepEqual(stable.images,lists.images.images.filter(i=>i.kind!=="reverse")
      .map(({file,kind,description})=>({file,kind,description})));
    assert.deepEqual(stable.voices,lists.voices.voices.map(({name,description})=>({name,description})));
    assert.deepEqual(stable.effects,lists.effects.effects);
    assert.equal(dynamic.cast.narrator,"Guide");
    assert.equal(dynamic.ambience,null);
    assert.doesNotMatch(input[1].content[0].text,/fallback|readings|bank.webp|\x22alt\x22/);
    const scene={location:"Landing",description:"The river.",objective:"Cross.",exits:[],inventory:[],
      optionalObjectives:[],image:"landing.webp",visibleObjects:[{name:"Branch",image:"branch.webp"}]};
    const value={reply:"Wait here.",scene,edits:[],outcome:"playing",handout:null,newlySolved:[],
      performance:{reply:[{speaker:"Ferryman",cue:"warmly"}],images:[{file:"branch.webp",cue:"softly"}]},
      effects:{ambience:"river.mp3"},playtest:{issues:[],entertainment:[],challenge:[]}};
    return Response.json({status:"completed",output:[{type:"message",role:"assistant",
      content:[{type:"output_text",text:JSON.stringify(value)}]}]});
  };
  const server=await startPreviewServer(dir,{playerDir:dir,send,speech:{},onPlaytest:row=>observations.push(row)});
  t.after(server.close);
  const url=server.url+"/api/thinking";
  const menu=await fetch(url);
  const {revision}=await menu.json();
  const response=await fetch(url,{method:"POST",headers:{origin:server.url,"Content-Type":"application/json",
    cookie:menu.headers.get("set-cookie").split(";")[0]},body:JSON.stringify({revision,id:randomUUID(),action:"start",story:"landing"})});
  assert.equal(response.status,200);
  assert.equal(calls,1);
  const view=await response.json();
  assert.ok(view.game.effects.ambience);
  assert.equal(view.game.scene.image,"landing.webp");
  assert.equal(view.game.voice,true);
  for(const [kind,data] of Object.entries(lists))
    for (const {description} of data[kind]) if(description) assert.ok(!JSON.stringify(view).includes(description));
  assert.doesNotMatch(JSON.stringify(view),/river\.mp3|bell\.mp3|Ferryman|warmly/);
  assert.equal(observations.length,1);
  const [turn]=observations;
  assert.equal(turn.images.scene,"landing.webp");
  assert.equal(turn.voices.reply[0].speaker,"Ferryman");
  assert.deepEqual(turn.voices.images,[{file:"branch.webp",speaker:"narrator",cue:"softly"}]);
  assert.equal(turn.effects.ambience,"river.mp3");
});
