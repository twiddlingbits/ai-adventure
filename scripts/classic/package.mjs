import { execFileSync } from "node:child_process";
import { cp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
process.chdir(root);
// These folders are entirely generated. Keep the manifest and its application ID intact.
for (const directory of ["deploy/lib", "deploy/functions", "deploy/migrations"]) {
  await rm(directory, { recursive: true, force: true });
}
execFileSync(process.execPath, ["node_modules/typescript/bin/tsc", "-p", "tsconfig.functions.json"], {
  stdio: "inherit",
});
await mkdir("deploy/functions/api", { recursive: true });
// Turn Zero treats every file in functions/ as a route. Keep the TS module tree in lib/.
for (const route of ["health", "game", "thinking", "analytics"]) {
  await writeFile(
    `deploy/functions/api/${route}.js`,
    `export { default } from "../../lib/backend/functions/api/${route}.js";\n`,
  );
}
const { dependencies } = JSON.parse(await readFile("package.json", "utf8"));
await writeFile(
  "deploy/package.json",
  JSON.stringify({ private: true, type: "module", dependencies }, null, 2) + "\n",
);
for (const prompt of ["game-master.md", "illustrated-scene.md"]) {
  await cp("backend/thinking/" + prompt, "deploy/lib/backend/thinking/" + prompt);
}
await cp("backend/classic/migrations", "deploy/migrations", { recursive: true });
await cp("backend/shared/analytics-us.gz", "deploy/lib/backend/shared/analytics-us.gz");
