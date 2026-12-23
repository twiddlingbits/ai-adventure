import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { briefing, finished, initialState, play, resolveProposal, scene } from "../../engine/classic/index.ts";
import { gameHandler } from "../../backend/classic/game-api.ts";
import { memoryStore } from "../../backend/classic/storage/index.ts";
import { recordedMaster, replay } from "../../scripts/classic/replay.mjs";
import { action, operations } from "./engine/operations.ts";

const open = action("open", "gate");
const wait = action("wait");
const score = { kind: "score" };
const tick = property => ({ effect: { type: "increment", property, amount: 1 } });

function story() {
  const a = structuredClone(starter);
  a.player = {
    properties: { score: { initial: 0, max: 3 }, steps: { initial: 0, max: 50 }, turns: { initial: 0, max: 50 } },
    onTurnStepEnd: [tick("steps")],
    onTurnEnd: [tick("turns")],
  };
  a.scoring = { property: "player.score", ranks: [
    { min: 0, title: "Beginner" }, { min: 2, title: "Pilot" }, { min: 3, title: "Ace" },
  ] };
  a.interactions.push(
    { verb: "raise", targetId: "gate", gmActionMeaning: "Raise the tally.", onSuccess: "Up one.",
      effect: { type: "increment", property: "player.score", amount: 1 } },
    { verb: "lower", targetId: "gate", gmActionMeaning: "Lower the tally.", onSuccess: "Down one.",
      effect: { type: "decrement", property: "player.score", amount: 1 } },
  );
  return a;
}

test("running score starts at zero, changes title in either direction and never ends play by itself", () => {
  const a = story();
  let state = initialState(a);
  for (const [value, rank, verb] of [[0, "Beginner"], [1, "Beginner", "raise"], [2, "Pilot", "raise"],
    [3, "Ace", "raise"], [2, "Pilot", "lower"], [1, "Beginner", "lower"]]) {
    if (verb) state = resolveProposal(a, state, action(verb, "gate")).state;
    assert.equal(state.score, value);
    assert.equal(state.properties["player.score"], value);
    assert.equal(finished(state), false);
    const current = scene(a, state);
    assert.equal(current.score, value);
    assert.equal(current.maxScore, 3);
    assert.equal(current.rank, rank);
    assert.deepEqual(briefing(a, state).scene, current);
  }
  a.objects[1].properties.tally = 5;
  a.scoring = { property: "gate.tally" };
  const start = initialState(a);
  assert.equal(scene(a, start).score, 5);
  assert.equal(scene(a, start).rank, undefined);
  assert.equal(scene(a, start).maxScore, undefined);
  assert.equal(resolveProposal(a, start, score).reply, "Your score is 5.");
});

test("only a declared integer can score, with ordered in-range ranks and no competing score source", () => {
  const rank = { min: 1, title: "Pilot" };
  for (const bad of [
    null, {}, { property: 3 }, { property: "score" }, { property: "gate.open" }, { property: "player.missing" },
    { max: 5 }, { ranks: {} }, { ranks: [] }, { ranks: [null] }, { ranks: [{ ...rank, min: -1 }] },
    { ranks: [{ ...rank, min: 1.5 }] }, { ranks: [{ ...rank, min: 4 }] }, { ranks: [{ ...rank, title: " " }] },
    { ranks: [rank, rank] }, { ranks: [rank, { ...rank, min: 0 }] }, { ranks: [{ ...rank, other: 3 }] },
  ]) {
    const a = story();
    a.scoring = bad && Object.keys(bad).length ? { ...a.scoring, ...bad } : bad;
    assert.throws(() => initialState(a), /Invalid adventure at scoring/);
  }
  const a = story();
  a.endings[0].points = 5;
  assert.throws(() => initialState(a), /endings\[0\].points/);
  delete a.endings[0].points;
  a.interactions[1].verb = "score";
  assert.throws(() => initialState(a), /SCORE/);
  delete a.scoring;
  const state = initialState(a);
  assert.equal(scene(a, state).score, undefined);
  assert.equal(resolveProposal(a, state, action("score", "gate")).state.properties["player.score"], 1);
  assert.throws(() => resolveProposal(a, state, score), { name: "InvalidProposal" });
  a.endings[0] = { after: "open", outcome: "win", text: "You did it.", points: 5 };
  assert.equal(resolveProposal(a, initialState(a), open).state.score, 5);
  a.endings[0].outcome = "quit";
  assert.throws(() => initialState(a), /positive points on a win/);
});

