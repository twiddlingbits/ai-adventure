---
title: Writing a Thinking adventure
order: 4
description: Choose a style of play, write a complete module with an AI assistant and test what happens when the player surprises you.
---

# Write a Thinking adventure

A Thinking module is a short Markdown file that tells an AI Game Master how to run your adventure. You write the opening the player will see. In private directions, you describe the world, the people in it and what makes a plan succeed or fail. The Game Master reads the whole module on each move, judges the player's idea and tells them what happens.

## First, choose the kind of game you want

**Do you want a classic text adventure or a natural RPG simulation?** Choose one with your writing assistant before drafting rooms or puzzles. Put your choice at the start of the private directions. It tells the Game Master how much it can invent, especially when the player tries something you never considered.

| Decision | Classic text adventure | Natural RPG simulation |
| --- | --- | --- |
| What makes play satisfying? | Discovering the clues and working out a designed solution. | Finding a way through a situation that responds to your choices. |
| What counts as a solution? | The approaches you specify. Accept different ways of expressing the same action. | Any credible plan that meets the physical and social conditions you set. |
| How should the world respond? | Keep the map, objects and puzzle rules fixed. Make repeated visits easy to recognize. | Let people bargain, remember and change their minds. Allow plausible uses of things already present. |
| How much prose do you supply? | Write the lines you want preserved and say when each appears. | Give the Game Master a voice, sensory details and consequences. Let it find the words. |

Both styles run in **Thinking**. Write the choice in ordinary language. There is no style switch or dice requirement. You can make exceptions. A freewheeling story might have one lock with an exact combination. A faithful adaptation might leave conversations open. If exact enforcement of every rule is essential, consider the [Classic engine](../classic/README.md).

### One scene, two ways to write it

The last ferry is pulling away. Its captain is listening for the pier bell. The bell has lost its clapper.

**For a classic text adventure**, you might write this direction.

> Run this as a classic text adventure. Only the wooden spoon in the hamper can sound the bell. A narrow guard covers the rim. The spoon handle fits through the gap. A boot heel hits the guard. Accept tapping, knocking or striking it with the spoon. The first time the bell rings, say exactly “One clear note. The wake begins to curve.” The ferry returns. The player still has to board.

**For a natural RPG simulation**, you might write this instead.

> The captain knows the pitch of this bell and turns back for one clear note. Engine noise swallows a shout. A hard tap with the spoon will do, but judge any way of sounding the bell by what the player has and how they use it. Let them hear the difference between a dull knock and a clear note. The captain has already missed supper. Play the reunion accordingly.

Try “I take off my boot and strike the bell with the heel.” A classic version can give a dull thump and leave the puzzle open. In the simulation, a hard heel might do the job. Either way, the player should understand the result.

In one playtest with Astra, the boot struck the guard in the classic version. The player found the spoon and made the ferry turn back. In the simulation, the heel rang the bell on the first try. The captain leaned over the rail and said, “That's the first time I've seen anyone ring for service with a size nine.” That line came from the Game Master. The author supplied the captain's circumstances.

## Give your writing assistant a brief

Copy this prompt and fill in the blanks. The **writing assistant** helps you prepare the file. The **Game Master** will use that file during play.

> Ask me to choose a classic text adventure or a natural RPG simulation. My premise is ___. The player wants ___. The narrator sounds like ___ and can ___. The part I want them to work out is ___. The facts that must stay true are ___. Ask about any missing decision that would change what counts as success. Then draft one Thinking module using this guide. Include one workable solution in the private directions, and state whether alternatives can work. Put tests in a separate note so the Game Master cannot see expected answers.

## Write the module

Start with the title and use the two `##` headings below exactly once, in this order. The game displays the opening verbatim. Everything after `## Private directions` is for the Game Master, with one deliberate exception. The contents of `### Starting scene` go straight to the player's panel.

Here is a complete short module. You can use it as a template.

````markdown
# Closing Time

## Opening for the player

The last ferry pulls away from the pier. Your boots are still on dry
land. A sign above a brass bell reads RING FOR SERVICE.

The bell rope ends in a frayed knot. Inside the bell, an empty hook
swings. Someone has left an open picnic hamper on the bench.

## Private directions

Run this as a natural RPG simulation. Keep it brisk and a little wry.
The player wants to catch the last ferry. It stays within earshot
however many attempts the player makes.

### Starting scene

```json
{
  "location": "Pier",
  "description": "The ferry is pulling away. A brass bell hangs beside the bench.",
  "exits": [],
  "inventory": [],
  "objective": "Catch the last ferry",
  "optionalObjectives": []
}
```

### What the player can discover

The engine rattles loudly enough to swallow a shout. Inside the
hamper are a wooden spoon and a wool scarf. Looking inside reveals
both. If the hamper moves, its contents go with it.

### The captain and the bell

The bell has no clapper. A tug swings it silently. The captain turns
back for one clear note. A tap with the wooden spoon works. Accept
other credible ways of making that note. A soft blow produces a dull
knock. Let the player hear the result and try again.

The captain is conscientious, hungry and late for supper. She
cannot hear conversation until the boat is alongside. Once there,
she stays long enough for the player to board.

### Ending

When the ferry returns, the gangplank becomes an exit. Let the
player decide when to board. Boarding wins. Let the captain react
to how the player got her attention, if she saw or heard it.
````

