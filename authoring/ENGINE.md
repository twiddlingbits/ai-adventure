---
title: How a move works
order: 4
description: Follow the gate puzzle through a rule check, a newly visible exit, and a single saved turn.
---

# How a move works

The [tram walkthrough](TRAM.md) showed a counter changing across several moves. These diagrams use a simpler example, a gate with two states. In [The Kite Line](templates/starter.json), a player can say **“Slide the bolt”** or **“Draw back the rusty bolt.”** Both can mean **open the gate**. You write the rule once. The live Game Master interprets the wording. The engine checks whether the action can succeed in this particular game.

An adventure file works like a published scenario in the hands of a tabletop Game Master. It supplies the setting, voice, objects and rules. The engine keeps a separate record of each playthrough. When the gate opens, that player's record changes. The next player still finds it shut.

## One move at a glance

The player is on the dunes. The kite is still in the grass. The gate is shut.

![The player asks to slide the bolt. The Game Master proposes opening the gate. The engine checks the gate and opens it. The Game Master describes the result. The south exit appears and the kite stays put.](turn.svg)

[Enlarge the overview](turn.svg)

## What the Game Master can do

In **Classic**, your file determines which actions can change the world. The engine already knows how to take a portable object, examine it, drop it or follow an exit. You define special actions like opening the gate. If the player tries to climb the fence, the Game Master can acknowledge the idea. The player can reach the garden only by a route the file allows.

The engine gives the Game Master a set of actions to choose from. The harness coordinates the turn, checks what Gemini requests and runs the corresponding operation. Gemini cannot edit the saved game or run arbitrary code. You can add an interaction using an existing effect without writing a tool.

## Inside a live turn

