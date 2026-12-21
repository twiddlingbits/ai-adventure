# 035 · Give the Game Master a private hint request

Accepted for [Step 3E.19](../build-plans/03e19-contextual-hints/PLAN.md). Extends [the callable loop](README.md) with a read-only operation. The [execution lifecycle](../architecture/execution-lifecycle.md) is unchanged.

## Why

In the cave, a player asking how to quiet the cricket received the same nudge in the pool and the roost. Two authored progress records described one problem. The old topic menu also made a stuck player guess how to ask. Keeping a complete decision tree synchronized with every winning route puts puzzle interpretation back into the harness.

## Decision

In format 24 an objective may have a private `gmSolution` list of short steps in the author's own words. Include alternate routes. Do not require a second language for dependencies, an authored hint bank, a planner, or a successful-action log. The harness uses player-visible facts it already computes, recent exchanges already retained, previous help, the player's current question and the author's unmodified outline. Include only visible unfinished objectives. The model decides which part matters.

A natural request for a hint uses the existing control. The harness ends normal interpretation and opens a separate, stateless model request with no tools. A literal HINT can skip interpretation. Only the isolated request gets the outline. A player may ask for greater specificity. An explicit solution requires a live offer and exact player confirmation. Answer only the immediate problem. The engine owns control, progress and confirmation. Never allow model output to act on the world.

## Consequences

Only delivered text enters the journal and normal history. Never preserve a private request as dialogue, a reusable provider conversation, a public receipt, a log or a client payload. A model can still spoil a puzzle in its public answer. Test that risk with live examples. A separate request isolates context and reduces accidental disclosure but cannot guarantee secrecy of generated prose. Failure leaves hints and play unchanged. Offline tests can provide a substitute. No provider or network dependency in the engine.

Compare with the prior authored stages using matched situations. Keep the option to reconsider if spoiler, correctness, cost or continuity results are poor. This decision does not authorize a change to goal selection or victory rules.
