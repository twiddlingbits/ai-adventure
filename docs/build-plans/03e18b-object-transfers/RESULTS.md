# 3E.18b · Object references and transfers

The reviewed [plan](PLAN.md) and [decision 034](../../decisions/034-object-transfers.md) landed in `710fe73`. Implementation `9ad208d`, capacity checks `23bb570` and the independent author review `b2549ec` complete format 23. Start a new run. This is a hard cut. No deployment, paid play or human acceptance test was part of this step.

## What changed

Object arguments now use the same named parameters as other inputs. The author chooses the destination of a `moveObject` effect. The engine checks public IDs, reach, placement, eligibility and capacity before committing a group. It reads original positions and tests the final arrangement. This permits a swap between full containers. A rejected second transfer leaves the first object and sibling property writes untouched. A direct loose-object transfer needs an explicit object argument and target. The approval for `movePlayer`, `moveObject` and the dragon title changed wording only in the lifecycle.

The two hives accept one swarm each through generated deposits. Recovery from the painted hive still needs the basket. The dog, ferryman and signal box consume the offering and record progress on the recipient. The boulder goes to `lost`. The moving cave threat remains a fixture. An unfiltered container accepts any eligible portable item. Moving an existing object never creates a new instance. Tracked separately in idea 37.

## Review and corrections

Independent code review found that a loose item could move without an explicit reference, a non-drop destination could be ignored, generated choices could retain a hidden ID and clarification labels could conceal differing items or depend on argument order. All have regression coverage. Capacity previews now distinguish unresolved roles from fixed transfers. Both withdrawal types work in either order, and a fixed withdrawal cannot conceal an overflow.

A fresh author read the full format reference before reading the ten active games and the starter. Five games benefited from a second pass.

| Game | Change |
| --- | --- |
| One Night at the Cat Cinema | A single excluded code uses `!=`. |
| The Mouse Matinee | Compare against declared maxima and let the engine clamp the lift. |
| Telling the Bees | Container visibility already hides the swarm after deposit. Removed duplicate exclusions on its status. |
| The Last Tram | Use a fallback status and drop an unreachable waiting-room ending. The platform description now places the fixture before the tram on arrival. |
| The Hollow That Answers | Use fallback statuses, default advisory behavior and slab reach for rhythm hints. Keep separate clue observations. |

The Dragon's Small Lair keeps the `one-heartbeat` ID. Its ledge view now lives on the ledge. A noisy landing explains capture, and the dragon briefly plays with its prey before the ending. Global timers still require explicit presence checks. The other adventures retained meaningful distinctions such as different reasons for spoiling a print, explicit wrong offers and pickup restrictions.

## Verification

- `npm run check` passed both TypeScript projects. `npm run docs:build` passed validation and built five pages.
- `npm test` built the project and passed 569 tests with no skips or failures. The offline suite includes the built-in routes, both model adapters, protected hints, saves, replays and undo.
- Compared 14 case files against `710fe73` using both local provider substitutes. All 246 turn comparisons matched on action outcome, location, victory, defeat, properties and object positions. The seven-move tram guide also replays with historical model prose and updated tool excerpts.
- The fresh reviewer reported 104 matching before-and-after turns in the changed games and 195 additional comparisons of scenes, briefings, hints and actions. The first full run caught a merged cave observation. Restoring the separate sound clue preserved the distinction the Game Master needs.
- The review preserved separate cricket hint records to avoid silently changing progress. A follow-up reproduced duplicate nudges after travel. Reconsider sharing that progress in idea 38. Exact position tests remain a proposal in idea 36. Classic acceptance remains a separate decision.