The default live version asks Gemini for a structured proposal and then asks it to narrate the result. The two branches below show the first attempt and a later repeat. The names in monospace are calls inside the game. The JSON boxes show selected fields. The [experimental tool version](#when-the-first-action-reveals-the-next) can also make a new choice after seeing an earlier result.

![The engine sends a briefing to Gemini for interpretation, checks the proposed action and either opens the gate or reports that it is already open. Gemini receives the outcome for narration. The backend records the turn.](turn-detail.svg)

[Enlarge the detailed diagram](turn-detail.svg)

### 1. Interpret the request

The first briefing includes what the player can see, the objects in reach, known clues and possible actions. This excerpt shows how your interaction's `meaning` connects a player's verb to an action ID.

```json
{
  "text": "Slide the bolt.",
  "briefing": {
    "actions": [{
      "id": "open", "target": "gate", "available": true,
      "meaning": "Open the garden gate by sliding the bolt."
    }]
  }
}
```

The Game Master can propose this action.

```json
{"kind": "action", "verb": "open", "target": "gate"}
```

### 2. Check the rule and update the world

The engine validates the proposal, checks that the gate is in reach and applies the first matching row below. It checks the actual state even if the proposal sounds plausible.

| Before the attempt | Result | What the player can do next |
| --- | --- | --- |
| Gate shut | `succeeded`. Set the gate switch to `true`. | Go south or stay to pick up the kite. |
| Gate already open | `blocked`. Leave the switch alone. | The south exit remains open. |

The gate, its description and the exit all read the same switch. Neither attempt moves the kite. An unsupported proposal cannot grant a shortcut. If interpretation fails altogether, the move makes no change.

### 3. Describe and save the result

The second briefing includes the updated scene and what actually happened. The following excerpt shows the game data prepared for Gemini on the first attempt.

```json
{
  "action": "open",
  "outcome": "succeeded",
  "observations": ["The bolt slides back. The gate swings open to the south."],
  "briefing": {"exits": ["South to the garden"]}
}
```

The voice and recent exchanges help the Game Master tell the story. It might reply *“The bolt squeals. A gust catches the gate and swings it south.”* On a repeat it receives the obstacle *“The gate is already open.”* A blocked action still gets a reply. If narration fails, the engine uses its factual account and keeps the result. The backend records the reply and updated game together.

### When the path differs

- **Inventory and other controls** can return directly. A simple direction can skip interpretation. A clarification can skip narration.
- **A request can contain up to three actions.** The default interpreter chooses from what is already in view. Try “take kite and slide bolt”, then “south” once the exit appears. The engine checks each accepted step against the preceding result and stops at a blocked step. An author can also specify [which resource warnings interrupt an order](FORMAT.md#light-battery-life-and-other-limited-supplies).
- **Offline testing** uses a limited interpreter and factual replies. It exercises the rules without either Gemini call.

## How the file fits together

One JSON document contains the starting world and the rules. Each run has its own changing state. These excerpts from [The Kite Line](templates/starter.json) show parts of that document.

### 1. Give the player a reason to act

```json
{
  "premise": "A kite has landed on the dunes. Get it back to the garden before the wind picks up.",
  "voice": "Warm and brisk. Let the wind do most of the talking.",
  "startRoom": "dunes"
}
```

The wind creates urgency in the writing. It doesn't start a countdown. If time should actually run out, choose a supported resource rule and test it. The objective in the interface is also separate from the rule that decides victory.

### 2. Put each fact in one place

The gate is a fixed object in the dunes. It begins shut. The name can change without breaking references to its stable ID.

```json
{
  "id": "gate", "name": "Gate", "room": "dunes",
  "aliases": ["bolt"], "switch": false,
  "examination": "The bolt slides sideways."
}
```

Keep “a gate rattles” in the room description. Put “the bolt holds it shut” in a conditional detail. Otherwise the player may stand in front of an open gate and read that it is still bolted.

### 3. Connect an action to a consequence

This entry goes in `interactions`. Read it as “When someone tries to open the gate, first check that it's closed. If it is, open it.”

```json
{
  "id": "open", "label": "open the gate", "target": "gate",
  "aliases": ["open", "slide", "unbolt"],
  "meaning": "Open the garden gate by sliding the bolt.",
  "requires": [
    {"if": {"switched": "gate", "not": true}, "otherwise": "The gate is already open."}
  ],
  "effect": {"type": "switch", "value": true, "success": "The bolt slides back. The gate swings open to the south."}
}
```

The words in `meaning` help the Game Master recognize the intention. The actual change comes from `effect`. The aliases help with wording and offline tests. A player using the live Game Master can say it another way. Try a wrong target too. “Slide the kite” must never open the gate.

### 4. Let the world react

This route belongs in the dunes room's `routes` list. It reads the switch that the action just changed.

```json
{
  "id": "south", "to": "garden", "label": "South to the garden",
  "aliases": ["south", "s", "garden"], "if": [{"switched": "gate"}]
}
```

Give the garden its own route north. Travel is one-way unless you write the return path. The garden's separate `finish` rule checks the player's inventory on arrival.

```json
{
  "finish": {
    "if": [{"held": "kite"}],
    "ending": "You bring the kite into the garden. A small hand reaches for the string."
  }
}
```

Would a player visit the garden for another reason? In [The Hollow That Answers](https://github.com/twiddlingbits/ai-adventure/blob/main/adventures/catalog/the-hollow-that-answers/adventure.json) the hut is also a supply stop. Players can come back for oil and leave for a second treasure. They finish by signing a register. Use a [finish interaction](FORMAT.md#what-changes-the-world) when the player should choose the moment.

## Give the Game Master the right evidence

A lamp burning is an ordinary observation. An echo that answers with two short notes and one long one is essential evidence. The rhythm has to survive a retelling. The exact sentence can change.

```json
{
  "type": "discover",
  "observation": "The echo returns as two short notes followed by one long note.",
  "guidance": "Make the echo feel mysterious and unnatural."
}
```

For an inscription whose **words** matter, use `{"type":"discover","literal":"One fare. Two rings."}` as the effect. If examining an object is enough, put `"clue": "One fare. Two rings."` on the object instead. Don't put the answer in the object's name, aliases or public description. The engine can protect a secret only if the author keeps it out of the opening scene.

## When the first action reveals the next

Try **“Slide the bolt and go south.”** The default interpreter can open the gate and still miss the exit because it chose both actions while the gate was shut. The experimental local Game Master can ask the engine what happened before choosing the next action. The adventure file is identical in both versions.

![The player enters a command. The harness prepares a briefing. Gemini can read facts, try a checked action or write the reply. Each tool returns facts to Gemini. The harness saves one turn and updates the screen.](tool-loop.svg)

[Enlarge the tool loop](tool-loop.svg)

A tool is a request the game knows how to check. For example, `inspect` can read the contents of the bag without changing anything. When a player examines an object to find a hidden inscription, Gemini uses `attempt_action` because that can teach the player something new. A separate `game_control` request handles hints and choices.

Here is the gate example with selected fields from the exchange. The first call refers to the interaction you wrote.

```json
{"name":"attempt_action","args":{"verb":"open","target":"gate"}}
```

The engine checks the bolt, changes the switch and rebuilds the visible routes. The garden now has a way in.

```json
{
  "outcome":"succeeded",
  "observations":["The bolt slides back. The gate swings open to the south."],
  "briefing":{"routes":[{"id":"south","label":"South to the garden"}]},
  "remaining":{"actions":2,"reads":2}
}
```

Because the player also asked to go south, Gemini can now request travel.

```json
{"name":"attempt_action","args":{"verb":"move","target":"south"}}
```

One live playtest produced this reply.

> The rusty bolt gives way with a clatter as the gate swings open, and you step south into the sheltered garden, where the breeze carries the sharp scent of wild mint along the path leading back north to the dunes.

The kite stays on the dunes. **Undo** once and the gate is shut again. Test “Slide the bolt” alone too. A player who only opened the gate should stay on the dunes. If the bolt is stuck, the first result stops the order. If the connection fails after the bolt slides, the game can still save that confirmed action and tell the player where it stopped.
