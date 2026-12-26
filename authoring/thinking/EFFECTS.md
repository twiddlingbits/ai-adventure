---
title: Sound effects in Thinking
order: 16
description: Prepare sound effects and instrumental music for the Game Master to use during play.
---

## Pair a sound with a discovery

Give the handout and its event the same trigger in their descriptions. A page can rustle when the player actually reads the entry. Merely picking up the book can leave it shut. If a purse spills one coin on the climb, describe the spill as a single event. Reaching the ledge need not spill another. When the number of knocks matters, listen to the finished clip and count them.

# Sound effects in Thinking

What can the player hear at the landing in [The Waiting Boat](README.md#make-your-first-scene)? Water lapping against the pilings is **ambience**, a sound that repeats. A single strike of the bell is an **event**, a sound that plays once. The module decides whether the player can reach the bell. A clip in the collection never makes it ring by itself.

Use the same [media conventions](README.md#images-voices-narration-and-sound-effects) as for images, voices and narration. Let the Game Master choose what fits the moment. You can suggest a mood in `module.md` or leave it to the GM. Silence is fine.

## Prepare a clip

Use MP3s you may distribute or ask ElevenLabs to make original sounds or instrumental music. Give your private authoring `ELEVENLABS_API_KEY` the **Sound Effects** permission for sounds or **Music** for a score. Use the same key as for local [narration](VOICES.md). Players need no key for these finished files.

From the adventure folder, preview each request for free.

```sh
ai-adventure prepare-effect --file river.mp3 --kind ambience --text "Gentle river water lapping against timber pilings" --duration 8
ai-adventure prepare-effect --file bell.mp3 --kind event --text "A single brass bell rings out over open water" --duration 3
ai-adventure prepare-effect --music --file crossing.mp3 --kind ambience --duration 90 --text "A quiet sway of low strings and a wandering clarinet, with room for a speaking voice"
```

Give the generator one line of up to 450 characters in `--text`. Sounds take 0.5–30 seconds. Add `--music` for Eleven Music. Allow 3–600 seconds for a musical background or 3–30 seconds for a single musical event. Choose `ambience` for a repeating track or `event` for one occurrence. Add `--generate` to create the requested sound within the author’s budget. This sends the prompt to ElevenLabs, spends credits and saves a candidate such as `effects/river.mp3`. Choose a fresh filename for another take. The command won't overwrite a file.

## Approve the sounds

Listen to each MP3. Try a loop several times to catch a click or an abrupt musical change at the join. The music prompt requests a clean repeat. Listen to verify it. List only approved clips in `effects/effects.json`.

```json
{
  "effects": [
    { "file": "river.mp3", "kind": "ambience", "description": "Quiet water around the landing and boat." },
    { "file": "bell.mp3", "kind": "event", "description": "One clear strike of the landing bell." }
  ]
}
```

Each entry needs three strings. Use the exact MP3 filename in `file`, the playback behavior in `kind` and a private one-line `description` of up to 320 characters. The description helps the GM recognize the clip. It can differ from the prompt used to make it.

Keep the 1–32 listed MP3s beside `effects.json`. Use at most 64 KiB for the JSON, 10 MiB per background, 1 MiB per event and 32 MiB for all clips. Unlisted files stay out of the build.

## Carry a loop across scenes

Music and environmental sound share one background. For example, replace the river entry with `{"file":"crossing.mp3","kind":"ambience","description":"Quiet strings on the landing and aboard the boat."}`. The generator used to make it stays out of the file. You can simply tell the GM in `module.md` that the same music follows the player from the landing to the boat and ends on the far bank.

The GM selects the same `ambience` filename at both locations. The player keeps the loop running at its current position. Staying in one location needs no repeat choice. A new filename switches tracks. Entering a different location without a selection stops the loop. The GM can also set `ambience` to `null` for immediate silence. There is no scene group to maintain.

## Listen in play

Run `ai-adventure check` and start a fresh preview. In **Audio**, try your music and ambience at all three **Background** levels. Start with the middle square. **Narration/SFX** switches replies and one-time sounds on or off. Use the device volume for overall loudness. The browser remembers these choices, so check both boxes when testing a new mix. Effects work even in a game without narration. The GM can choose one event and one loop on the same turn. The background and event soften during speech and return smoothly when the reading ends or you press Stop. On devices without adjustable browser audio, the mix may stay at the device’s level. Undo restores the earlier ambience without repeating an event.

Try to reach the bell before you have a way to ring it. Now ring it and listen. Check that narration stays clear and that the words carry the clue with sound off. If your browser blocks playback, tap **Play sounds**. If a clip fails, try **Retry sounds**. A failure leaves the turn intact. Compare what you heard with the GM’s choices in [the playtest history](../PLAYTEST.md#check-sound-effects).
