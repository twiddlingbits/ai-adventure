import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function run(folder) {
  return spawnSync(process.execPath, ["scripts/classic/try-adventure.mjs", "--tests", folder],
    { encoding: "utf8" });
}

test("the folder runner checks the browser demo and the three starter routes offline", () => {
  const demo = run("adventures/classic/test/the-last-tram");
  assert.equal(demo.status, 0, demo.stderr);
  assert.match(demo.stdout, /Passed demo\.case\.json \(6 turns\)/);
  const starter = run("authoring/classic/templates");
  assert.equal(starter.status, 0, starter.stderr);
  assert.deepEqual(starter.stdout.match(/\S+\.case\.json/g), ["return.case.json", "visit.case.json", "win.case.json"]);
});

test("copied adventures need no menu entry and fail clearly on missing, empty or incorrect cases", t => {
  const folder = mkdtempSync(join(tmpdir(), "author draft "));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  const tests = join(folder, "tests");
  writeFileSync(join(folder, "adventure.json"), "PRIVATE_DRAFT_MARKER");
  const invalid = run(folder);
  assert.match(invalid.stderr, /Invalid JSON/);
  assert.doesNotMatch(invalid.stderr, /PRIVATE_DRAFT_MARKER/);
  copyFileSync("authoring/classic/templates/starter.json", join(folder, "adventure.json"));
  assert.match(run(folder).stderr, /No Classic cases/);
  mkdirSync(tests);
  writeFileSync(join(tests, "commands.json"), "not a case");
  writeFileSync(join(tests, "demo.mjs"), "throw Error('must never execute');");
  const file = join(tests, "gate.case.json");
  writeFileSync(file, JSON.stringify({version:1, turns:[]}));
  assert.match(run(folder).stderr, /gate\.case\.json: Add at least one turn/);
  copyFileSync("authoring/classic/templates/tests/win.case.json", file);
  const good = run(folder);
  assert.equal(good.status, 0, good.stderr);
  writeFileSync(file, JSON.stringify({version:1, turns:[
    {steps:[{verb:"take",targetId:"kite"}],expect:{state:{won:true}}},
  ]}));
  const bad = run(folder);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /gate\.case\.json: Walkthrough step 1 failed.*expect\.state\.won/);
});
