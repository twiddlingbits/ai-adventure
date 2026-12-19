// Public, serializable fields only. Clients never receive the authoritative game state.
export type GameRequest =
  | { action: "start"; invite?: string }
  | {
      action: "submit" | "restart" | "refresh";
      runId: string;
      revision: number;
      requestId: string;
      text?: string;
    };

export interface GameView {
  title: string;
  opening: string;
  runId: string;
  revision: number;
  scene: {
    location: string;
    description: string;
    exits: string[];
    inventory: string[];
    objective: string;
    won: boolean;
  };
  transcript: { input: string; reply: string }[];
  mode: "local" | "live";
}
