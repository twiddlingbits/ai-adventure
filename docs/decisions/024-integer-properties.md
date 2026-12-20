# 024 · Integer properties and comparisons

[Decision 033](033-shared-verbs.md) replaces comparison words with mathematical symbols in format 22.

[026](026-action-parameters.md) moves the count input under parameters and permits explicitly bounded value sources.

[025](025-automatic-properties.md) extends these rules with bounded arithmetic and a separate reaction phase.

Accepted for 3E.9. Supersedes standalone counters and `justCompleted` from [023](023-conditional-results.md) and extends the Boolean properties in [016](016-named-properties.md). Use format 11 with fresh saves.

## Motivation

The bell owns its ring count. The hive owns its knock count. Separate counter records and a second mutable state map made authors name the same relationship twice. The Tram uses its threshold in fourteen rule checks. Writing a literal two in each would make a change hard to verify.

## Decision

An object property can start as a Boolean or a nonnegative safe integer. For an integer with a shared threshold, use a declaration such as `{"initial":0,"threshold":2}`. Store only the current number in game state. Keep the threshold private in the adventure. Permit lower camel case in property names without changing entity ID rules.

```json
{
  "effect": {"type":"increment","property":"ringCount"},
  "onSuccess": [
    {"if":{"bell.ringCount":{"crosses":"threshold"}},"text":"The bell rings. The tram glides up to the platform and opens its doors."},
    {"if":{"bell.ringCount":{"gte":"threshold"}},"text":"The bell rings. The tram stays at the platform. Its doors stay open."},
    {"text":"The bell rings. Across the gorge, the tram hasn't moved."}
  ]
}
```

Use a direct number for equality. A comparison object has one operator, `eq`, `gt`, `gte`, `lt`, `lte` or `crosses`. Compare against a literal nonnegative safe integer or the property's own declared `"threshold"`. Keep the existing single condition and all-of list. The first successful result wins. A crossing requires an earlier value below the boundary and a new value at or above it. Allow it only on an integer written by this interaction, in its own result.

An authored increment names a property on the target. An explicitly qualified path like `bridge.pullCount` can share progress across two levers. Only the author chooses the path. Keep the existing checked `count` argument and the separate `performedCount` result. Withhold the running total for shared or remote properties and for nonzero initial progress. Never expose private tests, metadata or writable paths. Reject overflow without a partial update.

Let `set` assign a fixed, author-defined value of the declared type, including a numeric reset. A group can set `hourHand` to 10 and `minuteHand` to 30 together. Allow `crosses` for an upward change to any integer written by this action. Keep reserved device and container flags Boolean. Suppress running counts when a set operation can also change the quantity. Leave free-form player values, subtraction, general arithmetic, grouped increments and arbitrary expressions for concrete future needs. Check comparisons, rejected actions, overshoot, the shared case and all prior routes. See [the plan](../build-plans/03e9-integer-properties/PLAN.md).
