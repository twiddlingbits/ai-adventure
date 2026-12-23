---
title: The Last Tram, move by move
order: 4
description: Trace a seven-move playtest through the story file, tool requests, engine responses and the words the player saw.
---

# The Last Tram, move by move

The last tram waits across a ravine. How do you call it back? The player starts in the waiting room. On the platform to the east, a signal box takes the fare and a bell signals the tram.

After paying, the player says “Ring the bell,” then “Ring it again.” The first ring leaves the tram across the gorge. The second brings it home. Follow the whole journey below or compare [the first ring](#5-hear-the-first-ring) with [the second](#6-call-the-tram) to see how one number in the rules changes what the player hears.

## How to read the walkthrough

For a quick read, follow the player’s commands and **What the player saw**. For a closer look, trace one action from [the adventure file](https://github.com/twiddlingbits/ai-adventure/blob/main/examples/classic/the-last-tram/adventure.json) to the change it makes. The examples contain the solution.

You write the **adventure file**. The **engine** uses it to keep track of the world and decide what happens when the player tries something. **Terra** reads the player’s words, asks the engine to act when needed and turns the outcome into a reply.

Follow the token from beneath the bench into the player’s pocket. The first move shows the whole exchange. The second shows how the game handles a familiar shortcut. Later, watch how the same request to ring a bell produces two different results.

The JSON boxes show excerpts from your adventure file and the exchange between our game engine and the AI model, Terra in this case. We show the full verb list on the first move. Later moves show which choices changed. We’ve omitted call IDs, earlier dialogue, unchanged rules and parameters for unrelated actions. We’ve also expanded the JSON text in `arguments` and `output` for readability. You only need to write the adventure file.

[Open the recorded examples as JSON](examples/tram.json)

## 1. Pick up the fare

**Player** · Take the brass token

**Adventure file**

You decide where the token starts and whether the player can take it. Here, `startingLocation` puts it in the waiting room and `portable` allows a pickup. The engine selects a description for its current placement. The glint beneath the bench applies only until someone moves the token. If you drop it, the engine uses its saved position. Try dropping it while seated, then stand up. The token should still be on the bench.

```json
{
  "objects": [
    {
      "id": "token",
      "startingLocation": "waiting-room",
      "portable": true,
      "descriptions": [{"if":{"unmoved":"token"},"text":"A brass token glints beneath the bench."}]
    }
  ]
}
```

**Model request 1 · What does the player want to do?**

The player types one command. The backend, the part of the game that runs on the server, contacts Terra twice during this move. Each time it asks Terra for a response counts as one **model request**.

For the first request, the engine combines your adventure file with the current game state to prepare a **briefing**. It summarizes what the player can perceive and do right now. The backend sends Terra the briefing, the player’s words and a list of tools.

**Where do the facts come from?** The engine builds `currentLocationFacts` from your description of the waiting room and the current state of the objects there. The token is still under the bench, so the engine includes its glint. After the player picks it up, that sentence disappears and `carrying` lists the token.

Terra’s earlier words travel separately in `recent`, alongside the player’s last few commands. There’s no earlier conversation on this first move. Later, Terra can use that history to understand “ring it again” or bring back a joke. If an earlier reply still puts the token under the bench, the latest briefing takes precedence.

You can give Terra room to tell the story in its own voice. “A flash of brass catches your eye beneath the bench” conveys the same clue. “A second token glints beside it” would give the player a new object to chase. Only the engine can put another token there.

```json
{
  "text": "Take the brass token",
  "briefing": {
    "currentLocationFacts": "Location: Waiting room. You're alone in the waiting room of a mountain tram station. A notice reads OUT OF HOURS — SIGNAL FROM THE PLATFORM. Outside, the last tram sits across a ravine. A brass token glints beneath the bench. The platform door stands open to the east.",
    "carrying": "nothing",
    "storyActions": [
      {"verb": "insert-fare", "preconditionsMet": false},
      {"verb": "ring", "preconditionsMet": false},
      {"verb": "board", "preconditionsMet": false}
    ]
  }
}
```

The `storyActions` list describes actions you added to the adventure. We show just two fields here. Each `verb` is an action Terra can send to the `attempt_action` tool. The engine sets `preconditionsMet` to false for all three actions because the signal box, bell and tram are on the platform. The full entry for an absent target omits `targetId`. If the traveler tries to pay here while holding the token, the briefing shows Terra how to request a ruling with just `{"verb":"insert-fare"}`. The token is the fare, so using it as the target would be a mistake.

Why list a blocked action? If a player asks to ring the bell from the waiting room, Terra can recognize the request and ask the engine to try it. The engine can then explain the obstacle. [Move four](#4-pay) shows a full entry once the player reaches the platform.

**How Terra knows which verbs to use**

The backend also sends Terra a definition for each tool. The definition of `attempt_action` lists the verbs and targets Terra can name. In the excerpt below, `enum` means “choose one of these values.”

```json
{
  "name": "attempt_action",
  "parameters": {
    "properties": {
      "verb": {
        "type": "string",
        "enum": ["look", "examine", "take", "drop", "move", "wait", "insert-fare", "ring", "board"]
      },
      "targetId": {
        "type": "string",
        "enum": ["bench", "notice", "token", "east", "sit"]
      }
    }
  }
}
```

The engine supplies the first six verbs. Your tram adventure adds `insert-fare`, `ring` and `board`. The box and bell are out of reach here. On the platform the tool will add `parameters.item` for payment and `parameters.count` for repeated rings.

All verbs share one `targetId` list. It includes `bench`, `east` and `sit` because the player can examine the bench, go east or move to the bench position. For `move`, Terra should choose a route such as `east`. The engine checks whether the player can actually go that way.

Terra can name the token and the east exit, but the bell is still out on the platform. Listing `ring` lets Terra recognize the request even here. It doesn’t give the player permission to ring a distant bell.

**Terra’s first response · A tool call**

Once Terra understands the request, it decides whether it needs the engine’s help. If the player asks “What’s under the bench?”, the answer is in the briefing. Terra can reply directly. If it needs another public fact, it can ask the engine to look it up with `inspect`.

“Take the brass token” asks for a change in the world. Before Terra can tell the player it happened, it must ask the engine to try the pickup. That request is a **tool call**. Terra sends the tool name, `attempt_action`, and the details the tool needs, `take` for the verb and `token` for the target. The token is still under the bench when Terra sends this message.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "take",
    "targetId": "token"
  }
}
```

**Between requests · The engine runs the tool**

The backend passes Terra’s tool call to the engine. The engine checks that the token is within reach and portable, moves it into the player’s inventory and returns the **result** below. This work runs locally in the engine without contacting Terra.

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

**Model request 2 · What should the player hear?**

The backend sends Terra the original request again, this time with Terra’s tool call and the engine’s result attached. That’s how Terra knows what it asked the engine to do and whether it worked. The result also includes an updated briefing, omitted from the JSON excerpt above.

**What the backend sends to Terra**

| Information | Request 1 | Request 2 |
| --- | --- | --- |
| System instructions for the Game Master | Included | Same instructions |
| Recent dialogue | Empty on the first move | Still empty |
| Player’s command | “Take the brass token” | Same command |
| Original briefing | Token beneath the bench, hands empty | Same briefing |
| Tool definitions | Included | Same choices on this move |
| Terra’s tool call | — | `take` the `token` |
| Engine’s result | — | Pickup succeeded |
| Updated briefing inside the result | — | Player carries the brass token |

The original `currentLocationFacts` places the token under the bench. The updated briefing still lists the bench, but the token now appears in the player’s inventory. Terra can recall where the player found it while using the latest facts to say where it is now.

**What the player saw**

> You pick up the brass token from beneath the bench.

The backend saves the pickup and the reply together as one turn. If the player had asked for another action in the same move, Terra could have used the result to choose another tool call before writing its reply.

## 2. Walk east

**Player** · east

The waiting room offers an east route to `platform` and a route to the bench position. Your adventure file lists the words the player can use for each.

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
        },
        {"id":"sit","to":"bench-seat","label":"Sit on the bench","aliases":["sit","sit down","sit on the bench"]}
      ]
    }
  ]
}
```

**Why this move needs no AI**

The bench position has its own `stand` route back to the waiting room. From the bench the player can also use the inherited east route. The engine recognizes `east`, checks that the route is open and moves the player to the platform with the token still in their bag. It builds the platform description from your adventure file and the current game state. The whole turn takes place without contacting Terra.

**What the player saw**

> The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram sits across the gorge. The round slot looks about the size of the brass token. The waiting room is west.

## 3. Find the inscription

**Player** · Read the lettering on the box

The player noticed tiny lettering on the platform and wants a closer look. The box reveals two things worth remembering. The Game Master can describe the emblem in its own words. The inscription is a puzzle, so the author sets `"verbatim": true` to preserve every word and punctuation mark.

**Adventure file**

```json
{
  "objects": [
    {
      "id": "box",
      "name": "Signal box",
      "examination": "An inscription sits below the round brass slot.",
      "discovery": [
        { "text": "A tiny tram emblem is stamped above the slot on the signal box." },
        { "text": "One fare. Two rings.", "verbatim": true }
      ]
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
    "currentLocationFacts": "Location: Platform. The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram sits across the gorge. The round slot looks about the size of the brass token. The waiting room is west.",
    "carrying": "Brass token",
    "storyActions": [
      {"verb": "insert-fare", "preconditionsMet": true},
      {"verb": "ring", "parameterNames": ["count"], "preconditionsMet": false},
      {"verb": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

Now that the player has walked east, the engine includes the signal box, bell and tram among Terra’s targets. The token is here too because the player carried it onto the platform. The nine verbs are unchanged.

```json
{
  "targetId": {
    "type": "string",
    "enum": ["token", "box", "bell", "tram", "west"]
  },
  "parameters": {"type":"object","properties":{"item":{"type":"string","enum":["token","box","bell","tram"]}}}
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
    "targetId": "box"
  }
}
```

**Result**

The engine records both discoveries in the journal. It passes the emblem to Terra as `discovery.observation` and the inscription as `literal`. Terra must include the inscription exactly. If Terra changes or skips it, the engine displays its own description with the original inscription.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "observed",
    "observations": [
      "An inscription sits below the round brass slot."
    ],
    "discovery": {
      "observation": "A tiny tram emblem is stamped above the slot on the signal box."
    },
    "literal": "One fare. Two rings.",
    "facts": {
      "changed": []
    }
  }
}
```

