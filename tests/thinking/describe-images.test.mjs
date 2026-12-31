import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readThinkingFolder } from "../../game-server/thinking/folder.mjs";
import { describeImages } from "../../toolkit/describe-images.mjs";
import { webm } from "./webm-fixture.mjs";
import { prepare } from "../../scripts/shared/build-adventure.mjs";

const frontMatter = '---\nid: island\ntitle: "Island"\n---\n';

function draft(t) {
  const root = mkdtempSync(join(tmpdir(),"review-test-"));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  const dir = join(root,"images");
  mkdirSync(dir);
  const module = join(root,"module.md");
  writeFileSync(module,frontMatter + "Private adventure solution.");
  const file = join(dir,"images.json");
  const images = [
    {file:"quay.webp",kind:"location",description:"On shore.",caption:"Timbers.",exitMarkers:[{marker:"boat",x:5,y:25}]},
    {file:"bank.webp",kind:"reverse",from:["quay.webp"],caption:"Across the water."},
    {file:"raft.webp",kind:"object",description:"When tied up.",caption:"A raft."},
    {file:"chart.webp",kind:"handout",description:"On inspection.",caption:"The coast."}
  ];
  const art = readFileSync(new URL("../shared/fixtures/cover.webp",import.meta.url));
  for (const image of images) writeFileSync(join(dir,image.file),art);
  writeFileSync(file,JSON.stringify({theme:"journal",images},null,2)+"\n");
  const revision = readThinkingFolder(root).hash;
  const apply = edits => describeImages(root,true,[JSON.stringify({revision,images:edits})]);
  return {root,dir,module,file,images,art,apply,revision};
}

test("a fresh reviewer sees anonymous WebPs only, including reverse views", async t => {
  const {root,images,art,revision} = draft(t);
  const task = await describeImages(root);
  t.after(() => rmSync(task.review.directory,{recursive:true,force:true}));
  assert.equal(task.revision,revision);
  assert.match(task.review.task,/every supplied WebP/);
  assert.match(task.review.task,/one observation per anonymous ID/);
  assert.match(task.review.task,/foreground.*background/);
  assert.match(task.review.task,/unchecked/);
  assert.match(task.coordinator,/unchanged backgrounds/);
  assert.match(task.coordinator,/account for every ID/);
  assert.match(task.coordinator,/location illustration itself/);
  assert.match(task.coordinator,/icons and clickable areas separately/);
  assert.doesNotMatch(JSON.stringify(task.review), /quay|raft|chart|solution|island|timbers|shore|bank/i);
  assert.deepEqual(Object.values(task.key).sort(), images.map(i=>i.file).sort());
  assert.deepEqual(readdirSync(task.review.directory).sort(), Object.keys(task.key).sort());
  for (const id of Object.keys(task.key)) {
    assert.match(id,/^[a-f0-9-]{36}\.webp$/);
    assert.deepEqual(readFileSync(join(task.review.directory,id)),art);
  }
});

test("every WebM kind supports optional loopStart seconds outside the GM briefing",t=>{
  const {dir,root,file,images} = draft(t);
  const entry = {kind:"location",file:"tide.webm",description:"Water rises."};
  writeFileSync(join(dir,entry.file),webm());
  function load(image) {
    writeFileSync(file,JSON.stringify({theme:"journal",images:[...images,image]}));
    return readThinkingFolder(root);
  }
  for (const loop of [true,false,null]) assert.throws(()=>load({...entry,loop}),/\.loop is obsolete/);
  for (const field of ["loopStart","stillAt"]) {
    for (const time of [false,true,null,"0",[],{},-0.01,1,1.1])
      assert.throws(()=>load({...entry,[field]:time}),new RegExp(field));
    assert.throws(()=>load({...entry,file:"still.webp",[field]:0}),new RegExp(field+".*WebM"));
  }
  for (const image of [entry,{...entry,kind:"object"},{...entry,kind:"handout",caption:"Water."},
    {kind:"reverse",file:entry.file,from:["quay.webp"],caption:"Water."}]) {
    const once = load(image).art;
    assert.equal(once.assets.get(entry.file).loopStart,undefined);
    for (const loopStart of [0,0.75]) {
      const stillAt=0.75-loopStart;
      const art = load({...image,loopStart,stillAt}).art;
      assert.equal(art.assets.get(entry.file).loopStart,loopStart);
      assert.equal(art.assets.get(entry.file).stillAt,stillAt);
      assert.deepEqual(art.images,once.images);
    }
  }
});

