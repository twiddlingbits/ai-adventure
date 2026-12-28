# Classic inventory, action results and exact wording

Implementation `ff2e8a3` adds optional starting equipment, drop blockers, object and outcome tests for resolved steps, exact replies and timed inventory commands. Existing adventures keep their defaults. The lifecycle and saved state formats are unchanged.

The author can choose exact wording for all resolved actions in a story. This keeps the engine's built-in replies as well as authored lines. An offline adapter supplied commands for a private comparison. The adapter, game and reference records stay outside the toolkit.

## Checks

- The full suite with the sibling catalog passed 1,177 tests, including eight new Classic regressions. Type checking, the production build, guide checks and installed toolkit tests for both engines passed.
- Independent review found three problems. A guessed hidden object could count as a target, an incomplete drop could spend a step, and a blocker could make a private counter look like a count of player actions. All three have regression tests. The reviewer reran 32 focused tests and checked undo, restores, retries, isolation and interrupted commands.
- The local player reached victory using compound commands. The server also completed the 65-command route and handled a timed defeat, undo and recovery. Retrying the same inventory request left the revision unchanged. Reading inventory as a question was free.

## Reference comparison

All 214 reference cases replayed on the original system. The private comparison checked the player's location, carried and placed objects, 14 gameplay flags and endings after each move. All 196 cases with fully mapped inputs matched. Across the wider set, 212 of 214 state traces matched. The modern parser accepts a two-word direction that the original rejects, and the browser ignores a blank submission at a deadline.

A separate timing check substituted waits for 19 inputs in eight scenarios. All 214 gameplay traces matched under that convention. A separate wording check found 215 of 226 selected original lines after normalizing whitespace. The modern parser, built-in messages and save interface differ. All 34 native Classic cases passed.

For a port with strict timing, compare the step count independently from the words displayed. At a deadline, test the inventory command, the inventory panel, a question, an invalid input and an undo from the same starting point.

The comparison used no live model calls. Game Master feedback on issues, entertainment and optional challenges was off. Model performance and live interpretation remain unmeasured.
