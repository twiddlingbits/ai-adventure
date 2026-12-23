import { parseSync } from "vite";
import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";

// Walk the file-format declarations and the additional field allowlists
// in the loader. The executable examples separately check semantics.
function walk(node, visit) {
  if (!node || typeof node !== "object") return;
  visit(node);
  for (const child of Object.values(node)) walk(child, visit);
}

test("the Classic JSON reference names the format's fields and literal options", () => {
  const base = "engine/classic/format/";
  const guide = readFileSync("authoring/classic/FORMAT.md", "utf8");
  const names = new Set();
  const files = readdirSync(base).filter(file => file.endsWith(".ts"));
  for (const name of [...files, "../../shared/listing.ts"]) {
    const {program, errors} = parseSync(name, readFileSync(base + name, "utf8"));
    assert.deepEqual(errors, []);
    walk(program, node => {
      if (["TSInterfaceDeclaration", "TSTypeAliasDeclaration"].includes(node.type) &&
          !["PlayInteraction", "StepChecks", "ConditionScope"].includes(node.id.name)) {
        walk(node, part => {
          if (part.type === "TSPropertySignature" && part.typeAnnotation?.typeAnnotation.type !== "TSNeverKeyword")
            names.add(part.key.name ?? part.key.value);
          if (part.type === "TSLiteralType" && typeof part.literal.value === "string")
            names.add(part.literal.value);
        });
      }
      if (node.type === "VariableDeclarator" && ["standard", "controls", "predicates", "comparisons",
          "stepFlags", "timingPhases", "difficulties", "common"].includes(node.id.name)) {
        walk(node.init, part => {
          if (part.type === "Property") names.add(part.key.name);
          if (part.type === "Literal" && typeof part.value === "string")
            for (const field of part.value.split(" ")) names.add(field);
        });
      }
      if (node.type === "CallExpression" && node.callee.name === "fields") {
        walk(node.arguments[2], part => {
          if (part.type === "Literal" && typeof part.value === "string")
            for (const field of part.value.split(" ").filter(Boolean)) names.add(field);
        });
      }
    });
  }
  assert.ok(names.has("onStepResolved") && names.has("moveObjects"));
  const tokens = new Set([...guide.matchAll(/```json[\s\S]*?```|`[^`\n]+`/g)].join(" ").match(/[a-zA-Z_][\w.]*|[<>=!]+/g));
  assert.deepEqual([...names].filter(name => !tokens.has(name)), []);
});
