import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { rename } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { parseEnv } from "node:util";
import { sourceFile } from "../game-server/shared/adventure-folder.mjs";
import { createVoiceLibrary } from "../game-server/providers/elevenlabs-voices.mjs";
import { createCasting } from "../game-server/thinking/casting.mjs";
import { readThinkingFolder } from "../game-server/thinking/folder.mjs";
import { privateDirectory } from "./assistant.mjs";

export const voiceHome = dir => privateDirectory(process.env.AI_ADVENTURE_VOICE_HOME || dir);
export function key(dir) {
  const name = "ELEVENLABS_API_KEY";
  if (process.env[name]?.trim()) return process.env[name].trim();
  try { return parseEnv(sourceFile(dir,".env").toString("utf8"))[name]?.trim(); }
  catch { return undefined; }
}
function management(dir,callLimit=25) {
  const apiKey = key(dir);
  if (!apiKey) throw Error("Set ELEVENLABS_API_KEY privately for voice management.");
  return createVoiceLibrary({apiKey,callLimit});
}

function folder(dir) {
  const root = join(voiceHome(dir),"voices");
  mkdirSync(root,{recursive:true,mode:0o700});
  if (!lstatSync(root).isDirectory()) throw Error("Expected a private voices folder.");
  return root;
}
function read(root,file,otherwise) {
  if (!lstatSync(join(root,file),{throwIfNoEntry:false})) return otherwise;
  return JSON.parse(sourceFile(root,file));
}
async function put(root,file,value) {
  const tmp = join(root,randomUUID()+".tmp");
  writeFileSync(tmp,value,{flag:"wx",mode:0o600});
  // A Windows scanner may briefly hold the previous index open.
  for (let attempt=0; ;attempt++) {
    try { return await rename(tmp,join(root,file)); }
    catch (error) {
      if (attempt>=5 || !["EPERM","EBUSY","EACCES"].includes(error.code)) throw error;
      await wait(20*(attempt+1));
    }
  }
}
const write = (root,file,map) => put(root,file,JSON.stringify(map,null,2)+"\n");
const passage = "Listen for the last train. Just before midnight, the lights will flicker and the wind will fall still. Then you will hear it.";

// Explicitly opt in to creating account resources during a local playtest.
// Reserve before the first call. A failed or interrupted attempt stays spent.
const designFile = (run,slot) => typeof run==="string" && /^[a-f0-9-]{36}$/.test(run) && [0,1].includes(slot)
  ? run+"-"+slot+".json" : undefined;

export function liveDesigner(root,provider) {
  const active = new Map();
  let left = 2;
  return async ({run,role,description,slot})=>{
    const file = designFile(run,slot);
    if (!file) return;
    if (active.has(file)) return active.get(file);
    const saved = read(root,file);
    if (saved) return saved.id;
    writeFileSync(join(root,file),"{}",{flag:"wx",mode:0o600});
    if (!left) return;
    left--;
    const task = (async ()=>{
      const sample = await provider.design({description,text:passage,confirm:true});
      const {id} = await provider.save({id:sample.previews[0].id,description,name:"Adventure "+run.slice(0,8)+" "+slot,confirm:true});
      await write(root,file,{role,id});
      return id;
    })();
    active.set(file,task);
    return task;
  };
}

export function localCasting(dir,allowDesign=false) {
  const root = folder(dir);
  if (allowDesign) console.error("Voice Design enabled. Up to two paid designs and saved voices this run. ElevenLabs receives GM voice descriptions.");
  return createCasting({bindings:read(root,"bindings.json",{}),library:read(root,"library.json",[]),
    lookup:({run,slot})=>{
      const file = designFile(run,slot);
      return file && read(root,file)?.id;
    },
    design:allowDesign ? liveDesigner(root,management(dir)) : undefined});
}

// Searches are read-only. Adding, designing and saving are separate explicit
// operations so that listening to three candidates never consumes three slots.
export async function voiceCommand(dir,options,provider) {
  const story = readThinkingFolder(dir,true,{preparingNarration:true});
  const root = folder(dir);
  const actions = {
    search:["shared","page"],sync:[],bind:["name","owner","add"],
    audition:["name","text","sample","seed","generate"],select:["name","save"],
  };
  const action = Object.keys(actions).find(k=>options[k]!==undefined);
  if (!action || Object.keys(options).some(k=>k!==action && !actions[action].includes(k)))
    throw Error("Choose one voices action: --search, --sync, --bind, --audition or --select.");
  const api = () => provider ??= management(dir,action==="sync" ? 250 : 25);
  if (action==="search") return api().search({query:options.search,shared:!!options.shared,page:options.page});
  if (action==="sync") {
    const voices = new Map();
    const visited = new Set();
    let page;
    do {
      if (visited.has(page) || visited.size>=250) throw Error("Voice list did not finish. Previous library preserved.");
      visited.add(page);
      const result = await api().search({page});
      for (const voice of result.voices) voices.set(voice.id,voice);
      page = result.nextPage;
    } while (page);
    await write(root,"library.json",[...voices.values()]);
    return {available:voices.size};
  }
  const role = story.cast?.voices.find(v=>v.name===options.name);
  if (!role) throw Error("Use --name with a named voice from voices/voices.json.");
  const base = story.id+"."+role.name;
  const manifest = base+".json";
  const data = read(root,"bindings.json",{});
  const bind = async id=>{
    if (typeof id!=="string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id)) throw Error("Invalid voice ID.");
    await write(root,"bindings.json",{...data,[story.id]:{...data[story.id],[role.name]:id}});
    return {bound:role.name};
  };
  if (action==="bind") {
    if (!!options.owner!==!!options.add) throw Error("Use --owner and --add together for a shared voice.");
    if (!options.add) return bind(options.bind);
    const result = await api().add({id:options.bind,owner:options.owner,name:role.name,confirm:true});
    return bind(result.id);
  }
  if (action==="audition") {
    // The GM's private description may contain story context or spoilers.
    // Only an explicit generation prompt may leave for the voice provider.
    const prompt = options.text?.trim();
    if (!prompt || !prompt.isWellFormed() || [...prompt].length<20 || [...prompt].length>1000 ||
        /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(prompt))
      throw Error("Use --text for a one-line Voice Design prompt of 20 to 1,000 characters.");
    const text = options.sample ?? passage;
    if (!options.generate) return {name:role.name,characters:text.length,next:"Add --generate for three paid Voice Design auditions."};
    const {previews,model,seed} = await api().design({text,description:prompt,
      seed:options.seed===undefined ? undefined : Number(options.seed),confirm:true});
    const files = await Promise.all(previews.map(async ({audio},i)=>{
      const file = base+"."+randomUUID()+"."+(i+1)+".mp3";
      await put(root,file,audio);
      return file;
    }));
    await write(root,manifest,{description:role.description,prompt,model,seed,text,files,ids:previews.map(v=>v.id)});
    return {name:role.name,model,seed,files:files.map(f=>join(root,f))};
  }
  if (!options.save || !/^[123]$/.test(options.select)) throw Error("Choose an audition with --select 1, 2 or 3 and --save.");
  const choice = read(root,manifest);
  if (!choice?.prompt || choice.description!==role.description) throw Error("Audition this voice before selecting.");
  if (choice.saved) {
    if (choice.saved.selection!==options.select) throw Error("Already saved. Run a new audition before choosing a different voice.");
    return bind(choice.saved.id);
  }
  const {id} = await api().save({id:choice.ids[Number(options.select)-1],name:role.name,description:choice.prompt,confirm:true});
  await write(root,manifest,{...choice,saved:{selection:options.select,id}});
  return bind(id);
}
