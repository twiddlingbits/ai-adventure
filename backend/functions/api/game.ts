import { privateStories } from "../../private-stories.ts";
import { gameHandler, type Session } from "../../game.ts";
import { gemini } from "../../ai/gemini.ts";
import { postgresStore } from "../../storage/postgres.ts";

let handle: ReturnType<typeof gameHandler> | undefined;

export default {
  async fetch(request: Request) {
    if (new URL(request.url).pathname !== "/api/game") return new Response(null, { status: 404 });
    const {
      APP_PUBLIC_HOST,
      APP_DATABASE_URL,
      APP_ENVIRONMENT,
      TURNZERO_CLOUD_APP_TOKEN,
      TURNZERO_CLOUD_GATEWAY_URL,
      TURNZERO_CLOUD_API,
      TRAM_INVITE,
      TRAM_CALL_LIMIT,
    } = process.env;
    const gateway = TURNZERO_CLOUD_GATEWAY_URL || TURNZERO_CLOUD_API;
    const cap = Number(TRAM_CALL_LIMIT);
    if (
      APP_ENVIRONMENT !== "development" ||
      !APP_PUBLIC_HOST ||
      !APP_DATABASE_URL ||
      !gateway ||
      !TURNZERO_CLOUD_APP_TOKEN ||
      !TRAM_INVITE ||
      TRAM_INVITE.length < 24 ||
      !Number.isSafeInteger(cap) ||
      cap <= 0 ||
      cap > 120
    ) {
      return Response.json({ error: "Private testing is paused." }, { status: 503 });
    }
    handle ??= gameHandler({
      adventures: privateStories,
      store: postgresStore<Session>(APP_DATABASE_URL),
      mode: "live",
      origin: "https://" + APP_PUBLIC_HOST,
      invitation: TRAM_INVITE,
      maxCalls: cap,
      master: (reserve, history) =>
        gemini({ gateway, token: TURNZERO_CLOUD_APP_TOKEN, reserve, history, retryInterpretation: true }),
    });
    return handle(request);
  },
};
