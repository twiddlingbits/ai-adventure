import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { initialState, play } from "../engine/index.ts";
import { callable } from "../backend/ai/callable.ts";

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
  const [before, proposal, after, world, gate, open, south, garden] =
    snippets("authoring/ENGINE.md").filter((clip) => !clip.target?.enum);
  assert.deepEqual(proposal, { name: "attempt_action", args: { verb: open.id, target: gate.id } });
  assert.equal(before.briefing.actions[0].target, gate.id);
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

test("both documented target lists come from the callable schema at that exact step", async () => {
  const story = JSON.parse(readFileSync("adventures/test/the-customs-shed/adventure.json", "utf8"));
  const excerpts = snippets("authoring/ENGINE.md").filter((clip) => clip.target?.enum);
  const targets = [];
  await play(story, initialState(story), "Open the chest", callable({
    history: [], reserve: async () => {},
    direct: async (body) => {
      const schema = JSON.parse(body).tools[0].functionDeclarations[0].parameters;
      const { type, enum: values } = schema.properties.target;
      targets.push({ target: { type, enum: values } });
      const part = targets.length === 1
        ? { functionCall: { name: "attempt_action", args: { verb: "open", target: "chest" } } }
        : { text: "The ruby glints inside." };
      return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }] });
    },
  }));
  assert.equal(targets.length, 2);
  assert.deepEqual(targets, excerpts);
});

test("the published tram playtest replays offline with the recorded Gemini calls", async () => {
  const story = JSON.parse(readFileSync("adventures/test/the-last-tram/adventure.json", "utf8"));
  const { moves } = JSON.parse(readFileSync("authoring/examples/tram.json", "utf8"));
  const excerpts = snippets("authoring/TRAM.md");
  assert.equal(excerpts.length, moves.length * 2);
  const history = [];
  let state = initialState(story);
  for (const [index, move] of moves.entries()) {
    const { text, functionCall, functionResponse, reply } = move;
    assert.partialDeepStrictEqual(story, excerpts[index * 2]);
    assert.partialDeepStrictEqual(move, excerpts[index * 2 + 1]);
    const calls = [];
    const turn = await play(story, state, text, callable({
      history,
      reserve: async () => {},
      direct: async (body) => {
        calls.push(JSON.parse(body).contents.at(-1).parts[0]);
        const part = calls.length === 1 ? { functionCall } : { text: reply };
        return Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }] });
      },
    }));
    assert.equal(calls.length, move.modelRequests);
    if (functionCall) {
      const opening = JSON.parse(calls[0].text);
      assert.partialDeepStrictEqual(opening, { text, briefing: move.briefing, recent: history.slice(-3) });
      assert.deepEqual(opening.briefing.actions.map((a) => a.id), move.actionIds);
      assert.partialDeepStrictEqual(calls[1], { functionResponse });
    }
    assert.equal(turn.reply, reply);
    assert.ok(readFileSync("authoring/TRAM.md", "utf8").includes("> " + reply));
    state = turn.state;
    history.push({ input: text, reply: turn.reply });
  }
  assert.equal(state.won, true);
});

test("the independent cinema draft supports a direct win, a wrong code, a retry and undo", () => {
  const root = "adventures/test/cat-cinema/";
  const routes = JSON.parse(readFileSync(root + "commands.json", "utf8"));
  const run = moves => execFileSync(process.execPath,
    ["scripts/try-adventure.mjs", root + "adventure.json", "--trace", ...moves], { encoding: "utf8" });
  const direct = run(routes.direct);
  assert.match(direct, /"won": true/);
  assert.match(direct, /SHOWTIME \(HHMM\)/);
  const recovery = run(routes.recover);
  assert.match(recovery, /"won": true/);
  assert.match(recovery, /Four empty digit windows/);
  assert.match(recovery, /already unlocked/);
  const rewind = run(routes.rewind);
  assert.match(rewind, /"won": false/);
  assert.match(rewind, /"action":"start","outcome":"blocked"/);
  const book = JSON.parse(readFileSync(root + "adventure.json", "utf8"));
  assert.deepEqual(snippets("authoring/FORMAT.md").find(s => s.id === "unlock"), book.interactions[0]);
});
