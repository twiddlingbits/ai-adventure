import assert from "node:assert/strict";
import test from "node:test";
import { testAdventure as story } from "../backend/test-adventure.ts";
import cave from "../adventures/catalog/the-hollow-that-answers/adventure.json" with { type: "json" };
import { briefing, initialState, play, scriptedGM } from "../engine/index.ts";
import { gemini } from "../backend/ai/gemini.ts";
import { interpretationBriefing, narrationBriefing, serializePrompt } from "../backend/ai/briefing.ts";

const inscription = "One fare. Two rings.";
const platform = story.rooms.find((r) => r.id === "platform").guidance;
const ring = story.interactions.find((a) => a.id === "ring").guidance;
const paid = ["take token", "east", "pay"];
async function setup(inputs) {
  let state = initialState(story);
  for (const text of inputs) state = (await play(story, state, text, scriptedGM)).state;
  return state;
}

function recording(t, adventure = story) {
  const calls = [];
  let proposal;
  t.mock.method(globalThis, "fetch", async (_url, request) => {
    const { contents, generationConfig, systemInstruction } = JSON.parse(request.body);
    const wire = contents[0].parts[0].text;
    const prompt = JSON.parse(wire);
    calls.push({ wire, prompt, generationConfig, system: systemInstruction.parts[0].text });
    const answer = generationConfig.responseJsonSchema
      ? proposal
      : {
          outcome: prompt.outcome,
          line: [...prompt.observations, prompt.discovery?.observation, prompt.literal]
            .filter(Boolean)
            .join(" "),
        };
    return Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(answer) }] } }],
    });
  });
  const run = async (state, text, action, options = {}) => {
    calls.length = 0;
    proposal = action;
    const gm = gemini({
      gateway: "https://example.invalid",
      token: "fake",
      reserve: async () => {},
      history: [],
      presentation: "guided",
      ...options,
    });
    const turn = await play(adventure, state, text, gm);
    assert.equal(calls.length, 2);
    return turn;
  };
  return { calls, run };
}
const sound = { kind: "action", verb: "ring", target: "bell" };
const examine = (target) => ({ kind: "action", verb: "examine", target });

test("a method and an inspection can be one proposal requiring a working light", async (t) => {
  const { run, calls } = recording(t, cave);
  let state = initialState(cave);
  for (const lit of [false, true]) {
    if (lit) state = (await play(cave, state, "light lamp", scriptedGM)).state;
    for (const study of ["example", "examine"]) {
      const method = "raise the page by the lamp";
      const detail = study + " the pinpricks";
      let fallback = false;
      const turn = await run(
        state,
        method + " and " + detail,
        { kind: "action", verb: "backlight", target: "notebook" },
        {
          onFallback: () => {
            fallback = true;
          },
        },
      );
      assert.match(calls[0].system, /method and its purpose/);
      assert.equal(calls[0].prompt.text, method + " and " + detail);
      assert.doesNotMatch(calls[0].wire, /two short marks/);
      assert.deepEqual(turn.state.clues, lit ? ["action:backlight"] : []);
      assert.equal(calls[1].prompt.steps, undefined);
      assert.equal(fallback, false);
      if (lit) assert.match(turn.reply, /two short marks/);
      else assert.doesNotMatch(calls[1].wire, /two short marks/);
    }
  }
});

