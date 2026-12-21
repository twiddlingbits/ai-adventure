# 3E.20 · Classic language and authoring results

[Reviewed plan](PLAN.md) · [Decision 036](../../decisions/036-classic-language.md) · Baseline `3131cc4` · Plan `3cc5898` · Implementation `822cfaa`

## What changed

All ten games and the starter use format 25. Start fresh games. The migration removes 211 interaction alias entries from games and three from the starter. Object and route aliases still serve selection and navigation. Eleven conditional main directions across six games gave way to stable goals. Optional objectives retain their own rules. On the return to the hut the register matters, and the player can still pursue the bonus. In Bees, one observation shared by the yard and the straw hive preserves the waiting silence across a new LOOK or resumed game.

The Tram uses one voice and public observations for questions, without `banter` or `possibility`. The slot comparison depends on what is in reach. Only inspection reveals the inscription. The Ferry uses the ordinary transfer check for a missing snack. It names visible items and keeps unseen ones private. Failure tracking still distinguishes an explicit, checked offer from a generally unavailable action.

## What we measured

Synthetic live turns used GPT-6.1 Terra on the local backend. The first comparison isolated interaction aliases on the previous format by omitting only the interaction lists in the model briefing and replacing their prompt instruction. A separate comparison omitted the readiness flag and its sentence on the same migrated scenes, twice per condition. Neither experiment left a production switch.

| Trial | Matched cases | Requests | Serialized characters | Median turn | Estimated USD |
| --- | ---: | ---: | ---: | ---: | ---: |
| Previous format with aliases | 12/12 | 24 | 554,185 | 2.69 s | 0.0786 |
| Same format without interaction aliases | 12/12 | 24 | 535,106 | 2.27 s | 0.0745 |
| Readiness included, first run | 5/6 | 12 | 238,389 | 2.13 s | 0.0228 |
| Readiness omitted, first run | 6/6 | 13 | 253,689 | 2.45 s | 0.0347 |
| Readiness included, repeat | 5/6 | 12 | 238,389 | 2.20 s | 0.0041 |
| Readiness omitted, repeat | 5/6 | 12 | 235,791 | 2.62 s | 0.0040 |

The samples are small. Cache reuse and the omitted call affect cost and latency. Removing aliases reduced serialized characters by about 3.4% in the matched sample. No speed advantage is established. We kept `preconditionsMet`. Both versions sometimes answered “Pay my fare” correctly in the waiting room without asking for the ruling. A skipped attempt can matter to step timing in another adventure. One subsequent run supplied the token as the recipient. The engine rejected that call.

The target schema now explains when to omit a target. The briefing shows the remote call without disclosing local rules. Those changes alone did not fix the mismatch. We compared two more verb names on five remote inputs, including a repeated payment request and a question. `pay` handled four but missed the slot wording. `insert-fare` handled all five. We chose that name and added both wording styles to the permanent checks. The guide labels the updated verb in its replay of the historical calls.

## Final live checks

| Group | Cases passed | Requests | Median turn | Estimated USD |
| --- | ---: | ---: | ---: | ---: |
| Wording | 12/12 | 24 | 2.42 s | 0.0614 |
| Readiness and ambiguity | 9/9 | 17 | 2.01 s | 0.0061 |
| Conversation and a named payment | 7/7 | 8 | 1.14 s | 0.0116 |

The final 28 turns used 49 requests, about $0.079. All 285 requests across the comparisons, diagnosis and verification cost an estimated $0.52 combined. The initial paired trials used 97 of the first comparison's 120 requests. Follow-up verification was separate and stayed within the shared local allowance. Actual billing may differ from the local estimates.

Terra distinguished the two oil sources and hives, interpreted a misspelling and a pronoun, handled a compound order, and distinguished a greeting from the requested news. Two eligible snacks produced a choice without spending either. A joke follow-up recalled the subject. The inventory reply was plain. No fallback occurred in the final sample. Review the prose alongside the automated checks. A passing score does not measure literary quality or establish reliability across all phrasings.

Early comparisons checked verb, target, outcome and resulting state. Independent review found that an incorrect argument could lead to the same refusal, and a timeout after a valid call could pass an intermediate scorer. The final runs check parameters and fallback too. One explicit strike equals the default, and naming the token in the payment order equals unambiguous inference. A regression simulates a timeout after the bell ruling.

To repeat the paid groups with the same account settings, use the approved local meter.

```powershell
node --env-file=backend/.env scripts/check-language.mjs wording
node --env-file=backend/.env scripts/check-language.mjs readiness
node --env-file=backend/.env scripts/check-language.mjs conversation
```

## Offline and independent checks

- Replayed 14 recorded cases with both provider adapters, 246 turns. States, recorded actions and outcomes matched the baseline. Six additional winning routes covered the remaining games, 41 turns with matching states and outcomes, using the renamed Tram verb. These comparisons cover every game and the starter. Intentional changes to goal wording, descriptions and refusals were reviewed separately.
- An independent reviewer compared 1,748 Ferry prefixes through depth four with the previous version. States, outcomes, meaningfulness and hint invitations matched. The reviewer also checked hidden subjects, identified guide and evaluation issues, and reran 129 focused checks after fixes.
- `npm run check` passed. `npm run docs:build` verified and built five pages. One Windows rename failure on a rebuild cleared on retry. `npm test` passed all 589 tests. No change to the execution lifecycle.
- Lead to revisit late clue edits, narration and further prompt simplification in the existing review backlog. Human playtesting and Classic acceptance remain separate. No production deployment.
