import { catalogJSON } from "../../game-server/shared/adventure-folder.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { testAdventure as story } from "../../game-server/classic/tram.ts";
import { briefing, initialState, play } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";
import { take, pay, twice } from "./tram-turns.mjs";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { shortcutNarration } from "../../game-server/classic/ai/gemini.ts";
import { interpretationBriefing, narrationBriefing, serializePrompt } from "../../game-server/classic/ai/briefing.ts";

const cave = catalogJSON("classic/the-hollow-that-answers/adventure.json");

test("portable items without custom scenery keep their names without a guessed article", () => {
  const draft = structuredClone(story);
  const token = draft.objects.find(o => o.id === "token");
  delete token.descriptions;
  for (const name of ["Iron weight", "Old Tam’s keys", "Apples"]) {
    token.name = name;
    assert.ok(briefing(draft, initialState(draft)).scene.description.includes("In sight · " + name + "."));
  }
});

const inscription = "One fare. Two rings.";
const platform = story.locations.find((r) => r.id === "platform").gmNarrationGuidance;
const ring = story.interactions.find((a) => a.verb === "ring").gmNarrationGuidance;
const paid = [take, "east", pay];
const sit = action("move", "sit");
const light = action("light", "lamp");
const litLamp = [action("take", "lamp"), light, "east"];
const ledge = [action("take", "notebook"), ...litLamp];
async function setup(inputs, adventure = story) {
  let state = initialState(adventure);
  for (const step of inputs) {
    const turn = typeof step === "string"
      ? await play(adventure, state, step, {})
      : await play(adventure, state, step.verb, operations(step));
    state = turn.state;
  }
  return state;
}

test("remote attempts show only the verb, never the unavailable target or the offered item", async () => {
  const { storyActions } = interpretationBriefing(briefing(story, await setup([take])));
  const insert = storyActions.find(entry => entry.verb === "insert-fare");
  assert.equal(insert.targetId, undefined);
  assert.equal(insert.meaning, 'No target here. For an attempt call {"verb":"insert-fare"} only.');
  const local = interpretationBriefing(briefing(story, await setup([take, "east"])));
  assert.equal(local.storyActions.find(entry => entry.verb === "insert-fare").targetId, "box");
});

// Only a resolved shortcut needs a separate narration request. Offer a real
// choice first so all the usual visibility and selection checks run.
async function ask(adventure, state, text, option) {
  const other = action(option.verb === "look" ? "wait" : "look");
  const control = { kind: "clarify", options: [option, other] };
  const turn = await play(adventure, state, text, operations(control));
  assert.deepEqual(turn.state.pending, control.options);
  return turn;
}

async function choose(state, option, gm) {
  const question = await ask(story, state, "Which action?", option);
  return play(story, question.state, "1", gm);
}

function modelReply(part) {
  return Response.json({
    candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }],
  });
}

function recordNarration(adventure = story) {
  const calls = [];
  const run = async (state, text, action, options = {}) => {
    calls.length = 0;
    const question = await ask(adventure, state, text, action);
    const gm = shortcutNarration({
      reserve: async () => {},
      history: [{ input: text, reply: question.reply }],
      presentation: "guided",
      direct: async (body) => {
        const { contents, systemInstruction } = JSON.parse(body);
        const wire = contents[0].parts[0].text;
        const prompt = JSON.parse(wire);
        calls.push({ wire, prompt, system: systemInstruction.parts[0].text });
        const line = [...prompt.observations, prompt.discovery?.observation, prompt.literal]
          .filter(Boolean)
          .join(" ");
        return modelReply({ text: JSON.stringify({ outcome: prompt.outcome, line }) });
      },
      ...options,
    });
    const turn = await play(adventure, question.state, "1", gm);
    assert.equal(calls.length, 1);
    return turn;
  };
  return { calls, run };
}

