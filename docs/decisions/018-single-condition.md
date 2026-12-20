# 018 · Write a single condition directly

See [021](021-blockers.md) for format 8 and the current refusal and reach syntax.

Accepted as a format 6 shorthand in Step 3E.4. Extends [017](017-condition-syntax.md) and supersedes the list-only rule in [015](015-authoring-rules.md).

Lists made several checks easy to combine. For the common case of a single check, the extra brackets separated the condition from the line it controls. Prefer `{"if":{"gate.open":false},"text":"A rusty bolt holds the gate shut."}`. The one-element list remains valid. Keep `text` and other results beside the condition.

Apply the same rule to `if`, `visibleIf`, `givesLightIf` and `noisy`. Each object tests one fact. Every condition in a list must pass. Keep ordered lists of rules such as `requires` and the existing empty-list restrictions. Normalize the two inputs for evaluation while preserving the authored shape and exact paths in error messages and reference reports.

The shorter form changes neither game state nor play. Keep the file and save version. Check both forms, malformed objects, empty and nested lists, and recorded turns across the migrated games.
