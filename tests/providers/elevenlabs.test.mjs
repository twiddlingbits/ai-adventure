import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { createSpeech } from "../../game-server/providers/elevenlabs.mjs";

const apiKey = "test-credential";
const line = [{ voice: "Alice", text: "[whispers] Hello." }];
const audio = body => new Response(body, { headers: { "Content-Type": "audio/mpeg" } });
const bytes = (...values) => Uint8Array.from(values);
const unavailable = { message: "Speech unavailable." };
const limited = { status: 429 };

function preview(t, fetch, settings = {}) {
  const temp = mkdtempSync(join(tmpdir(), "voice-test-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const directory = join(temp, "speech");
  const speech = createSpeech({ apiKey, directory, fetch, ...settings });
  return { ...speech, directory };
}

test("recorded inserts keep their original bytes, cost no calls and distinguish mixed cache entries",async t=>{
  const calls=[];
  const {speak,has}=preview(t,async (_,options)=>{
    calls.push(JSON.parse(options.body).text);
    return audio(bytes(calls.length));
  },{callLimit:2,characterLimit:2,maxBytes:5});
  const segment={text:"A",voice:"Alice"};
  const clip=bytes(3,4,5);
  const parts=[segment,{audio:clip},segment];
  await assert.rejects(speak("mix",[segment,{audio:new Uint8Array(5)}]),unavailable);
  assert.deepEqual(calls,[]);
  const pending=speak("mix",parts);
  clip.fill(9);
  assert.deepEqual(await (await pending).bytes(),bytes(1,3,4,5,2));
  assert.deepEqual(calls,["A","A"]);
  assert.equal(has("mix",parts),false);
  await assert.rejects(speak("mix",parts),limited);
  assert.equal(has("mix",[segment,{audio:bytes(3,4,5)},segment]),true);
  await assert.rejects(speak("mix",[{audio:bytes(1),...segment}]),unavailable);
  await assert.rejects(speak("mix",[segment,{audio:new Uint8Array(6)}]),unavailable);
});

test("stream the first bytes, combine voices in order and publish only complete clips", async t => {
  let source;
  const calls = [];
  const { speak, has, directory } = preview(t, (url, options) => {
    calls.push({ url, options });
    if (calls.length === 1) return audio(new ReadableStream({ start(c) { source = c; } }));
    return audio(bytes(4,5));
  }, { callLimit: 2 });
  const parts = [...line, { voice: "Bob", text: "Good evening." }];
  const one = speak("run", structuredClone(parts));
  const two = speak("run", parts);
  source.enqueue(bytes(1,2));
  const response = await one;
  assert.equal(response.headers.get("content-type"), "audio/mpeg");
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.has("xi-api-key"), false);
  const first = response.body.getReader();
  const opening = (await first.read()).value;
  assert.deepEqual(opening, bytes(1,2));
  opening.fill(0); // This listener cannot change the bytes another will hear.
  assert.equal(calls.length, 1);
  assert.equal(has("run", parts), false);
  const late = await speak("run", parts);
  await first.cancel();
  assert.equal(calls[0].options.signal.aborted, false);
  source.enqueue(bytes(3));
  source.close();
  assert.deepEqual(await (await two).bytes(), bytes(1,2,3,4,5));
  assert.deepEqual(await late.bytes(), bytes(1,2,3,4,5));
  assert.equal(calls.length, 2);
  calls.forEach(({ url, options }, i) => {
    assert.equal(url, "https://api.elevenlabs.io/v1/text-to-speech/" + parts[i].voice +
      "/stream?output_format=mp3_44100_128");
    assert.equal(options.method, "POST");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers["xi-api-key"], apiKey);
    assert.deepEqual(JSON.parse(options.body), { model_id: "eleven_v4_turbo", text: parts[i].text });
  });
  assert.equal(has("run", parts), true);
  assert.equal(has("other", parts), false);
  assert.equal(has("run", parts.toReversed()), false);
  assert.equal(has("run", [{ ...line[0], voice: "Eve" }, parts[1]]), false);
  assert.equal(has("run", [{ ...line[0], text: "Hello." }, parts[1]]), false);
  assert.deepEqual(await (await speak("run", parts)).bytes(), bytes(1,2,3,4,5));
  await assert.rejects(speak("other", parts), limited);
  assert.equal(calls.length, 2);
  assert.equal(readdirSync(directory).length, 1);
  assert.match(readdirSync(directory)[0], /^[a-f0-9]{64}\.mp3$/);
  const offline = createSpeech({ directory });
  assert.deepEqual(await (await offline.speak("run", parts)).bytes(), bytes(1,2,3,4,5));
  await assert.rejects(offline.speak("other", parts), unavailable);
});

