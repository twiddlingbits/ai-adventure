# 3E.17 · Location properties and global timing

[Requirements](../../../GAME_REQUIREMENTS.md#3e17-location-properties-and-global-timing) · [Decision 032](../../decisions/032-global-timing.md) · [Lifecycle](../../architecture/execution-lifecycle.md)

Start from `ae46d5b`. A leak should continue offstage, a stream should recover once per order and a ledge should count only steps taken there. Keep location scope explicit and avoid a separate world clock.

1. Hard cut to format 20. Give locations the same typed and bounded properties, conditions, reactions, labels and qualified writes as other owners. Reject ambiguous property owners and duplicate writers across owners in one phase. Update author reference tracing. Preserve private values.
2. Evaluate each timing phase globally against one snapshot. Apply all eligible owner arithmetic and one matching rule per location. Only the exact occupied position can move the player automatically. Limit location notices and interruptions to the player's surroundings. Entry stays local. Resolve reactions and endings after each phase.
3. Run turn end once per nonterminal order with steps, including stopped orders, then prepare the next turn. No extra call, tick or recovery boundary. Setup runs only turn start. Preserve terminal precedence, observations, turn guidance, controls, retry and undo.
4. Migrate all adventures and starter, guard dragon danger and ledge countdown explicitly, and update author guides. Check a remote cabin, repair from another location, fish, child positions, collisions, arrival, compound actions, setup, blocked steps, recovery and local shortcuts. Recheck every story, author references, docs build, type checks and full offline suite. Record evidence and independent review before integration.

Keep the broader simplification audit, hosted acceptance and Adaptive separate.
