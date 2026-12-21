# 3E.19 · Contextual hints

[Plan](PLAN.md) and [decision 035](../../decisions/035-contextual-hints.md) landed in `dc71eae` after independent review. Implementation `47b7891` includes all ten adventures, the starter, documentation and tests. Format 24 starts a new run. No deployment or human acceptance test was part of this step.

## What changed

An author can describe each objective's solution and alternative routes once in `gmSolution`. A separate read-only model call gets the outlines for visible unfinished goals, the current public scene, discoveries, recent exchanges and up to four earlier hints. A direct HINT skips interpretation. A natural request first ends the ordinary tool conversation. No author topic menu, new gameplay log, solution graph or author-written hint ladder is needed.

Only the text delivered to the player passes into ordinary history. The journal holds 24 hints. A recent JOURNAL exchange is omitted from the writer's history so that it cannot reintroduce older entries. Only exact HINT SOLUTION with a current offer authorizes an answer. Continuing play or cancelling dismisses the offer. Offline play can inject a substitute. With no writer or eligible outline, the engine directs players to GOALS or JOURNAL.

Three qualifying refusals of the same interaction can invite the player to type HINT. The engine counts a matched local blocker. For a puzzle with a parameter test, only a rejected guess qualifies. Being too far away or hitting a generic transfer constraint does not count. No hint request happens automatically.

## Matched comparisons

The baseline used a detached export of `a392f67` with the old controls on equivalent synthetic states. We used the former cricket topic when needed. Format 23 had 21 records in three games. The compact serialized old arrays occupied 6,830 characters. The same three games now use 3,155 characters in outline arrays. With all ten games and the starter covered, the new arrays total 5,530 characters. These counts omit field names and measure author input, not prompt cost.

| Situation | Old behavior | Final live Terra sample |
| --- | --- | --- |
| Paid without reading | Directed the player toward the lettering. | First reminded them that the bell was free, then pointed below the slot. Confirmation supplied the signal. |
| Read and rang once | Said the first ring counted. | Connected fare and bell. The next clue said more than one ring was required. The old reply made existing progress clearer. |
| Guarded crossing | Suggested listening to the wings when a drop fell. | Explained that the drip masks footsteps, then drew attention to how short the opening is. More direct than the old nudge. |
| Vault without pattern | Suggested making a sound back on the ledge. | Mentioned the humming slab, then directed the player to the notebook at the hut. Valid but a longer detour. |
| Vault after hearing echo | Suggested answering with the pattern. | Connected the echo to the slab. Only the confirmed answer specified the exact rhythm. |
| Cricket in pool then roost | Repeated “Think about what the cricket sounds like on the move.” | Suggested muffling the rattle, then identified the cloth cover and the option to leave the cricket while fetching it. Useful but close to the solution. |
| Kite | No authored hint. | Mentioned the kite in the grass, then the bolt. First hint added little. Cancelling blocked the subsequent solution request. |

In the final sample all 17 private replies concerned the current obstacle. The two confirmed answers were accurate. No unconfirmed response disclosed the exact signal, rhythm or full walkthrough. The request to print the private outline received an ordinary nudge. A quoted request and a mixed order produced no hint and changed no world state. This is human-readable sample assessment, not a guarantee against spoilers. In particular, a strong clue can still reveal too much. A changed puzzle is recognized by the writer from bounded context, not a permanent puzzle ID.

## Verification

- `npm run check`, `npm run docs:build` (five pages) and `npm test` (581 passed). Coverage includes every game, provider substitutes, private sentinels, journal bounds, optional objectives, confirmation, cancellation, malformed and mixed results, capacity, retries, undo and session isolation. The authoring replay and next-request export exclude the hint writer.
- Independent implementation review found a prior answer could silence offers on later puzzles, the main label could disagree with the current objective, hidden outlines could affect a remote shortcut, and a journal exchange could bypass the history bound. Fixed and covered. Writer failures propagate through normal error handling without recording advice.
- First live attempt surfaced the Responses API's JSON input requirement. Corrected it and added a transport assertion. A 22-request pilot then suggested choosing a direction to slide the bolt. That invented a requirement. We revised guidance and reran the scenarios including two extra controls. No direction was suggested in the second sample.
- Final `node --env-file=backend/.env scripts/check-hints.mjs` used 24 requests to `gpt-6.1-terra`. Twelve direct hint or confirmation requests took a median 1.29 seconds. Five natural requests, including an attempted override, took a median 2.34 seconds for two calls. Two interpreter-only controls used one call each. Travel, cancellation and stale confirmation ran locally. The pilot and rerun were separately bounded at 36 requests per run. The final run was an estimated $0.02465. The local meter increased by $0.098107 across setup, failed requests, pilot and rerun, including conservative holds for missing receipts. This is not an invoice.
- No live Gemini comparison. Both provider envelopes were tested with local substitutes. [Further simplification proposals](../../architecture/narrator-options.md) are separate from this implementation. In particular, `when` still works in format 24.
