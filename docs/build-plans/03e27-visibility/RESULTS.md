# 3E.27 · The Cave comparison after the darkness fix

Both text-only Classic editions are playable. The short Woods replay now matches **47 of 47** historical positions. The full game still awards **350/350**. We can reproduce these routes. Some other choices and encounters play out differently from the supplied Fortran programs.

[Plan](PLAN.md) · [Decision](../../decisions/052-classic-visibility.md) · [Approved lifecycle](../../architecture/execution-lifecycle.md) · [Regression tests](../../../tests/classic/colossal-cave.test.mjs)

The approved lifecycle and About clarification landed in `20780d3`. Implementation `f692258` includes both adventure rewrites, the engine, validation, tests and author guides. Both adventures now use content version 6. Start fresh when moving from an older version.

## What matched

| Replay | Result | What the comparison covers |
| --- | --- | --- |
| [Crowther](../../../adventures/classic/catalog/colossal-cave-original/tests/expedition.case.json) | 65/65 positions | All five treasures returned. Play continues without a score or formal victory. |
| [Woods short](../../../adventures/classic/catalog/colossal-cave-350/tests/expedition.case.json) | 47/47 positions, formerly 46/47 | At step 13 go west into darkness. At step 14 light the lamp. The room stays hidden until then. The expedition earns 81 points. |
| [Woods full](../../../adventures/classic/catalog/colossal-cave-350/tests/grandmaster.case.json) | 340/340 comparable positions and 350/350 points | Seed 120, 161 commands and 350 actions. Three blocked attempts came at actions 195, 218 and 227. |
| [Woods raid](../../../adventures/classic/catalog/colossal-cave-350/tests/raid.case.json) | 19 commands passed | A separate seeded test covers theft and recovery. It has no historical position count. |

The comparison also checked 68 original and 130 expanded location descriptions with whitespace normalized, the grate, snake and bridge flags where recorded, and pre-closure inventory counts in Woods. The private reference runs and original source inputs stay outside the packages.

For the long replay, the comparison aligns the two paths around dwarf blocks at different times, five extra attempts at Witt’s End and an extra wait before closing. It checks the final blast by score. A matching position does not prove matching events, wording or fuel on that turn.

Against the preceding Classic version, all four cases covered 292 commands. The original, full Woods and raid cases matched on replies, positions, prior story properties, paths, score, outcome and random state. In the short case only the new order of steps 13 and 14 changed the replies. The position, lamp switch and route memory differed at step 13, and lighting the lamp later saved a unit of fuel. This comparison excludes the new darkness bookkeeping.

## What Cave added to Classic

- [3E.23](../03e23-classic-rules/RESULTS.md) separated scoring and ranks from endings. One score property and ten endings replaced 452 ending entries. Asking for a score costs no step. Quitting can end play without winning or losing. Magic words can be actions without targets. World properties, timed events, explicit movement overrides and repeatable integer and percentage draws support hazards and puzzles.
- [3E.24](../03e24-roaming/RESULTS.md) added automatic transfers, pursuit and theft. The axe can land where the player is standing. A pirate can steal multiple treasures and leave them in a recoverable cache.
- [3E.25](../03e25-offstage/RESULTS.md) gave system places distinct names. Taking a portable item offstage removes it. A replacement starts with its defaults. Undo covers 40 meaningful commands, including a fatal move.
- [3E.26](../03e26-resolved/RESULTS.md) replaced special patrol and contact rules with ordinary ordered stages. The adventures use positions, previous rooms, routes, lists, counts and repeated rules for three scheduled dwarves in Crowther and five dwarf slots plus a pirate in Woods.
- [3E.27](../../decisions/052-classic-visibility.md) separated sight from light. An author can decide whether to allow a requested move, then react to actual travel. Woods rolls a 35% fall chance when traveling from darkness into darkness. A refusal alone never triggers that roll. The original keeps its separate danger rule. A single stage can state its result directly. Keep `rules` for alternatives.

## Limits and checks

The [earlier encounter comparison](../03e24-roaming/RESULTS.md) found differences in the opening axe, dwarf attacks and pirate behavior. Chance is repeatable within Classic. It does not reproduce the historical random sequence. Woods omits reincarnation and initial relocation of overlapping dwarves. Some closing props, hints, parser behavior and machine-specific quirks differ. The tests use structured actions and cannot establish how a live Game Master interprets every phrase.

Independent review found a guard description that could reveal an unseen character. A blocked route or spell now gives the same generic reply when the player cannot see. Review also found three Woods shortcuts with no uniquely remembered reverse route. Without a lamp, taking the pit shortcut from rooms 9 or 10 or the debris shortcut from 9 can leave the player with no visible exits. We preserved the crossings and verified Undo on each. Going west from 10 still permits an eastward return in darkness.

Both TypeScript checks and all 861 offline tests passed. All 23 Classic case files passed across 469 commands. Both standalone builds, the menu, 296 offline prompt estimates and nine author pages passed. A local browser check opened both editions, verified the shared player name and checked the menu at four widths. The About page identifies Classic as text-only. No paid model calls or deployment.
