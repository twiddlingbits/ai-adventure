---
title: Format reference
order: 5
description: Required fields, conditions and effects in the current adventure format.
---

# Classic file reference

Follow the [tram walkthrough](TRAM.md) for a worked example or [trace one move](ENGINE.md) through the engine. This page describes the JSON accepted by the current engine. Examples are fragments unless marked as complete files.

## Start a file

A location is a place in your story, such as a garden, a path or a waiting room. Define those places in `locations`. The player’s `startingLocation` names where play begins. An object’s `startingLocation` names where it begins, or use `inside` when it starts in a container.

Use the [complete starter](templates/starter.json) as a skeleton. Delete unused optional fields. Keep required lists even if empty. Use double quotes, no comments and no trailing commas.

| Where | Required fields | Optional fields |
| --- | --- | --- |
| Top level | `formatVersion` 3, `contentVersion` positive integer, `id`, `title`, `mode` set to `"Classic"`, `premise`, `voice`, `startingLocation`, `objectives`, `locations`, `objects`, `counters`, `interactions` | `gameMasterName`, `duration`, `theme`, `hints`, `quest`, `encounter`, `banter` |
| Objectives | `start` and `won` as text, `when` as a list of details | None |
| Location | `id`, `name`, `description`, `details`, `routes` | `approach`, `departed`, `dark`, `finish`, `guidance` |
| Route | `id`, `to` (location ID), `label`, `aliases` | `if`, `requires` |
| Object | `id`, `name`, one starting location (`startingLocation` or `inside`), `aliases`, `examination` | `portable`, `container`, `initialDescription`, `status`, `inventory`, `switch`, `take`, `light`, `touch`, `supply`, `seat`, `possibility`, `cue`, `discovery`, `guidance` |
| Counter | `id`, positive integer `limit` | None |
| Interaction | `id`, `label`, `target` (object ID), `meaning`, `aliases`, `requires`, `effect` | `remote`, `guidance`, `cost` |

Use lists for locations, objects, counters, interactions, routes, aliases, requirements and hints.

A detail is an object like `{"if":[{"held":"kite"}],"text":"A ribbon trails behind you."}`. Without `if` it always applies. Use a list of details for `status`, `inventory`, `possibility` (questions about what can be done) and `objectives.when`. Put specific cases first. Only location details show *all* matches. A `cue` is one detail. Location `approach` describes the ways out. After a win, `departed` replaces changing scenery and the approach.

IDs are at most 64 characters. The ID `constructor` is invalid. Object IDs also exclude `here` and `unknown`. Aliases are strings of up to 80 characters. Most text fields allow 500 characters, guidance 220 and duration 40. Avoid empty strings. Use `voice` for reliable style. Put directions specific to earned evidence in the discovery’s `guidance`. Keep any essential rule in the effect or its conditions.

### Give the Game Master a name

Use the optional `gameMasterName` for the person telling the story. Use the required `voice` to describe how they sound. Both fields are at the top level.

```json
{
  "gameMasterName": "Kit",
  "voice": "Warm, brisk and observant. Enjoy the absurd side of customs paperwork, but let a good joke stand alone. Keep ordinary actions simple."
}
```

Choose a public name of up to 64 characters on one line, with no surrounding spaces. Without one, the narrator can answer to “Game Master.” A name gives the narrator no location, possessions or ability to help with a puzzle. Keep secrets out of both fields.

### Which writing reaches the live Game Master?

Use `voice` for the ongoing voice and `guidance` on a `discover` observation for how to reveal that particular clue. To establish a local sound, smell or obstacle, put it in the location description, a conditional detail or an action result. Only give the player evidence they can know now.

Some fields are accepted for other ways of running the game. You can leave them out of new live adventures.

| Field | Where it works |
| --- | --- |
| Location, object or interaction `guidance` | The separate narration step can use it. Ordinary live tool replies omit it. |
| Object `possibility` | The offline question handler can use the first matching detail when there is no current status. It is absent from the ordinary live briefing. |
| Top-level `banter` | A separate narration mode can use `{"voice":"Dry and distant","prefix":"A distant voice calls back"}` for a spoken aside. Ordinary live conversation uses `voice` and the optional `gameMasterName`. |

### Name actions and place objects

