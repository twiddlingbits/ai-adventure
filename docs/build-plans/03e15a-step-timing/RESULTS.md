# 3E.15a · One tick per action

Implemented locally in `cd4afc8` and `56796da`. See the [plan](PLAN.md), [decision](../../decisions/030-step-timing.md) and [One Heartbeat](../../../adventures/classic/test/one-heartbeat/adventure.json). Format 18 requires a fresh game.

## What the dragon proved

The jump interrupts the order on arrival. The player has one action beside the dragon’s eye. An attempt to grab the visible gold fails for lack of reach. The landing ends the order. Before requesting another command, the engine prepares the next turn on the floor, pins the player and resolves defeat. A winning strike preempts the danger. A dropped blade reaches the floor. The same rules let an ordinary bench share reach and keep dropped objects on the bench.

An adapter test captures the failed grab, landing, claw and defeat in order, with no remaining tools. It also checks the fallback after narration failure and undo back to midair. A separate clock test distinguishes opening a game, spending several steps in one command and requesting clarification. An ending triggered after an earlier step withdraws any unanswered choice.

A known stop gives the model all the facts before it narrates. When narration itself ends the order, the engine appends the public next-turn text once. No extra model call is required. See the [guidance reference](../../../authoring/classic/FORMAT.md#where-does-the-game-master-see-guidance).

## Cave comparison

The lit lamp burns wherever it is. Looking around, taking an item and moving now spend three steps. An internal read or retry spends none. With the old capacity, the bonus route needed every unit. Raising capacity to 20 leaves four actions in reserve. The flask still adds up to six.

| Winning route | Score | Oil left in 3E.13 (16) | Oil left at revised timing (16) | Oil left in format 18 (20) |
| --- | --- | --- | --- | --- |
| Echo | 10 | 8 | 6 | 10 |
| Notebook | 10 | 7 | 4 | 8 |
| Both treasures | 15 | 4 | 0 | 4 |

Of 50 offline comparison cases against 3E.13, 11 changed. All changes concerned tank capacity, action timing, the last-light warning or reporting the current reading after a step. The three routes still win for the same scores.

## Checks and limits

- Independent plan and runtime reviews covered the missed grab followed by escape, first-turn text, readings, interrupted orders, undo and defeat narration.
- Type checking, all 493 tests and the five-page tzDocs build passed.
- Scripted OpenAI and Gemini replays exercised 198 turns across 20 case runs. These verify the tool exchange offline. Live narration quality and service latency remain unmeasured in this step.
- The dragon is a local test. No deployment or changes to the hosted catalog.
