# 031 · Give each event one view of the world

[Decision 032](032-global-timing.md) revises location scope and turn end in format 20.

Format 19 supersedes the timing and event names in [025](025-automatic-properties.md), [029](029-movement-and-consequences.md) and [030](030-step-timing.md). Keep one resolved action per step and one recovery boundary per command.

The ledge needed both `at` and `onlyInLocations` because an ordinary condition read the start of the step and a location filter read its destination. The same field on a location read yet another state. Authors could not infer when a rule fired.

Use the [execution lifecycle](../architecture/execution-lifecycle.md). Resolve the primary action in the origin, then evaluate `onTurnStepEnd` on that snapshot. Let the location own a countdown or automatic move. Retire `onlyInLocations`. Use `onPropertyChange` to name the single layer of property reactions. Start-of-step and end-of-turn are engine boundaries. Add writable hooks there only for a demonstrated need.

An escape spell cast while falling is a legitimate move. Honor it instead of also landing. A blocked spell still leaves time for a fall. Validate mutually conflicting effects in one action at load time. Avoid any arbitrary priority among simultaneous property writers by rejecting duplicates. Keep the existing parent-then-position entry order as two explicit phases.

The lamp now burns on ignition and stops on extinguishing. Verify the changed timings, replays and recovery in [3E.16](../build-plans/03e16-lifecycle/PLAN.md). Start a new game. No compatibility parser.
