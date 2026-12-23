import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readClassicFolder } from "../../backend/classic/adventure-folder.mjs";
import { readThinkingFolder } from "../../backend/thinking/story-modules.mjs";
import { catalogFolders, projectRoot } from "../../backend/shared/adventure-folder.mjs";

// The public client gets only the fields printed on a card and its cover.
// Never copy the local build directory, even for a development deployment.
const client = join(projectRoot,"deploy/client");
const server = join(projectRoot,"deploy/lib/adventures");
const cards = {thinking:[],classic:[]};
const rules = [];
const modules = [];
mkdirSync(join(client,"covers"),{recursive:true});
for (const engine of Object.keys(cards)) {
  const seen = new Set();
  for (const directory of catalogFolders(engine)) {
    const entry = engine === "classic" ? readClassicFolder(directory) : readThinkingFolder(directory);
    const {id,title,description,premise,difficulty,duration} = entry.adventure ?? entry;
    if (seen.has(id.toLowerCase())) throw Error("Duplicate catalog entry: "+id);
    seen.add(id.toLowerCase());
    if (entry.adventure) rules.push(entry.adventure);
    else {
      // Keep original files server-side. Only the current scene and earned
      // handouts can resolve a picture through the guest API.
      const {coverBytes, art, ...story} = entry;
      const assets = [];
      if (art) {
        const dest = join(server, id);
        mkdirSync(dest, {recursive:true});
        for (const [file, {bytes, ...metadata}] of art.assets) {
          writeFileSync(join(dest,file), bytes);
          assets.push([file,metadata]);
        }
      }
      modules.push(art ? {...story, art:{...art,assets}} : story);
    }
    cards[engine].push({id,title,description:entry.adventure ? entry.adventure.menuDescription ?? premise : description,
      difficulty,duration,illustrated:!!entry.art,cover:entry.cover});
    if (entry.cover) writeFileSync(join(client,"covers",entry.cover),entry.coverBytes);
  }
}
mkdirSync(server,{recursive:true});
writeFileSync(join(server,"classic.json"),JSON.stringify(rules));
writeFileSync(join(server,"thinking.json"),JSON.stringify({stories:modules, classicCovers:Object.fromEntries(cards.classic.map(c=>[c.id,c.cover]))}));
writeFileSync(join(client,"catalog.json"),JSON.stringify(cards));

// Only the hosted build includes analytics. Local previews keep the original templates.
for (const page of ["index.html", "classic.html", "about.html", "history.html"]) {
  const file = join(client, page);
  const html = readFileSync(file, "utf8");
  const script = '<script defer src="/analytics.js"></script>';
  if (html.includes(script)) continue;
  const credit = 'turnzero.ai</a></small>';
  if (!html.includes(credit) || !html.includes("</head>")) throw Error("Missing analytics hook in " + page);
  writeFileSync(file, html.replace("</head>", script + "</head>")
    .replace(credit, 'turnzero.ai</a> · <a href="/privacy.html">Privacy</a></small>'));
}
