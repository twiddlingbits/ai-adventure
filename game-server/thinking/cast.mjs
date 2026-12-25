import { createHash } from "node:crypto";
import { lstatSync } from "node:fs";
import { join } from "node:path";
import { sourceFile } from "../shared/adventure-folder.mjs";
import { mediaLine } from "./media.mjs";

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
function validate(value) {
  const {narrator="Darian",voices} = value ?? {};
  if (!fields(value,["narrator","voices"]) || !Array.isArray(voices) || voices.length>64)
    throw Error("Use up to 64 voices and an optional narrator in voices/voices.json. Put recordings in narration/narration.json.");
  const names = new Set(presets.keys());
  for (const role of voices) {
    if (!fields(role,["name","description","fallback"]) || !roleName(role.name) || names.has(role.name) ||
        !mediaLine(role.description) || !presets.has(role.fallback))
      throw Error("Each cast voice needs a unique name, a one-line description up to 320 characters and a preset fallback.");
    names.add(role.name);
  }
  if (!names.has(narrator)) throw Error("Choose an existing narrator in voices/voices.json.");
  return {voices,narrator};
}

export function withCast(story,dir) {
  if (stat(join(dir,"cast.json"))) throw Error("Use voices/voices.json. Remove the obsolete root cast.json.");
  const directory = join(dir,"voices");
  const voices = stat(directory);
  if (voices && !voices.isDirectory()) throw Error("Expected a local voices directory.");
  const source = stat(join(directory,"voices.json"));
  if (voices && !source) throw Error("Provide voices/voices.json for the adventure cast.");
  if (!source) return story;
  if (source.size>512*1024 || source.nlink!==1) throw Error("Expected a local voices/voices.json of at most 512 KiB.");
  const manifest = JSON.parse(sourceFile(directory,"voices.json"));
  const cast = validate(manifest);
  const hash = createHash("sha256").update(story.hash).update("voices\0").update(JSON.stringify(cast));
  return {...story,cast:{...cast,manifest},hash:hash.digest("hex")};
}
