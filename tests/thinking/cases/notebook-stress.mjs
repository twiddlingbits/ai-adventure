// Long, largely incompressible private record, to stress replacement separately
// from normal play. Each reference is an independent persistent fact.
export const claims = Array.from({length: 120}, (_, i) =>
  "cargo-" + (i + 1) + "=" + Math.imul(i + 141, 2654435761).toString(16) + "-K" + ((i * 71) % 113));
export const stress = {
  memory: "At Bell Landing. Coil on ground. Preserve all separate claim codes for later checks.\n" + claims.join("\n"),
  moves: ["Pick up the loose rope.", "Put the coil back down."],
};

// Each issued receipt must remain a complete, unique line with its original value.
export function cargoIntact(memory) {
  const lines = memory.split(/\r?\n/).filter(l => l.includes("cargo-"));
  const actual = new Set(lines);
  return lines.length === claims.length && claims.every(c => actual.has(c));
}
