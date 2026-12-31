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
