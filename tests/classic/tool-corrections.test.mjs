import test from "node:test";
import assert from "node:assert/strict";
import { advance, rewind, view } from "../../backend/classic/playthrough.ts";
import { initialState, play } from "../../engine/classic/index.ts";
import { recordedMaster, replay } from "../../scripts/classic/replay.mjs";
import bridge from "../../adventures/classic/test/toll-bridge/adventure.json" with { type: "json" };
import { action } from "./engine/operations.ts";
import { replay as setup } from "../../scripts/classic/eval-replay.mjs";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import bees from "../../adventures/classic/test/telling-the-bees/adventure.json" with { type: "json" };
import wrongHive from "../../adventures/classic/test/telling-the-bees/tests/wrong-hive.case.json" with { type: "json" };

const knock = "knock three times with the door key on the straw hive.";
const call = (verb, targetId, args = {}) => ({
  call: { name: "attempt_action", arguments: { verb, targetId, ...args } },
});
const misreadKnock = call("knock", "straw-hive", { item: "key", parameters: { count: 3 } });
const countedKnock = call("knock", "straw-hive", { parameters: { count: 3 } });
const accepted = { text: "Three raps sound on the stand. The hive falls silent." };

function toolOutputs(request) {
  if (request.input) {
    return request.input.filter(part => part.type === "function_call_output")
      .map(part => [part.call_id, JSON.parse(part.output)]);
  }
  return request.contents.flatMap(content => content.parts.flatMap(part => {
    const output = part.functionResponse;
    return output ? [[output.id, output.response]] : [];
  }));
}

function checkCorrection(report, acceptedActions = 0) {
  const modelRequest = acceptedActions + 1;
  const request = report.requests[modelRequest];
  assert.ok(request, "expected a follow-up request with correction feedback");
  const outputs = toolOutputs(request);
  const [callId, feedback] = outputs.at(-1);
  assert.equal(callId, "call_" + modelRequest);
  assert.equal(feedback.error, "invalid_arguments");
  assert.equal(feedback.actionPerformed, false);
  assert.match(feedback.reason, /\bitem\b/i);
  assert.match(feedback.reason, /\bcount\b/i);
  assert.doesNotMatch(feedback.reason, /\b(?:hive|key|swarm)\b/i);
  const [diagnostic] = report.diagnostics;
  assert.equal(diagnostic.stage, "arguments");
  assert.equal(diagnostic.recovery, "correct");
  assert.equal(diagnostic.modelRequest, modelRequest);
  assert.equal(diagnostic.toolPosition, modelRequest);
  assert.equal(diagnostic.acceptedActions, acceptedActions);
  assert.doesNotMatch(JSON.stringify(diagnostic), /\b(?:hive|key|swarm)\b/i);
}

