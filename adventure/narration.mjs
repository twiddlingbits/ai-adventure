import { createHash } from "node:crypto";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { sourceFile } from "./files.mjs";
import { cues, presets } from "./voice-manifest.mjs";
import { narrator } from "../session/voice-selection.mjs";
import { checkClip, mediaFile, mediaLine } from "./media.mjs";

const stat = path=>lstatSync(path,{throwIfNoEntry:false});
const fields = ["file","kind","voice","cue"];
const scripts = [...fields,"description","text"];
const captions = [...fields,"image"];

// A script is the public transcript of one approved recording. Image clips
// follow discovery of that image and never enter the GM's reply choices.
export function withNarration(story,directory,preparing=false) {
  const folder = join(directory,"narration");
  const info = stat(folder);
  if (!info) return story;
  if (!info.isDirectory()) throw Error("Expected a local narration directory.");
  const manifest = stat(join(folder,"narration.json"));
  if (!manifest?.isFile() || manifest.size>64*1024 || manifest.nlink!==1)
    throw Error("Provide a local narration/narration.json of at most 64 KiB.");
  const source = JSON.parse(sourceFile(folder,"narration.json"));
  const list = source?.narration;
  if (!Array.isArray(list) || Object.keys(source).length!==1 || !list.length || list.length>128)
    throw Error("Use an object with a narration list of 1 to 128 entries in narration/narration.json.");
  const hash = createHash("sha256").update(story.hash).update("narration\0").update(JSON.stringify(source));
  const names = new Set([...presets.keys(),...(story.cast?.voices.map(v=>v.name) ?? [])]);
  const images = new Map();
  const clips = new Map();
  const choices = [];
  const files = new Set();
  let total = 0;
  for (const item of list) {
    const {file,kind,description,voice=narrator(story),cue,image} = item ?? {};
    const readsImage = kind==="object" || kind==="handout";
    const allowed = readsImage ? captions : scripts;
    if (!mediaFile(file,".mp3") || files.has(file) || !names.has(voice) || (cue!==undefined && !cues.has(cue)))
      throw Error("Each narration needs a unique lowercase MP3 file and kind. Check the optional voice and cue.");
    if (Object.keys(item).some(field=>!allowed.includes(field)))
      throw Error(readsImage ? "Use image alone for a recorded caption. Remove text and description from that recording." :
        "Use only file, kind, description, text and optional voice and cue for a reply recording.");
    files.add(file);
    const text = readsImage ? story.art?.assets.get(image)?.caption : item.text;
    if (readsImage) {
      if (images.has(image) || !story.art?.images.some(i=>i.file===image && i.kind===kind) || !text)
        throw Error("Use one recording per object or handout image. Match its kind and give the image a caption.");
      images.set(image,file);
    } else if (kind==="narration" || kind==="dialogue") {
      if (!mediaLine(description) || !mediaLine(text,2000) || text!==text.trim())
        throw Error("Give each reply recording a private description and exact text.");
      choices.push({file,kind,description,text,voice});
    } else throw Error("Choose narration or dialogue for a reply, or object or handout with a matching image.");
    const data = stat(join(folder,file));
    if (!data && preparing) continue;
    if (!data?.isFile() || data.nlink!==1 || data.size>4*1024*1024 || (total+=data.size)>64*1024*1024)
      throw Error("Check narration/"+file+". Use local MP3s up to 4 MiB each and 64 MiB total.");
    const bytes = sourceFile(folder,file);
    checkClip(bytes);
    hash.update(file).update(bytes);
    clips.set(file,{file,bytes,text,voice,cue,image,speaker:voice===narrator(story) ? "narrator" : voice});
  }
  // Match the image briefing budget. Caption recordings never enter the GM request.
  if (Buffer.byteLength(JSON.stringify(choices))>12000)
    throw Error("Narration briefing exceeds 12,000 bytes. Shorten the reply passages or their descriptions.");
  return {...story,hash:hash.digest("hex"),narration:{list,clips,images,choices}};
}
