import { resolve } from "node:path";
import { defineConfig } from "vite";

// The loopback server serves the same page with /shared mounted alongside it.
export default defineConfig({
  root: "player/thinking",
  publicDir: false,
  resolve: { alias: { "/shared": resolve("player/shared") } },
  server: { fs: { allow: [".", "../shared", "../../node_modules"] } },
  build: { outDir: "../../dist/local", emptyOutDir: true },
});
