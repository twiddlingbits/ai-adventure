import commands from "../../examples/classic/the-last-tram/tests/commands.json" with { type: "json" };
import test from "node:test";
import assert from "node:assert/strict";
import { TurnError } from "../../game-server/shared/failure.ts";
import { callable } from "../../game-server/classic/ai/callable.ts";
import { testAdventure } from "../../game-server/classic/tram.ts";
import { gameHandler } from "../../game-server/classic/game-api.ts";
import { memoryStore } from "../../game-server/storage/index.ts";
import { action, operations } from "./engine/operations.ts";
import { take as pickup, pay, ring as sound, boardTram, nine } from "./tram-turns.mjs";
import { localDatabase } from "../../scripts/classic/local-database.mjs";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };

const origin = "https://game.example";
const invite = crypto.randomUUID();
const start = { action: "start", invite };
const ready = ["take token", "east", "pay"];
const modelReply = (part) =>
  Response.json({ candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }] });

function client(options = {}) {
  const handle = gameHandler({
    adventures: [testAdventure],
    mode: "live",
    origin,
    invitation: invite,
    master: () => ({}),
    store: memoryStore(),
    ...options,
  });
  let cookie = "";
  let game;
  const command = (text, action = "submit") => ({
    action,
    text,
    requestId: crypto.randomUUID(),
    runId: game.runId,
    revision: game.revision,
  });
  async function send(body, expected = 200, source = origin) {
    const response = await handle(
      new Request(origin + "/api/classic", {
        method: "POST",
        headers: { origin: source, "content-type": "application/json", cookie },
        body: JSON.stringify(body),
      }),
    );
    assert.equal(response.status, expected, body.text ?? body.action);
    if (response.headers.has("set-cookie")) {
      const header = response.headers.get("set-cookie");
      assert.match(header, /HttpOnly; SameSite=Strict; .*Secure/);
      cookie = header.split(";")[0];
    }
    const result = await response.json();
    if (expected === 200) game = result;
    return result;
  }
  async function run(words) {
    await send(start);
    for (const text of words) await send(command(text));
    return game;
  }
  return { send, command, run };
}

test("one public reference, distinct private attempts and bounded tool diagnostics across retries", async (t) => {
  const records = [];
  t.mock.method(console, "info", (line) => records.push(JSON.parse(line)));
  const marker = "never-log-this";
  const inputs = [new TurnError("model_timeout"), { verb: "move", targetId: marker },
    { verb: "move", targetId: [marker] }, { verb: "take", [marker]: marker }, { verb: "take", targetId: "kite" }];
  const game = client({
    adventures: [starter], maxCalls: 8,
    master: (reserve, history, diagnose) => callable({ reserve, history, diagnose, retryInterpretation: true,
      direct: async () => {
        const args = inputs.shift();
        if (args instanceof Error) throw args;
        return modelReply(args ? { functionCall: { name: "attempt_action", args }, thoughtSignature: marker } : { text: "" });
      } }),
  });
  const before = await game.run([]);
  const request = game.command(marker);
  const failure = await game.send(request, 503);
  assert.equal(failure.reference, request.requestId.slice(0, 8));
  assert.equal(failure.category, "invalid_reply");
  assert.deepEqual(await game.send(start), before);
  // The guessed ID ended the first attempt. Both shape mistakes on the
  // second attempt should be resolved without another browser submission.
  const result = await game.send(request);
  assert.deepEqual(await game.send(request), result);
  assert.equal(result.transcript.length, 1);
  assert.doesNotMatch(result.transcript[0].reply, /invalid_arguments|args\./);
  const errors = records.filter((r) => r.stage === "arguments");
  assert.equal(new Set(errors.map((r) => r.attemptId)).size, 2);
  assert.deepEqual(errors.map(r => r.recovery), ["rejected", "correct", "correct"]);
  assert.deepEqual(errors.map((r) => [r.modelRequest, r.field, r.reason]), [
    [2, "args.targetId", "not_offered"], [1, "args.targetId", "wrong_type"], [2, "args.other", "unknown_field"],
  ]);
  assert.deepEqual(errors.map(r => r.toolPosition), [1, 1, 2]);
  assert.ok(errors.every((r) => r.acceptedActions === 0 && r.elapsedMs >= 0));
  assert.ok(records.some((r) => r.recovery === "retry" && r.attemptId === errors[0].attemptId));
  assert.ok(records.some((r) => r.stage === "prose" && r.recovery === "fallback" && r.acceptedActions === 1));
  for (const secret of [marker, request.requestId, request.runId])
    assert.ok(!JSON.stringify(records).includes(secret));
});

