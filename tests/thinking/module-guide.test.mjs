import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PassThrough, Readable } from "node:stream";
import { test } from "node:test";
import assert from "node:assert/strict";
import { rpgFerry } from "./cases/guide-modules.mjs";
import { stress } from "./cases/notebook-stress.mjs";
import cases from "../../examples/thinking/bell-in-the-fog/tests/normal.json" with { type: "json" };
import { fixtureStory, validateModule } from "../../game-server/thinking/story-modules.mjs";
import { playTerminal } from "../../scripts/thinking/play.mjs";
import { rehearseOpening, stagePosition } from "../../scripts/thinking/rehearsal.mjs";

test("the RPG guide supplies the playable ferry module", () => {
  assert.equal(validateModule(rpgFerry), rpgFerry);
  assert.match(rpgFerry, /pier/i);
  assert.match(rpgFerry, /RING FOR SERVICE/);
  assert.match(rpgFerry, /postman/i);
  assert.doesNotMatch(rpgFerry, /```json/);
});

test("the puzzle guide uses the same ferry scene without a second module", () => {
  const page = readFileSync(new URL("../../authoring/thinking/CLASSIC.md", import.meta.url), "utf8");
  assert.ok(page.includes("(RPG.md#a-complete-module)"));
  assert.doesNotMatch(page, /^````markdown/m);
  assert.match(rpgFerry, /exposed rim/);
  assert.match(rpgFerry, /wooden spoon/);
});

test("a module is private prose regardless of its headings or formatting", () => {
  for (const source of [
    "At the quay, a ferry waits.",
    "## Crossing\n## Crossing\nLeave the sign blank.",
    "### A note\n```json\nA handwritten label.\n```",
    "x".repeat(12000),
  ]) {
    assert.equal(validateModule("  " + source.replaceAll("\n","\r\n") + "\r\n"), source);
  }
  for (const invalid of ["", " \t\n", "x".repeat(12001)]) assert.throws(() => validateModule(invalid));
  for (const id of ["bell", "post"]) {
    const story = fixtureStory(id);
    assert.ok(story.title);
    assert.equal(story.module, validateModule(story.module));
    assert.ok(!Object.hasOwn(story,"opening") && !Object.hasOwn(story,"scene"));
  }
});

test("the free module check accepts unstructured text and rejects an empty module", t => {
  const directory = mkdtempSync(join(tmpdir(), "thinking-check-"));
  t.after(() => rmSync(directory, {recursive:true}));
  const file = join(directory, "module.md");
  const check = () => spawnSync(process.execPath, ["scripts/thinking/check-module.mjs", file], {encoding:"utf8"});
  writeFileSync(file, '---\nid: piers\ntitle: "Piers"\n---\nKeep the hidden key private.');
  const result = check();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Play the story/);
  assert.doesNotMatch(result.stdout, /hidden key/);
  writeFileSync(file, "  ");
  assert.equal(check().status, 1);
});

test("synthetic positions begin with the supplied scene and notes, with no prior moves", async () => {
  for (const trial of [cases.private, cases.distance, cases.forced, stress]) {
    const state = await stagePosition(trial);
    assert.deepEqual(state.scene, trial.scene);
    assert.equal(state.memory, trial.memory);
    assert.ok(state.memory.includes(state.scene.location));
    assert.deepEqual(state.history, []);
  }
});

const scene = {location:"Pier", description:"A ferry waits.", inventory:[], exits:[],
  objective:"Catch the ferry", optionalObjectives:[]};

test("rehearsal logs the opening and any failed start separately from paid moves", async () => {
  const log = [], story = {module:"Run the crossing."};
  const provider = {
    respond(source, audit) {
      assert.equal(source, story);
      return input => {
        assert.deepEqual(input, {phase:"start", memory:"", scene:null, recent:[]});
        audit.receipts.push({micros:100});
        return {reply:"Welcome aboard.", scene, outcome:"playing", memory:null};
      };
    },
  };
  const state = await rehearseOpening("crossing", story, provider, row => log.push(row));
  assert.equal(state.opening, "Welcome aboard.");
  assert.deepEqual(state.history, []);
  assert.equal(log[0].phase, "start");
  assert.equal(log[0].reply, state.opening);
  assert.deepEqual(log[0].receipts, [{micros:100}]);
  const failing = {respond: (_, audit) => () => {
    audit.receipts.push({reserved:true});
    throw Error("Lost response.");
  }};
  await assert.rejects(rehearseOpening("crossing", story, failing, row => log.push(row)));
  assert.equal(log[1].category, "failed");
  assert.deepEqual(log[1].receipts, [{reserved:true}]);
  assert.ok(!Object.hasOwn(log[1], "reply"));
});

test("the terminal preserves the game on a failed restart and reuses its opening on undo", async () => {
  const input = Readable.from([":scene\nCross\n:restart\n:scene\n:undo\n:restart\n:undo\n:quit\n"]);
  const output = new PassThrough();
  const calls = [];
  await playTerminal(async request => {
    calls.push(request);
    if (calls.length === 3) throw Error("Private failure");
    if (request.phase === "start") return {
      reply:calls.length === 1 ? "First greeting." : "Next greeting.",
      memory:"Private notes.", scene, outcome:"playing",
    };
    return {reply:"You cross.", memory:"Private change.", scene:{...scene,location:"Shore"}, outcome:"playing"};
  }, input, output);
  const text = output.read().toString();
  assert.deepEqual(calls.map(c => c.phase), ["start", "move", "start", "start"]);
  assert.equal(calls[1].opening, "First greeting.");
  assert.equal(calls[1].memory, "Private notes.");
  assert.equal(calls[3].memory, "");
  assert.match(text, /First greeting.*Pier.*You cross.*unchanged.*Shore.*First greeting.*Next greeting.*Nothing to undo/s);
  assert.doesNotMatch(text, /Private/);
});

test("the terminal exits without printing module prose or writing a save when start fails", t => {
  const cwd = mkdtempSync(join(tmpdir(), "thinking-cli-"));
  t.after(() => rmSync(cwd, {recursive:true}));
  for (const id of ["bell","post"]) {
    const result = spawnSync(process.execPath, [resolve("scripts/thinking/play.mjs"),"terra",id], {
      cwd, env:{...process.env,OPENAI_API_KEY:""}, input:":quit\n", encoding:"utf8",
    });
    assert.equal(result.status, 1);
    assert.ok(result.stdout.includes(fixtureStory(id).title));
    assert.match(result.stderr, /Could not start play/);
    assert.doesNotMatch(result.stdout + result.stderr, /swallowed|Running the adventure|frayed|blue parcel|brass lens/i);
    assert.deepEqual(readdirSync(cwd), []);
  }
});
