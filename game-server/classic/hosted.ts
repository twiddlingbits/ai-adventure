import { createHash } from "node:crypto";
import type { Adventure } from "../../engine/classic/index.ts";
import { defaultModel, openAITransport } from "../providers/openai.ts";
import { callable } from "./ai/callable.ts";
import { gameHandler, type Session } from "./game-api.ts";
import type { Store } from "../storage/index.ts";
import type { Listing } from "../shared/story-card.ts";

interface HostedClassic {
  adventures: Adventure[];
  listings?: Record<string, Listing>;
  store: Store<Session>;
  newGuest?: () => Promise<boolean>;
  reserve: () => Promise<boolean>;
  apiKey: string;
  baseUrl?: string;
  origin: string;
}

// The production entry point supplies the approved catalog, trusted origin and
// shared spending guard. None of those choices come from a player's request.
export function createClassicHandler({ adventures, listings, store, newGuest, reserve, apiKey, baseUrl, origin }: HostedClassic) {
  const direct = openAITransport(apiKey, baseUrl);
  return gameHandler({
    adventures,
    listings,
    origin,
    mode: "live",
    provider: "openai",
    publicGuests: { newGuest, reserve },
    store: {
      // Keep browser credentials out of durable storage. Reusing a cookie
      // from another engine or the private trial cannot select its data.
      update: (token, change) => store.update("classic-" + createHash("sha256").update(token).digest("hex"), change),
      reserveCall: async () => false,
    },
    master: (admit, history, diagnose) =>
      callable({ diagnose, history, reserve: admit, retryInterpretation: true, model: defaultModel, direct }),
  });
}