test("a bolted crossing commits its refusal once even if the model insists on opening next", async (t) => {
  const records = [];
  t.mock.method(console, "info", (line) => records.push(JSON.parse(line)));
  let calls = 0;
  const game = client({
    adventures: [starter], maxCalls: 3,
    master: (reserve, history, diagnose) => callable({ reserve, history, diagnose,
      direct: async () => modelReply({ functionCall: { name: "attempt_action",
        args: { verb: ++calls === 1 ? "move" : "open", targetId: "gate" } } }) }),
  });
  const before = await game.run([]);
  const request = game.command("Walk through the gate then open the boalt");
  const result = await game.send(request);
  assert.deepEqual(result.scene, before.scene);
  assert.equal(result.canUndo, false);
  assert.match(result.transcript[0].reply, /rusty bolt/);
  assert.deepEqual(await game.send(request), result);
  assert.equal(calls, 2);
  assert.ok(records.some((r) => r.stage === "ruling" && r.expected === "route" &&
    r.received === "visible_object" && r.field === "args.targetId"));
  assert.ok(records.some((r) => r.reason === "after_stop" && r.recovery === "fallback"));
});

test("a cut-off callable response retries in the same request and commits one move", async () => {
  const requests = [];
  const direct = async (body) => {
    requests.push(JSON.parse(body));
    if (requests.length === 1) return Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] });
    const part = requests.length === 2
      ? { functionCall: { name: "attempt_action", args: { verb: "take", targetId: "token" } } }
      : { text: "The token is yours." };
    return modelReply(part);
  };
  const game = client({
    maxCalls: 3,
    master: (reserve, history) =>
      callable({ direct, reserve, history, retryInterpretation: true }),
  });
  const start = await game.run([]);
  const request = game.command("pick up the coin");
  const result = await game.send(request);
  assert.equal(result.revision, start.revision + 1);
  assert.equal(result.transcript.length, 1);
  assert.equal(result.transcript[0].reply, "The token is yours.");
  assert.deepEqual(result.scene.inventory, ["Brass token"]);
  assert.deepEqual(await game.send(request), result);
  assert.equal(requests.length, 3);
  await game.send(game.command("drop token"), 429);
  assert.equal(requests.length, 3);
  assert.deepEqual(requests[0], requests[1]);
  assert.equal(requests[2].contents.at(-1).parts[0].functionResponse.response.outcome, "succeeded");
});

test("a format 5 save cannot replay a cached move against the updated definition", async () => {
  const store = memoryStore();
  let sessionKey;
  const update = store.update;
  store.update = (key, change) => {
    sessionKey = key;
    return update(key, change);
  };
  const game = client({ store, master: () => operations(pickup) });
  await game.run([]);
  const take = game.command("take token");
  await game.send(take);
  await update(sessionKey, current => {
    const previous = current.runs[0];
    previous.definition = JSON.stringify([testAdventure.id, 5, testAdventure.contentVersion]);
    return { value: current };
  });
  const result = await game.send(take, 410);
  assert.match(result.error, /fresh run/);
  const obsolete = await game.send({ ...game.command("", "restore"), saveName: "Original" }, 410);
  assert.match(obsolete.error, /fresh run/);
  const fresh = await game.send(start);
  assert.deepEqual(fresh.scene.inventory, []);
  assert.notEqual(fresh.runId, take.runId);
});

test("outdated test definitions require a fresh run before any new move", async () => {
  const adventure = structuredClone(testAdventure);
  const game = client({ adventures: [adventure], master: () => operations(pickup) });
  await game.run(["take token"]);
  adventure.contentVersion++;
  const result = await game.send(game.command("east"), 410);
  assert.match(result.error, /fresh run/);
  const restarted = await game.send(start);
  assert.equal(restarted.revision, 0);
  assert.deepEqual(restarted.scene.inventory, []);
});

test("a retried seated turn and a failed narration produce one saved observable result", async () => {
  let attempts = 0;
  const game = client({
    master: () => ({
      async converse({ briefing }, perform) {
        if (!attempts) {
          perform(action("move", "sit"));
          attempts++;
          throw new Error("timeout");
        }
        return briefing.scene.location;
      },
    }),
  });
  await game.run([]);
  const request = game.command("sit on bench");
  const first = await game.send(request);
  assert.deepEqual(await game.send(request), first);
  assert.equal(attempts, 1);
  assert.equal(first.scene.location, "Waiting room · Wooden bench");
  assert.match(first.transcript[0].reply, /sitting on the wooden bench/i);
  assert.equal((await game.send(game.command("where am I?"))).transcript[1].reply, first.scene.location);
  const reset = await game.send(game.command("", "restart"));
  assert.equal(reset.revision, 0);
  assert.equal((await game.send(game.command("where am I?"))).transcript[0].reply, "Waiting room");
});

