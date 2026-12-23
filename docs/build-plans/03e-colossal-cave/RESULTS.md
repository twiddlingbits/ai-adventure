# Colossal Cave Adventure in Classic

For the latest comparisons, see [the Original](#direct-words-and-alternate-routes-in-the-original) and [the 350-point edition](#woods-350-point-edition). Earlier results below describe the builds tested at the time.

Commit `2fa3757` adapts the supplied [March 11 Crowther](../../../adventures/classic/catalog/colossal-cave-original/) and [350-point Crowther–Woods](../../../adventures/classic/catalog/colossal-cave-350/) sources as private text-only Classic games. Engine, lifecycle and menus are unchanged. Spoilers follow.

## Playtest offline

Run at the repository root with Node 24 and project dependencies. Each case supplies the Game Master’s actions.

```powershell
$march = 'adventures/classic/catalog/colossal-cave-original'
$woods = 'adventures/classic/catalog/colossal-cave-350'
node scripts/classic/try-adventure.mjs "$march/adventure.json" --case "$march/tests/expedition.case.json" --check-live
node scripts/classic/try-adventure.mjs "$woods/adventure.json" --case "$woods/tests/expedition.case.json" --check-live
node scripts/classic/try-adventure.mjs "$woods/adventure.json" --case "$woods/tests/grandmaster.case.json" --check-live
node --test tests/classic/colossal-cave.test.mjs
```

To try different moves use the [offline Game Master exercise](../../../authoring/classic/README.md#let-your-assistant-try-the-game-masters-role). For private browser testing, the menu owner can add these folders to `classic` in `adventures/local-menu.json`. Live model play incurs charges.

## What matched

| Check | Observed result |
| --- | --- |
| Long room text | All 68 March and 130 Woods location descriptions match after folding whitespace. Forced passages generally resolve in one step. |
| March | 65/65 positions matched. Play continues after returning all five treasures, without a score. The dark debris room still shows the rod. A cage on the floor suffices. STRIKE FISSURE works without a rod. |
| Woods short route | 81/350 with silver and diamonds. 46/47 positions matched. At action 13 Classic required lighting the lamp before entering the debris room. The reference enters first. Catching the bird requires holding the cage. Waving the rod toggles the bridge. |
| Woods full game | **350/350** with all 15 treasures, magazine and best blast. Reference warning, closure and finish at turns 288, 338 and 344. Classic at actions 291, 341 and 347 across 155 grouped commands. |
| Other outcomes | 330 with rod nearby, 335 for lava, 315 for waking dwarves or breaking the mirror, 311 for quitting. Classic reports loss totals in prose. |

The full run matched all 340 comparable positions, grate, snake and bridge states, and pre-closure carry counts. Alignment skipped three dwarf-blocked reference retries, five extra Classic failures at Witt’s End and one extra Classic wait. We compared the final BLAST by score.

## Repeating the source comparison

These local checks verify the five inputs byte for byte, run both reference programs and compare Classic actions individually. Inputs and tooling remain outside Git.

```powershell
$private = Join-Path (git rev-parse --path-format=absolute --git-common-dir) 'ai-adventure/cave-4c72'
python "$private/reference/verify.py"
node "$private/compare.mjs"
```

Python option `--build` rebuilds with GNU Fortran. Compatibility changes cover packed words, integer width, I/O and system calls. Administration and binary saves are omitted. March uses a replacement generator seeded with 5. Woods uses its own generator with a simulated clock on day 23, starting minute 543 for short runs and 68 for the selected full run.

## Where play differs

- Classic controls language, exit lists, hints, saves and action timing. It exposes some shortcuts and burns fuel on ignition. No live language, exact parser or machine-specific bug parity was established.
- Chance passages cycle. The dwarf and axe have fixed locations. Meeting the pirate in the maze reveals the cache. Roaming pursuit, automatic theft and emptying inventory at closure would need design work on chance and automatic transfers.
- A fatal fall ends play, avoiding March’s observed message loop and omitting Woods’s resurrection prompt. March’s undefined travel dispatch 314 uses the adjacent passage to 77 with failed attempts.
- In Woods, **release** acts on the cage at the snake. The egg chant works at the Giant Room inscription, SCORE through the lamp and QUIT in the repository. Opening instructions trade five points for 1,000 lamp units. Later hints lack the original counters and penalties.

An independent blind reviewer reached the silver in each game. Both standalone builds, type checks, 727 offline tests including [eight cave checks](../../../tests/classic/colossal-cave.test.mjs), nine guide pages and all three opening estimates passed. No paid calls, preview changes or player save access.

## Original Cave opening and browser playtest

Commit `c793453` updates the Original adventure, its tests and the Classic authoring guide. The engine and the 350-point adventure are unchanged. This follow-up used a local browser with a live Game Master. The expedition returned all five treasures to the well house and confirmed on turn 67 that play continued. Crowther's game has no victory screen.

The opening now asks about instructions before revealing the road. YES includes the credits and help lines. NO goes straight to the road. Both answers matched the supplied March Fortran program after folding whitespace. The offline comparison matched all 66 positions including the answer and 65 subsequent moves. The answer leaves the random sequence unchanged. The game still asks the Game Master to interpret an answer, so an arbitrary first input need not behave like the Fortran yes-or-no reader.

The live test also found a refused magic word that worked on a later try. The updated guidance distinguishes the two spoken actions by first letter. A live retry reached Y2. Offline tests show both words work in either case with the intended action, and selecting the other action reproduces a refusal. The cause of that particular live refusal remains unconfirmed. A verb named for the word exposes the answer to the model. The engine also needs the player-sourced parameter to prevent a guessed word from succeeding.

During some live moves the narrator timed out after the engine accepted travel. The move stood and a warning appeared in the story. The final opening formatting was checked offline with a simulated narrator attempting to append exits. Type checks, all 902 tests and the nine-page authoring build passed.

## Direct words and alternate routes in the Original

Commits `71fab09` and `73affc3` update the Original to content version 9. The 350-point adventure and both engines keep their existing rules. Commit `7b2cbbc` raises the maximum explicit local OpenAI limit to $100. The default remains $7 and the meter retains prior usage.

### What changed in play

- `plugh` and `xyzzy` replace the alphabet split between two adventure-defined verbs. Each asks for the literal word from the current move and checks it against the chosen verb. The model can see both verb names. The shared Classic prompt tells it to ask for a missing word and respect negations. The [authoring guide](../../../authoring/classic/FORMAT.md#spoken-words) shows when to use a neutral verb for a private answer.
- Two low passages north of the Hall of Mists now stop in rooms 40 and 59. The next movement completes the crawl. The player can eat food in the room or attack an uncaught bird. The bird can be released elsewhere and recaptured. Dropping or releasing it at the snake clears the way.
- A dwarf encounter distinguishes the number present, the number throwing knives and the number of hits. The first live fatal volley put a throw warning after the news of the player's death. Each fatal ending now includes the throw with its result. A miss still interrupts the command. The live retry described three throws and two hits in order. An independent review exercised all six fatal combinations and all three misses.

### Evidence

Run these commands from the repository root. They need neither a model key nor a Fortran compiler.

```powershell
npm run test:adventure -- adventures/classic/catalog/colossal-cave-original
node --test tests/classic/colossal-cave.test.mjs
```

| Check | Result |
| --- | --- |
| Opening and spoken words | YES and NO matched the reference after whitespace normalization. All 15 live intent checks passed, including words by themselves, explicit speech, negation, typos, hypothetical questions and a missing word after a successful trip. |
| Five journeys | 66 turns returning all five treasures, 25 on detours, 25 with the bird, 17 at the grate and 12 with supplies. All 145 live positions matched. The final offline comparison also matched the grate, snake, bridge, lamp and bird position on all 145 turns. Each opening NO used the authored fallback. |
| Dwarf battle | An additional 28-turn local live game ended with three knives thrown and two hits. The final three turns were tested again with live narration after the ordering fix. The two implementations use different random sequences. |
| Movement | [320 fixed probes](../../../adventures/classic/catalog/colossal-cave-original/tests/movement.json) from 68 playable rooms passed. The test reaches each room from the start, then tries the five-letter reference words against the current exits. An independent table check confirmed 282 direct and 38 conditional or forced results. |
| Project checks | 909 offline tests passed, including 38 Cave tests. Type checks, the standalone Original build and all nine authoring pages passed. |

### Fortran coverage and limits

GNU Fortran coverage instrumentation ran on the private portable March 11 reference, including its input and compatibility code. The expedition alone exercised 62.39% of executable lines and 48.52% of branch outcomes. The larger set reached 547 of 561 lines (97.50%) and 404 of 439 branch outcomes (92.03%). These figures measure reference execution. Only the comparisons above establish agreement with Classic.

The extra reference runs included alternative routes, aliases, bad commands, hints, blocked exits, attempts in darkness, object handling, deaths and dwarf battles. Uncounted lines include loader and invalid-dispatch stops and a missing travel record in the fatal fall loop. A bounded separate run confirmed that loop. Classic ends the game there.

Six variable movement probes included the observed reference destination among the Classic outcomes. South from room 66 uses undefined destination 314 in the original. Classic retains playable outcomes 66 and 77. Classic removes eaten food, while the original can still accept a command to pick up the invisible, already eaten food. Classic also accepts natural speech such as “say XYZZY” where the reference comparison used the bare word. Exact parser quirks, random timing and narrator wording can differ.

## Woods 350-point edition

Commit `51c22f7` updates the [adventure](../../../adventures/classic/catalog/colossal-cave-350/adventure.json), its [replays](../../../adventures/classic/catalog/colossal-cave-350/tests/), shared Game Master instructions and tests. The Classic rules engine, adventure language and lifecycle are unchanged.

### What changed in play

- Answer the opening question before seeing the road. YES includes the operating instructions and credits. Spoken travel requires the player's own word. The emerald stays behind when the player uses the relevant shortcut.
- Release and recapture the bird, try it against the dragon and the snake, and approach the dragon from either side. [Leaving silver on one side](../../../adventures/classic/catalog/colossal-cave-350/tests/both-flanks.case.json) and killing the dragon from the other now lets you retrieve the silver in the joined chamber.
- Recall the eggs after dropping or depositing them, account for their score and check the troll after payment. The bear and chain have separate states. Taking the pillow leaves the vase intact. Breaking a deposited vase costs 14 points.
- Correct lamp and battery timing, the vending machine payment, treasure discovery in darkness, individual knife hits in a volley and scoring on death. Test failed moves, returning over the bridge, the pirate's theft and the repository endings alongside the winning trip.

### Comparing the runs

Run these public checks from the repository root without credentials or a Fortran compiler.

```powershell
npm run test:adventure -- adventures/classic/catalog/colossal-cave-350
node --test tests/classic/colossal-cave.test.mjs
```

The private comparison used the same five verified source inputs and portable Fortran build as above. After `reference/verify.py`, run `node "$private/compare350.mjs"` with the path defined in [Repeating the source comparison](#repeating-the-source-comparison). All 130 long room descriptions matched after folding whitespace. The welcome question is a separate screen in Classic.

| Check | Result |
| --- | --- |
| Short expedition | 47 of 47 positions matched after the opening answer, with silver and diamonds home for 81 points. The earlier debris-room discrepancy is resolved. |
| Grandmaster | Both games earned **350/350**. All 340 aligned positions and the grate, snake and bridge states matched. Carry counts matched before closure, including the caged bird. |
| Other endings | The comparisons covered 330, 335, 315 and 311 points as well as the best blast. |
| [Movement](../../../adventures/classic/catalog/colossal-cave-350/tests/movement.json) | 128 playable rooms and 694 room and motion pairs. Checked 672 fixed results in the selected states, including 19 retries after a dwarf blocked travel. Checked the set of possible destinations across seeds for the other 22. |
| Live Game Master | All 116 inputs on the final five local runs matched the offline Classic room, item positions and properties. The expedition took 48 inputs, dragon 15, recapture 14, fatal fall 9 and vase 30. All nine separate spoken-word checks passed. |
| Project checks | All 14 adventure cases, 51 Cave tests and 922 repository tests passed. Type checks, the standalone adventure build and all nine authoring pages passed. |

The full game used recorded actions. Alignment excluded four dwarf blocks in Classic, three in Fortran and five additional failed attempts at Witt’s End in Classic. The last BLAST has no subsequent reference prompt, so the comparison used the final score. The two games draw different random sequences.

On the first live expedition, DROP ROD left the rod in hand and the bird would not come near. The unchanged retry worked. The original log did not establish why the drop failed. The shared instructions now spell out the parameters for dropping an item on the ground. The final runs checked every item after each input, with no fallback replies.

### How much of the Fortran ran

GNU Fortran compiled the private portable source with coverage counters. Running `gcov -b -c woods.f90` after the winning game and again after the additional probes counted executed source lines and branch outcomes taken at least once. The second run accumulated results across 1,356 invocations, including alternate journeys, refused actions, object interactions, hints, darkness, combat and malformed input.

| Reference run | Executable lines | Branch outcomes |
| --- | --- | --- |
| Grandmaster alone | 921/1,362 (67.62%) | 565/1,174 (48.13%) |
| Combined | 1,320/1,362 (96.92%) | 1,077/1,174 (91.74%) |

These counts measure execution of the portable reference, including its compatibility code. Administration and binary saves are outside the build. Some loader, error and dispatch paths remain unexecuted. Only the direct comparisons establish agreement with Classic.

Classic offers Undo after a fatal move. Woods can return the player to the well house with a score penalty and redistribute carried items. The tested jump matched the 51 points for declining that offer. Accepting it in Fortran gave 47. Later hints and their costs, guessing unfamiliar exits in darkness, parser behavior and the timing of random encounters can also differ.
