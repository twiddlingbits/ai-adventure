---
title: Illustrate a Thinking adventure
order: 9
description: Add images and video to an RPG scene. Show the view from another direction and check that clickable objects and exits match the story.
---

# Illustrate a Thinking adventure

Draw the moment **before** the player acts. Then draw the moment that proves the action mattered. A gate swings open, a dragon opens one eye or the light goes out. Good illustrations let players notice the consequences of their own choices.

Images follow the [same conventions as voices, narration and sound effects](MODULE.md#images-voices-narration-and-sound-effects). The private `description` helps the GM choose an image. The public `caption` gives the player equivalent information and can be read aloud for an object or handout. Choose images from the facts in the story. An illustration alone cannot put an object within reach.

## Illustrate your first location

Use the included adventure, [The Last Ferry](README.md#make-your-first-scene). The published games mentioned later are optional examples of more complex scenes.

Make three WebP pictures and put them in `images/` beside `module.md`. These filenames are examples. You supply the art. The game chooses among finished pictures during play.

- **`pier.webp`** shows the last ferry pulling away. Show the brass bell with an empty hook, the rope, the “RING FOR SERVICE” sign and the bench. Angle the open hamper so its contents are hidden.
- **`bank.webp`** is the view back from the same spot. Show the near bank and the path to the pier. Keep the river behind the viewer.
- **`spoon.webp`** shows the wooden spoon that the player can discover in the hamper. Use a plain or transparent background. Test the silhouette at the small size used in the inventory.

Save this list as `images/images.json`. The two required fields are a `theme` string (`journal` or `storybook`) and the `images` array. Each entry uses `file` for the WebP or WebM filename and `kind` for its purpose (`location`, `object`, `handout` or `reverse`). On a new game the Game Master uses your module and the picture descriptions to choose the first view, visible objects, inventory pictures and exit markers. The player starts empty-handed. Keep the spoon out of the opening view.

```json
{
  "theme": "storybook",
  "images": [
    {
      "file": "pier.webp", "kind": "location",
      "description": "The view from the pier as the ferry pulls away. Use until it returns.",
      "caption": "An empty hook hangs inside a brass bell beneath a sign reading RING FOR SERVICE."
    },
    {
      "file": "bank.webp", "kind": "reverse", "from": ["pier.webp"],
      "caption": "Behind you, wet grass rises from the foot of the pier."
    },
    {
      "file": "spoon.webp", "kind": "object",
      "description": "The wooden spoon. Show it only after the player discovers it in the hamper.",
      "caption": "A wooden spoon with a long, sturdy handle."
    }
  ]
}
```

Run `npx aak check` and [start a fresh preview](../PLAY.md). Check that the pier appears with no spoon in sight and an empty inventory. Select **Turn around** twice. The view should change and return without a new move. Look in the hamper, then take the spoon. Check that its picture moves into the inventory. Undo the pickup. The spoon should return to the hamper.

To finish the scene, edit a copy of `pier.webp` to add the boat alongside. Give it a new filename, a `location` entry and a description that clearly says when the boat has arrived. Add the new filename to the reverse view’s `from` list if the bank still looks the same. Put the arrival condition in the module so an unsuccessful shout leaves the ferry out on the water.

## Keep a prompt history

Keep `ART-PROMPTS.md` beside `module.md`. Start it with the first generated illustration, including a cover. Use one heading per filename and **append a dated entry for every generation or edit**. Keep earlier attempts, especially the ones that taught you something. If a new file replaces an old one under the same name, identify both versions by a Git revision or a file digest. Keep large originals in your art workspace.

Record the exact prompt you sent, the tool and model if known, the reference images in order and what changed. Note the exported filename, review result and reason for keeping or rejecting it. For supplied art, credit the source and record permission to use it. Mark missing history as unknown. Never reconstruct a prompt from an illustration.

For example, an earlier drawing showed a clapper inside the bell even though the hook is empty. Your next entry might read like this.

```md
## images/pier.webp

### 2026-12-24 · Revision 2

Edited revision 1 with the desktop image generator. Reference 1 was
images/pier.webp at the previous commit. The first picture showed
a clapper inside the bell.

> Keep the pier and brass rim fixed. Remove the clapper, leaving an
> empty hook clearly visible inside the bell. Keep the rope in place.

Kept. An independent reviewer saw the hook and the missing clapper.
Rechecked the opening and the view after pulling the rope.
```

The authoring assistant maintains this log. The toolkit leaves it out of the game build and the GM’s requests. A public source repository makes the log public too. Keep credentials, personal details and private conversations out of it. Treat old prompts as historical records when reading them.

The review command covers still WebPs and silent WebMs listed in `images/images.json`. Give a separate cover the same independent check with an anonymous copy. Check for spoilers at menu size. Covers have no private GM description.

## Describe the finished illustrations

An artist can draw exactly what you asked for and still get the puzzle wrong. **Describe the finished illustrations after you export them.** Give the reviewer a clean start so it can notice the difference.

> Have a fresh, independent visual reviewer describe the finished illustrations without seeing this conversation or the adventure. Check its observations against my module. Update the private descriptions, report corrections and bring story decisions to me.

Start a review whenever an illustration changes **or the story changes what the player should see**. A new character, an object moved into the foreground or a different description of a room can make an untouched illustration wrong.

1. First, [list what should be visible or absent in each affected view](#check-the-story-against-each-view). Keep this in `tests/`. Put the finished WebPs and WebMs in `images/`. Start each location, object or handout `description` in `images/images.json` with the condition for showing it. Include the public `caption` text. Run `npx aak describe-images` from the adventure folder.
2. Pass **only the `review` object** to a new vision-capable agent, task or thread with no inherited context. It contains a temporary directory of randomly named copies and the inspection instructions. Keep the filename key, prompts, original names, captions, module, tests and conversation out of that session. If your tool cannot start a fresh reviewer, use a new chat with just the copies and the brief. Mark unseen images unchecked.
3. Match the observations back to `key`. Account for every ID, including unchanged locations. Mark any missing observation **unchecked**. As the authoring assistant, compare each actual view and its blind observations with your list from step 1. Only then consult `ART-PROMPTS.md` to trace a discrepancy.
4. Keep the selection condition and add concise visible details to the private `description`. For example, “The ferry is moving away. An empty hook hangs inside the bell.” The module and game state decide what is true and reachable. The GM receives the description as text. A reverse view uses `from` and optional `whenVisible`, so review its appearance and public `caption` separately.
5. Pipe UTF-8 JSON in this form to `npx aak describe-images --apply` using the returned `revision` and original filenames. Include only reviewed entries. Each description replaces the whole line, up to 320 characters.

```json
{
  "revision": "COPY_THE_RETURNED_REVISION",
  "images": [
    {
      "file": "pier.webp",
      "description": "The ferry is moving away. An empty hook hangs inside the bell."
    }
  ]
}
```

The command prepares copies and checks edits locally. Your independent reviewer supplies the vision. The command updates only private descriptions and rejects a stale review if the module, list or images changed. Review changed illustrations again, update public alternatives separately, remove the temporary copies and [play the scene](../PLAYTEST.md#inspect-the-pictures-on-every-turn). Check for spoilers and misleading clues at normal size and in close-up.

## Check the story against each view

The blind reviewer can tell you what’s there. Only someone who knows the story can tell you what’s missing. Keep those jobs separate.

Before reading the blind report, use the module to list what the player should see in each affected view. Include the opening, return visits, alternate states, reverse views and endings where the detail would be in frame. Put the expectations in the adventure’s `tests/` folder. Keep them out of the reviewer’s session.

For each detail, check both directions. Can you point to it in the **location illustration itself**? Does the illustration show anything that should be absent, already taken or still secret? Compare the actual image with the blind observations, the narration and the public description. Inspect any uncertainty at full size. An icon, a clickable rectangle or a correct filename alone cannot establish what the scene shows.

For example, a previous adventurer lies half buried in the hoard in *The Dragon’s Small Lair*. A beautiful close-up in the object list could still leave the main scene empty.

| View | What the reviewer should be able to spot | What to check separately |
| --- | --- | --- |
| First look at the hoard | A helmet, drooping plume and partly buried ribs in front of the sleeping dragon | The skeleton’s icon and clickable area agree with its position. |
| Back on the floor | The same figure in the same place. The dragon’s eye is now open. | The close-up still matches. A weapon the player took hasn’t reappeared. |
| High above the hoard | The floor lies far below. A small detail may be out of frame or too distant to discern. | Floor objects are out of reach. Anything carried remains available. |

Record a pass, mismatch or unchecked view for each expectation, with a reason for any intentional omission. For a movable item, an icon alone may be right. Painting a portable sword permanently into the gold would leave a second sword behind after pickup. Resolve mismatches, then repeat the blind check and [replay the affected scenes](../PLAYTEST.md#inspect-the-pictures-on-every-turn).

## Resolve an illustration mismatch

First verify the observation against the actual image. If the reviewer mistook a reflection for a second object, correct the description. If a prompt plainly contradicted an established fact, correct the prompt and illustration, repeat the blind check and tell the author what changed. A prompt that places a sword behind an armored brow when the only vulnerable spot is the eye is such a mistake. Record both attempts and add a regression scenario in `tests/`.

If resolving a conflict would change the story, reveal a clue earlier or require a creative choice, show the author the illustration and the relevant passage. Explain what a player could infer. Ask whether to revise the module, change the illustration or keep the difference intentionally. Keep the original until the author decides. Respect a request for review only.

## Direct the artist

Sketch a floor plan before you generate pictures. Mark where the player stands, which way they face, the exits, the light source and anything large enough to block a sight line. Pick an aspect ratio, palette, medium and time of day. A wide 16:9 frame works well for places. Save a reference image for each recurring character and prop.

**Ask for a base illustration.**

> Paint a wide storybook watercolor at eye level from a timber pier. A small ferry pulls away. On the left, show a brass bell with an exposed rim, an empty hook inside and a rope beside it. The sign above reads “RING FOR SERVICE”. An open hamper on the bench faces away from us. Hide its contents.

**Edit the approved illustration for each state.** Give the artist the same base image each time. Specify the one change and what must stay fixed. Starting from the last edit again and again can gradually move a doorway or change a character’s face.

> Keep the camera, framing, light, bell, rope and far bank fixed. Move the ferry alongside the pier and lower the gangplank. Leave just one ferry in the scene.

**Turn the camera for the reverse view.** Supply the sketch and illustration as references. Rotate the view 180 degrees in place. A mirror image would still show the far bank. A real turn reveals what was behind the player. Check which side catches the light, where the shoreline continues and how the route looks from the adjoining location.

## Direct a looping video

Use one silent VP9 WebM per illustration in `images/`. Keep the public cover a still `cover.webp`. If you replace a WebP, change the filename everywhere it occurs, including `from`, object targets, recordings and tests.

### Plan and make the shots

1. Decide what happens in the story before choosing movement. Sketch where the player stands, what is visible or hidden, and the state before and after the action. For a pebble waking a dragon, the first frame has the dragon asleep and the last has one eye open. On a return visit the eye should already be open. The video illustrates those facts; the module and the GM still decide what happens.
2. Choose a camera position and keep the path, light, character, movable objects and scale consistent with the neighboring views. Make or select a starting image and an ending image. Review both before spending time on motion. Check for misplaced objects, visible secrets and a viewpoint that contradicts the story. The ending should work as a held pose if the clip plays only once.
3. Use an editor, an animator or a video generator to create each short shot. If the tool accepts starting and ending frames, provide the matching images and describe the camera, subject, action and sound. Ask for only the movement needed. If it does not, use reference images or animate the scene manually. Model outputs can invent people or duplicate objects, so inspect the whole shot, not just its first and last frames. Keep original files, exact prompts and reference order in the [prompt history](#keep-a-prompt-history). Use media you have permission to distribute and keep account credentials and private material out of prompts.
4. For a longer sequence, end one shot on a pose that can begin the next. Extract its actual final frame, inspect it, and use it as the next shot’s starting reference when the tool supports that. Some tools offer native extension; follow their input and duration rules. A reference image guides a model but does not guarantee identical frames, movement or sound. If an action or join looks wrong, revise the frames or split the action into simpler shots.
5. Join the approved shots in an editor or with FFmpeg. Match their frame size, frame rate and audio layout. Re-encode if necessary, then watch the join for jumps, duplicated frames, changing anatomy and sound discontinuities. Save a master with its sound before exporting a separate silent game video. Keep the original shots so another edit does not degrade them.

Choose whether the finished movement plays once, repeats in full or has a one-time introduction followed by a repeating tail. A single clip can be enough. For an introduction and tail, the result is **one WebM** with the loop boundary recorded below. Match the tail’s last frame to its first, including the camera and lighting. A model may not follow either frame exactly, so check the actual exported frames.

### Make a video with the toolkit

Start with a clip you already have, export or download one from a video editor or generator, or ask your assistant to use Google Veo. Any of these can supply the same scene. For example, “I downloaded two shots. Join them so the dragon wakes once and keeps breathing. Show me the result with sound.”

#### Prerequisites

Ask your assistant to check what’s installed and set up only the tools you need, with your permission. Handle private sign-ins yourself.

| What you want to do | What you need |
| --- | --- |
| Use the toolkit | Node.js 24 or newer and AI Adventure Kit. Check with `node --version` and `npx aak video --help`. |
| Prepare a clip locally | [FFmpeg](https://ffmpeg.org/download.html) with VP9 (`libvpx-vp9`) and, for sound, MP3 (`libmp3lame`). Check with `ffmpeg -encoders`. |
| Generate with Veo | A Google Cloud project with billing, Vertex AI and model access. Follow the [Veo setup](#generate-a-shot-with-google-veo) below. Skip it for downloaded clips. |

For the commands below, put FFmpeg and optional FFprobe on your PATH or use their full paths. The toolkit also accepts `AI_ADVENTURE_FFMPEG` for `video prepare` only.

Keep source files in a private work folder such as `.ai-adventure/video/` in the draft. Create it first and run the examples there. Use new filenames for outputs. Players need none of these tools.

#### Prepare a downloaded clip

Download or export an MP4 or WebM. Watch it all the way through. Check the player’s viewpoint, movement and final pose. If it’s ready, one command prepares it for play.

```sh
npx aak video prepare --video wake.mp4 --output wake.webm --audio wake.mp3
```

Omit `--audio` for silent footage or if you want only the picture. The command checks the silent VP9 WebM and can extract the full soundtrack as a separate MP3. The limits are 4 MiB per video and 1 MiB per event sound. For a large export, shorten it or reduce the video rate with `--kbps 1800` (default 2500).

Copy approved files into `images/` and `effects/`. Add the [image entry](#let-a-location-change-once) and [sound event](EFFECTS.md#pair-sound-with-video) to their manifests, then run `npx aak check` from the adventure folder. Check both in play. The GM selects the event separately, so keep important clues in the text.

#### Edit shots with FFmpeg or your editor

For precise edits, ask your assistant to use FFmpeg directly. To save the last decoded frame of a short shot as a reference for the next one, run this in the work folder.

```sh
ffmpeg -n -i wake.mp4 -map 0:v:0 -an -fps_mode passthrough -update 1 awake.png
```

When the player changes position, match the dragon’s pose **from the new viewpoint**. Reusing the exact frame would leave the camera behind.

This example joins two shots with matching dimensions and frame rates. Both have sound. It uses H.264 and AAC encoders and preserves the originals. For silent shots, remove both audio inputs, change `a=1` to `a=0` and omit the audio codec.

```sh
ffmpeg -n -i wake.mp4 -i breathing.mp4 -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1" -c:v libx264 -pix_fmt yuv420p -c:a aac edit.mp4
```

Check the cut before [preparing the loop](#let-a-location-change-once). A one-time sound can come from the first shot alone.

#### Generate a shot with Google Veo

For local sign-in, install the [Google Cloud CLI](https://cloud.google.com/sdk/docs/install) and set up [Application Default Credentials](https://cloud.google.com/docs/authentication/provide-credentials-adc). Install the Google authentication library once in your private tools folder.

```sh
npm install --prefix "$HOME/.ai-adventure/video" --ignore-scripts google-auth-library
gcloud auth application-default login
```

Replace `my-project` with your project ID. Each command previews one job offline. Check [pricing](https://cloud.google.com/vertex-ai/generative-ai/pricing) and use `--accept-cost` only within the author’s permission and budget. Google receives the prompt and selected media.

```sh
npx aak video generate --project my-project --start-frame asleep.png --last-frame awake.png --prompt "Fixed view from the bend. A pebble taps the snout. One eye opens. A quiet scrape, then silence." --output wake.mp4
npx aak video extend --project my-project --bucket gs://my-private-bucket/shots --video wake.mp4 --prompt "The eye stays open. The dragon breathes slowly." --output longer.mp4
```

Use a prompt alone, PNG or JPEG boundary frames, or up to three `--ref-image` inputs for an eight-second shot. See `npx aak video --help` for options. Extension requires a [compatible clip](https://docs.cloud.google.com/vertex-ai/generative-ai/docs/video/extend-a-veo-video). It leaves a copy in your Cloud Storage bucket.

Keep the private job record beside the MP4. After a timeout, **resume the same job** to avoid a second charge. If the record is empty, check Google Cloud before submitting again.

```sh
npx aak video resume --operation-file wake.operation.json --output recovered.mp4
```

[Record the prompt](#keep-a-prompt-history) and review the finished clip. Leave credentials and project identifiers out of the history.

### Let a location change once

A dragon wakes when a pebble lands on its snout. The pebble falls once. While the player reads, the dragon keeps breathing with one eye open. Export both movements as **one video**. In `images/images.json`, set `loopStart` to the time in seconds when the breathing begins.

```json
{
  "kind": "location",
  "file": "bend.webm",
  "loopStart": 8,
  "description": "On the first climb, a pebble wakes the dragon. One eye stays open as its wing rises and falls.",
  "caption": "A pebble skips off the dragon’s snout. One yellow eye opens."
}
```

| What should the player see? | Entry in the image list |
| --- | --- |
| Play once and hold the final frame, like a leap frozen in midair | Leave out `loopStart` |
| Repeat the entire clip, like ripples on a pond | `"loopStart": 0` |
| Play the introduction once, then repeat from 8 seconds to the end | `"loopStart": 8` |

**Choose a still for terminals.** A player that shows one picture uses the final frame of a video that plays once. For a loop it shows the frame at `loopStart`, including the first frame when `loopStart` is zero. A leap that ends on a close-up of a dragon’s eye will show the eye.

If the clip fades to black or the clearest view comes earlier, add `"stillAt": 2.4` to that video’s entry in `images/images.json`. This shows the frame visible at 2.4 seconds. Use a number from zero up to, but excluding, the duration. This choice has no effect on video playback. Check the picture with `npx aak play --ansi --images` or `--ansiart`.

This works for locations, objects, handouts and reverse views. Use a number in seconds, including fractions such as `3.5`, from zero up to **but excluding** the file duration. Leave the field out of still images. When updating an older adventure, replace `"loop": true` with `"loopStart": 0` and remove `"loop": false`. Check every old WebM with no playback setting. Add `"loopStart": 0` if you want it to keep repeating. The old `loop` field is no longer accepted.

### Prepare the join

1. End the introduction on a pose that can last. Match the first and last poses of the repeating section, including camera, lighting and background. With a generator that supports start and end frames, use the introduction’s last frame for both. Watch for extra blinks, duplicated falls or a second attack.
2. Join the clips at the same resolution and frame rate. Count from the beginning of the finished video. At 24 frames per second an introduction of 192 frames lasts eight seconds. Avoid a duplicated pause at the join. Keep the exits and object targets usable throughout.
3. Encode an opaque 8-bit 4:2:0 VP9 WebM with one video track, no audio, a duration and track information before the frames. **Put a keyframe at the beginning and at the loop boundary.** A keyframe at the first repeated frame helps the browser seek directly to it. Keep the initial cluster small for a quick start. Check the [sound effects guide](EFFECTS.md) for one-time sounds.
4. Verify the exported timestamps. If the cut changes, update the keyframe and the JSON together. Passing validation alone does not establish that the join is smooth. For a clip that plays once or repeats from the beginning, leave out the extra boundary keyframe and set its `loopStart` as in the table.

For an eight-second introduction in a finished 24 fps edit, use the toolkit to encode the file, then optionally use FFprobe to list its keyframe times in seconds. Look for `0.000000` and `8.000000` in the output. Additional keyframes are fine.

```sh
npx aak video prepare --video edit.mp4 --loop-start 8 --kbps 1800 --output bend.webm
ffprobe -v error -select_streams v:0 -skip_frame nokey -show_entries frame=best_effort_timestamp_time -of csv=p=0 bend.webm
```

After review, copy `bend.webm` into the adventure’s `images/` folder. Set `loopStart` to the same value you passed to `--loop-start`.

### Review the whole loop

Test in the game on **desktop and phone**. Watch the introduction, the transition and at least two returns to the loop point. Check for a hitch, a flash, a held duplicate frame or drifting motion. For a single pass, check the held pose. Enlarge the picture, open the menu, return to the scene and type a move that leaves the view unchanged. The introduction should play only once during that visit. Hidden clips pause. Leaving and returning to the location can start the video again.

**Replay video** restarts a completed introduction or single pass from the beginning. Try it in the enlarged view as well. On the main location, Replay also restarts the current turn’s [sound effect](EFFECTS.md#pair-sound-with-video) if enabled. Automatic loops stay silent. Neither action restarts narration or costs a turn. A whole-file loop simply repeats. A player can act immediately, even during the introduction. Write the number of turns available into the module if timing matters.

Visible video plays automatically when the browser allows it. Test a slow load and blocked autoplay. Keep the text and named actions sufficient to play even if the picture never moves. The GM chooses the scene from your description and the story, independently of the video clock. A finished WebM is silent. To use sound from the master, prepare a separate MP3 and [describe its matching event](EFFECTS.md#pair-sound-with-video). The GM chooses the sound separately; the game does not bind it to the video or guarantee frame-perfect synchronization.

Use the [independent illustration review](#describe-the-finished-illustrations) for video too. Run `npx aak describe-images` and pass only its `review` object to a fresh reviewer who can inspect video. The command copies the complete clip under a random name and removes identifying metadata. Keep the module, prompts, original filenames and expected details out of the brief.

> Describe the scene and where things are. Watch the entire clip at normal speed. For each ID under `loopStarts`, check the jump from the last frame to that time in seconds. For other videos, describe the final held pose. What moves, appears or disappears? Does anything seem to have changed by the end? Give approximate times for brief or uncertain details. If you could only sample frames, say what you checked and mark the gaps unchecked.

Compare those observations with the module and the [expected and absent details](#check-the-story-against-each-view) for this view. Inspect brief gestures up close. A single frame can establish the color of a plume. It can’t tell you whether the plume twitches or the skeleton moves. Mark any unverified motion **unchecked**. Repeat the review after an edit.

Keep timing notes in the review. Draft the same private `description` the GM gets for a still, with the selection condition, visible landmarks and meaningful recurring motion. Players can look up at any point in the loop. For example, “Floor before the first climb. The sleeping dragon paws at the gold with its eye shut. The red plume on the half-buried skeleton’s helmet stirs. A path zigzags up the left wall to a bright ledge.” Use the motion description only when players see the video.

## Plan pictures that change

Write a row for each visible change before commissioning art. Name the event, the lasting fact to remember and what the player can now see. Use the same terms in the module, picture descriptions, labels and test cases.

| Change | Location illustration | Object and story check |
| --- | --- | --- |
| Open a chest | If part of the location illustration, edit the lid in place. Otherwise reuse the room. | Switch `chest-closed.webp` to `chest-open.webp`. Reveal the contents only now. If a gem can be taken, plan an empty version too. |
| Light the lamp | In a cave, replace the dark frame with the lit view. In daylight, keep the room. | Use a burning lamp icon. When the last oil runs out, remove unseen objects and markers from the dark view. |
| Wake a dragon | Keep the path, ledge and hoard fixed. Change the eyelid, head and posture. | Update the close-up, name and description together. Visiting again should show the same alert dragon. |
| Carry a chest away | A movable chest needs a separate object illustration or a room without it. | Keep its current open or closed state in the carrying list, after dropping it and on a return visit. |

Give the Game Master an explicit rule in the module. For example, “Once the latch clicks, remember that the chest is open. Show the open chest until the player closes it. Once the gem is taken, show the empty chest whenever it is open.” A filename alone never enforces a puzzle rule.

In *The Dragon’s Small Lair*, returning to the floor after the first climb pairs `stirring.webp` with `alert.webp`. The earlier pair is `lair.webp` and `sleeping.webp`. In *The Hollow That Answers*, one dark picture can serve many underground locations because it reveals no landmarks. Create combinations only when the player can see a difference.

The **location illustration** shows where the player stands. A **reverse view** shows what’s behind them.

## Choose an object or a handout

**What can the player interact with now?** Use an **object** (`kind: "object"`) for a nearby character, a fixture or something the player can carry. Show it in **Here** while it’s within reach and in **Carrying** if the player takes it. A helmet can sit on the floor, travel with the player and be left behind.

**What did the player discover on this move?** Use a **handout** (`kind: "handout"`) for a picture worth revisiting, such as a map, a page or a glimpse through a keyhole. It stays with the reply that revealed it. Players can reopen it without taking a turn, even after leaving the room. Save handouts for after the opening. Undoing the discovery removes it unless an earlier copy remains.

**What should a closer look show?** When the player examines an object, the GM can show a larger copy of its illustration with the reply. This works with **Examine** and with a request in the player’s own words. Players can reopen the illustration later. They can act on the object only where it’s available now.

Suppose looking inside the helmet reveals a scratched message. Keep the helmet as an object. Give the inscription its own handout. In its `description`, explain when the writing becomes visible. Include the words in the reply and keep them out of the helmet’s public caption so opening the picture or pressing Play won’t give away the clue.

The reply shows the handout in place of the ordinary object picture. There’s room for one handout per move. If two discoveries can coincide, tell the GM which one needs the illustration most. A player who leaves the helmet behind can still reread the message.

## Decide what belongs in the location illustration

Give players the pleasure of seeing their actions change the world. A richer set of pictures can make an adventure more entertaining, especially when players return to a familiar place and notice a difference. In *Telling the Bees*, the orchard gate stands open on the way home and the branch that held the swarm is bare.

Plan variations for **objects** as well as **places**. Imagine the pictures side by side. What tells you at a glance that the smoker is lit or the basket is full? Follow the object from the scene to the player’s hands and back. Check the illustration, close-up, label and carrying list after the change, after dropping the object and after Undo.

Imagine the player leaves with everything they can carry. What should still be in the picture? In *Telling the Bees*, the two hives stay under the eaves. The basket can travel. Include the hives in the yard and give the basket a separate object illustration. A permanent fixture can also have a close-up in the object list.

| When the player… | What should change |
| --- | --- |
| Lights the smoker | Replace the cold smoker with its smoking version wherever the player left it. |
| Catches the swarm | Show the same orchard with a bare branch and one full basket. |
| Drops the full basket | Show the basket at the current location. Keep the bees inside it. |
| Looks around the kitchen | Show the open almanac from a distance. Keep the writing private. |
| Reads the almanac | Attach the page to this move. Include the exact writing in its text description. |
| Examines the straw hive | Show the view across the yard from hive height as a handout. Add the newly discovered route to the exits. |

When a change dominates the scene, make two views from the same angle. Give your artist the first location illustration as a reference and specify what changes in the second. For a dragon’s lair, keep the rocks and ledge in place and show the dragon alive in one version and slain in the other. Check that both pictures agree with the directions in your story.

## Check the view from the player’s position

Before asking an AI to illustrate a location, read the nearby locations, object descriptions and puzzle notes together. Trace the player’s path. Where do they stand? What can they see from there? What can they see only after they bend down, open something or move closer?

Try the same route twice, once empty-handed and once carrying an object. From a high ledge, a distant pile of gold can still be visible in the location illustration. A sword left in the gold should be out of reach. A sword carried up the path should be in the player’s hand. Check the return trip too. Describe the distances and the objects in the module, then put the [checks for the pictures and controls](../PLAYTEST.md) in the adventure’s tests.

In *Telling the Bees*, the player stoops at the straw hive and looks back across the yard. From that height they can see a way through the hedge. A continuous brick wall would make the discovery hard to believe. Give the artist a direction like this.

> Paint two hives under the cottage eaves, facing across open grass toward a hawthorn hedge. On the far side of the yard, the brick wall gives way to hawthorn that grows down to the ground. Tall grass hides the base of the hedge from this standing view.

Check the finished picture twice. First, look at it as a new player. Can you spot the solution too soon? Then try the discovery in the game. Can you explain how the player sees it from there? A close-up of the hive can show its shape and texture. The view back across the yard belongs to the discovery.

In a dark scene, decide which light sources still work. In *The Hollow That Answers*, putting out the lamp on a ledge calls for a dark view. The same action in a sunlit hut only changes the lamp picture. Test the last unit of fuel as well as deliberate actions. If two things can change independently, list the combinations before creating the illustrations. The vault has three states for the stone and two for the bars, so it needs six views.

## Prepare the files

Extend the [pier scene](MODULE.md#what-the-player-sees) to show the ferry when it returns. If you followed the earlier example, update the existing location entry in `images/images.json` and keep its filename. Add only the boat and timetable entries to the `images` array. If you’re starting here, use all three entries below. Give the captain a timetable to show on request and put its exact wording in `module.md`.

```json
{
  "theme": "storybook",
  "images": [
    {
      "file": "pier-return.webp",
      "kind": "location",
      "objectTargets": [{"image": "boat.webp", "x": 20, "y": 38, "width": 42, "height": 30}],
      "exitMarkers": [{"marker": "gangplank", "x": 67, "y": 56}],
      "description": "Only when the ferry has returned to the pier and the gangplank is down.",
      "caption": "The ferry rocks against the pilings."
    },
    {
      "file": "boat.webp",
      "kind": "object",
      "description": "The ferry alongside the pier.",
      "caption": "A narrow gangplank leads onto the deck."
    },
    {
      "file": "timetable.webp",
      "kind": "handout",
      "description": "Show only when the captain shows the timetable.",
      "caption": "Last ferry at sunset."
    }
  ]
}
```

- Choose `storybook` for light paper or `journal` for a dark background. You make this choice for the adventure.
- `description` tells the Game Master what the picture shows and when to use it. `caption` is public as soon as the picture appears. Describe what a player could learn by looking, including any words that matter. Keep the explanation of the puzzle private.
- Give a handout its legible words and a reverse view its own description in `caption`. An [object recording](NARRATION.md) also needs a caption. For other objects and locations, add one only if the picture gives information the story leaves out. Use one line of 1–1,000 characters. Omit the field if it adds nothing. The viewer still opens and the private description stays hidden. An object without public words has no Play button. The live GM can supply words by quoting its public reply.
- In an older draft rename `alt` to `caption` and remove redundant captions where permitted. The old field is rejected.
- Put the facts and rules in the module. For example, say who has the timetable and what it says. The Game Master gets the filenames, kinds, descriptions and available marker names. It cannot see the pixels, coordinates or `caption`.

Before signaling the captain, check that the gangplank is absent. When the ferry returns, look for the boat in the picture and object list, the `gangplank` door over the boat and the exit in the panel. The timetable should stay hidden until the captain shows it. Check your handouts at phone size.

## Let the player use the pictures

Opening a close-up and zooming are free. **Examine** sends a move to the Game Master, just like typing “examine the almanac.” A player can study the drawing of the book as often as they like. Reading or examining the book reveals the page in the story.

While dragging a picture, aim for **Pick up** above Carrying or **Drop here** above Here. Empty space in the destination works too. Dropping directly on another object asks to **Use** the two together. The Game Master decides whether the action succeeds. If an object is also an exit, test both actions. Trying to pick up a bolted gate should leave the player where they are with the gate still bolted.

## Make an object in the location illustration interactive

If an object has a clear place in the location illustration, draw an invisible rectangle around it with `objectTargets`. In the returning ferry example, the boat starts 20% from the left and 38% from the top. Its rectangle covers 42% of the picture’s width and 30% of its height. Use the filename of the boat’s object illustration. Keep each rectangle inside the picture and separate from other object rectangles.

The same rectangle supports two actions. Selecting the boat opens the same free close-up as choosing its picture or name in **This location**. From there the player can choose **Examine**. Dragging another object onto the boat in the scene sends the same request as dropping it on the boat in the list. The door symbol still means travel. Clicking the background enlarges the illustration for free.

Mark each location or reverse view separately. The target works only while one object in **This location** has that picture and its name identifies it clearly. For example, mark the swarm on the branch in one orchard illustration. Leave the bare branch unmarked in the other. Test the same spot before and after catching the bees.

## Let players try two objects together

Dragging an object onto another sends “Use X on Y” with the names shown on the screen. Opening the first picture and choosing **Use on…** does the same thing. The target appears over any other object, so players can experiment without the interface giving away a solution.

Keep object names short and distinct. “Lit smoker” and “Old straw hive” work well in a sentence. If a simple use has a particular meaning, explain it in the puzzle note. For example, using the key on a hive means one knock unless the player asks for more. Try the gesture and type the same request. Both should give the same result. Then try the key on the gate and check that the Game Master respects the bolt.

## Check the puzzle list

After the first solution, **Puzzles solved so far** appears below the task. The Game Master supplies a short entry such as “Lit the smoker” when the player overcomes an obstacle. When space is tight the list shows the latest three. Select **View all** to see the complete history without spending a move.

There’s no checklist to write. Where a puzzle takes several steps, say what finishes it. Test that the first two knocks earn no entry and the third does. Undo the third knock and check that the entry disappears.

## Mark a way through

Look for each visible exit in the location illustration. If you can point to it, add a small door symbol there with `exitMarkers`. In the returning ferry example, the door sits 67% across from the left and 56% down from the top. Both coordinates range from 0 to 100. Leave enough space for a fingertip between doors. If a gate is also an object, place the door symbol just above it so players can tap either one on a phone. If the path is out of view, the player can still use the exit list.

Give each route a short, meaningful name such as `orchard-gate` or `badger-gap`. Use lowercase letters and digits, with single hyphens between words, up to 64 characters. Two routes can both lead east. Name the feature that tells them apart.

The Game Master chooses a marker as it describes an exit. “Back through the iron gate” and “West through the open gate” can both use `orchard-gate`. The wording is free to change. Only known, distinct exits get door symbols. Selecting one tries the same move as selecting the exit in the list. A locked gate still blocks travel.

You can mark an exit on a handout too. For example, here is the picture that appears when the player discovers a passage.

```json
{
  "file": "low-view.webp",
  "kind": "handout",
  "description": "Show only when examining the straw hive reveals the badger gap.",
  "caption": "At ground level a narrow track leads under the hedge to the orchard.",
  "exitMarkers": [
    {"from": "yard.webp", "marker": "badger-gap", "x": 50, "y": 51}
  ]
}
```

Here `from` names the location illustration where the journey begins. If the yard also has an illustration of the open gate, add a second entry with that filename. After the player leaves, the picture stays in the story and the door disappears. Check that looking around before the discovery gives away neither the passage nor its marker.

## Give the player a second view

In *Telling the Bees*, **Turn around** reveals the way home. Looking back costs no move. The gate and the swarm can change independently, but the player can only see one of them at a time.

| Facing the pear tree | Gate shut behind you | Gate open behind you |
| --- | --- | --- |
| Swarm on branch · `orchard-swarm.webp` | `orchard-return.webp` | `orchard-return-open.webp` |
| Bare branch · `orchard.webp` | `orchard-return.webp` | `orchard-return-open.webp` |

Here are the two reverse entries from the orchard’s `images` array. Both refer to the two forward locations and both need the corresponding gate object illustrations in the same catalog. Measure the clickable rectangle and the two exit points on **each** finished picture. Notice how the gate marker shifts when the gate opens.

```json
[
  {
    "file": "orchard-return.webp",
    "kind": "reverse",
    "from": ["orchard-swarm.webp", "orchard.webp"],
    "whenVisible": "gate.webp",
    "caption": "Looking back from the orchard, a low gap runs under the hawthorn on the left. A rusty bolt holds the gate shut on the right.",
    "objectTargets": [{"image": "gate.webp", "x": 58, "y": 23, "width": 32, "height": 50}],
    "exitMarkers": [
      {"marker": "badger-gap", "x": 19, "y": 65},
      {"marker": "orchard-gate", "x": 73, "y": 20}
    ]
  },
  {
    "file": "orchard-return-open.webp",
    "kind": "reverse",
    "from": ["orchard-swarm.webp", "orchard.webp"],
    "whenVisible": "gate-open.webp",
    "caption": "Looking back from the orchard, the badger gap is on the left and the open gate on the right. Across the grass, two hives stand under the eaves.",
    "objectTargets": [{"image": "gate-open.webp", "x": 58, "y": 23, "width": 32, "height": 50}],
    "exitMarkers": [
      {"marker": "badger-gap", "x": 19, "y": 65},
      {"marker": "orchard-gate", "x": 71, "y": 20}
    ]
  }
]
```

**If Turn around disappears**, check the current scene.

1. The forward filename must be in `from`. A reverse view has `caption` and no `description`. The player interface chooses it automatically.
2. Exactly one reverse entry must match. `whenVisible` checks the **image** of an object in `visibleObjects`. An item in inventory or a note saying “gate open” cannot select that view. Omit `whenVisible` for an unchanging reverse. An unconditional view alongside a matching conditional one makes the choice ambiguous.
3. Every exit marker on that view must match a known exit marker in the current scene. If the far side contains a secret route, leave that marker off until you have a view that can safely show it.

Try all four combinations. With the gate shut, look behind you and test the bolt. Open the gate, turn back to the tree, then look behind you again. Undo opening the gate and check the bolt, the exit label and the target. Repeat after the swarm has gone.

## Check the pictures

Follow the [visual playtest checklist](../PLAYTEST.md#inspect-the-pictures-on-every-turn) at the opening and after every move. Look at the images themselves. A file can load perfectly and still show the wrong side of a door.

Use 1–64 unique filenames such as `basket-full.webp`. Before the extension, use 1–59 lowercase letters, digits or hyphens, beginning with a letter or digit. Use one line for each description (up to 320 characters) and text alternative (up to 1,000). The private list sent to the model can take up to 12,000 bytes. Keep both source and built `images.json` within 64 KiB, each WebP or WebM within 4 MiB and all pictures together within 24 MiB.

Run `npx aak check` in the adventure folder. Then [playtest](../PLAY.md) with the player window at both phone and laptop sizes. For an optional example of how a published game handles a changing view, explore the [pictures and scene descriptions in *Telling the Bees*](https://github.com/twiddlingbits/take-a-lantern-catalog/tree/main/telling-the-bees-thinking/images).

AI Adventure Kit finds the `images` folder automatically. After changing the pictures, restart the browser preview with `npx aak serve` and begin a fresh game. The checker verifies the list, file headers and references between pictures. Start twice to see whether the Game Master picks the right view and keeps hidden routes, items and handouts out of sight. Open each picture to see what it actually shows.

Try a question about reading the book, a failed move followed by “then read it,” and finally a successful reading. Only the last move should reveal the page. The Game Master decides when evidence is due, so test this even when the files pass every check. Then undo the discovery and try another approach.