test("the narrator sees a threshold at its step, final fuel and only the actual stopping point", async (t) => {
  const adventure = structuredClone(cave);
  const supply = adventure.objects.find((o) => o.id === "lamp").supply;
  supply.start = 6;
  const warning = supply.warnings.find((w) => w.at === 4);
  const { run, calls } = recording(t, adventure);
  let state = initialState(adventure);
  for (const input of ["take lamp", "light lamp", "east"])
    state = (await play(adventure, state, input, scriptedGM)).state;
  const order = {
    kind: "sequence",
    steps: [
      { text: "take the flask", action: { kind: "action", verb: "take", target: "flask" } },
      { text: "head east", action: { kind: "action", verb: "move", target: "east" } },
    ],
  };
  const text = "take the flask and head east";
  delete warning.interrupt;
  await run(state, text, order);
  const moved = calls[1].prompt;
  assert.deepEqual(moved.steps[0].notices, [warning.text]);
  assert.equal(moved.steps.length, 2);
  assert.equal(moved.unattempted, undefined);
  assert.match(moved.briefing.carrying, /3\/16/);
  assert.deepEqual(moved.warningsShownAfterReply, [adventure.encounter.arrival]);
  warning.interrupt = true;
  await run(state, text, order);
  const paused = calls[1].prompt;
  assert.equal(paused.steps.length, 1);
  assert.equal(paused.steps[0].notices, undefined);
  assert.deepEqual(paused.unattempted, ["head east"]);
  assert.match(paused.briefing.carrying, /4\/16/);
  assert.deepEqual(paused.warningsShownAfterReply, [warning.text]);
  assert.doesNotMatch(calls[1].wire, /rustle overhead|haven't tried/i);
});

test("cave scenery, sound and visibility reach the Game Master as distinct facts", async (t) => {
  const { run, calls } = recording(t, cave);
  const start = initialState(cave);
  await run(start, "look", { kind: "action", verb: "look" });
  const first = calls[1].prompt.observations;
  assert.ok(first.some((fact) => /built-in flint striker/.test(fact)));
  assert.equal(first.join(" "), briefing(cave, start).scene.description);
  const shaft = await run(start, "peer into the shaft", examine("shaft-mouth"));
  assert.match(shaft.reply, /bars/i);
  assert.equal(shaft.state.room, start.room);
  await run(start, "inspect the roof", { kind: "question", topic: "general" });
  assert.match(calls[1].prompt.briefing.here, /roof/);
  assert.equal(calls[1].prompt.outcome, "no_action");
  let state = start;
  for (const command of ["take notebook", "take lamp", "light lamp", "east"]) {
    state = (await play(cave, state, command, scriptedGM)).state;
  }
  await run(state, "look", { kind: "action", verb: "look" });
  assert.deepEqual(
    calls[1].prompt.observations.filter((f) => f.includes("louder")),
    ["A drip lands far below and comes back a little louder."],
  );
  for (const words of ["I shout “Is anybody there!”", "I shout I'm here"]) {
    const heard = await run(state, words, { kind: "action", verb: "call", target: "drip" });
    assert.match(heard.reply, /two short notes/);
    assert.doesNotMatch(calls[0].wire, /mysterious|two short notes/);
    assert.equal(calls[1].prompt.literal, undefined);
    assert.match(calls[1].prompt.discovery.guidance, /mysterious/);
    assert.doesNotMatch(calls[1].prompt.briefing.known.join(" "), /mysterious/);
  }
  const quoted = await run(state, "I say ‘shout’", { kind: "quote" });
  assert.deepEqual(quoted.state, state);
  const dark = await play(cave, state, "extinguish lamp", scriptedGM);
  await run(dark.state, "hold the notebook to the lamp", {
    kind: "action",
    verb: "backlight",
    target: "notebook",
  });
  assert.deepEqual(calls[1].prompt.observations, ["The lamp is out."]);
  assert.doesNotMatch(calls[1].wire, /pinpricks|two short/);
});

test("only a performed sequence requires a transcription and the schema never supplies the solution", async (t) => {
  const { run, calls } = recording(t, cave);
  let state = initialState(cave);
  for (const command of ["take lamp", "light lamp", "east", "east", "wait", "east"]) {
    state = (await play(cave, state, command, scriptedGM)).state;
  }
  const action = { kind: "action", verb: "perform", target: "slab" };
  const turn = await run(state, "Knock twice briefly, then hold a note", {
    ...action,
    beats: ["short", "short", "long"],
  });
  const variants = calls[0].generationConfig.responseJsonSchema.anyOf;
  const allowed = variants.filter((s) => s.properties.verb?.enum.includes("perform"));
  const alternatives = variants.find((s) => s.properties.options).properties.options.items.anyOf;
  assert.ok(alternatives.some((s) => s.properties.verb.enum.includes("pull")));
  assert.ok(
    alternatives.some((s) => s.properties.verb.enum.includes("perform") && s.required.includes("beats")),
  );
  assert.equal(allowed.length, 1);
  assert.ok(allowed[0].required.includes("beats"));
  assert.doesNotMatch(JSON.stringify(calls[0]), /two short|short.{1,8}short|sequence.{1,10}beats/i);
  assert.equal(turn.state.switches.slab, true);
  assert.match(calls[1].prompt.observations.join(" "), /iron claws fold/i);
  const gm = gemini({
    gateway: "https://example.invalid",
    token: "fake",
    history: [],
    reserve: async () => {},
  });
  const empty = { ...action, beats: [] };
  let response = empty;
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      candidates: [{ finishReason: "STOP", content: { parts: [{ text: JSON.stringify(response) }] } }],
    }),
  );
  const vague = await play(cave, state, "play a rhythm", gm);
  assert.equal(vague.event.outcome, "clarify");
  assert.equal(vague.state.switches.slab, false);
  response = { kind: "clarify", options: [{ kind: "action", verb: "pull", target: "lever" }, empty] };
  const choice = await play(cave, state, "Pull the lever or play a rhythm", gm);
  assert.deepEqual(choice.state.pending[1], action);
  assert.equal(choice.state.switches.lever, false);
  assert.equal(choice.state.switches.slab, false);
});

