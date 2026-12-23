# 051 · World rules after travel

[052](052-classic-visibility.md) supersedes the travel blocker syntax and adds a short form for a single result. The ordering of stages is unchanged.

## Context

The two Cave editions need to distinguish a dwarf that just arrived from one that has had time to aim. A pirate can steal if the player waits in the same room. An entry event misses that case. A check before travel can inspect the wrong room.

## Decision

Replace the patrol and contact portions of [049](049-classic-roaming.md). Keep checked transfers and [fresh portable items](050-classic-offstage.md). Follow the [approved lifecycle](../architecture/execution-lifecycle.md).

- Check `world.travelBlockers` after ordinary blockers and before requested travel. A rule can compare a fixture's previous room with the requested destination. It can stop a spell or an exit. Automatic travel proceeds independently.
- Run `world.onStepResolved` after travel and entry, before reactions and endings. The rule sees the actual room even when travel fails or gets redirected. The author can limit eligible actions and rooms.
- Run stages in file order. Each selects the first matching rule once for the world or once per named fixture. All subjects of one stage read the same state. Resolve their effects together. Later stages can use the result. A failed group consumes no draws.
- Give fixtures the ordinary object placement, their own properties and a previous room. Record the room before the first move in a step, including a move by a player action. Named room lists support fixed routes and choices among eligible neighboring rooms. A hidden start can supply the first neighbor choice.

## Consequences

An author writes the policy for pursuit, warnings, attacks and departure. The engine has no dedicated contact hook or patrol state. This costs some extra rules for a simple fixed route. A larger adventure can reuse its exits and override only the neighbor choices that differ. A single guard at a doorway can still use an ordinary route blocker.

Keep both editions in the same unpublished format 27 revision as the fresh-item change. Increment their content versions. A save that expects the old patrol state cannot resume the revised adventure.

## Verification

Run the [guard example](../../authoring/classic/FORMAT.md#world-rules-after-movement), the museum tests and both Cave replays. Check hidden movement, a stationary throw, a maze loop, a blocked retreat, a theft with no eligible item, undo and the same random outcome after retry. Compare the earlier engine on all four recorded cases. See [3E.26](../build-plans/03e26-resolved/PLAN.md).
