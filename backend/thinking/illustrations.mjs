import { lstatSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { validScene } from "../../engine/thinking/session.mjs";

const fields = (value, keys) => value && typeof value === "object" &&
  Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
const line = (text, max) => typeof text === "string" && text.trim() && text.length <= max &&
  text.isWellFormed() && !/[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(text);

function localFile(directory, name, limit) {
  const path = join(directory,name);
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.size > limit) throw Error("Expected a regular file within the size limit: "+name);
  return readFileSync(path);
}

// Choose a folder explicitly. Public names never become filesystem paths at request time.
export function illustrate(story, directory) {
  if (!lstatSync(directory).isDirectory()) throw Error("Expected a picture directory");
  const source = localFile(directory,"images.json",65536);
  const manifest = JSON.parse(source.toString("utf8"));
  if (!fields(manifest, ["theme","opening","images"]) || !["journal","storybook"].includes(manifest.theme))
    throw Error("Expected theme journal or storybook, opening and images in images.json");
  const {theme,opening,images} = manifest;
  if (!Array.isArray(images) || !images.length || images.length > 64)
    throw Error("Provide 1 to 64 pictures in images.json");
  const hash = createHash("sha256").update(story.hash).update(source);
  const assets = new Map();
  let total = 0;
  const catalog = images.map((image,i) => {
    const here = "images["+i+"]";
    const keys = ["file","kind","description","alt"];
    if (image && Object.hasOwn(image,"exitMarkers")) keys.push("exitMarkers");
    if (!fields(image, keys)) throw Error(here+" needs file, kind, description and alt");
    const {file,kind,description,alt,exitMarkers=[]} = image;
    if (typeof file !== "string" || !/^[a-z0-9][a-z0-9-]{0,58}\.webp$/.test(file) || assets.has(file))
      throw Error(here+".file must be a unique lowercase WebP filename");
    if (!["location","object","handout"].includes(kind)) throw Error(here+".kind must be location, object or handout");
    if (!line(description,320) || !line(alt,1000))
      throw Error(here+" requires a single-line model description (320 characters) and public alt text (1000)");
    if (keys.includes("exitMarkers") && (kind !== "location" || !Array.isArray(exitMarkers)))
      throw Error(here+".exitMarkers must be a list on a location picture");
    for (const [j,marker] of exitMarkers.entries()) {
      if (!fields(marker,["exit","x","y"]) || !line(marker.exit,160) ||
          ![marker.x,marker.y].every(n=>Number.isFinite(n) && n >= 0 && n <= 100))
        throw Error(here+".exitMarkers["+j+"] needs an exit label and x/y percentages from 0 to 100");
    }
    const bytes = localFile(directory,file,4*1024*1024);
    total += bytes.length;
    if (total > 24*1024*1024) throw Error("The picture set exceeds 24 MiB");
    if (bytes.length < 20 || bytes.toString("latin1",0,4) !== "RIFF" ||
        bytes.readUInt32LE(4) !== bytes.length-8 || bytes.toString("latin1",8,12) !== "WEBP")
      throw Error(here+".file is not a WebP file: "+file);
    hash.update(createHash("sha256").update(bytes).digest());
    assets.set(file,{alt,bytes,exitMarkers});
    return {file,kind,description};
  });
  if (Buffer.byteLength(JSON.stringify(catalog)) > 12000) throw Error("Image briefing exceeds 12,000 bytes");
  if (!fields(opening, ["image","visibleObjects","inventory"]) || !Array.isArray(opening.inventory) ||
      opening.inventory.length !== story.scene.inventory.length)
    throw Error("opening needs image, visibleObjects and one inventory picture per starting item");
  const scene = {...story.scene, image:opening.image, visibleObjects:opening.visibleObjects,
    inventory:story.scene.inventory.map((name,i)=>({name,image:opening.inventory[i]}))};
  if (!validScene(scene,catalog)) throw Error("Check opening image, visibleObjects and inventory against the picture list");
  return {...story,hash:hash.digest("hex"),scene,art:{theme,images:catalog,assets}};
}

export function pictureExitMarkers(story,scene) {
  const markers = story.art.assets.get(scene.image)?.exitMarkers ?? [];
  return markers.flatMap(({exit,x,y})=>{
    const prefix = exit.toLowerCase();
    const matches = scene.exits.filter(label=>{
      const lower = label.toLowerCase();
      return lower === prefix || (lower.startsWith(prefix) && /^[\s:—–]/u.test(lower.slice(prefix.length)));
    });
    return matches.length === 1 ? [{exit:matches[0],x,y}] : [];
  });
}

// Only current scene pictures and handouts in surviving history are accessible.
// There is no separate discovery ledger to put back in sync on retry or undo.
export function pictureText(story,state) {
  const {image,visibleObjects,inventory} = state.scene;
  const files = new Set([image,...visibleObjects.map(o=>o.image),...inventory.map(o=>o.image),
    ...state.history.map(turn=>turn.handout)]);
  return Object.fromEntries([...files].filter(Boolean).map(file=>[file,story.art.assets.get(file).alt]));
}