test("review and packaging preserve whole and tail loops without revealing names to the reviewer",async t=>{
  const {dir,root,file,images} = draft(t);
  for (const [name,loopStart] of [["whole.webm",0],["tail.webm",0.5],["once.webm",undefined]]) {
    writeFileSync(join(dir,name),webm());
    images.push({file:name,kind:"object",description:"Private object.",loopStart,
      ...(name==="once.webm" && {stillAt:0.4})});
  }
  writeFileSync(file,JSON.stringify({theme:"journal",images}));
  const {review,key} = await describeImages(root);
  t.after(()=>rmSync(review.directory,{recursive:true,force:true}));
  const id = file=>Object.keys(key).find(name=>key[name]===file);
  assert.deepEqual(review.loopStarts,{[id("whole.webm")]:0,[id("tail.webm")]:0.5});
  assert.deepEqual(review.stillTimes,{[id("once.webm")]:0.4});
  assert.doesNotMatch(JSON.stringify(review),/whole\.webm|tail\.webm|once\.webm|Private object/);
  const built = JSON.parse(prepare(root).files.get("images/images.json")).images;
  assert.deepEqual(built.slice(-3).map(image=>image.loopStart),[0,0.5,undefined]);
  assert.equal(built.at(-1).stillAt,0.4);
});

test("blind review preserves timed video and applies only checked descriptions from this revision",async t=>{
  const {dir,root,file,images} = draft(t);
  const clip = join(dir,"tide.webm");
  const original = webm({title:"private solution"});
  writeFileSync(clip,original);
  images.push({kind:"location",file:"tide.webm",description:"When the tide turns.",caption:"Water rises."});
  writeFileSync(file,JSON.stringify({theme:"journal",images}));
  const {review,key,revision} = await describeImages(root);
  t.after(()=>rmSync(review.directory,{recursive:true,force:true}));
  const id = Object.keys(key).find(id=>key[id]==="tide.webm");
  assert.match(id,/^[a-f0-9-]{36}\.webm$/);
  assert.ok(!Object.hasOwn(review,"loopStarts"));
  const copy = readFileSync(join(review.directory,id));
  assert.equal(copy.length,original.length);
  assert.doesNotMatch(copy.toString("latin1"),/private/i);
  assert.deepEqual(readThinkingFolder(root).art.assets.get("tide.webm").bytes,copy);
  assert.deepEqual(prepare(root).files.get("images/tide.webm"),copy);
  assert.deepEqual(readFileSync(clip),original);
  writeFileSync(clip,copy);
  const built = readThinkingFolder(root);
  writeFileSync(clip,original);
  assert.deepEqual(readThinkingFolder(root),built);
  assert.match(review.task,/normal speed.*join.*timestamps.*state changes.*unsampled.*unchecked/);
  assert.doesNotMatch(JSON.stringify(review),/tide|solution|quay/i);
  const apply = changes=>describeImages(root,true,[JSON.stringify({revision,images:changes})]);
  // Even a metadata-only edit invalidates the coordinator's key.
  writeFileSync(clip,webm({title:"private outcomes"}));
  const edit = {file:"tide.webm",description:"When the tide turns. A wave breaks."};
  await assert.rejects(apply([edit]),/adventure changed/);
  writeFileSync(clip,original);
  await apply([edit]);
  const after = JSON.parse(readFileSync(file)).images;
  assert.deepEqual(after.slice(0,4),images.slice(0,4));
  assert.deepEqual(after[4],{...images[4],...edit});
  writeFileSync(clip,webm({audio:true}));
  await assert.rejects(describeImages(root),/WebM/);
});

