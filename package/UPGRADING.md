# Upgrade AI Adventure Kit

New adventures use a local installation. To add one to an older draft, run `npm install --save-exact ai-adventure-kit` in its folder. Use `npx aak` there.

Back up your source folder and try the upgrade on a copy. Follow the sections that apply to your project. Check the [release notes](https://github.com/twiddlingbits/ai-adventure-kit/releases) before replacing a deployed game.

## Check compatibility first

### Rename the module once

Rename `module.md` to `module.aak.md` in each adventure folder. The folder commands read only the new filename. Preserve the header, prose, ID and companion folders. Update references in your scripts, instructions, npm `files` list and any [catalog listing](../authoring/PUBLISH.md#write-a-catalog-listing). A rename alone leaves the game’s `updated` date unchanged. Rebuild from source into a fresh directory. See [Update a Thinking adventure](#update-a-thinking-adventure) for earlier formats and checks.

### Update host imports for 0.9

If you built your own player before 0.9, update these imports.

| Import | New path |
| --- | --- |
| `aboutEngine`, `createSession`, session types such as `GameSession` and `PlayerView` | `ai-adventure-kit/engine` |
| The functions and types previously exported from `ai-adventure-kit/thinking` | `ai-adventure-kit/engine` |
| `formatPart`, `formatReply` | `ai-adventure-kit/helpers` |

The low-level `Outcome` type is now `NotebookOutcome` (`playing`, `won`, `lost`). The player-facing `Outcome` type uses `victory` and `defeat`. Keep `readThinkingFolder` at the package root. The browser player now uses `ai-adventure-kit/player/web` and `ai-adventure-kit/player/web/body.html`. The earlier names still work. See [Build your own player](APPS.md#build-your-own-player) for a complete example.

### Update older projects

Upgrading the package leaves your adventure’s `AGENTS.md` in place. If you have the new guide layout, compare the paths in your instructions with `node_modules/ai-adventure-kit/package/AUTHOR.md` and keep your own edits. The puzzle, publishing and playtest guides now sit beside the file printed by `npx aak guide`.

`npx aak play` now runs in the terminal. For a browser preview, change `play` to `serve` in scripts and your draft’s `AGENTS.md`. For example, use `npx aak serve --port 3000`. Only `serve` takes `--port`. Both commands accept `--assistant` (the default) and `--openai`. In new projects, `npm start` plays in the terminal and `npm run serve` starts the browser preview.

Remove `--thinking` from scripts and older drafts’ `AGENTS.md` files. Use `npx -y ai-adventure-kit create <folder>` and `npx aak guide`. Both commands now reject the old flag.

This release runs Thinking adventures written in `module.aak.md`. If your app uses a different story format, keep it on its compatible toolkit version while you plan the move. There is no automatic conversion of stories or saves. For a site with several games, verify every game, link and saved journey on a private copy before changing the production dependency.

**Check a save before publishing.** The game looks up a saved journey by story ID and a fingerprint of the adventure. Changing the prose, cast, playable media or their manifests can make a save incompatible. Changing only the title, listing or cover preserves the fingerprint.

On a private copy, play one move with the old version. Note the room and inventory. Start the new version with the same store and player identity, then resume. Check the room, inventory and next move. If a restart is necessary, tell players before switching versions.

**Classic games.** The former Classic engine and its exports are no longer included. [Classic Adventure Kit](https://github.com/twiddlingbits/classic-adventure-kit) supports JSON rules and TypeScript games. Keep a working copy of your original game and saves while you port it. Installing either kit does not convert an older Classic story or its saves.

## Switch a Thinking project from ai-adventure

The npm package is now `ai-adventure-kit` and the only command is `aak`. For a global installation, run `npm uninstall --global ai-adventure` followed by `npm install --global ai-adventure-kit`. If you used the earlier scoped package, uninstall `@twiddlingbits/ai-adventure` instead.

In apps, replace the old dependency and import prefix with `ai-adventure-kit`, check the [exports](APPS.md) and regenerate the lockfile. Update scripts and existing drafts' `AGENTS.md` to use `npx aak`. Keep your story folders and private `.ai-adventure/` files in place. Run `npx aak check` and `npx aak test` in each draft.

## Update a Thinking adventure

Start `module.aak.md` with a YAML header like this one. Keep your own ID and title.

```markdown
---
id: the-last-ferry
title: "The Last Ferry"
---
```

Use only those two fields, one per line in either order. Leave the ID unquoted. Write the single-line title as simple text or in double quotes. Leave out nested YAML. The prose below the header is private during play.

1. If the ID and title were only in `listing.json`, copy them into the header. For a published edition, match the header in the [complete ten-field listing](../authoring/PUBLISH.md#write-a-catalog-listing). Use the latest known story, rules or in-game media change for `updated`. For a standalone game you can move the old listing outside the adventure folder.
2. Preserve the existing prose. If you still have a JSON scene block, replace it with prose. Explain where the player starts, what they carry, the known exits, their goal and which clues they can see. Only the body counts toward the 12,000-character limit. Headings are optional. The Game Master uses the prose to write the introduction and fill in the panel.
3. For illustrated play, remove `opening` from `images/images.json`. Keep `theme` and `images`. Describe when to show each picture. Rename `alt` to `caption`. Keep captions for handouts, reverse views and recorded objects. Omit them for other pictures if redundant. On object and handout recordings use `image` and remove `text` and `description`. Check the MP3 against the caption. Reply recordings still require both fields.
4. Move your cast to `voices/voices.json` and provide the `voices` array. Give effects a top-level `effects` array with a full MP3 `file`, `kind` (`event` or `ambience`) and `description` for each entry. Replace a video’s old `loop` flag with `"loopStart": 0` for a full loop or omit it for one play. Use a new save for revised media.
5. Run `npx aak check` and `npx aak test`. Build into a fresh folder with `npx aak build --out ../new-build`. Start a new game and check the introduction, panel and pictures for missing clues or spoilers.

## Update an app

Version 0.4 replaces `startPreview` with `startPreviewServer`. Use the public exports in the [app integration guide](APPS.md) in place of raw source paths.

If you use the low-level engine directly, import `start` from `ai-adventure-kit/engine` and replace `fresh(scene, images)` with `await start(respond, images)`. Your `respond` function now handles both `start` and `move`. Return the accepted notebook as `memory` (a string, or `null` for no change). The server adapter translates the GM’s `edits` into this value. An illustrated start also requires `handout: null` and `newlySolved: []`. The game server handles this for you when you use its request handlers.
