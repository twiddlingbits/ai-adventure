import assert from "node:assert/strict";
import test from "node:test";
import { createEffects } from "../../game-server/providers/elevenlabs-effects.mjs";

const apiKey = "test-credential";
const input = { text: "A wooden gate creaks.", duration: 0.5, confirm: true };
// Header markers only. Tests neither create nor fetch sounds.
const marker = Buffer.from("ID3!");
const audio = (body = marker, headers) => new Response(body, { headers: { "Content-Type": "audio/mpeg", ...headers } });
const failure = { message: "ElevenLabs sound effect generation failed. Check usage before retrying." };

test("a confirmed effect and seamless ambience use the fixed MP3 endpoint and only the intended fields", async () => {
  const calls = [];
  const { generate } = createEffects({ apiKey, fetch(url, options) {
    calls.push({ url, ...options });
    return audio(new ReadableStream({ start(c) {
      c.enqueue(marker.subarray(0, 2));
      c.enqueue(marker.subarray(2));
      c.close();
    } }), { "Content-Length": "4", "Content-Type": "audio/mpeg; charset=binary" });
  } });
  const ambient = { confirm: true, text: "Distant surf below the cliff.", duration: 30, loop: true };
  assert.deepEqual(await generate({ ...input, model: "other", url: "https://invalid.example", private: "secret" }), marker);
  assert.deepEqual(await generate(ambient), marker);
  assert.equal(calls.length, 2);
  for (const [index, { text, duration, loop = false }] of [input, ambient].entries()) {
    const call = calls[index];
    assert.equal(call.url, "https://api.elevenlabs.io/v1/sound-generation?output_format=mp3_44100_128");
    assert.equal(call.method, "POST");
    assert.equal(call.redirect, "error");
    assert.equal(call.headers["xi-api-key"], apiKey);
    assert.equal(call.headers["Content-Type"], "application/json");
    assert.equal(call.headers.Accept, "audio/mpeg");
    assert.deepEqual(JSON.parse(call.body), { model_id: "eleven_text_to_sound_v3", duration_seconds: duration, text, loop });
  }
});

test("validate configuration, consent, prompt and duration before reserving a request", async () => {
  for (const options of [{ apiKey: "" }, { apiKey: "bad\nkey" }, { callLimit: -1 }, { secondsLimit: NaN }, { timeoutMs: 0 }])
    assert.throws(() => createEffects({ apiKey, ...options }));
  let calls = 0;
  const { generate } = createEffects({ apiKey, callLimit: 1, fetch() { calls++; return audio(); } });
  for (const bad of [
    { confirm: undefined }, { confirm: "true" }, { confirm: 1 }, { confirm: false },
    { text: " " }, { text: "x".repeat(451) }, { text: "\ud800" }, { text: "two\nlines" },
    { duration: 0.49 }, { duration: 30.01 }, { duration: "2" }, { duration: NaN },
    { duration: Infinity }, { duration: null }, { duration: undefined }, { loop: "false" },
  ]) await assert.rejects(generate({ ...input, ...bad }));
  assert.equal(calls, 0);
  await generate({ ...input, text: "x".repeat(450) });
  assert.equal(calls, 1);
  await assert.rejects(generate(input), /batch limit/);
});

test("concurrent requests reserve duration before sending and failed attempts still count", async () => {
  const first = Promise.withResolvers();
  let calls = 0;
  const { generate } = createEffects({ apiKey, secondsLimit: 1.2, fetch() {
    calls++;
    return calls === 1 ? first.promise : audio(Buffer.from([255, 251, 1, 2]));
  } });
  const pending = generate({ ...input, duration: 0.7 });
  await assert.rejects(generate({ ...input, duration: 0.6 }), /batch limit/);
  first.reject(Error(apiKey));
  await assert.rejects(pending, failure);
  assert.ok(Buffer.isBuffer(await generate(input)));
  await assert.rejects(generate(input), /batch limit/);
  assert.equal(calls, 2);
});

test("default allowance caps both paid requests and total seconds", async () => {
  for (const [duration, count] of [[0.5, 10], [30, 2]]) {
    let calls = 0;
    const { generate } = createEffects({ apiKey, fetch() { calls++; return audio(); } });
    for (let i = 0; i < count; i++) await generate({ ...input, duration });
    await assert.rejects(generate(input), /batch limit/);
    assert.equal(calls, count);
  }
});

test("authorization and rate errors give static guidance without revealing provider messages", async () => {
  for (const status of [401, 403, 429, 500]) {
    const { generate } = createEffects({ apiKey, callLimit: 1,
      fetch: () => new Response(apiKey + input.text, { status }) });
    const expected = status === 500 ? failure : { message: status === 429
      ? "ElevenLabs reached a rate or credit limit. Check usage before retrying."
      : "ElevenLabs denied access. Check the API key and its Sound Effects permission." };
    await assert.rejects(generate(input), expected);
    await assert.rejects(generate(input), /batch limit/);
  }
});

test("refuse redirects, non-audio, truncated, interrupted and oversized responses", async () => {
  const cases = [
    Response.redirect("https://invalid.example"),
    Response.json({ detail: apiKey }),
    audio(Buffer.from(apiKey)),
    audio(null),
    audio(marker, { "Content-Length": "5" }),
    audio(marker, { "Content-Length": "1048577" }),
    audio(new Uint8Array(1048577)),
    audio(new ReadableStream({ start(c) { c.enqueue(marker); }, pull(c) { c.error(Error(apiKey)); } })),
  ];
  for (const response of cases) {
    const { generate } = createEffects({ apiKey, fetch: () => response });
    await assert.rejects(generate(input), failure);
  }
});

test("the deadline covers headers and body without any automatic retry", async () => {
  for (const stalled of [new Promise(() => {}), audio(new ReadableStream())]) {
    let signal, calls = 0;
    const { generate } = createEffects({ apiKey, timeoutMs: 25, fetch(_url, options) {
      calls++;
      signal = options.signal;
      return stalled;
    } });
    await assert.rejects(generate(input), failure);
    assert.equal(signal.aborted, true);
    assert.equal(calls, 1);
  }
});
