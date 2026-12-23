# 3E.24 · Classic patrol and theft results

Both text-only Cave editions reached their goals offline. The original returned five treasures. The expanded game earned **350/350**. Each uses the same Classic engine as the other built-in adventures. The test replays supply structured moves and local substitutes for the Game Master. They do not measure live model interpretation.

[Plan](PLAN.md) · [Approved lifecycle](../../architecture/execution-lifecycle.md) · [Decision 049](../../decisions/049-classic-roaming.md) · [Author examples](../../../authoring/classic/FORMAT.md#automatic-transfers)

## What was gained

| Without these rules | With these rules |
| --- | --- |
| A fixed dwarf or descriptions selected by a clock | Three staggered dwarves in the original. Five dwarf slots and a pirate in the expansion, with distinct permitted passages. |
| Entry messages when the player changes rooms | A warning when the dwarf arrives, then rolls only for survivors already there. A blocked escape can still give them a chance to act. |
| An author can script an exchange when the player acts | The thief can take eligible held and loose objects together. They reappear in a real cache and can be recovered. A new axe enters play once. |

The simpler alternatives remain appropriate for one guard at a door, an atmospheric sighting or a voluntary exchange. Here the same encounter has to work while waiting, traveling, fighting, restoring and returning. The transfer and contact checks keep those cases together.

## Comparison with the supplied programs

The baseline is `0403fe9`. The approved specification and plan are in `ac8c3cf`. Movement is in `7c928ba`, the two adventures in `70b1143` and runtime integration in `f9294ff`. See the [previous comparison](../03e23-classic-rules/RESULTS.md) for earlier differences.

| Recorded case | Result |
| --- | --- |
| [Original expedition](../../../adventures/classic/catalog/colossal-cave-original/tests/expedition.case.json) | All 65 positions matched. Five treasures returned. The original has no formal win. |
| [Short Woods expedition](../../../adventures/classic/catalog/colossal-cave-350/tests/expedition.case.json) | 46 of 47 positions matched. At step 13 Classic requires light before entering the unfamiliar dark passage. The earlier difference remains. |
| [Full Woods game](../../../adventures/classic/catalog/colossal-cave-350/tests/grandmaster.case.json) | Seed 120. All 340 comparable positions matched. Three extra attempts were blocked at actions 195, 218 and 227. The replay used 350 actions in 161 commands, split three commands and scored 350 points. |
| [Pirate encounter](../../../adventures/classic/catalog/colossal-cave-350/tests/raid.case.json) | Seed 6. Floor treasure alone did not trigger a raid. Held and loose treasures disappeared together in darkness. Undo, restore, recovery and retirement passed. |

All 198 compared descriptions matched. Grate, bridge and snake checks and pre-closure carrying counts matched. Matching routes do not imply identical encounters. In the recorded full run, Classic introduced the axe at action 171 and the first volley at 172. The supplied program did so at 35 and 57. Both produced a sighting at action 252, in different rooms. No claim of identical random sequences follows from a reproducible seed.

**Limits.** Classic tests the opening axe chance at step end. The axe lands at the origin and that first event can also follow taking or dropping an item. The ordinary pursuit rules then use the listed verbs. Spells implemented as automatic travel, including PLOVER, bypass retreat blocking. The original treats out-of-range itinerary slots as offstage and a struck dwarf can return at its next scheduled stop. The expanded game omits the initial relocation of overlapping dwarves and reincarnation. A rustle can repeat. The sighting uses the fourteen seen treasures without the historical lost-treasure adjustment. Closure clears the inventory without rebuilding every original prop. The darkness, hint and parser differences from earlier comparisons remain.

## Cost and verification

The engine grew by 600 net lines, including validation and types, excluding tests and scripts. The costs in the adventures are also measurable. These are character counts after parsing and serializing with no extra whitespace.

| Adventure | Before | After | Objects | Interactions |
| --- | ---: | ---: | ---: | ---: |
| Original | 67,157 | 69,760 | 18 → 20 | 19 → 21 |
| 350 points | 189,989 | 202,357 | 61 → 65 | 70 → 77 |

The larger game names 112 dwarf rooms and 94 pirate rooms. This data stays on the server. All 296 offline opening estimates passed the 9,000-character limit. The largest was 8,225 characters. These are estimates of model input, not measured billing or latency.

Independent review caught a free refusal that could skip contact, a shortcut that skipped a consequential pickup, missing generated container verbs and repeated descriptions on group arrival. Focused tests cover the shortcuts and generated verbs. Each group now announces an arrival once. Review also verified a private destination stayed hidden and replayed robbery through save, restore and undo.

Run `npm run check`, `npm test` and `npm run docs:build`. The integrated run passed 818 offline tests and nine guide pages. Both standalone builds passed. For example, from the repository root run

```sh
npm run build:adventure -- adventures/classic/catalog/colossal-cave-350
node scripts/classic/try-adventure.mjs adventures/classic/catalog/colossal-cave-350/adventure.json --case adventures/classic/catalog/colossal-cave-350/tests/grandmaster.case.json --check-live --trace
```

The estimate makes no model request. The private comparison kit and source inputs remain outside the build. No deployment was made.
