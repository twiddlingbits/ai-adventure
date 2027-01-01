import { TurnError } from "../../game-master/failure.ts";

export const openAIModels = ["gpt-5.4-mini", "gpt-6-luna", "gpt-6.1-terra"] as const;
export type Model = typeof openAIModels[number];
export const defaultModel: Model = "gpt-6.1-terra";
export function openAIModel(value: string): Model {
  const found = openAIModels.find(m => m === value);
  if (!found) throw new Error("Unsupported Game Master model");
  return found;
}

export function openAITransport(key: string, baseUrl = "https://api.openai.com/v1") {
  if (!key?.trim()) throw new Error("Missing backend OpenAI credential");
  return (body: string, signal: AbortSignal) =>
    fetch(baseUrl.replace(/\/$/, "") + "/responses", {
      method: "POST", signal, redirect: "error", body,
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
    });
}

type Declaration = { name: string; description: string; parameters: object };

// The engine's vocabulary has optional fields. Leave them optional and keep
// the same checked operation boundary as Gemini. No provider-side session.
export function responsesBody(model: Model, instructions: string, input: unknown[],
  tools: Declaration[] = [], json = false) {
  return JSON.stringify({
    model: openAIModel(model), instructions, input, store: false,
    service_tier: "default", reasoning: { effort: "none" },
    max_output_tokens: json ? 768 : 1024, parallel_tool_calls: false,
    ...(json && { text: { format: { type: "json_object" } } }),
    ...(tools.length && { tools: tools.map(tool => ({
      type: "function", strict: false, ...tool,
      parameters: JSON.parse(JSON.stringify(tool.parameters,
        (key, value) => key === "type" && typeof value === "string" ? value.toLowerCase() : value)),
    })) }),
  });
}

function invalid(): never { throw new TurnError("invalid_reply"); }
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

export function readResponses(data: unknown) {
  if (!object(data)) invalid();
  if (data.status === "incomplete" && object(data.incomplete_details)) {
    if (data.incomplete_details.reason === "max_output_tokens") throw new TurnError("reply_truncated");
    if (data.incomplete_details.reason === "content_filter") throw new TurnError("provider_refusal");
  }
  if (data.status !== "completed" || !Array.isArray(data.output)) invalid();
  const parts: {text?: string; functionCall?: {id: string; name: string; args: Record<string, unknown>}}[] = [];
  for (const item of data.output) {
    if (!object(item)) invalid();
    if (item.type === "reasoning") continue;
    if (item.status !== undefined && item.status !== "completed") invalid();
    if (item.type === "function_call") {
      const { call_id, name } = item;
      if (typeof call_id !== "string" || !call_id || typeof name !== "string" ||
          typeof item.arguments !== "string") invalid();
      let args;
      try { args = JSON.parse(item.arguments); } catch { invalid(); }
      if (!object(args)) invalid();
      parts.push({ functionCall: { id: call_id, name, args } });
    } else {
      if (item.type !== "message" || item.role !== "assistant" || !Array.isArray(item.content)) invalid();
      for (const content of item.content) {
        if (content?.type === "refusal") throw new TurnError("provider_refusal");
        if (content?.type !== "output_text" || typeof content.text !== "string") invalid();
        parts.push({ text: content.text });
      }
    }
  }
  if (!parts.length) invalid();
  return { role: "model", parts };
}
