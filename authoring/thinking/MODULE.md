---
title: Thinking module reference
order: 18
description: Check a module’s public header, private notes, opening scene, turn timing and optional media files.
---

# Thinking module reference

A Thinking adventure needs one file, `module.md`. The toolkit reads the ID and title. The AI Game Master reads the rest as directions for running your world. Start with [your first adventure module](README.md) for a playable example.

## Write for the Game Master

Start the file with a short YAML header, called front matter. Here’s the start of [*Closing Time*](RPG.md).

```markdown
---
id: closing-time
title: "Closing Time"
---
Start on the pier. The last ferry is pulling away. The bell has lost its clapper.
```

The two `---` lines enclose exactly two public fields, in either order. Put each on its own line without indentation. Nested YAML and extra keys aren’t supported.

- **`id`** identifies the adventure. Write it without quotes. Start with a lowercase letter and use only lowercase letters, digits and hyphens, up to 40 characters in all. The toolkit sets it once from the lowercase folder name. Keep it even if you move the folder or change the title.
- **`title`** is the name players see. Use one line of plain text or put it in double quotes, as above.

Everything after the second `---` is private prose for the Game Master during play. Write 1 to 12,000 characters after the game normalizes line endings and trims surrounding whitespace. The header is outside that limit. Headings are optional. Leave JSON out of the prose. **Keep specific player commands and their expected results to your [playtests](../PLAYTEST.md).**

Here’s one way to organize a module. Use the parts that help you tell the story.

- **Opening** gives the player a reason to act. Where are they? What can they see? What do they have with them?
- **Running the adventure** gives the Game Master a feel for the tone and the few things the story depends on.
- **Locations** get their own headings. Describe the scene, ways out, objects, characters and what changes on a return visit. A ledge above a cave floor might deserve a separate entry even though both are in the same room.
- **Puzzles** explain the trick and the clues that make it fair. Describe the route you had in mind and why it works. Give the Game Master enough facts to [judge other approaches](CLASSIC.md).
- **Endings** explain what resolves the story and what becomes of the people in it.

## What the player sees

On a new game, the Game Master reads the full prose and any picture list. It writes an introduction in the voice you describe and fills in the player’s panel. Give it a sense of the place, a reason to act and the clues a newcomer should notice. You can draft a passage to suggest the tone. Quote any words that must survive a retelling, such as an inscription.

