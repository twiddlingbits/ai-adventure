import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, normalizePath } from "vite";

// The local server mounts Thinking itself and serves Classic via Vite.
export default defineConfig(({ command }) => {
  if (command === "serve") return {
    root: "web/classic",
    publicDir: "../shared/public",
    server: { fs: { allow: [".", "../shared", "../../node_modules"] } },
    build: { outDir: "../../deploy/client" },
  };

  // Build both clients from the same templates the local server uses.
  const menu = normalizePath(resolve("web/index.html"));
  const classic = normalizePath(resolve("web/classic.html"));
  return {
    root: "web",
    publicDir: "shared/public",
    build: {
      outDir: "../deploy/client",
      emptyOutDir: true,
      rolldownOptions: { input: [menu, classic] },
    },
    plugins: [{
      name: "guest-pages",
      enforce: "pre",
      resolveId(id) {
        if (id === menu || id === classic) return id;
      },
      load(id) {
        if (id !== menu && id !== classic) return;
        const mode = id === menu ? "thinking" : "classic";
        return readFileSync(`web/${mode}/index.html`, "utf8")
          .replace(/<!-- local only -->[\s\S]*?<!-- end local -->/g, "")
          .replace('src="/main.', `src="/${mode}/main.`)
          .replace('href="/style.css"', 'href="/thinking/style.css"');
      },
    }],
  };
});
