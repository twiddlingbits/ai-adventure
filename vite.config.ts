import { defineConfig } from "vite";

export default defineConfig({
  root: "web/classic",
  publicDir: "../shared/public",
  // Vite resolves these paths from the Classic client, including in middleware mode.
  server: { fs: { allow: [".", "../shared", "../../node_modules"] } },
  build: { outDir: "../../deploy/client", emptyOutDir: true },
});
