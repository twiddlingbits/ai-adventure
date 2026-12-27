import assert from "node:assert/strict";
import test from "node:test";
import starter from "../../authoring/classic/templates/starter.json" with { type: "json" };
import { createClassicHandler } from "../../game-server/classic/hosted.ts";
import { memoryStore } from "../../game-server/storage/index.ts";
import { defaultModel } from "../../game-server/providers/openai.ts";

const origin = "https://games.example";
const apiKey = "private-test-key";
const catalog = { action: "catalog" };
const start = { action: "start", storyId: starter.id };
const take = { type: "function_call", name: "attempt_action", call_id: "one",
  arguments: JSON.stringify({ verb: "take", targetId: "kite" }) };
const answer = { type: "message", role: "assistant", content: [{ type: "output_text", text: "A red kite." }] };

function command(run, text) {
  return { action: "submit", text, runId: run.runId, revision: run.revision, requestId: crypto.randomUUID() };
}

function setup(t, reserve = async () => true, listings) {
  const sessions = memoryStore();
  const keys = new Set(), logs = [], calls = [], replies = [];
  t.mock.method(console, "info", line => logs.push(line));
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push({ url, options });
    return Response.json({ status: "completed", output: [replies.shift() ?? answer] });
  });
  const handle = createClassicHandler({
    origin, apiKey, adventures: [starter], reserve, listings,
    store: {
      update(key, update) { keys.add(key); return sessions.update(key, update); },
      reserveCall() { assert.fail("The private test budget cannot authorize guest play."); },
    },
  });
  const request = async (body, cookie = "", status = 200, source = origin) => {
    const response = await handle(new Request(origin + "/api/classic", {
      method: "POST", headers: { origin: source, cookie, "content-type": "application/json" },
      body: JSON.stringify(body),
    }));
    assert.equal(response.status, status);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const data = await response.json();
    assert.ok(!JSON.stringify(data).includes(apiKey));
    const header = response.headers.get("set-cookie");
    if (status === 200) assert.match(header, /^__Host-classic_guest=[a-f0-9-]{36}; HttpOnly; SameSite=Strict; Path=\/; Max-Age=2592000; Secure$/);
    else assert.equal(header, null);
    return { data, cookie: header?.split(";")[0] };
  };
  return { request, keys, logs, calls, replies };
}

test("public guests need HTTPS, the backend credential and a call guard", () => {
  const config = { origin, apiKey, adventures: [starter], store: memoryStore(), reserve: async () => true };
  for (const bad of [{ origin: "http://games.example" }, { apiKey: " " }, { reserve: undefined }]) {
    assert.throws(() => createClassicHandler({ ...config, ...bad }));
  }
});

test("Classic owns its public card and keeps gameplay text and cover bytes private", async t => {
  const listing = {
    description: "Find your kite.\n\nGet home before dark.",
    difficulty: "Easy", duration: "5 min", cover: "classic-kite.webp",
  };
  const { request, calls } = setup(t, undefined, {
    [starter.id]: { ...listing, adventure: starter, coverBytes: Buffer.from("private"), title:"Wrong", illustrated:true, video:true, sound:true },
    hidden: { description:"Unpublished" },
  });
  const { data, cookie } = await request(catalog);
  const story = { id: starter.id, title: starter.title, mode: "Classic", illustrated: false, video: false, sound: false };
  if (starter.theme) story.theme = starter.theme;
  assert.deepEqual(data.stories, [{ ...story, ...listing }]);
  const { data: game } = await request(start, cookie);
  assert.ok(game.opening.includes(starter.premise));
  const { data: resumed } = await request(catalog, cookie);
  assert.equal(resumed.stories[0].saved.runId, game.runId);
  assert.equal(resumed.stories[0].description, listing.description);
  assert.equal(calls.length, 0);
});

