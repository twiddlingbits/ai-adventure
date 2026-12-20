# 3E.12 · Objectives

Implemented locally in `b6c57fe` after [plan review](PLAN.md). [Decision 027](../../decisions/027-objectives.md) describes the cutover. No hosted or paid runs.

## What changed

All eight games and the authoring starter use format 15. One primary direction stays visible alongside up to eight optional goals. GOALS, JOURNAL, the scene and the model use the same public progress. The old focus commands and quest record are gone. Revealing an objective never changes a pickup, awards points or ends the game. Start a fresh run with the new format.

In the cave, the premise still advertises the bonus. Visiting the pool adds the cricket objective. Leaving the pool keeps it in the journal. Returning to the hut with the cricket completes it, dropping the cricket reopens it, and signing still determines the score.

## Evidence

- TypeScript checks and all 449 tests passed. tzDocs built five pages. Guide tests now compare the nested starter objective by value and check the cave excerpt against the game.
- The 14 supply, 22 discovery and 14 ordered-action offline comparisons matched the pre-change results excluding time. The echo, notebook and two-treasure routes still won for 10, 10 and 15 points with 8, 7 and 4 units of oil respectively.
- Ten recorded cases ran through each of the two provider adapters, 198 turns altogether. These check deterministic behavior, not live model judgment.
- Tested discovery in an intermediate step, costly refusal, unearned information, reversibility, save isolation, undo, retries and restoration. Independent review verified both scores, named recovery and an interrupted order. The review found an obsolete version reference and duplicate wording when the narrator included the exact notice. Both are fixed.
- The plan review led to explicit nonempty conditions and a 200-character optional text bound. A busy yard scene with eight such goals, a 500-character primary and 500-character ordinary input fit the opening budget. Continue checking individual drafts for size.
- Experience checked a desktop fixture. A separate built-client check in a 390 CSS pixel frame confirmed two goals and both statuses with no horizontal overflow. These checks used synthetic data.

## Follow-up

A separate in-memory tram experiment modeled a red chair as an ordinary location. Sitting, dropping a token and standing worked, but the room’s exits disappeared when seated and the dropped token could no longer be seen after standing. Compare a one-level sublocation with a player property next. No change to seats or travel in this step.