test("one interpretation and one narration cover a partial success, with no future requirements", async (t) => {
  const { run, calls } = recording(t);
  const ready = await setup(["take token", "east"]);
  await run(ready, "look", { kind: "action", verb: "look" });
  const variants = () => calls[0].generationConfig.responseJsonSchema.anyOf;
  assert.ok(variants().some((s) => s.properties.steps));
  const result = await run(ready, "pay and board", {
    kind: "sequence",
    steps: [
      { text: "pay", action: { kind: "action", verb: "insert", target: "box" } },
      { text: "board", action: { kind: "action", verb: "board", target: "tram" } },
    ],
  });
  const plan = variants().find((s) => s.properties.steps).properties.steps;
  assert.equal(plan.maxItems, 3);
  const actions = plan.items.properties.action.anyOf;
  assert.ok(actions.some((v) => v.properties.verb.enum.includes("insert")));
  const counted = actions.filter((v) => v.properties.verb.enum.includes("ring"));
  assert.equal(counted.length, 1);
  assert.ok(counted[0].required.includes("count"));
  assert.deepEqual(
    calls[1].prompt.steps.map((s) => s.outcome),
    ["succeeded", "blocked"],
  );
  assert.equal(calls[1].prompt.briefing.carrying, "nothing");
  assert.equal(result.state.positions.token.kind, "inside");
  assert.ok(!calls[1].wire.includes(inscription));
  assert.ok(!calls[1].wire.includes("hintOffer"));
  assert.equal(result.state.won, false);
});

test("both discoveries survive a malformed reply or an unavailable narrator", async () => {
  let state = initialState(cave);
  for (const text of ["take notebook", "take lamp", "light lamp", "east"])
    state = (await play(cave, state, text, scriptedGM)).state;
  const clues = ["backlight", "call"].map(
    (id) => cave.interactions.find((i) => i.id === id).effect.observation,
  );
  for (const timeout of [true, false]) {
    let fallback = 0;
    const result = await play(cave, state, "backlight the notebook and call out", {
      presentation: "world",
      interpret: scriptedGM.interpret,
      onFallback: () => fallback++,
      narrate: async (input) => {
        if (timeout) throw Error("timeout");
        return { outcome: input.outcome, line: "" };
      },
    });
    assert.equal(fallback, 1);
    assert.ok(result.reply.includes(clues[0]));
    assert.ok(result.reply.indexOf(clues[1]) > result.reply.indexOf(clues[0]));
    assert.equal(result.state.clues.length, 2);
  }
});

test("everyday actions send facts and keep local response templates out of the live briefing", async (t) => {
  const { run, calls } = recording(t);
  for (const [path, verb, target] of [
    [[], "take", "token"],
    [["take token"], "drop", "token"],
    [[], "sit", "bench"],
    [["sit on bench"], "stand"],
    [[], "wait"],
  ]) {
    const action = {
      kind: "action",
      verb,
      ...(target && { target }),
      ...(verb === "drop" && { method: "drop", destination: "here" }),
    };
    await run(await setup(path), verb, action, { presentation: "world" });
    assert.equal(calls[1].prompt.outcome, "succeeded");
    assert.ok(calls[1].prompt.observations.length);
    assert.doesNotMatch(
      calls[1].wire,
      /You (take the brass|drop the brass|sit down|stand up|wait a moment)/i,
    );
    assert.equal(calls[1].prompt.consequence, undefined);
  }
});

test("unresolved requests get the scene and recent exchanges without a scripted reply", async (t) => {
  const { run, calls } = recording(t);
  const state = initialState(story);
  const history = [0, 1, 2, 3].map((n) => ({ input: "try " + n, reply: "reply " + n }));
  for (const [text, action] of [
    ["Fly away", { kind: "unsupported" }],
    ["Is anyone here?", { kind: "question", topic: "general" }],
    ["I shout hello", { kind: "quote" }],
  ]) {
    for (const presentation of ["world", "guided", "baseline"]) {
      const turn = await run(state, text, action, { history, presentation });
      const { prompt, wire, system } = calls[1];
      assert.deepEqual(prompt.recent, history.slice(-3));
      assert.deepEqual(prompt.observations, []);
      assert.equal(prompt.outcome, "no_action");
      assert.equal(prompt.text, text);
      assert.equal(prompt.consequence, undefined);
      assert.match(system, /vary openings/i);
      assert.doesNotMatch(
        wire,
        /imaginative suggestion|Nothing happens|look around or examine|There is no reply/i,
      );
      assert.deepEqual(turn.state, state);
      // The recording provider echoes an empty observation list. Recovery is local.
      assert.ok(turn.reply);
    }
  }
});

