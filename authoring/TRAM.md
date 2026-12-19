---
title: Walkthrough · The Last Tram
order: 3
description: Trace nine real moves through the adventure file, Gemini calls and engine results, from picking up a fare to boarding the tram.
---

# The Last Tram, move by move

You’re alone in a mountain station. The last tram is across the ravine. A brass token glints beneath the bench. How do you get home?

This is a **live Gemini playtest** of a two-room Classic adventure. We took the token, tried to pay in the wrong room, walked east, inspected the signal box and tried the bell. After paying, we rang twice and boarded. Two mistakes taught us how the station works.

The most revealing moves are [paying too soon](#2-try-to-pay-in-the-wrong-room), [walking east](#3-walk-east) and [ringing once after paying](#7-ring-once-after-paying). Compare the words the player saw with the facts the engine recorded.

## Reading the calls

This recording shows the original proposal and narration approach. For a move where Gemini gets to see the result of one action before it chooses the next, see [the gate and the newly opened route](ENGINE.md#when-the-first-action-reveals-the-next).

We ran the local engine with Gemini 3.8 Flash through Turn Zero. All nine replies below came from the model. The game made eight calls to interpret moves and nine to narrate results. No fallback text was needed. Other runs can produce different wording.

The code that coordinates a move is called the **harness**. It handles three tasks.

1. **Interpret.** The harness calls `gm.interpret({text, briefing})`. Gemini returns a JSON action proposal. A recognized direction can skip this call.
2. **Resolve.** The harness validates the proposal and runs `resolve(adventure, state, proposal)` for these single actions. The engine decides what succeeds and updates the playthrough. In this version Gemini proposes actions in JSON. The harness makes the tool calls.
3. **Narrate.** The harness calls `gm.narrate(input)` with the result and updated scene. Gemini echoes the engine’s outcome and writes a line for the player. If it changes the outcome label or omits a required quotation, the engine uses its own factual reply.

Each move pairs an excerpt from the adventure file with a compact record of the calls. The labels `interpret`, `resolve` and `narrate` group related fields for reading. The game passes the interpretation output to the engine as the proposal. The examples omit unrelated fields and show selected state after resolution. Use the [starter](templates/starter.json) for a complete, playable file.

[Open the full playtest JSON](examples/tram.json) for the complete game context sent in each model call, including recent exchanges, and the returned JSON. It omits system instructions, provider settings and connection details. The `state` fields are for you. Gemini received only the data inside each call's `input`.

## 1. Take the token

**Player** · `take token`

> You take the brass token.

The token is portable and starts in the waiting room. Taking it is built in. We only need to define the object.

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

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "take token",
      "briefing": {"objects": [{"id": "token", "portable": true}]}
    },
    "output": {"kind": "action", "verb": "take", "target": "token"}
  },
  "resolve": {
    "outcome": "succeeded",
    "state": {"positions": {"token": {"kind": "held"}}}
  },
  "narrate": {
    "input": {
      "action": "take",
      "outcome": "succeeded",
      "observations": ["Brass token added to inventory."]
    },
    "output": {"outcome": "succeeded", "line": "You take the brass token."}
  }
}
```

The token leaves the floor and enters the inventory. The next scene can now omit the glint beneath the bench.

## 2. Try to pay in the wrong room

**Player** · `pay`

> There is nowhere to pay here; the brass token remains in your hand.

The payment interaction targets the signal box. Its `remote` message explains what happens when that target is out of reach.

```json
{
  "interactions": [
    {
      "id": "insert",
      "target": "box",
      "remote": "There is nowhere to pay here."
    }
  ]
}
```

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "pay",
      "briefing": {
        "actions": [{
          "id": "insert", "aliases": ["pay"],
          "available": false, "meaning": "No target here."
        }]
      }
    },
    "output": {"kind": "action", "verb": "insert"}
  },
  "resolve": {"outcome": "blocked", "state": {"positions": {"token": {"kind": "held"}}}},
  "narrate": {
    "input": {
      "action": "insert",
      "outcome": "blocked",
      "observations": ["There is nowhere to pay here.", "You still have the brass token."]
    },
    "output": {
      "outcome": "blocked",
      "line": "There is nowhere to pay here; the brass token remains in your hand."
    }
  }
}
```

