import { customs } from "./cases/shed.mjs";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gameHandler } from "../../backend/classic/game-api.ts";
import { privateStories } from "../../backend/classic/private-stories.ts";
import { memoryStore, SESSION_TTL_MS } from "../../backend/classic/storage/index.ts";
import { localDatabase } from "../../scripts/classic/local-database.mjs";
import { bridge } from "./engine/bridge.ts";
import { ravine } from "./engine/ravine.ts";
import { flashlight, chest } from "./engine/lighting.ts";
import { initialState } from "../../engine/classic/index.ts";
import { action, operations } from "./engine/operations.ts";
import { take, drop, pay, choice, ring, twice, boardTram } from "./tram-turns.mjs";
import { callable } from "../../backend/classic/ai/callable.ts";
import proof from "../../adventures/classic/test/last-proof/adventure.json" with { type: "json" };
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import routes from "../../adventures/classic/catalog/the-hollow-that-answers/commands.json" with { type: "json" };

const tram = "the-last-tram",
  cave = "the-hollow-that-answers";
const origin = "https://test.example";
const catalog = { action: "catalog" };

const look = action("look");
const sit = action("move", "sit");
const readBox = action("examine", "box");
const east = action("move", "east");
const west = action("move", "west");
const describeLocation = async ({ briefing }) => briefing.scene.location;
const takeLamp = action("take", "lamp");
const light = action("light", "lamp");
const shout = action("call", "drip");
const wait = action("wait");
const backlight = action("backlight", "notebook");
const pull = action("pull", "lever");
const up = action("move", "up");
const tap = action("perform", "slab");
const wrongBeat = action("perform", "slab", { parameters: { beats: ["long"] } });
const rhythm = action("perform", "slab", { parameters: { beats: ["short", "short", "long"] } });
const takeFlask = action("take", "flask");
const pour = action("pour", "flask");
const toss = action("toss", "ravine", { parameters: { item: "token" } });
const sign = action("sign", "register");
const takeCricket = action("take", "cricket");
const takeStone = action("take", "stone");
const openChest = action("open", "chest");
const roost = [["take lamp", takeLamp], ["light lamp", light], ["east"], ["east"], ["wait", wait]];
const vaultPath = [...roost, ["east"]];

const routeActions = {
  echo: [takeLamp, light, null, shout, null, wait, null, rhythm, takeStone, pull, up, sign],
  notebook: [takeLamp, light, backlight, null, null, wait, null, rhythm, takeStone, null, wait, null, null, sign],
  treasures: [
    takeLamp, light, action("take", "notebook"), backlight, null, action("take", "pebbles"),
    null, action("toss", "pool-mouth"), action("move", "south"), action("wrap", "cricket"), takeCricket,
    null, null, rhythm, takeStone, pull, up, sign,
  ],
};

function pathFor(route) {
  const actions = routeActions[route];
  assert.equal(actions.length, routes[route].length);
  return routes[route].map((text, i) => actions[i] ? [text, actions[i]] : [text]);
}

