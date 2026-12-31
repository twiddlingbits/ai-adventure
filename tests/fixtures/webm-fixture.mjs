// Two 16x16 VP9 keyframes, solid red then solid blue, encoded by libvpx.
export const frames = [
  "824983420000f000f60038241c184a00003060000010bffff71dafffffff5fdffffffff22ac000",
  "824983420000f000f60038241c184a00003060000010bffffc10b1ffffffff22acfffffe7fc000"
].map(hex => Buffer.from(hex, "hex"));

function element(id, ...parts) {
  const data = Buffer.concat(parts.map(part =>
    typeof part === "number" ? Buffer.from([part]) : Buffer.from(part)));
  const size = Buffer.alloc(3);
  size.writeUIntBE(0x200000 + data.length, 0, 3);
  return Buffer.concat([Buffer.from(id, "hex"), size, data]);
}

export function webm({
  title = "Private title", audio = false, codec = "V_VP9", width = 16, height = 16,
  duration = 1000, track = 1, blocks = frames, type = 1, format = "webm"
} = {}) {
  const header = element("1a45dfa3", element("4282", format), element("4287", 2), element("4285", 2));
  const time = Buffer.alloc(8);
  time.writeDoubleBE(duration);
  const info = element("1549a966", element("2ad7b1", [15,66,64]), element("4489", time),
    element("7ba9", title), element("4d80", "Private muxer"), element("5741", "Private writer"));
  const video = element("e0", element("b0", width), element("ba", height), element("ec", "Private padding"));
  const entry = element("ae", element("d7", 1), element("73c5", "Private!"), element("83", type),
    element("86", codec), element("536e", "Private name"), element("23e383", [29,205,101,0]), video);
  const sound = element("ae", element("d7", 2), element("83", 2), element("86", "A_OPUS"));
  const tracks = element("1654ae6b", entry, ...(audio ? [sound] : []));
  const cluster = element("1f43b675", element("e7", 0), ...blocks.map((frame, i) =>
    element("a3", 0x80 | track, i ? [1,244] : [0,0], 0x80, frame)));
  const tags = element("1254c367", element("7373", element("67c8", element("4487", "Private prompt"))));
  const attachments = element("1941a469", element("61a7", element("466e", "Private filename")));
  const offset = position => {
    const buffer = Buffer.alloc(4);
    buffer.writeUInt32BE(position);
    return buffer;
  };
  const index = position => element("114d9b74", element("4dbb",
    element("53ab", Buffer.from("1c53bb6b", "hex")), element("53ac", offset(position))));
  const start = index(0).length + info.length + tracks.length;
  const cues = element("1c53bb6b", element("bb", element("b3", 0),
    element("b7", element("f7", 1), element("f1", offset(start)))));
  const seek = index(start + cluster.length + tags.length + attachments.length);
  return Buffer.concat([header, element("18538067", seek, info, tracks, cluster, tags, attachments, cues)]);
}
