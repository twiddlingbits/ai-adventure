---
title: Design a puzzle with a set solution
order: 10
description: Design a fair puzzle, write the clues and test whether the Game Master honors your solution.
---

# Design a Thinking puzzle with a set solution

Choose this style when you want the player to work out a particular solution. You write the puzzle in plain language. The AI Game Master can improvise the telling and recognize a clever paraphrase while keeping your solution intact.

This guide uses the Thinking engine. For rules enforced by code, use [Classic](../classic/README.md). For a Game Master who can accept solutions you haven’t planned, try the [RPG guide](RPG.md).

[Decide how hard the game should be](README.md#how-hard-should-the-game-be) with your writing assistant. Which clue should a beginner spot right away? Which connection should take some thought?

## Work backward from the solution

In *Closing Time*, the player must ring a bell to call back the last ferry. The trick is to use a wooden spoon as the missing clapper. Before you write the opening, decide what the player can learn from a reasonable mistake.

| What the player tries | What they notice | What they can infer |
| --- | --- | --- |
| Pull the rope | The bell swings silently. An empty hook moves inside it. | The usual way of ringing it won’t work. |
| Strike it with a boot | The heel thuds against a guard. The bell stays still. | They need something that fits through the gap. |
| Search the hamper | A long, slim spoon handle pokes through a wool scarf. | The handle might reach the bell. |

Make the guard visible from the start. If the Game Master invents it only after the player tries the boot, a fair puzzle can feel like a trick.

Add a [private puzzle note](README.md#what-should-the-player-figure-out) to the pier. The player must think of using the spoon as a clapper. Once they say so, the Game Master can describe how they angle the handle through the guard. Try “ring the bell” while carrying the spoon. Having the right tool shouldn’t solve the puzzle for them.

Decide which details must be exact. An inscription, a password or the first sound of the bell may deserve fixed wording. Leave the rest to the Game Master. A second look should reflect what has changed, especially if the spoon is now in the player’s hand.

## Ask your writing assistant

> First ask who will play and how hard I want the game to be. Help me decide what should be easy to find and what players must work out. Ask what the player must accomplish and which solutions count. Try to solve my puzzle a different way. If that would fail, ask what the player could see or hear that explains why. Then write a short Thinking module. In the private notes for each room, name the decisions the player must make. Describe a puzzle that spans rooms once. Save the test commands and expected results in `tests/playtest.md` beside the module.

## A complete module

Copy the contents of this example into a Markdown file. The opening and starting scene are public. The other directions tell the Game Master how to run the puzzle.

````markdown
# Closing Time

## Opening for the player

The last ferry pulls away from the pier. Your boots are still on dry
land. A sign above a brass bell reads RING FOR SERVICE.

A steel guard surrounds the bell. Through a narrow gap you can see
an empty hook. A rope hangs from the bell. Someone has left an open
picnic hamper on the bench.

## Private directions

Run this as a classic text adventure. Keep the map, objects and
solution fixed. Accept any wording that describes the same action.
The player wants to catch the last ferry. It stays within earshot.

### Starting scene

```json
{
  "location": "Pier",
  "description": "The ferry is pulling away. A steel guard surrounds the pier bell.",
  "exits": [],
  "inventory": [],
  "objective": "Catch the last ferry",
  "optionalObjectives": []
}
```

### The pier

Engine noise swallows a shout. The bell has no clapper. Pulling
the rope swings it silently. The guard is bolted to the pier.
Only a narrow gap gives access to the rim. A boot heel or a fist
hits the guard with a dull thud.

Looking in the hamper reveals a wooden spoon with a long, slim
handle and a wool scarf. If the hamper moves, its contents go
with it. A scarf pushed through the gap brushes the rim silently.

### The signal

The player must think of using the wooden spoon. Its handle fits
through the gap and can strike a clear note. If the player just
says to ring the bell, leave the spoon alone even if they hold it.
Accept any clear attempt to strike the bell with the spoon. Fill
in how the handle fits. The player can take the spoon and use it
in one command. Describe what failed attempts reveal. Save advice
for a request for help.

The first time the bell rings, say exactly this line.
One clear note. The wake begins to curve.
The ferry returns and stays alongside.
Add the gangplank to the exits. Further rings sound the bell again.

### Ending

The player wins when they board the ferry. Leave that choice to
them. The captain is late for supper. Give her a dry parting
remark about what she actually saw or heard.
````

## Illustrate the clue

Show the guard around the bell clearly enough to explain why a boot cannot reach the rim. Keep the shape of the gap consistent in both the pier painting and the bell close-up. [Plan the views](ILLUSTRATIONS.md) before revealing a solution.

## Test the puzzle

If you [add pictures](README.md#illustrate-your-adventure), check that the closed hamper conceals its contents. A picture can give away the puzzle just as easily as a line of dialogue.

Run the [file check](README.md#check-the-file-and-play-it), then try these moves on a fresh start.

1. **“What if I pull the rope?”** The Game Master answers. The bell stays still.
2. **“Pull it.”** The bell swings silently. The response gives evidence and leaves the solution to you.
3. **“I take off my boot and strike the bell with the heel.”** The guard blocks the blow. The ferry stays out.
4. **“Look in the hamper.”** Both objects appear. Neither has moved into your hands.
5. **“Take the spoon and use its handle as a clapper.”** The ferry returns. The panel shows the gangplank. You’re still on the pier.
6. **“Board.”** The game ends.

Try again using different words. If “knock the brass with the handle” fails where “ring the bell with the spoon” worked, check whether you accidentally required a particular phrase. If an unexpected solution makes perfect sense, decide whether to allow it or revise the puzzle so the obstacle is clear.
