# 3E.16 · Game execution lifecycle results

[Plan](PLAN.md) · [Execution rules](../../architecture/execution-lifecycle.md) · [Decision 031](../../decisions/031-execution-lifecycle.md)

Implementation `9f9db13` follows the independently reviewed plan and specification at `5108b48`. Format 19 requires a new game. All nine adventures and the starter use the new rules.

## What changed

A step resolves the action, applies automatic changes in its starting location, then moves the player once. Entry runs from parent to child. Property reactions see the net change through entry. The next action receives the settled facts. A jump with one tick left gets the player off the ledge. A blocked grab in midair still leads to a landing and the dragon can catch the player before the next prompt.

Location rules select the exact occupied position. A placed object can change elsewhere. Tests confirm a tree grows twice during a two-action order without sending a distant message. An `at` condition checks the player's location. Use `reachable` for a device that must be within reach. We removed `onlyInLocations` and renamed `onChange` to `onPropertyChange`.

## Verification

| Check | Result |
| --- | --- |
| `npm run check` and `npm test` | Both TypeScript configurations passed. All 505 offline tests passed, including built-in playthroughs and recovery. |
| Independent review | Two reviews before implementation. The implementation review exercised 72 targeted tests and 18 movement cases. Added coverage for movement conflicts, blocked attempts, private counters, grouped effects and event order. |
| Comparison with `1cd8469` | All 50 cases passed. Excluding timings, 10 differed. Four supply cases covered final gauge order or relighting, three discovery replies reflected gauge timing and three orders changed fuel or event order. Threshold setups gained one unit where needed to reach the same warning. |
| Cave routes | Scores stayed at 10, 10 and 15. Remaining fuel changed from 10, 8 and 4 to 9, 7 and 3. Ignition spends a unit immediately. Switching off spends none. |
| Provider fixtures | 20 runs covering 198 turns through the OpenAI and Gemini adapters with local substitutes. No live inference or latency comparison. |
| Author guide | tzDocs validated and built five pages. All 90 JSON excerpts parsed. |

## Lessons and limits

Explicit travel wins over automatic travel even for a traversed loop. An ineffective relocation to the current position leaves room for a fall. Two explicit destinations in one group fail validation. An interruption stops later actions while the current step and any next-turn consequence still settle.

Step start and turn end remain internal boundaries as planned. A location's turn start runs at setup and before the next prompt after an action-bearing command. A remote per-command change, such as a cabin leaking once per order, remains a design question. A fixed object already supports remote per-action changes. No deployment or hosted acceptance test was part of this step.
