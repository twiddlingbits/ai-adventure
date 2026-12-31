// Finite, single-track files only. See https://www.webmproject.org/docs/container/
// and RFC 8794 for the EBML element IDs, variable-length integers and Void.
function check(ok, message = "invalid or truncated container") {
  if (!ok) throw Error("WebM illustration: " + message + ".");
}

function vint(bytes, at, id = false) {
  const width = Math.clz32(bytes[at]) - 23;
  check(width <= (id ? 4 : 8) && at + width <= bytes.length);
  let value = bytes[at] & (id ? 255 : 255 >> width);
  for (let i = 1; i < width; i++) value = value * 256 + bytes[at+i];
  // An all-ones size means an open-ended stream. We need definite boundaries.
  if (!id) check(Number.isSafeInteger(value) && value !== 2 ** (7 * width) - 1);
  return [value, at + width];
}

// Replace excluded elements, including existing padding, with zero-filled
// Void elements of equal length. Cluster offsets and seek indexes stay valid.
function erase(raw) {
  raw.fill(0);
  raw[0] = 0xec;
  let width = 1;
  while (raw.length - width >= 2 ** (7 * width)) width++;
  raw.writeUIntBE(2 ** (7 * width) + raw.length - width - 1, 1, width);
}

function* elements(parent, keep) {
  check(parent);
  for (let start = 0; start < parent.length;) {
    const [id, lengthAt] = vint(parent, start, true);
    const [size, at] = vint(parent, lengthAt);
    const end = at + size;
    check(end <= parent.length);
    const raw = parent.subarray(start, end);
    if (keep.includes(id)) yield {id, raw, data:parent.subarray(at, end)};
    else erase(raw);
    start = end;
  }
}

function uint(data) {
  check(data.length <= 8);
  let value = 0;
  for (const byte of data) value = 256 * value + byte;
  check(Number.isSafeInteger(value));
  return value;
}

// Keep only the listed fields. Each may appear at most once. Binary fields
// must be checked or scrubbed by the caller before returning the copy.
function fields(parent, numbers, binary = []) {
  const result = {};
  for (const {id, data} of elements(parent, [...numbers, ...binary])) {
    check(!Object.hasOwn(result, id), "duplicate field");
    result[id] = numbers.includes(id) ? uint(data) : data;
  }
  return result;
}

function readTiming(data, loopStart, stillAt) {
  const info = fields(data, [0x2ad7b1], [0x4489, 0x4d80, 0x5741]);
  for (const app of [info[0x4d80], info[0x5741]]) app?.fill(0).write("WebM");
  const scale = info[0x2ad7b1] ?? 1_000_000;
  const value = info[0x4489];
  const ticks = value?.length === 8 ? value.readDoubleBE() : value?.length === 4 ? value.readFloatBE() : NaN;
  check(scale > 0 && ticks > 0 && Number.isSafeInteger(Math.ceil(ticks * scale / 1000)),
    "provide a finite positive duration");
  for (const [name, time] of Object.entries({loopStart,stillAt})) {
    if (time !== undefined) check(Number.isFinite(time) && time >= 0 && time < ticks * scale / 1_000_000_000,
      name+" must be a nonnegative number of seconds below the video duration");
  }
  return {ticks, scale};
}

const oneVideo = "provide exactly one video track and no audio";

function readVideo(data) {
  let entry;
  for (const track of elements(data, [0xae])) {
    check(!entry, oneVideo);
    entry = track.data;
  }
  check(entry, oneVideo);
  const track = fields(entry, [0xd7, 0x83, 0x23e383, 0x9c, 0x88], [0x73c5, 0x86, 0xe0, 0xe1, 0x6d80]);
  check(track[0x83] === 1 && track[0xd7] > 0 && track[0xe0] && !track[0xe1], oneVideo);
  check(!track[0x6d80] && track[0x86]?.toString("latin1") === "V_VP9", "use unencrypted VP9 video");
  const uid = track[0x73c5];
  if (uid) {
    check(uid.length && uid.length <= 8);
    uid.fill(0)[uid.length-1] = 1;
  }
  // Keep pixel size, display size, cropping, interlacing and color information.
  const video = fields(track[0xe0], [0xb0, 0xba, 0x54b0, 0x54ba, 0x54b2, 0x54aa, 0x54bb,
    0x54cc, 0x54dd, 0x9a, 0x53c0], [0x55b0]);
  check(!video[0x53c0], "use opaque VP9 video");
  if (video[0x55b0]) fields(video[0x55b0], [0x55b1, 0x55b2, 0x55b3, 0x55b4, 0x55b5,
    0x55b6, 0x55b7, 0x55b8, 0x55b9, 0x55ba, 0x55bb, 0x55bc, 0x55bd]);
  const width = video[0xb0], height = video[0xba];
  check(width > 0 && height > 0, "missing or invalid pixel dimensions");
  return {number:track[0xd7], width, height};
}

