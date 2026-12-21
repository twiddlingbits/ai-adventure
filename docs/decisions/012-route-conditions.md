# 012 · Visibility, passage and alternative items

[022](022-containers-and-effects.md) updates container actions and distinguishes spending a fare from storing an item in format 9.

See [021](021-blockers.md) for format 8 and the current refusal and reach syntax.

Accepted for Classic in Step 3E.1. [016](016-named-properties.md) renames route visibility to `visibleIf`. [015](015-authoring-rules.md) supersedes the format version and placement test syntax. Extends [010](010-visible-and-reachable.md).

A player can see a chained gangway and try to cross it. They cannot know about a secret stairway before finding the map. Hiding both exits made the engine unable to explain the chain. Separate definitions for each accepted fare also forced the writer to repeat a puzzle rule across the map and objectives.

## Decision

Format 3 uses `locations` for the map. At the top level `startingLocation` places the player. On an object it declares an initial position, which remains distinct from the current `location` after a drop. An object that starts in a container uses `inside` instead. A hint or quest targets a `location`, and supplies list the `locations` where they drain. The pre-release cutover rejects old files and starts a fresh run for incompatible saves.

Keep one map. A route's `if` list controls whether it is revealed. Its optional `requires` list checks passage when the route is attempted. The first unmet check supplies a public obstacle and stops the order. Do not expose the test, other side or unrevealed passage. A shared barrier can use the same condition in either direction.

The `stored` condition names a storage interaction. It is true when any item that interaction accepts is currently inside its target. A throw with a separate landing does not qualify. A reversible transfer or undo changes the answer without replaying history. Use a specific placement test when the identity of the item matters.

No new AI tool or client state is required. The public exit label marks a visible obstruction. The model gets the movement ID and public reason. The engine independently checks each attempted crossing, even when a prior observation suggested passage was possible.

## Verification

Run `node --test tests/classic/engine/ferry.test.ts tests/classic/crossing-recovery.test.mjs`. Check two different payments, an additional ingredient, a shared obstruction in darkness, disclosure of the chart shortcut, duplicate requests, undo and restoration. See the [comparison](../build-plans/03e1-classic-readiness/RESULTS.md).
