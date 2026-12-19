# A first Classic adventure

Start with [The Kite Line](templates/starter.json). Take the kite, slide the bolt and go south. Now try leaving without the kite. You should reach the garden with the goal still open and a way back. Those two routes test the difference between opening a passage and finishing a story.

To adapt it, change the setting, rename the objects and write a different ending. Keep the IDs stable while revising prose. To change the rules, follow each reference to the object or room it names. Run `node --test engine/tests/cave.test.ts` from the project root with Node 24 to check the starter and the longer examples. The [loader](../engine/format/adventure.ts) checks references, fields and supported operations when you call `initialState`. A valid file still needs a playthrough. Adding a file never lists it on the website.

## What the player can discover

- Use `formatVersion` 2 and a positive `contentVersion`. Bump the latter for a revised adventure so the host can offer a fresh start. IDs begin with a lowercase letter and can include lowercase letters, digits, hyphens and underscores. Use distinct IDs within each collection. Route IDs only need to be unique within a room.
- Write a short `premise`, `voice`, initial objective and optional `duration`. Assume players may see the title, premise and duration before they begin. Save jokes and local sensory direction for optional `guidance` on a place, object or interaction. Guidance never unlocks anything.
- Optionally choose a built-in cover and matching play screen with `"theme": "lantern"` or `"theme": "railway"`. Omit it for the default. Graphics and styles come from the client. A change to this field alone needs no new content version.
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
| `refill` | Target the source, name the `device` it supplies and describe `success`. An optional `amount` caps how much is added. With `once: true` the source starts with `switch: false` and becomes spent on successful use. Use its switch to show an empty container. |
| `divert` | Direct attention to the encounter's distraction room. Target a fixed local feature in the home room. Include the destination in each full phrase and describe where the threat went in `success`. |

## A guarded passage and an optional prize

Use the [expedition](../adventures/catalog/the-hollow-that-answers/adventure.json) or [museum test](../engine/tests/encounter.test.ts) as a worked example. One optional `encounter` describes a threat at `home`. A diversion moves it to `distraction`. Set `returnsOn` to an interaction with a fixed object elsewhere, such as lifting a crown off its pedestal. Give the player a perceivable sign of that return.

Write the first warning in `arrival`, the last warning in `alert`, and the defeat in `loss`. The `wait` observation explains what covers an immediate crossing. A held object can defeat that cover when all `noisy` conditions hold. Explain the problem in `noise` and test a way to quiet or drop it in darkness. Make the way back usable from both rooms. The `arrival`, `noise` and `return` warnings interrupt by default. Use an object such as `"return": { "text": "The guards hurry back to the gallery.", "interrupt": false }` for news that can wait. The final `alert` always stops an order. Run `node scripts/check-orders.mjs local-expedition` to exercise the cave cases.

For a treasure hunt, give the destination's `finish` positive `points`. An optional top-level `quest` names a `title`, an `objective`, the side `room` that starts it and a portable `item` there. Supply bonus `points` and an alternate `ending`. The player earns the bonus only by carrying that item when they win. Taking, dropping or changing focus never awards points. Keep the side room optional. Walking into it signifies pursuit.

## Light, battery life and other limited supplies

A switchable object can have a `supply`. The player sees the remaining amount in the inventory and on examination. Add an empty message that makes sense both when the device runs out and when someone tries to start it empty. For example, a radio could have this field.

```json
{
  "supply": {
    "start": 8,
    "capacity": 8,
    "label": "charge",
    "rooms": ["tunnel", "crossing"],
    "warnings": [{ "at": 2, "text": "Two bars of charge left.", "interrupt": false }],
    "empty": { "text": "The battery is flat.", "interrupt": true }
  }
}
```

Put both the player and the powered device in the listed area for a step to drain one unit. For travel, use the room reached. A device left behind there can keep running, but the player will not hear a remote warning. Supply warnings default to `interrupt: false`, including a plain string for `empty`. The example lets a player carry on at two bars and pauses when the battery dies.

Use `interrupt: true` to finish the triggering step, deliver the warning exactly and leave the next decision to the player. With `false`, the Game Master can describe the notice alongside later events. Losing the light, a blocked action, a need for clarification or an ending still stops the order. Try the same order under both settings and check the final gauge, the location and undo.

Successful physical actions and WAIT normally count. Reading, looking and asking for advice are free. Use `cost: 1` on a noisy discovery or risky attempt that takes time even if it fails. Use `cost: 0` to exempt an otherwise costly interaction. Refilling a running device takes effect before the step's cost. A refill never turns the switch on.

Compare the [cave lamp, flask and oil drum](../adventures/catalog/the-hollow-that-answers/adventure.json). Try `node scripts/check-supplies.mjs` from the repository root. A partly filled lamp makes the last steps easy to test without playing an entire route.

## Hints the player controls

In the optional `hints` list, group related advice under the same public `topic`. Use a separate ID for each situation. The first matching record per topic wins. Put a specific case before a general one. Set `room` to limit where help applies, `if` to test current facts and `attempt` to offer help after three blocked attempts at an interaction. The invitation gives no advice until a player requests it.

```json
{
  "id": "after-reading",
  "topic": "signal",
  "room": "platform",
  "if": [{ "known": "box" }, { "partial": "calls" }],
  "attempt": "board",
  "nudge": "Compare the instructions with what you have done so far.",
  "clue": "The first ring counted. The fare is already paid.",
  "solution": "Ring the bell once more."
}
```

Ask for HINT, then HINT again. Check that the first answer invites a thought and the second gives useful evidence. HINT CANCEL declines the offer. Only HINT SOLUTION confirms it. When several topics fit, type HINT followed by a topic. JOURNAL separates what the player discovered from advice they asked to see. Revealing a solution must never set a switch, grant knowledge required by a rule or take a turn for the player.

## Testing a light source

A room with a `dark` description needs a local light source for its visual details. Give the source a `light` list of conditions that can be checked independently of visibility. An empty list means it always shines. A dropped light stays with its room. Use `touch` for a nonvisual way to find an object or hear a sound. In darkness, carried objects and routes back to visited rooms remain available.

Try dropping the lit lamp in [The Hollow That Answers](../adventures/catalog/the-hollow-that-answers/adventure.json), then returning to a familiar dark place. Compare the text, exits and accessible objects. In the [flashlight and chest fixtures](../engine/tests/lighting.ts), close the lid or remove the battery and verify the latch disappears. A previously learned fact about the latch can remain in memory.
