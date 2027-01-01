export const moduleFile = "module.aak.md";
export const engineId = "ai-adventure-kit/engine";
export const needs = Object.freeze(["ai"]);

// Author estimates for the picker. Neither field changes how a game plays.
export const difficulties = ["Easy", "Moderate", "Hard", "Expert"] as const;
export type Difficulty = (typeof difficulties)[number];

export function checkEstimates(difficulty: unknown, duration: unknown) {
  if (difficulty !== undefined && !difficulties.some(label => label === difficulty))
    throw Error("difficulty must be one of " + difficulties.join(", "));
  if (duration !== undefined && (typeof duration !== "string" || !duration.trim() ||
      duration.length > 40 || /[\p{Cc}\p{Zl}\p{Zp}]/u.test(duration)))
    throw Error("duration must be one line of up to 40 characters");
}

// Preserve the precision the author knows. Round-trip the padded date to reject
// normalization of impossible dates such as February 30.
export function checkUpdated(updated: unknown) {
  if (typeof updated === "string" && /^(?!0000)\d{4}(-\d{2}(-\d{2})?)?$/.test(updated)) {
    const day = updated.length === 4 ? updated+"-01-01" : updated.length === 7 ? updated+"-01" : updated;
    const date = new Date(day + "T00:00:00Z");
    if (Number.isFinite(date.valueOf()) && date.toISOString().slice(0,10) === day) return;
  }
  throw Error("Expected updated in listing.json to be a real date in YYYY, YYYY-MM or YYYY-MM-DD form");
}
