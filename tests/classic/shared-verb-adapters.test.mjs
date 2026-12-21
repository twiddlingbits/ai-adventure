import test from "node:test";
import assert from "node:assert/strict";
import { initialState, play, resolveProposal } from "../../engine/classic/index.ts";
import { action } from "./engine/operations.ts";
import { recordedMaster } from "../../scripts/classic/replay.mjs";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };

const call = (name, args) => ({ call: { name, arguments: args } });
const attempt = (verb, targetId, extra) => call("attempt_action", { verb, targetId, ...extra });
const dial = (targetId, value) => ({ verb: "adjust", targetId, parameters: { value } });
const output = request => request.input
  ? JSON.parse(request.input.at(-1).output)
  : request.contents.at(-1).parts[0].functionResponse.response;
const tools = request => request.tools[0].functionDeclarations ?? request.tools;

function dials(reverse = false) {
  const story = structuredClone(starter);
  story.player = {
    properties: { steps: { initial: 0, max: 10 }, turns: { initial: 0, max: 10 } },
    onTurnStepEnd: [{ effect: { type: "increment", property: "steps", amount: 1 } }],
    onTurnEnd: [{ effect: { type: "increment", property: "turns", amount: 1 } }],
  };
  for (const [id, max, units, flag] of [
    ["radio", 23, "Channels", "mute"],
    ["timer", 9, "Minutes", "repeat"],
    ["sprinkler", 40, "Litres", "mist"],
  ]) {
    story.objects.push({
      id, name: id, aliases: [], examination: "A dial.", startingLocation: id === "sprinkler" ? "garden" : "dunes",
      properties: { setting: { initial: 0, max } },
    });
    story.interactions.push({
      verb: "adjust", targetId: id, gmActionMeaning: "Turn the dial.",
      parameters: {
        value: { type: "integer", max, required: true, gmInputGuidance: units + ".", missing: "Private prompt." },
        [flag]: { type: "boolean", default: false },
      },
      effect: { type: "set", property: "setting", valueFrom: "parameters.value" },
      onSuccess: "The dial clicks.",
    });
  }
  if (reverse) story.interactions.reverse();
  return story;
}

function linkedDials() {
  const story = dials();
  const timer = story.interactions.find(action => action.targetId === "timer");
  timer.gmActionMeaning = "Set the timer to switch on a device using a cord.";
  timer.parameters.device = { type: "object", required: true, gmInputGuidance: "Device to switch on." };
  timer.parameters.cord = { type: "object", required: true, gmInputGuidance: "Cord used for the connection." };
  timer.blockers = [
    { if: { "parameters.device": { "!=": "radio" } }, text: "That device has no plug." },
    { if: { "parameters.cord": { "!=": "kite" } }, text: "That cord won't fit." },
  ];
  return story;
}

