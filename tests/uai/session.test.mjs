import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { test } from "node:test";
import { configuredGame, engine } from "../../api/engine.ts";
import { readThinkingFolder } from "../../adventure/read-folder.mjs";
import { testGM } from "../electron/test-gm.mjs";
import { route } from "../../templates/the-last-ferry/tests/language-fixture.mjs";
import { createSession, game, services } from "./ferry.mjs";

const line = text => ({kind:"line", text});
const json = value => JSON.parse(JSON.stringify(value));

test("source, service and listing preflight are free", async () => {
  const reads = [];
  const source = {entry:game.entry, async read(name) {
    assert.equal(this.entry,game.entry);
    reads.push(name);
    return game.read(name);
  }};
  const never = {callLanguageModel() { assert.fail("unexpected paid call"); }};
  await assert.rejects(engine.createSession(source),/language model/);
  await assert.rejects(engine.createSession({...source,entry:"module.md"},never),/Rename module\.md/);
  assert.deepEqual(reads,[]);
  const session = await engine.createSession(source,never);
  assert.deepEqual(reads,[source.entry,"images/images.json"]);
  assert.equal(session.gameId,game.listing.id);
  assert.deepEqual(session.requires,["ai"]);
  assert.deepEqual(session.getPlayerView(),{title:game.listing.title,screen:"ready",input:{kind:"none"}});
  assert.throws(()=>session.snapshot(),/Start/);
  await assert.rejects(session.submit(line("wait")),/line during play/);
  for (const change of [{id:"wrong"},{title:"Wrong"},{edition:""},{entry:"other"},{engine:"other"},{requires:[]},{requires:["ai","key"]}])
    await assert.rejects(engine.createSession({...game,listing:{...game.listing,...change}},never),/Listing/);
});

test("direct recovery at every boundary matches continuous play, including a question and victory", async () => {
  const session = await createSession();
  let last = await session.start();
  await assert.rejects(session.start(),/already started/);
  for (let i = 0; i <= route.length; i++) {
    const previous = session.snapshot();
    const input = route[i] && line(route[i]);
    const restored = JSON.parse(execFileSync(process.execPath,["--input-type=module","-e",`
      import { readFileSync } from "node:fs";
      import { game, services } from "./ferry.mjs";
      import { engine } from "../../api/engine.ts";
      const {save,input} = JSON.parse(readFileSync(0,"utf8"));
      let calls = 0;
      const fresh = await engine.createSession(game, {callLanguageModel(request) {
        calls++;
        return services.callLanguageModel(request);
      }});
      const reply = await fresh.restore(save);
      const view = fresh.getPlayerView();
      if (calls) throw Error("Restore called the model");
      const next = input && await fresh.submit(input);
      process.stdout.write(JSON.stringify({view,reply,next,calls,save:fresh.snapshot()}));
      fresh.close();
    `],{cwd:new URL(".",import.meta.url), input:JSON.stringify({save:previous,input}), encoding:"utf8"}));
    assert.deepEqual(restored.view,session.getPlayerView());
    assert.deepEqual(restored.reply.parts,last.parts);
    assert.equal(restored.calls,Number(!!input));
    if (input) {
      last = await session.submit(input);
      assert.deepEqual(restored.next,last);
      assert.equal(last.turnsSpent,undefined);
      assert.equal(last.createsUndoPoint,[false,true,false,true,true,true][i]);
    }
    assert.deepEqual(restored.save,session.snapshot());
    assert.ok(session.snapshot().state.position.history.length <= 2);
  }
  assert.equal(last.outcome,"victory");
  assert.equal(session.getPlayerView().input.kind,"none");
  await assert.rejects(session.submit(line("board")),/line during play/);
});

test("typed and clicked lines use the same private context, without replaying a call", async () => {
  const frames = [];
  const session = await engine.createSession(game,{async callLanguageModel(request) {
    assert.deepEqual(Object.keys(request).sort(),["input","instructions","signal"]);
    assert.doesNotMatch(request.instructions,/preview_edits/);
    frames.push(JSON.parse(request.input));
    return services.callLanguageModel(request);
  }});
  await session.start();
  await session.submit(line("take spoon"));
  const view = session.getPlayerView();
  const inspect = view.inventory[0].command;
  view.inventory[0].name = "Spoof";
  assert.equal(frames.length,2);
  assert.doesNotMatch(JSON.stringify(session.getPlayerView()),/Spoof|notebook|edits|has the spoon/);
  assert.match((await session.submit(line(inspect))).parts[0].text,/brass/);
  assert.equal(frames.at(-1).command,inspect);
  assert.match(frames.at(-1).notebook,/has the spoon/);
  assert.ok(frames.at(-1).opening);
  await session.submit(line("strike bell"));
  assert.equal(frames.at(-1).opening,undefined);
  assert.equal(frames.at(-1).recent.length,2);
  const saved = session.snapshot();
  const fork = await createSession();
  fork.restore(saved);
  saved.state.position.memory = "Altered";
  assert.deepEqual(fork.snapshot(),session.snapshot());
  const exit = session.getPlayerView().exits[0].command;
  const missed = await session.submit(line(exit));
  assert.equal(frames.at(-1).command,exit);
  assert.match(missed.parts[0].text,/ink run/);
  await fork.submit(line("save letter"));
  assert.match((await fork.submit(line("board"))).parts[0].text,/grins/);
  assert.equal(frames.length,5);
});

