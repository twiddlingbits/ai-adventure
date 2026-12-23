import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, normalizePath } from "vite";

// The local server mounts Thinking itself and serves Classic via Vite.
export default defineConfig(({ command }) => {
  if (command === "serve") return {
    root: "player/classic",
    publicDir: false,
    server: { fs: { allow: [".", "../shared", "../../node_modules"] } },
    build: { outDir: "../../dist/local" },
  };

  // Build both clients from the same templates the local server uses.
  const menu = normalizePath(resolve("player/index.html"));
  const classic = normalizePath(resolve("player/classic.html"));
  return {
    root: "player",
    publicDir: false,
    build: {
      outDir: "../dist/local",
      emptyOutDir: true,
      rolldownOptions: { input: [menu, classic] },
    },
    plugins: [{
      name: "local-pages",
      enforce: "pre",
      resolveId(id) {
        if (id === menu || id === classic) return id;
      },
      load(id) {
        if (id !== menu && id !== classic) return;
        const mode = id === menu ? "thinking" : "classic";
        return readFileSync(`player/${mode}/index.html`, "utf8")
          .replace('src="/main.', `src="/${mode}/main.`)
          .replace('href="/style.css"', 'href="/thinking/style.css"');
      },
    }],
  };
});
