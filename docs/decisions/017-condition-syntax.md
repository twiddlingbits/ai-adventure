# 017 · Read each condition directly

[023](023-conditional-results.md) replaces the counter predicates with read-only properties in format 10.

See [021](021-blockers.md) for format 8 and the current refusal and reach syntax.

[019](019-endings.md) supersedes the format number only.

Accepted as a readability revision to [016](016-named-properties.md) in Step 3E.4.

In the starter, checking whether a gate was closed required mentally negating “open”. Format 6 writes the desired Boolean value directly. Both `{"gate.open":false}` and `{"gate.open":true}` require an object with a declared property. A missing declaration is an error. Each dotted key is a literal reference to one object and property.

Use a positive or negative name for each other check, such as `{"carrying":"key"}` and `{"notCarrying":"key"}`. Placement keeps the subject first, as in `{"item":"token","notInside":"box"}`. The [condition table](../../authoring/classic/FORMAT.md#conditions-details-and-refusals) defines all pairs. Test exactly one fact per entry. Lists still require all entries to hold.

Each pair shares one underlying rule. The checker, engine and reference report use the same interpretation, preserving the author’s actual field path for diagnostics. A negative result establishes no additional facts. Dropping a key satisfies `notCarrying` without losing the key.

Reject the earlier `is` and `not` forms and pre-6 files. Start new runs under the existing format version check. Leave model actions, effects, private state and player responses unchanged. Verify both polarities, malformed drafts, reference paths and identical recorded turns before and after migration.
