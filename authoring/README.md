---
title: Writing an adventure
slug: /
order: 1
description: Design a playable Classic story and follow one move from the player's words to the next scene.
---

# Writing an adventure for AI Adventure

Imagine a tabletop Game Master opening a published adventure at the table. The book knows where the key is, why the ferryman refuses to sail and what happens if the tide turns. The Game Master listens to the players and brings that material to life. A player should be able to say “I fish the key out with the hook” without guessing the exact words the author typed.

**The adventure file is the book.** You design the interactive story, the world, the puzzles, the atmosphere and what it should feel like to play. An authoring AI can turn those decisions into a file. You can work entirely in plain language. The best starting point is a small moment you want a player to experience.

> I want a child to get a kite back before a storm. The player should notice a rattling gate and work out how to open it. Let them go through without the kite, realize their mistake and come back. Keep the writing warm and brisk.

[Play through this example on paper](#one-turn-through-the-engine) or open [the complete file](templates/starter.json). If you're working with an AI, give it this guide, the [format reference](FORMAT.md) and the [design principles](PRINCIPLES.md).

## How one move works

![The player makes a move. The Game Master proposes an action. The engine checks it against the adventure and the current state. The Game Master describes the confirmed result.](turn.svg)

The engine prepares two briefings. Before a ruling it describes the visible scene and possible actions. After the ruling it supplies the events, discoveries and resulting scene. The Game Master never needs the whole book or a list of secret answers. Short controls such as inventory can go straight to the engine.

## Who decides what?

- **You** choose what matters. Sliding the bolt opens the gate. Getting the kite home wins.
- **Your authoring AI** turns that design into rooms, objects and rules. It tests more than one path.
- **The Game Master** interprets the player's words and tells the story. “Draw back the rusty bolt” can mean opening the gate.
- **The engine** checks the action, updates the world and reports the facts. The south exit opens. The kite stays on the grass until someone takes it.

The current format supports **Classic** play. Give players freedom to phrase a supported action. If the author never provided a way to climb the fence, a convincing sentence cannot move the player over it. Adaptive rulings, free-form NPC behavior and executable extensions are future work. A story that needs them deserves a design conversation before an AI writes the file.

## One turn through the engine

Start on the dunes. A kite flutters in the grass. A rusty bolt holds the gate shut. The player types **“Slide the bolt.”**

1. The Game Master receives the visible scene and the actions available here. It proposes opening the gate.
2. The engine checks that the gate is reachable and closed. It sets the gate's switch to true. Both the opening in the scenery and the way south now exist.
3. The Game Master receives the result, the updated scene, the player's words and recent exchanges. It might say *“The bolt squeals. A gust catches the gate and swings it south.”*
4. A second attempt finds the gate already open. Walking south without the kite reaches the garden but leaves the goal unfinished. The way north makes the mistake recoverable.

The game remembers the gate even if the conversation moves on. A narration failure leaves the action intact and the player gets a short factual account. An interpretation failure changes nothing.

## Under the hood of the same move

![Two Game Master calls surround a rules check. The open action either changes the gate switch or returns an already-open obstacle. Both paths supply facts for narration and saving.](turn-detail.svg)

[Open the detailed diagram on its own](turn-detail.svg) to zoom in.

**How tool calls work today.** The first Gemini call returns a structured action proposal. The harness validates it and calls the engine on the player's behalf. The names in the diagram are TypeScript calls. Gemini has no direct write access to a save. An adventure author defines an action in the file and never has to program a tool.

Here are the important fields from the **first briefing**. The Game Master can see what the player can attempt. The engine keeps the prerequisites and effects.

```json
{
  "text": "Slide the bolt.",
  "briefing": {
    "actions": [{"id": "open", "target": "gate", "available": true}]
  }
}
```

The proposal names the verb and the target. Once the checks pass, the engine applies the authored switch effect. The saved value goes from `false` to `true`. The room and the exits are calculated again. The **second briefing** now includes the result.

```json
{
  "action": "open",
  "outcome": "succeeded",
  "observations": ["The bolt slides back. The gate swings open to the south."],
  "briefing": {"exits": ["South to the garden"]}
}
```

These are excerpts. The voice, current scene and recent conversation help the Game Master choose the words. On the second attempt the result is `blocked` and the observation is “The gate is already open.” A blocked attempt is a valid turn. A malformed proposal cannot open anything. If the second call fails, the confirmed facts still reach the player.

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

## Try it, then try to break it

From the repository root with Node 24, run these commands or ask your authoring AI to run them. They use a disposable local game. Each line starts over. No account, model calls or hosting are involved.

```sh
node scripts/try-adventure.mjs authoring/templates/starter.json "take kite" "slide bolt" south
node scripts/try-adventure.mjs authoring/templates/starter.json "slide bolt" south
node scripts/try-adventure.mjs authoring/templates/starter.json "slide bolt" south north "take kite" south
```

Expect a win, an unfinished visit to the garden, then a win after going back. Run the command with just the file path to check that it loads. Replace the path with your draft to try your own moves. The final scene reports `won`. A successful command only means the file ran. Read the result.

For a closer look, put `--trace` immediately after the file path. Each resolved turn shows its action, outcome and recorded changes. Check the journal and scene as well. A tracing line is for the author only.

Append `undo` after a winning move to return to the previous decision. Append `restore` to return to the last safe point, or `restart` to start fresh in the same command. These controls use the same history rules as the website. To check that learning rewinds, try a discovery, `journal`, `undo`, then `journal` again. Read the final scene for stale details such as a blank register after the player signed it.

Offline play uses a limited interpreter and factual replies. It tests the rules. To judge natural phrasing, humor, missed clues and fair surprises, also try unfamiliar wording with the live Game Master in an authorized test. The website loads selected adventures only. Saving a draft never publishes it.

## A brief you can give an authoring AI

> Ask what I want a player to notice, feel and decide. Sketch a map, a winning path and a recoverable mistake in plain English. Tell me which ideas need new mechanics. Build one small Classic adventure using the starter and format reference. Keep secrets out of public text. Run the winning path, a blocked action, a repeated action and a recovery. Show me the actual replies and what changed. Tell me which tests still need a live model or a human player.

Use the [format reference](FORMAT.md) for fields and constraints, and [writing principles](PRINCIPLES.md) for puzzles, pacing, playtests and hints.
