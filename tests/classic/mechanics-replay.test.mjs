import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { replay } from "../../scripts/classic/replay.mjs";
import cat from "../../adventures/classic/test/cat-cinema/adventure.json" with { type: "json" };
import mouse from "../../adventures/classic/test/mouse-matinee/adventure.json" with { type: "json" };
import shed from "../../adventures/classic/test/the-customs-shed/adventure.json" with { type: "json" };
import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };

const folder = "adventures/classic/test/mouse-matinee/";
const route = name => JSON.parse(readFileSync(folder + "tests/" + name + ".case.json", "utf8"));
const caseFile = (...turns) => ({ version: 1, turns });
const step = (verb, targetId, rest) => ({ verb, ...(targetId && { targetId }), ...rest });
const turn = (...steps) => ({ steps });
const move = to => step("move", to);
const open = step("open", "chest");
const take = step("take", "ruby");
const look = step("look");

test("compact Mouse Matinee routes match every recorded state and outcome", async () => {
  for (const name of ["old-route", "win"]) {
    const snapshot = async draft => {
      const turns = [];
      await replay(mouse, draft, {
        after({ result, run }) {
          turns.push({ state: run.state, outcome: result.event.outcome });
        },
      });
      return turns;
    };
    const recorded = await snapshot(route(name));
    assert.deepEqual(await snapshot(route(name + "-mechanics")), recorded);
    assert.equal(recorded.at(-1).state.won, name === "win");
  }
});

test("a counted ring spends one step, two rings spend two steps in one order", async () => {
  const story = structuredClone(tram);
  story.player = {
    properties: { steps: { initial: 0, max: 10 }, orders: { initial: 0, max: 10 } },
    onTurnStepEnd: [{ effect: { type: "increment", property: "steps", amount: 1 } }],
    onTurnEnd: [{ effect: { type: "increment", property: "orders", amount: 1 } }],
  };
  const setup = turn(step("take", "token"), move("east"), step("insert-fare", "box", { parameters: { item: "token" } }));
  const ring = step("ring", "bell");
  for (const [actions, steps, counts] of [
    [[{ ...ring, parameters: { count: 2 } }], 4, [2]],
    [[ring, ring], 5, [1, 1]],
  ]) {
    const { run } = await replay(story, caseFile(setup, {
      steps: actions, expect: { state: { location: "platform",
        properties: { "bell.ringCount": 2, "player.steps": steps, "player.orders": 2 } } },
    }), {
      after({ step, report }) {
        if (step === 2) assert.deepEqual(report.results.map(e => e.result.performedCount), counts);
      },
    });
    assert.equal(run.history.length, 2);
  }
});

test("opening offers the hidden ruby and one undo recovers the whole order", async () => {
  const { run: initial } = await replay(shed, caseFile());
  const { run } = await replay(shed, caseFile(
    { control: "save", slot: "Arrival" },
    { ...turn(open, take), expect: { actions: ["open", "take"],
      state: { properties: { "chest.open": true }, positions: { ruby: { kind: "held" } } } } },
    { control: "undo", expect: { state: initial.state } },
    turn(open, take),
    { control: "restore", slot: "Arrival", expect: { state: initial.state } },
  ));
  assert.deepEqual(run.state, initial.state);
  // The engine preserves a valid first ruling when a later caller throws.
  // Replay must still fail the case when the unreadable second action is hidden.
  await assert.rejects(replay(shed, caseFile(turn(move("west"), take))), /step 1 failed.*Mechanics step 2/);
});

test("blocked and winning orders require the exact reason to skip any remaining steps", async () => {
  const blocked = turn(move("east"), move("up"));
  await assert.rejects(replay(mouse, caseFile(blocked)), /Unused mechanics step 2 after stop blocked/);
  await replay(mouse, caseFile({
    ...blocked,
    expect: { stop: "blocked", outcome: "blocked", state: { location: "stage" }, actions: ["move"] },
  }));

  const terminal = turn(open, take, move("west"), look);
  await assert.rejects(replay(shed, caseFile(terminal)), /Unused mechanics step 4 after stop finished/);
  await assert.rejects(replay(shed, caseFile({ ...terminal, expect: { stop: "blocked" } })),
    /Unused mechanics step 4 after stop finished/);
  await replay(shed, caseFile({ ...terminal, expect: { stop: "finished", state: { won: true },
    actions: ["open", "take", "move"] } }));
});

test("literal parameters require the case's own player wording", async () => {
  const unlock = step("unlock", "keypad", { parameters: { answer: "0015" } });
  const enter = turn(move("up"));
  for (const text of [undefined, "Enter 15", "Enter x0015"]) {
    const { run } = await replay(cat, caseFile(enter, {
      ...turn(unlock), ...(text && { text }),
      expect: { stop: "control", outcome: "clarify", state: { properties: { "keypad.unlocked": false } } },
    }));
    assert.equal(run.history.at(-1).input, text ?? "");
  }
  await replay(cat, caseFile(enter, {
    ...turn(unlock), text: "Enter 0015.",
    expect: { outcome: "succeeded", state: { properties: { "keypad.unlocked": true } } },
  }));
});

test("mechanics entries reject mixed forms, malformed trailing actions and shortcuts", async () => {
  for (const entry of [{ ...turn(look), replies: [] }, { ...turn(look), control: "restart" }])
    await assert.rejects(replay(shed, caseFile(entry)), /Supply steps on their own turn/);
  await assert.rejects(replay(shed, caseFile(turn())), /nonempty steps/);
  await assert.rejects(replay(mouse, caseFile({
    ...turn(move("east"), { verb: "move", target: "up" }), expect: { stop: "blocked" },
  })), /Mechanics step 2: unknown field target/);
  await assert.rejects(replay(mouse, caseFile({
    ...turn(move("east"), { verb: "move", targetId: 3 }), expect: { stop: "blocked" },
  })), /Mechanics step 2:/);
  await assert.rejects(replay(mouse, caseFile({ ...turn(move("east"), move("up")), expect: { stop: true } })),
    /expect\.stop must be an exact stop reason/);
  for (const text of ["up", "inventory"])
    await assert.rejects(replay(mouse, caseFile({ ...turn(look), text })), /matched a shortcut or control/);
});

test("offline rehearsal proceeds from mechanics to a real recording request", async () => {
  const draft = caseFile(turn(move("up")), { text: "Examine the cue drum" });
  const { pending, step, number } = await replay(mouse, draft, { rehearse: true });
  assert.equal(step, 2);
  assert.equal(number, 1);
  assert.ok(pending.tools.length > 0);
});

test("compact CLI traces show executed steps without model requests", () => {
  const output = execFileSync(process.execPath, [
    "scripts/classic/try-adventure.mjs", folder + "adventure.json", "--case", folder + "tests/win-mechanics.case.json",
    "--trace", "--check-live",
  ], { encoding: "utf8" });
  assert.doesNotMatch(output, /"modelRequests"|undefined/);
  assert.match(output, /No serialized model requests measured/);
  assert.match(output, /"mechanicsSteps":\[{"verb":"move","targetId":"east","outcome":"succeeded"}\],"stop":"finished"/);
  assert.match(output, /"won": true/);
});

test("mechanics still validate provider and require arrays for ordered evidence", async () => {
  for (const provider of [null, "wrong", {}, 42])
    await assert.rejects(replay(shed, { ...caseFile(turn(look)), provider }), /Unknown case provider/);
  for (const expect of [{ actions: {} }, { actions: { 0: "look" } }, { state: { pending: {} } }])
    await assert.rejects(replay(shed, caseFile({ ...turn(look), expect })), /expected an object/);
});