**What the player saw**

> Below the slot, the lettering reads: “One fare. Two rings.” A tiny tram emblem is stamped above it.

## 4. Pay

**Player** · Put my token in the slot

The box declares `"properties":{"paid":false}`. It accepts one particular object. The engine consumes the token and sets `box.paid` together before the Game Master describes the result.

**Adventure file**

```json
{
  "interactions": [
    {
      "verb": "insert-fare",
      "gmActionMeaning": "Offer an item to the slot. Plain payment uses the usual fare.",
      "targetId": "box",
      "parameters": {"item":{"type":"object","required":true,"inferFromInventory":["token"],"missing":"You have no fare to put in the slot."}},
      "blockers": [
        {"if":{"notReachable":"box"},"text":"There is nowhere to pay here."},
        {"if":{"box.paid":true},"text":"The signal box already holds your fare."},
        {"if":{"parameters.item":{"!=":"token"}},"text":"The signal box only has a round slot."},
        {"if":{"notCarrying":"token"},"text":"You have no fare to put in the slot."}
      ],
      "effects": [
        {"type": "moveObject", "objectId": "parameters.item", "to": {"system":"offstage"}},
        {"type": "set", "property": "paid", "value": true}
      ],
      "onSuccess": "The brass token slides into the slot and drops out of reach. The bell mechanism clicks free."
    }
  ]
}
```