function client({ master, observe, ...options } = {}) {
  let cookie = "";
  let game;
  const settings = {
    origin,
    mode: "local",
    store: memoryStore(),
    adventures: privateStories,
    ...options,
  };
  const request = (text = "", action = "submit") => ({
    runId: game.runId,
    revision: game.revision,
    requestId: crypto.randomUUID(),
    action,
    text,
  });
  // Keep model replies outside the HTTP request, even on retries and overlapping turns.
  const order = (text, ...steps) => ({ ...request(text), steps });
  async function send({ steps = [], ...body }, status = 200) {
    const handle = gameHandler({
      ...settings,
      master: (reserve, history, diagnose) => {
        const gm = typeof steps[0] === "function"
          ? { converse: steps[0] }
          : steps.length ? operations(...steps) : {};
        if (master) return master(reserve, history, diagnose, gm);
        if (!observe || !gm.converse) return gm;
        return {
          async converse(input, perform) {
            await observe(input, history);
            return gm.converse(input, perform);
          },
        };
      },
    });
    const response = await handle(
      new Request(origin + "/api/game", {
        method: "POST",
        headers: { origin, cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
    );
    const data = await response.json();
    assert.equal(response.status, status, JSON.stringify({ body, error: data.error }));
    const header = response.headers.get("set-cookie");
    if (header) {
      assert.match(header, /HttpOnly; SameSite=Strict; Path=\/; Max-Age=2592000; Secure/);
      cookie = header.split(";")[0];
    }
    if (data.runId) {
      assert.equal(Object.hasOwn(data, "safePoint"), false);
      game = data;
    }
    return data;
  }
  return {
    request,
    order,
    send,
    start: (storyId, playerName) => send({ action: "start", storyId, playerName }),
    move: (...turn) => send(order(...turn)),
    control: (action) => send(request("", action)),
    get cookie() {
      return cookie;
    },
    set cookie(value) {
      cookie = value;
    },
  };
}

async function undoTo(a, ...previous) {
  for (const expected of previous) {
    const back = await a.control("undo");
    assert.deepEqual(back.scene, expected.scene);
    assert.deepEqual(back.transcript, expected.transcript);
    assert.equal(back.undoCount, expected.undoCount);
  }
}

test("a callable draft commits once across a lost reply, and expires as a unit", async () => {
  let time = 100;
  let calls = 0;
  let expire = false;
  const settings = {
    adventures: [starter],
    store: memoryStore(),
    mode: "live",
    invitation: "test",
    maxCalls: 15,
    now: () => time,
    master: (reserve, history) =>
      callable({
        reserve,
        history,
        direct: async (body) => {
          calls++;
          const wire = JSON.parse(body);
          const index = (wire.contents.length - 1) / 2;
          if (expire && index === 1) time += 36_000;
          const part =
            index === 2
              ? { text: "Through the gate, into the garden." }
              : {
                  functionCall: {
                    name: "attempt_action",
                    args: index === 0 ? { verb: "open", targetId: "gate" } : { verb: "move", targetId: "south" },
                  },
                };
          return Response.json({
            candidates: [{ finishReason: "STOP", content: { role: "model", parts: [part] } }],
          });
        },
      }),
  };
  const a = client(settings),
    b = client(settings);
  const launch = { action: "start", storyId: starter.id, invite: "test" };
  const original = await a.send(launch);
  await b.send(launch);
  const command = a.request("open gate and go south");
  const reached = await a.send(command);
  assert.equal(reached.scene.location, "Garden");
  assert.deepEqual(await a.send(command), reached);
  assert.equal(calls, 3);
  assert.equal(reached.transcript.length, 1);
  await a.send({ ...command, requestId: crypto.randomUUID() }, 409);
  assert.deepEqual((await b.send(launch)).scene, original.scene);
  assert.deepEqual((await a.control("undo")).scene, original.scene);
  expire = true;
  await a.send(a.request("open gate and go south"), 409);
  assert.equal(calls, 5);
  assert.deepEqual((await a.send(launch)).scene, original.scene);
});

test("a shelf pickup survives a callable timeout with one replayable receipt and one undo", async () => {
  const adventure = bridge();
  let useCallable = false;
  let calls = 0;
  const game = client({
    adventures: [adventure],
    mode: "live",
    invitation: "test",
    maxCalls: 10,
    master: (reserve, history, _diagnose, gm) =>
      useCallable
        ? callable({
            reserve,
            history,
            retryInterpretation: true,
            direct: async () => {
              if (++calls > 1) throw new DOMException("synthetic timeout", "TimeoutError");
              const parts = [
                { functionCall: { name: "attempt_action", args: { verb: "take", targetId: "potion" } } },
              ];
              return Response.json({
                candidates: [{ finishReason: "STOP", content: { role: "model", parts } }],
              });
            },
          })
        : gm,
  });
  await game.send({ action: "start", storyId: adventure.id, invite: "test" });
  await game.move("take meat", action("take", "meat"));
  await game.move("feed the dog", action("feed", "dog", { parameters: { item: "meat" } }));
  await game.move("north");
  const before = await game.move("examine potion", action("examine", "potion"));
  useCallable = true;

  const command = game.request("Down the strength potion");
  const partial = await game.send(command);
  assert.equal(partial.revision, before.revision + 1);
  // Drinking the one dose would change this label to "Red bottle (empty)".
  assert.deepEqual(partial.scene.inventory, ["Red bottle"]);
  assert.equal(partial.transcript.length, before.transcript.length + 1);
  const { reply } = partial.transcript.at(-1);
  assert.match(reply, /take the red bottle/i);
  assert.doesNotMatch(reply, /drain|strength surges|empty/i);
  assert.equal(calls, 2);

  assert.deepEqual(await game.send(command), partial);
  assert.equal(calls, 2);
  const undone = await game.control("undo");
  assert.deepEqual(undone.scene, before.scene);
  assert.deepEqual(undone.transcript, before.transcript);
  await game.send(command, 409);
  assert.equal(calls, 2);
});

test("a spoiled sheet belongs to the attempt, survives a retry and rolls back on undo", async () => {
  const a = client({ adventures: [proof] });
  const start = await a.start(proof.id);
  const inspect = action("examine", "press");
  const show = async () => (await a.move("check the counter", inspect)).transcript.at(-1).reply;
  const attempt = a.order("pull the lever", action("print", "press"));
  const failed = await a.send(attempt);
  assert.match(failed.transcript.at(-1).reply, /blank sheet/i);
  assert.match(failed.transcript.at(-1).reply, /1\/99 spoiled/);
  assert.match(failed.scene.description, /1\/99 spoiled/);
  assert.deepEqual(await a.send(attempt), failed);
  const undone = await a.control("undo");
  assert.deepEqual(undone.scene, start.scene);
  assert.match(await show(), /0\/99 spoiled/);
  await a.move("try again", action("print", "press"));
  assert.match(await show(), /1\/99 spoiled/);
});

test("a retry and a single undo preserve the link between the dose and player strength", async () => {
  const story = bridge();
  const a = client({ adventures: [story] });
  await a.start(story.id);
  await a.move("take meat", action("take", "meat"));
  await a.move("feed the dog", action("feed", "dog", { parameters: { item: "meat" } }));
  await a.move("north");
  const before = await a.move("take potion", action("take", "potion"));
  const drink = a.order("drink it", action("drink", "potion"));
  const after = await a.send(drink);
  assert.deepEqual(after.scene.inventory, ["Red bottle (empty)"]);
  assert.deepEqual(await a.send(drink), after);
  const undone = await a.control("undo");
  assert.deepEqual(undone.scene, before.scene);
  assert.deepEqual(undone.transcript, before.transcript);
  const refused = await a.move("lift the boulder", action("take", "boulder"));
  assert.match(refused.transcript.at(-1).reply, /lack the strength/);
  await a.move("drink it", action("drink", "potion"));
  const lifted = await a.move("lift the boulder", action("take", "boulder"));
  assert.ok(lifted.scene.inventory.some(item => /boulder/i.test(item)));
});

test("a named save restores both the bench and the loose token after a trip to the platform", async () => {
  const a = client();
  await a.start(tram);
  await a.move("sit on the bench", sit);
  await a.move("take the token", take);
  const checkpoint = await a.move("drop it here", drop);
  assert.equal(checkpoint.scene.location, "Waiting room · Wooden bench");
  const saved = await a.send({ ...a.request("", "save"), saveName: "Bench" });
  assert.equal(saved.saves[0].location, checkpoint.scene.location);
  await a.move("stand up", action("move", "stand"));
  assert.deepEqual((await a.move("take it", take)).scene.inventory, ["Brass token"]);
  await a.move("east");
  const restored = await a.send({ ...a.request("", "restore"), saveName: "Bench" });
  assert.deepEqual(restored.scene, checkpoint.scene);
  assert.deepEqual(restored.transcript, checkpoint.transcript);
  const leave = a.order("take the token and go east", take, east);
  const platform = await a.send(leave);
  assert.equal(platform.scene.location, "Platform");
  assert.deepEqual(platform.scene.inventory, ["Brass token"]);
  assert.deepEqual(await a.send(leave), platform);
  assert.deepEqual((await a.control("undo")).scene, checkpoint.scene);
});

test("undo restores the token hiding place only when it reverses the original pickup", async () => {
  const a = client();
  const start = await a.start(tram);
  assert.match(start.scene.description, /beneath the bench/);
  const held = await a.move("take it", take);
  assert.doesNotMatch(held.scene.description, /beneath the bench/);
  const floor = await a.move("put it back down", drop);
  assert.match(floor.scene.description, /brass token on the floor/);
  assert.doesNotMatch(floor.scene.description, /beneath the bench/);
  assert.deepEqual((await a.control("undo")).scene, held.scene);
  assert.deepEqual((await a.control("undo")).scene, start.scene);
});

test("a defeat preserves the exact ending and adds one undo without a save", async () => {
  const story = structuredClone(starter);
  const text = "Boom! The wind carries the gate away.";
  story.endings = [{ outcome: "lose", after: "open", text }];
  story.interactions[0].effect.firstUse = { text: "Boom!", interrupt: true };
  const a = client({ adventures: [story] });
  await a.start(story.id);
  const before = await a.move("Get kite", action("take", "kite"));
  const loss = await a.move("Open gate", action("open", "gate"));
  assert.equal(loss.scene.lost, true);
  assert.equal(loss.scene.description, text);
  assert.ok(loss.transcript.at(-1).reply.endsWith(text));
  assert.equal(loss.transcript.at(-1).reply.split("Boom!").length, 2);
  assert.equal(loss.undoCount, before.undoCount + 1);
  assert.deepEqual(loss.saves, []);
  await a.send(a.request("", "restore"), 400);
  assert.deepEqual(await a.start(story.id), loss);
  await undoTo(a, before);
});

test("a compound discovery victory survives retry, undo and a return to the start", async () => {
  const story = structuredClone(starter);
  story.objects[1].discovery = [{ text: "An old crest." }];
  story.endings = [{ if: { known: "gate" }, outcome: "win", text: "Case closed.", points: 7 }];
  const a = client({ adventures: [story] });
  const before = await a.start(story.id);
  const request = a.order("Look, examine the gate, then get the kite", look, action("examine", "gate"), action("take", "kite"));
  const end = await a.send(request);
  assert.equal(end.scene.won, true);
  assert.equal(end.scene.score, 7);
  assert.deepEqual(end.scene.inventory, []);
  assert.deepEqual(await a.send(request), end);
  assert.equal(end.undoCount, 1);
  assert.deepEqual(end.saves, []);
  await undoTo(a, before);
  await a.move("Inspect the gate", action("examine", "gate"));
  const reset = await a.control("restoreStart");
  assert.deepEqual(reset.scene, before.scene);
  assert.deepEqual(reset.transcript, before.transcript);
  assert.equal(reset.canUndo, false);
});

test("only authored transfers can lose a fare, defeat the player or leave a viable alternative", async () => {
  for (const variant of ["ledge", "alternate", "fatal"]) {
    const story = ravine(variant);
    const a = client({ adventures: [story] });
    await a.start(story.id);
    await a.move("take token", take);
    await a.move("east");
    const before = await a.move("read box", readBox);
    const request = a.order("Throw the token over the railing into the ravine.", toss);
    const after = await a.send(request);
    assert.deepEqual(after.scene.inventory, [], after.transcript.at(-1).reply);
    assert.equal(!!after.scene.lost, variant === "fatal");
    assert.equal(after.undoCount, before.undoCount + 1);
    assert.deepEqual(after.saves, []);
    assert.deepEqual(await a.send(request), after);
    if (variant === "ledge") {
      assert.match((await a.move("down")).scene.description, /brass token/i);
      await a.move("take token", take);
      await a.move("up");
      assert.ok((await a.move("pay then ring twice and board", pay, twice, boardTram)).scene.won);
      continue;
    }
    if (variant === "alternate") {
      assert.match(after.scene.description, /footpath/);
      assert.equal(after.scene.objective, 'Get home from the tram station');
      assert.ok((await a.move("walk home", action("walk", "ravine"))).scene.won);
      continue;
    }
    assert.match(after.scene.description, /only fare/);
    await undoTo(a, before);
    await a.move("throw the token into the ravine", toss);
    await a.send(a.request("", "restore"), 400);
    await undoTo(a, before);
  }
});

test("a story can change covers without changing the game or accepting external styles", async () => {
  const adventures = structuredClone(privateStories);
  const story = adventures.find((s) => s.id === cave);
  const start = initialState(story);
  const player = client({ adventures });
  const entry = async () => (await player.send(catalog)).stories.find((s) => s.id === cave);
  assert.equal((await entry()).theme, "lantern");
  assert.equal((await player.start(cave)).theme, "lantern");
  const lamp = await player.move("take lamp", takeLamp);
  story.theme = "railway";
  assert.equal((await entry()).theme, "railway");
  assert.deepEqual(await player.send({ action: "start", storyId: cave, theme: "lantern" }), {
    ...lamp,
    theme: "railway",
  });
  delete story.theme;
  assert.equal((await player.start(cave)).theme, undefined);
  assert.deepEqual(initialState(story), start);
  for (const theme of ["unknown", "https://example.org/style.css", { color: "red" }]) {
    assert.throws(() => initialState({ ...story, theme }), /theme/);
  }
});

for (const version of [22, starter.formatVersion - 1]) {
  test(`format ${version} retries and bookmarks cannot resume a format ${starter.formatVersion} adventure`, async () => {
    const story = structuredClone(starter);
    const store = memoryStore();
    let key;
    const a = client({ adventures: [story], store: { ...store, update: (id, fn) => store.update(key = id, fn) } });
    await a.start(story.id);
    const retry = a.order("look around", look);
    await a.send(retry);
    await a.send({ ...a.request("", "save"), saveName: "Original" });
    const restore = { ...a.request("", "restore"), saveName: "Original" };
    await store.update(key, guest => {
      guest.runs[0].definition = JSON.stringify([story.id, version, story.contentVersion]);
      return { value: guest };
    });
    await a.send(retry, 410);
    await a.send(restore, 410);
    assert.equal((await a.start(story.id)).revision, 0);
  });
}

test("guest isolation, per-story versions, rolling expiry and no hidden catalog content", async () => {
  let time = 1;
  const now = () => time;
  const adventures = structuredClone(privateStories);
  const settings = { now, store: memoryStore(now), adventures };
  const a = client(settings),
    b = client(settings);
  assert.deepEqual((await a.send(catalog)).stories.map((s) => s.id).sort(), ["customs-shed", "night-ferry", cave, tram, "toll-bridge"]);
  await a.send({ action: "start", storyId: "../unlisted" }, 404);
  await a.send({ action: "start", storyId: cave, playerName: "x".repeat(33) }, 400);
  await a.start(cave, "Pip");
  const lamp = await a.move("take lamp", takeLamp);
  const guessed = a.order("look", look);
  await a.start(tram, "Rue");
  const seated = await a.move("sit on bench", sit);
  assert.deepEqual(await a.start(cave), lamp);
  const books = await a.send(catalog);
  assert.equal(books.stories.find((s) => s.id === tram).saved.playerName, "Rue");
  assert.doesNotMatch(
    JSON.stringify(books),
    /two short|two rings|properties|positions|transcript|lever|vault|receipts/i,
  );
  assert.ok((await b.send(catalog)).stories.every((s) => !s.saved));
  await b.send(guessed, 409);
  adventures.find((s) => s.id === cave).contentVersion++;
  const changed = (await a.send(catalog)).stories.find((s) => s.id === cave);
  assert.equal(changed.updated, true);
  assert.equal(changed.saved, undefined);
  await a.send(guessed, 410);
  assert.equal((await a.start(cave)).revision, 0);
  assert.deepEqual(await a.start(tram), seated);
  time += SESSION_TTL_MS - 1;
  assert.deepEqual(await a.start(tram), seated);
  time += 100;
  assert.ok((await a.send(catalog)).stories.some((s) => s.saved));
  time += SESSION_TTL_MS;
  await a.send(a.order("look", look), 401);
  assert.ok((await a.send(catalog)).stories.every((s) => !s.saved));
});

test("reopening a migrated disk database restores both games, the two-sided shortcut and a pending choice", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "adventure-"));
  let db;
  t.after(async () => {
    await db?.close();
    await rm(dir, { recursive: true, force: true });
  });
  db = await localDatabase(dir);
  await assert.rejects(localDatabase(dir), /already in use/);
  const adventures = [...privateStories, flashlight, chest];
  const a = client({ store: db.store, adventures });
  await a.start(flashlight.id);
  await a.move("take battery", action("take", "battery"));
  const inserted = await a.move("insert battery into flashlight", action("insert", "flashlight", { parameters: { item: "battery" } }));
  assert.deepEqual(inserted.scene.inventory, []);
  assert.doesNotMatch(inserted.scene.description, /latch/);
  await a.start(cave);
  let lifted;
  for (const step of pathFor("echo").slice(0, -2)) lifted = await a.move(...step);
  assert.match(lifted.scene.exits.join(" "), /up|shaft/i);
  await a.start(tram);
  await a.move("sit on bench", sit);
  await a.send({ ...a.request("", "save"), saveName: "Waiting" });
  const prompt = await a.move("take token or go east", { kind: "clarify", options: [take, east] });
  assert.match(prompt.transcript.at(-1).reply, /1\./);
  const cookie = a.cookie;
  await db.close();
  db = undefined;
  // A fresh Node process must see the same saved run without any in-memory cache.
  const reopened = execFileSync(
    process.execPath,
    [
      "--input-type=module",
      "-e",
      `
    import { localDatabase } from "./scripts/classic/local-database.mjs";
    import { gameHandler } from "./backend/classic/game-api.ts";
    import { privateStories } from "./backend/classic/private-stories.ts";
    const db = await localDatabase(process.argv[1]);
    try {
      const origin = "https://test.example";
      const handle = gameHandler({ origin, mode: "local", store: db.store, adventures: privateStories, master: () => ({}) });
      const result = await handle(new Request(origin + "/api/game", {
        method: "POST", headers: {origin, cookie: process.argv[2], "content-type": "application/json"},
        body: JSON.stringify({action: "start", storyId: process.argv[3]}),
      }));
      process.stdout.write(await result.text());
    } finally {
      await db.close();
    }
  `,
      dir,
      cookie,
      cave,
    ],
    { encoding: "utf8", timeout: 30000 },
  );
  assert.deepEqual(JSON.parse(reopened), lifted);
  db = await localDatabase(dir);
  const b = client({ store: db.store, adventures });
  b.cookie = cookie;
  assert.deepEqual(await b.start(flashlight.id), inserted);
  assert.deepEqual((await b.control("undo")).scene.inventory, ["Battery"]);
  await b.move("insert battery", action("insert", "flashlight", { parameters: { item: "battery" } }));
  assert.match((await b.move("turn on flashlight", action("on", "flashlight"))).scene.description, /latch/);
  await b.move("where am I?", describeLocation);
  assert.deepEqual((await b.control("undo")).scene, inserted.scene);
  await b.move("turn on flashlight", action("on", "flashlight"));
  assert.doesNotMatch((await b.move("remove battery", action("remove", "flashlight"))).scene.description, /latch/);
  assert.match((await b.start(chest.id)).scene.description, /latch/);
  const dark = await b.move("close chest", action("close", "chest"));
  assert.doesNotMatch(dark.scene.description, /latch/);
  assert.match((await b.move("light lamp", light)).scene.description, /latch/);
  assert.deepEqual((await b.control("undo")).scene, dark.scene);
  assert.deepEqual(await b.start(tram), prompt);
  assert.equal(prompt.saves[0].name, "Waiting");
  assert.deepEqual((await b.move("1")).scene.inventory, ["Brass token"]);
  const seated = await b.control("undo");
  assert.equal(seated.transcript.length, 1);
  assert.match((await b.move("where am I?", describeLocation)).transcript.at(-1).reply, /Waiting room · Wooden bench/);
  assert.deepEqual(await b.start(cave), lifted);
  const closed = await b.control("undo");
  assert.doesNotMatch(closed.scene.exits.join(" "), /up|shaft/i);
  await b.move("pull release", pull);
  const returned = await b.move("climb shaft", up);
  assert.equal(returned.scene.location, "Survey hut");
  assert.equal(returned.scene.won, false);
  const back = await b.control("undo");
  assert.deepEqual(back.scene, lifted.scene);
  assert.deepEqual(back.transcript, lifted.transcript);
  assert.ok(back.canUndo && back.undoCount > 0);
  assert.deepEqual((await b.move("climb shaft", up)).scene, returned.scene);
  assert.equal((await b.move("sign register", sign)).scene.won, true);
});

