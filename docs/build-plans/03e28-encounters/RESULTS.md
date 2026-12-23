# 3E.28 · Cave comparisons

Implementation `737331b`. Both games now use content version 7. Start a fresh game. The engine keeps its random generator and the approved order of events.

## Size

| Edition | Fortran lines | Approximate statements | Data lines | JSON lines | Authored rule entries |
| --- | ---: | ---: | ---: | ---: | ---: |
| Crowther | 727 | 594 | 733 | 1,411 | 164 |
| Woods, 350 points | 2,950 | 1,777 | 1,810 | 4,798 | 554 |

The supplied Crowther program is `advf4.77-03-11` with `advdat.77-03-11`. The Woods counts combine `adven.f4` and `advn2.f4`, with `adven.dat` counted separately. The statement estimate omits blank lines and fixed-form comments and joins tab-format continuations. It includes declarations and FORMAT. The physical JSON line count includes descriptive text and data. The authored entry count includes interactions, blockers, endings, entry and timing hooks, movement attempts and property reactions. Count each resolved alternative once and each direct stage once. Exclude success messages, descriptions, routes, conditions, individual nested effects and repeated executions. The shared engine implements operations that the Fortran programs implement themselves.

## Play

The vocabulary migration alone preserved 292 recorded commands. The guides now use `firstMatch` for alternatives and `count.atLeast` for an inclusive threshold. Tests reverse the keys in the published lamp rule and separately reverse the order of matching alternatives. Twelve single alternatives now use the direct form.

The 350-point adventure arms encounters on arrival, waits for a later qualifying motion to roll and puts the axe in the settled room. Surviving dwarves at the first encounter move out of the player's way. Refuges suspend pursuit. The independent comparison matched all 112 dwarf and 94 pirate origin neighbor sets.

| Reference | Aligned positions | Result |
| --- | ---: | --- |
| Crowther | 65/65 | Five treasures returned |
| Woods short | 47/47 | Darkness crossing included |
| Woods complete | 340/340 | 350 points |

All 198 room descriptions, checked flags and pre-closure inventory counts agreed. Alignment removes extra blocked retries, unequal repetitions at Witt's End and the terminal action without a corresponding position. The complete case now uses seed 122. Four Classic retreats were blocked on that run. The old seed encountered a pirate earlier. This checks the route, not identical randomness. Generic speech can count as motion, an automatic PLOVER transfer can bypass retreat checks, and the order of some pirate sound rolls differs. Reincarnation and hints still differ too.

Both TypeScript checks, 865 offline tests, 23 cases with 476 commands, 303 offline prompt estimates, the full build, individual Cave builds and nine guide pages passed. The guide build passed after a Windows directory rename retry. No historical inputs or private transcripts are shipped.
