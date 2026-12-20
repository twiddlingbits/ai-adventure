# 016 · Name the state an object can change

[024](024-integer-properties.md) extends the property types in format 11.

See [021](021-blockers.md) for format 8 and the current refusal and reach syntax.

Accepted for Step 3E.4. [017](017-condition-syntax.md) supersedes the version and condition syntax. This supersedes the switch vocabulary in [010](010-visible-and-reachable.md), the route visibility key in [012](012-route-conditions.md) and the file version in [015](015-authoring-rules.md).

## Why now

A reader of the starter could not tell whether “switched” meant open, whether “held” required a free hand or whether a route’s condition hid it. The old format also gave the lid and lock of one chest a single bit between them. Naming those facts is useful in Classic even before Adaptive can propose new consequences.

## Decision

Format 5 declares optional Boolean `properties` on an object. A test such as `{"is":"gate.open","not":true}` checks an explicitly false property. A missing property is a definition error. A `set` effect changes one declared property on its interaction’s target to an authored Boolean. The model chooses the action. It cannot supply a property or value. A name alone grants no behavior. The author decides whether a locked gate can open by writing a prerequisite.

Keep a flat private map keyed by the exact pair `object.property`. Dots are excluded from both IDs. Validate both parts before play. The only built-in conventions are `open` for a container, `on` for a supply device and `spent` for a once-only refill source. That source starts unspent and only successful consumption can mark it spent. Other properties must not accidentally drain fuel, reveal contents or replenish a spent source. Keep inventory, placement, counts, light rules and discoveries authoritative in their own domains. For example, a fitted battery is an item position. Light can depend on it and the device’s power together.

Use `carrying` for an inventory test and `visibleIf` for a route’s optional visibility conditions. Keep `requires` for passage and `if` inside each prerequisite, finish, detail and hint. The position kind `held` and public model vocabulary retain their established meanings.

## Consequences and verification

Reject earlier definitions and require new runs for incompatible saves. Keep historical evidence intact. Validate references locally, compare the same turns across the revision and test a chest with independent properties, rejected actions, darkness, recovery and replay. No general expression evaluator, cross-object writes, property editor for the model or implicit lock simulation. Revisit richer values only with examples that require them.
