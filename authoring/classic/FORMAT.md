---
title: Classic JSON reference
order: 7
description: Look up the fields in adventure.json, which rules can use them, and how to check the result in a recorded test.
---

# Classic JSON reference

Use this page when you know what should happen in a Classic adventure and need to say it in `adventure.json`. For example, a locked door needs an object for the lock, a rule to unlock it and a route that checks the lock. All three can share the same fact, `door.locked`.

New to Classic? [Play and change a two-room puzzle](README.md) first. For a complete working file, open [The Kite Line](templates/starter.json). To see why the Game Master might make several calls in one turn, follow [how Classic handles a move](ENGINE.md) or [The Last Tram](TRAM.md).

## Find a rule

| What do you want to do? | Look up |
| --- | --- |
| Start a file or repair a draft | [Top-level fields](#the-adventure-file), [names and limits](#names-and-limits), [older formats](#update-an-older-draft) |
| Tell the player what matters | [Objectives](#objectives), [hints](#hints-the-player-controls), [narration](#where-does-the-game-master-see-guidance) |
| Draw the map | [Locations and routes](#locations-and-routes), [positions](#positions-within-a-location), [arrival](#a-consequence-on-arrival) |
| Place objects and clues | [Objects](#objects-and-evidence), [conditions and blockers](#conditions-details-and-refusals), [containers](#containers-landings-and-loss) |
| Add an action | [Interactions and effects](#what-changes-the-world), [conditional replies](#conditional-action-results), [multiple changes](#spending-an-item-and-recording-a-change) |
| Accept a puzzle answer | [Parameters](#action-parameters-and-puzzle-answers), [spoken words](#spoken-words), [offering an item](#offering-an-item) |
| Make something happen on its own | [Turn order](#before-the-next-prompt), [world rules and chance](#shared-rules-and-chance), [automatic transfers](#automatic-transfers), [reactions](#property-reactions) |
| Handle travel or a pursuer | [Movement checks](#checks-before-and-after-travel), [moving characters](#world-rules-after-movement), [guarded passage](#a-guarded-passage) |
| Track player abilities and resources | [Player](#a-player-and-their-properties), [integers and gauges](#integer-properties-and-public-progress), [light and sight](#light-and-automatic-changes) |
| Finish a story | [Endings](#endings), [scores and ranks](#a-running-score) |
| Verify an edit | [Recorded cases](#how-to-write-a-test-case), [expected results](#what-does-a-passing-case-prove), [reference reports](#review-a-change-by-id) |

Examples are JSON fragments unless linked as complete files. Use double quotes and omit comments and trailing commas. Keep required lists even when empty. Omit optional fields you do not use. Unknown fields are errors. After editing, run `ai-adventure check` and `ai-adventure test` from the folder containing `adventure.json`.

In the tables, **rules** means the game engine reads the value to decide what happens, **Game Master** means the value can help the storyteller interpret or narrate a turn, and **player** means the value can appear in the interface or story. Conditions and answers stay in the rules. The Game Master receives available choices and public results as play progresses.

## The adventure file

Use `formatVersion` **27**. The engine rejects earlier formats. [Update older drafts](#update-an-older-draft) before starting a fresh run. Keep the separate [test case](#how-to-write-a-test-case) `version` at 1.

`adventure.json` is the only file required for standalone play. Keep the story ID stable. Take a Lantern requires a [separate catalog listing](../PUBLISH.md#write-a-catalog-listing) for the menu description, difficulty and estimated time.

| Field | Type and default | Who uses it and why | Example |
| --- | --- | --- | --- |
| `formatVersion`, `mode` | Required number and text | Rules select the Classic format. | `"formatVersion":27, "mode":"Classic"` |
| `id`, `contentVersion` | Required ID and positive integer | Rules identify the adventure and match compatible saves to it. Increase the version when changing rules, IDs or placements in ways that invalidate saves. Starting the updated adventure replaces the previous incompatible run and its named saves. | `"id":"kite-line", "contentVersion":1` |
| `title`, `premise` | Required text | The menu shows the title. The premise opens the play transcript before the starting location and gives the Game Master story context. Keep it free of solutions. | `"title":"The Kite Line", "premise":"Bring a lost kite home."` |
| `gmVoice` | Required text | The Game Master uses it throughout play. | `"gmVoice":"Warm and brisk. Let the wind do most of the talking."` |
| `gameMasterName` | Optional text, no personal name by default | The Game Master can answer to this public name. Use a single line up to 64 characters with no surrounding spaces. | `"gameMasterName":"Kit"` |
| `theme` | Optional text. | Themes `"lantern"` and `"railway"` style the play screen. A menu cover alone still counts as text-only play. | `"theme":"railway"` |
| [`player`](#a-player-and-their-properties) | Optional record | Describe the player and define personal properties and status. | `"player":{"properties":{"strength":1}}` |
| [`world`](#shared-rules-and-chance) | Optional record | Track facts and events that belong to the whole adventure. | `"world":{"properties":{"bells":0}}` |
| [`scoring`](#a-running-score) | Optional record | Show a score and optional ranks during play and at any ending. | `"scoring":{"property":"player.score"}` |
| `startingLocation` | Required location ID | Rules put the player here at the beginning. | `"startingLocation":"dunes"` |
| `startingInventory` | Optional nonempty list of distinct portable object IDs | The player holds these items before opening rules run. They appear in list order ahead of other equipment. | `"startingInventory":["lamp","map"]` |
| `inventoryTakesStep` | Optional Boolean, false by default | Treat a standalone `I`, `INV` or `INVENTORY` command as one deliberate observation. The panel, questions and internal reads stay free. | `"inventoryTakesStep":true` |
| `verbatim` | Optional Boolean, false by default | Deliver the engine's resolved action replies directly, including authored events, refusals and endings. The Game Master still interprets commands and answers questions. | `"verbatim":true` |
| [`locations`](#locations-and-routes), [`objects`](#objects-and-evidence), [`interactions`](#what-changes-the-world) | Required lists of records | Define the map, objects and actions. Include the starting location. Both other lists may be empty. | `"interactions":[]` |
| [`encounter`](#a-guarded-passage) | Optional record | Give one fixture the power to guard a passage. Requires a matching capture ending. | `"objectId":"guard"` inside `encounter` |
| [`endings`](#endings) | Optional ordered list of records | The first matching ending wins at a check. Capture takes priority. State conditions can also end play during setup or at a turn boundary. | `"endings":[{"after":"board","outcome":"win","text":"The tram departs."}]` |
| [`objectives`](#objectives) | Required list of 1–9 goals | Player and Game Master see the main direction and any visible optional goals. | `"objectives":[{"id":"main","text":"Bring the kite to the garden","won":"Kite returned"}]` |

### Names and limits

- Start IDs with a lowercase letter, then use lowercase letters, digits, hyphens or underscores. Limit names to 64 characters. Property names, parameter names and keys in `world.lists` also allow uppercase letters after the first character. All reserve `constructor`.
- Use unique IDs within each list. Route IDs must be unique among the routes available at one location, including inherited routes. An interaction is identified by its [verb and optional target](#what-changes-the-world).
- Objects reserve `here`, `unknown`, `player` and `parameters`. A location declaring properties reserves `player`, `parameters` and every object ID. When the file defines `world`, both objects and locations with properties must leave `world` free. Keep `self` and `system` clear for [movement rules](#checks-before-and-after-travel). The engine supplies `player.carriedCount`.
- Use nonblank text. The default limit is 500 characters. Each alias allows 80, and `gmInputGuidance` and `gmNarrationGuidance` allow 220 each. Other exceptions appear beside their fields.
- Use numbers without quotes. A nonnegative safe integer is a whole number from 0 through 9,007,199,254,740,991. Positive integers start at 1.

## Objectives

Give each objective a unique `id` and nonempty public `text`. Exactly one is the main objective. Omit `optional` on that entry. Add up to eight others with `"optional":true`. The player and Game Master see the main direction and all visible optional goals in file order.

```json
{
  "objectives": [
    {
      "id": "main",
      "text": "Bring the sunstone home and sign the survey register",
      "won": "Sunstone recovered"
    },
    {
      "id": "cricket", "optional": true,
      "text": "Bring the silver cricket back to the survey hut.",
      "revealIf": {"at":"pool"},
      "completedIf": [{"at":"hut"},{"carrying":"cricket"}]
    }
  ]
}
```

**Main direction.** Give the player one stable purpose. Only the main objective can have `won`, the victory heading, which defaults to “Adventure complete”. Allow up to 500 characters per main text field. Show changing progress through ordinary observations and scene details. For example, when the player returns with the sunstone, the register can make the opportunity to sign clear without forcing the ending. Verify the observation on arrival, `LOOK`, resume and narration fallback.

For an optional objective test, use one [condition](#conditions-details-and-refusals) or a nonempty list of conditions. All must hold. Action parameters are unavailable here.

**Optional goals.** Use up to 200 characters per goal. Only optional goals use the following fields.

| Field | What the player sees |
| --- | --- |
| `visibleIf` | The goal appears only while the test holds. Use `{"at":"tower"}` for an opportunity that disappears on departure. |
| `revealIf` | Once the test holds, the goal stays in the journal. Visiting the pool and leaving in one order still reveals the cricket goal. |
| `completedIf` (required) | A visible goal shows as complete while the test holds. Dropping the cricket reopens the goal. Completion alone never reveals it. |

Choose at most one of `visibleIf` and `revealIf`. Omit both to show a goal from the start. For example, `{"id":"signal","optional":true,"text":"Light the beacon","completedIf":{"beacon.lit":true}}` follows a declared Boolean property.

The engine checks for discoveries at the start and after each action, including automatic changes. During play, each new lasting discovery gets one brief notice. Check `GOALS`, `JOURNAL` and the panel after leaving, undoing and restoring a save. Objectives never change pickup rules. [Endings](#endings) determine victory, defeat or a voluntary finish. A win can award fixed points, or [scoring](#a-running-score) can track a running total. An objective can also supply a private [`gmSolution` outline](#hints-the-player-controls) for help.

## Locations and routes

| Field | Type and default | Who uses it and why | Example |
| --- | --- | --- | --- |
| Location `id`, `name` | Required ID and text | Rules refer to the place by ID. Player and Game Master see its name. | `"id":"landing", "name":"Ferry Landing"` |
| `description`, `details` | Required text and optional list of details, empty by default | Player and Game Master see the stable description and all matching details, in order. | `"description":"Reeds crowd both sides of the dock.", "details":[{"text":"Mist drifts across the river."}]` |
| `exitDescription`, `afterWin` | Optional text, no added prose by default | Player and Game Master see `exitDescription` after the usual lit scene details. In a lit location after a win, `afterWin` replaces the details, object scenery and exit description while the stable description remains. | `"exitDescription":"The gangway leads east.", "afterWin":"The landing slips behind you."` |
| `routes` | Required list of route records | Rules use these paths out of this location. | `"routes":[]` |
| `properties`, `onPropertyChange` | Optional property map and reactions | A location can own Boolean or integer facts and react to their changes, using the same declarations and reaction rules as objects. | `"properties":{"leaking":true}` |
| [`parentLocation`, `parentObjects`, `dropsTo`](#positions-within-a-location) | Optional position settings | Share the parent’s scene, limit access to its objects or send dropped items to the parent. | `"parentLocation":"lair","parentObjects":"visibleOnly","dropsTo":"lair"` |
| [`dark`](#light-and-automatic-changes) | Optional text on a top-level location | Describes the place when the player cannot see. | `"dark":"You hear the drip of water."` |
| [`onEnter`](#a-consequence-on-arrival) | Optional nonempty list | Choose the first matching rule when entering this location. | `"onEnter":[{"effect":{"type":"set","property":"lamp.on","value":false},"text":"The wind snuffs the lamp."}]` |
| [`onTurnStart`, `onTurnStepEnd`, `onTurnEnd`](#before-the-next-prompt) | Optional nonempty lists | Choose the first eligible rule for this location in each phase. | `"onTurnEnd":[{"effect":{"type":"decrement","property":"air","amount":1}}]` |
| Route `id`, `to` | Required ID and destination location ID | Rules select the path from the current location and place the player at the destination. | `"id":"east", "to":"deck"` |
| Route `label`, `aliases` | Required text and list of text | The player sees the label. The Game Master sees it and the alternate names. Include each direction and abbreviation you want to work as a shortcut. | `"label":"East onto the ferry", "aliases":["east","e","gangway"]` |
| Route `visibleIf`, `blockers` | Optional condition or list of conditions and blocker list, both empty by default | Rules use `visibleIf` for whether the exit appears and `blockers` for whether a crossing is allowed. The player can see a blocked route and its obstacle when they try it. The Game Master can see the obstacle in light before they try. | `"visibleIf":{"known":"chart"}, "blockers":[{"if":{"ferryman.paid":false},"text":"The chain bars the gangway."}]` |
| Location or route [`gmNarrationGuidance`](#where-does-the-game-master-see-guidance) | Optional text | Suggest how to describe the location or crossing. | `"gmNarrationGuidance":"Let the footsteps echo."` |

**Direction shortcuts depend on aliases.** A bare `east` or `e` works locally when that exact alias matches one current route and no visible object shares it. A route ID or interaction verb by itself does not create a shortcut. Matching ignores case. The six directions are north, south, east, west, up and down, plus their first letters. A phrase like “go east” goes to the Game Master. In darkness the engine can also handle a bare direction with no match, so it can explain limited visibility.

In [The Night Ferry adventure](https://github.com/twiddlingbits/ai-adventure/blob/main/examples/classic/night-ferry/adventure.json), the chart reveals the service steps. The gangway, on the other hand, is visible before payment. An attempted crossing explains the chain and stops the rest of the order.

For a shared gate, give each side its own route and use the same blocking condition, for example `{"gate.open":false}`, on both routes. If only one side has a bolt, place the gate on that side and give it the alias `bolt`. Target the gate to change `gate.open`. Write the refusal from each side's point of view. Keep a hidden destination out of the route label and aliases until the route appears.

### A consequence on arrival

A location can declare a nonempty, ordered `onEnter` list. Each entry needs one property `effect` and public `text`. Use a fully qualified property, such as `lamp.on`. Choose `set` with a literal or random value, or `increment` or `decrement` with a positive numeric `amount`. An increment needs a declared maximum.

The optional `if` must contain at least one test. Optional `interrupt` defaults to false. The first matching entry runs for each newly entered layer, parent before position. The position sees changes made by its parent. An unchanged write still consumes its match silently. For example, a haunted room can put out a lamp.

```json
{
  "onEnter": [
    {
      "text": "A cold gust snuffs the lamp.",
      "if": {"lamp.on": true},
      "effect": {"type": "set", "property": "lamp.on", "value": false},
      "interrupt": true
    }
  ]
}
```

The `if` applies to **the whole rule inside the same braces**. If the lamp is already off, this rule prints nothing, changes nothing and interrupts nothing. A comma separates fields. Moving `text` before `if` or `effect` does not make it run earlier. The engine checks the condition before applying the rule. A list of conditions requires every one to hold. Use `anyOf` when one will do.

Array order can matter. Here the first matching `onEnter` entry wins. In [world rules after movement](#world-rules-after-movement), `firstMatch` chooses the first applicable alternative within a stage. Separate stages run in order and later stages see earlier changes.

Entry follows actual travel, including an automatic `movePlayer`. A blocked escape leaves you in place unless another rule moves you. If you fall instead, the landing site gets its entry check. Moving between positions in one location skips the shared parent. Initial placement, looking in place, restoring and replaying a saved result never trigger entry.

The engine applies entry changes before property reactions and endings. Entry can interrupt later actions, but it cannot move the player again or launch another action. Test first entry, returning, walking between positions, darkness, undo and retry.

### Positions within a location

A position is a location with `parentLocation` naming an existing top-level location. The parent supplies shared scenery, light, objects and routes. The position adds its own description, details, fixtures and routes. A position cannot have another position as its parent or override the parent’s darkness. Effective route IDs must be distinct. Write entry and return routes explicitly, as in the Tram waiting room.

```json
{
  "locations":[
    {"id":"waiting-room","name":"Waiting room","description":"A quiet waiting room.","routes":[
      {"id":"east","to":"platform","label":"East to platform","aliases":["east","e","platform","outside"]},
      {"id":"sit","to":"bench-seat","label":"Sit on the bench","aliases":["sit","sit down","sit on the bench"]}
    ]},
    {"id":"bench-seat","name":"Wooden bench","parentLocation":"waiting-room","description":"You're sitting on the wooden bench.","routes":[
      {"id":"stand","to":"waiting-room","label":"Stand up","aliases":["stand","get up"]}
    ]}
  ]
}
```

The bench remains an examinable object in the waiting room. `move` with `targetId:"sit"` enters the position. `move` with `targetId:"stand"` leaves it. While seated, the player can also take the parent's east route, subject to its own visibility and blockers. A failed route leaves the player in place. The player sees the combined surroundings without duplicate shared objects. A parent `at` condition, light, time scope or hazard applies in its positions. A child `at` condition is exact. Local fixtures and routes stay private to that position. Shared dark rooms follow the usual visibility and travel rules. Encounters use the parent map.

By default, dropped items retain their exact position and are reachable from the parent and its positions. The engine names the position beside the item. If you supply a fallback description, keep it true wherever the item might land. For example, “on the floor” would be misleading on the bench. You can omit the fallback and let the engine show the placement. An object initially placed in a position remains local to it. An authored `moveObject` location destination cannot name a position. Try sitting, dropping the token, standing and recovering it. Try east directly from the bench, a blocked route, darkness, undo and restore. For another story, check that a driver's controls do not appear outside the seat.

### A position that lasts one action

A bench shares the room’s objects. A high ledge can put them out of reach. In this excerpt from The Dragon's Small Lair the player can see the coins below, use a sword already in hand and reach an eye placed at the airborne position.

```json
{
  "id": "air",
  "parentLocation": "lair",
  "parentObjects": "visibleOnly",
  "dropsTo": "lair",
  "onTurnStepEnd": [{
    "effect": {"type":"movePlayer","to":"lair"},
    "text": "You hit the coins, roll and get to your feet with a few bruises.",
    "interrupt": true,
    "gmNarrationGuidance": "Describe the attempted action before the landing."
  }]
}
```

- `parentObjects: "visibleOnly"` lets the player see and examine objects outside their position in the shared scene. It prevents physical use, including taking items from a distant open container. A distant light can still shine. Touch cannot bridge the gap in darkness. Omit this field for shared reach.
- `dropsTo` must name the parent. Omit it for a local drop. Either setting can be used alone.

**Which move wins?** The engine checks step-end rules while the player is still at the origin. For a local move, only the exact position the player occupies can select it. A [world rule](#shared-rules-and-chance) can select a move anywhere. A successful jump off the ledge can spend the last tick there and still escape. The destination gets an entry check and no extra step.

| What the player tries in midair | What happens |
| --- | --- |
| Grab the gold below | The attempt fails and spends one step. The player falls. The Game Master may describe the landing in its own words. |
| Teleport away, if the author adds that spell | Successful travel replaces the fall. Its text and interruption disappear too. The engine does not search for another step-end rule. |
| Traverse a route back to the same position | Traversing a loop counts as travel and replaces the fall. It does not trigger entry again. |
| Strike the dragon’s eye with the sword | The strike succeeds, the player lands and the victory ends play before the dragon can retaliate. |

A `movePlayer` effect must name a top-level destination. Suppose a ferry automatically takes you from the dock to the island at step end. Trying to teleport to the dock while already on the dock leaves you in place. The automatic crossing still happens.

## Timing and world rules

### Before the next prompt

A **turn** is a command that produces at least one resolved action. Each such action is a **step**. “Look, take the wrench and wait” spends three steps in one turn. An automatic effect never spends another step. For the complete sequence of checks and their effect on play, see the [Full turn lifecycle](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/architecture/execution-lifecycle.md).

| When | What runs |
| --- | --- |
| Before the first command | Place the player without `onEnter`. Run `onTurnStart` once, apply reactions and check endings even if nothing changed. Show the opening facts. An ending here leaves no prompt. |
| During each action | Apply the action or its refusal. A requested crossing can face [a movement check](#checks-before-and-after-travel) before it succeeds. Run `onTurnStepEnd` at the origin, move once if appropriate, process entry, run `world.onStepResolved`, resolve property reactions and encounter events, then check endings. There is no writable `onTurnStepStart`. |
| After the last step, including an interrupted order | Run `onTurnEnd` once, then its reactions and ending check. If play continues, run `onTurnStart` once, then its reactions and ending check. Ask for the next command only if the game is still active. |

Any ending skips all later phases. Questions answered without acting, controls, internal lookups, clarifications and invalid calls spend no steps. A clarification after an action still closes the turn already in progress. Loading, undo, replaying a saved result and waiting for input never run the clock again.

**Which rules run together?** During `onTurnStart`, `onTurnStepEnd` and `onTurnEnd`, every eligible owner in that phase checks the same snapshot of the world. The engine applies the selected changes together. The separate [world rules after movement](#world-rules-after-movement) take a fresh snapshot for each stage.

| Owner | Selection in one phase | Allowed change |
| --- | --- | --- |
| World | All matching property and transfer rules, plus the first eligible player move. | A local or qualified `set`, `increment` or `decrement`. Use `onTurnStepEnd` for automatic travel and [object transfers](#automatic-transfers) at the origin. Use `onStepResolved` for transfers at the settled location. |
| Each location | First eligible rule, even offstage. A write that leaves a value unchanged uses up the match silently. | A `set`, `increment` or `decrement` on a local or qualified property. Give arithmetic an explicit numeric `amount`. Only `onTurnStepEnd` can also offer automatic travel. |
| Player and each active object | All matching arithmetic rules. | A fixed increment or decrement of the owner’s own integer property. |

Two rules cannot write the same property in one phase unless they are alternatives in a single location list. Different phases can change it. If a location’s first rule always subtracts one from an empty air supply, a second rule in that list never runs. A change from one unit to zero **does** count, even if the requested decrement was larger.

All three timing lists must be nonempty when supplied. Each entry takes an optional nonempty `if`. On objects and the player, give just the condition and an arithmetic `effect` on a local property. An object must be placed or carried directly for its own timer to run. Inside a container or offstage it pauses.

On the world and locations, use one `effect` with optional `text` and `gmNarrationGuidance`. Arithmetic requires a positive numeric `amount`. For a `set`, use a literal or [random value](#shared-rules-and-chance). A bare property name belongs to the rule’s owner. A qualified name such as `lamp.fuel` reaches another owner. Only `world.onTurnStepEnd` also permits a nonempty `effects` group in these phases.

Automatic travel needs `text`. So do `gmNarrationGuidance` and either value of `interrupt`. Of the three phases, only `onTurnStepEnd` allows `interrupt`, which defaults to false. Entry and property reactions can also interrupt. An interruption stops later actions after the current step has settled. An ending takes priority.

For example, here is the turn-start rule on the dragon’s lair.

```json
{
  "onTurnStart": [{
    "if": [{"dragon.awake":true},{"at":"lair"},{"notAt":"air"},{"notAt":"path"},{"notAt":"ledge"}],
    "effect": {"type":"set","property":"player.caught","value":true},
    "text": "The clatter of coins gives you away. A claw pins you against the hoard. The dragon bats you between its paws for a moment.",
    "gmNarrationGuidance": "Let the player think they survived the fall. Draw attention to the noise that betrays them. Play the dragon’s brief game of cat and mouse with dry humor before it swallows them."
  }]
}
```

Declare the two Boolean properties first. The first matching rule on that location applies one property effect. Property text is optional. If present, `gmNarrationGuidance` requires text. A changed value can trigger reactions and satisfy a state ending. This spends no extra step. In The Dragon's Small Lair, a loss ending tests `{"player.caught":true}`. Try grabbing the gold in midair. The grab fails, you land, and the dragon eats you before you can act again. Undo returns you to the air.

Location property rules run globally. In *The Dragon's Small Lair*, the rule above belongs to `lair`, but its explicit conditions keep the dragon from catching a player outside the lair or at its `air`, `path` and `ledge` positions. The dragon can be awake while you are beside its eye.

| Position when the prompt is prepared | Does the lair’s rule run? |
| --- | --- |
| On the ledge or in midair | The location checks its rule, but a `notAt` condition fails. |
| On the lair floor, dragon asleep | The engine checks the rule. Its condition fails. |
| On the lair floor, dragon awake | The claw pins you. The capture ending runs before you can type. |
| Anywhere after a winning strike | The game has ended. There is no next turn. |

The `{"at":"lair"}` test includes the ledge and midair, so the rule also excludes those positions. Put the countdown on the ledge and explicitly test `{"at":"ledge"}` to spend time only on actions taken there.

```json
{
  "id": "ledge",
  "properties": {"timeLeft": 0},
  "onTurnStepEnd": [
    {"if":{"at":"ledge"},"effect": {"type": "decrement", "property": "timeLeft", "amount": 1}}
  ]
}
```

The ledge owns the countdown. Its entry rule sets `ledge.timeLeft` to two. This excerpt omits the name, description, routes and entry rule. The jump spends a tick before travel. Put the following reaction on the ledge too. The engine checks who can hear the warning after travel, so it stays silent if the player has already jumped.

```json
{
  "onPropertyChange": [
    {
      "if": {"ledge.timeLeft": {"becomes": 1}},
      "text": "Its nostrils flare. One more heartbeat and it will have your scent."
    }
  ]
}
```

### Shared rules and chance

Use the optional top-level `world` record for facts and rules that apply across the adventure. Each field is optional.

| Field | What it does |
| --- | --- |
| `properties`, [`onPropertyChange`](#property-reactions) | Declare Boolean or integer facts and react when one changes. |
| [`onTurnStart`, `onTurnStepEnd`, `onTurnEnd`](#before-the-next-prompt) | Run all matching property rules in that phase. Step end also supports automatic travel and item transfers. |
| `lists` | A nonempty map of names to nonempty arrays of top-level room IDs. Repeated stops are useful in a sequence. For example, `"lists":{"rounds":["dunes","garden","garden"]}`. |
| [`onMoveAttempt`](#checks-before-and-after-travel) | Check requested travel before the player moves. |
| [`onStepResolved`](#world-rules-after-movement) | After travel and entry, run ordered stages for every resolved action. |

Put a deadline in `world` so that it follows the player everywhere. The following example assumes a top-level location called `shelter`. The bell rings on the third step. Even a successful escape spell cannot outrun it.

```json
{
  "world": {
    "properties": {"stepsLeft":{"initial":3,"max":3,"label":"steps left"}},
    "onTurnStepEnd": [
      {"effect":{"type":"decrement","property":"stepsLeft","amount":1}},
      {"if":{"world.stepsLeft":1},
       "effect":{"type":"movePlayer","to":"shelter","overrideRequestedMove":true},
       "text":"The bell rings. The watch sweeps you into the shelter.","interrupt":true}
    ]
  }
}
```

Both rules see one step left. The countdown reaches zero as the player moves. A world message is audible everywhere unless you restrict it with a condition. Use `at` to limit a rule to a particular room. Use an unlabelled property for a hidden clock. Use the name `world` only for the global record.

Within a phase the engine checks the world first, then locations, active objects and the player. For change reactions the order is world, objects, player and locations. Write a reaction under the owner of the property that changes. A world reaction can watch `{"world.stepsLeft":{"becomes":0}}` and set a local Boolean. There is no world entry hook.

**Which destination wins?** Skip a world move that would leave the player where they are. Select the first eligible world move, otherwise the local move. Successful requested travel wins unless that selected move sets `overrideRequestedMove` to true. A blocked request cannot prevent automatic travel. There is no second choice if the selected move loses. Only the winning move records travel, prints its travel details and runs entry. Use `interrupt` separately to stop later actions.

A spell still spends its charge if the bell wins. A successful spell can still trigger `after`. For any reward or line that depends on arriving, also check the actual destination with `at`. In `onSuccess`, follow the arrival line with a neutral fallback such as “The last charge fades.”

**Draw once and remember the result.** Use these values wherever a literal `set` assignment of the same type is allowed. Both endpoints of `rnd` must fit the declared property bounds.

```json
[
  {"type":"set","property":"world.die","value":{"rnd":[1,6]}},
  {"type":"set","property":"world.raining","value":{"brnd":20}}
]
```

Declare `die` as an integer that admits 1 through 6 and `raining` as a Boolean. Both endpoints of `rnd` are possible. Give `brnd` a whole percentage from 0 to 100. Zero always gives false and 100 always gives true. A roll can repeat the current value. It still advances the sequence. Unselected rules, rejected groups, score inquiries and scene reads never roll. Undo and restore put the sequence back. Repeating the same actions after undo repeats the rolls.

Conditions read stored results. To choose a route from a new roll, store it in the action and check it at step end. Two rules in the same timing phase still see the same old values. Player and object timers continue to use arithmetic only.

### Automatic transfers

Use a player interaction when the player chooses to throw an axe. If a dwarf throws it instead, use a rule in `world.onTurnStepEnd`. Define the axe as a portable object without a starting location. Declare `ambush` as a world Boolean. Once another action sets it, this rule puts the axe at the player's feet.

```json
{
  "if": {"world.ambush": true},
  "effects": [
    {"type": "moveObject", "objectId": "axe", "from": {"system":"offstage"}, "to": {"system":"here"}},
    {"type": "set", "property": "ambush", "value": false}
  ],
  "text": "An axe whistles past your ear and sticks in the ground.",
  "interrupt": true
}
```

**What makes the transfer automatic?** The hook runs it. An interaction runs when the player asks to do something. A world step-end rule runs after a resolved action. A step-resolution rule runs after movement and entry. They all use the same object placements.

**How do I tell a keyword from a room name?** Put the engine's keywords under `system` in object transfers. Use `location` for a room ID and `inside` for a container ID. `movePlayer.to` still takes a room ID directly.

| Example | Meaning |
| --- | --- |
| `"to":{"system":"here"}` | Put the item at the player's position when the rule runs. |
| `"to":{"location":"here"}` | Put it in the room whose ID is literally `here`. |
| `"to":{"inside":"bag"}` | Put the item in the bag. |
| `"from":{"system":"inventory"}` | Require direct possession. |
| `"from":{"system":"anyRoom"}` | Find a loose item in any room, including its starting room. Automatic sources only. |
| `"from":{"system":"offstage"}` | Create a fresh copy if none exists. |
| `"to":{"system":"offstage"}` | Remove the item from play. |

**Offstage means absent.** A portable object may start without a placement if an explicit transfer can issue it. A placed object can leave play and return the same way. Give a dispenser a fixed item ID. The source check stops it making a second live copy even when the first is hidden. Each replacement starts with its initial properties. Resetting them triggers no reactions. Subsequent timers run normally. Store a specific object in a room or container to keep its state.

When a portable container leaves play, its remaining contents go offstage too. Reissuing an empty basket does not reissue the swarm. Move anything you want to save in the same accepted group.

#### Transfer sources and destinations

Use exactly one key per placement. In the table, `inventory` means `{"system":"inventory"}`, `location` takes a top-level room ID and `inside` takes a container ID.

| Where the transfer runs | `from` | `to` |
| --- | --- | --- |
| Interaction, portable `moveObject` | Defaults to `inventory`. Also accepts `reachable` with an object parameter, `offstage` with a fixed ID, `location` or `inside`. | `inventory`, `here`, `offstage`, `location` or `inside` |
| World, portable `moveObject` | One required placement. Use `inventory`, `here`, `anyRoom`, `offstage`, `location` or `inside`. | Same portable destinations |
| World, portable `moveObjects` | A required list of distinct placements. Each uses `inventory`, `here`, `anyRoom` or `location`. | One shared portable destination |
| Interaction, fixture `moveObject` | Omit | A top-level `location` |
| [Resolved stage](#world-rules-after-movement), fixture `moveObject` | Omit | `location`, `here`, `offstage`, `sequence` with `index`, or `neighbor` with optional `avoid` and `routes` |

A portable item issued from `offstage` must enter play. A portable object that requires `take.into` cannot move directly into inventory. An automatic source of `here` checks the player’s exact position, including a ledge or bench. A fixture sent `here` goes to the enclosing room. Automatic transfers check the actual placement and capacity without requiring the player to see, reach or open the container.

An automatic move of a portable item requires an explicit source. A player interaction can omit the source for direct inventory. Use `effect` for one change or `effects` for several that must succeed together.

**Recall a loose item.** In the 350-point Cave, the final word of a chant sets a flag. This rule in `world.onStepResolved` brings the eggs back to their nest from wherever the player left them.

```json
{
  "if": {"world.recallEggs": true},
  "effect": {
    "type": "moveObject", "objectId": "eggs",
    "from": {"system": "anyRoom"}, "to": {"location": "r92"}
  }
}
```

`anyRoom` matches a portable item lying loose, even in a room the player has never visited. It skips inventory, container contents and offstage items. The Cave has separate rules for eggs the player carries or gave away. Use `anyRoom` only in `from` on an automatic transfer. It cannot be a destination or a source for a player interaction.

**Move a selection.** A thief might steal every loose treasure once the player carries at least one. The trigger decides whether to steal. The list decides what the thief can take. For a moving thief, put this rule in a stage guarded by `{"thief.location":{"system":"here"}}` in [world rules after movement](#world-rules-after-movement).

```json
{
  "if": {"anyOf": [{"carrying":"coin"}, {"carrying":"ruby"}]},
  "effect": {
    "type":"moveObjects", "objectIds":["coin","ruby"],
    "from":[{"system":"inventory"},{"system":"here"}], "to":{"location":"hideout"}
  },
  "text":"A hand darts out of the shadows and snatches the treasure.",
  "interrupt":true
}
```

Use `"except":[{"objectId":"ruby","if":{"at":"shrine"}}]` inside the effect to protect the ruby at the shrine. Each exclusion requires a different candidate ID and a nonempty ordinary condition. Omit `except` if the list would be empty. If that ruby alone should never trigger a theft there, also narrow the trigger.

**Merge two rooms.** The dragon guards two approaches to the same canyon. When it dies, this rule in `world.onTurnStepEnd` collects everything lying loose on either side. An author can add more treasures later without updating the rule.

```json
{
  "if": {"world.mergeCanyon": true},
  "effect": {
    "type": "moveObjects", "all": true,
    "from": [{"location": "r119"}, {"location": "r121"}],
    "to": {"location": "r120"}
  }
}
```

For `moveObjects`, choose exactly one of `"all": true` or a nonempty list of distinct IDs such as `"objectIds": ["lamp", "keys", "cage", "rod", "silver"]`. Both forms need at least one declared portable object. A ring in a bag stays in the bag, even if the whole bag moves. Fixed scenery stays put. Each selected candidate must be eligible for the destination, even if the item starts elsewhere. For a box that accepts only gems, list the gems explicitly.

Give `from` a nonempty array of distinct sources. An item qualifies if it matches any source. Combine named top-level rooms (`location`) with any of the system sources `here`, `inventory` and `anyRoom`. Use `inventory` explicitly to include directly held items. For a single required item, `moveObject` takes one source without array brackets and also accepts `inside` or `offstage`.

Two simultaneous rules cannot claim the same item from overlapping sources. For example, `anyRoom` includes both dragon rooms. The Cave merges rooms at step end and checks the recall flag after movement. Reset each flag independently so it clears even if nothing moved.

Check all placements together, including container capacity after departures. For each required transfer at least one item must actually change position. An empty selection, a missing required object or an impossible destination cancels that entire rule, including messages and rolls. Independent rules still run. Separate step-end rules may move the same item from mutually exclusive sources, such as its first appearance from offstage and its later removal from inventory. Within one rule, name each move subject and write each property only once.

### Checks before and after travel

Use `world.onMoveAttempt` to decide whether the requested trip can start. Use `world.onStepResolved` to respond to what actually happened, including a refusal. Omit unused lists. Each supplied list needs at least one entry.

| Test in `if` | Before travel | After the step’s travel and entry |
| --- | --- | --- |
| Ordinary [conditions](#conditions-details-and-refusals), including `anyOf` | Starting facts | Facts at the start of the current stage |
| `system.hasLight`, `system.canSee` | Is the origin lit? Can the player see? | Is the current room lit? Can the player see? |
| `system.destinationDark`, `system.canSeeDestination` | Would the destination be unlit? Could the player see there? | Unavailable |
| `system.traveled` | Unavailable | True for a completed route, even a loop, or an actual relocation |
| `system.action` | Unavailable | `in` or `notIn` with a nonempty array of distinct playable verbs, for example `{"system.action":{"in":["move","wait"]}}` |
| `system.targetId` | Unavailable | Test the current object with `in` or `notIn` and a nonempty list of distinct object IDs. Both tests fail for a route or an action without an object. Use `self` inside a subject loop. |
| `system.result` | Unavailable | Test the action ruling with `in` or `notIn` and a nonempty list of distinct results drawn from `succeeded`, `observed` and `blocked`. |
| `system.here` | Test the origin’s top-level room against a named list | Test the current top-level room against a named list, for example `{"system.here":{"notIn":"courtyard"}}` |
| `guard.location`, `guard.previousLocation` | Compare a fixture’s position with `{"system":"here"}`, `{"system":"offstage"}` or `{"system":"destination"}` | Compare with `here` or `offstage` |
| `count` | Test how many fixtures match before travel | Count them in the current stage |

Use true or false for the light, sight and travel flags. The projected view includes a lamp carried at the start. It cannot anticipate an arrival effect. See [the darkness policy](#light-and-automatic-changes) before adding a movement check.

Each `onMoveAttempt` entry accepts an optional `if`, optional `forEach` and a required `result`. Use `"blocked"` with required `text` or `"allowed"` without text. The first matching entry decides. With `forEach`, one matching fixture is enough. The rule cannot change game state. If no rule matches, the hook permits the trip. Hidden routes, ordinary blockers and encounter restrictions still apply. Automatic travel skips this hook.

### World rules after movement

Use `world.onStepResolved` when you need to know **where the player ended up**. A rule can make a guard walk, sound a bell or let a thief steal. It runs once per resolved action, including a blocked move or waiting. “Look, then go south” gives two steps. Menus and clarifications give none.

For a first example, add this guard to the starter game's `objects` and put the following `world` at the root. The guard goes from the dunes to the garden, stays a step, then leaves.

```json
{
  "id":"guard", "name":"Guard", "aliases":[], "examination":"A watchman in a straw hat.",
  "properties":{"stop":{"initial":0,"max":3}, "spotted":false}
}
```

```json
{
  "world": {
    "lists": { "rounds": ["dunes","garden","garden"] },
    "onStepResolved": [
      {
        "if": {"system.action":{"in":["move","wait"]}},
        "effects": [
          {"type":"moveObject","objectId":"guard","to":{"sequence":"rounds","index":"guard.stop"}},
          {"type":"increment","property":"guard.stop","amount":1}
        ]
      },
      {
        "if": [{"system.action":{"in":["move","wait"]}},{"guard.location":{"system":"here"}}],
        "firstMatch": [
          {
            "if":{"guard.previousLocation":{"system":"here"}},
            "effect":{"type":"set","property":"guard.spotted","value":{"brnd":20}},
            "text":"The guard peers at you."
          },
          {"text":"A guard walks in."}
        ]
      }
    ],
    "onMoveAttempt": [{
      "if":[{"guard.location":{"system":"here"}},{"guard.previousLocation":{"system":"destination"}}],
      "result":"blocked", "text":"The guard bars the way back."
    }]
  }
}
```

Open the gate and wait. The guard arrives at the dunes. Go south and the guard follows you into the garden. Try to go north. The guard blocks the retreat and gets a chance to spot you. Undo and repeat the blocked step. The same roll comes back. Waiting another step takes the guard out of play.

#### Choose a rule in each stage

After travel and entry, the engine runs the stages in file order. Each can have an optional nonempty `if` and an optional `forEach`.

- **One rule.** Put its result directly on the stage, as in the guard’s walk.
- **Alternatives.** Give the stage a nonempty `firstMatch` list. Each entry can have its own `if`. The first applicable entry supplies the result for that subject. A match ends only that choice. Omit the last entry’s condition for a fallback.
- **Several independent results.** Use separate stages. Later stages see earlier changes. Reactions and endings run once after the last stage.

A result needs `text`, one `effect`, a nonempty `effects` list, or text alongside either form of effect. Optional `interrupt` requires text and defaults to false. A matched message can run even when a property keeps its value. A failed transfer cancels its group. A stage can change properties, draw random assignments, move fixtures and transfer portable items. It cannot move the player or start a second step.

#### Share a rule or count fixtures

Give `forEach` or `count.objects` a nonempty list of distinct fixture IDs. Each must be nonportable, outside a container and have no storage of its own. Use `self` for the fixture being checked and `self.stop` for its property. A movable fixture needs a top-level starting room or a movement rule that places it. The special [encounter](#a-guarded-passage) fixture cannot move in a resolved stage.

- `"forEach":["guard","deputy"]` chooses a match for each subject against the same starting facts. All changes in that stage take effect together. Each subject can move only `self` and write only `self.` properties. Put portable transfers in a separate stage.
- `{"count":{"objects":["guard","deputy"],"if":{"self.location":{"system":"here"}},"atLeast":2}}` succeeds if both fixtures are here. The inner `if` filters the list. Give `atLeast` a positive integer up to the list length. Check higher thresholds first in a `firstMatch` list. Use `count` outside both `forEach` and other counts.

#### Choose a fixture destination

Positions compare top-level rooms. A fixture’s `previousLocation` records where it was before its first move this step. If it skips a step, its last recorded room stays the same. With no recorded room, `previousLocation` matches `{"system":"offstage"}`.

**Movement.** A fixture's `moveObject` omits `from`. Use `{"location":"dunes"}`, `{"system":"here"}` or `{"system":"offstage"}`. Withdrawing a fixture keeps its progress. A portable replacement follows the fresh-item rule instead.

- A `sequence` reads a named room list using `index`, the path to an integer property. Zero is the first stop. An index outside the list hides the fixture. To repeat a circuit, reset the index explicitly. Incrementing the counter in the same stage affects the next move.
- For wandering, use `"to":{"neighbor":"courtyard","avoid":"self.previousLocation"}` inside a shared rule. Put the permitted rooms in `world.lists.courtyard`. The engine takes distinct destinations from the room's outgoing routes, skipping the current room. Player-only obstacles don't restrict that list. An optional `"routes":{"dunes":["garden"]}` inside `to` replaces the candidates at the dunes before filtering. An empty row means stay put. When no neighbor is eligible, the guard keeps its previous room in memory. Avoid is optional. If the avoided room is the only way out, take it. Roll only when a choice remains. Keep neighbor moves and portable transfers in separate stages.
- Set `initiallyHidden:true` on a fixture with a starting room and a movement rule in `world.onStepResolved` to keep its starting position private. A neighbor move can use that room as its origin while the fixture is absent.

#### Decide whether the player can travel

The guard example tests two facts before a crossing. Is the guard here? Is the player heading back to the room the guard came from? Both must hold for the refusal. An earlier `{"if":{"carrying":"pass"},"result":"allowed"}` could let a player with a pass through. A refusal spends a step. Automatic travel can still happen.

The check cannot roll dice or change state. In the later `onStepResolved` stages, test `system.action` for the verb or `{"system.traveled":true}` for a completed crossing. A loop counts, as does automatic relocation. A blocked attempt alone leaves a travel counter unchanged. Put any counter updates in these later stages. An `interrupt` ends the remaining actions in a command once this step finishes. It leaves the other subjects and stages in this step free to run.

### Respond to a specific action

To sound a bell when the player examines the gate, give a stage all three tests. They describe this step even if an earlier stage moved the gate.

```json
{
  "if": [
    {"system.action":{"in":["examine"]}},
    {"system.targetId":{"in":["gate"]}},
    {"system.result":{"in":["observed"]}}
  ],
  "text": "A bell rings above the gate."
}
```

Examine a different object, then look around. Neither action should ring the bell. For a successful drop, check `drop` and `succeeded` instead. A refusal has result `blocked` even when its consequences end the adventure.

### A place that changes while you are away

A cabin loses air while the player is on the bridge. Here are the relevant fields on the cabin location. The leak has no location guard. Gasping requires the player to be in the cabin.

```json
{
  "id": "cabin",
  "properties": {
    "leaking": true,
    "air": {"initial": 10, "max": 10, "label": "oxygen"}
  },
  "onTurnStepEnd": [{
    "if": {"cabin.leaking": true},
    "effect": {"type": "decrement", "property": "air", "amount": 1},
    "text": "Air hisses through the seal."
  }],
  "onTurnStart": [{
    "if": [{"at": "cabin"}, {"cabin.air": 0}],
    "effect": {"type": "set", "property": "player.breathless", "value": true},
    "text": "You gasp for air."
  }]
}
```

Declare `breathless` as a Boolean on the player, initially false. The danger checks the **current** air level. If the air ran out while you were away, a test for `becomes` zero would miss your return. Decide how the player recovers or whether the danger ends the game.

A valve on the bridge can seal the leak with a qualified property name. Its action changes the cabin before that step's leak check.

```json
{
  "verb":"seal","targetId":"valve",
  "gmActionMeaning":"Seal the cabin from the bridge.",
  "effect":{"type":"set","property":"cabin.leaking","value":false},
  "onSuccess":"You close the valve."
}
```

Compare the cabin with a stream that gains one fish per command. These fields belong on the stream location.

```json
{
  "id": "stream",
  "properties": {"fish": {"initial": 0, "max": 8}},
  "onTurnEnd": [{
    "effect": {"type": "increment", "property": "fish", "amount": 1}
  }]
}
```

Try “look, take the wrench and wait” on the bridge. Three steps cost three units of air. One command adds one fish. The cabin's hiss and gauge stay private. Undo should restore both values. A question alone changes neither. A location selects **one rule per phase**. An unconditional property rule in that list leaves any later rule unused. An automatic move can be ineligible when the player is elsewhere.

### A player and their properties

The optional top-level `player` record describes personal abilities and facts. Store the player’s name in the session. The player cannot be an object target or an inventory item. All fields below are optional.

| Field | Meaning |
| --- | --- |
| `description`, `status` | The description and the first matching [detail](#conditions-details-and-refusals) in the status list appear in the scene and Game Master facts, even in darkness. |
| `properties`, [`onPropertyChange`](#property-reactions) | Personal Boolean or integer properties and reactions. The read-only `player.carriedCount` counts directly held items, excluding their contents. |
| [`canSeeInDarkIf`](#light-and-automatic-changes) | A condition or list that grants sight even without illumination. |
| [`onTurnStart`, `onTurnStepEnd`, `onTurnEnd`](#before-the-next-prompt) | Nonempty lists of arithmetic changes to the player’s own properties. |

```json
{
  "player": {
    "description": "You’re on your way to the river fair.",
    "properties": {"strength": 1},
    "status": [{"if":{"player.strength":{">=":2}},"text":"You feel strong enough to lift a boulder."}]
  }
}
```

A potion interaction can write `{"type":"set","property":"player.strength","value":2}` in the same `effects` list as `{"type":"set","property":"drunk","value":true}` on the bottle. Both changes are checked and committed together. A blocker can test `player.strength` independently of the bottle. `set` with a checked `valueFrom`, `increment` and `decrement` also accept an explicit player property. Unqualified writes still belong to the action target. Player timing and `onPropertyChange` rules follow the same timing as object rules. An active player step rule can require a separate pickup before a transfer.

Try drinking, dropping the bottle and lifting. The strength should remain while the bottle stays empty. Try a refused second drink, undo and retry. Check status in light and darkness, and confirm the player cannot be named as an object target.

## Objects and evidence

| Field | Type and default | Who uses it and why | Example |
| --- | --- | --- | --- |
| `id`, `name`, `aliases` | Required ID, text and list of text | Rules identify the object by ID. The player sees the name. The Game Master can use aliases for objects it knows about. | `"id":"kite", "name":"Red kite", "aliases":["kite","red sail"]` |
| `startingLocation` or `inside` | Usually one ID | Omit both for an item in `startingInventory`, a portable object issued from offstage or a fixture first placed by a step rule. | `"startingLocation":"dunes"` or `"inside":"chest"` |
| `initiallyHidden` | Optional. Use `true` or omit. | A fixture moved by `world.onStepResolved` can use a private starting location for its first neighbor move. | `"initiallyHidden":true` |
| `portable` | Optional Boolean, false by default | Rules allow pickup for portable objects. | `"portable":true` |
| `properties` | Optional map of property names to Boolean or integer declarations, empty by default | Rules track declared facts independently for each run. A name alone does not add a rule. | `"properties":{"open":false,"locked":true}` |
| `take` | Optional record with `into` and/or a `blockers` list | Rules check extra pickup restrictions. `into` names a particular carried container needed for pickup. Put each refusal in `text`. | `"take":{"into":"basket","blockers":[{"if":{"swarm.calm":false},"text":"The bees are too lively to gather."}]}` |
| `drop` | Optional record with a nonempty `blockers` list | Check an ordinary drop of a directly held item. The first match keeps it in hand, reports its text and applies any blocker effect. Throws and automatic transfers follow their own rules. | `"drop":{"blockers":[{"if":{"at":"tunnel"},"text":"You need the lamp here."}]}` |
| `descriptions`, `examination` | Optional nonempty list of details and required text | In light, the first matching description shows an object at its location. The examination appears on closer inspection. | `"descriptions":[{"if":{"at":"dunes"},"text":"A red kite flutters in the grass."},{"text":"A red kite lies here, its ribbon trailing loose."}], "examination":"The kite is patched with blue silk."` |
| `status`, `inventoryDescription` | Optional lists of details, no added text by default | The first matching status accompanies examination. It can also appear in lit scenery for containers, loose portable objects and fixtures with a matching description. The first matching inventory detail goes beside the carried item's name. | `"status":[{"if":{"gate.open":true},"text":"The bolt is drawn."}], "inventoryDescription":[{"text":"blue silk patch"}]` |
| `cue` | Optional single detail | The player gets this observation on the first examination that meets its conditions. | `"cue":{"if":{"gate.open":false},"text":"The bolt can slide sideways."}` |
| `discovery` | Optional nonempty list of records, no discovery by default | Examination reveals the evidence. The player can recall it in the journal and the Game Master can use it later. | `"discovery":[{"text":"Ring twice to depart.","verbatim":true}]` |
| [`container`](#containers-landings-and-loss) | Optional record | Define the lid, visibility, access, accepted objects, capacity and deposit message. | `"properties":{"open":false},"container":{}` |
| [`touch`, `givesLightIf`](#light-and-automatic-changes) | Optional text and optional condition or list | Give a tactile clue in the dark or define a source of light. | `"givesLightIf":{"lamp.on":true}` |
| [`onTurnStart`, `onTurnStepEnd`, `onTurnEnd`](#before-the-next-prompt) | Optional nonempty lists | Adjust a local integer property while this object is placed or carried. | `"onTurnStepEnd":[{"effect":{"type":"decrement","property":"fuel"}}]` |
| [`onPropertyChange`](#property-reactions) | Optional nonempty list | React when one of this object’s properties changes. | `"onPropertyChange":[{"if":{"gate.open":{"becomes":true}},"text":"A bell rings."}]` |
| [`gmNarrationGuidance`](#where-does-the-game-master-see-guidance) | Optional text | Tell the Game Master how to describe this object. | `"gmNarrationGuidance":"Emphasize the weight of the iron."` |

For `inside`, the item must be portable and its container must have a starting location. Containers cannot nest. For a portable item with neither placement, supply a `moveObject` rule with an explicit `offstage` source. For a fixture with neither placement, supply a move in [`world.onStepResolved`](#world-rules-after-movement).

An optional `descriptions` list must be nonempty. The first matching detail describes the visible object at its location. The kite example above uses the location to choose the line. An unconditional entry, including one with an empty `if`, can only come last. If no entry matches, a portable object gets the usual notice by name. A fixed object needs an introduction in the location description or a matching description of its own. Contents in a container are listed by name. Light and actual placement still determine what can be seen.

**What appears in This location?** In a visible room the panel lists nearby objects by name, with visible contents beside their container. It skips a fixture whose conditional descriptions have no match unless another visible detail such as the container’s contents makes it relevant. In darkness the list is empty. An object’s `touch` text can still help the player find it.

The player’s `INVENTORY` shows directly carried objects and their visible contents under the parent. In a crowded opening briefing, `inventoryComplete: false` means the object descriptions omit carried items and their visible contents. Their public IDs can still appear in the tool choices. The Game Master can inspect the inventory immediately. A new action result also refreshes the full briefing. Visible children in the briefing identify their parent with `inside`. Closed opaque containers do not reveal their contents.

Declare each property before a rule reads or writes it. Property names also allow lower camel case, such as `ringCount`. Dots separate an object from its property. `{"chest.locked":false}` checks a Boolean. An integer starts as a nonnegative safe integer or a record such as `{"initial":0,"min":0,"max":16,"threshold":4,"label":"fuel"}`. `min` defaults to zero. A declared `max` must exceed it and contains the initial value and any threshold. A threshold is a positive safe integer kept in the adventure. A `label` requires `max` and shows a public gauge. Unlabeled numbers stay private by default. Use a [set effect](#what-changes-the-world) to change a declared value. Add a blocker if a locked chest should refuse to open.

Openable containers use the Boolean property `open`. Lidless containers use `access:"always"` without an `open` property. Other names, including `on` and `spent`, have only the meaning your rules give them. For a lamp, author the fuel blocker, step rule and empty reaction explicitly. Test independent facts by unlocking a chest, opening it, closing it and checking it stays unlocked. Undo and restore the changes.

A discovery entry needs `text`. Optional `verbatim` defaults to false, so the Game Master can rephrase it while keeping its meaning. Set it to true when the player needs exact wording. The engine can supply the original quotation if the reply omits or changes it. Several discoveries on one object share its `known` check. Allow at most one exact quotation per object. A repeat examination can show the evidence again without adding another journal entry.

For a full pack at the start, list each directly held item once in `startingInventory`. Put the bag in that list and give its contents `"inside":"bag"`. An item that requires a carrier through `take.into` cannot start directly in hand.

## Conditions, details and refusals

**An `if` guards its whole rule.** A rule is the object inside one pair of braces. Writing `text` or `effect` before `if` makes no difference. Commas separate fields. Lists preserve order. For example, the engine tries blockers in order and stops at the first matching refusal.

Use a condition object for one check, such as `"if":{"gate.open":false}`. For several checks, use a list such as `"if":[{"carrying":"badge"},{"reader.on":true}]`. Every condition in the list must hold. The same choice applies to `visibleIf`, `givesLightIf` and `noisy`. Each condition object contains exactly one test. For a placement test, `item` and either `inside` or `notInside` together form one test. Put separate tests in separate objects. Name an object or location property by joining its owner ID and property name with a dot. Use `player` or `world` for a personal or global property, such as `{"player.strength":{">=":2}}` or `{"world.alarm":true}`. Compare Booleans with `true` or `false` and integers with a number or an operator.

| Positive and negative tests | Meaning | Examples |
| --- | --- | --- |
| Property `true` / `false` | The declared Boolean has that value. | `{"gate.open":true}`, `{"gate.open":false}` |
| `carrying` / `notCarrying` | The portable item is directly in inventory / is elsewhere, including inside a carried container, or is offstage. | `{"carrying":"kite"}`, `{"notCarrying":"kite"}` |
| `unmoved` / `moved` | The item has never left its original placement / has moved at least once. These tests require a portable object with `startingLocation`. | `{"unmoved":"token"}`, `{"moved":"token"}` |
| `offstage` / `notOffstage` | No copy of this portable item is in play / one exists somewhere in the world. | `{"offstage":"token"}`, `{"notOffstage":"token"}` |
| `at` / `notAt` | The player is at / is not at the named location. A parent check includes its positions, while a position check is exact. | `{"at":"garden"}`, `{"notAt":"garden"}` |
| `reachable` / `notReachable` | Can the player physically handle the object? Carried items count. In darkness, a loose object needs a `touch` description. Items inside a container need sight and access: an open lid for an openable container, or an accessible lidless container. | `{"reachable":"bell"}`, `{"notReachable":"bell"}` |
| `item` with `inside` / `notInside` | The item is inside / is not inside the named container or recipient. Declare that placement initially or allow it through a matching transfer. | `{"item":"cell","inside":"radio"}`, `{"item":"cell","notInside":"radio"}` |
| `known` / `notKnown` | Evidence has been discovered / has not been discovered. Use the object ID or prefix a discovery interaction verb with `action:`, as in `action:listen`. | `{"known":"chart"}`, `{"notKnown":"chart"}` |
| Integer equality | The integer property equals the specified nonnegative safe integer. | `{"bell.ringCount":1}` or `{"bell.ringCount":{"==":1}}` |
| Exact change | Use `becomes` in [automatic changes](#light-and-automatic-changes) or the writing action’s `onSuccess` to check that a Boolean or number changed to this value during one step. | `{"gate.open":{"becomes":true}}` |
| Read-only inventory count | Directly held items. A basket counts once, even with a swarm inside it. | `{"player.carriedCount":{">=":3}}` |
| Threshold crossing | In `onSuccess` only, a written integer goes from below the operand to that value or above it. Use a nonnegative integer, `"threshold"` or `"max"`. | `{"bell.ringCount":{"crosses":"threshold"}}` |
| Integer comparisons | One of `>`, `>=`, `<` or `<=` compares the current value to a nonnegative safe integer, its declared `"threshold"`, or its declared `"max"`. | `{"bell.ringCount":{">=":"threshold"}}` |
| `anyOf` | At least one of two or more single tests holds. | `{"anyOf":[{"item":"swarm","inside":"straw-hive"},{"item":"swarm","inside":"painted-hive"}]}` |

A list requires **all** its entries. Inside `anyOf`, **one** match is enough. This example shows a route only when you are in the courtyard and either have the key or find the gate broken.

```json
{"visibleIf":[{"at":"courtyard"},{"anyOf":[{"carrying":"key"},{"gate.broken":true}]}]}
```

Use `anyOf` when either condition should give exactly the same result. In *Telling the Bees*, `{"anyOf":[{"item":"swarm","inside":"straw-hive"},{"item":"swarm","inside":"painted-hive"}]}` can show the same objective for either occupied hive. Each alternative is a single test and nested groups are not allowed. Context restrictions still apply to every alternative. For example, light conditions cannot hide a reach check inside `anyOf`. Every `onPropertyChange` rule still needs a transition on every possible matching path.

`notCarrying` does not mean `offstage`. A dropped item or one inside a box is not being carried and can still be recovered. To describe a count strictly between zero and its threshold, use two conditions: `[{"bell.ringCount":{">":0}},{"bell.ringCount":{"<":"threshold"}}]`. Each comparison record takes exactly one operator. `crosses` is available only in a successful action result for a property that action writes. See [integer properties](#integer-properties-and-public-progress).

An omitted or empty route `visibleIf` imposes no restriction. For `givesLightIf` and `canSeeInDarkIf`, omission grants nothing and an empty list always succeeds. Neither supports `reachable` or `notReachable`. Objective tests, blockers, timing rules with an `if`, and ending tests must have at least one condition. The [encounter](#a-guarded-passage) `noisy` condition must require a carried item.

Validation and reference reports point to the shape you wrote. A missing verb is reported at `interactions[0].verb`. A reference report can point to `interactions[0].targetId`, while a target validation error can appear at `interactions.ring.targetId`. A single condition appears at its field path without an added list index.

Examining an object does not move it. Taking and dropping it, even in its original location, makes `moved` true. Undo restores the earlier placement and its description. Test both sides of each condition. For a gate, check closed, open, undo and restored states. For an item, check carried, dropped, stored and offstage. For a count, check zero, an intermediate value and the threshold. Run the existing winning and blocked cases after migration. A successful load alone does not establish that the puzzle is playable.

A **detail** has required `text` for the player and optional `if`, one condition or a list of conditions the rules check. All must hold. An omitted or empty list always matches. Use `{"if":{"carrying":"kite"},"text":"A ribbon trails behind you."}` in `details`. For status and inventory, put more specific entries first. The first match supplies the text.

**Show the same fact on closer inspection.** In a location’s `details` only, optional `about` names a fixed object in that location or its parent. The object cannot move in an interaction or a resolved stage. A lit examination of that object includes every matching line in order, alongside the object’s own status. For example, this yard detail shows up on arrival and when the player examines the hive.

```json
{"about":"straw-hive","if":{"straw-hive.draped":true},"text":"Black crepe hangs from the straw hive."}
```

Declare `draped` on the hive and set it when the cloth is draped. An interaction that removes the cloth can clear it again. The detail is public as soon as its conditions hold. Put evidence that requires a closer look in `discovery` instead. Use `status` for alternatives such as an occupied or empty hive. Both versions can use the same cloth detail.

The player can see a location detail without ever examining its subject. Check the scene once before and once after the change.

### Blockers

A **blocker** has a nonempty `if` condition or list and a refusal in `text`. `blockers` is an ordered list, even for one blocker. The first matching blocker stops the action and supplies its refusal. Only local interaction blockers may add `failureEvent` to describe what the player notices. A local interaction, pickup or route blocker may also apply one property consequence on a real rejected attempt. An effect uses a fully qualified property path. Use `set` with a literal or random value, or arithmetic with a positive numeric amount.

Here the badge and the reader's power are checked separately. The first matching refusal wins. The voiceprint is checked only when both earlier blockers do not match.

```json
{
  "blockers": [
    {"if":{"notCarrying":"badge"},"text":"You need the badge in hand.","failureEvent":"The latch stays shut."},
    {"if":{"reader.on":false},"text":"The reader has no power.","failureEvent":"The latch stays shut."},
    {"if":{"notKnown":"action:listen"},"text":"The voiceprint is missing."}
  ]
}
```

For example, pulling a press with its guide crooked spoils a sheet. Declare `guide.aligned` and a bounded integer `press.spoiled` first. A fixed increment needs a declared maximum.

```json
{"if":{"guide.aligned":false},"text":"Only the tail prints. The guide sits crooked.","effect":{"type":"increment","property":"press.spoiled","amount":1}}
```

The first matching blocker applies any declared consequence once, then stops the order. It does not run the action's success effect or an `after` ending for that verb. The step rule, reactions and state-based endings still follow. Every valid blocked attempt advances one step, even without a consequence. Looking is a separate action that advances a step, but it never applies this pull blocker. Previewing, clarification, a missing input, a misdirected call or an inaccessible target never apply the consequence. A pickup with a failure consequence needs a separate take before an implicit transfer. Try looking, pulling with the guide crooked, correcting it, pulling again and undoing. Confirm the sheet is spoiled only by the rejected pull.

A condition list inside a blocker means all its tests must hold to block. To require both A and B, use separate blockers for not A and not B. Test each missing fact alone and together. Check the first refusal and repeat after undo.

## What changes the world

An interaction gives the player a new action with a rule for what happens. Six verbs are reserved for built-in actions. They are `look`, `examine`, `take`, `drop`, `move` and `wait`. You can define `sit` and `stand` yourself or use ordinary routes to and from a position. See the [built-in actions](ENGINE.md) for their arguments.

When naming a targetless action, avoid these reserved control verbs.

`score`, `hint`, `help`, `inventory`, `inv`, `i`, `goals`, `journal`, `exits`, `save`, `restore`, `restart`, `undo`, `cancel`, `clarify`.

In a scored game, `score` is reserved even with a target. A targetless `quit` can provide an [authored ending](#a-running-score). A verb used without a target cannot also be used with one, including a generated container action.

| Field | Type and default | Who uses it and why | Example |
| --- | --- | --- | --- |
| `verb`, `targetId` | Required verb and optional object ID | Rules identify the action by its verb and apply it to the target object. The Game Master sends the same fields in a tool call. | `"verb":"unbolt", "targetId":"gate"` |
| `gmActionMeaning` | Required text | The Game Master sees this as `meaning` when the target is in reach. Describe which player requests fit the action. Keep private answers out of the meaning. A [named spell](#spoken-words) discloses its name to the model. | `"gmActionMeaning":"Play a sequence of short and long beats on the cue drum."` |
| `blockers`, `effect` or `effects` | Optional blocker list and one effect record or grouped effects unless an [ending](#endings) always follows this interaction | Rules test blockers in order before applying changes. Omit `blockers` when there are no extra checks. Do not mix `effect` and `effects`. | `"effect":{"type":"set","property":"open","value":true}, "onSuccess":"The bolt slides back."` |
| [`parameters`](#action-parameters-and-puzzle-answers) | Optional record | Declare one to eight named inputs for this action. | `"parameters":{"item":{"type":"object","required":true}}` |
| [`onSuccess`](#conditional-action-results) | Text or nonempty list of result branches | Required with ordinary changes. Omit for discoveries and ending-only actions. | `"onSuccess":"The gate swings open."` |
| [`gmNarrationGuidance`](#where-does-the-game-master-see-guidance) | Optional text | Suggest how to describe the result. | `"gmNarrationGuidance":"Let the clang echo."` |

**What if there is no object?** Omit `targetId` from both the definition and the tool call. Keep the verb unique across the adventure. For example, when the player says “I shout for help”, the Game Master calls `attempt_action` with `{"verb":"shout"}`. Declare `world.called` as false first.

```json
{
  "verb":"shout",
  "gmActionMeaning":"The player calls out for help.",
  "blockers":[{"if":{"world.called":true},"text":"You hear footsteps getting closer."}],
  "effect":{"type":"set","property":"world.called","value":true},
  "onSuccess":"A distant voice answers."
}
```

This action is available even in darkness. Qualify the property name and use blockers for any prerequisites. See [Spoken words](#spoken-words) for passwords and spells. An absent object on an ordinary targeted action does not turn it into a targetless action.

**Who reads each line?** In *Telling the Bees*, the same `put` verb targets either `straw-hive` or `painted-hive`, with `swarm` as the item. A request for “the hive” can leave two public options. The engine distinguishes those options using their public targets and asks which the player means. The player can answer by name or number. If options cannot be distinguished safely, the engine asks for a more specific action. It does not use hidden facts or Game Master instructions as choice labels.

The painted hive’s `gmActionMeaning` helps the Game Master recognize the action **before** a call. The action’s `onSuccess` supplies facts **after** success. Optional `gmNarrationGuidance` can suggest how to narrate those facts. The briefing calls the action meaning `meaning`.

An interaction is normally offered only within reach. A unique verb can have a lone `notReachable` check on its own target first in `blockers` to offer a public remote refusal. This first blocker cannot have `failureEvent` or a consequence effect. Later blockers apply only locally. Shared verbs do not offer remote variants or a verb-only remote shortcut. Remote availability never bypasses reach or reveals hidden contents. Test nearby, elsewhere and against a concealed target.

An object or route keeps its `id`. An interaction is identified by the pair `verb` and `targetId`, and multiple interactions may share a verb with distinct targets. A tool call uses that pair, never a qualified reference. An explicit target cannot fall through to another interaction. If the target is omitted, the engine uses the only public match or asks the player to clarify. A blocked but public target still counts as a candidate. Selecting a candidate does not authorize a transfer, movement or penalty the player did not request. Clarification spends no step. Test both names, a numbered selection, cancellation, reversed order, a wrong target and a concealed sibling.

Other rules refer to a unique verb by itself. If a verb is shared, qualify the specific interaction as `verb@targetId`, as in `"after":"put@straw-hive"`. Only a rule with a `discover` effect creates a discovery. For example, if listening at the well reveals a clue and `listen` has several targets, check `{"known":"action:listen@well"}`. The qualifier is a reference in the adventure file, not a verb sent to the tool. Use the same form where an ending, discovery or first use needs one interaction. Search references by the bare verb or the qualified form. Generated container actions are not authored event references.

These fragments share a verb. Give each its own `gmActionMeaning` and effect.

```json
{"verb":"open","targetId":"gate"}
```

```json
{"verb":"open","targetId":"chest"}
```

Interactions use `gmActionMeaning` to explain intent and have no aliases. Object and route aliases remain available. Keep secret targets, numbers and answers out of aliases, verb names and meanings. Use a neutral verb when the model must not know the answer. Distinct public objects, items or parameters help the player choose.

### Interaction effects

Each effect needs a `type` string. Use `onSuccess` beside `effect` or `effects` for transfers, assignments, adjustments and movement. Omit it for `discover` and for an interaction whose only result is an ending. Those supply their own text and reject `onSuccess`. Use a short sentence for a fixed result or [choose one of several results](#conditional-action-results). The rules apply the effect and the player and Game Master receive its public result. For automatic events, check the [timing rules](#before-the-next-prompt) and [resolved stages](#world-rules-after-movement).

| `type` | Fields, defaults and readers | Example |
| --- | --- | --- |
| `set` | For `property`, use a bare name on the target, or a qualified player, world or location property. Choose one of `value` (literal or [random](#shared-rules-and-chance)) and [`valueFrom`](#action-parameters-and-puzzle-answers) (a checked integer or Boolean input). A single set can also give a first-use warning. | `{"type":"set","property":"open","value":true}` |
| [`increment`](#integer-properties-and-public-progress) | Name the local or qualified integer `property`. Omit `amount` only on a single counted interaction. A fixed increment needs a declared maximum and either a positive integer or `"max"` to fill. | `{"type":"increment","property":"ringCount"}` |
| `decrement` | Name the local or qualified integer `property`. A positive `amount` defaults to 1. | `{"type":"decrement","property":"lamp.fuel","amount":2}` |
| `discover` | Required `text` becomes evidence in the journal and grants `known` for this action. Optional boolean `verbatim` defaults to false. Set it to true for an exact quotation. Use optional `gmNarrationGuidance` only when the Game Master may paraphrase the text. | `{"type":"discover","text":"The echo comes from the low arch.","gmNarrationGuidance":"Draw attention to the direction."}` or `{"type":"discover","text":"RING TWICE","verbatim":true}` |
| `moveObject` | Required `objectId` is a fixed object ID or an object parameter such as `parameters.item`. Required `to` is an author-chosen destination. Optional `from` controls the source. | `{"type":"moveObject","objectId":"token","to":{"system":"offstage"}}` |
| `movePlayer` | Give `to` a top-level location ID. Only [automatic travel](#shared-rules-and-chance) accepts `overrideRequestedMove`. | `{"type":"movePlayer","to":"cellar"}` |

**Which property can I change?** An interaction targeting the gate can set `"property":"open"` on that gate or use `"property":"world.alarm"`. To set an object’s property directly, make that object the target and omit its prefix. Arithmetic also accepts a qualified property on a different object. Use an explicit reach check when distance matters.

On a single `set`, optional `firstUse` has required `text` and optional `interrupt` (true by default). It warns once per interaction on its first success. Undo can restore that opportunity. Repeating a literal assignment already in effect gives no success observation. A fresh random draw can succeed even if it repeats the previous value.

Use [`moveObjects`](#automatic-transfers) only in automatic world rules. A player action can move several specific items by grouping `moveObject` effects.

### Move a fixture or the player

`moveObject` moves a portable object or a fixed fixture. Its author-chosen `to` is `{"location":"dock"}`, `{"inside":"chest"}`, `{"system":"inventory"}` or `{"system":"offstage"}`. Use `"to":{"system":"here"}` for a portable object that lands where the player acted, such as an axe thrown at a moving target. Fixture movement uses a location, for example `{"type":"moveObject","objectId":"guards","to":{"location":"dock"}}`. Fixed scenery can move remotely when the authored interaction allows it. A no-op fixture relocation can be harmless in a group with another change.

An authored portable-object move normally comes from direct inventory, not a carried container. Use `"from":{"system":"reachable"}` with an object parameter for direct handling of a loose object. The Game Master supplies the target and the loose object’s ID. Ordinary pickup checks still apply. Some pickup consequences require a separate take first. For explicit recovery, `"from":{"inside":"painted-hive"}` requires the actual placement and appropriate access. A location source can similarly be written `"from":{"location":"dock"}`. The engine checks sight, reach, pickup restrictions, access, capacity and acceptance. To issue a replacement, use a fixed object ID with `"from":{"system":"offstage"}`.

A chute or portal can send the player to a top-level location with `{"type":"movePlayer","to":"cellar"}`. This is different from moving an object and from the built-in `move` verb for a route. Arrival, step rules, light, objectives, danger and endings follow the travel rules. Only a traversed route records the path and its identifiable reverse. Test wrong targets, arrival, a repeat, blocked actions, undo and retry.

### Conditional action results

Use `onSuccess` to describe what the player can observe after the action succeeds. The engine has already applied the effects, encounter changes and step rules. Your text cannot change any of them. The Game Master receives the selected observation and can put it into the story’s voice. The engine adds any ending separately.

For a fixed result, write `"onSuccess": "The bolt slides back."` If the right description depends on what else is true, write a list. For example, suppose you open a gate while carrying a kite.

**Read from top to bottom. Use the first match and stop.**

```json
{
  "effect": {"type": "set", "property": "open", "value": true},
  "onSuccess": [
    {"if": {"carrying": "kite"}, "text": "The gate opens. The kite tugs at your wrist."},
    {"if": {"gate.open": true}, "text": "The gate swings open."},
    {"text": "The bolt slides back."}
  ]
}
```

Both tests are true. The player hears about the kite because that entry comes first. Put the more general gate test first and the kite line would never be selected. In this particular puzzle you could drop the second test and use its text as the fallback.

The order of **entries in the list** matters. The order of **fields within one entry** does not. Writing `{"text":"The gate swings open.","if":{"gate.open":true}}` tests the same condition.

End every result list with one plain `{"text":"…"}`. It means “otherwise.” Every earlier entry requires a nonempty `if`. Use a single condition or a list of conditions that must all hold. A failed attempt, clarification or unchanged single literal assignment gets no success observation. Discoveries and ending-only actions supply their own text.

### Spending an item and recording a change

Use `effects` instead of `effect` when one action makes several changes together. Each source is checked against the original state, and capacity against the resulting positions, before any change is committed. Two effects cannot move the same object, even through different parameters. Do not mix `effect` and `effects` or write a property twice.

A group accepts `set`, `movePlayer`, `moveObject` and fixed `increment` or `decrement`. Keep `discover`, increments driven by the requested count and `firstUse` out of lists. A list with one entry behaves like the same effect written alone. For example, moving to your current position refuses the action and stops the order. In a group with several entries, an unchanged position can stay in place while another change takes effect.

```json
{"verb":"insert-fare","targetId":"box","gmActionMeaning":"Offer an item to the slot.","parameters":{"item":{"type":"object","required":true,"gmInputGuidance":"Name the item offered."}},"blockers":[{"if":{"box.paid":true},"text":"You already paid."},{"if":{"parameters.item":{"!=":"token"}},"text":"The slot only takes a token."}],"effects":[{"type":"moveObject","objectId":"parameters.item","to":{"system":"offstage"}},{"type":"set","property":"paid","value":true}],"onSuccess":"The token drops out of reach and the bell clicks free."}
```

Declare `"paid":false` on the box. The box remembers the fare even if the player later gets a fresh token. Keep the reason for removal on the mechanism or the world. Check correct and wrong offers, empty hands, repeated payment and undo. The [Tram walkthrough](TRAM.md) shows the bell checking `box.paid`.

### Offering an item

Declare an object input with `"parameters":{"item":{"type":"object","required":true,"gmInputGuidance":"What is offered?"}}`. The Game Master supplies `{"verb":"pay","targetId":"ferryman","parameters":{"item":"pear"}}`. `targetId` is the recipient and `parameters.item` identifies the offered object. For several roles, declare separate object parameters such as `tool` and `surface`. For example, `{"parameters":{"tool":{"type":"object","required":true},"surface":{"type":"object","required":true}}}` lets a call name each role separately. Refer to them as `parameters.tool` and `parameters.surface`. Destinations are always fixed by the author, never selected by a parameter. Public guidance describes the requested input without disclosing private eligibility or solutions.

Optional `inferFromInventory` on the object parameter lists candidate portable IDs for an omitted input. One carried candidate is filled in, two or three produce a choice, and none produces the ordinary missing-item refusal. If the action also takes a literal answer (`source:"player"`), ambiguity prompts for the full action again. A numbered choice alone would lose the player's words. An explicitly offered wrong item is never silently replaced. Use parameter comparisons in blockers to reject it. Ordinary transfer checks handle an offered item that is not carried, so do not duplicate them for each accepted snack. Keep a `notCarrying` blocker when a separate story rule needs a specific possession. For direct handling of a loose object, supply both target and item explicitly. Test each snack, a visible but uncarried snack, an omitted item, a wrong offer, a paid ferry, two held snacks, repeated refusals and undo. The outcome must not invent a pickup or expose a hidden object.

### How a later rule checks a transfer

In *Telling the Bees*, the hives are fixed containers: the generated `put` deposits the swarm, so `{"item":"swarm","inside":"straw-hive"}` becomes true. This tracks the actual position instead of a separate record of an interaction. The hive’s deposit-only access accepts bees without granting ordinary retrieval. The swarm travels inside a carried basket. The painted hive has an authored recovery action that returns it to that basket after its placement and possession checks.

Placement does not grant sight or reach. If a line describes a ruby in an opaque chest, include both checks: `"if":[{"chest.open":true},{"item":"ruby","inside":"chest"}]`. In a case, check `{"positions":{"ruby":{"kind":"inside","container":"chest"}}}`. For a lasting payment fact, set a property such as `box.paid` instead of assuming the item remains inside.

## Optional mechanics

Each feature uses the same conditions and interactions. An adventure needs only the ones its story uses.

### Containers, landings and loss

A fixed or portable chest can hold a jewel. Opening the chest changes visibility and reach, while taking the jewel changes its position. This fixed chest starts with a portable jewel inside it.

```json
{"id":"chest","name":"Chest","startingLocation":"shed","aliases":["lid"],"examination":"A hinged lid.","properties":{"open":false},"container":{}}
```

```json
{"id":"ruby","name":"Ruby","inside":"chest","portable":true,"aliases":["jewel"],"examination":"A red jewel."}
```

| Field | Meaning |
| --- | --- |
| `reveal` | `"open"` by default, or `"always"` to show contents through glass. |
| `access` | `"open"` by default. With `"never"`, contents are sealed against player transfers. Both require a Boolean `properties.open`. For a lidless container choose `"always"` for deposit and retrieval or `"depositOnly"` for one-way storage. Omit `properties.open` and `reveal` on lidless containers. |
| `capacity` | Optional positive integer limiting the number of contents, including those initially inside. Omit for no count limit. |
| `accepts` | Optional nonempty list of distinct portable object IDs. Omit to accept any eligible portable item. No container can hold another container. |
| `onSuccess` | Optional deposit observation. Otherwise a generic observation is used. |

A hive can hold the swarm without giving the player a way to open it. Add this field to the hive object.

```json
{"container":{"access":"depositOnly","capacity":1,"accepts":["swarm"],"onSuccess":"The bees settle."}}
```

A portable basket needs no lid. A swarm that requires the basket names it in `take.into`. Any pickup blockers remain on the same record. These are object fragments, alongside their usual names, aliases, examinations and starting locations.

```json
{"id":"basket","portable":true,"container":{"access":"always","capacity":1,"accepts":["swarm"]}}
```

```json
{"id":"swarm","portable":true,"take":{"into":"basket","blockers":[{"if":{"swarm.calm":false},"text":"The bees are too lively to gather."}]}}
```

The player must carry an accessible basket that accepts the swarm and has room. Use a portable container with `access:"open"` or `access:"always"` and its ordinary deposit action available. Taking the swarm, or putting it into its designated basket, applies the same pickup blockers once and puts it inside. It never becomes a loose inventory item. Taking an ordinary jewel from an open box still puts the jewel directly in hand. A generated `put` can move a visible, reachable item directly from a held accessible container into another container. Other inventory effects and inference still require direct possession. The player cannot bypass pickup blockers with a direct put. A custom deposit rule conflicting with `take.into` is invalid. An authored recovery from the matching deposit-only hive can return the swarm to its designated basket without suppressing the basket’s normal put.

Try taking the swarm before and after calming it, with and without the basket. Drop and recover the loaded basket on each side of a passage, examine it, and transfer the swarm to each hive. In a case, check `{"positions":{"swarm":{"kind":"inside","container":"basket"}}}` and use both `{"carrying":"basket"}` and `{"item":"swarm","inside":"basket"}` to test a carried, loaded basket. Check that `{"carrying":"swarm"}` is false. Undo the transfer and test save and restore. Sending the basket offstage also removes its remaining contents. Move the swarm elsewhere in the same group to save it. A replacement basket starts empty. Nested containers and self-placement are never allowed.

For a portable jewelry box, add `"portable":true` to an ordinary openable chest and use a jewel inside it. Compare a closed opaque box with one that has `"reveal":"always"`: a visible jewel behind glass is not necessarily reachable. Take the box, open it, take the jewel, replace it, close it, drop it and undo. Check inventory, examination and the current scene at each stage. Hidden contents must not appear in public choices or focused inspection. Contents remain stored for timing even when visible.

The hive accepts only the swarm. To retrieve it from a `depositOnly` container, author an action targeting that container with a fixed item ID and an explicit `from` naming the container. Never publish a concealed item ID as a public parameter.

With the chest and ruby above and `"interactions":[]`, open the chest, take the ruby, put it back and close the lid. The generated put uses `{"verb":"put","targetId":"chest","parameters":{"item":"ruby"}}`. The engine derives contents from positions. An authored open or close verb for that target, or an action setting its lid in that direction, replaces the corresponding default. A custom put on that target replaces the default put. An authored move into a container normally suppresses its generated put, even under another verb or in a group, so a lock cannot be bypassed. The matching recovery into a designated pickup container is the exception described above. `access:"never"` suppresses the defaults. Containers cannot be nested. Test full and rejected deposits, visibility, recovery and undo.

### Where does the item land?

For this example, define a portable token and a fixed railing at the same location.

```json
{"verb":"throw-token","targetId":"railing","gmActionMeaning":"Throw the carried token over the railing.","effect":{"type":"moveObject","objectId":"token","to":{"system":"offstage"}},"onSuccess":"The token vanishes into the gorge."}
```

The Game Master requests the throw with this tool call.

```json
{"name":"attempt_action","arguments":{"verb":"throw-token","targetId":"railing"}}
```

The engine checks the target and possession before applying the move. If the token is on the ground, it remains there. After success, `{"offstage":"token"}` can trigger a separate defeat. To make the token retrievable instead, use `"to":{"location":"ledge"}` and provide a route to it. Test before and after pickup, the ending and undo.

### Endings

An ending answers two questions. What ends play, and what happens to the player? Put all the answers in one top-level `endings` list. You can omit the list while drafting.

Each entry needs an `outcome` of `win`, `lose` or `quit`, closing `text` and at least one trigger.

- Use `if` for a fact about the world. For example, `"if":{"troll.dead":true}` can win anywhere if the troll has a declared `dead` property. To require a location, add `at` to the list of checks. All must pass.
- Use `after` for an authored interaction the player successfully completed on this action. Give its verb, qualified with `@targetId` when shared. A blocked action does not satisfy it. A property-only group that changes nothing and draws no random value does not complete an action. Trying to board too early, or merely having the tram waiting, cannot satisfy `"after":"board"`. For an automatic container action, test its resulting property with `if` instead.
- Combine the two when the result of an action depends on what the player has done. The engine checks the resulting state after step rules and reactions. A state condition can end play after a blocked attempt, but `after` requires that interaction to succeed in this step. The first matching entry decides the outcome. The rest of the player's order stops immediately.

In *The Last Tram*, the player must still be at the platform with the tram ready. Boarding has no separate effect because its unconditional `after` ending supplies the entire result. Omit both `effect` and `onSuccess` here. Try boarding before the second ring, then again after the tram arrives.

```json
{
  "interactions": [{
    "verb": "board",
    "targetId": "tram",
    "gmActionMeaning": "Get aboard the tram.",
    "blockers": [
      {"if": {"notReachable": "tram"}, "text": "There is nothing you can board here."},
      {"if": {"bell.ringCount": {"<": "threshold"}}, "text": "The tram is still across the ravine."}
    ]
  }],
  "endings": [{"after": "board", "outcome": "win", "text": "The tram carries you home."}]
}
```

A loss can follow a lost item. It belongs in the same list, separate from the throw interaction.

```json
{"endings":[{"if":{"offstage":"token"},"outcome":"lose","text":"That was your only fare. The last tram leaves without you."}]}
```

Only wins can have `points`. Give the total as a positive integer. List the special case first. In the cave, the player must sign the register to finish. Signing with the cricket earns 15 points in all. Signing without it earns 10.

```json
{"endings":[
  {"after":"sign","if":{"carrying":"cricket"},"outcome":"win","points":15,"text":"You register both finds."},
  {"after":"sign","outcome":"win","points":10,"text":"You register the main find."}
]}
```

New evidence from an examination can end play immediately. A completed discovery counts for `after`. A blocked action cannot trigger its own `after` rule, but if it burns the last of your fuel, the resulting state can still match `if`. Looking around is an action and runs the step rules. Asking for help and restoring a save are controls and do not advance a step. [Capture](#a-guarded-passage) always ends in defeat, even if another condition also holds.

### A running score

Use `scoring` when the player can earn or lose points throughout play. Use fixed victory `points` for a story that scores only its finish. Choose one system.

```json
{
  "player":{"properties":{"score":{"initial":0,"max":20}}},
  "scoring":{"property":"player.score","ranks":[
    {"min":0,"title":"Visitor"},
    {"min":15,"title":"Explorer"}
  ]},
  "interactions":[{"verb":"quit","gmActionMeaning":"The player chooses to end this expedition."}],
  "endings":[{"after":"quit","outcome":"quit","text":"You sign out and return the lantern."}]
}
```

Set `scoring.property` to the path of a declared integer property. Its optional maximum supplies the total possible score. Optional `ranks` is a nonempty list. Give each rank a `min` within the property bounds and a nonblank `title` of up to 80 characters. List the minima in strictly increasing order. The player gets the title of the highest rank reached by the current score. Below the first minimum, there is no title. Change points with ordinary property effects. Test earning points twice, losing a rank and winning below the maximum.

`SCORE` asks for the current score for free, even in darkness. A scored adventure cannot also define a `score` interaction. In the example, `QUIT` is an authored action. It spends a step and ends the story without a win or loss. Without that interaction the browser shortcut returns to the menu. Check the score before and after a quit, a defeat and a victory.

### Integer properties and public progress

A property can count events on the object that owns them. In [The Last Tram](TRAM.md), the bell declares `"properties":{"ringCount":{"initial":0,"threshold":2}}`. In *Telling the Bees*, a hive can start `"knockCount":{"initial":0,"threshold":3}`. The threshold is shared by checks on that property, while the current count is saved with the object.

**Change the count.** The bell action uses `{"type":"increment","property":"ringCount"}`. For “ring twice” the Game Master calls `attempt_action` with `{"verb":"ring","targetId":"bell","parameters":{"count":2}}`. The engine checks the action and adds two. A blocked attempt adds nothing. An increment may instead name an explicit owner and property such as `bridge.pullCount`, allowing two levers to share progress. Authors choose the path. The model cannot choose a property path. Overflow is rejected without a partial change or step.

**Read the count.** The waiting room describes the arriving tram with this entry in `details`.

```json
{
  "if": {"bell.ringCount": {">=":"threshold"}},
  "text": "Outside, the last tram waits at the platform."
}
```

A direct number tests equality. Alternatively use one of `==`, `>`, `>=`, `<` or `<=` with a nonnegative safe integer, the property's own declared `"threshold"` or its declared `"max"`. Use a list for multiple checks. The comparison does not reveal the threshold to the player.

**Describe the arrival once.** The [conditional result](#conditional-action-results) selects the first matching entry. The first branch matches a crossing from below the threshold to the threshold or beyond it. It comes before `>=`, which is also true at the crossing and stays true on later rings.

```json
{
  "effect":{"type":"increment","property":"ringCount"},
  "onSuccess":[
    {"if":{"bell.ringCount":{"crosses":"threshold"}},"text":"The bell rings. The tram glides up to the platform and opens its doors."},
    {"if":{"bell.ringCount":{">=":"threshold"}},"text":"The bell rings. The tram stays at the platform. Its doors stay open."},
    {"text":"The bell rings. Across the gorge, the tram hasn't moved."}
  ]
}
```

`crosses` also accepts a nonnegative integer boundary. Use it only in the `onSuccess` of an action that writes that integer. It requires a value below the boundary before the action and at or above it afterward. A downward reset does not cross upward, but allows a later crossing. Repeats are allowed. To stop the bell once the tram arrives, add `{"if":{"bell.ringCount":{">=":"threshold"}},"text":"The bell cannot ring again."}` to `blockers`. Test the first ring, crossing in one action or an overshoot, a repeat, a blocked attempt and undo.

A single counted increment automatically supplies `parameters.count` as an integer with minimum 1 and default 1. Its public input guidance is “Number of repetitions of this action.” Do not declare or override this standard parameter. A successful counted increment exposes `performedCount`, the number of repetitions confirmed for that action. It defaults to one. A failed attempt has no successful count. A local property with a single incrementing action can also expose the running total as `observedCount`. The briefing withholds this for shared, remote, initially nonzero, settable or automatically changed progress. Fixed adjustments do not accept a model-selected count. Neither field reveals the private threshold.

**Set fixed values together.** A clock declares `"properties":{"hourHand":0,"minuteHand":0}`. This interaction sets both hands atomically. Its `onSuccess` can use `crosses` on a hand that actually changes.

```json
{
  "verb":"set-clock","targetId":"clock","gmActionMeaning":"Set the clock to ten thirty.",
  "effects":[{"type":"set","property":"hourHand","value":10},{"type":"set","property":"minuteHand","value":30}],
  "onSuccess":"The hands settle at ten thirty."
}
```

`set` uses a literal, a random draw or a checked parameter via `valueFrom`. An unqualified property belongs to the target. Use a qualified name for a player, world or location property, such as `player.strength`, `world.alarm` or `cabin.leaking`. Setting an integer to zero can reset it. A group can contain fixed or parameter-driven `set` effects, fixed arithmetic and compatible object or player movement. It cannot contain a counted increment. A declared parameter can supply a checked integer or Boolean. General arithmetic is not supported. Try both hands, a repeat that changes nothing, a reset and undo. Check that changing only the minute hand cannot claim an hour crossing.

### Action parameters and puzzle answers

An interaction may declare one to eight named `parameters`. Each declaration supplies a type. Object parameters always require `required:true`. For other types, choose either `required:true` or a valid `default`. A required input can have private `missing` text for a clarification. A default cannot also have `required` or `missing`. Optional `gmInputGuidance` is public. Explain what the player means rather than exposing an answer. Parameter names use property-style spelling. The engine reserves `parameters` for action inputs. Use another name for an object ID.

| Type | Constraints and examples |
| --- | --- |
| `string` | Up to 80 characters. An optional public `enum` has 1–16 unique values. For a literal puzzle answer use `source:"player"`, no enum or default, and require the input. The model must copy a whole word or phrase from the command with case intact. The engine then compares answers after Unicode NFC normalization, trimming and lowercasing, even for the default `match:"exact"`. `match:"concept"` also removes a leading *a*, *an* or *the* and collapses repeated spaces. |
| `object` | A public object ID. Set `required:true`. An optional private `inferFromInventory` list names one to three portable candidates for an omitted input. An explicit choice always stands. |
| `integer` | A nonnegative safe integer. Optional `min` and `max` are inclusive. |
| `boolean` | A true or false value. |
| `array` | One to 32 ordered choices, declared with `items:{"type":"string","enum":[...]}`. Give the enum 1–16 unique nonblank strings of up to 80 characters each. The player can repeat choices. Order and repetitions matter. |

**Where the values go.** Test `parameters.name` in the interaction’s blockers or conditional `onSuccess`. Use an object input as `moveObject.objectId`, or copy a Boolean or integer with `valueFrom`. Inputs last one action.

| Test | Which parameter types accept it? |
| --- | --- |
| Direct equality or `!=` | All. Arrays compare the whole ordered sequence. |
| `==` | Integer and object only. |
| `in` or `notIn` | Any scalar with a list of 1–16 allowed alternatives. |
| `>`, `>=`, `<`, `<=` | Integer against a nonnegative integer. |

Use only one operator per comparison. Property tests have [different operators](#conditions-details-and-refusals).

A player can supply a code in their own words. The Game Master copies the code into `parameters.answer`, including leading zeroes. The private blocker tests it. This example uses the cinema's keypad and its `unlocked` Boolean.

```json
{
  "verb": "unlock",
  "targetId": "keypad",
  "gmActionMeaning": "Enter a numerical code on the keypad.",
  "parameters": {
    "answer": {
      "type": "string",
      "source": "player",
      "required": true,
      "gmInputGuidance": "Copy the code as entered, including leading zeros.",
      "missing": "The keypad needs a single code."
    }
  },
  "blockers": [
    {
      "if": {
        "keypad.unlocked": true
      },
      "text": "The keypad is already unlocked."
    },
    {
      "if": {
        "parameters.answer": {
          "!=": "0015"
        }
      },
      "text": "A sharp beep. Four empty digit windows blink beneath the word SHOWTIME."
    }
  ],
  "effect": {
    "type": "set",
    "property": "unlocked",
    "value": true
  },
  "onSuccess": "The padlock blinks out. The start button glows."
}
```

The tool call nests the value, for example `{"verb":"unlock","targetId":"keypad","parameters":{"answer":"0015"}}`. The engine checks target and reach, verifies that the literal answer came from the current player input, and then checks the blocker. A missing answer asks for clarification. An incorrect answer is a refusal. A malformed call needs correction. A question or bluff must not supply the code. The tool schema presents `gmInputGuidance` as a public description. Keep secret solutions in blockers, not input guidance or public enums. Only the appropriate refusal is revealed after an attempt.

An ordered rhythm can use an array of public `short` and `long` choices with a private `!=` blocker. The briefing lists each available action’s `parameterNames`. The standard tool schema describes the public inputs, including guidance under its `description` field. When interactions use the same input name, give it the same type in each. The tool combines their public ranges or choices, identifies the instructions for each action and target, and checks the selected pair’s limits. Availability checks use independent state blockers before the player supplies input. Test `15`, `0015`, a missing answer and a repeat, then try a wrong rhythm order and an extra beat. Check the actual calls, refusals and undo. If any container generates a `put` action, keep `item` typed as an object across the adventure.

A **parameter** is input for one action. A **property** is part of the saved adventure state and remains until an action or rule changes it, or the player undoes or restores. For example, `parameters.hour` is supplied for one attempt to set the clock. After a successful `valueFrom` write, `clock.hour` retains that value for later actions. A later call does not inherit the earlier parameter.

A declared integer or Boolean can be copied to a target property with `valueFrom`. Its entire declared range must fit the property's bounds. Give the clock `"properties":{"hour":{"initial":0,"max":23},"minute":{"initial":0,"max":59}}`, then validate both hands before either changes.

```json
{
  "verb":"set-clock","targetId":"clock","gmActionMeaning":"Set the clock hands to the requested time.",
  "parameters":{
    "hour":{"type":"integer","min":0,"max":23,"required":true,"gmInputGuidance":"Hour in 24-hour time."},
    "minute":{"type":"integer","min":0,"max":59,"default":0,"gmInputGuidance":"Minute on the clock."}
  },
  "effects":[{"type":"set","property":"hour","valueFrom":"parameters.hour"},{"type":"set","property":"minute","valueFrom":"parameters.minute"}],
  "onSuccess":"You set the clock."
}
```

**What does the model see?** The engine lists the inputs for this verb in the briefing. This excerpt leaves out the other scene facts.

```json
{"verb":"set-clock","targetId":"clock","parameterNames":["hour","minute"]}
```

The backend puts the author’s `gmInputGuidance` (up to 220 characters) in the tool schema’s standard `description` field. The model sees it alongside the type and limits when selecting a value. Here is the hour field in the OpenAI schema. The backend adds “Required.” because the author marked the hour as required. If several verbs share an input name, it labels their instructions by verb.

```json
{"hour":{"type":"integer","minimum":0,"maximum":23,"description":"Hour in 24-hour time. Required."}}
```

For “Set the clock to a quarter past three in the afternoon,” the model can now call the tool with both numbers.

```json
{
  "name": "attempt_action",
  "arguments": {
    "verb": "set-clock",
    "targetId": "clock",
    "parameters": {"hour": 15, "minute": 15}
  }
}
```

| Value | Before the call | During the action | After success |
| --- | --- | --- | --- |
| `parameters.hour` | Absent | 15, the requested hour | Discarded |
| `clock.hour` | 0, the starting hour | 0 until the effects run | 15, saved by `valueFrom` |

If the action is blocked, the clock keeps its old time. The next action has its own inputs.

Try “3:15 PM”, a missing hour, an out-of-range value and undo. After success, check `clock.hour` is `15`. On a later call, confirm that the hour must be supplied again. Undo restores the earlier clock properties. Both hands change together only after validation. `value` and `valueFrom` are alternatives, not expressions. Keep exact clues in discoveries and test the model's actual interpretation separately from recorded calls.

### Spoken words

The Game Master sees every offered verb and its meaning. Use a neutral verb like `chant` when the answer must stay hidden from the model. If the model can know the words, one verb per word makes it easier to choose between several spells in the same room. Put the spell names and their effects in the adventure.

In the original Cave, `PLUGH` and `say PLUGH` both call `{"verb":"plugh","parameters":{"word":"PLUGH"}}`. Here is the interaction from that adventure.

```json
{
  "verb": "plugh",
  "gmActionMeaning": "The player explicitly says PLUGH in this move, alone or in a command. Never supply the word, suggest it, or act on a question about it.",
  "parameters": {
    "word": {
      "type": "string", "required": true, "source": "player",
      "gmInputGuidance": "Copy the word or phrase exactly as the player said it."
    }
  },
  "blockers": [
    {"if": [{"notAt": "r3"}, {"notAt": "r33"}], "text": "NOTHING HAPPENS."},
    {"if": {"parameters.word": {"!=": "plugh"}}, "text": "NOTHING HAPPENS."}
  ],
  "effect": {"type": "set", "property": "world.spell", "value": 2},
  "onSuccess": "OK"
}
```

The first blocker restricts the spell to the well house and Y2. The second checks the word. The adventure's `world.onTurnStepEnd` rules use `world.spell` to move the player to the other end. The `xyzzy` interaction uses value 1 and connects the well house to the debris room.

Keep `source: "player"` even with a named verb. It requires the supplied word to appear in this move. The Game Master still judges intent. Test “say the magic word” after a successful trip. It should ask which word, even if the previous turn contained the answer. “What does PLUGH mean?” should leave the player in place.

### Light and automatic changes

A property can track lamp fuel, a fuse or water in a boat. A gauge needs both `max` and a `label` of up to 40 characters. A fixed increase needs a maximum even if you omit the label. Integer declarations accept `initial`, optional `min` (zero by default), `max`, `threshold` and `label`. Values are nonnegative safe integers, and a declared maximum must exceed the minimum. Fixed adjustments stay within those bounds. A counted increment that would exceed a maximum is refused without mutation.

| Field | Type and default | Who uses it and why | Example |
| --- | --- | --- | --- |
| Location `dark` | Optional text, always lit if omitted | Player and Game Master get this description instead of the ordinary view when the player cannot see. | `"dark":"Water drips somewhere ahead."` |
| Object `touch`, `givesLightIf` | Optional text and condition or list. No tactile access or light by default. | Player can find a local touchable object in darkness. Rules let a local light source shine when all conditions hold. Omit reach conditions because reach can depend on light. | `"touch":"A rough rope brushes your hand.", "givesLightIf":{"lamp.on":true}` |
| Player `canSeeInDarkIf` | Optional condition. By default the player needs light. | This grants sight without illuminating the room. Use property or inventory checks that do not depend on sight or reach. | `"canSeeInDarkIf":{"anyOf":[{"player.potion":{">":0}},{"carrying":"glasses"}]}` |

In the example either the potion timer or carrying the glasses grants sight. To require wearing them, test a property such as `glasses.worn` and clear it on removal or drop. If the potion wears off while the glasses work, the player can continue. Losing sight stops the rest of a multi-action order. An explicit warning can interrupt even when the player can still see.

In [world rules](#world-rules-after-movement), test `system.hasLight` for illumination or `system.canSee` for the player's sight. During `onMoveAttempt` use `system.destinationDark` for an unlit destination or `system.canSeeDestination` for sight there. Both project the starting facts, including a carried lamp. A lamp left on the floor stays behind. Timers and arrival effects can change the actual view later.

Without this hook the player needs sight at both ends of a new route and can retrace traveled paths in darkness. Adding the hook puts that policy in the author's hands, even when no rule matches. A known route is still required in darkness. A refusal there gives a generic explanation to keep unseen obstacles private.

This lamp uses one unit of fuel per resolved action if it is lit **after the action**. It burns even in the hut or when left on the floor elsewhere. Storing it inside a container pauses its timer and prevents it from lighting the room. At zero, the flame goes out wherever the lamp is. Only a lamp within reach after travel delivers its exact warning and interrupts the order. If the scene goes dark, that also stops the order, even if the warning was out of reach. Its label supplies the fuel gauge when the lamp is visible.

```json
{
  "properties":{"on":false,"fuel":{"initial":20,"max":20,"label":"fuel"}},
  "givesLightIf":{"lamp.on":true},
  "onTurnStepEnd":[{"if":{"lamp.on":true},"effect":{"type":"decrement","property":"fuel"}}],
  "onPropertyChange":[{"if":{"lamp.fuel":{"becomes":0}},"effect":{"type":"set","property":"on","value":false},"text":"The wick goes out.","interrupt":true}]
}
```

Add a blocker such as `{"if":{"lamp.fuel":0},"text":"The lamp is out of fuel."}` to the interaction that lights the lamp. Neither `on` nor `spent` has special behavior by itself. A fixed increment needs a declared maximum and an `amount` that is a positive integer or `"max"` to fill. A decrement defaults to one or accepts a positive amount. A fixed player adjustment at its bound refuses the action, so use a blocker for a useful explanation. An automatic adjustment at its bound quietly does nothing. The integer and optional owner can be written as `fuel` on the target or `lamp.fuel` on another target. Explicitly check reach for a different object. The reference does not make it reachable or visible.

The drum fills the lamp. The flask adds up to six units and records its use in the same atomic action. Declare `"spent":false` on the flask and keep it with the player before pouring.

```json
{
  "verb":"fill","targetId":"reservoir","gmActionMeaning":"Fill the lamp from the reservoir.",
  "blockers":[
    {"if":{"notReachable":"lamp"},"text":"The lamp is out of reach."},
    {"if":{"lamp.fuel":{"==":"max"}},"text":"The lamp is already full."}
  ],
  "effect":{"type":"increment","property":"lamp.fuel","amount":"max"},
  "onSuccess":"You fill the lamp."
}
```

```json
{
  "verb":"pour","targetId":"flask","gmActionMeaning":"Pour the flask into the lamp.",
  "blockers":[
    {"if":{"notReachable":"lamp"},"text":"The lamp is out of reach."},
    {"if":{"lamp.fuel":{"==":"max"}},"text":"The lamp is already full."},
    {"if":{"notCarrying":"flask"},"text":"You need the flask in hand."},
    {"if":{"flask.spent":true},"text":"The flask is empty."}
  ],
  "effects":[{"type":"increment","property":"lamp.fuel","amount":6},{"type":"set","property":"spent","value":true}],
  "onSuccess":"You pour the oil into the lamp."
}
```

Every valid player action that succeeds, observes or is blocked advances one step. This includes looking, examining, waiting, taking and movement. A question, clarification, system control, internal model lookup, invalid proposal, retry or narration does not. A group and a counted input each resolve as one action. For “look around, take the rock and go west,” a lit lamp uses three units if it remains lit. Reactions and the current scene are resolved before the next action.

`onTurnStart`, `onTurnStepEnd` and `onTurnEnd` on a player or object are nonempty lists of local fixed increments or decrements. All eligible rules in a phase see the same snapshot. Step-end uses post-action state at the origin, before player travel. Competing writes to one property in a phase are rejected, even when their guards differ. Alternatives within one location’s first-match list are allowed. Use an ordinary `at` condition to restrict by the player’s location, or `reachable` if the device must be within reach. Without such a condition, a placed or carried object can tick remotely. Stored and offstage objects do not run their own timers. Another rule can still explicitly change a stored object’s property.

For example, a tree planted in the garden can grow while the player is away. This excerpt belongs to the tree object.

```json
{
  "properties": {"height": {"initial": 1, "max": 10, "label": "feet"}},
  "onTurnStepEnd": [
    {"effect": {"type": "increment", "property": "height", "amount": 1}}
  ]
}
```

“Look and open the gate” adds two feet, one for each action. Walking into the garden adds another foot. The tree starts at one foot and is now four feet tall. To grow once per action-bearing command instead, put its rule under `onTurnEnd`.

**What happens with two units of oil?** Start with the lamp off and in your hand. Type “Light the lamp, then put it out.” The action changes the switch before `onTurnStepEnd` checks it. The fuel reaction runs afterward.

| Action | What the fuel rule sees | Result |
| --- | --- | --- |
| Light it | The switch is on. Spend one unit. | One unit left, lamp lit. |
| Put it out | The switch is off. Spend nothing. | One unit left, lamp dark. |
| Light it again on the next turn | The switch is on. Spend the last unit. | Fuel reaches zero. `onPropertyChange` puts out the flame in this same step. |

Filling and a same-step decrement can cancel out. Check the settled scene and gauge before the next action.

### Property reactions

**Did the gate just open, or is it still open?** A plain test like `{"gate.open":true}` matches whenever the gate is open. Use `becomes` to catch the change itself. Put this rule on the gate to ring a bell each time someone opens it.

```json
{
  "onPropertyChange": [
    {"if": {"gate.open": {"becomes": true}}, "text": "A bell above the gate rings."}
  ]
}
```

Opening the gate rings the bell. Waiting beside the open gate is silent. Close it and open it again to hear a second ring. Watch `false` instead to sound the bell on closing.

**Check other facts at the same instant.** Imagine a bomb that ticks down while you work on it. Sound the alarm only when time runs out and the bomb is still armed.

```json
{
  "onPropertyChange": [
    {
      "if": [
        {"bomb.ticks": {"becomes": 0}},
        {"bomb.armed": true}
      ],
      "text": "The alarm sounds."
    }
  ]
}
```

Disarm the bomb on the last tick and the alarm stays quiet. To recognize that narrow escape, replace the second test with `{"bomb.armed":{"becomes":false}}`. Now both changes must happen in the same action. Two actions in one player command are still separate steps.

Each rule in a nonempty `onPropertyChange` list must require a change on its owner, which can be the world, the player, an object or a location. Use a local `becomes` test with a qualified path, or an `anyOf` where every alternative tests such a change. Additional conditions may check other facts. The same trigger cannot appear twice on one owner.

For a step, compare the start of the action with the state after direct effects, step-end rules, travel, entry and every stage of `world.onStepResolved`. Every reaction sees the same before and after values. Turn end and turn start each compare their own before and after values. A value that returns to its starting point does not count. A jump from 1 to 3 skips 2. Use `crosses` in `onSuccess` for a threshold. You can also use `becomes` in `onSuccess` for a property the action writes. That test sees the final value after reactions.

Give a rule text, a local Boolean `set` with a Boolean or `brnd` value, or both. Every matching rule runs once. All see the same facts before any reaction writes. A rule cannot write its own trigger, and two rules that could run together cannot write the same Boolean. Reactions never trigger more reactions. Use an unqualified local property name for the effect. A remote switch still changes. World and player messages can appear anywhere. Object messages and interruptions require reach. A location can do so only when the player is there, including in a child position. Timing messages use the player’s position during their phase. Reactions use the position after travel. A local alarm can report a distant danger. A location’s labeled gauge is public only there. To stop the next action, include text and `interrupt:true`. An interrupting warning reaches the player verbatim. The Game Master can still rephrase an automatic move, such as landing after a jump. Endings see the resulting state and take priority over the interruption.

Try lighting with empty fuel, switching on and off, a blocked attempt, a look, a full refill, a near-full pour, leaving the lamp stored, undo and restore. Check that no flask is spent when the lamp is full, that a remote warning is not heard, and that reaching zero turns the lamp off before describing the destination. Losing the last means of sight stops the remaining order. Carried objects and previously traveled routes can remain usable in darkness.

### Hints the player controls

An objective may include `gmSolution`, a private list of 1–16 nonblank strings, each at most 300 characters. Describe the intended steps and meaningful alternatives in plain language. This is the only author field for hints. Do not add top-level `hints`, topics or separate hint ladders.

```json
{"id":"main","text":"Bring the kite back","gmSolution":["Pick up the kite.","Slide the gate bolt and return south with the kite."]}
```

A separate, read-only AI request gets the complete outlines of visible, unfinished objectives, the current scene and inventory, known discoveries, the current question, up to three recent exchanges and up to four delivered hints. The normal Game Master request and public objectives do not receive the outline. A hidden or completed goal is not eligible. Keep other public guidance free of answers. The generated reply can still be wrong or reveal too much, so test it rather than treating isolation as a guarantee.

The player can type `HINT` or ask naturally. The first request seeks a gentle nudge. Repeating before resuming play can yield a stronger clue and then an offer of the immediate answer. Only the literal `HINT SOLUTION` while that offer is active confirms it. `HINT CANCEL`, continuing play, asking a different question or leaving the location dismisses the offer. The Game Master is asked to start gently again when the puzzle changes. The wording and strength of that nudge can vary. A clarification is a question, not a delivered hint. After three qualifying refusals of the same authored interaction, the game can offer `HINT` if an eligible outline exists. The player can ask sooner.

Hints do not advance game time, act on the world or grant discoveries. `JOURNAL` keeps up to the last 24 delivered hint replies separately from discoveries. Undo, save and restore follow the ordinary recovery rules. With no eligible outline or no hint writer, the game offers general ways to get unstuck without claiming a hint was delivered. A failed request does not advance hint progress. Offline recorded replays do not generate live hints.

Test a first and repeated request, confirmation and cancellation, a new question and resumed play, hidden and completed goals, wrong attempts, undo and restore. Check each delivered reply for relevance, repetition, accuracy and unintended spoilers. Try different locations and both before and after a discovery. Use an offline substitute for control tests and a separately authorized live evaluation for actual narration quality.

### A guarded passage

An optional top-level `encounter` defines one threat. With no record there is no threat. Create a free-standing, nonportable `guard` fixture at a top-level location and use its ID here. Its actual position determines where the crossing is dangerous. The [cave adventure](https://github.com/twiddlingbits/ai-adventure-catalog/blob/main/classic/the-hollow-that-answers/adventure.json) uses this mechanic for the stonewings.

```json
{
  "objectId":"guard",
  "noisy":{"carrying":"keys"},
  "arrival":"The guard listens for footsteps.","alert":"One more exposed step and you will be caught.",
  "noise":"The keys rattle.","wait":"A passing train masks the next crossing."
}
```

| Field | Type | Who uses it and why |
| --- | --- | --- |
| `objectId` | Required fixture object ID | The threat starts outside the starting room. Rules follow its current top-level location. The fixture cannot be portable, a container or a storage recipient. |
| `noisy` | Condition or list with at least one clause requiring `carrying`. For that clause to use `anyOf`, every alternative must require `carrying`. | Rules treat the player as noisy when all hold. A player may need to drop or silence the item to retreat or use cover. |
| `arrival`, `noise` | Warning text or a record with required `text` and optional boolean `interrupt` | The player receives the first warning and the noise warning. They interrupt by default. |
| `alert`, `wait` | Text | The player gets the final interrupting warning and the sign of cover from waiting. |

Use an explicit targeted interaction with a `moveObject` effect to send the threat away. Another interaction can move it back, including in a group with a property change. The cave's `perform` interaction targets the slab, opens it and returns the stonewings to the roost in one group.

```json
{"effects":[{"type":"set","property":"open","value":true},{"type":"moveObject","objectId":"stonewings","to":{"location":"roost"}}]}
```

A quiet `wait` gives cover for the next non-wait step. Without cover, an attempt to press on raises the alarm and another can lead to capture. A quiet player can retreat along the remembered entry route. Noise prevents both cover and retreat. Even picking up a noisy item can raise the alarm.

Put the audible return in the interaction's `onSuccess`. A move to an already occupied destination does not repeat a standalone distraction. Test wrong targets, waiting, sound, a noisy pickup, retreat from each entry direction, darkness, capture, undo and retry. The crossing policy still handles warning, cover and recovery. It is not a general schedule for characters.

An adventure with an encounter requires exactly one capture ending. Add this entry to `endings`. The engine supplies the special event `encounter:caught` when the player is caught. Leave off `if` and `points`.

```json
{"outcome":"lose","after":"encounter:caught","text":"The guard catches you."}
```

Try waiting for cover and crossing immediately. A resolved look or examination uses that cover, as does another resolved action. An internal lookup or a question does not. Compare this with an exposed crossing, then try retreat with and without the noisy item.

### Additional narration fields

These optional fields default to no extra text. Use public scenery, evidence and `gmVoice` for information needed in ordinary live conversation.

| Field | Type | Who uses it and why | Example |
| --- | --- | --- | --- |
| `gmNarrationGuidance` | Optional text up to 220 characters | The Game Master uses it when narrating a relevant result. | `"gmNarrationGuidance":"Let the slow creak carry the moment."` |

### Where does the Game Master see guidance?

Use `gmVoice` for the whole adventure. Use `gmActionMeaning` to explain when an interaction fits. Use `gmInputGuidance` in a parameter definition to help the model choose a value **before** it calls a tool. Use `gmNarrationGuidance` for a storytelling note **after** an action. The Game Master receives these notes with the relevant tool result or a separate narration request, such as a winning direction shortcut. A local reply with no model request uses the authored facts directly. The note is optional. Essential facts belong in the public result, and only rules can change the world.

| Put `gmNarrationGuidance` on | When it reaches the narrator | Example |
| --- | --- | --- |
| Location | When the resulting scene is lit, including the parent of a position | Let the echo suggest distance. |
| Object | When it is the relevant visible subject and the player stays in place | Make the bell sound cracked. |
| Interaction | With the relevant local action or a successful relocation from a lit scene to another lit scene | Let the ride feel abrupt. |
| Route | After traveling that route into a lit scene | Give the climb a slow rhythm. |
| World or location `onTurnStepEnd` rule | When the selected rule changes a property or moves the player or an item and the resulting scene is lit | Describe the missed grab before the fall. |
| World or location `onTurnStart` or `onTurnEnd` rule | When the rule changes a value at a stop that still awaits narration | Explain what gave the player away and linger briefly on the dragon’s game. |
| A `discover` effect | In the discovery result when the text may be paraphrased | Let the valley fall quiet after the note. |

The engine passes these author fields into the Game Master’s existing briefing and tool format. For example, the action meaning appears as `meaning`, parameter input guidance appears in the schema as `description`, and a narration note can appear in results as `guidance`. Never put puzzle solutions or private conditions in a note. Ordinary object `discovery` entries and verbatim effects have no narration guidance field. An engine-only reply, the opening scene or a fallback uses the public text directly. If the model has already replied when an order ends, the engine appends the next turn’s public result without another model request.

## Review a change by ID

**Engine checkout only.** From the repository root after `npm ci`, run `node scripts/classic/try-adventure.mjs <adventure.json> --references <id>` with the path to your draft and an ID from that file. The runner validates the file first and prints a read-only JSON report. Use `--references gate.open` to find property reads and writes, or `--references bell.ringCount` to find the bell’s count and its checks. Keep it with the author. A report can contain answers that the Game Master and player have yet to learn.

For [the tram example](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/classic-development.md#find-the-clues-affected-by-a-change), look up `bell.ringCount`. The paths count from zero. Read each entry in `matches` separately.

| Field | How to use it |
| --- | --- |
| `kind`, `scope` | Check which record the ID identifies. For example, the two `gap` routes in *Telling the Bees* have different source locations. |
| `definition` | Open `objects[4].properties.ringCount` to see the initial value and threshold. |
| `references` | These paths refer directly to `bell.ringCount`. The bell increments it at `interactions[1].effect.property`. Its first result checks the crossing at `interactions[1].onSuccess[0].if["bell.ringCount"]`. Boarding checks it at `interactions[2].blockers[1].if["bell.ringCount"]`. |
| `review`, `excerpts` | Reread the related records. Look for the signal box’s discovery. The main solution outline is always included for review, even without a direct link. Compare the advice with what each player can know and do. A link alone cannot tell you whether the wording needs to change. |

To see which interactions act on the bell itself, use `--references bell`. The report includes `interactions[1].targetId`.

The report follows a limited number of links through actions and targets. In *Telling the Bees*, a search for `straw-hive.knockCount` can lead you to its checks. Tam’s almanac spells out how many times to knock without referring to the property by ID. Read that entry separately.

Search the rest of the story and the separate case files for unlinked wording and expectations. For the tram, look for “twice” and “once more” as well as “two”, including the private objective outline. Check the recorded calls, the expected count and the turn that should first allow boarding. Replay the old solution and a corrected one.

## How to write a test case

For a game with `inventoryTakesStep`, test the command as `{"text":"i","expect":{"outcome":"observed"}}`. Omit `steps` so the engine handles the shortcut locally. Try it one step before a deadline and undo the result. A separate `inventory?` question should leave the clock alone.

Save each case as `tests/<name>.case.json` beside `adventure.json`. Run `ai-adventure test` from the adventure folder to check them all. See [local testing](README.md#test-the-draft-locally) for a worked example.

Set `version` to 1 and put one to 200 turns in order in `turns`. The optional `provider` selects the reply format to simulate, `openai` by default or `gemini`. Both run offline. Optional `seed` controls the random sequence for a fresh game or restart. Optional `revision` identifies the version of a rehearsal for the [append tool](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/classic-development.md#let-your-assistant-try-the-game-masters-role). Both are nonnegative safe integers, defaulting to zero.

Record only the replies the model would supply. The engine computes the rulings and checks the resulting state.

For a mechanics check, use a compact case. Supply a nonempty `steps` array of `attempt_action` arguments for one player command. Each step takes a `verb` and, as appropriate, `targetId`, `parameters`, `dropMethod`, `destination` and `description`. Supply `text` when the action needs literal player evidence. Avoid text that matches a local shortcut or control because it bypasses the steps and the runner rejects the case. If a stop leaves steps unused, set `expect.stop` to the exact reason. Valid reasons are `blocked`, `interrupted`, `limit`, `finished`, `loss` and `control`. The runner does not interpret the words or contact a model.

```json
{
  "version":1,
  "turns":[{"text":"Open the gate and go south.","steps":[
    {"verb":"open","targetId":"gate"},
    {"verb":"move","targetId":"south"}
  ],"expect":{"state":{"location":"garden","won":false}}}]
}
```

A separate blocked case can use `{"steps":[{"verb":"open","targetId":"gate"},{"verb":"move","targetId":"south"}],"expect":{"stop":"blocked"}}` when the gate is already blocked. Omit `text` only when no literal input needs it. Do not mix `steps` and recorded `replies` in one entry. A passing mechanics case checks the engine’s ruling, not whether a live Game Master understands the player’s wording.

Recorded cases remain useful for dialogue and tool-protocol checks. Keep all calls for a compound order in one entry’s `replies` list. Splitting the same actions across entries gives each its own turn end and next turn start. For an assistant using the engine directly, use one `play` call with a tool loop. Each separate `resolveProposal` call runs its own order.

This complete case opens the gate and goes south in one turn. Run it against [the starter](templates/starter.json). A player who left the kite behind reaches the garden without winning.

```json
{
  "version": 1,
  "turns": [{
    "text": "Slide the bolt and go south.",
    "replies": [
      {"call":{"name":"attempt_action","arguments":{"verb":"open","targetId":"gate"}}},
      {"call":{"name":"attempt_action","arguments":{"verb":"move","targetId":"south"}}},
      {"text":"You open the gate and step into the garden."}
    ],
    "expect": {
      "actions":["open","move"],
      "state":{"location":"garden","won":false,"positions":{"kite":{"kind":"initial"}}}
    }
  }]
}
```

### How many replies does a turn need?

| Situation | What to record |
| --- | --- |
| Ordinary request | One `call` per tool request, followed by a `text` reply if the model narrates. A direct conversational reply needs only `text`. |
| Bare direction handled locally | In the [visit case](templates/tests/visit.case.json), `{"text":"south"}` needs no replies. The engine moves the player and describes the garden. |
| Shortcut that wins | In the [winning case](templates/tests/win.case.json), the player carries the kite. The same direction wins and requests one `{"narration":{"outcome":"succeeded","line":"You bring the kite safely into the garden."}}` reply. There are no tool calls. A numbered choice can also request narration. |
| Recovery or save | Instead of `text`, use `control` with `undo`, `restart`, `restoreStart`, `save` or `restore`. Both save and restore require a named `slot`. Use `restoreStart` to return to the opening. Use up to five distinct names. The runner cannot overwrite an existing slot. |

If the runner asks for a reply where you expected a shortcut, check the route aliases first. Use [one request at a time](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/classic-development.md#let-your-assistant-try-the-game-masters-role) to see which reply comes next.

### What does a passing case prove?

Each turn can include an `expect` object. An unchecked case can finish without reaching its goal. With `steps`, use only `state`, `actions`, `outcome`, `stop`, `visible` and `absent`. Use recorded turns for request and diagnostic checks.

| Check | What the runner compares |
| --- | --- |
| `state` | Only the state fields you specify. Use IDs, as in `{"properties":{"gate.open":true}}`. Arrays must match exactly, including order. An ending with `"points":15` writes `score` to the run. Check `"expect":{"state":{"won":true,"score":15}}`. |
| `actions` | The ordered list of tool verbs or tool names. The winning shortcut has `[]` even though the player moves. |
| `outcome`, `stop` | The turn outcome (for example `succeeded` or `blocked`) and the tool loop’s stopping reason. The winning shortcut has `stop: null` because it used no action tool. |
| `visible`, `absent` | Nonempty lists of case-sensitive snippets in the player reply. Recorded prose can say a gate opened even if it stayed shut. Check the property too. |
| `offered`, `hidden` | Nonempty lists of IDs in or missing from the first model request’s target choices. These checks need a model request. A narration request has no target choices. An ID can be absent there and still appear elsewhere in the briefing. Use the [checkout trace](#check-the-reference-against-a-playthrough) to look for spoilers. |
| `diagnostic` | The expected technical failure category. Include a nonempty `state` check to verify what the failure preserved. |

To check a dropped object, include `"expect":{"state":{"positions":{"roller":{"kind":"floor","location":"shop"}}}}` in the turn. To check that the player picked it up, change the position to `{"kind":"held"}`.

A `blocked` result can have several causes. If a rule changes, check the reason in the tool result with the [checkout trace](#check-the-reference-against-a-playthrough). A recorded reply can still describe a jammed press when the actual problem is that the player needs both hands free. The runner checks exact quotations marked `verbatim`. If you change an inscription, update the recorded reply that quotes it.

The local runner accepts up to 200 turns, 1,000 characters of player text per turn and six recorded replies per turn. File limits are 4,000,000 bytes for the adventure, 1,000,000 for the case and 16,384 for an appended reply file.

## Check the reference against a playthrough

With the installed toolkit, run `ai-adventure test` in a fresh Classic draft and compare the [winning case](templates/tests/win.case.json) with the [visit without the kite](templates/tests/visit.case.json).

### Inspect requests in an engine checkout

From the repository root with Node.js 24 after `npm ci`, use `npm run test:adventure -- <source-folder>` to run a suite. For an individual trace, run this command.

```sh
node scripts/classic/try-adventure.mjs authoring/classic/templates/starter.json --case authoring/classic/templates/tests/win.case.json --check-live --trace
```

The local runner checks the file and plays the supplied decisions. A valid file can still need a missing route or interaction. With `--check-live`, the opening estimate checks a 9,000-character budget including the next command and recent exchanges. The last state uses a sample `look`. With a recorded case, the runner also measures serialized model requests across turns, including any request blocked before dispatch at the 60,000-character limit. Read the reported step and request number to identify where a later result exceeded the budget. Keep traces local when they contain solutions.

## Update an older draft

Work on a copy. Compare the file with the [current starter](templates/starter.json) and update the fields that apply. Use `formatVersion: 27` in the finished JSON. The current engine accepts only that version. For an incompatible story revision, also increment `contentVersion` and begin a fresh game.

| If the draft contains… | Use this form in format 27 |
| --- | --- |
| `menuDescription`, `difficulty` or `duration` | Remove these fields from `adventure.json`. Keep `premise`. To retain the menu text, use `description` in [`listing.json`](../PUBLISH.md#write-a-catalog-listing) and supply both estimates. |
| `is`, `held`, `near`, `notNear` or `requires` | Use direct property checks, `carrying`, `reachable`, `notReachable` and [blockers](#blockers). Invert each prerequisite into a refusal with `text`. If both A and B are required, block on a missing A, then on a missing B. Put pickup restrictions under `take.blockers` and place a remote refusal first. |
| `initialDescription`, `switch`, `switched` or a standalone clue | Use [objects](#objects-and-evidence) with `descriptions` guarded by `unmoved`, declared Boolean properties and `discovery` entries. Use `verbatim:true` for an exact quotation. |
| `finish`, `landing.defeat`, `encounter.loss` or bonus points on a quest | Write [endings](#endings) with `if` for a state or `after` for a successful interaction. Use `text` for the final line. Put special wins with their full points first. Add a separate capture ending for a guarded passage. |
| An effect’s `success`, `counters`, `advance`, `partial`, `complete` or `justCompleted` | Put [`onSuccess`](#conditional-action-results) beside the effect. Use [integer properties](#integer-properties-and-public-progress) with `increment`. Test partial progress with `> 0` and `< "threshold"`, completion with `>= "threshold"`, and first crossing with `crosses`. Guard one-shot actions explicitly. |
| Supplies, a refill rule or an empty switch | Give the owner [an integer gauge](#light-and-automatic-changes), a bounded increment, explicit reach and fullness checks, a spending rule and a reaction to zero. |
| Top-level action answers, beats or a puzzle sequence | Declare [typed parameters](#action-parameters-and-puzzle-answers). Put clarifications in `missing` and wrong answers in private blockers. Record submitted values under `parameters`. Counted increments declare `count` automatically. |
| A single objectives record, `quest`, `when`, `hints` or hint topics | Create an [objectives list](#objectives) with one main goal. Give it an ID and use `text` for its stable purpose. Move changing progress to scene details. Use `optional:true`, `revealIf` and `completedIf` for a side quest. Put [`gmSolution`](#hints-the-player-controls) on each goal that offers hints. |
| `seat`, special sitting state, `divert` or automatic guard return fields | Use [positions](#positions-within-a-location) with routes to sit and stand. Use targeted `moveObject` interactions to divert a [guard](#a-guarded-passage) or bring it back. |
| Interaction `cost`, `onTurnStep`, `onChange` or `onlyInLocations` | Remove costs. Use [`onTurnStepEnd`](#before-the-next-prompt) and [`onPropertyChange`](#property-reactions). Add `at` or `reachable` conditions for local effects. Check for duplicate writes across owners. |
| `voice`, `banter`, `actionDescription`, `inputGuidance`, `guidance`, `choiceText`, `possibility` or interaction aliases | Use one `gmVoice`, [`gmActionMeaning`, `gmInputGuidance` and `gmNarrationGuidance`](#where-does-the-game-master-see-guidance). Keep only object and route aliases. Remove old choice and possibility text. |
| A shared verb, old comparison names or old storage tests | Refer to the authored rule as `verb@targetId`. Use `<`, `<=`, `>`, `>=` and `==` for integers. Parameter inequality uses `!=`. Test placement with `item` plus `inside` or `notInside`. |
| Old store, remove, consume or fixture move effects, `lost` or `consumed` | Use [`moveObject`](#move-a-fixture-or-the-player) and [explicit placements](#transfer-sources-and-destinations). Wrap system destinations and sources in `{"system":"…"}`. For absence, use `offstage` or `notOffstage`. Record why something left play in a separate property. |
| A carrier that needs to travel | Set `portable:true` on the [container](#containers-landings-and-loss). Use `access:"always"` for a lidless basket and `take.into` for items that must go straight into it. Check possession of the basket and the item’s placement separately. |
| `rules` or `count.min` in a movement stage | Use [`firstMatch`](#choose-a-rule-in-each-stage) and [`count.atLeast`](#share-a-rule-or-count-fixtures). |

Run `ai-adventure check` and `ai-adventure test`. Replay blocked attempts, both sides of any changed condition, a recovery and each ending. Check what the player sees after undo and restore. See [testing a Classic draft](README.md#test-the-draft-locally).
