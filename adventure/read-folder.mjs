import { moduleFile } from "./listing.ts";
import { join } from "node:path";
import { illustrate } from "./illustrations.mjs";
import { withCast } from "./voice-manifest.mjs";
import { withNarration } from "./narration.mjs";
import { withEffects } from "./effects.mjs";
import { existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { coverFor, listingFor, sourceFile } from "./files.mjs";

// The complete module is a private briefing. Its organization is up to the author.
export function validateModule(text) {
  const module = text.replaceAll("\r\n","\n").trim();
  if (!module || module.length > 12000) throw Error("Provide a nonempty module of at most 12,000 characters");
  return module;
}

// A deliberately small YAML subset. Nothing below the closing delimiter is metadata.
export function parseModule(text) {
  const header = /^\uFEFF?---\n([^\n]+)\n([^\n]+)\n---\n/.exec(text.replaceAll("\r\n","\n"));
  const bad = () => { throw Error("Expected module.aak.md front matter with id and single-line title between --- lines"); };
  if (!header) bad();
  const fields = new Map();
  for (const line of header.slice(1)) {
    const match = /^(id|title): +(.+)$/.exec(line);
    if (!match || fields.has(match[1])) bad();
    let value = match[2].trim();
    if (value.startsWith('"')) {
      try { value = JSON.parse(value); } catch { bad(); }
    } else if (/^'(?:[^']|'')*'$/.test(value)) value = value.slice(1,-1).replaceAll("''","'");
    else if (/^['!&*#>|{},[\]@%\x60]|^[-?](?:\s|$)|:(?:\s|$)|\s#/.test(value)) bad();
    if (!value.trim() || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(value) || !value.isWellFormed()) bad();
    fields.set(match[1],value);
  }
  const id = fields.get("id"), title = fields.get("title");
  if (!/^[a-z][a-z0-9-]{0,39}$/.test(id) || !title) bad();
  return {id,title,module:validateModule(header.input.slice(header[0].length))};
}

export function requireModule(directory) {
  if (existsSync(join(directory,"module.md"))) {
    if (existsSync(join(directory,moduleFile))) throw Error("Keep only "+moduleFile+" in "+directory+". Move the old module.md out of this folder.");
    throw Error("Rename module.md to "+moduleFile+" in "+directory);
  }
  if (!existsSync(join(directory,moduleFile)) ||
      ["adventure.cak.json","game.cak.ts","adventure.json","starter.json"].some(file=>existsSync(join(directory,file))))
    throw Error("Expected one Thinking adventure with module.aak.md in "+directory);
}

export function readModule(directory) {
  requireModule(directory);
  return parseModule(sourceFile(directory,moduleFile).toString("utf8")).module;
}

export function moduleStory(text) {
  const {id,title,module} = parseModule(text);
  return {id,title,module,hash:createHash("sha256").update("thinking-gm-start\0").update(module).digest("hex")};
}

export function readThinkingFolder(directory,withPictures = true,{preparingNarration=false,reviewImages=false} = {}) {
  requireModule(directory);
  const base = moduleStory(sourceFile(directory,moduleFile).toString("utf8"));
  const story = {...base, ...listingFor(directory,base), ...coverFor(directory,"thinking",base.id)};
  const pictures = join(directory,"images");
  if (!withPictures) return story;
  const illustrated = existsSync(pictures) ? illustrate(story,pictures,undefined,reviewImages) : story;
  const cast = withCast(illustrated,directory);
  return withEffects(withNarration(cast,directory,preparingNarration),directory);
}
