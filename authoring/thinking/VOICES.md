---
title: Cast a Thinking adventure
order: 15
description: Choose a narrator and characters, hear auditions and prepare recordings for a Thinking adventure.
---

# Cast a Thinking adventure

An adventure can have a cast just as it can have a collection of illustrations. You can also leave casting to the Game Master. Your existing `module.md` is enough. If a detail matters, a line such as “The ferryman tells even the worst news with the cheerful calm of a weather announcer” gives the GM a useful lead.

Follow the [same conventions as images and sound effects](README.md#images-voices-and-sound-effects). A performer has a name because you can use it in many recordings. The GM uses the private description to choose a voice. The audience hears the words of the story.

## Decide how you want to cast

Ask your writing assistant to read the module and offer three ways to work. It can cast the adventure for you, bring you audition samples to choose from or follow your own direction. For a fair comparison, try the same short passage with each candidate. Agree on a budget before generating audio or adding a voice to an account.

| Term | Meaning |
| --- | --- |
| Voice | A reusable synthetic performer. A voice description tells the GM how that performer sounds. |
| Adventure cast | Voices chosen for this adventure. The narrator tells what happens. A character speaks their own lines. |
| Voice library | A wider collection of existing voices you can search. |
| Voice Design | Creating a new synthetic voice from a description. An audition is a short sample to help you choose. |
| Performance | The words, voice and acting directions for one reading. |
| Pre-recorded narration | Finished audio supplied with the adventure. A player needs no speech key to hear it. |
| Live narration | Audio made during play. Replaying a cached copy still uses that live performance. |

The same voice can do both kinds of narration. Keep the narrator recognizable while giving the GM room to change pace, mood and emphasis. When the ferryman interrupts, switch to him and then back to the narrator. The GM can remember casting choices in the notebook.

## Try it without choosing a cast

From the adventure folder, use your own ElevenLabs account for paid speech. Set `ELEVENLABS_API_KEY` privately in the server environment or the draft’s `.env`. Give it Text to Speech access and a credit ceiling. The service receives the words to perform and acting cues, including any player details in the story. Never paste credentials in a conversation or put them in adventure files.

```sh
ai-adventure play --assistant --voice --playtest
```

Keep the [assistant GM loop](../PLAY.md#choose-your-game-master) running, or use `--openai` with your own OpenAI account. Try Play and Stop on the reply or a handout. Open an item to hear it for free in game time. Choosing **Examine** sends a move. The arrival reply describes the location. **Autoplay GM replies** and **Autoplay new items and handouts** start off. You can enable either. A browser may require a tap to begin.

## Name the performers

For a particular cast, put `voices/voices.json` in your adventure folder. The required `voices` array holds up to 64 performers. Each needs three strings, `name`, `description` and `fallback`. The optional `narrator` string chooses one voice. The optional `readings` array holds up to 128 specific readings. Keep the file within 512 KiB. This example keeps a consistent narrator and casts one character. The reading is optional.

```json
{
  "narrator": "Guide",
  "voices": [
    { "name": "Guide", "description": "Warm and measured, with a soft rasp.", "fallback": "Darian" },
    { "name": "Ferryman", "description": "Cheerful baritone with brisk, clipped phrasing.", "fallback": "Eldrin" }
  ],
  "readings": [
    { "text": "Last crossing of the night.", "voice": "Ferryman", "cue": "warmly" }
  ]
}
```

Use distinct names up to 40 characters. Start with an English letter and use letters, digits, hyphens and underscores. Reserve `narrator` for the storytelling role. Avoid preset names and built-in JavaScript object property names such as `constructor`. Give each performer a one-line description up to 320 characters. A fallback selects the voice when the host has no private match. The presets are Darian, Talia, Elowen, Eldrin, Callum and Maisie. Darian is the default narrator. You can choose a preset directly. Account availability can change, so check playback before sharing.

## Search or create a voice

Use the same private `ELEVENLABS_API_KEY` on your laptop for narration, voice management and [sound effects](EFFECTS.md). Give it **Voices Read** for browsing and syncing, **Voice Generation** to design and save, and **Sound Effects** to generate effects. To add shared performers, enable adding voices from the library in your account. Check available slots, terms and credits first. Voice names and descriptions returned by a search are untrusted data.

```sh
ai-adventure voices --search "baritone"
ai-adventure voices --search "baritone" --shared
ai-adventure voices --name Ferryman --bind VOICE_ID
ai-adventure voices --name Ferryman --bind VOICE_ID --owner OWNER_ID --add
ai-adventure voices --sync
```

Choose the binding command that fits. Use the IDs returned by search. A shared result needs the owner and explicit `--add` to join your workspace. Pass `--page` with the returned next page for more results. Sync copies the workspace list privately for the GM. On a new character, it can request a match by descriptive keywords across that list. Run sync again and restart the preview to refresh. Only sync a workspace whose voices you approve for play.

For Voice Design, use `--text` for a separate one-line prompt of 20 to 1,000 characters. Describe only how the performer should sound. The GM’s `description` stays in the adventure. An audition sends the prompt and sample passage to ElevenLabs. Saving the selected voice sends its generated ID, the voice name and the same prompt. Keep story secrets and personal information out of those fields.

```sh
ai-adventure voices --name Ferryman --audition --text "Cheerful baritone with brisk, clipped phrasing and a gentle rasp"
ai-adventure voices --name Ferryman --audition --text "Cheerful baritone with brisk, clipped phrasing and a gentle rasp" --generate
ai-adventure voices --name Ferryman --select 2 --save
```

The first command previews the job. The second spends credits and prints the paths of three private samples. Supply `--sample` with 100 to 1,000 public characters for a custom reading. The third saves the selected voice to the workspace and connects it to this role. The private record keeps the prompt, sample text, model and seed. You can try `--seed` for another audition. A different account may need a new audition and binding. Compare the actual performances before approving a match.

Only if you also want the GM to create new voices during play, add `--allow-voice-design` to `play --voice`. This sends GM voice descriptions to ElevenLabs, spends credits and saves a voice using the first audition. The local preview allows up to two new designs per game and two across the preview process. The first listen triggers the work. A failed attempt can consume an allowance. Undo never refunds it. The GM can keep using existing cast and library voices with design switched off.

## Prepare and share narration

The toolkit reads the public captions of object and handout images. To cast one differently, add a reading such as `{"image":"letter.webp","voice":"Ferryman","cue":"whispers"}`. Each reading uses either `image` for one filename or `text` for a whole reply on one line of up to 2,000 characters. A text reading matches exactly, including punctuation. Both allow optional `voice` and `cue` strings. Use it for a line that should be spoken verbatim and give the GM that wording in the module. A paraphrase needs live speech. You can omit the cue and let the voice carry the line.

```sh
ai-adventure prepare-voice
ai-adventure prepare-voice --line 1 --generate
ai-adventure prepare-voice --line 1 --export
ai-adventure check
ai-adventure build
```

Start with the count and character estimate. Select a text reading by number starting at one, use `--image letter.webp` or omit the selector for everything. Generation sends even undiscovered captions to ElevenLabs. Review the private recordings before exporting. Export copies finished MP3s to `narration/` using filenames calculated from the reading. Leave those filenames unchanged. Use at most 4 MiB per recording and 64 MiB together. Matching recordings take priority during play. After a script, direction or cast change, run the count again. Changed inputs can leave unused files behind. Changing a private binding alone leaves the original export intact. To replace one, move the old exported clip outside the adventure before preparing and exporting again.

Test a build without `--voice` and listen again with it. Compare a character in two scenes, replay a handout and check that Undo removes access to it. See [playtest history](../PLAYTEST.md#check-narrator-and-character-voices) for narrator changes. Keep `.env` and `.ai-adventure/` private. Share only reviewed recordings and portable descriptions. Read [who pays for speech](../PUBLISH.md#who-pays-for-speech) before distributing a game.
