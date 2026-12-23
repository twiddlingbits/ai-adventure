import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPlayer } from "./preview-build.mjs";

// Compile the dependency graph of the public tools, never the site or a developer's draft.
const root = fileURLToPath(new URL("../../", import.meta.url));
const dist = join(root, "dist");
const out = join(dist, "npm");
mkdirSync(dist, { recursive: true });
if (realpathSync(dist) !== dist) throw Error("Expected a local dist directory");
rmSync(out, { recursive: true, force: true });
execFileSync(process.execPath, [join(root, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.toolkit.json"],
  {cwd:root, stdio:"inherit"});
const manifest = JSON.parse(readFileSync(join(root, "scripts/toolkit/package.json")));
const { dependencies } = JSON.parse(readFileSync(join(root, "package.json")));
manifest.dependencies = { re2js: dependencies.re2js };
writeFileSync(join(out, "package.json"), JSON.stringify(manifest, null, 2) + "\n");
const guides = ["README.md", "classic/ENGINE.md", "classic/FORMAT.md", "classic/PRINCIPLES.md",
  "classic/README.md", "classic/TRAM.md", "classic/examples/tram.json", "classic/templates/cover.webp",
  "classic/templates/starter.json", "classic/templates/tests/commands.json", "classic/templates/tests/return.case.json",
  "classic/templates/tests/visit.case.json", "classic/templates/tests/win.case.json",
  "classic/tool-loop.svg", "classic/turn-detail.svg", "classic/turn.svg", "thinking/CLASSIC.md",
  "thinking/README.md", "thinking/RPG.md"];
for (const path of ["LICENSE", ...guides.map(file => "authoring/" + file), "scripts/toolkit/AUTHOR.md",
  ...["listing.json","module.md","tests/rehearsal.md"].map(file => "scripts/toolkit/templates/thinking/" + file),
  "backend/thinking/game-master.md", "backend/thinking/illustrated-scene.md"]) {
  const source = join(root, path);
  if (realpathSync(source) !== source || !lstatSync(source).isFile()) throw Error("Expected a local file " + path);
  cpSync(source, join(out, path));
}
cpSync(join(root, "scripts/toolkit/README.md"), join(out, "README.md"));
// A host compiles the same runtime as the author. Keep its deploy inputs separate
// from the executable Node files. Only include sources in the compiled graph.
const runtime = ["backend", "contracts", "engine"].flatMap(part =>
  readdirSync(join(out, part), { recursive: true }).filter(path => /\.(?:m?js|md)$/.test(path))
    .map(path => join(part, path.replace(/\.js$/, ".ts"))));
const player = ["classic/main.ts", "thinking/main.mjs", "thinking/style.css", "thinking/bees.svg",
  "shared/lantern.svg", "shared/railway.svg", "shared/player-name.js", "shared/story-card.js",
  "shared/style.css", "shared/preview.css"];
for (const file of [...runtime, ...player.map(file => join("web", file))]) {
  const source = join(root, file);
  if (realpathSync(source) !== source || !lstatSync(source).isFile()) throw Error("Expected host source " + file);
  cpSync(source, join(out, "src", file));
}
chmodSync(join(out, "scripts/toolkit/cli.mjs"), 0o755);
await buildPlayer(join(out, "player"));
// npm runs the same way on Windows and Unix. None of the copied files supply lifecycle scripts.
const [artifact] = JSON.parse(execFileSync(process.execPath, [process.env.npm_execpath, "pack", "--json",
  "--ignore-scripts", "--pack-destination", dist], {cwd:out,encoding:"utf8"}));
console.log("Packed", join(dist, artifact.filename), artifact.files.length, "files");
