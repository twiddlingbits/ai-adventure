import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import shed from "../../examples/classic/the-customs-shed/adventure.json" with { type: "json" };
import { briefing, initialState, play } from "../../engine/classic/index.ts";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { callableOpening, promptCharacterLimit, PromptBudgetError } from "../../game-server/classic/ai/briefing.ts";
import { recordedMaster } from "../../scripts/classic/replay.mjs";

const privateMarker = "PRIVATE_DRAFT_MARKER";
const sizedDetails = () => Array.from({ length: 18 }, () => ({ text: privateMarker.padEnd(500, "x") }));
const opening = (adventure, state = initialState(adventure), text = "look") => ({
  text, briefing: { ...briefing(adventure, state), playerName: "Tester" },
});

function runDraft(source, ...moves) {
  const directory = mkdtempSync(join(tmpdir(), "adventure-preflight-"));
  const file = join(directory, "adventure.json");
  try {
    writeFileSync(file, typeof source === "string" ? source : JSON.stringify(source));
    const args = moves.filter(m => typeof m === "string");
    const turns = moves.filter(m => typeof m === "object");
    if (turns.length) {
      writeFileSync(join(directory,"case.json"),JSON.stringify({version:1,turns}));
      args.push("--case", join(directory,"case.json"));
    }
    const result = spawnSync(process.execPath, ["scripts/classic/try-adventure.mjs", file, ...args], { encoding: "utf8" });
    if (result.error) throw result.error;
    return result;
  } finally {
    if (moves.some(m => typeof m === "object")) unlinkSync(join(directory,"case.json"));
    unlinkSync(file);
    rmdirSync(directory);
  }
}

const traceLines = (stdout) => stdout.split(/\r?\n/).filter((line) => line.startsWith('{"')).map((line) => JSON.parse(line));

test("local preflight diagnoses initial and mid-walk live opening overflow without requiring it for offline play", () => {
  const atStart = structuredClone(starter);
  atStart.locations[0].details = sizedDetails();
  assert.equal(runDraft(atStart).status, 0);
  const initial = runDraft(atStart, "--check-live");
  assert.equal(initial.status, 1);
  assert.equal(initial.stdout, "");
  const overflow = initial.stderr.match(/Live opening estimate in "Dunes" at the opening needs (\d+) characters.*limit 9000/);
  assert.ok(overflow && Number(overflow[1]) > promptCharacterLimit);
  assert.doesNotMatch(initial.stderr, new RegExp(privateMarker));

  const later = structuredClone(starter);
  later.locations[1].details = sizedDetails();
  const reached = runDraft(later, "--trace", "--check-live", {text:"slide bolt", replies:[
    {call:{name:"attempt_action",arguments:{verb:"open",targetId:"gate"}}},{text:"The bolt slides back."}]},
    {text:"south"},{text:"look"});
  assert.equal(reached.status, 1);
  assert.match(reached.stderr, /Live opening estimate in "Garden" before step 3 needs (\d+) characters.*limit 9000/);
  assert.match(reached.stderr, /Shorten the location description or reduce the details/);
  assert.doesNotMatch(reached.stderr, new RegExp(privateMarker));
  assert.deepEqual(traceLines(reached.stdout).flatMap(({ liveOpeningEstimate }) =>
    liveOpeningEstimate ? [liveOpeningEstimate.location] : []), ["Dunes", "Dunes"]);
});

test("trace uses the actual next command and current history, then look at the last state", () => {
  const initial = initialState(starter);
  const result = runDraft(starter, "--check-live", "--trace", {text:"  wait for the wind  ", replies:[
    {call:{name:"attempt_action",arguments:{verb:"wait"}}},{text:"You wait a moment."}]});
  assert.equal(result.status, 0, result.stderr);
  const lines = traceLines(result.stdout);
  const checks = lines.flatMap(({ liveOpeningEstimate }) => liveOpeningEstimate ? [liveOpeningEstimate] : []);
  assert.equal(checks.length, 2);
  assert.equal(checks[0].characters, callableOpening(opening(starter, initial, "wait for the wind"), []).length);
  assert.notEqual(checks[0].characters, callableOpening(opening(starter, initial, "look"), []).length);
  const history = [{ input: "  wait for the wind  ", reply: "You wait a moment." }];
  assert.equal(checks[1].characters, callableOpening(opening(starter, initial), history).length);
  assert.deepEqual(checks.map((line) => line.historyEntries), [0, 1]);
  const { sizes } = lines.find(line => line.sizes);
  assert.equal(sizes.length, 2);
  assert.ok(sizes.every(size => size > checks[0].characters));
  assert.match(result.stdout, new RegExp(`Largest at step 1, request 2, ${sizes[1]} characters\\. Limit 60000`));
  assert.match(result.stdout, /Live opening estimates passed for 2 states/);
});