Do not create interactions named `look`, `examine`, `take`, `drop`, `move`, `sit`, `stand` or `wait`. These are built in. Objects start fixed in a location unless `portable` is true. Use `seat` only on fixed objects. Give a fixture an initial description or mention it in the location so the player can find it.

## Try the starter

Start with [The Kite Line](templates/starter.json). Take the kite, slide the bolt and go south. Now try leaving without the kite. You should reach the garden with the goal still open and a way back. Those two routes test the difference between opening a passage and finishing a story.

To adapt it, change the setting, rename the objects and write a different ending. Keep the IDs stable while revising prose. To change the rules, follow each reference to the object or location it names. Use `node scripts/try-adventure.mjs path/to/adventure.json "look"` from the repository root with Node 24. The path is relative to that root. The local runner checks references, fields and supported operations when the draft loads. A valid file still needs a playthrough. Check reachability yourself. A prize in a locked box needs an actual way to unlock it.

Use `--check-live --trace` after the file path to measure the opening briefing before each move. It uses the live builder with the local player name Tester, the next command and up to three recent exchanges. For the last scene it uses a sample `look`. No data leaves your machine.

A local win alone cannot tell you whether every scene fits a live request. The opening briefing, current command and recent exchanges share a 9,000-character limit after JSON encoding. Older exchanges can drop out and a large inventory can be abbreviated. If the required scene alone is too large, live play can fail. Test the busiest location with a full inventory, and avoid long descriptions that all apply at once. Adding a file never lists it on the website.

## What the player can discover

- Use `formatVersion` 3 and a positive `contentVersion`. Increase the latter when changing rules, IDs or placements that would invalidate saved progress. A voice edit alone can preserve existing saves. IDs begin with a lowercase letter and can include lowercase letters, digits, hyphens and underscores. Use distinct IDs within each collection. Route IDs only need to be unique within a location.
- Write a short `premise`, `voice`, initial objective and optional `duration`. Assume players may see the title, premise and duration before they begin. Put the sensory detail a player needs in the scene. Style guidance never unlocks anything.
- Optionally choose a built-in cover and matching play screen with `"theme": "lantern"` or `"theme": "railway"`. Omit it for the default. Graphics and styles come from the client. A change to this field alone needs no new content version.
- Start each location with a stable `description`. Add a `details` list. Every matching entry appears in order. A route names its destination with `to`. Its `label` and `aliases` should reveal only what a traveler can tell from this end. For a two-way obstruction, check the same fact at both ends.
- An object's `initialDescription` disappears when it moves. Write `examination` for details that stay true and use `status` for changing evidence. The first matching status accompanies an examination. In a lit location view, status appears for loose portable objects, containers and fixtures with an initial description. A container lists visible contents by name. Examine an item inside to get its changing status. Its initial description does not appear in the container list. For a carried object, the first matching `inventory` text appears in parentheses. A fixed seat uses `seat` set to true.
- A conditional `cue` draws attention to a detail once.

### What the player learns by examining an object

Use `examination` for what the player notices up close. Add `discovery` for information the player learns on examination and can recall later. The engine adds the discovery to the journal and includes it in future Game Master briefings. Examining the same object again reveals the information again without duplicating the journal entry.

```json
{
  "examination": "A greasy label is pasted onto the bottle.",
  "discovery": {
    "text": "Strength potion. One dose. Lift a ton before lunch!",
    "verbatim": true
  }
}
```

