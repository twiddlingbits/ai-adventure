# 030 · Each resolved action advances the game once

The player can put several steps in one command. Looking around, picking up a stone and heading west advance a lit lamp three times, even in the hut or if the lamp was left behind. Reading the reply takes as long as the player wants. A model lookup is internal work and cannot change the game.

Keep `onStep`. The engine resolves a player action, applies its effects and entry rules, runs each eligible step rule once, reacts and returns the updated scene before another action. Observations and blocked attempts count. Controls, clarifications, questions, invalid calls and replays do not. The adventure decides when a rule applies through its conditions and locations. No per-interaction time setting or end-of-command timer.

This supersedes the timing exceptions in [025](025-automatic-properties.md) and [029](029-movement-and-consequences.md). Format 18 removes `cost`. Begin new games.