Gemini recognizes the intent even though there is no box here. The engine blocks the payment. The player still has the token. Compare [the same request on the platform](#6-pay-on-the-platform).

## 3. Walk east

**Player** · `east`

> You step east onto the platform, suspended over a steep ravine with the last tram sitting idle across the gorge. Bolted to the railing is a signal box with a round brass slot, tiny scratched lettering beneath it, and an adjacent bell; the waiting room lies back to the west.

The waiting room defines an exit named `east`. The engine matches the word to that exit and constructs a move locally. **There is no interpretation call.**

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
          "aliases": ["east", "e", "platform", "outside"]
        }
      ]
    }
  ]
}
```

**One Gemini call** · Match the exit locally, resolve, narrate

```json
{
  "local": {
    "text": "east",
    "proposal": {"kind": "action", "verb": "move", "target": "east"}
  },
  "resolve": {"outcome": "succeeded", "state": {"room": "platform"}},
  "narrate": {
    "input": {
      "action": "move",
      "outcome": "succeeded",
      "briefing": {
        "here": "Location: Platform. The platform hangs over a steep ravine. The last tram sits across the gorge. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The waiting room is west.",
        "exits": ["West to waiting room"]
      }
    },
    "output": {
      "outcome": "succeeded",
      "line": "You step east onto the platform, suspended over a steep ravine with the last tram sitting idle across the gorge. Bolted to the railing is a signal box with a round brass slot, tiny scratched lettering beneath it, and an adjacent bell; the waiting room lies back to the west."
    }
  }
}
```

The engine checks the route and moves the player first. Gemini's only job on this turn is to describe the platform. Compare the new location and the west exit in its input with the reply.

## 4. Read the inscription

**Player** · `examine box`

> A tiny tram emblem is stamped above the round brass slot, and the scratched lettering below it reads: "One fare. Two rings."

The box has an inscription in `clue`. The scene mentions the tiny lettering so the player has a reason to look.

```json
{
  "objects": [{"id": "box", "room": "platform", "clue": "One fare. Two rings."}]
}
```

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "examine box",
      "briefing": {"objects": [{"id": "box", "portable": false}]}
    },
    "output": {"kind": "action", "verb": "examine", "target": "box"}
  },
  "resolve": {"outcome": "observed", "state": {"clues": ["box"]}},
  "narrate": {
    "input": {
      "action": "examine",
      "outcome": "observed",
      "observations": [
        "A tiny tram emblem is stamped above the round brass slot. Below it, an inscription reads:"
      ],
      "literal": "One fare. Two rings."
    },
    "output": {
      "outcome": "observed",
      "line": "A tiny tram emblem is stamped above the round brass slot, and the scratched lettering below it reads: \"One fare. Two rings.\""
    }
  }
}
```

The engine sends the exact words in `literal` and records the discovery. Reading helps the player solve the puzzle. A player who already knows the signal can still use it.

## 5. Ring before paying

**Player** · `ring bell`

> You ring the bell, but it produces only a dry click; beside it, the round brass slot remains empty.

The bell requires a token inside the signal box. Carrying one is insufficient. The author supplies both a sound and an explanation for this failed attempt.

```json
{
  "interactions": [
    {
      "id": "ring",
      "target": "bell",
      "requires": [
        {
          "if": {"inside": "token", "container": "box"},
          "event": "The bell gives a dry click.",
          "otherwise": "Beside it, the round brass slot is empty."
        }
      ]
    }
  ]
}
```

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "ring bell",
      "briefing": {"actions": [{"id": "ring", "available": false, "target": "bell"}]}
    },
    "output": {"kind": "action", "verb": "ring", "count": 1, "target": "bell"}
  },
  "resolve": {"outcome": "blocked", "state": {"counters": {"calls": 0}}},
  "narrate": {
    "input": {
      "action": "ring",
      "outcome": "blocked",
      "observations": [
        "The bell gives a dry click.",
        "Beside it, the round brass slot is empty."
      ]
    },
    "output": {
      "outcome": "blocked",
      "line": "You ring the bell, but it produces only a dry click; beside it, the round brass slot remains empty."
    }
  }
}
```

The dry click tells the player the handle moved. The empty slot explains the obstacle. The bell counter stays at zero.

## 6. Pay on the platform

**Player** · `pay`

> The brass token slides into the slot and drops out of reach with a muffled clatter, and the bell mechanism clicks free.

Gemini sees the interaction’s `meaning`, which explains what plain payment means. It proposes `insert` without naming an item. The `store` effect identifies the accepted fare. The `implicit` list is for the offline interpreter.

```json
{
  "interactions": [
    {
      "id": "insert",
      "target": "box",
      "meaning": "Offer an item to the slot. Plain payment uses the usual fare.",
      "effect": {
        "type": "store",
        "item": "token",
        "implicit": ["pay", "pay now", "pay the fare", "pay my fare"]
      }
    }
  ]
}
```

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "pay",
      "briefing": {
        "actions": [{
          "id": "insert", "available": true, "target": "box",
          "meaning": "Offer an item to the slot. Plain payment uses the usual fare."
        }]
      }
    },
    "output": {"kind": "action", "verb": "insert", "target": "box"}
  },
  "resolve": {
    "outcome": "succeeded",
    "state": {"positions": {"token": {"kind": "inside", "container": "box"}}}
  },
  "narrate": {
    "input": {
      "action": "insert",
      "outcome": "succeeded",
      "observations": [
        "The brass token slides into the slot and drops out of reach. The bell mechanism clicks free."
      ]
    },
    "output": {
      "outcome": "succeeded",
      "line": "The brass token slides into the slot and drops out of reach with a muffled clatter, and the bell mechanism clicks free."
    }
  }
}
```

