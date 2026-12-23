import { hasCatalog, catalogJSON } from "../../backend/shared/adventure-folder.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { initialState, play } from "../../engine/classic/index.ts";
import { resolve } from "../../engine/classic/core/game.ts";
import { callable, operation } from "../../backend/classic/ai/callable.ts";
import { replay } from "../../scripts/classic/replay.mjs";

const snippets = (file) =>
  Array.from(readFileSync(file, "utf8").matchAll(/```json\r?\n([\s\S]+?)```/g), (match) =>
    JSON.parse(match[1]),
  );

const starter = "authoring/classic/templates/starter.json";
function draft(route) {
  return execFileSync(process.execPath, ["scripts/classic/try-adventure.mjs", starter,
    "--case", "authoring/classic/templates/tests/" + route + ".case.json"], { encoding: "utf8" });
}

test("the three guide routes win, leave a way back and recover", () => {
  const pickup = snippets("authoring/classic/README.md").find(clip => clip.expect);
  const win = JSON.parse(readFileSync("authoring/classic/templates/tests/win.case.json", "utf8"));
  assert.deepEqual(pickup.expect, win.turns[0].expect);
  assert.match(draft("win"), /"won": true/);
  assert.match(draft("visit"), /"won": false/);
  assert.match(draft("return"), /"won": true/);
});

test("the published reference command separates tram rules from nearby clues", () => {
  const args = ["scripts/classic/try-adventure.mjs", "adventures/classic/test/the-last-tram/adventure.json", "--references", "bell.ringCount"];
  assert.ok(readFileSync("authoring/classic/README.md", "utf8").includes("node " + args.join(" ")));
  const report = JSON.parse(execFileSync(process.execPath, args, { encoding: "utf8" }));
  const [counter] = report.matches;
  assert.equal(counter.definition, "objects[4].properties.ringCount");
  assert.ok(counter.references.includes("interactions[1].effect.property"));
  assert.ok(counter.references.includes("interactions[2].blockers[1].if[\"bell.ringCount\"]"));
  assert.ok(counter.review.some(path => path.startsWith("objects[3].discovery")));
  assert.ok(counter.review.includes("objectives[0].gmSolution"));
});

test("the reference compound case and both visits check arrival without the kite", async () => {
  const story = JSON.parse(readFileSync(starter, "utf8"));
  const compounds = snippets("authoring/classic/FORMAT.md").filter(clip => clip.turns);
  assert.equal(compounds.length, 2);
  const visit = name => JSON.parse(readFileSync("authoring/classic/templates/tests/" + name + ".case.json", "utf8"));
  const wrong = structuredClone(story);
  wrong.locations[0].routes[0].to = "dunes";
  for (const sample of [...compounds, visit("visit"), visit("return")]) {
    await replay(story, sample);
    await assert.rejects(replay(wrong, sample), /expect.state.location.*garden.*dunes/);
  }
});

test("the guide's hive admits the swarm and keeps it inside until an authored recovery", () => {
  const story = JSON.parse(readFileSync(starter, "utf8"));
  const hive = snippets("authoring/classic/FORMAT.md").find(clip => clip.container?.access === "depositOnly");
  assert.ok(hive);
  for (const id of ["swarm", "hive"]) story.objects.push({
    id, name: id, startingLocation: "dunes", aliases: [], examination: id,
    ...(id === "hive" ? hive : { portable: true }),
  });
  const take = target => ({ kind: "action", verb: "take", target });
  const put = item => ({ kind: "action", verb: "put", target: "hive", parameters: { item } });
  const held = resolve(story, initialState(story), take("kite")).state;
  assert.equal(resolve(story, held, put("kite")).state.positions.kite.kind, "held");
  const swarm = resolve(story, held, take("swarm")).state;
  const deposited = resolve(story, swarm, put("swarm"));
  assert.equal(deposited.reply, hive.container.onSuccess);
  const recovered = resolve(story, deposited.state, take("swarm"));
  assert.deepEqual(recovered.state.positions.swarm, { kind: "inside", container: "hive" });
});

test("the guide's throw checks possession before removing the item and optionally ending the game", () => {
  const story = JSON.parse(readFileSync(starter, "utf8"));
  const clips = snippets("authoring/classic/FORMAT.md");
  const rule = clips.find(clip => clip.verb === "throw-token");
  const call = clips.find(clip => clip.arguments?.verb === rule.verb);
  assert.equal(call.name, "attempt_action");
  story.interactions.push(rule);
  const defeat = clips.flatMap(clip => clip.endings ?? []).find(e => e.if?.offstage === "token");
  story.endings.push(defeat);
  for (const id of ["token", "railing"]) story.objects.push({
    id, name: id, portable: id === "token", aliases: [], startingLocation: "dunes", examination: id,
  });
  const start = initialState(story);
  const toss = operation({ name: call.name, args: call.arguments });
  const rejected = resolve(story, start, toss);
  assert.deepEqual(rejected.state.positions.token, start.positions.token);
  assert.match(rejected.reply, /in hand/);
  const held = resolve(story, start, { kind: "action", verb: "take", target: "token" }).state;
  const end = resolve(story, held, toss).state;
  assert.equal(end.positions.token.kind, "offstage");
  assert.equal(end.lossText, defeat.text);
  assert.ok(end.lost);
  story.endings.pop();
  const recoverable = resolve(story, held, toss).state;
  assert.equal(recoverable.positions.token.kind, "offstage");
  assert.ok(!recoverable.lost);
});

