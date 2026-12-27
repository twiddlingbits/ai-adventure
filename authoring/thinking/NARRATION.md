---
title: Mix recorded and live narration
order: 17
description: Give the Game Master approved MP3s to weave into a reply or play for a discovered object or handout.
---

# Mix recorded and live narration

**Pre-recorded narration** comes with the adventure. **Live narration** is generated as you play. Both are optional, and you can mix them. For instance, record the ferryman’s call once and let the GM improvise what happens before and after it.

You don’t need a speech key to play recordings. For live speech, [set up a provider](VOICES.md#try-it-without-choosing-a-cast) on the host.

## Give the scene time to play

For a new location video, the player requests narration about one second before the video ends or reaches `loopStart`. The first words may overlap the last second of the action. Leave room for them when planning sound effects. Stills and videos that loop from the beginning have no delay. You can always select Play to hear an available reading right away.

For example, let a bridge fall with a crash, then loop the drifting dust. Check that the crash plays on arrival and the narrator begins as the dust settles. Replay the scene and check that only the picture and the current sound effect restart.

## List the recordings

Put `narration/narration.json` and the approved MP3s together in the adventure folder. Follow the [media conventions](MODULE.md#images-voices-narration-and-sound-effects). This example uses the Ferryman from the cast guide.

```json
{
  "narration": [
    {
      "file": "last-crossing.mp3",
      "kind": "dialogue",
      "description": "The ferryman calls to anyone still on the landing before his final trip.",
      "text": "Last crossing of the night.",
      "voice": "Ferryman",
      "cue": "warmly"
    }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `file` | Unique lowercase MP3 filename, such as `last-crossing.mp3`. |
| `kind` | Use `narration` for a passage or `dialogue` for a spoken line. Use `object` or `handout` to read an image’s public caption. |
| `description` | For reply passages only. Private guidance for choosing the recording, on one line up to 320 characters. |
| `text` | For reply passages only. Exact spoken words, including punctuation, on one line up to 2,000 characters. Omit surrounding spaces and acting tags. |
| `voice` | Optional cast or preset name. Defaults to the narrator. |
| `cue` | Optional acting direction for preparation, such as `softly`, `warmly`, `whispers` or `serious`. It cannot change a finished recording. |
| `image` | Required only for an object or handout. Give the exact image filename. Its public `caption` supplies the script. Use one recording per image. |

For a picture with `caption` set to “I kept your seat.”, the whole recording entry can be `{"file":"note.mp3","kind":"handout","image":"note.webp","voice":"Ferryman"}`. The player can listen once the picture is available. The image already determines the words and when the recording applies. The loader rejects `text` and `description` on image recordings. The arrival reply covers the location.

## How the GM chooses

The GM sees the available passages and dialogue in its usual briefing. It can use the exact words in the reply and select the matching `file` in `performance.reply`. Here is part of a GM response. Keep this JSON out of `module.md`.

```json
{
  "reply": "He cups his hands. Last crossing of the night. The bell rings.",
  "performance": {
    "reply": [
      { "cue": "softly" },
      { "file": "last-crossing.mp3" },
      { "from": "The bell", "cue": "serious" }
    ]
  }
}
```

The player can press Play once for the whole reply. Live speech covers the opening and ending. The recording supplies the middle. The GM can omit both live directions and the narrator will read the surrounding words. A character can also have live dialogue. Keep the same cast name to help the transition sound natural.

Give files in spoken order. Each selects the next matching passage. A missing choice or paraphrase leaves the words for live narration. Without live speech, only replies completely covered by recordings have Play. Spaces and punctuation such as quotation marks between recordings need no live speech. Text is always available. Use up to eight parts including live gaps. Keep clues in the text and let the GM decide when to use a recording.

## Prepare and check the MP3s

Supply your own finished files or follow [the speech setup](VOICES.md#try-it-without-choosing-a-cast) and prepare them from the list. Choose the cast before recording. Use the estimate to keep generation within your budget.

```sh
ai-adventure prepare-voice --file last-crossing.mp3
ai-adventure prepare-voice --file last-crossing.mp3 --generate
ai-adventure prepare-voice --file last-crossing.mp3 --export
ai-adventure check
ai-adventure build
```

Omit `--file` for the whole list. Generation sends the selected words and cues to ElevenLabs, even for passages a player has yet to discover. Export copies prepared audio from the private cache to the named files. Existing MP3s count as finished. If you change the script, image caption, cue or voice, move the old MP3 outside the adventure and prepare a replacement. Listen to every file before sharing. Validation cannot tell what someone actually said in a recording.

Use 1–128 entries within 64 KiB. The reply choices sent to the GM must fit in 12,000 bytes, including filenames, descriptions, transcripts and voice names. Object and handout recordings stay outside that allowance. Supply regular MP3s up to 4 MiB each and 64 MiB together. For smooth transitions use the same format as live speech, 44.1 kHz at 128 kbps. Only listed clips ship. Test the build with and without `--voice`. Compare [the private history](../PLAYTEST.md#check-narrator-and-character-voices) to what you heard. Check [who pays for speech](../PUBLISH.md#who-pays-for-speech) before sharing.

For an older draft, remove `readings` from `voices/voices.json`. Give each approved clip a new filename and entry here. Build into a fresh directory and start a new game. The previous layout is rejected.
