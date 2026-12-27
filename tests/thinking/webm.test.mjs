import assert from "node:assert/strict";
import { test } from "node:test";
import { reviewWebM } from "../../game-server/thinking/webm.mjs";
import { frames, webm } from "./webm-fixture.mjs";

const hex = value => Buffer.from(value, "hex");

test("anonymous WebM keeps compressed frames, timing and seek offsets without changing the source", () => {
  const source = webm();
  const review = reviewWebM(source);
  assert.deepEqual(source, webm());
  assert.equal(review.length, source.length);
  assert.deepEqual(reviewWebM(review), review);
  assert.ok(source.includes("Private"));
  assert.ok(!review.includes("Private")); // Includes tags, attachment, track UID, name, apps, Void.
  for (const [index, frame] of frames.entries()) {
    const at = source.indexOf(frame);
    assert.ok(at >= 4);
    assert.deepEqual(review.subarray(at, at+frame.length), frame);
    assert.equal(review.readInt16BE(at-3), 500 * index);
  }
  assert.equal(review.readDoubleBE(source.indexOf(hex("4489200008"))+5), 1000);
  const segment = source.indexOf(hex("18538067")) + 7;
  const cues = segment + review.readUInt32BE(source.indexOf(hex("53ac200004"))+5);
  const cluster = segment + review.readUInt32BE(source.indexOf(hex("f1200004"))+4);
  assert.equal(review.readUInt32BE(cues), 0x1c53bb6b);
  assert.equal(review.readUInt32BE(cluster), 0x1f43b675);
});

test("erasing metadata handles EBML size boundaries without leaving names behind", () => {
  for (const length of [0, 1, 123, 124, 16380, 16381]) {
    const source = webm({title:"x".repeat(length)});
    const review = reviewWebM(source);
    assert.ok(!review.includes("xxx"));
    assert.deepEqual(reviewWebM(review), review);
  }
});

test("WebM requires one silent VP9 video track with matching blocks and dimensions", () => {
  for (const options of [{audio:true}, {type:2}, {type:17}])
    assert.throws(() => reviewWebM(webm(options)), /one video track and no audio/);
  assert.throws(() => reviewWebM(webm({codec:"V_VP8"})), /VP9/);
  assert.throws(() => reviewWebM(webm({track:2})), /track number/);
  assert.throws(() => reviewWebM(webm({blocks:[]})), /empty cluster/);
  for (const options of [{height:0}, {width:0}, {height:17}, {width:15}])
    assert.throws(() => reviewWebM(webm(options)), /dimensions/);
  const wrongSize = Buffer.from(frames[1]);
  wrongSize[6] ^= 1;
  assert.throws(() => reviewWebM(webm({blocks:[frames[0], wrongSize]})), /dimensions/);
});

test("WebM rejects invalid VP9 headers, missing keyframes and laced blocks", () => {
  for (const frame of [hex("00"), hex("82"), hex("86"), hex("82badbad")])
    assert.throws(() => reviewWebM(webm({blocks:[frame]})), /VP9/);
  const source = webm();
  source[source.indexOf(frames[1])-1] |= 2;
  assert.throws(() => reviewWebM(source), /lacing/);
});

test("WebM requires positive timing and frames within the declared duration", () => {
  for (const duration of [0, -1, NaN, Infinity, 250, 500])
    assert.throws(() => reviewWebM(webm({duration})), /duration/);
  const source = webm();
  source.fill(0, source.indexOf(hex("0f4240")), source.indexOf(hex("0f4240")) + 3);
  assert.throws(() => reviewWebM(source), /duration/);
});

test("loopStart uses seconds and honors the WebM timestamp scale", () => {
  const source = webm();
  source.writeUIntBE(500_000, source.indexOf(hex("0f4240")), 3); // 1000 ticks at 0.5 ms each
  for (const loopStart of [NaN, Infinity, -Infinity, -1, 0.5, 0.51])
    assert.throws(() => reviewWebM(source,loopStart), /loopStart/);
  assert.deepEqual(reviewWebM(source,0.49),reviewWebM(source));
});

test("WebM rejects non-WebM, malformed boundaries, incomplete and streaming files", () => {
  const source = webm();
  for (let end = 0; end < source.length; end++)
    assert.throws(() => reviewWebM(source.subarray(0,end)), /WebM/);
  for (const invalid of [webm({format:"matroska"}), Buffer.concat([source, source]),
    Buffer.concat([source, hex("ec80")]), Buffer.alloc(4*1024*1024+1)])
    assert.throws(() => reviewWebM(invalid), /WebM/);
  const size = source.indexOf(hex("1f43b675")) + 4;
  for (const value of [0, 0xff, 0x3f]) {
    source[size] = value;
    assert.throws(() => reviewWebM(source), /WebM/);
  }
});
