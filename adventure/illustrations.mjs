import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { mediaLine as line, mediaFile } from "./media.mjs";
import { reviewWebM } from "./webm.mjs";

const fields = (value, keys) => value && typeof value === "object" &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));

function localFile(directory, name, limit) {
  const path = join(directory,name);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit) throw Error("Expected a regular file within the size limit: "+name);
  return readFileSync(path);
}

function checkObjectTargets(image, objects, here) {
  const targets = image.objectTargets;
  if (!["location","reverse"].includes(image.kind) || !Array.isArray(targets))
    throw Error(here+".objectTargets must be a list on a location or reverse picture");
  for (const [i,target] of targets.entries()) {
    const path = here+".objectTargets["+i+"]";
    if (!fields(target,["image","x","y","width","height"]) || !objects.has(target.image))
      throw Error(path+" needs an object image, x, y, width and height");
    const {x,y,width,height} = target;
    if (![x,y,width,height].every(Number.isFinite) || x < 0 || y < 0 ||
        width <= 0 || height <= 0 || x+width > 100 || y+height > 100)
      throw Error(path+" must cover a nonempty area within the picture, in percentages");
    for (const other of targets.slice(0,i)) {
      if (x < other.x+other.width && other.x < x+width && y < other.y+other.height && other.y < y+height)
        throw Error(path+" overlaps another object target");
    }
  }
}

// Choose a folder explicitly. Public names never become filesystem paths at request time.
export function illustrate(story, directory, candidate, reviewImages = false) {
  if (!lstatSync(directory).isDirectory()) throw Error("Expected a picture directory");
  // Author tools can check an edit against the same limits before replacing the file.
  const source = candidate ?? localFile(directory,"images.json",65536);
  const batch = preparePictures(story,source,reviewImages);
  for (const file of batch.files) batch.add(file,localFile(directory,file,4*1024*1024));
  return batch.finish();
}

// The same validator and content hash apply to an in-memory bundle and a folder.
// Only the manifest is optional. A missing listed picture is a broken adventure.
export async function readIllustrations(story, source) {
  const parent = source.entry.slice(0,source.entry.lastIndexOf("/") + 1);
  const read = async name => Buffer.from(await source.read(parent+"images/"+name));
  let manifest;
  try { manifest = await read("images.json"); }
  catch (error) {
    if (error?.code === "ENOENT") return story;
    throw error;
  }
  const batch = preparePictures(story,manifest);
  for (const file of batch.files) batch.add(file,await read(file));
  return batch.finish();
}