test("the migrated PostgreSQL store handles rollback, concurrent reservations and a full game", async (t) => {
  const database = await localDatabase();
  t.after(() => database.close());
  const { store } = database;
  await store.update("probe", () => ({ value: { count: 1 }, result: null }));
  await assert.rejects(
    store.update("probe", () => {
      throw new Error("abort transaction");
    }),
    /abort transaction/,
  );
  assert.deepEqual(await store.update("probe", (value) => ({ value: null, result: value })), { count: 1 });
  const charges = await Promise.all([store.reserveCall(1), store.reserveCall(1)]);
  assert.equal(charges.filter(Boolean).length, 1);
  const replies = [operations(pickup), {}, operations(pay), operations(sound), operations(sound), operations(boardTram)];
  const c = client({ store, master: () => replies.shift() });
  const initial = await c.run(ready);
  assert.equal(JSON.stringify(initial).includes("One fare. Two rings."), false);
  const ring = c.command("ring");
  const once = await c.send(ring);
  assert.deepEqual(await c.send(ring), once);
  await c.send({ ...ring, text: "board" }, 409);
  const arrived = await c.send(c.command("ring"));
  assert.equal(arrived.scene.objective, "Call and board the last tram");
  const board = c.command("board");
  assert.deepEqual(await c.send(ring), once);
  const won = await c.send(board);
  assert.equal(won.scene.won, true);
  const restart = c.command("", "restart");
  const reset = await c.send(restart);
  assert.notEqual(reset.runId, won.runId);
  assert.deepEqual(reset.transcript, []);
  assert.deepEqual(await c.send(restart), reset);
  await c.send(ring, 409);
});

test("private live play requires an invitation outside the loopback development origin", async () => {
  for (const [address, status] of [
    ["http://127.0.0.1:5174", 200],
    ["https://game.example", 401],
    ["http://127.0.0.1.example:5174", 401],
  ]) {
    const handle = gameHandler({
      adventures: [testAdventure],
      mode: "live",
      origin: address,
      master: () => ({}),
      store: memoryStore(),
    });
    const open = (source) =>
      handle(
        new Request(address + "/api/classic", {
          method: "POST",
          headers: { origin: source, "content-type": "application/json" },
          body: JSON.stringify({ action: "start" }),
        }),
      );
    assert.equal((await open(address)).status, status);
    assert.equal((await open("https://other.example")).status, 403);
  }
});

test("different sessions cannot play one another's games and only admitted calls consume budget", async () => {
  const store = memoryStore();
  let paid = 0;
  const options = {
    store,
    maxCalls: 1,
    master: (reserve) => ({
      async converse(_input, perform) {
        await reserve();
        paid++;
        perform(pickup);
        return "You take the token.";
      },
    }),
  };
  const a = client(options),
    b = client(options);
  await a.send(start, 403, "https://other.example");
  await a.send({ action: "start" }, 401);
  await a.run([]);
  const take = a.command("take token");
  await b.send(take, 401);
  await b.run([]);
  await b.send(take, 409);
  assert.equal(paid, 0);
  assert.equal((await a.send(take)).scene.inventory.length, 1);
  await b.send(b.command("look"), 429);
  assert.equal(paid, 1);
  assert.deepEqual((await b.send(start)).scene.inventory, []);
});

test("a pending request blocks a second move and cannot overwrite a restart", async () => {
  const gate = Promise.withResolvers();
  const started = Promise.withResolvers();
  const c = client({
    master: () => ({
      async converse(_input, perform) {
        started.resolve();
        await gate.promise;
        perform(pickup);
        return "You take the token.";
      },
    }),
  });
  await c.run([]);
  const early = c.send(c.command("take token"), 409);
  await started.promise;
  await c.send(c.command("east"), 503);
  const replacement = await c.send(c.command("", "restart"));
  gate.resolve();
  await early;
  assert.deepEqual(await c.send(start), replacement);
});

test("a failed interpretation leaves no action and a lost commit acknowledgement keeps the receipt", async () => {
  const store = memoryStore();
  let lost = false,
    attempts = 0;
  const c = client({
    store: {
      ...store,
      async update(key, change) {
        const result = await store.update(key, change);
        if (!lost && result?.revision === 1) {
          lost = true;
          throw new Error("lost acknowledgement");
        }
        return result;
      },
    },
    master: () => ({
      async converse(_input, perform) {
        perform(++attempts === 1 ? {} : pickup);
        return "You take the token.";
      },
    }),
  });
  const initial = await c.run([]);
  const request = c.command("take token");
  await c.send(request, 503);
  assert.deepEqual(await c.send(start), initial);
  await c.send(request, 503);
  assert.equal((await c.send(request)).scene.inventory.length, 1);
  assert.equal(attempts, 2);
});