for (const provider of ["openai", "gemini"]) {
  test(provider + " distinguishes a repeated verb from an unmatched transfer reference", async () => {
    const { state } = await setup(bridge, [
      ["take meat", action("take", "meat")], ["feed dog", action("feed", "dog")], ["north"],
      ["take potion", action("take", "potion")], ["drink potion", action("drink", "potion")],
    ]);
    const attempt = async description => {
      const report = {};
      const result = await play(bridge, structuredClone(state), "Take the boulder and throw it at the troll",
        recordedMaster([call("take", "boulder"),
          call("throw", "troll", { parameters: { item: "boulder" }, description }),
          { text: "The bridge shudders." }], { provider, report }));
      assert.equal(report.requests.length, 3);
      return result;
    };
    const clean = await attempt(undefined);
    assert.equal(clean.event.outcome, "succeeded");
    assert.deepEqual((await attempt("throw")).state, clean.state);
    const other = await attempt("throw beyond the troll");
    assert.equal(other.event.outcome, "blocked");
    assert.equal(other.state.positions.boulder.kind, "held");
  });

  test(provider + " rejects the obsolete target key even alongside targetId", async () => {
    const state = initialState(starter);
    for (const args of [{ target: "kite" }, { target: "kite", targetId: "kite" }]) {
      const report = {};
      const take = { call: { name: "attempt_action", arguments: { verb: "take", ...args } } };
      const result = await play(starter, state, "Take the kite", recordedMaster([
        take, { text: "The kite is still there." },
      ], { provider, report }));
      const [, correction] = toolOutputs(report.requests[1]).at(-1);
      assert.equal(correction.error, "invalid_arguments");
      assert.equal(correction.actionPerformed, false);
      assert.equal(report.diagnostics[0].reason, "unknown_field");
      assert.deepEqual(report.actions, []);
      assert.deepEqual(result.state, initialState(starter));
    }
  });

  test(provider + " corrects the counted knock and applies it once", async () => {
    const { run } = await replay(bees, { ...wrongHive, provider, turns: wrongHive.turns.slice(0, 17) });
    const report = {};
    const result = await play(bees, run.state, knock,
      recordedMaster([misreadKnock, countedKnock, accepted], { provider, report }));
    checkCorrection(report);
    const prompt = request => request.input?.[0].content ?? request.contents[0].parts[0].text;
    const opening = prompt(report.requests[0]);
    assert.ok(opening.includes(knock));
    assert.equal(prompt(report.requests[1]), opening);
    assert.equal(run.state.properties["straw-hive.knockCount"], 0);
    assert.equal(result.state.properties["straw-hive.knockCount"], 3);
    assert.deepEqual(report.actions, ["knock"]);
    assert.equal(report.results[0].result.outcome, "succeeded");
    assert.equal(report.requests.length, 3);
    assert.equal(result.reply, accepted.text);
  });

  test(provider + " narrates the empty hive's refusal after correction", async () => {
    const { run } = await replay(bees, { ...wrongHive, provider, turns: wrongHive.turns.slice(0, 6) });
    const report = {};
    const refusal = { text: "You knock. The empty hive answers like an empty house." };
    const result = await play(bees, run.state, knock,
      recordedMaster([misreadKnock, countedKnock, refusal], { provider, report }));
    checkCorrection(report);
    const final = report.requests[2];
    const [, ruling] = toolOutputs(final).at(-1);
    assert.equal(ruling.outcome, "blocked");
    assert.equal(ruling.stop, "blocked");
    assert.match(ruling.observations.join(" "), /empty hive/i);
    assert.equal(final.tools?.length ?? 0, 0);
    assert.deepEqual(report.actions, ["knock"]);
    assert.equal(report.diagnostics.length, 2);
    assert.equal(report.diagnostics[1].reason, "rule_refusal");
    assert.equal(report.diagnostics[1].recovery, "narrate");
    assert.equal(result.state.properties["straw-hive.knockCount"], 0);
    assert.equal(result.reply, refusal.text);
  });

  test(provider + " keeps a pickup before correction and undoes both effects together", async () => {
    const drop = { text: "Drop the door key", replies: [call("drop", "key", {
      dropMethod: "drop", destination: "here",
    }), { text: "You drop the door key." }] };
    const { run } = await replay(bees, { ...wrongHive, provider, turns: [...wrongHive.turns.slice(0, 17), drop] });
    const report = {};
    const text = "Pick up the door key, then " + knock;
    const result = await play(bees, run.state, text, recordedMaster([
      call("take", "key"), misreadKnock, countedKnock, { text: "You take the key and knock three times." },
    ], { provider, report }));
    checkCorrection(report, 1);
    const [[pickupId, pickup]] = toolOutputs(report.requests[2]);
    assert.equal(pickupId, "call_1");
    assert.equal(pickup.outcome, "succeeded");
    assert.deepEqual(report.actions, ["take", "knock"]);
    const command = { action: "submit", runId: run.runId, revision: run.revision, requestId: "knock", text };
    const after = advance(bees, run, command, result);
    assert.equal(after.state.positions.key.kind, "held");
    assert.equal(after.state.properties["straw-hive.knockCount"], 3);
    assert.equal(after.history.length, run.history.length + 1);
    assert.equal(view(bees, after).undoCount, view(bees, run).undoCount + 1);
    const undone = rewind(bees, after, { ...command, action: "undo", revision: after.revision, requestId: "undo" });
    assert.deepEqual(undone.state, run.state);
    assert.deepEqual(undone.history, run.history);
  });
}