test("reserve before dispatch, preserve the request snapshot and reject excess work", async t => {
  const list = [ ...line, { voice: "Bob", text: "OK" } ];
  const expected = structuredClone(list);
  const sent = [];
  const { speak, has } = preview(t, (_url, { body }) => {
    sent.push(JSON.parse(body).text);
    return audio(bytes(1));
  }, { characterLimit: line[0].text.length + 2 });
  const pending = speak("one", list);
  list[1].text = "This change happened after dispatch.";
  await assert.rejects(speak("two", line), limited);
  await (await pending).bytes();
  assert.deepEqual(sent, expected.map(p => p.text));
  assert.ok(has("one", expected));
  assert.equal(has("one", list), false);
});

test("failed, empty and over-size streams stay private and never publish partial data", async t => {
  const replies = [
    () => { throw Error(apiKey); },
    () => new Response(apiKey, { status: 401 }),
    () => new Response(apiKey),
    () => audio(bytes()),
    () => audio(bytes(1,2,3)),
    () => audio(bytes(1)),
    () => { throw Error(line[0].text); },
  ];
  let calls = 0;
  const { speak, has, directory } = preview(t, () => replies[calls++](), { callLimit: replies.length, maxBytes: 2 });
  for (let i = 0; i < 5; i++) await assert.rejects(speak("run", line), unavailable);
  const pair = [...line, ...line];
  await assert.rejects((await speak("run", pair)).bytes(), unavailable);
  await assert.rejects(speak("run", line), limited);
  assert.equal(calls, replies.length);
  assert.equal(has("run", pair), false);
  assert.deepEqual(readdirSync(directory), []);
});

test("cancelling the last listener stops upstream and skips following voices", async t => {
  const aborted = Promise.withResolvers();
  let calls = 0;
  const { speak, has, directory } = preview(t, (_url, { signal }) => {
    calls++;
    return audio(new ReadableStream({ start(c) {
      signal.addEventListener("abort", () => { c.error(Error(apiKey)); aborted.resolve(); });
      c.enqueue(bytes(1));
    } }));
  });
  const pair = [...line, ...line];
  const response = await speak("run", pair);
  await response.body.cancel();
  await aborted.promise;
  assert.equal(calls, 1);
  assert.equal(has("run", pair), false);
  assert.deepEqual(readdirSync(directory), []);
});

test("a provider limit or a short response never becomes a complete clip", async t => {
  let calls = 0;
  const { speak, has } = preview(t, () => ++calls === 1
    ? new Response(apiKey, { status: 429 })
    : new Response(bytes(1,2), { headers: { "Content-Type": "audio/mpeg", "Content-Length": "3" } }));
  await assert.rejects(speak("run", line), { ...limited, message: "Speech limit reached." });
  await assert.rejects((await speak("run", line)).bytes(), unavailable);
  assert.equal(has("run", line), false);
  assert.equal(calls, 2);
});

test("limit concurrent requests and time out an unresponsive transport", async t => {
  const { speak, directory } = preview(t, () => new Promise(() => {}), { timeoutMs: 30 });
  const stalled = ["a","b","c","d"].map(scope => assert.rejects(speak(scope, line), unavailable));
  await assert.rejects(speak("e", line), limited);
  await Promise.all(stalled);
  assert.deepEqual(readdirSync(directory), []);
});

test("invalid paths, segments, and a redirected cache cannot trigger speech requests", async t => {
  let calls = 0;
  const { speak, directory } = preview(t, () => { calls++; return audio(bytes(1)); });
  for (const invalid of [[], Array(9).fill(line[0]), [null], [{ voice: "../me", text: "hi" }],
    [{ voice: "A", text: " " }], [{ voice: "A", text: "\ud800" }]])
    await assert.rejects(speak("run", invalid), unavailable);
  await assert.rejects(speak("", line), unavailable);
  const target = join(directory, "..", "another");
  mkdirSync(target);
  symlinkSync(target, directory, process.platform === "win32" ? "junction" : "dir");
  await assert.rejects(speak("run", line), unavailable);
  assert.equal(calls, 0);
  assert.deepEqual(readdirSync(target), []);
});

test("a corrupt local entry cannot be served or cause a silent re-charge", async t => {
  let calls = 0;
  const { speak, directory, has } = preview(t, () => { calls++; return audio(bytes(1)); });
  await (await speak("run", line)).bytes();
  writeFileSync(join(directory, readdirSync(directory)[0]), "");
  assert.equal(has("run", line), false);
  await assert.rejects(speak("run", line), unavailable);
  assert.equal(calls, 1);
});
