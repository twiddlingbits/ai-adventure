import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { thinkingServer } from "../../scripts/dev/dev-server.mjs";
import { buildAdventure } from "../../adventure/build.mjs";
import { buildMenu } from "../../scripts/build-adventure.mjs";
import { projectRoot } from "../../adventure/files.mjs";
import { catalogFolder, thinkingFolders, hasCatalog, catalogFolders, localFolders } from "../../scripts/dev/catalog.mjs";
import { readThinkingFolder } from "../../scripts/dev/stories.mjs";
import { checkUpdated, difficulties } from "../../adventure/listing.ts";

test("the publishing guide documents every shared listing difficulty",()=>{
  const guide = readFileSync("authoring/PUBLISH.md","utf8");
  for (const difficulty of difficulties) assert.ok(guide.includes(difficulty));
});

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(),"adventure-build-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}

test("source dates preserve partial precision and reject invalid calendar dates",()=>{
  for (const date of ["0001","1977-03","1982-11-18","2000-02-29","9999-12-31"])
    assert.doesNotThrow(()=>checkUpdated(date));
  for (const date of [undefined,null,2026,"0000","2026-00","2026-13","1977-3","1900-02-29",
    "2026-02-29","2027-04-31","2027-01-00","2027-01-01T01:02:03Z"," 2027","2027\n"])
    assert.throws(()=>checkUpdated(date),/updated/);
});

test("the author file is unique and its public listing must agree before building",t=>{
  const folder = workspace(t);
  const module = readFileSync("examples/bell-in-the-fog/module.aak.md");
  const card = JSON.parse(readFileSync("examples/bell-in-the-fog/listing.json"));
  const old = join(folder,"module.md");
  writeFileSync(old,module);
  assert.throws(()=>readThinkingFolder(folder),/Rename module\.md to module\.aak\.md/);
  writeFileSync(join(folder,"module.aak.md"),module);
  assert.throws(()=>readThinkingFolder(folder),/Keep only module\.aak\.md/);
  rmSync(old);
  assert.equal(readThinkingFolder(folder).id,card.id);
  for (const extra of [{entry:"module.md"},{edition:"classic"},{title:"Different"},{id:"other"},
    {engine:"other/engine"},{requires:[]},{updated:undefined},{updated:"2023-02-29"},{hidden:"secret"}]) {
    writeFileSync(join(folder,"listing.json"),JSON.stringify({...card,...extra}));
    assert.throws(()=>readThinkingFolder(folder),/listing\.json/);
  }
});

test("a partially checked out catalog is an error even for local use", t => {
  const dir = workspace(t);
  assert.throws(() => hasCatalog(dir), /package.json/);
  writeFileSync(join(dir, "package.json"), "{}");
  assert.equal(hasCatalog(dir), true);
});

