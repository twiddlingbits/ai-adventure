---
title: Sound effects in Thinking
order: 16
description: Prepare short sounds and looping ambience for the Game Master to use during play.
---

# Sound effects in Thinking

What can the player hear at the landing in [The Waiting Boat](README.md#make-your-first-scene)? Water lapping against the pilings is **ambience**, a sound that repeats. A single strike of the bell is an **event**, a sound that plays once. The module decides whether the player can reach the bell. A clip in the collection never makes it ring by itself.

Use the same [media conventions](README.md#images-voices-narration-and-sound-effects) as for images, voices and narration. Let the Game Master choose what fits the moment. You can suggest a mood in `module.md` or leave it to the GM. Silence is fine.

## Prepare a clip

Use non-musical MP3s you may distribute or ask ElevenLabs to make them. To generate clips, give your private authoring `ELEVENLABS_API_KEY` the **Sound Effects** permission. Use the same key as for local [narration](VOICES.md). Players need no key for these finished files.

From the adventure folder, preview each request for free.

```sh
ai-adventure prepare-effect --file river.mp3 --kind ambience --text "Gentle river water lapping against timber pilings" --duration 8
ai-adventure prepare-effect --file bell.mp3 --kind event --text "A single brass bell rings out over open water" --duration 3
```

Give the generator one line of up to 450 characters in `--text` and a duration from 0.5 to 30 seconds. Use `ambience` for a seamless loop or `event` for one occurrence. Add `--generate` to a command only after confirming the cost with the author. This sends the prompt to ElevenLabs, spends credits and saves a candidate such as `effects/river.mp3`. Choose a fresh filename for another take. The command won't overwrite a file.

## Approve the sounds

Listen to each MP3. Try a loop several times to catch a click at the join. List only approved clips in `effects/effects.json`.

```json
{
  "effects": [
    { "file": "river.mp3", "kind": "ambience", "description": "Quiet water around the landing and boat." },
    { "file": "bell.mp3", "kind": "event", "description": "One clear strike of the landing bell." }
  ]
}
```

Each entry needs three strings. Use the exact MP3 filename in `file`, the playback behavior in `kind` and a private one-line `description` of up to 320 characters. The description helps the GM recognize the clip. It can differ from the prompt used to make it.

Keep the 1–32 listed MP3s beside `effects.json`. Use at most 64 KiB for the JSON, 1 MiB per clip and 16 MiB for all clips. Unlisted files stay out of the build.

## Listen in play

Run `ai-adventure check` and start a fresh preview. Turn on **Audio** to hear ambience, sound effects and any narrated replies. It starts off. Effects work even in a game without narration. The GM can choose one event and one loop on the same turn. The loop continues in the same place unless stopped or changed. Moving elsewhere clears it unless the GM chooses it again. Undo restores the earlier ambience without repeating an event.

Try to reach the bell before you have a way to ring it. Now ring it and listen. Check that narration stays clear and that the words carry the clue with sound off. If your browser blocks playback, tap **Play sounds**. If a clip fails, try **Retry sounds**. A failure leaves the turn intact. Compare what you heard with the GM’s choices in [the playtest history](../PLAYTEST.md#check-sound-effects).