test("the bee cases detect a successful action that left the gate shut", async () => {
  const folder = "adventures/classic/test/telling-the-bees/";
  const read = name => JSON.parse(readFileSync(folder + name + ".json", "utf8"));
  const story = read("adventure");
  story.objects.find(o => o.id === "gate").properties.rattled = false;
  story.interactions.find(i => i.verb === "unbolt").effect =
    { type: "set", property: "rattled", value: true };
  for (const name of ["smoke", "balm", "wrong-hive"]) {
    await assert.rejects(replay(story, read("tests/" + name + ".case")), /expect\.state\.properties\.gate\.open.*true.*false/);
  }
});

test("guide examples parse as JSON and starter excerpts reflect the actual file", () => {
  const example = JSON.parse(readFileSync(starter, "utf8"));
  const [before, proposal, after, world, gate, kite, open, south, garden] =
    snippets("authoring/classic/ENGINE.md").filter((clip) => !clip.targetId?.enum);
  assert.deepEqual(proposal, { name: "attempt_action", arguments: { verb: open.verb, targetId: gate.id } });
  assert.equal(before.briefing.storyActions[0].targetId, gate.id);
  assert.ok(!Object.hasOwn(before.briefing.storyActions[0], "target"));
  assert.equal(before.briefing.storyActions[0].meaning, open.gmActionMeaning);
  assert.deepEqual(after.observations, [open.onSuccess]);
  assert.deepEqual(after.briefing.exits, [south.label]);
  // The introductory goal examples leave out the optional hint outlines.
  const withoutOutlines = goals => goals.map(({ gmSolution, ...goal }) => goal);
  const excerpt = { ...example, objectives: withoutOutlines(example.objectives) };
  for (const [key, value] of Object.entries(world)) assert.deepEqual(excerpt[key], value);
  assert.deepEqual(
    example.objects.find((o) => o.id === "gate"),
    gate,
  );
  assert.deepEqual(example.objects.find(o => o.id === 'kite'), kite);
  assert.deepEqual(example.interactions[0], open);
  assert.deepEqual(example.locations[0].routes[0], south);
  assert.deepEqual(example.endings, garden.endings);
  const reference = snippets("authoring/classic/FORMAT.md");
  assert.ok(reference.length >= 6);
  if (hasCatalog()) {
    const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");
    assert.deepEqual(reference.find(entry => entry.objectives)?.objectives, withoutOutlines(cave.objectives));
  }
  const bridge = JSON.parse(readFileSync("adventures/classic/test/toll-bridge/adventure.json", "utf8"));
  assert.deepEqual(reference.find(entry => entry.player)?.player, bridge.player);
  const story = JSON.parse(readFileSync("adventures/classic/test/the-last-tram/adventure.json", "utf8"));
  const positions = reference.find(entry => entry.locations?.some(l => l.parentLocation)).locations;
  assert.deepEqual(positions[0].routes, story.locations[0].routes);
  assert.deepEqual(positions[1], story.locations.find(l => l.id === "bench-seat"));
});

test("both documented target lists come from the callable schema at that exact step", async () => {
  const story = JSON.parse(readFileSync("adventures/classic/test/the-customs-shed/adventure.json", "utf8"));
  const excerpts = snippets("authoring/classic/ENGINE.md").filter((clip) => clip.targetId?.enum);
  const targets = [];
  await play(story, initialState(story), "Open the chest", callable({
    model: "gpt-6.1-terra", history: [], reserve: async () => {},
    direct: async (body) => {
      const schema = JSON.parse(body).tools[0].parameters;
      const { type, enum: values } = schema.properties.targetId;
      targets.push({ targetId: { type, enum: values } });
      const part = targets.length === 1
        ? { type: "function_call", call_id: "open", name: "attempt_action", arguments: JSON.stringify({ verb: "open", targetId: "chest" }) }
        : { type: "message", role: "assistant", content: [{ type: "output_text", text: "The ruby glints inside." }] };
      return Response.json({ status: "completed", output: [part] });
    },
  }));
  assert.equal(targets.length, 2);
  assert.deepEqual(targets, excerpts);
});