test("undo discards abandoned discoveries, model context and receipts without spending calls", async () => {
  const logs = [];
  const a = client({
    observe: (input, history) => logs.push({ input, history }),
  });
  await a.start(tram, "Sam");
  for (const step of [["take token", take], ["east"], ["pay", pay], ["ring", ring]]) await a.move(...step);
  const inspect = a.order("examine bell", action("examine", "bell"));
  assert.match((await a.send(inspect)).transcript.at(-1).reply, /glint/);
  const undo = a.request("", "undo");
  const rewind = await a.send(undo);
  assert.equal(rewind.revision, 6);
  assert.equal(rewind.transcript.length, 4);
  assert.deepEqual(await a.send(undo), rewind);
  await a.send(inspect, 409);
  assert.equal(logs.length, 4);
  assert.match((await a.move("examine bell", action("examine", "bell"))).transcript.at(-1).reply, /glint/);
  await a.move("read the box", readBox);
  await a.move("where am I?", describeLocation);
  await a.control("undo");
  await a.move("look", look);
  assert.equal(logs.at(-1).input.briefing.playerName, "Sam");
  assert.doesNotMatch(JSON.stringify(logs.at(-1)), /One fare\. Two rings\.|read the box/);
  assert.equal((await a.control("undo")).transcript.length, 4);
});

