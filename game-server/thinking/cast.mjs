import { createHash } from "node:crypto";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { sourceFile } from "../shared/adventure-folder.mjs";
import { mediaLine, checkClip } from "./media.mjs";

export const presets = new Map([
  ["Darian","gOupLcAkjEnguROwi4oS"], ["Talia","OZ0L6eISlOejga3XjDFt"],
  ["Elowen","dvbL7qkNGZY1IqPGZAjM"], ["Eldrin","6WwXjDDEMyNmFG95zycZ"],
  ["Callum","fs2OqxduwXgp9foh2xjK"], ["Maisie","QtY3JBOUKEB5xzrRfOKc"],
]);
export const cues = new Set(["whispers","shouts","laughs","sighs","exhales","clears throat","gasps","chuckles",
  "curious","nervous","excited","sad","angry","mischievously","softly","warmly","sarcastic","crying","serious","thoughtful"]);
export const roleName = name => typeof name==="string" && /^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(name)
  && !presets.has(name) && name!=="narrator" && !Object.hasOwn(Object.prototype,name);
const fields = (value,allowed) => value && typeof value==="object" && !Array.isArray(value) &&
  Object.keys(value).every(k=>allowed.includes(k));
const stat = path => lstatSync(path,{throwIfNoEntry:false});
const digest = value => createHash("sha256").update(JSON.stringify(value)).digest("hex");

function validate(value,images) {
  const {narrator="Darian",voices,readings=[]} = value ?? {};
  if (!fields(value,["narrator","voices","readings"]) || !Array.isArray(voices) || voices.length>64 ||
      !Array.isArray(readings) || readings.length>128) throw Error("Invalid voices/voices.json. Use up to 64 voices and 128 readings.");
  const names = new Set(presets.keys());
  for (const role of voices) {
    if (!fields(role,["name","description","fallback"]) || !roleName(role.name) || names.has(role.name) ||
        !mediaLine(role.description) || !presets.has(role.fallback))
      throw Error("Each cast voice needs a unique name, a one-line description up to 320 characters and a preset fallback.");
    names.add(role.name);
  }
  if (!names.has(narrator)) throw Error("Choose an existing narrator in voices/voices.json.");
  const seen = new Set();
  for (const row of readings) {
    if (!fields(row,["image","text","voice","cue"]) ||
        (Object.hasOwn(row,"image") === Object.hasOwn(row,"text")) ||
        (row.image!==undefined ? !images.includes(row.image) : !mediaLine(row.text,2000)) ||
        (row.voice!==undefined && !names.has(row.voice)) || (row.cue!==undefined && !cues.has(row.cue)))
      throw Error("A reading needs one object or handout image or exact public reply text, with an optional known voice and cue.");
    const key = row.image ? "image:"+row.image : "reply:"+row.text;
    if (seen.has(key)) throw Error("Duplicate reading in voices/voices.json.");
    seen.add(key);
  }
  return {voices,narrator,readings};
}

// Identify a performance by its portable inputs. Neither account IDs nor
// private cache filenames belong in a published adventure.
export function withCast(story,dir) {
  if (stat(join(dir,"cast.json"))) throw Error("Use voices/voices.json. Remove the obsolete root cast.json.");
  const directory = join(dir,"voices");
  const voices = stat(directory);
  if (voices && !voices.isDirectory()) throw Error("Expected a local voices directory.");
  const source = stat(join(directory,"voices.json"));
  if (voices && !source) throw Error("Provide voices/voices.json for the adventure cast.");
  const folder = join(dir,"narration");
  const clips = stat(folder);
  if (!source && !clips) return story;
  if (clips && !clips.isDirectory()) throw Error("Expected a local narration directory.");
  if (source && (source.size>512*1024 || source.nlink!==1)) throw Error("Expected a local voices/voices.json of at most 512 KiB.");
  const images = (story.art?.images ?? []).filter(i=>i.kind!=="location").map(i=>i.file);
  const manifest = source ? JSON.parse(sourceFile(directory,"voices.json")) : undefined;
  const cast = validate(source ? manifest : {voices:[]},images);
  const hash = createHash("sha256").update(story.hash).update("voices\0").update(JSON.stringify(cast));
  let total = 0;
  const recordings = new Map();
  for (const row of readingList({...story,cast})) {
    const path = join(folder,row.file);
    const info = stat(path);
    if (!info) continue;
    total += info.size;
    if (info.nlink!==1 || info.size>4*1024*1024 || total>64*1024*1024) throw Error("Use local narration files up to 4 MiB per clip or 64 MiB total.");
    const bytes = sourceFile(folder,row.file);
    checkClip(bytes);
    hash.update(row.file).update(bytes);
    recordings.set(row.image ? "image:"+row.image : "reply:"+row.text,{
      file:row.file,bytes,offset:0,voice:row.voice,cue:row.cue,
      speaker:row.voice===cast.narrator ? "narrator" : row.voice,
    });
  }
  if (!source && !recordings.size) return story;
  return {...story,cast:{...cast,manifest},recordings,hash:hash.digest("hex")};
}

export function readingList(story) {
  const {voices=[],narrator="Darian",readings=[]} = story.cast ?? {};
  const images = (story.art?.images ?? []).filter(i=>i.kind!=="location").map(i=>({
    image:i.file,text:story.art.assets.get(i.file).alt,...readings.find(r=>r.image===i.file),
  }));
  return [...images,...readings.filter(r=>r.text)].map(({image,text,voice=narrator,cue})=>{
    const role = voices.find(v=>v.name===voice);
    const file = digest([image,text,voice,cue,role?.description,role?.fallback])+".mp3";
    return {image,text,voice,cue,file};
  });
}