Keep the file within 12,000 characters, including the opening and scene. The private subheadings after the starting scene are yours to organize.

## Give the Game Master something to play

A useful trick from tabletop adventures is to write a place twice in your head. **What can someone notice on arrival? What does the referee know that makes those details matter?** Give the player the first part. Keep the second part available for judging their next move.

### Describe a place as it changes

Name each route from both ends. If a tunnel leads east from a hut, use that same tunnel on the way back west. Include what the player can hear or feel if the light goes out. When a gate opens, describe what replaces the obstruction. On a return visit, the missing boat may matter more than the color of the pier.

Give every important object a starting place. Say what travels together, what can be used up and what can be recovered. Test leaving a loaded bag behind, crossing the room and asking for its contents. Can the Game Master explain where to find them?

### Give people motives and limits

For each important person, describe what they want, what they know, what they refuse and what could change their mind. A keeper who fears sending boats onto rocks has a reason to refuse a false signal. The player can respond to that reason. Give the keeper a recognizable habit or turn of phrase and room to answer an unexpected question.

Decide who tells the story. A neighbor might narrate the whole affair in a voice the player can address. Introduce her in the opening so the player knows who is speaking. If she's telling it from a distance, say so. She can answer a greeting, but she can't pick up a basket for the player. A person standing beside that basket might be persuaded to help.

A character who missed a conversation cannot know about a private deal. If a promise, a name or an improvised detail may matter later, tell the Game Master to remember it. A return visit is an opportunity to show that someone remembers.

### Separate the evidence from the answer

An explorer waits for a loud drip to cover the sound of a bell. The echo fades. The bell is still ringing. That last detail explains why crossing failed. Telling the player to put the bell down would solve the problem for them.

Give each hard puzzle a fair way to discover the important fact. Consider a second way to notice it. Specify what a wrong attempt reveals and whether the player can try again. Reserve advice for a request for help. Warn clearly about a fatal next attempt even when the player wants no hints.

### Say what happens when time passes

If a tide rises, say when, what it reaches first and what escape routes remain. In Thinking, acting, looking, waiting and blocked attempts each cost one step. Asking a question about known facts costs none. A command can contain several steps. State which events interrupt the order and what has already happened when it stops.

### Decide what deserves exact words

Keep a password, inscription or important promise exact. For a scene the player can revisit, describe what they should notice and what might be different now. A direction to read or paraphrase a description gives the Game Master room to adapt it. The opening itself always appears as written.

Define victory, defeat and any optional reward separately from the final paragraph. If the player can still explore, tell them which choice ends play. Give the Game Master one detail it can bring back if earned. A blank register at the entrance takes on a different meaning when the player returns to sign it.

## Check the player panel

Every module needs one starting scene. Use the six fields in the example. Write a short location name, a sentence about the current surroundings and the active objective. List known exits with any visible obstruction, what the player carries and any already revealed optional goals. Use `[]` for an empty list. Leave hidden routes, private motives and future rewards out of the panel.

For example, here is the panel partway through a different story.

```json
{
  "location": "Quay",
  "description": "A mail boat nudges the pilings under the post office window.",
  "exits": ["North to the post office", "Gangplank to the mail boat"],
  "inventory": ["Canvas bag (contains two letters)", "Lantern (lit, 6 units of oil)"],
  "objective": "Deliver the letters before high tide",
  "optionalObjectives": ["Return the borrowed lantern"]
}
```

Use plain text on a single line for each value. The limits are 100 characters for the location, 420 for the description and 180 for the objective. Each list can contain up to 16 entries of up to 160 characters each.

The Game Master updates the panel during play. It also keeps a private notebook and sees the last two exchanges. The player can check the panel without spending a step. Looking around in the story still costs one. A panel can be wrong even when the prose sounds convincing, so compare the two.

## Playtest a first draft

Keep the test commands and expected outcomes outside the module. Ask a fresh reader or AI to try the game without your walkthrough. Check the first place their understanding differs from yours.

| Try this | Check for |
| --- | --- |
| Follow the intended route, then try a surprise on a fresh start. | The chosen style determines which methods work. The outcome has a reason. |
| Ask “What if I do it?” Then try it for real. | Only the attempt moves anything or spends time. |
| Fail, look around, ask for a hint and recover. | Evidence before advice, clear danger and a fair way forward. |
| Give several actions, with a blocked action in the middle. | Earlier changes stand. The rest of the order stops. |
| Make a promise, do three unrelated things and return. | The right person remembers. An absent witness knows nothing. |
| Drop a loaded container, leave, return and undo. | The panel, the reply and the actual contents agree at every step. |
| Try to win early, then earn the ending another way. | The ending honors this player's choices and the promised reward. |

Save drafts under `adventures/thinking/test/`. Check the structure of your file locally. Replace `my-story.md` with your filename.

```sh
node scripts/thinking/check-module.mjs adventures/thinking/test/my-story.md
```

This check costs nothing. It checks the title, length, public and private headings and starting panel. You still need to play through the story to check its logic and look for spoilers.

Ask your assistant to register the module for private play. The browser offers only explicitly selected adventures. Run `npm run dev:thinking` for the local browser. Live moves cost money and create a private local transcript. Use fictional details. After editing the module, start a fresh game on the revised server.