test("SCORE is a read-only control offline and through either callable adapter", async () => {
  const a = story();
  const state = { ...initialState(a), hintOffer: "dunes", pending: [open, action("take", "kite")] };
  const direct = resolveProposal(a, state, score);
  assert.equal(direct.tookStep, undefined);
  assert.equal(direct.state, state);
  assert.match(direct.reply, /0 out of 3.*Beginner/);
  const shortcut = await play(a, state, "  SCORE? ", {});
  assert.equal(shortcut.reply, direct.reply);
  assert.equal(shortcut.state, state);
  assert.equal(shortcut.event, undefined);
  assert.throws(() => resolveProposal(a, state, { ...score, points: 2 }), { name: "InvalidProposal" });
  for (const provider of ["openai", "gemini"]) {
    const report = {};
    const gm = recordedMaster([{ call: { name: "game_control", arguments: score } }], { report, provider });
    const result = await play(a, state, "How many points do I have?", gm);
    assert.deepEqual(result, shortcut);
    assert.equal(report.requests.length, 1);
    assert.equal(report.results[0].stop, "control");
    assert.equal(report.results[0].remaining.actions, 0);
    const { tools } = report.requests[0];
    const controls = (tools[0].functionDeclarations ?? tools).find(t => t.name === "game_control");
    assert.ok(controls.parameters.properties.kind.enum.includes("score"));
    const wire = JSON.stringify(report.requests);
    assert.match(wire, /Beginner/);
    assert.doesNotMatch(wire, /player\.score|Pilot|Ace/);
  }
});

test("unscored games keep legacy score actions and never advertise a running total", async () => {
  const a = story();
  delete a.scoring;
  const start = initialState(a);
  assert.deepEqual(await play(a, start, "SCORE", {}), { state: start, reply: "This adventure has no running score." });
  a.interactions[1].verb = "score";
  const result = await play(a, initialState(a), "SCORE", operations(action("score", "gate")));
  assert.equal(result.event.action, "score");
  assert.equal(result.state.properties["player.score"], 1);
  assert.equal(result.state.score, undefined);
  assert.equal(scene(a, result.state).score, undefined);
});

test("a score control finishes the request and cannot be added after a step", async () => {
  const a = story();
  const state = initialState(a);
  for (const first of [true, false]) {
    let rejected;
    const result = await play(a, state, "Do both", {
      async converse(_, perform) {
        perform(first ? score : wait);
        try { perform(first ? wait : score); } catch (error) { rejected = error.name; }
        return "";
      },
    });
    assert.equal(rejected, "InvalidProposal");
    assert.equal(result.state.properties["player.steps"], first ? 0 : 1);
    assert.equal(result.reply.includes("Your score"), first);
  }
});

test("every ending preserves the settled score, ends the order and suppresses further timing", async () => {
  for (const outcome of ["win", "lose", "quit"]) {
    const a = story();
    a.endings = [{ outcome, after: "open", text: "The gate closes behind you." }];
    a.player.onTurnStepEnd.push(tick("score"));
    const start = initialState(a);
    const result = await play(a, start, "Open the gate then wait", operations(open, wait));
    const { state } = result;
    assert.equal(state.score, 1);
    assert.equal(state.properties["player.steps"], 1);
    assert.equal(state.properties["player.turns"], 0);
    assert.equal(state.won, outcome === "win");
    assert.equal(!!state.lost, outcome === "lose");
    assert.equal(!!state.quit, outcome === "quit");
    assert.equal(finished(state), true);
    assert.match(result.reply, /The gate closes behind you/);
    const current = scene(a, state);
    assert.equal(current.rank, "Beginner");
    assert.equal(current.score, 1);
    assert.equal((await play(a, state, "wait", {})).state, state);
    assert.equal(resolveProposal(a, state, wait).outcome, "blocked");
  }
});

