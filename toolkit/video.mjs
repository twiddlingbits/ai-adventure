import { parseArgs } from "node:util";
import { homedir } from "node:os";
import { join, resolve, dirname, basename, extname, parse, sep } from "node:path";
import { accessSync, constants, lstatSync, realpathSync } from "node:fs";

const help = `ai-adventure video
  generate --prompt TEXT --output shot.mp4 [--start-frame first.png [--last-frame last.png]]
           [--ref-image subject.jpg ...] [--duration 4|6|8] [--resolution 720p|1080p|4k] [--aspect 16:9|9:16]
  extend --video shot.mp4 --bucket gs://BUCKET/PREFIX --prompt TEXT --output longer.mp4
  resume --operation-file shot.operation.json [--output recovered.mp4] [--timeout 1200]
  final-frame --video shot.mp4 --output last.png
  stitch --output joined.mp4 shot.mp4 next.mp4 ...
  prepare --video joined.mp4 --output scene.webm [--audio scene.mp3] [--loop-start SECONDS] [--kbps 2500]

Generate and extend preview one Veo job offline. Add --accept-cost to submit.
Both accept --project ID, --location REGION, --model ID, --operation-file FILE,
--timeout SECONDS and --output-gcs gs://BUCKET/PREFIX. Use frames or up to three references.
Resume polls an existing job only. Keep the MP4 and adjacent .operation.json private.
Local editing uses FFmpeg. See the Thinking illustration guide for setup.`;

const string = {type:"string"};
const shared = {
  prompt:string, project:string, location:string, model:string, "operation-file":string,
  "output-gcs":string, timeout:string, "accept-cost":{type:"boolean"},
};
const commands = {
  generate: {...shared, "start-frame":string, "last-frame":string,
    "ref-image":{...string,multiple:true}, duration:string, resolution:string, aspect:string},
  extend: {...shared, video:string, bucket:string},
  resume: {"operation-file":string, timeout:string},
  "final-frame": {video:string},
  stitch: {},
  prepare: {video:string, audio:string, "loop-start":string, kbps:string},
};

export const videoHome = join(homedir(), ".ai-adventure", "video");

export function input(file, extensions, maxBytes = 256 * 1024 * 1024, allowEmpty = false) {
  if (!file || !extensions.includes(extname(file).toLowerCase()))
    throw Error("Expected an input file ending in " + extensions.join(" or "));
  const stat = lstatSync(file, {throwIfNoEntry:false});
  if (!stat?.isFile() || (!allowEmpty && !stat.size) || stat.size > maxBytes) throw Error("Missing, empty or oversized input file");
  return realpathSync(file);
}

export function destination(file, extension) {
  if (!file || extname(file).toLowerCase() !== extension)
    throw Error("Choose a new " + extension + " file in an existing folder");
  const full = resolve(file);
  const parts = full.slice(parse(full).root.length).split(sep);
  if (process.platform === "win32" && parts.some(part =>
    /[<>:"|?*\x00-\x1f]|[ .]$/.test(part) || /^(?:con|prn|aux|nul|com\d|lpt\d)(?:\.|$)/i.test(part)))
    throw Error("Choose a valid Windows output path");
  const parent = realpathSync(dirname(full));
  if (!lstatSync(parent).isDirectory()) throw Error("The output parent must be a folder");
  accessSync(parent, constants.W_OK);
  const path = join(parent, basename(full));
  if (lstatSync(path, {throwIfNoEntry:false})) throw Error("Output already exists. Choose a new file.");
  return path;
}

export async function videoCommand([command, ...args], services = {}) {
  if (!command || command === "--help" || command === "help" || args.includes("--help")) return help;
  if (!Object.hasOwn(commands,command)) throw Error(help);
  const {values,positionals,tokens} = parseArgs({
    args, options:{output:string,...commands[command]}, allowPositionals:command === "stitch", tokens:true,
  });
  const seen = new Set();
  for (const item of tokens) {
    if (item.kind !== "option") continue;
    if (item.name !== "ref-image" && seen.has(item.name)) throw Error("Repeated option --" + item.name);
    seen.add(item.name);
    if (item.value !== undefined && !item.value.trim()) throw Error("Empty option --" + item.name);
  }
  if (["generate","extend","resume"].includes(command)) {
    const { cloudVideo } = await import("./video-cloud.mjs");
    return cloudVideo(command,values,services);
  }
  const { editVideo } = await import("./video-media.mjs");
  return editVideo(command,values,positionals);
}