test("only confirmed Thinking identity conflicts offer a fresh start",async t=>{
  const story = readThinkingFolder("templates/the-last-ferry");
  const preview = configuredGame(story,{provider:{send:testGM}}).createSession();
  for (const session of [await createSession(),preview]) {
    t.after(()=>session.close());
    await session.start();
    const before = json(session.snapshot());
    for (const field of ["version","id","hash","edition","missing","invalid","damage"]) {
      const save = json(before), row = save.state, game = row.game ?? row;
      if (field === "version") save.formatVersion++;
      if (field === "id") game[row.game ? "id" : "gameId"] = "different";
      if (field === "hash") game.hash = "0".repeat(64);
      if (field === "edition") row.edition = "another";
      if (field === "missing") delete game.hash;
      if (field === "invalid") game.hash = "truncated";
      if (field === "damage") (row.game?.state ?? row.position).turn = -1;
      const conflict = ["version","id","hash","edition"].includes(field);
      assert.throws(()=>session.restore(save),e=>/checkpoint/.test(e.message) &&
        e.code === (conflict ? "UAI_INCOMPATIBLE_SAVE" : undefined),field);
      assert.deepEqual(json(session.snapshot()),before);
    }
    session.restore(before);
  }
});

test("bad saves cannot replace a working session",async () => {
  let calls = 0;
  const session = await engine.createSession(game,{callLanguageModel(request) {
    calls++;
    return services.callLanguageModel(request);
  }});
  await session.start();
  const first = json(session.snapshot());
  await session.submit(line("take spoon"));
  const current = session.snapshot();
  for (const edit of [s=>s.formatVersion++,s=>s.state.hash="other",s=>s.state.edition="other",
    s=>s.state.gameId="other",s=>s.state.position.history=[],s=>s.state.position.scene.exits=[null],
    s=>s.state.position.solved=42,s=>s.state.position.memory=5,s=>s.state.position.turn=-1,s=>s.state.position.history[0].reply=""]) {
    const broken = json(current);
    edit(broken);
    assert.throws(()=>session.restore(broken),/checkpoint/);
    assert.deepEqual(session.snapshot(),current);
  }
  assert.equal(calls,2);
  assert.equal((await session.submit(line("strike bell"))).createsUndoPoint,true);
  assert.equal(calls,3);
  session.restore(first);
  assert.equal(session.getPlayerView().turn,0);
});

test("interrupted or invalid replies never commit, race a restore or cause an automatic retry", async () => {
  let respond = services.callLanguageModel;
  let calls = 0;
  const session = await engine.createSession(game,{callLanguageModel(req) { calls++; return respond(req); }});
  await session.start();
  const save = session.snapshot();
  await assert.rejects(session.submit({kind:"key",key:"x"}),/line/);
  await assert.rejects(session.submit(line(" ")),/command/);
  await assert.rejects(session.submit(line("test"),{signal:AbortSignal.abort()}),{name:"AbortError"});
  await assert.rejects(session.submit(line("\0")),/command/);
  const abort = new AbortController();
  const delayed = Promise.withResolvers();
  respond = req => {
    req.signal.addEventListener("abort",()=>delayed.resolve("{}"),{once:true});
    return delayed.promise;
  };
  const pending = session.submit(line("wait"),{signal:abort.signal});
  await assert.rejects(session.submit(line("board")),/already in progress/);
  assert.throws(()=>session.restore(save),/already in progress/);
  abort.abort();
  await assert.rejects(pending,{name:"AbortError"});
  assert.deepEqual(session.snapshot(),save);
  respond = async () => "invalid model response";
  await assert.rejects(session.submit(line("take spoon")),/invalid_reply/);
  assert.equal(calls,3);
  assert.deepEqual(session.snapshot(),save);
  respond = services.callLanguageModel;
  assert.equal((await session.submit(line("take spoon"))).createsUndoPoint,true);
  session.close();
  await assert.rejects(session.submit(line("board")),{name:"AbortError"});
});

test("repair one malformed scene on the same frame and commit a single move",async () => {
  const frames = [];
  const session = await engine.createSession(game,{async callLanguageModel(request) {
    const frame = JSON.parse(request.input);
    frames.push(frame);
    if (frame.phase === "move" && !frame.correction)
      return JSON.stringify({reply:"bad", scene:{}, outcome:"playing", edits:[{write:"never committed"}]});
    return services.callLanguageModel(request);
  }});
  await session.start();
  await session.submit(line("take spoon"));
  assert.equal(frames.length,3);
  assert.deepEqual(frames[2].recent,[]);
  assert.equal(frames[2].notebook,"");
  assert.equal(session.getPlayerView().turn,1);
  assert.doesNotMatch(JSON.stringify(session.snapshot()),/never committed/);
});
