import { offeredInteraction, standardVerbs, validInput, type Briefing } from "../../../engine/classic/index.ts";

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
  recovery: "retry" | "correct" | "fallback" | "rejected" | "narrate";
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

// Check all references before suggesting any repair, including later choices
// and fields omitted from the compact or scene-specific declaration.
function unlistedReference(args: Record<string, unknown>, scene: Briefing, field: string): Detail | undefined {
  const object = (value: unknown) => scene.objects.some(o => o.id === value);
  const unknown = (key: string): Detail => ({
    field: field + "." + key, reason: "not_offered", expected: "offered_value", received: "string",
  });
  if (typeof args.verb === "string" && !standardVerbs.some(v => v === args.verb) &&
      !scene.actions.some(a => a.verb === args.verb)) return unknown("verb");
  // Check even a rejected internal spelling before offering a correction.
  for (const key of ["targetId", "target"]) {
    const value = args[key];
    if (typeof value === "string" && !object(value) && !scene.routes.some(r => r.id === value))
      return unknown(key === "targetId" ? key : "other");
  }
  if (typeof args.item === "string" && !object(args.item)) return unknown("item");
  // Check every public object role before reporting any correctable field.
  // The action or target can itself be wrong, including in a later option.
  if (args.parameters && typeof args.parameters === "object" && !Array.isArray(args.parameters)) {
    for (const [name, value] of Object.entries(args.parameters)) {
      if (typeof value !== "string" || object(value)) continue;
      const role = scene.actions.find(a => Object.hasOwn(a.parameters ?? {}, name))?.parameters?.[name];
      // A misplaced item can still be a guessed ID when no transfer is offered.
      if (role?.type === "object" || (!role && name === "item")) return unknown("parameters");
    }
  }
  if (typeof args.destination === "string" && !["here", "unknown"].includes(args.destination) &&
      !object(args.destination)) return unknown("destination");
}

// Reuse the actual public declaration. Walk only known, bounded paths.
function mismatch(value: unknown, schema: Schema, scene: Briefing, field = "args"): Detail | undefined {
  const expected = schema.type.toLowerCase();
  const received = kind(value);
  const issue = { field, received, expected };
  if (expected === "integer" ? !Number.isSafeInteger(value) || Number(value) < 0 : received !== expected)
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
  // The shared schema lists the union of optional parameters. The public
  // action entry narrows that list even when a field is absent scene-wide.
  const action = offeredInteraction(scene, args.verb, args.targetId);
  if (action || standardVerbs.some(v => v === args.verb)) {
    if (args.verb !== "drop") {
      for (const key of ["dropMethod", "destination"]) {
        if (Object.hasOwn(args, key))
          return { reason: "unexpected_argument", field: field + "." + key,
            expected: "absent", received: kind(args[key]) };
      }
    }
    if (Object.hasOwn(args, "item")) {
      const expected = action?.parameters ? "parameters" : "absent";
      return { reason: "unexpected_argument", field: field + ".item", expected, received: kind(args.item) };
    }
    if (Object.hasOwn(args, "parameters")) {
      const values = args.parameters;
      const path = field + ".parameters";
      if (!action?.parameters)
        return { reason: "unexpected_argument", field: path, expected: "absent", received: kind(values) };
      if (!values || typeof values !== "object" || Array.isArray(values))
        return { reason: "wrong_type", field: path, expected: "object", received: kind(values) };
      for (const [name, input] of Object.entries(values)) {
        if (!Object.hasOwn(action.parameters, name))
          return { reason: "unknown_field", field: path + ".other", expected: "declared", received: kind(input) };
        const rule = action.parameters[name];
        if (!validInput(rule, input))
          return { reason: "invalid_parameter", field: path, expected: rule.type, received: kind(input) };
      }
    }
  }
  for (const key of Object.keys(args)) {
    if (!Object.hasOwn(schema.properties, key))
      return { reason: "unknown_field", field: field + ".other", expected: "declared", received: kind(args[key]) };
    // Parameters are action-local data. A nested "verb" or "targetId" is
    // never a routing field. Only the selected entry's public rules apply.
    if (key === "parameters") continue;
    const failure = mismatch(args[key], schema.properties[key]!, scene, field + "." + key);
    if (failure) return failure;
  }
  if (args.targetId && (["look", "wait"].includes(String(args.verb)) ||
      scene.actions.some(a => a.verb === args.verb && a.targetless)))
    return { reason: "unexpected_target", field: field + ".targetId", expected: "absent", received: "string" };
  if (args.verb && args.verb !== "move" && args.targetId && !scene.objects.some((o) => o.id === args.targetId))
    return { reason: "wrong_target_kind", field: field + ".targetId", expected: "object",
      received: scene.routes.some((r) => r.id === args.targetId) ? "route" : "unavailable" };
  if (args.verb === "move" && args.targetId && !scene.routes.some((r) => r.id === args.targetId))
    return { reason: "wrong_target_kind", field: field + ".targetId", expected: "route",
      received: scene.objects.some((o) => o.id === args.targetId) ? "visible_object" : "unavailable" };
}

// Explain only errors identifiable from the public contract. No supplied
// values, unknown keys, private IDs or engine exception text are interpolated.
export function correctionFor({ reason, field, expected, received }: Detail,
  parameters?: Briefing["actions"][number]["parameters"]): string | undefined {
  if (!field || field === "args") return;
  switch (reason) {
    case "unexpected_argument":
      if (expected === "parameters" && parameters)
        return `Omit ${field}. This action takes ${Object.keys(parameters).map(k => "parameters." + k).join(", ")}.`;
      return `Omit ${field}.`;
    case "unexpected_target": return `Omit ${field} for this verb.`;
    case "missing": return `Supply the required field ${field}.`;
    case "wrong_type": return `Use type ${expected} for ${field}.`;
    case "invalid_parameter":
      if (expected === "object") return `Use a current object ID string in ${field} for this verb and target. Never guess.`;
      return `Check the ${expected} value in ${field} against the parameter rules for this verb and target. Never guess.`;
    case "unknown_field": return "Remove undeclared fields. Use only the supplied tool parameters.";
    case "wrong_target_kind":
      if (received !== "unavailable") return `Use a listed ${expected} ID for ${field} if the player's target matches.`;
  }
}

export function rejectedCall(
  call: { name: string; args: Record<string, unknown> },
  scene: Briefing,
  tools: { name: string; parameters: Schema }[],
): Detail {
  const schema = tools.find((entry) => entry.name === call.name);
  if (!schema) return { tool: "unknown", reason: "unavailable_tool" };
  const verb = call.args?.verb;
  let unlisted = call.args && unlistedReference(call.args, scene, "args");
  if (!unlisted && Array.isArray(call.args?.options)) {
    if (call.args.options.length > 3) return { tool: schema.name, reason: "invalid_combination" };
    for (const option of call.args.options) {
      if (option && (unlisted = unlistedReference(option, scene, "args.options[]"))) break;
    }
  }
  return {
    tool: schema.name,
    ...(verb !== undefined && { verb: standardVerbs.find((v) => v === verb) ??
      (scene.actions.some((a) => a.verb === verb) ? "authored" : "unknown") }),
    ...(unlisted ?? mismatch(call.args, schema.parameters, scene) ?? { reason: "invalid_combination" }),
  };
}
