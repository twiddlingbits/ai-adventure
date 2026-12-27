# AI Adventure

AI Adventure is an open-source toolkit with two game engines for writing and running text adventures and illustrated RPGs. Work with a desktop AI assistant to design the world, write puzzles and test your story. Players describe what they want to try in their own words, and an AI Game Master narrates what happens next.

Play your game locally, publish it on your own website or [submit it for publication](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure) on [Take a Lantern](https://www.takealantern.com/). You can also [package it as a desktop app with Electron](#use-the-package-in-an-app) or build a mobile app that connects to your hosted game server.

## Play a sample with one prompt

Open a folder in a desktop AI assistant that can edit files and run terminal commands. With [Node.js 24 or newer](https://nodejs.org/) installed, paste this prompt.

```text
Use this guide to run The Waiting Boat locally and be my Game Master.
https://raw.githubusercontent.com/twiddlingbits/ai-adventure/main/toolkit/README.md
```

**The Waiting Boat** is one of the sample adventures included in the npm package for playtesting. The last boat is leaving, and the bell rope hangs just out of reach. How will you signal the ferryman?

You now have your own copy. Ask your assistant to change how high the rope hangs in `module.md`, then restart the preview and try it again. Does the introduction give you the new clue?

[Play more adventures](https://www.takealantern.com/) · [Authoring guides](https://github.com/twiddlingbits/ai-adventure/tree/main/authoring) · [GitHub releases](https://github.com/twiddlingbits/ai-adventure/releases) · [npm versions](https://www.npmjs.com/package/ai-adventure?activeTab=versions)

## Setup instructions for the desktop AI assistant

Use a terminal in the author’s workspace. Check that Node.js 24 or newer is available. Choose a new folder name if `river-crossing` already exists. Run these commands in order, stopping if one fails.

```sh
npm install --global ai-adventure
ai-adventure create river-crossing --thinking
cd river-crossing
ai-adventure check
ai-adventure test
ai-adventure play --assistant
```

1. Leave the preview running. In a second terminal, enter the adventure folder and read its generated `AGENTS.md`. Open the local URL printed by the preview in the player’s browser or give them the link.
2. Start the Game Master loop immediately with `ai-adventure gm next --wait`. Answer each request with `ai-adventure gm reply`. In Thinking, answer the opening request before waiting for a player command.
3. Keep answering requests until the player stops. Keep solutions and private game notes out of chat. Stop the preview with Ctrl+C when the session ends. Local saves are temporary.

**Running the commands yourself?** The global install makes `ai-adventure` available directly if npm’s executable directory is on your PATH. After starting the preview, ask your assistant to follow the three steps above.

For private Thinking feedback, add `--playtest` to either play command. Each new game gets a file in `.ai-adventure/playtests/`. The [playtest guide](https://github.com/twiddlingbits/ai-adventure/blob/main/authoring/PLAYTEST.md) explains how to compare revisions and report the GM’s feedback to the author.

For illustrated adventures, [record each art prompt](https://github.com/twiddlingbits/ai-adventure/blob/main/authoring/thinking/ILLUSTRATIONS.md#keep-a-prompt-history) in `ART-PROMPTS.md` beside the module. Run `ai-adventure describe-images` to prepare the finished stills and silent videos for an independent review. The guide explains how to apply the descriptions afterward.

### Make a video illustration

Ask your AI assistant to plan the shot and run `ai-adventure video --help`. The [video workflow](https://github.com/twiddlingbits/ai-adventure/blob/main/authoring/thinking/ILLUSTRATIONS.md#make-a-video-with-the-toolkit) covers optional Google Veo generation, recovering a job, joining shots and exporting silent WebM with a separate event sound. You can edit existing clips with FFmpeg offline. Only `generate` and `extend` with `--accept-cost` submit a paid job. Players need neither Google credentials nor FFmpeg.

## Choose a Game Master for local testing

- **Your desktop AI assistant** uses its existing session and service limits. No separate API key is needed. Keep the assistant active while you play. It follows the generated `AGENTS.md` to read and answer each request.
- **Your own OpenAI API key** lets the preview run without an active assistant. Put `OPENAI_API_KEY=your-key-here` in a private `.env` file beside the story. Enter the key locally and keep it out of chat and Git. Run `ai-adventure play --openai`. OpenAI bills you for requests, which include moves and story context. Each preview process allows up to 100 requests. A move can use several.

Each Thinking opening or move normally uses one Game Master request. Up to three optional tool calls and one correction can raise that to five. With OpenAI these count toward the limit. Resuming a saved game reuses the opening.

### Hear a Thinking adventure

Pre-recorded narration comes with the adventure and needs no speech key. For live narration, put `ELEVENLABS_API_KEY` in the server environment or the adventure's private `.env`. Text to Speech is sufficient for reading with existing voice IDs. Grant any additional permissions you use for authoring and choose a provider credit ceiling. Keep the key and `.ai-adventure/` private.

Run `ai-adventure play --assistant --voice` or `ai-adventure play --openai --voice`. Press Play on a reply, handout or item close-up. The arrival reply covers the location. Under **Audio**, set **Narration/SFX** and **Background** independently. Both start on. Use your device volume for speech and the three squares for the background level. Your browser remembers that level and both checkboxes across games on the same site. Item and handout readings always wait for Play. A browser can require a tap to begin playback. Add `--playtest` for private images, voices, narration and sound effects diagnostics in the same history.

Open `ILLUSTRATIONS.md`, `VOICES.md`, `NARRATION.md` and `EFFECTS.md` beside the guide printed by `ai-adventure guide --thinking`. The private lists are `images` in `images/images.json`, `voices` in `voices/voices.json`, `narration` in `narration/narration.json` and `effects` in `effects/effects.json`. Supply a one-line `description` of up to 320 characters per GM choice. Reference a WebP, silent VP9 WebM or MP3 by `file` and a reusable voice by `name`. A WebM plays once unless you add `loopStart`. Use `0` for the whole clip or a positive time in seconds for a repeating ending. Put a keyframe at the join and test on desktop and phone. See `ILLUSTRATIONS.md` for migration and export instructions. The GM chooses as part of the normal turn. It can select a recorded line in `performance.reply` and use live speech for the surrounding prose.

Use one private `ELEVENLABS_API_KEY` per environment. Your laptop key covers authoring and local play. A hosted site uses its own key. Run `ai-adventure prepare-voice` to estimate the whole list. Add `--file last-crossing.mp3` for one clip. Add `--generate` to spend credits on the requested recordings. Use `--export` to copy prepared clips into `narration/`. Auditions, bindings and synced library entries stay under `.ai-adventure/voices/`.

Use `ai-adventure prepare-effect --file clink.mp3 --kind event --duration 1 --text "One small coin landing on stone"` to preview an effects job. Add `--generate` only to pay for generation. Approve clips in `effects/effects.json`. For instrumental music, preview `ai-adventure prepare-effect --music --file crossing.mp3 --kind ambience --duration 90 --text "Quiet strings with a gentle sway"`. Music and environmental sounds share one background loop. Selecting the same file again in another location keeps it playing. Prepared effects work without a speech key.

ElevenLabs receives the words to perform and delivery cues. This can include a name or other details repeated in the story. Cached recordings live in `.ai-adventure/speech/`. Back up recordings you want to keep and delete private recordings you no longer need. Set `AI_ADVENTURE_VOICE_HOME` to the same private working directory for preparation and play if using the multi-story development menu. Each server or preparation process allows up to 100 new speech requests and 10,000 input characters across its sessions. A restart resets those local limits. Provider limits and charges are separate. An interrupted request can still cost credits.

For hosting, import `createThinkingCast`, `createElevenLabsVoiceLibrary` and `createElevenLabsSpeech` from `ai-adventure/game-server`. Pass `speech: { ...speechProvider, casting }` to `createThinkingHandler` or `createLocalGame`. A cast takes private `bindings` keyed by story ID then cast name, an optional `library` of approved voices, and optional `lookup` and `design` callbacks. Use durable, atomic reservations keyed by run and slot across retries and workers. A design callback must return an existing choice on replay. Enforce a host budget for speech and designs independently of model calls. Keep host credentials out of client and author folders.

## Write your own interactive fiction

| If you want to… | Start here |
| --- | --- |
| Write a mystery or an open-ended role-playing game | **Thinking** lets the Game Master introduce the story and judge actions using your prose and a private notebook. In `river-crossing/module.md`, set the public title in the [header](#update-a-thinking-adventure). Try changing how the ferryman responds in the private prose below it. Run `ai-adventure guide --thinking` for the guide. |
| Design a puzzle with exact rules | **Classic** checks moves against your JSON rules. From the parent folder, run `ai-adventure create lost-kite --classic`, then edit `lost-kite/adventure.json`. Run `ai-adventure guide --classic` for the guide. |

You can play with `module.md` or `adventure.json` alone. The toolkit sets the ID once from the lowercase folder name. Keep it when you change the title or move the game. In Classic, keep the opening `premise` with the rules.

Run `ai-adventure check` and `ai-adventure test` after edits. Play through the adventure and record test scenarios in `tests/`. Keep `.env`, `.ai-adventure/` and private notes out of submissions.

## Publish your adventure

**Reach players on [Take a Lantern](https://www.takealantern.com/).** After testing locally, [submit your adventure source and tests for review](https://github.com/twiddlingbits/ai-adventure-catalog#submit-an-adventure). The catalog is public, so readers can see puzzle solutions. Once the site publishes an approved adventure, anyone can play it in a browser. The site provides the Game Master. Players need no API key.

For either engine, include [`listing.json`](https://github.com/twiddlingbits/ai-adventure/blob/main/authoring/PUBLISH.md#write-a-catalog-listing) beside the story file for a Take a Lantern submission. It contains exactly `description`, `difficulty` and `duration`. Use `\n` in the description for a line break. The ID and title stay in the story file. A standalone game without a listing has no public menu description. A `cover.webp` is optional.

**Host your own game on [Turn Zero](https://turnzero.ai/).** Use the browser player and game server below to build your own site. Turn Zero’s [monthly Free Allowance](https://turnzero.ai/pricing/) can cover eligible hosting costs. For OpenAI calls today, [configure your own API key on the server](https://turnzero.ai/cloud/guides/use-your-own-ai-keys/). OpenAI bills those calls separately. Support for paying for OpenAI calls from the Free Allowance is planned.

For self-hosting, run `ai-adventure build` in the story folder. The output goes to a sibling `dist/<engine>/<id>/` directory. Use `--out <folder>` to choose another output root outside the source. Keep builds on the server to protect private story directions.

## Moving from the scoped package

If you installed the previous CLI globally, uninstall it with `npm uninstall --global @twiddlingbits/ai-adventure` before installing `ai-adventure`. Both use the same command. In apps, replace the old dependency and import prefix with `ai-adventure`, keep any subpaths and regenerate the lockfile.

## Update a Thinking adventure

Start `module.md` with a YAML header like this one. Keep your own ID and title.

```markdown
---
id: closing-time
title: "Closing Time"
---
Start on the pier as the last ferry pulls away.
```

Use only those two fields, one per line in either order. Leave the ID unquoted. Write the single-line title as simple text or in double quotes. Leave out nested YAML. The prose below the header is private during play.

1. Move the existing `id` and `title` from `listing.json` into the header. Keep a [complete three-field listing](#publish-your-adventure) if you want menu details. Otherwise move the old listing outside the adventure folder.
2. Preserve the existing prose. If you still have a JSON scene block, replace it with prose. Explain where the player starts, what they carry, the known exits, their goal and which clues they can see. Only the body counts toward the 12,000-character limit. Headings are optional. The Game Master uses the prose to write the introduction and fill in the panel.
3. For illustrated play, remove `opening` from `images/images.json`. Keep `theme` and `images`. Describe when to show each picture. Rename `alt` to `caption`. Keep captions for handouts, reverse views and recorded objects. Omit them for other pictures if redundant. On object and handout recordings use `image` and remove `text` and `description`. Check the MP3 against the caption. Reply recordings still require both fields.
4. Move your cast to `voices/voices.json` and provide the `voices` array. Give effects a top-level `effects` array with a full MP3 `file`, `kind` (`event` or `ambience`) and `description` for each entry. Use a new save for revised media.
5. Run `ai-adventure check` and `ai-adventure test`. Build into a fresh folder with `ai-adventure build --out ../new-build`. Start a new game and check the introduction, panel and pictures for missing clues or spoilers.

## Update a Classic adventure

Keep `id`, `title` and `premise` in `adventure.json`. Remove any `menuDescription`, `difficulty` and `duration` from the rules. To keep the menu details, put the old menu text in `description` alongside both estimates in [`listing.json`](#publish-your-adventure). Run `ai-adventure check` and `ai-adventure test` before rebuilding.

## Releases

Find release notes and tagged source on [GitHub Releases](https://github.com/twiddlingbits/ai-adventure/releases). Install the toolkit from [npm](https://www.npmjs.com/package/ai-adventure). To reproduce a release, append `@X.Y.Z` to the package name, replacing `X.Y.Z` with the version you want.

## Use the toolkit in an existing project

Install the dependency with `npm install ai-adventure` in your project. The install leaves your project’s instructions alone. To help assistants find the matching guides, add this section to your project’s `AGENTS.md` or equivalent instructions. Adjust the path if your workspace hoists packages.

```md
### AI Adventure

For AI Adventure tasks, start at node_modules/ai-adventure/AGENTS.md.
If your version lacks that file, read README.md and authoring/README.md in the package.
Use the installed CLI with npm exec --offline -- ai-adventure.
For an existing story, read its own AGENTS.md before editing or playing.
Keep API keys, private game notes and solutions out of chat.
```

If your assistant cannot read dependencies automatically, point it to that file explicitly. For a global install, use `npm root -g` to find the directory containing `ai-adventure`. For a new adventure, `ai-adventure create` writes instructions inside the new folder. If you started your assistant in the parent directory, ask it to read that file when it changes folders.

## Use the package in an app

Run `npm install ai-adventure` in your app. Choose the entry point that fits your project.

| Import from | Use it for |
| --- | --- |
| `ai-adventure` | Check, replay or build a story folder. `startPreviewServer(folder, {send})` serves one adventure on loopback for a browser. |
| `…/classic` and `…/thinking` | Run the rules or manage a notebook session in your own client or tests. |
| `…/game-server` | Create private, single-player games with `createLocalGame` or hosted request handlers with `createClassicHandler` and `createThinkingHandler`. |
| `…/pglite` and `…/postgres` | Use local PGlite or hosted PostgreSQL. Install only the driver you use, `@electric-sql/pglite` or `pg`. |
| `…/player/classic` and `…/player/thinking` | Bundle the browser entry point and styles for your engine. Use the HTML from the same installation. |
| `…/player/classic.html` and `…/player/thinking.html` | Read the matching HTML body at build time. Both include their own menus, controls and dialogs. |

For example, a host can build the Thinking page with Node.js. Insert this body into a document with a viewport meta tag and load your bundled `import "ai-adventure/player/thinking"` entry as a module. Build with Vite in production mode. Serve the Thinking page at `/` as the shared picker and Classic at `/classic.html`.

To support links that players can copy, also serve the Thinking page at `/thinking.html` and add `data-story-links` to the `<html>` element of both the picker and that page. The player uses `/thinking.html?story=harbor` and `/classic.html?story=harbor`. The ID selects the adventure. The recipient plays their own journey. Thinking opens a matching save or offers **Begin the story** before calling the Game Master.

```js
import { readFileSync } from "node:fs";

const template = new URL(import.meta.resolve("ai-adventure/player/thinking.html"));
const body = readFileSync(template, "utf8")
  .replace("<!--header-->", '<header class="masthead"><a href="/">My stories</a></header>')
  .replace("<!--footer-->", '<footer><small class="hosting-credit">My studio</small></footer>');
```

Use trusted HTML for those two slots. A compact Thinking menu can display the optional `.hosting-credit` element. Leave the rest of the body intact. Serve the player and the matching game handler on the same origin.

For a packaged Electron app, use the local player directly in the main process. Register the secure scheme before Electron starts. After it is ready, connect the window's session to your built adventure.

```js
import { createLocalGame } from "ai-adventure/game-server";
import { pgliteStore } from "ai-adventure/pglite";

const store = await pgliteStore(profileDirectory);
const handle = createLocalGame(builtFolder, { send, store });
window.webContents.session.protocol.handle("adventure", handle);
await window.loadURL("adventure://game/");
```

The app supplies `send(body, signal)`, which takes a serialized model request and returns a compatible Fetch response. The app controls credentials and spending. Keep developer keys out of distributed games. Players can inspect any solutions shipped with the app. Use a hosted game server if you need to keep them private.

In Thinking, have `send` ready before a new game starts. The first request uses `phase: "start"` with an empty notebook and no prior scene or player command. The Game Master supplies the opening and a complete scene in one response. Starting costs no in-game time and creates no move or undo point. Undoing the first change restores the original opening.

If you use `ai-adventure/thinking` directly, replace `fresh(scene, images)` with `await start(respond, images)`. Your `respond` function now handles both `start` and `move`. Return the accepted notebook as `memory` (a string, or `null` for no change). The server adapter translates the GM’s `edits` into this value. An illustrated start also requires `handout: null` and `newlySolved: []`. The game server handles this for you when you use its request handlers.

The default in-memory store lasts for the life of the handler. Give each player a private writable directory for persistent PGlite saves. Close the store with `await store.close()` on exit. See the [complete Electron test](https://github.com/twiddlingbits/ai-adventure/tree/main/tests/electron) for registration, window security and reopening saves.

On a website, check the requesting origin, supply the reviewed catalog and enforce spending limits on the server. Apply `postgresMigrations` in order before opening a hosted store. Mount the handlers at `/api/classic` and `/api/thinking`. The website can render the Markdown under `authoring/` beside the installed package manifest.

Each handler supplies its own public cards. Pass Classic rules in `adventures` and any menu information in `listings`, keyed by adventure ID. Each value can include `description`, `difficulty`, `duration` and the public `cover` filename. Thinking reads its own folder entries. Keep the private game files on the server.

The shared menu loads both shelves by default. When hosting only Thinking, set `data-engine="thinking"` on the menu's `<html>` element. Use `data-engine="classic"` for a Classic-only menu.

For a private multi-story rehearsal, the root package exports `playtestHistory(directory, sourceDir)` and `openSpeech(directory)`. Use the source folder for the Git revision and keep reports in the private directory. Pass `history.record` as `onPlaytest` to `createThinkingHandler` and call `history.close()` when done. The callback opts into private GM feedback. Use a private directory outside your public files. Supply `speech` only when live narration is enabled and budgeted. Omit the callback for public play.

For a private Thinking rehearsal, use `startPreviewServer(folder, {send, playtest: true})`. The result includes `playtestDirectory`. Pass `onPlaytest(row)` too if you want each accepted event as it happens. A callback alone requests observations in memory without saving files. Keep the feedback out of the player interface. Close the server when finished.

Version 0.4 replaces `startPreview` with `startPreviewServer`. Use the public exports above in place of raw source paths.
