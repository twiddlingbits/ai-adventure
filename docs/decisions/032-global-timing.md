# 032 · Properties advance wherever their owners are

A cabin can leak while the player is on the bridge. A stream can recover fish once per order even if the player takes three steps. The [format 19 timing rules](031-execution-lifecycle.md) could express only the first case by introducing a proxy object.

In format 20, allow locations to own properties. Run property timing rules globally, using `at` for a presence test. A command with actions has one `onTurnEnd` before the next `onTurnStart`. Each resolved action still has one `onTurnStepEnd`. There is no extra world tick. Use the same snapshot, reaction and ending rules at each boundary. Retain exact-position automatic travel so a distant pit cannot drag the player into it. Entry stays local. Keep distant narration, gauges, guidance and interruptions private. Authors can use a separate visible alarm.

Reject competing writers per phase. Location lists still select one alternative each, while objects and the player can maintain multiple independent integers. Keep stored, consumed and lost objects inactive. Preserve `at` including child positions and use explicit exclusions for a parent floor.

This supersedes location scope and the unwritable turn end in 031. Start new games. See the [specification](../architecture/execution-lifecycle.md) and [plan](../build-plans/03e17-global-timing/PLAN.md).
