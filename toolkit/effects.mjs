import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createEffects } from "../game-server/providers/elevenlabs-effects.mjs";
import { mediaFile } from "../game-server/thinking/media.mjs";
import { readModule } from "../game-server/thinking/folder.mjs";
import { key } from "./casting.mjs";

const stat = file=>lstatSync(file,{throwIfNoEntry:false});

// Allow preparation before effects.json is complete. A generated file is a
// candidate. Only the author's explicit manifest may make it playable.
export async function prepareEffect(dir,{file,kind,text,duration,music=false,generate=false},provider) {
  if (!stat(join(dir,"module.md")) || stat(join(dir,"adventure.json")) || stat(join(dir,"starter.json")))
    throw Error("Sound effects are for Thinking adventures only.");
  readModule(dir);
  if (!mediaFile(file,".mp3")) throw Error("Choose --file with a lowercase MP3 filename such as wind.mp3.");
  if (!["ambience","event"].includes(kind)) throw Error("Choose --kind ambience or event.");
  const seconds = Number(duration);
  if (typeof music!=="boolean") throw Error("Use --music for instrumental generation.");
  const minimum=music ? 3 : 0.5, maximum=music && kind==="ambience" ? 600 : 30;
  if (!Number.isFinite(seconds) || seconds<minimum || seconds>maximum)
    throw Error("Choose --duration from "+minimum+" to "+maximum+" seconds.");
  if (typeof text!=="string" || !text.trim() || !text.isWellFormed() || [...text.trim()].length>450 ||
      /[\p{Cc}\p{Bidi_Control}]/u.test(text.trim())) throw Error("Use --text for a short, one-line description of the original sound or music.");
  const folder = join(dir,"effects");
  const target = join(folder,file);
  const safe = ()=>{
    const info = stat(folder);
    if (info && !info.isDirectory()) throw Error("Expected a local effects directory.");
    if (stat(target)) throw Error("An effect with that name exists. Choose another name.");
  };
  safe();
  console.log((music ? "Eleven Music · " : "")+kind+" · "+seconds+" seconds · effects/"+file);
  if (!generate) return console.log("Add --generate to send the description to ElevenLabs and spend credits.");
  const api = provider ?? createEffects({apiKey:key(dir),secondsLimit:seconds,callLimit:1,...(music && {timeoutMs:120000})});
  mkdirSync(folder,{recursive:true});
  const bytes = await api.generate({text,duration:seconds,loop:kind==="ambience",...(music && {music}),confirm:true});
  safe();
  writeFileSync(target,bytes,{flag:"wx"});
  console.log("Listen to the file before listing it in effects/effects.json.");
}