const toolAction = (verb, targetId, args = {}) => ({
  functionCall: { name: "attempt_action", args: { verb, targetId, ...args } },
});
const toolControl = (args) => ({ functionCall: { name: "game_control", args } });
const evidence = (request) => request.contents.at(-1).parts[0].functionResponse.response;
const tools = (request) => request.tools[0].functionDeclarations;
function recordCalls(...parts) {
  return recordExchange([], ...parts);
}
function recordExchange(history, ...parts) {
  const requests = [];
  const gm = callable({
    reserve: async () => {},
    history,
    direct: async (body) => {
      requests.push(JSON.parse(body));
      return modelReply(parts.shift() ?? { text: "" });
    },
  });
  return { requests, gm };
}

const sound = { kind: "action", verb: "ring", target: "bell" };
const examine = (target) => ({ kind: "action", verb: "examine", target });

test("an authored empty-fuel blocker keeps the lighting verb visible", async () => {
  const draft = structuredClone(cave);
  const lamp = draft.objects.find(o => o.id === "lamp");
  const interaction = draft.interactions.find(a => a.verb === "light");
  const dry = interaction.blockers.find(rule => rule.if["lamp.fuel"] === 0);
  lamp.properties.fuel.initial = 0;
  const start = initialState(draft);
  const entry = interpretationBriefing(briefing(draft, start)).storyActions.find(a => a.verb === "light");
  assert.equal(entry.targetId, lamp.id);
  assert.equal(entry.preconditionsMet, false);
  const { requests, gm } = recordCalls(toolAction(entry.verb, entry.targetId), { text: "The lamp is dry." });
  const turn = await play(draft, start, "Light the lamp", gm);
  const schema = tools(requests[0]).find(tool => tool.name === "attempt_action").parameters.properties;
  assert.ok(schema.verb.enum.includes(entry.verb));
  assert.equal(evidence(requests[1]).stop, "blocked");
  assert.deepEqual(evidence(requests[1]).observations, [dry.text]);
  assert.equal(turn.state.properties["lamp.on"], false);
});

test("tool vocabulary exposes current targets and leaves future clues private", async () => {
  const { gm, requests } = recordCalls(toolAction("move", "east"));
  await play(story, initialState(story), "go east", gm);
  assert.equal(requests.length, 2);
  const targets = (request) =>
    tools(request).find((tool) => tool.name === "attempt_action").parameters.properties.targetId.enum;
  assert.ok(targets(requests[0]).includes("east"));
  assert.ok(!targets(requests[0]).includes("box"));
  assert.ok(targets(requests[1]).includes("box"));
  assert.match(evidence(requests[1]).briefing.currentLocationFacts, /Location: Platform/);
  for (const request of requests) {
    assert.equal(request.generationConfig.thinkingConfig.thinkingLevel, "LOW");
    assert.doesNotMatch(JSON.stringify(request.contents), /One fare\. Two rings\.|"blockers"|"effect"|"limit"/);
  }
});

test("the bench adds and removes route targets without introducing action verbs", async () => {
  const { gm, requests } = recordCalls(toolAction("move", "sit"), toolAction("move", "stand"));
  const turn = await play(story, initialState(story), "Sit on the bench then get up", gm);
  assert.equal(turn.state.location, "waiting-room");
  assert.equal(requests.length, 3);
  for (const [index, request] of requests.entries()) {
    const schema = tools(request).find(tool => tool.name === "attempt_action").parameters.properties;
    assert.ok(schema.verb.enum.includes("move"));
    assert.ok(!schema.verb.enum.includes("sit") && !schema.verb.enum.includes("stand"));
    assert.ok(schema.targetId.enum.includes("east"));
    assert.equal(schema.targetId.enum.includes("sit"), index !== 1);
    assert.equal(schema.targetId.enum.includes("stand"), index === 1);
  }
  assert.match(evidence(requests[1]).briefing.currentLocationFacts, /sitting on the wooden bench/i);
});

