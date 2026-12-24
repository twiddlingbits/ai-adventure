// An optional second audience for the local GM. Never feed these notes back to it.
export const playtestInstructions = `

## Private playtest notes

Play normally first. In this preview only, add one final top-level field to the JSON response:
"playtest": {"issues": [], "entertainment": [], "challenge": []}
Each list may contain one short observation (at most 240 characters). Empty lists are good.
Use only evidence from this opening or move. Don't invent problems or repeat earlier advice.
- issues: Point out friction, errors, inconsistent facts or unclear wording. Say what happened and why it matters. A fair failure is not a defect.
- entertainment: Suggest a concrete way to make this moment more fun in the author's style.
- challenge: Optionally suggest a fair way to make the puzzle harder without hiding a necessary clue.
Do not implement suggestions. Keep the notes out of reply, scene and notebook edits.
Omit names of players, quotations of commands, transcripts and private data.`;

// A missed observation should never cost the author another call or a lost move.
export function readPlaytest(value) {
  const notes = {};
  for (const field of ["issues", "entertainment", "challenge"]) {
    const list = value?.[field];
    if (!Array.isArray(list) || list.length > 1 || list.some(item =>
      typeof item !== "string" || !item.trim() || item.length > 240 || !item.isWellFormed() ||
      /[\x00-\x1f\x7f]/.test(item))) return null;
    notes[field] = list.map(item => item.trim());
  }
  return notes;
}
