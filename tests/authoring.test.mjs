import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { initialState, play } from "../engine/index.ts";
import { interpretationBriefing, narrationBriefing, serializePrompt } from "../backend/ai/briefing.ts";

const snippets = (file) =>
  Array.from(readFileSync(file, "utf8").matchAll(/```json\r?\n([\s\S]+?)```/g), (match) =>
    JSON.parse(match[1]),
  );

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
  const [before, proposal, after, world, gate, open, south, garden] = snippets("authoring/ENGINE.md");
  assert.deepEqual(proposal, { kind: "action", verb: open.id, target: gate.id });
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

test("the published tram playtest replays offline with the recorded Gemini calls", async () => {
  const story = JSON.parse(readFileSync("adventures/test/the-last-tram/adventure.json", "utf8"));
  const { moves } = JSON.parse(readFileSync("authoring/examples/tram.json", "utf8"));
  const excerpts = snippets("authoring/TRAM.md");
  assert.equal(excerpts.length, moves.length * 2);
  const history = [];
  let state = initialState(story);
  for (const [index, move] of moves.entries()) {
    const { text, interpret, narrate, resolve } = move;
    assert.partialDeepStrictEqual(story, excerpts[index * 2]);
    assert.partialDeepStrictEqual(move, excerpts[index * 2 + 1]);
    const calls = [];
    const turn = await play(story, state, text, {
      presentation: "world",
      async interpret({ text, briefing }) {
        calls.push(JSON.parse(serializePrompt({ text, briefing: interpretationBriefing(briefing) }, history)));
        return interpret.output;
      },
      async narrate(input) {
        calls.push(JSON.parse(serializePrompt(narrationBriefing(input, "world"), history)));
        return narrate.output;
      },
    });
    assert.deepEqual(calls, interpret ? [interpret.input, narrate.input] : [narrate.input]);
    assert.equal(turn.reply, narrate.output.line);
    assert.equal(turn.event.outcome, resolve.outcome);
    assert.partialDeepStrictEqual(turn.state, resolve.state);
    state = turn.state;
    history.push({ input: text, reply: turn.reply });
  }
  assert.equal(state.won, true);
});