**Briefing**

The token is still in the player’s bag. The box is within reach. Compare your `gmActionMeaning` above with `meaning` in the briefing below.

```json
{
  "text": "Put my token in the slot",
  "briefing": {
    "currentLocationFacts": "Location: Platform. The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram sits across the gorge. The round slot looks about the size of the brass token. The waiting room is west.",
    "carrying": "Brass token",
    "storyActions": [
      {
        "verb": "insert-fare",
        "meaning": "Offer an item to the slot. Plain payment uses the usual fare.",
        "targetId": "box",
        "parameterNames": ["item"],
        "preconditionsMet": true
      },
      {"verb": "ring", "parameterNames": ["count"], "preconditionsMet": false},
      {"verb": "board", "preconditionsMet": false}
    ]
  }
}
```

**How the briefing becomes a tool call**

The full `insert-fare` entry explains how Terra connects “Put my token in the slot” to an action you defined. The system instructions tell Terra how to use these fields.

| What Terra reads | What it sends to `attempt_action` |
| --- | --- |
| The meaning describes paying at the slot. | The action’s `verb` is `"insert-fare"`. |
| The signal box receives the payment. | The entry supplies `"targetId": "box"`. |
| `parameterNames` says this action takes an item. | Terra supplies `"parameters": {"item": "token"}` from the player’s words. |

