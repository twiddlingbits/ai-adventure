// Public, serializable fields only. Clients never receive the authoritative game state.
export type GameRequest =
  | { action: "catalog"; invite?: string }
  | { action: "start"; storyId?: string; playerName?: string; invite?: string }
  | {
      action: "submit" | "restart" | "refresh" | "undo" | "restore";
      runId: string;
      revision: number;
      requestId: string;
      text?: string;
      playerName?: string;
    };

export type AdventureTheme = "lantern" | "railway";

export interface CatalogView {
  mode: "local" | "live";
  stories: {
    id: string;
    title: string;
    theme?: AdventureTheme;
    premise: string;
    duration: string;
    mode: "Classic";
    updated?: boolean;
    saved?: { location: string; playerName: string; runId: string; revision: number; won: boolean; lost?: boolean };
  }[];
}

export interface GameView {
  title: string;
  theme?: AdventureTheme;
  storyId: string;
  playerName: string;
  canUndo: boolean;
  canRestore: boolean;
  opening: string;
  runId: string;
  revision: number;
  // Count of active turns before the retained transcript window.
  offset: number;
  scene: {
    location: string;
    description: string;
    exits: string[];
    inventory: string[];
    objective: string;
    won: boolean;
    lost?: boolean;
    score?: number;
    quest?: {
      title: string;
      status: "active" | "paused" | "abandoned" | "completed" | "unfinished";
      objective: string;
    };
  };
  transcript: { input: string; reply: string }[];
  mode: "local" | "live";
}