// Validate every relative filename before loading any image data.
function preparePictures(story, source, reviewImages = false) {
  if (source.length > 65536) throw Error("images.json exceeds 64 KiB");
  const manifest = JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(source));
  if (!fields(manifest, ["theme","images"]) || !["journal","storybook"].includes(manifest.theme))
    throw Error("Expected only theme (journal or storybook) and images in images.json");
  const {theme,images} = manifest;
  if (!Array.isArray(images) || !images.length || images.length > 64)
    throw Error("Provide 1 to 64 pictures in images.json");
  const filesOfKind = kind => new Set(images.filter(image=>image?.kind === kind).map(image=>image.file));
  const locations = filesOfKind("location"), objects = filesOfKind("object");
  const reverseViews = [];
  const serialized = JSON.stringify(manifest);
  if (Buffer.byteLength(serialized)>65536) throw Error("Built images.json exceeds 64 KiB.");
  const hash = createHash("sha256").update(story.hash).update("images\0").update(serialized);
  const assets = new Map();
  let total = 0;
  const catalog = [];
  images.forEach((image,i) => {
    const here = "images["+i+"]";
    const reverse = image?.kind === "reverse";
    const keys = ["file","kind",reverse ? "from" : "description"];
    if (image && Object.hasOwn(image,"alt")) throw Error(here+".alt is obsolete. Use caption for public text.");
    if (reverse || image?.kind==="handout" || (image && Object.hasOwn(image,"caption"))) keys.push("caption");
    if (reverse && Object.hasOwn(image,"whenVisible")) keys.push("whenVisible");
    if (image && Object.hasOwn(image,"exitMarkers")) keys.push("exitMarkers");
    if (image && Object.hasOwn(image,"objectTargets")) keys.push("objectTargets");
    if (image && Object.hasOwn(image,"loop")) throw Error(here+".loop is obsolete. Use loopStart to repeat a WebM or omit it to play once.");
    for (const field of ["loopStart","stillAt"]) {
      if (!image || !Object.hasOwn(image,field)) continue;
      if (!mediaFile(image.file,".webm")) throw Error(here+"."+field+" is only for WebM illustrations");
      keys.push(field);
    }
    if (!fields(image, keys)) throw Error(here+" needs "+keys.join(", "));
    const {file,kind,description,caption,exitMarkers=[],loopStart,stillAt} = image;
    const video = mediaFile(file,".webm");
    if ((!video && !mediaFile(file,".webp")) || assets.has(file))
      throw Error(here+".file must be a unique lowercase WebP or WebM filename");
    if (!["location","object","handout","reverse"].includes(kind)) throw Error(here+".kind must be location, object, handout or reverse");
    if (keys.includes("objectTargets")) checkObjectTargets(image,objects,here);
    if (caption!==undefined && (!line(caption,1000) || caption!==caption.trim())) throw Error(here+".caption needs one line of public text (up to 1000 characters)");
    if (reverse) {
      if (!Array.isArray(image.from) || !image.from.length || !image.from.every(name=>locations.has(name)))
        throw Error(here+".from must list known location illustrations");
      if (Object.hasOwn(image,"whenVisible") && !objects.has(image.whenVisible))
        throw Error(here+".whenVisible must name an object illustration");
      reverseViews.push(image);
    } else {
      if (!line(description)) throw Error(here+".description needs one line for the model (up to 320 characters)");
      catalog.push({file,kind,description});
    }
    if (keys.includes("exitMarkers") && (kind === "object" || !Array.isArray(exitMarkers)))
      throw Error(here+".exitMarkers must be a list on a location illustration, reverse view or handout");
    const names = new Set();
    for (const [j,marker] of exitMarkers.entries()) {
      const path = here+".exitMarkers["+j+"]";
      const markerKeys = kind === "handout" ? ["marker","x","y","from"] : ["marker","x","y"];
      if (!fields(marker,markerKeys) || !line(marker.marker,64) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(marker.marker) ||
          ![marker.x,marker.y].every(n=>Number.isFinite(n) && n >= 0 && n <= 100))
        throw Error(path+" needs a lowercase marker name and x/y percentages from 0 to 100"+(kind === "handout" ? " and a from picture" : ""));
      if (kind === "handout" && !locations.has(marker.from))
        throw Error(path+".from must name a known location illustration");
      const key = [marker.from,marker.marker].join("/");
      if (names.has(key)) throw Error(path+" repeats a marker on the same picture");
      names.add(key);
    }
    assets.set(file,{caption,exitMarkers,objectTargets:image.objectTargets ?? [],loopStart,stillAt});
  });
  function add(file,sourceBytes) {
    if (sourceBytes.length > 4*1024*1024) throw Error("Picture exceeds 4 MiB: "+file);
    const asset = assets.get(file);
    const {loopStart,stillAt} = asset;
    const video = mediaFile(file,".webm");
    // Use the same anonymous stream in builds, play and review. Never expose
    // export notes or container attachments to a player.
    const bytes = video ? reviewWebM(sourceBytes,loopStart,stillAt) : sourceBytes;
    total += bytes.length;
    if (total > 24*1024*1024) throw Error("The picture set exceeds 24 MiB");
    if (!video && (bytes.length < 20 || bytes.toString("latin1",0,4) !== "RIFF" ||
        bytes.readUInt32LE(4) !== bytes.length-8 || bytes.toString("latin1",8,12) !== "WEBP"))
      throw Error("Picture is not a WebP file: "+file);
    // Review expires even on metadata edits. Saves depend only on playable data.
    hash.update(createHash("sha256").update(reviewImages ? sourceBytes : bytes).digest());
    asset.bytes = bytes;
  }
  // Give the model the names it can attach to exits at each location. The
  // coordinates and which views carry those markers are presentation details.
  for (const image of catalog) {
    if (image.kind !== "location") continue;
    const names = new Set();
    for (const picture of images) {
      for (const {marker,from} of picture.exitMarkers ?? []) {
        if (image.file === picture.file || image.file === from ||
            (picture.kind === "reverse" && picture.from.includes(image.file))) names.add(marker);
      }
    }
    if (names.size) image.markers = [...names];
  }
  if (Buffer.byteLength(JSON.stringify(catalog)) > 12000) throw Error("Image briefing exceeds 12,000 bytes");
  const finish = () => ({...story,hash:hash.digest("hex"),art:{theme,images:catalog,assets,reverseViews,manifest}});
  return {files:assets.keys(), add, finish};
}

