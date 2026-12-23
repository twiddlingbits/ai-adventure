# Colossal Cave Adventure in Classic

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