test("an obstacle and a victory describe what is true without coaching or choosing a gait", async (t) => {
  const { run, calls } = recording(t);
  const board = { kind: "action", verb: "board", target: "tram" };
  await run(await setup(["east"]), "Board", board);
  assert.deepEqual(calls[1].prompt.observations, ["The tram is still across the ravine."]);
  const won = await run(await setup([...paid, "ring twice"]), "Leap aboard!", board);
  assert.equal(won.state.won, true);
  assert.equal(calls[1].prompt.text, "Leap aboard!");
  assert.doesNotMatch(calls[1].wire, /step aboard/i);
});

test("world direction persists while place and interaction guidance follow the actual scene", async (t) => {
  const { run, calls } = recording(t);
  assert.ok(platform && ring);
  const state = await setup(paid);
  for (const presentation of ["guided", "world"]) {
    const turn = await run(state, "ring", sound, { presentation });
    const [before, after] = calls;
    for (const { wire, prompt } of calls) {
      assert.equal(prompt.briefing.voice, story.voice);
      assert.doesNotMatch(wire, /One fare\. Two rings\.|"requires"|"effect"|"counter"|"limit"/);
    }
    assert.equal(before.wire.includes(ring), false);
    assert.equal(after.wire.includes(platform), presentation === "guided");
    assert.equal(after.wire.includes(ring), presentation === "guided");
    assert.equal(after.prompt.briefing.actions, undefined);
    assert.equal(after.prompt.consequence, undefined);
    assert.match(turn.reply, /once/);
    assert.equal(turn.state.counters.calls, 1);
  }
  await run(state, "look", { kind: "action", verb: "look" });
  assert.ok(calls[1].wire.includes(platform));
  assert.ok(!calls[1].wire.includes(ring));
  await run(state, "walk west", { kind: "action", verb: "move", target: "west" });
  assert.equal(calls[1].prompt.briefing.voice, story.voice);
  assert.ok(!calls[1].wire.includes(platform) && !calls[1].wire.includes(ring));
});

test("hidden clue, one-time visible cue and exact discovery survive full narration and fallback", async (t) => {
  const { run, calls } = recording(t);
  const first = await setup([...paid, "ring"]);
  const cue = story.objects.find((o) => o.id === "bell").cue.text;
  const noticed = await run(first, "inspect the bell", examine("bell"));
  assert.ok(noticed.reply.includes(cue));
  assert.ok(!calls.some((c) => c.wire.includes(inscription)));
  assert.deepEqual(noticed.state.cues, ["bell"]);
  const back = await play(story, noticed.state, "west", scriptedGM);
  const returned = await play(story, back.state, "east", scriptedGM);
  const again = await run(returned.state, "inspect the bell", examine("bell"));
  assert.ok(!again.reply.includes(cue));
  const read = await run(again.state, "read the box", examine("box"));
  assert.ok(!calls[0].wire.includes(inscription));
  assert.equal(calls[1].prompt.literal, inscription);
  assert.equal(read.reply.split(inscription).length, 2);
  let failed = 0;
  const broken = {
    ...scriptedGM,
    presentation: "guided",
    onFallback: () => failed++,
    narrate: async () => {
      throw Error("timeout");
    },
  };
  const recovered = await play(story, first, "inspect the bell", broken);
  assert.ok(recovered.reply.includes(cue));
  assert.deepEqual(recovered.state, noticed.state);
  for (const response of [
    { outcome: "observed", line: "Some faded lettering." },
    { outcome: "blocked", line: inscription },
    { outcome: "observed", line: "x".repeat(901) + inscription },
  ]) {
    const turn = await play(story, again.state, "read the box", { ...broken, narrate: async () => response });
    assert.ok(turn.reply.includes(inscription));
    assert.deepEqual(turn.state, read.state);
  }
  assert.equal(failed, 4);
});

