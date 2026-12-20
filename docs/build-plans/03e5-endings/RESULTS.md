# Step 3E.5 · Results

## Ordered endings · `548b219`

All eight games and the starter use format 7. Victory, defeat and total scores live in one place. Boarding ends the game only when the board interaction succeeds. An action with no separate effect requires an unconditional ending for that action. The expedition awards 15 or 10 points at signing. Capture has a reserved loss rule and takes precedence. A state ending can now match when the player picks up the prize after arriving.

- Plan review clarified free discoveries and observed evidence. Implementation review caught a last-safe-save gap on defeat without item loss, a hint after victory, the order of evidence in fallback text and overlapping warnings. Fixed and covered by regression tests.
- Type checks, the five-page tzdocs build and 372 offline tests passed. All 82 recorded turns across the starter, Bees, A Whale in Blue and the tram matched the pre-change results, scenes, briefings, requests, tool results and nonterminal journal and hint replies exactly. The other adventures ran through the suite. New cases include a troll defeated in two locations, an interrupted order, a charged refusal, a discovery ending and recovery after a lost reply.
- No live model calls or deployment. No player data was migrated. Format 6 saves require a fresh run. Cave and Bees newcomer acceptance and the separate Gemini latency follow-up remain open.
