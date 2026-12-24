import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEffects } from "../game-server/providers/elevenlabs-effects.mjs";
import { validEffectName } from "../game-server/thinking/effects.mjs";
import { readModule } from "../game-server/thinking/folder.mjs";
import { key } from "./casting.mjs";

const stat = file=>lstatSync(file,{throwIfNoEntry:false});

// Allow preparation before effects.json is complete. A generated file is a
// candidate. Only the author's explicit manifest may make it playable.
export async function prepareEffect(dir,{name,text,duration,loop=false,generate=false},provider) {
  if (!stat(join(dir,"module.md")) || stat(join(dir,"adventure.json")) || stat(join(dir,"starter.json")))
    throw Error("Sound effects are for Thinking adventures only.");
  readModule(dir);
  if (!validEffectName(name)) throw Error("Choose --name with a lowercase letter followed by letters, digits or hyphens (48 total).");
  const seconds = Number(duration);
  if (!Number.isFinite(seconds) || seconds<0.5 || seconds>30) throw Error("Choose --duration from 0.5 to 30 seconds.");
  if (typeof text!=="string" || !text.trim() || !text.isWellFormed() || [...text.trim()].length>450 ||
      /[\p{Cc}\p{Bidi_Control}]/u.test(text.trim())) throw Error("Use --text for a short, one-line description of a non-musical sound.");
  const folder = join(dir,"effects");
  const file = join(folder,name+".mp3");
  const safe = ()=>{
    const info = stat(folder);
    if (info && !info.isDirectory()) throw Error("Expected a local effects directory.");
    if (stat(file)) throw Error("An effect with that name exists. Choose another name.");
  };
  safe();
  console.log((loop ? "Loop" : "Event")+" · "+seconds+" seconds · effects/"+name+".mp3");
  if (!generate) return console.log("Add --generate to send the description to ElevenLabs and spend credits.");
  const api = provider ?? createEffects({apiKey:key(dir)});
  mkdirSync(folder,{recursive:true});
  const bytes = await api.generate({text,duration:seconds,loop,confirm:true});
  safe();
  writeFileSync(file,bytes,{flag:"wx"});
  console.log("Listen to the file before listing it in effects/effects.json.");
}
