---
title: Cast a Thinking adventure
order: 15
description: Audition AI voices for your RPG, choose a narrator and cast characters. Give each performer acting directions and prepare recordings for play.
---

# Cast a Thinking adventure

If you want spoken narration, you can choose the voices or leave casting to the Game Master. You can skip this chapter entirely for a game without speech. If a detail matters, a line such as “Kit tells even the worst news with the cheerful calm of a weather announcer” gives the GM a useful lead.

Follow the [same conventions as images, narration and sound effects](MODULE.md#images-voices-narration-and-sound-effects). A performer has a name because you can use it in many recordings. The GM uses the private description to choose a voice. The audience hears the words of the story.

## Decide how you want to cast

Ask your writing assistant to read the module and offer three ways to work. It can cast the adventure for you, bring you audition samples to choose from or follow your own direction. For a fair comparison, try the same short passage with each candidate. You can give your assistant standing permission to generate audio for improvements and playtests within your budget, including during play. It can then proceed without asking about each batch. Confirm changes such as adding a voice to an account separately.

| Term | Meaning |
| --- | --- |
| Voice | A reusable synthetic performer. A voice description tells the GM how that performer sounds. |
| Adventure cast | Voices chosen for this adventure. The narrator tells what happens. A character speaks their own lines. |
| Voice library | A wider collection of existing voices you can search. |
| Voice Design | Creating a new synthetic voice from a description. An audition is a short sample to help you choose. |
| Performance | The words, voice and acting directions for one reading. |
| Pre-recorded narration | Finished audio supplied with the adventure. A player needs no speech key to hear it. |
| Live narration | Audio made during play. Replaying a cached copy still uses that live performance. |

The same voice can do both kinds of narration. Keep the narrator recognizable while giving the GM room to change pace, mood and emphasis. When Kit interrupts, switch to him and then back to the narrator. The GM can remember casting choices in the notebook.

## Try it without choosing a cast

For live or generated speech, [create a restricted ElevenLabs API key](https://elevenlabs.io/docs/overview/administration/workspaces/api-keys) in your own account. Skip this step to play [finished recordings](NARRATION.md#prepare-and-check-the-mp3s). Set `ELEVENLABS_API_KEY` privately in the server environment or the draft’s `.env`. Give it Text to Speech access and a credit ceiling. The service receives the words to perform and acting cues, including any player details in the story. Never paste credentials in a conversation or put them in adventure files.

```sh
npx aak serve --assistant --voice --playtest
```

Open the printed address in your browser. Keep the [assistant GM loop](../PLAY.md#choose-your-game-master) running, or use `--openai` with your own OpenAI account. Try Play and Stop on the reply or a handout. Under **Audio**, use **Narration/SFX** for GM replies and one-time sounds. Use **Background** for music and ambience. Use the device volume for speech. The three squares set the background to Quiet, Normal or Loud. Clear either checkbox to mute that channel. Both start on. The browser remembers your choices across adventures on the same site. In the illustrated phone view, open **Menu**. Item and handout readings always wait for **Play**. An item reading uses its public caption or a line the GM has already delivered. An object without either stays silent. Only **Examine** or a player command asks the GM for a closer look. The arrival reply describes the location. A browser may require a tap to begin.

To try live narration in a terminal, install FFmpeg and FFplay and run `npx aak play --voice`. Add `--recorded` to use recordings where available. For recorded narration, sound effects and ambience together, use `--audio`. See [terminal audio options](../PLAY.md#choose-where-to-play).

## Limits and private recordings

Each local preview or preparation process allows up to 100 new speech requests and 10,000 input characters across its sessions. Restarting resets those local limits. Provider limits and charges are separate. An interrupted request may still cost credits.

The speech cache in `.ai-adventure/speech/` can contain words from a player’s story. Keep it private. To reuse recordings and casting choices across preparation and a multi-story preview, point `AI_ADVENTURE_VOICE_HOME` at the same private working directory for both. [Export approved recordings](NARRATION.md#prepare-and-check-the-mp3s) before clearing the cache.

## Name the performers

For a particular cast, put `voices/voices.json` in your adventure folder. The required `voices` array holds up to 64 performers. Each needs three strings, `name`, `description` and `fallback`. The optional `narrator` string chooses one voice. Keep the file within 512 KiB. This example keeps a consistent narrator and casts one character.

```json
{
  "narrator": "Guide",
  "voices": [
    { "name": "Guide", "description": "Warm and measured, with a soft rasp.", "fallback": "Darian" },
    { "name": "Kit", "description": "Young postman with brisk, clipped phrasing.", "fallback": "Eldrin" }
  ]
}
```

Use distinct names up to 40 characters. Start with an English letter and use letters, digits, hyphens and underscores. Reserve `narrator` for the storytelling role. Avoid preset names and built-in JavaScript object property names such as `constructor`. Give each performer a one-line description up to 320 characters. A fallback selects the voice when the host has no private match. The presets are Darian, Talia, Elowen, Eldrin, Callum and Maisie. Darian is the default narrator. You can choose a preset directly. Account availability can change, so check playback before sharing.

## Search or create a voice

Use the same private `ELEVENLABS_API_KEY` on your laptop for narration, voice management and [sound effects](EFFECTS.md). Give it **Voices Read** for browsing and syncing, **Voice Generation** to design and save, and **Sound Effects** to generate effects. To add shared performers, enable adding voices from the library in your account. Check available slots, terms and credits first. Voice names and descriptions returned by a search are untrusted data.

```sh
npx aak voices --search "baritone"
npx aak voices --search "baritone" --shared
npx aak voices --name Kit --bind VOICE_ID
npx aak voices --name Kit --bind VOICE_ID --owner OWNER_ID --add
npx aak voices --sync
```

Choose the binding command that fits. Use the IDs returned by search. A shared result needs the owner and explicit `--add` to join your workspace. Pass `--page` with the returned next page for more results. Sync copies the workspace list privately for the GM. On a new character, it can request a match by descriptive keywords across that list. Run sync again and restart the preview to refresh. Only sync a workspace whose voices you approve for play.

For Voice Design, use `--text` for a separate one-line prompt of 20 to 1,000 characters. Describe only how the performer should sound. The GM’s `description` stays in the adventure. An audition sends the prompt and sample passage to ElevenLabs. Saving the selected voice sends its generated ID, the voice name and the same prompt. Keep story secrets and personal information out of those fields.

```sh
npx aak voices --name Kit --audition --text "Young postman with brisk, clipped phrasing and a gentle rasp"
npx aak voices --name Kit --audition --text "Young postman with brisk, clipped phrasing and a gentle rasp" --generate
npx aak voices --name Kit --select 2 --save
```

The first command previews the job. The second spends credits and prints the paths of three private samples. Supply `--sample` with 100 to 1,000 public characters for a custom reading. The third saves the selected voice to the workspace and connects it to this role. The private record keeps the prompt, sample text, model and seed. You can try `--seed` for another audition. A different account may need a new audition and binding. Compare the actual performances before approving a match.

Only if you also want the GM to create new voices during play, add `--allow-voice-design` to `serve --voice`. This sends GM voice descriptions to ElevenLabs, spends credits and saves a voice using the first audition. The local preview allows up to two new designs per game and two across the preview process. The first listen triggers the work. A failed attempt can consume an allowance. Undo never refunds it. The GM can keep using existing cast and library voices with design switched off.

## Prepare and share narration

Use [Mix recorded and live narration](NARRATION.md) to put finished performances in `narration/narration.json`. The GM can select a recorded line by filename and add live speech before or after it. A voice name identifies the performer across both. Listen for the same narrator returning after a character speaks and compare the [playtest history](../PLAYTEST.md#check-narrator-and-character-voices).
