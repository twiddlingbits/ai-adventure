import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";

const starter = "authoring/templates/starter.json";
function draft(...moves) {
  return execFileSync(process.execPath, ["scripts/try-adventure.mjs", starter, ...moves], {
    encoding: "utf8",
  });
}

test("the three guide routes win, leave a way back and recover", () => {
  assert.match(draft("take kite", "slide bolt", "south"), /"won": true/);
  assert.match(draft("slide bolt", "south"), /"won": false/);
  assert.match(draft("slide bolt", "south", "north", "take kite", "south"), /"won": true/);
});

test("the draft player uses real undo and recovery even after winning", () => {
  const win = ["take kite", "slide bolt", "south"];
  for (const control of ["undo", "restore"]) {
    const after = draft(...win, control);
    assert.match(after, /"location": "Dunes"/);
    assert.match(after, /"won": false/);
    assert.match(after, /"Kite"/);
  }
  assert.match(draft(...win, "restart"), /"inventory": \[\]/);
});

test("guide examples parse as JSON and starter excerpts reflect the actual file", () => {
  const example = JSON.parse(readFileSync(starter, "utf8"));
  const snippets = (file) =>
    Array.from(readFileSync(file, "utf8").matchAll(/```json\r?\n([\s\S]+?)```/g), (match) =>
      JSON.parse(match[1]),
    );
  const [before, after, world, gate, open, south, garden] = snippets("authoring/README.md");
  assert.equal(before.briefing.actions[0].target, gate.id);
  assert.equal(after.action, open.id);
  assert.deepEqual(after.observations, [open.effect.success]);
  assert.deepEqual(after.briefing.exits, [south.label]);
  for (const [key, value] of Object.entries(world)) assert.equal(example[key], value);
  assert.deepEqual(
    example.objects.find((o) => o.id === "gate"),
    gate,
  );
  assert.deepEqual(example.interactions[0], open);
  assert.deepEqual(example.rooms[0].routes[0], south);
  assert.deepEqual(example.rooms[1].finish, garden.finish);
  assert.ok(snippets("authoring/FORMAT.md").length >= 6);
});