- **Preserve the meaning.** Supply `text` alone, for example `"discovery": {"text": "The brass token bears a tiny tram emblem."}`. The Game Master can put it in its own words. This is the default, equivalent to `"verbatim": false`.
- **Preserve the wording.** Set `"verbatim": true` when the player needs the exact text, including punctuation. The Game Master can write its own lead-in. If it omits or changes the quotation, the engine uses its own description with the original words.
- **Reveal several details together.** Use a list of discovery entries on the same object. They share one `known` condition. At most one entry can require an exact quotation. [The signal box](TRAM.md#3-find-the-inscription) combines an emblem with an inscription.

If the player must perform a different action, such as listening for an echo, use the [`discover` effect](#what-changes-the-world) on that interaction. Keep evidence out of public descriptions, aliases and guidance until the player can discover it.

### A chest and its contents

Give a fixed chest a location, an initial switch and a container policy. Give the jewel `inside` instead of a location. An ordinary switch interaction opens the lid and ordinary pickup takes a reachable jewel.

```json
{"id":"chest","name":"Chest","startingLocation":"shed","aliases":["lid"],"examination":"A hinged lid.","switch":false,"container":{"reveal":"open","access":"open"}}
```

```json
{"id":"ruby","name":"Ruby","inside":"chest","portable":true,"aliases":["jewel"],"examination":"A red jewel."}
```

With `reveal: "open"`, a closed opaque chest does not reveal its contents. With `access: "open"`, the player can take them only while it is open. A glass case can use `reveal: "always"` and `access: "never"` to show its contents while preventing pickup. Visibility and reach are separate. Do not repeat the contents in the location description or announce a secret in an action label. A player may remember an item seen earlier without being able to reach it now. A receipt records what happened in its turn. It does not make an old view the current scene after closing or undo.

For a one-time alarm, a switch effect can include `"firstUse":{"text":"An alarm sounds.","interrupt":true}`. It triggers once per interaction on the first successful change. It interrupts by default. Set `interrupt` to `false` to allow the next action. An interruption stops the remaining ordered actions. Try opening and taking in one order, then inspect the result before taking separately. Undo the opening and check that the alarm can sound again.

Use one level of storage. The container stays in its location. An item that starts inside cannot itself receive stored items. A transfer that can accept several items cannot include one that may be hidden in a container. Give such items separate interactions so the available choices never give away a secret.

For offline tests use separate commands such as `open chest`, `take ruby`, then `west`. The offline interpreter chooses its actions from the opening scene. In live play the Game Master sees the updated options after opening, so it can handle “open the chest and take the ruby” in a single turn.

## What changes the world

### Hide an exit or block a crossing?

Use a route’s `if` list to keep a way out secret until the player discovers it. In *The Night Ferry*, the service steps appear only after the player examines the chart. The route has `"if":[{"known":"chart"}]`. Until then the steps are absent from the player’s exits and the Game Master’s choices.

Use `requires` when a player can see a way through and can try it now. At the landing, a chain bars the gangway. The player sees east marked as blocked. Trying east explains the obstacle and stops the rest of the order.

```json
{
  "id": "east", "to": "deck", "label": "East onto the ferry",
  "aliases": ["east", "e", "gangway", "ferry"],
  "requires": [
    {"if": {"stored": "pay"}, "otherwise": "The chain bars the gangway."}
  ]
}
```

The test `{"stored":"pay"}` asks whether the ferryman currently holds **any** item accepted by the `pay` interaction. For example, set its effect’s `item` to `["pear","bun"]`. Add a third fare by defining the new object and adding its ID to that list. The crossing, objective and description can all use the same test. Keep the interaction’s `meaning` general, such as “Offer one snack as the fare,” so the wording stays accurate when the menu changes.

To refuse a second payment, put `{"if":{"stored":"pay","not":true},"otherwise":"The ferryman has already accepted a snack."}` in the interaction’s `requires` list. Undoing payment makes the crossing unavailable again. A `stored` test must name a `store` interaction with no `landing`. For one particular item, use `inside` and `container`.

A route can have both checks. Its `if` controls visibility first. Each entry in its `requires` list has one `if` test and an `otherwise` explanation. Route requirements do not accept an `event`. Write the explanation from this side of the crossing. The Game Master may see it before the player tries to cross.

### Combine checks

 A route, detail, objective, hint or location finish uses a list in `if`. A prerequisite inside `requires` or `take` contains **one condition** in `if` plus an explanation. To require two things, write two entries. First failure wins.

```json
{
  "requires": [
    {"if": {"held": "badge"}, "otherwise": "The reader needs a badge."},
    {"if": {"known": "action:listen"}, "otherwise": "The voiceprint is missing."}
  ]
}
```

A list of conditions requires every entry to hold. Add `"not": true` to invert a condition. For example, `{"switched":"gate","not":true}` describes the closed gate. Use `held` for possession, `near` for a reachable object (including a held item or accessible contents), `inside` with `container` for storage, and `partial` or `complete` for a counter. Partial means greater than zero and below the limit. Complete means at the limit. Use `{"inside":"cell","container":"radio"}` for storage and `{"held":"cell"}` for the same item in hand. The first matching entry in `objectives.when` replaces the starting goal.

**Offline vocabulary.** Use lowercase aliases. Include complete phrases for risky actions like `file report` or `send warning`. An exact multiword action alias takes priority over a generic transfer. The offline interpreter also recognizes many short verbs with a named target. Test false friends like “file taxes” and “press the wrong button”. For a radio with several controls, keep “press the transmit key” distinct from “press the power switch”. A list of every part of the radio as aliases of the radio cannot tell those parts apart. If two actions share a verb, prefer distinct full phrases for the offline checks. Test natural paraphrases separately with the live Game Master.

Each interaction has a target, a short label, aliases, a meaning and a list of prerequisites called `requires`. A failed check returns its `otherwise` text and any separate `event`. A portable object's `take` list uses the same conditions. Put the full explanation for a failed take in `otherwise`. Only interactions report a separate `event`. An interaction normally appears only within reach. Use `remote` for a refusal when the target is out of reach. It can make the verb recognizable elsewhere without allowing the effect. For example, `"remote":"There’s no fare box here."` explains a failed attempt. Keep the verb itself free of secrets.

Use `known` when a rule requires evidence. An object ID checks whether the player learned its `discovery` by examining it. Prefix an interaction ID with `action:` to check its `discover` result. For example, an archivist might need both `{"known":"log"}` and `{"known":"action:listen"}`. Reading the log twice cannot take the place of listening to the recording. Try the evidence in either order and rewind the second discovery. For the tram's incidental cue, `{"known":"box","not":true}` means the inscription is still unread.

| Effect | What to specify |
| --- | --- |
| `switch` | Give the target an initial boolean `switch`. Supply the new `value` and a `success` observation. A protected switch can require a `sequence` of 1–32 `short` or `long` beats plus `wrong` and `unclear` feedback. Test a changed order and an extra beat separately. |
| `discover` | Use `observation` for essential evidence with optional `guidance`, or `literal` for exact text. Choose one. Test discovery, repetition and rewind. |
| `store` | Name a portable `item` or a list of up to three distinct portable item IDs. Supply `missing`, `rejected` and `success` text. Always include `implicit`. List exact offline phrases that can leave the item unnamed, or use `[]` for none. Explain any default item in `meaning` for live play. Containers cannot be nested. If you offer multiple items, none may start inside or be storable in an object with a `container` policy. |
| `remove` | Name an item initially inside this target or accepted by a matching storage interaction. Supply a `success` observation. Use this for a distinct action such as ejecting a cell. Ordinary pickup already works inside a lit, open, accessible container. |
| `advance` | Name a counter with a positive limit. Supply the `event` before its count, plus `progress` and `complete` observations. Set `repeat` to `stop`, or use `continue` with an `after` observation for later successes. |
| `finish` | Provide an `ending` and optional positive integer `points`. To win on arrival instead, give the destination location a `finish` with `if` conditions and an `ending`. |
| `refill` | Target the source, name the `device` it supplies and describe `success`. An optional `amount` caps how much is added. With `once: true` the source starts with `switch: false` and becomes spent on successful use. It cannot have a supply of its own, a toggle or a reusable refill interaction. Use its switch to show an empty container. |
| `divert` | Direct attention to the encounter's distraction location. Target a fixed local feature in the home location. Include the destination in each full phrase and describe where the threat went in `success`. |

### Offering an item

In live play, an order can include the pickup the player would naturally make. For example, the player says “give the apple to the mule.” The Game Master can take the apple from the table and offer it, using the normal checks and costs for both actions. If the pickup fails, the offer stops. If the mule refuses after pickup, the apple stays in hand. Test both outcomes. The offline scripted interpreter needs the two actions spelled out.

A transfer gives the item to the interaction's target. The target can be a dog, a machine or a basket. Use `inside` to check who has it afterwards. If you need a different outcome for each offering, give each its own interaction.

```json
{
  "type": "store", "item": ["scraps", "ration"],
  "implicit": ["feed dog", "feed the dog"],
  "missing": "You have no food in hand.",
  "rejected": "The dog turns up its nose.",
  "success": "The dog eats one portion and waves you through."
}
```

An explicit offer needs that item. If the player names no item, the engine can use the only matching item in hand. With both foods in hand, an unspecified offer prompts a choice. For an interaction named `feed`, require `{"stored":"feed","not":true}` to prevent a second payment.

An alias identifies the action. A phrase in the effect’s `implicit` list lets the offline interpreter supply the item from the player’s bag or ask which one. In the ferry, try `pay ferryman` with a pear in hand. The shorter alias `pay` on its own lacks that permission.

By default the player must hold the item. For a single item, `"source": "reachable"` permits one continuous motion, such as lifting a pebble and tossing it into a bucket. Supply both item and target in the action. The normal pickup checks still apply. An encounter, running supply cost or side quest tied to the pickup can require a separate take. For any other independent risk or decision, leave out `source` and explain the obstacle in `missing`. A refused transfer leaves the object where it was.

### Where does the item land?

A `store` effect normally puts the item inside its target. A throw can instead have a `landing`. Give the throw its own interaction with a visible target. The Game Master must identify both the object and the target. Add `"landing":{"location":"ledge"}` to put the object on the floor of an existing location. Use `"landing":{"lost":true}` to remove it from reach. For an alternate way home, show a new objective when `{"lost":"token"}` holds.

If the token was the only fare and there is no way home, use this effect.

```json
{
  "type":"store", "item":"token", "implicit":[],
  "missing":"You need the token.", "rejected":"Keep that.",
  "success":"Your token disappears into the gorge.",
  "landing":{"lost":true,"defeat":{
    "if":[{"lost":"token"}],
    "text":"That was your only fare. The last tram leaves without you."
  }}
}
```

The engine checks the defeat conditions after the transfer and its costs. It cannot infer which items make your story unwinnable. Try the throw with a replacement available and again without one. Check recovery after defeat.

### A word or code opens a gate

Give the gate an inscription and an initial `switch` of `false`. Attach this effect to the interaction for offering an answer. Use a condition on the interaction and its hints so they apply only while the gate is closed.

```json
{
  "type":"switch", "value":true,
  "success":"The plaque glows and the gate opens.",
  "answer":{"mode":"concept","accepted":["river","stream"],
    "wrong":"The plaque stays dark. Try another answer.",
    "unclear":"Give the plaque one answer."}
}
```

The model passes the player's actual answer as a short span from their command. The engine checks it privately. Each accepted answer has up to 80 characters. Both modes ignore case and trim outside spaces. `concept` accepts 1–16 specified alternatives, ignores an initial English article and collapses repeated spaces. Include “brook” explicitly if it should count. `exact` accepts one spelling and keeps leading zeros. Try `0042` and `42`. Choose either an answer or a beat sequence for a single switch.

### A keypad you can test

Here is the complete interaction from *One Night at the Cat Cinema*. The fixed object `keypad` starts with `"switch": false`. A film poster gives the screening time as 00:15. Examining the keypad reveals four windows marked SHOWTIME (HHMM).

```json
{
  "id": "unlock",
  "label": "enter a code",
  "target": "keypad",
  "aliases": [
    "enter",
    "type",
    "answer"
  ],
  "meaning": "Enter a numerical code on the keypad.",
  "requires": [
    {
      "if": {
        "switched": "keypad",
        "not": true
      },
      "otherwise": "The keypad is already unlocked."
    }
  ],
  "effect": {
    "type": "switch",
    "value": true,
    "success": "The padlock blinks out. The start button glows.",
    "answer": {
      "mode": "exact",
      "accepted": [
        "0015"
      ],
      "wrong": "A sharp beep. Four empty digit windows blink beneath the word SHOWTIME.",
      "unclear": "The keypad needs a single code."
    }
  }
}
```

In the booth, try `enter 15`, then `enter 0015`, then repeat the correct code. Expect a reminder about the four windows, a green light and an already-unlocked reply. The alias `enter` lets the offline player supply just the digits after the verb. The lock accepts a correct guess even if the player skipped the poster. Require a discovery separately only when finding that evidence matters to the story.

## Three small effects

Each example replaces the `effect` field of an interaction. The surrounding interaction still supplies the target, prerequisites and action vocabulary.

**Insert a cell into a radio.** Target the radio. A second interaction targeting the same radio can use `{"type":"remove","item":"cell","success":"The cell is back in hand."}`. A third switches on the radio only if the cell is inside. Define what happens if a player tries to remove the cell while the radio is on.

```json
{
  "type":"store", "item":"cell", "implicit":[],
  "missing":"The cell is not in hand.", "rejected":"The slot takes a single cell.",
  "success":"The cell clicks into the radio."
}
```

**Count pulls.** Add `{"id":"pulls","limit":2}` to `counters`. Test zero, one, two and three pulls. For an interaction with alias `pull` on a chain, try `pull chain twice` for the count and final result. Start over and try `pull chain and pull chain` for two steps, including the intermediate observation. The offline interpreter expects the target for this verb. Avoid a required clue that appears only at the intermediate count. Gate a route with `"if":[{"complete":"pulls"}]`.

```json
{
  "type":"advance", "counter":"pulls", "event":"The chain rattles",
  "progress":"The bridge is halfway down.", "complete":"The bridge lands on the bank.",
  "repeat":"continue", "after":"The bridge stays down."
}
```

**Test a performance.** The target needs `"switch":false`. Ask for a complete sequence in one move. Keep the solution out of the meaning and aliases. A discovery can teach the rhythm without being required to perform it.

```json
{
  "type":"switch", "value":true, "success":"The latch opens.",
  "sequence":{"beats":["short","short","long"], "wrong":"A dull thud.", "unclear":"Which beats, in order?"}
}
```

## A guarded passage and an optional prize

Use the [expedition](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/catalog/the-hollow-that-answers/adventure.json) as a worked example. One optional `encounter` describes a threat at `home`, a location other than the starting location. Its `distraction` must be a different location. All fields in the example are required. A diversion moves it to `distraction`. Set `returnsOn` to an interaction with a fixed object elsewhere, such as lifting a crown off its pedestal. Give the player a perceivable sign of that return.

When the player enters the occupied location, the threat starts listening. Try these routes from a fresh save.

- Wait for cover, look around and move on. Free observations preserve cover. Another time-consuming action uses it up.
- While the threat is listening, trying to pass without cover raises an alert. Picking up a noisy item can also raise the alert immediately. An unsafe onward crossing while alert loses the game, even on the first try.
- Go back the way you came. A quiet retreat works. When the `noisy` conditions hold, even retreat is blocked. Give the player a way to silence the noise.

```json
{
  "home":"hall", "distraction":"yard", "returnsOn":"pull",
  "noisy":[{"held":"keys"}],
  "arrival":"The guard turns toward the jingle.", "alert":"One more exposed step and you will be caught.",
  "noise":"The keys rattle.", "wait":"A passing train masks the next crossing.",
  "return":"The guard returns to the hall.", "loss":"The guard catches you."
}
```

`noisy` must include a positive `held` condition. `returnsOn` names a physical interaction on a fixed object outside the home location. It cannot use `finish`, `discover` or `divert`. Write the first warning in `arrival`, the last warning in `alert`, and the defeat in `loss`. The `wait` observation explains what covers an immediate crossing. A held object can defeat that cover when all `noisy` conditions hold. Explain the problem in `noise` and test a way to quiet or drop it in darkness. Make the way back usable from both locations. The `arrival`, `noise` and `return` warnings interrupt by default. Use an object such as `"return": { "text": "The guards hurry back to the gallery.", "interrupt": false }` for news that can wait. The final `alert` always stops an order. Run `node scripts/check-orders.mjs local-expedition` to exercise the cave cases.

### Optional prize

For a treasure hunt, give the `finish` interaction or destination's `finish` positive `points`. Use an interaction for a deliberate ending at a place the player may visit many times.

An optional top-level `quest` names a `title`, an `objective`, the side `location` that starts it and a portable `item` there. The prize can start in the side location or inside a fixed container there with `access` set to `open`. Give the player a way to open it. A player sees the side objective on entry, so avoid naming concealed contents. Try “Find the missing cargo” and check what the player can see before and after opening the crate. Use a side location other than the starting location.

Supply bonus `points` and an alternate `ending`. Give the main ending points too. The player earns the bonus only by carrying that item when they win. Taking, dropping or changing focus never awards points. Keep the side location optional. Walking into it signifies pursuit.

Leaving without the prize pauses an active side quest. Try `pause side quest`, `resume side quest` and `abandon side quest` after entering. These change what the journal emphasizes. Re-entering the location or taking the prize activates the quest again. Check `goals` and `journal` before and after each step.

## Light, battery life and other limited supplies

A switchable object can have a `supply`. The player sees the remaining amount in the inventory and on examination. Add an empty message that makes sense both when the device runs out and when someone tries to start it empty. For example, a radio could have this field.

```json
{
  "supply": {
    "start": 8,
    "capacity": 8,
    "label": "charge",
    "locations": ["tunnel", "crossing"],
    "warnings": [{ "at": 2, "text": "Two bars of charge left.", "interrupt": false }],
    "empty": { "text": "The battery is flat.", "interrupt": true }
  }
}
```

Choose a positive integer capacity. Start between zero and capacity, with an empty device switched off. List at least one location and give the supply a label of up to 40 characters. Each warning needs a different positive whole number below capacity.

Put both the player and the powered device in the listed area for a step to drain one unit. The device must have been on at the start of the step. Switching it on spends nothing for that device. A normal switch-off action spends one last unit. Reaching zero switches it off. For travel, use the location reached. A device left behind there can keep running, but the player will not hear a remote warning. Supply warnings default to `interrupt: false`, including a plain string for `empty`. The example lets a player carry on at two bars and pauses when the battery dies.

Use `interrupt: true` to finish the triggering step, deliver the warning exactly and leave the next decision to the player. With `false`, the Game Master can describe the notice alongside later events. Losing the light, a blocked action, a need for clarification or an ending still stops the order. Try the same order under both settings and check the final gauge, the location and undo.

Successful physical actions and WAIT normally count. Reading, looking and asking for advice are free. Use `cost: 1` for a noisy discovery. A wrong answer or rhythm can cost a unit with `cost: 1`. To charge for a failed interaction prerequisite, set `cost: 1` on the interaction and give the requirement an `event`, for example `{"if":{"held":"badge"},"otherwise":"The door stays shut.","event":"The reader buzzes."}`. Without an event, the refusal costs nothing. Test the gauge before and after both attempts. A failed pickup prerequisite never charges the interaction cost. Use `cost: 0` to exempt an otherwise costly interaction. Refilling a running device takes effect before the step's cost. A refill never turns the switch on.

Compare the [cave lamp, flask and oil drum](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/catalog/the-hollow-that-answers/adventure.json). Try `node scripts/check-supplies.mjs` from the repository root. A partly filled lamp makes the last steps easy to test without playing an entire route.

## Hints the player controls

Each entry in the optional `hints` list needs an `id`, a public `topic` and three levels of help called `nudge`, `clue` and `solution`.

Group related advice under the same public `topic`. Use a separate ID for each situation. A topic has up to 40 characters, begins with a letter or digit and permits letters, digits, apostrophes, spaces and hyphens. Avoid the reserved names `solution`, `cancel` and `please`.

The first matching record per topic wins. Put a specific case before a general one. Set `location` to limit where help applies, `if` to test current facts and `attempt` to offer help after three blocked attempts at an interaction.

Players can request hints before the invitation. A third failure only draws attention to the topic. A success or new discovery breaks the streak.

```json
{
  "id": "after-reading",
  "topic": "signal",
  "location": "platform",
  "if": [{ "known": "box" }, { "partial": "calls" }],
  "attempt": "board",
  "nudge": "Compare the instructions with what you have done so far.",
  "clue": "The first ring counted. The fare is already paid.",
  "solution": "Ring the bell once more."
}
```

Ask for HINT, then HINT again. Check that the first answer invites a thought and the second gives useful evidence. Type `HINT CANCEL` to decline the offer or continue playing. Checking JOURNAL keeps the offer open. Only the exact command HINT SOLUTION confirms it. When several topics fit, type HINT followed by a topic. JOURNAL separates what the player discovered from advice they asked to see. Revealing a solution must never set a switch, grant knowledge required by a rule or take a turn for the player.

## Testing a light source

A location with a `dark` description needs a local light source for its visual details. Give the source a `light` list of conditions that can be checked independently of visibility. An empty list means it always shines. A dropped light stays with its location. Use `touch` for a nonvisual way to find an object or hear a sound. In darkness, carried objects and previously traveled routes remain usable. A route seen but never traveled can be remembered and still require light. Keep `near` out of `light` conditions. When two sources are present, extinguish one and verify the other still works.

Try dropping the lit lamp in [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/catalog/the-hollow-that-answers/adventure.json), then returning to a familiar dark place. Compare the text, exits and accessible objects. A stored flashlight cannot light a location by itself. To let light spill out of an open chest, give the chest a `light` condition that checks the lid is open, the flashlight is inside and the flashlight is switched on. Close the lid and verify which objects remain visible. A previously learned fact can remain in memory.
