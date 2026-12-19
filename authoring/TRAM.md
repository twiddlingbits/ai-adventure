---
title: Walkthrough · The Last Tram
order: 3
description: Trace a seven-move playtest through the story file, tool requests, engine responses and the words the player saw.
---

# The Last Tram, move by move

The last tram waits across a ravine. How do you call it back? The player starts in the waiting room. On the platform to the east, a signal box takes the fare and a bell signals the tram.

We played this route on the Step 3E.1 engine with **GPT-6.1 Terra**, the default AI Game Master. We chose the seven player commands in advance and recorded the tool calls, their results and the replies the game showed.

## How to read the walkthrough

You write the **adventure file**. The **engine** uses it to keep track of the world and decide what happens when the player tries something. **Terra** reads the player’s words, asks the engine to act when needed and turns the outcome into a reply.

Follow the token from beneath the bench into the player’s pocket. The first move shows the whole exchange. The second shows how the game handles a familiar shortcut. Later, watch how the same request to ring a bell produces two different results.

The JSON boxes show excerpts from your adventure file and the exchange between our game engine and the AI model, Terra in this case. We show the full verb list on the first move. Later moves show which choices changed. We’ve omitted call IDs, earlier dialogue, unchanged rules and parameters for unrelated actions. We’ve also expanded the JSON text in `arguments` and `output` for readability. You only need to write the adventure file.

[Open the recorded examples as JSON](examples/tram.json)

## 1. Pick up the fare

**Player** · Take the brass token

**Adventure file**

You decide where the token starts and whether the player can take it. Here, `startingLocation` puts it in the waiting room and `portable` allows a pickup. The engine shows `initialDescription` while the token is still in its original place.

```json
{
  "objects": [
    {
      "id": "token",
      "startingLocation": "waiting-room",
      "portable": true,
      "initialDescription": "A brass token glints beneath the bench."
    }
  ]
}
```

**Briefing**

Before the first model request, the game engine combines your adventure file with this player’s current game state. It prepares a **briefing**, a summary of what the player can perceive and do right now. The backend, the part of the game that runs on the server, sends that briefing to Terra alongside the player’s words and a list of tools.

Terra reads the briefing to work out which object the player means. Here, `locationDescription` puts a brass token beneath the bench and `carrying` tells Terra the player has nothing in hand. If the player had already taken the token, those fields would tell a different story.

```json
{
  "text": "Take the brass token",
  "briefing": {
    "locationDescription": "Location: Waiting room. You're alone in the waiting room of a mountain tram station. Outside, the last tram sits across a ravine. A notice reads OUT OF HOURS — SIGNAL FROM THE PLATFORM. A brass token glints beneath the bench. The platform door stands open to the east.",
    "carrying": "nothing",
    "storyActions": [
      {"id": "insert", "preconditionsMet": false},
      {"id": "ring", "preconditionsMet": false},
      {"id": "board", "preconditionsMet": false}
    ]
  }
}
```

The `storyActions` list shows the three verbs you added for this adventure. The engine sets `preconditionsMet` to false for all three in the waiting room. Even when it’s true, the engine still checks the particular object the player chooses.

**How Terra knows which verbs to use**

The backend also sends Terra a definition for each tool. The definition of `attempt_action` lists the verbs and targets Terra can name. In the excerpt below, `enum` means “choose one of these values.”

```json
{
  "name": "attempt_action",
  "parameters": {
    "properties": {
      "verb": {
        "type": "string",
        "enum": ["look", "examine", "take", "drop", "move", "sit", "stand", "wait", "insert", "ring", "board"]
      },
      "target": {
        "type": "string",
        "enum": ["bench", "notice", "token", "east"]
      },
      "item": {
        "type": "string",
        "enum": ["bench", "notice", "token"]
      },
      "count": {
        "type": "integer",
        "minimum": 1
      }
    }
  }
}
```

The engine supplies the first eight verbs. Your tram adventure adds `insert`, `ring` and `board`. Targets include objects the player can refer to and routes the player can try. The `item` list contains only objects. The optional `count` lets a player request an action more than once.

Terra can name the token and the east exit, but the bell is still out on the platform. Listing `ring` lets Terra recognize the request even here. It doesn’t give the player permission to ring a distant bell.

**Tool call**

Once Terra understands the request, it decides whether it needs the engine’s help. If the player asks “What’s under the bench?”, the answer is in the briefing. Terra can reply directly. If it needs another public fact, it can ask the engine to look it up with `inspect`.

