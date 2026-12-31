import { defineConfig } from "vite";
import { playerConfig } from "./scripts/build-web-player.mjs";

export default defineConfig(playerConfig("../../dist/local"));
