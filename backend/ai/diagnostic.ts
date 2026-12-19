import { standardVerbs, type Briefing } from "../../engine/index.ts";

// These labels describe a failed call. They never authorize it. No payload
// fragments (even IDs or unknown field names) may enter the operational log.
type Detail = {
  reason: string;
  tool?: string;
  verb?: string;
  field?: string;
  expected?: string;
  received?: string;
};
export type Diagnose = (event: Detail & {
  stage: "transport" | "envelope" | "arguments" | "ruling" | "prose";
  modelRequest: number;
  toolPosition?: number;
  acceptedActions: number;
  recovery: "retry" | "fallback" | "rejected" | "narrate";
}) => void;

type Schema = {
  type: string;
  enum?: string[];
  properties?: Record<string, Schema | undefined>;
  required?: string[];
  items?: Schema;
};

function kind(value: unknown): string {
  return value === null ? "null" : Array.isArray(value) ? "array" : typeof value;
}

// Reuse the actual public declaration. Walk only known, bounded paths.
function mismatch(value: unknown, schema: Schema, scene: Briefing, field = "args"): Detail | undefined {
  const expected = schema.type.toLowerCase();
  const received = kind(value);
  const issue = { field, received, expected };
  if (expected === "integer" ? !Number.isSafeInteger(value) || Number(value) < 1 : received !== expected)
    return { ...issue, reason: "wrong_type" };
  if (schema.enum && !schema.enum.includes(String(value)))
    return { ...issue, reason: "not_offered", expected: "offered_value" };
  if (schema.items && Array.isArray(value)) {
    for (const item of value.slice(0, 32)) {
      const failure = mismatch(item, schema.items, scene, field + "[]");
      if (failure) return failure;
    }
  }
  if (!schema.properties) return;
  const args = value as Record<string, unknown>;
  for (const key of schema.required ?? [])
    if (!Object.hasOwn(args, key)) return { reason: "missing", field: field + "." + key, expected: "required", received: "absent" };
  for (const key of Object.keys(args)) {
    if (!Object.hasOwn(schema.properties, key))
      return { reason: "unknown_field", field: field + ".other", expected: "declared", received: kind(args[key]) };
    const failure = mismatch(args[key], schema.properties[key]!, scene, field + "." + key);
    if (failure) return failure;
  }
  if (args.target && ["look", "stand", "wait"].includes(String(args.verb)))
    return { reason: "unexpected_target", field: field + ".target", expected: "absent", received: "string" };
  if (args.verb && args.verb !== "move" && args.target && !scene.objects.some((o) => o.id === args.target))
    return { reason: "wrong_target_kind", field: field + ".target", expected: "object",
      received: scene.routes.some((r) => r.id === args.target) ? "route" : "unavailable" };
  if (args.verb === "move" && args.target && !scene.routes.some((r) => r.id === args.target))
    return { reason: "wrong_target_kind", field: field + ".target", expected: "route",
      received: scene.objects.some((o) => o.id === args.target) ? "visible_object" : "unavailable" };
}

export function rejectedCall(
  call: { name: string; args: Record<string, unknown> },
  scene: Briefing,
  tools: { name: string; parameters: Schema }[],
): Detail {
  const schema = tools.find((entry) => entry.name === call.name);
  if (!schema) return { tool: "unknown", reason: "unavailable_tool" };
  const verb = call.args?.verb;
  return {
    tool: schema.name,
    ...(verb !== undefined && { verb: standardVerbs.find((v) => v === verb) ??
      (scene.actions.some((a) => a.id === verb) ? "authored" : "unknown") }),
    ...(mismatch(call.args, schema.parameters, scene) ?? { reason: "invalid_combination" }),
  };
}