In the [starter adventure](RPG.md#a-complete-module), the ferry pulls away as the player reaches the pier. The module describes the bell, the sign and Kit’s struggle with his letters. It gives the Game Master other facts to use later, such as what the captain can hear.

Check the panel. Does it show the pier, the bell and the goal of catching the ferry? The player starts empty-handed. The gangplank should appear as an exit only when the ferry returns. Keep optional goals hidden until the player learns about them. The built-in player turns each known exit into a button. Include visible obstacles, so the player can tell when a door is locked.

**Seeing something and reaching it are separate questions.** The hoard glitters far below the ledge. A purse left among those coins is out of reach. A purse the player carried up is still in their hand. Play the climb both ways and check the pictures and inventory. Come back down and see what’s still there.

The Game Master starts with an empty notebook and can record details it establishes in the introduction. The player has yet to act. No time passes, no puzzle is solved and no handout appears. The game saves this opening separately from the moves. Resume brings it back unchanged. Undoing the first change restores it, including the initial notes. A fresh game may tell it differently.

During play, the Game Master sees the last two exchanges and keeps notes on lasting changes. It also sees the introduction on the first two moves. Check that the panel and the story agree after a move. If the player gives Kit the spoon, it should leave their inventory.

The GM has an 8,000-character notebook. For complicated moves it can try edits on a private draft and calculate quantities before it answers. For instance, it can check how many ferry trips the remaining fuel permits, record the new fuel level, then update the passenger list. Describe the rules in prose. The GM chooses whether to use these tools, up to three calls combined. It saves the final result once. Test that Undo restores all the quantities together.

## How time passes

Acting, looking around, waiting and making a failed attempt each cost one step. Answering a question from known facts or asking for clarification costs none. The player can read the panel for free.

A single command can take several steps. Try “take the spoon, ring the bell with it and board.” If the wake puts a letter in danger, the player gets a chance to react before boarding. The Game Master skips the rest of the command and waits for your next move.

A journey can hold 100 moves. The opening uses none. A question that the Game Master answers from known facts uses one move even though no time passes in the story. Leave room for exploration and mistakes. A local OpenAI preview also has a separate [API call budget](../PLAY.md).

For a timed puzzle, describe **when the danger begins, what the player notices and what happens if they linger**. In *The Dragon’s Small Lair*, the player has two heartbeats on the ledge. After the first the dragon’s nostrils flare. After the second it looks up and breathes fire across the ledge.

The leap brings the open eye within reach for one action. That’s the important fact. A player might plan the whole attack from the ledge or decide where to strike in midair. [Try both in playtesting](../PLAYTEST.md). If a precise sequence matters to the plot, explain why.

## Images, voices, narration and sound effects

Give the Game Master choices that express the intent of `module.md`. Use any combination of these four collections or none. The author supplies the choices. The GM decides what fits the current moment as it writes the turn. A description helps it choose. The module and what happened in play decide what is true.

| Collection and file | Required list | What goes in each entry | What the GM chooses |
| --- | --- | --- | --- |
| [Images](ILLUSTRATIONS.md) in `images/images.json` | `images` | `file`, `kind`, `description`, public `caption` where needed, optional [`loopStart` in seconds for video](ILLUSTRATIONS.md#direct-a-looping-video) | A location, objects and a newly revealed handout. The player controls the reverse view. |
| [Voices](VOICES.md) in `voices/voices.json` | `voices` | `name`, `description`, preset `fallback` | Performers and acting directions for live narration. The narrator stays consistent between lines of dialogue. |
| [Narration](NARRATION.md) in `narration/narration.json` | `narration` | `file` and `kind` with `description` and exact `text` for replies or `image` for captions | Recorded passages to mix with live speech. Object and handout clips follow their images. |
| [Music and sounds](EFFECTS.md) in `effects/effects.json` | `effects` | `file`, `kind`, `description` | One music or environmental loop, a one-time event, both or silence. |

Each JSON file holds one object. Its named list is an array of objects. Most fields are strings. Video `loopStart` is a number in seconds. Give each GM choice a private `description` on one line, up to 320 characters. Describe what a player will see or hear and any difference that matters when choosing. Leave technical generation instructions out. Public image text goes in `caption`. Supply it for handouts, reverse views and objects with a recording. Omit it elsewhere if it would repeat the story. A reverse image uses a `from` list in place of `description` because the player turns around.

Keep each prepared WebP, [silent WebM video](ILLUSTRATIONS.md#direct-a-looping-video) or MP3 beside its list. Use its exact filename in `file`. Before the extension use 1–59 lowercase letters, digits or hyphens, starting with a letter or digit. Avoid reserved device names. Use regular files without links. A voice has a `name` because it can perform many readings. Its finished pre-recorded narration goes in `narration/`. Keep account IDs, keys, auditions and private bindings out of all four lists.

For example, when the pier bell rings, the GM might show the boat arriving, have Kit call out and play a single bell strike over the water. The module can suggest the mood in a sentence. No script of triggers is required. A player who cannot see or hear the scene should still have the evidence needed to act.

Run `aak check` and build into a fresh folder. Play through the moment and Undo it. Compare the player’s experience with `images`, `voices`, `narration` and `effects` in the same [private playtest history](../PLAYTEST.md#read-the-playtest-history).

## Update an older draft

Move the existing `id` and `title` from `listing.json` to the [header](#write-for-the-game-master) in `module.md`. Keep a complete three-field listing if you want menu details. Otherwise set the old listing aside outside the adventure folder. Leave existing prose intact. If the draft still has a starting scene block, turn it into prose, keeping the clues, carried items and exits. Remove any `opening` from `images/images.json` and describe when each picture belongs. Check the files and rebuild into a fresh output folder. Test any changes to the prose or pictures in a new game.
