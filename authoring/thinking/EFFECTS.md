---
title: Sound effects in Thinking
order: 16
description: Prepare short sounds and looping ambience for the Game Master to use during play.
---

# Sound effects in Thinking

What would a player hear in the dragon’s lair? Wind moving through a fissure could be **ambience**, a sound that repeats until the scene changes. A coin striking stone could be an **event**, a sound that plays once. The Game Master chooses which sounds fit the moment. You can leave those decisions to the GM or give it a suggestion in `module.md`.

Players turn on **Sound effects** separately from [narration](VOICES.md). Effects start off. Keep every important clue in the words so the adventure works in silence.

## Prepare a clip

Use a non-musical MP3 you have permission to distribute or ask ElevenLabs to make one. For generation, give your private authoring `ELEVENLABS_API_KEY` the **Sound Effects** permission. Use the same key as for local narration. The player needs no key to hear the finished sounds.

From the adventure folder, preview each request for free.

```sh
ai-adventure prepare-effect --name wind --text "A soft draft whistling through a narrow fissure" --duration 8 --loop
ai-adventure prepare-effect --name clink --text "A single gold coin bounces on stone and settles" --duration 1
```

Use one line of up to 450 characters and a duration from 0.5 to 30 seconds. Add `--generate` to a command only after confirming the cost with the author. This sends the description to ElevenLabs, spends credits and saves a candidate such as `effects/wind.mp3`. Choose a fresh name for another take. The command won't overwrite an existing file.

## Approve the sounds

Listen to each MP3. Try a loop several times to catch a click at the join. Put only the approved names and descriptions in `effects/effects.json`.

```json
[
  {"name":"wind","description":"Soft wind through the fissure above the hoard.","loop":true},
  {"name":"clink","description":"One coin lands on stone."}
]
```

- Name the files `effects/wind.mp3` and `effects/clink.mp3`. Use a unique name of up to 48 lowercase letters, digits and hyphens starting with a letter. Avoid reserved device names.
- Give the GM a one-line description of up to 240 characters. Leave out `loop` for an event. A generation prompt stays out of the build unless you choose to use it as the description.
- List up to 32 MP3s, each up to 1 MiB and together up to 16 MiB. Use regular files in this folder. The build skips unlisted files.

Run `ai-adventure check`, then start a fresh preview. The GM can choose one event and one loop on the same turn. The loop continues in the same place unless stopped or changed. Moving elsewhere clears it unless the GM chooses it again. Undo restores the earlier ambience without repeating an event.

## Listen in play

Try the same move with sound off and on. Check that narration stays clear while effects play. If your browser blocks playback, tap **Play sounds**. If a clip fails, try **Retry sounds**. A playback failure leaves the turn intact. See [the playtest guide](../PLAYTEST.md#check-sound-effects) to compare what you heard with the GM’s choices.
