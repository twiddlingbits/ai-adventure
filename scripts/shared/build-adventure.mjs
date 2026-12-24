import { existsSync, lstatSync, mkdirSync, readdirSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { localFolders, projectRoot, sourceFile } from "../../game-server/shared/adventure-folder.mjs";
import { readThinkingFolder } from "../../game-server/thinking/folder.mjs";
import { readClassicFolder } from "../../game-server/classic/adventure-folder.mjs";

const output = join(projectRoot,"dist/adventures");

export function prepare(directory,expected) {
  if (!lstatSync(directory).isDirectory()) throw Error("Expected an adventure folder: "+directory);
  const thinking = existsSync(join(directory,"module.md"));
  const classic = ["adventure.json","starter.json"].some(file=>existsSync(join(directory,file)));
  const engine = thinking ? "thinking" : "classic";
  if (thinking === classic || (expected && expected !== engine))
    throw Error("Expected one "+(expected ?? "Classic or Thinking")+" adventure in "+directory);

  // Only playable files cross this boundary. Never copy a draft directory wholesale.
  const files = new Map();
  const story = thinking ? readThinkingFolder(directory) : readClassicFolder(directory);
  const id = thinking ? story.id : story.adventure.id;
  if (story.coverBytes) files.set("cover.webp",story.coverBytes);
  if (thinking) {
    files.set("module.md",sourceFile(directory,"module.md"));
    if (story.cast && existsSync(join(directory,"cast.json")))
      files.set("cast.json",JSON.stringify(story.cast,null,2)+"\n");
    for (const {file,bytes} of story.recordings?.values() ?? []) files.set("narration/"+file,bytes);
    if (story.effects) {
      files.set("effects/effects.json",JSON.stringify(story.effects.list,null,2)+"\n");
      for (const {file,bytes} of story.effects.clips.values()) files.set("effects/"+file,bytes);
    }
    const {title,description,difficulty,duration} = story;
    files.set("listing.json",JSON.stringify({id,title,description,difficulty,duration},null,2)+"\n");
    if (story.art) {
      files.set("images/images.json",sourceFile(join(directory,"images"),"images.json"));
      for (const [file,{bytes}] of story.art.assets) files.set("images/"+file,bytes);
    }
  } else {
    files.set("adventure.json",JSON.stringify(story.adventure,null,2)+"\n");
  }
  return {id,engine,files,source:realpathSync(directory)};
}

function inside(parent,child) {
  const path = relative(parent,child);
  return !isAbsolute(path) && path !== ".." && !path.startsWith(".."+sep);
}

// Refuse to overwrite an author folder or follow a link in a previous build.
function generatedFiles(directory,engine,id) {
  const entries = readdirSync(directory,{withFileTypes:true});
  if (!entries.length) return [];
  const previous = prepare(directory,engine);
  if (previous.id !== id) throw Error("Unrelated adventure in "+directory);
  for (const item of entries) {
    if (item.isFile() && previous.files.has(item.name)) continue;
    if (["images","narration","effects"].includes(item.name) && item.isDirectory() &&
        [...previous.files.keys()].some(file=>file.startsWith(item.name+"/"))) {
      for (const entry of readdirSync(join(directory,item.name),{withFileTypes:true})) {
        if (!entry.isFile() || !previous.files.has(item.name+"/"+entry.name))
          throw Error("Unexpected file in built "+item.name+": "+entry.name);
      }
    } else throw Error("Unexpected file in build folder: "+item.name);
  }
  return [...previous.files.keys()];
}

function planBuild({id,engine,files},root,sources) {
  const parent = join(root,engine);
  const destination = join(parent,id);
  if (sources.some(source=>inside(source,destination) || inside(destination,source)))
    throw Error("Build overlaps source: "+destination);
  mkdirSync(parent,{recursive:true});
  if (realpathSync(parent) !== parent)
    throw Error("Unsafe build destination: "+destination);
  mkdirSync(destination,{recursive:true});
  if (!lstatSync(destination).isDirectory() || realpathSync(destination) !== destination)
    throw Error("Unsafe build destination: "+destination);
  const previous = generatedFiles(destination,engine,id);
  return {destination,previous,files};
}

function writeBuild({destination,previous,files}) {
  const images = join(destination,"images");
  const narration = join(destination,"narration");
  const effects = join(destination,"effects");
  if (files.has("effects/effects.json")) mkdirSync(effects,{recursive:true});
  const audio = [...files.keys()].some(file=>file.startsWith("narration/"));
  if (audio) mkdirSync(narration,{recursive:true});
  if (files.has("images/images.json")) mkdirSync(images,{recursive:true});
  for (const file of previous) unlinkSync(join(destination,file));
  if (!files.has("images/images.json") && existsSync(images)) rmdirSync(images);
  if (!audio && existsSync(narration)) rmdirSync(narration);
  if (!files.has("effects/effects.json") && existsSync(effects)) rmdirSync(effects);
  for (const [file,bytes] of files) writeFileSync(join(destination,file),bytes,{flag:"wx"});
  return destination;
}

export function buildAdventure(directory,root = output) {
  const entry = prepare(directory);
  return writeBuild(planBuild(entry,resolve(root),[entry.source]));
}

export function buildMenu(root = output,folders = localFolders) {
  const ready = ["thinking","classic"].flatMap(engine=>folders(engine).map(path=>prepare(path,engine)));
  const seen = new Set();
  for (const {id,engine} of ready) {
    const key = engine+"/"+id.toLowerCase();
    if (seen.has(key)) throw Error("Repeated menu adventure: "+key);
    seen.add(key);
  }
  const menu = {thinking:[],classic:[]};
  const sources = ready.map(item=>item.source);
  const plans = ready.map(entry=>planBuild(entry,resolve(root),sources));
  for (const [i,plan] of plans.entries()) menu[ready[i].engine].push(writeBuild(plan));
  return menu;
}

if (import.meta.main) {
  const paths = process.argv.slice(2);
  if (paths.length > 1) throw Error("Pass one adventure folder, or omit it to build the menu.");
  const destinations = paths.length ? [buildAdventure(paths[0])] : Object.values(buildMenu()).flat();
  for (const path of destinations) console.log(path);
}
