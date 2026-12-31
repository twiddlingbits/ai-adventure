import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, normalizePath } from "vite";

const web = fileURLToPath(new URL("../player/web/", import.meta.url));

function template() {
  return readFileSync(join(web, "player.template.html"), "utf8");
}

// Keep the entire body, including dialogs outside the page wrapper. A host
// supplies its own navigation, credits and document head at build time.
export function hostedBody() {
  const source = template();
  const body = source.match(/<body>([\s\S]*?)<\/body>/)?.[1];
  if (!body) throw Error("Missing player body");
  const html = body.replace(/<header\b[^>]*>[\s\S]*?<\/header>/, "<!--header-->")
    .replace(/<footer>[\s\S]*?<\/footer>/, "<!--footer-->");
  if (!html.includes("<!--header-->") || !html.includes("<!--footer-->") ||
      /<(header|footer|script)\b|library-filter|Local preview/i.test(html))
    throw Error("Check hosted player slots");
  return html;
}

// Reuse the complete player with local navigation and disclosure for one draft.
function playerPage() {
  return template()
    .replace('<html lang="en">', '<html lang="en" data-gm="__GM__">')
    .replace(/<title>.*?<\/title>/, "<title>__PLAYER_TITLE__</title>")
    .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="data:,">')
    .replace("</head>", '<link rel="stylesheet" href="/preview.css"></head>')
    .replace(/<header[\s\S]*?<\/header>/, `
      <header class="preview-header">
        <span>__PLAYER_TITLE__</span>
        <strong>__GM_LABEL__</strong>
        <div class="catalog-tools"></div>
      </header>`)
    .replace(/<footer>[\s\S]*?<\/footer>/, "")
    .replace(/<div class="catalog-intro">[\s\S]*?<\/div>/, `
      <div class="catalog-intro">
        <h1 id="catalog-title">Play your <em>adventure</em></h1>
        <p>__DISCLOSURE__</p>
      </div>`)
    .replaceAll("ALL ADVENTURES", "BACK TO MENU");
}

// Vite uses index.html as the public page name for both builds.
export function playerConfig(outDir, page = template) {
  const menu = normalizePath(join(web, "index.html"));
  return {
    root: web, publicDir: false, envDir: false,
    build: { outDir, emptyOutDir: true, rolldownOptions: { input: menu } },
    plugins: [{
      name: "web-player-template",
      enforce: "pre",
      resolveId(id) {
        if (id === menu) return id;
      },
      load(id) {
        if (id === menu) return page();
      },
    }],
  };
}

// Run at package build time, never from a creator's project.
export async function buildPlayer(targetDir) {
  const bundle = await build({
    ...playerConfig(resolve(targetDir), playerPage),
    mode: "toolkit", configFile: false, logLevel: "error",
  });
  const files = bundle.output.map(item => item.fileName).filter(name => name.startsWith("assets/"));
  writeFileSync(join(targetDir, "assets.json"), JSON.stringify(files));
}
