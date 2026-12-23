import { guest, loadClassic } from "../../shared/guest.ts";
import { gameHandler, type Session } from "../../classic/game-api.ts";
import { defaultModel, openAIModels, openAITransport } from "../../shared/openai.ts";
import { callable } from "../../classic/ai/callable.ts";
import { postgresStore } from "../../classic/storage/postgres.ts";

const adventures = loadClassic();
let handle: ReturnType<typeof gameHandler> | undefined;

export default {
  async fetch(request: Request) {
    if (new URL(request.url).pathname !== "/api/game") return new Response(null, { status: 404 });
    if (process.env.APP_ENVIRONMENT === "production") return guest("classic", request, adventures);
    const {
      GAME_MASTER_PROVIDER = "openai",
      OPENAI_MODEL = defaultModel,
      OPENAI_API_KEY,
      APP_PUBLIC_HOST,
      APP_DATABASE_URL,
      APP_ENVIRONMENT,
      TURNZERO_CLOUD_APP_TOKEN,
      TURNZERO_CLOUD_GATEWAY_URL,
      TURNZERO_CLOUD_API,
      TRAM_INVITE,
      TRAM_CALLABLE_ENABLED,
      TRAM_CALL_LIMIT,
    } = process.env;
    const gateway = TURNZERO_CLOUD_GATEWAY_URL || TURNZERO_CLOUD_API;
    const openai = GAME_MASTER_PROVIDER === "openai";
    const model = openAIModels.find(name => name === OPENAI_MODEL);
    const cap = Number(TRAM_CALL_LIMIT);
    if (
      APP_ENVIRONMENT !== "development" ||
      !APP_PUBLIC_HOST ||
      !APP_DATABASE_URL ||
      TRAM_CALLABLE_ENABLED !== "true" ||
      (openai
        ? !model || !OPENAI_API_KEY?.trim()
        : GAME_MASTER_PROVIDER !== "turnzero" || !gateway?.startsWith("https://") || !TURNZERO_CLOUD_APP_TOKEN) ||
      !TRAM_INVITE ||
      TRAM_INVITE.length < 24 ||
      !Number.isSafeInteger(cap) ||
      cap <= 0 ||
      cap > 120
    ) {
      return Response.json({ error: "Private testing is paused." }, { status: 503 });
    }
    handle ??= gameHandler({
      adventures,
      store: postgresStore<Session>(APP_DATABASE_URL),
      mode: "live",
      provider: openai ? "openai" : "turnzero",
      cookieSuffix: openai ? "_openai" : undefined,
      origin: "https://" + APP_PUBLIC_HOST,
      invitation: TRAM_INVITE,
      maxCalls: cap,
      master: (reserve, history, diagnose) =>
        callable({
          diagnose,
          history,
          reserve,
          retryInterpretation: true,
          model: openai ? model : undefined,
          direct: openai ? openAITransport(OPENAI_API_KEY!) : (body, signal) =>
            fetch(new URL("/egress/v0/ai-allowance/v1beta/models/gemini-3.8-flash:generateContent", gateway), {
              method: "POST",
              redirect: "error",
              headers: { "Content-Type": "application/json", Authorization: "Bearer " + TURNZERO_CLOUD_APP_TOKEN },
              signal,
              body,
            }),
        }),
    });
    return handle(request);
  },
};
