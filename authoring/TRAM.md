---
title: Walkthrough · The Last Tram
order: 3
description: Trace a seven-move playtest through the story file, tool requests, engine responses and the words the player saw.
---

# The Last Tram, move by move

The last tram waits across a ravine. How do you call it back? In this short Classic game, you define two rooms, a fare and a bell. In this recorded run, Gemini interpreted the player’s words. The engine decides whether the fare was paid and counts the rings.

Terra is now the default for live play. Both models use the same game rules and tools. We kept the original replies and the Gemini message format here so you can compare the actual calls with their results.

These are seven moves from a **live Gemini playtest** using a scripted set of player commands. Each example pairs part of the adventure file with the exchange it produced. The first box is for the author. Private conditions and undiscovered clues stay out of the Game Master's briefing.

The second box shows selected fields. We list the IDs of the declared story actions, including blocked ones, separately from the briefing, omit call IDs and leave out earlier dialogue and unchanged context. A tool call is a request from Gemini to the game. On these turns, one model request chose a tool and another turned its result into prose. Watch what happens on **east**.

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

**Briefing, tool call and result**

```json
{
  "text": "Take the brass token",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Waiting room. You're alone in the waiting room of a mountain tram station. Outside, the last tram sits across a ravine. A notice reads OUT OF HOURS — SIGNAL FROM THE PLATFORM. A brass token glints beneath the bench. The platform door stands open to the east.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "verb": "take",
      "target": "token"
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> You reach beneath the bench and pick up the brass token.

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

The inscription is a literal. Gemini can describe its surroundings freely, but the words on the box must survive exactly.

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

**Briefing, tool call and result**

```json
{
  "text": "Read the lettering on the box",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "Brass token"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "target": "box",
      "verb": "examine"
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> A tiny tram emblem is stamped above the round brass slot. Below it, the scratched inscription reads: "One fare. Two rings."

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

**Briefing, tool call and result**

```json
{
  "text": "Put my token in the slot",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "Brass token"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "verb": "insert",
      "target": "box",
      "item": "token"
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> The brass token slides into the slot and drops out of reach with a soft clatter, and the bell mechanism clicks free.

## 5. Hear the first ring

**Player** · Ring the bell

The first ring advances a private counter. The player hears the bell and can tell that the tram has stayed put. An empty list of visible changes does not mean the engine forgot the ring.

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

**Briefing, tool call and result**

```json
{
  "text": "Ring the bell",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "verb": "ring",
      "count": 1,
      "target": "bell"
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> The bell sounds once, its clear chime echoing out over the chasm. Across the gorge, the tram remains motionless.

## 6. Call the tram

**Player** · Ring it again

“It” refers to the bell. The second strike reaches the limit. The new objective is visible before Gemini writes the reply.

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

**Briefing, tool call and result**

```json
{
  "text": "Ring it again",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "target": "bell",
      "verb": "ring",
      "count": 1
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> The bell chimes a second time, clear and sharp against the mountain air. Across the gorge, cables hum into motion as the tram glides smoothly over to the platform and slides its doors open.

## 7. Board

**Player** · Board the tram

The boarding rule checks the counter. The ending and the victory state come from the same confirmed operation.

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

**Briefing, tool call and result**

```json
{
  "text": "Board the tram",
  "modelRequests": 2,
  "briefing": {
    "here": "Location: Platform. The platform hangs over a steep ravine. The last tram waits at the platform with its doors open. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
    "carrying": "nothing"
  },
  "actionIds": [
    "insert",
    "ring",
    "board"
  ],
  "functionCall": {
    "name": "attempt_action",
    "args": {
      "target": "tram",
      "verb": "board"
    }
  },
  "functionResponse": {
    "name": "attempt_action",
    "response": {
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
}
```

**What the player saw**

> You step inside, and the doors fold shut behind you. With a gentle shudder, the tram glides away from the platform, carrying you out over the deep ravine toward home.

Next, [follow the tool loop](ENGINE.md#when-the-first-action-reveals-the-next) when one command changes what the player can do next. The [format reference](FORMAT.md) describes each field.