test("setup and order boundaries refresh scores, including a zero-point loss", () => {
  const a = story();
  a.player.onTurnStart = [tick("score")];
  a.player.onTurnEnd.push(tick("score"));
  a.endings = [{ outcome: "quit", if: { "player.score": 2 }, text: "You go home." }];
  const start = initialState(a);
  assert.equal(start.score, 1);
  const result = resolveProposal(a, start, wait);
  assert.equal(result.state.quit, true);
  assert.equal(result.state.score, 2);
  assert.equal(scene(a, result.state).rank, "Pilot");
  delete a.player.onTurnStart;
  a.endings = [{ outcome: "lose", if: { "player.score": 0 }, text: "Out of points." }];
  const lost = scene(a, initialState(a));
  assert.equal(lost.lost, true);
  assert.equal(lost.score, 0);
  assert.equal(lost.rank, "Beginner");
});

test("a neutral ending closes scripted cases until recovery", async () => {
  const a = story();
  a.endings = [{ outcome: "quit", after: "open", text: "Time to go." }];
  const end = { steps: [{ verb: "open", targetId: "gate" }, { verb: "wait" }],
    expect: { stop: "finished", state: { quit: true, won: false, score: 0 } } };
  for (const turn of [{ steps: [{ verb: "wait" }] }, { text: "SCORE" }])
    await assert.rejects(replay(a, { version: 1, turns: [end, turn] }), /Game ended before this turn/);
  const { run } = await replay(a, { version: 1, turns: [end, { control: "undo" }, { text: "SCORE" }] });
  assert.deepEqual(run.state, initialState(a));
});

test("saved scores, retries and undo recover the correct rank across a quit", async () => {
  const a = story();
  a.endings = [{ after: "open", outcome: "quit", text: "You go home." }];
  const origin = "https://test.example";
  const calls = [action("raise", "gate"), action("raise", "gate"), open];
  const handler = gameHandler({
    origin, mode: "live", invitation: "test", adventures: [a], store: memoryStore(),
    master: () => ({ async converse(_, perform) { perform(calls.shift()); return ""; } }),
  });
  let cookie = "";
  async function send(body) {
    const response = await handler(new Request(origin + "/api/classic", {
      method: "POST", headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    }));
    const result = await response.json();
    assert.equal(response.status, 200, result.error);
    cookie = response.headers.get("set-cookie").split(";")[0];
    return result;
  }
  const command = ({ runId, revision }, action, details) => ({
    runId, revision, action, requestId: crypto.randomUUID(), ...details,
  });
  const start = await send({ action: "start", storyId: a.id, invite: "test" });
  assert.equal(start.scene.score, 0);
  const raised = await send(command(start, "submit", { text: "Raise" }));
  const saved = await send(command(raised, "save", { saveName: "One" }));
  const pilot = await send(command(saved, "submit", { text: "Raise" }));
  const inquiry = await send(command(pilot, "submit", { text: "SCORE" }));
  assert.deepEqual(inquiry.scene, pilot.scene);
  assert.equal(inquiry.undoCount, pilot.undoCount);
  assert.match(inquiry.transcript.at(-1).reply, /2 out of 3.*Pilot/);
  const request = command(inquiry, "submit", { text: "Open" });
  const end = await send(request);
  assert.equal(end.scene.quit, true);
  assert.equal(end.scene.won, false);
  assert.equal(end.scene.lost, undefined);
  assert.equal(end.scene.score, 2);
  assert.equal(end.scene.rank, "Pilot");
  assert.equal(Object.hasOwn(end, "safePoint"), false);
  assert.equal(end.undoCount, inquiry.undoCount + 1);
  assert.deepEqual(end.saves, saved.saves);
  assert.doesNotMatch(JSON.stringify(end), /player\.score|Ace/);
  assert.deepEqual(await send(request), end);
  assert.deepEqual(await send(command(end, "submit", { text: "Wait" })), end);
  const again = await send(command(end, "undo"));
  assert.deepEqual(again.scene, pilot.scene);
  assert.deepEqual(again.transcript, inquiry.transcript);
  const prior = await send(command(again, "undo"));
  assert.deepEqual(prior.scene, raised.scene);
  const restarted = await send(command(prior, "restart"));
  assert.equal(restarted.scene.score, 0);
  const restored = await send(command(restarted, "restore", { saveName: "One" }));
  assert.deepEqual(restored.scene, raised.scene);
  assert.equal(calls.length, 0);
});
