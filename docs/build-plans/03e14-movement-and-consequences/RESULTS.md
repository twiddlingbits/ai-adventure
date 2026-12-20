# 3E.14 · Movement and consequences

Implemented locally in `bea40ea`. See the [plan](PLAN.md), [decision 029](../../decisions/029-movement-and-consequences.md) and [cave trial](../03e15-cave-trial/RESULTS.md). Format 17 updates all eight adventures and the starter. Start a fresh game.

## Results

- The Last Proof counts a spoiled sheet for a failed print. An inspection spends nothing. A retry returns the same count and undo restores the earlier scene.
- The crane yard exercises a compound relocation, a consumed pass, two stages of arrival, a power loss and interrupted orders. A loop still describes the scene without replaying entry rules. Arriving by portal or moving a threat onto a player never invents a return path.
- Independent plan review caught risks involving missing inputs, competing change rules, retreat paths and the museum warning. Implementation review reproduced and verified fixes for the press reading, circular travel, a missing answer charging a failure event and noise cancelling cover on a free action.
- Both TypeScript checks and 479 tests passed. tzDocs generated five pages after one Windows rename retry. All 50 prior offline cases matched excluding time. Ten cases replayed through each provider adapter for 198 total turns. No live calls or deployments.

## Alternative conditions

Reviewed the 204 condition fields in the previous games and starter. Compared branches in the same list after removing their guard, then checked the meaning of compound conditions and order-sensitive rules. Only one pair had the same consequence.

| Adventure | Fields | Decision |
| --- | ---: | --- |
| Telling the Bees | 56 | Use one `anyOf` for the shared instruction in either hive. Preserve the earlier three-knocks condition and final straw-hive requirement. Both hives must be empty to say neither contains the swarm. |
| The Hollow That Answers | 69 | An unwrapped cricket is noisy only while carried. Separate clues and scoring branches have different results. |
| The Last Tram | 28 | One ring and a known inscription warrant a different response from one ring without that discovery. |
| The Toll Bridge | 19 | Keep separate refusals for missing strength and missing items. |
| The Last Proof | 10 | Both failures spoil a sheet, but the player needs the specific reason. |
| The Night Ferry | 8 | Existing item alternatives accept either fare in the same transfer. |
| Cat Cinema | 6 | Distinct clue and keypad conditions. |
| The Customs Shed | 2 | Both returning and carrying the ruby matter. |
| The Kite Line starter | 6 | Both the garden and the kite are required. |

The reference report tracks each arm. A mixed answer and state test counts a wrong guess only when the answer mattered. Validation checks every arm and never treats one optional branch as proof of exclusive writes.
