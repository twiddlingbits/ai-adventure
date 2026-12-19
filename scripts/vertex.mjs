import { metered } from "./meter.mjs";
// Global Gemini 3.8 Flash Priority prices per million, including reasoning.
// https://cloud.google.com/model-garden/pricing
const multiplier = Date.now() >= Date.UTC(2027, 0, 1) ? 2 : 1;
export const rates = { input: 1.35 * multiplier, output: 6.75 * multiplier };
const micros = (input, output, tier) =>
  Math.ceil(
    tier === "ON_DEMAND"
      ? multiplier * (input * 0.75 + output * 3.75)
      : input * rates.input + output * rates.output,
  );

export const testingLimit = 10;
export function vertex(env, directory = ".local-saves", limit = testingLimit) {
  const { GOOGLE_CLOUD_PROJECT: project, GEMINI_API_KEY: key } = env;
  if (
    !key ||
    !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project ?? "") ||
    env.GOOGLE_CLOUD_LOCATION !== "global" ||
    env.GEMINI_MODEL !== "gemini-3.8-flash" ||
    env.VERTEX_AI_LLM_REQUEST_TYPE !== "shared" ||
    env.VERTEX_AI_LLM_SHARED_REQUEST_TYPE !== "priority" ||
    !Number.isFinite(limit) ||
    limit <= 0 ||
    limit > testingLimit
  )
    throw new Error("Check the private local Vertex settings.");
  const url =
    "https://aiplatform.googleapis.com/v1/projects/" +
    project +
    "/locations/global/publishers/google/models/gemini-3.8-flash:generateContent";
  return metered({
    directory, file: "vertex-3c1.sqlite", limit, rates,
    maxTokens: b => b.generationConfig?.maxOutputTokens,
    send: (body, signal) => fetch(url, {
      method: "POST", signal, redirect: "error", body,
      headers: {
        "content-type": "application/json",
        "x-goog-api-key": key,
        "X-Vertex-AI-LLM-Request-Type": "shared",
        "X-Vertex-AI-LLM-Shared-Request-Type": "priority",
      },
    }),
    receipt(data) {
      const u = data.usageMetadata;
      if (!Number.isSafeInteger(u?.totalTokenCount) || !Number.isSafeInteger(u?.promptTokenCount) ||
          u.promptTokenCount <= 0 || u.totalTokenCount < u.promptTokenCount) return;
      const input = u.promptTokenCount, output = u.totalTokenCount - input;
      return { micros: micros(input, output, u.trafficType), input, output,
        tier: u.trafficType, model: data.modelVersion };
    },
  });
}