test("a method and an inspection can be one tool action requiring a working light", async () => {
  let state = initialState(cave);
  for (const lit of [false, true]) {
    if (lit) state = await setup([light], cave);
    for (const study of ["example", "examine"]) {
      const text = "raise the page by the lamp and " + study + " the pinpricks";
      const { gm, requests } = recordCalls(toolAction("backlight", "notebook"));
      const turn = await play(cave, state, text, gm);
      const opening = requests[0].contents[0].parts[0].text;
      assert.match(requests[0].systemInstruction.parts[0].text, /method and its purpose/);
      assert.equal(JSON.parse(opening).text, text);
      assert.doesNotMatch(opening, /two short marks/);
      assert.equal(requests.length, 2);
      assert.deepEqual(turn.state.clues, lit ? ["action:backlight"] : []);
      if (lit) assert.match(turn.reply, /two short marks/);
      else assert.doesNotMatch(JSON.stringify(evidence(requests[1])), /two short marks/);
    }
  }
});

test("the narrator sees a threshold at its step, final fuel and only the actual stopping point", async () => {
  const adventure = structuredClone(cave);
  const supply = adventure.objects.find((o) => o.id === "lamp");
  supply.properties.fuel.initial = 7;
  const warning = supply.onPropertyChange.find((w) => w.if["lamp.fuel"].becomes === 4);
  const state = await setup(litLamp, adventure);
  const text = "take the flask and head east";
  const pickup = toolAction("take", "flask");
  const travel = toolAction("move", "east");
  delete warning.interrupt;
  const moved = recordCalls(pickup, travel, { text: "Through to the roost." });
  await play(adventure, state, text, moved.gm);
  assert.equal(moved.requests.length, 3);
  assert.deepEqual(evidence(moved.requests[1]).notices, [warning.text]);
  const arrived = evidence(moved.requests[2]);
  assert.match(arrived.briefing.carrying, /3\/20/);
  assert.deepEqual(arrived.warningsShownAfterReply, [adventure.encounter.arrival]);
  warning.interrupt = true;
  const paused = recordCalls(pickup, { text: "The flask is yours." });
  await play(adventure, state, text, paused.gm);
  assert.equal(paused.requests.length, 2);
  assert.equal(paused.requests[1].tools, undefined);
  const stopped = evidence(paused.requests[1]);
  assert.equal(stopped.stop, "interrupted");
  assert.equal(stopped.notices, undefined);
  assert.match(stopped.briefing.carrying, /4\/20/);
  assert.deepEqual(stopped.warningsShownAfterReply, [warning.text]);
  assert.doesNotMatch(JSON.stringify(stopped), /rustle overhead|haven't tried/i);
});

test("cave scenery, sound and visibility reach the Game Master as distinct facts", async () => {
  const { run, calls } = recordNarration(cave);
  const start = initialState(cave);
  await run(start, "look", { kind: "action", verb: "look" });
  const first = calls[0].prompt.observations;
  assert.ok(first.some((fact) => /built-in flint striker/.test(fact)));
  assert.equal(first.join(" "), briefing(cave, start).scene.description);
  const shaft = await run(start, "peer into the shaft", examine("shaft-mouth"));
  assert.match(shaft.reply, /bars/i);
  assert.equal(shaft.state.location, start.location);
  const roof = recordCalls({ text: "You study the roof." });
  const question = await play(cave, start, "inspect the roof", roof.gm);
  const opening = JSON.parse(roof.requests[0].contents[0].parts[0].text);
  assert.match(opening.briefing.currentLocationFacts, /roof/);
  assert.equal(question.event, undefined);
  assert.deepEqual(question.state, start);
  const state = await setup(ledge, cave);
  await run(state, "look", { kind: "action", verb: "look" });
  assert.deepEqual(
    calls[0].prompt.observations.filter((f) => f.includes("louder")),
    ["A drip lands far below and comes back a little louder."],
  );
  for (const words of ["I shout “Is anybody there!”", "I shout I'm here"]) {
    const heard = await run(state, words, { kind: "action", verb: "call", target: "drip" });
    assert.match(heard.reply, /two short notes/);
    assert.equal(calls[0].prompt.literal, undefined);
    assert.match(calls[0].prompt.discovery.guidance, /mysterious/);
    assert.doesNotMatch(calls[0].prompt.briefing.knownClues.join(" "), /mysterious/);
  }
  const quoted = await play(cave, state, "I say ‘shout’", recordCalls({ text: "Your voice echoes." }).gm);
  assert.deepEqual(quoted.state, state);
  const dark = await play(cave, state, "extinguish lamp", operations(action("extinguish", "lamp")));
  await run(dark.state, "hold the notebook to the lamp", {
    kind: "action",
    verb: "backlight",
    target: "notebook",
  });
  assert.deepEqual(calls[0].prompt.observations, ["The lamp is out."]);
  assert.doesNotMatch(calls[0].wire, /pinpricks|two short/);
});

test("rhythm tools accept ordered beats without supplying the solution", async () => {
  const state = await setup([...litLamp, "east", action("wait"), "east"], cave);
  const { gm, requests } = recordCalls(toolAction("perform", "slab", { parameters: { beats: ["short", "short", "long"] } }));
  const turn = await play(cave, state, "Knock twice briefly, then hold a note", gm);
  const schema = tools(requests[0]).find((tool) => tool.name === "attempt_action").parameters;
  const alternatives = tools(requests[0]).find((tool) => tool.name === "game_control").parameters;
  const choiceFields = alternatives.properties.options.items.properties;
  assert.ok(choiceFields.verb.enum.includes("pull"));
  assert.ok(choiceFields.targetId.enum.includes("slab"));
  assert.equal(choiceFields.target, undefined);
  assert.ok(schema.properties.verb.enum.includes("perform"));
  assert.deepEqual(schema.properties.parameters.properties.beats.items.enum, ["short", "long"]);
  assert.doesNotMatch(JSON.stringify(requests[0]), /two short|short.{1,8}short|sequence.{1,10}beats/i);
  assert.equal(turn.state.properties["slab.open"], true);
  assert.match(evidence(requests[1]).observations.join(" "), /iron claws fold/i);

  const vague = await play(cave, state, "play a rhythm", recordCalls(toolAction("perform", "slab")).gm);
  assert.equal(vague.event.outcome, "clarify");
  assert.equal(vague.state.properties["slab.open"], false);
  const options = [{ verb: "pull", targetId: "lever" }, { verb: "perform", targetId: "slab" }];
  const choice = await play(cave, state, "Pull the lever or play a rhythm", recordCalls(
    toolControl({ kind: "clarify", options }),
  ).gm);
  assert.deepEqual(choice.state.pending[1], { kind: "action", verb: "perform", target: "slab" });
  const { pendingChoices } = interpretationBriefing(briefing(cave, choice.state));
  assert.deepEqual(pendingChoices.map(option => option.targetId), ["lever", "slab"]);
  assert.ok(pendingChoices.every(option => !Object.hasOwn(option, "target")));
  assert.equal(choice.state.properties["lever.pulled"], false);
  assert.equal(choice.state.properties["slab.open"], false);
});

test("tool responses preserve a partial success with no future requirements", async () => {
  const ready = await setup([take, "east"]);
  const { gm, requests } = recordCalls(toolAction("insert-fare", "box"), toolAction("board", "tram"));
  const turn = await play(story, ready, "pay and board", gm);
  const action = tools(requests[0]).find((tool) => tool.name === "attempt_action").parameters;
  assert.ok(action.properties.verb.enum.includes("insert-fare"));
  assert.equal(action.properties.parameters.properties.count.type, "INTEGER");
  assert.deepEqual(requests.slice(1).map((request) => evidence(request).outcome), ["succeeded", "blocked"]);
  assert.equal(evidence(requests[2]).briefing.carrying, "nothing");
  assert.equal(requests[2].tools, undefined);
  assert.equal(turn.state.positions.token.kind, "offstage");
  assert.equal(turn.state.won, false);
  for (const wire of requests.map((request) => JSON.stringify(request))) {
    assert.ok(!wire.includes(inscription));
    assert.ok(!wire.includes("hintOffer"));
  }
});

test("both discoveries survive a malformed reply or an unavailable narrator", async () => {
  const state = await setup(ledge, cave);
  const clues = ["backlight", "call"].map(
    (id) => cave.interactions.find((i) => i.verb === id).effect.text,
  );
  for (const timeout of [true, false]) {
    let fallback = 0;
    const result = await play(cave, state, "backlight the notebook and call out", {
      onFallback: () => fallback++,
      async converse(_input, perform) {
        perform(action("backlight", "notebook"));
        perform(action("call", "drip"));
        if (timeout) throw Error("timeout");
        return "";
      },
    });
    assert.equal(fallback, 1);
    assert.ok(result.reply.includes(clues[0]));
    assert.ok(result.reply.indexOf(clues[1]) > result.reply.indexOf(clues[0]));
    assert.equal(result.state.clues.length, 2);
  }
});

test("everyday actions send facts and keep local response templates out of the live briefing", async () => {
  const { run, calls } = recordNarration();
  for (const [path, verb, target] of [
    [[], "take", "token"],
    [[take], "drop", "token"],
    [[], "move", "sit"],
    [[sit], "move", "stand"],
    [[], "wait"],
  ]) {
    const action = {
      kind: "action",
      verb,
      ...(target && { target }),
      ...(verb === "drop" && { method: "drop", destination: "here" }),
    };
    await run(await setup(path), verb, action, { presentation: "world" });
    assert.equal(calls[0].prompt.outcome, "succeeded");
    assert.ok(calls[0].prompt.observations.length);
    assert.doesNotMatch(
      calls[0].wire,
      /You (take the brass|drop the brass|sit down|stand up|wait a moment)/i,
    );
    assert.equal(calls[0].prompt.consequence, undefined);
  }
});

test("unresolved requests get the scene and recent exchanges without a scripted reply", async () => {
  const state = initialState(story);
  const history = [0, 1, 2, 3].map((n) => ({ input: "try " + n, reply: "reply " + n }));
  for (const text of ["Fly away", "Is anyone here?", "I shout hello"]) {
    const line = "Only the station clock answers.";
    const { gm, requests } = recordExchange(history, { text: line });
    const turn = await play(story, state, text, gm);
    assert.equal(requests.length, 1);
    const wire = requests[0].contents[0].parts[0].text;
    const prompt = JSON.parse(wire);
    assert.deepEqual(prompt.recent, history.slice(-3));
    assert.equal(prompt.text, text);
    assert.equal(prompt.consequence, undefined);
    assert.match(prompt.briefing.currentLocationFacts, /Waiting room/);
    assert.match(requests[0].systemInstruction.parts[0].text, /vary your phrasing/i);
    assert.doesNotMatch(wire, /imaginative suggestion|Nothing happens|look around or examine|There is no reply/i);
    assert.deepEqual(turn.state, state);
    assert.equal(turn.event, undefined);
    assert.equal(turn.reply, line);
  }
});

test("an obstacle and a victory describe what is true without coaching or choosing a gait", async () => {
  const { run, calls } = recordNarration();
  const board = { kind: "action", verb: "board", target: "tram" };
  await run(await setup(["east"]), "Board", board);
  assert.deepEqual(calls[0].prompt.observations, ["The tram is still across the ravine."]);
  const won = await run(await setup([...paid, twice]), "Leap aboard!", board);
  assert.equal(won.state.won, true);
  assert.equal(calls[0].prompt.recent.at(-1).input, "Leap aboard!");
  assert.equal(calls[0].prompt.text, "1");
  assert.doesNotMatch(calls[0].wire, /step aboard/i);
});

test("world direction persists while place and interaction guidance follow the actual scene", async () => {
  const { run, calls } = recordNarration();
  assert.ok(platform && ring);
  const state = await setup(paid);
  for (const presentation of [undefined, "guided", "world"]) {
    const turn = await run(state, "ring", sound, { presentation });
    const [after] = calls;
    for (const { wire, prompt } of calls) {
      assert.equal(prompt.briefing.voice, story.gmVoice);
      assert.doesNotMatch(wire, /One fare\. Two rings\.|"blockers"|"effect"|"counter"|"limit"/);
    }
    assert.equal(after.wire.includes(platform), presentation !== "world");
    assert.equal(after.wire.includes(ring), presentation !== "world");
    assert.equal(after.prompt.briefing.storyActions, undefined);
    assert.equal(after.prompt.consequence, undefined);
    assert.match(turn.reply, /bell rings.*hasn't moved/i);
    assert.equal(turn.state.properties["bell.ringCount"], 1);
  }
  await run(state, "look", { kind: "action", verb: "look" });
  assert.ok(calls[0].wire.includes(platform));
  assert.ok(!calls[0].wire.includes(ring));
  await run(state, "walk west", { kind: "action", verb: "move", target: "west" });
  assert.equal(calls[0].prompt.briefing.voice, story.gmVoice);
  assert.ok(!calls[0].wire.includes(platform) && !calls[0].wire.includes(ring));
});

test("hidden clue, one-time visible cue and exact discovery survive full narration and fallback", async () => {
  const { run, calls } = recordNarration();
  const first = await setup([...paid, sound]);
  const cue = story.objects.find((o) => o.id === "bell").cue.text;
  const noticed = await run(first, "inspect the bell", examine("bell"));
  assert.ok(noticed.reply.includes(cue));
  assert.ok(!calls.some((c) => c.wire.includes(inscription)));
  assert.deepEqual(noticed.state.cues, ["bell"]);
  const back = await play(story, noticed.state, "west", {});
  const returned = await play(story, back.state, "east", {});
  const again = await run(returned.state, "inspect the bell", examine("bell"));
  assert.ok(!again.reply.includes(cue));
  const read = await run(again.state, "read the box", examine("box"));
  assert.equal(calls[0].prompt.literal, inscription);
  assert.equal(read.reply.split(inscription).length, 2);
  let failed = 0;
  const broken = {
    presentation: "guided",
    onFallback: () => failed++,
    narrate: async () => {
      throw Error("timeout");
    },
  };
  const recovered = await choose(first, examine("bell"), broken);
  assert.ok(recovered.reply.includes(cue));
  assert.deepEqual(recovered.state, noticed.state);
  for (const response of [
    { outcome: "observed", line: "Some faded lettering." },
    { outcome: "blocked", line: inscription },
    { outcome: "observed", line: "x".repeat(901) + inscription },
  ]) {
    const turn = await choose(again.state, examine("box"), { ...broken, narrate: async () => response });
    assert.ok(turn.reply.includes(inscription));
    assert.deepEqual(turn.state, read.state);
  }
  assert.equal(failed, 4);
});

test("three long exchanges cannot crowd out the next command, position or required literal", async () => {
  const { run, calls } = recordNarration();
  const history = Array.from({ length: 3 }, () => ({ input: '"'.repeat(500), reply: "\\".repeat(900) }));
  const text = "where am I " + "\\".repeat(488) + "?";
  assert.equal(text.length, 500);
  const seated = await setup([sit]);
  const question = recordExchange(history, { text: "You are still sitting." });
  const turn = await play(story, seated, text, question.gm);
  const wire = question.requests[0].contents[0].parts[0].text;
  const prompt = JSON.parse(wire);
  assert.equal(prompt.text, text);
  assert.ok(prompt.recent.length < 3 && wire.length <= 9000);
  assert.match(prompt.briefing.currentLocationFacts, /sitting|seated/i);
  assert.equal(history.length, 3);
  await run(turn.state, "look", { kind: "action", verb: "look" }, { history });
  await run(await setup(paid), "read the box", examine("box"), { history });
  assert.equal(calls[0].prompt.literal, inscription);
  assert.throws(() => serializePrompt({ text: "x".repeat(9001) }, []), /budget/);
});

// Content preflight for the bundled test adventure. Exercise both projections
// before live play, including an escaped command and a full set of discoveries.
test("each location fits even after every discovery and a long command", async () => {
  const text = "\u0001".repeat(500);
  const routes = [
    [],
    [sit],
    [take, "east"],
    paid,
    [...paid, sound],
    [...paid, twice],
  ];
  for (const route of routes) {
    const state = await setup(route);
    state.clues = story.objects.filter((o) => o.discovery).map((o) => o.id);
    const input = briefing(story, state);
    input.pending = input.actions.map((a) => ({ kind: "action", verb: a.verb, target: a.targetId }));
    serializePrompt({ text, briefing: interpretationBriefing(input) }, []);
    const options = [action("look"), action("examine", "token"), pay];
    if (state.location === "platform") options.push(examine("box"), sound);
    for (const option of options) {
      if (option.target && !input.objects.some((o) => o.id === option.target)) continue;
      let seen;
      await choose(state, option, {
        presentation: "guided",
        async narrate(input) {
          seen = input;
          return null;
        },
      });
      assert.ok(seen);
      for (const style of ["baseline", "guided", "world"]) {
        serializePrompt(narrationBriefing({ ...seen, text }, style), []);
      }
    }
  }
});

test("full reply stands alone and an invalid narrative cannot repeat a transfer", async () => {
  const ready = await setup([take, "east"]);
  for (const presentation of ["guided", "world"]) {
    const line = "Your coin vanishes into the slot. The mechanism clicks free.";
    const turn = await choose(ready, pay, {
      presentation,
      narrate: async () => ({ outcome: "succeeded", line }),
    });
    assert.equal(turn.reply, line);
    let attempts = 0;
    const fallback = await choose(ready, pay, {
      presentation,
      narrate: async () => {
        attempts++;
        return { outcome: "blocked", line };
      },
    });
    assert.equal(attempts, 1);
    assert.deepEqual(fallback.state, turn.state);
    assert.match(fallback.reply, /drops out of reach/);
  }
});

test("a request for help cannot put later tiers in Gemini's prompt or authorize a solution", async () => {
  const offered = { nudge: "Study the box.", clue: "Read the lettering.", solution: story.objectives[0].gmSolution[3] };
  const ready = await setup(paid);
  const quoted = await play(story, ready, "Tell me “give me a hint”", recordCalls({ text: "The wind answers." }).gm);
  assert.deepEqual(quoted.state.advice, []);
  const { run, calls } = recordNarration();
  await run(ready, "look", { kind: "action", verb: "look" });

  const hint = toolControl({ kind: "hint" });
  const { gm, requests } = recordCalls(hint, hint, hint, toolControl({ kind: "hint", confirm: true }));
  gm.writeHint = async ({ level }) => ({ kind: level, text: offered[level] });
  let state = ready;
  for (const expected of [offered.nudge, offered.clue, undefined]) {
    const result = await play(story, state, "Tell me how to solve this puzzle", gm);
    if (expected) assert.ok(result.reply.includes(expected));
    assert.ok(!result.reply.includes(offered.solution));
    assert.deepEqual(result.state.clues, []);
    assert.deepEqual(result.state.properties, ready.properties);
    state = result.state;
  }
  await assert.rejects(play(story, state, "Go on then", gm), /invalid interpretation/);
  assert.equal(requests.length, 4);
  for (const request of requests) {
    const control = tools(request).find((tool) => tool.name === "game_control");
    assert.ok(control.parameters.properties.kind.enum.includes("hint"));
  }
  for (const wire of [...calls.map(({ wire }) => wire), ...requests.map((request) => JSON.stringify(request))]) {
    for (const tier of [offered.nudge, offered.clue, offered.solution]) assert.ok(!wire.includes(tier));
  }
});

test("optional goals expose only public progress and fit the opening budget together", async () => {
  const { default: bees } = await import("../../examples/classic/telling-the-bees/adventure.json", { with: { type: "json" } });
  const draft = structuredClone(bees);
  draft.objectives[0].text = "a".repeat(500);
  for (let i = 0; i < 8; i++) draft.objectives.push({
    id: "private-" + i, optional: true, text: ("secret-" + i).padEnd(200, "!"),
    revealIf: { at: "yard" }, completedIf: { at: "kitchen" },
  });
  const start = initialState(draft);
  const opening = briefing(draft, start);
  assert.doesNotMatch(JSON.stringify(interpretationBriefing(opening)), /private-|secret-|optionalObjectives/);
  const { state } = await play(draft, start, "south", {});
  const publicView = interpretationBriefing(briefing(draft, state));
  assert.equal(publicView.optionalObjectives.length, 8);
  assert.deepEqual(publicView.optionalObjectives[0], { text: draft.objectives[1].text, completed: false });
  assert.doesNotMatch(JSON.stringify(publicView), /private-|revealIf|completedIf/);
  serializePrompt({ text: "x".repeat(500), briefing: publicView }, []);
});
