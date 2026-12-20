# Step 3E.5 · Results

## Ordered endings · `548b219`

All eight games and the starter use format 7. Victory, defeat and total scores live in one place. Boarding ends the game only when the board interaction succeeds. An action with no separate effect requires an unconditional ending for that action. The expedition awards 15 or 10 points at signing. Capture has a reserved loss rule and takes precedence. A state ending can now match when the player picks up the prize after arriving.

- Plan review clarified free discoveries and observed evidence. Implementation review caught a last-safe-save gap on defeat without item loss, a hint after victory, the order of evidence in fallback text and overlapping warnings. Fixed and covered by regression tests.
- Type checks, the five-page tzdocs build and 372 offline tests passed. All 82 recorded turns across the starter, Bees, A Whale in Blue and the tram matched the pre-change results, scenes, briefings, requests, tool results and nonterminal journal and hint replies exactly. The other adventures ran through the suite. New cases include a troll defeated in two locations, an interrupted order, a charged refusal, a discovery ending and recovery after a lost reply.
- No live model calls or deployment. No player data was migrated. Format 6 saves require a fresh run. Cave and Bees newcomer acceptance and the separate Gemini latency follow-up remain open.

## [Object descriptions](DESCRIPTIONS.md) · `bcdd8d3`

This follow-up shares the format 7 cutover. All 25 original object introductions were preserved. On a later drop, the object can now match a line for that location or fall back to a neutral description. Dropping an item no longer assumes an indoor floor. The tram still describes its own floor explicitly. A pickup removes the hiding-place line until an undo reverses the pickup. The starter ends on reaching the garden with the kite, so the test disables that victory to exercise a later drop.

Independent review checked 452 placement cases for agreement between the scene and the briefing and 15 malformed drafts for useful errors. The migration instructions now explain how to protect the original hiding place. All 82 recorded turns still matched. Type checks and all 378 tests passed. The five-page tzdocs build passed after retrying a transient Windows directory rename failure. The served starter matched the file on disk. Conditional remote refusal text remains a design suggestion.
