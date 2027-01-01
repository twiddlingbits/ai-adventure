// Type-check against the local draft without adding a runtime dependency.
import type { GameEngine } from "universal-adventure-interface";
import { configuredGame, engine } from "../../api/engine.ts";

const thinking:GameEngine = engine;
export { thinking };

import type { GameOptions } from "universal-adventure-interface/server";
export const preview: (...args: Parameters<typeof configuredGame>) => GameOptions = configuredGame;