test("the published tram playtest replays offline with the recorded Terra calls", async () => {
  const story = JSON.parse(readFileSync("adventures/classic/test/the-last-tram/adventure.json", "utf8"));
  const { model, moves } = JSON.parse(readFileSync("authoring/classic/examples/tram.json", "utf8"));
  const excerpts = snippets("authoring/classic/TRAM.md");
  let cursor = 0;
  let previousChoices;
  const history = [];
  let state = initialState(story);
  for (const move of moves) {
    const { text, call, result, reply } = move;
    assert.partialDeepStrictEqual(story, excerpts[cursor++]);
    if (move.briefing) assert.partialDeepStrictEqual(move, excerpts[cursor++]);

    if (call) {
      const choices = move.tool.parameters.properties;
      if (!previousChoices) assert.deepEqual(move.tool, excerpts[cursor++]);
      else {
        assert.deepEqual(choices.verb, previousChoices.verb);
        if (JSON.stringify(choices.targetId) !== JSON.stringify(previousChoices.targetId))
          assert.partialDeepStrictEqual(choices, excerpts[cursor++]);
        else assert.deepEqual(choices.parameters, previousChoices.parameters);
      }
      previousChoices = choices;
      assert.deepEqual(call, excerpts[cursor++]);
      assert.deepEqual(result, excerpts[cursor]);
    }
    const calls = [];
    const turn = await play(story, state, text, callable({
      model, history, reserve: async () => {},
      direct: async (body) => {
        const request = JSON.parse(body);
        assert.equal(request.model, model);
        if (!calls.length) {
          const actual = request.tools.find((t) => t.name === "attempt_action");
          assert.partialDeepStrictEqual(actual, move.tool);
          assert.equal("item" in actual.parameters.properties, false);
          assert.deepEqual(actual.parameters.properties.parameters?.properties.item?.enum,
            move.tool.parameters.properties.parameters?.properties.item?.enum);
          for (const key of ["verb", "targetId"])
            assert.deepEqual(actual.parameters.properties[key].enum, move.tool.parameters.properties[key].enum);
        }
        calls.push(request.input);
        const part = calls.length === 1
          ? { ...call, call_id: "example", arguments: JSON.stringify(call.arguments) }
          : { type: "message", role: "assistant", content: [{ type: "output_text", text: reply }] };
        return Response.json({ status: "completed", output: [part] });
      },
    }));
    assert.equal(calls.length, move.modelRequests);
    if (call) {
      const opening = JSON.parse(calls[0][0].content);
      assert.partialDeepStrictEqual(opening, { text, briefing: move.briefing, recent: history.slice(-3) });
      const properties = move.tool.parameters.properties;
      for (const action of opening.briefing.storyActions) {
        assert.ok(properties.verb.enum.includes(action.verb));
        if (action.targetId) assert.ok(properties.targetId.enum.includes(action.targetId));
        assert.equal("argument" in action, false);
        for (const name of action.parameterNames ?? []) assert.ok(properties.parameters.properties[name]);
      }
      if (call.arguments.verb === "insert-fare") {
        const entry = opening.briefing.storyActions.find(a => a.verb === "insert-fare");
        assert.deepEqual(entry, move.briefing.storyActions.find(a => a.verb === "insert-fare"));
        const payment = story.interactions.find(a => a.verb === "insert-fare");
        assert.equal("label" in entry, false);
        assert.equal(entry.meaning, payment.gmActionMeaning);
        assert.deepEqual(call.arguments, { verb: entry.verb, targetId: entry.targetId, parameters: { item: "token" } });
      }
      const returned = calls[1].at(-1);
      assert.equal(returned.call_id, "example");
      assert.partialDeepStrictEqual({ ...returned, output: JSON.parse(returned.output) }, excerpts[cursor++]);
    }
    assert.equal(turn.reply, reply);
    assert.ok(readFileSync("authoring/classic/TRAM.md", "utf8").includes("> " + reply));
    state = turn.state;
    history.push({ input: text, reply: turn.reply });
  }
  assert.equal(cursor, excerpts.length);
  assert.equal(state.won, true);
});

test("the independent cinema draft supports a direct win, a wrong code, a retry and undo", () => {
  const root = "adventures/classic/test/cat-cinema/";
  const run = name => execFileSync(process.execPath,
    ["scripts/classic/try-adventure.mjs", root + "adventure.json", "--trace", "--case", root + "tests/" + name + ".case.json"], { encoding: "utf8" });
  const direct = run("direct");
  assert.match(direct, /"won": true/);
  assert.match(direct, /SHOWTIME \(HHMM\)/);
  const recovery = run("recover");
  assert.match(recovery, /"won": true/);
  assert.match(recovery, /Four empty digit windows/);
  assert.match(recovery, /already unlocked/);
  const rewind = run("rewind");
  assert.match(rewind, /"won": false/);
  const turns = rewind.split("\n").filter(line => line.startsWith('{"step":')).map(line => JSON.parse(line));
  assert.ok(turns.some(({ action, outcome }) => action === "start" && outcome === "blocked"));
  const book = JSON.parse(readFileSync(root + "adventure.json", "utf8"));
  assert.deepEqual(snippets("authoring/classic/FORMAT.md").find(s => s.verb === "unlock"), book.interactions[0]);
});

test("the independent Mouse Matinee trial wins with the revised puzzle and blocks the original route", async () => {
  const read = name => JSON.parse(readFileSync("adventures/classic/test/mouse-matinee/" + name + ".json", "utf8"));
  const story = read("adventure");
  for (const [route, won] of [["win.case", true], ["old-route.case", false]]) {
    const { run } = await replay(story, read("tests/" + route));
    assert.equal(run.state.won, won);
  }
});
