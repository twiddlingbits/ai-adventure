import tram from "../../adventures/classic/test/the-last-tram/adventure.json" with { type: "json" };
import ferry from "../../adventures/classic/test/night-ferry/adventure.json" with { type: "json" };
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { callable } from "../../backend/classic/ai/callable.ts";
import { gameHandler } from "../../backend/classic/game-api.ts";
import { memoryStore } from "../../backend/classic/storage/index.ts";
import { bridge } from "./engine/bridge.ts";
import { localDatabase } from "../../scripts/classic/local-database.mjs";
import { customs } from "./cases/shed.mjs";

const origin = "https://test.example";
const command = ({ runId, revision }, action, details) => ({
  runId, revision, requestId: crypto.randomUUID(), action, ...details,
});

// Retain only the guest cookie across server restarts. A retry must explicitly
// supply the original command, independently of reading the latest saved view.
function guest(server) {
  let cookie = "";
  return async (body, status = 200) => {
    const response = await server(new Request(origin + "/api/classic", {
      method: "POST",
      headers: { origin, cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    }));
    const data = await response.json();
    assert.equal(response.status, status, data.error);
    if (response.ok) cookie = response.headers.get("set-cookie").split(";")[0];
    return data;
  };
}

const timeout = Symbol("timeout");
function fixture(adventure, ...replies) {
  let calls = 0;
  const master = (reserve, history) => callable({
    reserve, history, model: "gpt-6.1-terra", retryInterpretation: true,
    async direct() {
      const reply = replies[calls++];
      if (reply === timeout) throw new DOMException("synthetic timeout", "TimeoutError");
      const item = typeof reply === "string"
        ? { type: "message", role: "assistant", content: [{ type: "output_text", text: reply }] }
        : { type: "function_call", name: "attempt_action", call_id: String(calls), arguments: JSON.stringify(reply) };
      return Response.json({ status: "completed", output: [item] });
    },
  });
  return {
    start: { action: "start", storyId: adventure.id, invite: "test" },
    calls: () => calls,
    server: (store) => gameHandler({
      origin, mode: "live", invitation: "test", adventures: [adventure], store, master, maxCalls: 15,
    }),
  };
}

const tolls = [{
    adventure: ferry, food: "pear", label: "Pear",
    text: "Give the pear to the ferryman and go east",
    offer: { verb: "pay", targetId: "ferryman", parameters: { item: "pear" } },
    crossing: { verb: "move", targetId: "east" },
    fallback: /accepts the snack.*ferry rocks/i, destination: "Ferry deck",
  }, {
  adventure: bridge(),
  food: "meat", label: "Dried meat",
  text: "Feed the dog the meat and go north",
  offer: { verb: "feed", targetId: "dog", parameters: { item: "meat" } },
  crossing: { verb: "move", targetId: "north" },
  fallback: /dog eats one serving.*bridge shivers/i, destination: "Bridge",
}];

for (const { adventure, food, label, text, offer, crossing, fallback, destination } of tolls) {
  test(adventure.title + " recovers one paid crossing after a lost commit acknowledgement and store restart", async (t) => {
    const dir = await mkdtemp(join(tmpdir(), "toll-recovery-"));
    let db;
    t.after(async () => {
      await db?.close();
      await rm(dir, { recursive: true, force: true });
    });
    db = await localDatabase(dir);
    const game = fixture(adventure,
      { verb: "take", targetId: food }, "You take the food.",
      offer, crossing, timeout,
      offer, crossing, "You pay and cross.",
    );
    let loseAck = false;
    let committed;
    const store = db.store;
    let handle = game.server({
      ...store,
      async update(key, change) {
        const result = await store.update(key, change);
        if (loseAck && result?.scene) {
          loseAck = false;
          committed = JSON.parse(JSON.stringify(result));
          throw new Error("lost acknowledgement");
        }
        return result;
      },
    });
    const send = guest((request) => handle(request));
    const initial = await send(game.start);
    const held = await send(command(initial, "submit", { text: "take " + food }));
    assert.deepEqual(held.scene.inventory, [label]);
    const slot = { saveName: "Before paying" };
    const saved = await send(command(held, "save", slot));
    const pending = command(saved, "submit", { text });
    loseAck = true;
    const failure = await send(pending, 503);
    assert.equal(failure.category, "uncertain_commit");
    assert.match(failure.error, /confirm.*retry/i);
    assert.ok(!failure.scene && !failure.transcript);

    await db.close();
    db = undefined;
    const offline = await send(pending, 503);
    assert.equal(offline.category, "storage");
    assert.match(offline.error, /confirm.*retry/i);

    db = await localDatabase(dir);
    handle = game.server(db.store);
    const catalog = await send({ action: "catalog" });
    assert.equal(catalog.stories[0].saved.revision, saved.revision + 1);
    const reloaded = await send(game.start);
    assert.deepEqual(reloaded, { ...committed, mode: "live" });
    assert.equal(reloaded.scene.location, destination);
    assert.deepEqual(reloaded.scene.inventory, []);
    assert.match(reloaded.transcript.at(-1).reply, fallback);
    assert.deepEqual(reloaded.saves, saved.saves);
    assert.deepEqual(await send(pending), reloaded);
    await send({ ...pending, text: "wait" }, 409);
    const other = guest(handle);
    const separate = await other(game.start);
    await other(pending, 409);
    assert.deepEqual(await other(game.start), separate);
    assert.equal(game.calls(), 5);

    const undone = await send(command(reloaded, "undo"));
    assert.deepEqual(undone.scene, saved.scene);
    assert.deepEqual(undone.transcript, saved.transcript);
    await send(pending, 409);

    // Pay on a new branch so restore must invalidate a still-valid receipt.
    const again = command(undone, "submit", { text });
    const crossed = await send(again);
    assert.deepEqual(crossed.scene, reloaded.scene);
    const restore = command(crossed, "restore", slot);
    const restored = await send(restore);
    assert.deepEqual(restored.scene, saved.scene);
    assert.deepEqual(restored.transcript, saved.transcript);
    assert.deepEqual(await send(restore), restored);
    await send(again, 409);
    await send(pending, 409);
    assert.deepEqual(await send(game.start), restored);
    assert.equal(game.calls(), 8);
  });
}

test("two timeouts before a Gemini ruling leave the original revision open to a different move", async () => {
  let calls = 0;
  const adventure = customs();
  const send = guest(gameHandler({
    origin, mode: "live", invitation: "test", adventures: [adventure], store: memoryStore(), maxCalls: 6,
    master: (reserve, history) => callable({
      reserve, history, retryInterpretation: true,
      async direct() {
        calls++;
        throw new DOMException("synthetic timeout", "TimeoutError");
      },
    }),
  }));
  const open = { action: "start", storyId: adventure.id, invite: "test" };
  const before = await send(open);
  const failure = await send(command(before, "submit", { text: "Open the chest" }), 503);
  assert.equal(failure.category, "model_timeout");
  assert.match(failure.error, /nothing changed/i);
  assert.deepEqual(await send(open), before);
  const moved = await send(command(before, "submit", { text: "west" }));
  assert.equal(moved.scene.location, "Quay");
  assert.equal(moved.revision, before.revision + 1);
  assert.equal(calls, 2);
});

test("a Shed interruption after opening and examining saves just those rulings and one undo", async () => {
  const game = fixture(customs(), { verb: "open", targetId: "chest" }, { verb: "examine", targetId: "ruby" }, timeout);
  const send = guest(game.server(memoryStore()));
  const start = await send(game.start);
  const order = command(start, "submit", { text: "Open the chest, examine the ruby, take it and go west" });
  const partial = await send(order);
  assert.match(partial.scene.description, /lid is open/i);
  assert.match(partial.scene.description, /ruby/i);
  assert.deepEqual(partial.scene.inventory, []);
  assert.equal(partial.scene.location, start.scene.location);
  assert.equal(partial.revision, start.revision + 1);
  assert.equal(partial.undoCount, 1);
  assert.deepEqual(await send(game.start), partial);
  assert.deepEqual(await send(order), partial);
  const back = await send(command(partial, "undo"));
  assert.deepEqual(back.scene, start.scene);
  assert.deepEqual(back.transcript, start.transcript);
  await send(order, 409);
  assert.equal(game.calls(), 3);
  const reply = partial.transcript.at(-1).reply;
  assert.match(reply, /lid swings open.*facets/i);
  assert.doesNotMatch(reply, /take the ruby|return to the quay/i);
  assert.match(reply, /interrupt/i);
});

for (const example of [
  {
    story: tram, prepare: "Take the token and walk east",
    first: [{ verb: "take", targetId: "token" }, { verb: "move", targetId: "east" }],
    text: "Pay the fare", second: [{ verb: "insert-fare", targetId: "box", parameters: { item: "token" } }],
    follow: { verb: "ring", targetId: "bell", parameters: { count: 2 } }, check: /tram glides/i,
  },
  {
    story: customs(), prepare: "Open the chest and take the ruby",
    first: [{ verb: "open", targetId: "chest" }, { verb: "take", targetId: "ruby" }],
    text: "Put the ruby back and close the chest",
    second: [{ verb: "put", targetId: "chest", parameters: { item: "ruby" } }, { verb: "close", targetId: "chest" }],
    follow: { verb: "open", targetId: "chest" }, check: /inside the chest.*ruby/i,
  },
]) test(example.story.title + " replays a receipt and restores possession after a grouped move", async () => {
  const game = fixture(example.story, ...example.first, "Ready.", ...example.second, "Done.", example.follow, timeout);
  const send = guest(game.server(memoryStore()));
  const start = await send(game.start);
  const prepared = await send(command(start, "submit", { text: example.prepare }));
  assert.equal(prepared.scene.inventory.length, 1);
  const slot = { saveName: "Before" };
  const saved = await send(command(prepared, "save", slot));
  const order = command(saved, "submit", { text: example.text });
  const result = await send(order);
  assert.deepEqual(result.scene.inventory, []);
  const calls = game.calls();
  assert.deepEqual(await send(order), result);
  assert.equal(game.calls(), calls);
  const next = await send(command(result, "submit", { text: example.follow.verb }));
  assert.match(next.transcript.at(-1).reply, example.check);
  const undone = await send(command(next, "undo"));
  assert.deepEqual(undone.scene, result.scene);
  const restored = await send(command(undone, "restore", slot));
  assert.deepEqual(restored.scene, saved.scene);
  assert.deepEqual(restored.transcript, saved.transcript);
  await send(order, 409);
});