test("late model replies cannot overwrite undo or a reclaimed reservation", async () => {
  for (const action of ["undo", "reclaim"]) {
    let time = 1;
    let calls = 0;
    const entered = Promise.withResolvers(),
      gate = Promise.withResolvers();
    const a = client({
      now: () => time,
      async observe() {
        if (++calls === 2) {
          entered.resolve();
          await gate.promise;
        }
      },
    });
    await a.start(tram);
    await a.move("take token", take);
    const early = a.send(a.order("go east", east), 409);
    await entered.promise;
    time += action === "reclaim" ? 36_000 : 0;
    const expected = action === "reclaim" ? await a.move("drop token", drop) : await a.control("undo");
    gate.resolve();
    await early;
    assert.deepEqual(await a.start(tram), expected);
  }
});

test("a retry after the visible window rolls still returns the exact original transcript", async () => {
  const a = client();
  await a.start(tram);
  for (let i = 0; i < 79; i++) await a.move("look", look);
  const takeRequest = a.order("take token", take);
  const original = await a.send(takeRequest);
  for (let i = 0; i < 79; i++) await a.move("look", look);
  assert.deepEqual(await a.send(takeRequest), original);
  const active = await a.start(tram);
  assert.equal(active.revision, 159);
  await a.move("look", look);
  await a.send(takeRequest, 409);
});

