---
title: Walkthrough · The Last Tram
order: 3
description: Trace a seven-move playtest through the story file, tool requests, engine responses and the words the player saw.
---

# The Last Tram, move by move

The last tram waits across a ravine. How do you call it back? The player starts in the waiting room. On the platform to the east, a signal box takes the fare and a bell signals the tram.

We played this route on the Step 3E.1 engine with **GPT-6.1 Terra**, the default AI Game Master. We chose the seven player commands in advance and recorded the tool calls, their results and the replies the game showed.

## How a move becomes a reply

Suppose a player types “Take the brass token.” You’ve put the token beneath a bench. How does the Game Master know it’s there, and who decides whether the player gets it?

**The engine sets the scene.** It reads your adventure file and the current game state to prepare a **briefing** for the Game Master. Think of it as a note for this moment in the story. The player is in the waiting room. The token is under the bench. The player’s pockets are empty. The engine leaves out secrets the player hasn’t discovered.

**The Game Master asks to act.** Along with the player’s words and the briefing, the model gets a list of tools it can use. A tool is a function the game makes available to the model. To pick up the token, Terra sends back the name of a tool, `attempt_action`, and two details, the verb `take` and the target `token`. That request is a **tool call**. At this point the token is still under the bench.

**The engine decides what happens.** It checks that the token is within reach and can be picked up. It moves the token into the player’s inventory and sends the result back to Terra. If the token were out of reach, the result would explain what prevented the pickup.

**The Game Master takes it from there.** Terra can now describe the pickup or request another action if the player asked for more. For “Take the token and go east,” it could use the result of the pickup to decide what to do next. The game saves the completed actions and the reply together as one turn.

The model gets instructions as well as facts. For instance, the instructions tell Terra to reproduce an inscription marked `literal` word for word. Other fields, such as `here`, carry their own context in plain English. A visible route or object gives the player something to try. Only the engine can confirm that an attempt succeeds.

## How to read the examples

Each move begins with a piece of **your adventure file**. That’s the part you write. The next three boxes follow the conversation between the game and Terra. We’ve left out call IDs and repeated details, and expanded the JSON text inside `arguments` and `output` so you can read it.

1. **Briefing.** The engine describes the current scene in `locationDescription` and lists the player’s possessions in `carrying`. We’ve pulled the names of the story’s custom actions into a short list called `actionIds`. Built-in verbs such as `take` and `examine` are always part of the game’s vocabulary, so they don’t appear in that list.
2. **Tool call.** Terra names a tool and supplies its arguments. It can ask to try an action even when a rule might block it.
3. **Result.** The engine reports the outcome and any visible changes. Terra uses those facts to write the reply.

A **model request** is a message from the game to Terra. A **tool call** goes the other way. On the first move the game contacts Terra twice, once to choose the action and again to describe the result. Compare that with the player’s next move, **east**.

[Open the recorded examples as JSON](examples/tram.json)

## 1. Pick up the fare

**Player** · Take the brass token

The token starts on the floor. Once it is held, the room must stop describing it there.

**Adventure file**

```json
{
  "objects": [
    {
      "id": "token",
      "room": "waiting-room",
      "portable": true,
      "initialDescription": "A brass token glints beneath the bench."
    }
  ]
}
```

**Briefing**

The waiting room is empty except for the player. The token is visible under the bench, and the player is carrying nothing.

```json
{
  "text": "Take the brass token",
  "briefing": {
    "locationDescription": "Location: Waiting room. You're alone in the waiting room of a mountain tram station. Outside, the last tram sits across a ravine. A notice reads OUT OF HOURS — SIGNAL FROM THE PLATFORM. A brass token glints beneath the bench. The platform door stands open to the east.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra chooses the built-in verb `take` and identifies the token as its target.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "take",
    "target": "token"
  }
}
```

**Result**

The engine confirms the pickup. The change from an empty inventory to one brass token is the evidence Terra needs.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "observations": [
      "Brass token added to inventory."
    ],
    "facts": {
      "changed": [
        "inventory: [] → [\"Brass token\"]"
      ]
    }
  }
}
```

**What the player saw**

> You pick up the brass token.

## 2. Walk east

**Player** · east

The exact word `east` selects one known route. The engine runs the movement rules and builds the scene. This move used zero model requests and zero tool calls.

**Adventure file**

```json
{
  "rooms": [
    {
      "id": "waiting-room",
      "routes": [
        {
          "id": "east",
          "to": "platform",
          "label": "East to platform",
          "aliases": [
            "east",
            "e",
            "platform",
            "outside"
          ]
        }
      ]
    }
  ]
}
```

**Local move**

```json
{
  "text": "east",
  "modelRequests": 0
}
```

**What the player saw**

> The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.

## 3. Find the inscription

**Player** · Read the lettering on the box

The player noticed a detail in the platform description and wants a closer look.

**Adventure file**

```json
{
  "objects": [
    {
      "id": "box",
      "name": "Signal box",
      "examination": "A tiny tram emblem is stamped above the round brass slot. Below it, an inscription reads:",
      "clue": "One fare. Two rings."
    }
  ]
}
```

**Briefing**

The player has reached the platform with the token. The scene mentions tiny lettering but leaves its words for the player to discover.

```json
{
  "text": "Read the lettering on the box",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "Brass token"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra treats “read” as a request to examine the signal box.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "examine",
    "target": "box"
  }
}
```

**Result**

The engine supplies the exact inscription in `literal`. The journal gains a clue even though the inventory and exits stay the same.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "observed",
    "observations": [
      "A tiny tram emblem is stamped above the round brass slot. Below it, an inscription reads:"
    ],
    "literal": "One fare. Two rings.",
    "facts": {
      "changed": []
    }
  }
}
```

