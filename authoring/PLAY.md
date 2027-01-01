---
title: Play, test and share
order: 12
description: Run a text adventure on your computer with AI Adventure Kit. Use your coding assistant or the OpenAI API as Game Master and test your changes.
---

# Play, test and share

[Install the toolkit and create your adventure](./#playtest-your-own-adventure) first. In a terminal, open the folder that contains `module.aak.md`. Use the same folder for every command on this page unless you’re developing the engine.

## Choose your Game Master

Both players use your coding assistant as Game Master by default (`--assistant`). It needs terminal access in the adventure folder and an active session. Its usual usage limits apply. No separate API key is needed. Ask it to stay with you while you play.

> Be my Game Master. Read AGENTS.md and run the Game Master loop in this folder. Keep answering requests until I stop.

**Prefer the OpenAI API?** Put `OPENAI_API_KEY=your-key-here` in a private `.env` beside `module.aak.md`, replacing the placeholder yourself. Add `--openai` to your command, for example `npx aak play --openai` or `npx aak serve --openai`. OpenAI receives your moves and game context and bills your account.

## Choose where to play

| Run in your adventure folder | What happens |
| --- | --- |
| `npx aak play` | Type moves in a scrolling terminal. This is also `npx aak play --plain`. |
| `npx aak play --ansi` | Keep the current scene above the story in a full-screen terminal. If the terminal can’t use this layout, the text scrolls instead. |
| `npx aak serve` | Open the address printed in the terminal to play in your browser. Leave the command running. |

In a new project, `npm start` runs the scrolling player and `npm run serve` starts the browser preview. Your coding assistant answers the opening and each move from a second terminal in the same folder.

If the screen stays on **The Game Master is getting ready…** or **Working…** in assistant mode, ask your assistant to check for a pending move with `npx aak gm next --wait` and reply. The command waits up to a minute for a request. If it prints `null`, the assistant can run it again.

**Terminal controls.** Type `:scene` to read the current scene or `:reverse` to see the view behind you when one is available. Use `:undo` to undo a move. Use `:save` and `:restore` for a checkpoint that lasts until you quit. Type `:restart` to start over or `:quit` to leave. During play, words without a colon go to the Game Master. After victory or defeat, `undo`, `restart` and `quit` also work without the colon.

**Pictures.** Install FFmpeg and choose one of these options. The terminal shows the last frame of a video that plays once, or the first frame of its loop. You can [choose a different still](ILLUSTRATIONS.md#direct-a-looping-video). To watch the video play, use `npx aak serve` and open the game in your browser.

| Command | What you see |
| --- | --- |
| `npx aak play --ansi --images` | Pictures sized to fit the terminal. The player uses Sixel, Kitty graphics or the iTerm2 image format when available. Otherwise it shows text. |
| `npx aak play --ansi --ansiart` | Pictures drawn with colored text characters. This also works in color terminals without inline images. |

**Audio.** Install FFmpeg and FFplay. Choose any combination of these options with `npx aak play`.

| Option | What you hear |
| --- | --- |
| `--recorded` | Recorded narration. Without live speech, the player reads a reply aloud only when recordings cover the whole reply. |
| `--voice` | Paid [live narration](VOICES.md) using ElevenLabs. With `--recorded`, it fills gaps between recordings. |
| `--sfx` | One-time sound effects. |
| `--ambience` | Background music and ambient sound. |

Use `--audio` as a shortcut for `--recorded --sfx --ambience`. For example, `npx aak play --ansi --images --audio` shows pictures and plays the game’s audio without paying for live narration. The player lowers background sound and effects while speech plays. Redirecting output to a file or pipe produces text only.

If a required program is missing, the terminal tells you which one to install. You can also remove the option and run the command again.

**Browser media.** Use the browser for video and clickable illustrations. Choose **Play** beside a reply or handout or inside an item close-up. The arrival reply describes the location. [Recorded narration](NARRATION.md) works without a speech key. For paid live narration, including replies that mix recorded and live lines, see [Cast a Thinking adventure](VOICES.md).

Press Ctrl+C to stop. When you stop the browser preview, its temporary saves disappear. Keep `.env` and `.ai-adventure/` private. Published games use the host’s credentials. You can submit an adventure without a key.

### How many requests does a game use?

The Game Master supplies the introduction and scene before your first move. Each opening or move normally takes one model request. Up to three optional tool calls and one correction can raise that to five. Resuming a saved game reuses the opening.

The engine sets no fixed move limit. To help control spending, `npx aak play --openai` and `npx aak serve --openai` each allow up to **100 OpenAI requests per run**. If the opening takes one request and your first move takes two, you have 97 requests left. The cost depends on the tokens used.

Starting a new story in the same run uses the same allowance. The player stops sending requests after the hundredth. Quitting and relaunching the command starts a fresh allowance and clears temporary saves. This request limit applies only to local `--openai` play. Your coding assistant or a website may have its own limits.

## Test a change

Read [Playtesting your adventure](PLAYTEST.md) to plan a session, collect private Game Master notes in Thinking and check what changed.

Run `npx aak check` to catch file problems. `npx aak test` performs the same checks and reminds you to rehearse. Neither command reads or runs the scenarios in `tests/`. After an edit, restart the player and begin a fresh game.

Rehearse each scenario yourself or with an independent player. In [*The Last Ferry*](RPG.md#a-complete-module), check that the introduction shows the empty hook inside the bell. Pull the rope, then strike the rim with something hard. Which attempt brings the captain back? Check the [pictures](ILLUSTRATIONS.md#check-the-pictures) and the notebook’s effects by returning to the scene.

## Share your adventure

[Publishing your adventure](PUBLISH.md) walks you through local play, submitting to Take a Lantern, hosting a site, packaging an Electron game and building a mobile app.

## In an engine checkout

If you are changing AI Adventure Kit itself, follow [Run the starter from a checkout](https://github.com/twiddlingbits/ai-adventure-kit/blob/main/docs/local-development.md#run-the-starter-from-a-checkout). The commands there match the current source.
