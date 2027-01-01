import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, lstatSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { postgresMigrations } from "../game-server/storage/migrations.ts";
import { buildPlayer, hostedBody } from "./build-web-player.mjs";

// Compile the dependency graph of the public tools, never the site or a developer's draft.
const root = fileURLToPath(new URL("../", import.meta.url));
const dist = join(root, "dist");
const out = join(dist, "npm");
mkdirSync(dist, { recursive: true });
if (realpathSync(dist) !== dist) throw Error("Expected a local dist directory");
rmSync(out, { recursive: true, force: true });
execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.toolkit.json"],
  {cwd:root, stdio:"inherit"});
const manifest = JSON.parse(readFileSync(join(root, "package/package.json")));
const { dependencies } = JSON.parse(readFileSync(join(root, "package.json")));
manifest.dependencies = { re2js: dependencies.re2js };
writeFileSync(join(out, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
const guides = ["README.md", "PLAY.md", "PLAYTEST.md", "PUBLISH.md",
  "FIRST-GAME.md", "MODULE.md", "PUZZLES.md", "RPG.md",
  "ILLUSTRATIONS.md", "VOICES.md", "NARRATION.md", "EFFECTS.md"];
for (const path of ["LICENSE", "docs/project-description.md", ...guides.map(file => "authoring/" + file), "package/AUTHOR.md", "package/APPS.md", "package/UPGRADING.md",
  ...["module.aak.md","tests/rehearsal.md"].map(file => "templates/the-last-ferry/" + file),
  "game-master/game-master.md", "game-master/illustrated-scene.md"]) {
  const source = join(root, path);
  if (realpathSync(source) !== source || !lstatSync(source).isFile()) throw Error("Expected a local file " + path);
  cpSync(source, join(out, path));
}
// npm renders the overview outside the repository. Keep its guide links on the release tag.
const tag = "https://github.com/twiddlingbits/ai-adventure-kit/blob/v" + manifest.version + "/";
const readme = readFileSync(join(root, "README.md"), "utf8")
  .replace(/\]\((?=[\w.-]+(?:\/|\)))/g, "](" + tag);
writeFileSync(join(out, "README.md"), readme);
// Keep repository release instructions out of consuming projects.
const instructions = readFileSync(join(root, "package/PACKAGE-AGENTS.md"), "utf8")
  .replace("](../docs/project-description.md)", "](docs/project-description.md)");
writeFileSync(join(out, "AGENTS.md"), instructions);
// Only executable modules, declarations and runtime assets. Hosts import the
// package directly. No raw TypeScript tree or website build is needed.
for (const path of ["web/base.css", "web/lantern.svg",
  "web/player.css", "web/bees.svg"]) {
  cpSync(join(root, "player", path), join(out, "player", path));
}
for (const { name, url } of postgresMigrations) {
  const dest = join(out, "game-server/storage/migrations", name);
  mkdirSync(join(out, "game-server/storage/migrations"), { recursive: true });
  writeFileSync(dest, readFileSync(url, "utf8").replaceAll("\r\n", "\n"));
}
chmodSync(join(out, "cli/main.mjs"), 0o755);
writeFileSync(join(out, "player/web/body.html"), hostedBody());
await buildPlayer(join(out, "preview"));
// npm runs the same way on Windows and Unix. None of the copied files supply lifecycle scripts.
const [artifact] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, "pack", "--json",
  "--ignore-scripts", "--pack-destination", dist], {cwd:out,encoding:"utf8"}));
console.log("Packed", join(dist, artifact.filename), artifact.files.length, "files");
