import { readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build, normalizePath } from "vite";

const web = fileURLToPath(new URL("../../web/", import.meta.url));

// Keep both player templates. Only the surrounding site navigation, branding
// and catalog introduction change in the single-adventure player.
function playerPage(mode) {
  return readFileSync(join(web, mode, "index.html"), "utf8")
    .replace('<html lang="en">', '<html lang="en" data-gm="__GM__">')
    .replace(/<title>.*?<\/title>/, "<title>Local preview</title>")
    .replace(/<link rel="icon"[^>]*>/, '<link rel="icon" href="data:,">')
    .replace('src="/main.', `src="/${mode}/main.`)
    .replace('href="/style.css"', 'href="/thinking/style.css"')
    .replace("</head>", '<link rel="stylesheet" href="/shared/preview.css"></head>')
    .replace(/<header[\s\S]*?<\/header>/, `
      <header class="preview-header">
        <span>Local preview</span>
        <strong>__GM_LABEL__</strong>
        <div class="${mode === "classic" ? "header-right" : "catalog-tools"}"></div>
      </header>`)
    .replace(/<footer>[\s\S]*?<\/footer>/, "")
    .replace(/<div class="catalog-intro">[\s\S]*?<\/div>/, `
      <div class="catalog-intro">
        <h1 id="catalog-title">Play your <em>adventure</em></h1>
        <p>__DISCLOSURE__ Progress lasts until you stop this preview.</p>
      </div>`)
    .replaceAll("ALL ADVENTURES", "BACK TO PREVIEW");
}

// Run at package build time, never from a creator's project.
export async function buildPlayer(targetDir) {
  const menu = normalizePath(join(web, "index.html"));
  const classic = normalizePath(join(web, "classic.html"));
  const bundle = await build({
    root: web, mode: "toolkit", configFile: false, envDir: false, publicDir: false,
    logLevel: "error",
    build: {
      outDir: resolve(targetDir), emptyOutDir: false,
      rolldownOptions: { input: [menu, classic] },
    },
    plugins: [{
      name: "local-player",
      enforce: "pre",
      resolveId(id) {
        if (id === menu || id === classic) return id;
      },
      load(id) {
        if (id === menu) return playerPage("thinking");
        if (id === classic) return playerPage("classic");
        // The site's panoramic banner and public assets aren't in this build.
        if (id === normalizePath(join(web, "shared/style.css")))
          return readFileSync(id, "utf8").replace('url("/adventure.webp")', "none");
      },
    }],
  });
  const files = bundle.output.map(item => item.fileName).filter(name => name.startsWith("assets/"));
  writeFileSync(join(targetDir, "assets.json"), JSON.stringify(files));
}