**What the player saw**

> A tiny tram emblem is stamped above the slot. Beneath it, the inscription reads: “One fare. Two rings.”

## 4. Pay

**Player** · Put my token in the slot

The box accepts one particular object. The engine moves it out of inventory before the Game Master describes the result.

**Adventure file**

```json
{
  "interactions": [
    {
      "id": "insert",
      "target": "box",
      "effect": {
        "type": "store",
        "item": "token",
        "implicit": [
          "pay",
          "pay now",
          "pay the fare",
          "pay my fare"
        ],
        "missing": "You have no fare to put in the slot.",
        "rejected": "The signal box only has a round slot.",
        "success": "The brass token slides into the slot and drops out of reach. The bell mechanism clicks free."
      }
    }
  ]
}
```

**Briefing**

The token is still in the player’s bag. The box is within reach.

```json
{
  "text": "Put my token in the slot",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "Brass token"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra chooses `insert`, naming the box as the recipient and the token as the item.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "insert",
    "target": "box",
    "item": "token"
  }
}
```

**Result**

The token leaves the inventory. The click tells the player that the bell is ready.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "observations": [
      "The brass token slides into the slot and drops out of reach. The bell mechanism clicks free."
    ],
    "facts": {
      "changed": [
        "inventory: [\"Brass token\"] → []"
      ]
    }
  }
}
```

**What the player saw**

> The token slips into the slot and drops out of reach. The bell mechanism clicks free.

## 5. Hear the first ring

**Player** · Ring the bell

A paid ring advances the `calls` counter. The rule below describes what happens before it reaches its limit.

**Adventure file**

```json
{
  "interactions": [
    {
      "id": "ring",
      "requires": [
        {
          "if": {
            "inside": "token",
            "container": "box"
          },
          "event": "The bell gives a dry click.",
          "otherwise": "Beside it, the round brass slot is empty."
        }
      ],
      "effect": {
        "type": "advance",
        "counter": "calls",
        "event": "The bell rings",
        "progress": "Across the gorge, the tram hasn't moved."
      }
    }
  ]
}
```

**Briefing**

The box has accepted the fare. The tram is still across the gorge.

```json
{
  "text": "Ring the bell",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra requests a single ring of the bell.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "ring",
    "target": "bell",
    "count": 1
  }
}
```

**Result**

The engine reports the sound and the stationary tram. It remembers the ring privately, so the visible changes list is empty.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "observations": [
      "The bell rings once.",
      "Across the gorge, the tram hasn't moved."
    ],
    "facts": {
      "changed": []
    }
  }
}
```

**What the player saw**

> The bell rings once. Across the gorge, the tram remains still.

## 6. Call the tram

**Player** · Ring it again

The rest of the same `ring` rule explains what happens when the `calls` counter reaches two.

**Adventure file**

```json
{
  "counters": [
    {
      "id": "calls",
      "limit": 2
    }
  ],
  "interactions": [
    {
      "id": "ring",
      "effect": {
        "complete": "The tram glides up to the platform and opens its doors.",
        "repeat": "continue",
        "after": "The tram stays at the platform. Its doors stay open."
      }
    }
  ]
}
```

**Briefing**

The player is still on the platform. The previous exchange gives “it” a clear meaning.

```json
{
  "text": "Ring it again",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra requests one more ring. Asking for two now would count the first ring twice.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "ring",
    "target": "bell",
    "count": 1
  }
}
```

**Result**

The tram arrives. The new objective tells the player what remains to be done.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "observations": [
      "The bell rings once.",
      "The tram glides up to the platform and opens its doors."
    ],
    "facts": {
      "changed": [
        "objective: \"Call and board the last tram\" → \"Board the tram\""
      ]
    }
  }
}
```

**What the player saw**

> The bell rings once. The tram glides across to the platform and opens its doors.

## 7. Board

**Player** · Board the tram

Boarding checks that the tram has arrived. Once the `calls` counter is complete, the `finish` effect ends the game and marks it won.

**Adventure file**

```json
{
  "interactions": [
    {
      "id": "board",
      "target": "tram",
      "requires": [
        {
          "if": {
            "complete": "calls"
          },
          "otherwise": "The tram is still across the ravine."
        }
      ],
      "effect": {
        "type": "finish",
        "ending": "You're aboard. The doors fold shut and the tram carries you out over the ravine toward home."
      }
    }
  ]
}
```

**Briefing**

The tram is at the platform with its doors open.

```json
{
  "text": "Board the tram",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram waits at the platform with its doors open. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ]
}
```

**Tool call**

Terra asks to board the tram.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "board",
    "target": "tram"
  }
}
```

**Result**

The engine confirms that the journey is complete. The final change to `won` ends the game.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "observations": [
      "You're aboard. The doors fold shut and the tram carries you out over the ravine toward home."
    ],
    "facts": {
      "changed": [
        "objective: \"Board the tram\" → \"Journey complete\"",
        "won: false → true"
      ]
    }
  }
}
```

**What the player saw**

> You step aboard, and the doors fold shut. The tram carries you out over the ravine toward home. Journey complete.

Next, [follow the tool loop](ENGINE.md#when-the-first-action-reveals-the-next) when one command changes what the player can do next. The [format reference](FORMAT.md) describes each field.
