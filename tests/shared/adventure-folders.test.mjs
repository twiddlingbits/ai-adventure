import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { thinkingServer } from "../../game-server/thinking/http.mjs";
import { buildAdventure, buildMenu } from "../../scripts/shared/build-adventure.mjs";
import { catalogRoot, hasCatalog, catalogFolders, localFolders, projectRoot } from "../../game-server/shared/adventure-folder.mjs";
import { readThinkingFolder } from "../../game-server/thinking/story-modules.mjs";
import { readClassicFolder } from "../../game-server/classic/adventure-folder.mjs";
import { difficulties } from "../../engine/shared/listing.ts";

test("the publishing guide documents every shared listing difficulty",()=>{
  const guide = readFileSync("authoring/PUBLISH.md","utf8");
  for (const difficulty of difficulties) assert.ok(guide.includes(difficulty));
});

function workspace(t) {
  const root = mkdtempSync(join(tmpdir(),"adventure-build-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  return root;
}

test("a partially checked out catalog is an error even for local use", t => {
  const dir = workspace(t);
  assert.throws(() => hasCatalog(dir), /catalog.json/);
  writeFileSync(join(dir, "catalog.json"), "{}");
  assert.equal(hasCatalog(dir), true);
});

test("a local menu with only drafts cannot be hidden by an old catalog filter", async t => {
  const dir = workspace(t);
  const draft = readThinkingFolder(join(projectRoot, "examples/thinking/bell-in-the-fog"));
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

test("the release list only accepts folder names under the corresponding catalog",()=>{
  for (const engine of ["thinking","classic"]) {
    for (const name of ["../test", "..\\test", "test/draft", "draft/module.md", ".", "", null]) {
      assert.throws(()=>catalogFolders(engine,{[engine]:[name]}),/Invalid catalog folder name/);
    }
    const catalog = catalogFolders(engine);
    assert.equal(catalog.length > 0, hasCatalog());
    assert.deepEqual(localFolders(engine).slice(0,catalog.length),catalog);
  }
});

test("source folders keep walkthroughs and commands under tests, including off-menu examples",()=>{
  const sources = [join(projectRoot, "authoring/classic/templates")];
  for (const mode of ["classic", "thinking"]) {
    for (const tier of hasCatalog() ? ["catalog", "test"] : ["test"]) {
      const root = tier === "catalog" ? join(catalogRoot, mode) : join(projectRoot, "examples", mode);
      for (const entry of readdirSync(root, {withFileTypes: true})) {
        if (entry.isDirectory()) sources.push(join(root, entry.name));
      }
    }
  }
  for (const dir of sources) {
    const loose = readdirSync(dir).filter(file => file.endsWith(".case.json") || file === "commands.json");
    assert.deepEqual(loose, [], "Move " + loose.join(", ") + " into " + join(dir, "tests"));
  }
});

test("every private menu entry runs from its own build with identical rules, pictures and save identity",t=>{
  const root = workspace(t);
  const builds = buildMenu(root);
  for (const engine of ["classic","thinking"]) {
    const load = engine === "classic" ? readClassicFolder : readThinkingFolder;
    const originals = localFolders(engine);
    assert.equal(builds[engine].length,originals.length);
    for (const [index,path] of builds[engine].entries()) {
      const source = load(originals[index]);
      const built = load(path);
      assert.deepEqual(built,source);
      const expected = engine === "classic" ? ["adventure.json"] : ["module.md"];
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
  writeFileSync(join(first,"module.md"),readFileSync(join(first,"module.md"),"utf8").replace(/^id: .+$/m,"id: other"));
  assert.throws(()=>buildMenu(root,mode=>mode==="thinking" ? [localFolders(mode)[0],first] : []),/overlaps source/);
  assert.equal(readThinkingFolder(first).id,"other");
});

test("Thinking reads only the identity header and keeps its prose private without a listing",t=>{
  const draft = workspace(t);
  const prose = "# A secret revealed later\n\n---\nKeep the name hidden.";
  const save = header=>writeFileSync(join(draft,"module.md"),"---\r\n"+header+"\r\n---\r\n"+prose);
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

test("Classic can ship alone and uses exactly the same public listing as Thinking",t=>{
  const draft=workspace(t);
  cpSync("authoring/classic/templates/starter.json",join(draft,"adventure.json"));
  const before=readClassicFolder(draft);
  assert.equal(before.description,undefined);
  const listing={description:"A kite.\n\nA windy day.",difficulty:"Easy",duration:"5 min"};
  writeFileSync(join(draft,"listing.json"),JSON.stringify(listing));
  const after=readClassicFolder(draft);
  assert.deepEqual(after,{...before,...listing});
  writeFileSync(join(draft,"listing.json"),JSON.stringify({...listing,title:"Spoiler"}));
  assert.throws(()=>readClassicFolder(draft),/listing.json/);
});

test("a change of difficulty or play time updates the listing without changing a Thinking save",t=>{
  const root = workspace(t);
  const draft = join(root,"sample");
  cpSync("examples/thinking/bell-in-the-fog",draft,{recursive:true});
  const previous = readThinkingFolder(draft);
  const listing = {description:previous.description,difficulty:"Easy",duration:"5 min"};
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
  cpSync(join(catalogRoot,"thinking/the-dragons-small-lair"),draft,{recursive:true});
  for(const dir of ["effects","voices","narration"]) rmSync(join(draft,dir),{recursive:true,force:true});
  const expectedArt = JSON.parse(readFileSync(join(draft,"images","images.json"),"utf8")).images.map(i=>i.file).sort();
  mkdirSync(join(draft,"tests"),{recursive:true});
  for (const file of ["walkthrough.md","tests/win.case.json","tests/commands.json","images/secret.webp",".env"])
    writeFileSync(join(draft,file),"private planning");
  const card={description:"The cave",difficulty:"Easy",duration:"10 min"};
  writeFileSync(join(draft,"listing.json"),JSON.stringify({...card,notes:"spoiler"}));
  assert.throws(()=>buildAdventure(draft,out),/listing.json/);
  writeFileSync(join(draft,"listing.json"),JSON.stringify(card));
  const game = buildAdventure(draft,out);
  assert.throws(()=>buildMenu(out,engine=>engine==="thinking" ? [draft,draft] : []),/Repeated/);
  assert.throws(()=>buildMenu(out,engine=>engine==="classic" ? [draft] : []),/Expected one/);
  rmSync(draft,{recursive:true});
  assert.deepEqual([...readThinkingFolder(game).art.assets.keys()].sort(),expectedArt);
  assert.deepEqual(JSON.parse(readFileSync(join(game,"listing.json"))),card);
  assert.deepEqual(readdirSync(game).sort(),["cover.webp","images","listing.json","module.md"]);
  assert.ok(!readdirSync(join(game,"images")).includes("secret.webp"));
  cpSync(game,draft,{recursive:true});
  rmSync(join(draft,"images"),{recursive:true});
  rmSync(join(draft,"cover.webp"));
  buildAdventure(draft,out);
  assert.deepEqual(readdirSync(game).sort(),["listing.json","module.md"]);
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
  const file = join(destination,"module.md");
  writeFileSync(file,"unfinished story");
  assert.throws(()=>buildAdventure("examples/thinking/bell-in-the-fog",out),/fresh output folder/);
  assert.equal(readFileSync(file,"utf8"),"unfinished story");
});