test("three long exchanges cannot crowd out the next command, posture or required literal", async (t) => {
  const { run, calls } = recording(t);
  const history = Array.from({ length: 3 }, () => ({ input: '"'.repeat(500), reply: "\\".repeat(900) }));
  const text = "where am I " + "\\".repeat(488) + "?";
  assert.equal(text.length, 500);
  const seated = await setup(["sit on bench"]);
  const turn = await run(seated, text, { kind: "question", topic: "location" }, { history });
  for (const { prompt, wire } of calls) {
    assert.equal(prompt.text, text);
    assert.ok(prompt.recent.length < 3 && wire.length <= 9000);
    assert.match(prompt.briefing.here, /sitting|seated/i);
  }
  assert.equal(history.length, 3);
  await run(turn.state, "look", { kind: "action", verb: "look" }, { history });
  await run(await setup(paid), "read the box", examine("box"), { history });
  assert.equal(calls[1].prompt.literal, inscription);
  assert.throws(() => serializePrompt({ text: "x".repeat(9001) }, []), /budget/);
});

// Content preflight for the bundled test adventure. Exercise both projections
// before live play, including an escaped command and a full set of discoveries.
test("each location fits even after every discovery and a long command", async () => {
  const text = "\u0001".repeat(500);
  const routes = [
    [],
    ["sit on bench"],
    ["take token", "east"],
    paid,
    [...paid, "ring"],
    [...paid, "ring twice"],
  ];
  for (const route of routes) {
    const state = await setup(route);
    state.clues = story.objects.filter((o) => o.fact || o.clue).map((o) => o.id);
    const input = briefing(story, state);
    input.pending = input.actions.map((a) => ({ kind: "action", verb: a.id, target: a.target }));
    serializePrompt({ text, briefing: interpretationBriefing(input) }, []);
    for (const command of ["look", "examine the box", "ring", "pay", "where am I?"]) {
      let seen;
      await play(story, { ...state, pending: [] }, command, {
        ...scriptedGM,
        presentation: "guided",
        async narrate(input) {
          seen = input;
          return null;
        },
      });
      if (!seen) continue;
      for (const style of ["baseline", "guided", "world"]) {
        serializePrompt(narrationBriefing({ ...seen, text }, style), []);
      }
    }
  }
});

test("full reply stands alone and an invalid narrative cannot repeat a transfer", async () => {
  const ready = await setup(["take token", "east"]);
  for (const presentation of ["guided", "world"]) {
    const line = "Your coin vanishes into the slot. The mechanism clicks free.";
    const turn = await play(story, ready, "pay", {
      ...scriptedGM,
      presentation,
      narrate: async () => ({ outcome: "succeeded", line }),
    });
    assert.equal(turn.reply, line);
    let attempts = 0;
    const fallback = await play(story, ready, "pay", {
      ...scriptedGM,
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

test("a request for help cannot put later tiers in Gemini's prompt or authorize a solution", async (t) => {
  const offered = story.hints.find((h) => h.id === "read");
  const { run, calls } = recording(t);
  const ready = await setup(paid);
  // Ordinary narration and interpretation see none of the hint table.
  const quoted = await play(story, ready, "Tell me “give me a hint”", {
    interpret: async () => ({ kind: "quote" }),
  });
  assert.deepEqual(quoted.state.advice, []);
  await run(ready, "look", { kind: "action", verb: "look" });
  for (const { wire } of calls) {
    for (const tier of [offered.nudge, offered.clue, offered.solution]) assert.ok(!wire.includes(tier));
  }
  const gm = gemini({
    gateway: "https://example.invalid",
    token: "fake",
    reserve: async () => {},
    history: [],
  });
  const proposals = [{ kind: "hint" }, { kind: "hint" }, { kind: "hint" }, { kind: "hint", confirm: true }];
  t.mock.method(globalThis, "fetch", async (_url, request) => {
    const { generationConfig } = JSON.parse(request.body);
    assert.ok(
      generationConfig.responseJsonSchema.anyOf.some((schema) =>
        schema.properties.kind.enum.includes("hint"),
      ),
    );
    return Response.json({
      candidates: [
        { finishReason: "STOP", content: { parts: [{ text: JSON.stringify(proposals.shift()) }] } },
      ],
    });
  });
  let s = ready;
  for (const expected of [offered.nudge, offered.clue, undefined]) {
    const result = await play(story, s, "Tell me how to solve this puzzle", gm);
    if (expected) assert.ok(result.reply.includes(expected));
    assert.ok(!result.reply.includes(offered.solution));
    assert.deepEqual(result.state.clues, []);
    assert.deepEqual(result.state.counters, ready.counters);
    s = result.state;
  }
  await assert.rejects(play(story, s, "Go on then", gm), /invalid interpretation/);
  assert.equal(proposals.length, 0);
});
