import { TurnError } from "../../backend/failure.ts";

export const editor = {
  type: "function", name: "edit_notebook", strict: true,
  description: "Stage a small change to the private notebook. Return the whole updated text or a reason. Nothing commits until the final reply.",
  parameters: {
    type: "object", additionalProperties: false, required: ["find", "replace"],
    properties: {
      find: {type: "string", description: "One short exact unique passage, or empty to append a new line."},
      replace: {type: "string", description: "Updated text. Keep unaffected facts. Do not copy unrelated lines."},
    },
  },
};

// The only resource is the supplied string. No paths or pattern language.
export function applyEdit(before, call) {
  const args = call.args;
  if (call.name !== editor.name || !args || Object.keys(args).length !== 2 ||
      typeof args.find !== "string" || typeof args.replace !== "string")
    throw new TurnError("invalid_reply");
  const {find, replace} = args;
  const fail = error => ({error, notebook: before});
  if (find.length > 1000 || replace.length > 1000) return fail("Edit too long. Use at most 1000 characters per field.");
  const at = before.indexOf(find);
  if (find && (at < 0 || at !== before.lastIndexOf(find))) return fail("Use exactly one matching passage.");
  const notebook = find ? before.slice(0, at) + replace + before.slice(at + find.length)
    : [before, replace].filter(Boolean).join("\n");
  if (!notebook.trim() || notebook.length > 4000) return fail("Keep between 1 and 4000 characters.");
  return {notebook: notebook.trim()};
}
