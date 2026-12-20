# 3E.9 · Integer properties and comparisons

Follow [requirements](../../../GAME_REQUIREMENTS.md#3e9-integer-properties-and-comparisons) and [decision 024](../../decisions/024-integer-properties.md). Keep the format 10 replay for comparison. Review independently before implementation.

## Contract

Remove the top-level counters, state.counters, advance, computed reads and justCompleted. Use format 11. Accept Boolean declarations, nonnegative safe integers or closed {initial,threshold} integer declarations with positive thresholds. Allow camelCase property names while preserving ID and unknown-field checks. Keep declared open/on/spent flags Boolean when used by the corresponding mechanics.

For numeric properties accept direct integer equality or exactly one of eq, gt, gte, lt, lte and crosses, with a safe nonnegative integer or "threshold" (only with a declaration). Restrict crosses to the result of the current action writing that integer. Apply the regular post-cost and first-match rules. Keep Boolean comparisons strict. Allow increment as a single effect with a target-local property or an explicit owner.property for shared progress. Allow a fixed set of the matching type, including in groups. Test both clock hands changed together, no-op, a reset, a rejected type mismatch and an upward crossing. No model-selected values. Keep exactly one live state map for all properties.

## Safety and play

Preserve count, performedCount and observedCount through the same checked calls. Protect private counts for shared, remote, settable or preloaded progress. Reject overflow without cost or mutation. Test duplicate receipts, distinct increments, blocked moves, crossing and overshooting, repeated actions, rollback, guard conditions and two separate targets affecting a common property. Reject malformed, legacy and wrong-type examples with paths. Ensure the author reference report traces the property from its declaration through comparisons and increments.

## Migration

Use bell.ringCount (threshold 2) and hive.knockCount (threshold 3). Use crosses, then gte, then unconditional fallback on each. Convert intermediate checks to greater than zero and below threshold. Migrate all eight games, starter, tests and archived test translations. Update guides and verified Tram excerpts while preserving historical calls. Compare 82 turns after normalizing only the change of internal count storage. Run type checks, offline suite, guide build, served examples and independent review. No networked model, deployment or saved game compatibility.

## Review

The independent plan review identified three requirements. Resolve local and qualified paths to the same writer identity for read visibility, crossings and reference reporting. Permit the safe integer maximum exactly and reject overflow without clamping, charging or rolling back earlier accepted steps. Skip declarations during reference scans, even a property named `if`. Check this against an actual test of the same property.

Follow-up review of integer assignments kept set target-local. Verify that a grouped set suppresses public running totals even before use. A group changing only the other hand cannot trigger a crossing for an unchanged hour. A downward reset allows a later upward crossing.
