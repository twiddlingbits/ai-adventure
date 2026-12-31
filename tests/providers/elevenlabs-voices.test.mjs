import assert from "node:assert/strict";
import test from "node:test";
import { createVoiceLibrary, defaultDesignModel } from "../../game-server/providers/elevenlabs-voices.mjs";

const apiKey = "fake-test-credential";
const description = "An old, soft-spoken traveler with weathered vowels.";
const text = "Yesterday, when the tide was high, a little boat arrived without a sail, an oar, or even the shadow of a captain.";
const design = { confirm: true, description, text };
const save = { confirm: true, id: "sample-2", name: "Keeper", description };
const add = { confirm: true, id: "public-id", owner: "a".repeat(64), name: "Stranger" };
const previews = [1,2,3].map(n => ({
  generated_voice_id: "sample-" + n, media_type: "audio/mpeg",
  audio_base_64: Buffer.from([n, 9, n]).toString("base64"), language: "en",
}));

function library(...results) {
  const calls = [];
  const provider = createVoiceLibrary({ apiKey, fetch: async (url, options) => {
    calls.push({ url: new URL(url), ...options, body: options.body && JSON.parse(options.body) });
    const data = results.shift();
    return data instanceof Response ? data : Response.json(data);
  } });
  return { ...provider, calls };
}

test("workspace search uses one opaque page at a time and returns only safe display fields", async () => {
  const entry = {
    voice_id: "voice123", name: " The\nCaptain\u001b ", description: "Soft\u202e\tEnglish",
    sharing: { email: "private" }, public_owner_id: "private", preview_url: "https://untrusted.invalid",
  };
  const nextPage = "next+/=&search=else";
  const { search, calls } = library(
    { voices: [entry, { voice_id: "../attack", name: "bad" }, null], has_more: true, next_page_token: nextPage },
    { voices: [{ name: "New", voice_id: "next", description: null }], has_more: false, next_page_token: "ignored" },
  );
  const first = await search({ query: "boat & sea" });
  assert.deepEqual(first, { voices: [{ id: "voice123", name: "The Captain", description: "Soft English" }], nextPage });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url.pathname, "/v2/voices");
  assert.deepEqual(Object.fromEntries(calls[0].url.searchParams),
    { page_size: "20", search: "boat & sea", include_total_count: "false" });
  const second = await search({ page: nextPage });
  assert.deepEqual(second, { voices: [{ id: "next", name: "New", description: "" }] });
  assert.equal(calls[1].url.searchParams.get("next_page_token"), nextPage);
  assert.equal(calls[1].url.searchParams.has("search"), false);
  for (const call of calls) {
    assert.equal(call.url.origin, "https://api.elevenlabs.io");
    assert.equal(call.method, "GET");
    assert.equal(call.redirect, "error");
    assert.equal(call.headers["xi-api-key"], apiKey);
    assert.ok(!call.url.href.includes(apiKey));
  }
});

test("a shared voice is listed with its public owner and added only on confirmation", async () => {
  const { search, add: choose, calls } = library(
    { voices: [{ name: add.name, voice_id: add.id, public_owner_id: add.owner }], has_more: true },
    { voices: [], has_more: false },
    { voice_id: "workspace-id", private: true },
  );
  const first = await search({ shared: true, query: "wanderer" });
  assert.deepEqual(first, { voices: [{ id: add.id, owner: add.owner, name: add.name, description: "" }], nextPage: "1" });
  assert.equal(calls[0].url.pathname, "/v1/shared-voices");
  assert.equal(calls[0].url.searchParams.get("page"), "0");
  assert.equal(calls[0].url.searchParams.get("search"), "wanderer");
  assert.deepEqual(await search({ shared: true, page: first.nextPage }), { voices: [] });
  assert.equal(calls[1].url.searchParams.get("page"), "1");
  assert.deepEqual(await choose(add), { id: "workspace-id" });
  assert.equal(calls[2].url.href, "https://api.elevenlabs.io/v1/voices/add/" + add.owner + "/" + add.id);
  assert.deepEqual(calls[2].body, { new_name: add.name });
});

