# 3E.23 · Classic rules for larger adventures

Both private Cave editions now use the shared Classic improvements. The full Woods run still scores **350/350**. One score property and ten endings replace 452 endings. The player can also win with a lower score, lose with points or quit with neither victory nor defeat.

The [plan](PLAN.md) started at `71b9afc`. The owner approved the [lifecycle](../../architecture/execution-lifecycle.md) before the change in `a6597cb`. [Decision 048](../../decisions/048-classic-world.md) explains the design. These are local, text-only checks. Neither edition was added to the catalog or the local menu.

## What changed

| Step | Behavior | Evidence |
| --- | --- | --- |
| 3E.23a | Report an integer and optional rank independently of the ending. Retain fixed victory points as an alternative. A score inquiry costs no time. An authored quit is a step. | `54610c0` · [Scoring checks](../../../tests/classic/scoring.test.mjs) |
| 3E.23b | Allow a spoken action with no target. Preserve checked inputs and blockers. The Game Master can distinguish a targetless verb from a missing object. | `b516552` · [Action checks](../../../tests/classic/targetless.test.mjs) |
| 3E.23c–d | Run world rules on the existing snapshots. Pick one automatic destination. The selected move can explicitly override successful travel. | `d415313`, `18c2fb3`, `189b6ef` · [World checks](../../../tests/classic/world.test.mjs) |
| 3E.23e | Draw a bounded integer with `rnd` or a percentage Boolean with `brnd` in an applied assignment. Save the private sequence and the opening. | `83893c4` · [Chance and recovery checks](../../../tests/classic/random.test.mjs) |
| 3E.23f | Rewrite both private adventures and repeat the source comparison. | `d1361e8` · [Cave checks](../../../tests/classic/colossal-cave.test.mjs) |

The independent review caught four integration problems. A room named `world` could reveal an offstage message. The author reference tool missed world properties. New reserved names could reject older targeted verbs. Restoring an earlier random opening could leave the restarted game's opening onscreen. The fixes preserve existing names when unambiguous and refresh the browser's opening on restore. SCORE is reserved for inquiries except for older unscored games with a targeted score action.

An override replaces movement only. A spell can still spend a charge and satisfy `after`. The [author guide](../../../authoring/classic/FORMAT.md#shared-rules-and-chance) and test require an explicit destination condition for an arrival reward or description.

## Cost to the author

Counts compare the same two adventure files before and after the rewrite. Byte counts use Git contents with normalized line endings.

| Measure | March edition | Woods edition |
| --- | ---: | ---: |
| JSON bytes | 82,466 → 80,805 | 443,115 → 235,311 |
| Rooms and exits, unchanged | 68 and 191 | 130 and 466 |
| Objects | 23 → 18 | 68 → 61 |
| Dummy voice or echo objects | 5 → 0 | 7 → 0 |
| Interactions | 21 → 19 | 80 → 70 |
| Actions without a target | 0 → 4 | 0 → 10 |
| Numeric score replies | 0 | 275 → 0 |
| Endings tied to individual scores | 0 | 446 → 0 |
| All endings | 4 | 452 → 10 |
| Closure moves | None | 118 room rules → 1 world rule |
| Extra guards against escaping closure | None | 412 → 0 |

## What matched the originals

We checked the five supplied source and data files against the private comparison copies, reran the portable Fortran programs and repeated the [earlier comparison](../03e-colossal-cave/RESULTS.md#what-matched). All 198 long room descriptions matched after folding whitespace. The aligned grate, snake, bridge and pre-closure carry checks passed.

| Route | Result |
| --- | --- |
| March | All 65 positions matched. The player can bring back five treasures. Play continues without a score or an invented victory. |
| Short Woods | 46 of 47 positions matched. Both runs reached 81/350. After taking the cage on the cobbles, the reference enters the dark debris room on move 13 and lights the lamp on 14. Classic refuses that first unlit crossing. Its recorded route reverses those two commands. |
| Full Woods | 340 of 340 comparable positions matched. Classic used 347 steps in 155 commands. The alignment excludes three reference retries blocked by dwarves, five additional Classic failures at Witt’s End and one additional Classic wait. The final blast was compared by score. Both earned 350. |
| Other Woods results | Both reported 311 before and after quitting, 315 for waking the dwarves or breaking the mirror, and 330 or 335 for other blasts. A separate Classic test won with 338 after leaving one treasure out. |

Both games store a random passage value. March also uses a 25 percent fall check. Witt’s End still cycles through twenty values to preserve its recorded route. A seed of zero makes offline draws repeatable, without matching the original random generators. New backend games choose independent seeds.

The [offline commands](../03e-colossal-cave/RESULTS.md#playtest-offline) still work. We also ran `npm run build:adventure` for both folders, `npm run check`, `npm test` and `npm run docs:build`. All engine playthroughs passed, as did the three offline briefing estimates across 66, 48 and 156 states. We ran the four new guide examples with the starter. No paid model, production deployment or live player save was involved. Parser fidelity and fresh human play remain separate checks.

## 3E.24 assessment

1. **Automatic transfers first.** The Woods pirate can steal valuables, and the closing cave can strip inventory. Try a single checked transfer from a named source into a cache. Test a missing item, a carried container, simultaneous travel, undo and retry. Reuse the ordinary placement and containment checks. A bulk transfer would also need explicit rules for nested items and partial failures.
2. **Then one roaming character.** March tracks three dwarves on staggered paths. Woods gives five dwarves and a pirate movement through eligible passages and pursuit after contact. Classic still uses fixed encounters. Try one character moving along a valid route before adding pursuit. Decide how crossings, visibility, blocking and the player's simultaneous move interact. These are timing decisions requiring approval before implementation.
3. **Keep chance in assignments.** A stored draw plus a later guard handles many passage choices. A visible property should never reroll when the Game Master inspects it. Test alternate seeds and a forced return before adding new random travel syntax. Preserve today's default darkness rule while investigating an author option to enter an unknown dark room.

Other earlier differences remain, including resurrection, hint costs and exact parser behavior. These games are useful stress tests for Classic. They do not establish bug-for-bug equivalence.
