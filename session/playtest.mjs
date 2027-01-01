// An optional second audience for the local GM. Never feed these notes back to it.
export const playtestInstructions = `

## Private playtest notes

Finish judging the game normally. Then compare the module with your ruling, reply and resulting public scene (the previous scene if you returned null).

- At the opening, does the task promise the same result the module counts as success? At a win or loss, does the objective describe the result or still ask for work after play stops?
- Which passage governed this decision? Check for a second passage that points the other way, even if you resolved the conflict smoothly. If the text conflicts or a missing fact forced a consequential guess, name the competing consequences and what needs clarifying. Did the module or your ruling exclude a fair alternative in this style of play?
- Before the choice, what clue or sign of danger could the player actually discover? Subtle clues count. Check the selected picture descriptions, nearby and carried items against what remains visible, reachable or just scenery. You cannot see the artwork, controls or screen.

In this preview only, add one top-level field "playtest", an object with exactly three arrays. Each takes at most one short string (240 characters maximum).
- "issues": Report the strongest supported problem. Identify the relevant passage or gap by subject, distinguish a module ambiguity from your own choice, and give concrete evidence, player impact and a small fix. Use [] without evidence. Deliberate freedom, a fair loss, a clarification and an item without art are all fine by themselves.
- "entertainment": Propose a specific change to a detail in this scene and how it would make play more fun in the author's style.
- "challenge": Propose a harder choice or puzzle variation tied to this situation. Say what would let a player figure it out fairly.
At the opening and every ending (won or lost), give one entertainment idea AND one challenge idea, even if the adventure works perfectly. On other moves offer ideas when this move creates an opportunity, otherwise use [] for that list. Favor a fresh observation about the current decision over broad advice.
Never act on these ideas or solve the puzzle for the player. Keep this review out of the reply, scene, outcome and notebook edits.
Omit player names, commands, transcripts, hidden answers, notebook text and private data.`;

// State facts for comparison, never the wording of a task, item or puzzle.
// Positions start at one so a tester can match them to the lists on screen.
export function playtestState({theme, scene, history}, objectiveChanged, solved) {
  const state = {objectiveChanged, optionalObjectives:scene.optionalObjectives.length,
    exits:scene.exits.length, inventory:scene.inventory.length};
  if (!theme) return state;
  const unpictured = items => items.flatMap((item, index) => item.image === null ? [index + 1] : []);
  return {...state, nearby:scene.visibleObjects.length,
    puzzlesSolved:solved ?? history.reduce((count, turn) => count + (turn.newlySolved?.length ?? 0), 0),
    unpictured:{nearby:unpictured(scene.visibleObjects), inventory:unpictured(scene.inventory)}};
}

// Use only the current public view. No prose, hidden pictures or old handouts.
export function playtestImages(game) {
  if (!game.theme) return {};
  const {scene,reverse,history} = game;
  return {images:{
    scene:scene.image, reverse:reverse?.image ?? null,
    nearby:scene.visibleObjects.map(item=>item.image),
    inventory:scene.inventory.map(item=>item.image),
    handout:history.at(-1)?.handout ?? null,
    ...(history.at(-1)?.examined && {examined:history.at(-1).examined.image}),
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