test("one seeded design returns three preview buffers, then saving sends just the selected ID and label", async () => {
  const { design: generate, save: choose, calls } = library({ previews, text }, { previews }, { voice_id: "final" });
  const first = await generate(design);
  assert.equal(calls.length, 1);
  assert.equal(first.model, "eleven_ttv_v4");
  assert.equal(first.model, defaultDesignModel);
  assert.ok(Number.isInteger(first.seed) && first.seed >= 0 && first.seed <= 2147483647);
  assert.deepEqual(first.previews, [1,2,3].map(n => ({ id: "sample-" + n, audio: Buffer.from([n, 9, n]) })));
  assert.equal(calls[0].url.href, "https://api.elevenlabs.io/v1/text-to-voice/design?output_format=mp3_44100_128");
  assert.deepEqual(calls[0].body, { model_id: first.model, voice_description: description, text, seed: first.seed });
  const again = await generate({ ...design, seed: first.seed });
  assert.deepEqual(calls[1].body, calls[0].body);
  assert.deepEqual(again, first);
  assert.deepEqual(await choose(save), { id: "final" });
  assert.equal(calls[2].url.href, "https://api.elevenlabs.io/v1/text-to-voice");
  assert.deepEqual(calls[2].body, { voice_name: save.name, voice_description: description, generated_voice_id: save.id });
  for (const call of calls) {
    assert.equal(call.method, "POST");
    assert.equal(call.headers["xi-api-key"], apiKey);
    assert.equal(call.redirect, "error");
    assert.equal(call.headers["Content-Type"], "application/json");
  }
});

test("confirmation and input checks run before any billable or account operation", async () => {
  const client = library({ previews });
  for (const [method, args] of [["add", add], ["design", design], ["save", save]]) {
    for (const confirm of [undefined, false, "true", 1])
      await assert.rejects(client[method]({ ...args, confirm }), /Confirm/);
  }
  for (const args of [
    { seed: -1 }, { seed: 2147483648 }, { seed: 1.2 }, { model: "other" },
    { description: "x".repeat(19) }, { description: "x".repeat(1001) },
    { text: "x".repeat(99) }, { text: "x".repeat(1001) }, { text: text + "\ud800" },
  ]) await assert.rejects(client.design({ ...design, ...args }));
  await assert.rejects(client.save({ ...save, name: "Line\nBreak" }));
  await assert.rejects(client.add({ ...add, owner: "a/../b" }));
  await assert.rejects(client.add({ ...add, id: "hey?x=y" }));
  await assert.rejects(client.search({ page: "a\npage" }));
  await assert.rejects(client.search({ shared: true, page: "-1" }));
  assert.equal(client.calls.length, 0);
  await client.design({ ...design, seed: 0, model: "eleven_ttv_v3" });
  assert.equal(client.calls[0].body.seed, 0);
  assert.equal(client.calls[0].body.model_id, "eleven_ttv_v3");
});

test("malformed or incomplete designs fail without leaking output or saving a voice", async () => {
  for (const invalid of [
    previews.slice(0,2), [previews[0], previews[0], previews[2]],
    [...previews.slice(0,2), { ...previews[2], audio_base_64: "%%%" }],
    [...previews.slice(0,2), { ...previews[2], media_type: "text/html" }],
  ]) {
    const client = library({ previews: invalid, text: apiKey });
    await assert.rejects(client.design(design), { message: "ElevenLabs returned an unusable voice response." });
    assert.equal(client.calls.length, 1);
  }
});

test("permission errors are specific and never echo a provider response", async () => {
  for (const [method, args, permission] of [
    ["design", design, "Voice Generation"], ["save", save, "Voice Generation"],
    ["search", {}, "Voices Read"], ["add", add, "Voices Write"],
  ]) {
    const client = library(new Response(apiKey, { status: 401 }));
    await assert.rejects(client[method](args),
      { message: "ElevenLabs denied access. Check the API key and its " + permission + " permission." });
    assert.equal(client.calls.length, 1);
  }
});

test("size, time and request limits bound failures without retrying or exposing transport details", async () => {
  const fail = { message: "ElevenLabs voice request failed. Check the workspace and usage before retrying." };
  const client = library(new Response(new Uint8Array(2 * 1024 * 1024 + 1), { headers: { "Content-Type": "application/json" } }),
    Response.redirect("https://untrusted.invalid"), new Response(apiKey, { status: 429 }));
  await assert.rejects(client.search(), fail);
  await assert.rejects(client.search(), fail);
  await assert.rejects(client.search(), /credit limit/);
  const denied = createVoiceLibrary({ apiKey, fetch() { throw Error(apiKey); } });
  await assert.rejects(denied.search(), fail);
  let signal;
  const stalled = createVoiceLibrary({ apiKey, callLimit: 1, timeoutMs: 30, fetch(_url, options) {
    signal = options.signal;
    return new Promise(() => {});
  } });
  await assert.rejects(stalled.design(design), fail);
  assert.equal(signal.aborted, true);
  await assert.rejects(stalled.design(design), /request limit/);
});