test("full-turn preflight pinpoints an oversized continuation even when play recovers", () => {
  const story = structuredClone(starter);
  story.locations[1].details = Array.from({ length: 100 }, () => ({ text: privateMarker.padEnd(500, "x") }));
  const unbolt = { text: "slide bolt", replies: [
    { call: { name: "attempt_action", arguments: { verb: "open", targetId: "gate" } } },
    { text: "The bolt slides back." },
  ] };
  const enter = { text: "enter the garden now", replies: [
    { call: { name: "attempt_action", arguments: { verb: "move", targetId: "south" } } },
  ] };
  const unexpected = runDraft(story, "--check-live", unbolt, enter);
  assert.equal(unexpected.status, 1);
  const match = unexpected.stderr.match(/Walkthrough step 2 failed\. Request 2 needs (\d+) characters \(limit 60000\) and was not dispatched/);
  assert.ok(match && Number(match[1]) > 60_000, unexpected.stderr);
  assert.match(unexpected.stderr, /Unexpected request_size/);
  assert.match(unexpected.stdout, /Largest at step 2, request 2, \d+ characters \(unsent\)/);
  assert.match(unexpected.stdout, /First oversized model request at step 2, request 2, \d+ characters \(unsent\)/);
  assert.doesNotMatch(unexpected.stderr + unexpected.stdout, new RegExp(privateMarker));

  const expected = runDraft(story, "--trace", unbolt, {
    ...enter,
    expect: { diagnostic: "request_size", state: { location: "garden" }, visible: [privateMarker] },
  }, { control: "undo", expect: { state: { location: "dunes" } } });
  assert.equal(expected.status, 0, expected.stderr);
  const lines = traceLines(expected.stdout);
  assert.equal(lines.find(line => line.step === 2).sizes[1], Number(match[1]));
  assert.equal(lines.filter(line => line.modelRequests)[1].modelRequests.length, 1);
  assert.match(expected.stdout, /First oversized model request at step 2, request 2/);
});

test("both serialized continuation formats are dispatched below and at the cap", async () => {
  const cap = 60_000;
  const input = opening(starter, initialState(starter), "wait for the wind");
  for (const provider of ["openai", "gemini"]) {
    async function measure(padding, blocked = false) {
      const report = {};
      const gm = recordedMaster([
        { call: { name: "attempt_action", arguments: { verb: "wait" } } },
        { text: "You wait a moment." },
      ], { provider, report });
      const reply = gm.converse(input, () => ({
        briefing: input.briefing,
        remaining: { actions: 4, reads: 2 },
        result: { outcome: "succeeded", observations: ["x".repeat(padding)] },
      }));
      if (blocked) await assert.rejects(reply);
      else assert.equal(await reply, "You wait a moment.");
      assert.equal(report.requests.length, blocked ? 1 : 2);
      if (blocked) assert.equal(report.diagnostics[0].reason, "request_size");
      return report.sizes[1];
    }
    const overhead = await measure(0);
    for (const size of [cap - 1, cap, cap + 1])
      assert.equal(await measure(size - overhead, size > cap), size);
  }
});

test("the serialized limit includes escaping and keeps the newest history entries that fit", () => {
  const input = opening(starter);
  const scenery = input.briefing.scene.description;
  const available = promptCharacterLimit - callableOpening(input, []).length;
  const history = [
    { input: "old", reply: '"'.repeat(800) },
    { input: "new", reply: "A short reply." },
  ];
  input.briefing.scene.description = scenery + "x".repeat(available - 120);
  assert.deepEqual(JSON.parse(callableOpening(input, history)).recent, history.slice(-1));
  input.briefing.scene.description = scenery + "x".repeat(available - 1);
  assert.equal(callableOpening(input, history).length, promptCharacterLimit - 1);
  input.briefing.scene.description += "x";
  assert.equal(callableOpening(input, history).length, promptCharacterLimit);
  input.briefing.scene.description += "x";
  assert.throws(
    () => callableOpening(input, history),
    (error) => error instanceof PromptBudgetError && error.characters === promptCharacterLimit + 1,
  );
});

