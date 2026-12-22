# 3E.23 · Classic rules for larger adventures

**Make each decision easy to find in the adventure file.** A running score, a spell and a deadline should each have one obvious home. Use the two supplied Cave editions as private tests of general rules. Start at `71b9afc`, with [the original measurements](../03e-colossal-cave/RESULTS.md). Preserve format 26 games. No release, story-specific engine code, model training or new timing phase.

The author approved the [lifecycle](../../architecture/execution-lifecycle.md) revision before implementation. Check the four parts of a move separately in review, including what the author wrote, what the Game Master can see, what the engine commits and what the player sees.

| Step | Build | Evidence |
| --- | --- | --- |
| 3E.23a | Derive the score from a declared integer and rank thresholds. Retain fixed victory points as an alternative. Separate victory, defeat and quitting. | Test zero, threshold boundaries, deductions, every ending, saves, undo and an inquiry in darkness without a step. Check the browser’s quit shortcut. |
| 3E.23b | Allow a verb without an object. Keep ordinary inputs, blockers, effects, references and timing. Distinguish an omitted target from a remote refusal. | Try a spell, a made-up answer, a missing word and a forged target. Check both provider descriptions, the offline runner and control isolation. |
| 3E.23c | Add optional world properties, timers and reactions. Use existing snapshots and reject duplicate writers. | Two independent clocks, changes in remote rooms, grouped commands, parent entry, recovery and hidden state. |
| 3E.23d | Select the world move first, otherwise the current location's move. Only the selected move can override successful travel. | Test travel, blocked travel, loops, no duplicate visits, messages or path leaks, same-step side effects and interruption. Replay the dragon. |
| 3E.23e | Add bounded integer and Boolean draws to set effects. Save the sequence position privately. | Exercise endpoints, an unchanged draw, a rejected group, conditional selection, retry, undo and independent games. |
| 3E.23f | Rewrite both private Cave games and compare with the supplied references. | Count endings, repeated rules, fake targets, source bytes and route guards. Replay short and full routes and alternative endings. Distinguish approximations from regressions. |
| 3E.24 | Assess roaming characters, random travel and automatic transfers against remaining differences. | Record an example, cost and next decision. No new NPC framework in this step. |

Independent review added three checks. Route QUIT to an authored interaction when present and keep navigation otherwise. Count an applied draw as a successful action even if it repeats the old value, so success, ending and undo agree. Check the closed repository score of 311 before quitting as well as afterward.

Run focused cases during development. Review the integrated code independently before closeout. Check all games with `npm run check`, `npm test`, both standalone Cave builds and `npm run docs:build`. Keep reference programs, any local traces and coordination records private. Record deviations and evidence in RESULTS.md.
