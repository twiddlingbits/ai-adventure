# 030 · Each resolved action advances the game once

[031](031-execution-lifecycle.md) supersedes the timing and event names for format 19.

The player can put several steps in one command. Looking around, picking up a stone and heading west advance a lit lamp three times, even in the hut or if the lamp was left behind. Reading the reply takes as long as the player wants. A model lookup is internal work and cannot change the game.

Use `onTurnStep` to distinguish an action within a turn from a footstep. The optional `onlyInLocations` restricts player and object arithmetic after movement. The engine resolves a player action, applies its effects and entry rules, runs each eligible step rule once, reacts and returns the updated scene before another action. Observations and blocked attempts count. Controls, clarifications, questions, invalid calls and replays do not. The adventure decides when a rule applies through its conditions and locations. No per-interaction time setting or end-of-command timer.

This supersedes the timing exceptions in [025](025-automatic-properties.md) and [029](029-movement-and-consequences.md). Format 18 removes `cost`. Begin new games.

An exact location can move a player who spends a step there. Arrival itself never spends this allowance. Resolve at most one such move and never chain it into another. This extends the placement rules in 029. A leap can leave the player beside a dragon for the next action, even if the next command contains several actions.

Extend [028](028-player-and-position.md) with two independent sublocation settings. `parentObjects: "visibleOnly"` separates sight from physical reach. `dropsTo` names the parent floor for loose items. Most positions keep the shared reach and local drops of 028. The engine has no special case for falling, flight or dragons.

Run `onTurnStart` at the exact position as the engine prepares the next prompt. Unlike onEnter this can happen without travel. Apply one property change, react and evaluate endings, without advancing another step. A resolved win or loss takes priority. Save the result in the same undo boundary. Give the Game Master the ordered facts and optional local storytelling guidance for a forced stop, including a defeat. Never authorize further tools after a stop.