“Take the brass token” asks for a change in the world. Before Terra can tell the player it happened, it must ask the engine to try the pickup. That request is a **tool call**. Terra sends the tool name, `attempt_action`, and the details the tool needs, `take` for the verb and `token` for the target. The token is still under the bench when Terra sends this message.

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

The engine checks that the token is within reach and portable. It moves the token into the player’s inventory, then sends Terra the **result**. Terra reads `outcome` to learn whether the pickup worked and `facts.changed` to see exactly what changed. If the pickup had failed, Terra would receive the obstacle instead.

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

Terra now has everything it needs to answer. The backend saves the pickup and the reply together as one turn.

> You pick up the brass token.

This move took **two model requests and one tool call**. The backend first contacted Terra to interpret the player’s words. Terra called the tool. The backend then sent the engine’s result back to Terra for the reply. If the player had asked for another action in the same move, Terra could have used the updated briefing to choose the next tool call.

## 2. Walk east

**Player** · east

The engine recognizes `east` as a direction and finds one matching exit. It checks the route and describes the platform itself. The player still gets a complete turn. No briefing or list of tool choices goes to Terra for this move. Notice that the token stays in the bag for the next move.

**Adventure file**

```json
{
  "locations": [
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

The engine prepares a fresh briefing for Terra. Compare `carrying` with the first move. The token has traveled with the player. The platform description mentions tiny lettering without giving away what it says.

```json
{
  "text": "Read the lettering on the box",
  "briefing": {
    "locationDescription": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "Brass token",
    "storyActions": [
      {"id": "insert", "preconditionsMet": true},
      {"id": "ring", "preconditionsMet": false},
      {"id": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

Now that the player has walked east, the engine includes the signal box, bell and tram among Terra’s targets. The token is here too because the player carried it onto the platform. The eleven verbs are unchanged.

```json
{
  "target": {
    "type": "string",
    "enum": ["token", "box", "bell", "tram", "west"]
  },
  "item": {
    "type": "string",
    "enum": ["token", "box", "bell", "tram"]
  }
}
```

**Tool call**

Terra calls `attempt_action` to examine the signal box. Reading can uncover a clue and add it to the journal. A simple lookup with `inspect` could only return information the player already has.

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

The engine sends the inscription in `literal`. The Game Master’s instructions say to quote that field word for word. The discovery goes into the journal even though the inventory and exits stay the same.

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

> A tiny tram emblem is stamped above the slot. Below it, the inscription reads: “One fare. Two rings.”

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
    "carrying": "Brass token",
    "storyActions": [
      {"id": "insert", "preconditionsMet": true},
      {"id": "ring", "preconditionsMet": false},
      {"id": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

The choices are the same as on the last move. This time Terra needs two object IDs. The box is the target and the token is the item being offered. The `item` list excludes west because an exit cannot be offered as payment.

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

> The token slips into the slot and drops out of reach. Beside the box, the bell mechanism clicks free.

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
    "carrying": "nothing",
    "storyActions": [
      {"id": "insert", "preconditionsMet": false},
      {"id": "ring", "preconditionsMet": true},
      {"id": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

The token has disappeared from both lists. Terra can still name the `insert` action, but the box has already taken the fare. The bell is ready for the first ring.

```json
{
  "target": {
    "type": "string",
    "enum": ["box", "bell", "tram", "west"]
  },
  "item": {
    "type": "string",
    "enum": ["box", "bell", "tram"]
  }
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
    "carrying": "nothing",
    "storyActions": [
      {"id": "insert", "preconditionsMet": false},
      {"id": "ring", "preconditionsMet": true},
      {"id": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

The verb, target and item lists are unchanged from the first ring. Terra sends the same tool call again. The engine remembers the earlier ring.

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

> The bell rings once more. The tram glides across to the platform and opens its doors.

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
    "carrying": "nothing",
    "storyActions": [
      {"id": "insert", "preconditionsMet": false},
      {"id": "ring", "preconditionsMet": true},
      {"id": "board", "preconditionsMet": true}
    ]
  }
}
```

**Tool choices**

The verbs, targets and items are unchanged. What changed is the check on `board`. Compare its `preconditionsMet` value with the previous move. The tram was visible across the gorge all along, but only now can the player step aboard.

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

> You step aboard. The doors fold shut, and the tram carries you out over the ravine, toward home. Journey complete.

Next, [follow the tool loop](ENGINE.md#when-the-first-action-reveals-the-next) when one command changes what the player can do next. The [format reference](FORMAT.md) describes each field.
