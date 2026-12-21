---
title: Writing a Thinking adventure
order: 4
description: Write a short private module, give the Game Master room to improvise and test what players can change.
---

# Write a Thinking adventure

A Thinking adventure is one Markdown file. The game displays your opening exactly as you wrote it. On each move the Game Master reads the entire file, a private notebook of changes, up to two recent exchanges and the player's new message. It judges the move, narrates the result and updates the notebook.

## Give your assistant a brief

Describe the goal, the starting situation and two or three things that must remain true. Tell your assistant which details it may invent. For instance, a bell needs something to strike it, but a wooden spoon could work as well as a missing hammer.

Ask for the title on the first line, followed by these two level-two headings in this order. Keep the whole file within 12,000 characters. Use ordinary paragraphs or smaller headings for detail.

```markdown
# Closing Time

## Opening for the player

The last ferry is pulling away. A sign on the pier reads RING FOR SERVICE.
The bell has no clapper. A picnic hamper sits open beside it.

## Private directions

The player wants a lift home. A wooden spoon and a wool scarf are in the
hamper. The ferryman can hear the bell or another comparably loud signal.
A shout alone is lost in the engine noise. Make the engine noise apparent
before the player tries to shout.

A credible signal brings the boat back. The player wins when they board.
Let them decide when to step aboard.
```

## Keep the important facts clear

Give each important object one starting place. If the player drops a loaded hamper, the spoon stays in the hamper. Give characters motives and limits on what they can know. A ferryman across the water can hear a bell without seeing who rang it.

Use the same landmark in the opening and the private map. If a tunnel leads east from the hut, describe that tunnel on the way back west. If darkness stops the player at the hut, make their position clear. A player who hears about a path and then a tunnel may picture two separate places.

State what happens after an attempt fails. If time matters, say how much is left and what changes each step. Looking, waiting and blocked attempts each take a step. A question answered from known facts takes none. An interruption stops the remaining actions in that command.

Keep the solution in your private rules. When a plan fails, give the Game Master something the player can notice. A bell still ringing after an echo fades explains why a quiet crossing failed. Telling the player how to silence it gives away the next move. Keep warnings about immediate danger explicit.

## Test more than the intended solution

Have your assistant list a normal solution, a plausible surprise and a convincing failure. For each, write what must happen and what the player should learn. A spoon can strike the bell. A scarf alone should give a muffled sound. Ask what is in the hamper after taking and dropping it. Check that the ferry cannot be boarded while it is still out on the water.

Save the file under `adventures/thinking/test/`. The local game only offers stories selected by the developer. To play a new draft, have your assistant register it in the local story list and run a private test. Built-in browser play uses `npm run dev:thinking`. It makes paid requests and saves a private transcript. Use fictional player details.

Ask a fresh player to try a method you didn't imagine. Compare what they saw with your intended consequences, then revise an unclear rule or missing clue. Keep a record of the commands that exposed the problem so you can repeat them after editing.
