import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEffects } from "../game-server/providers/elevenlabs-effects.mjs";
import { mediaFile } from "../game-server/thinking/media.mjs";
import { readModule } from "../game-server/thinking/folder.mjs";
import { key } from "./casting.mjs";

const stat = file=>lstatSync(file,{throwIfNoEntry:false});

// Allow preparation before effects.json is complete. A generated file is a
// candidate. Only the author's explicit manifest may make it playable.
export async function prepareEffect(dir,{file,kind,text,duration,generate=false},provider) {
  if (!stat(join(dir,"module.md")) || stat(join(dir,"adventure.json")) || stat(join(dir,"starter.json")))
    throw Error("Sound effects are for Thinking adventures only.");
  readModule(dir);
  if (!mediaFile(file,".mp3")) throw Error("Choose --file with a lowercase MP3 filename such as wind.mp3.");
  if (!["ambience","event"].includes(kind)) throw Error("Choose --kind ambience or event.");
  const seconds = Number(duration);
  if (!Number.isFinite(seconds) || seconds<0.5 || seconds>30) throw Error("Choose --duration from 0.5 to 30 seconds.");
  if (typeof text!=="string" || !text.trim() || !text.isWellFormed() || [...text.trim()].length>450 ||
      /[\p{Cc}\p{Bidi_Control}]/u.test(text.trim())) throw Error("Use --text for a short, one-line description of a non-musical sound.");
  const folder = join(dir,"effects");
  const target = join(folder,file);
  const safe = ()=>{
    const info = stat(folder);
    if (info && !info.isDirectory()) throw Error("Expected a local effects directory.");
    if (stat(target)) throw Error("An effect with that name exists. Choose another name.");
  };
  safe();
  console.log(kind+" · "+seconds+" seconds · effects/"+file);
  if (!generate) return console.log("Add --generate to send the description to ElevenLabs and spend credits.");
  const api = provider ?? createEffects({apiKey:key(dir)});
  mkdirSync(folder,{recursive:true});
  const bytes = await api.generate({text,duration:seconds,loop:kind==="ambience",confirm:true});
  safe();
  writeFileSync(target,bytes,{flag:"wx"});
  console.log("Listen to the file before listing it in effects/effects.json.");
}
