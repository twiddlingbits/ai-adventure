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
      const expected = engine === "classic" ? ["adventure.json"] :
        ["listing.json","module.md",...(source.art ? ["images"] : [])];
      if (source.coverBytes) expected.push("cover.webp");
      assert.deepEqual(readdirSync(path).sort(),expected.sort());
      if (source.art) assert.deepEqual(readdirSync(join(path,"images")).sort(),["images.json",...source.art.assets.keys()].sort());
    }
  }
  assert.deepEqual(buildMenu(root),builds);
  assert.throws(()=>buildAdventure(builds.thinking[0],root),/overlaps source/);
  const first = builds.thinking[0];
  writeFileSync(join(first,"listing.json"),JSON.stringify({id:"other",title:"Second story",description:"Another story"}));
  assert.throws(()=>buildMenu(root,mode=>mode==="thinking" ? [localFolders(mode)[0],first] : []),/overlaps source/);
  assert.equal(readThinkingFolder(first).id,"other");
});

test("Thinking reads only the listing for a title and keeps the whole brief private",t=>{
  const draft = workspace(t);
  const listing = {id:"bell",description:"A short rescue."};
  const save = title=>writeFileSync(join(draft,"listing.json"),JSON.stringify({...listing,title}));
  const module = "# A secret revealed later\n\n## Anything\nKeep the name hidden.";
  writeFileSync(join(draft,"module.md"),module);
  for (const title of [undefined," ","two\nlines",42]) {
    save(title);
    assert.throws(()=>readThinkingFolder(draft),/title/);
  }
  save("The Bell");
  const story = readThinkingFolder(draft);
  assert.equal(story.title,"The Bell");
  assert.equal(story.module,module);
  assert.equal("scene" in story,false);
  assert.equal("opening" in story,false);
  writeFileSync(join(draft,"module.md"),"Begin at dawn.");
  assert.equal(readThinkingFolder(draft).module,"Begin at dawn.");
});

test("a change of difficulty or play time updates the listing without changing a Thinking save",t=>{
  const root = workspace(t);
  const draft = join(root,"sample");
  cpSync("examples/thinking/bell-in-the-fog",draft,{recursive:true});
  const previous = readThinkingFolder(draft);
  const listing = {id:previous.id,title:previous.title,description:previous.description};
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
  const expectedArt = JSON.parse(readFileSync(join(draft,"images","images.json"),"utf8")).images.map(i=>i.file).sort();
  mkdirSync(join(draft,"tests"),{recursive:true});
  for (const file of ["walkthrough.md","tests/win.case.json","tests/commands.json","images/secret.webp",".env"])
    writeFileSync(join(draft,file),"private planning");
  writeFileSync(join(draft,"listing.json"),JSON.stringify({id:"sample",title:"Hidden lair",description:"The cave",notes:"spoiler"}));
  const game = buildAdventure(draft,out);
  assert.throws(()=>buildMenu(out,engine=>engine==="thinking" ? [draft,draft] : []),/Repeated/);
  assert.throws(()=>buildMenu(out,engine=>engine==="classic" ? [draft] : []),/Expected one/);
  rmSync(draft,{recursive:true});
  assert.deepEqual([...readThinkingFolder(game).art.assets.keys()].sort(),expectedArt);
  assert.deepEqual(JSON.parse(readFileSync(join(game,"listing.json"))),{id:"sample",title:"Hidden lair",description:"The cave"});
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
  assert.throws(()=>buildAdventure(draft,out),/Expected id/);
});

test("a stray draft at a build destination survives a rebuild",t=>{
  const out = workspace(t);
  const destination = join(out,"thinking","bell");
  mkdirSync(destination,{recursive:true});
  const file = join(destination,"module.md");
  writeFileSync(file,"unfinished story");
  assert.throws(()=>buildAdventure("examples/thinking/bell-in-the-fog",out),/listing.json/);
  assert.equal(readFileSync(file,"utf8"),"unfinished story");
});