test("bookmarks preserve a branch across restart, isolate guests and never spend model calls", async () => {
  let calls = 0;
  const store = memoryStore();
  const a = client({ store, master: (_reserve, _history, _diagnose, gm) => { calls++; return gm; } });
  const b = client({ store });
  await a.start(tram, "Rose");
  const first = await a.move("take token", take);
  const save = { ...a.request("", "save"), saveName: " Fare " };
  const saved = await a.send(save);
  assert.deepEqual(saved.saves, [{ name: "Fare", location: first.scene.location, turn: 1 }]);
  assert.deepEqual(await a.send(save), saved);
  await a.send({ ...save, saveName: "Other" }, 409);
  await a.send({ ...a.request("", "save"), saveName: "FARE" }, 400);
  await a.send(a.request("", "restore"), 400);
  await a.send({ ...a.request("", "restore"), saveName: "" }, 400);
  assert.deepEqual(await a.start(tram), saved);
  for (const saveName of ["\u200b", "\ud800", "X".repeat(33)])
    await a.send({ ...a.request("", "save"), saveName }, 400);
  await b.start(tram);
  await b.send({ ...b.request("", "restore"), saveName: "Fare" }, 400);
  await a.start(cave);
  await a.send({ ...a.request("", "restore"), saveName: "Fare" }, 400);
  await a.start(tram);
  assert.equal(calls, 1);
  const at = await a.move("east");
  const replace = { ...a.request("", "save"), saveName: "fare", overwrite: true };
  const updated = await a.send(replace);
  assert.equal(updated.saves.length, 1);
  assert.equal(updated.saves[0].turn, 2);
  assert.deepEqual(await a.send(save), saved);
  await a.start(tram);
  for (const name of ["B", "C", "D", "E"])
    await a.send({ ...a.request("", "save"), saveName: name });
  await a.send({ ...a.request("", "save"), saveName: "F" }, 400);
  const fresh = await a.send({ ...a.request("", "restart"), playerName: "Gray" });
  assert.equal(fresh.saves.length, 5);
  const restore = { ...a.request("", "restore"), saveName: "FARE" };
  const recovered = await a.send(restore);
  assert.deepEqual(recovered.transcript, at.transcript);
  assert.deepEqual(recovered.scene, at.scene);
  assert.equal(recovered.playerName, "Rose");
  assert.equal(recovered.undoCount, 0);
  assert.deepEqual(await a.send(restore), recovered);
  await a.send(replace, 409);
  assert.equal((await a.control("restoreStart")).transcript.length, 0);
  assert.equal(calls, 2);
});

test("after restoring a named save, the latest 40 meaningful commands can be undone across resume", async () => {
  const a = client();
  await a.start(tram);
  for (let i = 0; i < 82; i++) await a.move("inv");
  const long = await a.move("take token", take);
  await a.send({ ...a.request("", "save"), saveName: "Long" });
  await a.control("restart");
  const restored = await a.send({ ...a.request("", "restore"), saveName: "Long" });
  assert.equal(restored.offset, long.offset);
  assert.deepEqual(restored.transcript, long.transcript);
  assert.equal(restored.undoCount, 0);
  const moves = [];
  for (let i = 0; i < 42; i++) {
    const move = await a.move(i % 2 ? "west" : "east");
    assert.equal(move.undoCount, Math.min(i + 1, 40));
    moves.push(move);
  }
  const last = await a.move("journal");
  assert.equal(last.undoCount, 40);
  assert.deepEqual(await a.start(tram), last);
  for (let i = 39; i >= 0; i--) {
    const current = await a.control("undo");
    assert.equal(current.undoCount, i);
    assert.equal(current.canUndo, i > 0);
    const expected = moves[i + 1];
    assert.deepEqual(current.scene, expected.scene);
    assert.deepEqual(current.transcript, expected.transcript);
    assert.equal(current.offset, expected.offset);
  }
  await a.send(a.request("", "undo"), 400);
  assert.deepEqual((await a.start(tram)).transcript, moves[1].transcript);
});

test("a named save mid-order restores the clarification and its original undo boundary", async () => {
  const a = client();
  await a.start(tram);
  await a.move("take token", take);
  const platform = await a.move("east");
  await a.move("pay and examine", pay, action("examine"));
  await a.send({ ...a.request("", "save"), saveName: "Which" });
  await a.control("restart");
  for (const cancel of [false, true]) {
    const pending = await a.send({ ...a.request("", "restore"), saveName: "Which" });
    assert.equal(pending.undoCount, 1);
    // An unanswered detail has no numbered choices to cancel. Acknowledge it without a write.
    if (cancel) await a.move("cancel", async () => "All right.");
    const original = await a.control("undo");
    assert.deepEqual(original.scene, platform.scene);
    assert.equal(original.undoCount, 0);
  }
  await a.send({ ...a.request("", "restore"), saveName: "Which" });
  await a.move("journal");
  await a.move("read box", readBox);
  const before = await a.control("undo");
  assert.deepEqual(before.scene, platform.scene);
  assert.deepEqual(before.transcript, platform.transcript);
  assert.equal(before.undoCount, 0);
});

test("long sessions roll forward and can still win or recover a distant undo point", async () => {
  const a = client();
  await a.start(tram);
  await a.move("take token", take);
  for (let i = 0; i < 83; i++) await a.move("look", look);
  const long = await a.start(tram);
  assert.equal(long.offset, 4);
  assert.equal(long.transcript.length, 80);
  assert.equal((await a.control("undo")).transcript.length, 0);
  for (const step of [["take token", take], ["east"], ["pay", pay], ["ring twice", twice]]) await a.move(...step);
  assert.equal((await a.move("board", boardTram)).scene.won, true);
});

test("hints and acquired knowledge survive resume and rewind with the command that earned them", async () => {
  const calls = [];
  const hint = id => id === "apply-pattern"
    ? { nudge: "Recall the echo.", clue: "Use its rhythm.", solution: "Tap twice quickly and once slowly." }
    : { nudge: "Think about sound.", clue: "Listen for an echo.", solution: "Call on the ledge." };
  let writes = 0;
  const a = client({
    master: (_reserve, history, _diagnose, gm) => ({
      ...(gm.converse && { converse(input, perform) {
        calls.push({ input, history });
        return gm.converse(input, perform);
      }}),
      async writeHint({ level, discoveries }) {
        writes++;
        const text = hint(discoveries.some(d => /two short notes/i.test(d)) ? "apply-pattern" : "find-pattern")[level];
        return { kind: level, text };
      },
    }),
  });
  const before = await a.start(cave);
  const lines = (result) => result.transcript.at(-1).reply;
  const unseen = hint("apply-pattern");
  assert.ok(!JSON.stringify(before).includes(unseen.solution));
  for (const step of vaultPath) await a.move(...step);
  const nudge = a.request("hint?");
  const first = await a.send(nudge);
  assert.ok(lines(first).includes(hint("find-pattern").nudge));
  assert.ok(!JSON.stringify(first).includes(hint("find-pattern").clue));
  assert.deepEqual(await a.send(nudge), first);
  await a.start(tram);
  assert.ok(!lines(await a.move("journal")).includes(hint("find-pattern").nudge));
  assert.deepEqual(await a.start(cave), first);
  const next = await a.move("hint");
  assert.match(lines(next), /HINT SOLUTION/i);
  assert.ok(!JSON.stringify(next).includes(hint("find-pattern").solution));
  await a.move("hint cancel");
  const denied = await a.move("hint solution");
  assert.ok(!JSON.stringify(denied).includes(hint("find-pattern").solution));
  for (const text of ["journal", "exits", "goals"]) await a.move(text);
  assert.equal(calls.length, 3);
  assert.deepEqual((await a.control("undo")).scene.location, "Stonewing roost");
  assert.ok(!lines(await a.move("journal")).includes(hint("find-pattern").nudge));
  await a.send(nudge, 409);
  for (const step of [["west"], ["shout", shout], ["east"], ["wait", wait]]) await a.move(...step);
  assert.match(lines(await a.move("journal")), /two short notes/);
  await a.move("east");
  assert.ok(lines(await a.move("hint")).includes(unseen.nudge));
  await a.move("hint");
  const offered = await a.start(cave);
  const accept = a.request("HINT SOLUTION");
  const answer = await a.send(accept);
  assert.ok(lines(answer).includes(unseen.solution));
  assert.deepEqual(answer.scene, offered.scene);
  assert.deepEqual(await a.send(accept), answer);
  assert.equal(writes, 5);
  assert.ok(lines(await a.move("journal")).includes(unseen.solution));
  assert.equal(calls.length, 5);
  await a.control("undo");
  await a.move("look", look);
  assert.ok(!JSON.stringify(calls.at(-1)).includes(unseen.solution));
  const restarted = await a.control("restart");
  assert.equal(restarted.transcript.length, 0);
  assert.doesNotMatch(lines(await a.move("journal")), /two short|twice quickly/i);
});