test("the development server serves the shared player modules but keeps game source private", async t => {
  const dir = workspace(t);
  writeFileSync(join(dir, "module.aak.md"), "Private test data");
  const server = thinkingServer(dir, {name:"offline"}, []);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const origin = "http://127.0.0.1:" + server.address().port;
    for (const path of ["/shared/audio-mix.mjs", "/session/player-view.mjs", "/story-card.js"]) {
      const response = await fetch(origin + path);
      assert.equal(response.status, 200, path);
      assert.match(response.headers.get("content-type"), /^text\/javascript\b/);
      assert.ok((await response.text()).length > 0);
    }
    assert.equal((await fetch(origin + "/module.aak.md")).status, 404);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("a local menu with only drafts cannot be hidden by an old catalog filter", async t => {
  const dir = workspace(t);
  const draft = readThinkingFolder(join(projectRoot, "examples/bell-in-the-fog"));
  const server = thinkingServer(dir, {name:"offline"}, [draft]);
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const response = await fetch("http://127.0.0.1:" + server.address().port + "/api/thinking");
    const data = await response.json();
    assert.deepEqual(data.stories.map(story => story.id), ["bell"]);
    assert.equal(data.catalogIds, undefined);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});

test("the publisher maps arbitrary selectors to safe listing paths",t=>{
  const root = workspace(t);
  const setup = path=>writeFileSync(join(root,"package.json"),JSON.stringify({uai:{listings:{demo:path}}}));
  for (const path of ["../test", "..\\test", "/test", "draft/module.aak.md", "./../listing.json",
    "./games/../../listing.json", "./draft/module.aak.md", ".", "", null]) {
    setup(path);
    assert.throws(()=>thinkingFolders(root),/Invalid publisher listing path/);
  }
  const dir = join(root,"shelf","harbor");
  mkdirSync(dir,{recursive:true});
  writeFileSync(join(dir,"listing.json"),JSON.stringify({engine:"ai-adventure-kit/engine",id:"bell"}));
  setup("./shelf/harbor/listing.json");
  assert.equal(thinkingFolders(root).get("demo"),dir);
  const catalog = catalogFolders("thinking");
  assert.equal(catalog.length > 0, hasCatalog());
  assert.deepEqual(localFolders("thinking").slice(0,catalog.length),catalog);
});

test("source folders keep walkthroughs and commands under tests, including off-menu examples",()=>{
  const examples = join(projectRoot, "examples");
  const sources = catalogFolders("thinking");
  for (const entry of readdirSync(examples, {withFileTypes: true})) {
    if (entry.isDirectory()) sources.push(join(examples, entry.name));
  }
  for (const dir of sources) {
    const loose = readdirSync(dir).filter(file => file.endsWith(".case.json") || file === "commands.json");
    assert.deepEqual(loose, [], "Move " + loose.join(", ") + " into " + join(dir, "tests"));
  }
});

test("every private menu entry runs from its own build with identical rules, pictures and save identity",t=>{
  const root = workspace(t);
  const builds = buildMenu(root);
  for (const engine of ["thinking"]) {
    const load = readThinkingFolder;
    const originals = localFolders(engine);
    assert.equal(builds[engine].length,originals.length);
    for (const [index,path] of builds[engine].entries()) {
      const source = load(originals[index]);
      const built = load(path);
      assert.deepEqual(built,source);
      const expected = ["module.aak.md"];
      if (source.description) expected.push("listing.json");
      if (source.art) expected.push("images");
      if (source.cast?.manifest) expected.push("voices");
      if (source.narration) expected.push("narration");
      if (source.effects) expected.push("effects");
      if (source.coverBytes) expected.push("cover.webp");
      assert.deepEqual(readdirSync(path).sort(),expected.sort());
      if (source.art) assert.deepEqual(readdirSync(join(path,"images")).sort(),["images.json",...source.art.assets.keys()].sort());
    }
  }
  assert.deepEqual(buildMenu(root),builds);
  assert.throws(()=>buildAdventure(builds.thinking[0],root),/overlaps source/);
  const first = builds.thinking[0];
  writeFileSync(join(first,"module.aak.md"),readFileSync(join(first,"module.aak.md"),"utf8").replace(/^id: .+$/m,"id: other"));
  const card = join(first,"listing.json");
  if (existsSync(card)) {
    assert.throws(()=>readThinkingFolder(first),/listing.json/);
    writeFileSync(card,JSON.stringify({...JSON.parse(readFileSync(card)),id:"other"}));
  }
  assert.throws(()=>buildMenu(root,mode=>mode==="thinking" ? [localFolders(mode)[0],first] : []),/overlaps source/);
  assert.equal(readThinkingFolder(first).id,"other");
});

test("Thinking reads only the identity header and keeps its prose private without a listing",t=>{
  const draft = workspace(t);
  const prose = "# A secret revealed later\n\n---\nKeep the name hidden.";
  const save = header=>writeFileSync(join(draft,"module.aak.md"),"---\r\n"+header+"\r\n---\r\n"+prose);
  for(const header of ["id: bell","id: bell\nid: foo","title: Test\ntitle: Again",
    "id: ../escape\ntitle: Test","id: bell\ntitle: \" \"","id: bell\ntitle: \"two\\nlines\"",
    "id: bell\ntitle: Test\nsecret: x","id: bell\ntitle: [array]",
    "id: bell\ntitle: - Storm","id: bell\ntitle: Word:","id: bell\ntitle: ,oops"]){
    save(header);
    assert.throws(()=>readThinkingFolder(draft),/front matter/);
  }
  save('title: "The Bell: Dawn"\nid: bell');
  const story = readThinkingFolder(draft);
  assert.equal(story.title,"The Bell: Dawn");
  assert.equal(story.id,"bell");
  assert.equal(story.description,undefined);
  assert.equal(story.module,prose);
  assert.equal("opening" in story,false);
  save("id: bell\ntitle: 'The Bell''s Toll'");
  assert.equal(readThinkingFolder(draft).hash,story.hash);
  assert.equal(readThinkingFolder(draft).title,"The Bell's Toll");
});



test("a change of difficulty or play time updates the listing without changing a Thinking save",t=>{
  const root = workspace(t);
  const draft = join(root,"sample");
  cpSync("examples/bell-in-the-fog",draft,{recursive:true});
  const previous = readThinkingFolder(draft);
  const listing = JSON.parse(readFileSync(join(draft,"listing.json")));
  const write = extra=>writeFileSync(join(draft,"listing.json"),JSON.stringify({...listing,...extra}));
  write({difficulty:"Expert",duration:"1 hour"});
  const copy = readThinkingFolder(buildAdventure(draft,join(root,"out")));
  assert.equal(copy.hash,previous.hash);
  assert.equal(copy.difficulty,"Expert");
  assert.equal(copy.duration,"1 hour");
  write({difficulty:"Unknown"});
  assert.throws(()=>readThinkingFolder(draft),/difficulty/);
  write({duration:"1 hour\nextra"});
  assert.throws(()=>readThinkingFolder(draft),/duration/);
});

test("a folder can travel without the menu, unused art, test cases or author notes",{skip:!hasCatalog()},t=>{
  const root = workspace(t);
  const draft = join(root,"scratch");
  const out = join(root,"out");
  cpSync(catalogFolder("the-dragons-small-lair-thinking"),draft,{recursive:true});
  for(const dir of ["effects","voices","narration"]) rmSync(join(draft,dir),{recursive:true,force:true});
  const expectedArt = JSON.parse(readFileSync(join(draft,"images","images.json"),"utf8")).images.map(i=>i.file).sort();
  mkdirSync(join(draft,"tests"),{recursive:true});
  for (const file of ["walkthrough.md","tests/win.case.json","tests/commands.json","images/secret.webp",".env"])
    writeFileSync(join(draft,file),"private planning");
  const card={...JSON.parse(readFileSync(join(draft,"listing.json"))),description:"The cave",difficulty:"Easy",duration:"10 min"};
  writeFileSync(join(draft,"listing.json"),JSON.stringify({...card,notes:"spoiler"}));
  assert.throws(()=>buildAdventure(draft,out),/listing.json/);
  writeFileSync(join(draft,"listing.json"),JSON.stringify(card));
  const game = buildAdventure(draft,out);
  assert.throws(()=>buildMenu(out,engine=>engine==="thinking" ? [draft,draft] : []),/Repeated/);
  writeFileSync(join(draft,"adventure.json"),"{}");
  assert.throws(()=>buildAdventure(draft,out),/Expected one/);
  assert.throws(()=>readThinkingFolder(draft),/Expected one/);
  rmSync(draft,{recursive:true});
  assert.deepEqual([...readThinkingFolder(game).art.assets.keys()].sort(),expectedArt);
  assert.deepEqual(JSON.parse(readFileSync(join(game,"listing.json"))),card);
  assert.deepEqual(readdirSync(game).sort(),["cover.webp","images","listing.json","module.aak.md"]);
  assert.ok(!readdirSync(join(game,"images")).includes("secret.webp"));
  cpSync(game,draft,{recursive:true});
  rmSync(join(draft,"images"),{recursive:true});
  rmSync(join(draft,"cover.webp"));
  buildAdventure(draft,out);
  assert.deepEqual(readdirSync(game).sort(),["listing.json","module.aak.md"]);
  writeFileSync(join(game,"notes.md"),"keep");
  assert.throws(()=>buildAdventure(draft,out),/Unexpected file/);
  assert.equal(readFileSync(join(game,"notes.md"),"utf8"),"keep");
  writeFileSync(join(draft,"listing.json"),JSON.stringify({id:"../other",title:"Other",description:"Test"}));
  assert.throws(()=>buildAdventure(draft,out),/listing.json/);
});

test("a stray draft at a build destination survives a rebuild",t=>{
  const out = workspace(t);
  const destination = join(out,"thinking","bell");
  mkdirSync(destination,{recursive:true});
  const file = join(destination,"module.aak.md");
  writeFileSync(file,"unfinished story");
  assert.throws(()=>buildAdventure("examples/bell-in-the-fog",out),/fresh output folder/);
  assert.equal(readFileSync(file,"utf8"),"unfinished story");
});