The engine reports the current state checks in `preconditionsMet`. Parameter-dependent checks still need the offered object. This flag helps Terra understand the situation. It isn’t a parameter Terra sends back. The engine still has to check the particular item Terra offers.

**Tool choices**

The choices are the same as on the last move. This time Terra needs two object IDs. The box is the target and the token is the item being offered. The nested `item` list excludes west because an exit cannot be offered as payment.

**Tool call**

Terra chooses `insert-fare`, naming the box as the recipient and the token as the item.

```json
{
  "type": "function_call",
  "name": "attempt_action",
  "arguments": {
    "verb": "insert-fare",
    "targetId": "box",
    "parameters": {"item": "token"}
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

> The brass token slides into the slot and drops out of reach. The bell mechanism clicks free.

## 5. Hear the first ring

**Player** · Ring the bell

A paid ring increments the bell’s `ringCount` property. Before payment the `failureEvent` describes the click and `text` explains the obstacle. After payment the engine advances the count and selects the first matching `onSuccess` observation.

**Adventure file**

```json
{
  "interactions": [
    {
      "verb": "ring",
      "blockers": [
        {"if":{"notReachable":"bell"},"text":"There is nothing you can ring there."},
        {
          "if": {"box.paid": false},
          "failureEvent": "The bell gives a dry click.",
          "text": "Beside it, the round brass slot is empty."
        }
      ],
      "effect": {"type": "increment", "property": "ringCount"},
      "onSuccess": [
        {"if":{"bell.ringCount":{"crosses":"threshold"}},"text":"The bell rings. The tram glides up to the platform and opens its doors."},
        {"if":{"bell.ringCount":{">=":"threshold"}},"text":"The bell rings. The tram stays at the platform. Its doors stay open."},
        {"text":"The bell rings. Across the gorge, the tram hasn't moved."}
      ]
    }
  ]
}
```

**Briefing**

The box has accepted the fare. The `insert-fare` action consumes the token and sets `box.paid` together. The bell’s blocker checks whether `box.paid` is false. The [payment guide](FORMAT.md#spending-an-item-and-recording-a-change) explains the change and how to test undo. The tram is still across the gorge.

```json
{
  "text": "Ring the bell",
  "briefing": {
    "currentLocationFacts": "Location: Platform. The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram sits across the gorge. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing",
    "storyActions": [
      {"verb": "insert-fare", "preconditionsMet": false},
      {"verb": "ring", "parameterNames": ["count"], "preconditionsMet": true},
      {"verb": "board", "preconditionsMet": false}
    ]
  }
}
```

**Tool choices**

The token has disappeared from both lists. Terra can still name the `insert-fare` action, but the box has already taken the fare. The bell is ready for the first ring.

```json
{
  "targetId": {
    "type": "string",
    "enum": ["box", "bell", "tram", "west"]
  },
  "parameters": {"type":"object","properties":{"item":{"type":"string","enum":["box","bell","tram"]}}}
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
    "targetId": "bell",
    "parameters": {"count": 1}
  }
}
```

**Result**

Neither threshold test matches, so the engine selects the fallback. It reports one observation and the number of rings performed on this call. The visible scene is unchanged, so `facts.changed` is empty. The refreshed `storyActions` entry for `ring` shows `observedCount: 1`. The number of rings required to summon the tram stays private unless a clue reveals it.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "performedCount": 1,
    "observations": ["The bell rings. Across the gorge, the tram hasn't moved."],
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

The same `ring` rule selects the arrival when `bell.ringCount` crosses two. The second branch describes further rings. Use a blocker if a different adventure should stop repeats. The [main objective](FORMAT.md#objectives) remains “Call and board the last tram”. The tram’s arrival is visible progress toward that goal.

**Adventure file**

```json
{
  "objectives": [
    {
      "id": "main",
      "text": "Call and board the last tram",
      "won": "Journey complete"
    }
  ],
  "objects": [
    {
      "id": "bell",
      "properties": {"ringCount":{"initial":0,"threshold":2}}
    }
  ],
  "interactions": [
    {
      "verb": "ring",
      "effect": {"type":"increment","property":"ringCount"},
      "onSuccess": [
        {"if":{"bell.ringCount":{"crosses":"threshold"}},"text":"The bell rings. The tram glides up to the platform and opens its doors."},
        {"if":{"bell.ringCount":{">=":"threshold"}},"text":"The bell rings. The tram stays at the platform. Its doors stay open."},
        {"text":"The bell rings. Across the gorge, the tram hasn't moved."}
      ]
    }
  ]
}
```

**Briefing**

For example, the schema for the reachable bell includes `"count": {"type":"integer","minimum":1,"description":"Number of repetitions of this action. Default 1."}` inside the tool’s nested `parameters.properties`.

The previous exchange gives “it” a clear meaning. The local `ring` briefing lists `parameterNames: ["count"]`. The tool schema supplies its description. The engine also supplies `observedCount`. This is the number of successful rings so far, even if the first ring has disappeared from the recent conversation. It tells Terra nothing about how many rings the author requires.

```json
{
  "text": "Ring it again",
  "briefing": {
    "currentLocationFacts": "Location: Platform. The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram sits across the gorge. The signal box has accepted the fare and the bell is ready. The waiting room is west.",
    "carrying": "nothing",
    "storyActions": [
      {"verb": "insert-fare", "preconditionsMet": false},
      {"verb": "ring", "parameterNames": ["count"], "observedCount": 1, "preconditionsMet": true},
      {"verb": "board", "preconditionsMet": false}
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
    "targetId": "bell",
    "parameters": {"count": 1}
  }
}
```

**Result**

The second ring crosses the threshold. The engine selects the first matching `onSuccess` entry and stops scanning that list. The player can still act. The `>=` test also matches at the crossing, so the crossing entry must come first. On later rings the crossing no longer matches and the second entry describes the waiting tram.

```json
{
  "type": "function_call_output",
  "output": {
    "outcome": "succeeded",
    "performedCount": 1,
    "observations": ["The bell rings. The tram glides up to the platform and opens its doors."],
    "facts": {
      "changed": []
    }
  }
}
```

**What the player saw**

> The bell rings once more. The tram glides across to the platform and opens its doors.

## 7. Board

**Player** · Board the tram

Boarding checks that the tram has arrived. Once `bell.ringCount` reaches its threshold, a successful boarding matches the top-level ending.

**Adventure file**

```json
{
  "interactions": [
    {
      "verb": "board",
      "targetId": "tram",
      "blockers": [
        {"if":{"notReachable":"tram"},"text":"There is nothing you can board here."},
        {
          "if": {"bell.ringCount":{"<":"threshold"}},
          "text": "The tram is still across the ravine."
        }
      ]
    }
  ],
  "endings": [
    {"after":"board","outcome":"win","text":"You're aboard. The doors fold shut and the tram carries you out over the ravine toward home."}
  ]
}
```

**Briefing**

The tram is at the platform with its doors open.

```json
{
  "text": "Board the tram",
  "briefing": {
    "currentLocationFacts": "Location: Platform. The platform hangs over a steep ravine. A signal box is bolted to the railing. Beneath its round brass slot, someone has scratched a line of tiny lettering. A bell hangs beside it. The last tram waits at the platform with its doors open. The waiting room is west.",
    "carrying": "nothing",
    "storyActions": [
      {"verb": "insert-fare", "preconditionsMet": false},
      {"verb": "ring", "parameterNames": ["count"], "observedCount": 2, "preconditionsMet": true},
      {"verb": "board", "preconditionsMet": true}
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
    "targetId": "tram"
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
        "objective: \"Call and board the last tram\" → \"Journey complete\"",
        "won: false → true"
      ]
    }
  }
}
```

**What the player saw**

> You step aboard. The doors fold shut, and the last tram carries you over the ravine toward home. Journey complete.

## About this recording

We chose seven commands and recorded a live playtest with **GPT-6.1 Terra** on the Step 3E.2 engine. We replayed Terra’s calls against format 25, renaming `insert` to `insert-fare` so its purpose is clear even away from the signal box. The briefings, choices and results reflect that replay. The payment rule uses the current transfer syntax. The engine handles `east` directly, so that description comes from the adventure file. The other six replies preserve Terra’s original wording.

### Replay the browser demo in an engine checkout

The browser demo uses a separate [six-move case](https://github.com/twiddlingbits/ai-adventure/blob/main/examples/classic/the-last-tram/tests/demo.case.json). From the engine repository root after `npm ci`, run `npm run test:adventure -- examples/classic/the-last-tram` to check it offline or `npm run dev` to step through it in your browser. For a draft created with the installed toolkit, [test it from its own folder](README.md#test-the-draft-locally).

Next, [see how a move works](ENGINE.md) or [follow an order that opens a new route](ENGINE.md#when-the-first-action-reveals-the-next). The [format reference](FORMAT.md) describes each field.