// VP9 uncompressed keyframe header, sections 6.2–6.2.3. This checks the
// codec and dimensions against the actual frames without decoding pixels.
function checkFrame(frame, video, first) {
  let bit = 0;
  function read(count) {
    check(bit + count <= frame.length * 8, "truncated VP9 frame");
    let value = 0;
    for (let i = 0; i < count; i++, bit++)
      value = value * 2 + ((frame[bit >> 3] >> (7 - bit % 8)) & 1);
    return value;
  }
  check(read(2) === 2, "invalid VP9 frame marker");
  const profile = read(1) + 2 * read(1);
  if (profile === 3) check(read(1) === 0);
  if (read(1) || read(1)) {
    check(!first, "start with a VP9 keyframe");
    return;
  }
  read(2); // show_frame and error_resilient_mode
  check(read(24) === 0x498342, "invalid VP9 keyframe");
  if (profile >= 2) read(1); // Bit depth
  const rgb = read(3) === 7;
  if (!rgb) read(1); // Color range
  if (profile % 2) read(rgb ? 1 : 3); // Chroma subsampling and reserved bit
  check(read(16) + 1 === video.width && read(16) + 1 === video.height,
    "VP9 keyframe dimensions differ from the video track");
}

function checkCluster(data, video, timing, first, onFrame) {
  let base, frames = 0;
  for (const {id, data:part} of elements(data, [0xe7, 0xa3, 0xa0])) {
    if (id === 0xe7) {
      check(base === undefined);
      base = uint(part);
      continue;
    }
    // SimpleBlock or a BlockGroup with explicit BlockDuration and ReferenceBlock.
    const block = id === 0xa3 ? part : fields(part, [0x9b, 0xfb], [0xa1])[0xa1];
    check(block);
    const [track, at] = vint(block, 0);
    check(track === video.number && block.length > at + 3, "invalid video block or track number");
    check(!(block[at+2] & 6), "use one frame per block without lacing");
    const time = base + block.readInt16BE(at);
    check(time >= 0 && time < timing.ticks, "frame outside video duration");
    checkFrame(block.subarray(at+3), video, first && frames === 0);
    if (!(block[at+2] & 8)) onFrame?.(time * timing.scale / 1_000_000_000);
    frames++;
  }
  check(frames, "empty cluster");
}

function cleanSeekHead(data) {
  for (const {data:seek, raw} of elements(data, [0x4dbb])) {
    const entry = fields(seek, [0x53ac], [0x53ab]);
    const id = entry[0x53ab];
    // Remove pointers to erased tags, chapters, attachments, etc.
    if (id?.length !== 4 || ![0x1549a966, 0x1654ae6b, 0x1c53bb6b, 0x1f43b675].includes(id.readUInt32BE()))
      erase(raw);
  }
}

function cleanCues(data) {
  for (const {data:point} of elements(data, [0xbb])) {
    const cue = fields(point, [0xb3], [0xb7]);
    fields(cue[0xb7], [0xf7, 0xf1, 0xf0, 0xb2, 0x5378]);
  }
}

export function reviewWebM(bytes, loopStart, stillAt, onFrame) {
  check(Buffer.isBuffer(bytes) && bytes.length >= 4 && bytes.length <= 4 * 1024 * 1024 &&
    bytes.readUInt32BE() === 0x1a45dfa3);
  const copy = Buffer.from(bytes);
  const root = fields(copy, [], [0x1a45dfa3, 0x18538067]);
  const header = fields(root[0x1a45dfa3], [0x4286, 0x42f7, 0x42f2, 0x42f3, 0x4287, 0x4285], [0x4282]);
  const segment = root[0x18538067];
  check(header[0x4282]?.toString("latin1") === "webm" && segment &&
    segment.byteOffset + segment.length === copy.byteOffset + copy.length, "expected a WebM header and segment");
  let timing, video, seen = false;
  for (const {id, data} of elements(segment, [0x114d9b74, 0x1549a966, 0x1654ae6b, 0x1f43b675, 0x1c53bb6b])) {
    if (id === 0x114d9b74) cleanSeekHead(data);
    if (id === 0x1c53bb6b) cleanCues(data);
    if (id === 0x1549a966) {
      check(!timing, "duplicate timing information");
      timing = readTiming(data, loopStart, stillAt);
    }
    if (id === 0x1654ae6b) {
      check(!video, oneVideo);
      video = readVideo(data);
    }
    if (id === 0x1f43b675) {
      check(timing && video, "put duration and video track before the first cluster");
      checkCluster(data, video, timing, !seen, onFrame);
      seen = true;
    }
  }
  check(seen, "missing video frames");
  return copy;
}
