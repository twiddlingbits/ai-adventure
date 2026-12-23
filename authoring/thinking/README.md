---
title: Choose a style of play
order: 4
description: Choose how much freedom to give the Game Master, then check your adventure module and its public starting scene.
---

# Write a Thinking adventure

**Using the installed toolkit?** Start with `ai-adventure create lighthouse --thinking` and `cd lighthouse`. Run `ai-adventure check`, `ai-adventure test` and `ai-adventure build` there. Rehearse the scenarios in `tests/` with your Game Master after the module checks pass.

For a preview, choose `ai-adventure play --assistant` and ask your coding assistant to follow the generated `AGENTS.md` (no API key), or put `OPENAI_API_KEY=your-key-here` in a private `.env` beside `module.md` and run `ai-adventure play --openai` (paid). See [both play options](../#playtest-your-own-adventure). Skip the repository setup, local menu and `npm run` instructions below unless you are working in an engine checkout.

In Thinking, you write an **adventure module** in a Markdown file named `module.md`. Your writing assistant can help you draft it. During play, an AI Game Master reads the whole module on every move, decides what happens and describes the result. Your first decision is how much freedom to give it.

## Choose a guide

Imagine the last ferry pulling away. The player needs to ring the pier bell, but the clapper is missing. You pictured them using a wooden spoon. They take off a boot instead.

- **[Write a classic text adventure](CLASSIC.md)** if the fun is working out a puzzle you designed. You decide which solutions work and give the player the clues to find them. The Game Master recognizes different ways of describing the same action.
- **[Write an open-ended RPG](RPG.md)** if the fun is seeing what the player invents. You decide what the captain can hear, why she might return and what happens if the player delays. The Game Master judges the boot by the sound it could make.

Each guide has a complete version of *Closing Time* to copy, a prompt for your writing assistant and a short playtest.

Both styles use Thinking. Tell the Game Master which style you want in the private directions. There’s no switch to set. You can make an exception, such as a lock in an RPG that opens only to an exact phrase. For puzzles that need rules enforced by code, see the [Classic engine](../classic/README.md).

## How hard should the game be?

Before you write the opening or plan the pictures, agree with your AI writing assistant on who will play and how hard you want the game to be. Pick a puzzle and ask three questions from the player’s point of view.

1. **Discovery** — What objects are worth investigating?
2. **Understanding** — What purpose might they serve?
3. **Problem solving** — How do I use them together?

An illustrated game makes discovery much easier. The object list names things worth a closer look, and the painting lets the player select them. Understanding their purpose and working out how to use them together still take thought.

Decide where you want the challenge to be. A spoon lying beside the bell is easy to find. A spoon inside a closed hamper takes some looking for. Either way, the player still has to think of using it as a clapper. If you hide the spoon, check that the painting, object list and labels all keep it hidden until the player opens the hamper.

Watch a new player try the scene. Ask what gave them the idea. If trying every pair of objects worked without reading a clue, was that the experience you wanted?

Rate the main route for a first-time player. Use the clues the player actually gets, including what they can see in pictures. Leave optional challenges out of the rating unless they’re central to the experience.

| Difficulty | What a player can expect |
| --- | --- |
| Easy | A clear goal and a few steps with clues close at hand. |
| Moderate | Several steps that call for connecting observations or trying combinations. |
| Hard | Clues spread across places, or choices that depend on timing and scarce resources. |
| Expert | Several demanding puzzles whose solutions depend on each other. Expect to revisit assumptions. |

Estimate time separately. A short game can be difficult. Playtest the version players will see and adjust the menu estimates. They have no effect on the Game Master or the rules.

## What the player sees

Keep the module within 12,000 characters. Begin with a title such as `# Closing Time`. Use the following headings once each, in this order.

| Heading | What goes there | Who sees it |
| --- | --- | --- |
| `## Opening for the player` | The first passage of the story, exactly as you want it to appear. | The player and the Game Master. |
| `## Private directions` | Your choice of style, the facts of the world and how to judge a move. | The Game Master, with one public section below. |
| `### Starting scene` | A fenced `json` block with the six fields shown below. | Its contents appear on the player’s panel immediately. |

Use `###` for any other headings in the private directions. Keep secrets out of both the opening and the starting scene. For instance, the player can see a sealed letter without knowing who signed it.

## What should the player figure out?

In your private notes for each location, name any puzzle there. Say what the player must work out, what they can notice and which details the Game Master can supply once they have the idea. Skip this for locations without a puzzle.

For example, here’s a note for *Telling the Bees*.

> **Kitchen · Lighting the smoker.** The player must choose a source of heat. They can see embers glowing behind the stove grate. If they just ask to light the smoker, leave it cold and ask how. Once they choose the stove or its embers, describe how they work the bellows.

If the puzzle spans locations, give it one shared note under a heading such as `### Returning the swarm`. Put the clues where players can find them. The yard might describe the scent of a herb and the orchard the restless bees. Explain what calms the swarm once in the shared note. That way, changing a solution won’t leave two locations with different rules.

Test a request that names only the goal, then one that supplies the missing idea in the player’s own words. The first should leave the choice open. The second should work without a special phrase.

## Fill in the panel

Here’s the starting scene for a delivery adventure. The empty list means the player has yet to discover an optional goal.

````markdown
### Starting scene

```json
{
  "location": "Quay",
  "description": "A mail boat nudges the pilings under the post office window.",
  "exits": ["North to the post office", "Gangplank to the mail boat"],
  "inventory": ["Canvas bag (contains two letters)", "Lantern (lit, 6 units of oil)"],
  "objective": "Deliver the letters before high tide",
  "optionalObjectives": []
}
```
````

Use a single line of plain text for each value. The location can have up to 100 characters, the description 420 and the objective 180. Each list can have up to 16 entries of 160 characters each. Use `[]` for an empty list. Include known exits even if blocked, and say what blocks them.

In the browser, each known exit becomes a button. Use a short route description such as “North to the post office.” Selecting it asks the Game Master to try that route. A locked door can still block the way.

The Game Master updates the panel as play continues. It also sees the last two exchanges and keeps a private notebook of lasting changes. Check that the panel and the story agree after a move. If the player leaves the bag on the boat, both letters should go with it.

## Illustrate your adventure

The Thinking browser can show a painting of the current place, pictures of nearby objects and what the player carries. A **handout** is a picture the player discovers during play, such as a page from a book. It stays with the move that revealed it. A player can reopen it for free. Undoing the discovery removes it unless an earlier copy remains.

### Decide what belongs in the painting

Give players the pleasure of seeing their actions change the world. A richer set of pictures can make an adventure more entertaining, especially when players return to a familiar place and notice a difference. In *Telling the Bees*, the orchard gate stands open on the way home and the branch that held the swarm is bare.

Plan variations for **objects** as well as **places**. Imagine the pictures side by side. What tells you at a glance that the smoker is lit or the basket is full? Follow the object from the scene to the player’s hands and back. Check the painting, close-up, label and carrying list after the change, after dropping the object and after Undo.

Imagine the player leaves with everything they can carry. What should still be in the picture? In *Telling the Bees*, the two hives stay under the eaves. The basket can travel. Paint the hives into the yard and give the basket its own picture. A permanent fixture can also have a close-up in the object list.

| When the player… | What should change |
| --- | --- |
| Lights the smoker | Replace the cold smoker with its smoking version wherever the player left it. |
| Catches the swarm | Show the same orchard with a bare branch and one full basket. |
| Drops the full basket | Show the basket at the current location. Keep the bees inside it. |
| Looks around the kitchen | Show the open almanac from a distance. Keep the writing private. |
| Reads the almanac | Attach the page to this move. Include the exact writing in its text description. |
| Examines the straw hive | Show the view across the yard from hive height as a handout. Add the newly discovered route to the exits. |

When a change dominates the scene, make two views from the same angle. Give your artist the first painting as a reference and specify what changes in the second. For a dragon’s lair, keep the rocks and ledge in place and show the dragon alive in one version and slain in the other. Check that both pictures agree with the directions in your story.

### Check the view from the player’s position

Before asking an AI to paint a location, read the nearby locations, object descriptions and private puzzle notes together. Trace the player’s path. Where do they stand? What can they see from there? What can they see only after they bend down, open something or move closer?

In *Telling the Bees*, the player stoops at the straw hive and looks back across the yard. From that height they can see a way through the hedge. A continuous brick wall would make the discovery hard to believe. Give the artist a direction like this.

> Paint two hives under the cottage eaves, facing across open grass toward a hawthorn hedge. On the far side of the yard, the brick wall gives way to hawthorn that grows down to the ground. Tall grass hides the base of the hedge from this standing view.

Check the finished picture twice. First, look at it as a new player. Can you spot the solution too soon? Then try the discovery in the game. Can you explain how the player sees it from there? A close-up of the hive can show its shape and texture. The view back across the yard belongs to the discovery.

In a dark scene, decide which light sources still work. In *The Hollow That Answers*, putting out the lamp on a ledge calls for a dark view. The same action in a sunlit hut only changes the lamp picture. Test the last unit of fuel as well as deliberate actions. If two things can change independently, list the combinations before painting. The vault has three states for the stone and two for the bars, so it needs six views.

### Prepare the files

Keep the starting scene in `module.md`. Create an `images` folder beside it. Put `images.json` and the WebP pictures inside that folder. Use just the filename to reference each picture. Here is a small example for the quay.

```json
{
  "theme": "storybook",
  "opening": {
    "image": "quay.webp",
    "exitMarkers": [null, "gangplank"],
    "visibleObjects": [{"name": "Mail boat", "image": "boat.webp"}],
    "inventory": [null, null]
  },
  "images": [
    {
      "file": "quay.webp",
      "kind": "location",
      "objectTargets": [{"image": "boat.webp", "x": 20, "y": 38, "width": 42, "height": 30}],
      "exitMarkers": [{"marker": "gangplank", "x": 67, "y": 56}],
      "description": "At the quay while the mail boat is moored.",
      "alt": "A small boat rides against the pilings beneath the post office window."
    },
    {
      "file": "boat.webp",
      "kind": "object",
      "description": "The mail boat, viewed from the quay.",
      "alt": "A narrow gangplank leads onto the deck."
    },
    {
      "file": "timetable.webp",
      "kind": "handout",
      "description": "Show only when the player reads the timetable on deck.",
      "alt": "Last collection at the quay an hour before high tide."
    }
  ]
}
```

- Choose `storybook` for light paper or `journal` for a dark background. You make this choice for the adventure.
- `opening` sets the first view. Use one inventory picture per starting item, in the same order. The two `null` entries leave the bag and lantern in the list by name. A location or an object can also use `null` when no picture fits. The optional `opening.exitMarkers` list follows the order of the starting exits. Here the post office has no marker and the boat uses `gangplank`.
- `description` tells the Game Master what the picture shows and when to use it. `alt` is public as soon as the picture appears. Describe what a player could learn by looking, including any words that matter. Keep the explanation of the puzzle private.
- Put the facts and rules in the module. For example, say where the timetable hangs and what it says. The Game Master gets the filenames, kinds, descriptions and available marker names. It cannot see the pixels, coordinates or `alt`.

Use a wide landscape for a place and a clear silhouette for an object. Check your handouts at phone size.

### Let the player use the pictures

Opening a close-up and zooming are free. **Examine** sends a move to the Game Master, just like typing “examine the almanac.” A player can study the drawing of the book as often as they like. Reading or examining the book reveals the page in the story.

Players can choose **Pick up** or **Drop**, or drag a picture onto the other section’s heading or empty space. The Game Master decides whether the object moves. If an object is also an exit, test both actions. Trying to pick up a bolted gate should leave the player where they are with the gate still bolted.

### Make an object in the painting interactive

If an object has a clear place in the painting, draw an invisible rectangle around it with `objectTargets`. In the quay example, the boat starts 20% from the left and 38% from the top. Its rectangle covers 42% of the picture’s width and 30% of its height. Use the filename of the boat’s object picture. Keep each rectangle inside the picture and separate from other object rectangles.

The same rectangle supports two actions. Selecting the boat opens the same free close-up as choosing its picture or name in **This location**. From there the player can choose **Examine**. Dragging another object onto the painted boat sends the same request as dropping it on the boat in the list. The door symbol still means travel. Clicking the background enlarges the painting for free.

Mark each location or reverse view separately. The target works only while one object in **This location** has that picture and its name identifies it clearly. For example, mark the swarm on the branch in one orchard painting. Leave the bare branch unmarked in the other. Test the same spot before and after catching the bees.

### Let players try two objects together

Dragging an object onto another sends “Use X on Y” with the names shown on the screen. Opening the first picture and choosing **Use on…** does the same thing. The target appears over any other object, so players can experiment without the interface giving away a solution.

Keep object names short and distinct. “Lit smoker” and “Old straw hive” work well in a sentence. If a simple use has a particular meaning, explain it in the private puzzle note. For example, using the key on a hive means one knock unless the player asks for more. Try the gesture and type the same request. Both should give the same result. Then try the key on the gate and check that the Game Master respects the bolt.

### Check the puzzle list

After the first solution, **Puzzles solved so far** appears below the task. The Game Master supplies a short entry such as “Lit the smoker” when the player overcomes an obstacle. When space is tight the list shows the latest three. Select **View all** to see the complete history without spending a move.

There’s no checklist to write. Where a puzzle takes several steps, say what finishes it. Test that the first two knocks earn no entry and the third does. Undo the third knock and check that the entry disappears.

### Mark a way through

Look for each visible exit in the painting. If you can point to it, add a small door symbol there with `exitMarkers`. In the quay example, the door sits 67% across from the left and 56% down from the top. Both coordinates range from 0 to 100. Leave enough space for a fingertip between doors. If a gate is also an object, place the door symbol just above it so players can tap either one on a phone. If the path is out of view, the player can still use the exit list.

Give each route a short, meaningful name such as `orchard-gate` or `badger-gap`. Use lowercase letters and digits, with single hyphens between words, up to 64 characters. Two routes can both lead east. Name the feature that tells them apart.

The Game Master chooses a marker as it describes an exit. “Back through the iron gate” and “West through the open gate” can both use `orchard-gate`. The wording is free to change. Only known, distinct exits get door symbols. Selecting one tries the same move as selecting the exit in the list. A locked gate still blocks travel.

You can mark an exit on a handout too. For example, here is the picture that appears when the player discovers a passage.

```json
{
  "file": "low-view.webp",
  "kind": "handout",
  "description": "Show only when examining the straw hive reveals the badger gap.",
  "alt": "At ground level a narrow track leads under the hedge to the orchard.",
  "exitMarkers": [
    {"from": "yard.webp", "marker": "badger-gap", "x": 50, "y": 51}
  ]
}
```

Here `from` names the location picture where the journey begins. If the yard also has an open-gate painting, add a second entry with that filename. After the player leaves, the picture stays in the story and the door disappears. Check that looking around before the discovery gives away neither the passage nor its marker.

### Give the player a second view

Use a second view when something worth seeing lies behind the player. In the orchard the pear tree fills the frame. **Turn around** shows the two ways home. Looking back costs no move. To try this, add a picture like this one to `images`.

```json
{
  "file": "orchard-return.webp",
  "kind": "reverse",
  "from": ["orchard-swarm.webp", "orchard.webp"],
  "whenVisible": "gate.webp",
  "alt": "A low passage runs under the hedge on the left. The iron gate on the right is shut.",
  "exitMarkers": [
    {"marker": "badger-gap", "x": 19, "y": 65},
    {"marker": "orchard-gate", "x": 73, "y": 45}
  ]
}
```

List the location pictures this view goes with in `from`. Here the player can look back whether the bees are on the tree or gone. The optional `whenVisible` names an object picture in the current location. This view fits while the gate is shut. A second painting uses `gate-open.webp` for the open gate. Omit `whenVisible` for a view that stays the same.

The browser offers **Turn around** when exactly one reverse picture fits and all its marked exits are known. The game selects the picture from the current scene, so leave out `description` on reverse pictures. Check both views after a change and after Undo.

### Check the pictures

Use 1–64 unique filenames such as `basket-full.webp`. Before the extension, use 1–59 lowercase letters, digits or hyphens, beginning with a letter or digit. Use one line for each description (up to 320 characters) and text alternative (up to 1,000). The private list sent to the model can take up to 12,000 bytes. Keep `images.json` within 64 KiB, each WebP within 4 MiB and all pictures together within 24 MiB.

Run the free check with both paths. This example uses *Telling the Bees* from a separate `ai-adventure-catalog` clone beside the engine. For your own adventure, substitute your module and image folder.

```sh
node scripts/thinking/check-module.mjs ../ai-adventure-catalog/thinking/telling-the-bees/module.md ../ai-adventure-catalog/thinking/telling-the-bees/images
```

The browser finds the `images` folder automatically. Restart the local server and start a fresh game after changing the pictures. The checker verifies the list, file headers and opening references. Open each picture to see what it actually shows.

Try a question about reading the book, a failed move followed by “then read it,” and finally a successful reading. Only the last move should reveal the page. The Game Master decides when evidence is due, so test this even when the files pass every check. Then undo the discovery and try another approach.

## How time passes

Acting, looking around, waiting and making a failed attempt each cost one step. Answering a question from known facts or asking for clarification costs none. The player can read the panel for free.

A single command can take several steps. Suppose you’ve put down the bag and blown out the lantern. You type “pick up the bag, cross the gangplank and light the lantern.” If the crossing is blocked, you’re still on the quay holding the bag. The lantern stays unlit. The Game Master skips the rest of the command and waits for your next move.

For a timed puzzle, write down **when the clock starts, what costs time, what the player notices and what happens when time runs out**. In *The Dragon’s Small Lair*, arriving on the ledge leaves two actions. Looking around spends one. The warning appears in the words and in the painting. Asking what you’re carrying costs nothing.

Say what happens to the rest of a command when a scene interrupts it. Try “jump and strike” as well as “jump” followed by “strike.” If the leap requires a fresh decision, explain the pause to the player and discard the earlier attack. Test a failed action too. Describe the attempt, the landing and its consequence in that order.

## Check the file and play it

Create a folder such as `adventures/thinking/test/my-story/`. Save your story as `module.md` inside it. From the project folder, check your draft for free.

```sh
node scripts/thinking/check-module.mjs adventures/thinking/test/my-story/module.md
```

The free local check verifies the title, length, headings and starting panel. Only a playtest can tell you whether the adventure makes sense or gives away a secret.

For the menu, add `listing.json` next to `module.md`. For example, use `{"id":"misty-quay","description":"The last ferry has sailed. A bell rings out in the fog.","difficulty":"Moderate","duration":"10–20 min"}`. Choose a unique ID made of lowercase letters, digits and hyphens. Start with a letter or digit and keep the ID stable so players can resume. The title comes from the first heading in your module.

Both estimates are optional. Use a [difficulty from the table](#how-hard-should-the-game-be) and a nonempty, single-line duration of up to 40 characters. The menu detects **Illustrated** or **Text only** from the pictures used during play. A cover alone counts as text only.

Choose a cover that feels like the adventure. Save it as `cover.webp` next to `module.md` in a wide 16∶9 frame, up to 4 MiB. Everyone can see the cover before playing. Leave surprise discoveries for the game. If you omit the cover, the menu shows a lantern.

Run `npm run build:adventure -- adventures/thinking/test/my-story` with your folder name. The build checks the story and creates a playable folder with the listing, module, cover and pictures named in the image list. Author notes and test cases stay in your source folder. The playable copy still contains private directions, so keep it on the server.

Add your source folder to the `thinking` list in `adventures/local-menu.json`. Run `npm run dev:adventures` to build and play the selected adventures locally. Live moves cost money and create a private local transcript. Use fictional details. After editing the module, restart the server and start a fresh game.

## Keep playtests beside your adventure

Create a `tests/` folder next to `module.md`. For example, `adventures/thinking/test/my-story/tests/crossing.md` might list a blocked crossing, the clue a player should see, then a second attempt that succeeds. For an illustrated adventure, include which picture should appear and which secrets should stay hidden.

Use Markdown for a walkthrough or JSON for a scripted rehearsal. Keep only fictional examples here. Leave executable checks in the shared test tools and keep real transcripts and saves private. The build leaves `tests/` out of the playable copy, and the Game Master never sees the walkthrough. Adding a file alone does not run it.

Give a fresh reader the opening without your walkthrough. The first time they see a choice you didn’t expect, ask what gave them the idea.
