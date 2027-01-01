import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, join } from "node:path";
import { test } from "node:test";
import { playtestHistory } from "../../cli/playtest-history.mjs";
import { readThinkingFolder } from "../../adventure/read-folder.mjs";

function temporary(t) {
  const root = mkdtempSync(join(tmpdir(),"playtest-"));
  t.after(() => rmSync(root,{recursive:true,force:true}));
  return root;
}

const records = directory => readdirSync(directory).filter(f=>f.endsWith(".jsonl")).map(f=>
  readFileSync(join(directory,f),"utf8").trim().split("\n").map(line=>JSON.parse(line)));
const context = {session:"never-record-this",story:"snow",storyHash:"a",model:"assistant"};
const event = (phase,turn) => ({phase,turn,outcome:"playing",playtest:null});

test("private histories isolate concurrent games, restarts and branches without Git", t => {
  const history = playtestHistory(temporary(t));
  try {
    const other = {...context,session:"another-session"};
    history.record(event("start",0),context);
    history.record(event("start",0),other);
    history.record(event("move",1),context);
    history.record(event("move",2),context);
    history.record(event("undo",1),context);
    history.record(event("move",2),context);
    history.record(event("start",0),context);
    history.record(event("move",1),other);
    const files = records(history.directory).sort((a,b)=>a.length-b.length);
    assert.deepEqual(files.map(f=>f.length),[1,2,5]);
    assert.equal(new Set(files.map(f=>f[0].run.id)).size,3);
    assert.doesNotMatch(JSON.stringify(files),/never-record-this|another-session/);
    assert.deepEqual(files[0][0].run.git,{commit:null,dirty:null});
    assert.deepEqual(files[2].map(r=>[r.seq,r.turn,r.parent,r.restored??null]),
      [[1,0,null,null],[2,1,1,null],[3,2,2,null],[4,1,3,2],[5,2,2,null]]);
  } finally { history.close(); }
});

test("a late listen stays with its original turn and cannot cross a restart",t=>{
  const history=playtestHistory(temporary(t));
  try {
    const start={...context,revision:"opening"};
    history.record(event("start",0),start);
    history.record(event("move",1),{...context,revision:"next"});
    history.record({phase:"listen",turn:0,voices:{status:"served"}},start);
    history.record(event("undo",0),{...context,revision:"back"});
    history.record(event("start",0),{...context,revision:"again"});
    history.record({phase:"listen",turn:0,voices:{status:"failed"}},start);
    const [first,second]=records(history.directory).sort((a,b)=>b.length-a.length);
    assert.deepEqual(first.map(r=>r.parent),[null,1,1,2]);
    assert.equal(first[3].restored,1);
    assert.equal(second.length,1);
  } finally { history.close(); }
});

test("captures the story checkout at load and distinguishes two drafts at the same commit", t => {
  const root = temporary(t);
  const env = {...process.env};
  const git = (...args) => execFileSync("git",args,{cwd:root,env,encoding:"utf8",windowsHide:true}).trim();
  git("init","-q");
  git("config","core.autocrlf","false");
  const draft = join(root,"story");
  mkdirSync(draft);
  const module = join(draft,"module.aak.md");
  const frontMatter = '---\nid: snow\ntitle: "Snow"\n---\n';
  writeFileSync(module,frontMatter + "Snow on the track.");
  writeFileSync(join(draft,".gitignore"),"node_modules/\n");
  git("add","story");
  git("-c","user.email=test@example.invalid","-c","user.name=Test","-c","commit.gpgsign=false","commit","-qm","story");
  const commit = git("rev-parse","HEAD");
  const previous = process.env.GIT_DIR;
  t.after(() => {
    if (previous === undefined) delete process.env.GIT_DIR;
    else process.env.GIT_DIR = previous;
  });
  process.env.GIT_DIR = join(root,"unrelated");
  const path = process.env.PATH;
  t.after(() => { process.env.PATH = path; });
  const bin = join(draft,"node_modules",".bin");
  mkdirSync(bin,{recursive:true});
  writeFileSync(join(bin,process.platform === "win32" ? "git.exe" : "git"),"invalid");
  process.env.PATH = bin + delimiter + path;
  for (const dirty of [false,true]) {
    const history = playtestHistory(draft);
    try {
      const storyHash = readThinkingFolder(draft).hash;
      if (!dirty) writeFileSync(module,frontMatter + "Rain on the track.");
      history.record(event("start",0),{...context,storyHash});
      const runs = records(history.directory).map(f=>f[0].run);
      assert.equal(new Set(runs.map(r=>r.storyHash)).size,dirty ? 2 : 1);
      assert.deepEqual(runs.find(r=>r.storyHash===storyHash).git,{commit,dirty});
      assert.doesNotMatch(git("--git-dir=.git","status","--porcelain","--untracked-files=all"),/playtests/);
    } finally { history.close(); }
  }
  git("--git-dir=.git","config","--local","filter.example.clean","unused");
  const history = playtestHistory(draft);
  try {
    history.record(event("start",0),context);
    const skipped = records(history.directory).find(rows=>rows[0].run.storyHash===context.storyHash);
    assert.deepEqual(skipped[0].run.git,{commit,dirty:null});
  } finally { history.close(); }
});

test("rejects a leading space in the private Git ignore rule", t => {
  const root = temporary(t);
  const directory = join(root,".ai-adventure","playtests");
  mkdirSync(directory,{recursive:true});
  writeFileSync(join(directory,".gitignore")," *\n");
  assert.throws(()=>playtestHistory(root),/ignored/);
});

test("private reports reject a redirected folder before opening a file", t => {
  const root = temporary(t);
  const base = join(root,".ai-adventure");
  const other = join(root,"other");
  mkdirSync(base);
  mkdirSync(other);
  symlinkSync(other,join(base,"playtests"),process.platform === "win32" ? "junction" : "dir");
  assert.throws(()=>playtestHistory(root),/local directory/);
  assert.deepEqual(readdirSync(other),[]);
});

test("bounded preview histories keep active tabs, rotate returning ones and ignore expired listens", t=>{
  const root = temporary(t);
  const history = playtestHistory(root,root,2);
  try {
    const other = {...context,session:"other",revision:"old"};
    history.record(event("start",0),context);
    history.record(event("start",0),other);
    history.record(event("move",1),context);
    history.record(event("start",0),{...context,session:"third"});
    history.record({phase:"listen",turn:0,voices:{status:"served"}},other);
    history.record(event("move",2),context);
    history.record(event("move",1),{...other,revision:"new"});
    history.record(event("undo",0),other);
    const rows = records(history.directory).sort((a,b)=>a.length-b.length);
    assert.deepEqual(rows.map(file=>file.map(row=>row.phase)),
      [["start"],["start"],["move","undo"],["start","move","move"]]);
    assert.equal(rows[2][0].parent,null);
    assert.equal(rows[2][1].restored,null);
    assert.equal(new Set(rows.map(file=>file[0].run.id)).size,4);
  } finally { history.close(); }
});