test("advice during a clarification preserves the choice and does not leak across its undo", async () => {
  const a = client();
  await a.start(tram);
  await a.move("get token", take);
  await a.move("east");
  const original = await a.move("pay or board", choice);
  assert.match(original.transcript.at(-1).reply, /1\. Signal box.*2\. Last tram/);
  for (const command of ["hint", "hint", "hint cancel", "journal"]) await a.move(command);
  const paid = await a.move("first");
  assert.deepEqual(paid.scene.inventory, []);
  const undone = await a.control("undo");
  assert.deepEqual(undone.scene.inventory, ["Brass token"]);
  assert.equal(undone.transcript.length, 2);
  assert.doesNotMatch((await a.move("journal")).transcript.at(-1).reply, /mechanism|platform slot/i);
});

test("a lost reply cannot advance advice twice or count the same unsuccessful attempt again", async () => {
  const a = client();
  await a.start(cave);
  for (const step of vaultPath) await a.move(...step);
  const request = a.order("sing one long note", wrongBeat);
  const first = await a.send(request);
  assert.deepEqual(await a.send(request), first);
  const last = async (...step) => (await a.move(...step)).transcript.at(-1).reply;
  assert.doesNotMatch(await last("sing one long note", wrongBeat), /hint/i);
  assert.doesNotMatch(await last("tap a rhythm", tap), /hint/i);
  assert.match(await last("sing one long note", wrongBeat), /hint/i);
  assert.doesNotMatch(await last("sing one long note", wrongBeat), /hint/i);
  const won = await a.move("tap short short long", rhythm);
  assert.match(won.transcript.at(-1).reply, /iron claws fold/i);
});

test("one order has one receipt and one undo, including a compound victory", async () => {
  const a = client();
  await a.start(tram);
  await a.move("take token", take);
  await a.move("east");
  await a.move("drop token", drop);
  const before = await a.start(tram);
  const request = a.order("grab the token and put it in the slot", take, pay);
  const paid = await a.send(request);
  assert.equal(paid.revision, before.revision + 1);
  assert.equal(paid.transcript.length, before.transcript.length + 1);
  assert.deepEqual(paid.scene.inventory, []);
  assert.match(paid.transcript.at(-1).reply, /clicks free/i);
  assert.deepEqual(await a.send(request), paid);
  const back = await a.control("undo");
  assert.deepEqual(back.scene, before.scene);
  assert.deepEqual(back.transcript, before.transcript);
  await a.send(request, 409);
  const holding = await a.move("take token", take);
  const won = await a.move("pay then ring twice and board", pay, twice, boardTram);
  assert.equal(won.scene.won, true);
  await a.start(cave);
  assert.deepEqual(await a.start(tram), won);
  assert.equal(won.undoCount, holding.undoCount + 1);
  assert.deepEqual(won.saves, []);
  await undoTo(a, holding);
});

test("a last-step failure preserves progress, but a first-step failure preserves the earlier undo", async () => {
  const a = client();
  await a.start(tram);
  const waiting = await a.move("take token", take);
  const ready = await a.move("east");
  const paid = await a.move("pay and board", pay, boardTram);
  assert.equal(paid.scene.won, false);
  assert.deepEqual(paid.scene.inventory, []);
  assert.match(paid.transcript.at(-1).reply, /across the ravine/i);
  assert.deepEqual((await a.control("undo")).scene, ready.scene);
  await a.move("west");
  const platform = await a.move("east");
  const blocked = await a.move("ring and pay", ring, pay);
  assert.deepEqual(blocked.scene, platform.scene);
  assert.deepEqual((await a.control("undo")).scene, waiting.scene);
});

test("discoveries made before travel or an interruption rewind as one command", async () => {
  const a = client();
  const start = await a.start(cave);
  const lit = await a.move("take lamp and light it", takeLamp, light);
  assert.deepEqual(lit.scene.inventory, ["Brass lamp (lit, 19/20 fuel)"]);
  assert.deepEqual((await a.control("undo")).scene, start.scene);
  await a.move("take lamp and light it", takeLamp, light);
  const studied = await a.move("hold notebook up to the lamp then go east", backlight, east);
  assert.equal(studied.scene.location, "Drip ledge");
  assert.match((await a.move("journal")).transcript.at(-1).reply, /pinpricks/);
  assert.deepEqual((await a.control("undo")).scene, lit.scene);
  assert.doesNotMatch((await a.move("journal")).transcript.at(-1).reply, /pinpricks/);
  const hut = await a.start(cave);
  const paused = await a.move("go east and examine the waterfall", east, action("examine"));
  assert.equal(paused.scene.location, "Drip ledge");
  assert.deepEqual((await a.control("undo")).transcript, hut.transcript);
});

test("a choice during a move keeps the original undo through answering or canceling", async () => {
  for (const answer of [undefined, "first", "cancel"]) {
    const a = client();
    await a.start(tram);
    await a.move("take token", take);
    await a.move("east");
    const before = await a.move("drop token", drop);
    const asked = await a.move("take token and use it", take, choice);
    assert.match(asked.transcript.at(-1).reply, /1\. Signal box.*2\. Last tram/);
    assert.deepEqual(asked.scene.inventory, ["Brass token"]);
    assert.deepEqual(await a.start(tram), asked);
    await a.move("journal");
    if (answer) {
      const chosen = await a.move(answer);
      assert.deepEqual(chosen.scene.inventory, answer === "first" ? [] : ["Brass token"]);
    }
    const back = await a.control("undo");
    assert.deepEqual(back.scene, before.scene);
    assert.deepEqual(back.transcript, before.transcript);
  }
});

