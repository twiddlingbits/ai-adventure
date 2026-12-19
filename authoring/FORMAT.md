# A first Classic adventure

Start with [The Kite Line](templates/starter.json). Take the kite, slide the bolt and go south. Now try leaving without the kite. You should reach the garden with the goal still open and a way back. Those two routes test the difference between opening a passage and finishing a story.

To adapt it, change the setting, rename the objects and write a different ending. Keep the IDs stable while revising prose. To change the rules, follow each reference to the object or room it names. Run `node --test engine/tests/cave.test.ts` from the project root with Node 24 to check the starter and the longer examples. The [loader](../engine/format/adventure.ts) checks references, fields and supported operations when you call `initialState`. A valid file still needs a playthrough. Adding a file never lists it on the website.

## What the player can discover

- Use `formatVersion` 2 and a positive `contentVersion`. Bump the latter for a revised adventure so the host can offer a fresh start. IDs begin with a lowercase letter and can include lowercase letters, digits, hyphens and underscores. Use distinct IDs within each collection. Route IDs only need to be unique within a room.
- Write a short `premise`, `voice`, initial objective and optional `duration`. Assume players may see the title, premise and duration before they begin. Save jokes and local sensory direction for optional `guidance` on a place, object or interaction. Guidance never unlocks anything.
- Start each room with a stable `description`. Add a `details` list. Every matching entry appears in order. A route names its destination with `to`. Its `label` and `aliases` should reveal only what a traveler can tell from this end. A conditional route uses `if`. For a two-way shortcut, check the same switch at both ends.
- An object's `initialDescription` disappears when it moves. Write `examination` for details that stay true and use `status` for changing evidence. The first matching status accompanies an examination. It also accompanies a portable object or one with an initial description in a lit room view. For a carried object, the first matching `inventory` text appears in parentheses. A fixed seat uses `seat` set to true.
- Put an exact inscription in `clue` on an object. Examining the object reveals it. An optional `fact` carries a related observation forward. A conditional `cue` draws attention once. For a clue earned another way, use a `discover` interaction. Keep hidden answers out of aliases, meanings, failure messages and guidance.

## What changes the world

A list of conditions requires every entry to hold. Add `"not": true` to invert a condition. For example, `{"switched":"gate","not":true}` describes the closed gate. Use `held` for possession, `near` for a reachable object, `inside` with `container` for storage, and `partial` or `complete` for a counter. The first matching entry in `objectives.when` replaces the starting goal.

Each interaction has a target, a short label, aliases, a meaning and a list of prerequisites called `requires`. A failed check returns its `otherwise` text and any separate `event`. The same checks work in a portable object's `take` list. An interaction normally appears only within reach. Supply `remote` only if the public verb should also work elsewhere and you have an appropriate refusal.

Use `known` when a rule requires evidence. An object ID checks what the player learned by inspecting its `clue` or `fact`. Prefix an interaction ID with `action:` to check its `discover` result. In the [archive test](../engine/tests/archive.test.ts), the charge requires both `{"known":"log"}` and `{"known":"action:listen"}`. Reading the log twice still leaves the name blank. Try the evidence in either order and rewind the second discovery. For the tram's incidental cue, `{"known":"box","not":true}` means the inscription is still unread.

| Effect | What to specify |
| --- | --- |
| `switch` | Give the target an initial boolean `switch`. Supply the new `value` and a `success` observation. A protected switch can require a `sequence` of 1–32 `short` or `long` beats plus `wrong` and `unclear` feedback. Test a changed order and an extra beat separately. |
| `discover` | Supply the exact `clue`. Test the invitation, the discovery and a rewind. |
| `store` | Name a portable `item` and supply `missing`, `rejected` and `success` text. Reserve `implicit` for exact phrases allowed to use an unnamed item. Containers cannot be nested. |
| `remove` | Name an item accepted by a matching storage interaction. Supply a `success` observation. Without this operation the transfer is permanent. |
| `advance` | Name a counter with a positive limit. Supply the `event` before its count, plus `progress` and `complete` observations. Set `repeat` to `stop`, or use `continue` with an `after` observation for later successes. |
| `finish` | Provide an `ending`. To win on arrival instead, give the destination room a `finish` with `if` conditions and an `ending`. |

## Testing a light source

A room with a `dark` description needs a local light source for its visual details. Give the source a `light` list of conditions that can be checked independently of visibility. An empty list means it always shines. A dropped light stays with its room. Use `touch` for a nonvisual way to find an object or hear a sound. In darkness, carried objects and routes back to visited rooms remain available.

Try dropping the lit lamp in [The Hollow That Answers](../adventures/catalog/the-hollow-that-answers/adventure.json), then returning to a familiar dark place. Compare the text, exits and accessible objects. In the [flashlight and chest fixtures](../engine/tests/lighting.ts), close the lid or remove the battery and verify the latch disappears. A previously learned fact about the latch can remain in memory.