test("blind review omits embedded captions and prompts without changing the original",async t => {
  const {dir,root,art} = draft(t);
  const filename = join(dir,"quay.webp");
  const chunk = Buffer.from("XMP \x06\x00\x00\x00secretEXIF\x06\x00\x00\x00author","latin1");
  const marked = Buffer.concat([art,chunk]);
  marked.writeUInt32LE(marked.length-8,4);
  writeFileSync(filename,marked);
  const {review,key} = await describeImages(root);
  t.after(() => rmSync(review.directory,{recursive:true,force:true}));
  const id = Object.keys(key).find(name=>key[name]==="quay.webp");
  assert.deepEqual(readFileSync(join(review.directory,id)),art);
  assert.deepEqual(readFileSync(filename),marked);
});

test("only reviewed private descriptions change, leaving public text, layout and controls intact", async t => {
  const {root,file,apply} = draft(t);
  const original = readFileSync(file,"utf8");
  const description = 'On shore. A sign reads "Ferry $1".';
  await apply([{file:"quay.webp",description},{file:"chart.webp",description:"On inspection. Two islands."}]);
  assert.equal(readFileSync(file,"utf8"),original.replace('"On shore."',JSON.stringify(description))
    .replace("On inspection.","On inspection. Two islands."));
  const {art} = readThinkingFolder(root);
  assert.equal(art.assets.get("quay.webp").caption,"Timbers.");
  assert.deepEqual(art.images[0],{kind:"location",file:"quay.webp",description,markers:["boat"]});
  assert.equal(art.images.length,3);
  assert.equal(art.images[1].description,"When tied up.");
  assert.equal(art.reverseViews[0].file,"bank.webp");
});

test("partial edits preserve original escapes and private permissions",async t => {
  const {root,file} = draft(t);
  const escaped = readFileSync(file,"utf8").replace("When tied up.","A caf\\u00e9.");
  writeFileSync(file,escaped);
  if (process.platform !== "win32") chmodSync(file,0o600);
  const revision = readThinkingFolder(root).hash;
  const images = [{file:"quay.webp",description:"On shore. Planks."}];
  await describeImages(root,true,[JSON.stringify({revision,images})]);
  assert.equal(readFileSync(file,"utf8"),escaped.replace("On shore.","On shore. Planks."));
  if (process.platform !== "win32") assert.equal(statSync(file).mode & 0o777,0o600);
});

test("invalid partial edits and oversized input leave the original untouched", async t => {
  const {root,dir,file,apply} = draft(t);
  const old = readFileSync(file);
  const valid = {file:"raft.webp",description:"When tied up. Three logs."};
  for (const invalid of [valid,null,{...valid,caption:"spoiler"},{...valid,file:"bank.webp"},
    {...valid,file:"../module.md"},{...valid,description:"x".repeat(321)},{...valid,description:"two\nlines"}]) {
    await assert.rejects(apply([valid,invalid]));
    assert.deepEqual(readFileSync(file),old);
  }
  await assert.rejects(describeImages(root,true,["x".repeat(65536),"x"]),/64 KiB/);
  await assert.rejects(describeImages(root,true,[Buffer.from([255])]),/utf-8/);
  await assert.rejects(apply([]));
  assert.equal(readdirSync(dir).length,5);
});

test("a review expires when the module, manifest or any WebP changes",async t => {
  for (const change of ["module","manifest","art"]) {
    const {module,dir,file,art,apply} = draft(t);
    if (change === "module") writeFileSync(module,frontMatter + "Changed opening.");
    if (change === "manifest") writeFileSync(file,readFileSync(file,"utf8").replace("Timbers.","Planks."));
    if (change === "art") {
      art[art.length-1] ^= 1;
      writeFileSync(join(dir,"bank.webp"),art);
    }
    const before = readFileSync(file);
    await assert.rejects(apply([{file:"quay.webp",description:"On shore. A pier."}]),/changed/);
    assert.deepEqual(readFileSync(file),before);
  }
});