test("answering a missing detail shares the order's undo, a new instruction gets its own", async () => {
  const a = client();
  await a.start(cave);
  for (const step of vaultPath) await a.move(...step);
  const vault = await a.start(cave);
  const asked = await a.move("pull lever and tap", pull, tap);
  assert.match(asked.scene.exits.join(" "), /shaft/i);
  assert.match(asked.transcript.at(-1).reply, /rhythm/);
  await a.move("journal");
  const solved = await a.move("short short long", rhythm);
  assert.match(solved.transcript.at(-1).reply, /claws fold/i);
  const back = await a.control("undo");
  assert.deepEqual(back.transcript, vault.transcript);
  assert.deepEqual(back.scene, vault.scene);

  await a.start(tram);
  await a.move("take token", take);
  const platform = await a.move("go east and examine the bell", east, action("examine", "bell"));
  assert.equal(platform.scene.location, "Platform");
  await a.move("read box", readBox);
  assert.deepEqual((await a.control("undo")).transcript, platform.transcript);
  const pending = await a.move("pay and examine", pay, action("examine"));
  assert.match(pending.transcript.at(-1).reply, /examine/i);
  await a.move("read box", readBox);
  assert.deepEqual((await a.control("undo")).transcript, platform.transcript);
  const paid = await a.move("pay and examine", pay, action("examine"));
  await a.move("ring", ring);
  assert.deepEqual((await a.control("undo")).transcript, paid.transcript);
});

// Give the same adventure a partly filled lamp so a test can begin at a
// decision point without manufacturing a snapshot or spending artificial turns.
function expedition(start) {
  const adventures = structuredClone(privateStories);
  const story = adventures.find((s) => s.id === cave);
  story.objects.find((o) => o.id === "lamp").properties.fuel.initial = start;
  return client({ adventures });
}

test("a failed attempt costs oil and is undoable even if nothing else changed", async () => {
  const a = expedition(10);
  await a.start(cave);
  await a.move("take lamp and light it", takeLamp, light);
  await a.move("east");
  await a.move("east");
  await a.move("wait", wait);
  const vault = await a.move("east");
  assert.match(vault.scene.inventory[0], /5\/20/);
  const tapRequest = a.order("tap one long note", wrongBeat);
  const wrong = await a.send(tapRequest);
  assert.equal(wrong.revision, vault.revision + 1);
  assert.match(wrong.scene.inventory[0], /4\/20/);
  assert.equal(wrong.transcript.at(-1).reply.match(/Four units of oil left/g)?.length, 1);
  assert.deepEqual(await a.send(tapRequest), wrong);
  for (const free of [
    ["tap", tap],
    ["hint"], ["journal"], ["inv"], ["goals"],
  ])
    assert.deepEqual((await a.move(...free)).scene.inventory, wrong.scene.inventory);
  const back = await a.control("undo");
  assert.deepEqual(back.scene, vault.scene);
  assert.deepEqual(back.transcript, vault.transcript);
  for (const expected of [false, false, true]) {
    const line = (await a.move("tap one long note", wrongBeat)).transcript.at(-1).reply;
    assert.equal(/hint/i.test(line), expected);
  }
});