for (const provider of ["openai", "gemini"]) {
  test(provider + " sends current object IDs for two roles and corrects only the selected target", async () => {
    const story = linkedDials();
    const report = {};
    const set = (target, cord) => attempt("adjust", target, { parameters: { value: 8, device: "radio", cord } });
    const result = await play(story, initialState(story), "Use the kite cord to set the radio timer to eight.", recordedMaster([
      set("radio", "kite"), set("timer", { id: "kite" }), set("timer", "kite"), { text: "The dial clicks." },
    ], { provider, report }));
    const [first, second, third] = report.requests;
    const action = tools(first).find(t => t.name === "attempt_action").parameters;
    const option = tools(first).find(t => t.name === "game_control").parameters.properties.options.items;
    const fields = action.properties.parameters.properties;
    assert.deepEqual(option, action);
    for (const role of [fields.device, fields.cord]) {
      assert.equal(role.type.toLowerCase(), "string");
      assert.deepEqual(role.enum.toSorted(), ["gate", "kite", "radio", "timer"]);
    }
    assert.match(fields.device.description, /Device to switch on/);
    assert.match(fields.cord.description, /Cord used for the connection/);
    assert.equal(output(second).actionPerformed, false);
    assert.match(output(third).reason, /object ID string/);
    assert.deepEqual(report.diagnostics.map(d => d.reason), ["unknown_field", "invalid_parameter"]);
    assert.doesNotMatch(JSON.stringify(report.diagnostics), /sprinkler|radio|kite|device|cord/);
    assert.deepEqual(report.actions, ["adjust"]);
    assert.equal(result.state.properties["timer.setting"], 8);
    assert.equal(result.state.properties["player.steps"], 1);
  });

  test(provider + " never retries a guessed object role even after a correctable mistake in another option", async () => {
    const story = linkedDials();
    const guess = { verb: "adjust", targetId: "timer", parameters: { value: 8, device: "radio", cord: "sprinkler" } };
    for (const invalid of [
      call("attempt_action", guess),
      call("game_control", { kind: "clarify", options: [dial("radio", 99), guess] }),
    ]) {
      const report = {};
      await assert.rejects(play(story, initialState(story), "Set a timer.", recordedMaster([
        invalid, { text: "Which one?" },
      ], { provider, report })), { name: "InvalidProposal" });
      assert.equal(report.requests.length, 1);
      assert.equal(report.diagnostics[0].reason, "not_offered");
      assert.doesNotMatch(JSON.stringify(report.diagnostics), /sprinkler|radio|kite|device|cord/);
      assert.doesNotMatch(JSON.stringify(report.requests[0]), /sprinkler/);
      assert.deepEqual(report.actions, []);
    }
  });

  test(provider + " advertises one verb and corrects only the selected dial's inputs in either order", async () => {
    for (const reverse of [false, true]) {
      const story = dials(reverse);
      const report = {};
      const result = await play(story, initialState(story), "Set the timer for eight minutes.", recordedMaster([
        call("attempt_action", { ...dial("timer", 8), item: "kite" }),
        call("attempt_action", dial("timer", 18)),
        call("attempt_action", dial("timer", 8)),
        { text: "The dial clicks." },
      ], { provider, report }));
      const [first, second, third, last] = report.requests;
      const opening = JSON.parse(first.input?.[0].content ?? first.contents[0].parts[0].text).briefing;
      const entries = opening.storyActions.filter(a => a.verb === "adjust");
      assert.deepEqual(entries.map(a => a.targetId).sort(), ["radio", "timer"]);
      assert.ok(entries.every(a => !Object.hasOwn(a, "label")));
      assert.deepEqual(entries.find(a => a.targetId === "timer").parameterNames, ["value", "repeat"]);
      const schema = tools(first).find(t => t.name === "attempt_action").parameters.properties;
      assert.equal(schema.verb.enum.filter(v => v === "adjust").length, 1);
      const fields = schema.parameters.properties;
      assert.equal(fields.value.maximum, 23);
      assert.match(fields.value.description, /adjust \(targetId timer\): Minutes\. Required\. 0 to 9\./);
      assert.match(fields.value.description, /adjust \(targetId radio\): Channels\. Required\. 0 to 23\./);
      assert.match(fields.repeat.description, /targetId timer/);
      assert.doesNotMatch(JSON.stringify(report.requests), /sprinkler|Litres|Private prompt|adjust@/);

      for (const request of [second, third]) {
        assert.equal(output(request).error, "invalid_arguments");
        assert.equal(output(request).actionPerformed, false);
      }
      assert.match(output(second).reason, /parameters\.repeat/);
      assert.doesNotMatch(output(second).reason, /mute|timer|kite/);
      assert.deepEqual(report.diagnostics.map(d => d.reason), ["unexpected_argument", "invalid_parameter"]);
      assert.doesNotMatch(JSON.stringify(report.diagnostics), /timer|radio|kite/);
      assert.deepEqual(report.actions, ["adjust"]);
      assert.equal(output(last).outcome, "succeeded");
      assert.equal(result.state.properties["timer.setting"], 8);
      assert.equal(result.state.properties["radio.setting"], 0);
      assert.equal(result.state.properties["player.steps"], 1);
      assert.equal(result.state.properties["player.turns"], 1);
    }
  });

  test(provider + " uses only the visible dial's range when targetId is omitted", async () => {
    const story = dials();
    story.objects.find(o => o.id === "radio").startingLocation = "garden";
    const report = {};
    const result = await play(story, initialState(story), "Set the dial to eight.", recordedMaster([
      call("attempt_action", dial(undefined, 18)), // Valid only for hidden targets.
      call("attempt_action", dial(undefined, 8)),
      { text: "The dial clicks." },
    ], { provider, report }));
    assert.equal(output(report.requests[1]).error, "invalid_arguments");
    assert.equal(report.diagnostics[0].reason, "invalid_parameter");
    assert.doesNotMatch(JSON.stringify(report.requests), /radio|sprinkler|Channels|Litres/);
    assert.deepEqual(report.actions, ["adjust"]);
    assert.equal(result.state.properties["timer.setting"], 8);
    assert.equal(result.state.properties["player.steps"], 1);
  });

  test(provider + " checks every clarification option against its own target without advancing time", async () => {
    const story = dials();
    const report = {};
    const options = value => call("game_control", {
      kind: "clarify", options: [dial("radio", 8), dial("timer", value)],
    });
    const result = await play(story, initialState(story), "Set the dial to eight.", recordedMaster([
      options(18), options(8),
    ], { provider, report }));
    assert.equal(output(report.requests[1]).error, "invalid_arguments");
    assert.equal(report.diagnostics[0].reason, "invalid_parameter");
    assert.deepEqual(result.state.pending.map(o => o.target).sort(), ["radio", "timer"]);
    assert.equal(result.state.properties["player.steps"], 0);
    assert.equal(result.state.properties["player.turns"], 0);
  });

  test(provider + " refreshes the shared verb after travel and inspection", async () => {
    const story = dials();
    const report = {};
    const result = await play(story, initialState(story), "Open the gate, go south and adjust the sprinkler to 36 litres.", recordedMaster([
      attempt("open", "gate"), attempt("move", "south"), call("inspect", { subject: "scene", targetId: "sprinkler" }),
      call("attempt_action", dial("sprinkler", 36)), { text: "You enter the garden and turn the dial." },
    ], { provider, report }));
    for (const request of report.requests.slice(2, 4)) {
      const actions = output(request).briefing.storyActions.filter(a => a.verb === "adjust");
      assert.deepEqual(actions.map(a => a.targetId), ["sprinkler"]);
      assert.doesNotMatch(JSON.stringify(tools(request)), /radio|timer|Minutes|Channels/);
      assert.match(JSON.stringify(tools(request)), /Litres/);
    }
    assert.deepEqual(output(report.requests[3]).read.items.map(item => item.id), ["sprinkler"]);
    assert.deepEqual(report.actions, ["open", "move", "inspect", "adjust"]);
    assert.equal(result.state.properties["sprinkler.setting"], 36);
    assert.equal(result.state.properties["player.steps"], 3);
    assert.equal(result.state.properties["player.turns"], 1);
  });
}

test("omitted targets never borrow a private parameter range or use it to select a dial", () => {
  const a = dials();
  for (const id of ["radio", "timer"]) a.interactions.find(r => r.targetId === id).parameters.value.max = 9;
  const start = initialState(a);
  const adjust = value => action("adjust", undefined, { parameters: { value } });
  for (const value of [18, 41])
    assert.throws(() => resolveProposal(a, start, adjust(value)), { name: "InvalidProposal" });
  const clarify = resolveProposal(a, start, adjust(8));
  assert.equal(clarify.outcome, "clarify");
  assert.equal(clarify.state.properties["player.steps"], 0);
  a.objects.find(o => o.id === "radio").startingLocation = "garden";
  assert.throws(() => resolveProposal(a, start, adjust(18)), { name: "InvalidProposal" });
});

test("reordering arguments cannot change the meaning of numbered choices", () => {
  const a = dials();
  const turn = resolveProposal(a, initialState(a), { kind: "clarify", options: [
    action("adjust", "radio", { parameters: { value: 1, mute: false } }),
    action("adjust", "radio", { parameters: { mute: true, value: 2 } }),
  ] });
  assert.match(turn.reply, /mute false, value 1.*mute true, value 2/);
});