test("turn seven failures preserve the request and recover exactly once", async () => {
  for (const failure of ["model_timeout", "invalid_reply", "reply_truncated", "lost_commit"]) {
    const store = memoryStore();
    let injected = false;
    let observations = 0;
    let useCallable = false;
    const replies = [...nine.slice(0, 6), ...nine.slice(7)];
    const c = client({
      store: {
        ...store,
        async update(key, change) {
          const result = await store.update(key, change);
          if (failure === "lost_commit" && !injected && result?.revision === 7) {
            injected = true;
            throw new Error("private simulated acknowledgement loss");
          }
          return result;
        },
      },
      maxCalls: 2,
      master: (reserve, history) => {
        if (!useCallable) return replies.shift();
        return callable({
          reserve,
          history,
          async direct() {
            observations++;
            if (!injected && failure !== "lost_commit") {
              injected = true;
              if (failure === "model_timeout")
                throw new DOMException("private simulated timeout", "TimeoutError");
              if (failure === "reply_truncated")
                return Response.json({ candidates: [{ finishReason: "MAX_TOKENS" }] });
              return modelReply({ functionCall: { name: "attempt_action", args: { verb: "invented", won: true } } });
            }
            return modelReply({ text: "The tram is still across the ravine." });
          },
        });
      },
    });
    const before = await c.run(commands.nine.slice(0, 6));
    useCallable = true;
    const seventh = c.command(commands.nine[6]);
    const error = await c.send(seventh, 503);
    assert.equal(error.category, failure === "lost_commit" ? "uncertain_commit" : failure);
    assert.equal(error.reference, seventh.requestId.slice(0, 8));
    assert.doesNotMatch(JSON.stringify(error), /private|token|arrond/);
    const recovered = await c.send(seventh);
    assert.equal(recovered.revision, 7);
    assert.equal(recovered.transcript.length, 7);
    assert.equal(recovered.transcript[6].input, seventh.text);
    assert.deepEqual(recovered.scene.inventory, before.scene.inventory);
    assert.equal(recovered.scene.objective, before.scene.objective);
    assert.deepEqual(await c.send(seventh), recovered);
    assert.equal(observations, failure === "lost_commit" ? 1 : 2);
    useCallable = false;
    const arrival = await c.send(c.command(commands.nine[7]));
    assert.equal(arrival.scene.objective, "Call and board the last tram");
    const won = await c.send(c.command(commands.nine[8]));
    assert.equal(won.scene.won, true);
    assert.equal(won.transcript.length, 9);
  }
});

test("a reservation storage failure is distinct from model and commit errors", async () => {
  const store = memoryStore();
  const c = client({
    store: {
      ...store,
      async reserveCall() {
        throw new Error("private storage detail");
      },
    },
    maxCalls: 3,
    master: (reserve) => ({
      async converse(_input, perform) {
        await reserve();
        perform(pickup);
        return "You take the token.";
      },
    }),
  });
  const before = await c.run([]);
  const request = c.command("take token");
  const error = await c.send(request, 503);
  assert.equal(error.category, "storage");
  assert.equal(error.reference, request.requestId.slice(0, 8));
  assert.doesNotMatch(JSON.stringify(error), /private storage detail/);
  assert.deepEqual(await c.send(start), before);
});

test("the catalog tells the player which provider receives their data", async () => {
  for (const provider of ["openai", "vertex", "turnzero"]) {
    const { send } = client({ provider });
    const catalog = await send({ action: "catalog", invite });
    assert.equal(catalog.provider, provider);
  }
});

test("a call cap reached after an action explains the interruption and preserves one receipt", async () => {
  for (const scope of ["server", "session"]) {
    let calls = 0;
    const game = client({
      maxCalls: scope === "server" ? 1 : 4,
      guestCallLimit: scope === "session" ? 1 : 2,
      master: (reserve, history) => callable({
        reserve, history,
        direct: async () => {
          calls++;
          return modelReply({ functionCall: { name: "attempt_action", args: { verb: "take", targetId: "token" } } });
        },
      }),
    });
    await game.run([]);
    const request = game.command("take the token then head east");
    const result = await game.send(request);
    assert.deepEqual(result.scene.inventory, ["Brass token"]);
    assert.match(result.transcript[0].reply, new RegExp(scope + " reached its model call limit"));
    assert.deepEqual(await game.send(request), result);
    const refused = await game.send(game.command("walk east"), 429);
    assert.match(refused.error, new RegExp(scope));
    const undo = await game.send(game.command(undefined, "undo"));
    assert.deepEqual(undo.scene.inventory, []);
    assert.equal(calls, 1);
  }
});