function resolveMarkers(markers,scene,handout) {
  return markers.flatMap(({marker,x,y,from})=>{
    if (handout && from !== scene.image) return [];
    const route = scene.exits.find(exit=>exit.marker===marker);
    // Buttons send the public label as a move. Never promise a precise path
    // when that same move could describe a second exit.
    if (!route || scene.exits.some(other=>other!==route && other.label===route.label)) return [];
    return [{exit:route.label,x,y,...(handout ? {handout} : {})}];
  });
}

export function pictureExitMarkers(story,scene,history=[]) {
  const markers = file => story.art.assets.get(file)?.exitMarkers ?? [];
  const handouts = new Set(history.map(turn=>turn.handout).filter(Boolean));
  return [...resolveMarkers(markers(scene.image),scene),
    ...[...handouts].flatMap(file=>resolveMarkers(markers(file),scene,file))];
}

// A painted drop is another way to select a visible object. Send only its
// current list position and bounds. Never guess between identical pictures.
export function pictureObjectTargets(story,scene,file=scene.image) {
  const targets = story.art.assets.get(file)?.objectTargets ?? [];
  return targets.flatMap(({image,...bounds})=>{
    const matches = scene.visibleObjects.filter(item=>item.image===image);
    if (matches.length !== 1) return [];
    const item = matches[0];
    if ([...scene.visibleObjects,...scene.inventory].some(other=>other!==item && other.name===item.name)) return [];
    return [{index:scene.visibleObjects.indexOf(item),...bounds}];
  });
}

// A reverse view can show a way through even without its marker.
// Withhold the whole view until all its marked routes are known.
export function reverseView(story,scene) {
  const candidates = story.art.reverseViews.filter(view=>view.from.includes(scene.image) &&
    (!view.whenVisible || scene.visibleObjects.some(item=>item.image===view.whenVisible)));
  if (candidates.length !== 1) return null;
  const {file,exitMarkers=[]} = candidates[0];
  const markers = resolveMarkers(exitMarkers,scene);
  return markers.length === exitMarkers.length
    ? {image:file,exitMarkers:markers,objectTargets:pictureObjectTargets(story,scene,file)} : null;
}

// Only current pictures and illustrations in surviving replies are accessible.
// There is no separate discovery ledger to put back in sync on retry or undo.
export function pictureText(story,state,reverse=reverseView(story,state.scene)) {
  const {image,visibleObjects,inventory} = state.scene;
  const files = new Set([image,reverse?.image,...visibleObjects.map(o=>o.image),...inventory.map(o=>o.image),
    ...state.history.map(turn=>turn.handout ?? turn.examined?.image)]);
  return Object.fromEntries([...files].filter(Boolean).map(file=>[file,story.art.assets.get(file).caption ?? null]));
}
