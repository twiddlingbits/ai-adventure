import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  build: { outDir: "../deploy/client", emptyOutDir: true },
});
