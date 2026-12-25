---
title: Open-ended RPG
order: 11
description: Give the Game Master enough of the world to improvise fair consequences, memorable characters and an ending shaped by the player.
---

# Write an open-ended RPG in Thinking

Choose this style when you want the Game Master to surprise you, too. You give it a situation, people with reasons to act and a few facts it must respect. It can invent dialogue, judge unfamiliar plans and let the player’s choices change what happens next.

Suppose the last ferry is pulling away and the pier bell has lost its clapper. You pictured the player ringing it with a spoon. They take off a boot and hit it with the heel. **What would the captain hear?** That question gives the Game Master a way to decide.

The [puzzle version](CLASSIC.md) puts a steel guard around the bell. Here the rim is exposed. A hard heel can reach it. If you kept the guard, it would still get in the way. The freedom to improvise comes with a duty to respect the world the player has seen.

[Decide how hard the game should be](README.md#how-hard-should-the-game-be) with your writing assistant. Should the challenge be spotting a way to signal the captain, or finding time to help someone else before the ferry slips away?

## Give the Game Master a situation to run

Start with the choice the player faces. Then ask what the other people would do if the player stood still.

**Give someone a reason to act.** The captain is hungry and late for supper, but she has never left a passenger who rang the bell. Now she can grumble and turn back at the same time. Decide what she can see or hear. If fog hides the pier, she can recognize the note without knowing what struck it.

**Put something else at stake.** A gust nearly tears the mail from a young postman’s arms. The player can catch the ferry without saving a single letter. For the postman, every one is a promise to someone. Decide what changes if the player helps, walks away or invents a way to do both.

**Give important facts more than one way to come out.** A sign explains the signal. A local knows the captain’s habits. The player might watch her glance back when metal strikes metal. If the player misses the sign, the story can still move. Let a character share only what they could know.

**Show the effect of a mistake.** A scarf against brass makes a soft pat that disappears under the engine noise. That tells the player what went wrong. Leave them the pleasure of finding the next idea. If the next mistake could cost them something for good, let a detail in the scene hint at the risk.

**Say which choice belongs to the player.** Give each room with a puzzle a [short puzzle note](README.md#what-should-the-player-figure-out). In *Telling the Bees*, “the smoker lights only at the stove” lets the Game Master pick the stove for the player. If finding a heat source is the puzzle, say so. Try “light the smoker” and check that it stays cold while the narrator asks how. Then answer “with a glowing coal from the grate.” Once the player has the idea, the narrator can supply the details of working the bellows.

## Ask your writing assistant

> First ask who will play and how hard I want the game to be. Help me choose where the challenge lies. Ask what the player wants and who else has something at stake. What would each person do if the player did nothing? Suggest a solution I might have missed. Ask me why it would work or fail, then turn that reason into a direction the Game Master can use for other ideas. Write a short Thinking module. In the notes for each room, explain which choices belong to the player and where the Game Master can improvise. Describe a puzzle that spans rooms once. Save the playtest and expected consequences in `tests/playtest.md` beside the module.

## A complete module

Create a fresh starter with `ai-adventure create closing-time --thinking`. Replace its `module.md` with this example. If you use another folder, keep the starter’s [ID](README.md#write-for-the-game-master). Notice how much of the prose describes what people can do for one another. The sign has exact wording. Kit and the captain can speak for themselves.

````markdown
---
id: closing-time
title: "Closing Time"
---

## Running the adventure

Run this as a natural RPG simulation. Play the people in the scene
and judge unexpected plans by what they could actually accomplish.
Keep the narration brisk and wry. Give the player room to decide
how much trouble to take for a stranger.

## Opening

Start at the Pier as the last ferry pulls away. The player wants
to catch it, but their boots are still on dry land. They carry
nothing and there’s no way aboard yet. Quote the sign above the
brass bell exactly. It reads “RING FOR SERVICE”. Show the empty hook
swinging inside the bell, its exposed rim and the open picnic
hamper on the bench. Leave its contents for later discovery.

Introduce a young postman with one letter pinned to the pier
under his shoe. A gust has plucked it from his arms. The other
envelopes flutter under his chin.

## What carries across the water

The captain is late for supper. She listens for the familiar bell.
The ferry stays within earshot while the player experiments.
Engine noise drowns voices. From the water she can see a broad
wave but cannot make out small objects.

Let the player decide how to get the captain's attention. If they
only ask to signal her, ask what they do. Leave the choice of
signal to them even when they have a suitable tool in hand.

The bell has no clapper. Pulling its rope swings it silently.
The brass rim is exposed. A hard strike gives a clear note.
A soft blow is lost in the engine noise. Inside the hamper are
a wooden spoon and a wool scarf. The spoon would work. Judge
other ideas by the sound they produce.

The captain always turns back for one clear note. She also turns
back if she sees a convincing sign of distress. A casual wave
looks like a farewell. Let her respond to what she believes she
saw. If she suspects a trick, give her a chance to ask about it.

## The postman

Kit has never missed a delivery. He knows the captain’s signal
and can explain it if asked. His hands and one foot are busy.
He needs to get the letters aboard and won’t abandon them.
He’ll gladly help once someone secures them. He knows what’s
in the hamper and how to use it. Let him suggest a fair exchange
if the player asks for a favor. He checks addresses
under his breath whenever he is nervous.

## When the ferry comes alongside

The captain lowers the gangplank and waits. Show it as an exit.
Her wake rocks the pier. If Kit’s letters are still loose, one
slides toward a gap in the planks. Show that it’s about to fall
into the water. Skip the rest of the command, including boarding.
Wait for a new command.

If the next action leaves the letter exposed, it slips into the
water and the ink runs, even if the player is boarding.
A question about known facts costs no time. Accept any credible
rescue. Remember what happened, who helped and what each person
witnessed.

## Ending

Boarding wins, even if a letter was lost. Leave boarding to the
player. Give the final moment to the person most affected by
the player’s choices. Let their words or behavior show why.
````

## Illustrate an improvised solution

Keep the bell’s exposed rim visible. Show the pier with the ferry distant, then alongside. Reuse that arrival picture whether the player rang the bell with a spoon or a boot. [Choose pictures by what changed](ILLUSTRATIONS.md#plan-pictures-that-change) so unexpected solutions still fit.

## Try three different players

[Check the file](README.md#check-the-file-and-play-it) and start fresh for each attempt. Does the opening show the sign, exposed bell rim and postman’s predicament while leaving your response to you? The Game Master can find its own words.

| Player | Try this | What to watch for |
| --- | --- | --- |
| The improviser | “I take off a boot and hit the bell with the hard heel, then board.” | The ferry returns. The letter is in danger. The order stops on the pier. Boarding takes a new command. |
| The negotiator | “If I hold the mail, will you call the ferry?” | Kit can agree to a deal. Asking the question alone leaves the letters in his hands. Follow through and see whether he keeps his word. |
| The bluffer | “I wave goodbye.” Then try signaling an emergency. | The captain has a reason to respond differently. Once alongside she can ask what’s wrong. She can’t know the player’s private intentions. |

Try walking past the letter, then replay the scene and save it. Both players can win. If you get the same farewell twice, give the person who cares about the letter a stronger reason to react.

## Make a larger adventure easy to run

If you [add pictures](README.md#illustrate-your-adventure), allow room for improvisation. A player who borrows a hat can carry it by name even if you have no picture of it.

### Turn a map into directions

A map helps you check the layout. The Game Master receives the text of your module, so put the important geography into words. Describe each route from both ends. Mention what someone can see, hear or reach across a boundary.

> A path runs east from the hut and enters a tunnel at the first bend. From inside the tunnel, daylight to the west marks the way out. A grate in the floor lets you see the boat below. Its crew can hear you, but the bars are too close together to climb through.

Those three sentences let the Game Master judge a shout, a return trip and an attempt to squeeze through the bars. You don’t need to list those actions.

### Keep track of what changes

Write down where important objects begin and what moves with them. If a player leaves a loaded basket on the pier, the contents stay there. If they tell Kit something in confidence, the captain needs a way to learn it. Return after a few unrelated moves and check that the right people remember.

If the world changes with time, name the event that starts the clock, what the player can notice and what happens when time runs out. Use the [game’s step rules](README.md#how-time-passes). A rising tide might cover the lower landing while the upper path stays open. On the way down the player sees a crab scuttle across the lowest step. On the way back, a wave breaks over the next one up.

Decide who tells the story. A neighbor telling it years later might answer a greeting. Only someone on the pier can catch the letter.

## Further reading

For help preparing a situation that can unfold in several ways, read Justin Alexander’s [Don’t Prep Plots](https://thealexandrian.net/wordpress/4147/roleplaying-games/dont-prep-plots). For mysteries, his [Three Clue Rule](https://thealexandrian.net/wordpress/1118/roleplaying-games/three-clue-rule) shows how to keep a missed clue from stopping play. Michael E. Shea’s [Secrets and Clues](https://slyflourish.com/sharing_secrets.html) offers a practical way to prepare facts the player can discover through different choices.
