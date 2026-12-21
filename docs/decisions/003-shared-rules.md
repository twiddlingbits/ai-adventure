# 003 · Run every adventure and mode through one engine

**Accepted · 18 December 2026.** [039](039-thinking-experiment.md) supersedes the single-engine requirement for the private Thinking experiment. Classic still uses one engine.

## Context

A creator should be able to change a puzzle or author a new game using existing mechanics without asking for a code change. A separate engine for each level of improvisation would make it easy for the same action to have inconsistent consequences.

## Decision

Keep descriptions, rules and Game Master guidance in the adventure. The engine provides reusable operations for checks and effects. Classic follows authored solutions, including general conditions. Adaptive will let the model propose other methods within the same checks and the author's protected constraints. Guidance can influence judgment and tone. It cannot authorize an operation.

## Consequences

A new story using existing mechanics needs only data and its playthroughs. Justify a new operation with a playable case. Defer executable extensions until a separate safety decision.

## Verification

Change the required signal and its clue, rename the objects and replay without changing engine code. Later verify both modes respect a protected lock, while an Adaptive ruling can accept a rope to secure a lid when the actual goal permits it.
