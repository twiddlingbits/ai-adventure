# Step 3C results

**Playable locally at `24d98fe`.** The full expedition adds two rooms, limited fuel, a moving threat, a side quest, two successful endings and defeat. The same engine still plays the tram. The [plan](PLAN.md) and [encounter design](ENCOUNTER.md) describe the intended experience. The remaining question is how much risk a first-time player feels.

## The decision

The lamp holds 16 units. A flask can add up to six. Reading and thinking are free. With the lamp burning throughout, the [walkthroughs](../../../adventures/catalog/the-hollow-that-answers/commands.json) leave these amounts without a refill.

| Route | Commands | Fuel left | Points |
| --- | ---: | ---: | ---: |
| Echo and shaft | 11 | 8 | 10 |
| Notebook and return through the roost | 13 | 7 | 10 |
| Both treasures and shaft | 17 | 4 | 15 |

The original three-place echo and notebook routes left 10 and 11 units respectively after C1 (`6b64a8e`). The longer routes keep the same deductions and both ways home. Waiting matters in both directions. A pebble buys safe passage at the cost of drawing the flock toward the prize. The player can also whistle. The optional route reaches the first warning even with a perfect run. The sunstone provides light on the way home. Keep these quantities provisional until a player tries the choice.

## What the tests changed

- A guard patrol in a museum follows the same encounter rules as the stonewings. A separate battery test exercises supplies. The format supports one such encounter and one optional retrieval. It has no general character simulator.
- A noisy prize never traps a player. Drop it, even in darkness, or silence it with the right tool. An explicit request to use rocks cannot silently borrow the notebook. Waiting covers an immediate crossing. Spending that cover on another physical action after the screech interrupts the order before a fatal step.
- Independent review found two positions with opposite safe exits but identical prompts after three questions. The entry route is now a fact in the scene and both briefings. RETREAT tries the remembered route under ordinary movement rules. A command that diverts the flock and enters a second danger keeps the earlier safe point.
- Gemini described the painted cricket twice without mentioning the detour's oil cost. The exit label now carries that warning. The narrator sees which warnings will appear after its response. A warning interrupts the order and the player sees which steps remain undone.
- A crossing that kills freezes the run. Undo reverses the last command. Restore reaches the last safe point. Returning with both treasures earns the bonus even if the player switched attention to the main quest. Dropping and taking the prize again cannot increase it. A return with the stone closes any unfinished lead.

## Verification

Type checks, the package build and 132 offline tests passed. Separate offline comparisons passed for 14 orders, 12 supply cases and 13 danger cases. Desktop and simulated 360 px browser checks covered the lamp gauge, undo, the longer inventory, quest focus, loss, the two-treasure ending, keyboard focus and recovery. The phone panel now scrolls with the story. No physical phone or screen reader test. The integrated UI run preceded the final exit wording and shortcut changes. Both local preview servers were restarted and checked afterward.

Synthetic Gemini 3.8 Flash checks used the local backend adapter and the Turn Zero gateway. Times include interpretation and narration where used.

| Sample | Expected states | Median time | Factual fallbacks |
| --- | ---: | ---: | ---: |
| C1 echo route, sequential rerun | 9/9 | 7.42 s | 2 |
| Five-place echo route | 11/11 | 4.31 s | 1 |
| Both treasures | 17/17 | 4.07 s | 0 |
| Danger cases, first attempt | 11/13 | 4.59 s | 0 |
| Danger cases, second attempt | 12/13 | 5.08 s | 1 |
| Danger cases, final version | 13/13 | 3.62 s | 0 |

In C1 a concurrent probe included a timeout, and the sequential supply rerun still had one failed interpretation in 12 cases. Two narration timeouts in that rerun recovered locally. The full expedition routes ran before the final retreat and direction changes. One rhythm turn took 18.08 seconds. An exact clue survived a narration fallback. Aggregate allowance use rose about $0.23 from the start of C2 testing through the last danger sample. That is an account reading, not an itemized cost.

The first two danger samples included two interpretation timeouts and one truncated reply. Two of those failures were on “east then east”. We now resolve one to three unambiguous direction words locally and still ask Gemini to narrate the result. Each move rechecks the public aliases in its own room because the same route ID can point opposite ways in different rooms. Questions, alternatives and mixed orders still use interpretation. The final sample used 19 model calls. A small clean rerun cannot rule out future latency or interpretation failures.

## Next playtest

Did the player notice the cost before choosing the detour? Was the last warning clear enough to make the next move a decision? Did undo and the safe autosave return them to the moments they expected? Check these before settling the balance. Named saves, deeper undo, word puzzles and the separate ravine outcomes remain in 3D. No public release.
