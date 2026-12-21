# 3E.21 · Portable containers

[Requirements](../../../GAME_REQUIREMENTS.md#3e21-portable-containers) · [Decision 037](../../decisions/037-portable-containers.md) · [Lifecycle](../../architecture/execution-lifecycle.md)

Baseline `36feddb`. Review before implementation. Format 26, fresh games, no compatibility branch. No timing or protocol change, deployment, nested containers, general equipment, liquids or object creation.

## Implementation

1. Reproduce the empty basket description and loose swarm after drop with synthetic commands. Check every adventure for migration needs. Move all games, starter and current fixtures to format 26. Old historical evidence stays identified.
2. Allow `portable:true` with `container`. Support `access:"always"` with no open property, reveal policy or generated lid verbs. Retain openable, transparent, sealed and deposit-only behavior. Reject self-placement and nesting at load and execution, including initial contents, acceptance lists, fixed and parameterized moves. Count final contents for atomic changes. Test malformed paths.
3. Add optional `take.into` beside optional blockers for an item needing a carried receiver. Require a portable, accessible and accepting container. Check blockers even for an equivalent direct put. Prevent loose pickup, double capture, bypass by implied pickup and accidental rescue from a sealed destination. Generated put can transfer from an accessible held container. Keep ordinary takes from an open jewelry box and direct inventory checks intact. Validate authored and dynamic paths. No extra ticks.
4. Derive inventory, examination, scene, public tool choices and fallback from the actual placements. Preserve direct possession, existing illumination, reach, hidden ID protection and stored timers. Do not leak via abbreviated inventory, focus, stale calls, placement feedback or a closed box. Test parent movement, drop, recovery, loss, darkness, undo, restart and save/restore. Protect all constraints on rejected actions.
5. Bees uses a lidless one-swarm basket. Check the narrow gap only when carrying the loaded basket. Both hive transfers and painted-hive recovery must work. Verify wrong inputs, early capture, drop and pickup, examination before and after, both solutions and the ending. Test a movable jewelry box with a lid and review the flashlight fixture. Update author tools, documentation, principles and examples. No adventure names in engine rules.
6. Independently review implementation and evidence. Compare against earlier games with synthetic replays. Run `npm run check`, `npm run docs:build`, `npm test`, local provider replays and metered Terra cases for ordinary and unusual wording, privacy and state. Keep the existing preview isolated. Report observed flaws and costs. Record the implementation commit and results. Verify ticket 6 before marking its portable-container work complete.

## Pre-coding review

- Allow the matching authored recovery of a fixed item from a deposit-only target into its designated carrier without suppressing the carrier’s normal put. All other custom deposit guards keep priority. Reject a conflicting `take.into` destination with a custom deposit rule. Index the pickup destination in validation and author reference reports.
- Route a matching generated put into the designated carrier through the same checked pickup as take. Preserve the blocker’s effect exactly once. A direct put from that carried container into another container needs access and ordinary pickup guards. A loose item cannot skip capture. No transfer into direct inventory for an item requiring a carrier.
- Replace the swarm’s old possession checks in both gap directions and in its status. Cover drop and pickup on both sides. Separate a closed opaque box from a transparent one. Stored items remain inactive even when visible.
- Include inside on visible children in the model briefing. Full inventory inspection includes those children, abbreviated inventory omits them with the parent. Recheck scope after closure. Update model guidance to distinguish a direct transfer from a prerequisite pickup.