test("the same flask order continues or pauses by author choice, with one receipt and undo", async () => {
  for (const interrupt of [false, true]) {
    const adventures = structuredClone(privateStories);
    const supply = adventures.find((s) => s.id === cave).objects.find((o) => o.id === "lamp");
    supply.properties.fuel.initial = 7;
    supply.onPropertyChange.find((w) => w.if["lamp.fuel"].becomes === 4).interrupt = interrupt;
    const a = client({ adventures });
    await a.start(cave);
    await a.move("take lamp and light it", takeLamp, light);
    const before = await a.move("east");
    const order = a.order("take the flask and head east", takeFlask, east);
    const result = await a.send(order);
    const reply = result.transcript.at(-1).reply;
    assert.equal(result.scene.location, interrupt ? "Drip ledge" : "Stonewing roost");
    assert.match(result.scene.inventory[0], interrupt ? /4\/20/ : /3\/20/);
    assert.match(result.scene.inventory[1], /flask/i);
    assert.equal(reply.match(/Four units of oil left/g)?.length, 1);
    if (!interrupt) assert.match(reply, /Four units.*3\/20/);
    assert.equal(/rustle/i.test(reply), !interrupt);
    assert.doesNotMatch(reply, /haven't tried/i);
    assert.deepEqual(await a.send(order), result);
    assert.deepEqual(await a.start(cave), result);
    const undo = await a.control("undo");
    assert.deepEqual(undo.scene, before.scene);
    assert.deepEqual(undo.transcript, before.transcript);
  }
});

test("a discovery and advisory survive travel, a danger warning and undo", async () => {
  const a = expedition(7);
  await a.start(cave);
  await a.move("take lamp and light it", takeLamp, light);
  const ledge = await a.move("east");
  const heard = await a.move("shout and go east", shout, east);
  const line = heard.transcript.at(-1).reply;
  assert.equal(line.match(/two short notes and one long note/g)?.length, 1);
  assert.equal(line.match(/Four units of oil left/g)?.length, 1);
  assert.equal(heard.scene.location, "Stonewing roost");
  assert.match(heard.scene.inventory[0], /3\/20/);
  assert.match(line, /rustle/i);
  assert.deepEqual(await a.start(cave), heard);
  assert.match((await a.move("journal")).transcript.at(-1).reply, /two short notes/);
  assert.deepEqual((await a.control("undo")).scene, ledge.scene);
  assert.doesNotMatch((await a.move("journal")).transcript.at(-1).reply, /two short notes/);
});

test("darkness, a single flask and a hut refill survive replay and successive undos", async () => {
  const a = expedition(4);
  await a.start(cave);
  await a.move("take lamp and light it", takeLamp, light);
  const safe = await a.move("east");
  const darkness = await a.move("take flask and go east and wait", takeFlask, east, wait);
  assert.match(darkness.transcript.at(-1).reply, /One unit of oil left.*wick is dry/i);
  assert.equal(darkness.scene.location, "Stonewing roost");
  assert.doesNotMatch(darkness.scene.exits.join(" "), /vault|east/i);
  assert.match(darkness.scene.description, /dark/i);
  assert.doesNotMatch(darkness.scene.description, /iron claws|release lever/i);
  assert.match(darkness.scene.inventory[0], /unlit, 0\/20/);
  const pourRequest = a.order("refill the lamp", pour);
  const fueled = await a.send(pourRequest);
  assert.match(fueled.scene.inventory[0], /unlit, 6\/20/);
  assert.match(fueled.scene.inventory[1], /empty/);
  assert.deepEqual(await a.send(pourRequest), fueled);
  assert.deepEqual((await a.control("undo")).scene, darkness.scene);
  const relit = await a.move("refill the lamp and relight it", pour, light);
  const home = await a.move("west then west", west, west);
  assert.equal(home.scene.location, "Survey hut");
  assert.match(home.scene.inventory[0], /lit, 3\/20/);
  const full = await a.move("refill the lamp", action("refill", "reservoir"));
  assert.match(full.scene.inventory[0], /lit, 19\/20/);
  assert.match(full.scene.inventory[1], /empty/);
  await undoTo(a, home, relit, darkness, safe);
});

test("capture freezes play and individual undos step back through both warnings", async () => {
  const a = client();
  await a.start(cave);
  await a.move("take lamp and light it", takeLamp, light);
  const safe = await a.move("east");
  const rustle = await a.move("shout then east then west", shout, east, west);
  assert.match(rustle.transcript.at(-1).reply, /rustle/i);
  assert.equal(rustle.scene.location, "Stonewing roost");
  assert.ok(rustle.scene.exits.includes("South to the pool"));
  assert.match(rustle.scene.description, /pool.*lamp oil/);
  const alarm = await a.move("east");
  assert.match(alarm.transcript.at(-1).reply, /screech/i);
  assert.ok(!alarm.scene.lost);
  const fatal = a.order("east then west", east, west);
  const dead = await a.send(fatal);
  assert.ok(dead.scene.lost && dead.canUndo);
  for (const step of [rustle, alarm, dead]) assert.deepEqual(step.saves, []);
  assert.deepEqual(dead.scene.exits, []);
  assert.equal(dead.scene.score, undefined);
  assert.deepEqual(await a.send(fatal), dead);
  assert.deepEqual(await a.start(cave), dead);
  assert.deepEqual(await a.move("look", look), dead);
  const back = await a.control("undo");
  assert.deepEqual(back.scene, alarm.scene);
  assert.deepEqual(back.transcript, alarm.transcript);
  await a.send(fatal, 409);
  assert.equal((await a.move("east")).scene.lost, true);
  await a.send(a.request("", "restore"), 400);
  await undoTo(a, alarm, rustle, safe);
  const journal = await a.move("journal");
  assert.doesNotMatch(journal.transcript.at(-1).reply, /two short/);
  assert.equal(journal.undoCount, safe.undoCount);
  assert.match((await a.move("east")).transcript.at(-1).reply, /rustle/i);
  assert.equal((await a.move("wait then east", wait, east)).scene.location, "Sunstone vault");
});

test("crossing between two dangers in one order leaves one undo for the whole crossing", async () => {
  const a = client();
  await a.start(cave);
  await a.move("take lamp and light it", takeLamp, light);
  const safe = await a.move("east");
  const warned = await a.move("east");
  const pool = await a.move("whistle south and south", action("whistle", "pool-mouth"), action("move", "south"));
  assert.equal(pool.scene.location, "Fossil pool");
  assert.match(pool.transcript.at(-1).reply, /rustle/i);
  assert.equal(pool.undoCount, warned.undoCount + 1);
  const alarm = await a.move("take cricket", takeCricket);
  assert.match(alarm.transcript.at(-1).reply, /screech/i);
  assert.equal((await a.move("north")).scene.location, "Fossil pool");
  await undoTo(a, alarm, pool, warned, safe);
  assert.match((await a.move("east")).transcript.at(-1).reply, /rustle/i);
});

test("a discovered goal survives departure and reopening without displacing the main goal", async () => {
  const a = client();
  const start = await a.start(cave);
  assert.equal(start.scene.optionalObjectives, undefined);
  for (const step of roost) await a.move(...step);
  const arrival = a.order("south", action("move", "south"));
  const pool = await a.send(arrival);
  assert.deepEqual(await a.send(arrival), pool);
  const goal = { text: "Bring the silver cricket back to the survey hut.", completed: false };
  assert.match(pool.transcript.at(-1).reply, /new optional objective/i);
  assert.deepEqual(pool.scene.optionalObjectives, [goal]);
  assert.equal(pool.scene.objective, start.scene.objective);
  assert.equal((await a.control("undo")).scene.optionalObjectives, undefined);
  await a.move("south", action("move", "south"));
  const left = await a.move("north");
  assert.deepEqual(left.scene.optionalObjectives, [goal]);
  assert.doesNotMatch(left.transcript.at(-1).reply, /new optional objective/i);
  assert.match(left.transcript.at(-1).reply, /rustle/i);
  assert.deepEqual(await a.start(cave), left);
  for (const command of ["journal", "goals"]) {
    const view = await a.move(command);
    assert.deepEqual(view.scene, left.scene);
    assert.ok(view.transcript.at(-1).reply.includes(goal.text));
  }
});

test("score counts delivered treasures once across retries, undo and a named save before victory", async () => {
  for (const route of ["echo", "notebook", "treasures"]) {
    const a = client();
    await a.start(cave);
    const path = pathFor(route);
    for (const step of path.slice(0, -1)) {
      const view = await a.move(...step);
      assert.equal(view.scene.score, undefined);
      if (step[1] === takeCricket) {
        await a.move("drop cricket", action("drop", "cricket", { method: "drop", destination: "here" }));
        await a.move("take cricket", takeCricket);
      }
    }
    const before = await a.send({ ...a.request("", "save"), saveName: "Before signing" });
    const last = a.order(...path.at(-1));
    const won = await a.send(last);
    assert.equal(won.scene.won, true, route);
    assert.equal(won.scene.score, route === "treasures" ? 15 : 10);
    assert.equal(won.scene.optionalObjectives?.[0].completed, route === "treasures" ? true : undefined);
    assert.match(won.transcript.at(-1).reply, route === "treasures" ? /chirp/i : /surveyor/i);
    assert.deepEqual(await a.send(last), won);
    assert.deepEqual(won.saves, before.saves);
    const restored = await a.send({ ...a.request("", "restore"), saveName: "Before signing" });
    assert.deepEqual(restored.scene, before.scene);
    assert.deepEqual(restored.transcript, before.transcript);
    assert.deepEqual((await a.move(...path.at(-1))).scene, won.scene);
    assert.deepEqual((await a.control("undo")).scene, before.scene);
  }
});

test("a repeated alarm request returns the same receipt and undo rearms it", async () => {
  const story = customs("alarm");
  const a = client({ adventures: [story] });
  const initial = await a.start(story.id);
  const command = a.order("open chest and take ruby", openChest, action("take", "ruby"));
  const interrupted = await a.send(command);
  assert.deepEqual(await a.send(command), interrupted);
  assert.equal(interrupted.transcript.length, 1);
  assert.equal(interrupted.transcript[0].reply.match(/alarm bell/gi)?.length, 1);
  assert.deepEqual(interrupted.scene.inventory, []);
  assert.deepEqual((await a.control("undo")).scene, initial.scene);
  assert.match((await a.move("open chest", openChest)).transcript.at(-1).reply, /alarm bell/i);
});

test("only a witnessed drop on the active timeline enters recent model history", async () => {
  const history = [];
  const a = client({ adventures: [starter], master: (_reserve, recent, _diagnose, gm) => {
    history.push(recent);
    return gm;
  } });
  await a.start(starter.id);
  await a.move("slide the bolt", action("open", "gate"));
  await a.move("take kite", action("take", "kite"));
  const arrival = await a.move("drop kite and go south", action("drop", "kite", { method: "drop", destination: "here" }), action("move", "south"));
  assert.equal(arrival.scene.location, "Garden");
  assert.ok(!("drops" in arrival.transcript.at(-1)));
  await a.move("look", look);
  assert.deepEqual(history.at(-1).at(-1).drops, [{ item: "Kite", location: "Dunes" }]);
  await a.control("undo");
  await a.move("look", look);
  assert.ok(history.at(-1).every((entry) => !entry.drops));
});
