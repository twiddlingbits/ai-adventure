# Step 3E.5 · Define endings together

[Requirements](../../../GAME_REQUIREMENTS.md#3e5-define-endings-together) · [Decision 019](../../decisions/019-endings.md)

A creator can read one list to see how an adventure ends. The player can win anywhere, by a deliberate final action or through a combination of both.

## Contract

- Format 7 only. An optional ordered `endings` list supports unfinished drafts. Each entry needs `outcome` (win or lose), nonblank `text` and a nonempty `if` or `after` or both. Only wins may specify `points`, a positive integer total. Keep condition shorthand and list semantics. Validate `at` and `notAt` against locations everywhere. Reject obsolete fields, bad references and incomplete endings with precise paths. Include reference-report links.
- The Kite Line uses `{"outcome":"win","if":[{"at":"garden"},{"carrying":"kite"}],"text":"The kite is home."}`. A troll can use `{"troll.dead":true}` without any location restriction.
- The Last Tram uses `{"outcome":"win","after":"board","text":"The tram carries you home."}`. Match the ID of a successfully resolved authored interaction once. An effect may be absent only with an unconditional matching after-rule. Validate target, requirements and costs as usual. Do not add a model verb, permanent flag or general event log. Test conditional endings after ordinary effects.
- For the cave, order signing with the cricket before signing alone. Preserve scores, journal, objective and quest focus. Require exactly one unconditional loss after the reserved event `encounter:caught` when an encounter exists, unavailable otherwise. Capture is terminal independently of ordinary rules. Move defeat out of landing and remove quest ending arithmetic, location finish and interaction finish.
- On a successful game step or costly attempted step evaluate the resulting state after all changes. Never match an unsuccessful interaction by ID. Skip setup, pure queries, clarification, cost-free refusals, controls and terminal states. Stop on the first applicable rule. Retain action observations, warnings and closing facts through model briefing, deterministic fallback, save, receipt and replay. Keep losses authoritative. No changes to the public API or tools.

## Independent review before coding

A discovery can count even though the ruling says `observed`. Evaluate state rules immediately on newly learned evidence from examination. A completed authored discover, even when free, qualifies for `after`. A redundant set does not. Test both. Ensure a take or drop fallback retains closing text, and prove capture still defeats a player when an ordinary victory would also match.

## Implementation and checks

1. Independently review this plan before code. Capture the existing recorded turns. Use a new format so existing save checks reject mismatches. Do not modify preview data.
2. Implement validation, resolution and author tooling. Update all eight games, starter, active fixtures and case checks together. Preserve historical evidence. Update all author pages and principles, including score ordering and a single successful boarding example. Rebuild with tzdocs.
3. Exercise negative paths, first-match ordering, movement and nonmovement wins, after-only and combined rules, capture, losing an essential item versus a recoverable alternative, final costs, a compound stop, retry, undo, restore, private rules, reference paths and malformed drafts. Compare scenarios and explain intentional differences. Run all offline games, npm run check, npm test and npm run docs:build. No deployment or paid model experiment needed.
4. Get independent implementation review before integration. Resolve findings, record evidence and commit in RESULTS.md, update the index and leave human acceptance before Adaptive separate.