test("a large pack is abbreviated identically in preflight and the injected live transport", async () => {
  const story = structuredClone(starter);
  for (let i = 0; i < 24; i++)
    story.objects.push({
      id: "parcel-" + i, startingLocation: "dunes", name: "Parcel " + i, portable: true, examination: "Sealed.",
      aliases: Array.from({ length: 4 }, (_, n) => "parcel-" + n + "-" + "x".repeat(60)),
    });
  const state = initialState(story);
  for (let i = 0; i < 24; i++) state.positions["parcel-" + i] = { kind: "held" };
  const input = opening(story, state, "look around");
  const history = [{ input: "wait", reply: "Still here." }];
  const expected = callableOpening(input, history);
  const prompt = JSON.parse(expected);
  assert.equal(prompt.briefing.inventoryComplete, false);
  assert.doesNotMatch(expected, /parcel|Parcel/);
  assert.match(prompt.briefing.carrying, /inspect inventory/);
  assert.ok(prompt.briefing.objects.some(({ id }) => id === "gate"));
  assert.deepEqual(prompt.recent, history);

  const crowded = structuredClone(input);
  crowded.briefing.scene.description += "x".repeat(promptCharacterLimit - callableOpening(input, []).length - 1);
  assert.equal(callableOpening(crowded, history).length, promptCharacterLimit - 1);
  crowded.briefing.scene.description += "xx";
  assert.throws(
    () => callableOpening(crowded, history),
    (error) => error instanceof PromptBudgetError && error.characters === promptCharacterLimit + 1,
  );
  let requests = 0;
  const gm = callable({
    history,
    reserve: async () => {},
    direct: async (body) => {
      requests++;
      assert.equal(JSON.parse(body).contents[0].parts[0].text, expected);
      const content = { role: "model", parts: [{ text: "Still on the dunes." }] };
      return Response.json({ candidates: [{ finishReason: "STOP", content }] });
    },
  });
  await play(story, state, input.text, {
    ...gm,
    converse: (request, perform) => gm.converse({ ...request, briefing: input.briefing }, perform),
  });
  assert.equal(requests, 1);
});

test("JSON syntax and draft validation fail cleanly while a blocked walkthrough remains playable", () => {
  const syntax = runDraft('{\n  "purpose": "' + privateMarker + '",\n}', "--check-live");
  assert.equal(syntax.status, 1);
  assert.equal(syntax.stdout, "");
  assert.match(syntax.stderr, /Invalid JSON at line 3 column 1\./);
  const snippetError = runDraft(privateMarker);
  assert.equal(snippetError.status, 1);
  assert.match(snippetError.stderr, /Invalid JSON\./);
  for (const result of [syntax, snippetError])
    assert.doesNotMatch(result.stderr, new RegExp(privateMarker + "|\\n\\s+at "));

  const bad = structuredClone(starter);
  bad.objects.find(({ id }) => id === "gate").properties.open = "false";
  const draft = runDraft(bad, "--trace");
  assert.equal(draft.status, 1);
  assert.equal(draft.stdout, "");
  assert.match(draft.stderr, /Invalid adventure at objects\.gate\.properties\.open/);

  const broken = structuredClone(shed);
  broken.interactions = broken.interactions.filter(({ verb }) => verb !== "open");
  const walk = runDraft(broken, "--trace", {text:"take chest", replies:[
    {call:{name:"attempt_action",arguments:{verb:"take",targetId:"chest"}}},{text:"The chest is fixed."}]}, {text:"west"});
  assert.equal(walk.status, 0, walk.stderr);
  assert.match(walk.stdout, /"won": false/);
  assert.match(walk.stdout, /First blocked or unclear step 1/);
  assert.equal(traceLines(walk.stdout)[0].step, 1);

  const invalidMove = runDraft(starter, "--trace", {control:"undo"});
  assert.equal(invalidMove.status, 1);
  assert.match(invalidMove.stderr, /^Walkthrough step 1 failed\. No point available/);
});
