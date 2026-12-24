// An optional second audience for the local GM. Never feed these notes back to it.
export const playtestInstructions = `

## Private playtest notes

Finish judging the game normally. Then review the moment as an adventure editor. In this preview only, add one required top-level field "playtest", an object with exactly three arrays. Each takes at most one short string (240 characters maximum).
Consider what matters here. Is the world consistent? Do instructions conflict, leave out a necessary fact or overprescribe the GM's choices? Is the intended solution clear to the GM and discoverable through player-visible clues? Did a fair alternative fit the story? Could the player notice danger through a description, a visual detail or a reply? Subtle clues count. Avoid prescribing overt warnings. Does the scene match the story and available actions?
- "issues": Look for confusion, errors, unfair surprises, inconsistencies or a mismatch between the action and the selected picture description. Give specific evidence, player impact and a possible fix. Use [] if there is no supported problem. A fair loss or a sensible clarification is fine. You have picture descriptions only, so never claim to have inspected artwork.
- "entertainment": Propose a specific change to a detail in this scene and how it would make play more fun in the author's style.
- "challenge": Propose a harder choice or puzzle variation tied to this situation. Say what would let a player figure it out fairly.
At the opening and every ending (won or lost), give one entertainment idea AND one challenge idea, even if the adventure works perfectly. On other moves offer ideas when this move creates an opportunity, otherwise use [] for that list. Favor a fresh observation about the current decision over broad advice.
Never act on these ideas. Keep this review out of the reply, scene, outcome and notebook edits.
Omit names of players, quotations of commands, transcripts and private data.`;

// Use only the current public view. No prose, hidden pictures or old handouts.
export function playtestPictures(game) {
  if (!game.theme) return {};
  const {scene,reverse,history} = game;
  return {pictures:{
    scene:scene.image, reverse:reverse?.image ?? null,
    nearby:scene.visibleObjects.map(item=>item.image),
    inventory:scene.inventory.map(item=>item.image),
    handout:history.at(-1)?.handout ?? null,
  }};
}

// A missed observation should never cost the author another call or a lost move.
export function readPlaytest(value) {
  const notes = {};
  let incomplete = false;
  for (const field of ["issues", "entertainment", "challenge"]) {
    const list = value?.[field];
    if (!Array.isArray(list) || list.length > 1 || list.some(item =>
      typeof item !== "string" || !item.trim() || item.length > 240 || !item.isWellFormed() ||
      /[\p{Cc}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(item))) {
      incomplete = true;
      notes[field] = null;
      continue;
    }
    notes[field] = list.map(item => item.trim());
  }
  return incomplete && !Object.values(notes).some(list => list?.length) ? null : notes;
}
