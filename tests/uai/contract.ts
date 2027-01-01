// Type-check against the local draft without adding a runtime dependency.
import type { GameEngine } from "universal-adventure-interface";
import { engine } from "../../api/engine.ts";

const thinking:GameEngine = engine;
export { thinking };
