import type { Listing } from "../shared/story-card.ts";

// Public, serializable fields only. Clients never receive the authoritative game state.
export type GameRequest =
  | { action: "catalog"; invite?: string }
  | { action: "start"; storyId?: string; playerName?: string; invite?: string }
  | {
      action: "submit" | "restart" | "refresh" | "undo" | "restore" | "save" | "restoreStart";
      saveName?: string;
      overwrite?: boolean;
      runId: string;
      revision: number;
      requestId: string;
      text?: string;
      playerName?: string;
    };

export type AdventureTheme = "lantern" | "railway";

export interface CatalogView {
  provider?: "vertex" | "turnzero" | "openai";
  mode: "local" | "live";
  stories: (Listing & {
    id: string;
    title: string;
    theme?: AdventureTheme;
    illustrated: boolean;
    video: boolean;
    sound: boolean;
    mode: "Classic";
    updated?: boolean;
    saved?: { location: string; playerName: string; runId: string; revision: number; won: boolean; lost?: boolean; quit?: boolean };
  })[];
}

export interface GameView {
  title: string;
  theme?: AdventureTheme;
  storyId: string;
  playerName: string;
  canUndo: boolean;
  canRestore: boolean;
  undoCount: number;
  saves: { name: string; location: string; turn: number }[];
  opening: string;
  runId: string;
  revision: number;
  // Count of active turns before the retained transcript window.
  offset: number;
  scene: {
    canSee: boolean;
    location: string;
    description: string;
    exits: string[];
    locationItems: string[];
    inventory: string[];
    objective: string;
    won: boolean;
    lost?: boolean;
    quit?: boolean;
    canQuit?: boolean;
    inventoryTakesStep?: boolean;
    score?: number;
    maxScore?: number;
    rank?: string;
    optionalObjectives?: { text: string; completed: boolean }[];
  };
  transcript: { input: string; reply: string }[];
  mode: "local" | "live";
}