The engine moves the token into the box. One change removes the token from inventory and satisfies the bell's prerequisite. The game needs no separate paid flag.

## 7. Ring once after paying

**Player** · `ring bell`

> The bell rings out once across the ravine, but the tram remains motionless on the far side.

The adventure defines a counter called `calls` with a limit of two. The `advance` effect describes what happens below that limit.

```json
{
  "counters": [{"id": "calls", "limit": 2}],
  "interactions": [
    {
      "id": "ring",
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

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "ring bell",
      "briefing": {"actions": [{"id": "ring", "available": true, "target": "bell"}]}
    },
    "output": {"kind": "action", "verb": "ring", "count": 1, "target": "bell"}
  },
  "resolve": {"outcome": "succeeded", "state": {"counters": {"calls": 1}}},
  "narrate": {
    "input": {
      "action": "ring",
      "outcome": "succeeded",
      "observations": ["The bell rings once.", "Across the gorge, the tram hasn't moved."],
      "changed": []
    },
    "output": {
      "outcome": "succeeded",
      "line": "The bell rings out once across the ravine, but the tram remains motionless on the far side."
    }
  }
}
```

The bell sounded and the counter advanced to one. The tram is still across the gorge. Notice that `changed` in the narration input is empty. It compares visible scene fields. The counter is private and the sound reaches Gemini through `observations`.

## 8. Ring a second time

**Player** · `ring bell`

> You ring the bell a second time, and the chime echoes over the gorge as the last tram glides smoothly across the cable to the platform, sliding its doors open.

The player makes the same request. This time the counter reaches its limit. The completed counter also changes the objective.

```json
{
  "interactions": [
    {
      "id": "ring",
      "effect": {
        "type": "advance",
        "counter": "calls",
        "complete": "The tram glides up to the platform and opens its doors."
      }
    }
  ],
  "objectives": {"when": [{"if": [{"complete": "calls"}], "text": "Board the tram"}]}
}
```

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "ring bell",
      "briefing": {"actions": [{"id": "ring", "available": true, "target": "bell"}]}
    },
    "output": {"kind": "action", "verb": "ring", "count": 1, "target": "bell"}
  },
  "resolve": {"outcome": "succeeded", "state": {"counters": {"calls": 2}, "won": false}},
  "narrate": {
    "input": {
      "action": "ring",
      "outcome": "succeeded",
      "observations": [
        "The bell rings once.",
        "The tram glides up to the platform and opens its doors."
      ],
      "briefing": {"objective": "Board the tram"}
    },
    "output": {
      "outcome": "succeeded",
      "line": "You ring the bell a second time, and the chime echoes over the gorge as the last tram glides smoothly across the cable to the platform, sliding its doors open."
    }
  }
}
```

Gemini proposed one strike each time. The engine remembered the first in its counter. Gemini saw the previous ring and reply among the last three exchanges in `recent`, so it could say “a second time” without seeing the counter. Opening the doors gives the player a chance to board. The game is still in progress.

## 9. Board the tram

**Player** · `board`

> You step aboard, the doors folding shut behind you as the tram lifts away and carries you out over the ravine toward home.

The `board` interaction checks that the signal is complete. Only its `finish` effect ends the adventure.

```json
{
  "interactions": [
    {
      "id": "board",
      "target": "tram",
      "requires": [
        {
          "if": {"complete": "calls"},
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

**Two Gemini calls** · Interpret, resolve, narrate

```json
{
  "interpret": {
    "input": {
      "text": "board",
      "briefing": {"actions": [{"id": "board", "available": true, "target": "tram"}]}
    },
    "output": {"kind": "action", "verb": "board", "target": "tram"}
  },
  "resolve": {"outcome": "succeeded", "state": {"won": true}},
  "narrate": {
    "input": {
      "action": "board",
      "outcome": "succeeded",
      "observations": [
        "You're aboard. The doors fold shut and the tram carries you out over the ravine toward home."
      ],
      "briefing": {"objective": "Journey complete"}
    },
    "output": {
      "outcome": "succeeded",
      "line": "You step aboard, the doors folding shut behind you as the tram lifts away and carries you out over the ravine toward home."
    }
  }
}
```

The engine records the win before Gemini describes the departure. The location ID is still `platform`. The trip home is the ending, so the author never needed a third room.

## Try a change

What if one ring were enough? Changing the counter limit to one would bring the tram immediately. The inscription would still promise two rings. Check the clue, hint text, objectives and what happens on an extra ring whenever you revise a rule.

Next, [see the engine diagrams](ENGINE.md) and follow a simpler switch in the starter adventure.
