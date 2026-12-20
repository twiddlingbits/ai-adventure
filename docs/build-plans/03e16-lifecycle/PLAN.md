# 3E.16 · Game execution lifecycle

[Requirements](../../../GAME_REQUIREMENTS.md#3e16-game-execution-lifecycle) · [Decision 031](../../decisions/031-execution-lifecycle.md) · [Specification](../../architecture/execution-lifecycle.md)

## Compare before changing code

| Format 18 behavior | Decision for format 19 |
| --- | --- |
| The tool loop and local bearing both use the resolver. Reads, invalid calls and controls are free. | Keep. Test equal outcomes, zero model requests for a clear shortcut and fresh evidence between steps. |
| Direct moves update location before automatic rules. Location rules skip departures. Object guards see old facts while onlyInLocations sees arrival. | Queue player travel and run one end batch at origin. Remove the second filter. Preserve route knowledge and stop semantics, including loops and teleports. |
| A location can force movement. A player timer needs two location guards. | Support a qualified property effect at location step end. Put the timer on the ledge. A blocked escape falls, an explicit escape succeeds. Suppress unused landing text. Reject conflicting writes and destinations. |
| Entry runs parent then child. Reaction guards share a snapshot. | Keep separate ordered entry phases. Rename onChange to onPropertyChange. Compare net changes after travel. No reaction chains. |
| Lamp guard sees its previous switch. | Charge on ignition and stop on extinguishing. Check final fuel, refill, next-step darkness, idle lamp away from player and replay scores. |
| Turn start runs at setup and before the next prompt. A known stop can supply a final tool result. | Keep. No extra model call for a last-minute next-turn event. A pending question cannot survive defeat. No new per-turn effects language. |

## Work and acceptance

1. Capture the baseline from 1cd8469. Review this plan and the spec independently before coding. Incorporate contrary evidence. Keep the separate simplification audit, encounter redesign, deployment and Adaptive out of scope.
2. Update the single resolver, validator, reference checker and format. Migrate all nine adventures, templates and current examples together. Start new saves. Preserve historic plans and recorded raw responses.
3. Test action snapshots, simultaneous writes, valid and invalid movement collisions, order interruptions, last-second jump, defeat and victory, readings, short directions, scripted calls, controls, replay and undo. Use the dragon and an unrelated transport. Include fallback and multi-action checks.
4. Review implementation independently. Run type checks, all offline tests, provider fixture replays, cave routes and the 50 comparison cases. Explain changes against the old results. Check author documentation with tzDocs. Record conclusions, unresolved constraints and commit in RESULTS.md.

## Independent review adjustments

Test that jumping with time left cannot leak a ledge warning into midair. Show a single flicker on last-unit ignition. Check that private counters changed by a location rule stay out of observed totals and that direct transfers use the hypothetical pickup state. Retest silent remote drain with the new player-only guard, clamped rules, loop travel and the post-entry power reading. Distinguish a shortcut’s optional victory narration from interpreting the action.