test("public Classic grants a fresh guest only the supplied catalog and isolates browser saves", async t => {
  const { request, keys, calls } = setup(t);
  await request(catalog, "", 403, "https://other.example");
  await request({ ...start, storyId: "unpublished" }, "", 404);
  await request({ ...start, text: "x".repeat(4096) }, "", 413);
  assert.equal(keys.size, 0);
  const guest = await request(catalog);
  assert.equal(guest.data.provider, "openai");
  assert.equal(guest.data.mode, "live");
  assert.deepEqual(guest.data.stories.map(s => s.id), [starter.id]);
  assert.equal(guest.data.stories[0].illustrated, false);
  for (const field of ["premise", "description", "difficulty", "duration", "cover"])
    assert.ok(!(field in guest.data.stories[0]));
  assert.doesNotMatch(JSON.stringify(guest.data), /gmSolution|gmVoice|interactions/);
  const { data: run } = await request(start, guest.cookie);
  const second = await request(start);
  assert.notEqual(run.runId, second.data.runId);
  assert.equal(keys.size, 2);
  for (const key of keys) assert.match(key, /^classic-[a-f0-9]{64}$/);
  const move = command(run, "collect the kite");
  await request(move, "", 401);
  await request(move, second.cookie, 409);
  await request(move, guest.cookie, 403, "https://other.example");
  for (const text of ["x".repeat(501), "input with a \u0000", "\ud800"]) {
    await request({ ...move, text }, guest.cookie, 400);
  }
  assert.deepEqual((await request(start, guest.cookie)).data, run);
  assert.equal(calls.length, 0);
});

test("every paid request needs a fresh reservation, including tool follow-ups but excluding receipt retries", async t => {
  let admitted = 0;
  const { request, logs, calls, replies } = setup(t, async () => ++admitted <= 2);
  const { cookie, data } = await request(start);
  const cmd = command(data, "pick up my privately named kite");
  replies.push(take, answer);
  const result = await request(cmd, cookie);
  assert.equal(result.data.scene.inventory.length, 1);
  assert.deepEqual(await request(cmd, cookie), result);
  await request({ ...cmd, text: "another command" }, cookie, 409);
  assert.equal(admitted, 2);
  assert.equal(calls.length, 2);
  for (const {url, options} of calls) {
    assert.equal(url, "https://api.openai.com/v1/responses");
    assert.equal(options.headers.Authorization, "Bearer " + apiKey);
    assert.equal(JSON.parse(options.body).model, defaultModel);
    assert.equal(JSON.parse(options.body).store, false);
    assert.equal(options.redirect, "error");
  }
  await request(command(result.data, "how are you?"), cookie, 429);
  assert.equal(admitted, 3);
  assert.equal(calls.length, 2);
  assert.deepEqual(await request(start, cookie), result);
  assert.ok(!logs.join("").includes(cmd.text));
  assert.ok(!logs.join("").includes(apiKey));
});

test("a failed public reservation releases the lease and preserves the last good turn", async t => {
  let attempts = 0;
  const { request, logs, calls } = setup(t, async () => {
    attempts++;
    if (attempts === 1) throw new Error(apiKey);
    return attempts === 3;
  });
  const { cookie, data } = await request(start);
  const cmd = command(data, "what is the wind like?");
  const failure = await request(cmd, cookie, 503);
  assert.equal(failure.data.category, "storage");
  await request(cmd, cookie, 429);
  assert.equal(calls.length, 0);
  assert.deepEqual((await request(start, cookie)).data, data);
  assert.equal((await request(cmd, cookie)).data.revision, 1);
  assert.equal(calls.length, 1);
  assert.ok(!logs.join("").includes(apiKey));
});

test("restarting during inference cancels the old turn before it can reserve a follow-up", async t => {
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  let attempts = 0;
  const { request, calls, replies } = setup(t, async () => {
    attempts++;
    started.resolve();
    await release.promise;
    return true;
  });
  const { cookie, data } = await request(start);
  const cmd = command(data, "collect the kite");
  replies.push(take);
  const delayed = request(cmd, cookie, 409);
  await started.promise;
  try {
    await request(cmd, cookie, 503);
    const restart = { ...command(data, ""), action: "restart" };
    const { data: fresh } = await request(restart, cookie);
    assert.notEqual(fresh.runId, data.runId);
  } finally {
    release.resolve();
  }
  await delayed;
  assert.equal(attempts, 1);
  assert.equal(calls.length, 1);
  assert.deepEqual((await request(start, cookie)).data.scene.inventory, []);
});
