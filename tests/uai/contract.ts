// Type-check against the local draft without adding a runtime dependency.
import type { GameEngine } from "universal-adventure-interface";
import { engine } from "../../api/engine.ts";

const thinking:GameEngine = engine;
export { thinking };

import type { GameOptions } from "universal-adventure-interface/server";
import { configuredGame } from "../../session/configured.mjs";
export const preview: (...args: Parameters<typeof configuredGame>) => GameOptions = configuredGame;
