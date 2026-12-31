// Classic owns these sources. Keep a checked copy so ordinary builds, tests
// and npm installs never need a sibling checkout or a third package.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
const [directory, flag] = process.argv.slice(2);
if (!directory || flag && flag !== "--write") throw Error("Use node scripts/shared/sync-terminal.mjs <Classic checkout> [--write]");
const source = resolve(directory);
const out = fileURLToPath(new URL("../../player/terminal/",import.meta.url));
const files = ["cli/terminal.ts", "cli/plain.ts", "cli/ansi.ts", "cli/text.ts", "src/format.ts"];
if (flag) mkdirSync(out, {recursive:true});
const read = path => readFileSync(path,"utf8").replaceAll("\r\n","\n");
for (const file of files) {
  const content = read(join(source,file));
  const target = join(out,file.split("/")[1]);
  if (flag) writeFileSync(target,content);
  else if (read(target)!==content) throw Error("Terminal source differs from Classic " + file);
}
console.log("Verified", files.length, "shared player sources.");
