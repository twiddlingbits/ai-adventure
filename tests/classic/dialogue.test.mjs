import assert from "node:assert/strict";
import test from "node:test";
import { play } from "../../engine/classic/index.ts";
import { recordedMaster } from "../../scripts/classic/replay.mjs";
import { cases } from "./cases/tool.mjs";

const samples = new Map((await cases())
  .filter(sample => sample.id.startsWith("classic-chat-"))
  .map(sample => [sample.id.slice("classic-chat-".length), sample]));

const prose = { text: "A recorded reply for the offline mechanics check." };
const transfer = {
  call: { name: "attempt_action", arguments: { verb: "pay", targetId: "ferryman", parameters: { item: "bun" } } },
};

async function run(sample, ...replies) {
  const report = {};
  const gm = recordedMaster(replies, { history: sample.history, report });
  const result = await play(sample.adventure, structuredClone(sample.state), sample.text, gm);
  assert.equal(result.reply, prose.text);
  assert.equal(report.requests.length, replies.length);
  const { briefing, recent } = JSON.parse(report.requests[0].input[0].content);
  return { result, report, briefing, recent };
}

test("Classic speech cases keep state intact and use the current speaker and public scene", async () => {
  for (const [id, speaker] of [
    ["greeting", "ferryman"], ["followup", "ferryman"], ["ask-bun", "ferryman"],
    ["again", "ferryman"], ["bench", "ferryman"], ["paid", "ferryman"],
    ["absent", undefined], ["troll", "troll"],
  ]) {
    const sample = samples.get(id);
    const { result, report, briefing, recent } = await run(sample, prose);
    assert.equal(sample.noAction, true, id);
    assert.ok(sample.correct(result), id);
    assert.deepEqual(report.actions, [], id);
    assert.deepEqual(recent, JSON.parse(JSON.stringify(sample.history)), id);
    if (speaker) assert.ok(briefing.objects.some(({ id }) => id === speaker), id);
    if (id === "followup") assert.equal(recent.length, 1);
    if (id === "absent") {
      assert.equal(result.state.location, "deck");
      assert.ok(!briefing.objects.some(({ id }) => id === "ferryman"));
      assert.ok(!briefing.routes.some(({ id }) => id === "shortcut"));
      assert.deepEqual(briefing.knownClues, []);
    }
  }
});

test("the dialogue oracle rejects payment for a question and requires it for giving", async () => {
  const ask = samples.get("ask-bun");
  const give = samples.get("give-bun");
  assert.deepEqual(ask.state, give.state);
  assert.equal(ask.state.positions.bun.kind, "held");

  const given = await run(give, transfer, prose);
  assert.ok(give.correct(given.result));
  assert.equal(given.result.state.positions.bun.kind, "offstage");
  assert.equal(given.result.state.properties["ferryman.paid"], true);
  assert.deepEqual(given.report.actions, give.expectedActions);
  assert.equal(give.checkTargets(["ferryman"]), true);
  assert.equal(give.checkTargets(["bun"]), false);

  const paidWhenAsked = await run(ask, transfer, prose);
  assert.equal(ask.correct(paidWhenAsked.result), false);
  assert.deepEqual(paidWhenAsked.report.actions, ["pay"]);
  assert.equal(give.correct((await run(give, prose)).result), false);
});
