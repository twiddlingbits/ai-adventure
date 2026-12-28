---
title: How Classic handles a move
order: 5
description: Follow the gate puzzle through a rule check, a newly visible exit, and a single saved turn.
---

# How Classic handles a move

“Slide the bolt and go south.” The gate is shut, so the Game Master can’t see a way south yet. How does the player get to the garden in one command?

In [The Kite Line](templates/starter.json), opening the gate reveals the route. The AI Game Master can ask the engine to open the gate, read the result and then ask to move. Both actions can happen in one turn. “Draw back the rusty bolt” can trigger the same opening rule.


An adventure file works like a published scenario in the hands of a tabletop Game Master. It supplies the setting, voice, objects and rules. The engine keeps a separate record of each playthrough. When the gate opens, that player's record changes. The next player still finds it shut.

Start with the [one-move diagram](#one-move-at-a-glance). To write a rule, [follow the gate through the file](#how-the-file-fits-together). To debug a multi-action command, check [when the first action reveals the next](#when-the-first-action-reveals-the-next).

The examples show selected fields with JSON arguments expanded for readability. They use GPT-6.1 Terra, the Game Master in the [tram walkthrough](TRAM.md).

## One move at a glance

The player is on the dunes. The kite is still in the grass. The gate is shut.

![The player asks to slide the bolt. The Game Master calls attempt_action. The engine checks the action and returns the result. The Game Master can call another tool or reply. The backend saves the turn.](turn.svg)

[Enlarge the overview](turn.svg)

## What the Game Master can do

In **Classic**, your file determines which actions can change the world. The engine already knows how to take a portable object, examine it, drop it or follow an exit. You define special actions like opening the gate. If the player tries to climb the fence, the Game Master can acknowledge the idea. The player can reach the garden only by a route the file allows.

The engine gives the Game Master a set of actions to choose from. The backend coordinates the turn and passes each request to the engine. The model cannot edit the saved game or run arbitrary code. You can add an interaction using an existing effect without writing a tool.

Every resolved player action advances one step, including a look, an examination or a blocked attempt. A question or internal lookup does not. A unique bare direction such as `east` can be resolved locally without a model request to interpret it. “Go east and take the key” instead asks the Game Master to propose actions. Both use the same rules. A winning shortcut can still need narration. Three tools cover live play. `inspect` reads public facts without advancing a step. `attempt_action` tries one checked action, including an examination that can uncover a clue. `game_control` handles hints, clarification or cancellation. The Game Master can also answer a question directly without a tool call.

### What did the player ask for?

The Game Master interprets intent before choosing a tool. “Could I open the gate?” asks about a possibility. “Open it” authorizes an attempt. “Drink the potion” can include picking up the one visible bottle first. “Open the gate” gives no permission to fetch a missing key. Each step still needs its own ruling. A failed pickup stops the order.

Consider three ways a player might search.

| Player’s words | What the Game Master should try |
| --- | --- |
| “Search” | Unless the adventure supplies a specific search action, use `look`. Describe a quick sweep and what stands out in plain sight. Leave hidden details for closer inspection. |
| “Search the desk” | Use `examine` on the desk. The engine can reveal a discovery and record it in the journal. |
| “Look in the hives” | Examine each matching hive. For “look in the hive” with two equally plausible hives, ask which one. |

These are instructions to the live model. Test the actual words in live play as well as recording the calls you expect in a case.

### Which arguments to supply

A call to `attempt_action` has one `verb`. For example, `{"verb":"take","targetId":"kite"}` uses an object ID from the current briefing. The adventure declares the object as `"id":"kite"` and an authored interaction refers to it with `targetId`. The tool call uses the same field. The six built-in verbs are always in the vocabulary. Whether they can succeed depends on the current scene.

| Verb | Arguments | What the engine checks |
| --- | --- | --- |
| `look` | None beyond the verb | Reports the current scene. |
| `examine` | `targetId` object | Checks access and can record a discovery. |
| `take` | `targetId` object | Checks reach, portability and any pickup requirements. |
| `drop` | `targetId` object, `dropMethod` and `destination` | Use `drop` and `here` for a local drop. Preserve `throw` or `send` and use a listed destination ID or `unknown` for an unlisted destination. A failed throw must not become a local drop. |
| `move` | `targetId` route | A listed route can be blocked. Omit the target if no route matches. |
| `wait` | No target | Lets a moment pass. Waiting can matter during an encounter. |

Sitting and standing can be ordinary routes. For example, `{"verb":"move","targetId":"sit"}` takes the traveler to the bench position, and a `stand` route takes them back. Both use the same movement checks as any other route.

Container actions also appear in `storyActions`. Open and close target a container with a lid. To put a ruby in a chest, the model names the destination and the item in one call, `{"verb":"put","targetId":"chest","parameters":{"item":"ruby"}}`.

An authored action uses its `verb`, an optional `targetId` and nested `parameters` for extra inputs, such as `count`, `item`, or distinct object roles. There is no top-level tool `item`. Its `storyActions` entry lists `parameterNames`. The shared tool schema shows public object IDs and input guidance without disclosing hidden eligibility. The engine checks the selected action and its arguments. A `targetless: true` entry needs no object, even in darkness. Omit `targetId` for that verb. A missing remote target can only support a refusal. An unmatched reference can use `description`, up to 80 characters of player wording. An available verb or target never guarantees success. See [the effect reference](FORMAT.md#what-changes-the-world).

A generated put can transfer from a carried, accessible container without first taking its visible contents into hand. Other inventory effects still require direct possession. A pickup with `take.into` requires its designated carried container and applies pickup blockers, even when phrased as a put. The model sees `inside` on each visible child in its briefing. Hidden contents remain absent. Check the actual positions after each call.

Two other tools handle information and choices.

- `inspect` takes `subject` equal to `scene` or `inventory`. An optional `targetId` narrows the list to one public object in that scope. Full inventory inspection includes visible contents under their containers. A focused result cannot establish that the rest of the pack is empty. A lookup cannot discover an inscription. The Game Master can make up to two inspections per turn. Repeating the same subject and target at the same step is rejected.
- `game_control` takes `kind` equal to `hint`, `score`, `cancel` or `clarify`. Use `hint`, `score` or `cancel` before any action. A [score inquiry](FORMAT.md#a-running-score) spends no time. An authored `quit` goes through `attempt_action` and spends a step. Cancellation needs a pending choice. For `clarify`, supply `options` with two or three distinct action argument objects using `targetId`, without puzzle answers. Pending choices use the same field. For example, give the choice between two recipients before transferring a gift. A numbered answer selects one pending option. It can need a single narration request.

## Inside a live turn

The Game Master can ask the engine to try an action, see the result and then decide whether to call another tool or reply. A question or conversation can receive a direct answer without a tool call. The diagram shows selected fields. [Follow a longer request](#when-the-first-action-reveals-the-next) to see how a newly available exit changes the next call.

![The Game Master receives a briefing and calls attempt_action. The engine checks the gate and returns the result and updated scene. The Game Master can call again or reply directly. The backend saves the confirmed turn once.](turn-detail.svg)

[Enlarge the detailed diagram](turn-detail.svg)

### 1. Interpret the request

The first briefing includes what the player can see, the objects in reach, known clues and possible actions. Here the gate is in reach, so the engine passes your interaction’s `gmActionMeaning` as `meaning`. A unique action with a remote blocker can instead report “No target here.” Shared verbs use public targets to distinguish their available pairs.

```json
{
  "text": "Slide the bolt.",
  "briefing": {
    "storyActions": [{
      "verb": "open", "targetId": "gate", "preconditionsMet": true,
      "meaning": "Open the garden gate by sliding the bolt."
    }]
  }
}
```

The Game Master can request this action.

```json
{"name":"attempt_action","arguments":{"verb":"open","targetId":"gate"}}
```

For each story action, `preconditionsMet` summarizes the author’s state blockers and the engine’s own checks. A parameter-dependent blocker is checked when the action has input, not when preparing the briefing. An authored fuel blocker can prevent an empty lamp from being lit. A blocked verb can still appear so the Game Master can try it and learn what went wrong. A value of `true` leaves the specific arguments to check. A traveler may be carrying the fare but offer the wrong item. The tool result tells the Game Master what actually happened.

A refusal can sometimes be answered directly. For example, the player asks to board while still in the waiting room. If `remoteRefusalsWithoutCall` lists that verb and `inventoryComplete` is true, the Game Master can use the supplied obstacle without spending a step. This shortcut is limited to a unique remote action with a public refusal, empty hands, no encounter or timed rules, no tracked attempts and no outstanding hint offer or choice. Carrying even an unrelated object can change the request. With no shortcut, the model calls the offered verb without a remote target ID and the engine rules on the attempt.

### 2. Check the rule and update the world

The engine validates the request, checks that the gate is in reach and applies the first matching row below. It checks the actual state even if the request sounds plausible.

| Before the attempt | Result | What the player can do next |
| --- | --- | --- |
| Gate shut | `succeeded`. Set the gate property to `true`. | Go south or stay to pick up the kite. |
| Gate already open | `blocked`. Leave the property alone. | The south exit remains open. |

The gate, its description and the exit all read the same property. Neither attempt moves the kite. An unsupported request cannot grant a shortcut. If interpretation fails before the first ruling, the move makes no change. A later failure can leave earlier steps complete.

### When does a move take effect?

For “go east and take the key” the Game Master requests travel first. The engine resolves the step in this order.

| Phase | What the engine does |
| --- | --- |
| Step start | Remember the origin and initial facts. Check the action and ordinary blockers, then `world.onMoveAttempt` for requested travel. |
| Action | Apply its effects or the blocking consequence. Reserve a successful move. |
| `onTurnStepEnd` | Check eligible world, location, object and player rules against the same post-action facts at the origin. Apply changes together. A remote location can change silently. |
| Travel and `onEnter` | Select a world move before a local one. Requested travel wins by default. [An explicit override](FORMAT.md#shared-rules-and-chance) replaces it. Move once and process newly entered places, parent first. |
| `world.onStepResolved` | Run [ordered stages](FORMAT.md#world-rules-after-movement) at the final position, even after a refusal or a wait. |
| `onPropertyChange` | Compare the starting values with the values after the last stage. Apply reactions once, resolve encounter signals and select the successful action’s result. Then check endings. |
| Tool result | Report the outcome and the new scene. The Game Master can request the key only if the order can continue and the key is available here. |

A refusal, a request for clarification, an interruption, loss of sight, an ending or an execution limit stops the rest of the order. Skipped actions never carry over. Otherwise the next step starts with the updated facts. A bare unambiguous `east` follows the same travel rules without asking a model to interpret it. A victory can still receive narration.

Before the first command, the engine places the player without triggering entry. It runs `onTurnStart`, resolves reactions and checks endings even if nothing changed. After a command with at least one step, including an interrupted command, it runs `onTurnEnd` once and prepares the next turn with `onTurnStart`. Each phase gets its own reactions and ending check. An ending skips all remaining phases. The engine withdraws choices that no longer apply before asking for input. See [the timing examples](FORMAT.md#before-the-next-prompt) or the [Full turn lifecycle](https://github.com/twiddlingbits/ai-adventure/blob/main/docs/architecture/execution-lifecycle.md).

### 3. Describe and save the result

The tool result includes the updated scene and what actually happened. The following excerpt shows selected fields from the result on the first attempt.

```json
{
  "outcome": "succeeded",
  "observations": ["The bolt slides back. The gate swings open to the south."],
  "briefing": {"exits": ["South to the garden"]}
}
```

The Game Master can use the result to call another tool if the player's request has more steps, or reply *“The bolt squeals. A gust catches the gate and swings it south.”* On a repeat it receives the obstacle *“The gate is already open.”* A blocked action still gets a reply. If narration fails, the game uses the confirmed facts. The backend saves the player’s command, reply and updated game together once.

Undo restores the state before the last command that made meaningful progress. A failed attempt with no progress leaves the previous undo available. An answer to a pending choice can share the original partial order’s undo point.

### How much conversation carries over?

The opening briefing can include up to three recent exchanges. It drops the oldest first if space runs short. A player who has just heard that the quay is nearby can ask “Which way?” The Game Master can use the last reply to understand the question, then check the current exits. An earlier remark about a door being open never overrides its present state.

Within a compound move the model sees the opening scene and every confirmed call and public result in order. Only the latest result carries another complete briefing. For example, after opening a chest and taking a ruby, the model can still see that opening the lid revealed the ruby. The newest briefing places it in the player's bag. Copying the full contents of the chest after every step would repeat outdated information.

### What happens if a call is wrong?

A **bad call** never reaches the story rules. Suppose the player asks to knock three times with a key. The knock action accepts a count and the engine checks possession of the key. If the Game Master supplies an unsupported `parameters.item` alongside `parameters.count`, the backend can return `invalid_arguments` with `actionPerformed: false` and explain which field to omit. The model can correct that call without repeating an earlier pickup.

A **blocked action** has already received a ruling. If the player lacks the key, the refusal stands. A local blocker can also have an authored consequence, such as spoiling a sheet when a crooked press is pulled. The engine applies that change once, runs the step rules and reactions, and stops the order. Merely inspecting the press does not spoil anything.

### When the path differs

- **Inventory and other controls** can return directly. With `inventoryTakesStep`, typing `INV` counts as one observation. Opening the inventory panel and using `inspect` stay free. A bare direction such as `east` can return the new scene without a model call. A clarification can skip narration.
- **Exact wording** is available for a whole adventure. Set `verbatim` to true to show the engine's resolved action replies, including its standard messages. For a single inscription, use `verbatim` on its discovery instead.
- **A request can contain several actions.** A hosted model normally has 25 seconds per turn. The toolkit’s local assistant can take up to 15 minutes. Both have up to six model requests, reserving the last for narration. That leaves at most five tool calls, including up to two read-only lookups. Retries and argument corrections use the same request budget. The model gets up to two opportunities to correct arguments per turn when time and requests permit. Try “take the kite, slide the bolt and go south.” Terra can see the newly open exit before requesting travel. The engine checks each accepted step against the preceding result and stops at a blocked step. “Look, take the rock and go west” resolves three actions, so a lamp lit throughout can burn three units. A forced move can make the next proposed target stale instead of permitting a pickup from the old location. An author can also specify [which resource warnings interrupt an order](FORMAT.md#light-and-automatic-changes).
- **Offline testing** supplies recorded calls and replies. The engine refreshes the available actions after each call. Use live play to judge how the Game Master interprets the order.

## How the file fits together

One JSON document contains the starting world and the rules. Each run has its own changing state. These excerpts from [The Kite Line](templates/starter.json) show parts of that document.

### 1. Give the player a reason to act

```json
{
  "premise": "A kite has landed on the dunes. Get it back to the garden before the wind picks up.",
  "gmVoice": "Warm and brisk. Let the wind do most of the talking.",
  "startingLocation": "dunes",
  "objectives": [
    {"id":"main","text":"Bring the kite to the garden","won":"Kite returned"}
  ]
}
```

The wind creates urgency in the writing. It doesn't start a countdown. If time should actually run out, choose a supported resource rule and test it. The [main objective](FORMAT.md#objectives) tells the player what to do. An ending checks that the player is in the garden with the kite.

### 2. Put each fact in one place

The gate is a fixed object in the dunes. It begins shut. The name can change without breaking references to its stable ID.

```json
{
  "id": "gate", "name": "Gate", "startingLocation": "dunes",
  "aliases": ["bolt"], "properties": {"open": false},
  "examination": "The bolt slides sideways."
}
```

Keep “a gate rattles” in the location description. Use a conditional detail to name the object and its current state, such as “A rusty bolt holds the gate shut” or “The gate stands open to the south.” Otherwise the player may stand in front of an open gate and read that it is still bolted.

For a loose object, keep its description on the object. A location’s permanent description would still mention the kite after the player took it.

```json
{
  "id": "kite", "name": "Kite", "aliases": ["string"],
  "startingLocation": "dunes", "portable": true,
  "descriptions": [
    {"if": {"at": "dunes"}, "text": "A red kite flutters in the grass."},
    {"text": "A red kite lies here, its ribbon trailing loose."}
  ],
  "examination": "One ribbon has come loose."
}
```

The engine first checks that the kite is visible and lying here. Then it takes the first matching line. On the dunes it flutters in the grass, even if you pick it up and drop it again. The second line covers any other location. In the starter, bringing it to the garden ends the game, so try the second line in a draft with the victory rule temporarily removed. For a hiding place that disappears after pickup, see [the tram token](TRAM.md).

### 3. Connect an action to a consequence

This entry goes in `interactions`. Read it as “When someone tries to open the gate, first check that it's closed. If it is, open it.”

```json
{
  "verb": "open", "targetId": "gate",
  "gmActionMeaning": "Open the garden gate by sliding the bolt.",
  "blockers": [
    {"if": {"gate.open":true}, "text": "The gate is already open."}
  ],
  "effect": {"type": "set", "property": "open", "value": true},
  "onSuccess": "The bolt slides back. The gate swings open to the south."
}
```

The words in `gmActionMeaning` help the Game Master recognize the intention. The actual change comes from `effect`. The `onSuccess` field supplies the observation after it succeeds. A player using the live Game Master can say it in different ways. Interactions have no aliases, although objects and routes still do. Try a wrong target too. “Slide the kite” must never open the gate.

### 4. Let the world react

This route belongs in the dunes location's `routes` list. It reads the property that the action just changed.

```json
{
  "id": "south", "to": "garden", "label": "South to the garden",
  "aliases": ["south", "s", "garden"], "visibleIf": {"gate.open":true}
}
```

Give the garden its own route north. Travel is one-way unless you write the return path. The top-level `endings` list can check the player's location and inventory together.

```json
{
  "endings": [
    {"if":[{"at":"garden"},{"carrying":"kite"}],"outcome":"win","text":"You bring the kite into the garden. A small hand reaches for the string."}
  ]
}
```

Returning empty-handed leaves the game open. For a deliberate ending, use an `after` rule that names a successful interaction. The cave ends when the player signs the register, leaving time to return for supplies first.

## Give the Game Master the right evidence

A lamp burning is an ordinary observation. An echo that answers with two short notes and one long one is essential evidence. The rhythm has to survive a retelling. The exact sentence can change.

```json
{
  "type": "discover",
  "text": "The echo returns as two short notes followed by one long note.",
  "gmNarrationGuidance": "Make the echo feel mysterious and unnatural."
}
```

For an inscription whose **words** matter, use `{"type":"discover","text":"One fare. Two rings.","verbatim":true}` as the effect. If examining an object is enough, put `"discovery": [{"text": "One fare. Two rings.", "verbatim": true}]` on the object instead. Don't put the answer in the object's name, aliases or public description. The engine can protect a secret only if the author keeps it out of the opening scene.

## When the first action reveals the next

Try **“Slide the bolt and go south.”** At first, the gate is shut. The briefing lacks a south exit. Opening the gate brings the exit into view. Terra can use that new information in the same turn.

![The player enters a command. The backend prepares a briefing. The Game Master can read facts, try a checked action or write a reply directly. Ordinary tool results return to the Game Master, who can call again or reply. Controls and fallback replies can go directly to the player. The backend saves the exchange once and updates the screen.](tool-loop.svg)

[Enlarge the tool loop](tool-loop.svg)

### When a failed action still changes the scene

In The Dragon's Small Lair, the player tries to grab gold while falling past a dragon. The starting briefing marks the gold `outOfReach`. The Game Master calls `attempt_action` with `{"verb":"take","targetId":"gold"}`. The engine checks the pickup, moves the player to the floor and prepares the next turn. This excerpt from the tool result omits the refreshed scene, inventory, guidance and request limits.

```json
{
  "outcome": "blocked",
  "observations": [
    "You cannot reach that from here.",
    "You hit the coins, roll and get to your feet with a few bruises.",
    "The clatter of coins gives you away. A claw pins you against the hoard. The dragon bats you between its paws for a moment.",
    "The dragon eats you in one gulp."
  ],
  "stop": "loss"
}
```

`blocked` describes the grab. `loss` describes how the turn ended. The Game Master receives both in one result and can tell the story in order. The engine keeps the sword in the player’s inventory, leaves the gold behind and records the defeat. See [where to put storytelling notes](FORMAT.md#where-does-the-game-master-see-guidance).

For clarification or cancellation, the engine can provide the control prompt directly. A hint control ends the ordinary model conversation before a separate, read-only hint request. Only that request receives private outlines for visible unfinished objectives. It has no tools and cannot act on the world. If no writer or eligible outline is available, the engine offers general ways to get unstuck instead. When a tool result closes an order, it includes final consequences and withdraws action tools. After a loss the model can narrate the confirmed outcome with all tools withdrawn. If narration fails, the engine supplies the ordered facts and the authored ending. If narration itself closes the order, any new public turn-end or turn-start consequence is appended once. A shortcut can return the engine’s reply directly.

An `inspect` request can read the bag without changing it. Examining an object can reveal a clue, so it uses `attempt_action` and checks visibility at the start. A look during forced travel describes the origin before landing. Other looks describe the settled scene.

Here is the gate example with selected fields from the exchange. The first call refers to the interaction you wrote.

```json
{"name":"attempt_action","arguments":{"verb":"open","targetId":"gate"}}
```

The engine checks the bolt, changes the property and rebuilds the visible routes. The garden now has a way in.

```json
{
  "outcome":"succeeded",
  "observations":["The bolt slides back. The gate swings open to the south."],
  "briefing":{
    "exits":["South to the garden"],
    "routes":[{"id":"south","label":"South to the garden"}]
  },
  "remaining":{"actions":4,"reads":2}
}
```

The player sees the exit label. Terra uses the route ID `south` from the updated briefing to request the second step.

```json
{"name":"attempt_action","arguments":{"verb":"move","targetId":"south"}}
```

One live playtest produced this reply.

> The rusty bolt gives way with a clatter as the gate swings open, and you step south into the sheltered garden, where the breeze carries the sharp scent of wild mint along the path leading back north to the dunes.

The kite stays on the dunes. **Undo** once and the gate is shut again. Test “Slide the bolt” alone too. A player who only opened the gate should stay on the dunes. If the bolt is stuck, the first result stops the order. If the model provider fails after the bolt slides, the game can save the confirmed action and report where the order stopped. If the browser loses the response, retry the same request to check its saved result without repeating the action.

### A hidden item becomes available

For example, in The Customs Shed the player asks to open the chest and take a ruby. Here are selected values from the live tool schema before opening.

```json
{"targetId":{"type":"string","enum":["chest","west"]}}
```

The file has a ruby inside, but the player has only guessed. Terra can call `attempt_action` with `{"verb":"open","targetId":"chest"}`. If the lid opens, the ruling reports what became visible. The next schema includes the new target.

```json
{"targetId":{"type":"string","enum":["chest","ruby","west"]}}
```

Terra can now request `{"verb":"take","targetId":"ruby"}`. The engine checks reach and the pickup rule. A ruby visible behind glass may be a valid target for examination and still be out of reach. An interrupting alarm ends the order immediately, even if the lid opened and revealed the ruby.

**Next** · Look up [conditions, details and refusals](FORMAT.md#conditions-details-and-refusals) or [write a test for a compound command](FORMAT.md#how-to-write-a-test-case).

